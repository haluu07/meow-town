class_name DiningRoom
extends RefCounted
## The ticket holds a reservation. Each table survives changing baristas and reloads.
## A table costs a single fee if left dirty for two more sales, or at closing.
const FEE := 8
const GRACE := 2
const TABLES := 6
const EAT_MS := 18500
var tables: Array = []
var washed := 0
var penalties := 0
var total_fees := 0
var total_washed := 0
var first_ticket := 0
var opening_cash := 60
var day_income := 0
var peak_income := 0
var perfect := 0
var seated := 0
var stars := 0
var profile := 0
var day := 1
var closing := 0
var yesterday: Dictionary = {}
var _weather_seed:=-1
var _weather:=""

func _init() -> void:
	profile=randi_range(1,999999)
	reset(1,0,60)

func reset(new_day: int, start: int, cash: int) -> void:
	day=new_day
	first_ticket=start
	opening_cash=cash
	closing=0
	day_income=0
	peak_income=0
	washed=0
	penalties=0
	perfect=0
	stars=0
	seated=0
	tables=[]
	for i in range(capacity()): tables.append({})

func capacity() -> int:
	return mini(TABLES,3+floori(day*.5))

func weather() -> String:
	var key:=profile*131+day*893+41
	if key==_weather_seed:return _weather
	var rng:=RandomNumberGenerator.new()
	rng.seed=key
	_weather_seed=key
	_weather="rain" if rng.randf()<.36 else "sun"
	return _weather

func status(table: int) -> String:
	if table<1 or table>tables.size():return "closed"
	return tables[table-1].get("state","free")

func find_status(state: String) -> int:
	for i in range(1,tables.size()+1):
		if status(i)==state:return i
	return 0

func available() -> int:
	return find_status("free")

## The first guest due to finish determines the next table Mochi can clear.
## Reservations and empty places have no countdown.
func next_departure() -> int:
	var ms:=INF
	for seat: Dictionary in tables:
		if seat.get("state")=="eating":ms=minf(ms,seat.eat)
	return 0 if is_inf(ms) else maxi(1,ceili(ms*.001))

func dirty() -> int:
	var count := 0
	for seat: Dictionary in tables:
		if seat.get("state")=="dirty":count+=1
	return count

func unpaid() -> int:
	var count := 0
	for seat: Dictionary in tables:
		if seat.get("state")=="dirty" and not seat.charged:count+=1
	return count*FEE

func reserve(ticket: CounterTicket) -> String:
	if not ticket.menu.eats_here(ticket.number):
		ticket.table=0
		return "takeaway"
	var table:=available()
	if table==0:return "full_room"
	tables[table-1]={"state":"waiting","ticket":ticket.number,"eat":0,"since":-1,"charged":false,"art":[]}
	ticket.table=table
	return "seated"

func reserved(ticket: CounterTicket) -> bool:
	return status(ticket.table)=="waiting" and tables[ticket.table-1].ticket==ticket.number

func _left(seat: Dictionary, sold: int) -> void:
	seat.state="dirty"
	seat.since=sold
	seat.eat=0

func advance(ms: float, sold: int) -> bool:
	var changed := false
	for seat: Dictionary in tables:
		if seat.get("state")!="eating": continue
		seat.eat=maxf(0,float(seat.eat)-ms)
		if seat.eat<=0:
			_left(seat,sold)
			changed=true
	return changed

func _charge(seat: Dictionary) -> void:
	if seat.charged:return
	seat.charged=true
	penalties+=FEE
	total_fees+=FEE

func record(ticket: CounterTicket, amount: int, tip: int=0) -> int:
	var before:=penalties
	var sold:=ticket.number+1
	day_income+=amount
	peak_income+=tip
	stars+=ticket.stars()
	if ticket.stars()==3:perfect+=1
	for seat: Dictionary in tables:
		# A second payment does not make the previous guest leave. The
		# two-sale grace period starts only after the table becomes dirty.
		if seat.get("state")=="dirty" and sold-seat.since>=GRACE:
			_charge(seat)
	if ticket.table>0:
		var seat: Dictionary=tables[ticket.table-1]
		seat.state="eating"
		seat.eat=EAT_MS
		seat.art=ticket.art.duplicate(true)
		seat.dish=ticket.guest.dish
		seated+=1
	return penalties-before

func clear_table(table: int) -> bool:
	if status(table)!="dirty":return false
	tables[table-1]={}
	washed+=1
	total_washed+=1
	return true

