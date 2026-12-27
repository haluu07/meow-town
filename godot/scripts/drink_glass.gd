class_name DrinkGlass
extends RefCounted
## Normalize the occupied volume, then draw the liquid from the bottom up.
## New cubes enter only after crossing the lip. Ice floats, boba sinks,
## blender pieces break up, and the contents of the shaker transfer once.
const Paint=preload("res://scripts/prep_paint.gd")
const PastryShapes=preload("res://scripts/pastry_shapes.gd")
const Ware=preload("res://scripts/cafe_ware.gd")
const ICE_X:=[.30,-.38,.015,.474,-.373,.048,.424,-.4]
const ICE_Y:=[0,10,26,39,50,65,77,85]
# Fixed seats let the last frame of a falling portion and a restored drink
# agree. The upper pearls nest in the gaps, leaving the straw visible.
const PEARL_SEATS:=[Vector2(-21,-10),Vector2(25,-13),Vector2(2,-8),Vector2(-46,-13),
	Vector2(47,-10),Vector2(-34,-31),Vector2(37,-32),Vector2(-8,-28),
	Vector2(15,-32),Vector2(-49,-47),Vector2(-23,-49),Vector2(29,-53)]
var form:=Ware.TALL
var glaze_tint:=Color.WHITE
var milk_base:=Color.TRANSPARENT
var top_tea:=false
var layer_base:=Color.TRANSPARENT
var cup_style:=""
var shaken_coffee:=false
var stirred_coffee:=0.0
var boba_straw:=false
var ice_turn:=0.0
var pour_drift:=0.0
var pour_depth:=.46
const LEVELS:={"cup":PrepPose.CUP_LEVEL,"mug":.83,"shaker":PrepPose.SHAKER_LEVEL,"blender":PrepPose.BLENDER_LEVEL}
const DISPLACEMENT:={"ice":36.0,"pearls":18.0,"yogurt":42.0,"chocolate":12.0,"paste":14.0}
var foam_lines: Array=[]
var foam_mask: ImageTexture
static var milk_drop: Image
static var fleck_mask: ImageTexture
var serving: PrepPose
var bounds: Rect2
var final_color:=Color.TRANSPARENT
var cached_jobs: Array=[]
var milk_adjust:=0.0
var sugar_adjust:=0.0
var fruit_units: Dictionary[String,int]={}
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
var yogurt:=false
var seeds:=""
var base_tint:=Color.TRANSPARENT
var milk_start:=0.0
var first_milk:=0.0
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
	form=Ware.shape(jobs)
	glaze_tint=Ware.porcelain(jobs) if form==Ware.MUG else Color.WHITE
	cup_style=""
	shaken_coffee=false
	boba_straw=false
	pour_drift=0.0
	pour_depth=.46
	var ingredients:=PackedStringArray()
	for item: Dictionary in jobs:
		if item.has("bin"):ingredients.append(item.bin)
		# A viscous base slows the plume. These settings only affect the
		# final stream, after the matcha or espresso has entered the glass.
		if item.vessel=="cup":
			match item.job:
				"fruit":pour_drift=-.82 if item.bin=="berry" else .91
				"coconut":
					pour_drift=-.49
					pour_depth=.31
				"oats":
					pour_drift=.73
					pour_depth=.36
				"rose":pour_drift=-.24
				"pandan":pour_drift=.55
				"juice":pour_drift=-.68
		if item.vessel=="shaker" and item.job=="coffee":shaken_coffee=true
		if item.job=="pearls":boba_straw=true
		if item.job=="sparkle":cup_style="fizz"
		elif item.job=="decant":cup_style="smooth"
		elif item.job=="pearls" or item.job=="condense" or item.job=="milk":cup_style="milky"
		elif item.job=="serve" and cup_style=="":cup_style="tea"
	# Derive a repeatable arrangement from the recipe. Never re-roll ice
	# between the spoon, the finished glass, the receipt and a saved game.
	ice_turn=(("/".join(ingredients).hash()%101)-50)*.015
	fruit_units.clear()
	# n cuts leave n+1 portions. Reserve a garnish only if the later
	# garnish uses this same fruit. Mint and a lime wheel are independent.
	for step: Dictionary in jobs:
		if step.job=="trim":fruit_units[step.bin]=int(step.goal)+1
		elif step.job=="garnish" and fruit_units.has(step.bin):fruit_units[step.bin]-=1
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
	var profile:=Ware.volume_curve(form,PrepPose.CUP_LEVEL) if totals.has("cup") else PackedFloat32Array()
	for i in range(jobs.size()):
		if heights[i]==0:continue
		var container: String=jobs[i].vessel
		var prior:=float(used.get(container,0.0))
		if container=="cup":
			var filled:=minf(1,prior+heights[i]/float(totals.cup))
			heights[i]=Ware.height(profile,filled)-Ware.height(profile,prior)
			used[container]=filled
			continue
		var filled:=prior+heights[i]*PourProfile.volume_at(LEVELS[container])/float(totals[container])
		heights[i]=PourProfile.height_at(filled)-PourProfile.height_at(prior)
		used[container]=filled

func fruit_pieces(id: String) -> int:
	return fruit_units.get(id,3 if id=="blueberry" else 2)

func _add(amount: float, color: Color) -> void:
	if amount<=.0001 or level>=.94:return
	var end:=minf(.94,level+amount)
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
	_compose(t.jobs,t.recipe,p,p.w.index)

## Replay only the deposits. There is no live work, moving utensil or
## current ticket when a previous order is sitting on another table.
func finish(jobs: Array,recipe: Dictionary) -> void:
	serving=PrepPose.new()
	serving.kind=jobs.back().vessel
	serving.radius=PrepPose.CUP_RADIUS
	serving.depth=PrepPose.CUP_DEPTH
	serving.stage=Transform2D.IDENTITY
	serving.quiet=true
	_compose(jobs,recipe,serving,-1)
	if serving.kind=="mug":
		bounds=Ware.FRAME[form]
		if cream>0:bounds=bounds.expand(Vector2(0,-72-76*.72*cream))
	else:
		bounds=Ware.FRAME[form]
		if boba_straw:bounds=bounds.expand(Vector2(0,-218))
		if cream>0:bounds=bounds.expand(Vector2(0,-serving.depth*level-76*.89*cream))
		for b: Dictionary in bits:
			if b.job not in PrepPose.TOPPINGS:continue
			var center:=serving.topping(b.slot,b.job,b.id)
			var half:=Vector2.ONE*float(Paint.Fruit.SPANS.get(b.id,52))*.51
			bounds=bounds.merge(Rect2(center-half,half*2))

