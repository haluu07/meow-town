extends Node
## No renderer, browser or disk writes. Builds saves through legal actions.
var passed := 0
var failed := 0
var menu := CounterData.new()

func _check(condition: bool, label: String) -> void:
	if condition:
		passed += 1
	else:
		failed += 1
		if failed<=12:
			push_error("FAIL "+label)

func _ready() -> void:
	_recipes()
	_slips()
	_turnover()
	_double()
	_peak_hours()
	_mistakes()
	_second_miss()
	_remake_pair()
	_remake_substitute()
	_dining()
	_sequence()
	_purchasing()
	_shortage_advice()
	_stock_math()
	_stock_coverage()
	_rest_timers()
	_legacy_times()
	_servings()
	_monitor()
	_motion()
	_controlled_pours()
	_liquid_profiles()
	print("MEOW_LOGIC ",passed," passed, ",failed," failed")
	get_tree().quit(1 if failed else 0)

func _recipes() -> void:
	var offered := {}
	_check(menu.data.dishes.size()==57 and menu.supplies.size()==52 and menu.data.visits.size()==62,"menu totals")
	var sorted_goods: Array=[]
	for ids: Array in CounterData.CABINETS.values():sorted_goods.append_array(ids)
	_check(CounterTicket.subset(sorted_goods,menu.supplies.keys()) and sorted_goods.size()==menu.supplies.size(),"one home for each supply")
	for n in range(menu.data.visits.size()*6):
		var v := menu.visit(n)
		var dish := menu.menu(n)
		var bins: Array = menu.unlocked_goods(menu.day(n))
		_check(menu.available(v.dish,menu.day(n)),"scheduled after unlock")
		_check(CounterTicket.subset(menu.choices(n),menu.data.dishes.filter(func(id: String)->bool:return menu.available(id,menu.day(n)))),"only unlocked recommendations")
		for id: String in dish.needs:
			_check(id in menu.contents(menu.cabinet_of[id],menu.day(n)),"cabinet holds "+id)
		var waiting := menu.waiting(n)
		offered[v.dish] = true
		_check(waiting.size()==3 and waiting.has(n),"line "+str(n))
		_check(menu.choices(n).size()==3 and menu.choices(n).has(v.dish),"advice")
		_check(CounterTicket.subset(dish.needs,bins) and CounterTicket.subset(bins,bins),"shelves "+v.dish)
		for task: Dictionary in menu.tasks(n):
			_check(task.job in menu.data.steps and task.goal>0,"recipe "+str(n))
			_check(not task.has("bin") or task.bin in dish.needs,"ingredient "+task.job)
	for motif: String in menu.data.patterns:
		var lines: Array = menu.data.guides[motif]
		_check(LatteArt.valid(lines) and LatteArt.grade(lines,lines)==100,"guide "+motif)
		_check(LatteArt.grade(lines,[[[0,0],[5,0]]])<25,"shortcut "+motif)
	_check(offered.size()==menu.data.dishes.size(),"all dishes in rotation")

func _slips() -> void:
	var seen: Dictionary={}
	var saved_language:=menu.language
	for n in range(370):
		var ticket:=menu.visit(n)
		seen[menu.visit_index(n)]=true
		_inspect_slip(n,"")
		if n in [0,12,47,119,153,241,310]:
			for id: String in menu.data.dishes:
				if id!=ticket.dish and menu.available(id,menu.day(n)):_inspect_slip(n,id)
	_check(seen.size()==menu.data.visits.size(),"every visitor's instructions checked")
	menu.language=saved_language

func _inspect_slip(n: int,id: String) -> void:
	var steps:=menu.tasks(n,id)
	var row_ids: Array[int]=[]
	var guest:=menu.visit(n,id)
	for index in range(steps.size()):
		var a: Dictionary=steps[index]
		if a.manual or a.job=="art" or a.job=="bake" and menu.day(n)>1:
			row_ids.append(index)
	for language in [0,1,0]:
		menu.language=language
		var notes:=menu.instructions(n,id)
		_check(is_same(notes,menu.instructions(n,id)) and menu._slips.size()<=24,"bounded bilingual slip cache")
		_check(notes.size()==row_ids.size() and notes.size()<=4,"fits on a four-row slip for "+guest.dish)
		for i in range(notes.size()):
			var note: Dictionary=notes[i]
			_check(note.index==row_ids[i] and note.title!="" and note.value!="","instructions appear in preparation order")
			var step: Dictionary=steps[note.index]
			_check(note.job==step.job and note.icon!="","valid icon and stage")
			if step.manual:
				_check(note.value==menu.measure(step,step.goal) and note.icon=="bin-"+step.bin,"amount and icon in the right language")
				if guest.wishes.has(step.job):
					_check(step.unit*step.goal==guest.wishes[step.job],"guest dose matches the accepted amount")
				if step.job=="garnish":
					_check(note.value==menu.text("3 quả","3 berries"),"three berries on the tart")
			elif step.job=="art":
				_check(note.value==menu.words(menu.data.artNames[step.motif]) and note.icon==guest.dish,"correct pattern")
			elif step.job=="bake":
				_check(note.title==menu.text("Mức nướng","Crust") and note.icon==guest.dish,"correct crust")
		if not id.is_empty():_check(guest.dish==id and guest.wishes.is_empty(),"replacement has its own instructions")

func _travel(t: CounterTicket, goal: String) -> void:
	var destination: Vector2 = t.stop_at(goal).at
	for tick in range(100):
		var diff := destination-t.foot
		if diff.length() <= 1.0:
			break
		t.walk(diff/FloorPlan.SPEED*20,0.05)
	_check(t.near()==goal,"walk to "+goal+" got "+t.near()+" pos "+str(t.foot))

func _act(s: CafeShift) -> String:
	var t := s.current
	match t.phase:
		"till","walk","carry":
			_travel(t,t.target())
			return s.attempt("use",t.target())
		"stock":
			if not t.extra_needed.is_empty():return s.attempt("top_up")
			var id := "bench"
			for item: String in t.recipe.needs:
				if item not in t.tray:
					id = item
					break
			if id=="bench":
				_travel(t,id)
				return s.attempt("use",id)
			var door: String=menu.cabinet_of[id]
			if t.opened!=door:
				_travel(t,door)
				_check(s.attempt("use",door)=="cabinet","open cabinet")
			return s.attempt("take",id)
		"talk":
			if t.shortage:return s.attempt("express")
			if not t.asked:
				return s.attempt("ask")
			return s.attempt("recommend",t.guest.dish)
		"assign":
			if t.table==-1:
				if menu.eats_here(t.number) and s.room.available()==0:
					if s.room.dirty()==0:
						for i in range(80):s.tick(.25,false)
					return s.attempt("clean",s.room.find_status("dirty"))
				return s.attempt("service")
			var id := menu.expert(t.number,t.alternate)
			if s.partner and s.partner.cat==id:
				id = "cam" if id!="cam" else "muc"
			return s.attempt("assign",id)
		"make":
			var w := t.work
			match w.method:
				"place":
					return s.attempt("place")
				"stroke","circle":
					return s.attempt("stroke",1 if w.direction!=1 else -1)
				"press","pour","pulse":
					while w.ms<w.target:
						s.tick(0.08,true)
					return s.attempt("release")
				"oven","steep":
					if w.heating:
						while w.ms<w.target:
							s.tick(0.1,false)
					return s.attempt("heat")
				"scoop":
					if w.portions and w.count>w.goal:return s.attempt("remove")
					return s.attempt("confirm" if w.count==w.goal else "scoop")
				"draw":
					w.strokes=w.guide.duplicate(true)
					return s.attempt("confirm")
		"pass":
			if t.table>0:
				if t.serving():
					while t.delivery_ms<t.travel_time():
						s.tick(.1,false)
					return s.attempt("arrive")
				return s.attempt("deliver",t.table)
			return s.attempt("hand",t.number)
		"receipt":
			if s.room.closing==1: return _buy(s)
			if s.room.closing==2: return _night(s)
			return s.attempt("next")
	return "invalid"

