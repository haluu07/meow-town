class_name PastryCounter
extends RefCounted
## Ingredients remain in the bowl until transferred. Surface heights and
## hand contacts are in local coordinates, with the food resting on y=0.
const Paint=preload("res://scripts/prep_paint.gd")
const Food=preload("res://scripts/pastry_shapes.gd")
const Motion=preload("res://scripts/pastry_motion.gd")
const EDGE:=Food.EDGE
const PAPER:=Color("#fff4dc")
const TIN:=Color("#78868a")
const METAL:=Color("#485363")
const ROAST:=Color("#ad5527")
const DRY:=["flour","yeast","baking","dough_salt","sugarcake","pinch","season","chips"]

static func paint(c: CatRig,p: PrepPose) -> void:
	var prev:=c.base
	c.set_space(prev*p.stage)
	match p.kind:
		"oven":_oven(c,p)
		"board","tray","plate","rack":_board(c,p)
		_:_bowl(c,p)
	c.set_space(prev)

static func _before(c: CatRig,p: PrepPose,job: String) -> bool:
	for i in range(p.w.index-1,-1,-1):
		if c.t.jobs[i].job==job:return true
	return false

static func _progress(c: CatRig,p: PrepPose,id: String) -> float:
	if p.job==id:return p.f
	return 1.0 if _before(c,p,id) else 0.0

static func _vessel(c: CatRig,p: PrepPose) -> void:
	if p.kind!="stove":
		c.kit("bowl",Vector2.ZERO)
		return
	c.box(c.center(Vector2(0,78),219,44),CafePaint.TEAL,16,CafePaint.INK,4,5)
	var on:=p.job in ["dry","flour"] or p.w.heating
	c.ellipse(Vector2(0,58),91,15,Color("#ff9c35") if on else CafePaint.INK)
	c.ellipse(Vector2(65,82),9,6,Color("#ffad47") if on else METAL)
	Paint.line(c,Vector2(-83,10),Vector2(-150,-7),17,CafePaint.TAN)
	c.box(c.center(Vector2(0,27),192,70),TIN,25,METAL,4)
	c.draw_line(Vector2(-63,18),Vector2(-62,48),Color("#c7d6d8"),8,true)
	Food.oval(c,Vector2.ZERO,99,25,Color("#cedada"),METAL,4)
	Food.oval(c,Vector2.ZERO,90,20,Color("#565c61"),Color("#eeefe9"),3)

