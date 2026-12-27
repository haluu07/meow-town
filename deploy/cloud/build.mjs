import {readFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {splitPack} from './parts.mjs'
import {packLoader} from './pack-loader.mjs'

// Compose the public static export with the same-origin VPS account client.
// The QA harness uses this transformation as well, never any API credentials.
export async function withAccounts(dir,write=true){
  const from=name=>readFile(new URL(name,import.meta.url),'utf8')
  const entry=name=>readFile(join(dir,name),'utf8')
  const script=await from('sync.js')+'\n'+await from('panel.js')
  const css=await from('account.css')
  const version=createHash('sha256').update(script).update(css).digest('hex').slice(0,16)
  const asset='godot/assets/index-account-'+version
  const additions=new Map([[asset+'.js',script],[asset+'.css',css]])
  if(write)await mkdir(join(dir,'godot/assets'),{recursive:true})
  for(const [game,file] of [['main','godot/index.html'],['light','index.html']]){
    const html=await entry(file)
    const main=game==='main'
    if(main)assert.ok(html.includes('window.meowCloud?.ready')&&html.includes('<base href="/godot/">'))
    const url='./'+(main?asset.slice(6):asset)
    // The old offline worker accepts a new online document only when it
    // recognizes an application root and a relative index script. Both entry
    // pages support that contract, including the very first upgrade visit.
    const host=main?'<div id="root"><div id="mt-entry"></div></div>':'<div id="mt-entry"></div>'
    const door=`<div id="mt-door"><div class="mt-scene"></div><div class="mt-wait" role="status">Đang mở sổ quán…</div></div>`
    // Defer the entire boot (including the slow-network watchdog) until the
    // server confirms the session. A missing script must never boot a guest.
    let guarded=html
    if(main){
      const start=html.indexOf('const GODOT_CONFIG = ')
      const end=html.indexOf('</script>',start)
      assert.ok(start>0&&end>start&&html.slice(start,end).includes('engine.startGame('))
      guarded=html.slice(0,start)+'window.meowCloud?.ready.then(()=>{\n'+html.slice(start,end)+'\n})\n'+html.slice(end)
      const config=JSON.parse(html.match(/const GODOT_CONFIG = (.*);/)[1])
      assert.match(config.mainPack,/^game-[a-f0-9]{16}\.pck$/)
      const pack=await readFile(join(dir,'godot',config.mainPack))
      const {assets,layout}=splitPack(pack,config)
      for(const [name,data] of assets)additions.set('godot/assets/'+name,data)
      const make='const engine=new Engine(GODOT_CONFIG)'
      const boot='engine.startGame({onProgress:update})'
      assert.ok(guarded.includes(make)&&guarded.includes(boot))
      guarded=guarded.replace(boot,'delivery.play(engine)').replace(make,()=>
        `const MEOW_PARTS = ${JSON.stringify(layout)};
    const delivery=(${packLoader.toString()})(GODOT_CONFIG,MEOW_PARTS,update,()=>{
      clearTimeout(slow)
      progress=0
      el('hint').textContent='Một phần hình ảnh tải chưa đủ. Mochi đang tải lại gói trò chơi.'
    })
    const engine=new Engine({...GODOT_CONFIG,onProgress:delivery.progress})`)
      // Keep the old URL working for bookmarked cafés. A network error must
      // never redirect a player to a different save or offer an edition choice.
      guarded=guarded.replace(/\s*<a href="\.\.\/choi">[^<]*<\/a>/,'')
        .replace(' Bản nhẹ lưu tiến độ riêng.','')
        .replace(' hoặc chơi bản nhẹ với tiến độ riêng','')
        .replace(' hoặc mở bản nhẹ với tiến độ riêng','')
      assert.doesNotMatch(guarded,/bản nhẹ|href="[^"]*\/choi/i)
    }else{
      const module=html.match(/<script type="module" crossorigin src="(\.\/assets\/index-[\w-]+\.js)"><\/script>/)
      assert.ok(module)
      guarded=html.replace(module[0],`<script type="module" data-src="${module[1]}">window.meowCloud?.ready.then(()=>import("${module[1]}"))</script>`)
    }
    const page=guarded.replace('</head>',`<link rel="stylesheet" href="${url}.css">\n</head>`)
      .replace('<body>',`<body>\n${host}${door}<script src="${url}.js" data-game="${game}"></script>
      <script>if(!window.meowCloud){document.querySelector('.mt-wait').innerHTML='Chưa tải được sổ quán. <button type="button">Thử lại</button>';document.querySelector('.mt-wait button').onclick=()=>location.reload()}</script>`)
    assert.ok(page.includes('id="root"')&&page.includes('src="./assets/index-')&&page.includes('data-game='))
    additions.set(file,page)
  }
  const worker=await entry('sw.js')
  assert.ok(worker.includes('self.MEOW_VPS'))
  const list=JSON.parse(worker.match(/^const FILES=(.*)$/m)[1]).map(p=>p==='index.html'?'choi':p)
  list.push(asset+'.js',asset+'.css')
  assert.ok(!list.includes('index.html')&&list.includes('choi'))
  const release=createHash('sha256').update(worker).update(version).update(additions.get('index.html')).digest('hex').slice(0,16)
  additions.set('sw.js','self.MEOW_VPS=true\n'+worker
    .replace(/^const FILES=.*$/m,()=> 'const FILES='+JSON.stringify(list))
    .replace(/^const VERSION=.*$/m,()=> 'const VERSION=PREFIX+"'+release+'"')
    .replace(/^const ENTRY=.*$/m,()=> 'const ENTRY='+JSON.stringify(additions.get('index.html'))))
  return new Map([...additions].map(([name,raw])=>[name,Buffer.from(raw)]))
}