func scale_for(span: float) -> float:
	return span/maxf(bounds.size.x,bounds.size.y)

func foot() -> float:
	return Ware.FOOT[form]

func present(c: CafePaint,art: Array,anchor: Vector2,k: float,used: bool,reveal: float=1.0) -> Rect2:
	var prev:=c.base
	c.set_space(prev*c.xform(anchor,k))
	if used:_empty(c)
	else:paint(c,serving,art,reveal)
	c.set_space(prev)
	return Rect2(anchor+bounds.position*k,bounds.size*k)

func _empty(c: CafePaint) -> void:
	if serving.kind=="mug":
		Ware.shell(c,Ware.MUG,glaze_tint)
		c.ellipse(Vector2(0,-65),32,6,Color(final_color,.24))
		c.ellipse(Vector2(-7,-65),17,3.5,Color(final_color,.76))
		return
	Ware.back(c,form)
	_cold_band(c,0,.061,Color(final_color,.8),false)
	if boba_straw:
		Ware.straw(c,true,false,1.0)
		Ware.straw(c,true,true,1.0)
	# A blended drink leaves no whole ice cubes behind.
	for j in range(mini(2,int(ice_stack))):
		Paint.piece(c,"ice",Vector2(14-j*28,-14+j*2),.38,.34-j*.6)
	Ware.glaze(c,form,1.0)

func _compose(jobs: Array,recipe: Dictionary,p: PrepPose,active: int) -> void:
	if not is_same(cached_jobs,jobs):
		# Custom dairy changes the shade of the mixed drink as a whole.
		# Unmixed drinks get their proportions from the actual layer heights.
		milk_adjust=0
		sugar_adjust=0
		for i in range(jobs.size()):
			var item: Dictionary=jobs[i]
			if item.vessel not in ["blender","shaker"]:continue
			var ml:=float(item.goal)*float(item.get("unit",1))
			var original: Dictionary=recipe.actions[i]
			if item.job in ["milk","oats","coconut","condense"]:
				milk_adjust+=ml-float(original.goal)
			elif item.job=="syrup":sugar_adjust+=ml-float(original.goal)*5.0
	final_color=Color(recipe.color)
	if milk_adjust!=0.0:
		final_color=final_color.lerp(Paint.tint("dairy"),milk_adjust*.008) if milk_adjust>0 else final_color.darkened(-milk_adjust*.005)
	if sugar_adjust!=0.0:
		final_color=final_color.lerp(Paint.tint("sugar"),sugar_adjust*.009) if sugar_adjust>0 else final_color.lightened(-sugar_adjust*.004)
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
	yogurt=false
	seeds=""
	base_tint=Color.TRANSPARENT
	milk_base=Color.TRANSPARENT
	layer_base=Color.TRANSPARENT
	top_tea=false
	milk_start=0.0
	first_milk=0.0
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
	stirred_coffee=0.0
	dry_space=0.0
	wet=false
	top_pour=0.0
	seam=0.0
	pour_color=Color.TRANSPARENT
	plan(jobs)
	if p.measuring:
		if p.manual_liquid:
			_add(p.f*PrepPose.MEASURE_LEVEL,Paint.color(p.w.step,recipe))
		else:
			var per:=PrepPose.pieces(p.ingredient,p.job)
			var units:=p.count*per
			if p.action=="scoop":
				units+=p.landed(per,false)-per
			if p.action=="remove":units=p.load_count*per
			_bit(p.ingredient,units,"measure")
			level=minf(.81,units*.19/per)
		return
	var condensed:=false
	for i in range(jobs.size() if active<0 else active+1):
		var a: Dictionary=jobs[i]
		var job: String=a.job
		var id: String=a.get("bin","")
		if a.vessel=="blender":
			if job in ["chocolate","fruit"]:seeds=id
			if job=="yogurt":yogurt=true
		if a.vessel=="shaker" and job=="paste":seeds=id
		if a.vessel!=p.kind:
			if a.vessel=="shaker":
				if job=="ice":shaker_ice=int(a.goal)*PrepPose.pieces(id,job)
				if job=="fruit":shaker_fruit=id
				if job=="mash":
					pulp=shaker_fruit
					shaker_fruit=""
			continue
		var current:=i==active
		var f:=p.f if current else 1.0
		if current and (p.tipping or p.w.method=="pour" or p.job in PrepPose.PRESS_JOBS):
			f=p.received
		if job in Paint.LIQUIDS:
			if job=="condense":condensed=f>0
			if p.kind=="cup" and job in ["milk","oats","coconut"] and level>.04 and top_color.a>0:
				milk_start=level
				base_tint=top_color
				milk_base=Paint.color(a,recipe)
				first_milk=f
			if p.kind=="cup" and job in ["matcha","coffee"] and level>.04:
				top_pour=f
				top_tea=job=="matcha"
				layer_base=top_color
				seam=level
				pour_color=Paint.color(a,recipe)
			if p.kind=="mug" and f>0.0:_mug_ingredient(a,recipe,f)
			if job=="sparkle":soda=f
			if job=="cream":
				cream=f*PrepPose.cream_size(a)
				continue
			if job=="saltfoam":
				salted=f
				_add(heights[i]*f,Color("#fff4dc"))
				continue
			if job in ["serve","decant"]:
				_liquid(heights[i],final_color,f)
				foam=f
				var n:=transferred(shaker_ice,p.received) if current else shaker_ice
				ice_stack=entering(shaker_ice,p.received,false) if current else float(shaker_ice)
				if n>0:_bit("ice",n,"ice")
				if shaker_fruit!="":
					var portions:=fruit_pieces(shaker_fruit)
					var fall:=portions if not current else transferred(portions,p.received,.52)
					if fall>0:_bit(shaker_fruit,fall,"fruit")
			else:
				_liquid(heights[i],Paint.color(a,recipe),f)
		elif job in Paint.BITS:
			var per:=fruit_pieces(id) if job=="fruit" else PrepPose.pieces(id,job)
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
			if condensed and top_pour>0 and not top_tea:stirred_coffee=f
			top_pour*=1.0-f
			first_milk*=1.0-f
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
		if mug_heat==0 and colors[int(band.z)].s>.34 and (band.z==0 or colors[int(band.z)].g>colors[int(band.z)].r):
			portion*=2.4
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
	if p.measuring:return PrepPose.measure_slot(id,j)
	if id=="pearls":
		if p.kind=="cup":return PEARL_SEATS[j%PEARL_SEATS.size()]
		var row:=floori(j/4.0)
		return Vector2((j%4-1.5)*20.5,-8-row*17)
	if id=="mint":
		return Vector2(-22+45*(j%2),clampf(top-2+(j%2)*6,-p.depth+11,-12))
	if id=="ice":
		var x: float=p.radius*ICE_X[j%ICE_X.size()]
		# As liquid rises, lift the whole group. Clamping each piece to the
		# bottom separately used to stack two cubes on the same pixel.
		var last:=clampf(total-1.0,0.0,ICE_Y.size()-1.0)
		var tail:=lerpf(ICE_Y[floori(last)],ICE_Y[ceili(last)],fposmod(last,1.0))
		var head:=clampf(top+(1 if p.kind=="cup" else 3),-p.depth+(10 if p.kind=="cup" else 17),-16.0-tail)
		return Vector2(x,head+float(ICE_Y[j%ICE_Y.size()]))
	if Paint.Fruit.PIECES.has(id):
		# Buoyancy follows the liquid. Stagger the two rows so the lower
		# slice remains visible behind the paw steadying the shaker.
		var lift:=clampf(-top*.34-10.0,0,34)
		if id=="peach" and p.kind=="cup":
			return Vector2(-13+32*(j%2),-23-lift-(.9*lift if j%2 else -8))
		return Vector2(-19+40*(j%2),-25-lift-11*(j%2)-34*floorf(j/2.0))
	return Vector2(-21+47*(j%2),-16-j*12)

