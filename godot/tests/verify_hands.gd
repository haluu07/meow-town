extends "res://tests/verify_play.gd"
## Regression scenarios for an interrupted order and for overlapping input.
## The first ticket is obtained normally and reloaded from real isolated saves.
var frames_checked := 0
var contacts := 0

func _ready() -> void:
	super._ready()
	out_dir=out_dir.path_join("hands")
	DirAccess.make_dir_recursive_absolute(out_dir)
	RenderingServer.frame_post_draw.connect(_sample_hand)

func _sample_hand() -> void:
	if stopped or not is_instance_valid(game) or not game.active or not s or not s.entered or s.book!="" or not s.preparing:return
	var p:=game.bench.pose
	if p.w==null:return
	frames_checked+=1
	if p.prop=="return":
		_check(p.backwards and p.target.y>=p.tip.y-1 or p.flow<.03,"return pour goes down")
	if p.prop in ["pour_shaker","pour_blender","shot","pour_measure"] and p.contact>.999 and (not p.tipping or p.manual_liquid):
		if p.fraction_left<.0001:return
		var r:=86.0 if p.prop=="pour_blender" else (64.0 if p.prop=="pour_measure" else 76.0)
		var h:=173.0 if p.prop=="pour_blender" else (108.0 if p.prop=="pour_measure" else 164.0)
		var shape:=PourProfile.section(p.tool,r,h)
		if p.prop=="shot":shape=PourProfile.section(p.tool*PrepPose.at(Vector2(0,-4)),38,60,PourProfile.SHOT_TAPER)
		var amount:=PourProfile.area(PourProfile.clip(shape,p.tip.y))/PourProfile.area(shape)
		_check(absf(amount-p.fraction_left)<.001,"liquid left "+p.job)
		if p.flow>.05:
			_check(p.target.y>=p.tip.y,"liquid flows down "+p.job)
			_check(absf(p.target.x-p.rim.x)<p.radius,"impact inside "+p.job)
			contacts+=1
	if p.prop=="masher" and p.kind in PrepPose.CUPS and absf(sin(p.turn))>.92:
		_check((p.stage.affine_inverse()*p.tip).y> -16.0,"muddler at fruit")
		_check(p.right.y<p.rim.y-25,"paw outside muddler")
	if p.prop=="stir" and p.kind in PrepPose.CUPS:
		_check(p.tip.y>=p.surface.y-3,"spoon in drink")

func _key_once(code: int) -> void:
	_key(code,true)
	_key(code,false)

func _settle() -> void:
	for i in range(_budget(12.0)):
		if not s.motion.task:break
		await _frame()
	await _frame(2)
	_check(not s.motion.task,"empty animation queue")

func _first_day() -> void:
	await _tap("start")
	await _tap("use")
	await _tap("ask")
	await _tap("recommend",s.current.guest.dish)
	await _tap("service")
	await _tap("assign",s.menu.expert(0))
	await _walk(s.current.recipe.zone)
	for id: String in s.current.recipe.needs:
		if s.book=="":
			await _tap("pin",id)
			for i in range(210):
				if s.book=="cabinet":break
				await _frame()
			await _frame(2)
		await _tap("take",id)
	await _walk("bench")
	await _frame(2)
	_check(s.current.phase=="make" and s.current.work.job=="leaves","ready with tea strainer")

