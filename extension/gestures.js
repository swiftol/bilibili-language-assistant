// Hold + drag menus, implemented independently; design references are in README.
(()=>{
 if(document.getElementById('bili-gesture-host'))return;
 const host=document.createElement('div');host.id='bili-gesture-host';host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';
 const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>:host{font:13px system-ui;color:#eff8ff}#menu{position:fixed;inset:0;pointer-events:none}#menu[hidden],#toast[hidden]{display:none}svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.item{position:fixed;box-sizing:border-box;width:100px;min-height:44px;padding:8px;border:1px solid #73918c;background:#13252df5;color:#eff8ff;border-radius:13px;text-align:center;font:13px system-ui;line-height:1.35;box-shadow:0 5px 18px #0005;pointer-events:none;overflow-wrap:anywhere;transition:background .08s,box-shadow .08s}.item[data-saved=true]{background:#16564af5;border-color:#71e3c3;color:#e9fff8}.item[data-saved=false]{background:#303844f5;border-color:#a5afbf;color:#eef2f7}.item[aria-current=true]{background:#71e3c3;color:#10212a;border-color:#d0fff1;box-shadow:0 0 0 3px #71e3c34d}.item small{display:block;font-size:10px;opacity:.8;margin-top:3px}.hub{position:fixed;width:80px;height:80px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:8px;background:#13252df5;border:1px solid #73918c;border-radius:50%;transform:translate(-50%,-50%);text-align:center;white-space:pre-line;font-size:11px;line-height:1.5;text-shadow:0 1px 4px #000}#toast{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);max-width:75vw;padding:10px 16px;border-radius:10px;background:#14262ef5;border:1px solid #71e3c3;color:#eff8ff;box-shadow:0 6px 28px #0006;font-size:14px}</style><div id="menu" hidden role="menu" aria-label="拖动快捷菜单"></div><div id="toast" hidden role="status" aria-live="polite"></div>`;
 const menu=root.querySelector('#menu'),notice=root.querySelector('#toast');
 const audioProfiles=[['ja','中日','日'],['en','中英','英']];
 const audioSelector='#bili-language-player-button,[data-bili-audio-quick]';
 const favoriteSelector='#arc_toolbar_report .video-fav,.video-toolbar-left .video-fav,.video-toolbar .video-fav,.video-fav.video-toolbar-left-item';
 const touchStyle=document.createElement('style');
 const homeWheelSize=188,homeDragLimit=150;
 const fullCircle=2*Math.PI,notchGap=Math.PI/4;
 function sectors(g,ring){
  const angle=ring.rotation*Math.PI/180;
  const step=(fullCircle-(g.notch?notchGap:0))/ring.count;
  return g.notch?{start:Math.PI/2+notchGap/2+step/2,step,shift:Math.round(angle/fullCircle*ring.count)%ring.count}:{start:-Math.PI/2+angle,step,shift:0};
 }
 function slotAngle(g,ring,slot){
  const {start,step,shift}=sectors(g,ring);
  return start+((slot+shift)%ring.count)*step;
 }
 touchStyle.id='bili-favorite-touch-gesture';
 touchStyle.textContent=`
  :is(${favoriteSelector}){touch-action:none!important;user-select:none!important;-webkit-touch-callout:none!important}
  html[data-bili-mobile-layout="1"] :is(${favoriteSelector}){touch-action:pan-y!important}
 `;
 document.documentElement.append(touchStyle);
 let gesture=null,lastRelease=null,blockedPointer=null,toastTimer,cache=null,loading=null,currentRoute,requestNumber=0,quickAudioUntil=0;
 const requests=new Map(),route=()=>location.pathname+location.search,bvid=()=>location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||globalThis.BiliWatchLaterRoute?.videoId()||'';
 const contextKey=()=>route()+'|'+bvid();currentRoute=contextKey();
 const stop=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
 function mount(){const parent=document.fullscreenElement||document.documentElement;if(host.parentElement!==parent)parent.append(host);}
 function toast(text){mount();notice.textContent=text;notice.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.hidden=true,3800);}
 function targetFor(source){
  const controls=source.closest('[data-bili-card-actions]');
  return {route:route(),bvid:BiliVideoCardContext.videoId(controls?.closest(BiliVideoCardContext.cardSelector)),cardKey:controls?.id};
 }
 function stillCurrent(target){
  return target.cardKey?target.route===route()&&BiliVideoCardContext.matches(target.cardKey,target.bvid):target.context===contextKey();
 }
 function request(action,extra={},target={route:route(),bvid:bvid(),context:contextKey()}){if(!target.bvid||!stillCurrent(target))return Promise.reject(Error('当前视频尚未就绪'));return new Promise((resolve,reject)=>{const id=Date.now()+'-'+(++requestNumber),r={...extra,id,action,bvid:target.bvid,route:target.route,cardKey:target.cardKey};const timer=setTimeout(()=>{requests.delete(id);reject(Error('请求超时，请重试'));},35000);requests.set(id,{resolve,reject,timer,target});document.dispatchEvent(new CustomEvent('bili-gesture-request',{detail:JSON.stringify(r)}));});}
 document.addEventListener('bili-gesture-result',e=>{let r;try{r=JSON.parse(e.detail);}catch{return;}const job=requests.get(r.id);if(!job)return;clearTimeout(job.timer);requests.delete(r.id);if(!stillCurrent(job.target))job.reject(Error('视频已切换'));else if(r.ok)job.resolve(r.data);else job.reject(Error(r.message||'操作失败'));});
 async function getFolders(force=false,target){if(target?.cardKey){const data=await request('folders',{},target);await rememberAccount(data);return data;}if(!force&&cache?.context===contextKey()&&Date.now()-cache.time<30000)return cache.data;const key=contextKey();if(!force&&loading?.context===key)return loading.task;const task=request('folders').then(async data=>{if(contextKey()!==key)throw Error('视频已切换');cache={context:key,time:Date.now(),data};await rememberAccount(data);if(contextKey()!==key)throw Error('视频已切换');renderSettings(data);return data;});loading={context:key,task};try{return await task;}finally{if(loading?.task===task)loading=null;}}
 function preferences(mid){try{return JSON.parse(localStorage.getItem('bili-favorite-wheel:'+mid)||'{}');}catch{return {};}}
 function configFor(data){return BiliWheelConfig.normalize(preferences(data.mid),data.folders);}
 function favorites(data){return BiliWheelConfig.assignments(configFor(data),data.folders);}
 function selectAt(g,x,y){const travel=Math.hypot(x-g.start.x,y-g.start.y);if(!g.items.length||travel<28)return -1;
  const dx=x-g.center.x,dy=y-g.center.y,distance=Math.hypot(dx,dy);
  if(g.kind==='favorite'){
   const notch=g.items.findIndex(item=>{
    if(item.action!=='block-uploader')return false;
    const box=item.node.getBoundingClientRect();
    return x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
   });
   if(notch>=0)return notch;
   if(g.compact&&travel>homeDragLimit)return -1;
   const ring=g.rings?.find(r=>distance>=r.inner&&distance<=r.outer);
   if(!ring?.count)return -1;
   const {start,step,shift}=sectors(g,ring);
   const angle=((Math.atan2(dy,dx)-start+step/2)%fullCircle+fullCircle)%fullCircle;
   const sector=angle/step,position=Math.floor(sector);
   if(position>=ring.count||g.compact&&Math.abs(sector-position-.5)>.48)return -1;
   const slot=(position-shift+ring.count)%ring.count;
   return g.items.findIndex(item=>item.layerIndex===ring.index&&item.slotIndex===slot);
  }
  const hit=g.items.findIndex(item=>{const r=item.node.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});if(hit>=0)return hit;if(dy>-32||distance>240)return -1;return dx<-45?0:dx>45?2:1;
 }
 function highlight(g,x,y){const index=selectAt(g,x,y);g.selected=index;g.items.forEach((item,i)=>{item.node.setAttribute('aria-current',String(i===index));item.path?.setAttribute('stroke',i===index?'#71e3c3':'#78968f');item.path?.setAttribute('fill',g.kind==='favorite'?(i===index?'#58d8ba99':item.saved?'#16564ae8':'#303844e8'):'none');});}
 function audioItems(){
  let ears;
  try{ears=JSON.parse(localStorage.getItem('bili-dual-ear-slots')||'null');}catch{}
  const pairs=audioProfiles.map(([id,title,lang],column)=>({
   id,title,column,profile:id,
   note:ears?.left==='original'&&ears.right===id?'左原声 / 右'+lang:'左'+lang+' / 右原声'
  }));
  return [...pairs,{id:'original',title:'原声',note:'保留原始立体声',column:2,profile:'original'},
   ...pairs.map(pair=>({id:pair.id+'-swap',title:pair.title+'：切换双耳',profile:pair.id,swap:true}))];
 }
 function draw(g,items){
  if(gesture!==g||!g.active)return;mount();menu.replaceChildren();menu.hidden=false;g.items=[];g.dragLimit=homeDragLimit;
  let layout;
  if(g.kind==='favorite'&&g.config){
   const width=g.compact?Math.min(homeWheelSize,innerWidth):innerWidth;
   const height=g.compact?Math.min(homeWheelSize,innerHeight):innerHeight;
   layout=BiliWheelConfig.geometry(g.config,width,height,g.layerStart||0);
   g.rings=layout.rings;
  }
  if(layout||g.notch){
   const margin=(layout?.outer||homeWheelSize/2-12)+12;
   g.center={x:Math.max(margin,Math.min(innerWidth-margin,g.start.x)),y:Math.max(margin,Math.min(innerHeight-margin-(g.notch?31:0),g.start.y))};
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);menu.append(svg);
  const hub=document.createElement('div');hub.className='hub';hub.style.left=(g.kind==='audio'?g.start.x:g.center.x)+'px';hub.style.top=(g.kind==='audio'?g.start.y:g.center.y)+'px';hub.textContent=layout?`第 ${layout.rings[0].index+1}–${layout.rings.at(-1).index+1} 层\n${g.config.layers.length>g.config.visibleLayers?'滚轮翻层':g.pinned?'点击收藏夹':'松手确认'}`:items.length?'拖到目标\n松手确认':'正在读取…';menu.append(hub);
  if(g.kind==='audio'&&g.pinned)hub.textContent='选择音轨';
  if(g.compact){
   const size=Math.min(42,(layout?.rings[0]?.inner??22)*2-2);
   Object.assign(hub.style,{width:size+'px',height:size+'px',padding:'0',fontSize:'9px'});
   hub.textContent=size<24?'':layout?'松手':'读取中';
  }
  function wedge(ring,slot,empty){const {step}=sectors(g,ring),angle=slotAngle(g,ring,slot),a=angle-step*.48,b=angle+step*.48,point=(radius,t)=>`${g.center.x+radius*Math.cos(t)} ${g.center.y+radius*Math.sin(t)}`,path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',`M ${point(ring.inner,a)} L ${point(ring.outer,a)} A ${ring.outer} ${ring.outer} 0 ${step>Math.PI?1:0} 1 ${point(ring.outer,b)} L ${point(ring.inner,b)} A ${ring.inner} ${ring.inner} 0 ${step>Math.PI?1:0} 0 ${point(ring.inner,a)} Z`);path.setAttribute('stroke',empty?'#78968f44':'#78968f');path.setAttribute('fill',empty?'#13252d66':'#13252de8');path.setAttribute('stroke-width','1.5');svg.append(path);return path;}
  if(layout)for(const ring of layout.rings)for(let slot=0;slot<ring.count;slot++)if(!items.some(item=>item.layerIndex===ring.index&&item.slotIndex===slot))wedge(ring,slot,true);
  items.forEach(item=>{
   const ring=layout?.rings.find(r=>r.index===item.layerIndex);if(layout&&!ring)return;
   const angle=ring?slotAngle(g,ring,item.slotIndex):0;
   const parent=item.swap?g.items.find(entry=>entry.id===item.profile)?.node.getBoundingClientRect():null;
   const audioWidth=Math.min(100,Math.max(44,(innerWidth-32)/3));
   const x=ring?g.center.x+ring.radius*Math.cos(angle):parent?(parent.left+parent.right)/2:g.center.x+(item.column-1)*(audioWidth+8);
   const y=ring?g.center.y+ring.radius*Math.sin(angle):g.center.y-112;
   const node=document.createElement(g.pinned?'button':'div');if(g.pinned)node.type='button';node.className='item';node.setAttribute('role','menuitem');node.dataset.key=item.id;if(g.kind==='favorite')node.dataset.saved=String(!!item.saved);node.title=item.title;if(item.swap){node.classList.add('ear-swap-item');node.setAttribute('aria-label',item.title);}node.dataset.layerIndex=item.layerIndex??'';node.dataset.slotIndex=item.slotIndex??'';
   const width=ring?Math.max(24,Math.min(100,2*ring.radius*Math.sin(Math.PI/Math.max(2,ring.count))-6)):item.swap?34:audioWidth;node.style.width=width+'px';node.style.minHeight=(layout?Math.max(24,40*layout.scale):item.swap?32:44)+'px';node.style.padding=(layout?Math.max(2,6*layout.scale):item.swap?0:8)+'px';node.style.fontSize=(layout?Math.max(8,12*layout.scale):item.swap?18:13)+'px';node.style.left=Math.max(8,Math.min(innerWidth-width-8,x-width/2))+'px';node.style.top=(parent?parent.bottom+6:Math.max(8,Math.min(innerHeight-50,y-20)))+'px';
   if(g.compact){node.style.top=y+'px';node.style.transform='translateY(-50%)';}
   const title=document.createElement('span');title.textContent=item.swap?'⇄':item.title;title.style.cssText='display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;';node.append(title);const sub=document.createElement('small');sub.textContent=item.note||((g.pinned?'点击':'松手')+(item.saved&&!g.holdOnly?'取消收藏':'收藏'));if(!item.swap&&(!layout||layout.scale>.75&&width>55))node.append(sub);menu.append(node);
   let path;if(ring)path=wedge(ring,item.slotIndex,false);else{path=document.createElementNS('http://www.w3.org/2000/svg','path');const r=node.getBoundingClientRect(),tx=r.left+r.width/2,ty=r.top+r.height/2;path.setAttribute('d',parent?`M ${tx} ${parent.bottom} V ${r.top}`:`M ${g.start.x} ${g.start.y} C ${g.start.x} ${g.start.y-55} ${tx} ${ty+55} ${tx} ${ty}`);path.setAttribute('fill','none');path.setAttribute('stroke','#78968f');path.setAttribute('stroke-width','2');svg.append(path);}g.items.push({...item,node,path});
  });
  if(g.notch){
   const node=document.createElement(g.pinned?'button':'div');
   if(g.pinned)node.type='button';
   node.className='item';node.dataset.wheelAction='block-uploader';node.setAttribute('role','menuitem');
   node.textContent='拉黑 UP 主';
   const edge=layout?.outer||homeWheelSize/2-12;
   Object.assign(node.style,{width:'96px',minHeight:'34px',padding:'6px',fontSize:'12px',left:Math.max(4,Math.min(innerWidth-100,g.center.x-48))+'px',top:Math.min(innerHeight-38,g.center.y+edge+4)+'px'});
   menu.append(node);g.items.push({action:'block-uploader',node});
   const box=node.getBoundingClientRect();
   const dx=Math.max(Math.abs(box.left-g.start.x),Math.abs(box.right-g.start.x));
   const dy=Math.max(Math.abs(box.top-g.start.y),Math.abs(box.bottom-g.start.y));
   g.dragLimit=Math.max(homeDragLimit,Math.hypot(dx,dy)+8);
  }
  if(g.pinned&&layout&&g.config.layers.length>g.config.visibleLayers){
   const layers=document.createElement('div');
   layers.className='wheel-layer-buttons';
   for(const [direction,label] of [[-1,'上一组'],[1,'下一组']]){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.wheelLayer=direction;
    button.textContent=label;
    button.disabled=direction<0?g.layerStart===0:g.layerStart+g.config.visibleLayers>=g.config.layers.length;
    layers.append(button);
   }
   menu.append(layers);
  }
  highlight(g,g.last.x,g.last.y);
 }
 async function activate(g){if(gesture!==g||g.active)return;if(g.kind==='audio')document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('#collapse')?.click();g.active=true;clearTimeout(g.timer);if(!g.pinned)try{g.source.setPointerCapture(g.pointerId);}catch{}
  if(g.kind==='audio'){draw(g,audioItems());return;}
  draw(g,[]);try{const data=await (g.folderTask||getFolders(false,g.target));if(gesture!==g||!stillCurrent(g.target))return;g.data=data;g.mid=data.mid;g.config=configFor(data);g.layerStart=0;
   // A permanent wheel listener suppresses the legacy mousewheel event used by Bilibili.
   if(g.config.layers.length>g.config.visibleLayers)document.addEventListener('wheel',turnWheelLayer,{capture:true,passive:false});
   const list=favorites(data);draw(g,list);if(!list.length&&!g.notch){toast('没有可用的常用收藏夹，请在轮盘设置中选择');cancel();}}catch(error){if(gesture===g&&!g.notch){toast(error.message);cancel();}}
 }
 function cancel(block=true){if(!gesture)return;document.removeEventListener('wheel',turnWheelLayer,true);if(block&&gesture.active&&!gesture.pinned)blockedPointer=gesture.pointerId;if(gesture.source.hasAttribute('data-bili-audio-quick'))gesture.source.setAttribute('aria-expanded','false');menu.removeAttribute('data-pinned');clearTimeout(gesture.timer);gesture=null;menu.hidden=true;}
 async function choose(g,item){
  if(!stillCurrent(g.target))return;
  if(item.action==='block-uploader'){
   toast('正在拉黑 UP 主…');
   try{
    const result=await request('block',{},g.target);
    globalThis.BiliCardActions?.hideBlockedUploader(g.target.bvid,result.mid);
    if(stillCurrent(g.target))toast('已拉黑 '+result.name);
   }catch(error){if(stillCurrent(g.target))toast(error.message);}
   return;
  }
  if(g.kind==='audio'){quickAudioUntil=performance.now()+20000;toast(item.swap?'正在切换双耳…':'正在切换到'+item.title+'…');document.dispatchEvent(new CustomEvent('bili-dual-audio-profile',{detail:JSON.stringify({profile:item.profile,swap:item.swap===true})}));return;}
  const removing=!!item.saved&&!g.holdOnly;toast((removing?'正在取消收藏“':'正在收藏到“')+item.title+'”…');try{const result=await request(removing?'remove':'add',{folderId:item.id,autoDefault:!g.holdOnly&&g.config?.autoDefault!==false,defaultFolderId:g.config?.defaultFolderId||''},g.target);if(!stillCurrent(g.target))return;const prefs=preferences(g.mid);prefs.usage={...prefs.usage,[item.id]:(prefs.usage?.[item.id]||0)+1};localStorage.setItem('bili-favorite-wheel:'+g.mid,JSON.stringify(prefs));if(cache&&!g.target.cardKey)for(const f of cache.data.folders)if((result.savedIds||[item.id]).includes(f.id))f.saved=!removing;if(removing){toast((result.already?'已不在':'已取消收藏')+'“'+result.title+'”');}else{g.source.classList.add('on');toast((result.already?'已经在':'已收藏到')+(result.savedTitles||[result.title]).map(title=>'“'+title+'”').join(' 和 '));}}catch(error){if(stillCurrent(g.target))toast(error.message);}
 }
 globalThis.BiliPanelTheme?.mount(root);
 root.querySelector('style').textContent +=
  '.item,.hub,#toast{background:var(--panel,#101923);color:var(--ink,#edf4fb);border-color:#516674}'+
  '.item[data-saved=true]{background:#17413b;border-color:#83ebce}.item[data-saved=false]{background:#233443;border-color:#75899c}'+
  '.item[aria-current=true]{background:var(--accent,#83ebce);color:#10271f;border-color:#adf8e2}'+
  '.ear-swap-item{display:grid;place-items:center;border-radius:50%;line-height:1}'+
  '#menu[data-pinned]{pointer-events:auto}#menu[data-pinned] .item{pointer-events:auto;cursor:pointer}'+
  '#menu[data-pinned] .item:hover{border-color:#83ebce;background:#17413b}'+
  '.wheel-layer-buttons{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px}.wheel-layer-buttons button{min-height:44px;padding:0 12px;border:1px solid #73918c;border-radius:8px;background:#13252d;color:#eff8ff}.wheel-layer-buttons button:disabled{opacity:.5}';
 function newGesture(source,kind,x,y,card){
  const start={x,y},target=card?targetFor(source):{route:route(),bvid:bvid(),context:contextKey()};
  const compact=card&&Boolean(source.closest('[data-bili-home-card]'));
  const holdOnly=kind==='favorite'&&globalThis.BiliMobileLayouts?.layout==='1';
  const notch=kind==='favorite'&&card&&globalThis.BiliMobileLayouts?.blockNotch!==false;
  const edge=Math.min(166,innerWidth/2);
  const margin=compact?Math.min(homeWheelSize/2,innerWidth/2,innerHeight/2):174;
  const center=kind==='audio'?{x:Math.max(edge,Math.min(innerWidth-edge,x)),y}:
   {x:Math.max(margin,Math.min(innerWidth-margin,x)),y:Math.max(margin,Math.min(innerHeight-margin,y))};
  return {kind,source,start,last:start,target,center,compact,holdOnly,notch,dragLimit:homeDragLimit,active:false,items:[],selected:-1};
 }
 let cardPress;
 menu.addEventListener('click',e=>{
  const g=gesture;
  if(!g?.pinned)return;
  stop(e);
  const layer=e.target.closest('[data-wheel-layer]');
  if(layer){changeWheelLayer(g,Number(layer.dataset.wheelLayer));return;}
  const item=g.items.find(item=>item.node===e.target.closest('.item'))||(g.kind==='favorite'?g.items[selectAt(g,e.clientX,e.clientY)]:null);
  cancel(false);
  if(item)choose(g,item);
 });
 document.addEventListener('click',e=>{
  const audio=e.composedPath().find(node=>node?.hasAttribute?.('data-bili-audio-quick'));
  if(audio&&e.button===0){
   stop(e);
   if(gesture?.pinned&&gesture.source===audio){cancel(false);return;}
   const box=audio.getBoundingClientRect(),g=newGesture(audio,'audio',box.left+box.width/2,box.top+box.height/2,false);
   if(!stillCurrent(g.target))return;
   cancel(false);gesture=g;g.pinned=true;menu.setAttribute('data-pinned','');audio.setAttribute('aria-expanded','true');
   activate(g);g.items[0]?.node.focus({preventScroll:true});
   return;
  }
  if(globalThis.BiliMobileLayouts?.layout==='1'&&e.detail>0&&e.composedPath().some(el=>el?.matches?.(favoriteSelector))){stop(e);return;}
  const source=e.composedPath().find(el=>el?.dataset?.biliCardAction==='favorite');
  if(!source||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  stop(e);
  if(lastRelease&&performance.now()<lastRelease.until&&e.detail>0)return;
  if(e.detail>0&&(globalThis.BiliMobileLayouts?.layout==='1'||source.closest('[data-bili-home-card]')))return;
  if(gesture?.pinned)cancel(false);
  const box=source.getBoundingClientRect(),g=newGesture(source,'favorite',box.left+box.width/2,box.top+box.height/2,true);
  if(cardPress?.source===source){
   if(!stillCurrent(cardPress.target))return;
   g.folderTask=cardPress.folderTask;
  }
  cardPress=null;
  if(!stillCurrent(g.target))return;
  gesture=g;g.pinned=true;menu.setAttribute('data-pinned','');activate(g);
  menu.tabIndex=-1;menu.focus({preventScroll:true});
 },true);
 document.addEventListener('pointerdown',e=>{
  if(gesture?.pinned&&e.composedPath().includes(menu))return;
  cardPress=null;lastRelease=null;blockedPointer=null;if(gesture)cancel(false);if(e.button!==0||e.isPrimary===false)return;
  const path=e.composedPath(),audio=path.find(el=>el?.matches?.(audioSelector));
  const source=audio||path.find(el=>el?.matches?.(favoriteSelector)||el?.dataset?.biliCardAction==='favorite');if(!source)return;
  const card=source.dataset.biliCardAction==='favorite';if(!card&&!audio&&!bvid())return;
  const kind=audio?'audio':'favorite';
  const g=newGesture(source,kind,e.clientX,e.clientY,card);
  if(!stillCurrent(g.target))return;
  if(!g.holdOnly){
   if(!card&&!source.hasAttribute('data-bili-audio-quick'))stop(e);
   try{source.setPointerCapture(e.pointerId);}catch{}
  }
  g.pointerId=e.pointerId;gesture=g;g.timer=setTimeout(()=>activate(g),g.holdOnly?350:240);
  if(card&&!g.holdOnly){
   cardPress=g;g.folderTask=getFolders(false,g.target);g.folderTask.catch(()=>{});
  }else if(!card&&kind==='favorite'){cache=null;if(!g.holdOnly)getFolders().catch(()=>{});}
 },true);
 document.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||e.pointerId!==g.pointerId)return;
  g.last={x:e.clientX,y:e.clientY};
  const travel=Math.hypot(e.clientX-g.start.x,e.clientY-g.start.y);
  if(g.holdOnly&&!g.active&&travel>10){
   cancel(false);cardPress=null;
   return;
  }
  if(g.compact&&travel>g.dragLimit){
   stop(e);cancel();blockedPointer=e.pointerId;cardPress=null;
   return;
  }
  if(!g.active&&!g.holdOnly&&travel>10)activate(g);
  if(g.active){stop(e);highlight(g,e.clientX,e.clientY);}
 },true);
 document.addEventListener('touchmove',e=>{
  if(gesture?.holdOnly&&gesture.active&&!gesture.pinned&&e.touches.length===1&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 document.addEventListener('contextmenu',e=>{
  if(globalThis.BiliMobileLayouts?.layout==='1'&&e.composedPath().some(node=>node?.matches?.(`${favoriteSelector},[data-bili-card-action="favorite"]`)))stop(e);
 },true);
 document.addEventListener('pointerup',e=>{if(blockedPointer===e.pointerId){stop(e);lastRelease={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+600};blockedPointer=null;return;}const g=gesture;if(!g||e.pointerId!==g.pointerId)return;clearTimeout(g.timer);if(!g.active){gesture=null;return;}stop(e);highlight(g,e.clientX,e.clientY);const item=g.items[g.selected];lastRelease={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+600};cancel(false);if(item)choose(g,item);},true);
 for(const type of ['mousedown','mouseup','click','dblclick','contextmenu'])document.addEventListener(type,e=>{if((gesture?.active&&!gesture.pinned)||blockedPointer!==null){stop(e);return;}const r=lastRelease;if(r&&performance.now()<r.until&&Math.abs(e.clientX-r.x)<5&&Math.abs(e.clientY-r.y)<5&&(e.pointerId==null||e.pointerId===r.id))stop(e);},true);
 document.addEventListener('pointercancel',e=>{if(gesture?.pointerId===e.pointerId){stop(e);cancel();}},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture){stop(e);cancel();}},true);window.addEventListener('blur',cancel);window.addEventListener('resize',cancel);window.addEventListener('pagehide',cancel);
 document.addEventListener('bili-dual-audio-status',e=>{if(performance.now()<quickAudioUntil)try{toast(JSON.parse(e.detail).message);}catch{}});
 document.addEventListener('fullscreenchange',()=>{cancel();mount();});
 document.addEventListener('bili-mobile-layout-change',()=>cancel());
 let settings,editor;
 const storageKey=mid=>'bili-wheel-config:'+mid,initializedAccounts=new Set(),configOwner=crypto.randomUUID();let configRevision=0;
 async function rememberAccount(data){if(!globalThis.chrome?.storage?.local)return;const key=storageKey(data.mid);let initial;
  if(!initializedAccounts.has(data.mid)){initializedAccounts.add(data.mid);const before=JSON.stringify(configFor(data)),stored=await chrome.storage.local.get(key);if(stored[key]&&before===JSON.stringify(configFor(data))){const prefs=preferences(data.mid);Object.assign(prefs,BiliWheelConfig.normalize(stored[key],data.folders));localStorage.setItem('bili-favorite-wheel:'+data.mid,JSON.stringify(prefs));}else if(!stored[key])initial=configFor(data);}
  await chrome.storage.local.set({...(initial?{[key]:{...initial,writeOwner:configOwner,writeRevision:++configRevision}}:{}),['bili-wheel-account:'+data.mid]:data,'bili-wheel-last-mid':data.mid});
 }
 async function saveConfig(config,ownerData){const data=cache?.data;if(ownerData&&data?.mid!==ownerData.mid)throw Error('账号已切换，请刷新收藏夹');if(!data)throw Error('请先读取收藏夹');const value=BiliWheelConfig.normalize(config,data.folders),prefs=preferences(data.mid);Object.assign(prefs,value);localStorage.setItem('bili-favorite-wheel:'+data.mid,JSON.stringify(prefs));if(globalThis.chrome?.storage?.local)await chrome.storage.local.set({[storageKey(data.mid)]:{...value,writeOwner:configOwner,writeRevision:++configRevision}});}
 function renderSettings(data){editor?.setData(data);}
 function attachSettings(){
  const section=document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('section');
  if(!section||settings||!globalThis.BiliWheelSettings)return;
  const tab=section.querySelector('[data-player-tab="favorites"]');
  settings=document.createElement('details');
  settings.id='favorite-wheel-settings';
  settings.dataset.playerPane='favorites';
  settings.hidden=tab?.getAttribute('aria-selected')==='false';
  const summary=document.createElement('summary');
  summary.textContent='收藏轮盘设置';
  summary.style.cursor='pointer';
  settings.append(summary);
  section.append(settings);
  editor=BiliWheelSettings.mount(settings,{getFolders,getConfig:configFor,saveConfig,createFolder:values=>request('create-folder',{...values,mid:cache?.data.mid})});
  settings.addEventListener('toggle',()=>{if(settings.open)editor.reload();});
  if(cache)editor.setData(cache.data);
  if(tab&&!settings.hidden)settings.open=true;
 }
 if(globalThis.chrome?.storage?.onChanged)chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;for(const [key,change]of Object.entries(changes)){const match=key.match(/^bili-wheel-config:(\d+)$/),value=change.newValue;if(!match||!value||value.writeOwner===configOwner)continue;const mid=match[1],normalized=BiliWheelConfig.normalize(value,cache?.data.mid===mid?cache.data.folders:[]),prefs=preferences(mid);if(JSON.stringify(BiliWheelConfig.normalize(prefs))===JSON.stringify(normalized))continue;Object.assign(prefs,normalized);localStorage.setItem('bili-favorite-wheel:'+mid,JSON.stringify(prefs));if(cache?.data.mid===mid)editor?.refreshConfig();}});
 if(globalThis.chrome?.runtime?.onMessage)chrome.runtime.onMessage.addListener((message,sender,reply)=>{if(message?.type==='bili-wheel-create-folder'){request('create-folder',{...message.values,mid:message.mid}).then(data=>reply({ok:true,data}),error=>reply({ok:false,error:error.message}));return true;}if(message?.type==='bili-wheel-context'){getFolders(message.refresh===true).then(data=>reply({ok:true,data,config:configFor(data)}),error=>reply({ok:false,error:error.message}));return true;}if(message?.type==='bili-open-external-panel'){document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',settings:true})}));reply({ok:true});}});
 function turnWheelLayer(e){
  const g=gesture;
  if(!g?.active||!g.data)return;
  stop(e);
  changeWheelLayer(g,e.deltaY>0?1:-1);
 }
 function changeWheelLayer(g,direction){
  const size=g.config.visibleLayers;
  const last=Math.floor((g.config.layers.length-1)/size)*size;
  g.layerStart=Math.max(0,Math.min(last,(g.layerStart||0)+direction*size));
  draw(g,favorites(g.data));
 }
 document.addEventListener('pointerover',e=>{if(bvid()&&e.target.closest?.(favoriteSelector)&&(!cache||Date.now()-cache.time>30000))getFolders().catch(()=>{});},true);
 function syncContext(){
  const next=contextKey();
  if(currentRoute===next)return;
  currentRoute=next;
  if(gesture&&!stillCurrent(gesture.target))cancel();
  if(cache?.context!==next)cache=null;
  if(loading?.context!==next)loading=null;
  notice.hidden=true;
 }
 window.navigation?.addEventListener('currententrychange',syncContext);
 window.addEventListener('popstate',syncContext);
 window.addEventListener('pageshow',syncContext);
 document.addEventListener('bili-dual-ready',attachSettings);
 mount();attachSettings();
})();
