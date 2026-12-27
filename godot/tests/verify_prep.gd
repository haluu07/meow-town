extends "res://tests/verify_play.gd"
## Deterministic counter fixtures. Every gesture from the first step through
## plating goes through the real scene and the displayed controls. The full
## verify_play suite additionally plays the day from the entrance to bed.
var files: Dictionary={}
var selected: Array[String]=[]
var nprocessed:=0
var nframes:=0
var last_job:=""
var timeline: Dictionary={}
var active_test:=false
var prop_errors:=0
var seen_dishes: Array[String]=[]
var brief:=false
var pace: Array[Dictionary]=[]
var checkpoints: Dictionary={}
var progress_job: RecipeStep
var progress_last:=0.0
var previous_pose: Dictionary={}
var show_proof:=false

# The frame and menu samplers own virtual devices. The player, route,
# timer and night suites use the real focus hook.
class SamplingCafe extends Game:
	func _suspend() -> void:
		print("FRAME_SAMPLER_HOST_BLUR")

func _new_game() -> Game:
	return SamplingCafe.new()

func _ready() -> void:
	super._ready()
	brief=args.has("brief")
	show_proof=args.has("proof")
	out_dir=out_dir.path_join("glass" if args.has("glass") else "motion")
	for arg: String in args:
		if arg.begins_with("run-") and arg.is_valid_filename():out_dir=out_dir.path_join(arg)
	DirAccess.make_dir_recursive_absolute(out_dir)
	RenderingServer.frame_post_draw.connect(_sample)

func _snap(_tag: String) -> void:
	pass

func _process(_dt: float) -> void:
	if Time.get_ticks_msec()-started_at>1200000:_check(false,"prep watchdog")

