class_name FloorPlan
extends RefCounted
## Both painted rooms use a shared coordinate system, measured at the feet.

const CANVAS := Vector2(1672,941)
const COUNTERS: Array[String] = ["coffee","tea","matcha","ice","oven"]
const BAR_X := [207,530,838,1126,1486]
const FRONT_X := [403,1269]
const SCREEN := Vector2(1278,500)
const ENTRY := Vector2(364,638)
const CREW := Vector2(615,630)
const PANTRY := Vector2(836,575)
const DRAWER_X := [154,434,705,974,1245,1519]
const TABLE := Vector2(836,654)
const PASS := Vector2(1372,653)
const TILL_EDGE := 330.0
const TILL_TOP := 600.0
const SPEED := Vector2(520.0,391.0)
const MOVING := ["till","walk","stock","carry","review"]

static func counter(id: String) -> Vector2:
	return Vector2(BAR_X[COUNTERS.find(id)],465)

static func bar() -> Array:
	var list: Array = []
	for id in COUNTERS:
		list.append(spot(id,counter(id),151,true))
	list.append(spot("screen",SCREEN,88,true,54))
	list.append(spot("till",Vector2(ENTRY.x,653),198,false))
	list.append(spot("pass",PASS,207,false))
	return list

static func shelves() -> Array:
	var list: Array=[]
	var names:=CounterData.CABINETS.keys()
	for i in range(names.size()):
		var back := i < 6
		var p := Vector2(DRAWER_X[i],510) if back else Vector2(FRONT_X[i-6],654)
		list.append(spot(names[i],p,88 if back else 102,back,42 if back else 57))
	list.append(spot("bench",TABLE,118,false,56))
	return list

static func spot(id: String, point: Vector2, half_width: int, back: bool, depth: int=0) -> Dictionary:
	return {"id":id,"at":point,"width":half_width,"back":back,"depth":depth if depth>0 else (87 if back else 98)}

static func nearest(foot: Vector2, spots: Array) -> String:
	var best := 2500.0
	var result := ""
	for s: Dictionary in spots:
		var dx := absf(s.at.x-foot.x)
		if dx < best and dx <= s.width+4 and absf(s.at.y-foot.y) <= s.depth:
			result = s.id
			best = dx
	return result

static func facing(axis: Vector2) -> String:
	if absf(axis.x) > absf(axis.y):
		return "left" if axis.x < 0 else "right"
	return "up" if axis.y < 0 else "down"

static func walk(foot: Vector2, axis: Vector2, dt: float, storage: bool) -> Vector2:
	var travel := axis.limit_length(1.0)*SPEED*clampf(dt,0.0,0.1)
	var count := maxi(1,ceili(travel.length()/6.0))
	var stride := travel / count
	var p := foot
	for _i in range(count):
		var edge := 88.0 if storage else (TILL_EDGE if p.y>TILL_TOP else 165.0)
		p.x = clampf(p.x+stride.x,edge,1584.0 if storage else 1507.0)
		var front := 659.0 if storage else (TILL_TOP if p.x<TILL_EDGE else 661.0)
		p.y = clampf(p.y+stride.y,493.0 if storage else 452.0,front)
	return p

static func valid(p: Vector2, storage: bool) -> bool:
	return p.is_finite() and p == walk(p,Vector2.ZERO,0.0,storage)

static func arrow(position: Vector2, goal: Dictionary) -> Vector2:
	var diff: Vector2 = goal.at-position
	if absf(diff.x) <= goal.width+3:
		diff.x = 0
	if absf(diff.y) < goal.depth-2:
		diff.y = 0
	return diff.normalized()
