class_name PrepPose
extends RefCounted
## A single kinematic solution in counter coordinates. Sprite anchors match
## tools/godot-parts.ts. Rendering and geometric regression tests share it.
const Pastry=preload("res://scripts/pastry_motion.gd")
const Fruit=preload("res://scripts/fruit_paint.gd")
const CUPS := ["cup","shaker","blender","measure"]
const CUP_LEVEL:=.922
const CUP_RADIUS:=70.0
const CUP_DEPTH:=150.0
const SHAKER_LEVEL:=.72
const BLENDER_LEVEL:=.78
const MEASURE_LEVEL:=.88
const UNLOAD_AT:=.24
const TOPPINGS := ["garnish","petal","flake"]
const HOT := ["jug","coffee","mill"]
const SURFACES := ["board","rack","plate","tray","oven"]
const SPOON := Vector2(93,0)
const PITCHER := Vector2(-81,-74)
const TEAPOT := Vector2(149,-65)
const TAMP_FOOT := Vector2(0,10)
const WAND := Vector2(119,57)
const KNOCK_BOX := Vector2(97,137)
const SHOT := Vector2(0,95)
const SAUCER := Vector2(150,174)
const POT_BATH := Vector2(131,147)
const SHOT_BATH := Vector2(104,168)
const SIEVE_GRAINS:=36
const POWDER_GRAINS:=24
const MATCHA_LIP:=Vector2(-92,-4)
const DOSE_LIP:=Vector2(-38,-60)
const DOSE_BEANS:=12
const POUR_JOBS := ["cream","saltfoam","fill","honey","condense","honey_mix","rose","pandan","vanilla","caramel","syrup"]
const PRESS_JOBS := ["lime","juice","kumquat","cake_juice"]
const MIX_TOOLS := {"whisk":"whisk","mash":"masher","sesame":"masher","straw":"masher","mix":"wire","froth":"wire","beat":"wire","beat_wash":"wire","cream_butter":"wire","trim":"knife","cut":"knife","split":"knife","layers":"knife","score":"knife","triangles":"knife","trim_shell":"knife","butter":"knife","wash":"brush","fork":"fork","zest":"zester","smooth":"spatula","dry":"spatula","fold_dry":"spatula"}

var w: RecipeStep
var job: String
var kind: String
var dish: String
var ingredient: String
var action: String
var u: float
var f: float
var held: bool
var quiet: bool
var clock: float
var turn: float
var sweep: float
var count: int
var direction: int
var load_count: int
var filled: float
var flow: float
var release: float
var poured: float
var received: float
var fraction_left: float
var backwards: bool
var source_empty: bool
var chin: Vector2
var support: float
var flow_age: float
var wrist_drop:=0.0
var immersion:=Vector2.ZERO
var contact: float
var rim: Vector2
var surface: Vector2
var left: Vector2
var right: Vector2
var stage: Transform2D
var machine: Transform2D
var basket: Transform2D
var paddle: Transform2D
var tool: Transform2D
var prop: String
var tip: Vector2
var target: Vector2
var hopper: Vector2
var lid: Vector2
var blade: float
var bath_depth:=0.0
var slosh:=0.0
var surge:=0.0
var sieve_left:=0.0
var sieved:=0.0
var matcha_water:=0.0
var matcha_foam:=0.0
var head: float
var loose: float
var radius: float
var depth: float
var stream_start: float
var stream_end: float
var measuring: bool
var tipping: bool
var manual_liquid: bool
var sugar: bool
var serving: bool
var glove_l: bool
var glove_r: bool
var garnish_slot:=0
var finishing_cream:=false
var now: Vector2:
	get: return stage.origin

static func at(anchor: Vector2, scale: float=1.0, angle: float=0.0, mirror: bool=false) -> Transform2D:
	return Transform2D(angle,Vector2(-scale if mirror else scale,scale),0.0,anchor)

## Attach an exact feature on the tool to a point instead of guessing the
## texture centre. Handles track the same rigid transform as the pouring lip.
static func attach(where: Vector2, local: Vector2, k: float, angle: float=0.0, mirror: bool=false) -> Transform2D:
	var mat:=at(where,k,angle,mirror)
	mat.origin-=mat.basis_xform(local)
	return mat

func grip(id: String, where: Vector2, local: Vector2, handle: Vector2, k: float, angle: float=0.0, mirror: bool=false) -> void:
	prop=id
	tool=attach(where,local,k,angle,mirror)
	tip=tool*local
	right=tool*handle

static func range01(v: float, a: float, b: float) -> float:
	return clampf((v-a)/(b-a),0.0,1.0)

func between(a: float,b: float) -> float:
	return smoothstep(a,b,u)

