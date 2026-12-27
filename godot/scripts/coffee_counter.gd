class_name CoffeeCounter
extends RefCounted
## The group head, basket spouts, pressure dial, drip tray and wand use
## positions on the same machine sprite, including during the final release.
const Paint=preload("res://scripts/prep_paint.gd")

static func paint(c: CatRig,p: PrepPose) -> void:
	if p.kind=="mill":_mill(c,p)
	elif p.kind=="jug":_milk(c,p)
	elif p.job in ["filter","level","tamp","wipe_rim"]:_basket(c,p)
	else:_machine(c,p)

## The little cup is shared by two different steps. Each bean leaves its
## seat at the same instant it appears in flight, also after a drag.
static func _dose(c: CatRig,p: PrepPose) -> void:
	Paint.sprite(c,"dose-cup",p.tool)
	var prev:=c.base
	c.set_space(prev*p.tool)
	var centre:=Vector2(0,-63)
	c.ellipse(centre,33,5.9,Color("#c2916b"))
	c.ellipse(centre+Vector2(1,1),29,4,Color("#ebc791"))
	if p.job=="beans":
		for i in range(PrepPose.DOSE_BEANS):
			var elapsed:=p.u-PrepPose.bean_start(i)
			if elapsed>0:continue
			var row:=floorf(i/4.0)
			var slot:=Vector2(-24+15*(i%4)+3*row,-5+3*row-3*sin(i*1.7))
			var slide:=smoothstep(-.095,0,elapsed)
			var point:=(centre+slot).lerp(PrepPose.DOSE_LIP,slide)
			Paint.piece(c,"beans",point,.66+.07*(i%2),sin(i*3.8)*.74-slide)
	else:
		var remaining:=1.0-PrepPose.range01(p.u,PrepPose.ground_start(0),PrepPose.ground_start(67))
		if remaining>0:
			var size:=sqrt(remaining)
			var mid:=centre.lerp(PrepPose.DOSE_LIP,1.0-size)-Vector2(0,4*size)
			c.ellipse(mid,33*size,10*size,Color("#522113"))
			c.ellipse(mid-Vector2(0,2*size),28*size,8*size,Color("#8f4826"))
			for i in range(24):
				var crumb:=Vector2(cos(i*2.4)*29,sin(i*2.4)*9)*sqrt(i/24.0)*size
				c.draw_circle(mid+crumb,(1.5+.4*(i%3))*size,Color("#441b11") if i%3 else Color("#d8813d"),true,-1,true)
	c.set_space(prev)

static func _seat(i: int,angle: float) -> Vector2:
	var a:=i*2.4+angle
	var distance:=sqrt(i+1.0)
	return Vector2(sin(a)*distance*16,-147+cos(a)*distance*4)

static func _mill(c: CatRig,p: PrepPose) -> void:
	Paint.sprite(c,"mill-base",p.stage)
	var prev:=c.base
	c.set_space(prev*p.stage)
	var grind:=p.job=="grind"
	var fill:=p.f if grind else 0.0
	var turn:=sin(p.turn)*.32+fill*PI
	for i in range(p.mill_beans()):
		Paint.piece(c,"beans",_seat(i,turn),.94,sin(i*2.56)+turn)
	if fill>0:
		var y:=-44-34*fill
		c.draw_rect(Rect2(-46,y,92,-44-y),Color("#814226"))
		c.ellipse(Vector2(0,y),45,4,Color("#ac5d31"))
		for i in range(28):
			var pos:=Vector2(42*cos(i*3.77),-45-30*fill*fposmod(i*.61,1.0))
			c.draw_circle(pos,1.8,Color("#c27b41") if i%3==0 else CafePaint.INK)
		if p.action=="stroke":
			for i in range(8):
				var pt:=Vector2(sin(4.12*i+p.turn)*15,-82+fposmod(p.u*2.1+i*.47,1.0)*(81+y))
				c.draw_circle(pt,2.4,Color("#bb7442"),true,-1,true)
	Paint.line(c,Vector2(0,-143),Vector2(0,-186),10,CafePaint.GOLD)
	c.set_space(prev)
	if grind:
		Paint.line(c,p.stage*Vector2(0,-186),p.tip,10,CafePaint.GOLD)
		Paint.line(c,p.tip,p.right-Vector2(0,16),16,CafePaint.COCOA)
	else:
		_dose(c,p)
		for j in range(PrepPose.DOSE_BEANS):
			var a:=PrepPose.range01(p.u,PrepPose.bean_start(j),PrepPose.bean_end(j))
			if a<=0 or a>=1:continue
			Paint.cascade(c,"beans",p.tip,p.stage*_seat(j,0),a,j,lerpf(.72,.98,a))

