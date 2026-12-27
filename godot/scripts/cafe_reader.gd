class_name CafeReader
extends CafePaint
## Reading a ticket is only possible in reach of the wall by the oven.
## No recipe view, guide or bench uses this panel.
func _draw() -> void:
	if s==null or s.book!="monitor" or not t.can_read(): return
	if interactive:s.actions.clear()
	draw_rect(Rect2(0,0,w,h),Color("#24130fc9"))
	register("shield",Rect2(0,0,w,h))
	var orders: Array[CounterTicket]=[t]
	if s.shift.partner and s.shift.partner.has_cat(): orders.append(s.shift.partner)
	var ticket := orders[clampi(s.slip,0,orders.size()-1)]
	var outer := center(Vector2(w,h)*.5,minf(w-24,700),minf(h-26,592 if tall else 556))
	var frame := outer.grow(-12)
	box(outer,Color("#9c552b"),26,INK,3,5)
	box(outer.grow(-6),GOLD,21,Color("#ffebb1"),2)
	box(frame,TEAL,18,INK,2)
	var x := frame.position.x+13
	var rw := frame.size.x-26
	var top := frame.position.y
	var sy := 47 if small else 58
	var fs := 17 if small else 20
	var dot := Vector2(x+13,top+sy*.5)
	draw_circle(dot,8,Color("#8bed9e"),true,-1,true)
	label(tr2("Đơn & lời dặn","Order & notes"),Rect2(x+32,top,rw*.56,sy),fs+4,WHITE,TITLE,0)
	label(m.service_text(ticket.table),Rect2(x+rw*.64,top,rw*.34,sy),fs,SUN,TITLE,2)
	if orders.size()>1:
		for i in range(2):
			var slot := Rect2(x+i*(rw+8)*.5,top+sy,(rw-8)*.5,sy-10)
			action(slot,"slip",orders[i].name_tag(),i,"gold" if i==s.slip else "mint",fs)
		top+=sy
	var body := Rect2(x,top+sy,rw,frame.end.y-top-sy-(69 if small else 85))
	box(body,PAPER,13,INK,2)
	var text_x := body.position.x+14
	var lines_w := body.size.x-28
	var requests:=m.instructions(ticket.number,ticket.alternate)
	var head := minf(84 if tall else 108,body.size.y*(.25 if small and requests.size()>2 else .31))
	var p := Vector2(text_x+head*.46,body.position.y+head*.50)
	picture(ticket.guest.who,center(p,head*.9,head*.9))
	picture(ticket.guest.dish,center(Vector2(body.end.x-12-head*.44,p.y),head*.87,head*.87))
	var mw := lines_w-head*1.85
	label(ticket.name_tag(),Rect2(text_x+head*.93,p.y-head*.41,mw,head*.38),fs,TAN,BODY,1)
	prose(m.name_of(ticket.guest.dish),Rect2(text_x+head*.93,p.y-head*.08,mw,head*.53),fs+5,TEAL,1,TITLE)
	var y := body.position.y+head
	draw_dashed_line(Vector2(text_x,y),Vector2(text_x+lines_w,y),Color("#cfa67a"),2,8)
	var remaining := body.end.y-y
	var columns:=2 if lines_w>=520 and requests.size()>1 else 1
	var rows:=maxi(1,ceili(float(requests.size())/columns))
	var note_h:=minf(remaining*.63,rows*(45.0 if small else (50.0 if tall else 60.0)))
	var notes:=Rect2(text_x,body.end.y-note_h-8,lines_w,note_h)
	if requests.is_empty():
		box(notes,Color("#ffebba"),10)
		label(tr2("Theo công thức của quán","House recipe"),notes.grow(-5),fs+2,COCOA,TITLE)
	else:
		var span:=(notes.size+Vector2(6,0))/Vector2(columns,rows)
		for i in range(requests.size()):
			var cell:=Rect2(notes.position+span*Vector2(i%columns,floori(float(i)/columns)),span-Vector2(6,4))
			_line_item(ticket,requests[i],cell)
	var message := m.words(ticket.guest.yes)
	var more := m.words(ticket.guest.reply)
	prose("“"+more+" "+message+"”",Rect2(text_x,y+5,lines_w,notes.position.y-y-10),fs+1,DARK,1)
	var btn := Rect2(x,body.end.y+10,rw,frame.end.y-body.end.y-23)
	action(btn,"close",tr2("Đã nhớ rồi","Got it"),null,"gold",fs+3,"E")

func _line_item(ticket: CounterTicket,item: Dictionary,cell: Rect2) -> void:
	var complete: bool=ticket.active_index>item.index
	var current: bool=ticket.active_index==item.index and ticket.work!=null
	box(cell,PALE if complete else Color("#ffebba"),11,TEAL if current else Color.TRANSPARENT,2 if current else 0)
	var mid:=cell.get_center()
	var dim:=minf(cell.size.y-6,42)
	var icon:=Vector2(cell.position.x+dim*.5+6,mid.y)
	picture(item.icon,center(icon,dim,dim))
	if complete:
		var check:=icon+Vector2(dim*.33,dim*.24)
		draw_circle(check,10,TEAL,true,-1,true)
		tick_mark(check,9)
	var fs:=17 if small else (18 if tall else 21)
	var left:=icon.x+dim*.5+6
	var width:=cell.end.x-left-12
	var value_w:=minf(width*.54,width_of(item.value,fs+1,TITLE)+4)
	label(item.title,Rect2(left,mid.y-16,width-value_w-10,32),fs,DARK,BODY,0)
	label(item.value,Rect2(cell.end.x-12-value_w,mid.y-16,value_w,32),fs+1,TEAL,TITLE,2)