func resolve(s: CafeSession, step: RecipeStep) -> void:
	w=step
	dish=s.current.guest.dish
	job=w.job
	ingredient=w.ingredient
	quiet=s.quiet
	clock=s.timer
	var anim:=s.motion
	action=anim.action if anim.task==step and not quiet else ""
	var preview:=s.pickup_u!=0 and s.input_action in ["scoop","place","heat"] and not quiet and not anim.task
	if preview:action="immerse" if s.input_action=="heat" and not w.heating else s.input_action
	u=absf(s.pickup_u) if preview else (anim.u if action!="" else 0.0)
	held=s.held and action!="release"
	var running:=action!=""
	count=w.count+int(action=="scoop") if preview else (anim.count if running else w.count)
	direction=anim.side if running else w.direction
	if preview and s.pickup_u<0:direction=-1
	var phase:=smoothstep(0.0,1.0,u)
	var tick:=step.method in RecipeStep.TIMERS
	var stroke:=action=="stroke"
	turn=(phase*TAU*direction if stroke else 0.0)
	sweep=sin(PI*phase)*direction if stroke else 0.0
	if not quiet and s.input_action=="swipe" and not running:
		turn+=s.gesture_arc
		sweep=s.stroke_preview
	# Personalized measures use a separate cup, so a correction is made
	# before combining ingredients. No customer target drives this fill.
	tipping=w.portions and not w.arranging and action=="confirm"
	measuring=w.portions and not (tipping or w.arranging)
	manual_liquid=w.portions and w.step.get("unit",1)>1
	sugar=job in ["flour","sugarcake","yeast","baking","pinch","dough_salt","chocolate","chips","flake","season"]
	var adding:=action=="scoop"
	var removing:=action=="remove"
	load_count=count
	if adding and u<.8:load_count-=1
	if removing and u<UNLOAD_AT:load_count+=1
	filled=float(count)
	if adding:filled+=smoothstep(.37,.81,u)-1.0
	if removing:filled+=1.0-smoothstep(.18,.69,u)
	f=w.fraction() if tick else clampf((count-(1.0-phase if stroke else 0.0))/maxf(1,w.goal),0,1)
	if step.method=="place":f=between(.10,.89)
	if measuring:f=filled/w.capacity()
	if tipping:f=smoothstep(.36,.82,u)
	if action=="heat":f=1.0
	if action=="release" and anim.closing:
		f=lerpf(f,1.0,smoothstep(0,.35,u))
	elif action=="release" and job in ["tamp","steam"]:
		f=minf(1,anim.hold_origin+anim.hold_age*1000.0/w.target)
	if w.method=="pulse":
		f=clampf((count+(w.fraction() if not running else float(anim.closing)))/w.goal,0,1)
	_flow(anim,adding,removing)
	kind="measure" if measuring else w.step.vessel
	sieve_left=0.0
	sieved=0.0
	matcha_water=0.0
	matcha_foam=0.0
	if job in ["strain","flour"]:_sifting()
	if job=="warm" or job=="whisk":
		sieved=1.0
		matcha_water=received if job=="warm" else 1.0
		if job=="whisk":matcha_foam=smoothstep(.045,.99,f)
	garnish_slot=0
	finishing_cream=false
	if kind=="cup" and (job in TOPPINGS or job=="drizzle"):
		for i in range(w.index):
			var prior: Dictionary=s.current.jobs[i]
			if prior.vessel!="cup":continue
			if prior.job in TOPPINGS:garnish_slot+=1
			if prior.job=="cream":finishing_cream=true
	prop=""
	tool=Transform2D.IDENTITY
	machine=Transform2D.IDENTITY
	basket=Transform2D.IDENTITY
	glove_l=false
	glove_r=false
	head=0.0
	loose=0.0
	blade=0.0
	bath_depth=0.0
	slosh=0.0
	surge=0.0
	lid=Vector2.ZERO
	radius=75
	depth=145
	chin=Vector2(-55,-27)
	support=0
	tip=Vector2.ZERO
	hopper=Vector2.ZERO
	stage=at(Vector2(-42,156))
	rim=now
	surface=now
	left=Vector2(-172,157)
	right=Vector2(158,158)
	match kind:
		"shaker","blender","cup","measure":_glass(s)
		"jug","coffee","mill":_coffee()
		"pot":_pot()
		"mug":
			stage=at(Vector2(-30,187),1.37)
			rim=stage*Vector2(0,-72)
			surface=rim+Vector2(0,5)
			left=stage*Vector2(-79,-37)
		"bowl","stove","tea":
			stage=at(Vector2(-36,119),1.14)
			rim=now
			surface=now+Vector2(0,2 if kind=="tea" else 7)
			left=stage*Vector2(-91,25)
		"board","tray","plate","rack","oven":_pastry(s.current.jobs)
	target=surface
	if kind=="oven":chin=Vector2(68,-23)
	if prop!="":return
	if backwards:
		# Decant an excess measure into a separate return cup, never pour
		# fresh product into the measure while its level is going down.
		_return_pour()
		return
	if job=="egg_paste":
		_egg_portion()
		return
	if job in ["soften","egg","crack","transfer"]:
		tip=rim+Vector2(43-42*between(.06,.44),-77+13*sin(f*PI))
		if job in ["egg","crack"]:
			# Bring the intact egg close to the bowl, then crack and lift
			# above its centre. The halves separate only after the drop.
			tip.y+=39.0*between(.02,.20)*(1.0-between(.21,.35))
			var space:=61.0+36*between(.31,.66)
			left=tip+Vector2(-space,-5-16*between(.55,.93))
			right=tip+Vector2(space,-5-16*between(.55,.93))
		elif job=="transfer":
			tip=rim+Vector2(-40+29*between(.06,.41),-80)
			tool=attach(tip,Vector2(87,0),.72,.12+1.08*between(.13,.78))
			left=tool*Vector2(-141,-6)
			var spatula:=tool*Vector2(-32+106*between(.16,.54),1)
			right=spatula+Vector2(95,-52)
		else:
			right=tip+Vector2(39,-18)
		prop="bake_add"
		return
	if measuring and job=="cream":
		# A spoon transfers whipped cream into a bag held open by the
		# measuring jug. Do not pour whipped cream like milk.
		_scoop()
	elif tipping and job=="cream":
		_pour()
	elif tipping:
		_source_cup("measure")
	elif w.method=="pour" and job!="extract" or manual_liquid:
		_pour()
	elif w.method=="scoop" or job=="fruit":
		_scoop()
	elif w.method in RecipeStep.SWINGS and job not in ["shake","grind","swirl"]:
		_stroke()
	elif job in PRESS_JOBS:
		var aim:=rim+Vector2(13 if job=="kumquat" else 28,-55-contact*6)
		var hold:=37 if job=="kumquat" else 46
		grip("squeeze",aim,Vector2(0,26),Vector2(hold,-8),1.08,-.12)
	elif job in ["cap","lid","open","unlid"]:
		right=stage*(lid+Vector2(0,-20))
	elif job in ["petal","garnish","pat","spice"]:
		_pinched()

# Each grain leaves the sieve once. Count its arrival at the bowl, not
# the gesture that released it. A paused or resumed sieve has no free fall.
static func grain_window(i: int) -> Vector2:
	var start:=.055+.54*i/(SIEVE_GRAINS-1.0)
	return Vector2(start,start+.30+.017*(i%5))

func sieve_at(phase: float) -> Vector2:
	if job=="flour":return rim+Vector2(13+(-22 if direction<0 else 22)*sin(TAU*phase*2),-83)
	var wave:=direction*sin(PI*smoothstep(0,1,phase))
	return rim+Vector2(4+wave*27,-90-5*absf(wave))

func _sifting() -> void:
	var falling:=action in ["stroke","scoop"]
	var released:=0
	var landed_grains:=0
	if falling:
		for i in range(SIEVE_GRAINS):
			var times:=grain_window(i)
			if u>=times.x:released+=1
			if u>=times.y:landed_grains+=1
	var prior:=count-int(falling)
	filled=prior+landed_grains/float(SIEVE_GRAINS)
	sieved=clampf(filled/w.goal,0,1)
	sieve_left=1.0-released/float(SIEVE_GRAINS)
	if job=="strain":
		sieve_left=(w.goal-prior-1.0+sieve_left)/w.goal
		f=sieved

static func powder_window(i: int) -> Vector2:
	return Vector2(.44,.61)+Vector2.ONE*(i*.008)

func powder_landed() -> float:
	var n:=0
	for i in range(POWDER_GRAINS):
		if u>=powder_window(i).y:n+=1
	return n/float(POWDER_GRAINS)

