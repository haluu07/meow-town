extends RefCounted
## Interaction geometry in the same local coordinates as PrepPose.
## Repeated gestures use the resting tool or its home on the counter so
## a fast second scoop never lands on a moving spoon or on the wrong cup.

const DRAG_MIN:=32.0
const CLEAR_TIME:=1.25
const VERTICAL:=["trim","cut","layers","triangles","roll","trim_butter"]
const CIRCLE_CENTER:=16.0
const CIRCLE_BEAT:=TAU*.80
const TAP_SLOP:=14.0
const SWEEPS:=["flour","wipe_rim"]

# The first part of each sweep is reversible. Stop before a single grain
# leaves the mesh, or at the side of the basket for a wipe.
static func sweep(job: String,delta: Vector2,area: Rect2) -> float:
	var reach:=swipe_length(area)
	if absf(delta.y)>maxf(reach*.7,absf(delta.x)*.93) or absf(delta.y)>area.size.y*.64:return 0.0
	return clampf(delta.x/reach,-1.0,1.0)*(.045 if job=="flour" else .31)

static func swept(job: String,delta: Vector2,area: Rect2) -> bool:
	return absf(delta.x)>=swipe_length(area) and sweep(job,delta,area)!=0.0

static func swipe_length(area: Rect2) -> float:
	return clampf(minf(area.size.x,area.size.y)*.16,24,34)

static func stroke_axis(job: String) -> Vector2:
	return Vector2.DOWN if job in VERTICAL else Vector2.RIGHT

static func orbit_radius(area: Rect2) -> float:
	# Trace the guide itself to earn a turn, even in landscape on phones.
	return clampf(minf(area.size.x,area.size.y)*.32,26,40)

static func command(p: PrepPose) -> String:
	match p.w.method:
		"stroke","circle":return "swipe"
		"press","pour","pulse":return "hold"
		"oven","steep":return "heat"
		_:return p.w.method

static func around(p: Vector2,x: float,y: float) -> Rect2:
	return Rect2(p-Vector2(x,y)*.5,Vector2(x,y))

static func receiver(p: PrepPose) -> Rect2:
	if p.w.arranging:return around(Vector2(-68,125),262,166)
	return around(Vector2(-30,143),164,150)

static func drop_zone(p: PrepPose) -> Rect2:
	if p.w.portions:return receiver(p)
	if p.job in RecipeStep.BATHS:
		var pot:=p.job=="cool"
		var tub:=PrepPose.POT_BATH if pot else PrepPose.SHOT_BATH
		if not p.w.heating:return around(tub,211 if pot else 167,140)
		if p.w.running():return Rect2()
		# A ready vessel lifts vertically. Keep this zone on the counter
		# even as its handle rises, not attached to the moving vessel.
		return around(tub-Vector2(0,191),350 if pot else 246,274)
	if p.w.method=="place":
		match p.job:
			"leaves","spice":return around(p.rim+Vector2(0,23),150,128)
			"tea_filter":return around(PrepPose.SAUCER,157,110)
			"beans":return around(p.rim+Vector2(0,17),160,122)
			"filter":return around(p.rim,159,120)
			"cap","lid":return around(p.rim+Vector2(0,14),153,108)
			# Fixed to the vessel so that lifting the lid cannot move the
			# target away from the finger. Allow lifting up and to the side.
			"open","unlid":return around(p.rim+Vector2(9,-123),238,134)
			"mount":return around(p.rim,178,139)
			"knock":return around(PrepPose.KNOCK_BOX,155,128)
			"wipe_wand":return around(p.machine*PrepPose.WAND-Vector2(0,13),111,146)
			"egg","crack":return around(p.rim+Vector2(0,12),181,105)
			"oven_in":return around(p.rim-Vector2(0,21),196,140)
	if p.job=="egg_paste":return around(p.target,193,124)
	if p.prop not in ["scoop","pinch"]:return Rect2()
	if p.kind in PrepPose.CUPS:return around(p.rim.lerp(p.now,.4),160,188)
	return around(p.rim,185,145)

static func can_drop(from: Vector2,at: Vector2,zone: Rect2,w: RecipeStep) -> bool:
	# On a small phone two forgiving hit areas can overlap. Bringing the
	# ingredient back to its pickup point still cancels in that overlap.
	if w.job in RecipeStep.BATHS:
		if w.heating:
			var lift:=from.y-at.y
			return not w.running() and lift>=DRAG_MIN and lift>absf(from.x-at.x)*.78 and zone.has_point(at)
		return at.x-from.x>=TAP_SLOP and zone.has_point(at)
	if w.job in ["open","unlid"] and from.y-at.y<TAP_SLOP:return false
	return zone.has_point(at) and from.distance_squared_to(at)>=TAP_SLOP*TAP_SLOP

