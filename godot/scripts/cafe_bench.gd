class_name CafeBench
extends CafeWorktop
## Timed work, manual measurements and milk drawings each get a dedicated
## control surface. Never encode a hidden dose as a target, tick or progress.
var top: float
var cut: float
var board: Rect2

func _draw() -> void:
	if s==null or not s.preparing:return
	work=s.motion.task if s.motion.task else t.work
	var art:=work.method=="draw"
	top=147 if tall else (61 if small else 84)
	cut=h-((211 if work.portions else 189) if tall else (123 if small else 172))
	board=Rect2(0,top,w,cut-top)
	if art:_latte()
	else:paint_counter(board)
	_progress()
	_controls()

func _progress() -> void:
	var y:=cut-(32 if small or tall else 43)
	var text:=m.words(m.data.vessels[work.step.vessel])
	if work.arranging:text=tr2("Đĩa bánh","Dessert plate")
	elif work.portions:text=tr2("Ca đong","Measure")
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
		if work.ingredient!="" and s.menu.data.bins.has(work.ingredient):
			var dim:=66 if small else 95
			var ix:=side*.48
			var item:=center(Vector2(ix,y-dim*.40),dim*(2.06 if small else 1.57),dim*1.36)
			box(item,PAPER,15,COCOA,2,3)
			picture("bin-"+work.ingredient,center(Vector2(ix,item.position.y+dim*.53),dim,dim*.91))
			label(m.words(m.data.bins[work.ingredient]),Rect2(item.position.x+5,item.end.y-dim*.41,item.size.x-10,dim*.35),17,DARK,TITLE)
	if work.method=="draw" or s.motion.closing:return
	var width:=minf(w*.64,board.size.y*1.28) if not tall else w-14
	var r:=center(board.get_center()-Vector2(0,20 if tall else 0),width,board.size.y-(52 if tall else 2))
	match work.method:
		"stroke","circle":register("swipe",r,null,m.step_name(work.step))
		"pour","press","pulse":register("hold",r,null,m.step_name(work.step))
		"oven","steep":register("heat",r,null,m.step_name(work.step))
		"place":register("place",r,null,m.step_name(work.step))
		"scoop":register("scoop",r,null,m.step_name(work.step))

func _latte() -> void:
	cover("barista-morning",Rect2(0,0,w,h),Vector2(.45,.87))
	draw_rect(Rect2(0,0,w,h),Color("#4c230f32"))
	var r:=minf((board.size.y-(72 if tall else 14))*.322,w*(.245 if tall else .22))
	s.pen_center=board.get_center()-Vector2(0,23 if tall else 0)
	s.pen_radius=r
	var k:=r/100
	var p:=s.pen_center
	ellipse(p+Vector2(5,12),r*1.31,r*1.22,Color("#52271662"))
	kit("latte-tea" if t.recipe.zone=="matcha" else "latte-coffee",p+Vector2(8,-4)*k,k)
	foam(work.guide,p,r,true)
	foam(work.strokes,p,r)
	register("ink",center(p,r*2,r*2),null,tr2("Vẽ trên bọt sữa","Draw on the foam"))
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

