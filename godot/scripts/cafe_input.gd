class_name CafeInput
extends RefCounted
## A single event path for mouse, touch and physical keys. A down/up pair
## cannot activate two menus when a finger is held across a scene change.
signal command(key: String, arg: Variant)
signal edited
signal interacted
const Touch=preload("res://scripts/prep_touch.gd")
var s: CafeSession
var clicked: Dictionary = {}
var keys: Dictionary = {}
var held_key := 0
var last_sign := 0
var gesture_anchor := Vector2.ZERO
var circle_angle := 0.0
var circle_ready := false
var prior_lines:=0
var next_dir := 1
var press_sequence := -1
const DIRECTIONS := {KEY_W:Vector2.UP,KEY_A:Vector2.LEFT,KEY_S:Vector2.DOWN,KEY_D:Vector2.RIGHT,
	KEY_UP:Vector2.UP,KEY_LEFT:Vector2.LEFT,KEY_DOWN:Vector2.DOWN,KEY_RIGHT:Vector2.RIGHT}

func _init(session: CafeSession) -> void:
	s=session

func reset(preserve_trip: bool=false) -> void:
	# A layout change invalidates fingers and keys, not a chosen destination.
	var destination:=s.walk_to
	var use_on_arrival:=s.auto_use
	if s.pen_down and s.current.work and s.current.work.method=="draw":
		s.current.work.refresh_grade()
	s.reset_input()
	if preserve_trip and destination!="":
		s.walk_to=destination
		s.auto_use=use_on_arrival
	keys.clear()
	clicked={}
	held_key=0
	last_sign=0

func _send(key: String, arg: Variant=null) -> void:
	if key!="shield":command.emit(key,arg)

func _fire(hit: Dictionary) -> void:
	if hit.is_empty() or hit.seq!=s.shift.sequence or hit.book!=s.book:return
	_send(hit.key,hit.arg)

func _locate(wanted: Array) -> Dictionary:
	for key: String in wanted:
		for a: Dictionary in s.actions:
			if a.key==key and a.book==s.book:return a
	return {}

func _ink(p: Vector2, start: bool) -> void:
	var u:=(p-s.pen_center)*100.0/s.pen_radius
	if u.length()>100.0:
		s.drawing=false
		return
	var work:=s.current.work
	if not work or work.method!="draw":return
	if LatteArt.dot(work.strokes,u,start or not s.drawing):
		s.drawing=true
		s.aim=u
		edited.emit()

func _down(p: Vector2, owner: int) -> void:
	var hit:=s.hit(p)
	if hit.is_empty() or hit.seq!=s.shift.sequence or hit.book!=s.book:return
	if s.book=="" and s.motion.closing and hit.key in ["hold","ink","swipe","scoop","place","dose","handle","heat"]:return
	if hit.key=="stick" and s.stick_owner==-99:
		s.walk_to=""
		s.stick_owner=owner
		s.stick_at=hit.arg[0]
		s.stick_radius=hit.arg[1]
		_move(p,owner)
		return
	if s.pointer_owner!=-99 or s.held:return
	s.pointer_owner=owner
	s.pressed_at=p
	s.time_down=s.clock
	s.drag=p
	s.pointer_travel=0
	clicked=hit
	press_sequence=s.shift.sequence
	s.input_action=hit.key
	match hit.key:
		"hold":
			s.held=true
			_send("hold")
		"ink":
			prior_lines=s.current.work.strokes.size()
			s.pen_down=true
			_ink(p,true)
		"quilt":
			s.quilt_span=clampf(hit.area.size.x*.3,52,122)
			s.quilt_drag=0.0
		"swipe","night_gesture":
			gesture_anchor=p
			if hit.key=="swipe":s.stroke_axis=Touch.stroke_axis(s.current.work.job)
			s.stroke_preview=0
			last_sign=0
			s.gesture_arc=0
			s.turn_distance=0
			var origin: Vector2=p-hit.area.get_center()
			circle_ready=origin.length()>Touch.CIRCLE_CENTER
			if circle_ready:circle_angle=origin.angle()