static func _bowl(c: CatRig,p: PrepPose) -> void:
	_vessel(c,p)
	if p.kind=="tea":
		_matcha(c,p)
		return
	if p.dish=="banana" and p.job in ["fruit","mash"]:
		_banana(c,p)
		return
	if p.job=="sesame":
		_sesame(c,p)
		return
	if p.job=="egg_paste" or p.job=="mix" and p.dish=="choux":
		_choux_egg(c,p)
		return
	var job:=p.job
	var whip:=job in ["creamcup","froth","pinch"] and p.dish!="croissant"
	var wash:=job in ["crack","beat_wash"]
	var first:=p.w.index==0 or job in ["crack","creamcup","transfer"]
	var tint:=Color("#f2be66")
	var amount:=p.f if first else 1.0
	if p.w.method=="pour" and first:amount=p.received
	if first and job in ["egg","crack","soften"]:amount=p.between(.72,.85)
	if p.w.method=="scoop" and first:amount=clampf(p.filled/maxf(p.w.goal,1),0,1)
	if job=="transfer":amount=p.between(.73,.86)
	if job=="fruit":amount=clampf(p.filled,0,1)
	if amount<.001:return
	if p.dish=="banana":tint=Color("#e3b45b")
	if p.dish=="orange-cake":tint=tint.lerp(Color("#fcb54d"),_progress(c,p,"zest"))
	if p.dish=="choco-cookie":tint=tint.lerp(Color("#d99149"),_progress(c,p,"fold_dry"))
	if p.dish=="berry" or p.dish=="croissant":tint=Food.RAW
	if p.kind=="stove":tint=Color("#fff4d9").lerp(Color("#f7cc75"),_progress(c,p,"melt"))
	if wash:tint=Color("#ffb42b")
	if whip:tint=Color("#fff7e3")
	if p.dish=="coconut" and not whip:
		var poured:=p.received if job=="coconut" else _progress(c,p,"coconut")
		tint=Color("#ffdb78").lerp(Color("#fff0c4"),poured)
		if job=="coconut":amount=poured
	var dry_start:=p.dish in ["berry","croissant"] and job in ["flour","sugarcake","yeast","dough_salt","soften","milk","rub"]
	var softened:=_before(c,p,"soften") and not _before(c,p,"rub")
	var bare:=job in ["egg","crack","soften","sugarcake","cream_butter"] and not dry_start and p.kind!="stove" and p.dish not in ["berry","banana"]
	var k:=sqrt(amount)
	var mid:=Vector2(0,4)
	if not bare and not dry_start:
		c.ellipse(mid,84*k,18*k,tint)
		c.ellipse(mid+Vector2(-8,-4),68*k,10*k,tint.lightened(.17))
		Food.specks(c,mid,73*k,16*k,tint.darkened(.09),12)
	if job=="soften" or job in ["sugarcake","cream_butter","egg","melt","rub","beat"] and softened:
		var combine:=_progress(c,p,"melt") if p.kind=="stove" else _progress(c,p,"cream_butter")
		if job=="rub" or job=="beat" and p.dish=="banana":combine=p.f
		var visible:=p.between(.72,.86) if job=="soften" else 1.0
		if combine>0 and bare and job!="egg":c.ellipse(mid,77*sqrt(combine),16*sqrt(combine),Color("#ffe09b"))
		if visible*(1.0-combine)>.002:
			Paint.piece(c,"butter",Vector2(-23,-4),1.64*visible*(1.0-combine),p.sweep*.12)
		if job=="melt" and p.w.heating:_bubbles(c,p)
	if job=="egg" and _before(c,p,"rub"):
		Food.specks(c,mid,70,14,Color("#ffce6a"),22)
	if job=="egg" and _before(c,p,"cream_butter"):
		c.ellipse(mid,77,16,Color("#ffe09b"))
		Food.specks(c,mid,61,11,PAPER)
	if job=="sugarcake" and p.dish=="coconut":
		c.ellipse(mid,79,17,Color("#fff0c4"))
	if job in ["egg","crack","beat","beat_wash","mix","coconut"]:
		var blend:=p.received if job=="coconut" else (p.f if job in ["beat","beat_wash","mix"] else 0.0)
		var landed:=p.between(.74,.84) if job in ["egg","crack"] else 1.0
		var size:=landed*(1-blend)
		if size>.005:
			var pos:=Vector2(14*cos(p.turn),3+5*sin(p.turn))
			c.ellipse(pos,43*size,13*size,Color("#fff8d4da"))
			Food.oval(c,pos-Vector2(0,4),21*size,13*size,Color("#ffba29"),Color("#da6f20"),1.6)
			c.ellipse(pos+Vector2(-5,-8),6*size,3*size,PAPER)
	var lump:=_progress(c,p,"flour")
	if job=="flour":lump=clampf(p.filled/p.w.goal,0,1)
	if _before(c,p,"fold_dry") or _before(c,p,"dry") or _before(c,p,"knead") or _before(c,p,"rub") or whip or wash:lump=0
	if job in ["knead","dry","rub","fold_dry"]:lump*=1-p.f
	if lump>.01:
		var mound:=Vector2(0,4-7*lump)
		c.ellipse(mound,73*sqrt(lump),21*sqrt(lump),Color("#fff2d3"))
		c.ellipse(mound-Vector2(8,5),56*sqrt(lump),17*sqrt(lump),PAPER)
		Food.specks(c,mound,54*sqrt(lump),13*sqrt(lump),Color("#edcfab"))
	_dry_ingredients(c,p,mid)
	if p.dish=="croissant" and job in ["milk","knead"]:
		var milk:=p.received if job=="milk" else 1.0-p.f
		if milk>.002:
			var center:=mid+Vector2(20-7*milk,-2)
			c.ellipse(center,42*sqrt(milk),11*sqrt(milk),Color("#daba84"))
			c.ellipse(center,40*sqrt(milk),10*sqrt(milk),Paint.tint("dairy"))
	if job in ["knead","dry","rise","chill","cold_cookie","coolpaste","rub","transfer"]:
		var swell:=_progress(c,p,"rise")
		var size:=(.75+.25*swell)*k
		if job in ["knead","rub","dry"]:size*=p.f
		var pos:=Vector2(p.sweep*15,3-8*swell)
		if size>.01:
			Food.oval(c,pos,78*size,34*size,tint,Color("#cf914e"),2)
			c.ellipse(pos+Vector2(-8,-11)*size,55*size,16*size,tint.lightened(.22))
			if job=="cold_cookie":Food.specks(c,pos,59,17,Color("#633222"),18)
	if job in ["chill","cold_cookie","rise","coolpaste"]:_veil(c,p,87,28)
	if p.w.method=="circle" and job not in ["mash","knead","rub"] and p.f>0:
		var mix:=p.f
		for i in range(10):
			var a:=i*.618+p.turn
			c.ellipse(Vector2(57*cos(a),3+11*sin(a)),5+mix*4,3+mix*2,Color(PAPER,.8*smoothstep(.0,.33,mix)))
		if job=="froth":Food.icing(c,Vector2(0,2),53,p.f,24)
	if job in ["zest","cake_juice"] or p.dish=="orange-cake" and job=="fold_dry":
		Food.specks(c,mid,66,14,Color("#f88b1e"),ceili(27*_progress(c,p,"zest")))
	if p.kind=="stove" and not p.quiet and (p.w.heating or job in ["flour","dry"]):c.steam(Vector2(-35,-14),.73)

