extends RefCounted
## Coordinates use the bottom centre of the food. The same silhouettes move
## from tray to oven to rack. The recipe icon is reserved for the order slip.
const Motion=preload("res://scripts/pastry_motion.gd")
const Paint=preload("res://scripts/prep_paint.gd")
const EDGE:=Color("#88401d")
const RAW:=Color("#ffe4a3")
const CRUST:=Color("#cf6723")
const LIGHT:=Color("#fff4ce")
const LOAVES:=["banana","butter","orange-cake","coconut"]
const CHIPS:=[Vector2(-.64,.03),Vector2(-.43,-.4),Vector2(-.28,.54),Vector2(.08,-.21),Vector2(.17,.52),Vector2(.52,-.18),Vector2(.4,-.55),Vector2(.66,.3)]

static func oval(c: CatRig, pos: Vector2, rx: float, ry: float, tint: Color, line: Color=EDGE, width: float=3) -> void:
	if minf(rx,ry)<.2:return
	c.ellipse(pos,rx,ry,line)
	c.ellipse(pos,maxf(.15,rx-width),maxf(.15,ry-width),tint)

static func specks(c: CafePaint, pos: Vector2, x: float, y: float, ink: Color, n: int=14) -> void:
	for i in range(n):
		var a:=i*2.4
		var offset:=Vector2(x*cos(a),y*sin(a))*sqrt((i+.5)/n)
		c.ellipse(pos+offset,1.8+i%3,.95+i%2,ink)

static func icing(c: CatRig,pos: Vector2,w: float,amount: float,rise: float=9.0) -> void:
	if amount<.008:return
	var spiral:=PackedVector2Array()
	var n:=maxi(1,ceili(62*amount))
	for i in range(n+1):
		var t:=float(i)/n*amount
		spiral.append(pos+Motion.spiral(w,t,rise))
	c.draw_polyline(spiral,Color("#dba267"),17,true)
	c.draw_polyline(spiral,Color("#fff4d6"),14,true)
	c.draw_polyline(spiral,Color("#fffdf2"),5,true)
	c.ellipse(spiral[0],7,7,LIGHT)
	c.ellipse(spiral[-1],7,7,Color("#ffffed"))

# Follow the folded butter layers around a curved roll. Consecutive layers
# overlap across the centre. The point of the dough tucks under the roll.
static func _roll_line(u: float, v: float, growth: float) -> Vector2:
	var a:=absf(u)
	var bend:=a*a
	var rad:=sqrt(maxf(0.0,1.0-bend))*(1.0-.32*a)
	var x:=(u+.074*cos(v*PI*.5)*(1.0-bend))*119
	var y:=36*bend-6-3*u+rad*v*46*growth
	return Vector2(x,y)

static func _fold_edge(c: CatRig,u: float,growth: float,col: Color,width: float) -> void:
	var path:=PackedVector2Array()
	for i in range(21):
		var v:=i*.10-1
		var bow:=.15*sin(v*PI*.74)*(1-absf(u))
		path.append(_roll_line(u+bow,v,growth))
	c.draw_polyline(path,col,width,true)

