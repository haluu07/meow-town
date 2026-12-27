class_name DrinkGlass
extends RefCounted
## Normalize the occupied volume, then draw the liquid from the bottom up.
## New cubes enter only after crossing the lip. Ice floats, boba sinks,
## blender pieces break up, and the contents of the shaker transfer once.
const Paint=preload("res://scripts/prep_paint.gd")
const PastryShapes=preload("res://scripts/pastry_shapes.gd")
const ICE_X:=[.39,-.42,.0,.37,-.36,.04,.39,-.42]
const ICE_Y:=[0,3,14,28,31,42,56,59]
const LEVELS:={"cup":.85,"mug":.83,"shaker":PrepPose.SHAKER_LEVEL,"blender":PrepPose.BLENDER_LEVEL}
const DISPLACEMENT:={"ice":36.0,"pearls":18.0,"yogurt":42.0,"chocolate":12.0,"paste":14.0}
var cached_jobs: Array=[]
var heights:=PackedFloat32Array()
var level:=0.0
var cream:=0.0
var salted:=0.0
var blended_layers:=0
var syrup:=0.0
var blend:=0.0
var foam:=0.0
var mixed:=0.0
var mash:=0.0
var soda:=0.0
var shaker_ice:=0
var ice_stack:=0.0
var shaker_fruit:=""
var pulp:=""
var topping_count:=0
var top_color:=Color.TRANSPARENT
var layers: Array[Vector3]=[]
var colors:=PackedColorArray()
var bits: Array[Dictionary]=[]
var mug_color:=Color.TRANSPARENT
var mug_heat:=0.0
var mug_milk:=0.0
var cocoa:=0.0
var agitated:=0.0
var dry_space:=0.0
var wet:=false
var top_pour:=0.0
var seam:=0.0
var pour_color:=Color.TRANSPARENT

## Leave room for the last ingredient even with extra milk or ice. Compute
## once per recipe. Measuring cups always use their own fixed graduations.
func plan(jobs: Array) -> void:
	if is_same(cached_jobs,jobs):return
	cached_jobs=jobs
	heights.resize(jobs.size())
	heights.fill(0.0)
	var totals: Dictionary={}
	for i in range(jobs.size()):
		var step: Dictionary=jobs[i]
		var container: String=step.vessel
		var job: String=step.job
		if container not in LEVELS:continue
		var amount:=0.0
		if job in Paint.LIQUIDS and job!="cream":
			amount=float(step.goal)*float(step.get("unit",1))
			if step.method=="press":amount=67 if job=="juice" else 17
		elif job in Paint.BITS and job not in PrepPose.TOPPINGS:
			amount=float(step.goal)*float(DISPLACEMENT.get(job,42))
			if step.get("bin")=="mint":amount=3
		if amount<=0:continue
		totals[container]=float(totals.get(container,0))+amount
		heights[i]=amount
	var used: Dictionary={}
	for i in range(jobs.size()):
		if heights[i]==0:continue
		var container: String=jobs[i].vessel
		var prior:=float(used.get(container,0.0))
		var filled:=prior+heights[i]*PourProfile.volume_at(LEVELS[container])/float(totals[container])
		heights[i]=PourProfile.height_at(filled)-PourProfile.height_at(prior)
		used[container]=filled

func _add(amount: float, color: Color) -> void:
	if amount<=.0001 or level>=.89:return
	var end:=minf(.89,level+amount)
	layers.append(Vector3(level,end,colors.size()))
	colors.append(color)
	level=end
	top_color=color

# Cubes, tapioca and fresh chunks occupy space but do not create a layer
# of blue water. The first pour fills the gaps and lifts floating pieces.
func _liquid(amount: float,color: Color,progress: float) -> void:
	if progress<=0.0:return
	var displaced:=dry_space*smoothstep(0.0,.72,progress)
	_add(amount*progress+displaced,color)
	dry_space-=displaced
	wet=true