func _sample() -> void:
	if stopped or not active_test or not game or not game.bench.visible or not s.preparing:return
	var p: PrepPose=game.bench.pose
	if not p.w or p.dish!=s.current.guest.dish or s.book!="":return
	if s.current.work and s.current.work.method=="draw" and not s.motion.closing:return
	nframes+=1
	if s.motion.closing:
		if progress_job!=p.w:
			progress_job=p.w
			progress_last=0
		_check(s.motion.completion>=progress_last and s.motion.completion<=1.0,"progress never resets inside a queue "+p.job)
		progress_last=s.motion.completion
	if p.action=="present":
		_check(s.current.phase=="carry" and s.motion.closing,"drink shown after completion")
		_check(_find("hold").is_empty() and _find("scoop").is_empty(),"finished drink has no active tools")
		if s.motion.u>=CafeWorktop.PRESENT_SETTLED:
			var glass:=game.bench.finished_drink(p.dish,s.current.number)
			var top:=(p.stage*glass.bounds).position.y
			var foot:=p.stage*Vector2(0,glass.foot()-5)
			_check(absf(foot.y-CafeWorktop.MAT_CONTACT)<.01 and absf(foot.x)<.01,"foot on mat "+p.dish)
			_check(top-(game.bench.body*Vector2(0,-48)).y>=19.9,"top clears the smile "+p.dish)
			_check(p.stage.x.length()>=1.1,"finished drink legible "+p.dish)
			_check(game.bench.board.encloses(game.bench.scene*p.stage*glass.bounds),"full drink on mat "+p.dish)
		var name_tag:=p.dish+"-ready"
		if args.has("cast"):name_tag+="-"+s.current.cat
		if captures and p.w and s.motion.u>.52 and not files.has(name_tag):
			var proof:=view.get_texture().get_image()
			_check(proof.save_png(out_dir.path_join(name_tag+".png"))==OK,"store completed drink")
			files[name_tag]=true
		return
	_materials(p)
	_check(p.left.is_finite() and p.right.is_finite() and p.rim.is_finite(),"finite paw positions")
	var bench:=game.bench
	var zone:=Rect2(Vector2.ZERO,Vector2(s.canvas.x,bench.cut))
	for point: Vector2 in [p.left,p.right,p.rim]:
		_check(zone.has_point(bench.scene*point),"wrist and vessel on screen "+p.job+" "+str(point))
	if p.dish=="choux":_pastry_contacts(p)
	if p.kind in PrepPose.CUPS:_drink_contacts(p)
	if p.job=="cream" and p.kind in ["mug","cup"]:
		_check(p.prop=="bottle-cream","piping bag over "+p.dish)
		var d:=p.target-p.tip
		_check(absf(d.x)<.02 and d.y>13.9,"cream flows down from tip on "+p.dish)
		_check((p.tool*Vector2(0,-99)).distance_to(p.right)<.02,"holding pastry bag")
		var top: float=-72.0 if p.kind=="mug" else -p.depth*bench.contents.level
		var lift: float=71*bench.contents.cream*(.72 if p.kind=="mug" else .89)
		_check(absf((p.stage.affine_inverse()*p.target).y-top+lift)<.02,"stream meets whipped peak")
	if p.job=="fold" and p.dish=="croissant":
		var hands:=(p.left+p.right)*.5-p.now
		_check(hands.distance_to(PrepPose.Pastry.fold_center(p.f))<4,"both paws roll along the dough")
	if p.prop=="tamp":
		_check((p.tool*PrepPose.TAMP_FOOT).distance_to(p.tip)<.02 and absf(p.tip.x-p.surface.x)<.02,"tamper aligned")
		if p.f>.76 and p.held:_check(absf(p.tip.y-p.surface.y)<.02,"tamper contact")
	if p.job=="extract" and p.held:
		_check(p.tip.distance_to(p.basket*Vector2(0,39))<.02,"stream begins at spout")
	if p.job=="steam" and p.flow>.06:
		var delta:=(p.machine*PrepPose.WAND)-(p.stage*Vector2(-9,-54))
		_check(absf(delta.x)<37 and delta.y>=0 and delta.y<27,"steam tip immersed "+str(delta))
	if p.job=="steam":
		var local:=p.stage.affine_inverse()*(p.machine*PrepPose.WAND)
		if local.x>=-85 and local.x<=-41:
			_check(local.y< -74.0,"spout clears wand on way in and out "+str(local))
	if p.job in ["purge","wipe_wand"]:
		var tip:=p.machine*PrepPose.WAND
		if p.flow>.01:
			_check(p.right.x-tip.x>72 and p.stage.origin.x-tip.x>94,"purge clear of paw and milk")
			if p.job=="wipe_wand":
				_check(p.u>.70 and p.tip.x-tip.x>60,"purge only after towel is aside")
		if p.job=="wipe_wand" and p.action=="place" and p.u>=.27 and p.u<=.51:
			_check(absf(p.tip.x-tip.x)<.02 and p.tip.y>=tip.y-30 and p.tip.y<tip.y+8,"cloth actually wipes wand")
			_check(p.flow==0,"valve closed during wipe")
	if p.job=="tamp" and p.held and p.f>.39:
		_check(absf(p.tip.y-p.surface.y)<.02,"tamper rests on bed throughout compression")
	if p.job=="extract" and p.flow>.01:
		var shot:=p.machine*PrepPose.SHOT
		_check(p.tip.y<shot.y-39 and absf(p.tip.x-shot.x)<.02,"glass beneath both streams")
		_check(p.stream_end>.001 and p.stream_start<p.stream_end,"visible extraction stream")
	if p.prop=="scoop":_check(p.tip.distance_to(p.tool*PrepPose.SPOON)<.02,"scoop contact")
	if p.job in ["beans","filter"]:
		_check((p.tool*PrepPose.DOSE_LIP).distance_to(p.tip)<.02,"dry dose falls from cup lip")
	if p.job=="beans":
		var outside:=0
		for i in range(PrepPose.DOSE_BEANS):
			if p.u<PrepPose.bean_end(i):outside+=1
		_check(p.mill_beans()+outside==PrepPose.DOSE_BEANS,"one bean at a time")
	if p.job=="grind" and p.count==0:_check(p.mill_beans()==PrepPose.DOSE_BEANS,"no extra beans on first turn")
	if p.job=="blend" and p.blade>.01:_check(p.lid.y==-p.depth-9,"sealed before spinning")
	if p.w.arranging:
		_check(p.prop=="tongs" and p.kind=="plate" and not p.measuring and not p.tipping,"garnish directly on plate")
		_check(p.load_count>=0 and p.load_count+int(p.in_tongs())<=p.w.capacity(),"finite whole berries")
		_check((p.tool*PrepPose.Pastry.HANDLE).distance_to(p.right)<.02,"paw holding tongs")
		if p.action=="scoop":
			_check(p.load_count==p.count-int(p.u<PrepPose.Pastry.SET_DOWN),"add one only at contact")
			if p.in_tongs():_check(p.tip.y<=PrepPose.Pastry.fresh(p.load_count).y+.01,"berry clears side dish")
	elif p.w.method=="scoop" and p.action=="scoop" and p.u<.79:
		_check(p.load_count==p.count-1,"no duplicate on scoop")
	if p.job=="cream" and p.kind=="plate":
		_check(p.tip.y+15.99<=p.target.y and p.target.distance_to(p.stage*PrepPose.Pastry.glaze(p.dish,p.received))<.03,"pastry bag tracks the cream spiral")
	if not captures or args.has("cast"):return
	if args.has("pitchers"):
		_pitcher_frame(p)
		return
	if show_proof:
		_checkpoint(p)
		return
	if args.has("glass") and p.job not in ["serve","garnish","cream","shake","drizzle","flake","petal","fruit","ice","mash","saltfoam","sparkle","lift","pearls","milk","stir"]:return
	var key:=p.dish+"-%02d-"%p.w.index+p.job
	var slot:=""
	if p.action!="":
		var suffix:="tip" if p.action=="confirm" else ("drain" if p.action=="release" else "move")
		if p.action=="remove":suffix="remove"
		if p.u>=.94 and p.job in ["finish","fold","transfer","split"]:slot=suffix+"5"
		elif p.u>=.80:slot=suffix+"4"
		elif p.u>=.58:slot=suffix+"3"
		elif p.u>=.38:slot=suffix+"2"
		elif p.u>=.13:slot=suffix+"1"
	elif p.held or p.w.heating:
		if p.f>=.92:slot="held4"
		elif p.f>=.61:slot="held3"
		elif p.f>=.37:slot="held2"
		elif p.f>=.14:slot="held1"
	elif p.count>0:slot="set"
	else:slot="ready"
	if slot.is_empty():return
	if brief and slot not in ["move2","held2","tip2"]:return
	var file:=key+"-"+slot
	if p.job=="drizzle" and p.action=="stroke":file+="-"+str(p.count)
	if args.has("tempo") and p.job in ["shake","whisk","strain","knead","roll","froth"] and p.action=="stroke":file+="-"+str(p.count)
	if args.has("tempo") and p.job in ["cool","chillshot","steep","tea_filter","extract","steam","preheat"] and (p.action!="" or p.held or p.w.heating):
		file=key+("-end" if p.action!="" else "-time")+"%02d"%roundi((p.u if p.action!="" else p.f)*12)
	if p.w.arranging and p.action=="scoop":file+="-"+str(p.count)
	if args.has("orchard"):
		if p.job not in ["trim","fruit","garnish","mash","shake","serve","juice","lime","kumquat","cake_juice","blend","decant"]:return
		if p.action!="":file=key+"-pass"+str(p.count)+"-%02d"%roundi(p.u*12)
		elif p.held:file=key+"-hold-%02d"%roundi(p.f*12)
		else:file=key+"-ready"+str(p.count)
	if args.has("tempo") and p.job in ["glaze_orange","egg_paste"] and p.action!="":
		file=key+"-pass"+str(p.count)+"-%02d"%roundi(p.u*12)
	if files.has(file):return
	files[file]=true
	var img:=view.get_texture().get_image()
	var crop:=Rect2i(0,0,view.size.x,view.size.y)
	if not args.has("full"):
		var clip:=bench.scene*Rect2(-301,-283,602,556)
		crop=Rect2i(clip.position*s.zoom,clip.size*s.zoom).intersection(crop)
		img=img.get_region(crop)
	if not _check(img.save_png(out_dir.path_join(file+".png"))==OK,"save contact sheet frame"):return
	timeline[file]=[p.prop,p.u,p.f,p.left,p.right,p.tip,p.target]
	if args.has("trace"):print("FRAME ",file," ",timeline[file])

