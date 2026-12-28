class_name CafeBooks
extends CafePaint
## The entrance and notebook use the same buttons as the café. Opening a
## page pauses work without revealing a guest's hidden portions.
const BIOS: Dictionary={
	"mochi":["Mochi nhớ mặt từng khách quen. Mỗi tối bạn ấy lại ngồi ở máy tính, đếm từng gói trà cho ngày mai.","Mochi knows every regular. Each evening she counts tea packs at the stockroom computer."],
	"muc":["Mực nghe tiếng máy xay là tỉnh ngủ. Đôi chân ngắn, tay nén cà phê chắc nhất quán.","Mực wakes to the grinder and tamps a particularly steady espresso."],
	"sua":["Sữa tỉ mỉ lọc trà và đánh matcha. Khi rảnh, bạn ấy tập vẽ lá nhỏ trên bọt sữa.","Sữa carefully strains tea and whisks matcha, practising tiny leaves in the foam."],
	"cam":["Cam mê xoài chín và thích nghe đá lách cách. Cái đuôi luôn lắc nhịp theo máy xay.","Cam loves ripe mangoes and the clatter of ice. His tail keeps time with the blender."],
	"bo":["Bơ có thể ngửi ra mẻ bánh đầu tiên vừa chín. Bạn ấy luôn để dành miếng giòn nhất cho Mít.","Bơ smells the moment a pastry is ready, saving the crispiest corner for Mít."],
	"mit":["Mít chạy bàn nhanh mà khéo. Thấy khay trống, gọi Mít tới lau bàn để đón khách tiếp nhé.","Mít carries trays through the room. Call her to clear the tables before the next guests arrive."]}
var panel: Rect2
var inner: Rect2
var foot_y: float
var title_h: float
var anchor:=-1
enum Shelf { ALL, UNTRIED, TRAIN, PERFECT }
var shelf:=Shelf.ALL
var first_dish:=0
var guide_items: Array=[]
var training_recipe:=false
const Postcard=preload("res://scripts/cafe_postcard.gd")
var photo_view: SubViewport
var photo: Postcard
var photo_area: Rect2
var photo_message:=""
var photo_retry_at:=0.0

func prepare_photo(row: Dictionary) -> void:
	photo_view=SubViewport.new()
	photo_view.size=Postcard.PIXELS
	photo_view.disable_3d=true
	photo_view.render_target_update_mode=SubViewport.UPDATE_ONCE
	add_child(photo_view)
	photo=Postcard.new()
	photo_view.add_child(photo)
	photo.compose(s,row)
	photo_message=""
	photo_retry_at=0.0

func close_photo() -> void:
	if photo_view:photo_view.queue_free()
	photo=null
	photo_view=null

func photo_png() -> PackedByteArray:
	if s.book!="photo" or not photo_view or not photo.subject.has_area():return PackedByteArray()
	var image:=photo_view.get_texture().get_image()
	if not image or image.is_empty():return PackedByteArray()
	return image.save_png_to_buffer()

func save_photo() -> void:
	# A double tap should never encode the same large frame twice.
	if s.clock<photo_retry_at:return
	var data:=photo_png()
	if data.is_empty():
		photo_message=tr2("Ảnh chưa sẵn sàng, thử lại nhé","Photo not ready. Try again")
		return
	photo_retry_at=s.clock+1.0
	var file_name:="Meow-Town-%03d-%s.png"%[photo.sale.n+1,photo.sale.dish]
	if OS.has_feature("web"):
		JavaScriptBridge.download_buffer(data,file_name,"image/png")
		photo_message=tr2("Đã gửi ảnh tới trình duyệt","Sent to your browser")
		return
	var dir:=OS.get_system_dir(OS.SYSTEM_DIR_DOWNLOADS)
	photo_message=tr2("Chưa lưu được ảnh","Couldn’t save photo")
	if dir.is_empty() or not DirAccess.dir_exists_absolute(dir):return
	var path:=dir.path_join(file_name)
	var i:=1
	while FileAccess.file_exists(path):
		path=dir.path_join(file_name.get_basename()+"-"+str(i)+".png")
		i+=1
	var file:=FileAccess.open(path,FileAccess.WRITE)
	if file:
		if file.store_buffer(data):photo_message=tr2("Đã lưu vào Tải xuống","Saved in Downloads")
		file.close()

func _postcard() -> void:
	s.page_count=1
	var back: Rect2
	var save: Rect2
	var note: Rect2
	register("back",Rect2(0,0,w,h))
	if tall:
		var width:=minf(minf(w-32,680),(h-159)*5.0/6.0)
		photo_area=center(Vector2(w*.5,h*.5-58),width,width*1.2)
		var y:=photo_area.end.y+43
		var span:=minf(w-28,maxf(width,402))
		back=center(Vector2(w*.5-span*.27,y),span*.44,51)
		save=center(Vector2(w*.5+span*.235,y),span*.53,51)
		note=center(Vector2(w*.5,y+55),span-8,33)
	else:
		# Landscape phones can use the full height for the photo. Keep
		# controls and download feedback completely outside the print.
		var width:=minf(minf(w-415,730),(h-50)*5.0/6.0)
		var span:=minf(w-width-78,356)
		var left:=(w-width-span-32)*.5
		photo_area=center(Vector2(left+width*.5,h*.5),width,width*1.2)
		var at:=Vector2(photo_area.end.x+32+span*.5,h*.5)
		var info:=center(at,span,332)
		box(info,PAPER,24,INK,3,5)
		register("shield",info)
		photo_mark(at-Vector2(0,125))
		label(tr2("Ảnh kỷ niệm","Keepsake"),center(at-Vector2(0,84),span-32,40),27,TEAL,TITLE)
		label(m.name_of(photo.sale.dish),center(at-Vector2(0,45),span-34,35),21,TAN,BODY)
		save=center(at+Vector2(0,10),span-44,54)
		back=center(at+Vector2(0,78),span-44,51)
		note=center(at+Vector2(0,134),span-24,35)
	box(photo_area.grow(3),PAPER,6,INK,3,5)
	draw_texture_rect(photo_view.get_texture(),photo_area,false)
	register("shield",photo_area)
	action(back,"back",tr2("Trở lại","Back"),null,"paper",19,"Esc")
	action(save,"save_photo",tr2("Lưu ảnh","Save photo"),null,"gold",20,"S")
	var message:=photo_message if photo_message!="" else "PNG  ·  900 × 1080"
	if tall:badge(message,note.get_center(),16,TEAL,CREAM,note.size.x)
	else:label(message,note,16,TEAL,TITLE)

