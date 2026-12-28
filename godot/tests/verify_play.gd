extends Node
## A real scene, isolated archive and mouse/touch events at painted hit areas.
## Run with --fixed-fps 12 res://tests/verify_play.tscn -- <mode> [snap] [short]
const Game=preload("res://scripts/cafe.gd")
var game: Game
var s: CafeSession
var view:=SubViewport.new()
var mode:="desktop"
var touch:=false
var captures:=false
var quick:=false
var save_dir:=""
var out_dir:=""
var passed:=0
var stopped:=false
var args:=OS.get_cmdline_user_args()
var grabbed: Dictionary={}
var started_at:=0

func _ready() -> void:
	# The fixture drives a SubViewport. A background runner must not take
	# focus from a player or another suite and interrupt their scene.
	if DisplayServer.get_name()!="headless":get_window().set_flag(Window.FLAG_NO_FOCUS,true)
	started_at=Time.get_ticks_msec()
	if not args.is_empty():mode=args[0]
	touch=mode in ["portrait","phonepic","landscape","tablet","square","narrow","fold","ultrawide"]
	captures=args.has("snap") and DisplayServer.get_name()!="headless"
	quick=args.has("short")
	view.size={"portrait":Vector2i(390,844),"landscape":Vector2i(844,390),"tablet":Vector2i(768,1024),"square":Vector2i(720,700),"laptop":Vector2i(1366,768),"narrow":Vector2i(320,568),"fold":Vector2i(700,625),"ultrawide":Vector2i(944,388)}.get(mode,Vector2i(1280,720))
	view.disable_3d=true
	# Match the visible game area of the phone screenshot, excluding Safari bars.
	if mode=="phonepic":view.size=Vector2i(588,966)
	view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	add_child(view)
	out_dir=ProjectSettings.globalize_path("res://../tmp/godot/qa/"+mode+"/").simplify_path()
	save_dir=out_dir.path_join("save-"+str(OS.get_process_id())+"-"+str(Time.get_ticks_usec()))
	DirAccess.make_dir_recursive_absolute(save_dir)
	call_deferred("_run")

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>260000:_check(false,"play watchdog")

func _frame(n: int=1) -> void:
	for i in range(n):await get_tree().process_frame

# Timed recipes can last several seconds at any sampling rate. Bound each
# wait by game time and still assert the actual phase, window and input.
func _budget(seconds: float) -> int:
	return ceili(seconds/maxf(.001,get_process_delta_time()))+4

# Watch the actual handoff and scene transition. A fixed number of frames
# makes the driver try to serve twice on faster displays.
func _wait_for_cleaning() -> void:
	var extra:=(CafeDining.CLEAN_TIME+CafeDining.RETURN_TIME)*s.wipe_queue.size()
	for i in range(_budget(CafeDining.CLEAN_TIME+extra+.65)):
		if not s.wipe_busy:break
		await _frame()
	_check(not s.wipe_busy,"all selected trays collected and surfaces clean")
	await _frame(2)

func _wait_for_phase(phase: String) -> void:
	for i in range(_budget(3.2)):
		if s.shift.night.phase==phase:break
		await _frame()
	_check(s.shift.night.phase==phase,"night reaches "+phase)
	await _frame(2)

func _check(value: bool,why: String) -> bool:
	if value:
		passed+=1
		return true
	if not stopped:
		stopped=true
		if s:
			print("FAILED VIEW ",s.book," ",s.current.number," ",s.current.phase," ",s.current.work.job if s.current.work else ""," at ",s.current.foot," office ",s.shift.stock.phase," actions ",s.actions.map(func(a: Dictionary)->String:return a.key+"="+str(a.arg)))
		push_error("MEOW_PLAY_FAIL "+mode+" "+why)
		get_tree().quit(1)
	return false

func _snap(name_tag: String) -> void:
	if not captures or grabbed.has(name_tag):return
	grabbed[name_tag]=true
	await RenderingServer.frame_post_draw
	var img:=view.get_texture().get_image()
	_check(img!=null and img.save_png(out_dir.path_join(name_tag+".png"))==OK,"screenshot "+name_tag)