func _night(s: CafeShift) -> String:
	var night:=s.night
	if night.phase=="recap":return s.attempt("next_day")
	if night.phase in ["shutter","sleeping"]:
		var old:=night.phase
		for i in range(22):
			s.tick(.2,false)
			if night.phase!=old:return night.phase
		return "invalid"
	if night.can_move():
		for step in range(80):
			var diff:=night.goal()-night.foot
			if diff.length()<4:break
			night.walk(diff/Vector2(398,294)*10,.1)
	_check(night.close_enough(),"reach "+night.phase)
	return s.attempt(night.phase)

func _sleep(s: CafeShift,decor: bool) -> void:
	var stock:=s.stock.remaining.duplicate()
	var first:=s.coins
	for step in range(25):
		var n:=s.night
		if n.phase=="recap":break
		_check(s.attempt("next_day")=="invalid","no morning during "+n.phase)
		if n.phase not in ["bed","covers"]:_check(s.attempt("bed")=="invalid","no sleep shortcut")
		if n.phase=="street":_check(s.attempt("street")=="far_home","walk to the door")
		if n.phase=="brush" and n.count==0:
			_check(s.attempt("brush")=="far_home","walk to sink")
			if decor:
				_check(s.attempt("furnish","bed-luna")=="not_enough" and s.coins==first,"no credit")
				_check(s.attempt("furnish","rug-paw")=="bought" and s.coins==first-58 and _copy(s),"buy rug")
				_check(s.attempt("furnish","rug-paw")=="packed_away" and not n.equipped.has("rug") and _copy(s),"stow rug")
				_check(s.attempt("furnish","rug-paw")=="equipped" and s.coins==first-58 and _copy(s),"return rug free")
				var bad:=s.pack()
				bad.night.owned.append("bed-luna")
				_check(not CafeShift.new(menu).restore(bad),"forged ownership")
		_check(_night(s)!="invalid" and _copy(s),"night restore "+n.phase)
		_check(stock==s.stock.remaining,"no delivery before sleep")
	_check(s.night.phase=="recap" and s.attempt("covers")=="invalid","one recap")
	_check(s.attempt("furnish","lamp-moon")=="invalid","no shopping during sleep")

func _buy(s: CafeShift) -> String:
	var st:=s.stock
	match st.phase:
		"idle":return s.attempt("warehouse")
		"walk":
			for i in range(32):
				var d:=st.DESK-st.foot
				if d.length()<8:break
				st.walk(d/FloorPlan.SPEED*10,.1)
			return s.attempt("sit")
		"seated":return s.attempt("computer")
		"computer":
			for id: String in st.needs_list():
				if st.target(id)>st.basket.get(id,0):return s.attempt("add_pack",id)
			return s.attempt("check_order")
		"check":return s.attempt("submit")
	return s.attempt("close_day")

func _until(s: CafeShift, n: int, phase: String, job: String="") -> void:
	for i in range(560):
		if s.current.number==n and s.current.phase==phase and (job=="" or s.current.work.job==job):
			return
		if _act(s)=="invalid":
			break
	_check(false,"unreachable "+str(n)+" "+phase+" "+job)

func _copy(s: CafeShift) -> bool:
	var clone := CafeShift.new(menu)
	var encoded := JSON.stringify(s.pack())
	var result := clone.restore(JSON.parse_string(encoded))
	if not result and failed<2:
		print("unrestorable: ",s.current.pack()," pair ",s.partner.pack() if s.partner else "solo")
	return result

func _turnover() -> void:
	var s := CafeShift.new(menu)
	var total: int = menu.data.visits.size()*2
	for i in range(8000):
		if s.served==total and s.current.phase=="till":
			break
		var coins := s.coins
		var old := s.sequence
		var event := _act(s)
		_check(event!="invalid","expected a move "+s.current.phase)
		_check(_copy(s),"round trip "+str(s.current.number)+":"+s.current.phase)
		_check((s.coins>coins) == (event=="paid"),"one payout")
		if event=="paid":
			_check(s.attempt("hand",s.current.number,old)=="stale","stale handoff")
			_check(s.history.front().stars==3,"perfect steps")
		if failed>12:
			return
	_check(s.records.size()==menu.data.dishes.size() and s.history.size()==30 and s.streak==total,"rotation completed")

func _double() -> void:
	for late in [false,true]:
		var s := CafeShift.new(menu)
		_until(s,1,"walk")
		_check(s.attempt("second")=="second","open pair")
		_check(_copy(s),"pair till")
		_until(s,2,"assign")
		_check(_act(s)=="takeaway","second is takeaway")
		_check(s.attempt("assign","muc")=="busy","duplicate cat")
		_until(s,2,"make","bake")
		_check(s.attempt("heat")=="started","preheat")
		s.attempt("swap")
		for i in range(16):
			s.tick(0.25,false)
		_check(s.partner.work.ms==4000 and s.partner.work.band()=="early","four seconds no longer bake a loaf")
		for i in range(ceili((s.partner.work.target-s.partner.work.ms)/250.0)):
			s.tick(.25,false)
		_check(s.partner.work.band()=="good","the oven continues")
		_check(_copy(s),"hot pair can reopen")
		s.attempt("swap")
		_until(s,2,"carry")
		s.tick(.20,false,false,true)
		_check(s.double_time==0.0 and s.freshness(),"no tray bonus loss on mandatory animation")
		s.tick(.20,false)
		_check(s.double_time==200.0,"timer running as soon as control returns")
		if late:
			for i in range(99):
				s.tick(0.25,false)
			s.tick(.050,false)
			_check(s.time_left()==0 and _copy(s),"last millisecond is valid")
			s.tick(.0002,false)
			_check(s.time_left()<0 and s.pack().double_time==CounterData.FRESH_MS+1 and _copy(s),"expired cannot round back into bonus")
		_check(_act(s)=="stored","park first tray")
		_check(not s.can_swap() and s.current.number==1 and s.served==1,"switch to unfinished work")
		_check(_copy(s),"pair on counter")
		_until(s,1,"pass")
		_check(s.partner.phase=="pass" and _copy(s),"ready pair")
		_check(_act(s)=="delivering" and _copy(s),"Mít takes the first tray")
		_check(_act(s)=="paid" and s.history.front().bonus==(0 if late else 12),"fair bonus")
		_check(_copy(s),"receipt pair")
		_until(s,3,"till")
		_check(s.served==3 and s.current.number==3 and _copy(s),"single payment on both trays")

func _reach_offer(s: CafeShift, d: int) -> bool:
	for i in range(6000):
		if s.room.day==d and s.offer():return true
		if _act(s)=="invalid" or s.room.day>d:break
	_check(false,"reach peak offer on day "+str(d))
	return false

func _branch(s: CafeShift) -> CafeShift:
	var other:=CafeShift.new(menu)
	_check(other.restore(JSON.parse_string(JSON.stringify(s.pack()))),"resume same shift "+str(s.current.number)+" "+s.current.phase)
	return other

func _wrong_handoff(s: CafeShift) -> void:
	var n:=s.current.number
	if s.current.table>0:
		_check(s.attempt("deliver",2 if s.current.table==1 else 1)=="wrong_table","wrong peak table")
	else:
		var wrong:int=menu.waiting(n).filter(func(i: int)->bool:return i!=n)[0]
		_check(s.attempt("hand",wrong)=="wrong_guest","wrong peak customer")
	_check(s.current.stars()<3 and s.pending_tip()==0 and _copy(s),"missed handoff cancels tip")