static func crescent(c: CatRig,roll: float,proof: float,gloss: float,heat: float) -> void:
	var growth:=(.56+.24*proof+.22*heat)*(.22+.78*sqrt(roll))
	if roll<.96:
		var front:=20-roll*100
		var gap:=110*(1-roll)
		Paint.poly(c,PackedVector2Array([Vector2(-gap,front),Vector2(gap,front),Vector2(0,-88)]),RAW,EDGE,2)
		c.draw_line(Vector2(-gap+2,front-2),Vector2(gap-2,front-2),LIGHT,3,true)
	if roll<.015:return
	var old:=c.base
	var origin:=Motion.fold_center(roll)
	c.set_space(old*PrepPose.at(origin,.86+.10*proof+.04*heat,-.085*roll))
	var outline:=PackedVector2Array()
	for i in range(41):outline.append(_roll_line(i/20.0-1,-1,growth))
	for i in range(39,0,-1):outline.append(_roll_line(i/20.0-1,1,growth))
	var gold:=Color("#ffe7ad").lerp(Color("#ef902c"),heat)
	var shade:=Color("#dca45b").lerp(Color("#a84612"),heat)
	Paint.poly(c,outline,shade,EDGE,4)
	# Parallel strips give the flaky edges a continuous curved highlight.
	for j in range(11):
		var a:=-.98+j*.167
		var b:=a+.17
		var stripe:=PackedVector2Array()
		for i in range(33):stripe.append(_roll_line(i/16.0-1,a,growth))
		for i in range(31,0,-1):stripe.append(_roll_line(i/16.0-1,b,growth))
		var light:=smoothstep(-.98,-.40,a)*(1-smoothstep(-.4,.76,a))
		var tone:=shade.lerp(gold,clampf(.49+.55*light-.29*a,0,1))
		Paint.poly(c,stripe,tone.lightened(.30*light))
	var sheen:=Color("#fff6bc",.27+.49*gloss)
	for i in range(8):
		var u:float=[-.94,-.79,-.59,-.35,-.04,.30,.59,.84][i]
		_fold_edge(c,u,growth,shade.darkened(.08),4.6)
		_fold_edge(c,u+.021,growth,Color("#ffec9c"),2.7)
		_fold_edge(c,u+.041,growth,Color("#fff5c997"),1.65)
		var pt:=_roll_line(u+.07,-.46,growth)
		if absf(u)<.9:
			c.ellipse(pt,5.9,2.4,sheen)
			c.ellipse(pt+Vector2(9,2),1.7,1.4,LIGHT)
	if heat>.1:
		for i in range(42):
			var pt:=_roll_line(.95*sin(i*1.72),.77*cos(i*.8),growth)
			c.ellipse(pt,1.2+i%2,.9,Color("#ffefaf",.74*heat) if i%3 else Color(shade,.66*heat))
	c.set_space(old)

static func cookies(c: CatRig,formed: float,heat: float) -> void:
	var k:=smoothstep(.1,.85,heat)
	for j in range(3):
		var a:=Vector2([0,-71,71][j],[-32,1,1][j])
		var ready:=smoothstep(j*.26,j*.26+.39,formed)
		if ready<.02:continue
		a.y-=48*(1-ready)
		var rx:=lerpf(26,46,k)*ready
		var ry:=lerpf(24,19,k)*ready
		a.y-=ry
		var col:=Color("#efbb73").lerp(Color("#d38036"),heat)
		oval(c,a,rx,ry,col)
		oval(c,a-Vector2(0,5),rx*.96,ry,col.lightened(.22),col,2.5)
		specks(c,a-Vector2(0,5),rx*.84,ry*.75,Color("#ffc980"),9)
		for dot: Vector2 in CHIPS:
			var bit:=a+dot*Vector2(rx,ry)-Vector2(0,4)
			c.ellipse(bit,5.3*ready,3.6*ready,Color("#542817"))
			c.ellipse(bit-Vector2(1,1),2.9*ready,1.25*ready,Color("#a2613e"))

static func shell(c: CatRig,heat: float,trim: float=1.0,holes: float=1.0,cream: float=0.0) -> void:
	var tint:=RAW.lerp(Color("#df8c32"),heat)
	var w:=95+14*(1-trim)
	var depth:=29+6*heat
	oval(c,Vector2.ZERO,82,24,tint)
	for i in range(18):
		var angle:=i*PI/17
		var v:=Vector2(cos(angle),sin(angle))
		var a:=Vector2(v.x*81,v.y*22)
		var b:=Vector2(v.x*(w-4),v.y*28-depth)
		Paint.line(c,a,b,11,tint.darkened(.05+.1*absf(v.x)),EDGE)
		c.draw_line(a+Vector2(1,0),b,Color("#ffd27b"),3,true)
	var mid:=Vector2(0,-depth)
	oval(c,mid,w,32,tint,EDGE,3)
	for i in range(29):
		var a:=mid+Vector2(cos(i*TAU/29)*(w-6),sin(i*TAU/29)*29)
		c.ellipse(a,8,4,tint.lightened(.16))
	oval(c,mid,w-16,22,tint.darkened(.12),tint.darkened(.26),3)
	for j in range(roundi(holes*12)):
		c.ellipse(mid+Vector2((j%4-1.5)*24,(floorf(j/4.0)-1)*9),2.3,1.4,EDGE)
	icing(c,mid,67,cream,8)

