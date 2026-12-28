class_name CounterTicket
extends RefCounted
## A separate workstation per employee. Keep a partially poured drink when switching.
const PHASES := ["till","talk","assign","walk","stock","make","carry","pass","receipt"]
const ASSIGNED := ["walk","stock","make","carry","pass","receipt"]
const FAULTS := ["suggest","select","make","serve"]
const SWITCH_DISCOUNT := 8
const RUSH_FEE := 12
const MINIMUM_SALE := 8
var number: int
var menu: CounterData
var phase := "till"
var guest: Dictionary
var recipe: Dictionary
var jobs: Array
var advice: Array
var shelves:=FloorPlan.shelves()
var opened:=""
var bar: Array
var cat := ""
var foot := FloorPlan.ENTRY
var face := "down"
var tray: Array = []
var asked := false
var declined: Array = []
var missed: Array = []
var art: Array = []
var work: RecipeStep
var active_index := 0
var pin := ""
var wrong_guest := -1
var table := -1
var delivery_ms := -1.0
var portion_misses := 0
var help_read := false
var last_bad_job := ""
var shortage := false
var alternate := ""
var rush := false
var extra_needed: Dictionary = {}
# Set only while replacing a bitter pot. The cut fruit belongs to this
# order, even if the player switches workers or visits the order reader.
var sliced_fruit := ""

static func board_fruit(plan: Array) -> String:
	if plan.size()<2 or plan[0].job!="trim" or plan[0].vessel!="board" or plan[1].job!="leaves":return ""
	return plan[0].bin

func substitute(id: String) -> void:
	alternate=id
	guest=menu.visit(number,id)
	recipe=menu.menu(number,id)
	jobs=menu.tasks(number,id)

static func charge(price: int, switched: bool, expedited: bool) -> int:
	return mini(price-MINIMUM_SALE,(SWITCH_DISCOUNT if switched else 0)+(RUSH_FEE if expedited else 0))

func deduction() -> int:
	return charge(int(recipe.price),alternate!="",rush)

## A discount is agreed before the player can buy a replacement. The
## minimum sale limits only the amount left for the later supply fee.
static func sale_discount(data: CounterData, sale: Dictionary) -> int:
	if sale.cut<=0 or data.visit(sale.n).dish==sale.dish:return 0
	return mini(int(sale.cut),SWITCH_DISCOUNT)

func needs_help() -> bool:
	return portion_misses>=2 and not help_read and phase in ["stock","make","review"]

## The reminder is earned by reading this very order after two misses.
## It belongs to the current measure, not the whole drink or the next tray.
func has_measure_note() -> bool:
	return phase=="make" and help_read and portion_misses>=2 and work!=null and work.portions and work.job==last_bad_job

func serving() -> bool:
	return table>0 and phase=="pass" and delivery_ms>=0

func travel_time() -> float:
	return 1180.0+float((table-1)%3)*255.0+(230.0 if table<=3 else 0.0)
# A trip is a temporary view over this exact ticket, never a cloned workstation.
var seeking := false
var resume := ""
var home := Vector2.ZERO

func detour() -> String:
	if phase not in ["stock","make","walk","carry","review"]:
		return "invalid"
	if phase in ["stock","make"]:
		opened=""
		resume = phase
		home = foot
		phase = "review"
		foot = FloorPlan.counter(recipe.zone)
		face = "down"
	seeking = not seeking
	return "to_screen" if seeking else "to_ticket"

func can_read() -> bool:
	return phase in ["walk","review","carry"] and near()=="screen"

func _resume() -> String:
	phase = resume
	resume = ""
	foot = home
	home = Vector2.ZERO
	seeking = false
	face = "down"
	return "resumed"

func _init(archive: CounterData, n: int) -> void:
	menu = archive
	number = n
	guest = menu.visit(n)
	recipe = menu.menu(n)
	jobs = menu.tasks(n)
	advice = menu.choices(n)
	bar = FloorPlan.bar()

func name_tag() -> String:
	return menu.ticket(number)+"  "+menu.name_of(guest.who)

func has_cat() -> bool:
	return not cat.is_empty()

func actor() -> String:
	return cat if has_cat() else "mochi"

func specialist() -> bool:
	return menu.expert(number,alternate)==cat

func full() -> bool:
	return tray.size()==recipe.needs.size()

func near() -> String:
	return FloorPlan.nearest(foot,shelves if phase=="stock" else bar)

