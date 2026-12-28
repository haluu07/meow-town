extends "res://tests/verify_logic.gd"
## An independent bill of materials for each menu item. Values are the price
## and raw g/ml/pieces, before personalisation. Do not derive these fixtures
## from the recipe JSON, from the contents of a drawer or from _usage().
const ORDERS:={
	"black":[16,{"beans":18}],
	"milk":[28,{"beans":18,"condensed":25,"ice":90}],
	"heart-latte":[35,{"beans":18,"dairy":120}],
	"coco-coffee":[41,{"beans":18,"condensed":20,"coco":65,"ice":90}],
	"mocha":[40,{"beans":18,"cocoa":10,"dairy":90,"cream":60}],
	"oat-latte":[43,{"beans":18,"oats":120}],
	"salt-coffee":[43,{"beans":18,"condensed":20,"ice":90,"cream":40,"salt":1}],
	"orange-espresso":[40,{"beans":18,"orange":125,"ice":90}],
	"vanilla-latte":[44,{"beans":18,"vanilla":15,"dairy":120}],
	"pandan-coffee":[49,{"beans":18,"dairy":110,"pandan":20,"ice":90}],
	"caramel-coffee":[54,{"beans":18,"caramel":25,"dairy":80,"ice":90,"cream":45,"cinnamon":3}],
	"peach":[24,{"leaves":5,"peach":60,"ice":45}],
	"lime-tea":[31,{"leaves":5,"passion":35,"lime":40,"ice":90}],
	"berry-tea":[33,{"leaves":5,"berry":60,"ice":90,"mint":2}],
	"boba":[38,{"leaves":5,"dairy":75,"sugar":15,"ice":90,"pearls":40}],
	"taro":[42,{"leaves":5,"taro":55,"dairy":90,"ice":90,"pearls":40}],
	"orange-jasmine":[39,{"jasmine":5,"orange":125,"ice":90}],
	"lychee-jasmine":[38,{"jasmine":5,"lychee":55,"sugar":10,"ice":90}],
	"sesame-boba":[48,{"leaves":5,"sesame":12,"dairy":80,"sugar":10,"ice":90,"pearls":40}],
	"jasmine-cream":[45,{"jasmine":5,"sugar":10,"ice":90,"cream":40,"salt":1}],
	"kumquat-oolong":[42,{"oolong":6,"honey":15,"kumquat":35,"ice":90}],
	"apple-oolong":[46,{"apple":85,"oolong":6,"cinnamon":3,"ice":90}],
	"plum-hibiscus":[47,{"plum":55,"hibiscus":5,"sugar":15,"ice":90}],
	"lychee-rose":[48,{"jasmine":5,"rose":15,"ice":90,"lychee":55}],
	"pineapple-jasmine":[42,{"pineapple":100,"jasmine":5,"ice":90}],
	"blueberry-soda":[45,{"blueberry":45,"lime":40,"sugar":10,"ice":90,"soda":150}],
	"melon-soda":[43,{"watermelon":125,"mint":2,"ice":90,"soda":150}],
	"dragon-soda":[46,{"dragon":85,"rose":15,"ice":90,"soda":150}],
	"caramel-boba":[51,{"oolong":6,"dairy":75,"ice":90,"caramel":10,"pearls":40}],
	"matcha":[34,{"powder":3,"ice":90,"dairy":100}],
	"pink-matcha":[42,{"powder":3,"berry":60,"ice":90,"dairy":85}],
	"coco-matcha":[41,{"powder":3,"ice":90,"coco":65,"cream":60}],
	"warm-matcha":[37,{"powder":3,"honey":15,"dairy":120}],
	"oat-matcha":[45,{"powder":3,"ice":90,"oats":100}],
	"mango-matcha":[46,{"powder":3,"mango":80,"ice":90,"dairy":100}],
	"rose-matcha":[55,{"powder":3,"rose":15,"dairy":100,"ice":90}],
	"mango-ice":[34,{"mango":80,"coco":65,"ice":90}],
	"berry-ice":[36,{"dairy":85,"berry":60,"ice":90,"cream":60}],
	"cocoa-ice":[38,{"dairy":90,"cocoa":20,"ice":90,"cream":60}],
	"banana-ice":[35,{"banana":80,"dairy":90,"honey":15,"ice":90}],
	"avocado-ice":[43,{"avocado":125,"dairy":80,"condensed":20,"ice":90}],
	"yogurt-berry":[42,{"yogurt":100,"dairy":50,"berry":80,"ice":90}],
	"lime-slush":[37,{"lime":40,"sugar":20,"ice":90,"mint":2}],
	"mango-yogurt":[41,{"mango":80,"yogurt":100,"dairy":50,"ice":90}],
	"blueberry-ice":[54,{"dairy":65,"yogurt":100,"blueberry":45,"ice":90}],
	"pineapple-ice":[47,{"pineapple":100,"coco":80,"ice":90,"flakes":15}],
	"dragon-ice":[49,{"dragon":85,"dairy":60,"yogurt":100,"ice":90}],
	"melon-ice":[42,{"watermelon":125,"lime":40,"ice":90}],
	"toast":[23,{"bread":1,"butter":22,"honey":15}],
	"butter":[28,{"butter":22,"caster":20,"egg":1,"flour":80,"baking":3}],
	"croissant":[36,{"flour":100,"caster":10,"salt":2,"yeast":4,"dairy":50,"butter":44,"egg":1}],
	"banana":[30,{"banana":80,"butter":22,"egg":1,"flour":80,"baking":3}],
	"coconut":[33,{"egg":1,"coco":65,"caster":20,"flour":80,"baking":3,"cream":60,"flakes":15}],
	"berry":[36,{"flour":80,"butter":22,"egg":1,"cream":60,"berry":60}],
	"choux":[38,{"dairy":65,"butter":22,"flour":80,"egg":1,"cream":60}],
	"choco-cookie":[34,{"butter":22,"caster":20,"egg":1,"flour":80,"baking":3,"chips":60}],
	"orange-cake":[38,{"butter":22,"caster":30,"egg":1,"orange":125,"flour":80,"baking":3}]
}