func _draw() -> void:
	if not s:return
	if not s.entered:_title()
	if s.book=="" or s.book in ["room","monitor"]:return
	if interactive:s.actions.clear()
	draw_rect(Rect2(0,0,w,h),Color("#24150ec2"))
	register("shield",Rect2(0,0,w,h))
	if s.book=="photo":
		_postcard()
		return
	var title: String=""
	match s.book:
		"cabinet":title=s.location(t.opened)
		"launches":title=tr2("Món mới ngày %d","New on day %d")%s.shift.stock.tomorrow
		"coverage":title=tr2("Dự báo ngày %d","Day %d forecast")%s.shift.stock.tomorrow
		"forecast":title=m.words(m.data.bins[s.detail])
		"pause":title=tr2("Nghỉ một chút","Taking a break")
		"help":title=tr2("Học việc cùng Mochi","Learn with Mochi")
		"settings":title=tr2("Cài đặt","Settings")
		"guide":title=tr2("Sổ món","Menu book")
		"recipe":title=m.name_of(s.detail)
		"diary":title=tr2("Sổ ca","Shift journal")
		"sale":
			s.page=clampi(s.page,0,s.shift.history.size()-1)
			var sale: Dictionary=s.shift.history[s.page]
			title=m.ticket(sale.n)+"  ·  "+m.name_of(m.visit(sale.n).who)
		"stockbook":title=tr2("Tồn kho","Inventory")
		"staff":title=tr2("Nhà mình","Our cats")
	var max_w:=673 if s.book in ["pause","settings","forecast"] else 945
	var max_h:=592 if s.book in ["pause","forecast"] else 700
	panel=center(Vector2(w,h)*.5,minf(w-23,max_w),minf(h-25,max_h))
	box(panel,PAPER,23,INK,3,5)
	var left:=panel.position.x+15
	var width:=panel.size.x-30
	title_h=56 if small else 76
	var cy:=panel.position.y+title_h*.5+3
	var icon: String={"cabinet":t.opened,"launches":"diary","staff":"cats","diary":"diary","stockbook":"bin-dairy","guide":"cup","settings":"radio","recipe":s.detail}.get(s.book,"mochi")
	if s.book=="forecast":icon="bin-"+s.detail
	if s.book=="coverage":icon="diary"
	if s.book=="sale":icon=m.visit(s.shift.history[s.page].n).who
	picture(icon,center(Vector2(left+title_h*.43,cy),title_h*.81,title_h*.81))
	var heading:=center(Vector2(panel.get_center().x,cy),width-title_h*1.95,title_h-3)
	if s.book=="guide":
		label(title,center(heading.get_center()-Vector2(0,11),heading.size.x,title_h-23),22 if small else (26 if tall else 29),TEAL,TITLE)
		var count:=tr2("Đã mở %d · Đã bán %d","Unlocked %d · Served %d")%[_unlocked_count(),s.shift.records.size()]
		if shelf==Shelf.PERFECT:
			var lights:=s.shift.lights()
			count=tr2("Đèn sao %d/%d","Star lights %d/%d")%[lights,s.shift.light_goals.size()]
			if lights<s.shift.light_goals.size():count+=tr2(" · Còn %d món"," · %d to go")%(s.shift.light_goals[lights]-s.shift.mastered)
		if shelf==Shelf.TRAIN:count=tr2("Tập không tốn nguyên liệu","Practice uses no supplies")
		label(count,center(heading.get_center()+Vector2(0,12 if small else 17),heading.size.x,21),15 if small else 16,TAN,BODY)
	else:
		label(title,heading,23 if small or tall else 32,TEAL,TITLE)
	var close_btn:=center(Vector2(panel.end.x-41,cy),45,42)
	box(close_btn,CREAM,13,COCOA,2,2)
	for i in [-1,1]:
		var d:=Vector2(i,1)*8
		draw_line(close_btn.get_center()-d,close_btn.get_center()+d,COCOA,4,true)
	register("back",close_btn,null,tr2("Trở lại","Back"))
	var y:=panel.position.y+title_h+7
	draw_dashed_line(Vector2(left,y),Vector2(left+width,y),Color("#d09661"),2,8)
	var foot_h:=65 if small else 80
	foot_y=panel.end.y-foot_h*.55
	inner=Rect2(left,y+6,width,panel.end.y-y-foot_h-9)
	match s.book:
		"cabinet":_cabinet()
		"launches":_launches()
		"coverage":_coverage()
		"forecast":_forecast()
		"pause":_pause()
		"help":_help()
		"settings":_settings()
		"guide":_guide()
		"recipe":_recipe()
		"diary":_diary()
		"sale":_sale(s.shift.history[s.page])
		"stockbook":_inventory()
		"staff":_staff()

func _title() -> void:
	if interactive:s.actions.clear()
	var suffix:="-tall" if tall else ""
	var id:=("night" if s.shift.room.closing>0 else ("rain" if s.shift.room.weather()=="rain" else "cafe"))+suffix
	var tex:=s.icon(id)
	var k:=maxf(w/tex.get_width(),h/tex.get_height())
	var dim:=tex.get_size()*k
	var origin:=(Vector2(w,h)-dim)*.5
	draw_texture_rect(tex,Rect2(origin,dim),false)
	weather(Rect2(0,0,w,h))
	var sill:=origin.y+dim.y*(.526 if tall else .576)
	var mascot:=minf(dim.y*(.145 if tall else .221),w*.46)
	var p:=Vector2(w*.503,sill-mascot*.49+sin(s.timer*2)*2)
	ellipse(Vector2(p.x,sill),mascot*.55,mascot*.07,SOFT)
	cat("mochi",center(p,mascot*1.23,mascot))
	var menu_y:=h-(130 if tall else (70 if small else 112))
	var bw:=minf(w-62,403)
	var btn_h:=64 if tall or small else 78
	var title:=tr2("Mở cửa đón khách","Open the café")
	if s.launch:title=tr2("Tiếp tục  ·  Ngày %d","Continue  ·  Day %d")%s.shift.room.day
	action(center(Vector2(w*.5,menu_y),bw,btn_h),"start",title,null,"gold",25 if tall or small else 30,"E")
	var gap:=10
	var options: Array=[["help",tr2("Cách chơi","How to play")],["settings",tr2("Cài đặt","Settings")]]
	if tall:
		for i in range(2):
			action(center(Vector2(w*.5+(i-.5)*(bw+gap)*.5,menu_y+72),(bw-gap)*.5,53),options[i][0],options[i][1],null,"paper",18)
	else:
		for i in range(2):
			var x:=w*.5+(2*i-1)*(bw*.5+102)
			action(center(Vector2(x,menu_y),164,btn_h-9),options[i][0],options[i][1],null,"paper",21)
	if not s.saved:
		badge(tr2("Không lưu được. Kiểm tra quyền lưu hoặc tab khác.","Saving unavailable. Check storage access or other tabs."),Vector2(w*.5,40),18,RED,WHITE,w-20)
	elif s.launch:
		var summary:=tr2("Đã phục vụ %d khách  ·  %d xu","%d served  ·  %d coins")%[s.shift.served,s.shift.coins]
		badge(summary,Vector2(w*.5,menu_y-btn_h*.5-29),17 if tall or small else 20,TEAL,WHITE,w-32)

func _footer(title: String="",pages: int=0) -> void:
	var left:=inner.position.x
	var width:=inner.size.x
	var bh:=46 if small else 53
	if title=="":title=tr2("Quay lại","Back")
	if pages>1:
		pager(Vector2(left+width*.25,foot_y),s.page,pages,minf(226,width*.49),bh-3)
		action(center(Vector2(left+width*.761,foot_y),width*.455,bh),"back",title,null,"gold",19,"Esc")
	else:
		s.page_count=1
		action(center(Vector2(w*.5,foot_y),minf(366,width),bh),"back",title,null,"gold",21,"Esc")

func _pause() -> void:
	var links: Array=[
		["guide","cup",tr2("Sổ món","Menu book")],
		["staff","cats",tr2("Đội mèo","Our cats")],
		["diary","diary",tr2("Sổ ca","Journal")],
		["stockbook","bin-peach",tr2("Tồn kho","Inventory")],
		["help","hello",tr2("Cách chơi","How to play")],
		["settings","radio",tr2("Cài đặt","Settings")]]
	var dx:=(inner.size.x+9)*.5
	var dy:=(inner.size.y-35)/3
	for i in range(links.size()):
		var link: Array=links[i]
		var r:=Rect2(inner.position+Vector2((i%2)*dx+2,floori(i/2.0)*dy+6),Vector2(dx-13,dy-13))
		box(r,PALE if i<2 else CREAM,16,COCOA,2,3)
		var a:=minf(r.size.y-8,r.size.x*.36)
		picture(link[1],center(Vector2(r.position.x+a*.5+7,r.get_center().y),a,a))
		label(link[2],Rect2(r.position+Vector2(a+9,3),r.size-Vector2(a+15,6)),20 if tall or small else 24,DARK,TITLE)
		register(link[0],r,null,link[2])
	var state:=tr2("Tự động lưu  ·  Đồng hồ đã dừng","Autosave on  ·  Timers paused") if s.saved else tr2("Không lưu được. Kiểm tra tab trò chơi khác.","Save blocked. Check your other game tabs.")
	label(state,Rect2(inner.position.x,inner.end.y-34,inner.size.x,33),17,TEAL if s.saved else RED)
	if s.account:
		s.page_count=1
		var button_width:=(inner.size.x-14)*.5
		var bh:=46 if small else 53
		action(center(Vector2(inner.position.x+button_width*.5,foot_y),button_width,bh),"account",tr2("Tài khoản","Account"),null,"paper",19)
		action(center(Vector2(inner.end.x-button_width*.5,foot_y),button_width,bh),"back",tr2("Chơi tiếp","Resume"),null,"gold",20,"Esc")
	else:_footer(tr2("Chơi tiếp","Resume"))

