if(["www.bilibili.com","t.bilibili.com","message.bilibili.com","space.bilibili.com","search.bilibili.com"].includes(location.hostname)){try{
(() => {
  if (window.top !== window || globalThis.BiliVideoRoute) return;
  const origin = 'https://www.bilibili.com';
  const videoPath = /^\/(?:([a-z]{2,3}(?:-[a-z]{4})?)\/)?(video\/(?:BV[A-Za-z0-9]+|av\d+)\/?$)/i;
  const knownLocale = /^(?:zh-(?:hans|hant)|en|ja|th|vi|id|ar|pt|es|tr|ru|ms)$/i;
  const localeSlug = value => /^zh-(hans|hant)$/i.test(value) ? 'zh-' + value[3].toUpperCase() + value.slice(4).toLowerCase() : value.toLowerCase();
  const routePreference = 'bili-mobile-video-locale';
  const pathKey = pathname => videoPath.exec(pathname)?.[2].replace(/\/$/, '') || '';
  function pageLocale() {
    const segment = location.pathname.split('/')[1];
    if (knownLocale.test(segment)) return segment;
    try {
      const saved = localStorage.getItem(routePreference);
      if (knownLocale.test(saved)) return saved;
    } catch {}
    return 'zh-Hans';
  }
  function canonicalURL(value) {
    const url = new URL(value, origin);
    if (url.origin !== origin) return url;
    const match = videoPath.exec(url.pathname);
    if (!match || match[1]) return url;
    const site = url.searchParams.get('site')?.toUpperCase();
    if (site === 'CN' || (site !== 'OVERSEAS' && /(?:^|;\s*)user_site=CN(?:;|$)/.test(document.cookie))) return url;
    const requested = url.searchParams.get('lang');
    const locale = knownLocale.test(requested) ? requested : pageLocale();
    url.pathname = '/' + localeSlug(locale) + '/' + match[2];
    return url;
  }
  // A target=_blank from a standalone window gets a separate Vivaldi toolbar.
  // Keep the whole profile -> video chain in the same browsing context.
  function appWindow() {
    return matchMedia('(display-mode: standalone)').matches &&
      (navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches);
  }
  function appURL(raw) {
    if (typeof raw !== 'string' || raw.length > 8192) return null;
    let u;
    try { u = new URL(raw); } catch { return null; }
    if (u.protocol !== 'https:' || u.port || u.username || u.password) return null;
    if (u.hostname === 'space.bilibili.com' && /^\/[1-9]\d{0,19}(?:\/(?:video|dynamic|upload\/video)?)?\/?$/.test(u.pathname)) return u;
    if (u.hostname === 'b23.tv' && /^\/[a-zA-Z0-9_-]{3,48}\/?$/.test(u.pathname)) return u;
    if (!['www.bilibili.com','m.bilibili.com','bilibili.com'].includes(u.hostname)) return null;
    const match = videoPath.exec(u.pathname);
    if (!match || (match[1] && !knownLocale.test(match[1]))) return null;
    u.hostname = 'www.bilibili.com';
    return canonicalURL(u.href);
  }
  function routeStandalone(event) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey || !appWindow()) return;
    const path = event.composedPath();
    const link = path.find(n => n instanceof HTMLAnchorElement && n.hasAttribute('href'));
    if (link?.hasAttribute('download') || path.some(n => n?.isContentEditable ||
        n?.matches?.('button,input,select,textarea,.watch-later-video,[data-bili-card-actions]'))) return;
    const message = location.hostname === 'message.bilibili.com';
    const viaProfile = location.hostname === 'space.bilibili.com';
    const target = link?.target || document.querySelector('base[target]')?.target;
    // Do not intercept the built-in fast player, feed history, or recommendation handler.
    if (!viaProfile && !message && (!target || /^_(?:self|top|parent)$/i.test(target))) return;
    if (link?.matches('.rcmd-tab .video-page-card-small .upname > a') &&
        !document.documentElement.hasAttribute('data-bili-recommend-uploader-links')) return;
    let href = link?.href;
    if (!href && message) {
      const data = path.find(n => n?.matches?.('[data-url],[data-href]'))?.dataset;
      const raw = data?.url || data?.href;
      if (raw) try { href = new URL(raw,location.href).href; } catch { return; }
    }
    const url = appURL(href);
    if (!url) return;
    if (!viaProfile && !message && link && url.hostname === 'www.bilibili.com') {
      // Keep click handlers, including same-document playback on the main site.
      link.target = '_self';
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(url.href);
  }
  window.addEventListener('click', routeStandalone, true);
  globalThis.BiliVideoRoute = Object.freeze({canonicalURL, pathKey, appWindow, appURL});
  if (location.origin === origin) {
    const locale = videoPath.exec(location.pathname)?.[1];
    if (knownLocale.test(locale)) {
      try { localStorage.setItem(routePreference, locale); } catch {}
    } else if (pathKey(location.pathname)) {
      const target = canonicalURL(location.href);
      if (target.href !== location.href) location.replace(target.href);
    }
  }
  function canonicalizeLink(event) {
    const link = event.composedPath().find(node => node instanceof HTMLAnchorElement && node.hasAttribute('href'));
    if (!link) return;
    try {
      const url = canonicalURL(link.href);
      if (url.href !== link.href) link.href = url.href;
    } catch {}
  }
  document.addEventListener('click', canonicalizeLink, true);
  document.addEventListener('auxclick', canonicalizeLink, true);
  if (location.origin !== origin) return;
  document.addEventListener('click', event => {
    const target = event.target;
    if (event.defaultPrevented || event.button !== 0 || !(target instanceof Element) ||
        target.closest('button,input,select,textarea,[role=button],.watch-later-video,[data-bili-card-actions]')) return;
    const translation = target.closest('.bili-ja-zh-original[data-font-region=recommend]');
    const card = translation?.previousElementSibling || target.closest('.video-page-card-small');
    if (!card?.matches('.rcmd-tab .video-page-card-small')) return;
    const clickedLink = target.closest('a');
    if (clickedLink && (!clickedLink.matches('.upname > a') ||
        document.documentElement.hasAttribute('data-bili-recommend-uploader-links'))) return;
    const videoLink = card.querySelector('a.video-awesome-img[href],.info > a[href*="/video/"]');
    if (!videoLink) return;
    event.preventDefault();
    videoLink.dispatchEvent(new MouseEvent('click', {
      bubbles: true, cancelable: true, composed: true, view: window, detail: event.detail,
      ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey
    }));
  });
})();

;
globalThis.BiliPageScale = {
  key: 'bili-page-scale',
  normalize(value) {
    const fixedPercent = Number(value?.percent);
    return {
      mode: value?.mode === 'manual' ? 'manual' : 'auto',
      percent: Number.isFinite(fixedPercent) ? Math.max(75, Math.min(150, fixedPercent)) : 100
    };
  }
};

;
(() => {
  if (window.top !== window || !matchMedia('(any-pointer: coarse)').matches
      || Math.min(screen.width, screen.height) > 699 || globalThis.biliPageScaleStarted) return;
  globalThis.biliPageScaleStarted = true;

  // A browser page zoom of 2.72 can be correct on a 360px phone if Android
  // is also fitting a 980px desktop viewport (scale 0.367). Measure both.
  let timer, pending = false, changed = false, last = '', retry = false;
  function read() {
    if (document.hidden || document.fullscreenElement) return;
    const width = screen.width, v = window.visualViewport;
    if (!v || width < 240 || width > 1400 || !v.width) return;
    const visible = Math.round(v.width), scale = Math.round(v.scale * 1000);
    return {width, visible, scale};
  }
  function schedule() {
    clearTimeout(timer);
    const snapshot = read();
    if (!snapshot || document.readyState === 'loading') return;
    timer = setTimeout(() => apply(JSON.stringify(snapshot)), 100);
  }
  async function apply(key) {
    const metric = read();
    if (!metric) return;
    if (JSON.stringify(metric) !== key) { schedule(); return; }
    if (pending) { retry = true; return; }
    if (!changed && key === last) return;
    const explicit = changed;
    pending = true;
    changed = false;
    try {
      const answer = await chrome.runtime.sendMessage({type:'bili-stable-phone-fit', explicit, metric});
      if (answer?.ok) last = key;
    } catch { /* old extension context or tab left */ }
    finally {
      pending = false;
      if (retry || changed) { retry = false; schedule(); }
    }
  }
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area !== 'local' || !changes[BiliPageScale.key]) return;
    changed = true;
    schedule();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) last = ''; schedule(); });
  window.visualViewport?.addEventListener('resize', schedule, {passive:true});
  for (const name of ['visibilitychange','fullscreenchange','DOMContentLoaded'])
    document.addEventListener(name, schedule);
  schedule();
})();

;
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
  if(home && !matchMedia('(display-mode: standalone)').matches){
   // Prepare the install option after initializing the home shell, never on the video route.
   setTimeout(() => {
    try {
     // Add a local install manifest on the Bilibili home page only. No worker or remote assets.
     (() => {
       'use strict';
       const root = 'https://www.bilibili.com/';
       if (window.top !== window || location.origin + '/' !== root ||
           !/^\/(?:(?:zh-(?:hans|hant)|en|ja|th|vi|id|ar|pt|es|tr|ru|ms)\/?)?$/i.test(location.pathname) ||
           matchMedia('(display-mode: standalone)').matches ||
           !document.head || document.querySelector('link[rel~="manifest" i]')) return;

       function icon(side) {
         const canvas = document.createElement('canvas');
         canvas.width = canvas.height = side;
         const ctx = canvas.getContext('2d');
         if (!ctx) return null;
         ctx.fillStyle = '#1b282f';
         ctx.fillRect(0, 0, side, side);
         ctx.fillStyle = '#85d9ec';
         ctx.font = 'bold ' + Math.round(side * 0.56) + 'px sans-serif';
         ctx.textAlign = 'center';
         ctx.textBaseline = 'middle';
         ctx.fillText('B', side * 0.5, side * 0.53);
         const src = canvas.toDataURL('image/png');
         if (!src.startsWith('data:image/png;base64,')) return null;
         return {src, sizes: side + 'x' + side, type: 'image/png', purpose: 'any'};
       }

       const icons = [192, 512].map(icon);
       if (icons.includes(null)) return;
       // Never persist tracking parameters, private links, or other fragments.
       const start = new URL(location.pathname, root);
       if (location.hash === '#bili-mobile-popular') start.hash = location.hash;
       const spec = {
         name: 'B站 · 手机网页', short_name: 'B站', id: root, scope: root,
         start_url: start.href, display: 'standalone',
         theme_color: '#161d21', background_color: '#161d21', icons
       };
       const link = document.createElement('link');
       link.rel = 'manifest';
       link.id = 'bili-desktop-install';
       // The URL is local to this document and released when the page unloads.
       link.href = URL.createObjectURL(new Blob([JSON.stringify(spec)], {type: 'application/manifest+json'}));
       document.head.appendChild(link);
     })();
    } catch (error) { console.warn('B站桌面安装：本次未添加清单', error); }
   }, 0);
  }
 }
 const style=document.createElement('style');style.id='bili-mobile-first-paint';
 style.textContent=`
 html[data-mobile-app-page],html[data-mobile-app-active],html[data-bili-mobile-me]{background:#151b1f!important;color-scheme:dark}
 html[data-mobile-app-page] body,html[data-mobile-app-active] body{visibility:hidden!important}
 html[data-mobile-app-active]:not([data-mobile-app-page]) body{content-visibility:hidden}
 html[data-mobile-app-page] #bili-mobile-app,html[data-mobile-app-active] #bili-mobile-app,html[data-bili-mobile-me] #bili-mobile-me,#bili-mobile-web-nav{visibility:visible!important}
 html:is([data-mobile-app-page],[data-mobile-app-active]) :is(#bili-dual-native,#bili-language-host){display:none!important}
 html.bili-mobile-web .bili-header,html.bili-mobile-web .bili-header-m,html.bili-mobile-web #biliMainHeader{display:none!important}
 html.bili-mobile-web,html.bili-mobile-web body{width:100%!important;min-width:0!important;max-width:100%!important;margin:0!important;overflow-x:clip!important}
 #bili-mobile-web-nav{height:var(--bili-nav-inset-bottom,60px)!important;background:#182126fa!important;border-top:1px solid #ffffff12!important;color:#a8b8c0!important}
 #bili-mobile-web-nav a{flex:1;min-width:0!important;min-height:calc(var(--bili-nav-hit,52px) * var(--bili-nav-unit,1))!important;font-size:calc(11px * var(--bili-nav-unit,1))!important;gap:calc(var(--bili-nav-gap,3px) * var(--bili-nav-unit,1))!important}
 #bili-mobile-web-nav a span{display:grid;place-items:center;width:calc(var(--bili-nav-pill-w,46px) * var(--bili-nav-unit,1));height:calc(var(--bili-nav-pill-h,27px) * var(--bili-nav-unit,1));border-radius:20px}
 #bili-mobile-web-nav a svg{width:calc(var(--bili-nav-glyph,22px) * var(--bili-nav-unit,1));height:calc(var(--bili-nav-glyph,22px) * var(--bili-nav-unit,1))}
 #bili-mobile-web-nav a[aria-current=page]{color:#99d7e6!important}#bili-mobile-web-nav a[aria-current=page] span{background:#334b56}
 `;html.append(style);
 const pendingFrames=new WeakMap();
 function cancelFrame(video){
  const frame=pendingFrames.get(video);
  if(frame===undefined)return;
  pendingFrames.delete(video);
  video.cancelVideoFrameCallback(frame);
 }
 document.addEventListener('loadedmetadata',event=>{
  const video=event.target;
  if(video.tagName!=='VIDEO')return;
  if(!video.requestVideoFrameCallback||!video.closest('.player-wrap,.bpx-player-container')||
     pendingFrames.has(video)||video.hasAttribute('data-bili-video-frame'))return;
  const frame=video.requestVideoFrameCallback(()=>{
   if(pendingFrames.get(video)!==frame)return;
   pendingFrames.delete(video);
   video.setAttribute('data-bili-video-frame','');
  });
  pendingFrames.set(video,frame);
 },true);
 document.addEventListener('loadeddata',event=>{
  const video=event.target;
  if(video.tagName!=='VIDEO')return;
  cancelFrame(video);
  video.setAttribute('data-bili-video-frame','');
 },true);
 document.addEventListener('emptied',event=>{
  const video=event.target;
  if(video.tagName!=='VIDEO')return;
  cancelFrame(video);
  video.removeAttribute('data-bili-video-frame');
 },true);
 // Touch video: mouseenter fires on the *wrapper* as well as the inner link.
 // Keep taps, touch/pointer moves, focus, follow, and message actions native.
 if(location.hostname==='www.bilibili.com'&&html.hasAttribute('data-bili-touch-viewport')){
  const upHoverTarget='.video-container-v1 :is(.up-info--left,.up-info__detail,.up-avatar-wrap,.up-avatar,.up-info__avatar,.up-name,.up-panel-container .bili-avatar,.membersinfo-upcard .avatar,.membersinfo-upcard .staff-name,.subtitle-maker-name)';
  function stopUpCardHover(event){
   if(event.target.closest?.(upHoverTarget))event.stopPropagation();
  }
  for(const type of ['mouseover','mouseenter','pointerover','pointerenter'])
   document.addEventListener(type,stopUpCardHover,{capture:true,passive:true});
 }
})();

;
(() => {
  if (!document.documentElement.classList.contains('bili-mobile-dynamic-detail')) return;

  const carousel = '.horizontal-scroll-album__content';
  const viewer = '.bili-album__watch__content';
  let swipe = null;
  let suppressClick = null;

  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    swipe = null;
    if (!event.isPrimary) return;
    suppressClick = null;
    const surface = event.target.closest(`${carousel},${viewer}`);
    if (!surface || event.target.closest('button,a[href],input,[role=button]')) return;
    swipe = { surface, id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false };
  }, { capture: true, passive: true });

  document.addEventListener('pointermove', event => {
    if (swipe?.id !== event.pointerId || swipe.horizontal) return;
    const dx = Math.abs(event.clientX - swipe.x);
    const dy = Math.abs(event.clientY - swipe.y);
    if (Math.max(dx, dy) < 10) return;
    if (dy >= dx) {
      swipe = null;
      return;
    }
    if (dx >= dy * 1.25) {
      swipe.horizontal = true;
      suppressClick = swipe.surface;
    }
  }, { capture: true, passive: true });

  document.addEventListener('pointerup', event => {
    const current = swipe;
    if (current?.id !== event.pointerId) return;
    swipe = null;
    if (!current.horizontal || !current.surface.isConnected) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (Math.abs(dx) < Math.max(36, Math.abs(dy) * 1.25)) return;
    const direction = dx < 0 ? 'next' : 'prev';
    const control = current.surface.matches(carousel)
      ? current.surface.closest('.horizontal-scroll-album')?.querySelector(`.horizontal-scroll-album__nav__${direction}`)
      : current.surface.querySelector(`.bili-album__watch__content__${direction}`);
    control?.click();
  }, { capture: true, passive: true });

  document.addEventListener('pointercancel', event => {
    if (swipe?.id === event.pointerId) swipe = null;
  }, { capture: true, passive: true });

  document.addEventListener('click', event => {
    if (event.isTrusted && event.pointerType === 'touch' && suppressClick?.contains(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
})();

;
(() => {
 const languages=[['zh','中文'],['ja','日语'],['en','英语']];
 const regions=['subtitle','danmaku','comments','home','video','recommend','dynamic','space','history','other'];
 const regionKeys=regions.flatMap(region=>languages.map(([lang])=>region+'-'+lang));
 const keys=[...languages.map(([lang])=>'global-'+lang),...regionKeys];
 const prefix='bili-text-color:';
 const listeners=new Map(),values={};
 const valid=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);
 const storage=globalThis.chrome?.storage;
 const remember=(key,value)=>{try{localStorage.setItem(prefix+key,value??'');}catch{}};
 const effective=key=>values[key]??values['global-'+key.slice(-2)]??null;
 let colorEventPending=false;
 function notify(){
  if(colorEventPending)return;
  colorEventPending=true;
  queueMicrotask(()=>{colorEventPending=false;document.dispatchEvent(new Event('bili-web-colors-changed'));});
 }
 function updatePanels(){
  for(const [panel,update] of listeners){if(panel.isConnected)update();else listeners.delete(panel);}
 }
 function paintRegion(key){
  const style=document.documentElement.style;
  const color=effective(key),property='--bili-color-'+key;
  if(style.getPropertyValue(property)===(color||''))return;
  if(color)style.setProperty(property,color);
  else style.removeProperty(property);
  if(key==='danmaku-zh')document.documentElement.toggleAttribute('data-bili-danmaku-custom-color',!!color);
  if(!key.startsWith('subtitle-')&&!key.startsWith('danmaku-'))notify();
 }
 function paint(key,value){
  values[key]=valid(value)?value.toLowerCase():null;
  if(key.startsWith('global-'))for(const region of regions)paintRegion(region+key.slice(6));
  else paintRegion(key);
 }
 let legacy={};
 try{legacy=JSON.parse(localStorage.getItem('bili-video-subtitle-colors')||'{}')||{};}catch{}
 for(const key of keys){
  const cached=localStorage.getItem(prefix+key);
  paint(key,cached??(key.startsWith('subtitle-')?legacy[key.slice(9)]:null));
 }
 const generations=new Map();
 const pendingWrites=new Map();
 storage?.local.get(keys.map(key=>prefix+key)).then(saved=>{
  const migration={};
  for(const key of keys){
   if(generations.has(key))continue;
   if(Object.hasOwn(saved,prefix+key)){
    paint(key,saved[prefix+key]);remember(key,values[key]);
   }else if(values[key])migration[prefix+key]=values[key];
  }
  // Older versions copied global colors into every area. Recover the common color
  // only when all areas were set, keeping the differing colors as overrides.
  for(const [lang] of languages){
   const globalKey='global-'+lang,related=regions.map(region=>region+'-'+lang);
   if(Object.hasOwn(saved,prefix+globalKey)||localStorage.getItem(prefix+globalKey)!==null||
      [globalKey,...related].some(key=>generations.has(key)))continue;
   const colors=related.map(key=>values[key]);
   const base=colors.every(Boolean)&&colors.find(color=>colors.filter(other=>other===color).length>colors.length/2);
   if(base)for(const key of related.filter(key=>values[key]===base)){
    paint(key,null);remember(key,null);migration[prefix+key]=null;
   }
   paint(globalKey,base||null);remember(globalKey,base||null);migration[prefix+globalKey]=base||null;
  }
  if(Object.keys(migration).length)storage.local.set(migration);
  updatePanels();
 }).catch(()=>{});
 storage?.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  let updated=false;
  for(const key of keys){
   const change=changes[prefix+key];
   if(!change)continue;
   if(pendingWrites.has(key))continue;
   paint(key,change.newValue);remember(key,values[key]);updated=true;
  }
  if(updated)updatePanels();
 });
 function save(targets,value){
  const patch={};
  for(const key of targets){
   if((values[key]??null)===value&&localStorage.getItem(prefix+key)!==null)continue;
   generations.set(key,true);paint(key,value);remember(key,value);
   patch[prefix+key]=value;
  }
  const changed=Object.keys(patch);
  if(storage&&changed.length){
   const write=storage.local.set(patch);
   for(const key of targets)if(Object.hasOwn(patch,prefix+key))pendingWrites.set(key,write);
   write.catch(()=>{}).finally(()=>{
    for(const key of targets)if(pendingWrites.get(key)===write)pendingWrites.delete(key);
   });
  }
  updatePanels();
 }
 function mount(container,regionFor,scope){
  const panel=document.createElement('div');panel.className='bili-text-colors';
  const rows=[];
  for(const [lang,label] of languages){
   const row=document.createElement('div'),name=document.createElement('span');
   const picker=document.createElement('input'),hex=document.createElement('input'),reset=document.createElement('button');
   const keyFor=()=> (regionFor?regionFor():'global')+'-'+lang;
   name.textContent=label;
   picker.type='color';picker.setAttribute('aria-label',scope+label+'选色');
   hex.type='text';hex.maxLength=7;hex.spellcheck=false;hex.setAttribute('aria-label',scope+label+'色号');
   reset.type='button';reset.textContent=regionFor?'跟随全局':'恢复默认';reset.setAttribute('aria-label','恢复'+scope+label);
   picker.oninput=picker.onchange=()=>save([keyFor()],picker.value);
   const commitHex=()=>{
    const typed=hex.value.trim().toLowerCase();
    const value=typed.startsWith('#')?typed:'#'+typed;
    if(valid(value))save([keyFor()],value);
   };
   hex.oninput=commitHex;
   hex.onchange=commitHex;
   hex.onblur=()=>update();
   hex.onkeydown=event=>{
    if(event.key==='Enter'){event.preventDefault();commitHex();hex.blur();}
   };
   reset.onclick=()=>save([keyFor()],null);
   row.append(name,picker,hex,reset);panel.append(row);
   rows.push({keyFor,picker,hex,reset});
  }
  function update(){
   for(const {keyFor,picker,hex,reset} of rows){
    const key=keyFor(),own=values[key],color=effective(key);
    if(picker.value!==(color||'#ffffff'))picker.value=color||'#ffffff';
    if(panel.getRootNode().activeElement!==hex)hex.value=own||'';
    hex.placeholder=regionFor?(color||'跟随全局'):'默认';
    reset.disabled=!own;
   }
  }
  container.append(panel);listeners.set(panel,update);update();
  return update;
 }
 const decorated=new WeakSet();
 function decorate(root){
  const fonts=root.getElementById('player-fonts-pane');
  if(!fonts)return;
  if(!decorated.has(fonts)){
   decorated.add(fonts);
   const card=document.createElement('fieldset'),legend=document.createElement('legend');
   card.className='bili-font-card';legend.textContent='全局配色';
   card.append(legend);fonts.prepend(card);mount(card,null,'全局');
  }
  for(const [id,region,scope] of [
   ['bili-subtitle-font-settings','subtitle','视频字幕'],
   ['bili-dm-font-settings','danmaku','弹幕'],
   ['bili-comment-font-settings','comments','评论区'],
   ['bili-page-font-settings',null,'当前网页区域']
  ]){
   const card=root.getElementById(id);
   if(!card||decorated.has(card))continue;
   decorated.add(card);
   const select=region?null:card.querySelector('select');
   const regionFor=()=>region||select?.value||'other';
   const details=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent='区域配色';details.append(summary);card.append(details);
   const update=mount(details,regionFor,scope);
   const preview=()=>{
    for(const [lang] of languages){
     const fallback=region==='subtitle'?'white':lang==='ja'?'#d8d6fa':lang==='en'?'#afd5e9':'inherit';
     for(const row of card.querySelectorAll('.bili-font-preview [lang='+lang+']'))row.style.color='var(--bili-color-'+regionFor()+'-'+lang+','+fallback+')';
    }
   };
   select?.addEventListener('change',()=>{update();preview();});
   preview();
  }
 }
 globalThis.BiliTextColors={decorate,mount};
})();

;
(()=>{
 if(globalThis.BiliMobileButtonSettings)return;
 const layouts=globalThis.BiliMobileLayouts;
 let preset=layouts?.layout||'2';
 const storageKey=()=>preset==='1'?'bili-mobile-button-layout-one-v1':'bili-mobile-button-layout-v1';
 const labels={like:'点赞',coin:'投币',fav:'收藏',share:'转发'};
 const defaults={order:Object.keys(labels),align:'left',size:40,icon:19,playerSize:38,playerIcon:17};
 function read(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(storageKey())||'{}')||{};}catch{}
  const config={...defaults,order:[...defaults.order],...saved};
  if(!Array.isArray(config.order)||new Set(config.order).size!==4||
     config.order.length!==4||!config.order.every(id=>Object.hasOwn(labels,id)))config.order=[...defaults.order];
  return config;
 }
 let config=read(),render=()=>{};
 const sizes=[['size','视频页按钮大小',32,60],['icon','视频页图标大小',14,30],
  ['playerSize','画面内按钮大小',32,64],['playerIcon','画面内图标大小',13,32]];
 const html=document.documentElement;
 function apply(){
  for(const [id,,min,max] of sizes){
   config[id]=Math.max(min,Math.min(max,Number(config[id])||defaults[id]));
   html.style.setProperty('--bili-mobile-button-'+id,config[id]+'px');
  }
  html.style.setProperty('--bili-mobile-button-align',({left:'start',center:'center',right:'end'})[config.align]||'start');
  config.order.forEach((id,i)=>html.style.setProperty('--bili-mobile-button-order-'+id,String(i)));
 }
 function save(){localStorage.setItem(storageKey(),JSON.stringify(config));apply();}
 apply();
 document.addEventListener('bili-mobile-layout-change',()=>{
  if(!layouts||layouts.layout===preset)return;
  preset=layouts.layout;config=read();apply();render();
 });
 function mount(){
 const root=document.getElementById('bili-dual-native')?.shadowRoot;
 const section=root?.querySelector('section');
 if(!section||section.querySelector("#bili-mobile-button-settings"))return;
 const group=document.createElement('details');
 group.id='bili-mobile-button-settings';
 group.dataset.playerPane='subtitles';
 group.hidden=root.querySelector('[data-player-tab="subtitles"]')?.getAttribute('aria-selected')==='false';
 const summary=document.createElement('summary');summary.textContent='按钮布局与大小';
 render=()=>{
 group.replaceChildren(summary);
 if(layouts){
  const label=document.createElement('label');label.textContent='界面布局 ';
  const choice=document.createElement('select');
  choice.add(new Option('布局 2','2'));choice.add(new Option('布局 1','1'));
  choice.value=preset;choice.onchange=()=>layouts.setLayout(choice.value);
  label.append(choice);group.append(label);
 }
 const alignment=document.createElement('label');alignment.textContent='视频页按钮位置 ';
 const select=document.createElement('select');
 for(const [value,label] of [['left','左'],['center','居中'],['right','右']])select.add(new Option(label,value));
 select.value=config.align;select.onchange=()=>{config.align=select.value;save();};
 alignment.append(select);group.append(alignment);
 const order=document.createElement('div');
 function renderOrder(){
  order.replaceChildren();
  config.order.forEach((id,index)=>{
   const label=document.createElement('label');
   label.textContent=(preset==='1'?'从左第 '+(index+1)+' 项':['左上','右上','左下','右下'][index])+' ';
   const input=document.createElement('select');
   for(const [key,name] of Object.entries(labels))input.add(new Option(name,key));
   input.value=id;
   input.onchange=()=>{
    const next=config.order.indexOf(input.value);
    [config.order[index],config.order[next]]=[config.order[next],config.order[index]];
    save();renderOrder();
   };
   label.append(input);order.append(label);
  });
 }
 renderOrder();group.append(order);
 for(const [id,title,min,max] of sizes){
  const label=document.createElement('label');label.textContent=title+' ';
  const slider=document.createElement('input'),output=document.createElement('output');
  slider.type='range';slider.min=min;slider.max=max;slider.value=config[id];
  output.textContent=slider.value+' px';
  slider.oninput=()=>{config[id]=Number(slider.value);output.textContent=slider.value+' px';save();};
  label.append(output,slider);group.append(label);
 }
 };
 render();section.append(group);
 }
 globalThis.BiliMobileButtonSettings={mount};
})();

;
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const easing = 'cubic-bezier(.2,.72,.25,1)';
  const barWidth = 48;

  function indicator(tabs, bar) {
    bar.style.width = barWidth + 'px';
    bar.style.transformOrigin = 'left center';
    let positions = [];
    let animation;
    function measure() {
      const bounds = tabs.getBoundingClientRect();
      positions = [...tabs.querySelectorAll('[role=tab]')].map(tab => {
        const box = tab.getBoundingClientRect();
        const width = tabs.classList?.contains('bili-mobile-video-tablist') ? 28 : Math.max(20, Math.min(68, box.width - 14));
        return {left: box.left - bounds.left + tabs.scrollLeft + (box.width - width) / 2, width};
      });
      if (bar.hidden !== (positions.length < 2)) bar.hidden = positions.length < 2;
    }
    function shape(from, to, progress) {
      const a = positions[from], b = positions[to];
      if (!a || !b) return null;
      const stretch = Math.sin(Math.PI * progress) * Math.min(16, Math.abs(b.left - a.left) / 6);
      const left = a.left + (b.left - a.left) * progress - stretch / 2;
      const width = a.width + (b.width - a.width) * progress + stretch;
      return {transform: `translate3d(${left}px,0,0) scaleX(${width / barWidth})`};
    }
    function move(from, to = from, progress = 0) {
      animation?.cancel();
      animation = null;
      const next = shape(from, to, progress);
      if (next) Object.assign(bar.style, next);
    }
    function settle(from, to, progress, end, options) {
      move(from, to, end);
      const keyframes = Array.from({length: 7}, (_, index) => shape(from, to, progress + (end - progress) * index / 6));
      if (keyframes[0]) animation = bar.animate(keyframes, options);
    }
    return {measure, move, settle};
  }

  function acceptsSwipe(distance, width, elapsed) {
    return distance >= Math.min(42, width * .11) ||
      (distance >= 16 && distance / Math.max(1, elapsed) >= .28);
  }

  function settleOptions(distance, width) {
    return {duration: Math.min(235, 125 + Math.abs(distance) / width * 100), easing, fill: 'forwards'};
  }

  globalThis.BiliMobileTabMotion = {indicator, acceptsSwipe, settleOptions, motion};
})();

;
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
@media(max-width:390px){html.bili-mobile-web .bpx-player-container[data-screen=normal] .bpx-player-sending-bar:not([data-bili-composing]){gap:2px!important;padding-inline:4px!important}}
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
 html[data-bili-video-view]:not([data-mobile-app-active],[data-bili-mobile-me]) #bili-mobile-web-nav{transition:transform .18s ease}
 html[data-bili-video-view][data-bili-navigation-hidden]:not([data-mobile-app-active],[data-bili-mobile-me]) #bili-mobile-web-nav{transform:translateY(100%)!important;pointer-events:none}
 html[data-bili-video-view][data-bili-navigation-hidden][data-bili-nav-position=right]:not([data-mobile-app-active],[data-bili-mobile-me]) #bili-mobile-web-nav{transform:translateX(calc(100% + env(safe-area-inset-right)))!important}
}

