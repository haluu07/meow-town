class_name CafeBench
extends CafeWorktop
## One direct manipulation surface. The small footer is a readout only.
## Never encode a hidden customer dose as a target, tick or progress.
const Touch=preload("res://scripts/prep_touch.gd")
var top: float
var cut: float
var board: Rect2

func _draw() -> void:
	if s==null or not s.preparing:return
	work=s.motion.task if s.motion.task else t.work
	var art:=work.method=="draw" and s.motion.action!="present"
	top=147 if tall else (61 if small else 84)
	# The counter must not jump when a timed step follows an untimed one.
	cut=h-(112 if tall else (82 if small else 108))
	board=Rect2(0,top,w,cut-top)
	if art:_latte()
	else:paint_counter(board)
	_progress()
	_readout()

func _progress() -> void:
	var y:=cut-(32 if small or tall else 43)
	var text:=m.words(m.data.vessels[work.step.vessel])
	if s.motion.action=="present":text=tr2("Đã pha xong","Ready")
	elif work.arranging:text=tr2("Đĩa bánh","Dessert plate")
	elif work.portions and not pose.tipping:text=tr2("Ca đong","Measure")
	var step:=tr2("Bước %d/%d","Step %d/%d")%[work.index+1,t.jobs.size()]
	if tall:
		badge(step+"  ·  "+text,Vector2(w*.5,y),16,TEAL,WHITE,w-32)
	else:
		var side:=minf(w*.21,231)
		var p:=Vector2(w-side*.5-19,y-7)
		var r:=center(p,side,55 if small else 69)
		box(r,CREAM,14,COCOA,2,3)
		label(step,Rect2(r.position.x+5,r.position.y+3,side-10,r.size.y*.44),16,TAN,TITLE)
		label(text,Rect2(r.position.x+5,p.y-3,side-10,r.size.y*.48),18 if small else 20,TEAL,TITLE)
		if s.motion.action!="present" and work.ingredient!="" and s.menu.data.bins.has(work.ingredient):
			var dim:=66 if small else 95
			var ix:=side*.48
			var item:=center(Vector2(ix,y-dim*.40),dim*(2.06 if small else 1.57),dim*1.36)
			box(item,PAPER,15,COCOA,2,3)
			picture("bin-"+work.ingredient,center(Vector2(ix,item.position.y+dim*.53),dim,dim*.91))
			label(m.words(m.data.bins[work.ingredient]),Rect2(item.position.x+5,item.end.y-dim*.41,item.size.x-10,dim*.35),17,DARK,TITLE)
	if work.method!="draw":_tools()

func _tools() -> void:
	if s.motion.closing:return
	var key:=Touch.command(pose)
	var area:=Touch.screen(Touch.tool(pose),scene,board)
	register(key,area,null,m.step_name(work.step))
	if key in ["scoop","place"] or work.job in RecipeStep.BATHS:
		# The bell must precede the pickup. Holding an early grab through
		# the bell cannot turn it into a valid lift on release.
		if s.input_action!="heat":
			var local:=Touch.drop_zone(pose)
			s.drop_target=Touch.screen(local,scene,board) if local.has_area() else Rect2()
		if s.carrying_tool:
			if work.job in Touch.SWEEPS:
				var mark:=scene*pose.tip-Vector2(0,clampf(area.size.y*.48,26,43))
				if Touch.swept(work.job,s.drag-s.pressed_at,area):_ready_mark(mark)
				else:
					_chevron(mark+Vector2.LEFT*15,Vector2.LEFT,8,SUN)
					_chevron(mark+Vector2.RIGHT*15,Vector2.RIGHT,8,SUN)
			elif s.drop_target.has_area():_landing(s.drop_target)
	else:s.drop_target=Rect2()
	if work.portions:
		var jug:=s.drop_target
		register("dose",jug,null,tr2("Vuốt ca hoặc đĩa","Swipe the measure or plate"))
		# While pouring excess into the return cup the measure is in
		# the cat's paw. Don't leave idle arrows floating in its old spot.
		if s.input_action=="dose" or (work.count>0 and not pose.backwards):
			_lift_marks(jug,"dose")
	if work.method=="circle" and s.input_action=="swipe":
		_turn_meter(area)
		return
	if s.pointer_owner!=-99 or s.held or s.motion.task or s.book!="":return
	if work.heating and work.band()=="early":return
	if work.count>0 and not work.heating and not s.assist and work.method!="stroke" and work.job!="flour":return
	if s.first_help or s.assist or work.heating:
		_cue(area,key)