func resolve(t: CounterTicket,p: PrepPose) -> void:
	level=0
	cream=0
	salted=0
	blended_layers=0
	syrup=0
	mixed=0
	blend=0
	mash=0
	foam=0
	soda=0
	shaker_ice=0
	ice_stack=0.0
	shaker_fruit=""
	pulp=""
	topping_count=0
	colors.clear()
	layers.clear()
	bits.clear()
	top_color=Color.TRANSPARENT
	mug_color=Color.TRANSPARENT
	mug_heat=0.0
	mug_milk=0.0
	cocoa=0.0
	agitated=0.0
	dry_space=0.0
	wet=false
	top_pour=0.0
	seam=0.0
	pour_color=Color.TRANSPARENT
	if p.measuring:
		if p.manual_liquid:
			_add(p.f*PrepPose.MEASURE_LEVEL,Paint.color(p.w.step,t.recipe))
		else:
			var per:=PrepPose.pieces(p.ingredient,p.job)
			var units:=p.count*per
			if p.action=="scoop":
				units+=p.landed(per,false)-per
			if p.action=="remove":units=p.load_count*per
			_bit(p.ingredient,units,"measure")
			level=minf(.81,units*.19/per)
		return
	plan(t.jobs)
	for i in range(p.w.index+1):
		var a: Dictionary=t.jobs[i]
		var job: String=a.job
		var id: String=a.get("bin","")
		if a.vessel!=p.kind:
			if a.vessel=="shaker":
				if job=="ice":shaker_ice=int(a.goal)*PrepPose.pieces(id,job)
				if job=="fruit":shaker_fruit=id
				if job=="mash":
					pulp=shaker_fruit
					shaker_fruit=""
			continue
		var current:=i==p.w.index
		var f:=p.f if current else 1.0
		if current and (p.tipping or p.w.method=="pour" or p.job in PrepPose.PRESS_JOBS):
			f=p.received
		if job in Paint.LIQUIDS:
			if p.kind=="cup" and job in ["matcha","coffee"] and level>.04:
				top_pour=f
				seam=level
				pour_color=Paint.color(a,t.recipe)
			if p.kind=="mug" and f>0.0:_mug_ingredient(a,t.recipe,f)
			if job=="sparkle":soda=f
			if job=="cream":
				cream=f
				continue
			if job=="saltfoam":
				salted=f
				_add(heights[i]*f,Color("#fff4dc"))
				continue
			if job in ["serve","decant"]:
				_liquid(heights[i],Color(t.recipe.color),f)
				foam=f
				var n:=transferred(shaker_ice,p.received) if current else shaker_ice
				ice_stack=entering(shaker_ice,p.received,false) if current else float(shaker_ice)
				if n>0:_bit("ice",n,"ice")
				if shaker_fruit!="":
					var fall:=2 if not current else transferred(2,p.received,.52)
					if fall>0:_bit(shaker_fruit,fall,"fruit")
			else:
				_liquid(heights[i],Paint.color(a,t.recipe),f)
		elif job in Paint.BITS:
			var per:=PrepPose.pieces(id,job)
			var n:=int(a.goal)*per
			if current:
				if p.tipping:n=p.landed(p.count*per,true)
				elif p.prop=="pinch":n=1 if p.u>=.69 else 0
				elif p.w.method=="scoop":
					n=p.count*per
					if p.action=="scoop":n+=p.landed(per,false)-per
				else:n=p.landed(per,false)
			var displaced:=float(n)
			if job=="chocolate":
				# Cocoa falls as a shower of small grains, not two fruit slices.
				var deposited:=float(a.goal)
				if current:
					deposited=float(p.count)
					if p.action=="scoop":deposited-=1.0-p.powder_landed()
				cocoa=clampf(deposited/float(a.goal),0.0,1.0)
				displaced=cocoa*per*float(a.goal)
				if p.kind=="mug" and cocoa>0.0:mug_color=Paint.tint("cocoa")
			if current and p.tipping and job in ["ice","pearls"]:
				displaced=entering(p.count*per,p.u,true)
			if job=="ice":ice_stack=displaced
			# Ground cocoa has no individual chocolate chunks. Its visible
			# mass is computed above from grains which have actually landed.
			if n>0 and job!="chocolate":_bit(id,n,job)
			if displaced>0 and job not in PrepPose.TOPPINGS:
				var displacement:=heights[i]*displaced/(per*float(a.goal))
				if not wet and job in ["ice","fruit","pearls"]:
					dry_space+=displacement
					continue
				var col:=top_color
				if col.a==0 or job in ["yogurt","paste"]:col=Paint.tint(id)
				if job=="yogurt":wet=true
				_add(displacement,col)
		elif job=="blend":blend=f
		elif job in ["mash","straw"]:
			mash=f
			# Only fruit that was in the vessel under the muddler is crushed.
			# A mint leaf added afterwards stays intact.
			for b: Dictionary in bits:
				if b.job=="fruit":
					b.crushed=f
					pulp=b.id
			if dry_space>0 and pulp!="" and f>0:
				_add(dry_space*f,Paint.tint(pulp))
				dry_space*=1.0-f
		elif job=="stir":
			top_pour*=1.0-f
			_stir(f)
		elif job in ["shake","lift"]:
			mixed=f
			blended_layers=layers.size()
		elif job=="drizzle":syrup=f

