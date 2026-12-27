class_name CafeHome
extends CafePaint
## The lane and bedroom have the same floor coordinates in every aspect ratio.
## Keep travel, bathroom gestures and the pauseable shopping preview separate.
const BED_BASE:=Vector2(1347,722)
const FINISH_TEXT:={
	"brush":["Chải nốt bên phải","Finishing the last stroke"],
	"rinse":["Súc miệng","Rinsing"],
	"wash":["Rửa sạch bọt","Rinsing off the suds"],
	"dry":["Thấm khô hai má","Patting both cheeks dry"]
}
const WASH_STEPS:=[
	["Làm ướt mặt","Wet your face","Vỗ nước","Splash"],
	["Xoa bọt hai má","Lather both cheeks","Xoa bọt","Lather"],
	["Rửa sạch bọt","Rinse off the suds","Rửa sạch","Rinse off"]
]
const SPOTS:={
	"street":Rect2(1370,315,218,322),
	"sink":Rect2(133,198,330,459),
	"bed":Rect2(1100,365,500,371)
}
const STEPS:={
	"street":["Cửa xanh cuối ngõ","Green door down the lane","Vào nhà","Go inside"],
	"brush":["Đánh răng","Brush your teeth","Chải răng","Brush"],
	"rinse":["Súc miệng bằng nước sạch","Rinse with clean water","Súc miệng","Rinse"],
	"wash":["Rửa mặt","Wash your face","Rửa mặt","Wash"],
	"dry":["Lau mặt bằng khăn mềm","Pat dry with a soft towel","Lau khô","Pat dry"],
	"bed":["Đi tới giường","Walk to the bed","Lên giường","Get in bed"],
	"covers":["Đến giờ ngủ rồi","Time to sleep","Đắp chăn","Pull up quilt"]
}
var n: NightRoutine
var scene:=Transform2D.IDENTITY
var view:=Rect2()
var scale_by:=1.0
var scroll:=0.0
var area:=""
var band:=0.0
var top:=0.0
var bed_pose:=""
var sink_pose:=""

func _quilt_progress() -> float:
	if n.phase=="covers":return minf(s.quilt_drag,.96) if not s.quiet else 0.0
	if n.phase=="recap" or s.quiet:return 1.0
	var left:=maxf(.1,1.0-n.quilt_start)
	return lerpf(n.quilt_start,1.0,smoothstep(0.0,NightRoutine.TUCK_SECONDS*left,n.elapsed))

func _bed_pose() -> String:
	if n.phase not in ["covers","sleeping","recap"]:return ""
	if s.hopping:return "hop"
	var progress:=_quilt_progress()
	if progress<.12:return "sit"
	if progress<.34:return "grip"
	if progress<.69:return "yawn"
	if progress<.97:return "tuck"
	return "sleep"

func compose(dt: float) -> void:
	n=s.shift.night
	var outside:=n.phase=="street"
	var in_bed:=n.phase in ["covers","sleeping","recap"]
	band=145.0 if tall else (84.0 if small else 114.0)
	top=76.0 if tall and band>0 else 0.0
	var available:=h-band-top
	scale_by=maxf(available/941.0,minf(w/1672.0,available/898.0))
	if tall and not outside:scale_by=minf(scale_by,w/552.0)
	var span:=FloorPlan.CANVAS*scale_by
	var look:=BED_BASE.x if in_bed else n.foot.x
	if s.hopping:
		look=lerpf(lerpf(s.hop_from.x,BED_BASE.x,.35),BED_BASE.x,smoothstep(0,NightRoutine.HOP_SECONDS,s.scene_clock-s.hop_begin))
	if not in_bed:
		var range_x:=maxf(0.0,w*.5/scale_by-137)
		var toward:=NightRoutine.SINK.x if s.finishing_sink else (BED_BASE.x if n.phase=="bed" else n.goal().x)
		look=move_toward(look,toward,minf(absf(toward-look)*.35,range_x))
	var target:=clampf(w*.5-look*scale_by,minf(0,w-span.x),0.0) if span.x>=w else (w-span.x)*.5
	var room:="outside" if outside else "home"
	if area!=room or dt==0 or s.quiet or absf(target-scroll)>w*.72:
		scroll=target
	else:scroll=lerpf(scroll,target,1.0-exp(-dt*10.0))
	area=room
	view=Rect2(Vector2(roundf(scroll),top+(available-span.y)*.53),span)
	scene=xform(view.position,scale_by)