func _settings() -> void:
	var labels: Array=[
		["language",tr2("Ngôn ngữ","Language")],
		["music",tr2("Nhạc trong quán","Music")],
		["sound",tr2("Âm thanh thao tác","Sound effects")],
		["first_help",tr2("Gợi ý khi làm lần đầu","First-time tips")],
		["assist",tr2("Chỉ tủ nguyên liệu tiếp theo","Highlight the next ingredient")],
		["southpaw",tr2("Cần di chuyển bên phải","Right-hand joystick")],
		["low_power",tr2("Tiết kiệm pin · 30 FPS","Power saving · 30 FPS")],
		["quiet",tr2("Giảm chuyển động","Reduced motion")]]
	var cols:=2 if small else 1
	var row_h:=(inner.size.y-66)/(labels.size()/cols)
	var dx:=inner.size.x/cols
	for i in range(labels.size()):
		var k:String=labels[i][0]
		var r:=Rect2(inner.position+Vector2((i%cols)*dx+3,floori(float(i)/cols)*row_h+3),Vector2(dx-6,row_h-5))
		var enabled:bool=m.language==1 if k=="language" else s.get(k)
		box(r,Color("#f6e9ca") if i%2==0 else CREAM,11)
		label(labels[i][1],Rect2(r.position+Vector2(11,0),Vector2(r.size.x-110,r.size.y)),17 if small or tall else 21,DARK,BODY,0)
		var knob:=center(Vector2(r.end.x-47,r.get_center().y),70,minf(36,r.size.y-4))
		box(knob,TEAL if enabled else TAN,18)
		if k=="language":label("EN" if enabled else "VI",knob,19,WHITE,TITLE)
		else:
			var off:=knob.size.x*.5-knob.size.y*.5
			var dot:=knob.get_center()+Vector2(off if enabled else -off,0)
			draw_circle(dot,knob.size.y*.5-3,WHITE,true,-1,true)
			if enabled:tick_mark(dot,knob.size.y*.37,TEAL)
		register("toggle",r,k,labels[i][1])
	var tip:=tr2("Bật giảm chuyển động nếu bạn muốn bớt hiệu ứng.","Turn on reduced motion for fewer visual effects.")
	if s.quiet:tip=tr2("Đã giảm chuyển động. Mèo bớt lắc, cảnh chuyển nhanh. Vẫn cần tự canh thời gian pha và nướng.","Reduced motion on. Less swaying and shorter transitions. You still need to time each step.")
	prose(tip,Rect2(inner.position.x+8,inner.end.y-61,inner.size.x-16,57),17,RED if s.quiet else TEAL,1)
	_footer()

func _help() -> void:
	var items: Array=[
		["mochi",tr2("Đón khách ở quầy","Welcome guests"),tr2("Di chuyển bằng WASD, phím mũi tên hoặc cần tròn. Chạm vào biển để đi thẳng tới đó. Nhấn E hoặc nút màu vàng để tương tác. Hỏi thêm nếu chưa rõ ý khách, rồi chọn món.","Move with WASD, arrows or the joystick. Tap a sign to walk there. Press E or the gold button to interact. Ask a follow-up if you need a clue, then recommend a dish.")],
		["diary",tr2("Nhớ đơn và chia việc","Remember the order"),tr2("Hỏi khách dùng tại quán hay mang về. Nhớ lượng đá, đường và lời dặn trước khi chọn mèo. Mèo có ngôi sao sẽ dễ canh thời gian hơn. Quên đơn thì bấm Xem đơn hoặc N để ra màn hình cạnh lò bánh.","Ask for here or to go. Remember the ice and sweetness before assigning a cat. The starred specialist has easier timing. Use Orders or N to visit the screen by the oven.")],
		["bin-peach",tr2("Tự tay pha từng món","Prepare by hand"),tr2("Chạm nguyên liệu trên phiếu để tìm tủ. Giữ bình để rót, thả ở vùng xanh. Chạm muỗng hoặc kéo vào ca để thêm. Kéo về khay để huỷ. Vuốt ca xuống để bớt, lên để chốt. Quên lượng thì Xem đơn.","Tap the ticket to find a cabinet. Hold to pour, release on green. Tap the scoop or drag to the jug. Return to the tray to cancel. Swipe the jug down to remove, up to finish. Check Orders for quantities.")],
		["heart-latte",tr2("Canh giờ và vẽ hình","Time and draw"),tr2("Chạm ấm hoặc lò để bắt đầu, chạm lại ở vùng xanh. Vuốt bình để lắc, xoay thìa để khuấy. Vẽ theo nét chấm. Vuốt quai tách lên để chốt, xuống để lùi một nét. Giữ quai để xoá hết.","Tap the pot or oven to start and again on green. Swipe the shaker, stir in circles. Trace the dots on the foam. Swipe the handle up to finish, down to undo. Hold it to clear the drawing.")],
		["mit",tr2("Giao đồ và dọn bàn","Serve and clear"),tr2("Đặt khay ở chuông vàng. Chọn đúng khách mang về hoặc chọn đúng bàn cho Mít. Mở Sảnh hoặc nhấn R để dọn khay. Để bẩn qua hai đơn nữa hoặc đến lúc đóng cửa sẽ mất 8 xu mỗi bàn.","Set the tray down by the bell. Pick the takeaway guest or the right table. Open Dining or press R to clear used trays. A dirty table costs 8 coins after two more orders or at closing.")],
		["tray",tr2("Hai đơn cùng lúc","Two at a time"),tr2("Nhấn Q đổi mèo. Tranh thủ lúc ủ hoặc nướng để làm đơn kia. Khi món đầu xong, có 25 giây đặt cả hai khay ở quầy để nhận 12 xu. Đồng hồ thưởng dừng khi phải chờ mèo làm xong động tác.","Q switches cats. Work on both orders while tea steeps or the oven runs. Once one dish is ready, park both trays within 25 seconds for 12 coins. The bonus timer pauses during locked actions.")],
		["bell",tr2("Giờ cao điểm","Peak hours"),tr2("Từ ngày 3, chọn Nhận thêm đơn. Làm gần xong cả hai món rồi mới hoàn tất món đầu. Đặt hai khay trong thời gian ghi trên nút và giao cả hai đơn 3 sao để nhận thêm xu ở đơn sau. Trễ mốc này vẫn có thưởng khay đôi trong 25 giây.","From day 3, take a second order. Get both dishes nearly ready before finishing one. Park both trays within the time shown and earn 3 stars on both orders for a tip on the second bill. Miss the target? The 25-second bonus still applies.")],
		["bin-dairy",tr2("Chuẩn bị cho ngày mai","Order for tomorrow"),tr2("Hết ca, cho Mochi vào kho, ngồi ở bàn rồi dùng máy tính. So lượng dùng được qua đêm với dự báo, tính số gói và chốt đơn. Hàng về sáng mai. Thiếu hàng dễ phải đổi món, mất 8 xu và nhận 1 sao.","At dusk, sit at the stockroom desk and use the computer. Compare overnight stock with demand, choose packs and confirm. Supplies arrive tomorrow. A substitute costs 8 coins and earns 1 star.")]]
	items.append(["cup",tr2("Thắp đèn ở nhà Mochi","Light up Mochi’s window"),tr2("Trong Sổ món, mở Cần luyện để tập lại mà không tốn nguyên liệu. Mỗi món bán được 3 sao tính một lần. Đạt 3, 10, 20, 35 món rồi cả thực đơn để thắp từng đèn sao. Về nhà buổi tối để ngắm nhé!","In the Menu book, choose Practise to rehearse for free. Each dish you serve with 3 stars counts once. Earn lights for 3, 10, 20, 35 dishes and the full menu. See them at home after closing!")])
	s.page=clampi(s.page,0,items.size()-1)
	var row:Array=items[s.page]
	var side:=minf(inner.size.y*.44,200) if tall else minf(inner.size.x*.31,inner.size.y*.74)
	var p:=Vector2(w*.5,inner.position.y+side*.55+8) if tall else Vector2(inner.position.x+inner.size.x*.19,inner.get_center().y)
	draw_circle(p,side*.54,Color("#fbe5b1"),true,-1,true)
	picture(row[0],center(p,side,side))
	var x:=inner.position.x+8 if tall else inner.position.x+inner.size.x*.39
	var y:=p.y+side*.6 if tall else inner.position.y+inner.size.y*.1
	var width:=inner.end.x-x-10
	label(row[1],Rect2(x,y,width,47),25 if tall or small else 29,TEAL,TITLE,1 if tall else 0)
	prose(row[2],Rect2(x,y+51,width,inner.end.y-y-58),20 if tall or small else 23,DARK,1 if tall else 0)
	_footer("",items.size())