func _flow(anim: PrepMotion,adding: bool,removing: bool) -> void:
	release=phase01() if action=="release" else 0.0
	var entry_time:=w.spout_delay()
	flow_age=anim.hold_age
	wrist_drop=0.0
	contact=1.0-smoothstep(.40,1.0,u) if action=="release" else (smoothstep(0.0,entry_time,flow_age) if held else 0.0)
	if quiet and held:contact=1.0
	flow=0.0
	stream_start=0.0
	stream_end=1.0
	poured=0
	received=f
	fraction_left=0
	backwards=measuring and manual_liquid and removing and job!="cream"
	source_empty=false
	if measuring and job=="cream" and (adding or removing):
		filled=count+1.0-between(UNLOAD_AT,.41) if removing else count-1.0+between(.67,.8)
		f=filled/w.capacity()
	if w.method=="pour":
		_liquid(anim,entry_time)
		if anim.pour_rate<1.0 and w.can_feather():
			flow*=anim.pour_rate
			# The lip and the gripping paw move together. Never lower a
			# parked pitcher or change the angle determined by its fill.
			if not quiet:wrist_drop=contact*(1.0-anim.pour_rate)/(1.0-RecipeStep.SLOWEST)
	elif w.method=="press":
		poured=range01(f,.065,.974)
		received=poured
		if held:
			flow=1.0 if quiet else smoothstep(entry_time*.72,entry_time,flow_age)
			stream_end=1.0 if quiet else smoothstep(entry_time*.72,entry_time+.087,flow_age)
			received=range01(f,.13,1)
		elif action=="release":
			stream_start=range01(u,.05,.42)
			flow=1.0-smoothstep(0,1,stream_start)
			received=lerpf(range01(w.fraction(),.13,1),poured,stream_start)
		if job in ["tamp","steam","blend","pipe"]:
			received=f
	if measuring and manual_liquid and job!="cream" and (adding or removing):
		contact=between(.0,.28)*(1.0-between(.84,1.0))
		flow=between(.23,.33)*(1.0-between(.73,.88))
		stream_end=between(.23,.39)
		stream_start=between(.7,.88)
		poured=between(.25,.72)
		received=between(.39,.88)
		filled=(count-1.0+received) if adding else (count+1.0-poured)
		f=filled/w.capacity()
	if tipping:
		contact=between(0,.31)*(1.0-between(.86,1.0))
		flow=between(.29,.38)*(1.0-between(.75,.88))
		stream_end=between(.29,.46)
		stream_start=between(.74,.88)
		poured=between(.31,.75)
		received=between(.46,.88)
		f=received
	source_empty=poured>.999

## Time to the lip is separate from time through the air. When the player
## lets go halfway down, let that same stream land before lifting the tool.
func _liquid(anim: PrepMotion,entry_time: float) -> void:
	var opening:=entry_time*1000.0/w.target
	poured=range01(f,opening,.974)
	received=poured
	if not held and action!="release":return
	var prior:=range01(anim.hold_origin,opening,.974)
	var travel:=.087 if job!="extract" else .116
	var active:=maxf(0,flow_age-entry_time)
	if action=="release":
		contact=smoothstep(0,entry_time,flow_age)*(1.0-smoothstep(.53,1,u))
	if active<=.00001:
		poured=prior
		received=prior
		stream_end=0
		return
	var flight:=anim.clips[0].elapsed if action=="release" else 0.0
	var front:=1.0 if quiet else smoothstep(0,travel,active+flight)
	var tail:=smoothstep(0,travel,flight)
	stream_end=front
	stream_start=maxf(tail,smoothstep(.971,.999,w.fraction()))
	var strength:=smoothstep(0,.036,active)
	flow=strength*(1.0-tail)*(1.0-smoothstep(.972,1.0,w.fraction()))
	if stream_end-stream_start<=.003:flow=0
	var at_release:=w.fraction()
	var in_glass:=maxf(prior,range01(at_release,opening+travel*1000.0/w.target,1.0))
	if not quiet:
		var rise:=smoothstep(travel,travel+.105,active)
		in_glass=lerpf(prior,in_glass,rise)
	# Finish the last drops only after the leading edge touches the drink.
	var delay:=maxf(0,travel-active)
	var landed:=smoothstep(delay,travel,flight) if delay<travel else 0.0
	received=lerpf(in_glass,poured,landed)

func _return_pour() -> void:
	var home:=stage
	var extra:=MEASURE_LEVEL/w.capacity()
	var amount:=lerpf(PourProfile.volume_at(extra*(count+1)),PourProfile.volume_at(extra*count),poured)
	var start:=at(Vector2(136,193),.91)
	var dest:=start*Vector2(0,-91)
	var outlet:=dest+Vector2(-26,-47)
	var angle:=-PourProfile.tilt(radius,depth,amount)
	var mat:=attach(outlet,Vector2(radius,-depth),.88,angle)
	mat.origin=home.origin.lerp(mat.origin,contact)
	stage=at(mat.origin,lerpf(.96,.88,contact),angle*contact)
	tip=stage*Vector2(radius,-depth)
	rim=stage*Vector2(0,-depth)
	left=stage*Vector2(-radius*.86,-44)
	right=start*Vector2(49,-38)
	tool=start
	target=start*Vector2(-10,-7-18*received)
	fraction_left=amount
	prop="return"

func _glass(s: CafeSession) -> void:
	var blender:=kind=="blender"
	var shaker:=kind=="shaker"
	radius=86 if blender else (76 if shaker else (64 if measuring else CUP_RADIUS))
	depth=173 if blender else (164 if shaker else (108 if measuring else CUP_DEPTH))
	var base:=Vector2(-30,193 if not blender else 151)
	var active:=job=="shake" and not measuring
	var a:=0.0
	var lift:=0.0
	if active and not quiet:
		var upright:=s.stroke_axis==Vector2.DOWN
		var preview:=s.stroke_preview
		# Start and finish on the mat. Only the first and last beats
		# include the extra lift, so the middle strokes have equal length.
		lift=1.0 if count>0 else 0.0
		if action=="stroke":
			var clip:=s.motion.clips[0]
			upright=clip.upright
			preview=clip.preview*(1.0-smoothstep(0,.18,u))
			var lead:=.26 if count==1 else 0.0
			var time:=u*(.66+lead+(.26 if count==w.goal else 0.0))
			var beat:=range01(time,lead,lead+.66)
			if count==1:lift=smoothstep(0,lead,time)
			if count==w.goal:lift=1.0-smoothstep(.66,.92,time)
			var wave:=beat*PI
			a=direction*sin(wave)
			# The ice and the liquid turn slightly after the hands.
			slosh=direction*(.84*sin(wave)-.48*sin(2.0*wave))
		base+=Vector2(9*lift,-47*lift)
		if upright:
			# Leave room for the mat on the downbeat. Cold fruit and ice
			# follow the hands with a delay inside the sealed shaker.
			surge=slosh
			slosh*=.16
			base.y+=a*(37 if a>0 else 55)
			base.y+=preview*(30*lift if preview>0 else 37)
			a=a*.16+preview*.21
		else:
			base+=Vector2(71*a+42*preview,-22*a-11*absf(a))
			a+=preview*.46
		sweep=a
	head=a*.059
	if job=="blend":
		blade=1.0-release if action=="release" else smoothstep(0,.33,flow_age)*float(held)
		if not quiet:base.x+=sin(clock*64)*2.5*blade
	stage=at(base,.88 if blender else .96,a*.27)
	rim=stage*Vector2(0,-depth)
	surface=rim
	left=stage*Vector2(-radius*.91,-41)
	if active:
		left=stage*Vector2(-radius*(.91-lift*.31),-41+lift*31)
		right=stage*Vector2(16*lift,-depth-29+lift*5)
	if job=="blend":
		left=stage*Vector2(-radius*.7,-depth-14)
		right=stage*Vector2(27,34)
	if job in ["cap","lid","open","unlid","shake","blend"]:
		var lifted:=f if job in ["open","unlid"] else (1.0-f if job in ["cap","lid"] else 0.0)
		# Clear the rim before sliding the lid aside. Reverse the same
		# path to seal the vessel, with the paw tracking the knob.
		lid=Vector2(106*smoothstep(.30,1.0,lifted),-depth-9-34*lifted-54*sin(lifted*PI))