func waterline(p: PrepPose) -> float:
	if salted>.0 and not layers.is_empty():return -p.depth*layers.back().x
	return -p.depth*level

func landing(p: PrepPose,id: String,j: int) -> Vector2:
	var pos:=piece_position(p,id,j,waterline(p),maxf(j+1.0,ice_stack))
	if p.kind=="cup" and not p.measuring:
		if id=="ice":
			if boba_straw and j==0:pos.x-=6*smoothstep(.76,1,foam)
			if not boba_straw and ice_turn<0:pos.x=-pos.x
			pos.x+=ice_turn*5.2*sin(j*1.7+.9)
			var edge:=Ware.radius(form,-pos.y/p.depth)-piece_scale(id)*rest_scale(id,j)*27
			pos.x=clampf(pos.x,-edge,edge)
		if Paint.Fruit.PIECES.has(id):
			var margin: float=Paint.Fruit.SPANS[id]*piece_scale(id)*.46
			pos.y=clampf(pos.y,-p.depth+margin+6,-margin-2)
			var span:=Ware.radius(form,-pos.y/p.depth)-margin
			pos.x=clampf(pos.x,-span,span)
	return pos

static func piece_scale(id: String) -> float:
	if id=="peach":return .91
	if id in ["banana","lychee","blueberry","taro"]:return .80
	return .57 if id=="ice" else (.54 if id=="pearls" else .72)

static func rest_scale(id: String,j: int) -> float:
	match id:
		"ice":return 1.19+cos(j*2.46)*.11
		"pearls":return 1.15+.13*sin(5.16*j)
	return 1.0

static func rest_angle(id: String,j: int) -> float:
	var angle:=sin(j*2.56)
	match id:
		"ice":return angle+.19-.58*cos(j*3.53)
		"pearls":return angle*.27
		"peach":return .66 if j%2 else -.61
	return angle

func glass_angle(id: String,j: int) -> float:
	var angle:=rest_angle(id,j)
	if id=="ice":angle+=ice_turn*cos(j*2.12)
	return angle

# Keep a single palette across the sealed pitcher, tilted lip and glass.
# Only the mixed portion uses the recipe colour. Milk, powders and fruit
# stay distinct until the whisk, blades or shaking actually combine them.
func _shades(col: Color) -> PackedColorArray:
	var bottom:=col.darkened(.21)
	var upper:=col.lightened(.47)
	if shaken_coffee:
		bottom=Color("#a94f20").lerp(col,.25)
		upper=Color("#fff6d7").lerp(col,.28)
	elif cup_style=="smooth":
		upper=col.lightened(.16)
		bottom=col.lerp(Color("#ca4e1f") if seeds in ["mango","pineapple","banana"] else col.darkened(.31),.49)
		if yogurt:
			upper=col.lerp(Paint.tint("yogurt"),.52)
			bottom=col.lerp(Color("#bea4ad") if seeds=="dragon" else bottom,.47)
	elif cup_style=="tea":
		if col.r>col.b*1.35 and col.g>col.b*1.16 and col.b<.40:
			bottom=col.lerp(Color("#bf3101"),.69)
			upper=col.lerp(Color("#ffca43"),.39)
		else:
			bottom=col.darkened(.29)
			upper=col.lightened(.26)
	bottom.a=col.a
	upper.a=col.a
	return PackedColorArray([bottom,upper])

func _wash_cell() -> int:
	return Ware.TEA if cup_style=="tea" and not shaken_coffee else Ware.CRUSH

func _wash_strength() -> float:
	if shaken_coffee:return .72
	if cup_style=="smooth":return .81
	return .87 if cup_style=="tea" else .55

# Map the pigment only over the clipped liquid, also when a near-empty
# pitcher leaves a narrow triangle along its lip.
func _wash_pitcher(c: CafePaint,edge: PackedVector2Array,strength: float) -> void:
	if strength<.003 or edge.size()<3:return
	var bounds:=Rect2(edge[0],Vector2.ZERO)
	for v: Vector2 in edge:bounds=bounds.expand(v)
	if bounds.size.x<1 or bounds.size.y<1 or PourProfile.area(edge)<.5:return
	var cell:=_wash_cell()
	var origin:=Vector2(cell%3,floori(cell/3.0))+Vector2(.032,.032)
	var uv:=PackedVector2Array()
	for v: Vector2 in edge:
		uv.append((origin+(v-bounds.position)/bounds.size*.936)/Vector2(3,2))
	c.draw_polygon(edge,PackedColorArray([Color(1,1,1,strength*_wash_strength())]),uv,Ware.WASH)