func _staff() -> void:
	var ids:=BIOS.keys()
	var dx:=inner.size.x/ids.size()
	var sy:=minf(dx*1.16,inner.size.y*.26)
	for i in range(ids.size()):
		var id:String=ids[i]
		var slot:=Rect2(inner.position+Vector2(dx*i+2,4),Vector2(dx-4,sy))
		box(slot,SUN if id==s.card_name else CREAM,12,TAN,1)
		cat(id,Rect2(slot.position+Vector2(2,2),slot.size-Vector2(4,25)))
		label(m.name_of(id),Rect2(slot.position.x,slot.end.y-23,slot.size.x,23),16,COCOA,TITLE)
		register("cat",slot,id,m.name_of(id))
	var name_id:=s.card_name
	var outfit_h:=66 if not small else 50
	var area:=Rect2(inner.position.x,inner.position.y+sy+12,inner.size.x,inner.size.y-sy-18-outfit_h)
	var side:=area.size.y*.53 if tall else minf(area.size.y,area.size.x*.36)
	var pos:=Vector2(w*.5,area.position.y+side*.5) if tall else Vector2(area.position.x+area.size.x*.21,area.get_center().y)
	cat(name_id,center(pos,side*1.17,side))
	var x:=area.position.x+6 if tall else area.position.x+area.size.x*.42
	var y:=area.position.y+side if tall else area.position.y+8
	var wid:=area.end.x-x-12
	var info:=m.name_of(name_id)+"  ·  "+m.words(m.data.talents[name_id])
	label(info,Rect2(x,y,wid,39),24,TEAL,TITLE)
	prose(m.words(BIOS[name_id]),Rect2(x,y+40,wid,area.end.y-y-42),18 if tall or small else 22,DARK,1)
	var styles: Array=[tr2("Ban đầu","Original"),tr2("Nơ biển","Sea bow"),tr2("Hoa đào","Blossom"),tr2("Sao tím","Purple star")]
	var band:=inner.size.x*.25
	for i in range(4):
		action(Rect2(inner.position.x+i*band+3,inner.end.y-outfit_h+3,band-6,outfit_h-9),"outfit",styles[i],i,"gold" if i==s.clothing.get(name_id,0) else "mint",18)

func _unlocked_count() -> int:
	for i in range(m.data.dishes.size()):
		if not m.available(m.data.dishes[i],s.shift.room.day):return i
	return m.data.dishes.size()

func _shelves() -> Array:
	# Use lifetime bests, not the journal's last 30 receipts. Locked
	# recipes appear only in the full catalogue with their opening day.
	var groups: Array=[m.data.dishes,[],[],[]]
	var two_stars: Array=[]
	for id: String in m.data.dishes:
		if not m.available(id,s.shift.room.day):continue
		match int(s.shift.records.get(id,0)):
			0:groups[Shelf.UNTRIED].append(id)
			1:groups[Shelf.TRAIN].append(id)
			2:two_stars.append(id)
			3:groups[Shelf.PERFECT].append(id)
	groups[Shelf.TRAIN].append_array(two_stars)
	return groups

func _shelf_tabs(groups: Array) -> void:
	var names: Array=[tr2("Tất cả","All"),tr2("Chưa bán","Untried"),tr2("Cần luyện","Practise"),tr2("3 sao","3 stars")]
	var stops: Array=[0,.215,.50,.785,1.0] if inner.size.x<520 else [0,.25,.50,.75,1.0]
	for i in range(names.size()):
		var left: float=inner.position.x+inner.size.x*stops[i]+2
		var span: float=inner.size.x*(stops[i+1]-stops[i])-4
		var chip:=Rect2(left,inner.position.y+2,span,42)
		var on:=shelf==i
		var hover:=not s.mobile and chip.has_point(s.hovered)
		box(chip,TEAL if on else (SUN if hover else CREAM),12,TEAL if on else TAN,1,2)
		var caption: String=names[i]+" · "+str(groups[i].size())
		var number_width:=25 if inner.size.x<520 else 36
		var pill:=center(Vector2(chip.end.x-4-number_width*.5,chip.get_center().y),number_width,25)
		var space:=Rect2(left+3,chip.position.y,pill.position.x-left-6,chip.size.y)
		label(names[i],space,15 if inner.size.x<520 else 18,WHITE if on else DARK,TITLE)
		box(pill,SUN if on else PAPER,9)
		label(str(groups[i].size()),pill,14 if inner.size.x<520 else 16,COCOA,TITLE)
		register("shelf",chip,i,caption)

func _empty_shelf(area: Rect2) -> void:
	var tip: String
	match shelf:
		Shelf.UNTRIED:
			tip=tr2("Bạn đã bán hết các món đang mở!","You've served every available dish!")
			if s.shift.room.day<m.last_launch:
				for id: String in m.data.dishes:
					if m.available(id,s.shift.room.day):continue
					tip+=" "+tr2("Ngày %d có món mới.","New dishes on day %d.")%m.launch[id]
					break
		Shelf.TRAIN:
			tip=tr2("Món chưa đạt 3 sao sẽ hiện ở đây sau khi bạn phục vụ khách.","Once you serve a dish, it appears here until you earn 3 stars.")
		Shelf.PERFECT:
			tip=tr2("Bán %d món khác nhau đạt 3 sao để thắp đèn đầu tiên ở nhà Mochi.","Serve %d different dishes with 3 stars to light up Mochi’s first star at home.")%s.shift.light_goals[0]
	var size_by:=minf(126,area.size.y*.40)
	var p:=area.get_center()
	if shelf==Shelf.PERFECT:
		window_stars(center(p-Vector2(0,45),minf(area.size.x-32,330),minf(size_by,92)),0)
	else:picture("mochi",center(p-Vector2(0,49),size_by,size_by))
	prose(tip,center(p+Vector2(0,size_by*.50+3),minf(area.size.x-18,500),93),18,TEAL,1)

func training_sale(id: String) -> Dictionary:
	if shelf==Shelf.TRAIN:
		for row: Dictionary in s.shift.history:
			if row.dish==id and row.cut==0:return row
	return {}

# Offer one useful technique, without claiming it caused the low rating.
# A substitute or an expired bill uses the standard quantities.
func drill_for(id: String) -> Dictionary:
	var sale:=training_sale(id)
	var number:=int(sale.get("n",-1))
	var tasks:=m.served_tasks(number,id)
	var step:=0
	var best:=-1
	for i in range(tasks.size()):
		var item: Dictionary=tasks[i]
		# "swipe" is an input event. Recipes use stroke or circle.
		# Prefer a hands-on technique over waiting for something to cool.
		var weight:=int(item.method in RecipeStep.SWINGS)
		if item.manual:weight=2
		if item.job in ["extract","whisk","blend","lift","shake","steam"]:weight=3
		if item.job in ["steep","bake"]:weight=4
		if item.method=="draw":weight=5
		if weight>best:
			best=weight
			step=i
	return {"index":step,"title":m.step_name(tasks[step]),"n":number}