func _turn_meter(area: Rect2) -> void:
	var point:=area.get_center()
	var radius:=Touch.orbit_radius(area)
	var travel:=minf(absf(s.gesture_arc),absf(s.turn_distance))
	var end:=(s.drag-point).angle()
	var start:=end-signf(s.turn_distance)*TAU*travel/Touch.CIRCLE_BEAT
	draw_arc(point,radius,0,TAU,36,Color(INK,.78),5.0,true)
	draw_arc(point,radius,0,TAU,36,Color(CREAM,.64),1.6,true)
	if travel>.01:
		draw_arc(point,radius,minf(start,end),maxf(start,end),36,SUN,3.5,true)
		draw_circle(point+Vector2.RIGHT.rotated(start)*radius,3.6,CREAM,true,-1,true)

func _landing(target: Rect2) -> void:
	var ready:=Touch.can_drop(s.pressed_at,s.drag,target,work) and not (work.portions and work.count>=work.capacity())
	var side:=1 if s.southpaw else -1
	if work.job in RecipeStep.BATHS and work.heating:
		var grip:=pose.now if work.job=="cool" else pose.tip-Vector2(0,31)
		var offset:=123 if work.job=="cool" else 73
		var mark:=scene*(grip+Vector2(offset*side,-21))
		if ready:_ready_mark(mark)
		else:_chevron(mark,Vector2.UP,9,SUN)
		return
	if work.job in ["open","unlid"]:
		# Nothing to drop into here. Keep the cue by the moving lid.
		var end:=scene*(pose.stage*(pose.lid+Vector2(side*(pose.radius+25),0)))
		if ready:_ready_mark(end)
		else:_chevron(end,Vector2.UP,9,SUN)
		return
	var wide:=minf(target.size.x*.36,58.0)
	var lip:=target.get_center()-Vector2(0,target.size.y*.22)
	if work.job in ["cap","lid","filter","mount"]:lip=scene*pose.rim
	if work.job=="oven_in" or work.job in RecipeStep.BATHS:lip=target.get_center()
	if work.job in ["egg","crack"]:lip=scene*pose.rim
	if work.job=="egg_paste":lip=scene*pose.target
	if work.job=="knock":lip=scene*(PrepPose.KNOCK_BOX-Vector2(0,16))
	if work.job=="wipe_wand":
		lip=scene*(pose.machine*PrepPose.WAND)
		wide=clampf(36*scene.x.length(),17,38)
	var arc:=PackedVector2Array()
	for i in range(25):
		var rad:=i*TAU/24
		arc.append(lip+Vector2(cos(rad)*wide,sin(rad)*wide*.26))
	draw_polyline(arc,Color(INK,.77),5,true)
	draw_polyline(arc,Color("#8bf1aa") if ready else SUN,2.5,true)
	if ready:
		# Keep the tick visible beside a thumb covering the landing point.
		_ready_mark(lip+Vector2(wide*side,-9))

func _ready_mark(mark: Vector2) -> void:
	draw_circle(mark,12,CREAM,true,-1,true)
	draw_circle(mark,10,TEAL,true,-1,true)
	tick_mark(mark,9)

# Short marks are painted on the counter only. The pointer tip and the
# starting point for the gesture are always inside the same hit area.
func _chevron(pos: Vector2,dir: Vector2,r: float,c: Color) -> void:
	var across:=dir.orthogonal()
	var points:=PackedVector2Array([pos+across*r-dir*r*.6,pos+dir*r*.26,pos-across*r-dir*r*.6])
	draw_polyline(points,INK,6.5,true)
	draw_polyline(points,c,3.4,true)

