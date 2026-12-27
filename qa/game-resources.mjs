// Check the network evidence for a portable PCK or a verified Docker
// assembly. Seeing a version in the page source alone is not proof of boot.
import assert from 'node:assert/strict'

export function gamePaths(){
  return performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname)
    .filter(path=>/\.(pck|wasm)$|\/assets\/(core|art)-[a-f0-9]{16}\.bin$/.test(path))
}

export async function packName(page){
  const paths=await page.evaluate(gamePaths)
  if(!paths.length)return undefined
  const evidence=await page.evaluate(()=>{
    const code=Array.from(document.scripts).find(s=>s.textContent.includes('const GODOT_CONFIG = ')).textContent
    const config=JSON.parse(code.match(/const GODOT_CONFIG = (.*);/)[1])
    const parts=code.match(/const MEOW_PARTS = (.*);/)
    return {config,layout:parts&&JSON.parse(parts[1]),
      verified:performance.getEntriesByName('meow-pack-verified').length,
      fallback:performance.getEntriesByName('meow-pack-fallback').length}
  })
  const {layout,config,verified,fallback}=evidence
  const wanted=['/godot/'+config.executable+'.wasm']
  if(layout){
    assert.equal(config.mainPack,'game-'+layout.sha.slice(0,16)+'.pck')
    assert.equal(verified,1,'pack assembly was not verified')
    assert.equal(fallback,0,'unexpected full download')
    for(const [name] of layout.parts)wanted.push('/godot/assets/'+name)
  }else wanted.push('/godot/'+config.mainPack)
  assert.deepEqual(paths.sort(),wanted.sort(),'one complete version per boot')
  return config.mainPack
}