# Independent of recipe implementation. Board fruit and cold garnishes
# remain usable when the contents of the kettle or oven are spoiled.
const HOT_BATCH:={
	"peach":["leaves"],"lime-tea":["leaves"],"berry-tea":["leaves"],
	"boba":["leaves"],"taro":["leaves"],"sesame-boba":["leaves"],
	"orange-jasmine":["jasmine"],"lychee-jasmine":["jasmine"],"jasmine-cream":["jasmine"],
	"lychee-rose":["jasmine"],"pineapple-jasmine":["jasmine"],"kumquat-oolong":["oolong"],
	"caramel-boba":["oolong"],"apple-oolong":["oolong","cinnamon"],"plum-hibiscus":["hibiscus"],
	"toast":["bread","butter"],"butter":["butter","caster","egg","flour","baking"],
	"croissant":["flour","caster","salt","yeast","dairy","butter","egg"],
	"banana":["banana","butter","egg","flour","baking"],
	"coconut":["egg","coco","caster","flour","baking"],"berry":["flour","butter","egg"],
	"choux":["dairy","butter","flour","egg"],"choco-cookie":["butter","caster","egg","flour","baking","chips"],
	"orange-cake":["butter","caster","egg","orange","flour","baking"]
}
const CUT_FRUIT:={"apple-oolong":"apple","plum-hibiscus":"plum","pineapple-jasmine":"pineapple"}
var remade:={}
var tested:={}
var inspected:=0
var actions:=0
var retries:=0
var restored:=0
var guests:=0
var counter:=PantryStock.new(menu)

func _expected(n: int,id: String,wishes: Dictionary) -> Dictionary:
	var bill: Dictionary=ORDERS[id][1].duplicate()
	var day:=menu.day(n)
	var size:=(n+day*7)%3
	if "ice" in bill:
		bill.ice=45*int(wishes.get("ice",1+size if day>1 else bill.ice/45))
	if "syrup" in wishes:bill.sugar=int(wishes.syrup)
	if "pearls" in wishes:bill.pearls=20*int(wishes.pearls)
	if day>=3 and "condensed" in bill:bill.condensed+=5*(size-1)
	if day>=4 and menu.data.barMenu[id].zone!="oven":
		for kind in ["dairy","oats","coco"]:
			if not kind in bill or id in ["heart-latte","mocha","warm-matcha","vanilla-latte","oat-latte"]:continue
			bill[kind]=10*(roundi(bill[kind]/10.0)+size-1)
	return bill