func _move(p: Vector2, owner: int) -> void:
	if owner==s.stick_owner:
		s.pad=((p-s.stick_at)/s.stick_radius*1.5).limit_length()
		if s.pad.length()<.12:s.pad=Vector2.ZERO
		return
	if owner!=s.pointer_owner or clicked.is_empty():return
	s.drag=p
	s.pointer_travel=maxf(s.pointer_travel,p.distance_to(s.pressed_at))
	if s.input_action=="ink":
		_ink(p,false)
	elif s.input_action in ["scoop","place"] and s.current.work and s.current.work.job in Touch.SWEEPS:
		s.carrying_tool=s.pointer_travel>=Touch.TAP_SLOP
		if not s.quiet:
			s.pickup_u=Touch.sweep(s.current.work.job,p-s.pressed_at,clicked.area)
	elif s.input_action in ["scoop","place","heat"] and s.drop_target.has_area() and s.current.work:
		s.carrying_tool=s.pointer_travel>=Touch.TAP_SLOP
		if s.carrying_tool and not s.quiet and not s.motion.task:
			s.pickup_u=Touch.pickup(s.current.work,s.pressed_at,p,s.drop_target)
	elif s.input_action=="quilt":
		s.quilt_drag=_pull(p)
	elif s.input_action=="night_gesture" and clicked.arg==s.shift.night.phase:
		var diff:=p-gesture_anchor
		var axis:=diff.x if absf(diff.x)>absf(diff.y) else diff.y
		if absf(axis)>=29 and signi(roundi(axis))!=last_sign:
			last_sign=signi(roundi(axis))
			gesture_anchor=p
			_send("night_gesture",clicked.arg)
	elif s.input_action=="swipe" and s.current.phase=="make" and not s.motion.closing:
		var work:=s.current.work
		if work.method=="circle":
			var vec: Vector2=p-clicked.area.get_center()
			# A touch rounded to a pixel near the centre has no meaningful
			# bearing. Use the first point outside it as the start of the arc.
			if vec.length()<=Touch.CIRCLE_CENTER:
				circle_ready=false
				s.gesture_arc=0
				s.turn_distance=0
				return
			var angle:=vec.angle()
			if circle_ready:
				var arc:=angle_difference(circle_angle,angle)
				if absf(arc)>PI*.68:
					s.gesture_arc=0
					s.turn_distance=0
				else:
					s.gesture_arc+=arc
					s.turn_distance+=arc
			circle_ready=true
			circle_angle=angle
			# Track both the crank angle and the arc actually swept since
			# the last award. Reversing must earn its own complete beat.
			if minf(absf(s.gesture_arc),absf(s.turn_distance))>=Touch.CIRCLE_BEAT:
				var sign_arc:=1 if s.gesture_arc>0 else -1
				s.gesture_arc-=sign_arc*TAU
				s.turn_distance=0
				_send("stroke",sign_arc)
		else:
			var diff:=p-gesture_anchor
			# The shaker also accepts an up/down shake. Once a stroke
			# starts, drifting across the other axis cannot reverse it.
			if work.job=="shake" and last_sign==0:
				var axis:=Vector2.DOWN if absf(diff.y)>absf(diff.x) else Vector2.RIGHT
				if s.stroke_axis!=axis:s.stroke_preview=0
				s.stroke_axis=axis
			var distance:=diff.dot(s.stroke_axis)
			# A small pre-stroke follows the actual tool axis. After a
			# beat, resting at the turn must not repeat that same motion.
			if distance*last_sign>0.0:
				s.stroke_preview=0
				# Follow the furthest sample, including the few pixels
				# after a scored stroke, until the hand changes direction.
				gesture_anchor=p
			elif absf(distance)>=Touch.swipe_length(clicked.area):
				gesture_anchor=p
				last_sign=1 if distance>0 else -1
				_send("stroke",last_sign)
				s.stroke_preview=0
			else:s.stroke_preview=clampf(distance/90.0,-.36,.36)

