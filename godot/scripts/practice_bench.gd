extends CafeBench
## A second set of hands at the same workbench. Its sample ticket is never
## routed to the till, the stockroom, the lesson log or the player's archive.
signal leave
var input: CafeInput
var audio: CafeAudio
var origin:=0
var finished:=false
var suspended:=false
var pending_step:=false
var corrections:=0
var single_step:=false
var clean_rounds:=0
const DRILL_GOAL:=3

func setup(owner_state: CafeSession,sound: CafeAudio) -> void:
	var sample:=CafeSession.new()
	# Share immutable art and the paint caches only. No player archive or
	# account is attached to this session, even when the player signs in again.
	sample.textures=owner_state.textures
	sample.styles=owner_state.styles
	sample.entered=true
	sample.sound=false
	sample.music=false
	bind(sample)
	audio=sound
	input=CafeInput.new(sample)
	input.command.connect(_command)
	input.interacted.connect(audio.wake)

func reshape(player: CafeSession) -> void:
	input.reset()
	s.layout(player.canvas*player.zoom,player.mobile)
	s.actions.clear()
	refresh()

func begin(player: CafeSession,id: String,index: int,single: bool=false) -> void:
	s.menu.language=player.menu.language
	s.first_help=player.first_help
	s.assist=player.assist
	s.quiet=player.quiet
	s.southpaw=player.southpaw
	s.clothing=player.clothing.duplicate()
	s.recipe_sale=player.recipe_sale.duplicate(true)
	var number:=int(s.recipe_sale.get("n",-1))
	s.shift.current=CounterTicket.new(m,maxi(number,0))
	t=s.current
	# Replay a paid bill with its original amounts, staff and difficulty.
	# Standard menu entries and expired receipts use the house recipe.
	if number<0 or t.guest.dish!=id:t.substitute(id)
	t.cat=s.recipe_sale.get("cat",m.expert(0,id))
	t.phase="make"
	t.tray=t.recipe.needs.duplicate()
	t.foot=FloorPlan.TABLE
	origin=index
	corrections=0
	single_step=single
	clean_rounds=0
	visible=true
	reshape(player)
	_start_at(index)

func _start_at(index: int) -> void:
	input.reset()
	s.motion.clear()
	s.actions.clear()
	s.shift.sequence+=1
	s.ttl=0
	s.age=0
	s.bounce=0
	t.art.clear()
	t.open_task(index)
	pending_step=false
	finished=false
	suspended=false
	refresh()

func finish() -> void:
	input.reset()
	s.motion.clear()
	s.actions.clear()
	s.recipe_sale={}
	visible=false
	audio.sync()

func suspend() -> void:
	if suspended or finished:return
	input.reset()
	suspended=true
	s.actions.clear()
	audio.sync()
	refresh()

