extends "res://tests/verify_resume.gd"
## Legal late-shift saves from the ordinary play loop. Use real actions
## at the till, wall terminal and workbench after reopening each save.
var base_dir: String
var visits:=0
var checked:=0
var seed:=CafeSession.new()
var driver:=preload("res://tests/verify_logic.gd").new()

func _ready() -> void:
	super._ready()
	out_dir=out_dir.path_join("reader")
	DirAccess.make_dir_recursive_absolute(out_dir)
	base_dir=save_dir

func _advance(n: int,phase: String,job: String="") -> bool:
	for i in range(14000):
		var current:=seed.current
		if current.number==n and current.phase==phase and (job=="" or current.work.job==job):return true
		if current.number>n or driver._act(seed.shift)=="invalid":break
	return _check(false,"unreachable "+str(n)+" "+phase+" "+job)

func _boot(id: String) -> void:
	save_dir=base_dir.path_join(id)
	DirAccess.make_dir_recursive_absolute(save_dir)
	var disk:=CafeArchive.new(seed,save_dir)
	_check(disk.save(),"prepare "+id)
	await _load_game()
	if not _check(game.loaded and not s.recovered and s.current.number==seed.current.number,"restored "+id):return
	await _tap("start")
	await _frame(3)

func _inspect() -> void:
	_check(s.book=="monitor" and s.current.can_read() and game.reader.visible,"walk to physical screen")
	_check(not _find("close").is_empty(),"visible return button")
	for a: Dictionary in s.actions:
		_check(a.book=="monitor" and a.key in ["shield","close","slip"],"no taps through reader")
		if a.key!="shield":
			var bounds: Rect2=a.area
			_check(Rect2(Vector2.ZERO,s.canvas).encloses(bounds) and bounds.size.y>=35,"reachable tab")
	var ticket:=s.current if not s.slip else s.shift.partner
	var lines:=s.menu.instructions(ticket.number,ticket.alternate)
	for line: Dictionary in lines:
		var task: Dictionary=ticket.jobs[line.index]
		_check(line.job==task.job and not line.value.is_empty() and not line.title.is_empty(),"matching note")
		if task.manual:
			_check(line.value==s.menu.measure(task,task.goal) and line.icon=="bin-"+task.bin,"correct bin and amount")
			if task.job=="garnish":_check(line.value==s.menu.text("3 quả","3 berries"),"whole strawberries")
		checked+=1
	visits+=1

func _ticket(n: int,tag: String) -> void:
	if not _advance(n,"assign"):return
	if seed.menu.eats_here(n) and not seed.shift.room.available():
		for i in range(80):seed.shift.tick(.25,false)
		seed.shift.attempt("clean",seed.shift.room.find_status("dirty"))
	await _boot(tag)
	if stopped:return
	await _snap(tag+"-confirmation")
	await _tap("service")
	await _snap(tag+"-assign")
	await _tap("assign",s.menu.expert(n))
	await _tap("notes")
	await _wait("monitor")
	if stopped:return
	_inspect()
	await _snap(tag+"-notes")
	await _tap("close")
	_monitor_visible()
	_check(s.current.phase=="walk" and not s.current.seeking,"resume job after checking")
	if tag=="berry":
		if not _advance(n,"make","garnish"):return
		await _boot(tag+"-bench")
		await _tap("scoop")
		await _frame(20)
		await _snap(tag+"-portion")
		_check(s.current.work.count==1,"one berry measured")
		await _tap("notes")
		await _wait("monitor")
		_inspect()
		await _snap(tag+"-during")
		await _tap("close")
		await _tap("return_station")
		await _wait("","make")
		_check(s.current.work.job=="garnish" and s.current.work.count==1,"same berry on return")

func _pair(n: int) -> void:
	if not _advance(n,"walk"):return
	_check(seed.shift.offer() and seed.shift.attempt("second")=="second","accept two orders")
	if not _advance(n+1,"walk"):return
	if seed.menu.instructions(n).size()>seed.menu.instructions(n+1).size():seed.shift.attempt("swap")
	var job: String=""
	for line: Dictionary in seed.menu.instructions(seed.current.number):
		if line.job=="ice" or line.job=="pearls":job=line.job
	if not _check(job!="","manual step on selected ticket"):return
	if not _advance(seed.current.number,"make",job):return
	await _boot("dual")
	var t:=s.current
	await _tap("scoop")
	await _frame(21)
	var work:=t.work
	var other:=s.shift.partner
	var snapshot:=s.shift.stock.remaining.duplicate()
	_check(work.count==1 and not t.needs_help(),"unfinished dose")
	await _snap("dual-bench")
	await _tap("notes")
	await _wait("monitor")
	if stopped:return
	_inspect()
	await _snap("dual-main")
	await _tap("slip",1)
	_check(s.slip==1 and s.current==t,"read only the second ticket")
	_inspect()
	await _snap("dual-other")
	var before:=view.size
	await _turn(Vector2i(before.y,before.x))
	_check(s.slip==1,"rotation retains second tab")
	_inspect()
	await _snap("dual-rotate")
	await _turn(before)
	_key(KEY_1,true)
	_key(KEY_1,false)
	await _frame(2)
	_check(s.slip==0,"keyboard tab")
	_inspect()
	await _tap("close")
	_monitor_visible()
	await _tap("return_station")
	await _wait("","make")
	_check(s.current==t and s.shift.partner==other and work==t.work and work.count==1,"same dose and cat")
	_check(s.shift.stock.remaining==snapshot,"reading does not consume inventory")
	await _tap("swap")
	await _tap("swap")
	_check(s.current==t and s.current.work.count==1 and s.current.work.job==job,"swap does not reset measure")
	await _load_game()
	_check(game.loaded and s.current.number==t.number and s.current.work.count==1 and s.current.work.job==job,"reopen after checking both tickets")
	await _tap("start")
	await _snap("dual-resume")

func _run() -> void:
	driver.menu=seed.menu
	seed.menu.language=int(args.has("en"))
	seed.southpaw=args.has("left")
	seed.quiet=args.has("quiet")
	var remaining:=["peach","heart-latte","boba","berry","sesame-boba","caramel-coffee","lychee-rose","orange-cake","blueberry-ice"]
	for n in range(122):
		var id: String=seed.menu.visit(n).dish
		if id in remaining:
			await _ticket(n,id)
			if stopped:break
			remaining.erase(id)
		if remaining.is_empty():break
	_check(remaining.is_empty(),"all requested layouts")
	if not stopped:
		for n in range(seed.current.number+1,340):
			if n%3==1 and not seed.menu.last(n) and maxi(seed.menu.instructions(n).size(),seed.menu.instructions(n+1).size())>=4:
				await _pair(n)
				break
	driver.free()
	if not stopped and _check(visits>=14 and checked>15,"inspected pair"):
		print("MEOW_READER_OK ",mode," ",passed," checks, ",visits," readings, ",checked," instructions, ",grabbed.size()," images")
	get_tree().quit(int(stopped))