func _peak_hours() -> void:
	var s:=CafeShift.new(menu)
	for spec: Array in [[1,0,0],[2,0,0],[3,18000,18],[4,18000,18],[5,15000,22],[7,15000,22],[8,12000,26],[12,12000,26]]:
		var day:int=spec[0]
		var limit:int=spec[1]
		var reward:int=spec[2]
		_check(CounterData.peak_ms(day)==limit and CounterData.peak_tip(day)==reward,"peak tiers")
		if not _reach_offer(s,day):return
		var n:=s.current.number
		_check(s.room.peak_income==0 and s.peak_possible()==(day>=3),"no inherited tip or early challenge")
		if day<=2:
			var legacy:=s.pack().duplicate(true)
			legacy.room.erase("peak_income")
			_check(CafeShift.new(menu).restore(legacy),"legacy v3 room without tip total")
			continue
		if day==3:
			var short:=_branch(s)
			for id: String in short.stock.requirements(n+1):short.stock.remaining[id]=0
			short.sequence+=1
			_check(short.offer() and not short.peak_possible(),"insufficient supplies hide challenge, not second order")
			_check(short.attempt("second")=="second" and not short.peak_possible(),"no false peak notice for missing stock")
			_until(short,n+1,"talk")
			_check(short.attempt("recommend",short.current.guest.dish)=="sold_out" and not short.peak_possible(),"no challenge on sold-out order")
			_check(short.attempt("express")=="express" and not short.peak_possible(),"rush supply cannot make a perfect pair")
		_check(s.attempt("second")=="second","take optional pair")
		_until(s,n+1,"walk")
		if day%2==0:_check(s.attempt("swap")=="swapped","prepare in either order")
		var a:=s.current.number
		var b:=s.partner.number
		_until(s,a,"make")
		while s.current.active_index<s.current.jobs.size()-1:
			if _act(s)=="invalid":
				_check(false,"prepare all but the final task")
				return
		_check(s.attempt("swap")=="swapped","leave the final task for later")
		_until(s,b,"carry")
		s.tick(.2,false,false,true)
		_check(s.freshness() and s.double_time==0 and s.peak_possible(),"start on first dish, ignore locked animation")
		_check(_act(s)=="stored","first tray parked")
		_until(s,a,"carry")
		_check(s.double_time<=limit,"perfect route is achievable")
		for tick in range(74):
			if s.double_time>=limit:break
			s.tick(minf(250,limit-s.double_time)*.001,false)
		_check(s.double_time==limit and s.peak_possible(),"exact boundary eligible")
		var late:=_branch(s)
		late.tick(.0002,false)
		_check(not late.peak_possible() and late.pack().double_time==limit+1,"a fraction beyond the peak limit stays late")
		late=_branch(late)
		_until(late,n+1,"receipt")
		_check(late.history[1].bonus==12 and not late.history[1].has("peak_ms") and not late.history[0].has("tip") and late.room.peak_income==0 and _copy(late),"keep ordinary bonus after missing peak time")
		_check(_act(s)=="together" and not s.freshness() and s.current.number==n,"two trays freeze clock and preserve order")
		s.tick(.2,false)
		_check(s.double_time==limit and _copy(s),"no delivery time charged")
		var wrong:=_branch(s)
		_wrong_handoff(wrong)
		_until(wrong,n+1,"receipt")
		_check(wrong.history[1].bonus==12 and not wrong.history[1].has("peak_ms") and wrong.room.peak_income==0 and _copy(wrong),"wrong first guest")
		_until(s,n,"receipt")
		_check(s.history[0].get("peak_ms")==limit and s.room.peak_income==0 and s.history[0].bonus==12,"first sale pays ordinary bonus only")
		if not s.history[0].has("peak_ms"):return
		var forged:=s.pack().duplicate(true)
		forged.history[0].peak_ms-=1
		_check(not CafeShift.new(menu).restore(forged),"reject mismatching peak timestamp")
		s=_branch(s)
		_check(_act(s)=="next" and s.pending_tip()==reward,"tip conditional on second delivery")
		wrong=_branch(s)
		_wrong_handoff(wrong)
		_until(wrong,n+1,"receipt")
		_check(wrong.room.peak_income==0 and not wrong.history[0].has("tip") and _copy(wrong),"wrong second guest")
		s=_branch(s)
		var before:=s.coins
		var income:=s.room.day_income
		_until(s,n+1,"receipt")
		var bill:Dictionary=s.history[0]
		_check(bill.get("tip")==reward and bill.bonus==0 and s.room.peak_income==reward,"single peak payment")
		_check(before+bill.coins-bill.fee==s.coins and s.room.day_income==income+bill.coins and _copy(s),"tip included in cash and sales once")
		var paid:=s.coins
		_check(s.attempt("hand",n+1)=="invalid" and s.attempt("arrive")=="invalid" and s.pending_tip()==0 and s.coins==paid,"no duplicate payout")
		forged=s.pack().duplicate(true)
		forged.history[1].erase("peak_ms")
		_check(not CafeShift.new(menu).restore(forged),"orphan tip rejected")
		forged=s.pack().duplicate(true)
		forged.room.peak_income=0
		_check(not CafeShift.new(menu).restore(forged),"tip total matches today's payments")
		if day==3:
			for step in range(3000):
				if s.room.day==4:break
				_check(_act(s)!="invalid","settling peak day")
			_check(s.room.day==4 and s.room.peak_income==0 and s.room.yesterday.get("peak_income")==reward and _copy(s),"no additional payment overnight")
		if day==5:
			var start:=_branch(s)
			for step in range(5000):
				if s.served==n+31:break
				_check(_act(s)!="invalid","prior day peak rollover")
			_check(s.history.size()==30 and s.history.back().has("tip") and _copy(s),"oldest receipt need not retain previous tray")
			_until(s,n+31,"receipt")
			_check(not s.history.back().has("tip") and _copy(s),"pair drops out of the ledger")
			s=start

func _mistakes() -> void:
	var s := CafeShift.new(menu)
	_act(s)
	_check(s.attempt("recommend","milk")=="declined","wrong advice")
	_until(s,0,"stock")
	_check(s.attempt("use","leaves")=="far","no remote pickups")
	_check(s.attempt("take","leaves")=="invalid","must open the cupboard")
	_travel(s.current,"case-brew")
	_check(s.attempt("use")=="cabinet" and s.attempt("take","oolong")=="invalid","no locked food")
	_check(s.attempt("take","peach")=="invalid","no reach across cabinets")
	_check(s.attempt("take","beans")=="wrong_bin" and s.current.tray.is_empty(),"wrong ingredient")
	_until(s,0,"make","steep")
	s.attempt("heat")
	_check(s.attempt("heat")=="early","short steep")
	for i in range(ceili(s.current.work.cap/250.0)):
		s.tick(.25,false)
	var leaves: int=s.stock.remaining.leaves
	var peach: int=s.stock.remaining.peach
	_check(s.attempt("heat")=="strong" and s.current.phase=="stock" and s.current.work==null,"remake bitter tea")
	_check(s.current.tray.has("peach") and s.current.tray.has("ice") and not s.current.tray.has("leaves"),"only replace the brewed tea")
	_check(s.stock.remaining.leaves<leaves and s.stock.remaining.peach==peach and s.current.portion_misses==0 and _copy(s),"only brewed leaves lost")
	_until(s,0,"pass")
	var coins := s.coins
	_check(s.attempt("hand",0)=="invalid" and s.coins==coins,"no counter shortcut for seated guest")
	_check(s.attempt("deliver",2)=="wrong_table" and s.coins==coins,"wrong table")
	_check(_act(s)=="delivering" and s.attempt("arrive")=="invalid" and s.coins==coins,"no early payment")
	_act(s)
	_check(s.coins==coins+s.current.recipe.price and s.current.stars()==1,"no tips")
	_until(s,2,"pass")
	var other: int = menu.waiting(2).filter(func(n: int) -> bool: return n!=2)[0]
	var before:=s.coins
	_check(s.attempt("hand",other)=="wrong_guest" and s.coins==before and _copy(s),"wrong guest")
	_check(s.attempt("deliver",1)=="invalid","cannot seat takeaway guest at service")
	_until(s,3,"make","ice")
	_check(s.attempt("scoop")=="measure" and s.attempt("confirm")=="portion_error","one scoop short")
	_check(s.current.phase=="make" and s.current.full() and s.current.work.count==1 and _copy(s),"incorrect measure stays on the counter")
	for _i in range(2): s.attempt("scoop")
	_check(s.attempt("remove")=="less" and s.attempt("confirm")=="done","adjust on tray")
	var raw := s.pack().duplicate(true)
	raw.current.foot=[-10,22]
	_check(not s.restore(raw),"invalid geometry")
	raw = s.pack().duplicate(true)
	raw.current.index=900
	_check(not s.restore(raw),"invalid job")