func _pot() -> void:
	stage=at(Vector2(-27,120),.94)
	if job=="tea_filter":
		stage.origin.x-=59.0*between(.63,1)
	if job=="cool":
		stage.origin=_bath_path(Vector2(-86,120),Vector2(POT_BATH.x,116),90.0)
		lid=Vector2(0,-53)
		if action!="heat":lid+=Vector2(88,-56)*(1.0-smoothstep(0,.115,_bath_entry(.30)))
	rim=stage*Vector2(0,-55)
	var rise:=received if job=="water" else (0.0 if job in ["leaves","spice"] else 1.0)
	surface=stage*Vector2(0,lerpf(60,-25,rise))
	left=stage*Vector2(-129,14)
	if job=="leaves":
		var reach:=between(0,.36)
		var tilt:=between(.34,.60)
		grip("tea_scoop",rim+Vector2(77*(1-reach),-72+20*tilt),SPOON,Vector2(6,0),.93,-.85*tilt,true)
	if job=="steep":
		# Reach for the loop only after stopping the clock.
		var hand:=rim+Vector2(16,-22)
		right=right.lerp(hand,between(.01,.99))
	if job=="tea_filter":
		# Leave the infuser over the tea until the last drops have fallen.
		tip=Vector2(-27,68)+Vector2(177*between(.63,.94),-98*between(.06,.40)+134*between(.82,1))
		right=tip+Vector2(16,-22)
		prop="strainer"
	if job=="cool":right=stage*(lid+Vector2(13,-23))

func _bath_entry(clear: float) -> float:
	if action=="immerse":return clear*u
	if w.carried_to_bath:return lerpf(clear,1.0,f)
	return f

# The hand lifts first, clears the rim, then lowers. From the ready state
# the vessel stays put until the player deliberately takes it out.
func _bath_path(start: Vector2,rest: Vector2,clearance: float) -> Vector2:
	var out:=action=="heat"
	var entry:=_bath_entry(.37 if job=="chillshot" else .30)
	var travel:=1.0-between(.43,.92) if out else smoothstep(.19,.30,entry)
	var up:=between(.01,.29) if out else smoothstep(.11,.22,entry)
	var down:=between(.80,1) if out else smoothstep(.30,.415,entry)
	if job=="chillshot":
		if out:start=Vector2(-23,198)
		else:
			up=smoothstep(.015,.14,entry)
			travel=smoothstep(.09,.37,entry)
			down=smoothstep(.37,.51,entry)
	bath_depth=1.0-up if out else down
	var point:=start.lerp(rest,travel)
	point.y-=clearance*(up-down)
	if not quiet and not out and w.heating:
		var stir:=sin((f-.4)*TAU*2.8)*smoothstep(.42,.53,f)*(1.0-smoothstep(.83,1.0,f))
		point.x+=stir*5.0
	return point

static func bean_start(i: int) -> float:
	return .34+.016*i

static func bean_end(i: int) -> float:
	return .56+.024*i

func mill_beans() -> int:
	if job=="grind":return roundi(DOSE_BEANS*(1.0-f))
	var n:=0
	while n<DOSE_BEANS and u>=bean_end(n):n+=1
	return n

static func ground_start(i: int) -> float:
	return .34+.005*i

func _coffee() -> void:
	if kind=="mill":
		stage=at(Vector2(-12,193),1.04)
		rim=stage*Vector2(0,-145)
		surface=rim
		left=stage*Vector2(-78,-40)
		if job=="beans":
			var lip:=rim+Vector2(91-60*between(0,.37)+59*between(.7,1),-39)
			grip("bean_cup",lip,DOSE_LIP,Vector2(45,-28),1,-.15-1.39*between(.13,.61)+1.28*between(.74,1))
		else:
			tip=stage*Vector2(77*cos(turn),-187+22*sin(turn))
			right=tip-Vector2(0,18)
			prop="grinder"
		return
	machine=at(Vector2(-135,63),.86)
	chin=Vector2(66,-22)
	if kind=="jug":
		if job in ["jug","swirl"]:chin=Vector2(-54,-28)
		var fixed_tip:=machine*WAND
		var rest:=Vector2(125,136)
		var jug_base:=rest
		if job=="jug":jug_base=Vector2(-42,136)
		if job=="steam":
			# Lower the lip clear of the wand, slide the jug underneath,
			# then stretch the milk and raise it for the rolling phase.
			var milk_y:=-53.0-6.0*f
			var air:=smoothstep(.20,.51,f)
			var live:=fixed_tip+Vector2(9,-milk_y-2-10*air)
			var reach:=range01(f,0,.23)
			if action=="release":reach*=1.0-between(.25,1)
			jug_base.x=lerpf(rest.x,live.x,smoothstep(.10,.76,reach))
			jug_base.y=lerpf(lerpf(rest.y,199.0,smoothstep(.0,.29,reach)),live.y,smoothstep(.69,1,reach))
			# Stop the valve before breaking the surface, even on a short hold.
			flow=smoothstep(.23,.30,f)*((1.0-between(.0,.20)) if action=="release" else float(held))
			left=machine*Vector2(-78,-107)
		if job=="swirl":
			jug_base=Vector2(-15,129)+Vector2(18*cos(turn),sin(turn)*10-absf(sin(turn*.5))*12)
		stage=at(jug_base,1.08,.07*sin(turn))
		rim=stage*Vector2(-9,-56)
		surface=stage*Vector2(-9,-49-5*(f if job=="steam" else 0.0))
		right=stage*Vector2(79,-19)
		if job=="jug":
			left=stage*Vector2(-55,13)
			return
		if job in ["purge","wipe_wand"]:
			left=machine*Vector2(-74,-111)
			flow=between(.02,.2)*(1.0-between(.32,.45))
			if job=="wipe_wand":
				# Draw the cloth down the wand, put it aside, then briefly
				# open the valve. Never fire steam through a paw or towel.
				var cloth_home:=Vector2(71,193)
				tip=cloth_home.lerp(fixed_tip-Vector2(0,29),between(.01,.27))
				tip.y+=36*between(.27,.51)
				tip=tip.lerp(cloth_home,between(.51,.70))
				right=tip+Vector2(32,1)
				flow=between(.7,.78)*(1.0-between(.90,.99))
		prop="wand"
		return
	if job in ["filter","level","tamp","wipe_rim"]:
		chin=Vector2(-45,-25)
		stage=at(Vector2(-13,152),1.25,0,true)
		basket=stage
		left=basket*Vector2(126,4)
		rim=stage*Vector2(0,-4)
		var pressure:=smoothstep(.38,.82,f) if job=="tamp" else float(job=="wipe_rim")
		loose=1.0-f if job=="level" else float(job=="filter")
		surface=stage*Vector2(0,lerpf(-12,-6,pressure)-5*loose)
		match job:
			"filter":
				var lip:=rim+Vector2(76*(1.0-between(0,.32))+90*between(.72,1),-86)
				grip("grounds",lip,DOSE_LIP,Vector2(47,-18),.96,-.24-1.36*between(.10,.48)+1.35*between(.76,1))
			"level":
				var start:=surface+Vector2(sweep*49,-1)
				grip("leveler",start,Vector2(0,47),Vector2(11,-27),1.1,-.03*sweep)
			"tamp":
				var gap:=lerpf(68*(1.0-smoothstep(0,.38,f)),68.0,release)
				grip("tamp",surface-Vector2(0,gap),TAMP_FOOT,Vector2(0,-75),1.19)
			"wipe_rim":
				f=phase01()
				var a:=-PI*.5+TAU*f*(-1 if direction<0 else 1)
				tip=rim+Vector2(cos(a)*63,sin(a)*21)
				right=tip+Vector2(26,-19)
				prop="rim_cloth"
		return
	stage=machine
	rim=machine*Vector2(0,-7)
	surface=machine*(SHOT-Vector2(0,8+31*f))
	var locked:=machine*at(Vector2(0,-7),.77)
	basket=locked
	left=machine*Vector2(-105,130)
	right=machine*Vector2(321,141)
	match job:
		"mount":
			var reach:=between(.03,.7)
			var anchor:=rim+Vector2(95*(1-reach),55*(1-reach))
			basket=at(anchor,lerpf(.82,.86*.77,reach),.46*(1.0-between(.60,1)))
			right=basket*Vector2(127,3)
			var pos:=machine*SHOT+Vector2(-76,49)*(1-between(.49,1))
			left=pos+Vector2(-24,-9)
		"extract":
			left=machine*Vector2(-81,-123)
			tip=basket*Vector2(0,39)
			flow=flow*maxf(.12,smoothstep(.07,.27,f))*(1.0-.43*smoothstep(.72,1,f))
		"knock":
			var lean:=between(.22,.56)
			var travel:=between(.02,.33)
			var pos:=(machine*SHOT).lerp(Vector2(-235,198),travel)
			pos.y-=14*sin(travel*PI)
			left=(pos+Vector2(42,-20)).lerp(Vector2(-156,212),between(.34,.61))
			var drop:=sin(PI*between(.53,.75))
			var pass_to:=KNOCK_BOX-Vector2(0,53-39*drop)
			basket=at(rim.lerp(pass_to,lean)+Vector2(0,19*sin(PI*lean)),lerpf(.86*.77,.91,lean),.23*sin(f*PI))
			right=basket*Vector2(132,5)
			tip=basket.origin
		"flush","prepare_filter":
			var anchor:=rim+Vector2(123*between(.51,.83),52+45*between(.5,1))
			basket=at(anchor,.79,.18*between(.58,.88))
			left=machine*Vector2(-81,-123)
			right=basket*Vector2(129,3)
			tip=rim
			surface=basket*Vector2(0,-4)
			flow=between(.04,.2)*(1.0-between(.38,.51))
			var rag:=surface+Vector2(30*sin(TAU*f),-10)
			left=left.lerp(rag+Vector2(-15,-13),between(.34,.65))
			support=between(.52,.65)
		"chillshot":
			tip=_bath_path(Vector2(-235,198),Vector2(SHOT_BATH.x,197),70.0)
			var change:=smoothstep(-113,-15,tip.x)
			var take:=smoothstep(-204,-113,tip.x)
			var support_at:=tip+Vector2(48-75*take,-26)
			left=support_at.lerp(Vector2(-223,190),change)
			right=Vector2(223,189).lerp(tip+Vector2(48,-31),take)
	prop="espresso"

