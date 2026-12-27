extends "res://tests/verify_route.gd"
## Play an optional pair by touch or mouse, with real recipes, the kitchen
## clock, both handoffs and a disk restart between payments.
var peak_day:=3
var first:=0
var limit:=0
var tip:=0
var elapsed:=0
var issues: Array[String]=[]

func _ready() -> void:
	super._ready()
	if args.has("late"):peak_day=8
	elif args.has("middle"):peak_day=5
	out_dir=out_dir.path_join("peak-"+str(peak_day)+("-en" if args.has("en") else "-vi"))
	DirAccess.make_dir_recursive_absolute(out_dir)

func _probe(value: String,r: Rect2,fs: int,tw: float,layer: String) -> bool:
	if fs<13 or tw>r.size.x+1.25 or not Rect2(Vector2.ZERO,s.canvas).grow(2).encloses(r):
		var issue:="%s %s %s fs%d %.1f"%[layer,value,r,fs,tw]
		if not issues.has(issue):issues.append(issue)
	return true

func _watch_labels() -> void:
	for layer in ["hud","order","room","books","closing","bench"]:
		game.get(layer).label_probe=_probe.bind(layer)

func _snap(tag: String) -> void:
	if tag in ["offer","help","near-ready","countdown","second-final","diary","peak-tip","pair-bonus","journal-recipe"] or tag.begins_with("paid-") or tag.begins_with("handoff-"):
		_mark("capture",tag)
	if not captures or grabbed.has(tag):return
	grabbed[tag]=true
	await RenderingServer.frame_post_draw
	var img:=view.get_texture().get_image()
	_check(img!=null and img.save_png(out_dir.path_join(tag+".png"))==OK,"peak screenshot "+tag)

func _kitchen(stop_early: bool) -> void:
	var t:=s.current
	for i in range(200):
		if stopped:return
		await _frame(2)
		match t.phase:
			"walk":await _walk(t.recipe.zone)
			"stock":
				if t.full():await _walk("bench")
				else:
					var id:=_next_supply(t)
					if not _check(id!="","next supply available"):return
					if s.book!="cabinet":
						await _tap("pin",id)
						for tick in range(_budget(8)):
							if s.book=="cabinet":break
							await _frame()
						await _frame(2)
					await _tap("take",id)
			"make":
				if stop_early and t.active_index==t.jobs.size()-1:return
				await _work(t.work)
			"carry":return
			_:
				_check(false,"unexpected pair phase "+t.phase)
				return
	_check(false,"pair prep did not finish")

func _serve(n: int) -> void:
	_check(s.current.phase=="pass" and s.current.number==n,"serve in receipt order")
	await _snap("handoff-"+str(n))
	if s.current.table>0:
		await _tap("deliver",s.current.table)
		for i in range(_budget(5)):
			if s.current.phase=="receipt":break
			await _frame()
	else:await _tap("hand",n)
	await _frame(3)
	_check(s.current.phase=="receipt","payment only after handoff")
	await _snap("paid-"+str(n))

