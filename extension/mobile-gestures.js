(()=>{
 if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
 if(window.top!==window||window.__biliMobileGestures)return;window.__biliMobileGestures=true;
 let gesture=null,lastTap=null,tapTimer=0,suppressUntil=0,hudTimer=0,videoSeen=null;const brightnessKey='bili-mobile-brightness';let brightness=Math.max(.15,Math.min(1,Number(localStorage.getItem(brightnessKey)||1)));
 const hud=document.createElement('div');hud.id='bili-mobile-gesture-hud';hud.style.cssText='position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);padding:10px 16px;border-radius:9px;background:#000b;color:white;font:16px system-ui;z-index:2147483646;pointer-events:none;display:none';document.documentElement.append(hud);function message(t){hud.textContent=t;hud.style.display='block';clearTimeout(hudTimer);hudTimer=setTimeout(()=>hud.style.display='none',900);}
 function applyBrightness(video){if(!video)return;if(videoSeen!==video){videoSeen=video;video.dataset.biliMobileOriginalFilter=video.style.filter||'';}const base=video.dataset.biliMobileOriginalFilter||'';video.style.filter=brightness<.999?(base?base+' ':'')+'brightness('+brightness+')':base;}
 let controlsTimer=0,controlsPlayer=null;
 function clock(time){time=Math.max(0,Math.floor(time));const h=Math.floor(time/3600),m=Math.floor(time/60)%60,sec=time%60;return(h?h+':':'')+(h?String(m).padStart(2,'0'):m)+':'+String(sec).padStart(2,'0');}
 function mouse(target,type,x,y){target?.dispatchEvent(new MouseEvent(type,{bubbles:type!=='mouseenter'&&type!=='mouseleave',clientX:x,clientY:y,view:window}));}
 function showControls(g){
  if(g.controls)return;g.video.dispatchEvent(new Event('bili-mobile-player-drag',{bubbles:true}));g.controls=true;const player=g.video.closest('.bpx-player-container');g.player=player;if(!player)return;
  player.append(hud);hud.style.position='absolute';
  if(player.hasAttribute('data-bili-fast-full'))return;
  clearTimeout(controlsTimer);if(controlsPlayer&&controlsPlayer!==player)delete controlsPlayer.dataset.mobileGestureControls;controlsPlayer=player;player.dataset.mobileGestureControls='true';
  const wrap=player.querySelector('.bpx-player-control-wrap');mouse(wrap,'mouseenter',g.x,g.y);
 }
 function previewSeek(g,time){
  if(!g.player)return;
  g.target=time;
  if(!g.seekLabel){
   const label=document.createElement('div'),image=document.createElement('div'),clock=document.createElement('span');
   label.className='bili-mobile-seek-time';
   image.className='bili-mobile-seek-frame';
   image.hidden=true;
   label.append(image,clock);
   g.seekLabel=label;
   g.seekClock=clock;
   g.seekFrame=image;
   g.player.append(label);
   g.player.setAttribute('data-mobile-scrubbing','true');
  }
  const text=clock(time)+' / '+clock(g.video.duration);
  if(g.seekClock.textContent!==text)g.seekClock.textContent=text;
  globalThis.BiliMobileSeekFrames?.show(g.seekFrame,time);
  g.player.style.setProperty('--bili-mobile-seek-ratio',String(time/g.video.duration));
 }
 function resizePortrait(g,dy){
  const wrap=g.video.closest('.player-wrap');
  const player=g.video.closest('.bpx-player-container');
  if(!wrap||!player)return;
  if(!g.portrait){
   g.portrait={wrap,player,initial:g.rect.height,scroll:Math.max(0,scrollY),
    previous:wrap.style.getPropertyValue('--bili-portrait-height'),full:player.hasAttribute('data-bili-fast-full')};
   if(g.portrait.full)globalThis.BiliMobileFastFullscreen?.toggle(player,g.video);
  }
  const p=g.portrait;
  const base=wrap.clientWidth*9/16,limit=Math.max(base,window.visualViewport?.height||innerHeight);
  const scrollBack=Math.min(p.scroll,Math.max(0,dy));
  const desired=p.initial+dy-scrollBack;
  const nextScroll=p.scroll-scrollBack+Math.max(0,base-desired);
  const height=Math.max(base,Math.min(limit,desired));
  if(Math.abs(scrollY-nextScroll)>1)window.scrollTo({top:nextScroll,behavior:'instant'});
  const y=Math.max(0,scrollY);
  wrap.style.setProperty('--bili-portrait-height',(height<=base?base:height+y)+'px');
  globalThis.BiliMobileVideoLayout?.syncPortraitScroll();
  p.enterFull=dy>0&&y<2&&desired>=limit-16;
 }
 function finishPortrait(g,commit){
  const p=g.portrait;
  if(!p||commit&&!p.enterFull)return;
  if(p.previous)p.wrap.style.setProperty('--bili-portrait-height',p.previous);
  else p.wrap.style.removeProperty('--bili-portrait-height');
  if(!commit&&Math.abs(scrollY-p.scroll)>1)window.scrollTo({top:p.scroll,behavior:'instant'});
  globalThis.BiliMobileVideoLayout?.syncPortraitScroll();
  if(commit||p.full)globalThis.BiliMobileFastFullscreen?.toggle(p.player,g.video);
 }
 function finishGesture(g,commit){
  g.seekLabel?.remove();
  if(commit&&g.seekLabel&&g.source===g.video.currentSrc&&Number.isFinite(g.video.duration))g.video.currentTime=Math.min(g.video.duration,g.target);
  finishPortrait(g,commit);
  if(g.player){g.player.removeAttribute('data-mobile-scrubbing');g.player.style.removeProperty('--bili-mobile-seek-ratio');clearTimeout(controlsTimer);controlsTimer=setTimeout(()=>{delete g.player.dataset.mobileGestureControls;mouse(g.player.querySelector('.bpx-player-control-wrap'),'mouseleave',g.x,g.y);},2500);}
  clearTimeout(hudTimer);hud.style.display='none';
 }
 function shortEdge(video,y){
  if(!globalThis.BiliMobileFastFullscreen?.isSideways(video))return 0;
  const rect=video.closest('.bpx-player-container').getBoundingClientRect();
  return y-rect.top<=30?1:rect.bottom-y<=30?-1:0;
 }
 function playerVideo(event){if(document.fullscreenElement?.tagName==='VIDEO')return null;const path=event.composedPath();if(path.some(e=>e?.matches?.('.bpx-player-control-wrap,.bili-touch-control-bottom,#bili-dual-native,#bili-dual-subtitle-overlay,.bili-dm-kana,button,input,select')))return null;const v=path.find(e=>e?.tagName==='VIDEO')||path.find(e=>e?.matches?.('.bpx-player-container[data-bili-fast-full]'))?.querySelector('video')||path.find(e=>e?.matches?.('.bpx-player-video-wrap,.bpx-player-video-area,.bpx-player-video-perch'))?.closest('.bpx-player-container')?.querySelector('video')||(document.fullscreenElement&&path.includes(document.fullscreenElement)?document.fullscreenElement.querySelector('.bpx-player-container video,video'):null);if(!v||!v.closest('.bpx-player-container'))return null;return v;}
 document.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!e.isPrimary||e.button!==0)return;const video=playerVideo(e);if(!video)return;updateBrightness(video);const rect=video.getBoundingClientRect();gesture={id:e.pointerId,video,rect,x:e.clientX,y:e.clientY,at:performance.now(),seek:video.currentTime,source:video.currentSrc,volume:video.muted?0:video.volume,brightness,axis:'',edge:shortEdge(video,e.clientY)};try{video.setPointerCapture(e.pointerId)}catch{};},true);
 document.addEventListener('pointermove',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;const sideways=globalThis.BiliMobileFastFullscreen?.isSideways(g.video);
 const dx=sideways?e.clientY-g.y:e.clientX-g.x,dy=sideways?g.x-e.clientX:e.clientY-g.y;
 const width=sideways?g.rect.height:g.rect.width,height=sideways?g.rect.width:g.rect.height;
 const onLeft=sideways?g.y<g.rect.top+width/2:g.x<g.rect.left+width/2;
 if(!g.axis&&Math.hypot(dx,dy)>12){
  if(sideways&&g.edge&&dx*g.edge>Math.abs(dy)*1.4)g.axis='fullscreen-back';
  const portrait=document.documentElement.hasAttribute('data-bili-portrait-page')&&!document.fullscreenElement&&
   g.video.closest('.player-wrap .bpx-player-container[data-screen=normal]');
  const preview=g.video.closest('.player-wrap[data-bili-mobile-paused-preview] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen)');
  const pausedScroll=g.video.paused&&preview&&(dy<0||preview.closest('[data-bili-mobile-preview-scrolled]'));
  g.axis||=Math.abs(dx)>Math.abs(dy)?'seek':pausedScroll?'page-scroll':portrait&&(!portrait.hasAttribute('data-bili-fast-full')||dy<0)?'portrait':onLeft?'brightness':'volume';
  if(g.axis==='page-scroll')g.scrollPreview=globalThis.BiliMobileVideoLayout.beginPausedScroll();
 }
 if(!g.axis)return;
 if(e.cancelable)e.preventDefault();
 e.stopPropagation();
 if(g.axis==='fullscreen-back')return;
 if(g.axis==='page-scroll'){
  g.scrollPreview(dy);
  return;
 }
 showControls(g);if(g.axis==='portrait'){
  resizePortrait(g,dy);
 }else if(g.axis==='seek'){if(Number.isFinite(g.video.duration)&&g.video.duration>0){const delta=dx/width*Math.min(180,g.video.duration*.15),time=Math.max(0,Math.min(g.video.duration,g.seek+delta));previewSeek(g,time);}}else if(g.axis==='brightness'){brightness=Math.max(.15,Math.min(1,g.brightness-dy/height));applyBrightness(g.video);message('画面亮度 '+Math.round(brightness*100)+'%');}else{const volume=Math.max(0,Math.min(1,g.volume-dy/height));g.video.muted=false;g.video.volume=volume;message('音量 '+Math.round(volume*100)+'%');}},true);
 document.addEventListener('pointerup',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;if(g.axis){
  if(g.axis==='fullscreen-back'){
   const inward=(e.clientY-g.y)*g.edge;
   if(inward>=36&&inward>Math.abs(e.clientX-g.x)*1.4)globalThis.BiliMobileFastFullscreen?.close();
  }else{finishGesture(g,true);localStorage.setItem(brightnessKey,String(brightness));}
  lastTap=null;clearTimeout(tapTimer);suppressUntil=performance.now()+500;if(e.cancelable)e.preventDefault();e.stopPropagation();return;
 }if(performance.now()-g.at>350)return;const now=performance.now();suppressUntil=now+450;if(lastTap&&now-lastTap.time<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<48){clearTimeout(tapTimer);lastTap=null;if(g.video.paused)g.video.play().catch(()=>message('播放失败'));else g.video.pause();message(g.video.paused?'暂停':'播放');if(e.cancelable)e.preventDefault();e.stopPropagation();}else{lastTap={time:now,x:e.clientX,y:e.clientY};tapTimer=setTimeout(()=>{lastTap=null;if(g.video.isConnected){g.video.dispatchEvent(new Event('bili-mobile-player-tap',{bubbles:true}));}},360);}},true);
 function cancel(e){if(gesture?.id===e.pointerId){const g=gesture;gesture=null;finishGesture(g,false);lastTap=null;clearTimeout(tapTimer);suppressUntil=performance.now()+500;}}document.addEventListener('pointercancel',cancel,true);document.addEventListener('lostpointercapture',cancel,true);document.addEventListener('click',e=>{const video=playerVideo(e);if(!video)return;e.preventDefault();e.stopImmediatePropagation();if(performance.now()>=suppressUntil&&e.isTrusted)video.dispatchEvent(new Event('bili-mobile-player-tap',{bubbles:true}));},true);
 document.addEventListener('dblclick',e=>{
  if(playerVideo(e)){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 const css=document.createElement('style');css.textContent='.bili-mobile-seek-time{position:absolute;z-index:101;bottom:42px;left:50%;transform:translateX(-50%);padding:5px 9px;background:#151b20eb;color:white;border-radius:8px;font:600 14px/1.2 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none}.bpx-player-container video,.bpx-player-video-area{touch-action:none!important}.bpx-player-container[data-mobile-gesture-controls] .bpx-player-control-wrap{display:block!important;opacity:1!important;visibility:visible!important;transform:none!important;pointer-events:auto!important}.bpx-player-container[data-mobile-gesture-controls] .bpx-player-control-bottom{opacity:1!important;visibility:visible!important;transform:none!important}.bpx-player-container[data-mobile-scrubbing] .bpx-player-progress-schedule-current{transform:scaleX(var(--bili-mobile-seek-ratio))!important}';document.documentElement.append(css);function updateBrightness(video){
  if(video?.matches?.('.bpx-player-container video')&&video!==videoSeen)applyBrightness(video);
 }
 document.addEventListener('loadedmetadata',event=>updateBrightness(event.target),true);
 updateBrightness(document.querySelector('.bpx-player-container video'));
})();