# An ingredient moved between tools must be the batch just prepared. Check
# the order, vessel, dose and action, even for repeated jobs within a recipe.
func _chain(id: String,jobs: Array,pattern: String) -> void:
	var from:=0
	for key in pattern.split(" ",false):
		var fields:=key.split("/")
		while from<jobs.size() and jobs[from].job!=fields[0]:from+=1
		_check(from<jobs.size(),id+" missing/out of sequence "+key+" in "+pattern)
		if from>=jobs.size():return
		var item: Dictionary=jobs[from]
		if fields.size()>1:_check(item.vessel==fields[1],id+" wrong vessel "+key)
		if fields.size()>2:_check(item.method==fields[2],id+" wrong action "+key)
		from+=1

func _process_order(n: int,id: String,jobs: Array,bill: Dictionary) -> void:
	var names: Array=jobs.map(func(step: Dictionary)->String:return step.job)
	var label:=id+" #"+str(n)+" "
	var measured:={}
	var liquids:={}
	var cream_used:=0
	var glass:=DrinkGlass.new()
	glass.plan(jobs)
	for i in range(jobs.size()):
		var job: Dictionary=jobs[i]
		var amount:=int(job.goal)*int(job.get("unit",1))
		var step:=RecipeStep.new(job,i,false,menu,job.manual)
		var trained:=RecipeStep.new(job,i,true,menu,job.manual)
		_check(job.vessel in menu.data.vessels and job.method!="" and step.goal>0,label+"station "+job.job)
		if job.has("bin"):_check(job.bin in bill,label+"unexpected supply "+job.bin)
		if step.method in RecipeStep.TIMERS:
			_check(step.target==trained.target and trained.low<=step.low and trained.high>=step.high,label+"specialist "+job.job)
			_check(step.target>=1500 and step.low>0 and step.low<=step.target and step.high>step.target,label+"timing "+job.job)
			if n==0:
				_reload_bands(label,step)
				_reload_bands(label,trained)
		if job.manual:
			_check(step.portions and step.goal<=step.capacity() and not measured.has(job.job),label+"achievable portion "+job.job)
			measured[job.job]=amount
			match step.job:
				"ice":_check(amount*45==bill.ice,label+"ice scoop = 45 g")
				"pearls":_check(amount*20==bill.pearls,label+"pearls = 20 g")
				"syrup":_check(amount==bill.sugar,label+"syrup = 5 ml per spoon")
				"garnish":_check(id=="berry" and amount*20==bill.berry,label+"whole berries")
				"milk","condense","oats","coconut":_check(amount==bill[job.bin],label+"actual graduated liquid")
				"cream":_check(amount>=25 and amount<=40,label+"cream portion")
				_:_check(false,label+"unknown custom step "+step.job)
		if job.method=="pour" or job.get("unit",1)>1:
			liquids[job.job]=amount
			if job.job in ["cream","saltfoam","fill"]:cream_used+=amount
		if job.job=="trim":
			var spare:=jobs.any(func(s: Dictionary)->bool:return s.job=="garnish" and s.bin==job.bin)
			_check(glass.fruit_pieces(job.bin)==job.goal+1-int(spare),label+"fruit set aside exactly once")
			_chain(label,jobs,"trim/board fruit")
		if job.job in ["garnish","petal","flake"]:
			_check(job.vessel in ["cup","plate"] and i>0,label+"finish on serving vessel")
			for action in ["serve","decant","matcha","sparkle","bake"]:
				_check(names.find(action)<i,label+"garnish after "+action)
	if bill.has("beans"):
		_chain(label,jobs,"beans/mill grind/mill prepare_filter filter level tamp/coffee/press wipe_rim mount extract/coffee/pour knock flush coffee")
		_check(liquids.extract==liquids.coffee and liquids.coffee==(60 if id=="black" else 40),label+"one matching extraction")
		_check(jobs[names.find("grind")].goal>=3,label+"grinding rhythm")
	if "jug" in names:
		var hot: String="oats" if id=="oat-latte" else "milk"
		_chain(label,jobs,"jug/jug/pour purge/jug steam/jug/press wipe_wand/jug swirl/jug "+hot+"/mug/pour")
		_check(liquids.jug==bill[jobs[names.find("jug")].bin] and liquids[hot]==liquids.jug-5,label+"single steamed pitcher")
		if "art" in names:_check(names.back()=="art" and jobs.back().method=="draw",label+"draw on finished foam")
	if "powder" in bill:
		_chain(label,jobs,"strain/tea/stroke warm/tea/pour whisk/tea/stroke matcha")
		_check(jobs[0].job=="strain" and jobs[0].goal==3 and jobs[2].goal>=6 and liquids.warm==60 and liquids.matcha==60,label+"sieve, warm, whisk, transfer")
		if "ice" in bill:_check(names.find("ice")<names.find("matcha"),label+"matcha top layer")
	if "leaves" in names:
		_chain(label,jobs,"leaves/pot water/pot/pour steep/pot/steep tea_filter/pot cool/pot/steep tea/shaker/pour")
		_check(liquids.water-liquids.tea in [10,15],label+"wet leaves retained")
		_check(jobs[names.find("steep")].goal>=5400 and jobs[names.find("cool")].goal>=4000,label+"tea time")
	if "soda" in bill:
		_chain(label,jobs,"fruit/cup mash/cup ice/cup sparkle/cup/pour lift/cup/stroke garnish/cup")
		for forbidden in ["shake","cap","blend","serve","steep"]:_check(not forbidden in names,label+"no "+forbidden)
		_check(liquids.sparkle==150,label+"cold soda added last")
	elif "leaves" in names or id=="coco-coffee":
		_chain(label,jobs,"ice/shaker cap/shaker/place shake/shaker/stroke open/shaker/place serve/cup/pour")
		_check(jobs[names.find("shake")].goal>=5 and names.count("serve")==1,label+"one shaken batch")
		for i in range(names.find("cap")+1,names.find("open")):_check(names[i]=="shake",label+"sealed lid")
		if "pearls" in bill:_chain(label,jobs,"open pearls/cup serve/cup")
	if menu.data.barMenu[id].zone=="ice":
		_chain(label,jobs,"ice/blender lid/blender/place blend/blender/pulse unlid/blender/place decant/cup/pour")
		_check(jobs[names.find("blend")].goal in [2,3] and names.count("decant")==1,label+"blender pulses")
		for i in range(names.find("lid")+1,names.find("unlid")):_check(names[i]=="blend",label+"closed blender")
	if "cream" in bill:
		_chain(label,jobs,"creamcup/bowl/pour froth/bowl/circle")
		_check(liquids.creamcup==bill.cream and cream_used>0 and cream_used<=bill.cream,label+"whipped once, used "+str(cream_used))
		for i in range(names.size()):
			if names[i] in ["cream","fill","saltfoam"]:_check(i>names.find("froth"),label+"pipe after whisking")
		if "salt" in bill:_chain(label,jobs,"creamcup pinch froth saltfoam")
	if menu.data.barMenu[id].zone=="oven":
		_chain(label,jobs,"preheat/oven/place oven_in/oven/place bake/oven/oven finish")
		_check(jobs[names.find("bake")].goal>=5800,label+"bake duration")
		if id!="toast":_chain(label,jobs,"bake rest/rack/steep finish")
		match id:
			"toast":_chain(label,jobs,"bread score butter bake finish honey pat")
			"croissant":_chain(label,jobs,"yeast milk knead rise chill roll laminate roll turn_fold rest_fold roll turn_fold rest_fold roll turn_fold rest_fold roll triangles fold proof crack beat_wash wash bake")
			"berry":_chain(label,jobs,"flour soften rub egg mix chill roll tart trim_shell fork chill_shell bake rest remove_pan finish cream garnish")
			"choux":_chain(label,jobs,"milk soften melt flour dry transfer coolpaste egg_paste mix pipe bake vent rest split fill finish")
			"coconut":_chain(label,jobs,"egg coconut flour fold_dry pan bake rest remove_pan layers cream sandwich cream season")
			"choco-cookie":_chain(label,jobs,"cream_butter egg flour baking chips fold_dry cold_cookie shape bake rest")
			_:
				_chain(label,jobs,"soften egg beat flour baking fold_dry line_pan pan smooth knock_air bake rest remove_pan cut finish garnish")
				if id=="orange-cake":_chain(label,jobs,"zest cake_juice flour bake glaze_orange garnish")
				if id=="banana":_chain(label,jobs,"fruit mash soften")


