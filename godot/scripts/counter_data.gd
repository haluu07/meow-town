class_name CounterData
extends RefCounted
## The day, guests, wishes and shelf layout are stable across saves and cat swaps.

const BONUS := 12
const FRESH_MS := 25000

# A second, optional goal on the same pair. Only the interval between
# plating the first item and parking both trays counts, never the whole recipe.
static func peak_ms(d: int) -> int:
	if d<3:return 0
	if d<5:return 18000
	return 15000 if d<8 else 12000

static func peak_tip(d: int) -> int:
	if d<3:return 0
	if d<5:return 18
	return 22 if d<8 else 26

const EQUIPMENT := ["oven","coffee","mill","shaker","blender","pot","bowl","mug","tray","plate","stove","cup","jug","board","tea","rack"]
const CABINETS := {
	"case-brew":["beans","leaves","powder","cocoa","jasmine","oolong","hibiscus"],
	"case-chilled":["dairy","oats","condensed","cream","yogurt","coco","butter","egg"],
	"case-orchard":["peach","berry","apple","plum","blueberry","lychee","avocado","banana"],
	"case-sun":["mango","orange","lime","passion","kumquat","pineapple","dragon","watermelon"],
	"case-sweet":["sugar","honey","vanilla","caramel","rose","pandan"],
	"case-flour":["bread","flour","caster","salt","baking","yeast","chips"],
	"case-cold":["ice","soda"],
	"case-finish":["pearls","mint","taro","sesame","flakes","cinnamon"]
}
const CASE_NAMES := {
	"case-brew":["Trà & hạt","Tea & beans"], "case-chilled":["Tủ mát","Chiller"],
	"case-orchard":["Vườn nhà","Orchard"], "case-sun":["Vườn nắng","Tropical"],
	"case-sweet":["Si rô & mật","Syrups"], "case-flour":["Bột & bánh","Baking"],
	"case-cold":["Đá & soda","Ice & soda"], "case-finish":["Topping","Toppings"]
}
var launch := {}
var last_launch := 1
var supply_day := {}
var cabinet_of := {}
var _intro: Array[int]=[]
var _choices: Dictionary={}
var supplies: Dictionary
var data: Dictionary
var language := 0
var _recipes: Dictionary = {}
var _stock_lists: Dictionary = {}
var _substitutions: Dictionary = {}
var _slips: Dictionary = {}

func _init() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string("res://data/cafe.json"))
	var kitchen: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/kitchen.json"))
	var neighbors: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/guests.json"))
	var garden: Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://data/garden.json"))
	supplies=JSON.parse_string(FileAccess.get_file_as_string("res://data/supplies.json"))
	supplies.merge(garden.goods)
	data.garden_goods=garden.goods.keys()
	for group in ["bins","steps","extra","recipes"]:kitchen[group].merge(garden[group],true)
	data.bins.merge(kitchen.bins,true)
	data.steps.merge(kitchen.steps,true)
	data.vessels = kitchen.vessels
	data.locals.merge(neighbors.locals)
	data.staff.mit = {"name":"Mít","role":"dining"}
	data.talents.mit = ["Phục vụ bàn","Table service"]
	data.talents.mochi = ["Đón khách","Hosting"]
	data.barMenu.merge(kitchen.extra)
	for id: String in kitchen.recipes:
		if id not in data.dishes:
			data.dishes.append(id)
		var dish: Dictionary = data.barMenu[id]
		dish.actions = kitchen.recipes[id]
		var needs: Array = []
		for part: Dictionary in dish.actions:
			if part.has("bin") and part.bin not in needs: needs.append(part.bin)
		dish.needs = needs
	# Introduce specialties individually after the first teaching day.
	var visits: Array = data.visits
	visits[1].request = ["Tớ vừa giao hàng xong. Cho tớ ôm một ly cà phê ấm, có bọt sữa nhé?","I just finished my rounds. Could I have a warm, foamy coffee?"]
	visits[1].here = true
	visits[4].here = true
	visits[5].here = false
	visits[11].here = false
	visits[19].here = false
	for i in range(neighbors.visits.size()):
		visits.insert(6+i*2,neighbors.visits[i])
	var regulars:=visits.size()
	visits.append_array(garden.visits)
	data.visits = visits
	_calendar(regulars)