func _cue(area: Rect2,key: String) -> void:
	var point:=area.get_center()
	var wave:=sin(s.timer*3.6)
	if key=="swipe" and work.method=="circle":
		var start:=s.timer*1.54
		var end:=start+PI*1.76
		var r:=Touch.orbit_radius(area)
		draw_arc(point,r,start,end,36,Color(INK,.83),5,true)
		draw_arc(point,r,start,end,36,SUN,2.5,true)
		_chevron(point+Vector2.RIGHT.rotated(end)*r,Vector2.DOWN.rotated(end-.2),6,SUN)
	elif key=="swipe" or work.job in Touch.SWEEPS:
		var axis:=Touch.stroke_axis(work.job)
		if work.job=="shake" and work.count>0:axis=s.stroke_axis
		if work.job in Touch.SWEEPS:point=scene*pose.tip
		elif pose.prop in ["knife","brush","spatula","fork","zester","whisk","sieve"]:
			point=scene*pose.tip.lerp(pose.right,.31)
		elif work.job=="shake":point=scene*pose.rim.lerp(pose.now,.48)
		var reach:=Touch.swipe_length(area)+4+2*wave
		var margin:=Vector2.ONE*(reach+1)
		point=point.clamp(area.position+margin,area.end-margin)
		for side: int in [-1,1]:
			if side==work.direction:continue
			_chevron(point+axis*side*reach,axis*side,8,SUN)
	else:
		if work.job=="wipe_wand":point=scene*pose.tip
		var offset:=minf(area.size.y*.24,32)
		point.y-=offset
		var dir:=Vector2.DOWN
		if work.job in ["open","unlid"] or (work.job in RecipeStep.BATHS and work.heating):dir=Vector2.UP
		elif s.drop_target.has_area():
			# The same target accepts the release. Show the direction to it
			# from the utensil, even when the jug is across the mat.
			dir=(s.drop_target.get_center()-point).normalized()
			if dir.is_zero_approx():dir=Vector2.DOWN
		point=(point+dir*3*wave).clamp(area.position+Vector2(11,11),area.end-Vector2(11,11))
		_chevron(point,dir,10,PALE if work.heating else SUN)

func _lift_marks(area: Rect2,key: String) -> void:
	var live:=s.input_action==key
	if not live and (s.pen_down or s.pointer_owner!=-99 or not (s.first_help or s.assist)):return
	var mark:=area.get_center()
	if key=="dose":mark.x+=area.size.x*.12
	var delta:=s.drag-s.pressed_at if live else Vector2.ZERO
	var intent:=Touch.lift(key,delta,s.clock-s.time_down,s.pointer_travel) if live else ""
	if live:
		mark.y+=clampf(delta.y,-Touch.DRAG_MIN,Touch.DRAG_MIN)*.63
		if key=="handle" and s.pointer_travel<Touch.TAP_SLOP:
			var progress:=minf(1.0,(s.clock-s.time_down)/Touch.CLEAR_TIME)
			draw_arc(mark,18,-PI*.5,TAU*progress-PI*.5,36,RED,4,true)
	for side: int in [-1,1]:
		if live and side*delta.y< -6:continue
		var p:=mark+Vector2(0,side*(20+2*sin(s.timer*3)))
		_chevron(p,Vector2.DOWN*side,8,(MINT if side<0 else GOLD) if intent!="" else CREAM)

func _latte() -> void:
	cover("barista-morning",Rect2(0,0,w,h),Vector2(.45,.87))
	draw_rect(Rect2(0,0,w,h),Color("#4c230f32"))
	var r:=minf((board.size.y-(72 if tall else 14))*.322,w*(.245 if tall else .22))
	s.pen_center=board.get_center()-Vector2(0,23 if tall else 0)
	s.pen_radius=r
	var k:=r/100
	var p:=s.pen_center
	ellipse(p+Vector2(5,12),r*1.31,r*1.22,Color("#52271662"))
	Paint.Ware.overhead(self,p,r,t.recipe.zone=="matcha",Paint.Ware.porcelain(t.jobs))
	foam(work.guide,p,r,true)
	foam(work.strokes,p,r)
	if not s.motion.closing:
		register("ink",center(p,r*2,r*2),null,tr2("Vẽ trên bọt sữa","Draw on the foam"))
		var handle:=center(p+Vector2(1.46,-.35)*r,maxf(60,r*.88),maxf(85,r*1.16))
		handle.position.x=maxf(handle.position.x,p.x+r+1)
		handle=handle.intersection(board.grow(-2))
		register("handle",handle,null,tr2("Vuốt quai tách","Swipe the cup handle"))
		if not work.strokes.is_empty() or s.input_action=="handle":_lift_marks(handle,"handle")
	if s.pen_down:
		var tip:=p+s.aim*k
		var pitcher:=art_pitcher(tip,k)
		Coffee.pitcher(self,pitcher,.51,Color("#fff6dc"),1.0)
		var side:="-l" if s.southpaw else "-r"
		kit("paw-"+t.cat+side,pitcher*Vector2(77,-16),pitcher.x.length(),.46 if s.southpaw else -.46)
		draw_line(tip-Vector2(0,8*k),tip,CREAM,5*k,true)
		draw_circle(tip,r*.052,CREAM,true,-1,true)
	else:
		kit("paw-"+t.cat+"-l",p+Vector2(-133,57)*k,k*.76)
		kit("paw-"+t.cat+"-r",p+Vector2(137,57)*k,k*.76)

