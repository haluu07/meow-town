extends "res://tests/verify_play.gd"
## Begin at a late, legally earned evening. Walking, buying and bedding
## use the live hit map, real touch or mouse events and separate archives.
var base_dir: String
var fixture: Dictionary
var label: String

func _fixture() -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	var day:=CafeShift.new(driver.menu)
	for i in range(36000):
		if day.night.phase=="street" and day.coins>=3300:
			fixture=day.pack()
			print("NIGHT_FIXTURE day ",day.room.day,", ",day.served," tickets, ",day.coins," saved")
			break
		var code:=driver._act(day)
		if code=="invalid" or driver.failed or code=="too_dear":break
	_check(driver.failed==0 and not fixture.is_empty(),"earn enough for furniture")
	driver.free()

func _fresh(id: String,quiet: bool=false) -> void:
	label=id+("-quiet" if quiet else "")
	save_dir=base_dir.path_join(label)
	DirAccess.make_dir_recursive_absolute(save_dir)
	var start:=CafeSession.new()
	start.quiet=quiet
	start.southpaw=mode=="landscape"
	start.menu.language=int(args.has("en"))
	_check(start.shift.restore(fixture.duplicate(true)),"restore balanced late ledger")
	var disk:=CafeArchive.new(start,save_dir)
	_check(disk.save(),"fixture saved")
	await _load_game()
	_check(game.loaded and not s.recovered and s.quiet==quiet,"open fixture")
	_check(s.textures.has("art/mochi-lane") and game.evening_assets==["mochi-home"],"return to the street, defer only home")
	var title:="art/night-tall" if s.portrait else "art/night"
	var opposite:="art/night" if s.portrait else "art/night-tall"
	_check(s.textures.has(title) and not s.textures.has(opposite),"one night view for the title")
	_check(not s.textures.has("art/storeroom") and not s.textures.has("art/mochi-home"),"street resume skips the stockroom and defers the bedroom")
	await _tap("start")

func _press(code: int) -> void:
	_key(code,true)
	_key(code,false)

func _walk_to(target: String) -> void:
	var n:=s.shift.night
	if not _check(target==n.phase and not n.close_enough(),"start away from "+target):return
	# Start at a process boundary even if the preceding assertion took a screenshot.
	await _frame()
	var button:=_find("night_go")
	if not _check(not button.is_empty(),"walk control "+target):return
	var prev:=n.foot
	var started:=s.scene_clock
	var last:=started
	var direct:=((n.goal()-prev)/NightRoutine.SPEED).length()
	var largest:=0.0
	var landmark: float={"street":1324.0,"brush":503.0,"bed":1017.0}[target]
	var passed_landmark:=false
	_pointer(button.p,true)
	_pointer(button.p,false)
	for frame in range(_budget(direct+0.75)):
		await _frame()
		# A 12 Hz step covers twice the distance of a 24 Hz step. Check
		# each displacement against simulated time, including the first
		# and last frame and the vertical deflection around furniture.
		var dt:=s.scene_clock-last
		var diff:=n.foot-prev
		var edge:=n.floor_edge(n.foot.x)
		var raised:=diff.y>0 and absf(n.foot.y-edge)<.01
		var walking:=Vector2(diff.x,0.0 if raised else diff.y)
		if not _check(s.book=="" and dt>0,"uninterrupted walk %s frame %d dt %.4f %s"%[target,frame,dt,s.book]):return
		_check((walking/NightRoutine.SPEED).length()<=dt+.0001,"no position jump "+target)
		_check(absf(diff.y)<=maxf(NightRoutine.SPEED.y*dt,absf(diff.x)*.74)+.01,"no vertical snap "+target)
		_check(n.foot.y+.01>=edge,"stay in front of furniture")
		largest=maxf(largest,diff.length())
		if s.walk_to=="":break
		var crossing:=not passed_landmark and (n.foot.x-landmark)*(prev.x-landmark)<=0
		prev=n.foot
		last=s.scene_clock
		if crossing:
			passed_landmark=true
			await _snap(label+"-"+str({"street":"pot","brush":"plant","bed":"lamp"}[target]))
	var duration:=s.scene_clock-started
	_check(passed_landmark,"walk past obstacle "+target)
	_check(duration>=direct-.01 and duration<=direct+.25+get_process_delta_time()*2,"consistent walking time "+target)
	_check(n.close_enough() and n.foot.distance_to(n.goal())<3 and s.walk_to=="","exact destination "+target)
	if label=="bed-bloom":print("WALK ",target," seconds ",snappedf(duration,.001)," max step ",snappedf(largest,.01))
	await _frame(4)

