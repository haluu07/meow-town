extends "res://tests/verify_route.gd"
## Record an ordinary, unmodified save before a guest arrives. From there,
## take the order, collect supplies, make and deliver it through real controls.
## Browser QA can replay each guest independently with no debug hooks.
var menu_paths:={}
var menu_dir:=""
var seed_dir:=""
var event_count:=0
var photos: Dictionary={}

# The menu recorder is a virtual touch surface just like verify_prep.
# The regular route, focus, reload and day tests keep live focus handling.
class RecordingCafe extends Game:
	func _suspend() -> void:
		print("MENU_RECORDER_HOST_BLUR")

func _new_game() -> Game:
	return RecordingCafe.new()

# Draw just the purchased item on transparency to identify the pixels of its
# rim, garnish and straw. A guest can move behind and through a clear glass.
class Subject extends CafePaint:
	var row: Dictionary
	func _draw() -> void:
		var area:=get_viewport_rect()
		dish(row.dish,row.art,area.get_center(),maxf(area.size.x,area.size.y),row.n)

func _masks() -> void:
	var index: Dictionary=JSON.parse_string(FileAccess.get_file_as_string(menu_dir.path_join("index.json")))
	s=CafeSession.new()
	view.transparent_bg=true
	var subject:=Subject.new()
	subject.bind(s)
	view.add_child(subject)
	var n:=0
	for id: String in index:
		var data: Dictionary=JSON.parse_string(FileAccess.get_file_as_string(menu_dir.path_join(id+".json")))
		subject.row=data.receipt
		for stage: String in data.photos:
			var area: Array=data.photos[stage]
			view.size=Vector2i(area[2],area[3])
			subject.queue_redraw()
			await _frame(2)
			await RenderingServer.frame_post_draw
			var mask:=view.get_texture().get_image()
			var filename:=menu_dir.path_join("mask-"+stage+"-"+id+".png")
			if not _check(mask.get_size()==view.size and mask.get_used_rect().has_area() and mask.save_png(filename)==OK,"alpha silhouette "+id):return
			n+=1
	if not _check(index.size()==s.menu.data.dishes.size(),"all recipes in the reference"):return
	print("MEOW_MASKS_OK ",mode," ",n," subjects")
	get_tree().quit(0)

# Record the game as drawn, including each player's custom recipe and art.
# The web comparison uses the same screen rectangle without searching for
# a better offset. Even a cup that slipped while loading is then detectable.
func _photo(id: String,stage: String,rect: Rect2) -> void:
	var from:=(rect.position*s.zoom).floor()
	var to:=(rect.end*s.zoom).ceil()
	var area:=Rect2i(Vector2i(from),Vector2i(to-from))
	var label:=stage+"-"+id
	if not _check(area.has_area() and Rect2i(Vector2i.ZERO,view.size).encloses(area),label+" on screen"):return
	var cropped:=view.get_texture().get_image().get_region(area)
	if not _check(cropped.save_png(menu_dir.path_join(label+".png"))==OK,label+" pixels"):return
	photos[stage]=[area.position.x,area.position.y,area.size.x,area.size.y]

func _finished_frame() -> void:
	if stopped or not s or not is_instance_valid(game) or photos.has("ready"):return
	if s.motion.action!="present" or s.motion.u<.65 or not game.bench.visible:return
	var bench:=game.bench
	var id: String=s.current.guest.dish
	var glass:=bench.finished_drink(id,s.current.number)
	_photo(id,"ready",bench.scene*bench.pose.stage*glass.bounds)

