class_name CafeOrder
extends CafePaint
## The host takes an order, the guest confirms it, and the player delegates.
## All customer choices have an explicit receipt number at handoff.
var cut: float
var head: float
var spoken: Rect2
var guest_bounds: Rect2
var drink_bounds: Rect2
var tray_bounds: Rect2
var contact_at: Vector2
var table_top: Rect2
var choices: Array = []

func _draw() -> void:
	if not s or t.phase not in ["talk","assign","pass","receipt"] or s.delivering or s.shift.room.closing!=0: return
	var paid := t.phase=="receipt"
	var dispatch := t.phase=="assign"
	var counter_height := (170.0 if paid else (269.0 if dispatch else 306.0)) if tall else ((111.0 if small else 159.0) if paid else (150.0 if small else 222.0))
	if tall and t.shortage and s.shift.stock.alternatives(t).is_empty():
		# Just the supplier card. Keep the action within reach at the bottom
		# instead of reserving an empty second row for a missing suggestion.
		counter_height=46.0+115.0+18.0
	cut=h-counter_height
	head=81 if tall else (66 if small else 91)
	_desk(counter_height)
	if t.shortage:
		cover("alley-window",Rect2(0,0,w,cut),Vector2(.46,.45))
		weather(Rect2(0,0,w,cut))
		_shortage()
		return
	_dialogue()
	if dispatch and t.table==-1:
		_service()
	elif paid:
		_receipt()
	else:
		_cards(dispatch)

func _shortage() -> void:
	var inventory:=s.shift.stock
	var missing:=inventory.missing(inventory.requirements(t.number))
	var names:=PackedStringArray()
	for item: String in missing:
		names.append(inventory.shortage_item(item,missing[item]) if missing.size()<=2 else m.words(m.data.bins[item]).to_lower())
	var options:=inventory.alternatives(t)
	var room:=cut-head
	var rect:=center(Vector2(w*.5,head+room*.5),minf(w-28,882),minf(room-19,284))
	box(rect,PAPER,24,COCOA,3,4)
	var left:=rect.position.x+18
	var side:=minf(rect.size.y*.69,185)
	if tall:side=minf(105,rect.size.y*.30)
	var p:=Vector2(left+side*.5,rect.get_center().y)
	if tall:p=Vector2(w*.5,rect.position.y+side*.5+10)
	picture(t.guest.who,center(p,side,side))
	picture(t.guest.dish,center(p+Vector2(side*.41,side*.27),side*.55,side*.55))
	if not tall:left+=side+33
	var width:=rect.end.x-left-18
	var y:float=rect.position.y+(side+12 if tall else 8)
	var dy:=(rect.end.y-y-10)/3.0
	label(m.name_of(t.guest.who)+"   ·   "+m.name_of(t.guest.dish),Rect2(left,y,width,dy),21 if small or tall else 28,TEAL,TITLE)
	var separator:=tr2(" và "," and ") if missing.size()==2 else ", "
	prose(tr2("Còn thiếu ","Missing ")+separator.join(names),Rect2(left,y+dy,width,dy),19 if small or tall else 24,RED,1)
	var hint:=tr2("Đổi món chỉ được 1 sao. Giá mới đã giảm %d xu.","Switching earns 1 star. Prices include %d coins off.")%CounterTicket.SWITCH_DISCOUNT
	if options.is_empty():
		hint=tr2("Không còn món phù hợp. Tiệm bên có thể giao ngay.","No matching dishes left. The shop next door can deliver now.")
		if "oats" in missing:
			hint=tr2("Khách muốn sữa hạt. Tiệm bên còn sữa yến mạch.","This guest wants plant milk. The shop next door has oat milk.")
	var font_size:=17 if small or tall else 21
	if width_of(hint,font_size)>width:hint=hint.replace(". ",".\n")
	prose(hint,Rect2(left,y+2*dy,width,dy),font_size,DARK,1)
	var n:=options.size()+1
	var gap:=10 if small or tall else 16
	var margin:=15 if tall else 38
	var top:=cut+(46 if small or tall else 64)
	var span:=(w-margin*2-(0 if tall else (n-1)*gap))/(1 if tall else n)
	var item_h:=minf(115,(h-top-18-((n-1)*gap if tall else 0))/(n if tall else 1))
	var question:=tr2("Mochi sẽ tư vấn thế nào?","What should Mochi suggest?") if not options.is_empty() else tr2("Giữ món cho khách","Keep the original order")
	label(question,Rect2(12,cut+4,w-24,top-cut-6),22 if small or tall else 28,CREAM,TITLE)
	for i in range(n):
		var rush:=i==options.size()
		var id:String=t.guest.dish if rush else options[i]
		var r:=Rect2(margin+(0 if tall else i*(span+gap)),top+(i*(item_h+gap) if tall else 0),span,item_h)
		if s.focus==i or not s.mobile and r.has_point(s.hovered):box(r.grow(4),SUN,19)
		box(r,PALE if rush else PAPER,16,COCOA,2,3)
		var dim:=minf(item_h-8,span*.29)
		var mid:=r.get_center().y
		picture("bell" if rush else id,center(Vector2(r.position.x+dim*.5+8,mid),dim,dim))
		var x:=r.position.x+dim+15
		var tw:=r.end.x-x-9
		var heading:=tr2("Nhập hàng gấp","Rush delivery") if rush else m.name_of(id)
		var price:=int(m.data.barMenu[id].price)
		var charge:=CounterTicket.charge(price,not rush,rush)
		var detail:=tr2("Phí %d xu · Tối đa 2 sao","Fee %d · Up to 2 stars")%charge if rush else tr2("1 sao · Còn %d xu","1 star · Now %d coins")%(price-charge)
		label(heading,Rect2(x,mid-25,tw,27),20 if small or tall else 24,TEAL if rush else DARK,TITLE,0)
		label(detail,Rect2(x,mid+2,tw,24),16 if small or tall else 19,COCOA,BODY,0)
		register("express" if rush else "substitute",r,null if rush else id,heading)