func _interruption() -> void:
	s.sound=true
	var prev_seq:=s.shift.sequence
	_key_once(KEY_E)
	_check(s.motion.closing and s.current.work.job=="water","instant ticket plus visible previous step")
	for i in range(10):_key_once(KEY_E)
	_check(s.shift.sequence==prev_seq+1 and not s.held,"repeated clicks cannot start water during leaves")
	await _frame(4)
	_key_once(KEY_ESCAPE)
	var u:=s.motion.u
	await _frame(13)
	_check(is_equal_approx(s.motion.u,u) and s.book=="pause","pause freezes motion")
	await _tap("back")
	await _settle()
	var a:=_find("hold")
	_pointer(a.p,true)
	await _frame(12)
	_check(game.audio.running_id=="stream","water sound follows lip")
	_key_once(KEY_N)
	_check(s.current.phase=="make" and s.held,"cannot detour during hold")
	_pointer(a.p,false)
	await _frame(4)
	var before:=s.current.work.ms
	_check(s.last_event=="short" and before>100 and before<s.current.work.low,"early water keeps amount")
	_check(game.audio.running_id=="","stop water sound")
	await _settle()
	await _snap("early-water")
	await _load_game()
	_check(game.loaded and s.current.phase=="make" and s.current.work.job=="water","restore pour step")
	_check(absf(s.current.work.ms-before)<=1 and not s.held,"restore exact water amount")
	await _tap("start")
	a=_find("hold")
	_pointer(a.p,true)
	for i in range(120):
		if s.current.work.band()=="good":break
		await _frame()
	await _snap("resume-water")
	_pointer(a.p,false)
	_key_once(KEY_N)
	_check(s.motion.closing and s.current.phase=="make","delay notes until release")
	for i in range(245):
		if s.book=="monitor":break
		await _frame()
	_check(s.book=="monitor" and s.current.work.job=="steep","detour reached screen without skipped step")
	await _snap("read-between-steps")
	await _tap("close")
	await _tap("return_station")
	for i in range(245):
		if s.current.phase=="make":break
		await _frame()
	_check(s.current.phase=="make" and s.current.work.job=="steep","return to same step")

func _prepare(dish: String,job: String) -> RecipeStep:
	var n:=91
	while n<390 and s.menu.visit(n).dish!=dish:n+=1
	_check(n<390,"find "+dish)
	var t:=CounterTicket.new(s.menu,n)
	t.cat=s.menu.expert(n)
	t.phase="make"
	t.tray=t.recipe.needs.duplicate()
	t.foot=FloorPlan.TABLE
	var index:=t.jobs.find_custom(func(a:Dictionary)->bool:return a.job==job)
	_check(index>=0,"job "+job)
	t.open_task(index)
	game.controls.reset()
	s.motion.clear()
	s.shift.current=t
	s.shift.partner=null
	s.shift.sequence+=1
	s.actions.clear()
	s.ttl=0
	await _frame(3)
	return t.work

func _measuring() -> void:
	var w:=await _prepare("boba","milk")
	_check(w.portions and w.step.unit==10,"separate graduated measure")
	for i in range(w.goal+1):_key_once(KEY_E)
	var extra:=mini(w.capacity(),w.goal+1)
	_check(w.count==extra,"rapid additions stay bounded")
	await _settle()
	var n:=w.count
	await _lift_cup(false)
	_check(w.count==n-1,"one subtraction")
	# Sample the middle of the pour, even on the 12 fps gameplay runner.
	for tick in range(_budget(.64)):
		if s.motion.u>=.46 or not s.motion.task:break
		await _frame()
	_check(game.bench.pose.backwards and game.bench.pose.prop=="return","visible subtraction")
	await _snap("return-milk")
	await _settle()
	if w.count<w.goal:_key_once(KEY_E)
	_key_once(KEY_C)
	for i in range(6):_key_once(KEY_C)
	_check(s.motion.closing and s.current.work.index==w.index+1,"rapid confirmations commit once")
	await _frame(7)
	await _snap("confirm-milk")
	await _settle()
	_check(s.current.work.index==w.index+1 and s.current.portion_misses==0,"no delayed extra actions")
	w=await _prepare("peach","ice")
	await _lift_cup(false)
	_check(w.count==0,"pull down at zero")
	for i in range(w.capacity()+5):_key_once(KEY_E)
	_check(w.count==w.capacity() and s.last_event=="full","capacity protects against held key")
	for i in range(w.capacity()-w.goal):_key_once(KEY_MINUS)
	_key_once(KEY_C)
	await _settle()
	_check(s.current.work.job=="cap" and s.current.portion_misses==0,"add correct confirm queue")

