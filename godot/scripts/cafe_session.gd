class_name CafeSession
extends RefCounted
## Visual/input state is ephemeral. Only the shift and preferences go on disk.
var menu := CounterData.new()
var shift := CafeShift.new(menu)
var book := ""
var page := 0
var focus := -1
var hover := ""
var held := false
var pad := Vector2.ZERO
var aim := Vector2.ZERO
var pen_down := false
var pen_visible := false
var stride := 0.0
var moving := false
var clock := 0.0
var scene_clock := 0.0
var hop_begin:=-10.0
var hop_from:=NightRoutine.PILLOW
var hopping: bool:
	get: return not quiet and shift.night.phase=="covers" and scene_clock-hop_begin<NightRoutine.HOP_SECONDS
var sink_action:=""
var sink_start:=-10.0
var finishing_sink: bool:
	get: return not quiet and sink_action!="" and scene_clock-sink_start<NightRoutine.FINISH_SECONDS[sink_action]
var sink_fraction: float:
	get: return clampf((scene_clock-sink_start)/NightRoutine.FINISH_SECONDS[sink_action],0,1) if sink_action!="" else 1.0
var quilt_drag:=0.0
var quilt_span:=80.0
var age := 0.0
var bounce := 0.0
var motion := PrepMotion.new()
var preparing: bool:
	get: return current.phase=="make" or (motion.closing and current.phase=="carry")
var notice := ""
var ttl := 0.0
var positive := true
var mobile := false
var portrait := false
var compact := false
var canvas := Vector2(1280,720)
var zoom := 1.0
var sound := true
var music := true
var quiet := false
var assist := false
var southpaw := false
var saved := true
var recovered := false
var overlay_choice := 0
var detail := ""
# A paid order can be rehearsed from the journal. Never serialised.
var recipe_sale: Dictionary={}
var slip := 0
var decor := "rug-paw"
var confirm_buy := false
var transition := false
var pen_radius := 1.0
var pen_center := Vector2.ZERO
var drag := Vector2.ZERO
var pointer_travel:=0.0
var drop_target:=Rect2()
# Scrub position before releasing a tool. A negative sign means a left sweep.
var pickup_u:=0.0
var carrying_tool:=false
var drawing := false
var dirty := true
var host: JavaScriptObject
var account: JavaScriptObject
var open_ticket := false
var low_power := false
var hovered: Vector2 = Vector2(-100,-100)
var actions: Array = []
var walk_to := ""
var stick_owner := -99
var pointer_owner := -99
var stick_at := Vector2.ZERO
var stick_radius := 1.0
var guide_home := ""
var pressed_at := Vector2.ZERO
var last_stroke := -1.0
var gesture_arc := 0.0
var turn_distance := 0.0
var aim_start := Vector2.ZERO
var entered := false
var pending := ""
var first_help := true
var lessons:=preload("res://scripts/first_steps.gd").new()
var clothing := {}
var previous_book := ""
var story := 0
var door := 0.0
var wipe := 0.0
var wipe_table := 0
# Only completed wipes change the ledger. The queue and used tray belong
# to this room visit, so a save cannot repeat a cleanup or reserve a seat.
var wipe_queue: Array[int]=[]
var return_table:=0
var return_tray: Dictionary={}
var wipe_busy: bool:
	get: return wipe_table!=0 or not wipe_queue.is_empty()
var allow_move := true
var launch := false
var panel_index:=0
var office_tab:=0
var office_page:=0
var office_anchor:=""
var editor_anchor:=""
var office_first:=""
var forecast_first:=""
var forecast_dish:=""
var resume_sheet:=""
var zoom_touch:=false
var banner:=""
var opening_day:=false
var help_visible:=false
var pending_page:=0
var wipe_success:=false
var show_notice:=false
var new_day:=0.0
var last_event := ""
var key_down := false
var highlight := ""
var card_name := "mochi"
var guide_dish := ""
var tab := 0
var page_count := 1
var input_action := ""
var auto_use := false
var speaking: bool:
	get:
		return current.phase in ["talk","assign","pass","receipt"]
var delivering: bool:
	get:
		return current.phase=="pass" and current.table>0
var in_room: bool:
	get:
		return book=="room" or (delivering and shift.room.closing==0)
var tutorial: bool:
	get:
		return learning(lessons.active(self))
var on_break: bool:
	get:
		return not entered or book!="" or shift.room.closing!=0
var time_down := 0.0
var stroke_axis:=Vector2.RIGHT
var stroke_preview:=0.0
var hud_room := ""
var talk_count := 0
var textures: Dictionary = {}
var pivots: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/pivots.json"))
var styles: Dictionary = {}
# Only finished glass contents are cached. Hand-drawn strokes always come
# from the ticket, the occupied table or the receipt being painted.
var drinks: Dictionary = {}
var palette: Dictionary = {}
var current: CounterTicket:
	get:
		return shift.current