func _practice_tip(area: Rect2,id: String) -> void:
	var drill:=drill_for(id)
	var vertical:=area.size.x<525
	if area.size.y<(170 if vertical else 85):return
	var panel_tip:=center(area.get_center(),minf(area.size.x-8,730),minf(area.size.y-6,172 if vertical else 98))
	box(panel_tip,PALE,16,TEAL,1,2)
	var left:=panel_tip.position.x+12
	var width:=panel_tip.size.x-24
	var target:=tr2("Tập bước %d","Practise step %d")%(drill.index+1)
	var button:=center(Vector2(panel_tip.end.x-113,panel_tip.get_center().y),199,47)
	if vertical:button=center(Vector2(panel_tip.get_center().x,panel_tip.end.y-36),minf(254,width),47)
	else:width-=217
	var y:=panel_tip.get_center().y-(29 if vertical else 0)
	var guest: String=m.visit(drill.n).who if drill.n>=0 else "mochi"
	var by:=m.ticket(drill.n) if drill.n>=0 else tr2("Mẫu","House")
	picture(guest,center(Vector2(left+34,y),68,71))
	label(by+" · "+m.name_of(id),Rect2(left+79,y-37,width-81,33),18,TEAL,TITLE,0)
	prose(drill.title,Rect2(left+79,y-6,width-81,48),17,DARK,0,BODY)
	action(button,"drill",target,id,"gold",18)

func _light_tip(area: Rect2) -> void:
	if area.size.y<134:return
	var lights:=s.shift.lights()
	var note:=tr2("Đã thắp sáng cả cửa sổ nhà Mochi!","Mochi’s window is fully lit!")
	if lights<s.shift.light_goals.size():
		note=tr2("Đạt 3 sao ở %d món khác nhau để thắp đèn thứ %d tại nhà.","Serve %d different dishes with 3 stars to light star %d at home.")%[s.shift.light_goals[lights],lights+1]
	window_stars(center(area.get_center()-Vector2(0,28),minf(area.size.x-32,310),72),lights)
	prose(note,center(area.get_center()+Vector2(0,36),minf(area.size.x-16,510),57),17,TEAL,1)

func _guide() -> void:
	var groups:=_shelves()
	guide_items=groups[shelf]
	var grid:=Rect2(inner.position+Vector2(0,51),inner.size-Vector2(0,51))
	var cols:=2 if tall else 3
	var rows:=clampi(floori(grid.size.y/(88 if tall else 92)),2,5)
	var per:=rows*cols
	var pages:=maxi(1,ceili(float(guide_items.size())/per))
	_restore_page(per,pages)
	first_dish=s.page*per
	var dx:=grid.size.x/cols
	var dy:=grid.size.y/rows
	if guide_items.is_empty():_empty_shelf(grid)
	for i in range(per):
		var n:=first_dish+i
		if n>=guide_items.size():break
		var id:String=guide_items[n]
		var item:Dictionary=m.data.barMenu[id]
		var r:=Rect2(grid.position+Vector2((i%cols)*dx+3,floori(float(i)/cols)*dy+4),Vector2(dx-6,dy-9))
		var score:=int(s.shift.records.get(id,0))
		var hot:=not s.mobile and r.has_point(s.hovered) and m.available(id,s.shift.room.day)
		box(r,SUN if hot else (PALE if score==3 else CREAM),13,TEAL if score==3 else TAN,1,2)
		var a:=minf(r.size.y-8,dx*.34)
		var mid:=r.get_center().y
		picture(id,center(Vector2(r.position.x+4+a*.5,mid),a,a))
		var x:=r.position.x+a+7
		var tw:=r.end.x-x-7
		var title_hh:=minf(r.size.y-29,55)
		var title_y:=mid-(title_hh+23)*.5
		prose(m.name_of(id),Rect2(x,title_y,tw,title_hh),18 if tall or small else 21,DARK,0,TITLE)
		var price_y:=title_y+title_hh
		if not m.available(id,s.shift.room.day):
			label(tr2("Mở ngày %d","Day %d")%m.launch[id],Rect2(x,price_y,tw,23),16,TAN,TITLE,0)
			draw_rect(r.grow(-2),Color("#ffecc558"))
			continue
		picture("coin",Rect2(x,price_y+2,19,19))
		label(str(int(item.price)),Rect2(x+22,price_y,tw*.52-22,23),16,TEAL,BODY,0)
		if score>0:
			for j in range(3):
				star(Vector2(x+tw*.62+j*tw*.153,price_y+11),minf(tw*.070,11),GOLD if j<score else PAPER)
		register("detail",r,id,m.name_of(id))
	if not guide_items.is_empty():
		var taken:=ceili(float(mini(per,guide_items.size()-first_dish))/cols)
		var spare:=Rect2(grid.position+Vector2(0,taken*dy),Vector2(grid.size.x,grid.size.y-taken*dy))
		if shelf==Shelf.TRAIN:_practice_tip(spare,guide_items[first_dish])
		if shelf==Shelf.PERFECT:_light_tip(spare)
	_shelf_tabs(groups)
	_footer("",pages)

func _restore_page(rows: int,pages: int) -> void:
	if anchor>=0:
		s.page=floori(float(anchor)/rows)
		anchor=-1
	s.page=clampi(s.page,0,pages-1)

func _recipe() -> void:
	var n_order:=int(s.recipe_sale.get("n",-1))
	var sequence:=m.served_tasks(n_order,s.detail)
	var unlocked:=m.available(s.detail,s.shift.room.day)
	var intro:=51 if training_recipe else (39 if small else 49)
	var rows:=maxi(3,mini(9,floori((inner.size.y-intro)/50.0)))
	var pages:=ceili(float(sequence.size())/rows)
	_restore_page(rows,pages)
	var step:=(inner.size.y-intro)/rows
	var info:=Rect2(inner.position,Vector2(inner.size.x,intro-3))
	box(info,PALE,11)
	var hint:=tr2("Công thức mẫu · Tập không tốn nguyên liệu","House recipe · Practise without using supplies")
	if n_order>=0:hint=tr2("Tập lại đơn %s · Không tốn nguyên liệu","Practise order %s · No supplies used")%m.ticket(n_order)
	if not unlocked:hint=tr2("Xem trước · Tập từ ngày %d","Preview · Practise from day %d")%m.launch[s.detail]
	if training_recipe and unlocked:
		# The shelf can be full. Every dish still offers its own short drill.
		var drill:=drill_for(s.detail)
		var width:=122 if tall else 168
		var chip:=Rect2(info.end.x-width-4,info.position.y+3,width,info.size.y-6)
		var name_box:=Rect2(info.position+Vector2(6,0),Vector2(info.size.x-width-16,info.size.y))
		var from_order:=tr2("Đơn %s","Order %s")%m.ticket(n_order) if n_order>=0 else tr2("Mẫu","House")
		prose(from_order+" · "+drill.title,name_box,16,TEAL,0,TITLE)
		action(chip,"quick_step",tr2("Tập bước %d","Drill step %d")%(drill.index+1),s.detail,"gold",16)
	else:label(hint,info.grow(-5),16 if tall or small else 19,TEAL,TITLE)
	for i in range(rows):
		var n:=s.page*rows+i
		if n>=sequence.size():break
		var task:Dictionary=sequence[n]
		var area:=Rect2(inner.position+Vector2(0,intro+i*step+2),Vector2(inner.size.x,step-4))
		var focused:=unlocked and (s.focus==i or (not s.mobile and area.has_point(s.hovered)))
		box(area,SUN if focused else (CREAM if n%2==0 else PAPER),9)
		label(str(n+1),Rect2(area.position,Vector2(32,area.size.y)),17,TEAL,TITLE)
		var x:=area.position.x+34
		var name_tag:=m.step_name(task)
		var action_w:=(72 if tall else 99) if unlocked else 0
		var available:=area.end.x-x-action_w-12
		var vessel:=m.words(m.data.vessels[task.vessel])
		# Name actual measures. Do not label a transfer as an extra ingredient,
		# or give a count of scoops for garnishes put on the rim by hand.
		if task.manual or (task.method in ["pour","scoop"] and task.job not in ["serve","decant","fruit","garnish","pinch","flake"]):
			vessel+=" · "+m.amount(task)
		if tall:
			label(name_tag,Rect2(x,area.get_center().y-24,available,25),17,DARK,TITLE,0)
			label(vessel,Rect2(x,area.get_center().y,available,22),15,TAN,BODY,0)
		else:
			label(name_tag,Rect2(x,area.position.y,available*.64,area.size.y),19,DARK,BODY,0)
			label(vessel,Rect2(x+available*.66,area.position.y,available*.32,area.size.y),17,TAN,TITLE,2)
		if not unlocked:continue
		var chip:=center(Vector2(area.end.x-5-action_w*.5,area.get_center().y),action_w,minf(37,area.size.y-5))
		box(chip,TEAL,12)
		label(tr2("Tập","Practise"),chip.grow(-3),16,WHITE,TITLE)
		register("practise",area,n,name_tag)
	_footer("",pages)

