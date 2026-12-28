extends "res://tests/verify_resume.gd"
## Enter via real, balanced tickets. Once the timer screen is reached, use
## only the game's UI, focus changes and save/reload to exercise the shift.
var base_dir: String
var bells: Array[int]=[]

func _setup(name_tag: String,dish: String,job: String,pair: bool=false) -> void:
	save_dir=base_dir.path_join(name_tag)
	DirAccess.make_dir_recursive_absolute(save_dir)
	var seed:=CafeSession.new()
	seed.quiet=args.has("quiet")
	seed.southpaw=args.has("left")
	seed.menu.language=int(args.has("en"))
	var driver:=preload("res://tests/verify_logic.gd").new()
	driver.menu=seed.menu
	var day:=seed.shift
	if pair:
		driver._until(day,1,"walk")
		_check(day.attempt("second")=="second","open second ticket")
	for i in range(9000):
		if day.current.guest.dish==dish and day.current.phase=="make" and day.current.work.job==job:break
		if driver._act(day)=="invalid":break
	_check(not driver.failed and day.current.guest.dish==dish and day.current.work!=null and day.current.work.job==job,"reach "+name_tag)
	driver.free()
	if stopped:return
	var disk:=CafeArchive.new(seed,save_dir)
	_check(disk.save(),"save prepared ticket")
	await _load_game()
	_check(game.loaded and not s.recovered and s.current.work.job==job,"boot "+name_tag)
	await _tap("start")
	bells.clear()
	s.shift.alarm.connect(_alarm)

func _alarm(n: int) -> void:
	bells.append(n)

func _frozen(underway: RecipeStep,change_view: bool=false) -> void:
	var mark:=underway.ms
	var screen:=view.size
	game.notification(NOTIFICATION_APPLICATION_FOCUS_OUT)
	await _frame(4)
	if change_view:await _turn(Vector2i(screen.y,screen.x))
	await _frame(30)
	_check(s.book=="pause" and underway.ms==mark,"hidden game freezes running timers")
	if change_view:await _turn(screen)
	game.notification(NOTIFICATION_APPLICATION_FOCUS_IN)
	await _tap("back")
	_check(underway.ms>mark and s.book=="","timer resumes on deliberate input")

func _reload_timer(ticket: int) -> void:
	var w:=s.current.work if ticket==s.current.number else s.shift.partner.work
	var job:=w.job
	_key(KEY_ESCAPE,true)
	_key(KEY_ESCAPE,false)
	await _frame(3)
	var mark:=w.ms
	var inventory:=s.shift.stock.remaining.duplicate()
	await _load_game()
	var resumed:=s.current if ticket==s.current.number else s.shift.partner
	if not _check(game.loaded and not s.recovered and resumed and resumed.work and resumed.work.job==job,"recover timer on correct ticket"):return
	_check(absf(resumed.work.ms-mark)<1 and resumed.work.heating,"timer restored within 1ms")
	_check(inventory==s.shift.stock.remaining,"no additional ingredients on reload")
	await _frame(35)
	_check(absf(resumed.work.ms-mark)<1,"entry screen cannot burn food")
	s.shift.alarm.connect(_alarm)
	await _tap("start")

func _overcook(tea: bool) -> void:
	var id:="bitter" if tea else "burnt"
	await _setup(id,"peach" if tea else "toast","steep" if tea else "bake")
	if stopped:return
	var t:=s.current
	var before:=s.shift.stock.remaining.duplicate()
	var coins:=s.shift.coins
	await _tap("heat")
	await _frame(5)
	await _tap("heat")
	_check(s.last_event=="early" and t.work.heating and t.work.ms>0,"early touch leaves timer running")
	await _frozen(t.work,true)
	await _reload_timer(t.number)
	if stopped:return
	t=s.current
	for i in range(_budget(t.work.cap/1000.0+1)):
		if not t.work.running():break
		await _frame()
	_check(t.work.band()=="late" and not t.work.running() and t.work.heating,"late and stopped at limit")
	_check(bells==[t.number],"single bell crossing into green")
	await _snap(id+"-late")
	# Customers already at their tables continue eating while the oven is
	# unattended. Only compare idle revisions once the last one has left.
	for tick in range(480):
		if s.shift.room.find_status("eating")==0:break
		await _frame()
	_check(s.shift.room.find_status("eating")==0,"no active dining clocks")
	await _frame(56)
	var revision:=game.archive.version
	await _frame(36)
	_check(revision==game.archive.version,"no repeated writes once time is capped")
	await _reload_timer(t.number)
	if stopped:return
	await _frame(5)
	_check(s.current.work.band()=="late" and bells==[t.number],"reload does not reset or re-ring")
	await _tap("heat")
	_check(s.last_event==("strong" if tea else "burnt") and s.current.phase=="stock","retry after spoiled "+id)
	_check(s.current.work==null and s.current.portion_misses==0,"no stale work or false quantity hint")
	var expected: Dictionary={"leaves":5} if tea else {"bread":1,"butter":22}
	for ingredient: String in s.current.recipe.needs:
		_check((ingredient in s.current.tray)==(ingredient not in expected),"keep unopened "+ingredient)
	for ingredient: String in before:
		_check(before[ingredient]-s.shift.stock.remaining[ingredient]==expected.get(ingredient,0),"exact loss "+ingredient)
	_check(coins==s.shift.coins,"no payment until service")
	await _snap(id+"-retry")
	var after:=s.shift.stock.remaining.duplicate()
	await _load_game()
	_check(game.loaded and not s.recovered and s.shift.stock.remaining==after,"spoilage billed once")
	await _tap("start")
	for ingredient: String in s.current.recipe.needs:
		if ingredient in s.current.tray:continue
		await _tap("pin",ingredient)
		if not await _wait("cabinet"):return
		await _tap("take",ingredient)
		if stopped:return
	await _tap("use")
	if not await _wait("","make"):return
	for i in range(65):
		if s.current.phase!="make":break
		await _work(s.current.work)
		if stopped:return
	_check(s.current.phase=="carry" and s.shift.stock.remaining==after,"fresh remake can be served and is not charged twice")
	await _snap(id+"-remade")

