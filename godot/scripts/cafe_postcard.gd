extends CafePaint
## A keepsake from a paid ticket. One offscreen frame feeds both the preview
## and the PNG, with no player name, account controls or live counter HUD.
const PIXELS:=Vector2i(900,1080)
const WINDOW:=Rect2(36,36,828,828)
var sale: Dictionary
var subject: Rect2

func compose(session: CafeSession,row: Dictionary) -> void:
	bind(session)
	interactive=false
	scale=Vector2.ONE
	size=Vector2(PIXELS)
	sale=row
	queue_redraw()

func _draw() -> void:
	if sale.is_empty():return
	draw_rect(Rect2(Vector2.ZERO,Vector2(PIXELS)),PAPER)
	draw_texture_rect(s.icon("window-sill"),WINDOW,false)
	var id: String=sale.dish
	var baked: bool=m.data.barMenu[id].zone=="oven"
	var contact:=Vector2(450,709)
	var side:=573.0
	if baked:
		contact.y=681
		side=551
	else:
		var glass:=finished_drink(id,sale.n)
		if glass.serving.kind=="mug":
			# The foot is under the bowl. Let the handle sit to its right.
			contact+=Vector2(-18,-21)
			side=628
		# Reflected colour at the base, just outside the contact shadow.
		var k:=glass.scale_for(side)
		var rx:=(75 if glass.serving.kind=="mug" else 54)*k
		ellipse(contact+Vector2(24,7),rx*1.17,rx*.242,Color(glass.final_color,.17))
	subject=serve_dish(id,sale.art,contact,side,sale.n)
	# Print only public, in-game details. The guest is a fictional NPC.
	var who:=m.name_of(m.visit(sale.n).who)
	var day:=tr2("Ngày %d","Day %d")%m.day(sale.n)
	var caption:=day+"   ·   "+m.ticket(sale.n)+"   ·   "+who
	label(m.name_of(id),Rect2(48,875,655,88),58,TEAL,TITLE,0)
	label(caption,Rect2(50,957,654,72),37,TAN,BODY,0)
	var seal:=Vector2(781,942)
	for j in range(3):
		star(seal+Vector2((j-1)*58,absf(j-1)*8),27,GOLD if j<sale.stars else CREAM)
	label(m.name_of(sale.cat),Rect2(684,978,193,53),34,COCOA,TITLE)
