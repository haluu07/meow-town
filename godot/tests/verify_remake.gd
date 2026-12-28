extends "res://tests/verify_route.gd"
## Start from a real reservation with only one serving in the shop.
## Replay the rest on the web via the same visible tools, never a debug API.
var variant:="tea"
var original_stock: Dictionary
var cash:=0
var visible_amounts: Dictionary={}
var fee_visible:=false
var shown_detail:=""
const TEA_BOARD:={
	"apple-oolong":{"fruit":"apple","pot":{"oolong":6,"cinnamon":3}},
	"plum-hibiscus":{"fruit":"plum","pot":{"hibiscus":5}},
	"pineapple-jasmine":{"fruit":"pineapple","pot":{"jasmine":5}}
}

func _ready() -> void:
	super._ready()
	if args.has("cake"):variant="cake"
	if args.has("croissant"):variant="croissant"
	if args.has("ice"):variant="ice"
	for name_id: String in TEA_BOARD:
		if args.has(name_id):variant=name_id
	out_dir=out_dir.path_join("remake-"+variant)
	DirAccess.make_dir_recursive_absolute(out_dir)

func _resume_run() -> void:
	var saved:=s.current.pack().duplicate(true)
	await _load_game()
	if not _check(game.loaded and not s.recovered and s.current.pack()==saved,"exact ticket restored"):return
	_check(s.shift.stock.remaining==original_stock and s.shift.coins==cash,"no stock or cash change on resume")
	await _tap("start")

func _miss_amount() -> void:
	var tray:=s.current.tray.duplicate()
	await _transfer("scoop",s.current.work)
	for i in range(3):
		await _transfer("scoop",s.current.work)
		await _lift_cup()
		if not _check(s.current.phase=="make" and s.current.work.count==i+2 and s.current.tray==tray,"still at the ice measure"):return
		_check(s.current.needs_help()==(i>0) and not s.current.rush and s.current.extra_needed.is_empty(),"guidance without restock")
		_check(s.shift.stock.remaining==original_stock and s.shift.coins==cash,"no loss on repeat")
		if i==1:await _resume_run()
	await _tap("notes")
	for tick in range(_budget(7)):
		if s.book=="monitor":break
		await _frame()
	await _frame(2)
	if not _check(s.book=="monitor" and s.current.help_read,"read the actual ticket"):return
	await _tap("close")
	await _tap("return_station")
	for tick in range(_budget(7)):
		if s.current.phase=="make":break
		await _frame()
	await _frame(3)
	if not _check(s.current.work and s.current.work.count==4 and s.current.tray==tray,"resume all four scoops"):return
	for i in range(3):await _lift_cup(false)
	_check(s.current.work.count==1 and s.shift.stock.remaining==original_stock,"adjust directly down to one")

func _evidence(label: String) -> void:
	if not captures:return
	await RenderingServer.frame_post_draw
	var img:=view.get_texture().get_image()
	_check(img!=null and img.save_png(out_dir.path_join(label+".png"))==OK,"record "+label)

func _shortage_label(value: String,area: Rect2,fs: int,width: float) -> bool:
	if s.current.phase!="stock" or s.current.extra_needed.is_empty():return true
	if game.hud.ingredients_bounds.encloses(area):
		visible_amounts[value]=true
		_check(width<=area.size.x+1 and fs>=11,"readable shortage header "+value)
		return true
	if value.contains("xu khi giao") or value.contains("coins at serving"):fee_visible=true
	if value==s.notice:shown_detail=value
	if value==s.notice or value.contains("xu khi giao") or value.contains("coins at serving"):
		var height:=152 if s.portrait else (78 if s.compact else 101)
		_check(area.position.y>=s.canvas.y-height and area.end.y<=s.canvas.y and fs>=14 and width<=area.size.x+1,"clear of cabinets and bench "+value)
		var buy:=_find("top_up")
		_check(not buy.is_empty() and not area.intersects(buy.row.area),"no overlap with delivery button")
	return true