func _draw() -> void:
	if n==null or n.phase in ["day","shutter"]:return
	if s.book=="furniture":
		_catalog()
		return
	var outside:=n.phase=="street"
	var id:="mochi-lane" if outside else "mochi-home"
	draw_rect(Rect2(0,0,w,h),Color("#261c2a" if outside else "#572b1f"))
	if view.position.y>top+1:
		var upper:=view.position.y
		draw_texture_rect_region(s.icon(id),Rect2(0,0,w,upper),Rect2(30,0,850,69))
		draw_texture_rect_region(s.icon(id),Rect2(0,view.end.y,w,h-view.end.y),Rect2(511,813,719,128))
		draw_rect(Rect2(0,0,w,h),Color("#36172680"))
	if view.size.x<w-1.0:
		for i in range(2):
			var x:=0.0 if i==0 else view.end.x
			var side:=Rect2(x,0,view.position.x,h)
			draw_texture_rect_region(s.icon(id),side,Rect2(64,667,149,239))
			draw_rect(side,Color("#1e1027ba" if outside else "#381508ac"))
			var divider:=view.position.x if i==0 else view.end.x
			draw_line(Vector2(divider,0),Vector2(divider,h),INK,9)
			draw_line(Vector2(divider,0),Vector2(divider,h),TAN,3)
	set_space(scene)
	draw_texture_rect(s.icon(id),Rect2(Vector2.ZERO,FloorPlan.CANVAS),false)
	if outside:
		_street_lights()
	else:
		bed_pose=_bed_pose()
		_furnishings(n.equipped,bed_pose)
		if bed_pose=="hop":_jump()
	var in_bed:=n.phase in ["covers","sleeping","recap"]
	if not in_bed:_mochi(outside)
	set_space(Transform2D.IDENTITY)
	if not s.quiet and s.last_event=="inside" and s.age<.44:
		draw_rect(Rect2(0,0,w,h),Color(.18,.09,.13,.64*(1-smoothstep(0,.44,s.age))))
	if n.phase in ["sleeping","recap"]:
		draw_rect(Rect2(0,0,w,view.position.y),Color("#211b30"))
		draw_rect(Rect2(0,minf(h,view.end.y),w,h-minf(h,view.end.y)),Color("#211b30"))
		var dim:=1.0 if s.quiet or n.phase=="recap" else smoothstep(.0,1.8,n.elapsed)
		draw_rect(Rect2(0,0,w,h),Color(.035,.045,.17,.53*dim))
		if n.phase=="sleeping":
			pause_button(Vector2(w-42,37 if small or tall else 45),48)
			label(tr2("Ngủ ngon, Mochi","Good night, Mochi"),center(Vector2(w*.5,h-band*.47),w-38,48),24 if tall or small else 29,CREAM,TITLE)
			var point:=scene*Vector2(1369,430)
			for i in range(3 if bed_pose=="sleep" else 0):
				var u:=fmod(n.elapsed*.51+i/3.0,1.0) if not s.quiet else (i+.4)/3.0
				label("z",center(point+Vector2(35*u,-92*u),38,40),20+int(u*12),Color(CREAM,sin(u*PI)),TITLE)
		return
	if not s.hopping and not s.finishing_sink:_destination()
	_header(outside)
	_controls()

func _street_lights() -> void:
	if s.quiet:return
	for i in range(11):
		var u:=s.timer*.69+i*3.52
		var p:=Vector2(274+fmod(i*177.0,1164.0)+sin(u)*18,360+sin(i*1.67+u*.38)*162)
		var b:=maxf(0.0,cos(u))
		draw_circle(p,9,Color(1,.89,.48,.15*b),true,-1,true)
		draw_circle(p,3,Color(1,.97,.69,.91*b),true,-1,true)

