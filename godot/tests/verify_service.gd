extends "res://tests/verify_play.gd"
## Render the same game objects at deterministic points during service.
## These are isolated visual fixtures. Real deliveries run in verify_play.
var served_items:=0
var inspected:=0
var crops:=0
var zones:Dictionary={}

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
	for x in range(-35,36):
		var row:=frame.get_pixel(centre.x+roundi(x*size_px),centre.y+roundi(11*size_px))
		if row.r>row.g and row.g>row.b and row.r>.67:visible+=1
		inspected+=1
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

func _run() -> void:
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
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
