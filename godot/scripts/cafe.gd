extends Control
## Top-level lifecycle. Renderers only draw and register actions. The shift
## validates every action again before inventory, payment or tables change.
var s := CafeSession.new()
var controls := CafeInput.new(s)
var audio := CafeAudio.new()
var archive: CafeArchive
var save_path := ""
var touch_override := -1
var floor_view := CafeFloor.new()
var order := CafeOrder.new()
var bench := CafeBench.new()
const Practice=preload("res://scripts/practice_bench.gd")
var practice: Practice
var hud := CafeHud.new()
var room := CafeDining.new()
var closing := CafeClosing.new()
var home := CafeHome.new()
var books := CafeBooks.new()
var reader := CafeReader.new()
var feedback := CafeFeedback.new()
var painters: Array[CafePaint]
var books_stack: Array[Dictionary] = []
var last_saved := 0.0
var wake_assets: Array = []
var evening_assets: Array[String]=[]
var rooms:=preload("res://scripts/scene_warmup.gd").new()
var warm_at:=0.0
var active := false
var loaded := false
var conflict_callback: JavaScriptObject
var web_touches: JavaScriptObject
var last_touch_ms:=-999
var last_touch_at:=Vector2.ZERO
const COMPAT_CLICK_MS:=480
const COMPAT_CLICK_RADIUS:=18.0

func _frame_rate() -> void:
	var fps:=30 if s.low_power else 60
	if OS.has_feature("web"):
		var frames: JavaScriptObject=JavaScriptBridge.get_interface("window").meowTownFrames
		if frames:
			frames.pace(fps)
			Engine.max_fps=0
			return
	Engine.max_fps=fps

func _ready() -> void:
	if OS.has_feature("web"):
		web_touches=JavaScriptBridge.get_interface("window").meowTownTouches
		if web_touches:web_touches.start()
	archive=CafeArchive.new(s,save_path)
	loaded=archive.load_best()
	if s.account and s.account.onConflict:
		conflict_callback=JavaScriptBridge.create_callback(_conflict)
		s.account.onConflict(conflict_callback)
	_frame_rate()
	s.launch=loaded
	add_child(audio)
	audio.setup(s)
	controls.command.connect(_command)
	controls.edited.connect(_edited)
	controls.interacted.connect(audio.wake)
	s.shift.alarm.connect(func(_number: int) -> void: audio.fx("bell"))
	s.shift.changed.connect(_changed)
	_layout()
	resized.connect(_layout)
	painters=[floor_view,order,bench,hud,home,closing,room,books,reader,feedback]
	for layer in painters:
		layer.visible=false
		layer.bind(s)
		add_child(layer)
	# The worktop registers moving tools first. Restore the stationary
	# ticket above those tools, before feedback adds hints or tests hits.
	feedback.draw.connect(hud.restore_targets)
	# Decode the daytime rooms before the first interactive frame. A WebP
	# map is too large to upload between a pointer press and its release.
	for id: String in ["alley-window","alley-bar","pantry-drawers","barista-morning","sunroom","mochi","diary","coin","tray"]:
		s.icon(id)
	for id: String in ["mochi"]+s.menu.data.workers:
		s.icon(id)
		s.part("torso-"+id)
		s.part("paw-"+id+"-l")
		s.part("paw-"+id+"-r")
		wake_assets.append("back-"+id)
		wake_assets.append("side-"+id)
	_prime_visit()
	s.part("orchard")
	wake_assets.append_array(["dining-chair","dining-table","mit","used-tray"])
	_plan_evening()
	if s.shift.room.closing!=0:
		# A saved shop opens directly into one room. Defer rooms ahead
		# and skip rooms the player has already left.
		if not evening_assets.is_empty():s.icon(evening_assets.pop_front())
		_prime_home()
	active=true
	_sync_views(0)
	print("MEOW_CAFE_BOOT ",OS.get_name()," · ",DisplayServer.get_name()," · ",s.shift.served)