.bili-mobile-resume-playback{display:none}
@property --bili-scroll-player-height{
 syntax:'<length>';inherits:true;initial-value:0px
}
@keyframes bili-scroll-player-resize{
 from{--bili-scroll-player-height:var(--bili-native-slot-height)}
 to{--bili-scroll-player-height:var(--bili-native-floor)}
}
@keyframes bili-scroll-picture-scale{
 from{scale:1}
 to{scale:var(--bili-picture-compact-scale)}
}
@keyframes bili-scroll-player-top{
 from{translate:0 0}
 to{translate:0 var(--bili-picture-travel)}
}
@media (max-width:699px) and (orientation:portrait){
 @supports (animation-timeline:scroll(root block)) and (animation-range:0px 1px){
  html.bili-mobile-web[data-bili-portrait-page]:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen))
    .left-container:not([data-bili-inline-header]) .player-wrap:not([data-bili-mobile-floating],:has(.bpx-player-container:is([data-screen="mini"],[data-screen="web"],[data-screen="full"],.bpx-state-mini,[data-bili-fast-full]))){
   --bili-native-slot-height:calc(var(--bili-first-frame-height) + var(--mobile-player-bar-height));
   --bili-native-floor:calc(56.25vw + var(--mobile-player-bar-height));
   --bili-scroll-player-height:var(--bili-native-slot-height);
   animation:bili-scroll-player-resize 1ms linear both;
   animation-timeline:scroll(root block);
   animation-range:0px calc(var(--bili-native-slot-height) - var(--bili-native-floor));
   & > #bilibili-player{
    inset:auto 0 0!important;height:var(--bili-scroll-player-height)!important
   }
   & > #bilibili-player-placeholder{
    inset:auto 0 var(--mobile-player-bar-height)!important;
    height:calc(var(--bili-scroll-player-height) - var(--mobile-player-bar-height))!important
   }
  }
 }
 html.bili-mobile-web[data-bili-paused-scroll]{overflow-anchor:none}
 html.bili-mobile-web .video-container-v1[data-mobile-panel]{
  min-block-size:var(--bili-panel-scroll-room,0px)
 }
 /* One in-flow height, even when pausing deep in recommendations. Sticky
    clamps the header to its original position before JS can observe a fling.
    An end margin here would expose a blank strip above the first item. */
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] > :is(.bili-mobile-video-header,.player-wrap){
  --bili-player-sticky-top:calc(var(--bili-native-floor) - var(--bili-inline-full-height));
  margin-block-end:0!important
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] .player-wrap:not([data-bili-mobile-floating]){
  --bili-native-slot-height:var(--bili-inline-full-height);
  --bili-visible-player-height:var(--bili-native-floor);
  --bili-rendered-player-height:max(var(--bili-inline-compact-height),var(--bili-visible-player-height));
  height:var(--bili-inline-full-height)!important;
  aspect-ratio:auto!important;box-sizing:border-box!important;padding:0!important
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-native-collapse] .player-wrap:not([data-bili-mobile-floating],[data-bili-native-fade]){
  --bili-visible-player-height:var(--bili-scroll-player-height)
 }
 .left-container[data-bili-native-collapse] .player-wrap:not([data-bili-native-fade]):is(:not([data-bili-picture-scale]),[data-bili-mobile-paused-preview]){
  animation:bili-scroll-player-resize 1ms linear both;
  animation-timeline:scroll(root block);
  animation-range:0px calc(var(--bili-native-slot-height) - var(--bili-native-floor))
 }
 @supports (opacity:calc(1px / 1px)){
  .left-container[data-bili-native-collapse] .player-wrap[data-bili-mobile-paused-preview]:not([data-bili-native-fade]){
   --bili-resume-opacity:clamp(0,calc((var(--bili-inline-compact-height) - var(--bili-visible-player-height)) / (var(--bili-inline-compact-height) - var(--mobile-player-bar-height))),1)
  }
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] > #bili-mobile-video-tabs{
  inset-block-start:var(--bili-native-floor)!important
 }
 /* Once the picture reaches its floor, keep its rendered size and carry it
    past the top edge with the full-height slot. */
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] .player-wrap:not([data-bili-mobile-floating]) > #bilibili-player{
  inset:auto 0 0!important;
  height:var(--bili-rendered-player-height)!important
 }
 /* Keep the media and control layout fixed. The sticky slot moves the
    control row, while the portrait picture scales around its bottom edge. */
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] .player-wrap[data-bili-picture-scale] > #bilibili-player{
  height:var(--bili-inline-full-height)!important
 }
 .left-container[data-bili-inline-header] .player-wrap[data-bili-picture-scale] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) .bpx-player-video-area{
  --bili-picture-travel:calc(var(--bili-inline-full-height) - var(--bili-inline-compact-height));
  --bili-picture-area:calc(var(--bili-inline-full-height) - var(--mobile-player-bar-height));
  --bili-picture-compact-scale:calc((var(--bili-inline-compact-height) - var(--mobile-player-bar-height)) / var(--bili-picture-area));
  --bili-picture-offset:calc(var(--bili-inline-full-height) - var(--bili-rendered-player-height))
 }
 .left-container[data-bili-inline-header] .player-wrap[data-bili-picture-scale] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) .bpx-player-video-area video{
  transform-origin:50% 100%!important;
  scale:calc((var(--bili-rendered-player-height) - var(--mobile-player-bar-height)) / var(--bili-picture-area))
 }
 .left-container[data-bili-inline-header] .player-wrap[data-bili-picture-scale] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) .bpx-player-video-area :is(.bpx-player-top-wrap,.bili-touch-control-top){
  translate:0 var(--bili-picture-offset)
 }
 .left-container[data-bili-native-collapse] .player-wrap[data-bili-picture-scale] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) .bpx-player-video-area video{
  animation:bili-scroll-picture-scale 1ms linear both;
  animation-timeline:scroll(root block);
  animation-range:0px var(--bili-picture-travel)
 }
 .left-container[data-bili-native-collapse] .player-wrap[data-bili-picture-scale] .bpx-player-container[data-screen=normal]:not([data-bili-fast-full],:fullscreen) .bpx-player-video-area :is(.bpx-player-top-wrap,.bili-touch-control-top){
  animation:bili-scroll-player-top 1ms linear both;
  animation-timeline:scroll(root block);
  animation-range:0px var(--bili-picture-travel)
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] .player-wrap:not([data-bili-mobile-floating]) > #bilibili-player-placeholder{
  inset:auto 0 var(--mobile-player-bar-height)!important;
  height:calc(var(--bili-rendered-player-height) - var(--mobile-player-bar-height))!important
 }
 html.bili-mobile-web .left-container[data-bili-inline-header] .player-wrap[data-bili-mobile-compact-controls]:not([data-bili-mobile-floating]){
  overflow:clip!important
 }
 html.bili-mobile-web .left-container[data-bili-inline-header] .player-wrap[data-bili-mobile-compact-controls] .bpx-player-container[data-screen=normal] :is(.bili-touch-controls,.bpx-player-control-wrap,.bpx-player-state-wrap){
  visibility:hidden!important;pointer-events:none!important
 }
 html.bili-mobile-web .left-container[data-bili-inline-header] .player-wrap[data-bili-mobile-paused-preview]:not([data-bili-native-fade]) :is(.bpx-player-sending-bar,#bili-mobile-shortcuts:not([data-inline])){
  opacity:calc(1 - var(--bili-resume-opacity,0))!important
 }
 html.bili-mobile-web .left-container[data-bili-inline-header] .player-wrap[data-bili-resume-hit] :is(.bpx-player-sending-bar,#bili-mobile-shortcuts){
  pointer-events:none!important
 }
 html.bili-mobile-web .left-container[data-bili-inline-header] .player-wrap[data-bili-resume-only] :is(.bpx-player-sending-bar,#bili-mobile-shortcuts){
  visibility:hidden!important
 }
 html.bili-mobile-web:not([data-mobile-app-active],[data-bili-mobile-me],[data-bili-fast-full],:has(:fullscreen)) .left-container[data-bili-inline-header] .player-wrap[data-bili-mobile-paused-preview] > .bili-mobile-resume-playback:not([hidden]){
  position:absolute;inset:auto 0 0;z-index:26;
  display:flex;align-items:center;justify-content:center;gap:8px;
  width:100%;height:var(--mobile-player-bar-height);padding:0 14px;border:0;border-radius:0;
  background:#152127df;color:#f0f6f8;font:600 15px/1.2 system-ui;white-space:nowrap;opacity:var(--bili-resume-opacity,0);
  cursor:pointer;touch-action:pan-y
 }
 /* Fade only the two surfaces, not an inherited length on the player tree.
    The picture reaches compact size before the crossfade starts. */
 @keyframes bili-scroll-resume-fade{from{opacity:0}to{opacity:1}}
 .left-container[data-bili-native-collapse] .player-wrap[data-bili-native-fade] :is(.bili-mobile-resume-playback,.bpx-player-sending-bar,#bili-mobile-shortcuts:not([data-inline])){
  animation:bili-scroll-resume-fade 1ms linear both;
  animation-timeline:scroll(root block);
  animation-range:calc(var(--bili-inline-full-height) - var(--bili-inline-compact-height)) calc(var(--bili-inline-full-height) - var(--mobile-player-bar-height))
 }
 .left-container[data-bili-native-collapse] .player-wrap[data-bili-native-fade] :is(.bpx-player-sending-bar,#bili-mobile-shortcuts:not([data-inline])){
  animation-direction:reverse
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
 const nativeCollapseSupported=CSS.supports('animation-timeline','scroll(root block)')&&CSS.supports('animation-range','0px 1px');
 const pictureScaleSupported=nativeCollapseSupported&&CSS.supports('scale','calc(1px / 1px)');
 let playbackWrap=null,playbackVideo=null,headerGroup=null,pauseEligible=false,resumeButton=null,resumeMotion=null;
 let nativePause=false,nativePauseDragging=false;
 let fullHeight=0,compactAt=0,pausedHeight=0,pausedTravel=0,previewPageY=0,visibleHeight=0;
 let wrapWidth=0,viewportWidth=0;
 const headerSizeObserver=new ResizeObserver(([entry])=>{
  if(entry.target!==playbackWrap||inTurn())return;
  const width=entry.borderBoxSize?.[0]?.inlineSize??entry.contentRect.width;
  if(!width||Math.abs(width-wrapWidth)<.01)return;
  wrapWidth=width;
  viewportWidth=innerWidth;
  syncPlayback();
 });
 let pictureScaleFits=false;
 let previewTouch=null,previewDirection=0,scrollFrame=0;
 let mediaRoute='',mediaInfo=null,nextRead=0;
 let playbackPlayer=null,floatingMode='',allowedSmallWindow=false;
 const miniSelector='.bpx-player-container:is([data-screen="mini"],.bpx-state-mini)';
 const addedPiPRestriction=new WeakSet();
 const playerModeObserver=new MutationObserver(records=>{
  if(records.some(record=>record.attributeName==='data-screen')||
     (floatingMode==='mini')!==playbackPlayer?.matches(miniSelector))syncPlayback();
 });
 function readMedia(){
  const id=location.pathname.match(/\/video\/(BV[0-9A-Za-z]+|av\d+)/)?.[1];
  if(!id)return null;
  const key=location.pathname+':'+(new URLSearchParams(location.search).get('p')||'1');
  if(key!==mediaRoute){
   mediaRoute=key;mediaInfo=null;nextRead=0;
   resetPausedScroll();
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
 // The slot and the paused scroll floor share one ratio. True portrait
 // keeps its own taller, collapsible layout; a square must never collapse to 16:9.
 let inlineHW=9/16;
 function syncPortrait(video){
  const media=readMedia(),dim=media?.dimension;
  const known=video?.videoWidth>0&&video.videoHeight>0;
  const sideways=Math.abs(Number(dim?.rotate))%180===90;
  // videoWidth/videoHeight are already in presentation orientation.
  const w=known?video.videoWidth:Number(sideways?dim?.height:dim?.width);
  const h=known?video.videoHeight:Number(sideways?dim?.width:dim?.height);
  const ratio=phonePortrait.matches&&w>0&&h>0&&Number.isFinite(w+h)?h/w:0;
  html.toggleAttribute('data-bili-portrait-page',ratio>1);
  const next=ratio>9/16&&ratio<=1?ratio:9/16;
  if(next!==inlineHW){
   inlineHW=next;
   if(next===9/16)html.style.removeProperty('--bili-inline-hw');
   else html.style.setProperty('--bili-inline-hw',String(next));
  }
 }
 const barHeight=46;
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const pageY=()=>Math.max(0,scrollY);
 function syncPausedPreview(){
  const active=pauseEligible||!!resumeMotion;
  html.toggleAttribute('data-bili-paused-scroll',active);
  playbackWrap?.toggleAttribute('data-bili-mobile-paused-preview',active);
  if(active&&!resumeButton){
   resumeButton=document.createElement('button');
   resumeButton.type='button';
   resumeButton.className='bili-mobile-resume-playback';
   resumeButton.textContent='继续播放';
   resumeButton.hidden=true;
   resumeButton.inert=true;
   resumeButton.onclick=()=>resumePlayback(playbackVideo);
   playbackWrap.append(resumeButton);
  }
  if(resumeButton&&!active){
   resumeButton.hidden=true;
   playbackWrap?.removeAttribute('data-bili-resume-hit');
   playbackWrap?.removeAttribute('data-bili-resume-only');
  }
 }
 function measureHeader(){
  const viewport=innerWidth;
  if(!wrapWidth||viewportWidth!==viewport){
   viewportWidth=viewport;
   wrapWidth=playbackWrap?.getBoundingClientRect().width||viewport;
  }
  const width=wrapWidth;
  compactAt=width*inlineHW+barHeight;
  fullHeight=html.hasAttribute('data-bili-portrait-page')
   ?Math.max(compactAt,innerHeight*.7+barHeight):compactAt;
  pictureScaleFits=pictureScaleSupported&&fullHeight>compactAt+.75&&playbackVideo?.videoWidth>0&&
   (fullHeight-barHeight)*playbackVideo.videoWidth<=width*playbackVideo.videoHeight;
  if(headerGroup){
   setHeaderLength('--bili-inline-compact-height',compactAt);
   setHeaderLength('--bili-inline-full-height',fullHeight);
  }
 }
 function playingHeight(y){
  return Math.max(compactAt,fullHeight-y);
 }
 function rebasePreviewScroll(y=pageY()){
  previewPageY=y;
  previewTouch=null;
  previewDirection=0;
 }
 function resetPausedScroll(){
  rebasePreviewScroll();
  pausedTravel=0;
  nativePause=false;
  nativePauseDragging=false;
 }
 function headerHeight(y){
  if(pauseEligible&&nativePauseDragging)return Math.max(barHeight,fullHeight-y);
  return pauseEligible?clamp(pausedHeight-pausedTravel,Math.max(barHeight,fullHeight-y),fullHeight):playingHeight(y);
 }
 function collapseSpace(y,height){
  return Math.min(y,Math.max(0,fullHeight-height));
 }
 function panelScrollState(y){
  if(!headerGroup?.hasAttribute('data-bili-inline-header'))return {start:0,restoreContent:true};
  const height=resumeMotion?visibleHeight:headerHeight(y);
  return {start:collapseSpace(y,height),restoreContent:pauseEligible||height<=compactAt+.75};
 }
 function paintHeader(){
  scrollFrame=0;
  if(!playbackWrap||!headerGroup||inTurn())return;
  const screen=playbackPlayer?.dataset.screen;
  const inline=compactPhone.matches&&(!screen||screen==='normal')&&
   !floatingMode&&!playbackPlayer?.hasAttribute('data-bili-fast-full')&&!document.fullscreenElement;
  if(!inline){
   headerGroup.removeAttribute('data-bili-inline-header');
   headerGroup.removeAttribute('data-bili-native-collapse');
   playbackWrap.removeAttribute('data-bili-mobile-compact-controls');
   playbackWrap.removeAttribute('data-bili-picture-scale');
   playbackWrap.removeAttribute('data-bili-native-fade');
   playbackWrap.removeAttribute('data-bili-resume-hit');
   playbackWrap.removeAttribute('data-bili-resume-only');
   if(resumeButton)resumeButton.hidden=true;
   return;
  }
  const y=pageY(),motion=resumeMotion;
  let height=headerHeight(y);
  let progress=0;
  if(motion){
   progress=clamp((performance.now()-motion.start)/180,0,1);
   height=motion.from+(playingHeight(y)-motion.from)*(1-(1-progress)**3);
   if(progress<1)queueScrollPaint();
   else{
    resumeMotion=null;
    if(pauseEligible){resetPausedScroll();pausedHeight=height;}
    syncPausedPreview();
   }
  }
  visibleHeight=height;
  // Both end stops have an unambiguous position on the root timeline.
  if(pauseEligible&&!nativePause&&nativeCollapseSupported&&!motion&&
     (height<=barHeight+.01||y===0&&height===fullHeight)){
   nativePause=nativePauseDragging=true;
  }
  const native=nativeCollapseSupported&&!motion&&(pauseEligible?nativePause:fullHeight>compactAt);
  const floor=native?(pauseEligible?(nativePauseDragging?barHeight:pausedHeight):compactAt):height;
  setHeaderLength('--bili-native-floor',floor);
  headerGroup.toggleAttribute('data-bili-inline-header',true);
  headerGroup.toggleAttribute('data-bili-native-collapse',native);
  const scaled=pictureScaleFits&&playbackVideo?.readyState>=2&&html.dataset.biliPictureResize!=='layout';
  const nativeFade=native&&pauseEligible&&nativePauseDragging&&(scaled||fullHeight===compactAt);
  playbackWrap.toggleAttribute('data-bili-picture-scale',scaled);
  playbackWrap.toggleAttribute('data-bili-native-fade',nativeFade);
  playbackWrap.toggleAttribute('data-bili-mobile-compact-controls',height<compactAt-.75);
  if(resumeButton){
   const opacity=clamp((compactAt-height)/(compactAt-barHeight),0,1);
   const value=String(opacity);
   if(!nativeFade&&headerGroup.style.getPropertyValue('--bili-resume-opacity')!==value)
    headerGroup.style.setProperty('--bili-resume-opacity',value);
   const hidden=!pauseEligible&&!resumeMotion,inert=!pauseEligible||!!motion||opacity<.5;
   if(resumeButton.hidden!==hidden)resumeButton.hidden=hidden;
   if(resumeButton.inert!==inert)resumeButton.inert=inert;
   // Avoid invalidating the entire player/comment tree via :has() on a button state.
   playbackWrap.toggleAttribute('data-bili-resume-hit',!hidden&&!inert);
   playbackWrap.toggleAttribute('data-bili-resume-only',!hidden&&height<=barHeight+.75);
  }
 }
 function setHeaderLength(name,length){
  const value=Math.round(length*100)/100+'px';
  if(headerGroup.style.getPropertyValue(name)!==value)headerGroup.style.setProperty(name,value);
 }
 function resumePlayback(video){
  if(!pauseEligible||video!==playbackVideo||!video?.isConnected||!video.paused||video.ended)return false;
  if(resumeMotion)return true;
  rebasePreviewScroll();
  const from=headerGroup.hasAttribute('data-bili-native-collapse')?headerHeight(pageY()):visibleHeight||headerHeight(pageY());
  if(!reduceMotion.matches&&playingHeight(pageY())-from>1){
   resumeMotion={from,start:performance.now(),scroll:pageY()};
   queueScrollPaint();
  }
  resumeButton.inert=true;
  void video.play().catch(()=>{
   resumeMotion=null;
   syncPlayback();
  });
  return true;
 }
 function queueScrollPaint(){
  if(playbackWrap&&!scrollFrame)scrollFrame=requestAnimationFrame(paintHeader);
 }
 function restorePanel(changePanel,beforeScroll,steadyTop=false){
  const paused=pauseEligible&&!resumeMotion;
  const height=paused?headerHeight(beforeScroll??pageY()):0;
  changePanel();
  // Both lanes at the origin: there is no scroll correction. Keep reads
  // out of the animation finish handler after restoring all DOM styles.
  rebasePreviewScroll(steadyTop?0:pageY());
  if(paused&&pauseEligible){
   // Changing lanes may restore a different saved body offset. Stay on the
   // compositor if the same header is attainable there. Otherwise freeze
   // this height until a new forward gesture; never consume the jump.
   pausedHeight=height;
   pausedTravel=0;
   nativePause=nativePauseDragging=nativeCollapseSupported&&
    Math.abs(height-Math.max(barHeight,fullHeight-previewPageY))<1;
  }
  if(steadyTop){queueScrollPaint();return;}
  cancelAnimationFrame(scrollFrame);
  paintHeader();
 }
 globalThis.BiliMobileVideoLayout={readMedia,restorePanel,panelScrollState,resumePlayback};
 const inTurn=()=>html.hasAttribute('data-bili-player-busy')||html.hasAttribute('data-bili-fast-full');
 document.addEventListener('bili-inline-restored',()=>{wrapWidth=0;queuePlaybackSync()});
 function syncPlayback(){
  if(inTurn())return;
  const wrap=document.querySelector('.player-wrap'),player=wrap?.querySelector('.bpx-player-container');
  const video=player?.querySelector('video');
  // Leave the server-rendered player untouched until the site adopts it.
  if(globalThis.BiliVideoHydration?.pending()){
   syncPortrait(video);
   return;
  }
  if(playbackPlayer!==player){
   playerModeObserver.disconnect();
   if(player)playerModeObserver.observe(player,{attributes:true,attributeFilter:['data-screen','class']});
   playbackPlayer=player;
  }
  const mayFloat=html.hasAttribute('data-bili-allow-small-window');
  const mode=player?.matches(miniSelector)?'mini':
   video&&(document.pictureInPictureElement===video||video.webkitPresentationMode==='picture-in-picture')?'pip':'';
  if(mode&&wrap.dataset.biliMobileFloating!==mode)wrap.dataset.biliMobileFloating=mode;
  else if(!mode)wrap?.removeAttribute('data-bili-mobile-floating');
  if(video){
   if(!mayFloat&&!video.hasAttribute('disablepictureinpicture')){
    video.setAttribute('disablepictureinpicture','');
    addedPiPRestriction.add(video);
   }else if(mayFloat&&addedPiPRestriction.delete(video))video.removeAttribute('disablepictureinpicture');
  }
  if(!mayFloat&&mode&&(mode!==floatingMode||mayFloat!==allowedSmallWindow||playbackVideo!==video)){
   if(mode==='mini')document.dispatchEvent(new CustomEvent('bili-mobile-small-window',{detail:'close'}));
   else if(document.pictureInPictureElement===video)document.exitPictureInPicture().catch(()=>{});
   else try{video.webkitSetPresentationMode?.('inline');}catch{}
  }
  floatingMode=mode;
  allowedSmallWindow=mayFloat;
  const newPlayer=playbackVideo!==video||playbackWrap!==wrap;
  if(newPlayer||mode||player?.dataset.screen!=='normal'||document.fullscreenElement)resumeMotion=null;
  if(playbackWrap!==wrap){
   headerSizeObserver.disconnect();
   if(wrap)headerSizeObserver.observe(wrap);
   wrapWidth=0;
   headerGroup?.removeAttribute('data-bili-inline-header');
   headerGroup?.removeAttribute('data-bili-native-collapse');
   headerGroup?.style.removeProperty('--bili-inline-compact-height');
   headerGroup?.style.removeProperty('--bili-inline-full-height');
   headerGroup?.style.removeProperty('--bili-native-floor');
   headerGroup?.style.removeProperty('--bili-resume-opacity');
   playbackWrap?.removeAttribute('data-bili-mobile-paused-preview');
   playbackWrap?.removeAttribute('data-bili-mobile-compact-controls');
   playbackWrap?.removeAttribute('data-bili-picture-scale');
   playbackWrap?.removeAttribute('data-bili-native-fade');
   playbackWrap?.removeAttribute('data-bili-resume-hit');
   playbackWrap?.removeAttribute('data-bili-resume-only');
   playbackWrap?.removeAttribute('data-bili-mobile-floating');
   resumeButton?.remove();
   resumeButton=null;
   visibleHeight=0;
  }
  playbackWrap=wrap;
  playbackVideo=video;
  headerGroup=wrap?.closest('.left-container');
  syncPortrait(video);
  const previousHeight=fullHeight;
  if(!mode)measureHeader();
  const videoView=!!video&&!html.hasAttribute('data-bili-mobile-me');
  html.toggleAttribute('data-bili-video-view',videoView);
  const paused=videoView&&!mode&&compactPhone.matches&&player.dataset.screen==='normal'&&video.readyState>=2&&video.paused&&!video.ended;
  if(newPlayer||paused&&!pauseEligible){
   const y=pageY();
   const previous=!newPlayer&&previousHeight===fullHeight&&headerGroup?.hasAttribute('data-bili-inline-header')&&!headerGroup.hasAttribute('data-bili-native-collapse')?visibleHeight:playingHeight(y);
   resumeMotion=null;
   resetPausedScroll();
   pausedHeight=previous||playingHeight(y);
   nativePause=paused&&nativeCollapseSupported&&y<=fullHeight-compactAt+1&&Math.abs(pausedHeight-playingHeight(y))<1;
   // At rest at the very top there is no pre-pause distance to subtract.
   // Install the native floor now instead of on the first scrolling frame.
   nativePauseDragging=nativePause&&y===0&&lastY===0;
  }else if(paused&&previousHeight>0&&previousHeight!==fullHeight){
   // Decoder metadata may change with no window resize. Preserve the distance folded.
   pausedHeight=clamp(pausedHeight+fullHeight-previousHeight,barHeight,fullHeight);
  }
  pauseEligible=paused;
  if(wrap)wrap.toggleAttribute('data-bili-mobile-playing',!!video&&!video.ended&&(!video.paused||!!video.closest('[data-mobile-scrubbing]')));
  syncPausedPreview();
  queueScrollPaint();
 }
 for(const event of ['play','pause','ended','loadedmetadata','emptied','enterpictureinpicture','leavepictureinpicture','webkitpresentationmodechanged'])document.addEventListener(event,e=>{
  if(!e.target.matches?.('.bpx-player-container video')||e.target.closest('.rcmd-tab'))return;
  if(e.type==='emptied'){queuePlaybackSync();return;}
  syncPlayback();
 },true);
 for(const event of ['loadeddata','canplay','seeked','resize'])document.addEventListener(event,e=>{
  if(e.target.matches?.('.bpx-player-container video')&&!e.target.closest('.rcmd-tab'))queuePlaybackSync();
 },true);
 document.addEventListener('bili-mobile-small-window-preference',syncPlayback);
 document.addEventListener('bili-mobile-picture-resize-preference',queueScrollPaint);
 document.addEventListener('bili-video-initial-state',()=>{nextRead=0;syncPlayback();});
 document.addEventListener('fullscreenchange',()=>queuePlaybackSync());
 // A fling started during playback or a restored panel position cannot shrink the paused header.
 const scrollInputOptions={capture:true,passive:true};
 document.addEventListener('touchstart',event=>{
  if(!pauseEligible)return;
  rebasePreviewScroll();
  previewTouch=event.touches.length===1&&!event.target.closest?.('.player-wrap')?event.touches[0]:null;
 },scrollInputOptions);
 document.addEventListener('touchmove',event=>{
  if(!pauseEligible||!previewTouch||event.touches.length!==1)return;
  const touch=event.touches[0];
  const dx=Math.abs(touch.clientX-previewTouch.clientX),dy=Math.abs(touch.clientY-previewTouch.clientY);
  if(dy>4&&dy>dx){
   previewDirection=Math.sign(previewTouch.clientY-touch.clientY);
   previewTouch=touch;
   startNativePauseDrag();
  }
 },scrollInputOptions);
 for(const event of ['touchend','touchcancel'])
  document.addEventListener(event,()=>{previewTouch=null;},scrollInputOptions);
 document.addEventListener('wheel',event=>{
  if(pauseEligible&&!event.ctrlKey&&Math.abs(event.deltaY)>Math.abs(event.deltaX)){
   previewDirection=Math.sign(event.deltaY);
   startNativePauseDrag();
  }
 },scrollInputOptions);
 function startNativePauseDrag(){
  if(!nativePause||nativePauseDragging)return;
  // A restored position or a previous fling may have moved the body since
  // pause. Keep that pause height and use relative drag from there.
  if(pageY()>fullHeight-pausedHeight+1){
   nativePause=false;
   previewPageY=pageY();
   queueScrollPaint();
   return;
  }
  nativePauseDragging=true;
  setHeaderLength('--bili-native-floor',barHeight);
 }
 window.addEventListener('scrollend',()=>{previewDirection=0;},{passive:true});
 window.addEventListener('scroll',()=>{
  const y=Math.max(0,scrollY),delta=y-lastY;
  if(resumeMotion&&Math.abs(y-resumeMotion.scroll)>2){
   resumeMotion=null;
   syncPausedPreview();
   queueScrollPaint();
  }
  const travel=y-previewPageY;
  if(pauseEligible&&!nativePause){
   // Only a forward user gesture can consume more picture. In reverse,
   // the sticky slot returns naturally when the body reaches the tabs.
   if(travel>0&&previewDirection>0)pausedTravel+=travel;
   pausedTravel=clamp(pausedTravel,pausedHeight-fullHeight,pausedHeight-Math.max(barHeight,fullHeight-y));
  }
  previewPageY=y;
  if(pauseEligible||html.hasAttribute('data-bili-portrait-page')&&!headerGroup?.hasAttribute('data-bili-native-collapse'))queueScrollPaint();
  const canHideNavigation=html.hasAttribute('data-bili-video-view')&&!html.hasAttribute('data-mobile-app-active')&&!html.hasAttribute('data-bili-mobile-me');
  if(y<16||delta<-8||!canHideNavigation)html.removeAttribute('data-bili-navigation-hidden');
  else if(delta>8&&!html.hasAttribute('data-bili-navigation-hidden'))html.setAttribute('data-bili-navigation-hidden','');
  if(Math.abs(delta)>8||y<16)lastY=y;
 },{passive:true});
 phonePortrait.addEventListener('change',syncPlayback);
 compactPhone.addEventListener('change',syncPlayback);
 window.addEventListener('resize',()=>{
  if(inTurn())return;
  syncPlayback();
  previewPageY=pageY();
 },{passive:true});
 document.addEventListener('DOMContentLoaded',()=>{nextRead=0;syncPlayback();},{once:true});
 function bindSendingBar(bar){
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
 let syncFrame=0,needsBinding=false;
 function queuePlaybackSync(mount=false){
  needsBinding||=mount;
  if(syncFrame)return;
  syncFrame=requestAnimationFrame(()=>{
   syncFrame=0;
   if(needsBinding){needsBinding=false;bind();}
   syncPlayback();
  });
 }
 const mountSelector='.player-wrap,.bpx-player-container,.bpx-player-sending-bar,.bpx-player-video-inputbar,video';
 new MutationObserver(records=>{
  if(!needsBinding&&globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))queuePlaybackSync(true);
 }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
 bind();syncPlayback();
})();


;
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
  if(g.axis==='seek'||player.hasAttribute('data-bili-fast-full'))return;
  clearTimeout(controlsTimer);if(controlsPlayer&&controlsPlayer!==player)delete controlsPlayer.dataset.mobileGestureControls;controlsPlayer=player;player.dataset.mobileGestureControls='true';
  const wrap=player.querySelector('.bpx-player-control-wrap');mouse(wrap,'mouseenter',g.x,g.y);
 }
 function dragSeekTarget(start,duration,dx,width){
  if(!(width>0))return start;
  const base=Math.min(180,duration*.15);
  // Add up to 45s per width for short clips. Only the extra speed starts
  // after axis lock so a tiny move doesn't immediately skip a second.
  const speed=Math.min(45,duration*3.75);
  const extra=Math.max(0,speed-base);
  const travel=Math.sign(dx)*Math.max(0,Math.abs(dx)-12);
  const delta=dx/width*base+travel/width*extra;
  return Math.max(0,Math.min(duration,start+delta));
 }
 function previewSeek(g,time){
  if(!g.player)return;
  g.target=time;
  if(!g.seekLabel){
   const label=document.createElement('div'),image=document.createElement('div'),clock=document.createElement('span');
   const track=document.createElement('div'),fill=document.createElement('div'),marker=document.createElement('div');
   label.className='bili-mobile-seek-time';
   image.className='bili-mobile-seek-frame';
   image.hidden=true;
   track.className='bili-mobile-seek-track';
   track.setAttribute('aria-hidden','true');
   fill.className='bili-mobile-seek-fill';
   marker.className='bili-mobile-seek-marker';
   track.append(fill,marker);
   label.append(image,clock,track);
   g.seekLabel=label;
   g.seekClock=clock;
   g.seekFrame=image;
   g.player.append(label);
   g.player.setAttribute('data-mobile-scrubbing','true');
   // Issue the first lookup on the gesture, not after a busy animation tick.
   globalThis.BiliMobileSeekFrames?.show(image,Math.max(0,Math.min(time,g.video.duration-.001)));
  }
  if(g.seekPaint)return;
  g.seekPaint=requestAnimationFrame(()=>{
   g.seekPaint=0;
   const text=clock(g.target)+'.'+(Math.floor(g.target*10)%10)+' / '+clock(g.video.duration);
   if(g.seekClock.textContent!==text)g.seekClock.textContent=text;
   g.seekLabel.style.setProperty('--bili-mobile-seek-ratio',String(g.target/g.video.duration));
   globalThis.BiliMobileSeekFrames?.show(g.seekFrame,Math.min(g.target,g.video.duration-.001));
  });
 }
 function finishGesture(g,commit){
  if(g.seekPaint)cancelAnimationFrame(g.seekPaint);
  if(g.seekFrame)globalThis.BiliMobileSeekFrames?.end(g.seekFrame);
  g.seekLabel?.remove();
  if(commit&&g.seekLabel&&g.video.isConnected&&g.source===g.video.currentSrc&&Number.isFinite(g.video.duration))g.video.currentTime=Math.min(g.video.duration,g.target);
  if(g.player)g.player.removeAttribute('data-mobile-scrubbing');
  if(g.player?.hasAttribute('data-mobile-gesture-controls')){clearTimeout(controlsTimer);controlsTimer=setTimeout(()=>{delete g.player.dataset.mobileGestureControls;mouse(g.player.querySelector('.bpx-player-control-wrap'),'mouseleave',g.x,g.y);},2500);}
  clearTimeout(hudTimer);hud.style.display='none';
 }
 function shortEdge(video,y){
  if(!globalThis.BiliMobileFastFullscreen?.isSideways(video))return 0;
  const rect=video.closest('.bpx-player-container').getBoundingClientRect();
  return y-rect.top<=30?1:rect.bottom-y<=30?-1:0;
 }
 const controls='.bpx-player-control-wrap,.bpx-player-sending-bar,.bili-touch-control-bottom,#bili-dual-native,#bili-dual-subtitle-overlay,.bili-dm-kana,button,input,select,textarea,a[href],[contenteditable=true]';
 function playerSurface(event){
  if(document.fullscreenElement?.tagName==='VIDEO')return null;
  const path=event.composedPath();
  if(path.some(node=>node?.matches?.(controls)))return null;
  const surface=path.find(node=>node?.matches?.('.bpx-player-container,#bilibili-player,#bilibili-player-placeholder,.player-wrap'));
  return surface&&!surface.closest('[data-bili-mobile-floating],.bpx-state-mini,[data-screen=mini]')?surface:null;
 }
 function playPause(video){
  if(!video.paused)video.pause();
  else if(!globalThis.BiliMobileVideoLayout?.resumePlayback(video))video.play().catch(()=>message('播放失败'));
  message(video.paused?'暂停':'播放');
 }
 document.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary||e.button!==0)return;
  const video=playerSurface(e)?.querySelector('video');
  if(!video)return;
  updateBrightness(video);
  const rect=video.getBoundingClientRect();
  const width=video.closest('[data-bili-picture-scale]')?video.closest('.bpx-player-container').clientWidth:rect.width;
  gesture={id:e.pointerId,video,rect,x:e.clientX,y:e.clientY,at:e.timeStamp,seek:video.currentTime,source:video.currentSrc,
   width,volume:video.muted?0:video.volume,brightness,axis:'',edge:shortEdge(video,e.clientY)};
  try{video.setPointerCapture(e.pointerId)}catch{}
 },true);
 document.addEventListener('pointermove',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;const sideways=globalThis.BiliMobileFastFullscreen?.isSideways(g.video);
 const dx=sideways?e.clientY-g.y:e.clientX-g.x,dy=sideways?g.x-e.clientX:e.clientY-g.y;
 const width=sideways?g.rect.height:g.width,height=sideways?g.rect.width:g.rect.height;
 const onLeft=sideways?g.y<g.rect.top+width/2:g.x<g.rect.left+g.rect.width/2;
 if(!g.axis&&Math.hypot(dx,dy)>12){
  if(sideways&&g.edge&&dx*g.edge>Math.abs(dy)*1.4)g.axis='fullscreen-back';
  g.axis||=Math.abs(dx)>Math.abs(dy)?'seek':onLeft?'brightness':'volume';
 }
 if(!g.axis)return;
 if(e.cancelable)e.preventDefault();
 e.stopPropagation();
 if(g.axis==='fullscreen-back')return;
 showControls(g);
 if(g.axis==='seek'){if(Number.isFinite(g.video.duration)&&g.video.duration>0){previewSeek(g,dragSeekTarget(g.seek,g.video.duration,dx,width));}}else if(g.axis==='brightness'){brightness=Math.max(.15,Math.min(1,g.brightness-dy/height));applyBrightness(g.video);message('画面亮度 '+Math.round(brightness*100)+'%');}else{const volume=Math.max(0,Math.min(1,g.volume-dy/height));g.video.muted=false;g.video.volume=volume;message('音量 '+Math.round(volume*100)+'%');}},true);
 document.addEventListener('pointerup',e=>{const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;if(g.axis){
  if(g.axis==='fullscreen-back'){
   const inward=(e.clientY-g.y)*g.edge;
   if(inward>=36&&inward>Math.abs(e.clientX-g.x)*1.4)globalThis.BiliMobileFastFullscreen?.close();
  }else{
   finishGesture(g,true);
   if(g.axis==='brightness')localStorage.setItem(brightnessKey,String(brightness));
  }
  lastTap=null;clearTimeout(tapTimer);suppressUntil=performance.now()+500;if(e.cancelable)e.preventDefault();e.stopPropagation();return;
 }
 if(e.timeStamp-g.at>350||!g.video.isConnected)return;
 suppressUntil=performance.now()+450;
 clearTimeout(tapTimer);
 if(lastTap?.video===g.video&&e.timeStamp-lastTap.time<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<48){
  lastTap=null;
  playPause(g.video);
  e.preventDefault();
  e.stopPropagation();
 }else{
  lastTap={video:g.video,time:e.timeStamp,x:e.clientX,y:e.clientY};
  tapTimer=setTimeout(()=>{
   lastTap=null;
   if(g.video.isConnected)g.video.dispatchEvent(new Event('bili-mobile-player-tap',{bubbles:true}));
  },360);
 }
 },true);
 function cancel(e){if(gesture?.id===e.pointerId){const g=gesture;gesture=null;finishGesture(g,false);lastTap=null;clearTimeout(tapTimer);suppressUntil=performance.now()+500;}}
 document.addEventListener('pointercancel',cancel,true);
 document.addEventListener('lostpointercapture',cancel,true);
 // Pointer events handle playback. Cancel the touch default as well: stopping
 // the DOM dblclick alone cannot stop the browser's native double-tap gesture.
 window.addEventListener('touchend',e=>{
  if(e.cancelable&&!e.touches.length&&playerSurface(e)?.querySelector('video'))e.preventDefault();
 },{capture:true,passive:false});
 window.addEventListener('click',e=>{
  const surface=playerSurface(e),video=surface?.querySelector('video');
  if(!video&&e.detail<2)return;
  if(!surface)return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if(video&&performance.now()>=suppressUntil&&e.isTrusted)video.dispatchEvent(new Event('bili-mobile-player-tap',{bubbles:true}));
 },true);
 window.addEventListener('dblclick',e=>{
  const surface=playerSurface(e);
  if(surface){
   e.preventDefault();
   e.stopImmediatePropagation();
   if(e.isTrusted&&e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents&&matchMedia('(any-pointer:coarse)').matches){
    const video=surface.querySelector('video');
    if(video)playPause(video);
   }
  }
 },true);
 const css=document.createElement('style');
 css.textContent=`
 .bili-mobile-seek-time{
  position:absolute;z-index:101;bottom:42px;left:50%;transform:translateX(-50%);
  box-sizing:border-box;width:min(68%,248px);padding:8px 12px 11px;
  background:#151b20eb;color:white;border-radius:8px;text-align:center;
  font:600 14px/1.2 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none
 }
 .bili-mobile-seek-frame{position:relative;overflow:hidden;aspect-ratio:16/9;background-color:#000}
 .bili-mobile-seek-frame>.bili-seek-precise{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;background:black}
 .bili-mobile-seek-frame>.bili-seek-precise[hidden]{display:none!important}
 .bili-mobile-seek-track{
  position:relative;height:5px;margin-block-start:9px;border-radius:5px;background:#ffffff44
 }
 .bili-mobile-seek-fill,.bili-mobile-seek-marker{position:absolute;inset:0}
 .bili-mobile-seek-fill{
  border-radius:inherit;background:var(--brand_blue,#80d8e2);
  transform-origin:left;transform:scaleX(var(--bili-mobile-seek-ratio,0))
 }
 .bili-mobile-seek-marker{transform:translateX(calc(var(--bili-mobile-seek-ratio,0) * 100%))}
 .bili-mobile-seek-marker::before{
  content:'';position:absolute;left:0;top:50%;width:9px;height:9px;border-radius:50%;
  background:var(--brand_blue,#80d8e2);transform:translate(-50%,-50%)
 }
 .bpx-player-container[data-mobile-gesture-controls]:not([data-mobile-scrubbing]) .bpx-player-control-wrap{
  display:block!important;opacity:1!important;visibility:visible!important;transform:none!important;pointer-events:auto!important
 }
 .bpx-player-container[data-mobile-gesture-controls]:not([data-mobile-scrubbing]) .bpx-player-control-bottom{
  opacity:1!important;visibility:visible!important;transform:none!important
 }
 .bpx-player-container[data-mobile-scrubbing] .bpx-player-control-wrap{
  opacity:0!important;visibility:hidden!important;pointer-events:none!important
 }
 `;
 document.documentElement.append(css);
 function updateBrightness(video){
  if(video?.matches?.('.bpx-player-container video')&&video!==videoSeen)applyBrightness(video);
 }
 document.addEventListener('loadedmetadata',event=>updateBrightness(event.target),true);
 updateBrightness(document.querySelector('.bpx-player-container video'));
})();