# The cap is parked beside the base while the cream is piped.
static func _choux_crown(c: CatRig,lip: Vector2,heat: float,vented: bool,dusted: float) -> void:
	var crust:=RAW.lerp(Color("#d87526"),heat)
	var shell:=PackedVector2Array()
	for i in range(41):
		var a:=-PI+PI*i/40.0
		var r:=1.0+.065*cos(a*8)+.025*sin(a*13)
		shell.append(lip+Vector2(cos(a)*67*r,sin(a)*55*r))
	for i in range(1,16):
		var a:=PI*i/16
		shell.append(lip+Vector2(71*cos(a),10*sin(a)))
	Paint.poly(c,shell,crust,EDGE,3)
	for j in range(5):
		var t:=(j-2)*.5
		var mid:=lip+Vector2(t*49,-16-(1-t*t)*17)
		var ry:=15+5*(1-t*t)
		var fill:=crust.lightened(.15+.05*cos(j*5))
		oval(c,mid,18,ry,fill,crust,1.4)
		c.ellipse(mid-Vector2(3,5),13,ry*.58,fill.lightened(.16))
		c.ellipse(mid-Vector2(5,8),7,3,Color(LIGHT,.63))
		var groove:=PackedVector2Array([mid+Vector2(-13,6),mid+Vector2(-2,10),mid+Vector2(4,6),mid+Vector2(10,7)])
		c.draw_polyline(groove,crust.darkened(.12),2.5,true)
	var seam:=PackedVector2Array()
	for i in range(22):
		var a:=i*PI/21.0
		seam.append(lip+Vector2(67*cos(a),10*sin(a)-4+1.7*sin(a*11)))
	c.draw_polyline(seam,Color("#ffce71"),5,true)
	if vented:c.draw_line(lip+Vector2(12,-27),lip+Vector2(28,-23),Color("#914622"),3.5,true)
	if dusted>.01:
		for i in range(ceili(80*dusted)):
			var a:=i*2.4
			var x:=55*cos(a)*sqrt((i+.5)/80)
			var y:=-44+19*x*x/3025+sin(a)*9
			c.ellipse(lip+Vector2(x,y),1.5+i%3*.38,1.28,Color("#fff4d9"))

static func puff(c: CatRig,formed: float,heat: float,job: String,progress: float,filled: float,vented: bool) -> void:
	if formed<.005:return
	var baked:=smoothstep(.03,.82,heat)
	var old:=c.base
	var lower:=Motion.bottom(job,progress)
	var lid:=Motion.crown(job,progress)
	if heat<.035:
		var path:=PackedVector2Array()
		var steps:=maxi(2,ceili(72*formed))
		for i in range(steps+1):path.append(Motion.pastry_dough(formed*i/steps))
		var width:=smoothstep(.0,.08,formed)*17+1
		c.draw_polyline(path,Color("#be7437"),width+2,true)
		c.draw_polyline(path,Color("#f6c973"),width,true)
		c.draw_polyline(path,Color("#ffeda1"),width*.33,true)
		c.ellipse(path[-1],width*.51,width*.46,Color("#ffe094"))
		return
	var size:=.59+.41*baked
	c.set_space(old*PrepPose.at(Vector2.ZERO,size))
	var tint:=RAW.lerp(Color("#df812c"),heat)
	if absf(lid.x-lower.x)>65:c.ellipse(Vector2(lid.x,5),69,14,Color("#70301b44"))
	oval(c,lower-Vector2(0,10),70,22,tint)
	oval(c,lower-Vector2(0,19),71,21,tint.lightened(.24),EDGE,2)
	oval(c,lower-Vector2(0,22),62,15,Color("#ffdc8a"),Color("#d58139"),3)
	specks(c,lower-Vector2(0,22),51,13,Color("#dfa75a"),19)
	if filled>.002:
		var path:=PackedVector2Array()
		var n:=maxi(2,ceili(94*filled))
		for i in range(n+1):
			path.append(lower+Vector2(0,-26)+Motion.spiral(55,filled*i/n,Motion.FILL_RISE))
		var size_px:=maxf(2,23*smoothstep(.0,.064,filled))
		c.draw_polyline(path,Color("#d9904c"),size_px+2,true)
		c.draw_polyline(path,Color("#ffefcd"),size_px,true)
		c.draw_polyline(path,Color("#fffdf1"),size_px*.48,true)
		c.ellipse(path[-1],size_px*.5,size_px*.5,Color("#fff9e8"))
	_choux_crown(c,lid,heat,vented,smoothstep(.76,1.0,progress) if job=="finish" else 0.0)
	c.set_space(old)

