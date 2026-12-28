class_name PantryStock
extends RefCounted
## Stock is kept in grams, ml or pieces. A confirmed order takes its own
## allocation before another barista can accept a concurrent ticket.
const DESK:=Vector2(836,589)
const DOOR:=Vector2(541,802)
const LIMIT:=99
const PHASES:=["idle","walk","seated","computer","check","sent"]
var menu: CounterData
var goods: Dictionary
var remaining: Dictionary={}
var planned: Dictionary={}
var basket: Dictionary={}
var incoming: Dictionary={}
var phase:="idle"
var foot:=DOOR
var face:="right"
var last_spent:=0
var total_spent:=0
var spent:=0
var reviews:=0
var discounts:=0
var tomorrow:=0
var _options: Array=[]
var _query:=-1
var _declined: Array=[]
# Derived only while planning. Neither table belongs in a player's save.
var _portions: Array=[]
var _coverage: Dictionary={}

const MILK_PRODUCTS:=["dairy","cream","condensed","yogurt"]
# Negative requests are independent of which language the player selects.
const AVOID:={
	"peach":["oats","coco"],"berry-tea":["oats","coco"],"lychee-rose":["oats","coco"],
	"melon-ice":["oats","coco"],"rose-matcha":["berry"],"boba":["taro"],
	"heart-latte":["cocoa"],"vanilla-latte":["cocoa"],"matcha":["pearls"],
	"dragon-ice":["pearls"],"blueberry-ice":["soda"],"mango-yogurt":["powder"],
	"lime-slush":["leaves","oolong","jasmine","hibiscus","powder"]
}

func _init(data: CounterData) -> void:
	menu=data
	goods=menu.supplies
	# The first delivery leaves room to learn, drop a drink and try again.
	for id: String in goods:remaining[id]=0
	for n in range(6):
		var demand:=requirements(n)
		for id: String in demand:remaining[id]+=demand[id]*2
	for id: String in ["leaves","peach","ice","beans","flour","egg","butter","milk","cream","honey","bread","cocoa","sugar","dairy"]:
		if id in menu.unlocked_goods(1):remaining[id]+=int(goods[id].pack)

func requirements(n: int, substitute: String="") -> Dictionary:
	return _usage(menu.tasks(n,substitute))

## Charge raw ingredients once per batch. Grinding, steaming and pouring
## the same batch don't require a second delivery. A step with explicit
## stock (e.g. caramel drizzle) draws its own additional portion.
func _usage(jobs: Array,failed: RecipeStep=null) -> Dictionary:
	var result: Dictionary={}
	var stop:=failed.index+1 if failed else jobs.size()
	# A bitter infusion spoils what went into the pot. The board of
	# fresh slices is separate and still goes into the shaker later.
	var first:=1 if failed and failed.job=="steep" and CounterTicket.board_fruit(jobs)!="" else 0
	for i in range(first,stop):
		var step: Dictionary=jobs[i]
		var id: String=step.get("bin","")
		if id=="":continue
		var count:=failed.count if failed and failed.portions and failed.index==i else int(step.goal)
		var unit:=int(step.get("unit",1))
		var dose:=int(goods[id].dose)
		if step.has("stock"):
			result[id]=int(result.get(id,0))+int(step.stock)
		elif step.job=="garnish" and id=="berry":
			# Charge each berry placed on the tart separately from fruit purée.
			result[id]=int(result.get(id,0))+count*20
		elif not result.has(id):
			match step.job:
				"ice","pearls","yogurt","chips","chocolate":result[id]=count*dose
				"milk","oats","jug","condense","coconut","honey","honey_mix","vanilla","creamcup","sparkle","rose","pandan","syrup","caramel":result[id]=count*unit
				_:result[id]=dose
	return result

func missing(needs: Dictionary) -> Dictionary:
	var gaps: Dictionary={}
	for id: String in needs:
		if remaining[id]<needs[id]:gaps[id]=needs[id]-remaining[id]
	return gaps

func _collect(needs: Dictionary) -> void:
	for id: String in needs:remaining[id]=maxi(0,remaining[id]-needs[id])
	_query=-1

func reserve(t: CounterTicket) -> String:
	var needs:=requirements(t.number)
	if not missing(needs).is_empty():
		t.phase="talk"
		t.shortage=true
		return "sold_out"
	_collect(needs)
	return "accepted"

