extends "res://tests/verify_play.gd"
## Press the painted arrow, including where it sits over a different
## workstation. The player still has to choose each ingredient and table.

func _visit(phase: String,guest: int) -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	driver._until(s.shift,guest,phase)
	driver.free()
	s.dirty=true
	await _frame(3)
	var t:=s.current
	var floor_view:=game.floor_view
	var id:=s.visible_target()
	if not _check(t.phase==phase and id!="","goal for "+phase):return
	var point: Vector2=t.stop_at(id).at
	var dest_x: float=(floor_view.world*point).x
	var to_left:=dest_x<s.canvas.x*.5
	var edge:=dest_x<64 or dest_x>s.canvas.x-64
	var q: Vector2
	if edge:
		q=Vector2(29 if to_left else s.canvas.x-29,(floor_view.world*Vector2(point.x,286 if phase=="stock" else 761)).y)
	else:
		var place:=_find("place",id)
		if not _check(not place.is_empty(),"visible station "+id):return
		q=place.p
	var hit:=s.hit(q)
	await _snap(phase+("-arrow" if edge else "-station"))
	if not _check(hit.get("key")=="place" and hit.get("arg")==id,"tap arrow for "+id+" at "+str(q)+" got "+str(hit)):return
	if mode=="portrait":_check(edge and to_left==(phase=="stock"),"both directions in a narrow viewport")
	if edge:
		var rect: Rect2=hit.area
		_check(Rect2(Vector2.ZERO,s.canvas).encloses(rect) and minf(rect.size.x,rect.size.y)*s.zoom>=43.99,"whole touch area on screen")
		for d: Vector2 in [Vector2.UP,Vector2.DOWN,Vector2.LEFT,Vector2.RIGHT]:
			_check(s.hit(q+d*18)==hit,"same station across the painted arrow")
	var stock:=s.shift.stock.remaining.duplicate()
	var seq:=s.shift.sequence
	_pointer(q,true)
	_drag(q+Vector2(0,220))
	_pointer(q+Vector2(0,220),false)
	await _frame(3)
	_check(s.shift.sequence==seq and s.walk_to=="" and not s.moving,"drag away to cancel")
	_pointer(q,true)
	_pointer(q,false)
	await _frame(2)
	_check(s.walk_to==id and s.moving,"start walking to "+id)
	for i in range(_budget(5)):
		if s.walk_to=="":break
		await _frame()
	await _frame(3)
	_check(s.shift.stock.remaining==stock and seq+1==s.shift.sequence,"single interaction on arrival")
	if phase=="stock":
		_check(s.book=="cabinet" and t.opened==id and t.tray.is_empty(),"choose the ingredient yourself")
	else:
		_check(t.phase=="pass" and not t.serving(),"choose the correct table yourself")
	await _snap(phase+"-arrived")

func _run() -> void:
	out_dir=out_dir.path_join("wayfinding")
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
	s.assist=true
	s.quiet=args.has("quiet")
	s.menu.language=int(args.has("en"))
	await _visit("stock",0)
	if stopped:return
	await _tap("back")
	await _visit("carry",0)
	if stopped:return
	print("MEOW_WAYFINDING_OK ",mode," ",passed," checks")
	get_tree().quit(0)
