extends "res://tests/verify_route.gd"
## Start from a real reservation, with empty shelves or a partial spare batch.
## Replay the rest on the web via the same visible tools, never a debug API.
var variant:="tea"
var original_stock: Dictionary
var cash:=0
var visible_amounts: Dictionary={}
var fee_visible:=false
var shown_detail:=""
const MEASURES:={
	"ice":{"dish":"peach","goal":1,"wrong":[2,3,4]},
	"milk":{"dish":"avocado-ice","goal":9,"wrong":[4,6,7]},
	"garnish":{"dish":"berry","goal":3,"wrong":[1,2,2]},
	"syrup":{"dish":"boba","goal":2,"wrong":[3,4,5]},
	"pearls":{"dish":"boba","goal":3,"wrong":[1,2,4]}
}
const TEA_BOARD:={
	"apple-oolong":{"fruit":"apple","pot":{"oolong":6,"cinnamon":3}},
	"plum-hibiscus":{"fruit":"plum","pot":{"hibiscus":5}},
	"pineapple-jasmine":{"fruit":"pineapple","pot":{"jasmine":5}}
}

func _ready() -> void:
	super._ready()
	if args.has("cake"):variant="cake"
	if args.has("partial"):variant="partial"
	if args.has("croissant"):variant="croissant"
	for name_id: String in MEASURES:
		if args.has(name_id):variant=name_id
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
	var sample: Dictionary=MEASURES[variant]
	var goal:=int(sample.goal)
	if not _check(s.current.work.portions and s.current.work.goal==goal,"personalised "+variant):return
	for i in range(3):
		var amount:=int(sample.wrong[i])
		for j in range(s.current.work.count,amount):await _transfer("scoop",s.current.work)
		await _lift_cup()
		if not _check(s.current.phase=="make" and s.current.work.count==amount and s.current.tray==tray,"same serving after miss"):return
		_check(s.current.needs_help()==(i>0) and not s.current.rush and s.current.extra_needed.is_empty(),"guidance without restock")
		_check(not s.current.has_measure_note(),"no answer before the reader")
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
	if not _check(s.current.work and s.current.work.count==sample.wrong.back() and s.current.tray==tray,"resume exact measure"):return
	var delta:=goal-s.current.work.count
	for i in range(absi(delta)):
		if not _check(s.current.has_measure_note() and game.bench._portion_hint().contains(s.menu.measure(s.current.work.step,absi(delta)-i)),"count down the difference"):return
		if delta<0 or s.current.work.step.get("unit",1)>1:
			var times:=absi(delta)-i
			var text:=game.bench._portion_hint()
			_check(text.contains(s.menu.text("%d lần","%d times")%times)==(times>1),"count gestures independently of millilitres")
		if i==0:await _evidence("measure-note")
		if delta<0:await _lift_cup(false)
		else:await _transfer("scoop",s.current.work)
	_check(s.current.work.count==goal and s.shift.stock.remaining==original_stock,"adjust the original measure")
	var up:=s.menu.text("Vuốt đĩa lên","Swipe the plate up") if s.current.work.arranging else s.menu.text("Vuốt ca lên","Swipe the measure up")
	_check(game.bench._portion_hint().contains(up),"confirmation direction")
	await _evidence("measure-ready")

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

func _reserved_bread() -> void:
	# The shortfall was only butter. The reserved bread must come from
	# its drawer, even after closing the game between delivery and pickup.
	if not _check(s.current.tray==["honey","butter"] and not s.current.full(),"delivery completes just the short ingredient"):return
	await _resume_run()
	await _evidence("reserved")
	if not _check(not _find("pin","bread").is_empty() and _find("pin","butter").is_empty(),"only bread available to pick up"):return
	await _tap("pin","bread")
	for tick in range(_budget(7)):
		if s.book=="cabinet":break
		await _frame()
	await _frame(2)
	if not _check(s.book=="cabinet" and s.current.near()==s.menu.cabinet_of.bread,"reached the correct drawer"):return
	await _evidence("bread")
	await _tap("take","bread")
	_check(s.current.full() and s.shift.stock.remaining==original_stock and s.shift.coins==cash,"the second bread is not charged twice")