func _pull(p: Vector2) -> float:
	# Pull either towards the pillow (left) or up, also on narrow screens.
	var d:=s.pressed_at-p
	if maxf(d.x,d.y)<-minf(d.x,d.y):return 0.0
	return clampf(maxf(d.x,d.y)/s.quilt_span,0,1)

func _up(p: Vector2, owner: int, canceled: bool=false) -> void:
	if owner==s.stick_owner:
		s.stick_owner=-99
		s.pad=Vector2.ZERO
		return
	if owner!=s.pointer_owner:return
	# On a quick flick the browser may only deliver the final position on
	# release. Complete that segment once, before giving up the pointer.
	var sweep:=s.input_action in ["scoop","place"] and s.current.work!=null and s.current.work.job in Touch.SWEEPS
	if not canceled and (sweep or s.input_action in ["swipe","ink"]) and not s.drag.is_equal_approx(p):
		_move(p,owner)
		# Finishing a step synchronously resets input for the next tool.
		if owner!=s.pointer_owner:return
	var action:=s.input_action
	var hit:=clicked
	clicked={}
	s.pointer_owner=-99
	s.input_action=""
	if action=="hold":
		s.held=false
		if not canceled and s.shift.sequence==press_sequence:_send("release")
	elif action=="ink":
		s.pen_down=false
		s.drawing=false
		if s.current.work and s.current.work.method=="draw":
			if canceled and s.current.work.strokes.size()>prior_lines:
				s.current.work.strokes.resize(prior_lines)
			s.current.work.refresh_grade()
			edited.emit()
	elif action in ["dose","handle"]:
		if canceled or press_sequence!=s.shift.sequence or hit.book!=s.book:return
		var intent:=Touch.lift(action,p-s.pressed_at,s.clock-s.time_down,s.pointer_travel)
		if intent!="":_send(intent)
	elif action in ["scoop","place","heat"] and s.current.phase=="make":
		# Once lifted, returning to the source cancels the pickup. A
		# stationary tap still transfers one portion with the full animation.
		var w:=s.current.work
		var bath:=action=="heat" and w.job in RecipeStep.BATHS
		var dragged:=(s.drop_target.has_area() or bath or sweep) and maxf(s.pointer_travel,p.distance_to(s.pressed_at))>=Touch.TAP_SLOP
		var accepted: bool=hit.area.grow(6).has_point(p)
		if dragged:
			accepted=Touch.swept(w.job,p-s.pressed_at,hit.area) if sweep else Touch.can_drop(s.pressed_at,p,s.drop_target,w)
		# The bath's lift zone stays empty for the lifetime of an early
		# grip. A stationary hold through the bell must not turn into a tap.
		if bath and w.heating and not w.running() and not s.drop_target.has_area():accepted=false
		if not canceled and accepted and press_sequence==s.shift.sequence:
			if bath and dragged:
				s.pickup_u=Touch.pickup(w,s.pressed_at,p,s.drop_target)
				_send("heat",1)
			else:_fire(hit)
		s.pickup_u=0
		s.carrying_tool=false
	elif action=="swipe":
		s.stroke_preview=0
		s.gesture_arc=0
		s.turn_distance=0
	elif action=="quilt":
		s.quilt_drag=_pull(p)
		if not canceled and press_sequence==s.shift.sequence and s.shift.night.phase=="covers" and s.quilt_drag>=NightRoutine.PULL_TARGET:
			_send("night_step","covers")
		s.quilt_drag=0.0
	elif action=="clean" and not canceled and s.book=="room" and press_sequence!=s.shift.sequence:
		# A different table may finish between finger down and up. Recheck
		# this exact seat in the current hit map instead of losing the tap.
		var target:=s.hit(p)
		if target.get("key")=="clean" and target.arg==hit.arg:_fire(target)
	elif not canceled and not hit.is_empty() and hit.area.grow(6).has_point(p):_fire(hit)

