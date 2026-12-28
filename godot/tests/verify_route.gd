extends "res://tests/verify_play.gd"
## Record the centre of each actually visible control in a new player journey.
## This never injects a test API in the Web build. Playwright replays the
## gestures with mouse/touch, gating on real saves, not a hidden driver.
var events: Array[Dictionary]=[]
var drag_event: Dictionary={}

func _mark(key: String,arg: Variant=null) -> Dictionary:
	var t:=s.current
	var event:={"key":key,"arg":arg,"seq":s.shift.sequence,"order":t.number,"phase":t.phase,"book":s.book,"sold":s.shift.served,"night":s.shift.night.phase,"store":s.shift.stock.phase}
	if key=="night_go":
		var goal:=s.shift.night.goal()
		event.destination=[goal.x,goal.y]
	if t.work and t.phase=="make":
		event.job=t.work.job
		if t.work.portions:
			event.amount=t.work.count
			event.misses=t.portion_misses
		event.index=t.work.index
		event.readout=roundi(game.bench.cut*s.zoom)
		event.method=t.work.method
		if t.work.method in RecipeStep.TIMERS:event.ms=roundi(t.work.target)
		if t.work.heating:event.stop=true
	events.append(event)
	return event

func _point(p: Vector2) -> Array:
	return [roundi(p.x*s.zoom),roundi(p.y*s.zoom)]

func _find(key: String,arg: Variant=null,last:=true) -> Dictionary:
	var hit:=super._find(key,arg,last)
	if s.book=="pause" and key=="back" and not hit.is_empty():
		# A signed-in browser splits this footer into Account and Resume.
		# The native midpoint hits the gutter. Record a point inside Resume
		# on both layouts, and actually use that point on the native run.
		var area: Rect2=hit.row.area
		var p:=area.position+area.size*Vector2(.75,.5)
		_check(s.hit(p).get("key")=="back" and p.x>s.canvas.x*.5+7,"resume stays clear of the account gutter")
		hit.p=p
	return hit

func _pointer(p: Vector2,down: bool) -> void:
	if down:
		var a:=s.hit(p)
		drag_event=_mark(a.get("key","unknown"),a.get("arg") if a.get("arg") is String or a.get("arg") is int else null)
		drag_event.points=[_point(p)]
	super._pointer(p,down)
	if not down:
		if s.finishing_sink:
			drag_event.settle=ceili(1000*NightRoutine.FINISH_SECONDS[s.sink_action])
			drag_event.sink=s.sink_action
		if s.motion.task and s.motion.closing:
			var duration:=0.0
			for clip: PrepMotion.Clip in s.motion.clips:duration+=clip.duration-clip.elapsed
			drag_event.settle=ceili(duration*1000)
		drag_event={}

func _drag(p: Vector2) -> void:
	if not drag_event.is_empty():drag_event.points.append(_point(p))
	super._drag(p)

func _key(code: int,down: bool) -> void:
	if down:_mark("key",OS.get_keycode_string(code))
	super._key(code,down)

func _load_game() -> void:
	if is_instance_valid(game):_mark("reload")
	await super._load_game()

func _overview() -> void:
	await _tap("start")

func _walk(id: String) -> void:
	var before:=s.shift.sequence
	await _tap("use")
	for tick in range(120):
		if s.shift.sequence!=before:break
		await _frame()
	_check(s.shift.sequence!=before,"HUD navigation "+id)
	await _frame(2)

func _mistake_trip() -> void:
	_check(s.current.needs_help(),"two bad scoops")
	await _load_game()
	_check(game.loaded and s.current.needs_help(),"preserve hint")
	await _tap("start")
	await _tap("notes")
	for tick in range(120):
		if s.book=="monitor":break
		await _frame()
	await _frame(2)
	_check(s.current.can_read() and s.book=="monitor","reader usable")
	await _tap("close")
	await _tap("return_station")
	for tick in range(120):
		if s.current.phase=="make":break
		await _frame()
	await _frame(2)
	_check(s.current.phase=="make" and s.current.work.count==3 and s.current.full(),"the reader returns to the same measure")