# Resolve the contents in recipe order. A flavouring is a cold, shallow
# pool until a hot stream reaches it. The ticket photo is never a fill.
func _mug_ingredient(step: Dictionary,recipe: Dictionary,f: float) -> void:
	var col:=Paint.color(step,recipe)
	match step.job:
		"honey_mix","vanilla":mug_color=col
		"matcha","coffee":
			mug_heat=f
			if mug_color.a==0:mug_color=col
			else:mug_color=mug_color.lerp(col,smoothstep(0,.66,f))
		"milk","oats":
			mug_milk=f
			mug_color=mug_color.lerp(col,.39*f)

# Stir only what is already in the vessel. In particular rose milk is
# still pink when the matcha is on the side. Ice added later inherits
# this colour and the freshly poured top layer stays separate.
func _stir(progress: float) -> void:
	if layers.is_empty():return
	agitated=progress
	var tint:=colors[0]
	var weight:=0.0
	for band: Vector3 in layers:
		var portion:=PourProfile.volume_at(band.y)-PourProfile.volume_at(band.x)
		# A small serving of concentrated syrup colours a larger milk base.
		if band.z==0 and mug_heat==0:portion*=2.4
		weight+=portion
		tint=tint.lerp(colors[int(band.z)],portion/weight)
	for i in range(colors.size()):
		colors[i]=colors[i].lerp(tint,progress)
	top_color=colors[colors.size()-1]
	if mug_color.a>0:mug_color=mug_color.lerp(tint,.3*progress)

func _bit(id: String,n: int,job: String) -> void:
	if n<=0:return
	bits.append({"id":id,"n":n,"job":job,"slot":topping_count,"crushed":0.0})
	if job in PrepPose.TOPPINGS:topping_count+=1

static func arrival(i: int,n: int,first: float=.22) -> float:
	return lerpf(first,.93,(i+1.0)/n)

static func transferred(n: int, progress: float, first: float=.22) -> int:
	for i in range(n):
		if progress<arrival(i,n,first):return i
	return n

## The meniscus starts moving as the lower edge of each cube hits it.
## The piece switches from the falling layer to the glass only once.
static func entering(n: int,progress: float,dry: bool) -> float:
	var occupied:=0.0
	for i in range(n):
		var at:=PrepPose.drop_window(i,n,true).y if dry else arrival(i,n)
		occupied+=smoothstep(at-(.064 if dry else .042),at,progress)
	return occupied

static func piece_position(p: PrepPose,id: String,j: int,top: float,total: float=1.0) -> Vector2:
	if p.measuring or id=="pearls":return PrepPose.measure_slot(id,j)
	if id=="mint":
		return Vector2(-22+45*(j%2),clampf(top-2+(j%2)*6,-p.depth+11,-12))
	if id=="ice":
		var x: float=p.radius*ICE_X[j%ICE_X.size()]
		# As liquid rises, lift the whole group. Clamping each piece to the
		# bottom separately used to stack two cubes on the same pixel.
		var last:=clampf(total-1.0,0.0,ICE_Y.size()-1.0)
		var tail:=lerpf(ICE_Y[floori(last)],ICE_Y[ceili(last)],fposmod(last,1.0))
		var head:=clampf(top+10,-p.depth+17,-14.0-tail)
		return Vector2(x,head+float(ICE_Y[j%ICE_Y.size()]))
	return Vector2(-21+47*(j%2),-16-j*12)

func waterline(p: PrepPose) -> float:
	if salted>.0 and not layers.is_empty():return -p.depth*layers.back().x
	return -p.depth*level

func landing(p: PrepPose,id: String,j: int) -> Vector2:
	return piece_position(p,id,j,waterline(p),maxf(j+1.0,ice_stack))

static func piece_scale(id: String) -> float:
	return .57 if id=="ice" else (.54 if id=="pearls" else .72)