func stop_at(id: String) -> Dictionary:
	for s: Dictionary in (shelves if phase=="stock" else bar):
		if s.id==id:
			return s
	return {}

func target() -> String:
	if seeking: return "screen"
	match phase:
		"till":
			return "till"
		"carry":
			return "pass"
		"walk","review":
			return recipe.zone
		"stock":
			return "bench" if full() else menu.cabinet_of.get(pin,"")
	return ""

func walk(direction: Vector2, dt: float) -> float:
	if phase not in FloorPlan.MOVING or direction.is_zero_approx():
		return 0
	opened=""
	face = FloorPlan.facing(direction)
	var next := FloorPlan.walk(foot,direction,dt,phase=="stock")
	var distance := next.distance_to(foot)
	foot = next
	return distance

func interact(id: String="") -> String:
	if phase not in FloorPlan.MOVING:
		return "invalid"
	var spot := near()
	if spot=="" or (id!="" and id!=spot):
		return "far"
	if spot=="screen" and can_read():
		face="up"
		seeking = false
		help_read=true
		return "read"
	if phase=="review" and spot==recipe.zone:
		return _resume()
	if phase=="stock":
		if not extra_needed.is_empty():return "need_rush"
		if spot=="bench":
			if not full():
				return "missing"
			phase = "make"
			open_task(1 if sliced_fruit!="" else 0)
			sliced_fruit=""
			return "bench"
		face="up" if stop_at(spot).back else "down"
		opened=spot
		return "cabinet"
	if spot!=target():
		return "wrong_area"
	if phase=="walk":
		phase = "stock"
		foot = FloorPlan.PANTRY
		face = "down"
		return "stock"
	if phase=="till":
		phase = "talk"
		return "visit"
	phase = "pass"
	return "set_down"

func collect(id: String) -> String:
	if phase!="stock" or opened=="" or near()!=opened or not extra_needed.is_empty():return "invalid"
	if id not in menu.contents(opened,menu.day(number)):return "invalid"
	if tray.has(id):return "duplicate"
	if id not in recipe.needs:
		fault("select")
		return "wrong_bin"
	tray.append(id)
	if pin==id:pin=""
	if not recipe.needs.any(func(bin: String)->bool:return menu.cabinet_of[bin]==opened and bin not in tray):
		opened=""
	return "take"

func recommend(id: String) -> String:
	if phase!="talk" or shortage or not advice.has(id) or declined.has(id):
		return "invalid"
	if id!=guest.dish:
		fault("suggest")
		declined.append(id)
		return "declined"
	phase = "assign"
	return "accepted"

func assign(worker: String) -> String:
	if phase!="assign" or table<0 or not menu.data.workers.has(worker):
		return "invalid"
	cat = worker
	phase = "walk"
	foot = FloorPlan.CREW
	face = "down"
	return "selected"

func open_task(index: int) -> void:
	active_index = index
	var task: Dictionary = jobs[index]
	var manual: bool = task.get("manual",guest.wishes.has(task.job))
	work = RecipeStep.new(task,index,specialist(),menu,manual)

func gesture(action: String, side: int=0) -> String:
	if phase!="make" or work==null:
		return "invalid"
	var note := work.act(action,side)
	if note in RecipeStep.MISTAKES:
		fault("make")
	if note=="portion_error":
		# The measured portion only tips into the drink on a successful
		# confirmation. Leave the scoop count, tray and batch intact.
		# Counting per ingredient also keeps a previous ice correction
		# from disclosing a milk request after just one mistake.
		var noted:=has_measure_note()
		portion_misses = portion_misses+1 if last_bad_job==work.job else 1
		last_bad_job = work.job
		help_read = noted
		return note
	if note in ["burnt","strong"]:
		sliced_fruit=board_fruit(jobs) if note=="strong" else ""
		work = null
		active_index = 0
		pin = ""
		art.clear()
		phase = "stock"
		foot = FloorPlan.PANTRY
		face = "down"
	if note!="done":
		return note
	if work.portions and work.job==last_bad_job:
		help_read = true
	if work.method=="draw":
		art = work.strokes.duplicate(true)
	if active_index+1<jobs.size():
		open_task(active_index+1)
		return "done"
	active_index = jobs.size()
	work = null
	foot = FloorPlan.counter(recipe.zone)
	face = "down"
	phase = "carry"
	return "plated"

