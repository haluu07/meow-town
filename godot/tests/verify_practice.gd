extends "res://tests/verify_play.gd"
## Drive the menu book, then the same controls as in the real kitchen.
## The real ticket is deliberately in a time-sensitive stage underneath.
var player: CafeSession
var issues: Array[String]=[]
var state_before:=""
var revision:=0
var trained:=0
var completed:=0

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>1600000:_check(false,"practice watchdog")

func _probe(value: String,area: Rect2,fs: int,width: float,layer: String) -> bool:
	if fs<13 or width>area.size.x+1.25 or not Rect2(Vector2.ZERO,s.canvas).grow(2).encloses(area):
		var issue:="%s %s %s fs%d %.1f"%[layer,value,area,fs,width]
		if not issue in issues:issues.append(issue)
	return true

func _find_page(key: String,arg: Variant) -> void:
	for i in range(32):
		if not _find(key,arg).is_empty():return
		if _find("page",1).is_empty():break
		await _tap("page",1)
	_check(false,"missing "+key+" "+str(arg))

func _enter(id: String,index: int=0) -> void:
	if s.book=="guide":
		await _find_page("detail",id)
		await _tap("detail",id)
	await _find_page("practise",index)
	_check(s.book=="recipe" and s.detail==id,"correct book page "+id)
	await _snap("recipe-"+id)
	await _tap("practise",index)
	if not _check(game.practice!=null and game.practice.visible,"practice opened"):return
	s=game.practice.s
	game.practice.label_probe=_probe.bind("practice")
	game.practice.refresh()
	await _frame(3)
	_check(s.current.guest.dish==id and s.current.work.index==index and s.current.phase=="make","right sample")
	_check(not s.account and s!=player and s.current!=player.current,"detached sample")
	await _snap("training-"+id+"-"+str(index))

func _untouched() -> void:
	_check(JSON.stringify([player.shift.pack(),player.prefs()])==state_before,"live stock, timer, ticket and settings unchanged")
	_check(game.archive.version==revision,"no practice saves")

func _exit_sample() -> void:
	await _tap("exit_practice")
	s=player
	if not _check(not game.practice.visible and s.book=="recipe","returns to the same recipe"):return
	_untouched()

func _complete(id: String) -> void:
	var sample:=s.current
	var start:=sample.active_index
	for step in range(start,sample.jobs.size()):
		if not _check(sample.active_index==step and not game.practice.finished,id+" in order "+str(step)):return
		for input in range(40):
			if sample.active_index!=step or game.practice.finished:break
			await _work(sample.work)
			if stopped:return
		trained+=1
	_check(game.practice.finished and not game.practice.pending_step,id+" finished")
	await _snap("completed-"+id)
	_untouched()
	completed+=1

func _run() -> void:
	out_dir=out_dir.path_join("training"+("-en" if args.has("en") else "-vi"))
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	player=s
	s.menu.language=int(args.has("en"))
	s.quiet=args.has("quiet")
	await _tap("start")
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	if args.has("all"):
		for move in range(24000):
			if s.shift.room.day>=s.menu.last_launch and s.shift.room.closing==0 and s.current.phase=="till":break
			if driver._act(s.shift)=="invalid":break
		_check(s.menu.last_launch==s.shift.room.day,"all unlocked through purchases")
	else:
		driver._until(s.shift,0,"make","steep")
		_check(s.shift.attempt("heat")=="started","start real tea")
	driver.free()
	s.dirty=true
	await _frame(5)
	await _tap("pause")
	await _tap("guide")
	game.books.label_probe=_probe.bind("book")
	game._flush()
	await _snap("book")
	state_before=JSON.stringify([player.shift.pack(),player.prefs()])
	revision=game.archive.version
	var locked: Array=s.menu.data.dishes.filter(func(id: String)->bool:return not s.menu.available(id,s.shift.room.day))
	if not locked.is_empty():
		_check(_find("detail",locked[0]).is_empty(),"locked recipes cannot be opened")
		await _enter("peach",7)
		if stopped:return
		await _tap("scoop")
		await _tap("scoop")
		await _lift_cup()
		_check(s.current.work.count==2 and s.ttl>0 and not s.positive and game.practice.corrections==1,"friendly local correction")
		await _snap("wrong-ice")
		await _lift_cup(false)
		await _lift_cup()
		for move in range(_budget(8)):
			if not s.motion.closing:break
			await _frame()
		_check(s.current.work.job=="cap","use corrected amount")
		await _exit_sample()
		await _enter("peach",2)
		await _tap("heat")
		await _frame(_budget(1))
		game._suspend()
		await _frame(3)
		var at:=s.current.work.ms
		await _frame(_budget(1))
		_check(game.practice.suspended and s.current.work.ms==at,"loss of focus pauses sample")
		await _snap("paused")
		await _tap("resume")
		await _frame(_budget(9))
		await _tap("heat")
		_check(s.current.work.job=="steep" and s.current.work.ms==0 and not s.current.work.heating,"bitter tea resets this step")
		await _tap("repeat")
		_check(s.current.work.index==2,"retry in place")
		await _exit_sample()
		await _tap("back")
	var ids: Array=["matcha","heart-latte","toast","peach","mango-ice"] if not quick else ["matcha"]
	if args.has("all"):ids=s.menu.data.dishes
	for id: String in ids:
		await _enter(id)
		if stopped:return
		await _complete(id)
		if stopped:return
		if id=="matcha":
			await _tap("repeat")
			_check(s.current.work.index==0 and not game.practice.finished,"repeat full recipe")
			_key(KEY_ESCAPE,true)
			_key(KEY_ESCAPE,false)
			await _frame(3)
			s=player
			_check(not game.practice.visible and s.book=="recipe","keyboard returns to book")
		else:await _exit_sample()
		await _tap("back")
		if stopped:return
	await _tap("back")
	_check(s.book=="pause","return through menu")
	_untouched()
	await _tap("back")
	if not args.has("all"):
		var start:=s.current.work.ms
		await _frame(4)
		_check(s.current.work.job=="steep" and s.current.work.ms>start,"tea still running on return")
	if not issues.is_empty():print("PRACTICE_LABELS ",issues.slice(0,16))
	_check(issues.is_empty(),"labels fit")
	if not stopped:print("MEOW_PRACTICE_OK ",mode," ",completed," dishes ",trained," steps ",passed," checks ",grabbed.size()," screenshots")
	get_tree().quit(int(stopped))
