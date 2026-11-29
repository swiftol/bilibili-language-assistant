// Personal center: read-only navigation and account lists, backed by the current session.
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-me'))return;
 const prefix='#bili-mobile-me',requestEvent='bili-mobile-account-request',resultEvent='bili-mobile-account-result';
 const host=document.createElement('div');host.id='bili-mobile-me';host.hidden=true;host.style.cssText='position:fixed;inset:0 0 calc(56px + env(safe-area-inset-bottom));z-index:2147483644;--u:1';
 const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>
 :host{--bg:#151b1f;--surface:#20292f;--text:#e4edf0;--muted:#95a5ae;--accent:#99d7e6;--border:#ffffff12;color:var(--text);font:calc(14px * var(--u))/1.45 system-ui;display:block;background:var(--bg)}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}a{color:inherit;text-decoration:none}button,a,input{font:inherit}button,a{touch-action:manipulation}button{cursor:pointer;color:inherit;border:0;background:transparent}button:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button:disabled{opacity:.6;cursor:default}.screen{height:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:0 calc(18px * var(--u)) calc(24px * var(--u))}.top{position:sticky;top:0;z-index:2;background:var(--bg);display:flex;align-items:center;gap:calc(6px * var(--u));min-height:calc(48px * var(--u))}.top h1{flex:1;font-size:calc(17px * var(--u));margin:0}.icon-button{display:grid;place-items:center;min-width:calc(42px * var(--u));height:calc(44px * var(--u));font-size:calc(23px * var(--u));border-radius:50%}.profile{display:flex;gap:calc(7px * var(--u));align-items:center;min-width:0}.avatar{width:calc(36px * var(--u));height:calc(36px * var(--u));flex:none;border-radius:50%;object-fit:cover;background:var(--surface)}.avatar-fallback{display:grid;place-items:center;color:var(--accent);font-size:calc(22px * var(--u))}.profile-info{min-width:0;flex:1}.name-line{display:flex;align-items:center;gap:calc(4px * var(--u))}.name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650;font-size:calc(14px * var(--u))}.level{flex:none;font-size:calc(9px * var(--u));background:#b95368;color:#fff;border-radius:3px;padding:0 4px}.space-link{display:grid;place-items:center;flex:none;min-height:44px}.subtle{font-size:calc(13px * var(--u));color:var(--muted)}progress{appearance:none;display:block;width:100%;height:calc(4px * var(--u));margin-top:calc(8px * var(--u));border:0;border-radius:4px;overflow:hidden;background:var(--surface)}progress::-webkit-progress-bar{background:var(--surface)}progress::-webkit-progress-value{background:var(--accent)}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center}.stat{display:grid;place-content:center;justify-items:center;min-width:0;min-height:44px;gap:calc(2px * var(--u));padding:0}.stat strong{font-size:calc(13px * var(--u));font-weight:650;font-variant-numeric:tabular-nums}.stat span{color:var(--muted);font-size:calc(10px * var(--u));white-space:nowrap}.quick{display:grid;grid-template-columns:repeat(var(--module-count,4),minmax(0,1fr));gap:calc(5px * var(--u));padding:calc(5px * var(--u)) 0 calc(3px * var(--u))}.quick button{display:flex;min-width:0;min-height:44px;flex-direction:column;justify-content:center;align-items:center;gap:calc(3px * var(--u));padding:calc(3px * var(--u)) 0;font-size:calc(11px * var(--u));white-space:nowrap}.quick svg{display:block;width:calc(17px * var(--u));height:calc(17px * var(--u));color:var(--accent)}.section-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:calc(15px * var(--u)) 0 calc(9px * var(--u))}.section-heading h2{margin:0;font-size:calc(15px * var(--u))}.section-heading button{color:var(--muted);padding:calc(8px * var(--u)) 0;font-size:calc(13px * var(--u))}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(20px * var(--u)) calc(12px * var(--u))}.folder{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;padding:0;text-align:left;width:100%;min-width:0;border-radius:calc(12px * var(--u))}.cover{aspect-ratio:16/10;width:100%;object-fit:cover;background:var(--surface);border-radius:calc(12px * var(--u));display:block}.placeholder{display:grid;place-items:center;color:var(--accent);font-size:calc(34px * var(--u))}.folder-title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin-top:calc(7px * var(--u));font-size:calc(13px * var(--u));overflow-wrap:anywhere}.folder-meta{font-size:calc(12px * var(--u));color:var(--muted);margin-top:calc(3px * var(--u))}.list{display:flex;flex-direction:column;gap:calc(16px * var(--u))}.video-row,.user-row{display:flex;align-items:center;gap:calc(12px * var(--u));min-width:0}.video-cover{flex:none;width:37%;aspect-ratio:16/10;position:relative}.video-cover .cover{height:100%}.duration{position:absolute;right:4px;bottom:4px;font-size:calc(11px * var(--u));padding:0 4px;border-radius:3px;background:#000b;color:white}.item-info{min-width:0;flex:1}.item-title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:calc(14px * var(--u));overflow-wrap:anywhere}.item-info .subtle{margin-top:calc(5px * var(--u))}.user-row .avatar{width:calc(48px * var(--u));height:calc(48px * var(--u))}.empty{padding:calc(28px * var(--u)) calc(10px * var(--u));text-align:center;color:var(--muted);line-height:1.8}.primary,.more,.retry{border-radius:calc(10px * var(--u));background:var(--surface);padding:calc(11px * var(--u)) calc(16px * var(--u));min-height:calc(44px * var(--u));display:inline-block}.primary{background:var(--accent);color:#10252c;font-weight:600}.more{display:block;width:100%;margin-top:calc(20px * var(--u));color:var(--accent)}.offline{display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:calc(26px * var(--u));padding:calc(14px * var(--u)) 0;border-top:1px solid var(--border);color:var(--muted);text-align:left}.note{color:var(--muted);font-size:calc(13px * var(--u));margin:calc(10px * var(--u)) 0}.error{color:#f3b2a9}.fallback{display:block;text-align:center;color:var(--accent);margin-top:calc(18px * var(--u));font-size:calc(13px * var(--u))}@media(prefers-reduced-motion:no-preference){button,a{transition:background .15s ease}}@media(min-width:1100px){.screen{padding-left:max(calc(18px * var(--u)),calc((100% - 850px * var(--u))/2));padding-right:max(calc(18px * var(--u)),calc((100% - 850px * var(--u))/2))}}
 .folder-tile{min-width:0;position:relative}.folder-pin{position:absolute;top:calc(5px * var(--u));right:calc(5px * var(--u));min-height:calc(32px * var(--u));padding:0 calc(8px * var(--u));border-radius:8px;background:#10222eea;color:#e4edf0;font-size:calc(12px * var(--u));white-space:nowrap}.folder-pin[aria-pressed=true]{background:#99d7e6;color:#10252c}
 :host([data-collection-page]) .screen{user-select:none;-webkit-touch-callout:none}
 :host([data-collection-page]) :is(a,img){-webkit-user-drag:none;-webkit-touch-callout:none}
 .profile-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);align-items:center;gap:calc(8px * var(--u));padding:calc(9px * var(--u)) 0 calc(12px * var(--u))}
 .profile-meta{font-size:calc(10px * var(--u));color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.profile progress{height:calc(2px * var(--u));margin-top:calc(4px * var(--u))}
 .settings-button svg{width:calc(19px * var(--u));height:calc(19px * var(--u));color:var(--accent)}
 .module-settings{width:min(calc(100% - 24px),420px);max-height:78dvh;margin:auto;padding:16px;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:14px;color-scheme:dark}
 .module-settings::backdrop{background:#0008}.module-settings h2{margin:0 0 6px;font-size:16px}.module-settings label{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;border-bottom:1px solid var(--border)}.module-settings input{width:18px;height:18px;accent-color:var(--accent)}.module-settings .primary{margin-top:12px}
 </style><main class="screen" aria-label="我的个人中心"><header class="top"><button class="icon-button back" type="button" aria-label="返回">‹</button><h1>我的</h1><button class="icon-button settings-button" type="button" aria-label="我的设置" hidden></button></header><div class="content"></div></main><dialog class="module-settings" aria-labelledby="mine-settings-title"></dialog>`;
 document.documentElement.append(host);const screenView=root.querySelector('.screen'),content=root.querySelector('.content'),heading=root.querySelector('h1'),settingsButton=root.querySelector('.settings-button'),settingsDialog=root.querySelector('.module-settings');
 screenView.addEventListener('contextmenu',event=>{
  if(host.hasAttribute('data-collection-page')&&!event.target.closest('input,textarea,[contenteditable=true]'))event.preventDefault();
 },true);
 let account=null,epoch=0,opened=false,previousCurrent=null,routeKey='',pendingId=0;const pending=new Map();
 const icons={history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2"/>',later:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',favorites:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',subscriptions:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 1h10m-7 9 6 4-6 4z"/>'};
 function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(className)node.className=className;return node;}
 function button(text,fn,className){const node=el('button',text,className);node.type='button';node.onclick=fn;return node;}
 function link(text,url,className){const node=el('a',text,className);try{const u=globalThis.BiliVideoRoute?.canonicalURL(new URL(url,location.href))||new URL(url,location.href);if(u.protocol==='https:'&&/(^|\.)bilibili\.com$/.test(u.hostname))node.href=u.href;}catch{}return node;}
 function image(url,className,alt=''){try{const u=new URL(url);if(u.protocol!=='https:'||!/(^|\.)(hdslb|bilibili)\.com$/.test(u.hostname))url='';}catch{url='';}if(!url){const box=el('span','▱',className+' placeholder');box.setAttribute('aria-hidden','true');return box;}const img=el('img',undefined,className);const picture=new URL(url);if(/(^|\.)hdslb\.com$/.test(picture.hostname)&&!picture.pathname.includes('@'))picture.pathname+=className.includes('avatar')?'@160w_160h_1c.webp':'@480w_300h_1c.webp';img.src=picture.href;img.alt=alt;img.loading=className.includes('avatar')?'eager':'lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{const fallback=el('span',className.includes('avatar')?'○':'▱',className+' placeholder');fallback.setAttribute('aria-hidden','true');img.replaceWith(fallback);};return img;}
 const number=value=>value===null||value===undefined?'—':Number(value).toLocaleString('zh-CN');
 function duration(value){if(value===null)return '';const s=Math.floor(value),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+':':'')+(h?String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0');}
 function currentRoute(){const hash=location.hash.replace(/^#\//,'#');if(hash!==prefix&&!hash.startsWith(prefix+'/'))return null;const [view='home',folderId='']=hash.slice(prefix.length).replace(/^\//,'').split('/');if(view==='history')return null;const known=['home','folders','folder','season','subscriptions','later','history','following','fans','offline'];return{view:known.includes(view)?view:'home',folderId:/^\d{1,20}$/.test(folderId)?folderId:''};}
 function go(view='home',folderId=''){const hash=prefix+(view==='home'?'':'/'+view+(folderId?'/'+folderId:''));if(location.hash!==hash){history.pushState({biliMobileMe:true},'',location.pathname+location.search+hash);dispatchEvent(new PopStateEvent('popstate'));}else route(true);}
 function back(){if(history.state?.biliMobileMe){history.back();return;}const r=currentRoute();if(r?.view!=='home'){history.replaceState(null,'',location.pathname+location.search+prefix);route(true);}else{history.replaceState(null,'',location.pathname+location.search);route(true);}}
 function request(action,extra={}){return new Promise((resolve,reject)=>{const id='me-'+Date.now()+'-'+(++pendingId),timer=setTimeout(()=>{pending.delete(id);reject(Error('请求超时，请重试'));},15000);pending.set(id,{resolve,reject,timer});document.dispatchEvent(new CustomEvent(requestEvent,{detail:JSON.stringify({id,action,...extra})}));});}
 document.addEventListener(resultEvent,event=>{let reply;try{reply=JSON.parse(event.detail);}catch{return;}const job=pending.get(reply.id);if(!job)return;pending.delete(reply.id);clearTimeout(job.timer);if(reply.ok)job.resolve(reply.data);else{const e=Error(reply.message||'暂时无法读取');e.code=reply.code;job.reject(e);}});
 function loginUrl(){return'https://passport.bilibili.com/login?gourl='+encodeURIComponent(location.origin+location.pathname+location.search+prefix);}
 function login(){account=null;content.replaceChildren();const profile=el('div',undefined,'profile'),avatar=el('div','○','avatar avatar-fallback'),info=el('div',undefined,'profile-info');info.append(el('div','登录后查看个人中心','name'),el('div','同步你的收藏、稍后再看、关注和粉丝','subtle'));profile.append(avatar,info);content.append(profile,link('登录 B站',loginUrl(),'primary'));}
 function failure(error,retry){if(error.code==='auth'){login();return;}if(error.code==='account-changed')account=null;const box=el('div',undefined,'empty error');box.append(el('div',error.message||'暂时无法读取'),button('重试',retry,'retry'));content.replaceChildren(box);}
 function folderCard(item){const node=button('',()=>go(item.type===21?'season':'folder',item.id),'folder');node.setAttribute('aria-label','打开'+item.title);node.append(image(item.cover,'cover'),el('div',item.title,'folder-title'));const privacy=item.private===null?'':item.private?' · 私密':' · 公开';node.append(el('div',(item.mediaCount===null?'':('共'+number(item.mediaCount)+'个视频'))+(item.type===21?' · 合集':privacy),'folder-meta'));return node;}
 function videoRow(item){const node=item.unavailable?el('div',undefined,'video-row'):link('',item.url,'video-row'),cover=el('div',undefined,'video-cover');cover.append(image(item.cover,'cover'));if(item.duration!==null)cover.append(el('span',duration(item.duration),'duration'));const info=el('div',undefined,'item-info');const title=el('div',item.title,'item-title');title.dataset.biliVideo=(item.url||'').match(/\/(BV[0-9A-Za-z]+)/)?.[1]||'';title.dataset.biliBaseFull=item.title;info.append(title,el('div',item.unavailable?'视频已失效或暂不可用':item.author,'subtle'));node.append(cover,info);return node;}
 function userRow(item){const node=link('','https://space.bilibili.com/'+item.mid+'/','user-row'),info=el('div',undefined,'item-info');node.append(image(item.face,'avatar'));info.append(el('div',item.name,'item-title'),el('div',item.sign,'subtle'));node.append(info);return node;}
 const moduleLabels=[['history','观看历史'],['later','稍后再看'],['favorites','我的收藏'],['subscriptions','我的订阅']];
 const moduleKey='bili-mobile-me-modules';
 let hiddenModules=new Set(),homePage=null;
 function readModules(value){
  return new Set(Array.isArray(value)?value.filter(id=>moduleLabels.some(([key])=>key===id)):[]);
 }
 try{hiddenModules=readModules(JSON.parse(localStorage.getItem(moduleKey)||'[]'));}catch{}
 const modulesReady=globalThis.chrome?.storage?.local.get(moduleKey).then(result=>{
  if(Array.isArray(result[moduleKey]))hiddenModules=readModules(result[moduleKey]);
 }).catch(()=>{});
 globalThis.chrome?.storage?.onChanged.addListener((changes,area)=>{
  if(area!=='local'||!changes[moduleKey])return;
  const next=readModules(changes[moduleKey].newValue);
  if(next.size===hiddenModules.size&&[...next].every(id=>hiddenModules.has(id)))return;
  hiddenModules=next;
  try{localStorage.setItem(moduleKey,JSON.stringify([...next]));}catch{}
  for(const input of settingsDialog.querySelectorAll('input[data-module]'))input.checked=!next.has(input.dataset.module);
  renderHomeModules();
 });
 function saveModules(){
  const keys=[...hiddenModules];
  try{localStorage.setItem(moduleKey,JSON.stringify(keys));}catch{}
  globalThis.chrome?.storage?.local.set({[moduleKey]:keys}).catch(()=>{});
 }
 function openSettings(){
  const title=el('h2','我的设置');
  title.id='mine-settings-title';
  settingsDialog.replaceChildren(title);
  for(const [id,label] of moduleLabels){
   const row=el('label',label),toggle=el('input');
   toggle.type='checkbox';
   toggle.checked=!hiddenModules.has(id);
   toggle.dataset.module=id;
   toggle.setAttribute('aria-label','显示'+label);
   toggle.onchange=()=>{
    if(toggle.checked)hiddenModules.delete(id);
    else hiddenModules.add(id);
    saveModules();
    renderHomeModules();
   };
   row.append(toggle);
   settingsDialog.append(row);
  }
  settingsDialog.append(button('完成',()=>settingsDialog.close(),'primary'));
  settingsDialog.showModal();
 }
 function renderHomeModules(){
  const page=homePage;
  if(!page||page.token!==epoch)return;
  const visible=moduleLabels.filter(([id])=>!hiddenModules.has(id));
  page.quick.replaceChildren();
  page.quick.hidden=visible.length===0;
  if(visible.length)page.quick.style.setProperty('--module-count',visible.length);
  for(const [id,label] of visible){
   const node=button('',()=>go(id==='favorites'?'folders':id));
   node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
   node.append(el('span',label));
   page.quick.append(node);
  }
  if(hiddenModules.has('favorites')){
   page.folders?.remove();
   page.folders=null;
  }else if(!page.folders){
   const section=el('section');
   section.dataset.module='favorites';
   page.folders=section;
   content.append(section);
   const {data,token}=page;
   void showFolders(section,token,data.folders,data.account.mid,true,data.foldersError);
  }
 }
 function profileRow(data){
  const row=el('div',undefined,'profile-row'),profile=el('div',undefined,'profile'),info=el('div',undefined,'profile-info');
  const line=el('div',undefined,'name-line'),name=el('span',account.name,'name');
  name.title=account.name;
  line.append(name);
  if(account.level!==null)line.append(el('span','LV'+account.level,'level'));
  info.append(line);
  const experience='经验 '+number(account.experience)+(account.nextExperience!==null?'/'+number(account.nextExperience):'');
  const experienceLabel=el('div','经验 '+number(account.experience),'profile-meta');
  experienceLabel.title=experience;
  info.append(experienceLabel,el('div','硬币 '+number(account.coins),'profile-meta'));
  if(account.nextExperience>0&&account.experience!==null){
   const progress=el('progress');
   progress.max=account.nextExperience;progress.value=account.experience;progress.setAttribute('aria-label',experience);
   info.append(progress);
  }
  const space='https://space.bilibili.com/'+account.mid+'/';
  const avatar=link('',space,'space-link');
  avatar.setAttribute('aria-label','打开个人空间');
  avatar.append(account.face?image(account.face,'avatar'):el('div','○','avatar avatar-fallback'));
  profile.append(avatar,info);
  const stats=el('div',undefined,'stats');
  for(const [key,label] of [['dynamic','动态'],['following','关注'],['fans','粉丝']]){
   const node=key==='dynamic'?link('',space+'dynamic','stat'):button('',()=>go(key),'stat');
   node.append(el('strong',number(data.stats?.[key])),el('span',label));
   stats.append(node);
  }
  row.append(profile,stats);
  return row;
 }
 async function home(token){
  heading.textContent='我的';
  content.replaceChildren(el('div','正在读取个人中心…','empty'));
  try{
   await modulesReady;
   if(token!==epoch)return;
   const data=await request('summary',{includeFolders:!hiddenModules.has('favorites')});
   if(token!==epoch)return;
   if(!data.loggedIn){login();return;}
   account=data.account;
   const quick=el('div',undefined,'quick');
   homePage={token,data,quick,folders:null};
   content.replaceChildren(profileRow(data),quick);
   if(data.statsError){
    const note=el('p','暂未读取统计数据 ','note');
    note.append(button('重试',()=>route(true),'retry'));
    content.append(note);
   }
   renderHomeModules();
  }catch(error){if(token===epoch)failure(error,()=>route(true));}
 }
 const folderActivity=new Map();
 function pinnedFolders(mid){
  try{
   const data=JSON.parse(localStorage.getItem('bili-mobile-pinned-folders:'+mid)||'[]');
   if(Array.isArray(data))return new Set(data.filter(id=>typeof id==='string'&&/^\d{1,20}$/.test(id)));
  }catch{}
  return new Set();
 }
 async function showFolders(section,token,first,mid,homeView=false,failed=false){
  const current=()=>token===epoch&&section.isConnected;
  const title=el('div',undefined,'section-heading'), label=el('h2','我的收藏');
  title.append(label);
  if(homeView)section.append(title);
  const status=el('div',undefined,'note'),grid=el('div',undefined,'grid');
  status.setAttribute('role','status');
  section.append(status,grid);
  const fail=message=>{
   status.textContent=message;
   status.append(document.createTextNode(' '),button('重试',()=>route(true),'retry'));
  };
  if(failed){fail('收藏夹暂未读取');return;}
  status.textContent='正在读取收藏夹…';
  const items=new Map(),tiles=new Map();
  let pins,storageKey;
  function render(){
   const updated=item=>item.mediaCount===0?0:(folderActivity.get(mid+':'+item.id)?.time??item.modifiedAt??item.createdAt??0);
   const rank=item=>item.isDefault?0:pins.has(item.id)?1:2;
   const ordered=[...items.values()].sort((a,b)=>rank(a)-rank(b)||updated(b)-updated(a));
   for(const [index,item] of ordered.entries()){
    let tile=tiles.get(item.id);
    if(!tile){
     tile=el('article',undefined,'folder-tile');
     tile.dataset.folderId=item.id;
     tiles.set(item.id,tile);
     tile.append(folderCard(item));
     if(!item.isDefault){
      const pin=button('',()=>{
       const next=new Set(pins);
       if(next.has(item.id))next.delete(item.id);else next.add(item.id);
       try{localStorage.setItem(storageKey,JSON.stringify([...next]));}
       catch{status.textContent='置顶设置未能保存，请重试。';return;}
       pins=next;
       render();
       pin.focus({preventScroll:true});
      },'folder-pin');
      tile.append(pin);
     }
    }
    const pin=tile.querySelector('.folder-pin');
    if(pin){
     const pinned=pins.has(item.id);
     pin.textContent=pinned?'已置顶':'置顶';
     pin.setAttribute('aria-pressed',String(pinned));
     pin.setAttribute('aria-label',(pinned?'取消置顶 ':'置顶 ')+item.title);
    }
    const current=grid.children[index];
    if(current!==tile)grid.insertBefore(tile,current||null);
   }
  }
  try{
   let page=first||await request('folders',{page:1});
   if(!current())return;
   mid=mid||page.mid;
   pins=pinnedFolders(mid);
   storageKey='bili-mobile-pinned-folders:'+mid;
   const total=page.total;
   for(;;){
    const previousSize=items.size;
    for(const item of page.items)items.set(item.id,item);
    if(page.hasMore&&items.size===previousSize)throw Error('收藏夹分页没有返回新项目');
    if(!page.hasMore)break;
    const nextPage=page.page+1;
    page=await request('folders',{page:nextPage});
    if(!current())return;
    if(page.mid!==mid){const error=Error('登录账号已变化，请重新进入个人中心');error.code='account-changed';throw error;}
    if(page.page!==nextPage||!page.items.length)throw Error('收藏夹列表未完整返回');
   }
   if(total!==null&&total!==undefined&&items.size<total)throw Error('收藏夹列表未完整返回');
   label.textContent='我的收藏 '+number(items.size);
   if(!items.size){status.textContent='还没有收藏夹';return;}
   render();
   const missing=[...items.values()].filter(item=>{
    if(item.isDefault||item.mediaCount===0)return false;
    const cached=folderActivity.get(mid+':'+item.id);
    if(cached&&cached.count===item.mediaCount&&Date.now()-cached.checkedAt<60000)return false;
    folderActivity.delete(mid+':'+item.id);
    return true;
   });
   status.textContent=missing.length?'正在更新收藏时间…':'';
   let incomplete=false;
   for(let i=0;i<missing.length;i+=4){
    const batch=missing.slice(i,i+4);
    const data=await request('folderActivity',{folderIds:batch.map(item=>item.id)});
    if(!current())return;
    if(data.mid!==mid){const error=Error('登录账号已变化，请刷新个人中心');error.code='account-changed';throw error;}
    for(const item of batch){
     const time=data.activity[item.id];
     if(time===null||time===undefined)incomplete=true;
     else folderActivity.set(mid+':'+item.id,{time,count:item.mediaCount,checkedAt:Date.now()});
    }
   }
   render();
   if(incomplete)fail('部分收藏时间暂未读取');else status.textContent=homeView?'':'共 '+number(items.size)+' 个收藏夹';
  }catch(error){
   if(!current())return;
   if(error.code==='auth'||error.code==='account-changed'){failure(error,()=>route(true));return;}
   if(items.size&&pins)render();
   fail('收藏夹暂未完整更新');
  }
 }
 const queueKey='bili-mobile-folder-queue';
 const queuePath=pathname=>globalThis.BiliVideoRoute?.pathKey(pathname)??pathname?.match(/^\/(video\/(?:BV[A-Za-z0-9]+|av\d+))\/?$/)?.[1];
 function queueItem(item){
  if(item?.unavailable||!item?.url)return null;
  try{
   const url=globalThis.BiliVideoRoute?.canonicalURL(item.url)||new URL(item.url,location.origin);
   if(url.origin===location.origin&&queuePath(url.pathname))
    return {url:url.pathname,title:String(item.title||'视频')};
  }catch{}
  return null;
 }
 function folderItemUrl(queue,index){
  const item=queueItem(queue.items[index]);
  if(!item)throw Error('这个视频无法播放');
  const url=new URL(item.url,location.origin);
  url.searchParams.set('bili_folder_play',queue.id+':'+index);
  return url;
 }
 function playFolderItem(queue,index){
  const url=folderItemUrl(queue,index);
  sessionStorage.setItem(queueKey,JSON.stringify(queue));
  location.assign(url);
 }
 function openFolderPlayer(){
  const marker=new URLSearchParams(location.search).get('bili_folder_play');
  if(!marker)return;
  let queue;
  try{queue=JSON.parse(sessionStorage.getItem(queueKey));}catch{return;}
  const [key,rawIndex]=marker.split(':'),index=Number(rawIndex);
  const drawer=globalThis.BiliMobileEpisodeDrawer;
  if(!drawer||!queue||queue.id!==key||!Array.isArray(queue.items)||!/^\d+$/.test(rawIndex))return;
  const activeItem=queueItem(queue.items[index]);
  if(!activeItem||queuePath(activeItem.url)!==queuePath(location.pathname))return;
  const bar=el('section');
  bar.id='bili-mobile-folder-player';
  bar.setAttribute('aria-label','收藏夹连播');
  const html=document.documentElement;
  const queueTitle=String(queue.title||'收藏夹');
  html.style.setProperty('--bili-folder-start-label',JSON.stringify(queueTitle.replace(/[\u0000-\u001f\u007f]+/g,' ')));
  html.setAttribute('data-bili-folder-playback','');
  const status=el('small','','bili-episode-status');
  status.setAttribute('role','status');
  const previous=button('‹',()=>advance(-1),'bili-episode-card bili-episode-step');
  previous.setAttribute('aria-label','上一条');
  const next=button('›',()=>advance(1),'bili-episode-card bili-episode-step');
  next.setAttribute('aria-label','下一条');
  const back=new URL('/',location.origin);
  back.hash=prefix+'/folder/'+queue.folderId;
  function episode(item,position){
   return {title:item.title,selected:position===index,href:folderItemUrl(queue,position).href,activate:()=>advance(1,position)};
  }
  const group={
   title:queueTitle,episodes:queue.items.map(episode),back:back.href,
   related:()=>drawer.videoGroups(),
   hasMore:()=>queue.hasMore,more:loadMore,
   total:()=>queue.hasMore?(queue.total??queue.items.length+'+'):queue.items.length,
   summary:()=>queue.hasMore?'已载入 '+queue.items.length+(queue.total===null||queue.total===undefined?' 条':' / '+queue.total+' 条'):'共 '+queue.items.length+' 条'
  };
  const {block,refresh}=drawer.createGroup(group,[previous,next]);
  bar.append(block,status);
  const checks=new Map();
  let advancing=false,leaving=false,pageLoad=null,video=null,attachFrame=0;
  function updateButtons(){
   previous.disabled=advancing||leaving||index===0;
   next.disabled=advancing||leaving||(index+1>=queue.items.length&&!queue.hasMore);
  }
  updateButtons();
  function loadMore(){
   if(pageLoad)return pageLoad;
   pageLoad=(async()=>{
    const known=new Set(queue.items.map(item=>item.url)),first=queue.items.length;
    while(queue.hasMore&&queue.items.length===first){
     const page=await request('folder',{page:queue.page,folderId:queue.folderId});
     if(queue.mid&&String(page.mid)!==queue.mid)throw Error('账号已切换，请重新打开收藏夹');
     for(const item of page.items.map(queueItem).filter(Boolean)){
      if(known.has(item.url))continue;
      known.add(item.url);
      const position=queue.items.push(item)-1;
      group.episodes.push(episode(item,position));
     }
     queue.page++;
     queue.hasMore=!!page.hasMore&&queue.page<=500;
    }
    sessionStorage.setItem(queueKey,JSON.stringify(queue));
    refresh();
    updateButtons();
   })().finally(()=>{pageLoad=null;});
   return pageLoad;
  }
  function check(position){
   const item=queue.items[position];
   if(!item)return;
   if(!checks.has(position)){
    const videoId=queuePath(item.url)?.split('/')[1];
    const result=request('folderVideoStatus',{video:videoId}).then(result=>!result.unavailable,()=>{
     checks.delete(position);
     throw Error('暂时无法确认视频状态，轻点箭头重试');
    });
    checks.set(position,result);
   }
   return checks.get(position);
  }
  async function advance(direction,target=index+direction){
   if(advancing||leaving||target<0)return;
   advancing=true;
   status.textContent='';
   updateButtons();
   try{
    while(target>=0){
     if(target===index){target+=direction;continue;}
     if(target>=queue.items.length){
      if(!queue.hasMore)break;
      status.textContent='正在读取更多收藏…';
      await loadMore();
      continue;
     }
     if(await check(target)){
      playFolderItem(queue,target);
      leaving=true;
      return;
     }
     target+=direction;
    }
    status.textContent=direction>0?'后面没有可播放的视频':'前面没有可播放的视频';
   }catch(error){status.textContent=error.message;}
   finally{advancing=false;updateButtons();}
  }
  function playing(event){
   if(event.target!==video)return;
   if(status.textContent==='轻点播放后继续')status.textContent='';
   if(index+1<queue.items.length)check(index+1).catch(()=>{});
   else if(queue.hasMore)loadMore().then(()=>check(index+1)).catch(()=>{});
  }
  function attach(){
   if(globalThis.BiliVideoHydration?.pending())return;
   const container=document.querySelector('.video-container-v1');
   const toolbar=container?.querySelector('.video-toolbar-container');
   if(toolbar&&!bar.isConnected&&!container.hasAttribute('data-bili-comments-preload'))toolbar.after(bar);
   const current=container?.querySelector('.player-wrap .bpx-player-container video');
   if(current&&current!==video){
    video=current;
    const resume=()=>{
     if(current!==video||!current.isConnected)return;
     if(!current.paused){playing({target:current});return;}
     current.play().catch(error=>{
      if(error.name==='NotAllowedError'&&current===video&&current.paused)status.textContent='轻点播放后继续';
     });
    };
    if(current.readyState>=2)resume();
    else current.addEventListener('canplay',resume,{once:true});
   }
  }
  window.addEventListener('playing',playing,true);
  document.addEventListener('bili-mobile-panel-settled',attach);
  window.addEventListener('ended',event=>{
   if(event.target!==video||!video?.isConnected||!video.ended)return;
   event.stopImmediatePropagation();
   advance(1);
  },true);
  window.addEventListener('pageshow',event=>{
   if(event.persisted){leaving=false;updateButtons();}
  });
  new MutationObserver(()=>{
   if(attachFrame||(bar.isConnected&&video?.isConnected))return;
   attachFrame=requestAnimationFrame(()=>{attachFrame=0;attach();});
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  attach();
 }
 openFolderPlayer();
 async function listView(state,token){const titles={folders:'我的收藏',folder:'收藏夹',season:'订阅合集',subscriptions:'我的订阅',later:'稍后再看',history:'观看历史',following:'我的关注',fans:'我的粉丝'};heading.textContent=titles[state.view];content.replaceChildren();const countLabel=el('p','正在读取…','note'),list=el('div',undefined,state.view==='subscriptions'?'grid':'list'),more=button('加载更多',()=>load(),'more');more.hidden=true;content.append(countLabel,list,more);let page=1,cursor=null,loading=false,shown=0,hasMore=false,total=null;const seen=new Set(),items=[];
  const play=button("从头连播",()=>startQueue(0),"primary");
  if(state.view==="folder"){play.disabled=true;countLabel.after(play);}
  function startQueue(index){
   try{playFolderItem({id:crypto.randomUUID(),title:heading.textContent,folderId:state.folderId,mid:String(account?.mid||""),items,page,hasMore,total},index);}
   catch(error){countLabel.textContent=error.message;}
  }
  async function load(){if(loading||token!==epoch)return;loading=true;more.disabled=true;more.textContent='正在加载…';try{const data=await request(state.view,{page,folderId:state.folderId,cursor});if(token!==epoch)return;if(data.title)heading.textContent=data.title;if(!account)account={mid:data.mid};for(const item of data.items){const itemKey=item.key||item.id||item.mid;if(itemKey&&seen.has(itemKey))continue;if(itemKey)seen.add(itemKey);const row=state.view==='subscriptions'?folderCard(item):['following','fans'].includes(state.view)?userRow(item):videoRow(item);
   const entry=state.view==='folder'&&queueItem(item);
   if(entry){const index=items.length;items.push(entry);row.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();startQueue(index);});}
   list.append(row);shown++;}total=data.total??null;countLabel.textContent=total!==null?'共 '+number(total)+' 项':'已显示 '+number(shown)+' 项';if(!shown)list.append(el('div','这里暂时没有内容','empty'));hasMore=!!data.hasMore;play.disabled=items.length===0;more.hidden=!hasMore;more.textContent='加载更多';cursor=data.cursor||null;page++;}catch(e){if(token!==epoch)return;if(e.code==='auth'||e.code==='account-changed'){account=null;failure(e,()=>route(true));return;}if(!shown){failure(e,()=>route(true));}else{countLabel.textContent='加载更多失败：'+e.message;more.hidden=false;more.textContent='重试加载更多';}}finally{loading=false;more.disabled=false;}}
  await load();
 }
 function geometry(){const u=String(Math.max(.5,Math.min(4,(window.visualViewport?.width||innerWidth)/(window.screen?.width||innerWidth))));host.style.setProperty('--u',u);}
 function route(force=false){const state=currentRoute(),nextKey=state?state.view+'/'+state.folderId:'';if(!force&&nextKey===routeKey)return;routeKey=nextKey;epoch++;homePage=null;settingsButton.hidden=state?.view!=='home';if(settingsButton.hidden&&settingsDialog.open)settingsDialog.close();host.hidden=!state;host.toggleAttribute('data-collection-page',['folders','folder','season','subscriptions'].includes(state?.view));document.documentElement.toggleAttribute('data-bili-mobile-me',!!state);const nav=document.getElementById('bili-mobile-web-nav'),mine=nav?.querySelector('[data-mobile-me]');if(!state){if(opened){mine?.removeAttribute('aria-current');if(previousCurrent?.isConnected&&!document.documentElement.hasAttribute('data-mobile-app-active'))previousCurrent.setAttribute('aria-current','page');}opened=false;return;}if(!opened){previousCurrent=nav?.querySelector('[aria-current]');previousCurrent?.removeAttribute('aria-current');}opened=true;for(const a of nav?.children||[])a.removeAttribute('aria-current');const selected=state.view==='history'?nav?.querySelector('[data-mobile-nav=history]'):mine;selected?.setAttribute('aria-current','page');geometry();screenView.scrollTop=0;if(state.view==='offline'){heading.textContent='离线缓存';content.replaceChildren(el('p','浏览器版目前没有接入离线缓存。收藏夹和稍后再看可保存视频入口，但不代表视频已下载。','note'),button('查看稍后再看',()=>go('later'),'primary'));return;}if(state.view==='home')home(epoch);else if(state.view==='folders'){heading.textContent='我的收藏';content.replaceChildren();showFolders(content,epoch);}else listView(state,epoch);}
 root.querySelector('.back').onclick=back;
 settingsButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#151b1f"/><circle cx="16" cy="12" r="2" fill="#151b1f"/><circle cx="10" cy="18" r="2" fill="#151b1f"/></svg>';
 settingsButton.onclick=async()=>{await modulesReady;if(currentRoute()?.view==='home'&&!settingsDialog.open)openSettings();};
 settingsDialog.addEventListener('click',event=>{if(event.target===settingsDialog){const box=settingsDialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)settingsDialog.close();}});
 function install(){const nav=document.getElementById('bili-mobile-web-nav');if(!nav)return;if(!nav.querySelector('[data-mobile-me]')){const a=link('','#bili-mobile-me');a.dataset.mobileMe='true';const icon=el('span');icon.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/></svg>';a.append(icon,document.createTextNode('我的'));a.onclick=e=>{e.preventDefault();go();};nav.append(a);}if(currentRoute()&&!opened)route(true);}
 const style=el('style');style.textContent='html[data-bili-mobile-me] body{overflow:hidden!important}html[data-bili-mobile-me] #bili-language-external,html[data-bili-mobile-me] #bili-dual-native{display:none!important}';document.documentElement.append(style);let installTimer=0;new MutationObserver(()=>{if(!installTimer)installTimer=setTimeout(()=>{installTimer=0;install();},150);}).observe(document.documentElement,{childList:true,subtree:true});window.addEventListener('hashchange',()=>route());window.addEventListener('popstate',()=>route());window.addEventListener('pageshow',e=>{if(e.persisted&&currentRoute())route(true);});window.addEventListener('resize',geometry);window.visualViewport?.addEventListener('resize',geometry);install();if(!opened)route(true);
})();