static func _dry_ingredients(c: CatRig,p: PrepPose,mid: Vector2) -> void:
	# Loose ingredients survive the hand-off to the next tool. Stop at a
	# mixed batch or a different vessel so a fresh bowl stays clean.
	var mixing:=p.f if p.job in ["cream_butter","fold_dry","knead","froth"] else 0.0
	for i in range(p.w.index,-1,-1):
		var step: Dictionary=c.t.jobs[i]
		if step.vessel!=p.kind or i<p.w.index and step.job not in DRY and step.job!="milk":break
		if step.job=="flour" and i<p.w.index:break
		if step.job not in DRY or step.job=="flour":continue
		var grains:=float(step.goal)
		if i==p.w.index:grains=p.count-1.0+p.powder_landed() if p.action=="scoop" else p.filled
		if grains<.001:continue
		var chip: bool=step.job=="chips"
		var ink:=Color("#633222") if chip else Paint.tint(step.bin)
		var visible:=grains*(1.0-(.36 if chip else 1.0)*mixing)
		if visible>.001:
			var spread:=mid+Vector2(4*sin(i*2.6),-1+3*cos(i))
			Food.specks(c,spread,61,13,ink,ceili(visible*14))

static func _choux_egg(c: CatRig,p: PrepPose) -> void:
	var adding:=p.job=="egg_paste"
	var mixed:=p.f if adding else 1.0
	var smooth:=0.0 if adding else p.f
	var tint:=Color("#f2be66").lerp(Color("#f9cb72"),mixed)
	var depth:=lerpf(24,15,smooth)
	c.ellipse(Vector2(0,4),84,18,tint)
	Food.oval(c,Vector2(0,2),59+18*smooth,depth,tint,Color("#cf914e"),2*(1-smooth))
	var fresh:=maxf(0,p.received-p.f)*p.w.goal if adding else 0.0
	if fresh>.001:
		var center:=Vector2(23,1)
		c.ellipse(center,34*sqrt(fresh),10*sqrt(fresh),Color("#e3982a"))
		c.ellipse(center-Vector2(2,1),32*sqrt(fresh),9*sqrt(fresh),Paint.tint("egg"))
	for i in range(13):
		var a:=i*2.4+p.turn
		c.ellipse(Vector2(46*cos(a),10*sin(a)),3+smooth*3,1.9,Color(PAPER,.18+.42*mixed))

