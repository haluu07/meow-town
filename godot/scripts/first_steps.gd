extends RefCounted
## Track successful actions independently. An employee can serve their first
## table or bake their first cake on any day, even after a takeaway shift.
const STEPS:=["greet","ask","order","service","assign","travel","pantry","prepare","pour","press","scoop","measure","swing","draw","steep","oven","bake","carry","table","handoff","clean","reader","warehouse","chair","computer","pack","submit","door","home","brush","rinse","wash","dry","bed","covers","decor","pair","swap","alternative"]
const EVENTS:={
	"visit":"greet","asked":"ask","accepted":"order","sold_out":"order",
	"seated":"service","takeaway":"service","selected":"assign","stock":"travel",
	"bench":"pantry","read":"reader","set_down":"carry","stored":"carry","together":"carry",
	"cleaned":"clean","warehouse":"warehouse","seated_desk":"chair","computer":"computer",
	"adjusted":"pack","ordered":"submit","closed":"door","inside":"home","brushed":"brush",
	"rinsed":"rinse","washed":"wash","dried":"dry","in_bed":"bed","asleep":"covers",
	"bought":"decor","equipped":"decor","second":"pair","swapped":"swap",
	"substituted":"alternative","express":"alternative"
}
var done: Dictionary={}

func unpack(raw: Variant,shift: CafeShift) -> void:
	done.clear()
	if raw is Array:
		for key: Variant in raw:
			if key is String and key in STEPS:done[key]=true
		return
	# Saves from before contextual help only taught the initial order.
	if shift.served>0:
		for key: String in ["greet","ask","order","service","assign","travel","pantry","prepare","carry"]:done[key]=true
		for sale: Dictionary in shift.history:done["table" if sale.table>0 else "handoff"]=true
		if shift.room.total_washed>0:done.clean=true
	if shift.room.day>1:
		for key: String in ["warehouse","chair","computer","submit","door","home","brush","rinse","wash","dry","bed","covers"]:done[key]=true

func learn(code: String,task: RecipeStep,t: CounterTicket,night: NightRoutine) -> void:
	if code in ["brushed","washed"] and night.phase==EVENTS[code]:return
	if EVENTS.has(code):done[EVENTS[code]]=true
	if code=="paid":done["table" if t.table>0 else "handoff"]=true
	if task and code in ["done","plated"]:
		done["bake" if t.recipe.zone=="oven" else "prepare"]=true
		var key:=method(task)
		if key in STEPS:done[key]=true

static func method(task: RecipeStep) -> String:
	if task.portions:return "measure"
	match task.method:
		"stroke","circle":return "swing"
		"pulse":return "press"
	return task.method

func active(s: CafeSession) -> String:
	var t:=s.current
	if t.shortage:return "alternative"
	if s.book=="furniture":return "decor"
	if s.book=="room":return "clean" if s.shift.room.dirty()>0 else ""
	if s.book=="cabinet":return "pantry"
	if s.book!="":return ""
	if s.shift.room.closing==2:
		var phase:=s.shift.night.phase
		return "home" if phase=="street" else phase
	if s.shift.room.closing==1:
		match s.shift.stock.phase:
			"walk":return "chair"
			"seated":return "computer"
			"computer":return "pack" if not done.has("pack") else "submit"
			"check":return "submit"
			"sent":return "door"
			_:return "warehouse"
	if t.seeking:return "reader"
	match t.phase:
		"till":return "greet"
		"talk":return "ask" if not t.asked and not done.has("ask") and not done.has("order") else "order"
		"assign":return "service" if t.table<0 else "assign"
		"walk":return "travel"
		"stock":return "pantry"
		"carry":return "carry"
		"make":
			if t.work:
				if t.work.method=="place":return "bake" if t.recipe.zone=="oven" else "prepare"
				return method(t.work)
		"pass":return "table" if t.table>0 else "handoff"
		"receipt":return "clean" if s.shift.room.dirty()>0 else ""
	return ""

func button(s: CafeSession) -> String:
	var step:=active(s)
	if step=="" or done.has(step):return ""
	match step:
		"greet":return "use"
		"ask":return "ask"
		"service":return "service"
		"travel","carry","reader":return "use"
		"pantry":
			if s.book=="cabinet":return ""
			return "use" if s.current.full() else "pin"
		"clean":return "clean" if s.book=="room" else "room"
		"measure":return "scoop" if s.current.work.count==0 else ""
		"press","pour":return "hold"
		"steep","oven":return "heat"
		"scoop":return "scoop"
		"prepare","bake":return "place"
		"warehouse":return "warehouse"
		"chair":return "desk"
		"computer":return "computer"
		"submit":return "check_order" if s.shift.stock.phase=="computer" else ""
		"door":return "close_day"
		"home","brush","rinse","wash","dry","bed","covers":
			return "night_step" if s.shift.night.close_enough() else "night_go"
	return ""
