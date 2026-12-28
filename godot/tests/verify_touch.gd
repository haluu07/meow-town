extends "res://tests/verify_hands.gd"
## Exercise actual screen events, including misses. Do not derive the touch
## coordinates from the registered rectangles for these checks.
var cases:=0
var checked_jobs:={}
var clipped: Array[String]=[]

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>840000:_check(false,"direct input watchdog")

func _other(p: Vector2,down: bool,index: int,cancel:=false) -> void:
	var e:=InputEventScreenTouch.new()
	e.index=index
	e.pressed=down
	e.canceled=cancel
	e.position=p*s.zoom
	game._input(e)

func _cancel(p: Vector2) -> void:
	if touch:_other(p,false,0,true)
	else:
		var e:=InputEventMouseButton.new()
		e.button_index=MOUSE_BUTTON_LEFT
		e.pressed=false
		e.canceled=true
		e.position=p*s.zoom
		game._input(e)

func _stroke_screen(p: Vector2,d: Vector2,cancel:=false) -> void:
	_pointer(p,true)
	_drag(p+d*.41)
	_drag(p+d)
	if cancel:_cancel(p+d)
	else:_pointer(p+d,false)
	await _frame(2)

func _mouse_button(p: Vector2,down: bool) -> void:
	var event:=InputEventMouseButton.new()
	event.button_index=MOUSE_BUTTON_LEFT
	event.pressed=down
	event.position=p*s.zoom
	game._input(event)

func _hybrid() -> void:
	var w:=await _prepare("peach","ice")
	var b:=game.bench
	var spoon:=b.scene*b.pose.tip
	var footer:=Vector2(b.w*.5,lerpf(b.cut,b.h,.68))
	var seq:=s.shift.sequence
	_other(spoon,true,0)
	_other(spoon,false,0)
	_mouse_button(spoon+Vector2(1,0),true)
	_mouse_button(spoon+Vector2(1,0),false)
	if not _check(w.count==1 and s.shift.sequence==seq+1,"compatibility mouse click cannot add a second scoop"):return
	await _settle()
	_other(footer,true,0)
	_other(footer,false,0)
	_mouse_button(spoon,true)
	if not _check(s.pointer_owner==-1 and s.input_action=="scoop","a mouse can pick up the spoon immediately after touching the footer"):return
	_other(footer,true,1)
	_other(footer,false,1)
	_mouse_button(spoon,false)
	_check(w.count==2 and s.shift.sequence==seq+2 and s.pointer_owner==-99,"a second finger cannot strand the real mouse release")
	await _settle()

func _measure() -> void:
	var w:=await _prepare("peach","ice")
	var board:=game.bench
	var glass:=board.scene*Vector2(-30,142)
	var spoon:=board.scene*board.pose.tip
	var tray:=board.scene*(board.pose.hopper-Vector2(0,31))
	var start:=s.shift.sequence
	var stock:=s.shift.stock.remaining.duplicate()
	_check(s.hit(glass).get("key")=="dose" and s.hit(spoon).get("key")=="scoop","ice glass and spoon distinct")
	# The old button row is an inert readout, even if a swipe leaves it
	# and passes through an active measuring jug.
	for column: float in [.12,.34,.5,.72,.9]:
		var footer:=Vector2(board.w*column,lerpf(board.cut,board.h,.68))
		_check(s.hit(footer).is_empty(),"readout has no buttons")
		_pointer(footer,true)
		_drag(glass)
		_pointer(glass,false)
	_check(w.count==0 and s.shift.sequence==start and s.pointer_owner==-99,"starting below the worktop is inert")
	for d: Vector2 in [Vector2.ZERO,Vector2(0,-18),Vector2(56,-33),Vector2(0,60)]:
		await _stroke_screen(glass,d)
	await _stroke_screen(spoon,glass-spoon,true)
	_check(s.shift.sequence==start and w.count==0,"cancel before pickup, empty or sideways gesture harmless")
	await _stroke_screen(tray,glass-tray)
	_check(w.count==1 and s.shift.sequence==start+1,"drag ice into measure exactly once")
	await _settle()
	await _snap("portion")
	var n:=s.shift.sequence
	await _stroke_screen(glass,Vector2(0,-72),true)
	await _stroke_screen(glass,Vector2(61,-57))
	await _stroke_screen(glass,Vector2(2,-5))
	_pointer(glass,true)
	_drag(glass-Vector2(0,63))
	await _frame(3)
	await _snap("lift")
	_drag(glass)
	_pointer(glass,false)
	await _frame(2)
	_check(w.count==1 and s.shift.sequence==n and s.current.work==w,"cancel, diagonal and returned drag cannot commit")
	_pointer(glass,true)
	_drag(glass+Vector2(0,52))
	_key_once(KEY_C)
	if touch:
		_other(spoon,true,1)
		_other(spoon,false,1)
		_check(s.pointer_owner==0,"first finger still owns the jug")
	_check(s.shift.sequence==n,"second input cannot change measure")
	_pointer(glass+Vector2(0,52),false)
	await _settle()
	_check(w.count==0 and s.shift.sequence==n+1,"only original finger removes")
	await _stroke_screen(spoon,Vector2.ZERO)
	_check(w.count==1,"tap spoon gives one portion")
	await _stroke_screen(glass,Vector2(0,-68))
	_check(s.motion.closing and s.current.work.index==w.index+1,"one deliberate lift commits")
	await _stroke_screen(glass,Vector2(0,-68))
	await _settle()
	_check(s.current.work.index==w.index+1 and s.shift.stock.remaining==stock and s.current.portion_misses==0,"no double spend or skipped cap")