func _next_swing() -> void:
	if s.motion.closing or not s.current.work:return
	s.stroke_axis=Touch.stroke_axis(s.current.work.job)
	next_dir=-1 if s.current.work.direction==1 else 1
	_send("stroke",next_dir)

func _choices() -> Array:
	return s.keyboard_choices()

func _key(e: InputEventKey) -> void:
	if e.ctrl_pressed or e.alt_pressed or e.meta_pressed:return
	var code:=int(e.keycode)
	if int(e.physical_keycode) in DIRECTIONS:code=int(e.physical_keycode)
	if not e.pressed:
		keys.erase(code)
		if held_key==code and s.held:
			s.held=false
			held_key=0
			_send("release")
		return
	if e.echo:return
	interacted.emit()
	if code in [KEY_ESCAPE,KEY_P]:
		if s.book=="" and s.shift.stock.phase=="check":_send("revise")
		else:_send("back" if s.book!="" else "pause")
		return
	var accept:=code in [KEY_SPACE,KEY_ENTER,KEY_KP_ENTER,KEY_E]
	if code==KEY_Z and s.entered and s.book in ["","sale"]:
		_fire(_locate(["photo"]))
		return
	if s.book=="photo":
		if code==KEY_S:_fire(_locate(["save_photo"]))
		elif accept:_send("back")
		return
	if s.entered and s.book=="forecast":
		if code in [KEY_PLUS,KEY_EQUAL,KEY_KP_ADD,KEY_RIGHT,KEY_D]:_fire(_locate(["add_pack"]))
		elif code in [KEY_MINUS,KEY_KP_SUBTRACT,KEY_LEFT,KEY_A]:_fire(_locate(["less_pack"]))
		elif code in [KEY_TAB,KEY_N]:_fire(_locate(["next_shortage"]))
		elif accept:_send("back")
		return
	if s.entered and s.book=="furniture":
		var slot: String=NightRoutine.SHOP[s.decor][0]
		if s.confirm_buy:
			if accept:_fire(_locate(["buy"]))
		elif code in [KEY_LEFT,KEY_A,KEY_RIGHT,KEY_D]:
			var direction:=1 if code in [KEY_RIGHT,KEY_D] else -1
			_send("browse",NightRoutine.SLOTS[posmod(NightRoutine.SLOTS.find(slot)+direction,NightRoutine.SLOTS.size())])
		elif code>=KEY_1 and code<=KEY_3:
			_send("preview",NightRoutine.variants(slot)[code-KEY_1])
		elif accept:_fire(_locate(["furnish"]))
		return
	if s.entered and s.book=="" and s.shift.room.closing==2:
		if s.finishing_sink:return
		if code==KEY_F:_send("furniture")
		elif code in DIRECTIONS and s.shift.night.can_move():
			s.walk_to=""
			keys[code]=DIRECTIONS[code]
		elif accept:_fire(_locate(["night_step","night_go","next_day"]))
		return
	if s.entered and s.book=="" and s.shift.room.closing==1:
		if code in DIRECTIONS and s.shift.stock.phase=="walk":
			keys[code]=DIRECTIONS[code]
		elif s.shift.stock.phase in ["computer","check"] and code in [KEY_TAB,KEY_DOWN,KEY_UP,KEY_W,KEY_S]:
			_cycle(code)
		elif s.shift.stock.phase=="computer" and code in [KEY_1,KEY_2,KEY_3]:
			_send("office_tab",int(code-KEY_1))
		elif s.shift.stock.phase=="check" and code==KEY_F:_fire(_locate(["coverage"]))
		elif accept and s.focus>=0 and not _choices().is_empty():
			_fire(_choices()[s.focus%_choices().size()])
		elif accept:
			_fire(_locate(["warehouse","desk","computer","check_order","submit","close_day"]))
		elif code in [KEY_LEFT,KEY_A]:_send("page",-1)
		elif code in [KEY_RIGHT,KEY_D]:_send("page",1)
		elif code==KEY_R:_send("room")
		return
	if s.book!="" or not s.entered or s.shift.room.closing!=0:
		if not s.entered and s.book=="" and accept:_send("start")
		elif s.book in ["diary","sale","recipe","guide","coverage"] and code in [KEY_LEFT,KEY_RIGHT,KEY_A,KEY_D] and s.page_count>1:
			_send("page",1 if code in [KEY_RIGHT,KEY_D] else -1)
		elif s.book=="coverage" and accept and s.focus<0:
			var gap:=_locate(["inspect_gap"])
			if gap.is_empty():_send("back")
			else:_fire(gap)
		elif s.book in ["diary","sale","recipe","guide"] and accept and s.focus<0 and not _choices().is_empty():
			_fire(_choices()[0])
		elif s.book=="cabinet" and code>=KEY_1 and code<=KEY_8:
			var contents:=s.menu.contents(s.current.opened,s.shift.room.day)
			if code-KEY_1<contents.size():_send("take",contents[code-KEY_1])
		elif s.book=="cabinet" and accept and s.focus<0 and not _choices().is_empty():s.focus=0
		elif s.book=="monitor" and code in [KEY_LEFT,KEY_RIGHT,KEY_1,KEY_2]:_send("slip",int(code in [KEY_RIGHT,KEY_2]))
		elif s.book=="room" and code>=KEY_1 and code<=KEY_6:_send("clean",int(code-KEY_0))
		elif accept:
			if s.book=="room":_send("back")
			elif s.focus>=0 and not _choices().is_empty():_fire(_choices()[s.focus%_choices().size()])
			else:_fire(_locate(["close","start","next_day","close_day","back"]))
		elif code in DIRECTIONS or code==KEY_TAB:_cycle(code)
		return
	if s.held or s.pen_down or (s.current.phase=="make" and s.pointer_owner!=-99):return
	if code==KEY_N:
		_send("notes")
		return
	if code==KEY_Q:
		_send("second" if s.shift.offer() else "swap")
		return
	if code==KEY_R:
		_send("room")
		return
	if code==KEY_B:
		_send("guide")
		return
	if code==KEY_H:
		_send("ask" if s.current.phase=="talk" else "help")
		return
	if s.motion.closing:return
	if s.current.phase in FloorPlan.MOVING:
		if code in DIRECTIONS:
			s.walk_to=""
			keys[code]=DIRECTIONS[code]
		elif accept:
			if s.current.phase=="stock" and not s.current.extra_needed.is_empty():_send("top_up")
			else:_send("use")
		return
	if s.current.phase=="make":
		_work_key(code,accept)
		return
	if code in DIRECTIONS or code==KEY_TAB:
		_cycle(code)
	elif code>=KEY_1 and code<=KEY_6:
		var options:=_choices()
		var n:=int(code-KEY_1)
		if n<options.size():_fire(options[n])
	elif accept:
		var choices:=_choices()
		if choices.size()==1:_fire(choices[0])
		elif not choices.is_empty():
			if s.focus<0:s.focus=0
			else:_fire(choices[s.focus%choices.size()])

