import {readFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'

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
    const page=html.replace('</head>',`<link rel="stylesheet" href="${url}.css">\n</head>`)
      .replace('<body>',`<body>\n${host}<script src="${url}.js" data-game="${game}"></script>`)
    assert.ok(page.includes('id="root"')&&page.includes('src="./assets/index-')&&page.includes('data-game='))
    additions.set(file,page)
  }
  const worker=await entry('sw.js')
  assert.ok(worker.includes('self.MEOW_VPS'))
  const list=JSON.parse(worker.match(/^const FILES=(.*)$/m)[1]).map(p=>p==='index.html'?'choi':p)
  list.push(asset+'.js',asset+'.css')
  assert.ok(!list.includes('index.html')&&list.includes('choi'))
  const release=createHash('sha256').update(worker).update(version).digest('hex').slice(0,16)
  additions.set('sw.js','self.MEOW_VPS=true\n'+worker
    .replace(/^const FILES=.*$/m,()=> 'const FILES='+JSON.stringify(list))
    .replace(/^const VERSION=.*$/m,()=> 'const VERSION=PREFIX+"'+release+'"')
    .replace(/^const ENTRY=.*$/m,()=> 'const ENTRY='+JSON.stringify(additions.get('index.html'))))
  return new Map([...additions].map(([name,raw])=>[name,Buffer.from(raw)]))
}
