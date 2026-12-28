extends "res://tests/verify_play.gd"
## Render the same game objects at deterministic points during service.
## These are isolated visual fixtures. Real deliveries run in verify_play.
var served_items:=0
var inspected:=0
var crops:=0
var zones:Dictionary={}
var warnings:Dictionary={}

func _check_notice(value: String,area: Rect2,fs: int,width: float) -> bool:
	if not s.in_room:return true
	var floor_area:=game.room.bounds
	if value.begins_with("Nhầm bàn") or value.begins_with("Wrong table"):
		_check(area.end.y<=floor_area.position.y,"wrong table warning inside the ticket")
		warnings.wrong=true
	elif value.begins_with("Dọn sau") or value.begins_with("Clear after"):
		_check(area.position.y>=floor_area.end.y and area.end.y<=s.canvas.y,"cleanup stays in footer")
		_check(width<=area.size.x+1 and fs>=15,"cleanup reminder legible")
		warnings.dirty=value
	elif value.begins_with("Tiếp theo  ") or value.begins_with("Next  "):
		_check(area.position.y>=floor_area.end.y and area.end.y<=s.canvas.y,"queue stays in footer")
		_check(width<=area.size.x+1 and fs>=15,"queue order stays legible")
		warnings.queue=value
	elif args.has("queue") and (value.begins_with("Bàn ") or value.begins_with("Table ")):
		_check(floor_area.encloses(area.grow(4)) and width<=area.size.x+1,"whole badge on floor")
		if s.wipe_busy and s.shift.room.status(int(value.split(" ")[1]))=="dirty":
			var dim:=minf(165,game.room.side*.73)
			_check(area.position.x-4>=game.room.entry.x+dim*.5,"clear of the left aisle")
			_check(fs>=11,"readable dirty seat "+str(fs)+" "+value)
	elif value==s.notice and s.ttl>0:
		_check(not area.intersects(floor_area),"no toast over diners")
	return true

# Two customers finish while Mít is on the way to the correct table.
# A stale wrong-table toast must never replace the live footer or cover a face.
func _notices(language: int) -> void:
	s.menu.language=language
	warnings.clear()
	var ticket:=CounterTicket.new(s.menu,1)
	s.shift.served=1
	s.shift.current=ticket
	s.book=""
	var ledger:=s.shift.room
	ledger.reset(1,0,60)
	ledger.tables[0]={"state":"eating","ticket":0,"eat":18000,"since":-1,"charged":false,"art":[]}
	_check(ledger.reserve(ticket)=="seated" and ticket.table==2,"middle table reserved")
	ledger.tables[2]={"state":"eating","ticket":3,"eat":18000,"since":-1,"charged":false,"art":[]}
	ticket.cat=s.menu.expert(1,ticket.alternate)
	ticket.phase="pass"
	s.dirty=true
	await _frame(3)
	await _tap("deliver",1)
	_check(warnings.has("wrong") and not ticket.serving(),"visible wrong-table warning")
	await _snap("mit-wrong-"+str(language))
	warnings.clear()
	await _tap("deliver",2)
	ledger.tables[0].eat=1
	await _frame(3)
	_check(ticket.serving() and warnings.get("dirty","").ends_with(" 1"),"first departure during delivery")
	await _snap("mit-reminder-"+str(language))
	ledger.tables[2].eat=1
	await _frame(3)
	_check(not warnings.has("wrong") and warnings.get("dirty","").ends_with(" 1, 3"),"current dirty tables after correction")
	await _snap("mit-multiple-"+str(language))
	await _frame(_budget(2))
	_check(ticket.phase=="receipt" and s.shift.served==2,"one payment after delivery")

func _frame_with_tray(label_name: String, where: Vector2, k: float) -> void:
	game._sync_views(0)
	await _frame(2)
	await RenderingServer.frame_post_draw
	var frame:=view.get_texture().get_image()
	_check(frame!=null,"read dining viewport "+label_name)
	var at:=where*s.zoom
	var size_px:=k*s.zoom
	var bounds:=Rect2(at-Vector2(82,90)*size_px,Vector2(164,117)*size_px)
	_check(bounds.position.x>=0 and bounds.end.x<=frame.get_width(),"tray in viewport "+label_name)
	_check(bounds.position.y>=0 and bounds.end.y<=game.room.bounds.end.y*s.zoom,"tabletop above controls "+label_name)
	var centre:=Vector2i(at.round())
	var visible:=0
	# Sample the exposed saucer on each side. Its centre can be covered
	# by the dish or fork, especially at 320 px where one pixel spans 3 units.
	for x in range(-64,65):
		if abs(x)<38:continue
		var warm:=false
		for y in range(3,12,2):
			var row:=frame.get_pixel(centre.x+roundi(x*size_px),centre.y+roundi(y*size_px))
			if row.r>row.g and row.g>row.b and row.r>.67:warm=true
			inspected+=1
		if warm:visible+=1
	_check(visible>19,"visible saucer "+label_name+" "+str(visible))
	if not captures:return
	var space:=Vector2(201,139)*size_px
	var rect:=Rect2i((at-space*Vector2(.5,.71)).floor(),space.ceil()).intersection(Rect2i(Vector2i.ZERO,view.size))
	var crop:=frame.get_region(rect)
	_check(crop.save_png(out_dir.path_join(label_name+".png"))==OK,"write "+label_name)
	crops+=1
	zones[label_name]=[roundi(at.x)-rect.position.x,roundi(at.y)-rect.position.y,size_px]