static func _basket(c: CatRig,p: PrepPose) -> void:
	var prev:=c.base
	Paint.sprite(c,"filter-clean",p.basket)
	var fall:=PrepPose.range01(p.u,.50,.902) if p.job=="filter" else 1.0
	var y:=lerpf(p.rim.y+2,p.surface.y,fall)
	if fall>.01:
		var rx:=54*sqrt(fall)
		var mid:=Vector2(p.rim.x,y)
		c.ellipse(mid,rx,(15+5*p.loose)*fall,Color("#5d2a18"))
		c.ellipse(mid-Vector2(0,2),rx*.92,(12+4*p.loose)*fall,Color("#783819"))
		for j in range(ceili(40*fall)):
			var d:=Vector2(sin(j*2.4)*rx,cos(j*2.4)*14*fall)*sqrt(j/(43.0*fall))
			c.draw_circle(mid+d,1.45+j%3*.38,Color("#461f13") if j%3 else Color("#b87136"),true,-1,true)
	if p.job=="filter":
		_dose(c,p)
		for i in range(68):
			var a:=PrepPose.range01(p.u,PrepPose.ground_start(i),.50+i*.006)
			if a<=0 or a>=1:continue
			var pos:=p.tip+Vector2(sin(i)*6,0)
			pos.y=lerpf(pos.y,y,a*a)
			pos.x=lerpf(pos.x,p.rim.x+cos(i*3)*34,a)
			c.draw_circle(pos,1.7+(i%3)*.47,CafePaint.INK if i%2 else CafePaint.COCOA,true,-1,true)
	elif p.job=="level":Paint.sprite(c,"leveler",p.tool)
	elif p.job=="tamp":
		Paint.sprite(c,"tamp",p.tool)
		# Near edge of the basket covers the bottom of the metal base.
		var line:=PackedVector2Array()
		for i in range(21):line.append(p.basket*Vector2(52*cos(i*PI/20),-4+18*sin(i*PI/20)))
		c.draw_polyline(line,CafePaint.INK,5,true)
		c.draw_polyline(line,Color("#ece3cf"),2.6,true)
	elif p.job=="wipe_rim":
		for i in range(10):
			var position:=posmod(-i,10) if p.direction<0 else i
			if p.f>(position+.4)/10:continue
			var a:=-PI*.5+i*TAU/10
			c.draw_circle(p.rim+Vector2(62*cos(a),20*sin(a)),2.1,CafePaint.COCOA,true,-1,true)
		c.kit("bar-towel",p.tip,.75,p.f*(-.25 if p.direction<0 else .25))
	c.set_space(prev)

static func _dial(c: CatRig,p: PrepPose) -> void:
	var dial:=p.machine*Vector2(0,-131)
	var force:=0.0
	if p.job=="extract":force=smoothstep(.02,.32,p.f)*(1-p.release)
	elif p.job=="steam":force=p.flow
	if p.held and not p.quiet:force+=sin(p.clock*29)*.014
	c.draw_circle(dial,26,Color("#ffeec4"),true,-1,true)
	var to:=dial+Vector2.UP.rotated(-2.17+force*2.84)*24
	Paint.line(c,dial,to,2.6,Color("#bd3823"),Color("#76391b"))
	c.draw_circle(dial,4,CafePaint.INK,true,-1,true)
	if force>.08:
		var bulb:=p.machine*Vector2(74,-123)
		c.draw_circle(bulb,17,Color("#ffbd3c59"),true,-1,true)
		c.draw_circle(bulb,10,Color("#ff8c42"),true,-1,true)
		c.draw_circle(bulb-Vector2(2,3),5,Color("#ffe28b"),true,-1,true)

static func shot(c: CatRig,mat: Transform2D,f: float) -> void:
	Paint.sprite(c,"shot",mat)
	if f<=.004:return
	var prev:=c.base
	c.set_space(prev*mat)
	var y:=-5-45*f
	var wide:=28+5*f
	Paint.poly(c,PackedVector2Array([Vector2(-28,-5),Vector2(-wide,y),Vector2(wide,y),Vector2(28,-5)]),Color("#6b2e13"))
	c.ellipse(Vector2(0,-5),28,4,Color("#692e14"))
	c.ellipse(Vector2(0,y),wide,6,Color("#e9a64c"))
	c.ellipse(Vector2(-2,y),wide*.74,4,Color("#a4511e"))
	for j in range(6):
		var dot:=Vector2(cos(j*.88)*wide*.75,y+sin(j*2)*3)
		c.ellipse(dot,1.9,1.1,Color("#fbd387"))
	c.draw_line(Vector2(-25,-43),Vector2(-22,-17),Color("#fff5cb99"),3,true)
	for j in range(4):
		c.draw_line(Vector2(18,-14-j*11),Vector2(27,-14-j*11),Color("#ffefb68a"),2.2,true)
	c.set_space(prev)