func _milk(needs: Array) -> bool:
	for id: String in MILK_PRODUCTS:
		if id in needs:return true
	return false

func _matches(t: CounterTicket,r: Dictionary) -> bool:
	var wanted: Array=t.recipe.needs
	var offered: Array=r.needs
	# Never charge more to solve a shortage caused by the shop.
	if int(r.price)-CounterTicket.SWITCH_DISCOUNT>int(t.recipe.price):return false
	if t.recipe.zone=="oven" or r.zone=="oven":return r.zone==t.recipe.zone
	if ("ice" in wanted)!=("ice" in offered):return false
	if "beans" in offered and "beans" not in wanted:return false
	if "oats" in wanted and "oats" not in offered:return false
	if t.guest.dish in ["pineapple-jasmine","melon-soda"] and r.zone=="ice":return false
	for id: String in AVOID.get(t.guest.dish,[]):
		if id in offered:return false
	return not _milk(offered) or _milk(wanted)

func alternatives(t: CounterTicket) -> Array:
	if _query==t.number and _declined==t.declined:return _options
	_options=[]
	var ranked: Array=[]
	for dish: String in menu.data.dishes:
		if dish==t.guest.dish or dish in t.declined or not menu.available(dish,menu.day(t.number)):continue
		var r: Dictionary=menu.data.barMenu[dish]
		if not _matches(t,r) or not missing(requirements(t.number,dish)).is_empty():continue
		var score:=6*int(r.zone==t.recipe.zone)
		for key: String in ["soda","pearls","yogurt","cream"]:
			if (key in t.recipe.needs)==(key in r.needs):score+=2
		for id: String in t.recipe.needs:
			if id in r.needs:score+=1
		ranked.append({"dish":dish,"score":score,"gap":absi(int(t.recipe.price)-int(r.price))})
	ranked.sort_custom(func(a: Dictionary,b: Dictionary) -> bool:
		if a.score!=b.score:return a.score>b.score
		if a.gap!=b.gap:return a.gap<b.gap
		return a.dish<b.dish)
	for i in range(mini(2,ranked.size())):_options.append(ranked[i].dish)
	_query=t.number
	_declined=t.declined.duplicate()
	return _options

func resolve(t: CounterTicket, id: String) -> String:
	if not t.shortage or t.phase!="talk":return "invalid"
	if id!="":
		if id not in alternatives(t) or not missing(requirements(t.number,id)).is_empty():return "invalid"
		t.substitute(id)
	else:t.rush=true
	_collect(requirements(t.number,id))
	t.shortage=false
	t.phase="assign"
	return "express" if id=="" else "substituted"

func replace_waste(t: CounterTicket, last: RecipeStep) -> void:
	# The ticket already owns one complete recipe. Replace only what went
	# into the ruined batch. Unopened portions stay reserved on its tray.
	var used:=_usage(t.jobs,last)
	for id: String in used:t.tray.erase(id)
	t.extra_needed=missing(used)
	_collect(used)

func replace_shortfall(t: CounterTicket) -> String:
	if t.phase!="stock" or t.extra_needed.is_empty():return "invalid"
	# Direct delivery completes the partial allocations for this ticket.
	# No saleable surplus appears in general stock or on the other tray.
	for id: String in t.extra_needed:
		if id not in t.tray:t.tray.append(id)
	t.extra_needed.clear()
	t.pin=""
	t.rush=true
	return "restocked"

func plan(day_number: int) -> void:
	tomorrow=day_number
	planned.clear()
	_portions.clear()
	_coverage={}
	for id: String in goods:planned[id]=0
	var start:=menu.first(tomorrow)
	for n in range(start,menu.first(tomorrow+1)):
		var need:=requirements(n)
		_portions.append([menu.visit(n).dish,need])
		for id: String in need:planned[id]+=need[id]