func _prime_visit() -> void:
	var current:=s.current
	s.icon(current.guest.who)
	for id: String in current.advice:s.icon(id)
	for id: String in current.recipe.needs:
		if not s.textures.has("art/bin-"+id):wake_assets.push_front("bin-"+id)
	for id: String in CounterData.CABINETS.keys()+["case-bench"]:
		if not s.textures.has("art/"+id) and not wake_assets.has(id):wake_assets.append(id)

func _plan_evening() -> void:
	var night:="night-tall" if s.portrait else "night"
	var phase:=s.shift.night.phase
	var store:=s.shift.stock.phase
	var order: Array[String]=[]
	if phase=="day" or phase=="shutter":
		if store not in ["idle","sent"]:order.append("storeroom")
		order.append(night)
		if store=="idle":order.append("storeroom")
	if phase in ["day","shutter","street"]:order.append("mochi-lane")
	order.append("mochi-home")
	evening_assets.clear()
	for id: String in order:
		if not s.textures.has("art/"+id):evening_assets.append(id)
	if rooms.pending!="" and (evening_assets.is_empty() or rooms.pending!=evening_assets.front()):rooms.clear()

func _prime_home() -> void:
	var ids:=["pj-down","pj-right","pj-up","pj-brush-l","pj-brush-r","pj-rinse","pj-soap","pj-splash","pj-towel"]
	for i in range(4):
		ids.append("walk-apron-"+str(i))
		ids.append("walk-pj-"+str(i))
	ids.append_array(["pj-bend","pj-hop","pj-yawn","pj-calm"])
	var bed: String=s.shift.night.equipped.bed
	for suffix: String in ["","-sit","-grip","-yawn","-tuck","-sleep"]:ids.append(bed+suffix)
	for id: String in ids:
		if not s.textures.has("art/"+id) and id not in wake_assets:wake_assets.append(id)

func _layout() -> void:
	if size.x<1 or size.y<1:return
	var touch:=DisplayServer.is_touchscreen_available() or OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
	if touch_override>=0:touch=touch_override==1
	var tall:=s.portrait
	s.layout(size,touch)
	if active and tall!=s.portrait:_plan_evening()
	controls.reset(true)
	# A phone rotation changes how many rows fit on a page. Keep the
	# first visible order/step, or the exact bill if one is open.
	if s.book in ["diary","recipe"]:
		for item: Dictionary in s.actions:
			if item.key in ["sale","practise"]:
				books.anchor=int(item.arg)
				break
	elif s.book=="guide" and books.anchor<0:books.anchor=books.first_dish
	elif s.book=="coverage" and s.detail=="":s.detail=s.forecast_first
	s.actions.clear()
	if s.office_anchor=="":s.office_anchor=s.office_first
	if practice and practice.visible:practice.reshape(s)
	elif s.book not in ["sale","diary","recipe","guide"]:s.page=0
	s.focus=-1
	if active:_sync_views(0)

func _input(event: InputEvent) -> void:
	if not active:return
	# Consume every release before routing it to the practice or shop bench.
	# A canceled grip must never confirm a pour, charge a scoop or draw a line.
	if event is InputEventScreenTouch:
		last_touch_ms=Time.get_ticks_msec()
		last_touch_at=event.position
		if web_touches and not event.pressed and web_touches.finish(event.index):
			event.canceled=true
	elif event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed:
		# Browsers may replay a tap as a click, even after changing benches.
		# Ignore only the matching press. A mouse at another tool is usable
		# immediately, and an existing drag always gets its release.
		if Time.get_ticks_msec()-last_touch_ms<COMPAT_CLICK_MS and event.position.distance_to(last_touch_at)<=COMPAT_CLICK_RADIUS:return
	if practice and practice.visible:
		if not s.account or not s.account.choosingSave:practice.handle(event)
		return
	if event is InputEventMouseMotion and event.position/s.zoom==s.hovered and s.pointer_owner==-99 and s.stick_owner==-99:return
	s.dirty=true
	controls.event(event)

func _notification(what: int) -> void:
	if not active:return
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_APPLICATION_PAUSED,NOTIFICATION_WM_CLOSE_REQUEST]:
		_suspend()

func _conflict(_args: Array) -> void:
	# The web account can lock between two frames (expired session, a
	# second tab or a save decision). Let the current action finish first.
	_pause_for_choice.call_deferred()

