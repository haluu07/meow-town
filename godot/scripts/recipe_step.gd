class_name RecipeStep
extends RefCounted
## A step is committed only by an explicit gesture. Time alone never finishes it.
const TIMERS := ["steep","oven","press","pulse","pour"]
const SWINGS := ["circle","stroke"]
const MISTAKES := ["burnt","over","bad_art","strong","portion_error"]
# A cooled pastry can sit on the rack while the other ticket is served.
# Proofing, active heat and steeping have both a minimum and a deadline.
const RESTS := ["rest","chill","rest_fold","chill_shell","cold_cookie","coolpaste","cool","chillshot"]
const BATHS := ["cool","chillshot"]

var step: Dictionary = {}
var method: String
var job: String
var ingredient: String
var goal: int
var index: int
var expert: bool
var target: float
var low: float
var high: float
var cap: float
var min_art: int
var guide: Array = []
var strokes: Array = []
var grade: int = 0
var count: int = 0
var direction: int = 0
var ms: float = 0
var reopen_ms:=0.0
var heating: bool = false
# A player who carried the vessel to the bath already cleared its rim.
# This affects the entry pose only. Cooling still takes the full duration.
var carried_to_bath:=false
var waiting: bool = false
var portions: bool = false
var arranging: bool:
	get:return job=="garnish" and ingredient=="berry" and portions

func _init(task: Dictionary, at: int, trained: bool, menu: CounterData, custom_amount: bool) -> void:
	step = task
	method = task.method
	job = task.job
	ingredient = task.get("bin","")
	goal = int(task.goal)
	index = at
	expert = trained
	min_art = 48 if trained else 55
	portions = custom_amount and method=="scoop"
	if method == "draw":
		guide = menu.data.guides[task.motif]
	# Preparation time belongs to the recipe. Training widens the window
	# without making tools move faster or changing the requested volume.
	target = 1550.0 + minf(1750.0,goal*9.5)
	var slack := 0.0
	match method:
		"oven":
			target = goal
			slack = 1280 if trained else 940
		"steep":
			target = goal
			slack = 1040 if trained else 750
		"press":
			match job:
				"steam":target=3650
				"tamp":target=1950
				"pipe":target=2740
				"juice","cake_juice":target=2220
				_:target=1850
		"pulse":
			# Three shorter pulses for denser mixtures, two longer passes otherwise.
			target=2060 if goal>=3 else 2370
		"pour":
			match job:
				"extract":target=5200 if goal>=60 else 4600
				"cream","fill","saltfoam":target=2180+goal*13
				"decant":target=3550
				"sparkle":target=3270
				"matcha":target=2610
				"water":target+=270
				"honey","caramel","condense":target+=250
	if slack==0:
		slack=clampf(target*.16,350,640)*(1.28 if trained else 1.0)
	slack *= 1.0-0.021*float(task.get("level",0))
	low = target-slack
	high = target+slack
	cap = target+slack*1.9+240.0
	waiting=method=="steep" and job in RESTS
	if waiting:
		low=target
		high=cap

func running() -> bool:
	return heating and ms<(target if waiting else cap)

func spout_delay() -> float:
	return .62 if job=="extract" else .225

# Hand-held pitchers, kettles, bowls and cartons can pour a thinner
# stream. Pumps, piping bags, squeeze bottles and espresso are separate.
const HAND_POURS:=["water","warm","tea","coldwater","matcha","coffee","saltfoam","sparkle","milk","oats","jug","coconut","creamcup","serve","decant"]
const SLOWEST:=.32

func can_feather() -> bool:
	return method=="pour" and job in HAND_POURS

func begin_hold() -> void:
	# The first hold includes tipping the vessel. On a second hold the
	# same hand movement must not dispense another portion by itself.
	reopen_ms=minf(ms,1000.0*spout_delay()) if method=="pour" else 0.0

func tick(delta_ms: float, holding: bool, rate: float=1.0) -> void:
	if holding and reopen_ms>0.0:
		var opening:=minf(reopen_ms,delta_ms)
		delta_ms-=opening
		reopen_ms-=opening
	# The hand still reaches the lip in real time on every new grip.
	# Reduce only the amount poured after that point, never a timer.
	if holding and rate<1.0 and can_feather():
		var reach:=clampf(spout_delay()*1000.0-ms,0,delta_ms)
		delta_ms=reach+(delta_ms-reach)*clampf(rate,SLOWEST,1.0)
	if running() or (holding and method in ["press","pulse","pour"]):
		ms = clampf(ms+delta_ms,0.0,target if waiting else cap)

func capacity() -> int:
	if step.get("unit",1)==10: return 15
	if step.get("unit",1)==5 and job!="syrup": return 10
	return 6 if job=="syrup" else 4

func band() -> String:
	return "early" if ms<low else ("good" if ms<=high else "late")

func fraction() -> float:
	if method == "draw":
		return grade/100.0
	if method in TIMERS:
		return minf(ms/target,1.0)
	return minf(float(count)/goal,1.0)