func _controls() -> void:
	var d:=h-cut
	draw_rect(Rect2(0,cut-3,w,d+3),INK)
	draw_rect(Rect2(0,cut,w,d),WOOD)
	draw_rect(Rect2(0,cut,w,4),SUN)
	var fs:=22 if tall or small else 27
	var x:=w*.5 if tall else w*.313
	var tw:=w-27 if tall else w*.55
	var title:=m.step_name(work.step)
	if s.motion.closing:
		if work.method in RecipeStep.SWINGS:
			title+="  ·  %d / %d"%[s.motion.count,work.goal]
		if work.job=="cool":title=tr2("Nhấc ấm ra, để ráo","Lift and drain the pot")
		elif work.job=="chillshot":title=tr2("Nhấc ca espresso ra","Lift out the espresso")
		var by:=cut+d*.5
		label(title,center(Vector2(x,by-(23 if tall else 0)),tw,38),fs,WHITE,TITLE)
		var mid:=Vector2(w*.5 if tall else w*.79,by+(33 if tall else 0))
		var length:=minf(330,w*(.76 if tall else .34))
		box(center(mid,length,16),INK,8)
		box(Rect2(mid.x-length*.5,mid.y-8,maxf(9,s.motion.completion*length),16),MINT,8)
		return
	var hint:=""
	var key:=""
	var button:=""
	match work.method:
		"place":
			hint=tr2("Chạm dụng cụ hoặc bấm nút bên dưới.","Tap the tool or the action button.")
			key="place"
			button=title
		"press","pour","pulse":
			hint=tr2("Giữ rồi thả khi vạch vào vùng xanh.","Hold and release in the green zone.")
			key="hold"
			button=tr2("Giữ để rót","Hold to pour") if work.method=="pour" else tr2("Nhấn giữ","Hold")
			match work.job:
				"extract":button=tr2("Giữ để chiết","Hold to extract")
				"steam":button=tr2("Giữ để đánh sữa","Hold to steam")
				"tamp":button=tr2("Giữ để nén","Hold to tamp")
				"pipe","cream","fill":button=tr2("Giữ để bắt kem" if work.job!="pipe" else "Giữ để bắt bột","Hold to pipe")
				"lime","juice","kumquat","cake_juice":button=tr2("Giữ để vắt","Hold to squeeze")
			if work.method=="pulse":
				button=tr2("Giữ để xay","Hold to blend")
				title+="  ·  %d / %d"%[work.count,work.goal]
			if s.held:
				if work.band()=="good":button=tr2("Thả ngay!","Release!")
				elif work.band()=="late":button=tr2("Quá tay rồi","Too late")
				else:button=tr2("Giữ tiếp…","Keep holding…")
		"steep","oven":
			hint=tr2("Bắt đầu rồi bấm lần nữa ở vùng xanh.","Start, then tap again in the green zone.")
			key="heat"
			button=tr2("Bắt đầu","Start")
			if work.heating:
				button=tr2("Lấy bánh ra","Take it out") if work.method=="oven" else tr2("Dừng lại","Stop")
				if work.band()=="late":
					button=tr2("Làm lại","Try again")
					if work.job=="bake":hint=tr2("Bánh đã cháy. Bỏ mẻ này rồi lấy nguyên liệu mới.","Burnt batch. Discard it and collect more ingredients.")
					elif work.job=="steep":hint=tr2("Trà đã đắng. Bỏ phần trà này và ủ lại.","The tea is bitter. Discard it and brew fresh tea.")
					else:hint=tr2("Quá thời gian. Thử lại bước này nhé.","Too long. Try this step again.")
				elif work.job=="bake":hint=tr2("Lấy khay ra khi vạch vào vùng xanh.","Remove the tray when the marker reaches green.")
				elif work.job=="steep":
					hint=tr2("Dừng ủ ở vùng xanh để trà không bị đắng.","Stop in the green zone before the tea turns bitter.")
					button=tr2("Dừng ủ","Stop steeping")
		"stroke","circle":
			var visible_count:=s.motion.count if s.motion.task==work and s.motion.action=="stroke" else work.count
			title+="  ·  %d / %d"%[visible_count,work.goal]
			hint=tr2("Vuốt qua lại trên bàn hoặc bấm theo nhịp.","Swipe back and forth or tap in rhythm.") if work.method=="stroke" else tr2("Xoay tay trên bàn hoặc chạm từng vòng.","Draw circles or tap for each turn.")
			key="swipe"
			button=tr2("Xoay một vòng","One turn") if work.method=="circle" else tr2("Đổi hướng","Alternate") if work.count>0 else tr2("Bắt đầu","Start")
			if work.job=="strain":
				hint=tr2("Lắc nhẹ rây để bột rơi đều vào chén khô.","Shake gently to sift into the dry bowl.")
				button=tr2("Rây một nhịp","Sift once")
			elif work.job=="shake":
				hint=tr2("Giữ chặt nắp, lắc đều từ bên này sang bên kia.","Keep the lid secure. Shake from side to side.")
				button=tr2("Lắc một nhịp","Shake once")
			elif work.job=="whisk":
				hint=tr2("Đánh zích zắc để tạo lớp bọt mịn.","Whisk in a zigzag for a fine foam.")
				button=tr2("Đánh một nhịp","Whisk once")
			elif work.job=="fold_dry":
				hint=tr2("Vét từ đáy âu, đảo nhẹ bột lên trên.","Lift from the bottom and gently fold over.")
				button=tr2("Đảo một vòng","Fold once")
			elif work.job=="glaze_orange":
				hint=tr2("Rưới đường cam dọc mép bánh rồi đổi chiều.","Drizzle along the edge, then reverse.")
				button=tr2("Rưới một lượt","Drizzle once")
		"scoop":
			var unit:=int(work.step.get("unit",1))
			key="scoop"
			if work.portions:
				title+="   ·   "+m.measure(work.step,work.count)
				hint=tr2("Nhớ lời dặn của khách, đong rồi chốt.","Remember the guest’s note. Measure and confirm.")
				button=tr2("Thêm %d ml","Add %d ml")%unit if unit>1 else tr2("Múc thêm","Scoop")
				if work.arranging:
					button=tr2("Gắp một quả","Place a berry")
					hint=tr2("Gắp dâu lên kem. Bấm − để gắp ra.","Place berries on the cream. Use − to take one off.")
			else:
				title+="  ·  %d / %d"%[work.count,work.goal]
				hint=tr2("Chạm mỗi lần để lấy một phần.","Tap once per portion.")
				button=tr2("Thêm một phần","Add a portion")
				if work.job=="flour":
					hint=tr2("Rây từng phần để bột tơi, không vón cục.","Sift in batches to keep the flour loose.")
					button=tr2("Rây bột","Sift flour")
				elif work.job=="egg_paste":
					hint=tr2("Đảo cho bột quyện trứng rồi thêm phần tiếp.","Fold in each batch before adding more.")
					button=tr2("Thêm trứng và đảo","Pour and fold")
		"draw":
			hint=tr2("Vẽ theo nét chấm. Có thể nhấc tay để vẽ nét mới.","Trace the dots. Lift to start a new line.")
			title+="  ·  %d%%"%work.grade
			key="confirm"
			button=tr2("Hoàn tất","Finish")
	if s.learning(s.lessons.method(work)) and not s.held and not work.heating:
		if work.portions and not work.arranging:hint=tr2("Bấm − để bớt. Quên lượng thì Xem đơn.","Use − to adjust. Check Orders for amounts.")
		elif work.method=="oven":hint=tr2("Bấm bắt đầu, chờ vùng xanh rồi lấy bánh ra.","Start the oven. Take the tray out in the green zone.")
		elif work.method=="steep":hint=tr2("Chạm để tính giờ. Chạm lần nữa khi vạch vào ô xanh.","Tap to start timing. Tap again on green.")
		elif work.method=="pour":hint=tr2("Giữ nút rót. Nhấc tay khi vạch chạm vùng xanh.","Hold to pour. Lift your finger in the green zone.")
		elif work.method=="draw":hint=tr2("Rê theo đường chấm từ đầu đến cuối rồi xác nhận.","Follow the dotted path from end to end, then confirm.")
	if work.method=="place" and s.learning("bake" if t.recipe.zone=="oven" else "prepare"):
		hint=tr2("Bấm nút vàng để làm bước đầu. Mỗi dụng cụ có cách dùng riêng.","Tap the gold button to begin. Each tool has its own gesture.")
	if work.job=="warm" and work.band()=="early":
		hint=tr2("Rót nước ấm vào bột. Thả tay ở vùng xanh.","Pour warm water onto the powder. Release on green.")
	elif work.job in RecipeStep.BATHS:
		var tea:=work.job=="cool"
		button=tr2("Đặt vào thau đá","Set in ice bath")
		hint=tr2("Ngâm đá bên ngoài ấm để trà không bị loãng.","Cool the pot in ice without diluting the tea.") if tea else tr2("Làm nguội ca espresso trước khi pha với sữa.","Cool the espresso before adding milk.")
		if work.heating:
			if work.running():
				button=tr2("Đang làm nguội…","Cooling…")
				hint=tr2("Chờ hơi nóng tan. Có thể làm đơn khác.","Let the steam fade. You can work on another order.") if s.shift.can_swap() else tr2("Chờ hơi nóng tan rồi nhấc ra ở vùng xanh.","Wait for green, then lift it out of the ice.")
			else:
				button=tr2("Nhấc ấm ra","Lift out pot") if tea else tr2("Nhấc ca ra","Lift out shot")
				hint=tr2("Đã nguội. Nhấc ra khi sẵn sàng.","Cool enough. Lift it out when ready.")
	elif work.waiting:
		var chilled:=work.job not in ["rest","coolpaste"]
		hint=tr2("Chờ bột đủ lạnh, rồi lấy ra khi sẵn sàng.","Chill the dough, then take it out when ready.") if chilled else tr2("Đợi nguội rồi làm tiếp. Có thể tranh thủ làm đơn khác.","Let it cool. You can work on another order while you wait.")
		button=tr2("Cất vào tủ mát","Refrigerate") if chilled else tr2("Để nguội","Let cool")
		if work.heating:
			var done:=work.band()=="good"
			button=tr2("Lấy ra","Take it out") if chilled else tr2("Làm tiếp","Continue")
			if done:hint=tr2("Đã đủ lạnh. Lấy ra khi sẵn sàng.","Chilled. Take it out when ready.") if chilled else tr2("Đã nguội. Có thể làm tiếp.","Cool enough. You can continue.")
			else:button=tr2("Đang làm lạnh…","Chilling…") if chilled else tr2("Đang để nguội…","Cooling…")
	elif work.job=="steep" and work.heating and work.band()=="good":
		button=tr2("Dừng ủ ngay","Stop steeping")
		hint=tr2("Trà đã lên màu. Dừng ủ để giữ vị thơm.","The tea is brewed. Stop now to keep its aroma.")
	elif work.job in ["rise","proof"] and work.band()!="late":
		button=tr2("Ủ bột","Proof dough") if not work.heating else tr2("Dừng ủ","End proof")
		hint=tr2("Canh bột nở, dừng ủ khi vạch vào vùng xanh.","Watch the dough rise. Stop on green.")
	elif work.job=="steam" and s.held and work.band()=="early":
		hint=tr2("Đưa đầu vòi vào sữa…","Lower the wand into the milk…") if work.fraction()<.24 else (tr2("Tạo bọt ở sát mặt sữa…","Stretch the surface…") if work.fraction()<.53 else tr2("Để sữa xoáy mịn. Thả ở vùng xanh.","Roll the milk. Release on green."))
	elif work.job=="extract" and s.held and work.band()=="early":
		hint=tr2("Làm ướt bột trước khi chiết…","Pre-wetting the grounds…") if work.ms<work.spout_delay()*1000 else tr2("Theo dõi dòng cà phê. Thả ở vùng xanh.","Watch the espresso flow. Release on green.")
	var title_y:=cut+(28 if tall or small else 40)
	var hint_y:=title_y+(28 if tall and (work.portions or work.method=="draw") else (34 if tall or small else 43))
	label(title,center(Vector2(x,title_y),tw,36),fs,WHITE,TITLE)
	prose(hint,center(Vector2(x,hint_y),tw,35 if not tall else 44),17 if small or tall else 20,SUN,1)
	var timed:=work.method in RecipeStep.TIMERS
	if timed:_timer_bar(center(Vector2(x,cut+(100 if tall else (93 if small else 128))),tw*.91,24 if small or tall else 31))
	var width:=w-30 if tall else w*.334
	var bh:=55 if small or tall else 69
	var pos:=Vector2(w*.5,h-44 if timed else h-59) if tall else Vector2(w*.79,cut+d*.5)
	if work.portions:
		var side:=minf(62,width*.21)
		var a:=width-side-10
		var y:=cut+109 if tall else cut+d*.275
		var ch:=48 if small else 53
		var x0:=pos.x-width*.5
		action(Rect2(x0,y-ch*.5,side,ch),"remove","−",null,"paper" if work.count else "mute",29)
		action(Rect2(x0+side+10,y-ch*.5,a,ch),"scoop",button,null,"mint",20,"E")
		var confirm:=tr2("Xong trang trí","Finish topping") if work.arranging else tr2("Chốt lượng","Confirm amount")
		action(center(Vector2(pos.x,cut+d-(41 if tall or not small else 32)),width,ch),"confirm",confirm,null,"gold" if work.count else "mute",21,"C")
	elif work.method=="draw":
		var y:=cut+(101.0 if tall else d*.28)
		var ch:=45 if small else 47
		var x0:=pos.x-width*.5
		action(Rect2(x0,y-ch*.5,width*.52-4,ch),"undo",tr2("Lùi một nét","Undo"),null,"paper",18)
		action(Rect2(x0+width*.52+4,y-ch*.5,width*.48-4,ch),"clear",tr2("Xóa hết","Clear"),null,"paper",18)
		action(center(Vector2(pos.x,h-(36 if tall or small else 44)),width,ch),"confirm",button,null,"gold",21,"C")
	else:
		var mode:="gold"
		if timed and (work.heating or s.held):
			if work.band()=="good":mode="green"
			elif work.band()=="late":mode="red"
		action(center(pos,width,bh),key,button,null,mode,22 if tall or small else 25,"E")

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