func _diary() -> void:
	var day:=s.shift.room
	var headline:=tr2("Ngày %d   ·   %d xu   ·   ","Day %d   ·   %d coins   ·   ")%[day.day,s.shift.coins]+(tr2("Mưa","Rain") if day.weather()=="rain" else tr2("Nắng","Sun"))
	label(headline,Rect2(inner.position,Vector2(inner.size.x,38)),22,TEAL,TITLE)
	var text:=tr2("Bán %d xu   ·   Phí dọn %d   ·   Nhập hàng %d","Sales %d   ·   Cleaning %d   ·   Supplies %d")%[day.day_income,day.penalties,s.shift.stock.spent]
	label(text,Rect2(inner.position+Vector2(0,40),Vector2(inner.size.x,28)),17,TAN)
	var list:=s.shift.history
	var rows:=maxi(2,mini(7,floori((inner.size.y-76)/68)))
	var pages:=maxi(1,ceili(float(list.size())/rows))
	_restore_page(rows,pages)
	if list.is_empty():label(tr2("Đơn đầu tiên của quán đang chờ!","Your first guest is waiting!"),inner,21,TAN,TITLE)
	var step:=(inner.size.y-75)/rows
	for i in range(rows):
		var index:=s.page*rows+i
		if index>=list.size():break
		var row:Dictionary=list[index]
		var rect:=Rect2(inner.position.x,inner.position.y+73+i*step,inner.size.x,step-4)
		var focused:=s.focus==i or (not s.mobile and rect.has_point(s.hovered))
		box(rect,SUN if focused else (CREAM if i%2==0 else PALE),10)
		var x:=rect.position.x
		var y:=rect.get_center().y
		var wide:=rect.size.x
		var a:=minf(62,rect.size.y-3)
		dish(row.dish,row.art,Vector2(x+a*.5+3,y),a,row.n)
		var start:=x+a+8
		label(m.ticket(row.n)+"  "+m.name_of(row.dish),Rect2(start,y-25,wide*.66-a-10,26),18 if tall else 20,DARK,TITLE,0)
		var detail:=m.service_text(row.table)+"  ·  "+m.name_of(row.cat)
		if row.has("tip"):detail=tr2("Gồm %d xu cao điểm","Includes %d peak tip")%row.tip
		elif row.bonus>0:detail=tr2("Gồm %d xu khay đôi","Includes %d pair bonus")%row.bonus
		elif row.cut>0:detail+="   −"+str(row.cut)
		if row.fee>0:detail+=tr2(" · Phí −%d"," · Fee −%d")%row.fee
		label(detail,Rect2(start,y+1,wide*.66-a-12,22),16,TAN,BODY,0)
		for j in range(row.stars):star(Vector2(x+wide*(.69+j*.045),y),minf(13,wide*.022))
		label("%+d"%(row.coins-row.fee),Rect2(x+wide*.813,y-16,wide*.187-32,32),21,TEAL,TITLE,2)
		var tip:=Vector2(rect.end.x-14,y)
		draw_polyline(PackedVector2Array([tip+Vector2(-6,-6),tip,tip+Vector2(-6,6)]),TEAL,3,true)
		register("sale",rect,index,m.ticket(row.n)+"  "+m.name_of(row.dish))
	_footer("",pages)

# The receipt already contains the served recipe, drawing and deductions.
# Browsing this book must never recreate a live order or charge the stock.
func _sale(row: Dictionary) -> void:
	var area:=inner.grow(-4)
	var art:=area
	var bill:=area
	if tall:
		art.size.y=floorf(area.size.y*.465)
		bill.position.y=art.end.y+8
		bill.size.y=area.end.y-bill.position.y
	else:
		art.size.x=floorf(area.size.x*.415)
		bill.position.x=art.end.x+24
		bill.size.x=area.end.x-bill.position.x-6
	box(art,Color("#ffe9be"),19,Color("#e9b878"),2)
	var center_x:=art.get_center().x
	var title_hgt:=33 if small or tall else 47
	label(m.name_of(row.dish),Rect2(art.position+Vector2(10,4),Vector2(art.size.x-20,title_hgt)),22 if small or tall else 27,COCOA,TITLE)
	var side:=minf(art.size.y-title_hgt-55,art.size.x-30)
	var pos:=Vector2(center_x,art.position.y+title_hgt+6+(art.size.y-title_hgt-47)*.5)
	var contact:=pos
	if m.data.barMenu[row.dish].zone=="oven":
		var src:=s.icon(row.dish).get_size()
		contact.y+=(src.y*.5-src.x*.087*.86)*side/maxf(src.x,src.y)
	else:
		var glass:=finished_drink(row.dish,row.n)
		contact+=(Vector2(0,glass.foot()-5)-glass.bounds.get_center())*glass.scale_for(side)
	serve_dish(row.dish,row.art,contact,side,row.n)
	photo_mark(Vector2(art.end.x-28,art.end.y-24))
	register("photo",art,s.page,tr2("Xem ảnh món","View photo"))
	for j in range(3):
		star(Vector2(center_x+34*(j-1),art.end.y-22),14,GOLD if j<row.stars else CREAM)
	var day:=tr2("Ngày %d","Day %d")%m.day(row.n)
	var info:=day+"  ·  "+m.service_text(row.table)+"  ·  "+m.name_of(row.cat)
	var compact:=bill.size.y<340
	var header_h:=32 if compact else 43
	var button_h:=44 if compact else 55
	var total_h:=39 if compact else 58
	var first_line:=bill.position.y+header_h+3
	box(Rect2(bill.position,Vector2(bill.size.x,header_h)),PALE,11)
	label(info,Rect2(bill.position+Vector2(5,0),Vector2(bill.size.x-10,header_h)),17 if compact else 20,TEAL,TITLE)
	var lines:=_sale_lines(row)
	var total_y:=bill.end.y-button_h-total_h-11
	var row_h:=(total_y-first_line-3)/lines.size()
	for i in range(lines.size()):
		var y:=first_line+row_h*i
		var amount: int=lines[i][1]
		var ink:=RED if amount<0 else (DARK if i==0 else TEAL)
		label(lines[i][0],Rect2(bill.position.x+7,y,bill.size.x-94,row_h),17 if compact else 21,ink,BODY,0)
		label(str(amount) if i==0 else "%+d"%amount,Rect2(bill.end.x-80,y,73,row_h),18 if compact else 22,ink,TITLE,2)
	draw_dashed_line(Vector2(bill.position.x,total_y),Vector2(bill.end.x,total_y),Color("#d09661"),2,7)
	var net: int=row.coins-row.fee
	label(tr2("Thực nhận","Net earnings"),Rect2(bill.position.x+7,total_y,bill.size.x*.55,total_h),20 if compact else 24,DARK,TITLE,0)
	label(tr2("%+d xu","%+d coins")%net,Rect2(bill.get_center().x+bill.size.x*.07,total_y,bill.size.x*.43-7,total_h),21 if compact else 26,TEAL if net>=0 else RED,TITLE,2)
	if m.available(row.dish,s.shift.room.day):
		action(center(Vector2(bill.get_center().x,bill.end.y-button_h*.5),bill.size.x-6,button_h),"detail",tr2("Xem công thức","View recipe"),row.dish,"green",18)
	_footer(tr2("Về sổ ca","Journal"),s.shift.history.size())

func _sale_lines(row: Dictionary) -> Array:
	var price:=int(m.data.barMenu[row.dish].price)
	var lines: Array=[[tr2("Giá món","Menu price"),price]]
	var streak:=mini(5,row.streak)
	var rating: int=(int(row.stars)-1)*3
	if rating:lines.append([tr2("Thưởng đánh giá","Rating bonus"),rating])
	if streak:lines.append([tr2("Chuỗi hoàn hảo","Perfect streak"),streak])
	if row.bonus:lines.append([tr2("Thưởng khay đôi","Pair bonus"),row.bonus])
	if row.has("tip"):lines.append([tr2("Thưởng giờ cao điểm","Peak tip"),row.tip])
	if row.cut:
		var discount:=CounterTicket.sale_discount(m,row)
		var supply:=int(row.cut)-discount
		if discount:lines.append([tr2("Đổi món do thiếu hàng","Substitution"),-discount])
		if supply:lines.append([tr2("Phí mua bù","Rush delivery"),-supply])
	if row.fee:lines.append([tr2("Phí bàn bẩn","Dirty table fee"),-row.fee])
	return lines

