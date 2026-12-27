class_name PourProfile
extends RefCounted
## Cross section of the tapered beaker, blender, or shot glass. The free
## surface stays horizontal in world space. When pouring it intersects the
## near lip, so the tilt follows the remaining liquid rather than the clock.
const TAPER := .76
const SHOT_TAPER := .77

static func tilt(r: float, h: float, left: float, taper: float = TAPER) -> float:
	var volume := clampf(left, 0.0, 1.0)
	var slope := (1.0 - taper) * r / h
	var span := (1.0 + taper) * r
	# A small pour leaves a triangle below the lip. With more liquid the
	# dry area is triangular instead. The two solutions meet at the base.
	if volume <= taper / (1.0 + taper):
		return -atan2(1.0, slope + 2.0 * volume * span / h)
	return -atan2(1.0, 2.0 * r * r / (span * h * maxf(.00001, 1.0 - volume)) - slope)

# A clipped corner can coincide with the lip or the bottom of the glass.
# Snap those endpoints once so a duplicate vertex never reaches the renderer.
const EDGE_EPS := .0005

## An upright mark measures height. Convert it to the fraction of the
## tapered cross section before tilting, so the liquid does not jump.
static func volume_at(height: float, taper: float=TAPER) -> float:
	var y:=clampf(height,0,1)
	return y*(2.0*taper+(1.0-taper)*y)/(1.0+taper)

## Inverse of volume_at. Equal measures produce successively shorter
## bands toward the wider mouth. This form also handles straight walls.
static func height_at(volume: float, taper: float=TAPER) -> float:
	var v:=clampf(volume,0.0,1.0)*(1.0+taper)
	return v/(sqrt(taper*taper+(1.0-taper)*v)+taper) if v>0.0 else 0.0

static func clip(points: PackedVector2Array, y: float) -> PackedVector2Array:
	var out := PackedVector2Array()
	if points.size() < 3:
		return out
	# Vector2 stores single precision components. Compare in that same space.
	y = Vector2(0.0, y).y
	var a := points[-1]
	if absf(a.y-y) <= EDGE_EPS:
		a.y = y
	for b: Vector2 in points:
		if absf(b.y-y) <= EDGE_EPS:
			b.y = y
		if (a.y < y and b.y > y) or (a.y > y and b.y < y):
			out.append(Vector2(lerpf(a.x,b.x,(y-a.y)/(b.y-a.y)), y))
		if b.y >= y:
			out.append(b)
		a = b
	return out

static func area(points: PackedVector2Array) -> float:
	if points.size() < 3:
		return 0.0
	# Work from a local origin to keep thin remnants stable near the rim.
	var total := 0.0
	var origin := points[0]
	for i in range(2, points.size()):
		total += (points[i-1]-origin).cross(points[i]-origin)
	return absf(total) * .5

static func line_at(points: PackedVector2Array, fraction: float) -> float:
	var top := points[0].y
	var bottom := top
	for a: Vector2 in points:
		top = minf(top, a.y)
		bottom = maxf(bottom, a.y)
	var needed := area(points) * clampf(fraction, 0, 1)
	for i in range(10):
		var y := (top + bottom) * .5
		if area(clip(points, y)) > needed:
			top = y
		else:
			bottom = y
	return (top + bottom) * .5

static func section(mat: Transform2D, r: float, h: float, taper: float = TAPER) -> PackedVector2Array:
	return mat * PackedVector2Array([Vector2(-r,-h), Vector2(-r*taper,0), Vector2(r*taper,0), Vector2(r,-h)])

static func liquid(points: PackedVector2Array, amount: float, lip: Vector2, flowing: bool) -> PackedVector2Array:
	if amount <= .001:
		return PackedVector2Array()
	var line := lip.y if flowing else maxf(lip.y, line_at(points, amount))
	return clip(points, line)

static func paint(c: CatRig, curve: PackedVector2Array, col: Color, crema: bool = false, shades:=PackedColorArray()) -> void:
	if curve.size() < 3 or area(curve) < .15:
		return
	# Reflected light is strongest near the horizontal free surface.
	# Keep the same clipped geometry even when the pitcher is almost empty.
	var top:=curve[0].y
	var bottom:=top
	for point: Vector2 in curve:
		top=minf(top,point.y)
		bottom=maxf(bottom,point.y)
	var colors:=PackedColorArray()
	var deep:=shades[0] if shades.size()==2 else col.darkened(.19 if col.s>.22 else .065)
	var light:=shades[1] if shades.size()==2 else col.lightened(.13)
	for point: Vector2 in curve:
		colors.append(light.lerp(deep,(point.y-top)/maxf(1.0,bottom-top)))
	c.draw_polygon(curve,colors)
	for i in range(curve.size()):
		var a := curve[i-1]
		var b := curve[i]
		if absf(a.y-b.y) > .01 or absf(a.x-b.x) < .6:
			continue
		var shade := Color("#e6a455") if crema else col.lightened(.24)
		c.draw_line(a, b, shade, 4.0 if crema else 3.0, true)
		if crema:
			for j in range(4):
				c.ellipse(a.lerp(b, .12 + .19*j), 1.7, .92, Color("#fff1bc"))
