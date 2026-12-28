extends "res://tests/verify_play.gd"
## Count actual canvas item rebuilds. Elapsed time includes GPU and window
## scheduling and is for comparison only, never a pass threshold.
var redraws:=0
const SAMPLES:=120

func _count() -> void:
	redraws+=1

func _measure(tag: String,still: bool) -> void:
	if stopped:return
	await _frame(7)
	var original:=s.actions.duplicate()
	var screen:=view.get_texture().get_image().get_data()
	redraws=0
	var start:=Time.get_ticks_usec()
	await _frame(SAMPLES)
	var elapsed:=Time.get_ticks_usec()-start
	var draws:=redraws
	var same:=screen==view.get_texture().get_image().get_data()
	print("IDLE ",tag," draws=",draws," time_us=",elapsed," same_pixels=",same," keys=",s.actions.size())
	_check(not s.actions.is_empty() and s.actions==original,"no duplicated or stale actions "+tag)
	if args.has("cached") and still:
		_check(draws==0 and same,"no redrawing static screens "+tag)
	if not still:_check(draws>0,"animated "+tag)

func _run() -> void:
	if args.has("bench"):
		await _bench()
		return
	await _load_game()
	for layer in game.painters:layer.draw.connect(_count)
	await _frame(65)
	await _measure("entry",false)
	await _tap("settings")
	await _measure("settings",true)
	await _tap("toggle","language")
	_check(s.menu.language==1,"update settings")
	await _tap("toggle","language")
	await _tap("back")
	await _tap("start")
	await _tap("use")
	await _measure("guest",false)
	await _tap("pause")
	_check(s.actions.all(func(a: Dictionary)->bool:return a.key in ["shield","back","guide","staff","diary","stockbook","help","settings"]),"pause blocks underlying actions on first frame")
	await _measure("pause",true)
	if not touch:
		_drag(_find("guide").p)
		await _frame(3)
		_check(game.mouse_default_cursor_shape==Control.CURSOR_POINTING_HAND,"mouse hover")
		_key(KEY_TAB,true)
		_key(KEY_TAB,false)
		await _frame(2)
		_check(s.focus>=0,"keyboard navigation")
	await _tap("guide")
	await _measure("guide",true)
	# Compact landscape pages can fit fewer cards under the four filters.
	# Follow the visible pager and measure again once the next page settles.
	for page in range(s.page_count):
		if not _find("detail","peach").is_empty():break
		await _tap("page",1)
		await _measure("guide-page-"+str(s.page),true)
	await _tap("detail","peach")
	await _measure("recipe",true)
	await _tap("back")
	_check(not _find("detail","peach").is_empty(),"keep the selected recipe page after returning")
	await _tap("back")
	await _tap("back")
	await _tap("ask")
	await _tap("recommend",s.current.guest.dish)
	await _tap("service")
	await _tap("assign",s.menu.expert(0))
	await _tap("notes")
	for i in range(350):
		if s.book=="monitor":break
		await _frame()
	await _frame(4)
	_check(s.book=="monitor","walk to display")
	_check(s.actions.size()==2 and s.actions.front().key=="shield" and s.actions.back().key=="close","only monitor receives taps")
	await _measure("monitor",true)
	await _tap("close")
	await _tap("pause")
	await _tap("settings")
	await _tap("toggle","quiet")
	await _tap("back")
	await _tap("back")
	await _frame(8)
	_check(s.quiet,"quiet mode")
	await _measure("review_quiet",true)
	game.archive.blocked=true
	s.shift.room.closing=1
	s.shift.stock.phase="computer"
	s.shift.stock.plan(2)
	s.shift.coins=230
	s.actions.clear()
	s.first_help=false
	await _frame(5)
	await _measure("inventory",true)
	var id: String=s.shift.stock.needs_list()[0]
	await _tap("add_pack",id)
	_check(s.shift.stock.basket.get(id,0)==1,"purchase after idle")
	await _tap("check_order")
	await _measure("purchase",true)
	await _tap("revise")
	await _tap("less_pack",id)
	_check(s.shift.stock.basket.is_empty(),"revise after idle")
	_check(not stopped,"stable display")
	if not stopped:print("MEOW_IDLE_OK ",mode," ",passed)
	get_tree().quit(int(stopped))

var bench_draws:=0
var hud_draws:=0

func _top_pixels() -> PackedByteArray:
	var img:=view.get_texture().get_image()
	var height:=floori((130 if s.portrait else (56 if s.compact else 78))*s.zoom)
	return img.get_region(Rect2i(0,0,img.get_width(),height)).get_data()