func _overheat(job: String) -> void:
	var shortage:={"leaves":5} if variant=="tea" else {"bread":1,"butter":22}
	if variant=="croissant":shortage={"flour":100,"caster":10,"salt":2,"yeast":4,"dairy":50,"butter":44,"egg":1}
	var fruit: String=TEA_BOARD[variant].fruit if variant in TEA_BOARD else ""
	if fruit!="":shortage=TEA_BOARD[variant].pot
	var full:=s.current.tray.duplicate()
	for miss in range(3):
		# A croissant takes more than fifty gestures before oven entry.
		for step in range(150):
			if stopped:return
			if s.current.work.job==job:break
			await _work(s.current.work)
		var timer:=s.current.work
		if not _check(timer.job==job,"reached heat source"):return
		await _tap("heat")
		for frame in range(_budget(timer.cap*.001+1)):
			if not timer.running():break
			await _frame()
		if not _check(timer.heating and timer.band()=="late","deliberately overheat"):return
		await _tap("heat")
		events.back().late=ceili(timer.high)+400
		if not _check(s.current.phase=="stock" and s.current.extra_needed==shortage,"exact missing amounts"):return
		_check(s.shift.stock.remaining==original_stock and s.shift.coins==cash,"no loss from empty shelves")
		for id: String in full:_check((id in s.current.tray)==(id not in shortage),"only ruined ingredients missing "+id)
		_check(s.current.rush==(miss>0),"charge only after accepting the first replacement")
		_check(s.current.sliced_fruit==fruit,"remember only the fruit on the board")
		if miss==0:await _resume_run()
		if fruit!="" and miss==0:
			# A visit to the wall reader must preserve the pending delivery,
			# including a reload while walking back to this ticket.
			await _tap("notes")
			for tick in range(_budget(7)):
				if s.book=="monitor":break
				await _frame()
			await _frame(2)
			if not _check(s.book=="monitor" and s.current.can_read(),"reader while restocking"):return
			await _tap("close")
			await _resume_run()
			await _tap("return_station")
			for tick in range(_budget(7)):
				if s.current.phase=="stock":break
				await _frame()
			await _frame(2)
			_check(s.current.sliced_fruit==fruit and s.current.extra_needed==shortage and not s.current.rush,"reader never orders a replacement")
		game.hud.label_probe=_shortage_label
		game.feedback.label_probe=_shortage_label
		s.dirty=true
		await _frame(3)
		if miss==0:
			_check(_find("pin").is_empty() and s.visible_target()=="" and s.walk_to=="","no directions to empty shelves")
			_check(fee_visible,"see payment terms before accepting")
			await _evidence("missing")
			var before:=s.shift.sequence
			var header:=game.hud.ingredients_bounds
			var areas: Array[Rect2]=[]
			for id: String in shortage:
				var target:=_find("check_gap",id)
				if not _check(not target.is_empty(),"shortage label reachable "+id):return
				var area: Rect2=target.row.area
				_check(header.encloses(area) and area.size.x>=34 and area.size.y>=42,"full shortage label in header "+id)
				for r: Rect2 in areas:_check(not r.intersects(area),"independent shortages")
				areas.append(area)
				_check(visible_amounts.has(s.shift.stock.unit(id,shortage[id])),"visible missing quantity "+id)
				await _tap("check_gap",id)
				_check(s.notice.ends_with(s.shift.stock.shortage_item(id,shortage[id])),"exact amount for "+id)
				_check(s.notice==shown_detail,"label rendered on inspection")
				_check(s.shift.sequence==before and s.current.extra_needed==shortage and not s.current.rush and s.walk_to=="","checking is free")
			await _evidence("detail")
		game.hud.label_probe=Callable()
		game.feedback.label_probe=Callable()
		await _tap("top_up")
		if not _check(s.current.rush and s.current.full() and s.current.extra_needed.is_empty(),"delivered directly to the tray"):return
		_check(s.current.deduction()==12 and s.shift.coins==cash,"one charge pending at service")
		_check(_find("check_gap").is_empty() and _find("top_up").is_empty(),"no stale delivery action")
		if miss==0:await _evidence("restocked")
		if miss==1:await _resume_run()
		await _walk("bench")
		if not _check(s.current.phase=="make" and s.current.active_index==(1 if fruit!="" else 0),"return without visiting empty cabinets"):return
		if fruit!="":
			_check(s.current.work.job=="leaves" and s.current.sliced_fruit=="","resume at kettle after slicing")
			if miss==0:await _evidence("back-to-pot")