# Take one breath worth of reference crops on the actual animated receipt.
# The guest may move behind the straw. The tray, contact point and subject
# must stay fixed for every sample, including during that movement.
func _guest_poses(id: String) -> int:
	var order:=game.order
	var item:=order.drink_bounds
	var tray:=order.tray_bounds
	var foot:=order.contact_at
	var first:=order.guest_bounds.position.y
	var low:=first
	var high:=first
	var crop: Array=photos.served
	var rect:=Rect2i(crop[0],crop[1],crop[2],crop[3])
	var count:=5
	var frames:=maxi(1,roundi(.5/get_process_delta_time()))
	for i in range(count):
		await _frame(frames)
		await RenderingServer.frame_post_draw
		if not _check(s.current.phase=="receipt" and order.drink_bounds==item and order.tray_bounds==tray and order.contact_at==foot,"steady service "+id):return 0
		low=minf(low,order.guest_bounds.position.y)
		high=maxf(high,order.guest_bounds.position.y)
		var name:="served-"+id+"-pose-"+str(i)+".png"
		var pixels:=view.get_texture().get_image().get_region(rect)
		if not _check(pixels.save_png(menu_dir.path_join(name))==OK,"guest pose "+id):return 0
	_check(high-low>4.0,"sample both ends of the guest's motion "+id)
	return count

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>1600000:_check(false,"menu watchdog")

# On the first tea, use the two arrows at the edges of the phone screen.
# Get the point from the painted counter, not from the recorded hit map.
func _follow_arrow(id: String) -> void:
	await _frame(3)
	var stock:=s.current.phase=="stock"
	var p:=Vector2(29 if stock else s.canvas.x-29,(game.floor_view.world*Vector2(0,286 if stock else 761)).y)
	if not _check(s.hit(p).get("key")=="place" and s.hit(p).get("arg")==id,"edge arrow leads to "+id):return
	var before:=s.shift.sequence
	_pointer(p,true)
	drag_event.edge=true
	_pointer(p,false)
	for frame in range(_budget(5)):
		if s.shift.sequence!=before:break
		await _frame()
	_check(s.shift.sequence==before+1,"one arrival by arrow "+id)
	await _frame(3)

