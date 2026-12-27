extends "res://tests/verify_play.gd"
## Use a completed till fixture. From dusk onward every action, rotation,
## funding decision and save goes through the visible game.
var starting_size:=Vector2i.ZERO

func _press(key: int) -> void:
	_key(key,true)
	_key(key,false)
	await _frame(3)

func _go_to(id: String) -> void:
	for step in range(40):
		if not _find("forecast",id).is_empty():return
		if s.page_count<=1 or stopped:break
		await _tap("page",1)
	_check(false,"find ingredient on another page "+id)

func _restart() -> void:
	var old_cash:=s.shift.coins
	var old_basket:=s.shift.stock.basket.duplicate()
	var phase:=s.shift.stock.phase
	await _load_game()
	_check(game.loaded and not s.recovered and s.shift.stock.phase==phase,"resume latest version at "+phase)
	var room:="storeroom" if phase in ["walk","seated","computer","check"] else ("night-tall" if s.portrait else "night")
	_check(s.textures.has("art/"+room) and not s.textures.has("art/mochi-home"),"resume only the occupied room at "+phase)
	_check(s.shift.coins==old_cash and s.shift.stock.basket==old_basket,"restore exact basket and balance")
	await _tap("start")

func _run() -> void:
	starting_size=view.size
	await _load_game()
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=s.menu
	await _tap("start")
	driver._until(s.shift,5,"receipt")
	_check(driver.failed==0,"final receipt")
	driver.free()
	await _frame(3)
	await _tap("next")
	var cash:=s.shift.coins
	var fee:=s.shift.room.unpaid()
	_check(fee>0,"unpaid tables at dusk")
	await _tap("warehouse")
	await _tap("desk")
	for i in range(140):
		if s.shift.stock.phase=="seated":break
		await _frame()
	await _tap("computer")
	await _snap("stock-fee")
	var st:=s.shift.stock
	var items:=st.below_forecast()
	var last: String=items.back()
	_check(items.size()>7 and game.closing.money==cash-fee,"reserved cleaning fee and enough rows")
	await _tap("office_tab",2)
	await _snap("stock-empty")
	_check(_find("forecast").is_empty(),"empty basket has no phantom row")
	await _tap("check_order")
	await _go_to(last)
	_check(s.office_page>0,"expense review has multiple pages")
	await _snap("stock-review-last")
	await _tap("forecast",last)
	_check(s.detail==last and st.phase=="computer" and s.office_tab==0,"edit omitted ingredient")
	await _press(KEY_RIGHT)
	_check(st.basket.get(last)==1 and s.shift.coins==cash,"edit is free")
	await _snap("stock-selected")
	view.size=Vector2i(844,390) if starting_size.x<starting_size.y else Vector2i(390,844)
	await _frame(5)
	_check(s.detail==last and s.book=="forecast","active worksheet survives rotation")
	await _tap("back")
	_check(not _find("forecast",last).is_empty() and s.office_page>0,"return to selected ingredient")
	await _snap("stock-rotated")
	await _restart()
	st=s.shift.stock
	_check(not _find("forecast",last).is_empty() and s.office_tab==0,"return to selected ingredient after save")
	view.size=starting_size
	await _frame(5)
	_check(not _find("forecast",last).is_empty(),"return to selected ingredient after resize")
	await _snap("stock-reopened")
	await _tap("check_order")
	await _press(KEY_ESCAPE)
	_check(not _find("forecast",last).is_empty(),"revise returns to the previous list position")
	await _tap("forecast",last)
	await _press(KEY_MINUS)
	_check(st.basket.is_empty(),"minus removes final pack")
	var initial: String=items.front()
	await _press(KEY_N)
	_check(s.detail==initial and st.basket.is_empty(),"cycle to first missing item without adding")
	await _press(KEY_E)
	await _press(KEY_2)
	_check(s.office_tab==1 and s.office_page==0,"all stock hotkey")
	await _press(KEY_TAB)
	await _press(KEY_E)
	_check(s.book=="forecast" and s.detail==st.catalog()[0],"select item by keyboard")
	await _tap("back")
	await _tap("pause")
	await _tap("settings")
	await _tap("toggle","language")
	await _tap("back")
	await _tap("back")
	_check(s.menu.language==1 and s.office_tab==1,"change language on computer")
	var pricy: String=st.catalog()[0]
	for id: String in st.catalog():
		if st.goods[id].price>st.goods[pricy].price:pricy=id
	await _go_to(pricy)
	await _tap("forecast",pricy)
	for i in range(100):
		if _find("add_pack").is_empty():break
		await _tap("add_pack",pricy)
	var paid:=st.cost(st.basket)
	var count:=int(st.basket[pricy])
	_check(cash-fee-paid>=0 and cash-fee-paid<st.goods[pricy].price,"budget includes fees")
	await _snap("stock-limit")
	await _press(KEY_PLUS)
	_check(st.cost(st.basket)==paid and s.shift.coins==cash,"cannot add past budget")
	await _tap("back")
	_check(_find("add_pack",pricy).is_empty(),"same budget on shelf and worksheet")
	await _tap("office_tab",2)
	await _tap("forecast",pricy)
	for i in range(count):await _tap("less_pack",pricy)
	await _tap("back")
	_check(st.basket.is_empty() and _find("forecast").is_empty(),"basket handles a removed item")
	await _tap("room")
	while s.shift.room.dirty()>0 and not stopped:
		await _tap("clean",s.shift.room.find_status("dirty"))
		await _frame(48)
	await _tap("back")
	_check(s.shift.room.unpaid()==0 and game.closing.money==cash,"cleaning releases the reserved fee")
	await _tap("office_tab",0)
	await _tap("forecast",initial)
	var seen: Array[String]=[]
	for i in range(items.size()):
		var id:=s.detail
		if not _check(not seen.has(id),"one pass through missing goods"):return
		seen.append(id)
		var target:=st.target(id)
		for j in range(target):await _tap("add_pack",id)
		_check(st.balance(id)>=0,"supply "+id)
		if i+1<items.size():await _tap("next_shortage")
	_check(_find("next_shortage").is_empty() and st.short_cost()==0 and st.below_forecast().is_empty(),"complete list")
	await _snap("stock-all-covered")
	await _tap("back")
	await _tap("check_order")
	await _snap("stock-sign")
	var total:=st.cost(st.basket)
	var lines:=st.basket.duplicate()
	await _restart()
	st=s.shift.stock
	_check(st.phase=="check" and st.basket==lines,"resume on review, still editable")
	var send:=_find("submit")
	if not _check(not send.is_empty(),"submit visible"):return
	for i in range(3):
		_pointer(send.p,true)
		_pointer(send.p,false)
	await _frame(4)
	_check(st.phase=="sent" and st.incoming==lines and cash-s.shift.coins==total,"rapid submit charges once")
	await _restart()
	_check(s.shift.stock.incoming==lines and cash-s.shift.coins==total,"order persists")
	if not stopped:print("MEOW_SUPPLIER_OK ",mode," ",passed," checks, ",seen.size()," goods, cost ",total,", fee released ",fee)
	get_tree().quit(int(stopped))