func fault(kind: String) -> void:
	if not missed.has(kind):
		missed.append(kind)

func stars() -> int:
	var base:=3-int(missed.has("suggest"))-int(missed.has("select") or missed.has("make"))-int(missed.has("serve"))
	return clampi(base,1,1 if alternate!="" else (2 if rush else 3))

func pack() -> Dictionary:
	var stored := home if phase=="review" else foot
	var data:={"plan":2,"number":number,"phase":resume if phase=="review" else phase,"cat":cat,"foot":[stored.x,stored.y],"face":face,"tray":tray,
		"seeking":seeking,"trip":[foot.x,foot.y] if phase=="review" else null,
		"asked":asked,"declined":declined,"missed":missed,"art":art,"index":active_index,
		"work":work.pack() if work else null,"pin":pin,"wrong_guest":wrong_guest,
		"table":table,"delivery_ms":roundi(delivery_ms),"portion_misses":portion_misses,
		"help_read":help_read,"last_bad_job":last_bad_job,"shortage":shortage,"alternate":alternate,"rush":rush,"extra_needed":extra_needed.duplicate()}
	if sliced_fruit!="":data.sliced_fruit=sliced_fruit
	return data

static func subset(values: Variant, allowed: Array) -> bool:
	if not values is Array or values.size()>allowed.size():
		return false
	var seen := {}
	for value: Variant in values:
		if not allowed.has(value) or seen.has(value):
			return false
		seen[value]=true
	return true

func unpack(d: Dictionary) -> bool:
	if not _unpack_base(d) or not d.get("seeking",false) is bool:
		return false
	seeking = d.get("seeking",false)
	if d.get("trip")!=null:
		if phase not in ["stock","make"] or not d.trip is Array or d.trip.size()!=2: return false
		for pos: Variant in d.trip:
			if typeof(pos) not in [TYPE_INT,TYPE_FLOAT] or not is_finite(pos): return false
		home = foot
		foot = Vector2(d.trip[0],d.trip[1])
		if not FloorPlan.valid(foot,false): return false
		resume = phase
		phase = "review"
	return not seeking or phase in ["walk","carry","review"]