func _band(c: CafePaint,r: float,h: float,low: float,high: float,col: Color,slope: float=0.0,progress: float=0.0) -> void:
	if (high-low)*h<.01:return
	var rx:=r*lerpf(.716,.96,low)
	var rx2:=r*lerpf(.716,.96,high)
	var y:=-h*low
	var y2:=-h*high
	# The same gradient stays on the moving surface through zero tilt.
	var a:=low*slope
	var b:=high*slope
	var taper:=r*.244/h
	var edge:=PackedVector2Array([Vector2(-rx+taper*a,y+a),Vector2(rx+taper*a,y-a),Vector2(rx2+taper*b,y2-b),Vector2(-rx2+taper*b,y2+b)])
	var foot:=col.darkened(.21 if col.v<.96 or col.s>.44 else .043)
	if col.r>.8 and col.g>.4 and col.b<.3:foot=col.lerp(Color("#b2280b"),.47)
	var head:=col
	if progress>0:
		var shades:=_shades(Color(final_color,col.a))
		var depth:=maxf(high,level)
		foot=foot.lerp(shades[0].lerp(shades[1],low/depth),progress)
		head=head.lerp(shades[0].lerp(shades[1],high/depth),progress)
	if low<.001:c.ellipse(Vector2(0,y),rx,8,foot)
	c.draw_polygon(edge,PackedColorArray([foot,foot,head,head]))
	if progress>0:_wash_pitcher(c,edge,progress*col.a)
	var prev:=c.base
	c.set_space(prev*Transform2D(Vector2(1,-b/rx2),Vector2.DOWN,Vector2(taper*b,y2)))
	c.ellipse(Vector2.ZERO,rx2,10,head.lightened(.16))
	c.set_space(prev)

# The pigment follows the moving surface. Paint the material only when
# that liquid is actually in the glass, even when the next step is milk.
func _cold_band(c: CafePaint,low: float,high: float,col: Color,surface: bool) -> void:
	if high-low<.001:return
	var bottom:=col.darkened(.09 if col.s<.2 else .23)
	var upper:=col.lightened(.04)
	var cell:=-1
	var intensity:=.0
	# Warm reflected light in espresso with condensed milk. Wait until the
	# spoon actually mixes this layer, or the shaken coffee reaches the glass.
	# Plain milk, the next pour and the salt cap retain their own colours.
	var coconut:=shaken_coffee and foam>0
	var coffee:=1.0 if coconut else stirred_coffee
	if stirred_coffee>0 and low==0 and not coconut:
		bottom=bottom.lerp(Color("#702206").lerp(col,.25),coffee)
		upper=upper.lerp(Color("#eb9a42").lerp(col,.28),coffee)
		cell=Ware.CRUSH
		intensity=.72*coffee
	elif soda>.0 and mixed>0:
		var juice:=Paint.tint(pulp)
		bottom=col.lerp(juice.darkened(.39),.91*mixed)
		upper=col.lerp(col.lightened(.58),mixed)
		cell=Ware.FIZZ
		intensity=.98*mixed
	elif foam>0 and high>low and not (salted>0 and surface):
		var shades:=_shades(col)
		bottom=shades[0]
		upper=shades[1]
		cell=_wash_cell()
		intensity=_wash_strength()
	elif col.a>.99:
		cell=Ware.CRUSH
		intensity=.12 if col.s<.3 else .34
	# The current pour displaces the underlying milk instead of leaving a
	# ruler-straight boundary behind the translucent swirls.
	if low==0:
		c.ellipse(Vector2.ZERO,Ware.radius(form,0),7,bottom)
	Ware.wash(c,form,low,high,bottom,upper)
	if cell>=0:
		var white:=Color(1,1,1,intensity)
		Ware.wash(c,form,low,high,white,white,cell)
	if coffee>.0 and low==0:
		var tint:=Color("#fff1c9",.73*coffee) if coconut else Color("#ffdb98",.54*coffee)
		Ware.wash(c,form,high*.19,high,tint,tint,Ware.COFFEE)
	if surface:
		var span:=Ware.radius(form,high)
		var a:=Vector2(0,-150*high)
		c.ellipse(a,span,10,upper.lightened(.38))
		c.ellipse(a,span-2.0,8.6,upper)

static func _outline(c: CafePaint,r: float,h: float) -> void:
	Ware.pitcher(c,Ware.JUG_BACK,r,h)

static func _rim(c: CafePaint,r: float,h: float,marks: int=0,shaker:=false) -> void:
	Ware.pitcher(c,Ware.JUG_FRONT,r,h)
	if shaker:Ware.pitcher(c,Ware.COLLAR,r,h)
	for i in range(marks):
		var f:=(i+1.0)/marks*PrepPose.MEASURE_LEVEL
		var x:=r*lerpf(.68,.9,f)
		var a:=Vector2(x-15 if i%2==0 else x-9,-h*f)
		var b:=Vector2(x,-h*f)
		c.draw_line(a+Vector2.DOWN,b+Vector2.DOWN,Color("#fff5cbc9"),3.2,true)
		c.draw_line(a,b,Color("#633823e8"),2.6,true)

static func _handle(c: CafePaint,r: float,h: float) -> void:
	Ware.pitcher(c,Ware.JUG_HANDLE,r,h)