var timer: float:
	get:
		return 0.0 if quiet else scene_clock

func reset_wipe() -> void:
	wipe=0
	wipe_table=0
	wipe_queue.clear()
	return_table=0
	return_tray={}

func next_wipe() -> void:
	wipe=0
	wipe_table=0
	return_table=0
	return_tray={}
	while not wipe_queue.is_empty():
		var n: int=wipe_queue.pop_front()
		if shift.room.status(n)=="dirty":
			wipe_table=n
			return

func select_wipe(n: int) -> bool:
	if not entered or book!="room" or delivering or shift.room.closing>=2:return false
	if n==wipe_table or shift.room.status(n)!="dirty":return false
	if n in wipe_queue:
		wipe_queue.erase(n)
	else:
		wipe_queue.append(n)
		if wipe_table==0 and return_table==0:next_wipe()
	return true

func learning(key: String) -> bool:
	return first_help and not key.is_empty() and not lessons.done.has(key)

func layout(pixels: Vector2, touch: bool) -> void:
	mobile = touch
	portrait = pixels.x < pixels.y*1.09
	var ratio := pixels.aspect()
	if portrait:
		zoom = minf(pixels.x / 420.0,pixels.y / 710.0)
		if ratio>0.68:
			zoom = minf(pixels.x / 600.0,pixels.y / 754.0)
	elif touch or pixels.x<1000 or pixels.y<545:
		zoom = minf(pixels.x / 880.0,pixels.y / 438.0)
	else:
		zoom = minf(pixels.x / 1280.0,pixels.y / 720.0)
	zoom = maxf(0.1,zoom)
	canvas = pixels / zoom
	# Foldables and split windows can be tall but still have only 880
	# logical pixels across. The full horizontal header needs both axes.
	compact = not portrait and (canvas.y<610 or canvas.x<1200)

func texture(id: String) -> Texture2D:
	if not textures.has(id):
		var path := "res://"+("kit/" if pivots.has(id) else "art/")+id+".webp"
		textures[id] = load(path)
	return textures[id]

func part(id: String) -> Texture2D:
	var key := "kit/"+id
	if not textures.has(key):
		textures[key] = load("res://kit/"+id+".webp")
	return textures[key]

func icon(id: String) -> Texture2D:
	if id=="berry":id="tart-three"
	var key := "art/"+id
	if not textures.has(key):
		textures[key] = load("res://art/"+id+".webp")
	return textures[key]

func location(id: String) -> String:
	if id in CounterData.CASE_NAMES:return menu.words(CounterData.CASE_NAMES[id])
	match id:
		"screen": return menu.text("Xem đơn","Orders")
		"till": return menu.text("Gọi món","Orders")
		"pass": return menu.text("Trả đồ","Pickup")
		"bench": return menu.text("Bàn pha","Prep table") if current.recipe.zone!="oven" else menu.text("Bàn bánh","Baking table")
	if id=="ice" and current.phase!="stock":
		return menu.words(menu.data.zoneNames.ice)
	if menu.data.bins.has(id):
		return menu.words(menu.data.bins[id])
	if menu.data.zoneNames.has(id):
		return menu.words(menu.data.zoneNames[id])
	return ""

func visible_target() -> String:
	var t := current
	if t.phase=="stock" and not t.extra_needed.is_empty():return ""
	var id := t.target()
	if id=="" and t.phase=="stock" and (assist or learning("pantry")):
		for item: String in t.recipe.needs:
			if not t.tray.has(item):
				return menu.cabinet_of[item]
	return id

func next_drawer() -> bool:
	var t:=current
	if t.phase!="stock" or not t.extra_needed.is_empty():return false
	var target:=visible_target()
	var spot:=t.near()
	if target=="" or target==spot:return false
	if t.full() or spot=="" or spot=="bench" or t.pin!="":return true
	for item: String in t.recipe.needs:
		if item not in t.tray and menu.cabinet_of[item]==spot:return false
	return true

func toast(message: String, success: bool = true, duration: float = 1.8) -> void:
	dirty = true
	notice = message
	ttl = duration
	positive = success

# Use one ordered list for keyboard selection and its visible focus ring.
func keyboard_choices() -> Array:
	return actions.filter(func(a: Dictionary) -> bool:
		if a.book!=book or a.seq!=shift.sequence:return false
		if book!="":return a.key not in ["shield","close","back","photo"]
		if shift.room.closing==1 and shift.stock.phase in ["computer","check"]:return a.key in ["coverage","forecast","check_order","submit","revise"]
		if a.key=="room":return a.arg=="counter"
		return a.key in ["recommend","substitute","express","assign","hand","deliver","service","next","next_day","close_day"])

