(() => {
  'use strict';
  const DB_KEY = 'noor_school_killer_local_v1';
  const SESSION_KEY = 'noor_school_killer_session_v1';
  const ADMIN_USERNAME = 'alireza_ower';
  const $ = id => document.getElementById(id);
  const dbRead = () => { try { return JSON.parse(localStorage.getItem(DB_KEY)) || {users:[],messages:[]}; } catch { return {users:[],messages:[]}; } };
  const dbWrite = db => localStorage.setItem(DB_KEY, JSON.stringify(db));
  let db = dbRead(), currentUser = null, activeUser = null;
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const initials = s => (s || '?').trim().slice(0,1).toUpperCase();
  const toast = msg => { const el=$('toast'); el.textContent=msg; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2600); };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  async function hashPassword(password, saltText) {
    if (!crypto.subtle) throw new Error('برای استفاده از رمزنگاری مرورگر، سایت را روی HTTPS یا localhost باز کن.');
    const salt = saltText ? Uint8Array.from(atob(saltText), c=>c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},key,256);
    return {salt:b64(salt), hash:b64(bits)};
  }
  async function verifyPassword(password, user) { const result=await hashPassword(password,user.salt); return result.hash===user.passwordHash; }
  function showAuth() { $('authDialog').showModal(); }
  function persistSession() { sessionStorage.setItem(SESSION_KEY,currentUser?.id || ''); }
  function setSignedOut() {
    currentUser=null; activeUser=null; persistSession();
    $('myName').textContent='مهمان'; $('myStatus').textContent='وارد نشده';
    $('contactList').innerHTML='<div class="empty">برای شروع، وارد حساب خودت شو.</div>';
    $('messageInput').disabled=true; $('sendBtn').disabled=true;
    $('messages').innerHTML='<div class="welcome"><div class="watermark">نور</div><h2>به دنیای NOOR خوش اومدی</h2><p>برای شروع، با نام کاربری و رمز عبور وارد شو.</p><button class="primary-btn" id="openAuthAgain">ورود</button></div>';
    $('openAuthAgain').onclick=showAuth; $('chatName').textContent='به NOOR خوش آمدی'; $('chatStatus').textContent='یک گفت‌وگو انتخاب کن'; $('chatAvatar').textContent='N';
    $('adminPanel')?.classList.add('hidden');
  }
  function renderContacts() {
    const q=$('userSearch').value.trim().toLocaleLowerCase();
    const users=db.users.filter(u=>u.id!==currentUser.id && u.username.toLocaleLowerCase().includes(q));
    $('contactList').innerHTML=users.length ? users.map(u=>`<div class="contact ${activeUser?.id===u.id?'selected':''}" data-id="${escapeHtml(u.id)}"><div class="avatar">${escapeHtml(initials(u.displayName))}</div><div class="contact-text"><b>${escapeHtml(u.displayName)}</b><small>@${escapeHtml(u.username)}</small></div></div>`).join('') : '<div class="empty">کاربر دیگری وجود ندارد.</div>';
    $('contactList').querySelectorAll('.contact').forEach(el=>el.addEventListener('click',()=>openChat(el.dataset.id)));
  }
  function loadApp() {
    db=dbRead(); currentUser=db.users.find(u=>u.id===currentUser?.id) || null;
    if(!currentUser){setSignedOut();return;}
    $('myName').textContent=currentUser.displayName; $('myStatus').textContent=currentUser.isAdmin?'مدیر اصلی':'حساب فعال';
    $('messageInput').disabled=false; $('sendBtn').disabled=!activeUser;
    $('adminPanel').classList.toggle('hidden',!currentUser.isAdmin);
    renderContacts(); if(currentUser.isAdmin) renderAdminUsers();
    if(activeUser && !db.users.some(u=>u.id===activeUser.id)){activeUser=null;}
  }
  function openChat(id) {
    activeUser=db.users.find(u=>u.id===id); if(!activeUser)return;
    $('chatName').textContent=activeUser.displayName; $('chatStatus').textContent='گفت‌وگوی خصوصی در همین مرورگر'; $('chatAvatar').textContent=initials(activeUser.displayName);
    $('sendBtn').disabled=false; renderContacts(); renderMessages();
  }
  function renderMessages() {
    if(!activeUser)return;
    const items=db.messages.filter(m=>(m.from===currentUser.id&&m.to===activeUser.id)||(m.from===activeUser.id&&m.to===currentUser.id));
    $('messages').innerHTML=items.length ? items.map(m=>`<div class="bubble ${m.from===currentUser.id?'mine':''}">${escapeHtml(m.text)}<small>${new Date(m.createdAt).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})}</small></div>`).join('') : '<div class="empty">هنوز پیامی ردوبدل نشده است. اولین پیام را بفرست!</div>';
    $('messages').scrollTop=$('messages').scrollHeight;
  }
  function renderAdminUsers() {
    if(!currentUser?.isAdmin)return;
    const list=$('adminUsers');
    list.innerHTML=db.users.map(u=>`<div class="admin-user"><span><b>${escapeHtml(u.displayName)}</b><small>@${escapeHtml(u.username)}${u.isAdmin?' · مدیر اصلی':''}</small></span><span class="admin-actions">${u.isAdmin?'':`<button class="tiny-btn" data-pass="${escapeHtml(u.id)}">تغییر رمز</button><button class="tiny-btn danger" data-delete="${escapeHtml(u.id)}">حذف</button>`}</span></div>`).join('');
    list.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteUser(b.dataset.delete));
    list.querySelectorAll('[data-pass]').forEach(b=>b.onclick=()=>changePassword(b.dataset.pass));
  }
  async function deleteUser(id) {
    if(!currentUser?.isAdmin)return;
    const user=db.users.find(u=>u.id===id); if(!user || user.isAdmin)return;
    if(!confirm(`حساب «${user.username}» حذف شود؟ پیام‌های این کاربر نیز پاک می‌شوند.`))return;
    db.users=db.users.filter(u=>u.id!==id); db.messages=db.messages.filter(m=>m.from!==id&&m.to!==id); dbWrite(db);
    if(activeUser?.id===id){activeUser=null;$('messages').innerHTML='<div class="empty">این حساب حذف شد.</div>';$('chatName').textContent='گفت‌وگو';$('sendBtn').disabled=true;}
    loadApp(); toast('کاربر حذف شد.');
  }
  async function changePassword(id) {
    if(!currentUser?.isAdmin)return;
    const user=db.users.find(u=>u.id===id); if(!user || user.isAdmin)return;
    const password=prompt(`رمز جدید برای ${user.username} (حداقل ۸ کاراکتر):`);
    if(password===null)return; if(password.length<8){toast('رمز باید حداقل ۸ کاراکتر باشد.');return;}
    const h=await hashPassword(password); user.salt=h.salt;user.passwordHash=h.hash;dbWrite(db);toast('رمز عبور تغییر کرد.');
  }
  $('openAuth').addEventListener('click',showAuth);
  $('authDialog').querySelector('.dialog-close').addEventListener('submit',e=>{e.preventDefault();$('authDialog').close();});
  $('themeToggle').addEventListener('click',()=>document.body.classList.toggle('light'));
  $('searchFocus').addEventListener('click',()=>$('userSearch').focus());
  $('newChat').addEventListener('click',()=>$('userSearch').focus());
  $('userSearch').addEventListener('input',renderContacts);
  $('logoutBtn').addEventListener('click',()=>{setSignedOut();toast('از حساب خارج شدی.');});
  $('authForm').addEventListener('submit',async e=>{
    e.preventDefault(); const username=$('authUsername').value.trim().toLowerCase(); const password=$('authPassword').value;
    $('authMessage').textContent='در حال بررسی...'; db=dbRead(); const user=db.users.find(u=>u.username===username);
    if(!user || !(await verifyPassword(password,user))){$('authMessage').textContent='نام کاربری یا رمز عبور اشتباه است.';return;}
    currentUser=user; persistSession(); $('authForm').reset(); $('authDialog').close(); loadApp(); toast('خوش آمدی '+user.displayName);
  });
  $('setupAdminForm').addEventListener('submit',async e=>{
    e.preventDefault(); const p=$('setupAdminPassword').value, p2=$('setupAdminPassword2').value;
    if(p.length<8){$('setupMessage').textContent='رمز باید حداقل ۸ کاراکتر باشد.';return;}
    if(p!==p2){$('setupMessage').textContent='تکرار رمز مطابقت ندارد.';return;}
    if(db.users.some(u=>u.isAdmin)){toast('مدیر قبلاً ساخته شده است.');return;}
    const h=await hashPassword(p); const admin={id:uid(),username:ADMIN_USERNAME,displayName:'علیرضا',salt:h.salt,passwordHash:h.hash,isAdmin:true,createdAt:new Date().toISOString()};
    db.users.push(admin);dbWrite(db);currentUser=admin;persistSession();$('openAuth').disabled=false;$('setupDialog').close();loadApp();toast('حساب مدیر اصلی ساخته شد.');
  });
  $('createUserForm').addEventListener('submit',async e=>{
    e.preventDefault();if(!currentUser?.isAdmin)return;
    const username=$('newUsername').value.trim().toLowerCase(), displayName=$('newDisplayName').value.trim(), password=$('newUserPassword').value;
    if(!/^[a-z0-9_]{3,24}$/.test(username)){toast('نام کاربری: ۳ تا ۲۴ حرف انگلیسی، عدد یا زیرخط.');return;}
    if(db.users.some(u=>u.username===username)){toast('این نام کاربری قبلاً استفاده شده است.');return;}
    if(!displayName || password.length<8){toast('نام نمایشی و رمز حداقل ۸ کاراکتری لازم است.');return;}
    const h=await hashPassword(password);db.users.push({id:uid(),username,displayName,salt:h.salt,passwordHash:h.hash,isAdmin:false,createdAt:new Date().toISOString()});dbWrite(db);$('createUserForm').reset();loadApp();toast('حساب کاربری ساخته شد.');
  });
  $('messageForm').addEventListener('submit',e=>{
    e.preventDefault();const text=$('messageInput').value.trim();if(!currentUser||!activeUser||!text)return;
    db=dbRead();db.messages.push({id:uid(),from:currentUser.id,to:activeUser.id,text,createdAt:new Date().toISOString()});dbWrite(db);$('messageInput').value='';renderMessages();
  });
  document.querySelectorAll('.rail-item[data-tab]').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('.rail-item').forEach(x=>x.classList.remove('active'));b.classList.add('active');
    if(b.dataset.tab==='friends'){$('listTitle').textContent='کاربران';$('userSearch').placeholder='جستجوی کاربران...';}
    else if(b.dataset.tab==='profile')toast(currentUser?`حساب: @${currentUser.username}`:'ابتدا وارد حساب شو');
    else if(b.dataset.tab==='settings')toast('برای تغییر ظاهر از دکمه ماه بالا استفاده کن.');
    else $('listTitle').textContent='گفت‌وگوها';
  }));
  function init() {
    db=dbRead();
    if(!db.users.some(u=>u.isAdmin)){$('setupDialog').showModal();$('openAuth').disabled=true;return;}
    const id=sessionStorage.getItem(SESSION_KEY);currentUser=db.users.find(u=>u.id===id)||null;
    if(currentUser)loadApp();else setSignedOut();
  }
  init();
})();
  window.addEventListener('storage', e => {
    if(e.key===DB_KEY){db=dbRead();if(currentUser){const fresh=db.users.find(u=>u.id===currentUser.id);if(!fresh){setSignedOut();toast('حساب کاربری حذف شده است.');}else{currentUser=fresh;loadApp();if(activeUser)renderMessages();}}}
  });
