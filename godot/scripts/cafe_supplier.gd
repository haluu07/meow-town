class_name CafeSupplier
extends CafePaint
## The stock count in the ordering screen is the usable morning balance.
## Perishables are labelled separately so the player can plan an order.
var store: PantryStock
var ledger: DiningRoom
var frame: Rect2
var checking:=false
var money:=0
var bill:=0

func software() -> void:
	checking=store.phase=="check"
	money=s.shift.coins-ledger.unpaid()
	bill=store.cost(store.basket)
	draw_rect(Rect2(0,0,w,h),Color("#163839cb"))
	var margin:=10 if tall or small else 22
	frame=center(Vector2(w,h)*.5,minf(w-2*margin,1140),minf(h-2*margin,867))
	box(frame,CREAM,23,INK,3,5)
	box(frame.grow(-5),PAPER,18,Color("#e8c493"),2)
	var top:=frame.position.y
	var left:=frame.position.x+11
	var width:=frame.size.x-22
	var bar_h:=49 if small else (58 if tall else 74)
	var bar:=Rect2(left-6,top+5,width+12,bar_h)
	box(bar,TEAL,16)
	paw(Vector2(left+22,bar.get_center().y),14,SUN)
	var title:=tr2("Đơn nhập hàng","Purchase order") if checking else tr2("Kho của Mochi","Mochi’s stockroom")
	label(title,Rect2(left+45,bar.position.y,width*.54-35,bar_h),20 if tall else (24 if small else 30),WHITE,TITLE,0)
	var cash_text:=tr2("Quỹ %d xu","Funds %d")%money
	if not tall:cash_text=tr2("Giao sáng ngày %d     ·     ","Delivery on day %d     ·     ")%store.tomorrow+cash_text
	var cash_area:=Rect2(left+width*.56-20,bar.position.y,width*.44-39,bar_h)
	if tall and ledger.unpaid()>0:
		cash_area.size.y=bar_h*.55
		var reserved:=tr2("Giữ %d xu phí dọn","%d held for cleaning")%ledger.unpaid()
		label(reserved,Rect2(cash_area.position+Vector2(0,cash_area.size.y-3),Vector2(cash_area.size.x,bar_h*.42)),14,WHITE,BODY,2)
	label(cash_text,cash_area,17 if tall else 20,SUN,TITLE,2)
	pause_button(Vector2(left+width-23,bar.get_center().y),39 if small else 45)
	var content_y:=bar.end.y+7
	var footer_h:=163 if tall else (89 if small else 127)
	var low:=frame.end.y-footer_h
	var gap:=store.below_forecast().size()
	var rows:=store.sheet_rows(s.office_tab)
	if not checking:
		var items: Array=[tr2("Cần nhập","To buy")+" (%d)"%gap,tr2("Toàn kho","All stock"),tr2("Giỏ hàng","Basket")+" (%d)"%store.basket.size()]
		var tab_w:=(width-12)/3
		var tab_h:=39 if small else 46
		for i in range(3):
			action(Rect2(left+i*(tab_w+6),content_y,tab_w,tab_h),"office_tab",items[i],i,"gold" if s.office_tab==i else "mint",17 if tall or small else 20)
		content_y+=tab_h+8
	if not checking and s.office_tab==0:
		var upcoming:=m.introduced(store.tomorrow)
		if not upcoming.is_empty():
			var wide:=width-12
			var bh:=42 if small else 55
			var panel:=Rect2(left,content_y+1,width,bh)
			box(panel,SUN,11,TAN,1)
			var cap:=minf(wide*.39,218)
			label(tr2("Ngày %d  ·  Món mới","Day %d  ·  New")%store.tomorrow,Rect2(left+6,content_y,cap-6,bh),16 if tall or small else 20,COCOA,TITLE,0)
			var size_px:=minf(bh-5,(wide-cap)/upcoming.size()-2)
			for i in range(upcoming.size()):
				var at:=Vector2(left+cap+7+(i+.5)*(wide-cap)/upcoming.size(),content_y+bh*.5)
				picture(upcoming[i],center(at,size_px,size_px))
			register("launches",panel,store.tomorrow,tr2("Xem món mới","New drinks"))
			content_y+=bh+4
	if checking:
		var forecast:=store.coverage()
		var bh:=42 if small else 52
		var count_text:=tr2("Đủ %d/%d phần","%d/%d portions covered")%[forecast.ready,forecast.total]
		var link:=tr2("Dự báo theo món","Dish forecast")+"   ·   "+count_text
		action(Rect2(left,content_y,width,bh),"coverage",link,store.tomorrow,"mint" if gap==0 else "paper",18 if tall or small else 21,"F")
		content_y+=bh+5
	var legend:=tr2("Có sáng mai  /  dự dùng ngày %d","Morning stock  /  day %d forecast")%store.tomorrow
	var count_h:=27 if small else 34
	if tall:
		label(legend,Rect2(left,content_y,width,count_h),16,TEAL,TITLE)
	else:
		label(legend,Rect2(left+5,content_y,width*.44,count_h),17,TEAL,TITLE,0)
		label(tr2("Quy cách và giá mỗi gói","Pack size and price"),Rect2(left+width*.46,content_y,width*.29,count_h),16,TAN,TITLE)
		label(tr2("Đặt mua","To order") if checking else tr2("Số gói","Packs"),Rect2(left+width*.75,content_y,width*.25,count_h),17,TEAL,TITLE)
	content_y+=count_h
	var fit:=maxi(1,mini(7,floori((low-content_y)/(83.0 if tall else (54.0 if small else 70.0)))))
	var pages:=maxi(1,ceili(float(rows.size())/fit))
	# The worksheet and the review list have different page sizes.
	# Anchor by ingredient, including when the viewport rotates.
	var anchor:=rows.find(s.office_anchor)
	if anchor>=0:s.office_page=floori(float(anchor)/fit)
	s.office_page=clampi(s.office_page,0,pages-1)
	s.office_first=rows[s.office_page*fit] if not rows.is_empty() else ""
	var dy:=minf(97,(low-content_y)/fit)
	for i in range(fit):
		var index:=s.office_page*fit+i
		if index>=rows.size():break
		_supply_row(rows[index],Rect2(left,content_y+i*dy,width,dy-4),i%2==0)
	if rows.is_empty():
		var empty:=tr2("Giỏ hàng trống. Sáng mai quán chỉ có nguyên liệu còn dùng được.","No purchase. Only the stock that keeps overnight will be available.")
		if not checking and s.office_tab==0:empty=tr2("Kho còn đủ theo dự báo. Có thể đặt thêm hàng dự phòng ở mục Toàn kho.","The forecast is covered. Order a buffer from All stock if needed.")
		prose(empty,Rect2(left+20,content_y+5,width-40,low-content_y-12),21,TAN,1)
	_supplier_footer(left,width,low,pages,gap)

