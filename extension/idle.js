if(["www.bilibili.com"].includes(location.hostname)){try{
// Shared by the page scripts and the extension's gesture handler.
(()=>{
 function matches(pathname=location.pathname){
  return /^\/(?:zh-Hans\/|ja\/|en\/)?list\/watchlater\/?$/.test(pathname);
 }
 function videoId(){
  if(!matches())return '';
  const queryId=new URLSearchParams(location.search).get('bvid')||'';
  const titleLink=document.querySelector('.video-info-container h1.video-title a.video-title-href[href]');
  const titleId=titleLink?.pathname.match(/^\/(?:zh-Hans\/|ja\/|en\/)?video\/(BV[A-Za-z0-9]+)(?:\/|$)/)?.[1]||'';
  if(!/^BV[A-Za-z0-9]+$/.test(queryId))return titleId;
  // During a list switch, the address may update before the previous heading is replaced.
  return titleId&&titleId!==queryId?'':queryId;
 }
 globalThis.BiliWatchLaterRoute={matches,videoId};
})();

;
(function(root){
 function parse(text){
  if(text.trim().startsWith('{')){const j=JSON.parse(text);return (j.body||[]).map(x=>({start:x.from,end:x.to,text:x.content}));}
  const time=s=>s.trim().replace(',','.').split(':').reduce((a,v)=>a*60+Number(v),0);
  return text.replace(/\r/g,'').split(/\n\s*\n/).flatMap(block=>{const lines=block.split('\n'),i=lines.findIndex(x=>x.includes('-->'));if(i<0)return [];const [a,b]=lines[i].split('-->');return [{start:time(a),end:time(b.trim().split(/\s/)[0]),text:lines.slice(i+1).join('\n')}];}).filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end));
 }
 function route(ctx,source,side){const mono=ctx.createGain();mono.channelCount=1;mono.channelCountMode='explicit';source.connect(mono);const merger=ctx.createChannelMerger(2);mono.connect(merger,0,side);merger.connect(ctx.destination);return mono;}
 function levels(master,muted,left,right){const clamp=v=>Math.max(0,Math.min(1,Number(v)||0)),m=muted?0:clamp(master);return [m*clamp(left),m*clamp(right)];}
 const api={parse,route,levels};root.BiliDual=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

;
(() => {
  if (document.documentElement.hasAttribute('data-mobile-app-page') || document.getElementById('bili-dual-native') ||
      (!/\/video\//.test(location.pathname)&&!globalThis.BiliWatchLaterRoute?.matches())) return;

  const host = document.createElement('div');
  host.id = 'bili-dual-native';
  const ui = host.attachShadow({mode:'open'});
  ui.innerHTML = `<style>
    :host{font:13px system-ui;color:#ecf4ff}
    section{position:fixed;right:18px;bottom:18px;width:300px;padding:16px;background:#142638;border:1px solid #71e3c355;border-radius:12px;z-index:2147483647;max-height:65vh;overflow:auto}
    [hidden]{display:none!important}label{display:block;margin:8px 0}input[type=range]{width:100%}
    button{background:#71e3c3;color:#10202a;border:0;padding:7px;border-radius:6px;cursor:pointer}
    small{display:block;color:#a9bfd2;line-height:1.6}h3{margin:0 0 8px}select{width:100%}
    #launcher{position:fixed;right:18px;bottom:18px;z-index:2147483647;box-shadow:0 4px 20px #0005}
    :host-context(.bili-mobile-web) #launcher{display:none!important}
  </style>
  <section hidden><div><button type="button" id="collapse" aria-label="收起字幕与声音面板">收起面板 ▾</button></div>
  <h3>字幕与声音</h3></section>
  <button type="button" id="launcher">字幕与声音</button>`;

  const section = ui.querySelector('section');
  const launcher = ui.querySelector('#launcher');
  function collapse(value) {
    section.hidden = value;
    launcher.hidden = !value;
  }
  ui.querySelector('#collapse').onclick = () => collapse(true);
  launcher.onclick = () => collapse(false);
  document.addEventListener('pointerdown', event => {
    if (section.hidden) return;
    const path = event.composedPath();
    if (path.includes(section) || path.includes(launcher) || path.some(node=>node.id==='bili-panel-backdrop') ||
        path.some(node => node.id === 'bili-language-player-button' || node.id === 'bili-mobile-video-settings')) return;
    collapse(true);
  }, true);
  document.addEventListener('fullscreenchange', () => {
    if (!host.dataset.playerIntegrated) (document.fullscreenElement || document.documentElement).append(host);
  });
  document.documentElement.append(host);
})();

(()=>{
 const host=document.getElementById('bili-dual-native');if(!host||host.dataset.tray)return;host.dataset.tray='1';const ui=host.shadowRoot,section=ui.querySelector('section'),key='bili-dual-subtitle-tray-v5';let config={centered:true,selected:['zh','en'],positions:{single:{},multi:{},merged:{}}};try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved?.selected&&Array.isArray(saved.selected))config={...config,...saved,positions:{single:{},multi:{},merged:{},...saved.positions}};}catch{}
 config.selected=[...new Set(config.selected.filter(x=>typeof x==='string'&&/^[\w-]{1,30}$/.test(x)))];const save=()=>{try{localStorage.setItem(key,JSON.stringify(config));localStorage.setItem('bili-subtitle-author-positions-v1',JSON.stringify(authorPositions));}catch{}};let authorPositions={};try{const saved=JSON.parse(localStorage.getItem('bili-subtitle-author-positions-v1')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))authorPositions=saved;}catch{}let currentAuthor='',authorPage='';// Keep the user's default size from builds that stored it in the old subtitle panel.
 let defaultFont=26;
 try {
  const preferences=JSON.parse(localStorage.getItem('bili-dual-preferences-v4'));
  const oldFont=preferences
   ? preferences.layouts?.[preferences.mode==='single'?'single':'dual']?.font
   : JSON.parse(localStorage.getItem('bili-dual-native-v2'))?.font;
  if(Number(oldFont)>0)defaultFont=Number(oldFont);
 } catch {}
 const authorKey=()=>currentAuthor||'video:'+(location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||location.pathname);
 const authorStyle=()=>authorPositions[authorKey()]||{};
 const styleFor=()=>({...config.style,...authorStyle()});
 const languageFonts=()=>({...config.style?.fonts,...authorStyle().fonts});
 const subtitleFont=language=>languageFonts()[language.split('-')[0]]||styleFor().font||defaultFont;
 const gapKey='bili-video-subtitle-line-gap';
 const validGap=value=>Number.isInteger(value)&&value>=0&&value<=24;
 let lineGap=Number(localStorage.getItem(gapKey));
 if(!validGap(lineGap))lineGap=0;
 globalThis.BiliSubtitleFonts={
  size:subtitleFont,
  set(language,value){editAuthor({fonts:{...authorStyle().fonts,[language]:value}});refreshStyle();},
  gap:()=>lineGap,
  setGap(value){
   if(!validGap(value))return;
   lineGap=value;
   overlay.style.setProperty('--bili-subtitle-line-gap',value+'px');
   invalidateCaptionLayout();
   localStorage.setItem(gapKey,String(value));
  }
 };
 const centered=()=>styleFor().centered??(config.centered!==false);
 const positionFor=(mode,language)=>authorStyle()[mode]?.[language]||config.positions[mode]?.[language];
 function editAuthor(changes){authorPositions[authorKey()]={...authorStyle(),...changes};save();invalidateCaptionLayout();}
 const norm=s=>s.replace(/^ai-/,'');
 const labels={zh:'中文',en:'English',ja:'日本語'};const tray=document.createElement('div');tray.innerHTML='<style>.language-bar{display:flex;flex-wrap:wrap;gap:7px;min-height:42px;margin:8px 0;padding:10px;border:1px dashed #79c9b8;border-radius:9px;background:#091825}.language-chip{display:flex;align-items:center;gap:5px;cursor:grab}.language-chip button{padding:3px 6px}.tray-note{font-size:12px;color:#a9bfd2}</style><h4>字幕语言</h4><small id="tray-count">正在读取本片字幕…</small><div id="language-pool" class="language-bar" aria-label="可用字幕语言"></div><b>已开启字幕（拖入开启，拖动排序）</b><div id="language-selected" class="language-bar" aria-label="已开启字幕"></div><p class="tray-note">拖回上方或点 × 关闭。也可以点击语言添加。组合会自动保存。</p><small id="tray-status"></small><button id="tray-retry" hidden>重试字幕加载</button>';section.querySelector('h3').after(tray);
 const centerLabel=document.createElement('label'),centerSwitch=document.createElement('input');centerSwitch.type='checkbox';centerSwitch.id='subtitle-centered';centerSwitch.checked=centered();centerLabel.append(centerSwitch,' 字幕水平居中（拖动时只调整高度）');tray.append(centerLabel);centerSwitch.onchange=()=>{editAuthor({centered:centerSwitch.checked});};
 const mergeLabel=document.createElement('label'),mergeSwitch=document.createElement('input');
 mergeSwitch.type='checkbox';mergeSwitch.id='subtitle-merge-ja-en';mergeSwitch.checked=config.mergeJaEn!==false;
 mergeLabel.append(mergeSwitch,' 合并日英字幕');tray.append(mergeLabel);
 mergeSwitch.onchange=()=>{config.mergeJaEn=mergeSwitch.checked;save();invalidateCaptionLayout();};
 const reset=document.createElement('button');
 reset.type='button';reset.textContent='重置字幕位置';
 reset.onclick=resetSubtitlePositions;
 const saveDefault=document.createElement('button');
 saveDefault.type='button';saveDefault.textContent='保存为默认字幕样式';
 const scopeLabel=document.createElement('small');scopeLabel.setAttribute('role','status');
 tray.append(reset,saveDefault,scopeLabel);
 function refreshStyle(){
  centerSwitch.checked=centered();
  scopeLabel.textContent=currentAuthor?(authorPositions[currentAuthor]?'当前使用此 UP 主的字幕设置':'当前使用默认字幕样式'):'字幕设置会在识别到 UP 主后关联';
  document.dispatchEvent(new Event('bili-dual-caption-style-changed'));
 }
 saveDefault.onclick=()=>{
  const style=authorStyle();
  config.style={centered:centered(),font:styleFor().font||defaultFont,fonts:languageFonts()};
  config.positions={single:{...config.positions.single,...style.single},multi:{...config.positions.multi,...style.multi},merged:{...config.positions.merged,...style.merged}};
  save();
  scopeLabel.textContent='默认字幕样式已保存';
 };
 const $=s=>tray.querySelector(s),pool=$('#language-pool'),selected=$('#language-selected');let catalog=[],bodies=new Map(),requested=new Set(),errors=new Map(),page=location.pathname,subtitleRoute=location.pathname+'?p='+(new URL(location.href).searchParams.get('p')||'1'),subtitleMedia='',dragLanguage=null;
 const overlay=document.createElement('div');overlay.id='bili-dual-subtitle-overlay';overlay.hidden=true;overlay.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:25;overflow:hidden';const shadow=overlay.attachShadow({mode:'open'});shadow.innerHTML=`
  <style>
   .cue,.cue-backdrop{position:absolute;box-sizing:border-box;transform:translate(-50%,-50%);text-align:center;max-width:90%;width:max-content;white-space:pre-line;overflow-wrap:anywhere;padding:.15em .38em;border-radius:.2em;line-height:1.12;font-family:system-ui}
   .cue{color:var(--bili-subtitle-text-color,white);text-shadow:0 1px 3px #000;pointer-events:none;touch-action:none;user-select:none}
   /* CSS follows each cue's real center, including shifted and rotated cues.
      Only the merged parent has a handle; avoid separate child hit areas. */
   .cue::after{content:"";position:absolute;inset-block:0;left:50%;transform:translateX(-50%);width:min(60%,clamp(38px,32%,64px));pointer-events:auto;touch-action:none;cursor:move}
   .cue-group > .cue::after{content:none}
   [lang=zh]{--bili-subtitle-text-color:var(--bili-color-subtitle-zh)}
   [lang=ja]{--bili-subtitle-text-color:var(--bili-color-subtitle-ja)}
   [lang=en]{--bili-subtitle-text-color:var(--bili-color-subtitle-en)}
   #subtitle-review [lang]{color:var(--bili-subtitle-text-color,inherit)}
   /* Composite the opaque shapes together, then apply the original #0008 alpha once. */
   #cue-backdrops{position:absolute;inset:0;opacity:calc(8 / 15);pointer-events:none;user-select:none}
   .cue-backdrop{background:black;color:transparent}
   .cue-backdrop::before{content:attr(data-text)}
   .cue-group{display:grid;row-gap:var(--bili-subtitle-line-gap,0px)}
   .cue-group > .cue{position:static;transform:none;width:auto;max-width:none!important;padding:0;overflow-wrap:anywhere;min-width:0}
   .cue[hidden],.cue-backdrop[hidden]{display:none}
  </style>
  <div id="cue-backdrops" aria-hidden="true"></div>
 `;
 const backdropLayer=shadow.getElementById('cue-backdrops'),nodes=new Map();const hideNative=document.createElement('style');document.documentElement.append(hideNative);
 const mergedPair={node:document.createElement('div'),backdrop:document.createElement('div')};
 mergedPair.node.className='cue cue-group';mergedPair.backdrop.className='cue-backdrop';
 mergedPair.node.hidden=mergedPair.backdrop.hidden=true;
 shadow.append(mergedPair.node);backdropLayer.append(mergedPair.backdrop);
 overlay.style.setProperty('--bili-subtitle-line-gap',lineGap+'px');
 // A subtitle drag owns its release and generated click, even across Shadow DOM.
 let activeSubtitleDrag=null,subtitleRelease=null;
 const stopSubtitleInput=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
 document.addEventListener('pointerdown',()=>{subtitleRelease=null;},true);
 for(const type of ['pointermove','pointerup','pointercancel'])document.addEventListener(type,e=>{
  const drag=activeSubtitleDrag;if(!drag||e.pointerId!==drag.pointerId)return;
  stopSubtitleInput(e);if(type==='pointermove')drag.move(e);else drag.up(e);
 },true);
 for(const type of ['mousedown','mouseup','click','dblclick'])document.addEventListener(type,e=>{
  const onSubtitle=e.composedPath().includes(overlay)&&!e.composedPath().includes(review),release=subtitleRelease;
  const releasedHere=release&&performance.now()<release.until&&Math.abs(e.clientX-release.x)<5&&Math.abs(e.clientY-release.y)<5&&(e.pointerId==null||e.pointerId===release.pointerId);
  if(onSubtitle||releasedHere)stopSubtitleInput(e);
 },true);
 let pictureOffset=0,pictureFraction=1,sideways=false;
 function placeOverlay(video){
  if(globalThis.BiliVideoHydration?.pending())return false;
  const portrait=video.videoWidth>0&&video.videoHeight>video.videoWidth;
  const parent=(portrait&&video.closest('.bpx-player-video-area'))||video.parentElement;
  if(!parent)return false;
  if(video!==observingVideo||parent!==observingParent){
   geometryObserver.disconnect();geometryObserver.observe(video);
   if(parent!==video)geometryObserver.observe(parent);
   observingVideo=video;observingParent=parent;
  }
  if(getComputedStyle(parent).position==='static')parent.style.position='relative';
  if(overlay.parentElement!==parent)parent.append(overlay);
  const vr=video.getBoundingClientRect(),pr=parent.getBoundingClientRect();
  sideways=Boolean(video.closest('[data-bili-fast-full].bpx-player-container'))&&
   document.documentElement.hasAttribute('data-bili-fast-landscape')&&matchMedia('(orientation: portrait)').matches;
  // Project the rotated bounding boxes back into the player's layout axes.
  const parentWidth=sideways?pr.height:pr.width,parentHeight=sideways?pr.width:pr.height;
  const videoWidth=sideways?vr.height:vr.width,videoHeight=sideways?vr.width:vr.height;
  const videoLeft=sideways?vr.top-pr.top:vr.left-pr.left;
  const videoTop=sideways?pr.right-vr.right:vr.top-pr.top;
  const scaleX=parentWidth/(parent.offsetWidth||parentWidth)||1;
  const scaleY=parentHeight/(parent.offsetHeight||parentHeight)||1;
  let width=videoWidth,height=videoHeight;
  const fit=getComputedStyle(video).objectFit;
  if(video.videoWidth&&video.videoHeight&&fit!=='fill'&&fit!=='cover'){
   const ratio=Math.min(width/scaleX/video.videoWidth,height/scaleY/video.videoHeight);
   width=video.videoWidth*ratio*scaleX;height=video.videoHeight*ratio*scaleY;
  }
  const pictureLeft=videoLeft+(videoWidth-width)/2;
  const expand=portrait&&parentWidth>width&&pictureLeft>=-1&&pictureLeft+width<=parentWidth+1;
  const overlayLeft=expand?0:pictureLeft;
  const overlayWidth=expand?parentWidth:width;
  pictureOffset=overlayWidth?(pictureLeft-overlayLeft)/overlayWidth:0;
  pictureFraction=overlayWidth?width/overlayWidth:1;
  const rightBar=(overlayWidth-(pictureLeft-overlayLeft)-width)/scaleX;
  const reviewSpace=rightBar-(overlayWidth/scaleX)*.02-12;
  const reviewWidth=expand&&reviewSpace>=220?Math.min(reviewSpace,640)+'px':'min(90%, max(220px, 34%))';
  if(overlay.style.getPropertyValue('--subtitle-review-width')!==reviewWidth){
   overlay.style.setProperty('--subtitle-review-width',reviewWidth);
  }
  const fontScale=portrait?(height/scaleY)/450:(width/scaleX)/800;
  overlay.dataset.fontScale=String(Number.isFinite(fontScale)&&fontScale>0?fontScale:1);
  Object.assign(overlay.style,{
   inset:'auto',
   left:overlayLeft/scaleX+'px',
   top:(videoTop+(videoHeight-height)/2)/scaleY+'px',
   width:overlayWidth/scaleX+'px',
   height:height/scaleY+'px'
  });
  return true;
 }
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 function placeCue({node,backdrop},pos){
  const pictureStart=pictureOffset*100,pictureEnd=pictureStart+pictureFraction*100;
  const maxWidth=pictureFraction*90+'%';
  for(const el of [node,backdrop])el.style.maxWidth=maxWidth;
  const halfWidth=node.offsetWidth/(overlay.clientWidth||1)*50;
  const halfHeight=Math.min(50,node.offsetHeight/(overlay.clientHeight||1)*50);
  const x=clamp(pictureStart+(centered()?50:pos.x)*pictureFraction,pictureStart+halfWidth,pictureEnd-halfWidth);
  const y=clamp(pos.y,halfHeight,100-halfHeight);
  for(const el of [node,backdrop]){
   el.style.left=x+'%';
   el.style.top=y+'%';
  }
  if(node===mergedPair.node){
   backdrop.style.width=node.offsetWidth+'px';
   backdrop.style.height=node.offsetHeight+'px';
  }
 }
 let reviewPrefs={opacity:75,seconds:5};try{const v=JSON.parse(localStorage.getItem('bili-subtitle-review-v1')||'{}');if(Number.isFinite(v.opacity))reviewPrefs.opacity=Math.max(10,Math.min(100,v.opacity));if(Number.isFinite(v.seconds))reviewPrefs.seconds=Math.max(1,Math.min(60,v.seconds));}catch{}
 const review=document.createElement('aside');review.id='subtitle-review';review.hidden=true;review.style.cssText='position:absolute;right:2%;top:8%;width:var(--subtitle-review-width,34%);max-height:76%;overflow:auto;overflow-wrap:anywhere;box-sizing:border-box;padding:13px;border:1px solid #486073;border-radius:12px;color:#edf4fb;box-shadow:0 12px 32px #0006;font:clamp(12px,1.25vw,19px)/1.5 Inter,system-ui;pointer-events:auto;touch-action:none;user-select:text;z-index:2';shadow.append(review);
 const reviewStyle=document.createElement('style');reviewStyle.textContent='#subtitle-review[hidden]{display:none}#subtitle-review button{background:#17232f;color:#edf4fb;border:1px solid #405365;border-radius:7px;padding:3px 8px;cursor:pointer;font:inherit}#subtitle-review .near{opacity:.55;margin:8px 0;font-size:.85em}#subtitle-review .current{border-left:2px solid #83ebce;background:#0c141e55;border-radius:0 7px 7px 0;padding:5px 9px;margin:10px 0}#subtitle-review :is(.near,.current){display:grid;row-gap:var(--bili-subtitle-line-gap,0px)}#subtitle-review .review-kana{display:block;background:none;border:0;padding:0;text-align:left;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;color:inherit}#subtitle-review .review-kana:hover{text-decoration:underline dotted}';shadow.append(reviewStyle);
 const reviewSettings=document.createElement('fieldset');reviewSettings.style.cssText='border:1px solid #ffffff30;border-radius:6px;margin:10px 0;padding:8px';reviewSettings.innerHTML='<legend>字幕回看</legend><small>点字幕正中间回看，按住中间拖动调整位置；两侧保留视频手势。</small><label>面板不透明度 <input id="review-opacity" type="range" min="10" max="100" step="5"><output id="review-opacity-value"></output></label><label>无操作隐藏（秒）<input id="review-seconds" type="number" min="1" max="60" step="1" style="width:55px"></label>';tray.append(reviewSettings);
 let reviewTime=0,reviewTimer=null,reviewHeld=false,reviewStamp=-1,reviewRows;
 const timelines=new Map();
 const trackCues=l=>bodies.get(item(l)?.language);
 function cueSpans(cues,index){
  const first=cues[index],spans=[];
  for(let end=index;end<cues.length&&end<index+3;end++){
   if(end>index&&cues[end].from-cues[end-1].to>.55)break;
   spans.push({from:first.from,to:cues[end].to,count:end-index+1});
  }
  return spans;
 }
 function matchSpans(left,right){
  let best=null;
  for(const a of left)for(const b of right){
   if(a.count>1&&b.count>1)continue;
   const span=Math.max(a.to,b.to)-Math.min(a.from,b.from);
   const shared=Math.min(a.to,b.to)-Math.max(a.from,b.from);
   const startGap=Math.abs(a.from-b.from),endGap=Math.abs(a.to-b.to);
   const tolerance=Math.min(.85,Math.max(.35,span*.25));
   if(shared<=0||shared/span<.55||startGap>tolerance||endGap>tolerance)continue;
   const score=(startGap+endGap)/span+(a.count+b.count-2)*.08;
   if(!best||score<best.score)best={a,b,score};
  }
  return best;
 }
 function mergeCues(groups,cues,language){
  const result=[];
  let i=0,j=0;
  while(i<groups.length&&j<cues.length){
   const a=groups[i],b=cues[j];
   const match=matchSpans(cueSpans(groups,i),cueSpans(cues,j));
   if(!match){
    if(a.from<=b.from){result.push(a);i++;}
    else{result.push({from:b.from,to:b.to,texts:{[language]:b.content}});j++;}
    continue;
   }
   const texts={};
   for(const group of groups.slice(i,i+match.a.count)){
    for(const [lang,content] of Object.entries(group.texts))texts[lang]=texts[lang]?texts[lang]+'\n'+content:content;
   }
   texts[language]=cues.slice(j,j+match.b.count).map(cue=>cue.content).join('\n');
   // Use the reference track's outer boundaries for all matched translations.
   result.push({from:match.a.from,to:match.a.to,texts});
   i+=match.a.count;j+=match.b.count;
  }
  return result.concat(groups.slice(i),cues.slice(j).map(c=>({from:c.from,to:c.to,texts:{[language]:c.content}}))).sort((a,b)=>a.from-b.from);
 }
 function timelineFor(languages){
  const order=['zh','en','ja',...languages.filter(l=>!['zh','en','ja'].includes(l))].filter(l=>languages.includes(l));
  const key=order.join(','),tracks=order.map(trackCues),cached=timelines.get(key);
  if(cached&&tracks.every((track,i)=>track===cached.tracks[i]))return cached;
  let rows=[];
  for(let i=0;i<order.length;i++)if(tracks[i]?.length)rows=mergeCues(rows,tracks[i],order[i]);
  let maxEnd=0;
  for(const row of rows){maxEnd=Math.max(maxEnd,row.to);row.maxEnd=maxEnd;}
  const timeline={tracks,rows};
  timelines.set(key,timeline);
  return timeline;
 }
 const reviewTimeline=()=>timelineFor(['en','ja']);
 function subtitleTexts(rows,time){
  let lo=0,hi=rows.length;
  while(lo<hi){
   const middle=(lo+hi)>>1;
   if(rows[middle].from<=time)lo=middle+1;
   else hi=middle;
  }
  const texts={};
  for(let i=lo-1;i>=0&&rows[i].maxEnd>time;i--){
   if(rows[i].to<=time)continue;
   for(const [language,text] of Object.entries(rows[i].texts))texts[language]=texts[language]?text+'\n'+texts[language]:text;
  }
  return texts;
 }
 function armReview(){clearTimeout(reviewTimer);if(!reviewHeld)reviewTimer=setTimeout(()=>{if(review.querySelector('.review-kana[aria-busy=true]'))armReview();else review.hidden=true;},reviewPrefs.seconds*1000);}
 function reviewIndex(cues){let i=cues.findIndex(c=>c.to>reviewTime);return i<0?Math.max(0,cues.length-1):i;}
 function reviewJapanese(element,text){
  const button=document.createElement('button');
  button.type='button';
  button.className='review-kana';
  button.textContent=text;
  button.title='点击显示假名，再点恢复';
  button.setAttribute('aria-pressed','false');
  button.addEventListener('pointerdown',()=>{void BiliKana.annotate(text).catch(()=>{});},{once:true});
  let annotated=null,busy=false;
  button.onclick=async event=>{
   if((event.detail&&reviewGestureMoved)||busy)return;
   armReview();
   if(button.getAttribute('aria-pressed')==='true'){
    button.textContent=text;
    button.setAttribute('aria-pressed','false');
    button.title='点击显示假名，再点恢复';
    return;
   }
   busy=true;
   button.setAttribute('aria-busy','true');
   try{
    annotated??=await BiliKana.annotate(text);
    if(!button.isConnected||review.hidden)return;
    button.textContent=annotated;
    button.setAttribute('aria-pressed','true');
    button.title='点击恢复原文';
    armReview();
   }catch{
    button.title='假名加载失败，点击重试';
   }finally{
    busy=false;
    button.removeAttribute('aria-busy');
   }
  };
  element.append(button);
 }
 function paintReview(){review.style.background='rgba(16,25,35,'+reviewPrefs.opacity/100+')';const {rows:cues}=reviewTimeline(),i=reviewIndex(cues);if(cues===reviewRows&&i===reviewStamp)return;reviewRows=cues;reviewStamp=i;review.replaceChildren();const head=document.createElement('div');head.style.cssText='display:flex;justify-content:space-between;align-items:center';const title=document.createElement('span');title.textContent='字幕回看';const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','关闭字幕回看');close.onclick=()=>{review.hidden=true;};head.append(title,close);review.append(head);if(!cues.length){const msg=document.createElement('p');msg.textContent='正在读取本片英日字幕…';review.append(msg);return;}for(const n of [i-1,i,i+1]){if(!cues[n])continue;const row=document.createElement('div');row.className=n===i?'current':'near';row.dataset.index=n;for(const l of ['en','ja']){if(!item(l))continue;const text=cues[n].texts[l],el=document.createElement('div');el.lang=l;if(l==='ja'&&/[\u3400-\u9fff々]/u.test(text))reviewJapanese(el,text);else el.textContent=text||'（此时没有对应字幕）';row.append(el);}review.append(row);}const foot=document.createElement('div');foot.style.cssText='display:flex;justify-content:space-between';for(const [label,delta]of [['上一句',-1],['下一句',1]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>stepReview(delta);foot.append(b);}review.append(foot);}
 function stepReview(delta){const {rows:cues}=reviewTimeline();if(cues.length){const i=Math.max(0,Math.min(cues.length-1,reviewIndex(cues)+delta));reviewTime=cues[i].from+.001;paintReview();}armReview();}
 function openReview(){reviewTime=document.querySelector('video')?.currentTime||0;reviewStamp=-1;review.hidden=false;for(const l of ['en','ja']){const it=item(l);if(it?.url&&!requested.has(it.language)){requested.add(it.language);document.dispatchEvent(new CustomEvent('bili-dual-load-subtitle',{detail:JSON.stringify({page:location.pathname,language:it.language})}));}}paintReview();armReview();}
 for(const [id,key]of [['review-opacity','opacity'],['review-seconds','seconds']]){const input=ui.querySelector('#'+id);input.value=reviewPrefs[key];input.oninput=()=>{const n=Number(input.value);if(!Number.isFinite(n))return;reviewPrefs[key]=Math.max(key==='opacity'?10:1,Math.min(key==='opacity'?100:60,n));ui.querySelector('#review-opacity-value').textContent=reviewPrefs.opacity+'%';try{localStorage.setItem('bili-subtitle-review-v1',JSON.stringify(reviewPrefs));}catch{}paintReview();if(!review.hidden)armReview();};}ui.querySelector('#review-opacity-value').textContent=reviewPrefs.opacity+'%';
 review.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();if(e.deltaY)stepReview(e.deltaY>0?1:-1);},{passive:false});
 let reviewDrag=null,reviewGestureMoved=false;
 review.addEventListener('pointerdown',e=>{
  e.stopPropagation();
  reviewHeld=true;
  reviewGestureMoved=false;
  clearTimeout(reviewTimer);
  const button=e.target.closest('button');
  if(e.button!==0||(button&&!button.matches('.review-kana')))return;
  reviewDrag={id:e.pointerId,x:e.clientX,startY:e.clientY,y:e.clientY};
  if(!button)review.setPointerCapture(e.pointerId);
 });
 review.addEventListener('pointermove',e=>{
  if(reviewDrag?.id===e.pointerId){
   if(Math.hypot(e.clientX-reviewDrag.x,e.clientY-reviewDrag.startY)>5)reviewGestureMoved=true;
   if(Math.abs(e.clientY-reviewDrag.y)>30){
    if(!review.hasPointerCapture(e.pointerId))review.setPointerCapture(e.pointerId);
    stepReview(e.clientY>reviewDrag.y?1:-1);
    reviewDrag.y=e.clientY;
   }
  }
  armReview();
 });
 function endReviewDrag(){
  reviewDrag=null;
  reviewHeld=false;
  armReview();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])review.addEventListener(type,e=>{
  e.stopPropagation();
  endReviewDrag();
 });
 review.addEventListener('pointerleave',e=>{if(!review.hasPointerCapture(e.pointerId))endReviewDrag();});
 for(const type of ['click','dblclick','contextmenu'])review.addEventListener(type,e=>e.stopPropagation());
 review.addEventListener('pointerenter',armReview);


 const available=()=>config.selected.filter(l=>catalog.some(x=>norm(x.language)===l));
 function item(l){return catalog.find(x=>norm(x.language)===l&&!x.language.startsWith('ai-'))||catalog.find(x=>norm(x.language)===l);}
 function select(l){if(!config.selected.includes(l)){config.selected.push(l);save();draw();}}
 function remove(l){config.selected=config.selected.filter(x=>x!==l);save();draw();}
 function draw(){pool.replaceChildren();selected.replaceChildren();const langs=[...new Set(catalog.map(x=>norm(x.language)))];$('#tray-count').textContent=`本片共 ${langs.length} 种字幕 · 已选 ${available().length} 种`;
 for(const l of langs){const b=document.createElement('button');b.textContent=labels[l]||item(l)?.label||l;b.draggable=true;b.className='language-chip';b.dataset.language=l;b.onclick=()=>select(l);b.ondragstart=e=>{dragLanguage=l;e.dataTransfer.setData('text/plain',l);};pool.append(b);}
 for(const l of config.selected){const chip=document.createElement('span');chip.className='language-chip';chip.draggable=true;chip.dataset.language=l;chip.style.opacity=langs.includes(l)?'1':'.5';const label=document.createElement('span');label.textContent=(labels[l]||l)+(langs.includes(l)?'':'（本片暂无）');const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','移除'+(labels[l]||l));close.onclick=()=>remove(l);chip.append(label,close);chip.ondragstart=e=>{dragLanguage=l;e.dataTransfer.setData('text/plain',l);};chip.ondragover=e=>e.preventDefault();chip.ondrop=e=>{e.preventDefault();e.stopPropagation();const source=e.dataTransfer.getData('text/plain')||dragLanguage;if(!source||source===l)return;config.selected=config.selected.filter(x=>x!==source);config.selected.splice(config.selected.indexOf(l),0,source);save();draw();};selected.append(chip);}
 if(!config.selected.length){const t=document.createElement('small');t.textContent='拖入语言开启字幕';selected.append(t);}request();
 }
 selected.ondragover=pool.ondragover=e=>e.preventDefault();selected.ondrop=e=>{e.preventDefault();const l=e.dataTransfer.getData('text/plain')||dragLanguage;if(l&&catalog.some(x=>norm(x.language)===l))select(l);};pool.ondrop=e=>{e.preventDefault();const l=e.dataTransfer.getData('text/plain')||dragLanguage;if(l)remove(l);};
 function request(){for(const l of available()){const s=item(l);if(!s?.url||requested.has(s.language))continue;requested.add(s.language);document.dispatchEvent(new CustomEvent('bili-dual-load-subtitle',{detail:JSON.stringify({page:location.pathname,language:s.language})}));}}
 $('#tray-retry').onclick=()=>{requested.clear();errors.clear();request();};
 const visibleLanguages=()=>available().filter(language=>nodes.get(language)?.node.hidden===false);
 const positionMode=langs=>langs.length>1?'multi':'single';
 function mergedLanguages(langs){
  if(!mergeSwitch.checked)return [];
  const candidates=langs.filter(lang=>/^(en|ja)(-|$)/.test(lang));
  return candidates.some(lang=>/^ja(?:-|$)/.test(lang))&&candidates.some(lang=>/^en(?:-|$)/.test(lang))?candidates:[];
 }
 function resetSubtitlePositions(){const visible=visibleLanguages(),mode=mergedLanguages(available()).length?'merged':positionMode(visible.length?visible:available());const entry=authorPositions[authorKey()];if(entry)delete entry[mode];save();invalidateCaptionLayout();}
 function resetSubtitleSession(){page=location.pathname;subtitleRoute=location.pathname+'?p='+(new URL(location.href).searchParams.get('p')||'1');catalog=[];bodies.clear();timelines.clear();requested.clear();errors.clear();review.hidden=true;mergedPair.node.hidden=mergedPair.backdrop.hidden=true;for(const pair of nodes.values())setCueText(pair,'');draw();}
 document.addEventListener('bili-dual-data',e=>{try{const m=JSON.parse(e.detail);if(m.page!==location.pathname)return;const routeNow=location.pathname+'?p='+(new URL(location.href).searchParams.get('p')||'1');if(m.route&&m.route!==routeNow)return;if(subtitleRoute!==routeNow)resetSubtitleSession();if(m.type==='media-reset'){subtitleMedia='';resetSubtitleSession();}if(m.type==='media'&&m.mediaKey&&subtitleMedia!==m.mediaKey){subtitleMedia=m.mediaKey;resetSubtitleSession();}if(m.type==='media-reset'){currentAuthor='';authorPage='';refreshStyle();}if(m.type==='media'){const id=String(m.data.ownerId||'');const fallback='video:'+(location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||location.pathname);if(/^\d+$/.test(id)){
 const pending=authorPositions[fallback],previous=authorPositions[id]||{};
 if(pending){authorPositions[id]={...previous,...pending,single:{...previous.single,...pending.single},multi:{...previous.multi,...pending.multi},merged:{...previous.merged,...pending.merged}};delete authorPositions[fallback];save();}
 currentAuthor=id;
 }else if(authorPage!==location.pathname)currentAuthor='';
 authorPage=location.pathname;refreshStyle();}if(m.type==='subtitles'){catalog=m.data.filter(x=>typeof x.language==='string');draw();}if(m.type==='subtitle-body'){const cues=m.data.body.filter(x=>Number.isFinite(x.from)&&Number.isFinite(x.to)&&x.to>x.from&&typeof x.content==='string').sort((a,b)=>a.from-b.from);bodies.set(m.data.language,cues);errors.delete(m.data.language);}if(m.type==='subtitle-error')errors.set(m.data.language,m.data.message);}catch{}});
 function setCueText({node,backdrop},text){
  if(node.textContent===text&&node.hidden===!text)return false;
  node.textContent=text;
  backdrop.dataset.text=text;
  node.hidden=backdrop.hidden=!text;
  return true;
 }
 function positionNode(l){
  let pair=nodes.get(l);
  if(!pair){
   const node=document.createElement('div'),backdrop=document.createElement('div');
   node.className='cue';
   node.dataset.language=l;
   node.lang=norm(l).split('-')[0];
   backdrop.className='cue-backdrop';
   node.hidden=backdrop.hidden=true;
   backdropLayer.append(backdrop);
   shadow.append(node);
   pair={node,backdrop};
   nodes.set(l,pair);
   bindCueDrag(pair,l,()=>positionMode(visibleLanguages()));
  }
  const fontSize=(subtitleFont(norm(l))*(Number(overlay.dataset.fontScale)||1))+'px';
  if(pair.node.style.fontSize!==fontSize)pair.node.style.fontSize=pair.backdrop.style.fontSize=fontSize;
  return pair;
 }
 function bindCueDrag(pair,l,modeFor){
  const {node}=pair;
  node.onpointerdown=e=>{
   if(e.button!==0||e.isPrimary===false||activeSubtitleDrag||node.parentElement===mergedPair.node)return;
   const box=overlay.getBoundingClientRect(),rotated=sideways;
   const width=(rotated?box.height:box.width)*pictureFraction;
   const height=rotated?box.width:box.height;
   if(!width||!height)return;
   const startX=e.clientX,startY=e.clientY;
   const startLeft=(parseFloat(node.style.left)-pictureOffset*100)/pictureFraction;
   const startTop=parseFloat(node.style.top);
   const mode=modeFor();
   const ownerAtStart=currentAuthor,routeAtStart=location.pathname+location.search;
   let moved=false;
   node.setPointerCapture(e.pointerId);
   e.preventDefault();e.stopPropagation();
   const move=e=>{
    const dx=e.clientX-startX,dy=e.clientY-startY;
    if(Math.hypot(dx,dy)>5)moved=true;
    if(!moved||ownerAtStart!==currentAuthor||routeAtStart!==location.pathname+location.search)return;
    const pos={
     x:centered()?(positionFor(mode,l)?.x??50):clamp(startLeft+(rotated?dy:dx)/width*100,0,100),
     y:clamp(startTop+(rotated?-dx:dy)/height*100,0,100)
    };
    editAuthor({[mode]:{...authorStyle()[mode],[l]:pos}});
    placeCue(pair,pos);
   };
   const up=e=>{
    node.removeEventListener('lostpointercapture',up);
    activeSubtitleDrag=null;
    if(e.type==='pointerup'){
     if(!moved&&Math.hypot(e.clientX-startX,e.clientY-startY)<=5)openReview();
     subtitleRelease={pointerId:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+500};
    }
   };
   activeSubtitleDrag={pointerId:e.pointerId,move,up};
   node.addEventListener('lostpointercapture',up);
  };
 }
 bindCueDrag(mergedPair,'ja-en',()=> 'merged');
 function cueUnits(langs){
  const merged=mergedLanguages(langs);
  const visible=langs.filter(lang=>nodes.get(lang)?.node.hidden===false);
  const {node,backdrop}=mergedPair;
  for(const [lang,pair] of nodes){
   if(!merged.includes(lang)&&pair.node.parentNode===node){shadow.append(pair.node);pair.backdrop.hidden=pair.node.hidden;}
  }
  let previous=null;
  for(const lang of merged){
   const pair=nodes.get(lang);
   const next=previous?previous.nextElementSibling:node.firstElementChild;
   if(next!==pair.node)node.insertBefore(pair.node,next);
   pair.backdrop.hidden=true;
   previous=pair.node;
  }
  node.hidden=backdrop.hidden=!merged.some(lang=>visible.includes(lang));
  return langs.flatMap(lang=>merged.includes(lang)?
   lang===merged[0]&&!node.hidden?[{pair:mergedPair,language:'ja-en',mode:'merged'}]:[]:
   visible.includes(lang)?[{pair:nodes.get(lang),language:lang,mode:positionMode(visible)}]:[]);
 }
 function stackCues(langs){
  const units=cueUnits(langs),height=overlay.clientHeight;
  if(!height)return;
  let center=height*.88,belowHeight=0;
  for(const [offset,{pair,language,mode}] of units.reverse().entries()){
   const position=positionFor(mode,language);
   // Measure wrapping at the final horizontal position.
   placeCue(pair,position||{x:50,y:center/height*100});
   const cueHeight=pair.node.offsetHeight;
   if(offset)center-=lineGap+(cueHeight+belowHeight)/2;
   if(!position&&offset)placeCue(pair,{x:50,y:center/height*100});
   belowHeight=cueHeight;
  }
 }
 let captionVideo=null,observingVideo,observingParent,layoutDirty=true,geometryDirty=true,previousLanguages='';
 let observedRoute=location.pathname+location.search;
 function invalidateCaptionLayout(){geometryDirty=true;layoutDirty=true;}
 const geometryObserver=new ResizeObserver(invalidateCaptionLayout);
 document.addEventListener('bili-dual-caption-style-changed',invalidateCaptionLayout);
 document.addEventListener('fullscreenchange',invalidateCaptionLayout);
 window.addEventListener('resize',invalidateCaptionLayout,{passive:true});
 for(const event of ['loadedmetadata','resize'])document.addEventListener(event,e=>{
  if(e.target.matches?.('.bpx-player-container video')&&e.target!==captionVideo)captionVideo=null;
  if(e.target.tagName==='VIDEO')invalidateCaptionLayout();
 },true);
 new MutationObserver(invalidateCaptionLayout).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-bili-fast-full','data-bili-fast-landscape','data-screen']});
 hideNative.textContent='.bpx-player-subtitle-wrap,.bili-subtitle-x-subtitle-panel{visibility:hidden!important}';
 const retryButton=$('#tray-retry'),captionStatus=$('#tray-status');
 setInterval(()=>{
  if(document.hidden||document.documentElement.matches('[data-mobile-app-active],[data-bili-mobile-me]'))return;
  const route=location.pathname+location.search;
  if(route!==observedRoute){
   observedRoute=route;
   if(subtitleRoute!==location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1')){
    resetSubtitleSession();
    if(authorPage!==location.pathname){currentAuthor='';refreshStyle();}
    captionVideo=null;invalidateCaptionLayout();
   }
  }
  const langs=available(),ready=langs.length>0&&langs.every(l=>bodies.has(item(l).language));
  retryButton.hidden=errors.size===0;
  const status=errors.size?'所选字幕加载失败，可重试；不会替换为其他语言。':ready?`已开启 ${langs.length} 种字幕；拖动字幕调整位置。`:!catalog.length?'等待播放器返回字幕列表…':!langs.length?'所选语言在本片不可用，偏好已保留。':'正在读取所选字幕…';
  if(captionStatus.textContent!==status)captionStatus.textContent=status;
  if(!ready&&review.hidden){overlay.hidden=true;return;}
  if(!captionVideo?.isConnected){
   captionVideo=document.querySelector('.bpx-player-container video')||[...document.querySelectorAll('video')].find(v=>v.offsetWidth>0);
   invalidateCaptionLayout();
  }
  if(!captionVideo){overlay.hidden=true;return;}
  const texts=ready?subtitleTexts(timelineFor(langs).rows,captionVideo.currentTime):{};
  const visible=langs.filter(language=>!!texts[language]),languagesKey=visible.join('|');
  if(!visible.length&&review.hidden){overlay.hidden=true;previousLanguages='';return;}
  overlay.hidden=false;
  if(geometryDirty){if(!placeOverlay(captionVideo)){overlay.hidden=true;return;}geometryDirty=false;}
  if(!review.hidden)paintReview();
  let changed=layoutDirty;
  for(const [language,pair] of nodes)if(!texts[language])changed=setCueText(pair,'')||changed;
  for(const language of langs)changed=setCueText(positionNode(language),texts[language]||'')||changed;
  if(changed||previousLanguages!==languagesKey)stackCues(ready?langs:[]);
  previousLanguages=languagesKey;layoutDirty=false;
 },100);
 refreshStyle();document.dispatchEvent(new Event('bili-dual-ready'));draw();
})();

;
(()=>{
 const host=document.getElementById('bili-dual-native');if(!host)return;const ui=host.shadowRoot,section=ui.querySelector('section'),box=document.createElement('div');box.innerHTML='<hr><b>声音</b><label>左耳语言<select id="dual-language"><option value="en">English</option><option value="ja">日本語</option></select></label><p id="dual-tracks">启用时自动准备所选音轨</p><small>点击启用后自动准备官方音轨，无需手动切语言或刷新。</small><p><button id="dual-start">启用左右耳双语</button> <button id="dual-stop">使用原声</button></p><label>左耳音量<input id="dual-left" type="range" min="0" max="2" step="0.05" value="1"></label><label>右耳音量<input id="dual-right" type="range" min="0" max="2" step="0.05" value="1"></label><p id="dual-status">尚未启用</p>';section.append(box);
 const $=s=>box.querySelector(s);const routeKey=()=>location.pathname+'?p='+(new URL(location.href).searchParams.get('p')||'1');const currentVideo=()=>[...document.querySelectorAll('video')].filter(v=>v.offsetWidth>0).sort((a,b)=>b.offsetWidth*b.offsetHeight-a.offsetWidth*a.offsetHeight)[0];const directErrors=new Set();let transportTimer=0,mediaKey='',busy=false,autoStopped=false,autoAttempts=0,autoNext=0;let page=routeKey(),tracks=new Map(),audioCatalog=null,session=null,generation=0;const originals=new WeakMap();
 const masterInfo=document.createElement('small');masterInfo.id='dual-master';masterInfo.textContent='播放器音量＝双耳总音量；左右滑块调整各耳比例。';$('#dual-status').before(masterInfo);
 function originalGraph(video,preparedContext){let graph=originals.get(video);if(!graph){const ctx=preparedContext||new AudioContext();try{const source=ctx.createMediaElementSource(video),gate=ctx.createGain();gate.gain.value=1;source.connect(gate);gate.connect(ctx.destination);graph={ctx,source,gate};originals.set(video,graph);}catch(e){ctx.close().catch(()=>{});throw Error('无法接管播放器原声，已取消双音轨以避免叠音：'+e.message);}}return graph;}
 function report(s){$('#dual-status').textContent=s;document.dispatchEvent(new CustomEvent('bili-dual-audio-status',{detail:JSON.stringify({message:s})}));}
 function clean(){clearInterval(transportTimer);transportTimer=0;generation++;const s=session;session=null;if(!s)return;paintGains();s.transport.abort();s.elements.forEach(a=>{a.pause();a.removeAttribute('src');a.load();a.remove();});s.sources?.forEach(n=>n.disconnect());s.gains.forEach(g=>g.disconnect());s.graph.gate.gain.value=1;$('#dual-master').textContent='已恢复播放器音量控制';}
 function syncRoute(){
  const next=routeKey();
  if(page===next)return;
  page=next;clean();tracks.clear();audioCatalog=null;mediaKey='';autoStopped=false;autoAttempts=0;autoNext=0;
  $('#dual-tracks').textContent='视频已切换，等待重新捕获';
 }
 document.addEventListener('bili-dual-data',e=>{try{const m=JSON.parse(e.detail);if(m.page!==location.pathname||m.route!==routeKey())return;syncRoute();if(m.type==='media-reset'){clean();tracks.clear();audioCatalog=null;mediaKey='';return;}if(m.type==='media'){if(mediaKey!==m.mediaKey){clean();tracks.clear();audioCatalog=null;mediaKey=m.mediaKey;autoAttempts=0;autoNext=0;autoStopped=false;}return;}if(m.type==='audio-request-error'&&m.mediaKey===mediaKey){directErrors.add(m.data.language);return;}if(!mediaKey||m.mediaKey!==mediaKey)return;if(m.type==='languages'&&Array.isArray(m.data)){audioCatalog=m.data.map(item=>item.lang).filter(Boolean);return;}if(m.type!=='play')return;const a=m.data.audio.filter(a=>{try{const u=new URL(a.url);return u.protocol==='https:'&&/(^|\.)(bilivideo\.com|akamaized\.net)$/.test(u.hostname);}catch{return false;}}).sort((a,b)=>b.bandwidth-a.bandwidth)[0];if(!a)return;tracks.set(m.data.language||'original',{...a,duration:m.data.duration,mediaKey});$('#dual-tracks').textContent='本片音轨：'+[...tracks.keys()].map(x=>x==='original'?'中文原声':x).join(' / ');}catch{}});
try{$('#dual-language').value=localStorage.getItem('bili-dual-audio-language')||'en';}catch{} $('#dual-language').onchange=()=>{clean();try{localStorage.setItem('bili-dual-audio-language',$('#dual-language').value);}catch{}autoStopped=false;autoAttempts=0;autoNext=0;report('正在按新语言自动准备…');};document.dispatchEvent(new Event('bili-dual-ready'));
 const modeKey='bili-dual-playback-mode';
 let preferOriginal=localStorage.getItem(modeKey)==='original';
 function playbackMode(original){
  preferOriginal=original;
  localStorage.setItem(modeKey,original?'original':'dual');
  $('#dual-stop').setAttribute('aria-pressed',String(original));
  $('#dual-start').setAttribute('aria-pressed',String(!original));
 }
 function useOriginal(){
  playbackMode(true);pendingEarStart=false;autoStopped=true;clean();
  if(document.querySelector('.bpx-player-ctrl-translation-language-item.bpx-state-active'))document.querySelector('.bpx-player-ctrl-translation-close-switch')?.click();
  report('保留播放器原始立体声');
 }
 $('#dual-stop').onclick=useOriginal;
 
 async function waitFor(check,token,timeout=15000){const begin=Date.now();while(Date.now()-begin<timeout){if(token!==generation)throw Error('准备已取消');const result=check();if(result)return result;await new Promise(r=>setTimeout(r,80));}throw Error('官方音轨准备超时，请稍后重试');}
 function freshTrack(language){const a=tracks.get(language);if(!a||a.mediaKey!==mediaKey)return null;try{const deadline=Number(new URL(a.url).searchParams.get('deadline'));if(deadline&&deadline*1000<Date.now()+30000){tracks.delete(language);return null;}}catch{}return a;}
 async function prepare(target,token,allowNativeSwitch){if(freshTrack(target||'original')&&freshTrack('original'))return;
 const missing=[...new Set(['original',target||'original'])].filter(l=>!freshTrack(l));missing.forEach(l=>directErrors.delete(l));report('正在直接读取本片音轨…');document.dispatchEvent(new CustomEvent('bili-dual-request-audio',{detail:JSON.stringify({route:routeKey(),mediaKey,languages:missing})}));const fastBegin=Date.now();while(Date.now()-fastBegin<7500){if(token!==generation)return;if(missing.every(l=>freshTrack(l)))return;if(missing.some(l=>directErrors.has(l)))break;await new Promise(r=>setTimeout(r,40));}
 
 if(!allowNativeSwitch)throw Error('暂时无法直接读取外语音轨，已继续播放原声');
 const video=currentVideo(),saved=video?{time:video.currentTime,paused:video.paused,rate:video.playbackRate}:null,startRoute=routeKey();if(video)video.pause();
 const switchTo=async lang=>{const selector=lang?'.bpx-player-ctrl-translation-language-item[data-lan="'+lang+'"]':'.bpx-player-ctrl-translation-close-switch';const el=await waitFor(()=>document.querySelector(selector),token,10000);el.click();};
 try{for(const lang of ['',target]){const key=lang||'original';if(freshTrack(key))continue;report('正在自动取得本片'+(lang?(lang==='ja'?'日语':'英语'):'中文')+'音轨…');
 const active=document.querySelector('.bpx-player-ctrl-translation-language-item.bpx-state-active')?.getAttribute('data-lan')||'';
 if(active===lang){const alt=lang?'':(target||document.querySelector('.bpx-player-ctrl-translation-language-item')?.getAttribute('data-lan'));if(!alt&&lang==='')throw Error('本片尚未提供可读取的原声音轨');await switchTo(alt);await waitFor(()=>freshTrack(alt||'original'),token,8000);}
 await switchTo(lang);await waitFor(()=>freshTrack(key),token,8000);
 }}finally{if(token===generation&&routeKey()===startRoute&&saved){const v=currentVideo();if(v){await waitFor(()=>v.readyState>=1,token,10000);v.currentTime=Math.min(saved.time,Math.max(0,(v.duration||Infinity)-.02));v.playbackRate=saved.rate;if(!saved.paused)await v.play();else v.pause();}}}
 }
 async function resumeContext(ctx,token){ctx.resume().catch(()=>{});try{await waitFor(()=>ctx.state==='running',token,2500);}catch(e){if(token!==generation)throw e;throw Error('浏览器尚未允许自动声音，请在视频上点一次播放，插件会继续自动准备');}}
async function startDual(allowNativeSwitch){playbackMode(false);autoStopped=false;if(busy){pendingEarStart=true;return;}busy=true;clean();const token=generation;let unusedContext=null;try{if(!mediaKey)throw Error('正在核对当前视频身份，稍后自动继续');const available=availableAudio(),desired=resolveEars(available);if(desired.every(l=>l==='original')){report('两耳均为原声，保留播放器原始立体声');return;}if(desired.some(l=>l!=='original'&&!available.includes(l))){report('本片缺少所选外语音轨，保留播放器原始立体声');return;}const earlyVideo=currentVideo();if(!earlyVideo)throw Error('当前没有可见视频');const preparedContext=originals.get(earlyVideo)?.ctx||(unusedContext=new AudioContext());await resumeContext(preparedContext,token);for(const language of [...new Set(desired)]){await prepare(language==='original'?'':language,token,allowNativeSwitch);if(token!==generation)return;}const en=freshTrack(desired[0]),zh=freshTrack(desired[1]);if(!en||!zh)throw Error('官方未返回所选语言的可用音轨');if(desired.some((language,i)=>language!=='original'&&freshTrack('original')?.url===(i===0?en:zh).url))throw Error('外语音轨与原声相同，保留播放器原始立体声');if(desired[0]!==desired[1]&&en.url===zh.url)throw Error('不同语言返回同一音轨，已取消以避免错误播放');const video=currentVideo();if(!video)throw Error('当前没有可见视频');document.getElementById('bili-dual-host')?.shadowRoot?.querySelector('#stop')?.click();const graph=originalGraph(video,preparedContext),ctx=graph.ctx;if(ctx===unusedContext)unusedContext=null;const selectedTracks=en.url===zh.url?[en]:[en,zh];const elements=selectedTracks.map(()=>new Audio());elements.forEach(a=>{a.hidden=true;box.append(a);});session={ctx,graph,elements,video,gains:[],sources:[],sourceSides:[0,1],languages:[...desired],transport:new AbortController(),aligned:false,audible:false,starting:null};paintGains();video.addEventListener('volumechange',volume,{signal:session.transport.signal});await resumeContext(ctx,token);if(token!==generation)return;
 await Promise.all(elements.map(async(a,i)=>{a.crossOrigin='anonymous';a.preload='auto';a.src=selectedTracks[i].url;const source=ctx.createMediaElementSource(a);session.sources[i]=source;session.gains[i]=BiliDual.route(ctx,source,i);session.gains[i].gain.value=0;if(elements.length===1){session.gains[1]=BiliDual.route(ctx,source,1);session.gains[1].gain.value=0;}await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('音轨加载超时')),15000);a.onloadedmetadata=()=>{clearTimeout(timer);resolve();};a.onerror=()=>{clearTimeout(timer);reject(Error('音轨无法读取，可能是地址过期或跨域限制'));};a.load();});}));if(token!==generation)return;
 if(!session||session.video!==video)return;
 session.ready=true;
 session.graph.gate.gain.value=0;
 const activeSession=session;
 bindTransport(activeSession);
 syncTransport(activeSession);
 if(session===activeSession)transportTimer=setInterval(()=>{syncRoute();if(session===activeSession)syncTransport(activeSession);},40);
 report('双音轨已启用：左耳 '+earLabel(desired[0])+' / 右耳 '+earLabel(desired[1])+(usingEnglishFallback(desired)?'（本片无日语，使用英语）':''));}catch(e){if(token===generation){clean();report(e.message);autoNext=Date.now()+5000;}}finally{if(unusedContext)unusedContext.close().catch(()=>{});busy=false;}}
 $('#dual-start').onclick=()=>startDual(true);
 function volume(){const s=session;if(!s)return;const levels=BiliDual.levels(s.video.volume,s.video.muted,$('#dual-left').value,$('#dual-right').value);s.gains.forEach((g,i)=>g.gain.value=s.audible?levels[i]:0);$('#dual-master').textContent=`播放器总音量：${s.video.muted?'静音':Math.round(s.video.volume*100)+'%'} · 左耳 ${Math.round(levels[0]*100)}% / 右耳 ${Math.round(levels[1]*100)}%`; }
 function setAudible(s,value){
  if(s.audible===value)return;
  s.audible=value;volume();
 }
 function pauseTransport(s){
  setAudible(s,false);
  s.aligned=false;s.starting=null;
  for(const audio of s.elements)if(!audio.paused)audio.pause();
 }
 function bindTransport(s){
  const options={signal:s.transport.signal};
  const wake=()=>{if(session===s)syncTransport(s);};
  const hold=()=>{if(session===s)pauseTransport(s);};
  for(const type of ['pause','seeking','waiting','ended','emptied'])s.video.addEventListener(type,hold,options);
  for(const type of ['playing','seeked','canplay','ratechange'])s.video.addEventListener(type,wake,options);
  for(const audio of s.elements){
   audio.addEventListener('waiting',hold,options);
   audio.addEventListener('canplay',wake,options);
   audio.addEventListener('seeked',wake,options);
   audio.addEventListener('error',()=>{
    if(session===s){clean();report('配音读取中断，已恢复播放器声音');}
   },options);
  }
 }
 function syncTransport(s){
  const {video,elements}=s;
  if(video.ended||!video.isConnected){clean();report('播放结束或播放器已更换');return;}
  if(video.paused||video.seeking||video.readyState<3){pauseTransport(s);return;}
  const time=video.currentTime,rate=video.playbackRate;
  const live=elements.filter(audio=>!Number.isFinite(audio.duration)||time<audio.duration-.015);
  for(const audio of elements)if(!live.includes(audio)&&!audio.paused)audio.pause();
  if(!live.length){setAudible(s,false);return;}
  if(!s.aligned){
   for(const audio of live){
    audio.playbackRate=rate;
    if(Math.abs(audio.currentTime-time)>.008)audio.currentTime=time;
   }
   s.aligned=true;
  }
  if(live.some(audio=>audio.seeking||audio.readyState<3)){setAudible(s,false);return;}
  if(s.starting)return;
  if(live.some(audio=>audio.paused)){
   setAudible(s,false);
   const starting=Promise.all(live.map(audio=>audio.play()));
   s.starting=starting;
   starting.then(()=>{
    if(session===s&&s.starting===starting){s.starting=null;syncTransport(s);}
   },error=>{
    if(session===s&&s.starting===starting){clean();report('配音播放中断：'+error.message);}
   });
   return;
  }
  const times=live.map(audio=>audio.currentTime),errors=times.map(t=>time-t);
  const largest=Math.max(...errors.map(Math.abs)),skew=Math.max(...times)-Math.min(...times);
  if(largest>.12||skew>.085){pauseTransport(s);return;}
  // Correct small errors continuously instead of waiting for an audible jump.
  for(const [index,audio] of live.entries()){
   const error=errors[index];
   const correction=Math.abs(error)<.006?0:Math.max(-.06,Math.min(.06,error*2.5));
   const target=rate*(1+correction);
   if(Math.abs(audio.playbackRate-target)>.003)audio.playbackRate=target;
  }
  if(!s.audible&&skew<=.025&&largest<=.065)setAudible(s,true);
 }
 window.addEventListener('popstate',syncRoute);
 const autoLabel=document.createElement('label');autoLabel.innerHTML='<input id="dual-auto" type="checkbox" checked>进入多语言视频自动开启';box.prepend(autoLabel);try{$('#dual-auto').checked=localStorage.getItem('bili-dual-auto')!=='false';}catch{}$('#dual-auto').onchange=()=>{try{localStorage.setItem('bili-dual-auto',String($('#dual-auto').checked));}catch{}autoStopped=!$('#dual-auto').checked;autoAttempts=0;};
 setInterval(()=>{if(preferOriginal||!$('#dual-auto').checked||autoStopped||busy||session?.ready||!mediaKey||Date.now()<autoNext||autoAttempts>=3)return;syncRoute();const v=currentVideo(),available=availableAudio(),foreign=resolveEars(available).filter(l=>l!=='original');if(!foreign.length||!v||v.paused||foreign.some(language=>!available.includes(language)))return;autoAttempts++;autoNext=Date.now()+5000;startDual(false);},800);
 document.addEventListener('pointerdown',e=>{if(e.isTrusted&&!autoStopped&&!session?.ready){autoAttempts=0;autoNext=0;}},true);
 // Loaded inside stereo.js, where it shares the playback session and track cache.
 const audioNames={original:'原声',en:'English',ja:'日本語'};let ears={left:'en',right:'original'};
 try{const saved=JSON.parse(localStorage.getItem('bili-dual-ear-slots')||'null');if(saved&&typeof saved.left==='string'&&typeof saved.right==='string')ears=saved;else ears.left=localStorage.getItem('bili-dual-audio-language')||'en';}catch{}
 const oldLanguage=$('#dual-language');oldLanguage.closest('label').hidden=true;
 const picker=document.createElement('div');picker.innerHTML='<style>[hidden]{display:none!important}.audio-pool{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.audio-chip{cursor:grab}.ear-layout{display:grid;grid-template-columns:1fr 36px 1fr;gap:8px;align-items:center}.ear-slot{border:1px dashed #71e3c3;border-radius:9px;padding:12px 5px;text-align:center;min-height:60px;background:#091825}.ear-slot:focus{outline:2px solid #71e3c3}.ear-title{display:block;color:#a9bfd2;margin-bottom:7px}.ear-value{display:block;color:#71e3c3}.audio-hint{margin:8px 0}</style><small>将可用音轨拖到左耳或右耳。每耳一条，拖入即替换。</small><div id="audio-pool" class="audio-pool" aria-label="可用声音"></div><div class="ear-layout"><div id="ear-left" class="ear-slot" tabindex="0" role="button" aria-label="左耳音轨"><span class="ear-title">左耳</span><b class="ear-value"></b></div><button id="ear-swap" aria-label="交换左右耳" title="交换左右耳">⇄</button><div id="ear-right" class="ear-slot" tabindex="0" role="button" aria-label="右耳音轨"><span class="ear-title">右耳</span><b class="ear-value"></b></div></div><small id="audio-hint" class="audio-hint">也可先点音轨，再点左耳或右耳。</small>';oldLanguage.closest('label').after(picker);
 let picked=null,poolSignature='',pendingEarStart=false;
 function earLabel(language){return audioNames[language]||language;}
 let audioGains={};
 try{audioGains=JSON.parse(localStorage.getItem('bili-dual-language-gains')||'{}')||{};}catch{}
 const activeLanguages=()=>session?.languages||[ears.left,ears.right];
 const languageAt=side=>activeLanguages()[side==='left'?0:1];
 function gainKey(side){
  const [left,right]=activeLanguages();
  return left===right?left+':'+side:languageAt(side);
 }
 function usingEnglishFallback(languages){
  return [ears.left,ears.right].some((language,i)=>language==='ja'&&languages[i]==='en');
 }
 function resolveEars(available){
  const preferred=[ears.left,ears.right];
  if(preferred.includes('original')&&preferred.includes('ja')&&!available.includes('ja')&&available.includes('en')){
   return preferred.map(language=>language==='ja'?'en':language);
  }
  return preferred;
 }
 for(const side of ['left','right']){
  const slider=$('#dual-'+side);
  const output=document.createElement('output');
  slider.after(output);
  slider.updateLabel=()=>{output.textContent=' '+Math.round(Number(slider.value)*100)+'% · '+earLabel(languageAt(side));};
  slider.oninput=()=>{
   audioGains[gainKey(side)]=Number(slider.value);
   try{localStorage.setItem('bili-dual-language-gains',JSON.stringify(audioGains));}catch{}
   slider.updateLabel();volume();
  };
 }
 function paintGains(){
  for(const side of ['left','right']){
   const slider=$('#dual-'+side);
   slider.value=String(audioGains[gainKey(side)]??audioGains[languageAt(side)]??1);
   slider.updateLabel();
  }
 }
 function paintEars(){
  for(const side of ['left','right'])$('#ear-'+side).querySelector('.ear-value').textContent=earLabel(ears[side]);
  paintGains();
  try{localStorage.setItem('bili-dual-ear-slots',JSON.stringify(ears));}catch{}
 }
 function selectionChanged(){playbackMode(false);clean();autoStopped=false;autoAttempts=0;autoNext=0;pendingEarStart=true;report('正在应用左右耳选择…');if(!busy){pendingEarStart=false;$('#dual-start').click();}}
 document.addEventListener('bili-dual-audio-profile',event=>{
  let profile,swap;
  try{({profile,swap}=JSON.parse(event.detail));}catch{return;}
  if(!['ja','en','original'].includes(profile))return;
  if(profile==='original'){useOriginal();return;}
  const pairSelected=
   ((ears.left===profile&&ears.right==='original')||(ears.right===profile&&ears.left==='original'));
  if(pairSelected){
   if(swap===true)$('#ear-swap').click();
   else if(session?.ready){
    const [left,right]=session.languages;
    report('当前耳位：左耳 '+earLabel(left)+' / 右耳 '+earLabel(right)+(usingEnglishFallback(session.languages)?'（本片无日语，使用英语）':''));
   }else if(!busy&&!pendingEarStart)selectionChanged();
   return;
  }
  ears=swap===true&&profile!=='original'?{left:'original',right:profile}:{left:profile,right:'original'};
  paintEars();selectionChanged();
 });
 function assignEar(side,language){if(!language||!availableAudio().includes(language))return;ears[side]=language;paintEars();selectionChanged();}
 function availableAudio(){
  const languages=audioCatalog??Array.from(document.querySelectorAll('.bpx-player-ctrl-translation-language-item[data-lan]'),item=>item.dataset.lan);
  return [...new Set(['original',...languages,...tracks.keys()])];
 }
 for(const side of ['left','right']){const slot=$('#ear-'+side);slot.ondragover=e=>e.preventDefault();slot.ondrop=e=>{e.preventDefault();assignEar(side,e.dataTransfer.getData('application/x-bili-audio')||picked);};slot.onclick=()=>{if(picked)assignEar(side,picked);};slot.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&picked){e.preventDefault();assignEar(side,picked);}};}
 $('#ear-swap').onclick=()=>{[ears.left,ears.right]=[ears.right,ears.left];paintEars();if(session?.ready){if(session.sources.length>1)session.sources.forEach((source,i)=>{source.disconnect();session.sourceSides[i]=1-session.sourceSides[i];source.connect(session.gains[session.sourceSides[i]]);});session.languages.reverse();paintGains();const [left,right]=session.languages;report('已交换：左耳 '+earLabel(left)+' / 右耳 '+earLabel(right)+(usingEnglishFallback(session.languages)?'（本片无日语，使用英语）':''));volume();}else selectionChanged();};
 function paintAudioPool(){const languages=availableAudio(),signature=languages.join('|');if(signature===poolSignature)return;poolSignature=signature;const pool=$('#audio-pool');pool.replaceChildren();for(const language of languages){const chip=document.createElement('button');chip.className='audio-chip';chip.textContent=earLabel(language);chip.dataset.language=language;chip.draggable=true;chip.onclick=()=>{picked=language;$('#audio-hint').textContent='已选 '+earLabel(language)+'，请点左耳或右耳。';};chip.ondragstart=e=>{picked=language;e.dataTransfer.setData('application/x-bili-audio',language);};pool.append(chip);}}
 playbackMode(preferOriginal);if(preferOriginal)report('保留播放器原始立体声');
 paintEars();paintAudioPool();setInterval(()=>{paintAudioPool();if(pendingEarStart&&!busy){pendingEarStart=false;if(!preferOriginal&&!autoStopped)$('#dual-start').click();}},700);


 window.addEventListener('pagehide',clean);
})();

;
// Player controls share the existing subtitle/audio state; no second settings panel.
(()=>{
 const host=document.getElementById('bili-dual-native');if(!host)return;
 const root=host.shadowRoot,section=root.querySelector('section'),launcher=root.querySelector('#launcher');
 const touch=document.documentElement.hasAttribute('data-bili-touch-viewport');
 let player=null,button=null,previousStyle='',active=/\/(?:video|list)\//.test(location.pathname)?'subtitles':'fonts',syncSize=null;
 const css=`
 :host([data-player-integrated]){position:absolute!important;inset:0!important;z-index:100!important;pointer-events:none!important}
 section{box-sizing:border-box;height:var(--bili-panel-height,65vh);scrollbar-gutter:stable}
 :host([data-player-integrated]) section{position:absolute!important;right:12px!important;bottom:var(--bili-player-panel-bottom,58px)!important;left:auto!important;top:auto!important;width:min(365px,calc(100% - 24px))!important;max-width:calc(100% - 24px)!important;--bili-panel-height:calc(100% - var(--bili-player-panel-bottom,58px) - 20px);max-height:var(--bili-panel-height)!important;padding:14px!important;overflow:auto!important;pointer-events:auto!important;transform:none!important;touch-action:pan-y}
 :host([data-panel-dock=external]){position:fixed!important;inset:0!important;z-index:2147483646!important}
 :host([data-panel-dock=external]) section{position:fixed!important;right:16px!important;bottom:64px!important;width:min(432px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;--bili-panel-height:min(720px,calc(100dvh - 96px));max-height:var(--bili-panel-height)!important}
 :host([data-player-integrated]) #launcher,section[hidden],[data-player-pane][hidden],.bili-font-pixel-fields[hidden]{display:none!important}
 .language-bar{min-height:32px;margin:6px 0;padding:8px}.player-subtitle-help{line-height:1.5;color:#a9bfd2;margin:8px 0}
 /* Only the phone player uses the compact, bottom-dismissable sheet.
    Keep the section as scroller: late panes append directly to this node. */
 :host([data-touch-panel]){z-index:2147483647!important;pointer-events:none!important}
 :host([data-touch-panel])>section:not([hidden]){
  zoom:var(--bili-sheet-scale,1);display:flex;flex-direction:column;box-sizing:border-box;overflow-x:hidden!important;
  padding-block:0!important;scroll-padding-block:100px 56px;overscroll-behavior:contain;
  pointer-events:auto!important;isolation:isolate;touch-action:pan-y
 }
 :host([data-touch-panel])>section>*{flex:none}
 :host([data-touch-panel]) #bili-panel-header{
  position:sticky;top:0;z-index:5;margin:0 -14px 9px;padding:9px 14px 7px;background:var(--panel,#101923)
 }
 :host([data-touch-panel]) .bili-panel-title{margin-bottom:6px}
 :host([data-touch-panel]) #bili-panel-footer{
  position:sticky;bottom:0;z-index:5;order:10;display:flex;justify-content:flex-end;
  margin:auto -14px 0;padding:5px 12px;
  background:var(--panel,#101923);border-top:1px solid var(--border,#2c3b49)
 }
 :host([data-touch-panel]) #collapse{min-width:74px;min-height:40px!important;padding:4px 12px;color:var(--accent,#83ebce)}
 :host([data-touch-panel]) #collapse::after{content:'⌄';margin-left:6px}
 :host([data-touch-panel]) #bili-panel-backdrop{display:none}
 :host([data-touch-panel])>section:not([hidden])~#bili-panel-backdrop{
  display:block;position:absolute;inset:0;z-index:0;background:#0005;pointer-events:auto;touch-action:none
 }
 :host([data-touch-panel][data-panel-dock=external])>section{
  --screen-h:var(--bili-sheet-h,100dvh);--screen-w:var(--bili-sheet-w,100vw);
  --sheet-top:max(env(safe-area-inset-top,0px),min(72px,calc(var(--screen-h) * .08)));
  --sheet-bottom:calc(env(safe-area-inset-bottom,0px) + min(136px,var(--screen-h) * .23));
  --bili-panel-height:min(620px,calc(var(--screen-h) - var(--sheet-top) - var(--sheet-bottom)));
  top:calc(var(--bili-sheet-y,0px) + (var(--screen-h) - var(--bili-panel-height) + var(--sheet-top) - var(--sheet-bottom)) / 2)!important;
  left:calc(var(--bili-sheet-x,0px) + var(--screen-w) / 2)!important;right:auto!important;bottom:auto!important;
  width:min(420px,calc(var(--screen-w) - 28px))!important;max-width:none!important;
  transform:translateX(-50%)!important;max-height:var(--bili-panel-height)!important
 }
 :host([data-touch-panel][data-player-integrated]:not([data-panel-dock=external]))>section{
  --sheet-base:min(126px,16%);
  --bili-panel-height:min(620px,calc(100% - var(--sheet-base) - min(64px,8%)));
  bottom:var(--sheet-base)!important;right:12px!important
 }
 @media(orientation:landscape),(max-height:440px){
  :host([data-touch-panel]) .bili-panel-title{display:none}
  :host([data-touch-panel]) #bili-panel-header{padding-block:4px}
  :host([data-touch-panel]) #bili-panel-footer{padding-block:3px}
 }
 `;
 function close(){if(!section.hidden)root.querySelector('#collapse')?.click();button?.setAttribute('aria-expanded','false');}
 function panes(){for(const pane of root.querySelectorAll('[data-player-pane]'))pane.hidden=pane.dataset.playerPane!==active;for(const tab of root.querySelectorAll('[data-player-tab]'))tab.setAttribute('aria-selected',String(tab.dataset.playerTab===active));}
 function selectPane(id){
  if(active!==id)section.scrollTop=0;
  active=id;
  panes();
  if(id==='favorites'){
   const settings=root.getElementById('favorite-wheel-settings');
   if(settings)settings.open=true;
  }
 }
 function decorate(){
  if(!root.querySelector('#bili-player-style')){const style=document.createElement('style');style.id='bili-player-style';style.textContent=css;root.append(style);}
  if(!root.querySelector('#player-language-tabs')){
   close();
   section.querySelector('h3').textContent='B站语言助手';
   const tabs=document.createElement('div');tabs.id='player-language-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','字幕与声音');
   for(const [id,label]of [['subtitles','设置'],['fonts','字体大小'],['audio','声音'],['favorites','收录仓夹'],['plugins','插件']]){const tab=document.createElement('button');tab.textContent=label;tab.dataset.playerTab=id;tab.setAttribute('role','tab');tab.onclick=()=>selectPane(id);tabs.append(tab);}section.querySelector('h3').after(tabs);
   const subtitles=root.querySelector('#language-pool')?.parentElement,audio=root.querySelector('#dual-start')?.closest('div');
   if(subtitles)subtitles.dataset.playerPane='subtitles';if(audio){audio.dataset.playerPane='audio';audio.querySelector('hr')?.remove();}
   section.setAttribute('role','dialog');section.setAttribute('aria-label','字幕与声音');
   const fonts=document.createElement('div');
   fonts.id='player-fonts-pane';
   fonts.dataset.playerPane='fonts';
   tabs.after(fonts);
   const tools=document.createElement('fieldset');
   tools.id='bili-subtitle-font-settings';
   tools.className='bili-font-card';
   const legend=document.createElement('legend');legend.textContent='视频字幕';
   tools.append(legend);
   const preview=document.createElement('div');preview.id='player-subtitle-preview';
   preview.setAttribute('aria-label','视频字幕字号预览');
   preview.className='bili-font-preview';
   tools.append(preview);
   const scale=()=>Number(document.getElementById('bili-dual-subtitle-overlay')?.dataset.fontScale)||1;
   const fields=document.createElement('div');fields.className='bili-font-pixel-fields';tools.append(fields);
   const controls=[];
   for(const [lang,name,sample] of [['zh','中文','这段字幕的大小'],['ja','日语','字幕の大きさ'],['en','英语','Subtitle size']]){
    const row=document.createElement('label'),input=document.createElement('input'),line=document.createElement('div');
    row.textContent=name+' ';
    input.id='player-subtitle-size-'+lang;input.type='number';input.min='1';input.max='200';input.step='1';
    input.setAttribute('aria-label',name+'视频字幕字号');
    line.lang=lang;line.textContent=sample;preview.append(line);row.append(input);fields.append(row);
    controls.push({lang,input,line});
    input.oninput=()=>{const value=input.valueAsNumber;if(value>=1&&value<=200){line.style.fontSize=value+'px';BiliSubtitleFonts.set(lang,value/scale());}};
    input.onblur=()=>syncSize();
   }
   const spacing=document.createElement('label'),gap=document.createElement('input');
   spacing.className='bili-font-range-gap';
   gap.type='range';gap.id='video-subtitle-line-gap';gap.min='0';gap.max='24';gap.step='1';
   gap.setAttribute('aria-label','视频字幕分行间距');
   spacing.title='用于自动排列的视频字幕和字幕回看。手动拖动的位置优先。';
   gap.value=String(BiliSubtitleFonts.gap());
   preview.style.display='grid';preview.style.lineHeight='1.12';
   const paintGap=()=>{preview.style.rowGap=gap.value+'px';};
   gap.oninput=()=>{paintGap();BiliSubtitleFonts.setGap(gap.valueAsNumber);};
   spacing.append('分行间距',gap);tools.append(spacing);paintGap();
   syncSize=()=>{
    for(const {lang,input,line} of controls){
     if(root.activeElement===input)continue;
     const value=Math.max(1,Math.round((globalThis.BiliSubtitleFonts?.size(lang)||26)*scale()));
     input.value=String(value);
     line.style.fontSize=value+'px';
    }
   };
   document.addEventListener('bili-dual-caption-style-changed',()=>{
    if(section.hidden)return;
    syncSize();
    globalThis.BiliPanelTheme?.paint(root);
   });
   fonts.append(tools);
   const hint=document.createElement('p');hint.className='player-subtitle-help';hint.textContent='直接拖动视频中的字幕调整位置，位置会自动保存；字幕随画面缩放。';subtitles?.append(hint);
   const header=document.createElement('div');header.id='bili-panel-header';
   const titleRow=root.getElementById('collapse').parentElement;titleRow.className='bili-panel-title';
   titleRow.prepend(section.querySelector('h3'));
   root.getElementById('collapse').textContent='收起';
   if(touch){
    host.dataset.touchPanel='';
    const footer=document.createElement('div');footer.id='bili-panel-footer';
    footer.addEventListener('click',event=>event.stopPropagation());
    footer.append(root.getElementById('collapse'));section.append(footer);
    const backdrop=document.createElement('div');backdrop.id='bili-panel-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    backdrop.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();close()});
    root.append(backdrop);
   }
   section.prepend(header);
   header.append(titleRow,tabs);
   panes();
  }
  const fonts=root.querySelector('#player-fonts-pane');
  let previous=fonts.firstElementChild;
  for(const id of ['bili-dm-font-settings','bili-comment-font-settings','bili-page-font-settings']){
   const group=root.getElementById(id);
   if(!group)continue;
   if(previous.nextElementSibling!==group)previous.after(group);
   previous=group;
  }
  for(const pane of section.children){
   if(pane.dataset.playerPane&&pane!==fonts)pane.classList.add('bili-panel-card');
  }
  root.querySelector('#language-pool')?.parentElement.querySelector('fieldset')?.classList.add('bili-panel-card');
  launcher.dataset.biliLauncher='';
  globalThis.BiliPanelTheme?.panel(root,section);
  syncSize?.();
  globalThis.BiliPanelTheme?.paint(root);
 }

 const panelRouteKey=()=>location.pathname+'|'+(new URLSearchParams(location.search).get('p')||'1')+'|'+(globalThis.BiliWatchLaterRoute?.videoId()||'');
 let panelRoute=panelRouteKey();
 function closeOnVideoChange(){const next=panelRouteKey();if(next!==panelRoute){panelRoute=next;close();}}
 function positionPanel(controls){
  if(section.hidden)return;
  if(touch){
   const view=window.visualViewport,width=view?.width||innerWidth;
   const scale=Math.min(1,Math.max(.25,width/(screen.width||width)));
   host.style.setProperty('--bili-sheet-scale',String(scale));
   if(host.dataset.panelDock==='external'){
    for(const [name,n]of [['w',width/scale],['h',(view?.height||innerHeight)/scale],['x',(view?.offsetLeft||0)/scale],['y',(view?.offsetTop||0)/scale]]){
     const k='--bili-sheet-'+name,v=n+'px';
     if(host.style.getPropertyValue(k)!==v)host.style.setProperty(k,v);
    }
   }
   return;
  }
  if(!player)return;
  const bar=player.querySelector('.bpx-player-control-bottom')||controls||player.querySelector('.bpx-player-control-bottom-right');
  if(!bar)return;
  const rect=player.getBoundingClientRect(),barTop=bar.getBoundingClientRect().top;
  const scale=rect.height/(player.offsetHeight||rect.height)||1;
  host.style.setProperty('--bili-player-panel-bottom',Math.max(90,(rect.bottom-barTop)/scale+8)+'px');
 }
 document.addEventListener('bili-dual-data',closeOnVideoChange);
 window.addEventListener('popstate',closeOnVideoChange);
 function integrate(){
  closeOnVideoChange();
  const next=[...document.querySelectorAll('.bpx-player-container')].find(el=>el.querySelector('video')&&el.getBoundingClientRect().width>0);
  const controls=next?.querySelector('.bpx-player-control-bottom-right')||next?.querySelector('.bpx-player-control-bottom');
  if(!next||!controls){if(player){close();button?.remove();delete host.dataset.playerIntegrated;host.style.cssText=previousStyle;document.documentElement.append(host);player=null;}return;}
  if(!player){previousStyle=host.style.cssText;close();}player=next;host.dataset.playerIntegrated='true';host.style.removeProperty('display');if(getComputedStyle(player).position==='static')player.style.position='relative';const full=!!(document.fullscreenElement||document.querySelector('.bpx-player-container[data-screen=web],.bpx-player-container[data-screen=full]'));if(full&&host.dataset.panelDock==='external'){close();host.dataset.panelDock='player';}const parent=host.dataset.panelDock==='external'?document.documentElement:player;if(host.parentElement!==parent)parent.append(host);
  if(!touch&&!button){button=document.createElement('button');button.id='bili-language-player-button';button.type='button';button.className='bpx-player-ctrl-btn';button.textContent='双语';button.title='语言助手：字幕与左右耳';button.setAttribute('aria-label','字幕与声音');button.setAttribute('aria-haspopup','dialog');button.style.cssText='height:100%;min-width:44px;flex-shrink:0;align-self:center;cursor:pointer;border:0;border-radius:4px;background:transparent;color:#fff;font:inherit;white-space:nowrap;padding:0 8px;';button.onclick=e=>{e.stopPropagation();const external=host.dataset.panelDock==='external';host.dataset.panelDock='player';integrate();if(section.hidden||external)launcher.click();else close();button.setAttribute('aria-expanded',String(!section.hidden));};}
  if(button&&button.parentElement!==controls)controls.prepend(button);
  if(!section.hidden){positionPanel(controls);syncSize?.();}
 }
 document.addEventListener('bili-panel-open',event=>{let value;try{value=JSON.parse(event.detail);}catch{return;}const external=value.location==='external',same=host.dataset.panelDock===(external?'external':'player');host.dataset.panelDock=external?'external':'player';integrate();if(value.toggle&&same&&!section.hidden)close();else if(section.hidden)launcher.click();if(value.settings)selectPane('favorites');});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!section.hidden)close();});
 launcher.addEventListener('click',()=>{
  globalThis.BiliMobileButtonSettings?.mount();
  decorate();
  positionPanel();
 });
 let pending;const schedule=()=>{if(!pending)pending=setTimeout(()=>{pending=null;integrate();},40);};
 const controlsSelector='.bpx-player-container,.bpx-player-control-bottom,.bpx-player-control-bottom-right,video';
 new MutationObserver(records=>{
  if(player&&(!player.isConnected||!touch&&!button?.isConnected)||records.some(record=>
   record.attributeName==='data-screen'||[...record.addedNodes,...record.removedNodes].some(node=>
    node instanceof Element&&(node.matches(controlsSelector)||node.querySelector(controlsSelector))
   )
  ))schedule();
 }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen']});
 document.addEventListener('fullscreenchange',schedule);
 document.addEventListener('webkitfullscreenchange',schedule);
 document.addEventListener('loadedmetadata',event=>{if(event.target.matches?.(controlsSelector))schedule();},true);
 window.addEventListener('resize',schedule);
  if(touch)window.visualViewport?.addEventListener('resize',schedule);
 decorate();
 integrate();
})();

;
(() => {
 if(!document.getElementById('bili-dual-native'))return;
 const preference='bili-auto-highest-quality';
 const group=document.createElement('div');
 group.id='player-playback-settings';
 group.dataset.playerPane='subtitles';
 const heading=document.createElement('h4');heading.textContent='播放设置';group.append(heading);
 const label=document.createElement('label');
 const toggle=document.createElement('input');
 toggle.type='checkbox';
 toggle.id='bili-auto-highest-quality';
 toggle.checked=localStorage.getItem(preference)==='on';
 label.append(toggle,' 开播前自动选择最高可用画质');
 group.append(label);
 if (Math.min(screen.width,screen.height) <= 699 &&
     (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints) &&
     /\/video\/BV[\da-z]+\/?$/i.test(location.pathname)) {
  const direct = document.createElement('button');
  direct.type = 'button';
  direct.textContent = '试用快速播放器';
  direct.addEventListener('click',() => {
   const video = document.querySelector('.bpx-player-container video');
   const target = new URL(location.href);
   target.searchParams.set('bili_mobile_player','direct');
   if (video?.readyState > 0 && Number.isFinite(video.currentTime)) {
    target.searchParams.set('t',String(Math.floor(video.currentTime)));
   }
   location.assign(target);
  });
  group.append(direct);
 }
 function mount(){
  if(group.isConnected)return;
  const root=document.getElementById('bili-dual-native')?.shadowRoot;
  const section=root?.querySelector('section');
  if(!section)return;
  group.hidden=root.querySelector('[data-player-tab="subtitles"][aria-selected="false"]')!==null;
  section.append(group);
 }

 const nativeVideo='.bpx-player-container video';
 const started=()=>[...document.querySelectorAll(nativeVideo)].some(video=>video.readyState>=2||video.currentTime>0||!video.paused);
 const menuSelector='.bpx-player-ctrl-quality';
 const itemSelector='.bpx-player-ctrl-quality-menu-item[data-value]';
 const currentVideo=()=>(location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1')+'|'+(globalThis.BiliWatchLaterRoute?.videoId()||''));
 let route='',manual=false,decided=false,applying=false,loaded=false;
 let account=null,accountRequest=null,accountChecked=0;

 async function checkAccount(){
  const now=Date.now();
  if(accountRequest||now-accountChecked<(account?300000:8000))return;
  accountChecked=now;
  const requestedRoute=route;
  const request=fetch('https://api.bilibili.com/x/web-interface/nav',{credentials:'include',signal:AbortSignal.timeout(5000)})
   .then(r=>r.json()).then(({code,data})=>{
    if(code!==0||request!==accountRequest||requestedRoute!==currentVideo()||typeof data?.isLogin!=='boolean')return;
    account={login:data.isLogin,vip:(data.vip?.status??data.vipStatus)===1,due:Number(data.vip?.due_date??data.vipDueDate)||0};
   }).catch(()=>{}).finally(()=>{if(accountRequest===request)accountRequest=null;});
  accountRequest=request;
 }

 function resetRoute(){
  const next=currentVideo();
  if(next===route)return;
  route=next;
  manual=false;
  decided=false;
  loaded=started();
  account=null;accountRequest=null;accountChecked=0;
 }
 function available(item){
  if(item.matches('[disabled],[aria-disabled="true"],.bpx-state-disabled,.disabled'))return false;
  const badge=item.querySelector('.bpx-player-ctrl-quality-badge,.bpx-player-ctrl-quality-badge-bigvip,.bpx-player-ctrl-quality-badge-needlogin');
  if(Number(item.dataset.value)>80||badge?.matches('.bpx-player-ctrl-quality-badge-bigvip')||badge?.textContent.includes('大会员'))
   return account?.login===true&&account.vip&&(!account.due||account.due>Date.now());
  if(badge?.matches('.bpx-player-ctrl-quality-badge-needlogin')||badge?.textContent.includes('登录'))return account?.login===true;
  return !badge;
 }
 function tick(){
  mount();
  resetRoute();
  if(!toggle.checked||manual||decided||(!/\/video\//.test(location.pathname)&&!globalThis.BiliWatchLaterRoute?.videoId()))return;
  const menus=[...document.querySelectorAll(menuSelector)];
  const menu=menus.find(el=>el.closest('.bpx-player-container')?.querySelector('video')?.getClientRects().length)
   ||menus.find(el=>el.getClientRects().length)
   ||menus.find(el=>el.querySelector(itemSelector));
  if(loaded||started()){loaded=true;decided=true;return;}
  if(!menu?.closest('.bpx-player-container')?.querySelector('video'))return;
  const options=[...(menu?.querySelectorAll(itemSelector)||[])].filter(el=>Number(el.dataset.value)>0);
  if(!options.length)return;
  if(options.some(el=>Number(el.dataset.value)>80||el.querySelector('.bpx-player-ctrl-quality-badge,.bpx-player-ctrl-quality-badge-bigvip,.bpx-player-ctrl-quality-badge-needlogin'))){
   checkAccount();
   if(!account&&accountRequest)return;
  }
  const best=options.filter(available).sort((a,b)=>Number(b.dataset.value)-Number(a.dataset.value))[0];
  if(loaded||started())return;
  if(!best)return;
  decided=true;
  if(best.classList.contains('bpx-state-active'))return;
  applying=true;
  try{best.click();}finally{applying=false;}
 }
 for(const type of ['loadeddata','playing'])document.addEventListener(type,event=>{
  if(!event.target.matches?.(nativeVideo))return;
  resetRoute();loaded=true;
 },true);
 // Selections from the touch picker forward a synthetic click. Do not override them.
 globalThis.BiliMobileManualQuality=()=>{resetRoute();manual=true;};
 document.addEventListener('click',event=>{
  if(applying||!event.isTrusted||!event.target.closest?.(menuSelector+' '+itemSelector))return;
  globalThis.BiliMobileManualQuality();
 },true);
 toggle.onchange=()=>{
  localStorage.setItem(preference,toggle.checked?'on':'off');
  manual=false;
  decided=false;
  tick();
 };
 tick();
 setInterval(()=>{if(!group.isConnected||(!document.hidden&&toggle.checked))tick();},600);
})();

;
(()=>{
 const root=document.getElementById('bili-dual-native')?.shadowRoot;
 const section=root?.querySelector('section');
 if(!section)return;
 const sponsorSkipKey='bili-integration-sponsor-skip';
 const sponsorExtraKey='bili-integration-sponsor-extra';
 const plugins=[
  ['线程撕裂者','bili-integration-btr',false,'兼容加速，保留原播放器和进度。'],
  ['屏蔽工具','bili-integration-blocker',true,'按已保存的屏蔽规则过滤内容。'],
  ['评论属地','bili-integration-comments',true,'在评论里显示可用的属地信息。']
 ];
 if(Math.min(screen.width,screen.height)<=699&&
    (matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0)){
  plugins.push(['B站空降助手',sponsorSkipKey,true,'使用 BilibiliSponsorBlock 社区标记，自动跳过赞助片段。']);
  plugins.push(['空降助手：更多片段',sponsorExtraKey,false,'同时跳过片头、片尾、自我推广和三连提醒。']);
 }
 const pane=document.createElement('div');
 pane.dataset.playerPane='plugins';
 pane.hidden=root.querySelector('[data-player-tab="plugins"]')?.getAttribute('aria-selected')!=='true';
 const status=document.createElement('p');
 status.setAttribute('role','status');
 const controls=new Map();
 for(const [name,key,enabled,description] of plugins){
  const label=document.createElement('label');
  const box=document.createElement('input');
  box.type='checkbox';box.disabled=true;box.setAttribute('aria-label',name);
  const hint=document.createElement('div');hint.textContent=description;
  label.append(box,' '+name,hint);pane.append(label);
  controls.set(key,{box,enabled});
  box.addEventListener('change',async()=>{
   box.disabled=true;
   try{
    if(key==='bili-integration-btr'){
     const result=await chrome.runtime.sendMessage({type:'bili-set-thread-registration',enabled:box.checked});
     if(!result?.ok)throw new Error('线程撕裂者注册失败');
    }else await chrome.storage.local.set({[key]:box.checked});
    status.textContent=key===sponsorSkipKey||key===sponsorExtraKey?'已保存，立即生效。':'已保存，下次打开页面生效。';
   }catch{
    const values=await chrome.storage.local.get(key).catch(()=>({}));
    box.checked=values[key]??enabled;
    status.textContent='保存失败，请重试。';
   }finally{box.disabled=false;}
  });
 }
 pane.append(status);section.append(pane);
 chrome.storage.local.get([...controls.keys()]).then(values=>{
  for(const [key,{box,enabled}] of controls){box.checked=values[key]??enabled;box.disabled=false;}
 }).catch(()=>{status.textContent='暂时读取不到插件设置。';});
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local')return;
  for(const [key,{box,enabled}] of controls)if(changes[key])box.checked=changes[key].newValue??enabled;
 });
})();

}catch(error){console.error("Bili mobile group 10",error)}}
;
if(["www.bilibili.com","t.bilibili.com","space.bilibili.com"].includes(location.hostname)){try{
(() => {
  const css = `
  :host, body.bili-extension-popup {
    --panel:#101923; --surface:#17232f; --well:#0c141e; --border:#2c3b49;
    --accent:#83ebce; --accent-ink:#10271f; --ink:#edf4fb; --muted:#a8b8c9;
    --ui-font:Inter,"Segoe UI","Microsoft YaHei",system-ui,sans-serif;
    color:var(--ink); font:13px/1.5 var(--ui-font); color-scheme:dark;
  }
  [data-bili-panel], body.bili-extension-popup {
    background:var(--panel)!important; color:var(--ink)!important;
    scrollbar-width:thin; scrollbar-color:#486073 var(--panel); overscroll-behavior:contain;
  }
  [data-bili-panel]{box-sizing:border-box;inline-size:min(420px,calc(100vw - 28px));padding:14px!important;
    border:1px solid var(--border)!important;border-radius:16px!important;
    box-shadow:0 18px 52px #0008;scroll-padding-top:109px}
  [data-bili-panel][data-web-only]{height:min(660px,calc(100dvh - 92px))}
  [data-bili-panel] [hidden],body.bili-extension-popup [hidden]{display:none!important}
  [data-bili-panel] h3,[data-bili-panel] h4{color:var(--ink)}
  [data-bili-panel] small,[data-bili-panel] .wheel-note,body.bili-extension-popup .wheel-note{color:var(--muted)}
  :is([data-bili-panel],.bili-extension-popup) :is(button,input,select,summary),[data-bili-launcher] {font:inherit}
  :is([data-bili-panel],.bili-extension-popup) :is(button,input,select,summary,[tabindex]):focus-visible,[data-bili-launcher]:focus-visible {
    outline:2px solid var(--accent);outline-offset:2px
  }
  :is([data-bili-panel],.bili-extension-popup) button,[data-bili-launcher] {
    background:var(--surface);border:1px solid var(--border);color:var(--ink);border-radius:8px;
    padding:6px 10px;min-height:30px;cursor:pointer;transition:background-color .15s,border-color .15s;
  }
  :is([data-bili-panel],.bili-extension-popup) button:hover:not(:disabled),[data-bili-launcher]:hover {
    background:#223747;border-color:#526a7d
  }
  :is([data-bili-panel],.bili-extension-popup) button:disabled{opacity:.45;cursor:default}
  :is([data-bili-panel],.bili-extension-popup) :is([data-bili-primary],#dual-start,#page-settings),
  [data-bili-launcher]{background:var(--accent);color:var(--accent-ink);border-color:transparent;font-weight:650}
  :is([data-bili-panel],.bili-extension-popup) :is([data-bili-primary],#dual-start,#page-settings):hover,[data-bili-launcher]:hover{
    background:#adf8e2;color:var(--accent-ink);border-color:transparent
  }
  :is([data-bili-panel],.bili-extension-popup) :is(input[type=number],input[type=text],select) {
    color:var(--ink);background:var(--well);border:1px solid var(--border);border-radius:7px;
    min-height:30px;padding:4px 8px;box-sizing:border-box;max-width:100%;
  }
  :is([data-bili-panel],.bili-extension-popup) input[type=checkbox]{accent-color:var(--accent);vertical-align:middle;margin:0 7px 0 0}
  [data-bili-panel] input[type=range]{appearance:none;width:100%;min-width:0;height:20px;margin:0;
    background:transparent;cursor:pointer;accent-color:var(--accent)}
  [data-bili-panel] input[type=range]::-webkit-slider-runnable-track{
    height:4px;border-radius:8px;background:linear-gradient(to right,var(--accent) var(--fill,0%),#364859 var(--fill,0%));
  }
  [data-bili-panel] input[type=range]::-moz-range-track{height:4px;border-radius:8px;background:#364859}
  [data-bili-panel] input[type=range]::-moz-range-progress{height:4px;border-radius:8px;background:var(--accent)}
  [data-bili-panel] input[type=range]::-webkit-slider-thumb{
    appearance:none;width:13px;height:13px;margin-top:-4.5px;border-radius:50%;border:2px solid var(--panel);background:var(--accent)
  }
  [data-bili-panel] input[type=range]::-moz-range-thumb{
    width:11px;height:11px;border-radius:50%;border:2px solid var(--panel);background:var(--accent)
  }
  [data-bili-panel] #bili-panel-header{position:sticky;top:-14px;z-index:3;background:var(--panel);
    margin:-14px -14px 12px;padding:13px 14px 10px;box-shadow:none;border-bottom:1px solid var(--border)}
  [data-bili-panel] .bili-panel-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px}
  [data-bili-panel] #bili-panel-header h3{margin:0!important;font-size:16px;letter-spacing:.02em;font-weight:720}
  [data-bili-panel] :is(#collapse,#close){float:none;min-height:28px;padding:3px 8px;color:var(--muted)}
  [data-bili-panel] #player-language-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;
    border:1px solid var(--border);background:var(--well);padding:3px;border-radius:9px}
  [data-bili-panel] #player-language-tabs[data-web-only]{grid-template-columns:repeat(2,minmax(0,1fr))}
  [data-bili-panel] #player-language-tabs button{padding:4px 2px;border-color:transparent;white-space:nowrap;font-size:12px!important;min-width:0}
  [data-bili-panel] #player-language-tabs button[aria-selected=false]{background:transparent;color:var(--muted)}
  [data-bili-panel] #player-language-tabs button[aria-selected=true]{background:var(--accent);color:var(--accent-ink);font-weight:700}
  [data-bili-panel] #player-fonts-pane{display:grid;gap:12px}
  [data-bili-panel] #player-fonts-pane .bili-font-card,[data-bili-panel] .bili-panel-card{
    min-width:0;margin:0 0 11px!important;padding:11px!important;background:var(--surface);
    border:1px solid var(--border)!important;border-radius:11px!important;
  }
  [data-bili-panel] #player-fonts-pane .bili-font-card{margin:0!important}
  [data-bili-panel] :is(.bili-font-card,.bili-panel-card) legend{font-weight:700;color:var(--ink);padding:0 6px}
  [data-bili-panel] .bili-font-preview{margin:2px 0 9px;padding:9px 11px;min-height:55px;max-height:125px;
    background:var(--well);border:1px solid var(--border);border-radius:8px;line-height:1.24;overflow:auto;
    text-align:start!important;overflow-wrap:anywhere;color:var(--ink);justify-items:start;
  }
  [data-bili-panel] .bili-dm-size-preview{line-height:1}
  [data-bili-panel] .bili-font-preview [lang=ja]{color:#d8d6fa}
  [data-bili-panel] .bili-font-preview [lang=en]{color:#afd5e9}
  [data-bili-panel] .bili-font-card select{margin:0 0 7px}
  [data-bili-panel] .bili-font-pixel-fields{display:grid;grid-template-columns:minmax(0,1fr);gap:0}
  [data-bili-panel] :is(.bili-font-range,.bili-font-control){display:grid;grid-template-columns:4.6em minmax(0,1fr) 5.7em;
    align-items:center;gap:9px;margin:3px 0;min-height:32px;font-size:12px}
  [data-bili-panel] .bili-font-control > label{margin:0}
  [data-bili-panel] .bili-font-range-gap{border-top:1px solid var(--border);padding-top:5px}
  [data-bili-panel] .bili-font-value{display:flex;align-items:center;gap:4px;padding-right:6px;
    border:1px solid var(--border);border-radius:7px;background:var(--well);color:var(--muted);font-size:11px}
  [data-bili-panel] .bili-font-value input[type=number]{background:transparent;border:none;min-height:26px;
    width:100%;min-width:0;border-radius:6px;padding:3px 4px;text-align:center;font:12px var(--ui-font);font-variant-numeric:tabular-nums}
  [data-bili-panel] .bili-font-value input::placeholder{color:var(--muted);opacity:1}
  [data-bili-panel] .bili-font-card small:not(.bili-font-unit){margin:3px 0;color:var(--muted);font-size:11px}
  [data-bili-panel] .bili-text-colors > div{display:grid;grid-template-columns:minmax(2.2em,1fr) 32px minmax(68px,1fr) auto;align-items:center;gap:6px;margin:5px 0}
  [data-bili-panel] .bili-text-colors input[type=color]{width:32px;height:28px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--well);cursor:pointer}
  [data-bili-panel] .bili-text-colors input[type=text]{width:100%;min-width:0;font-size:16px}
  [data-bili-panel] .bili-panel-card > h4,[data-bili-panel] .bili-panel-card > b:first-child{margin:0 0 7px;font-size:13px}
  [data-bili-panel] .bili-panel-card p{margin:8px 0}
  [data-bili-panel] .bili-panel-card label:has(input[type=checkbox]){display:flex;align-items:center;gap:4px;min-height:24px}
  [data-bili-panel] .bili-panel-card label:has(input[type=number]):not(.bili-font-control){display:flex;align-items:center;justify-content:space-between;gap:8px}
  [data-bili-panel] .bili-panel-card label:has(input[type=range]):not(.bili-font-range){display:grid;grid-template-columns:max-content minmax(0,1fr) auto;gap:8px;align-items:center}
  [data-bili-panel] .bili-panel-card :is(output,#dual-master){color:var(--muted);font-variant-numeric:tabular-nums}
  [data-bili-panel] :is(.language-bar,.ear-slot){border-color:#4a6b6e;background:var(--well);border-radius:9px}
  [data-bili-panel] #language-selected .language-chip{padding:2px 4px 2px 8px;border:1px solid #45656a;
    background:#1e343e;border-radius:8px;max-width:100%}
  [data-bili-panel] #language-selected .language-chip button{min-height:24px;padding:1px 5px}
  [data-bili-panel] .ear-layout{align-items:stretch}
  [data-bili-panel] #ear-swap{align-self:center}
  [data-bili-panel] #dual-status{border:1px solid var(--border);background:var(--well);padding:8px;border-radius:8px;overflow-wrap:anywhere}
  [data-bili-panel] #dual-start[aria-pressed=false]{background:var(--surface);color:var(--ink);border-color:var(--border)}
  [data-bili-panel] #dual-stop[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  [data-bili-panel] hr{border:0;border-top:1px solid var(--border);margin:8px 0}
  [data-bili-panel] #bili-ja-zh-toggle[aria-pressed=true]{color:var(--accent);border-color:#527c77}
  [data-bili-panel] #favorite-wheel-settings summary{padding:4px 0 8px;font-weight:700}
  [data-bili-launcher]{box-sizing:border-box;box-shadow:0 6px 20px #0005;padding:8px 13px}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor{font:inherit}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor :is(.wheel-preview,.wheel-pool,.wheel-tray){
    background:var(--well);border-color:var(--border);border-radius:9px;
  }
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-preview{
    border:1px solid var(--border);background:radial-gradient(circle at 50% 50%,#1b353c,var(--well) 72%);
  }
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor :is(.gap,.slot){min-height:0}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .slot{background:#233c4b;border-color:#517783}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-status{color:var(--accent)}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-toolbar label{display:inline-flex;align-items:center;gap:5px;margin:0}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-toolbar input[type=number]{width:48px}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-policy select{width:auto;flex:1 1 160px}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-columns{
    display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:9px;align-items:start
  }
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-preview{
    width:100%;min-width:0;min-height:0;box-sizing:border-box
  }
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-slot-list{max-height:none;overflow:visible}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-pool{max-height:196px;margin:4px 0 0;padding:5px;gap:4px}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor .wheel-folder{max-width:100%;font-size:11px;min-height:25px;padding:3px 6px}
  :is([data-bili-panel],.bili-extension-popup) .wheel-editor [data-empty-layer]{z-index:1}
  `;

  const mounted = new WeakSet();
  function mount(root) {
    if (mounted.has(root)) return;
    const style = document.createElement('style');
    style.textContent = css;
    (root.head || root).append(style);
    mounted.add(root);
  }

  function paintRange(input) {
    const min = Number(input.min || 0), max = Number(input.max || 100);
    const value = Math.max(0, Math.min(100, 100 * (input.valueAsNumber - min) / (max - min)));
    const fill = value + '%';
    if (input.style.getPropertyValue('--fill') !== fill) input.style.setProperty('--fill', fill);
  }

  const controls = new WeakMap();
  function fontControl(source) {
    const existing = controls.get(source);
    if (existing) return existing;
    const label = source.closest('label'), row = document.createElement('div');
    row.className = (label.className + ' bili-font-control').trim();
    label.replaceWith(row);
    row.append(label);
    label.className = '';
    source.id ||= 'bili-font-' + source.dataset.fontPage + '-' + source.dataset.fontLanguage;
    label.htmlFor = source.id;
    const fromRange = source.type === 'range';
    const mirror = document.createElement('input');
    mirror.type = fromRange ? 'number' : 'range';
    for (const property of ['min', 'max', 'step']) mirror[property] = source[property];
    const unit = source.id.startsWith('danmaku-font-') ? '%' : 'px';
    const name = source.getAttribute('aria-label') || '分行间距';
    mirror.setAttribute('aria-label', name + (fromRange ? '数值' : '滑块'));
    const range = fromRange ? source : mirror, number = fromRange ? mirror : source;
    const value = document.createElement('span');
    value.className = 'bili-font-value';
    const suffix = document.createElement('span');
    suffix.textContent = unit;
    suffix.setAttribute('aria-hidden', 'true');
    // Keep the original control and all its existing state and persistence handlers.
    row.append(range, value);
    value.append(number, suffix);
    const output = row.querySelector('output');
    if (output) output.hidden = true;
    const sync = () => {
      mirror.disabled = source.disabled;
      if (source.getRootNode().activeElement !== mirror) {
        const target = source.value || source.dataset.defaultSize || source.min;
        if (mirror.value !== target) mirror.value = target;
      }
      paintRange(range);
    };
    function forward(type) {
      if (!Number.isFinite(mirror.valueAsNumber) || !mirror.validity.valid) return;
      source.value = mirror.value;
      source.dispatchEvent(new Event(type, {bubbles:true}));
    }
    mirror.addEventListener('input', () => { forward('input'); paintRange(range); });
    mirror.addEventListener('change', () => forward('change'));
    mirror.addEventListener('blur', sync);
    source.addEventListener('input', sync);
    source.addEventListener('change', sync);
    controls.set(source, sync);
    return sync;
  }

  function paint(root) {
    globalThis.BiliTextColors?.decorate(root);
    for (const input of root.querySelectorAll('.bili-font-pixel-fields input[data-font-language], .bili-font-pixel-fields input[id^="player-subtitle-size-"], .bili-font-card input[type=range]:not(.bili-font-value input):not(.bili-font-pixel-fields input)')) {
      fontControl(input)();
    }
    for (const input of root.querySelectorAll('[data-bili-panel] input[type=range]')) paintRange(input);
  }

  function panel(root, section) {
    mount(root);
    if (section.hasAttribute('data-bili-panel')) return;
    section.dataset.biliPanel = '';
    section.addEventListener('input', event => {
      if (event.target.type === 'range') paintRange(event.target);
    });
    section.addEventListener('change', event => {
      if (event.target.matches('.bili-font-card select')) paint(root);
    });
    section.addEventListener('keydown', event => {
      // The player binds arrow keys at window level. Leave them to the focused control.
      if (event.key !== 'Escape') event.stopPropagation();
      if (event.target.getAttribute('role') !== 'tab') return;
      const tabs = [...event.target.parentElement.children];
      const index = tabs.indexOf(event.target);
      const next = {
        ArrowLeft: (index - 1 + tabs.length) % tabs.length, ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    });
  }
  if (document.body?.classList.contains('bili-extension-popup')) mount(document);
  globalThis.BiliPanelTheme = {mount, panel, paint};
})();

;
(()=>{
 if(document.documentElement.hasAttribute('data-mobile-app-page')||document.getElementById('bili-language-unified-style'))return;
 const style=document.createElement('style');style.id='bili-language-unified-style';style.textContent='html[data-bili-language-fullscreen] #bili-dual-native:not([data-player-integrated]),html[data-bili-language-fullscreen] #bili-language-host,html[data-bili-language-fullscreen] #bili-ja-zh-toggle,html[data-bili-language-fullscreen] #bili-translation-settings{display:none!important}';document.documentElement.append(style);
 function fullscreen(){const full=!!(document.fullscreenElement||document.webkitFullscreenElement||document.body?.classList.contains('webscreen-fix')||document.querySelector('.bpx-player-container[data-screen="web"],.bpx-player-container[data-screen="full"]'));if(full!==document.documentElement.hasAttribute('data-bili-language-fullscreen'))document.documentElement.toggleAttribute('data-bili-language-fullscreen',full);}
 let ownHost;
 function makeHost(){const host=document.createElement('div');host.id='bili-language-host';const root=host.attachShadow({mode:'open'});root.innerHTML='<style>:host{font:13px system-ui;color:#ecf4ff}button{cursor:pointer;background:#71e3c3;color:#10202a;border:0;border-radius:6px;padding:8px}#launcher{position:fixed;right:18px;bottom:18px;z-index:2147483646}section{position:fixed;right:18px;bottom:60px;width:300px;max-height:65vh;overflow:auto;padding:16px;border:1px solid #456;border-radius:12px;background:#142638;z-index:2147483647}section[hidden]{display:none}</style><button id="launcher">语言助手</button><section hidden><button id="close">收起面板 ▾</button><h3>网页语言对照</h3></section>';document.documentElement.append(host);const section=root.querySelector('section');root.querySelector('#launcher').onclick=()=>section.hidden=!section.hidden;root.querySelector('#close').onclick=()=>section.hidden=true;document.addEventListener('pointerdown',event=>{if(!event.composedPath().includes(host))section.hidden=true;});document.addEventListener('keydown',event=>{if(event.key==='Escape')section.hidden=true;});return host;}
 function integrate(){fullscreen();const toggle=document.getElementById('bili-ja-zh-toggle'),settings=document.getElementById('bili-translation-settings');if(!toggle&&!settings)return;const host=document.getElementById('bili-dual-native')||(ownHost||=makeHost()),root=host.shadowRoot,section=root?.querySelector('section');if(!section)return;if(!host.dataset.unified){host.dataset.unified='true';}const launcher=root.querySelector('#launcher');if(launcher){launcher.textContent='语言助手';launcher.setAttribute('aria-label','语言助手');}const heading=section.querySelector('h3');if(heading)heading.textContent='B站语言助手';let group=root.querySelector('#bili-web-language-controls');if(!group){group=document.createElement('div');group.id='bili-web-language-controls';group.style.cssText='margin:10px 0;padding:10px 0;border-bottom:1px solid #456;';const title=document.createElement('b');title.textContent='网页标题、动态与评论';group.append(title);section.append(group);}for(const el of [toggle,settings])if(el&&el.parentNode!==group){el.style.cssText='display:block;position:static;margin:10px 0;padding:8px;border:1px solid #456;border-radius:6px;background:#152536;color:#dff5ff;font:13px system-ui;';group.append(el);}}
 document.addEventListener('bili-web-language-controls-ready',integrate);
 new MutationObserver(fullscreen).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-screen']});
 if(document.body)new MutationObserver(fullscreen).observe(document.body,{attributes:true,attributeFilter:['class']});
 document.addEventListener('fullscreenchange',fullscreen);
 document.addEventListener('webkitfullscreenchange',fullscreen);
 integrate();
})();

}catch(error){console.error("Bili mobile group 11",error)}}
;
if(["www.bilibili.com","t.bilibili.com","space.bilibili.com"].includes(location.hostname)){try{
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

}catch(error){console.error("Bili mobile group 12",error)}}
;
if(["www.bilibili.com"].includes(location.hostname)){try{
(()=>{
 if(document.documentElement.hasAttribute('data-mobile-app-page')||
    (!/\/video\//.test(location.pathname)&&!globalThis.BiliWatchLaterRoute?.matches()))return;
 function routeKey(){
  const query=new URLSearchParams(location.search),identity=new URLSearchParams();
  for(const key of ['p','bvid','oid','cid'])if(query.has(key))identity.set(key,query.get(key));
  return location.pathname+(identity.size?'?'+identity:'');
 }
 if(window.__biliDanmakuTranslation)return;
 window.__biliDanmakuTranslation=true;

 const key='bili-danmaku-translation-enabled',selector='.bili-danmaku-x-dm';
 const inlineKey='bili-danmaku-short-inline',languages=['zh','en','ja'],cache=new Map(),byLanguage=new Map(languages.map(lang=>[lang,new Map()]));
 let shortInline=localStorage.getItem(inlineKey)==='true',shown=new WeakMap();
 const fixedKey='bili-danmaku-translate-fixed';
 const fixedSelector='.bili-danmaku-x-center,.bili-danmaku-x-high-top';
 const rollingSelector='.bili-danmaku-x-roll,.bili-danmaku-x-bidirection-reverse';
 const isFixed=element=>element.matches(fixedSelector)&&!element.matches(rollingSelector);
 let translateFixed=localStorage.getItem(fixedKey)!=='false';
 const sizeKey='bili-danmaku-font-percent-by-language',minSize=20,maxSize=300;
 const fontOptions=[['zh','中文','这段真精彩'],['ja','日语','この場面、よかったね！'],['en','英语','That was a great scene!']];
 const validSize=value=>Number.isFinite(value)&&value>=minSize&&value<=maxSize;
 const legacySize=Number(localStorage.getItem('bili-danmaku-translated-font-percent'));
 let savedSizes={};
 try{savedSizes=JSON.parse(localStorage.getItem(sizeKey)||'{}')||{};}catch{}
 const fontSizes=Object.fromEntries(fontOptions.map(([lang])=>[
  lang,Math.round(validSize(savedSizes[lang])?savedSizes[lang]:validSize(legacySize)?legacySize:75)
 ]));
 const originalSizeKey='bili-danmaku-original-font-percent';
 let originalSize=Number(localStorage.getItem(originalSizeKey));
 if(!validSize(originalSize))originalSize=0;
 const originalScale=()=>originalSize||fontSizes.zh;
 const spacingKey='bili-danmaku-translation-line-gap',maxLineGap=24;
 const storedGap=Number(localStorage.getItem(spacingKey));
 let lineGap=Number.isInteger(storedGap)&&storedGap>=0&&storedGap<=maxLineGap?storedGap:0;
 const stackStyle='display:inline-grid;justify-items:start;row-gap:var(--bili-dm-line-gap, 0px);white-space:normal;line-height:1';
 const description='仅显示 B 站已有的英日译文。点击日语查看假名，再点恢复。';
 const kanaClass='bili-dm-kana',textClass='bili-dm-translated-text',kanji=/[\u3400-\u9fff々]/u;
 let placed=new WeakMap();
 const layerSelector='.bpx-player-row-dm-wrap';
 const fixedHoldDuration=4000,heldComments=new Map(),heldTriggers=new WeakMap();
 const laneCss=document.createElement('style');
 laneCss.textContent=`
  html[data-bili-dm-scale-original] [data-bili-dm-plain]:is(:not([data-bili-dm-original]),[data-bili-dm-folded]){
   font-size:calc(var(--fontSize,var(--bili-dm-plain-base)) * var(--bili-dm-font-original))!important
  }
  html[data-bili-danmaku-custom-color] [data-bili-dm-plain]:is(:not([data-bili-dm-original]),[data-bili-dm-folded]){
   color:var(--bili-color-danmaku-zh)!important
  }
  [data-bili-dm-held]{opacity:0!important}
  [data-bili-dm-held], [data-bili-dm-held] *{pointer-events:none!important}
  [data-bili-dm-lane],[data-bili-dm-center]{translate:var(--bili-dm-center-offset,0px) var(--bili-dm-lane-offset,0px)}
  [data-bili-dm-folded]{line-height:var(--bili-dm-original-line)!important;white-space:var(--bili-dm-original-wrap)!important}
  [data-bili-dm-folded] > .bili-dm-translated-text{display:none!important}
  [data-bili-dm-folded]::after{content:attr(data-bili-dm-original)}
 `;
 document.documentElement.append(laneCss);
 let enabled=localStorage.getItem(key)!=='false',route=routeKey();
 let routeLocation=location.pathname+location.search;

 function status(text){
  const el=document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('#danmaku-translate-status');
  if(el&&el.textContent!==text)el.textContent=text;
 }
 function toggleBridge(){
  document.documentElement.toggleAttribute('data-bili-dm-scale-original',enabled);
  document.dispatchEvent(new CustomEvent('bili-danmaku-official-toggle',{detail:enabled?'on':'off'}));
 }
 function applyFontPercent(){
  for(const [lang] of fontOptions)document.documentElement.style.setProperty('--bili-dm-font-'+lang,String(fontSizes[lang]/100));
  document.documentElement.style.setProperty('--bili-dm-font-original',String(originalScale()/100));
 }
 function applyLineGap(){
  document.documentElement.style.setProperty('--bili-dm-line-gap',lineGap+'px');
 }
 function setup(){
  const ui=document.getElementById('bili-dual-native')?.shadowRoot,section=ui?.querySelector('section');
  if(!section||ui.querySelector('#danmaku-translate-toggle'))return;
  const label=document.createElement('label');
  label.style.cssText='display:block;margin:10px 0';
  label.innerHTML='<input type="checkbox" id="danmaku-translate-toggle"> 弹幕中英日对照 <small id="danmaku-translate-status"></small>';
  const layoutLabel=document.createElement('label');
  layoutLabel.style.cssText='display:block;margin:10px 0';
  const layout=document.createElement('input');
  layout.type='checkbox';
  layout.id='danmaku-short-inline';
  layout.checked=shortInline;
  layoutLabel.append(layout,' 短弹幕译文同行');
  const fixedLabel=document.createElement('label');
  fixedLabel.style.cssText='display:block;margin:10px 0';
  const fixedToggle=document.createElement('input');
  fixedToggle.type='checkbox';
  fixedToggle.id='danmaku-translate-fixed';
  fixedToggle.checked=translateFixed;
  fixedLabel.append(fixedToggle,' 翻译固定弹幕（顶部和底部）');
  const sizes=document.createElement('fieldset');
  sizes.className='bili-font-card';
  const legend=document.createElement('legend');
  legend.textContent='弹幕';
  const preview=document.createElement('div');
  preview.className='bili-dm-size-preview bili-font-preview';
  preview.setAttribute('aria-label','翻译弹幕字号预览');
  preview.style.cssText=stackStyle+';display:grid';
  sizes.append(legend,preview);
  let paintOriginal=()=>{};
  for(const [lang,name,sample] of fontOptions){
   const sampleRow=document.createElement('div');
   sampleRow.lang=lang;
   sampleRow.textContent=sample;
   sampleRow.style.fontSize='calc(24px * var(--bili-dm-font-'+lang+'))';
   preview.append(sampleRow);
   const label=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output');
   label.className='bili-font-range';
   input.id='danmaku-font-'+lang;
   input.setAttribute('aria-label',name+'弹幕字号');
   input.type='range';
   input.min=String(minSize);
   input.max=String(maxSize);
   input.value=String(fontSizes[lang]);
   value.htmlFor=input.id;
   const paint=()=>{value.value=fontSizes[lang]+'%';input.setAttribute('aria-valuetext',value.value);};
   input.oninput=()=>{
    fontSizes[lang]=input.valueAsNumber;
    localStorage.setItem(sizeKey,JSON.stringify(fontSizes));
    applyFontPercent();
    paint();
    paintOriginal();
   };
   paint();
   label.append(name,input,value);
   sizes.append(label);
  }
  const plainSample=document.createElement('div');
  plainSample.textContent='未翻译弹幕预览';
  plainSample.style.fontSize='calc(24px * var(--bili-dm-font-original))';
  preview.append(plainSample);
  const followLabel=document.createElement('label'),follow=document.createElement('input');
  follow.type='checkbox';follow.checked=!originalSize;
  followLabel.append(follow,' 未翻译弹幕跟随中文字号');
  const plainLabel=document.createElement('label'),plain=document.createElement('input');
  plainLabel.className='bili-font-range';
  plain.type='range';plain.id='danmaku-font-original';plain.min=String(minSize);plain.max=String(maxSize);
  plain.setAttribute('aria-label','未翻译弹幕字号');
  plainLabel.append('未翻译',plain);
  paintOriginal=()=>{
   plain.value=String(originalScale());
   plain.disabled=follow.checked;
   plain.setAttribute('aria-valuetext',plain.value+'%');
  };
  const saveOriginal=value=>{
   originalSize=value;
   localStorage.setItem(originalSizeKey,String(value));
   applyFontPercent();paintOriginal();
  };
  follow.onchange=()=>saveOriginal(follow.checked?0:fontSizes.zh);
  plain.oninput=()=>saveOriginal(plain.valueAsNumber);
  paintOriginal();
  sizes.append(followLabel,plainLabel);
  const hint=document.createElement('small');
  hint.textContent='100% 为播放器普通弹幕字号';
  const spacingLabel=document.createElement('label'),spacing=document.createElement('input'),spacingValue=document.createElement('output');
  spacingLabel.className='bili-font-range bili-font-range-gap';
  spacing.id='danmaku-line-gap';
  spacing.type='range';
  spacing.min='0';
  spacing.max=String(maxLineGap);
  spacing.value=String(lineGap);
  spacing.setAttribute('aria-label','翻译弹幕行间距');
  spacingValue.htmlFor=spacing.id;
  const paintSpacing=()=>{
   spacingValue.value=lineGap+' px';
   spacing.setAttribute('aria-valuetext',spacingValue.value);
  };
  spacing.oninput=()=>{
   lineGap=spacing.valueAsNumber;
   localStorage.setItem(spacingKey,String(lineGap));
   applyLineGap();
   paintSpacing();
  };
  paintSpacing();
  spacingLabel.append('分行间距',spacing,spacingValue);
  sizes.append(hint,spacingLabel);
  const pane=document.createElement('div');
  pane.dataset.playerPane='subtitles';
  pane.hidden=ui.querySelector('[data-player-tab="subtitles"][aria-selected="false"]')!==null;
  sizes.id='bili-dm-font-settings';
  const fonts=ui.getElementById('player-fonts-pane');
  const heading=document.createElement('h4');heading.textContent='弹幕';
  pane.append(heading,label,fixedLabel,layoutLabel);
  (fonts||pane).append(sizes);
  const subtitles=ui.getElementById('language-pool')?.parentElement;
  (subtitles||ui.getElementById('player-language-tabs')||section.querySelector('h3')).after(pane);
  layout.onchange=()=>{
   shortInline=layout.checked;
   localStorage.setItem(inlineKey,String(shortInline));
   restoreLayout();
   if(enabled)scan(document);
  };
  fixedToggle.onchange=()=>{
   translateFixed=fixedToggle.checked;
   if(!translateFixed)clearHeldComments();
   localStorage.setItem(fixedKey,String(translateFixed));
   if(enabled)scan(document);
  };
  const toggle=label.querySelector('input');
  toggle.checked=enabled;
  status(description);
  toggle.onchange=()=>{
   enabled=toggle.checked;
   localStorage.setItem(key,String(enabled));
   reset();
   status(description);
   toggleBridge();
   bindLayers();
   if(enabled)scan(document);
  };
 }
 function restoreNode(node){
  if(node.dataset.biliDmRendered===node.textContent)node.textContent=node.dataset.biliDmOriginal;
  node.style.fontSize=node.dataset.biliDmSize||'';
  node.style.lineHeight=node.dataset.biliDmLine||'';
  node.style.whiteSpace=node.dataset.biliDmWhite||'';
  delete node.dataset.biliDmFolded;
  node.style.removeProperty('--bili-dm-original-line');
  node.style.removeProperty('--bili-dm-original-wrap');
  for(const name of ['Original','Rendered','Size','Line','White'])delete node.dataset['biliDm'+name];
 }
 function restoreLayout(){
  clearHeldComments();
  shown=new WeakMap();
  placed=new WeakMap();
  document.querySelectorAll('[data-bili-dm-lane],[data-bili-dm-center]').forEach(resetPosition);
  document.querySelectorAll('[data-bili-dm-original]').forEach(restoreNode);
 }
 function reset(){
  cache.clear();
  for(const index of byLanguage.values())index.clear();
  restoreLayout();
 }
 function syncRoute(){
  const locationKey=location.pathname+location.search;
  if(locationKey===routeLocation)return;
  routeLocation=locationKey;
  const next=routeKey();
  if(next===route)return;
  route=next;
  reset();
  status(description);
  toggleBridge();
 }
 function indexRow(incoming,native){
  const id=incoming.id;
  if(typeof id!=='string')return;
  let row=cache.get(id);
  if(!row){row={native:new Set()};cache.set(id,row);}
  for(const lang of languages){
   const value=incoming[lang];
   if(typeof value!=='string'||!value||(!native&&row.native.has(lang)))continue;
   if(native)row.native.add(lang);
   if(row[lang]===value)continue;
   const index=byLanguage.get(lang);
   const old=index.get(row[lang]);
   old?.delete(row);
   if(old&&!old.size)index.delete(row[lang]);
   row[lang]=value;
   if(!index.has(value))index.set(value,new Set());
   index.get(value).add(row);
  }
 }
 function officialLines(text,original){
  const locale=location.pathname.match(/^\/(ja|en)(?=\/)/)?.[1]||'zh';
  const matches=byLanguage.get(locale).get(text)||
   new Set(languages.flatMap(lang=>[...byLanguage.get(lang).get(text)||[]]));
  const lines=[],included=new Set();
  for(const lang of languages){
   const versions=new Set([...matches].map(row=>row[lang]).filter(Boolean));
   const value=lang===locale?original:versions.size===1?[...versions][0]:null;
   if(!value||included.has(value.trim()))continue;
   if(lang!==locale&&value===text)continue;
   lines.push([lang,value]);
   included.add(value.trim());
  }
  return lines;
 }
 function add(element){
  if(!enabled||!element.matches?.(selector)||!element.isConnected)return;
  const held=heldComments.get(element);
  if(held&&!sameHeldSource(held))revealHeldSource(held);
  const richText=element.querySelector(':scope > .bili-danmaku-x-high-text,:scope > .bili-danmaku-x-dm-vip');
  const node=richText||element;
  if([...node.children].every(child=>child.classList.contains(textClass))&&!node.hasAttribute('data-bili-dm-plain')){
   node.style.setProperty('--bili-dm-plain-base',getComputedStyle(node).fontSize);
   node.dataset.biliDmPlain='';
  }
  const fixed=isFixed(element);
  if(placed.has(element)&&placed.get(element)!==fixed){placed.delete(element);resetPosition(element);delete node.dataset.biliDmFolded;}
  if(fixed&&!translateFixed){
   placed.delete(element);resetPosition(element);
   if(node.hasAttribute('data-bili-dm-original'))restoreNode(node);
   shown.delete(node);
   return;
  }
  if([...node.children].some(child=>!child.classList.contains(textClass)))return;
  const rendered=node.dataset.biliDmRendered,existing=rendered===node.textContent;
  if(rendered&&!existing){restoreNode(node);shown.delete(node);placed.delete(element);resetPosition(element);}
  const original=existing?node.dataset.biliDmOriginal:node.textContent,text=original.trim();
  if(!text)return;
  if(element.classList.contains('bili-danmaku-x-show')){
   if(shown.get(node)===original)return;
   shown.set(node,original);
  }else{shown.delete(node);placed.delete(element);resetPosition(element);delete node.dataset.biliDmFolded;}
  const lines=officialLines(text,original);
  if(lines.length<2){
   if(existing)restoreNode(node);
   return;
  }
  if(!existing){
   const sourceLines=text.split(/\r?\n/);
   const verticalText=sourceLines.length>2&&sourceLines.every(line=>Array.from(line.trim()).length===1);
   if(verticalText||getComputedStyle(node).writingMode!=='horizontal-tb')return;
  }
  const inline=lines.map(([,value])=>value).join('　|　');
  const stack=!shortInline||inline.length>42||inline.includes('\n'),separator=stack?'\n':'　|　';
  const layout=lines.map(([,value])=>value).join(separator);
  if(existing&&(rendered===layout||node.querySelector('.'+kanaClass)?.getAttribute('aria-pressed')==='true'))return;
  if(existing)restoreNode(node);
  node.dataset.biliDmOriginal=original;
  node.dataset.biliDmSize=node.style.fontSize;
  node.dataset.biliDmLine=node.style.lineHeight;
  node.dataset.biliDmWhite=node.style.whiteSpace;
  const nativeStyle=getComputedStyle(node),nativeSize=nativeStyle.fontSize;
  node.style.setProperty('--bili-dm-original-line',nativeStyle.lineHeight);
  node.style.setProperty('--bili-dm-original-wrap',nativeStyle.whiteSpace);
  const block=document.createElement('span');
  block.className=textClass;
  block.style.cssText=stack?stackStyle:'display:inline-block;white-space:inherit';
  if(stack&&fixed)block.style.justifyItems='center';
  for(const [lang,value] of lines){
   const row=document.createElement('span');
   row.lang=lang;
   row.textContent=value;
   row.style.color='var(--bili-color-danmaku-'+lang+',inherit)';
   if(stack)row.style.whiteSpace='pre';
   row.style.fontSize='calc(var(--fontSize, '+nativeSize+') * var(--bili-dm-font-'+lang+'))';
   if(lang==='ja'&&kanji.test(value)&&globalThis.BiliKana){
    row.className=kanaClass;
    row.tabIndex=0;
    row.setAttribute('role','button');
    row.setAttribute('aria-pressed','false');
    row.title='点击显示假名，再点恢复';
    row.style.pointerEvents='auto';
    row.style.cursor='pointer';
   }
   if(block.childNodes.length)block.append(separator);
   block.append(row);
  }
  node.replaceChildren(block);
  if(stack){
   node.style.lineHeight='1';
   node.style.whiteSpace='pre';
  }
  node.dataset.biliDmRendered=node.textContent;
 }
 const snapshotStyles=[
  'display','position','top','right','bottom','left','width','height','margin','padding',
  'box-sizing','gap','justify-items','align-items','vertical-align','flex-direction',
  'color','opacity','font-family','font-size','font-weight','font-style','line-height',
  'text-shadow','-webkit-text-stroke','letter-spacing','text-align','white-space',
  'background','border','border-radius','object-fit','pointer-events','cursor'
 ];
 function copyAppearance(from,to){
  const style=getComputedStyle(from);
  for(const name of snapshotStyles)to.style.setProperty(name,style.getPropertyValue(name));
  if(from.matches('[lang],.'+textClass)){to.style.removeProperty('width');to.style.removeProperty('height');}
  to.removeAttribute('id');
  for(let i=0;i<from.children.length;i++)copyAppearance(from.children[i],to.children[i]);
 }
 function sameHeldSource(held){
  const {source,originalRow,originalText}=held;
  return source.isConnected&&isFixed(source)&&source.classList.contains('bili-danmaku-x-show')&&
   source.contains(originalRow)&&source.textContent===originalText;
 }
 function revealHeldSource(held){
  if(heldComments.get(held.source)!==held)return;
  held.source.removeAttribute('data-bili-dm-held');
  heldComments.delete(held.source);
 }
 const activeHolds=new Set();
 function releaseHeldComment(held){
  clearTimeout(held.timer);held.host.remove();activeHolds.delete(held);
  revealHeldSource(held);
 }
 function clearHeldComments(){for(const held of activeHolds)releaseHeldComment(held);}
 function extendHold(held){
  clearTimeout(held.timer);
  if(!held.annotating)held.timer=setTimeout(()=>releaseHeldComment(held),fixedHoldDuration);
 }
 function holdFixedComment(trigger){
  const existing=heldTriggers.get(trigger);
  if(existing){extendHold(existing);return trigger;}
  const source=trigger.closest(selector);
  const layer=source?.closest(layerSelector);
  if(!layer||!isFixed(source)||!source.classList.contains('bili-danmaku-x-show'))return trigger;
  const bounds=layer.getBoundingClientRect(),rect=source.getBoundingClientRect();
  if(!bounds.width||!bounds.height||!rect.width||!rect.height)return trigger;
  const host=document.createElement('div');
  host.dataset.biliDmHold='';
  host.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:4;';
  const clone=source.cloneNode(true);
  copyAppearance(source,clone);
  const px=(value,factor)=>value*factor+'px';
  clone.style.setProperty('position','absolute');
  const centered=source.hasAttribute('data-bili-dm-center');
  clone.style.setProperty('left',centered?'50%':px(rect.left-bounds.left,layer.clientWidth/bounds.width));
  clone.style.setProperty('top',px(rect.top-bounds.top,layer.clientHeight/bounds.height));
  for(const name of ['right','bottom','height','margin','transform','translate','animation','transition'])clone.style.removeProperty(name);
  if(centered)clone.style.setProperty('translate','-50% 0');
  clone.style.setProperty('width','max-content');
  clone.style.setProperty('pointer-events','none');
  const heldRow=clone.querySelector('.'+kanaClass);
  if(!heldRow)return trigger;
  host.attachShadow({mode:'open'}).append(clone);
  layer.append(host);
  const held={source,originalRow:trigger,originalText:source.textContent,host};
  activeHolds.add(held);heldComments.set(source,held);heldTriggers.set(heldRow,held);
  source.dataset.biliDmHeld='';
  extendHold(held);
  return heldRow;
 }
 function mirrorHeldKana(trigger){
  const held=heldTriggers.get(trigger);
  if(!held||heldComments.get(held.source)!==held||!sameHeldSource(held))return;
  const row=held.originalRow,node=row.closest('[data-bili-dm-original]');
  if(!node)return;
  row.textContent=trigger.textContent;
  row.dataset.originalJapanese=trigger.dataset.originalJapanese;
  row.setAttribute('aria-pressed',trigger.getAttribute('aria-pressed'));
  row.title=trigger.title;
  node.dataset.biliDmRendered=node.textContent;
  held.originalText=held.source.textContent;
 }
 async function toggleKana(trigger){
  const node=trigger.closest('[data-bili-dm-original]');
  if(!enabled||!node||trigger.getAttribute('aria-busy')==='true')return;
  if(trigger.getAttribute('aria-pressed')==='true'){
   trigger.textContent=trigger.dataset.originalJapanese;
   trigger.setAttribute('aria-pressed','false');
   trigger.title='点击显示假名，再点恢复';
   node.dataset.biliDmRendered=node.textContent;
   mirrorHeldKana(trigger);
   return;
  }
  const original=trigger.textContent;
  const held=heldTriggers.get(trigger);
  if(held){held.annotating=true;extendHold(held);}
  trigger.dataset.originalJapanese=original;
  trigger.setAttribute('aria-busy','true');
  try{
   const annotated=await BiliKana.annotate(original);
   if(!enabled||!trigger.isConnected||!node.contains(trigger)||trigger.textContent!==original||node.dataset.biliDmRendered!==node.textContent)return;
   if(annotated===original)return;
   trigger.textContent=annotated;
   node.dataset.biliDmRendered=node.textContent;
   trigger.setAttribute('aria-pressed','true');
   trigger.title='点击恢复日语原文';
   mirrorHeldKana(trigger);
  }catch{
   trigger.title='假名加载失败，点击重试';
  }finally{
   trigger.removeAttribute('aria-busy');
   if(held&&activeHolds.has(held)){held.annotating=false;extendHold(held);}
  }
 }
 const kanaOverlaySelector='.bpx-player-top-title,.bpx-player-top-left-title';
 const kanaBackgroundSelector='.bpx-player-top-wrap,.bpx-player-top-left,.bpx-player-top-mask,.bpx-player-video-wrap,.bpx-player-video-perch,.bpx-player-video-area,video';
 function kanaAtPointer(event){
  const target=event.target;
  const transition=target.closest?.('.bilidp-switch-source-transition-canvas');
  if(!transition&&!target.closest?.(kanaOverlaySelector)&&!target.matches?.(kanaBackgroundSelector))return;
  const player=target.closest('.bpx-player-container')||target.closest('#bilibili-player');
  if(!player&&!transition)return;
  // Only route through the player's title or background. Buttons and menus keep their own clicks.
  for(const el of document.elementsFromPoint(event.clientX,event.clientY)){
   if(player&&!player.contains(el))continue;
   if(el.classList.contains(kanaClass))return el;
   if(el.hasAttribute('data-bili-dm-hold')){
    const row=el.shadowRoot.elementsFromPoint(event.clientX,event.clientY).find(node=>node.classList.contains(kanaClass));
    if(row)return row;
   }
  }
 }
 function handleKanaInput(event){
  if(!enabled)return;
  let trigger=event.composedPath().find(el=>el.classList?.contains(kanaClass));
  if(event.type==='keydown'){
   if(event.key!=='Enter'&&event.key!==' ')return;
  }else{
   if(event.button!==0||(event.type.startsWith('pointer')&&event.isPrimary===false))return;
   trigger||=kanaAtPointer(event);
  }
  if(!trigger)return;
  if(event.type==='pointerdown'){
   event.preventDefault();
   if(trigger.getAttribute('aria-pressed')!=='true')void BiliKana.annotate(trigger.textContent).catch(()=>{});
   try{trigger.setPointerCapture(event.pointerId);}catch{}
  }
  if(event.type==='click'||event.type==='keydown'){
   event.preventDefault();
   if(!event.repeat)toggleKana(holdFixedComment(trigger));
  }
  event.stopImmediatePropagation();
 }
 for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','keydown']){
  window.addEventListener(type,handleKanaInput,true);
 }
 document.addEventListener('seeking',event=>{
  if(event.target.matches?.('.bpx-player-container video,#bilibili-player video'))clearHeldComments();
 },true);
 window.addEventListener('pagehide',clearHeldComments);
 function setLane(element,offset){
  if(Number(element.dataset.biliDmLane||0)===offset)return;
  if(offset){
   element.dataset.biliDmLane=String(offset);
   element.style.setProperty('--bili-dm-lane-offset',offset+'px');
  }else{
   delete element.dataset.biliDmLane;
   element.style.removeProperty('--bili-dm-lane-offset');
  }
 }
 function resetPosition(element){
  setLane(element,0);
  delete element.dataset.biliDmCenter;
  element.style.removeProperty('--bili-dm-center-offset');
 }
 function centerFixed(element,rect,bounds,scale){
  const offset=(bounds.left+bounds.right-rect.left-rect.right)/2;
  const previous=Number(element.dataset.biliDmCenter||0);
  const distance=Math.abs(offset)<.5?previous:previous+offset/scale;
  element.dataset.biliDmCenter=String(distance);
  element.style.setProperty('--bili-dm-center-offset',distance+'px');
  return {...rect,left:rect.left+offset,right:rect.right+offset};
 }
 function measureMotion(element,scale){
  if(!element.matches(rollingSelector))return null;
  const animation=element.getAnimations().find(item=>/^(roll|roll-reverse|bidirection-reverse)$/.test(item.animationName));
  if(animation?.playState!=='running'||!animation.effect)return null;
  const duration=animation.effect.getComputedTiming().duration;
  const distance=parseFloat(getComputedStyle(element).getPropertyValue('--translateX'));
  if(!Number.isFinite(distance)||!Number.isFinite(duration)||duration<=0)return null;
  const direction=animation.animationName==='roll-reverse'?-1:1;
  return {speed:direction*distance*scale*animation.playbackRate/duration,remaining:(duration-Number(animation.currentTime))/(animation.playbackRate||1)};
 }
 function horizontalConflict(a,b,gap){
  const remaining=Math.min(a.motion?.remaining??Infinity,b.motion?.remaining??Infinity);
  const motion=Number.isFinite(remaining)?((a.motion?.speed||0)-(b.motion?.speed||0))*Math.max(0,remaining):0;
  return Math.min(a.left,a.left+motion)<b.right+gap&&Math.max(a.right,a.right+motion)>b.left-gap;
 }
 function arrangeLayer(layer){
  const elements=[...layer.querySelectorAll(selector+'.bili-danmaku-x-show')];
  const pending=[];
  for(const element of elements){
   if(placed.has(element)||element.hasAttribute('data-bili-dm-held'))continue;
   const text=element.hasAttribute('data-bili-dm-original')?element:element.querySelector('[data-bili-dm-original]');
   if(text)pending.push({element,text,fixed:isFixed(element)});
  }
  if(!pending.length)return;
  const bounds=layer.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const scaleY=bounds.height/(layer.offsetHeight||bounds.height),scaleX=bounds.width/(layer.offsetWidth||bounds.width);
  const occupied=new Map(),pendingElements=new Set(pending.map(entry=>entry.element));
  const motionOf=new Map();
  const box=element=>{
   const rect=element.getBoundingClientRect();
   let {left,right,top,bottom}=rect;
   // A native item can keep the original width even when its longer translated rows extend past it.
   for(const row of element.querySelectorAll('.'+textClass+' > [lang]')){
    const line=row.getBoundingClientRect();
    if(!line.width||!line.height)continue;
    left=Math.min(left,line.left);right=Math.max(right,line.right);
    top=Math.min(top,line.top);bottom=Math.max(bottom,line.bottom);
   }
   return {left,right,top,bottom,height:bottom-top,width:right-left,motion:motionOf.get(element),fixed:isFixed(element)};
  };
  for(const {text} of pending)text.dataset.biliDmFolded='';
  for(const element of elements){
   if(element.hasAttribute('data-bili-dm-held'))continue;
   motionOf.set(element,measureMotion(element,scaleX));
   const rect=box(element);
   if(pendingElements.has(element))rect.pending=true;
   occupied.set(element,rect);
  }
  for(const held of activeHolds)if(held.host.parentElement===layer){
   const rect=held.host.shadowRoot.firstElementChild.getBoundingClientRect();
   occupied.set(held.host,{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,width:rect.width,height:rect.height,fixed:true});
  }
  for(const {text} of pending)delete text.dataset.biliDmFolded;
  const full=pending.map(entry=>({...entry,rect:box(entry.element)}));
  // Reserve fixed slots first, then fill the remaining rows with rolling comments.
  full.sort((a,b)=>Number(b.fixed)-Number(a.fixed));
  const clearance=3;
  for(const {element,text,rect:originalBox,fixed} of full){
   let rect=originalBox;
   if(fixed&&rect.width&&rect.height)rect=centerFixed(element,rect,bounds,scaleX);
   if(!rect.width||!rect.height){occupied.set(element,rect);continue;}
   occupied.delete(element);
   const neighbours=[...occupied.values()].filter(other=>
    fixed&&other.fixed?!other.pending:horizontalConflict(rect,other,10));
   const bottomFixed=fixed&&rect.top>(bounds.top+bounds.bottom)/2;
   function findTop(box){
    const limit=bounds.bottom-box.height;
    const fits=top=>top>=bounds.top-.5&&top<=limit+.5&&neighbours.every(other=>
     top+box.height+clearance<=other.top||top>=other.bottom+clearance);
    if(fits(box.top))return box.top;
    const candidates=[Math.max(bounds.top,Math.min(limit,box.top)),bounds.top,limit];
    for(const other of neighbours)candidates.push(other.bottom+clearance,other.top-box.height-clearance);
    const permitted=top=>!fixed||(bottomFixed?top<=box.top+.5:top>=box.top-.5);
    return candidates.filter(top=>permitted(top)&&fits(top)).sort((a,b)=>Math.abs(a-box.top)-Math.abs(b-box.top))[0];
   }
   let top=findTop(rect);
   if(top===undefined){
    // Commit to native text before the first paint if the whole translation cannot fit.
    restoreNode(text);
    rect=box(element);
    if(fixed)rect=centerFixed(element,rect,bounds,scaleX);
    if(fixed)top=findTop(rect);
   }
   placed.set(element,fixed);
   if(top!==undefined)setLane(element,(top-rect.top)/scaleY);
   occupied.set(element,{...rect,pending:false,top:top??rect.top,bottom:(top??rect.top)+rect.height});
  }

 }
 // Skip style reads while the hidden comment layer is being resized.
 let muting=false,rescan=0;
 globalThis.BiliMobilePauseDmMeasure=on=>{
  if(muting===on)return;
  muting=on;
  cancelAnimationFrame(rescan);
  if(!on)rescan=requestAnimationFrame(()=>{
   if(!muting&&enabled&&!document.hidden)
    for(const layer of boundLayers)if(layer.isConnected)scan(layer);
  });
 };
 const queuedLayers=new Set();
 let placementFrame=0;
 function queuePlacement(element){
  const layer=element.closest?.(layerSelector);
  if(!layer||document.hidden)return;
  queuedLayers.add(layer);
  if(!placementFrame)placementFrame=requestAnimationFrame(()=>{
   placementFrame=0;
   const layers=[...queuedLayers];queuedLayers.clear();
   if(!muting&&enabled&&!document.hidden)for(const layer of layers)if(layer.isConnected)arrangeLayer(layer);
  });
 }
 function scan(root){
  if(muting)return;
  if(root.matches?.(selector)){add(root);queuePlacement(root);}
  root.querySelectorAll?.(selector).forEach(element=>{add(element);queuePlacement(element);});
 }
 document.addEventListener('bili-danmaku-official-reset',()=>{if(enabled)reset();});
 let translatedScan=0;
 document.addEventListener('bili-danmaku-official-result',event=>{
  if(!enabled)return;
  syncRoute();
  let data;
  try{data=JSON.parse(event.detail);}catch{return;}
  if(data.route!==route||!data.ok)return;
  for(const incoming of data.rows||[])indexRow(incoming,data.native);
  status(description);
  if(!translatedScan&&!document.hidden)translatedScan=requestAnimationFrame(()=>{
   translatedScan=0;
   if(enabled&&!document.hidden)
    for(const layer of boundLayers)if(layer.isConnected)scan(layer);
  });
 });
 const layerObserver=new MutationObserver(records=>{
  if(muting)return;
  if(!enabled||document.hidden)return;
  syncRoute();
  for(const record of records){
   const target=record.target.nodeType===3?record.target.parentElement:record.target;
   const element=target?.closest?.(selector);
   if(element){add(element);queuePlacement(element);}
   for(const node of record.addedNodes)scan(node);
  }
 });
 let boundLayers=[];
 function bindLayers(){
  const layers=enabled?[...document.querySelectorAll(layerSelector)]:[];
  if(layers.length===boundLayers.length&&layers.every((layer,index)=>layer===boundLayers[index]))return;
  layerObserver.disconnect();boundLayers=layers;
  for(const layer of layers){
   layerObserver.observe(layer,{childList:true,characterData:true,attributes:true,attributeFilter:['class'],subtree:true});
   if(!document.hidden)scan(layer);
  }
 }
 new MutationObserver(records=>{
  if(enabled&&globalThis.BiliVideoHydration?.mountChanged(records,layerSelector))bindLayers();
 }).observe(document.documentElement,{childList:true,subtree:true});

 document.addEventListener('bili-dual-ready',setup);
 window.navigation?.addEventListener('currententrychange',syncRoute);
 window.addEventListener('popstate',syncRoute);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;
  syncRoute();
  if(enabled)scan(document);
 });
 applyFontPercent();
 applyLineGap();
 setup();
 bindLayers();
 toggleBridge();
})();

}catch(error){console.error("Bili mobile group 14",error)}}
;
if(["www.bilibili.com"].includes(location.hostname)){try{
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
 html[data-bili-fast-full] :is(#bili-mobile-web-nav,#bili-mobile-shortcuts){visibility:hidden!important;pointer-events:none!important}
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
html.bili-mobile-web .player-wrap:fullscreen{contain:strict!important;isolation:isolate!important}
html.bili-mobile-web .player-wrap:fullscreen .bpx-player-container[data-bili-fast-full]{position:absolute!important;contain:strict!important}
html.bili-mobile-web .player-wrap:fullscreen video{will-change:transform;backface-visibility:hidden}
/* Direct mode fits the real viewport, even during the portrait phase. */
html.bili-mobile-web .player-wrap:fullscreen[data-bili-native-direct] .bpx-player-container[data-bili-fast-full]{inset:0!important;width:100%!important;height:100%!important;transform:none!important}
html.bili-mobile-web .player-wrap[data-bili-handoff] .bpx-player-row-dm-wrap{content-visibility:hidden!important}
@media(orientation:landscape){html.bili-mobile-web .player-wrap:fullscreen .bpx-player-container[data-bili-fast-full]{transform:none!important;inset:0!important;width:100%!important;height:100%!important}}
html.bili-mobile-web .player-wrap:fullscreen[data-bili-turning] .bpx-player-row-dm-wrap{content-visibility:hidden!important}
html[data-bili-fast-full] .video-container-v1:has(.player-wrap:fullscreen[data-bili-full-at-top]) :is(.left-container > :not(.bili-mobile-video-header,.player-wrap),.bili-mobile-video-header > :not(.player-wrap)){display:none!important}
html[data-bili-fast-full] .video-container-v1:has(.player-wrap:fullscreen[data-bili-full-at-top])>.right-container{display:none!important}
/* Defer non-picture controls only while the native surface is changing.
   Do not hide the video, replace its stream, or create a second player. */
html[data-bili-player-busy] .player-wrap:is([data-bili-turning],[data-bili-handoff]):not([data-bili-returning]) .bpx-player-video-area>:not(.bpx-player-video-perch,.bpx-player-video-wrap,video,bwp-video,:has(video,bwp-video)),
html[data-bili-player-busy] .player-wrap:is([data-bili-turning],[data-bili-handoff]):not([data-bili-returning]) .bpx-player-primary-area>:not(.bpx-player-video-area,:has(video,bwp-video)),
html[data-bili-player-busy] .player-wrap:is([data-bili-turning],[data-bili-handoff]):not([data-bili-returning]) .bpx-player-container>:not(.bpx-player-primary-area,:has(video,bwp-video)){
 content-visibility:hidden!important;pointer-events:none!important
}
html.bili-mobile-web[data-bili-landing] .video-container-v1 .player-wrap .bpx-player-container .bpx-player-video-area video{
 object-fit:contain!important;object-position:center!important
}
html.bili-mobile-web[data-bili-landing]{overflow-x:clip!important;background:#000!important}
html.bili-mobile-web[data-bili-landing] #bili-mobile-web-nav{visibility:hidden!important}
/* Do not let a late player resize include the controls in the picture. */
html.bili-mobile-web[data-bili-landing] .video-container-v1 .player-wrap .bpx-player-container .bpx-player-video-area,
html.bili-mobile-web[data-bili-landing] .video-container-v1 .player-wrap .bpx-player-container .bpx-player-video-area video{
 height:56.25vw!important;max-height:56.25vw!important;min-height:0!important;top:0!important;bottom:auto!important
}
/* Only the coordinate space changes on resize. Keep the same motion clock. */
html.bili-mobile-web[data-bili-landing] .video-container-v1{
 transform-origin:0 0!important;will-change:transform;transition:none!important;
 pointer-events:none!important
}
/* Hold the actual video box across the intermediate landscape window. */
html.bili-mobile-web .player-wrap[data-bili-returning] .bpx-player-container[data-bili-fast-full]{
 position:fixed!important;inset:0!important;width:100dvw!important;height:100dvh!important;
 transform:none!important;contain:strict!important;pointer-events:none!important
}
html.bili-mobile-web .player-wrap[data-bili-returning] .bpx-player-container[data-bili-fast-full] :is(video,bwp-video){
 inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;
 object-fit:contain!important;object-position:50% 50%!important;transform-origin:50% 50%!important
}
html.bili-mobile-web .player-wrap[data-bili-returning] .bpx-player-row-dm-wrap{content-visibility:hidden!important}
@media(orientation:portrait){
 html.bili-mobile-web .player-wrap[data-bili-returning] .bpx-player-container[data-bili-fast-full]{
  height:min(100dvh,56.25dvw)!important
 }
}
 [data-bili-control-surface]{position:relative}
 .bili-touch-controls{position:absolute;inset:0;z-index:2147483646;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;pointer-events:none;color:#fff;font:13px system-ui;background:linear-gradient(#091419dc,transparent 28%,transparent 54%,#091419eb)}
 .bili-touch-controls[data-fullscreen] [data-action=back]{display:none}
 .bili-touch-controls [data-action=exit-fullscreen]{flex:none;margin-inline-start:auto;white-space:nowrap;touch-action:manipulation}
 .bili-touch-controls[data-fullscreen] .bili-touch-control-actions{flex-wrap:nowrap}
 .bili-touch-controls[data-fullscreen] .bili-touch-control-bottom{padding-right:max(10px,env(safe-area-inset-right));padding-bottom:max(6px,env(safe-area-inset-bottom));container-type:inline-size}
 @container (max-width:365px){
  .bili-touch-control-actions [data-action=exit-fullscreen] span{display:none}
  .bili-touch-control-actions [data-action=exit-fullscreen]{min-width:38px;justify-content:center}
  .bili-touch-controls .bili-touch-control-actions :is(button,select){padding-inline:4px}
  .bili-touch-control-actions output{font-size:11px;white-space:nowrap;letter-spacing:-.3px}
 }
 @container (max-width:268px){
  .bili-touch-controls .bili-touch-control-actions [data-action=play]{font-size:0;gap:0;min-width:32px;justify-content:center}
  .bili-touch-controls .bili-touch-control-actions select{width:54px}
 }
 .bili-touch-controls [hidden]{display:none!important}
 .bili-touch-controls[hidden],html:is([data-mobile-app-active],[data-bili-mobile-me]) .bili-touch-controls{display:none!important}
 .bili-touch-control-top{display:flex;align-items:center;gap:8px;padding:8px 10px;pointer-events:auto}
 .bili-touch-control-heading{flex:1;min-width:0}
 .bili-touch-control-heading strong{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .bili-touch-control-viewers{color:#fff;opacity:.85;font-size:11px}
 .bili-touch-control-top button{min-height:var(--bili-mobile-button-playerSize,38px);padding:0 9px;border:0;border-radius:8px;background:#24363be8;color:#fff;font:inherit}
 .bili-touch-controls[data-fullscreen]{font-size:clamp(13px,2.3vw,18px)}
 @media(max-height:180px){
  .bili-touch-controls[data-fullscreen] :is(.bili-touch-control-top,.bili-touch-control-bottom){padding-block:4px}
 }
 .bili-touch-control-bottom{display:grid;gap:2px;padding:8px 10px;pointer-events:auto;touch-action:manipulation}
 .bili-touch-control-bottom input{box-sizing:border-box;margin:0;width:100%;height:23px;accent-color:#80dccd;touch-action:none}
 .bili-touch-control-actions{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
 .bili-touch-control-actions output{margin-inline-end:auto;font-variant-numeric:tabular-nums}
 .bili-touch-control-actions :is(button,select){min-height:var(--bili-mobile-button-playerSize,38px);padding:0 7px;border:0;border-radius:7px;background:#24363be8;color:#fff;font:inherit}
 .bili-touch-controls button[data-icon]{display:inline-flex;align-items:center;gap:3px}
 .bili-touch-controls button[data-icon]::before{content:attr(data-icon);font-size:var(--bili-mobile-button-playerIcon,17px);line-height:1}
html.bili-mobile-web .rcmd-tab[data-bili-swipe-top] .video-page-card-small{
 content-visibility:auto;
 contain-intrinsic-block-size:auto 80px
}
/* #commentapp has an ID + display:block!important in start.css. Offscreen
   content-visibility alone still forces layout when the site reads sizes.
   Do not detach nodes, cancel data loads, or suppress an active swipe. */
html.bili-mobile-web .video-container-v1[data-bili-turn-quiet][data-mobile-panel=details]:not([data-bili-comments-preload]) .left-container > #commentapp{
 display:none!important
}
/* A portrait system fullscreen can reset page scale to 1 but keep the
   Android desktop-site zoom. Fit only the overlay, never scale the media. */
@media (orientation:portrait) and (max-width:320px){
 .player-wrap:fullscreen .bili-touch-controls[data-fullscreen]{
  zoom:clamp(.22,calc(100dvw / 360px),1);
 }
 .player-wrap:fullscreen .bili-touch-control-actions{min-width:0}
 .player-wrap:fullscreen .bili-touch-control-actions output{white-space:nowrap}
}
/* Very short landscape layouts can have 130 CSS pixels for the whole height.
   Scale just the overlay. Its absolutely positioned containing block is unchanged. */
@media (orientation:landscape) and (max-height:340px){
 .bpx-player-container[data-bili-fast-full] .bili-touch-controls[data-fullscreen]{
  zoom:clamp(.32,calc(100dvh / 348px),1);
  --bili-mobile-button-playerSize:42px;
  font-size:15px;
 }
 .bili-touch-controls[data-fullscreen] .bili-touch-control-actions output {white-space:nowrap}
}
@media (orientation:landscape) and (max-height:340px) {
 .player-wrap:fullscreen .bpx-player-container[data-bili-fast-full] .bili-dm-translated-text{
   zoom:clamp(.4,calc(100dvh / 295px),1);
 }
}
html.bili-mobile-web .player-wrap:fullscreen[data-bili-native-direct] video {will-change:auto!important;backface-visibility:visible!important}
html.bili-mobile-web .player-wrap:fullscreen[data-bili-native-direct]:not([data-bili-returning]) .bpx-player-container {position:absolute!important;inset:0!important;width:100%!important;height:100%!important;transform:none!important;contain:strict!important}
html.bili-mobile-web .player-wrap:fullscreen[data-bili-native-direct]:not([data-bili-returning]) :is(.bpx-player-video-area,.bpx-player-video-wrap){width:100%!important;height:100%!important;inset:0!important;max-height:none!important}
 .bpx-player-container[data-bili-touch-controls] .bpx-player-control-wrap:not(:has(.bpx-player-ctrl-quality:hover)){opacity:0!important;pointer-events:none!important}
 `;
 document.documentElement.append(style);
 const sessions=new WeakMap();
 const portrait=matchMedia('(orientation: portrait)');
 let fast=null,activeSession=null,nativeRequest=null;
 const fullscreenLifecycle=new ResizeObserver(()=>{if(fast&&!fast.video.isConnected)closeFast();});
 function updateFastAspect(event){
  if(!fast||fast.closing||event&&event.target!==fast.video)return;
  const {video}=fast;
  document.documentElement.toggleAttribute('data-bili-fast-landscape',!fast.direct&&video.videoWidth>video.videoHeight);
 }
 const html=document.documentElement;
 // Do not gate playback or the visible article on this cleanup. A tap or a
 // swipe to comments lifts the CSS rule immediately, even before resize ends.
 let quietRoot,quietTimer;
 function clearQuiet(){
  clearTimeout(quietTimer);
  quietRoot?.removeAttribute('data-bili-turn-quiet');
  quietRoot=null;
 }
 function quietInactiveComments(wrap){
  clearQuiet();
  const section=wrap.closest('.video-container-v1[data-mobile-panel=details]');
  if(section?.querySelector('#commentapp bili-comments')){
   quietRoot=section;
   section.setAttribute('data-bili-turn-quiet','');
  }
 }
 function releaseView(s){
  if(fast!==s)return;
  if(quietRoot)quietTimer=setTimeout(clearQuiet,1100);
  fast=null;
  if(nativeRequest===s)nativeRequest=null;
  cancelAnimationFrame(s.frame);clearTimeout(s.later);clearTimeout(s.limit);
  clearTimeout(s.dmTimer);clearTimeout(s.cancelTimer);
  s.watcher?.destroy();
  if(s.settle){portrait.removeEventListener('change',s.settle);window.removeEventListener('resize',s.settle)}
  clearTimeout(s.grantTimer);
  fullscreenLifecycle.disconnect();
  for(const name of ['data-bili-full-at-top','data-bili-native-direct','data-bili-handoff','data-bili-returning'])
   s.wrap.removeAttribute(name);
  s.player.removeAttribute('data-bili-fast-full');
  html.removeAttribute('data-bili-fast-full');
  html.removeAttribute('data-bili-fast-landscape');
  html.removeAttribute('data-bili-player-busy');
  for(const event of ['loadedmetadata','resize'])s.video.removeEventListener(event,updateFastAspect);
  sessions.get(s.video)?.hide();
  globalThis.BiliMobilePauseDmMeasure?.(false);
  document.dispatchEvent(new Event('bili-inline-restored'));
 }
 let landing;
 document.addEventListener('pointerdown',()=>{if(landing)stopLanding()},{capture:true,passive:true});
 function stopLanding(){
  const motion=landing;landing=null;
  if(!motion)return;
  motion.cancel();
  html.removeAttribute('data-bili-landing');
 }
 // Work on the real section (including the tabs and the details), not a
 // second surface or a screenshot. Compensate for the scroll offset of a
 // sticky header. Each keyframe fits all four corners of the picture.
 function quickFrames(aspect,scroll=0,top=0){
  const frames=[],ratio=9/16;
  for(let i=0;i<=36;i++){
   const t=i/36,deg=(1-t)*90,r=deg*Math.PI/180;
   const a=Math.sin(r),b=Math.cos(r);
   const scale=Math.min(1/(b+ratio*a),aspect/(a+ratio*b));
   const half=(a+ratio*b)*scale/2;
   const y=Math.max(half,Math.min(aspect-half,(aspect*(1-t)+ratio*t)/2));
   const fold=Math.max(0,(t-.75)*4);
   const offset=top*fold*fold*(3-2*fold);
   frames.push({transform:'translateY('+(scroll+offset)+'px) translate3d(50vw,'+100*y+'vw,0) rotate('+deg+'deg) scale('+scale+') translate3d(-50vw,-28.125vw,0) translateY('+(-scroll-top)+'px)'});
  }
  return frames;
 }
 // Only the CSS preview owns this transform. Once requestFullscreen has a
 // surface, Android owns the rotation; never turn the article sideways again.
 function closeQuick(s){
  if(fast!==s)return;
  const section=!s.committed&&!s.root&&s.enteredPortrait&&portrait.matches&&
   html.hasAttribute('data-bili-fast-landscape')&&!document.hidden&&
   !matchMedia('(prefers-reduced-motion: reduce)').matches&&s.video.isConnected&&
   s.wrap.closest('.video-container-v1');
  const scroll=section?Math.max(0,scrollY):0;
  releaseView(s);
  if(!section?.animate||!section.isConnected||fast||!innerWidth)return;
  const frames=quickFrames(innerHeight/innerWidth,scroll,scroll?s.foldTop||0:0);
  html.setAttribute('data-bili-landing','');
  try{
   const motion=landing=section.animate(frames,{duration:140,easing:'cubic-bezier(.28,.18,.29,1)'});
   motion.onfinish=motion.oncancel=()=>{if(motion===landing)stopLanding()};
  }catch{html.removeAttribute('data-bili-landing')}
 }
 function restoreWhenReady(s){
  if(fast!==s||s.restoring)return;
  s.restoring=true;
  // On this Android browser the normal page width comes back before
  // the last portrait height. Restore at that width; never wait for a second turn.
  s.wrap.removeAttribute('data-bili-full-at-top');
  const byWidth=s.committed && s.enteredPortrait && s.inlineWidth &&
    !document.fullscreenElement && s.video.videoWidth>s.video.videoHeight;
  const settle=s.settle=()=>{
   if(fast!==s)return;
   if(s.enteredPortrait&&!portrait.matches&&
     !(byWidth&&Math.abs(innerWidth-s.inlineWidth)<=1))return;
   cancelAnimationFrame(s.frame);
   releaseView(s);
  };
  if(byWidth)window.addEventListener('resize',settle);
  portrait.addEventListener('change',settle);
  s.limit=setTimeout(()=>releaseView(s),1100);
  settle();
 }
 function leaveNative(s){
  if(fast!==s||s.exiting||s.restoring)return;
  if(document.fullscreenElement!==s.root){restoreWhenReady(s);return;}
  s.exiting=true;
  document.exitFullscreen().then(()=>restoreWhenReady(s),()=>{
   if(fast!==s)return;
   if(document.fullscreenElement!==s.root){restoreWhenReady(s);return;}
   s.exiting=s.closing=false;
   s.wrap.removeAttribute('data-bili-returning');
   globalThis.BiliMobilePauseDmMeasure?.(false);
  });
 }
 function startReturn(s){
  s.closing=true;
  clearTimeout(s.dmTimer);clearTimeout(s.later);cancelAnimationFrame(s.frame);
  s.wrap.setAttribute('data-bili-returning','');
  sessions.get(s.video)?.hide();
  globalThis.BiliMobilePauseDmMeasure?.(true);
 }
 function closeFast(exitNative=true){
  const s=fast;if(!s)return false;
  if(!s.video.isConnected||!s.wrap.isConnected){releaseView(s);return true;}
  if(!exitNative){
   if(!s.closing)startReturn(s);
   restoreWhenReady(s);return true;
  }
  if(s.closing)return true;
  if(!s.root){closeQuick(s);return true;}
  startReturn(s);
  if(nativeRequest===s&&!s.committed){
   // Back raced the grant. Do not exit an uncommitted Android surface.
   s.cancelTimer=setTimeout(()=>leaveNative(s),1800);
  }else{
   // Do not put a frame callback, animation or timer before native exit.
   leaveNative(s);
  }
  return true;
 }
 function committed(s){
  if(fast!==s||s.committed||document.fullscreenElement!==s.root)return;
  clearTimeout(s.grantTimer);
  s.committed=true;
  if(s.closing){
   clearTimeout(s.cancelTimer);
   s.frame=requestAnimationFrame(()=>{
    if(fast===s)s.frame=requestAnimationFrame(()=>leaveNative(s));
   });
   s.cancelTimer=setTimeout(()=>leaveNative(s),350);
   return;
  }
  showFullscreen(s);
  globalThis.BiliMobileSyncOrientation?.();
  s.wrap.removeAttribute('data-bili-handoff');
 }
 function showFullscreen(state){
  if(fast!==state||state.closing||state.shown)return;
  state.shown=true;
  updateFastAspect();
  state.player.setAttribute('data-bili-fast-full','');
  document.documentElement.setAttribute('data-bili-fast-full','');
 }
 function enterNativeLandscape(state,wrap){
  if(fast!==state)return;
  if(!wrap.isConnected||!state.video.isConnected){closeFast(false);return;}
  if(document.fullscreenElement||!navigator.userActivation?.isActive){
   wrap.removeAttribute('data-bili-handoff');
   globalThis.BiliMobilePauseDmMeasure?.(false);
   if(state.direct||document.fullscreenElement)releaseView(state);
   else showFullscreen(state);
   return;
  }
  state.inlineWidth=state.enteredPortrait?innerWidth:0;
  const atTop=scrollY===0;
  state.root=wrap;
  quietInactiveComments(wrap);
  html.setAttribute('data-bili-player-busy','');
  wrap.setAttribute('data-bili-handoff','');
  globalThis.BiliMobilePauseDmMeasure?.(true);
  state.dmTimer=setTimeout(()=>{if(fast===state&&!state.closing){
   wrap.removeAttribute('data-bili-handoff');
   globalThis.BiliMobilePauseDmMeasure?.(false);
  }},2200);
  wrap.toggleAttribute('data-bili-native-direct',state.direct);
  wrap.toggleAttribute('data-bili-full-at-top',atTop);
  nativeRequest=state;
  const fail=()=>{
   if(nativeRequest===state)nativeRequest=null;
   if(fast!==state)return;
   clearTimeout(state.grantTimer);
   if(state.direct||state.closing||!state.video.isConnected){releaseView(state);return;}
   releaseView(state);
  };
  try{
   // A cancelled platform transition may leave the grant promise unsettled.
   state.grantTimer=setTimeout(()=>{
    if(fast!==state||state.committed)return;
    if(document.fullscreenElement===wrap)committed(state);
    else releaseView(state);
   },3200);
   wrap.requestFullscreen({navigationUI:'hide'}).then(()=>{
    if(nativeRequest===state)nativeRequest=null;
    if(fast===state){
     if(document.fullscreenElement===wrap)committed(state);
     else if(!state.committed)fail();
    }else if(!fast&&document.fullscreenElement===wrap){
     requestAnimationFrame(()=>{if(!fast&&document.fullscreenElement===wrap)document.exitFullscreen().catch(()=>{});});
    }
   },fail);
  }catch{fail();}
 }
 globalThis.BiliMobileFastFullscreen={
  isSideways(video){return fast?.video===video&&portrait.matches&&document.documentElement.hasAttribute('data-bili-fast-landscape');},
  close:closeFast,
  toggle(player,video){
   if(closeFast())return true;
   if(nativeRequest)return true;
   const wrap=player?.closest('.player-wrap');
   if(!wrap||!video||document.fullscreenElement)return false;
   const mode=globalThis.BiliMobileFullscreenMode?.()||'quick';
   const direct=mode==='system';
   const nativeAvailable=wrap.requestFullscreen&&document.fullscreenEnabled&&navigator.userActivation?.isActive;
   // Let the site's own button handle an unavailable native API; never fake a system turn.
   if(direct&&!nativeAvailable)return false;
   const state={player,video,wrap,direct,enteredPortrait:portrait.matches,root:null,watcher:null,frame:0,shown:false};
   stopLanding();
   if(scrollY>0&&wrap.hasAttribute('data-bili-mobile-paused-preview'))
    state.foldTop=Math.max(-innerWidth*9/16,Math.min(0,wrap.getBoundingClientRect().top));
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
   if(direct)enterNativeLandscape(state,wrap);
   else if(mode==='quick'||!nativeAvailable||video.videoWidth<=video.videoHeight)showFullscreen(state);
   else{
    // A paint opportunity for the sideways preview; Back cancels either callback.
    wrap.setAttribute('data-bili-handoff','');
    globalThis.BiliMobilePauseDmMeasure?.(true);
    showFullscreen(state);
    state.frame=requestAnimationFrame(()=>{
     if(fast!==state)return;
     state.frame=requestAnimationFrame(()=>{
      state.frame=0;
      // Yield to Back already queued during the preview instead of opening a second surface.
      state.later=setTimeout(()=>{if(fast===state&&!state.closing)enterNativeLandscape(state,wrap);},0);
     });
    });
   }
   return true;
  }
 };
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeFast()){e.preventDefault();e.stopImmediatePropagation();}},true);
 function hideControls(){
  stopLanding();closeFast();activeSession?.hide();activeSession=null;
 }
 window.addEventListener('popstate',hideControls);
 window.addEventListener('hashchange',hideControls);
 window.addEventListener('pagehide',()=>{stopLanding();if(fast)releaseView(fast);clearQuiet();activeSession?.hide();activeSession=null;});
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
  overlay.innerHTML=`<div class="bili-touch-control-bottom"><input type="range" min="0" max="0" step="0.1" aria-label="播放进度"><div class="bili-touch-control-actions"><button type="button" data-action="play">播放</button><output></output><select aria-label="播放倍速"><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button type="button" data-action="exit-fullscreen" data-icon="⛶" aria-label="退出全屏" hidden><span>退出全屏</span></button></div></div>`;
  const header=document.createElement('div');
  header.className='bili-touch-control-top';
  header.innerHTML='<button type="button" data-action="back" data-icon="‹" aria-label="返回"></button><div class="bili-touch-control-heading"><strong></strong><small class="bili-touch-control-viewers" hidden></small></div><button type="button" data-action="settings" data-icon="⚙">设置</button>';
  overlay.prepend(header);
  surface.append(overlay);
  let timer,editing=false;
  const range=overlay.querySelector('input'),clock=overlay.querySelector('output'),rate=overlay.querySelector('select');
  const play=overlay.querySelector('[data-action=play]');
  const exitFullscreen=overlay.querySelector('[data-action=exit-fullscreen]');
  const title=header.querySelector('strong');
  const viewers=header.querySelector('.bili-touch-control-viewers');
  const viewersObserver=new MutationObserver(syncViewers);
  function syncViewers(){
   const count=player.querySelector('.bpx-player-video-info-online')?.textContent.trim()||'';
   viewers.hidden=!/\d/.test(count);
   if(viewers.textContent!==count)viewers.textContent=count;
  }
  const nativeFullscreenRoot=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const siteFullscreen=()=>['web','full'].includes(player.dataset.screen);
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
   const fullscreen=fast?.video===video||!!nativeFullscreenRoot()?.contains(video)||siteFullscreen();
   overlay.toggleAttribute('data-fullscreen',fullscreen);
   exitFullscreen.hidden=!fullscreen;
   title.textContent=document.querySelector('h1.video-title,h1')?.textContent.trim()||document.title;
   if([...rate.options].some(option=>Number(option.value)===video.playbackRate))rate.value=video.playbackRate;
  }
  function show(visible){
   overlay.hidden=!visible;
   player.toggleAttribute('data-bili-touch-controls',visible);
   viewersObserver.disconnect();
   if(visible){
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
    case 'settings':
     show(false);
     document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'player'})}));
     break;
    case 'exit-fullscreen':{
     if(fast?.video===video&&closeFast())return;
     if(document.fullscreenElement?.contains(video))document.exitFullscreen().catch(()=>{});
     else if(document.webkitFullscreenElement?.contains(video))document.webkitExitFullscreen?.();
     else if(siteFullscreen())player.querySelector(player.dataset.screen==='web'?'.bpx-player-ctrl-web':'.bpx-player-ctrl-full')?.click();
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
  if(fast?.root&&fast.root===root)committed(fast);
  else if(fast&&(fast.root||root))closeFast(false);
  activeSession?.hide();activeSession=null;
 });
})();

;
(() => {
  if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
  let binding=null;
  const mobileRecommendations=matchMedia('(max-width:699px), (orientation:portrait)');
  let recommendations=null;
  const moreRecommendations=new IntersectionObserver(entries=>{
    const entry=entries.findLast(entry=>entry.target===recommendations?.footer);
    if(!entry)return;
    recommendations.nearEnd=entry.isIntersecting;
    revealRecommendations();
  },{rootMargin:'0px 0px 280px'});

  function revealRecommendations(){
    const state=recommendations;
    if(!state?.nearEnd||!state.footer.isConnected||document.hidden||
       state.container.dataset.mobilePanel!=='details'||state.container.hasAttribute('data-bili-comments-preload'))return;
    const label=state.footer.textContent.trim();
    if(!/^(?:展开|展開|expand|show more|see more|もっと見る)$/i.test(label))return;
    const route=location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1');
    if(state.route===route)return;
    state.route=route;
    state.footer.click();
  }

  function bindRecommendations(container){
    const footer=mobileRecommendations.matches?container?.querySelector('.rcmd-tab .recommend-list-v1 > .rec-footer'):null;
    if(footer===recommendations?.footer){revealRecommendations();return;}
    if(recommendations){
      moreRecommendations.unobserve(recommendations.footer);
      recommendations.footer.parentElement?.removeAttribute('data-bili-auto-recommendations');
      recommendations=null;
    }
    if(!footer)return;
    footer.parentElement.setAttribute('data-bili-auto-recommendations','');
    recommendations={container,footer,nearEnd:false,route:''};
    moreRecommendations.observe(footer);
  }

  function install(){
    if(globalThis.BiliVideoHydration?.pending())return;
    const container=document.querySelector('.video-container-v1');
    bindRecommendations(container);
    const left=container?.querySelector(':scope > .left-container');
    const player=left?.querySelector(':scope > .player-wrap')??left?.querySelector(':scope > .bili-mobile-video-header > .player-wrap');
    if(binding&&(binding.container!==container||binding.player!==player)){
      binding.dispose();
      binding=null;
    }
    if(!player)return;
    if(binding){binding.sync();return;}
    if(!globalThis.BiliMobileTabMotion)return;
    const scope=new AbortController();
    const listener={capture:true,signal:scope.signal};
    const {indicator,acceptsSwipe,settleOptions,motion}=globalThis.BiliMobileTabMotion;
    const ui=globalThis.BiliTakeVideoTabs();
    const {panelNames,tabs,tabList,bar,tabButtons}=ui;
    const requested=ui.activate(select);
    const header=document.documentElement.classList.contains('bili-mobile-web')?document.createElement('div'):null;
    if(header){
      header.className='bili-mobile-video-header';
      player.before(header);
      if(header.moveBefore)header.moveBefore(player,null);
      else header.append(player);
      header.append(tabs);
    }else player.after(tabs);
    const tabIndicator=indicator(tabList,bar);
    function syncTabs(name,measured=false){
      const index=panelNames.indexOf(name);
      for(const [i,button] of tabButtons.entries()){
        const selected=String(i===index);
        if(button.getAttribute('aria-selected')!==selected)button.setAttribute('aria-selected',selected);
      }
      if(!measured)tabIndicator.measure();
      tabIndicator.move(index);
    }
    const headerObserver=new ResizeObserver(records=>{
      for(const entry of records){
        if(entry.target===player){
          if(!left.hasAttribute('data-bili-inline-header'))tabs.style.setProperty('--bili-video-tab-top',entry.borderBoxSize[0].blockSize+'px');
        }else if(!scene)syncTabs(container.dataset.mobilePanel);
      }
    });
    headerObserver.observe(player,{box:'border-box'});
    headerObserver.observe(tabs);
    function syncCommentVisibility(){
      const landscape=matchMedia('(min-width:700px) and (orientation:landscape)').matches;
      const host=container.querySelector('#commentapp');
      if(!host)return;
      if(host.inert!==(container.dataset.mobilePanel==='details'&&!landscape))
        host.inert=container.dataset.mobilePanel==='details'&&!landscape;
    }
    const panelScroll=new Map();
    let scrollRoute=location.pathname+location.search;
    function syncScrollRoute(){
      const route=location.pathname+location.search;
      if(scrollRoute!==route){
        panelScroll.clear();
        container.style.removeProperty('--bili-panel-scroll-room');
        scrollRoute=route;
      }
    }
    function panelPosition(beforeScroll){
      const layout=globalThis.BiliMobileVideoLayout;
      const {start,restoreContent}=layout?.panelScrollState(beforeScroll)??{start:0,restoreContent:true};
      return {start,content:beforeScroll-start,restoreContent};
    }
    function targetScroll(name,position){
      return position.start+(position.restoreContent?(panelScroll.get(name)??0):0);
    }
    function preserveScrollRoom(start,view){
      if(start<=0){
        container.style.removeProperty('--bili-panel-scroll-room');
        return;
      }
      // A short destination still needs enough scroll range to hold the header.
      const top=view?view.box.top+view.scroll:container.getBoundingClientRect().top+scrollY;
      const height=Math.max(0,(view?.clientHeight??document.scrollingElement.clientHeight)+start-top);
      container.style.setProperty('--bili-panel-scroll-room',Math.ceil(height)+'px');
    }
    function commitPanel(name,beforeScroll=Math.max(0,scrollY),position=panelPosition(beforeScroll),view=null){
      syncScrollRoute();
      const previous=container.dataset.mobilePanel;
      const switched=previous&&previous!==name;
      const layout=globalThis.BiliMobileVideoLayout;
      function showPanel(){
        const y=switched?targetScroll(name,position):beforeScroll;
        if(switched){
          panelScroll.set(previous,position.content);
          preserveScrollRoom(position.start,view);
        }
        if(previous!==name)container.dataset.mobilePanel=name;
        syncSide();
        sizeLanes();
        syncCommentVisibility();
        if(Math.abs((view?beforeScroll:scrollY)-y)>1)window.scrollTo({top:y,behavior:'instant'});
      }
      if(switched&&layout)layout.restorePanel(showPanel,view?.scroll,view?.scroll===0&&targetScroll(name,position)===0);
      else showPanel();
      syncTabs(name,!!view);
      if(name==='details')revealRecommendations();
      if(previous!==name)document.dispatchEvent(new Event('bili-web-translation-refresh'));
    }
    let scene=null,animations=[];
    let start=null, suppress=false, suppressTimer=0;
    const translation=offset=>'translate3d('+offset+'px,0,0)';
    // Move the existing flex items directly. Do not flip the live tab twice
    // or take every child out of flow just to measure its future position.
    function panelNodes(){
      const result=[];
      function collect(parent){
        for(const node of parent.children){
          if(node.matches('.bili-mobile-video-header,.player-wrap,#bili-mobile-shortcuts,#bili-mobile-video-tabs,#commentapp,script,style'))continue;
          if(node.matches('.left-container,.right-container,.right-container-inner'))collect(node);
          else result.push(node);
        }
      }
      collect(container);
      return result;
    }
    function setSceneStyle(node,key,value){
      const css=node.style;
      let props=scene.saved.get(node);
      if(!props)scene.saved.set(node,props=new Map());
      if(!props.has(key))props.set(key,[css.getPropertyValue(key),css.getPropertyPriority(key)]);
      css.setProperty(key,value,'important');
    }
    function interruptMotion(){
      if(!animations.length)return;
      const m=getComputedStyle(scene.nodes[0]).transform;
      const offset=m==='none'?scene.offset:new DOMMatrixReadOnly(m).m41;
      for(const animation of animations)animation.cancel();
      animations=[];
      renderScene(offset);
    }
    function notifySettled(){
      if(container.isConnected)document.dispatchEvent(new Event('bili-mobile-panel-settled'));
    }
    function stopMotion(notify=true){
      for(const animation of animations)animation.cancel();
      animations=[];
      if(!scene)return;
      for(const [node,props] of scene.saved){
        for(const [key,[value,priority]] of props){
          if(value)node.style.setProperty(key,value,priority);
          else node.style.removeProperty(key);
        }
      }
      const joined=scene.joined;
      scene.trimmedList?.removeAttribute('data-bili-swipe-top');
      if(joined&&!scene.live)container.removeAttribute('data-bili-comments-preload');
      scene=null;
      if(notify&&joined)notifySettled();
    }
    function settlePanel(name){
      const view=scene;
      stopMotion(false);
      commitPanel(name,view?.scroll,view?.position,view);
      if(view?.joined)notifySettled();
    }
    // Keep the reply tree mounted. Offscreen threads can skip layout until they
    // approach the viewport. Do not detach 20 shadow trees on every release.
    // The first two threads, editor and settings always keep their native boxes.
    let replySheet=null,replyRoot=null;
    function releaseReplySheet(){
      if(replyRoot)replyRoot.adoptedStyleSheets=replyRoot.adoptedStyleSheets.filter(s=>s!==replySheet);
      replyRoot=null;
    }
    scope.signal.addEventListener('abort',releaseReplySheet,{once:true});
    function paceReplies(root){
      if(!root||root===replyRoot||!('adoptedStyleSheets' in root))return;
      releaseReplySheet();
      if(!replySheet){
        replySheet=new CSSStyleSheet();
        replySheet.replaceSync('@media(max-width:699px) and (orientation:portrait){#feed>bili-comment-thread-renderer:nth-child(n+3):not([hidden]){display:block;content-visibility:auto;contain-intrinsic-block-size:auto 180px}#feed>bili-comment-thread-renderer:focus-within:not([hidden]){content-visibility:visible}}');
      }
      root.adoptedStyleSheets=[...root.adoptedStyleSheets,replySheet];
      replyRoot=root;
    }
    function trimSceneWork(view){
      if(!CSS.supports('content-visibility','auto')||!CSS.supports('contain-intrinsic-block-size','auto 180px'))return;
      const {active,comments,position,details}=view;
      const nearTop=name=>(active===(name==='comments')?position.content:targetScroll(name,position)-position.start)<1;
      // Never introduce estimated row heights underneath a saved deep position.
      if(nearTop('comments'))paceReplies(comments?.querySelector('bili-comments')?.shadowRoot);
      if(nearTop('details')){
        const list=details.find(n=>n.matches('.rcmd-tab'));
        // Individual style mutations wake the translation observers and force layout.
        if(list){
          view.trimmedList=list;
          list.setAttribute('data-bili-swipe-top','');
        }
      }
    }
    // Keep two real lanes in the document on narrow screens. Inactive content
    // sits one viewport away. Never measure or reparent a video in a move event.
    const laneMedia=matchMedia('(max-width:699px) and (orientation:portrait)');
    let replyLane=null,headSize=0,replySize=0,laneReady=false,oldTop=null,oldHeight=null;
    const readProp=(node,key)=>[node.style.getPropertyValue(key),node.style.getPropertyPriority(key)];
    function restoreProp(node,key,value){
      if(value?.[0])node.style.setProperty(key,value[0],value[1]);
      else node.style.removeProperty(key);
    }
    // Mark only the handful of flex items. A selector matching every
    // descendant of a changing panel re-styles thousands of shadow nodes.
    let parked=new Set();
    const laneChildren=new MutationObserver(syncSide);
    function syncSide(){
      laneChildren.disconnect();
      const comments=container.dataset.mobilePanel==='comments';
      const next=new Set();
      if(laneReady&&comments){
        next.add(replyLane);
        for(const node of panelNodes())next.add(node);
        for(const node of next)if(!parked.has(node))node.setAttribute('data-bili-offside','');
        for(const parent of [container,left,...container.querySelectorAll(':scope>.right-container,:scope>.right-container>.right-container-inner')])
          laneChildren.observe(parent,{childList:true});
      }
      for(const node of parked)if(!next.has(node))node.removeAttribute('data-bili-offside');
      parked=next;
    }
    function sizeLanes(){
      if(!laneReady)return;
      const top=headSize+'px';
      if(replyLane.style.top!==top)replyLane.style.setProperty('top',top,'important');
      // Details take their natural height. Only a visible absolute reply
      // lane needs an explicit extent, including the complete sticky slot.
      if(container.dataset.mobilePanel==='comments'){
        const height=Math.ceil(headSize+replySize)+'px';
        if(container.style.height!==height)container.style.setProperty('height',height,'important');
      }else if(container.style.height!==oldHeight[0])restoreProp(container,'height',oldHeight);
    }
    const laneSizes=new ResizeObserver(entries=>{
      if(!replyLane)return;
      for(const e of entries){
        const height=e.borderBoxSize?.[0]?.blockSize??e.contentRect.height;
        if(height<=0)continue;
        if(e.target===header)headSize=height;
        else if(e.target===replyLane)replySize=height;
      }
      if(!headSize||!replySize||scene&&!laneReady)return;
      if(!laneReady){
        laneReady=true;
        container.setAttribute('data-bili-live-lanes','');
        syncSide();
      }
      sizeLanes();
    });
    function clearLanes(){
      laneSizes.disconnect();
      if(laneReady){
        container.removeAttribute('data-bili-live-lanes');
        restoreProp(replyLane,'top',oldTop);
        restoreProp(container,'height',oldHeight);
      }
      releaseReplySheet();
      laneReady=false;replyLane=null;headSize=replySize=0;
      syncSide();
    }
    function syncLanes(){
      const next=header&&laneMedia.matches?container.querySelector('.left-container > #commentapp'):null;
      if(next!==replyLane){
        clearLanes();
        if(!next)return;
        replyLane=next;
        oldHeight=readProp(container,'height');oldTop=readProp(next,'top');
        laneSizes.observe(header,{box:'border-box'});
        laneSizes.observe(next,{box:'border-box'});
      }
      if(replyLane&&CSS.supports('contain-intrinsic-block-size','auto 180px')&&
         (!panelScroll.get('comments')&&(!laneReady||container.dataset.mobilePanel!=='comments'||scrollY<1)))
        paceReplies(replyLane.querySelector('bili-comments')?.shadowRoot);
    }
    scope.signal.addEventListener('abort',clearLanes,{once:true});
    laneMedia.addEventListener('change',syncLanes,{signal:scope.signal});
    function prepareScene(join=true,paint=true){
      if(!scene){
        syncScrollRoute();
        const scroll=Math.max(0,scrollY),selected=container.dataset.mobilePanel;
        const position=panelPosition(scroll);
        const box=container.getBoundingClientRect(),width=box.width||innerWidth;
        const top=Math.max(0,tabs.getBoundingClientRect().bottom);
        const comments=container.querySelector('#commentapp'),details=panelNodes();
        const active=selected==='comments',offset=active?-width:0;
        const live=laneReady&&comments===replyLane;
        const commentY=live?0:active&&comments?comments.getBoundingClientRect().top:top+position.start-targetScroll('comments',position);
        tabIndicator.measure();
        scene={live,clientHeight:document.scrollingElement.clientHeight,saved:new Map(),nodes:live?[comments,...details]:active?(comments?[comments]:[]):details,scroll,position,width,offset,active,top,box,comments,commentY,details};
      }
      if(join&&!scene.joined){
        const {box,top,comments,commentY,details,active,scroll,position,width}=scene;
        scene.joined=true;
        if(!scene.live){
          trimSceneWork(scene);
          setSceneStyle(container,'min-height',box.height+'px');
          setSceneStyle(container,'overflow-anchor','none');
          container.setAttribute('data-bili-comments-preload','');
        }else{
          if(box.bottom<scene.clientHeight-1)
            setSceneStyle(container,'min-height',Math.ceil(scene.clientHeight-box.top)+'px');
          const dy=active?0:scroll-targetScroll('comments',position);
          if(dy)setSceneStyle(comments,'translate','0 '+dy+'px');
        }
        const delta=active?scroll-targetScroll('details',position):0;
        if(delta)for(const n of details)setSceneStyle(n,'translate','0 '+delta+'px');
        if(comments&&!scene.live){
          // The reply component already exists; only move it into the adjacent lane.
          setSceneStyle(comments,'inset',commentY+'px auto auto '+(box.left+width)+'px');
          setSceneStyle(comments,'width',width+'px');
          setSceneStyle(comments,'clip-path','inset('+Math.max(0,top-commentY)+'px 0 0)');
        }
        scene.nodes=comments?[comments,...details]:details;
        if(paint)renderScene(scene.offset);
      }
      return scene;
    }
    function renderScene(offset){
      if(!scene)return;
      if(scene.painted===!!scene.joined&&scene.offset===offset)return;
      scene.painted=!!scene.joined;
      scene.offset=offset;
      // Before capture only move the live page; a tap must keep its real target.
      const shift=translation(offset+(!scene.live&&!scene.joined&&scene.active?scene.width:0));
      for(const node of scene.nodes)setSceneStyle(node,'transform',shift);
      tabIndicator.move(0,1,-offset/scene.width);
    }
    function movePanel(dx){
      const view=prepareScene(start.dragging,false);
      start.base??=view.offset;
      renderScene(Math.max(-view.width,Math.min(0,start.base+dx)));
    }
    function select(name,animate=true){
      if(name==='comments'&&container.dataset.mobilePanel!=='comments')
        document.dispatchEvent(new Event('bili-mobile-comments-intent'));
      interruptMotion();
      if(!animate||motion.matches||!scene&&name===container.dataset.mobilePanel){
        settlePanel(name);return;
      }
      const view=prepareScene(),from=view.offset,to=name==='comments'?-view.width:0;
      if(Math.abs(from-to)<1||!view.nodes.length){settlePanel(name);return;}
      const options=settleOptions(to-from,view.width);
      tabIndicator.settle(0,1,-from/view.width,-to/view.width,options);
      view.painted=null;
      animations=view.nodes.map(node=>{
        node.style.removeProperty('transform');
        return node.animate([{transform:translation(from)},{transform:translation(to)}],options);
      });
      const activeAnimation=animations[0];
      activeAnimation.onfinish=()=>{if(animations[0]===activeAnimation)settlePanel(name);};
    }
    function commentLink(){
      return /^#reply([1-9]\d{0,19})$/.exec(location.hash)?.[1];
    }
    function followCommentLink(reply){
      select('comments',false);
      document.dispatchEvent(new CustomEvent('bili-mobile-focus-comment',{detail:reply}));
    }
    binding={container,player,sync(){syncCommentVisibility();syncLanes();},dispose(){
      scope.abort();
      clearTimeout(suppressTimer);
      stopMotion();
      headerObserver.disconnect();
      tabs.remove();
      if(header?.isConnected&&player.parentElement===header){
        const parent=header.parentElement;
        if(parent.moveBefore)parent.moveBefore(player,header);
        else header.before(player);
      }
      header?.remove();
    }};
    const linkedReply=commentLink();
    if(linkedReply)followCommentLink(linkedReply);
    else if(requested==='comments')select('comments',false);
    else commitPanel('details');
    syncLanes();
    window.addEventListener('hashchange',()=>{
      const reply=commentLink();
      if(reply&&container.isConnected)followCommentLink(reply);
    },{signal:scope.signal});
    function beginDrag(e,point,id){
      suppress=false;
      if(matchMedia('(min-width:700px) and (orientation:landscape)').matches ||
         (e.target.closest('#bili-mobile-video-tabs')&&!e.target.closest('[role=tablist]')) || e.target.closest('#bili-mobile-me,#bili-mobile-shortcuts,#bili-mobile-folder-player,.bili-episode-rail,.player-wrap'))return;
      const path=e.composedPath();
      const headerTouch=e.pointerType==='touch'&&container.dataset.mobilePanel==='comments'&&
        path.some(node=>node.localName==='bili-comments-header-renderer');
      // The empty comment prompt is also a swipe surface. A focused editor,
      // an existing draft or the numeric field in Settings stays native.
      const editor=headerTouch&&path.find(node=>node?.matches?.('.brt-editor[contenteditable=true]'));
      if(editor){
        if(!editor.matches(':empty:not(:focus-within)'))return;
      }else if(path.some(node=>node?.matches?.('input,textarea,select,[contenteditable=true],[role=textbox]')))return;
      const edgeControl=!!editor||headerTouch&&path.some(node=>node?.matches?.('#bili-mobile-comment-settings > summary'));
      interruptMotion();
      start={x:point.clientX,y:point.clientY,at:e.timeStamp,id,base:scene?.offset,
        panel:scene?(scene.offset<=-scene.width/2?'comments':'details'):container.dataset.mobilePanel,
        dragging:false,vertical:false,editor,edgeControl};
    }
    function abandonPeek(){
      if(!scene||scene.joined)return;
      stopMotion(false);
      tabIndicator.move(panelNames.indexOf(container.dataset.mobilePanel));
    }
    function updateDrag(e,point){
      if(start.vertical)return;
      const dx=point.clientX-start.x,dy=point.clientY-start.y;
      if(!start.dragging){
        if(start.editor&&!start.editor.matches(':empty:not(:focus-within)')){start.vertical=true;abandonPeek();return;}
        const ax=Math.abs(dx),ay=Math.abs(dy);
        if(ay>=4&&ay>=ax){start.vertical=true;abandonPeek();return;}
        if(ax<1.75||ax<ay*1.2){
          if(scene&&!scene.joined)abandonPeek();
          return;
        }
        if(!scene&&(start.panel==='details'?dx>0:dx<0))return;
        // The first clear horizontal sample is visual feedback, not a click veto.
        if(ax>=6){
          start.dragging=true;
          if(container.hasPointerCapture?.(start.id)!==true){
            try{container.setPointerCapture(start.id)}catch{}
          }
        }
      }
      if(start.dragging&&e.cancelable)e.preventDefault();
      if(!motion.matches)movePanel(dx);
    }
    function finishDrag(point,time){
      const state=start;
      start=null;
      if(!state.dragging){abandonPeek();if(scene)select(state.panel);return;}
      const dx=point?point.clientX-state.x:0;
      // Near the right edge there may be less travel left than the normal
      // swipe threshold. Never convert taps or vertical scrolling into a page turn.
      const width=scene?.width||container.clientWidth;
      const edge=state.edgeControl&&state.panel==='comments'&&dx>0&&
        dx>=Math.max(8,(innerWidth-state.x)*.55);
      const valid=point&&(edge||acceptsSwipe(Math.abs(dx),width,time-state.at));
      select(valid?(dx<0?'comments':'details'):state.panel);
      clearTimeout(suppressTimer);
      suppress=true;
      suppressTimer=setTimeout(()=>suppress=false,350);
    }
    container.addEventListener('pointerdown',e=>{
      if(e.isPrimary&&e.button===0)beginDrag(e,e,e.pointerId);
      else if(e.pointerType==='touch'&&start)finishDrag(null);
    },listener);
    container.addEventListener('pointermove',e=>{
      if(start?.id===e.pointerId)updateDrag(e,e);
    },listener);
    container.addEventListener('pointerup',e=>{
      if(start?.id===e.pointerId)finishDrag(e,e.timeStamp);
    },listener);
    container.addEventListener('pointercancel',e=>{
      if(start?.id===e.pointerId)finishDrag(null);
    },listener);
    window.addEventListener('resize',()=>{start=null;stopMotion();syncTabs(container.dataset.mobilePanel);syncCommentVisibility();},{signal:scope.signal});

    container.addEventListener('click',e=>{
      if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}
    },listener);
  }
  function sync(){
    install();
    const avatar=document.querySelector('.video-container-v1 .up-avatar');
    if(avatar&&!document.documentElement.hasAttribute('data-bili-startup-avatar')&&!avatar.querySelector('img,picture,.bili-avatar-img'))
      document.dispatchEvent(new Event('bili-mobile-fill-video-avatar'));
  }
  let pending=0;
  const mountSelector='.video-container-v1,.left-container,.right-container,.player-wrap,#commentapp,bili-comments,.up-avatar,.recommend-list-v1,.rec-footer';
  new MutationObserver(records=>{
    if(pending||document.hidden||!globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))return;
    pending=requestAnimationFrame(()=>{pending=0;sync();});
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  window.addEventListener('popstate',sync);
  mobileRecommendations.addEventListener('change',sync);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)sync();
  });
  sync();
})();








;
(() => {
  if (location.hostname !== 'www.bilibili.com' || document.documentElement.dataset.mobileAppPage === 'home') return;

  const selector = '.video-info-container';
  const toggleId = 'bili-mobile-description-toggle';
  const titleListeners = new WeakSet();
  let frame = 0;
  let info, toggle, route;

  function setExpanded(container, button, expanded) {
    container.dataset.mobileDescriptionExpanded = String(expanded);
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', expanded ? '收起视频详情' : '展开视频详情');
    button.textContent = expanded ? '⌃' : '⌄';
  }

  function install() {
    if (globalThis.BiliVideoHydration?.pending()) return;
    const container = document.querySelector('.video-container-v1');
    info = container?.querySelector(selector);
    route = location.pathname;
    if (!info) return;
    const changed = container.dataset.mobileDescriptionVideo !== route;
    if (changed) container.dataset.mobileDescriptionVideo = route;
    toggle = info.querySelector('#' + toggleId);
    if (toggle) {
      if (changed) setExpanded(container,toggle,false);
      return;
    }

    toggle = document.createElement('button');
    toggle.id = toggleId;
    toggle.type = 'button';
    setExpanded(container,toggle,!changed && container.dataset.mobileDescriptionExpanded === 'true');
    toggle.addEventListener('click', event => {
      setExpanded(container,event.currentTarget,container.dataset.mobileDescriptionExpanded !== 'true');
    });
    if (!titleListeners.has(info)) {
      titleListeners.add(info);
      info.addEventListener('click', event => {
        if (event.target.closest('h1.video-title') && window.getSelection()?.isCollapsed !== false)
          event.currentTarget.querySelector('#' + toggleId)?.click();
      });
    }
    info.append(toggle);
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; install(); });
  }

  new MutationObserver(records => {
    if (frame) return;
    // Ordinary title and comment changes do not affect an installed control.
    if (info?.isConnected && toggle?.isConnected && route === location.pathname) return;
    if (info || records.some(record => record.attributeName === 'data-server-rendered' ||
      [...record.addedNodes].some(node => node instanceof Element &&
        (node.matches(selector) || node.querySelector(selector))))) schedule();
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});

  window.navigation?.addEventListener('currententrychange',schedule);
  window.addEventListener('popstate',schedule);
  install();
})();

;
// Lock only the actual fullscreen video's orientation, never page fullscreen.
(()=>{
 if(location.hostname!=='www.bilibili.com'||!(navigator.maxTouchPoints>0||/Android|Mobile/i.test(navigator.userAgent)))return;
 const orientation=screen.orientation;
 if(!orientation?.lock||!orientation?.unlock)return;
 let request=null;
 const fullscreenRoot=()=>document.fullscreenElement||document.webkitFullscreenElement;
 function stopWait(r){
  cancelAnimationFrame(r.frame);clearTimeout(r.deadline);
 }
 function resumeLayer(r){
  clearTimeout(r.resume);clearTimeout(r.fallback);
  window.removeEventListener('resize',r.onSize);
  if(request===r){
   r.root.removeAttribute('data-bili-turning');
   if(!r.root.hasAttribute('data-bili-returning'))globalThis.BiliMobilePauseDmMeasure?.(false);
  }
 }
 function release(){
  const previous=request;
  if(!previous)return;
  stopWait(previous);resumeLayer(previous);request=null;
  if(previous.started&&(previous.pending||previous.locked)){try{orientation.unlock();}catch{}}
 }
 function prepareTurn(r){
  // Keep the original media and comments mounted. Skip only rolling text paint during resize.
  globalThis.BiliMobilePauseDmMeasure?.(true);
  r.root.setAttribute('data-bili-turning','');
  r.onSize=()=>{
   if(innerWidth<=innerHeight)return;
   clearTimeout(r.resume);
   r.resume=setTimeout(()=>resumeLayer(r),140);
  };
  window.addEventListener('resize',r.onSize);
  r.fallback=setTimeout(()=>resumeLayer(r),1600);
  // The grant is asynchronous on Android. Use the first rendering tick after
  // the grant rather than waiting for additional stable viewport samples.
  if(!r.root.hasAttribute('data-bili-native-direct')){
   // Preview already covers the display. Give Android Back ownership of the
   // new surface before requesting its orientation; release() cancels both.
   r.frame=requestAnimationFrame(()=>{if(request===r&&fullscreenRoot()===r.root)lock(r)});
   return;
  }
  // This path runs only AFTER requestFullscreen has been granted.
  lock(r);
 }
 function lock(current){
  if(request!==current||current.started)return;
  stopWait(current);
  const v=fullscreenVideo();
  if(current.root.hasAttribute('data-bili-returning')||fullscreenRoot()!==current.root||!current.root.isConnected||v!==current.video||
     !v.isConnected||v.videoWidth<=v.videoHeight||orientation.type?.startsWith('landscape')){
   release();return;
  }
  current.started=true;
  const fail=err=>{
   if(request!==current)return;
   if(!current.retry&&err?.name==='SecurityError'&&fullscreenRoot()===current.root&&!current.root.hasAttribute('data-bili-returning')){
    current.retry=true;current.started=false;
    current.frame=requestAnimationFrame(()=>lock(current));return;
   }
   current.pending=false;resumeLayer(current);
  };
  try{
   Promise.resolve(orientation.lock('landscape')).then(()=>{
    current.pending=false;current.locked=true;
    if(!request){try{orientation.unlock();}catch{}}
    else if(request===current)current.onSize?.();
   },fail);
  }catch{fail();}
 }
 function fullscreenVideo(){
  const root=fullscreenRoot();
  if(!root)return null;
  if(root.tagName==='VIDEO')return root;
  return root.querySelector('.bpx-player-video-wrap video, .bilibili-player-video video')||root.querySelector('video');
 }
 function sync(){
  const root=fullscreenRoot();
  if(!root){release();return;}
  if(root.hasAttribute('data-bili-returning'))return;
  const video=fullscreenVideo();
  if(!video||!video.videoWidth||!video.videoHeight)return;
  if(video.videoWidth<=video.videoHeight){release();return;}
  if(request?.root===root&&request.video===video)return;
  release();
  if(orientation.type?.startsWith('landscape'))return;
  const current={root,video,pending:true,locked:false,started:false};request=current;
  if(root.matches('.player-wrap')&&document.documentElement.classList.contains('bili-mobile-web'))prepareTurn(current);
  else lock(current);
 }
 globalThis.BiliMobileSyncOrientation=sync;
 document.addEventListener('fullscreenchange',sync,true);
 document.addEventListener('webkitfullscreenchange',sync,true);
 for(const event of ['loadedmetadata','resize'])document.addEventListener(event,eventInfo=>{if(eventInfo.target.tagName==='VIDEO')sync();},true);
 window.addEventListener('pagehide',()=>{release();});
 sync();
})();


}catch(error){console.error("Bili mobile group 15",error)}}
;
if(["www.bilibili.com","t.bilibili.com","space.bilibili.com","search.bilibili.com","live.bilibili.com","account.bilibili.com","message.bilibili.com","link.bilibili.com"].includes(location.hostname)){try{
(async()=>{
if ([...document.querySelectorAll('style')].some(x=>x.textContent.includes('#blockedMenuUi'))) return;
const _storage=await chrome.storage.local.get(['bili-integrated-blocker-settings','bili-integration-blocker']);
if (_storage['bili-integration-blocker']===false) return;
let _value=_storage['bili-integrated-blocker-settings'];
const GM_getValue=(k,d)=>_value===undefined?d:_value;
const GM_setValue=(k,v)=>{_value=JSON.parse(JSON.stringify(v));chrome.storage.local.set({'bili-integrated-blocker-settings':_value});};
const GM_addStyle=(css)=>{const e=document.createElement('style');e.textContent=css+'\n#blockedMenuUi{width:min(460px,calc(100vw - 16px))!important;right:8px!important;max-height:calc(100dvh - 80px)!important;z-index:2147483646!important}';document.documentElement.append(e);};
let _menu, menuLoading;const GM_registerMenuCommand=(name,cb)=>{_menu=cb;};
const unsafeWindow=window;
async function openMenu(){
    if (!_menu) return false;
    if (typeof __biliBlockRender === 'undefined') {
        menuLoading ??= chrome.runtime.sendMessage({type:'bili-load-blocker-menu'}).finally(() => {menuLoading = null;});
        if (!(await menuLoading)?.ok) return false;
    }
    _menu();
    return true;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'bili-integrated-blocker-open') return;
    openMenu().then(ok => respond({ok}), () => respond({ok:false}));
    return true;
});
// ==UserScript==
// @name            Bilibili 按标签、标题、时长、UP主屏蔽视频
// @namespace       https://github.com/tjxwork
// @version         1.5.0
// @note
// @note            新版本的视频介绍，来拯救一下我可怜的播放量吧 ●︿● (第二个视频直接搜不到……)
// @note
// @note                   应该是目前B站最强的屏蔽视频插件？【tjxgame】
// @note                   https://www.bilibili.com/video/BV1WJ4m1u79n
// @note                   能终结一切的战争吗？双重标签屏蔽用法【tjxwork】
// @note                   https://www.bilibili.com/video/BV1NoTyzBEsx
// @note
// @note                   你们这些拿我脚本做二游视频的，能不能贴一下我视频地址……
// @note
// @note            作者的爱发电：https://afdian.com/a/tjxgame
// @note            欢迎订阅支持、提需求，您的赞助支持就是维护更新的最大动力！
// @note
// @note            v1.5.0 添加新功能： “显示叠加层/关闭叠加层”，可以实时切换是否显示屏蔽叠加层。（我感觉很多人会忍不住关掉屏蔽叠加层看……）
// @note                   添加新功能： “隐藏菜单中的屏蔽词”，可以把菜单中的屏蔽词字符串隐藏成“屏蔽词1、屏蔽词2”的效果，感谢来自 @Il 的赞助需求。
// @note                   PS：还活着，但是现在的工作很忙、很折磨人，全是和人打交道的。
// @note                   也有看到GitHub最近的 [DostGit](https://github.com/tjxwork/bilibili_blocked_videos_by_tags/pull/25) [DragonWuuu](https://github.com/tjxwork/bilibili_blocked_videos_by_tags/pull/26) 
// @note                   这两位提交的合并请求，很感谢两位的热心贡献，不是我不想合并，但是现在快3000行，维护起来有点头大，合并新功能后就更多了……
// @note                   原本打算尝试拆分重构整个脚本再合并进去，也方便后面维护和添加新功能，拆到一半又一堆事情催命，再捡起来又忘得差不多了，就一直拖延下去了。
// @note                   现在除了修明显的Bug外，暂时不打算添加什么太复杂、会动到结构的新功能了，精力和能力有限，支撑不住，等重构完再考虑吧。
// @note                   也有一部分原因是我觉得必要的核心功能其实已经做得差不多了，剩下能加的功能基本都是完善体验方面的了。
// @note            v1.4.5 功能故障修复：修复字节跳动 Vue CDN 失效所导致功能界面不正常问题，感谢[abh0r](https://github.com/abh0r)的提醒
// @note            v1.4.4 功能适配更新：对“隐藏视频而不是使用叠加层覆盖”功能，适配了B站更新后的首页元素变化。
// @note            v1.4.3 旧功能更新：重写了“隐藏首页等页面的非视频元素” 功能的代码，补增生效范围以应对更新后的广告项目。
// @note            v1.4.2 修复Bug：修复视频屏蔽的生效范围错误问题，如：收藏、播放历史等。
// @note            v1.4.1 修复Bug：补全部分页面缺失的热搜栏屏蔽、修正部分页面热搜栏使用叠加屏屏蔽时未对齐问题、修正部分菜单文本描述。
// @note            v1.4.0 添加新功能：“隐藏搜索框的热搜内容”、“按已有标题、标签项屏蔽热搜项”、“按关键字屏蔽热搜项”，感谢来自 @云布绛茜乐 的赞助需求。
// @note                   旧功能完善：“隐藏首页等页面的非视频元素” 添加隐藏搜索页下的广告卡片、推广卡片。
// @note            v1.3.1 优化代码逻辑：判断是否启用了相关选项来决定是否调用相关API，以减少触发风控的风险。
// @note                   感谢 [xiaofeiTM233](https://github.com/tjxwork/bilibili_blocked_videos_by_tags/pull/16) 的补充提交。
// @note            v1.3.0 添加新功能：“屏蔽高于此收藏/投币比的视频”，感谢 [xmlhttp](https://greasyfork.org/zh-CN/users/68271-xmlhttp) 的建议。
// @note                   为了保护新发的视频，只会处理播放数5000+、收藏数50+、发布时间2小时+的视频。
// @note                   添加理由：收藏数量远大于投币的视频，大概是刷的数据，我个人投稿视频的收藏/投币比例，几乎没有高于3的，刷了半天视频，决定该默认值定为10。
// @note                            [xmlhttp 的评论](https://greasyfork.org/zh-CN/scripts/481629/discussions/296729)、
// @note                            [【有亦探索】揭密点赞投币收藏重要性顺序——林亦LYi](https://www.bilibili.com/video/BV1st411Y73m)、
// @note                            [「收藏」正在摧毁B站——码农高天](https://www.bilibili.com/video/BV1Cz42187ju)
// @note            v1.2.0 添加新功能：“屏蔽低于指定投币率的视频”，有人觉得有用……但是实际真用处不大，太多人不投币了，1%都能干掉8成视频。
// @note                   添加新功能：“屏蔽低于指定UP主等级的视频”、“屏蔽低于指定UP主粉丝数的视频”、“按UP主简介屏蔽” 就是增加了UP相关信息的屏蔽，感谢 爱发电用户5f0c2 的赞助需求！
// @note                   添加新功能：“导出设置”、“导入设置”，其实就是个JSON……
// @note                   旧功能完善：“隐藏首页等页面的非视频元素” 功能生效范围增加新出现的广告项目、修复了隐藏广告元素导致的对齐问题。
// @note                   增加了菜单的鼠标停留文字提示（也提示了哪些功能是需要API的）、优化了菜单功能的排序。
// @note                   再次提醒，频繁大量加载新内容、刷新网页可能会导致B站的API拒绝请求，导致部分功能暂时失效，有相当多的功能是依靠B站的API才能正常工作。
// @note            v1.1.5 修正导致缓存记录对象的 videoLink 记录出错的部分代码; 修改赞助按钮的跳出连接; (我真的是不知道什么鬼运气，去哪哪崩，刚开的爱发电也崩了。)
// @note            v1.1.4 添加新功能：“屏蔽叠加层的提示只显示类型”，有部分用户可能连命中的屏蔽词都不想看到，但是又倾向使用叠加层模式，所以增加了这个开关。
// @note                   感谢来自爱发电的赞助需求。
// @note            v1.1.3 兼容脚本处理：[bv2av](https://greasyfork.org/zh-CN/scripts/398535)(此脚本会将视频链接替换为旧的 AV 号链接)，感谢 @Henry-ZHR 的提出；
// @note                   不完善功能修复：每次触发运行时，会将屏蔽叠加背景层与父元素尺寸进行同步，解决了页面布局变化时叠加层不跟随变化，感谢 @Henry-ZHR 的建议；
// @note                   “隐藏首页等页面的非视频元素” 功能生效范围增加：隐藏 搜索页——综合 下的 直播卡片
// @note            v1.1.2 添加新功能：“按置顶评论屏蔽”；
// @note                   注意：“按置顶评论屏蔽”、“屏蔽精选评论的视频” 这两个功能都用到了获取评论的API，
// @note                   这个API对请求频率非常敏感，频繁刷新或者开启新页面会导致B站拒绝请求，正常浏览一般不会出现拒绝问题。
// @note            v1.1.1 添加新功能：“屏蔽充电专属的视频”；
// @note            v1.1.0 添加新功能：“屏蔽精选评论的视频”，骗子视频大概率会开启精选评论；
// @note                   “隐藏首页等页面的非视频元素” 功能生效范围增加：隐藏视频播放页右侧视频相关的游戏推荐；
// @note                   控制台输出日志优化：现在只有发生变化的时候才会输出；
// @note            v1.0.2 “隐藏首页等页面的非视频元素” 功能生效范围增加：隐藏视频播放页右侧最下方的“大家围观的直播”
// @note            v1.0.1 修正了B站旧版首页的顶部推荐条失效的Bug；
// @note                   如果用旧版首页只是想要更多的顶部推荐的话，建议使用 bilibili-app-recommend 来获取更多的推荐。
// @note                   现在版本B站首页的推荐卡片有广告的问题，可以通过本脚本的 “隐藏首页等页面的非视频元素” 功能来解决。
// @note            v1.0.0 菜单UI使用Vue3重构，现在不用担心缩放问题挡住UI了，界面更加现代化；
// @note                   改进了判断逻辑，现在可以使用白名单来避免误杀关注的UP了；
// @note                   新增功能：视频分区屏蔽、播放量屏蔽、点赞率屏蔽、竖屏视频屏蔽、UP主名称正则屏蔽、隐藏非视频元素、白名单避免屏蔽指定UP。
// @description     对 Bilibili.com 的视频卡片元素，以标题、UP 主、标签、双重标签、充电专属、收藏投币比、竖屏、时长、播放量、点赞率、视频分区、UP 主等级、UP 主粉丝数、UP 主简介、精选评论、置顶评论来判断匹配，添加覆盖叠加层或隐藏视频，隐藏或屏蔽热搜、附带去除广告等非视频元素的功能。
// @author          tjxwork
// @license         CC-BY-NC-SA
// @icon            https://www.bilibili.com/favicon.ico
// @match           https://www.bilibili.com/*
// @match           https://live.bilibili.com/*
// @match           https://search.bilibili.com/*
// @match           https://space.bilibili.com/*
// @match           https://account.bilibili.com/*
// @match           https://message.bilibili.com/*
// @match           https://t.bilibili.com/*
// @match           https://link.bilibili.com/*
// @grant           GM_registerMenuCommand
// @grant           GM_setValue
// @grant           GM_getValue
// @grant           GM_addStyle
// @require         https://cdnjs.cloudflare.com/ajax/libs/vue/3.2.31/vue.global.min.js
// @require         https://cdn.jsdelivr.net/npm/vue@3.2.31/dist/vue.global.min.js

// @downloadURL https://update.greasyfork.org/scripts/481629/Bilibili%20%E6%8C%89%E6%A0%87%E7%AD%BE%E3%80%81%E6%A0%87%E9%A2%98%E3%80%81%E6%97%B6%E9%95%BF%E3%80%81UP%E4%B8%BB%E5%B1%8F%E8%94%BD%E8%A7%86%E9%A2%91.user.js
// @updateURL https://update.greasyfork.org/scripts/481629/Bilibili%20%E6%8C%89%E6%A0%87%E7%AD%BE%E3%80%81%E6%A0%87%E9%A2%98%E3%80%81%E6%97%B6%E9%95%BF%E3%80%81UP%E4%B8%BB%E5%B1%8F%E8%94%BD%E8%A7%86%E9%A2%91.meta.js
// ==/UserScript==

"use strict";

// --------------------参数变量初始化--------------------

// 初始化屏蔽参数变量，从 油猴扩展存储 读取到 blockedParameter
let blockedParameter = GM_getValue("GM_blockedParameter", {
    // 屏蔽标题
    blockedTitle_Switch: true,
    blockedTitle_UseRegular: true,
    blockedTitle_Array: [],

    // 屏蔽Up主和Uid
    blockedNameOrUid_Switch: true,
    blockedNameOrUid_UseRegular: false,
    blockedNameOrUid_Array: [],

    // 屏蔽视频分区
    blockedVideoPartitions_Switch: true,
    blockedVideoPartitions_UseRegular: false,
    blockedVideoPartitions_Array: [],

    // 屏蔽标签
    blockedTag_Switch: true,
    blockedTag_UseRegular: true,
    blockedTag_Array: [],

    // 屏蔽双重屏蔽标签
    doubleBlockedTag_Switch: true,
    doubleBlockedTag_UseRegular: true,
    doubleBlockedTag_Array: [],

    // 屏蔽短时长视频
    blockedShortDuration_Switch: false,
    blockedShortDuration: 0,

    // 屏蔽低播放量视频
    blockedBelowVideoViews_Switch: false,
    blockedBelowVideoViews: 0,

    // 屏蔽低于指定点赞率的视频
    blockedBelowLikesRate_Switch: false,
    blockedBelowLikesRate: 0,

    // 屏蔽低于指定投币率的视频
    blockedBelowCoinRate_Switch: false,
    blockedBelowCoinRate: 0,

    // 屏蔽高于指定收藏投币比的视频
    blockedAboveFavoriteCoinRatio_Switch: false,
    blockedAboveFavoriteCoinRatio: 10,

    // 屏蔽竖屏视频
    blockedPortraitVideo_Switch: false,

    // 屏蔽充电专属的视频
    blockedChargingExclusive_Switch: false,

    // 屏蔽精选评论的视频
    blockedFilteredCommentsVideo_Switch: false,

    // 屏蔽置顶评论
    blockedTopComment_Switch: false,
    blockedTopComment_UseRegular: true,
    blockedTopComment_Array: [],

    // 屏蔽低于指定UP主等级的视频
    blockedBelowUpLevel_Switch: false,
    blockedBelowUpLevel: 0,

    // 屏蔽低于指定UP主粉丝数的视频
    blockedBelowUpFans_Switch: false,
    blockedBelowUpFans: 0,

    // 屏蔽包含相关UP主简介的视频
    blockedUpSigns_Switch: false,
    blockedUpSigns_UseRegular: true,
    blockedUpSigns_Array: [],

    // 白名单Up主和Uid
    whitelistNameOrUid_Switch: false,
    whitelistNameOrUid_Array: [],

    // 隐藏热搜
    hideTrending_Switch: false,

    // 屏蔽热搜项，按标题、标签的项来
    blockedTrendingItemByTitleTag_Switch: false,

    // 屏蔽热搜项
    blockedTrendingItem_Switch: false,
    blockedTrendingItem_UseRegular: true,
    blockedTrendingItem_Array: [],

    // 隐藏非视频元素
    hideNonVideoElements_Switch: true,

    // 屏蔽叠加层的提示只显示类型而不显示命中项
    blockedOverlayOnlyDisplaysType_Switch: false,

    // 隐藏视频而非叠加层模式
    hideVideoMode_Switch: false,

    // 控制台输出日志
    consoleOutputLog_Switch: false,

    // 隐藏菜单中的屏蔽词
    hideBlockedWordsInMenu_Switch: false,
});

// 不需要屏蔽视频的页面
const noBlockedVideoUrls = [
     // B站搜索页面：整个 search.bilibili.com 都不屏蔽
    /^https:\/\/search\.bilibili\.com\//,
    // B站动漫频道（含子页面）
    /^https:\/\/www\.bilibili\.com\/anime\//,
    // 直播页面（含子路径）
    /^https:\/\/live\.bilibili\.com\//,
    // 账号中心相关页面
    /^https:\/\/account\.bilibili\.com\//,
    // 消息中心
    /^https:\/\/message\.bilibili\.com\//,
    // 动态相关服务（如 t.bilibili.com）
    /^https:\/\/t\.bilibili\.com\//,
    // 用户、收藏列表（如 /space/用户名/favlist/）
    /^https:\/\/space\.bilibili\.com\/[0-9]+/,
    // 历史记录页面（仅路径，不含子路径）
    /^https:\/\/www\.bilibili\.com\/history/,
    // 直播设置
    /^https:\/\/link\.bilibili\.com\//,
];

// 旧参数适配
function oldParameterAdaptation(obj) {
    //判断是否为旧参数，是的话就修改为新参数结构
    if (Object.prototype.hasOwnProperty.call(obj, "blockedTitleArray")) {
        // 屏蔽标题
        obj["blockedTitle_Switch"] = true;
        obj["blockedTitle_UseRegular"] = true;
        obj["blockedTitle_Array"] = obj["blockedTitleArray"];
        delete obj["blockedTitleArray"];

        // 屏蔽Up主和Uid
        obj["blockedNameOrUid_Switch"] = true;
        obj["blockedNameOrUid_UseRegular"] = true;
        obj["blockedNameOrUid_Array"] = obj["blockedNameOrUidArray"];
        delete obj["blockedNameOrUidArray"];

        // 屏蔽视频分区
        obj["blockedVideoPartitions_Switch"] = false;
        obj["blockedVideoPartitions_UseRegular"] = false;
        obj["blockedVideoPartitions_Array"] = [];

        // 屏蔽标签
        obj["blockedTag_Switch"] = true;
        obj["blockedTag_UseRegular"] = true;
        obj["blockedTag_Array"] = obj["blockedTagArray"];
        delete obj["blockedTagArray"];

        // 屏蔽双重屏蔽标签
        obj["doubleBlockedTag_Switch"] = true;
        obj["doubleBlockedTag_UseRegular"] = true;
        obj["doubleBlockedTag_Array"] = obj["doubleBlockedTagArray"];
        delete obj["doubleBlockedTagArray"];

        // 屏蔽短时长视频
        obj["blockedShortDuration_Switch"] = true;

        // 白名单Up主和Uid
        obj["whitelistNameOrUid_Switch"] = false;
        obj["whitelistNameOrUid_Array"] = [];

        // 隐藏视频而非叠加层模式
        obj["hideVideoMode_Switch"] = obj["hideVideoModeSwitch"];
        delete obj["hideVideoModeSwitch"];

        // 控制台输出日志
        obj["consoleOutputLog_Switch"] = obj["consoleOutputLogSwitch"];
        delete obj["consoleOutputLogSwitch"];
    }
}
oldParameterAdaptation(blockedParameter);

// --------------------菜单UI部分--------------------

// 菜单UI的CSS，使用 GM_addStyle 注入 CSS
GM_addStyle(`
:root {
    /* 主窗体背景色 */
    --uiBackgroundColor: rgb(48, 48, 48);
    /* 输入模块背景色 */
    --uiInputContainerBackgroundColor: rgb(64, 64, 64);
    /* 输入框背景色 */
    --uiInputBoxBackgroundColor: rgb(89, 89, 89);
    /* 滚动条背景色 */
    --uiScrollbarBackgroundColor: rgb(141, 141, 141);
    /* 文字颜色 */
    --uiTextColor: rgb(250, 250, 250);
    /* 按钮色 */
    --uiButtonColor: rgb(0, 174, 236);
    /* 边框色 */
    --uiBorderColor: rgba(0, 0, 0, 0);
    /* 提醒框背景色 */
    --uiPromptBoxColor: rgb(42, 44, 53);
    /* 屏蔽叠加层背景色 */
    --blockedOverlayColor: rgba(60, 60, 60, 0.85);
    /* 字体大小 */
    --fontSize: 14px;
    /* 行高 */
    --lineHeight: 24px;
    /* 圆角 */
    --borderRadius: 4px;
}

/* 菜单UI */
#blockedMenuUi {
    font-size: var(--fontSize);
    position: fixed;
    bottom: 6vh;
    right: 2vw;
    z-index: 1005;
    width: 460px;
    max-height: 86vh;
    overflow-y: auto;
    background-color: var(--uiBackgroundColor);
}

#blockedMenuUi,
#blockedMenuUi * {
    color: var(--uiTextColor);
    box-sizing: border-box;
    border-style: solid;
    border-width: 0px;
    border-color: var(--uiBorderColor);
    border-radius: var(--borderRadius);
    line-height: var(--lineHeight);
    vertical-align: middle;
    font-family: "Cascadia Mono", Monaco, Consolas, "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif;
}

/* 滚动条 */
#blockedMenuUi::-webkit-scrollbar,
#blockedMenuUi ul::-webkit-scrollbar {
    width: 7px;
}

/* 滚动条 轨道*/
#blockedMenuUi::-webkit-scrollbar-track,
#blockedMenuUi ul::-webkit-scrollbar-track {
    background: var(--uiScrollbarBackgroundColor);
    border-radius: 7px;
}

/* 滚动条 滑块*/
#blockedMenuUi::-webkit-scrollbar-thumb,
#blockedMenuUi ul::-webkit-scrollbar-thumb {
    background: var(--uiInputContainerBackgroundColor);
    border-radius: 7px;
}

/* 滚动条 滑块 鼠标经过 */
#blockedMenuUi::-webkit-scrollbar-thumb:hover,
#blockedMenuUi ul::-webkit-scrollbar-thumb:hover {
    background: var(--uiInputBoxBackgroundColor);
    border-radius: 7px;
}

/* 滚动条 滑块 鼠标点击 */
#blockedMenuUi::-webkit-scrollbar-thumb:active,
#blockedMenuUi ul::-webkit-scrollbar-thumb:active {
    background: var(--uiButtonColor);
    border-radius: 7px;
}

#menuTitle {
    font-size: 17px;
    text-align: center;
    margin: 10px;
}

.menuOptions {
    background-color: var(--uiInputContainerBackgroundColor);
    padding: 10px;
    margin: 0 10px;
    margin-bottom: 10px;
}

.titleLabelLeft {
    display: inline-block;
    width: 275px;
    margin-bottom: 5px;
}

.titleLabelRight {
    display: inline-block;
    margin-bottom: 5px;
}

#blockedMenuUi label {
    font-size: 16px;
    vertical-align: middle;
}

#blockedMenuUi input {
    background-color: var(--uiInputBoxBackgroundColor);
    font-size: var(--fontSize);
    line-height: var(--lineHeight);
    border-radius: var(--borderRadius);
    padding: 0 5px;
    margin-bottom: 5px;
    width: 360px;
    vertical-align: middle;
}

#blockedMenuUi input[type="number"] {
    width: 5em;
    margin: 0 5px;
    padding: 0 5px;
    text-align: right;
    appearance: none;
}

#blockedMenuUi input[type="number"]::-webkit-inner-spin-button,
#blockedMenuUi input[type="number"]::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

#blockedMenuUi input[type="checkbox"] {
    width: 16px;
    height: 16px;
    margin: 0;
    margin-bottom: 2.5px;
    margin-right: 5px;
    appearance: none;
    border: 1.5px solid var(--uiTextColor);
    border-radius: 8px;
}

#blockedMenuUi input[type="checkbox"]:checked {
    border: 3px solid;
    background-color: var(--uiButtonColor);
}

#blockedMenuUi button {
    line-height: var(--lineHeight);
    border-radius: var(--borderRadius);
    padding: 0;
    margin-bottom: 5px;
    margin-left: 5px;
    width: 47px;
    vertical-align: middle;
    background-color: var(--uiButtonColor);
    transition: background-color 0.1s ease;
}

#blockedMenuUi button:hover {
    background-color: rgb(17, 154, 204);
}

#blockedMenuUi button:active {
    background-color: rgb(62, 203, 255);
}

#blockedMenuUi ul {
    background-color: var(--uiInputBoxBackgroundColor);
    font-size: 14px;
    padding: 5px 5px 0px 0px;
    margin-inline: 0px;
    margin: 0;
    width: 100%;
    min-height: 34px;
    max-height: 92px;
    overflow-y: auto;
}

#blockedMenuUi li {
    line-height: var(--lineHeight);
    border-radius: var(--borderRadius);
    display: inline-block;
    padding: 0 5px;
    margin-bottom: 5px;
    margin-left: 5px;
    vertical-align: middle;
    background-color: var(--uiButtonColor);
}


#blockedMenuUi li button {
    width: 20px;
    margin: 0px;
    padding: 0 0 3px 0;
    font-size: 24px;
    line-height: 18px;
    border: 0px;
}

#blockedMenuUi li button:hover {
    background-color: var(--uiButtonColor);
    color: rgb(221, 221, 221);
}

#blockedMenuUi li button:active {
    background-color: var(--uiButtonColor);
    color: var(--uiButtonColor);
}

#blockedMenuUi textarea {
    background-color: var(--uiInputBoxBackgroundColor);
    font-size: 14px;
    padding: 0 5px;
    width: 100%;
    resize: none;
}

#menuButtonContainer {
    position: sticky;
    right: 0;
    bottom: 0;
    width: 100%;
    background-color: var(--uiBackgroundColor);
    margin-top: -10px;
}

#menuButtonContainer button {
    line-height: var(--lineHeight);
    border-radius: var(--borderRadius);
    font-size: 16px;
    border: 0;
    padding: 0;
    margin-top: 10px;
    margin-bottom: 10px;
    margin-left: 10px;
    height: 45px;
    width: 45px;
    vertical-align: middle;
    background-color: var(--uiButtonColor);
}


/* 提示框样式 */
#blockedMenuPrompt {
    position: fixed;
    bottom: calc(6vh - 37px);
    right: calc(2vw + 7px);
    z-index: 1006; /* 高于菜单的z-index */
    line-height: 30px;
    border-radius: var(--borderRadius);
    padding: 0 15px;
    margin: 0;
    height: 30px;
    vertical-align: middle;
    text-align: center;
    background-color: var(--uiInputBoxBackgroundColor);
    transition: opacity 0.5s ease;
    pointer-events: none; /* 防止阻挡点击操作 */
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}

/* 支付宝微信二维码 */
#alipayWeChatQrCode {
    color: white;
    background-color: black;
    padding: 10px;
    position: fixed;
    top: 52%;
    left: 16%;
    transform: translate(0%, -50%);
}

/* 修正隐藏元素后导致的对齐问题 */
@media (min-width: 2060px),
       (min-width: 1560px) and (max-width: 2059.9px),
       (min-width: 1400px) and (max-width: 1559.9px) {
    .recommended-container_floor-aside .container>*:nth-of-type(n + 8),
    .recommended-container_floor-aside .container.is-version8>*:nth-of-type(n + 13) {
        margin-top: 0;
    }
}

/* 修正隐藏元素后导致的对齐问题 */
@media (min-width: 1300px) and (max-width: 1399.9px),
       (max-width: 1139.9px) {
    .recommended-container_floor-aside .container>*:nth-of-type(n + 6),
    .recommended-container_floor-aside .container.is-version8>*:nth-of-type(n + 13) {
        margin-top: 0;
    }
}

/* 隐藏广告 */
.hideAD { 
    display: none !important; 
}

`);

// 菜单UI的HTML
let menuUiHTML = `

<div id="blockedMenuUi">
    <div id="menuTitle">Bilibili按标签、标题、时长、UP主屏蔽视频 v1.5.0</div>

    <div id="menuOptionsList">
        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="不需要API，网页上直接有标题信息"><input type="checkbox" v-model="menuUiSettings.blockedTitle_Switch" />按标题屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedTitle_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedTitle_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedTitle_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedTitle_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedTitle_Array)">×</button>
                </li>
            </ul>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="大部分情况也是可以在网页上直接拿到"><input type="checkbox" v-model="menuUiSettings.blockedNameOrUid_Switch" />按UP名称或Uid屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedNameOrUid_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedNameOrUid_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedNameOrUid_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedNameOrUid_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedNameOrUid_Array)">×</button>
                </li>
            </ul>
        </div>




        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="标签API，要注意有一些标签可能是分区"><input type="checkbox" v-model="menuUiSettings.blockedTag_Switch" />按标签屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedTag_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedTag_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedTag_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedTag_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedTag_Array)">×</button>
                </li>
            </ul>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="标签API，视频包含一对指定标签时才会生效，
专门用来屏蔽引战视频，例如：原神|鸣潮
这就看不到所有同时带“原神”“鸣潮”两个标签的视频。
要注意有一些标签可能是分区"><input type="checkbox" v-model="menuUiSettings.doubleBlockedTag_Switch" />按双重标签屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.doubleBlockedTag_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder='多项输入请用英文逗号间隔(以"A标签|B标签"格式添加)' spellcheck="false"
                v-model="tempInputValue.doubleBlockedTag_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'doubleBlockedTag_Array' )">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.doubleBlockedTag_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.doubleBlockedTag_Array)">×</button>
                </li>
            </ul>
        </div>


        <div class="menuOptions">
            <label title="视频API，是拿到视频的充电视频标记后判断的"><input type="checkbox" v-model="menuUiSettings.blockedChargingExclusive_Switch" />屏蔽充电专属的视频(?)</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，是拿到视频的收藏数和投币数后计算出比例后判断的，
简单来说，它可以一定程度上判断这个视频是不是刷数据的低质视频。
高质量的原创视频，收藏/投币的比，一般都不会高于5，
小于1反而是常态，高于10的有高概率是刷数据的视频。
具体的原理，请查看 v1.3.0 更新日志中的三个链接。
(只会处理播放数5000+、收藏数50+、发布时间2小时+的视频)
！！！对教程类视频可能会有严重误伤！！！"><input type="checkbox"
                        v-model="menuUiSettings.blockedAboveFavoriteCoinRatio_Switch" />屏蔽高于此收藏/投币比的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedAboveFavoriteCoinRatio" />
            <label></label>
        </div>

        <div class="menuOptions">
            <label title="视频API，是拿到视频的分辨率后判断的"><input type="checkbox" v-model="menuUiSettings.blockedPortraitVideo_Switch" />屏蔽竖屏视频(?)</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，是拿到视频的时长后判断的"><input type="checkbox" v-model="menuUiSettings.blockedShortDuration_Switch" />屏蔽低于此时长的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedShortDuration" />
            <label>秒</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，是拿到视频的播放量后判断的"><input type="checkbox"
                        v-model="menuUiSettings.blockedBelowVideoViews_Switch" />屏蔽低于此播放量的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedBelowVideoViews" />
            <label>次</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，是拿到视频的播放量和点赞数后判断的
意义不大，推荐使用 收藏/投币比 屏蔽"><input type="checkbox"
                        v-model="menuUiSettings.blockedBelowLikesRate_Switch" />屏蔽低于此点赞率的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedBelowLikesRate" />
            <label>%</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，是拿到视频的播放量和投币数后判断的
意义不大，推荐使用 收藏/投币比 屏蔽"><input type="checkbox"
                        v-model="menuUiSettings.blockedBelowCoinRate_Switch" />屏蔽低于此投币率的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedBelowCoinRate" />
            <label>%</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="视频API，现在视频的分区可能不是很好确定名字，可以看日志来判断"><input type="checkbox" v-model="menuUiSettings.blockedVideoPartitions_Switch" />按视频分区屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedVideoPartitions_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedVideoPartitions_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedVideoPartitions_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedVideoPartitions_Array">
                    {{getDisplayText(value, index)}}<button
                        @click="delArrayButton(index, menuUiSettings.blockedVideoPartitions_Array)">×</button>
                </li>
            </ul>
        </div>



        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="UP主API，是拿到UP主的等级信息后判断的"><input type="checkbox" v-model="menuUiSettings.blockedBelowUpLevel_Switch" />屏蔽低于此UP主等级的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedBelowUpLevel" />
            <label>级</label>
        </div>


        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="UP主API，是拿到UP主的等粉丝数后判断的"><input type="checkbox" v-model="menuUiSettings.blockedBelowUpFans_Switch" />屏蔽低于此UP主粉丝数的视频(?)</label>
            </div>
            <input type="number" spellcheck="false" v-model="menuUiSettings.blockedBelowUpFans" />
            <label>人</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="UP主API，是拿到UP主的简介后判断的"><input type="checkbox" v-model="menuUiSettings.blockedUpSigns_Switch" />按UP主简介屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedUpSigns_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedUpSigns_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedUpSigns_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedUpSigns_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedUpSigns_Array)">×</button>
                </li>
            </ul>
        </div>



        <div class="menuOptions">
            <label title="评论API，极易请求过多导致拒绝"><input type="checkbox"
                    v-model="menuUiSettings.blockedFilteredCommentsVideo_Switch" />屏蔽精选评论的视频(?)</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="评论API，极易请求过多导致拒绝"><input type="checkbox" v-model="menuUiSettings.blockedTopComment_Switch" />按置顶评论屏蔽视频(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedTopComment_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder="多项输入请用英文逗号间隔" spellcheck="false"
                v-model="tempInputValue.blockedTopComment_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedTopComment_Array')">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedTopComment_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedTopComment_Array)">×</button>
                </li>
            </ul>
        </div>



        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="白名单，在最后进行的判断，有最高的优先级"><input type="checkbox"
                        v-model="menuUiSettings.whitelistNameOrUid_Switch" />按UP名称或Uid避免屏蔽视频(?)</label>
            </div>

            <input type="text" placeholder='多项输入请用英文逗号间隔' spellcheck="false"
                v-model="tempInputValue.whitelistNameOrUid_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'whitelistNameOrUid_Array' )">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.whitelistNameOrUid_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.whitelistNameOrUid_Array)">×</button>
                </li>
            </ul>
        </div>

        
        <div class="menuOptions">
            <label title="直接隐藏所有的热搜项"><input type="checkbox"
                    v-model="menuUiSettings.hideTrending_Switch" />隐藏搜索框的热搜内容(?)</label>
        </div>

        <div class="menuOptions">
            <label title="不用自己重新填了，直接按你有的标题屏蔽项来屏蔽热搜项"><input type="checkbox"
                    v-model="menuUiSettings.blockedTrendingItemByTitleTag_Switch" />按已有的标题项屏蔽热搜项(?)</label>
        </div>

        <div class="menuOptions">
            <div class="titleLabelLeft">
                <label title="类似标题的用法，感觉不是很有必须单独做出来"><input type="checkbox"
                        v-model="menuUiSettings.blockedTrendingItem_Switch" />按关键字屏蔽热搜项(?)</label>
            </div>

            <div class="titleLabelRight">
                <label title="正则是什么可以问AI，你也可以理解成模糊匹配"><input type="checkbox" v-model="menuUiSettings.blockedTrendingItem_UseRegular" />启用正则(?)</label>
            </div>

            <input type="text" placeholder='多项输入请用英文逗号间隔' spellcheck="false"
                v-model="tempInputValue.blockedTrendingItem_Array" /><button
                @click="addArrayButton(tempInputValue, menuUiSettings, 'blockedTrendingItem_Array' )">添加</button>

            <ul>
                <li v-for="(value, index) in menuUiSettings.blockedTrendingItem_Array">
                    {{getDisplayText(value, index)}}<button @click="delArrayButton(index, menuUiSettings.blockedTrendingItem_Array)">×</button>
                </li>
            </ul>
        </div>



        <div class="menuOptions">
            <label title="基本就是去各种广告、去直播、去综艺、去国漫、去搜索页推广之类的非投稿视频内容"><input type="checkbox"
                    v-model="menuUiSettings.hideNonVideoElements_Switch" />隐藏首页等页面的非视频元素(?)</label>
        </div>

        <div class="menuOptions">
            <label title="防止你连屏蔽词都恶心"><input type="checkbox" v-model="menuUiSettings.blockedOverlayOnlyDisplaysType_Switch" />屏蔽叠加层的提示只显示类型(?)</label>
        </div>

        <div class="menuOptions">
            <label title="我基本不用这个，为了方便判断屏蔽效果和范围"><input type="checkbox" v-model="menuUiSettings.hideVideoMode_Switch" />隐藏视频而不是使用叠加层覆盖(?)</label>
        </div>

        <div class="menuOptions">
            <label title="启用后，菜单中的屏蔽词将显示为'屏蔽词1'、'屏蔽词2'等，不影响实际屏蔽功能和导入导出"><input type="checkbox" v-model="menuUiSettings.hideBlockedWordsInMenu_Switch" />隐藏菜单中的屏蔽词(?)</label>
        </div>

        <div class="menuOptions">
            <label title="你可以看到一堆的报错！"><input type="checkbox" v-model="menuUiSettings.consoleOutputLog_Switch" />控制台输出日志开关(?)</label>
        </div>

    </div>

    <div id="menuButtonContainer">
        <button @click="refreshButton()">读取</button>
        <button @click="saveButton()">保存</button>
        <button @click="closeButton()">关闭</button>
        <button @click="exportButton()">导出</button>
        <button @click="importButton()">导入</button>
        <button @click="authorButton()">作者</button>
        <button @click="supportButton()">赞助</button>
        <button @click="toggleOverlayButton()" style="font-size: 12px; line-height: 16px;">{{tempInputValue.overlayVisible ? '关闭' : '显示'}}<br>叠加层</button>

    <div id="alipayWeChatQrCode" v-show="tempInputValue.QrCode_Switch">
        <label>感谢赞助，二维码暂停使用，即将跳转到爱发电</label>
    </div>

    <!-- 添加提示框 -->
    <div id="blockedMenuPrompt" 
        :style="{ opacity: tempInputValue.promptText_Opacity }"
        v-show="tempInputValue.promptText_Switch">
        {{tempInputValue.promptText}}
    </div>

</div>

`;

// 菜单UI
function blockedMenuUi() {
    // 检查页面中是否已经存在这个元素
    if (!document.getElementById("blockedMenuUi")) {
        // 如果不存在，将菜单弹窗添加到页面
        // 创建Div作为菜单容器
        let menuUi = document.createElement("div");
        menuUi.innerHTML = menuUiHTML;
        document.body.appendChild(menuUi);
    } else {
        console.log("菜单 #blockedMenuUi 已存在");
        return;
    }

    // 让油猴脚本的Vue代码能网页中正常工作。
    unsafeWindow.Vue = Vue;

    const { createApp, reactive, toRaw } = Vue;

    createApp({
        render: __biliBlockRender,
        setup() {
            // 设置选项数据
            const menuUiSettings = reactive({});

            // 临时存储的各数组对应的输入值
            const tempInputValue = reactive({
                blockedTitle_Array: "",
                blockedNameOrUid_Array: "",
                blockedVideoPartitions_Array: "",
                blockedTag_Array: "",
                doubleBlockedTag_Array: "",
                blockedTopComment_Array: "",
                blockedUpSigns_Array: "",
                whitelistNameOrUid_Array: "",
                blockedTrendingItem_Array: "",
                // 临时提示文本
                promptText_Switch: true,
                promptText_Opacity: 0,
                promptText: "",
                // 二维码显示开关
                QrCode_Switch: false,
                // 叠加层可见状态（临时，不保存）
                overlayVisible: true,
            });

            // 显示临时提示文本
            function showPromptText(text) {
                // tempInputValue.promptText_Switch = true; // 显示 label 元素
                tempInputValue.promptText_Opacity = 1;
                tempInputValue.promptText = text;
                // 1.5秒后隐藏 label 元素
                setTimeout(() => {
                    // tempInputValue.promptText_Switch = false;
                    tempInputValue.promptText_Opacity = 0;
                }, 1500);
            }

            // 添加数组项目
            const addArrayButton = (tempInputValue, menuUiSettings, keyName) => {
                // 确保 menuUiSettings[keyName] 是一个数组
                if (!Array.isArray(menuUiSettings[keyName])) {
                    menuUiSettings[keyName] = [];
                }
                // 双重标签的特殊处理 判断是否为空
                if (keyName == "doubleBlockedTag_Array" && tempInputValue[keyName].trim()) {
                    // 使用 split 按逗号分隔，然后映射去除每个标签的首尾空白
                    const items = tempInputValue[keyName]
                        .split(",")
                        .map((item) => item.split("|").map((str) => str.trim()))
                        .filter((subArray) => subArray.length === 2 && subArray.every((str) => str !== ""));

                    items.forEach((secondSplitItem) => {
                        // 将两个标签重新组合成一个字符串，并添加到设置数据中
                        const formattedItem = secondSplitItem.join("|");
                        menuUiSettings[keyName].push(formattedItem);
                    });

                    // 清空输入框内容
                    tempInputValue[keyName] = "";

                    return;
                }

                // 判断是否为空
                if (tempInputValue[keyName].trim()) {
                    // 用逗号分隔值并去除每项的空格后添加到数组
                    const items = tempInputValue[keyName].split(",").map((item) => item.trim());

                    menuUiSettings[keyName].push(...items);

                    // 清空输入框内容
                    tempInputValue[keyName] = "";
                }
            };

            //删除数组项目
            const delArrayButton = (index, array) => {
                //splice(要删除元素的索引位置, 要删除的元素数量)
                array.splice(index, 1);
            };

            // 获取显示文本（隐藏屏蔽词功能）
            const getDisplayText = (value, index) => {
                if (menuUiSettings.hideBlockedWordsInMenu_Switch) {
                    return `屏蔽词${index + 1}`;
                }
                return value;
            };

            // 读取按钮 深拷贝函数，递归处理嵌套对象，普通对象 to 普通对象/响应式对象
            function deepCopy(source, target) {
                for (let key in source) {
                    if (typeof source[key] === "object" && source[key] !== null) {
                        target[key] = Array.isArray(source[key]) ? [] : {}; // 根据类型创建空对象或数组
                        deepCopy(source[key], target[key]); // 递归拷贝子对象
                    } else {
                        target[key] = source[key]; // 复制基本类型和函数等
                    }
                }
            }

            // 读取按钮
            const refreshButton = () => {
                // 使用 deepCopy 函数进行深拷贝
                deepCopy(blockedParameter, menuUiSettings);

                // 读取叠加层的实际显示状态
                const firstOverlay = document.querySelector("div.blockedOverlay");
                if (firstOverlay) {
                    // 如果存在叠加层，根据其display状态来设置overlayVisible
                    tempInputValue.overlayVisible = firstOverlay.style.display !== "none";
                } else {
                    // 如果不存在叠加层，默认为可见状态
                    tempInputValue.overlayVisible = true;
                }

                showPromptText("读取数据");
            };

            // 保存按钮 深拷贝函数，递归处理响应式对象，响应式对象 to 普通对象
            function deepCopyReactiveObject(reactiveObj, targetObj) {
                for (let key in reactiveObj) {
                    const rawValue = toRaw(reactiveObj[key]); // 获取属性的原始值

                    if (typeof rawValue === "object" && rawValue !== null) {
                        targetObj[key] = Array.isArray(rawValue) ? [] : {}; // 根据类型创建空对象或数组
                        deepCopyReactiveObject(rawValue, targetObj[key]); // 递归处理嵌套的响应式子对象
                    } else {
                        targetObj[key] = rawValue; // 复制基本类型和函数等
                    }
                }
            }

            // 保存按钮
            const saveButton = () => {
                // 将响应式对象深拷贝到普通对象 blockedParameter
                deepCopyReactiveObject(menuUiSettings, blockedParameter);

                // 将全局屏蔽参数对象变量 blockedParameter 保存到油猴扩展存储中
                GM_setValue("GM_blockedParameter", blockedParameter);

                showPromptText("保存数据");

                // 触发一次主函数，以立刻生效
                FuckYouBilibiliRecommendationSystem();
            };

            // 关闭按钮
            const closeButton = () => {
                // 获取需要删除的元素
                let elementToRemove = document.getElementById("blockedMenuUi");

                // 确保元素存在再进行删除操作
                if (elementToRemove) {
                    // 先获取父元素
                    let parentElement = elementToRemove.parentNode;

                    // 在父元素删除指定的元素
                    parentElement.removeChild(elementToRemove);
                }
            };

            // 导出设置
            const exportButton = () => {
                try {
                    const rawSettings = toRaw(menuUiSettings);
                    const jsonString = JSON.stringify(rawSettings, null, 2);
                    const blob = new Blob([jsonString], { type: "application/json" });
                    const url = URL.createObjectURL(blob);

                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `Bilibili_blocked_videos_by_tags_Config_${formatTimestamp({ separator: "-_-" })}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);

                    showPromptText("设置导出成功");
                } catch (error) {
                    showPromptText("导出失败");
                    console.error("导出设置时出错:", error);
                }
            };

            // 导入设置
            const importButton = () => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "application/json";

                input.onchange = async (event) => {
                    const file = event.target.files[0];
                    if (!file) return;

                    try {
                        // 读取文件内容
                        const fileContent = await new Promise((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = (e) => resolve(e.target.result);
                            reader.onerror = (e) => reject(e.target.error);
                            reader.readAsText(file);
                        });

                        // 解析和验证数据
                        const importedData = JSON.parse(fileContent);
                        if (!validateSettings(importedData)) {
                            throw new Error("无效的配置文件");
                        }

                        // 合并到当前设置（不自动保存）
                        mergeSettings(importedData, menuUiSettings);
                        showPromptText("设置已加载，请手动保存");
                    } catch (error) {
                        showPromptText("导入失败: 文件格式错误");
                        console.error("导入设置时出错:", error);
                    }
                };

                input.click();
            };

            // 新增验证方法
            function validateSettings(settings) {
                return ["blockedTitle_Switch", "blockedNameOrUid_Switch", "blockedTag_Switch"].some((key) =>
                    settings.hasOwnProperty(key)
                );
            }

            // 新增合并方法（保持响应式）
            function mergeSettings(source, target) {
                Object.keys(source).forEach((key) => {
                    if (Array.isArray(source[key])) {
                        target[key] = [...source[key]]; // 数组替换
                    } else if (typeof source[key] === "object") {
                        Object.assign(target[key], source[key]); // 对象合并
                    } else {
                        target[key] = source[key]; // 基本类型
                    }
                });
            }

            // 作者主页
            const authorButton = () => {
                setTimeout(() => {
                    window.open("https://space.bilibili.com/351422438", "_blank");
                }, 1000);
                showPromptText("欢迎关注！");
            };

            // 赞助作者
            const supportButton = () => {
                if (!tempInputValue.QrCode_Switch) {
                    setTimeout(() => {
                        window.open("https://afdian.com/a/tjxgame", "_blank");
                    }, 1000);
                    tempInputValue.QrCode_Switch = true;
                } else {
                    tempInputValue.QrCode_Switch = false;
                }

                showPromptText("感谢老板！");
            };

            // 切换叠加层可见性
            const toggleOverlayButton = () => {
                tempInputValue.overlayVisible = !tempInputValue.overlayVisible;

                // 获取所有屏蔽叠加层元素
                const overlays = document.querySelectorAll("div.blockedOverlay");

                if (tempInputValue.overlayVisible) {
                    // 显示叠加层
                    overlays.forEach((el) => {
                        el.style.display = "flex";
                    });
                    showPromptText("叠加层已显示");
                } else {
                    // 隐藏叠加层
                    overlays.forEach((el) => {
                        el.style.display = "none";
                    });
                    showPromptText("叠加层已隐藏");
                }
            };

            // 打开菜单时，先加载一次数据
            refreshButton();

            return {
                menuUiSettings,
                tempInputValue,
                addArrayButton,
                delArrayButton,
                getDisplayText,
                refreshButton,
                saveButton,
                closeButton,
                exportButton,
                importButton,
                supportButton,
                authorButton,
                toggleOverlayButton,
            };
        },
    }).mount("#blockedMenuUi");
}

// 在油猴扩展中添加脚本菜单选项
GM_registerMenuCommand("屏蔽参数面板", blockedMenuUi);

// -----------------------逻辑处理部分--------------------------

// 视频的详细信息对象，以videoBv为键, 用于同窗口内的缓存查询
let videoInfoDict = {};

// 视频的UP信息对象，以upUid为键, 用于短时间内的缓存查询
let videoUpInfoDict = {};

// 上次输出的视频详细信息对象，用于控制台判断是否输出日志
let lastConsoleVideoInfoDict = {};

// videoInfoDict 的参考内容结构
// videoInfoDict = {
//     BV12i4y1e73B: {
//         videoLink: "https://www.bilibili.com/video/BV12i4y1e73B/",
//         videoTitle: "B站按 标签 标题 时长 UP主来屏蔽视频 油猴插件【tjxgame】",
//         videoUpName: "tjxgame",
//         videoUpUid: 351422438,
//         videoPartitions: "软件应用",
//         videoTags: [
//             "科技2023年终总结",
//             "视频",
//             "教程",
//             "tjxwork",
//             "软件分享",
//             "插件",
//             "标签",
//             "屏蔽",
//             "油猴",
//             "tjxgame",
//             "2023热门年度盘点",
//         ],
//         topComment : "大更新，新视频！\nhttps://www.bilibili.com/video/BV1WJ4m1u79n/\n\nv1.0.0 菜单UI使用Vue3重构，现在不用担心缩放问题挡住UI了，界面更加现代化；\n改进了判断逻辑，现在可以使用白名单来避免误杀关注的UP了；\n新增功能：视频分区屏蔽、播放量屏蔽、点赞率屏蔽、竖屏视频屏蔽、UP主名称正则屏蔽、隐藏非视频元素、白名单避免屏蔽指定UP。"
//         whiteListTargets: true,
//         videoDuration: 259,
//         videoView: 9067,
//         videoLike: 507,
//         videoLikesRate: "5.59",
//         videoResolution: {
//             width: 3840,
//             height: 2160,
//         },
//         videoChargingExclusive : false
//         filteredComments: false,
//         blockedTarget: true,
//         triggeredBlockedRules: [
//             "屏蔽短时长视频: 259秒",
//             "屏蔽低播放量: 9067次",
//             "屏蔽低点赞率: 5.59%",
//             "屏蔽标题: tjxgame",
//             "屏蔽UP: tjxgame",
//             "屏蔽分区: 软件应用",
//             "屏蔽标签: 标签",
//             "屏蔽双重标签: 油猴,插件",
//         ],
//         lastVideoInfoApiRequestTime: "2024-06-21T09:17:10.389Z",
//         lastVideoTagApiRequestTime: "2024-06-21T09:17:10.389Z",
//         lastVideoCommentsApiRequestTime: "2024-06-21T09:17:10.389Z",
//     },
// };

// 格式化时间（又造垃圾小轮子……）
function formatTimestamp({
    date = true,
    time = true,
    milliseconds = false,
    separator = "-_:.",
    onlyDate = false,
    onlyTime = false,
} = {}) {
    // 当前时间
    currentTime = new Date();

    // 时间单位补零
    const pad = (n, length = 2) => n.toString().padStart(length, "0");

    // 日期
    const year = currentTime.getFullYear();
    const month = pad(currentTime.getMonth() + 1);
    const day = pad(currentTime.getDate());
    let concatDate = [year, month, day];

    // 时间
    const hours = pad(currentTime.getHours());
    const minutes = pad(currentTime.getMinutes());
    const seconds = pad(currentTime.getSeconds());
    let concatTime = [hours, minutes, seconds];

    // 毫秒
    const millis = pad(currentTime.getMilliseconds(), 3);

    let outputTime = "";

    // 只输出日期
    if (onlyDate) {
        date = true;
        time = false;
    }

    // 只输出时间
    if (onlyTime) {
        date = false;
        time = true;
    }

    // 有日期 有时间 分隔符没3 2025_04_24_15_22_02
    if (date === true && time === true && separator.length < 3) {
        outputTime = concatDate.join(separator[0]) + separator[0] + concatTime.join(separator[0]);
    }

    // 有日期 有时间 分隔符有3 2025-04-24_15:21:30
    if (date === true && time === true && separator.length >= 3) {
        outputTime = concatDate.join(separator[0]) + separator[1] + concatTime.join(separator[2]);
    }

    // onlyDate 只输出日期
    if (date === true && time === false) {
        outputTime = concatDate.join(separator[0]);
    }

    // onlyTime 只输出时间
    if (date === false && time === true) {
        // 分隔符小于3
        if (separator.length < 3) {
            outputTime = concatTime.join(separator[0]);
        } else {
            outputTime = concatTime.join(separator[2]);
        }
    }

    // 加毫秒
    if (milliseconds) {
        // 分隔符小于3 2025_04_24_15_22_02_000
        if (separator.length < 3) {
            outputTime = outputTime + separator[0] + millis;
        }
        // 分隔符等于3 2025-04-24_15:21:30:000
        else if (separator.length === 3) {
            outputTime = outputTime + separator[2] + millis;
        }
        // 分隔符大于3 2025-04-24_15:21:30.000
        else {
            outputTime = outputTime + separator[3] + millis;
        }
    }

    return outputTime;
}

// 日志输出，根据 consoleOutputLog_Switch 标志来决定是否输出日志
function consoleLogOutput(...args) {
    // 启用控制台日志输出
    if (blockedParameter.consoleOutputLog_Switch) {
        // 将时间信息添加到日志消息中
        let logTime = formatTimestamp({ onlyTime: true, milliseconds: true });

        // 合并时间信息和 args 成为一个数组
        let logArray = [logTime, ...args];
        console.log(...logArray);
    }
}

// 简单对比对象是否不同
function objectDifferent(obj1, obj2) {
    if (Object.keys(obj1).length !== Object.keys(obj2).length) {
        return true;
    }
    for (const key in obj1) {
        if (obj1[key] !== obj2[key]) {
            return true;
        }
    }
    return false;
}

const videoCardSelector = "div.bili-video-card, div.video-page-card-small, li.bili-rank-list-video__item, div.video-card, li.rank-item, div.video-card-reco, div.video-card-common, div.rank-wrap";
const playerPromotionSelector = "#slide_ad,.ad-report,.video-page-game-card-small,.video-page-special-card-small,.video-page-operator-card-small,.pop-live-small-mode,.activity-m-v1,.video-card-ad-small";

// 获取视频元素
function getVideoElements() {
    // // 获取所有有可能是视频元素的标签 （BewlyBewly插件的首页特殊处理）
    // let bewlyBewly = document.getElementById("bewly");
    // if (bewlyBewly) {

    //     // BewlyBewly插件使用shadowDOM，要在shadowDOM下面找元素
    //     let shadowRoot = bewlyBewly.shadowRoot;
    //     videoElements = shadowRoot.querySelectorAll("div.video-card.group");

    //     // 过滤掉没有包含a标签的元素
    //     videoElements = Array.from(videoElements).filter((element) => element.querySelector("a"));

    //     // 返回处理后的结果
    //     return videoElements;
    // }
    // BewlyBewly 更新后失效……

    // 获取所有有可能是视频元素的标签
    let videoElements = document.querySelectorAll(
        // div.bili-video-card 首页(https://www.bilibili.com/)、分区首页(https://www.bilibili.com/v/*)、搜索页面(https://search.bilibili.com/*)
        // div.video-page-card-small 播放页右侧推荐(https://www.bilibili.com/video/BV****)
        // li.bili-rank-list-video__item 分区首页-子分区右侧热门(https://www.bilibili.com/v/*)
        // div.video-card 综合热门(https://www.bilibili.com/v/popular/all) 、每周必看(https://www.bilibili.com/v/popular/weekly) 、入站必刷(https://www.bilibili.com/v/popular/history)
        // li.rank-item 排行榜(https://www.bilibili.com/v/popular/rank/all)
        // div.video-card-reco 旧版首页推送(https://www.bilibili.com/)
        // div.video-card-common 旧版首页分区(https://www.bilibili.com/)
        // div.rank-wrap 旧版首页分区右侧排行(https://www.bilibili.com/)
        videoCardSelector
    );

    // 过滤掉没有包含a标签的元素
    videoElements = Array.from(videoElements).filter((element) => element.querySelector("a"));

    // 判断是否存在旧版首页的顶部推荐条，为空的情况下再进行剔除广告元素，因为旧版首页的顶部推荐条，和新版的广告元素的类值一样……
    if (document.querySelector("div.recommend-container__2-line") == null) {
        // 过滤掉 CSS类刚好为 'bili-video-card is-rcmd' 的元素，因为是广告。
        videoElements = Array.from(videoElements).filter(
            (element) => element.classList.value !== "bili-video-card is-rcmd"
        );
    }

    // 返回处理后的结果
    return videoElements;
}

// 判断是否为已经屏蔽处理过的视频元素（延迟处理中）
function isAlreadyBlockedChildElement(videoElement) {
    // // 确认是否为已经修改 元素已隐藏 跳过
    // if (videoElement.style.display == "none") {
    //     // consoleLogOutput(operationInfo, "元素已隐藏 跳过剩下主函数步骤");
    //     return true;
    // }

    // 确认是否为已经修改 元素已透明 延迟处理中 跳过
    if (videoElement.style.filter == "blur(5px)") {
        // consoleLogOutput(operationInfo, "元素已透明 延迟处理中 跳过剩下主函数步骤");
        return true;
    }

    // // 获取子元素，以确认是否为已经修改
    // if (videoElement.firstElementChild.className == "blockedOverlay") {
    //     // consoleLogOutput(videoElement, "获取子元素，确认是已屏蔽处理过，跳过剩下主函数步骤");
    //     return true;
    // }
}

// 标记为屏蔽目标，并记录命中的规则
function markAsBlockedTarget(videoBv, blockedType, blockedItem) {
    // 将该 Bv号 标记为屏蔽目标
    videoInfoDict[videoBv].blockedTarget = true;

    // 确保 videoInfoDict[videoBv].triggeredBlockedRules 已定义为数组
    if (!videoInfoDict[videoBv].triggeredBlockedRules) {
        videoInfoDict[videoBv].triggeredBlockedRules = [];
    }

    let blockedRulesItem;

    // 屏蔽叠加层的提示只显示类型而不显示命中项
    if (blockedParameter.blockedOverlayOnlyDisplaysType_Switch) {
        blockedRulesItem = blockedType;
    } else {
        blockedRulesItem = blockedType + ": " + blockedItem;
    }

    // 检查是否已经这条记录
    if (!videoInfoDict[videoBv].triggeredBlockedRules.includes(blockedRulesItem)) {
        // 将触发屏蔽的原因添加到 videoInfoDict[videoBv].triggeredBlockedRules
        videoInfoDict[videoBv].triggeredBlockedRules.push(blockedRulesItem);
    }
}

// 网页获取视频元素的Bv号和标题
function getBvAndTitle(videoElement) {
    // 从视频元素中获取所有a标签链接
    const videoLinkElements = videoElement.querySelectorAll("a");

    // Bv号
    let videoBv;

    // Av号转Bv号，用于兼容 bv2av (https://greasyfork.org/zh-CN/scripts/398535)，代码来源：https://socialsisteryi.github.io/bilibili-API-collect/docs/misc/bvid_desc.html#bv-av%E7%AE%97%E6%B3%95
    function av2bv(aid) {
        const XOR_CODE = 23442827791579n;
        const MASK_CODE = 2251799813685247n;
        const MAX_AID = 1n << 51n;
        const BASE = 58n;
        const data = "FcwAPNKTMug3GV5Lj7EJnHpWsx4tb8haYeviqBz6rkCy12mUSDQX9RdoZf";
        const bytes = ["B", "V", "1", "0", "0", "0", "0", "0", "0", "0", "0", "0"];
        let bvIndex = bytes.length - 1;
        let tmp = (MAX_AID | BigInt(aid)) ^ XOR_CODE;
        while (tmp > 0) {
            bytes[bvIndex] = data[Number(tmp % BigInt(BASE))];
            tmp = tmp / BASE;
            bvIndex -= 1;
        }
        [bytes[3], bytes[9]] = [bytes[9], bytes[3]];
        [bytes[4], bytes[7]] = [bytes[7], bytes[4]];
        return bytes.join("");
    }

    // 循环处理所有a标签链接
    for (let videoLinkElement of videoLinkElements) {
        // 已经有Bv号不需要继续了，跳过
        if (videoBv) {
            continue;
        }

        // 处理排行榜的多链接特殊情况，符合就跳过
        if (videoLinkElement.className == "other-link") {
            continue;
        }

        // 获取的链接，如果是Av链接的格式
        let videoAvTemp = videoLinkElement.href.match(/\/(av)(\d+)/);
        if (videoAvTemp) {
            // 从链接中获取Av号 转为 Bv号
            videoBv = av2bv(videoAvTemp[2]);
        }

        // 获取的链接，如果是Bv链接的格式
        let videoBvTemp = videoLinkElement.href.match(/\/(BV\w+)/);
        if (videoBvTemp) {
            // 从链接中获取到 视频Bv号
            videoBv = videoBvTemp[1];
        }

        // 没拿Bv号不需要继续了，跳过
        if (!videoBv) {
            continue;
        }

        // 确保 videoInfoDict[videoBv] 已定义
        if (!videoInfoDict[videoBv]) {
            videoInfoDict[videoBv] = {};
        }

        // 视频链接
        videoInfoDict[videoBv].videoLink = videoLinkElement.href;
    }

    // 没有拿到Bv号，提前结束
    if (!videoBv) {
        // consoleLogOutput(videoElement, "getBvAndTitle() 没有拿到Bv号 提前结束 跳过剩下主函数步骤");
        return false;
    }

    // 视频标题 , 从视频元素中获取第一个带 title 属性且不为 span 的标签
    videoInfoDict[videoBv].videoTitle = videoElement.querySelector("[title]:not(span)").title;

    return videoBv;
}

// 处理匹配的屏蔽标题
function handleBlockedTitle(videoBv) {
    // 判断是否拿到视频标题
    if (!videoInfoDict[videoBv].videoTitle) {
        return;
    }

    // 记录触发的规则内容
    // let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.blockedTitle_UseRegular) {
        // 使用 屏蔽标题数组 与 视频标题 进行匹配
        const blockedTitleHitItem = blockedParameter.blockedTitle_Array.find((blockedTitleItem) => {
            // 正则化屏蔽标题
            const blockedTitleRegEx = new RegExp(blockedTitleItem);
            // 判断 正则化的屏蔽标题 是否匹配 视频标题
            if (blockedTitleRegEx.test(videoInfoDict[videoBv].videoTitle)) {
                // blockedRulesItemText = videoInfoDict[videoBv].videoTitle;
                return true;
            }
        });

        if (blockedTitleHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按标题屏蔽", blockedTitleHitItem);
        }
    } else {
        // 使用 屏蔽标题数组 与 视频标题 进行匹配
        const blockedTitleHitItem = blockedParameter.blockedTitle_Array.find((blockedTitleItem) => {
            // 判断 屏蔽标题 是否匹配 视频标题
            if (blockedTitleItem === videoInfoDict[videoBv].videoTitle) {
                // blockedRulesItemText = videoInfoDict[videoBv].videoTitle;
                return true;
            }
        });

        if (blockedTitleHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按标题屏蔽", blockedTitleHitItem);
        }
    }
}

// 网页获取视频UP名和UpUid (已经有API获取为什么还要网页获取？因为快……)
function getNameAndUid(videoElement, videoBv) {
    // 如果已经有 BV号 对应的 Up主名称 Up主Uid 记录，跳过
    if (videoInfoDict[videoBv].videoUpName && videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    // 从视频元素中获取所有a标签链接
    const videoLinkElements = videoElement.querySelectorAll("a");

    // 循环处理所有a标签链接
    for (let videoLinkElement of videoLinkElements) {
        // 获取的链接，如果与 Uid 的链接格式匹配的话
        const uidLink = videoLinkElement.href.match(/space\.bilibili\.com\/(\d+)/);
        if (uidLink) {
            // 视频UpUid
            videoInfoDict[videoBv].videoUpUid = uidLink[1];

            // 视频Up名称
            const upName = videoLinkElement.querySelector("span")?.textContent.trim();
            if (upName) videoInfoDict[videoBv].videoUpName = upName;
            return;
        }
    }
}

// API获取视频信息
function getVideoApiInfo(videoBv) {
    // 如果已经有BV号对应的记录，跳过
    if (videoInfoDict[videoBv].videoDuration) {
        return;
    }

    // 当 lastVideoInfoApiRequestTime 上次API获取视频信息的时间存在，并且，和当前的时间差小于3秒时，跳过
    const currentTime = new Date(); //获取当前时间
    if (
        videoInfoDict[videoBv].lastVideoInfoApiRequestTime &&
        currentTime - videoInfoDict[videoBv].lastVideoInfoApiRequestTime < 3000
    ) {
        // consoleLogOutput(videoBv, "getVideoApiInfo() 距离上次 Fetch 获取视频信息还未超过3秒钟");
        return;
    }
    videoInfoDict[videoBv].lastVideoInfoApiRequestTime = currentTime;

    // 通过API获取视频UP信息
    fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${videoBv}`)
        .then((response) => response.json())
        .then((videoApiInfoJson) => {
            // API获取的UP主名称:
            videoInfoDict[videoBv].videoUpName = videoApiInfoJson.data.owner.name;

            // API获取的UP主Uid:
            videoInfoDict[videoBv].videoUpUid = videoApiInfoJson.data.owner.mid;

            // API获取的视频AVid:
            videoInfoDict[videoBv].videoAVid = videoApiInfoJson.data.aid;

            // API获取的视频发布时间:
            videoInfoDict[videoBv].videoPubdate = videoApiInfoJson.data.pubdate;

            // API获取的视频时长
            videoInfoDict[videoBv].videoDuration = videoApiInfoJson.data.duration;

            // API获取的视频分区
            videoInfoDict[videoBv].videoPartitions = videoApiInfoJson.data.tname;

            // API获取的视频播放数
            videoInfoDict[videoBv].videoView = videoApiInfoJson.data.stat.view;

            // API获取的视频点赞数
            videoInfoDict[videoBv].videoLike = videoApiInfoJson.data.stat.like;

            // 计算视频点赞率保留2位小数
            videoInfoDict[videoBv].videoLikesRate = (
                (videoInfoDict[videoBv].videoLike / videoInfoDict[videoBv].videoView) *
                100
            ).toFixed(2);

            // API获取的视频投币数
            videoInfoDict[videoBv].videoCoin = videoApiInfoJson.data.stat.coin;

            // 计算视频投币率保留2位小数
            videoInfoDict[videoBv].videoCoinRate = (
                (videoInfoDict[videoBv].videoCoin / videoInfoDict[videoBv].videoView) *
                100
            ).toFixed(2);

            // API获取的视频收藏数
            videoInfoDict[videoBv].videoFavorite = videoApiInfoJson.data.stat.favorite;

            // 计算视频的收藏数/投币数比例
            videoInfoDict[videoBv].videoFavoriteCoinRatio = (
                videoInfoDict[videoBv].videoFavorite / videoInfoDict[videoBv].videoCoin
            ).toFixed(2);

            // // API获取的视频分享数
            // videoInfoDict[videoBv].videoShare = videoApiInfoJson.data.stat.share;

            // // API获取的视频评论数
            // videoInfoDict[videoBv].videoReply = videoApiInfoJson.data.stat.reply;

            // // API获取的视频弹幕数
            // videoInfoDict[videoBv].videoDanmaku = videoApiInfoJson.data.stat.danmaku;

            // API获取的视频是否为充电专属
            videoInfoDict[videoBv].videoChargingExclusive = videoApiInfoJson.data.is_upower_exclusive;

            // API获取的视频分辨率
            if (!videoInfoDict[videoBv].videoResolution) {
                videoInfoDict[videoBv].videoResolution = {};
            }
            videoInfoDict[videoBv].videoResolution.width = videoApiInfoJson.data.dimension.width;
            videoInfoDict[videoBv].videoResolution.height = videoApiInfoJson.data.dimension.height;

            scheduleScan();
        })
        .catch((error) => consoleLogOutput(videoBv, "getVideoApiInfo() Fetch错误:", error));
}

// 处理匹配短时长视频
function handleBlockedShortDuration(videoBv) {
    // 判断是否拿到视频时长
    if (!videoInfoDict[videoBv].videoDuration) {
        return;
    }

    // 判断设置的屏蔽短时长视频值 是否大于 视频时长
    if (blockedParameter.blockedShortDuration > videoInfoDict[videoBv].videoDuration) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低时长", videoInfoDict[videoBv].videoDuration + "秒");
    }
}

// 处理匹配屏蔽低播放量视频
function handleBlockedBelowVideoViews(videoBv) {
    // 判断是否拿到视频播放量
    if (!videoInfoDict[videoBv].videoView) {
        return;
    }

    // 判断设置的屏蔽视频点赞率值 是否大于 视频的点赞率
    if (blockedParameter.blockedBelowVideoViews > videoInfoDict[videoBv].videoView) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低播放量", videoInfoDict[videoBv].videoView + "次");
    }
}

// 处理匹配屏蔽低于指定点赞率的视频
function handleBlockedBelowLikesRate(videoBv) {
    // 判断是否拿到视频点赞数
    if (!videoInfoDict[videoBv].videoLikesRate) {
        return;
    }

    // 判断设置的屏蔽视频点赞率值 是否大于 视频的点赞率
    if (blockedParameter.blockedBelowLikesRate > videoInfoDict[videoBv].videoLikesRate) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低点赞率", videoInfoDict[videoBv].videoLikesRate + "%");
    }
}

// 处理匹配屏蔽低于指定投币率的视频
function handleBlockedBelowCoinRate(videoBv) {
    // 判断是否拿到视频投币数
    if (!videoInfoDict[videoBv].videoCoinRate) {
        return;
    }

    // 判断设置的屏蔽视频投币率值 是否大于 视频的投币率
    if (blockedParameter.blockedBelowCoinRate > videoInfoDict[videoBv].videoCoinRate) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低投币率", videoInfoDict[videoBv].videoCoinRate + "%");
    }
}

// 处理匹配屏蔽高于指定的收藏/投币比的视频
function handleBlockedAboveFavoriteCoinRatio(videoBv) {
    // 判断视频的播放数是否小于5000，小于5000的话跳过
    if (videoInfoDict[videoBv].videoView < 5000) {
        return;
    }

    // 判断视频的收藏数是否小于50，小于50的话跳过
    if (videoInfoDict[videoBv].videoFavorite < 50) {
        return;
    }

    // 获取当前时间戳
    const currentTimeInSeconds = Math.floor(Date.now() / 1000);

    // 判断视频的发布时间是否小于2小时，小于2小时的话跳过
    if (currentTimeInSeconds - videoInfoDict[videoBv].videoPubdate < 7200) {
        return;
    }

    // 判断是否拿到视频的收藏投币比
    if (!videoInfoDict[videoBv].videoFavoriteCoinRatio) {
        return;
    }

    // 判断 视频的收藏投币比 是否大于 设置的屏蔽视频收藏投币比值
    if (videoInfoDict[videoBv].videoFavoriteCoinRatio > blockedParameter.blockedAboveFavoriteCoinRatio) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(
            videoBv,
            "屏蔽高收藏投币比",
            videoInfoDict[videoBv].videoFavoriteCoinRatio + "\nUP主: " + videoInfoDict[videoBv].videoUpName
        );
    }
}

// 处理匹配屏蔽竖屏视频
function handleBlockedPortraitVideo(videoBv) {
    // 判断是否拿到视频分辨率
    if (!videoInfoDict[videoBv].videoResolution?.width) {
        return;
    }

    // 横向分辨率小于纵向分辨率就是竖屏
    if (videoInfoDict[videoBv].videoResolution.width < videoInfoDict[videoBv].videoResolution.height) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(
            videoBv,
            "屏蔽竖屏视频",
            `${videoInfoDict[videoBv].videoResolution.width} x ${videoInfoDict[videoBv].videoResolution.height}`
        );
    }
}

// 处理匹配 屏蔽充电专属视频
function handleBlockedChargingExclusive(videoBv) {
    // 判断设置的屏蔽充电专属视频是否有启用标记
    if (videoInfoDict[videoBv].videoChargingExclusive) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽充电专属视频", videoInfoDict[videoBv].videoUpName);
    }
}

// 处理匹配的屏蔽Up主名称或Up主Uid
function handleBlockedNameOrUid(videoBv) {
    // 判断是否拿到Up主名称或Up主Uid
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    // 记录触发的规则内容
    let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.blockedNameOrUid_UseRegular) {
        // 使用 屏蔽Up名称和Uid数组 与 视频Up主Uid 和 视频Up主名称 进行匹配
        const blockedNameOrUidHitItem = blockedParameter.blockedNameOrUid_Array.find((blockedNameOrUidItem) => {
            // 正则化屏蔽Up主名称、视频Up主Uid
            const blockedNameOrUidRegEx = new RegExp(blockedNameOrUidItem);

            // 只有UP名称有正则的意义，Uid依然是直接对比
            if (blockedNameOrUidRegEx.test(videoInfoDict[videoBv].videoUpName)) {
                blockedRulesItemText = videoInfoDict[videoBv].videoUpName;
                return true;
            }

            if (blockedNameOrUidItem == videoInfoDict[videoBv].videoUpUid) {
                blockedRulesItemText = videoInfoDict[videoBv].videoUpUid;
                return true;
            }
        });

        if (blockedNameOrUidHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按UP主屏蔽", blockedRulesItemText);
        }
    } else {
        // 使用 屏蔽Up名称和Uid数组 与 视频Up主Uid 和 视频Up主名称 进行匹配
        const blockedNameOrUidHitItem = blockedParameter.blockedNameOrUid_Array.find((blockedNameOrUidItem) => {
            if (blockedNameOrUidItem == videoInfoDict[videoBv].videoUpName) {
                blockedRulesItemText = videoInfoDict[videoBv].videoUpName;
                return true;
            }

            if (blockedNameOrUidItem == videoInfoDict[videoBv].videoUpUid) {
                blockedRulesItemText = videoInfoDict[videoBv].videoUpUid;
                return true;
            }
        });

        if (blockedNameOrUidHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按UP主屏蔽", blockedRulesItemText);
        }
    }
}

// 处理匹配的屏蔽视频分区
function handleBlockedVideoPartitions(videoBv) {
    // 判断是否拿到视频分区
    if (!videoInfoDict[videoBv].videoPartitions) {
        return;
    }

    // 记录触发的规则内容
    let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.blockedVideoPartitions_UseRegular) {
        // 使用 屏蔽视频分区数组 与 视频分区 进行匹配
        const blockedVideoPartitionsHitItem = blockedParameter.blockedVideoPartitions_Array.find(
            (blockedVideoPartitionsItem) => {
                // 正则化屏蔽视频分区
                const blockedVideoPartitionsRegEx = new RegExp(blockedVideoPartitionsItem);

                if (blockedVideoPartitionsRegEx.test(videoInfoDict[videoBv].videoPartitions)) {
                    blockedRulesItemText = videoInfoDict[videoBv].videoPartitions;
                    return true;
                }
            }
        );

        if (blockedVideoPartitionsHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按视频分区屏蔽", blockedRulesItemText);
        }
    } else {
        // 使用 屏蔽视频分区数组 与 视频分区 进行匹配
        const blockedVideoPartitionsHitItem = blockedParameter.blockedVideoPartitions_Array.find(
            (blockedVideoPartitionsItem) => {
                if (blockedVideoPartitionsItem == videoInfoDict[videoBv].videoPartitions) {
                    blockedRulesItemText = videoInfoDict[videoBv].videoPartitions;
                    return true;
                }
            }
        );

        if (blockedVideoPartitionsHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按视频分区屏蔽", blockedRulesItemText);
        }
    }
}

// API获取视频UP主信息
function getVideoApiUpInfo(videoBv) {
    // // 如果已经有BV号对应的记录，跳过
    // if (videoInfoDict[videoBv].videoDuration) {
    //     return;
    // }

    // 没有拿到UP主的Uid，跳过
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    const upUid = videoInfoDict[videoBv].videoUpUid;

    const currentTime = new Date(); //获取当前时间

    // 已经拿到过UP主等级的，并且距离上次的更新时间，小于4小时的，跳过
    if (videoUpInfoDict[upUid]?.upLevel && currentTime - videoUpInfoDict[upUid]?.updateTime < 3600000) {
        // API获取的UP主等级:
        videoInfoDict[videoBv].videoUpLevel = videoUpInfoDict[upUid].upLevel;

        // API获取的UP主粉丝数:
        videoInfoDict[videoBv].videoUpFans = videoUpInfoDict[upUid].upFans;

        // API获取的UP主简介:
        videoInfoDict[videoBv].videoUpSign = videoUpInfoDict[upUid].upSign;
        return;
    }

    // 当 lastVideoUpInfoApiRequestTime 上次API获取UP主信息的时间存在，并且，和当前的时间差小于3秒时，跳过
    if (
        videoInfoDict[videoBv]?.lastVideoUpInfoApiRequestTime &&
        currentTime - videoInfoDict[videoBv]?.lastVideoUpInfoApiRequestTime < 3000
    ) {
        // consoleLogOutput(videoBv, "getVideoApiUpInfo() 距离上次 Fetch 获取UP主信息还未超过3秒钟");
        return;
    }
    videoInfoDict[videoBv].lastVideoUpInfoApiRequestTime = currentTime;

    // 确保 videoUpInfoDict[upUid] 已定义
    if (!videoUpInfoDict[upUid]) {
        videoUpInfoDict[upUid] = {};
    }

    // 通过API获取UP信息
    fetch(`https://api.bilibili.com/x/web-interface/card?mid=${upUid}`)
        .then((response) => response.json())
        .then((videoApiUpInfoJson) => {
            // API获取的UP主名称:
            videoUpInfoDict[upUid].upName = videoApiUpInfoJson.data.card.name;

            // API获取的UP主等级:
            videoUpInfoDict[upUid].upLevel = videoApiUpInfoJson.data.card.level_info.current_level;
            videoInfoDict[videoBv].videoUpLevel = videoApiUpInfoJson.data.card.level_info.current_level;

            // API获取的UP主粉丝数:
            videoUpInfoDict[upUid].upFans = videoApiUpInfoJson.data.card.fans;
            videoInfoDict[videoBv].videoUpFans = videoApiUpInfoJson.data.card.fans;

            // API获取的UP主简介:
            videoUpInfoDict[upUid].upSign = videoApiUpInfoJson.data.card.sign;
            videoInfoDict[videoBv].videoUpSign = videoApiUpInfoJson.data.card.sign;

            // API获取的UP主信息的时间:
            const currentTime = new Date(); //获取当前时间
            videoUpInfoDict[upUid].updateTime = currentTime;

            FuckYouBilibiliRecommendationSystem();
        })
        .catch((error) => consoleLogOutput(videoBv, "getVideoApiUpInfo() Fetch错误:", error));
}

// 处理匹配的低于指定UP主等级的视频
function handleBlockedBelowUpLevel(videoBv) {
    // 没有拿到UP主的Uid，跳过
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    const upUid = videoInfoDict[videoBv].videoUpUid;

    // 没有拿到UP主等级，跳过
    if (!videoUpInfoDict[upUid]?.upLevel) {
        return;
    }

    // 判断设置的屏蔽UP主等级 是否大于 视频的UP主等级
    if (blockedParameter.blockedBelowUpLevel > videoUpInfoDict[upUid].upLevel) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低UP主等级", videoUpInfoDict[upUid].upLevel + "级");
    }
}

// 处理匹配的低于指定UP主粉丝数的视频
function handleBlockedBelowUpFans(videoBv) {
    // 没有拿到UP主的Uid，跳过
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    const upUid = videoInfoDict[videoBv].videoUpUid;

    // 没有拿到UP主粉丝数，跳过
    if (!videoUpInfoDict[upUid].upFans) {
        return;
    }

    // 判断设置的屏蔽UP主粉丝数 是否大于 视频的UP主粉丝数
    if (blockedParameter.blockedBelowUpFans > videoUpInfoDict[upUid].upFans) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽低UP主粉丝数", videoUpInfoDict[upUid].upFans + "人");
    }
}

// 处理匹配的包含相关UP主简介的视频
function handleBlockedUpSigns(videoBv) {
    // 没有拿到UP主的Uid，跳过
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    const upUid = videoInfoDict[videoBv].videoUpUid;

    // 没有拿到UP主简介，跳过
    if (!videoUpInfoDict[upUid].upSign) {
        return;
    }

    // 是否启用正则
    if (blockedParameter.blockedUpSigns_UseRegular) {
        // 使用 屏蔽UP主简介数组 与 视频UP主简介 进行匹配
        const blockedUpSignsHitItem = blockedParameter.blockedUpSigns_Array.find((blockedUpSignsItem) => {
            // 正则化屏蔽UP主简介
            const blockedUpSignsRegEx = new RegExp(blockedUpSignsItem);
            // 判断 正则化的屏蔽UP主简介 是否匹配 视频UP主简介
            if (blockedUpSignsRegEx.test(videoUpInfoDict[upUid].upSign)) {
                return true;
            }
        });

        if (blockedUpSignsHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按UP主简介屏蔽", blockedUpSignsHitItem);
        }
    } else {
        // 使用 屏蔽UP主简介 与 视频UP主简介 进行匹配
        const blockedUpSignsHitItem = blockedParameter.blockedUpSigns_Array.find((blockedUpSignsItem) => {
            // 判断 屏蔽UP主简介 是否匹配 视频UP主简介
            if (blockedUpSignsItem === videoUpInfoDict[upUid].upSign) {
                return true;
            }
        });

        if (blockedUpSignsHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按UP主简介屏蔽", blockedUpSignsHitItem);
        }
    }
}

// API获取视频标签
function getVideoApiTags(videoBv) {
    // 如果已经有BV号对应的记录，跳过
    if (videoInfoDict[videoBv].videoTags) {
        return;
    }

    // 当 lastVideoTagApiRequestTime 上次API获取视频标签的时间存在，并且，和当前的时间差小于3秒时，跳过
    const currentTime = new Date(); //获取当前时间
    if (
        videoInfoDict[videoBv].lastVideoTagApiRequestTime &&
        currentTime - videoInfoDict[videoBv].lastVideoTagApiRequestTime < 3000
    ) {
        // consoleLogOutput(videoBv, "getVideoApiTags() 距离上次 Fetch 获取视频信息还未超过3秒钟");
        return;
    }
    videoInfoDict[videoBv].lastVideoTagApiRequestTime = currentTime;

    // 获取视频标签
    fetch(`https://api.bilibili.com/x/web-interface/view/detail/tag?bvid=${videoBv}`)
        .then((response) => response.json())
        .then((videoApiTagsJson) => {
            // API获取标签对象，提取标签名字数组
            videoInfoDict[videoBv].videoTags = videoApiTagsJson.data.map((tagsArray) => tagsArray.tag_name);

            FuckYouBilibiliRecommendationSystem();
        })
        .catch((error) => consoleLogOutput(videoBv, "getVideoApiTags() Fetch错误:", error));
}

// 处理匹配的屏蔽标签
function handleBlockedTag(videoBv) {
    // 判断是否拿到视频标签
    if (!videoInfoDict[videoBv].videoTags) {
        return;
    }

    // 记录触发的规则内容
    let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.blockedTag_UseRegular) {
        // 使用 屏蔽标签数组 与 视频标题数组 进行匹配
        const blockedTagHitItem = blockedParameter.blockedTag_Array.find((blockedTagItem) => {
            // 正则化屏蔽视频标签
            const blockedTagRegEx = new RegExp(blockedTagItem);
            // 使用 屏蔽标签正则 和 视频标题数组 进行匹配
            const videoTagHitItem = videoInfoDict[videoBv].videoTags.find((videoTagItem) =>
                blockedTagRegEx.test(videoTagItem)
            );

            if (videoTagHitItem) {
                blockedRulesItemText = videoTagHitItem;
                return true;
            }
        });

        if (blockedTagHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按标签屏蔽", blockedRulesItemText);
        }
    } else {
        // 使用 屏蔽标签数组 与 视频标题数组 进行匹配
        const blockedTagHitItem = blockedParameter.blockedTag_Array.find((blockedTagItem) => {
            // 使用 屏蔽标签 和 视频标题数组 进行匹配
            const videoTagHitItem = videoInfoDict[videoBv].videoTags.find(
                (videoTagItem) => blockedTagItem == videoTagItem
            );

            if (videoTagHitItem) {
                blockedRulesItemText = videoTagHitItem;
                return true;
            }
        });

        if (blockedTagHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按标签屏蔽", blockedRulesItemText);
        }
    }
}

// 处理匹配屏蔽双重屏蔽标签
function handleDoubleBlockedTag(videoBv) {
    // 判断是否拿到视频标签
    if (!videoInfoDict[videoBv].videoTags) {
        return;
    }

    // 记录触发的规则内容
    let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.doubleBlockedTag_UseRegular) {
        // 使用 双重屏蔽标签数组 与 视频标签 进行匹配
        const doubleBlockedTagHitItem = blockedParameter.doubleBlockedTag_Array.find((doubleBlockedTag) => {
            // 以 "|" 分割成数组，同时都能匹配上才是符合
            const doubleBlockedTagSplitArray = doubleBlockedTag.split("|");
            const doubleBlockedTagRegEx0 = new RegExp(doubleBlockedTagSplitArray[0]);
            const doubleBlockedTagRegEx1 = new RegExp(doubleBlockedTagSplitArray[1]);

            const videoTagHitItem0 = videoInfoDict[videoBv].videoTags.find((videoTagItem) =>
                doubleBlockedTagRegEx0.test(videoTagItem)
            );
            const videoTagHitItem1 = videoInfoDict[videoBv].videoTags.find((videoTagItem) =>
                doubleBlockedTagRegEx1.test(videoTagItem)
            );

            if (videoTagHitItem0 && videoTagHitItem1) {
                blockedRulesItemText = `${videoTagHitItem0},${videoTagHitItem1}`;
                return true;
            }
        });

        if (doubleBlockedTagHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按双重标签屏蔽", blockedRulesItemText);
        }
    } else {
        // 使用 双重屏蔽标签数组 与 视频标签 进行匹配
        const doubleBlockedTagHitItem = blockedParameter.doubleBlockedTag_Array.find((doubleBlockedTag) => {
            // 以 "|" 分割成数组，同时都能匹配上才是符合
            const doubleBlockedTagSplitArray = doubleBlockedTag.split("|");

            const videoTagHitItem0 = videoInfoDict[videoBv].videoTags.find(
                (videoTagItem) => doubleBlockedTagSplitArray[0] == videoTagItem
            );
            const videoTagHitItem1 = videoInfoDict[videoBv].videoTags.find(
                (videoTagItem) => doubleBlockedTagSplitArray[1] == videoTagItem
            );

            if (videoTagHitItem0 && videoTagHitItem1) {
                blockedRulesItemText = `${videoTagHitItem0},${videoTagHitItem1}`;
                return true;
            }
        });

        if (doubleBlockedTagHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按双重标签屏蔽", blockedRulesItemText);
        }
    }
}

// API获取视频评论区
let apiRequestDelayTime = 0;
function getVideoApiComments(videoBv) {
    // 如果已经有BV号对应的记录，跳过
    if (videoInfoDict[videoBv].filteredComments === false || videoInfoDict[videoBv].filteredComments === true) {
        return;
    }

    // 当 lastVideoCommentsApiRequestTime 上次API获取视频评论区的时间存在，并且，和当前的时间差小于3秒时，跳过
    const currentTime = new Date(); //获取当前时间
    if (
        videoInfoDict[videoBv].lastVideoCommentsApiRequestTime &&
        currentTime - videoInfoDict[videoBv].lastVideoCommentsApiRequestTime < 3000
    ) {
        // consoleLogOutput(videoBv, "getVideoApiComments() 距离上次 Fetch 获取视频信息还未超过3秒钟");
        return;
    }
    // 获取评论区的API貌似对频繁请求的容忍度很低，只能错开来请求，apiRequestDelayTime 延迟。
    // 所以设置了每次调用 getVideoApiComments() 都会增加延迟，例如：每次加 50ms 再请求下一个请求。
    // lastVideoCommentsApiRequestTime（上次API获取视频评论区的时间） 本质是为了限制每个BV号3秒只能请求一次，
    // 但是加了延迟之后，到后面 apiRequestDelayTime 延迟本身就会超过3秒了。
    // 还是会出现多次请求的问题，可能影响不大，但是还是把延迟值加进了 lastVideoCommentsApiRequestTime 里面。
    // 这也相当于把 lastVideoCommentsApiRequestTime 修正为了正确请求时间。
    let apiRequestDelayTimeData = new Date(apiRequestDelayTime);
    videoInfoDict[videoBv].lastVideoCommentsApiRequestTime = new Date(
        currentTime.getTime() + apiRequestDelayTimeData.getTime()
    );

    // apiRequestDelayTime 的最大值限制问题
    // 如果不做限制的话，这个值可能会无限增大，导致最后加载的视频元素的请求也永远等不到生效时间。
    // 以 videoInfoDict 对象的长度来做最大值限制貌似会比较合理一点。但是这个对象也可能会无限增大从而导致后面的请求等太久。
    // 如果把 videoInfoDict[videoBv].filteredComments 筛选为 null 后的统计数值x延迟时间，做为最大延迟时间比较好？
    // lastVideoCommentsApiRequestTime 也保证了每个Bv号的对应请求3秒只出现一次，这样就不用担心重复请求的问题。
    // 但是本质上这一堆处理只是为了：防止频繁请求 https://api.bilibili.com/x/v2/reply 出现拒绝，同时为了效率的问题，每个Bv号只应该请求一次。

    // 统计 videoInfoDict 中，视频Bv下面的 filteredComments 不存在的数量。
    function filteredCommentsCount() {
        let nullCount = 0;
        for (const video in videoInfoDict) {
            if (videoInfoDict[video].hasOwnProperty("filteredComments") == false) {
                nullCount++;
            }
        }
        return nullCount;
    }

    // 最大的延迟时间上限
    let apiRequestDelayTimeMax = filteredCommentsCount() * 100;
    // consoleLogOutput("最大的延迟时间上限", apiRequestDelayTimeMax);

    // 每次调用增加的延迟 > 最大的延迟时间上限后 重置为0
    if (apiRequestDelayTime > apiRequestDelayTimeMax) {
        apiRequestDelayTime = 0;
    }

    setTimeout(() => {
        // 设置请求的 URL 和参数
        const url = "https://api.bilibili.com/x/v2/reply";
        const params = {
            type: 1, // 评论区类型代码
            oid: videoBv, // 目标评论区 id
            sort: 0, // 排序方式，默认为0，0：按时间，1：按点赞数，2：按回复数
            ps: 1, // 每页项数，默认为20，定义域：1-20
            pn: 1, // 页码，默认为1
            nohot: 0, // 是否不显示热评，默认为0，1：不显示，0：显示
        };
        // 将参数转换为 URL 搜索字符串
        const searchParams = new URLSearchParams(params).toString();

        // 获取视频评论区
        fetch(`${url}?${searchParams}`)
            .then((response) => response.json())
            .then((VideoApiCommentsJson) => {
                // API获取精选评论标记
                videoInfoDict[videoBv].filteredComments = VideoApiCommentsJson.data?.control?.web_selection;

                // API获取置顶评论内容
                videoInfoDict[videoBv].topComment = VideoApiCommentsJson.data.upper.top?.content?.message;

                FuckYouBilibiliRecommendationSystem();
            })
            .catch((error) => consoleLogOutput(videoBv, "getVideoApiComments() Fetch错误:", error));
    }, apiRequestDelayTime);

    // 每次调用增加的延迟
    // consoleLogOutput("本次调用增加延迟", apiRequestDelayTime);
    apiRequestDelayTime = apiRequestDelayTime + 100;
}

// 处理匹配 屏蔽精选评论的视频
function handleBlockedFilteredCommentsVideo(videoBv) {
    // 判断设置的屏蔽精选评论的视频是否有启用标记
    if (videoInfoDict[videoBv].filteredComments) {
        // 标记为屏蔽目标并记录触发的规则
        markAsBlockedTarget(videoBv, "屏蔽精选评论的视频", videoInfoDict[videoBv].videoUpName);
    }
}

// 处理匹配 屏蔽置顶评论内容
function handleBlockedTopComment(videoBv) {
    // 判断是否拿到视频置顶评论
    if (!videoInfoDict[videoBv].topComment) {
        return;
    }

    // 记录触发的规则内容
    // let blockedRulesItemText = "";

    // 是否启用正则
    if (blockedParameter.blockedTopComment_UseRegular) {
        // 使用 屏蔽置顶评论数组 与 置顶评论 进行匹配
        const blockedTopCommentHitItem = blockedParameter.blockedTopComment_Array.find((blockedTopComment) => {
            // 正则化屏蔽置顶评论
            const blockedTitleRegEx = new RegExp(blockedTopComment);
            // 判断 正则化的屏蔽置顶评论 是否匹配 置顶评论
            if (blockedTitleRegEx.test(videoInfoDict[videoBv].topComment)) {
                return true;
            }
        });

        if (blockedTopCommentHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按置顶评论屏蔽", blockedTopCommentHitItem);
        }
    } else {
        // 使用 屏蔽置顶评论数组 与 置顶评论 进行匹配
        const blockedTopCommentHitItem = blockedParameter.blockedTopComment_Array.find((blockedTopComment) => {
            // 判断 屏蔽置顶评论 是否匹配 置顶评论
            if (blockedTopComment === videoInfoDict[videoBv].topComment) {
                return true;
            }
        });

        if (blockedTopCommentHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            markAsBlockedTarget(videoBv, "按置顶评论屏蔽", blockedTopCommentHitItem);
        }
    }
}

// 处理匹配的白名单Up主和Uid
function handleWhitelistNameOrUid(videoBv) {
    // 判断是否拿到Up主名称或Up主Uid
    if (!videoInfoDict[videoBv].videoUpUid) {
        return;
    }

    // 使用 白名单Up主和Uid数组 与 视频Up主Uid 和 视频Up主名称 进行匹配
    const videoNameOrUid = blockedParameter.whitelistNameOrUid_Array.find((whitelistNameOrUidItem) => {
        if (whitelistNameOrUidItem == videoInfoDict[videoBv].videoUpName) {
            return true;
        }

        if (whitelistNameOrUidItem == videoInfoDict[videoBv].videoUpUid) {
            return true;
        }
    });

    if (videoNameOrUid) {
        // 标记为白名单目标
        videoInfoDict[videoBv].whiteListTargets = true;
    }
}

// 判断当前网址是否符合
function determineURL(urlRules, currentUrl) {
    // 检查是否匹配任意规则
    return urlRules.some((urlRule) => urlRule.test(currentUrl));
}

// 热搜项 获取所有热搜项
function getTrendingItemElements() {
    let trendingItemElements = document.querySelectorAll("div.trending-item");
    return trendingItemElements;
}

// 热搜项 处理匹配屏蔽的热搜项元素
function handleBlockedTrendingItemElements(trendingItem, blockedTrendingItem_Array, useRegex) {
    // 重复处理检查
    if (trendingItem.style.display === "none" || trendingItem.querySelector(".blockedOverlay")) {
        return;
    }

    // 是否启用正则
    if (useRegex) {
        // 使用 屏蔽热搜项数组 与 热搜项 进行匹配
        const blockedTrendingHitItem = blockedTrendingItem_Array.find((blockedTrendingItem) => {
            // 正则化屏蔽热搜项数组
            const blockedTrendingItemRegEx = new RegExp(blockedTrendingItem);
            // 判断 正则化的屏蔽热搜项数组 是否匹配 热搜项
            if (blockedTrendingItemRegEx.test(trendingItem.textContent)) {
                return true;
            }
        });

        if (blockedTrendingHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            addTrendingItemHiddenOrOverlay(trendingItem, blockedTrendingHitItem);
        }
    } else {
        // 使用 屏蔽热搜项数组 与 热搜项 进行匹配
        const blockedTrendingHitItem = blockedTrendingItem_Array.find((blockedTrendingItem) => {
            // 判断 屏蔽热搜项数组 是否匹配 热搜项
            if (blockedTrendingItem === trendingItem.textContent) {
                return true;
            }
        });

        if (blockedTrendingHitItem) {
            // 标记为屏蔽目标并记录触发的规则
            addTrendingItemHiddenOrOverlay(trendingItem, blockedTrendingHitItem);
        }
    }
}

// 热搜项 隐藏或添加叠加层
function addTrendingItemHiddenOrOverlay(trendingItem, blockedRulesText) {
    // 是否为隐藏视频模式？
    if (blockedParameter.hideVideoMode_Switch == true) {
        trendingItem.style.display = "none";
    } else {
        // 添加叠加层

        // 获取 trendingItem 的尺寸
        const elementRect = trendingItem.getBoundingClientRect();

        // 叠加层参数(背景)
        let overlay = document.createElement("div");
        overlay.className = "blockedOverlay";
        overlay.style.position = "absolute";
        overlay.style.width = elementRect.width + "px"; // 使用 trendingItem 的宽度
        overlay.style.height = elementRect.height + "px"; // 使用 trendingItem 的高度
        overlay.style.transform = "translateX(-16px)";
        overlay.style.backgroundColor = "rgba(60, 60, 60, 0.85)";
        overlay.style.display = "flex";
        overlay.style.justifyContent = "center";
        overlay.style.alignItems = "center";
        overlay.style.zIndex = "10";
        overlay.style.backdropFilter = "blur(6px)";
        overlay.style.borderRadius = "6px";

        // 叠加层文本参数(背景)
        let overlayText = document.createElement("div");
        overlayText.innerText = blockedRulesText;
        overlayText.style.color = "rgb(250,250,250)";
        overlay.appendChild(overlayText);

        // 添加叠加层为最前面的子元素
        trendingItem.insertAdjacentElement("afterbegin", overlay);
    }
}

// 隐藏非视频元素
function hideNonVideoElements() {
    // 判断当前页面URL是否以 https://www.bilibili.com/ 开头，即首页
    if (window.location.href.startsWith("https://www.bilibili.com/")) {
        // 首页 左上角有标的，赛事、直播、番剧、国创、综艺、课堂、电影、电视剧、漫画
        // 首页 推广视频、广告
        // 首页 直播
        document
            .querySelectorAll(
                `
            div.floor-single-card, 
            div.feed-card:has(a[href^="//cm.bilibili.com/"]),
            div.bili-feed-card:has(a[href^="//cm.bilibili.com/"]),
            div.bili-feed-card:has(a[href^="https://live.bilibili.com/"])
            `
            )
            .forEach((el) => el.classList.add("hideAD")); // 使用 CSS 类替代直接样式操作
    }

    // 判断当前页面URL是否以 https://search.bilibili.com/all 开头，即搜索页——综合
    if (window.location.href.startsWith("https://search.bilibili.com/all")) {
        // 搜索页 课堂
        // 搜索页 推广视频、广告
        // 搜索页 直播
        document
            .querySelectorAll(
                `
            div.bili-video-card:has(a[href^="https://www.bilibili.com/cheese/"]),
            div.bili-video-card:has(a[href^="//cm.bilibili.com/"]),
            div.bili-video-card:has(a[href^="//live.bilibili.com/"])
            `
            )
            .forEach((el) => el.parentNode.classList.add("hideAD")); // 使用 CSS 类替代直接样式操作，要屏蔽父级
    }

    // 判断当前页面URL是否以 https://www.bilibili.com/video/ 开头，即视频播放页
    if (/\/(?:video)\//.test(window.location.pathname)) {
        // 全是视频播放页里面的广告
        document
            .querySelectorAll(playerPromotionSelector)
            .forEach((el) => el.classList.add("hideAD")); // 使用 CSS 类替代直接样式操作
    }
}

// 屏蔽视频或者取消屏蔽视频
function blockedOrUnblocked(videoElement, videoBv, setTimeoutStatu = false) {
    // 是白名单目标，是屏蔽目标，没有隐藏、没有叠加层：跳过
    if (
        videoInfoDict[videoBv].whiteListTargets &&
        videoInfoDict[videoBv].blockedTarget &&
        videoElement.style.display != "none" &&
        videoElement.firstElementChild.className != "blockedOverlay"
    ) {
        return;
    }

    // 是白名单目标，是屏蔽目标, 有隐藏或有叠加层：去除隐藏或叠加层
    if (
        videoInfoDict[videoBv].whiteListTargets &&
        videoInfoDict[videoBv].blockedTarget &&
        (videoElement.style.display == "none" || videoElement.firstElementChild.className == "blockedOverlay")
    ) {
        // 去除叠加层
        removeHiddenOrOverlay(videoElement, videoBv, setTimeoutStatu);
        return;
    }

    // 不是白名单目标，是屏蔽目标, 有隐藏或有叠加层：跳过
    if (
        videoInfoDict[videoBv].whiteListTargets != true &&
        videoInfoDict[videoBv].blockedTarget &&
        (videoElement.style.display == "none" || videoElement.firstElementChild.className == "blockedOverlay")
    ) {
        return;
    }

    // 不是白名单目标，是屏蔽目标, 没有隐藏、没有叠加层：隐藏或添加叠加层
    if (
        videoInfoDict[videoBv].whiteListTargets != true &&
        videoInfoDict[videoBv].blockedTarget &&
        videoElement.style.display != "none" &&
        videoElement.firstElementChild.className != "blockedOverlay"
    ) {
        // 隐藏或添加叠加层
        addHiddenOrOverlay(videoElement, videoBv, setTimeoutStatu);
        return;
    }

    // 隐藏或添加叠加层
    function addHiddenOrOverlay(videoElement, videoBv, setTimeoutStatu) {
        // 是否为隐藏视频模式？
        if (blockedParameter.hideVideoMode_Switch == true) {
            // 隐藏视频

            // 判断当前页面URL是否以 https://search.bilibili.com/ 开头，即搜索页面，修改父元素
            if (window.location.href.startsWith("https://search.bilibili.com/")) {
                videoElement.parentNode.style.display = "none";
                // 为什么改了父元素，还要改元素本身？为了方便上面的判断。
                videoElement.style.display = "none";
            }

            // 如果是父元素或之上是 feed-card，修改父元素
            const divFeedCard = videoElement.closest("div.feed-card");
            if (divFeedCard !== null) {
                divFeedCard.style.display = "none";
                videoElement.style.display = "none";
                return;
            }

            // 如果是父元素或之上是 bili-feed-card，修改父元素
            const divBiliFeedCard = videoElement.closest("div.bili-feed-card");
            if (divBiliFeedCard !== null) {
                divBiliFeedCard.style.display = "none";
                videoElement.style.display = "none";
                return;
            }

            // 默认情况
            videoElement.style.display = "none";
        } else {
            // 添加叠加层

            // Bug记录：
            // 位置: 视频播放页面 (即 https://www.bilibili.com/video/BVxxxxxx 页面下)
            // 行为: 添加屏蔽叠加层 这个操作 只因为 屏蔽标签 的方式来触发时 (如果还触发了 屏蔽标题 屏蔽短时长 这一类，是不会出现这个Bug的。)
            // 症状: 渲染异常，右侧视频推荐列表的封面图片不可见；评论区丢失；页面头部的搜索框丢失 (div.center-search__bar 丢失)；
            // 处理: 延迟添加 overlay 可解决，先暂时把元素变成透明/模糊的，等3秒，页面完全加载完了，再创建创建屏蔽叠加层，再把元素改回正常。
            // 猜测: 我一开始以为是使用 fetch 获取API造成的，因为只有 屏蔽标签 这个操作必须通过 fetch 获取标签信息的。
            //      但是出现 屏蔽标题 屏蔽短时长 多种触发的情况下，又不会触发这个Bug了，想不懂，我也不会调试这种加载过程。

            // 在 视频播放页面 "card-box" 创建屏蔽叠加层操作作延迟处理
            if (videoElement.firstElementChild.className == "card-box" && setTimeoutStatu == false) {
                // 元素先改模糊
                // videoElement.style.opacity = "0";
                videoElement.style.filter = "blur(5px)";
                // 延迟3秒
                setTimeout(() => {
                    // 创建屏蔽叠加层
                    blockedOrUnblocked(videoElement, videoBv, true);
                    // 元素再改回正常
                    // videoElement.style.opacity = "1";
                    videoElement.style.filter = "none";
                }, 3000);

                return;
            }

            // 获取 videoElement 的尺寸
            const elementRect = videoElement.getBoundingClientRect();

            // 叠加层参数(背景)
            let overlay = document.createElement("div");
            overlay.className = "blockedOverlay";
            overlay.style.position = "absolute";
            overlay.style.width = elementRect.width + "px"; // 使用 videoElement 的宽度
            overlay.style.height = elementRect.height + "px"; // 使用 videoElement 的高度
            overlay.style.backgroundColor = "rgba(60, 60, 60, 0.85)";
            overlay.style.display = "flex";
            overlay.style.justifyContent = "center";
            overlay.style.alignItems = "center";
            overlay.style.zIndex = "10";
            overlay.style.backdropFilter = "blur(6px)";
            overlay.style.borderRadius = "6px";

            // 叠加层文本参数(背景)
            let overlayText = document.createElement("div");
            if (videoElement.firstElementChild.className == "card-box") {
                overlayText.style.fontSize = "1.25em";
            }
            // 使用 videoInfoDict[videoBv] 里面的存储的触发规则的第1条来做为提示文字
            overlayText.innerText = videoInfoDict[videoBv].triggeredBlockedRules[0];
            overlayText.style.color = "rgb(250,250,250)";
            overlay.appendChild(overlayText);

            // 添加叠加层为最前面的子元素
            videoElement.insertAdjacentElement("afterbegin", overlay);
        }
    }

    // 去除隐藏或叠加层
    function removeHiddenOrOverlay(videoElement) {
        // 是否为隐藏视频模式？
        if (blockedParameter.hideVideoMode_Switch == true) {
            // 取消隐藏

            // 判断当前页面URL是否以 https://search.bilibili.com/ 开头，即搜索页面，修改父元素
            if (window.location.href.startsWith("https://search.bilibili.com/")) {
                videoElement.parentNode.style.display = "";
                // 为什么改了父元素，还要改元素本身？为了方便上面的判断。
                videoElement.style.display = "";
            }

            // 如果是父元素或之上是 feed-card，修改父元素
            const divFeedCard = videoElement.closest("div.feed-card");
            if (divFeedCard !== null) {
                divFeedCard.style.display = "";
                videoElement.style.display = "";
                return;
            }

            // 如果是父元素或之上是 bili-feed-card，修改父元素
            const divBiliFeedCard = videoElement.closest("div.bili-feed-card");
            if (divBiliFeedCard !== null) {
                divBiliFeedCard.style.display = "";
                videoElement.style.display = "";
                return;
            }

            // 默认情况
            videoElement.style.display = "";
        } else {
            // 删除叠加层
            if (videoElement.firstElementChild.className == "blockedOverlay") {
                videoElement.removeChild(videoElement.firstElementChild);
            }
        }
    }
}

// 同步屏蔽叠加层与父元素的尺寸
function syncBlockedOverlayAndParentNodeRect() {
    // 获取所有的屏蔽叠加层
    const blockedOverlays = document.querySelectorAll("div.blockedOverlay");

    blockedOverlays.forEach(function (element) {
        // 获取父元素的尺寸
        const parentNodeElementRect = element.parentNode.getBoundingClientRect();
        // 修改屏蔽叠加层的大小
        element.style.width = parentNodeElementRect.width + "px"; // 使用 父元素的尺寸 的宽度
        element.style.height = parentNodeElementRect.height + "px"; // 使用 父元素的尺寸 的高度
    });
}

// -----------------主流程函数----------------------

// 屏蔽Bilibili上的符合屏蔽条件的视频
function FuckYouBilibiliRecommendationSystem() {
    // 是否启用 隐藏非视频元素
    if (blockedParameter.hideNonVideoElements_Switch) {
        // 隐藏非视频元素
        hideNonVideoElements();
    }

    // 判断是否和上次的输出的字典不一样
    if (objectDifferent(lastConsoleVideoInfoDict, videoInfoDict)) {
        // 输出整个视频信息字典
        consoleLogOutput(Object.keys(videoInfoDict).length, "个视频信息: ", videoInfoDict);

        // 将本次输出的视频信息字典保存起来作参考
        lastConsoleVideoInfoDict = Object.assign({}, videoInfoDict);
    }

    // 是否启用 隐藏热搜
    if (blockedParameter.hideTrending_Switch) {
        const trendingModuleElements = document.querySelectorAll("div.trending");
        trendingModuleElements.forEach((element) => {
            element.style.display = "none";
        });
    }

    // 获取所有热搜项元素
    const trendingItemElements = blockedParameter.blockedTrendingItem_Switch ||
        blockedParameter.blockedTrendingItemByTitleTag_Switch ? getTrendingItemElements() : [];

    // 遍历每个热搜项元素
    trendingItemElements.forEach((trendingItemElement) => {
        // 启用 屏蔽热搜项
        if (blockedParameter.blockedTrendingItem_Switch) {
            handleBlockedTrendingItemElements(
                trendingItemElement,
                blockedParameter.blockedTrendingItem_Array,
                blockedParameter.blockedTrendingItem_UseRegular
            );
        }

        // 启用 屏蔽热搜项，按标题、标签的项来
        if (blockedParameter.blockedTrendingItemByTitleTag_Switch) {
            handleBlockedTrendingItemElements(
                trendingItemElement,
                blockedParameter.blockedTitle_Array,
                blockedParameter.blockedTitle_UseRegular
            );
        }
    });

    // 跳过不需要屏蔽视频的页面
    if (determineURL(noBlockedVideoUrls, window.location.href)) {
        return;
    }

    const rules = blockedParameter;
    const needsVideoDetail = rules.blockedChargingExclusive_Switch || rules.blockedPortraitVideo_Switch ||
        (rules.blockedAboveFavoriteCoinRatio_Switch && rules.blockedAboveFavoriteCoinRatio > 0) ||
        (rules.blockedShortDuration_Switch && rules.blockedShortDuration > 0) ||
        (rules.blockedBelowVideoViews_Switch && rules.blockedBelowVideoViews > 0) ||
        (rules.blockedBelowLikesRate_Switch && rules.blockedBelowLikesRate > 0) ||
        (rules.blockedBelowCoinRate_Switch && rules.blockedBelowCoinRate > 0) ||
        (rules.blockedVideoPartitions_Switch && rules.blockedVideoPartitions_Array.length > 0);
    const needsUpName = (rules.blockedNameOrUid_Switch && rules.blockedNameOrUid_Array.length > 0) ||
        (rules.whitelistNameOrUid_Switch && rules.whitelistNameOrUid_Array.length > 0);
    const needsUpDetail = (rules.blockedBelowUpLevel_Switch && rules.blockedBelowUpLevel > 0) ||
        (rules.blockedBelowUpFans_Switch && rules.blockedBelowUpFans > 0) ||
        (rules.blockedUpSigns_Switch && rules.blockedUpSigns_Array.length > 0);
    const hasCardRules = needsVideoDetail || needsUpName || needsUpDetail ||
        rules.blockedFilteredCommentsVideo_Switch ||
        (rules.blockedTitle_Switch && rules.blockedTitle_Array.length > 0) ||
        (rules.blockedTag_Switch && rules.blockedTag_Array.length > 0) ||
        (rules.doubleBlockedTag_Switch && rules.doubleBlockedTag_Array.length > 0) ||
        (rules.blockedTopComment_Switch && rules.blockedTopComment_Array.length > 0);
    // Previously processed cards still need the normal cleanup after rules change.
    if (!hasCardRules && !rules.consoleOutputLog_Switch && !Object.keys(videoInfoDict).length) return;
    const videoElements = getVideoElements();

    // 遍历每个视频元素
    for (let videoElement of videoElements) {
        // 判断是否为已经屏蔽处理过的子元素
        if (isAlreadyBlockedChildElement(videoElement)) {
            // 如果是已经屏蔽处理过的子元素，跳过后续操作
            continue;
        }

        // 网页获取视频元素的Bv号和标题
        let videoBv = getBvAndTitle(videoElement);

        // 如果没有拿到Bv号，跳过后续操作
        if (!videoBv) {
            continue;
        }

        // 是否启用 屏蔽标题
        if (blockedParameter.blockedTitle_Switch && blockedParameter.blockedTitle_Array.length > 0) {
            // 判断处理匹配的屏蔽标题
            handleBlockedTitle(videoBv);
        }

        if (needsUpName || needsUpDetail) getNameAndUid(videoElement, videoBv);

        const info = videoInfoDict[videoBv];
        if (needsVideoDetail || (needsUpName && (!info.videoUpName || !info.videoUpUid)) ||
            (needsUpDetail && !info.videoUpUid)) getVideoApiInfo(videoBv);

        // 是否启用 屏蔽Up主名称或Up主Uid
        if (blockedParameter.blockedNameOrUid_Switch && blockedParameter.blockedNameOrUid_Array.length > 0) {
            // 判断处理匹配的屏蔽Up主名称或Up主Uid
            handleBlockedNameOrUid(videoBv);
        }

        // 是否启用 屏蔽充电专属视频
        if (blockedParameter.blockedChargingExclusive_Switch) {
            // 判断处理 蔽充电专属视频
            handleBlockedChargingExclusive(videoBv);
        }

        // 是否启用 屏蔽高于指定收藏/投币比的视频
        if (
            blockedParameter.blockedAboveFavoriteCoinRatio_Switch &&
            blockedParameter.blockedAboveFavoriteCoinRatio > 0
        ) {
            // 判断处理 屏蔽高于指定收藏/投币比的视频
            handleBlockedAboveFavoriteCoinRatio(videoBv);
        }

        // 是否启用 屏蔽竖屏视频
        if (blockedParameter.blockedPortraitVideo_Switch) {
            // 判断处理 屏蔽竖屏视频
            handleBlockedPortraitVideo(videoBv);
        }

        // 是否启用 屏蔽短时长视频
        if (blockedParameter.blockedShortDuration_Switch && blockedParameter.blockedShortDuration > 0) {
            // 判断处理匹配的短时长视频
            handleBlockedShortDuration(videoBv);
        }

        // 是否启用 屏蔽低播放量视频
        if (blockedParameter.blockedBelowVideoViews_Switch && blockedParameter.blockedBelowVideoViews > 0) {
            // 判断处理匹配的低播放量视频
            handleBlockedBelowVideoViews(videoBv);
        }

        // 是否启用 屏蔽低于指定点赞率的视频
        if (blockedParameter.blockedBelowLikesRate_Switch && blockedParameter.blockedBelowLikesRate > 0) {
            // 判断处理 屏蔽低于指定点赞率的视频
            handleBlockedBelowLikesRate(videoBv);
        }

        // 是否启用 屏蔽低于指定投币率的视频
        if (blockedParameter.blockedBelowCoinRate_Switch && blockedParameter.blockedBelowCoinRate > 0) {
            // 判断处理 屏蔽低于指定投币率的视频
            handleBlockedBelowCoinRate(videoBv);
        }

        // 是否启用 屏蔽视频分区
        if (
            blockedParameter.blockedVideoPartitions_Switch &&
            blockedParameter.blockedVideoPartitions_Array.length > 0
        ) {
            // 判断处理匹配 屏蔽视频分区
            handleBlockedVideoPartitions(videoBv);
        }

        // 是否需要 API获取视频UP主信息
        if (needsUpDetail) {
            // 判断请求 API获取视频UP主信息
            getVideoApiUpInfo(videoBv);
        }

        // 是否启用 屏蔽低于指定UP主等级的视频
        if (blockedParameter.blockedBelowUpLevel_Switch && blockedParameter.blockedBelowUpLevel > 0) {
            // 判断处理匹配的低于指定UP主等级的视频
            handleBlockedBelowUpLevel(videoBv);
        }

        // 是否启用 屏蔽低于指定UP主粉丝数的视频
        if (blockedParameter.blockedBelowUpFans_Switch && blockedParameter.blockedBelowUpFans > 0) {
            // 判断处理匹配的低于指定UP主粉丝数的视频
            handleBlockedBelowUpFans(videoBv);
        }

        // 是否启用 屏蔽包含相关UP主简介的视频
        if (blockedParameter.blockedUpSigns_Switch && blockedParameter.blockedUpSigns_Array.length > 0) {
            // 判断处理匹配的包含相关UP主简介的视频
            handleBlockedUpSigns(videoBv);
        }

        // 是否需要 API获取视频标签
        if (
            (blockedParameter.blockedTag_Switch && blockedParameter.blockedTag_Array.length > 0) ||
            (blockedParameter.doubleBlockedTag_Switch && blockedParameter.doubleBlockedTag_Array.length > 0)
        ) {
            // 判断请求 API获取视频标签
            getVideoApiTags(videoBv);
        }

        // 是否启用 屏蔽标签
        if (blockedParameter.blockedTag_Switch && blockedParameter.blockedTag_Array.length > 0) {
            // 判断处理 屏蔽标签
            handleBlockedTag(videoBv);
        }

        // 是否启用 屏蔽双重屏蔽标签
        if (blockedParameter.doubleBlockedTag_Switch && blockedParameter.doubleBlockedTag_Array.length > 0) {
            // 判断处理 屏蔽双重屏蔽标签
            handleDoubleBlockedTag(videoBv);
        }

        // 是否需要 API获取视频评论区
        if (
            blockedParameter.blockedFilteredCommentsVideo_Switch ||
            (blockedParameter.blockedTopComment_Switch && blockedParameter.blockedTopComment_Array.length > 0)
        ) {
            // 判断请求 API获取视频评论区
            getVideoApiComments(videoBv);
        }

        // 是否启用 屏蔽精选评论的视频
        if (blockedParameter.blockedFilteredCommentsVideo_Switch) {
            // 判断处理 屏蔽精选评论的视频
            handleBlockedFilteredCommentsVideo(videoBv);
        }

        // 是否启用 屏蔽置顶评论
        if (blockedParameter.blockedTopComment_Switch && blockedParameter.blockedTopComment_Array.length > 0) {
            // 判断处理 屏蔽精选评论的视频
            handleBlockedTopComment(videoBv);
        }

        // 是否启用 白名单Up主和Uid
        if (blockedParameter.whitelistNameOrUid_Switch && blockedParameter.whitelistNameOrUid_Array.length > 0) {
            // 判断处理 白名单Up主和Uid
            handleWhitelistNameOrUid(videoBv);
        }

        // 屏蔽或者取消屏蔽
        blockedOrUnblocked(videoElement, videoBv);

    }
    syncBlockedOverlayAndParentNodeRect();
}

let pendingScan = 0;
function needsNativeScan() {
    return !document.hidden && !document.documentElement.matches('[data-mobile-app-page],[data-mobile-app-active],[data-bili-mobile-me]');
}
function scheduleScan() {
    if (pendingScan || !needsNativeScan()) return;
    pendingScan = setTimeout(() => {
        pendingScan = 0;
        if (needsNativeScan() && !globalThis.BiliVideoHydration?.pending()) FuckYouBilibiliRecommendationSystem();
    }, 180);
}
if (document.readyState === 'complete') scheduleScan();
else window.addEventListener('load', scheduleScan, {once:true});
window.addEventListener('resize', scheduleScan, {passive:true});
document.addEventListener('visibilitychange', scheduleScan);
const playerScanTargets = videoCardSelector + ',' + playerPromotionSelector + ',.rcmd-tab,.trending,.floor-single-card,.feed-card,.bili-feed-card';
new MutationObserver(records => {
    if (pendingScan || !needsNativeScan()) return;
    const playerPage = /\/video\//.test(location.pathname);
    const ignored = '.player-wrap,.bpx-player-container,.blockedOverlay,.bili-ja-zh-original';
    if (records.some(record => {
        if (record.attributeName === 'data-server-rendered') return true;
        const target = record.target;
        if (!(target instanceof Element) || target.closest(ignored) || (playerPage && target.closest('#commentapp'))) return false;
        const withinTarget = !playerPage || target.closest(playerScanTargets);
        return [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element &&
            !node.matches(ignored) && (withinTarget || node.matches(playerScanTargets) || node.querySelector(playerScanTargets)));
    })) scheduleScan();
}).observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
})();

}catch(error){console.error("Bili mobile group 16",error)}}