# Keep the spout exactly above the drawing point. Cap the projected jug
# footprint against the screen and the HUD even at the rim of a small cup.
func art_pitcher(tip: Vector2,k: float) -> Transform2D:
	var lip:=tip-Vector2(0,7*k)
	var room_x:float=lip.x if s.southpaw else w-lip.x
	var proj:=minf(.66*k,minf((room_x-5.0)/243.0,(lip.y-top+10.0)/155.0))
	return PrepPose.attach(lip,PrepPose.PITCHER,maxf(.14*k,proj),.73 if s.southpaw else -.73,s.southpaw)

func _readout() -> void:
	var d:=h-cut
	draw_rect(Rect2(0,cut-3,w,d+3),INK)
	draw_rect(Rect2(0,cut,w,d),WOOD)
	var title:=m.step_name(work.step)
	var timed:=work.method in RecipeStep.TIMERS
	var closing:=s.motion.closing
	if work.portions:title+="  ·  "+m.measure(work.step,work.count)
	elif work.method=="draw":title+="  ·  %d%%"%work.grade
	elif work.method in ["scoop","pulse","stroke","circle"]:
		var n:=s.motion.count if closing and s.motion.action=="stroke" else work.count
		title+="  ·  %d / %d"%[n,work.goal]
	if closing:
		if s.motion.action=="present":title=m.name_of(t.guest.dish)
		elif work.job=="cool":title=tr2("Nhấc ấm ra, để ráo","Lift and drain the pot")
		elif work.job=="chillshot":title=tr2("Nhấc ca espresso ra","Lift out the espresso")
		var bar:=center(Vector2(w*.5,cut+d*.72),minf(w*.8,460),10)
		label(title,center(Vector2(w*.5,cut+d*.35),w-32,34),22 if small or tall else 26,WHITE,TITLE)
		box(bar,INK,6)
		bar.size.x=maxf(8,bar.size.x*s.motion.completion)
		# The counter turns gold only when the last tool has left the
		# frame and the cat is holding out the completed drink.
		var ready:=s.motion.action=="present" and s.motion.u>=PRESENT_SETTLED
		box(bar,GOLD if ready else PALE,6)
		return
	draw_rect(Rect2(0,cut,w,4),SUN)
	var split:=timed and not tall
	var x:=w*.306 if split else w*.5
	var span:=w*.56 if split else minf(w-26,972)
	var y:=cut+((22 if timed else 31) if tall else (23 if small else 31))
	label(title,center(Vector2(x,y),span,33),22 if tall or small else 27,WHITE,TITLE)
	var space:=center(Vector2(x,y+(33 if small or (tall and timed) else 41)),span,42 if tall or small else 50)
	var good:=(work.heating or s.held) and work.band()=="good"
	if work==t.work and t.has_measure_note():good=work.count==work.goal
	prose(_hint(),space,17 if tall or small else 21,PALE if good else SUN,1)
	if timed:
		var mid:=Vector2(w*.5,cut+91) if tall else Vector2(w*.79,cut+d*.5)
		_timer_bar(center(mid,w-47 if tall else w*.357,21 if small or tall else 29))

