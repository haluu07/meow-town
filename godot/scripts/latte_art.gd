class_name LatteArt
extends RefCounted
## Stamp spacing follows arc length so slow and fast gestures weigh the same.
## The milk position is stored in integer cup coordinates, radius 100.
const MAX_POINTS := 560
const MAX_STROKES := 32
const RADIUS := 100.0
const TOLERANCE_SQ := 100.0

static func valid(lines: Variant) -> bool:
	if not lines is Array or lines.size()>MAX_STROKES:
		return false
	var count := 0
	for line: Variant in lines:
		if not line is Array or line.is_empty():
			return false
		count += line.size()
		if count > MAX_POINTS:
			return false
		for point: Variant in line:
			if not point is Array or point.size()!=2:
				return false
			for v: Variant in point:
				if typeof(v) not in [TYPE_FLOAT, TYPE_INT] or not is_finite(v) or v!=roundf(v):
					return false
			if Vector2(point[0],point[1]).length_squared()>10000:
				return false
	return true

static func count(lines: Array) -> int:
	var n := 0
	for line: Array in lines:
		n += line.size()
	return n

static func sample(lines: Array) -> PackedVector2Array:
	var points := PackedVector2Array()
	for line: Array in lines:
		if line.is_empty():
			continue
		var prev := Vector2(line[0][0],line[0][1])
		points.append(prev)
		var tail := 4.0
		for i in range(1,line.size()):
			var p := Vector2(line[i][0],line[i][1])
			var length := p.distance_to(prev)
			while tail <= length:
				points.append(prev.lerp(p,tail/length))
				tail += 4
			tail -= length
			prev = p
	return points

static func overlap(a: PackedVector2Array, b: PackedVector2Array) -> float:
	if a.is_empty():
		return 0.0
	var hits := 0
	for x in a:
		for y in b:
			if x.distance_squared_to(y) <= TOLERANCE_SQ:
				hits += 1
				break
	return float(hits)/a.size()

static func grade(guide: Array, lines: Array) -> int:
	if lines.is_empty():
		return 0
	var actual := sample(lines)
	var required := sample(guide)
	return roundi(100*overlap(actual,required)*overlap(required,actual))

static func dot(lines: Array, input: Vector2, start: bool) -> bool:
	if not input.is_finite():
		return false
	var coord := input.round()
	if coord.length_squared()>10000 or count(lines)>=MAX_POINTS:
		return false
	if start:
		if lines.size()>=MAX_STROKES:
			return false
		lines.append([])
	elif lines.is_empty():
		return false
	var row: Array = lines.back()
	if not row.is_empty() and coord.distance_squared_to(Vector2(row.back()[0],row.back()[1]))<5:
		return false
	row.append([int(coord.x),int(coord.y)])
	return true