# The window art includes both the street and the wood of the sill. Split it
# behind the guest's paws so the food stands on the counter even on a phone.
func _behind_guest(face: Rect2,seated: bool,counter_y: float) -> void:
	var mid:=face.get_center()
	if seated:
		cover("sunroom",Rect2(0,0,w,cut),Vector2(.45,.20))
		var chair:=face.size.y*1.1
		picture("dining-chair",center(mid-Vector2(0,chair*.02),chair*.96,chair))
	else:
		var alley:=s.icon("alley-window")
		var size_px:=alley.get_size()
		var reach:=Vector2(w,counter_y+2)
		var crop:=reach/maxf(w/size_px.x,reach.y/(size_px.y*.71))
		var from:=(Vector2(size_px.x,size_px.y*.71)-crop)*Vector2(.46,.38)
		draw_texture_rect_region(alley,Rect2(Vector2.ZERO,reach),Rect2(from,crop))
		weather(Rect2(Vector2.ZERO,reach))
	draw_rect(Rect2(0,0,w,counter_y),Color("#5a17090b"))

func _surface(face: Rect2,seated: bool,counter_y: float) -> void:
	var mid:=face.get_center()
	var unit:=face.size.y
	if seated:
		var table:=s.icon("dining-table")
		var width:=unit*1.08
		var xy:=Vector2(mid.x-width*.5,mid.y+unit*.19)
		var scale_by:=width/table.get_size().x
		var visible_h:=minf(cut-xy.y,table.get_size().y*scale_by)
		draw_texture_rect_region(table,Rect2(xy,Vector2(width,visible_h)),Rect2(0,0,table.get_size().x,visible_h/scale_by))
		table_top=Rect2(xy+Vector2(width*.05,width*.035),Vector2(width*.90,width*.285))
	else:
		var alley:=s.icon("alley-window")
		var source:=alley.get_size()
		var depth:=cut-counter_y
		var crop:=Vector2(w,depth)/maxf(w/source.x,depth/(source.y*.272))
		draw_texture_rect_region(alley,Rect2(0,counter_y,w,depth),Rect2(Vector2((source.x-crop.x)*.46,source.y*.724),crop))
		draw_line(Vector2(0,counter_y),Vector2(w,counter_y),COCOA,3)
		draw_line(Vector2(0,counter_y+3),Vector2(w,counter_y+3),Color("#ffd88e"),2)
		ellipse(Vector2(mid.x,counter_y+6),unit*.31,unit*.029,Color("#6724143d"))
		table_top=Rect2(0,counter_y,w,depth)