func _carry_ingredient() -> void:
	var b:=game.bench
	for pair: Array in [["peach","ice"],["peach","fruit"],["boba","milk"],["berry","garnish"],["boba","pearls"]]:
		var w:=await _prepare(pair[0],pair[1])
		if stopped:return
		var start:=s.shift.sequence
		var stock:=s.shift.stock.remaining.duplicate()
		var tray:=b.scene*(b.pose.hopper-Vector2(0,40))
		if w.job=="milk":tray=b.scene*b.pose.tip.lerp(b.pose.right,.5)
		var end:=b.scene*b.pose.rim
		if w.arranging:end=b.scene*Vector2(-68,125)
		var rest:=b.pose.tip
		_check(s.hit(tray).get("key")=="scoop" and s.drop_target.has_point(end),"visible source and destination "+w.job)
		for drop: bool in [false,true]:
			_pointer(tray,true)
			_drag(tray.lerp(end,.45))
			await _frame(2)
			_drag(end)
			await _frame(2)
			_check(s.carrying_tool and s.shift.sequence==start and w.count==0,"nothing spent while dragging "+w.job)
			var reach:=s.pickup_u
			if not s.quiet:
				_check(reach>0 and b.pose.tip.distance_to(rest)>17 and b.pose.flow==0,"tool follows hand before pouring "+w.job)
				if w.arranging:_check(b.pose.in_tongs() and b.pose.load_count==0,"berry still in the tongs")
				elif w.job=="milk":_check(b.pose.received==0 and b.pose.filled==0,"milk stays in the carton")
				else:_check(b.pose.landed(2,false)==0 and b.pose.load_count==0,"nothing in the glass")
			if not drop:
				await _snap("pickup-"+w.job)
				_drag(tray)
				_pointer(tray,false)
				await _frame(3)
				_check(s.shift.sequence==start and not s.motion.task and w.count==0 and not s.carrying_tool,"return to tray cancels "+w.job)
			else:
				_pointer(end,false)
				if not s.quiet:_check(is_equal_approx(s.motion.u,reach),"continue the same scoop, no jump "+w.job)
				_check(w.count==1 and s.shift.sequence==start+1 and s.shift.stock.remaining==stock,"one drop one portion "+w.job)
				await _settle()
				if stopped:return

func _controlled_pour() -> void:
	var b:=game.bench
	for pair: Array in [["peach","water"],["peach","tea"],["peach","serve"],["heart-latte","jug"],["heart-latte","milk"],["heart-latte","extract"]]:
		var w:=await _prepare(pair[0],pair[1])
		if stopped:return
		var initial:=s.shift.sequence
		var stock:=s.shift.stock.remaining.duplicate()
		var prop:=b.pose
		var start:=b.scene*prop.tip.lerp(prop.right,.4)
		if w.job=="extract":start=b.scene*(prop.machine*Vector2(-49,-97))
		if not _check(s.hit(start).get("key")=="hold","hold actual grip "+w.job):return
		_pointer(start,true)
		_drag(start+Vector2(44,11))
		await _frame(2)
		if not _check(s.held and s.motion.pour_rate==1,"ignore hand tremor "+w.job):return
		_drag(start+Vector2(2,74))
		for i in range(_budget(.9)):
			if s.motion.hold_age>.59:break
			await _frame()
		var rate:=1.0 if w.job=="extract" else RecipeStep.SLOWEST
		if not _check(is_equal_approx(s.motion.pour_rate,rate),"only slow hand pours "+w.job):return
		if w.can_feather():
			_check(is_equal_approx(b.pose.flow,rate) and b.pose.tip.y<b.pose.target.y,"slim connected jet "+w.job)
			_check(is_equal_approx(b.pose.wrist_drop,0.0 if s.quiet else 1.0),"wrist respects reduced motion "+w.job)
			await _snap("slow-"+w.job)
		var start_ms:=w.ms
		var age:=s.motion.hold_age
		await _frame(3)
		_check(absf(w.ms-start_ms-(s.motion.hold_age-age)*1000*rate)<.01,"match volume to hand movement "+w.job)
		_drag(start)
		for i in range(_budget(.36)):
			if s.motion.pour_rate==1:break
			await _frame()
		if not _check(s.held and s.motion.pour_rate==1 and s.shift.sequence==initial,"restore without committing "+w.job):return
		_drag(start+Vector2(0,77))
		for i in range(_budget(21)):
			if w.ms>=w.low+60:break
			await _frame()
		if not _check(w.band()=="good" and s.held and s.current.work==w,"wait for player's release "+w.job):return
		_pointer(start+Vector2(0,77),false)
		await _settle()
		_check(s.shift.sequence==initial+1 and not s.held and s.motion.pour_rate==1 and s.shift.stock.remaining==stock,"one gesture and a clean handoff "+w.job)

