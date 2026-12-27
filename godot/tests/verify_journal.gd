extends "res://tests/verify_play.gd"
## Reopen the real ledger, including older days, while the café is paused.
## Page changes, viewing art and opening the recipe must be read-only.
var issues: Array[String]=[]
var seen:=0

func _probe(value: String,rect: Rect2,fs: int,width: float) -> bool:
	if fs<13 or width>rect.size.x+1.25 or not Rect2(Vector2.ZERO,s.canvas).grow(2).encloses(rect):
		if issues.size()<10:issues.append("%s %s fs%d %.1f"%[value,rect,fs,width])
	return true

func _advance(goal: int) -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	for i in range(12000):
		if s.shift.served==goal:break
		if driver._act(s.shift)=="invalid":break
	_check(s.shift.served==goal and driver.failed==0,"complete legal orders")
	driver.free()
	s.dirty=true
	game._edited()
	game._flush()
	await _frame(3)

func _bill(index: int) -> void:
	var row: Dictionary=s.shift.history[index]
	if not _check(s.book=="sale" and s.page==index and s.page_count==s.shift.history.size(),"same selected receipt after page change"):return
	var lines: Array=game.books._sale_lines(row)
	var total:=0
	for line: Array in lines:total+=int(line[1])
	_check(total==row.coins-row.fee,"net amount "+row.dish)
	_check(lines[0][1]==s.menu.data.barMenu[row.dish].price,"served price "+row.dish)
	var expected: Array=[lines[0][1]]
	for value: int in [(row.stars-1)*3,mini(5,row.streak),row.bonus,row.get("tip",0),-row.cut,-row.fee]:
		if value:expected.append(value)
	_check(lines.map(func(line: Array)->int:return line[1])==expected,"each reward and fee appears once "+row.dish)
	_check(s.actions.all(func(a: Dictionary)->bool:return a.key in ["page","shield","back","detail","photo"]),"receipt covers underlying actions")
	_check(not _find("detail",row.dish).is_empty(),"recipe on receipt")
	_check(not _find("photo",index).is_empty(),"photo of selected order")
	_check(s.keyboard_choices().front().key=="detail","enter still opens the recipe")
	if s.menu.data.barMenu[row.dish].zone!="oven":
		var drink:=game.books.finished_drink(row.dish,row.n)
		var original: Dictionary=s.menu.visit(row.n)
		_check(drink.cached_jobs==s.menu.tasks(row.n,row.dish if original.dish!=row.dish else ""),"guest amounts "+row.dish)
		if not row.art.is_empty():
			_check(drink.foam_lines==row.art,"player's latte strokes "+row.dish)
			await _snap("art-"+row.dish)
	if row.fee>0:await _snap("fee")
	if row.cut>0:await _snap("rush" if row.rush else "swap")
	if index==0 or row.dish in ["peach","matcha","berry","boba","croissant"]:await _snap("bill-"+row.dish)
	seen+=1

func _photo(index: int,rotate: bool=false) -> void:
	var row: Dictionary=s.shift.history[index]
	game._command("photo",index+1)
	_check(s.book=="sale","ignore an obsolete card target")
	if rotate:await _press(KEY_Z)
	else:await _tap("photo",index)
	await _frame(2)
	if not _check(s.book=="photo" and game.books.photo!=null,"open photo "+row.dish):return
	var card:=game.books.photo
	_check(is_same(card.sale,row) and card.WINDOW.encloses(card.subject),"framed paid order "+row.dish)
	_check(game.books.photo_area.size.x>=255 and game.books.photo_area.size.y>300,"photo big enough")
	_check(not _find("save_photo").is_empty() and _find("detail").is_empty(),"only photo controls")
	for key in ["back","save_photo"]:
		var button: Rect2=_find(key).row.area
		_check(not button.intersects(game.books.photo_area) and Rect2(Vector2.ZERO,s.canvas).encloses(button),"unobstructed button "+key)
	_check(s.actions.all(func(a: Dictionary)->bool:return a.key in ["back","shield","save_photo"]),"no control leaks")
	_check(s.hit(game.books.photo_area.get_center()).key=="shield","photo is safe to touch")
	if not row.art.is_empty():
		_check(card.finished_drink(row.dish,row.n).foam_lines==row.art,"original strokes on the card")
	await _snap("memory-"+row.dish)
	if rotate:
		var original:=view.size
		await _rotate(Vector2i(original.y,original.x))
		_check(s.book=="photo" and game.books.photo==card and is_same(card.sale,row),"keep original photo")
		await _rotate(original)
		await _press(KEY_ESCAPE)
	else:await _tap("back")
	_check(s.book=="sale" and s.page==index and not is_instance_valid(card),"free camera and return to exact receipt")