func _materials(p: PrepPose) -> void:
	if p.w.method=="scoop" and not p.w.portions and p.action=="" and not s.carrying_tool and s.input_action=="":
		var hint:=game.bench._hint()
		var expected: String={"mug":"tách","shaker":"bình lắc","blender":"cối xay","cup":"ly"}.get(p.kind,"")
		if s.menu.language==1:expected={"mug":"mug","shaker":"shaker","blender":"blender","cup":"glass"}.get(p.kind,"")
		if expected!="":
			_check(not hint.contains("bánh") and not hint.contains("pastry"),"no pastry instruction on "+p.dish)
			if p.job not in ["garnish","flake"]:_check(hint.contains(expected),"correct destination on "+p.dish+" "+hint)
	if p.job=="trim":
		_check(FruitPaint.HALVES.has(p.ingredient),"whole fruit before cutting "+p.ingredient)
		_check(p.prop=="knife" and p.tip.distance_to(p.tool*Vector2(0,147))<.01,"knife anchored to blade")
		var moving:=p.action=="stroke"
		var cuts:=FruitPaint.separation(p.count,moving,p.u)
		_check(cuts>=0 and cuts<=p.w.goal,"number of cuts on board")
		if moving and p.u<=FruitPaint.CUT_AT:_check(is_equal_approx(cuts,p.count-1.0),"no cut before contact")
		if moving and p.u>=.50 and p.u<=.56:
			var point:=p.stage.affine_inverse()*p.tip
			_check(absf(point.x-FruitPaint.seam(p.w.goal,p.count))<.01 and point.y>14,"edge touches the correct seam")
	if p.job in PrepPose.PRESS_JOBS:
		_check(FruitPaint.HALVES.has(p.ingredient),"press a halved fruit")
		_check(p.tip.distance_to(p.tool*Vector2(0,26))<.01 and p.target.y>p.tip.y,"juice falls from the fruit")
		if p.job=="kumquat" and p.flow>.01:_check(p.target.y>p.rim.y+36,"mesh above liquid")
	if p.job in ["strain","flour"]:
		_check(p.sieved>=0.0 and p.sieved<=1.0 and p.sieve_left>=0 and p.sieve_left<=1.0,"bounded dry measure")
		if p.action in ["stroke","scoop"]:
			_check(p.tool.origin.distance_to(p.tip)<.01,"sieve follows its grip")
			_check((p.tool*Vector2(108,0)).distance_to(p.right)<.01,"paw remains on sieve handle")
		if p.job=="strain":
			_check(p.matcha_water==0 and p.matcha_foam==0,"no water until poured")
			_check(p.sieved+p.sieve_left<=1.00001,"no duplicate dry powder")
			if p.action=="" or p.u<.35:
				_check(is_equal_approx(p.sieved,float(p.count-int(p.action!=""))/p.w.goal),"powder arrives after flight")
	if p.job=="warm":
		_check(p.sieved==1 and p.matcha_water==p.received and p.matcha_foam==0.0,"water only when it reaches powder")
	if p.job=="whisk":
		_check(p.matcha_water==1 and (p.matcha_foam==0.0 if p.count==0 else p.matcha_foam<=1),"foam follows whisk")
		_check(p.tip.distance_to(p.surface)<37,"whisk touches suspension")
	if p.job=="matcha":
		_check(absf(p.fraction_left+p.poured-1.0)<.0001,"matcha transferred once")
		_check(p.received<=p.poured+.0001,"no instant matcha at destination")
		_check((p.tool*PrepPose.MATCHA_LIP).distance_to(p.tip)<.01,"stream comes from lower lip")
	if p.kind=="mug":
		var mug:=game.bench.contents
		if p.job in ["honey_mix","vanilla","chocolate"]:
			_check(mug.mug_heat==0 and mug.mug_milk==0,"cold mug before hot drink")
			if mug.level>0:_check(mug.mug_color.is_equal_approx(PrepPaint.tint(p.ingredient)),"only flavouring in mug")
		if p.job in ["matcha","coffee"]:_check(mug.mug_heat==p.received,"steam from received hot liquid")
	if p.kind=="cup" and p.dish=="rose-matcha" and p.job=="stir":
		for col in game.bench.contents.colors:_check(col.r>col.g,"rose milk stays pink")
	if p.job=="shake":
		_check(p.lid==Vector2(0,-p.depth-9),"shaker lid remains sealed")
		_check(p.right.distance_to(p.stage*(p.lid+Vector2(0,-20)))<18,"paw over shaker cap")
	if p.job=="pan":
		_check(p.target.distance_to(p.stage*Vector2(8,-23-9*p.received))<.01,"batter lands on rising surface")
		_check(p.received<=p.poured+.0001 and absf(p.fraction_left+p.poured-1.0)<.0001,"batter crosses the gap once")
	if p.job=="glaze_orange":
		_check(p.prop=="glaze_spoon" and p.hopper.y>110 and p.hopper.x>125,"glaze bowl rests on the worktop")
		_check((p.tool*PrepPose.SPOON).distance_to(p.tip)<.02,"glaze spoon held by handle")
		_check(p.f>=0 and p.f<=1 and p.fraction_left>=0 and p.fraction_left<=1,"glaze amounts")
		if p.flow>.01:
			_check(p.tip.y+38<p.target.y and absf(p.target.x-p.tip.x)<.1,"glaze hits the edge of the cake")
			var local:=p.stage.affine_inverse()*p.target
			_check(absf(local.y+73)<.01 and local.x>=-59.01 and local.x<=53.01,"glaze inside the slice")
	if p.job=="egg_paste":
		_check(p.w.goal==3 and p.prop=="egg_bowl","add beaten egg in three portions")
		_check(p.right.distance_to(p.tool*Vector2(75,29))<.02 and p.left.distance_to(p.paddle*Vector2(0,13))<.02,"one paw on each utensil")
		_check(p.received<=p.poured+.0001 and p.f<=p.received+.0001 and absf(p.fraction_left+p.poured-1.0)<.0001,"egg poured then folded")
		if p.action=="":
			_check(is_equal_approx(p.received,float(p.count)/3.0),"previous portion stays in dough")
		if p.flow>.01:
			_check(p.tip.y+65<p.target.y and absf(p.target.x-p.tip.x)<3.5,"beaten egg reaches the dough")
			_check((p.tool*PrepPose.MATCHA_LIP).distance_to(p.tip)<.01,"egg leaves the lower lip")
	if p.job=="mint":
		_check(p.prop=="hands" and p.left.x<p.tip.x and p.right.x>p.tip.x,"pat mint between the paws")
	if p.job in ["strain","warm","whisk","matcha","shake","blend"] and not previous_pose.is_empty() and previous_pose.job==p.w:
		var change: float=p.f-previous_pose.f
		_check(change>=-.0001,"no lost progress "+p.job)
		if p.job=="strain":_check(p.sieve_left<=previous_pose.left+.0001,"no powder reappears")
		if p.job=="warm":_check(p.matcha_water>=previous_pose.water-.0001,"water stays in bowl")
		if p.job=="whisk":_check(p.matcha_foam>=previous_pose.foam-.0001,"no foamy reset")
		if p.job=="matcha":_check(p.fraction_left<=previous_pose.left+.0001,"source empties steadily")
	previous_pose={"job":p.w,"f":p.f,"left":p.sieve_left if p.job=="strain" else p.fraction_left,"water":p.matcha_water,"foam":p.matcha_foam}