func _pour_dry() -> void:
	var b:=game.bench
	for pair: Array in [["peach","leaves"],["peach","tea_filter"],["heart-latte","beans"],["heart-latte","filter"]]:
		var w:=await _prepare(pair[0],pair[1])
		if stopped:return
		var start:=s.shift.sequence
		var stock:=s.shift.stock.remaining.duplicate()
		var from:=b.scene*b.pose.tip.lerp(b.pose.right,.23)
		var dest:=b.scene*(Vector2(150,174) if w.job=="tea_filter" else b.pose.rim)
		var home:=b.pose.tip
		if not _check(s.hit(from).get("key")=="place" and s.drop_target.has_point(dest),"drag from visible tool to "+w.job):return
		for outcome: String in ["back","outside","cancel","drop"]:
			_pointer(from,true)
			_drag(from.lerp(dest,.48))
			await _frame()
			_drag(dest)
			await _frame(2)
			var progress:=s.pickup_u
			_check(s.carrying_tool and s.shift.sequence==start and s.current.work==w,"wait for release "+w.job)
			if not s.quiet:
				_check(b.pose.tip.distance_to(home)>15 and b.pose.u>0,"move tool above receiver "+w.job)
				_check(b.pose.u<({"beans":.34,"filter":.34,"leaves":.39,"tea_filter":.63}[w.job]),"no transfer in preview "+w.job)
			if outcome=="drop":
				await _snap("lifted-"+w.job)
				_pointer(dest,false)
				if not s.quiet:_check(is_equal_approx(s.motion.u,progress),"place continues from preview "+w.job)
				await _settle()
				_check(s.current.work.index==w.index+1 and s.shift.sequence==start+1 and s.shift.stock.remaining==stock,"exactly one placement "+w.job)
			else:
				if outcome=="cancel":_cancel(dest)
				else:
					var end:=from if outcome=="back" else Vector2(4,b.h-13)
					_drag(end)
					_pointer(end,false)
				await _frame(2)
				_check(s.shift.sequence==start and s.current.work==w and not s.motion.task and not s.carrying_tool,"abort "+w.job+" "+outcome)

func _place_tools() -> void:
	# Use the visible object, not the center of the registered hit box.
	var b:=game.bench
	for pair: Array in [
		["peach","cap"],["peach","open"],["mango-ice","lid"],["mango-ice","unlid"],
		["heart-latte","mount"],["croissant","oven_in"],["heart-latte","knock"],
		["heart-latte","wipe_wand"],["croissant","crack"],["berry","egg"]
	]:
		var w:=await _prepare(pair[0],pair[1])
		if stopped:return
		var p:=b.pose
		var start:=s.shift.sequence
		var stock:=s.shift.stock.remaining.duplicate()
		var src:=p.stage*p.lid
		var dst:=p.rim
		if w.job in ["open","unlid"]:dst=src-Vector2(0,98)
		if w.job in ["mount","knock"]:src=p.basket*Vector2(102,0)
		if w.job=="knock":dst=Vector2(97,137)
		if w.job in ["oven_in","wipe_wand","egg","crack"]:src=p.tip
		if w.job=="wipe_wand":dst=p.machine*PrepPose.WAND
		var from:=b.scene*src
		var to:=b.scene*dst
		if not _check(s.hit(from).get("key")=="place" and s.drop_target.has_point(to),"reachable tool and receiver "+w.job):return
		for outcome: String in ["back","outside","cancel","drop"]:
			_pointer(from,true)
			_drag(from.lerp(to,.48))
			await _frame(2)
			_drag(to)
			await _frame(2)
			var progress:=s.pickup_u
			_check(s.carrying_tool and s.shift.sequence==start and s.current.work==w,"wait for hand-off "+w.job)
			if not s.quiet:
				var moved:=p.stage*p.lid
				if w.job in ["mount","knock"]:moved=p.basket*Vector2(102,0)
				if w.job in ["oven_in","wipe_wand","egg","crack"]:moved=p.tip
				_check(moved.distance_to(src)>20 and progress>0 and progress<.65,"tool moves without locking "+w.job)
				if w.job=="knock":_check(p.u<.54 and absf(p.basket.origin.x-97)<7,"grounds stay in basket over knock box")
				if w.job=="wipe_wand":_check(p.flow==0 and p.u<=.27 and moved.distance_to(dst)<39,"towel reaches the closed wand")
				if w.job in ["egg","crack"]:_check(p.u<.22 and moved.y<dst.y-19,"egg intact above bowl")
			if touch:
				_other(to,true,1)
				_other(to,false,1)
				_check(s.pointer_owner==0 and s.shift.sequence==start,"second finger cannot drop "+w.job)
			if outcome=="drop":
				await _snap("drag-"+w.job)
				_pointer(to,false)
				if not s.quiet:_check(is_equal_approx(s.motion.u,progress),"no replay of pickup "+w.job)
				await _settle()
				_check(s.current.work.index==w.index+1 and s.shift.sequence==start+1 and stock==s.shift.stock.remaining,"single hand-off "+w.job)
			else:
				if outcome=="cancel":_cancel(to)
				else:
					var end:=from if outcome=="back" else Vector2(4,b.h-12)
					_drag(end)
					_pointer(end,false)
				await _frame(3)
				_check(s.shift.sequence==start and s.current.work==w and not s.motion.task and not s.carrying_tool,"abort "+w.job+" "+outcome)