static func _band(c: CatRig,r: float,h: float,low: float,high: float,col: Color,slope: float=0.0) -> void:
	if (high-low)*h<.01:return
	var rx:=r*lerpf(.716,.96,low)
	var rx2:=r*lerpf(.716,.96,high)
	var y:=-h*low
	var y2:=-h*high
	if absf(slope)>.0001:
		# Adjacent bands share both endpoints. The surface climbs the
		# tapered wall as the shaker reverses, leaving headroom for ice.
		var a:=low*slope
		var b:=high*slope
		var taper:=r*.244/h
		var edge:=PackedVector2Array([Vector2(-rx+taper*a,y+a),Vector2(rx+taper*a,y-a),Vector2(rx2+taper*b,y2-b),Vector2(-rx2+taper*b,y2+b)])
		Paint.poly(c,edge,col)
		if low<.001:c.ellipse(Vector2(0,y),rx,10,col)
		var prev:=c.base
		c.set_space(prev*Transform2D(Vector2(1,-b/rx2),Vector2.DOWN,Vector2(taper*b,y2)))
		c.ellipse(Vector2.ZERO,rx2,9,col.lightened(.14))
		c.set_space(prev)
		c.draw_line(edge[0].lerp(edge[1],.09),edge[3].lerp(edge[2],.09),col.darkened(.17),6,true)
		return
	Paint.poly(c,PackedVector2Array([Vector2(-rx,y),Vector2(rx,y),Vector2(rx2,y2),Vector2(-rx2,y2)]),col)
	if low<.001:c.ellipse(Vector2(0,y),rx,10,col)
	c.ellipse(Vector2(0,y2),rx2,10,col.lightened(.14))
	c.draw_line(Vector2(-rx*.82,y),Vector2(-rx2*.82,y2),col.darkened(.17),6,true)

static func _outline(c: CatRig,r: float,h: float) -> void:
	var border:=PackedVector2Array([Vector2(-r,-h),Vector2(-r*.76,0),Vector2(r*.76,0),Vector2(r,-h)])
	c.draw_colored_polygon(border,Color("#bbeade99"))
	c.ellipse(Vector2.ZERO,r*.76,12,Color("#a1d2c6"))
	c.ellipse(Vector2.ZERO,r*.76,12,CafePaint.COCOA,5)
	c.ellipse(Vector2(0,-h),r,15,Color("#fff2cfbc"))
	c.draw_polyline(border,CafePaint.COCOA,5,true)

static func _rim(c: CatRig,r: float,h: float,marks: int=0) -> void:
	# Keep the near side of the base in front of opaque milk and puree.
	var foot:=PackedVector2Array()
	for i in range(21):
		var a:=PI*i/20.0
		foot.append(Vector2(.76*r*cos(a),12*sin(a)))
	c.draw_polyline(foot,CafePaint.COCOA,4.6,true)
	c.draw_polyline(foot.slice(3,15),Color("#fff8df9e"),1.35,true)
	for dir in [-1,1]:
		var a:=Vector2(dir*r*.84,-h+18)
		c.draw_line(a,a+Vector2(-dir*11,h*.63),Color("#fffeeba8"),6.8,true)
	c.ellipse(Vector2(0,-h),r,14,Color("#fffce94f"))
	c.ellipse(Vector2(0,-h),r,14,CafePaint.COCOA,5)
	c.ellipse(Vector2(0,-h),r-4,11,Color("#fff5d1b0"),2)
	for i in range(marks):
		var f:=(i+1.0)/marks*.87
		var x:=r*lerpf(.68,.9,f)
		c.draw_line(Vector2(x-15 if i%2==0 else x-9,-h*f),Vector2(x,-h*f),Color("#5b3629be"),2.7,true)

static func _handle(c: CatRig,r: float,h: float) -> void:
	var handle:=c.center(Vector2(r,h*-.51),r*.69,h*.66)
	c.box(handle,Color.TRANSPARENT,21,CafePaint.COCOA,14)
	c.box(handle,Color.TRANSPARENT,21,Color("#dcf4de"),8)