func _bench_sample(tag: String) -> void:
	if stopped:return
	await _frame(5)
	var before:=_top_pixels()
	var targets:=s.actions.duplicate(true)
	bench_draws=0
	hud_draws=0
	var started:=Time.get_ticks_usec()
	for i in range(SAMPLES):
		await _frame()
		if not _check(s.actions==targets,tag+" ordered hit areas "+str(i)):return
	var elapsed:=Time.get_ticks_usec()-started
	var same:=before==_top_pixels()
	print("BENCH ",tag," tools=",bench_draws," header=",hud_draws," time_us=",elapsed," same_pixels=",same," keys=",s.actions.size())
	_check(bench_draws==SAMPLES and same,tag+" active tools under stationary ticket")
	if args.has("cached"):_check(hud_draws==0,tag+" no rebuilding a static header")
	_check(s.actions.all(func(a: Dictionary)->bool:return a.seq==s.shift.sequence and a.book==""),tag+" current targets only")
	_check(not _find("notes").is_empty() and not _find("pause").is_empty() and not _find("room").is_empty(),tag+" working header")

func _bench() -> void:
	var seed:=CafeSession.new()
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=seed.menu
	driver._until(seed.shift,0,"make","steep")
	var ready:=not driver.failed
	driver.free()
	if not _check(ready and CafeArchive.new(seed,save_dir).save(),"tea ready to brew"):return
	await _load_game()
	game.bench.draw.connect(func()->void:bench_draws+=1)
	game.hud.draw.connect(func()->void:hud_draws+=1)
	await _tap("start")
	await _frame(12)
	if not _check(s.preparing and s.current.work.job=="steep","open the kettle"):return
	await _bench_sample("kettle")
	if stopped:return
	await _tap("heat")
	if not _check(s.current.work.heating,"started timer"):return
	await _bench_sample("brewing")
	if stopped:return
	await _tap("pause")
	_check(s.book=="pause" and _find("notes").is_empty() and _find("heat").is_empty(),"pause masks cached actions")
	var frozen:=s.current.work.ms
	await _tap("settings")
	await _tap("toggle","language")
	await _tap("back")
	await _tap("back")
	_check(frozen<=s.current.work.ms and s.current.work.ms-frozen<120,"modal stops the brew")
	_check(_find("notes").row.label=="Orders","language invalidation")
	var clean:=_top_pixels()
	# In landscape the save badge sits below the ticket, over the animated
	# background. Inspect the painted label instead of comparing that region.
	var painted:=PackedStringArray()
	game.hud.label_probe=func(text: String,_box: Rect2,_fs: int,_width: float)->bool:
		painted.append(text)
		return true
	game.archive.blocked=true
	s.saved=false
	await _frame(3)
	_check(painted.has("Unsaved"),"save warning visible")
	painted.clear()
	s.saved=true
	game.archive.blocked=false
	await _frame(3)
	_check(not painted.is_empty() and not painted.has("Unsaved") and clean==_top_pixels(),"save warning dismissed")
	game.hud.label_probe=Callable()
	var seat: Dictionary=s.shift.room.tables.back()
	s.shift.room.tables[-1]={"state":"dirty","charged":false}
	await _frame(3)
	_check(clean!=_top_pixels() and _find("room").row.label=="Clear 1","new dirty table")
	s.shift.room.tables[-1]=seat
	await _frame(3)
	_check(clean==_top_pixels() and _find("room").row.label=="Room","room cleared")
	if not touch:
		_drag(_find("room").p)
		await _frame(3)
		_check(clean!=_top_pixels(),"room hover visible")
		_drag(s.canvas*.5)
		await _frame(3)
		_check(clean==_top_pixels(),"room hover dismissed")
	s.toast("Hello",true,.25)
	await _frame(3)
	_check(hud_draws>0 and s.ttl>0,"notice displayed")
	hud_draws=0
	await _frame(_budget(.35))
	_check(hud_draws>0 and s.ttl==0,"notice expired")
	var prior:=view.size
	view.size=Vector2i(844,390) if s.portrait else Vector2i(390,844)
	await _frame(5)
	_check(s.portrait==(view.size.x<view.size.y) and not _find("heat").is_empty() and not _find("notes").is_empty(),"rotated controls")
	view.size=prior
	await _frame(5)
	_check(clean==_top_pixels(),"header restored after rotation")
	await _tap("notes")
	for i in range(_budget(8)):
		if s.book=="monitor":break
		await _frame()
	await _frame(3)
	_check(s.book=="monitor" and s.actions.size()==2 and s.actions.back().key=="close","reader excludes cached controls")
	if not stopped:print("MEOW_BENCH_OK ",mode," ",passed)
	get_tree().quit(int(stopped))
