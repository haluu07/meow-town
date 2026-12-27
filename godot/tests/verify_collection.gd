extends "res://tests/verify_journal.gd"
## The shelf is a view over paid orders. Exercise real tickets, rotation,
## browser-style resume and the detached training room through UI events.
const Shelf=CafeBooks.Shelf
var track:=false
var route: Array=[]

func _point(p: Vector2) -> Array:
	return [roundi(p.x*s.zoom),roundi(p.y*s.zoom)]

func _pointer(p: Vector2,down: bool) -> void:
	if track and down:
		var hit:=s.hit(p)
		route.append({"key":hit.get("key","touch"),"path":[_point(p)]})
	super._pointer(p,down)

func _drag(p: Vector2) -> void:
	if track:route.back().path.append(_point(p))
	super._drag(p)

func _lift_cup(up: bool=true) -> void:
	await super._lift_cup(up)
	if not args.has("pause-finish") or not game.practice.pending_step:return
	game._suspend()
	await _frame(4)
	_check(game.practice.suspended and not game.practice.finished,"interrupt before rating")
	var elapsed:=s.motion.u
	await _frame(_budget(1.5))
	_check(is_equal_approx(s.motion.u,elapsed) and game.practice.clean_rounds==0,"no movement or points while in background")
	await _tap("resume")
	_check(not game.practice.suspended,"resume the last gesture")

func _snap(tag: String) -> void:
	await super._snap(tag)
	if not track or tag not in ["untried","perfect","train","suggestion","art","success","after","returned"]:return
	var practice:=game.practice!=null and game.practice.visible
	var rect:=Rect2i(game.books.panel.grow(-10).position*s.zoom,game.books.panel.grow(-10).size*s.zoom)
	if practice:
		rect=Rect2i(Vector2(view.size)*Vector2(.10,.31),Vector2(view.size)*Vector2(.80,.63))
	route.append({"shot":tag,"crop":[rect.position.x,rect.position.y,rect.size.x,rect.size.y]})

func _mistakes() -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	for i in range(3):
		driver._until(s.shift,i,"talk")
		var ticket:=s.current
		if i<2:
			for option: String in ticket.advice:
				if option!=ticket.guest.dish:
					_check(s.shift.attempt("recommend",option)=="declined","guest refuses a different order")
					break
		driver._until(s.shift,i,"pass")
		if i==1:
			var mistake:=ticket.table%3+1
			_check(s.shift.attempt("deliver",mistake)=="wrong_table","wrong table on the second bill")
		driver._until(s.shift,i,"receipt")
		_check(s.shift.history[0].stars==[2,1,3][i],"guest rating "+str(i))
	_check(driver.failed==0 and driver._copy(s.shift),"legal archive with three real sales")
	driver.free()
	s.dirty=true
	game._edited()
	game._flush()
	await _frame(3)

func _pages(group: int) -> Array:
	await _tap("shelf",group)
	var ids: Array=[]
	for page in range(s.page_count):
		_check(s.page==page,"sequential paging")
		for a: Dictionary in s.actions:
			if a.key=="detail":
				_check(not _find("detail",a.arg).is_empty() and not ids.has(a.arg),"accessible dish "+a.arg)
				_check(s.menu.available(a.arg,s.shift.room.day),"no early practice")
				ids.append(a.arg)
			if a.key=="shelf":
				_check(a.area.size.y>=42 and not _find("shelf",a.arg).is_empty(),"touchable filter")
				for b: Dictionary in s.actions:
					if b.key in ["detail","page","back"]:_check(not b.area.intersects(a.area),"tabs outside cards")
		if s.page_count>1:await _tap("page",1)
	_check(s.page==0,"page wraps at end")
	return ids