func _reload_bands(label: String,w: RecipeStep) -> void:
	var copy:=RecipeStep.new(w.step,w.index,w.expert,menu,w.portions)
	w.heating=w.method in ["steep","oven"]
	var points: Array[float]=[w.low-.01,w.low,w.low+.01]
	if not w.waiting:points.append_array([w.high-.01,w.high,w.high+.01])
	for point in points:
		w.ms=point
		_check(copy.unpack(w.pack()) and copy.band()==w.band(),label+w.job+" saved "+w.band()+" became "+copy.band()+" at "+str(point))

func _reload(s: CafeShift,label: String) -> CafeShift:
	var copy:=_branch(s)
	restored+=1
	_check(copy.current.number==s.current.number and copy.current.phase==s.current.phase and copy.current.active_index==s.current.active_index,label+" resume ticket")
	_check(copy.coins==s.coins and copy.served==s.served and copy.stock.remaining==s.stock.remaining and copy.current.tray==s.current.tray,label+" resume inventory")
	if s.current.work!=null:
		_check(copy.current.work!=null and copy.current.work.pack()==s.current.work.pack(),label+" resume motion")
	return copy

func _order_stock(s: CafeShift,id: String,bill: Dictionary) -> void:
	var n:=s.current.number
	var before:=s.stock.remaining.duplicate()
	_check(_act(s)=="visit" and _act(s)=="asked",id+" take order")
	var almost:=_branch(s)
	for key: String in bill:
		var missing:=_branch(almost)
		missing.stock.remaining[key]=bill[key]-1
		var previous:=missing.stock.remaining.duplicate()
		_check(_act(missing)=="sold_out" and missing.current.shortage and missing.stock.remaining==previous,id+" do not partially reserve "+key)
		var options:=missing.stock.alternatives(missing.current)
		_check(options.size()<=2 and options==_branch(missing).stock.alternatives(missing.current),id+" stable alternatives after reload")
		for dish: String in options:
			_check(dish!=id and menu.available(dish,menu.day(n)),id+" available replacement")
			_check((menu.data.barMenu[id].zone=="oven")==(menu.data.barMenu[dish].zone=="oven"),id+" same kind of order")
			_check(int(ORDERS[dish][0])-8<=int(ORDERS[id][0]),id+" never increase guest bill")
			_check(("ice" in bill)==("ice" in ORDERS[dish][1]),id+" same temperature")
			_check("beans" in bill or "beans" not in ORDERS[dish][1],id+" no added coffee")
			if menu.data.barMenu[id].zone!="oven" and not (bill.has("dairy") or bill.has("cream") or bill.has("condensed") or bill.has("yogurt")):
				for ingredient in ["dairy","cream","condensed","yogurt"]:
					_check(ingredient not in ORDERS[dish][1],id+" no added "+ingredient)
			var alt:=_branch(missing)
			_check(alt.attempt("substitute",dish)=="substituted" and alt.current.guest.wishes.is_empty(),id+" real alternative")
			var needs:=_expected(n,dish,{})
			_check(not needs.has(key) or needs[key]<=previous[key],id+" enough "+key+" to switch")
			_check(alt.current.stars()==1 and alt.current.deduction()==8 and _copy(alt),id+" honest substitution")
			for supply: String in previous:_check(alt.stock.remaining[supply]==previous[supply]-int(needs.get(supply,0)),id+" substitute "+dish+" "+supply)
		# A 16-coin black coffee keeps the minimum 8-coin sale.
		var express_fee:=8 if id=="black" else 12
		_check(_act(missing)=="express" and missing.current.rush and missing.current.deduction()==express_fee and missing.stock.remaining[key]==0,id+" express "+key)
	_check(_act(s)=="accepted" and not s.current.rush and s.current.alternate=="",id+" in stock")
	_check(s.attempt("recommend",id)=="invalid",id+" no double reservation")
	for key: String in before:_check(before[key]-s.stock.remaining[key]==bill.get(key,0),id+" reserve "+key)
	_until(s,n,"stock")
	_check(s.attempt("take",s.current.recipe.needs[0])=="invalid",id+" no remote pickup")
	_travel(s.current,"bench")
	_check(s.attempt("use")=="missing",id+" bench needs supplies")
	_until(s,n,"make")
	_check(s.current.full() and s.current.active_index==0 and s.current.tray.size()==bill.size(),id+" full tray")

