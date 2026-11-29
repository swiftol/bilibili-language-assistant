// Lock only the actual fullscreen video's orientation, never page fullscreen.
(()=>{
 if(location.hostname!=='www.bilibili.com'||!(navigator.maxTouchPoints>0||/Android|Mobile/i.test(navigator.userAgent)))return;
 const orientation=screen.orientation;
 if(!orientation?.lock||!orientation?.unlock)return;
 let request=null,exitFrame=0;
 const fullscreenRoot=()=>document.fullscreenElement||document.webkitFullscreenElement;
 function release(){
  const previous=request;request=null;
  if(previous&&(previous.pending||previous.locked)){try{orientation.unlock();}catch{}}
 }
 function fullscreenVideo(){
  const root=fullscreenRoot();
  if(!root)return null;
  if(root.tagName==='VIDEO')return root;
  return root.querySelector('.bpx-player-video-wrap video, .bilibili-player-video video')||root.querySelector('video');
 }
 function sync(){
  const root=fullscreenRoot();
  if(!root){
   if(request&&!exitFrame)exitFrame=requestAnimationFrame(()=>{
    // Flush the inline layout in landscape before permitting a portrait resize.
    document.documentElement.getBoundingClientRect();
    exitFrame=requestAnimationFrame(()=>{
     exitFrame=0;
     if(!fullscreenRoot())release();
    });
   });
   return;
  }
  if(exitFrame){cancelAnimationFrame(exitFrame);exitFrame=0;}
  const video=fullscreenVideo();
  if(!video||!video.videoWidth||!video.videoHeight)return;
  if(video.videoWidth<=video.videoHeight){release();return;}
  if(request?.root===root)return;
  release();
  if(orientation.type?.startsWith('landscape'))return;
  const current={root,pending:true,locked:false};request=current;
  try{
   Promise.resolve(orientation.lock('landscape')).then(()=>{
    current.pending=false;current.locked=true;
    // A lock can finish after the user has already left fullscreen.
    if(!request){try{orientation.unlock();}catch{}}
   },()=>{current.pending=false;});
  }catch{current.pending=false;}
 }
 document.addEventListener('fullscreenchange',sync,true);
 document.addEventListener('webkitfullscreenchange',sync,true);
 for(const event of ['loadedmetadata','resize'])document.addEventListener(event,eventInfo=>{if(eventInfo.target.tagName==='VIDEO')sync();},true);
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(exitFrame);exitFrame=0;release();});
 sync();
})();

