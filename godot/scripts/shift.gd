class_name CafeShift
extends RefCounted
## All paid work is committed at the handoff. One or two tickets at once.
signal changed(event: String)
signal alarm(ticket: int)
var menu: CounterData
var room := DiningRoom.new()
var night := NightRoutine.new()
var stock: PantryStock
var current: CounterTicket
var partner: CounterTicket
var coins := 60
var served := 0
var sequence := 0
var streak := 0
var double_time := 0.0
var records: Dictionary = {}
# Derive achievements from paid ratings. Never persist a separate counter.
var mastered:=0
var light_goals: Array[int]=[3,10,20,35]
var history: Array = []
var pairing := 0
var _offer_number:=-1
var _offer_sequence:=-1
var _can_supply:=false

func _init(archive: CounterData) -> void:
	menu = archive
	light_goals.append(menu.data.dishes.size())
	stock = PantryStock.new(menu)
	current = CounterTicket.new(menu,0)

func lights() -> int:
	for i in range(light_goals.size()):
		if mastered<light_goals[i]:return i
	return light_goals.size()

func offer() -> bool:
	return partner==null and current.number%3==1 and not menu.last(current.number) and current.phase=="walk"

func can_swap() -> bool:
	return partner!=null and current.has_cat() and current.phase not in ["pass","receipt"] and partner.phase!="pass"

func freshness() -> bool:
	return partner!=null and current.phase not in ["pass","receipt"] and (current.phase=="carry" or partner.phase in ["pass","carry"])

func time_left() -> float:
	return CounterData.FRESH_MS-double_time

func peak_possible() -> bool:
	if CounterData.peak_ms(room.day)==0 or current.stars()!=3 or current.shortage:return false
	if partner:
		if partner.stars()!=3 or partner.shortage or double_time>CounterData.peak_ms(room.day):return false
		if current.phase not in ["till","talk"]:return true
	elif not offer():return false
	# The HUD redraws while walking. Check the next guest's supplies just
	# once per decision, without reserving anything or revealing its recipe.
	var n:=current.number if partner else current.number+1
	if n!=_offer_number or _offer_sequence!=sequence:
		_offer_sequence=sequence
		_offer_number=n
		_can_supply=stock.missing(stock.requirements(n)).is_empty()
	return _can_supply

func pending_tip() -> int:
	if current.phase!="pass" or partner or history.is_empty() or current.stars()!=3:return 0
	var previous: Dictionary=history[0]
	if previous.n+1!=current.number or not previous.has("peak_ms"):return 0
	return CounterData.peak_tip(room.day)

func _tray_ms() -> int:
	# Preserve a missed boundary even when saving less than a millisecond late.
	if double_time>CounterData.FRESH_MS:return CounterData.FRESH_MS+1
	var target:=CounterData.peak_ms(room.day)
	if target>0 and double_time>target and double_time<target+1:return target+1
	return roundi(double_time)

func timers_running() -> bool:
	return (current.work!=null and current.work.running()) or (partner!=null and partner.work!=null and partner.work.running())

func tick(dt: float, held: bool, quiet: bool=false, hands_busy: bool=false, pour_rate: float=1.0) -> void:
	if room.closing!=0:
		var transition:=night.tick(dt,quiet)
		if transition!="":
			sequence+=1
			changed.emit(transition)
		return
	if not is_finite(dt) or dt<=0.0:
		return
	var amount := minf(250.0,dt*1000.0)
	if room.advance(amount,served): changed.emit("dirty")
	if current.serving(): current.delivery_ms=minf(current.travel_time(),current.delivery_ms+amount)
	# Only the optional tray bonus pauses while the player is locked out
	# of the controls. An unattended oven or teapot still needs attention.
	if freshness() and not hands_busy:
		double_time = minf(CounterData.FRESH_MS+1,double_time+amount)
	for ticket: CounterTicket in [current,partner]:
		if ticket==null or ticket.work==null:
			continue
		var w := ticket.work
		var before := w.ms
		w.tick(amount,ticket==current and ticket.phase=="make" and held,pour_rate)
		if before<w.low and w.ms>=w.low and w.heating:
			alarm.emit(ticket.number)

func attempt(action: String, arg: Variant=null, previous: int=-1) -> String:
	if previous>=0 and previous!=sequence:
		return "stale"
	var result := _apply(action,arg)
	if result!="invalid":
		sequence += 1
		changed.emit(result)
	return result

func _swap() -> void:
	current.opened=""
	var previous := current
	current = partner
	partner = previous