func _motion() -> void:
	var spots := FloorPlan.shelves()
	_check(spots.size()==9,"8 cabinets + bench")
	for spot: Dictionary in spots:
		_check(FloorPlan.nearest(spot.at,spots)==spot.id and FloorPlan.valid(spot.at,true),"reachable")
	var p := FloorPlan.CREW
	for axis in [Vector2(-1,-1),Vector2.DOWN,Vector2.RIGHT,Vector2.UP,Vector2.LEFT]:
		for i in range(100):
			p=FloorPlan.walk(p,axis,.085,false)
			_check(FloorPlan.valid(p,false),"clipped at planters")

func _monitor() -> void:
	var s := CafeShift.new(menu)
	_check(s.attempt("notes")=="invalid","only assigned employees")
	_until(s,0,"walk")
	_check(s.attempt("use","screen")=="far","no remote note")
	_check(s.attempt("notes")=="to_screen" and s.current.target()=="screen","directions")
	_travel(s.current,"screen")
	_check(s.attempt("use")=="read" and s.current.target()=="tea","back to the tea station")
	_until(s,0,"stock")
	_act(s)
	var prev := s.current.foot
	var tray := s.current.tray.duplicate()
	_check(s.attempt("notes")=="to_screen" and _copy(s),"park tray")
	_travel(s.current,"screen")
	_check(s.attempt("use")=="read" and _copy(s),"stock trip persists")
	_travel(s.current,"tea")
	_check(s.attempt("use")=="resumed" and s.current.foot==prev and s.current.tray==tray,"exact stock resume")
	_until(s,0,"make","ice")
	_check(s.attempt("scoop")=="measure","custom ice on first drink")
	_check(s.attempt("notes")=="to_screen","leave bench")
	_check(s.attempt("confirm")=="invalid" and s.attempt("use","screen")=="far","no remote actions")
	_travel(s.current,"screen")
	_check(s.attempt("use")=="read" and s.current.work.count==1 and _copy(s),"partial dose persists")
	_travel(s.current,"tea")
	_check(s.attempt("use")=="resumed" and s.attempt("confirm")=="done","complete from existing dose")
	_until(s,1,"walk")
	s.attempt("second")
	_until(s,2,"make","bake")
	s.attempt("heat")
	_check(s.attempt("notes")=="to_screen","oven trip")
	s.tick(.2,false)
	_check(s.current.work.ms==200 and _copy(s),"oven runs on trip")
	s.attempt("swap")
	_check(s.current.number==1 and s.partner.phase=="review","per-ticket trip")
	s.attempt("swap")
	_travel(s.current,"screen")
	_check(s.attempt("use")=="read" and _copy(s),"two tabs")
	_travel(s.current,"oven")
	_check(s.attempt("use")=="resumed" and s.current.work.heating,"return to hot oven")

func _second_miss() -> void:
	var s:=CafeShift.new(menu)
	s.stock.remaining.merge(s.stock.requirements(0),true)
	_until(s,0,"make","ice")
	var reserved:=s.stock.remaining.duplicate()
	var tray:=s.current.tray.duplicate()
	for id: String in tray:_check(reserved[id]==0,"last portion allocated "+id)
	_check(s.attempt("scoop")=="measure","initial scoop")
	for i in range(2):
		_check(s.attempt("scoop")=="measure","add one scoop")
		_check(s.attempt("confirm")=="portion_error" and s.current.portion_misses==i+1,"count confirmed mistakes")
		_check(s.current.needs_help()==(i==1) and s.current.tray==tray,"suggest the physical monitor only from second miss")
		_check(not s.current.has_measure_note(),"no amount before the reader")
		_check(s.current.phase=="make" and s.current.work.count==2+i and s.stock.remaining==reserved and s.current.extra_needed.is_empty(),"keep the last serving")
		var restored:=CafeShift.new(menu)
		_check(restored.restore(JSON.parse_string(JSON.stringify(s.pack()))) and restored.current.needs_help()==(i==1),"reload a missed dose")
		s=restored
	_check(s.attempt("notes")=="to_screen" and s.current.target()=="screen","show directions")
	_check(s.attempt("use","screen")=="far" and s.current.needs_help(),"do not read remotely")
	_travel(s.current,"screen")
	_check(s.attempt("use","screen")=="read" and not s.current.needs_help(),"read the ticket")
	_travel(s.current,"tea")
	_check(s.attempt("use")=="resumed" and s.current.phase=="make" and s.current.tray==tray and s.current.work.count==3,"return to the actual measure")
	_check(s.current.has_measure_note() and s.attempt("confirm")=="portion_error" and not s.current.needs_help() and s.current.has_measure_note(),"keep the reminder through further mistakes")
	s=_branch(s)
	_check(s.current.has_measure_note() and s.current.work.count==3,"resume the correction after a reload")
	_check(s.attempt("remove")=="less" and s.attempt("remove")=="less" and s.attempt("confirm")=="done" and _copy(s),"retry with correct amount")
	_check(not s.current.has_measure_note(),"note retires at the next step")
	_check(s.stock.remaining==reserved and not s.current.rush and s.current.deduction()==0,"no loss or rush charge for correcting ice")
	_until(s,1,"walk")
	_check(not s.current.needs_help() and s.current.portion_misses==0,"new customer is independent")

func _dining() -> void:
	var s:=CafeShift.new(menu)
	_until(s,0,"assign")
	_check(s.attempt("assign","sua")=="invalid","ask for service before assigning")
	_check(s.attempt("service")=="seated" and s.attempt("service")=="invalid","one reservation")
	_check(s.attempt("clean",1)=="invalid" and s.room.reserved(s.current),"do not clean occupied table")
	_until(s,0,"receipt")
	_check(s.room.status(1)=="eating","guest drinking")
	var concurrent:=DiningRoom.new()
	var second:=CounterTicket.new(menu,1)
	concurrent.reserve(s.current)
	concurrent.record(s.current,30)
	concurrent.reserve(second)
	concurrent.record(second,30)
	_check(concurrent.status(1)=="eating" and concurrent.status(2)=="eating","another purchase cannot evict an eating guest")
	concurrent.advance(DiningRoom.EAT_MS,2)
	_check(concurrent.dirty()==2 and concurrent.unpaid()==16,"grace starts when guests leave")
	for i in range(80):s.tick(.25,false)
	_check(s.room.status(1)=="dirty" and _copy(s),"guest left table")
	var cash:=s.coins
	_check(s.attempt("clean",1)=="cleaned" and s.attempt("clean",1)=="invalid" and s.coins==cash,"clean once")
	_until(s,1,"receipt")
	for i in range(80):s.tick(.25,false)
	_until(s,5,"receipt")
	_check(s.room.penalties>=DiningRoom.FEE and s.room.dirty()>0,"neglected table has one charge")
	_check(_act(s)=="dusk" and s.room.closing==1 and _copy(s),"dusk when last guest leaves")
	_check(s.attempt("close_day")=="invalid","must visit the computer")
	for i in range(80):
		if s.stock.phase=="sent":break
		_buy(s)
	var before:=s.coins
	var owed:=s.room.unpaid()
	_check(owed>0 and s.attempt("close_day")=="closed" and s.coins==before-owed and _copy(s),"closing settlement")
	_check(s.attempt("close_day")=="invalid" and s.coins==before-owed,"cannot bill twice")
	_sleep(s,true)
	_check(s.attempt("next_day")=="morning" and s.night.equipped.rug=="rug-paw" and s.room.day==2 and s.room.capacity()==4 and s.room.dirty()==0 and _copy(s),"fresh seats next day")
	_check(menu.size_for(0)==6 and menu.size_for(6)==7 and menu.size_for(13)==8,"busier days")
	for n in range(1000):
		_check(menu.turn(n)>0 and menu.turn(n)<=menu.size_for(n) and menu.last(n)==(menu.day(n+1)!=menu.day(n)),"day progression")

