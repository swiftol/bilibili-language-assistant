// Runs before the site's first paint. The web client owns feed pages from the start.
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-first-paint'))return;
 const html=document.documentElement;
 // Leave Bilibili's server-rendered player DOM intact until its client has adopted it.
 globalThis.BiliVideoHydration = Object.freeze({
  pending: () => /\/video\//.test(location.pathname) && !!document.querySelector('#app[data-server-rendered]'),
  mountChanged(records,selector){
   return records.some(record=>{
    if(record.type==='attributes')return record.target.matches('#app,.bpx-player-container');
    if(record.target.closest?.('.bpx-player-row-dm-wrap,.bili-danmaku-x-dm,#bili-dual-subtitle-overlay,#commentapp'))return false;
    return [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches(selector)||node.querySelector(selector)));
   });
  }
 });
 if(!globalThis.BiliMobileLayouts){
  const key='bili-mobile-active-layout',notchKey='bili-mobile-home-wheel-notch';
  const read=(key,fallback)=>{try{return localStorage.getItem(key)??fallback;}catch{return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  html.dataset.biliMobileLayout=read(key,'1')==='2'?'2':'1';
  let notch=read(notchKey,'true')!=='false';
  const change=()=>document.dispatchEvent(new Event('bili-mobile-layout-change'));
  globalThis.BiliMobileLayouts={
   get layout(){return html.dataset.biliMobileLayout;},
   get blockNotch(){return notch;},
   setLayout(value){html.dataset.biliMobileLayout=value==='1'?'1':'2';write(key,this.layout);change();},
   setBlockNotch(value){notch=Boolean(value);write(notchKey,String(notch));change();}
  };
 }
 html.classList.add('bili-mobile-web');
 if(location.hostname==='t.bilibili.com')html.classList.add('bili-mobile-dynamic');
 if((location.hostname==='t.bilibili.com'&&/^\/\d+\/?$/.test(location.pathname))||
    (/^(?:www|t)\.bilibili\.com$/.test(location.hostname)&&/^\/opus\/\d+\/?$/.test(location.pathname)))
  html.classList.add('bili-mobile-dynamic-detail','bili-mobile-dynamic');
 if(location.hostname==='message.bilibili.com')html.classList.add('bili-mobile-message');
 if(location.hostname==='space.bilibili.com')html.classList.add('bili-mobile-space','bili-mobile-dynamic');
 if(location.hostname==='www.bilibili.com'){
  const blockerKey='bili-integration-blocker',rulesKey='bili-integrated-blocker-settings';
  const cacheKey='bili-mobile-show-video-promotions';
  try{html.toggleAttribute('data-bili-show-video-promotions',localStorage.getItem(cacheKey)==='true');}catch{}
  function syncPromotionSetting(){
   chrome.storage.local.get([blockerKey,rulesKey]).then(settings=>{
    const show=settings[blockerKey]===false||settings[rulesKey]?.hideNonVideoElements_Switch===false;
    html.toggleAttribute('data-bili-show-video-promotions',show);
    try{localStorage.setItem(cacheKey,String(show));}catch{}
   }).catch(()=>{});
  }
  syncPromotionSetting();
  chrome.storage.onChanged.addListener((changes,area)=>{
   if(area==='local'&&(changes[blockerKey]||changes[rulesKey]))syncPromotionSetting();
  });
 }
 const home=location.hostname==='www.bilibili.com'&&/^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/?)?$/i.test(location.pathname);
 if(!home&&/^#\/?bili-mobile-(?:home|popular)(?:\?|$)/.test(location.hash)){
  location.replace('https://www.bilibili.com/'+location.hash);
  return;
 }
 const feed=location.hostname==='t.bilibili.com'&&/^\/$/.test(location.pathname);
 const history=location.hostname==='www.bilibili.com'&&/^\/(?:[a-z]{2}\/)?(?:account\/)?history\/?$/.test(location.pathname);
 const search=location.hostname==='search.bilibili.com'&&!location.search.includes('native=1')&&/^\/(?:all|video)?\/?$/.test(location.pathname);
 const message=location.hostname==='message.bilibili.com'&&!location.search.includes('native=1')&&!location.hash.includes('whisper');
 if(home||feed||history||search||message){
  html.dataset.mobileAppPage=home?'home':feed?'dynamic':history?'history':message?'messages':'search';
  // Stop the original parser on pages owned entirely by the extension.
  window.stop();
  if(!document.head)html.prepend(document.createElement('head'));
  if(document.body)document.body.replaceChildren();
  else html.append(document.createElement('body'));
  document.title='哔哩哔哩';
 }
 const style=document.createElement('style');style.id='bili-mobile-first-paint';
 style.textContent=`
 html[data-mobile-app-page],html[data-mobile-app-active],html[data-bili-mobile-me]{background:#151b1f!important;color-scheme:dark}
 html[data-mobile-app-page] body,html[data-mobile-app-active] body{visibility:hidden!important}
 html[data-mobile-app-active]:not([data-mobile-app-page]) body{content-visibility:hidden}
 html[data-mobile-app-page] #bili-mobile-app,html[data-mobile-app-active] #bili-mobile-app,html[data-bili-mobile-me] #bili-mobile-me,#bili-mobile-web-nav{visibility:visible!important}
 html:is([data-mobile-app-page],[data-mobile-app-active]) :is(#bili-dual-native,#bili-language-external,#bili-language-host){display:none!important}
 html.bili-mobile-web .bili-header,html.bili-mobile-web .bili-header-m,html.bili-mobile-web #biliMainHeader{display:none!important}
 html.bili-mobile-web,html.bili-mobile-web body{width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;overflow-x:clip!important}
 #bili-mobile-web-nav{--nav-unit:1;height:calc(60px * var(--nav-unit) + env(safe-area-inset-bottom))!important;background:#182126fa!important;border-top:1px solid #ffffff12!important;color:#a8b8c0!important}
 #bili-mobile-web-nav a{flex:1;min-width:0!important;min-height:calc(52px * var(--nav-unit))!important;font-size:calc(11px * var(--nav-unit))!important;gap:calc(3px * var(--nav-unit))!important}
 #bili-mobile-web-nav a span{display:grid;place-items:center;width:calc(46px * var(--nav-unit));height:calc(27px * var(--nav-unit));border-radius:20px}
 #bili-mobile-web-nav a svg{width:calc(22px * var(--nav-unit));height:calc(22px * var(--nav-unit))}
 #bili-mobile-web-nav a[aria-current=page]{color:#99d7e6!important}#bili-mobile-web-nav a[aria-current=page] span{background:#334b56}
 `;html.append(style);
 document.addEventListener('loadedmetadata',event=>{
  const video=event.target;
  if(video.tagName==='VIDEO')video.toggleAttribute('data-bili-portrait-video',video.videoHeight>video.videoWidth);
 },true);
 document.addEventListener('loadeddata',event=>{
  const video=event.target;
  if(video.tagName==='VIDEO')video.setAttribute('data-bili-video-frame','');
 },true);
 document.addEventListener('emptied',event=>{
  if(event.target.tagName==='VIDEO'){
   event.target.removeAttribute('data-bili-portrait-video');
   event.target.removeAttribute('data-bili-video-frame');
  }
 },true);
 for(const type of ['mouseover','mouseenter','pointerover','pointerenter']){
  document.addEventListener(type,event=>{
   if(event.target.closest?.('.up-panel-container :is(.up-avatar,.up-info__avatar,.bili-avatar),.up-info-container :is(.up-avatar,.up-info__avatar,.bili-avatar)'))
    event.stopImmediatePropagation();
  },true);
 }
})();