func _pause_for_choice() -> void:
	if not active or not s.entered or not s.account or not s.account.choosingSave:return
	if practice and practice.visible:practice.suspend()
	if s.book in ["","room"]:_open("pause")
	_flush()

func _suspend() -> void:
	if practice and practice.visible:practice.suspend()
	controls.reset(true)
	if s.entered and s.book=="" and (s.current.phase=="make" or s.shift.room.closing==2 or s.shift.freshness() or s.current.serving() or s.shift.timers_running()):_open("pause")
	_flush()

func _exit_tree() -> void:
	rooms.clear()
	if active:
		_flush()
		audio.stop_all()
	active=false

func _edited() -> void:
	archive.changed=true

func _flush() -> void:
	if archive.changed and not archive.blocked:
		var was_saved:=s.saved
		archive.save()
		if s.saved!=was_saved:s.dirty=true
		last_saved=s.clock

func _changed(result: String) -> void:
	s.dirty=true
	_edited()
	if result in ["street","recap"]:
		controls.reset()
		s.actions.clear()
		s.age=0
		s.ttl=0
		_flush()
	if result=="dirty" and s.book=="" and not s.in_room and s.current.phase!="make":s.signal_text(result)

func _process(delta: float) -> void:
	if not active:return
	var dt:=minf(.12,delta)
	if practice and practice.visible:
		practice.advance(dt)
		return
	s.clock+=dt
	# A book freezes the work behind it, including the exact pose and camera.
	# Keep the separate save clock running even on a paused screen.
	if s.book=="" or s.book=="room":
		s.scene_clock+=dt
		if s.sink_action!="" and not s.finishing_sink:
			s.sink_action=""
			s.dirty=true
		s.age+=dt
		if s.bounce>0:
			s.bounce=maxf(0,s.bounce-dt*3.9)
			s.dirty=true
	if s.ttl>0 and s.ttl<=dt:s.dirty=true
	s.ttl=maxf(0,s.ttl-dt)
	if s.entered and s.book=="":
		var was_moving:=s.moving
		var sound:=s.motion.advance(dt,s.held,s.pour_request())
		if sound!="":audio.fx(sound)
		if not s.motion.closing and s.motion.pending_navigation!="":
			var jump:=s.motion.pending_navigation
			s.motion.pending_navigation=""
			_command(jump)
		if not s.motion.closing and controls.motion(dt):
			s.dirty=true
			_edited()
		if was_moving!=s.moving:s.dirty=true
		var timing:=s.shift.timers_running()
		# The guest's thank-you is a snapshot. Counting down the table here
		# made two devices looking at the same bill continually overwrite it.
		# A second ticket on heat still runs, as do closing and the night.
		if not _reading_receipt() or timing:
			s.shift.tick(dt,s.held and s.motion.action!="release",s.quiet,s.motion.closing,s.motion.pour_rate)
		audio.counter(dt)
		if s.shift.room.closing==2 and s.shift.night.phase in ["shutter","sleeping"]:_edited()
		if s.shift.room.closing==0:
			var t:=s.current
			if t.serving() and t.delivery_ms>=t.travel_time():_attempt("arrive")
			if timing:s.dirty=true
			if t.serving() or s.shift.freshness() or s.held or timing or (t.phase!="receipt" and s.shift.room.find_status("eating")>0):
				_edited()
	if s.book=="room" and s.shift.room.closing==0 and s.shift.room.find_status("eating")!=0:
		if s.shift.room.advance(dt*1000.0,s.shift.served):_changed("dirty")
		_edited()
	if s.book=="room" and (s.wipe_busy or s.return_table!=0):_advance_cleaning(dt)
	if s.clock-last_saved>.8:_flush()
	if not wake_assets.is_empty():
		s.icon(wake_assets.pop_front())
	elif not evening_assets.is_empty() and s.entered and s.clock>=warm_at and s.age>.45 and s.pointer_owner==-99 and not s.moving and not s.held and s.book=="":
		# Space night scenes over natural breaks between orders, never during
		# a timed pour, a paired ticket, or a walk across the floor.
		if s.shift.room.closing!=0 or (s.current.phase in ["receipt","talk"] and s.shift.served>0 and not s.shift.partner):
			if rooms.advance(s,evening_assets.front()):
				evening_assets.pop_front()
				warm_at=s.clock+2.0
	_sync_views(dt)