func paint(c: CafePaint,p: PrepPose,art: Array=[],reveal: float=1.0) -> void:
	if p.backwards:return
	if p.kind=="mug":
		_mug(c,p,art)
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
	var cup:=p.kind=="cup"
	if cup:Ware.back(c,form)
	else:_outline(c,r,h)
	var final:=final_color
	var melt:=maxf(blend,smoothstep(0,1,mixed))
	var whirl:=maxf(absf(p.slosh),absf(p.surge)) if shaker else p.blade
	var vol:=maxf(level,blend*PrepPose.BLENDER_LEVEL)
	# Ice and boba displace liquid without introducing a horizontal seam.
	# Once stirred, adjacent bands of the same colour are one continuous fill.
	var low:=0.0
	for i in range(layers.size()):
		var layer:=layers[i]
		var col:=colors[i].lerp(final,melt if i<blended_layers else blend)
		if i+1<layers.size():
			var next:=colors[i+1].lerp(final,melt if i+1<blended_layers else blend)
			if col.to_rgba32()==next.to_rgba32():continue
		if cup:_cold_band(c,low,layer.y,col,i==layers.size()-1)
		else:_band(c,r,h,low,layer.y,col,27*p.slosh,melt if shaker and i<blended_layers else 0.0)
		low=layer.y
	if blend>0.0:
		_band(c,r,h,0,vol,Color(final,blend),0,1.0)
	if (blender and seeds!="dragon" and blend>.12) or (shaker and mixed>.12):
		var mix:=maxf(blend,mixed)
		if seed_ink().a>0:
			var inside:=PourProfile.section(Transform2D.IDENTITY,r*.91,h)
			var edge:=PourProfile.clip(inside,-h*vol+3)
			_suspended(c,edge,r,h,Transform2D.IDENTITY,smoothstep(.12,.86,mix),0.0)
	if mash>0.0 and pulp!="" and not cup:
		_band(c,r,h,0,minf(level,.15),Color(Paint.tint(pulp),mash*(1.0-mixed*.78)))
	var top:=-h*vol
	if blender and cocoa>0 and blend<.78:_floating_cocoa(c,top,r)
	if shaker and mixed>.08:
		var head:=smoothstep(.08,.94,mixed)
		for j in range(23):
			var x:=(j-11)*r*.075
			var y:=top-p.slosh*x/r*23+3.1*sin(j*2.49)
			c.ellipse(Vector2(x,y),head*(3+j%4),head*(2+j%3),Color("#fff6d9",.7*head))
	if pulp!="" and vol>.01 and not (cup and first_milk>.01):
		var density:=mash if mash>0 else foam
		var reach:=lerpf(minf(vol,.14),vol,maxf(mixed,foam))
		var tint:=Color(Paint.tint(pulp).darkened(.27),.73*density)
		for i in range(14):
			var speck:=Vector2(sin(i*5.73)*r*.61,-h*reach*(.13+.75*fposmod(i*.37,1.0)))
			c.fruit_pip(speck,2.7+i%3,1.6+i%2,tint,i)
	var turn:=p.turn*2
	if blender and not p.quiet:
		var ms:=p.w.ms if p.action!="release" else p.w.target
		if p.job=="blend":turn=ms*.019+minf(1,p.release)*4.3
	if blender:
		if blend>.12 and seeds=="dragon":_dragon_seeds(c,top,r,smoothstep(.12,.86,blend),turn*p.blade)
		var blade_tip:=Vector2(44*cos(turn),6*sin(turn))
		Paint.line(c,Vector2(0,-7)-blade_tip,Vector2(0,-7)+blade_tip,5,Color("#ede9d7"))
	if cup and vol>.01:
		if first_milk>.001:_rising(c,p,top)
		if top_pour>.001:_layered_pour(c,p,top)
		if foam>.0 or soda>.0:_texture(c,p,top,r)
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
	var straw:=cup and boba_straw and foam>=.999 and (p==serving or p.u>=.99)
	if straw:Ware.straw(c,false,false,reveal)
	# Ice floats on the coffee or tea, underneath any layer of salted cream.
	for b: Dictionary in bits:
		if b.job not in PrepPose.TOPPINGS:_particles(c,p,b,r,h,turn)
	if salted>.001:
		_salt_cap(c,top)
	if straw:Ware.straw(c,false,true,reveal)
	if syrup>0 and cream<=.1:_caramel(c,p,top)
	if cup:Ware.glaze(c,form,smoothstep(.0,.66,vol))
	else:_rim(c,r,h,mark,shaker)
	if cream>0:
		Ware.whipped(c,Vector2(0,top),cream*.89)
		if syrup>0:_caramel(c,p,top)
	for b: Dictionary in bits:
		if b.job in PrepPose.TOPPINGS:
			var at:=p.topping(b.slot,b.job,b.id)
			# Give a wedge a contact at the rim, while soft fruit and petals
			# cast their shadow on the surface of the drink.
			if b.job!="flake":
				var edge:=Ware.radius(form,level)
				var shade:=Vector2(clampf(at.x,-edge+13,edge-13),top+6)
				c.ellipse(shade,13,3.2,Color("#6f301e39"))
			Paint.piece(c,b.id,at,1.01,PrepPose.garnish_angle(b.id))
	if p.lid!=Vector2.ZERO:
		Ware.pitcher(c,Ware.BLENDER_LID if blender else Ware.SHAKER_LID,r,h,p.lid)
	c.set_space(prev)
	if p==serving:return
	p.surface=p.stage*Vector2(0,clampf(top,-h+10,-6))
	if p.job=="drizzle" or p.job=="cream" and not p.measuring:return
	p.target=p.surface
	if p.job=="sparkle":p.target.x+=38
	if p.job=="saltfoam":p.target.x=clampf(p.tip.x-3,p.rim.x-r*.52,p.rim.x+r*.52)

# Powder rests on the milk. Displacement from ice lifts the surface but
# cannot tint the whole blender. The vortex draws the grains in gradually.
func _floating_cocoa(c: CafePaint,top: float,r: float) -> void:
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

# Use the boundary left by the previous pour. The wash grows downward
# only after contact. The two independently mixed seams may share milk.
func _layered_pour(c: CafePaint,_p: PrepPose,_top: float) -> void:
	var fade:=smoothstep(0,.21,top_pour)
	var depth:=minf(pour_depth,seam*.87)*smoothstep(.01,1,top_pour)
	var low:=maxf(0,seam-depth)
	var back:=Color(layer_base,fade)
	var pigment:=Color(pour_color.lerp(Color("#467711"),.66) if top_tea else pour_color,fade)
	Ware.wash(c,form,seam,level,back,back)
	Ware.wash(c,form,low,level,pigment,pigment,Ware.MATCHA if top_tea else Ware.COFFEE,false,pour_drift*fade)
	var r:=Ware.radius(form,level)
	var size:=Vector2(r*1.98,22)
	Ware.accent(c,Ware.GREEN if top_tea else Ware.ESPRESSO,Vector2(0,-level*150),size,Color(1,1,1,fade))