func _hint() -> String:
	if s.carrying_tool:
		if work.job in Touch.SWEEPS:
			var area:=Touch.screen(Touch.tool(pose),scene,board)
			if not Touch.swept(work.job,s.drag-s.pressed_at,area):
				return tr2("Vuốt ngang thêm một chút hoặc thả để huỷ.","Swipe a little farther sideways or let go to cancel.")
			if work.job=="flour":return tr2("Thả tay để rây một phần bột.","Release to sift one batch.")
			return tr2("Thả tay để lau nốt vành tay pha.","Release to finish wiping the rim.")
		if work.portions and work.count>=work.capacity():
			if work.arranging:return tr2("Đĩa đầy rồi. Vuốt đĩa xuống để bớt.","Plate full. Swipe the plate down to remove a berry.")
			return tr2("Đã đầy. Vuốt ca xuống để bớt.","Full. Swipe the measure down to remove one.")
		if Touch.can_drop(s.pressed_at,s.drag,s.drop_target,work):
			if work.job in RecipeStep.BATHS:
				if work.heating:return tr2("Thả tay để nhấc ra và để ráo.","Release to lift out and drain.")
				return tr2("Thả tay để hạ vào thau đá.","Release to lower into the ice bath.")
			if work.job=="tea_filter":return tr2("Thả tay để đặt rây lên đĩa.","Release to set down the strainer.")
			if work.job in ["cap","lid"]:return tr2("Thả tay để đậy kín nắp.","Release to seal the lid.")
			if work.job in ["open","unlid"]:return tr2("Thả tay để nhấc nắp ra.","Release to lift the lid off.")
			if work.job=="mount":return tr2("Thả tay để xoay khóa tay pha.","Release to lock the portafilter.")
			if work.job=="knock":return tr2("Thả tay để gõ bã vào hộp.","Release to tap the puck into the box.")
			if work.job=="wipe_wand":return tr2("Thả tay để lau vòi rồi xả hơi.","Release to wipe the wand, then purge.")
			if work.job in ["egg","crack"]:return tr2("Thả tay để tách vỏ trứng.","Release to crack the egg.")
			if work.job=="egg_paste":return tr2("Thả tay để rót một phần trứng rồi trộn.","Release to pour and fold in one batch of egg.")
			if work.job=="oven_in":return tr2("Thả tay để đặt khay vào lò.","Release to slide the tray into the oven.")
			if work.method=="place":return tr2("Thả tay để cho nguyên liệu vào.","Release to add the ingredient.")
			return tr2("Thả tay để thêm một phần.","Release to add one portion.")
		if work.job in ["open","unlid"]:return tr2("Kéo nắp lên. Đưa về miệng bình để huỷ.","Lift the lid. Return to the rim to cancel.")
		if work.job in RecipeStep.BATHS and work.heating:return tr2("Kéo lên để nhấc ra. Đưa về thau để huỷ.","Lift up. Return to the bath to cancel.")
		return tr2("Kéo tới vòng vàng. Thả bên ngoài để huỷ.","Drag to the gold ring. Release outside to cancel.")
	if s.input_action in ["dose","handle"]:
		var key:=s.input_action
		var intent:=Touch.lift(key,s.drag-s.pressed_at,s.clock-s.time_down,s.pointer_travel)
		match intent:
			"remove":return tr2("Thả tay để bớt một phần.","Release to remove one portion.") if work.count>0 else tr2("Chưa có gì để bớt.","Nothing to remove yet.")
			"undo":return tr2("Thả tay để lùi một nét.","Release to undo one stroke.")
			"confirm":return tr2("Thả tay để chốt. Kéo về chỗ cũ để huỷ.","Release to finish. Slide back to cancel.")
			"clear":return tr2("Thả tay để xoá hết nét vẽ.","Release to erase all strokes.")
		if s.pointer_travel>=Touch.DRAG_MIN:return tr2("Thả tay để huỷ.","Release to cancel.")
		if key=="handle" and s.pointer_travel<Touch.TAP_SLOP and s.clock-s.time_down>.28:return tr2("Giữ thêm để xoá hết nét vẽ.","Keep holding to erase all strokes.")
		return tr2("Vuốt lên để chốt, xuống để bớt.","Swipe up to finish, down to undo.")
	match work.method:
		"draw":
			if work.strokes.is_empty():return tr2("Vẽ theo nét chấm trên mặt sữa.","Trace the dots on the foam.")
			return tr2("Vuốt quai tách lên để chốt, xuống để lùi nét. Giữ quai để xoá hết.","Swipe the handle up to finish, down to undo. Hold to clear.")
		"place":
			match work.job:
				"leaves":return tr2("Chạm muỗng trà hoặc kéo vào rây trong ấm.","Tap the scoop or drag it to the infuser.")
				"tea_filter":return tr2("Chạm rây hoặc kéo ra đĩa cho ráo trà.","Tap the strainer or drag it to the saucer.")
				"spice":return tr2("Chạm thanh quế hoặc kéo vào ấm.","Tap the cinnamon stick or drag it to the pot.")
				"cap","lid":return tr2("Kéo nắp tới miệng bình hoặc chạm nắp để đậy.","Drag the lid onto the rim or tap to seal.")
				"open","unlid":return tr2("Kéo nắp lên hoặc chạm nắp để mở.","Lift the lid up or tap to open.")
				"preheat":return tr2("Chạm núm lò để làm nóng trước.","Tap the oven dial to preheat.")
				"oven_in":return tr2("Chạm khay bánh hoặc kéo vào lò.","Tap the tray or slide it into the oven.")
				"beans":return tr2("Chạm cốc hạt hoặc kéo vào máy xay.","Tap the beans or drag them to the grinder.")
				"mount":return tr2("Chạm tay pha hoặc kéo vào đầu máy.","Tap the portafilter or drag it to the group head.")
				"knock":return tr2("Kéo tay pha tới hộp gõ bã hoặc chạm tay pha.","Drag the portafilter to the knock box or tap it.")
				"prepare_filter","flush":return tr2("Chạm đầu máy để xả nước.","Tap the group head to flush it.")
				"filter":return tr2("Chạm cốc bột hoặc kéo vào tay pha.","Tap the grounds or drag them to the basket.")
				"garnish","petal":return tr2("Chạm hoặc kéo nguyên liệu lên miệng ly.","Tap or drag the garnish to the rim.")
				"fruit":return tr2("Chạm muỗng hoặc kéo vào bình.","Tap the scoop or drag it to the pitcher.")
				"wipe_rim":return tr2("Vuốt khăn sang trái hoặc phải để lau vành.","Swipe the cloth left or right along the rim.")
				"wipe_wand":return tr2("Kéo khăn tới vòi hoặc chạm khăn để lau.","Drag the cloth to the wand or tap the cloth.")
				"purge":return tr2("Chạm vòi đánh sữa để xả hơi.","Tap the steam wand to purge it.")
				"egg","crack":return tr2("Kéo trứng tới miệng âu hoặc chạm để tách vỏ.","Drag the egg to the bowl or tap to crack it.")
			return tr2("Chạm trực tiếp vào chỗ Mochi đang làm.","Tap the item Mochi is working on.")
		"scoop":
			if work.portions:return _portion_hint()
			match work.job:
				"flour":return tr2("Vuốt ngang hoặc chạm rây cho từng phần bột.","Swipe sideways or tap the sieve for each batch.")
				"egg_paste":return tr2("Kéo bát trứng tới âu hoặc chạm để thêm từng phần.","Drag the egg bowl to the dough or tap to add one batch.")
			match work.step.vessel:
				"mug":return tr2("Chạm muỗng hoặc kéo ca cao vào tách.","Tap the spoon or drag the cocoa into the mug.")
				"shaker":return tr2("Chạm muỗng hoặc kéo vào bình lắc.","Tap the scoop or drag it to the shaker.")
				"blender":return tr2("Chạm muỗng hoặc kéo vào cối xay.","Tap the scoop or drag it to the blender.")
				"cup":
					if work.job=="garnish":return tr2("Chạm hoặc kéo miếng quả lên miệng ly.","Tap or drag the fruit to the rim.")
					if work.job=="flake":return tr2("Chạm hoặc kéo muỗng để rắc lên mặt ly.","Tap or drag the spoon to sprinkle on top.")
					return tr2("Chạm nguyên liệu hoặc kéo vào ly.","Tap the ingredient or drag it into the glass.")
				"plate":return tr2("Chạm hoặc kéo nguyên liệu lên bánh.","Tap or drag the ingredient onto the pastry.")
			return tr2("Chạm nguyên liệu hoặc kéo vào âu.","Tap the ingredient or drag it into the bowl.")
		"circle":
			match work.job:
				"grind":return tr2("Xoay tay quay quanh trục máy xay.","Turn the crank around the grinder.")
				"fold_dry":return tr2("Vẽ vòng tròn trong âu để đảo bột nhẹ tay.","Circle inside the bowl to gently fold the flour.")
				"swirl":return tr2("Xoay ca theo vòng tròn để làm mịn bọt.","Swirl the pitcher to smooth out the foam.")
			return tr2("Đặt ngón tay lên dụng cụ rồi xoay tròn.","Start on the tool and move in circles.")
		"stroke":
			match work.job:
				"strain":return tr2("Vuốt rây qua lại cho bột rơi vào chén khô.","Swipe the sieve side to side over the dry bowl.")
				"whisk":return tr2("Vuốt chổi zích zắc để tạo bọt mịn.","Whisk in a zigzag for a fine foam.")
				"shake":return tr2("Vuốt bình qua lại hoặc lên xuống.","Shake side to side or up and down.")
				"trim","cut","layers","triangles":return tr2("Vuốt dao xuống rồi đưa lên theo từng nhát.","Slide the knife down, then back up.")
				"roll","trim_butter":return tr2("Đẩy cây cán lên rồi kéo về.","Roll forward and back.")
				"glaze_orange":return tr2("Rê muỗng dọc mép bánh rồi đổi chiều.","Slide the spoon along the edge, then reverse.")
			return tr2("Vuốt qua lại ngay trên dụng cụ.","Swipe back and forth on the tool.")
		"steep","oven":return _heat_hint()
	return _hold_hint()