static func _sesame(c: CatRig,p: PrepPose) -> void:
	# The pestle starts on a bed of seeds. Each pass breaks more of
	# them into the same paste that is scooped into the shaker next.
	var grind:=p.f
	var paste:=Paint.tint("sesame")
	var mid:=Vector2(0,2)
	var k:=sqrt(grind)
	if grind>.001:
		c.ellipse(mid,74*k,17*k,paste.darkened(.36))
		c.ellipse(mid-Vector2(4,2),67*k,13*k,paste)
		Food.specks(c,mid,60*k,11*k,paste.lightened(.44),ceili(grind*19))
	for i in range(ceili(81*(1.0-grind))):
		var angle:=i*2.4+sin(p.turn)*.18
		var pos:=mid+Vector2(71*cos(angle),14*sin(angle))*sqrt((i+.6)/81.0)
		c.ellipse(pos,6.4,3.4,Color("#372933"))
		c.ellipse(pos-Vector2(1,1),4.1,1.8,Color("#7e6763") if i%6 else Color("#efdbb3"))

static func _banana(c: CatRig,p: PrepPose) -> void:
	# The same slices leave the scoop, land in the bowl and break down.
	var amount:=2 if p.job=="mash" else p.landed(2,false)
	var crushed:=p.f if p.job=="mash" else 0.0
	if crushed>.001:
		var scale:=sqrt(crushed)
		var tint:=Color("#e3b45b")
		c.ellipse(Vector2(0,4),84*scale,18*scale,tint)
		c.ellipse(Vector2(-8,0)*scale,68*scale,10*scale,tint.lightened(.17))
		Food.specks(c,Vector2(0,4),73*scale,16*scale,tint.darkened(.15),12)
	for i in range(amount):
		var pos:=Vector2((i-.5)*28,2)/p.stage.x.length()
		Paint.piece(c,"banana",pos,.8*(1.0-crushed)/p.stage.x.length(),sin(i*2.56))

static func _bubbles(c: CatRig,p: PrepPose) -> void:
	for i in range(9):
		var u:=fposmod(p.clock*1.5+i*.37,1)
		c.ellipse(Vector2(cos(i*3.87)*64,10*sin(i*3.53)-6*u),2+5*u,1+2*u,Color(PAPER,1-u),1.6)

static func _matcha(c: CatRig,p: PrepPose) -> void:
	if p.sieved<=0:return
	var water:=p.matcha_water
	var worked:=p.f if p.job=="whisk" else 0.0
	var pos:=Vector2(0,1)
	var tint:=Paint.tint("powder")
	# Dry powder sits on ceramic. Only arriving water wets it and only
	# whisk strokes turn the suspension into a smooth, foamy matcha.
	var dry:=p.sieved*(1.0-smoothstep(.0,.81,water))
	if dry>.0001:
		var k:=sqrt(dry)
		var heap:=pos-Vector2(0,3*dry)
		c.ellipse(heap+Vector2(0,2),53*k,13*k,Color("#6d6329"))
		c.ellipse(heap,50*k,13*k,tint)
		c.ellipse(heap-Vector2(6,3)*k,35*k,9*k,tint.lightened(.17))
		Food.specks(c,heap,55*k,14*k,tint.darkened(.19),ceili(23*dry))
		Food.specks(c,heap,37*k,10*k,Color("#b7c559"),ceili(16*dry))
	if water>.002:
		var k:=sqrt(water)
		var pool:=pos+Vector2(22,-2)*(1.0-k)
		var shade:=Color("#d4ddac").lerp(Color("#9aaa46"),smoothstep(0,.76,water))
		shade=shade.lerp(Paint.WHISKED_MATCHA,worked)
		c.ellipse(pool,80*k,16*k,shade.darkened(.12))
		c.ellipse(pool-Vector2(0,1),77*k,15*k,shade)
		var clumps:=water*(1.0-smoothstep(0,.76,worked))
		if clumps>.002:
			for i in range(14):
				var spot:=Vector2(49*sin(i*4.72+p.sweep*.18),9*cos(i*3.45))*k
				c.ellipse(pool+spot,(4+i%4)*clumps,(2+i%3)*clumps,tint.darkened(.29))
	if p.matcha_foam>.001:
		var froth:=p.matcha_foam
		# The chasen drives fine bubbles to the rim. Make them wide enough
		# to remain distinct when the play area is scaled down on a phone.
		var fine:=clampf(.72/maxf(.32,c.base.x.length()*c.s.zoom)-1.0,0,.65)
		c.ellipse(pos,74,14,Color("#c9e179",.24*froth))
		for layer in range(3):
			var arc:=PackedVector2Array()
			for i in range(14):
				var a:=p.sweep*.33+layer*TAU/3.0+i*.114
				arc.append(pos+Vector2((70-layer*7)*cos(a),13*sin(a)))
			c.draw_polyline(arc,Color("#e1ed97",.82*froth),2.8+fine,true)
		for i in range(52):
			var a:=i*2.4+p.sweep*.19
			var pt:=pos+Vector2(68*cos(a),12*sin(a))*pow((i+.6)/52,.36)
			var amount:=smoothstep(.0,.32,froth-i*.012)
			c.ellipse(pt,amount*(2.1+i%3+fine),amount*(1.45+i%2+fine),Color("#e5f2a3"))