func _apply(action: String, arg: Variant) -> String:
	var t := current
	if action=="clean" and arg is int and room.closing<2:
		return "cleaned" if room.clear_table(arg) else "invalid"
	if room.closing==1:
		if action=="close_day" and stock.phase=="sent":
			coins-=room.close()
			night.begin()
			room.yesterday["orders"]=stock.spent
			room.yesterday["unhappy"]=stock.reviews
			return "closed"
		var budget:=coins-room.unpaid()
		if action in ["less_pack","add_pack"] and arg is String:return stock.adjust(arg,1 if action=="add_pack" else -1,budget)
		var result:=stock.next_step(action,budget)
		if result=="ordered":coins-=stock.spent
		return result
	if room.closing==2:
		if action=="furnish" and arg is String:
			var buy:=night.furnish(arg,coins)
			if buy=="bought":coins-=int(NightRoutine.SHOP[arg][1])
			return buy
		if action!="next_day":return night.act(action)
		if night.phase!="recap":return "invalid"
		night.morning()
		stock.receive()
		current=CounterTicket.new(menu,served)
		room.reset(menu.day(served),served,coins)
		return "morning"
	if room.closing!=0:return "invalid"
	match action:
		"use":
			var effect := t.interact(str(arg) if arg!=null else "")
			if effect=="set_down" and partner!=null:
				if partner.phase!="pass":
					_swap()
					return "stored"
				if partner.number<current.number:
					_swap()
				return "together"
			return effect
		"take":
			return t.collect(arg) if arg is String else "invalid"
		"notes":
			return t.detour()
		"pin":
			if t.phase!="stock" or not t.extra_needed.is_empty() or arg not in t.recipe.needs or arg in t.tray:
				return "invalid"
			t.pin = arg if t.pin!=arg else ""
			return "pin"
		"ask":
			if t.phase!="talk" or t.asked:
				return "invalid"
			t.asked = true
			return "asked"
		"recommend":
			var answer:=t.recommend(str(arg))
			return stock.reserve(t) if answer=="accepted" else answer
		"substitute":
			if not arg is String or arg=="":return "invalid"
			return stock.resolve(t,arg)
		"express":
			return stock.resolve(t,"")
		"top_up":
			return stock.replace_shortfall(t)
		"service":
			if t.phase!="assign" or t.table>=0:return "invalid"
			return room.reserve(t)
		"assign":
			if partner and partner.cat==arg:
				return "busy"
			return t.assign(str(arg))
		"second":
			if not offer():
				return "invalid"
			partner = current
			current = CounterTicket.new(menu,partner.number+1)
			double_time = 0.0
			return "second"
		"swap":
			if not can_swap():
				return "invalid"
			_swap()
			return "swapped"
		"deliver":
			if t.phase!="pass" or t.number!=served or t.table<=0 or t.serving() or not room.reserved(t):return "invalid"
			if not arg is int or arg<1 or arg>room.capacity():return "invalid"
			if arg!=t.table:
				t.wrong_guest=arg
				t.fault("serve")
				return "wrong_table"
			t.delivery_ms=0
			return "delivering"
		"arrive":
			if not t.serving() or t.number!=served or t.delivery_ms<t.travel_time() or not room.reserved(t):return "invalid"
			return _pay(t)
		"hand":
			if t.phase!="pass" or t.number!=served or t.table!=0 or arg not in menu.waiting(t.number):
				return "invalid"
			if arg!=t.number:
				t.fault("serve")
				t.wrong_guest=int(arg)
				return "wrong_guest"
			return _pay(t)
		"next":
			if t.phase!="receipt":
				return "invalid"
			if menu.last(t.number):
				room.dusk(served)
				stock.plan(room.day+1)
				return "dusk"
			current = partner if partner!=null else CounterTicket.new(menu,served)
			partner = null
			double_time = 0
			return "next"
		_:
			var before:=t.work
			var outcome:=t.gesture(action,int(arg) if arg is int else 0)
			if outcome in ["burnt","strong"]:stock.replace_waste(t,before)
			return outcome

func _pay(t: CounterTicket) -> String:
	var stars := t.stars()
	streak = streak+1 if stars==3 else 0
	var extra := CounterData.BONUS if partner and time_left()>=0 else 0
	# Pay the standard pair bonus on the first receipt. A wrong handoff
	# can still cost the second guest a star, so their tip waits until then.
	var tip:=pending_tip()
	var gain := int(t.recipe.price)+(stars-1)*3+mini(5,streak)+extra+tip-t.deduction()
	if t.alternate!="":stock.reviews+=1
	stock.discounts+=t.deduction()
	if extra>0:
		pairing += 1
	var fee:=room.record(t,gain,tip)
	history.push_front({"n":served,"table":t.table,"fee":fee,"cat":t.cat,"dish":t.guest.dish,"coins":gain,"stars":stars,"bonus":extra,"streak":streak,"art":t.art.duplicate(true),"rush":t.rush,"cut":t.deduction()})
	if extra>0 and peak_possible():
		history[0].peak_ms=_tray_ms()
	if tip>0:history[0].tip=tip
	if history.size()>30:
		history.pop_back()
	var best:=int(records.get(t.guest.dish,0))
	if stars==3 and best<3:mastered+=1
	records[t.guest.dish]=maxi(best,stars)
	coins += gain-fee
	served += 1
	t.phase="receipt"
	t.delivery_ms=-1.0
	return "paid"

