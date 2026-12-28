class_name CatRig
extends CafePaint
## The portrait is drawn around its chin. Both shoulder anchors stay in
## portrait space. The wrists follow the held object in counter space.
var fur: Dictionary
var body := Transform2D.IDENTITY
var actor_id := ""
var arm_points:=PackedVector2Array()
var arm_radii:=PackedFloat32Array()

func _init() -> void:
	arm_points.resize(14)
	arm_radii.resize(14)

func torso(id: String, chin: Vector2, roll: float, factor: float=1.0) -> void:
	actor_id = id
	fur = m.data.portraits[id]
	body = xform(chin,factor,roll)
	kit("torso-"+id,chin,factor,roll)
	costume(id,body*Vector2(0,47),factor*33)
	var eyes: Array = fur.eyes
	var blink := maxf(0,1.0-absf(fmod(s.timer+1.14,4.13)-2.5)*12.7)
	if blink>0.16:
		for ex in [eyes[0],eyes[1]]:
			var eye := body*(Vector2(ex-fur.mid,eyes[2]-fur.chin)*1.15)
			draw_circle(eye,9.2*factor,Color(fur.fur),true,-1,true)
			ellipse(eye,6.4*factor,maxf(1.3,(1.0-blink)*6.2)*factor,Color(fur.pupil))

func socket(side: int) -> Vector2:
	var a: Array = fur.shoulder
	return body*(Vector2(a[0 if side<0 else 1]-fur.mid,a[2]-fur.chin)*1.15+Vector2(0,8))

func arm(side: int, grip: Vector2, factor: float=1.0) -> void:
	var a := socket(side)
	var reach := clampf((a.distance_to(grip)/factor-42)/160.0,0,1)
	var b := a.lerp(grip,.23+.23*reach)
	b += Vector2(side*(21+13*reach),maxf(0,56-(grip.y-a.y)/factor*.32))*factor
	var edge := Color(fur.edge)
	var shade := Color(fur.shade)
	var sun := Color(fur.sun)
	var main := Color(fur.base)
	# Overlapping sections keep a continuous silhouette at tight bends.
	for i in range(14):
		var u := i/13.0
		arm_points[i]=a.lerp(b,u).lerp(b.lerp(grip,u),u)
		arm_radii[i]=lerpf(44,29,smoothstep(.06,.98,u))*factor
	var pts:=arm_points
	var radii:=arm_radii
	for i in range(14):
		var rim := Color(edge,smoothstep(0,.39,i/13.0))
		soft_dot(pts[i]+Vector2(0,3)*factor,radii[i]+3.5*factor,Color("#50231630"))
		if i>0:
			soft_dot(pts[i],radii[i]+2.8*factor,rim)
	for i in range(14):
		var u := i/13.0
		var surface := main.lerp(sun,.25+.3*sin(u*PI))
		if u<.2:
			surface=shade.lerp(surface,.45+u*2.75)
		soft_dot(pts[i],radii[i],surface)
	# Broken highlights and short tabby stripes follow the moving elbow.
	var n := (pts[10]-pts[2]).normalized().orthogonal()
	if n.x*side<0: n=-n
	if actor_id in ["bo","cam"]:
		for i in [4,7]:
			var p := pts[i]
			var z := (pts[i+1]-pts[i]).normalized()
			draw_colored_polygon(PackedVector2Array([p+n*radii[i]*.94-z*7*factor,p+n*radii[i]*.91+z*8*factor,p+n*factor*9+z*5*factor]),Color("#b75c2a82"))
	for i in range(3,9):
		var p := pts[i]+n*side*(-.74+sin(i*3.0)*.1)*radii[i]
		draw_line(p,p+Vector2(4,-5)*factor,Color(Color(fur.highlight),.46),2.1*factor,true)

func glove(side: int, at: Vector2, factor: float=1.0, angle: float=0.0, mitt: bool=false) -> void:
	kit("mitt" if mitt else "paw-"+actor_id+("-l" if side<0 else "-r"),at,factor,angle,Color.WHITE,mitt and side>0)