func _two_cats() -> void:
	await _setup("pair","toast","bake",true)
	if stopped:return
	var index:=s.current.active_index
	await _tap("heat")
	await _tap("notes")
	_check(s.current.phase=="review" and s.current.seeking,"oven continues on way to board")
	await _frozen(s.current.work)
	if not await _wait("monitor"):return
	var frozen:=s.current.work.ms
	await _tap("slip",1)
	await _frame(42)
	_check(s.slip==1 and s.current.work.ms==frozen,"both order slips freeze oven while reading")
	await _snap("pair-reader")
	await _tap("slip",0)
	await _tap("close")
	await _tap("return_station")
	if not await _wait("","make"):return
	_check(s.current.work.heating and s.current.work.ms>frozen and s.current.active_index==index,"resume same active tray")
	await _tap("swap")
	_check(s.current.number==1 and s.shift.partner.number==2 and s.shift.partner.work.heating,"partner oven stays active")
	await _frozen(s.shift.partner.work,true)
	await _reload_timer(2)
	if stopped:return
	var oven:=s.shift.partner.work
	await _snap("pair-oven-wait")
	for tick in range(_budget(oven.cap/1000.0+1)):
		if oven.band()=="good":break
		await _frame()
	_check(bells==[2] and oven.band()=="good","background oven reminder")
	await _snap("pair-oven-now")
	await _tap("swap")
	_check(s.current.work==oven,"correct tray after switching")
	await _tap("heat")
	_check(s.current.work.job=="finish" and not oven.heating,"on-time removal")
	var advance:=s.current.active_index
	var hit:=_find("heat")
	_check(hit.is_empty(),"no second heat while unloading")
	await _frame(_budget(1.4))
	_check(s.current.active_index==advance,"only one step completed")
	await _snap("pair-oven-finish")

func _cooling() -> void:
	await _setup("rest","croissant","rest")
	if stopped:return
	var before:=s.shift.stock.remaining.duplicate()
	await _tap("heat")
	await _frame(13)
	await _snap("rest-start")
	await _reload_timer(s.current.number)
	if stopped:return
	await _frame(_budget(s.current.work.target/1000.0+3.0))
	var w:=s.current.work
	_check(w.waiting and not w.running() and w.ms==w.target and w.band()=="good" and bells==[s.current.number],"cold pastry waits without spoiling")
	await _snap("rest-ready")
	await _reload_timer(s.current.number)
	if stopped:return
	await _tap("heat")
	await _frame(_budget(.7))
	_check(s.current.work.job=="finish" and s.shift.stock.remaining==before,"move to plating with no losses")
	await _snap("rest-finish")

func _bath(dish: String,job: String,next: String) -> void:
	await _setup(job,dish,job)
	if stopped:return
	var before:=s.shift.stock.remaining.duplicate()
	var n:=s.current.number
	_check(s.current.work.waiting and s.current.work.ms==0.0,"standby "+job)
	await _tap("heat")
	await _frame(6)
	await _tap("heat")
	_check(s.last_event=="early" and s.current.work.running(),"no instant cooling "+job)
	await _frozen(s.current.work,true)
	await _reload_timer(n)
	if stopped:return
	await _frame(_budget(s.current.work.target/1000.0+2.0))
	var w:=s.current.work
	_check(w.ms==w.target and not w.running() and w.heating and w.band()=="good","ice bath stays ready "+job)
	_check(bells==[n],"one cooling bell "+job)
	await _snap(job+"-ready")
	await _reload_timer(n)
	if stopped:return
	await _frame(8)
	_check(s.current.work.band()=="good" and bells==[n],"cannot re-ring on reload "+job)
	await _tap("heat")
	await _frame(_budget(1.1))
	_check(s.current.work.job==next and s.shift.stock.remaining==before,"lift without diluting or charging "+job)
	await _snap(job+"-lifted")