func _rising(c: CafePaint,_p: PrepPose,_top: float) -> void:
	var fill:=minf(level,seam if top_pour>.0 else level)
	var rise:=minf(.33,(fill-milk_start)*.85)*smoothstep(.0,.8,first_milk)
	if rise<.003:return
	var fade:=smoothstep(.0,.19,first_milk)
	var a:=Color(milk_base,fade)
	var fruit:=pulp!=""
	var cut:=milk_start*.09 if fruit else milk_start*.46
	Ware.wash(c,form,cut,milk_start,a,a)
	var tone:=Color(base_tint.lerp(Color("#cf251c"),.52) if pulp=="berry" else base_tint,fade)
	Ware.wash(c,form,cut,milk_start+rise,tone,tone,Ware.PUREE if fruit else Ware.COFFEE,not fruit)

# Small suspended seeds remain when the blade has broken down the flesh.
# Stagger the rows so the dots do not form a visible grid at tray scale.
func seed_ink() -> Color:
	if seeds=="dragon":return Color("#31232ce6")
	if seeds in ["berry","blueberry","cocoa","sesame"]:
		return Color(Paint.tint(seeds).darkened(.59),.61)
	return Color.TRANSPARENT

# A single translucent mask on the actual liquid polygon. No seeds are
# drawn above the waterline or left hanging in the air as the jug drains.
# Keep the size of a seed independent of the amount still in the jug.
static func _specks() -> ImageTexture:
	if fleck_mask:return fleck_mask
	var tile:=Image.create_empty(192,192,false,Image.FORMAT_RGBA8)
	tile.fill(Color(1,1,1,0))
	for i in range(92):
		var cx:=4+int(184*fposmod(i*.618034+.031*sin(i*2.3),1.0))
		var cy:=4+int(184*fposmod(i*.414214+.028*cos(i*4.6),1.0))
		var radius:=1.72+.87*fposmod(i*.583,1.0)
		for dy in range(-2,3):
			for dx in range(-3,4):
				var d:=Vector2(dx,dy*1.38).length()
				var alpha:=1.0-smoothstep(radius-.74,radius+.43,d)
				if alpha>0:tile.set_pixel(cx+dx,cy+dy,Color(1,1,1,alpha))
	tile.generate_mipmaps()
	fleck_mask=ImageTexture.create_from_image(tile)
	return fleck_mask

func _suspended(c: CafePaint,edge: PackedVector2Array,r: float,h: float,local: Transform2D,strength: float,drained: float) -> void:
	var ink:=seed_ink()
	if ink.a<=0 or strength<=.001 or edge.size()<3 or PourProfile.area(edge)<.5:return
	var uv:=PackedVector2Array()
	for vertex: Vector2 in edge:
		var point:=local*vertex
		# Contents slide towards the raised jug's lower lip. Use the full
		# vessel here, never the shrinking bounds of the remaining drink.
		uv.append(Vector2(.5+point.x/(2*r)+drained*.11,1.0+point.y/h+drained*.14))
	ink.a*=strength
	c.draw_polygon(edge,PackedColorArray([ink]),uv,_specks())

func _dragon_seeds(c: CafePaint,top: float,r: float,fill: float,spin: float) -> void:
	for i in range(55):
		var h:=.04+.91*fposmod(i*.61803,1.0)
		var w:=.72+.12*h
		var a:=i*1.7183+sin(6.1*i)+spin
		var pos:=Vector2(r*w*sin(a)*(.65+.35*fposmod(.371*i,1.0)),top*h)
		var size:=(1.31+.95*fposmod(i*.583,1.0))*fill
		var ink:=Color("#31232c",.65+.31*fposmod(.687*i,1.0))
		c.fruit_pip(pos,size,size*(.69+.25*fposmod(.357*i,1.0)),ink,i)

func _texture(c: CafePaint,p: PrepPose,top: float,r: float) -> void:
	var fill:=smoothstep(.01,.48,maxf(foam,soda))
	if fill<=0:return
	# Ice in a blender turns into fine crystals. Only real seeds and
	# crushed cocoa or sesame add dark specks to the drink.
	if seeds=="dragon":_dragon_seeds(c,top,r,fill,0.0)
	var flecks:=seeds in ["berry","blueberry","cocoa","sesame"]
	var amount:=44 if flecks or (cup_style=="smooth" and seeds!="dragon") else (21 if soda>0 else 11)
	for i in range(amount):
		var height:=.05+.9*fposmod(i*.41421,1.0)
		var spot:=Vector2(sin(i*13.17+height*17)*r*(.61+.19*height),top*height)
		var size:=fill*(.87+.58*fposmod(i*.73,2))
		if flecks and i%3!=1:
			var ink:=Paint.tint(seeds).darkened(.59)
			c.fruit_pip(spot,size*1.14,size*.91,Color(ink,.6),i)
		elif soda>0:
			spot.y=top*(.08+.88*fposmod(height+p.clock*(.13+.03*(i%3)),1))
			c.ellipse(spot,size*1.57,size*1.76,Color("#fffae789"))
			c.ellipse(spot+Vector2(.3,.4),size*.84,size,Color(final_color,.8))
		else:c.ellipse(spot,size*1.22,size*.97,Color("#fff8d667"))
	var span:=Ware.radius(form,level)
	for i in range(19):
		var a:=i*.161+.063
		var dot:=Vector2(cos(a)*span*.94,top+sin(a)*8)
		c.ellipse(dot,fill*(1.6+i%4),fill*(1.0+i%3),Color("#fffbecad"))

func _salt_cap(c: CafePaint,top: float) -> void:
	var join: float=layers.back().x
	var width:=Ware.radius(form,join)
	var cap:=sqrt(salted)
	var opacity:=smoothstep(0,.28,salted)
	var tint:=Color("#f5d4ac",opacity)
	# Lay the cream on the actual join. A broad crescent follows the front
	# of the glass. The foam art supplies soft bubbles along its lower edge.
	var edge:=-join*150
	c.ellipse(Vector2(0,edge+3*cap),width*.99,9*cap,Color("#96501b",.36*opacity))
	c.ellipse(Vector2(0,edge),width,8*cap,tint)
	Ware.wash(c,form,join,level,tint,Color("#fffbea",opacity))
	var span:=Ware.radius(form,level)
	var depth:=edge-top+23*cap
	Ware.accent(c,Ware.FOAM,Vector2(0,top-10*cap+depth*.5),Vector2((span+width)*1.055,depth),Color(1,1,1,opacity))
	for j in range(8):
		var x:=sin(j*2.3)*.84
		var point:=Vector2(x*width,edge+cap*(6-5*x*x+sin(j*4.4)*2))
		var size:=cap*(1.4+.6*(j%3))
		c.ellipse(point,size,size*.93,Color("#fff9df",opacity))

