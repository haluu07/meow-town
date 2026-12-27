class_name CafeArchive
extends RefCounted
## Two independent slots. Commit to the older one, keeping the last
## bootable save intact on a failed write, full disk or interrupted tab.
const LIMIT := 1250000
var state: CafeSession
var folder: String
var slot := -1
var version := 0
var blocked := false
var bad := 0
var changed := false
var busy := false
var last := ""
var previous: Array[String] = ["",""]
var last_screen:=-1
var last_language:=-1

func _init(s: CafeSession, path: String="") -> void:
	state = s
	folder = path
	if path=="":
		folder="user://"
		if OS.has_feature("web"):
			# Static exports run without the Docker account bridge. Asking Godot
			# for a missing interface reports an engine error on every load.
			if JavaScriptBridge.eval("!!window.meowCloud",true):
				state.account=JavaScriptBridge.get_interface("meowCloud")
			JavaScriptBridge.eval("""window.meowTownSaves=(function(){
				try {
					const prefix="meowtown.godot.v3.";
					const storage=window.meowCloud?.disk||window.localStorage;
					// Keep the two exact strings on the browser side. A save sends
					// only the new snapshot over the WebAssembly bridge.
					const seen=[];
					const read=i=>storage.getItem(prefix+i)||"";
					return {
						read(i){
							try{
								const v=read(i);
								if(seen[i]===undefined)seen[i]=v;
								return v
							}catch(e){return "!"}
						},
						commit(i,v){
							try{
								if(read(0)!==seen[0]||read(1)!==seen[1])return -1;
								storage.setItem(prefix+i,v);
								if(read(i)!==v)return 0;
								seen[i]=v;
								return 1
							}catch(e){return 0}
						}
					}
				} catch(e) {return {read(){return "!"},commit(){return 0}}}
			})(); void 0""",true)
			# A blocked browser reports unreadable slots, never empty saves.
			state.host=JavaScriptBridge.get_interface("meowTownSaves")
		if OS.get_name()=="Windows" and not OS.has_feature("editor"):
			var local := OS.get_executable_path().get_base_dir().path_join("save")
			if DirAccess.make_dir_recursive_absolute(local)==OK:
				folder=local

func file(index: int) -> String:
	return folder.path_join("shift-"+str(index)+".json")

func _read(index: int) -> String:
	if state.host:
		return str(state.host.read(index))
	if not FileAccess.file_exists(file(index)):
		return ""
	var f := FileAccess.open(file(index),FileAccess.READ)
	if f==null or f.get_length()>LIMIT:
		return "!"
	return f.get_as_text()

func _save(index: int, raw: String) -> bool:
	if state.host:
		var result:=int(state.host.commit(index,raw))
		if result<0:blocked=true
		return result==1
	var f := FileAccess.open(file(index),FileAccess.WRITE)
	if not f: return false
	f.store_string(raw)
	f.flush()
	var ok := f.get_error()==OK
	f.close()
	return ok and _read(index)==raw

func load_best() -> bool:
	var prefs := {}
	for i in range(2):
		var raw := _read(i)
		if not state.host:previous[i]=raw
		if raw.is_empty():continue
		bad+=1
		if raw.length()>LIMIT:continue
		var parser := JSON.new()
		if parser.parse(raw)!=OK or not parser.data is Dictionary:continue
		var record: Dictionary=parser.data
		if RecipeStep.whole(record.get("format")) and record.format>1:
			blocked=true
		if record.get("format")!=1 or not RecipeStep.whole(record.get("revision")) or record.revision<1:continue
		if not record.get("shift") is Dictionary or not record.get("prefs") is Dictionary:continue
		var candidate:=CafeShift.new(state.menu)
		if not candidate.restore(record.shift): continue
		bad-=1
		if record.revision<=version:continue
		version=int(record.revision)
		slot=i
		state.shift=candidate
		prefs=record.prefs
	if slot!=-1:
		state.apply_prefs(prefs)
		state.recovered=bad>0
	elif bad>0:
		blocked=true
	state.saved=not blocked
	if state.account:state.account.validated(slot,blocked)
	return slot!=-1

func update_screen() -> void:
	if not state.account:return
	var mode:=1 if not state.entered and state.book=="" else (2 if state.book=="pause" else 0)
	if last_screen==mode and last_language==state.menu.language:return
	last_screen=mode
	last_language=state.menu.language
	state.account.screen(mode,last_language)

func save() -> bool:
	if blocked or busy:return false
	# Detect a newer tab before committing. Never silently rewind another tab.
	var next := (slot+1)%2
	if not state.host and (_read(next)!=previous[next] or (slot!=-1 and _read(slot)!=previous[slot])):
		blocked=true
		state.saved=false
		return false
	var packed := JSON.stringify({"format":1,"revision":version+1,"shift":state.shift.pack(),"prefs":state.prefs()})
	if packed.length()>LIMIT:
		state.saved=false
		return false
	busy=true
	var ok := _save(next,packed)
	busy=false
	# _save has already verified the exact bytes of a successful write.
	if not state.host:previous[next]=packed if ok else _read(next)
	state.saved=ok
	if ok:
		changed=false
		version+=1
		slot=next
	return ok
