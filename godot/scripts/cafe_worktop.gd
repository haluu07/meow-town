class_name CafeWorktop
extends CatRig
## Compose the arms only after solving the equipment pose. The same
## transform draws the handle, places the paw, and emits the stream.
const Paint=preload("res://scripts/prep_paint.gd")
const Cups=preload("res://scripts/drink_glass.gd")
const Coffee=preload("res://scripts/coffee_counter.gd")
const Oven=preload("res://scripts/pastry_counter.gd")
const PRESENT_SETTLED:=.47
const MAT_CONTACT:=208.0
# Leave at least 20 stage units of air between the tallest topping and
# the lowest smile, including the cat's idle bob. A hot mug stays larger.
const TOP_LIMIT:=-78.0
var work: RecipeStep
var pose:=PrepPose.new()
var contents:=Cups.new()
var scene:=Transform2D.IDENTITY
var tap_point:=Vector2.ZERO

func paint_counter(r: Rect2) -> void:
	var p:=pose
	var presenting:=s.motion.action=="present"
	var glass: DrinkGlass
	if presenting:
		glass=finished_drink(t.guest.dish,int(s.recipe_sale.get("n",-1)) if t.phase=="make" else t.number)
		_present_pose(p,glass,s.motion.u)
	else:
		p.resolve(s,work)
		if p.kind in PrepPose.CUPS or p.kind=="mug":
			contents.resolve(t,p)
			p.seat_in_glass(contents.level)
	var zoom:=minf(r.size.y/574.0,r.size.x/606.0)
	var origin:=Vector2(r.get_center().x,r.position.y+zoom*295+(r.size.y-574*zoom)*.5)
	var table_y:=origin.y+zoom*52
	var texture:=s.icon("barista-morning")
	var dims:=texture.get_size()
	var scale_wall:=maxf(w/dims.x,table_y/(dims.y*.603))
	var span:=Vector2(w,table_y)/scale_wall
	draw_texture_rect_region(texture,Rect2(0,0,w,table_y+2),Rect2(dims.x*.5-span.x*.5,dims.y*.603-span.y,span.x,span.y))
	scene=xform(origin,zoom)
	set_space(scene)
	var tilt:=p.head+sin(p.clock*1.7)*.009
	torso(t.cat,p.chin+Vector2(0,sin(p.clock*2)*2),tilt)
	set_space(Transform2D.IDENTITY)
	draw_texture_rect_region(texture,Rect2(0,table_y,w,h-table_y),Rect2(0,dims.y*.606,dims.x,dims.y*.39))
	draw_line(Vector2(0,table_y),Vector2(w,table_y),Color("#60341b"),3)
	draw_line(Vector2(0,table_y+4),Vector2(w,table_y+4),Color("#ffda8d"),4)
	set_space(scene)
	kit("mat",Vector2(0,185),1.12)
	var shadow_pos:=Vector2(p.now.x,MAT_CONTACT if presenting else 201)
	if p.job=="chillshot":shadow_pos.x=p.tip.x
	var shadow_alpha:=.27
	if p.job in RecipeStep.BATHS:
		var height:=p.now.y if p.job=="cool" else p.tip.y-78
		shadow_alpha*=smoothstep(5,120,height)*(1.0-p.bath_depth)
	if p.job=="shake":shadow_alpha*=smoothstep(68,193,p.now.y)
	ellipse(shadow_pos,49 if p.job=="chillshot" else (102 if presenting else 126),18,Color("#532711",shadow_alpha))
	arm(-1,p.left)
	arm(1,p.right)
	if presenting:
		glass.present(self,t.art,p.now,p.stage.x.length(),false,s.motion.u)
		_glints(p,s.motion.u)
	else:
		_station(p)
		_implement(p)
	glove(-1,p.left,.98,.09+tilt,p.glove_l)
	glove(1,p.right,.98,-.12+tilt+clampf(p.tool.get_rotation(),-.7,.7)*.19,p.glove_r)
	tap_point=scene*p.now
	set_space(Transform2D.IDENTITY)