func _shop(id: String) -> void:
	var n:=s.shift.night
	if id=="bed-mint":return
	var before:=s.shift.coins
	var shopping: Array=[id,"plant-daisy","lamp-peach","rug-paw","print-town"]
	await _tap("furniture")
	for which: String in shopping:
		await _tap("browse",NightRoutine.SHOP[which][0])
		await _tap("preview",which)
		await _tap("furnish",which)
		await _tap("buy",which)
		if stopped:return
	await _tap("back")
	_check(n.equipped.bed==id and n.equipped.size()==5 and s.shift.coins==before-n.cost(shopping),"full room charged once")
	await _snap(label+"-room")

func _bedroom(id: String) -> void:
	await _walk_to("street")
	await _tap("night_step","street")
	_check(s.shift.lights()==4 and s.shift.mastered==s.shift.records.values().count(3),"earned window lights on returning home")
	await _shop(id)
	await _walk_to("brush")
	for step: String in ["brush","rinse","wash","dry"]:
		var poses: Dictionary={"brush":["pj-up","pj-brush-l","pj-brush-r","pj-brush-l"],"rinse":["pj-rinse"],"wash":["pj-calm","pj-splash","pj-soap"],"dry":["pj-towel"]}
		for i in range(int(NightRoutine.COUNTS.get(step,1))):
			_check(game.home.sink_pose==poses[step][i],"pose before "+step+" "+str(i))
			if id=="bed-mint":await _snap(label+"-"+step+str(i))
			await _tap("night_step",step)
		if s.quiet:await _snap(label+"-after-"+step)
		if not s.quiet:
			var expected: Dictionary={"brush":"pj-brush-r","rinse":"pj-rinse","wash":"pj-splash","dry":"pj-towel"}
			var seq:=s.shift.sequence
			_check(s.finishing_sink and s.sink_action==step and game.home.sink_pose==expected[step],"last contact "+step)
			_check(_find("night_step").is_empty() and _find("night_gesture").is_empty() and _find("night_go").is_empty(),"no premature buttons "+step)
			_press(KEY_E)
			_press(KEY_D)
			_press(KEY_F)
			await _frame(1)
			_check(s.shift.sequence==seq and s.book=="" and s.shift.night.foot==NightRoutine.SINK,"no accidental sink skip")
			if id=="bed-mint":
				await _snap(label+"-finishing-"+step)
				_press(KEY_P)
				var progress:=s.sink_fraction
				await _frame(15)
				_check(s.book=="pause" and is_equal_approx(progress,s.sink_fraction),"sink pauses")
				await _tap("back")
			if id=="bed-bloom" and step=="rinse":
				await _load_game()
				_check(game.loaded and not s.finishing_sink and s.shift.night.phase=="wash" and s.shift.night.count==0,"reopen at next step")
				await _tap("start")
			await _finish_sink()
			_check(s.shift.sequence==seq and game.home.sink_pose!=expected[step],"contact ends without replay")
		else:_check(not s.finishing_sink,"quiet skips transition")
		if stopped:return
	await _walk_to("bed")
	await _snap(label+"-stand")
	var early:=_find("night_step","bed")
	await _tap("night_step","bed")
	if not s.quiet:
		_check(s.hopping and _find("night_step").is_empty() and _find("quilt").is_empty(),"no premature prompts")
		_pointer(early.p,true)
		_pointer(early.p,false)
		_press(KEY_E)
		await _frame(5)
		_check(s.hopping and s.shift.night.phase=="covers","rapid input cannot bypass jump")
		await _snap(label+"-hop")
		_press(KEY_P)
		var age:=s.scene_clock
		await _frame(12)
		_check(s.book=="pause" and s.hopping and is_equal_approx(s.scene_clock,age),"freeze during jump")
		await _tap("back")
	else:_check(not s.hopping,"reduced motion bypasses jump")
	await _pose("sit")
	await _frame(6)
	_check(Rect2(Vector2.ZERO,s.canvas).encloses(game.home.scene*Rect2(CafeHome.BED_BASE-Vector2(244,375),Vector2(488,375))),"whole bed in frame")
	_check(not _find("night_step","covers").is_empty() and not _find("quilt").is_empty(),"both controls ready")
	await _snap(label+"-sit")

func _cancel(p: Vector2) -> void:
	if touch:
		var e:=InputEventScreenTouch.new()
		e.position=p*s.zoom
		e.canceled=true
		e.index=0
		game._input(e)
	else:
		var e:=InputEventMouseButton.new()
		e.position=p*s.zoom
		e.canceled=true
		e.button_index=MOUSE_BUTTON_LEFT
		game._input(e)

