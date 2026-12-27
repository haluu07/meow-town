extends RefCounted
## Coordinates on the cutting board and plate. The knife, paws, piping bag,
## sliced pastry and icing use one set of contact points.
const FILL_RISE:=29.0
const PICK:=.24
const SET_DOWN:=.72
const HOLDER:=Vector2(193,170)
const HANDLE:=Vector2(0,-100)
# Back to front. None of these coordinates depends on the requested count.
const ON_TART:=[Vector2(0,-76),Vector2(-33,-59),Vector2(33,-59),Vector2(0,-46)]
const ON_DISH:=[Vector2(-29,0),Vector2(29,0),Vector2(-24,-15),Vector2(24,-15)]
const LEAN:=[.29,-.20,.40,-.07]

# Two passes share a row of drips on the near edge. The return stroke
# fills the gaps left between drops on the outbound pass.
static func icing_mark(i: int) -> Vector2:
	var slot:=i*2 if i<4 else 7-(i-4)*2
	return Vector2(-59+16*slot,-73)

static func glaze(id: String,f: float) -> Vector2:
	if id=="berry":return Vector2(0,-35)+spiral(67,f,8)
	return Vector2(0,-40)+spiral(68,f,9)

static func fresh(i: int) -> Vector2:
	return HOLDER+Vector2(0,-20)+ON_DISH[i]

# Lift vertically at both ends so the tips don't drag through the filling.
static func transfer(start: Vector2,stop: Vector2,u: float) -> Vector2:
	var hover:=HOLDER+Vector2(-44,-101)
	if u<PICK:return hover.lerp(start,smoothstep(0,.19,u))
	if u>SET_DOWN:return stop.lerp(hover,smoothstep(.78,1,u))-Vector2(0,21*sin(PI*smoothstep(.78,1,u)))
	var t:=smoothstep(.31,.65,u)
	var lift:=smoothstep(PICK,.40,u)*(1.0-smoothstep(.57,SET_DOWN,u))
	return start.lerp(stop,t)-Vector2(0,73*lift)

static func spiral(width: float,f: float,rise: float) -> Vector2:
	var r:=width*(1.0-.94*f)
	return Vector2(r*cos(f*TAU*3.1),r*.29*sin(f*TAU*3.1)-rise*f)

static func opening(job: String,f: float) -> float:
	match job:
		"split":return smoothstep(.52,.98,f)
		"fill":return 1.0
		"finish":return 1.0-smoothstep(.04,.67,f)
	return 0.0

static func bottom(job: String,f: float) -> Vector2:
	return Vector2(74*opening(job,f),0)

static func crown(job: String,f: float) -> Vector2:
	var apart:=opening(job,f)
	var resting:=-65.0 if job=="finish" else -25.0
	var lift:=0.0
	if job=="split":lift=53*sin(PI*apart)
	if job=="finish":
		# Lift the lid from its own spot, move it over the cream and lower it.
		lift=87*smoothstep(.02,.32,f)*(1.0-smoothstep(.66,.94,f))
	return Vector2(-75*apart,lerpf(resting,-7.0,apart)-lift)

static func cream(f: float) -> Vector2:
	return bottom("fill",f)+Vector2(0,-26)+spiral(55,f,FILL_RISE)

static func pastry_dough(f: float) -> Vector2:
	return Vector2(0,-7)+spiral(39,f,30)

static func fold_center(roll: float) -> Vector2:
	return Vector2(0,20-49*roll)