;
(() => {
  if (window.top !== window || location.hostname !== 'www.bilibili.com' ||
      Math.min(screen.width, screen.height) > 699 ||
      !(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)) return;

  const settingKey = 'bili-integration-sponsor-skip';
  const extraKey = 'bili-integration-sponsor-extra';
  const nativeVideo = '.player-wrap .bpx-player-container video';
  let state;
  let enabled;
  let extra;
  let readingSetting = false;

  function showUndo(current, from, end) {
    const video = current.video;
    const player = video.closest('.bpx-player-video-area');
    if (!player) return;
    current.notice?.remove();
    clearTimeout(current.noticeTimer);
    const host = document.createElement('div');
    host.dataset.biliSponsorNotice = '';
    host.style.cssText = 'position:absolute;z-index:12;right:10px;bottom:48px;max-width:calc(100% - 20px)';
    const root = host.attachShadow({mode: 'open'});
    root.innerHTML = `<style>
      div{display:flex;align-items:center;gap:10px;padding:4px 5px 4px 10px;border-radius:10px;
          background:#15232ded;color:#f2f8fb;font:13px system-ui}
      button{padding:7px 9px;border:0;border-radius:6px;background:#344f5d;color:inherit;
             font:inherit;cursor:pointer;touch-action:manipulation}
    </style><div><span role="status">已空降</span><button type="button">撤销</button></div>`;
    root.querySelector('button').addEventListener('click', event => {
      event.stopPropagation();
      if (enabled && getState() === current && current.video === video && video.isConnected) {
        current.ignore = {from, end};
        video.currentTime = from;
      }
      host.remove();
    });
    player.append(host);
    current.notice = host;
    current.noticeTimer = setTimeout(() => host.remove(), 5500);
  }

  function cancelFrame(current) {
    if (current.frame?.handle !== undefined) current.video?.cancelVideoFrameCallback?.(current.frame.handle);
    current.frame = null;
  }

  function stopTracking(current) {
    current.tracking?.abort();
    current.tracking = null;
    current.notice?.remove();
    clearTimeout(current.noticeTimer);
    current.ignore = null;
  }

  let pathname, search;
  function getState() {
    if (location.pathname === pathname && location.search === search) return state;
    pathname = location.pathname;
    search = location.search;
    const video = /^video\/(BV[a-zA-Z0-9]{10})$/.exec(globalThis.BiliVideoRoute?.pathKey(pathname) || '');
    const params = new URLSearchParams(search);
    const route = video && params.get('bili_mobile_player') !== 'direct' ?
      pathname + '?p=' + (params.get('p') || '1') : '';
    if (state && state.route === route) return state;
    if (state) {
      cancelFrame(state);
      stopTracking(state);
    }
    state = route ? {route, bvid: video[1]} : null;
    return state;
  }

  function checkSegment(current) {
    const video = current.video;
    if (!enabled || getState() !== current || !video.isConnected || video.paused ||
        video.seeking || video.ended || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const time = video.currentTime;
    if (current.ignore && time >= current.ignore.from - 0.05 && time < current.ignore.end) return;
    current.ignore = null;

    const duration = video.duration;
    if (!Number.isFinite(duration)) return;
    const segments = current.activeSegments;
    let start;
    let end = time;
    for (const segment of segments) {
      if (segment.start > end) break;
      if (segment.end <= time || segment.end > duration + 1 ||
          (segment.duration > 0 && Math.abs(segment.duration - duration) > 3)) continue;
      start ??= segment.start;
      end = Math.max(end, Math.min(segment.end, duration));
    }
    if (end - time < 0.15) return;
    video.currentTime = end;
    showUndo(current, start, end);
  }

  function trackSegments(current) {
    if (!current.activeSegments?.length || !current.rendered || current.tracking) return;
    current.tracking = new AbortController();
    const check = () => checkSegment(current);
    current.video.addEventListener('timeupdate', check, {signal: current.tracking.signal});
    current.video.addEventListener('playing', check, {signal: current.tracking.signal});
    check();
  }

  function selectSegments(current) {
    current.activeSegments = current.segments?.filter(segment => extra || segment.category === 'sponsor');
    if (!current.activeSegments?.length) stopTracking(current);
    else trackSegments(current);
  }

  function loadSegments(current) {
    if (!enabled || !current?.rendered) return;
    if (!current.cid) {
      document.dispatchEvent(new Event('bili-dual-ready'));
      return;
    }
    if (current.segments) {
      selectSegments(current);
      return;
    }
    if (current.requested) return;
    current.requested = true;
    const cid = current.cid;
    chrome.runtime.sendMessage({type: 'bili-sponsor-segments', bvid: current.bvid, cid}).then(reply => {
      if (getState() !== current || current.cid !== cid) return;
      if (!Array.isArray(reply?.segments)) {
        current.requested = false;
        return;
      }
      current.segments = reply.segments.sort((a, b) => a.start - b.start);
      if (enabled) selectSegments(current);
    }).catch(() => {
      if (getState() === current && current.cid === cid) current.requested = false;
    });
  }

  function setEnabled(value) {
    enabled = value;
    const current = getState();
    if (!current) return;
    if (enabled) loadSegments(current);
    else stopTracking(current);
  }

  function afterFrame(current, video) {
    if (getState() !== current || current.video !== video || !video.isConnected) return;
    current.frame = null;
    current.rendered = true;
    if (!readingSetting) {
      readingSetting = true;
      chrome.storage.local.get([settingKey, extraKey]).then(values => {
        if (extra === undefined) extra = values[extraKey] === true;
        if (enabled === undefined) setEnabled(values[settingKey] !== false);
        else if (enabled && getState()?.segments) selectSegments(getState());
      }).catch(() => {});
    }
    loadSegments(current);
  }

  function onDecoded(event) {
    const video = event.target;
    if (!video.matches?.(nativeVideo) || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const current = getState();
    if (!current) return;
    if (current.video === video && current.rendered) {
      if (!current.segments) loadSegments(current);
      return;
    }
    if (current.video === video && current.frame) return;
    cancelFrame(current);
    stopTracking(current);
    current.video = video;
    current.rendered = false;
    const frame = current.frame = {};
    const rendered = () => {
      if (current.frame === frame && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) afterFrame(current, video);
    };
    if (video.requestVideoFrameCallback) frame.handle = video.requestVideoFrameCallback(rendered);
    else requestAnimationFrame(() => setTimeout(rendered, 0));
  }

  function onMediaReset(event) {
    const current = getState();
    if (!current?.video || current.video !== event.target) return;
    cancelFrame(current);
    stopTracking(current);
    current.rendered = false;
  }

  document.addEventListener('bili-dual-data', event => {
    const current = getState();
    if (!current || typeof event.detail !== 'string') return;
    let message;
    try { message = JSON.parse(event.detail); } catch { return; }
    const data = message?.data;
    if (message?.type !== 'media' || message.route !== current.route || data?.bvid !== current.bvid ||
        typeof data.cid !== 'string' || !/^\d{1,20}$/.test(data.cid) || data.cid === current.cid) return;
    stopTracking(current);
    if (current.cid) {
      cancelFrame(current);
      current.rendered = false;
    }
    current.cid = data.cid;
    current.segments = undefined;
    current.activeSegments = undefined;
    current.requested = false;
    loadSegments(current);
  });

  for (const event of ['loadeddata', 'playing']) document.addEventListener(event, onDecoded, true);
  for (const event of ['loadstart', 'emptied']) document.addEventListener(event, onMediaReset, true);
  window.navigation?.addEventListener('currententrychange', getState);
  window.addEventListener('popstate', getState);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[extraKey]) extra = changes[extraKey].newValue === true;
    if (changes[settingKey] || changes[extraKey]) setEnabled(changes[settingKey]
      ? changes[settingKey].newValue !== false : enabled);
  });
})();

;
(() => {
  if (location.hostname !== 'www.bilibili.com' || window.top !== window) return;
  let active;
  const requests = new WeakMap();

  function parse(data) {
    const columns = Number(data?.img_x_len ?? data?.v_x_len);
    const rows = Number(data?.img_y_len ?? data?.v_y_len);
    const width = Number(data?.img_x_size ?? data?.v_x_size);
    const height = Number(data?.img_y_size ?? data?.v_y_size);
    if (![columns, rows].every(n => Number.isInteger(n) && n > 0 && n <= 16)
        || !width || !height || !Array.isArray(data.image) || !data.image.length) return null;
    const times = Array.isArray(data.index) && data.index.every(n => Number.isFinite(n)) ? data.index : [];
    return {columns, rows, width, height, times, urls: data.image};
  }

  function cdnUrl(raw) {
    if (typeof raw !== 'string' || !raw) return null;
    try {
      const url = new URL(raw, location.href);
      if (url.protocol === 'http:') url.protocol = 'https:';
      return url.protocol === 'https:' && /(^|\.)hdslb\.com$/.test(url.hostname) ? url : null;
    } catch { return null; }
  }

  async function readIndex(data, signal) {
    const url = cdnUrl(data);
    if (!url) return [];
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error('预览时间索引暂不可用');
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength % 2 || bytes.byteLength > 1048576) return [];
    const view = new DataView(bytes);
    return Array.from({length: view.byteLength / 2}, (_, i) => view.getUint16(i * 2));
  }

  const routeKey=()=>location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1');
  function current(initial) {
    const route=routeKey();
    if(!initial&&active?.route===route)return active;
    let media = initial||globalThis.BiliMobileVideoLayout?.readMedia();
    const bvid = location.pathname.match(/\/video\/(BV[0-9A-Za-z]+)(?:\/|$)/)?.[1];
    if (bvid && (!media?.cid || media.bvid !== bvid)) {
      const onID = e => {if(/^\d+$/.test(e.detail)) media={bvid,cid:e.detail}};
      document.addEventListener('bili-seek-identity', onID, {once:true});
      document.dispatchEvent(new CustomEvent('bili-seek-identify',{detail:bvid}));
      document.removeEventListener('bili-seek-identity', onID);
    }
    if (!/^BV[0-9A-Za-z]+$/.test(media?.bvid || '') || !/^\d+$/.test(String(media.cid))) return null;
    if(media.bvid!==bvid)return null;
    const key = media.bvid + ':' + media.cid;
    if (active?.key === key && active.route===route) return active;
    active?.controller.abort();
    const query = new URLSearchParams({bvid: media.bvid, cid: String(media.cid), index: '1'});
    const state = {route, key, query, controller: new AbortController(), sprites: new Map(), retryAt: 0};
    active = state;
    return state;
  }

  function prepare(state) {
    if (performance.now() >= state.retryAt && !state.data) {
      state.retryAt = Infinity;
      const signal = AbortSignal.any([state.controller.signal, AbortSignal.timeout(10000)]);
      state.ready = fetch('https://api.bilibili.com/x/player/videoshot?' + state.query, {credentials: 'include', signal, priority:'low'}).then(response => {
        if (!response.ok) throw new Error('预览暂不可用');
        return response.json();
      }).then(async result => {
        if (result?.code === 0) {
          const data = parse(result.data);
          if (data && !data.times.length) data.times = await readIndex(result.data.pvdata, signal);
          if (data?.times.length) state.data = data;
        } else if (result?.code !== -404) state.retryAt = performance.now() + 1500;
      }).catch(() => { state.retryAt = performance.now() + 1500; });
    }
    return state.ready;
  }

  function indexAt(time, times) {
    let low = 0, high = times.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (times[middle] <= time) low = middle + 1;
      else high = middle;
    }
    return Math.max(0, low - 1);
  }

  function spriteAt(state, number) {
    const cached = state.sprites.get(number);
    if (cached && performance.now() < cached.retryAt) return cached;
    const url = cdnUrl(state.data.urls[number]);
    if (!url) return null;
    const original = url.href, image = new Image(), sprite = {url: '', retryAt: Infinity};
    if (/\.jpg$/i.test(url.pathname) && state.data.width > 120) url.pathname += '@' + state.data.columns * 120 + 'w';
    image.fetchPriority='low';
    image.decoding = 'async';
    image.src = url.href;
    sprite.ready = image.decode().catch(() => {
      if (image.src === original) return Promise.reject();
      image.src = original;
      return image.decode();
    }).then(() => { sprite.url = image.src; }).catch(() => { sprite.retryAt = performance.now() + 1500; });
    state.sprites.set(number, sprite);
    if (state.sprites.size > 3) state.sprites.delete(state.sprites.keys().next().value);
    return sprite;
  }

  function paint(node, request) {
    const {state, time} = request, data = state.data;
    if (state !== active || !node.isConnected || !data || !request.canvas.hidden) return;
    const count = data.columns * data.rows;
    const index = indexAt(time, data.times);
    const sprite = spriteAt(state, Math.floor(index / count));
    if (!sprite?.url) {
      node.hidden = true;
      if (sprite && request.waiting !== sprite) {
        request.waiting = sprite;
        sprite.ready.then(() => { if (sprite.url && requests.get(node) === request) paint(node, request); });
      }
      return;
    }
    const tile = index % count;
    const x = data.columns > 1 ? (tile % data.columns) / (data.columns - 1) * 100 : 0;
    const y = data.rows > 1 ? Math.floor(tile / data.columns) / (data.rows - 1) * 100 : 0;
    if (request.index !== index || node.hidden) {
      node.style.aspectRatio = data.width + ' / ' + data.height;
      node.style.backgroundImage = 'url("' + sprite.url + '")';
      node.style.backgroundSize = data.columns * 100 + '% ' + data.rows * 100 + '%';
      node.style.backgroundPosition = x + '% ' + y + '%';
      node.hidden = false;
      request.index = index;
    }
  }

  const delayed=new WeakMap();
  function retry(node,time,attempt){
    if(attempt>=5||!node.isConnected)return;
    delayed.set(node,setTimeout(()=>{
      delayed.delete(node);
      if(node.isConnected&&!document.hidden)globalThis.BiliMobileSeekFrames.show(node,time,attempt+1);
    },[50,100,180,320,550][attempt]));
  }
  globalThis.BiliMobileSeekFrames = {
    end(node){
      clearTimeout(delayed.get(node));delayed.delete(node);
      const request=requests.get(node);
      if(!request)return;
      requests.delete(node);
      request.canvas.dispatchEvent(new CustomEvent('bili-seek-fine',{bubbles:true}));
    },
    show(node, time, attempt=0) {
      let request = requests.get(node);
      const slot=Math.max(0,Math.floor(time*2));
      if(!attempt&&request?.slot===slot)return;
      clearTimeout(delayed.get(node));delayed.delete(node);
      if (!request) {
        const state = current();
        if (!state) return retry(node,time,attempt);
        const canvas=document.createElement('canvas');
        canvas.width=192;canvas.height=108;canvas.className='bili-seek-precise';canvas.hidden=true;
        node.append(canvas);
        request = {state, time, canvas};
        requests.set(node, request);
      }
      request.time = time;
      const {state} = request;
      if(state!==active || !node.isConnected)return;
      request.slot=slot;
      request.canvas.hidden=true;
      request.canvas.dispatchEvent(new CustomEvent('bili-seek-fine',{bubbles:true,detail:state.key+':'+slot}));
      if(!request.canvas.hidden)return;
      if(request.canvas.dataset.accepted!==String(slot))retry(node,time,attempt);
      if (state.data) paint(node, request);
      else {
        const ready = prepare(state);
        if (request.preparing === ready) return;
        request.preparing = ready;
        ready.then(() => { if (requests.get(node) === request) paint(node, request); });
      }
    }
  };
  // The video element can be reused across episodes. Key readiness to the
  // active BV/CID and source, not to a one-shot timer or a WeakSet of nodes.
  const prime=(video,state)=>video.dispatchEvent(new CustomEvent('bili-seek-prime',{bubbles:true,detail:state.key}));
  const mobilePreview=()=>!document.hidden&&matchMedia('(any-pointer:coarse)').matches;
  const playerVideo=v=>v?.matches?.('.player-wrap .bpx-player-container video');
  const warmed=new WeakMap();
  let pausePrime;
  function warmSheet(state,seconds){
    if(!state||!mobilePreview()||navigator.connection?.saveData)return;
    state.seconds=seconds;
    if(state.warming)return;
    state.warming=true;
    prepare(state).then(()=>{
      state.warming=false;
      if(state!==active||!state.data||!mobilePreview())return;
      const {times,columns,rows}=state.data;
      spriteAt(state,Math.floor(indexAt(state.seconds,times)/(columns*rows)));
    });
  }
  function seed(bvid,cid){
    if(!mobilePreview()||!bvid||!cid||!location.pathname.includes('/video/'+bvid))return;
    const state=current({bvid,cid});
    if(state)warmSheet(state,0);
  }
  document.addEventListener('bili-seek-seed',e=>{
    if(typeof e.detail==='string')seed(...e.detail.split(':'));
  });
  document.addEventListener('bili-dual-data',e=>{
    if(typeof e.detail!=='string'||e.detail.length>1800||!e.detail.includes('"type":"media"'))return;
    try{
      const msg=JSON.parse(e.detail);
      if(msg.type==='media'&&msg.route===routeKey())seed(msg.data.bvid,msg.data.cid);
    }catch{}
  });
  function onPlayable(e){
    const v=e.target;
    if(!playerVideo(v)||!mobilePreview()||v.mediaKeys||!v.currentSrc)return;
    const prev=warmed.get(v);
    if(prev?.src===v.currentSrc&&prev.state===active&&prev.route===routeKey()&&
       (prev.done||performance.now()-prev.at<240))return;
    const state=current();if(!state)return;
    const record={src:v.currentSrc,state,route:routeKey(),at:performance.now(),done:false};
    warmed.set(v,record);
    warmSheet(state,v.currentTime);
    if(v.paused||v.readyState<3||v.seeking)return;
    for(let i=0;i<v.buffered.length;i++){
      if(v.buffered.start(i)<=v.currentTime&&v.buffered.end(i)-v.currentTime>6){
        record.done=true;prime(v,state);return;
      }
    }
  }
  for(const name of ['loadedmetadata','loadeddata','canplay','playing','progress','canplaythrough','seeked'])
    document.addEventListener(name,onPlayable,true);
  document.addEventListener('pause',e=>{
    const v=e.target;
    if(!playerVideo(v)||!mobilePreview())return;
    clearTimeout(pausePrime);
    pausePrime=setTimeout(()=>{
      if(document.hidden||!v.isConnected||!v.paused||v.ended||v.seeking||v.readyState<3)return;
      const state=current();if(state)prime(v,state);
    },300);
  },true);
  document.addEventListener('emptied',e=>{if(playerVideo(e.target))warmed.delete(e.target)},true);
  window.addEventListener('pagehide',()=>{clearTimeout(pausePrime);active?.controller.abort();active=null});
})();

;
(() => {
  if (window.top !== window || location.hostname !== 'www.bilibili.com') return;

  const deadlineKey = 'bili-sleep-deadline';
  const marksKey = 'bili-sleep-dial-marks';
  const playerMedia = '.player-wrap .bpx-player-container video, .player-wrap .bpx-player-container audio';
  const defaults = [30, 60, 120];
  const angles = [0, 180, 270, 330];
  const counts = [6, 3, 4];
  const maxMinutes = 240;
  const read = (storage, key) => {
    try { return storage.getItem(key); } catch { return null; }
  };
  const save = (storage, key, value) => {
    try {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
    } catch {}
  };
  const validMarks = values => Array.isArray(values) && values.length === 3 &&
    values.every((value, i) => Number.isInteger(value) && value > (values[i - 1] ?? 0) && value <= maxMinutes);
  let marks = defaults;
  try {
    const saved = JSON.parse(read(localStorage, marksKey));
    if (validMarks(saved)) marks = saved;
  } catch {}
  let deadline = Number(read(sessionStorage, deadlineKey)) || 0;
  let timeout, activeEvents, armedMedia;
  let expired = false;

  function changed() {
    document.dispatchEvent(new Event('bili-sleep-timer-changed'));
  }

  function setDeadline(value, stopped = false) {
    deadline = value;
    expired = stopped;
    armedMedia = value ? document.querySelector(playerMedia) : null;
    save(sessionStorage, deadlineKey, value ? String(value) : null);
    chrome.runtime?.sendMessage({type:'bili-sleep-timer', deadline:value}).catch(() => {});
    arm();
    changed();
  }

  function checkDeadline(event) {
    if (!deadline || Date.now() < deadline) return false;
    const media = event?.target?.matches?.(playerMedia) ? event.target : document.querySelector(playerMedia);
    if (!media || media.paused && !media.ended && media !== armedMedia) return false;
    // The final timeupdate can arrive just before ended. Let the capture handler
    // for ended block autoplay before clearing the deadline.
    if (media.ended && event?.type === 'timeupdate') return false;
    if (event?.type === 'ended') event.stopImmediatePropagation();
    if (!media.paused) media.pause();
    setDeadline(0, true);
    return true;
  }

  function arm() {
    clearTimeout(timeout);
    activeEvents?.abort();
    if (!deadline) return;
    activeEvents = new AbortController();
    const options = {capture:true, signal:activeEvents.signal};
    for (const type of ['play', 'timeupdate', 'loadeddata', 'ended', 'pageshow']) {
      window.addEventListener(type, checkDeadline, options);
    }
    document.addEventListener('visibilitychange', checkDeadline, options);
    timeout = setTimeout(checkDeadline, Math.max(0, deadline - Date.now()));
  }

  chrome.runtime?.onMessage.addListener(message => {
    if (message?.type === 'bili-sleep-timer-expire') checkDeadline();
  });
  window.addEventListener('play', event => {
    if (expired && event.target.matches?.(playerMedia)) expired = false;
  }, true);
  arm();

  function describe(minutes) {
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    return (hours ? `${hours} 小时` : '') + (rest || !hours ? `${rest} 分钟` : '');
  }

  function remainingLabel() {
    const minutes = Math.ceil(Math.max(0, deadline - Date.now()) / 60000);
    return minutes ? `剩余 ${describe(minutes)}` : '即将暂停';
  }

  function bind(button) {
    let panel, root, dial, hand, scale, output, status, confirm, editor, inputs;
    let preview = 30, drag, clock, hold, origin, tools, follow;
    button.setAttribute('aria-label', '睡眠定时');
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');

    function render() {
      button.toggleAttribute('data-counting', !!deadline);
      button.title = deadline ? `睡眠定时 · ${remainingLabel()}` : '睡眠定时 · 按住转动，松手确认';
      if (!panel?.matches(':popover-open')) return;
      const label = preview ? describe(preview) : '关闭';
      output.textContent = preview ? String(preview) : '关';
      tools.querySelector('.value').textContent = label;
      dial.setAttribute('aria-valuemax', String(marks[2]));
      dial.setAttribute('aria-valuenow', String(preview));
      dial.setAttribute('aria-valuetext', label);
      hand.style.transform = `rotate(${interpolate(preview, [0, ...marks], angles)}deg)`;
      confirm.textContent = preview ? '开始定时' : deadline ? '取消定时' : '关闭';
      status.textContent = deadline ? remainingLabel() : '';
    }

    function drawScale() {
      scale.replaceChildren();
      const labels = ['0', ...marks.map(String)];
      for (const [segment, count] of counts.entries()) {
        for (let i = 0; i < count; i++) addMark(angles[segment] + (angles[segment + 1] - angles[segment]) * i / count, i ? undefined : labels[segment]);
      }
      addMark(angles.at(-1), labels.at(-1));
    }

    function addMark(angle, label) {
      const tick = document.createElement('span');
      tick.className = 'tick';
      tick.style.setProperty('--angle', `${angle}deg`);
      if (label !== undefined) {
        tick.classList.add('major');
        const text = document.createElement('b');
        text.textContent = label;
        tick.append(text);
      }
      scale.append(tick);
    }

    function build() {
      panel = document.createElement('div');
      panel.popover = 'manual';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', '睡眠定时');
      root = panel.attachShadow({mode:'open'});
      root.innerHTML = `<style>
        :host{position:fixed;inset:auto;margin:0;padding:0;box-sizing:border-box;overflow:visible;border:0;border-radius:50%;background:transparent;color:#e8f1f4;font:13px/1.35 system-ui;direction:ltr;color-scheme:dark}
        *{box-sizing:border-box}
        .dial{position:relative;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle,#22353e 32%,#132127 33%,#101b20 74%);box-shadow:inset 0 0 0 1px #7798a6,0 6px 22px #0008;touch-action:none;user-select:none;-webkit-touch-callout:none;cursor:grab}
        .dial:active{cursor:grabbing}
        .scale,.hand,.readout{pointer-events:none}
        .tick{position:absolute;left:50%;top:5%;height:90%;width:1px;transform:translateX(-50%) rotate(var(--angle));background:linear-gradient(#79919e 0 5%,transparent 5%)}
        .tick.major{width:2px;background:linear-gradient(#b2e4ee 0 7%,transparent 7%)}
        .tick b{position:absolute;top:9%;left:50%;color:#bbd2da;font:600 12px/1 system-ui;transform:translateX(-50%) rotate(calc(-1 * var(--angle)))}
        .hand{position:absolute;inset:4%}
        .hand::before{content:'';position:absolute;left:calc(50% - 3px);top:0;width:6px;height:8%;border-radius:6px;background:#87dbe9;box-shadow:0 0 8px #65c3d080}
        .readout{position:absolute;inset:32%;display:grid;place-content:center;text-align:center;font:700 22px/1.1 system-ui;font-variant-numeric:tabular-nums;color:#e7faff}
        .unit{font-size:11px;font-weight:400;color:#9fb8c2}
        :host([data-compact]) .tick b{font-size:10px}
        :host([data-compact]) .unit,:host([data-mini]) .tick b{display:none}
        :host([data-compact]) .readout{font-size:16px}
        :host([data-mini]) .readout{font-size:12px}
        .tools{position:absolute;background:#182329;color:#e8f1f4;overflow:auto;overscroll-behavior:contain;padding:8px 10px;border:1px solid #49616d;border-radius:15px;box-shadow:0 5px 16px #0007}
        header,.buttons,.marks{display:flex;align-items:center;justify-content:space-between;gap:6px}
        .value{color:#a1deeb;font-weight:700}
        button{font:inherit;min-height:36px;padding:4px 9px;color:inherit;border:1px solid #4e6571;border-radius:9px;background:#283941;cursor:pointer;touch-action:manipulation}
        button:focus-visible,.dial:focus-visible{outline:2px solid #9edeea;outline-offset:2px}
        .close{min-width:36px;font-size:20px;padding:0;border:0;background:none}
        .buttons{margin-top:3px}
        .confirm{background:#a1deeb;color:#102930;font-weight:700}
        .status{color:#a9d4de;margin:0 0 6px;text-align:center}
        .status:empty{display:none}
        .adjust{margin-top:8px}
        .marks{align-items:flex-end;margin:8px 0}
        .marks label{flex:1;min-width:0;font-size:12px}
        .marks input{width:100%;margin-top:3px;padding:6px;border:1px solid #526a76;border-radius:6px;background:#101a20;color:inherit;font:inherit}
      </style><div class="dial" role="slider" tabindex="0" aria-label="定时分钟数" aria-valuemin="0"><div class="scale" aria-hidden="true"></div><div class="hand" aria-hidden="true"></div><div class="readout"><output></output><span class="unit">分钟</span></div></div>
      <section class="tools"><header><strong>睡眠定时</strong><span class="value"></span><button class="close" type="button" aria-label="关闭刻度盘">×</button></header>
      <p class="status" role="status"></p><div class="buttons"><button class="adjust-button" type="button" aria-expanded="false">调整刻度</button><button class="confirm" type="button"></button></div>
      <form class="adjust" hidden><div class="marks"><label>6 点方向<input type="number" required min="1" max="240"></label><label>9 点方向<input type="number" required min="1" max="240"></label><label>11 点方向<input type="number" required min="1" max="240"></label></div><button type="submit">保存刻度</button></form></section>`;
      tools = root.querySelector('.tools');
      dial = root.querySelector('.dial');
      scale = root.querySelector('.scale');
      hand = root.querySelector('.hand');
      output = root.querySelector('output');
      status = root.querySelector('.status');
      confirm = root.querySelector('.confirm');
      editor = root.querySelector('form');
      inputs = [...editor.querySelectorAll('input')];
      root.querySelector('.close').onclick = close;
      confirm.onclick = apply;
      const adjust = root.querySelector('.adjust-button');
      adjust.onclick = () => {
        editor.hidden = !editor.hidden;
        adjust.setAttribute('aria-expanded', String(!editor.hidden));
        if (!editor.hidden) inputs.forEach((input, index) => { input.value = marks[index]; });
        position();
      };
      editor.onsubmit = event => {
        event.preventDefault();
        const values = inputs.map(input => input.valueAsNumber);
        if (!validMarks(values)) {
          inputs[2].setCustomValidity('请按从小到大的顺序填写分钟数。');
          inputs[2].reportValidity();
          return;
        }
        marks = values;
        save(localStorage, marksKey, JSON.stringify(marks));
        preview = Math.min(preview, marks[2]);
        adjust.click();
        drawScale();
        render();
      };
      for (const input of inputs) input.oninput = () => inputs[2].setCustomValidity('');
      dial.addEventListener('keydown', event => {
        const step = {ArrowRight:1, ArrowUp:1, ArrowLeft:-1, ArrowDown:-1, PageUp:5, PageDown:-5}[event.key];
        if (step !== undefined) preview = Math.max(0, Math.min(marks[2], preview + step));
        else if (event.key === 'Home') preview = 0;
        else if (event.key === 'End') preview = marks[2];
        else if (event.key === 'Enter' || event.key === ' ') apply();
        else return;
        event.preventDefault();
        render();
      });
      bindDrag(dial);
      document.body.append(panel);
      drawScale();
    }

    // Anchor the actual circle, never the rectangular controls. Keep the
    // same CSS-pixel coordinates for hit testing, even in a scrolling bar.
    function position() {
      if (!panel?.matches(':popover-open')) return;
      const icon = button.querySelector('.clock-icon') || button;
      const a = icon.getBoundingClientRect();
      if (!a.width || !a.height) { close(); return; }
      const x = a.left + a.width / 2, y = a.top + a.height / 2;
      const v = window.visualViewport, left = v?.offsetLeft ?? 0, top = v?.offsetTop ?? 0;
      const w = v?.width || innerWidth, h = v?.height || innerHeight;
      const above = y - top, below = top + h - y;
      const radius = Math.max(24, Math.min(100, x - left - 5, left + w - x - 5, above - 5, below - 5));
      origin = {x, y, radius};
      panel.style.width = panel.style.height = 2 * radius + 'px';
      panel.style.left = x - radius + 'px';
      panel.style.top = y - radius + 'px';
      panel.toggleAttribute('data-compact', radius < 80);
      panel.toggleAttribute('data-mini', radius < 57);
      const width = Math.min(246, w - 16);
      const room = Math.max(above, below) - radius - 16;
      tools.style.width = width + 'px';
      tools.style.maxHeight = Math.max(84, room) + 'px';
      tools.style.left = Math.max(left + 8, Math.min(x - width / 2, left + w - width - 8)) - x + radius + 'px';
      tools.style.top = below >= above ? 'calc(100% + 8px)' : 'auto';
      tools.style.bottom = below >= above ? 'auto' : 'calc(100% + 8px)';
    }

    function open() {
      if (!panel) build();
      if (panel.matches(':popover-open')) return;
      preview = Math.min(marks[2], deadline ? Math.max(1, Math.ceil((deadline - Date.now()) / 60000)) : 30);
      panel.showPopover();
      button.setAttribute('aria-expanded', 'true');
      follow = new AbortController();
      const options = {passive:true, capture:true, signal:follow.signal};
      for (const target of new Set([window, window.visualViewport, button.getRootNode()]))
        target?.addEventListener('scroll', position, options);
      window.visualViewport?.addEventListener('resize', position, options);
      render();
      clock = setInterval(render, 15000);
      position();
    }

    function close() {
      if (!panel?.matches(':popover-open')) return;
      clearTimeout(hold);
      follow?.abort();
      panel.hidePopover();
      button.setAttribute('aria-expanded', 'false');
      clearInterval(clock);
      drag = null;
      origin = null;
    }

    function apply() {
      setDeadline(preview ? Date.now() + preview * 60000 : 0);
      close();
      button.focus({preventScroll:true});
    }

    function bindDrag(surface) {
      let suppressClick = false;
      surface.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || drag) return;
        suppressClick = false;
        drag = {id:event.pointerId, x:event.clientX, y:event.clientY, fromButton:surface === button, moved:false, picked:false};
        surface.setPointerCapture(event.pointerId);
        if (surface !== button) selectAt(event);
        else hold = setTimeout(() => {
          if (drag?.id !== event.pointerId || drag.moved) return;
          drag.held = true;
          open();
        }, 240);
      });
      surface.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
        drag.moved = true;
        if (drag.fromButton && !origin) open();
        selectAt(event);
      });
      surface.addEventListener('pointerup', event => {
        if (drag?.id !== event.pointerId) return;
        clearTimeout(hold);
        suppressClick = drag.moved || drag.held;
        if (!drag.fromButton || drag.moved) selectAt(event);
        if (drag?.picked) apply();
        drag = null;
      });
      function cancel(event) {
        if (drag?.id !== event.pointerId) return;
        clearTimeout(hold);
        if (drag.fromButton) close();
        drag = null;
      }
      surface.addEventListener('pointercancel', cancel);
      surface.addEventListener('lostpointercapture', cancel);
      surface.addEventListener('contextmenu', event => event.preventDefault());
      surface.addEventListener('click', event => {
        if (surface !== button) return;
        if (suppressClick && event.detail) { suppressClick = false; return; }
        if (panel?.matches(':popover-open')) close();
        else { open(); dial.focus({preventScroll:true}); }
      });
    }

    function selectAt(event) {
      if (!origin || !drag) return;
      const x = event.clientX - origin.x, y = event.clientY - origin.y;
      const radius = Math.hypot(x,y);
      drag.picked = false;
      if (radius < Math.max(12, origin.radius * .34)) return;
      const angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
      const next = Math.round(interpolate(angle > 345 ? 0 : Math.min(330, angle), angles, [0, ...marks]));
      drag.picked = true;
      if (next === preview) return;
      preview = next;
      render();
    }

    bindDrag(button);
    document.addEventListener('pointerdown', event => {
      const path = event.composedPath();
      if (!path.includes(button) && !path.includes(panel)) close();
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !panel?.matches(':popover-open')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
      button.focus({preventScroll:true});
    }, true);
    document.addEventListener('bili-sleep-timer-changed', render);
    window.addEventListener('resize', () => { if (panel?.matches(':popover-open')) position(); });
    render();
    return {close};
  }

  function interpolate(value, from, to) {
    const i = from.findIndex((point, index) => index > 0 && value <= point);
    if (i < 0) return to.at(-1);
    return to[i - 1] + (value - from[i - 1]) / (from[i] - from[i - 1]) * (to[i] - to[i - 1]);
  }

  globalThis.BiliSleepTimer = {
    bind,
    stopsAutoplay:() => expired || !!deadline && Date.now() >= deadline,
    holdAutoplay() {
      if (deadline && Date.now() >= deadline) setDeadline(0, true);
      return expired;
    },
    stopAtEnd(event) {
      if (expired) event.stopImmediatePropagation();
      else checkDeadline(event);
    }
  };
})();