func paint(c: CatRig,p: PrepPose) -> void:
	if p.backwards:return
	if p.kind=="mug":
		_mug(c,p)
		return
	var prev:=c.base
	c.set_space(prev*p.stage)
	var r:=p.radius
	var h:=p.depth
	var blender:=p.kind=="blender"
	var shaker:=p.kind=="shaker"
	var mark:=0
	if blender:
		c.box(c.center(Vector2(0,31),208,78),CafePaint.TEAL,22,CafePaint.INK,5,7)
		c.box(c.center(Vector2(0,24),199,55),CafePaint.MINT,19)
		c.draw_circle(Vector2(27,34),21,CafePaint.INK,true,-1,true)
		c.draw_circle(Vector2(27,34),17,CafePaint.GOLD if p.blade>0 else CafePaint.CREAM,true,-1,true)
		c.paw(Vector2(27,34),11,CafePaint.TEAL)
		for i in range(3):
			c.draw_circle(Vector2(-64+i*15,35),4.6,CafePaint.SUN if blend>(i+.05)/3 else Color("#154c3d"),true,-1,true)
		_handle(c,r,h)
		mark=4
	if p.measuring:
		mark=p.w.capacity() if p.manual_liquid else 0
		_handle(c,r,h)
	_outline(c,r,h)
	var final:=Color(c.t.recipe.color)
	var melt:=maxf(blend,smoothstep(0,1,mixed) if shaker else mixed*.84)
	var whirl:=absf(p.slosh) if shaker else p.blade
	var vol:=maxf(level,blend*PrepPose.BLENDER_LEVEL)
	for layer: Vector3 in layers:
		if shaker and melt>=.998:break
		var col:=colors[int(layer.z)].lerp(final,melt if layer.z<blended_layers else blend)
		_band(c,r,h,layer.x,layer.y,col,27*p.slosh)
	if shaker and melt>=.998:_band(c,r,h,0,vol,final,27*p.slosh)
	if blend>0.0:
		_band(c,r,h,0,vol,Color(final,blend))
	if mash>0.0 and pulp!="":
		_band(c,r,h,0,minf(level,.15),Color(Paint.tint(pulp),mash*(1.0-mixed*.78)))
	var top:=-h*vol
	if blender and cocoa>0 and blend<.78:_floating_cocoa(c,top,r)
	if shaker and mixed>.08:
		var head:=smoothstep(.08,.94,mixed)
		for j in range(23):
			var x:=(j-11)*r*.075
			var y:=top-p.slosh*x/r*23+3.1*sin(j*2.49)
			c.ellipse(Vector2(x,y),head*(3+j%4),head*(2+j%3),Color("#fff6d9",.7*head))
	if pulp!="" and vol>.01:
		var density:=mash if mash>0 else foam
		var reach:=lerpf(minf(vol,.14),vol,maxf(mixed,foam))
		var tint:=Color(Paint.tint(pulp).darkened(.27),.73*density)
		for i in range(14):
			var speck:=Vector2(sin(i*5.73)*r*.61,-h*reach*(.13+.75*fposmod(i*.37,1.0)))
			c.ellipse(speck,2.7+i%3,1.6+i%2,tint)
	var turn:=p.turn*2
	if blender and not p.quiet:
		var ms:=p.w.ms if p.action!="release" else p.w.target
		if p.job=="blend":turn=ms*.019+minf(1,p.release)*4.3
	if blender:
		var blade_tip:=Vector2(44*cos(turn),6*sin(turn))
		Paint.line(c,Vector2(0,-7)-blade_tip,Vector2(0,-7)+blade_tip,5,Color("#ede9d7"))
	if top_pour>.001:_layered_pour(c,p,top)
	if vol>.01 and (blend>0 or mixed>0 or foam>0 or soda>0 or agitated>0 and p.job=="stir") and salted==0:
		var amt:=smoothstep(.0,.24,maxf(maxf(foam,soda),maxf(agitated,maxf(blend,mixed))))
		for i in range(11):
			var a:=i*3.57+turn
			var y:=sin(a)*9 if soda==0 else fposmod(i*17-p.clock*51,maxf(1,-top))
			var x:=cos(a*.36)*r*.59
			y-=p.slosh*x/r*23
			c.ellipse(Vector2(x,top+y),(2+i%3)*amt,2*amt,Color("#fff7dead"))
		if blender and whirl>0:
			c.ellipse(Vector2(0,top),r*.63,10,Color("#fff6e08f"),3)
			c.ellipse(Vector2(0,top+3),r*.34,6,Color("#733d284a"))
			for i in range(3):
				var a:=turn*.44+i*TAU/3.0
				c.ellipse(Vector2(cos(a)*r*.45,top+sin(a)*7),6,2.7,Color("#fff6e8bd"))
		elif shaker and whirl>.01:
			for i in range(8):
				var v:=fposmod(.17*i+p.f*3.0,1.0)
				var x:=sin(i*2.7)*r*.57
				var y:=lerpf(-15,top-p.slosh*x/r*23,v)
				c.ellipse(Vector2(x,y),2.8,2.4,Color("#fff9e1",.6*minf(whirl,1)))
	# Ice floats on the coffee or tea, underneath any layer of salted cream.
	for b: Dictionary in bits:
		if b.job not in PrepPose.TOPPINGS:_particles(c,p,b,r,h,turn)
	if salted>.001:
		var center:=Vector2(0,top)
		var span:=r*lerpf(.716,.96,vol)
		c.ellipse(center,span,10,Color("#fff9df",salted))
		for i in range(12):
			var spot:=center+Vector2(cos(i*2.4)*span*.76,sin(i*4.41)*6)
			c.ellipse(spot,1.4+i%3,1.25,Color("#d6ab78",salted*.64))
	if syrup>0 and cream<=.1:_caramel(c,p,top)
	_rim(c,r,h,mark)
	if shaker:
		c.box(c.center(Vector2(0,-h+3),r*2+9,16),Color("#d9dfcf"),7,CafePaint.INK,3)
		c.box(c.center(Vector2(0,0),r*1.58,13),Color("#ddd5be"),5,CafePaint.INK,3)
	if cream>0:
		c.kit("whipped",Vector2(0,top),cream*.89)
		if syrup>0:_caramel(c,p,top)
	for b: Dictionary in bits:
		if b.job in PrepPose.TOPPINGS:
			Paint.piece(c,b.id,p.topping(b.slot,b.job),1.01,-.44)
	if p.lid!=Vector2.ZERO:
		c.box(c.center(p.lid,2*r+10,34),CafePaint.TEAL if blender else Color("#d5d6c8"),16,CafePaint.INK,5,3)
		c.box(c.center(p.lid-Vector2(0,22),66,26),CafePaint.GOLD,10,CafePaint.INK,4)
	c.set_space(prev)
	p.surface=p.stage*Vector2(0,clampf(top,-h+10,-6))
	if p.job=="drizzle" or p.job=="cream" and not p.measuring:return
	p.target=p.surface
	if p.job=="sparkle":p.target.x+=38
	if p.job=="saltfoam":p.target.x=clampf(p.tip.x-3,p.rim.x-r*.52,p.rim.x+r*.52)