func _portion_hint() -> String:
	if work==t.work and t.has_measure_note():
		var target:=m.measure(work.step,work.goal)
		var delta:=work.goal-work.count
		if delta==0:
			var finish:=tr2("Vuốt đĩa lên để chốt.","Swipe the plate up to finish.") if work.arranging else tr2("Vuốt ca lên để chốt.","Swipe the measure up to finish.")
			return tr2("Đủ %s. ","Got %s. ")%target+finish
		var note:=tr2("Đơn ghi %s. ","Order calls for %s. ")%target
		var diff:=m.measure(work.step,absi(delta))
		if delta< -1:
			var repeat:=tr2("Vuốt đĩa xuống %d lần để bớt %s.","Swipe the plate down %d times to remove %s.") if work.arranging else tr2("Vuốt ca xuống %d lần để bớt %s.","Swipe the measure down %d times to remove %s.")
			return note+repeat%[-delta,diff]
		if delta<0:
			var remove:=tr2("Vuốt đĩa xuống để bớt %s.","Swipe the plate down to remove %s.") if work.arranging else tr2("Vuốt ca xuống để bớt %s.","Swipe the measure down to remove %s.")
			return note+remove%diff
		if work.arranging:return note+tr2("Kéo thêm %s lên bánh.","Add %s to the tart.")%diff
		if work.step.get("unit",1)>1 and delta>1:return note+tr2("Chạm %d lần để thêm %s.","Tap %d times to add %s.")%[delta,diff]
		return note+tr2("Thêm %s vào ca.","Add %s to the measure.")%diff
	if work.arranging:return tr2("Chạm dâu hoặc kéo lên bánh. Vuốt đĩa xuống để bớt, lên để chốt.","Tap or drag a berry onto the tart. Swipe the plate down to remove, up to finish.")
	var intro:=tr2("Chạm muỗng hoặc kéo vào ca.","Tap the scoop or drag to the jug.")
	if work.step.get("unit",1)>1:
		intro=tr2("Chạm hoặc kéo để thêm %d ml.","Tap or drag to add %d ml.")%int(work.step.unit)
	return intro+tr2(" Vuốt ca xuống để bớt, lên để chốt."," Swipe the measure down to remove, up to finish.")