func _present_pose(p: PrepPose,glass: DrinkGlass,u: float) -> void:
	var mug: bool=work.step.vessel=="mug"
	var ease:=smoothstep(0,PRESENT_SETTLED,u)
	# The contact is the centre of the foot, not the lower edge of the
	# artwork. The same reference is used on Mít's tray and the receipt.
	var foot:=glass.foot()-5
	var height:=foot-glass.bounds.position.y
	var scale_to:=minf(1.6 if mug else 1.36,(MAT_CONTACT-TOP_LIMIT)/height)
	var end:=Vector2(0,MAT_CONTACT-foot*scale_to)
	var at:=Vector2(-30,187 if mug else 193).lerp(end,ease)
	var factor:=lerpf(1.37 if mug else .96,scale_to,ease)
	p.w=work
	p.action="present"
	p.job=work.job
	p.kind=work.step.vessel
	p.dish=t.guest.dish
	p.clock=s.timer
	p.stage=xform(at,factor)
	var lift:=12.0*smoothstep(184,205,height)
	p.chin=Vector2(lerpf(-55,0,ease),-27-(18+lift)*ease)
	p.head=.034*sin(PI*ease)
	p.left=Vector2(-136,137) if mug else Vector2(-92,154)
	p.left=p.left.lerp(Vector2(-182 if mug else -135,160),ease)
	p.right=Vector2(161,95).lerp(Vector2(162 if mug else 135,160),ease)
	p.tool=Transform2D.IDENTITY
	p.glove_l=false
	p.glove_r=false

func _glints(p: PrepPose,u: float) -> void:
	for i in range(3):
		var f:=PrepPose.range01(u,.17+i*.11,.66+i*.12)
		if f<=0 or f>=1:continue
		var center_at:=p.now+Vector2(1 if i==1 else -1,0)*(158 if p.kind=="mug" else 134)
		center_at+=Vector2(-10*i,-114-36*(i%2)-34*f)
		var k:=sin(PI*f)*(14 if i<2 else 9)
		# Subpixel rays collapse onto the same vertex near the end of a flash.
		if k<.55:continue
		var rays:=PackedVector2Array()
		for j in range(8):
			rays.append(center_at+Vector2.UP.rotated(j*PI*.25)*k*(.26 if j%2 else 1.0))
		draw_colored_polygon(rays,SUN)
		ellipse(center_at,k*.41,k*.41,WHITE)

func _station(p: PrepPose) -> void:
	match p.kind:
		"shaker","blender","cup","measure","mug":
			contents.paint(self,p)
		"mill","coffee","jug":Coffee.paint(self,p)
		"pot":_tea(p)
		_:Oven.paint(self,p)