func _new_game() -> Game:
	return Game.new()

func _load_game() -> void:
	if game:
		game.queue_free()
		await _frame(2)
	game=_new_game()
	game.save_path=save_dir
	game.touch_override=int(touch)
	game.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	view.add_child(game)
	s=game.s
	s.music=false
	s.sound=false
	await _frame(4)
	_check(game.active and game.size==Vector2(view.size),"scene size")
	_check(s.saved,"archive healthy")

func _pointer(p: Vector2,down: bool) -> void:
	if touch:
		var e:=InputEventScreenTouch.new()
		e.position=p*s.zoom
		e.index=0
		e.pressed=down
		game._input(e)
	else:
		var e:=InputEventMouseButton.new()
		e.position=p*s.zoom
		e.button_index=MOUSE_BUTTON_LEFT
		e.pressed=down
		game._input(e)

func _drag(p: Vector2) -> void:
	if touch:
		var e:=InputEventScreenDrag.new()
		e.position=p*s.zoom
		e.index=0
		game._input(e)
	else:
		var e:=InputEventMouseMotion.new()
		e.position=p*s.zoom
		e.button_mask=MOUSE_BUTTON_MASK_LEFT
		game._input(e)

func _key(code: int,down: bool) -> void:
	var e:=InputEventKey.new()
	e.keycode=code as Key
	e.pressed=down
	game._input(e)

func _find(key: String, arg: Variant=null, last:=true) -> Dictionary:
	for n in range(s.actions.size()):
		var a: Dictionary=s.actions[-1-n if last else n]
		if a.key!=key or (arg!=null and arg!=a.arg):continue
		var visible: Rect2=a.area.intersection(Rect2(Vector2.ZERO,s.canvas))
		if visible.size.x<6 or visible.size.y<5:continue
		for offset: Vector2 in [Vector2.ZERO,Vector2(0,.26),Vector2(0,-.26),Vector2(.3,0),Vector2(-.3,0)]:
			var p:=visible.get_center()+visible.size*offset
			var top:=s.hit(p)
			if top.get("key")==key and top.arg==a.arg:return {"p":p,"row":a}
	return {}

func _tap(key: String,arg: Variant=null) -> void:
	var a:=_find(key,arg)
	if not _check(not a.is_empty(),"cannot reach "+key+"="+str(arg)):
		await _frame(2)
		return
	_pointer(a.p,true)
	_pointer(a.p,false)
	await _frame(2)

func _walk(id: String) -> void:
	var t:=s.current
	var before:=s.shift.sequence
	var loc:=_find("place",id)
	if not loc.is_empty():
		await _tap("place",id)
		for i in range(85):
			if s.shift.sequence!=before:break
			await _frame()
		_check(s.shift.sequence!=before,"tap travel to "+id)
	else:
		for i in range(90):
			if t.near()==id:break
			var goal: Vector2=t.stop_at(id).at
			var d:=goal-t.foot
			if t.phase!="stock" and t.foot.y>FloorPlan.TILL_TOP and goal.x<FloorPlan.TILL_EDGE:d.x=0
			var axis:=(d/FloorPlan.SPEED*9.0).limit_length()
			if touch:
				var stick:=_find("stick")
				if not _check(not stick.is_empty(),"touch pad"):return
				var center: Vector2=stick.row.arg[0]
				_pointer(center,true)
				_drag(center+axis*float(stick.row.arg[1])*.86)
				await _frame()
				_pointer(center,false)
			else:
				var key:=KEY_D if axis.x>0 else KEY_A
				if absf(d.y)>absf(d.x):key=KEY_S if axis.y>0 else KEY_W
				_key(key,true)
				await _frame()
				_key(key,false)
		_check(t.near()==id,"manual travel to "+id)
		await _frame()
		await _tap("use")
	await _frame(2)

func _next_supply(t: CounterTicket) -> String:
	# A drawer stays open for all of its ingredients. They need not be
	# adjacent on the recipe slip (for example taro and pearls).
	for id: String in t.recipe.needs:
		if id in t.tray:continue
		if s.book!="cabinet" or t.opened==s.menu.cabinet_of[id]:return id
	return ""

