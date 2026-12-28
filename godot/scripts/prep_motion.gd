class_name PrepMotion
extends RefCounted
## Animation is a view of accepted input, never an extra inventory operation.
## Buffer a quick sequence at the same tempo as individual gestures.
## Durations are in seconds and include both contact and recovery.
const SOFT_SCOOPS:=["flour","sugarcake","yeast","baking","dough_salt","pinch","chocolate","season","chips","cream"]
const GESTURES:={
	"shake":.66,"whisk":.51,"grind":.72,"swirl":1.1,"mash":.69,"straw":.69,
	"stir":.65,"lift":.87,"strain":.58,"froth":.82,"sesame":.76,"level":.54,
	"drizzle":.72,"trim":.88,"zest":.55,"wash":.63,"cut":.79,"split":1.36,
	"layers":.89,"fold":.89,"roll":.80,"knead":.90,"fold_dry":.92,
	"rub":.86,"cream_butter":.86,"smooth":.75,"beat":.70,"dry":.79,"glaze_orange":1.93
}
const PLACEMENTS:={
	"tea_filter":1.86,"leaves":1.02,"cap":.89,"open":.83,"lid":.92,"unlid":.91,
	"fruit":1.36,"garnish":1.13,"petal":1.02,
	"beans":1.0,"filter":1.03,"prepare_filter":1.54,"wipe_rim":.98,"mount":1.28,
	"knock":1.34,"flush":1.42,"purge":.91,"wipe_wand":1.54,
	"preheat":2.45,"oven_in":1.15,"pan":1.38,"line_pan":1.16,"remove_pan":1.27,
	"crack":1.18,"egg":1.18,"mint":1.12,"knock_air":1.02,
	"turn_fold":1.24,"laminate":1.32,"shape":1.37,"transfer":1.43,"finish":1.24,
	"sandwich":1.07,"tart":1.3,"vent":1.17,"soften":1.01
}

class Clip:
	var action: String
	var count: int
	var side: int
	var upright:=false
	var preview:=0.0
	var duration: float
	var elapsed: float = 0.0
	var struck: bool = false
	func _init(key: String, task: RecipeStep, seconds: float) -> void:
		action = key
		count = task.count
		side = task.direction
		duration = seconds

var task: RecipeStep
var clips: Array[Clip] = []
var hold_age: float = 0.0
var hold_origin:=0.0
var pour_rate:=1.0
var closing: bool = false
var closing_seconds:=0.0
var elapsed_seconds:=0.0
var completion: float:
	get:return clampf(elapsed_seconds/closing_seconds,0.0,1.0) if closing_seconds>0 else 0.0
var pending_navigation := ""
var u: float:
	get: return clips[0].elapsed / clips[0].duration if not clips.is_empty() else 0.0
var action: String:
	get: return clips[0].action if not clips.is_empty() else ""
var count: int:
	get: return clips[0].count if not clips.is_empty() else 0
var side: int:
	get: return clips[0].side if not clips.is_empty() else 0

func clear() -> void:
	clips.clear()
	task = null
	closing = false
	closing_seconds=0.0
	elapsed_seconds=0.0
	hold_age = 0.0
	hold_origin=0.0
	pour_rate=1.0
	pending_navigation = ""

func begin_hold(w: RecipeStep) -> void:
	if task==w and action=="release":return
	clear()
	hold_origin=w.fraction()

func record(w: RecipeStep,key: String,result: String,pickup_u:=0.0,axis:=Vector2.RIGHT,preview:=0.0) -> void:
	var partial:=result=="short" and (w.method=="pour" or w.job in ["tamp","steam"]) and hold_age>0.0
	if not partial and result not in ["done","plated","pulse","more","measure","less"]:return
	# A release clip still needs the starting volume and the time the
	# spout was open. It follows begin_hold(), with no other clips queued.
	if task!=w and key!="release":clear()
	if result in ["done","plated"]:closing=true
	# Pour the measured amount once, after the last scoop has landed.
	if key=="confirm" and not w.portions:
		if clips.is_empty():clear()
		return
	var seconds:=0.0
	match key:
		"confirm":seconds=1.07 if w.job in ["ice","pearls"] else .92
		"scoop":
			seconds=.87 if w.step.get("unit",1)==1 else .49
			if w.job in ["flour","yogurt","ice","cream"]:seconds=.95
			if w.job=="egg_paste":seconds=1.76
			if w.job=="fruit":seconds=1.36
			if w.job=="garnish" and not w.arranging:seconds=1.13
		"remove":seconds=.91 if w.step.get("unit",1)==1 or w.job=="cream" else .64
		"stroke":
			seconds=GESTURES.get(w.job,.63 if w.method=="stroke" else .74)
			if w.job=="shake" and (closing or w.count==1):seconds+=.26
		"place":seconds=PLACEMENTS.get(w.job,.82)
		"release":
			match w.job:
				"steam":seconds=.68
				"blend":seconds=.69 if closing else .35
				"tamp","extract","decant","serve":seconds=.46
				_:seconds=.34
		"heat":
			if w.job=="bake":seconds=1.27
			elif w.job in RecipeStep.BATHS:seconds=.87
			elif w.job=="steep":seconds=.36
			else:seconds=.52
	if partial and hold_age<w.spout_delay():seconds=clampf(hold_age,.05,.14)
	if w.arranging:seconds=.62 if key=="confirm" else 1.04
	if seconds<=0:
		clear()
		return
	task=w
	var next:=Clip.new(key,w,seconds)
	if pickup_u<0:next.side=-1
	if key=="stroke" and w.job=="shake":
		# Keep the direction on this beat. The player may have switched
		# axes by the time a queued beat reaches the front.
		next.upright=axis==Vector2.DOWN
		if clips.is_empty():next.preview=preview
	# Continue from the hand's last visible position without dipping twice.
	if clips.is_empty() and (key in ["scoop","place"] or (key=="heat" and w.job in RecipeStep.BATHS)):
		next.elapsed=seconds*absf(pickup_u)
	clips.append(next)
	if closing:
		# One progress bar for the whole remaining sequence, even if the
		# player has already tapped every beat or confirmed several scoops.
		for clip: Clip in clips:closing_seconds+=clip.duration-clip.elapsed