func _scoop_back() -> void:
	for example: Array in [["peach","ice"],["boba","pearls"],["berry","garnish"],["caramel-coffee","cream"]]:
		var w:=await _prepare(example[0],example[1])
		if not _check(w.portions,"manual adjustment "+w.job):return
		var opening:=s.shift.stock.remaining.duplicate()
		var n:=mini(w.capacity(),4)
		for j in range(n):_key_once(KEY_E)
		await _settle()
		for j in range(n):
			var start:=w.count
			await _lift_cup(false)
			_check(w.count==start-1 and s.current.work==w,"subtract one portion")
			var at:=0
			for tick in range(_budget(1.3)):
				if not s.motion.task:break
				await _frame()
				if not s.motion.task:break
				var p:=game.bench.pose
				if p.action!="remove":continue
				if w.arranging:
					var motion:=PrepPose.Pastry
					_check(p.prop=="tongs" and p.kind=="plate" and not p.tipping,"remove whole berry with tongs")
					_check(p.load_count==start-int(p.u>=motion.PICK),"lift one berry at a time")
					_check(p.in_tongs()==(p.u>=motion.PICK and p.u<motion.SET_DOWN),"same fruit all the way")
					_check(p.tip.y<=motion.fresh(start-1).y+.01,"berry clears saucer")
				else:
					_check(p.measuring and p.prop=="scoop","remove with scoop")
					_check(p.right.y<p.rim.y+1,"paw clear of measure "+str(p.right))
					var toe:=p.tool*Vector2(141,0)
					_check(toe.y<=p.stage.origin.y,"tip cannot protrude through the base of measure")
				if p.job!="cream" and not w.arranging:
					var in_cup:=0
					for entry: Dictionary in game.bench.contents.bits:in_cup+=entry.n
					var per:=PrepPose.pieces(p.ingredient,p.job)
					_check(in_cup==(start-int(p.u>=PrepPose.UNLOAD_AT))*per,"lift one row without a duplicate")
				if p.u>=.245+at*.215 and at<4:
					if j==0 or j==n-1:await _snap("minus-"+w.job+"-"+str(start)+"-"+str(at))
					at+=1
			_check(at==4,"whole correction animation")
		_check(w.count==0 and s.shift.stock.remaining==opening and s.current.portion_misses==0,"correction before commitment")

func _turns() -> void:
	var w:=await _prepare("heart-latte","grind")
	for dir in [1,-1]:
		var center:Vector2=_find("swipe",null,false).p
		var at:=center-Vector2(.4,.2*dir)
		_pointer(at,true)
		for i in range(14):
			at=center+Vector2(63,0).rotated(i*.42*dir)
			_drag(at)
			await _frame()
		_pointer(at,false)
		_check(w.count==(1 if dir==1 else 2) and w.direction==dir,"turn from rounded centre "+str(dir))
		await _settle()
	_key_once(KEY_E)
	await _settle()
	_check(w.count==3,"grinder counts exactly three revolutions")

func _latte_bounds() -> void:
	var b:=game.bench
	var r:=s.pen_radius
	var k:=r/100.0
	var cup:=Rect2(s.pen_center+Vector2(-143,-155)*k,Vector2(334,305)*k)
	_check(b.board.encloses(cup),"latte body and handle within the counter "+str(cup))
	for left in [false,true]:
		s.southpaw=left
		for ring: float in [0.0,.5,1.0]:
			for j in range(72):
				var aim:=s.pen_center+Vector2.RIGHT.rotated(TAU*j/72.0)*ring*r
				var mat:=b.art_pitcher(aim,k)
				var outlet:=mat*PrepPose.PITCHER
				_check(outlet.distance_to(aim-Vector2(0,7*k))<.01,"milk hits drawing point")
				_check((mat.determinant()<0)==left,"pitcher mirrored with hand")
				# Opaque silhouette in the tilted frame, plus the paw on the handle.
				var span:=mat.x.length()
				var shape:=Rect2(outlet-Vector2(177 if left else 4,95)*span,Vector2(181,164)*span)
				var hand:=Rect2(mat*Vector2(77,-16)-Vector2.ONE*48*span,Vector2.ONE*96*span)
				_check(b.board.encloses(shape.merge(hand)),"jug and hand within counter "+str(shape.merge(hand))+" "+str(b.board))
		var at:=s.pen_center+Vector2(-.45 if left else .45,-.24)*r
		_pointer(at,true)
		_drag(at+Vector2(0,.39*r))
		await _frame(2)
		_check(s.pen_down and s.drawing,"draw with pitcher")
		await _snap("drawing-left" if left else "drawing-right")
		_pointer(at,false)
		_key_once(KEY_BACKSPACE)
		await _frame(2)
	s.southpaw=false