func _tea(p: PrepPose) -> void:
	var prev:=base
	var color:=Color("#ac5a27")
	for id: String in ["jasmine","leaves","hibiscus","oolong"]:
		if id in t.recipe.needs:color=Paint.tint(id)
	var ready:=p.job in ["tea_filter","cool"]
	var brewed:=1.0 if ready else (p.f if p.job=="steep" else 0.0)
	var liquid:=Color("#d3eae2").lerp(color,smoothstep(-.04,1.0,brewed))
	var fill:=1.0 if ready or p.job=="steep" else (p.received if p.job=="water" else 0.0)
	if p.job=="steep" and p.w.ms>p.w.high:liquid=liquid.darkened(.33)
	if p.job=="cool":Paint.ice_bath(self,p,false)
	if p.job=="tea_filter":kit("saucer",PrepPose.SAUCER,.51)
	set_space(prev*p.stage)
	kit("tea-glass",Vector2.ZERO)
	var line:=lerpf(68,-25,fill)
	var span:=0.0
	if fill>.002:
		var points:=PackedVector2Array()
		for i in range(21):
			var y:=lerpf(line,80,i/20.0)
			points.append(Vector2(sqrt(maxf(0.0,1.0-pow((y-10)/75,2)))*89,y))
		span=points[0].x
		for i in range(20,-1,-1):points.append(Vector2(-points[i].x,points[i].y))
		Paint.poly(self,points,liquid)
		ellipse(Vector2(0,line),span,11,liquid.lightened(.2))
		# Small eddies spread out from the submerged mesh, fade as the
		# whole infusion takes on its final colour and stop when paused.
		if p.job=="steep" and p.w.heating and not p.quiet and brewed<1:
			var density:=sin(PI*brewed)
			for i in range(9):
				var v:=fposmod(brewed*2.1+i*.39,1)
				var x:=(1 if i%2 else -1)*(12+34*v+6*sin(i*2.1+v*TAU))
				var point:=Vector2(x,2+44*v)
				ellipse(point,11+v*11,5+v*8,Color(color.darkened(.22),sin(v*PI)*density*.36))
			for i in range(8):
				var v:=fposmod(brewed*3.4+i*.61,1.0)
				ellipse(Vector2(54*sin(i*3.7),43-69*v),2+v,1+v,Color("#fff6dd",sin(PI*v)*.75))
		p.target=p.stage*Vector2(0,line)
	if p.job!="cool":
		var position_here:=Vector2(0,-55)
		if p.job=="tea_filter":position_here=p.stage.affine_inverse()*p.tip
		kit("tea-strainer",position_here,.87,0,Color(1,1,1,1-.42*fill*(1-p.f if p.job=="tea_filter" else 1)))
		var strength:=PrepPose.range01(p.u,.60,.821) if p.job=="leaves" else 1.0
		for i in range(roundi(14*strength)):
			var leaf:=position_here+Vector2((27+4*brewed)*sin(i*4.8),5*cos(i*2.4))
			if p.job=="steep" and p.w.running() and not p.quiet:leaf.y+=sin(i+p.w.ms*.003)*sin(PI*brewed)*3.6
			var tint:=Color("#476331") if i%3 else Color("#b5953e")
			ellipse(leaf,4.4+1.2*brewed,2.4+.5*brewed,tint.lerp(color.darkened(.49),brewed*.8))
		if "cinnamon" in t.recipe.needs and p.job!="leaves" and (p.job!="spice" or p.u>=.69):
			Paint.piece(self,"cinnamon",position_here,.87,-.39)
		if p.job=="water":p.target=p.rim
		if p.job=="tea_filter" and p.u>.28 and p.u<.685:
			var tip:=position_here+Vector2(0,72)
			for i in range(3):
				var v:=(p.u-.29-i*.105)/.15
				if v<0 or v>1 or tip.y>=line:continue
				var x:=(i-1)*8.0
				ellipse(tip+Vector2(x,(line-tip.y)*v*v),3,5,color.darkened(.24))
				if v>.74:ellipse(Vector2(x,line),24*v,5*v,Color(CREAM,1.0-v),2.5)
		if fill>.08 and p.job!="tea_filter":
			ellipse(Vector2(0,line),span,9,Color(liquid,.67))
	else:
		ellipse(p.lid,68,14,MINT)
		ellipse(p.lid-Vector2(0,8),17,8,GOLD)
		if p.f>.45:
			for i in range(9):
				var strength:=smoothstep(.45+i*.044,.65+i*.04,p.f)
				var pos:=Vector2(62*cos(i*3.75),-8+19*sin(i*2.43)+strength*7)
				ellipse(pos,2.9,4.2,Color("#e4faff",strength*.57))
	draw_polyline(PackedVector2Array([Vector2(-63,5),Vector2(-61,31),Vector2(-52,46)]),Color("#fff7e9ac"),6,true)
	var hot:=(1.0-smoothstep(.22,.95,p.f)) if p.job=="cool" else 1.0
	if fill>.01 and hot>.05 and not p.quiet:steam(Vector2(139,-63) if p.job=="cool" and p.f>.1 else Vector2(-36,-66),.91*hot)
	set_space(prev)
	if p.job=="cool":Paint.ice_bath(self,p,true)
	if p.job=="leaves":
		Paint.sprite(self,"scoop",p.tool)
		for i in range(14):
			var start:=p.tip+Vector2(17*sin(i*2.4),-5-i%3*4)
			var u:=PrepPose.range01(p.u,.39+i*.017,.60+i*.017)
			if u>=1:continue
			var to:=p.rim+Vector2(20*sin(i),0)
			ellipse(Vector2(lerpf(start.x,to.x,u),lerpf(start.y,to.y,u*u)),5,2.8,Color("#6a6727") if i%3 else Color("#9d6728"))

