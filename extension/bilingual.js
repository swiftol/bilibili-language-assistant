(()=>{
 if(!['www.bilibili.com','t.bilibili.com','space.bilibili.com','search.bilibili.com','message.bilibili.com'].includes(location.hostname)||window.__biliJaZhInstalled)return;window.__biliJaZhInstalled=true;
 const commentLinesKey='bili-comment-translation-lines';let foldLimit=6;try{const current=localStorage.getItem(commentLinesKey),legacy=Number(localStorage.getItem('bili-translation-fold-lines'));const saved=current===null&&legacy!==2?legacy:Number(current);if(Number.isInteger(saved)&&saved>=1&&saved<=100)foldLimit=saved;}catch{}let titleLines=2,titleFull=false,titleLabels=false,showVideoTitle=true,titleVisibilityInput=null;try{const saved=JSON.parse(localStorage.getItem('bili-title-display')||'{}');if(Number.isInteger(saved.lines)&&saved.lines>=1&&saved.lines<=20){titleLines=saved.lines===3&&saved.explicitLines!==true?2:saved.lines;}titleFull=saved.full===true;titleLabels=saved.labels===true;showVideoTitle=saved.videoTitle!==false;}catch{}const commentEmotes=new Map();const commentLayouts=new WeakMap();const placedLines=new WeakMap();const japaneseTexts=new Map();const isJapanese=()=>/^\/ja(?:\/|$)/.test(location.pathname);const feedVersions=new Map(),englishTexts=new Map(),feedRequests=new Set();const nativeFetch=window.fetch,originals=new Map(),videos=new Map(),jobs=new Map(),roots=new Map(),retryAfter=new Map();let uiReady=false,enabled=true,active=0,renderTimer=null;const queue=[],commentQueue=[];const key='bili-ja-zh-enabled';try{enabled=localStorage.getItem(key)!=='false';}catch{}
 const fontPages={home:'首页卡片',video:'视频标题',recommend:'推荐视频',comments:'评论区',dynamic:'动态',space:'UP 主空间',history:'历史',other:'其他页面'};
 const legacyFonts={home:12,video:13,dynamic:13,space:13,history:13,other:13};
 const languageFonts={},lineGaps={},fontStorage='bili-translation-language-fonts',fontInputs=new Map();
 const fontSamples=[['zh','中文','这段视频真有意思。'],['ja','日语','この動画、面白いね。'],['en','英语','This video is really interesting.']];
 const validFont=value=>Number.isFinite(value)&&value>=9&&value<=48;
 const validGap=value=>Number.isInteger(value)&&value>=0&&value<=24;
 const lineGap=region=>lineGaps[region+':gap']??0;
 const validFontKey=value=>/^(home|video|recommend|comments|dynamic|space|history|other):(zh|ja|en|gap)$/.test(value);
 function loadFonts(values){
  for(const [name,value] of Object.entries(values||{})){
   if(validFontKey(name)){
    const gap=name.endsWith(':gap'),settings=gap?lineGaps:languageFonts;
    if(value===null)delete settings[name];
    else if(gap?validGap(value):validFont(value))settings[name]=value;
   }else if(Object.hasOwn(legacyFonts,name)&&validFont(value))legacyFonts[name]=value;
  }
 }
 try{loadFonts(JSON.parse(localStorage.getItem('bili-translation-page-fonts')||'{}'));loadFonts(JSON.parse(localStorage.getItem(fontStorage)||'{}'));}catch{}
 let refreshFontPreview=()=>{};
 document.addEventListener('bili-page-fonts-state',event=>{
  try{loadFonts(JSON.parse(event.detail));}catch{return;}
  for(const [key,input] of fontInputs)if(input.getRootNode().activeElement!==input)input.value=languageFonts[key]??'';
  refreshFontPreview();schedule();
 });
 function fontPage(){
  const p=location.pathname.replace(/^\/(?:zh-Hans|ja|en)(?=\/|$)/,'');
  if(location.hostname==='t.bilibili.com')return 'dynamic';
  if(location.hostname==='space.bilibili.com')return 'space';
  if(/\/video\//.test(p)||globalThis.BiliWatchLaterRoute?.matches(p))return 'video';
  if(/history/.test(p))return 'history';
  return !p||p==='/'?'home':'other';
 }
 function fontLanguage(lang){return /^(ja|en)(?:-|$)/i.exec(lang||'')?.[1].toLowerCase()||'zh';}
 function clientRegion(root){
  const view=root?.host?.dataset.feedView;
  return view==='popular'?'home':view==='search'?'other':fontPages[view]?view:fontPage();
 }
 function fontSize(region,lang){
  return languageFonts[region+':'+fontLanguage(lang)]??legacyFonts[region]??legacyFonts[fontPage()];
 }
 function syncStartupSpacing(){
  if(fontPage()!=='video')return;
  const html=document.documentElement;
  function reserve(name,show,region){
   html.toggleAttribute('data-'+name,show);
   if(!show)return;
   const font=Math.max(fontSize(region,'ja'),fontSize(region,'en'));
   const lines=titleFull?2:titleLines;
   const height=(font*1.12*lines+(titleLabels?11.2:0))+'px';
   const property='--'+name;
   if(html.style.getPropertyValue(property)!==height)html.style.setProperty(property,height);
  }
  reserve('bili-video-title-space',enabled&&showVideoTitle,'video');
  reserve('bili-recommend-space',enabled,'recommend');
 }
 function saveFontSetting(key,value){
  try{
   localStorage.setItem(fontStorage,JSON.stringify({...languageFonts,...lineGaps}));
   document.dispatchEvent(new CustomEvent('bili-page-fonts-save',{detail:JSON.stringify({[key]:value})}));
  }catch{}
 }
 function applyTranslationFonts(line){
  const region=line.dataset.fontRegion,gap=lineGap(region);
  const compactHome=line.closest('[data-bili-home-card]')&&line.getRootNode().host?.dataset.homeTitle==='compact';
  line.style.rowGap=gap+'px';
  for(const [index,row] of [...line.children].entries()){
   const size=compactHome?languageFonts['home:'+fontLanguage(row.lang)]:fontSize(region,row.lang);
   row.style.fontSize=size?size+'px':'';
   row.style.color='var(--bili-color-'+region+'-'+fontLanguage(row.lang)+',inherit)';
   row.style.lineHeight='1.12';
   if(line.style.display==='block')row.style.marginBlockStart=(index?gap:0)+'px';
  }
 }
 const nativeFonts=new Map(),nativeColors=new Map();
 const nativeLocale=()=>location.pathname.match(/^\/(ja|en)(?:\/|$)/)?.[1]||'zh';
 function applyNativeFonts(){
  const seen=new Set(),colored=new Set(),page=fontPage(),htmlStyle=document.documentElement.style;
  const apply=(node,region)=>{
   const lang=fontLanguage(node.getAttribute('lang')||nativeLocale()),value=languageFonts[region+':'+lang];
   const colorKey='--bili-color-'+region+'-'+lang;
   if(htmlStyle.getPropertyValue(colorKey)){
    if(!nativeColors.has(node))nativeColors.set(node,[node.style.getPropertyValue('color'),node.style.getPropertyPriority('color')]);
    if(node.style.color!=='var('+colorKey+')')node.style.color='var('+colorKey+')';
    colored.add(node);
   }
   if(!value)return;
   if(!nativeFonts.has(node))nativeFonts.set(node,[node.style.getPropertyValue('font-size'),node.style.getPropertyPriority('font-size')]);
   if(node.style.fontSize!==value+'px')node.style.setProperty('font-size',value+'px');
   seen.add(node);
  };
  const applyAll=(selector,region)=>{if(!clientOwnsPage())document.querySelectorAll(selector).forEach(node=>apply(node,region));};
  if(Object.keys(languageFonts).length||[...htmlStyle].some(key=>key.startsWith('--bili-color-')&&!/^--bili-color-(subtitle|danmaku)-/.test(key))){
   for(const id of ['bili-mobile-app','bili-mobile-me']){
     const root=clientContent(document.getElementById(id)?.shadowRoot);
    const region=id==='bili-mobile-app'?clientRegion(root?.getRootNode()):/history/.test(location.pathname)?'history':fontPage();
    root?.querySelectorAll('[data-bili-video],[data-bili-dynamic]').forEach(node=>apply(node,node.hasAttribute('data-bili-dynamic')?'dynamic':region));
   }
   applyAll('h1.video-title','video');
   applyAll('.bili-video-card__info--tit,.bili-video-card__info--title',page);
   applyAll('.video-page-card-small .title,.recommend-video-card .info .title','recommend');
   applyAll('.bili-dyn-card-video__title,.bili-dyn-item .bili-rich-text__content',page);
   if(languageFonts['comments:'+nativeLocale()]||htmlStyle.getPropertyValue('--bili-color-comments-'+nativeLocale()))for(const renderer of commentRenderers(!clientOwnsPage())){
    const content=renderer.shadowRoot?.querySelector('bili-rich-text')?.shadowRoot?.querySelector('#contents');
    if(content)apply(content,'comments');
   }
  }
  for(const [node,[value,priority]] of nativeFonts)if(!seen.has(node)){
   node.style.setProperty('font-size',value,priority);nativeFonts.delete(node);
  }
  for(const [node,[value,priority]] of nativeColors)if(!colored.has(node)){
   node.style.setProperty('color',value,priority);nativeColors.delete(node);
  }
 }
 function applyPageFonts(){
  for(const root of roots.keys()){
   if((root===document&&clientOwnsPage())||!visibleTranslationRoot(root))continue;
   for(const line of clientContent(root)?.querySelectorAll('.bili-ja-zh-original')||[])applyTranslationFonts(line);
  }
  applyNativeFonts();
 }
 const kanaJobs=new Map();let kanaSequence=0;window.addEventListener('message',event=>{const data=event.data;if(event.source!==window||event.origin!==location.origin||data?.source!=='bili-kana-result')return;const job=kanaJobs.get(data.id);if(!job)return;kanaJobs.delete(data.id);clearTimeout(job.timer);data.error?job.reject(Error('读音词典加载失败')):job.resolve(data.text);});
 function kanaText(text){return new Promise((resolve,reject)=>{const id=String(++kanaSequence),timer=setTimeout(()=>{kanaJobs.delete(id);reject(Error('读音加载超时'));},60000);kanaJobs.set(id,{resolve,reject,timer});window.postMessage({source:'bili-kana-request',id,text},location.origin);});}
 function bindKana(span,text){span.tabIndex=0;span.setAttribute('role','button');span.setAttribute('aria-pressed','false');const setHint=value=>{span.dataset.kanaHint=value;span.title=value;span.dispatchEvent(new Event('bili-kana-hint-change'));};setHint('点击显示汉字读音，再点恢复');span.style.cursor='pointer';let annotated=null,preparing=null,shown=false,busy=false;const prepare=()=>{if(annotated!==null)return Promise.resolve(annotated);if(preparing)return preparing;preparing=(/[\u3400-\u9fff々]/u.test(text)?kanaText(text):Promise.resolve(text)).then(result=>{annotated=result;span.dataset.kanaReady='true';return result;}).finally(()=>{preparing=null;});return preparing;};let pointerStart=null,dragged=false;span.addEventListener('pointerdown',e=>{pointerStart={id:e.pointerId,x:e.clientX,y:e.clientY};dragged=false;});span.addEventListener('pointerup',e=>{if(pointerStart?.id===e.pointerId)dragged=Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>4;pointerStart=null;});span.addEventListener('pointercancel',()=>{pointerStart=null;dragged=false;});const toggle=async event=>{if(event.type==='click'){const moved=dragged;dragged=false;const selection=span.getRootNode().getSelection?.()||window.getSelection();let selecting=false;try{selecting=!!selection&&!selection.isCollapsed&&selection.rangeCount>0&&selection.getRangeAt(0).intersectsNode(span);}catch{}if(moved||selecting){event.preventDefault();event.stopPropagation();return;}}event.preventDefault();event.stopPropagation();if(busy)return;if(shown){span.textContent=text;shown=false;}else{busy=true;span.setAttribute('aria-busy','true');setHint('正在准备本地读音…');try{if(annotated===null)await prepare();if(!span.isConnected)return;span.textContent=annotated;shown=true;}catch{setHint('读音加载失败，点击重试');return;}finally{busy=false;span.removeAttribute('aria-busy');}}span.setAttribute('aria-pressed',String(shown));setHint(shown?'点击恢复日语原文':'点击显示汉字读音，再点恢复');};span.onclick=toggle;span.onkeydown=event=>{if(event.key==='Enter'||event.key===' ')toggle(event);};}

 function normalize(s){return String(s||'').replace(/\s+/g,' ').trim();}
 function canonical(text){return normalize(text).replace(/https?:\/\/\S+/g,'').replace(/\[[^\]\n]{1,35}\]/g,'').replace(/[\s\u200b-\u200d\ufeff]/g,'').replace(/[.…]+$/,'');}
 function sameContent(a,b){const x=canonical(a),y=canonical(b);return x===y||(Math.min(x.length,y.length)>=28&&(x.startsWith(y)||y.startsWith(x)));}
 function visibleText(target){if(target.dataset.biliBaseFull)return target.dataset.biliBaseFull;const copy=target.cloneNode(true);for(const img of copy.querySelectorAll('img'))img.replaceWith(img.alt||'');return copy.textContent;}
 function withoutCommentEmotes(text,id){if(!text)return text;let value=text;for(const token of commentEmotes.get(id)||[]){value=value.split(token).join('');if(token.startsWith('[')&&token.endsWith(']'))value=value.split(token.slice(0,-1)).join('');}return value.replace(/[ \t]{2,}/g,' ').trim();}
 const safeCommentId=value=>typeof value==='number'&&!Number.isSafeInteger(value)?'':/^[1-9]\d{0,19}$/.test(value||'')?String(value):'';
 function commentId(data){return safeCommentId(data?.rpid_str)||safeCommentId(data?.rpid);}
 function commentOid(data){return safeCommentId(data?.oid_str)||safeCommentId(data?.oid);}
 function visitCommentEntries(data,fallback,visit,depth=0){
  if(!data||typeof data!=='object'||depth>14)return;
  const id=commentId(data),oid=commentOid(data)||fallback;
  if(id&&oid)visit(data,oid+':'+id);
  for(const value of Object.values(data)){
   if(Array.isArray(value))for(const entry of value.slice(0,200))visitCommentEntries(entry,oid,visit,depth+1);
   else if(value&&typeof value==='object')visitCommentEntries(value,oid,visit,depth+1);
  }
 }
 function collect(data,oid=''){
  visitCommentEntries(data,oid,(entry,key)=>{
   const source=entry.content?.message;
   if(typeof source!=='string')return;
   originals.set(key,source);
   const tokens=new Set(Object.keys(entry.content.emote||{}));
   for(const token of source.match(/\[[^\]\n]{1,60}\]/g)||[])tokens.add(token);
   commentEmotes.set(key,tokens);
  });
 }
 const replayedComments=new Set(),pendingCommentLocales=new Map();
 function replayComments(url,data,oid){
  if(!enabled||!oid||!/^\/x\/v2\/reply\/(?:wbi\/)?(?:main|reply)$/.test(url.pathname))return;
  const client=clientOwnsPage();
  if(!client&&!nativeCommentsVisible()){
   const warmed=document.querySelector('.video-container-v1[data-mobile-panel=details] #commentapp bili-comments');
   if(document.hidden||!url.pathname.endsWith('/main')||warmed?.getAttribute('data-params')?.split(',')[1]!==oid)return;
   const startup=globalThis.BiliVideoStartup;
   if(startup?.waiting()){
    startup.playbackReady.then(()=>{if(warmed.isConnected)replayComments(url,data,oid);});
    return;
   }
  }
  if(client){
   const lane=clientContent(document.getElementById('bili-mobile-app')?.shadowRoot);
   if(![...lane?.querySelectorAll('.dynamic-comments:not([hidden]) bili-comments')||[]].some(widget=>widget.getAttribute('data-params')?.split(',')[1]===oid))return;
  }
  for(const key of ['x-bili-locale-json','w_rid','wts'])url.searchParams.delete(key);
  const base=url.href;
  if(replayedComments.has(base))return;
  replayedComments.add(base);
  if(replayedComments.size>200)replayedComments.delete(replayedComments.values().next().value);
  const keys=new Set();visitCommentEntries(data,oid,(_entry,key)=>keys.add(key));
  if(!keys.size)return;
  for(const locale of (isJapanese()?['zh','en']:['ja','en'])){
   const activeKeys=[...keys].map(key=>locale+':'+key);
   for(const key of activeKeys)pendingCommentLocales.set(key,(pendingCommentLocales.get(key)||0)+1);
   function finished(){
    for(const key of activeKeys){const remaining=pendingCommentLocales.get(key)-1;if(remaining)pendingCommentLocales.set(key,remaining);else pendingCommentLocales.delete(key);}
    schedule();
   }
   if(!request('comment-page-'+locale+':'+base,base,d=>locale==='zh'?collect(d,oid):collectTranslation(d,locale,oid),locale,true,finished))finished();
  }
 }
 function inspect(value,json){
  inspectFeed(value,json);
  try{
   const url=new URL(value,location.href);
   if(url.hostname!=='api.bilibili.com'||!/^\/x\/v2\/reply\/(?:wbi\/)?(?:main|reply)$/.test(url.pathname)||json.code!==0)return;
   const oid=safeCommentId(url.searchParams.get('oid'));
   collect(json.data,oid);
   try{const locale=JSON.parse(url.searchParams.get('x-bili-locale-json')||'{}').c_locale?.language;if(locale==='ja'||locale==='en')collectTranslation(json.data,locale,oid);}catch{}
   replayComments(url,json.data,oid);schedule();
  }catch{}
 }
 const translatedRequest=/\/(?:reply|web-dynamic)(?:\/|\?)/;
 window.fetch=function(...args){
  const input=args[0],url=typeof input==='string'?input:input?.url||input?.href;
  const response=nativeFetch.apply(this,args);
  if(!translatedRequest.test(url))return response;
  return response.then(res=>{res.clone().json().then(j=>inspect(url,j)).catch(()=>{});return res;});
 };
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send,urls=new WeakMap();
 XMLHttpRequest.prototype.open=function(method,url,...rest){
  const path=String(url);
  if(translatedRequest.test(path))urls.set(this,path);
  else urls.delete(this);
  return open.call(this,method,url,...rest);
 };
 XMLHttpRequest.prototype.send=function(...args){
  const url=urls.get(this);
  if(url)this.addEventListener('load',()=>{try{inspect(url,this.responseType==='json'?this.response:JSON.parse(this.responseText));}catch{}},{once:true});
  return send.apply(this,args);
 };
 function drain(){while(active<3&&(commentQueue.length||queue.length)){const job=commentQueue.shift()||queue.shift();active++;job().finally(()=>{active--;drain();});}}
 function request(id,url,onData,locale='zh',comment=false,done){
  if(jobs.has(id)||Date.now()<(retryAfter.get(id)||0))return false;
  jobs.set(id,true);
  const pending=comment?commentQueue:queue;
  pending.push(async()=>{
   try{
    const target=new URL(url,location.href);
    target.searchParams.set('x-bili-locale-json',JSON.stringify({c_locale:{language:locale,script:locale==='zh'?'Hans':undefined},always_translate:locale!=='zh'}));
    const signed=/^\/x\/v2\/reply\/wbi\/(main|reply)$/.test(target.pathname)?await window.__biliSignCommentUrl(target.href):target.href;
    const response=await nativeFetch(signed,{credentials:'include',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();if(data.code!==0)throw Error(data.message||'读取失败');
    onData(data.data);schedule();
   }catch{jobs.delete(id);retryAfter.set(id,Date.now()+30000);}
   finally{done?.();}
  });
  drain();return true;
 }
 function clientOwnsPage(){return document.documentElement.matches('[data-mobile-app-page],[data-mobile-app-active],[data-bili-mobile-me]');}
 function clientContent(root){return root?.host?.id==='bili-mobile-app'?root.querySelector('.page-lane:not([inert])'):root;}
 function visibleTranslationRoot(root){
  for(let host=root.host;host;host=host.getRootNode().host){
   if(!host.isConnected||host.hidden||host.closest('.page-lane[inert],.dynamic-comments[hidden]'))return false;
  }
  return true;
 }
 function watch(root){
  if(roots.has(root))return;
  root.addEventListener('scroll',schedule,{capture:true,passive:true});
  const observer=new MutationObserver(records=>{
   if(root===document){
    if(!commentSettingsWidget?.isConnected&&location.hostname==='www.bilibili.com'&&fontPage()==='video')bindCommentSettings();
    if(!uiReady)return;
   }
   if(visibleTranslationRoot(root)&&records.some(r=>r.attributeName==='data-server-rendered'||!r.target.closest?.('.bili-ja-zh-original,.bpx-player-container,.player-wrap')&&[...r.addedNodes,...r.removedNodes].some(n=>!n.matches?.('.bili-ja-zh-original'))))schedule();
  });
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  roots.set(root,observer);
 }
 function forgetDetachedRoots(){
  for(const [root,observer] of roots){
   if(!root.host||root.host.isConnected)continue;
   observer.disconnect();root.removeEventListener('scroll',schedule,true);roots.delete(root);
  }
 }
 function all(root,selector){const result=[...root.querySelectorAll(selector)];for(const host of root.querySelectorAll('bili-comments,bili-comment-thread-renderer,bili-comment-renderer,bili-comment-replies-renderer,bili-comment-reply-renderer'))if(host.shadowRoot){watch(host.shadowRoot);result.push(...all(host.shadowRoot,selector));}return result;}
 const desktopComments=matchMedia('(min-width:700px) and (orientation:landscape)');
 function nativeCommentsVisible(){
  return desktopComments.matches||document.querySelector('.video-container-v1')?.dataset.mobilePanel!=='details';
 }
 function commentRenderers(native=true){
  const client=document.getElementById('bili-mobile-app');
  const lane=!client?.hidden&&client?.dataset.feedView==='dynamic'&&!client.hasAttribute('data-hide-page-translations')?
   client.shadowRoot?.querySelector('.page-lane:not([inert])'):null;
  const selector='bili-comment-renderer,bili-comment-reply-renderer';
  const list=native&&nativeCommentsVisible()?all(document,selector):[];
  if(lane)for(const panel of lane.querySelectorAll('.dynamic-comments:not([hidden])'))list.push(...all(panel,selector));
  return list;
 }
 function titleDisplay(line){if(!line)return;const host=line.getRootNode().host,client=host?.id==='bili-mobile-app';const full=!client&&titleFull,lines=client?host.style.getPropertyValue('--bili-card-translation-lines')||'2':titleLines;const key=JSON.stringify([line.dataset.signature,full,lines,titleLabels]);if(line.dataset.titleDisplay===key)return;line.dataset.titleDisplay=key;for(const span of line.querySelectorAll(':scope > div[lang=ja] > span,:scope > div[lang=en] > span'))if(!span.dataset.titleHover){span.dataset.titleHover='1';let hovered=false,focused=false;const update=()=>{const clipped=(hovered||focused)&&(span.scrollHeight>span.clientHeight+1||span.scrollWidth>span.clientWidth+1),hint=span.dataset.kanaHint||'';if((hovered||focused)&&clipped)span.title=span.textContent;else if(hint)span.title=hint;else span.removeAttribute('title');};span.addEventListener('mouseenter',()=>{hovered=true;update();});span.addEventListener('mouseleave',()=>{hovered=false;update();});span.addEventListener('focus',()=>{focused=true;update();});span.addEventListener('blur',()=>{focused=false;update();});span.addEventListener('bili-kana-hint-change',update);}for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';for(const text of line.querySelectorAll(':scope > div > span')){text.style.display=full?'block':'-webkit-box';text.style.overflow=full?'visible':'hidden';text.style.setProperty('-webkit-box-orient','vertical');text.style.setProperty('-webkit-line-clamp',full?'unset':String(lines));text.dispatchEvent(new Event('bili-kana-hint-change'));}}

 function addBelow(target,original,id,earlyParent){if(!target||!original)return;const rawEnglish=withoutCommentEmotes(englishTexts.get(id),id),english=rawEnglish&&(sameContent(rawEnglish,original)||sameContent(rawEnglish,visibleText(target)))?null:rawEnglish,same=sameContent(visibleText(target),original),rawJapanese=withoutCommentEmotes(japaneseTexts.get(id),id),japanese=rawJapanese&&!sameContent(rawJapanese,original)&&!sameContent(rawJapanese,visibleText(target))?rawJapanese:null;let line=placedLines.get(target)||target.nextElementSibling;if(!line?.classList.contains('bili-ja-zh-original'))line=null;if(line&&!line.isConnected)line=null;if(!enabled||(same&&!english&&!japanese)){line?.remove();return;}if(!line){line=document.createElement('div');line.className='bili-ja-zh-original';line.style.cssText='display:block;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.92em;line-height:1.6;margin:5px 0 8px;padding:4px 0 4px 10px;border-left:2px solid #00aeec;color:var(--text2,#8293a4);font-weight:400;';if(earlyParent)earlyParent.append(line);else target.after(line);placedLines.set(target,line);}const signature=JSON.stringify([id,original,english,japanese,same]);if(line.dataset.signature===signature){if(id.endsWith(':title'))titleDisplay(line);else if(id.startsWith('dyn:')&&id.endsWith(':desc'))for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';return;}line.dataset.fontRegion=id.startsWith('comment:')||target.closest('#content-text,#contents')||target.getRootNode().host?.matches('bili-rich-text')?'comments':id.startsWith('dyn:')?'dynamic':target.closest('#reco_list,.recommend-list,.video-page-card-small')?'recommend':target.getRootNode().host?.id==='bili-mobile-app'?clientRegion(target.getRootNode()):fontPage();line.dataset.signature=signature;line.replaceChildren();for(const [label,text,lang] of [['中文原文',same?'':original,'zh-CN'],['日本語',japanese,'ja'],['English',english,'en']]){if(!text)continue;const row=document.createElement('div');row.lang=lang;row.style.marginTop='3px';const caption=document.createElement('small');caption.textContent=label;caption.style.cssText='display:block;font-size:10px;opacity:.7';const span=document.createElement('span');span.textContent=text;if(lang==='ja'&&!target.closest('.rcmd-tab .video-page-card-small'))bindKana(span,text);row.append(caption,span);line.append(row);}if(id.endsWith(':title'))titleDisplay(line);else if(id.startsWith('dyn:')&&id.endsWith(':desc'))for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';}
 function commentText(renderer){return renderer.shadowRoot?.querySelector('bili-rich-text')?.shadowRoot?.querySelector('#contents');}
 function resetComment(target){const state=commentLayouts.get(target);if(!state)return;state.control?.remove();target.style.cssText=state.style;state.wrapper.replaceWith(...state.wrapper.childNodes);commentLayouts.delete(target);}
 const commentMeasurement=document.createElement('canvas').getContext('2d');
 function layoutComment(target){
  if(!target)return;
  const line=placedLines.get(target);
  if(!line?.isConnected){resetComment(target);return;}
  let state=commentLayouts.get(target);
  if(!state){
   const wrapper=document.createElement('div');
   wrapper.className='bili-comment-languages';
   target.before(wrapper);
   state={wrapper,style:target.style.cssText};
   commentLayouts.set(target,state);
   wrapper.append(target,line);
  }
  const {wrapper}=state;
  const original=visibleText(target),identity=JSON.parse(line.dataset.signature)[0];
  if(state.identity!==identity||state.original!==original){state.identity=identity;state.original=original;state.expanded=false;}
  const rows=[...line.children],spans=rows.map(row=>row.querySelector('span'));
  const texts=[original,...spans.map(span=>span.textContent)];
  const width=wrapper.clientWidth,font=getComputedStyle(target).font,ja=isJapanese();
  const fontKeys=rows.map(row=>fontSize('comments',row.lang));
  const key=JSON.stringify([texts,width,font,fontKeys,state.expanded,foldLimit,ja]);
  if(state.layoutKey===key&&state.line===line)return;
  state.layoutKey=key;
  state.line=line;
  const order=lang=>lang==='zh-CN'?0:lang==='en'?1:2;
  const ctx=commentMeasurement;
  ctx.font=font;
  const needed=texts.reduce((sum,text)=>sum+ctx.measureText(text).width,0)+24*(texts.length-1);
  const short=texts.every(text=>text.length<=60&&!text.includes('\n'))&&needed<=width;
  wrapper.style.cssText='min-width:0;max-width:100%;';
  wrapper.style.display=short?'flex':'block';
  for(const caption of line.querySelectorAll('small'))caption.style.display='none';
  if(short){
   wrapper.style.flexWrap='wrap';
   wrapper.style.alignItems='baseline';
   wrapper.style.columnGap='16px';
   target.style.cssText=state.style+';display:block;flex:0 0 auto;width:auto;max-width:100%;margin:0;order:'+(ja?2:0)+';';
   line.style.cssText='display:contents;';
   for(const row of rows)row.style.cssText='display:block;min-width:0;margin:0;order:'+order(row.lang)+';';
   const items=[{el:target,order:ja?2:0},...rows.map(el=>({el,order:order(el.lang)}))].sort((a,b)=>a.order-b.order);
   for(const {el} of items.slice(1)){el.style.borderLeft='1px solid var(--text3,#777)';el.style.paddingLeft='10px';}
  }else{
   for(const row of rows)row.style.cssText='margin-top:3px;order:'+order(row.lang)+';';
   target.style.cssText=state.style;
   line.style.cssText='display:flex;flex-direction:column;gap:3px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.92em;line-height:1.6;margin:5px 0 8px;padding:4px 0 4px 10px;border-left:2px solid #00aeec;color:var(--text2,#8293a4);font-weight:400;';
  }
  applyTranslationFonts(line);
  foldComment(state,spans,short);
 }
 function foldComment(state,spans,short){
  for(const span of spans){
   span.style.display=short?'':'-webkit-box';
   span.style.overflow=short?'':'hidden';
   span.style.setProperty('-webkit-box-orient',short?'':'vertical');
   span.style.setProperty('-webkit-line-clamp',short?'':String(foldLimit));
  }
  const clipped=!short&&spans.some(span=>{
   const lineHeight=parseFloat(getComputedStyle(span).lineHeight);
   return span.scrollHeight-span.clientHeight>lineHeight/2;
  });
  if(state.expanded&&clipped){
   for(const span of spans){span.style.display='block';span.style.overflow='visible';span.style.removeProperty('-webkit-line-clamp');}
  }
  if(!clipped){state.control?.remove();state.control=null;return;}
  if(!state.control){
   const control=document.createElement('button');
   control.type='button';
   control.className='bili-translation-expand';
   control.style.cssText='display:block;border:0;background:none;color:#00aeec;padding:4px 0;margin:3px 0;font:inherit;cursor:pointer;';
   control.onclick=event=>{event.preventDefault();event.stopPropagation();state.expanded=!state.expanded;schedule();};
   state.control=control;
   state.wrapper.append(control);
  }
  const label=state.expanded?'收起译文':'展开完整译文';
  if(state.control.textContent!==label)state.control.textContent=label;
  state.control.setAttribute('aria-expanded',String(!!state.expanded));
 }
 function commentScope(el){
  const data=el.data,oid=commentOid(data),type=safeCommentId(data?.type);
  if(oid&&type)return {oid,type};
  for(let root=el.getRootNode();root?.host;root=root.host.getRootNode()){
   if(root.host.tagName!=='BILI-COMMENTS')continue;
   const [hostType,hostOid]=(root.host.getAttribute('data-params')||'').split(',');
   return {type:type||safeCommentId(hostType),oid:oid||safeCommentId(hostOid)};
  }
  return null;
 }
 function comments(native){
  for(const el of commentRenderers(native)){
   const data=el.data,scope=commentScope(el),id=commentId(data);
   if(!scope?.oid||!scope.type||!id)continue;
   const key=scope.oid+':'+id,rect=el.getBoundingClientRect();
   if(!rect.width||rect.bottom< -innerHeight*.5||rect.top>innerHeight*1.5)continue;
   if(!originals.has(key)&&typeof data.content?.message==='string')collect(data,scope.oid);
   const cached=originals.get(key),target=commentText(el);
   if(cached){
    if(target&&data.content?.message)target.dataset.biliBaseFull=data.content.message;
    addBelow(target,cached,key);layoutComment(target);
    requestCommentTranslation(scope,data,id,'en');
    if(!isJapanese())requestCommentTranslation(scope,data,id,'ja');
   }else{
    request('root:'+key,commentThreadURL(scope,data,id),d=>collect(d,scope.oid),'zh',true);
   }
  }
 }
 const titleCacheKey='bili-title-session-cache-v1',titleCache=new Map();let titleCacheTimer;try{const values=JSON.parse(sessionStorage.getItem(titleCacheKey)||'[]');for(const entry of values)if(entry&&/^BV[\w]+$/.test(entry.bv)&&Date.now()-entry.time<21600000&&entry.time<=Date.now()&&entry.zh?.title){titleCache.set(entry.bv,entry);videos.set(entry.bv,entry.zh);if(typeof entry.ja==='string')japaneseTexts.set(entry.bv+':title',entry.ja);if(typeof entry.en==='string')englishTexts.set(entry.bv+':title',entry.en);}}catch{};
 function cacheTitle(bv,locale,value){if(!value||typeof value.title!=='string'||value.title.length>1000)return;let entry=titleCache.get(bv)||{bv,time:Date.now()};entry.time=Date.now();if(locale==='zh')entry.zh={title:value.title,desc:''};else entry[locale]=value.title;titleCache.delete(bv);titleCache.set(bv,entry);while(titleCache.size>200)titleCache.delete(titleCache.keys().next().value);if(!titleCacheTimer)titleCacheTimer=setTimeout(()=>{titleCacheTimer=null;try{sessionStorage.setItem(titleCacheKey,JSON.stringify([...titleCache.values()]));}catch{}},500);}
 globalThis.BiliVideoStartup?.playbackReady.then(schedule);
 function videoData(bv,includeJapanese=!isJapanese()){if(globalThis.BiliVideoStartup?.waiting())return videos.get(bv);if(!videos.has(bv)&&enabled)request('video:'+bv,'https://api.bilibili.com/x/web-interface/view?bvid='+encodeURIComponent(bv),d=>{if(d.bvid===bv){videos.set(bv,{title:d.title,desc:d.desc});cacheTitle(bv,'zh',d);}});if(enabled&&includeJapanese&&!japaneseTexts.has(bv+':title'))request('video-ja:'+bv,'https://api.bilibili.com/x/web-interface/view?bvid='+encodeURIComponent(bv),d=>{if(d.bvid===bv){japaneseTexts.set(bv+':title',d.title);cacheTitle(bv,'ja',d);}},'ja');if(enabled&&!englishTexts.has(bv+':title'))request('video-en:'+bv,'https://api.bilibili.com/x/web-interface/view?bvid='+encodeURIComponent(bv),d=>{if(d.bvid===bv){englishTexts.set(bv+':title',d.title);englishTexts.set(bv+':desc',d.desc);cacheTitle(bv,'en',d);}},'en');return videos.get(bv);}
 const cardTranslations=new Map();
 function cardHidden(card){
  if(!card.isConnected||card.hidden||card.hasAttribute('data-bili-blocked-card')||card.querySelector('.blockedOverlay'))return true;
  const style=getComputedStyle(card);
  return style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||!card.getClientRects().length;
 }
 function syncCardTranslation(card,state){
  if(!card.isConnected||!state.line.isConnected){
   state.observer.disconnect();if(!card.isConnected)state.line.remove();cardTranslations.delete(card);return;
  }
  const display=cardHidden(card)?'none':'grid';
  if(state.line.style.display!==display)state.line.style.display=display;
 }
 function trackCardTranslation(card,line){
  let state=cardTranslations.get(card);
  if(state){if(state.line!==line){state.line=line;state.layout=null;}return state;}
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.target===card&&r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.('.blockedOverlay'))))syncCardTranslation(card,state);
  });
  observer.observe(card,{attributes:true,attributeFilter:['style','class','hidden','data-bili-blocked-card'],childList:true,subtree:true});
  state={observer,line,layout:null};cardTranslations.set(card,state);return state;
 }
 function layoutCard(card,title=card.querySelector('.bili-dyn-card-video__title')){
  const line=title&&placedLines.get(title);
  if(!line?.isConnected)return;
  const state=trackCardTranslation(card,line);
  if(line.previousElementSibling!==card)card.after(line);
  const key=line.dataset.signature;
  if(state.layout===key)return;
  state.layout=key;
  line.style.cssText='display:grid;gap:12px;padding:0;border:0;margin:6px 0 4px;min-width:0;max-width:100%;box-sizing:border-box;font-size:13px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text2,#8293a4);font-weight:400;';
  line.style.marginTop=(6-(parseFloat(getComputedStyle(card).marginBottom)||0))+'px';
  const rows=[...line.children],ja=rows.find(r=>r.lang==='ja'),en=rows.find(r=>r.lang==='en');
  line.style.gridTemplateColumns=ja&&en?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)';
  for(const row of rows){
   row.style.minWidth='0';row.style.marginTop='0';
   if(ja&&en)row.style.gridColumn=row===ja?'1':row===en?'2':'1 / -1';
  }
  if(ja&&en&&card.matches('.video-page-card-small')){en.style.borderLeft='1px solid #00aeec';en.style.paddingLeft='6px';}
 }
 const earlyHeadingLayout=matchMedia('(max-width:699px) and (orientation:portrait)');
 const canAnchorHeading=CSS.supports('position-anchor:--bili-video-heading')&&CSS.supports('width:anchor-size(width)');
 let earlyHeading=null;
 function videoHeading(early=false){
  const heading=document.querySelector('.video-info-container .video-info-title');
  const target=heading?.querySelector('h1.video-title');
  const container=heading?.parentElement;
  if(earlyHeading&&placedLines.get(target)!==earlyHeading){
   earlyHeading.remove();
   earlyHeading=null;
  }
  if(!target||!container)return;
  const bv=globalThis.BiliWatchLaterRoute?.matches()?BiliWatchLaterRoute.videoId():location.pathname.match(/\/(?:ja\/)?video\/(BV\w+)/)?.[1];
  const data=showVideoTitle&&bv?videoData(bv):null;
  if(!data){
   placedLines.get(target)?.remove();
   if(!early)container.classList.remove('bili-translated-video-heading');
   return;
  }
  addBelow(target,data.title,bv+':title',early?document.body:null);
  const line=placedLines.get(target);
  if(!early)container.classList.toggle('bili-translated-video-heading',!!line?.isConnected);
  if(!line?.isConnected)return;
  if(!line.classList.contains('bili-video-heading-translation')){
   line.classList.add('bili-video-heading-translation');
   line.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 8px;margin:3px 0 0;padding:0;border:0;font-size:.88em;line-height:1.35;color:var(--text2,#8293a4);font-weight:400;overflow-wrap:anywhere;';
  }
  line.toggleAttribute('data-bili-early-title',early);
  if(early){
   applyTranslationFonts(line);
   earlyHeading=line;
  }else{
   if(heading.nextElementSibling!==line)heading.after(line);
   earlyHeading=null;
  }
 }
 function primeVideoHeading(){
  const bv=location.pathname.match(/\/video\/(BV\w+)(?:\/|$)/)?.[1];
  if(!bv||!enabled||!showVideoTitle)return;
  const state=window.__INITIAL_STATE__?.videoData;
  if(nativeLocale()==='zh'&&state?.bvid===bv&&state.title&&!videos.has(bv))
   videos.set(bv,{title:state.title,desc:state.desc});
  videoData(bv);
 }
 syncStartupSpacing();
 document.addEventListener('bili-video-initial-state',primeVideoHeading,{once:true});
 document.addEventListener('DOMContentLoaded',primeVideoHeading,{once:true});
 function titles(){videoHeading();for(const card of document.querySelectorAll('a.bili-dyn-card-video[href*="/video/"]')){const id=card.href.match(/\/video\/(BV\w+)/)?.[1];if(!id)continue;const rect=card.getBoundingClientRect();if(!videos.has(id)&&(rect.top>innerHeight*2||rect.bottom< -innerHeight))continue;if(cardHidden(card))continue;const data=videoData(id);if(!data)continue;addBelow(card.querySelector('.bili-dyn-card-video__title'),data.title,id+':title');layoutCard(card);}}

 const nativeTitleSelector='.bili-video-card__info--tit,.bili-video-card__info--title,.video-page-card-small .title';
 const nearbyTitles=new Set(),observedTitles=new WeakSet();
 const titleObserver=new IntersectionObserver(entries=>{
  let changed=false;
  for(const {target,isIntersecting} of entries){
   if(isIntersecting&&!nearbyTitles.has(target)){nearbyTitles.add(target);changed=true;}
   else if(!isIntersecting)nearbyTitles.delete(target);
  }
  if(changed)schedule();
 },{rootMargin:'300px 0px'});
 function domesticCards(){
  for(const target of document.querySelectorAll(nativeTitleSelector))if(!observedTitles.has(target)){
   observedTitles.add(target);titleObserver.observe(target);
  }
  for(const target of nearbyTitles){
   if(!target.isConnected){titleObserver.unobserve(target);observedTitles.delete(target);nearbyTitles.delete(target);continue;}
   const link=target.closest('a[href*="/video/"]')||target.querySelector('a[href*="/video/"]'),bv=link?.href.match(/\/video\/(BV\w+)/)?.[1];
   if(!bv)continue;
   const card=target.closest('.video-page-card-small,.bili-video-card');
   if(card?.hasAttribute('data-bili-blocked-card'))continue;
   const data=videoData(bv);
   if(data){addBelow(target,data.title,bv+':title');if(card?.matches('.video-page-card-small'))layoutCard(card,target);}
  }
 }
 function collectTranslation(data,locale,oid){
  const texts=locale==='ja'?japaneseTexts:englishTexts;
  visitCommentEntries(data,oid,(entry,key)=>{
   const text=entry.translated_content?.message;
   if(typeof text==='string'&&normalize(text)!==normalize(entry.content?.message))texts.set(key,text);
  });
 }
 function commentThreadURL(scope,data,id){
  const root=safeCommentId(data.root_str)||safeCommentId(data.root)||id;
  return 'https://api.bilibili.com/x/v2/reply/reply?'+new URLSearchParams({type:scope.type,oid:scope.oid,root,pn:1,ps:20});
 }
 function requestCommentTranslation(scope,data,id,locale){
  const key=scope.oid+':'+id,texts=locale==='ja'?japaneseTexts:englishTexts;
  if(texts.has(key)||pendingCommentLocales.has(locale+':'+key))return;
  const url=commentThreadURL(scope,data,id);
  request('root-'+locale+':'+url,url,d=>{collectTranslation(d,locale,scope.oid);if(!texts.has(key))texts.set(key,null);},locale,true);
 }
 function storeFeed(item,locale){if(!item?.id_str||!item.modules)return;const id=item.id_str;let entry=feedVersions.get(id);if(!entry){entry={};feedVersions.set(id,entry);}entry[locale]=item;if(locale==='ja'){const text=item.modules?.module_dynamic?.desc?.text||item.modules?.module_dynamic?.major?.opus?.summary?.text;if(text)japaneseTexts.set('dyn:'+id+':desc',text);}if(locale==='en'){const text=item.modules?.module_dynamic?.desc?.text||item.modules?.module_dynamic?.major?.opus?.summary?.text;if(text)englishTexts.set('dyn:'+id+':desc',text);}const archive=item.modules?.module_dynamic?.major?.archive;if(archive?.bvid){if(locale==='ja')japaneseTexts.set(archive.bvid+':title',archive.title);if(locale==='zh')videos.set(archive.bvid,{title:archive.title,desc:archive.desc});if(locale==='en'){const zh=videos.get(archive.bvid);englishTexts.set(archive.bvid+':title',normalize(archive.title)!==normalize(zh?.title)?archive.title:null);englishTexts.set(archive.bvid+':desc',normalize(archive.desc)!==normalize(zh?.desc)?archive.desc:null);}}if(item.orig)storeFeed(item.orig,locale);}
 function replayFeed(url){if(!enabled)return;let u;try{u=new URL(url,location.href);if(u.hostname!=='api.bilibili.com'||!/^\/x\/polymer\/web-dynamic\/v1\/(feed\/all|feed\/space|detail)$/.test(u.pathname))return;}catch{return;}u.searchParams.delete('x-bili-locale-json');const base=u.href;if(feedRequests.has(base))return;feedRequests.add(base);for(const lang of (isJapanese()?['zh','en']:['zh','ja','en']))request('feed-'+lang+':'+base,base,d=>{for(const item of d.items||[d.item].filter(Boolean))storeFeed(item,lang);},lang);}
 function inspectFeed(url,json){try{const u=new URL(url,location.href);if(!u.pathname.includes('/web-dynamic/')||json.code!==0)return;replayFeed(url);}catch{}}
 function dynamicPosts(){for(const node of document.querySelectorAll('.bili-dyn-item')){const view=node.__vue__?.data||node.__vue__?.$props?.data;if(!view?.id_str)continue;const versions=feedVersions.get(view.id_str);if(!versions?.zh){const rect=node.getBoundingClientRect();if(rect.top<innerHeight*2&&rect.bottom> -innerHeight)replayFeed('https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id='+encodeURIComponent(view.id_str));continue;}const pair=(container,zh,en,id)=>{const target=container?.querySelector('.bili-rich-text__content');const original=zh?.modules?.module_dynamic?.desc?.text;const nativeItem=id===view.id_str?view:view.orig;if(target&&nativeItem?.modules?.module_dynamic?.desc?.text)target.dataset.biliBaseFull=nativeItem.modules.module_dynamic.desc.text;const japanese=feedVersions.get(id)?.ja?.modules?.module_dynamic?.desc?.text;if(japanese)japaneseTexts.set('dyn:'+id+':desc',japanese);if(en?.modules?.module_dynamic?.desc?.text)englishTexts.set('dyn:'+id+':desc',en.modules.module_dynamic.desc.text);addBelow(target,original,'dyn:'+id+':desc');};const zh=versions.zh,en=versions.en;const body=node.querySelector('.bili-dyn-content');if(view.orig){pair(body?.querySelector('.bili-dyn-content__forw__desc'),zh,en,view.id_str);pair(body?.querySelector('.bili-dyn-content__orig__desc'),zh.orig,en?.orig,view.orig.id_str);}else pair(body?.querySelector('.bili-dyn-content__orig__desc'),zh,en,view.id_str);}}

 const compactCardSheet=new CSSStyleSheet();
 compactCardSheet.replaceSync(`
  [data-bili-compact-video-title]{white-space:normal;overflow-wrap:anywhere}
  [data-bili-compact-video-title]+.bili-ja-zh-original{
   display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 calc(5px * var(--u,1))!important;
   padding:0 var(--bili-card-title-inset,0)!important;border:0!important;
   margin:calc(3px * var(--u,1)) 0!important;white-space:normal!important
  }
  [data-bili-compact-video-title]+.bili-ja-zh-original>div{
   grid-row:1;min-width:0;margin:0!important;font-size:calc(10px * var(--u,1));line-height:1.25!important
  }
  [data-bili-compact-video-title]+.bili-ja-zh-original>[lang=ja]{grid-column:1}
  [data-bili-compact-video-title]+.bili-ja-zh-original:has(>[lang=ja])>[lang=en]{grid-column:2;padding-inline-start:calc(5px * var(--u,1));border-inline-start:1px solid #ffffff20}
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=ja]))>[lang=en],
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=en]))>[lang=ja]{grid-column:1/-1}
  [data-bili-compact-video-title]+.bili-ja-zh-original>:not([lang=ja],[lang=en]),
  [data-bili-compact-video-title]+.bili-ja-zh-original small,
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=ja],>[lang=en])){display:none!important}
  [data-bili-compact-video-title]+.bili-ja-zh-original>div>span{
   display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:var(--bili-card-translation-lines,2)!important;
   overflow:hidden!important;overflow-wrap:anywhere
  }
 `);
 // Client cards live in shadow roots instead of Bilibili's Vue DOM.
 function clientTexts(){for(const name of ['bili-mobile-app','bili-mobile-me']){const host=document.getElementById(name),root=host?.shadowRoot;if(!root)continue;if(!root.adoptedStyleSheets.includes(compactCardSheet))root.adoptedStyleSheets=[...root.adoptedStyleSheets,compactCardSheet];watch(root);if(host.hidden||host.hasAttribute('data-hide-page-translations'))continue;
  const scope=clientContent(root);
  if(!scope)continue;
  for(const target of scope.querySelectorAll('[data-bili-video]')){
   const bv=target.dataset.biliVideo;
   if(!/^BV[0-9A-Za-z]+$/.test(bv))continue;
   const rect=target.getBoundingClientRect();
   if(rect.bottom<0||rect.top>innerHeight*1.4||!rect.width)continue;
   const feedTitle=target.dataset.biliFeedTitle;
   const compact=feedTitle===undefined||host.dataset.homeTitle==='compact';
   target.toggleAttribute('data-bili-compact-video-title',compact);
   const data=videoData(bv,compact||!isJapanese());
   if(compact&&data?.title)target.lang='zh-CN';
   else if(!compact&&target.lang)target.removeAttribute('lang');
   const title=compact&&data?.title?data.title:feedTitle;
   if(title!==undefined&&target.dataset.biliBaseFull!==title){
    target.dataset.biliBaseFull=title;
    target.textContent=title;
   }
   if(data)addBelow(target,data.title,bv+':title');
  }
  for(const target of scope.querySelectorAll('[data-bili-dynamic]')){const id=target.dataset.biliDynamic;if(!/^\d{1,30}$/.test(id))continue;const rect=target.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight*1.4||!rect.width)continue;const versions=feedVersions.get(id);if(enabled&&(!versions?.zh||!versions?.ja||!versions?.en))replayFeed('https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id='+id+'&features=itemOpusStyle,opusBigCover');const original=versions?.zh?.modules?.module_dynamic?.desc?.text||versions?.zh?.modules?.module_dynamic?.major?.opus?.summary?.text;if(original)addBelow(target,original,'dyn:'+id+':desc');}
 }}
 function translationSettings(){return {enabled,lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle};}
 document.addEventListener('bili-web-translation-change',event=>{let value;try{value=JSON.parse(event.detail);}catch{return;}if(typeof value.enabled==='boolean')enabled=value.enabled;if(typeof value.full==='boolean')titleFull=value.full;if(typeof value.labels==='boolean')titleLabels=value.labels;if(typeof value.videoTitle==='boolean')showVideoTitle=value.videoTitle;if(titleVisibilityInput)titleVisibilityInput.checked=showVideoTitle;if(Number.isInteger(value.lines)&&value.lines>=1&&value.lines<=20)titleLines=value.lines;try{localStorage.setItem(key,String(enabled));localStorage.setItem('bili-title-display',JSON.stringify({lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle,explicitLines:true}));}catch{}const toggle=document.getElementById('bili-ja-zh-toggle');if(toggle)toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';for(const [id,value] of [['bili-title-full',titleFull],['bili-title-labels',titleLabels]]){const input=document.getElementById(id);if(input)input.checked=value;}const lines=document.getElementById('bili-title-lines');if(lines){lines.value=String(titleLines);lines.disabled=titleFull;}document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();});
 // Observe scrolling inside client panels; document scrolling never sees these events.
 for(const name of ['bili-mobile-app','bili-mobile-me']){const root=document.getElementById(name)?.shadowRoot;if(root)watch(root);}
 document.addEventListener('bili-web-translation-refresh',schedule);
 document.addEventListener('bili-web-colors-changed',schedule);
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('resize',schedule,{passive:true});schedule();
 function render(){
  renderTimer=null;
  if(document.hidden)return;
  forgetDetachedRoots();
  if(!enabled){
   for(const name of ['bili-mobile-app','bili-mobile-me'])
    document.getElementById(name)?.shadowRoot?.querySelectorAll('.bili-ja-zh-original').forEach(e=>e.remove());
  }
  const hydrating=/\/video\//.test(location.pathname)&&document.querySelector('#app[data-server-rendered]');
  if(!uiReady||!document.body||hydrating){
   if(hydrating&&document.body&&enabled&&showVideoTitle&&!titleFull&&nativeLocale()==='zh'&&canAnchorHeading&&earlyHeadingLayout.matches)
    videoHeading(true);
   else if(earlyHeading){earlyHeading.remove();earlyHeading=null;}
   clientTexts();
   return;
  }
  for(const [card,state] of cardTranslations)
   if(!card.isConnected||!state.line.isConnected)syncCardTranslation(card,state);
  if(!enabled){
   earlyHeading=null;
   document.querySelectorAll('.bili-translated-video-heading').forEach(e=>e.classList.remove('bili-translated-video-heading'));
   for(const renderer of commentRenderers(!clientOwnsPage())){
    const target=commentText(renderer);
    if(target){resetComment(target);placedLines.get(target)?.remove();}
   }
   for(const root of roots.keys())root.querySelectorAll('.bili-ja-zh-original').forEach(e=>e.remove());
   applyNativeFonts();
   return;
  }
  const ownPage=clientOwnsPage();
  comments(!ownPage);
  clientTexts();
  if(!ownPage){dynamicPosts();titles();domesticCards();}
  applyPageFonts();
 }
 function schedule(){
  if(!document.hidden&&!renderTimer)renderTimer=setTimeout(()=>{syncStartupSpacing();render();},180);
 }
 let legacyCommentLimit,videoCommentLimit,commentSettingsWidget,commentSettingsStyles;
 function commentLimitField(id){
  const input=document.createElement('input');
  if(id)input.id=id;
  input.type='number';
  input.min='1';
  input.max='100';
  input.value=String(foldLimit);
  input.setAttribute('aria-label','评论译文行数');
  input.style.width='64px';
  input.onchange=()=>{
   const value=input.valueAsNumber;
   if(Number.isInteger(value)&&value>=1&&value<=100){
    foldLimit=value;
    try{localStorage.setItem(commentLinesKey,String(value));}catch{}
    for(const renderer of commentRenderers(!clientOwnsPage())){const state=commentLayouts.get(commentText(renderer));if(state)state.expanded=false;}
    schedule();
   }
   input.value=String(foldLimit);
   if(legacyCommentLimit)legacyCommentLimit.value=String(foldLimit);
   if(videoCommentLimit)videoCommentLimit.value=String(foldLimit);
  };
  return input;
 }
 const commentHeaderObserver=new MutationObserver(syncCommentSettings);
 function bindCommentSettings(){
  const widget=document.querySelector('#commentapp bili-comments');
  if(widget===commentSettingsWidget)return;
  commentSettingsWidget=widget;
  videoCommentLimit=null;
  commentHeaderObserver.disconnect();
  if(!widget)return;
  if(widget.shadowRoot)syncCommentSettings();
  else void customElements.whenDefined('bili-comments').then(()=>{
   if(commentSettingsWidget===widget)syncCommentSettings();
  });
 }
 function syncCommentSettings(){
  const root=commentSettingsWidget?.shadowRoot;
  if(!root||!commentSettingsWidget.isConnected)return;
  commentHeaderObserver.disconnect();
  commentHeaderObserver.observe(root,{childList:true});
  const slot=root.querySelector('#header');
  if(!slot)return;
  commentHeaderObserver.observe(slot,{childList:true,subtree:true});
  const shadow=slot.querySelector('bili-comments-header-renderer')?.shadowRoot;
  if(!shadow)return;
  commentHeaderObserver.observe(shadow,{childList:true,subtree:true});
  const row=shadow.querySelector('#navbar');
  if(!row||row.querySelector('#bili-mobile-comment-settings'))return;
  if(!commentSettingsStyles){
   commentSettingsStyles=new CSSStyleSheet();
   commentSettingsStyles.replaceSync(`
    #navbar:has(> #bili-mobile-comment-settings){position:relative}
    #bili-mobile-comment-settings{position:absolute;inset-inline-end:10px;inset-block-start:50%;transform:translateY(-50%);z-index:2;color:var(--text2,#91a4ae);font:13px system-ui;white-space:nowrap}
    #bili-mobile-comment-settings > summary{list-style:none;cursor:pointer;padding:5px 0;touch-action:manipulation}
    #bili-mobile-comment-settings > summary::-webkit-details-marker{display:none}
    #bili-mobile-comment-settings > label{position:absolute;inset-inline-end:0;inset-block-start:calc(100% + 5px);display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line_regular,#3b4850);border-radius:8px;background:var(--graph_bg_regular,#20292f);color:var(--text1,#ebf0f4)}
    #bili-mobile-comment-settings:not([open]) > label{display:none}
    #bili-mobile-comment-settings input{font-size:16px}
    @media (min-width:700px) and (orientation:landscape){#bili-mobile-comment-settings{display:none}}
   `);
  }
  if(!shadow.adoptedStyleSheets.includes(commentSettingsStyles))shadow.adoptedStyleSheets=[...shadow.adoptedStyleSheets,commentSettingsStyles];
  const settings=document.createElement('details');
  settings.id='bili-mobile-comment-settings';
  const summary=document.createElement('summary');
  summary.textContent='评论设置';
  const label=document.createElement('label');
  label.textContent='每种译文默认行数';
  videoCommentLimit=commentLimitField();
  label.append(videoCommentLimit);
  settings.append(summary,label);
  row.append(settings);
 }
 if(location.hostname==='www.bilibili.com'&&fontPage()==='video'){
  watch(document);
  bindCommentSettings();
 }
 function boot(){if(!document.body||document.documentElement.hasAttribute('data-bili-private-chat'))return;uiReady=true;watch(document);for(const entry of performance.getEntriesByType('resource'))replayFeed(entry.name);if(document.documentElement.hasAttribute('data-mobile-app-page')){schedule();return;}const headingStyle=document.createElement('style');headingStyle.textContent='.video-info-container.bili-translated-video-heading{height:auto!important;box-sizing:border-box}.bili-video-heading-translation>[lang=zh-CN]{grid-column:1/-1}.bili-video-heading-translation>[lang=ja]{grid-column:1}.bili-video-heading-translation>[lang=en]{grid-column:2}.bili-video-heading-translation>div{min-width:0;margin:0!important}';document.head.append(headingStyle);const toggle=document.createElement('button');toggle.id='bili-ja-zh-toggle';toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';toggle.style.cssText='position:fixed;right:18px;bottom:18px;z-index:2147483645;border:1px solid #00aeec;border-radius:20px;padding:8px 14px;background:#152536;color:#dff5ff;cursor:pointer;font:13px system-ui';toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem(key,String(enabled));}catch{}toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();};document.body.append(toggle);const settings=document.createElement('details');settings.id='bili-translation-settings';settings.style.cssText='position:fixed;right:18px;bottom:62px;z-index:2147483645;background:#152536;color:#dff5ff;border:1px solid #456;padding:7px 10px;border-radius:8px;font:13px system-ui;';const summary=document.createElement('summary');summary.textContent='翻译设置';summary.style.cursor='pointer';const label=document.createElement('label');label.textContent='评论译文行数';label.style.cssText='display:block;margin-top:10px;';legacyCommentLimit=commentLimitField('bili-translation-fold-limit');label.append(legacyCommentLimit);settings.append(summary,label);const fullLabel=document.createElement('label');fullLabel.style.cssText='display:block;margin-top:10px;';const full=document.createElement('input');full.id='bili-title-full';full.type='checkbox';full.checked=titleFull;fullLabel.append(full,' 标题译文显示全文');const countLabel=document.createElement('label');countLabel.style.cssText='display:block;margin-top:8px;';countLabel.textContent='省略时保留行数：';const count=document.createElement('input');count.id='bili-title-lines';count.type='number';count.min='1';count.max='20';count.value=String(titleLines);count.disabled=titleFull;count.style.width='54px';countLabel.append(count);const labelsLabel=document.createElement('label');labelsLabel.style.cssText='display:block;margin-top:8px;';const labels=document.createElement('input');labels.id='bili-title-labels';labels.type='checkbox';labels.checked=titleLabels;labelsLabel.append(labels,' 显示标题和动态语言标签');const saveTitle=()=>{try{localStorage.setItem('bili-title-display',JSON.stringify({lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle,explicitLines:true}));}catch{}document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();};full.onchange=()=>{titleFull=full.checked;count.disabled=titleFull;saveTitle();};count.onchange=()=>{const value=Number(count.value);if(Number.isInteger(value)&&value>=1&&value<=20){titleLines=value;saveTitle();}else count.value=String(titleLines);};labels.onchange=()=>{titleLabels=labels.checked;saveTitle();}; function buildFontGroup({id,title,previewId,regions,samples}){
  const group=document.createElement('fieldset');
  group.id=id;
  group.className='bili-font-card';
  const legend=document.createElement('legend');
  legend.textContent=title;
  group.append(legend);
  const region=document.createElement('select');
  region.setAttribute('aria-label','字号区域');
  for(const key of regions)region.append(new Option(fontPages[key],key));
  region.value=regions.includes(fontPage())?fontPage():regions[0];
  if(regions.length>1)group.append(region);
  const preview=document.createElement('div');
  preview.id=previewId;preview.className='bili-font-preview';
  preview.setAttribute('aria-label',title+'字号预览');
  preview.style.display='grid';preview.style.lineHeight='1.12';
  group.append(preview);
  const spacing=document.createElement('label'),gap=document.createElement('input');
  spacing.className='bili-font-range-gap';
  gap.id=id+'-gap';gap.type='range';gap.min='0';gap.max='24';gap.step='1';
  gap.setAttribute('aria-label',title+'分行间距');
  spacing.append('分行间距',gap);
  const paintGap=()=>{preview.style.rowGap=lineGap(region.value)+'px';};
  gap.oninput=()=>{
   lineGaps[region.value+':gap']=gap.valueAsNumber;
   paintGap();schedule();
  };
  gap.onchange=()=>saveFontSetting(region.value+':gap',lineGap(region.value));
  const rows=new Map(),previewRows=new Map();
  for(const [index,[lang,,sample]] of fontSamples.entries()){
   const text=document.createElement('div');text.lang=lang;text.textContent=samples?.[index]||sample;
   previewRows.set(lang,text);preview.append(text);
  }
  function paint(){
   const key=region.value;
   gap.value=String(lineGap(key));
   paintGap();
   for(const [page,fields] of rows)fields.hidden=page!==key;
   for(const [lang,text] of previewRows){
    const size=fontSize(key,lang);
    text.style.fontSize=size+'px';
    const input=fontInputs.get(key+':'+lang);
    if(input)input.dataset.defaultSize=String(size);
   }
  }
  for(const key of regions){
   const fields=document.createElement('div');fields.className='bili-font-pixel-fields';rows.set(key,fields);
   for(const [lang,language] of fontSamples){
    const row=document.createElement('label'),input=document.createElement('input'),storageKey=key+':'+lang;
    input.type='number';input.min='9';input.max='48';input.step='1';input.placeholder='默认';
    input.value=languageFonts[storageKey]??'';
    input.dataset.fontPage=key;input.dataset.fontLanguage=lang;
    input.setAttribute('aria-label',fontPages[key]+language+'字号');
    fontInputs.set(storageKey,input);
    input.oninput=()=>{if(validFont(input.valueAsNumber))previewRows.get(lang).style.fontSize=input.valueAsNumber+'px';};
    input.onchange=()=>{
     const value=input.value===''?null:input.valueAsNumber;
     if(value!==null&&!validFont(value)){input.value=languageFonts[storageKey]??'';paint();return;}
     loadFonts({[storageKey]:value});
     saveFontSetting(storageKey,value);
     paint();schedule();
    };
    row.append(language,input);fields.append(row);
   }
   group.append(fields);
  }
  group.append(spacing);
  region.onchange=paint;
  paint();
  return {group,paint};
 }
 const commentFonts=buildFontGroup({id:'bili-comment-font-settings',title:'评论区',previewId:'bili-comment-font-preview',regions:['comments'],samples:['这段解释很清楚。','この説明はわかりやすい。','That explains it well.']});
 const pageFonts=buildFontGroup({id:'bili-page-font-settings',title:'网页文字',previewId:'bili-page-font-preview',regions:Object.keys(fontPages).filter(key=>key!=='comments')});
 refreshFontPreview=()=>{commentFonts.paint();pageFonts.paint();};

 const visibilityLabel=document.createElement('label');
 visibilityLabel.style.cssText='display:block;margin-top:8px';
 titleVisibilityInput=document.createElement('input');
 titleVisibilityInput.type='checkbox';titleVisibilityInput.checked=showVideoTitle;
 titleVisibilityInput.onchange=()=>{showVideoTitle=titleVisibilityInput.checked;saveTitle();};
 visibilityLabel.append(titleVisibilityInput,' 显示视频标题译文');
 settings.append(visibilityLabel,commentFonts.group,pageFonts.group,fullLabel,countLabel,labelsLabel);document.body.append(settings);document.dispatchEvent(new Event('bili-web-language-controls-ready'));schedule();}
 // Wait for the native Vue apps to hydrate before adding siblings to server-rendered nodes.
 const start=()=>setTimeout(boot,1800);if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
})();