# Scrub the existing animation only as far as the lip. A preview can
# neither dispense liquid nor deposit a piece in the receiving vessel.
static func pickup(w: RecipeStep,from: Vector2,at: Vector2,zone: Rect2) -> float:
	if zone.size.x<=0 or (w.portions and w.count>=w.capacity()):return 0.0
	if w.job in RecipeStep.BATHS:
		if w.heating:return .19*clampf((from.y-at.y)/55.0,0,1)
		# Reach the water's edge but never lower the cup before release.
		return clampf((at.x-from.x)/maxf(TAP_SLOP,zone.position.x-from.x),0,1)
	var path:=zone.get_center()-from
	var along:=(at-from).dot(path)/maxf(1,path.length_squared())
	if along<=0:return 0.0
	var limit:=.43
	if w.arranging:limit=.58
	elif w.job=="leaves":limit=.34
	elif w.job=="tea_filter":limit=.36
	elif w.job in ["beans","filter"]:limit=.30
	elif w.job in ["cap","lid","open","unlid"]:limit=.54
	elif w.job=="mount":limit=.49
	elif w.job=="knock":limit=.529
	elif w.job=="wipe_wand":limit=.27
	elif w.job in ["egg","crack"]:limit=.20
	elif w.job=="egg_paste":limit=.16
	elif w.job=="oven_in":limit=.48
	elif w.portions and w.step.get("unit",1)>1 and w.job!="cream":limit=.22
	elif w.job=="garnish":limit=.55
	return limit*clampf(along*1.17,0,1)

static func _source(p: PrepPose) -> Rect2:
	if p.w.arranging:return around(PrepPose.Pastry.HOLDER+Vector2(-12,-56),185,190)
	if p.manual_liquid and p.job!="cream":
		if p.job in ["condense","syrup"]:return around(Vector2(118,5),128,156)
		return around(Vector2(120,90),132,184)
	return around(Vector2(151,132),194,178)

static func tool(p: PrepPose) -> Rect2:
	if p.w.portions:return _source(p)
	match p.job:
		"steep","cool":return around(p.now+Vector2(0,-6),295,187)
		"tea_filter":return around(p.tip,167,144)
		"leaves":return around(p.tip.lerp(p.right,.32),190,120)
		"beans","filter":return around(p.tip.lerp(p.right,.50),163,138)
		"strain","flour":return around(p.sieve_at(0)+Vector2(22,0),239,126)
		"shake":
			# The animation can be a beat behind the hand. Keep the lid, body
			# and both ends of the swing reachable at every frame rate.
			return around(Vector2(-21,49),326,328)
		"triangles":
			# The knife crosses from one corner of the dough to the other
			# through the apex. A second swipe can start on either cut.
			return around(p.surface+Vector2(14,-56),320,253)
		"trim":
			return around(p.now+Vector2(18,-90),256,249)
		"cut","layers","score","trim_shell","fork","smooth","wash":
			return around(p.surface+Vector2(21,-54),286,227)
		"butter":return around(p.surface+Vector2(49,-27),314,157)
		"roll","trim_butter":return around(p.surface,341,179)
		"whisk","zest":return around(p.rim+Vector2(19,-46),237,194)
		"blend":return around(p.rim.lerp(p.now,.48),226,267)
		"cap","lid","open","unlid":
			return around(p.stage*p.lid,196,140)
		"grind":return around(p.stage*Vector2(0,-181),244,160)
		"swirl":return around(Vector2(0,101),232,161)
		"extract","flush","prepare_filter":return around(p.machine*Vector2(0,-47),263,254)
		"knock","mount":return around(p.basket*Vector2(58,0),213,136)
		"steam":return around(p.rim.lerp(p.right,.44),223,201)
		"purge":return around(p.machine*Vector2(103,7),129,171)
		"wipe_wand":return around(p.tip.lerp(p.machine*PrepPose.WAND,.46),195,185)
		"chillshot":return around(p.tip-Vector2(0,27),134,124)
		"preheat":return around(p.right,150,121)
		"oven_in":return around(p.tip,270,140)
		"bake":return around(p.now,278,229)
		"rise","chill","cold_cookie","coolpaste","melt","rest","rest_fold","proof","chill_shell":
			return around(p.rim,264,170)
		"glaze_orange":return around(Vector2(47,87),341,194)
	if p.w.method=="circle":
		var hub:=p.rim if p.kind not in PrepPose.CUPS else p.rim.lerp(p.now,.36)
		return around(hub-Vector2(0,18),252,234)
	match p.prop:
		"scoop":return _source(p)
		"pinch","squeeze","bake_add":return around(p.tip,158,145)
		"hands","roll":return around(p.left.lerp(p.right,.5),310,167)
		"oven":return around(p.now,266,220)
		"rim_cloth","strainer":return around(p.tip,157,141)
		"tea-pot","kettle","pour_blender","pour_shaker","matcha_bowl","carton","jug","egg_bowl","bowl","soda":
			return around(p.tip.lerp(p.right,.54),210,185)
		"":
			return around(p.rim,245,163)
	# Include the working end as well as the grip, even on a narrow screen.
	var centre:=p.tip.lerp(p.right,.49)
	return around(centre,184 if p.w.method=="stroke" else 157,maxf(147,absf(p.right.y-p.tip.y)+94))

static func screen(local: Rect2,scene: Transform2D,board: Rect2) -> Rect2:
	var box:=scene*local
	var span:=box.size.max(Vector2(64,64))
	return around(box.get_center(),span.x,span.y).intersection(board.grow(-2))

# Only a deliberate vertical drag may spend stock. Taps, horizontal slips
# and a drag that returns to the starting point leave the vessel alone.
static func lift(key: String,delta: Vector2,age: float,travel:=0.0) -> String:
	if key=="handle" and age>=CLEAR_TIME and maxf(travel,delta.length())<TAP_SLOP:return "clear"
	if absf(delta.y)<DRAG_MIN or absf(delta.y)<absf(delta.x)*1.23:return ""
	if delta.y<0:return "confirm"
	return "undo" if key=="handle" else "remove"