func _display_order(face: Rect2,seated: bool) -> void:
	var unit:=face.size.y
	var mid:=face.get_center()
	if t.phase=="assign":
		# The order is still on paper. Never show a full drink at the till.
		var side:=unit*.354
		var slot:=Vector2(mid.x+unit*.35,mid.y+unit*.282)
		var slip:=center(slot,side*1.14,side*1.18)
		box(slip,PAPER,maxi(6,int(side*.1)),COCOA,2,3)
		drink_bounds=center(slot+Vector2(0,side*.04),side*.93,side*.93)
		picture(t.guest.dish,drink_bounds)
		box(center(Vector2(slot.x,slip.position.y+1),side*.40,side*.135),GOLD,4,COCOA,2)
		return
	# The same tray used by Mít rests on the table or the pickup counter.
	# Neither its base nor the drink inherits the guest's breathing motion.
	var item:=unit*(.402 if t.recipe.zone=="oven" else .377)
	var tray_width:=unit*(.747 if seated else .773)
	var p:=table_top.get_center() if seated else mid+Vector2(unit*.136,unit*.36)
	var tray_scale:=tray_width/282.0
	tray_bounds=Rect2(p-Vector2(141,44)*tray_scale,Vector2(282,92)*tray_scale)
	ellipse(p+Vector2(0,tray_width*.078),tray_width*.475,tray_width*.098,Color("#4a190c57"))
	kit("saucer",p,tray_scale)
	contact_at=p-Vector2(0,tray_scale*2)
	drink_bounds=serve_dish(t.guest.dish,t.art,contact_at,item,t.number)
	if t.phase=="receipt":
		register("photo",drink_bounds.grow(6),0,tr2("Xem ảnh món","View photo"))