func _one(id: String) -> void:
	var ticket:=CounterTicket.new(s.menu,1)
	if ticket.guest.dish!=id:ticket.substitute(id)
	ticket.cat=s.menu.expert(1,ticket.alternate)
	ticket.table=2
	ticket.phase="pass"
	for task: Dictionary in ticket.jobs:
		if task.method=="draw":ticket.art=s.menu.data.guides[task.motif].duplicate(true)
	s.shift.current=ticket
	var ledger:=s.shift.room
	ledger.reset(1,0,60)
	ledger.tables[1]={"state":"waiting","ticket":1,"eat":0,"since":-1,"charged":false,"art":[]}
	s.book=""
	ticket.delivery_ms=ticket.travel_time()*.31
	game._sync_views(0)
	await _frame(2)
	var dining:=game.room
	var k:=dining._tray_size()
	var dim:=minf(165.0,dining.side*.73)
	var walk:=dining._position(2,.31/.72)
	var tray:=walk+Vector2(dim*.628,-dim*.29-absf(sin(.31*31.0))*4)
	await _frame_with_tray(id+"-carry",tray,k)
	if stopped:return
	var end:=dining._place_at(dining.slots[1].get_center())
	ticket.delivery_ms=ticket.travel_time()*.93
	await _frame_with_tray(id+"-serve",end,k)
	if stopped:return
	s.book="room"
	ticket.delivery_ms=-1
	ticket.phase="receipt"
	ledger.record(ticket,40)
	await _frame_with_tray(id+"-table",end,k)
	if stopped:return
	_check(ledger.tables[1].dish==id and ledger.tables[1].art==ticket.art,"correct served dish "+id)
	_check(ledger.advance(DiningRoom.EAT_MS+1,2) and ledger.status(2)=="dirty","dirty transition "+id)
	await _frame_with_tray(id+"-used",end,k)
	if stopped:return
	_check(ledger.clear_table(2) and ledger.available()==1,"clear "+id)
	served_items+=1