func phase01() -> float:
	return smoothstep(0,1,u)

func _source_cup(source: String) -> void:
	# Hold the lip above the opening while the body rotates about it.
	var wide:=86 if source=="blender" else (64 if source=="measure" else 76)
	var high:=173 if source=="blender" else (108 if source=="measure" else 164)
	var dry:=tipping and not manual_liquid
	var start_fill:=SHAKER_LEVEL if source=="shaker" else BLENDER_LEVEL
	if tipping:start_fill=float(count)/w.capacity()*MEASURE_LEVEL
	fraction_left=PourProfile.volume_at(start_fill)*(1.0-poured)
	var tilt:=PourProfile.tilt(wide,high,fraction_left)
	var pivot:=contact
	if dry:
		tilt=-1.37-.32*between(.31,.62)
		pivot=between(0,.33)*(1.0-between(.76,.99))
	var a:=lerpf(-.07,tilt,pivot)
	var k:=.69 if source=="measure" else .63
	var gap:=41.0 if dry else lerpf(20,46,fraction_left)
	var lip:=rim+Vector2(gap+51*(1-pivot),-43-7*pivot+13*wrist_drop)
	grip("pour_"+source,lip,Vector2(-wide,-high),Vector2(wide+20 if source!="shaker" else 36,-high*.49),k,a)

## Stable per-piece handover prevents duplicate ice (source and glass)
## and prevents a scoop from vanishing for a frame at contact.
static func pieces(id: String, name: String) -> int:
	if name in ["garnish","petal","flake","pat"]:return 1
	return 4 if id=="pearls" else 2

## Each spoonful of ice or boba occupies one row so a correction can
## actually pick up the top portion without crossing the rest.
static func measure_slot(id: String, i: int) -> Vector2:
	if id=="pearls":return Vector2((i%4-1.5)*19+2*cos(i*4),-11-floorf(i/4.0)*18+sin(i*2)*1.5)
	if id=="ice":return Vector2((i%2-.5)*36+3*sin(i*3.28),-15-floorf(i/2.0)*24-(i%2)*2)
	return Vector2((i%2-.5)*41,-19-floorf(i/2.0)*36)

static func drop_window(j: int, n: int, handover: bool) -> Vector2:
	var stagger:=float(j)/maxi(1,n-1)
	if handover:return Vector2(.29,.573)+Vector2(.243,.263)*stagger
	return Vector2(.48,.748)+Vector2(.071,.05)*stagger

func landed(n: int, handover: bool) -> int:
	var result:=0
	for i in range(n):
		if u>=drop_window(i,n,handover).y:result+=1
	return result

func _pour_lip(offset: float=22.0) -> Vector2:
	return rim+Vector2(offset+63*(1-contact),-41-8*contact+14*wrist_drop)

func _pour() -> void:
	var angle:=lerpf(-.08,-.68-.44*poured,contact)
	var lip:=_pour_lip(34)
	if job=="decant" or job=="serve":
		_source_cup("blender" if job=="decant" else "shaker")
	elif job in ["water","warm","tea","coldwater"]:
		if job=="tea":
			fraction_left=.73*(1.0-poured)
			angle=lerpf(-.06,-.57-.50*poured,contact)
		grip("tea-pot" if job=="tea" else "kettle",lip,TEAPOT,Vector2(-131,7),.50,angle,true)
	elif job=="matcha":
		fraction_left=1.0-poured
		grip("matcha_bowl",lip,MATCHA_LIP,Vector2(75,28),.72,angle-.08)
	elif job=="coffee":
		fraction_left=.77*(1-poured)
		var tilt:=PourProfile.tilt(38,60,fraction_left,PourProfile.SHOT_TAPER)
		grip("shot",lip,Vector2(-38,-64),Vector2(57,-34),.98,lerpf(-.07,tilt,contact))
	elif job=="saltfoam":
		# Pour a thin float from a small pitcher, keeping the lip low
		# and moving gently across the surface to preserve the layers.
		var aim:=rim+Vector2(51*(1-contact)+21-33*received,-24-8*(1-contact)+6*wrist_drop)
		fraction_left=.72*(1-poured)
		grip("jug",aim,PITCHER,Vector2(78,-18),.74,angle)
	elif job in POUR_JOBS:
		var cream:=job in ["cream","fill"]
		var syrup: String={"honey":"honey","honey_mix":"honey","condense":"condensed","syrup":"sugar","caramel":"honey","pandan":"condensed","rose":"honey","vanilla":"condensed"}.get(job,"cream")
		if cream:
			lip=rim+Vector2(61*(1.0-contact)+cos(f*TAU*2)*21*(1-f),-14-29*f)
			if kind=="plate":
				target=stage*Pastry.glaze(dish,received)
				lip=target-Vector2(0,16+32*(1-contact))
		if job=="honey" and kind=="plate":
			lip=rim+Vector2(-65+128*received,-51)
			target=rim+Vector2(-65+128*received,1+11*sin(5*PI*received))
		grip("bottle-"+syrup,lip,Vector2.ZERO,Vector2(5,-93),.69,.5)
	elif job=="sparkle":
		grip("soda",rim+Vector2(50+50*(1-contact),-46+13*wrist_drop),Vector2(-11,-113),Vector2(17,-44),.97,angle*1.35)
		target.x+=42
	elif job in ["milk","oats"] and kind=="mug":
		lip=lip.lerp(rim+Vector2(2,-17),smoothstep(.47,.94,f)*contact)
		fraction_left=.88-.77*poured
		grip("jug",lip,PITCHER,Vector2(78,-18),.88,angle)
	else:
		grip("carton",lip,Vector2(-40,-117),Vector2(31,-58),.89,angle*1.39)