func _lift_cup(up: bool=true) -> void:
	var a:=_find("handle" if s.current.work.method=="draw" else "dose")
	if not _check(not a.is_empty(),"cup or handle is reachable"):return
	var p: Vector2=a.p
	var path:=Vector2(2,-56 if up else 56)
	_pointer(p,true)
	for fraction: float in [.3,.67,1.0]:_drag(p+path*fraction)
	_pointer(p+path,false)
	await _frame(2)

func _swing() -> void:
	var a:=_find("swipe")
	if not _check(not a.is_empty(),"tool is reachable"):return
	var p: Vector2=a.p
	var w:=s.current.work
	var end:=p
	_pointer(p,true)
	if w.method=="circle":
		var radius:=minf(65.0,minf(p.y,s.canvas.y-p.y)-6)
		for i in range(17):
			end=p+Vector2.RIGHT.rotated(i*TAU/16)*radius
			_drag(end)
	else:
		var vertical:=w.job in ["trim","cut","layers","triangles","roll","trim_butter"] or (w.job=="shake" and args.has("upright"))
		var path:=(Vector2.DOWN if vertical else Vector2.RIGHT)*(-1 if w.direction==1 else 1)
		for length: int in [16,37,66]:
			end=p+path*length
			_drag(end)
	_pointer(end,false)
	await _frame(2)

func _transfer(key: String,w: RecipeStep) -> void:
	var sweep:=w.job in ["wipe_rim","flour"]
	if not args.has("drag") or not (s.drop_target.has_area() or sweep):
		await _tap(key)
		return
	var before:=s.shift.sequence
	var tool:=_find(key)
	if not _check(not tool.is_empty(),"missing "+key+" for "+w.job+" before drag"):return
	var source: Vector2=tool.p
	# A forgiving area spans the wand and towel. Start on the actual
	# cloth so the replay works even with a thumb at the end of the tool.
	if w.job=="wipe_wand" or sweep:
		var bench: CafeBench=game.practice if game.practice and game.practice.visible else game.bench
		source=bench.scene*bench.pose.tip
	var dest:=s.drop_target.get_center()
	if sweep:dest=source+Vector2(-48 if w.count%2==0 else 48,0)
	_pointer(source,true)
	for alpha: float in [.27,.57,.82,1.0]:_drag(source.lerp(dest,alpha))
	_check(s.shift.sequence==before and s.carrying_tool,"no early deposit "+w.job)
	# Keep a preview on screen for the frame sampler before releasing.
	if args.has("proof") and w.job in ["beans","filter","cool","chillshot","knock","wipe_wand","wipe_rim","flour","egg","crack","egg_paste"]:await _frame(2)
	_pointer(dest,false)
	await _frame(2)

func _work(w: RecipeStep,wrong: bool=false) -> void:
	var before:=s.shift.sequence
	await _snap("bench-"+w.job)
	match w.method:
		"stroke","circle":await _swing()
		"press","pour","pulse":
			var a:=_find("hold")
			if not _check(not a.is_empty(),"hold pad"):return
			_pointer(a.p,true)
			_check(s.held,"down starts hold")
			for i in range(_budget(w.cap/1000.0+1.0)):
				if w.ms>=w.target:break
				await _frame()
			_check(w.band()=="good","release in range "+w.job)
			await _snap("hold-"+w.job)
			_pointer(a.p,false)
			await _frame(2)
		"oven","steep":
			await _transfer("heat",w)
			for i in range(_budget(w.cap/1000.0+1.0)):
				if w.ms>=w.target:break
				await _frame()
			_check(w.heating and w.band()=="good","heating")
			await _snap("hot-"+w.job)
			await _transfer("heat",w)
		"scoop","place":
			var amount:=w.goal
			if wrong and w.portions:amount=1 if w.goal!=1 else 2+s.current.portion_misses
			if w.portions and w.count>=amount:await _lift_cup(w.count==amount)
			else:await _transfer(w.method,w)
		"draw":
			for line: Array in w.guide:
				var p:=Vector2.ZERO
				var first:=true
				for xy: Array in line:
					p=s.pen_center+Vector2(xy[0],xy[1])*s.pen_radius*.01
					if first:_pointer(p,true)
					else:_drag(p)
					first=false
				_pointer(p,false)
			await _frame(2)
			_check(w.grade>=w.min_art,"draw guide by hand")
			await _snap("art")
			await _lift_cup()
	_check(s.shift.sequence>before,"registered work "+w.job)
	for i in range(_budget(10.0)):
		if not s.motion.closing:break
		await _frame()
	_check(not s.motion.closing,"finish motion "+w.job)