# The front of a drip is thicker than the film it leaves behind. Build
# both edges from the nozzle path so the wet end can grow without moving
# the part of the stripe that has already touched the glass.
func _syrup_run(c: CafePaint,p: PrepPose,j: int,f: float) -> void:
	var amount:=smoothstep(0,.07,f)
	var width:=float([5.6,6.5,4.2][j])*amount
	var left:=PackedVector2Array()
	var right:=PackedVector2Array()
	var gleam:=PackedVector2Array()
	var tail:=Vector2.ZERO
	for k in range(21):
		var t:=k*f*.05
		tail=PrepPose.stripe_point(0,p.depth,false,j,t)
		var neck:=.39+1.7*pow(1.0-t,4)+.1*sin(t*14+j)
		var bead:=.52*(1.0-smoothstep(0,.19,f-t))
		var edge:=width*(neck+bead)
		left.append(tail-Vector2(edge,0))
		right.append(tail+Vector2(edge,0))
		if k>=4 and k<=11:gleam.append(tail-Vector2(.50*edge,0))
	if f>.004:
		var poly:=left.duplicate()
		right.reverse()
		poly.append_array(right)
		c.draw_colored_polygon(poly,Color("#a4410cd8"))
		c.draw_polyline(left,Color("#8427079e"),1.4,true)
		c.draw_polyline(right,Color("#fca137ad"),1.5,true)
		c.draw_polyline(gleam,Color("#ffcd6fba"),1.6,true)
	c.ellipse(tail,width*.93,width*1.27,Color("#9d3709e8"))
	c.ellipse(tail-Vector2(.4,.5)*amount,width*.72,width*.95,Color("#de7315b8"))
	c.ellipse(tail-Vector2(.39,.3)*width,width*.21,width*.4,Color("#ffda83e4"))

func _caramel(c: CafePaint,p: PrepPose,top: float) -> void:
	for j in range(3):
		var f:=clampf(syrup*3-j,0,1)
		if f<=0:break
		if cream<.1:
			_syrup_run(c,p,j,f)
			continue
		var points:=PackedVector2Array()
		for k in range(17):points.append(PrepPose.stripe_point(top,p.depth,true,j,k*f/16.0))
		c.draw_polyline(points,Color("#944019"),4.8,true)
		c.draw_polyline(points,Color("#df7925"),3.2,true)
		c.draw_polyline(points.slice(2,10),Color("#ffe7a392"),1.2,true)
		c.ellipse(points[-1],2.8,3.8,Color("#be561a"))

func _particles(c: CafePaint,p: PrepPose,b: Dictionary,r: float,h: float,turn: float) -> void:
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
			pos.y-=p.surge*(13+6*cos(j*1.4))
		if not p.measuring and p.kind!="cup" and b.job=="fruit" and Paint.Fruit.PIECES.has(id):
			var margin: float=Paint.Fruit.SPANS[id]*scale*.46
			pos.y=clampf(pos.y,-h+margin+6,-margin-2)
			var span:=r*lerpf(.71,.93,-pos.y/h)-margin
			pos.x=clampf(pos.x,-span,span)
		elif not p.measuring and p.kind!="cup":
			if id!="pearls":pos.x=clampf(pos.x,-r*.54,r*.54)
			if id!="pearls":pos.y=clampf(pos.y,-h+17,-15)
		var angle:=sin(j*2.56)+turn*p.blade*.25+p.slosh*.83+p.surge*.32
		if p.kind=="cup":angle=glass_angle(id,j)
		if id=="ice" and p.kind!="cup":
			Ware.portion(c,id,pos,scale,angle,Color.WHITE,_ice_frost(p,pos))
			continue
		if p.kind=="cup" and id in ["ice","pearls"]:
			var tint:=Color.WHITE
			var size:=scale*rest_scale(id,j)
			if id=="ice":
				var submerge:=smoothstep(0,50,pos.y-waterline(p))
				# The ice under an espresso or matcha layer refracts the
				# milk below it. A salt cap never turns the ice white.
				var drink:=top_color
				for band: Vector3 in layers:
					if -pos.y/h<=band.y+.001:
						drink=colors[int(band.z)]
						break
				tint=Color("#ebfcff").lerp(drink,.05+submerge*.36 if wet else .0)
				tint.a=1.0-submerge*.21
			else:
				tint=Color.WHITE.lerp(top_color,.14+.10*cos(j*3.1)) if wet else Color.WHITE
				tint.a=1.0 if not wet else .91+.08*cos(j*2.41)
				c.ellipse(pos+Vector2(0,3),size*21,size*18,Color("#51241668"))
			Ware.portion(c,id,pos,size,angle,tint,_ice_frost(p,pos) if id=="ice" else 0.0)
			# A second faint pass catches the upper faces above the drink,
			# leaving the submerged cubes visibly tinted by the liquid.
			if id=="ice" and wet and pos.y-waterline(p)<36:
				var sheen:=1.0-smoothstep(0,36,pos.y-waterline(p))
				Ware.portion(c,id,pos,size,angle,Color("#e4faff",.67*sheen))
				var face:=c.xform(pos,size,angle)
				var glint:=Color(1.0,.995,.93,.87*sheen)
				c.draw_line(face*Vector2(-21,-9),face*Vector2(-7,-17),glint,1.6*size,true)
				c.ellipse(face*Vector2(-17,-8),2.6*size,1.8*size,glint)
			continue
		if b.job=="fruit" and Paint.Fruit.PIECES.has(id):Paint.Fruit.flesh(c,id,pos,scale,angle)
		else:Paint.piece(c,id,pos,scale,angle)

# Project the brush through the same ellipse as the path. A round brush
# on a foreshortened path fills all the gaps between the leaves of a fern.
const FOAM_TILT:=.303
static func _milk_drop() -> Image:
	if milk_drop==null:
		milk_drop=Image.create_empty(21,9,false,Image.FORMAT_RGBA8)
		for x in range(21):
			for y in range(9):
				var d:=Vector2(x-10,(y-4)/FOAM_TILT).length()*.5
				milk_drop.set_pixel(x,y,Color(1,1,1,1.0-smoothstep(3.3,4.96,d)))
	return milk_drop