func _cash(s: CafeShift,id: String,perfect: bool) -> void:
	var t:=s.current
	var n:=t.number
	var before:=s.coins
	var income:=s.room.day_income
	var stars:=3 if perfect else 2
	var chain:=mini(5,s.streak+1) if perfect else 0
	var express_fee:=8 if id=="black" else 12
	var gain:=int(ORDERS[id][0])+(stars-1)*3+chain-(express_fee if t.rush else 0)
	var fees:=0
	for seat: Dictionary in s.room.tables:
		if seat.get("state")=="dirty" and not seat.charged and n+1-seat.since>=2:fees+=8
	_check(t.phase=="carry" and s.attempt("hand",n)=="invalid" and s.attempt("arrive")=="invalid",id+" not paid while carrying")
	_check(_act(s)=="set_down" and s.coins==before,id+" counter first")
	var other:=_branch(s)
	_wrong_handoff(other)
	_check(other.coins==before and other.served==n,id+" wrong handoff no money")
	if t.table>0:
		_check(_act(s)=="delivering" and s.attempt("arrive")=="invalid" and s.coins==before,id+" delivery time")
		s.tick(.23,false)
		s=_reload(s,id+" moving tray")
	var seq:=s.sequence
	_check(_act(s)=="paid" and s.served==n+1,id+" one sale")
	var row: Dictionary=s.history.front()
	_check(row.n==n and row.dish==id and row.stars==stars and row.coins==gain and row.fee==fees,id+" receipt")
	_check(s.coins==before+gain-fees and s.room.day_income==income+gain,id+" payout")
	_check(s.attempt("hand",n,seq)=="stale" and s.attempt("arrive")=="invalid" and s.attempt("hand",n)=="invalid" and s.coins==before+gain-fees,id+" never paid twice")
	_check(_copy(s),id+" receipt reload")