func _advance_cleaning(dt: float) -> void:
	var ledger:=s.shift.room
	if ledger.closing>=2 or s.delivering:
		s.reset_wipe()
		return
	s.wipe+=dt
	if s.return_table:
		if s.quiet or s.wipe>=CafeDining.RETURN_TIME:s.next_wipe()
		return
	var n:=s.wipe_table
	if ledger.status(n)!="dirty":
		s.next_wipe()
		return
	if not s.quiet and s.wipe<CafeDining.CLEAN_TIME:return
	# The ledger replaces the seat on completion. Keep the actual empty
	# glass or plate in Mít's paws until the tray reaches the service aisle.
	s.return_tray=ledger.tables[n-1]
	s.return_table=n
	s.wipe_table=0
	s.wipe=0
	_attempt("clean",n)
	if s.quiet:s.next_wipe()

## Keep the last canvas commands AND the hit map that was painted with them.
## Only static screens can rest. Simulations, active tools and all timed
## work still advance once per game tick, even with reduced motion enabled.
func _resting() -> bool:
	if s.book!="":return s.book!="room"
	if not s.entered:return s.quiet
	if s.shift.room.closing==1:return s.shift.stock.phase in ["computer","check"]
	if s.shift.room.closing==2:
		if s.shift.night.phase=="recap":return true
		return s.quiet and not s.moving and s.shift.night.phase not in ["sleeping","shutter"]
	if not s.quiet or s.moving or s.held or s.pen_down or s.input_action=="handle" or s.motion.task or s.in_room:return false
	if s.shift.freshness() or s.current.serving():return false
	return not s.shift.timers_running()

func _sync_views(delta: float) -> void:
	if s.account:archive.update_screen()
	if delta>0 and not s.dirty and not s.actions.is_empty() and _resting():
		# The guide on the computer pulses independently of the stock list.
		if s.book=="" and not s.quiet and s.shift.stock.phase=="computer" and s.first_help and s.learning("submit"):
			feedback.refresh()
		return
	s.dirty=false
	s.actions.clear()
	var play:=s.entered and s.shift.room.closing==0 and not s.in_room
	var playing:=s.book==""
	_present(floor_view,play and not s.preparing and s.current.phase in FloorPlan.MOVING,playing)
	_present(order,play and s.speaking,playing)
	_present(bench,play and s.preparing,playing)
	_present(hud,play,playing)
	_present(home,s.entered and s.shift.room.closing==2 and s.shift.night.phase!="shutter",playing or s.book=="furniture")
	_present(closing,s.entered and s.shift.room.closing!=0 and not s.in_room and (not home.visible or s.shift.night.phase=="recap"),playing)
	_present(room,s.entered and s.in_room,playing or s.book=="room")
	_present(books,not s.entered or s.book not in ["","room","monitor","furniture"],true)
	_present(reader,s.entered and s.book=="monitor",true)
	_present(feedback,true,playing)
	if floor_view.visible:floor_view.compose(delta if s.book=="" else 0.0)
	if home.visible and (s.book=="" or delta==0 or not home.n):home.compose(delta)

func _present(layer: CafePaint,show_layer: bool,interactive: bool) -> void:
	layer.interactive=interactive
	layer.visible=show_layer
	if show_layer:layer.refresh()

func _reading_receipt() -> bool:
	return s.shift.room.closing==0 and s.current.phase=="receipt"

func _open(book: String) -> void:
	if book==s.book:return
	books.anchor=-1
	if book=="guide":
		books.shelf=CafeBooks.Shelf.ALL
		books.first_dish=0
	if s.book!="":books_stack.append({"book":s.book,"page":s.page,"detail":s.detail})
	s.book=book
	s.focus=-1
	s.page=0
	s.slip=0
	s.detail=""
	s.ttl=0
	s.actions.clear()
	controls.reset(true)
	audio.sync()