func _heat_hint() -> String:
	var pot:=work.job=="steep"
	var oven:=work.method=="oven"
	if work.waiting:
		var bath:=work.job in RecipeStep.BATHS
		var rack:=work.job in ["rest","coolpaste"]
		if not work.heating:
			if bath:return tr2("Kéo ấm vào thau đá hoặc chạm ấm.","Drag the pot to the ice bath or tap it.") if work.job=="cool" else tr2("Kéo ca espresso vào thau đá hoặc chạm ca.","Drag the espresso cup to the ice bath or tap it.")
			if work.job=="rest":return tr2("Chạm vỉ để hong bánh cho nguội.","Tap the rack to cool the pastry.")
			if work.job=="coolpaste":return tr2("Chạm âu để bột nguội bớt trước khi thêm trứng.","Tap the bowl to cool the dough before adding egg.")
			return tr2("Chạm vào bột để cho vào tủ mát.","Tap the dough to chill it.")
		if work.running():
			if s.shift.can_swap():return tr2("Trong lúc chờ, có thể làm đơn khác.","You can work on another order while you wait.")
			if bath:return tr2("Chờ vạch vào vùng xanh rồi nhấc lên.","Wait for green before lifting it out.")
			return tr2("Chờ nguội rồi chạm để nhấc ra.","Wait for green, then tap to lift it out.") if rack else tr2("Chờ bột đủ lạnh rồi chạm để lấy ra.","Wait for the dough to chill, then tap to take it out.")
		if bath:return tr2("Đã nguội. Kéo lên hoặc chạm để nhấc ra.","Cool enough. Lift up or tap to remove.")
		if work.job=="coolpaste":return tr2("Bột đã nguội bớt. Chạm âu để thêm trứng.","Cooled. Tap the bowl for the egg step.")
		return tr2("Đã nguội. Chạm để nhấc ra.","Cool enough. Tap to lift it out.") if rack else tr2("Bột đã lạnh. Chạm để lấy ra.","Chilled. Tap to take it out.")
	if not work.heating:
		if oven:return tr2("Chạm lò để nướng, chạm lại ở vùng xanh.","Tap the oven to bake. Tap again on green.")
		if pot:return tr2("Chạm ấm để ủ, chạm lại ở vùng xanh.","Tap the pot to steep. Tap again on green.")
		return tr2("Chạm để bắt đầu, chạm lại ở vùng xanh.","Tap to start. Tap again on green.")
	if work.band()=="late":
		if oven:return tr2("Bánh cháy rồi. Chạm lò để bỏ mẻ này.","Burnt batch. Tap the oven to discard it.")
		if pot:return tr2("Trà đã đắng. Chạm ấm để làm lại.","Bitter tea. Tap the pot to start over.")
		return tr2("Quá giờ rồi. Chạm để làm lại.","Too late. Tap to try again.")
	if work.band()=="good":
		if oven:return tr2("Chạm lò để lấy bánh ra ngay!","Tap the oven to take the tray out now!")
		if pot:return tr2("Trà vừa tới. Chạm ấm để dừng ủ!","Tea is ready. Tap the pot now!")
		return tr2("Chạm ngay để dừng!","Tap now to stop!")
	return tr2("Chờ vạch vào vùng xanh rồi chạm lần nữa.","Wait for green, then tap again.")