# Use full gameplay frames and store screen coordinates separately, so a
# pixel test can catch pre-painted textures even when the state is correct.
func _checkpoint(p: PrepPose) -> void:
	var tag:=""
	var mat:=p.stage
	var v:="bowl"
	match p.job:
		"beans","filter":
			mat=p.tool
			v="dose"
			if p.action=="":tag=p.job+"-ready"
			elif p.u>.28 and p.u<.34:tag=p.job+"-lift"
			elif p.u>.85:tag=p.job+"-empty"
		"strain":
			if p.action=="":tag="dry-"+str(p.count)
			elif p.u>.975:tag="dry-"+str(p.count)
			elif p.count==1 and p.u>=.21 and p.u<.35:tag="flight"
			elif p.count==2 and p.u>.47 and p.u<.66:tag="sifting"
		"warm":
			if p.action=="" and not p.held:tag="dry-3"
			elif p.received>.43 and p.received<.55:tag="water-half"
			elif p.received>=.999:tag="water-full"
		"whisk":
			if p.action=="":tag="whisk-"+str(p.count)
			elif p.u>.88:tag="whisk-"+str(p.count)
		"matcha":
			mat=p.tool
			v="source"
			if not p.held and p.action=="":tag="source-full"
			elif p.fraction_left>.45 and p.fraction_left<.55:tag="source-half"
			elif p.fraction_left<.001 and p.action=="release" and p.u>.73:tag="source-empty"
		"honey_mix","vanilla","chocolate","coffee","stir":
			if p.kind=="mug" or p.dish=="rose-matcha":
				v=p.kind
				if p.action=="" and not p.held and p.count==0:tag=p.job+"-before"
				elif (p.action=="release" and p.u>.77) or (p.action in ["scoop","stroke"] and p.u>.85 and p.count==p.w.goal):tag=p.job+"-after"
		"flour","creamcup","froth":
			if p.action=="" and not p.held and p.count==0:tag=p.job+"-before"
			elif p.action!="" and p.u>.84 and (p.w.method=="pour" or p.count==p.w.goal):tag=p.job+"-after"
	if tag.is_empty():return
	var key:=p.dish+"--"+tag
	if checkpoints.has(key):return
	var tr:=game.bench.scene*mat
	var zoom:=s.zoom
	var img:=view.get_texture().get_image()
	if not _check(img.save_png(out_dir.path_join(key+".png"))==OK,"save pixel checkpoint"):return
	checkpoints[key]={"vessel":v,"matrix":[tr.x.x*zoom,tr.x.y*zoom,tr.y.x*zoom,tr.y.y*zoom,tr.origin.x*zoom,tr.origin.y*zoom]}
	files[key]=true