func _implement(p: PrepPose) -> void:
	match p.prop:
		"","grinder","espresso","grounds","tamp","leveler","rim_cloth","bean_cup","wand","tea_scoop","strainer","oven","hands":return
		"scoop":_spoon(p)
		"tongs":Oven.tongs(self,p)
		"pinch":
			if p.u<.69:
				if p.job=="spice":Paint.piece(self,"cinnamon",p.tip,1.04,-.39)
				elif p.kind=="cup":
					var angle:=lerp_angle(-.44,PrepPose.garnish_angle(p.ingredient),p.between(.15,.69))
					Paint.piece(self,p.ingredient,p.tip,1.01*p.stage.x.length(),angle)
				else:Paint.piece(self,p.ingredient,p.tip,.92,-.44)
		"sieve":_sieve(p)
		"roll":kit("roll",p.tip,.97)
		"squeeze":_squeeze(p)
		"bake_add":_bake_add(p)
		"stir","masher","whisk","wire","knife","brush","spatula","fork","zester":
			if p.job=="trim":Paint.Fruit.knife(self,p)
			else:Paint.sprite(self,p.prop,p.tool)
			_contact(p)
		_:
			_source(p)

func _source(p: PrepPose) -> void:
	var fluid:=contents.final_color if p.job in ["serve","decant"] else Paint.color(p.w.step,t.recipe)
	var width:=8.0
	var stream:=true
	match p.prop:
		"pour_shaker","pour_blender","pour_measure":
			contents.source(self,p,p.prop.trim_prefix("pour_"))
			width=13 if p.prop=="pour_blender" else 9
			if p.tipping and not p.manual_liquid:stream=false
		"shot":Coffee.pouring_shot(self,p)
		"tea-pot":_pour_tea(p,fluid)
		"matcha_bowl":
			_tilt_bowl(p,fluid,true)
			width=10
		"egg_bowl":
			_tilt_bowl(p,fluid,false)
			Paint.sprite(self,"spatula",p.paddle)
			width=8
		"glaze_spoon":
			kit("bowl",p.hopper,.58)
			var remaining:=1.0-.3*(p.count-int(p.action=="stroke")+p.between(.09,.20))
			ellipse(p.hopper,45*sqrt(remaining),10*sqrt(remaining),fluid)
			Paint.sprite(self,"scoop",p.tool)
			if p.fraction_left>.005:
				ellipse(p.tip-Vector2(0,2),19*sqrt(p.fraction_left),6*sqrt(p.fraction_left),fluid)
			width=5
		"return":
			contents.return_measure(self,p,fluid)
		"jug":
			Coffee.pitcher(self,p.tool,p.fraction_left,fluid,p.contact)
		"carton":
			var kind: String={"oats":"oats","coco":"coco","cream":"cream"}.get(p.ingredient,"milk")
			Paint.sprite(self,"carton-"+kind,p.tool)
		"bowl":
			fluid=Oven.batter_color(p.dish)
			_tilt_bowl(p,fluid,false)
			width=17
		"bottle-cream":
			Paint.sprite(self,p.prop,p.tool)
			width=12
			if p.job=="pipe":fluid=Color("#efb866")
		"bottle-honey","bottle-sugar","bottle-condensed":
			var tint: Color={"pandan":Color("#93e676"),"rose":Color("#ffa2bb")}.get(p.job,Color.WHITE)
			Paint.sprite(self,p.prop,p.tool,tint)
			width=5.5
		_:Paint.sprite(self,p.prop,p.tool)
	if p.prop in ["carton","pour_blender","pour_shaker","pour_measure","shot","kettle","tea-pot","soda","matcha_bowl"]:
		# End the jet inside the mouth of the receiving vessel, with
		# only a small lateral drift after the stream leaves the lip.
		var offset:=clampf(p.tip.x-p.rim.x-9,-p.radius*.6,p.radius*.6)
		if p.kind in ["pot","jug"]:offset=minf(12,offset)
		p.target.x=p.rim.x+offset
	if p.job in ["fill","pipe"]:p.target.x=p.tip.x
	if stream:
		var speck:=contents.seed_ink() if p.job in ["serve","decant"] else Color.TRANSPARENT
		Paint.pour(self,p.tip,p.target,fluid,width,p.flow,p.stream_start,p.stream_end,p.job not in ["fill","pipe","cream","drizzle"],speck)

