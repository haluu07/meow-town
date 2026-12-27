extends RefCounted
## The single-threaded Web export can spend several frames' worth of time
## decoding one large room. Use the browser's image decoder, one scene at
## a time, then copy the pixels and upload on separate idle frames.
var decoder: JavaScriptObject
var job: JavaScriptObject
var pending:=""
var pixels:=PackedByteArray()
var size:=Vector2i.ZERO
var started:=0

func _init() -> void:
	if OS.has_feature("web"):
		decoder=JavaScriptBridge.get_interface("window").meowTownRooms

func clear() -> void:
	if job:job.close()
	job=null
	pending=""
	pixels=PackedByteArray()

# A single opaque WebP with no mip chain in Godot's version 1 GST2 file.
# All other encodings and future formats use the normal resource loader.
func _start(id: String) -> bool:
	if not decoder:return false
	var source:="res://art/"+id+".webp"
	var remap:=ConfigFile.new()
	if remap.load(source+".import")!=OK:return false
	var path: String=remap.get_value("remap","path","")
	if not path.begins_with("res://.godot/imported/") or not path.ends_with(".ctex"):return false
	var f:=FileAccess.open(path,FileAccess.READ)
	if not f or f.get_length()<76 or f.get_length()>1500000:return false
	if f.get_buffer(4).get_string_from_ascii()!="GST2" or f.get_32()!=1:return false
	size=Vector2i(f.get_32(),f.get_32())
	if size.x<1 or size.y<1 or size.x>2048 or size.y>2048:return false
	f.seek(36)
	if f.get_32()!=2 or f.get_16()!=size.x or f.get_16()!=size.y or f.get_32()!=0:return false
	if f.get_32()!=Image.FORMAT_RGB8:return false
	var length:=f.get_32()
	if length!=f.get_length()-56:return false
	var bytes:=f.get_buffer(length)
	if bytes.slice(0,4).get_string_from_ascii()!="RIFF" or bytes.slice(8,12).get_string_from_ascii()!="WEBP" or bytes.decode_u32(4)+8!=length:return false
	job=decoder.decode(Marshalls.raw_to_base64(bytes),size.x,size.y)
	pending=id
	started=Time.get_ticks_msec()
	return job!=null

func advance(s: CafeSession,id: String) -> bool:
	if pending!="" and pending!=id:clear()
	var key:="art/"+id
	if not s.textures.has(key):
		if not pixels.is_empty():
			var image:=Image.create_from_data(size.x,size.y,false,Image.FORMAT_RGBA8,pixels)
			var texture:=ImageTexture.create_from_image(image)
			if texture:s.textures[key]=texture
		elif job:
			if not job.done and Time.get_ticks_msec()-started<8000:return false
			# Decoding can finish during a gesture. Defer the canvas readback
			# until the game has returned to an idle frame as well.
			if job.ready and job.read():return false
			if job.data:
				pixels=JavaScriptBridge.js_buffer_to_packed_byte_array(job.data)
				job.close()
				job=null
				if pixels.size()==size.x*size.y*4:return false
		elif _start(id):
			return false
	clear()
	# Exactly one texture enters the cache, even if a scene became visible
	# or a phone turned before the asynchronous decode completed.
	s.icon(id)
	return true