func _resume_office() -> void:
	# Restore the view stack without replaying a purchase or an edit.
	if s.resume_sheet=="coverage" or (s.resume_sheet=="forecast" and s.forecast_dish!=""):
		_open("coverage")
		s.detail=s.forecast_dish
	if s.resume_sheet=="forecast":
		_open("forecast")
		s.detail=s.office_anchor
	s.resume_sheet=""

func _back() -> void:
	# The tray has already been picked up. Do not put it back on the table
	# when a second press arrives before the wipe has finished.
	if s.book=="room" and s.wipe_busy:return
	if s.book=="furniture" and s.confirm_buy:
		s.confirm_buy=false
		s.actions.clear()
		return
	if s.book=="cabinet":s.current.opened=""
	if s.book=="photo":books.close_photo()
	if s.book in ["coverage","forecast"]:_edited()
	books.anchor=s.page if s.book=="sale" else -1
	if s.book=="recipe":
		s.recipe_sale={}
		books.training_recipe=false
		if not books_stack.is_empty() and books_stack.back().book=="guide":
			books.anchor=books.guide_items.find(s.detail)
	controls.reset(true)
	s.actions.clear()
	s.focus=-1
	s.ttl=0
	if s.book=="room":s.reset_wipe()
	if books_stack.is_empty():
		s.book=""
	else:
		var previous: Dictionary=books_stack.pop_back()
		s.book=previous.book
		s.page=previous.page
		s.detail=previous.detail
		# Editing a forecast row reuses the regular pack calculator. Going
		# back returns to review, never to payment or to a second order.
		if s.book=="coverage" and s.shift.stock.phase=="computer":_attempt("check_order")
	audio.sync()
	_flush()

func _toggle(key: String) -> void:
	if key=="language":s.menu.language=1-s.menu.language
	elif key in ["music","sound","quiet","first_help","southpaw","assist","low_power"]:
		s.set(key,not s.get(key))
	else:return
	if key=="quiet":
		s.show_notice=s.quiet
		if s.quiet:
			s.hop_begin=-10.0
			s.sink_action=""
			var trip:=s.motion.pending_navigation
			s.motion.clear()
			s.motion.pending_navigation=trip
	if key=="low_power":_frame_rate()
	audio.sync()
	_edited()
	_flush()

func _practise(index: int,single: bool=false) -> void:
	if s.book!="recipe" or not s.entered or not s.menu.available(s.detail,s.shift.room.day):return
	if index<0 or index>=s.menu.data.barMenu[s.detail].actions.size():return
	_flush()
	controls.reset(true)
	if not practice:
		practice=Practice.new()
		practice.visible=false
		add_child(practice)
		practice.setup(s,audio)
		practice.leave.connect(_end_practice)
	practice.begin(s,s.detail,index,single)

func _end_practice() -> void:
	books.anchor=practice.origin
	practice.finish()
	controls.reset(true)
	s.dirty=true
	s.actions.clear()
	_sync_views(0)