# Powder rests on the milk. Displacement from ice lifts the surface but
# cannot tint the whole blender. The vortex draws the grains in gradually.
func _floating_cocoa(c: CatRig,top: float,r: float) -> void:
	var amount:=cocoa*(1.0-smoothstep(.02,.78,blend))
	if amount<.001:return
	var col:=Paint.tint("cocoa")
	var size:=sqrt(amount)
	var mid:=Vector2(0,top-2*size)
	var width:=r*.55*size
	c.ellipse(mid,width,9*size,Color(col.darkened(.25),size))
	c.ellipse(mid-Vector2(4,3)*size,width*.83,7*size,Color(col,size))
	for i in range(ceili(37*amount)):
		var angle:=i*2.4+blend*8
		var pt:=mid+Vector2(width*1.29*cos(angle),11*size*sin(angle))
		pt.y-=blend*(.55+.42*sin(i*.58))*top
		pt.y=clampf(pt.y,top-11,-2)
		c.ellipse(pt,2.5+i%3,1.8,Color(col.lightened(.13*(i%3)),size))

# A denser ribbon curls into the layer below. Anchor it to the boundary
# that existed when pouring began, never to the eventual finished drink.
func _layered_pour(c: CatRig,p: PrepPose,top: float) -> void:
	var line:=-p.depth*seam
	var span:=p.radius*lerpf(.70,.91,seam)
	var fade:=smoothstep(.0,.27,top_pour)
	var deep:=minf(30.0,-line*.58)
	for i in range(10):
		var x:=(i/9.0-.5)*1.66
		var start:=Vector2(x*span,line+7.2*sqrt(1.0-x*x))
		var reach:=deep*smoothstep(i*.038,.46+i*.049,top_pour)*(.64+.33*sin(i*1.82))
		var trail:=PackedVector2Array([start-Vector2(0,4)])
		for j in range(1,7):
			var v:=j/6.0
			trail.append(start+Vector2(sin(i*1.6+4*v+top_pour*2)*reach*.18,reach*v))
		c.draw_polyline(trail,Color(pour_color,.27*fade),6.0+(i%3)*2.0,true)
		c.draw_polyline(trail.slice(0,4),Color(pour_color,.28*fade),4.0,true)
	for i in range(26):
		var a:=2.4*i
		var spot:=Vector2(0,top)+Vector2(cos(a)*span*.91,sin(a)*8)*sqrt((i+.4)/26.0)
		c.ellipse(spot,(1.7+i%3)*fade,1.6*fade,Color(pour_color.lightened(.54),.8))