func _ticket(seed: CafeSession,short: Dictionary={}) -> void:
	var id: String=seed.current.guest.dish
	var number:=seed.current.number
	var original:=id
	var replacement: String=short.get("swap","")
	var rush:=not short.is_empty() and replacement==""
	save_dir=seed_dir.path_join(id)
	DirAccess.make_dir_recursive_absolute(save_dir)
	var disk:=CafeArchive.new(seed,save_dir)
	if not _check(disk.save(),"write pre-order save"):return
	var starter:=FileAccess.get_file_as_string(disk.file(disk.slot))
	await _load_game()
	if not _check(game.loaded and not s.recovered and s.current.number==number and s.current.guest.dish==id,"load ordinary save "+id):return
	events.clear()
	photos.clear()
	await _tap("start")
	var t:=s.current
	if t.phase=="till":await _walk("till")
	await _tap("ask")
	await _tap("recommend",id)
	if not short.is_empty():
		if not _check(t.phase=="talk" and t.shortage,"ask before changing "+id):return
		var stock_at_till:=s.shift.stock.remaining.duplicate()
		var offers:=s.shift.stock.alternatives(t).duplicate()
		if not _check(offers==([] if rush else [replacement]),"appropriate choices "+id+" "+str(offers)):return
		await _snap("shortage")
		if captures:
			await RenderingServer.frame_post_draw
			if not _check(view.get_texture().get_image().save_png(menu_dir.path_join("shortage-"+id+".png"))==OK,"shortage screenshot"):return
		await _load_game()
		t=s.current
		if not _check(game.loaded and not s.recovered and t.shortage and s.shift.stock.remaining==stock_at_till and s.shift.stock.alternatives(t)==offers,"unanswered shortage survives reload"):return
		await _tap("start")
		if rush:await _tap("express")
		else:await _tap("substitute",replacement)
		id=t.guest.dish
		if not _check(t.alternate==replacement and t.rush==rush and id==(original if rush else replacement),"honour customer's decision"):return
		var allocation:=s.shift.stock.requirements(number,replacement)
		for key: String in stock_at_till:
			if not _check(s.shift.stock.remaining[key]==maxi(0,stock_at_till[key]-allocation.get(key,0)),"reserve once "+key):return
		await _snap("switched")
	if not _check(t.phase=="assign" and not t.shortage,"confirmed choice "+id):return
	if s.menu.eats_here(number) and s.shift.room.available()==0:
		await _tap("room")
		for i in range(_budget(25)):
			if s.shift.room.dirty()>0:break
			await _frame()
		await _tap("clean",s.shift.room.find_status("dirty"))
		await _frame(_budget(1.6))
		await _tap("back")
	await _tap("service")
	await _tap("assign",s.menu.expert(number,replacement))
	await _walk(t.recipe.zone)
	var edges:=number==0 and mode=="portrait" and args.has("edges")
	for pickup in range(t.recipe.needs.size()):
		var ingredient:=_next_supply(t)
		if not _check(ingredient!="","remaining ingredient at the current drawer"):return
		if s.book!="cabinet":
			if edges and pickup==0:await _follow_arrow(s.menu.cabinet_of[ingredient])
			else:await _tap("pin",ingredient)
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
	if edges:await _follow_arrow("pass")
	else:await _walk("pass")
	if t.table>0:
		await _tap("deliver",t.table)
		for i in range(_budget(3)):
			if not t.serving():break
			await _frame()
	else:
		await _tap("hand",number)
	await _frame(3)
	var stars:=3 if short.is_empty() else (2 if rush else 1)
	if not _check(t.phase=="receipt" and s.shift.served==number+1 and s.shift.history.front().stars==stars,"one receipt "+id):return
	_mark("end")
	var route:={"id":id,"guest":number,"width":view.size.x,"height":view.size.y,"jobs":t.jobs.size(),"events":events,"save":JSON.parse_string(starter),"receipt":s.shift.history.front()}
	if not short.is_empty():
		var cut:=12 if rush else 8
		if not _check(route.receipt.dish==id and route.receipt.cut==cut and route.receipt.rush==rush and route.receipt.coins==int(t.recipe.price)+(stars-1)*3-cut,"price after shortage"):return
		route.shortage={"original":original,"swap":replacement,"missing":short.missing,"reserved":stock}
	if number==0:
		game._flush()
		route.paid=JSON.parse_string(FileAccess.get_file_as_string(game.archive.file(game.archive.slot)))
		if not _check(route.paid.shift.current.phase=="receipt" and route.paid.shift.served==1,"first paid fixture"):return
	if captures:
		if not _check(photos.has("ready")==(t.recipe.zone!="oven"),id+" presentation"):return
		if not _check(game.order.table_top.encloses(game.order.tray_bounds) and game.order.tray_bounds.has_point(game.order.contact_at),"resting on the table "+id):return
		await RenderingServer.frame_post_draw
		_photo(id,"served",game.order.drink_bounds)
		route.photos=photos
		if args.has("poses"):
			route.poses=await _guest_poses(id)
			if stopped:return
	if captures and args.has("cards"):
		route.events=events.duplicate()
		route.card=await _card(id)
		events=route.events
		if stopped:return
	var out:=FileAccess.open(menu_dir.path_join(id+".json"),FileAccess.WRITE)
	if not _check(out!=null,"save "+id):return
	out.store_string(JSON.stringify(route))
	out.close()
	menu_paths[id]=number
	event_count+=events.size()
	print("MENU_TICKET_OK ",id," guest ",number," steps ",t.jobs.size()," events ",events.size())