func _office() -> void:
	var room:=s.shift.room
	var st:=s.shift.stock
	await _tap("room")
	var before:=room.washed
	var seq:=s.shift.sequence
	if not _check(room.dirty()==3,"three trays at closing"):return
	for n: int in [1,2,3,2,2]:
		await _tap("clean",n)
		events.back().batch=true
	if not _check(s.wipe_table==1 and s.wipe_queue==[3,2],"cancel then move tray 2 behind tray 3"):return
	events.back().drain=[1,3,2]
	await _wait_for_cleaning()
	if not _check(room.dirty()==0 and room.washed==before+3 and s.shift.sequence==seq+3,"one clean per queued table"):return
	await _tap("back")
	await _tap("warehouse")
	await _tap("desk")
	for i in range(110):
		if st.phase=="seated":break
		await _frame()
	await _frame(2)
	await _tap("computer")
	var item:="ice"
	await _forecast_ice()
	await _tap("add_pack",item)
	await _tap("back")
	_check(st.basket.get(item)==1 and s.book=="","worksheet kept one pack")
	await _tap("check_order")
	var draft:=st.basket.duplicate()
	var balance:=s.shift.coins
	await _tap("coverage")
	var dish:="croissant"
	var first:=st.dish_gap(dish)
	if not _check(first!="" and first!="ice" and not _find("inspect_gap",dish).is_empty(),"see the missing pastry stock"):return
	await _tap("inspect_gap",dish)
	_check(s.detail==first and st.phase=="computer","inspect pastry before ordering")
	await _tap("add_pack",first)
	_check(st.basket.get(first)==1 and s.shift.coins==balance,"draft only")
	await _load_game()
	await _tap("start")
	st=s.shift.stock
	_check(s.book=="forecast" and s.forecast_dish==dish and s.detail==first,"reopen pastry worksheet")
	_check(st.basket.get(first)==1 and s.shift.coins==balance and st.incoming.is_empty(),"no duplicate or premature order")
	await _tap("less_pack",first)
	await _tap("next_shortage")
	_check(s.detail==st.dish_gap(dish,first) and s.detail!=first,"follow the same dish")
	await _tap("back")
	_check(s.book=="coverage" and st.phase=="check","calculator returns to forecast")
	await _tap("back")
	_check(st.basket==draft and s.shift.coins==balance and st.incoming.is_empty(),"unchanged after cancelling preview edit")
	var missing: String=st.below_forecast()[0]
	for step in range(s.page_count):
		if not _find("forecast",missing).is_empty():break
		await _tap("page",1)
	await _tap("forecast",missing)
	_check(s.book=="forecast" and st.phase=="computer","return to missing line")
	await _tap("back")
	await _tap("check_order")
	await _tap("submit")
	await _load_game()
	_check(game.loaded and s.shift.stock.phase=="sent","stock saved")
	await _tap("start")
	await _tap("close_day")
	await _wait_for_phase("street")
	await _travel_night("street")
	await _tap("night_step","street")
	await _tap("furniture")
	await _tap("browse","rug")
	await _tap("preview","rug-paw")
	await _tap("furnish")
	await _tap("buy","rug-paw")
	await _tap("back")
	await _travel_night("brush")
	for i in range(4):await _tap("night_step","brush")
	await _finish_sink()
	await _tap("night_step","rinse")
	await _finish_sink()
	for i in range(3):await _tap("night_step","wash")
	await _finish_sink()
	await _tap("night_step","dry")
	await _finish_sink()
	await _travel_night("bed")
	await _sit_down()
	var quilt:=_find("quilt")
	if not _check(not quilt.is_empty(),"touch the blanket"):return
	var p: Vector2=quilt.p
	_pointer(p,true)
	for fraction: float in [.22,.51,.82]:
		_drag(p-Vector2(0,s.quilt_span*fraction))
		await _frame(2)
	_pointer(p-Vector2(0,s.quilt_span*.82),false)
	await _pose("sleep")
	_check(s.shift.night.phase=="sleeping" and s.shift.night.quilt_start>.8,"quilt lifted by gesture")
	await _wait_for_phase("recap")
	await _tap("next_day")

func _snap(tag: String) -> void:
	if tag in ["delivery","bench-ice","bad-review","shortage","switched","art","hot-bake","bench-tamp","hold-steam","hold-water","bench-blend","guest-0","bench-serve","walk-1"] and not events.is_empty():
		if tag.begins_with("hold-") or tag.begins_with("hot-"):return
		_mark("capture",tag)

func _finish(total: int) -> void:
	_check(game.loaded and s.shift.served==total,"final Web fixture reload")
	_mark("end")
	if not stopped:
		var f:=FileAccess.open(out_dir.path_join("route.json"),FileAccess.WRITE)
		f.store_string(JSON.stringify({"width":view.size.x,"height":view.size.y,"events":events},"\t"))
		f.close()
		print("MEOW_ROUTE_OK ",mode," ",events.size()," events, ",passed," checks")
	get_tree().quit(int(stopped))