# At tray size the foam is only a few screen pixels tall. Supersample and
# keep mipmaps so the drawing stays legible while the tray is moving.
func _latte(c: CafePaint,origin: Vector2,art: Array) -> void:
	if foam_mask==null or foam_lines!=art:
		# Strokes are appended in-place, including on a second practice run.
		foam_lines=art.duplicate(true)
		var image:=Image.create_empty(448,160,false,Image.FORMAT_RGBA8)
		image.fill(Color(1,1,1,0))
		var stamp:=_milk_drop()
		var rect:=Rect2i(Vector2i.ZERO,stamp.get_size())
		var start:=(image.get_size()-stamp.get_size())/2
		for pt in LatteArt.sample(art):
			var dest:=Vector2i((pt*Vector2(2,FOAM_TILT*2)).round())+start
			image.blend_rect(stamp,rect,dest)
		image.generate_mipmaps()
		foam_mask=ImageTexture.create_from_image(image)
	var area:=c.center(origin,224*.51,80*.51)
	c.draw_texture_rect(foam_mask,area,false,CafePaint.WHITE)
	# Recover subpixel foam coverage at tray scale. Do not broaden the pen
	# or change the shape the player actually drew in the overhead view.
	var scale_px:=(c.get_global_transform_with_canvas()*c.base).x.length()
	if scale_px<.51:
		var opacity:=1.0-smoothstep(.15,.51,scale_px)
		c.draw_texture_rect(foam_mask,area,false,Color(CafePaint.WHITE,opacity))

func _mug(c: CafePaint,p: PrepPose,art: Array) -> void:
	var prev:=c.base
	c.set_space(prev*p.stage)
	Ware.shell(c,Ware.MUG,glaze_tint)
	var a:=Vector2(0,-72)
	var milk:=mug_milk
	var k:=sqrt(minf(1.0,level*2.4))
	a.y+=(1-k)*8
	if level>0 and (cocoa==0 or mug_heat>.001):
		var rx:=57*k
		var ry:=18.5*k
		c.ellipse(a,rx,ry,mug_color.lightened(.35))
		c.ellipse(a,rx-1.0,ry-.5,mug_color)
		if mug_heat==0.0:
			c.ellipse(a+Vector2(-11,-3)*k,21*k,3.6*k,mug_color.lightened(.54))
		var texture:=Ware.GREEN if final_color.g>final_color.r else Ware.ESPRESSO
		if not art.is_empty() and texture!=Ware.GREEN:texture=Ware.LATTE
		var fade:=smoothstep(.0,.65,mug_heat)
		if art.is_empty():fade*=1.0-milk*.77
		if fade>.0:
			var hue:=Color.WHITE.lerp(final_color,.18)
			hue.a=fade
			Ware.accent(c,texture,a,Vector2(rx*2.05,ry*2.03),hue)
		if not art.is_empty():
			_latte(c,a,art)
		elif milk>.01:
			var inner:=a+Vector2(5-sin(milk*PI)*10,1)
			c.ellipse(inner,38*milk,11*milk,Color("#ffe9b9"))
			c.ellipse(inner,34*milk,9*milk,Color("#fff7df"))
			c.ellipse(inner+Vector2(6,1),19*milk,5*milk,mug_color)
		if cream>0.0:Ware.whipped(c,a,.72*cream)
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
	if p==serving:return
	p.surface=p.stage*a
	if p.job!="cream":p.target=p.surface

## Spare measure used when swiping down. Its contents stay apart from
## unused stock. This animation never adds volume to the drink.
func return_measure(c: CatRig,p: PrepPose,fluid: Color) -> void:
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

# The transition to wet, tinted ice follows the waterline. Cubes don't
# go transparent on dry glass or suddenly turn white when decanted.
func _ice_frost(p: PrepPose,pos: Vector2) -> float:
	if p.measuring or not wet:return 1.0
	var submerged:=smoothstep(-22,14,pos.y-waterline(p))
	return lerpf(1.0,0.0 if p.kind=="cup" else .23,submerged)

func _transfer(c: CatRig,p: PrepPose,id: String,j: int,start: Vector2,fall: float,k: float) -> void:
	var size:=piece_scale(id)*k
	var spin:=sin(j*2.56)
	if p.kind=="cup":
		size*=lerpf(1.0,rest_scale(id,j),smoothstep(.36,1.0,fall))
		spin=glass_angle(id,j)
	var seat:=landing(p,id,j)
	var frost:=0.0
	if id=="ice":
		frost=lerpf(1.0 if p.tipping else .38,_ice_frost(p,seat),smoothstep(.55,1.0,fall))
	Paint.cascade(c,id,start,p.stage*seat,fall,j,size,spin,frost)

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
			_transfer(c,p,p.ingredient,j,start.lerp(p.tip,slide),fall,lerpf(k.x.length(),p.stage.x.length(),slide))
	else:
		var poly:=PourProfile.section(k,r,h)
		var curve:=PourProfile.liquid(poly,p.fraction_left,p.tip,p.contact>.999)
		var color:=final_color if not p.tipping else Paint.color(p.w.step,c.t.recipe)
		if p.tipping:
			PourProfile.paint(c,curve,color)
		else:
			PourProfile.paint(c,curve,color,false,_shades(color))
			_wash_pitcher(c,curve,1.0)
			if seed_ink().a>0:_suspended(c,curve,r,h,k.affine_inverse(),1.0,p.poured)
		if source_kind=="shaker":
			for id: String in ["ice",shaker_fruit]:
				if id=="":continue
				var cubes:=id=="ice"
				var n:=shaker_ice if cubes else fruit_pieces(id)
				var first:=.22 if cubes else .52
				for j in range(transferred(n,p.received,first),n):
					var when:=arrival(j,n,first)
					var move:=smoothstep(when-.38,when-.14,p.received)
					var drop:=PrepPose.range01(p.received,when-.14,when)
					var place:=k*Vector2(-r*.4+(j%3)*r*.37,-h*(.57+.15*cos(j*2.3) if cubes else .16))
					_transfer(c,p,id,j,place.lerp(p.tip,move),drop,lerpf(k.x.length(),p.stage.x.length(),move))
	c.set_space(prev*k)
	_rim(c,r,h,p.w.capacity() if p.tipping and p.manual_liquid else 0,source_kind=="shaker")
	c.set_space(prev)