func _furnishings(items: Dictionary, pose: String) -> void:
	var lit:=s.shift.lights()
	if lit>0:window_stars(Rect2(624,188,341,91),lit,pose!="preview")
	if items.has("print"):
		picture(items.print,Rect2(1190,152,314,236))
	if items.has("rug"):
		picture(items.rug,Rect2(506,626,520,243))
	if items.has("plant"):
		var at:=Vector2(503,686)
		ellipse(at,59,13,SOFT)
		picture(items.plant,Rect2(at-Vector2(104,243),Vector2(208,243)),WHITE,true)
	if items.has("lamp"):
		var at:=Vector2(1017,681)
		ellipse(at,78,12,SOFT)
		var glow:=at-Vector2(0,157)
		for i in range(4):
			draw_circle(glow,148-i*23,Color(1,.89,.4,.071),true,-1,true)
		picture(items.lamp,Rect2(at-Vector2(77,240),Vector2(154,240)),WHITE,true)
	var bed_id: String=items.bed
	if pose in ["sit","grip","yawn","tuck","sleep"]:bed_id+="-"+pose
	ellipse(BED_BASE-Vector2(0,7),248,23,SOFT)
	picture(bed_id,Rect2(BED_BASE-Vector2(244,375),Vector2(488,375)),Color.WHITE,true)

func _jump() -> void:
	# Crouch, then follow a short arc from the actual standing point to
	# the mattress. Shadow stays on the floor and fades near the pillow.
	var age:=s.scene_clock-s.hop_begin
	var f:=clampf((age-.15)/(NightRoutine.HOP_SECONDS-.15),0.0,1.0)
	var ground:=s.hop_from
	var landed:=BED_BASE+Vector2(-50,-105)
	var foot:=ground.lerp(landed,f)
	foot.y-=4.0*f*(1.0-f)*76
	var fade:=1.0-smoothstep(.0,.48,f)
	if fade>.01:ellipse(ground,94*fade,17*fade,Color(SOFT,SOFT.a*fade))
	var id:="pj-bend" if age<=.15 else "pj-hop"
	picture(id,Rect2(foot-Vector2(121,224),Vector2(242,227)),WHITE,true)

func _mochi(outside: bool) -> void:
	var foot:=n.foot
	var scale_cat:=lerpf(.96,1.10,smoothstep(687,855,foot.y))
	var gait:=fposmod(s.stride/158.0,1.0)
	var walking:=s.moving and not s.quiet
	var step:=sin(TAU*gait) if walking else 0.0
	var frame:=mini(3,floori(gait*4))
	ellipse(foot,96*scale_cat,19*scale_cat,SOFT)
	var pose:=xform(foot+Vector2(0,-absf(step)*5),scale_cat,step*.017)
	var face:=n.face
	var id:="pj-down"
	var finishing:=s.finishing_sink
	var task:=s.sink_action if finishing else n.phase
	var acting:=finishing or not s.moving and n.close_enough() and task in NightRoutine.FINISH_SECONDS
	sink_pose=""
	if acting:
		face="down"
		var beat:=int(NightRoutine.COUNTS.get(task,1)) if finishing else n.count
		match task:
			"brush":id="pj-up" if beat==0 else ("pj-brush-l" if beat%2==1 else "pj-brush-r")
			"rinse":id="pj-rinse"
			"wash":id="pj-calm" if beat==0 else ("pj-soap" if beat==2 else "pj-splash")
			"dry":id="pj-towel"
		sink_pose=id
		if not s.quiet:
			# Keep the paws grounded. The last sip and pat play once and
			# don't loop when the player puts the phone down.
			var u:=s.sink_fraction if finishing else clampf(s.age/.33,0,1)
			var lift:=sin(PI*u)
			match task:
				"brush":
					if beat>0:pose=pose.rotated_local(.036*sin(TAU*u)*(-1 if beat%2 else 1))
				"rinse":
					pose.origin.y-=5*lift
					pose=pose.rotated_local(.042*lift)
				"wash":
					pose.origin.y+=4*lift
					if beat==2:pose=pose.rotated_local(.034*sin(TAU*u))
				"dry":pose=pose.rotated_local(.055*sin(TAU*u))
	elif task=="bed" and n.close_enough() and not s.moving:
		face="down"
		id="pj-calm" if s.quiet or fposmod(s.age,5)>.95 and fposmod(s.age,5)<2.0 else "pj-yawn"
	elif task=="bed" and not s.moving and n.foot.distance_to(NightRoutine.SINK)<2:
		id="pj-calm"
	elif face=="up":id="pj-up"
	elif face in ["left","right"]:id="walk-pj-"+str(frame) if walking else "pj-right"
	if face=="left":pose.x=-pose.x
	set_space(scene*pose)
	if outside:
		var prefix:="side-" if face in ["left","right"] else ("back-" if face=="up" else "")
		if prefix=="side-" and walking:
			picture("walk-apron-"+str(frame),Rect2(-123,-214,246,216),WHITE,true)
			costume("mochi",Vector2(17,-69),19)
		else:cat("mochi",Rect2(-123,-214,246,216),prefix)
	else:
		picture(id,Rect2(-118,-222,236,227),Color.WHITE,true)
		if acting and id in ["pj-splash","pj-soap"] and not s.quiet and s.age<.46:
			for i in range(6):
				var u:=clampf((s.age-(i%3)*.045)/.36,0,1)
				var bubble:=id=="pj-soap"
				var drop:=Vector2((1 if i%2 else -1)*(72+u*45),-126-31*sin(u*PI)+u*u*(-52 if bubble else 88)-(i%3)*12)
				draw_circle(drop,7.5-u*4,Color(.77,.94,1,sin(u*PI)),not bubble,2 if bubble else -1,true)
	set_space(scene)

