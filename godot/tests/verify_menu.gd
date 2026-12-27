extends "res://tests/verify_route.gd"
## Record an ordinary, unmodified save before a guest arrives. From there,
## take the order, collect supplies, make and deliver it through real controls.
## Browser QA can replay each guest independently with no debug hooks.
var menu_paths:={}
var menu_dir:=""
var seed_dir:=""
var event_count:=0

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>1600000:_check(false,"menu watchdog")

func _ticket(seed: CafeSession) -> void:
	var id: String=seed.current.guest.dish
	var number:=seed.current.number
	save_dir=seed_dir.path_join(id)
	DirAccess.make_dir_recursive_absolute(save_dir)
	var disk:=CafeArchive.new(seed,save_dir)
	if not _check(disk.save(),"write pre-order save"):return
	var starter:=FileAccess.get_file_as_string(disk.file(disk.slot))
	await _load_game()
	if not _check(game.loaded and not s.recovered and s.current.number==number and s.current.guest.dish==id,"load ordinary save "+id):return
	events.clear()
	await _tap("start")
	var t:=s.current
	if t.phase=="till":await _walk("till")
	await _tap("ask")
	await _tap("recommend",id)
	if not _check(t.phase=="assign" and not t.shortage,"in-stock choice "+id):return
	if s.menu.eats_here(number) and s.shift.room.available()==0:
		await _tap("room")
		for i in range(_budget(25)):
			if s.shift.room.dirty()>0:break
			await _frame()
		await _tap("clean",s.shift.room.find_status("dirty"))
		await _frame(_budget(1.6))
		await _tap("back")
	await _tap("service")
	await _tap("assign",s.menu.expert(number))
	await _walk(t.recipe.zone)
	for pickup in range(t.recipe.needs.size()):
		var ingredient:=_next_supply(t)
		if not _check(ingredient!="","remaining ingredient at the current drawer"):return
		if s.book!="cabinet":
			await _tap("pin",ingredient)
			for tick in range(_budget(6)):
				if s.book=="cabinet":break
				await _frame()
			await _frame(2)
		if not _check(t.near()==s.menu.cabinet_of[ingredient] and s.book=="cabinet","reachable drawer "+ingredient):return
		await _tap("take",ingredient)
		if stopped or not _check(ingredient in t.tray,"received "+ingredient):return
	await _walk("bench")
	if not _check(t.phase=="make" and t.work.index==0,"all ingredients at bench"):return
	var stock:=s.shift.stock.remaining.duplicate()
	for i in range(220):
		if t.phase!="make" or stopped:break
		await _frame(2)
		await _work(t.work)
	if not _check(t.phase=="carry" and t.missed.is_empty() and s.shift.stock.remaining==stock,"perfect "+id):return
	await _walk("pass")
	if t.table>0:
		await _tap("deliver",t.table)
		for i in range(_budget(3)):
			if not t.serving():break
			await _frame()
	else:
		await _tap("hand",number)
	await _frame(3)
	if not _check(t.phase=="receipt" and s.shift.served==number+1 and s.shift.history.front().stars==3,"one receipt "+id):return
	_mark("end")
	var route:={"id":id,"guest":number,"width":view.size.x,"height":view.size.y,"jobs":t.jobs.size(),"events":events,"save":JSON.parse_string(starter),"receipt":s.shift.history.front()}
	var out:=FileAccess.open(menu_dir.path_join(id+".json"),FileAccess.WRITE)
	if not _check(out!=null,"save "+id):return
	out.store_string(JSON.stringify(route))
	out.close()
	menu_paths[id]=number
	event_count+=events.size()
	print("MENU_TICKET_OK ",id," guest ",number," steps ",t.jobs.size()," events ",events.size())

func _run() -> void:
	menu_dir=out_dir.path_join("menu")
	seed_dir=save_dir
	DirAccess.make_dir_recursive_absolute(menu_dir)
	var seed:=CafeSession.new()
	seed.music=false
	seed.sound=false
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=seed.menu
	var required: int=seed.menu.data.dishes.size()
	for i in range(24000):
		if stopped or menu_paths.size()==required:break
		if seed.current.phase=="till" and not menu_paths.has(seed.current.guest.dish):
			await _ticket(seed)
			if stopped:break
		if not _check(driver._act(seed.shift)!="invalid" and driver.failed==0,"valid pre-order path"):break
	driver.free()
	if not _check(menu_paths.size()==required,"every dish completes a legal order"):return
	var index:=FileAccess.open(menu_dir.path_join("index.json"),FileAccess.WRITE)
	index.store_string(JSON.stringify(menu_paths,"\t"))
	index.close()
	print("MEOW_MENU_OK ",mode," ",passed," checks, ",menu_paths.size()," dishes, ",event_count," events")
	get_tree().quit(int(stopped))