static func _veil(c: CatRig,p: PrepPose,rx: float,ry: float) -> void:
	var chill:=p.job in ["chill","cold_cookie","chill_shell","rest_fold"]
	if not p.w.heating and p.action!="heat":return
	var a:=.43*(1-p.u) if p.action=="heat" else .43
	c.ellipse(Vector2(0,-6),rx,ry,Color("#c9f2ff" if chill else "#ffe6bf",a))
	for i in [-1,0,1]:
		var pos:=Vector2(i*rx*.44,-6)
		c.draw_line(pos+Vector2(-11,ry*.5),pos-Vector2(-11,ry*.5),Color(PAPER,a),3,true)
	if chill:c.kit("chill",Vector2(142,43),.46)

static func _board(c: CatRig,p: PrepPose) -> void:
	match p.kind:
		"tray":
			c.box(c.center(Vector2.ZERO,310,111),Color("#879885"),22,CafePaint.INK,5,7)
			c.box(c.center(Vector2.ZERO,294,91),Color("#d9ccc4"),14,CafePaint.TAN,3)
		"rack":
			for i in range(11):
				var x:= -125+i*25
				Paint.line(c,Vector2(x,-34),Vector2(x,34),2,Color("#fff4de"),METAL)
			for i in [-1,1]:Paint.line(c,Vector2(-130,i*29),Vector2(130,i*29),4,TIN,METAL)
		"plate":c.kit("saucer",Vector2.ZERO,1.28)
		_:c.kit("board",Vector2.ZERO,.96)
	if p.job=="mint":
		# Two sprigs between the paws, then the same two go into the glass.
		var at:=p.stage.affine_inverse()*p.tip
		var touch:=p.between(.10,.44)*(1.0-p.between(.51,.82))
		for i in [-1,1]:
			Paint.piece(c,"mint",at+Vector2(i*(55-42*touch),-6),.92,i*.31)
		return
	if p.job=="trim":
		Paint.Fruit.board(c,p)
		return
	if p.kind=="rack" and not p.quiet:
		var hot:=1-p.f if p.job=="rest" else 1.0
		if hot>.02:c.steam(Vector2(-20,-69),.74*hot)
	if p.kind=="board" and p.job in ["roll","trim_butter","turn_fold","rest_fold","laminate","triangles"]:
		_dough(c,p)
		return
	c.ellipse(Vector2(0,6),105,26,Color("#7e4d2f52"))
	var prev:=c.base
	var lift:=0.0
	if p.job in ["bread","finish"] and p.dish!="choux":lift=(1-p.f)*61
	if p.job=="remove_pan":lift=45*sin(PI*p.f)
	c.set_space(prev*PrepPose.at(Vector2(0,-lift)))
	_food(c,p)
	if p.job=="chill_shell":_veil(c,p,119,38)
	c.set_space(prev)