func _destination() -> void:
	var name_id:="street" if n.phase=="street" else ("bed" if n.phase in ["bed","covers"] else "sink")
	var rect: Rect2=scene*SPOTS[name_id]
	var near:=n.close_enough()
	var text:=tr2("Nhà Mochi","Mochi’s house") if name_id=="street" else (tr2("Giường","Bed") if name_id=="bed" else tr2("Bồn rửa","Sink"))
	var p:=Vector2(rect.get_center().x,rect.position.y-23)
	p.y=maxf(top+31 if tall else (91 if small else 106),p.y)
	if not near and (p.x<58 or p.x>w-58):
		var left:=p.x<58
		var q:=Vector2(34 if left else w-34,h*.49)
		draw_circle(q,25,INK,true,-1,true)
		draw_circle(q,22,GOLD,true,-1,true)
		arrow(q,Vector2.LEFT if left else Vector2.RIGHT,13,TEAL)
		register("night_go",center(q,64,64),null,text)
		return
	if not near:
		p.x=clampf(p.x,83,w-83)
		badge(text,p,17 if small or tall else 21)
		var tip:=p+Vector2(0,33+sin(s.timer*4)*3)
		draw_circle(tip,13,TEAL,true,-1,true)
		arrow(tip,Vector2.DOWN,9,SUN)
		register("night_go",rect.merge(center(p,137,56)),null,text)
	else:
		if name_id=="sink":rect=rect.merge(scene*Rect2(n.foot-Vector2(127,249),Vector2(254,267)))
		var gesture: String="night_gesture" if n.phase in NightRoutine.COUNTS else "night_step"
		if n.phase=="covers":gesture="quilt"
		register(gesture,rect,n.phase,text)

func _header(outside: bool) -> void:
	if tall:
		draw_rect(Rect2(0,0,w,top),Color("#23263f" if outside else "#603221"))
		draw_rect(Rect2(0,top-4,w,4),SUN)
	var y:=37.0 if small or tall else 45.0
	var day:=tr2("Tối ngày %d","Night %d")%s.shift.room.day
	badge(day,Vector2(88 if tall else 108,y),18 if small or tall else 22,TEAL,WHITE)
	if n.at_home() and not s.finishing_sink:
		var width:=minf(168,w-243) if tall else 180.0
		action(center(Vector2(w-84-width*.5,y),width,47 if tall or small else 53),"furniture",tr2("Nội thất","Furniture"),null,"paper",19,"F")
	pause_button(Vector2(w-42,y),48 if small or tall else 54)

