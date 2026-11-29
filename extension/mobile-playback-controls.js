(()=>{
 if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
 const style=document.createElement('style');
 style.textContent=`
 html[data-bili-fast-full],html[data-bili-fast-full] body{overflow:hidden!important;overscroll-behavior:none!important}
 html[data-bili-fast-full]{
  --bili-fast-width:100dvw;--bili-fast-height:100dvh;--bili-fast-turn:0deg
 }
 @media(orientation:portrait){
  html[data-bili-fast-landscape]{--bili-fast-width:100dvh;--bili-fast-height:100dvw;--bili-fast-turn:90deg}
 }
 html[data-bili-fast-full] :is(#bili-mobile-web-nav,#bili-language-external,#bili-mobile-shortcuts){visibility:hidden!important;pointer-events:none!important}
 html.bili-mobile-web .player-wrap .bpx-player-container[data-bili-fast-full]{
  box-sizing:border-box!important;
  max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;
  z-index:2147483644!important;background:#000!important;overflow:hidden!important;transition:none!important
 }
 html.bili-mobile-web .player-wrap .bpx-player-container[data-bili-fast-full]{
  position:fixed!important;inset:50% auto auto 50%!important;
  width:var(--bili-fast-width)!important;height:var(--bili-fast-height)!important;
  transform:translate(-50%,-50%) rotate(var(--bili-fast-turn))!important
 }
 html.bili-mobile-web .player-wrap .bpx-player-container[data-bili-fast-full] :is(.bpx-player-video-area,.bpx-player-video-wrap){
  position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important
 }
 html.bili-mobile-web .player-wrap .bpx-player-container[data-bili-fast-full]:not(.bpx-state-mini):not([data-screen="mini"]) :is(video,bwp-video){
  object-fit:contain!important;object-position:center!important
 }
 html.bili-mobile-web .bpx-player-container[data-bili-fast-full] :is(.bpx-player-sending-bar,.bpx-player-control-wrap){display:none!important}
 [data-bili-control-surface]{position:relative}
 .bili-touch-controls{position:absolute;inset:0;z-index:2147483646;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;pointer-events:none;color:#fff;font:13px system-ui;background:linear-gradient(#091419dc,transparent 28%,transparent 54%,#091419eb)}
 .bili-touch-controls[data-fullscreen] [data-action=back]{display:none}
 .bili-touch-controls[data-fullscreen] [data-action=full]{margin-inline-start:auto}
 .bili-touch-controls[hidden],html:is([data-mobile-app-active],[data-bili-mobile-me]) .bili-touch-controls{display:none!important}
 .bili-touch-control-top{display:flex;align-items:center;gap:8px;padding:8px 10px;pointer-events:auto}
 .bili-touch-control-heading{flex:1;min-width:0}
 .bili-touch-control-heading strong{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .bili-touch-control-viewers{color:#fff;opacity:.85;font-size:11px}
 .bili-touch-control-top button{min-height:var(--bili-mobile-button-playerSize,38px);padding:0 9px;border:0;border-radius:8px;background:#24363be8;color:#fff;font:inherit}
 .bili-touch-controls[data-fullscreen]{font-size:clamp(13px,2.3vw,18px)}
 .bili-touch-control-bottom{display:grid;gap:2px;padding:8px 10px;pointer-events:auto;touch-action:manipulation}
 .bili-touch-control-bottom input{box-sizing:border-box;margin:0;width:100%;height:23px;accent-color:#80dccd;touch-action:none}
 .bili-touch-control-actions{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
 .bili-touch-control-actions output{margin-inline-end:auto;font-variant-numeric:tabular-nums}
 .bili-touch-control-actions :is(button,select){min-height:var(--bili-mobile-button-playerSize,38px);padding:0 7px;border:0;border-radius:7px;background:#24363be8;color:#fff;font:inherit}
 .bili-touch-controls button[data-icon]{display:inline-flex;align-items:center;gap:3px}
 .bili-touch-controls button[data-icon]::before{content:attr(data-icon);font-size:var(--bili-mobile-button-playerIcon,17px);line-height:1}
 .bili-touch-control-actions button[aria-pressed=true]{background:#316360}
 .bili-touch-control-actions [data-bili-audio-quick]{touch-action:none;user-select:none;-webkit-touch-callout:none}
 .bpx-player-container[data-bili-touch-controls] .bpx-player-control-wrap:not(:has(.bpx-player-ctrl-quality:hover)){opacity:0!important;pointer-events:none!important}
 `;
 document.documentElement.append(style);
 const sessions=new WeakMap();
 const portrait=matchMedia('(orientation: portrait)');
 let fast=null,activeSession=null,nativeRequest=null;
 const fullscreenLifecycle=new ResizeObserver(()=>{if(fast&&!fast.video.isConnected)closeFast();});
 function updateFastAspect(event){
  if(!fast||event&&event.target!==fast.video)return;
  const {video}=fast;
  document.documentElement.toggleAttribute('data-bili-fast-landscape',video.videoWidth>video.videoHeight);
 }
 function closeFast(exitNative=true){
  if(!fast)return false;
  const {player,video,root,watcher,frame}=fast;
  fast=null;
  if(frame)cancelAnimationFrame(frame);
  watcher?.destroy();
  fullscreenLifecycle.disconnect();
  player.removeAttribute('data-bili-fast-full');
  document.documentElement.removeAttribute('data-bili-fast-full');
  document.documentElement.removeAttribute('data-bili-fast-landscape');
  for(const event of ['loadedmetadata','resize'])video.removeEventListener(event,updateFastAspect);
  sessions.get(video)?.hide();
  if(exitNative&&root&&root===document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  return true;
 }
 function showFullscreen(state){
  if(fast!==state||state.shown)return;
  state.shown=true;
  updateFastAspect();
  state.player.setAttribute('data-bili-fast-full','');
  document.documentElement.setAttribute('data-bili-fast-full','');
 }
 function enterNativeLandscape(state,wrap){
  if(fast!==state)return;
  if(!wrap.isConnected||!state.video.isConnected){closeFast(false);return;}
  if(document.fullscreenElement||!navigator.userActivation?.isActive){
   showFullscreen(state);
   return;
  }
  state.root=wrap;
  nativeRequest=state;
  wrap.requestFullscreen({navigationUI:'hide'}).then(()=>{
   if(fast===state&&document.fullscreenElement===wrap)showFullscreen(state);
   else if(document.fullscreenElement===wrap)return document.exitFullscreen().catch(()=>{});
  },()=>{
   state.root=null;
   showFullscreen(state);
  }).finally(()=>{nativeRequest=null;});
 }
 globalThis.BiliMobileFastFullscreen={
  isSideways(video){return fast?.video===video&&portrait.matches&&document.documentElement.hasAttribute('data-bili-fast-landscape');},
  close:closeFast,
  toggle(player,video){
   if(closeFast())return true;
   if(nativeRequest)return true;
   const wrap=player?.closest('.player-wrap');
   if(!wrap||!video||document.fullscreenElement)return false;
   const state={player,video,root:null,watcher:null,frame:0,shown:false};
   fast=state;
   // Android may send Back before native fullscreen takes ownership of it.
   // Keep one watcher from the initial tap until the fullscreen session ends.
   if(typeof CloseWatcher==='function'){
    state.watcher=new CloseWatcher();
    state.watcher.addEventListener('close',()=>{if(fast===state)closeFast();},{once:true});
   }
   for(const event of ['loadedmetadata','resize'])video.addEventListener(event,updateFastAspect);
   fullscreenLifecycle.observe(player);
   sessions.get(video)?.hide();
   const mode=globalThis.BiliMobileFullscreenMode?.()||'quick';
   const nativeAvailable=video.videoWidth>video.videoHeight&&wrap.requestFullscreen&&document.fullscreenEnabled&&
     navigator.userActivation?.isActive;
   if(mode==='quick'||!nativeAvailable)showFullscreen(state);
   else if(mode==='system')enterNativeLandscape(state,wrap);
   else{
    showFullscreen(state);
    // Let the CSS fullscreen paint once before asking the browser to rotate.
    state.frame=requestAnimationFrame(()=>{
     state.frame=requestAnimationFrame(()=>{state.frame=0;enterNativeLandscape(state,wrap);});
    });
   }
   return true;
  }
 };
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeFast()){e.preventDefault();e.stopImmediatePropagation();}},true);
 function hideControls(){
  closeFast();activeSession?.hide();activeSession=null;
 }
 window.addEventListener('popstate',hideControls);
 window.addEventListener('hashchange',hideControls);
 window.addEventListener('pagehide',()=>{closeFast(false);activeSession?.hide();activeSession=null;});
 function mount(video){
  const player=video.closest('.bpx-player-container');
  if(!player)return null;
  const videoArea=video.closest('.bpx-player-video-area')||video.closest('.bpx-player-video-wrap')||player;
  const fullRoot=document.fullscreenElement;
  if(fullRoot===video)return null;
  const surface=fullRoot?.contains(video)&&!fullRoot.contains(videoArea)?fullRoot:videoArea;
  const old=sessions.get(video);
  if(old?.surface===surface&&old.overlay.isConnected)return old;
  old?.dispose();
  const needsPosition=getComputedStyle(surface).position==='static';
  if(needsPosition)surface.setAttribute('data-bili-control-surface','');
  const overlay=document.createElement('div');
  overlay.className='bili-touch-controls';overlay.hidden=true;
  overlay.innerHTML=`<div class="bili-touch-control-bottom"><input type="range" min="0" max="0" step="0.1" aria-label="播放进度"><div class="bili-touch-control-actions"><button type="button" data-action="play">播放</button><output></output><button type="button" data-action="danmaku">弹幕</button><button type="button" data-bili-audio-quick aria-label="双语音轨快捷切换" aria-haspopup="menu" aria-expanded="false">双语</button><select aria-label="播放倍速"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button type="button" data-action="settings">设置</button><button type="button" data-action="full">全屏</button></div></div>`;
  const header=document.createElement('div');
  header.className='bili-touch-control-top';
  header.innerHTML='<button type="button" data-action="back" data-icon="‹" aria-label="返回"></button><div class="bili-touch-control-heading"><strong></strong><small class="bili-touch-control-viewers" hidden></small></div><button type="button" data-action="settings" data-icon="⚙">设置</button>';
  overlay.prepend(header);
  overlay.querySelector('.bili-touch-control-bottom [data-action=settings]').remove();
  surface.append(overlay);
  let timer,editing=false;
  const range=overlay.querySelector('input'),clock=overlay.querySelector('output'),rate=overlay.querySelector('select');
  const play=overlay.querySelector('[data-action=play]'),danmaku=overlay.querySelector('[data-action=danmaku]');
  const full=overlay.querySelector('[data-action=full]');
  const title=header.querySelector('strong');
  const viewers=header.querySelector('.bili-touch-control-viewers');
  const viewersObserver=new MutationObserver(syncViewers);
  function syncViewers(){
   const count=player.querySelector('.bpx-player-video-info-online')?.textContent.trim()||'';
   viewers.hidden=!/\d/.test(count);
   if(viewers.textContent!==count)viewers.textContent=count;
  }
  const nativeDanmaku=()=>player.querySelector('.bpx-player-dm-switch input,.bpx-player-dm-switch');
  const time=value=>{
   const seconds=Math.max(0,Math.floor(value||0));
   return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  };
  function sync(){
   const duration=Number.isFinite(video.duration)?video.duration:0;
   range.max=duration;range.disabled=!duration;
   if(!editing)range.value=video.currentTime;
   clock.textContent=time(Number(range.value))+' / '+time(duration);
   play.textContent=video.paused?'播放':'暂停';
   play.dataset.icon=video.paused?'▶':'Ⅱ';
   full.dataset.icon='⛶';
   danmaku.dataset.icon='▱';
   full.textContent=document.fullscreenElement||fast?.video===video?'退出全屏':'全屏';
   title.textContent=document.querySelector('h1.video-title,h1')?.textContent.trim()||document.title;
   if([...rate.options].some(option=>Number(option.value)===video.playbackRate))rate.value=video.playbackRate;
   const control=nativeDanmaku();
   danmaku.disabled=!control;
   if(control)danmaku.setAttribute('aria-pressed',String(control.checked??control.classList.contains('bui-checkbox-checked')));
  }
  function show(visible){
   overlay.hidden=!visible;
   player.toggleAttribute('data-bili-touch-controls',visible);
   viewersObserver.disconnect();
   if(visible){
    overlay.toggleAttribute('data-fullscreen',Boolean(document.fullscreenElement||fast?.video===video));
    const bar=player.querySelector('.bpx-player-sending-bar');
    if(bar)viewersObserver.observe(bar,{childList:true,subtree:true,characterData:true});
    syncViewers();
    sync();
   }
   arm();
  }
  function arm(){
   clearTimeout(timer);
   if(!overlay.hidden&&!editing&&!video.paused)timer=setTimeout(()=>show(false),3500);
  }
  range.onpointerdown=()=>{editing=true;arm();};
  range.oninput=()=>{editing=true;sync();arm();};
  range.onchange=()=>{video.currentTime=Number(range.value);editing=false;sync();arm();};
  for(const event of ['pointerup','pointercancel','blur'])range.addEventListener(event,()=>{editing=false;arm();});
  rate.onchange=()=>{video.playbackRate=Number(rate.value);arm();};
  overlay.addEventListener('click',event=>{
   event.stopPropagation();
   const action=event.target.closest('button')?.dataset.action;
   switch(action){
    case 'back':show(false);break;
    case 'play':if(video.paused)video.play().catch(()=>{});else video.pause();break;
    case 'danmaku':nativeDanmaku()?.click();requestAnimationFrame(sync);break;
    case 'settings':
     show(false);
     document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'player'})}));
     break;
    case 'full':{
     if(globalThis.BiliMobileFastFullscreen.toggle(player,video))break;
     if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
     else{
      const native=player.querySelector('.bpx-player-ctrl-full');
      if(native)native.click();
      else player.requestFullscreen?.().catch(()=>{});
     }
     break;
    }
   }
   sync();arm();
  });
  const listeners=new AbortController();
  for(const event of ['timeupdate','durationchange','ratechange','play','pause','ended'])
   video.addEventListener(event,()=>{if(!overlay.hidden){sync();if(['play','pause','ended'].includes(event))arm();}},{signal:listeners.signal});
  const session={surface,overlay,toggle:()=>show(overlay.hidden),hide:()=>show(false),dispose(){
   show(false);listeners.abort();overlay.remove();
   if(needsPosition)surface.removeAttribute('data-bili-control-surface');
  }};
  sessions.set(video,session);
  return session;
 }
 document.addEventListener('bili-mobile-player-tap',event=>{
  const session=mount(event.target);
  if(!session)return;
  if(activeSession!==session)activeSession?.hide();
  activeSession=session;session.toggle();
 });
 document.addEventListener('bili-mobile-player-drag',event=>sessions.get(event.target)?.hide());
 document.addEventListener('fullscreenchange',()=>{
  const root=document.fullscreenElement;
  if(fast?.root&&fast.root===root)showFullscreen(fast);
  else if(fast&&(fast.root||root))closeFast(false);
  activeSession?.hide();activeSession=null;
 });
})();