# Save real frames and scene transforms, not the expected colour or a
# rendering of the mask. The pixel checker measures only inner liquid.
func _pitcher_frame(p: PrepPose) -> void:
	if p.job not in ["unlid","decant","open","serve"]:return
	var lifting:=p.job in ["unlid","open"]
	var slot:=""
	if lifting:
		if p.action=="":slot="mixed"
	elif not p.held and p.action=="" and p.poured==0:slot="raised"
	elif p.held and p.poured>=.36 and p.poured<=.46:slot="tilt"
	elif p.action=="release" and p.u>.82 and p.fraction_left<.001:slot="empty"
	if slot=="":return
	var key:=p.dish+"--"+slot
	if timeline.has(key):return
	var blender:=p.job in ["unlid","decant"]
	var radius:=86.0 if blender else 76.0
	var depth:=173.0 if blender else 164.0
	var transform:=p.stage if lifting else p.tool
	var profile:=PourProfile.section(transform,radius,depth)
	var fill:=PourProfile.volume_at(PrepPose.BLENDER_LEVEL if blender else PrepPose.SHAKER_LEVEL) if lifting else p.fraction_left
	var curve:=PourProfile.liquid(profile,fill,transform*Vector2(-radius,-depth),not lifting and p.contact>.999)
	var scene:=game.bench.scene
	var points: Array=[]
	for pt: Vector2 in curve:
		var point: Vector2=(scene*pt)*s.zoom
		points.append([point.x,point.y])
	var img:=view.get_texture().get_image()
	if not _check(img.save_png(out_dir.path_join(key+".png"))==OK,"save pouring motion"):return
	timeline[key]=points
	files[key]=true

