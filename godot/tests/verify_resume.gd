extends "res://tests/verify_play.gd"
## Resize a live viewport, pause halfway through a trip and reload a partially
## prepared drink. All new orders use the café's actual save slots and inputs.
func _wait(key: String,phase: String="") -> bool:
	for tick in range(120):
		if s.book==key and (phase=="" or s.current.phase==phase):
			await _frame(2)
			return true
		await _frame()
	return _check(false,"did not arrive at "+key+" / "+phase)

func _turn(px: Vector2i) -> void:
	view.size=px
	await _frame(4)
	_check(s.pointer_owner==-99 and s.stick_owner==-99 and not s.held,"rotation releases stale input")

func _pause_trip() -> void:
	var stop:=s.current.foot
	_key(KEY_P,true)
	_key(KEY_P,false)
	await _frame(18)
	_check(s.book=="pause" and s.current.foot==stop,"pause freezes travel")
	await _tap("settings")
	await _tap("back")
	await _tap("back")
	_check(s.book=="","returned from settings")

func _interrupted_pour() -> void:
	var w:=s.current.work
	var hit:=_find("hold")
	if not _check(not hit.is_empty(),"pouring surface"):return
	var seq:=s.shift.sequence
	_pointer(hit.p,true)
	await _frame(9)
	var partial:=w.ms
	_check(s.held and partial>0 and partial<w.low,"partial pour")
	await _turn(Vector2i(390,844))
	_pointer(hit.p,false)
	await _frame(12)
	_check(w.ms==partial and seq==s.shift.sequence,"old touch must not finish pouring")
	await _snap("resumed-pour")
	await _load_game()
	_check(game.loaded and s.current.work.job=="water","reload pouring step")
	_check(absf(s.current.work.ms-partial)<1.0,"liquid level restored")
	await _tap("start")
	await _frame(12)
	_check(not s.held and absf(s.current.work.ms-partial)<1.0,"pour resumes only on hold")
	await _work(s.current.work)

func _interrupted_tea() -> void:
	await _tap("heat")
	await _frame(7)
	var before:=s.current.work.ms
	_key(KEY_P,true)
	_key(KEY_P,false)
	await _frame(4)
	await _turn(Vector2i(844,390))
	await _frame(60)
	_check(s.book=="pause" and s.current.work.ms==before,"rotated pause freezes steep timer")
	await _tap("back")
	await _frame(2)
	_check(s.current.work.heating and s.current.work.ms>before,"steep timer restarted")
	await _load_game()
	var w:=s.current.work
	_check(game.loaded and w.heating and w.ms>before,"steeping persists")
	var frozen:=w.ms
	await _frame(12)
	_check(frozen==w.ms,"no timer while at entry screen")
	await _tap("start")
	for tick in range(_budget(w.cap/1000.0+1)):
		if w.ms>=w.target:break
		await _frame()
	_check(w.heating and w.band()=="good","resumed steep can finish")
	await _snap("resumed-steep")
	await _tap("heat")
	_check(s.current.work.job=="tea_filter","tea filtered after timer")

func _paid_ticket() -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	await _tap("start")
	_check(game.archive.version>0,"brand new cafe saves on first entry")
	driver._until(s.shift,0,"pass")
	driver.free()
	await _frame(3)
	await _tap("deliver",1)
	for frame in range(_budget(3.0)):
		if s.current.phase=="receipt":break
		await _frame()
	_check(s.current.phase=="receipt" and s.shift.room.status(1)=="eating","first sale")
	var paid:=s.shift.pack().duplicate(true)
	var rev:=game.archive.version
	await _frame(_budget(2.1))
	if not _check(game.archive.version==rev and s.shift.pack()==paid,"looking at a receipt is read-only"):return
	await _load_game()
	_check(game.loaded and game.archive.version==rev,"resume the same receipt")
	await _tap("start")
	await _frame(_budget(20.0))
	_check(game.archive.version==rev and not game.archive.changed,"continuing into a receipt cannot race another device")
	_check(s.shift.room.status(1)=="eating","customer is still here while reading the thank-you")
	_check(s.shift.coins==paid.coins and s.shift.served==1,"no double payment")
	await _tap("room")
	await _frame(_budget(20.0))
	_check(s.shift.room.status(1)=="dirty","time passes in the dining room")
	await _tap("clean",1)
	await _frame(_budget(2.0))
	_check(s.shift.room.washed==1 and game.archive.version>rev,"service changes save normally")
	await _tap("back")
	await _tap("next")
	_check(s.current.number==1,"resume the next order")
	if not stopped:print("MEOW_RECEIPT_OK ",mode," ",passed," checks")
	get_tree().quit(int(stopped))