func _run() -> void:
	var seed:=CafeSession.new()
	seed.menu.language=int(args.has("en"))
	seed.southpaw=args.has("left")
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=seed.menu
	var dish:="toast" if variant=="cake" else "peach"
	if variant=="croissant" or variant in TEA_BOARD:dish=variant
	var job:="bake" if variant in ["cake","croissant"] else ("ice" if variant=="ice" else "steep")
	var start:="trim" if variant in TEA_BOARD else job
	var shift:=seed.shift
	for step in range(8000):
		if shift.current.guest.dish==dish and shift.current.phase=="talk":break
		if driver._act(shift)=="invalid":break
	if not _check(shift.current.guest.dish==dish and shift.current.phase=="talk","found order "+dish):
		driver.free()
		return
	var n:=shift.current.number
	var demand:=shift.stock.requirements(n)
	shift.stock.remaining.merge(demand,true)
	driver._until(shift,n,"make",start)
	_check(not driver.failed and shift.current.full() and shift.current.work.job==start,"last serving ready")
	driver.free()
	if stopped:return
	cash=shift.coins
	original_stock=shift.stock.remaining.duplicate()
	for id: String in demand:_check(original_stock[id]==0,"no spare "+id)
	var disk:=CafeArchive.new(seed,save_dir)
	if not _check(disk.save(),"save allocated order"):return
	var starter: Dictionary=JSON.parse_string(FileAccess.get_file_as_string(disk.file(disk.slot)))
	await _load_game()
	if not _check(game.loaded and s.current.number==n and s.current.work.job==start,"load last serving"):return
	events.clear()
	await _tap("start")
	if variant=="ice":await _miss_amount()
	else:await _overheat(job)
	if stopped:return
	for step in range(100):
		if s.current.phase=="carry" or stopped:break
		await _work(s.current.work)
	if not _check(s.current.phase=="carry" and s.shift.stock.remaining==original_stock and s.shift.coins==cash,"carry one complete remake"):return
	await _walk("pass")
	if s.current.table>0:
		await _tap("deliver",s.current.table)
		for tick in range(_budget(5)):
			if s.current.phase=="receipt":break
			await _frame()
	else:await _tap("hand",n)
	if not _check(s.current.phase=="receipt" and s.shift.served==n+1,"one delivery"):return
	var receipt: Dictionary=s.shift.history.front()
	var cut:=0 if variant=="ice" else 12
	_check(receipt.stars==2 and receipt.cut==cut and receipt.dish==dish and receipt.coins==int(s.current.recipe.price)+3-cut,"net proceeds")
	_check(s.shift.coins==cash+receipt.coins-receipt.fee and s.shift.stock.remaining==original_stock,"exact balance and inventory")
	_mark("end")
	var route:={"id":"remake-"+variant,"remake":variant,"guest":n,"dish":dish,"price":int(s.current.recipe.price),"width":view.size.x,"height":view.size.y,"events":events,"save":starter}
	var file:=FileAccess.open(out_dir.path_join("route.json"),FileAccess.WRITE)
	if not _check(file!=null,"write browser remake"):return
	file.store_string(JSON.stringify(route))
	file.close()
	print("MEOW_REMAKE_OK ",mode," ",variant," ",passed," checks, ",events.size()," events, ",cut," fee")
	get_tree().quit(int(stopped))