func dusk(sold: int) -> void:
	for seat: Dictionary in tables:
		if seat.get("state")=="eating":_left(seat,sold)
	closing=1

func close() -> int:
	var before:=penalties
	for seat: Dictionary in tables:
		if seat.get("state")=="dirty":_charge(seat)
	closing=2
	yesterday={"day":day,"income":day_income,"peak_income":peak_income,"fees":penalties,"stars":stars,"washed":washed,"here":seated,"perfect":perfect,"weather":weather()}
	return penalties-before

func pack() -> Dictionary:
	var saved:=tables.duplicate(true)
	for seat: Dictionary in saved:
		if not seat.is_empty():seat.eat=ceili(seat.eat)
	return {"profile":profile,"day":day,"first_ticket":first_ticket,"opening_cash":opening_cash,"day_income":day_income,"peak_income":peak_income,
		"tables":saved,"washed":washed,"penalties":penalties,"total_fees":total_fees,"total_washed":total_washed,
		"perfect":perfect,"stars":stars,"seated":seated,"closing":closing,"yesterday":yesterday.duplicate(true)}

func restore(raw: Variant, menu: CounterData, current: CounterTicket, partner: CounterTicket, sold: int, cash: int) -> bool:
	if not raw is Dictionary or not raw.get("tables") is Array or not raw.get("yesterday") is Dictionary:return false
	for key: String in ["profile","day","first_ticket","opening_cash","day_income","washed","penalties","total_fees","total_washed","perfect","stars","seated","closing"]:
		if not RecipeStep.whole(raw.get(key)) or raw[key]<0:return false
		set(key,int(raw[key]))
	if profile<1 or profile>999999 or day!=menu.day(current.number) or first_ticket!=menu.first(day):return false
	if raw.tables.size()!=capacity() or opening_cash+day_income-penalties!=cash:return false
	if closing>2 or closing>0 and (current.phase!="receipt" or not menu.last(current.number) or partner!=null):return false
	if partner!=null and menu.day(partner.number)!=day:return false
	var count:=sold-first_ticket
	var tips: Variant=raw.get("peak_income",0)
	if not RecipeStep.whole(tips) or tips<0 or tips>day_income or tips>floori(perfect*.5)*CounterData.peak_tip(day):return false
	peak_income=int(tips)
	if peak_income>0 and peak_income%maxi(1,CounterData.peak_tip(day))!=0:return false
	if seated>count or washed>seated or perfect>count or stars<count or stars>count*3 or stars<3*perfect:return false
	if total_fees<penalties or total_washed<washed or penalties%FEE!=0 or penalties>seated*FEE:return false
	tables=raw.tables.duplicate(true)
	var occupied := {}
	var paid:=0
	for i in range(tables.size()):
		if not tables[i] is Dictionary:return false
		var seat: Dictionary=tables[i]
		if seat.is_empty():continue
		if seat.get("state") not in ["waiting","eating","dirty"] or not seat.get("charged") is bool:return false
		for key: String in ["ticket","eat","since"]:
			if not RecipeStep.whole(seat.get(key)):return false
			seat[key]=int(seat[key])
		if seat.ticket<first_ticket or seat.ticket>sold+1 or not menu.eats_here(seat.ticket) or occupied.has(seat.ticket):return false
		if not LatteArt.valid(seat.get("art")):return false
		if seat.has("dish") and seat.dish not in menu.data.dishes:return false
		occupied[seat.ticket]=true
		if seat.state=="waiting":
			if seat.ticket<sold or closing!=0 or not seat.art.is_empty():return false
			if not (current.number==seat.ticket and current.table==i+1 or partner and partner.number==seat.ticket and partner.table==i+1):return false
		else:
			if seat.ticket>=sold:return false
			paid+=1
		if seat.state=="dirty":
			if seat.since<=seat.ticket or seat.since>sold or (sold-seat.since>=GRACE or closing==2)!=seat.charged:return false
		elif seat.since!=-1 or seat.charged:return false
		if seat.state=="eating":
			if seat.eat<=0 or seat.eat>EAT_MS or closing!=0:return false
		elif seat.eat!=0:return false
	if paid+washed!=seated and closing<2:return false
	for ticket: CounterTicket in [current,partner]:
		if ticket and ticket.table>0 and ticket.phase!="receipt" and not reserved(ticket):return false
	yesterday=raw.yesterday.duplicate(true)
	return true
