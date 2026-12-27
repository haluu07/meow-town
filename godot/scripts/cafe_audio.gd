class_name CafeAudio
extends Node
## Play original local audio only after the first user interaction.
var state: CafeSession
var song: AudioStreamPlayer
var effects: Array[AudioStreamPlayer] = []
var cursor := 0
var running: AudioStreamPlayer
var running_id := ""
var last_work: RecipeStep
var held_contact := false
var streams: Dictionary = {}
var started := false
var music_bus: JavaScriptObject
var media: JavaScriptObject

func setup(s: CafeSession) -> void:
	state=s
	song=AudioStreamPlayer.new()
	song.volume_db=-13.5
	add_child(song)
	song.finished.connect(func() -> void:
		if state.music and started: song.play()
	)
	for i in range(4):
		var player := AudioStreamPlayer.new()
		add_child(player)
		effects.append(player)
	running = AudioStreamPlayer.new()
	add_child(running)
	if OS.has_feature("web"):
		music_bus=JavaScriptBridge.get_interface("window").meowTownMedia
		if music_bus and music_bus.useEffects:
			media=music_bus

func wake() -> void:
	if not started:
		started=true
		sync()

func sync() -> void:
	if not started:return
	# Opening each drawer or reading the order should not interrupt the song.
	var paused:=state.book not in ["","cabinet","monitor","room","furniture","forecast","launches"]
	if music_bus:
		music_bus.music(state.music,paused)
	elif not OS.has_feature("alley_web"):
		if not state.music:
			song.stop()
		elif not song.playing and not paused:
			if not song.stream:
				song.stream=load("res://music/alley.mp3")
			song.play()
		song.stream_paused=paused
	if state.book!="" or not state.sound:
		if media:
			for i in range(1,6):media.stop(i)
		for voice in effects:voice.stop()
		running.stop()
		running_id=""

func _stream(id: String) -> AudioStream:
	if not streams.has(id):
		streams[id]=load("res://music/"+id+".mp3")
	return streams[id]

func fx(id: String) -> void:
	if not started or not state.sound or id=="":return
	var channel:=cursor+1
	var voice:=effects[cursor]
	cursor=(cursor+1)%effects.size()
	voice.stop()
	if not media:voice.stream=_stream(id)
	voice.volume_db=-8 if id in ["clack","lock","clink"] else -6
	voice.pitch_scale=1.0
	var offset:=0.0
	match id:
		"clack":offset=.073
		"lock":offset=.082
		"ice":offset=.016
		"pour":voice.pitch_scale=1.24
		"mill":voice.pitch_scale=.84
		"steam":voice.pitch_scale=2.1
	if media:
		media.sound(channel,id,voice.volume_db,voice.pitch_scale,offset)
	else:voice.play(offset)

## Sustained effects run on a dedicated voice. The playback window follows
## contact with the tool, including when the player lifts early or pauses.
func counter(dt: float,practice: CafeSession=null) -> void:
	if not started or not state.sound:return
	var bench:=practice if practice!=null else state
	var w:=bench.current.work
	var id:=""
	var age:=bench.motion.hold_age
	if w!=last_work or not bench.held:
		held_contact=false
		last_work=w
	if bench.current.phase=="make" and w and bench.held and bench.book=="" and bench.motion.action!="release":
		var f:=w.fraction()
		match w.job:
			"extract":
				if f<1:id="pump"
			"steam":
				if f>=.24:id="steam"
			"blend":id="blend"
			"tamp":
				if f>=.38 and not held_contact:
					fx("clack")
					held_contact=true
			_:
				if w.method=="pour" and age>=w.spout_delay() and f<.98:
					if w.job in PrepPose.POUR_JOBS:
						if not held_contact:
							fx("pour")
							held_contact=true
					else:id="stream"
	if id=="":
		if running_id!="":
			running.volume_db-=dt*580.0
			if running.volume_db< -38:
				if media:media.stop(5)
				running.stop()
				running_id=""
		return
	if running_id!=id or not held_contact:
		running.stop()
		if not media:running.stream=_stream(id)
		# Fit one take to the whole contact instead of cutting off midway.
		var audible:=w.target*.001
		if id=="stream":audible=audible*.98-w.spout_delay()
		if id=="steam":audible*=.76
		var length: float={"pump":3.09,"stream":2.75,"steam":1.84,"blend":1.67}[id]
		running.pitch_scale=clampf(length/(audible+.09),.54,1.14)
		running.volume_db=-8 if id=="stream" else -4
		if media:
			media.sound(5,id,running.volume_db,running.pitch_scale,0)
		else:running.play()
		running_id=id
		held_contact=true

func note(code: String, old_job: String) -> void:
	match code:
		"visit","paid","together","plated","bought","inside":fx("bell")
		"selected","accepted","swapped","seated","takeaway":fx("meow")
		"done","stock","next","stored","second","brushed","dried","asleep":fx("page")
		"take":fx("ice" if state.current.tray.back()=="ice" else "pop")
		"more","turn","measure","pulse":
			fx("shake" if old_job=="shake" else ("ice" if old_job=="ice" else "clack"))
		"rinsed","washed","in_bed","packed_away","equipped","started","asked","pin","bench","set_down","less","delivering","cleaned","read","to_screen","to_ticket","resumed","morning","closed","dusk":fx("pop")
		"invalid","stale","ink","dirty","short":pass
		"seated_desk","warehouse","computer","adjusted","check_order","ordered","restocked","substituted","express","to_order","top_up":fx("clack")
		_:fx("lock")

## A restored scene owns fresh voices. Release any streaming decoder even
## if the tree exits in the middle of the last audible effect.
func stop_all() -> void:
	started=false
	running_id=""
	last_work=null
	for player: AudioStreamPlayer in effects+[running,song]:
		if not is_instance_valid(player):continue
		player.stop()
		player.stream=null
	streams.clear()
	if music_bus:
		music_bus.dispose()
		music_bus=null
		media=null