static func _slice(c: CatRig,dish: String,heat: float,cut: float,thickness: float=1) -> void:
	var toast:=dish=="toast"
	var color:=RAW.lerp(CRUST,heat)
	var fill:=Color("#ffe1a2")
	if dish=="banana":fill=Color("#d5934e")
	if dish=="coconut":fill=Color("#fff1c8")
	if dish=="orange-cake":fill=Color("#ffc153")
	var h:=(54.0 if toast else 34.0+30*heat)*thickness
	var w:=85.0 if toast or dish=="coconut" else 97.0-24*cut
	var top:=Vector2(0,-h)
	var side:=PackedVector2Array([top+Vector2(-w,-7),top+Vector2(w,-7),Vector2(w-6,9),Vector2(w*.48,25),Vector2(-w*.76,19),Vector2(-w,7)])
	Paint.poly(c,side,color.darkened(.14),EDGE,3.5)
	var front:=PackedVector2Array([top+Vector2(-w+5,2),top+Vector2(w*.49,11),Vector2(w*.48-4,21),Vector2(-w*.75,15),Vector2(-w+5,5)])
	var inside:=color.lerp(fill,cut if not toast else .62)
	Paint.poly(c,front,inside,Color("#d78238"),2)
	specks(c,Vector2(-w*.16,-h*.37+10),w*.58,h*.36,inside.darkened(.13),21)
	if dish=="banana" and cut>.35:
		specks(c,Vector2(-w*.16,-h*.37+10),w*.57,h*.33,Color("#74412b"),8)
	Paint.poly(c,PackedVector2Array([top+Vector2(-w,1),top+Vector2(-w*.58,-24),top+Vector2(w*.73,-22),top+Vector2(w,-9),top+Vector2(w*.5,15),top+Vector2(-w*.75,9)]),color.lightened(.16),EDGE,3)
	if toast:return
	oval(c,top+Vector2(0,-4),w*.86,14,color.lightened(.27),color.lightened(.16),3)
	if dish!="coconut":
		c.draw_polyline(PackedVector2Array([top+Vector2(-w*.65,-6),top+Vector2(-19,-9),top+Vector2(-1,-6),top+Vector2(21,-12),top+Vector2(w*.66,-8)]),LIGHT,4,true)

static func toast(c: CatRig,heat: float,score: float,butter: float,honey: float,pat: bool) -> void:
	_slice(c,"toast",heat,0)
	for i in range(4):
		var u:=clampf(score*4-i,0,1)
		var a:=Vector2(-57+i*34,-72)
		var b:=a+Vector2(-14,25)
		if i>=2:
			a=Vector2(-72,-68+(i-2)*12)
			b=a+Vector2(140,6)
		if u>.01:c.draw_line(a,a.lerp(b,u),EDGE,2.6,true)
	if butter>.01:
		c.ellipse(Vector2(-51+51*butter,-60),59*butter,12,Color("#ffdd5985"))
		c.ellipse(Vector2(-49+49*butter,-62),49*butter,6,Color("#fff19890"))
	if honey>.01:
		var path:=PackedVector2Array()
		for i in range(44):
			var u:=i/43.0*honey
			path.append(Vector2(-65+128*u,-59+11*sin(5*PI*u)))
		c.draw_polyline(path,Color("#ce6909"),10,true)
		c.draw_polyline(path,Color("#ffaf16"),7,true)
		c.draw_polyline(path,Color("#ffed90"),2,true)
		for i in range(3):
			var v:=smoothstep(.19+.25*i,.49+.25*i,honey)
			if v>.01:
				var start:=Vector2(-49+i*41,-46)
				Paint.line(c,start,start+Vector2(2,[23,39,17][i]*v),6,Color("#ffae18"),Color("#d87504"))
	if pat:Paint.piece(c,"butter",Vector2(0,-72),1.21,-.11)

static func loaf(c: CatRig,id: String,heat: float,cut: float,upper: float=0.0,cream: float=0.0,flakes: float=0.0) -> void:
	var coconut:=id=="coconut"
	var old:=c.base
	_slice(c,id,heat,cut,1.0-.49*cut if coconut else 1.0)
	if coconut and cut>.95:
		icing(c,Vector2(0,-40),68,1.0 if upper>0 else cream)
		if upper>0:
			c.set_space(old*PrepPose.at(Vector2(0,-60-(1-upper)*64)))
			_slice(c,id,heat,cut,.51)
			icing(c,Vector2(0,-40),68,cream)
			if flakes>0:
				for i in range(ceili(65*flakes)):
					var a:=i*2.4
					var pos:=Vector2(67*cos(a),16*sin(a))*sqrt((i+.5)/65)-Vector2(0,42)
					c.draw_line(pos,pos+Vector2(7*cos(a*5),6*sin(i*1.3)),Color("#fffef8") if i%3 else Color("#efd0a0"),3.7,true)
			c.set_space(old)
