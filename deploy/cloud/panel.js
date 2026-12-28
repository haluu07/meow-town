;window.meowCloud.mount(api=>{
  const host=document.createElement('div')
  host.className='mt-profile'
  host.innerHTML=`<div class="mt-login" hidden></div>
    <dialog class="mt-dialog" aria-labelledby="mt-title">
      <div class="mt-paper">
        <button type="button" class="mt-x" data-action="close">×</button>
        <header><img src="/art/mochi.webp" width="80" height="65" alt=""><div><div class="mt-tag">Meow Town</div><h2 id="mt-title"></h2></div></header>
        <div class="mt-content"></div>
        <p class="mt-msg" role="alert" hidden></p>
      </div>
    </dialog>`
  const $=q=>host.querySelector(q)
  const bar=$('.mt-login'), modal=$('dialog'), content=$('.mt-content'), message=$('.mt-msg')
  const T=(vi,en)=>api.state().language?en:vi
  const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
  const icon=d=>`<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
  const cloud=icon('M7 18H6a4.5 4.5 0 0 1 0-9 6 6 0 0 1 11.5 1A4 4 0 0 1 18 18h-1M9 16l3 3 5-6')
  const eye=icon('M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')
  const button=(key,label,kind='')=>`<button type="button" data-action="${key}" class="${kind}">${label}</button>`
  const submit=(text,style='mt-gold')=>`<button class="mt-submit ${style}" type="submit">${text}</button>`
  const now=stamp=>{
    const date=new Date(stamp)
    if(!stamp||!Number.isFinite(date.getTime()))return ''
    return date.toLocaleString(api.state().language?'en-GB':'vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
  }
  const summary=raw=>{
    try{
      const data=JSON.parse(raw)
      const game=data.shift||data
      const day=game.room?.day
      return (Number.isInteger(day)?T('Ngày ','Day ')+day+' · ':'')+Number(game.served)+T(' khách · ',' served · ')+Number(game.coins)+T(' xu',' coins')
    }catch{return T('Quán mới','New café')}
  }
  // Only localised labels and checked numbers are shown from untrusted saves.
  function moment(raw,other){
    if(!raw)return ''
    let data,alt
    try{data=JSON.parse(raw);alt=JSON.parse(other||'null')}catch{return ''}
    const s=data?.shift,t=s?.current
    if(!s||!t)return ''
    const stages={
      till:['Đến quầy','At the till'],talk:['Nhận đơn','Taking an order'],assign:['Chọn nhân viên','Choosing staff'],
      walk:['Đến khu làm món','Heading to the counter'],stock:['Lấy nguyên liệu','Collecting ingredients'],
      make:['Làm món','Preparing'],carry:['Mang món ra','Carrying the order'],pass:['Giao món','Serving'],receipt:['Đã giao món','Served'],
      shutter:['Đóng cửa','Locking up'],street:['Đang về nhà','Walking home'],brush:['Đánh răng','Brushing teeth'],
      rinse:['Súc miệng','Rinsing'],wash:['Rửa mặt','Washing up'],dry:['Lau mặt','Drying off'],
      bed:['Đến giường','Heading to bed'],covers:['Đắp chăn','Pulling up the covers'],sleeping:['Đang ngủ','Asleep'],recap:['Tổng kết ngày','Day summary']
    }
    const office={idle:['Dọn cuối ca','Closing shift'],walk:['Đến kho','Going to storage'],seated:['Tại máy tính','At the computer'],
      computer:['Nhập hàng','Restocking'],check:['Kiểm tra giỏ hàng','Checking supplies'],sent:['Đã đặt hàng','Supplies ordered']}
    const label=(list,k)=>typeof k==='string'&&Object.hasOwn(list,k)?T(...list[k]):''
    const valid=n=>Number.isSafeInteger(n)&&n>=0
    const parts=[]
    if(s.room?.closing===2)parts.push(label(stages,s.night?.phase))
    else if(s.room?.closing===1)parts.push(label(office,s.stock?.phase))
    else{
      if(valid(t.number))parts.push(T('Đơn ','Order ')+'#'+String(t.number%99+1).padStart(2,'0'))
      if(t.seeking||Array.isArray(t.trip))parts.push(T('Xem đơn','Checking order'))
      else if(t.shortage)parts.push(T('Tư vấn đổi món','Offering another drink'))
      else if(t.phase==='make'&&valid(t.index)){
        parts.push(T('Làm món, bước ','Preparing, step ')+(t.index+1))
        if(valid(t.work?.count)&&t.work.count)parts.push(T('Lượt ','Action ')+t.work.count)
        if(valid(t.work?.ms)&&t.work.ms>0)parts.push((t.work.ms/1000).toFixed(1).replace('.',T(',','.'))+T(' giây',' s'))
        if(Array.isArray(t.work?.strokes)&&t.work.strokes.length)parts.push(t.work.strokes.length+T(' nét',' strokes'))
      }else{
        parts.push(label(stages,t.phase))
        if(t.phase==='talk'&&t.asked)parts.push(T('Đã hỏi thêm','Asked for a clue'))
        if(t.phase==='stock'&&Array.isArray(t.tray))parts.push(t.tray.length+T(' nguyên liệu',' ingredients'))
        if(valid(t.table)&&['assign','pass'].includes(t.phase))parts.push(t.table?T('Bàn ','Table ')+t.table:T('Mang về','Takeaway'))
      }
    }
    if(s.room?.closing===2&&valid(s.night?.count)&&s.night.count)parts.push(T('Lượt ','Action ')+s.night.count)
    if(s.room?.closing===1&&s.stock?.basket)parts.push(Object.keys(s.stock.basket).length+T(' loại hàng',' items'))
    if(alt?.prefs&&data.prefs){
      const options={quiet:['Giảm chuyển động','Reduced motion'],eco:['Tiết kiệm pin','Battery saver'],tips:['Gợi ý','Hints'],music:['Nhạc','Music'],sound:['Âm thanh','Sound'],left:['Thuận tay trái','Left-handed controls'],assist:['Hỗ trợ','Assistance']}
      const key=Object.keys(options).find(k=>typeof data.prefs[k]==='boolean'&&data.prefs[k]!==alt.prefs[k])
      if(key)parts.push(label(options,key)+(data.prefs[key]?T(' bật',' on'):T(' tắt',' off')))
    }
    return parts.filter(Boolean).join(' · ')
  }
  function syncText(s){
    if(s.changedTab)return T('Quán đã mở ở tab khác','Another tab is active')
    if(s.expired)return T('Đăng nhập lại','Sign in again')
    if(s.conflict)return T('Chọn tiến độ','Choose a save')
    if(s.saveError||s.blocked)return T('Chưa thể lưu','Save unavailable')
    if(!s.connected)return T('Chờ kết nối','Waiting for connection')
    if(s.dirty)return T('Đang lưu…','Saving…')
    if(s.memoryOnly)return T('Chỉ lưu trực tuyến','Cloud only')
    if(!s.at)return T('Đã đăng nhập','Signed in')
    return T('Đã đồng bộ','Synced')
  }
  function field(name,label,type='text',autocomplete='username'){
    const secret=type==='password'
    const rules=secret?'minlength="8" maxlength="128"': 'pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24"'
    return `<div class="mt-field"><label for="mt-${name}">${label}</label><div>
      <input id="mt-${name}" name="${name}" type="${type}" required ${rules} autocomplete="${autocomplete}" autocapitalize="none" autocorrect="off" spellcheck="false">
      ${secret?button('reveal',eye,'mt-eye'):''}</div></div>`
  }
  const pass=(name,label,fresh=false)=>field(name,label,'password',fresh?'new-password':'current-password')
  const repeat=()=>pass('repeat',T('Nhập lại mật khẩu','Confirm password'),true)
  function errorText(code,wait){
    if((code==='limited'||code==='busy')&&Number.isInteger(wait)&&wait>0){
      const when=wait>=60?Math.ceil(wait/60)+T(' phút',' min'):wait+T(' giây',' s')
      return T('Quán đang bận. Bạn thử lại sau '+when+' nhé.','The café is busy. Please try again in '+when+'.')
    }
    const labels={
      name:T('Tên gồm 3–24 chữ cái không dấu, số hoặc dấu _.','Use 3–24 letters, numbers or underscores.'),
      password:T('Mật khẩu cần từ 8 đến 128 ký tự.','Use 8 to 128 characters for the password.'),
      mismatch:T('Hai mật khẩu chưa khớp.','Passwords do not match.'),
      taken:T('Tên này đã có người dùng. Bạn thử tên khác nhé.','That username is already taken.'),
      login:T('Tên đăng nhập hoặc mật khẩu chưa đúng.','Incorrect username or password.'),
      password_wrong:T('Mật khẩu hiện tại chưa đúng.','The current password is incorrect.'),
      confirm:T('Hãy nhập đúng tên tài khoản để xác nhận.','Enter the exact account name to confirm.'),
      origin:T('Hãy mở game bằng địa chỉ HTTPS của quán.','Open the café at its HTTPS address.'),
      cookies:T('Bật cookie cho trang này rồi đăng nhập lại.','Enable site cookies and sign in again.'),
      limited:T('Bạn thử nhiều lần rồi. Vui lòng đợi một lát.','Too many attempts. Please wait and try again.'),
      busy:T('Quán đang đông. Bạn thử lại sau ít giây nhé.','The café is busy. Please retry shortly.'),
      save:T('Bản lưu chưa hợp lệ. Tiến độ trên máy vẫn được giữ.','The save could not be validated. Your local copy is safe.'),
      size:T('Bản lưu quá lớn. Tiến độ trên máy vẫn được giữ.','This save is too large. Your local copy is safe.'),
      pending:T('Hãy đồng bộ xong trước khi đăng xuất.','Finish syncing before signing out.'),
      session:T('Phiên đã hết hạn. Hãy mở lại quán rồi đăng nhập.','Session expired. Reload and sign in again.'),
      conflict:T('Máy khác vừa lưu thêm. Hãy kiểm tra lại hai bản.','Another device just saved. Check both versions again.')
    }
    return labels[code]||T('Chưa kết nối được với quán. Kiểm tra mạng rồi thử lại.','Unable to connect. Check your network and try again.')
  }
  let notice=''
  const inform=(text,ok=false,kind='')=>{
    notice=kind
    message.textContent=text||''
    message.hidden=!text
    message.classList.toggle('mt-ok',ok)
    if(text&&modal.open)requestAnimationFrame(()=>{
      if(modal.open&&!message.hidden)message.scrollIntoView({block:'nearest'})
    })
  }
  let view='',busy=false,shownVersion=-1,oldBar='',oldEdge='',choosing='',entry=false
  const locked=s=>!!(s.gate||s.expired||s.changedTab||s.main&&s.conflict)
  function panel(which){
    const s=api.state()
    view=which
    let title='',html=''
    const name=T('Tên đăng nhập','Username')
    const label=T('Mật khẩu','Password')
    const guest=s.guest()
    const account=escape(s.account?.name||'')
    inform('')
    $('.mt-x').hidden=locked(s)
    modal.classList.toggle('mt-entry-form',!!s.gate)
    if(s.conflict&&!s.expired&&!s.changedTab&&which!=='confirm')which=view='home'
    if(s.expired&&!s.changedTab&&s.account){
      title=T('Đăng nhập lại','Sign in again')
      view='renew'
      html=`<p>${T('Phiên của ','Your session for ')}<b>${account}</b>${T(' đã hết hạn. Nhập mật khẩu để tiếp tục tại đây.',' expired. Enter your password to continue here.')}</p>
        <form autocomplete="on"><input name="name" type="hidden" autocomplete="username" value="${account}">${pass('password',label)}${submit(T('Tiếp tục','Continue'))}</form>
        ${s.dirty&&s.memoryOnly?`<p class="mt-info">${T('Đừng đóng trang khi tiến độ chưa được lưu.','Keep this page open until your game syncs.')}</p>`:button('reload',T('Đổi tài khoản','Use another account'),'mt-link')}`
    }else if(s.changedTab){
      title=T('Mở lại quán','Reopen the café')
      html=`<p>${T('Phiên chơi đã thay đổi. Mở lại để tiếp tục đúng tài khoản.','Your session changed. Reload to continue with the right account.')}</p>${button('reload',T('Mở lại','Reload'),'mt-gold')}`
    }else if(s.gate==='import'){
      title=T('Quán cũ trên máy','Your local café')
      html=`<p>${T('Bạn muốn tiếp tục từ quán cũ trên máy hay bắt đầu lại?','Continue your local café or start fresh?')}</p>
        <div class="mt-card"><b>${summary(guest)}</b></div>
        ${button('import',T('Mang quán vào tài khoản','Keep this café'),'mt-gold')}
        ${button('fresh',T('Mở quán mới','Start fresh'))}
        <p class="mt-info">${T('Bản gốc vẫn được giữ trên máy.','The original stays on this device.')}</p>`
    }else if(s.gate==='login'){
      const register=which==='register'
      title=register?T('Tạo tài khoản','Create account'):T('Đăng nhập','Sign in')
      html=`${s.problem==='offline'&&!register?button('reload',T('Thử kết nối lại','Retry connection'),'mt-gold'):''}
        <div class="mt-pair mt-switch">${button('login',T('Đăng nhập','Sign in'),!register?'mt-teal':'')}${button('register',T('Đăng ký','Register'),register?'mt-teal':'')}</div>
        <form autocomplete="on">
          ${field('name',name)}
          ${register?'<small>'+T('3–24 chữ cái không dấu, số hoặc dấu _.','3–24 letters, numbers or underscores.')+'</small>':''}
          ${pass('password',label,register)}
          ${register?'<small>'+T('8–128 ký tự. Dùng mật khẩu riêng cho game.','8–128 characters. Use a unique password.')+'</small>'+repeat():''}
          ${guest?`<label class="mt-transfer"><input type="checkbox" name="transfer" ${register?'checked':''}><span>${register?T('Mang quán cũ vào tài khoản','Keep this café'):T('Nhập quán cũ nếu tài khoản trống','Import if this account is empty')}<small>${summary(guest)}</small></span></label>`:''}
          ${submit(register?T('Tạo tài khoản','Create account'):T('Đăng nhập','Sign in'))}
        </form>
        <p class="mt-info">${guest?T('Bản gốc vẫn được giữ trên máy.','The original stays on this device.'):T('Tiến độ được lưu vào tài khoản từ đơn đầu tiên.','Your account saves progress from the first order.')}</p>`
    }else if(which==='password'){
      title=T('Đổi mật khẩu','Change password')
      html=`<form><input name="name" autocomplete="username" value="${account}" hidden readonly>
        ${pass('password',T('Mật khẩu hiện tại','Current password'))}${pass('next',T('Mật khẩu mới','New password'),true)}${repeat()}
        <small>${T('Đổi mật khẩu sẽ đăng xuất trên các thiết bị khác.','Changing your password signs out your other devices.')}</small>
        ${submit(T('Lưu mật khẩu','Save password'))}</form>${button('home',T('Quay lại','Back'),'mt-link')}`
    }else if(which==='delete'){
      title=T('Xóa tài khoản','Delete account')
      html=`<p>${T('Xóa vĩnh viễn tài khoản và mọi tiến độ đã đồng bộ. Nhập đúng tên ','Permanently delete your account and all synced progress. Enter ')}<b>${account}</b>${T(' để xác nhận.',' to confirm.')}</p>
        <form>${field('confirm',name)}${pass('password',label)}${submit(T('Xóa vĩnh viễn','Delete permanently'),'mt-red')}</form>${button('home',T('Hủy','Cancel'),'mt-link')}`
    }else if(s.conflict){
      title=T('Chọn tiến độ','Choose a save')
      shownVersion=s.conflict.version
      const detail=(label,raw,other,at)=>`<div class="mt-card"><b>${label}</b><span>${summary(raw)}</span>
        <strong>${moment(raw,other)}</strong>${at?'<small>'+now(at)+'</small>':''}</div>`
      html=`<p>${T('Quán đã thay đổi trên máy khác. Chọn tiến độ để chơi tiếp.','Your café changed on another device. Choose the save to keep.')}</p>
        ${detail(T('Trên tài khoản','Cloud save'),s.conflict.raw,s.latest(),s.conflict.at)}
        ${detail(T('Trên máy này','This device'),s.latest(),s.conflict.raw,s.editedAt)}`
      if(which==='confirm')html+=`<p>${choosing==='server'?T('Dùng bản trên tài khoản và thay tiến độ trên máy này?','Replace the local progress with the cloud save?'):T('Thay bản trên tài khoản bằng bản trên máy này?','Replace the cloud save with this device’s progress?')}</p>${button('resolve',T('Xác nhận','Confirm'),'mt-gold')}${button('home',T('Quay lại','Back'),'mt-link')}`
      else html+=button('server',T('Dùng bản tài khoản','Use cloud save'),'mt-teal')+(s.latest()?button('device',T('Dùng bản trên máy','Use device save')):'')
    }else{
      title=account
      html=`<div class="mt-card"><b id="mt-sync">${syncText(s)}</b><span>${summary(s.latest())}</span><strong>${moment(s.latest())}</strong><small id="mt-date">${now(s.editedAt)}</small></div>
        ${button('sync',cloud+T('Đồng bộ ngay','Sync now'),'mt-teal')}
        <div class="mt-pair">${button('password',T('Đổi mật khẩu','Change password'))}${button('logout',T('Đăng xuất','Sign out'))}</div>
        ${button('delete',T('Xóa tài khoản','Delete account'),'mt-link mt-danger')}`
    }
    if(!s.connected)inform(errorText(s.problem||'offline'),false,'offline')
    if(s.saveError)inform(errorText(s.saveError))
    $('#mt-title').textContent=title
    $('.mt-x').setAttribute('aria-label',T('Đóng','Close'))
    content.innerHTML=html
    for(const btn of host.querySelectorAll('.mt-eye')){
      btn.setAttribute('aria-label',T('Hiện mật khẩu','Show password'))
      btn.setAttribute('aria-pressed','false')
    }
    modal.scrollTop=0
    oldEdge=edge(s)
  }
  // Pausing an in-progress pour can add a final fraction of a second to
  // the local slot. Show precisely the snapshot that will be confirmed.
  const edge=s=>[s.gate,s.conflict?.version||0,s.expired,s.changedTab,s.conflict?s.editedAt:0].join('.')
  function render(){
    const s=api.state()
    bar.hidden=s.page!==1||!s.account||locked(s)
    if(s.gate==='checking')return
    if(locked(s)){
      entry=true
      if(!modal.open){
        panel(s.account?'home':'login')
        modal.showModal()
        return
      }
    }else if(entry){
      entry=false
      document.querySelector('#mt-door')?.remove()
      if(modal.open){modal.close();content.replaceChildren()}
    }else document.querySelector('#mt-door')?.remove()
    if(!bar.hidden){
      const key=[s.account?.name,s.language,syncText(s)].join(':')
      if(key!==oldBar){
        oldBar=key
        bar.classList.toggle('mt-light',!s.main)
        bar.innerHTML=button('home',cloud+'<span>'+escape(s.account.name)+'<small>'+syncText(s)+'</small></span>','mt-teal')
      }
    }
    if(!modal.open)return
    if(oldEdge!==edge(s)&&!busy){panel(s.account?'home':'login');return}
    if($('#mt-sync'))$('#mt-sync').textContent=syncText(s)
    if($('#mt-date'))$('#mt-date').textContent=now(s.editedAt)
    if(s.connected&&(notice==='offline'||(notice==='pending'&&!s.dirty&&!s.conflict)))inform('')
    if(notice==='sync'&&message.textContent!==syncText(s))inform('')
    if(s.memoryOnly&&s.dirty&&!s.connected&&view==='home'&&notice!=='pending')
      inform(T('Trình duyệt không cho lưu trên máy. Hãy giữ trang này mở đến khi đồng bộ xong.','Keep this page open until your connection returns.'),false,'pending')
  }
  function open(which){
    panel(which||(api.state().account?'home':'login'))
    if(!modal.open)modal.showModal()
    if(api.state().account)void api.flush().then(api.refresh)
  }
  function close(){
    if(busy||locked(api.state()))return
    modal.close()
    content.replaceChildren()
    if(api.state().main)document.getElementById('canvas')?.focus({preventScroll:true})
  }
  async function run(job){
    if(busy)return
    busy=true
    modal.setAttribute('aria-busy','true')
    const submitBtn=$('.mt-submit')
    const previous=submitBtn?.textContent
    if(submitBtn)submitBtn.textContent=T('Đang xử lý…','Working…')
    inform('')
    try{await job()}
    catch(error){inform(errorText(error.code,error.wait),false,error.code)}
    finally{
      busy=false
      modal.removeAttribute('aria-busy')
      if(submitBtn)submitBtn.textContent=previous
      render()
    }
  }
  host.addEventListener('submit',event=>{
    event.preventDefault()
    const fd=new FormData(event.target)
    const password=fd.get('password')
    if(fd.has('repeat')&&fd.get('repeat')!==(fd.get('next')||password)){inform(errorText('mismatch'));return}
    void run(async()=>{
      if(view==='renew')await api.renew(password)
      else if(view==='password'){
        await api.password(password,fd.get('next'))
        panel('home')
        inform(T('Đã đổi mật khẩu.','Password changed.'),true)
      }else if(view==='delete')await api.erase(password,fd.get('confirm'))
      else if(view==='register'||view==='login')await api.signIn(view,fd.get('name').trim(),password,fd.has('transfer'))
    })
  })
  host.addEventListener('click',event=>{
    const button=event.target.closest('[data-action]')
    if(!button||busy)return
    const action=button.dataset.action
    if(action==='close')close()
    else if(action==='reveal'){
      const input=button.previousElementSibling
      input.type=input.type==='password'?'text':'password'
      button.setAttribute('aria-pressed',String(input.type==='text'))
      button.setAttribute('aria-label',input.type==='text'?T('Ẩn mật khẩu','Hide password'):T('Hiện mật khẩu','Show password'))
    }else if(action==='reload')api.reload()
    else if(action==='logout')void run(api.logout)
    else if(action==='import'||action==='fresh')void run(()=>api.importOld(action==='import'))
    else if(action==='sync')void run(async()=>{
      await api.flush();await api.refresh()
      const s=api.state()
      if(!s.conflict)inform(syncText(s),s.connected&&!s.dirty&&!s.saveError&&!s.blocked,'sync')
    })
    else if(action==='device'||action==='server'){choosing=action;panel('confirm')}
    else if(action==='resolve')void run(async()=>{await api.resolve(choosing,shownVersion);panel('home')})
    else open(action)
  })
  modal.addEventListener('cancel',event=>{event.preventDefault();close()})
  modal.addEventListener('close',()=>{if(!modal.open){content.replaceChildren();if(locked(api.state()))render()}})
  // Game keyboard shortcuts must never receive credentials or the space/enter
  // presses meant for a form. Native browser editing and focus still work.
  for(const type of ['keydown','keyup','keypress']){
    window.addEventListener(type,e=>{if(modal.open||host.contains(e.target))e.stopImmediatePropagation()},true)
  }
  host.addEventListener('pointerdown',e=>e.stopPropagation())
  ;(document.getElementById('mt-entry')||document.body).append(host)
  return {render,open}
})