func _calendar(regulars: int) -> void:
	# A pair of new drinks a day, with familiar orders between discoveries.
	for id in ["black","milk","warm-matcha","banana-ice","butter"]:
		launch[id]=1
	var ordinary:=0
	var first_special:=4
	var last_special:=first_special+ceili((data.visits.size()-regulars)*.5)-1
	for n in range(first(last_special+1)):
		var d:=day(n)
		var ix:=ordinary%regulars
		if d>=first_special and turn(n) in [2,5]:
			ix=regulars+(d-first_special)*2+int(turn(n)==5)
		else:
			ordinary+=1
		_intro.append(ix)
		var id: String=data.visits[ix].dish
		if not launch.has(id):launch[id]=d
	for door: String in CABINETS:
		for bin: String in CABINETS[door]:cabinet_of[bin]=door
	for id: String in data.dishes:
		last_launch=maxi(last_launch,launch[id])
		for bin: String in data.barMenu[id].needs:
			supply_day[bin]=mini(supply_day.get(bin,9999),launch[id])
	data.dishes.sort_custom(func(a: String,b: String) -> bool:
		if launch[a]!=launch[b]:return launch[a]<launch[b]
		return a<b)

func available(id: String,d: int) -> bool:
	return launch.get(id,9999)<=d

# Previously a sold-out pastry could become a drink. Honour existing
# receipts and half-made orders even if the current shop no longer offers it.
func saved_substitute(number: int,id: String) -> bool:
	if not launch.has(id) or not available(id,day(number)) or id==visit(number).dish:return false
	return data.barMenu[id].zone!="oven" or menu(number).zone=="oven"

func introduced(d: int) -> Array:
	return data.dishes.filter(func(id: String)->bool:return launch[id]==d)

func unlocked_goods(d: int) -> Array:
	var key:=clampi(d,0,last_launch)
	if not _stock_lists.has(key):
		_stock_lists[key]=supplies.keys().filter(func(id: String)->bool:return supply_day.get(id,9999)<=key)
	return _stock_lists[key]

func contents(door: String,d: int) -> Array:
	return CABINETS.get(door,[]).filter(func(id: String)->bool:return supply_day.get(id,9999)<=d)

func text(vi: String, en: String) -> String:
	return vi if language == 0 else en

func words(pair: Array) -> String:
	return str(pair[language])

func name_of(id: String) -> String:
	if data.staff.has(id): return data.staff[id].name
	if data.locals.has(id): return words(data.locals[id])
	if data.barMenu.has(id): return words(data.barMenu[id].name)
	if data.bins.has(id): return words(data.bins[id])
	return id

func day(number: int) -> int:
	return 1+floori((sqrt(121.0+8.0*number)-11.0)*.5)

func first(day_number: int) -> int:
	return floori((day_number-1)*(day_number+10)*.5)

func size_for(number: int) -> int:
	return day(number)+5

func turn(number: int) -> int:
	return number-first(day(number))+1

func last(number: int) -> bool:
	return turn(number)==size_for(number)

func ticket(number: int) -> String:
	return "#%02d" % (number % 99 + 1)

func visit_index(number: int) -> int:
	if number<_intro.size():return _intro[number]
	var total: int = data.visits.size()
	var cycle := floori(float(number)/total)
	return (number%total+cycle*7)%total

func visit(number: int, swap: String="") -> Dictionary:
	var original: Dictionary=data.visits[visit_index(number)]
	if swap=="":return original
	var key:=str(visit_index(number))+"-"+swap
	if _substitutions.has(key):return _substitutions[key]
	var v:=original.duplicate(true)
	v.dish=swap
	v.wishes={}
	var title: Array=data.barMenu[swap].name
	v.yes=["Thôi được, đổi sang "+title[0].to_lower()+" nhé.","All right, I’ll switch to "+title[1].to_lower()+"."]
	v.reply=["Món ban đầu hết nguyên liệu rồi.","My original choice was sold out."]
	v.thanks=["Món này cũng được, nhưng tớ đã tới tận đây vì món kia mà…","It’s okay, but I came all the way for the other one…"]
	_substitutions[key]=v
	return v