func _run() -> void:
	if args.has("drills"):
		await _drills()
		return
	out_dir=out_dir.path_join("collection"+("-en" if args.has("en") else "-vi"))
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	s.menu.language=int(args.has("en"))
	await _tap("start")
	game.books.label_probe=_probe
	await _tap("pause")
	await _tap("guide")
	await _snap("first")
	var unlocked: Array=s.menu.data.dishes.filter(func(id: String)->bool:return s.menu.available(id,s.shift.room.day))
	_check(await _pages(Shelf.ALL)==unlocked,"full catalogue contains only open actions")
	_check(await _pages(Shelf.UNTRIED)==unlocked,"all new")
	_check((await _pages(Shelf.TRAIN)).is_empty(),"nothing to improve on entry")
	await _snap("empty")
	_check((await _pages(Shelf.PERFECT)).is_empty(),"no awards before a sale")
	await _snap("empty-stars")
	await _tap("back")
	await _tap("back")
	await _mistakes()
	if stopped:return
	var paid:=s.shift.pack().duplicate(true)
	await _load_game()
	track=captures
	var fixture: Dictionary
	if track:
		var slot:=game.archive.file(game.archive.slot)
		fixture={"id":"collection","width":view.size.x,"height":view.size.y,"save":JSON.parse_string(FileAccess.get_file_as_string(slot))}
	await _tap("start")
	_check(game.loaded and s.shift.records==paid.records,"scores survive reload")
	_check(s.shift.mastered==1 and s.shift.lights()==0,"no lights until three different dishes")
	await _tap("pause")
	game.books.label_probe=_probe
	await _tap("guide")
	_check(game.books.shelf==Shelf.ALL,"default catalogue")
	var version:=game.archive.version
	var one: Dictionary=s.shift.history[1]
	var two: Dictionary=s.shift.history[2]
	var three: Dictionary=s.shift.history[0]
	var new_items:=unlocked.filter(func(id: String)->bool:return not s.shift.records.has(id))
	_check(await _pages(Shelf.UNTRIED)==new_items,"exclude all sales")
	await _snap("untried")
	_check(await _pages(Shelf.PERFECT)==[three.dish],"3 stars only")
	await _snap("perfect")
	_check(await _pages(Shelf.TRAIN)==[one.dish,two.dish],"prioritise lower scores")
	await _snap("train")
	if not _find("drill").is_empty():
		var drill:=game.books.drill_for(one.dish)
		await _tap("drill",one.dish)
		if not _check(game.practice and game.practice.visible,"suggestion starts training"):return
		var host:=s
		s=game.practice.s
		_check(s.current.work.index==drill.index and s.current.number==one.n,"right technique and order")
		await _snap("suggestion")
		await _work(s.current.work)
		_check(game.practice.finished and game.practice.corrections==0 and game.practice.clean_rounds==1,"one latte heart by hand")
		await _frame(4)
		await _snap("success")
		await _tap("exit_practice")
		s=host
		_check(s.book=="recipe" and not _find("practise",drill.index).is_empty(),"return to the suggested step")
		await _snap("after")
		await _tap("back")
		await _snap("returned")
	if track:
		track=false
		fixture.route=route
		var file:=FileAccess.open(out_dir.path_join("route.json"),FileAccess.WRITE)
		file.store_string(JSON.stringify(fixture,"\t"))
		file.close()
	await _press(KEY_ENTER)
	_check(s.book=="recipe" and s.detail==one.dish and s.recipe_sale==one,"keyboard reopens actual guest order")
	await _snap("rematch")
	await _tap("practise",0)
	if not _check(game.practice and game.practice.visible,"training on the selected bill"):return
	var shop:=s
	s=game.practice.s
	_check(s.current.number==one.n and s.current.cat==one.cat and s.current.jobs==s.menu.served_tasks(one.n,one.dish),"staff, guest and quantities")
	await _snap("practice")
	await _work(s.current.work)
	await _tap("exit_practice")
	s=shop
	await _tap("back")
	_check(game.books.shelf==Shelf.TRAIN and not _find("detail",one.dish).is_empty(),"same filter after training")
	await _tap("shelf",Shelf.ALL)
	_check(s.recipe_sale.is_empty(),"clear personalised recipe")
	await _tap("detail",one.dish)
	_check(s.recipe_sale.is_empty(),"standard menu still uses the house recipe")
	await _tap("back")
	await _press(KEY_RIGHT)
	_check(s.page==1,"keyboard next page")
	var before:=game.books.first_dish
	var size_before:=view.size
	await _rotate(Vector2i(size_before.y,size_before.x))
	_check(game.books.first_dish<=before and (s.page==s.page_count-1 or before<game.books.first_dish+_cards_on_page()),"first visible card stays in view")
	await _rotate(size_before)
	await _tap("back")
	_check(game.archive.version==version and s.shift.pack()==paid,"browsing and training never write a sale")
	await _tap("back")
	if not quick:
		# Progress legally past the 30-bill history limit. Retain records
		# for dishes that haven't appeared in the recent journal.
		await _advance(s.menu.first(s.menu.last_launch)+1)
		_check(s.shift.history.size()==30 and s.shift.records.size()>30,"scores outlive the journal")
		await _tap("pause")
		await _tap("guide")
		_check(await _pages(Shelf.ALL)==s.menu.data.dishes,"all dishes reachable after final launch")
		var mastered: Array=s.menu.data.dishes.filter(func(id: String)->bool:return s.shift.records.get(id,0)==3)
		_check(s.shift.mastered==mastered.size() and s.shift.lights()==4,"repeated sales do not inflate star count")
		_check(await _pages(Shelf.PERFECT)==mastered,"all lifetime bests, no duplicates")
		await _snap("late")
		await _tap("page",1)
		var selected: String=_find("detail").row.arg
		await _tap("detail",selected)
		await _rotate(Vector2i(size_before.y,size_before.x))
		await _tap("back")
		_check(game.books.shelf==Shelf.PERFECT and not _find("detail",selected).is_empty(),"restore selected card after recipe rotation")
		await _snap("turned")
		await _tap("back")
		await _tap("back")
		await _advance(s.menu.first(s.menu.last_launch+1))
		_check(s.shift.mastered==s.menu.data.dishes.size() and s.shift.lights()==5,"all five lights can be earned")
		await _load_game()
		_check(game.loaded and s.shift.lights()==5,"full collection survives reload")
	if not issues.is_empty():print("COLLECTION_LABELS ",issues)
	_check(issues.is_empty(),"legible menu")
	if not stopped:print("MEOW_COLLECTION_OK ",mode," ",passed," checks ",grabbed.size()," screenshots")
	get_tree().quit(int(stopped))