func _controls() -> void:
	var near:=n.close_enough()
	var line: Array=WASH_STEPS[n.count] if n.phase=="wash" else STEPS[n.phase]
	var prompt:=tr2(line[0],line[1])
	var verb:=tr2(line[2],line[3])
	var hint:=tr2("Chạm vào nơi cần tới hoặc dùng cần điều khiển.","Tap a destination or move with the stick.") if s.mobile else tr2("Chạm đích đến hoặc đi bằng WASD.","Tap the destination or walk with WASD.")
	var count:=int(NightRoutine.COUNTS.get(n.phase,0))
	var waiting:=s.walk_to=="night"
	if not near:
		if n.phase=="street":verb=tr2("Đi về nhà","Walk home")
		elif n.phase=="bed":verb=tr2("Tới giường","Go to bed")
		else:
			prompt=tr2("Đến bồn rửa để đánh răng","Head to the sink to brush")
			verb=tr2("Tới bồn rửa","Go to sink")
		if waiting:verb=tr2("Dừng bước","Stop")
	elif count>0:
		prompt+="   %d / %d"%[n.count,count]
		hint=tr2("Vuốt qua lại trên Mochi hoặc bấm từng nhịp.","Swipe over Mochi or tap once for each stroke.")
	else:
		hint=tr2("Chạm vào cửa để vào nhà.","Tap the front door to enter.") if n.phase=="street" else tr2("Chạm vào đồ vật hoặc nút vàng để làm tiếp.","Tap the object or the gold button.")
	if n.phase=="covers":
		prompt=tr2("Vuốt lên để kéo chăn","Swipe up to pull the quilt")
		hint=tr2("Kéo chăn về phía gối hoặc bấm Đắp chăn.","Drag toward the pillow or use Pull up quilt.")
		if s.input_action=="quilt":
			prompt=tr2("Thả tay để ngủ","Release to sleep") if s.quilt_drag>=NightRoutine.PULL_TARGET else tr2("Kéo thêm một chút","Pull a little further")
	if s.learning("home") and n.phase=="street" and not near:
		hint=tr2("Chạm cửa nhà, tới nơi rồi mở cửa.","Tap the front door, then open it once you arrive.")
	if n.at_home() and n.phase=="brush" and not near and s.learning("decor"):
		hint=tr2("Mở Nội thất để xem thử miễn phí trước khi mua.","Open Furniture to try items for free before buying.")
	var y0:=h-band
	draw_rect(Rect2(0,y0-3,w,band+3),INK)
	draw_rect(Rect2(0,y0,w,band),WOOD)
	draw_rect(Rect2(0,y0,w,4),SUN)
	if s.finishing_sink:
		var desc:=m.words(FINISH_TEXT[s.sink_action])
		var cy:=y0+band*.5
		label(desc,center(Vector2(w*.5,cy-9),w-40,36),22 if tall or small else 26,CREAM,TITLE)
		var track:=center(Vector2(w*.5,cy+17),minf(310,w*.6),7)
		box(track,INK,4)
		track.size.x=maxf(6,track.size.x*s.sink_fraction)
		box(track,SUN,4)
		return
	if s.hopping:
		label(tr2("Mochi đang lên giường…","Mochi is getting into bed…"),center(Vector2(w*.5,y0+band*.5),w-32,42),21 if small or tall else 26,CREAM,TITLE)
		return
	if s.input_action=="quilt":
		var ratio:=minf(1,s.quilt_drag/NightRoutine.PULL_TARGET)
		draw_rect(Rect2(0,y0,w*ratio,7),MINT if ratio>=1 else GOLD)
	var y:=h-band*.5+(18 if tall else 0)
	var span:=minf(w-148,351) if tall else minf(w*.32,364)
	var edge:=span*.5+18
	var x:=w*.5 if tall else w*(.615 if s.southpaw else .385)
	var label_w:=w-25 if tall else w*.443
	var pad:=Vector2(w-72 if s.southpaw else 72,y)
	if n.can_move() and not (near and count>0):
		joystick(pad,40 if small else (45 if tall else 51))
	else:
		var mascot:="pj-down"
		match n.phase:
			"brush":mascot="pj-brush-l"
			"rinse":mascot="pj-rinse"
			"wash":mascot="pj-soap"
			"dry":mascot="pj-towel"
			"covers":mascot=n.equipped.bed+"-sleep"
		picture(mascot,center(pad,86,band*.74 if not tall else 80.0))
	var show_swipe:=tall and near and count>0
	label(prompt,center(Vector2(x,(y0+19 if show_swipe else y0+25) if tall else y-12),label_w,35),20 if tall or small else 26,WHITE,TITLE)
	if show_swipe:
		label(tr2("Vuốt qua lại trên Mochi hoặc chạm nút vàng","Swipe across Mochi or tap the gold button"),center(Vector2(x,y0+44),label_w,20),15,SUN)
	if not tall:label(hint,center(Vector2(x,y+18),label_w,26),16 if small else 18,SUN)
	var box_area:=center(Vector2(edge if s.southpaw else w-edge,y),span,55 if small else 63)
	if near:
		action(box_area,"night_step",verb,n.phase,"gold",22 if tall or small else 26,"E")
	else:
		action(box_area,"night_go",verb,null,"mint" if waiting else "gold",21 if tall or small else 25,"E")

