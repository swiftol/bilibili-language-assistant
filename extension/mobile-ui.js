(()=>{
 if(document.documentElement.dataset.mobileAppPage==='home')return;
 const css='@media (max-width:700px),(pointer:coarse){section{left:auto!important;right:calc(12px * var(--bili-mobile-zoom,1))!important;bottom:calc(68px * var(--bili-mobile-zoom,1))!important;width:calc(var(--bili-mobile-width,100vw) - 24px)!important;max-width:480px!important;box-sizing:border-box!important;margin:0!important;max-height:calc(var(--bili-mobile-height,100dvh) * .78)!important;padding:14px!important;transform:scale(var(--bili-mobile-zoom,1));transform-origin:bottom right;overscroll-behavior:contain;touch-action:pan-y}button,select,input[type=number],.ear-slot,.audio-chip{min-height:44px!important;box-sizing:border-box;touch-action:manipulation}button,select,input{font-size:16px!important}input[type=range]{height:34px!important;touch-action:pan-x}#launcher{right:calc(12px * var(--bili-mobile-zoom,1))!important;bottom:calc(72px * var(--bili-mobile-zoom,1))!important;min-height:44px!important;padding:10px 16px!important;transform:scale(var(--bili-mobile-zoom,1));transform-origin:bottom right}#bili-web-language-controls input[type=checkbox]{width:20px;height:20px;vertical-align:middle}.audio-pool{gap:8px!important}.ear-layout{grid-template-columns:minmax(0,1fr) 44px minmax(0,1fr)!important}.ear-value{overflow-wrap:anywhere}}';
 function apply(){
  const viewport=window.visualViewport;
  const width=viewport?.width||innerWidth;
  const height=viewport?.height||innerHeight;
  // Browser page zoom can change the layout width while visualViewport.scale stays the same.
  const unit=Math.max(.5,Math.min(4,width/(screen.width||width)));
  for(const host of document.querySelectorAll('#bili-dual-native,#bili-language-host')){
   host.style.setProperty('--bili-mobile-zoom',String(unit));
   host.style.setProperty('--bili-mobile-width',(width/unit)+'px');
   host.style.setProperty('--bili-mobile-height',(height/unit)+'px');
   const root=host.shadowRoot;
   if(!root||root.querySelector('#bili-mobile-style'))continue;
   const style=document.createElement('style');
   style.id='bili-mobile-style';
   style.textContent=css;
   root.append(style);
  }
 }
 new MutationObserver(records=>{
  if(records.some(record=>[...record.addedNodes].some(node=>node.id==='bili-dual-native'||node.id==='bili-language-host')))apply();
 }).observe(document.documentElement,{childList:true});
 window.addEventListener('resize',apply);
 window.visualViewport?.addEventListener('resize',apply);
 apply();
})();