func _ice_baths() -> void:
	var b:=game.bench
	for pair: Array in [["peach","cool","tea"],["pandan-coffee","chillshot","milk"]]:
		var w:=await _prepare(pair[0],pair[1])
		if stopped:return
		var start:=s.shift.sequence
		var stock:=s.shift.stock.remaining.duplicate()
		var pot:=w.job=="cool"
		var tub:=PrepPose.POT_BATH if pot else PrepPose.SHOT_BATH
		var home:=b.pose.now if pot else b.pose.tip-Vector2(0,25)
		var source:=b.scene*home
		var dest:=b.scene*tub
		if not _check(s.hit(source).get("key")=="heat" and s.drop_target.has_point(dest),"drag the vessel to the ice bath "+w.job):return
		for outcome: String in ["back","outside","cancel","drop"]:
			_pointer(source,true)
			_drag(source.lerp(dest,.5))
			await _frame(2)
			_drag(dest)
			await _frame(2)
			var carried:=b.pose.now if pot else b.pose.tip
			_check(s.carrying_tool and not w.heating and w.ms==0 and s.shift.sequence==start,"no cooling before contact "+w.job)
			if not s.quiet:
				_check(absf(carried.x-tub.x)<1 and carried.y<tub.y-40 and b.pose.bath_depth==0,"clear the rim before lowering "+w.job)
			if touch:
				_other(dest,true,1)
				_other(dest,false,1)
				_check(s.pointer_owner==0 and not w.heating,"second touch cannot immerse "+w.job)
			if outcome=="drop":
				await _snap("lower-"+w.job)
				_pointer(dest,false)
				_check(w.heating and w.ms==0 and s.shift.sequence==start+1,"full cooling timer begins on drop "+w.job)
				await _frame(2)
				var first:=b.pose.now if pot else b.pose.tip
				if not s.quiet:_check(first.distance_to(carried)<17,"release continues from above the ice "+w.job)
				var restored:=RecipeStep.new(w.step,w.index,w.expert,s.menu,false)
				_check(restored.unpack(w.pack()) and restored.pack()==w.pack(),"reload the cooling vessel "+w.job)
			else:
				if outcome=="cancel":_cancel(dest)
				else:
					var end:=source if outcome=="back" else Vector2(5,b.h-14)
					_drag(end)
					_pointer(end,false)
				await _frame(2)
				_check(not w.heating and w.ms==0 and s.shift.sequence==start and not s.carrying_tool,"canceled bath "+w.job)
		await _frame(_budget(w.target*.0004))
		var grip:=b.scene*(b.pose.now if pot else b.pose.tip-Vector2(0,25))
		_check(w.running() and b.pose.bath_depth>.99 and s.hit(grip).get("key")=="heat","immersed "+w.job)
		var up:=grip-Vector2(0,75)
		_pointer(grip,true)
		_drag(up)
		await _frame(_budget(w.target*.001))
		_pointer(up,false)
		await _frame(3)
		if not _check(w.ms==w.target and w.heating and s.current.work==w and s.shift.sequence==start+1,"lifting too early cannot queue a removal "+w.job):return
		grip=b.scene*(b.pose.now if pot else b.pose.tip-Vector2(0,25))
		up=grip-Vector2(0,75)
		await _stroke_screen(grip,Vector2(63,6))
		await _stroke_screen(grip,up-grip,true)
		_check(w.heating and s.current.work==w and s.shift.sequence==start+1,"sideways or canceled lift harmless "+w.job)
		_pointer(grip,true)
		_drag(up)
		await _frame(2)
		_check(s.carrying_tool and w.heating and (s.quiet or b.pose.bath_depth<.65),"lift remains reversible "+w.job)
		_drag(grip)
		_pointer(grip,false)
		await _frame(2)
		_check(w.heating and b.pose.bath_depth>.99 and s.current.work==w,"return to the bath "+w.job)
		_pointer(grip,true)
		_drag(up)
		await _frame(2)
		await _snap("raise-"+w.job)
		var last:=b.pose.bath_depth
		_pointer(up,false)
		await _frame(2)
		if not s.quiet:_check(b.pose.bath_depth<=last,"lift cannot dip back after release "+w.job)
		await _settle()
		_check(s.current.work.job==pair[2] and s.shift.sequence==start+2 and s.shift.stock.remaining==stock,"no ice charged or step skipped "+w.job)
		# A resting finger may cross the bell without emitting any drag at all.
		w=await _prepare(pair[0],pair[1])
		await _tap("heat")
		await _frame(_budget(w.target*.00044))
		grip=b.scene*(b.pose.now if pot else b.pose.tip-Vector2(0,25))
		var early:=s.shift.sequence
		_pointer(grip,true)
		_check(s.input_action=="heat" and w.running(),"finger on the cooling handle before the bell")
		await _frame(_budget(w.target*.00066))
		_pointer(grip,false)
		await _frame(3)
		if not _check(s.current.work==w and w.heating and w.ms==w.target and s.shift.sequence==early,"stationary grip before bell cannot lift "+w.job):return
		await _tap("heat")
		await _settle()
		_check(s.current.work.job==pair[2] and s.shift.sequence==early+1,"fresh tap after bell lifts once "+w.job)