func _sequence() -> void:
	for n in range(menu.data.visits.size()*2):
		var recipe:=menu.menu(n)
		var actions:=menu.tasks(n)
		var ids:=actions.map(func(step: Dictionary) -> String:return step.job)
		var bins: Array=[]
		var cursor:=CounterTicket.new(menu,n)
		for ix in range(actions.size()):
			var step: Dictionary=actions[ix]
			if step.has("bin") and not bins.has(step.bin):bins.append(step.bin)
			_check(step.vessel in menu.data.vessels,"named vessel")
			cursor.open_task(ix)
			var w:=cursor.work
			if w.method!="pulse":_check(w.act("release")!="done","cannot skip a step")
			if w.portions:_check(w.goal<=w.capacity() and w.goal>0,"possible dose")
		_check(CounterTicket.subset(recipe.needs,bins) and bins.size()==recipe.needs.size(),"no unused stock")
		if recipe.zone=="ice":
			_check(ids.find("ice")<ids.find("lid") and ids.find("lid")<ids.find("blend") and ids.find("unlid")==ids.find("blend")+1 and ids.find("decant")==ids.find("unlid")+1,"load ice then lock then blend then pour")
			_check(actions.slice(0,ids.find("lid")).size()>=3 and actions.slice(0,ids.find("lid")).all(func(a: Dictionary) -> bool: return a.vessel in ["blender","board"]),"ingredients in blender")
		if "shake" in ids:_check(ids.find("cap")<ids.find("shake") and ids.find("shake")<ids.find("open") and ids.find("open")<ids.find("serve"),"sealed shaker")
		if "pearls" in ids:_check(ids.find("pearls")>ids.find("shake") and ids.find("pearls")<ids.find("serve"),"boba goes in serving cup")
		if "art" in ids:_check(ids.find("steam")<ids.find("milk") or "oats" in ids,"steam milk before latte art")
		if "bake" in ids:_check(ids.find("preheat")<ids.find("oven_in") and ids.find("oven_in")<ids.find("bake"),"oven sequence")
		if "fill" in ids:_check(ids.find("rest")<ids.find("fill"),"cool before piping")

func _purchasing() -> void:
	var s:=CafeShift.new(menu)
	_until(s,5,"receipt")
	_act(s)
	_check(s.attempt("computer")=="invalid" and s.attempt("submit")=="invalid","no remote purchase")
	_check(s.attempt("warehouse")=="warehouse" and s.attempt("sit")=="invalid","walk to the chair")
	_check(_buy(s)=="seated_desk" and s.stock.near_desk() and _copy(s),"sit first")
	_check(s.attempt("computer")=="computer" and _copy(s),"open computer")
	_check(s.attempt("less_pack","mango")=="invalid" and s.attempt("add_pack","made_up")=="invalid","no negative or fake stock")
	_check(s.attempt("add_pack","mango")=="adjusted" and _copy(s),"save unsubmitted basket")
	var mango:int=s.stock.remaining.mango
	_check(s.attempt("add_pack","ice")=="adjusted","keep the cold bar open")
	var cash:=s.coins
	_check(s.attempt("check_order")=="check_order" and s.attempt("revise")=="computer" and s.coins==cash,"change mind")
	_check(s.attempt("check_order")=="check_order" and s.stock.deficit()>0,"under-order explicit warning")
	_check(s.attempt("submit")=="ordered" and s.coins==cash-int(s.stock.goods.mango.price)-int(s.stock.goods.ice.price) and _copy(s),"one payment")
	_check(s.attempt("submit")=="invalid" and s.stock.remaining.mango==mango,"no double pay and no early delivery")
	_check(s.attempt("close_day")=="closed" and _copy(s),"cash accounts for supplier")
	_sleep(s,false)
	_check(s.attempt("next_day")=="morning" and s.stock.remaining.mango==mango+int(s.stock.goods.mango.pack) and s.stock.remaining.ice==int(s.stock.goods.ice.pack) and _copy(s),"delivered once, old ice melted")
	_check(s.attempt("next_day")=="invalid","no second delivery")
	_check(_act(s)=="visit" and s.attempt("recommend",s.current.guest.dish)=="sold_out" and _copy(s),"order detects shortfall")
	var opts:=s.stock.alternatives(s.current)
	_check(not opts.is_empty() and opts[0]=="peach" and s.attempt("substitute",s.current.guest.dish)=="invalid","another cold fruit tea first")
	_check(s.attempt("substitute","black")=="invalid","no hot coffee for an iced tea order")
	var copy:=CafeShift.new(menu)
	_check(copy.restore(JSON.parse_string(JSON.stringify(s.pack()))),"alternate branch")
	var previous:=s.stock.remaining.duplicate()
	var value:=s.coins
	if not opts.is_empty():
		var id:String=opts[0]
		var used:=s.stock.requirements(6,id)
		_check(s.attempt("substitute",id)=="substituted" and _copy(s),"change stations and recipe")
		for k:String in used:_check(s.stock.remaining[k]==previous[k]-used[k],"allocated once")
		_until(s,6,"receipt")
		_check(s.history.front().dish==id and s.history.front().cut==8 and s.current.stars()==1 and s.stock.reviews==1 and s.coins==value+s.current.recipe.price-8 and _copy(s),"one star and discount")
		_until(s,7,"talk")
		_check(_copy(s),"substitution persists in ledger")
	for k:String in copy.stock.remaining:copy.stock.remaining[k]=0
	_check(copy.stock.alternatives(copy.current).is_empty(),"nothing available")
	_check(copy.attempt("express")=="express" and _copy(copy),"emergency supply")
	_until(copy,6,"receipt")
	_check(copy.current.stars()==2 and copy.history.front().cut==12 and _copy(copy),"emergency cost paid on delivery")
	for i in range(35):
		var pan:=PantryStock.new(menu)
		pan.plan(2)
		pan.phase="computer"
		_check(pan.adjust("blueberry",1,i)=="invalid","no early purchase")
		_check(pan.adjust("dairy",1,i)==("too_dear" if i<9 else "adjusted"),"budget guard")
		_check(pan.cost(pan.basket)<=i,"no overdraft")

func _shortage_advice() -> void:
	# Day one's toast and butter cake share a kitchen. With the bread
	# missing, there is exactly one other unlocked pastry.
	var day:=CafeShift.new(menu)
	_until(day,2,"talk")
	for id: String in menu.unlocked_goods(1):day.stock.remaining[id]=1000
	day.stock.remaining.bread=0
	var declined:=_branch(day)
	var t:=day.current
	_check(t.guest.dish=="toast" and day.attempt("recommend","toast")=="sold_out","toast unavailable")
	var before:=day.stock.remaining.duplicate()
	_check(day.stock.alternatives(t)==["butter"],"only another unlocked pastry")
	_check(day.attempt("substitute","black")=="invalid" and day.attempt("substitute","croissant")=="invalid","no drink or locked pastry")
	_check(day.stock.remaining==before and _copy(day),"invalid advice costs nothing")
	_check(declined.attempt("recommend","butter")=="declined" and declined.attempt("recommend","toast")=="sold_out","guest already said no")
	declined=_branch(declined)
	_check(declined.stock.alternatives(declined.current).is_empty() and declined.attempt("substitute","butter")=="invalid","do not repeat a declined cake")
	_check(declined.attempt("express")=="express" and declined.current.guest.dish=="toast" and _copy(declined),"rush still delivers original")
	# A legacy save can be resumed even after the bar stops making this
	# offer. Simulate the old allocation and restore at each stage.
	var old:=_branch(day)
	old.current.substitute("black")
	old.stock._collect(old.stock.requirements(2,"black"))
	old.current.shortage=false
	old.current.phase="assign"
	old=_branch(old)
	_until(old,2,"make")
	old=_branch(old)
	_until(old,2,"receipt")
	_check(old.history[0].dish=="black" and old.history[0].coins==8 and _copy(old),"legacy pastry-to-drink receipt")
	_act(old)
	_check(_copy(old),"old swap stays in ledger")
	var balance:=day.coins
	var seq:=day.sequence
	_check(day.attempt("substitute","butter",seq)=="substituted" and _copy(day),"accept a cake instead")
	_check(day.attempt("substitute","butter",seq)=="stale" and day.attempt("express")=="invalid","one decision per shortage")
	var need:=day.stock.requirements(2,"butter")
	for id: String in before:
		_check(day.stock.remaining[id]==before[id]-need.get(id,0),"single replacement allocation "+id)
	day=_branch(day)
	_until(day,2,"make","bake")
	_check(day.attempt("heat")=="started","replacement in oven")
	day.tick(.2,false)
	day=_branch(day)
	_check(day.current.work.heating and day.current.guest.dish=="butter" and day.current.jobs==menu.served_tasks(2,"butter"),"replacement bake resumed")
	_until(day,2,"receipt")
	_check(day.coins==balance+20-day.history[0].fee and day.stock.reviews==1 and day.stock.discounts==8 and day.streak==0,"replacement bill and one review")
	_check(day.history[0].dish=="butter" and day.history[0].stars==1 and day.records.butter==1 and not day.records.has("toast") and _copy(day),"record only the cake served")
	var forged:=day.pack()
	forged.current.alternate="black"
	_check(not CafeShift.new(menu).restore(forged),"different dish on receipt")
	_act(day)
	_check(_copy(day),"cake persisted after next customer")
	# A stalled cold bar should not switch tea to hot coffee.
	var no_ice:=PantryStock.new(menu)
	var order:=CounterTicket.new(menu,6)
	no_ice.remaining.ice=0
	_check(no_ice.alternatives(order).is_empty(),"no warm substitute for an iced order")

