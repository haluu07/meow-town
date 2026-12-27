import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('public/audio',{recursive:true})
function encode(src,out,start,length,filter,stereo=false){
  execFileSync('ffmpeg',['-v','error','-y','-ss',String(start),'-i','art/audio/'+src+'.wav','-t',String(length),
    '-af',filter,'-ar',stereo?'44100':'32000','-ac',stereo?'2':'1','-c:a','libmp3lame','-b:a',stereo?'128k':'80k','public/audio/'+out+'.mp3'])
}
encode('alley','alley',0,72,'afade=t=in:d=0.24,afade=t=out:st=71.1:d=0.89',true)
for(const [name,start,duration,gain] of [
  ['meow',0,0.84,0],['pour',4.15,1.12,4],['bell',7.965,1.31,-4],['page',12.08,1.35,12],['pop',16.20,0.36,-2],
]){
  encode('foley',name,start,duration,'volume='+gain+'dB,afade=t=out:st='+(duration-.15)+':d=0.15')
}

// Short tactile cues for individual actions at the counter.
for(const [name,src,start,duration,gain] of [
  ['lock','barista',0.33,0.83,-3],['clack','barista',12.82,0.55,-4],
  ['ice','barista',6.83,0.65,-1],['shake','shake',0.18,0.49,-2],
]){
  encode(src,name,start,duration,'volume='+gain+'dB,afade=t=in:d=0.01,afade=t=out:st='+(duration-.085)+':d=0.085')
}

// Blend the last two seconds of the shower into the first two seconds.
// Loop at the interior cut so the next sample is contiguous.
execFileSync('ffmpeg',['-v','error','-y','-i','art/audio/rain.wav','-filter_complex',
  '[0:a]highpass=f=70,volume=14dB,asplit=2[a][b];[a]atrim=start=2,asetpts=PTS-STARTPTS[m];'+
  '[b]atrim=end=2,asetpts=PTS-STARTPTS[n];[m][n]acrossfade=d=2:c1=qsin:c2=qsin',
  '-ar','44100','-ac','2','-c:a','libmp3lame','-b:a','112k','public/audio/rain.mp3'])