func _drink_contacts(p: PrepPose) -> void:
	var glass:=game.bench.contents
	if p.job in ["serve","decant"]:
		var full:=PourProfile.volume_at(PrepPose.SHAKER_LEVEL if p.job=="serve" else PrepPose.BLENDER_LEVEL)
		_check(absf(p.fraction_left/full+p.poured-1.0)<.0001,"pitcher level follows volume "+p.dish)
		_check(p.received<=p.poured+.0001 and p.received>=0,"water crosses the gap once "+p.dish)
		if p.received>0:
			_check(glass.top_color.is_equal_approx(glass.final_color),"preserve mixed colour in cup "+p.dish)
		if p.job=="decant":
			_check(glass.shaker_ice==0 and glass.ice_stack==0,"blender ice remains crushed "+p.dish)
		if p.dish in ["dragon-ice","yogurt-berry","blueberry-ice","cocoa-ice","sesame-boba"]:
			_check(glass.seed_ink().a>0,"ground ingredients retained "+p.dish)
		if p.dish in ["mango-ice","mango-yogurt","lime-slush","coco-coffee","peach"]:
			_check(glass.seed_ink().a==0,"no spurious dark seeds "+p.dish)
	if p.kind=="cup" and p.dish in ["milk","salt-coffee"]:
		if p.job=="condense" or p.job=="coffee":
			_check(glass.stirred_coffee==0,"condensed milk cannot mix before stirring")
		elif p.job=="stir":
			_check(is_equal_approx(glass.stirred_coffee,p.f),"colour follows each stir")
		elif p.job in ["ice","saltfoam"]:
			_check(glass.stirred_coffee==1,"mixed coffee stays mixed under ice and foam")
	if p.dish=="caramel-boba" and p.kind=="cup":
		if p.job=="drizzle":
			_check(glass.level==0 and glass.bits.is_empty(),"only syrup on the dry inside wall")
		if p.job in ["pearls","serve"]:
			_check(glass.syrup==1,"syrup stays on wall after the bottle is removed")
	if p.job=="fruit":
		var n:=glass.fruit_pieces(p.ingredient)
		var landed:=0
		for b: Dictionary in glass.bits:
			if b.job=="fruit" and b.id==p.ingredient:landed+=b.n
		var flying:=0
		var waiting:=0
		for i in range(n):
			var span:=PrepPose.drop_window(i,n,false)
			if p.u<span.x:waiting+=1
			elif p.u<span.y:flying+=1
		_check(n==waiting+flying+landed,"each fruit piece has a single owner "+p.dish)
		if p.action=="":_check(landed==0,"no fruit before scoop")
		var cut:=0
		var garnish:=0
		for step: Dictionary in s.current.jobs:
			if step.get("bin")!=p.ingredient:continue
			if step.job=="trim":cut=int(step.goal)
			if step.job=="garnish":garnish+=1
		if cut>0:_check(cut+1==n+garnish,"account for the portion held for garnish")
	if p.dish=="cocoa-ice" and p.kind=="blender":
		for b: Dictionary in glass.bits:
			_check(b.id!="cocoa","powder must not become chocolate chunks")
		if p.job=="chocolate":
			var deposited:=float(p.count)
			if p.action=="scoop":deposited-=1.0-p.powder_landed()
			_check(is_equal_approx(glass.cocoa,deposited/p.w.goal),"cocoa floats only after its grains arrive")
		if p.job in ["chocolate","lid","blend"] and glass.blend==0:
			_check(glass.top_color.is_equal_approx(PrepPaint.tint("dairy")),"milk stays pale beneath the powder until blended")
	var marks: Array[Vector2]=[]
	for b: Dictionary in glass.bits:
		if b.job in PrepPose.TOPPINGS:
			var point:=p.topping(b.slot,b.job,b.id)
			for mark in marks:_check(point.distance_to(mark)>27,"different toppings on "+p.dish)
			marks.append(point)
			if p.prop=="pinch" and p.u>=.70 and b.slot==p.garnish_slot:
				_check(p.tip.distance_to(p.stage*point)<.01,"pinch ends at garnish")
		if b.job=="fruit" and b.id=="mint":_check(b.crushed==0,"mint leaves intact")
		if p.measuring:_check(b.job=="measure","loose ingredients stay in the measure")
	if p.job=="serve":
		var bits:=0
		var fresh:=0
		for b: Dictionary in glass.bits:
			if b.id=="ice":bits+=b.n
			if b.job=="fruit":fresh+=b.n
		if glass.shaker_fruit!="":
			var total:=glass.fruit_pieces(glass.shaker_fruit)
			var remaining:=0
			for j in range(total):
				if p.received<DrinkGlass.arrival(j,total,.52):remaining+=1
			_check(fresh+remaining==total,"transfer each fruit once at the lip "+p.dish)
			if p.received>=.93:_check(fresh==total,"empty shaker at the end of a pour")
		_check(bits==DrinkGlass.transferred(glass.shaker_ice,p.received),"count each cube once")
		if p.dish in ["apple-oolong","taro","berry-tea","plum-hibiscus","pineapple-jasmine"]:
			_check(glass.shaker_fruit=="" and glass.pulp!="","pulp stays crushed in "+p.dish)
			for b: Dictionary in glass.bits:_check(b.job!="fruit","no whole fruit recreated at handoff")
		if p.dish=="peach":_check(glass.shaker_fruit=="peach" and glass.pulp=="","keep intact peach slices")
	if p.job in ["drizzle","cream","saltfoam","serve","sparkle"] and p.flow>.05:
		_check(p.tip.y<=p.target.y and absf(p.target.x-p.rim.x)<p.radius,"downward flow "+p.dish+" "+p.job)
		if p.job=="drizzle":
			_check(absf(p.tip.x-p.target.x)<.01,"caramel follows nozzle")
			var stripe:=p.count-1
			var progress:=clampf(glass.syrup*3-stripe,0,1)
			var end:=PrepPose.stripe_point(-p.depth*glass.level,p.depth,glass.cream>.1,stripe,progress)
			_check((p.stage*end).distance_to(p.target)<.01,"jet ends on painted stripe")
			_check(p.finishing_cream!=bool(p.w.step.get("coat",false)),"stripe style matches recipe")
		if p.job=="saltfoam":
			_check(p.prop=="jug" and glass.cream==0,"pour thin foam from pitcher")
			_check(absf(p.tip.x-p.target.x)<12 and glass.salted==p.received,"salt foam stays under pouring lip")

