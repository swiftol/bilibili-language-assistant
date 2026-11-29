(()=>{
 if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
 const style=document.createElement('style');
 style.textContent=`
html.bili-mobile-web .bpx-player-sending-bar .bpx-player-dm-hint{display:none!important}
html.bili-mobile-web .bpx-player-sending-bar :is(.bpx-player-sending-area,.bpx-player-video-inputbar,.bpx-player-video-inputbar-wrap){min-width:0!important}
html.bili-mobile-web .bpx-player-sending-bar .bpx-player-video-inputbar-wrap{flex:1 1 0%!important}
html.bili-mobile-web .bpx-player-sending-bar .bpx-player-dm-input{box-sizing:border-box!important;flex:1 1 0%!important;width:100%!important;min-width:0!important;max-width:100%!important}
html.bili-mobile-web .bpx-player-sending-bar .bpx-player-dm-wrap{min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}

html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar{
 display:flex!important;align-items:center;gap:6px;box-sizing:border-box
}
html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar .bpx-player-video-info{display:none!important}
html.bili-mobile-web .bpx-player-sending-bar #bili-mobile-shortcuts[data-inline]{order:0!important}
html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar:not([data-bili-composing]) .bpx-player-video-inputbar{display:none!important}
html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar:not([data-bili-composing]) .bpx-player-dm-root{flex:0 0 auto!important}
html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar[data-bili-composing] :is(.bpx-player-dm-switch,.bpx-player-dm-setting,#bili-mobile-shortcuts){display:none!important}
@media (max-width:699px),(pointer:coarse){
 html.bili-mobile-web .player-wrap:has(.bpx-player-dm-setting-wrap.bpx-player-dm-setting-expand-interaction-area){z-index:30!important}
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-wrap{
  position:fixed!important;inset:max(8px,env(safe-area-inset-top)) auto auto 50%!important;
  width:min(360px,calc(100dvw - 20px))!important;height:auto!important;max-width:none!important;
  transform:translateX(-50%)!important;z-index:2147483647!important
 }
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box{
  position:relative!important;inset:auto!important;box-sizing:border-box!important;
  display:block!important;width:100%!important;height:auto!important;max-height:min(440px,calc(100dvh - 24px))!important;
  background:var(--bg2,#20292f)!important;
  overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;touch-action:pan-y
 }
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box>.bui-area,
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box :is(.bui-panel-wrap,.bui-panel-move,.bui-panel-item){
  display:block!important;width:100%!important;height:auto!important;min-height:0!important;
  transform:none!important;translate:none!important
 }
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box .bui-panel-item{
  opacity:1!important;pointer-events:auto!important
 }
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box :is(.bpx-player-dm-setting-left,.bpx-player-dm-setting-right){
  box-sizing:border-box!important;position:static!important;width:100%!important;min-width:0!important;
  height:auto!important;margin:0!important;padding:14px!important;opacity:1!important;visibility:visible!important
 }
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-right{border-top:1px solid #ffffff24}
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-box :is(.bpx-player-dm-setting-left-block-content,.bpx-player-dm-setting-left-radio,.bpx-player-dm-setting-left-block-word){flex-wrap:wrap;overflow:visible}
 html.bili-mobile-web .bpx-player-container[data-screen=normal] :is(.bpx-player-dm-setting-left-more,.bpx-player-dm-setting-right-more>.bpx-common-svg-icon){display:none!important}
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-right-more{pointer-events:none}
 html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-dm-setting-right-separator{width:100%!important;left:auto!important;margin:0!important}
}
.bili-mobile-danmaku-compose{
 display:none;flex:none;place-items:center;width:36px;height:36px;padding:0;border:1px solid #8ca2ad55;
 border-radius:50%;background:#24323a;color:#d9ebf2;font:600 15px/1 system-ui;touch-action:manipulation
}
.bpx-player-container[data-screen=normal] .bili-mobile-danmaku-compose{display:grid}
.bili-mobile-danmaku-compose[aria-expanded=true]{font-size:21px}
.bili-mobile-danmaku-compose:focus-visible{outline:2px solid #99d7e6;outline-offset:1px}
@media (max-width:699px),(pointer:coarse){
 html[data-bili-video-view],html[data-bili-video-view] body{overflow-x:clip!important}
 html[data-bili-video-view] .player-wrap[data-bili-mobile-playing]:has(.bpx-player-container[data-screen="normal"]){position:sticky!important;top:0!important;z-index:25}
 html[data-bili-video-view] #bili-mobile-web-nav{transition:transform .18s ease}
 html[data-bili-video-view][data-bili-navigation-hidden] #bili-mobile-web-nav{transform:translateY(100%)!important;pointer-events:none}
}
.bili-mobile-resume-playback{display:none}
@media (max-width:699px) and (orientation:portrait){
 html.bili-mobile-web[data-bili-paused-scroll]{overflow-anchor:none}
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .video-container-v1 .player-wrap[data-bili-mobile-paused-preview]:has(.bpx-player-container[data-screen=normal]){
  position:sticky!important;top:0!important;z-index:25;
  --bili-paused-bar-height:calc(46px * (1 - var(--bili-paused-progress,0)));
  --bili-paused-height:calc(52px + max(0px,var(--bili-paused-canvas,56.25vw) - 52px) * (1 - var(--bili-paused-progress,0)));
  --mobile-player-bar-height:calc(var(--bili-paused-bar-height) + (46px - var(--bili-paused-bar-height)) * var(--bili-resume-progress,0));
  height:calc(var(--bili-paused-height) + (var(--bili-playing-height,56.25vw) - var(--bili-paused-height)) * var(--bili-resume-progress,0))!important;
  aspect-ratio:auto!important
 }
 html.bili-mobile-web[data-bili-portrait-page] .player-wrap[data-bili-mobile-paused-preview]{
  --bili-paused-canvas:clamp(56.25vw,calc(var(--bili-portrait-height,70dvh) - var(--bili-pause-start-scroll,0px)),100dvh);
  --bili-playing-height:clamp(56.25vw,calc(var(--bili-portrait-height,70dvh) - var(--bili-portrait-scroll,0px)),100dvh)
 }
 html.bili-mobile-web:not([data-bili-fast-full],:has(:fullscreen)) .player-wrap[data-bili-mobile-preview-scrolled] :is(.bpx-player-sending-bar,#bili-mobile-shortcuts){
  overflow:hidden!important
 }
 html.bili-mobile-web:not([data-bili-fast-full],:has(:fullscreen)) .player-wrap[data-bili-mobile-preview-scrolled] .bpx-player-container[data-screen=normal] :is(.bpx-player-control-wrap,.bpx-player-state-wrap,.bili-touch-controls){
  filter:opacity(calc(1 - var(--bili-resume-opacity,0) * (1 - var(--bili-resume-progress,0))))
 }
 html.bili-mobile-web .player-wrap[data-bili-mobile-preview-scrolled]:has(> .bili-mobile-resume-playback:not([inert])) .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) :is(.bpx-player-control-wrap,.bpx-player-state-wrap,.bili-touch-controls){
  pointer-events:none!important
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .player-wrap[data-bili-mobile-paused-preview]:has(.bpx-player-container[data-screen=normal]) > .bili-mobile-resume-playback:not([hidden]){
  position:absolute;inset:4px auto auto 50%;transform:translateX(-50%);z-index:26;
  display:flex;align-items:center;justify-content:center;gap:8px;
  height:44px;padding:0 14px;border:0;border-radius:22px;
  background:#152127df;color:#f0f6f8;font:600 15px/1.2 system-ui;white-space:nowrap;
  opacity:calc(var(--bili-resume-opacity,0) * (1 - var(--bili-resume-progress,0)));cursor:pointer;touch-action:pan-y
 }
 .bili-mobile-resume-playback[inert]{pointer-events:none}
 .bili-mobile-resume-playback::before{
  content:'';width:0;height:0;border-block:7px solid transparent;border-inline-start:10px solid currentColor
 }
 .bili-mobile-resume-playback:focus-visible{outline:2px solid #99d7e6;outline-offset:-4px}
}
`;
 document.documentElement.append(style);
 let lastY=scrollY;
 let sendingControls=null;
 const html=document.documentElement;
 const phonePortrait=matchMedia('(orientation:portrait) and (any-pointer:coarse)');
 const compactPhone=matchMedia('(max-width:699px) and (orientation:portrait)');
 const reduceMotion=matchMedia('(prefers-reduced-motion:reduce)');
 let playbackWrap=null,playbackVideo=null,pauseEligible=false,resumeFrame=0,resumeButton=null;
 let resumeOpacity=-1,appliedScroll=-1,fadeStart=0,fadeDistance=1,playingScrollLimit=0,pausedScrollLimit=0;
 let pauseStartY=0,previewPageY=0,previewTravel=0,appliedPreview=-1;
 let previewTouch=null,previewScrollInput=false;
 let scrollFrame=0,lastScrollFrame=0,pendingScroll=null;
 let mediaRoute='',mediaInfo=null,nextRead=0;
 function readMedia(){
  const id=location.pathname.match(/\/video\/(BV[0-9A-Za-z]+|av\d+)/)?.[1];
  if(!id)return null;
  const key=location.pathname+':'+(new URLSearchParams(location.search).get('p')||'1');
  if(key!==mediaRoute){
   mediaRoute=key;mediaInfo=null;nextRead=0;
   resetPausedScroll();
   document.querySelector('.player-wrap')?.style.removeProperty('--bili-portrait-height');
  }
  if(!mediaInfo&&performance.now()>=nextRead){
   nextRead=performance.now()+80;
   const receive=e=>{try{mediaInfo=JSON.parse(e.detail);}catch{}};
   document.addEventListener('bili-mobile-video-layout',receive,{once:true});
   document.dispatchEvent(new CustomEvent('bili-mobile-read-video-layout',{detail:id}));
   document.removeEventListener('bili-mobile-video-layout',receive);
  }
  return mediaInfo;
 }
 function syncPortrait(video){
  const media=readMedia(),dim=media?.dimension;
  const known=video?.videoWidth>0&&video.videoHeight>0;
  const sideways=Math.abs(Number(dim?.rotate))%180===90;
  const portrait=known?video.videoHeight>video.videoWidth:sideways?dim?.width>dim?.height:dim?.height>dim?.width;
  html.toggleAttribute('data-bili-portrait-page',phonePortrait.matches&&Boolean(portrait));
 }
 function syncPausedPreview(){
  const active=pauseEligible||resumeFrame!==0;
  html.toggleAttribute('data-bili-paused-scroll',active);
  playbackWrap?.toggleAttribute('data-bili-mobile-paused-preview',active);
  if(!active)playbackWrap?.removeAttribute('data-bili-mobile-preview-scrolled');
  if(active&&!resumeButton){
   resumeButton=document.createElement('button');
   resumeButton.type='button';
   resumeButton.className='bili-mobile-resume-playback';
   resumeButton.textContent='继续播放';
   resumeButton.onclick=resumePlayback;
   playbackWrap.append(resumeButton);
  }
  if(resumeButton)resumeButton.hidden=!active;
 }
 function stopResumeAnimation(){
  if(!resumeFrame)return;
  cancelAnimationFrame(resumeFrame);
  resumeFrame=0;
  playbackWrap?.style.removeProperty('--bili-resume-progress');
 }
 function resumePlayback(){
  const video=playbackVideo;
  if(!pauseEligible||!video?.isConnected||!video.paused||video.ended||resumeFrame)return;
  resumeButton.inert=true;
  rebasePreviewScroll();
  if(appliedPreview>=0)previewTravel=appliedPreview;
  if(!reduceMotion.matches){
   const start=performance.now();
   function expand(now){
    const progress=Math.min(1,Math.max(0,(now-start)/220));
    playbackWrap.style.setProperty('--bili-resume-progress',String(1-(1-progress)**3));
    if(progress<1)resumeFrame=requestAnimationFrame(expand);
    else{
     stopResumeAnimation();
     if(pauseEligible){resetPausedScroll();syncPortraitScroll();}
     syncPlayback();
    }
   }
   resumeFrame=requestAnimationFrame(expand);
   syncPortraitScroll(Math.max(0,scrollY));
  }
  void video.play().catch(()=>{stopResumeAnimation();syncPlayback();});
 }
 function measurePreview(){
  const base=innerWidth*9/16;
  const preferred=Number.parseFloat(playbackWrap?.style.getPropertyValue('--bili-portrait-height'));
  const portrait=html.hasAttribute('data-bili-portrait-page');
  const desired=Number.isFinite(preferred)?preferred:innerHeight*.7;
  const canvas=portrait?Math.max(base,Math.min(innerHeight,desired-pauseStartY)):base;
  playingScrollLimit=portrait?Math.max(0,desired-base):0;
  pausedScrollLimit=Math.max(46,canvas+46-52);
  fadeStart=(canvas-base)*pausedScrollLimit/Math.max(1,canvas-52);
  fadeDistance=Math.max(1,pausedScrollLimit-fadeStart);
 }
 function rebasePreviewScroll(){
  previewPageY=Math.max(0,scrollY);
  previewTouch=null;
  previewScrollInput=false;
  pendingScroll=null;
 }
 function resetPausedScroll(preserveHeight=false){
  rebasePreviewScroll();
  pauseStartY=preserveHeight&&appliedScroll>=0?appliedScroll:previewPageY;
  previewTravel=0;
  playbackWrap?.style.setProperty('--bili-pause-start-scroll',pauseStartY+'px');
 }
 function syncPortraitScroll(y,step=1){
  if(!playbackWrap)return;
  if(y===undefined){
   measurePreview();
   y=Math.max(0,scrollY);
  }
  const portraitTarget=Math.min(y,playingScrollLimit);
  const offset=approach(appliedScroll,portraitTarget,step);
  if(offset!==appliedScroll){
   appliedScroll=offset;
   playbackWrap.style.setProperty('--bili-portrait-scroll',offset+'px');
  }
  if((!pauseEligible&&!resumeFrame)||!resumeButton)return offset!==portraitTarget;
  previewTravel=Math.max(0,Math.min(previewTravel,pausedScrollLimit));
  const travel=approach(appliedPreview,previewTravel,step);
  appliedPreview=travel;
  const progress=String(travel/pausedScrollLimit);
  if(playbackWrap.style.getPropertyValue('--bili-paused-progress')!==progress)
   playbackWrap.style.setProperty('--bili-paused-progress',progress);
  const opacity=Math.min(1,Math.max(0,(travel-fadeStart)/fadeDistance));
  if(opacity!==resumeOpacity){
   resumeOpacity=opacity;
   playbackWrap.style.setProperty('--bili-resume-opacity',String(opacity));
  }
  playbackWrap.toggleAttribute('data-bili-mobile-preview-scrolled',travel>0);
  resumeButton.inert=resumeFrame!==0||opacity<.16;
  return offset!==portraitTarget||travel!==previewTravel;
 }
 function approach(current,target,step){
  const distance=target-current;
  if(current<0||Math.abs(distance)<1||step===1)return target;
  return current+Math.sign(distance)*Math.min(Math.abs(distance)*step,24);
 }
 function paintScroll(now){
  scrollFrame=0;
  if(pendingScroll!==null){
   window.scrollTo({top:pendingScroll,behavior:'instant'});
   previewPageY=Math.max(0,scrollY);
   pendingScroll=null;
  }
  const elapsed=lastScrollFrame?Math.max(8,Math.min(32,now-lastScrollFrame)):16;
  const step=reduceMotion.matches?1:1-Math.exp(-elapsed/24);
  if(syncPortraitScroll(Math.max(0,scrollY),step)){
   lastScrollFrame=now;
   queueScrollPaint();
  }else lastScrollFrame=0;
 }
 function queueScrollPaint(){
  if(playbackWrap&&!scrollFrame)scrollFrame=requestAnimationFrame(paintScroll);
 }
 function preservePausedPreview(changePanel){
  changePanel();
  if(!pauseEligible)return;
  // Each panel restores its own content position while the shared video header stays still.
  rebasePreviewScroll();
  if(appliedPreview>=0)previewTravel=appliedPreview;
  queueScrollPaint();
 }
 function beginPausedScroll(){
  const startY=scrollY,startTravel=previewTravel;
  rebasePreviewScroll();
  return distance=>{
   if(!pauseEligible)return;
   previewTravel=startTravel-distance;
   pendingScroll=Math.max(0,startY-distance);
   queueScrollPaint();
  };
 }
 globalThis.BiliMobileVideoLayout={readMedia,syncPortraitScroll,preservePausedPreview,beginPausedScroll};
 function syncPlayback(){
  const wrap=document.querySelector('.player-wrap'),video=wrap?.querySelector('.bpx-player-container video');
  // The resume button is a child of the site's player wrapper. Adding it
  // before hydration makes the site discard the wrapper and reload the media.
  if(globalThis.BiliVideoHydration?.pending()){
   syncPortrait(video);
   return;
  }
  const newPlayer=playbackVideo!==video||playbackWrap!==wrap;
  if(newPlayer)stopResumeAnimation();
  if(playbackWrap!==wrap){
   playbackWrap?.removeAttribute('data-bili-mobile-paused-preview');
   playbackWrap?.removeAttribute('data-bili-mobile-preview-scrolled');
   playbackWrap?.style.removeProperty('--bili-portrait-scroll');
   playbackWrap?.style.removeProperty('--bili-pause-start-scroll');
   playbackWrap?.style.removeProperty('--bili-paused-progress');
   resumeButton?.remove();
   resumeButton=null;
   resumeOpacity=-1;
   appliedScroll=-1;
   appliedPreview=-1;
  }
  playbackWrap=wrap;
  playbackVideo=video;
  syncPortrait(video);
  const videoView=!!video&&!html.hasAttribute('data-bili-mobile-me');
  html.toggleAttribute('data-bili-video-view',videoView);
  const paused=videoView&&compactPhone.matches&&video.readyState>=2&&video.paused&&!video.ended;
  const pauseChanged=paused!==pauseEligible;
  if(newPlayer||paused&&!pauseEligible&&!resumeFrame)resetPausedScroll(!newPlayer);
  pauseEligible=paused;
  if(wrap)wrap.toggleAttribute('data-bili-mobile-playing',!!video&&!video.ended&&(!video.paused||!!video.closest('[data-mobile-scrubbing]')));
  syncPausedPreview();
  if(newPlayer||pauseChanged)syncPortraitScroll();
  else{measurePreview();queueScrollPaint();}
 }
 for(const event of ['play','pause','ended','loadedmetadata','loadeddata','emptied','resize'])document.addEventListener(event,e=>{
  if(!e.target.matches?.('.bpx-player-container video'))return;
  syncPlayback();
 },true);
 // A fling started during playback or a restored panel position cannot shrink the paused header.
 const scrollInputOptions={capture:true,passive:true};
 document.addEventListener('touchstart',event=>{
  if(!pauseEligible)return;
  rebasePreviewScroll();
  previewTouch=event.touches.length===1?event.touches[0]:null;
 },scrollInputOptions);
 document.addEventListener('touchmove',event=>{
  if(!pauseEligible||!previewTouch||previewScrollInput||event.touches.length!==1)return;
  const touch=event.touches[0];
  const dx=Math.abs(touch.clientX-previewTouch.clientX),dy=Math.abs(touch.clientY-previewTouch.clientY);
  if(dy>4&&dy>dx)previewScrollInput=true;
 },scrollInputOptions);
 for(const event of ['touchend','touchcancel'])
  document.addEventListener(event,()=>{previewTouch=null;},scrollInputOptions);
 document.addEventListener('wheel',event=>{
  if(pauseEligible&&!event.ctrlKey&&Math.abs(event.deltaY)>Math.abs(event.deltaX))previewScrollInput=true;
 },scrollInputOptions);
 window.addEventListener('scrollend',()=>{previewScrollInput=false;},{passive:true});
 window.addEventListener('scroll',()=>{
  const y=Math.max(0,scrollY),delta=y-lastY;
  if(pauseEligible&&previewScrollInput)previewTravel+=y-previewPageY;
  previewPageY=y;
  if(pauseEligible||resumeFrame||playingScrollLimit>0)queueScrollPaint();
  if(y<16||delta<-8||!html.hasAttribute('data-bili-video-view'))html.removeAttribute('data-bili-navigation-hidden');
  else if(delta>8)html.setAttribute('data-bili-navigation-hidden','');
  if(Math.abs(delta)>8||y<16)lastY=y;
 },{passive:true});
 phonePortrait.addEventListener('change',syncPlayback);
 compactPhone.addEventListener('change',syncPlayback);
 window.addEventListener('resize',()=>{
  previewPageY=Math.max(0,scrollY);
  measurePreview();
  queueScrollPaint();
 },{passive:true});
 document.addEventListener('DOMContentLoaded',()=>{nextRead=0;syncPlayback();},{once:true});
 function bindSendingBar(bar){
  if(globalThis.BiliVideoHydration?.pending())return;
  const player=bar?.closest('.bpx-player-container');
  const inputBar=bar?.querySelector('.bpx-player-video-inputbar');
  if(sendingControls&&sendingControls.bar===bar&&sendingControls.inputBar===inputBar&&sendingControls.button.isConnected)return;
  sendingControls?.dispose();
  sendingControls=null;
  if(!bar||!player||!inputBar)return;

  const button=document.createElement('button');
  button.type='button';button.className='bili-mobile-danmaku-compose';
  function setOpen(open){
   bar.toggleAttribute('data-bili-composing',open);
   const label=open?'收起弹幕输入':'发弹幕';
   button.textContent=open?'×':'弹';
   button.setAttribute('aria-label',label);
   button.title=label;
   button.setAttribute('aria-expanded',String(open));
  }
  button.onclick=()=>{
   const open=!bar.hasAttribute('data-bili-composing');
   setOpen(open);
   const input=inputBar.querySelector('.bpx-player-dm-input');
   if(open&&input?.getClientRects().length&&!input.disabled&&!input.readOnly)input.focus({preventScroll:true});
  };
  const keys=new AbortController();
  bar.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||!bar.hasAttribute('data-bili-composing'))return;
   event.preventDefault();event.stopImmediatePropagation();
   setOpen(false);button.focus({preventScroll:true});
  },{capture:true,signal:keys.signal});
  const viewObserver=new MutationObserver(()=>{
   if(player.dataset.screen!=='normal'&&bar.hasAttribute('data-bili-composing'))setOpen(false);
  });
  viewObserver.observe(player,{attributes:true,attributeFilter:['data-screen']});
  setOpen(false);
  const native=bar.querySelector('.bpx-player-dm-root');
  if(native?.parentElement===bar)native.after(button);else bar.append(button);
  sendingControls={bar,inputBar,button,dispose(){
   keys.abort();viewObserver.disconnect();
   bar.removeAttribute('data-bili-composing');button.remove();
  }};
 }
 function bind(){
  const wrap=document.querySelector('.player-wrap'),bar=wrap?.querySelector('.bpx-player-sending-bar');
  bindSendingBar(bar);
 }
 let pending=false;
 const mountSelector='.player-wrap,.bpx-player-container,.bpx-player-sending-bar,.bpx-player-video-inputbar,video';
 new MutationObserver(records=>{
  if(pending||!globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))return;
  pending=true;
  requestAnimationFrame(()=>{pending=false;bind();syncPlayback();});
 }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
 bind();syncPlayback();
})();