## Simulate keeping the original orders, topping up only what is missing.
## A short order still uses its other ingredients. Reserving those first
## prevents promising the same milk to two guests or losing a complete
## portion when the player adds a pack. Show totals, never the queue.
func coverage() -> Dictionary:
	if not _coverage.is_empty():return _coverage
	var left: Dictionary={}
	for id: String in planned:left[id]=projected(id)
	var by_dish: Dictionary={}
	var ready:=0
	for part: Array in _portions:
		var dish: String=part[0]
		var need: Dictionary=part[1]
		if not by_dish.has(dish):by_dish[dish]={"dish":dish,"ready":0,"total":0,"short":{}}
		var row: Dictionary=by_dish[dish]
		row.total+=1
		var whole:=true
		for id: String in need:
			var balance_after:=int(left[id])-int(need[id])
			left[id]=maxi(0,balance_after)
			if balance_after<0:
				row.short[id]=int(row.short.get(id,0))-balance_after
				whole=false
		if whole:
			ready+=1
			row.ready+=1
	# Fixed menu order keeps a card in place as its last shortage clears.
	var rows: Array=[]
	for id: String in menu.data.dishes:
		if by_dish.has(id):rows.append(by_dish[id])
	_coverage={"ready":ready,"total":_portions.size(),"rows":rows,"by_dish":by_dish}
	return _coverage

func dish_gap(dish: String,after: String="") -> String:
	var row: Dictionary=coverage().by_dish.get(dish,{})
	if row.is_empty() or row.short.is_empty():return ""
	var order: Array=menu.data.barMenu[dish].needs
	var start:=order.find(after)
	for i in range(1,order.size()+1):
		var id: String=order[(start+i)%order.size()]
		if id!=after and row.short.has(id):return id
	return ""

func carried(id: String) -> int:
	return remaining[id] if goods[id].overnight else 0

func target(id: String) -> int:
	return maxi(0,ceili(float(planned.get(id,0)-carried(id))/goods[id].pack))

func projected(id: String) -> int:
	return carried(id)+int(basket.get(id,0))*int(goods[id].pack)

func balance(id: String) -> int:
	return projected(id)-int(planned.get(id,0))

func below_forecast() -> Array:
	return needs_list().filter(func(id: String)->bool:return balance(id)<0)

## Follow the catalog order even after the current shortage has been filled.
## Choosing a different ingredient never purchases or changes a pack.
func next_shortage(after: String) -> String:
	var ids:=catalog()
	var start:=ids.find(after)
	for i in range(1,ids.size()+1):
		var id: String=ids[(start+i)%ids.size()]
		if id!=after and balance(id)<0:return id
	return ""

func sheet_rows(tab: int) -> Array:
	if phase=="check":
		var lines:=basket.keys()
		for id: String in below_forecast():
			if not basket.has(id):lines.append(id)
		return lines
	if tab==0:return needs_list()
	if tab==1:return catalog()
	return basket.keys()

func short_cost() -> int:
	var price:=0
	for id: String in below_forecast():
		price+=(target(id)-int(basket.get(id,0)))*int(goods[id].price)
	return price

func unit(id: String, value: int) -> String:
	var u: String=goods[id].unit
	if u=="pc":u=menu.text("lát","pc") if id=="bread" else menu.text("quả","pc")
	return "%d %s"%[value,u]

func shortage_item(id: String, amount: int) -> String:
	var ingredient:=menu.words(menu.data.bins[id]).to_lower()
	if menu.language==0:return unit(id,amount)+" "+ingredient
	if id=="bread":return ("%d slice of bread" if amount==1 else "%d slices of bread")%amount
	if id=="egg":return ("%d egg" if amount==1 else "%d eggs")%amount
	return unit(id,amount)+" of "+ingredient

func pack_price(count: int, price: int) -> String:
	var en: String=("%d pack" if count==1 else "%d packs")+("  ·  %d coin" if price==1 else "  ·  %d coins")
	return menu.text("%d gói  ·  %d xu",en)%[count,price]

func catalog() -> Array:
	return menu.unlocked_goods(tomorrow)

func needs_list() -> Array:
	return catalog().filter(func(id: String) -> bool:return target(id)>0)

func deficit() -> int:
	var count:=0
	for id: String in goods:
		if int(basket.get(id,0))<target(id):count+=1
	return count

func cost(order: Dictionary) -> int:
	var value:=0
	for id: String in order:value+=int(order[id])*int(goods[id].price)
	return value

func adjust(id: String, change: int, budget: int) -> String:
	if phase!="computer" or not id in catalog() or change not in [-1,1]:return "invalid"
	var count:=int(basket.get(id,0))+change
	if count<0 or count>LIMIT:return "invalid"
	if change>0 and cost(basket)+goods[id].price>budget:return "too_dear"
	if count==0:basket.erase(id)
	else:basket[id]=count
	_coverage={}
	return "adjusted"