func _hand_sweeps() -> void:
	var bench:=game.bench
	for pair: Array in [["berry","flour"],["heart-latte","wipe_rim"]]:
		for side: int in [-1,1]:
			var w:=await _prepare(pair[0],pair[1])
			var seq:=s.shift.sequence
			var stock:=s.shift.stock.remaining.duplicate()
			var base:=bench.pose.tip
			var start:=bench.scene*base
			var end:=start+Vector2(side*57,0)
			if not _check(s.hit(start).get("key")==w.method,"reach cloth or sieve "+w.job):return
			await _stroke_screen(start,Vector2(4,-50))
			if not _check(s.shift.sequence==seq,"a vertical slip is not a sideways sweep "+w.job):return
			for outcome: String in ["return","cancel","commit"]:
				_pointer(start,true)
				_drag(start.lerp(end,.44))
				_drag(end)
				await _frame(3)
				_check(s.shift.sequence==seq and w.count==0,"no advance during sweep "+w.job)
				if not s.quiet:
					_check(side*(bench.pose.tip.x-base.x)>8,"correct hand direction "+w.job)
					if w.job=="flour":_check(bench.pose.sieved==0 and bench.pose.sieve_left==1,"no flour before release")
				if outcome=="commit":
					await _snap("sweep-"+w.job+str(side))
					_pointer(end,false)
					await _frame(2)
					_check(s.shift.sequence==seq+1,"exactly one action per release "+w.job)
					if not s.quiet:_check(side*(bench.pose.tip.x-base.x)>1,"hand keeps direction after release "+w.job)
					await _settle()
				else:
					if outcome=="return":
						_drag(start)
						_pointer(start,false)
					else:_cancel(end)
					await _frame(2)
					_check(s.shift.sequence==seq and bench.pose.tip.is_equal_approx(base),"returned or canceled sweep "+w.job)
				_check(stock==s.shift.stock.remaining,"one stock reservation "+w.job)
			if w.job=="flour":
				_check(w.count==1 and is_equal_approx(bench.pose.sieved,1.0/w.goal),"one batch landed")
				_pointer(start,true)
				_pointer(start,false)
				_check(s.shift.sequence==seq+2,"tap still sifts one batch")
			else:_check(s.current.work.job=="mount","mount follows a clean rim")

func _fold_eggs() -> void:
	var bench:=game.bench
	var w:=await _prepare("choux","egg_paste")
	var seq:=s.shift.sequence
	var stock:=s.shift.stock.remaining.duplicate()
	for n in range(3):
		var start:=bench.scene*(bench.pose.tool*Vector2(6,12))
		var dest:=bench.scene*bench.pose.target
		if not _check(s.hit(start).get("key")=="scoop" and s.drop_target.has_point(dest),"egg bowl and pastry dough reachable"):return
		for end: String in ["outside","cancel","return","accept"]:
			_pointer(start,true)
			_drag(start.lerp(dest,.6))
			_drag(dest)
			await _frame(3)
			_check(s.carrying_tool and w.count==n and s.shift.sequence==seq+n,"wait for an explicit egg portion")
			_check(is_equal_approx(bench.pose.poured,n/3.0) and bench.pose.flow==0,"beaten egg stays in the lifted bowl")
			if end=="accept":
				await _snap("egg-batch-"+str(n))
				_pointer(dest,false)
				_check(s.shift.sequence==seq+n+1,"one portion only")
				await _settle()
			elif end=="cancel":_cancel(dest)
			else:
				var point:=start if end=="return" else Vector2(15,bench.h-17)
				_drag(point)
				_pointer(point,false)
			await _frame(2)
			_check(not s.carrying_tool and s.shift.stock.remaining==stock,"put down bowl without a second charge")
			if end!="accept":_check(w.count==n and s.shift.sequence==seq+n,"egg not added twice")
	_check(s.current.work.job=="mix" and s.shift.sequence==seq+3,"three batches, then mix")

func _sieve() -> void:
	var w:=await _prepare("matcha","strain")
	var b:=game.bench
	var p:=b.scene*b.pose.tip
	var start:=s.shift.sequence
	for pt: Vector2 in [p,Vector2(b.w*.5,b.h-30),Vector2(b.w*.5,b.top+30)]:
		await _stroke_screen(pt,Vector2(2,-4))
	await _stroke_screen(Vector2(b.w*.5,b.h-34),Vector2(76,1))
	_check(s.shift.sequence==start and w.count==0 and b.pose.sieved==0,"taps and the old button strip never sift")
	await _stroke_screen(p,Vector2(69,0))
	await _settle()
	await _stroke_screen(p,Vector2(67,1))
	_check(w.count==1 and s.current.work==w,"same direction cannot count twice")
	_pointer(p,true)
	_drag(p-Vector2(70,2))
	_drag(p+Vector2(69,0))
	await _settle()
	_drag(p-Vector2(70,2))
	_pointer(p,false)
	await _frame(4)
	_check(s.current.work.job=="warm" and not s.held and s.current.work.ms==0,"drag through step change never pours")
	var kettle:=b.scene*b.pose.tip.lerp(b.pose.right,.5)
	_pointer(kettle,true)
	await _frame(_budget(.36))
	_check(s.held,"hold follows kettle")
	_cancel(kettle)
	var level:=s.current.work.ms
	await _frame(_budget(.45))
	_check(not s.held and level>0 and s.current.work.ms==level and s.current.work.job=="warm","canceled pour stops at its current volume")
	await _work(s.current.work)
	_check(s.current.work.job=="whisk","resume the same pour")

