// Optional player shortcuts below the player, sharing the real player state.
(()=>{
 if(window.top!==window||location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home'||document.getElementById('bili-mobile-shortcuts'))return;
 const key='bili-mobile-external-shortcuts-v1';
 const actions=[['fullscreen','⛶','全屏'],['play','▶','播放 / 暂停'],['mute','♪','静音'],['speed','»','倍速'],['volume','◖','音量'],['subtitles','文','字幕'],['audio','♫','左右耳声音'],['settings','⚙','原生设置'],['quality','HD','画质'],['pip','▣','画中画'],['web','□','网页全屏']];
 const allowed=new Set(actions.map(a=>a[0]));
 const phone=matchMedia('(max-width:699px) and (orientation:portrait)');
 const earlyAnchor=CSS.supports('position-anchor:--bili-playback-shortcuts')&&CSS.supports('width:anchor-size(width)');
 const fullscreenModes=[['quick','快速全屏'],['system','系统全屏'],['transition','快速转系统全屏']];
 const defaults=()=>({enabled:['fullscreen'],align:'right',size:'medium',fullscreenMode:'quick',recommendUploaderLinks:false});
 function read(){
  try{
   const raw=JSON.parse(localStorage.getItem(key));
   if(!raw||!Array.isArray(raw.enabled))return defaults();
   return {
    enabled:[...new Set(raw.enabled.filter(x=>allowed.has(x)))],
    align:['left','center','right'].includes(raw.align)?raw.align:'right',
    size:raw.size==='medium'?'medium':'large',
    fullscreenMode:fullscreenModes.some(([value])=>value===raw.fullscreenMode)?raw.fullscreenMode:'quick',
    recommendUploaderLinks:raw.recommendUploaderLinks===true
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
 </style><div class="bar"><button class="edit" type="button" aria-label="自定义播放器外置快捷键" aria-expanded="false" title="自定义快捷键">⚙</button><div class="actions" role="group" aria-label="播放器外置快捷键"></div></div><div class="panel" hidden></div><div class="editor" hidden></div><div class="status" role="status"></div>`;
 const list=root.querySelector('.actions'),editor=root.querySelector('.editor'),edit=root.querySelector('.edit'),panel=root.querySelector('.panel'),status=root.querySelector('.status');
 function applyRecommendationLinks(){
  document.documentElement.toggleAttribute('data-bili-recommend-uploader-links',config.recommendUploaderLinks);
 }
 function storeConfig(){try{localStorage.setItem(key,JSON.stringify(config));}catch{}}
 function save(){storeConfig();render();renderEditor();}
 function notice(text){status.textContent=text;}
 function metadata(id){return actions.find(a=>a[0]===id);}
 function render(){list.replaceChildren();host.dataset.size=config.size;host.style.setProperty('--align',{left:'flex-start',center:'center',right:'flex-end'}[config.align]);for(const id of config.enabled){const a=metadata(id),button=document.createElement('button');button.type='button';button.className='shortcut';button.dataset.action=id;button.setAttribute('aria-label',a[2]);const icon=document.createElement('span');icon.className='icon';icon.setAttribute('aria-hidden','true');icon.textContent=a[1];const label=document.createElement('span');label.className='label';label.textContent=a[2];button.append(icon,label);button.onclick=event=>{event.stopPropagation();run(id);};list.append(button);}syncLabels();}
 function syncLabels(){if(!video)return;for(const button of list.children){if(button.dataset.action==='play'){button.querySelector('.label').textContent=video.paused?'播放':'暂停';button.querySelector('.icon').textContent=video.paused?'▶':'Ⅱ';button.setAttribute('aria-label',video.paused?'播放':'暂停');}if(button.dataset.action==='mute'){button.querySelector('.label').textContent=video.muted?'取消静音':'静音';button.setAttribute('aria-pressed',String(video.muted));}}if(activePanel==='volume'&&root.activeElement?.type!=='range'){const range=panel.querySelector('input');if(range){range.value=video.muted?0:Math.round(video.volume*100);panel.querySelector('output').textContent=range.value+'%';}}}
 function closePanel(){panel.hidden=true;panel.replaceChildren();activePanel='';}
 function nativeMenu(selector){const target=player?.querySelector(selector);if(!target){notice('播放器尚未提供这个控件');return;}clearTimeout(controlsTimer);player.dataset.mobileShortcutControls='true';target.click();for(const el of [player.querySelector('.bpx-player-control-wrap'),target]){el?.dispatchEvent(new MouseEvent('mouseenter',{view:window}));el?.dispatchEvent(new MouseEvent('mouseover',{bubbles:true,view:window}));}const owner=player;controlsTimer=setTimeout(()=>{delete owner.dataset.mobileShortcutControls;},5000);}
 function openValuePanel(id){if(activePanel===id){closePanel();return;}closePanel();activePanel=id;panel.hidden=false;const row=document.createElement('label');row.className='row';row.append(id==='speed'?'播放倍速':'音量');if(id==='speed'){const select=document.createElement('select');select.setAttribute('aria-label','外置播放倍速');const rates=[.5,.75,1,1.25,1.5,1.75,2,2.5,3];if(!rates.includes(video.playbackRate))rates.push(video.playbackRate);rates.sort((a,b)=>a-b);for(const n of rates){const option=new Option(n+'×',String(n));option.selected=n===video.playbackRate;select.append(option);}select.onchange=()=>{video.playbackRate=Number(select.value);};row.append(select);}else{const range=document.createElement('input'),output=document.createElement('output');range.type='range';range.min='0';range.max='100';range.step='1';range.value=video.muted?0:Math.round(video.volume*100);range.setAttribute('aria-label','外置音量');output.textContent=range.value+'%';range.oninput=()=>{video.muted=false;video.volume=Number(range.value)/100;output.textContent=range.value+'%';};row.append(range,output);}panel.append(row);}
 async function run(id){notice('');if(!player||!video){notice('播放器仍在加载');return;}try{switch(id){case 'fullscreen':if(globalThis.BiliMobileFastFullscreen?.toggle(player,video))break;if(document.fullscreenElement)await document.exitFullscreen();else{const native=player.querySelector('.bpx-player-ctrl-full');if(native)native.click();else await player.requestFullscreen();}break;case 'play':if(video.paused)await video.play();else video.pause();break;case 'mute':video.muted=!video.muted;break;case 'speed':case 'volume':openValuePanel(id);break;case 'subtitles':case 'audio':document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',toggle:false})}));document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('[data-player-tab="'+(id==='audio'?'audio':'subtitles')+'"]')?.click();break;case 'settings':nativeMenu('.bpx-player-ctrl-setting');break;case 'quality':nativeMenu('.bpx-player-ctrl-quality');break;case 'web':player.querySelector('.bpx-player-ctrl-web')?.click();break;case 'pip':if(document.pictureInPictureElement)await document.exitPictureInPicture();else if(video.requestPictureInPicture)await video.requestPictureInPicture();else nativeMenu('.bpx-player-ctrl-pip');break;}}catch{notice('浏览器暂时无法执行这个操作');}syncLabels();}
 function renderEditor(){editor.replaceChildren();const title=document.createElement('h3');title.textContent='播放器外置快捷键';editor.append(title);const hint=document.createElement('div');hint.className='hint';hint.textContent='勾选要放到播放器外面的控件；已选项目可用箭头调整顺序。';editor.append(hint);
  const settings=document.createElement('div');settings.className='row';for(const [key,label,options] of [['fullscreenMode','全屏方式',fullscreenModes],['align','快捷键位置',[['left','左侧'],['center','居中'],['right','右侧']]],['size','快捷键大小',[['large','大按钮'],['medium','标准按钮']]]]){const box=document.createElement('label');box.textContent=label+' ';const select=document.createElement('select');select.setAttribute('aria-label',label);for(const [value,text] of options){const option=new Option(text,value);option.selected=config[key]===value;select.append(option);}select.onchange=()=>{config[key]=select.value;save();};box.append(select);settings.append(box);}editor.append(settings);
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
  const order=[...config.enabled,...actions.map(a=>a[0]).filter(id=>!config.enabled.includes(id))];for(const id of order){const a=metadata(id),row=document.createElement('div');row.className='row';const label=document.createElement('label');label.className='choice';const input=document.createElement('input');input.type='checkbox';input.checked=config.enabled.includes(id);input.setAttribute('aria-label','外置'+a[2]);input.onchange=()=>{config.enabled=input.checked?[...config.enabled,id]:config.enabled.filter(x=>x!==id);save();};label.append(input,a[2]);row.append(label);if(input.checked){for(const [delta,text] of [[-1,'↑'],[1,'↓']]){const b=document.createElement('button');b.type='button';b.className='order';b.textContent=text;b.setAttribute('aria-label',a[2]+(delta<0?'上移':'下移'));const index=config.enabled.indexOf(id);b.disabled=index+delta<0||index+delta>=config.enabled.length;b.onclick=()=>{const next=index+delta;[config.enabled[index],config.enabled[next]]=[config.enabled[next],config.enabled[index]];save();};row.append(b);}}editor.append(row);}const done=document.createElement('button');done.className='done';done.type='button';done.textContent='完成';done.onclick=()=>{editor.hidden=true;edit.setAttribute('aria-expanded','false');};editor.append(done);
 }
 edit.onclick=()=>{editor.hidden=!editor.hidden;edit.setAttribute('aria-expanded',String(!editor.hidden));if(!editor.hidden){closePanel();renderEditor();}};
 function geometry(){const value=(window.visualViewport?.width||innerWidth)/(window.screen?.width||innerWidth),unit=String(Math.max(.5,Math.min(4,value)));if(host.style.getPropertyValue('--u')!==unit)host.style.setProperty('--u',unit);}
 function sync(){
  const wrap=document.querySelector('.video-container-v1 .player-wrap');
  const hydrating=globalThis.BiliVideoHydration?.pending();
  if(!wrap||(hydrating&&(!earlyAnchor||!phone.matches||!document.body))){host.hidden=true;return;}
  const next=wrap.querySelector('.bpx-player-container');
  const sendingBar=!hydrating&&next?.dataset.screen==='normal'
   ?next.querySelector('.bpx-player-sending-bar:has(>.bili-mobile-danmaku-compose)'):null;
  const nextVideo=next?.querySelector('video')||null;
  const parent=hydrating?document.body:sendingBar||wrap;
  host.toggleAttribute('data-early-player',Boolean(hydrating));
  host.toggleAttribute('data-inline',!!sendingBar);
  host.toggleAttribute('data-pending-inline',!sendingBar&&phone.matches);
  if(host.parentElement!==parent)parent.append(host);
  host.style.setProperty('width',sendingBar?'auto':'100%');
  if(sendingBar)host.style.setProperty('flex','1 1 0%');
  else host.style.removeProperty('flex');
  player=next;
  if(video!==nextVideo){
   abort?.abort();abort=new AbortController();video=nextVideo;closePanel();
   if(video)for(const event of ['play','pause','volumechange','ratechange'])video.addEventListener(event,syncLabels,{signal:abort.signal});
   syncLabels();
  }
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement||['web','full'].includes(player?.dataset.screen));
  host.hidden=full;
  if(full){editor.hidden=true;edit.setAttribute('aria-expanded','false');closePanel();}
  geometry();
 }
 function schedule(){if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;sync();});}
 const style=document.createElement('style');style.textContent='#bili-mobile-shortcuts[hidden]{display:none!important}.bpx-player-container[data-mobile-shortcut-controls] .bpx-player-control-wrap,.bpx-player-container[data-mobile-shortcut-controls] .bpx-player-control-bottom{opacity:1!important;visibility:visible!important;transform:none!important}';document.documentElement.append(style);
 const mountSelector='.player-wrap,.bpx-player-container,.bpx-player-sending-bar,.bili-mobile-danmaku-compose,video';
 new MutationObserver(records=>{if(globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))schedule();}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-server-rendered']});for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,sync);window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.addEventListener('storage',event=>{if(event.key===key){config=read();applyRecommendationLinks();render();if(!editor.hidden)renderEditor();}});applyRecommendationLinks();render();sync();
})();