func _mistaken_amount(start: CafeShift,id: String) -> void:
	var s:=_branch(start)
	var n:=s.current.number
	var job:=s.current.work.job
	var label:=id+" "+job
	var before:=s.coins
	var tray:=s.current.tray.duplicate()
	var index:=s.current.active_index
	var reserved:=s.stock.remaining.duplicate()
	for i in range(2):
		var w:=s.current.work
		if not w:return
		var wrong:=w.goal+1 if w.goal<w.capacity() and (i==0 or w.goal==1) else w.goal-1
		for j in range(w.count):_check(s.attempt("remove")=="less",label+" empty the measure")
		_check(s.attempt("confirm")=="empty" and s.attempt("remove")=="invalid",label+" empty")
		for j in range(wrong):_check(s.attempt("scoop")=="measure",label+" wrong measure")
		s=_reload(s,label)
		_check(s.current.work.count==wrong,label+" saved amount")
		_check(s.attempt("confirm")=="portion_error" and s.coins==before and s.served==n,label+" redo before sale")
		_check(s.stock.remaining==reserved and s.current.extra_needed.is_empty() and not s.current.rush,label+" no waste while measuring")
		s=_reload(s,label+" failed")
		_check(s.current.phase=="make" and s.current.active_index==index and s.current.work.count==wrong,label+" keep this dose after reload")
		_check(s.current.tray==tray and s.current.portion_misses==i+1 and s.current.needs_help()==(i==1),label+" guide after second miss")
		_check(not s.current.has_measure_note(),label+" keep the request hidden until the order is read")
	var count:=s.current.work.count
	_check(s.attempt("notes")=="to_screen" and s.current.target()=="screen",label+" reader directions")
	_travel(s.current,"screen")
	_check(s.attempt("use")=="read" and not s.current.needs_help(),label+" actual reader")
	_check(menu.instructions(n).any(func(line: Dictionary)->bool:return line.job==job),label+" entry on order")
	s=_reload(s,label+" reader")
	_travel(s.current,s.current.recipe.zone)
	_check(s.attempt("use")=="resumed" and s.current.phase=="make" and s.current.work.count==count,label+" back to the measure")
	_check(s.current.has_measure_note(),label+" earned guidance for this step")
	var bench:=CafeBench.new()
	bench.t=s.current
	bench.work=s.current.work
	bench.m=menu
	var lang:=menu.language
	for language in [0,1]:
		menu.language=language
		var hint:=bench._portion_hint()
		var target:=menu.measure(bench.work.step,bench.work.goal)
		var diff:=menu.measure(bench.work.step,absi(count-bench.work.goal))
		_check(hint.contains(target) and hint.contains(diff),label+" correct quantity and difference")
		_check(hint.contains(menu.text("bớt","remove"))==(count>bench.work.goal),label+" direction of correction")
	menu.language=lang
	bench.free()
	# A later personalised ingredient must earn a separate reminder.
	# Finish this measure, then try one wrong amount on the next one.
	for i in range(index+1,s.current.jobs.size()):
		var later: Dictionary=s.current.jobs[i]
		if not later.manual:continue
		_until(s,n,"make",later.job)
		_check(s.current.active_index==i and not s.current.has_measure_note(),label+" note stays with its original ingredient")
		for j in range(2 if s.current.work.goal==1 else 1):
			_check(s.attempt("scoop")=="measure",label+" fresh measure")
		_check(s.attempt("confirm")=="portion_error" and s.current.portion_misses==1 and not s.current.needs_help() and not s.current.has_measure_note(),label+" first error on the second ingredient")
		break
	_until(s,n,"carry")
	_check(not s.current.has_measure_note(),label+" no reminder on tray")
	_check(s.stock.remaining==reserved and not s.current.rush,label+" one serving through handoff")
	_cash(s,id,false)
	retries+=1