func act(action: String, value: int=0) -> String:
	match action:
		"place":
			return "done" if method=="place" else "invalid"
		"heat":
			if method not in ["oven","steep"]:
				return "invalid"
			if not heating:
				carried_to_bath=job in BATHS and value==1
				heating = true
				return "started"
			if ms<low:
				return "early"
			heating = false
			if ms>high:
				ms = 0
				if method=="oven": return "burnt"
				return "strong" if job=="steep" else "over"
			return "done"
		"release":
			if method not in ["press","pulse","pour"]:
				return "invalid"
			if ms<low:
				if method!="pour":
					ms = 0
				return "short"
			if ms>high:
				ms = 0
				return "over"
			if method=="pulse" and count+1<goal:
				ms = 0
				count += 1
				return "pulse"
			return "done"
		"stroke":
			if method not in SWINGS or abs(value)!=1:
				return "invalid"
			if method=="stroke" and direction==value:
				return "turn"
			direction = value
			count += 1
			return "done" if count>=goal else "more"
		"scoop":
			if method!="scoop":
				return "invalid"
			if portions and count>=capacity():
				return "full"
			count += 1
			if portions:
				return "measure"
			return "done" if count>=goal else "more"
		"remove":
			if not portions or count<=0:
				return "invalid"
			count -= 1
			return "less"
		"confirm":
			if portions:
				if count==0:
					return "empty"
				return "done" if count==goal else "portion_error"
			if method!="draw":
				return "invalid"
			if strokes.is_empty():
				return "empty"
			refresh_grade()
			return "done" if grade>=min_art else "bad_art"
		"clear","undo":
			if method!="draw" or strokes.is_empty():
				return "invalid"
			if action=="clear":
				strokes.clear()
			else:
				strokes.pop_back()
			refresh_grade()
			return "ink"
	return "invalid"

func refresh_grade() -> void:
	grade = LatteArt.grade(guide,strokes)

# The archive stores whole milliseconds. A fractional boundary must keep
# the same verdict after a reload, including a missed or burnt batch.
func _saved_ms() -> int:
	var rounded:=roundi(ms)
	if ms<low:return mini(rounded,ceili(low)-1)
	if ms>high:return maxi(rounded,floori(high)+1)
	return clampi(rounded,ceili(low),floori(high))

func pack() -> Dictionary:
	var saved:={"index":index,"ms":_saved_ms(),"heating":heating,"count":count,"direction":direction,"strokes":strokes}
	if method in TIMERS:saved.duration=roundi(target)
	if carried_to_bath and heating:saved.carried_to_bath=true
	return saved

# Older saves stored raw time only. Preserve the dose or the stage of the
# timer including the original green and spoiled bands across an update.
func _legacy_time(elapsed: float) -> float:
	if elapsed==0.0 or method not in TIMERS:return elapsed
	var prior:=1150.0+minf(1200.0,goal*8.8)
	var tolerance:=prior*(.205 if expert else .144)
	match method:
		"steep","oven":
			prior=step.get("prior_ms",target)
			tolerance=(1060 if expert else 775) if method=="oven" else (820 if expert else 540)
		"press","pulse":
			prior=1550 if job=="steam" else 1100
			tolerance=385 if expert else 275
	if job=="extract":
		prior=2160
		tolerance=450 if expert else 336
	tolerance*=1.0-.021*float(step.get("level",0))
	if waiting:return target*minf(1.0,elapsed/prior)
	if elapsed<prior-tolerance:return low*elapsed/(prior-tolerance)
	return target+(elapsed-prior)*(high-target)/tolerance

func unpack(raw: Dictionary) -> bool:
	for field in ["index","ms","direction","count"]:
		if not whole(raw.get(field)):
			return false
	if raw.index!=index or raw.ms<0 or raw.ms>ceilf(cap) or abs(raw.direction)>1 or raw.count<0:
		return false
	if not raw.get("heating") is bool or not LatteArt.valid(raw.get("strokes")):
		return false
	if method!="draw" and not raw.strokes.is_empty():
		return false
	if method in ["steep","oven"]:
		if raw.ms>0 and not raw.heating:
			return false
	elif raw.heating or (raw.ms>0 and method not in TIMERS):
		return false
	if method in SWINGS:
		if (raw.count==0)!=(raw.direction==0):
			return false
	elif raw.direction!=0:
		return false
	if method in ["scoop","pulse","stroke","circle"]:
		if int(raw.count)>(capacity() if portions else goal-1):
			return false
	elif raw.count!=0:
		return false
	count = int(raw.count)
	direction = int(raw.direction)
	# Old cooling timers could run all the way into the red band.
	if raw.has("duration") and raw.duration!=roundi(target):return false
	var elapsed:=float(raw.ms) if raw.has("duration") else _legacy_time(raw.ms)
	ms = minf(elapsed,target if waiting else cap)
	heating = raw.heating
	carried_to_bath=heating and job in BATHS and raw.get("carried_to_bath",false)==true
	strokes = raw.strokes.duplicate(true)
	refresh_grade()
	return true

static func whole(value: Variant) -> bool:
	return typeof(value) in [TYPE_INT,TYPE_FLOAT] and is_finite(value) and value==roundf(value) and absf(value)<=999999999