func _interrupt() -> void:
	var seq:=s.shift.sequence
	var home_point: Vector2=_find("quilt").p
	for kind: String in ["tap","short","wrong","backtrack","cancel","rotate","pause","blur"]:
		_pointer(home_point,true)
		var offset:=Vector2.UP*s.quilt_span*.9
		if kind=="short":offset*=.68
		if kind=="wrong":offset=Vector2(.55,1.0)*s.quilt_span
		if kind=="tap":offset=Vector2.ZERO
		_drag(home_point+offset)
		await _frame(2)
		match kind:
			"rotate":
				var px:=view.size
				view.size=Vector2i(px.y,px.x)
				await _frame(3)
				view.size=px
				await _frame(3)
			"pause","blur":
				if kind=="blur":game.notification(NOTIFICATION_APPLICATION_FOCUS_OUT)
				else:_press(KEY_P)
				await _frame(3)
				_check(s.book=="pause","pause releases finger")
				await _tap("back")
			"backtrack":
				offset=Vector2.ZERO
				_drag(home_point)
			"cancel":_cancel(home_point+offset)
		_pointer(home_point+offset,false)
		await _frame(3)
		_check(s.shift.sequence==seq and s.shift.night.phase=="covers" and game.home.bed_pose=="sit","unfinished gesture "+kind)
		_check(s.input_action=="" and s.pointer_owner==-99 and s.quilt_drag==0,"release "+kind)
		if stopped:return
	_pointer(home_point,true)
	_drag(home_point+Vector2.UP*s.quilt_span*.6)
	await _frame(2)
	await _load_game()
	_check(game.loaded and not s.recovered and s.shift.night.phase=="covers","cancel partial drag on reload")
	_check(s.textures.has("art/mochi-home") and not s.textures.has("art/mochi-lane") and game.evening_assets.is_empty(),"resume in bed without decoding the street")
	await _tap("start")
	await _pose("sit")

func _drag_quilt(axis: Vector2) -> void:
	var p: Vector2=_find("quilt").p
	_pointer(p,true)
	var delta:=axis*s.quilt_span
	for pair: Array in [[.23,"grip"],[.55,"yawn"],[.79,"tuck"]]:
		_drag(p+delta*float(pair[0]))
		await _frame(3)
		_check(game.home.bed_pose==pair[1],"pose "+pair[1])
		_check(s.shift.night.phase=="covers" and _find("next_day").is_empty(),"no sleep before release")
		await _snap(label+"-"+pair[1])
	_pointer(p+delta*.79,false)
	_press(KEY_ESCAPE)
	await _frame(4)
	_check(s.book=="pause" and s.shift.night.phase=="sleeping","pause on release")
	var lift:=s.shift.night.quilt_start
	_check(absf(lift-.79)<.001,"keep lifted amount")
	await _load_game()
	_check(game.loaded and not s.recovered and absf(s.shift.night.quilt_start-lift)<.001,"no backwards jump after reload")
	await _tap("start")
	_check(game.home.bed_pose in ["tuck","sleep"],"quilt stays over Mochi")

func _finish_night(id: String,how: String) -> void:
	var coins:=s.shift.coins
	var stock:=s.shift.stock.remaining.duplicate()
	var seq:=s.shift.sequence
	match how:
		"button":
			await _tap("night_step","covers")
			for pose: String in ["grip","yawn","tuck"]:
				await _pose(pose)
				await _snap(label+"-"+pose)
		"keyboard":_press(KEY_E)
		"up","left":await _drag_quilt(Vector2.UP if how=="up" else Vector2.LEFT)
	_press(KEY_E)
	await _frame(2)
	_check(s.shift.sequence==seq+1 and s.shift.night.phase=="sleeping","one sleep on repeated input")
	await _pose("sleep")
	_check(s.shift.night.phase=="sleeping" and _find("next_day").is_empty(),"sleep before results")
	await _snap(label+"-sleep")
	for i in range(_budget(2.6)):
		if s.shift.night.phase=="recap":break
		await _frame()
	await _frame(3)
	_check(s.shift.night.phase=="recap" and s.shift.stock.remaining==stock and coins==s.shift.coins,"one recap, delivery not yet received")
	await _snap(label+"-recap")
	await _tap("next_day")
	await _load_game()
	_check(game.loaded and not s.recovered and s.shift.room.day==fixture.room.day+1 and s.shift.night.phase=="day","morning persisted")
	_check(s.shift.night.equipped.bed==id and s.shift.coins==coins and s.shift.stock.last_spent==fixture.stock.spent,"furniture and order retained")

func _run() -> void:
	base_dir=save_dir
	out_dir=out_dir.path_join("evening")
	DirAccess.make_dir_recursive_absolute(out_dir)
	_fixture()
	if stopped:return
	for test_case: Array in [["bed-mint","up"],["bed-bloom","left"],["bed-luna","button"],["bed-mint","keyboard"]]:
		var id: String=test_case[0]
		await _fresh(id,test_case[1]=="keyboard")
		if stopped:return
		await _bedroom(id)
		if stopped:return
		if test_case[1]=="up":await _interrupt()
		if stopped:return
		await _finish_night(id,test_case[1])
		if stopped:return
	print("MEOW_EVENING_OK ",mode," ",passed," checks, ",grabbed.size()," captures")
	get_tree().quit(int(stopped))
