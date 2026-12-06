(() => {
  const cfg = window.NOOR_CONFIG || {};
  const configured = cfg.supabaseUrl && cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.includes("YOUR_") && !cfg.supabaseAnonKey.includes("YOUR_");
  const client = configured && window.supabase
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
    : null;
  let currentUser = null, activeUser = null, channel = null, profiles = [];
  const $ = id => document.getElementById(id);
  const toast = msg => { const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };
  const initials = s => (s || "?").trim().slice(0,1).toUpperCase();
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function showAuth(){ $("authDialog").showModal(); }
  $("openAuth").addEventListener("click",showAuth);
  $("authDialog").querySelector(".dialog-close").addEventListener("submit",e=>{e.preventDefault();$("authDialog").close();});
  $("themeToggle").addEventListener("click",()=>document.body.classList.toggle("light"));
  $("searchFocus").addEventListener("click",()=>$("userSearch").focus());
  $("newChat").addEventListener("click",()=>$("userSearch").focus());
  $("userSearch").addEventListener("input",renderContacts);
  $("logoutBtn").addEventListener("click",async()=>{if(client) await client.auth.signOut(); currentUser=null; activeUser=null; setSignedOut(); toast("از حساب خارج شدی.");});
  $("authForm").addEventListener("submit",async e=>{
    e.preventDefault(); if(!client){toast("ابتدا تنظیمات Supabase را در config.js کامل کن.");return;}
    const email=$("authEmail").value.trim(), password=$("authPassword").value;
    $("authMessage").textContent="در حال ورود...";
    const {data,error}=await client.auth.signInWithPassword({email,password});
    if(error){$("authMessage").textContent=error.message;return;}
    currentUser=data.user; await ensureProfile($("authName").value.trim()); $("authDialog").close(); await loadApp();
  });
  $("signUpBtn").addEventListener("click",async()=>{
    if(!client){toast("ابتدا تنظیمات Supabase را در config.js کامل کن.");return;}
    const email=$("authEmail").value.trim(), password=$("authPassword").value, name=$("authName").value.trim();
    if(!name){$("authMessage").textContent="برای ثبت‌نام نام نمایشی را وارد کن.";return;}
    if(password.length<6){$("authMessage").textContent="رمز عبور باید حداقل ۶ کاراکتر باشد.";return;}
    $("authMessage").textContent="در حال ساخت حساب...";
    const {data,error}=await client.auth.signUp({email,password,options:{data:{display_name:name}}});
    if(error){$("authMessage").textContent=error.message;return;}
    if(data.user){currentUser=data.user;await ensureProfile(name);}
    $("authMessage").textContent="حساب ساخته شد. اگر تأیید ایمیل فعال است، ایمیلت را بررسی کن.";
    if(data.session){$("authDialog").close();await loadApp();}
  });
  async function ensureProfile(name){
    if(!client||!currentUser)return;
    const display=name||currentUser.user_metadata?.display_name||currentUser.email.split("@")[0];
    const {error}=await client.from("profiles").upsert({id:currentUser.id,display_name:display},{onConflict:"id"});
    if(error) toast("ذخیره پروفایل: "+error.message);
  }
  function setSignedOut(){
    $("myName").textContent="مهمان";$("myStatus").textContent="وارد نشده";
    $("contactList").innerHTML='<div class="empty">برای شروع، وارد حساب خودت شو.</div>';
    $("messageInput").disabled=true;$("sendBtn").disabled=true;$("messages").innerHTML='<div class="welcome"><div class="watermark">نور</div><h2>به دنیای NOOR خوش اومدی</h2><p>برای چت واقعی، ثبت‌نام کن یا وارد حسابت شو.</p><button class="primary-btn" id="openAuthAgain">ورود / ثبت‌نام</button></div>';
    $("openAuthAgain").onclick=showAuth;$("chatName").textContent="به NOOR خوش آمدی";$("chatStatus").textContent="یک گفت‌وگو انتخاب کن";
  }
  async function loadApp(){
    if(!currentUser)return;
    $("myName").textContent=currentUser.user_metadata?.display_name||currentUser.email;
    $("myStatus").textContent="حساب فعال";
    $("messageInput").disabled=false;
    await fetchProfiles();
  }
  async function fetchProfiles(){
    const {data,error}=await client.from("profiles").select("id,display_name").neq("id",currentUser.id).order("display_name");
    if(error){toast("خطا در دریافت کاربران: "+error.message);return;}
    profiles=data||[];renderContacts();
  }
  function renderContacts(){
    const q=$("userSearch").value.trim().toLowerCase();
    const filtered=profiles.filter(p=>(p.display_name||"").toLowerCase().includes(q));
    $("contactList").innerHTML=filtered.length?filtered.map(p=>`<div class="contact ${activeUser?.id===p.id?"selected":""}" data-id="${p.id}"><div class="avatar">${escapeHtml(initials(p.display_name))}</div><div class="contact-text"><b>${escapeHtml(p.display_name)}</b><small>برای گفتگو انتخاب کن</small></div></div>`).join(""):'<div class="empty">کاربری پیدا نشد.</div>';
    $("contactList").querySelectorAll(".contact").forEach(el=>el.addEventListener("click",()=>openChat(el.dataset.id)));
  }
  async function openChat(id){
    activeUser=profiles.find(p=>p.id===id); if(!activeUser)return;
    renderContacts();$("chatName").textContent=activeUser.display_name;$("chatStatus").textContent="گفت‌وگوی خصوصی";$("chatAvatar").textContent=initials(activeUser.display_name);
    $("sendBtn").disabled=false;
    if(channel){await client.removeChannel(channel);channel=null;}
    await loadMessages();
    channel=client.channel("chat-"+[currentUser.id,id].sort().join("-"))
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},payload=>{
        const m=payload.new;
        if((m.sender_id===currentUser.id&&m.receiver_id===id)||(m.sender_id===id&&m.receiver_id===currentUser.id)) appendMessage(m);
      }).subscribe();
  }
  async function loadMessages(){
    const other=activeUser.id;
    const {data,error}=await client.from("messages").select("*")
      .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${other}),and(sender_id.eq.${other},receiver_id.eq.${currentUser.id})`)
      .order("created_at",{ascending:true}).limit(150);
    if(error){toast("خطا در دریافت پیام‌ها: "+error.message);return;}
    $("messages").innerHTML="";(data||[]).forEach(appendMessage);
  }
  function appendMessage(m){
    if($("messages").querySelector(`[data-message="${m.id}"]`))return;
    const el=document.createElement("div");el.className="bubble "+(m.sender_id===currentUser.id?"mine":"");el.dataset.message=m.id;
    const date=new Date(m.created_at||Date.now()).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});
    el.innerHTML=`${escapeHtml(m.content)}<small>${date}</small>`;$("messages").appendChild(el);$("messages").scrollTop=$("messages").scrollHeight;
  }
  $("messageForm").addEventListener("submit",async e=>{
    e.preventDefault();const content=$("messageInput").value.trim();
    if(!client||!currentUser||!activeUser||!content)return;
    $("sendBtn").disabled=true;
    const {error}=await client.from("messages").insert({sender_id:currentUser.id,receiver_id:activeUser.id,content});
    $("sendBtn").disabled=false;
    if(error){toast("ارسال پیام ناموفق بود: "+error.message);return;}
    $("messageInput").value="";
  });
  document.querySelectorAll(".rail-item[data-tab]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll(".rail-item").forEach(x=>x.classList.remove("active"));b.classList.add("active");
    if(b.dataset.tab==="friends"){$("listTitle").textContent="دوستان";$("userSearch").placeholder="جستجوی کاربران...";}
    else if(b.dataset.tab==="profile"){toast(currentUser?"حساب: "+(currentUser.email||""):"اول وارد حساب شو");}
    else if(b.dataset.tab==="settings"){toast("برای تغییر ظاهر از دکمه ماه بالا استفاده کن.");}
    else $("listTitle").textContent="گفت‌وگوها";
  }));
  async function init(){
    if(!client){setSignedOut();toast("برای فعال‌سازی چت واقعی، فایل config.js را تنظیم کن.");return;}
    const {data}=await client.auth.getSession();currentUser=data.session?.user||null;
    if(currentUser)await loadApp();else setSignedOut();
    client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;if(currentUser)loadApp();else setSignedOut();});
  }
  init();
})();