static func pouring_shot(c: CatRig,p: PrepPose) -> void:
	Paint.sprite(c,"shot",p.tool)
	var mat:=p.tool*PrepPose.at(Vector2(0,-4))
	var poly:=PourProfile.section(mat,38,60,PourProfile.SHOT_TAPER)
	var liquid:=PourProfile.liquid(poly,p.fraction_left,p.tip,p.contact>.999)
	PourProfile.paint(c,liquid,Color("#682b12"),true)

## A triangular wedge with a vertical base inside the meniscus never folds
## over itself, including the instant the milk first reaches the spout.
static func milk_spout(mid: Vector2, amount: float, pouring: float) -> PackedVector2Array:
	var point:=mid.lerp(PrepPose.PITCHER,pouring)
	return PackedVector2Array([point,mid-Vector2(0,5*amount),mid+Vector2(0,3*amount)])

## The painted steel pitcher also appears in the top-down latte view.
## Draw its recessed interior here and raise the milk meniscus to the lip.
static func pitcher(c: CatRig,mat: Transform2D,fill: float,milk: Color,pouring: float = 0.0) -> void:
	Paint.sprite(c,"jug",mat)
	var prev:=c.base
	c.set_space(prev*mat)
	var inside:=PackedVector2Array([Vector2(-74,-71),Vector2(-47,-67),Vector2(-23,-68),Vector2(9,-67),Vector2(25,-63),Vector2(39,-54),Vector2(30,-49),Vector2(16,-46),Vector2(-10,-45),Vector2(-43,-49)])
	Paint.poly(c,inside,Color("#70554a"))
	c.ellipse(Vector2(-8,-56),36,9,Color("#594337"))
	if fill>.001:
		var amount:=sqrt(minf(1.0,fill))
		var mid:=Vector2(-8-7*pouring,-54+3*(1-fill))
		var width:=(38+9*pouring)*amount
		var height:=(8+1*pouring)*amount
		c.ellipse(mid,width,height,milk)
		if pouring>.001:
			var spout:=milk_spout(mid,amount,pouring)
			Paint.poly(c,spout,milk)
			c.draw_line(spout[0],mid-Vector2(0,1),milk,4*pouring,true)
		c.ellipse(mid+Vector2(9,-1)*amount,13*amount,2*amount,milk.lightened(.31))
	c.set_space(prev)