static func _dough(c: CatRig,p: PrepPose) -> void:
	var job:=p.job
	var fold:=0
	for i in range(p.w.index):
		if c.t.jobs[i].job=="turn_fold":fold+=1
	var rolling:=p.f if job=="roll" else 1.0
	var width:=lerpf(49,123,rolling)
	var height:=lerpf(37,51,rolling)
	Food.specks(c,Vector2.ZERO,155,48,PAPER,47)
	if p.dish=="berry":
		Food.oval(c,Vector2.ZERO,width,height,Food.RAW,EDGE,3)
		return
	if job=="trim_butter":
		var slab:=Vector2(107-13*p.f,38+40*p.f)
		c.box(c.center(Vector2.ZERO,slab.x*2,slab.y),PAPER,11,EDGE,2)
		c.box(c.center(Vector2.ZERO,82+69*p.f,30+32*p.f),Color("#ffce4d"),9,ROAST,3,4)
		c.draw_line(Vector2(-31,-14),Vector2(29,-14),Color("#fff0b3"),4,true)
		return
	if job=="triangles":
		var a:=Vector2(-106-p.f*32,41)
		var b:=Vector2(106+p.f*32,41)
		Paint.poly(c,PackedVector2Array([a,Vector2(-3,-55),b]),Food.RAW,EDGE,3)
		Paint.poly(c,PackedVector2Array([a,Vector2(-108-p.f*32,-55),Vector2(-3-30*p.f,-55)]),Food.RAW,EDGE,3)
		Paint.poly(c,PackedVector2Array([b,Vector2(108+p.f*32,-55),Vector2(-3+30*p.f,-55)]),Food.RAW,EDGE,3)
		return
	if job=="rest_fold":width=45
	if job=="turn_fold":
		width-=78*p.f
	for layer in range(1+fold):
		var y:=(fold-layer)*4
		c.box(c.center(Vector2(0,y),width*2,height*2),Food.RAW,12,EDGE,2,2)
	if job=="laminate":
		c.box(c.center(Vector2(0,-36*(1-p.f)),148,69),Color("#ffc542"),9,ROAST,3)
	if job in ["laminate","turn_fold"]:
		var portion:=smoothstep(.28,.83,p.f) if job=="laminate" else p.f
		for dir in [-1,1]:
			var a:=smoothstep(.0,.64,portion) if dir<0 else smoothstep(.33,1,portion)
			var span:=(39+width*.49)*a
			if span<1:continue
			var x:=float(dir)*(width-span*.5)
			var offset:=-24*sin(a*PI)
			c.box(c.center(Vector2(x,offset),span,height*2),PAPER,10,EDGE,2,2)
	if job=="rest_fold":_veil(c,p,72,57)

static func batter_color(dish: String) -> Color:
	match dish:
		"banana":return Color("#e3b45b")
		"orange-cake":return Color("#fcb54d")
		"coconut":return Color("#fff0c4")
	return Color("#f2be66")

static func _pan(c: CatRig,p: PrepPose,fill: float,baked: float) -> void:
	var offset:=Vector2.ZERO
	if p.job=="remove_pan":offset=Vector2(130*p.f,42*sin(p.f*PI))
	var old:=c.base
	c.set_space(old*PrepPose.at(offset))
	c.box(c.center(Vector2(0,-9),229,75),TIN,19,METAL,4,6)
	c.box(c.center(Vector2(0,-28),246,60),Color("#bdc5c5"),17,METAL,4)
	c.box(c.center(Vector2(0,-28),220,49),METAL,14,CafePaint.INK,3)
	var liner:=(1-p.f)*61 if p.job=="line_pan" else 0.0
	Paint.poly(c,PackedVector2Array([Vector2(-107,-53-liner),Vector2(-93,-8-liner),Vector2(90,-8-liner),Vector2(107,-53-liner),Vector2(85,-64-liner),Vector2(0,-56-liner),Vector2(-80,-63-liner)]),PAPER,Color("#ba9a6f"),2)
	if fill>.001:
		var tint:=batter_color(p.dish)
		var pt:=Vector2(0,-23-9*fill)
		c.ellipse(pt,98*sqrt(fill),19*sqrt(fill),tint)
		var grade:=_progress(c,p,"smooth")
		if grade<1:
			for j in range(9):
				var x:=68*cos(j*4.81)*sqrt(fill)
				c.ellipse(pt+Vector2(x,-10*sin(j*3.4)),23*sqrt(fill)*(1-grade),10*sqrt(fill),tint.lightened(.14))
		if p.job=="knock_air":
			for i in range(9):
				var v:=1-smoothstep(i*.07,.3+i*.07,p.f)
				if v>.01:c.ellipse(pt+Vector2(sin(i*2.4)*77,cos(i*4.3)*13),5*v,3*v,Food.LIGHT,1)
	c.set_space(old)
	if baked>.001:
		Food.loaf(c,p.dish,baked,0)
		if p.job!="remove_pan":
			c.box(c.center(Vector2(0,3),214,39),TIN,10,METAL,4)
			c.draw_line(Vector2(-102,-13),Vector2(102,-13),Color("#c8d6ce"),5,true)

