// Mobile web client: the feed is rendered directly, independently of Bilibili's desktop DOM.
(()=>{
 if(window.top!==window||document.getElementById('bili-mobile-app'))return;
 const html=document.documentElement,basePage=html.dataset.mobileAppPage;
 const host=document.createElement('div');host.id='bili-mobile-app';host.hidden=true;
 host.style.cssText='position:fixed;inset:0 0 calc(60px * var(--u,1) + env(safe-area-inset-bottom));z-index:2147483643;--u:1';
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{display:block;--bg:#151b1f;--surface:#20292f;--muted:#95a5ae;--text:#e4edf0;--accent:#99d7e6;background:var(--bg);color:var(--text);font:calc(14px * var(--u))/1.5 system-ui;color-scheme:dark}:host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}button,input,select{font:inherit}a{color:inherit;text-decoration:none}button{cursor:pointer;border:0;color:inherit;background:transparent;touch-action:manipulation}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
 .screen{height:100%;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}.header{position:sticky;top:0;z-index:3;background:var(--bg);padding:calc(12px * var(--u)) calc(16px * var(--u)) 0}.top{display:flex;align-items:center;gap:calc(10px * var(--u));min-height:calc(42px * var(--u))}.search{display:flex;align-items:center;gap:calc(8px * var(--u));flex:1;min-width:0;border-radius:calc(24px * var(--u));background:var(--surface);padding:0 calc(13px * var(--u));height:calc(42px * var(--u))}.search input{width:100%;min-width:0;background:transparent;color:inherit;border:0;outline:none;touch-action:pan-y;font-size:max(16px,calc(14px * var(--u)))}.search input::placeholder{color:var(--muted)}svg{width:calc(22px * var(--u));height:calc(22px * var(--u));flex:none}.icon{display:grid;place-items:center;flex:none;width:calc(38px * var(--u));height:calc(42px * var(--u));border-radius:50%;color:var(--accent)}.tabs{display:flex;align-items:center;justify-content:center;gap:calc(22px * var(--u));min-height:calc(51px * var(--u));overflow:auto}.tab{padding:calc(13px * var(--u)) calc(7px * var(--u)) calc(11px * var(--u));white-space:nowrap;border-bottom:3px solid transparent;color:var(--muted);font-size:calc(15px * var(--u))}.tab[aria-selected=true]{border-color:var(--accent);color:var(--accent);font-weight:650}.content{padding:calc(6px * var(--u)) calc(14px * var(--u)) calc(20px * var(--u));max-width:1400px;margin:auto}.view{min-height:calc(240px * var(--u))}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(20px * var(--u)) calc(12px * var(--u))}.card{display:block;min-width:0}.cover{position:relative;aspect-ratio:16/10;border-radius:calc(12px * var(--u));overflow:hidden;background:var(--surface)}img{display:block;width:100%;height:100%;object-fit:cover}.metrics{position:absolute;inset:auto 0 0;padding:calc(16px * var(--u)) calc(7px * var(--u)) calc(5px * var(--u));display:flex;justify-content:space-between;gap:4px;color:#fff;background:linear-gradient(transparent,#000b);font-size:calc(10px * var(--u));text-shadow:0 1px 2px #000}.title{font-size:calc(13px * var(--u));font-weight:500;line-height:1.5;margin:calc(8px * var(--u)) 0 calc(4px * var(--u));display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.author{font-size:calc(11px * var(--u));color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.more{display:block;min-height:calc(44px * var(--u));min-width:calc(150px * var(--u));padding:calc(10px * var(--u)) calc(24px * var(--u));margin:calc(24px * var(--u)) auto 0;border-radius:calc(22px * var(--u));background:var(--surface);color:var(--accent)}button:disabled{opacity:.6}.empty{padding:calc(40px * var(--u)) calc(10px * var(--u));text-align:center;color:var(--muted)}.empty h2{font-size:calc(18px * var(--u));color:var(--text);margin:0 0 10px}.empty p{overflow-wrap:anywhere}.primary{display:inline-flex;align-items:center;justify-content:center;background:#334b56;color:var(--accent);border-radius:24px;min-height:calc(42px * var(--u));padding:calc(8px * var(--u)) calc(22px * var(--u));margin:8px}.skeleton{pointer-events:none}.skeleton .cover{background:linear-gradient(110deg,#20292f 30%,#2b373e 45%,#20292f 60%);background-size:250% 100%;animation:shimmer 1.7s linear infinite}.skeleton .line{height:calc(10px * var(--u));background:var(--surface);border-radius:8px;margin-top:calc(10px * var(--u));width:90%}.skeleton .line:last-child{width:55%}.status{color:var(--muted);text-align:center;font-size:calc(12px * var(--u));padding:calc(12px * var(--u))}.dynamic-list{max-width:780px;margin:auto}.dynamic{background:var(--surface);border-radius:calc(16px * var(--u));padding:calc(14px * var(--u));margin-bottom:calc(12px * var(--u))}.byline{display:flex;align-items:center;gap:calc(10px * var(--u));margin-bottom:calc(12px * var(--u))}.avatar{width:calc(38px * var(--u));height:calc(38px * var(--u));border-radius:50%;background:#33424a;flex:none}.byline strong{font-size:calc(14px * var(--u));font-weight:550}.time{font-size:calc(11px * var(--u));color:var(--muted)}.text{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin:calc(10px * var(--u)) 0;line-height:1.65}.pictures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:10px 0}.pictures a{aspect-ratio:1;border-radius:6px;overflow:hidden}.pictures.single{grid-template-columns:minmax(0,1fr);max-width:70%}.pictures.single a{aspect-ratio:4/3}.dynamic .card{border-radius:12px;overflow:hidden;background:#151b1f80}.dynamic .card .cover{aspect-ratio:16/9;border-radius:12px}.dynamic .card .cover img{object-fit:contain}.dynamic .card .title,.dynamic .card .author{padding:0 10px}.dynamic .card .author{padding-bottom:10px}.original{padding:10px;border-radius:10px;background:#151b1f80;margin-top:10px}.detail{display:block;color:var(--accent);font-size:calc(12px * var(--u));padding-top:calc(12px * var(--u))}.search-heading{color:var(--muted);font-size:calc(12px * var(--u));margin:0 0 14px}.back{display:none}.settings{background:var(--surface);padding:16px;border-radius:16px}.settings h2{margin:0 0 12px;font-size:18px}.settings label{display:flex;justify-content:space-between;align-items:center;min-height:48px}.settings select{max-width:60%;padding:8px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid #ffffff20} @keyframes shimmer{to{background-position:-250% 0}}@media(prefers-reduced-motion:reduce){.skeleton .cover{animation:none}}@media(min-width:650px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:1000px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}:host([data-density=list]) .grid:not(.skeleton){grid-template-columns:1fr;max-width:780px;margin:auto}:host([data-density=list]) .grid:not(.skeleton) .card{display:grid;grid-template-columns:40% 1fr;column-gap:12px}:host([data-density=list]) .grid:not(.skeleton) .cover{grid-column:1;grid-row:1 / span 3}:host([data-density=list]) .grid:not(.skeleton) .bili-ja-zh-original,:host([data-density=list]) .grid:not(.skeleton) .author{grid-column:2}:host([data-density=list]) .grid:not(.skeleton) .title{margin-top:2px}
 [data-bili-home-card] .home-card-link{display:block;min-width:0}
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
 .dynamic .card{--bili-card-title-inset:10px}
 .dynamic .card>.author{display:none}
 .screen{display:flex;flex-direction:column;overflow:hidden}
 .header{flex:none}
 .tabs{position:relative}
 .tabs[data-moving-indicator] .tab[aria-selected=true]{border-color:transparent}
 .tabs>.tab-indicator{position:absolute;inset: auto auto 0 0;height:3px;border-radius:4px 4px 0 0;background:var(--accent);pointer-events:none}
 .content{position:relative;flex:1;min-height:0;max-width:none;width:100%;overflow:auto}
 .content:has(>.pager-track:not([hidden])){padding:0;overflow:hidden}
 .pager-track{position:absolute;inset:0;touch-action:pan-y}
 .page-lane{position:absolute;inset:0;overflow:auto;touch-action:pan-y;overscroll-behavior:contain;scrollbar-width:thin;overflow-anchor:none}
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
 const icons={search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',refresh:'<path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5"/>',settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',home:'<path d="m3 10 9-8 9 8v11H7V10h10v11"/>',dynamic:'<circle cx="12" cy="12" r="9"/><path d="M12 3v5m9 4h-5m-4 9v-5m-9-4h5"/>',history:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',message:'<path d="M3 4h18v14H7l-4 4zM7 8h10M7 12h7"/>'};
 const svg=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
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
 applyHomeSettings('home');
 document.addEventListener('bili-page-fonts-state',event=>{
  try{homeFonts={...homeFonts,...JSON.parse(event.detail)};}catch{return;}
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
 function dynamicCard(item){const article=el('article',undefined,'dynamic'),by=link('',item.mid?'https://space.bilibili.com/'+item.mid+'/':item.url,'byline'),name=el('div');name.append(el('strong',item.author),el('div',item.time,'time'));by.append(image(item.face,'avatar',true),name);article.append(by);if(item.text){const text=link(item.text,item.url,'text');text.dataset.biliDynamic=item.key;text.dataset.biliBaseFull=item.text;article.append(text);}if(item.video)article.append(card(item.video,false,true));if(item.pictures?.length){const pics=el('div',undefined,'pictures'+(item.pictures.length===1?' single':''));for(const url of item.pictures){const a=link('',item.url);a.append(image(url));pics.append(a);}article.append(pics);}if(item.extraTitle)article.append(link(item.extraTitle,item.url,'text'));if(item.original){const original=el('div',undefined,'original'),text=el('div',item.original.text,'text');text.dataset.biliDynamic=item.original.key||'';text.dataset.biliBaseFull=item.original.text;original.append(el('div','@'+item.original.author),text);if(item.original.video)original.append(card(item.original.video,false,true));article.append(original);}addDynamicActions(article,item);return article;}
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
  body.append(el('strong',item.author,'session-name'));
  if(item.text)body.append(el('span',item.text,'session-preview'));
  const date=new Date(item.time),today=new Date();
  if(item.time>0&&Number.isFinite(date.getTime())){
   const sameYear=date.getFullYear()===today.getFullYear();
   const sameDay=sameYear&&date.getMonth()===today.getMonth()&&date.getDate()===today.getDate();
   const label=sameDay?date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}):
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
 function state(){const hash=location.hash.replace(/^#\//,'#');if(hash==='#bili-mobile-me/history')return {view:'history'};if(hash==='#bili-mobile-me'||hash.startsWith('#bili-mobile-me/'))return null;if(hash.startsWith('#bili-mobile-')){const [path,query]=hash.slice(13).split('?');if(['home','popular','dynamic','search','settings','messages','history'].includes(path))return {view:path,...Object.fromEntries(new URLSearchParams(query))};return null;}if(basePage==='history')return {view:'history'};if(basePage==='search')return {view:'search',q:new URLSearchParams(location.search).get('keyword')||''};return basePage&&{view:basePage};}
 function go(view,params={}){
  const query=new URLSearchParams(params),hash='#bili-mobile-'+view+(query.size?'?'+query:'');
  if(basePage!=='home'&&(view==='home'||view==='popular')){
   location.assign('https://www.bilibili.com/'+hash);
   return;
  }
  history.pushState({biliMobileApp:true},'',location.pathname+location.search+hash);
  dispatchEvent(new PopStateEvent('popstate'));
 }
 function setNav(view){const nav=document.getElementById('bili-mobile-web-nav');if(!nav)return;const selected=view==='dynamic'?'dynamic':view==='history'?'history':view==='messages'?'message':view?'home':'';for(const a of nav.children){if(a.dataset.mobileNav===selected){if(a.getAttribute('aria-current')!=='page')a.setAttribute('aria-current','page');}else if(a.hasAttribute('aria-current'))a.removeAttribute('aria-current');}}
 function densityFor(scope){return pageOption(scope,'density',scope==='home'?legacyDensity:'grid')==='list'?'list':'grid';}
 function updatePageOptions(scope){
  applyHomeSettings(scope);
  host.dataset.density=densityFor(scope);
  host.toggleAttribute('data-hide-page-translations',pageOption(scope,'translations',true)===false);
  host.style.setProperty('--bili-card-translation-lines',String(pageOption(scope,'titleLines',2)));
 }
 function settings(scope,close){
  const box=el('section',undefined,'settings'),heading=el('h2',settingScopes[scope]+'设置');
  heading.id='page-settings-title';box.append(heading);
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
   if(scope!=='dynamic'){
    const row=el('label','标题译文行数'),field=el('input');
    field.type='number';field.min=1;field.max=20;field.value=pageOption(scope,'titleLines',2);
    field.onchange=()=>{
     if(Number.isInteger(field.valueAsNumber)&&field.valueAsNumber>=1&&field.valueAsNumber<=20)save('titleLines',field.valueAsNumber);
     else field.value=pageOption(scope,'titleLines',2);
    };
    row.append(field);box.append(row);
   }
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
 function rememberScroll(view){
  view.scroll=view.lane.scrollTop;
  if(!view.recommend)return;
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
  const item=view.anchor&&[...view.list.children].find(card=>card.dataset.feedKey===view.anchor.key);
  if(item){
   const top=view.lane.getBoundingClientRect().top;
   view.lane.scrollTop+=item.getBoundingClientRect().top-top-view.anchor.offset;
  }else view.lane.scrollTop=view.scroll||0;
 }
 const tailObserver=new IntersectionObserver(entries=>{
  if(entries.some(entry=>entry.isIntersecting))active?.checkTail?.();
 },{root:content,rootMargin:'0px 0px 320px 0px'});
 function createView(s,key){
  const recommend=s.view==='home',historyView=s.view==='history',auto=recommend||historyView;
  const whisper=s.view==='messages'&&s.type==='whisper';
  const section=el('section',undefined,'view'),lane=el('div',undefined,'page-lane');
  lane.append(section);
  const list=el('div',undefined,whisper?'session-list':['dynamic','messages'].includes(s.view)?'dynamic-list':'grid');
  const status=el('div','','status'),more=button('加载更多',()=>load(),'more'),tail=el('div');
  const front=el('p','','status');
  front.hidden=true;front.setAttribute('role','status');more.hidden=true;tail.style.height='1px';
  const cache=recommend?readRecommendations():null;
  const saved={section,lane,list,recommend,items:[],scroll:Number(cache?.scroll)||0,anchor:cache?.anchor||null,nextPage:cache?.nextPage||1,tail:auto?tail:null};
  const seen=new Set();
  let offset='',cursor=null,mid=null,busy=false,hasMore=true,failed=false,queuedRefresh=false,started=false;
  const skeleton=cache?null:loading(section,s.view);
  section.append(front,list,status,more,tail);
  views.set(key,saved);
  function renderItems(items,prepend=false){
   const batch=[],fragment=document.createDocumentFragment();
   for(const item of items||[]){
    if(!item?.key||seen.has(item.key))continue;
    seen.add(item.key);batch.push(item);
    const node=whisper?sessionCard(item):s.view==='dynamic'?dynamicCard(item):s.view==='messages'?messageCard(item):card(item,recommend||historyView||s.view==='popular');
    node.dataset.feedKey=item.key;
    if(!saved.items.length&&batch.length<=4)for(const img of node.querySelectorAll('img'))img.loading='eager';
    fragment.append(node);
   }
   if(prepend){list.prepend(fragment);saved.items=[...batch,...saved.items];}
   else{list.append(fragment);saved.items.push(...batch);}
   return batch.length;
  }
  function checkTail(){
   if(!auto||active!==saved||busy||failed||!hasMore||!tail.isConnected)return;
   if(tail.getBoundingClientRect().top-lane.getBoundingClientRect().bottom<=320)load();
  }
  saved.checkTail=checkTail;
  saved.refresh=()=>load(true);
  saved.activate=()=>{
   if(saved.resume){const resume=saved.resume;saved.resume=null;resume();}
   if(started)return;
   started=true;
   if(cache){renderItems(cache.items);restoreScroll(saved);}else load();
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
     if(views.get(key)===saved&&active!==saved)await new Promise(resolve=>{saved.resume=resolve;});
     if(views.get(key)!==saved)return;
     if(mid&&data.mid!==mid)throw Object.assign(new Error('登录账号已变化，请刷新列表'),{code:'account-changed'});
     mid=data.mid||null;offset=data.offset||'';cursor=data.cursor||null;saved.nextPage++;
     hasMore=recommend||!!data.hasMore;
     added=renderItems(data.items,prepend);
     if(added||!recommend)break;
    }
    skeleton?.remove();
    section.querySelector('.empty')?.remove();
    if(!seen.size&&!recommend)section.insertBefore(el('div','这里暂时没有内容','empty'),list);
    front.hidden=true;
    if(prepend&&active===saved){
     saved.lane.scrollTop=0;
     rememberScroll(saved);
    }
    if(recommend&&!added){
     failed=true;status.textContent='暂时没有新的推荐';more.textContent='重试';more.hidden=false;
    }else{
     status.textContent=s.view==='search'&&data.total!==null&&data.total!==undefined?'共 '+number(data.total)+' 个结果':!hasMore&&seen.size?'已经到底了':'';
     more.textContent='加载更多';more.hidden=auto||!hasMore;
    }
    persistRecommendations(saved,true);
    if(added)document.dispatchEvent(new Event('bili-web-translation-refresh'));
   }catch(e){
    if(views.get(key)!==saved)return;
    skeleton?.remove();status.textContent='';failed=true;front.hidden=true;
    if(!seen.size&&!recommend){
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
     if(queuedRefresh){queuedRefresh=false;load(true);}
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
 new ResizeObserver(()=>{if(!host.hidden&&!swipe&&!settle)syncTabIndicator();}).observe(tabs);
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
  if(group&&items.length>1){tabs.append(indicatorBar);syncTabIndicator();}
 }
 function resetMotion(){
  settle?.cancel();settle=null;swipe=null;
  cancelAnimationFrame(swipeFrame);swipeFrame=0;
  syncTabIndicator();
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
   for(const existing of views.keys())discardView(existing);
   likedDynamics.clear();commentLikes.clear();
   try{sessionStorage.removeItem(recommendKey);sessionStorage.removeItem(recommendScrollKey);}catch{}
   currentKey='';
  }
  if(currentKey===key&&!refresh&&!forceLayout)return;
  const previous=active;
  if(active){
   if(active.recommend&&views.get(currentKey)===active){rememberScroll(active);persistRecommendations(active);}
   if(refresh&&active.recommend&&currentKey===key){active.refresh();return;}
   if(active.tail)tailObserver.unobserve(active.tail);
   active.lane.inert=true;
  }
  resetMotion();
  if(track)track.hidden=true;
  host.hidden=!s;
  host.dataset.feedView=s?.view||'';
  html.toggleAttribute('data-mobile-app-active',!!s);
  currentKey=key;
  active=null;
  track=null;
  for(const child of content.children)if(!child.classList.contains('pager-track')){child.remove();break;}
  if(!s){
   if(location.hash.startsWith('#bili-mobile-me')||location.hash.startsWith('#/bili-mobile-me'))document.querySelectorAll('video').forEach(v=>v.pause());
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
  views.delete(key);views.set(key,active);
  for(const [stale,view] of views){
   if(views.size<=12)break;
   if(view.lane.parentElement!==track)discardView(stale);
  }
  const selected=active;
  requestAnimationFrame(()=>{if(active===selected)selected.activate();});
  if(active.tail){
   tailObserver.observe(active.tail);
   requestAnimationFrame(active.checkTail);
  }
  document.dispatchEvent(new Event('bili-web-translation-refresh'));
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
 addEventListener('pagehide',saveActiveRecommendations);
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
 let lastWidth=0;
 function geometry(){
  const width=innerWidth,screenWidth=window.screen?.width||width;
  const u=String(Math.max(.5,Math.min(4,width/screenWidth)));
  if(lastWidth!==u){host.style.setProperty('--u',u);lastWidth=u;}
  const nav=document.getElementById('bili-mobile-web-nav');
  if(nav&&nav.style.getPropertyValue('--nav-unit')!==u)nav.style.setProperty('--nav-unit',u);
  const mine=document.getElementById('bili-mobile-me'),bottom='calc(60px * '+u+' + env(safe-area-inset-bottom))';
  if(mine&&mine.style.bottom!==bottom)mine.style.bottom=bottom;
 }
 function installNav(){const nav=document.getElementById('bili-mobile-web-nav');if(!nav)return;for(const [i,name] of ['home','dynamic','history','message'].entries()){const a=nav.children[i];if(!a||a.dataset.mobileNav)continue;a.dataset.mobileNav=name;const icon=a.querySelector('span');if(icon)icon.innerHTML=svg(name);a.href=(name==='home'&&basePage!=='home'?'https://www.bilibili.com/':'')+'#bili-mobile-'+name;a.onclick=e=>{e.preventDefault();go(name==='message'?'messages':name);};}geometry();}
 let legacyDensity='grid';
 try{if(localStorage.getItem('bili-mobile-feed-density')==='list')legacyDensity='list';}catch{}
 document.addEventListener('play',e=>{if((!host.hidden||html.hasAttribute('data-bili-mobile-me'))&&e.target instanceof HTMLMediaElement)e.target.pause();},true);
 new MutationObserver(records=>{
  if(records.some(record=>[...record.addedNodes].some(node=>node.id==='bili-mobile-web-nav'||node.id==='bili-mobile-me')))installNav();
 }).observe(html,{childList:true});installNav();addEventListener('popstate',()=>route());addEventListener('hashchange',()=>route());addEventListener('pageshow',e=>{if(e.persisted){route();active?.checkTail?.();}});addEventListener('resize',geometry);window.visualViewport?.addEventListener('resize',geometry);
 route();
 const storageKeys=Object.keys(settingScopes).map(scope=>pageSettingsKey+scope);
 globalThis.chrome?.storage?.local.get(storageKeys).then(stored=>{
  let changed=false;
  for(const scope of Object.keys(settingScopes)){
   const value=stored[pageSettingsKey+scope];
   if(value&&JSON.stringify(value)!==JSON.stringify(pageSettings[scope])){pageSettings[scope]=value;changed=true;}
  }
  if(changed)route(false,true);
 }).catch(()=>{});
})();