func _tilt_bowl(p: PrepPose,fluid: Color,foamy: bool) -> void:
	Paint.sprite(self,"bowl",p.tool)
	if p.fraction_left<=.001:return
	# Work in counter coordinates so the tilted chawan empties toward
	# its lower lip. Empty ceramic remains visible after the last drop.
	var rim:=PackedVector2Array()
	for i in range(32):
		var a:=TAU*i/32.0
		rim.append(p.tool*Vector2(81*cos(a),-4+20*sin(a)))
	var line:=PourProfile.line_at(rim,p.fraction_left)
	var rest:=PourProfile.clip(rim,line)
	PourProfile.paint(self,rest,fluid)
	for i in range(33 if foamy else 11):
		var a:=i*2.4
		var pt:=p.tool*Vector2(68*cos(a),-4+14*sin(a))
		if pt.y>line+2:ellipse(pt,1.25+i%3*.54,1.0,Color("#dcec9a") if foamy else fluid.lightened(.30))
	if p.flow>.02:
		draw_line(p.tool*Vector2(-80,-4),p.tip,fluid,(7 if foamy else 14)*p.flow,true)

func _pour_tea(p: PrepPose, fluid: Color) -> void:
	Paint.sprite(self,"tea-glass",p.tool)
	var prev:=base
	set_space(prev*p.tool)
	ellipse(Vector2(0,-53),68,14,MINT)
	ellipse(Vector2(0,-61),17,8,GOLD)
	set_space(prev)
	if p.fraction_left<.001:return
	var curve:=PackedVector2Array()
	for i in range(29):
		var y:=lerpf(-54.0,84.0,i/28.0)
		var r:=sqrt(maxf(.01,1.0-pow((y-10)/77,2)))*89
		curve.append(p.tool*Vector2(r,y))
	for i in range(28,-1,-1):
		var y:=lerpf(-54.0,84.0,i/28.0)
		var r:=sqrt(maxf(.01,1.0-pow((y-10)/77,2)))*89
		curve.append(p.tool*Vector2(-r,y))
	PourProfile.paint(self,PourProfile.clip(curve,PourProfile.line_at(curve,p.fraction_left)),fluid)
	if p.flow>.02:
		var path:=PackedVector2Array([p.tool*Vector2(69,12),p.tool*Vector2(97,0),p.tool*Vector2(127,-34),p.tip])
		draw_polyline(path,fluid,5*p.flow,true)
	set_space(prev*p.tool)
	draw_polyline(PackedVector2Array([Vector2(-63,5),Vector2(-61,31),Vector2(-52,46)]),Color("#fff7e9ac"),6,true)
	set_space(prev)