# Start from a full room. Drive the order UI, the dining room clock,
# repeated inputs and keyboard return before accepting the guest.
func _capacity(day: int) -> void:
	var ledger:=s.shift.room
	ledger.reset(day,s.menu.first(day),60)
	var guests:Array[int]=[]
	var n:=ledger.first_ticket
	while guests.size()<ledger.capacity()+1:
		if s.menu.eats_here(n):guests.append(n)
		n+=1
	s.shift.served=guests.back()
	var ticket:=CounterTicket.new(s.menu,s.shift.served)
	ticket.phase="assign"
	s.shift.current=ticket
	s.book=""
	s.focus=-1
	for i in range(ledger.capacity()):
		var used:=CounterTicket.new(s.menu,guests[i])
		_check(ledger.reserve(used)=="seated","fill all tables")
		ledger.record(used,35)
	ledger.tables.back().eat=4500
	_check(ledger.available()==0 and ledger.dirty()==0 and ledger.next_departure()==5,"upcoming departure")
	await _frame(3)
	var count:=str(ledger.capacity())
	_check(_find("service").is_empty() and not _find("room","counter").is_empty(),"full room offers a visit")
	_check(s.keyboard_choices().size()==1 and s.keyboard_choices()[0].key=="room","keyboard has a single action")
	await _snap("capacity-"+count+"-wait")
	_key(KEY_E,true)
	_key(KEY_E,false)
	await _frame(3)
	_check(s.book=="room" and _find("clean").is_empty(),"cannot clear while dining")
	var view_room:=game.room
	_check(view_room.slots.size()==ledger.capacity(),"room count")
	_check(view_room.slots[0].get_center().y-view_room.side*.145>view_room.floor_start,"all tables on tile floor")
	await _snap("capacity-"+count+"-full")
	# Sample the full journey to each seat, including the first column
	# which can be very close to the wall on a phone.
	for seat_index in range(1,ledger.capacity()+1):
		var last:=view_room.entry
		for frame in range(101):
			var foot:=view_room._position(seat_index,frame*.01)
			_check(view_room.bounds.has_point(foot),"waiter stays on the floor")
			_check(last.distance_to(foot)<view_room.bounds.size.length()*.04,"continuous walk to table "+str(seat_index))
			for slot: Rect2 in view_room.slots:
				var rel:=(foot-slot.get_center())/view_room.side
				_check(absf(rel.x)>.32 or rel.y>.575 or rel.y<.16,"clear of table base "+count+" to "+str(seat_index)+" "+str(rel))
			last=foot
		_check(last.distance_to(view_room.slots[seat_index-1].get_center())<view_room.side*.62,"within reach of tray")
	for i in range(145):
		if ledger.dirty()>0:break
		await _frame()
	await _frame(2)
	_check(ledger.dirty()==1 and ledger.status(ledger.capacity())=="dirty","guest leaves in dining room")
	await _snap("capacity-"+count+"-left")
	_key(KEY_E,true)
	_key(KEY_E,false)
	await _frame(2)
	_check(s.book=="" and not _find("room","counter").is_empty(),"return to order before clearing")
	await _snap("capacity-"+count+"-clear")
	await _tap("room","counter")
	await _tap("clean",ledger.capacity())
	_key(KEY_E,true)
	_key(KEY_E,false)
	await _frame(3)
	_check(s.book=="room" and s.wipe_table!=0,"repeat key cannot cancel wipe")
	await _frame(24)
	await _snap("capacity-"+count+"-wipe")
	await _frame(19)
	_check(ledger.washed==1 and ledger.available()==ledger.capacity(),"one clean table")
	await _tap("back")
	_check(not _find("service").is_empty() and _find("room","counter").is_empty(),"re-enable service")
	_key(KEY_E,true)
	_key(KEY_E,false)
	await _frame(2)
	_check(ledger.reserved(ticket) and ticket.table==ledger.capacity(),"new guest gets freed table")
	await _snap("capacity-"+count+"-ready")

func _press(code: int) -> void:
	_key(code,true)
	_key(code,false)

