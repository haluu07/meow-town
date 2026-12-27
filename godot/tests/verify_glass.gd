extends "res://tests/verify_play.gd"
## Compare the last deposit in the actual counter renderer to a clean
## reconstruction on the table. Timed input is exercised in verify_prep.
class Pair extends CafePaint:
	var active:=DrinkGlass.new()
	var live:=PrepPose.new()
	var finished: DrinkGlass
	var strokes: Array=[]
	var on_table:=false
	var bounds: Rect2
	var sample_name: String
	var ticket: CounterTicket

	func prepare(id: String,n: int) -> void:
		on_table=false
		ticket=CounterTicket.new(m,maxi(n,0))
		if n<0 or ticket.guest.dish!=id:ticket.substitute(id)
		ticket.open_task(ticket.jobs.size()-1)
		var w:=ticket.work
		strokes=m.data.guides[w.step.motif].duplicate(true) if w.method=="draw" else []
		sample_name=id+" #"+str(n)
		live=PrepPose.new()
		live.w=w
		live.job=w.job
		live.kind=w.step.vessel
		live.dish=id
		live.ingredient=w.ingredient
		live.radius=PrepPose.CUP_RADIUS
		live.depth=PrepPose.CUP_DEPTH
		live.stage=Transform2D.IDENTITY
		live.quiet=true
		live.count=w.goal
		live.tipping=w.portions
		live.u=1
		live.received=1
		live.f=1
		active.resolve(ticket,live)
		finished=finished_drink(id,n)
		queue_redraw()

	func _draw() -> void:
		if not finished:return
		if not get_viewport().transparent_bg:
			draw_rect(get_viewport_rect(),Color("#f6d497"))
		var k:=1.5
		var anchor:=Vector2(160,337)
		if on_table:
			bounds=finished.present(self,strokes,anchor,k,false)
		else:
			set_space(xform(anchor,k))
			active.paint(self,live,strokes)
			set_space(Transform2D.IDENTITY)

var gallery:=Pair.new()
var pixels:=0
var recipes:=0
var rounds:=0

func _one(id: String,n: int,show: bool) -> void:
	gallery.prepare(id,n)
	var label:=gallery.sample_name
	var glass:=gallery.finished
	var live:=gallery.active
	var jobs:=gallery.ticket.jobs
	_check(glass.serving.kind==gallery.live.kind,label+" same vessel")
	_check(is_equal_approx(glass.level,DrinkGlass.LEVELS[gallery.live.kind]),label+" headroom "+str(glass.level))
	_check(glass.layers==live.layers and glass.colors==live.colors,label+" layer volumes and colours")
	_check(glass.bits==live.bits and glass.cream==live.cream and glass.syrup==live.syrup,label+" pieces and toppings")
	_check(glass.pour_drift==live.pour_drift and glass.pour_depth==live.pour_depth,label+" same pour path")
	_check(glass.mug_color==live.mug_color and glass.salted==live.salted,label+" foam and milk")
	_check(glass.cached_jobs==jobs and s.drinks.size()<=32,label+" bounded replay")
	var ice:=0
	var boba:=0
	var toppings:=0
	for step: Dictionary in jobs:
		if step.job=="ice" and step.vessel!="blender":ice+=step.goal*2
		if step.job=="pearls":boba+=step.goal*4
		if step.job in PrepPose.TOPPINGS:toppings+=1
	_check(is_equal_approx(glass.ice_stack,ice),label+" fresh cubes")
	for bit: Dictionary in glass.bits:
		if bit.id=="ice":ice-=bit.n
		if bit.id=="pearls":boba-=bit.n
		if bit.job in PrepPose.TOPPINGS:toppings-=1
	_check(ice==0 and boba==0 and toppings==0,label+" servings and toppings")
	if glass.serving.kind=="cup":
		var p:=glass.serving
		for bit: Dictionary in glass.bits:
			if bit.id not in ["ice","pearls"]:continue
			var seats: Array[Vector2]=[]
			for j in range(bit.n):
				var seat:=glass.landing(p,bit.id,j)
				_check(seat.is_equal_approx(live.landing(gallery.live,bit.id,j)),label+" same resting position after serving")
				_check(glass.glass_angle(bit.id,j)==live.glass_angle(bit.id,j),label+" same ice and pearl rotation")
				var size:=DrinkGlass.piece_scale(bit.id)*DrinkGlass.rest_scale(bit.id,j)
				var radius:=size*(19 if bit.id=="pearls" else 26)
				_check(absf(seat.x)+radius<=DrinkGlass.Ware.radius(glass.form,-seat.y/p.depth),label+" "+bit.id+" stays in side walls")
				_check(seat.y+radius<7 and seat.y-radius>=-p.depth-12,label+" "+bit.id+" clear of rim and base")
				for other: Vector2 in seats:_check(seat.distance_to(other)>.98*radius,label+" distinct portions")
				seats.append(seat)
		# The same wall has to contain direct scoops before milk is poured.
		if glass.ice_stack>0 and glass.salted==0 and glass.shaker_ice==0:
			var fill:=glass.level
			glass.level=0
			for j in range(int(glass.ice_stack)):
				var dry:=glass.landing(p,"ice",j)
				var radius:=DrinkGlass.piece_scale("ice")*DrinkGlass.rest_scale("ice",j)*26
				_check(absf(dry.x)+radius<=DrinkGlass.Ware.radius(glass.form,-dry.y/p.depth),label+" cubes within glass before pouring")
			glass.level=fill
	rounds+=1
	if not show or not captures or stopped:return
	await _frame(2)
	await RenderingServer.frame_post_draw
	# Redraw at exactly the same pixel origin. Comparing two halves of a
	# wide viewport introduces rounding differences in sub-pixel strokes.
	var a:=view.get_texture().get_image()
	gallery.on_table=true
	gallery.queue_redraw()
	await _frame(2)
	await RenderingServer.frame_post_draw
	var b:=view.get_texture().get_image()
	_check(a.get_data()==b.get_data(),label+" worktop and table pixels differ")
	pixels+=view.size.x*view.size.y
	_check(view.get_visible_rect().encloses(gallery.bounds),label+" placement in frame")
	if view.transparent_bg:
		var crop:=b.get_used_rect()
		_check(crop.has_area() and Rect2i(Vector2i.ONE,view.size-Vector2i(2,2)).encloses(crop),label+" unclipped icon")
	_check(b.save_png(out_dir.path_join(id+".png"))==OK,label+" capture")

