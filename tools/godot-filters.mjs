// Use the same high-quality WebP setting as the café scene for large
// backgrounds. Keep fine tool strokes lossless with mipmaps.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
for (const dir of ['godot/art','godot/kit']) {
  let changed=0
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.webp.import')) continue
    const file=dir+'/'+name
    const source=await readFile(file,'utf8')
    const {width,height,hasAlpha}=await sharp(file.slice(0,-7)).metadata()
    let result=source
    if (Math.max(width,height)<=680) {
      result=source.replace('mipmaps/generate=false','mipmaps/generate=true')
      if(dir==='godot/art' && width*height>35000 && source.includes('compress/mode=0')) {
        result=result.replace('compress/mode=0','compress/mode=1')
          .replace(/compress\/lossy_quality=[0-9.]+/,'compress/lossy_quality=0.94')
      }
    } else if (!hasAlpha && width*height>=500000) {
      result=source.replace('compress/mode=0','compress/mode=1')
        .replace(/compress\/lossy_quality=[0-9.]+/,'compress/lossy_quality=0.9')
    }
    if (result===source)continue
    await writeFile(file,result)
    changed++
  }
  console.log(dir,changed,'updated')
}