func _overheat(job: String) -> void:
	var shortage:={"leaves":5} if variant=="tea" else {"bread":1,"butter":22}
	if variant=="croissant":shortage={"flour":100,"caster":10,"salt":2,"yeast":4,"dairy":50,"butter":44,"egg":1}
	var fruit: String=TEA_BOARD[variant].fruit if variant in TEA_BOARD else ""
	if fruit!="":shortage=TEA_BOARD[variant].pot
	var full:=s.current.tray.duplicate()
	for miss in range(3):
		var partial:=variant=="partial" and miss==0
		if variant=="partial":shortage={"butter":15} if partial else {"bread":1,"butter":22}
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
		if partial:
			# A spare slice and 7 g of butter are allocated to the remake now.
			original_stock.bread=0
			original_stock.butter=0
		if not _check(s.current.phase=="stock" and s.current.extra_needed==shortage,"exact missing amounts"):return
		_check(s.shift.stock.remaining==original_stock and s.shift.coins==cash,"no loss from empty shelves")
		for id: String in full:
			var lost:=id in shortage or (partial and id=="bread")
			_check((id in s.current.tray)!=lost,"only ruined ingredients missing "+id)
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
		if partial:await _reserved_bread()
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
	var dish:="toast" if variant in ["cake","partial"] else "peach"
	if variant=="croissant" or variant in TEA_BOARD:dish=variant
	var job:="bake" if variant in ["cake","partial","croissant"] else "steep"
	if variant in MEASURES:
		dish=MEASURES[variant].dish
		job=variant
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
	if variant=="partial":
		shift.stock.remaining.bread+=1
		shift.stock.remaining.butter+=7
	driver._until(shift,n,"make",start)
	_check(not driver.failed and shift.current.full() and shift.current.work.job==start,"last serving ready")
	driver.free()
	if stopped:return
	cash=shift.coins
	original_stock=shift.stock.remaining.duplicate()
	var spare: Dictionary={"bread":1,"butter":7} if variant=="partial" else {}
	for id: String in demand:_check(original_stock[id]==spare.get(id,0),"spare quantity "+id)
	var disk:=CafeArchive.new(seed,save_dir)
	if not _check(disk.save(),"save allocated order"):return
	var starter: Dictionary=JSON.parse_string(FileAccess.get_file_as_string(disk.file(disk.slot)))
	await _load_game()
	if not _check(game.loaded and s.current.number==n and s.current.work.job==start,"load last serving"):return
	events.clear()
	await _tap("start")
	if variant in MEASURES:await _miss_amount()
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
	var cut:=0 if variant in MEASURES else 12
	_check(receipt.stars==2 and receipt.cut==cut and receipt.dish==dish and receipt.coins==int(s.current.recipe.price)+3-cut,"net proceeds")
	_check(s.shift.coins==cash+receipt.coins-receipt.fee and s.shift.stock.remaining==original_stock,"exact balance and inventory")
	var details:=game.order._receipt_changes(receipt)
	var balance:=0
	for line: Array in game.books._sale_lines(receipt):balance+=int(line[1])
	_check(balance==s.shift.coins-cash,"journal sums to real purse change")
	_check(details.contains(s.menu.text("Mua bù −12","Rush −12"))==(cut>0),"receipt identifies only actual rush deliveries")
	if receipt.fee>0:_check(details.contains(s.menu.text("Bàn bẩn −%d","Cleaning −%d")%receipt.fee),"separate cleaning charge")
	await _evidence("receipt")
	_mark("end")
	var route:={"id":"remake-"+variant,"remake":variant,"guest":n,"dish":dish,"price":int(s.current.recipe.price),"width":view.size.x,"height":view.size.y,"events":events,"save":starter}
	var file:=FileAccess.open(out_dir.path_join("route.json"),FileAccess.WRITE)
	if not _check(file!=null,"write browser remake"):return
	file.store_string(JSON.stringify(route))
	file.close()
	print("MEOW_REMAKE_OK ",mode," ",variant," ",passed," checks, ",events.size()," events, ",cut," fee")
	get_tree().quit(int(stopped))