func _card(id: String) -> Dictionary:
	var paid:=s.shift.history.front() as Dictionary
	var packed:=JSON.stringify(s.shift.pack())
	var tap:=game.order.drink_bounds.get_center()
	if not _check(s.hit(tap).get("key")=="photo" and s.keyboard_choices().front().key=="next","tap the plated dish "+id):return {}
	var icon:=_find("photo",0)
	_pointer(tap,true)
	_pointer(tap,false)
	await _frame(4)
	if not _check(s.book=="photo" and game.books.photo!=null,"open card "+id):return {}
	var card:=game.books.photo
	var save:=_find("save_photo")
	var close:=_find("back")
	if not _check(not save.is_empty() and not close.is_empty(),"controls "+id):return {}
	_check(card.sale==paid and card.WINDOW.encloses(card.subject),"correct subject "+id)
	_check(Rect2(Vector2.ZERO,s.canvas).encloses(game.books.photo_area),"card visible "+id)
	var data:=game.books.photo_png()
	var img:=Image.new()
	if not _check(img.load_png_from_buffer(data)==OK and img.get_size()==card.PIXELS,"readable PNG "+id):return {}
	_check(img.get_pixel(6,6).is_equal_approx(CafePaint.PAPER) or img.get_pixel(6,6).r>.95,"frame rendered")
	var file:=FileAccess.open(menu_dir.path_join("card-"+id+".png"),FileAccess.WRITE)
	if not _check(file!=null and file.store_buffer(data),"save test photo "+id):return {}
	file.close()
	var proof:={"dish":_point(tap),"camera":_point(icon.p),"save":_point(save.p),"back":_point(close.p)}
	proof.area=_point(game.books.photo_area.position)+_point(game.books.photo_area.end)
	_check(JSON.stringify(s.shift.pack())==packed,"preview does not bill twice or consume time")
	_pointer(close.p,true)
	_pointer(close.p,false)
	# Dining and the other tray resume on the first frame after closing.
	_check(s.book=="" and JSON.stringify(s.shift.pack())==packed,"closing a picture is read-only")
	await _frame(2)
	_check(not is_instance_valid(card) and not _find("next").is_empty(),"same receipt after picture")
	return proof

func _run() -> void:
	menu_dir=out_dir.path_join("menu-drag" if args.has("drag") else "menu")
	for arg: String in args:
		if arg.begins_with("run-") and arg.is_valid_filename():menu_dir=menu_dir.path_join(arg)
	seed_dir=save_dir
	DirAccess.make_dir_recursive_absolute(menu_dir)
	if args.has("masks"):
		await _masks()
		return
	if captures:RenderingServer.frame_post_draw.connect(_finished_frame)
	var seed:=CafeSession.new()
	seed.music=false
	seed.sound=false
	if args.has("first"):
		await _ticket(seed)
		if not stopped:print("MEOW_FIRST_OK ",mode," ",passed," checks, ",event_count," events")
		get_tree().quit(int(stopped))
		return
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=seed.menu
	if args.has("shortages"):
		# Separate output from the full-price menu. Only the pre-order stock
		# changes. The player still has to agree, bake, serve and get paid.
		if not _check(menu_dir.get_file().begins_with("run-short"),"use a dedicated run-short... path"):return
		var cases:={"toast":{"missing":"bread","swap":"butter"},"oat-latte":{"missing":"oats"},"oat-matcha":{"missing":"oats"}}
		for i in range(24000):
			if stopped or cases.is_empty():break
			var id: String=seed.current.guest.dish
			if seed.current.phase=="till" and cases.has(id):
				var previous:=seed.shift.stock.remaining.duplicate()
				for key: String in seed.menu.unlocked_goods(seed.menu.day(seed.current.number)):
					seed.shift.stock.remaining[key]=1000
				seed.shift.stock.remaining[cases[id].missing]=0
				await _ticket(seed,cases[id])
				seed.shift.stock.remaining=previous
				cases.erase(id)
			if not _check(driver._act(seed.shift)!="invalid" and driver.failed==0,"valid visit before shortage"):break
		driver.free()
		if not _check(cases.is_empty() and menu_paths.size()==3,"all shortage orders served"):return
		print("MEOW_SHORTAGES_OK ",mode," ",passed," checks, ",event_count," events")
		get_tree().quit(int(stopped))
		return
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