func _gestures() -> void:
	var w:=await _prepare("heart-latte","level")
	s.sound=true
	var p:Vector2=_find("swipe",null,false).p
	_pointer(p,true)
	_drag(p+Vector2(99,0))
	_drag(p-Vector2(99,0))
	_check(s.motion.closing and s.current.work.job=="tamp","finish by alternating drag")
	await _settle()
	_drag(p+Vector2(100,0))
	_pointer(p,false)
	_check(not s.held and s.current.work.ms==0 and s.pointer_owner==-99,"drag cannot spill into tamp")
	await _work(s.current.work)
	_check(w.count==2,"two swipes")
	for job: String in ["wipe_rim","mount","extract","knock","flush","coffee","jug","purge","steam","wipe_wand","swirl","milk"]:
		_check(s.current.work.job==job,"coffee sequence "+job)
		await _work(s.current.work)
		await _settle()
	_check(s.current.work.job=="art","arrive at latte art")
	await _frame(2)
	await _latte_bounds()
	if stopped:return
	w=await _prepare("blueberry-soda","mash")
	await _work(w)
	await _settle()
	w=await _prepare("caramel-coffee","stir")
	await _work(w)
	await _settle()
	w=await _prepare("peach","serve")
	await _work(w)
	await _settle()
	w=await _prepare("mango-ice","decant")
	await _work(w)
	await _settle()
	w=await _prepare("heart-latte","steam")
	var partner:=CounterTicket.new(s.menu,1)
	partner.cat="cam"
	partner.phase="walk"
	s.shift.partner=partner
	_key(KEY_SPACE,true)
	await _frame(_budget(.44))
	_check(s.held and game.audio.running_id=="" and game.bench.pose.flow==0,"quiet before wand enters the milk")
	await _frame(_budget(.53))
	_check(s.held and game.audio.running_id=="steam","valve open only immersed")
	_key_once(KEY_Q)
	_check(s.current.work==w and s.held,"no keyboard swap while steaming")
	_key_once(KEY_P)
	_key(KEY_SPACE,false)
	var at_pause:=w.ms
	await _frame(5)
	_check(not s.held and game.audio.running_id=="" and w.ms==at_pause,"pause silences valve")
	await _tap("back")
	await _work(w)
	_check(s.current.work.job=="wipe_wand","resume steam")
	var t:=s.current
	_key_once(KEY_E)
	_key_once(KEY_Q)
	_key_once(KEY_Q)
	_check(s.motion.closing and s.current==t,"queue one switch")
	await _settle()
	_check(s.current==partner and s.shift.partner==t and t.work.job=="swirl","switch once after towel")
	_key_once(KEY_Q)
	await _frame(2)
	_check(s.current==t and not s.motion.task,"no ghost tool")
	s.quiet=true
	await _work(s.current.work)
	_check(s.current.work.job=="milk" and s.motion.task==null,"reduced motion no wait")

func _run() -> void:
	await _load_game()
	await _first_day()
	if stopped:return
	await _interruption()
	if stopped:return
	game.archive.blocked=true
	await _measuring()
	if stopped:return
	await _scoop_back()
	if stopped:return
	await _turns()
	if stopped:return
	await _gestures()
	if stopped:return
	_check(contacts>10,"liquid contacts sampled")
	if not stopped:print("MEOW_HANDS_OK ",mode," ",passed," checks / ",frames_checked," frames / ",contacts," liquid contacts")
	RenderingServer.frame_post_draw.disconnect(_sample_hand)
	game.audio.stop_all()
	game.queue_free()
	# The dummy mixer runs in wall time, independently of fixed game FPS.
	var exit_at:=Time.get_ticks_msec()+400
	while Time.get_ticks_msec()<exit_at:await _frame()
	get_tree().quit(int(stopped))
