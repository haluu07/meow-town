import {useState} from 'react'
import {
  Award,BookOpen,Check,ChevronDown,ChevronLeft,ChevronRight,Gift,Heart,Image as Photo,
  Images,LockKeyhole,PanelsTopLeft,Shirt,Stamp,Camera,
} from 'lucide-react'
import {
  allPairs, pairName,pairs,pairCats,pagesAt,staff,patchColors,patchNames,stamps,stampNames,
  isStoryPair,memories, type StoryPair,type Patch,
} from '../core/catalog'
import {currentPair,readCount,unread,badgeEarned} from '../core/select'
import {stories,pairTitles,frameNames,rewardNames} from '../core/story'
import {Art,Panel,CatPic,StampIcon,Meter,Inform} from './parts'
import {useCafe} from './game'

const rewardIcons=[Photo,PanelsTopLeft,Shirt]

function PatchSwatches({value,choose}:{value:Patch,choose:(color:Patch)=>void}){
  const {say,t}=useCafe()
  return <div className="thread">
    <strong>{t('Màu cá trên tạp dề','Fish patch color')}</strong>
    <div className="toggle-group">
      {(Object.keys(patchColors) as Patch[]).map(color=>
        <button className="choice" key={color} aria-pressed={value===color} data-testid={'thread-'+color} onClick={()=>choose(color)}>
          <span style={{background:patchColors[color]}}>{value===color&&<Check size={16}/>}</span>
          {say(patchNames[color])}
        </button>
      )}
    </div>
  </div>
}