func _pastry_contacts(p: PrepPose) -> void:
	var motion:=PrepPose.Pastry
	if p.job in ["fill","pipe"]:
		var point:=motion.cream(p.received) if p.job=="fill" else motion.pastry_dough(p.received)
		_check((p.stage*point).distance_to(p.target)<.02,"piping stream lands on spiral")
		_check((p.tool*Vector2.ZERO).distance_to(p.tip)<.02,"piping tip follows tool")
		_check(absf(p.tip.x-p.target.x)<.02 and p.target.y-p.tip.y>=13.9 and p.target.y-p.tip.y<=40.1,"piping tip stays above cream")
		_check((p.tool*Vector2(0,-99)).distance_to(p.right)<.02,"paw grips piping bag")
	if p.job=="split":
		if p.f<=.56:
			_check(p.prop=="knife" and p.tip.distance_to(p.tool*Vector2(0,147))<.02,"knife follows cutting edge")
			_check(absf(p.tip.y-p.now.y+27)<.02,"knife level with seam")
		else:_check(p.prop=="hands","knife away before lifting")
	if p.job=="transfer":
		_check(p.tip.distance_to(p.tool*Vector2(87,0))<.02 and p.left.distance_to(p.tool*Vector2(-141,-6))<.02,"saucepan to bowl")
		var end:=p.tool.affine_inverse()*(p.right-Vector2(95,-52))
		_check(end.x>=-32.1 and end.x<=74.1 and absf(end.y-1)<.02,"spatula stays in pan")
	if p.job=="finish":
		var crown:=motion.crown("finish",p.f)
		var bottom:=motion.bottom("finish",p.f)
		if p.f<=.82:
			_check((p.left-p.now-crown).distance_to(Vector2(-58,-24))<.02,"lid in paw")
		if p.f>=.94:
			_check(absf(crown.x-bottom.x)<.02 and absf(crown.y+10+26+motion.FILL_RISE)<.02,"lid rests on top of cream")