func _scoop() -> void:
	hopper=Vector2(126,195)
	if measuring and action=="remove":
		_unload()
		return
	var a:=u
	var start:=hopper+Vector2(7,-96)
	var dip:=sin(PI*smoothstep(0,.24,a))*29
	if job=="fruit":
		# Leave the bowl visible while waiting for input. Dip beneath the
		# portion before lifting it out of the bowl and over the vessel.
		start=hopper+Vector2(14,-136)
		dip=sin(PI*smoothstep(0,.32,a))*63
	var end:=rim+Vector2(12,-49)
	var travel:=smoothstep(.16,.49,a)*(1.0-smoothstep(.76,1.0,a))
	var center_pt:=start.lerp(end,travel)
	center_pt.y+=dip-32*sin(PI*travel)
	var tilt:=-.07-.92*smoothstep(.46,.64,a)*(1-smoothstep(.72,.92,a))
	grip("scoop",center_pt,SPOON,Vector2(5,0),.96,tilt,true)
	if job=="flour":
		grip("sieve",sieve_at(u),Vector2.ZERO,Vector2(108,0),.94)
	if job in ["garnish","pat","petal"] and not measuring:_pinched()

## Scoop out the uppermost portion, clear the rim, and empty the spoon
## into a separate bowl. The spoon is longer when it reaches the bottom.
func _unload() -> void:
	var per:=pieces(ingredient,job)
	var low:=(measure_slot(ingredient,count*per)+measure_slot(ingredient,(count+1)*per-1))*.5
	if job=="cream":low=Vector2(0,-depth*MEASURE_LEVEL*(count+.5)/w.capacity())
	# The outer end of the spoon sits below its centre when vertical.
	# Keep it above the bottom ring even when removing the last scoop.
	var pick:=stage*Vector2(low.x,minf(-38,low.y+4))
	var approach:=rim-Vector2(0,41)
	var dip:=between(.0,UNLOAD_AT)*(1.0-between(.33,.57))
	var carry:=between(.56,.79)
	var drop:=between(.76,.90)*(1.0-between(.93,1.0))
	var bowl:=hopper-Vector2(0,126)
	var point:=approach.lerp(pick,dip).lerp(bowl,carry)
	point.y-=26*sin(PI*carry)
	var angle:=lerpf(-.12,-1.22,dip)-.99*drop
	grip("scoop",point,SPOON,Vector2(5,0),.70,angle,true)
	right+=Vector2.RIGHT.rotated(angle)*(22.0+maxf(0.0,point.y-rim.y-29.0)*dip)

func _pinched() -> void:
	var a:=smoothstep(.07,.69,u)
	var dest:=stage*topping(garnish_slot,job,ingredient) if kind=="cup" else rim
	if job=="garnish" and kind=="plate":dest=stage*Vector2(0,-76)
	tip=(rim+Vector2(100,-62)).lerp(dest,a)
	tip.y-=18*sin(PI*a)
	var grip_x:=clampf(float(Fruit.SPANS.get(ingredient,40))*.45+14,31,43)
	right=tip+Vector2(grip_x,-23)-Vector2(-45,52)*between(.70,.94)
	prop="pinch"

## A garnish is pinched onto the glass, flakes are sprinkled over the
## drink. The same rest position is used during and after hand-off.
static func garnish_angle(id: String) -> float:
	match id:
		"apple","plum":return -.14
		"pineapple":return .29
		"mango","blueberry":return -.18
		"rose":return .27
		"cinnamon":return -.34
		"watermelon","dragon":return -.23
		"mint":return .13
	return -.44

func topping(slot: int, task: String, id: String) -> Vector2:
	if task=="flake":return Vector2(0,-depth*CUP_LEVEL-3)
	if task=="petal":return Vector2(radius*.38 if slot else 0,-depth*CUP_LEVEL)
	if id in ["blueberry","lychee","mango","banana","berry","mint"]:
		return Vector2(radius*(.32 if slot else -.24),-depth*CUP_LEVEL-6)
	if id=="cinnamon":return Vector2(radius*(.62 if slot else -.62),-depth+7)
	if id in ["orange","lime","apple","plum","watermelon","dragon","kumquat","pineapple"]:
		return Vector2(radius*(.81 if slot else -.81),-depth+2)
	return Vector2(radius*(.55 if slot else -.55),-depth-2)