func _hold_hint() -> String:
	if s.held:
		if work.band()=="good":return tr2("Thả tay ngay!","Release now!")
		if work.band()=="late":return tr2("Quá tay rồi. Thả ra để thử lại.","Too much. Release to try again.")
		if work.job=="steam":
			if work.fraction()<.24:return tr2("Đưa đầu vòi vào sữa…","Lower the wand into the milk…")
			if work.fraction()<.53:return tr2("Tạo bọt ở sát mặt sữa…","Stretch the surface…")
			return tr2("Để sữa xoáy mịn. Thả ở vùng xanh.","Roll the milk. Release on green.")
		if work.job=="extract" and work.ms<work.spout_delay()*1000:return tr2("Làm ướt bột trước khi chiết…","Pre-wetting the grounds…")
		if work.can_feather() and s.input_action=="hold":
			if s.motion.pour_rate<.90:return tr2("Rót chậm. Thả tay ở vùng xanh.","Slow pour. Release on green.")
			return tr2("Kéo xuống để rót chậm. Thả ở vùng xanh.","Slide down to slow the pour. Release on green.")
		return tr2("Giữ tiếp, thả khi vạch vào vùng xanh.","Keep holding. Release on green.")
	match work.job:
		"extract":return tr2("Giữ máy để chiết, thả ở vùng xanh.","Hold the machine to extract. Release on green.")
		"steam":return tr2("Giữ ca sữa, thả ở vùng xanh.","Hold the milk pitcher. Release on green.")
		"tamp":return tr2("Giữ tay nén, thả ở vùng xanh.","Hold the tamper. Release on green.")
		"pipe","cream","fill":return tr2("Giữ túi bắt kem, thả ở vùng xanh.","Hold the piping bag. Release on green.")
		"lime","juice","kumquat","cake_juice":return tr2("Giữ để vắt, thả ở vùng xanh.","Hold the fruit to squeeze. Release on green.")
		"blend":return tr2("Giữ máy để xay, thả ở vùng xanh.","Hold the blender. Release on green.")
		"warm","water":return tr2("Giữ ấm để rót, thả ở vùng xanh.","Hold the kettle to pour. Release on green.")
		"matcha":return tr2("Giữ chén matcha, thả ở vùng xanh.","Hold the matcha bowl. Release on green.")
	return tr2("Giữ dụng cụ để rót, thả ở vùng xanh.","Hold to pour. Release on green.")

func _timer_bar(r: Rect2) -> void:
	box(r,Color("#431e17"),13,Color("#f4bd72"),2)
	var band:=r.grow(-4)
	var span:=work.low/.87 if work.waiting else work.cap
	var start:=band.position.x+band.size.x*work.low/span
	var end:=band.end.x if work.waiting else band.position.x+band.size.x*work.high/span
	var xx:=band.position.x+band.size.x*minf(work.ms/span,1.0)
	if work.waiting and work.ms>=work.low:xx=(start+end)*.5
	var y:=band.get_center().y
	box(Rect2(band.position,Vector2(start-band.position.x,band.size.y)),Color("#ca7940"),7)
	box(Rect2(start,band.position.y,end-start,band.size.y),Color("#63d491"),3)
	if not work.waiting:box(Rect2(end,band.position.y,band.end.x-end,band.size.y),Color("#e55f43"),7)
	tick_mark(Vector2((start+end)*.5,y),band.size.y*.61,Color("#123c2c"))
	for x in ([start] if work.waiting else [start,end]):draw_line(Vector2(x,r.position.y-1),Vector2(x,r.end.y+1),CREAM,2,true)
	box(center(Vector2(xx,y),10,r.size.y+13),WHITE,6,INK,2)
	if work.method=="oven" or work.method=="steep":
		var x:=r.position.x+minf(36,r.size.x*.11)
		label("%.1f s"%(work.ms/1000.0),center(Vector2(x,y),65,r.size.y),15,WHITE,TITLE)
