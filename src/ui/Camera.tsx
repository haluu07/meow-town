import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Camera as Shutter,Check,Download,RectangleHorizontal,RectangleVertical,RotateCcw,Share2,Square,ZoomIn,ZoomOut} from 'lucide-react'
import {canPhoto,frames} from '../core/select'
import {frameNames} from '../core/story'
import {type Frame} from '../core/types'
import {crops,printPhoto,png,type Crop} from '../art/photo'
import {useCafe,download} from './game'
import {Panel,Art,Inform} from './parts'

interface Shot {
  file:File
  url:string
  shareable:boolean
}
export function Camera(){
  const {s,t,say,show,act,open}=useCafe()
  const ref=useRef<HTMLCanvasElement>(null)
  const [crop,setCrop]=useState<Crop>('wide')
  const [close,zoom]=useState(false)
  const [working,setWorking]=useState(false)
  const [shot,keep]=useState<Shot|null>(null)
  const [msg,notice]=useState('')
  const live=useRef(false)
  const ready=canPhoto(s)
  const title=t('Máy ảnh','Camera')
  const names:Record<Frame,string>={
    none:t('Ảnh gốc','Original'),polaroid:t('Lấy liền','Instant'),
    rain:t('Đón mưa','Rain'),duet:t('Khay đôi','Duet'),post:t('Thư tay','Airmail'),
    'bo-muc':say(frameNames['bo-muc']),'bo-sua':say(frameNames['bo-sua']),'cam-muc':say(frameNames['cam-muc']),
  }
  const icons={wide:RectangleHorizontal,square:Square,tall:RectangleVertical}
  const labels={wide:t('Ngang','Wide'),square:t('Vuông','Square'),tall:t('Dọc','Tall')}
  const [width,height]=crops[crop]
  const frame=s.frame
  useLayoutEffect(()=>{
    if(!ready||shot)return
    const canvas=ref.current
    if(!canvas)return
    const c=canvas.getContext('2d')
    if(!c)return
    printPhoto(c,s,crop,frame,close)
  },[s,ready,crop,frame,shot,close])
  useEffect(()=>{
    live.current=true
    return ()=>{live.current=false}
  },[])
  useEffect(()=>()=>{if(shot)URL.revokeObjectURL(shot.url)},[shot])
  if(!ready)return <Panel title={title} icon="camera">
    <Inform title={t('Ống kính đang nghỉ','Camera on standby')} art="camera">{t('Đặt món trang trí đầu tiên hoặc mở một trang nhật ký để chụp quán.','Buy your first decoration or unlock a diary page to take photos.')}</Inform>
    <button className="btn" onClick={()=>open({id:'decor'})}><Art id="brush"/>{t('Trang trí','Decorate')}</button>
    <button className="btn sand" onClick={()=>open({id:'book'})}><Art id="diary"/>{t('Nhật ký','Diary')}</button>
  </Panel>
  const snap=async()=>{
    if(working||!ref.current)return
    setWorking(true)
    notice('')
    try{
      const data=await png(ref.current)
      if(!live.current)return
      const file=new File([data],'Meow-Town-'+crop+'-'+String(s.photos+1).padStart(3,'0')+'.png',{type:'image/png'})
      const shareable=canShareFile(file)
      if(!act({type:'photo'},'page'))return
      keep({file,shareable,url:URL.createObjectURL(file)})
    }catch{
      if(live.current)show(t('Chưa tạo được ảnh. Thử chụp lại nhé.','Couldn’t make this picture. Please retry.'),'camera',undefined,'error')
    }finally{if(live.current)setWorking(false)}
  }
  const retry=t('Ảnh vẫn ở đây. Nhấn giữ ảnh hoặc thử lại.','Your picture is still here. Long-press it or retry.')
  const save=()=>{
    if(!shot)return
    try{
      download(shot.url,shot.file.name)
      notice(t('Kiểm tra mục Tải xuống. Nếu máy chặn tải, hãy nhấn giữ ảnh để lưu.','Check Downloads. If blocked, long-press your picture to save it.'))
    }catch{notice(retry)}
  }
  const share=async()=>{
    if(!shot)return
    try{
      await navigator.share({files:[shot.file],title:'Meow Town'})
    }catch{notice(retry)}
  }
  return <Panel title={shot?t('Ảnh vừa chụp','Your photo'):title} icon="camera" className="camera-panel" footer={
    shot?<div className="photo-cta">
      <button className="icon-btn" onClick={()=>{keep(null);notice('')}} aria-label={t('Chụp lại','Retake')} data-testid="retake"><RotateCcw/></button>
      <button className="btn" onClick={save} data-testid="download"><Download size={22}/>{t('Tải ảnh PNG','Save PNG')}</button>
      {shot.shareable&&<button className="icon-btn" aria-label={t('Chia sẻ','Share')} onClick={share}><Share2/></button>}
    </div>:<button className="btn wide honey" onClick={snap} disabled={working} data-testid="shoot"><Shutter/>{working?t('Đang in…','Developing…'):t('Chụp ảnh','Take photo')}</button>
  }>
    <div className={'viewfinder '+(shot?'developed':'')}>
      {shot?<img src={shot.url} alt={t('Ảnh Meow Town vừa chụp','New Meow Town picture')} data-testid="shot"/>:
        <canvas ref={ref} data-testid="finder" role="img" aria-label={t('Xem trước ảnh','Picture preview')} width={width} height={height}/>}
    </div>
    <div className="between photo-caption">
      <b>{names[frame]}</b><small>{width} × {height} PNG</small>
      {!shot&&<button className="link-btn" data-testid="zoom" aria-pressed={close} disabled={working} onClick={()=>zoom(!close)}>{close?<ZoomOut size={20}/>:<ZoomIn size={20}/>}{close?t('Toàn cảnh','Full'):t('Cận','Close')}</button>}
    </div>
    {shot?<p className="note" role="status">{msg||t('Ảnh được tạo trên máy. Tải về để giữ sau khi đóng máy ảnh.','Created on this device. Save the photo to keep it after closing the camera.')}</p>:<>
      <div className="toggle-group">
        {(['wide','square','tall'] as const).map(k=>{
          const Icon=icons[k]
          return <button className="choice" key={k} data-testid={'crop-'+k} aria-pressed={k===crop} disabled={working} onClick={()=>setCrop(k)}><Icon size={19}/>{labels[k]}</button>
        })}
      </div>
      <h4>{t('Khung của bạn','Your frames')}</h4>
      <div className="frame-row">{frames(s).map(k=>
        <button className={'choice border-'+k} data-testid={'frame-'+k} key={k} disabled={working} aria-pressed={k===frame} onClick={()=>act({type:'frame',frame:k})}>
          {k===frame&&<Check size={16}/>}{names[k]}
        </button>)}</div>
      {frames(s).length<8&&<p className="note">{t('Mở thêm khung khi đọc trang 2, giao 5 món ngày mưa, làm Khay đôi khớp nhịp hoặc sưu tầm 6 bưu thiếp.','Earn frames from second chapters, five rainy-day orders, a synced duet tray or six postcards.')}</p>}
    </>}
  </Panel>
}
function canShareFile(file:File){
  try{return !!navigator.share&&!!navigator.canShare?.({files:[file]})}
  catch{return false}
}