func _spoon(p: PrepPose) -> void:
	var id:=p.ingredient
	var u:=p.u
	if p.measuring and p.action=="remove":
		_unload_spoon(p)
		if p.u<.58:
			var edge:=PackedVector2Array()
			for j in range(25):
				var a:=PI*j/24.0
				edge.append(p.stage*Vector2(p.radius*cos(a),-p.depth+14*sin(a)))
			draw_polyline(edge,COCOA,4,true)
			draw_polyline(edge,Color("#fff6cf"),1.8,true)
		return
	if p.job=="fruit":
		_fruit_spoon(p)
		return
	if id=="ice":
		kit("chill",p.hopper,.92)
	elif id=="pearls":
		kit("boba-bowl",p.hopper,.88)
	elif id=="cream":
		var top:=p.hopper-Vector2(0,77)
		kit("bowl",top,.76)
		kit("whipped",top,.86)
	else:
		var bin_top:=p.hopper-Vector2(0,77)
		kit("bowl",bin_top,.76)
		var fill:=Paint.tint(id)
		ellipse(bin_top,61,14,fill)
		if not p.sugar:
			for i in range(5):Paint.piece(self,id,bin_top+Vector2(sin(i*2.6)*40,-5-10*cos(i*2.4)),.70,i*.9)
		else:
			for i in range(18):ellipse(bin_top+Vector2(sin(i*2.6)*43,-6-8*cos(i*2.4)),4,3,fill.darkened(i%4*.08))
	Paint.sprite(self,"scoop",p.tool)
	if u<.115 or u>=.81:return
	if id=="cream":
		var blob:=p.tip-Vector2(0,4)
		var a:=PrepPose.range01(u,.47,.79)
		var size:=smoothstep(.115,.24,u)*(1.0-smoothstep(.66,.79,u))
		if size>.001:kit("whipped",blob.lerp(p.target,a*a),.42*size)
		return
	if p.sugar:
		var k:=1.0-smoothstep(.43,.68,u)
		if k>.01:ellipse(p.tip-Vector2(0,6),24*k,9*k,Paint.tint(id))
		for i in range(PrepPose.POWDER_GRAINS):
			var window:=PrepPose.powder_window(i)
			var a:=PrepPose.range01(u,window.x,window.y)
			if a<=0 or a>=1:continue
			var start:=p.tip+Vector2(12*sin(i),0)
			var pos:=start.lerp(p.target+Vector2(26*cos(i*1.7),0),a*a)
			draw_circle(pos,2+i%3,Paint.tint(id),true,-1,true)
		return
	var n:=PrepPose.pieces(id,p.job)
	for j in range(n):
		var window:=PrepPose.drop_window(j,n,false)
		var a:=PrepPose.range01(u,window.x,window.y)
		var start:=p.tool*Vector2(93+(j%2-.5)*25,(-18 if id=="ice" else -11)-12*floorf(j*.5))
		var stop:=p.target+Vector2((j%2-.5)*28,-5)
		var slot:=j
		var size:=.8
		if p.measuring:
			slot=(p.count-1)*n+j
			stop=p.stage*PrepPose.measure_slot(id,slot)
			size=Cups.piece_scale(id)*p.stage.x.length()
		if a<1:Paint.cascade(self,id,start,stop,a,slot,size)

## The portion in the bowl, on the spoon and in flight is one set of
## pieces. The glass (or pastry bowl) takes over at the end of each fall.
func _fruit_spoon(p: PrepPose) -> void:
	var id:=p.ingredient
	var in_glass:=p.kind in PrepPose.CUPS
	var n:=contents.fruit_pieces(id) if in_glass else 2
	var top:=p.hopper-Vector2(0,77)
	kit("bowl",top,.79)
	ellipse(top,61,14,Color("#985538"))
	ellipse(top+Vector2(0,3),58,10,Color("#eeb881"))
	Paint.sprite(self,"scoop",p.tool)
	var gather:=p.between(.105,.185)
	var scale:=Cups.piece_scale(id)*p.stage.x.length() if in_glass else .8
	for j in range(n):
		var window:=PrepPose.drop_window(j,n,false)
		if p.u>=window.y:continue
		var release:=PrepPose.range01(p.u,window.x,window.y)
		var row:=floorf(j/2.0)
		var side:=j%2-.5 if n!=3 or j<2 else 0.0
		var source:=top+Vector2(47*side,-8-20*row)
		var seat:=p.tool*Vector2(93-31*side,-13-19*row)
		var aim:=p.stage*contents.landing(p,id,j) if in_glass else p.target+Vector2(28*side,-5)
		var point:=source.lerp(seat,gather)
		point.x=lerpf(point.x,aim.x,release)
		point.y=lerpf(point.y,aim.y,release*release)
		# The spoon is mirrored. Use its upright axis to avoid a half-turn
		# the moment a slice is picked up.
		var spin:=lerpf(side*.53,.31*sin(j+1)+Vector2.DOWN.angle_to(p.tool.y),gather)
		spin=lerp_angle(spin,Cups.rest_angle(id,j) if p.kind=="cup" else sin(j*2.56),smoothstep(.04,1,release))
		if Paint.Fruit.PIECES.has(id):Paint.Fruit.flesh(self,id,point,scale,spin)
		else:Paint.piece(self,id,point,scale,spin)