func _command(key: String,arg: Variant=null) -> void:
	s.dirty=true
	if s.finishing_sink and key in ["night_go","night_step","night_gesture","furniture"]:return
	# The ticket is committed once; let its last contact finish before a
	# detour. Ignore repeated gameplay keys but keep pause responsive.
	if s.book=="" and s.motion.closing:
		if key in ["notes","swap","room"]:
			s.motion.pending_navigation=key
			return
		if key not in ["pause","help","diary","guide","settings","tips_off"]:return
	match key:
		"account":
			if s.account and s.book=="pause":
				_flush()
				s.account.openPanel()
		"close","back":_back()
		"pause","guide","staff","diary","help","settings","room","stockbook":
			if key=="room" and (not s.entered or s.delivering or s.shift.room.closing==2):return
			_open(key)
		"start":
			if s.entered or s.book!="":return
			s.entered=true
			s.age=0
			controls.reset()
			if s.resume_sheet!="":_resume_office()
			if s.current.seeking:
				s.walk_to="screen"
				s.auto_use=true
			s.actions.clear()
			audio.fx("bell")
			if s.recovered:s.toast(s.menu.text("Đã khôi phục bản lưu dự phòng.","Recovered a backup save."))
			# Starting a shop must save immediately. Reading an existing
			# receipt on another browser must not create a competing revision.
			if not loaded or s.recovered or not _reading_receipt():_edited()
			_flush()
		"toggle":_toggle(arg)
		"shelf":
			if s.book!="guide" or not arg is int or arg<0 or arg>CafeBooks.Shelf.PERFECT or books.shelf==arg:return
			books.shelf=arg
			books.anchor=-1
			books.first_dish=0
			s.page=0
			s.focus=-1
			s.actions.clear()
		"page":
			books.anchor=-1
			if s.book=="":
				s.office_page=posmod(s.office_page+int(arg),maxi(1,s.page_count))
				s.office_anchor=""
				s.office_first=""
				if s.shift.stock.phase in ["computer","check"]:_edited()
			else:
				s.page=posmod(s.page+int(arg),maxi(1,s.page_count))
				if s.book=="coverage":
					s.detail=""
					s.forecast_first=""
					_edited()
			s.focus=-1
			s.actions.clear()
		"office_tab":
			if s.book!="" or s.shift.stock.phase!="computer" or arg not in [0,1,2]:return
			s.office_tab=arg
			s.office_page=0
			s.office_anchor=""
			s.office_first=""
			_edited()
			s.focus=-1
			s.actions.clear()
		"launches":
			if s.shift.stock.phase=="computer" and s.shift.stock.tomorrow==arg:_open("launches")
		"coverage":
			var store:=s.shift.stock
			if s.entered and s.book=="" and s.shift.room.closing==1 and store.phase=="check" and store.tomorrow==arg:
				s.forecast_first=""
				s.forecast_dish=""
				_open("coverage")
				_edited()
		"inspect_gap":
			var store:=s.shift.stock
			if s.book!="coverage" or s.shift.room.closing!=1 or store.phase!="check" or not arg is String:return
			var id:=store.dish_gap(arg)
			if id=="" or id not in store.catalog():return
			s.detail=arg
			_attempt("revise")
			s.office_tab=0
			s.office_anchor=id
			s.forecast_dish=arg
			_open("forecast")
			s.detail=id
			_edited()
		"forecast":
			var store:=s.shift.stock
			if s.book!="" or s.shift.room.closing!=1 or store.phase not in ["computer","check"] or arg not in store.catalog():return
			if store.phase=="check":
				_attempt("revise")
				s.office_tab=0 if store.target(arg)>0 else 1
			s.forecast_dish=""
			_open("forecast")
			s.detail=arg
			s.office_anchor=arg
			_edited()
		"next_shortage":
			if s.book!="forecast" or s.shift.stock.phase!="computer":return
			var next:=s.shift.stock.dish_gap(s.forecast_dish,s.detail) if s.forecast_dish!="" else s.shift.stock.next_shortage(s.detail)
			if next=="":return
			s.office_tab=0
			s.office_anchor=next
			s.detail=next
			s.focus=-1
			s.actions.clear()
			_edited()
		"less_pack","add_pack":
			if s.entered and arg is String and s.shift.stock.phase=="computer" and (s.book=="" or s.book=="forecast" and arg==s.detail):
				s.office_anchor=arg
				_attempt(key,arg)
		"take":
			if s.book=="cabinet":_attempt(key,arg)
		"check_gap":
			var ticket:=s.current
			if s.book=="" and ticket.phase=="stock" and arg is String and ticket.extra_needed.has(arg):
				var item:=s.shift.stock.shortage_item(arg,ticket.extra_needed[arg])
				s.toast(s.menu.text("Cần bù ","Short by ")+item,false,2.4)
		"sale":
			if s.book!="diary" or not arg is int or arg<0 or arg>=s.shift.history.size():return
			_open("sale")
			s.page=arg
		"photo":
			if not s.entered or not arg is int or arg<0 or arg>=s.shift.history.size():return
			if s.book=="sale":
				if arg!=s.page:return
			elif s.book!="" or arg!=0 or s.current.phase!="receipt" or s.shift.room.closing!=0:return
			_open("photo")
			books.prepare_photo(s.shift.history[arg])
		"save_photo":
			if s.book=="photo":books.save_photo()
		"detail":
			if s.book not in ["guide","sale","launches"] or not arg is String:return
			if s.book=="launches":
				if arg not in s.menu.introduced(s.shift.stock.tomorrow):return
			elif not s.menu.available(arg,s.shift.room.day):return
			if s.book=="sale" and s.shift.history[s.page].dish!=arg:return
			s.recipe_sale=s.shift.history[s.page] if s.book=="sale" else {}
			books.training_recipe=s.book=="guide" and books.shelf==CafeBooks.Shelf.TRAIN
			# The training shelf offers a rematch with this guest, including
			# the original quantities. Old scores outlive their receipt.
			if s.book=="guide":s.recipe_sale=books.training_sale(arg)
			_open("recipe")
			s.detail=arg
		"drill":
			if s.book!="guide" or books.shelf!=CafeBooks.Shelf.TRAIN or not arg is String:return
			if arg not in books.guide_items or not s.menu.available(arg,s.shift.room.day):return
			_command("detail",arg)
			if s.book=="recipe":_command("quick_step",arg)
		"quick_step":
			if s.book!="recipe" or not books.training_recipe or s.detail!=arg:return
			_practise(int(books.drill_for(arg).index),true)
		"practise":
			if arg is int:_practise(arg)
		"outfit":
			s.clothing[s.card_name]=arg
			_edited()
			_flush()
		"cat":s.card_name=arg
		"tips_off":_toggle("first_help")
		"slip":
			s.slip=arg if s.shift.partner and s.shift.partner.has_cat() else 0
		"clean":
			if arg is int and s.select_wipe(arg):audio.fx("page")
		"hold":
			if s.current.work:
				s.current.work.begin_hold()
				s.motion.begin_hold(s.current.work)
		"release":
			# A renewed press may still be waiting for the previous drops.
			if s.motion.action!="release" and s.entered and s.book=="":_attempt("release")

		"night_go":
			if s.shift.room.closing==2 and s.book=="" and s.shift.night.can_move():
				s.walk_to="" if s.walk_to=="night" else "night"
		"night_step","night_gesture":
			if s.shift.room.closing==2 and s.book=="" and s.shift.night.phase==arg:
				if s.hopping:return
				if arg=="bed":s.hop_from=s.shift.night.foot
				_attempt(arg)
		"furniture":
			if s.book=="" and s.shift.night.at_home():
				s.confirm_buy=false
				_open("furniture")
		"browse","preview","furnish","buy":
			if s.book=="furniture" and s.shift.night.at_home():_decor_action(key,arg)
		"desk":
			if s.shift.stock.near_desk():_attempt("sit")
			else:s.walk_to="desk"
		"place":
			if s.current.phase in FloorPlan.MOVING and arg is String:
				if s.current.phase=="stock" and not s.current.extra_needed.is_empty():
					s.toast(s.menu.text("Nhận hàng bù trước khi mở tủ nhé!","Get the missing supplies first."),false)
					return
				_go(arg)
			else:_attempt("place")
		"use":
			var target:=s.visible_target()
			if arg==null and (s.current.phase in ["walk","review","carry"] or s.next_drawer() or (s.current.near()=="" and target!="")):_go(target)
			else:_attempt("use",arg)
		"notes":
			if s.current.phase=="review" and not s.current.seeking:_go(s.current.recipe.zone)
			elif s.current.can_read():_attempt("use","screen")
			else:_attempt("notes")
		"return_station":_go(s.current.recipe.zone)
		_:
			if s.entered and s.book=="":_attempt(key,arg)