func handle(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode in [KEY_ESCAPE,KEY_B]:_command("exit_practice")
		elif event.keycode==KEY_P:_command("pause")
		elif event.keycode==KEY_R and not suspended:_command("repeat")
		elif event.keycode in [KEY_ENTER,KEY_KP_ENTER,KEY_SPACE,KEY_E] and (finished or suspended):
			_command("resume" if suspended else "repeat")
		else:input.event(event)
	else:input.event(event)
	if visible:refresh()

func _command(key: String,arg: Variant=null) -> void:
	if not visible:return
	if key=="exit_practice":
		leave.emit()
		return
	if key in ["pause","resume"]:
		if finished:return
		if not suspended:suspend()
		else:
			suspended=false
			s.actions.clear()
			input.reset()
			refresh()
		return
	if suspended:return
	if key=="repeat":
		if single_step:
			if not finished:clean_rounds=0
			corrections=0
			_start_at(origin)
			return
		if finished:
			origin=0
			corrections=0
		_start_at(0 if finished else t.active_index)
		return
	if finished or pending_step or s.motion.closing:return
	var step:=t.work
	if key=="hold":
		step.begin_hold()
		s.motion.begin_hold(step)
		return
	if key=="release" and s.motion.action=="release":return
	if key not in ["scoop","confirm","place","remove","stroke","clear","undo","heat","release"]:return
	var outcome:=step.act(key,int(arg) if arg is int else 0)
	if outcome=="invalid":return
	s.shift.sequence+=1
	if not s.quiet:
		s.motion.record(step,key,outcome,s.pickup_u,s.stroke_axis,s.stroke_preview)
		if outcome=="done" and step.index+1==t.jobs.size():s.motion.show_drink(step)
	if s.quiet or outcome not in ["done","more","measure","less","pulse"]:audio.note(outcome,step.job)
	s.ttl=0
	match outcome:
		"done":
			input.reset()
			s.actions.clear()
			pending_step=true
			if step.method=="draw":t.art=step.strokes.duplicate(true)
			if not s.motion.closing:_advance_step()
		"portion_error":
			corrections+=1
			var amount:=m.measure(step.step,absi(step.count-step.goal))
			s.toast((tr2("Bớt %s nhé","Remove %s") if step.count>step.goal else tr2("Thêm %s nhé","Add %s"))%amount,false,3)
		"burnt","strong","over":
			corrections+=1
			_start_at(step.index)
			s.toast(tr2("Quá tay rồi · Thử lại bước này","Too late · Try this step again"),false,2.6)
		"bad_art":
			corrections+=1
			s.toast(tr2("Vẽ theo nét chấm thêm một chút nhé","Follow more of the dotted line"),false,2.5)
		"early":s.toast(tr2("Chờ vạch vào vùng xanh","Wait for the green zone"),false)
		"short":s.toast(tr2("Giữ lâu hơn chút nhé","Hold a little longer"),false)
		"empty":s.toast(tr2("Thử một lượt trước nhé","Give it a try first"),false)
		"turn":s.toast(tr2("Đổi hướng nhé","Change direction"),false)
		"full":s.toast(tr2("Đã đầy · Kéo xuống để bớt","Full · Swipe down to remove one"),false)

func _advance_step() -> void:
	pending_step=false
	if not single_step and t.active_index+1<t.jobs.size():
		_start_at(t.active_index+1)
		return
	if single_step:
		clean_rounds=mini(clean_rounds+1,DRILL_GOAL) if corrections==0 else 0
	finished=true
	s.actions.clear()
	input.reset()
	audio.fx("bell")
	refresh()

func advance(dt: float) -> void:
	if suspended or finished:return
	s.clock+=dt
	s.scene_clock+=dt
	s.age+=dt
	var old_ttl:=s.ttl
	s.ttl=maxf(0,s.ttl-dt)
	var sound:=s.motion.advance(dt,s.held,s.pour_request())
	if sound!="":audio.fx(sound)
	if pending_step and not s.motion.closing:
		_advance_step()
		return
	var step:=t.work
	var was_early:=step.ms<step.low
	var timing:=step.running()
	step.tick(dt*1000,s.held and s.motion.action!="release",s.motion.pour_rate)
	if was_early and step.heating and step.ms>=step.low:audio.fx("bell")
	audio.counter(dt,s)
	if not s.quiet or s.held or s.pen_down or s.input_action=="handle" or timing or old_ttl>0:refresh()

func _draw() -> void:
	if s==null or not visible or not t or not t.work:return
	s.actions.clear()
	if finished:
		cover("barista-morning",Rect2(0,0,w,h))
		_result()
		return
	super._draw()
	if suspended:
		s.actions.clear()
		_result()
		return
	var y:=35 if small else 43
	var bh:=46 if small else 55
	var left:=11 if small or tall else 20
	var btn:=95 if tall else (128 if small else 164)
	var span:=minf(w-left*2-btn*2-18,520)
	var card:=Rect2(left,y-bh*.5,span,bh)
	box(card,TEAL,14,INK,2,3)
	var icon:=bh-4
	if span>255:picture(t.guest.dish,Rect2(left+4,y-icon*.5,icon,icon))
	else:icon=0
	var text_x:=left+icon+8
	var tw:=span-icon-16
	var name_tag:=m.name_of(t.guest.dish)
	var heading:=tr2("Tập làm bánh","Pastry practice") if t.recipe.zone=="oven" else tr2("Tập pha","Practice")
	if not s.recipe_sale.is_empty():heading=tr2("Tập đơn ","Order ")+m.ticket(t.number)
	if single_step:heading=tr2("Tập bước %d","Drill step %d")%(origin+1)
	label(heading,Rect2(text_x,y-bh*.46,tw,bh*.43),15,SUN,TITLE,0)
	label(name_tag,Rect2(text_x,y-bh*.04,tw,bh*.49),17 if tall or small else 21,WHITE,TITLE,0)
	action(center(Vector2(w-left-1.5*btn-9,y),btn,bh),"repeat",tr2("Tập lại","Retry"),null,"gold",18,"R" if not tall else "")
	action(center(Vector2(w-left-.5*btn,y),btn,bh),"exit_practice",tr2("Sổ món","Menu"),null,"paper",18,"Esc" if not tall else "")
	var hint:=""
	if work.portions:hint=tr2("Lượng mẫu · ","Sample · ")+m.amount(work.step)
	elif work.method=="draw":hint=m.amount(work.step)
	elif work.method in RecipeStep.TIMERS:hint=tr2("Mốc tập · %.1f giây","Aim for %.1f s")%(work.target*.001)
	if s.ttl>0:hint=s.notice
	if hint!="":
		var line_y:=106 if tall else (88 if small else 109)
		badge(hint,Vector2(w*.5,line_y),17,RED if s.ttl>0 else CREAM,WHITE if s.ttl>0 else COCOA,w-28)

func _result() -> void:
	draw_rect(Rect2(0,0,w,h),Color("#38190999"))
	var card:=center(Vector2(w,h)*.5,minf(534,w-28),minf(409,h-30))
	box(card,PAPER,24,INK,3,6)
	var x:=card.position.x+16
	var y:=card.position.y+15
	var span:=card.size.x-32
	var mid:=card.get_center().x
	var title:=tr2("Đã tập xong!","Practice complete!") if finished else tr2("Tạm dừng tập","Practice paused")
	if finished and single_step:
		title=tr2("Đã xong bước %d","Step %d complete")%(origin+1)
		if clean_rounds==DRILL_GOAL:title=tr2("Chuẩn 3 lần liền!","Three in a row!")
	label(title,Rect2(x,y,span,43),28,TEAL,TITLE)
	if finished and (not single_step or origin+1==t.jobs.size()):
		dish(t.guest.dish,t.art,Vector2(mid,y+112),128,int(s.recipe_sale.get("n",-1)))
	else:picture(t.cat,center(Vector2(mid,y+112),132,127))
	var subject:=m.step_name(t.work.step) if single_step else m.name_of(t.guest.dish)
	label(subject,Rect2(x,y+177,span,34),22,DARK,TITLE)
	var detail:=tr2("Bước %d/%d","Step %d/%d")%[t.work.index+1,t.jobs.size()]
	if finished:
		detail=tr2("Đạt %d bước · Sửa %d lần","%d steps · %d corrections")%[t.jobs.size()-origin,corrections]
		if single_step:
			detail=tr2("Chuỗi không cần sửa · %d/%d","Clean streak · %d/%d")%[clean_rounds,DRILL_GOAL]
	label(detail,Rect2(x,y+215,span,32),19,TAN,BODY)
	var area:=Rect2(x,y+254,span,43)
	box(area,PALE,12)
	label(tr2("Đơn, tiền và kho vẫn giữ nguyên","Your order, coins and stock are unchanged"),area.grow(-3),17,TEAL,TITLE)
	var bw:=(span-12)*.5
	var by:=card.end.y-76
	action(Rect2(x,by,bw,54),"exit_practice",tr2("Về sổ món","Menu book"),null,"paper",18)
	var retry:=tr2("Tập lại bước","Repeat step") if single_step else tr2("Tập từ đầu","Start over")
	action(Rect2(x+bw+12,by,bw,54),"repeat" if finished else "resume",retry if finished else tr2("Tập tiếp","Resume"),null,"gold",18)