;
// Optional player shortcuts below the player, sharing the real player state.
(()=>{
 if(window.top!==window||location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home'||document.getElementById('bili-mobile-shortcuts'))return;
 const key='bili-mobile-external-shortcuts-v1';
 const actions=[['fullscreen','⛶','全屏'],['play','▶','播放 / 暂停'],['mute','♪','静音'],['speed','»','倍速'],['volume','◖','音量'],['subtitles','文','字幕'],['audio','♫','左右耳声音'],['settings','⚙','原生设置'],['quality','HD','画质'],['pip','▣','小窗播放'],['web','□','网页全屏']];
 const allowed=new Set(actions.map(a=>a[0]));
 const phone=matchMedia('(max-width:699px) and (orientation:portrait)');
 const touch=document.documentElement.hasAttribute('data-bili-touch-viewport');
 let earlyTabs;
 function makeTabs(){
    let pending='details',select;
    const panelNames=['details','comments'];
    const tabs=document.createElement('div'),tabList=document.createElement('div'),bar=document.createElement('span');
    tabs.id='bili-mobile-video-tabs';
    tabList.className='bili-mobile-video-tablist';
    tabList.setAttribute('role','tablist');
    tabList.setAttribute('aria-label','视频详情');
    bar.className='tab-indicator';
    bar.setAttribute('aria-hidden','true');
    const tabButtons=panelNames.map((name,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('role','tab');
      button.setAttribute('aria-selected',String(index===0));
      button.title=index===0?'简介':'评论';
      button.setAttribute('aria-label',button.title);
      button.addEventListener('click',()=>{
        if(select)select(name,false);
        else{pending=name;tabButtons.forEach(b=>b.setAttribute('aria-selected',String(b===button)));}
      });
      button.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        const next=tabButtons[e.key==='Home'?0:e.key==='End'?1:1-index];
        next.focus({preventScroll:true});next.click();
      });
      tabList.append(button);
      return button;
    });
    tabList.append(bar);
    tabs.append(tabList);

    return {panelNames,tabs,tabList,bar,tabButtons,activate(fn){select=fn;return pending}};
 }
 globalThis.BiliTakeVideoTabs=()=>{
  const ui=earlyTabs||makeTabs(); earlyTabs=null;
  ui.tabs.removeAttribute('data-early-tabs');return ui;
 };
 function mountEarlyTabs(wrap,hydrating){
  if(!wrap||!earlyAnchor||!phone.matches||!document.body||!location.pathname.includes('/video/')){
    earlyTabs?.tabs.remove();earlyTabs=null;return;
  }
  if(!hydrating||earlyTabs||document.getElementById('bili-mobile-video-tabs'))return;
  earlyTabs=makeTabs();earlyTabs.tabs.setAttribute('data-early-tabs','');
  document.body.append(earlyTabs.tabs);
 }
 const earlyAnchor=CSS.supports('position-anchor:--bili-playback-shortcuts')&&CSS.supports('width:anchor-size(width)');
 const fullscreenModes=[['quick','快速全屏'],['system','系统全屏'],['transition','快速转系统全屏']];
 const defaults=()=>({enabled:['fullscreen'],align:'right',size:'medium',fullscreenMode:'quick',pictureResize:'transform',recommendUploaderLinks:false,allowSmallWindow:false});
 function read(){
  try{
   const raw=JSON.parse(localStorage.getItem(key));
   if(!raw||!Array.isArray(raw.enabled))return defaults();
   return {
    enabled:[...new Set(raw.enabled.filter(x=>allowed.has(x)))],
    align:['left','center','right'].includes(raw.align)?raw.align:'right',
    size:raw.size==='medium'?'medium':'large',
    fullscreenMode:fullscreenModes.some(([value])=>value===raw.fullscreenMode)?raw.fullscreenMode:'quick',
    pictureResize:raw.pictureResize==='layout'?'layout':'transform',
    recommendUploaderLinks:raw.recommendUploaderLinks===true,
    allowSmallWindow:raw.allowSmallWindow===true
   };
  }catch{return defaults();}
 }
 let config=read();if(!localStorage.getItem(key+'-compact-v2')){config.size='medium';try{localStorage.setItem(key,JSON.stringify(config));localStorage.setItem(key+'-compact-v2','1');}catch{}}let player=null,video=null,abort=null,controlsTimer=0,scheduled=0,activePanel='';
 globalThis.BiliMobileFullscreenMode=()=>config.fullscreenMode;
 const host=document.createElement('div');host.id='bili-mobile-shortcuts';host.hidden=true;
 host.style.cssText='display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;order:0;grid-column:1';
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{--u:1;color:var(--text1,#253344);font:calc(14px * var(--u))/1.4 system-ui;position:relative;z-index:2}[hidden],:host([hidden]){display:none!important}*{box-sizing:border-box}button,select,input{font:inherit}button,select{touch-action:manipulation;cursor:pointer}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #00aeec;outline-offset:2px}.bar{display:flex;align-items:center;gap:calc(8px * var(--u));padding:calc(5px * var(--u)) calc(10px * var(--u));border-bottom:1px solid #8293a425;background:var(--bg1,#fff)}.actions{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:calc(8px * var(--u));justify-content:var(--align,flex-end)}button{border:1px solid #8293a44d;border-radius:calc(10px * var(--u));color:inherit;background:var(--bg2,#f4f7fa)}.shortcut{display:flex;align-items:center;justify-content:center;gap:calc(7px * var(--u));min-width:calc(82px * var(--u));min-height:calc(52px * var(--u));padding:calc(10px * var(--u)) calc(14px * var(--u));font-size:calc(16px * var(--u));font-weight:600}.shortcut[data-action=fullscreen]{min-width:calc(98px * var(--u));background:#00aeec;color:white;border-color:#00aeec}.icon{font-size:calc(25px * var(--u));line-height:1}.edit{flex:none;padding:calc(6px * var(--u));width:calc(34px * var(--u));height:calc(38px * var(--u));background:transparent;border-color:transparent;font-size:calc(20px * var(--u));color:var(--text2,#8293a4)}:host([data-size=medium]) .shortcut{min-height:calc(40px * var(--u));min-width:calc(72px * var(--u));font-size:calc(14px * var(--u));padding:calc(7px * var(--u)) calc(10px * var(--u))}:host([data-size=medium]) .shortcut[data-action=fullscreen]{min-width:calc(96px * var(--u))}.panel,.editor{padding:calc(12px * var(--u));background:var(--bg1,#fff);border-bottom:1px solid #8293a440}.editor h3{font-size:calc(16px * var(--u));margin:0 0 calc(8px * var(--u))}.row{display:flex;align-items:center;gap:calc(8px * var(--u));margin:calc(7px * var(--u)) 0;flex-wrap:wrap}.choice{flex:1;display:flex;gap:calc(8px * var(--u));align-items:center;min-height:calc(36px * var(--u))}input[type=checkbox]{width:calc(20px * var(--u));height:calc(20px * var(--u))}.order{min-width:calc(32px * var(--u));min-height:calc(32px * var(--u));padding:0}select{min-height:calc(36px * var(--u));border-radius:calc(6px * var(--u));max-width:100%}input[type=range]{flex:1;min-width:0;min-height:calc(36px * var(--u));touch-action:pan-x}.done{padding:calc(8px * var(--u)) calc(16px * var(--u));margin-top:calc(8px * var(--u))}.hint{font-size:calc(12px * var(--u));color:var(--text2,#8293a4)}.status:empty{display:none}.status{padding:calc(6px * var(--u)) calc(12px * var(--u));color:var(--text2,#8293a4)}

 .bar{width:100%;min-width:0;height:46px;padding-block:2px}
 .actions{container-type:inline-size;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;touch-action:pan-x}
 .actions>.shortcut:only-child{min-width:0!important;max-width:100%;overflow:hidden}
 @container (max-width:75px){
  .actions>.shortcut:only-child{padding-inline:5px}
  .actions>.shortcut:only-child .label{display:none}
 }
 :host(:is([data-inline],[data-pending-inline])) .bar{gap:3px;height:100%;padding:0;border:0;background:transparent}
 :host(:is([data-inline],[data-pending-inline])) .edit{width:calc(32px * var(--u));height:calc(36px * var(--u));padding:0}
 :host(:is([data-inline],[data-pending-inline])) .actions{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:5px;
  justify-content:safe var(--align,flex-end);touch-action:pan-x}
 :host(:is([data-inline],[data-pending-inline])) .shortcut{flex:none;min-height:calc(36px * var(--u));padding-block:3px;white-space:nowrap}
 :is(.panel,.editor,.status){position:absolute;top:100%;right:0;
  width:min(380px,calc(100vw - 20px));max-height:55dvh;overflow:auto;
  background:#151b1f;color:#e4edf0;border:1px solid #8293a440;border-radius:10px;box-shadow:0 8px 20px #0005}
 .status:empty{display:none}
 :host([data-size=large]:not([data-inline],[data-pending-inline])) .shortcut{min-height:40px;padding-block:4px}
 .actions > .shortcut[data-bili-audio-quick]{min-width:44px;padding-inline:8px;touch-action:none;user-select:none;-webkit-touch-callout:none}
 .actions > .shortcut.sleep-timer{min-width:40px;padding-inline:5px;touch-action:none;user-select:none;-webkit-touch-callout:none}
 .sleep-timer .clock-icon{width:17px;height:17px;border:1.7px solid currentColor;border-radius:50%;position:relative}
 .clock-icon::before{content:'';position:absolute;left:calc(50% - 1px);top:3px;width:5px;height:5px;border-left:1.5px solid currentColor;border-bottom:1.5px solid currentColor}
 .sleep-timer[data-counting]{color:#a1deeb;border-color:#76c8dc;background:#294752}
 /* Fixed controls share the sending row. Extra user actions scroll within the remaining width. */
 #bili-mobile-video-settings{
  display:none;flex:none;align-items:center;justify-content:center;flex-direction:column;
  min-width:40px;height:38px;gap:1px;border:0;padding:0;background:none;color:#b8ccd4;font:19px/1 system-ui
 }
 #bili-mobile-video-settings small{font:10px/1 system-ui;font-variant-numeric:tabular-nums}
 @media (max-width:699px), (orientation:portrait){
  #bili-mobile-video-settings{display:flex;touch-action:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
  #bili-mobile-video-settings[aria-expanded=true],#bili-mobile-video-settings:active{color:#94d9ec;background:#28424b}
  .bar{gap:2px!important}
  .bar>.edit{display:none!important}
  .actions{gap:3px!important;align-items:center}
  :host .actions>.shortcut.sleep-timer{padding:0!important;min-width:33px!important}
  :host .actions>.shortcut[data-bili-audio-quick]{padding-inline:4px!important;min-width:40px!important}
  @container (max-width:115px){
   :host .actions>.shortcut.sleep-timer{min-width:30px!important}
   :host .actions>.shortcut[data-bili-audio-quick]{min-width:34px!important;padding-inline:1px!important}
  }
 }
 @media (max-width:699px), (orientation:portrait), (any-pointer:coarse){
  :host .actions>.shortcut[data-action=fullscreen]{
   width:40px;min-width:40px!important;min-height:36px!important;padding:0!important;
   background:transparent;color:#94d9ec;border-color:transparent
  }
  :host .actions>.shortcut[data-action=fullscreen]:active{background:#94d9ec24}
  .actions>.shortcut[data-action=fullscreen] .label{display:none}
  .actions>.shortcut[data-action=fullscreen] .icon{display:grid;place-items:center;font-size:16px;pointer-events:none}
  @container (max-width:148px){
   :host .actions>.shortcut[data-action=fullscreen]{width:36px;min-width:36px!important}
  }
 }
 .early-dm{display:none}
 :host([data-pending-inline]) .early-dm:not([hidden]){display:flex;align-items:center;justify-content:center;gap:8px;position:absolute;right:calc(100% + 8px);width:110px;height:36px;border-radius:10px;color:#bed2db;background:#1e2930}
 .early-dm::before{content:'';width:8px;height:8px;background:#80909a;border-radius:50%}
 .early-dm[aria-pressed=true]::before{background:#80d2e9}
 </style><div class="bar"><button type="button" class="early-dm" hidden aria-pressed="false" aria-label="显示或隐藏弹幕">弹幕</button><button class="edit" type="button" aria-label="自定义播放器外置快捷键" aria-expanded="false" title="自定义快捷键"></button><div class="actions" role="group" aria-label="播放器外置快捷键"></div></div><div class="panel" hidden></div><div class="editor" hidden></div><div class="status" role="status"></div>`;
 const list=root.querySelector('.actions'),editor=root.querySelector('.editor'),edit=root.querySelector('.edit'),panel=root.querySelector('.panel'),status=root.querySelector('.status');
 // One press owns the entire gesture: no click-through to the page or the old launcher.
 const settings=document.createElement('button'),version=document.createElement('small');
 settings.id='bili-mobile-video-settings';settings.type='button';
 settings.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3.8a9 9 0 0 0-5 10M21 13.8a9 9 0 0 0-5-10M8 20a9 9 0 0 0 8 0"/><circle cx="12" cy="12" r="3.6"/><g fill="#94d9ec" stroke="none"><circle cx="12" cy="3" r="2.2"/><circle cx="4.4" cy="17" r="2.2"/><circle cx="19.6" cy="17" r="2.2"/></g></svg>';
 version.textContent=globalThis.chrome?.runtime?.getManifest?.().version??'';
 settings.append(version);edit.after(settings);
 settings.title='长按滑动选择 · 上滑设置 · 下滑自定义';
 settings.setAttribute('aria-label','设置轮盘 '+version.textContent+'，'+settings.title);
 settings.setAttribute('aria-expanded','false');
 const wheelKey=key+'-wheel-v1',wheelDefaults=['speed','volume','quality','subtitles'];
 const wheelLabels={gear:'设置',custom:'自定义',add:'添加',play:'播放',audio:'左右耳',settings:'原生',pip:'小窗',web:'网页'};
 const wheelIcons={gear:'⚙︎',custom:'＋',add:'＋',speed:'×',volume:'◖',quality:'HD',subtitles:'文',mute:'♪',play:'▶',audio:'♫',settings:'☷',web:'□',fullscreen:'⛶',pip:'▣'};
 const available=id=>allowed.has(id)&&(id!=='pip'||config.allowSmallWindow);
 function wheelItems(){
  let saved;try{saved=JSON.parse(localStorage.getItem(wheelKey))}catch{}
  return [...new Set((Array.isArray(saved)?saved:wheelDefaults).filter(available))].slice(0,4);
 }
 let gesture=null,layer=null;
 function clearWheel(){
  const g=gesture;gesture=null;
  if(g){clearTimeout(g.timer);g.controller.abort();if(g.id!=null&&settings.hasPointerCapture(g.id))settings.releasePointerCapture(g.id)}
  if(!layer)return;
  layer.shadowRoot.querySelector('dialog[open]')?.close();layer.remove();layer=null;
  settings.setAttribute('aria-expanded','false');
 }
 function wheelLayer(){
  layer=document.createElement('div');layer.id='bili-player-wheel';
  const tree=layer.attachShadow({mode:'open'});
  document.documentElement.append(layer);settings.setAttribute('aria-expanded','true');
  return tree;
 }
 function customize(){
  const tree=wheelLayer(),items=wheelItems();
  tree.innerHTML=`<style>
   *{box-sizing:border-box}dialog{margin:auto;padding:18px;border:1px solid #455b65;border-radius:21px;background:#152128;color:#edf6f8;width:min(340px,94vw);max-height:90dvh;overscroll-behavior:contain;box-shadow:0 14px 50px #0006;font:14px/1.45 system-ui}
   dialog::backdrop{background:#02080d80}header,footer{display:flex;align-items:center;gap:8px}strong{font-size:17px;flex:1}p{margin:3px 0 14px;color:#abc1cb;font-size:12px}
   .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}button{font:inherit;color:inherit;cursor:pointer;border:1px solid transparent;border-radius:11px;background:#25363e;padding:0 3px;min-height:40px;touch-action:manipulation}
   button[aria-pressed=true]{border-color:#8cd3e6;color:#acebfc;background:#254853}button:disabled{opacity:.5}
   footer{margin-top:16px}footer button{padding-inline:12px}button[data-edit]{margin-right:auto;background:none;color:#addceb;padding:0}button[data-save]{background:#97dced;color:#112229}
  </style><dialog aria-label="自定义设置轮盘"><header><strong>设置轮盘</strong><output></output></header>
   <p>上滑打开设置，下滑自定义。按选择顺序排列其余四项。</p>
   <div class="grid"></div><footer><button data-edit>外置快捷键</button><button data-cancel>取消</button><button data-save>完成</button></footer></dialog>`;
  const dialog=tree.querySelector('dialog'),grid=tree.querySelector('.grid'),count=tree.querySelector('output');
  function refresh(){
   count.textContent=items.length+' / 4';
   for(const btn of grid.children){
    const id=btn.dataset.shortcut,i=items.indexOf(id);
    btn.setAttribute('aria-pressed',String(i>=0));btn.disabled=i<0&&items.length===4;
    btn.textContent=(i<0?'':(i+1)+' ')+metadata(id)[2];
   }
  }
  for(const [id] of actions)if(available(id)){
   const btn=document.createElement('button');btn.dataset.shortcut=id;
   btn.onclick=()=>{const i=items.indexOf(id);if(i>=0)items.splice(i,1);else if(items.length<4)items.push(id);refresh()};
   grid.append(btn);
  }
  tree.querySelector('[data-save]').onclick=()=>{
   try{localStorage.setItem(wheelKey,JSON.stringify(items))}catch{count.textContent='保存失败';return}
   clearWheel();
  };
  tree.querySelector('[data-cancel]').onclick=clearWheel;
  tree.querySelector('[data-edit]').onclick=()=>{clearWheel();edit.click()};
  dialog.oncancel=clearWheel;
  refresh();dialog.showModal();
 }
 function drawWheel(g){
  if(g!==gesture||!settings.isConnected||host.hidden){clearWheel();return}
  const rect=settings.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
  const v=window.visualViewport,l=v?.offsetLeft||0,t=v?.offsetTop||0;
  const r=Math.min(114,x-l-4,l+(v?.width||innerWidth)-x-4,y-t-4,t+(v?.height||innerHeight)-y-4);
  if(r<48){clearWheel();return}
  if(!editor.hidden){editor.hidden=true;edit.setAttribute('aria-expanded','false')}
  closePanel();sleepTimer?.close();notice('');
  const [a,b,c,d]=wheelItems();g.ids=['gear',a||'add',b||'add','custom',c||'add',d||'add'];g.radius=r;
  const tree=wheelLayer();
  layer.setAttribute('popover','manual');
  layer.style.cssText='position:fixed;inset:auto;box-sizing:border-box;margin:0;border:0;padding:0;overflow:visible;background:none;pointer-events:none;z-index:2147483647;'+
   'left:'+(x-r)+'px;top:'+(y-r)+'px;width:'+2*r+'px;height:'+2*r+'px;';
  tree.innerHTML=`<style>
   svg{display:block;width:100%;height:100%;font:13px system-ui;text-anchor:middle;user-select:none;filter:drop-shadow(0 3px 7px #0007)}
   .slice{fill:#e0edf2}.slice path{fill:#1a2c35;stroke:#3b515b;stroke-width:1}
   .slice.on{fill:#10242c}.slice.on path{fill:#99dcee;stroke:#b8eeff}
   .glyph{font-size:20px;font-weight:600} .hub{font:12px system-ui;fill:#c2d9e1}
  </style><svg viewBox="-116 -116 232 232" role="img" aria-label="设置轮盘">
   <circle r="115" fill="#0e191f"/>
   ${g.ids.map((id,i)=>{
    const x=74*Math.sin(i*Math.PI/3),y=-74*Math.cos(i*Math.PI/3);
    return '<g class="slice" data-item="'+id+'"><path transform="rotate('+60*i+')" d="M-54 -98 A112 112 0 0 1 54 -98 L17 -34 A38 38 0 0 0 -17 -34 Z"/><g transform="translate('+x+' '+y+')"><text class="glyph" y="-2">'+wheelIcons[id]+'</text><text y="16">'+(wheelLabels[id]||metadata(id)[2])+'</text></g></g>';
   }).join('')}
   <circle r="34" fill="#213741"/><text class="hub" y="4">滑动选择</text>
  </svg>`;
  g.slices=tree.querySelectorAll('.slice');g.hub=tree.querySelector('.hub');
  layer.showPopover?.();track(g);
 }
 function highlight(g,i){
  if(g.index===i)return;
  g.slices[g.index]?.classList.remove('on');g.index=i;g.slices[i]?.classList.add('on');
  g.hub.textContent=i<0?'松开取消':'松开确认';
 }
 function track(g){
  const dx=g.x-g.startX,dy=g.y-g.startY,dist=Math.hypot(dx,dy);
  highlight(g,dist<Math.max(16,g.radius*.24)||dist>g.radius*1.75?-1:(Math.round(Math.atan2(dx,-dy)*3/Math.PI)+6)%6);
 }
 function commitWheel(){
  const id=gesture?.ids?.[gesture.index];clearWheel();
  if(id==='gear'){
   document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',toggle:true})}));
  }else if(id==='custom'||id==='add')customize();
  else if(available(id))run(id);
 }
 function arm(id,x,y){
  clearWheel();
  const controller=new AbortController(),g=gesture={id,x,y,startX:x,startY:y,index:-1,controller};
  for(const type of ['resize','pagehide','blur','scroll'])window.addEventListener(type,clearWheel,{signal:controller.signal,passive:true});
  return g;
 }
 settings.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  const g=arm(e.pointerId,e.clientX,e.clientY);
  settings.setPointerCapture(g.id);g.timer=setTimeout(()=>drawWheel(g),240);
 });
 for(const type of ['pointermove','pointerup','pointercancel','lostpointercapture'])settings.addEventListener(type,e=>{
  const g=gesture;if(!g||e.pointerId!==g.id)return;
  if(type==='pointercancel'||type==='lostpointercapture'){clearWheel();return}
  e.stopPropagation();g.x=e.clientX;g.y=e.clientY;
  if(g.slices)track(g);
  if(type==='pointerup')commitWheel();
 });
 for(const type of ['click','contextmenu'])settings.addEventListener(type,e=>{e.preventDefault();e.stopPropagation()});
 settings.addEventListener('keydown',e=>{
  if(!['Enter',' ','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Escape'].includes(e.key)||gesture?.id!=null)return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='Escape'){clearWheel();return}
  if(e.key==='Enter'||e.key===' '){if(!e.repeat){if(gesture)commitWheel();else drawWheel(arm(null,0,0))}return}
  if(!gesture)drawWheel(arm(null,0,0));
  const g=gesture;if(g?.slices)highlight(g,e.key==='ArrowUp'?0:e.key==='ArrowDown'?3:(Math.max(0,g.index)+(e.key==='ArrowRight'?1:5))%6);
 });
 settings.addEventListener('blur',()=>{if(gesture?.id===null)clearWheel()});
    edit.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h4m6 0h8M3 17h9m6 0h3"/><circle cx="10" cy="7" r="2.6"/><circle cx="15" cy="17" r="2.6"/></svg>';
 const language=document.createElement('button');
 language.type='button';language.className='shortcut';language.dataset.biliAudioQuick='';
 language.textContent='双语';language.setAttribute('aria-label','双语音轨快捷切换');
 language.setAttribute('aria-haspopup','menu');language.setAttribute('aria-expanded','false');
 const sleepButton=document.createElement('button');
 sleepButton.type='button';sleepButton.className='shortcut sleep-timer';
 const clockIcon=document.createElement('span');clockIcon.className='clock-icon';clockIcon.setAttribute('aria-hidden','true');
 sleepButton.append(clockIcon);
 const sleepTimer=globalThis.BiliSleepTimer?.bind(sleepButton);
 function applyRecommendationLinks(){
  document.documentElement.toggleAttribute('data-bili-recommend-uploader-links',config.recommendUploaderLinks);
 }
 function applySmallWindow(){
  document.documentElement.toggleAttribute('data-bili-allow-small-window',config.allowSmallWindow);
  document.dispatchEvent(new Event('bili-mobile-small-window-preference'));
 }
 function applyPictureResize(){
  document.documentElement.dataset.biliPictureResize=config.pictureResize;
  document.dispatchEvent(new Event('bili-mobile-picture-resize-preference'));
 }
 function storeConfig(){try{localStorage.setItem(key,JSON.stringify(config));}catch{}}
 function save(){storeConfig();render();renderEditor();}
 function notice(text){status.textContent=text;}
 function metadata(id){return actions.find(a=>a[0]===id);}
 function render(){
  sleepTimer?.close();
  list.replaceChildren();
  host.dataset.size=config.size;
  host.style.setProperty('--align',{left:'flex-start',center:'center',right:'flex-end'}[config.align]);
  if(sleepTimer)list.append(sleepButton);
  for(const id of config.enabled){
   if(id==='pip'&&!config.allowSmallWindow)continue;
   if(touch&&id==='fullscreen')list.append(language);
   const a=metadata(id),button=document.createElement('button');
   button.type='button';button.className='shortcut';button.dataset.action=id;button.setAttribute('aria-label',a[2]);
   const icon=document.createElement('span');icon.className='icon';icon.setAttribute('aria-hidden','true');
   if(id==='fullscreen'){
    icon.innerHTML='<svg width="1em" height="1em" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M6 1.5H1.5V6M10 1.5H14.5V6M1.5 10V14.5H6M14.5 10V14.5H10"/></svg>';
   }else icon.textContent=a[1];
   button.append(icon);
   if(id!=='fullscreen'||!touch){
    const label=document.createElement('span');label.className='label';label.textContent=a[2];button.append(label);
   }
   button.onclick=event=>{event.stopPropagation();run(id);};list.append(button);
  }
  if(touch&&!language.parentElement)list.append(language);
  syncLabels();
 }
 function syncLabels(){if(!video)return;for(const button of list.children){if(button.dataset.action==='play'){button.querySelector('.label').textContent=video.paused?'播放':'暂停';button.querySelector('.icon').textContent=video.paused?'▶':'Ⅱ';button.setAttribute('aria-label',video.paused?'播放':'暂停');}if(button.dataset.action==='mute'){button.querySelector('.label').textContent=video.muted?'取消静音':'静音';button.setAttribute('aria-pressed',String(video.muted));}}if(activePanel==='volume'&&root.activeElement?.type!=='range'){const range=panel.querySelector('input');if(range){range.value=video.muted?0:Math.round(video.volume*100);panel.querySelector('output').textContent=range.value+'%';}}}
 function closePanel(){dismissQuality?.();panel.hidden=true;panel.replaceChildren();activePanel='';}
 // The desktop control tree is display:none on touch devices. Use its actual
 // quality choices, not a synthetic hover and not a second player or stream.
 let dismissQuality=null;
 function openQuality(){
  closePanel();sleepTimer?.close();
  const owner=player,media=video,route=()=>location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1')+'|'+(globalThis.BiliWatchLaterRoute?.videoId()||'');
  const keyAtOpen=route(),controller=new AbortController(),{signal}=controller;
  const host=document.createElement('div');host.id='bili-player-quality';
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML=`<style>
   *{box-sizing:border-box}dialog{padding:0;width:min(312px,91vw);margin:auto;max-height:76dvh;overflow:hidden;color:#edf6f8;background:#142128;border:1px solid #405863;border-radius:18px;box-shadow:0 12px 36px #0006;font:14px/1.4 system-ui}
   dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:#0007}
   header,footer{display:flex;align-items:center;padding:12px 16px;flex:none}header{font-size:17px;font-weight:650}footer{justify-content:flex-end;padding-block:8px}
   .items{min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:0 12px}
   button{display:flex;align-items:center;gap:8px;font:inherit;border:1px solid transparent;border-radius:10px;color:inherit;cursor:pointer;background:#23343e;padding:0 14px;min-height:40px;touch-action:manipulation}
   .items button{width:100%;margin-bottom:4px;min-height:44px;background:#1b2c35;text-align:start}
   button:disabled{opacity:.5}button[aria-pressed=true]{border-color:#78c9de;background:#244953;color:#a9eafa}
   button[aria-pressed=true]::after{content:'✓';margin-inline-start:auto;font-weight:700}
   small{font:12px system-ui;color:#efb5c8}p{margin:6px 16px;color:#abc1cb}p:empty{display:none}
  </style><dialog aria-label="选择画质"><header>画质</header><div class="items"></div><p role="status"></p><footer><button type="button" data-close>收起</button></footer></dialog>`;
  const dialog=ui.querySelector('dialog'),list=ui.querySelector('.items'),message=ui.querySelector('p');
  const menu='.bpx-player-ctrl-quality',item='.bpx-player-ctrl-quality-menu-item[data-value]';
  const disabled=n=>n.matches('[aria-disabled=true],[disabled],.bpx-state-disabled,.disabled');
  const entries=()=>[...owner.querySelectorAll(menu+' '+item)].filter(n=>/^\d+$/.test(n.dataset.value));
  const here=()=>owner===player&&owner.isConnected&&media===video&&owner.contains(media)&&route()===keyAtOpen;
  let pending=0,last='',emptyTimer=0;
  function close(){
   if(signal.aborted)return;
   controller.abort();observer.disconnect();clearTimeout(emptyTimer);cancelAnimationFrame(pending);
   if(dialog.open)dialog.close();host.remove();dismissQuality=null;
  }
  function draw(){
   pending=0;
   if(!here()){close();return}
   const rows=new Map();
   for(const n of entries()){
    const value=n.dataset.value;
    if(rows.has(value))continue;
    const badge=n.querySelector('[class*="bpx-player-ctrl-quality-badge"]')?.textContent.trim()||'';
    const label=n.querySelector('.bpx-player-ctrl-quality-text')?.textContent.trim()||n.textContent.replace(badge,'').trim();
    if(!label&&value!=='0')continue;
    rows.set(value,{label:label||'自动',badge,active:n.matches('.bpx-state-active,[aria-selected=true]'),disabled:disabled(n)});
   }
   const next=JSON.stringify([...rows]);if(last===next)return;last=next;
   clearTimeout(emptyTimer);list.replaceChildren();message.textContent='';
   if(!rows.size){
    message.textContent='正在读取本视频的画质选项…';
    emptyTimer=setTimeout(()=>{message.textContent='当前播放器还没有提供可切换的画质。'},2200);
    return;
   }
   for(const [value,row] of rows){
    const btn=document.createElement('button');btn.type='button';btn.dataset.quality=value;
    btn.setAttribute('aria-pressed',String(row.active));btn.disabled=row.disabled;btn.textContent=row.label;
    if(row.badge){const badge=document.createElement('small');badge.textContent=row.badge;btn.append(badge)}
    list.append(btn);
   }
  }
  const observer=new MutationObserver(records=>{
   if(!pending&&records.some(m=>m.target.closest?.(menu)||[...m.addedNodes,...m.removedNodes].some(n=>n.matches?.(menu)||n.querySelector?.(menu))))pending=requestAnimationFrame(draw);
  });
  list.onclick=e=>{
   const button=e.target.closest('button[data-quality]');if(!button||button.disabled)return;
   if(!here()){close();return}
   const choice=entries().find(n=>n.dataset.value===button.dataset.quality);
   if(!choice||disabled(choice)){draw();return}
   // Both the wheel and the optional bar action commit exactly one native choice.
   close();globalThis.BiliMobileManualQuality?.();
   if(!choice.matches('.bpx-state-active,[aria-selected=true]'))choice.click();
  };
  ui.querySelector('[data-close]').onclick=close;
  dialog.oncancel=close;dialog.onclose=close;
  dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const b=dialog.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();
  };
  dismissQuality=close;
  document.documentElement.append(host);
  try{
   dialog.showModal();draw();
   if(signal.aborted)return;
   const current=owner.querySelector(menu);
   observer.observe(current?.parentElement||owner,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-value','disabled','aria-disabled','aria-selected']});
   for(const name of ['pagehide','popstate','hashchange'])window.addEventListener(name,close,{signal});
   window.navigation?.addEventListener('navigate',close,{signal});
  }catch(error){close();throw error}
 }
 async function openSmallWindow(){
  if(!config.allowSmallWindow)return;
  if(document.pictureInPictureElement){await document.exitPictureInPicture();return;}
  const request=new CustomEvent('bili-mobile-small-window',{detail:'open',cancelable:true});
  if(!document.dispatchEvent(request))return;
  if(video.requestPictureInPicture)await video.requestPictureInPicture();
  else nativeMenu('.bpx-player-ctrl-pip');
 }
 function nativeMenu(selector){const target=player?.querySelector(selector);if(!target){notice('播放器尚未提供这个控件');return;}clearTimeout(controlsTimer);player.dataset.mobileShortcutControls='true';target.click();for(const el of [player.querySelector('.bpx-player-control-wrap'),target]){el?.dispatchEvent(new MouseEvent('mouseenter',{view:window}));el?.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,view:window}));}const owner=player;controlsTimer=setTimeout(()=>{delete owner.dataset.mobileShortcutControls;},5000);}
 function openValuePanel(id){if(activePanel===id){closePanel();return;}closePanel();activePanel=id;panel.hidden=false;const row=document.createElement('label');row.className='row';row.append(id==='speed'?'播放倍速':'音量');if(id==='speed'){const select=document.createElement('select');select.setAttribute('aria-label','外置播放倍速');const rates=[.5,.75,1,1.25,1.5,1.75,2,2.5,3];if(!rates.includes(video.playbackRate))rates.push(video.playbackRate);rates.sort((a,b)=>a-b);for(const n of rates){const option=new Option(n+'×',String(n));option.selected=n===video.playbackRate;select.append(option);}select.onchange=()=>{video.playbackRate=Number(select.value);};row.append(select);}else{const range=document.createElement('input'),output=document.createElement('output');range.type='range';range.min='0';range.max='100';range.step='1';range.value=video.muted?0:Math.round(video.volume*100);range.setAttribute('aria-label','外置音量');output.textContent=range.value+'%';range.oninput=()=>{video.muted=false;video.volume=Number(range.value)/100;output.textContent=range.value+'%';};row.append(range,output);}panel.append(row);}
 async function run(id){notice('');if(!player||!video){notice('播放器仍在加载');return;}try{switch(id){case 'fullscreen':if(globalThis.BiliMobileFastFullscreen?.toggle(player,video))break;if(document.fullscreenElement)await document.exitFullscreen();else{const native=player.querySelector('.bpx-player-ctrl-full');if(native)native.click();else await player.requestFullscreen();}break;case 'play':if(video.paused)await video.play();else video.pause();break;case 'mute':video.muted=!video.muted;break;case 'speed':case 'volume':openValuePanel(id);break;case 'subtitles':case 'audio':document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',toggle:false})}));document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('[data-player-tab="'+(id==='audio'?'audio':'subtitles')+'"]')?.click();break;case 'settings':nativeMenu('.bpx-player-ctrl-setting');break;case 'quality':openQuality();break;case 'web':player.querySelector('.bpx-player-ctrl-web')?.click();break;case 'pip':await openSmallWindow();break;}}catch{notice('浏览器暂时无法执行这个操作');}syncLabels();}
 function renderEditor(){editor.replaceChildren();const title=document.createElement('h3');title.textContent='播放器外置快捷键';editor.append(title);const hint=document.createElement('div');hint.className='hint';hint.textContent='勾选要放到播放器外面的控件；已选项目可用箭头调整顺序。';editor.append(hint);
  const settings=document.createElement('div');settings.className='row';for(const [key,label,options] of [['fullscreenMode','全屏方式',fullscreenModes],['align','快捷键位置',[['left','左侧'],['center','居中'],['right','右侧']]],['size','快捷键大小',[['large','大按钮'],['medium','标准按钮']]]]){const box=document.createElement('label');box.textContent=label+' ';const select=document.createElement('select');select.setAttribute('aria-label',label);for(const [value,text] of options){const option=new Option(text,value);option.selected=config[key]===value;select.append(option);}select.onchange=()=>{config[key]=select.value;save();};box.append(select);settings.append(box);}editor.append(settings);
  const resize=document.createElement('label');
  resize.className='row';
  const resizeMode=document.createElement('select');
  resizeMode.setAttribute('aria-label','画面缩放方式');
  resizeMode.append(new Option('跟手缩放','transform'),new Option('旧版缩放','layout'));
  resizeMode.value=config.pictureResize;
  resizeMode.onchange=()=>{
   config.pictureResize=resizeMode.value;
   storeConfig();
   applyPictureResize();
  };
  resize.append('画面缩放方式 ',resizeMode);
  editor.append(resize);
  const smallWindow=document.createElement('label');
  smallWindow.className='row';
  const allowSmallWindow=document.createElement('input');
  allowSmallWindow.type='checkbox';
  allowSmallWindow.checked=config.allowSmallWindow;
  allowSmallWindow.onchange=()=>{
   config.allowSmallWindow=allowSmallWindow.checked;
   if(config.allowSmallWindow&&!config.enabled.includes('pip'))config.enabled.push('pip');
   applySmallWindow();
   save();
  };
  smallWindow.append(allowSmallWindow,' 允许小窗播放');
  editor.append(smallWindow);
  const recommendation=document.createElement('label');
  recommendation.className='row';
  const uploaderLinks=document.createElement('input');
  uploaderLinks.type='checkbox';
  uploaderLinks.checked=config.recommendUploaderLinks;
  uploaderLinks.onchange=()=>{
   config.recommendUploaderLinks=uploaderLinks.checked;
   storeConfig();
   applyRecommendationLinks();
  };
  recommendation.append(uploaderLinks,' 推荐视频：点 UP 主名字进入主页');
  editor.append(recommendation);
  const order=[...config.enabled,...actions.map(a=>a[0]).filter(id=>!config.enabled.includes(id))];for(const id of order){if(id==='pip'&&!config.allowSmallWindow)continue;const a=metadata(id),row=document.createElement('div');row.className='row';const label=document.createElement('label');label.className='choice';const input=document.createElement('input');input.type='checkbox';input.checked=config.enabled.includes(id);input.setAttribute('aria-label','外置'+a[2]);input.onchange=()=>{config.enabled=input.checked?[...config.enabled,id]:config.enabled.filter(x=>x!==id);save();};label.append(input,a[2]);row.append(label);if(input.checked){for(const [delta,text] of [[-1,'↑'],[1,'↓']]){const b=document.createElement('button');b.type='button';b.className='order';b.textContent=text;b.setAttribute('aria-label',a[2]+(delta<0?'上移':'下移'));const index=config.enabled.indexOf(id);b.disabled=index+delta<0||index+delta>=config.enabled.length;b.onclick=()=>{const next=index+delta;[config.enabled[index],config.enabled[next]]=[config.enabled[next],config.enabled[index]];save();};row.append(b);}}editor.append(row);}const done=document.createElement('button');done.className='done';done.type='button';done.textContent='完成';done.onclick=()=>{editor.hidden=true;edit.setAttribute('aria-expanded','false');};editor.append(done);
 }
 edit.onclick=()=>{editor.hidden=!editor.hidden;edit.setAttribute('aria-expanded',String(!editor.hidden));if(!editor.hidden){closePanel();renderEditor();}};
 function geometry(){const value=(window.visualViewport?.width||innerWidth)/(window.screen?.width||innerWidth),unit=String(Math.max(.5,Math.min(4,value)));if(host.style.getPropertyValue('--u')!==unit)host.style.setProperty('--u',unit);}
 function sync(){
  const wrap=document.querySelector('.video-container-v1 .player-wrap');
  const hydrating=globalThis.BiliVideoHydration?.pending();
  mountEarlyTabs(wrap,hydrating);
  if(!wrap||(hydrating&&(!earlyAnchor||!phone.matches||!document.body))){host.hidden=true;clearWheel();dismissQuality?.();sleepTimer?.close();return;}
  const next=wrap.querySelector('.bpx-player-container');
  const sendingBar=next?.dataset.screen==='normal'
   ?next.querySelector('.bpx-player-sending-bar:has(>.bili-mobile-danmaku-compose)'):null;
  const nextVideo=next?.querySelector('video')||null;
  const parent=sendingBar||(hydrating?document.body:wrap);
  host.toggleAttribute('data-early-player',!!hydrating&&!sendingBar);
  host.toggleAttribute('data-inline',!!sendingBar);
  host.toggleAttribute('data-pending-inline',!sendingBar&&phone.matches);
  if(host.parentElement!==parent)parent.append(host);
  if(!sendingBar&&phone.matches&&nextVideo&&(video!==nextVideo||root.querySelector('.early-dm').hidden))document.dispatchEvent(new Event('bili-early-dm-ready'));
  host.style.setProperty('width',sendingBar?'auto':'100%');
  if(sendingBar)host.style.setProperty('flex','1 1 0%');
  else host.style.removeProperty('flex');
  player=next;
  if(video!==nextVideo){
   abort?.abort();abort=new AbortController();video=nextVideo;clearWheel();closePanel();
   if(video)for(const event of ['play','pause','volumechange','ratechange'])video.addEventListener(event,syncLabels,{signal:abort.signal});
   syncLabels();
  }
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement||['web','full','mini'].includes(player?.dataset.screen));
  host.hidden=full;
  if(full){editor.hidden=true;edit.setAttribute('aria-expanded','false');clearWheel();closePanel();sleepTimer?.close();}
  geometry();
 }
 function schedule(){if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;sync();});}
 const style=document.createElement('style');style.textContent='#bili-mobile-shortcuts[hidden]{display:none!important}.bpx-player-container[data-mobile-shortcut-controls] .bpx-player-control-wrap,.bpx-player-container[data-mobile-shortcut-controls] .bpx-player-control-bottom{opacity:1!important;visibility:visible!important;transform:none!important}';document.documentElement.append(style);
 const mountSelector='.player-wrap,.bpx-player-container,.bpx-player-sending-bar,.bili-mobile-danmaku-compose,video';
 new MutationObserver(records=>{if(globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))schedule();}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-server-rendered']});for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,sync);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.addEventListener('storage',event=>{if(event.key===key){config=read();applyRecommendationLinks();applySmallWindow();applyPictureResize();render();if(!editor.hidden)renderEditor();}});applyRecommendationLinks();applySmallWindow();applyPictureResize();render();sync();
})();


;
// Creator collections and multipart videos, using the video's own episode data.
(()=>{
  if(location.hostname!=='www.bilibili.com'||window.top!==window||document.documentElement.dataset.mobileAppPage==='home')return;
  const narrow=matchMedia('(max-width:699px), (orientation:portrait)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const html=document.documentElement;
  const style=document.createElement('style');
  style.textContent=`
@media(max-width:699px),(orientation:portrait){
html.bili-mobile-web .video-container-v1[data-mobile-episodes] :is(.video-pod,#multi_page),
html[data-bili-episodes-reserved] .video-container-v1 :is(.video-pod,#multi_page){display:none!important}
.video-container-v1[data-mobile-panel=comments]:not([data-bili-comments-preload],[data-bili-live-lanes]) #bili-mobile-episodes{display:none!important}
html[data-bili-episodes-reserved]:not([data-bili-fast-full],[data-bili-folder-playback])
  .video-container-v1:not([data-mobile-panel=comments],[data-mobile-episodes])>.left-container::after{
  content:"";display:block;order:7;width:100%;height:var(--bili-episodes-height);pointer-events:none
}
}
:is(#bili-mobile-episodes,#bili-mobile-folder-player){order:7!important;min-width:0;width:100%;box-sizing:border-box;padding:6px 12px 8px;color:#edf4f5}
#bili-mobile-episodes{font:12px/1.5 system-ui}
html[data-bili-episodes-reserved] .video-container-v1 .video-toolbar-container{anchor-name:--bili-episode-toolbar}
body>#bili-mobile-episodes[data-early-episodes]{
  position:absolute;position-anchor:--bili-episode-toolbar;position-visibility:anchors-visible;
  inset:anchor(bottom) auto auto anchor(left);width:anchor-size(width);
  max-height:var(--bili-episodes-height);overflow:clip;z-index:2
}
html:is([data-mobile-app-active],[data-bili-mobile-me],[data-bili-folder-playback],:has(.video-container-v1[data-mobile-panel=comments])) body>#bili-mobile-episodes[data-early-episodes]{display:none!important}
#bili-mobile-episodes .bili-episode-rail{box-sizing:border-box;height:60px}
#bili-mobile-episodes .bili-episode-open{height:42px}
#bili-mobile-folder-player{
  position:relative;padding:0 12px;height:46px;border-block:1px solid var(--line_regular,#ffffff15);
  color:var(--text1,#edf4f5)
}
#bili-mobile-folder-player .bili-episode-actions{height:44px;margin:0;gap:0}
#bili-mobile-folder-player .bili-episode-actions button{
  min-height:44px;border:0;border-radius:0;background:transparent;color:inherit
}
#bili-mobile-folder-player .bili-episode-actions button:hover{background:#ffffff09}
#bili-mobile-folder-player .bili-episode-open{padding-inline:8px;font-size:14px}
#bili-mobile-folder-player .bili-episode-open span:last-child{font-size:12px;color:var(--text2,#a0b0b8)}
#bili-mobile-folder-player .bili-episode-status:not(:empty){
  position:absolute;inset:0 50px;display:grid;place-items:center;margin:0;padding:0 8px;
  background:var(--bg1,#151b1f);font-size:12px;text-align:center;pointer-events:none
}
@media(max-width:699px),(orientation:portrait){
  html[data-bili-folder-playback]:not([data-bili-fast-full]) .video-container-v1:not([data-mobile-panel=comments])
  >.left-container:not(:has(>#bili-mobile-folder-player))::after{
    content:var(--bili-folder-start-label);order:7;display:block;box-sizing:border-box;
    width:100%;height:46px;padding:0 58px;border-block:1px solid var(--line_regular,#ffffff15);
    color:var(--text1,#edf4f5);font-size:14px;line-height:44px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none
  }
}
@media(min-width:700px) and (orientation:landscape){#bili-mobile-episodes{display:none!important}}
html[data-bili-fast-full] :is(#bili-mobile-episodes,#bili-mobile-folder-player),
.video-container-v1[data-mobile-panel=comments]:not([data-bili-comments-preload],[data-bili-live-lanes]) #bili-mobile-folder-player{display:none!important}
.bili-episode-group+.bili-episode-group{margin-top:10px}
.bili-episode-rail{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;scroll-snap-type:x proximity;touch-action:pan-x pan-y;padding:2px}
.bili-episode-rail::-webkit-scrollbar{display:none}
.bili-episode-card,.bili-episode-open{box-sizing:border-box;border:1px solid transparent;border-radius:9px;background:#222d33;color:#edf4f5;text-align:left;font:inherit}
.bili-episode-card{display:flex;align-items:center;min-width:0;min-height:50px;padding:9px 10px;text-decoration:none}
.bili-episode-rail .bili-episode-card{flex:0 0 39%;scroll-snap-align:start}
.bili-episode-card span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.bili-episode-card[aria-current=true]{color:#99d7e6;border-color:#99d7e64d;background:#263b43;font-weight:650}
.bili-episode-open{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:42px;margin-top:8px;padding:8px 11px;cursor:pointer}
.bili-episode-open span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bili-episode-open span:last-child{white-space:nowrap;color:#99d7e6}
.bili-episode-actions{display:flex;gap:6px;align-items:stretch;margin-top:8px}
.bili-episode-actions .bili-episode-open{min-width:0;flex:1;margin-top:0}
.bili-episode-step{width:38px;min-height:42px;flex:none;justify-content:center;padding:0;font-size:22px}
.bili-episode-actions button:disabled{opacity:.45;cursor:default}
.bili-episode-status:not(:empty){display:block;margin:4px 2px;color:#9dabb2}
#bili-episode-sheet{position:fixed;inset:var(--sheet-top,25dvh) 0 0;width:100%;max-width:none;height:auto;max-height:none;margin:0;padding:0;box-sizing:border-box;border:0;border-radius:18px 18px 0 0;background:#151b1f;color:#edf4f5;font:14px/1.4 system-ui;overflow:hidden;overscroll-behavior:contain}
#bili-episode-sheet[open]{display:flex;flex-direction:column}
#bili-episode-sheet::backdrop{background:#0003}
.bili-episode-grip{display:grid;place-items:center;flex:none;height:30px;touch-action:none;cursor:grab;user-select:none}
.bili-episode-grip::before{content:'';width:38px;height:4px;border-radius:8px;background:#77878f}
.bili-episode-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 14px 10px}
.bili-episode-head h2{font-size:17px;line-height:1.35;margin:0;color:inherit}
.bili-episode-head small{color:#9dabb2}
.bili-episode-close{flex:none;width:42px;height:42px;background:#222d33;color:inherit;border:0;border-radius:50%;font-size:23px;cursor:pointer}
.bili-episode-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:8px;overflow:auto;overscroll-behavior:contain;padding:4px 14px max(16px,env(safe-area-inset-bottom));touch-action:pan-y}
.bili-episode-section{grid-column:1/-1;font-weight:650;padding:7px 0 2px}
.bili-episode-more{grid-column:1/-1;min-height:42px;text-align:center;color:#99d7e6}
.bili-episode-foot{flex:none;display:flex;flex-wrap:wrap;gap:0 16px;padding:8px 14px max(10px,env(safe-area-inset-bottom));border-top:1px solid #fff1}
.bili-episode-foot :is(a,button){display:inline-flex;align-items:center;min-height:36px;color:#99d7e6;text-decoration:none}
.bili-episode-foot button{padding:0;border:0;background:none;font:inherit;cursor:pointer}
`;
  document.documentElement.append(style);

  let route='',view=null,request=null,strip=null,container=null,scheduled=false;
  let apiTried=false,retry=null,attempts=0,nextProbe=0;
  let sheet=null,motion=null,drag=null;
  function getRoute(){
    const url=new URL(location.href);
    const video=url.pathname.match(/\/(?:video)\/(BV[0-9A-Za-z]+|av\d+)(?:\/|$)/)?.[1];
    const listed=url.pathname.startsWith('/list/')&&url.searchParams.get('bvid');
    const id=video||(/^BV[0-9A-Za-z]+$/.test(listed||'')?listed:'');
    const part=Number(url.searchParams.get('p'))||1;
    return id?{id,part,key:url.pathname+'|'+id+'|'+part}:null;
  }
  // Resolve locale/site once per synchronous render, not twice per episode.
  function episodePath(episode){
    const id=/^BV[0-9A-Za-z]+$/.test(episode.bvid||'')?episode.bvid:/^\d+$/.test(String(episode.aid||''))?'av'+episode.aid:'';
    if(!id)return '';
    return '/video/'+id+'/'+(episode.part>1?'?p='+episode.part:'');
  }
  function episodeUrl(episode){
    const path=episodePath(episode);
    return path?(globalThis.BiliVideoRoute?.canonicalURL(path).href||path):'';
  }
  function railCards(episodes){
    let prefix;
    return episodes.map(episode=>{
      if(episode.href)return card(episode);
      const path=episodePath(episode);
      if(!path)return card(episode);
      if(prefix===undefined){
        const url=episodeUrl(episode);
        prefix=url.endsWith(path)?url.slice(0,-path.length):null;
      }
      return card(episode,prefix===null?undefined:prefix+path);
    });
  }
  function groupsFor(data,current){
    const groups=[];
    const parts=(data.pages||[]).map(p=>({bvid:data.bvid,aid:data.aid,part:Number(p.page)||1,title:p.part||'第 '+p.page+' 集',selected:(Number(p.page)||1)===current.part}));
    if(parts.length>1)groups.push({title:'视频选集',episodes:parts});
    const season=data.ugc_season;
    const episodes=(season?.sections||[]).flatMap(section=>(section.episodes||[]).map(e=>({
      bvid:e.bvid||e.arc?.bvid,aid:e.aid||e.arc?.aid,part:Number(e.page?.page)||1,
      title:e.title||e.arc?.title||e.page?.part||'视频',section:season.sections.length>1?section.title:'',
      selected:(e.bvid||e.arc?.bvid)===data.bvid||Boolean(data.aid&&String(e.aid||e.arc?.aid)===String(data.aid))
    }))).filter(e=>episodePath(e));
    if(episodes.length>1)groups.push({kind:'collection',title:season.title||'视频合集',episodes});
    return groups;
  }
  function groupFromPod(pod,current){
    if(!pod?.matches('.video-pod'))return null;
    const episodes=[];
    for(const row of pod.querySelectorAll('.video-pod__item[data-key]')){
      const key=row.dataset.key;
      const bvid=/^BV[0-9A-Za-z]+$/.test(key)?key:'';
      const aid=/^(?:av)?\d+$/.test(key)?key.replace(/^av/,''):'';
      const heading=row.querySelector('.simple-base-item:not(.page-item) .title');
      const title=heading?.getAttribute('title')||heading?.textContent.trim();
      if((!bvid&&!aid)||!title)continue;
      episodes.push({bvid,aid,title,part:1,selected:current.id===(bvid||'av'+aid)});
    }
    if(episodes.length<2||!episodes.some(episode=>episode.selected))return null;
    return {title:pod.querySelector('.video-pod__header .title')?.textContent.trim()||'视频合集',episodes};
  }
  function el(tag,className,text){
    const node=document.createElement(tag);
    node.className=className;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function card(episode,url){
    const link=el('a','bili-episode-card');
    link.href=episode.href||(typeof url==='string'?url:episodeUrl(episode));
    link.append(el('span','',episode.title));
    if(episode.selected){
      link.setAttribute('aria-current','true');
      link.setAttribute('aria-label','正在播放：'+episode.title);
    }
    if(episode.selected||episode.activate)link.onclick=event=>{
      if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(!episode.selected)episode.activate();
    };
    return link;
  }
  function alignCurrent(list){
    const item=list.querySelector('[aria-current=true]');
    if(!item||!list.clientHeight)return;
    const box=list.getBoundingClientRect(),active=item.getBoundingClientRect();
    if(list.classList.contains('bili-episode-rail'))list.scrollLeft+=active.left-box.left-2;
    else if(active.bottom>box.bottom)list.scrollTop+=active.top-box.top-4;
  }
  function discardSheet(){
    motion?.cancel();
    motion=null;
    if(sheet){
      if(sheet.open)sheet.close();
      sheet.remove();
    }
    sheet=null;
    drag=null;
  }
  function animateSheet(from,to,duration,finish){
    motion?.cancel();
    if(reduced.matches){finish();return;}
    const node=sheet;
    const animation=node.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],{duration,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'});
    motion=animation;
    animation.onfinish=()=>{
      if(motion!==animation)return;
      animation.cancel();
      motion=null;
      finish();
    };
  }
  function closeSheet(offset=drag?.offset||0){
    if(!sheet)return;
    drag=null;
    animateSheet(offset,sheet.offsetHeight,200,discardSheet);
  }
  function openSheet(group,parent){
    discardSheet();
    sheet=el('dialog','');
    sheet.id='bili-episode-sheet';
    sheet.setAttribute('aria-labelledby','bili-episode-title');
    const playerBottom=document.querySelector('.video-container-v1 .player-wrap')?.getBoundingClientRect().bottom||0;
    sheet.style.setProperty('--sheet-top',Math.max(0,Math.min(innerHeight*.44,playerBottom))+'px');
    const grip=el('div','bili-episode-grip');
    grip.setAttribute('aria-hidden','true');
    const head=el('header','bili-episode-head'),caption=el('div','');
    const title=el('h2','',group.title);
    title.id='bili-episode-title';
    const count=el('small','',group.summary?.()||'共 '+group.episodes.length+' 集');
    caption.append(title,count);
    const close=el('button','bili-episode-close','×');
    close.type='button';
    close.setAttribute('aria-label','关闭选集');
    close.onclick=()=>closeSheet();
    head.append(caption,close);
    const grid=el('div','bili-episode-grid');
    let previousSection='',rendered=0;
    function appendEpisodes(){
      const fragment=document.createDocumentFragment();
      for(const episode of group.episodes.slice(rendered)){
        if(episode.section&&previousSection!==episode.section)fragment.append(el('div','bili-episode-section',episode.section));
        previousSection=episode.section;
        fragment.append(card(episode));
      }
      rendered=group.episodes.length;
      grid.append(fragment);
    }
    appendEpisodes();
    sheet.append(grip,head,grid);
    if(group.more){
      const more=el('button','bili-episode-open bili-episode-more','加载更多');
      more.type='button';
      if(group.hasMore())grid.append(more);
      more.onclick=async()=>{
        more.disabled=true;
        more.textContent='正在加载…';
        try{
          await group.more();
          if(!more.isConnected)return;
          more.remove();
          appendEpisodes();
          count.textContent=group.summary();
          if(group.hasMore())grid.append(more);
          more.textContent='加载更多';
        }catch(error){
          more.textContent='加载失败，点按重试';
        }finally{more.disabled=false;}
      };
    }
    const related=group.related?.()||[];
    if(group.back||parent||related.length){
      const foot=el('footer','bili-episode-foot');
      if(group.back){
        const back=el('a','','返回收藏夹');
        back.href=group.back;
        foot.append(back);
      }
      for(const entry of parent?[parent]:related){
        const button=el('button','',parent?'返回收藏队列':entry.title);
        button.type='button';
        button.onclick=()=>openSheet(entry,parent?undefined:group);
        foot.append(button);
      }
      sheet.append(foot);
    }
    sheet.addEventListener('cancel',event=>{event.preventDefault();closeSheet();});
    sheet.addEventListener('click',event=>{
      if(event.target!==sheet)return;
      const rect=sheet.getBoundingClientRect();
      if(event.clientY<rect.top)closeSheet();
    });
    grip.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      motion?.cancel();
      motion=null;
      drag={id:event.pointerId,start:event.clientY,offset:0};
      grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId)return;
      drag.offset=Math.max(0,event.clientY-drag.start);
      sheet.style.transform='translateY('+drag.offset+'px)';
    });
    function release(event){
      if(drag?.id!==event.pointerId)return;
      const offset=drag.offset;
      drag=null;
      if(event.type==='pointerup'&&offset>=60){closeSheet(offset);return;}
      sheet.style.transform='';
      if(offset)animateSheet(offset,0,175,()=>{});
    }
    grip.addEventListener('pointerup',release);
    grip.addEventListener('pointercancel',release);
    grip.addEventListener('lostpointercapture',release);
    document.body.append(sheet);
    sheet.showModal();
    alignCurrent(grid);
    animateSheet(sheet.offsetHeight,0,240,()=>{});
  }
  function createGroup(group,steps=[]){
    const block=el('div','bili-episode-group'),rail=steps.length?null:el('div','bili-episode-rail');
    if(rail){
      rail.setAttribute('aria-label',group.title+'选集');
      block.append(rail);
    }
    const open=el('button','bili-episode-open');
    open.type='button';
    open.setAttribute('aria-haspopup','dialog');
    const current=group.episodes.findIndex(episode=>episode.selected);
    const position=el('span','');
    open.append(el('span','',group.title),position);
    open.onclick=()=>openSheet(group);
    const actions=steps.length?el('div','bili-episode-actions'):open;
    if(steps.length)actions.append(steps[0],open,steps[1]);
    block.append(actions);
    function refresh(){
      if(rail){
        rail.replaceChildren(...railCards(group.episodes));
        requestAnimationFrame(()=>alignCurrent(rail));
      }
      position.textContent=(current>=0?(current+1)+'/':'')+(group.total?.()??group.episodes.length)+' · 全部 ›';
    }
    refresh();
    return {block,refresh};
  }
  globalThis.BiliMobileEpisodeDrawer=Object.freeze({createGroup,videoGroups});
  function adoptStrip(toolbar){
    strip.removeAttribute('data-early-episodes');
    toolbar.after(strip);
    container.dataset.mobileEpisodes='true';
    html.removeAttribute('data-bili-episodes-reserved');
  }
  function render(groups,early=false){
    const toolbar=container.querySelector('.video-toolbar-container');
    if(!toolbar||container.hasAttribute('data-bili-comments-preload'))return;
    strip=el('section','');
    strip.id='bili-mobile-episodes';
    strip.setAttribute('aria-label','视频分集');
    for(const group of groups)strip.append(createGroup(group).block);
    if(!early){adoptStrip(toolbar);return;}
    strip.setAttribute('data-early-episodes','');
    document.body.append(strip);
  }
  function readPageData(id){
    let data;
    const receive=event=>{try{data=JSON.parse(event.detail);}catch{}};
    document.addEventListener('bili-mobile-episode-data',receive,{once:true});
    document.dispatchEvent(new CustomEvent('bili-mobile-read-episodes',{detail:id}));
    document.removeEventListener('bili-mobile-episode-data',receive);
    return data;
  }
  function videoGroups(current=getRoute(),root=document.querySelector('.video-container-v1')){
    const local=current&&readPageData(current.id);
    const groups=local?groupsFor(local,current):[];
    if(current&&!groups.some(group=>group.kind==='collection')){
      const native=groupFromPod(root?.querySelector('.video-pod'),current);
      if(native)groups.push(native);
    }
    return groups;
  }
  function showGroups(groups){
    view=groups;
    if(retry!==null)clearTimeout(retry);
    retry=null;
    request?.abort();
    request=null;
    if(narrow.matches&&container?.querySelector('.video-toolbar-container'))render(view);
  }
  function retryPageData(){
    if(retry!==null||attempts>=8)return;
    attempts++;
    retry=setTimeout(()=>{retry=null;schedule();},300);
  }
  function sync(){
    const hydrating=globalThis.BiliVideoHydration?.pending();
    if(html.hasAttribute('data-bili-folder-playback')){
      if(strip?.hasAttribute('data-early-episodes')){strip.remove();strip=null;view=null;}
      return;
    }
    if(hydrating&&(!html.hasAttribute('data-bili-episodes-reserved')||!document.body||!CSS.supports('position-anchor:--bili-episode-toolbar')))return;
    const current=getRoute();
    const next=document.querySelector('.video-container-v1');
    const key=current?.key||'';
    if(route!==key||container!==next){
      request?.abort();
      request=null;
      if(retry!==null)clearTimeout(retry);
      retry=null;
      apiTried=false;
      attempts=0;
      nextProbe=0;
      view=null;
      strip?.remove();
      strip=null;
      if(route&&route!==key)html.removeAttribute('data-bili-episodes-reserved');
      if(container)delete container.dataset.mobileEpisodes;
      discardSheet();
      route=key;
      container=next;
    }
    if(!current||!narrow.matches||!container?.querySelector('.video-toolbar-container'))return;
    if(hydrating){
      if(strip?.isConnected)return;
      const local=readPageData(current.id);
      if(!local)return;
      const groups=groupsFor(local,current);
      // Keep long lists off the decoder's critical path.
      if(!groups.length||groups.some(g=>g.episodes.length>60))return;
      view=groups;
      render(groups,true);
      return;
    }
    if(view){
      if(!strip?.isConnected)render(view);
      else if(strip.hasAttribute('data-early-episodes'))adoptStrip(container.querySelector('.video-toolbar-container'));
      return;
    }
    if(performance.now()<nextProbe){retryPageData();return;}
    nextProbe=performance.now()+250;
    const local=readPageData(current.id);
    const groups=local?groupsFor(local,current):[];
    const pod=container.querySelector('.video-pod');
    if(!groups.some(group=>group.kind==='collection')){
      const native=groupFromPod(pod,current);
      if(native)groups.push(native);
    }
    if(groups.length){
      showGroups(groups);
      return;
    }
    if(!local||pod)retryPageData();
    if(local||apiTried)return;
    apiTried=true;
    const controller=new AbortController();
    request=controller;
    const query=current.id.startsWith('BV')?'bvid='+current.id:'aid='+current.id.slice(2);
    fetch('https://api.bilibili.com/x/web-interface/view?'+query,{credentials:'include',signal:controller.signal})
      .then(response=>response.json()).then(result=>{
        if(controller.signal.aborted||getRoute()?.key!==key)return;
        const groups=result.code===0&&result.data?groupsFor(result.data,current):[];
        if(groups.length)showGroups(groups);
      }).catch(()=>{}).finally(()=>{if(request===controller)request=null;});
  }
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;sync();});
  }
  const mountSelector='.video-container-v1,.video-toolbar-container,.video-pod,#multi_page';
  new MutationObserver(records=>{
    if(strip&&!strip.isConnected||globalThis.BiliVideoHydration?.mountChanged(records,mountSelector)||
       records.some(record=>record.target.closest?.('.video-pod,#multi_page')))schedule();
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  document.addEventListener('loadedmetadata',event=>{if(event.target.matches?.('.bpx-player-container video'))schedule();},true);
  document.addEventListener('bili-video-initial-state',schedule);
  document.addEventListener('bili-mobile-panel-settled',schedule);
  narrow.addEventListener('change',()=>{discardSheet();schedule();});
  window.addEventListener('popstate',schedule);
  document.addEventListener('fullscreenchange',discardSheet);
  schedule();
})();

;
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-web-nav'))return;
 const onDynamic=location.hostname==='t.bilibili.com';document.documentElement.classList.add('bili-mobile-web');if(onDynamic)document.documentElement.classList.add('bili-mobile-dynamic');
 const nav=document.createElement('nav');nav.id='bili-mobile-web-nav';nav.setAttribute('aria-label','底部导航');for(const [icon,label,href,current] of [['⌂','首页','https://www.bilibili.com/',location.hostname==='www.bilibili.com'&&/^\/(?:[a-z]{2}(?:-[a-z]+)?\/?)?$/i.test(location.pathname)],['◉','动态','https://t.bilibili.com/',onDynamic],['◷','历史','https://www.bilibili.com/history',/^\/(?:[a-z]{2}(?:-[a-z]+)?\/)?(?:account\/)?history(?:\/|$)/i.test(location.pathname)],['✉','消息','https://message.bilibili.com/',location.hostname==='message.bilibili.com']]){const a=document.createElement('a'),i=document.createElement('span');a.href=href;a.textContent=label;i.textContent=icon;a.prepend(i);if(current)a.setAttribute('aria-current','page');nav.append(a);}
 const html=document.documentElement,key='bili-mobile-nav-position';
 const normalizePosition=value=>value==='right'?'right':'bottom';
 let cached;
 try{cached=localStorage.getItem(key);}catch{}
 function applyPosition(value){
  const position=normalizePosition(value);
  if(html.dataset.biliNavPosition===position)return false;
  html.dataset.biliNavPosition=position;
  nav.setAttribute('aria-label',position==='right'?'右侧导航':'底部导航');
  if(cached!==position){
   cached=position;
   try{localStorage.setItem(key,position);}catch{}
  }
  return true;
 }
 applyPosition(cached);
 const storage=globalThis.chrome?.storage;
 let positionRevision=0,gestureScale=1;
 const navigation=globalThis.BiliMobileNavigation={
  get position(){return html.dataset.biliNavPosition;},
  setGestureScale(value){gestureScale=value;},
  setPosition(position){
   if(!applyPosition(position))return;
   positionRevision++;
   storage?.local.set({[key]:this.position}).catch(()=>{});
  }
 };
 storage?.onChanged.addListener((changes,area)=>{
  if(area!=='local'||!changes[key])return;
  const revision=++positionRevision;
  if(normalizePosition(changes[key].newValue)===navigation.position)return;
  // A delayed storage event can describe a swipe that has already been reversed.
  storage.local.get(key).then(values=>{
   if(revision===positionRevision)applyPosition(values[key]);
  }).catch(()=>{});
 });
 storage?.local.get(key).then(values=>{
  if(!positionRevision&&key in values)applyPosition(values[key]);
 }).catch(()=>{});

 let drag=null, suppressClick=false;
 const mine=event=>event.target.closest?.('a[data-mobile-me]');
 nav.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  suppressClick=false;
  const link=mine(event);
  if(!link)return;
  drag={
   id:event.pointerId,x:event.clientX,y:event.clientY,position:navigation.position,
   threshold:Math.max(12,18*gestureScale),slop:Math.max(6,8*gestureScale),moved:false
  };
  link.setPointerCapture(event.pointerId);
 });
 nav.addEventListener('pointermove',event=>{
  if(event.pointerId!==drag?.id||drag.moved)return;
  drag.moved=Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>=drag.slop;
 });
 nav.addEventListener('pointerup',event=>{
  if(event.pointerId!==drag?.id)return;
  const {x,y,threshold,slop,position,moved}=drag;
  drag=null;
  const dx=event.clientX-x,dy=event.clientY-y;
  suppressClick=moved||Math.hypot(dx,dy)>=slop;
  if(position!==navigation.position)return;
  const distance=position==='right'?-dx:-dy;
  const cross=position==='right'?dy:dx;
  if(distance>=threshold&&distance>Math.abs(cross)*1.1){
   navigation.setPosition(position==='right'?'bottom':'right');
  }
 });
 function cancelDrag(event){if(event.pointerId===drag?.id)drag=null;}
 nav.addEventListener('pointercancel',cancelDrag);
 nav.addEventListener('lostpointercapture',cancelDrag);
 nav.addEventListener('click',event=>{
  if(!suppressClick||!event.detail||!mine(event))return;
  suppressClick=false;
  event.preventDefault();
  event.stopImmediatePropagation();
 },true);
 for(const type of ['contextmenu','dragstart']){
  nav.addEventListener(type,event=>{if(mine(event))event.preventDefault();});
 }
 html.append(nav);
})();

;
// Personal center: read-only navigation and account lists, backed by the current session.
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-me'))return;
 const prefix='#bili-mobile-me',requestEvent='bili-mobile-account-request',resultEvent='bili-mobile-account-result';
 const host=document.createElement('div');host.id='bili-mobile-me';host.hidden=true;host.style.cssText='position:fixed;inset:0 0 var(--bili-nav-inset-bottom,60px);z-index:2147483644;--u:1';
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
 const folderWheelKey='bili-mobile-show-folder-wheel';
 let hiddenModules=new Set(),homePage=null;
 function setFolderWheel(show){
  host.toggleAttribute('data-bili-show-folder-wheel',show);
  const toggle=settingsDialog.querySelector('input[data-folder-wheel]');
  if(toggle)toggle.checked=show;
 }
 try{setFolderWheel(localStorage.getItem(folderWheelKey)==='true');}catch{}
 window.addEventListener('storage',event=>{
  if(event.key===folderWheelKey)setFolderWheel(event.newValue==='true');
 });
 function settingsPage(view){
  if(view==='home')return '我的设置';
  if(location.hostname==='www.bilibili.com'&&(view==='folders'||view==='folder'))return '收藏设置';
  return '';
 }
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
 function openSettings(view){
  const title=el('h2',settingsPage(view));
  title.id='mine-settings-title';
  settingsDialog.replaceChildren(title);
  if(view!=='home'){
   const row=el('label','显示收藏轮盘标志'),toggle=el('input');
   toggle.type='checkbox';
   toggle.dataset.folderWheel='';
   toggle.checked=host.hasAttribute('data-bili-show-folder-wheel');
   toggle.onchange=()=>{
    setFolderWheel(toggle.checked);
    try{localStorage.setItem(folderWheelKey,String(toggle.checked));}catch{}
   };
   row.append(toggle);
   settingsDialog.append(row);
  }else for(const [id,label] of moduleLabels){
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
 let recentSummary;
 function summaryKey(){
  const s=document.cookie;
  return ['DedeUserID','bili_jct'].map(k=>s.match(new RegExp('(?:^|;\\s*)'+k+'=([^;]+)'))?.[1]||'').join(':');
 }
 async function readSummary(includeFolders,force){
  const key=summaryKey(),at=performance.now();
  if(!key.split(':').every(Boolean)){recentSummary=null;return request('summary',{includeFolders});}
  let x=recentSummary;
  if(force||!x||x.key!==key||x.includeFolders!==includeFolders||at-x.at>12000){
   x=recentSummary={key,includeFolders,at,promise:request('summary',{includeFolders})};
  }
  try{
   const data=await x.promise;
   if(key!==summaryKey())throw new Error('登录账号已变化，请刷新');
   if(!data.loggedIn||data.statsError||String(data.account?.mid)!==key.split(':')[0]){
    if(recentSummary===x)recentSummary=null;
   }
   return data;
  }catch(error){if(recentSummary===x)recentSummary=null;throw error;}
 }
 async function home(token,force=false){
  heading.textContent='我的';
  content.replaceChildren(el('div','正在读取个人中心…','empty'));
  try{
   await modulesReady;
   if(token!==epoch)return;
   const data=await readSummary(!hiddenModules.has('favorites'),force);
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
  let advancing=false,leaving=false,pageLoad=null,video=null,videoListeners;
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
  async function advance(direction,target=index+direction,automatic=false){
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
      if(automatic&&globalThis.BiliSleepTimer?.stopsAutoplay())return;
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
   const container=document.querySelector('.video-container-v1');
   const toolbar=container?.querySelector('.video-toolbar-container');
   if(toolbar&&!bar.isConnected&&!globalThis.BiliVideoHydration?.pending()&&
      !container.hasAttribute('data-bili-comments-preload'))toolbar.after(bar);
   const current=container?.querySelector('.player-wrap .bpx-player-container video');
   if(current&&current!==video){
    videoListeners?.abort();
    videoListeners=new AbortController();
    video=current;
    let requestingPlay=false;
    const resume=()=>{
     if(current!==video||!current.isConnected||requestingPlay||globalThis.BiliSleepTimer?.holdAutoplay())return;
     if(!current.paused){playing({target:current});return;}
     if(!current.currentSrc&&!current.srcObject)return;
     requestingPlay=true;
     current.play().catch(error=>{
      if(error.name==='NotAllowedError'&&current===video&&current.paused)status.textContent='轻点播放后继续';
     }).finally(()=>{requestingPlay=false;});
    };
    for(const type of ['loadstart','loadedmetadata','canplay']){
     current.addEventListener(type,resume,{signal:videoListeners.signal});
    }
    resume();
   }
  }
  window.addEventListener('playing',playing,true);
  document.addEventListener('bili-mobile-panel-settled',attach);
  window.addEventListener('ended',event=>{
   if(event.target!==video||!video?.isConnected||!video.ended)return;
   if(globalThis.BiliSleepTimer?.stopsAutoplay()){
    globalThis.BiliSleepTimer.stopAtEnd(event);
    return;
   }
   event.stopImmediatePropagation();
   advance(1,index+1,true);
  },true);
  window.addEventListener('pageshow',event=>{
   if(event.persisted){leaving=false;updateButtons();}
  });
  const mountSelector='.video-container-v1,.player-wrap,.bpx-player-container,.video-toolbar-container,video';
  new MutationObserver(records=>{
   if(bar.isConnected&&video?.isConnected)return;
   if(globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))attach();
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  attach();
 }
 openFolderPlayer();
 async function listView(state,token){const titles={folders:'我的收藏',folder:'收藏夹',season:'订阅合集',subscriptions:'我的订阅',later:'稍后再看',history:'观看历史',following:'我的关注',fans:'我的粉丝'};heading.textContent=titles[state.view];content.replaceChildren();const countLabel=el('p','正在读取…','note'),list=el('div',undefined,state.view==='subscriptions'?'grid':'list'),more=button('加载更多',()=>load(),'more');more.hidden=true;content.append(countLabel,list,more);let page=1,cursor=null,loading=false,shown=0,hasMore=false,total=null;const seen=new Set(),items=[];
  const play=button("从头连播",()=>startQueue(0),"primary");
  if(state.view==="folder"){
   list.setAttribute('data-bili-favorite-folder-videos','');
   play.disabled=true;countLabel.after(play);
  }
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
 function route(force=false){const state=currentRoute(),nextKey=state?state.view+'/'+state.folderId:'';if(!force&&nextKey===routeKey)return;routeKey=nextKey;epoch++;homePage=null;const settingLabel=settingsPage(state?.view);settingsButton.hidden=!settingLabel;if(settingLabel)settingsButton.setAttribute('aria-label',settingLabel);if(settingsDialog.open)settingsDialog.close();host.hidden=!state;host.toggleAttribute('data-collection-page',['folders','folder','season','subscriptions'].includes(state?.view));document.documentElement.toggleAttribute('data-bili-mobile-me',!!state);const nav=document.getElementById('bili-mobile-web-nav'),mine=nav?.querySelector('[data-mobile-me]');if(!state){if(opened){mine?.removeAttribute('aria-current');if(previousCurrent?.isConnected&&!document.documentElement.hasAttribute('data-mobile-app-active'))previousCurrent.setAttribute('aria-current','page');}opened=false;return;}if(!opened){previousCurrent=nav?.querySelector('[aria-current]');previousCurrent?.removeAttribute('aria-current');}opened=true;for(const a of nav?.children||[])a.removeAttribute('aria-current');const selected=state.view==='history'?nav?.querySelector('[data-mobile-nav=history]'):mine;selected?.setAttribute('aria-current','page');geometry();screenView.scrollTop=0;if(state.view==='offline'){heading.textContent='离线缓存';content.replaceChildren(el('p','浏览器版目前没有接入离线缓存。收藏夹和稍后再看可保存视频入口，但不代表视频已下载。','note'),button('查看稍后再看',()=>go('later'),'primary'));return;}if(state.view==='home')home(epoch,force);else if(state.view==='folders'){heading.textContent='我的收藏';content.replaceChildren();showFolders(content,epoch);}else listView(state,epoch);}
 root.querySelector('.back').onclick=back;
 settingsButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#151b1f"/><circle cx="16" cy="12" r="2" fill="#151b1f"/><circle cx="10" cy="18" r="2" fill="#151b1f"/></svg>';
 settingsButton.onclick=async()=>{
  const view=currentRoute()?.view;
  if(view==='home')await modulesReady;
  if(view===currentRoute()?.view&&settingsPage(view)&&!settingsDialog.open)openSettings(view);
 };
 settingsDialog.addEventListener('click',event=>{if(event.target===settingsDialog){const box=settingsDialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)settingsDialog.close();}});
 function install(){const nav=document.getElementById('bili-mobile-web-nav');if(!nav)return;if(!nav.querySelector('[data-mobile-me]')){const a=link('','#bili-mobile-me');a.dataset.mobileMe='true';const icon=el('span');icon.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/></svg>';a.append(icon,document.createTextNode('我的'));a.onclick=e=>{e.preventDefault();go();};nav.append(a);}if(currentRoute()&&!opened)route(true);}
 const style=el('style');style.textContent='html[data-bili-mobile-me] body{overflow:hidden!important}html[data-bili-mobile-me] #bili-dual-native{display:none!important}';
 document.documentElement.append(style);
 new MutationObserver(records=>{
  if(records.some(record=>[...record.addedNodes].some(node=>node.id==='bili-mobile-web-nav')))install();
 }).observe(document.documentElement,{childList:true});
 window.addEventListener('hashchange',()=>route());window.addEventListener('popstate',()=>route());window.addEventListener('pageshow',e=>{if(e.persisted&&currentRoute())route(true);});window.addEventListener('resize',geometry);window.visualViewport?.addEventListener('resize',geometry);install();if(!opened)route(true);
})();






;
(() => {
  if (location.origin !== 'https://www.bilibili.com') return;
  const messageOrigin = 'https://message.bilibili.com';
  const conversationRoute = /^#\/whisper\/(?:mid|mygroups\/fans)\d+$/;

  globalThis.BiliMobileChatSession = function (root, listScreen) {
    const html = document.documentElement;
    const marker = crypto.randomUUID();
    const visited = new Map();
    let panel, frame, preview, name, fallback, selected;
    let frameListening = false, requestId = 0, fallbackTimer = 0;

    function fitViewport() {
      if (!selected) return;
      const viewport = window.visualViewport;
      panel.style.setProperty('--chat-top', (viewport?.offsetTop || 0) + 'px');
      panel.style.setProperty('--chat-height', (viewport?.height || innerHeight) + 'px');
    }

    function send(type) {
      frame?.contentWindow?.postMessage({channel:'bili-inline-chat',type,id:requestId,route:selected?.route,appLinks:!!globalThis.BiliVideoRoute?.appWindow()}, messageOrigin);
    }

    function warm() {
      if (frame || !html.classList.contains('bili-mobile-web')) return;
      const style = document.createElement('style');
      style.textContent = `
        .inline-chat{position:fixed;inset:var(--chat-top,0px) 0 auto;height:var(--chat-height,100dvh);background:var(--bili-chat-bg);isolation:isolate}
        .inline-chat:not([data-open]){visibility:hidden;pointer-events:none}
        .inline-chat iframe,.inline-chat-preview{position:absolute;inset:0;width:100%;height:100%;border:0}
        .inline-chat:not([data-ready]) iframe{visibility:hidden;pointer-events:none}
        .inline-chat-preview{display:flex;flex-direction:column;color:var(--bili-chat-text);background:var(--bili-chat-bg)}
        .inline-chat-header{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;min-height:var(--bili-chat-header-size);padding:0 6px;background:var(--bili-chat-bar);border-bottom:1px solid var(--bili-chat-edge)}
        .inline-chat-header button{min-height:42px;color:var(--bili-chat-accent);font:650 22px system-ui}
        .inline-chat-header strong{text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:650 16px system-ui}
        .inline-chat-history{display:flex;flex:1;flex-direction:column;justify-content:center;align-items:center;min-height:0}
        .inline-chat-wait{visibility:hidden;color:var(--muted);font-size:14px}
        .inline-chat[data-open]:not([data-ready]) .inline-chat-wait{animation:inline-chat-wait 0s 300ms forwards}
        @keyframes inline-chat-wait{to{visibility:visible}}
        .inline-chat-old{color:var(--bili-chat-accent);padding:10px}
        .inline-chat-footer{display:grid;grid-template-columns:64px minmax(0,1fr) 42px;gap:4px;align-items:end;min-height:var(--bili-chat-footer-size);padding:6px 8px max(6px,env(safe-area-inset-bottom));background:var(--bili-chat-bar);border-top:1px solid var(--bili-chat-edge)}
        .inline-chat-field{grid-column:2;height:40px;border-radius:15px;background:var(--bili-chat-field)}
      `;
      panel = document.createElement('section');
      panel.className = 'inline-chat';
      panel.inert = true;
      frame = document.createElement('iframe');
      frame.title = 'B站私信';
      frame.tabIndex = -1;
      frame.src = messageOrigin + '/?native=1&bili_inline_chat=1#/whisper';
      frame.addEventListener('load', () => send('init'));
      preview = document.createElement('div');
      preview.className = 'inline-chat-preview';
      const heading = document.createElement('header');
      heading.className = 'inline-chat-header';
      const back = document.createElement('button');
      back.type = 'button';
      back.textContent = '‹';
      back.setAttribute('aria-label','返回私信列表');
      back.onclick = backToList;
      name = document.createElement('strong');
      heading.append(back, name);
      const history = document.createElement('div');
      history.className = 'inline-chat-history';
      const wait = document.createElement('span');
      wait.className = 'inline-chat-wait';
      wait.setAttribute('role','status');
      wait.textContent = '正在加载消息…';
      fallback = document.createElement('a');
      fallback.className = 'inline-chat-old';
      fallback.textContent = '打开 B 站私信页';
      fallback.hidden = true;
      fallback.onclick = event => {
        if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        location.replace(fallback.href);
      };
      history.append(wait, fallback);
      const footer = document.createElement('div');
      footer.className = 'inline-chat-footer';
      footer.setAttribute('aria-hidden','true');
      const field = document.createElement('div');
      field.className = 'inline-chat-field';
      footer.append(field);
      preview.append(heading, history, footer);
      panel.append(style, frame, preview);
      root.append(panel);
    }

    function show(entry) {
      warm();
      if (!frame || selected === entry) return;
      selected = entry;
      requestId++;
      name.textContent = entry.name;
      fallback.href = entry.url;
      fallback.hidden = true;
      preview.hidden = false;
      panel.removeAttribute('data-ready');
      panel.setAttribute('data-open','');
      panel.inert = false;
      frame.tabIndex = -1;
      listScreen.hidden = true;
      html.setAttribute('data-bili-inline-chat','');
      fitViewport();
      clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(() => { if (selected === entry) fallback.hidden = false; }, 6500);
      if (frameListening) send('open');
    }

    function hide() {
      if (!selected) return;
      selected = null;
      requestId++;
      clearTimeout(fallbackTimer);
      if (frameListening) send('reset');
      panel.removeAttribute('data-open');
      panel.removeAttribute('data-ready');
      panel.inert = true;
      frame.tabIndex = -1;
      listScreen.hidden = false;
      html.removeAttribute('data-bili-inline-chat');
    }

    function backToList() {
      if (history.state?.biliInlineChat === marker && selected) history.back();
    }

    function sync() {
      const state = history.state;
      const entry = state?.biliInlineChat === marker && visited.get(state.chatRoute);
      if (entry) show(entry);
      else hide();
    }

    function cool() {
      hide();
      panel?.remove();
      panel = frame = null;
      frameListening = false;
    }

    window.addEventListener('message', event => {
      if (!frame || event.source !== frame.contentWindow || event.origin !== messageOrigin) return;
      const {channel,type,id,route} = event.data || {};
      if (channel !== 'bili-inline-chat') return;
      if (type === 'listening') {
        frameListening = true;
        if (selected) send('open');
      } else if (type === 'ready' && selected && id === requestId && route === selected.route) {
        clearTimeout(fallbackTimer);
        panel.setAttribute('data-ready','');
        preview.hidden = true;
        frame.tabIndex = 0;
      } else if (type === 'open-in-app' && selected && id === requestId && route === selected.route &&
          panel.hasAttribute('data-ready') && !panel.inert && !document.hidden &&
          globalThis.BiliVideoRoute?.appWindow()) {
        const url = globalThis.BiliVideoRoute.appURL(event.data.href);
        if (url) location.assign(url.href);
      } else if (type === 'back' && id === requestId) backToList();
    });
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.visualViewport?.addEventListener('resize', fitViewport);
    window.visualViewport?.addEventListener('scroll', fitViewport);
    window.addEventListener('resize', fitViewport);

    return {
      warm,
      cool,
      open(event, item) {
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !html.classList.contains('bili-mobile-web')) return;
        const url = new URL(event.currentTarget.href, location.href);
        if (url.origin !== messageOrigin || !conversationRoute.test(url.hash)) return;
        event.preventDefault();
        const entry = {route:url.hash,url:url.href,name:item.author};
        visited.set(entry.route, entry);
        history.pushState({biliMobileApp:true,biliInlineChat:marker,chatRoute:entry.route}, '', location.href);
        show(entry);
      },
      reset() {
        cool();
        visited.clear();
      }
    };
  };
})();

;
(() => {
  if (window.top !== window ||
      !['www.bilibili.com', 't.bilibili.com', 'space.bilibili.com'].includes(location.hostname) ||
      Math.min(screen.width, screen.height) > 699 ||
      !(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0)) return;

  const nativeSelector = '.video-toolbar-left :is(.video-share,.video-share-wrap)';
  const shareSelector = nativeSelector + ',[data-bili-share-url]';
  const positiveId = /^[1-9]\d{0,19}$/;
  const videoShare = /^https:\/\/www\.bilibili\.com\/video\/(?:BV[A-Za-z0-9]{10}|av[1-9]\d{0,19})\/(?:\?p=[1-9]\d{0,4})?$/i;
  const requests = new Map();
  let contactsCache, contactsFlight;
  let gesture, pendingClick, sendFlight, overlay, wheel, hub, ring, items, notice, noticeTimer;

  function accountId() {
    return document.cookie.match(/(?:^|;\s*)DedeUserID=([1-9]\d{0,19})(?:;|$)/)?.[1] || '';
  }

  function pageKey() {
    const video = globalThis.BiliVideoRoute?.pathKey(location.pathname);
    if (!video) return location.pathname + location.search + location.hash;
    return video + ':' + (new URLSearchParams(location.search).get('p') || '1') + location.hash;
  }

  function shareLink(source) {
    if (!source) return '';
    let url;
    try { url = new URL(source.dataset.biliShareUrl || location.href); } catch { return ''; }
    const video = url.hostname === 'www.bilibili.com' && globalThis.BiliVideoRoute?.pathKey(url.pathname);
    if (video) {
      const result = new URL('/' + video + '/', 'https://www.bilibili.com');
      const part = url.searchParams.get('p');
      if (/^[1-9]\d{0,4}$/.test(part || '') && part !== '1') result.searchParams.set('p', part);
      return result.href;
    }
    const dynamic = url.hostname === 't.bilibili.com' && /^\/([1-9]\d{0,19})\/?$/.exec(url.pathname);
    if (dynamic) return 'https://t.bilibili.com/' + dynamic[1];
    const opus = url.hostname === 'www.bilibili.com' && /^\/opus\/([1-9]\d{0,19})\/?$/.exec(url.pathname);
    return opus ? 'https://www.bilibili.com/opus/' + opus[1] : '';
  }

  function showOverlay() {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'bili-share-wheel';
      const root = overlay.attachShadow({mode: 'closed'});
      root.innerHTML = `<style>
        :host{position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;
          font:14px/1.35 system-ui;color:#e4edf0}
        [hidden]{display:none!important}
        .wheel{position:absolute;inset:0;pointer-events:none}
        .wheel[data-pinned]{pointer-events:auto}
        .ring,.hub,.entry{position:absolute;left:var(--x);top:var(--y);transform:translate(-50%,-50%)}
        .ring{width:calc(2 * var(--radius));height:calc(2 * var(--radius));border:1px solid #67949d88;border-radius:50%}
        .hub,.entry,.notice{box-sizing:border-box;color:inherit;background:#16252bf7;border:1px solid #597784;
          box-shadow:0 5px 18px #0006}
        .hub,.entry{cursor:pointer;font:inherit;text-align:center}
        .hub{width:82px;height:82px;border-radius:50%;padding:7px;font-size:12px;white-space:pre-line}
        .entry{width:80px;height:55px;border-radius:14px;padding:5px;display:grid;place-content:center;gap:1px}
        .entry strong{display:block;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
        .entry[aria-current=true],.entry:focus-visible{background:#99d7e6;color:#102432;border-color:#d2f5fa;outline:0}
        .entry small{font-size:10px;opacity:.78}
        .notice{position:absolute;left:50%;bottom:calc(var(--bili-nav-inset-bottom,60px) + 16px);
          transform:translateX(-50%);max-width:85vw;padding:8px 14px;border-radius:10px}
      </style>
      <div class="wheel" role="menu" aria-label="转发给常用联系人" hidden>
        <div class="ring" aria-hidden="true"></div><button class="hub" type="button" aria-label="取消转发"></button><div class="items"></div>
      </div>
      <div class="notice" role="status" aria-live="polite" hidden></div>`;
      wheel = root.querySelector('.wheel');
      ring = root.querySelector('.ring');
      hub = root.querySelector('.hub');
      items = root.querySelector('.items');
      notice = root.querySelector('.notice');
      wheel.addEventListener('click', event => {
        if (!event.isTrusted || !gesture?.pinned) return;
        const current = gesture;
        if (event.detail > 0 && pendingClick?.source === current.source && performance.now() < pendingClick.until) return;
        const recipient = current.targets.find(target => target.node.contains(event.target))?.contact;
        close();
        if (recipient) void send(current, recipient);
      });
    }
    const parent = document.fullscreenElement || document.documentElement;
    if (overlay.parentNode !== parent) parent.append(overlay);
  }

  function toast(message) {
    showOverlay();
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 2400);
  }

  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
      input.readOnly = true;
      document.body.append(input);
      let copied = false;
      try {
        input.select();
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        input.remove();
      }
      if (!copied) { toast('链接复制失败'); return; }
    }
    toast('已复制链接');
  }

  document.addEventListener('bili-mobile-account-result', event => {
    if (!requests.size) return;
    let result;
    try { result = JSON.parse(event.detail); } catch { return; }
    const complete = requests.get(result?.id);
    if (complete) complete(result);
  });

  function recentMessageSessions() {
    return new Promise((resolve, reject) => {
      const id = 'share-' + crypto.randomUUID();
      const timeout = setTimeout(() => {
        requests.delete(id);
        reject(new Error('联系人读取超时'));
      }, 11000);
      requests.set(id, result => {
        clearTimeout(timeout);
        requests.delete(id);
        if (result.ok) resolve(result.data);
        else reject(new Error(result.message || '暂时无法读取联系人'));
      });
      document.dispatchEvent(new CustomEvent('bili-mobile-account-request', {
        detail: JSON.stringify({id, action: 'messages', type: 'whisper'})
      }));
    });
  }

  function contacts(mid) {
    if (contactsCache?.mid === mid && performance.now() < contactsCache.until) return Promise.resolve(contactsCache.contacts);
    if (contactsFlight?.mid === mid) return contactsFlight.job;
    const key = 'bili-share-usage:' + mid;
    const job = Promise.all([recentMessageSessions(), chrome.storage.local.get(key).catch(() => ({}))])
      .then(([data, stored]) => {
        if (data?.mid !== mid || accountId() !== mid) throw new Error('账号已切换，请重新打开轮盘');
        const history = stored[key] || {};
        const records = new Map();
        for (const item of data.items || []) {
          if (typeof item?.key !== 'string' || !item.key.startsWith('1-')) continue;
          const id = item.key.slice(2);
          if (!positiveId.test(id) || id === mid || !item.author) continue;
          records.set(id, {id, name: String(item.author).slice(0, 40), time: item.time || 0});
        }
        for (const [id, item] of Object.entries(history)) {
          if (positiveId.test(id) && id !== mid && item?.name && !records.has(id)) {
            records.set(id, {id, name: String(item.name).slice(0, 40), time: item.last || 0});
          }
        }
        const choices = [...records.values()].sort((a, b) =>
          (history[b.id]?.count || 0) - (history[a.id]?.count || 0) || b.time - a.time).slice(0, 4);
        contactsCache = {mid, until: performance.now() + 120000, contacts: choices};
        return choices;
      }).finally(() => { if (contactsFlight?.job === job) contactsFlight = null; });
    contactsFlight = {mid, job};
    return job;
  }

  async function remember(mid, recipient) {
    const key = 'bili-share-usage:' + mid;
    const old = (await chrome.storage.local.get(key))[key] || {};
    old[recipient.id] = {
      name: recipient.name, count: (old[recipient.id]?.count || 0) + 1, last: Math.floor(Date.now() / 1000)
    };
    const recent = Object.entries(old).sort(([, a], [, b]) => b.last - a.last).slice(0, 24);
    await chrome.storage.local.set({[key]: Object.fromEntries(recent)});
    contactsCache = null;
  }

  async function postShare(current, recipient) {
    const {mid, url} = current;
    const ready = await chrome.runtime.sendMessage({type: 'bili-share-prepare', mid, recipient: recipient.id, url});
    if (!ready?.ok) throw new Error(ready?.message || '暂时无法准备转发，请重试');
    if (!valid(current) || mid !== accountId()) throw new Error('页面或账号已切换');
    const csrf = document.cookie.match(/(?:^|;\s*)bili_jct=([0-9a-f]{32})(?:;|$)/i)?.[1];
    if (!csrf) throw new Error('请先登录 B站');
    const body = new URLSearchParams({...ready.fields, csrf, csrf_token: csrf});
    const unknown = '发送结果暂时无法确认，请到私信里查看';
    let response, sent;
    try {
      // Use the Bilibili document's normal request origin. The endpoint rejects extension-origin writes.
      response = await fetch(ready.endpoint, {
        method: 'POST', body, credentials: 'include', redirect: 'error', signal: AbortSignal.timeout(9000)
      });
      if ([401, 403, 412, 429].includes(response.status)) {
        return {ok: false, message: 'B 站拒绝了这次转发（HTTP ' + response.status + '）'};
      }
      sent = await response.json();
    } catch { throw new Error(unknown); }
    if (response.ok && sent?.code === 0) return {ok: true};
    if (sent?.code === -101 || sent?.code === -6) throw new Error('登录状态已失效，请重新登录 B站');
    if (sent?.code === -111) throw new Error('登录状态已更新，请重新打开轮盘');
    if (Number.isInteger(sent?.code) && sent.code !== 0) {
      const message = typeof sent.message === 'string' && sent.message !== '0' && sent.message.trim();
      throw new Error(message ? message.slice(0, 90) : 'B 站未接受这条私信（' + sent.code + '）');
    }
    throw new Error(unknown);
  }

  async function send(current, recipient) {
    const {mid} = current;
    if (!valid(current) || !mid || mid !== accountId()) { toast('页面或账号已切换'); return; }
    if (sendFlight) { toast('上一条转发正在发送'); return; }
    const flight = postShare(current, recipient);
    sendFlight = flight;
    toast('正在转发给 ' + recipient.name);
    try {
      const reply = await flight;
      if (!reply?.ok) throw new Error(reply?.message || '暂时无法确认是否发送成功');
      toast('已转发给 ' + recipient.name);
      void remember(mid, recipient).catch(() => {});
    } catch (error) {
      toast(error.message || '暂时无法确认是否发送成功');
    } finally {
      if (sendFlight === flight) sendFlight = null;
    }
  }

  function valid(current) {
    return current.page === pageKey() &&
      (!current.source.isConnected || shareLink(current.source) === current.url);
  }

  function place(node, x, y) {
    node.style.setProperty('--x', x + 'px');
    node.style.setProperty('--y', y + 'px');
  }

  function paintWheel(current, choices, message) {
    current.targets = [];
    current.selected = null;
    items.replaceChildren();
    hub.textContent = message || (current.pinned ? '点击联系人\n取消' : '拖到联系人\n松手发送');
    ring.hidden = !choices.length;
    place(ring, current.cx, current.cy);
    place(hub, current.cx, current.cy);
    ring.style.setProperty('--radius', current.radius + 'px');
    choices.forEach((contact, index) => {
      const angle = -Math.PI/2 + index * 2*Math.PI/choices.length;
      const x = current.cx + Math.cos(angle) * current.radius;
      const y = current.cy + Math.sin(angle) * current.radius;
      const node = document.createElement('button');
      node.className = 'entry';
      node.type = 'button';
      node.setAttribute('role', 'menuitem');
      node.setAttribute('aria-label', '转发给 ' + contact.name);
      const name = document.createElement('strong');
      name.textContent = contact.name;
      const label = document.createElement('small');
      label.textContent = '私信';
      node.append(name, label);
      place(node, x, y);
      items.append(node);
      current.targets.push({node, contact, x, y});
    });
    mark(current, current.lastX, current.lastY);
  }

  function mark(current, x, y) {
    const hit = Math.hypot(x-current.x, y-current.y) < 24 ? null :
      current.targets.find(target => Math.abs(x-target.x) <= 40 && Math.abs(y-target.y) <= 28);
    if (hit === current.selected) return;
    current.selected?.node.removeAttribute('aria-current');
    current.selected = hit;
    if (hit) hit.node.setAttribute('aria-current', 'true');
  }

  function close() {
    if (!gesture) return;
    clearTimeout(gesture.timer);
    gesture.input?.abort();
    gesture = null;
    if (wheel) {
      wheel.hidden = true;
      wheel.removeAttribute('data-pinned');
      items.replaceChildren();
    }
  }

  async function open(current) {
    if (gesture !== current || !valid(current)) return;
    showOverlay();
    current.active = true;
    current.radius = Math.min(100, Math.floor((innerWidth-104)/2), Math.floor((innerHeight-76)/2));
    const margin = current.radius + 46;
    current.cx = Math.max(margin, Math.min(innerWidth-margin, current.x));
    const top = current.radius + 34;
    current.cy = Math.max(top, Math.min(innerHeight-top, current.y));
    wheel.hidden = false;
    const isVideo = videoShare.test(current.url);
    paintWheel(current, [], isVideo ? '网页暂不支持\n发送视频卡片' :
      (current.mid ? '正在读取联系人' : '请先登录 B站'));
    current.input = new AbortController();
    document.addEventListener('touchmove', event => {
      if (event.touches.length === 1 && event.cancelable) event.preventDefault();
    }, {capture: true, passive: false, signal: current.input.signal});
    try { current.source.setPointerCapture(current.pointer); } catch {}
    if (isVideo || !current.mid) return;
    try {
      const choices = await contacts(current.mid);
      if (gesture !== current) return;
      if (valid(current)) paintWheel(current, choices, choices.length ? '' : '暂无私信联系人');
      else close();
    } catch (error) {
      if (gesture !== current) return;
      if (valid(current)) paintWheel(current, [], error.message);
      else close();
    }
  }

  function sourceFrom(event) {
    return event.composedPath().find(node => node?.matches?.(shareSelector));
  }

  function stop(event) {
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  }

  document.addEventListener('pointerdown', event => {
    if (!event.isTrusted || event.button !== 0 || event.isPrimary === false) return;
    if (gesture?.pinned && event.composedPath().includes(overlay)) {
      pendingClick = null;
      return;
    }
    close();
    pendingClick = null;
    const source = sourceFrom(event);
    const url = shareLink(source);
    if (!url) return;
    const x = event.clientX, y = event.clientY;
    const current = {source, url, x, y, lastX: x, lastY: y, pointer: event.pointerId,
      page: pageKey(), mid: accountId(), targets: []};
    gesture = current;
    current.timer = setTimeout(() => void open(current), 350);
  }, true);

  document.addEventListener('pointermove', event => {
    const current = gesture;
    if (!current || current.pinned || event.pointerId !== current.pointer) return;
    const x = event.clientX, y = event.clientY;
    current.lastX = x;
    current.lastY = y;
    if (!current.active) {
      if (Math.hypot(x-current.x, y-current.y) > 10) {
        pendingClick = {source: current.source, until: performance.now()+500};
        close();
      }
      return;
    }
    stop(event);
    mark(current, x, y);
  }, true);

  document.addEventListener('pointerup', event => {
    const current = gesture;
    if (!event.isTrusted || !current || current.pinned || event.pointerId !== current.pointer) return;
    if (!current.active) { close(); return; }
    stop(event);
    pendingClick = {source: current.source, until: performance.now()+500};
    current.input?.abort();
    mark(current, event.clientX, event.clientY);
    const recipient = current.selected?.contact;
    if (recipient) {
      close();
      void send(current, recipient);
    } else if (Math.hypot(event.clientX-current.x, event.clientY-current.y) >= 24) close();
    else {
      current.pinned = true;
      wheel.setAttribute('data-pinned', '');
      if (current.targets.length) hub.textContent = '点击联系人\n取消';
    }
  }, true);

  document.addEventListener('click', event => {
    const source = sourceFrom(event);
    const url = shareLink(source);
    if (!url || event.button !== 0) return;
    stop(event);
    if (!event.isTrusted || gesture?.source === source ||
        (pendingClick?.source === source && performance.now() < pendingClick.until)) return;
    void copyLink(url);
  }, true);

  document.addEventListener('contextmenu', event => { if (sourceFrom(event)) stop(event); }, true);
  for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'mousedown', 'mouseup']) {
    window.addEventListener(type, event => {
      if (event.composedPath().some(node => node?.matches?.(nativeSelector))) event.stopImmediatePropagation();
    }, true);
  }
  document.addEventListener('pointercancel', event => {
    if (gesture && !gesture.pinned && event.pointerId === gesture.pointer) close();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && gesture) { stop(event); close(); }
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    const source = sourceFrom(event);
    const url = shareLink(source);
    if (!event.isTrusted || !url) return;
    stop(event);
    close();
    const box = source.getBoundingClientRect();
    const x = box.left+box.width/2, y = box.top+box.height/2;
    const current = gesture = {source, url, x, y, lastX: x, lastY: y, mid: accountId(),
      page: pageKey(), pinned: true, targets: []};
    void open(current).then(() => { if (gesture === current) current.targets[0]?.node.focus(); });
    wheel.setAttribute('data-pinned', '');
  }, true);
  for (const event of ['popstate', 'hashchange', 'pagehide', 'resize', 'blur']) window.addEventListener(event, close);
  document.addEventListener('fullscreenchange', close);
  const style = document.createElement('style');
  style.textContent = nativeSelector + '{touch-action:pan-y!important;-webkit-touch-callout:none;user-select:none}' +
    'html.bili-mobile-web .video-share-popover{display:none!important}';
  document.documentElement.append(style);
})();

;
// Mobile web client: the feed is rendered directly, independently of Bilibili's desktop DOM.
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-app'))return;
 const html=document.documentElement,basePage=html.dataset.mobileAppPage;
 const icons={search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',refresh:'<path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',home:'<path d="m3 10 9-8 9 8v11H7V10h10v11"/>',dynamic:'<circle cx="12" cy="12" r="9"/><path d="M12 3v5m9 4h-5m-4 9v-5m-9-4h5"/>',history:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',message:'<path d="M3 4h18v14H7l-4 4zM7 8h10M7 12h7"/>'};
 const svg=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
 function state(){const hash=location.hash.replace(/^#\//,'#');if(hash==='#bili-mobile-me/history')return {view:'history'};if(hash==='#bili-mobile-me'||hash.startsWith('#bili-mobile-me/'))return null;if(hash.startsWith('#bili-mobile-')){const [path,query]=hash.slice(13).split('?');if(['home','popular','dynamic','search','settings','messages','history'].includes(path))return {view:path,...Object.fromEntries(new URLSearchParams(query))};return null;}if(basePage==='history')return {view:'history'};if(basePage==='search')return {view:'search',q:new URLSearchParams(location.search).get('keyword')||''};return basePage&&{view:basePage};}
 function go(view,params={}){
  const query=new URLSearchParams(params),hash='#bili-mobile-'+view+(query.size?'?'+query:'');
  if(basePage!=='home'&&(view==='home'||view==='popular')){
   location.assign('https://www.bilibili.com/'+hash);
   return;
  }
  if(location.hash===hash)return;
  history.pushState({biliMobileApp:true},'',location.pathname+location.search+hash);
  dispatchEvent(new PopStateEvent('popstate'));
 }
 let host,lastWidth;
 function geometry(){
  const width=innerWidth,screenWidth=window.screen?.width||width;
  const u=String(Math.max(.5,Math.min(4,width/screenWidth)));
  if(lastWidth!==u){
   html.style.setProperty('--bili-nav-unit',u);
   globalThis.BiliMobileNavigation?.setGestureScale(Number(u));
   lastWidth=u;
  }
  if(host&&host.style.getPropertyValue('--u')!==u)host.style.setProperty('--u',u);
 }
 function installNav(){
  const nav=document.getElementById('bili-mobile-web-nav');
  if(!nav)return;
  for(const [i,name] of ['home','dynamic','history','message'].entries()){
   const a=nav.children[i];
   if(!a||a.dataset.mobileNav)continue;
   a.dataset.mobileNav=name;
   const icon=a.querySelector('span');
   if(icon)icon.innerHTML=svg(name);
   a.href=(name==='home'&&basePage!=='home'?'https://www.bilibili.com/':'')+'#bili-mobile-'+name;
   a.onclick=e=>{e.preventDefault();go(name==='message'?'messages':name);};
  }
  geometry();
 }
 const navObserver=new MutationObserver(()=>{
  if(!document.getElementById('bili-mobile-web-nav'))return;
  navObserver.disconnect();
  installNav();
 });
 if(document.getElementById('bili-mobile-web-nav'))installNav();
 else navObserver.observe(html,{childList:true});
 addEventListener('resize',geometry);
 window.visualViewport?.addEventListener('resize',geometry);
 document.addEventListener('play',event=>{
  if((host&&!host.hidden||html.hasAttribute('data-bili-mobile-me'))&&event.target instanceof HTMLMediaElement)event.target.pause();
 },true);

 function pauseForAccount(){
  if(/^#\/?bili-mobile-me(?:\/|$)/.test(location.hash))
   document.querySelectorAll('video').forEach(video=>{if(!video.paused)video.pause();});
 }
 function mountWhenOpened(){
  if(!state()){pauseForAccount();return;}
  removeEventListener('popstate',mountWhenOpened);
  removeEventListener('hashchange',mountWhenOpened);
  removeEventListener('pageshow',mountWhenOpened);
  mount();
 }
 addEventListener('popstate',mountWhenOpened);
 addEventListener('hashchange',mountWhenOpened);
 addEventListener('pageshow',mountWhenOpened);
 mountWhenOpened();

 function mount(){
 host=document.createElement('div');host.id='bili-mobile-app';host.hidden=true;
 host.style.cssText='position:fixed;inset:0 0 var(--bili-nav-inset-bottom,60px);z-index:2147483643;--u:1';
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{display:block;--bg:#151b1f;--surface:#20292f;--muted:#95a5ae;--text:#e4edf0;--accent:#99d7e6;background:var(--bg);color:var(--text);font:calc(14px * var(--u))/1.5 system-ui;color-scheme:dark}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}button,input,select{font:inherit}a{color:inherit;text-decoration:none}button{cursor:pointer;border:0;color:inherit;background:transparent;touch-action:manipulation}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
 .screen{height:100%;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}.header{position:sticky;top:0;z-index:3;background:var(--bg);padding:calc(12px * var(--u)) calc(16px * var(--u)) 0}.top{display:flex;align-items:center;gap:calc(10px * var(--u));min-height:calc(42px * var(--u))}.search{display:flex;align-items:center;gap:calc(8px * var(--u));flex:1;min-width:0;border-radius:calc(24px * var(--u));background:var(--surface);padding:0 calc(13px * var(--u));height:calc(42px * var(--u))}.search input{width:100%;min-width:0;background:transparent;color:inherit;border:0;outline:none;touch-action:pan-y;font-size:max(16px,calc(14px * var(--u)))}.search input::placeholder{color:var(--muted)}svg{width:calc(22px * var(--u));height:calc(22px * var(--u));flex:none}.icon{display:grid;place-items:center;flex:none;width:calc(38px * var(--u));height:calc(42px * var(--u));border-radius:50%;color:var(--accent)}.tabs{display:flex;align-items:center;justify-content:center;gap:calc(22px * var(--u));min-height:calc(51px * var(--u));overflow:auto}.tab{padding:calc(13px * var(--u)) calc(7px * var(--u)) calc(11px * var(--u));white-space:nowrap;border-bottom:3px solid transparent;color:var(--muted);font-size:calc(15px * var(--u))}.tab[aria-selected=true]{border-color:var(--accent);color:var(--accent);font-weight:650}.content{padding:calc(6px * var(--u)) calc(14px * var(--u)) calc(20px * var(--u));max-width:1400px;margin:auto}.view{min-height:calc(240px * var(--u))}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(20px * var(--u)) calc(12px * var(--u))}.card{display:block;min-width:0}.cover{position:relative;aspect-ratio:16/10;border-radius:calc(12px * var(--u));overflow:hidden;background:var(--surface)}img{display:block;width:100%;height:100%;object-fit:cover}.metrics{position:absolute;inset:auto 0 0;padding:calc(16px * var(--u)) calc(7px * var(--u)) calc(5px * var(--u));display:flex;justify-content:space-between;gap:4px;color:#fff;background:linear-gradient(transparent,#000b);font-size:calc(10px * var(--u));text-shadow:0 1px 2px #000}.title{font-size:calc(13px * var(--u));font-weight:500;line-height:1.5;margin:calc(8px * var(--u)) 0 calc(4px * var(--u));display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.author{font-size:calc(11px * var(--u));color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.more{display:block;min-height:calc(44px * var(--u));min-width:calc(150px * var(--u));padding:calc(10px * var(--u)) calc(24px * var(--u));margin:calc(24px * var(--u)) auto 0;border-radius:calc(22px * var(--u));background:var(--surface);color:var(--accent)}button:disabled{opacity:.6}.empty{padding:calc(40px * var(--u)) calc(10px * var(--u));text-align:center;color:var(--muted)}.empty h2{font-size:calc(18px * var(--u));color:var(--text);margin:0 0 10px}.empty p{overflow-wrap:anywhere}.primary{display:inline-flex;align-items:center;justify-content:center;background:#334b56;color:var(--accent);border-radius:24px;min-height:calc(42px * var(--u));padding:calc(8px * var(--u)) calc(22px * var(--u));margin:8px}.skeleton{pointer-events:none}.skeleton .cover{background:linear-gradient(110deg,#20292f 30%,#2b373e 45%,#20292f 60%);background-size:250% 100%;animation:shimmer 1.7s linear infinite}.skeleton .line{height:calc(10px * var(--u));background:var(--surface);border-radius:8px;margin-top:calc(10px * var(--u));width:90%}.skeleton .line:last-child{width:55%}.status{color:var(--muted);text-align:center;font-size:calc(12px * var(--u));padding:calc(12px * var(--u))}.dynamic-list{max-width:780px;margin:auto}.dynamic{background:var(--surface);border-radius:calc(16px * var(--u));padding:calc(14px * var(--u));margin-bottom:calc(12px * var(--u))}.byline{display:flex;align-items:center;gap:calc(10px * var(--u));margin-bottom:calc(12px * var(--u))}.avatar{width:calc(38px * var(--u));height:calc(38px * var(--u));border-radius:50%;background:#33424a;flex:none}.byline strong{font-size:calc(14px * var(--u));font-weight:550}.time{font-size:calc(11px * var(--u));color:var(--muted)}.text{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin:calc(10px * var(--u)) 0;line-height:1.65}.pictures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:10px 0}.pictures a{aspect-ratio:1;border-radius:6px;overflow:hidden}.pictures.single{grid-template-columns:minmax(0,1fr);max-width:70%}.pictures.single a{aspect-ratio:4/3}.dynamic .card{border-radius:var(--bili-embedded-video-radius,12px);overflow:hidden;background:var(--bili-embedded-video-card,#151b1f80)}.dynamic .card .cover{aspect-ratio:var(--bili-embedded-video-ratio,16/9);border-radius:var(--bili-embedded-video-radius,12px);background:var(--bili-embedded-video-poster,var(--surface))}.dynamic .card .cover img{object-fit:contain}.dynamic .card .title,.dynamic .card .author{padding:0 10px}.dynamic .card .author{padding-bottom:10px}.original{padding:10px;border-radius:10px;background:#151b1f80;margin-top:10px}.detail{display:block;color:var(--accent);font-size:calc(12px * var(--u));padding-top:calc(12px * var(--u))}.search-heading{color:var(--muted);font-size:calc(12px * var(--u));margin:0 0 14px}.back{display:none}.settings{background:var(--surface);padding:16px;border-radius:16px}.settings h2{margin:0 0 12px;font-size:18px}.settings label{display:flex;justify-content:space-between;align-items:center;min-height:48px}.settings select{max-width:60%;padding:8px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid #ffffff20} @keyframes shimmer{to{background-position:-250% 0}}@media(prefers-reduced-motion:reduce){.skeleton .cover{animation:none}}@media(min-width:650px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:1000px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}:host([data-density=list]) .grid:not(.skeleton){grid-template-columns:1fr;max-width:780px;margin:auto}:host([data-density=list]) .grid:not(.skeleton) .card{display:grid;grid-template-columns:40% 1fr;column-gap:12px}:host([data-density=list]) .grid:not(.skeleton) .cover{grid-column:1;grid-row:1 / span 3}:host([data-density=list]) .grid:not(.skeleton) .bili-ja-zh-original,:host([data-density=list]) .grid:not(.skeleton) .author{grid-column:2}:host([data-density=list]) .grid:not(.skeleton) .title{margin-top:2px}

 /* Both tracks exist while the request is still pending, including short/missing titles. */
 :host(:is([data-feed-view=home],[data-feed-view=popular])){
   --feed-zh:var(--home-zh,calc(13px * var(--u)));
   --feed-tr:max(var(--home-ja,calc(10px * var(--u))),var(--home-en,calc(10px * var(--u))));
   --feed-title-h:calc(2.6 * var(--feed-zh) + 8px * var(--u));
   --feed-tr-h:calc(2.5 * var(--feed-tr) + 3px * var(--u));
   --feed-author-h:0px;
 }
 :host([data-home-author]:is([data-feed-view=home],[data-feed-view=popular])){--feed-author-h:calc(16.5px * var(--u))}
 :host([data-hide-page-translations]:is([data-feed-view=home],[data-feed-view=popular])){--feed-tr-h:0px}
 [data-bili-home-card] .home-card-link{display:block;min-width:0}
 :host(:is([data-feed-view=home],[data-feed-view=popular])) :is(.home-card-link,.skeleton>div){
   display:grid;grid-template-columns:minmax(0,1fr);
   grid-template-rows:auto var(--feed-title-h) var(--feed-tr-h) var(--feed-author-h);
 }
 :host(:is([data-feed-view=home],[data-feed-view=popular])) .home-card-link>.title{
   grid-row:2;min-block-size:0;block-size:calc(2.6 * var(--feed-zh));margin:calc(5px * var(--u)) 0 calc(3px * var(--u));font-size:var(--feed-zh)!important;line-height:1.3
 }
 :host(:is([data-feed-view=home],[data-feed-view=popular])) .home-card-link>.bili-ja-zh-original{
   grid-row:3;min-width:0;overflow:hidden;min-height:0;margin:0 0 calc(3px * var(--u))!important;
   padding:0!important;border:0!important;white-space:normal!important;align-content:start;
 }
 :host(:is([data-feed-view=home],[data-feed-view=popular])) .home-card-link>.bili-ja-zh-original>div{line-height:1.25!important;margin:0!important}
 .home-card-link>.bili-ja-zh-original>[lang=ja]{font-size:var(--home-ja,calc(10px * var(--u)))!important}
 .home-card-link>.bili-ja-zh-original>[lang=en]{font-size:var(--home-en,calc(10px * var(--u)))!important}
 :host([data-home-title=stacked]) .home-card-link>.bili-ja-zh-original{display:block!important}
 :host([data-home-title=stacked]) .home-card-link>.bili-ja-zh-original>div>span{display:block!important;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
 :host([data-home-title=stacked]) .home-card-link>.bili-ja-zh-original :is(small,[lang=zh-CN]){display:none!important}
 :host(:is([data-feed-view=home],[data-feed-view=popular])) .home-card-link>.author{grid-row:4}
 :host(:is([data-feed-view=home],[data-feed-view=popular])) .skeleton .line{margin-top:0;align-self:center;overflow:hidden}
 :host([data-hide-page-translations]) .skeleton .line:last-child{visibility:hidden}
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid.skeleton{grid-template-columns:1fr;max-width:780px;margin:auto}
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid :is([data-bili-home-card],.skeleton>div){
   display:grid;grid-template-columns:40% minmax(0,1fr);column-gap:12px;grid-template-rows:var(--feed-title-h) var(--feed-tr-h) var(--feed-author-h);
 }
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid .home-card-link{display:contents}
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid .home-card-link>:is(.title,.bili-ja-zh-original,.author){grid-column:2;grid-row:auto}
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid .home-card-link>.author{grid-row:3}
 :host([data-density=list]:is([data-feed-view=home],[data-feed-view=popular])) .grid .cover{grid-column:1;grid-row:1/span 3;width:100%;max-height:100%;align-self:start}
 .dynamic [data-bili-dynamic]+.bili-ja-zh-original{display:flex!important;gap:0 6px;white-space:normal!important}
 .dynamic [data-bili-dynamic]+.bili-ja-zh-original>div{flex:1;min-width:0;margin:0!important}
 .dynamic [data-bili-dynamic]+.bili-ja-zh-original>div+div{border-inline-start:1px solid #ffffff20;padding-inline-start:6px}
 .dynamic [data-bili-dynamic]+.bili-ja-zh-original>div>span{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:var(--bili-dynamic-text-lines,1);overflow-wrap:anywhere}
 .dynamic [data-bili-dynamic]+.bili-ja-zh-original small{display:none!important}
 [data-bili-home-card] .home-card-link:focus-visible>.cover{outline:2px solid var(--accent);outline-offset:2px}
 :host(:not([data-home-author])) [data-bili-home-card] .author{display:none}
 :host([data-density=list]) [data-bili-home-card]{--home-cover-right:60%}
 :host([data-density=list]) [data-bili-home-card] .home-card-link{display:contents}
 :host([data-home-title=compact]) [data-bili-home-card] .title{margin:calc(5px * var(--u)) 0 calc(3px * var(--u));min-block-size:2lh;line-height:1.3}
 .dynamic-skeleton{display:flex;flex-direction:column;gap:calc(12px * var(--u));pointer-events:none}
 .dynamic-skeleton .placeholder-card{background:var(--surface);border-radius:calc(16px * var(--u));padding:calc(12px * var(--u))}
 .dynamic-skeleton .placeholder-head{display:flex;align-items:center;gap:calc(10px * var(--u));margin-bottom:calc(12px * var(--u))}
 .dynamic-skeleton .placeholder-avatar{width:calc(38px * var(--u));height:calc(38px * var(--u));border-radius:50%;flex:none;background:#314048}
 .dynamic-skeleton .placeholder-meta{flex:1;min-width:0}.dynamic-skeleton .line{height:calc(9px * var(--u));border-radius:8px;background:#314048;margin:0 0 calc(7px * var(--u));width:38%}.dynamic-skeleton .line:last-child{width:23%;margin-bottom:0}
 .dynamic-skeleton .cover{width:100%;aspect-ratio:16/9;border-radius:calc(10px * var(--u));background:linear-gradient(110deg,#29363c 30%,#34454d 45%,#29363c 60%);background-size:250% 100%;animation:shimmer 1.7s linear infinite}
 .dynamic-skeleton .placeholder-title{margin-top:calc(10px * var(--u))}.dynamic-skeleton .placeholder-title .line{width:75%}.dynamic-skeleton .placeholder-title .line:last-child{width:48%}
 @media(prefers-reduced-motion:reduce){.dynamic-skeleton .cover{animation:none}}
 .dynamic[data-dynamic-detail]{cursor:pointer}
 .dynamic[data-dynamic-detail]>.byline{width:fit-content;max-width:100%}
 .dynamic .card{--bili-card-title-inset:10px}
 .dynamic .card>.title[data-bili-video]{-webkit-line-clamp:var(--bili-dynamic-original-lines,1)}
 .dynamic .card>.author{display:none}
 .screen{display:flex;flex-direction:column;overflow:hidden}
 .header{flex:none}
 @media(pointer:coarse){
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .header{
    padding:env(safe-area-inset-top,0px) calc(12px * var(--u)) 0;
  }
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .top{gap:0;min-height:calc(44px * var(--u))}
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .search{
    margin:0;height:calc(34px * var(--u));padding:0 0 0 calc(10px * var(--u));gap:calc(4px * var(--u))
  }
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .search-icon{display:grid}
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .icon{
    width:calc(44px * var(--u));height:calc(44px * var(--u));padding:0
  }
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .top svg{
    width:calc(19px * var(--u));height:calc(19px * var(--u))
  }
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .translate-button{
    border:calc(6px * var(--u)) solid transparent;background-clip:padding-box!important
  }
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .tabs{min-height:calc(36px * var(--u))}
  :host(:is([data-feed-view=home],[data-feed-view=popular],[data-feed-view=dynamic])) .tab{
    padding:0 calc(8px * var(--u));min-height:calc(36px * var(--u));min-width:calc(48px * var(--u));
    font-size:calc(14px * var(--u));border-bottom-width:calc(3px * var(--u))
  }
 }
 .tabs{position:relative}
 .tabs[data-moving-indicator] .tab[aria-selected=true]{border-color:transparent}
 .tabs>.tab-indicator{position:absolute;inset: auto auto 0 0;height:3px;border-radius:4px 4px 0 0;background:var(--accent);pointer-events:none}
 .content{position:relative;flex:1;min-height:0;max-width:none;width:100%;overflow:auto}
 .content:has(>.pager-track:not([hidden])){padding:0;overflow:hidden}
 .pager-track{position:absolute;inset:0;touch-action:pan-y}
 .page-lane{position:absolute;inset:0;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;scrollbar-width:thin;overflow-anchor:none}
 .page-lane[data-dynamic-feed]{overflow-anchor:auto}
 .page-lane[inert]:not([data-swipe-preview]){visibility:hidden}
 .page-lane[inert] .cover{animation:none}
 .page-lane>.view{max-width:1400px;margin-inline:auto;padding:calc(6px * var(--u)) calc(14px * var(--u)) calc(20px * var(--u))}
 :host([data-feed-view=messages]) .tabs{display:grid;grid-template-columns:repeat(var(--message-tab-count,5),minmax(0,1fr));gap:0;max-width:480px;margin-inline:auto}
 :host([data-hide-page-translations]) :is([data-bili-video],[data-bili-dynamic])+.bili-ja-zh-original{display:none!important}
 .session-list{max-width:780px;margin-inline:auto}
 .session-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:calc(12px * var(--u));padding:calc(12px * var(--u)) 0;border-bottom:1px solid #ffffff12}
 .session-row .avatar{width:calc(42px * var(--u));height:calc(42px * var(--u))}
 .session-body,.session-meta{display:grid;gap:calc(4px * var(--u));min-width:0}
 .session-name,.session-preview{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .session-name{font-weight:550}.session-preview{font-size:calc(13px * var(--u));color:var(--muted)}
 .session-meta{justify-items:end}.session-meta time{font-size:calc(11px * var(--u));color:var(--muted);white-space:nowrap}
 .session-unread{min-width:calc(18px * var(--u));padding:0 4px;border-radius:10px;background:#334b56;color:var(--accent);text-align:center;font-size:calc(11px * var(--u))}

 .dynamic-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:8px}
 .dynamic-actions button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 3px;color:var(--muted);font-size:13px;border-radius:8px}
 .dynamic-actions button[aria-pressed=true],.dynamic-actions button[aria-expanded=true]{color:var(--accent)}
 .dynamic-actions svg{width:17px;height:17px}
 .dynamic:has(.card .bili-ja-zh-original) .dynamic-actions{margin-top:4px}
 .dynamic-action-status{margin:2px 0;color:var(--muted);font-size:12px}
 .dynamic:has(>.dynamic-comments:not([hidden])){padding-bottom:calc(10px * var(--u))}
 .dynamic-comments{min-width:0;margin-top:4px;padding:7px 0 0;border-top:1px solid #ffffff16}
 .dynamic-comments bili-comments{display:block;min-width:0;max-width:100%;--bili-comments-avatar-size:scale(.72);--bili-comments-font-size-content:14px}
 .dynamic-comments .status{display:block;width:100%;margin:0}

 .message-row{display:grid;grid-template-columns:calc(36px * var(--u)) minmax(0,1fr) auto;column-gap:calc(10px * var(--u));padding:calc(12px * var(--u)) 0;border-bottom:1px solid #ffffff12}
 .message-row.system{grid-template-columns:minmax(0,1fr)}
 .message-row .avatar{width:calc(36px * var(--u));height:calc(36px * var(--u))}
 .message-skeleton .message-content i{height:10px;max-width:82%;border-radius:8px;background:var(--surface)}
 .message-skeleton .message-content i:nth-child(2){max-width:58%}
 .message-content{min-width:0;display:grid;align-content:start;gap:calc(4px * var(--u))}
 .message-author{font-size:calc(14px * var(--u));font-weight:650;overflow-wrap:anywhere}
 .message-body,.message-quote{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;white-space:pre-line}
 .message-body{-webkit-line-clamp:3;line-height:1.45}
 .message-quote{-webkit-line-clamp:2;color:var(--muted);font-size:calc(12px * var(--u));margin:0;padding-inline-start:7px;border-inline-start:2px solid #ffffff24}
 .message-preview{display:grid;place-items:center;min-width:0;width:calc(48px * var(--u));height:calc(48px * var(--u));margin-top:1px;overflow:hidden;background:var(--surface);border-radius:8px;color:var(--accent)}
 .message-preview img{width:100%;height:100%;object-fit:cover}
 .message-meta{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;min-height:calc(26px * var(--u));margin-top:2px}
 .message-meta time{margin-inline-end:auto;color:var(--muted);font-size:calc(11px * var(--u))}
 .message-meta button{display:flex;align-items:center;gap:4px;min-height:36px;padding:0 7px;border-radius:8px;color:var(--muted);font-size:calc(12px * var(--u))}
 .message-meta svg{width:16px;height:16px}
 .message-meta button:is([aria-pressed=true],[aria-expanded=true]){color:var(--accent);background:#99d7e614}
 .message-composer,.message-feedback{grid-column:2/-1;margin:4px 0 0}
 .message-composer{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:end}
 .message-composer textarea{width:100%;min-width:0;resize:vertical;max-height:35vh;padding:8px;background:var(--surface);border:1px solid #ffffff26;border-radius:8px;color:var(--text);font:16px/1.4 system-ui}
 .message-composer button{min-height:40px;padding:0 10px;background:#334b56;border-radius:8px;color:var(--accent)}
 .message-feedback{font-size:calc(12px * var(--u));color:var(--accent)}
 .settings .color-settings{margin-block:10px}
 .settings .bili-text-colors>div{display:grid;grid-template-columns:minmax(2.2em,1fr) 36px minmax(80px,1fr) auto;align-items:center;gap:6px;margin:6px 0}
 .settings .bili-text-colors input[type=color]{width:36px;height:30px;padding:2px;background:var(--bg);border:1px solid #ffffff26;border-radius:6px}
 .settings .bili-text-colors input[type=text]{min-width:0;width:100%;padding:4px;background:var(--bg);color:var(--text);border:1px solid #ffffff26;border-radius:6px;font-size:16px}
 .settings .bili-text-colors button{min-height:36px;color:var(--accent)}
 .settings input[type=number]{width:75px}
 .page-settings{width:min(calc(100% - 24px),480px);max-height:min(78dvh,680px);padding:0;margin:auto;color:var(--text);background:var(--surface);border:1px solid #ffffff20;border-radius:16px}
 .page-settings::backdrop{background:#0008}
 .tab-settings-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:6px;border-top:1px solid #ffffff12}
 .tab-settings-row label{justify-content:flex-start;gap:8px}
 .tab-settings-row button{min-width:42px;min-height:42px;border-radius:8px;background:var(--bg);color:var(--accent);font-size:18px}
 .settings .primary{margin:12px 0 0}
 </style><div class="screen"><header class="header"><div class="top"><form class="search" role="search"><span class="search-icon"></span><input type="search" inputmode="search" enterkeyhint="search" name="keyword" placeholder="搜索视频" aria-label="搜索视频" autocomplete="off" maxlength="100"><button type="submit" class="icon" aria-label="开始搜索">→</button></form><button class="icon refresh" aria-label="刷新当前列表"></button><button class="icon translate-button" aria-label="日中英对照" aria-pressed="true">文</button><button class="icon settings-button" aria-label="界面设置"></button></div><nav class="tabs" aria-label="内容分类"></nav></header><main class="content"></main></div>`;
 html.append(host);
 const screenView=root.querySelector('.screen'),content=root.querySelector('.content'),tabs=root.querySelector('.tabs'),input=root.querySelector('input');
 const privateChat=globalThis.BiliMobileChatSession?.(root,screenView);
 root.querySelector('.search-icon').innerHTML=svg('search');root.querySelector('.refresh').innerHTML=svg('refresh');root.querySelector('.settings-button').innerHTML=svg('settings');
 const homeSettingsKey='bili-mobile-home-card-settings-v1';
 const pageSettingsKey='bili-mobile-page-settings:';
 const settingScopes={home:'首页',dynamic:'动态',history:'历史',search:'搜索',messages:'消息'};
 const pageSettings={};
 function scopedView(s){return s?.view==='popular'||s?.view==='settings'?'home':s?.view;}
 function pageOption(scope,key,fallback){return pageSettings[scope]?.[key]??fallback;}
 function storePageOption(scope,key,value){
  pageSettings[scope]={...pageSettings[scope],[key]:value};
  const storageKey=pageSettingsKey+scope;
  try{localStorage.setItem(storageKey,JSON.stringify(pageSettings[scope]));}catch{}
  globalThis.chrome?.storage?.local.set({[storageKey]:pageSettings[scope]}).catch(()=>{});
 }
 for(const scope of Object.keys(settingScopes)){
  try{pageSettings[scope]=JSON.parse(localStorage.getItem(pageSettingsKey+scope)||'{}')||{};}catch{}
 }
 const positions=[['cover-left','封面左上'],['cover-right','封面右上'],['hidden','隐藏']];
 let homeSettings={},homeFonts={};
 try{homeSettings=JSON.parse(localStorage.getItem(homeSettingsKey)||'{}')||{};homeFonts=JSON.parse(localStorage.getItem('bili-translation-language-fonts')||'{}')||{};}catch{}
 function applyHomeSettings(scope){
  const settings=scope==='home'?homeSettings:{};
  host.dataset.homeTitle=settings.title==='stacked'?'stacked':'compact';
  host.toggleAttribute('data-home-author',settings.author===true);
  const value=settings.favorite;
  host.dataset.favoritePosition=positions.some(([key])=>key===value)?value:'cover-left';
 }
 function saveHomeSetting(key,value){
  homeSettings={...homeSettings,[key]:value};
  try{localStorage.setItem(homeSettingsKey,JSON.stringify(homeSettings));}catch{}
  applyHomeSettings('home');
  host.dispatchEvent(new Event('bili-home-card-actions-change'));
  document.dispatchEvent(new Event('bili-web-translation-refresh'));
 }
 function syncHomeFontSizes(){
  for(const lang of ['zh','ja','en']){
   const n=Number(homeFonts['home:'+lang]);
   if(n>=9&&n<=48)host.style.setProperty('--home-'+lang,n+'px');
   else host.style.removeProperty('--home-'+lang);
  }
 }
 syncHomeFontSizes();
 applyHomeSettings('home');
 document.addEventListener('bili-page-fonts-state',event=>{
  try{homeFonts={...homeFonts,...JSON.parse(event.detail)};}catch{return;}
  syncHomeFontSizes();
  for(const input of root.querySelectorAll('[data-home-font]'))if(root.activeElement!==input)input.value=homeFonts[input.dataset.homeFont]??'';
 });
 function homeOptions(box){
  function choose(labelText,options,value,change){
   const row=el('label',labelText),select=el('select');
   select.setAttribute('aria-label',labelText);
   for(const [key,text] of options)select.append(new Option(text,key));
   select.value=value;select.onchange=()=>change(select.value);row.append(select);box.append(row);
  }
  box.append(el('h2','首页卡片'));
  const layouts=globalThis.BiliMobileLayouts;
  if(layouts){
   choose('界面布局',[['2','布局 2'],['1','布局 1']],layouts.layout,value=>layouts.setLayout(value));
   const label=el('label','收藏轮盘显示「拉黑 UP 主」'),toggle=el('input');
   toggle.type='checkbox';toggle.checked=layouts.blockNotch;toggle.onchange=()=>layouts.setBlockNotch(toggle.checked);
   label.append(toggle);box.append(label);
  }
  choose('标题样式',[['compact','四行 · 日英并排'],['stacked','纵向译文']],host.dataset.homeTitle,value=>saveHomeSetting('title',value));
  const author=el('label','显示 UP 主'),toggle=el('input');toggle.type='checkbox';toggle.checked=homeSettings.author===true;toggle.onchange=()=>saveHomeSetting('author',toggle.checked);author.append(toggle);box.append(author);
  for(const [lang,labelText,size] of [['zh','中文标题字号',13],['ja','日语字号',10],['en','英语字号',10]]){
   const row=el('label',labelText),input=el('input'),key='home:'+lang;
   input.type='number';input.min='9';input.max='48';input.placeholder=String(size);input.dataset.homeFont=key;input.value=homeFonts[key]??'';
   input.onchange=()=>{
    const value=input.value===''?null:input.valueAsNumber;
    if(value!==null&&(!Number.isFinite(value)||value<9||value>48)){input.value=homeFonts[key]??'';return;}
    const detail=JSON.stringify({[key]:value});
    homeFonts[key]=value;
    document.dispatchEvent(new CustomEvent('bili-page-fonts-state',{detail}));
    document.dispatchEvent(new CustomEvent('bili-page-fonts-save',{detail}));
   };
   row.append(input);box.append(row);
  }
  choose('收藏按钮位置',positions,host.dataset.favoritePosition,value=>saveHomeSetting('favorite',value));
 }
 function readTranslation(){let display={};try{display=JSON.parse(localStorage.getItem('bili-title-display')||'{}');}catch{}return {enabled:localStorage.getItem('bili-ja-zh-enabled')!=='false',videoTitle:display.videoTitle!==false,full:display.full===true,labels:display.labels===true,lines:display.lines===3&&display.explicitLines!==true?2:Number(display.lines)||2};}
 let translation=readTranslation();const translationButton=root.querySelector('.translate-button');
 function syncTranslation(){translationButton.setAttribute('aria-pressed',String(translation.enabled));translationButton.style.background=translation.enabled?'#334b56':'transparent';translationButton.title=translation.enabled?'日中英对照已开启':'日中英对照已关闭';}
 function changeTranslation(value){translation={...translation,...value};try{localStorage.setItem('bili-ja-zh-enabled',String(translation.enabled));localStorage.setItem('bili-title-display',JSON.stringify({full:translation.full,labels:translation.labels,lines:translation.lines,videoTitle:translation.videoTitle,explicitLines:true}));}catch{}document.dispatchEvent(new CustomEvent('bili-web-translation-change',{detail:JSON.stringify(translation)}));syncTranslation();}
 translationButton.onclick=()=>changeTranslation({enabled:!translation.enabled});document.addEventListener('bili-web-translation-state',e=>{try{translation=JSON.parse(e.detail);syncTranslation();}catch{}});syncTranslation();
 let sequence=0,currentKey='',active=null;const pending=new Map(),views=new Map(),tracks=new Map();
 document.addEventListener('bili-mobile-account-result',event=>{let reply;try{reply=JSON.parse(event.detail);}catch{return;}const p=pending.get(reply.id);if(!p)return;pending.delete(reply.id);clearTimeout(p.timer);if(reply.ok)p.resolve(reply.data);else p.reject(Object.assign(new Error(reply.message),{code:reply.code}));});
 function request(action,data){return new Promise((resolve,reject)=>{const id='web-client-'+Date.now()+'-'+(++sequence),timer=setTimeout(()=>{pending.delete(id);reject(new Error('请求超时，请重试'));},22000);pending.set(id,{resolve,reject,timer});document.dispatchEvent(new CustomEvent('bili-mobile-account-request',{detail:JSON.stringify({id,action,...data})}));});}
 function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
 function button(text,click,cls){const b=el('button',text,cls);b.type='button';b.onclick=click;return b;}
 function safeLink(value){try{const u=globalThis.BiliVideoRoute?.canonicalURL(value)||new URL(value,'https://www.bilibili.com');return u.protocol==='https:'&&/(^|\.)bilibili\.com$/.test(u.hostname)?u.href:'';}catch{return '';}}
 function link(text,url,cls){const a=el('a',text,cls),safe=safeLink(url);if(safe)a.href=safe;return a;}
 function image(url,cls,avatar=false,fullCover=false){const img=el('img',undefined,cls);img.alt='';img.loading='lazy';img.decoding='async';try{const u=new URL(url);if(u.protocol!=='https:'||!/(^|\.)(hdslb|bilibili)\.com$/.test(u.hostname))return el('span',undefined,cls);img.src=u.href+(u.pathname.includes('@')?'':avatar?'@100w_100h_1c.webp':fullCover?'@480w.webp':'@480w_300h_1c.webp');}catch{return el('span',undefined,cls);}img.onerror=()=>img.replaceWith(el('span',undefined,cls));return img;}
 function number(n){if(n===null||n===undefined)return '';return n>=1e8?(n/1e8).toFixed(1)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':String(n);}
 function duration(item){if(item.durationLabel)return item.durationLabel;if(item.duration===null)return '';const n=Math.floor(item.duration||0);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
 function card(item,home=false,fullCover=false){
  const a=item.unavailable?el('div',undefined,home?'home-card-link':'card'):link('',item.url,home?'home-card-link':'card'),cover=el('div',undefined,'cover'),metrics=el('div',undefined,'metrics');
  if(item.mid)a.dataset.biliUploader=item.mid;
  cover.append(image(item.cover,undefined,false,fullCover));
  metrics.append(el('span',item.views!==null&&item.views!==undefined?'▷ '+number(item.views):''),el('span',duration(item)));
  cover.append(metrics);
  const title=el('h2',item.title,'title');
  title.dataset.biliVideo=(item.url||'').match(/\/(BV[0-9A-Za-z]+)/)?.[1]||'';
  title.dataset.biliBaseFull=item.title;
  a.append(cover,title,el('div',item.author||'视频','author'));
  if(!home)return a;
  const card=el('article',undefined,'card');
  card.setAttribute('data-bili-home-card','');
  if(item.mid)card.dataset.biliUploader=item.mid;
  title.dataset.biliFeedTitle=item.title;
  card.append(a);
  return card;
 }
 function dynamicCard(item){
  const article=el('article',undefined,'dynamic');
  const destination=safeLink(item.url);
  const by=link('',item.mid?'https://space.bilibili.com/'+item.mid+'/':destination,'byline');
  const name=el('div');
  name.append(el('strong',item.author),el('div',item.time,'time'));
  by.append(image(item.face,'avatar',true),name);
  article.append(by);
  if(destination){
   article.dataset.dynamicDetail='';
   article.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||
       event.composedPath().some(node=>node.matches?.('a[href],button,input,select,textarea,summary,[role=button],[contenteditable=true],.dynamic-comments'))||
       article.getRootNode().getSelection?.()?.isCollapsed===false)return;
    location.assign(destination);
   });
  }
  if(item.text){
   const text=link(item.text,destination,'text');
   text.dataset.biliDynamic=item.key;
   text.dataset.biliBaseFull=item.text;
   article.append(text);
  }
  if(item.video)article.append(card(item.video,false,true));
  if(item.pictures?.length){
   const pics=el('div',undefined,'pictures'+(item.pictures.length===1?' single':''));
   for(const url of item.pictures){
    const a=link('',destination);
    a.append(image(url));
    pics.append(a);
   }
   article.append(pics);
  }
  if(item.extraTitle)article.append(link(item.extraTitle,destination,'text'));
  if(item.original){
   const original=el('div',undefined,'original'),text=el('div',item.original.text,'text');
   text.dataset.biliDynamic=item.original.key||'';
   text.dataset.biliBaseFull=item.original.text;
   original.append(el('div','@'+item.original.author),text);
   if(item.original.video)original.append(card(item.original.video,false,true));
   article.append(original);
  }
  addDynamicActions(article,item);
  return article;
 }
 const likedDynamics=new Map(),pendingDynamicLikes=new Set();
 const dynamicActionIcons={
  share:'<path d="M13 5l7 6-7 6v-4c-4 0-7 2-9 5 0-6 3-9 9-9z"/>',
  comment:'<path d="M20 11a7.5 7.5 0 0 1-8 7c-1 0-2-.2-3-.5L5 19l1-4a6.5 6.5 0 0 1-2-4 8 7 0 1 1 16 0z"/>',
  like:'<path d="M8 11l4-7c2 0 2 2 1 6h5a2 2 0 0 1 2 2l-2 6a2 2 0 0 1-2 1H8zm-4 0h4v8H4z"/>'
 };
 function actionButton(label,kind,onClick,scope='dynamic'){
  const b=button('',onClick);
  b.dataset[scope+'Action']=kind;
  b.setAttribute('aria-label',label);
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+dynamicActionIcons[kind]+'</svg>';
  b.append(el('span',label));
  return b;
 }
 function addDynamicActions(article,item){
  const data=item.interaction||{},actions=el('div',undefined,'dynamic-actions');
  const feedback=el('p','','dynamic-action-status');
  feedback.setAttribute('role','status');
  feedback.hidden=true;
  function report(message){feedback.textContent=message;feedback.hidden=!message;}
  const share=actionButton('分享动态','share',async()=>{
   report('');
   try{
    if(navigator.share){await navigator.share({url:item.url});return;}
    await navigator.clipboard.writeText(item.url);
    report('已复制动态链接');
   }catch(error){if(error.name!=='AbortError')report('分享失败，请重试');}
  });
  share.dataset.biliShareUrl=item.url;
  share.lastElementChild.textContent=data.shares?number(data.shares):'分享';

  const panel=el('section',undefined,'dynamic-comments');
  panel.hidden=true;
  if(Number.isInteger(data.type)&&data.type>0&&/^[1-9]\d{0,19}$/.test(data.subject||''))
   panel.dataset.commentParams=data.type+','+data.subject;
  const status=button('正在加载评论…',openComments,'status');
  status.hidden=true;
  status.disabled=true;
  panel.append(status);
  const comments=actionButton('展开评论','comment',()=>{
   panel.hidden=!panel.hidden;
   comments.setAttribute('aria-expanded',String(!panel.hidden));
   comments.setAttribute('aria-label',panel.hidden?'展开评论':'收起评论');
   if(!panel.hidden){
    openComments();
    document.dispatchEvent(new Event('bili-web-translation-refresh'));
   }
  });
  comments.disabled=!!data.commentsHidden||!panel.dataset.commentParams;
  comments.lastElementChild.textContent=data.comments?number(data.comments):'评论';
  comments.setAttribute('aria-expanded','false');
  function openComments(){
   if(panel.dataset.commentState==='ready'||panel.dataset.commentState==='loading')return;
   status.textContent='正在加载评论…';status.hidden=false;status.disabled=true;
   panel.dispatchEvent(new Event('bili-mobile-open-dynamic-comments',{bubbles:true,composed:true}));
  }
  panel.addEventListener('bili-mobile-dynamic-comments-state',()=>{
   const state=panel.dataset.commentState;
   status.hidden=state!=='error';
   status.disabled=state!=='error';
   if(state==='error')status.textContent='评论加载失败 · 重试';
  });
  panel.addEventListener('bili-mobile-dynamic-comment-count',event=>{
   const count=Number(event.detail);
   if(Number.isFinite(count)&&count>=0)comments.lastElementChild.textContent=count?number(count):'评论';
  });

  const like=actionButton('点赞动态','like',async()=>{
   if(pendingDynamicLikes.has(item.key))return;
   report('');
   pendingDynamicLikes.add(item.key);
   like.disabled=true;
   const previous=likedDynamics.get(item.key)||initialLikes;
   try{
    const result=await request('dynamicLike',{dynamicId:item.key,liked:!previous.liked});
    const count=Math.max(0,previous.count+(result.liked?1:-1));
    likedDynamics.set(item.key,{liked:result.liked,count});
    for(const node of root.querySelectorAll('[data-dynamic-like-id="'+item.key+'"]'))paintLike(node,likedDynamics.get(item.key));
   }catch(error){report(error.message||'点赞操作失败');}
   finally{pendingDynamicLikes.delete(item.key);like.disabled=false;}
  });
  const initialLikes={liked:!!data.liked,count:data.likes||0};
  like.dataset.dynamicLikeId=item.key;
  like.disabled=!!data.likeUnavailable;
  function paintLike(b,value){
   b.setAttribute('aria-pressed',String(value.liked));
   b.setAttribute('aria-label',value.liked?'取消点赞':'点赞动态');
   b.lastElementChild.textContent=value.count?number(value.count):'点赞';
  }
  paintLike(like,likedDynamics.get(item.key)||initialLikes);
  actions.append(share,comments,like);
  article.append(actions,feedback,panel);
 }
 const messageCovers=new Map(),pendingCommentLikes=new Set(),commentLikes=new Map();
 const messageCoverTargets=new WeakMap();
 const messageCoverObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue;
   messageCoverObserver.unobserve(target);
   const video=messageCoverTargets.get(target);
   let cover=messageCovers.get(video);
   if(!cover){
    cover=request('messageVideoCover',{video}).then(result=>result.cover).catch(()=>{messageCovers.delete(video);});
    messageCovers.set(video,cover);
   }
   void cover.then(src=>{if(src&&target.isConnected)target.replaceChildren(image(src,undefined,true));});
  }
 });
 const messageRelativeTime=new Intl.RelativeTimeFormat('zh-CN',{numeric:'auto'});
 const sessionClock=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
 function messageTime(value){
  const time=el('time',value),stamp=/^\d{9,10}$/.test(value)?Number(value)*1000:NaN;
  if(!Number.isFinite(stamp))return time;
  time.dateTime=new Date(stamp).toISOString();
  const minutes=Math.max(0,Math.floor((Date.now()-stamp)/60000));
  time.textContent=minutes<1?'刚刚':minutes<60?messageRelativeTime.format(-minutes,'minute'):
   minutes<1440?messageRelativeTime.format(-Math.floor(minutes/60),'hour'):messageRelativeTime.format(-Math.floor(minutes/1440),'day');
  return time;
 }
 function messageCard(item){
  const hasUser=Boolean(item.mid||item.face);
  const article=el('article',undefined,'message-row'+(hasUser?'':' system'));
  if(hasUser){
   const profile=item.mid?link('',`https://space.bilibili.com/${item.mid}/`):el('span');
   profile.setAttribute('aria-label',item.author);
   profile.append(image(item.face,'avatar',true));article.append(profile);
  }
  const content=el('div',undefined,'message-content'),meta=el('div',undefined,'message-meta');
  const destination=new URL(item.url);
  if(destination.hostname==='message.bilibili.com')destination.searchParams.set('native','1');
  const body=link('',destination.href,'message-body');
  if(item.context)body.append(el('span',item.context+' · ','time'));
  body.append(item.text||item.title||item.author);
  content.append(el('strong',item.author,'message-author'),body);
  if(item.quote)content.append(el('blockquote',item.quote,'message-quote'));
  if(item.time)meta.append(messageTime(item.time));
  content.append(meta);article.append(content);
  if(item.cover||item.video){
   const preview=link('',destination.href,'message-preview');
   preview.setAttribute('aria-label',item.title||'打开视频评论');
   if(item.cover)preview.append(image(item.cover,undefined,true));
   else{
    preview.textContent='▷';
    messageCoverTargets.set(preview,item.video);
    messageCoverObserver.observe(preview);
   }
   article.append(preview);
  }
  const comment=item.comment;
  if(comment&&(comment.canLike||comment.canReply))addMessageActions(article,meta,comment,item.author);
  return article;
 }
 function addMessageActions(article,meta,comment,author){
  const feedback=el('p','','message-feedback');
  feedback.setAttribute('role','status');feedback.hidden=true;
  function report(message){feedback.textContent=message;feedback.hidden=!message;}
  if(comment.canLike){
   const key=[comment.type,comment.oid,comment.rpid].join(':');
   const like=actionButton('点赞','like',async()=>{
    if(pendingCommentLikes.has(key))return;
    report('');pendingCommentLikes.add(key);like.disabled=true;
    try{
     const {liked}=await request('messageCommentLike',{...comment,liked:!(commentLikes.get(key)??comment.liked)});
     commentLikes.set(key,liked);
     for(const button of root.querySelectorAll('[data-message-like-key="'+key+'"]'))paintLike(button,liked);
    }catch(error){report(error.message||'点赞失败，请重试');}
    finally{pendingCommentLikes.delete(key);like.disabled=false;}
   },'message');
   function paintLike(button,liked){
    button.setAttribute('aria-pressed',String(liked));
    button.setAttribute('aria-label',liked?'取消点赞':'点赞');
    button.lastChild.textContent=liked?'已赞':'点赞';
   }
   like.dataset.messageLikeKey=key;
   paintLike(like,commentLikes.get(key)??comment.liked);meta.append(like);
  }
  if(comment.canReply){
   const reply=actionButton('回复','comment',()=>{
    if(!composer)composer=buildComposer();
    setExpanded(composer.hidden);
   },'message');
   let composer;
   reply.setAttribute('aria-expanded','false');meta.append(reply);
   function setExpanded(expanded){
    composer.hidden=!expanded;reply.setAttribute('aria-expanded',String(expanded));
    if(expanded)composer.querySelector('textarea').focus({preventScroll:true});
   }
   function buildComposer(){
    const form=el('form',undefined,'message-composer'),input=el('textarea'),send=el('button','发送');
    form.hidden=true;
    input.setAttribute('aria-label','回复 '+author);input.placeholder='回复 '+author;
    input.rows=2;input.maxLength=1000;input.required=true;
    send.type='submit';send.disabled=true;
    input.addEventListener('input',()=>{send.disabled=!input.value.trim();});
    input.addEventListener('keydown',event=>{
     if(event.key==='Escape'&&!event.isComposing){setExpanded(false);reply.focus({preventScroll:true});}
    });
    let sending=false;
    form.addEventListener('submit',async event=>{
     event.preventDefault();
     const message=input.value.trim();
     if(!message||sending)return;
     sending=true;input.readOnly=true;send.disabled=true;send.textContent='发送中';report('');
     try{
      await request('messageCommentReply',{...comment,message});
      input.value='';setExpanded(false);report('已回复');
     }catch(error){report(error.message||'回复失败，请重试');}
     finally{sending=false;input.readOnly=false;send.disabled=!input.value.trim();send.textContent='发送';}
    });
    form.append(input,send);feedback.before(form);return form;
   }
  }
  article.append(feedback);
 }
 function sessionCard(item){
  const row=link('',item.url,'session-row'),body=el('div',undefined,'session-body'),meta=el('div',undefined,'session-meta');
  if(privateChat)row.addEventListener('click',event=>privateChat.open(event,item));
  body.append(el('strong',item.author,'session-name'));
  if(item.text)body.append(el('span',item.text,'session-preview'));
  const date=new Date(item.time),today=new Date();
  if(item.time>0&&Number.isFinite(date.getTime())){
   const sameYear=date.getFullYear()===today.getFullYear();
   const sameDay=sameYear&&date.getMonth()===today.getMonth()&&date.getDate()===today.getDate();
   const label=sameDay?sessionClock.format(date):
    (sameYear?'':date.getFullYear()+'/')+(date.getMonth()+1)+'/'+date.getDate();
   const time=el('time',label);time.dateTime=date.toISOString();meta.append(time);
  }
  if(item.unread){
   const badge=el('span',item.unread>99?'99+':String(item.unread),'session-unread');
   badge.setAttribute('aria-label',item.unread+' 条未读');meta.append(badge);
  }
  row.append(image(item.face,'avatar',true),body,meta);
  return row;
 }
 function setNav(view){const nav=document.getElementById('bili-mobile-web-nav');if(!nav)return;const selected=view==='dynamic'?'dynamic':view==='history'?'history':view==='messages'?'message':view?'home':'';for(const a of nav.children){if(a.dataset.mobileNav===selected){if(a.getAttribute('aria-current')!=='page')a.setAttribute('aria-current','page');}else if(a.hasAttribute('aria-current'))a.removeAttribute('aria-current');}}
 function densityFor(scope){return pageOption(scope,'density',scope==='home'?legacyDensity:'grid')==='list'?'list':'grid';}
 function updatePageOptions(scope){
  applyHomeSettings(scope);
  host.dataset.density=densityFor(scope);
  host.toggleAttribute('data-hide-page-translations',pageOption(scope,'translations',true)===false);
  host.style.setProperty('--bili-card-translation-lines',String(scope==='home'?2:pageOption(scope,'titleLines',scope==='dynamic'?1:2)));
  if(scope==='dynamic'){
   host.style.setProperty('--bili-dynamic-original-lines',String(pageOption(scope,'originalTitleLines',1)));
   host.style.setProperty('--bili-dynamic-text-lines',String(pageOption(scope,'textLines',1)));
  }
 }
 function settings(scope,close){
  const box=el('section',undefined,'settings'),heading=el('h2',settingScopes[scope]+'设置');
  heading.id='page-settings-title';box.append(heading);
  const navigation=globalThis.BiliMobileNavigation;
  if(navigation){
   const row=el('label','导航栏位置'),select=el('select');
   select.setAttribute('aria-label','导航栏位置');
   select.append(new Option('底部','bottom'),new Option('右下角','right'));
   select.value=navigation.position;
   select.onchange=()=>navigation.setPosition(select.value);
   row.append(select);box.append(row);
  }
  if(scope==='messages'){
   messageTabSettings(box);
  }else{
   if(['home','history','search'].includes(scope)){
    const row=el('label','视频列表布局'),select=el('select');
    select.append(new Option('双列卡片','grid'),new Option('单列列表','list'));
    select.value=densityFor(scope);
    select.onchange=()=>save('density',select.value);
    row.append(select);box.append(row);
   }
   if(scope==='home')homeOptions(box);
   const row=el('label',scope==='dynamic'?'显示动态译文':'显示标题译文'),toggle=el('input');
   toggle.type='checkbox';toggle.checked=pageOption(scope,'translations',true);
   toggle.onchange=()=>save('translations',toggle.checked);
   row.append(toggle);box.append(row);
   function lineField(label,key,initial){
    const row=el('label',label),field=el('input');
    field.type='number';field.min=1;field.max=20;field.setAttribute('aria-label',label);field.value=pageOption(scope,key,initial);
    field.onchange=()=>{
     if(Number.isInteger(field.valueAsNumber)&&field.valueAsNumber>=1&&field.valueAsNumber<=20)save(key,field.valueAsNumber);
     else field.value=pageOption(scope,key,initial);
    };
    row.append(field);box.append(row);
   }
   if(scope==='dynamic'){
    lineField('视频原标题行数','originalTitleLines',1);
    lineField('视频标题翻译行数','titleLines',1);
    lineField('动态正文翻译行数','textLines',1);
   }else if(scope!=='home')lineField('标题译文行数','titleLines',2);
   if(globalThis.BiliTextColors){
    for(const [label,region] of [['全局配色',null],['当前页面配色',()=>scope==='search'?'other':scope]]){
     const colors=el('details',undefined,'color-settings');colors.append(el('summary',label));
     BiliTextColors.mount(colors,region,label);box.append(colors);
    }
   }
  }
  box.append(button('完成',close,'primary'));
  return box;
  function save(key,value){
   storePageOption(scope,key,value);
   updatePageOptions(scope);
   document.dispatchEvent(new Event('bili-web-translation-refresh'));
  }
 }
 function loading(node,view){
  const dynamic=view==='dynamic',messages=view==='messages';
  const skeleton=el('div',undefined,dynamic?'dynamic-skeleton':messages?'dynamic-list message-skeleton':'grid skeleton');
  skeleton.setAttribute('role','status');skeleton.setAttribute('aria-label',dynamic?'正在加载动态':messages?'正在加载消息':'正在加载视频');
  for(let i=0;i<(dynamic?2:messages?4:6);i++){
   if(messages){
    const row=el('div',undefined,'message-row'),body=el('div',undefined,'message-content');
    body.append(el('i'),el('i'));row.append(el('span',undefined,'avatar'),body);skeleton.append(row);
   }else if(dynamic){
    const cell=el('article',undefined,'placeholder-card'),head=el('div',undefined,'placeholder-head'),meta=el('div',undefined,'placeholder-meta'),title=el('div',undefined,'placeholder-title');
    meta.append(el('div',undefined,'line'),el('div',undefined,'line'));head.append(el('div',undefined,'placeholder-avatar'),meta);
    title.append(el('div',undefined,'line'),el('div',undefined,'line'));cell.append(head,el('div',undefined,'cover'),title);skeleton.append(cell);
   }else{const cell=el('div');cell.append(el('div',undefined,'cover'),el('div',undefined,'line'),el('div',undefined,'line'));skeleton.append(cell);}
  }
  node.append(skeleton);return skeleton;
 }
 const recommendKey='bili-mobile-recommend-session-v1';
 const recommendScrollKey=recommendKey+':scroll';
 function readRecommendations(){
  try{
   const saved=JSON.parse(sessionStorage.getItem(recommendKey)||'null');
   const scroll=JSON.parse(sessionStorage.getItem(recommendScrollKey)||'null');
   if(saved&&Array.isArray(saved.items)&&Number.isSafeInteger(saved.nextPage)&&saved.nextPage>0)return {...saved,...scroll};
  }catch{}
  return null;
 }
 function persistRecommendations(view,writeItems=false){
  if(!view?.recommend||!view.items.length)return;
  try{
   if(writeItems)sessionStorage.setItem(recommendKey,JSON.stringify({items:view.items,nextPage:view.nextPage}));
   sessionStorage.setItem(recommendScrollKey,JSON.stringify({scroll:view.scroll,anchor:view.anchor}));
  }catch{}
 }
 const dynamicReturnKey='bili-mobile-dynamic-return-v1';
 function dynamicReturns(){
  try{
   const records=JSON.parse(sessionStorage.getItem(dynamicReturnKey)||'[]');
   return Array.isArray(records)?records:[];
  }catch{return [];}
 }
 function prepareDynamicReturn(refresh){
  if(!refresh&&history.state?.biliDynamicEntry)return;
  try{history.replaceState({...history.state,biliDynamicEntry:crypto.randomUUID()},'');}catch{}
 }
 function readDynamicReturn(key){
  const entry=history.state?.biliDynamicEntry,mid=accountMarker().split(':',1)[0];
  if(!entry||!mid)return null;
  return dynamicReturns().find(record=>record?.entry===entry&&record.key===key&&record.mid===mid&&Array.isArray(record.items)&&record.items.length)||null;
 }
 function persistDynamicReturn(key,view,paging){
  const entry=history.state?.biliDynamicEntry;
  if(!entry||paging.mid!==accountMarker().split(':',1)[0]||!view.items.length)return;
  rememberScroll(view);
  const items=view.items.map(item=>{
   const liked=likedDynamics.get(item.key);
   return liked?{...item,interaction:{...item.interaction,...liked}}:item;
  });
  const record={entry,key,...paging,items,nextPage:view.nextPage,scroll:view.scroll,anchor:view.anchor};
  const previous=dynamicReturns().filter(saved=>saved?.entry!==entry&&saved?.mid===paging.mid).slice(0,3);
  try{sessionStorage.setItem(dynamicReturnKey,JSON.stringify([record,...previous]));}
  catch{try{sessionStorage.setItem(dynamicReturnKey,JSON.stringify([record]));}catch{}}
 }
 function rememberScroll(view){
  view.scroll=view.lane.scrollTop;
  if(!view.recommend&&!view.saveDynamicReturn)return;
  const top=view.lane.getBoundingClientRect().top;
  const cards=view.list.children;
  let firstIndex=0,end=cards.length;
  while(firstIndex<end){
   const mid=(firstIndex+end)>>1;
   if(cards[mid].getBoundingClientRect().bottom<=top)firstIndex=mid+1;else end=mid;
  }
  const first=cards[firstIndex];
  view.anchor=first?{key:first.dataset.feedKey,offset:first.getBoundingClientRect().top-top}:null;
 }
 function restoreScroll(view){
   const item=view.anchor&&view.cards.get(view.anchor.key);
  if(item){
   const top=view.lane.getBoundingClientRect().top;
   view.lane.scrollTop+=item.getBoundingClientRect().top-top-view.anchor.offset;
  }else view.lane.scrollTop=view.scroll||0;
 }
 const feedPrefetchDistance=320;
 let tailObserver;
 function createView(s,key){
  const recommend=s.view==='home',historyView=s.view==='history',dynamic=s.view==='dynamic';
  const auto=recommend||historyView||dynamic;
  const whisper=s.view==='messages'&&s.type==='whisper';
  const section=el('section',undefined,'view'),lane=el('div',undefined,'page-lane');
  lane.toggleAttribute('data-dynamic-feed',dynamic);
  lane.append(section);
  const list=el('div',undefined,whisper?'session-list':['dynamic','messages'].includes(s.view)?'dynamic-list':'grid');
  const status=el('div','','status'),more=button('加载更多',()=>load(),'more'),tail=el('div');
  const front=el('p','','status');
  front.hidden=true;front.setAttribute('role','status');more.hidden=true;tail.style.height='1px';
  const cache=recommend?readRecommendations():dynamic?readDynamicReturn(key):null;
  const cards=new Map();
  const saved={section,lane,list,cards,recommend,items:[],scroll:Number(cache?.scroll)||0,anchor:cache?.anchor||null,nextPage:cache?.nextPage||1,tail:auto?tail:null};
  let offset=cache?.offset||'',cursor=null,mid=cache?.mid||null,hasMore=cache?.hasMore!==false;
  let busy=false,failed=false,queuedRefresh=false,started=false;
  if(dynamic)saved.saveDynamicReturn=()=>{
   if(mid)persistDynamicReturn(key,saved,{offset,mid,hasMore});
  };
  const skeleton=cache?null:loading(section,s.view);
  section.append(front,list,status,more,tail);
  views.set(key,saved);
  function renderItems(items,prepend=false){
   const batch=[],fragment=document.createDocumentFragment();
   let eagerImages=saved.items.length?0:dynamic?8:4;
   for(const item of items||[]){
    if(!item?.key||cards.has(item.key))continue;
    batch.push(item);
    const node=whisper?sessionCard(item):s.view==='dynamic'?dynamicCard(item):s.view==='messages'?messageCard(item):card(item,recommend||historyView||s.view==='popular');
    node.dataset.feedKey=item.key;
    cards.set(item.key,node);
    if(eagerImages>0&&batch.length<=4){
     for(const img of node.querySelectorAll('img')){
      img.loading='eager';
      if(batch.length<=2&&img.parentElement?.classList.contains('cover'))img.fetchPriority='high';
      if(--eagerImages===0)break;
     }
    }
    fragment.append(node);
   }
   if(prepend){list.prepend(fragment);saved.items=[...batch,...saved.items];}
   else{list.append(fragment);saved.items.push(...batch);}
   if(active===saved&&batch.length)document.dispatchEvent(new Event('bili-feed-visible'));
   return batch.length;
  }
  function checkTail(){
   if(!auto||!started||active!==saved||busy||failed||!hasMore||!tail.isConnected)return;
   if(tail.getBoundingClientRect().top-lane.getBoundingClientRect().bottom<=feedPrefetchDistance)load();
  }
  saved.checkTail=checkTail;
  saved.refresh=()=>load(true);
  let chatWarmup=0;
  function warmPrivateChat(){
   if(!whisper||!privateChat||!saved.items.length||chatWarmup)return;
   const warm=()=>{chatWarmup=0;if(active===saved)privateChat.warm();};
   chatWarmup=typeof requestIdleCallback==='function'?requestIdleCallback(warm,{timeout:350}):setTimeout(warm,50);
  }
  saved.activate=()=>{
   if(saved.resume){const resume=saved.resume;saved.resume=null;resume();}
   warmPrivateChat();
   if(queuedRefresh&&!busy){queuedRefresh=false;load(true);return;}
   if(started)return;
   started=true;
   if(cache){
    renderItems(cache.items);restoreScroll(saved);
    if(dynamic&&!hasMore)status.textContent='已经到底了';
   }else load();
  };
  async function load(prepend=false){
   if(busy){if(prepend)queuedRefresh=true;return;}
   if(!prepend&&!hasMore)return;
   busy=true;failed=false;more.hidden=true;
   if(prepend){front.hidden=false;front.textContent='正在刷新推荐…';}
   else if(saved.items.length)status.textContent='正在加载…';
   try{
    let data,added=0;
    for(let attempt=0;attempt<(recommend?3:1);attempt++){
     const action=recommend?'recommend':s.view;
     data=await request(action,{page:saved.nextPage,offset,cursor,type:s.type||(s.view==='messages'?'reply':'all'),keyword:s.q||'',order:s.order||'totalrank'});
     while(views.get(key)===saved&&active!==saved)await new Promise(resolve=>{saved.resume=resolve;});
     if(views.get(key)!==saved)return;
     if(mid&&data.mid!==mid)throw Object.assign(new Error('登录账号已变化，请刷新列表'),{code:'account-changed'});
     mid=data.mid||null;offset=data.offset||'';cursor=data.cursor||null;saved.nextPage++;
     hasMore=recommend||!!data.hasMore;
     added=renderItems(data.items,prepend);
     if(added)warmPrivateChat();
     if(added||!recommend)break;
    }
    skeleton?.remove();
    section.querySelector('.empty')?.remove();
    if(!cards.size&&!recommend)section.insertBefore(el('div','这里暂时没有内容','empty'),list);
    front.hidden=true;
    if(prepend&&active===saved){
     saved.lane.scrollTop=0;
     rememberScroll(saved);
    }
    if(recommend&&!added){
     failed=true;status.textContent='暂时没有新的推荐';more.textContent='重试';more.hidden=false;
    }else{
     status.textContent=s.view==='search'&&data.total!==null&&data.total!==undefined?'共 '+number(data.total)+' 个结果':!hasMore&&cards.size?'已经到底了':'';
     more.textContent='加载更多';more.hidden=auto||!hasMore;
    }
    persistRecommendations(saved,true);
    if(added)document.dispatchEvent(new Event('bili-web-translation-refresh'));
   }catch(e){
    if(views.get(key)!==saved)return;
    skeleton?.remove();status.textContent='';failed=true;front.hidden=true;
    if(!cards.size&&!recommend){
     section.querySelector('.empty')?.remove();
     const error=el('div',undefined,'empty');
     error.append(el('h2',e.code==='auth'?'登录后查看内容':'暂时没加载出来'),el('p',e.message||'网络请求失败'));
     if(e.code==='auth')error.append(link('登录 B站','https://passport.bilibili.com/login','primary'));
     else error.append(button('重试',()=>load(),'primary'));
     if(s.view==='search')error.append(link('打开 B站搜索页','https://search.bilibili.com/all?keyword='+encodeURIComponent(s.q||'')+'&native=1','primary'));
     section.insertBefore(error,list);
    }else{status.textContent='加载失败：'+e.message;more.textContent='重试';more.hidden=false;}
   }finally{
    busy=false;
    if(views.get(key)===saved){
     if(queuedRefresh&&active===saved){queuedRefresh=false;load(true);}
     else requestAnimationFrame(checkTail);
    }
   }
  }
  return saved;
 }
 function discardView(key){
  const view=views.get(key);
  if(!view)return;
  views.delete(key);
  view.resume?.();
  for(const target of view.lane.querySelectorAll('.message-preview'))messageCoverObserver.unobserve(target);
  const parent=view.lane.parentElement;
  view.lane.remove();
  if(parent&&parent.childElementCount===0){tracks.delete(parent.dataset.trackKey);parent.remove();}
 }
 const groups={
  feeds:[['home','推荐'],['popular','热门']],
  dynamic:[['all','全部'],['video','视频'],['article','图文']],
  messages:[['reply','回复'],['at','@我'],['like','赞'],['system','系统'],['whisper','私信']]
 };
 function messageTabs(){
  const stored=pageOption('messages','tabs',[]);
  const order=new Map(Array.isArray(stored)?stored.map(row=>[row?.id,row?.visible!==false]):[]);
  const known=new Map(groups.messages);
  const ids=[...new Set([...order.keys(),...known.keys()])].filter(id=>known.has(id));
  const tabs=ids.map(id=>({id,label:known.get(id),visible:order.get(id)!==false}));
  if(!tabs.some(tab=>tab.visible))tabs[0].visible=true;
  return tabs;
 }
 function tabsFor(group){
  return group==='messages'?messageTabs().filter(tab=>tab.visible).map(({id,label})=>[id,label]):groups[group];
 }
 function messageTabSettings(box){
  const list=el('div');
  box.append(list);
  const rows=messageTabs();
  const save=()=>{
   storePageOption('messages','tabs',rows.map(({id,visible})=>({id,visible})));
   route(false,true);
  };
  function paint(focus){
   list.replaceChildren();
   for(const [i,row] of rows.entries()){
    const line=el('div',undefined,'tab-settings-row'),label=el('label'),toggle=el('input');
    toggle.type='checkbox';toggle.checked=row.visible;
    toggle.disabled=row.visible&&rows.filter(tab=>tab.visible).length===1;
    toggle.setAttribute('aria-label','显示'+row.label);
    toggle.onchange=()=>{row.visible=toggle.checked;save();paint([row.id,0]);};
    label.append(toggle,document.createTextNode(row.label));
    function move(delta,title,icon){
     const target=i+delta;
     const control=button(icon,()=>{
      [rows[i],rows[target]]=[rows[target],rows[i]];
      save();paint([row.id,delta]);
     });
     control.disabled=target<0||target>=rows.length;
     control.setAttribute('aria-label',title+row.label);
     return control;
    }
    const up=move(-1,'上移','↑'),down=move(1,'下移','↓');
    line.append(label,up,down);
    list.append(line);
    if(focus?.[0]===row.id){
     const control=focus[1]===0?toggle:focus[1]===-1?up:down;
     (control.disabled?toggle:control).focus({preventScroll:true});
    }
   }
  }
  paint();
 }
 function groupFor(s){return s&&(['home','popular'].includes(s.view)?'feeds':groups[s.view]?s.view:'');}
 function valueFor(s){
  const group=groupFor(s);
  if(group==='feeds')return s.view;
  const items=tabsFor(group);
  return items?.some(([value])=>value===s.type)?s.type:items?.[0][0];
 }
 function viewKey(s){const group=groupFor(s);return group?group+'/'+valueFor(s):JSON.stringify(s);}
 function tabState(s,value){return groupFor(s)==='feeds'?{view:value}:{view:s.view,type:value};}
 function goTab(s,value){if(groupFor(s)==='feeds')go(value);else go(s.view,{type:value});}
 let track=null,settle=null,swipe=null,swipeFrame=0,blockClickUntil=0;
 const {indicator,acceptsSwipe,settleOptions,motion}=globalThis.BiliMobileTabMotion;
 const indicatorBar=el('span',undefined,'tab-indicator');
 indicatorBar.setAttribute('aria-hidden','true');
 const tabIndicator=indicator(tabs,indicatorBar);
 function syncTabIndicator(){
  const selected=[...tabs.querySelectorAll('[role=tab]')].findIndex(tab=>tab.getAttribute('aria-selected')==='true');
  tabIndicator.measure();
  tabIndicator.move(selected);
 }
 let indicatorFrame=0,refreshFeedTimer=0;
 function measureCurrent(){
  indicatorFrame=0;
  if(!host.hidden&&indicatorBar.isConnected&&!swipe&&!settle)syncTabIndicator();
 }
 new ResizeObserver(()=>{cancelAnimationFrame(indicatorFrame);measureCurrent()}).observe(tabs);
 function renderTabs(s){
  tabs.replaceChildren();
  const group=groupFor(s);
  tabs.toggleAttribute('data-moving-indicator',Boolean(group));
  if(s.view==='settings'||s.view==='history'){tabs.removeAttribute('role');tabs.append(el('div',s.view==='history'?'观看历史':'首页设置','tab'));return;}
  tabs.setAttribute('role','tablist');
  const items=tabsFor(group)||[['totalrank','综合'],['click','最多播放'],['pubdate','最新发布']];
  if(group==='messages')tabs.style.setProperty('--message-tab-count',items.length);
  for(const [value,label] of items){
   const selected=(group?valueFor(s):s.order||'totalrank')===value;
   const b=button(label,()=>group?slideTo(s,value):go('search',{q:s.q||'',order:value}),'tab');
   b.setAttribute('role','tab');b.setAttribute('aria-selected',String(selected));tabs.append(b);
  }
  if(group&&items.length>1){tabs.append(indicatorBar);indicatorFrame=requestAnimationFrame(measureCurrent);}
 }
 function resetMotion(leaving=false){
  settle?.cancel();settle=null;swipe=null;
  cancelAnimationFrame(swipeFrame);swipeFrame=0;
  if(!leaving)syncTabIndicator();
  if(track){track.style.transform='';previewLane(0);}
 }
 function previewLane(direction){
  for(const lane of track.children){
   const preview=!lane.hidden&&direction!==0&&Number(lane.dataset.pagerOffset)===direction;
   if(lane.hasAttribute('data-swipe-preview')!==preview)lane.toggleAttribute('data-swipe-preview',preview);
  }
 }
 function slideTo(s,value,offset=0){
  const group=groupFor(s),items=tabsFor(group),index=items?.findIndex(([key])=>key===valueFor(s)),target=items?.findIndex(([key])=>key===value);
  if(!track||target<0||index<0)return;
  const width=content.clientWidth,direction=target-index;
  if(motion.matches||Math.abs(direction)>1||!width){if(direction)goTab(s,value);else resetMotion();return;}
  settle?.cancel();
  const destination=-direction*width;
  if(Math.abs(destination-offset)<1){if(direction)goTab(s,value);else resetMotion();return;}
  previewLane(direction||-Math.sign(offset));
  const neighbor=index-Math.sign(offset||destination);
  const options=settleOptions(destination-offset,width);
  tabIndicator.settle(index,neighbor,Math.abs(offset)/width,direction?1:0,options);
  const animation=track.animate(
   [{transform:'translate3d('+offset+'px,0,0)'},{transform:'translate3d('+destination+'px,0,0)'}],
   options
  );
  settle=animation;
  animation.onfinish=()=>{if(settle!==animation)return;if(direction)goTab(s,value);else resetMotion();};
 }
 content.addEventListener('pointerdown',e=>{
  blockClickUntil=0;
  const s=state(),group=groupFor(s);
  if(settle||!e.isPrimary||e.button!==0||!track||!group||!e.target.closest('.page-lane')||
     e.target.closest('input,textarea,select,[contenteditable=true],button,[role=button]'))return;
  const items=tabsFor(group),index=items.findIndex(([value])=>value===valueFor(s));
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,axis:'',offset:0,width:content.clientWidth,s,items,index};
 },true);
 content.addEventListener('pointermove',e=>{
  if(swipe?.id!==e.pointerId)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  if(!swipe.axis){
   if(Math.hypot(dx,dy)<7)return;
   if(Math.abs(dx)<=Math.abs(dy)*1.2){swipe=null;return;}
   swipe.axis='x';content.setPointerCapture(e.pointerId);
  }
  const hasNeighbor=dx>0?swipe.index>0:swipe.index+1<swipe.items.length;
  swipe.offset=hasNeighbor?Math.max(-swipe.width,Math.min(swipe.width,dx)):0;
  if(!motion.matches&&!swipeFrame)swipeFrame=requestAnimationFrame(()=>{
   swipeFrame=0;
   if(!swipe)return;
   const direction=-Math.sign(swipe.offset);
   previewLane(direction);
   track.style.transform='translate3d('+swipe.offset+'px,0,0)';
   tabIndicator.move(swipe.index,swipe.index+direction,Math.abs(swipe.offset)/swipe.width);
  });
 },true);
 function endSwipe(e,cancelled){
  if(swipe?.id!==e.pointerId)return;
  const finger=swipe;swipe=null;
  if(finger.axis!=='x')return;
  blockClickUntil=performance.now()+350;
  cancelAnimationFrame(swipeFrame);swipeFrame=0;
  const accepted=!cancelled&&acceptsSwipe(Math.abs(finger.offset),finger.width,e.timeStamp-finger.at);
  const index=finger.index+(accepted?Math.sign(-finger.offset):0);
  slideTo(finger.s,finger.items[index][0],finger.offset);
 }
 content.addEventListener('pointerup',e=>endSwipe(e,false),true);
 content.addEventListener('pointercancel',e=>endSwipe(e,true),true);
 content.addEventListener('click',e=>{if(performance.now()<blockClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 function accountMarker(){
  const cookies=document.cookie;
  return ['DedeUserID','bili_jct'].map(name=>cookies.match(new RegExp('(?:^|;\\s*)'+name+'=([^;]+)'))?.[1]||'').join(':');
 }
 let viewAccount=accountMarker(),lastScope;
 function route(refresh=false,forceLayout=false){
  const s=state(), group=groupFor(s), key=viewKey(s);
  const account=accountMarker();
  if(account!==viewAccount){
   viewAccount=account;
   privateChat?.reset();
   for(const existing of views.keys())discardView(existing);
   likedDynamics.clear();commentLikes.clear();
   try{sessionStorage.removeItem(recommendKey);sessionStorage.removeItem(recommendScrollKey);sessionStorage.removeItem(dynamicReturnKey);}catch{}
   currentKey='';
  }
  if(s?.view==='dynamic')prepareDynamicReturn(refresh);
  if(currentKey===key&&!refresh&&!forceLayout)return;
  if(s?.view!=='messages')privateChat?.cool();
  const previous=active;
  if(active){
   if(active.recommend&&views.get(currentKey)===active){rememberScroll(active);persistRecommendations(active);}
   if(refresh&&active.recommend&&currentKey===key){active.refresh();return;}
   if(active.tail)tailObserver?.disconnect();
   active.lane.inert=true;
  }
  resetMotion(true);
  cancelAnimationFrame(indicatorFrame);clearTimeout(refreshFeedTimer);
  if(track)track.hidden=true;
  host.hidden=!s;
  host.dataset.feedView=s?.view||'';
  html.toggleAttribute('data-mobile-app-active',!!s);
  if(s)html.removeAttribute('data-bili-navigation-hidden');
  currentKey=key;
  active=null;
  track=null;
  for(const child of content.children)if(!child.classList.contains('pager-track')){child.remove();break;}
  if(!s){
   pauseForAccount();
   return;
  }
  if(!previous)document.querySelectorAll('video').forEach(v=>{if(!v.paused)v.pause();});
  const scope=scopedView(s);
  if(scope!==lastScope||forceLayout){
   lastScope=scope;updatePageOptions(scope);
   settingsButton.setAttribute('aria-label',settingScopes[scope]+'设置');
  }
  if(!previous||forceLayout)geometry();
  setNav(s.view);renderTabs(s);input.value=s.view==='search'?s.q||'':'';
  if(refresh)discardView(key);
  if(s.view==='settings'){content.append(settings('home',()=>go('home')));content.scrollTop=0;return;}
  if(s.view==='search'&&!s.q){content.append(el('div','输入关键词，搜索你想看的视频','empty'));input.focus();return;}
  active=views.get(key)||createView(group?tabState(s,valueFor(s)):s,key);
  const trackKey=group||key;
  track=tracks.get(trackKey);
  if(!track){
   track=el('div',undefined,'pager-track');track.dataset.trackKey=trackKey;
   tracks.set(trackKey,track);content.append(track);
  }
  const visibleLanes=new Set();
  if(group){
   const items=tabsFor(group),index=items.findIndex(([value])=>value===valueFor(s));
   for(let i=Math.max(0,index-1);i<=Math.min(index+1,items.length-1);i++){
    const next=tabState(s,items[i][0]),nextKey=viewKey(next),view=views.get(nextKey)||createView(next,nextKey);
    view.lane.style.left=(i-index)*100+'%';
    view.lane.style.right=(index-i)*100+'%';
    view.lane.dataset.pagerOffset=String(i-index);
    view.lane.inert=view!==active;
    if(view.lane.parentElement!==track)track.append(view.lane);
    visibleLanes.add(view.lane);
   }
  }else{
   active.lane.inert=false;
   if(active.lane.parentElement!==track)track.append(active.lane);
   visibleLanes.add(active.lane);
  }
  for(const lane of track.children)lane.hidden=!visibleLanes.has(lane);
  track.hidden=false;
  document.dispatchEvent(new Event('bili-feed-visible'));
  views.delete(key);views.set(key,active);
  for(const [stale,view] of views){
   if(views.size<=12)break;
   if(view.lane.parentElement!==track)discardView(stale);
  }
  const selected=active;
  // Let requests start in the same turn as a tab switch. On a fresh document,
  // allow the MAIN-world account bridge to finish registering first.
  if(document.readyState==='loading')requestAnimationFrame(()=>{if(active===selected)selected.activate();});
  else selected.activate();
  if(selected.tail){
   tailObserver=new IntersectionObserver(entries=>{
    if(active===selected&&entries.some(entry=>entry.isIntersecting))selected.checkTail();
   },{root:selected.lane,rootMargin:`0px 0px ${feedPrefetchDistance}px 0px`});
   tailObserver.observe(selected.tail);
  }
  refreshFeedTimer=setTimeout(()=>{if(active===selected&&!host.hidden)document.dispatchEvent(new Event('bili-web-translation-refresh'))},75);
 }
 let saveTimer,pull=null;
 function saveActiveRecommendations(){
  if(!active?.recommend||host.hidden)return;
  rememberScroll(active);persistRecommendations(active);
 }
 content.addEventListener('scroll',e=>{
  if(!active?.recommend||e.target!==active.lane)return;
  clearTimeout(saveTimer);saveTimer=setTimeout(saveActiveRecommendations,180);
 },{capture:true,passive:true});
 screenView.addEventListener('touchstart',e=>{
  pull=null;
  if(!active?.recommend||active.lane.scrollTop>1||e.touches.length!==1||e.target.closest('button,input,select'))return;
  const t=e.touches[0];
  pull={id:t.identifier,x:t.clientX,y:t.clientY,view:active};
 },{passive:true});
 screenView.addEventListener('touchcancel',()=>{pull=null;},{passive:true});
 screenView.addEventListener('touchend',e=>{
  const start=pull;pull=null;
  if(!start||start.view!==active||active.lane.scrollTop>1||e.touches.length)return;
  const t=[...e.changedTouches].find(t=>t.identifier===start.id);
  if(t&&t.clientY-start.y>=72&&t.clientY-start.y>Math.abs(t.clientX-start.x)*1.5)active.refresh();
 },{passive:true});
 addEventListener('pagehide',()=>{
  saveActiveRecommendations();
  if(!host.hidden)active?.saveDynamicReturn?.();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)saveActiveRecommendations();else route();});
 const searchForm=root.querySelector('form');
 const submitSearch=()=>{const q=input.value.trim();if(!q)return;input.blur();const current=state();if(current?.view!=='search'||current.q!==q)go('search',{q});};
 searchForm.addEventListener('submit',e=>{e.preventDefault();submitSearch();});
 // Some Android IMEs dispatch the search action as keyup or the search event
 // instead of the form's submit event. Do not submit an active composition.
 let composing=false,ignoreEnterUp=false;
 input.addEventListener('blur',()=>{ignoreEnterUp=false;});
 input.addEventListener('compositionstart',()=>{composing=true;});
 input.addEventListener('compositionend',()=>{composing=false;});
 input.addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  if(e.isComposing||composing||e.keyCode===229){ignoreEnterUp=true;return;}
  e.preventDefault();submitSearch();
 });
 input.addEventListener('keyup',e=>{
  if(e.key!=='Enter')return;
  if(ignoreEnterUp){ignoreEnterUp=false;return;}
  if(e.isComposing||composing||e.keyCode===229)return;
  e.preventDefault();submitSearch();
 });
 input.addEventListener('search',()=>{if(!composing)submitSearch();});root.querySelector('.refresh').onclick=()=>route(true);
 const settingsButton=root.querySelector('.settings-button'),dialog=el('dialog',undefined,'page-settings');
 dialog.setAttribute('aria-labelledby','page-settings-title');
 root.append(dialog);
 settingsButton.onclick=()=>{
  const scope=scopedView(state());
  if(!settingScopes[scope]||dialog.open)return;
  dialog.replaceChildren(settings(scope,()=>dialog.close()));
  dialog.showModal();
 };
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 let legacyDensity='grid';
 try{if(localStorage.getItem('bili-mobile-feed-density')==='list')legacyDensity='list';}catch{}
 addEventListener('popstate',()=>route());addEventListener('hashchange',()=>route());addEventListener('pageshow',e=>{if(e.persisted){route();active?.checkTail?.();}});
 route();
 const storageKeys=Object.keys(settingScopes).map(scope=>pageSettingsKey+scope);
 globalThis.chrome?.storage?.local.get(storageKeys).then(stored=>{
  let changed=false;
  for(const scope of Object.keys(settingScopes)){
   const value=stored[pageSettingsKey+scope];
   if(value&&JSON.stringify(value)!==JSON.stringify(pageSettings[scope])){pageSettings[scope]=value;if(scopedView(state())===scope)changed=true;}
  }
  if(changed)route(false,true);
 }).catch(()=>{});
 }
})();

}catch(error){console.error("Bili mobile group 5",error)}}