func _caramel(c: CatRig,p: PrepPose,top: float) -> void:
	for j in range(3):
		var f:=clampf(syrup*3-j,0,1)
		if f<=0:break
		var points:=PackedVector2Array()
		for k in range(9):points.append(PrepPose.stripe_point(top,p.depth,cream>.1,j,k*f/8.0))
		c.draw_polyline(points,Color("#9b501d"),6,true)
		c.draw_polyline(points,Color("#e28a32"),3.5,true)
		c.ellipse(points[-1],3,4,Color("#c77627"))

func _particles(c: CatRig,p: PrepPose,b: Dictionary,r: float,h: float,turn: float) -> void:
	if blend>.98:return
	var id: String=b.id
	var amount:=int(b.n)
	if id in ["yogurt","sesame"]:return
	var scale:=piece_scale(id)*(1.0-blend*.88)
	if b.job=="fruit":scale*=1.0-b.crushed
	if scale<.01:return
	for j in range(amount):
		var pos:=landing(p,id,j)
		if p.blade>0:
			pos+=Vector2(sin(j*1.54+turn)*r*.3,cos(j+turn)*h*.27)
		if p.job=="shake":
			pos.x+=p.slosh*(11+5*sin(j*1.3))
			pos.y-=p.slosh*pos.x/r*24.0
			pos.y+=absf(p.slosh)*h*(.14*sin(j*1.4)-(.23 if id!="ice" else 0.0))
		if not p.measuring:pos.x=clampf(pos.x,-r*.54,r*.54)
		if not p.measuring and id!="pearls":pos.y=clampf(pos.y,-h+17,-12)
		Paint.piece(c,id,pos,scale,sin(j*2.56)+turn*p.blade*.25+p.slosh*.83)

func _mug(c: CatRig,p: PrepPose) -> void:
	Paint.sprite(c,"mug-0",p.stage)
	var prev:=c.base
	c.set_space(prev*p.stage)
	var a:=Vector2(0,-72)
	var milk:=mug_milk
	var k:=sqrt(minf(1.0,level*2.4))
	a.y+=(1-k)*8
	if level>0 and (cocoa==0 or mug_heat>.001):
		var rx:=50*k
		c.ellipse(a,rx,17*k,mug_color.lightened(.28))
		c.ellipse(a,rx*.92,14*k,mug_color)
		if mug_heat==0.0:
			c.ellipse(a+Vector2(-11,-3)*k,21*k,3.6*k,mug_color.lightened(.54))
		for i in range(floori(14*smoothstep(.08,.85,mug_heat))):
			var angle:=i*2.43+p.clock*.31
			var xy:=Vector2(cos(angle)*rx*.85,sin(angle)*14*k*.86)
			c.ellipse(a+xy,1.9,1.2,Color("#ffe6a990"))
		if milk>.01:
			var inner:=a+Vector2(5-sin(milk*PI)*10,1)
			c.ellipse(inner,38*milk,11*milk,Color("#ffe9b9"))
			c.ellipse(inner,34*milk,9*milk,Color("#fff7df"))
			c.ellipse(inner+Vector2(6,1),19*milk,5*milk,mug_color)
		if cream>0.0:c.kit("whipped",a,.72*cream)
		if mug_heat>.08 and p.job!="cream" and not p.quiet:c.steam(a+Vector2(-25,-9),.68*sqrt(mug_heat))
	var dry:=cocoa*(1.0-smoothstep(.0,.86,mug_heat))
	if dry>.001:
		var mound:=sqrt(dry)
		var brown:=Paint.tint("cocoa")
		c.ellipse(a,26*mound,7*mound,brown.darkened(.25))
		c.ellipse(a-Vector2(2,2)*mound,23*mound,6*mound,brown)
		PastryShapes.specks(c,a,25*mound,6*mound,brown.lightened(.23),ceili(dry*19))
	elif cocoa>0 and agitated<1.0:
		PastryShapes.specks(c,a,39*k,12*k,Paint.tint("cocoa").darkened(.44),ceili((1-agitated)*14))
	c.set_space(prev)
	p.surface=p.stage*a
	if p.job!="cream":p.target=p.surface