static func _food(c: CatRig,p: PrepPose) -> void:
	var hot:=p.kind=="oven"
	var heat:=p.f if p.job=="bake" else float(p.kind in ["rack","plate","board"])
	var id:=p.dish
	var job:=p.job
	var plated:=p.kind=="plate"
	var cooked:=plated or p.kind=="rack" or heat>0
	var baked:=1.0 if not hot and cooked else heat
	var topping:=p.received if job in ["cream","fill"] else float(_before(c,p,"cream") or _before(c,p,"fill"))
	match id:
		"toast":
			Food.toast(c,heat,_progress(c,p,"score"),_progress(c,p,"butter"),p.received if job=="honey" else float(job=="pat"),job=="pat" and p.u>=.69)
		"choco-cookie":
			Food.cookies(c,p.f if job=="shape" else 1.0,heat)
		"croissant":
			Food.crescent(c,_progress(c,p,"fold"),_progress(c,p,"proof"),_progress(c,p,"wash"),heat)
		"berry":
			if not plated and job!="remove_pan":
				Food.oval(c,Vector2(0,2),101,29,TIN,METAL,5)
				Food.oval(c,Vector2(0,-17),112,31,Color("#677876"),METAL,3)
			if job=="tart" and p.f<.58:
				Food.oval(c,Vector2(0,-83+99*p.f),109,41,Food.RAW)
				return
			Food.shell(c,baked,_progress(c,p,"trim_shell"),_progress(c,p,"fork"),topping)
			if p.w.arranging:
				for j in range(p.load_count):
					_berry(c,Motion.ON_TART[j],Motion.LEAN[j])
		"choux":
			Food.puff(c,p.received if job=="pipe" else 1.0,heat,job,p.f,topping,_progress(c,p,"vent")>.6)
		_:
			if p.kind=="tray" or hot or p.kind=="rack" or job=="remove_pan":
				var volume:=p.received if job=="pan" else float(job!="line_pan")
				_pan(c,p,volume,baked)
			else:
				var cut:=p.f if job in ["cut","layers"] else 1.0
				var upper:=_progress(c,p,"sandwich")
				if job=="sandwich":topping=0
				if job=="season":topping=1
				var flakes:=p.filled if job=="season" else 0.0
				Food.loaf(c,id,heat,cut,upper,topping,flakes)
				if job=="cut" and p.f>.01:
					c.draw_line(Vector2(20,-84),Vector2(20,-84+101*p.f),EDGE,3,true)
				if id=="orange-cake":
					var glazed:=_progress(c,p,"glaze_orange")
					if glazed>.01:
						for i in range(8):
							var pos:=Motion.icing_mark(i)
							var v:=clampf(glazed*8-i,0,1)
							if v>.001:Paint.line(c,pos,pos+Vector2(3,10+16*absf(sin(i*4.2)))*v,6,Food.LIGHT,Color("#fff0b6"))
				if job=="garnish" and p.u>=.69:
					Paint.piece(c,p.ingredient,Vector2(0,-76),.92,-.44)