func _dialogue() -> void:
	var room := cut-head
	var face: Rect2
	var size_px := 22 if tall else (21 if small else 29)
	var speaking := t.phase=="talk"
	var host := t.phase=="pass"
	var id: String = t.actor() if host else t.guest.who
	var msg: String = m.words(t.guest.request)
	var subtitle := ""
	var requests: Array=[]
	match t.phase:
		"talk":
			if t.asked:
				msg=m.words(t.guest.reply)
				subtitle=m.words(t.guest.question)
			elif not t.declined.is_empty():
				msg = tr2("Chưa đúng ý tớ. ","Not quite. ")+msg
		"assign":
			msg=m.words(t.guest.yes)
			requests=m.instructions(t.number,t.alternate)
			if requests.is_empty():subtitle=tr2("Theo công thức quán","House recipe")
			if t.table>=0:
				var prefix:=tr2("Mình mang về nhé. ","To go, please. ") if t.table==0 else tr2("Mình ngồi bàn %d nhé. ","I’ll be at table %d. ")%t.table
				msg=prefix+msg
		"pass":
			msg=tr2("Xong rồi! Đơn này của ai nhỉ?","All ready! Who ordered this?")
			if t.wrong_guest>=0:
				msg=m.name_of(m.visit(t.wrong_guest).who)+tr2(" lắc đầu. Xem lại tên trên phiếu nhé!"," shakes their head. Check the name on the ticket!")
			subtitle=t.name_tag()+"   ·   "+m.name_of(t.guest.dish)
			if s.shift.pending_tip()>0:
				msg=tr2("Giao đúng khách để nhận thêm %d xu giờ cao điểm!","Serve the right guest for a %d-coin peak tip!")%s.shift.pending_tip()
			elif s.shift.partner and s.shift.peak_possible():
				msg=tr2("Kịp giờ rồi! Giao đúng cả hai đơn để nhận thêm %d xu.","Both trays are on time! Serve both guests correctly for %d extra coins.")%CounterData.peak_tip(s.shift.room.day)
		"receipt":
			msg=m.words(t.guest.thanks)
			subtitle=m.name_of(t.guest.dish)
			var bill: Dictionary=s.shift.history[0]
			if bill.has("peak_ms"):
				subtitle=tr2("Hai khay trong %.1f s · Giao đúng đơn sau để nhận thêm %d xu","Both trays in %.1f s · Serve the next guest correctly for %d more coins")%[bill.peak_ms*.001,CounterData.peak_tip(s.shift.room.day)]
			elif bill.has("tip"):
				subtitle=tr2("Cả hai đơn đều 3 sao!","Three stars on both orders!")
	var who := m.name_of(id)
	if tall:
		var speech_h := minf(228,room*.60)
		if room<370: speech_h=room*.63
		if host:speech_h=minf(180,room*.48)
		# The shorter receipt panel frees vertical space, but the guest,
		# saucer and the widest mug handle still have to fit the phone.
		var space_h:=room-speech_h-29.0
		var character_h:=minf(space_h,(w-32.0)/1.26)
		face=center(Vector2(w*.5,head+space_h*.5-2),character_h*1.26,character_h)
		spoken=Rect2(15,cut-speech_h-14,w-30,speech_h)
	else:
		var spread := minf(w-86,room*3.18)
		var face_h := minf(room*.82,spread*.294)
		var x := (w-spread)*.5
		face=center(Vector2(x+spread*.158,head+room*.51),face_h*1.15,face_h)
		var speaker_h := minf(room*.77,239)
		spoken=Rect2(x+spread*.335,head+(room-speaker_h)*.53,spread*.665,speaker_h)
	var seated:=t.phase=="receipt" and t.table>0
	var counter_y:=face.get_center().y+face.size.y*.16
	_behind_guest(face,seated,counter_y)
	var guest_center := face.get_center()
	var rise := sin(s.timer*2.1)*2.75
	guest_bounds=face
	guest_bounds.position.y+=rise
	drink_bounds=Rect2()
	tray_bounds=Rect2()
	if host:cat(id,guest_bounds)
	else:picture(id,guest_bounds,Color.WHITE,true)
	_surface(face,seated,counter_y)
	if not speaking:
		_display_order(face,seated)
	elif not tall:
		var pos := Vector2(guest_center.x+face.size.x*.34,face.end.y-2)
		draw_circle(pos,face.size.y*.145,TEAL,true,-1,true)
		picture("mochi",center(pos,face.size.y*.26,face.size.y*.26))
	box(spoken,PAPER,29,COCOA,3,5)
	var inset := 19 if tall or small else 30
	var tag_p := spoken.position+Vector2(inset+maxf(54,width_of(who,size_px,TITLE)*.5+16),0)
	badge(who,tag_p,size_px,TEAL if host else RED,WHITE)
	if speaking and not s.mobile:
		label(tr2("Mochi đang lắng nghe","Mochi is listening"),Rect2(spoken.end.x-spoken.size.x*.49,spoken.position.y+6,spoken.size.x*.45,20),14,TAN,BODY,2)
	var question_h := 53 if not small else 47
	if requests.size()>2:question_h=62 if tall or not small else 55
	var interior := spoken.grow(-inset)
	var body_rect := Rect2(interior.position.x,spoken.position.y+22,interior.size.x,spoken.size.y-question_h-35)
	prose(msg,body_rect,size_px,DARK)
	var sub := Rect2(interior.position.x,spoken.end.y-question_h-11,interior.size.x,question_h)
	if speaking and not t.asked:
		var question := m.words(t.guest.question)
		sub.size.x=minf(sub.size.x,width_of(question,20,TITLE)+98)
		action(sub,"ask",question,null,"mint",19 if small else 20,"H")
	elif not requests.is_empty():
		var cols:=1 if requests.size()==1 else 2
		var rows:=ceili(float(requests.size())/cols)
		var span:=(sub.size+Vector2(6,4))/Vector2(cols,rows)
		for i in range(requests.size()):
			var item: Dictionary=requests[i]
			var r:=Rect2(sub.position+Vector2(i%cols,floori(float(i)/cols))*span,span-Vector2(6,4))
			box(r,PALE,10)
			label(item.title+"  "+item.value,r.grow(-4),17 if tall or small else 20,TEAL,TITLE)
	else:
		var summary := subtitle
		if speaking: summary="Mochi   ·   "+subtitle
		box(sub,Color("#f9e7bd") if speaking else PALE,15)
		var caption:=sub.grow(-5)
		if t.phase=="receipt":
			photo_mark(Vector2(sub.end.x-28,sub.get_center().y+1))
			caption.size.x-=45
			register("photo",sub,0,tr2("Xem ảnh món","View photo"))
		prose(summary,caption,19 if not small else 16,TEAL,1,TITLE)