func _draw_art() -> void:
	var w:=await _prepare("heart-latte","art")
	var c:=s.pen_center
	var r:=s.pen_radius
	var handle:=c+Vector2(1.48,-.38)*r
	_check(s.hit(handle).get("key")=="handle","visible ear of the cup")
	await _stroke_screen(c,handle-c)
	_check(w.strokes.size()==1 and s.current.work==w,"drawing across the handle cannot confirm")
	await _stroke_screen(handle,Vector2(0,-55),true)
	await _stroke_screen(c-Vector2(0,r*.24),Vector2(0,r*.5),true)
	_check(w.strokes.size()==1,"canceled line and canceled lift")
	await _stroke_screen(handle,Vector2(0,68))
	_check(w.strokes.is_empty() and w.grade==0,"pull handle down to undo")
	await _stroke_screen(c,Vector2(0,r*.5))
	await _stroke_screen(c+Vector2(.32*r,0),Vector2(-.32*r,0))
	_check(w.strokes.size()==2,"two separate strokes")
	_pointer(handle,true)
	_drag(handle-Vector2(0,70))
	_drag(handle)
	await _frame(_budget(1.4))
	_check(game.bench._hint().contains("huỷ"),"returning a handle drag shows cancel even after a long hold")
	_pointer(handle,false)
	await _frame(2)
	_check(w.strokes.size()==2,"a canceled lift cannot erase the art")
	_pointer(handle,true)
	await _frame(_budget(1.4))
	await _snap("clear")
	_pointer(handle,false)
	await _frame(2)
	_check(w.strokes.is_empty() and w.grade==0,"hold handle to clear")
	await _work(w)
	_check(s.current.phase=="carry","finish art from handle")

func _shake() -> void:
	var w:=await _prepare("peach","shake")
	var b:=game.bench
	var home:=b.scene*Vector2(-30,113)
	var pad: Rect2=_find("swipe").row.area
	for i in range(5):
		var p:=home+Vector2(76 if i%2 else -76,-44)*b.scene.x.length()
		await _stroke_screen(p,Vector2(-72 if i%2 else 72,1))
		if i<4:
			await _frame(_budget(.19))
			_check(s.hit(home).get("area")==pad,"same contact while the shaker moves")
		_check(w.count==i+1,"shaker catches both sides")
	await _settle()
	_check(s.current.work.job=="open","five real swings followed by unsealing")

func _shake_path() -> void:
	var w:=await _prepare("peach","shake")
	var b:=game.bench
	var home:=b.pose.now
	var start:=b.scene*b.pose.rim.lerp(home,.51)
	var seq:=s.shift.sequence
	for axis: Vector2 in [Vector2.UP,Vector2.RIGHT,Vector2.LEFT]:
		_pointer(start,true)
		_drag(start+axis*18)
		await _frame(2)
		var offset:=b.pose.now-home
		if s.quiet:_check(offset.length()<.1,"quiet shaker stays still")
		elif not _check(offset.dot(axis)>4 and absf(offset.dot(axis.orthogonal()))<4,"shaker follows a short drag "+str(axis)):return
		_cancel(start+axis*18)
		await _frame(2)
		_check(w.count==0 and s.shift.sequence==seq and b.pose.now.is_equal_approx(home),"partial shake returns to rest")
	var stock:=s.shift.stock.remaining.duplicate()
	var previous:=home
	# A new flick every two frames. At 12 FPS the first swing peaks
	# while the other inputs are still arriving. Watch the entire sequence.
	var axes: Array[Vector2]=[Vector2.UP,Vector2.DOWN,Vector2.LEFT,Vector2.RIGHT,Vector2.UP]
	var input_frames:=axes.size()*2
	var seen:={}
	var level:=b.contents.level
	for frame in range(input_frames+_budget(5.8)):
		if frame<input_frames and frame%2==0:
			var axis:=axes[frame>>1]
			_pointer(start,true)
			_drag(start+axis*17)
			_drag(start+axis*59)
			_pointer(start+axis*59,false)
		await _frame()
		if s.quiet:
			if frame+1>=input_frames:break
			continue
		var pose:=b.pose
		var at:=pose.now
		_check(at.distance_to(previous)<32,"no jump between shaker movements "+str([pose.count,previous,at]))
		previous=at
		if pose.w!=w or pose.action!="stroke":
			if frame+1>=input_frames:break
			continue
		var n:=pose.count
		var delta:=at-Vector2(-21,146)
		_check(at.y<=home.y+.1,"base stays above the counter")
		_check(is_equal_approx(level,b.contents.level),"no change in volume while sealed")
		_check(pose.right.distance_to(pose.stage*(pose.lid+Vector2(0,-20)))<18,"hold the cap during every shake")
		if n in [1,2,5]:
			_check(absf(delta.x)<14,"upright stroke stays upright")
			if (delta.y>27 if n==2 else delta.y< -39):
				seen[n]=true
				await _snap("shake-y-"+str(n))
		elif absf(delta.x)>55:
			_check((delta.x<0)==(n==3),"sideways stroke keeps its direction")
			seen[n]=true
			await _snap("shake-x-"+str(n))
	if not _check(w.count==5 and s.shift.sequence==seq+5,"one shake per stroke "+str([w.count,s.shift.sequence-seq])):return
	if not s.quiet and not _check(seen.keys()==[1,2,3,4,5],"motion keeps each queued axis through the final shake "+str(seen)):return
	await _settle()
	_check(s.current.work.job=="open" and s.shift.stock.remaining==stock,"same stock, ready to open the shaker")