func _cycle(code: int) -> void:
	var options:=_choices()
	if options.is_empty():return
	var d:= -1 if code in [KEY_LEFT,KEY_UP,KEY_A,KEY_W] else 1
	s.focus=posmod(s.focus+d if s.focus>=0 else (0 if d==1 else -1),options.size())
	s.highlight=options[s.focus].key

func _work_key(code: int, accept: bool) -> void:
	var work:=s.current.work
	if work==null:return
	if code==KEY_DELETE and work.method=="draw":
		_send("clear")
		return
	if code in [KEY_BACKSPACE,KEY_MINUS,KEY_KP_SUBTRACT]:
		_send("undo" if work.method=="draw" else "remove")
		return
	if code==KEY_C:
		_send("confirm")
		return
	if work.method in RecipeStep.SWINGS and code in DIRECTIONS:
		s.stroke_axis=Vector2.DOWN if code in [KEY_UP,KEY_DOWN,KEY_W,KEY_S] else Vector2.RIGHT
		_send("stroke",-1 if code in [KEY_A,KEY_LEFT,KEY_UP,KEY_W] else 1)
		return
	if not accept:return
	match work.method:
		"press","pour","pulse":
			if not s.held:
				s.held=true
				held_key=code
				_send("hold")
		"oven","steep":_send("heat")
		"stroke","circle":_next_swing()
		"place":_send("place")
		"scoop":
			if work.portions and code in [KEY_ENTER,KEY_KP_ENTER]:_send("confirm")
			else:_send("scoop")
		"draw":_send("confirm")