function Collection(){
  const {s,t,say,open}=useCafe()
  const working=currentPair(s)
  return <>
    <div className="between">
      <b>{t('Khay đôi đã khớp nhịp','Trays in sync')} · {s.duoCount}</b>
      <button className="link-btn" data-testid="duet-from-book" onClick={()=>open({id:'duet'})}>{t('Làm khay','Make one')}<ChevronRight size={16}/></button>
    </div>
    <p className="note">{t('Mỗi đôi bạn có ba mẫu tem. Chọn mẫu trước khi làm khay, rồi canh để hai món xong cách nhau tối đa 1,5 giây. Chạm tem đã đóng để xem lại.','Each pair has three stamps. Choose one before you make a tray, finish within 1.5s and tap a collected stamp to revisit it.')}</p>
    <div className="stamp-book">
      {[...allPairs].sort((a,b)=>Number(working===b)-Number(working===a)).map(key=>{
        const team=pairCats(key).reverse()
        const available=team.every(c=>s.staff.includes(c))
        return <div key={key} className={'stamp-strip '+(working===key?'current':'')}>
          <button className="stamp-pair" onClick={()=>open({id:'book',pair:key},true)} aria-label={pairName(key)} data-testid={'pair-'+key}>
            <span>{team.map(c=><CatPic cat={c} key={c} decorative/>)}</span>
            <small>{pairName(key)}</small>
          </button>
          {stamps.map(stamp=>{
            const memory=s.album.find(x=>x.pair===key&&x.stamp===stamp)
            return <button key={stamp} className={'stamp-seat '+(memory?'collected':'')}
              data-testid={'imprint-'+key+'-'+stamp} aria-label={pairName(key)+' · '+say(stampNames[stamp])+(memory?t(' · Đã có',' · Collected'):t(' · Còn trống',' · Missing'))}
              onClick={()=>memory?open({id:'stamp',memory}):working===key?open({id:'duet'}):
                !available?open({id:'profile',cat:team.find(c=>!s.staff.includes(c))!}):open({id:'book',pair:key},true)}>
              <StampIcon stamp={stamp} size={25}/>
              {!available&&!memory&&<LockKeyhole size={13}/>}
            </button>
          })}
        </div>
      })}
    </div>
  </>
}
export function Diary({initial,album=false}:{initial?:string,album?:boolean}){
  const {s,open,t,say}=useCafe()
  const latest=unread(s),now=currentPair(s)
  const key=initial??latest[0]?.key??now??pairs[0]
  const options=[...pairs,...allPairs.filter(p=>!isStoryPair(p))]
  const change=(pair:string)=>open({id:'book',pair},true)
  const cats=pairCats(key).reverse()
  const needs=cats.find(c=>!s.staff.includes(c))
  const b=s.bonds[key],next=pagesAt[b.unlocked]
  const known=isStoryPair(key)
  return <Panel title={t('Nhật ký trong hẻm','Alley diary')} icon="diary" className="book">
    <div className="toggle-group">
      <button className="choice" aria-pressed={!album} data-testid="stories" onClick={()=>change(key)}><BookOpen size={19}/>{t('Truyện','Stories')} {readCount(s)}/9</button>
      <button className="choice" aria-pressed={album} data-testid="stamps" onClick={()=>open({id:'book',pair:key,memories:true},true)}><Stamp size={19}/>{t('Tem','Stamps')} {s.album.length}/30</button>
    </div>
    {s.staff.includes('bo')&&<button className="mail-ribbon" data-testid="letters" onClick={()=>open({id:'mail'})}>
      <Art id="mail"/><span>{t('Lời hẹn trong hẻm','Alley letters')}</span><b>{s.postcards.length}/6</b><ChevronRight size={19}/>
    </button>}
    {album?<Collection/>:<>
      <label className="pick-pair">
        <select data-testid="pick-pair" value={key} aria-label={t('Đôi bạn','Pair')} onChange={e=>change(e.target.value)}>
          {options.map(k=><option key={k} value={k}>{pairName(k)}{latest.some(x=>x.key===k)?t(' · Mới',' · New'):k===now?t(' · Đang trực',' · Working'):''}</option>)}
        </select><ChevronDown size={21}/>
      </label>
      <div className={'book-team duo-'+key}>
        {cats.map(c=><button key={c} onClick={()=>open({id:'profile',cat:c})}>
          <CatPic cat={c}/><b>{staff[c].name}</b>
          {badgeEarned(s,c)&&<Award size={22} fill="#ffe092" aria-label={t('Thạo nghề','Expert')}/>}
        </button>)}
        {known&&<span><Heart size={19} fill="#ff8378"/> {b.points}</span>}
      </div>
      {known?<div className="chapters">
        <div className="between"><h3>{say(pairTitles[key])}</h3><b>{b.unlocked}/3</b></div>
        {next&&<><Meter max={next} value={b.points} label={t('Tình bạn','Friendship')}/>
          <small>{t('Cùng trực và giao thêm ','Work together for ')}{next-b.points}{t(' món để mở trang kế.',' more dishes to unlock a page.')}</small></>}
        {stories[key].map((story,i)=>{
          const read=b.read[i],locked=i>=b.unlocked,GiftIcon=rewardIcons[i]
          return <div className={'page-link '+(locked?'locked':read?'finished':'fresh-page')} key={i}>
            <button disabled={locked} data-testid={'chapter-'+i} onClick={()=>open({id:'story',pair:key,chapter:i})}>
              <i>{locked?<LockKeyhole size={19}/>:read?<Check size={22}/>:i+1}</i>
              <span><strong>{say(story.title)}</strong><small>{locked?'♥ '+pagesAt[i]+' · ':read?t('Đọc lại · ','Reread · '):b.progress[i]?t('Đọc tiếp · ','Resume · '):t('Mới · ','New · ')}{say(rewardNames[i])}</small></span>
              {!read&&<ChevronRight size={17}/>}
            </button>
            {read&&<button className="reward-link" onClick={()=>open({id:'memory',pair:key,chapter:i})} data-testid={'reward-'+i} aria-label={say(rewardNames[i])}><GiftIcon size={24}/></button>}
          </div>
        })}
      </div>:<Inform title={t('Đôi này chưa có truyện','No chapters for this pair yet')} art="tray">
        {t('Bạn vẫn có thể xếp hai bạn này cùng ca và sưu tầm ba tem Khay đôi.','You can still pair these cats and collect all three duet stamps.')}
      </Inform>}
      {needs?<button className="btn sand" onClick={()=>open({id:'profile',cat:needs})}>{t('Mời ','Invite ')}{staff[needs].name} · {Math.min(s.served,staff[needs].at)}/{staff[needs].at}</button>:
        key!==now?<button className="btn sand" onClick={()=>open({id:'staff',pick:cats.find(c=>s.station.bar.cat!==c&&s.station.kitchen.cat!==c)})}>{t('Xếp ca cho đôi bạn','Assign this pair')}</button>:
        <button className="btn sand" onClick={()=>open({id:'duet'})}><Art id="tray"/>{t('Làm Khay đôi','Make a duet tray')}</button>}
    </>}
  </Panel>
}