func _decor_action(key: String, arg: Variant) -> void:
	if not arg is String:return
	var n:=s.shift.night
	if key=="browse" and arg in NightRoutine.SLOTS:
		s.decor=n.equipped.get(arg,NightRoutine.variants(arg)[0])
	elif key=="preview" and arg in NightRoutine.SHOP:
		s.decor=arg
	elif key=="furnish" and arg==s.decor:
		if arg not in n.owned:
			if s.shift.coins<NightRoutine.SHOP[arg][1]:return
			s.confirm_buy=true
			s.actions.clear()
			s.focus=-1
			return
		_attempt("furnish",arg)
	elif key=="buy" and s.confirm_buy and arg==s.decor and arg not in n.owned:
		_attempt("furnish",arg)
	s.focus=-1
	s.confirm_buy=false
	s.actions.clear()

func _go(id: String) -> void:
	var t:=s.current
	if t.stop_at(id).is_empty():return
	if t.near()==id and (t.phase!="stock" or t.foot.distance_to(t.stop_at(id).at)<12):_attempt("use",id)
	else:
		s.walk_to=id
		s.auto_use=true

func _attempt(key: String,arg: Variant=null) -> void:
	var t:=s.current
	var pickup_u:=s.pickup_u
	# A final movement resets the pointer before its animation is queued.
	var axis:=s.stroke_axis
	var preview:=s.stroke_preview
	var old:=t.work
	var phase:=t.phase
	var code:=s.shift.attempt(key,arg)
	if code in ["invalid","stale"]:return
	s.lessons.learn(code,old,t,s.shift.night)
	s.last_event=code
	s.signal_text(code)
	s.focus=-1
	if s.quiet or not old or code not in ["done","more","measure","less","pulse"] or old.method=="draw":
		audio.note(code,old.job if old else "")
	if s.current!=t or s.current.phase!=phase or code in ["dusk","closed","morning","warehouse","seated_desk","computer","check_order","ordered","delivering","sold_out","read"]:
		controls.reset()
		s.age=0
		s.actions.clear()
		if code!="plated":s.motion.clear()
	if code=="done" and old:
		# A swipe that finished a step must end here even if the finger is
		# still touching the device when the next step appears.
		controls.reset()
		s.actions.clear()
	if old and phase=="make" and not s.quiet:
		s.motion.record(old,key,code,pickup_u,axis,preview)
		# A second order on heat takes priority over admiring the glass.
		if code=="plated" and not s.shift.timers_running():s.motion.show_drink(old)
	match code:
		"inside","brushed","rinsed","washed","dried","in_bed","asleep":
			if not s.quiet and key in NightRoutine.FINISH_SECONDS and s.shift.night.phase!=key:
				s.sink_action=key
				s.sink_start=s.scene_clock
			if code=="in_bed":
				s.hop_begin=-10.0 if s.quiet else s.scene_clock
			if code=="asleep":s.shift.night.quilt_start=s.quilt_drag
			s.age=0
			s.bounce=1
			s.actions.clear()
			if code!="brushed" and code!="washed" or s.shift.night.phase!=key:controls.reset()
		"cabinet":_open("cabinet")
		"pin":
			if t.pin!="":_go(t.target())
			else:s.walk_to=""
		"read":_open("monitor")
		"to_screen":
			s.walk_to="screen"
			s.auto_use=true
		"to_ticket":
			s.walk_to=""
			if t.phase=="review":_go(t.recipe.zone)
		"take":
			if t.opened=="":_back()
			s.bounce=1
		"portion_error":
			if t.needs_help():s.ttl=0
		"next","second","morning":
			_prime_visit()
			# At the till Mochi can speak immediately, without a second click.
			if code!="morning" and s.current.phase=="till" and s.current.near()=="till":
				s.shift.attempt("use","till")
			if code=="morning":
				_plan_evening()
				s.toast(s.menu.text("Đã nhận hàng. Chào ngày mới!","Delivery received. Good morning!") if s.shift.stock.last_spent>0 else s.menu.text("Hôm nay dùng hàng còn trong kho.","Using the remaining stock today."),true,2.5)
		"dusk","computer","check_order":
			if code=="check_order":s.editor_anchor=s.office_anchor if s.office_anchor!="" else s.office_first
			s.office_anchor=s.editor_anchor if key=="revise" else ""
			s.office_first=""
			s.office_page=0
			if code=="dusk":
				s.editor_anchor=""
				s.office_tab=0
				_prime_home()
		"substituted":_prime_visit()
		"bought","equipped":
			if NightRoutine.SHOP[arg][0]=="bed":_prime_home()
	_flush()