func pack() -> Dictionary:
	return {"version":3,"night":night.pack(),"room":room.pack(),"stock":stock.pack(),"sequence":sequence,"coins":coins,"served":served,"streak":streak,"pairing":pairing,
		"double_time":_tray_ms(),"records":records,"history":history,
		"current":current.pack(),"partner":partner.pack() if partner else null}

func _load_ticket(d: Variant) -> CounterTicket:
	if not d is Dictionary or not RecipeStep.whole(d.get("number")) or d.number<0:
		return null
	var candidate := CounterTicket.new(menu,int(d.number))
	return candidate if candidate.unpack(d) else null

func restore(d: Dictionary) -> bool:
	if d.get("version")!=3 or not d.get("history") is Array or not d.get("records") is Dictionary:
		return false
	for field in ["sequence","coins","served","streak","pairing","double_time"]:
		if not RecipeStep.whole(d.get(field)) or d[field]<0:
			return false
	if d.streak>d.served or d.pairing>floori(d.served/2.0) or d.history.size()!=mini(30,d.served):
		return false
	var ticket := _load_ticket(d.get("current"))
	if ticket==null:
		return false
	var other := _load_ticket(d.get("partner"))
	if other==null and d.get("partner")!=null:
		return false
	var next := ticket.number
	if other:
		next = mini(ticket.number,other.number)
		if menu.last(next) or next%3!=1 or absi(other.number-ticket.number)!=1 or ticket.cat==other.cat or not other.has_cat() or other.phase=="receipt":
			return false
		if not ticket.has_cat() and (other.number!=next or other.phase!="walk"):
			return false
		if ticket.phase in ["pass","receipt"] and (other.phase!="pass" or ticket.number!=next):
			return false
		if d.double_time>CounterData.FRESH_MS+1 or d.double_time>0 and not (ticket.phase in ["carry","pass","receipt"] or other.phase in ["carry","pass"]):
			return false
	elif d.double_time!=0:
		return false
	if d.served!=next+int(ticket.phase=="receipt"):
		return false
	var candidate_room:=DiningRoom.new()
	if not d.get("stock") is Dictionary or not RecipeStep.whole(d.stock.get("spent")):return false
	if not d.get("room") is Dictionary or not RecipeStep.whole(d.room.get("closing")):return false
	var candidate_night:=NightRoutine.new()
	if not candidate_night.restore(d.get("night"),int(d.room.closing)):return false
	var today:=candidate_night.cost(candidate_night.purchased)
	if not candidate_room.restore(d.room,menu,ticket,other,int(d.served),int(d.coins+d.stock.spent)+today):
		return false
	var candidate_stock:=PantryStock.new(menu)
	if not candidate_stock.restore(d.stock,candidate_room,int(d.coins)):return false
	if d.sequence<d.served:
		return false
	var paid_sum := 0
	var income := 0
	var tips := 0
	var day_stars := 0
	var perfect := 0
	var seated := 0
	var double_count := 0
	var best := {}
	for key: Variant in d.records:
		if key not in menu.data.dishes or not RecipeStep.whole(d.records[key]) or int(d.records[key]) not in [1,2,3]:
			return false
	for i in range(d.history.size()):
		var row: Variant = d.history[i]
		if not row is Dictionary or not RecipeStep.whole(row.get("n")) or row.n!=d.served-1-i or row.get("dish") not in menu.data.dishes:
			return false
		var substitute:String="" if row.dish==menu.visit(row.n).dish else row.dish
		if not row.get("rush") is bool or not RecipeStep.whole(row.get("cut")):return false
		if substitute!="" and (row.get("stars")!=1 or not menu.saved_substitute(row.n,substitute)):return false
		var expected:=CounterTicket.charge(int(menu.data.barMenu[row.dish].price),substitute!="",row.rush)
		if row.cut!=expected:return false
		if not RecipeStep.whole(row.get("table")) or row.table<0 or row.table>6 or (row.table>0)!=menu.eats_here(row.n):return false
		if not RecipeStep.whole(row.get("fee")) or row.fee<0 or int(row.fee)%DiningRoom.FEE!=0:return false
		if row.get("cat") not in menu.data.workers or not RecipeStep.whole(row.get("stars")) or int(row.stars) not in [1,2,3] or d.records.get(row.dish,0)<row.stars:
			return false
		if not RecipeStep.whole(row.get("bonus")) or int(row.bonus) not in [0,CounterData.BONUS] or row.bonus>0 and int(row.n)%3!=1:
			return false
		var service_day:=menu.day(int(row.n))
		var tip: Variant=row.get("tip",0)
		if not RecipeStep.whole(tip) or tip<0:return false
		if row.has("tip") and (service_day<3 or int(row.n)%3!=2 or row.stars!=3 or row.rush or tip!=CounterData.peak_tip(service_day) or menu.first(service_day)==row.n):return false
		if row.has("peak_ms"):
			if service_day<3 or row.bonus!=CounterData.BONUS or row.stars!=3 or row.rush or menu.last(row.n):return false
			if not RecipeStep.whole(row.peak_ms) or row.peak_ms<0 or row.peak_ms>CounterData.peak_ms(service_day):return false
			if i==0:
				if ticket.phase=="receipt":
					if other==null or other.stars()!=3 or row.peak_ms!=d.double_time:return false
				elif other!=null or ticket.phase!="pass":return false
		# Receipts are newest first. Check matching pairs when both are
		# retained, including failed second deliveries and legacy v3 saves.
		if i>0:
			var later: Dictionary=d.history[i-1]
			if later.has("tip")!=(row.has("peak_ms") and later.stars==3):return false
		if not LatteArt.valid(row.get("art")) or not RecipeStep.whole(row.get("streak")) or row.streak<0 or row.streak>row.n+1:
			return false
		if (row.stars==3)!=(row.streak>0) or i==0 and row.streak!=d.streak:
			return false
		if row.get("coins")!=int(menu.menu(row.n,substitute).price)+(row.stars-1)*3+mini(5,row.streak)+row.bonus+tip-expected:
			return false
		if i>0 and d.history[i-1].stars==3 and d.history[i-1].streak!=row.streak+1:
			return false
		var last_step: Dictionary = menu.tasks(int(row.n),substitute).back()
		if (last_step.method=="draw")==row.art.is_empty():
			return false
		if not row.art.is_empty() and LatteArt.grade(menu.data.guides[last_step.motif],row.art)<(48 if row.cat==menu.expert(row.n,substitute) else 55):
			return false
		best[row.dish]=maxi(best.get(row.dish,0),row.stars)
		paid_sum+=int(row.coins)
		double_count+=int(row.bonus>0)
		if row.n>=candidate_room.first_ticket:
			income+=int(row.coins)
			tips+=int(tip)
			day_stars+=int(row.stars)
			perfect+=int(row.stars==3)
			seated+=int(row.table>0)
		if i==0 and ticket.phase=="receipt" and (row.dish!=ticket.guest.dish or row.rush!=ticket.rush or row.table!=ticket.table or row.cat!=ticket.cat or row.stars!=ticket.stars() or row.art!=ticket.art):
			return false
		if i==0 and ticket.phase=="receipt" and (row.bonus>0)!=(other!=null and d.double_time<=CounterData.FRESH_MS):
			return false
	var gross:int=int(d.coins)+candidate_room.total_fees+candidate_stock.total_spent+candidate_night.cost(candidate_night.owned)
	if gross<60+paid_sum or d.pairing<double_count:
		return false
	if d.served<=30 and (gross!=60+paid_sum or d.pairing!=double_count or d.records.size()!=best.size()):
		return false
	for key: String in best:
		if d.served<=30 and d.records[key]!=best[key]:
			return false
	if tips>candidate_room.peak_income:return false
	if d.served-candidate_room.first_ticket<=30 and (income!=candidate_room.day_income or tips!=candidate_room.peak_income or day_stars!=candidate_room.stars or perfect!=candidate_room.perfect or seated!=candidate_room.seated):
		return false
	night=candidate_night
	room=candidate_room
	stock=candidate_stock
	coins=int(d.coins)
	served=int(d.served)
	streak=int(d.streak)
	pairing=int(d.pairing)
	sequence=int(d.sequence)
	history=d.history.duplicate(true)
	records=d.records.duplicate()
	mastered=0
	for key: String in records:
		records[key] = int(records[key])
		if records[key]==3:mastered+=1
	for row: Dictionary in history:
		for key in ["n","stars","coins","bonus","streak","table","fee","cut"]:
			row[key] = int(row[key])
		for key in ["peak_ms","tip"]:
			if row.has(key):row[key]=int(row[key])
	_offer_number=-1
	current=ticket
	partner=other
	double_time=d.double_time
	return true