func _step_check(s: CafeShift,id: String) -> CafeShift:
	var w:=s.current.work
	var i:=w.index
	var label:=id+" "+str(i)+" "+w.job
	var seq:=s.sequence
	var before:=s.stock.remaining.duplicate()
	var invalid:="scoop" if w.method!="scoop" else "place"
	_check(s.attempt(invalid)=="invalid" and s.sequence==seq and s.current.active_index==i,label+" invalid input")
	if w.portions:
		_mistaken_amount(s,id)
		_check(s.attempt("scoop")=="measure" and s.attempt("remove")=="less" and w.count==0,label+" adjust before confirming")
		for j in range(w.capacity()):_check(s.attempt("scoop")=="measure",label+" allowed dose")
		_check(s.attempt("scoop")=="full" and w.count==w.capacity(),label+" hard capacity")
		while w.count>w.goal:
			if s.attempt("remove")!="less":break
	elif w.method in ["steep","oven"]:
		_check(s.attempt("heat")=="started" and s.attempt("heat")=="early",label+" too soon")
		s.tick(.23,false)
		var over:=_branch(s)
		var other:=over.current.work
		other.tick(other.cap*2,false)
		if w.waiting:
			_check(other.ms==other.target and not other.running() and other.band()=="good",label+" cooled safely")
		else:
			var result:="burnt" if w.method=="oven" else ("strong" if w.job=="steep" else "over")
			_check(over.attempt("heat")==result and _copy(over),label+" overheated")
			if result in ["burnt","strong"]:
				_repeated_heat(s,id,result)
				var lost:=over.stock._usage(over.current.jobs,other)
				_check(over.current.phase=="stock" and over.current.work==null,label+" replace cooked batch")
				for bin: String in over.current.recipe.needs:
					_check((bin in over.current.tray)==(bin not in lost),label+" unopened "+bin)
					_check(over.stock.remaining[bin]==maxi(0,int(before[bin])-int(lost.get(bin,0))),label+" exact loss "+bin)
				_until(over,over.current.number,"carry")
				_cash(over,id,false)
	elif w.method in ["pour","press","pulse"]:
		s.tick(.23,true)
		_check(s.attempt("release")=="short" and w.ms==(230.0 if w.method=="pour" else 0.0),label+" short hold")
		w.begin_hold()
		s.tick(.23,true)
		var late:=_branch(s)
		late.current.work.tick(w.cap*2,true)
		_check(late.attempt("release")=="over" and late.current.work.index==i and _copy(late),label+" overlong hold")
	elif w.method in ["stroke","circle"] and w.goal>1:
		_check(s.attempt("stroke",1)=="more",label+" one gesture")
		if w.method=="stroke":_check(s.attempt("stroke",1)=="turn" and w.count==1,label+" alternating strokes")
	elif w.method=="draw":
		_check(s.attempt("confirm")=="empty",label+" no blank art")
		var sketch:=_branch(s)
		sketch.current.work.strokes=[[[0,0],[5,0]]]
		_check(sketch.attempt("confirm")=="bad_art" and sketch.attempt("undo")=="ink",label+" erase drawing")
	s=_reload(s,label)
	for move in range(32):
		if s.current.phase!="make" or s.current.active_index!=i:break
		_check(_act(s)!="invalid",label+" play action")
		actions+=1
	_check(s.current.active_index==i+1 and s.stock.remaining==before,label+" advanced exactly one step with no extra charge")
	inspected+=1
	return s


