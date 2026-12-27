import { createRoot } from 'react-dom/client'
import { App } from './App'
import { CafeStore,localDisk } from './core/storage'
import { AudioPlayer } from './art/audio'
import { loadScene } from './art/sprites'
import { cloud } from './account'
import './fonts.css'
import './base.css'
import './ui/town.css'
import './ui/panels.css'
import './ui/diary.css'
import './ui/studio.css'

const container=document.getElementById('root')!
const root=createRoot(container)
const systemPrefersLess=matchMedia('(prefers-reduced-motion: reduce)').matches
let store:CafeStore,sound:AudioPlayer
const boot=async()=>{
  if(!store){
    if(cloud)await cloud.ready
    store=new CafeStore(cloud?.disk??localDisk,navigator.language,undefined,systemPrefersLess)
    cloud?.validated(0,store.snapshot().status!=='playing')
    sound=new AudioPlayer(store.state().opts)
  }
  try{
    await loadScene()
    root.render(<App store={store} sound={sound}/>)
  }catch{
    const vn=store.state().opts.locale==='vi'
    root.render(<div className="loading" role="alert">
      <strong>{vn?'Chưa tải được tranh trong quán.':'The café artwork could not load.'}</strong>
      <button className="btn" onClick={boot}>{vn?'Thử lại':'Try again'}</button>
    </div>)
  }
}
void boot()
if(import.meta.env.PROD&&!window.__MEOW_FILES__&&'serviceWorker' in navigator&&location.protocol!=='file:'){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))
}

import './ui/neighborhood.css'
import './ui/mail.css'
import './ui/booth.css'
import './ui/rush.css'
import './ui/barista.css'

import './ui/crew.css'
import './ui/shiftPlanner.css'

import './ui/rehearsal.css'

import './ui/shiftReview.css'
import './ui/tablePlanner.css'
import './ui/toolTrade.css'
import './ui/alley/alley.css'
import './ui/alley/walk.css'
import './ui/alley/craft.css'
import './ui/alley/window.css'
import './ui/alley/orders.css'