func _unload_spoon(p: PrepPose) -> void:
	var bowl:=p.hopper-Vector2(0,73)
	kit("bowl",bowl,.74)
	var handle:=p.tool*Vector2(5,0)
	if p.right.distance_to(handle)>1:
		Paint.line(self,handle,p.right,13,Color("#d29558"))
	Paint.sprite(self,"scoop",p.tool)
	if p.u<PrepPose.UNLOAD_AT:return
	var gather:=p.between(PrepPose.UNLOAD_AT,.37)
	var release:=PrepPose.range01(p.u,.79,.96)
	if p.job=="cream":
		var start:=p.tip-Vector2(0,7)
		kit("whipped",start.lerp(bowl,release*release),.43*gather)
		return
	var n:=PrepPose.pieces(p.ingredient,p.job)
	for j in range(n):
		var slot:=p.count*n+j
		var from:=p.stage*PrepPose.measure_slot(p.ingredient,slot)
		var local:=Vector2(93+(j%2-.5)*26,-11-13*floorf(j*.5)) if n>1 else Vector2(93,-11)
		if p.ingredient=="ice":local.y=-18
		var carry:=from.lerp(p.tool*local,gather)
		var rest:=bowl+Vector2((j-(n-1)*.5)*22,-4+2*sin(j))
		Paint.cascade(self,p.ingredient,carry,rest,release,slot,Cups.piece_scale(p.ingredient)*p.stage.x.length())

func _sieve(p: PrepPose) -> void:
	Paint.sprite(self,"sieve",p.tool)
	var flour:=p.job=="flour"
	var col:=Paint.tint("flour" if flour else "powder")
	var fill:=p.sieve_left
	if fill>.01:
		var top:=p.tip-Vector2(0,4)
		ellipse(top,53*sqrt(fill),12*sqrt(fill),col)
		for i in range(12):
			var pt:=top+Vector2(38*sin(i*2.44),8*cos(i*4.78))*sqrt(fill)
			ellipse(pt,2.4,1.6,col.lightened(.22))
	if p.action not in ["stroke","scoop"]:return
	for i in range(PrepPose.SIEVE_GRAINS):
		var times:=PrepPose.grain_window(i)
		if p.u<times.x or p.u>=times.y:continue
		var a:=PrepPose.range01(p.u,times.x,times.y)
		var x:=cos(i*1.37)
		# Once released a grain must not follow the moving wrist.
		var start:=p.sieve_at(times.x)+Vector2(40*x,36-10*x*x)
		var end:=p.target+Vector2((55 if flour else 43)*x,5*sin(i*2.44))
		var pt:=Vector2(lerpf(start.x,end.x,a),lerpf(start.y,end.y,a*a))
		draw_circle(pt,1.45+i%3*.58,col,true,-1,true)

func _squeeze(p: PrepPose) -> void:
	Paint.Fruit.squeeze(self,p)
	var col:=Paint.color(p.w.step,t.recipe)
	if p.job=="kumquat":
		# Rest the strainer across both sides of the open shaker. Juice
		# crosses the mesh, but the pips stay behind.
		var mesh:=p.rim-Vector2(0,4)
		var outlet:=mesh+Vector2(0,40)
		kit("sieve",mesh,1.08)
		for i in range(floori(p.received*3)):
			ellipse(mesh+Vector2(-18+12*i,4*sin(i*4)),3.8,2.2,CREAM)
		Paint.pour(self,p.tip,mesh,col,6,p.flow,minf(1,p.stream_start*2),minf(1,p.stream_end*2),false)
		Paint.pour(self,outlet,p.target,col,4.5,p.flow,maxf(0,p.stream_start*2-1),maxf(0,p.stream_end*2-1))
	else:
		Paint.pour(self,p.tip,p.target,col,6,p.flow,p.stream_start,p.stream_end)