func _ruin_toast(s: CafeShift) -> void:
	_until(s,2,"make","bake")
	_check(s.attempt("heat")=="started","put the batch in the oven")
	while s.current.work.running():s.tick(.25,false)
	_check(s.attempt("heat")=="burnt" and s.current.phase=="stock","remove burnt batch")

func _remake_pair() -> void:
	# Order 1 already owns its supplies. The second order has one loaf
	# and only 7 g of spare butter after its first serving is reserved.
	var s:=CafeShift.new(menu)
	_until(s,1,"walk")
	var partner:=s.current.pack().duplicate(true)
	var balance:=s.coins
	_check(s.attempt("second")=="second","two independent workstations")
	var needs:=s.stock.requirements(2)
	s.stock.remaining.merge(needs,true)
	s.stock.remaining.bread+=1
	s.stock.remaining.butter+=7
	var empty:=s.stock.remaining.duplicate()
	for id: String in needs:empty[id]=0
	for i in range(6):
		_ruin_toast(s)
		var expected: Dictionary={"butter":15} if i==0 else {"bread":1,"butter":22}
		_check(s.current.extra_needed==expected and s.current.tray==["honey"],"only the missing grams, sealed honey stays")
		_check(s.stock.remaining==empty and s.coins==balance and s.stock.discounts==0,"no restock debt, no shelf duplicates")
		_check(s.partner.pack()==partner and _copy(s),"other ticket intact")
		_check(s.attempt("swap")=="swapped" and s.current.pack()==partner,"switch with pending supplies")
		s=_branch(s)
		_check(s.attempt("top_up")=="invalid" and s.attempt("swap")=="swapped","supplies follow the ticket")
		var revision:=s.sequence
		_check(s.attempt("top_up",null,revision)=="restocked","accept replacement")
		_check(s.attempt("top_up",null,revision)=="stale" and s.attempt("top_up")=="invalid","cannot accept twice")
		_check(s.current.deduction()==12 and s.coins==balance and s.stock.remaining==empty,"one fee due only on delivery")
		if i==0:
			_check(s.current.tray==["honey","butter"] and not s.current.full(),"collect the reserved bread separately")
			_travel(s.current,"bench")
			_check(s.attempt("use")=="missing","cannot bake without bread")
		else:_check(s.current.full(),"sufficient replacement on tray")
		s=_branch(s)
	_until(s,2,"carry")
	_check(_act(s)=="stored" and s.current.pack()==partner,"other employee keeps the original order")
	_until(s,1,"receipt")
	_check(s.history[0].cut==0 and s.history[0].stars==3,"first order keeps its rating and earnings")
	_until(s,2,"receipt")
	_check(s.history[0].cut==12 and s.history[0].stars==2 and s.stock.discounts==12,"one fee after six failed batches")
	_check(s.stock.remaining==empty and s.coins==balance+s.history[0].coins+s.history[1].coins-s.history[0].fee-s.history[1].fee and _copy(s),"pair total and persistent inventory")

func _remake_substitute() -> void:
	var s:=CafeShift.new(menu)
	_until(s,2,"talk")
	var available:=s.stock.requirements(2,"butter")
	s.stock.remaining.merge(available,true)
	s.stock.remaining.bread=0
	_check(s.attempt("recommend","toast")=="sold_out" and s.attempt("substitute","butter")=="substituted","offer the last batch of butter cake")
	var balance:=s.coins
	for i in range(3):
		_ruin_toast(s)
		_check(s.current.extra_needed==available and s.current.tray.is_empty(),"all cake ingredients in the oven")
		_check(s.attempt("top_up")=="restocked" and s.current.full() and s.coins==balance,"receive cake supplies")
		s=_branch(s)
	_until(s,2,"receipt")
	var row: Dictionary=s.history.front()
	_check(row.dish=="butter" and row.cut==20 and row.stars==1 and s.stock.discounts==20 and s.stock.reviews==1,"one discount and one rush fee")
	_check(row.coins==8 and s.coins==balance+8-row.fee and _copy(s),"minimum net sale after replacement")
	var receipt:=CafeOrder.new()
	receipt.m=menu
	receipt.t=s.current
	var ledger:=CafeBooks.new()
	ledger.m=menu
	var lang:=menu.language
	for language in [0,1]:
		menu.language=language
		var clean:=row.duplicate()
		clean.fee=0
		var line:=receipt._receipt_changes(clean)
		_check(line==menu.text("Đổi món −8 · Mua bù −12","Swap −8 · Rush −12"),"separate refund and urgent supply")
		clean.fee=16
		clean.bonus=CounterData.BONUS
		_check(receipt._receipt_changes(clean)==menu.text("Khay đôi +%d · ","Pair +%d · ")%CounterData.BONUS+line+menu.text(" · Bàn bẩn −16"," · Cleaning −16"),"include pair and cleaning in addition to both deductions")
		var entries:=ledger._sale_lines(clean)
		_check(entries[-3][1]==-8 and entries[-2][1]==-12 and entries[-1][1]==-16,"journal breaks down all charges")
		clean.cut=15
		clean.bonus=0
		clean.fee=0
		_check(receipt._receipt_changes(clean)==menu.text("Đổi món −8 · Mua bù −7","Swap −8 · Rush −7"),"use only the charged part after the sale floor")
	menu.language=lang
	receipt.free()
	ledger.free()