func _coverage() -> void:
	var stock:=s.shift.stock
	var summary:=stock.coverage()
	var foods: Array=summary.rows
	var x:=inner.position.x
	var y:=inner.position.y
	var width:=inner.size.x
	var compact:=tall or small
	var fs:=17 if compact else 20
	var header:=51 if small else 69
	var enough: bool=summary.ready==summary.total
	var count_text:=tr2("Đủ %d/%d phần","%d/%d portions covered")%[summary.ready,summary.total]
	var left:=s.shift.coins-s.shift.room.unpaid()-stock.cost(stock.basket)
	var funds:=tr2("Còn %d xu","%d coins left")%left
	label(count_text,Rect2(x+5,y,width*.61-6,header*.47),fs+3,TEAL,TITLE,0)
	label(funds,Rect2(x+width*.61,y,width*.39-5,header*.47),fs+1,COCOA,TITLE,2)
	var tip:=tr2("Chạm món thiếu nguyên liệu để sửa đơn.","Tap a dish to order missing ingredients.")
	if enough:tip=tr2("Đủ theo dự báo, chưa tính phần làm lại.","Forecast covered, before any remakes.")
	label(tip,Rect2(x,y+header*.45,width,header*.47),fs,TAN,BODY)
	var cols:=1 if tall else 2
	var rows:=clampi(floori((inner.size.y-header)/(75.0 if small else 85.0)),1,5)
	var per:=rows*cols
	var pages:=maxi(1,ceili(float(foods.size())/per))
	if s.detail!="":
		for j in range(foods.size()):
			if foods[j].dish==s.detail:
				s.page=floori(float(j)/per)
				break
	s.page=clampi(s.page,0,pages-1)
	s.forecast_first=foods[s.page*per].dish if not foods.is_empty() else ""
	var dx:=width/cols
	var dy:=minf(111,(inner.size.y-header)/rows)
	for i in range(per):
		var at:=s.page*per+i
		if at>=foods.size():break
		var item: Dictionary=foods[at]
		var dish: String=item.dish
		var gap:=stock.dish_gap(dish)
		var card:=Rect2(x+i%cols*dx+3,y+header+floori(float(i)/cols)*dy+2,dx-6,dy-7)
		var cy:=card.get_center().y
		var hover:=not s.mobile and card.has_point(s.hovered) and gap!=""
		var color:=PALE if gap=="" else Color("#ffe7cf")
		box(card,color.lightened(.15) if hover else color,14,TEAL if s.detail==dish else Color("#d9b282"),3 if s.detail==dish else 1)
		var side:=minf(card.size.y-9,card.size.x*.19)
		picture(dish,center(Vector2(card.position.x+side*.5+5,cy),side,side))
		var start:=card.position.x+side+12
		var text_w:=card.end.x-start-11
		var tone:=TEAL if gap=="" else RED
		var line:=minf(28,card.size.y*.4)
		label(m.name_of(dish),Rect2(start,cy-line,text_w-62,line),fs+1,DARK,TITLE,0)
		label("%d/%d"%[item.ready,item.total],Rect2(card.end.x-70,cy-line,59,line),fs+1,tone,TITLE,2)
		var note:=tr2("Đủ nguyên liệu","Stock covered")
		if gap!="":
			note=tr2("Thiếu ","Short ")+stock.shortage_item(gap,item.short[gap])
			if item.short.size()>1:note+=tr2(" · %d loại nữa"," · %d more")%(item.short.size()-1)
			arrow(Vector2(card.end.x-17,cy+line*.5),Vector2.RIGHT,8,RED)
			register("inspect_gap",card,dish,m.name_of(dish)+" · "+note)
		label(note,Rect2(start,cy,text_w-22,line),fs-1,tone,BODY,0)
	_footer(tr2("Về đơn nhập","Review order"),pages)

## A what-if calculation on the current basket. Closing the sheet keeps the
## draft, but only the separate review and submit actions spend coins.
func _forecast() -> void:
	var id:=s.detail
	var st:=s.shift.stock
	var item: Dictionary=st.goods[id]
	var packs:=int(st.basket.get(id,0))
	var need:=st.target(id)
	var left:=s.shift.coins-s.shift.room.unpaid()-st.cost(st.basket)
	var delta:=st.balance(id)
	var price:=int(item.price)
	var pack_units:=st.unit(id,int(item.pack))
	var x:=inner.position.x
	var span:=inner.size.x
	var y:=inner.position.y+3
	var centre:=inner.get_center().x
	var line_h:=(inner.size.y-10)/8.0
	var font_size:=17 if small or tall else 21
	var header:=tr2("Dự tính cho ngày %d","Plan for day %d")%st.tomorrow
	if s.forecast_dish!="":
		var gaps: Dictionary=st.coverage().by_dish[s.forecast_dish].short
		var summary:=tr2("Đủ nguyên liệu","Fully stocked")
		if gaps.has(id):
			summary=tr2("Thiếu ","Short ")+st.unit(id,gaps[id])
		elif not gaps.is_empty():
			summary=tr2("Còn thiếu %d loại","%d still missing")%gaps.size()
		header=m.name_of(s.forecast_dish)+"  ·  "+summary
	label(header,Rect2(x,y,span,line_h*.84),font_size+2,TEAL,TITLE)
	y+=line_h*.88
	var fresh:=tr2("Còn lại tối nay được giữ đến sáng mai.","Tonight’s stock keeps until tomorrow.")
	if not item.overnight:
		fresh=tr2("Dùng trong ngày. Không tính %s còn lại tối nay.","Use today only. Tonight’s %s won’t carry over.")%st.unit(id,st.remaining[id])
	label(fresh,Rect2(x,y,span,line_h*.7),font_size,TAN if item.overnight else RED,BODY)
	y+=line_h*.8
	var rows: Array=[
		[tr2("Còn dùng được sáng mai","Keeps overnight"),st.unit(id,st.carried(id))],
		[tr2("Cả quán dự dùng","Expected shop use"),st.unit(id,st.planned[id])],
		[tr2("Mỗi gói","Per pack"),pack_units+tr2("  ·  %d xu","  ·  %d coins")%price],
		[tr2("Tối thiểu theo dự báo","Minimum to cover forecast"),st.pack_price(need,need*price)]]
	for i in range(rows.size()):
		var box_h:=line_h*.83
		if i%2==0:box(Rect2(x,y,span,box_h),Color("#f5e9cd"),9)
		var ink:=TEAL if i==3 else DARK
		label(rows[i][0],Rect2(x+10,y,span*.56-10,box_h),font_size,ink,BODY,0)
		label(rows[i][1],Rect2(x+span*.56,y,span*.44-10,box_h),font_size,ink,TITLE,2)
		y+=box_h
	var row_y:=y+line_h*.74
	var side:=minf(60,line_h*1.25)
	var width:=minf(383,span-7)
	for dir in [-1,1]:
		var can_adjust: bool=packs>0 if dir==-1 else packs<PantryStock.LIMIT and price<=left
		var pos:=Vector2(centre+dir*(width-side)*.5,row_y)
		var rect:=center(pos,side,side)
		var symbol:="−" if dir==-1 else "+"
		if can_adjust:action(rect,"less_pack" if dir==-1 else "add_pack",symbol,id,"paper" if dir==-1 else "green",28)
		else:
			box(rect,Color("#e7ddca"),11)
			label(symbol,rect,28,Color("#a4937b"),TITLE)
	var current:=st.pack_price(packs,packs*price)
	label(current,center(Vector2(centre,row_y),width-2*side-12,side),font_size+5,TEAL,TITLE)
	y+=line_h*1.56
	var verdict:=tr2("Vừa đủ","Exactly enough")
	if delta!=0:verdict=(tr2("Thiếu ","Short ") if delta<0 else tr2("Dư ","Spare "))+st.unit(id,absi(delta))
	var total:=tr2("Sáng mai có %s","Morning stock %s")%st.unit(id,st.projected(id))
	label(total+"   ·   "+verdict,Rect2(x,y,span,line_h*.8),font_size+1,RED if delta<0 else TEAL,TITLE)
	var funds:=tr2("Sau cả giỏ còn %d xu","After the basket, %d coins left")%left
	if left<price:funds+=tr2(" · Không đủ thêm gói"," · Can’t add a pack")
	label(funds,Rect2(x,y+line_h*.77,span,line_h*.69),font_size,TAN,BODY)
	var in_dish:=s.forecast_dish!=""
	var next:=st.dish_gap(s.forecast_dish,id) if in_dish else st.next_shortage(id)
	var previous:=tr2("Về dự báo","Forecast") if in_dish else tr2("Về danh sách","Back to list")
	if next=="":
		_footer(previous)
	else:
		s.page_count=1
		var button_height:=46 if small else 53
		var button_width:=(span-10)*.5
		var text_size:=17 if tall or small else 20
		var following:=tr2("Tiếp · ","Next · ")+m.words(m.data.bins[next])
		if width_of(following,14,TITLE)>button_width-(14 if s.mobile else 56):
			following=tr2("Xem hàng thiếu","Next shortage")
		action(center(Vector2(x+button_width*.5,foot_y),button_width,button_height),"back",previous,null,"paper",text_size,"Esc")
		action(center(Vector2(x+span-button_width*.5,foot_y),button_width,button_height),"next_shortage",following,null,"gold",text_size,"N")