func _press(code: int) -> void:
	_key(code,true)
	_key(code,false)
	await _frame(3)

func _rotate(dim: Vector2i) -> void:
	view.size=dim
	await _frame(5)
	_check(game.size==Vector2(dim),"rotation propagated")

func _practise_sale(index: int,step: int,tag: String) -> void:
	var row: Dictionary=s.shift.history[index]
	var seq:=s.menu.tasks(row.n,row.dish if s.menu.visit(row.n).dish!=row.dish else "")
	await _tap("detail",row.dish)
	for i in range(20):
		if not _find("practise",step).is_empty():break
		await _tap("page",1)
	if not _check(s.book=="recipe" and s.recipe_sale==row and not _find("practise",step).is_empty(),"find historical step"):return
	await _snap("recipe-"+tag)
	var player:=s
	await _tap("practise",step)
	if not _check(game.practice and game.practice.visible,"practice from the journal"):return
	s=game.practice.s
	_check(s.current.jobs==seq and s.current.number==row.n and s.current.cat==row.cat,"original customisation and employee")
	_check(s.current.art.is_empty() and s.current.work.index==step,"practice starts fresh at selected step")
	await _snap("practice-"+tag)
	var original:=view.size
	await _rotate(Vector2i(original.y,original.x))
	_check(s.current.work.index==step and s.current.jobs==seq,"reshape keeps sample")
	await _rotate(original)
	if tag=="art":
		await _work(s.current.work)
		if stopped:return
		_check(game.practice.finished and not s.current.art.is_empty(),"new latte drawing accepted")
		await _snap("complete-art")
	else:
		_check(not _find("scoop").is_empty() and s.current.work.portions,"custom measure")
		await _tap("scoop")
		_check(s.current.work.count==1,"real practice gesture")
	await _tap("exit_practice")
	s=player
	_check(s.book=="recipe" and not _find("practise",step).is_empty(),"returns to selected recipe step")
	await _tap("back")
	_check(s.book=="sale" and s.page==index and s.recipe_sale.is_empty(),"returns to historical receipt")

func _shortages() -> void:
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	var day:=CafeShift.new(s.menu)
	driver._until(day,5,"receipt")
	driver._act(day)
	day.attempt("warehouse")
	driver._buy(day)
	driver._buy(day)
	_check(day.attempt("add_pack","ice")=="adjusted" and day.attempt("check_order")=="check_order","buy ice but no jasmine")
	_check(day.attempt("submit")=="ordered" and day.attempt("close_day")=="closed","deliver incomplete order")
	driver._sleep(day,false)
	_check(day.attempt("next_day")=="morning" and driver._act(day)=="visit","next customer")
	_check(day.attempt("recommend",day.current.guest.dish)=="sold_out","out of stock")
	for rush: bool in [false,true]:
		var branch:=driver._branch(day)
		if rush:_check(branch.attempt("express")=="express","express charge")
		else:_check(branch.attempt("substitute",branch.stock.alternatives(branch.current)[0])=="substituted","replacement")
		driver._until(branch,6,"receipt")
		_check(driver.failed==0 and s.shift.restore(branch.pack()),"legal sale")
		s.dirty=true
		await _frame(3)
		await _tap("diary")
		await _tap("sale",0)
		await _bill(0)
		_check(s.shift.history[0].cut==(12 if rush else 8) and s.shift.history[0].stars==(2 if rush else 1),"right penalty")
		await _photo(0)
		await _tap("detail",s.shift.history[0].dish)
		await _tap("practise",0)
		if not _check(game.practice and game.practice.visible,"practise replacement"):break
		var sample:=game.practice.s.current
		_check(sample.guest.dish==branch.current.guest.dish and sample.jobs==branch.current.jobs,"serve the substitute, never the missing original")
		await _press(KEY_ESCAPE)
		await _tap("back")
		await _tap("back")
		await _tap("back")
	driver.free()