func _service() -> void:
	var room:=s.shift.room
	var blocked:=m.eats_here(t.number) and not room.available()
	var cx:=w*.5
	var mid:=(cut+h)*.5
	var side:=92 if tall else (74 if small else 116)
	var p:=Vector2(cx,mid-69) if tall else Vector2(cx-minf(w*.32,307),mid)
	picture("mochi",center(p,side,side))
	var left:=16.0 if tall else p.x+side*.62
	var span:=w-32 if tall else minf(w-left-36,609)
	var hint:=tr2("Hỏi khách trước khi chuyển đơn","Ask before sending the order")
	var ask:=tr2("Mình dùng tại quán hay mang về?","For here or to go?")
	if blocked:
		hint=tr2("Cần một bàn trống cho khách","Clear a table for this guest")
		ask=tr2("Vào sảnh dọn bàn","Clear a table")
		if room.dirty()==0:
			hint=tr2("Khách còn dùng món · khoảng %d giây nữa","Guests still dining · about %d s left")%room.next_departure()
			ask=tr2("Xem tình hình trong sảnh","Check the dining room")
	label(hint,Rect2(left,mid+3 if tall else mid-54,span,31),20,CREAM,TITLE)
	action(Rect2(left,mid+42 if tall else mid-12,span,62),"room" if blocked else "service",ask,"counter" if blocked else null,"gold",21 if tall else 25,"E")

func _desk(height: float) -> void:
	draw_rect(Rect2(0,cut,w,height),WOOD)
	draw_rect(Rect2(0,cut+6,w,height-6),Color("#793d22"))
	draw_rect(Rect2(0,cut,w,4),Color("#f6bc65"))
	draw_rect(Rect2(0,cut+8,w,4),Color("#92522b"))
	draw_rect(Rect2(0,h-10,w,10),Color("#5b281c"))
	for i in range(4):
		var y: float = cut+24+i*height*.245
		draw_line(Vector2(0,y),Vector2(w,y+2),Color("#65301c3f"),2,true)

