extends "res://tests/verify_play.gd"
## Exercise both languages and every real customer in the renderer. This
## complements the journey test by focusing on long names and tight layouts.
var seen:={}
var all_labels:=0
var states:=0
var tiny:={}
var crowded:={}
var blocked:={}
var collisions:={}
var pair_checks:=0
var context:=""
var sizes:={}
var note_keys:={}
var active_text:=[]
var window_id:=""

func _ready() -> void:
	super._ready()
	out_dir=out_dir.path_join("labels")
	DirAccess.make_dir_recursive_absolute(out_dir)

func _probe(value: String,rect: Rect2,fs: int,width: float,layer: String) -> bool:
	all_labels+=1
	var key:=context+" "+layer+" "+value
	if not sizes.has(layer):sizes[layer]=fs
	sizes[layer]=mini(sizes[layer],fs)
	if fs<13:
		tiny[key]=[fs,window_id]
	if width>rect.size.x+1.25 or rect.position.x< -2 or rect.end.x>s.canvas.x+2 or rect.position.y< -2 or rect.end.y>s.canvas.y+2:
		crowded[key]=[fs,str(rect),width,window_id]
	if layer=="book" or layer=="bench" or layer=="order":
		active_text.append(value)
	return true

func _header_spacing(tag: String) -> void:
	if s.book!="":return
	var widgets:={}
	if tag=="stock":
		widgets["ingredients"]=game.hud.ingredients_bounds
	for item: Dictionary in s.actions:
		if item.key not in ["diary","guide","pause","swap","second","room","notes"]:continue
		var id:=str(item.key,"-",item.label)
		widgets[id]=item.area
	var prior:={}
	for id: String in widgets:
		var bounds: Rect2=widgets[id]
		for key: String in prior:
			pair_checks+=1
			if bounds.intersects(prior[key]):
				collisions[tag+" "+key+" / "+id]=[str(bounds),str(prior[key]),window_id]
		prior[id]=bounds

func _show(tag: String,keys: Array,capture:=false) -> void:
	if stopped:return
	context=tag
	window_id=str(s.menu.language)+"-"+str(s.current.number)+"-"+s.current.guest.dish
	active_text.clear()
	s.dirty=true
	s.shift.sequence+=1
	s.actions.clear()
	await _frame(2)
	states+=1
	_header_spacing(tag)
	if tag in ["talk","asked","taken","assign","takeaway","receipt","seated"]:
		var safe:=Rect2(Vector2.ZERO,s.canvas).grow(-5)
		_check(safe.encloses(game.order.guest_bounds),"guest fits "+window_id+" "+tag)
		if tag not in ["talk","asked"]:
			var item:=game.order.drink_bounds
			_check(item.has_area() and safe.encloses(item),"whole dish and handle fit "+window_id+" "+tag)
			_check(not item.intersects(game.order.spoken),"dish stays clear of dialogue "+window_id+" "+tag)
		if tag in ["takeaway","receipt","seated"]:
			var tray:=game.order.tray_bounds
			var contact:=game.order.contact_at
			_check(tray.has_area() and safe.encloses(tray) and not tray.intersects(game.order.spoken),"tray visible "+window_id+" "+tag)
			_check(game.order.table_top.encloses(tray),"tray rests on surface "+window_id+" "+tag)
			_check(tray.has_point(contact) and game.order.drink_bounds.has_point(contact),"foot contacts tray "+window_id+" "+tag)
		else:
			_check(not game.order.tray_bounds.has_area(),"no tray until preparation is complete")
	for key: String in keys:
		if _find(key).is_empty():blocked[tag+" "+key+" "+window_id]=str(s.canvas)
	for a: Dictionary in s.actions:
		if a.key in ["pin","recommend","substitute","express","service","assign","hand","slip","swap","dose","add","scoop","close","notes","guide","pause"] and _find(a.key,a.arg).is_empty():
			blocked[tag+" "+a.key+" "+str(a.arg)+" "+window_id]=str(a.area)
	if tag=="notes":
		for item: Dictionary in s.menu.instructions(s.current.number):
			_check(item.value in active_text and item.title in active_text,"drawn note "+item.value+" "+str(active_text))
			note_keys[item.job]=true
	if tag=="bench":
		for item: Dictionary in s.menu.instructions(s.current.number):
			if item.job!=s.current.work.job:continue
			_check(not item.value in active_text,"no requested quantity on the bench")
	if capture:await _snap(window_id+"-"+tag)