export function Story({pair,chapter}:{pair:StoryPair,chapter:number}){
  const {s,t,say,act,open,sound,back,root}=useCafe()
  const chapterData=stories[pair][chapter]
  const b=s.bonds[pair]
  const done=b.read[chapter]
  const [line,setLine]=useState(done?0:b.progress[chapter])
  const [color,setColor]=useState(s.patch)
  const last=line===chapterData.lines.length-1
  const patch=last&&!done&&chapter===0&&pair==='bo-muc'
  const {who,body}=chapterData.lines[line]
  const advance=()=>{
    if(last){
      if(done){back();return}
      if(act({type:'read',key:pair,chapter,line,finish:true,patch:patch?color:undefined},'bell')){
        open({id:'memory',pair,chapter,first:true},true)
      }
    }else{
      if(line+1>b.progress[chapter]&&!act({type:'read',key:pair,chapter,line:line+1}))return
      sound.play('page')
      setLine(line+1)
    }
  }
  return <Panel title={say(chapterData.title)} icon="diary" className="story" footer={
    <div className="story-steps">
      <button className="icon-btn" aria-label={t('Dòng trước','Previous line')} onClick={()=>setLine(line-1)} disabled={!line} data-testid="story-prev"><ChevronLeft/></button>
      <small>{line+1}/{chapterData.lines.length}</small>
      <button className={'btn '+(last&&!done?'honey':'')} onClick={advance} data-testid="story-next">
        {last?done?(root?t('Về quán','Back to café'):t('Khép trang','Close page')):<><Gift/>{t('Nhận quà','Collect')}</>:<>{t('Tiếp','Next')}<ChevronRight size={21}/></>}
      </button>
    </div>
  }>
    <div className="between"><b>{pairName(pair)}</b><small>{t('Trang ','Page ')}{chapter+1}/3</small></div>
    <div className={'story-scene story-'+pair}>
      {pairCats(pair).reverse().map(c=>
        <div key={c} className={who===c?'speaking':who?'listening':''}>
          <CatPic cat={c} patch={patch} color={color}/>
        </div>)}
    </div>
    <div className="speech" aria-live="polite" aria-atomic="true">
      {who&&<h3>{staff[who].name}</h3>}
      <p key={line}>{say(body)}</p>
    </div>
    {patch&&<PatchSwatches value={color} choose={setColor}/>}
    {last&&!done&&!patch&&<div className="row"><Gift size={18}/>{say(rewardNames[chapter])} · {chapter===1?say(frameNames[pair]):say(memories[pair])}</div>}
  </Panel>
}

export function Keepsake({pair,chapter=0,first=false}:{pair:StoryPair,chapter?:number,first?:boolean}){
  const {s,t,say,act,open,home}=useCafe()
  const cats=pairCats(pair).reverse()
  const title=chapter===1?say(frameNames[pair]):say(memories[pair])
  const next=unread(s).find(x=>x.key===pair)
  return <Panel title={first?t('Quà của đôi bạn','A gift from friends'):say(rewardNames[chapter])} icon="gift" className="keepsake" footer={
    <>
      {chapter===1?<button data-testid="use-frame" className="btn" onClick={()=>{if(act({type:'frame',frame:pair}))open({id:'camera'})}}><Camera/>{t('Thử khung ảnh','Try frame')}</button>:
      next?<button className="btn" onClick={()=>open({id:'story',pair,chapter:next.chapter},true)}><BookOpen/>{t('Đọc trang kế','Next page')}</button>:
        <button className="btn" data-testid="reward-home" onClick={home}>{t('Về quán','Back to café')}</button>}
    </>
  }>
    {chapter===0?<div className="story-print">
      <Art id={'memory-'+pair} alt={title}/><h3>{title}</h3><small>{pairName(pair)}</small>
    </div>:<>
      <div className={'book-team duo-'+pair+' souvenir '+(chapter===1?'preview-frame':'')}>
        {cats.map(c=><CatPic cat={c} key={c}/>)}
      </div>
      <h3>{title}</h3>
    </>}
    {chapter===0&&pair==='bo-muc'&&<PatchSwatches value={s.patch} choose={color=>act({type:'patch',color})}/>}
    {chapter===0?<p>{t('Ảnh đã cất trong Nhật ký. Chạm biểu tượng ảnh bên cạnh tên truyện để xem lại.','Filed in your diary. Use the photo icon next to the story to revisit this memory.')}</p>:
      chapter===1?<p>{t('Đã có khung mới trong máy ảnh. Thử chụp quán vào buổi tối nhé!','A new camera frame! Try taking an evening picture of the café.')}</p>:
      <div className="outfit-choices">{cats.map(c=>{
        const on=s.costumes[c]===pair
        return <button className="choice" key={c} aria-pressed={on} onClick={()=>act({type:'outfit',cat:c,pair:on?null:pair},'meow')} data-testid={'wear-'+c}>
          <Shirt size={19}/>{on?t('Cất áo','Remove'):t('Mặc áo','Wear')} · {staff[c].name}
        </button>
      })}</div>}
  </Panel>
}
