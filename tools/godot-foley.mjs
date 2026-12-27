// Original café effects. Regenerate with node tools/godot-foley.mjs.
// Keep the original uncut takes in art/audio outside the web package.
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'

const source='art/audio/cafe-counter.wav'
const output='godot/music'
mkdirSync(output,{recursive:true})
const run=(args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args])
const encoded=(id)=>['-ar','32000','-ac','1','-c:a','libmp3lame','-b:a','80k',output+'/'+id+'.mp3']
const fade=(seconds)=>'afade=t=in:d=0.013,afade=t=out:st='+(seconds-.076).toFixed(3)+':d=0.076'
for (const [id,start,seconds,db] of [
  ['stream',.055,2.75,-3],['pump',3.755,3.09,2],['steam',7.996,1.84,2],
  ['mill',11.198,.525,4],['clink',19.622,.61,3],['scoop',18.813,.37,0],
]) {
  run(['-ss',String(start),'-t',String(seconds),'-i',source,'-af','highpass=f=60,volume='+db+'dB,'+fade(seconds),...encoded(id)])
}
// The blender uses a faster cut of the motor and a brief crunch as ice hits the blades.
run(['-i',source,'-filter_complex',[
  '[0:a]atrim=start=4.04:end=6.65,asetpts=PTS-STARTPTS,asetrate=75100,aresample=32000,highpass=f=95,volume=8dB,'+fade(1.66)+'[motor]',
  '[0:a]atrim=start=14.712:end=15.40,asetpts=PTS-STARTPTS,asetrate=65700,aresample=32000,highpass=f=245,volume=-2dB,'+fade(.50)+'[ice]',
  '[motor][ice]amix=inputs=2:duration=first:normalize=0[fx]'
].join(';'),'-map','[fx]',...encoded('blend')])
console.log('Encoded seven short counter effects')