func _stroke() -> void:
	if job=="trim":
		var n:=clampi(count+int(action!="stroke"),1,w.goal)
		var x:=Fruit.seam(w.goal,n)
		var lower:=between(.17,Fruit.CUT_AT)*(1.0-between(.56,.83))
		if n<w.goal:x=lerpf(x,Fruit.seam(w.goal,n+1),between(.81,1))
		var point:=stage*Vector2(x,lerpf(-61,16,lower))
		grip("knife",point,Vector2(0,147),Vector2(4,7),.89,.30*(1.0-lower))
		return
	var drift:=Vector2(cos(turn)*42,sin(turn)*12) if w.method=="circle" else Vector2(sweep*46,0)
	if job=="roll" or job=="trim_butter":
		tip=surface+Vector2(0,sweep*29)
		left=tip-Vector2(148,0)
		right=tip+Vector2(148,0)
		prop="roll"
		return
	if job=="strain":
		var centre:=sieve_at(u)
		if action=="":centre.x+=sweep*27
		grip("sieve",centre,Vector2.ZERO,Vector2(108,0),.95)
		return
	if job=="whisk":
		var path:=Vector2(34*sweep,7*sin(2.0*turn))
		grip("whisk",surface+path,Vector2(0,122),Vector2(1,11),.92,.14+.12*sweep)
		return
	if job=="drizzle":
		if action=="stroke":
			f=(count-1+between(.2,.81))/float(w.goal)
			flow=between(.12,.2)*(1.0-between(.81,.95))
			stream_end=between(.12,.2)
			stream_start=between(.81,.95)
		# The filled glass determines the nozzle height below.
		return
	if job=="fold":
		var point:=now+Pastry.fold_center(f)
		left=point+Vector2(-66-19*f,3+5*sweep)
		right=point+Vector2(66+19*f,2-5*sweep)
		prop="hands"
		return
	if job=="knead" or job=="rub":
		left=rim+Vector2(-57+drift.x*.32,28*absf(sin(turn)))
		right=rim+Vector2(54-drift.x*.43,drift.y)
		prop="hands"
		return
	var id: String=MIX_TOOLS.get(job,"stir")
	var d:=122.0 if id=="whisk" else (147.0 if id=="knife" else 141.0)
	var tilt:=.33+drift.x*.003
	var dest:=surface+drift
	if kind in CUPS:dest.y+=30
	if id=="knife":
		dest=surface+Vector2((count-1)*26,-35+38*absf(sweep))
		if job in ["butter","trim_shell"]:dest=surface+drift
		tilt=.36 if job!="butter" else 1.08
	if job in ["wash","smooth","fork","butter"]:
		dest=surface+Vector2((-1.0+2.0*f)*65,15*sweep)
	if job=="triangles":
		dest=surface+Vector2((1.0-absf(sweep))*98*(1.0 if count>=2 else -1.0),38-81*absf(sweep))
	if job=="split":
		var cut:=smoothstep(.0,.30,f)
		var out:=smoothstep(.30,.55,f)
		dest=surface+Vector2(63-124*cut+142*out,0)
		tilt=1.49
		left=now+Pastry.crown(job,f)+Vector2(-47,-27)
		if f>.56:
			prop="hands"
			right=now+Pastry.bottom(job,f)+Vector2(73,-10)
			return
	if job=="cut":dest=surface+Vector2(20,-31+65*absf(sweep))
	if job=="layers":dest=surface+Vector2(60*sweep,28)
	if job=="lift":dest.y+=15+40*absf(sweep)
	grip(id,dest,Vector2(0,d),Vector2(1,11),.92,tilt)

## The nozzle and painted end of a stripe use the same glass-local path.
## The liquid line must not slide sideways as the glass is scaled.
static func stripe_point(top: float,h: float,on_cream: bool,index: int,progress: float) -> Vector2:
	if not on_cream:
		# Start just under the lip, sweep the bottle around the shoulder,
		# then let gravity pull each run of syrup down the inside wall.
		var at: float=[-44.0,-14.0,21.0][index]
		var arc: float=[14.0,22.0,19.0][index]
		var fall: float=[63.0,92.0,44.0][index]
		var bend:=1.0-pow(1.0-progress,4.0)
		var x:=at+arc*bend+3*sin(progress*TAU+index)*progress
		return Vector2(x,-h+8+fall*progress*(.48+.52*progress))
	var sweep:=23.0+index*5
	var x:=lerpf(-sweep,sweep,progress if index%2==0 else 1.0-progress)
	return Vector2(x,top-39+index*13+6*sin(PI*progress)-.18*x+2*sin(progress*TAU+index))

func _drizzle(top: float) -> void:
	var moving:=action=="stroke"
	var index:=clampi(count-int(moving),0,w.goal-1)
	var progress:=between(.2,.81) if moving else float(count>=w.goal)
	target=stage*stripe_point(top,depth,finishing_cream,index,progress)
	var nozzle:=Vector2(target.x,minf(rim.y-20,target.y-23))
	if moving and index>0 and u<.12:
		var last:=stage*stripe_point(top,depth,finishing_cream,index-1,1)
		var start:=Vector2(last.x,minf(rim.y-20,last.y-23))
		nozzle=start.lerp(nozzle,between(0,.12))
		nozzle.y-=6*sin(PI*between(0,.12))
	elif not moving and count>0:
		var last:=stage*stripe_point(top,depth,finishing_cream,count-1,1)
		nozzle=Vector2(last.x,minf(rim.y-20,last.y-23))
	grip("bottle-honey",nozzle,Vector2.ZERO,Vector2(0,-90),.71,.44)

static func cream_size(step: Dictionary) -> float:
	# The scoop setting is in 5 ml units, the standard pour is in ml.
	var ml:=float(step.goal)*float(step.get("unit",1))
	return pow(ml/35.0,1.0/3.0)

func _pipe_drink(top: float) -> void:
	var size:=.72 if kind=="mug" else .89
	var radius_now:=size*received*cream_size(w.step)
	var x:=sin(TAU*2.35*received)*28*(1.0-received)
	target=stage*Vector2(x,top-71*radius_now)
	var lip:=target-Vector2(0,14+21*(1-contact))
	lip.y=minf(lip.y,rim.y-10)
	grip("bottle-cream",lip,Vector2.ZERO,Vector2(0,-99),.69,.32)

## Use the actual contents as the contact point. A tall glass of a few
## berries still needs a long muddler that reaches the bottom of the glass.
func seat_in_glass(volume: float) -> void:
	if job=="drizzle":
		_drizzle(-depth*volume)
		return
	if job=="cream" and not measuring:
		_pipe_drink(-72.0 if kind=="mug" else -depth*volume)
		return
	if kind not in CUPS or prop not in ["masher","stir"]:return
	var pressing:=prop=="masher"
	var top:=clampf(-depth*volume,-depth+7,-8)
	var orbit:=cos(turn) if w.method=="circle" else sweep
	var x:=orbit*radius*(.32 if pressing else .41)
	var push:=absf(sin(turn)) if w.method=="circle" else absf(sweep)
	var y:=minf(-13.0,top*.56)
	if pressing:
		y=lerpf(-39.0,-11.0,push)
	elif job=="lift":
		y=lerpf(top+13,-17,push)
	var angle:=.205-.23*x/radius
	var extension:=maxf(.89,(depth+y+46.0)/(130.0*cos(angle)))
	var mat:=Transform2D(angle,Vector2(.9,extension),0.0,Vector2(x,y))
	mat.origin-=mat.basis_xform(Vector2(0,141))
	tool=stage*mat
	tip=tool*Vector2(0,141)
	right=tool*Vector2(0,11)
	surface=stage*Vector2(0,top)
	var contact_y:=maxf(top,y)
	immersion=stage*Vector2(x+tan(angle)*(y-contact_y),contact_y)
	target=immersion

## Before committing a tart, a berry is either on this order's side dish,
## in the tongs, or resting in cream. Pull down on the tart to take one off.
func in_tongs() -> bool:
	return prop=="tongs" and action in ["scoop","remove"] and u>=Pastry.PICK and u<Pastry.SET_DOWN

func _berries() -> void:
	var removing:=action=="remove"
	var moving_berry:=removing or action=="scoop"
	var finish:=between(.08,.94) if action=="confirm" else 0.0
	stage.origin=Vector2(-68,153+finish*18)
	left=now+Vector2(-144,3)
	hopper=Pastry.HOLDER
	load_count=count
	if moving_berry:
		var i:=count if removing else count-1
		var on_cake: Vector2=stage*Pastry.ON_TART[i]
		var fresh:=Pastry.fresh(i)
		target=fresh if removing else on_cake
		tip=Pastry.transfer(on_cake if removing else fresh,target,u)
		load_count=i+int(u<Pastry.PICK if removing else u>=Pastry.SET_DOWN)
		contact=between(.17,Pastry.PICK)*(1.0-between(Pastry.SET_DOWN,.78))
	else:
		tip=hopper+Vector2(-44+26*finish,-101-15*finish)
		contact=0
	# Reach in from the right, keeping the wrist to the side of the face.
	var tilt:=lerpf(.97,.23,smoothstep(-80,207,tip.x))
	grip("tongs",tip,Vector2.ZERO,Pastry.HANDLE,1,tilt)

