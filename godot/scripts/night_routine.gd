class_name NightRoutine
extends RefCounted
## Closing the till only starts the trip. The paid delivery remains sealed
## until the morning after Mochi has pulled up the covers.
const PHASES:=["day","shutter","street","brush","rinse","wash","dry","bed","covers","sleeping","recap"]
const COUNTS:={"brush":4,"wash":3}
# Seconds for the last movement at the sink. Gameplay commits immediately,
# so reopening a save never charges a stroke twice or needs a held finger.
const FINISH_SECONDS:={"brush":.38,"rinse":.58,"wash":.46,"dry":.56}
const SPEED:=Vector2(398,294)
const START:=Vector2(199,740)
const DOOR:=Vector2(1476,691)
const ENTRY:=Vector2(776,778)
const SINK:=Vector2(272,702)
const PILLOW:=Vector2(1124,725)
const HOP_SECONDS:=.62
const TUCK_SECONDS:=.91
const PULL_TARGET:=.72
const SLOTS:=["bed","rug","plant","lamp","print"]
# slot, price in coins, Vietnamese name, English name
const SHOP:={
	"rug-paw":["rug",58,"Thảm chân mèo","Paw mat"],
	"plant-daisy":["plant",76,"Cúc trắng đầu mùa","Daisies"],
	"lamp-peach":["lamp",135,"Đèn ngủ quả đào","Peach nightlight"],
	"print-town":["print",180,"Tranh phố nhỏ","Old town print"],
	"bed-bloom":["bed",360,"Giường hoa anh đào","Blossom bed"],
	"rug-flower":["rug",245,"Thảm cánh hoa","Petal rug"],
	"plant-fern":["plant",310,"Dương xỉ trong giỏ mây","Fern basket"],
	"lamp-moon":["lamp",430,"Đèn trăng khuyết","Moon lamp"],
	"print-cafe":["print",570,"Tranh quán đầu ngõ","Café print"],
	"rug-stars":["rug",795,"Thảm đêm sao","Starry sky rug"],
	"plant-tree":["plant",970,"Quất bonsai","Kumquat bonsai"],
	"lamp-house":["lamp",1250,"Đèn nhà tí hon","Little house lamp"],
	"print-koi":["print",1590,"Tranh thêu cá chép","Koi embroidery"],
	"bed-luna":["bed",2400,"Giường trăng sao","Moon & stars bed"],
	"bed-mint":["bed",0,"Giường ca rô","Gingham bed"]
}
var phase:="day"
var foot:=START
var face:="right"
var count:=0
var elapsed:=0.0
# Only the completed part of a pull survives a reload. An active finger
# never survives rotation, pausing or closing the game.
var quilt_start:=0.0
var owned: Array=["bed-mint"]
var equipped: Dictionary={"bed":"bed-mint"}
var purchased: Array=[]

func at_home() -> bool:
	return phase in ["brush","rinse","wash","dry","bed"]

func can_move() -> bool:
	return phase in ["street","bed"] or phase=="brush" and count==0

func goal() -> Vector2:
	if phase=="street":return DOOR
	return PILLOW if phase in ["bed","covers","sleeping","recap"] else SINK

func close_enough() -> bool:
	return foot.distance_to(goal())<=82

## Floor line at the cat's feet. Skirt the furniture instead of snapping
## from the far side of the bed to the pillow when walking up against it.
func floor_edge(x: float) -> float:
	var edge:=681.0
	if phase=="street":
		for pot: float in [104.0,1324.0,1640.0]:
			edge=maxf(edge,715.0-34.0*smoothstep(39,114,absf(x-pot)))
		return edge
	if equipped.has("plant"):
		edge=maxf(edge,721.0-40.0*smoothstep(60,148,absf(x-503.0)))
	if equipped.has("lamp"):
		edge=maxf(edge,719.0-38.0*smoothstep(71,154,absf(x-1017.0)))
	return maxf(edge,681.0+78.0*smoothstep(1042.0,1202.0,x))

func _stand_clear() -> void:
	if can_move():foot.y=maxf(foot.y,floor_edge(foot.x))

func walk(axis: Vector2, dt: float) -> float:
	if not can_move() or axis.is_zero_approx() or not axis.is_finite() or not is_finite(dt):return 0.0
	var old:=foot
	face=FloorPlan.facing(axis)
	var end:=foot+axis.limit_length()*SPEED*clampf(dt,0,.1)
	foot=end.clamp(Vector2(105,681),Vector2(1554,855))
	_stand_clear()
	return old.distance_to(foot)

func begin() -> void:
	foot=START
	face="right"
	_set_stage("shutter")

func morning() -> void:
	foot=START
	face="right"
	purchased.clear()
	_set_stage("day")