func _contact(p: PrepPose) -> void:
	if p.prop in ["knife","zester","brush","fork","spatula"]:return
	var liquid:=contents.top_color if p.kind in PrepPose.CUPS else CREAM
	if p.kind in PrepPose.CUPS and contents.pulp!="":liquid=Paint.tint(contents.pulp)
	if p.kind=="mug":liquid=contents.mug_color
	if p.job=="sesame":liquid=Paint.tint("sesame")
	if p.job=="mash" and p.kind=="bowl":liquid=Paint.tint("banana")
	if p.job in ["beat","beat_wash","cream_butter","mix","froth"]:liquid=CREAM
	if p.job=="whisk":liquid=Paint.WHISKED_MATCHA
	var contact:=p.tip
	if p.kind in PrepPose.CUPS and p.prop in ["masher","stir"]:
		contact=p.immersion
		var mask:=contents.top_color if contents.top_color.a>.1 else liquid
		var span:=p.tip.y-contact.y
		if span>3:
			draw_line(contact,p.tip,Color(mask,.52),13,true)
			ellipse(p.tip,17 if p.prop=="stir" else 30,14,Color(mask,.6))
		if p.prop=="masher" and p.tip.y<p.surface.y-6:return
		if p.prop=="masher":
			var compress:=absf(sin(p.turn))
			ellipse(p.tip+Vector2(0,4),32,5,Color(liquid,.22+.6*compress))
	if p.action=="stroke":
		if p.job=="whisk":
			ellipse(contact,29,6,Color("#849933a5"))
			if p.matcha_foam>.01:ellipse(contact,32,7,Color("#f1f9bb",p.matcha_foam*.67),2)
			return
		ellipse(contact,23,5,Color(liquid,.59))
		ellipse(contact,29,8,Color("#fff8d8b0"),2)

func _bake_add(p: PrepPose) -> void:
	if p.job in ["egg","crack"]:
		var gap:=36*p.between(.31,.66)
		var start:=p.tip-Vector2(0,16*p.between(.55,.93))
		if p.u<.32:
			ellipse(start,31,23,COCOA)
			ellipse(start,28,20,Color("#eeaf78"))
			ellipse(start+Vector2(-3,-5),25,14,Color("#ffd59c"))
			ellipse(start+Vector2(-12,-10),7,3,CREAM)
			if p.u>.22:
				draw_polyline(PackedVector2Array([start+Vector2(-2,-22),start+Vector2(3,-11),start+Vector2(-3,2),start+Vector2(5,20)]),COCOA,2.5,true)
		else:
			for dir: float in [-1.0,1.0]:
				var seam:=start+Vector2(dir*gap,0)
				var shell:=PackedVector2Array()
				for j in range(17):
					var a:=PI*(j/16.0-.5)
					shell.append(seam+Vector2(31*dir*cos(a),22*sin(a)))
				shell.append_array(PackedVector2Array([seam+Vector2(6*dir,10),seam+Vector2(-1*dir,4),seam+Vector2(5*dir,-6),seam+Vector2(-2*dir,-13)]))
				Paint.poly(self,shell,Color("#ffcd90"),COCOA,2.6)
				ellipse(seam+Vector2(14*dir,-9),7,4,CREAM)
		if p.u>.42 and p.u<.79:
			var u:=PrepPose.range01(p.u,.42,.79)
			var yolk:=p.tip.lerp(p.surface,u*u)
			draw_line(p.tip,yolk,Color("#fff4c8c0"),12,true)
			ellipse(yolk,14,13,GOLD)
	elif p.job=="transfer":
		# Tip the same saucepan used on the stove. The spoon pulls the
		# cooked paste over its lip before the mound settles in the bowl.
		var prev:=base
		set_space(prev*p.tool)
		Paint.line(self,Vector2(-83,10),Vector2(-150,-7),17,TAN)
		box(center(Vector2(0,27),192,70),Color("#78868a"),25,Color("#485363"),4)
		ellipse(Vector2.ZERO,99,25,Color("#485363"))
		ellipse(Vector2.ZERO,93,21,Color("#cedada"))
		ellipse(Vector2.ZERO,88,17,Color("#565c61"))
		set_space(prev)
		var scrape:=p.between(.16,.54)
		var spatula:=p.tool*Vector2(-32+106*scrape,1)
		var lump:=(p.tool*Vector2(0,0)).lerp(p.tip,scrape)
		var fall:=p.between(.54,.82)
		lump=lump.lerp(p.surface,fall*fall)
		var size:=1-p.between(.73,.86)
		if size>.01:
			ellipse(lump,42*size,19*size,Color("#ca8544"))
			ellipse(lump-Vector2(1,3),39*size,15*size,Color("#ffd382"))
		var tool:=PrepPose.attach(spatula,Vector2(0,141),.83,1.07)
		Paint.sprite(self,"spatula",tool)
	elif p.u<.78:
		var u:=PrepPose.range01(p.u,.45,.78)
		Paint.piece(self,p.ingredient,p.tip.lerp(p.surface,u*u),1.2,u)