func _cards(dispatch: bool) -> void:
	var hand := t.phase=="pass"
	var heading := tr2("Gợi ý món cho ","Recommend a dish for ")+m.name_of(t.guest.who)
	var verb := "recommend"
	choices=t.advice
	if dispatch:
		choices=m.data.workers
		heading=tr2("Chọn mèo đến khu ","Assign a cat to ")+s.location(t.recipe.zone)
		verb="assign"
	elif hand:
		choices=m.waiting(t.number)
		heading=tr2("Giao tận tay đúng khách","Give the order to its owner")
		verb="hand"
	if dispatch and s.learning("assign"):
		heading=tr2("Mèo có sao giỏi nhất ở khu ","The star marks the expert for ")+s.location(t.recipe.zone)
	elif hand and s.learning("handoff"):
		heading=tr2("So số phiếu rồi chọn đúng khách","Match the ticket number to a guest")
	elif not hand and not dispatch and s.learning("order"):
		heading=tr2("Nghe lời khách rồi chọn món phù hợp","Choose a dish to match the request") if t.asked else tr2("Hỏi thêm hoặc chọn món hợp ý khách","Ask for a clue or suggest a dish")
	var columns := (2 if dispatch else 1) if tall else choices.size()
	var rows := ceili(float(choices.size())/columns)
	var gap := 10 if small or tall else 18
	var margin: float = 13 if tall else maxf(24,w*.07)
	var top: float = cut+(50.0 if tall else (43 if small else 63))
	var low := h-(19 if tall or s.mobile else (25 if small else 40))
	var a: float = (w-2*margin-(columns-1)*gap)/columns
	var b: float = (low-top-(rows-1)*gap)/rows
	label(heading,Rect2(14,cut+5,w-28,top-cut-4),21 if tall or small else 29,CREAM,TITLE)
	for i in range(choices.size()):
		var rect := Rect2(margin+(i%columns)*(a+gap),top+floori(float(i)/columns)*(b+gap),a,b)
		var arg: Variant = choices[i]
		var id := str(arg)
		var suffix := ""
		var highlight := false
		var disabled := false
		var mark := ""
		if dispatch:
			highlight=m.expert(t.number,t.alternate)==id
			disabled=s.shift.partner!=null and s.shift.partner.cat==id
			suffix=tr2("Đang bận","On shift") if disabled else m.words(m.data.talents[id])
		elif hand:
			id=m.visit(arg).who
			suffix=m.ticket(arg)
			disabled=arg==t.wrong_guest
		else:
			disabled=t.declined.has(id)
			suffix=m.description(id)
		if disabled: mark=tr2("Chọn lại","Try another")
		var focused := s.focus==i or (not s.mobile and rect.has_point(s.hovered))
		if focused: box(rect.grow(4),SUN,22)
		var fill := Color("#dfbfa0") if disabled else (PALE if highlight else PAPER)
		box(rect,fill,18,TEAL if highlight else COCOA,2,4)
		var art_side := minf(b-10,a*.37)
		var icon_center := Vector2(rect.position.x+art_side*.55+6,rect.get_center().y)
		if dispatch:cat(id,center(icon_center,art_side,art_side))
		else:picture(id,center(icon_center,art_side,art_side),Color(1,1,1,.56 if disabled else 1.0))
		var start := icon_center.x+art_side*.53+7
		var copy_w := rect.end.x-start-10
		var mid := rect.get_center().y
		var title := m.name_of(id)
		var fs := 20 if tall or small else 25
		var wrap:=not dispatch and not hand and b>=72 and width_of(title,fs-3,TITLE)>copy_w
		if wrap:
			var text_h:=minf(b-10,fs*3.48)
			var label_h:=text_h*.33
			prose(title,Rect2(start,mid-text_h*.5,copy_w,text_h-label_h),fs-1,DARK,0,TITLE)
			mid+=text_h*.5-label_h
		else:
			label(title,Rect2(start,mid-fs-4,copy_w,fs+5),fs,DARK,TITLE,0)
		label(mark if disabled and not dispatch else suffix,Rect2(start,mid+1,copy_w,fs+4),fs-3,TEAL if highlight else COCOA,BODY,0)
		if highlight and not disabled:
			star(Vector2(rect.end.x-17,rect.position.y+16),11)
		if not disabled: register(verb,rect,arg,title)
	if not s.mobile and not tall:
		label(tr2("Bấm vào thẻ hoặc chọn bằng A / D rồi nhấn E","Click a card or choose with A / D and press E"),Rect2(15,low+2,w-30,h-low-4),14 if small else 17,CREAM)