func event(input: InputEvent) -> void:
	if input is InputEventKey:_key(input)
	elif input is InputEventScreenTouch:
		if input.pressed:
			interacted.emit()
			_down(input.position/s.zoom,input.index)
		else:_up(input.position/s.zoom,input.index,input.canceled)
	elif input is InputEventScreenDrag:
		_move(input.position/s.zoom,input.index)
	elif input is InputEventMouseButton and input.button_index==MOUSE_BUTTON_LEFT:
		if input.pressed:
			interacted.emit()
			_down(input.position/s.zoom,-1)
		else:_up(input.position/s.zoom,-1,input.canceled)
	elif input is InputEventMouseMotion:
		s.hovered=input.position/s.zoom
		_move(s.hovered,-1)

func motion(delta: float) -> bool:
	var t:=s.current
	s.moving=false
	var office:=s.shift.stock.phase=="walk" and s.book=="" and s.entered
	var night:=s.shift.room.closing==2 and s.book=="" and s.entered and s.shift.night.can_move() and not s.finishing_sink
	if not office and not night and (s.on_break or t.phase not in FloorPlan.MOVING):return false
	var direction:=s.pad
	for axis: Vector2 in keys.values(): direction+=axis
	if not direction.is_zero_approx():s.walk_to=""
	if night:
		var n:=s.shift.night
		if s.walk_to=="night":
			var diff:=n.goal()-n.foot
			if diff.length()<=2:
				s.walk_to=""
				n.face="up" if n.phase!="bed" else "right"
				return true
			direction=diff/NightRoutine.SPEED/maxf(.001,delta)
		var travel:=n.walk(direction,delta)
		s.moving=travel>.01
		s.stride+=travel
		return s.moving
	if office:
		var store:=s.shift.stock
		if s.walk_to=="desk":
			var d:=PantryStock.DESK-store.foot
			if d.length()<6:
				s.walk_to=""
				_send("sit")
				return true
			direction=d/FloorPlan.SPEED/maxf(.001,delta)
		var travel:=store.walk(direction,delta)
		s.moving=travel>0
		s.stride+=travel
		return s.moving
	if s.walk_to!="":
		var goal:=t.stop_at(s.walk_to)
		if goal.is_empty():
			s.walk_to=""
			return false
		var destination: Vector2=goal.at
		if t.phase!="stock" and t.foot.y>FloorPlan.TILL_TOP and destination.x<FloorPlan.TILL_EDGE:
			destination=Vector2(maxf(t.foot.x,FloorPlan.TILL_EDGE),destination.y)
		var diff:=destination-t.foot
		if t.near()==s.walk_to and (diff.length()<=5 or s.auto_use and t.phase!="stock" and s.walk_to!="screen"):
			var id:=s.walk_to
			s.walk_to=""
			if s.auto_use:_send("use",id)
			return true
		direction=diff/FloorPlan.SPEED/maxf(.001,delta)
	var distance:=t.walk(direction,delta)
	s.moving=distance>.01
	if s.moving:s.stride+=distance
	return s.moving