func plated(p: Vector2, scale_by: float, id: String, lines: Array, number: int) -> void:
	var prev := base
	set_space(prev*xform(p,scale_by))
	kit("saucer",Vector2.ZERO,.56)
	var span := 80.0 if m.data.barMenu[id].zone=="oven" else 73.0
	# The barista can turn left without reversing the guest’s drawing.
	if base.determinant()<0.0:set_space(base*Transform2D.FLIP_X)
	serve_dish(id,lines,Vector2(0,-1),span,number)
	set_space(prev)

func tray(p: Vector2, scale_by: float, ticket: CounterTicket) -> void:
	if ticket.phase in ["carry","pass","receipt"]:
		plated(p,scale_by,ticket.guest.dish,ticket.art,ticket.number)
		return
	var prev := base
	set_space(prev*xform(p,scale_by))
	kit("saucer",Vector2.ZERO,.56)
	if not ticket.tray.is_empty():
		var n := ticket.tray.size()
		var step := minf(38,119.0/maxi(1,n))
		for i in range(n):
			var x := (i-(n-1)*.5)*step
			var y := -18.0
			if i==n-1 and not s.quiet:
				y -= 24*sin(clampf(s.bounce,0,1)*PI)
			if ticket.tray[i]==ticket.sliced_fruit:
				FruitPaint.sliced(self,ticket.sliced_fruit,Vector2(x,y),step+5)
			else:picture("bin-"+ticket.tray[i],center(Vector2(x,y),step+5,step+5))
	set_space(prev)

func walker(ticket: CounterTicket, position_on_floor: Vector2) -> void:
	var id := ticket.actor()
	var depth := smoothstep(444,630,position_on_floor.y)
	var fac := lerpf(.84,1.06,depth)
	var space := base
	var mirror := ticket.face=="left"
	var mat := xform(position_on_floor,fac)
	if mirror: mat.x=-mat.x
	set_space(space*mat)
	var side := ticket.face in ["left","right"]
	var loaded := ticket.phase=="carry" or not ticket.tray.is_empty()
	var gait := sin(s.stride/18.5) if s.moving and not s.quiet else 0.0
	var bounce := -absf(gait)*7.5+cos(s.timer*2.65)*1.55
	var roll := gait*.046
	ellipse(Vector2(0,2),87-absf(gait)*4,19,Color("#5b241875"))
	ellipse(Vector2(0,0),96,21,Color("#fff8bf"),4.2)
	for i in [-1,1]:
		var foot := Vector2(i*30, -6+gait*i*5)
		if side: foot=Vector2(19+i*24+gait*i*13,-6+minf(0,gait*i)*10)
		ellipse(foot,14,9.5,Color(m.data.portraits[id].edge))
		ellipse(foot,12,7.5,Color(m.data.portraits[id].base) if id=="muc" else CREAM)
	if ticket.face=="down":
		var k := .397
		var a := Vector2(-6,-70+bounce)
		torso(id,a,roll,k)
		var l := Vector2(-52,-23) if loaded else a+Vector2(-39,35+gait*9)
		var r := Vector2(52,-23) if loaded else a+Vector2(39,35-gait*9)
		arm(-1,l,k)
		arm(1,r,k)
		if loaded: tray(Vector2(0,-23),.91,ticket)
		glove(-1,l,k,-.18)
		glove(1,r,k,.18)
	else:
		var tex := s.icon(("side-" if side else "back-")+id)
		var size_px := tex.get_size()*(181.0/tex.get_width())
		if loaded and not side:
			tray(Vector2(0,-72),.92,ticket)
		set_space(space*mat*xform(Vector2(0,-3+bounce),1,roll))
		draw_texture_rect(tex,Rect2(Vector2(-.5*size_px.x,-size_px.y),size_px),false)
		if side:costume(id,Vector2(size_px.x*.14,-size_px.y*.34),12)
		set_space(space*mat)
		if loaded and side:
			var start := Vector2(27,-size_px.y*.34+bounce)
			var hand := Vector2(39,-36)
			draw_line(start,hand,Color(m.data.portraits[id].edge),27,true)
			draw_line(start,hand,Color(m.data.portraits[id].base),23,true)
			tray(Vector2(79,-43),.81,ticket)
			kit("paw-"+id+"-r",hand,.38,-.25)
	set_space(space)