func _inventory() -> void:
	var stock:=s.shift.stock
	var rows:=maxi(3,mini(8,floori(inner.size.y/61)))
	var cols:=1 if tall else 2
	var per:=rows*cols
	var ids:=m.unlocked_goods(s.shift.room.day)
	var pages:=ceili(float(ids.size())/per)
	s.page=clampi(s.page,0,pages-1)
	var dx:=inner.size.x/cols
	var dy:=inner.size.y/rows
	for i in range(per):
		var n:=s.page*per+i
		if n>=ids.size():break
		var id:String=ids[n]
		var r:=Rect2(inner.position+Vector2(dx*(i%cols)+3,dy*floori(float(i)/cols)+3),Vector2(dx-6,dy-5))
		var x:=r.position.x
		var y:=r.get_center().y
		var num:=int(stock.remaining[id])
		box(r,PALE if num>0 else CREAM,11)
		picture("bin-"+id,center(Vector2(x+28,y),49,minf(53,r.size.y-3)))
		label(m.words(m.data.bins[id]),Rect2(x+59,y-21,dx*.61-63,42),18,DARK,TITLE,0)
		label(stock.unit(id,num),Rect2(x+dx*.63,y-21,dx*.37-20,42),18,TEAL if num else RED,BODY,2)
	_footer("",pages)

func _cabinet() -> void:
	var ids:=m.contents(t.opened,s.shift.room.day)
	var hint:=tr2("Chọn từng nguyên liệu ghi trên phiếu.","Choose the ingredients on the ticket.")
	var warning:=s.ttl>0 and not s.positive
	if warning:hint=s.notice
	var missing: Array=t.recipe.needs.filter(func(id:String)->bool:return id not in t.tray)
	var info_h:=51 if small else (86 if tall else 84)
	var header:=Rect2(inner.position,Vector2(inner.size.x,info_h))
	var band:=header.size.x if tall else header.size.x*.52
	var row_y: float=header.position.y+(22 if tall else info_h*.5)
	var title:=center(Vector2(header.position.x+band*.5,row_y),band-6,44)
	prose(hint,title,17 if tall or small else 20,RED if warning else TEAL,1)
	var span:=minf(64 if not small else 47,(header.size.x-(0 if tall else band))/maxi(1,missing.size()))
	for i in range(missing.size()):
		var p:=Vector2((header.get_center().x if tall else header.position.x+band+(header.size.x-band)*.5)+(i-(missing.size()-1)*.5)*span,header.end.y-22 if tall else row_y)
		var side:=minf(span-4,40 if tall else info_h-6)
		box(center(p,side,side),SUN if t.pin==missing[i] else CREAM,10,TAN,1)
		picture("bin-"+missing[i],center(p,side-4,side-4))
	if ids.is_empty():
		prose(tr2("Tủ này sẽ có hàng khi quán mở món mới.","Supplies will arrive as new items unlock."),inner,22,TAN,1)
		_footer(tr2("Đóng tủ","Close cabinet"))
		return
	var cols:=mini(ids.size(),2 if tall else 4)
	var rows:=ceili(float(ids.size())/cols)
	var area:=Rect2(inner.position+Vector2(0,info_h+5),inner.size-Vector2(0,info_h+6))
	box(area,Color("#975127"),16,COCOA,2,3)
	var dx:=(area.size.x-12)/cols
	var dy:=(area.size.y-12)/rows
	for i in range(ids.size()):
		var id: String=ids[i]
		var r:=Rect2(area.position+Vector2(10+(i%cols)*dx,9+floori(float(i)/cols)*dy),Vector2(dx-8,dy-10))
		var taken:=id in t.tray
		var guide:bool=(s.assist or s.tutorial) and id in missing
		var hot:=r.has_point(s.hovered) and not s.mobile
		box(r,PALE if taken else (SUN if hot or guide else PAPER),10,TEAL if taken else TAN,1,3)
		var side:=minf(139,r.size.y-29)
		var small_card:=r.size.y<106
		var p:=r.get_center()-Vector2(0,13)
		if small_card:
			side=minf(r.size.x*.35,r.size.y-6)
			p=Vector2(r.position.x+side*.5+3,r.get_center().y)
		ellipse(p+Vector2(0,side*.43),side*.38,side*.055,SOFT)
		picture("bin-"+id,center(p,side,side))
		var name_tag:=m.words(m.data.bins[id])
		var text_box:=Rect2(r.position.x+5,r.end.y-31,r.size.x-10,29)
		if small_card:text_box=Rect2(r.position+Vector2(side+8,1),r.size-Vector2(side+13,2))
		prose(name_tag,text_box,17 if tall or small else 21,TEAL if taken else DARK,1,TITLE)
		if taken:
			draw_circle(r.position+Vector2(13,13),12,TEAL,true,-1,true)
			tick_mark(r.position+Vector2(13,13),11)
		else:
			if not s.mobile:badge(str(i+1),r.position+Vector2(15,15),13,TEAL,WHITE)
			register("take",r,id,name_tag)
	_footer(tr2("Đóng tủ","Close cabinet"))

func _launches() -> void:
	var ids:=m.introduced(s.shift.stock.tomorrow)
	var cols:=1 if tall else 2
	var rows:=maxi(1,mini(4,floori(inner.size.y/113)))
	var pages:=maxi(1,ceili(float(ids.size())/(rows*cols)))
	s.page=clampi(s.page,0,pages-1)
	var dx:=inner.size.x/cols
	var dy:=minf(162,inner.size.y/rows)
	for i in range(rows*cols):
		var n:=s.page*rows*cols+i
		if n>=ids.size():break
		var id: String=ids[n]
		var card:=Rect2(inner.position+Vector2(i%cols*dx+4,floori(float(i)/cols)*dy+4),Vector2(dx-8,dy-10))
		box(card,PALE,15,TAN,1,2)
		var side:=minf(card.size.y-8,card.size.x*.24)
		picture(id,center(Vector2(card.position.x+side*.5+5,card.get_center().y),side,side))
		var x:=card.position.x+side+10
		var width:=card.end.x-x-9
		var names:=PackedStringArray()
		for bin: String in m.data.barMenu[id].needs:names.append(m.words(m.data.bins[bin]))
		label(m.name_of(id)+"  ·  "+tr2("%d xu","%d coins")%m.data.barMenu[id].price,Rect2(x,card.position.y+4,width,30),20,TEAL,TITLE,0)
		prose(", ".join(names),Rect2(x,card.position.y+35,width,card.size.y-40),17,DARK)
		register("detail",card,id,m.name_of(id))
	_footer(tr2("Về kho","Stockroom"),pages)