func _settled() -> void:
	for i in range(_budget(6.0)):
		if not s.motion.task:break
		await _frame()
	await _frame(3)
	_check(s.motion.task==null,"all accepted inputs painted")

func _powder_trip() -> void:
	await _setup("sift","matcha","strain")
	if stopped:return
	var before:=s.shift.stock.remaining.duplicate()
	var home:=view.size
	var p:=game.bench.pose
	_check(p.sieved==0 and p.matcha_water==0 and p.matcha_foam==0,"empty first chawan")
	await _snap("sift-zero")
	await _swing()
	if not s.quiet:
		await _frame(3)
		var part:=s.motion.u
		_key(KEY_P,true)
		_key(KEY_P,false)
		await _frame(15)
		_check(s.book=="pause" and s.motion.u==part,"pause freezes the falling grains")
		await _tap("back")
	await _settled()
	_check(p.w.count==1 and is_equal_approx(p.sieved,1.0/3.0) and p.matcha_water==0,"one dry measure")
	await _snap("sift-one")
	await _tap("notes")
	if not await _wait("monitor"):return
	await _snap("sift-notes")
	await _tap("close")
	await _tap("return_station")
	if not await _wait("","make"):return
	_check(s.current.work.count==1 and s.current.work.job=="strain","physical board leaves dry dose intact")
	await _turn(Vector2i(home.y,home.x))
	await _swing()
	await _settled()
	_check(is_equal_approx(p.sieved,2.0/3.0) and p.matcha_foam==0,"two dry measures after rotation")
	await _load_game()
	if not _check(game.loaded and not s.recovered and s.current.work.count==2,"reload two sieves"):return
	await _tap("start")
	await _turn(home)
	await _swing()
	await _settled()
	p=game.bench.pose
	_check(p.job=="warm" and p.sieved==1 and p.matcha_water==0 and p.matcha_foam==0,"all dry before first pour")
	var pad:=_find("hold")
	if not _check(not pad.is_empty(),"warm water pad"):return
	_pointer(pad.p,true)
	while s.current.work.fraction()<.42 and s.held:await _frame()
	_pointer(pad.p,false)
	await _settled()
	var water:=p.matcha_water
	_check(water>.10 and water<.70 and p.matcha_foam==0,"unwhisked partial suspension")
	await _snap("sift-wet")
	await _load_game()
	if not _check(game.loaded and s.current.work.job=="warm","reload partial matcha water"):return
	await _tap("start")
	p=game.bench.pose
	_check(absf(p.matcha_water-water)<.001 and p.matcha_foam==0,"recover exact water volume")
	await _work(s.current.work)
	await _settled()
	_check(p.job=="whisk" and p.matcha_foam==0 and p.matcha_water==1,"no foam before whisking")
	for i in range(3):await _swing()
	await _settled()
	var foam:=p.matcha_foam
	_check(foam>.25 and foam<.75,"foam grows over first three strokes")
	await _load_game()
	if not _check(game.loaded and s.current.work.job=="whisk","reload halfway through whisk"):return
	await _tap("start")
	_check(absf(game.bench.pose.matcha_foam-foam)<.001,"no foam reset on reload")
	for i in range(3):await _swing()
	await _settled()
	_check(s.current.work.job=="ice" and s.current.work.count==0,"six strokes advance once")
	while not stopped and s.current.work and s.current.work.job!="matcha":await _work(s.current.work)
	if stopped:return
	await _settled()
	pad=_find("hold")
	if not _check(not pad.is_empty(),"matcha pour pad"):return
	_pointer(pad.p,true)
	while s.current.work.fraction()<.56 and s.held:await _frame()
	_pointer(pad.p,false)
	await _settled()
	var left:=game.bench.pose.fraction_left
	var level:=game.bench.contents.level
	_check(left>.1 and left<.75,"source not refilled or emptied on short release")
	await _load_game()
	if not _check(game.loaded and s.current.work.job=="matcha","reload short pour"):return
	await _tap("start")
	_check(absf(left-game.bench.pose.fraction_left)<.001 and absf(level-game.bench.contents.level)<.001,"both vessels recover the same transfer")
	await _work(s.current.work)
	_check(s.current.phase=="carry" and s.shift.stock.remaining==before,"one stock charge for entire matcha")

func _run() -> void:
	base_dir=save_dir
	out_dir=out_dir.path_join("timers")
	DirAccess.make_dir_recursive_absolute(out_dir)
	await _powder_trip()
	if not stopped:await _bath("peach","cool","tea")
	if not stopped:await _bath("pandan-coffee","chillshot","milk")
	if not stopped and not args.has("drinks"):
		await _two_cats()
		if not stopped:await _overcook(true)
		if not stopped:await _overcook(false)
		if not stopped:await _cooling()
	if not stopped:print("MEOW_TIMERS_OK ",mode," ",passed," checks, ",grabbed.size()," captures")
	get_tree().quit(int(stopped))