func _overview() -> void:
	await _snap("entrance")
	await _tap("settings")
	_check(not s.quiet,"motion enabled by default")
	await _tap("toggle","quiet")
	_check(s.quiet,"motion opt in")
	await _snap("settings")
	await _tap("toggle","quiet")
	await _tap("back")
	await _tap("help")
	await _snap("help")
	await _tap("page",1)
	await _tap("back")
	await _tap("start")
	await _snap("till")
	await _tap("pause")
	await _snap("pause")
	await _tap("staff")
	await _tap("cat","sua")
	await _tap("outfit",2)
	await _snap("staff")
	await _tap("back")
	await _tap("guide")
	await _snap("guide")
	for page in range(s.page_count):
		if not _find("detail","peach").is_empty():break
		await _tap("page",1)
	await _tap("detail","peach")
	await _snap("recipe")
	await _tap("back")
	await _tap("back")
	await _tap("stockbook")
	await _snap("stockbook")
	await _tap("back")
	await _tap("back")
	_check(s.book=="" and s.entered,"returned to shift")

func _monitor_visible() -> void:
	var display:=game.floor_view.world*CafeFloor.DISPLAY
	_check(Rect2(Vector2.ZERO,s.canvas).encloses(display),"whole monitor on screen")
	for dx: float in [.08,.5,.92]:
		for dy: float in [.08,.5,.92]:
			var hit:=s.hit(display.position+display.size*Vector2(dx,dy))
			_check(hit.get("key")=="place" and hit.get("arg")=="screen","no occlusion at monitor %s / %s"%[dx,dy])

func _mistake_trip() -> void:
	_check(s.current.needs_help(),"two misses trigger travel hint")
	await _snap("hint")
	await _load_game()
	_check(game.loaded and s.current.portion_misses==2 and s.current.needs_help(),"two misses survive reload")
	_check(s.clothing.get("sua")==2,"outfit survives the first JSON reload")
	await _snap("resume")
	await _tap("start")
	var shortcut:=_find("notes",null,false)
	_check(not shortcut.is_empty() and shortcut.row.label==s.menu.text("Xem đơn","Orders"),"clear order-screen shortcut")
	await _tap("notes")
	_check(s.current.phase=="review" and s.current.seeking and s.book=="" and not s.current.can_read(),"must walk before reading")
	for i in range(100):
		if s.book=="monitor":break
		var display:=game.floor_view.world*CafeFloor.DISPLAY
		if Rect2(Vector2.ZERO,s.canvas).encloses(display) and (s.current.foot.x>960 or i>18) and not grabbed.has("to-monitor"):
			_monitor_visible()
			await _snap("to-monitor")
		await _frame()
	_check(s.current.can_read() and s.book=="monitor" and not s.current.needs_help(),"real wall reader")
	await _frame(2)
	await _snap("monitor")
	await _tap("close")
	_monitor_visible()
	await _snap("return")
	_check(not _find("return_station").is_empty(),"return shortcut visible")
	await _tap("place","screen")
	_check(s.book=="monitor","reread by directly tapping screen")
	await _tap("close")
	if touch:await _tap("use")
	else:
		_key(KEY_E,true)
		_key(KEY_E,false)
	for i in range(100):
		if s.current.phase=="make":break
		await _frame()
	_check(s.current.phase=="make" and s.current.full() and s.current.work.count==3,"return to the same three scoops")
	await _frame(2)