func _run() -> void:
	await _load_game()
	if args.has("receipt"):
		await _paid_ticket()
		return
	await _tap("start")
	await _tap("use")
	if not await _wait("","talk"):return
	await _tap("ask")
	await _tap("recommend","peach")
	await _tap("service")
	await _tap("assign","sua")
	await _tap("use")
	if not await _wait("","stock"):return
	await _tap("pin","leaves")
	await _turn(Vector2i(844,390))
	if not await _wait("cabinet"):return
	await _turn(Vector2i(768,1024))
	await _tap("take","leaves")
	await _tap("pin","peach")
	if not await _wait("cabinet"):return
	await _tap("take","peach")
	await _turn(Vector2i(390,844))
	var contents:=s.current.tray.duplicate()
	var anchor:=s.current.foot
	await _tap("notes")
	await _pause_trip()
	if stopped or not await _wait("monitor"):return
	_check(s.current.tray==contents,"same tray after rotating and pausing")
	await _snap("resumed-reader")
	await _tap("close")
	await _tap("return_station")
	await _turn(Vector2i(844,390))
	if not await _wait("","stock"):return
	_check(s.current.tray==contents and s.current.foot==anchor,"return to pantry anchor")
	await _tap("pin","ice")
	if not await _wait("cabinet"):return
	await _tap("take","ice")
	await _tap("use")
	if not await _wait("","make"):return
	for index in range(30):
		if s.current.work.portions:break
		if s.current.work.job=="water":await _interrupted_pour()
		elif s.current.work.job=="steep":await _interrupted_tea()
		else:await _work(s.current.work)
		for tick in range(_budget(3.0)):
			if not s.motion.task:break
			await _frame()
		if stopped:return
	_check(s.current.work.portions and s.current.work.job=="ice","manual ice")
	var scoop:=_find("scoop")
	if not _check(not scoop.is_empty(),"scoop reachable"):return
	_pointer(scoop.p,true)
	await _turn(Vector2i(768,1024))
	_pointer(scoop.p,false)
	await _frame(3)
	_check(s.current.work.count==0,"resize cancels an uncommitted scoop")
	await _tap("scoop")
	await _turn(Vector2i(844,390))
	await _frame(20)
	_check(s.current.work.count==1,"completed scoop counted just once")
	var index_before:=s.current.work.index
	await _tap("notes")
	_check(s.current.seeking and s.current.phase=="review","departure from workstation")
	await _load_game()
	_check(game.loaded and s.current.seeking and s.current.work.count==1,"reload in transit")
	await _tap("start")
	if not await _wait("monitor"):return
	await _turn(Vector2i(390,844))
	await _tap("close")
	await _tap("return_station")
	if not await _wait("","make"):return
	_check(s.current.work.index==index_before and s.current.work.count==1,"no extra scoop after travel")
	await _snap("resumed-scoop")
	await _lift_cup()
	_check(s.current.work.index==index_before+1,"confirm resumed portion")
	print("MEOW_RESUME_OK ",mode," ",passed," checks")
	get_tree().quit(int(stopped))