func _supply_row(id: String, r: Rect2, stripe: bool) -> void:
	var count:=int(store.basket.get(id,0))
	var data: Dictionary=store.goods[id]
	var ok:=count>=store.target(id)
	var base_fill:=Color("#f5ebd3") if stripe else Color("#fff5dc")
	if count>0 and ok:base_fill=PALE
	box(r,base_fill,11)
	if id==s.office_anchor:box(r,Color.TRANSPARENT,11,TEAL,2)
	var x:=r.position.x
	var y:=r.get_center().y
	var span:=r.size.x
	var art_side:=minf(54,r.size.y-5)
	if tall:art_side=39
	picture("bin-"+id,center(Vector2(x+art_side*.5+5,y-15 if tall else y),art_side,art_side))
	var name_x:=x+10+art_side
	var stock_text:=store.unit(id,store.projected(id))+"  /  "+store.unit(id,store.planned.get(id,0))
	var price_text:=store.unit(id,int(data.pack))+tr2("  ·  %d xu","  ·  %d coins")%int(data.price)
	var name_tag:=m.words(m.data.bins[id])
	if m.supply_day.get(id,0)==store.tomorrow:
		name_tag=tr2("Mới · ","New · ")+name_tag
	if not data.overnight:name_tag+=" *"
	var fs:=16 if tall or small else 20
	var qty_w:=minf(148,span*.39) if tall else span*.245
	var amount_x:=r.end.x-qty_w*.5
	var info:=Rect2(x,r.position.y,span-qty_w-2,r.size.y)
	if checking:info=r
	if interactive and not s.mobile and info.has_point(s.hovered):box(info,Color("#fbe09866"),11)
	register("forecast",info,id,tr2("Dự tính · ","Estimate · ")+name_tag)
	if tall:
		label(name_tag,Rect2(name_x,y-36,span-qty_w-art_side-13,26),18,DARK,TITLE,0)
		label(stock_text,Rect2(name_x,y-12,span-qty_w-art_side-11,23),16,TEAL if ok else RED,BODY,0)
		label(price_text,Rect2(x+10,y+10,span-qty_w-37,27),16,TAN,BODY,0)
		arrow(Vector2(x+span-qty_w-17,y+23),Vector2.RIGHT,9,TAN)
	else:
		label(name_tag,Rect2(name_x,y-17,span*.24-art_side-10,34),fs,DARK,TITLE,0)
		label(stock_text,Rect2(x+span*.24,y-18,span*.235,36),fs,TEAL if ok else RED,BODY)
		label(price_text,Rect2(x+span*.475,y-17,span*.24,34),fs,TAN,BODY)
		arrow(Vector2(x+span*.73,y),Vector2.RIGHT,10,TAN)
	if checking:
		var summary:=store.pack_price(count,count*int(data.price))
		if count==0:summary=tr2("Chưa đặt","Not ordered")
		label(summary,center(Vector2(amount_x,y),qty_w-10,40),fs,TEAL if ok else RED,TITLE)
		return
	var dim:=minf(50,minf(qty_w*.324,r.size.y-8))
	for i in [-1,1]:
		var pt:=Vector2(amount_x+i*(qty_w*.5-dim*.5-5),y-1)
		var active:=count>0 if i<0 else count<PantryStock.LIMIT and money-bill>=int(data.price)
		var btn:=center(pt,dim,dim)
		box(btn,(TEAL if i>0 else CREAM) if active else Color("#e1d5c0"),12,COCOA if active else Color("#c7b99f"),2,2 if active else 0)
		var c:=WHITE if i>0 else (DARK if active else Color("#a49680"))
		draw_line(pt-Vector2(dim*.20,0),pt+Vector2(dim*.20,0),c,4,true)
		if i>0:draw_line(pt-Vector2(0,dim*.20),pt+Vector2(0,dim*.20),c,4,true)
		if active:register("add_pack" if i>0 else "less_pack",btn.grow(2),id,("+" if i>0 else "-")+" "+name_tag)
	label(str(count),center(Vector2(amount_x,y),qty_w-2*dim-11,36),fs+4,TEAL if ok else RED,TITLE)