func _forecast_ice() -> void:
	# Order fresh ice for another fruit tea but leave jasmine off the order.
	_check("ice" in s.shift.stock.needs_list(),"tomorrow needs fresh ice")
	for page in range(s.page_count):
		if not _find("forecast","ice").is_empty():break
		await _tap("page",1)
	await _tap("forecast","ice")

func _office() -> void:
	var room:=s.shift.room
	var st:=s.shift.stock
	await _snap("sunset")
	await _tap("room")
	await _snap("cleaning")
	while room.dirty()>0 and not stopped:
		await _tap("clean",room.find_status("dirty"))
		await _wait_for_cleaning()
	await _tap("back")
	await _snap("dusk")
	_check(_find("close_day").is_empty(),"cannot close before order")
	await _tap("warehouse")
	await _snap("office")
	_check(st.phase=="walk" and not st.near_desk() and _find("computer").is_empty(),"no remote computer")
	await _tap("desk")
	for i in range(85):
		if st.phase=="seated":break
		await _frame()
	_check(st.phase=="seated" and st.foot==st.DESK,"sit at desk")
	await _frame(2)
	await _snap("seated")
	await _tap("computer")
	await _snap("orders")
	await _tap("launches")
	await _snap("new-items")
	var preview: String=s.keyboard_choices()[0].arg
	await _tap("detail",preview)
	_check(s.book=="recipe" and s.detail==preview and _find("practise").is_empty(),"preview tomorrow's recipe without practising locked items")
	await _snap("new-recipe")
	await _tap("back")
	await _tap("back")
	await _tap("office_tab",1)
	await _snap("all-stock")
	await _tap("office_tab",0)
	var item:="ice"
	var cash:=s.shift.coins
	await _forecast_ice()
	_check(s.book=="forecast" and s.detail==item and _find("submit").is_empty() and _find("check_order").is_empty(),"forecast is an isolated worksheet")
	await _snap("forecast-before")
	var stock_before:=st.projected(item)
	var needed:=st.short_cost()
	await _tap("add_pack",item)
	_check(st.projected(item)==stock_before+int(st.goods[item].pack) and st.short_cost()==needed-int(st.goods[item].price),"live pack preview")
	await _snap("forecast-after")
	await _tap("less_pack",item)
	_check(st.projected(item)==stock_before and s.shift.coins==cash and st.basket.is_empty(),"no debit for planning")
	await _tap("back")
	await _tap("add_pack",item)
	await _tap("less_pack",item)
	await _tap("add_pack",item)
	_check(st.basket.size()==1 and cash==s.shift.coins,"draft")
	await _snap("adjusted")
	await _tap("check_order")
	await _snap("review")
	var missing: String=st.below_forecast()[0]
	if _find("forecast",missing).is_empty():await _tap("page",1)
	await _tap("forecast",missing)
	_check(st.phase=="computer" and s.book=="forecast" and s.detail==missing,"review omitted goods")
	await _tap("back")
	await _tap("check_order")
	await _tap("revise")
	await _tap("check_order")
	var cost:=st.cost(st.basket)
	var previous:=int(st.remaining[item])
	await _tap("submit")
	_check(cash-cost==s.shift.coins and st.remaining[item]==previous,"paid once, delivery later")
	await _snap("sent")
	await _load_game()
	_check(game.loaded and s.shift.stock.phase=="sent" and cash-cost==s.shift.coins,"purchase restored")
	await _tap("start")
	await _tap("close_day")
	await _frame(5)
	await _snap("shutter")
	await _night_trip()
	await _snap("recap")
	await _tap("next_day")
	_check(s.shift.room.day==2 and s.shift.stock.last_spent==cost,"next morning")
	_check(s.shift.night.equipped.get("rug")=="rug-paw" and s.shift.coins==cash-cost-58,"paid furnishings persist into morning")
	await _snap("morning")

func _finish_sink() -> void:
	for i in range(60):
		if not s.finishing_sink:break
		await _frame()
	await _frame(2)
	_check(not s.finishing_sink,"last sink action ends")