# Reuse the same cup and mutate a stroke in place, as practice does.
# A save round-trip must reproduce the original pixels after a second design.
func _redraw_art(lines: Array) -> PackedByteArray:
	gallery.strokes=lines
	gallery.queue_redraw()
	await _frame(2)
	await RenderingServer.frame_post_draw
	return view.get_texture().get_image().get_data()

func _art_cache() -> void:
	gallery.prepare("heart-latte",-1)
	gallery.on_table=true
	var art: Array=[[[-40,30],[3,-60],[40,47]]]
	var first:=await _redraw_art(art)
	var restored: Array=JSON.parse_string(JSON.stringify(art))
	art[0][1][1]=54
	var second:=await _redraw_art(art)
	_check(first!=second,"same cup, mutated stroke updates the drawing")
	_check(first==await _redraw_art(restored),"restored milk strokes")
	var plain:=await _redraw_art([])
	_check(plain!=first and plain!=second,"next ticket: no stale design")
	_check(second==await _redraw_art(art),"switch back to second design")
	# All six designs need negative space when seen from table height.
	var patterns:=out_dir.path_join("latte")
	DirAccess.make_dir_recursive_absolute(patterns)
	for motif: String in s.menu.data.patterns:
		var lines: Array=s.menu.data.guides[motif]
		await _redraw_art(lines)
		var mask:=gallery.finished.foam_mask.get_image()
		var area:=mask.get_used_rect()
		var opaque:=0
		for y in range(area.position.y,area.end.y):
			for x in range(area.position.x,area.end.x):
				if mask.get_pixel(x,y).a>.5:opaque+=1
		_check(opaque>area.get_area()*.06 and opaque<area.get_area()*.55,motif+" milk coverage "+str(float(opaque)/area.get_area()))
		var frame:=view.get_texture().get_image()
		_check(frame.save_png(patterns.path_join(motif+".png"))==OK,motif+" side view")

func _run() -> void:
	view.size=Vector2i(320,400)
	view.transparent_bg=args.has("icons")
	s=CafeSession.new()
	s.canvas=Vector2(view.size)
	s.zoom=1.0
	gallery.bind(s)
	view.add_child(gallery)
	out_dir=out_dir.path_join("icons" if view.transparent_bg else "glass")
	DirAccess.make_dir_recursive_absolute(out_dir)
	var menu:=s.menu
	for id: String in menu.data.dishes:
		if menu.data.barMenu[id].zone=="oven":continue
		await _one(id,-1,true)
		recipes+=1
		if stopped:return
		for v in range(3):
			await _one(id,menu.first(9)+v,false)
			if stopped:return
	for n in range(menu.data.visits.size()*3):
		var id: String=menu.visit(n).dish
		if menu.data.barMenu[id].zone!="oven":await _one(id,n,false)
		if stopped:return
	if captures:await _art_cache()
	_check(recipes==48 and rounds>270,"full menu, replacements and custom amounts")
	if stopped:return
	print("MEOW_GLASS_OK ",mode," ",recipes," drinks, ",rounds," tickets, ",passed," checks, ",pixels," identical pixels")
	get_tree().quit(int(stopped))