func _unpack_base(d: Dictionary) -> bool:
	if d.get("number")!=number or d.get("phase") not in PHASES:
		return false
	phase = d.phase
	if not d.get("alternate") is String or not d.get("shortage") is bool or not d.get("rush") is bool or not d.get("extra_needed") is Dictionary:return false
	shortage=d.shortage
	rush=d.rush
	if shortage and phase!="talk":return false
	if d.alternate!="":
		if phase in ["till","talk"] or not menu.saved_substitute(number,d.alternate):return false
		substitute(d.alternate)
	if rush and phase in ["till","talk"]:return false
	if not d.extra_needed.is_empty() and phase!="stock":return false
	for key: Variant in d.extra_needed:
		if key not in recipe.needs or not RecipeStep.whole(d.extra_needed[key]) or d.extra_needed[key]<1:return false
		extra_needed[key]=int(d.extra_needed[key])
	for field in ["table","delivery_ms","portion_misses"]:
		if not RecipeStep.whole(d.get(field)): return false
	if not d.get("help_read") is bool or not d.get("last_bad_job") is String: return false
	table = int(d.table)
	if table < -1 or table>6 or phase in ASSIGNED and table==-1: return false
	if phase in ["till","talk"] and table!=-1: return false
	if table>=0 and (table>0)!=menu.eats_here(number): return false
	delivery_ms = float(d.delivery_ms)
	if delivery_ms < -1 or delivery_ms > ceilf(travel_time()) or delivery_ms>=0 and not serving(): return false
	portion_misses = int(d.portion_misses)
	help_read = d.help_read
	last_bad_job = d.last_bad_job
	if portion_misses<0 or (portion_misses==0)!=(last_bad_job==""): return false
	if portion_misses>0:
		if not jobs.any(func(step: Dictionary) -> bool: return step.manual and step.job==last_bad_job): return false
		if not d.get("missed") is Array or "make" not in d.missed: return false
	if not d.get("cat") is String or not d.get("asked") is bool or not d.get("pin") is String:
		return false
	if not subset(d.get("tray"),recipe.needs) or not subset(d.get("declined"),advice.filter(func(id: String)->bool:return id!=menu.visit(number).dish)) or not subset(d.get("missed"),FAULTS):
		return false
	cat = d.cat
	if (cat not in menu.data.workers if phase in ASSIGNED else cat!=""):
		return false
	if d.get("face") not in ["left","right","up","down"] or not d.get("foot") is Array or d.foot.size()!=2:
		return false
	for x: Variant in d.foot:
		if typeof(x) not in [TYPE_INT,TYPE_FLOAT] or not is_finite(x):
			return false
	face = d.face
	foot = Vector2(d.foot[0],d.foot[1])
	# Older pantry saves referenced the previous, taller worktop.
	if phase in ["stock","make"] and foot.y>=410 and foot.y<493:foot.y=493
	if phase=="make" and absf(foot.x-836)<=149 and absf(foot.y-654)<=98:foot=FloorPlan.TABLE
	if not FloorPlan.valid(foot,phase in ["stock","make"]):
		return false
	if phase in ["talk","assign"] and near()!="till":
		return false
	if phase in ["pass","receipt"] and near()!="pass":
		return false
	asked = d.asked
	declined = d.declined.duplicate()
	tray = d.tray.duplicate()
	pin = d.pin
	if pin!="" and (phase!="stock" or not recipe.needs.has(pin) or tray.has(pin)):
		return false
	missed = d.missed.duplicate()
	if d.has("sliced_fruit"):
		if phase!="stock" or "make" not in missed or not d.sliced_fruit is String:return false
		if d.sliced_fruit=="" or d.sliced_fruit!=board_fruit(jobs):return false
		if d.sliced_fruit not in tray or d.sliced_fruit in extra_needed:return false
		sliced_fruit=d.sliced_fruit
	if (not declined.is_empty())!=missed.has("suggest") or phase=="till" and (asked or not declined.is_empty()):
		return false
	if phase in ["till","talk","assign","walk"] and (not tray.is_empty() or missed.has("select")):
		return false
	if not RecipeStep.whole(d.get("index")) or not LatteArt.valid(d.get("art")):
		return false
	art = d.art.duplicate(true)
	active_index = int(d.index)
	var finished := phase in ["carry","pass","receipt"]
	if missed.has("make") and not finished and phase not in ["stock","make"] or missed.has("serve") and phase not in ["pass","receipt"]:
		return false
	if not RecipeStep.whole(d.get("plan",1)) or int(d.get("plan",1)) not in [1,2]:return false
	# Before revision 2 a ticket had no plan field. Retain the exact task
	# (including repeated rolls and mixes), the timer and every counted scoop.
	if d.get("plan",1)==1 and (finished or phase=="make"):
		var old_positions: Array[int]=[]
		var old_ingredients: Array[String]=[]
		for i in range(jobs.size()):
			var task: Dictionary=jobs[i]
			if task.get("since",1)>1:continue
			old_positions.append(i)
			if task.has("bin") and task.bin not in old_ingredients:old_ingredients.append(task.bin)
		if not subset(tray,old_ingredients) or tray.size()!=old_ingredients.size():return false
		if finished:
			if active_index!=old_positions.size():return false
			active_index=jobs.size()
		else:
			if active_index<0 or active_index>=old_positions.size() or not d.get("work") is Dictionary or d.work.get("index")!=active_index:return false
			active_index=old_positions[active_index]
			d=d.duplicate(true)
			d.work.index=active_index
		for id: String in recipe.needs:
			if id not in tray:tray.append(id)
	if (finished or phase=="make") and not full():
		return false
	if finished and jobs.back().method=="draw":
		if LatteArt.grade(menu.data.guides[jobs.back().motif],art)<(48 if specialist() else 55):
			return false
	elif not art.is_empty():
		return false
	if not RecipeStep.whole(d.get("wrong_guest",-1)):
		return false
	wrong_guest = int(d.get("wrong_guest",-1))
	if (wrong_guest!=-1)!=missed.has("serve"):
		return false
	if wrong_guest!=-1:
		if table>0:
			if wrong_guest<1 or wrong_guest>6 or wrong_guest==table:return false
		elif wrong_guest not in menu.waiting(number) or wrong_guest==number:return false
	if phase=="make":
		if FloorPlan.nearest(foot,shelves)!="bench" or active_index<0 or active_index>=jobs.size() or not d.get("work") is Dictionary:
			return false
		open_task(active_index)
		return work.unpack(d.work)
	return d.get("work")==null and active_index==(jobs.size() if finished else 0)