func _cards_on_page() -> int:
	var grid:=game.books.inner.size.y-51
	var rows:=clampi(floori(grid/(88 if s.portrait else 92)),2,5)
	return rows*(2 if s.portrait else 3)

func _drill_round(index: int,streak: int) -> void:
	_check(game.practice.single_step and s.current.work.index==index,"start at suggested technique")
	for move in range(32):
		if game.practice.finished or stopped:break
		await _work(s.current.work)
	_check(game.practice.finished and game.practice.clean_rounds==streak,"drill goal "+s.current.guest.dish)
	_check(s.current.work.index==index and not game.practice.pending_step,"stop before next utensil")
	await _frame(3)

func _drills() -> void:
	# Earn lower ratings through real wrong suggestions. A long season leaves
	# recent orders AND expired bills in the same training catalogue.
	out_dir=out_dir.path_join("drills"+("-en" if args.has("en") else "-vi"))
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	s.menu.language=int(args.has("en"))
	s.quiet=args.has("quiet")
	await _tap("start")
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	var total:=s.menu.first(s.menu.last_launch+1)
	for i in range(total):
		driver._until(s.shift,i,"talk")
		var t:=s.current
		for option: String in t.advice:
			if option!=t.guest.dish:
				_check(s.shift.attempt("recommend",option)=="declined","wrong suggestion")
				break
		driver._until(s.shift,i,"receipt")
		_check(s.shift.history.front().stars<3,"training rating")
	_check(driver.failed==0 and driver._copy(s.shift),"replayable paid season")
	driver.free()
	if stopped:return
	s.dirty=true
	game._edited()
	game._flush()
	await _frame(4)
	await _tap("pause")
	await _tap("guide")
	game.books.label_probe=_probe
	var version:=game.archive.version
	var paid:=JSON.stringify(s.shift.pack())
	var ids:=await _pages(Shelf.TRAIN)
	if not _check(ids.size()==s.menu.data.dishes.size(),"every dish on training shelf"):return
	var exact:=0
	var samples:=0
	var methods: Dictionary={}
	var examples:={"heart-latte":"art","peach":"steep","butter":"bake","croissant":"bake","matcha":"whisk","black":"extract","dragon-soda":"lift","mango-ice":"blend"}
	for id: String in ids:
		if stopped:return
		if _find("detail",id).is_empty():await _tap("page",1)
		var drill:=game.books.drill_for(id)
		var tasks:=s.menu.served_tasks(drill.n,id)
		var job: String=tasks[drill.index].job
		methods[job]=int(methods.get(job,0))+1
		_check(job not in RecipeStep.RESTS and tasks[drill.index].method!="place","choose an active technique")
		if id in examples:_check(job==examples[id],"relevant technique "+id)
		var sale: Dictionary={}
		for row: Dictionary in s.shift.history:
			if row.dish==id and not row.cut:
				sale=row
				break
		if sale.is_empty():samples+=1
		else:exact+=1
		_check(drill.n==sale.get("n",-1),"use the latest eligible order")
		await _tap("detail",id)
		_check(s.recipe_sale==sale and not _find("quick_step",id).is_empty(),"accessible drill even on full page")
		if id in examples:await _snap("entry-"+id)
		await _tap("quick_step",id)
		if not _check(game.practice!=null and game.practice.visible,"open "+id):return
		var shop:=s
		s=game.practice.s
		game.practice.label_probe=_probe
		_check(s.current.jobs==tasks and game.practice.clean_rounds==0,"isolated recipe and streak")
		await _drill_round(drill.index,1)
		if id in examples:await _snap("done-"+id)
		if id=="peach":
			await _tap("repeat")
			await _drill_round(drill.index,2)
			await _press(KEY_R)
			await _drill_round(drill.index,3)
			await _snap("streak")
			await _tap("repeat")
			await _tap("heat")
			await _frame(_budget(9))
			await _tap("heat")
			_check(game.practice.corrections==1 and not game.practice.finished,"oversteeped tea stays in practice")
			await _drill_round(drill.index,0)
		await _tap("exit_practice")
		s=shop
		_check(not _find("practise",drill.index).is_empty(),"back on correct step")
		await _tap("back")
		_check(not _find("detail",id).is_empty(),"back on correct page")
		_check(JSON.stringify(s.shift.pack())==paid and game.archive.version==version,"no changes to shop or archive")
	_check(exact>0 and samples>0,"both exact and house orders")
	if not issues.is_empty():print("DRILL_LABELS ",issues)
	_check(issues.is_empty(),"drill labels")
	if not stopped:print("MEOW_DRILLS_OK ",mode," ",ids.size()," recipes ",exact," recent ",samples," standard ",passed," checks ",methods)
	get_tree().quit(int(stopped))