func eats_here(number: int) -> bool:
	if visit(number).has("here"): return visit(number).here
	if number<6: return number in [0,3,4]
	return (number*13+day(number)*3+visit_index(number)*5)%11<6

func service_text(table: int) -> String:
	return text("Mang về","Takeaway") if table==0 else text("Bàn ","Table ")+str(table)

func shift_name(number: int) -> String:
	return words(data.shiftNames[(day(number)-1) % data.shiftNames.size()])

func menu(number: int, swap: String="") -> Dictionary:
	return data.barMenu[visit(number,swap).dish]

func expert(number: int, swap: String="") -> String:
	return data.specialty[menu(number,swap).zone]

func choices(number: int) -> Array:
	var d:=day(number)
	var key:=str(visit_index(number))+"-"+str(mini(last_launch,d))+"-"+str(number%11)
	if _choices.has(key):return _choices[key]
	var person := visit(number)
	var options: Array=[person.dish]
	var zone: String=data.barMenu[person.dish].zone
	var pool: Array=person.others.duplicate()
	for id: String in data.dishes:
		if data.barMenu[id].zone==zone:pool.append(id)
	pool.append_array(shuffled(data.dishes,number%11))
	for id: String in pool:
		if not available(id,d) or id in options:continue
		options.append(id)
		if options.size()==3:break
	_choices[key]=shuffled(options,number%11+8)
	return _choices[key]

func waiting(number: int) -> Array:
	var line := [number]
	var present := [visit(number).who]
	for other in range(number+1,number+20):
		var who: String = visit(other).who
		if present.has(who) or eats_here(other): continue
		line.append(other)
		present.append(who)
		if line.size()==3: break
	return shuffled(line,number+2)

func shuffled(source: Array, key: int) -> Array:
	var result := source.duplicate()
	var seed_value := ((key + 39) * 2654435761) & 0xffffffff
	for i in range(result.size()-1, 0, -1):
		seed_value = (seed_value * 1664525 + 1013904223) & 0xffffffff
		var j := floori(float(seed_value) / 4294967296.0 * (i+1))
		var old: Variant = result[i]
		result[i] = result[j]
		result[j] = old
	return result

# House samples have no guest. A replacement has the original ticket's
# number and difficulty, without the original drink's special requests.
func served_tasks(number: int,id: String) -> Array:
	return tasks(maxi(number,0),id if number<0 or visit(number).dish!=id else "")

func tasks(number: int, swap: String="") -> Array:
	var key:=str(number)+"-"+swap
	if _recipes.has(key): return _recipes[key]
	var guest := visit(number,swap)
	var recipe := menu(number,swap)
	var result: Array = []
	var level := mini(9,day(number)-1)
	var variation := (number+day(number)*7)%3
	for original: Dictionary in recipe.actions:
		var step: Dictionary = original.duplicate()
		var job: String = step.job
		step.goal = int(step.goal)
		step.level = level
		step.manual = false
		if job=="art":
			var i: int = data.patterns.find(guest.wishes.get("motif",step.motif))
			step.motif = data.patterns[(i+floori(float(number)/data.visits.size()))%data.patterns.size()]
		elif job in ["ice","syrup","pearls"] or (job=="garnish" and guest.dish=="berry"):
			step.manual = true
			step.unit = 5 if job=="syrup" else 1
			if guest.wishes.has(job):
				step.goal = roundi(float(guest.wishes[job])/step.unit)
			elif job=="ice" and level>0: step.goal=variation+1
		elif step.method=="pour" and (job=="condense" and level>=2 or job in ["milk","oats","coconut"] and level>=3 and recipe.zone!="oven" and step.vessel!="mug" or job=="cream" and level>=4 and recipe.zone!="oven"):
			# Use a graduated measure for personalized liquids, no target on the bench.
			step.unit=5 if job in ["cream","condense"] else 10
			step.goal=maxi(1,roundi(float(step.goal)/step.unit)+variation-1)
			step.method="scoop"
			step.manual=true
		elif job=="bake" and level>0:
			var adjustment:=(-1 if guest.dish=="butter" else variation-1)*450
			step.goal+=adjustment
			step.prior_ms=int(step.prior_ms)+adjustment
		result.append(step)
	if _recipes.size()>=96: _recipes.clear()
	_recipes[key]=result
	return result