func _egg_portion() -> void:
	# The egg is beaten in a separate bowl. Each tap tips one part and
	# folds it in with the free paw before accepting the next part.
	var moving:=action=="scoop"
	var n:=count-int(moving)
	var dose:=between(.20,.48)
	var landed:=between(.28,.56)
	var fold:=between(.51,.97)
	poured=(n+dose)/w.goal
	received=(n+landed)/w.goal
	f=(n+fold)/w.goal
	fraction_left=1.0-poured
	contact=between(.01,.20)*(1.0-between(.56,.76))
	stream_end=between(.18,.28)
	stream_start=between(.46,.56)
	flow=between(.18,.25)*(1.0-between(.47,.56))
	target=stage*Vector2(23,1)
	var lip:=target+Vector2(61*(1-contact),-76-9*contact)
	grip("egg_bowl",lip,MATCHA_LIP,Vector2(75,29),.66,-.11-contact*(.62+.59*poured))
	var turn_at:=TAU*fold
	var stirring:=stage*Vector2(-42*cos(turn_at),-2+10*sin(turn_at))
	paddle=attach(stirring,Vector2(0,141),.79,-.59-.15*sin(turn_at),true)
	left=paddle*Vector2(0,13)

func _orange_glaze() -> void:
	var pass_index:=clampi(count-int(action=="stroke"),0,1)
	var spread:=between(.45,.81)
	var reach:=between(.17,.38)*(1.0-between(.89,1))
	f=(pass_index+spread)*.5
	received=f
	flow=between(.37,.46)*(1.0-between(.80,.89))
	stream_end=between(.37,.45)
	stream_start=between(.80,.89)
	hopper=Vector2(163,141)
	var from:=Pastry.icing_mark(pass_index*4)
	var to:=Pastry.icing_mark(pass_index*4+3)
	surface=stage*from.lerp(to,clampf((spread-.125)/.75,0,1))
	var scoop:=hopper+Vector2(-12,-37+37*sin(PI*between(.0,.19)))
	scoop=scoop.lerp(surface-Vector2(0,49),reach)-Vector2(0,42*sin(PI*reach))
	fraction_left=between(.09,.2)*(1-between(.38,.82))
	grip("glaze_spoon",scoop,SPOON,Vector2(5,0),.87,-.12-.79*between(.31,.44)*(1.0-between(.81,.91)),true)

func _pastry(recipe: Array) -> void:
	stage=at(Vector2(-11,153))
	if kind=="plate" and dish=="berry":stage.origin.x=-68.0
	left=now+Vector2(-161,3)
	right=now+Vector2(161,3)
	rim=now-Vector2(0,26)
	if kind=="plate":
		rim.y=now.y-74
		if dish=="berry":rim.y=now.y-42
		if dish=="toast":rim.y=now.y-60
		if dish=="choux":rim.y=now.y-32
		if dish=="coconut":
			rim.y=now.y-40
			for i in range(w.index):
				if recipe[i].job=="sandwich":rim.y-=60
	if job=="score" or job=="butter":rim.y=now.y-58
	if job=="cut" or job=="layers":rim.y=now.y-59
	if job=="split":rim.y=now.y-27
	if job=="fold" or job=="roll" or job=="trim_butter" or job=="triangles":rim.y=now.y-5
	if job=="wash":rim.y=now.y-69
	surface=rim
	if job=="mint":
		tip=now+Vector2(0,-53-12*sin(f*PI))
		var width:=91-56*between(.1,.44)*(1.0-between(.51,.82))
		left=tip-Vector2(width,-8)
		right=tip+Vector2(width,-8)
		prop="hands"
	elif w.arranging:
		_berries()
	elif kind=="oven":
		stage=at(Vector2(-56,71),1.01)
		rim=stage*Vector2(0,3)
		glove_l=job!="preheat"
		glove_r=glove_l
		if job=="preheat":
			right=stage*(Vector2(62,70)+Vector2.UP.rotated(f*1.72-1.0)*13)
			left=stage*Vector2(-132,99)
		else:
			var insert:=between(.05,.74) if job=="oven_in" else 1.0
			if job=="bake" and action=="heat":insert=1.0-between(.35,1)
			tip=rim+Vector2(125,81)*(1-insert)
			var hand:=tip+Vector2(141,6)
			var away:=Vector2(188,183)
			right=hand.lerp(away,between(.68,.94) if job=="oven_in" else (1.0-between(0,.29) if action=="heat" else 1.0))
			left=stage*Vector2(-136,104)
		prop="oven"
	elif job in ["pipe","fill"]:
		rim=now+(Pastry.pastry_dough(received) if job=="pipe" else Pastry.cream(received))
		surface=rim
		var lift:=14+26*(1-contact)
		grip("bottle-cream",surface-Vector2(0,lift),Vector2.ZERO,Vector2(0,-99),.78,.31)
		left=now+Vector2(-152,3)
		if job=="pipe":
			flow*=1.0-smoothstep(.94,1.0,received)
			stream_start=maxf(stream_start,smoothstep(.94,1.0,received))
	elif job=="pan":
		var tilt:=between(.04,.31)*(1-between(.88,1.0))
		poured=between(.30,.77)
		received=between(.45,.94)
		fraction_left=1.0-poured
		grip("bowl",rim+Vector2(96-78*tilt,-85),MATCHA_LIP,Vector2(70,30),.82,-.12-tilt*(.57+.58*poured))
		flow=between(.29,.45)*(1.0-between(.78,.94))
		stream_end=between(.29,.45)
		stream_start=between(.78,.94)
		surface=stage*Vector2(8,-23-9*received)
	elif job=="turn_fold" or job=="laminate" or job=="shape" or job=="tart":
		left=rim+Vector2(-113+77*sin(PI*f),-15*sin(PI*f))
		right=rim+Vector2(113-84*sin(PI*f),-25*sin(PI*f))
		prop="hands"
	elif job=="finish" and dish=="choux":
		var away:=smoothstep(.82,1.0,f)
		left=now+Pastry.crown(job,f)+Vector2(-58-86*away,-24+24*away)
		right=now+Pastry.bottom(job,f)+Vector2(74+74*away,-10)
		prop="hands"
	elif job=="finish":
		left=rim+Vector2(-79-49*between(.8,1),-61*(1-f))
		right=rim+Vector2(82+54*between(.8,1),-61*(1-f))
		prop="hands"
	elif job in ["bread","line_pan","sandwich","remove_pan"]:
		left=rim+Vector2(-89,-61*(1-f))
		right=rim+Vector2(89,-61*(1-f))
		prop="hands"
	elif job=="knock_air":
		stage.origin.y-=sin(f*TAU)*10
		left.y=now.y
		right.y=now.y
		prop="hands"
	elif job=="vent":
		glove_l=true
		grip("knife",surface+Vector2(15,-113+58*sin(f*PI)),Vector2(0,147),Vector2(0,16),.8,.53)
	elif job=="glaze_orange":
		_orange_glaze()