func _catalog() -> void:
	# Browsing changes only the drawing. A separate, priced action commits.
	if interactive:s.actions.clear()
	draw_rect(Rect2(0,0,w,h),Color("#342022"))
	register("shield",Rect2(0,0,w,h))
	var pane:=center(Vector2(w,h)*.5,minf(w-18,1200),minf(h-21,909 if tall else 710))
	var pad:=12.0 if small or tall else 19.0
	box(pane,CREAM,23,COCOA,3,4)
	var left:=pane.position.x+pad
	var right:=pane.end.x-pad
	var width:=right-left
	var x:=pane.get_center().x
	var header_h:=61.0 if small or tall else 78.0
	var cy:=pane.position.y+header_h*.5
	var title_line:=tr2("Nội thất","Furniture") if tall else tr2("Trang trí nhà Mochi","Furnish Mochi’s home")
	label(title_line,Rect2(left+5,pane.position.y,width-219,header_h),24 if small or tall else 32,TEAL,TITLE,0)
	var purse:=center(Vector2(right-128,cy),132,41)
	box(purse,PAPER,19,TAN,2)
	picture("coin",center(Vector2(purse.position.x+23,cy),32,32))
	label(tr2("%d xu","%d coins")%s.shift.coins,Rect2(purse.position.x+42,cy-19,81,38),18,COCOA,TITLE)
	action(center(Vector2(right-25,cy),45,43),"back","×",null,"paper",28)
	var tabs_y:=pane.position.y+header_h
	var tab_h:=43.0 if small or tall else 52.0
	var slot: String=NightRoutine.SHOP[s.decor][0]
	var names: Array=[tr2("Giường","Beds"),tr2("Thảm","Rugs"),tr2("Cây","Plants"),tr2("Đèn","Lamps"),tr2("Tranh","Art")]
	var tab_step:=(width+6)/names.size()
	for i in range(names.size()):
		var tab_key: String=NightRoutine.SLOTS[i]
		action(Rect2(left+i*tab_step,tabs_y,tab_step-6,tab_h),"browse",names[i],tab_key,"green" if tab_key==slot else "paper",16 if tall else 20)
	var choices:=NightRoutine.variants(slot)
	var start:=tabs_y+tab_h+pad+2
	var bottom:=pane.end.y-pad-2
	var body_h:=bottom-start
	var photo_w:=width if tall else width*.586
	var photo_h:=minf(body_h*.465,photo_w*.565) if tall else body_h-39
	var factor:=minf(photo_w/1672.0,photo_h/941.0)
	var photo:=center(Vector2(left+photo_w*.5,start+photo_h*.5),1672*factor,941*factor)
	var sample:=n.equipped.duplicate()
	sample[slot]=s.decor
	box(photo.grow(3),INK,4)
	set_space(xform(photo.position,factor))
	draw_texture_rect(s.icon("mochi-home"),Rect2(Vector2.ZERO,FloorPlan.CANVAS),false)
	_furnishings(sample,"preview")
	set_space(Transform2D.IDENTITY)
	var mark:=tr2("Đang dùng","In use") if n.equipped.get(slot)==s.decor else tr2("Thử miễn phí","Free preview")
	badge(mark,Vector2(photo.position.x+64,photo.position.y+22),15,TEAL,WHITE,117)
	if not tall:
		label(tr2("Mua một lần, đổi lại miễn phí.","Buy once, switch back for free."),Rect2(left,bottom-35,photo_w,36),17,TAN,BODY)
	var side_x:=left if tall else left+photo_w+pad
	var side_w:=right-side_x
	var side_y:=start+photo_h+pad+2 if tall else start
	var buy_h:=54 if small or tall else 63
	var across:=tall and bottom-side_y-buy_h-pad<335.0
	var dy:=(bottom-side_y-buy_h-pad+6)/(1 if across else 3)
	var dx:=(side_w+6)/(3 if across else 1)
	for i in range(3):
		var id:=choices[i]
		var item:=Rect2(side_x+(dx*i if across else 0.0),side_y+(0.0 if across else dy*i),dx-6,dy-8)
		_option(id,item,across)
	var selected: Array=NightRoutine.SHOP[s.decor]
	var cost: int=selected[1]
	var can_pay:=s.shift.coins>=cost
	var caption:=tr2("Mua  ·  %d xu","Buy  ·  %d coins")%cost
	var skin:="gold"
	if s.decor in n.owned:
		caption=tr2("Đặt vào phòng","Place in room")
		if n.equipped.get(slot)==s.decor:
			caption=tr2("Cất vào tủ","Store item") if slot!="bed" else tr2("Đang dùng","In use")
			skin="paper" if slot!="bed" else "mute"
	elif not can_pay:
		caption=tr2("Còn thiếu %d xu","Need %d more coins")%(cost-s.shift.coins)
		skin="mute"
	var button:=Rect2(side_x,bottom-buy_h,side_w,buy_h)
	if skin=="mute":
		box(button,Color("#e6c8a4"),16,COCOA,2)
		label(caption,button.grow(-4),21,COCOA,TITLE)
	else:action(button,"furnish",caption,s.decor,skin,21,"E")
	if s.confirm_buy:_purchase(selected)

