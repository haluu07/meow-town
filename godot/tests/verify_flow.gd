extends "res://tests/verify_hands.gd"
## Resume partially completed pours, including a detour to a second cup.
## Use actual button positions. Sample only finished draw frames.
var watched: RecipeStep
var observed:=0
var receivables:=0
var last_pour:=0.0
var last_fill:=0.0
var prevented:=0
var defects: Array[String]=[]
var hits:=0
var short_clicks:=0
var spurts:=0
var last_contact:=0.0
var tracking_taps:=false

func _ready() -> void:
	super._ready()
	out_dir=out_dir.get_base_dir().path_join("flow")
	DirAccess.make_dir_recursive_absolute(out_dir)
	RenderingServer.frame_post_draw.connect(_watch)

func _watch() -> void:
	if not watched or s.book!="" or not game.bench.visible:return
	var p:=game.bench.pose
	if p.w!=watched:return
	if tracking_taps:
		if p.contact-last_contact>.63 and p.action=="release":_issue("released spout jumps",last_contact,p.contact)
		if p.flow>.04 and p.contact<.97:_issue("flow before tilt",.97,p.contact)
		if p.flow>.04:spurts+=1
	last_contact=p.contact
	if (p.held or p.action=="release") and p.stream_end<.99:
		prevented+=1
		if p.received>last_fill+.00002:_issue("early arrival",last_fill,p.received)
	if p.received+.00002<last_fill:_issue("level dropped",last_fill,p.received)
	if p.poured+.00002<last_pour:_issue("source refilled",last_pour,p.poured)
	if p.received>p.poured+.00002:_issue("more received than poured",p.poured,p.received)
	if p.received>last_fill+.004:receivables+=1
	last_fill=p.received
	last_pour=p.poured
	observed+=1

func _issue(message: String,old: float,new: float) -> void:
	var p:=game.bench.pose
	var text:="%s: %s at %.3f, %.4f -> %.4f"%[p.job,message,p.f,old,new]
	if defects.size()<20:print("POUR_MISMATCH ",text)
	defects.append(text)

func _hold_to(w: RecipeStep,limit: float) -> void:
	var a:=_find("hold")
	if not _check(not a.is_empty(),"hold available "+w.job):return
	var point: Vector2=a.p
	_pointer(point,true)
	for i in range(283):
		if w.fraction()>=limit:break
		await _frame()
	_check(s.held and w.fraction()>=limit,"start real pour")
	await _snap(w.job+"-"+str(roundi(limit*100)))
	_pointer(point,false)
	await _settle()

func _pour_again(dish: String,job: String) -> void:
	var w:=await _prepare(dish,job)
	if not _check(w.method=="pour","liquid "+dish+" "+job):return
	watched=w
	last_pour=0
	last_fill=0
	var ticket:=s.current
	for limit: float in [.31,.58,.95]:
		await _hold_to(w,limit)
		if stopped:return
		if limit<.9:_check(s.current.work==w and s.last_event=="short","retained after early release")
		if limit==.58 and job in ["serve","milk","coffee","decant","tea","matcha"]:
			var other_n:=0
			while s.menu.visit(other_n).dish!="milk":other_n+=1
			var other:=CounterTicket.new(s.menu,other_n)
			other.phase="make"
			other.tray=other.recipe.needs.duplicate()
			other.foot=FloorPlan.TABLE
			other.cat="bo" if ticket.cat!="bo" else "sua"
			other.open_task(other.jobs.size()-2)
			s.shift.partner=other
			s.dirty=true
			await _frame(3)
			var levels:=game.bench.contents.heights.duplicate()
			var amount:=game.bench.contents.level
			var data:=game.bench.contents
			await _tap("swap")
			await _frame(4)
			if stopped:return
			_check(s.current==other and is_same(data.cached_jobs,other.jobs),"correct partner plan")
			await _tap("swap")
			await _frame(4)
			_check(s.current==ticket and is_same(data.cached_jobs,ticket.jobs) and data.heights==levels,"correct returning plan")
			_check(is_equal_approx(data.level,amount),"correct restored fill")
			hits+=1
		if stopped:return
	_check(s.current==ticket and ticket.work!=w,"exactly one step done")
	watched=null

func _micro_taps(dish: String,job: String) -> void:
	var w:=await _prepare(dish,job)
	watched=w
	last_pour=0
	last_fill=0
	await _hold_to(w,.35)
	if stopped:return
	var before:=w.ms
	var start:=spurts
	tracking_taps=true
	for j in range(6):
		var a:=_find("hold")
		if not _check(not a.is_empty(),"resume pad after tap"):return
		_pointer(a.p,true)
		await _frame(1)
		_pointer(a.p,false)
		if j%3==2:await _settle()
		else:await _frame(1)
		short_clicks+=1
	tracking_taps=false
	if spurts!=start:_issue("accidental spurt",start,spurts)
	if w.ms>before+.02:_issue("dispensed before lip opens",before,w.ms)
	_check(s.current.work==w,"a tap cannot finish "+job)
	watched=null

func _run() -> void:
	await _load_game()
	await _tap("start")
	game.archive.blocked=true
	for sample: Array in [["peach","water"],["heart-latte","extract"],["heart-latte","coffee"],["peach","serve"],["heart-latte","milk"]]:
		await _micro_taps(sample[0],sample[1])
		if stopped:return
	print("MEOW_TAPS ",mode," taps=",short_clicks," spurts=",spurts)
	if args.has("tapsonly"):
		_check(defects.is_empty(),"no accidental liquid on quick taps")
		if not stopped:print("MEOW_TAPS_OK ",mode," ",passed)
		get_tree().quit(int(stopped))
		return
	for sample: Array in [["peach","water"],["heart-latte","extract"],["heart-latte","coffee"],["heart-latte","jug"],["heart-latte","milk"],["peach","tea"],["peach","serve"],["mango-ice","decant"],["matcha","matcha"],["blueberry-soda","sparkle"],["salt-coffee","saltfoam"],["berry","cream"]]:
		await _pour_again(sample[0],sample[1])
		if stopped:return
	print("MEOW_FLOW ",mode," sampled=",observed," rises=",receivables," delayed=",prevented," defects=",defects.size()," swaps=",hits)
	_check(observed>450 and hits==6 and receivables>150 and prevented>18,"observed pours across 6 switches")
	_check(defects.is_empty(),"conserve displays through resumed pours")
	if not stopped:print("MEOW_FLOW_OK ",mode," ",passed)
	get_tree().quit(int(stopped))