static func _berry(c: CatRig,at: Vector2,angle: float,carried:=false) -> void:
	if not carried:c.ellipse(at+Vector2(0,24),22,5,Color("#79361566"))
	var prev:=c.base
	c.set_space(prev*PrepPose.at(at,1,angle))
	c.picture("whole-berry",c.center(Vector2.ZERO,55,58))
	c.set_space(prev)

static func tongs(c: CatRig,p: PrepPose) -> void:
	c.kit("saucer",p.hopper,.62)
	var carrying:=p.in_tongs()
	for j in range(p.w.capacity()-1,p.load_count+int(carrying)-1,-1):
		_berry(c,Motion.fresh(j),Motion.LEAN[j])
	var span:=34-10*p.contact
	var collar:=p.tool*Vector2(0,-81)
	var metal:=Color("#c1d3cf")
	for side in [-1,1]:
		var end:=p.tool*Vector2(span*side,0)
		Paint.line(c,collar,end,6,metal,METAL)
	if carrying:_berry(c,p.tip,Motion.LEAN[p.load_count],true)
	for side in [-1,1]:
		var near:=p.tool*Vector2(span*side,-5)
		var far:=p.tool*Vector2((span-2)*side,7)
		Paint.line(c,near,far,7,metal,METAL)
		c.draw_line(near,far,PAPER,2,true)
	Paint.line(c,collar,p.tool*Vector2(0,-122),14,CafePaint.TEAL)
	c.draw_circle(collar,4,CafePaint.GOLD,true,-1,true)

static func _oven(c: CatRig,p: PrepPose) -> void:
	var loading:=p.job=="oven_in"
	var unloading:=p.job=="bake" and p.action=="heat"
	var door:=0.0
	if loading:door=1.0-p.between(.74,.98)
	if unloading:door=p.between(.02,.33)
	if p.job=="preheat":door=p.between(.83,1.0)
	c.kit("oven-2" if door>.68 else ("oven-1" if door>.24 else "oven-0"),Vector2.ZERO)
	var heat:=p.f if p.job=="preheat" else 1.0
	c.ellipse(Vector2(0,73),13,13,Color("#8d3119").lerp(Color("#ffcd4f"),heat))
	c.ellipse(Vector2(-3,70),5,4,Color("#fff8d5"))
	var knob:=Vector2(62,70)
	c.draw_line(knob,knob+Vector2.UP.rotated(heat*1.72-1)*17,CafePaint.INK,5,true)
	if p.job=="preheat":return
	var spot:=p.stage.affine_inverse()*p.tip
	var old:=c.base
	var pulled:=clampf(spot.x/125,0,1)
	var inside:=pulled<.15
	var scale_by:=lerpf(.70,.95,pulled)
	if inside and p.w.heating:
		c.ellipse(Vector2(0,-46),87,41,Color("#ff9b2c",.15 if p.quiet else .17+.04*sin(p.clock*5)))
	var tool_in_hand:=loading and p.u<.79 or unloading and p.u>.18
	if tool_in_hand:
		var slide:=p.between(.65,.79) if loading else 1-p.between(.18,.33)
		var handle:=spot+Vector2(67+91*slide,1)
		c.kit("peel",handle,.87,0,Color(1,1,1,1-slide),true)
	c.set_space(old*PrepPose.at(spot,scale_by))
	c.box(c.center(Vector2(0,0),235,21),TIN,9,METAL,4)
	_food(c,p)
	c.set_space(old)
	if door<.34:
		# Reflection is on the glass door. No paddle or mitten stays inside.
		c.box(Rect2(-87,-75,174,90),Color("#52241335"),10)
		c.draw_line(Vector2(-66,-4),Vector2(-26,-68),Color("#fff7d630"),10,true)
		c.draw_line(Vector2(-50,-4),Vector2(-10,-68),Color("#fff7d630"),3,true)
		if p.w.ms>p.w.high:
			c.box(Rect2(-87,-75,174,90),Color("#301207b3"),10)
			if not p.quiet:c.steam(Vector2(-20,-128),.87)