func next_step(action: String, funds: int) -> String:
	match action:
		"warehouse":
			if phase!="idle":return "invalid"
			phase="walk"
			return "warehouse"
		"sit":
			if phase!="walk" or foot.distance_to(DESK)>108:return "invalid"
			foot=DESK
			face="up"
			phase="seated"
			return "seated_desk"
		"computer":
			if phase!="seated":return "invalid"
			phase="computer"
			return "computer"
		"check_order":
			if phase!="computer":return "invalid"
			phase="check"
			return "check_order"
		"revise":
			if phase!="check":return "invalid"
			phase="computer"
			return "computer"
		"submit":
			if phase!="check":return "invalid"
			var price:=cost(basket)
			if price>funds:return "too_dear"
			spent=price
			total_spent+=price
			incoming=basket.duplicate()
			basket.clear()
			_coverage={}
			_portions.clear()
			phase="sent"
			return "ordered"
	return "invalid"

func near_desk() -> bool:
	return foot.distance_to(DESK)<=108

func walk(axis: Vector2,dt: float) -> float:
	if phase!="walk" or axis.is_zero_approx():return 0
	var pos:=foot
	face=FloorPlan.facing(axis)
	foot=(foot+axis.limit_length()*FloorPlan.SPEED*clampf(dt,0,.1)).clamp(Vector2(129,560),Vector2(1540,857))
	return pos.distance_to(foot)

func receive() -> void:
	if phase!="sent":return
	for id: String in goods:
		remaining[id]=carried(id)+int(incoming.get(id,0))*int(goods[id].pack)
	incoming.clear()
	planned.clear()
	_coverage={}
	_portions.clear()
	tomorrow=0
	face="right"
	foot=DOOR
	phase="idle"
	last_spent=spent
	spent=0
	reviews=0
	discounts=0
	_query=-1

func pack() -> Dictionary:
	return {"remaining":remaining.duplicate(),"basket":basket.duplicate(),"incoming":incoming.duplicate(),
		"phase":phase,"foot":[foot.x,foot.y],"face":face,"spent":spent,"last_spent":last_spent,
		"total_spent":total_spent,"reviews":reviews,"discounts":discounts}

func restore(raw: Variant, room: DiningRoom, cash: int) -> bool:
	_query=-1
	_coverage={}
	_portions.clear()
	if not raw is Dictionary or raw.get("phase") not in PHASES or raw.get("face") not in ["left","right","up","down"]:return false
	if not raw.get("foot") is Array or raw.foot.size()!=2:return false
	for number: Variant in raw.foot:
		if typeof(number) not in [TYPE_FLOAT,TYPE_INT] or not is_finite(number):return false
	foot=Vector2(raw.foot[0],raw.foot[1])
	face=raw.face
	phase=raw.phase
	if not Rect2(128,559,1413,299).has_point(foot):return false
	if phase not in ["idle","walk"] and foot!=DESK:return false
	if room.closing==0 and phase!="idle" or room.closing==2 and phase!="sent":return false
	for field in ["spent","last_spent","total_spent","reviews","discounts"]:
		if not RecipeStep.whole(raw.get(field)) or raw[field]<0:return false
		set(field,int(raw[field]))
	for key in ["basket","incoming","remaining"]:
		if not raw.get(key) is Dictionary:return false
		var dst: Dictionary={}
		for id: Variant in raw[key]:
			if not id in goods or not RecipeStep.whole(raw[key][id]) or raw[key][id]<0:return false
			if key!="remaining" and (raw[key][id]<1 or raw[key][id]>LIMIT):return false
			dst[id]=int(raw[key][id])
		set(key,dst)
	for id: String in goods:
		if not remaining.has(id):
			if id not in menu.data.garden_goods:return false
			remaining[id]=0
	for cart in [basket,incoming]:
		for id: String in cart:
			if id not in menu.unlocked_goods(room.day+1):return false
	if remaining.size()!=goods.size() or spent!=cost(incoming) or total_spent<spent+last_spent:return false
	if phase not in ["computer","check"] and not basket.is_empty() or phase!="sent" and not incoming.is_empty():return false
	if cost(basket)>cash-room.unpaid() and room.closing==1:return false
	if room.closing>0:plan(room.day+1)
	return true