func _run() -> void:
	out_dir=out_dir.path_join("journal-"+("en" if args.has("en") else "vi"))
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	s.menu.language=int(args.has("en"))
	await _tap("start")
	await _tap("pause")
	game.books.label_probe=_probe
	await _tap("diary")
	game._command("sale",0)
	game._command("photo",0)
	_check(s.book=="diary" and _find("sale").is_empty(),"empty journal")
	await _tap("back")
	await _advance(1)
	await _tap("diary")
	_check(_find("sale",1).is_empty(),"one order")
	await _tap("sale",0)
	await _bill(0)
	_check(_find("page").is_empty(),"single bill has no pager")
	await _tap("back")
	await _tap("back")
	await _advance(31)
	await _load_game()
	_check(game.loaded and s.shift.history.size()==30,"restore last thirty before opening")
	await _tap("start")
	await _tap("pause")
	game.books.label_probe=_probe
	await _tap("diary")
	var packed:=JSON.stringify([s.shift.pack(),s.prefs()])
	var revision:=game.archive.version
	await _snap("list")
	_check(not _find("page",1).is_empty(),"more than one ledger page")
	await _tap("page",1)
	var from_page:=s.page
	var selected: int=s.keyboard_choices()[0].arg
	_check(selected>0,"choose older sale")
	await _tap("sale",selected)
	if stopped:return
	await _bill(selected)
	var id: String=s.shift.history[selected].dish
	await _tap("detail",id)
	_check(s.book=="recipe" and s.detail==id,"correct recipe")
	await _tap("back")
	_check(s.book=="sale" and s.page==selected,"return to same receipt")
	_key(KEY_ESCAPE,true)
	_key(KEY_ESCAPE,false)
	await _frame(3)
	_check(s.book=="diary" and s.page==from_page,"escape restores ledger page")
	await _tap("page",-1)
	await _tap("sale",0)
	for index in range(30):
		if stopped:return
		await _bill(index)
		if index==29 or s.shift.history[index].dish in ["boba","matcha","heart-latte","croissant","peach"]:
			await _photo(index,index==29)
		await _tap("page",1)
	_check(s.page==0,"wrap to most recent")
	await _tap("page",-1)
	_check(s.page==29,"wrap to oldest")
	var original:=view.size
	await _rotate(Vector2i(original.y,original.x))
	_check(s.book=="sale" and s.page==29,"keep receipt when rotating")
	await _press(KEY_RIGHT)
	_check(s.page==0,"next receipt from keyboard")
	await _press(KEY_LEFT)
	_check(s.page==29,"previous receipt from keyboard")
	await _tap("back")
	_check(s.book=="diary" and not _find("sale",29).is_empty(),"back reveals current bill after rotation")
	var first: int=s.keyboard_choices()[0].arg
	await _rotate(original)
	_check(not _find("sale",first).is_empty(),"keep first visible entry on reflow")
	await _press(KEY_ENTER)
	_check(s.book=="sale","open a receipt by keyboard")
	var sample:=-1
	var step:=-1
	var art:=-1
	for i in range(s.shift.history.size()):
		var row: Dictionary=s.shift.history[i]
		if not row.art.is_empty():art=i
		var seq:=s.menu.tasks(row.n)
		for j in range(seq.size()):
			if seq[j].manual and seq[j].get("unit",1)>1 and sample<0:
				sample=i
				step=j
	_check(sample>=0 and art>=0,"found a drink with a personalised measure and a latte")
	for target: int in [sample,art]:
		for i in range(30):
			if s.page==target:break
			await _tap("page",1)
		if target==sample:await _practise_sale(target,step,"measure")
		else:await _practise_sale(target,s.menu.tasks(s.shift.history[target].n).size()-1,"art")
		if stopped:return
	await _tap("back")
	await _tap("back")
	_check(s.book=="pause","resume from pause only")
	_check(JSON.stringify([s.shift.pack(),s.prefs()])==packed and game.archive.version==revision,"no change to save, stock, timer or wallet")
	await _shortages()
	if not issues.is_empty():print("JOURNAL_LABELS ",issues)
	_check(issues.is_empty(),"all receipt labels readable")
	if not stopped:print("MEOW_JOURNAL_OK ",mode," ",seen," views ",passed," checks ",grabbed.size()," images")
	get_tree().quit(int(stopped))