func _run() -> void:
	await _load_game()
	await _tap("start")
	for id: String in s.menu.data.dishes:
		if args.has(id) or args.has("all") or args.has("bakery") and s.menu.data.barMenu[id].zone=="oven":selected.append(id)
	if selected.is_empty():selected=["peach","heart-latte","mango-ice","toast"]
	s.quiet=args.has("quiet")
	s.southpaw=args.has("left")
	if args.has("en"):s.menu.language=1
	game.archive.blocked=true
	for id: String in selected:
		var n:=0
		while n<320 and s.menu.visit(n).dish!=id:n+=1
		if not _check(n<320,"find recipe "+id):return
		if args.has("late"):
			for ix in range(110,245):
				if s.menu.visit(ix).dish==id:
					n=ix
					break
		if args.has("cast"):
			for cat: String in s.menu.data.catIds:
				await _play_one(n,cat)
				if stopped:return
				if captures and s.menu.data.barMenu[id].zone!="oven":
					_check(files.has(id+"-ready-"+cat),"completed drink with "+cat)
		else:
			await _play_one(n)
			if stopped:return
	if captures:
		var log:=FileAccess.open(out_dir.path_join("frames.json"),FileAccess.WRITE)
		log.store_string(JSON.stringify(timeline))
		log.close()
		if show_proof:
			var proof:=FileAccess.open(out_dir.path_join("checkpoints.json"),FileAccess.WRITE)
			proof.store_string(JSON.stringify(checkpoints,"\t"))
			proof.close()
	var report:=FileAccess.open(out_dir.path_join("pace.json"),FileAccess.WRITE)
	report.store_string(JSON.stringify(pace,"\t"))
	report.close()
	print("MEOW_PREP_OK ",mode," ",passed," checks across ",nframes," frames, ",nprocessed," gestures, ",selected.size()," recipes, ",files.size()," captures")
	get_tree().quit(int(stopped))

func _play_one(n: int,cat: String="") -> void:
	active_test=false
	s.motion.clear()
	game.controls.reset()
	var t:=CounterTicket.new(s.menu,n)
	t.cat=s.menu.expert(n) if cat.is_empty() else cat
	t.phase="make"
	t.foot=FloorPlan.TABLE
	t.tray=t.recipe.needs.duplicate()
	t.open_task(0)
	s.shift.current=t
	s.shift.sequence+=1
	s.actions.clear()
	s.dirty=true
	await _frame(3)
	active_test=true
	var began:=0.0
	var at:=-1
	var events:=0
	for move in range(220):
		if stopped or t.phase!="make":break
		var w:=t.work
		if at!=w.index or not args.has("burst"):await _frame(2)
		if at!=w.index:
			at=w.index
			began=s.scene_clock
			events=0
		await _work(w)
		events+=1
		nprocessed+=1
		if args.has("burst") and w==t.work and w.method in ["scoop","stroke","circle"]:continue
		for tick in range(_budget(10.0)):
			if not s.motion.task:break
			await _frame()
		_check(not s.motion.task,"motion settled "+w.job)
		if t.work!=w:
			_check(not s.motion.closing and (t.phase=="carry" or t.active_index==w.index+1),"next step is playable")
			pace.append({"dish":t.guest.dish,"index":at,"job":w.job,"method":w.method,"goal":w.goal,"actions":events,"ms":roundi((s.scene_clock-began)*1000)})
		if move==0 and w.portions:_check(w.count==1,"one scoop")
	active_test=false
	_check(t.phase=="carry" and t.missed.is_empty(),"perfect "+t.guest.dish)
	if not stopped:print("PLATED ",t.guest.dish," ",t.jobs.size()," jobs ",nframes," frames")