func measure(step: Dictionary, count: int) -> String:
	var unit := int(step.get("unit",1))
	if unit>1: return "%d ml"%(unit*count)
	if step.job=="garnish" and step.get("bin")=="berry":
		return str(count)+text(" quả"," berry" if count==1 else " berries")
	return str(count)+text(" muỗng"," scoop" if count==1 else " scoops")

func amount(step: Dictionary) -> String:
	var count := int(step.goal)
	if step.job=="egg_paste":return str(count)+text(" phần"," batches")
	match str(step.method):
		"pour": return "%d ml"%count
		"steep","oven": return "%.1f s"%(count/1000.0)
		"draw": return words(data.artNames[step.motif])
		"press": return text("giữ","hold")
		"place": return ""
		"scoop": return measure(step,count)
	return "× %d"%count

func step_name(step: Dictionary) -> String:
	if step.job=="drizzle" and step.get("coat",false):return text("Rưới caramel quanh thành ly","Coat the inside of the glass with caramel")
	if str(step.job) in ["fruit","garnish","trim"]:
		var prefix := text("Thêm ","Add ")
		if step.job=="trim": prefix=text("Cắt ","Cut ")
		if step.job=="garnish": prefix=text("Trang trí với ","Garnish with ")
		return prefix+words(data.bins[step.bin]).to_lower()
	if step.job=="soften" and step.get("cold",false):return text("Thêm bơ lạnh cắt hạt lựu","Add diced cold butter")
	if step.job=="jug" and step.bin=="oats":return text("Rót sữa yến mạch vào ca","Fill the pitcher with oat milk")
	if step.job=="art": return "Latte art · "+words(data.artNames[step.motif])
	return words(data.steps[step.job])

## The counter confirmation and the wall reader share a single, ordered
## set of instructions. Neither the workbench nor the notebook draws it.
func instructions(number: int, swap: String="") -> Array:
	var key:=str(number)+"-"+swap+"-"+str(language)
	if _slips.has(key):return _slips[key]
	var list: Array[Dictionary]=[]
	var steps:=tasks(number,swap)
	for index in range(steps.size()):
		var step: Dictionary=steps[index]
		var title:=""
		var value:=""
		var icon:=""
		if step.job=="art":
			title=text("Hình vẽ","Latte art")
			value=amount(step)
			icon=visit(number,swap).dish
		elif step.manual:
			title=words(data.bins[step.bin])
			if step.job=="syrup":title=text("Đường","Syrup")
			elif step.job=="pearls":title=text("Trân châu","Boba")
			elif step.job=="ice":title=text("Đá","Ice")
			elif step.job=="garnish":title=text("Dâu tây","Strawberries")
			value=amount(step)
			icon="bin-"+step.bin
		elif step.job=="bake" and day(number)>1:
			var pref: int = -1 if visit(number,swap).dish=="butter" else (number+day(number)*7)%3-1
			title=text("Mức nướng","Crust")
			value=[text("Vàng nhạt","Light golden"),text("Vàng đều","Golden"),text("Vàng đậm","Deep golden")][pref+1]
			icon=visit(number,swap).dish
		else:continue
		list.append({"index":index,"job":step.job,"title":title,"value":value,"icon":icon})
	if _slips.size()>=24:_slips.clear()
	_slips[key]=list
	return list

func description(dish: String) -> String:
	var item: Dictionary = data.barMenu[dish]
	if item.zone=="oven": return text("Bánh nướng","Pastry")
	if item.zone=="ice": return text("Xay lạnh","Blended")
	if "oats" in item.needs: return text("Sữa yến mạch","Oat milk")
	if not item.needs.has("ice"): return text("Nóng","Hot")
	if item.needs.has("dairy") or item.needs.has("condensed") or item.needs.has("cream"):
		return text("Lạnh · có sữa","Iced • dairy")
	return text("Mát lạnh","Iced")
