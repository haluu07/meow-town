import {useState,type ChangeEvent} from 'react'
import {
  Music,Volume2,Smartphone,PersonStanding,Type,ClosedCaption,Check,ChevronRight,Copy,CloudSun,
  LifeBuoy,HardDriveDownload,FolderOpen,RotateCcw,BookOpen,Trash2,RefreshCw,CheckCircle2,Globe2,
} from 'lucide-react'
import { needsAudioFolder } from '../art/audio'
import { BUILD,pairName,staff } from '../core/catalog'
import type {GameState,Outcome} from '../core/types'
import type { Snapshot } from '../core/storage'
import {decode} from '../core/validation'
import {currentPair,readCount} from '../core/select'
import { RuleError } from '../core/errors'
import { Art,Panel,Inform,Coins } from './parts'
import { useCafe,saveJSON } from './game'
import { cloud } from '../account'

export function SettingsPage(){
  const {s,act,t,open,locale}=useCafe()
  const switches=[
    ['music',Music,t('Nhạc nền','Music')],
    ['fx',Volume2,t('Hiệu ứng âm thanh','Sound effects')],
    ['vibration',Smartphone,t('Rung khi giao món','Vibrate on delivery')],
    ['captions',ClosedCaption,t('Phụ đề chuông báo','Bell captions')],
    ['reduce',PersonStanding,t('Giảm chuyển động','Reduce motion')],
    ['large',Type,t('Chữ lớn','Large text')+' 130%'],
  ] as const
  return <Panel title={t('Cài đặt','Settings')} icon="radio" className="settings">
    <div className="lang-switch"><Globe2 aria-hidden/>
      {(['vi','en'] as const).map(id=><button data-testid={'locale-'+id} key={id} className="choice" aria-pressed={locale===id} onClick={()=>act({type:'option',options:{locale:id}})}>{id==='vi'?'Tiếng Việt':'English'}</button>)}
    </div>
    <div className="list">
      {cloud&&<button type="button" data-testid="account" onClick={()=>cloud?.openPanel()}><HardDriveDownload/><span>{t('Tài khoản và đồng bộ','Account & sync')}</span><ChevronRight/></button>}
      {switches.map(([k,I,label])=><button key={k} role="switch" aria-checked={s.opts[k]} data-testid={'opt-'+k} onClick={()=>act({type:'option',options:{[k]:!s.opts[k]}})}>
        <I size={21}/><span>{label}</span><span className="switch"><i>{s.opts[k]&&<Check size={14} strokeWidth={4}/>}</i></span>
      </button>)}
    </div>
    {needsAudioFolder&&<p className="note" data-testid="audio-folder">{t('Để nghe nhạc và tiếng mưa trên trình duyệt này, hãy giải nén cả thư mục audio cạnh tệp Meow Town.html.','For music and rain in this browser, extract the audio folder next to Meow Town.html.')}</p>}
    <div className="list">
      <button onClick={()=>open({id:'weather'})}><CloudSun/><span>{t('Thời tiết','Weather')}</span><ChevronRight/></button>
      <button onClick={()=>open({id:'data'})} data-testid="data"><HardDriveDownload/><span>{t('Bản lưu trên máy','Local saves')}</span><ChevronRight/></button>
      <button onClick={()=>open({id:'support'})} data-testid="support"><LifeBuoy/><span>{t('Trợ giúp & đặt lại','Help & reset')}</span><ChevronRight/></button>
    </div>
  </Panel>
}
function useReset(after:()=>void){
  const {ask,store,t,handleError}=useCafe()
  return ()=>ask({
    title:t('Xóa quán trên máy này?','Reset this café?'),
    desc:t('Tiến độ, mèo, xu, kỷ niệm và bản dự phòng trong trình duyệt sẽ bị xóa. Hãy xuất bản lưu trước nếu muốn giữ lại.','Progress, cats, coins, memories and backup saves in this browser will be removed. Export your save first to keep a copy.'),
    accept:t('Tiếp tục','Continue'),cancel:t('Giữ quán','Keep café'),danger:true,
    yes:()=>ask({
      title:t('Xác nhận lần cuối','One last check'),
      desc:t('Xóa bản lưu cục bộ và chơi lại từ xe cà phê của Mực? Bạn không thể hoàn tác.','Permanently delete the local save and start at Mực’s coffee cart? This cannot be undone.'),
      accept:t('Xóa & chơi lại','Delete & restart'),cancel:t('Hủy','Cancel'),danger:true,
      yes:()=>{try{store.reset();after()}catch(e){handleError(e)}},
    }),
  })
}
export function Support(){
  const {store,t,home,show,s,act,open}=useCafe()
  const reset=useReset(home)
  const code=store.snapshot().support
  const [manual,set]=useState('')
  const report=['Meow Town '+BUILD,code,'schema '+s.schema,store.snapshot().warning?'backup incomplete':'saved'].join(' · ')
  const copy=async()=>{
    try{await navigator.clipboard.writeText(report);show(t('Đã chép mã hỗ trợ','Support code copied'))}
    catch{set(report);show(t('Chọn và chép mã bên dưới.','Select and copy the code below.'))}
  }
  return <Panel title={t('Trợ giúp','Help')} icon="cats">
    <Inform title={code} art="hello">{t('Phiên bản ','Version ')+BUILD}</Inform>
    <button className="btn sand wide" onClick={copy}><Copy/>{t('Chép mã hỗ trợ','Copy support code')}</button>
    {manual&&<textarea aria-label={t('Mã hỗ trợ','Support code')} value={manual} readOnly onFocus={e=>e.currentTarget.select()}/>}
    <details className="fold"><summary>{t('Chơi thế nào?','How to play')}</summary>
      <p>{t('Chạm Mèo để xếp ca. Chạm khách, chọn món rồi bấm Làm. Khi đồng hồ về 0, chạm Giao trên quầy. Chạm máy pha hoặc lò để nâng cấp.','Tap Cats to assign staff. Tap a guest, pick a recipe and start it. Serve at zero. Tap a machine to upgrade it.')}</p>
      <p>{t('Hai mèo trực suốt một đơn sẽ thân thêm một điểm. Xem Nhật ký để biết cặp nào có chuyện. Khay đôi cho hai mèo làm cùng lúc để sưu tầm tem.','Keep two cats together for a whole order to earn a heart. Check the diary for story pairs. Make duet trays together to collect stamps.')}</p>
      <p>{t('Mọi thao tác kéo đều có thể làm bằng chạm. Dùng Tab, Enter và Esc nếu chơi bằng bàn phím.','Every drag has a tap alternative. You can use Tab, Enter and Esc on a keyboard.')}</p>
    </details>
    <p className="note">{cloud?t('Bản nhẹ có tiến độ riêng. Đăng nhập trong Cài đặt để chơi tiếp trên thiết bị khác.','The light edition has a separate save. Sign in under Settings to continue on another device.'):t('Chơi cục bộ. Không có quảng cáo, thanh toán hay đồng bộ đám mây. Hãy sao lưu trước khi xóa dữ liệu trình duyệt.','Local game. No ads, purchases or cloud sync. Export a copy before clearing browser data.')}</p>
    <div className="list">
      <button role="switch" aria-checked={s.opts.insights} onClick={()=>act({type:'option',options:{insights:!s.opts.insights}})}>
        <BookOpen/><span>{t('Nhật ký kỹ thuật cục bộ','Local diagnostics')}</span><span className="switch"><i/></span>
      </button>
      {s.opts.insights&&<button onClick={()=>saveJSON(s.events,'events')}><HardDriveDownload/><span>{t('Xuất nhật ký','Export log')} · {s.events.length}</span><ChevronRight/></button>}
    </div>
    <p className="note">{t('Nhật ký chỉ lưu trên máy. Khi tắt, các sự kiện đã ghi sẽ bị xóa.','Events stay on this device. Turning diagnostics off clears the recorded events.')}</p>
    <button className="btn sand wide" onClick={()=>open({id:'data'})}>{t('Sao lưu tiến độ','Back up game')}</button>
    <button className="link-btn danger" data-testid="reset" onClick={reset}><Trash2 size={18}/>{t('Xóa quán trên máy','Reset local café')}</button>
  </Panel>
}
function SaveCard({s,heading}:{s:GameState,heading:string}){
  const {t,locale}=useCafe()
  const key=currentPair(s)
  return <div className="save-info">
    <strong>{heading}</strong>
    <small>{new Date(s.lastWall).toLocaleString(locale==='vi'?'vi-VN':'en-GB',{dateStyle:'medium',timeStyle:'short'})}</small>
    <div><Coins amount={s.coins}/> · {s.served+t(' món',' orders')} · {readCount(s)}/9 {t('trang','pages')}</div>
    <div>{key?pairName(key):s.staff.map(c=>staff[c].name).join(', ')||'Meow Town'}</div>
  </div>
}
export function SaveManager(){
  const {s,t,store,handleError,ask,home,show}=useCafe()
  const [chosen,choose]=useState<GameState|null>(null)
  const pick=async(e:ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0]
    if(!file)return
    e.target.value=''
    try{
      if(file.size>4_000_000)throw new RuleError('invalidSave')
      choose(decode(await file.text()))
    }catch(e){choose(null);handleError(e)}
  }
  const useChosen=()=>{
    if(!chosen)return
    ask({title:t('Chuyển sang bản đã chọn?','Switch to the selected save?'),
      desc:t('Giữ bản đang chơi làm dự phòng. Xu và vật phẩm của hai quán sẽ được tách riêng.','Your current café becomes the backup. Both wallets and inventories stay separate.'),
      accept:t('Dùng bản này','Use this save'),yes:()=>{
        try{store.importSave(chosen);home();show(t('Đã nạp quán','Café restored'),'cats')}catch(e){handleError(e)}
      }})
  }
  const backup=store.archived()
  return <Panel title={t('Bản lưu','Local saves')} icon="diary">
    <SaveCard s={s} heading={t('Đang chơi','Current café')}/>
    <button className="btn wide" data-testid="export" onClick={()=>saveJSON({...s,events:[]},'save-'+s.rev)}><HardDriveDownload/>{t('Xuất bản lưu','Export save')}</button>
    <label className="btn sand file-select"><FolderOpen/>{t('Chọn tệp đã lưu','Choose save file')}<input data-testid="load" type="file" accept=".json,application/json" onChange={pick}/></label>
    {backup&&<button className="link-btn" onClick={()=>choose(backup)}><RotateCcw/>{t('Xem bản trước lần nạp','View previous café')}</button>}
    {chosen&&<>
      <SaveCard s={chosen} heading={t('Bản muốn nạp','Selected café')}/>
      <button className="btn wide" onClick={useChosen}>{t('Chọn bản này','Choose this save')}</button>
      <button className="link-btn" onClick={()=>choose(null)}>{t('Giữ bản đang chơi','Keep current café')}</button>
    </>}
    <p className="note">{t('Bản lưu nằm trong trình duyệt này. Chỉ nạp tệp Meow Town do bạn xuất.','Saves live in this browser. Only import Meow Town files you exported.')}</p>
  </Panel>
}
export function Recovery({snap,onRecovered,success}:{snap:Snapshot,onRecovered:()=>void,success:(o:Outcome)=>void}){
  const {store,t,handleError}=useCafe()
  const reset=useReset(onRecovered)
  const repair=snap.status==='repair',changed=snap.status==='changed'
  const retry=()=>{
    try{
      const result=repair?store.restore():store.retry()
      if(store.snapshot().status==='playing'){onRecovered();success(result)}
    }catch(e){handleError(e)}
  }
  const title=repair?t('Kiểm tra bản lưu','Check your save'):changed?t('Quán đang mở ở nơi khác','Another window is open'):t('Chưa lưu được','Couldn’t save')
  const desc=repair?
    snap.newer?t('Bản này cần phiên bản Meow Town mới hơn. Hãy giữ bản gốc.','This save needs a newer Meow Town. Keep the original.'):
    snap.canRepair?t('Bản hiện tại không đọc được. Có một bản dự phòng hợp lệ trên máy.','Your save couldn’t be read. A working backup is available.'):
      t('Cả hai bản đều không đọc được. Dữ liệu gốc được giữ trên máy. Hãy tải bản thô về trước khi đặt lại.','Neither copy could be read. Your data is still here. Download it before resetting.'):
    changed?t('Tiến độ vừa thay đổi. Đóng cửa sổ kia rồi tải lại bản mới để tránh ghi đè.','Your progress changed. Close the other window and read the latest save.'):
      t('Hãy kiểm tra quyền lưu và dung lượng trống của trình duyệt. Game tạm dừng giao dịch đến khi ghi lại được.','Check browser storage permissions and free space. Transactions are paused until you can save.')
  return <Panel title={title} locked className="recovery" icon="diary">
    <Inform art="cats" title={snap.support}>{desc}</Inform>
    {(!repair||snap.canRepair&&!snap.newer)&&<button className="btn wide" onClick={retry} data-testid="retry">
      {repair?<CheckCircle2/>:<RefreshCw/>}{repair?t('Khôi phục bản dự phòng','Restore backup'):changed?t('Đọc bản mới','Load latest'):t('Thử lưu lại','Retry save')}
    </button>}
    <button className="btn sand wide" onClick={()=>saveJSON(JSON.parse(store.rawCopies()),'recovery')}><HardDriveDownload/>{t('Tải bản thô','Download raw copies')}</button>
    {repair&&!snap.newer&&<button className="link-btn danger" onClick={reset}>{t('Bắt đầu lại','Start over')}</button>}
  </Panel>
}