func _set_stage(value: String) -> void:
	phase=value
	count=0
	elapsed=0
	quilt_start=0

func tick(dt: float, quiet: bool) -> String:
	if not is_finite(dt) or dt<=0 or phase not in ["shutter","sleeping"]:return ""
	elapsed+=minf(.25,dt)
	if phase=="shutter" and elapsed>=(.25 if quiet else 1.55):
		_set_stage("street")
		return "street"
	if phase=="sleeping" and elapsed>=(.9 if quiet else 2.6):
		_set_stage("recap")
		return "recap"
	return ""

func act(action: String) -> String:
	if action!=phase or not (at_home() or phase in ["street","covers"]):return "invalid"
	if not close_enough():return "far_home"
	foot=goal()
	face="down"
	count+=1
	var result:=phase
	if count>=int(COUNTS.get(phase,1)):
		_set_stage(PHASES[PHASES.find(phase)+1])
		if result=="street":
			foot=ENTRY
			face="left"
	return {"street":"inside","brush":"brushed","rinse":"rinsed","wash":"washed","dry":"dried","bed":"in_bed","covers":"asleep"}[result]

static func variants(slot: String) -> Array[String]:
	var ids: Array[String]=[]
	for id: String in SHOP:
		if SHOP[id][0]==slot:ids.append(id)
	if slot=="bed":
		ids.erase("bed-mint")
		ids.push_front("bed-mint")
	return ids

func cost(items: Array) -> int:
	var value:=0
	for id: String in items:value+=int(SHOP[id][1])
	return value

func furnish(id: String, cash: int) -> String:
	if not at_home() or not SHOP.has(id):return "invalid"
	var slot: String=SHOP[id][0]
	if id not in owned:
		if cash<SHOP[id][1]:return "not_enough"
		owned.append(id)
		purchased.append(id)
		equipped[slot]=id
		_stand_clear()
		return "bought"
	if equipped.get(slot)==id:
		if slot=="bed":return "invalid"
		equipped.erase(slot)
		return "packed_away"
	equipped[slot]=id
	_stand_clear()
	return "equipped"

func pack() -> Dictionary:
	var data:={"phase":phase,"foot":[foot.x,foot.y],"face":face,"count":count,"elapsed_ms":roundi(elapsed*1000),
		"owned":owned.duplicate(),"equipped":equipped.duplicate(),"purchased":purchased.duplicate()}
	if phase=="sleeping" and quilt_start>0:data.quilt=roundi(quilt_start*1000)
	return data

func restore(raw: Variant, closing: int) -> bool:
	if raw==null:
		if closing==2:begin()
		return true
	if not raw is Dictionary or raw.get("phase") not in PHASES:return false
	phase=raw.phase
	if (closing==2)!=(phase!="day"):return false
	if not raw.get("foot") is Array or raw.foot.size()!=2:return false
	for pos: Variant in raw.foot:
		if typeof(pos) not in [TYPE_FLOAT,TYPE_INT] or not is_finite(pos):return false
	foot=Vector2(raw.foot[0],raw.foot[1])
	if not Rect2(105,681,1450,175).has_point(foot):return false
	if raw.get("face") not in ["up","down","left","right"]:return false
	face=raw.face
	if not RecipeStep.whole(raw.get("count")) or raw.count<0 or raw.count>=int(COUNTS.get(phase,1)):return false
	count=int(raw.count)
	if phase in ["day","shutter"] and foot!=START:return false
	if not can_move() and phase not in ["day","shutter"] and foot!=goal():return false
	if not RecipeStep.whole(raw.get("elapsed_ms")) or raw.elapsed_ms<0 or raw.elapsed_ms>2600:return false
	if phase not in ["shutter","sleeping"] and raw.elapsed_ms!=0:return false
	elapsed=raw.elapsed_ms*.001
	var lifted: Variant=raw.get("quilt",0)
	if not RecipeStep.whole(lifted) or lifted<0 or lifted>1000 or (phase!="sleeping" and lifted!=0):return false
	quilt_start=lifted*.001
	if not CounterTicket.subset(raw.get("owned"),SHOP.keys()) or "bed-mint" not in raw.owned:return false
	if not CounterTicket.subset(raw.get("purchased"),raw.owned) or "bed-mint" in raw.purchased:return false
	if phase in ["day","shutter","street"] and not raw.purchased.is_empty():return false
	if not raw.get("equipped") is Dictionary or not raw.equipped.has("bed"):return false
	for slot: Variant in raw.equipped:
		var id: Variant=raw.equipped[slot]
		if slot not in SLOTS or id not in raw.owned or SHOP[id][0]!=slot:return false
	owned=raw.owned.duplicate()
	equipped=raw.equipped.duplicate()
	purchased=raw.purchased.duplicate()
	_stand_clear()
	return true