func _travel_night(stage: String) -> void:
	var n:=s.shift.night
	_check(n.phase==stage and n.can_move() and not n.close_enough(),"start away from "+stage)
	if not _check(_find("night_step").is_empty(),"no action from afar"):return
	await _tap("night_go")
	for i in range(_budget(6.8)):
		if s.walk_to=="":break
		if i==13:await _snap("walk-"+stage)
		await _frame()
	_check(n.foot.distance_to(n.goal())<=3 and s.walk_to=="","arrive at "+stage)
	await _frame(2)
	await _snap("near-"+stage)

func _furniture() -> void:
	var n:=s.shift.night
	var cash:=s.shift.coins
	await _tap("furniture")
	_check(s.book=="furniture" and _find("night_go").is_empty(),"catalog overlays walking")
	for slot: String in NightRoutine.SLOTS:
		await _tap("browse",slot)
		for id: String in NightRoutine.variants(slot):
			await _tap("preview",id)
			_check(s.decor==id and s.shift.coins==cash and n.owned==["bed-mint"],"trial is free "+id)
		await _snap("decor-"+slot)
	await _tap("browse","bed")
	await _tap("preview","bed-luna")
	_check(_find("furnish").is_empty(),"no overdraft")
	await _tap("browse","rug")
	await _tap("preview","rug-paw")
	await _snap("rug-preview")
	await _tap("furnish")
	_check(s.confirm_buy and s.shift.coins==cash,"explicit purchase decision")
	await _snap("rug-bill")
	await _tap("back")
	_check(not s.confirm_buy and s.shift.coins==cash,"cancel purchase")
	await _tap("furnish")
	await _tap("buy","rug-paw")
	_check(n.equipped.get("rug")=="rug-paw" and s.shift.coins==cash-58 and not s.confirm_buy,"single charge on confirmation")
	await _snap("rug-owned")
	await _tap("furnish","rug-paw")
	_check(not n.equipped.has("rug") and s.shift.coins==cash-58,"store")
	await _tap("furnish","rug-paw")
	_check(n.equipped.get("rug")=="rug-paw" and s.shift.coins==cash-58,"reuse free")
	await _tap("back")
	await _snap("room-decor")

func _night_trip() -> void:
	var before:=s.shift.stock.remaining.duplicate()
	await _wait_for_phase("street")
	_check(s.shift.night.phase=="street" and _find("next_day").is_empty(),"walk home after shutter")
	await _snap("lane")
	if touch:
		var stick:=_find("stick")
		if not _check(not stick.is_empty(),"available stick"):return
		var p: Vector2=stick.row.arg[0]
		_pointer(p,true)
		_drag(p+Vector2(29,0))
		await _frame(5)
		_pointer(p,false)
	else:
		_key(KEY_D,true)
		await _frame(5)
		_key(KEY_D,false)
	_check(s.shift.night.foot.x>NightRoutine.START.x+65,"manual night movement")
	await _tap("pause")
	var pos:=s.shift.night.foot
	await _frame(5)
	_check(pos==s.shift.night.foot,"street motion paused")
	await _tap("back")
	await _travel_night("street")
	await _tap("night_step","street")
	_check(s.shift.night.phase=="brush" and _find("next_day").is_empty(),"enter home")
	await _snap("home")
	await _furniture()
	await _travel_night("brush")
	await _tap("night_step","brush")
	await _snap("brush-1")
	var gesture:=_find("night_gesture")
	if not _check(not gesture.is_empty(),"toothbrush gesture available"):return
	_pointer(gesture.p,true)
	_drag(gesture.p+Vector2(48,0))
	_pointer(gesture.p+Vector2(48,0),false)
	await _frame(2)
	_check(s.shift.night.count==2,"one stroke by drag")
	await _snap("brush-2")
	await _load_game()
	_check(game.loaded and s.shift.night.phase=="brush" and s.shift.night.count==2 and s.shift.night.equipped.get("rug")=="rug-paw","resume halfway through brushing with furniture")
	await _tap("start")
	await _tap("night_step","brush")
	await _tap("night_step","brush")
	await _finish_sink()
	await _snap("rinse")
	await _tap("night_step","rinse")
	await _finish_sink()
	await _snap("wash")
	for i in range(3):
		await _tap("night_step","wash")
		await _frame(2)
		await _snap("wash-"+str(i+1))
	await _finish_sink()
	await _snap("dry")
	await _tap("night_step","dry")
	await _finish_sink()
	await _travel_night("bed")
	await _sit_down()
	await _tap("night_step","covers")
	await _pose("sleep")
	_check(s.shift.night.phase=="sleeping" and _find("next_day").is_empty(),"sleep first")
	await _snap("sleep")
	var silhouette:=game.home.scene*Rect2(CafeHome.BED_BASE-Vector2(244,320),Vector2(488,320))
	_check(Rect2(Vector2.ZERO,s.canvas).encloses(silhouette),"unclipped sleeping bed")
	_key(KEY_ESCAPE,true)
	_key(KEY_ESCAPE,false)
	var frozen:=s.shift.night.elapsed
	await _frame(24)
	_check(s.book=="pause" and is_equal_approx(s.shift.night.elapsed,frozen),"sleep timer paused")
	await _tap("back")
	await _wait_for_phase("recap")
	_check(s.shift.night.phase=="recap" and s.shift.stock.remaining==before,"recap before delivery")