func _stock_math() -> void:
	var pan:=PantryStock.new(menu)
	_check(menu.unlocked_goods(menu.last_launch).size()==menu.supplies.size(),"full pantry at last unlock")
	_check(menu.unlocked_goods(10000)==menu.unlocked_goods(menu.last_launch),"stable late menu")
	_check(pan.requirements(0,"heart-latte")=={"beans":18,"dairy":120},"one shot, one pitcher")
	_check(pan.requirements(0,"oat-latte")=={"beans":18,"oats":120},"one oat pitcher")
	_check(pan.requirements(0,"mocha").cream==60,"whipping and piping never double charge")
	_check(pan.requirements(0,"croissant").egg==1,"egg wash uses same egg")
	_check(pan.requirements(0,"caramel-coffee").caramel==25,"coffee sauce plus drizzle")
	_check(pan.requirements(0,"caramel-boba").caramel==10,"coat only")
	_check(pan.requirements(0,"yogurt-berry").berry==80,"purée and fresh berry")
	_check(pan.requirements(0,"berry").berry==60,"three fresh berries")
	for recipe: String in ["berry","caramel-coffee","mocha"]:
		var t:=CounterTicket.new(menu,130)
		t.substitute(recipe)
		var job: String={"berry":"garnish","caramel-coffee":"ice","mocha":"cream"}[recipe]
		var index:=t.jobs.find_custom(func(a: Dictionary)->bool:return a.job==job)
		t.open_task(index)
		t.work.count=2
		var before: Dictionary={}
		for k: String in pan.goods:pan.remaining[k]=1000
		before=pan.remaining.duplicate()
		pan.replace_waste(t,t.work)
		if recipe=="berry":_check(before.berry-pan.remaining.berry==40,"two berries wasted, not two packs")
		if recipe=="caramel-coffee":
			_check(before.caramel-pan.remaining.caramel==15,"unopened topping saved")
			_check(before.ice-pan.remaining.ice==90 and pan.remaining.cream==before.cream,"only used ingredients wasted")
		if recipe=="mocha":_check(before.cream-pan.remaining.cream==60,"already whipped cream is a single batch")
	pan=PantryStock.new(menu)
	for d in range(2,92):
		pan.plan(d)
		pan.phase="computer"
		var total:=pan.short_cost()
		for id: String in pan.needs_list():
			var packs:=pan.target(id)
			_check(not pan.goods[id].overnight and pan.carried(id)==0 or pan.goods[id].overnight,"fresh on arrival")
			for i in range(packs):
				_check(pan.balance(id)<0 and pan.adjust(id,1,total)=="adjusted","buy whole packs within forecast")
			_check(pan.balance(id)>=0 and pan.balance(id)<pan.goods[id].pack,"smallest sufficient order")
		_check(pan.short_cost()==0 and pan.deficit()==0 and pan.cost(pan.basket)==total,"accurate supplier estimate")
		_check(pan.next_step("check_order",total)=="check_order" and pan.next_step("submit",total)=="ordered","submit forecast")
		pan.receive()
		for n in range(menu.first(d),menu.first(d+1)):
			var ticket:=CounterTicket.new(menu,n)
			_check(pan.reserve(ticket)=="accepted","forecast supports each guest on day "+str(d))

func _audit_coverage(st: PantryStock,d: int) -> int:
	var saved:=st.pack()
	var forecast:=st.coverage()
	var short: Dictionary={}
	var portions:=0
	var ready:=0
	var seen: Dictionary={}
	for row: Dictionary in forecast.rows:
		_check(not seen.has(row.dish) and row.total>0,"one line per forecast dish")
		seen[row.dish]=true
		_check((row.ready==row.total)==row.short.is_empty(),"complete line has no gap")
		_check((st.dish_gap(row.dish)=="")==row.short.is_empty(),"first missing bin")
		var gap:=st.dish_gap(row.dish)
		if gap!="":
			var next:=st.dish_gap(row.dish,gap)
			_check(next!=gap and (row.short.size()==1 and next=="" or row.short.has(next)),"cycle restricts to the current dish")
		for id: String in row.short:
			_check(row.short[id]>0 and id in menu.data.barMenu[row.dish].needs,"real missing supply")
			short[id]=int(short.get(id,0))+int(row.short[id])
		ready+=int(row.ready)
		portions+=int(row.total)
	_check(portions==menu.first(d+1)-menu.first(d) and portions==forecast.total,"every tomorrow order counted once")
	_check(ready==forecast.ready and ready<=portions,"complete portions counted once")
	for id: String in st.goods:
		_check(short.get(id,0)==maxi(0,-st.balance(id)),"portion shortages explain entire deficit for "+id)
	_check(st.dish_gap("missing")=="","invalid selection cannot point at a bin")
	_check(st.pack()==saved,"forecast never changes cash, stock or the order")
	return ready

func _stock_coverage() -> void:
	for d in [2,3,5,8,13,18,26,43,84]:
		var st:=PantryStock.new(menu)
		st.phase="computer"
		# Perishables left over tonight must not cover tomorrow's meals.
		for id: String in st.goods:
			if not st.goods[id].overnight:st.remaining[id]=999999
		st.plan(d)
		var ready:=_audit_coverage(st,d)
		var before:=st.coverage()
		_check(st.adjust("ice",1,0)=="too_dear" and st.coverage()==before,"failed purchase leaves forecast alone")
		var last:=""
		for id: String in st.needs_list():
			for i in range(st.target(id)):
				_check(st.adjust(id,1,999999)=="adjusted","add a single pack")
				var count:=_audit_coverage(st,d)
				_check(count>=ready,"ordering more cannot reduce coverage")
				ready=count
				last=id
		_check(ready==d+5 and st.coverage().ready==st.coverage().total,"complete forecast on day "+str(d))
		_check(st.adjust(last,-1,999999)=="adjusted" and _audit_coverage(st,d)<ready,"shortfall reappears on removal")
		_check(st.adjust(last,1,999999)=="adjusted","restore missing pack")
		var copy:=PantryStock.new(menu)
		var room:=DiningRoom.new()
		room.day=d-1
		room.closing=1
		st.foot=PantryStock.DESK
		_check(copy.restore(st.pack(),room,999999) and copy.coverage()==st.coverage(),"rebuild after reloading day "+str(d))
		_check(st.next_step("check_order",999999)=="check_order" and st.next_step("submit",999999)=="ordered","confirm order")
		st.receive()
		for n in range(menu.first(d),menu.first(d+1)):
			_check(st.reserve(CounterTicket.new(menu,n))=="accepted","forecast covers real ticket "+str(n))

func _servings() -> void:
	var glass:=DrinkGlass.new()
	var pose:=PrepPose.new()
	pose.measuring=false
	for i in range(350):
		var jobs:=menu.tasks(i)
		glass.plan(jobs)
		var totals: Dictionary={}
		for ix in range(jobs.size()):
			var step: Dictionary=jobs[ix]
			var v: String=step.vessel
			if v not in DrinkGlass.LEVELS:continue
			var height:=glass.heights[ix]
			if step.job in PrepPaint.LIQUIDS and step.job!="cream":
				_check(height>.001,"room for "+step.job+" on "+str(i))
			if height>0:totals[v]=totals.get(v,0.0)+height
		for v: String in totals:
			_check(absf(totals[v]-DrinkGlass.LEVELS[v])<.0001,"layers leave headroom "+v)
	for size: Vector2 in [Vector2(70,150),Vector2(76,164),Vector2(86,173)]:
		pose.radius=size.x
		pose.depth=size.y
		for n in range(1,9):
			for level: float in [0.0,.1,.45,.85]:
				var points: Array[Vector2]=[]
				for j in range(n):
					var cube:=DrinkGlass.piece_position(pose,"ice",j,-size.y*level,n)
					_check(cube.y<=-13 and cube.y>=-size.y+16 and absf(cube.x)<=size.x*.54,"cube within cup")
					for point: Vector2 in points:_check(point.distance_to(cube)>21,"no duplicate cube slot")
					points.append(cube)
	for i in range(101):
		var mat:=Transform2D.IDENTITY
		var poly:=PourProfile.section(mat,64,108)
		var fill:=i*.01
		_check(absf(PourProfile.volume_at(fill)-PourProfile.area(PourProfile.clip(poly,-108*fill))/PourProfile.area(poly))<.0001,"match the graduation before tilting")
		for taper: float in [.76,.77,1.0]:
			_check(absf(PourProfile.height_at(PourProfile.volume_at(fill,taper),taper)-fill)<.00001,"same amount in a tapered cup")
	for dry in [false,true]:
		for n in range(1,9):
			var old:=0.0
			for frame in range(101):
				var occupied:=DrinkGlass.entering(n,frame*.01,dry)
				_check(occupied>=old and occupied<=n,"continuous displacement")
				old=occupied
			for j in range(n):
				var at:=PrepPose.drop_window(j,n,true).y if dry else DrinkGlass.arrival(j,n)
				if not dry:
					_check(DrinkGlass.transferred(n,at-.0001)==j and DrinkGlass.transferred(n,at)==j+1,"one time handover")
				var contact:=Vector2.ZERO
				for frame in [-.00001,0.0,.00001]:
					glass.ice_stack=DrinkGlass.entering(n,at+frame,dry)
					glass.level=.04+.75*glass.ice_stack/n
					var cube:=glass.landing(pose,"ice",j)
					_check(cube.y<=-13 and cube.y>=-pose.depth+16,"fall targets stay within glass")
					if frame!=-.00001:_check(cube.distance_to(contact)<.05,"no jump on impact")
					contact=cube