## Spare measure used by the minus button. Its contents stay apart from
## unused stock. This animation never adds volume to the drink.
static func return_measure(c: CatRig,p: PrepPose,fluid: Color) -> void:
	var prev:=c.base
	c.set_space(prev*p.tool)
	_outline(c,50,91)
	_band(c,50,91,0,p.received*.27,fluid)
	_rim(c,50,91)
	c.set_space(prev*p.stage)
	_handle(c,p.radius,p.depth)
	_outline(c,p.radius,p.depth)
	c.set_space(prev)
	var poly:=PourProfile.section(p.stage,p.radius,p.depth)
	var liquid:=PourProfile.liquid(poly,p.fraction_left,p.tip,p.contact>.999)
	PourProfile.paint(c,liquid,fluid)
	c.set_space(prev*p.stage)
	_rim(c,p.radius,p.depth,p.w.capacity())
	c.set_space(prev)

func source(c: CatRig,p: PrepPose,source_kind: String) -> void:
	var r:=86.0 if source_kind=="blender" else (64.0 if source_kind=="measure" else 76.0)
	var h:=173.0 if source_kind=="blender" else (108.0 if source_kind=="measure" else 164.0)
	var k:=p.tool
	var prev:=c.base
	c.set_space(prev*k)
	if source_kind!="shaker":_handle(c,r,h)
	_outline(c,r,h)
	c.set_space(prev)
	if p.tipping and not p.manual_liquid:
		var n:=p.count*PrepPose.pieces(p.ingredient,p.job)
		for j in range(n):
			var window:=PrepPose.drop_window(j,n,true)
			if p.u>=window.y:continue
			var start:=k*PrepPose.measure_slot(p.ingredient,j)
			var slide:=smoothstep(.09,window.x,p.u)
			var fall:=PrepPose.range01(p.u,window.x,window.y)
			var stop:=p.stage*landing(p,p.ingredient,j)
			var size:=piece_scale(p.ingredient)
			Paint.cascade(c,p.ingredient,start.lerp(p.tip,slide),stop,fall,j,size*lerpf(k.x.length(),p.stage.x.length(),slide))
	else:
		var poly:=PourProfile.section(k,r,h)
		var curve:=PourProfile.liquid(poly,p.fraction_left,p.tip,p.contact>.999)
		var color:=Color(c.t.recipe.color) if not p.tipping else Paint.color(p.w.step,c.t.recipe)
		PourProfile.paint(c,curve,color)
		if source_kind=="shaker":
			for id: String in ["ice",shaker_fruit]:
				if id=="":continue
				var cubes:=id=="ice"
				var n:=shaker_ice if cubes else 2
				var first:=.22 if cubes else .52
				for j in range(transferred(n,p.received,first),n):
					var when:=arrival(j,n,first)
					var move:=smoothstep(when-.38,when-.14,p.received)
					var drop:=PrepPose.range01(p.received,when-.14,when)
					var place:=k*Vector2(-r*.4+(j%3)*r*.37,-h*(.57+.15*cos(j*2.3) if cubes else .16))
					var end:=p.stage*landing(p,id,j)
					var size:=piece_scale(id)*lerpf(k.x.length(),p.stage.x.length(),move)
					Paint.cascade(c,id,place.lerp(p.tip,move),end,drop,j,size)
	c.set_space(prev*k)
	_rim(c,r,h,p.w.capacity() if p.tipping and p.manual_liquid else 0)
	if source_kind=="shaker":
		c.box(c.center(Vector2(0,-h+3),r*2+9,13),Color("#d9dfcf"),7,CafePaint.INK,3)
		c.box(c.center(Vector2(0,0),r*1.58,13),Color("#ddd5be"),5,CafePaint.INK,3)
	c.set_space(prev)