func _option(id: String, r: Rect2, across: bool) -> void:
	var info: Array=NightRoutine.SHOP[id]
	var name_tag:=m.words([info[2],info[3]])
	var selected:=s.decor==id
	var line:=tr2("%d xu","%d coins")%info[1]
	if id in n.owned:line=tr2("Đã có","Owned")
	if n.equipped.get(info[0])==id:line=tr2("Đang dùng","In use")
	box(r,PALE if selected else PAPER,14,TEAL if selected else Color("#c69561"),3 if selected else 2,2)
	var fs:=17 if tall or small else 21
	var icon_w:=minf(r.size.x*.37,r.size.y*1.32)
	var icon:=Rect2(r.position+Vector2(9,6),Vector2(icon_w-12,r.size.y-12))
	var text_box:=Rect2(r.position+Vector2(icon_w+6,3),Vector2(r.size.x-icon_w-14,r.size.y*.54))
	var price_box:=Rect2(r.position+Vector2(icon_w+6,r.size.y*.52),Vector2(r.size.x-icon_w-14,r.size.y*.4))
	if across:
		icon=Rect2(r.position+Vector2(6,7),Vector2(r.size.x-12,r.size.y-83))
		text_box=Rect2(r.position.x+5,r.end.y-74,r.size.x-10,44)
		price_box=Rect2(r.position.x+4,r.end.y-30,r.size.x-8,26)
	picture(id,icon)
	prose(name_tag,text_box,fs,TEAL if selected else DARK,1 if across else 0,TITLE)
	label(line,price_box,fs-1,TAN,BODY,1 if across else 0)
	if selected:
		var p:=r.position+Vector2(r.size.x-13,14)
		draw_circle(p,10,TEAL,true,-1,true)
		tick_mark(p,10)
	register("preview",r,id,name_tag)

func _purchase(selected: Array) -> void:
	if interactive:s.actions.clear()
	draw_rect(Rect2(0,0,w,h),Color("#261716bd"))
	register("shield",Rect2(0,0,w,h))
	var r:=center(Vector2(w,h)*.5,minf(w-27,533),333)
	var mid:=r.get_center().x
	var y:=r.position.y
	box(r,CREAM,25,COCOA,3,5)
	picture(s.decor,center(Vector2(mid,y+80),191,132))
	var title:=tr2("Mua %s?","Buy %s?")%m.words([selected[2],selected[3]])
	label(title,Rect2(r.position.x+14,y+151,r.size.x-28,40),24,TEAL,TITLE)
	var bill:=tr2("Trả %d xu, còn lại %d xu.\nCó thể cất và dùng lại miễn phí.","Pay %d coins, leaving %d.\nStore and reuse this item for free.")%[selected[1],s.shift.coins-selected[1]]
	prose(bill,Rect2(r.position.x+10,y+192,r.size.x-20,58),18,DARK,1)
	var part:=(r.size.x-42)*.5
	action(Rect2(r.position.x+15,y+261,part,53),"back",tr2("Để sau","Later"),null,"paper",20)
	action(Rect2(mid+6,y+261,part,53),"buy",tr2("Xác nhận","Buy now"),s.decor,"gold",20,"E")