func _pose(id: String) -> void:
	for frame in range(100):
		if game.home.bed_pose==id:break
		await _frame()
	_check(game.home.bed_pose==id,"expected "+id+", got "+game.home.bed_pose)

func _sit_down() -> void:
	await _tap("night_step","bed")
	_check(s.shift.night.phase=="covers" and _find("next_day").is_empty(),"not asleep yet")
	if not s.quiet:
		_check(s.hopping and _find("quilt").is_empty() and _find("night_step").is_empty(),"wait for landing")
		await _snap("hop")
	await _pose("sit")
	await _frame(2)
	_check(not _find("quilt").is_empty() and not _find("night_step","covers").is_empty(),"pull or use button once seated")
	await _snap("bed")

func _run() -> void:
	await _load_game()
	if args.has("night"):
		var driver:=preload("res://tests/verify_logic.gd").new()
		driver.menu=s.menu
		await _tap("start")
		driver._until(s.shift,5,"receipt")
		_check(driver.failed==0,"arrive at final bill")
		driver.free()
		await _frame(3)
		await _tap("next")
		await _office()
		if not stopped:print("MEOW_NIGHT_OK ",mode," ",passed," checks, ",grabbed.size()," captures")
		get_tree().quit(int(stopped))
		return
	if args.has("album"):
		await _album()
		return
	await _overview()
	var helped:=false
	var doubled:=false
	var swapped:=false
	var wrong_table:=false
	var shortage:=false
	var total:=1 if quick else 7
	for iteration in range(550):
		if stopped:return
		await _frame(2)
		var t:=s.current
		var n:=t.number
		if s.shift.served==total:break
		if s.shift.room.closing==1:
			await _office()
			continue
		match t.phase:
			"till":await _tap("use")
			"talk":
				if t.shortage:
					_check(n>=6,"only short after under-order")
					shortage=true
					await _snap("shortage")
					var alt:=s.shift.stock.alternatives(t)
					if not _check(not alt.is_empty(),"eligible alternative"):return
					await _tap("substitute",alt[0])
					_check(t.alternate==alt[0] and t.stars()==1,"switch to available drink")
					await _snap("switched")
				else:
					await _snap("guest-"+str(n))
					if not t.asked:await _tap("ask")
					await _snap("reply")
					await _tap("recommend",t.guest.dish)
			"assign":
				if t.table<0:
					await _snap("service-"+str(n))
					if s.menu.eats_here(n) and s.shift.room.available()==0:
						await _tap("room")
						await _tap("clean",s.shift.room.find_status("dirty"))
						await _wait_for_cleaning()
						await _tap("back")
					await _tap("service")
				await _snap("assign-"+str(n))
				var cat:=s.menu.expert(n,t.alternate)
				if s.shift.partner and s.shift.partner.cat==cat:cat="cam" if cat!="cam" else "muc"
				await _tap("assign",cat)
				_check(t.phase=="walk","immediate dispatch")
			"walk":
				await _snap("walk-"+str(n))
				if n==1 and not doubled:
					await _tap("second")
					doubled=true
				elif n==2 and not swapped:
					await _tap("swap")
					swapped=true
				else:await _walk(t.recipe.zone)
			"stock":
				await _snap("pantry-"+str(n))
				if t.needs_help() and not helped:
					await _mistake_trip()
					helped=true
				elif not t.extra_needed.is_empty():await _tap("top_up")
				elif t.full():
					await _snap("full-"+str(n))
					await _walk("bench")
				else:
					var target:=_next_supply(t)
					if not _check(target!="","remaining ingredient at the current drawer"):return
					if s.book!="cabinet":
						await _tap("pin",target)
						for tick in range(90):
							if s.book=="cabinet":break
							await _frame()
						await _frame(2)
					_check(s.book=="cabinet" and t.near()==s.menu.cabinet_of[target],"at correct cupboard")
					await _snap("cabinet-"+t.opened)
					await _tap("take",target)
					_check(t.tray.has(target),"picked by hand")
					if s.book=="":await _snap("at-"+s.menu.cabinet_of[target])
			"make":
				if t.needs_help() and not helped:
					await _mistake_trip()
					helped=true
					continue
				if t.work.portions and not helped:_check(not t.needs_help(),"no premature hint")
				await _work(t.work,n==0 and not helped)
			"carry":
				await _snap("carry-"+str(n))
				await _walk("pass")
			"pass":
				if t.table>0:
					await _snap("dining-"+str(n))
					if not wrong_table:
						await _tap("deliver",1 if t.table!=1 else 2)
						_check(not t.serving() and s.shift.served==n,"wrong table cannot pay")
						wrong_table=true
					await _tap("deliver",t.table)
					_check(t.serving() and s.shift.served==n,"wait for arrival")
					await _frame(6)
					await _snap("delivery")
					for frame in range(_budget(t.travel_time()*.001+.25)):
						if not t.serving():break
						await _frame()
					if not _check(not t.serving() and s.shift.served==n+1,"one payment on arrival"):return
					await _frame(2)
				else:
					await _snap("takeaway")
					await _tap("hand",n)
			"receipt":
				await _snap("receipt-"+str(n))
				await _tap("next")
			_:_check(false,"unexpected phase")
	_check(s.shift.served==total,"complete expected orders")
	_check(helped and wrong_table,"error paths")
	if not quick:
		_check(doubled and swapped and shortage,"two baristas and substitute")
		_check(s.shift.history[0].cut==8 and s.shift.stock.reviews==1,"substitution review and charge")
		await _snap("bad-review")
		await _tap("diary")
		await _snap("journal")
		await _tap("back")
	await _load_game()
	_finish(total)