# One short look at the completed drink, after the last pour, pinch or
# drawing has finished. This clip cannot commit stock or advance a ticket.
func show_drink(w: RecipeStep) -> void:
	if w.step.vessel not in ["cup","mug"]:return
	task=w
	closing=true
	var clip:=Clip.new("present",w,.96)
	clips.append(clip)
	closing_seconds+=clip.duration

## Returns the contact sound for this frame. Freeze the queue while paused.
func advance(dt: float, held: bool, request: float=1.0) -> String:
	# Smooth touch samples for the wrist and the stream. The tail keeps
	# its last width even after the pointer is no longer down.
	if action!="release":
		hold_age=hold_age+dt if held else 0.0
		pour_rate=move_toward(pour_rate,request,dt*5.5) if held else 1.0
	if clips.is_empty():return ""
	var remaining:=dt
	if closing:elapsed_seconds+=dt
	var sound:=""
	while remaining>0 and not clips.is_empty():
		var clip:=clips[0]
		var step:=minf(remaining,clip.duration-clip.elapsed)
		remaining-=step
		clip.elapsed+=step
		if not clip.struck and u>=contact_time():
			clip.struck=true
			sound=contact_sound()
		if clip.elapsed>=clip.duration-.00001:
			clips.pop_front()
			if clips.is_empty():
				# Normal completion delivers the queued trip. Cancellation clears it.
				var follow:=pending_navigation
				var resuming:=held and clip.action=="release"
				var origin:=task.fraction() if resuming else 0.0
				clear()
				pending_navigation=follow
				if resuming:
					hold_origin=origin
					hold_age=dt
		else:break
	return sound

func contact_time() -> float:
	if task.arranging:return .72
	if action=="remove":return .90
	if action=="scoop" and task.job in SOFT_SCOOPS:return .69
	if action=="confirm" and task.job=="cream":return .41
	match task.job:
		"ice","pearls","fruit":return .79
		"garnish","petal":return .69
		"trim":return .51
		"cap","open","lid","unlid","mount":return .74
		"knock":return .64
		"grind":return .045
		"shake":return .64 if count==1 else (.36 if closing else .50)
		"tea_filter":return .11
		"tamp":return .36
		"prepare_filter","flush","purge":return .12
		"wipe_wand":return .73
		"egg","crack":return .33
		"egg_paste":return .25
		"mint":return .46
		"oven_in":return .7
		"bake":return .21
	return .48

func contact_sound() -> String:
	if action=="present":return ""
	if task.arranging:return "clink" if action=="confirm" else "pop"
	if action=="release":return ""
	if action=="remove":return "clink" if task.job=="ice" else ""
	if action=="scoop" and task.job in SOFT_SCOOPS:return "scoop"
	if action=="confirm" and task.job=="cream":return "pop"
	if action=="confirm":return "clink" if task.job=="ice" else ("pour" if task.step.get("unit",1)>1 else "pop")
	if action=="scoop" and task.step.get("unit",1)>1:return "pour"
	if action=="heat" and task.job in RecipeStep.BATHS:return "clink"
	if action=="heat" and task.job!="bake":return ""
	match task.job:
		"ice":return "ice"
		"grind":return "mill"
		"mount","cap","open","lid","unlid","oven_in","bake":return "lock"
		"flush","prepare_filter":return "pour"
		"purge","wipe_wand":return "steam"
		"tea_filter","knock":return "clink"
		"shake":return "shake"
		"egg_paste","glaze_orange":return "pour"
		"fruit","garnish","egg","crack","mint","pearls","petal","soften":return "pop"
		"steam","water","milk":return ""
	return "clack"