static func _machine(c: CatRig,p: PrepPose) -> void:
	Paint.sprite(c,"steam",p.machine)
	_dial(c,p)
	var pos:=p.machine*PrepPose.SHOT
	var tray:=PrepPose.at(pos,.78)
	match p.job:
		"mount","extract":
			if p.job=="mount":tray.origin+=Vector2(-76,49)*(1-p.between(.49,1))
			var fill:=p.received if p.job=="extract" else 0.0
			shot(c,tray,fill)
			Paint.sprite(c,"portafilter",p.basket)
			# Overlap the top edge so the metal basket seats under the collar.
			if p.job=="extract" or p.f>.84:
				c.box(c.center(p.rim-Vector2(0,7),74,17),Color("#e5a549"),6,CafePaint.INK,3)
				c.draw_line(p.rim+Vector2(-27,-10),p.rim+Vector2(27,-10),CafePaint.SUN,3,true)
			if p.job=="extract" and p.flow>.01:
				var col:=Color("#4e2111").lerp(Color("#c77931"),p.f*p.f)
				for side in [-1,1]:
					var nozzle:=p.basket*Vector2(side*14,39)
					var impact:=tray*Vector2(side*10,-5-45*fill)
					Paint.pour(c,nozzle,impact,col,4.8,p.flow,p.stream_start,p.stream_end,false)
					if p.stream_end>=.95:c.ellipse(impact,5.0,1.9,Color("#f0b360"))
		"knock":
			var travel:=p.between(.02,.33)
			var rest:=pos.lerp(Vector2(-235,198),travel)
			rest.y-=14*sin(travel*PI)
			shot(c,PrepPose.at(rest,lerpf(.78,.88,travel)),1)
			var bin_pos:=PrepPose.KNOCK_BOX
			c.kit("knock-box",bin_pos,.94)
			var down:=p.between(.64,.845)
			if down>0 and down<1:
				var puck:=bin_pos-Vector2(0,23-26*down*down)
				c.ellipse(puck,32,11,CafePaint.INK)
				c.ellipse(puck-Vector2(0,4),31,9,Color("#814224"))
			var mat:=p.basket
			var flip:=p.between(.32,.52)*(1.0-p.between(.78,.99))
			# Foreshorten just the bowl through the turn. Its wide steel
			# side and the handle keep a readable silhouette edge-on.
			var face:=cos(PI*flip)
			var k:=.46+.54*absf(face)
			mat.y*=k*(1.0 if face>=0 else -1.0)
			Paint.sprite(c,"portafilter" if p.u<.66 else "filter-clean",mat)
			if absf(face)<.64:
				var prev:=c.base
				c.set_space(prev*p.basket)
				c.box(c.center(Vector2(0,2),96,32),Color("#cbbfae"),8,CafePaint.INK,4)
				c.draw_line(Vector2(-33,-6),Vector2(25,-6),Color("#fff6e3"),4,true)
				c.set_space(prev)
		"flush","prepare_filter":
			if p.job=="flush":shot(c,PrepPose.at(Vector2(-235,198),.88),1)
			Paint.sprite(c,"filter-clean",p.basket)
			if p.flow>.01:
				for i in [-1,0,1]:
					var off:=Vector2(9*i,0)
					Paint.pour(c,p.tip+off,p.surface+off,Color("#b6e1e5"),4,p.flow,0,1,false)
			if p.support>0:c.kit("bar-towel",p.left+Vector2(15,13),.66,.1,Color(1,1,1,p.support))
		"chillshot":
			Paint.ice_bath(c,p,false)
			shot(c,PrepPose.at(p.tip,.88),1)
			Paint.ice_bath(c,p,true)
			if not p.quiet and p.f<.95:c.steam(p.tip-Vector2(0,56),.92*(1.0-p.f))

static func _milk(c: CatRig,p: PrepPose) -> void:
	var wand:=p.machine*PrepPose.WAND
	if p.job in ["purge","steam","wipe_wand"]:
		Paint.sprite(c,"steam",p.machine)
		_dial(c,p)
	var prev:=c.base
	var level:=p.received if p.job=="jug" else 1.0
	var top:=Vector2(-9,-54)
	var milk:=Paint.tint("oats" if "oats" in c.t.recipe.needs else "dairy")
	pitcher(c,p.stage,level,milk)
	c.set_space(prev*p.stage)
	if level>.001:
		var fill:=top+Vector2(0,3*(1-level))
		if p.job in ["steam","swirl","wipe_wand"]:
			var froth:=smoothstep(.235,.96,p.f) if p.job=="steam" else (1-p.f*.64 if p.job=="swirl" else 1.0)
			for j in range(16):
				if froth<=.002:break
				var a:=j*2.67+froth*TAU*2.0+p.turn
				var pos:=Vector2(cos(a)*31,-5*froth+sin(a)*6)
				var radius:=1.05*sqrt(froth)+(j%5)*froth
				c.ellipse(fill+pos,radius,radius*.84,Color("#eacc98"))
				c.ellipse(fill+pos-Vector2(.4,.6),radius*.84,radius*.75,CafePaint.WHITE)
			if p.job=="swirl":c.ellipse(fill,27,5,Color("#d3a26b82"),2)
	c.set_space(prev)
	if p.job=="jug":
		p.target=p.stage*top
		return
	if p.job=="steam":
		# The lower part of the wand disappears into the foam.
		var join:=p.machine*Vector2(115,13)
		var tip:=wand
		var surface:=p.stage*top
		if absf(surface.x-wand.x)<39:tip.y=minf(wand.y,surface.y+1)
		Paint.line(c,join,tip,9,Color("#cad9d5"))
		Paint.line(c,join,join.lerp(tip,.64),14,Color("#74402d"))
		if p.flow>.1 and not p.quiet:
			c.steam(surface+Vector2(22,-2),maxf(.1,.85*p.flow))
			c.ellipse(surface+Vector2(-22,-5),13,4,Color("#fff8de9f"),2)
	elif p.job in ["purge","wipe_wand"]:
		if p.flow>.08:
			for i in range(5):
				var v:=fposmod(p.u*4.1+i*.25,1.0)
				var pt:=wand+Vector2(12*sin(i)*v,6+62*v)
				c.ellipse(pt,5+12*v,8+17*v,Color(1,.99,.92,.8*(1-v)))
		if p.job=="wipe_wand":c.kit("bar-towel",p.tip,.83,-.16)