func _finish(total: int) -> void:
	_check(game.loaded and s.shift.served==total and s.clothing.get("sua")==2,"save survives final restart")
	if not stopped:print("MEOW_PLAY_OK ",mode," ",passed," checks, ",s.shift.served," served, ",grabbed.size()," captures")
	get_tree().quit(1 if stopped else 0)

func _album() -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	await _tap("start")
	driver._until(s.shift,0,"pass")
	await _frame(2)
	await _tap("deliver",1)
	await _frame(5)
	await _snap("mit-peach")
	await _frame(6)
	await _snap("mit-set")
	await _frame(7)
	driver._until(s.shift,1,"pass")
	await _frame(2)
	await _tap("deliver",2)
	await _frame(5)
	await _snap("mit-latte")
	await _frame(9)
	await _snap("mit-serve")
	await _frame(6)
	_check(s.shift.served==2,"two deliveries")
	await _tap("room")
	await _snap("mit-tables")
	await _frame(226)
	await _tap("clean",1)
	await _frame(7)
	await _snap("mit-tray")
	await _frame(6)
	await _snap("mit-cloth")
	await _frame(2)
	await _snap("mit-wipe")
	await _frame(6)
	await _snap("mit-finish")
	_check(s.shift.room.washed==1,"cleaning completed")
	driver.free()
	print("DINING_ALBUM ",passed)
	get_tree().quit(int(stopped))