func _run() -> void:
	await _load_game()
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	var run:=CafeShift.new(s.menu)
	_check(driver._reach_offer(run,peak_day) and driver.failed==0 and s.shift.restore(run.pack()),"reach today's first offer with legal actions")
	driver.free()
	first=s.current.number
	limit=CounterData.peak_ms(peak_day)
	tip=CounterData.peak_tip(peak_day)
	s.menu.language=int(args.has("en"))
	var start_folder:=save_dir.path_join("start")
	DirAccess.make_dir_recursive_absolute(start_folder)
	var disk:=CafeArchive.new(s,start_folder)
	_check(disk.save(),"create pre-pair archive")
	var starter:Dictionary=JSON.parse_string(FileAccess.get_file_as_string(disk.file(disk.slot)))
	events.clear()
	s.dirty=true
	await _frame(3)
	await _tap("start")
	_watch_labels()
	_check(s.shift.offer() and s.shift.peak_possible(),"expected available pair")
	await _snap("offer")
	await _tap("pause")
	await _tap("help")
	for i in range(6):await _tap("page",1)
	_check(s.page==6,"peak instructions")
	await _snap("help")
	await _tap("back")
	await _tap("back")
	await _tap("second")
	if s.current.phase=="till":await _tap("use")
	await _tap("ask")
	await _tap("recommend",s.current.guest.dish)
	await _tap("service")
	var cat:=s.menu.expert(first+1)
	if s.shift.partner.cat==cat:cat="cam" if cat!="cam" else "muc"
	await _tap("assign",cat)
	await _kitchen(true)
	_check(s.shift.double_time==0 and not s.shift.freshness(),"no timer before plating")
	await _snap("near-ready")
	await _tap("swap")
	await _kitchen(false)
	_check(s.shift.freshness() and s.shift.double_time<1300,"mandatory finish animation excluded")
	await _snap("countdown")
	await _tap("pause")
	var at:=s.shift.double_time
	await _frame(_budget(1))
	_check(s.shift.double_time==at,"pause holds peak clock")
	await _tap("back")
	await _walk("pass")
	_check(s.current.number==first+1 and s.shift.partner.phase=="pass","parked and auto-swapped")
	await _snap("second-final")
	await _kitchen(false)
	await _walk("pass")
	if not _check(s.shift.peak_possible() and s.shift.double_time>0 and s.shift.double_time<=limit and not s.shift.freshness(),"real pair within target "+str(s.shift.double_time)):return
	elapsed=roundi(s.shift.double_time)
	var before:=s.shift.coins
	await _serve(first)
	_check(s.shift.history[0].get("peak_ms")==elapsed and s.shift.history[0].bonus==12,"record time before travel")
	await _load_game()
	_check(game.loaded and s.current.phase=="receipt" and s.shift.room.peak_income==0,"reload after first payment")
	await _tap("start")
	_watch_labels()
	await _tap("next")
	_check(s.shift.pending_tip()==tip,"next delivery still eligible")
	await _serve(first+1)
	var bills:=s.shift.history
	_check(s.shift.room.peak_income==tip and bills[0].get("tip")==tip,"tip goes to second receipt")
	_check(before+bills[0].coins+bills[1].coins-bills[0].fee-bills[1].fee==s.shift.coins,"net revenue reconciles")
	await _tap("diary")
	await _snap("diary")
	var cash:=s.shift.coins
	await _tap("sale",0)
	for i in range(2):
		var lines:=game.books._sale_lines(bills[i])
		var total:=0
		for row: Array in lines:total+=int(row[1])
		_check(total==bills[i].coins-bills[i].fee,"reconcile paired receipt")
		_check(lines.any(func(row: Array)->bool:return row[1]==(tip if i==0 else 12)),"tip on second order, bonus on first")
		await _snap("peak-tip" if i==0 else "pair-bonus")
		if i==0:
			await _tap("detail",bills[i].dish)
			await _snap("journal-recipe")
			await _tap("back")
			await _tap("page",1)
	await _tap("back")
	_check(s.book=="diary" and s.shift.coins==cash,"opening a receipt cannot pay twice")
	await _tap("back")
	_mark("end")
	var route:={"id":"peak-"+str(peak_day),"guest":first,"peak":tip,"limit":limit,"width":view.size.x,"height":view.size.y,
		"events":events,"save":starter,"receipts":bills.slice(0,2)}
	var file:=FileAccess.open(out_dir.path_join("route.json"),FileAccess.WRITE)
	if not _check(file!=null,"write browser pair"):return
	file.store_string(JSON.stringify(route))
	file.close()
	# Finish the day via legal transitions to render the actual recap.
	var finish:=preload("res://tests/verify_logic.gd").new()
	finish.menu=s.menu
	var rest:=CafeShift.new(s.menu)
	_check(rest.restore(s.shift.pack()),"settled shift reloads")
	for step in range(1800):
		if rest.night.phase=="recap":break
		if finish._act(rest)=="invalid":break
	_check(rest.night.phase=="recap" and finish.failed==0 and s.shift.restore(rest.pack()),"reach summary")
	finish.free()
	s.dirty=true
	await _frame(5)
	await _snap("summary")
	_check(s.shift.room.peak_income==tip,"no tip on day transition")
	await _tap("next_day")
	_check(s.shift.room.day==peak_day+1 and s.shift.room.peak_income==0,"new day starts clean")
	if not issues.is_empty():print("PEAK_LABEL_ISSUES ",issues)
	_check(issues.is_empty(),"minimum label size and safe bounds")
	if not stopped:print("MEOW_PEAK_OK ",mode," day ",peak_day," time ",elapsed,"/",limit," ms · ",tip," coins · ",passed," checks · ",grabbed.size()," captures")
	get_tree().quit(int(stopped))