func _short_swipes() -> void:
	# A browser can coalesce all the motion of a quick flick into its
	# final release, especially on a 30 fps phone. A cancellation differs.
	var w:=await _prepare("matcha","strain")
	var b:=game.bench
	var p:=b.scene*b.pose.tip
	var delta:=Vector2(48,4)
	_pointer(p,true)
	_cancel(p+delta)
	_check(w.count==0,"canceled flick leaves the sieve full")
	await _stroke_screen(p,Vector2(-5,56))
	_check(w.count==0,"lifting the sieve vertically cannot sift")
	_pointer(p,true)
	_pointer(p+delta,false)
	if not _check(w.count==1 and w.direction==1,"count a flick whose last point is the release"):return
	await _settle()
	_pointer(p,true)
	_drag(p-Vector2(9,2))
	_pointer(p-delta,false)
	_check(w.count==2,"a short first sample does not swallow the release")
	await _settle()
	_pointer(p,true)
	_drag(p+delta)
	_pointer(p+delta,false)
	await _settle()
	_check(w.count==3 and s.current.work.job=="warm" and s.current.work.ms==0,"no duplicate release into kettle")

	# Measure the next sweep from the actual turn, not from the previous
	# scoring threshold. Cover a long swipe, finger jitter and a short return.
	w=await _prepare("peach","shake")
	p=b.scene*Vector2(-30,113)
	var span:=b.Touch.swipe_length(_find("swipe").row.area)
	_pointer(p,true)
	for scale_by: float in [1.04,1.64,1.83,1.74,1.88]:
		_drag(p+Vector2(span*scale_by,2))
	_check(w.count==1,"one long swipe with jitter is one shake")
	_drag(p+Vector2(span*.75,1))
	if not _check(w.count==2,"return stroke measured from finger turn"):return
	_drag(p+Vector2(span*1.99,-1))
	_pointer(p+Vector2(span*1.99,-1),false)
	_check(w.count==3,"a back and forth counts each pass once")
	await _settle()
	_pointer(p,true)
	_drag(p-Vector2(0,45))
	_drag(p+Vector2(46,-45))
	_check(w.count==4,"sideways drift does not reverse an upright shake")
	_pointer(p+Vector2(45,3),false)
	await _settle()
	_check(w.count==5 and s.current.work.job=="open","vertical shake on release completes the last beat")

func _preview_stroke() -> void:
	var b:=game.bench
	for pair: Array in [["croissant","roll",Vector2.DOWN],["matcha","strain",Vector2.RIGHT]]:
		var w:=await _prepare(pair[0],pair[1])
		var axis: Vector2=pair[2]
		var home:=b.pose.tip
		var start:=b.scene*home
		var before:=s.shift.sequence
		_pointer(start,true)
		_drag(start+axis.orthogonal()*18)
		await _frame(2)
		_check(b.pose.tip.distance_to(home)<.1,"no sideways movement of "+w.job)
		_drag(start+axis*18)
		await _frame(2)
		if not s.quiet:_check((b.pose.tip-home).dot(axis)>3,"direct partial movement "+w.job)
		_check(s.shift.sequence==before and w.count==0 and b.pose.sieved==0,"no early portion or stroke "+w.job)
		_cancel(start+axis*18)
		await _frame(2)
		_check(b.pose.tip.distance_to(home)<.1 and w.count==0,"release partial movement "+w.job)

func _cut_pastry() -> void:
	var w:=await _prepare("croissant","triangles")
	var b:=game.bench
	var first:=b.scene*b.pose.tip
	var apex:=b.scene*(b.pose.surface-Vector2(0,43))
	var other:=b.scene*(b.pose.surface+Vector2(98,38))
	_check(s.hit(apex).get("key")=="swipe" and s.hit(other).get("key")=="swipe","whole cutting line reachable before the first slice")
	await _stroke_screen(first,Vector2(0,66))
	_check(w.count==1,"slice from visible knife")
	await _stroke_screen(apex,Vector2(0,-66))
	await _settle()
	_check(w.count==2 and s.current.work.job=="fold","second cut remains reachable while the knife moves")

func _circles() -> void:
	# A partial backwards gesture after a scored circle cannot reuse the
	# arc that was forgiven on the previous turn.
	var grind:=await _prepare("heart-latte","grind")
	var center_at: Vector2=_find("swipe").row.area.get_center()
	var guide:=game.bench.Touch.orbit_radius(_find("swipe").row.area)
	_pointer(center_at+Vector2.RIGHT*guide,true)
	for i in range(1,14):
		_drag(center_at+Vector2.RIGHT.rotated(i*TAU/16)*guide)
		if i==9:
			await _frame(2)
			await _snap("grinding")
	_check(grind.count==1,"one nearly complete loop")
	for i in range(12,2,-1):_drag(center_at+Vector2.RIGHT.rotated(i*TAU/16)*guide)
	if not _check(grind.count==1,"partial reverse does not count as a second circle"):return
	for i in range(2,-1,-1):_drag(center_at+Vector2.RIGHT.rotated(i*TAU/16)*guide)
	_pointer(center_at+Vector2.RIGHT*guide,false)
	_check(grind.count==2,"deliberate reverse counted once")
	await _settle()
	for pair: Array in [["heart-latte","grind"],["caramel-coffee","stir"],["banana","beat"]]:
		var w:=await _prepare(pair[0],pair[1])
		var b:=game.bench
		var hub: Vector2=_find("swipe").row.area.get_center()
		await _snap("orbit-"+w.job)
		_pointer(hub,true)
		for i in range(25):_drag(hub+Vector2.RIGHT.rotated(i*TAU/12)*8)
		_check(w.count==0,"finger tremor is not stirring")
		var end:=hub
		for i in range(w.goal*16+1):
			end=hub+Vector2.RIGHT.rotated(-i*TAU/16)*28
			_drag(end)
		_pointer(end,false)
		await _settle()
		_check(w.count==w.goal and s.current.work.index==w.index+1,"continuous left-handed circles "+w.job)