func _repeated_heat(seed: CafeShift,id: String,result: String) -> void:
	var s:=_branch(seed)
	var n:=s.served
	var job:=s.current.work.job
	var bill:=_expected(n,id,s.current.guest.wishes)
	var funds:=s.coins
	var before_cut:=s.stock.discounts
	var shortage: Dictionary={}
	var restart:=1 if CUT_FRUIT.has(id) else 0
	# One full spare batch, then one unit short, then nothing left.
	for bin: String in bill:
		s.stock.remaining[bin]=2*int(bill[bin]) if bin in HOT_BATCH[id] else 0
	var partial: String=HOT_BATCH[id].back()
	s.stock.remaining[partial]-=1
	for miss in range(3):
		var label:=id+" remake "+str(miss+1)
		if not s.current.work.heating:_check(s.attempt("heat")=="started",label+" started")
		s.current.work.tick(s.current.work.cap*2,false)
		var left:=s.stock.remaining.duplicate()
		shortage.clear()
		for bin: String in HOT_BATCH[id]:
			var after:=int(left[bin])-int(bill[bin])
			if after<0:shortage[bin]=-after
			left[bin]=maxi(0,after)
		_check(s.attempt("heat")==result,label+" ruined")
		_check(s.current.extra_needed==shortage and s.stock.remaining==left,label+" only replace the hot batch")
		for bin: String in bill:
			_check(s.current.tray.has(bin)==(bin not in HOT_BATCH[id]),label+" preserve "+bin)
		if CUT_FRUIT.has(id) and not s.current.tray.has(CUT_FRUIT[id]):return
		_check(s.current.rush==(miss==2) and s.coins==funds and s.stock.discounts==before_cut,label+" no prepayment")
		s=_reload(s,label+" before delivery")
		if not shortage.is_empty():
			_check(s.attempt("top_up")=="restocked",label+" receive missing amount")
			_check(s.attempt("top_up")=="invalid",label+" no duplicate delivery")
			s=_reload(s,label+" after delivery")
		_until(s,n,"make")
		_check(s.current.active_index==restart and s.current.work.job==s.current.jobs[restart].job,label+" resume after any saved slicing")
		_check(s.current.full() and s.stock.remaining==left and s.coins==funds,label+" ready with exact balance")
		if miss<2:_until(s,n,"make",job)
	_until(s,n,"receipt")
	var row: Dictionary=s.history.front()
	_check(row.n==n and row.dish==id and row.stars==2 and row.cut==12,id+" repeated heating receipt")
	_check(s.stock.discounts==before_cut+12 and s.coins==funds+row.coins-row.fee and _copy(s),id+" one fee on one sale")
	remade[id]=true

func _ready() -> void:
	_check(ORDERS.size()==menu.data.dishes.size(),"menu fixtures cover all dishes")
	# Every base recipe, plus several varying milk, topping and size choices
	# on late shifts. A substituted drink has no inherited special wishes.
	for id: String in ORDERS:
		var entry: Dictionary=menu.data.barMenu[id]
		_check(entry.price==ORDERS[id][0],id+" price")
		for n in [0,126,127,128]:
			var expected:=_expected(n,id,{})
			_check(counter.requirements(n,id)==expected,id+" standard/variant "+str(n)+" "+str(counter.requirements(n,id))+" vs "+str(expected))
			_process_order(n,id,menu.tasks(n,id),expected)
	for n in range(372):
		var guest:=menu.visit(n)
		var bill:=_expected(n,guest.dish,guest.wishes)
		_check(counter.requirements(n)==bill,guest.dish+" customer "+str(n)+" "+str(counter.requirements(n))+" vs "+str(bill))
		_process_order(n,guest.dish,menu.tasks(n),bill)
		guests+=1
	var seed:=CafeShift.new(menu)
	for unused in range(24000):
		if tested.size()==ORDERS.size():break
		var id: String=seed.current.guest.dish
		if seed.current.phase=="till" and not tested.has(id):
			var start:=failed
			var attempts:=retries
			var s:=_branch(seed)
			var bill:=_expected(s.served,id,s.current.guest.wishes)
			_order_stock(s,id,bill)
			var size:=s.current.jobs.size()
			for i in range(size):
				if s.current.phase!="make" or s.current.active_index!=i:break
				s=_step_check(s,id)
			_check(s.current.phase=="carry" and s.current.missed.is_empty(),id+" ready without mistakes")
			if s.current.phase=="carry":_cash(s,id,true)
			tested[id]=true
			print("RECIPE ",id," ",size," steps ",retries-attempts," portion retries ",failed-start," failures")
		if _act(seed)=="invalid" or failed>40:break
	_check(tested.size()==ORDERS.size(),"every dish through the till")
	_check(remade.size()==HOT_BATCH.size(),"staged depletion for every hot batch")
	print("MEOW_REMAKES ",remade.size()," dishes ",remade.size()*3," ruined batches")
	print("MEOW_RECIPES ",tested.size()," dishes ",inspected," steps ",guests," requests ",actions," actions ",retries," double mistakes ",restored," reloads ",passed," checks ",failed," failures")
	get_tree().quit(int(failed>0))