func _rest_timers() -> void:
	var stages: Dictionary={}
	for id: String in menu.data.dishes:
		for task: Dictionary in menu.tasks(0,id):
			if task.method!="steep" or task.job in stages:continue
			stages[task.job]=true
			for trained in [false,true]:
				var w:=RecipeStep.new(task,0,trained,menu,false)
				_check(w.act("heat")=="started" and w.running(),"start "+w.job)
				w.tick(w.low-1,false)
				_check(w.band()=="early" and w.act("heat")=="early" and w.running(),"too soon "+w.job)
				w.tick(200000,false)
				_check(not w.running(),"timer settles "+w.job)
				var save:=w.pack()
				if w.job in ["rise","proof","steep","melt"]:
					_check(w.band()=="late" and w.act("heat")==("strong" if w.job=="steep" else "over"),"active process expires "+w.job)
				else:
					_check(w.band()=="good" and w.act("heat")=="done","rested and ready "+w.job)
					save.ms=ceilf(w.cap)
					_check(w.unpack(save) and w.ms==w.target and w.act("heat")=="done","old cold batch can finish "+w.job)
	for job: String in RecipeStep.RESTS:_check(stages.has(job),"tested chilling stage "+job)

# Snapshots saved before pacing was revised had no duration field.
func _legacy_times() -> void:
	var cases:=0
	for id: String in menu.data.dishes:
		for task: Dictionary in menu.tasks(0,id):
			if task.method not in RecipeStep.TIMERS:continue
			for trained: bool in [true,false]:
				var w:=RecipeStep.new(task,0,trained,menu,false)
				var raw:=w.pack()
				raw.erase("duration")
				if w.job in RecipeStep.BATHS:
					_check(w.unpack(raw) and not w.heating and w.ms==0,"old placement starts a fresh bath")
					continue
				var former:=1150.0+minf(1200.0,w.goal*8.8)
				var slack:=former*(.205 if trained else .144)
				match w.method:
					"steep","oven":
						raw.heating=true
						former=task.prior_ms
						slack=(1060 if trained else 775) if w.method=="oven" else (820 if trained else 540)
					"press","pulse":
						former=1550 if w.job=="steam" else 1100
						slack=385 if trained else 275
				if w.job=="extract":
					former=2160
					slack=450 if trained else 336
				cases+=1
				for mark: float in [former*.41,former,former+slack+4]:
					raw.ms=roundi(mark)
					var band:="early" if mark<former else ("good" if mark==former or w.waiting else "late")
					_check(w.unpack(raw) and w.band()==band,"keep "+id+" "+w.job+" "+band)
					var current:=w.pack()
					var at:=w.ms
					_check(w.unpack(current) and absf(w.ms-at)<1.0 and w.band()==band,"import once "+id+" "+w.job)
					current.duration+=1
					_check(not w.unpack(current),"reject unknown duration")
	_check(cases>300,"legacy coverage includes complete menu")

# Sweep through the exact lip, base and intermediate levels in every vessel.
func _controlled_pours() -> void:
	var covered: Dictionary={}
	for id: String in menu.data.dishes:
		for task: Dictionary in menu.tasks(0,id):
			if task.method not in RecipeStep.TIMERS:continue
			for trained: bool in [true,false]:
				var w:=RecipeStep.new(task,0,trained,menu,false)
				var standard:=RecipeStep.new(task,0,trained,menu,false)
				if not w.can_feather():
					if w.method in ["steep","oven"]:
						w.act("heat")
						standard.act("heat")
					w.tick(810,true,.32)
					standard.tick(810,true)
					_check(w.pack()==standard.pack(),"fixed machine and cooking speed "+w.job)
					continue
				covered[w.job]=true
				var reach:=w.spout_delay()*1000.0
				for slice: int in [8,16,33,50,119,250]:
					w.ms=0
					w.begin_hold()
					var real:=0
					while real<725:
						var part:=mini(slice,725-real)
						w.tick(part,true,RecipeStep.SLOWEST)
						real+=part
					_check(is_equal_approx(w.ms,reach+500*RecipeStep.SLOWEST),"same fill at variable cadence "+w.job)
				_check(w.act("release")=="short","stop early "+w.job)
				var restored:=RecipeStep.new(task,0,trained,menu,false)
				_check(restored.unpack(w.pack()) and absf(restored.ms-w.ms)<.51,"keep partial fill "+w.job)
				var before:=restored.ms
				restored.begin_hold()
				restored.tick(reach,true,.5)
				_check(is_equal_approx(before,restored.ms),"no second dose while lifting "+w.job)
				restored.tick(200,true,.5)
				_check(is_equal_approx(before+100,restored.ms),"regrip at half speed "+w.job)
				restored.tick(restored.target-restored.ms,true)
				_check(restored.act("release")=="done","normal release after slowing "+w.job)
				w.begin_hold()
				w.tick(50000,true,0.0)
				_check(w.act("release")=="over","a lowered wrist still pours "+w.job)
	for job: String in RecipeStep.HAND_POURS:_check(covered.has(job),"test hand pour "+job)
	var shift:=CafeShift.new(menu)
	var current:=shift.current
	current.open_task(current.jobs.find_custom(func(step: Dictionary)->bool:return step.job=="water"))
	current.phase="make"
	var other:=CounterTicket.new(menu,0)
	other.open_task(other.jobs.find_custom(func(step: Dictionary)->bool:return step.job=="steep"))
	other.phase="make"
	shift.partner=other
	other.work.act("heat")
	for i in range(10):shift.tick(.1,true,false,false,RecipeStep.SLOWEST)
	_check(is_equal_approx(current.work.ms,225+775*RecipeStep.SLOWEST) and is_equal_approx(other.work.ms,1000),"second drink keeps brewing at full speed")

func _liquid_profiles() -> void:
	for i in range(1,1001):
		var contact:=i*.001
		for fill: float in [.0011,.01,.11,.44,.88,1.0]:
			var mid:=Vector2(-8-7*contact,-54+3*(1-fill))
			var lip:=CoffeeCounter.milk_spout(mid,sqrt(fill),contact)
			_check(Geometry2D.triangulate_polygon(lip).size()==3,"pitcher meniscus")
			var mat:=Transform2D(lerpf(-.08,-1.12,contact),Vector2(23,192))
			_check(Geometry2D.triangulate_polygon(mat*lip).size()==3,"pitcher tilted")
	for size: Vector3 in [Vector3(64,108,.76),Vector3(76,164,.76),Vector3(86,173,.76),Vector3(38,60,.77)]:
		var r:=size.x
		var h:=size.y
		for i in range(1001):
			var amount:=i*.001
			var mat:=Transform2D(PourProfile.tilt(r,h,amount,size.z),Vector2(119.6,-147.63))
			var section:=PourProfile.section(mat,r,h,size.z)
			var surface:=mat*Vector2(-r,-h)
			var liquid:=PourProfile.clip(section,surface.y)
			var ratio:=PourProfile.area(liquid)/PourProfile.area(section)
			_check(absf(ratio-amount)<.0001,"remaining volume "+str(amount))
			for y: float in [surface.y,section[2].y,section[1].y,section[3].y,surface.y-.00012,surface.y+.00012]:
				var polygon:=PourProfile.clip(section,y)
				if PourProfile.area(polygon)<.15:continue
				_check(Geometry2D.triangulate_polygon(polygon).size()==3*(polygon.size()-2),"valid fill "+str(polygon))
				for j in range(polygon.size()):
					_check(polygon[j].distance_to(polygon[j-1])>.0001,"unique corners")