## Use the amounts already charged. A replacement can have both a
## discount and a supply fee, even if a dirty table also incurs a fee.
func _receipt_changes(row: Dictionary) -> String:
	var lines:=PackedStringArray()
	if row.has("tip"):lines.append(tr2("Cao điểm +%d","Peak +%d")%row.tip)
	if row.bonus>0:lines.append(tr2("Khay đôi +%d","Pair +%d")%row.bonus)
	var discount:=CounterTicket.sale_discount(m,row)
	var supply:=int(row.cut)-discount
	if discount>0:lines.append(tr2("Đổi món −%d","Swap −%d")%discount)
	if supply>0:lines.append(tr2("Mua bù −%d","Rush −%d")%supply)
	if row.fee>0:lines.append(tr2("Bàn bẩn −%d","Cleaning −%d")%row.fee)
	return " · ".join(lines)

func _receipt() -> void:
	var row: Dictionary=s.shift.history[0]
	var label_text := tr2("Đón khách tiếp","Next guest")
	if s.shift.partner: label_text=tr2("Giao khay còn lại","Serve second tray")
	elif m.last(t.number): label_text=tr2("Chốt ca cùng Mochi","Close with Mochi")
	var bonus := tr2("Giao đúng khách","Right customer")
	if row.cut>0 or row.fee>0:
		bonus=_receipt_changes(row)
	elif row.has("tip"):
		bonus=tr2("Gồm %d xu cao điểm","Includes %d peak tip")%row.tip
	elif row.bonus>0:
		bonus=tr2("Gồm %d xu khay đôi","Includes %d pair bonus")%row.bonus
	elif t.missed.has("serve"):
		bonus=tr2("Kiểm tra số phiếu khi giao","Check the ticket number")
	elif t.missed.has("make") or t.missed.has("select"):
		bonus=tr2("Luyện thêm ở bàn pha","Keep practicing at the bar")
	elif t.missed.has("suggest"):
		bonus=tr2("Hỏi thêm để chọn đúng món","Ask for a clue next time")
	elif s.shift.streak>1:
		bonus=tr2("Chuỗi hoàn hảo × ","Perfect streak × ")+str(s.shift.streak)
	var changes:=bonus.split(" · ") if row.cut>0 or row.fee>0 else PackedStringArray()
	var stacked:=tall and changes.size()>2
	var y: float = cut+((33 if stacked else 45) if tall else (h-cut)*.49)
	var x := w*.5-116 if tall else w*.15
	for i in range(3):
		star(Vector2(x+40*i,y),19 if small or tall else 24,GOLD if i<row.stars else Color("#98705a"))
	picture("coin",center(Vector2(x+151,y),43,43))
	var net:int=row.coins-row.fee
	label("%+d"%net,Rect2(x+178,y-19,61,41),29,SUN,TITLE,0)
	if tall:
		if stacked:
			label(" · ".join(changes.slice(0,2)),Rect2(10,cut+51,w-20,21),16,CREAM,BODY)
			label(" · ".join(changes.slice(2)),Rect2(10,cut+72,w-20,21),16,CREAM,BODY)
		else:label(bonus,Rect2(10,cut+65,w-20,27),17,CREAM,BODY)
		action(Rect2(28,h-73,w-56,55),"next",label_text,null,"gold",22,"E")
	else:
		var room:=w*.49-245
		if changes.size()>1 and width_of(bonus,21,TITLE)>room:
			var dy:=minf(27,(h-cut-14)/changes.size())
			for i in range(changes.size()):
				label(changes[i],Rect2(x+242,y+(i-changes.size()*.5)*dy,room,dy),mini(21,floori(dy*.8)),CREAM,TITLE)
		else:prose(bonus,Rect2(x+242,y-29,room,59),21,CREAM,1,TITLE)
		action(center(Vector2(w*.795,y),w*.295,62 if small else 72),"next",label_text,null,"gold",24,"E")
