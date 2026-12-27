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