func hit(p: Vector2) -> Dictionary:
	for i in range(actions.size()-1,-1,-1):
		if actions[i].area.has_point(p):
			return actions[i]
	return {}

func prefs() -> Dictionary:
	var result: Dictionary={"music":music,"sound":sound,"quiet":quiet,"assist":assist,"language":menu.language,"left":southpaw,"eco":low_power,
		"tips":first_help,"learned":lessons.done.keys(),"outfits":clothing.duplicate()}
	if shift.stock.phase in ["computer","check"]:
		result.office={"tab":office_tab,"anchor":office_anchor if office_anchor!="" else office_first,"edit":editor_anchor}
		var sheet:=book if entered else resume_sheet
		if sheet=="coverage" and shift.stock.phase=="check":
			result.office.sheet=sheet
			result.office.dish=(detail if detail!="" else forecast_first) if entered else forecast_dish
		elif sheet=="forecast" and shift.stock.phase=="computer":
			result.office.sheet=sheet
			result.office.dish=forecast_dish
	return result

func apply_prefs(p: Dictionary) -> void:
	if p.get("office") is Dictionary and shift.stock.phase in ["computer","check"]:
		var ui: Dictionary=p.office
		var ids:=shift.stock.catalog()
		if ui.get("tab") in [0,1,2]:office_tab=int(ui.tab)
		if ui.get("anchor") is String and ui.anchor in ids:office_anchor=ui.anchor
		if ui.get("edit") is String and ui.edit in ids:editor_anchor=ui.edit
		# A previous release might have saved a dish or an ingredient that
		# is no longer on tomorrow's sheet. Keep the actual order intact.
		var dish: String=ui.dish if ui.get("dish") is String else ""
		if dish!="" and not shift.stock.coverage().by_dish.has(dish):dish=""
		if ui.get("sheet")=="coverage" and shift.stock.phase=="check":
			resume_sheet="coverage"
			forecast_dish=dish
		elif ui.get("sheet")=="forecast" and shift.stock.phase=="computer" and office_anchor!="":
			resume_sheet="forecast"
			if dish!="" and office_anchor in menu.data.barMenu[dish].needs:forecast_dish=dish
	for k: String in ["music","sound","quiet","assist"]:
		if p.get(k) is bool:
			set(k,p[k])
	southpaw = p.get("left")==true
	low_power = p.get("eco")==true
	menu.language = int(p.get("language")==1)
	first_help = p.get("tips",true)!=false
	lessons.unpack(p.get("learned"),shift)
	if p.get("outfits") is Dictionary:
		for id: String in menu.data.staff:
			var choice: Variant=p.outfits.get(id)
			if RecipeStep.whole(choice) and choice>=0 and choice<=3:clothing[id]=int(choice)

func pour_request() -> float:
	if not held or input_action!="hold" or pointer_owner==-99:return 1.0
	var amount:=drag.y-pressed_at.y
	if amount<=14.0 or not current.work or not current.work.can_feather():return 1.0
	# Logical coordinates keep the dead zone comfortable on phones.
	return lerpf(1.0,RecipeStep.SLOWEST,smoothstep(14.0,68.0,amount))

func reset_input() -> void:
	pointer_travel=0
	drop_target=Rect2()
	pickup_u=0.0
	carrying_tool=false
	pen_down = false
	held = false
	drawing = false
	walk_to = ""
	auto_use = false
	input_action = ""
	key_down = false
	stick_owner = -99
	pointer_owner = -99
	pending = ""
	gesture_arc = 0.0
	turn_distance = 0.0
	stroke_preview = 0.0
	stroke_axis=Vector2.RIGHT
	quilt_drag=0.0
	pad = Vector2.ZERO
	moving = false
	hover = ""

func register(key: String, area: Rect2, arg: Variant = null, label: String = "") -> void:
	actions.append({"key":key,"area":area,"arg":arg,"label":label,"seq":shift.sequence,"book":book})