func _reach() -> void:
	var b:=game.bench
	var baseline:=0.0
	for id: String in s.menu.data.dishes:
		var t:=CounterTicket.new(s.menu,100)
		t.substitute(id)
		t.cat=s.menu.expert(100,id)
		t.phase="make"
		t.tray=t.recipe.needs.duplicate()
		t.foot=FloorPlan.TABLE
		s.shift.current=t
		for i in range(t.jobs.size()):
			t.open_task(i)
			game.controls.reset()
			s.motion.clear()
			s.shift.sequence+=1
			s.actions.clear()
			s.dirty=true
			await _frame(2)
			if stopped:return
			var w:=t.work
			if not _check(b.work==w,"real bench refreshed "+id):return
			if not baseline:baseline=b.cut
			_check(b.cut==baseline,"stable worktop height")
			var keys: Array=[]
			for a: Dictionary in s.actions:
				if a.key in ["pause","room","notes","guide","diary","swap","second"]:continue
				keys.append(a.key)
				var r: Rect2=a.area
				if not b.board.encloses(r) or minf(r.size.x,r.size.y)*s.zoom<40 or s.hit(r.get_center()).get("key")!=a.key:
					clipped.append("%s %s %s %s"%( [id,w.job,a.key,r] ))
			var expected: Array
			match w.method:
				"draw":expected=["ink","handle"]
				"pour","press","pulse":expected=["hold"]
				"steep","oven":expected=["heat"]
				"circle","stroke":expected=["swipe"]
				"scoop":expected=["scoop","dose"] if w.portions else ["scoop"]
				_:expected=["place"]
			if not _check(keys==expected,"only utensils "+id+" "+w.job+" "+str(keys)):return
			for f: float in [.15,.50,.80]:
				_check(s.hit(Vector2(b.w*f,b.cut+28)).is_empty(),"no footer action")
			if w.method!="draw":
				var p:=b.pose
				var contact:=p.tip
				if p.prop=="scoop":contact=p.hopper-Vector2(0,38)
				elif p.prop=="tongs":contact=p.hopper-Vector2(0,20)
				elif p.job=="steam":contact=p.rim
				elif p.job=="extract":contact=p.machine*Vector2(-49,-97)
				elif p.job in ["shake","blend"]:contact=p.rim.lerp(p.now,.50)
				elif p.job in ["cap","lid","open","unlid"]:contact=p.stage*p.lid
				elif p.job=="preheat":contact=p.right
				elif p.job=="chillshot":contact=p.tip-Vector2(0,25)
				elif p.job in ["purge","wipe_wand"]:contact=p.machine*PrepPose.WAND
				elif p.job=="mount":contact=p.basket.origin
				elif p.job=="cool" or p.job=="steep":contact=p.now
				elif p.prop in ["hands",""]:contact=p.left.lerp(p.right,.5) if p.prop=="hands" else p.rim
				elif p.w.method=="circle" and p.job!="grind":contact=p.rim
				if s.hit(b.scene*contact).get("key")!=expected[0]:
					var issue:="%s %s %s needs %s"%[w.job,p.prop,contact,expected[0]]
					if not issue in clipped:clipped.append(issue)
			cases+=1
			checked_jobs[w.job]=true
	if not clipped.is_empty():print("CONTACT ISSUES ",clipped.slice(0,20))
	_check(cases==806 and clipped.is_empty(),"reachability across the entire menu")

func _run() -> void:
	out_dir=out_dir.path_join("direct")
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
	s.quiet=args.has("quiet")
	await _controlled_pour()
	if args.has("pours") or stopped:
		if not stopped:print("MEOW_POURS_OK ",mode," ",passed," checks")
		get_tree().quit(int(stopped))
		return
	await _hybrid()
	if not stopped and not s.quiet:await _measure()
	if not stopped:await _carry_ingredient()
	if not stopped:await _pour_dry()
	if not stopped:await _place_tools()
	if not stopped:await _ice_baths()
	if not stopped:await _hand_sweeps()
	if not stopped:await _fold_eggs()
	if not stopped:await _sieve()
	if not stopped:await _shake()
	if not stopped:await _shake_path()
	if not stopped:await _short_swipes()
	if not stopped:await _preview_stroke()
	if not stopped:await _cut_pastry()
	if not stopped:await _circles()
	if not stopped:await _draw_art()
	if not stopped and not quick:await _reach()
	if not stopped:print("MEOW_TOUCH_OK ",mode," ",passed," checks / ",cases," steps / ",checked_jobs.size()," actions")
	get_tree().quit(int(stopped))