func _visit(n: int) -> void:
	var t:=CounterTicket.new(s.menu,n)
	s.shift.current=t
	s.shift.partner=null
	s.shift.served=t.number
	t.phase="talk"
	var capture: bool=t.guest.dish in ["caramel-coffee","dragon-ice","sesame-boba","berry","lychee-rose","blueberry-ice","orange-cake","pineapple-ice","coconut","croissant"]
	await _show("talk",["ask","recommend"],capture)
	t.asked=true
	await _show("asked",["recommend"])
	t.shortage=true
	var stock:=s.shift.stock
	stock._query=-1
	for id: String in stock.goods:stock.remaining[id]=0
	await _show("empty",["express"],capture)
	_check(_find("substitute").is_empty() and stock.alternatives(t).is_empty(),"only express when stock empty")
	if s.portrait:
		var rush_area: Rect2=_find("express").row.area
		_check(absf(s.canvas.y-rush_area.end.y-18.0)<1,"no empty card row after supplier")
	_check(not "xu." in active_text and not "mạch." in active_text,"intact shortage hint")
	for id: String in stock.goods:stock.remaining[id]=100000
	stock.remaining[t.recipe.needs[0]]=0
	stock._query=-1
	await _show("switch",["express"],capture)
	var fee:=mini(12,int(t.recipe.price)-8)
	var rush_label:=s.menu.text("Phí %d xu · Tối đa 2 sao","Fee %d · Up to 2 stars")%fee
	_check(rush_label in active_text,"visible delivery fee and rating "+t.guest.dish)
	_check(not "xu." in active_text and not "mạch." in active_text,"intact discount hint")
	if t.guest.dish=="toast":
		_check(s.menu.text("Còn thiếu 1 lát bánh mì","Missing 1 slice of bread") in active_text,"natural amount before ingredient")
	for dish: String in stock.alternatives(t):
		var price:=int(s.menu.data.barMenu[dish].price)-8
		var detail:=s.menu.text("1 sao · Còn %d xu","1 star · Now %d coins")%price
		_check(not _find("substitute",dish).is_empty() and detail in active_text,"visible net price and tappable alternative "+dish)
	t.shortage=false
	t.phase="assign"
	await _show("taken",["service"],capture)
	t.table=1 if s.menu.eats_here(n) else 0
	await _show("assign",["assign"],capture)
	t.cat=s.menu.expert(n)
	t.phase="stock"
	t.foot=FloorPlan.PANTRY
	var other:=CounterTicket.new(s.menu,n+1)
	other.cat="bo" if t.cat!="bo" else "sua"
	other.table=2
	other.phase="walk"
	s.shift.partner=other
	await _show("stock",["pin","notes","swap"],capture)
	t.tray=t.recipe.needs.duplicate()
	t.foot=FloorPlan.TABLE
	t.phase="make"
	var ix:=t.jobs.find_custom(func(a: Dictionary)->bool:return a.manual)
	if ix>=0:
		t.open_task(ix)
		await _show("bench",["notes","scoop","dose","swap"],capture)
	t.phase="review"
	t.foot=FloorPlan.SCREEN
	s.book="monitor"
	await _show("notes",["close","slip"],capture)
	s.book=""
	s.shift.partner=null
	t.work=null
	t.phase="pass"
	t.table=0
	await _show("takeaway",["hand"],capture)
	t.phase="receipt"
	s.shift.history=[{"n":n,"stars":3,"bonus":0,"fee":0,"cut":0,"coins":int(t.recipe.price)+7}]
	var keep: bool=capture or t.guest.dish in ["black","mocha","heart-latte","peach"]
	await _show("receipt",["next","photo"],keep)
	t.table=1
	await _show("seated",["next","photo"],keep)

func _run() -> void:
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
	s.first_help=false
	game.hud.label_probe=_probe.bind("hud")
	game.order.label_probe=_probe.bind("order")
	game.bench.label_probe=_probe.bind("bench")
	game.reader.label_probe=_probe.bind("book")
	if args.has("preview"):
		for n in [0,1,2,5,118,119]:
			await _visit(n)
			if stopped:return
		print("MEOW_ORDER_PREVIEW_OK ",mode," ",passed," checks ",grabbed.size()," captures")
		get_tree().quit(0)
		return
	for language in [0,1]:
		s.menu.language=language
		seen.clear()
		for n in range(110,420):
			var ix:=s.menu.visit_index(n)
			if seen.has(ix):continue
			seen[ix]=true
			await _visit(n)
			if stopped:return
			if seen.size()==s.menu.data.visits.size():break
		_check(seen.size()==s.menu.data.visits.size(),"all visits included")
	var report:=FileAccess.open(out_dir.path_join("report.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify({"states":states,"labels":all_labels,"sizes":sizes,"tiny":tiny,"overflow":crowded,"blocked":blocked,"overlap":collisions,"pairs":pair_checks,"notes":note_keys.keys()},"  "))
	report.close()
	print("MEOW_LABELS ",mode," states=",states," text=",all_labels," minimum sizes=",sizes," tiny=",tiny.size()," overflow=",crowded.size()," blocked=",blocked.size()," images=",grabbed.size())
	_check(all_labels>10000 and note_keys.size()>=8,"text actually inspected")
	_check(pair_checks>500 and collisions.is_empty(),"HUD widgets have separate space "+str(collisions))
	_check(blocked.is_empty(),"all expected controls are available")
	_check(crowded.is_empty(),"all labels on screen")
	_check(tiny.is_empty(),"order and work labels at least 13 logical pixels")
	if not stopped:print("MEOW_LABELS_OK ",mode," ",passed)
	get_tree().quit(int(stopped))