func signal_text(result: String) -> void:
	var t := current
	match result:
		"not_enough":toast(menu.text("Chưa đủ xu cho món này.","You need more coins for that item."),false)
		"bought","equipped","packed_away","inside","brushed","rinsed","washed","dried","in_bed","asleep":ttl=0
		"need_rush":toast(menu.text("Thiếu hàng. Mua bù trước khi lấy đồ.","Restock before collecting."),false)
		"too_dear":toast(menu.text("Không đủ xu. Giảm số gói trong giỏ nhé.","Not enough coins. Remove a pack first."),false)
		"restocked":
			if t.full():ttl=0
			else:toast(menu.text("Lấy nốt phần đã giữ trong tủ nhé!","Pick up the rest from the cabinets."))
		"express","sold_out","substituted","ordered","check_order","adjusted","warehouse","computer","seated_desk":ttl=0
		"wrong_table":toast(menu.text("Nhìn lại số bàn trên phiếu nhé!","Check the table number!"),false)
		"full_room":
			if shift.room.dirty()>0:toast(menu.text("Hết bàn trống. Mở sảnh dọn bàn nhé.","No seats left. Clear a table in the dining room."),false)
			else:toast(menu.text("Khách đang dùng món. Chờ bàn trống nhé.","Guests are still dining. Wait for a table."),false)
		"dirty":toast(menu.text("Mít nhắc mình dọn bàn trong sảnh.","A table needs clearing in the dining room."),true,2.4)
		"cleaned":toast(menu.text("Bàn sạch rồi. Sẵn sàng đón khách!","Clean and ready for a new guest!"))
		"delivering","seated","takeaway","selected","paid","morning","closed","dusk":ttl=0
		"far","wrong_area":
			var dest := location(visible_target())
			toast(menu.text("Đi tới ","Walk to ")+(dest if dest!="" else menu.text("tủ có nguyên liệu trên phiếu","a cabinet on the ticket")),false)
		"declined": toast(menu.text("Chưa đúng ý tớ. Thử gợi ý món khác nhé!","That’s not quite it. Any other ideas?"),false)
		"busy": toast(menu.text("Bạn này đang bận đơn khác.","That cat has a ticket already."),false)
		"wrong_bin": toast(menu.text("Món này không có trên phiếu.","That ingredient isn’t on the ticket."),false)
		"missing": toast(menu.text("Còn thiếu nguyên liệu trên phiếu.","Check the missing ingredients."),false)
		"duplicate": toast(menu.text("Trên khay có rồi!","Already on the tray!"),false)
		"turn": toast(menu.text("Đổi hướng tay nhé.","Now go the other way."),false,0.9)
		"short": toast(menu.text("Sớm quá! Giữ tới vạch xanh.","Too soon! Hold to the green band."),false,1.2)
		"early": toast(menu.text("Chưa tới lúc. Chờ vạch xanh.","Too early. Wait for green."),false,1.1)
		"burnt": toast(menu.text("Bánh cháy rồi. Làm mẻ mới nhé!","Burnt batch. Let's bake another."),false)
		"strong":
			if t.sliced_fruit!="":
				toast(menu.text("Trà đắng. Giữ lại trái cây đã cắt.","Bitter tea. Keep the sliced fruit."),false)
			else:toast(menu.text("Trà đắng rồi. Ủ mẻ mới nhé!","Too bitter. Brew fresh tea."),false)
		"over": toast(menu.text("Quá tay rồi. Làm lại bước này nhé.","Too much. Try this step again."),false)
		"empty": toast(menu.text("Làm xong rồi mới xác nhận nhé.","Finish this step first."),false)
		"bad_art": toast(menu.text("Vẽ sát nét chấm hơn một chút.","Try closer to the dotted line."),false)
		"portion_error":
			var message:=menu.text("Còn thiếu. Múc thêm rồi chốt lại nhé!","Too little. Add some and try again.")
			if t.work.count>t.work.goal:
				message=menu.text("Dư dâu rồi. Vuốt đĩa xuống để bớt.","Too many berries. Swipe the plate down.") if t.work.arranging else menu.text("Dư rồi. Vuốt ca xuống để bớt.","Too much. Swipe the measure down.")
			toast(message,false,2.6)
		"to_screen": ttl=0
		"to_ticket": toast(menu.text("Quay lại làm món nhé.","Back to the order."))
		"resumed": toast(menu.text("Khay của bạn vẫn ở đây.","Your tray is right here."))
		"full": toast(menu.text("Đầy rồi. Kéo xuống để bớt nhé.","Full. Swipe down to remove a portion."),false)
		"wrong_guest": toast(menu.text("Đơn này của ","This order is for ")+menu.name_of(t.guest.who)+"!",false)
		"stored": toast(menu.text("Đã đặt khay. Làm nốt món còn lại!","Tray parked. Finish the other order!"))
		"second":
			if shift.peak_possible():
				toast(menu.text("Cao điểm · Tính giờ khi xong món đầu!","Peak hours · The first dish starts the clock!"),true,2.6)
			else:toast(menu.text("Mochi nhận thêm đơn cho mèo thứ hai.","Mochi takes the second ticket."))
		"swapped": toast(menu.name_of(t.actor())+"  ·  "+menu.name_of(t.guest.dish),true,0.9)
		"pulse": toast(menu.text("Xay thêm một nhịp nữa!","Pulse again!"),true,0.75)
		_: ttl = 0.0