func _queue(language: int) -> void:
	s.menu.language=language
	s.quiet=false
	warnings.clear()
	var ledger:=s.shift.room
	ledger.reset(6,s.menu.first(6),60)
	s.shift.served=ledger.first_ticket+6
	s.shift.current=CounterTicket.new(s.menu,s.shift.served)
	s.current.phase="assign"
	for i in range(6):
		ledger.tables[i]={"state":"dirty","ticket":i,"eat":0,"since":i+1,"charged":i==0,"art":[],"dish":"peach" if i%2==0 else "heart-latte"}
	ledger.tables[4].state="eating"
	# The first taps must happen while the diner is still eating. A frame
	# can take 83 ms in the low-FPS suite and only 16 ms on desktop.
	ledger.tables[4].eat=DiningRoom.EAT_MS
	ledger.tables[4].since=-1
	var funds:=s.shift.coins
	var seq:=s.shift.sequence
	var washed:=ledger.total_washed
	var charges:=ledger.total_fees
	var id:="-"+str(language)
	game._command("clean",1)
	_check(s.wipe_table==0,"ignore cleaning outside room")
	game._command("room")
	await _frame(3)
	_check(_find("clean",5).is_empty(),"diners cannot be queued")
	game._command("clean",0)
	game._command("clean",7)
	game._command("clean","2")
	_press(KEY_5)
	_check(not s.wipe_busy,"ignore invalid selections")
	await _tap("clean",3)
	_press(KEY_3)
	_press(KEY_6)
	_press(KEY_1)
	_check(s.wipe_table==3 and s.wipe_queue==[6,1],"ignore active and accept numeric keys")
	await _tap("clean",6)
	_check(s.wipe_queue==[1],"remove only the selected number")
	await _tap("clean",4)
	_press(KEY_6)
	_press(KEY_E)
	_press(KEY_ESCAPE)
	_check(s.book=="room" and s.wipe_queue==[1,4,6],"no accidental exit")
	await _frame(2)
	await _snap("queue-order"+id)
	_check(s.shift.sequence==seq and ledger.washed==0 and ledger.unpaid()==32,"no advance fee or early clean")
	# Put this guest near the end of the meal, then let the room clock
	# make the table dirty while Mít is still wiping table 3.
	ledger.tables[4].eat=100
	for tick in range(_budget(1.3)):
		if ledger.status(5)=="dirty":break
		await _frame()
	await _frame()
	_check(ledger.status(5)=="dirty" and ledger.washed==0 and ledger.unpaid()==40,"guest leaves during the first wipe")
	await _tap("clean",5)
	await _tap("clean",2)
	_check(s.wipe_queue==[1,4,6,5,2],"a guest can finish during cleanup")
	_check(warnings.get("queue","").contains("1 › 4 › 6 › 5 › 2"),"full visible order")
	await _snap("queue-all"+id)
	# Cross the save boundary with a real down/up pair, cancelling table 2.
	var hit:=_find("clean",2)
	if not _check(not hit.is_empty(),"queued seat stays interactive"):return
	_pointer(hit.p,true)
	for tick in range(_budget(2)):
		if ledger.washed==1:break
		await _frame()
	await _frame(2)
	_pointer(hit.p,false)
	_check(s.return_table==3 and s.return_tray.dish=="peach" and s.wipe_queue==[1,4,6,5],"release on the same tray survives a completed wipe")
	_check(ledger.status(3)=="free" and ledger.unpaid()==32,"one cleared seat releases exactly eight reserved coins")
	for tick in range(_budget(.25)):
		if s.wipe>=.18:break
		await _frame()
	await _snap("queue-return"+id)
	game._command("pause")
	var elapsed:=s.wipe
	await _frame(7)
	_check(s.book=="pause" and s.wipe==elapsed,"pause preserves the used tray")
	game._command("back")
	_press(KEY_5)
	_press(KEY_6)
	_check(s.wipe_queue==[1,4],"cancel on the return trip")
	for tick in range(_budget(6)):
		if ledger.washed==2:break
		await _frame()
	_check(ledger.status(1)=="free" and ledger.status(4)=="dirty","first in first out")
	_check(ledger.unpaid()==32 and ledger.total_fees==charges,"already charged table gives no refund")
	await _wait_for_cleaning()
	_check(ledger.washed==3 and ledger.total_washed==washed+3 and ledger.dirty()==3,"three clean and three untouched")
	_check(ledger.status(4)=="free" and ledger.unpaid()==24,"correct cleaning reserve")
	_check(s.shift.sequence==seq+3 and s.shift.coins==funds,"one write per table, no duplicate charge")
	await _tap("back")
	_check(s.return_tray.is_empty() and not s.wipe_busy and s.return_table==0,"leave as soon as the last wipe finishes")
	ledger.dusk(s.shift.served)
	game._command("room")
	await _frame(3)
	await _tap("clean",6)
	_press(KEY_5)
	_press(KEY_2)
	s.quiet=true
	await _frame(6)
	_check(not s.wipe_busy and ledger.washed==6 and ledger.unpaid()==0,"reduced motion finishes each selected table at closing")
	_check(s.shift.sequence==seq+6 and ledger.total_fees==charges and s.shift.coins==funds,"no extra fee or skipped action at closing")
	await _tap("back")

func _run() -> void:
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
	if args.has("queue"):
		game.room.label_probe=_check_notice
		for language in [0,1]:
			await _queue(language)
			if stopped:return
		print("MEOW_QUEUE_OK ",mode," ",passed," checks, ",grabbed.size()," pictures")
		get_tree().quit(int(stopped))
		return
	if args.has("notices"):
		game.room.label_probe=_check_notice
		game.feedback.label_probe=_check_notice
		for language in [0,1]:
			await _notices(language)
			if stopped:return
		print("MEOW_NOTICES_OK ",mode," ",passed," checks, ",grabbed.size()," pictures")
		get_tree().quit(int(stopped))
		return
	if args.has("capacity"):
		for day: int in [1,2,4,6]:
			await _capacity(day)
			if stopped:return
		print("MEOW_CAPACITY_OK ",mode," ",passed," checks, ",grabbed.size()," pictures")
		get_tree().quit(int(stopped))
		return
	game.set_process(false)
	out_dir=out_dir.path_join("service")
	DirAccess.make_dir_recursive_absolute(out_dir)
	for id: String in s.menu.data.dishes:
		await _one(id)
		if stopped:return
	_check(served_items==s.menu.data.dishes.size(),"every dish")
	if captures:
		var f:=FileAccess.open(out_dir.path_join("contacts.json"),FileAccess.WRITE)
		f.store_string(JSON.stringify(zones))
		f.close()
	print("MEOW_SERVICE_OK ",mode," ",served_items," dishes, ",passed," checks, ",inspected," sampled pixels, ",crops," crops")
	get_tree().quit(int(stopped))
