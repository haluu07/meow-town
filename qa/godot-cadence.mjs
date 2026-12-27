// Simulate physical display timestamps on the actual Web shell, including
// fractional refresh, an interrupted frame, a tab switch and 30/60 toggles.
// Live submission times are measured separately by godot-smooth.mjs --cap.
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const html=await readFile(process.argv[2]||'godot/web/cafe.html','utf8')
const source=html.slice(html.indexOf('function installFrameGate('),html.indexOf('const engine=new Engine('))
assert.ok(source.startsWith('function installFrameGate('),'Web frame limiter missing')
const clock={currentTime:0}
const window={}
const install=runInNewContext('('+source.trim()+')',{window,document:{timeline:clock},performance:{now:()=>clock.currentTime}})
const init=original=>{
  const engine={config:{getModuleConfig(){assert.strictEqual(this,engine.config);return original}}}
  install(engine)
  assert.strictEqual(engine.config.getModuleConfig(),original)
}
install({})
const reserved={preMainLoop:()=>false}
init(reserved)
assert.equal(reserved.preMainLoop(),false)
init(Object.freeze({}))
assert.equal(window.meowTownFrames,undefined,'unsupported engine must use native cap')
const cfg={}
init(cfg)
const step=t=>{clock.currentTime=t;return cfg.preMainLoop()}
assert.ok(step(0)&&step(1),'startup bypass')
let cases=0
for(const cap of [60,30,60]){
  for(const hz of [24,30,50,59.94,60,72,75,90,100,120,144,165,180,240]){
    for(const rounded of [false,true]){
      window.meowTownFrames.pace(cap)
      let last=-Infinity,frames=0
      for(let i=0;i<hz*20;i++){
        const stamp=i*1000/hz
        const now=rounded?Math.round(stamp):stamp
        if(!step(now))continue
        assert.ok(now-last>=460/cap-.001,'ticks bunched at '+hz+'Hz')
        assert.ok(!step(now),'two ticks at one timestamp')
        last=now;frames++
      }
      const limit=Math.min(hz,cap)
      assert.ok(Math.abs(frames/20-limit)<.12,hz+'Hz cap '+cap+' -> '+frames/20)
      assert.ok(step(79000),'resume immediately')
      assert.ok(!step(79000+100/cap),'no burst on resume')
      assert.ok(step(2),'timeline restarted')
      cases++
    }
  }
}
console.log('WEB_CADENCE_OK',cases,'rate / clock combinations')