func _supplier_footer(left: float,width: float,top: float,pages: int,gap: int) -> void:
	draw_line(Vector2(left,top),Vector2(left+width,top),Color("#e5c798"),2)
	var note:=tr2("* Dùng trong ngày. Đã đủ theo dự báo.","* Same-day only. Forecast covered.")
	if gap>0:
		if checking:
			note=tr2("Thiếu %d loại. Chạm dòng để sửa. Đổi món mất 8 xu và chỉ được 1 sao.","%d items short. Tap a row to edit. Substitutions cost 8 coins and earn 1 star.")%gap
		elif s.learning("pack"):
			note=tr2("* Không để qua đêm. Chạm tên để tính, bấm + để thêm gói.","* Same-day only. Tap a name to plan, then + to add packs.")
		else:
			note=tr2("* Không để qua đêm. Cần thêm %d xu để đủ dự báo.","* Same-day only. %d more coins to cover the forecast.")%store.short_cost()
	elif checking:
		note=tr2("Đủ theo dự báo. Có thể đặt thêm để phòng khi pha sai.","Forecast covered. Allow for spills if needed.")
	if ledger.unpaid()>0 and not tall:note+=tr2("   Đã giữ %d xu phí dọn bàn.","   %d set aside for cleaning.")%ledger.unpaid()
	var total:=tr2("Tổng %d xu","Total %d")%bill
	total+=tr2("  ·  Còn %d","  ·  Left %d")%(money-bill)
	var confirm_text:=tr2("Kiểm tra đơn","Review")
	if checking:confirm_text=tr2("Gửi đơn","Submit order") if bill>0 else tr2("Không nhập thêm","Skip delivery")
	var verb:="submit" if checking else "check_order"
	var color:="red" if checking and gap>0 else "gold"
	if tall:
		prose(note,Rect2(left,top+4,width,39),16,RED if gap else TEAL,1)
		pager(Vector2(left+80,top+69),s.office_page,pages,158,43)
		label(total,Rect2(left+168,top+46,width-170,47),21,TEAL,TITLE,2)
		var y:=frame.end.y-65
		action(Rect2(left,y,width*.39,51),"revise" if checking else "room",tr2("Sửa đơn","Edit") if checking else tr2("Xem sảnh","Dining"),null,"paper",17)
		action(Rect2(left+width*.39+8,y,width*.61-8,51),verb,confirm_text,null,color,19,"E")
	else:
		var y:=top+(24 if small else 37)
		var bh:=44 if small else 57
		label(note,Rect2(left,top,width,y*2-top*2-6),16 if small else 18,RED if gap else TEAL,BODY)
		y=frame.end.y-bh*.5-(11 if small else 18)
		pager(Vector2(left+width*.105,y),s.office_page,pages,width*.21,bh-3)
		label(total,Rect2(left+width*.218,y-24,width*.348,48),20 if small else 24,TEAL,TITLE)
		action(center(Vector2(left+width*.652,y),width*.148,bh),"revise" if checking else "room",tr2("Sửa đơn","Edit") if checking else tr2("Xem sảnh","Dining"),null,"paper",18)
		action(center(Vector2(left+width*.866,y),width*.248,bh),verb,confirm_text,null,color,21,"E")
