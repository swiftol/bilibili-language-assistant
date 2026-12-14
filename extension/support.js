if(["www.bilibili.com","t.bilibili.com","space.bilibili.com","search.bilibili.com","message.bilibili.com"].includes(location.hostname)){try{
(() => {
  const kanji = /[\u3400-\u9fff々]/u;
  const readings = new Map();
  const pending = new Map();

  async function annotate(text) {
    if (!kanji.test(text)) return text;
    if (readings.has(text)) return readings.get(text);
    if (pending.has(text)) return pending.get(text);

    let timeout;
    const deadline = new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('读音词典加载超时')), 12000);
    });
    const request = Promise.resolve().then(() => chrome.runtime.sendMessage({type: 'bili-kana-annotate', text}));
    const job = Promise.race([request, deadline])
      .then(result => {
        if (typeof result?.text !== 'string') throw new Error('读音词典加载失败');
        if (text.length <= 1000) {
          readings.set(text, result.text);
          if (readings.size > 500) readings.delete(readings.keys().next().value);
        }
        return result.text;
      }).finally(() => {
        clearTimeout(timeout);
        pending.delete(text);
      });
    pending.set(text, job);
    return job;
  }

  globalThis.BiliKana = {annotate};
  window.addEventListener('message', async event => {
    const data = event.data;
    if (event.source !== window || event.origin !== location.origin || data?.source !== 'bili-kana-request' ||
        typeof data.id !== 'string' || typeof data.text !== 'string' || data.text.length > 50000) return;
    try {
      const text = await annotate(data.text);
      window.postMessage({source: 'bili-kana-result', id: data.id, text}, location.origin);
    } catch {
      window.postMessage({source: 'bili-kana-result', id: data.id, error: true}, location.origin);
    }
  });
})();

}catch(error){console.error("Bili mobile group 9",error)}}
;
if(["www.bilibili.com"].includes(location.hostname)){try{
// Resolve the native cover link in both extension worlds so actions follow the card.
(() => {
  const cardSelector = '.bili-video-card,.video-page-card-small,a.card,a.video-row,[data-bili-home-card]';
  const coverSelector = '.bili-video-card__image--link,a[href*="/video/"],.cover,.video-cover';
  function videoId(card) {
    const href = card?.href || card?.querySelector('a[href*="/video/"]')?.href;
    if (!href) return '';
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return '';
    return url.pathname.match(/\/video\/(BV[\w]+)(?:\/|$)/)?.[1] || '';
  }
  function matches(key, bvid) {
    if (typeof key !== 'string' || !bvid) return false;
    const controls = document.getElementById(key) || ['bili-mobile-app','bili-mobile-me']
      .map(id => document.getElementById(id)?.shadowRoot?.getElementById(key)).find(Boolean);
    return controls?.matches('[data-bili-card-actions]') &&
      videoId(controls.closest(cardSelector)) === bvid;
  }
  globalThis.BiliVideoCardContext = { cardSelector, coverSelector, videoId, matches };
})();

;
(() => {
  const {cardSelector, coverSelector, videoId} = BiliVideoCardContext;
  const blockedVideos = new Set(), blockedUploaders = new Set();
  const style = document.createElement('style');
  style.textContent = `
    [data-bili-blocked-card],.feed-card:has(> .bili-video-card[data-bili-blocked-card]){display:none!important}
    .video-page-card-small .framepreview-box:has(> [data-bili-card-actions]){position:relative}
    [data-bili-card-actions] {
      position:absolute; top:8px; right:42px; display:flex; gap:5px;
      color:white; z-index:3; opacity:0; pointer-events:none;
    }
    :is(.bili-video-card,.video-page-card-small,.card,.video-row):not([data-bili-home-card]):is(:hover,:focus-within) [data-bili-card-actions] {
      opacity:1; pointer-events:auto;
    }
    @media (hover:none), (pointer:coarse) {
      [data-bili-card-actions]{opacity:1;pointer-events:auto;top:auto;bottom:4px;right:4px}
      .bili-video-card [data-bili-card-actions]{top:4px;bottom:auto;right:42px}
      :is(.video-page-card-small,.video-row) [data-bili-card-actions]{
        top:4px;left:4px;right:auto;bottom:auto;z-index:6
      }
    }
    .dynamic .card .cover {position:relative!important;}
    .dynamic .card .cover > [data-bili-card-actions] {
      opacity:1;pointer-events:auto;top:auto;bottom:4px;right:4px;
    }
    [data-bili-card-actions] button {
      touch-action:none; -webkit-touch-callout:none; user-select:none;
      box-sizing:border-box; display:grid; place-items:center;
      width:28px; height:28px; padding:0; border:1px solid #486073; border-radius:8px;
      background:#101923e8; color:#edf4fb; cursor:pointer;
    }
    [data-bili-card-actions] button:hover,
    [data-bili-card-actions] button:focus-visible { background:#223747; border-color:#83ebce; }
    [data-bili-card-actions] button:disabled { opacity:.5; cursor:wait; }
    [data-bili-card-actions] svg { width:19px; height:19px; pointer-events:none; }
    :host-context(html[data-bili-mobile-layout="1"]) [data-bili-card-action=favorite],
    html[data-bili-mobile-layout="1"] [data-bili-card-action=favorite] { touch-action:pan-y!important; }
    [data-bili-home-card] { position:relative; isolation:isolate; }
    [data-bili-home-card] > [data-bili-card-actions] {
      position:absolute; inset:4px calc(var(--home-cover-right,0%) + 4px) auto 4px;
      display:flex; justify-content:space-between; gap:0; opacity:1; pointer-events:none;
    }
    [data-bili-home-card] [data-action-slot] { display:flex; flex-direction:column; gap:3px; pointer-events:none; }
    [data-bili-home-card] [data-action-slot][hidden] { display:none; }
    [data-bili-home-card] [data-bili-card-action] { width:24px; height:24px; border-radius:6px; pointer-events:auto; }
    [data-bili-home-card] [data-bili-card-action] svg { width:15px; height:15px; }
  `;
  (document.head || document.documentElement).append(style);

  function button(action, label, path) {
    const control = document.createElement('button');
    control.type = 'button';
    control.dataset.biliCardAction = action;
    control.title = label;
    control.setAttribute('aria-label', label);
    control.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
    return control;
  }

  function attach(card) {
    if (globalThis.BiliVideoHydration?.pending() && card.closest('#app')) return;
    const bvid = videoId(card);
    const mid = card.dataset.biliUploader || card.querySelector('a[href*="space.bilibili.com/"]')?.href.match(/space\.bilibili\.com\/([1-9]\d*)(?=[/?#]|$)/)?.[1];
    const blocked = blockedVideos.has(bvid) || blockedUploaders.has(mid);
    card.toggleAttribute('data-bili-blocked-card', blocked);
    if (blocked) return;
    const previous = card.querySelector('[data-bili-card-actions]');
    if (card.closest('[data-bili-favorite-folder-videos]') &&
        !card.getRootNode().host?.hasAttribute('data-bili-show-folder-wheel')) {
      previous?.remove();
      return;
    }
    const home = card.hasAttribute('data-bili-home-card');
    if (previous?.dataset.biliCardActions === bvid) {
      if (home) placeHomeControls(previous);
      return;
    }
    previous?.remove();
    if (!bvid) return;
    const dynamic = !!card.closest('.dynamic') && card.matches('a.card');
    const cover = card.querySelector(home || dynamic ? '.cover' : coverSelector);
    if (!cover) return;
    const controls = document.createElement('div');
    controls.id = 'bili-card-actions-' + crypto.randomUUID();
    controls.dataset.biliCardActions = bvid;
    controls.append(
      button('favorite', home ? '按住拖到收藏夹，松手确认' : '收藏轮盘（点击打开，或长按拖动）', '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>')
    );
    if (home) {
      for (const name of ['cover-left','cover-right','hidden']) {
        const slot = document.createElement('div');
        slot.dataset.actionSlot = name;
        slot.hidden = name === 'hidden';
        controls.append(slot);
      }
      card.append(controls);
      placeHomeControls(controls);
    } else if (dynamic) {
      cover.append(controls);
    } else {
      const wrapper = cover.parentElement;
      if (!wrapper.matches('.video-page-card-small .framepreview-box') && getComputedStyle(wrapper).position === 'static') {
        wrapper.style.position = 'relative';
      }
      cover.after(controls);
    }
  }

  function placeHomeControls(controls) {
    const host = controls.getRootNode().host;
    for (const control of controls.querySelectorAll('[data-bili-card-action]')) {
      const position = host?.dataset[control.dataset.biliCardAction+'Position'];
      const slot = [...controls.children].find(node => node.dataset.actionSlot === position)
        || controls.querySelector('[data-action-slot="cover-left"]');
      if (control.parentElement !== slot) slot.append(control);
    }
  }

  const recommendedCard = '.video-page-card-small';
  const recommendationParts = coverSelector + ',a[href*="space.bilibili.com/"]';
  function hasRecommendationPart(node) {
    return node instanceof Element && (node.matches(recommendationParts) || node.querySelector(recommendationParts));
  }

  function collect(node, cards) {
    if (!(node instanceof Element)) return;
    const card = node.closest(cardSelector);
    // Title translations and thumbnail repaints do not change a video's actions.
    if (card && (card === node || !card.matches(recommendedCard) || hasRecommendationPart(node))) cards.add(card);
    node.querySelectorAll(cardSelector).forEach(candidate => cards.add(candidate));
  }

  const observer = new MutationObserver(records => {
    const cards = new Set();
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-bili-show-folder-wheel') {
          record.target.shadowRoot?.querySelectorAll('[data-bili-favorite-folder-videos] a.video-row').forEach(card => cards.add(card));
        } else if (record.attributeName === 'data-server-rendered') {
          if (!record.target.hasAttribute('data-server-rendered')) collect(record.target, cards);
        } else if (record.target.matches(coverSelector)) collect(record.target, cards);
        else if (record.target.matches('a')) {
          const card = record.target.closest(recommendedCard);
          if (card) cards.add(card);
        }
      } else {
        for (const node of record.addedNodes) {
          if (node instanceof Element && !node.closest('[data-bili-card-actions]')) collect(node, cards);
        }
        if (record.removedNodes.length && record.target instanceof Element) {
          const card = record.target.closest(recommendedCard);
          if (card && [...record.removedNodes].some(hasRecommendationPart)) cards.add(card);
        }
      }
    }
    for (const card of cards) if (card.isConnected) attach(card);
  });
  const watched = new WeakSet();
  function watch(root) {
    if (!root || watched.has(root)) return;
    watched.add(root);
    if (root instanceof ShadowRoot) {
      root.append(style.cloneNode(true));
      if (root.host.id === 'bili-mobile-me') {
        observer.observe(root.host, {attributes:true, attributeFilter:['data-bili-show-folder-wheel']});
      }
      if (root.host.id === 'bili-mobile-app') root.host.addEventListener('bili-home-card-actions-change', () => {
        root.querySelectorAll('[data-bili-home-card] > [data-bili-card-actions]').forEach(placeHomeControls);
      });
    }
    root.querySelectorAll(cardSelector).forEach(attach);
    observer.observe(root, {childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'data-server-rendered']});
  }
  function watchMobileCards() {
    for (const id of ['bili-mobile-app','bili-mobile-me']) watch(document.getElementById(id)?.shadowRoot);
  }
  globalThis.BiliCardActions={
    hideBlockedUploader(bvid,mid){
      if(/^BV[\w]+$/.test(bvid))blockedVideos.add(bvid);
      if(/^[1-9]\d*$/.test(mid))blockedUploaders.add(mid);
      for(const scope of [document,...['bili-mobile-app','bili-mobile-me'].map(id=>document.getElementById(id)?.shadowRoot)])scope?.querySelectorAll(cardSelector).forEach(attach);
    }
  };
  if (document.body) watch(document.body);
  else document.addEventListener('DOMContentLoaded', () => watch(document.body), {once:true});
  watchMobileCards();
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.id === 'bili-mobile-app' || node.id === 'bili-mobile-me'))) {
      watchMobileCards();
    }
  }).observe(document.documentElement, {childList:true});
})();

;
// Shared ordered-ring model. Sector count always follows item count.
(function(root){
 const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
 const folderId=v=>/^\d+$/.test(String(v))?String(v):'';
 function normalize(value={},folders=[]){if(!value||typeof value!=='object'||Array.isArray(value))value={};let layers;
  if(Array.isArray(value.layers)&&value.layers.length)layers=value.layers;
  else if(Array.isArray(value.pinned))layers=[{slots:value.pinned}];
  else layers=[{slots:folders.slice(0,6).map(f=>f.id)},{slots:folders.slice(6,22).map(f=>f.id)}];
  layers=layers.map(item=>{const layer=item&&typeof item==='object'?item:{},raw=Array.isArray(layer.slots)?layer.slots:[],limit=value.version>=3?64:Math.max(0,Math.min(64,Math.round(finite(layer.count,raw.length))));const slots=raw.slice(0,limit).map(folderId).filter(Boolean);return {count:slots.length,rotation:((finite(layer.rotation,0)%360)+360)%360,slots};});
  const visibleCount=(value,fallback)=>Math.max(1,Math.min(layers.length,Math.round(finite(value,fallback))));
  return {version:3,layers,visibleLayers:visibleCount(value.visibleLayers,2),mobileVisibleLayers:visibleCount(value.mobileVisibleLayers,1),autoDefault:value.autoDefault!==false,defaultFolderId:folderId(value.defaultFolderId)};
 }
 function geometry(config,width,height,start=0){const first=Math.max(0,Math.min(config.layers.length-1,start)),layers=config.layers.slice(first,first+config.visibleLayers);let inner=40;const rings=layers.map((layer,i)=>{const radius=Math.max(inner+60,layer.count*80/(2*Math.PI)),outer=radius+48,r={index:first+i,count:layer.count,rotation:layer.rotation,inner,radius,outer};inner=outer+10;return r;});const outer=rings.at(-1)?.outer||150,scale=Math.max(Number.EPSILON,Math.min(1,(Math.min(width,height)-24)/(2*outer)));return {rings:rings.map(r=>({...r,inner:r.inner*scale,radius:r.radius*scale,outer:r.outer*scale})),scale,outer:outer*scale,start:first};}
 function assignments(config,folders){const byId=new Map(folders.map(f=>[String(f.id),f]));return config.layers.flatMap((layer,layerIndex)=>layer.slots.map((id,slotIndex)=>{const f=byId.get(id);return f?{...f,layerIndex,slotIndex,count:layer.count,rotation:layer.rotation}:null;}).filter(Boolean));}
 function insert(config,targetLayer,targetIndex,payload){const copy=normalize(config),target=copy.layers[targetLayer];if(!target)throw Error('目标层已改变，请重试');let at=Math.max(0,Math.min(target.slots.length,Math.round(finite(targetIndex,target.slots.length)))),id;
  if(Array.isArray(payload.from)){const [a,b]=payload.from,source=copy.layers[a];if(!source||!Number.isInteger(b)||!source.slots[b])throw Error('拖动项目已改变，请重试');id=source.slots.splice(b,1)[0];if(a===targetLayer&&b<at)at--;}
  else{id=folderId(payload.folder);if(!id)throw Error('请选择收藏夹');const existing=target.slots.indexOf(id);if(existing>=0){target.slots.splice(existing,1);if(existing<at)at--;}}
  if(target.slots.length>=64)throw Error('本层最多放 64 项，可以增加一层');target.slots.splice(at,0,id);copy.layers.forEach(layer=>layer.count=layer.slots.length);return normalize(copy);
 }
 function swap(config,sourceLayer,sourceIndex,targetLayer,targetIndex){
  const copy=normalize(config);
  const source=copy.layers[sourceLayer]?.slots;
  const target=copy.layers[targetLayer]?.slots;
  if(!Number.isInteger(sourceIndex)||!Number.isInteger(targetIndex)||!source?.[sourceIndex]||!target?.[targetIndex]){
   throw Error('拖动位置已改变，请重试');
  }
  [source[sourceIndex],target[targetIndex]]=[target[targetIndex],source[sourceIndex]];
  return copy;
 }
 function remove(config,layer,index){const copy=normalize(config),ring=copy.layers[layer];if(!ring||!Number.isInteger(index)||!ring.slots[index])throw Error('项目已改变，请重试');ring.slots.splice(index,1);ring.count=ring.slots.length;return normalize(copy);}
 const api={normalize,geometry,assignments,insert,swap,remove};root.BiliWheelConfig=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);

;
// One insertion / extraction editor shared by the page panel and popup.
(function(root){
 function mount(container,adapter){
  const style=document.createElement('style');style.textContent=`.wheel-editor{font:13px system-ui;color:inherit}.wheel-editor button,.wheel-editor input,.wheel-editor select{font:inherit}.wheel-editor button{cursor:pointer;padding:6px 9px;border:1px solid #648e86;border-radius:6px;background:#173c3a;color:#ecfff9}.wheel-editor input,.wheel-editor select{padding:4px;border:1px solid #6d8c88;border-radius:5px;box-sizing:border-box}.wheel-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.wheel-toolbar input[type=number]{width:60px}.wheel-editor select{max-width:100%}.wheel-columns{display:flex;gap:12px;flex-wrap:wrap}.wheel-preview{position:relative;flex:1 1 230px;min-width:min(100%,220px);max-width:380px;aspect-ratio:1;min-height:220px;align-self:start;background:#0a1a24;border-radius:12px;overflow:hidden}.wheel-preview .slot{position:absolute;transform:translate(-50%,-50%);border-radius:6px;padding:2px;background:#203d48;color:#dcfff8;font-size:10px;min-height:22px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wheel-preview .gap{position:absolute;transform:translate(-50%,-50%);width:18px;height:18px;padding:0!important;border-style:dashed!important;border-radius:50%;font-size:12px}.wheel-preview .circle{position:absolute;border:1px dashed #6ab4a688;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}.wheel-slot-list{flex:1 1 195px;min-width:0;max-height:360px;overflow:auto}.wheel-tray{display:flex;align-items:center;flex-wrap:wrap;gap:3px;min-height:65px;padding:8px;border:1px dashed #6a9f94;border-radius:9px}.wheel-chip{display:inline-flex;align-items:center;gap:5px;padding:7px;border:1px solid #79ab9e;border-radius:7px;background:#203d48;cursor:grab}.wheel-chip .name{max-width:110px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wheel-chip button{padding:1px 5px!important}.wheel-tray .gap{width:14px;min-height:34px;padding:0!important;border-style:dashed!important;color:#86c8b5}.wheel-pool{display:flex;flex-wrap:wrap;gap:6px;min-height:54px;max-height:380px;overflow:auto;padding:9px;border:1px dashed #779f99;border-radius:9px;margin:8px 0}.wheel-folder{cursor:grab!important;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wheel-note{font-size:12px;line-height:1.6;color:#a8c8cf}.wheel-policy{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:10px 0}.wheel-policy input{width:auto!important}.wheel-policy select{max-width:230px}.wheel-status{min-height:1.4em;color:#8de8d0;font-size:12px}.wheel-editor [data-drag-over=true]{outline:2px solid #71e3c3!important;background:#286d62!important}.wheel-count{color:#71e3c3;font-weight:600}`;container.append(style);
  const body=document.createElement('div');body.className='wheel-editor';container.append(body);let data=null,config=null,currentLayer=0,undo=[],picked=null,saveNumber=0,layout=null;
  const touch=matchMedia('(pointer:coarse)');
  const visibleLayersKey=touch.matches?'mobileVisibleLayers':'visibleLayers';
  style.textContent+=`
   .wheel-editor :is(.wheel-preview,.wheel-slot-list){user-select:none;-webkit-touch-callout:none}
   @media(pointer:coarse){
    .wheel-editor :is(.wheel-slot-list,.wheel-pool){max-height:none;overflow:visible;touch-action:pan-y}
    .wheel-editor :is(.wheel-folder,.slot,.wheel-chip){-webkit-user-drag:none}
   }
  `;
  body.addEventListener('contextmenu',event=>{
   if(!event.target.closest('input,textarea,[contenteditable=true]'))event.preventDefault();
  },true);
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const top=el('div');top.className='wheel-toolbar';const refresh=el('button','刷新收藏夹'),undoButton=el('button','撤销上次修改');top.append(refresh,undoButton);body.append(top);const createBar=el('form');createBar.className='wheel-toolbar';const folderName=el('input');folderName.type='text';folderName.maxLength=20;folderName.placeholder='新收藏夹名称';folderName.setAttribute('aria-label','新收藏夹名称');const privateBox=el('input');privateBox.type='checkbox';privateBox.checked=true;const privateLabel=el('label');privateLabel.append(privateBox,' 私密');const joinBox=el('input');joinBox.type='checkbox';joinBox.checked=true;const joinLabel=el('label');joinLabel.append(joinBox,' 加入当前轮盘层');const createButton=el('button','新建收藏夹');createButton.type='submit';createBar.append(folderName,privateLabel,joinLabel,createButton);body.append(createBar);const status=el('div');status.className='wheel-status';status.setAttribute('role','status');body.append(status);
  const note=el('p',touch.matches?'点选收藏夹，再点目标或“＋”。选中轮盘里的项目后，点可用收藏夹区域的空白处即可移出。':'拖到已有收藏夹上可交换位置；拖到“＋”可插入或跨层移动。拖回右侧列表可从轮盘移出。');note.className='wheel-note';body.append(note);
  const policy=el('div');policy.className='wheel-policy';const autoLabel=el('label'),auto=el('input');auto.type='checkbox';auto.dataset.autoDefault='';autoLabel.append(auto,document.createTextNode('同时收藏到默认收藏夹'));const defaultSelect=el('select');defaultSelect.setAttribute('aria-label','同时收藏的默认收藏夹');policy.append(autoLabel,defaultSelect);body.append(policy);
  const bar=el('div');bar.className='wheel-toolbar';const layerSelect=el('select');layerSelect.setAttribute('aria-label','编辑轮盘层');const count=el('input');count.type='number';count.readOnly=true;count.setAttribute('aria-label','当前层格数');count.title='随拖入和移出自动变化';count.className='wheel-count';const rotation=el('input');rotation.type='number';rotation.step='5';rotation.setAttribute('aria-label','当前层旋转角度');const visible=el('input');visible.type='number';visible.min='1';visible.setAttribute('aria-label','同时显示层数');
  const add=el('button','增加一层'),removeLayer=el('button','删除当前层'),clear=el('button','清空这一层布局');
  bar.append(layerSelect);
  for(const [title,input] of [['自动等分',count],['旋转°',rotation],['显示层数',visible]]){
   const label=el('label',title);
   label.append(input);
   bar.append(label);
  }
  bar.append(add,removeLayer);body.append(bar);
  const columns=el('div');columns.className='wheel-columns';const preview=el('div');preview.className='wheel-preview';preview.setAttribute('aria-label','轮盘位置预览');const list=el('div');list.className='wheel-slot-list';const trayTitle=el('p','当前层顺序（拖到间隙插入）'),tray=el('div');tray.className='wheel-tray';tray.setAttribute('aria-label','当前层收藏夹顺序');list.append(trayTitle,tray,clear);columns.append(preview,list);body.append(columns);
  const poolLabel=el('p','可用收藏夹／移出区域：把轮盘里的项目拖回这里，即从轮盘移出（不会删除实际收藏）。');poolLabel.className='wheel-note';const pool=el('div');pool.className='wheel-pool';pool.setAttribute('aria-label','可用收藏夹和移出区域');list.prepend(poolLabel,pool);trayTitle.hidden=true;tray.hidden=true;clear.hidden=true;
  const controls=el('div');controls.hidden=true;
  controls.append(createBar,note,policy,bar,columns);
  body.append(controls);
  undoButton.disabled=true;
  createButton.dataset.biliPrimary='';
  const serialize=payload=>JSON.stringify(payload),parse=e=>{try{return JSON.parse(e.dataTransfer.getData('application/x-bili-wheel'));}catch{return null;}};
  function remember(){undo.push(JSON.stringify(config));if(undo.length>30)undo.shift();}
  async function save(){const id=++saveNumber;try{await adapter.saveConfig(config,data);if(id===saveNumber&&!status.textContent.startsWith('已创建'))status.textContent='已保存';}catch(error){status.textContent=error.message;}}
  function change(fn){const before=JSON.stringify(config);try{const next=fn();if(next)config=next;config=BiliWheelConfig.normalize(config,data.folders);undo.push(before);if(undo.length>30)undo.shift();currentLayer=Math.min(currentLayer,config.layers.length-1);render();save();}catch(error){config=JSON.parse(before);status.textContent=error.message;}}
  function insertAt(layer,index,payload){if(!payload)return;change(()=>BiliWheelConfig.insert(config,layer,index,payload));picked=null;}
  function dropOnSlot(layer,index,payload){
   if(!Array.isArray(payload?.from)){insertAt(layer,index,payload);return;}
   const [sourceLayer,sourceIndex]=payload.from;
   if(sourceLayer===layer&&sourceIndex===index){picked=null;status.textContent='已取消选择';return;}
   change(()=>BiliWheelConfig.swap(config,sourceLayer,sourceIndex,layer,index));
   picked=null;
  }
  function removeAt(layer,index){change(()=>BiliWheelConfig.remove(config,layer,index));}
  function dropTarget(node,callback){node.ondragover=e=>{e.preventDefault();e.stopPropagation();node.dataset.dragOver='true';};node.ondragleave=()=>delete node.dataset.dragOver;node.ondrop=e=>{e.preventDefault();e.stopPropagation();delete node.dataset.dragOver;callback(parse(e),e);};}
  function draggable(node,layer,index){node.draggable=!touch.matches;node.ondragstart=e=>e.dataTransfer.setData('application/x-bili-wheel',serialize({from:[layer,index]}));}
  function pressSlot(layer,index){
   currentLayer=layer;
   if(picked){dropOnSlot(layer,index,picked);return;}
   if(touch.matches){picked={from:[layer,index]};status.textContent='已选中；点另一项交换，或点“＋”移动';}
   else render();
  }
  function gap(layer,index){const button=el('button','＋');button.type='button';button.className='gap';button.dataset.insertIndex=index;button.setAttribute('aria-label',`插入到第${layer+1}层第${index+1}位`);button.onclick=()=>{if(picked)insertAt(layer,index,picked);else status.textContent='把右侧收藏夹拖到这里，或先点击收藏夹再点“＋”';};dropTarget(button,payload=>insertAt(layer,index,payload));return button;}
  function renderPreview(){if(!config)return;preview.replaceChildren();const w=preview.clientWidth||280,h=preview.clientHeight||w,visibleLayers=config[visibleLayersKey],start=Math.floor(currentLayer/visibleLayers)*visibleLayers;layout=BiliWheelConfig.geometry({...config,visibleLayers},w,h,start);const names=new Map(data.folders.map(f=>[f.id,f.title]));
   for(const ring of layout.rings){const circle=el('div');circle.className='circle';Object.assign(circle.style,{left:w/2+'px',top:h/2+'px',width:2*ring.outer+'px',height:2*ring.outer+'px'});preview.append(circle);
    if(!ring.count){const empty=el('button',`第${ring.index+1}层 · 拖入收藏夹`);empty.className='slot';empty.dataset.emptyLayer='';empty.style.cssText=`left:${w/2}px;top:${h/2-ring.radius}px;width:min(110px,95%)`;empty.setAttribute('aria-label',`拖入第${ring.index+1}层`);dropTarget(empty,payload=>insertAt(ring.index,0,payload));empty.onclick=()=>{currentLayer=ring.index;if(picked)insertAt(ring.index,0,picked);else render();};preview.append(empty);continue;}
    for(let slot=0;slot<ring.count;slot++){const angle=-Math.PI/2+ring.rotation*Math.PI/180+slot*2*Math.PI/ring.count,id=config.layers[ring.index].slots[slot],name=names.get(id)||'不可用收藏夹',button=el('button',name);button.type='button';button.className='slot';button.dataset.layer=ring.index;button.dataset.slot=slot;button.title=`第${ring.index+1}层第${slot+1}项：${name}`;button.setAttribute('aria-label',button.title);draggable(button,ring.index,slot);
     Object.assign(button.style,{left:(w/2+ring.radius*Math.cos(angle))+'px',top:(h/2+ring.radius*Math.sin(angle))+'px',width:Math.max(24,Math.min(86,2*ring.radius*Math.sin(Math.PI/Math.max(2,ring.count))-3))+'px'});button.onclick=()=>pressSlot(ring.index,slot);dropTarget(button,payload=>dropOnSlot(ring.index,slot,payload));preview.append(button);
     const insertion=gap(ring.index,slot),a=angle-Math.PI/ring.count;insertion.dataset.layer=ring.index;Object.assign(insertion.style,{left:(w/2+ring.radius*Math.cos(a))+'px',top:(h/2+ring.radius*Math.sin(a))+'px'});preview.append(insertion);
    }
   }
  }
  dropTarget(preview,(payload,e)=>{if(!layout)return;const rect=preview.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,d=Math.hypot(x,y),ring=layout.rings.reduce((a,b)=>Math.abs(a.radius-d)<Math.abs(b.radius-d)?a:b);if(!ring.count){insertAt(ring.index,0,payload);return;}const angle=((Math.atan2(y,x)+Math.PI/2-ring.rotation*Math.PI/180)%(2*Math.PI)+2*Math.PI)%(2*Math.PI),sector=angle/(2*Math.PI/ring.count);if(Array.isArray(payload?.from))dropOnSlot(ring.index,Math.round(sector)%ring.count,payload);else insertAt(ring.index,Math.ceil(sector),payload);});
  dropTarget(tray,payload=>insertAt(currentLayer,config.layers[currentLayer].slots.length,payload));dropTarget(pool,payload=>{if(payload?.from)removeAt(...payload.from);});
  pool.addEventListener('click',event=>{if(event.target===pool&&picked?.from){const from=picked.from;picked=null;removeAt(...from);}});
  function render(){if(!data||!config)return;layerSelect.replaceChildren();config.layers.forEach((layer,i)=>layerSelect.add(new Option(`第 ${i+1} 层（${layer.count}项）`,String(i))));layerSelect.value=String(currentLayer);count.value=config.layers[currentLayer].count;rotation.value=config.layers[currentLayer].rotation;visible.max=config.layers.length;visible.value=config[visibleLayersKey];auto.checked=config.autoDefault;defaultSelect.replaceChildren(new Option('系统默认：'+(data.folders.find(f=>f.isDefault)?.title||'未识别，请手动选择'),''));data.folders.forEach(f=>defaultSelect.add(new Option(f.title+'（'+(f.mediaCount||0)+'）',f.id)));defaultSelect.value=config.defaultFolderId;removeLayer.disabled=config.layers.length===1;undoButton.disabled=!undo.length;
   tray.replaceChildren();tray.append(gap(currentLayer,0));const names=new Map(data.folders.map(f=>[f.id,f.title]));config.layers[currentLayer].slots.forEach((id,index)=>{const chip=el('span');chip.className='wheel-chip';chip.dataset.index=index;chip.dataset.folderId=id;draggable(chip,currentLayer,index);const name=el('span',names.get(id)||'不可用收藏夹');name.className='name';name.title=name.textContent;const close=el('button','×');close.type='button';close.setAttribute('aria-label','移出'+name.textContent);close.onclick=()=>removeAt(currentLayer,index);chip.append(name,close);dropTarget(chip,payload=>dropOnSlot(currentLayer,index,payload));tray.append(chip,gap(currentLayer,index+1));});
   if(!config.layers[currentLayer].count){const hint=el('small','拖入第一个收藏夹，自动开始等分');hint.className='wheel-note';tray.append(hint);}
   poolLabel.textContent='全部收藏夹（'+data.folders.length+' 个）：拖入轮盘；拖回这里即可移出轮盘。';pool.replaceChildren();for(const folder of data.folders){const chip=el('button',folder.title);chip.type='button';chip.className='wheel-folder';chip.draggable=!touch.matches;chip.title=folder.title;chip.dataset.folder=folder.id;chip.ondragstart=e=>e.dataTransfer.setData('application/x-bili-wheel',serialize({folder:folder.id}));chip.onclick=()=>{picked=picked?.folder===folder.id?null:{folder:folder.id};status.textContent=picked?'已选“'+folder.title+'”，点击间隙“＋”插入':'已取消选择';};pool.append(chip);}renderPreview();
  }
  layerSelect.onchange=()=>{currentLayer=Number(layerSelect.value);render();};rotation.onchange=()=>change(()=>{config.layers[currentLayer].rotation=Number(rotation.value);});visible.onchange=()=>change(()=>{config[visibleLayersKey]=Number(visible.value);});add.onclick=()=>change(()=>{const all=!touch.matches&&config.visibleLayers===config.layers.length;config.layers.push({count:0,rotation:0,slots:[]});if(all)config.visibleLayers=config.layers.length;currentLayer=config.layers.length-1;});removeLayer.onclick=()=>{if(config.layers.length>1)change(()=>{config.layers.splice(currentLayer,1);});};clear.onclick=()=>change(()=>{config.layers[currentLayer].slots=[];});auto.onchange=()=>change(()=>{config.autoDefault=auto.checked;});defaultSelect.onchange=()=>change(()=>{config.defaultFolderId=defaultSelect.value;});undoButton.onclick=()=>{if(undo.length){config=JSON.parse(undo.pop());currentLayer=Math.min(currentLayer,config.layers.length-1);render();save();}};
  async function reload(){status.textContent='正在读取收藏夹…';try{const next=await adapter.getFolders(true);setData(next);status.textContent='已读取 '+next.folders.length+' 个收藏夹';}catch(error){status.textContent=error.message;}}
  function setData(next){const active=container.getRootNode().activeElement;if(data?.mid===next.mid&&config&&active&&container.contains(active)&&['INPUT','SELECT','TEXTAREA'].includes(active.tagName)){data=next;return;}if(data&&data.mid!==next.mid){undo=[];picked=null;currentLayer=0;}data=next;config=BiliWheelConfig.normalize(adapter.getConfig(data),data.folders);currentLayer=Math.min(currentLayer,config.layers.length-1);controls.hidden=false;render();}
  createBar.onsubmit=async event=>{event.preventDefault();if(createButton.disabled)return;const title=folderName.value.trim();if(!title){status.textContent='请输入收藏夹名称';folderName.focus();return;}createButton.disabled=true;const owner=data?.mid,layer=currentLayer,join=joinBox.checked;status.textContent='正在创建收藏夹…';let created;try{if(!adapter.createFolder)throw Error('请重新加载插件和视频页');created=await adapter.createFolder({title,private:privateBox.checked});folderName.value='';folderName.blur();const next=await adapter.getFolders(true);if(next.mid!==owner)throw Error('账号已切换，请刷新');setData(next);if(join&&next.folders.some(f=>f.id===created.id))change(()=>BiliWheelConfig.insert(config,Math.min(layer,config.layers.length-1),config.layers[Math.min(layer,config.layers.length-1)].slots.length,{folder:created.id}));status.textContent='已创建“'+created.title+'”'+(join?'，已加入当前轮盘层':'');}catch(error){status.textContent=(created?'收藏夹已创建，刷新列表失败，请点“刷新收藏夹”，无需重复创建：':'')+error.message;}finally{createButton.disabled=false;}};
  refresh.onclick=reload;new ResizeObserver(renderPreview).observe(preview);return {reload,setData,refreshConfig:()=>{if(data){config=BiliWheelConfig.normalize(adapter.getConfig(data),data.folders);currentLayer=Math.min(currentLayer,config.layers.length-1);render();}}};
 }
 root.BiliWheelSettings={mount};
})(globalThis);

;
// Hold + drag menus, implemented independently; design references are in README.
(()=>{
 if(document.getElementById('bili-gesture-host'))return;
 const host=document.createElement('div');host.id='bili-gesture-host';host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';
 const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>:host{font:13px system-ui;color:#eff8ff}#menu{position:fixed;inset:0;pointer-events:none}#menu[hidden],#toast[hidden]{display:none}svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.item{position:fixed;box-sizing:border-box;width:100px;min-height:44px;padding:8px;border:1px solid #73918c;background:#13252df5;color:#eff8ff;border-radius:13px;text-align:center;font:13px system-ui;line-height:1.35;box-shadow:0 5px 18px #0005;pointer-events:none;overflow-wrap:anywhere;transition:background .08s,box-shadow .08s}.item[data-saved=true]{background:#16564af5;border-color:#71e3c3;color:#e9fff8}.item[data-saved=false]{background:#303844f5;border-color:#a5afbf;color:#eef2f7}.item[aria-current=true]{background:#71e3c3;color:#10212a;border-color:#d0fff1;box-shadow:0 0 0 3px #71e3c34d}.item small{display:block;font-size:10px;opacity:.8;margin-top:3px}.hub{position:fixed;width:80px;height:80px;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:8px;background:#13252df5;border:1px solid #73918c;border-radius:50%;transform:translate(-50%,-50%);text-align:center;white-space:pre-line;font-size:11px;line-height:1.5;text-shadow:0 1px 4px #000}#toast{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);max-width:75vw;padding:10px 16px;border-radius:10px;background:#14262ef5;border:1px solid #71e3c3;color:#eff8ff;box-shadow:0 6px 28px #0006;font-size:14px}</style><div id="menu" hidden role="menu" aria-label="拖动快捷菜单"></div><div id="toast" hidden role="status" aria-live="polite"></div>`;
 const menu=root.querySelector('#menu'),notice=root.querySelector('#toast');
 const audioProfiles=[['ja','中日','日'],['en','中英','英']];
 const audioSelector='#bili-language-player-button,[data-bili-audio-quick]';
 const favoriteSelector='#arc_toolbar_report .video-fav,.video-toolbar-left .video-fav,.video-toolbar .video-fav,.video-fav.video-toolbar-left-item';
 const touchStyle=document.createElement('style');
 const homeWheelSize=188,homeDragLimit=150;
 const fullCircle=2*Math.PI,notchGap=Math.PI/4;
 function sectors(g,ring){
  const angle=ring.rotation*Math.PI/180;
  const step=(fullCircle-(g.notch?notchGap:0))/ring.count;
  return g.notch?{start:Math.PI/2+notchGap/2+step/2,step,shift:Math.round(angle/fullCircle*ring.count)%ring.count}:{start:-Math.PI/2+angle,step,shift:0};
 }
 function slotAngle(g,ring,slot){
  const {start,step,shift}=sectors(g,ring);
  return start+((slot+shift)%ring.count)*step;
 }
 touchStyle.id='bili-favorite-touch-gesture';
 touchStyle.textContent=`
  :is(${favoriteSelector}){touch-action:none!important;user-select:none!important;-webkit-touch-callout:none!important}
  html[data-bili-mobile-layout="1"] :is(${favoriteSelector}){touch-action:pan-y!important}
 `;
 document.documentElement.append(touchStyle);
 let gesture=null,lastRelease=null,blockedPointer=null,toastTimer,cache=null,loading=null,currentRoute,requestNumber=0,quickAudioUntil=0;
 const requests=new Map(),route=()=>location.pathname+location.search,bvid=()=>location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||globalThis.BiliWatchLaterRoute?.videoId()||'';
 const contextKey=()=>route()+'|'+bvid();currentRoute=contextKey();
 const stop=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
 function mount(){const parent=document.fullscreenElement||document.documentElement;if(host.parentElement!==parent)parent.append(host);}
 function toast(text){mount();notice.textContent=text;notice.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.hidden=true,3800);}
 function targetFor(source){
  const controls=source.closest('[data-bili-card-actions]');
  return {route:route(),bvid:BiliVideoCardContext.videoId(controls?.closest(BiliVideoCardContext.cardSelector)),cardKey:controls?.id};
 }
 function stillCurrent(target){
  return target.cardKey?target.route===route()&&BiliVideoCardContext.matches(target.cardKey,target.bvid):target.context===contextKey();
 }
 function request(action,extra={},target={route:route(),bvid:bvid(),context:contextKey()}){if(!target.bvid||!stillCurrent(target))return Promise.reject(Error('当前视频尚未就绪'));return new Promise((resolve,reject)=>{const id=Date.now()+'-'+(++requestNumber),r={...extra,id,action,bvid:target.bvid,route:target.route,cardKey:target.cardKey};const timer=setTimeout(()=>{requests.delete(id);reject(Error('请求超时，请重试'));},35000);requests.set(id,{resolve,reject,timer,target});document.dispatchEvent(new CustomEvent('bili-gesture-request',{detail:JSON.stringify(r)}));});}
 document.addEventListener('bili-gesture-result',e=>{let r;try{r=JSON.parse(e.detail);}catch{return;}const job=requests.get(r.id);if(!job)return;clearTimeout(job.timer);requests.delete(r.id);if(!stillCurrent(job.target))job.reject(Error('视频已切换'));else if(r.ok)job.resolve(r.data);else job.reject(Error(r.message||'操作失败'));});
 async function getFolders(force=false,target){if(target?.cardKey){const data=await request('folders',{},target);await rememberAccount(data);return data;}if(!force&&cache?.context===contextKey()&&Date.now()-cache.time<30000)return cache.data;const key=contextKey();if(!force&&loading?.context===key)return loading.task;const task=request('folders').then(async data=>{if(contextKey()!==key)throw Error('视频已切换');cache={context:key,time:Date.now(),data};await rememberAccount(data);if(contextKey()!==key)throw Error('视频已切换');renderSettings(data);return data;});loading={context:key,task};try{return await task;}finally{if(loading?.task===task)loading=null;}}
 function preferences(mid){try{return JSON.parse(localStorage.getItem('bili-favorite-wheel:'+mid)||'{}');}catch{return {};}}
 function configFor(data){return BiliWheelConfig.normalize(preferences(data.mid),data.folders);}
 function favorites(data){return BiliWheelConfig.assignments(configFor(data),data.folders);}
 function selectAt(g,x,y){const travel=Math.hypot(x-g.start.x,y-g.start.y);if(!g.items.length||travel<28)return -1;
  const dx=x-g.center.x,dy=y-g.center.y,distance=Math.hypot(dx,dy);
  if(g.kind==='favorite'){
   const notch=g.items.findIndex(item=>{
    if(item.action!=='block-uploader')return false;
    const box=item.node.getBoundingClientRect();
    return x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
   });
   if(notch>=0)return notch;
   if(g.compact&&travel>homeDragLimit)return -1;
   const ring=g.rings?.find(r=>distance>=r.inner&&distance<=r.outer);
   if(!ring?.count)return -1;
   const {start,step,shift}=sectors(g,ring);
   const angle=((Math.atan2(dy,dx)-start+step/2)%fullCircle+fullCircle)%fullCircle;
   const sector=angle/step,position=Math.floor(sector);
   if(position>=ring.count||g.compact&&Math.abs(sector-position-.5)>.48)return -1;
   const slot=(position-shift+ring.count)%ring.count;
   return g.items.findIndex(item=>item.layerIndex===ring.index&&item.slotIndex===slot);
  }
  const hit=g.items.findIndex(item=>{const r=item.node.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});if(hit>=0)return hit;if(dy>-32||distance>240)return -1;return dx<-45?0:dx>45?2:1;
 }
 function highlight(g,x,y){const index=selectAt(g,x,y);g.selected=index;g.items.forEach((item,i)=>{item.node.setAttribute('aria-current',String(i===index));item.path?.setAttribute('stroke',i===index?'#71e3c3':'#78968f');item.path?.setAttribute('fill',g.kind==='favorite'?(i===index?'#58d8ba99':item.saved?'#16564ae8':'#303844e8'):'none');});}
 function audioItems(){
  let ears;
  try{ears=JSON.parse(localStorage.getItem('bili-dual-ear-slots')||'null');}catch{}
  const pairs=audioProfiles.map(([id,title,lang],column)=>({
   id,title,column,profile:id,
   note:ears?.left==='original'&&ears.right===id?'左原声 / 右'+lang:'左'+lang+' / 右原声'
  }));
  return [...pairs,{id:'original',title:'原声',note:'保留原始立体声',column:2,profile:'original'},
   ...pairs.map(pair=>({id:pair.id+'-swap',title:pair.title+'：切换双耳',profile:pair.id,swap:true}))];
 }
 function draw(g,items){
  if(gesture!==g||!g.active)return;mount();menu.replaceChildren();menu.hidden=false;g.items=[];g.dragLimit=homeDragLimit;
  let layout;
  if(g.kind==='favorite'&&g.config){
   const width=g.compact?Math.min(homeWheelSize,innerWidth):innerWidth;
   const height=g.compact?Math.min(homeWheelSize,innerHeight):innerHeight;
   layout=BiliWheelConfig.geometry(g.config,width,height,g.layerStart||0);
   g.rings=layout.rings;
  }
  if(layout||g.notch){
   const margin=(layout?.outer||homeWheelSize/2-12)+12;
   g.center={x:Math.max(margin,Math.min(innerWidth-margin,g.start.x)),y:Math.max(margin,Math.min(innerHeight-margin-(g.notch?31:0),g.start.y))};
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);menu.append(svg);
  const hub=document.createElement('div');hub.className='hub';hub.style.left=(g.kind==='audio'?g.start.x:g.center.x)+'px';hub.style.top=(g.kind==='audio'?g.start.y:g.center.y)+'px';
  const confirmAction=g.pinned?'点击收藏夹':'松手确认';
  hub.textContent=layout?(g.mobile?confirmAction:`第 ${layout.rings[0].index+1}–${layout.rings.at(-1).index+1} 层\n${g.config.layers.length>g.config.visibleLayers?'滚轮翻层':confirmAction}`):items.length?'拖到目标\n松手确认':'正在读取…';
  menu.append(hub);
  if(g.kind==='audio'&&g.pinned)hub.textContent='选择音轨';
  if(g.compact){
   const size=Math.min(42,(layout?.rings[0]?.inner??22)*2-2);
   Object.assign(hub.style,{width:size+'px',height:size+'px',padding:'0',fontSize:'9px'});
   hub.textContent=size<24?'':layout?'松手':'读取中';
  }
  function wedge(ring,slot,empty){const {step}=sectors(g,ring),angle=slotAngle(g,ring,slot),a=angle-step*.48,b=angle+step*.48,point=(radius,t)=>`${g.center.x+radius*Math.cos(t)} ${g.center.y+radius*Math.sin(t)}`,path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',`M ${point(ring.inner,a)} L ${point(ring.outer,a)} A ${ring.outer} ${ring.outer} 0 ${step>Math.PI?1:0} 1 ${point(ring.outer,b)} L ${point(ring.inner,b)} A ${ring.inner} ${ring.inner} 0 ${step>Math.PI?1:0} 0 ${point(ring.inner,a)} Z`);path.setAttribute('stroke',empty?'#78968f44':'#78968f');path.setAttribute('fill',empty?'#13252d66':'#13252de8');path.setAttribute('stroke-width','1.5');svg.append(path);return path;}
  if(layout)for(const ring of layout.rings)for(let slot=0;slot<ring.count;slot++)if(!items.some(item=>item.layerIndex===ring.index&&item.slotIndex===slot))wedge(ring,slot,true);
  items.forEach(item=>{
   const ring=layout?.rings.find(r=>r.index===item.layerIndex);if(layout&&!ring)return;
   const angle=ring?slotAngle(g,ring,item.slotIndex):0;
   const parent=item.swap?g.items.find(entry=>entry.id===item.profile)?.node.getBoundingClientRect():null;
   const audioWidth=Math.min(100,Math.max(44,(innerWidth-32)/3));
   const x=ring?g.center.x+ring.radius*Math.cos(angle):parent?(parent.left+parent.right)/2:g.center.x+(item.column-1)*(audioWidth+8);
   const y=ring?g.center.y+ring.radius*Math.sin(angle):g.center.y-112;
   const node=document.createElement(g.pinned?'button':'div');if(g.pinned)node.type='button';node.className='item';node.setAttribute('role','menuitem');node.dataset.key=item.id;if(g.kind==='favorite')node.dataset.saved=String(!!item.saved);node.title=item.title;if(item.swap){node.classList.add('ear-swap-item');node.setAttribute('aria-label',item.title);}node.dataset.layerIndex=item.layerIndex??'';node.dataset.slotIndex=item.slotIndex??'';
   const width=ring?Math.max(24,Math.min(100,2*ring.radius*Math.sin(Math.PI/Math.max(2,ring.count))-6)):item.swap?34:audioWidth;node.style.width=width+'px';node.style.minHeight=(layout?Math.max(24,40*layout.scale):item.swap?32:44)+'px';node.style.padding=(layout?Math.max(2,6*layout.scale):item.swap?0:8)+'px';node.style.fontSize=(layout?Math.max(8,12*layout.scale):item.swap?18:13)+'px';node.style.left=Math.max(8,Math.min(innerWidth-width-8,x-width/2))+'px';node.style.top=(parent?parent.bottom+6:Math.max(8,Math.min(innerHeight-50,y-20)))+'px';
   if(g.compact){node.style.top=y+'px';node.style.transform='translateY(-50%)';}
   const title=document.createElement('span');title.textContent=item.swap?'⇄':item.title;title.style.cssText='display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;';node.append(title);const sub=document.createElement('small');sub.textContent=item.note||((g.pinned?'点击':'松手')+(item.saved&&!g.holdOnly?'取消收藏':'收藏'));if(!item.swap&&(!layout||layout.scale>.75&&width>55))node.append(sub);menu.append(node);
   let path;if(ring)path=wedge(ring,item.slotIndex,false);else{path=document.createElementNS('http://www.w3.org/2000/svg','path');const r=node.getBoundingClientRect(),tx=r.left+r.width/2,ty=r.top+r.height/2;path.setAttribute('d',parent?`M ${tx} ${parent.bottom} V ${r.top}`:`M ${g.start.x} ${g.start.y} C ${g.start.x} ${g.start.y-55} ${tx} ${ty+55} ${tx} ${ty}`);path.setAttribute('fill','none');path.setAttribute('stroke','#78968f');path.setAttribute('stroke-width','2');svg.append(path);}g.items.push({...item,node,path});
  });
  if(g.notch){
   const node=document.createElement(g.pinned?'button':'div');
   if(g.pinned)node.type='button';
   node.className='item';node.dataset.wheelAction='block-uploader';node.setAttribute('role','menuitem');
   node.textContent='拉黑 UP 主';
   const edge=layout?.outer||homeWheelSize/2-12;
   Object.assign(node.style,{width:'96px',minHeight:'34px',padding:'6px',fontSize:'12px',left:Math.max(4,Math.min(innerWidth-100,g.center.x-48))+'px',top:Math.min(innerHeight-38,g.center.y+edge+4)+'px'});
   menu.append(node);g.items.push({action:'block-uploader',node});
   const box=node.getBoundingClientRect();
   const dx=Math.max(Math.abs(box.left-g.start.x),Math.abs(box.right-g.start.x));
   const dy=Math.max(Math.abs(box.top-g.start.y),Math.abs(box.bottom-g.start.y));
   g.dragLimit=Math.max(homeDragLimit,Math.hypot(dx,dy)+8);
  }
  if(g.pinned&&layout&&g.config.layers.length>g.config.visibleLayers){
   const layers=document.createElement('div');
   layers.className='wheel-layer-buttons';
   for(const [direction,label] of [[-1,'上一组'],[1,'下一组']]){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.wheelLayer=direction;
    button.textContent=label;
    button.disabled=direction<0?g.layerStart===0:g.layerStart+g.config.visibleLayers>=g.config.layers.length;
    layers.append(button);
   }
   menu.append(layers);
  }
  highlight(g,g.last.x,g.last.y);
 }
 async function activate(g){if(gesture!==g||g.active)return;if(g.kind==='audio')document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('#collapse')?.click();g.active=true;clearTimeout(g.timer);if(!g.pinned)try{g.source.setPointerCapture(g.pointerId);}catch{}
  if(g.kind==='audio'){draw(g,audioItems());return;}
  draw(g,[]);try{const data=await (g.folderTask||getFolders(false,g.target));if(gesture!==g||!stillCurrent(g.target))return;g.data=data;g.mid=data.mid;g.config=configFor(data);g.layerStart=0;
   const list=BiliWheelConfig.assignments(g.config,data.folders);
   if(g.mobile){
    g.config.visibleLayers=g.config.mobileVisibleLayers;
    const firstLayer=list[0]?.layerIndex??0;
    g.layerStart=Math.floor(firstLayer/g.config.visibleLayers)*g.config.visibleLayers;
   }
   // A permanent wheel listener suppresses the legacy mousewheel event used by Bilibili.
   if(g.config.layers.length>g.config.visibleLayers)document.addEventListener('wheel',turnWheelLayer,{capture:true,passive:false});
   draw(g,list);if(!list.length&&!g.notch){toast('没有可用的常用收藏夹，请在轮盘设置中选择');cancel();}}catch(error){if(gesture===g&&!g.notch){toast(error.message);cancel();}}
 }
 function cancel(block=true){if(!gesture)return;document.removeEventListener('wheel',turnWheelLayer,true);if(block&&gesture.active&&!gesture.pinned)blockedPointer=gesture.pointerId;if(gesture.source.hasAttribute('data-bili-audio-quick'))gesture.source.setAttribute('aria-expanded','false');menu.removeAttribute('data-pinned');clearTimeout(gesture.timer);gesture=null;menu.hidden=true;}
 async function choose(g,item){
  if(!stillCurrent(g.target))return;
  if(item.action==='block-uploader'){
   toast('正在拉黑 UP 主…');
   try{
    const result=await request('block',{},g.target);
    globalThis.BiliCardActions?.hideBlockedUploader(g.target.bvid,result.mid);
    if(stillCurrent(g.target))toast('已拉黑 '+result.name);
   }catch(error){if(stillCurrent(g.target))toast(error.message);}
   return;
  }
  if(g.kind==='audio'){quickAudioUntil=performance.now()+20000;toast(item.swap?'正在切换双耳…':'正在切换到'+item.title+'…');document.dispatchEvent(new CustomEvent('bili-dual-audio-profile',{detail:JSON.stringify({profile:item.profile,swap:item.swap===true})}));return;}
  const removing=!!item.saved&&!g.holdOnly;
  toast((removing?'正在取消收藏“':'正在收藏到“')+item.title+'”…');
  try{
   const result=await request(removing?'remove':'add',{
    folderId:item.id,autoDefault:g.config.autoDefault,defaultFolderId:g.config.defaultFolderId
   },g.target);
   if(!stillCurrent(g.target))return;
   const prefs=preferences(g.mid);
   prefs.usage={...prefs.usage,[item.id]:(prefs.usage?.[item.id]||0)+1};
   localStorage.setItem('bili-favorite-wheel:'+g.mid,JSON.stringify(prefs));
   if(cache&&!g.target.cardKey)for(const f of cache.data.folders)if((result.savedIds||[item.id]).includes(f.id))f.saved=!removing;
   if(removing){
    toast((result.already?'已不在':'已取消收藏')+'“'+result.title+'”');
   }else{
    g.source.classList.add('on');
    toast((result.already?'已经在':'已收藏到')+(result.savedTitles||[result.title]).map(title=>'“'+title+'”').join(' 和 '));
   }
  }catch(error){if(stillCurrent(g.target))toast(error.message);}
 }
 globalThis.BiliPanelTheme?.mount(root);
 root.querySelector('style').textContent +=
  '.item,.hub,#toast{background:var(--panel,#101923);color:var(--ink,#edf4fb);border-color:#516674}'+
  '.item[data-saved=true]{background:#17413b;border-color:#83ebce}.item[data-saved=false]{background:#233443;border-color:#75899c}'+
  '.item[aria-current=true]{background:var(--accent,#83ebce);color:#10271f;border-color:#adf8e2}'+
  '.ear-swap-item{display:grid;place-items:center;border-radius:50%;line-height:1}'+
  '#menu[data-pinned]{pointer-events:auto}#menu[data-pinned] .item{pointer-events:auto;cursor:pointer}'+
  '#menu[data-pinned] .item:hover{border-color:#83ebce;background:#17413b}'+
  '.wheel-layer-buttons{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px}.wheel-layer-buttons button{min-height:44px;padding:0 12px;border:1px solid #73918c;border-radius:8px;background:#13252d;color:#eff8ff}.wheel-layer-buttons button:disabled{opacity:.5}';
 function newGesture(source,kind,x,y,card){
  const start={x,y},target=card?targetFor(source):{route:route(),bvid:bvid(),context:contextKey()};
  const compact=card&&Boolean(source.closest('[data-bili-home-card]'));
  const mobile=matchMedia('(pointer:coarse)').matches;
  const holdOnly=kind==='favorite'&&globalThis.BiliMobileLayouts?.layout==='1';
  const notch=kind==='favorite'&&card&&globalThis.BiliMobileLayouts?.blockNotch!==false;
  const edge=Math.min(166,innerWidth/2);
  const margin=compact?Math.min(homeWheelSize/2,innerWidth/2,innerHeight/2):174;
  const center=kind==='audio'?{x:Math.max(edge,Math.min(innerWidth-edge,x)),y}:
   {x:Math.max(margin,Math.min(innerWidth-margin,x)),y:Math.max(margin,Math.min(innerHeight-margin,y))};
  return {kind,source,start,last:start,target,center,compact,mobile,holdOnly,notch,dragLimit:homeDragLimit,active:false,items:[],selected:-1};
 }
 let cardPress;
 menu.addEventListener('click',e=>{
  const g=gesture;
  if(!g?.pinned)return;
  stop(e);
  const layer=e.target.closest('[data-wheel-layer]');
  if(layer){changeWheelLayer(g,Number(layer.dataset.wheelLayer));return;}
  const item=g.items.find(item=>item.node===e.target.closest('.item'))||(g.kind==='favorite'?g.items[selectAt(g,e.clientX,e.clientY)]:null);
  cancel(false);
  if(item)choose(g,item);
 });
 document.addEventListener('click',e=>{
  const audio=e.composedPath().find(node=>node?.hasAttribute?.('data-bili-audio-quick'));
  if(audio&&e.button===0){
   stop(e);
   if(gesture?.pinned&&gesture.source===audio){cancel(false);return;}
   const box=audio.getBoundingClientRect(),g=newGesture(audio,'audio',box.left+box.width/2,box.top+box.height/2,false);
   if(!stillCurrent(g.target))return;
   cancel(false);gesture=g;g.pinned=true;menu.setAttribute('data-pinned','');audio.setAttribute('aria-expanded','true');
   activate(g);g.items[0]?.node.focus({preventScroll:true});
   return;
  }
  if(globalThis.BiliMobileLayouts?.layout==='1'&&e.detail>0&&e.composedPath().some(el=>el?.matches?.(favoriteSelector))){stop(e);return;}
  const source=e.composedPath().find(el=>el?.dataset?.biliCardAction==='favorite');
  if(!source||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  stop(e);
  if(lastRelease&&performance.now()<lastRelease.until&&e.detail>0)return;
  if(e.detail>0&&(globalThis.BiliMobileLayouts?.layout==='1'||source.closest('[data-bili-home-card]')))return;
  if(gesture?.pinned)cancel(false);
  const box=source.getBoundingClientRect(),g=newGesture(source,'favorite',box.left+box.width/2,box.top+box.height/2,true);
  if(cardPress?.source===source){
   if(!stillCurrent(cardPress.target))return;
   g.folderTask=cardPress.folderTask;
  }
  cardPress=null;
  if(!stillCurrent(g.target))return;
  gesture=g;g.pinned=true;menu.setAttribute('data-pinned','');activate(g);
  menu.tabIndex=-1;menu.focus({preventScroll:true});
 },true);
 document.addEventListener('pointerdown',e=>{
  if(gesture?.pinned&&e.composedPath().includes(menu))return;
  cardPress=null;lastRelease=null;blockedPointer=null;if(gesture)cancel(false);if(e.button!==0||e.isPrimary===false)return;
  const path=e.composedPath(),audio=path.find(el=>el?.matches?.(audioSelector));
  const source=audio||path.find(el=>el?.matches?.(favoriteSelector)||el?.dataset?.biliCardAction==='favorite');if(!source)return;
  const card=source.dataset.biliCardAction==='favorite';if(!card&&!audio&&!bvid())return;
  const kind=audio?'audio':'favorite';
  const g=newGesture(source,kind,e.clientX,e.clientY,card);
  if(!stillCurrent(g.target))return;
  if(!g.holdOnly){
   if(!card&&!source.hasAttribute('data-bili-audio-quick'))stop(e);
   try{source.setPointerCapture(e.pointerId);}catch{}
  }
  g.pointerId=e.pointerId;gesture=g;g.timer=setTimeout(()=>activate(g),g.holdOnly?350:240);
  if(card&&!g.holdOnly){
   cardPress=g;g.folderTask=getFolders(false,g.target);g.folderTask.catch(()=>{});
  }else if(!card&&kind==='favorite'){cache=null;if(!g.holdOnly)getFolders().catch(()=>{});}
 },true);
 document.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||e.pointerId!==g.pointerId)return;
  g.last={x:e.clientX,y:e.clientY};
  const travel=Math.hypot(e.clientX-g.start.x,e.clientY-g.start.y);
  if(g.holdOnly&&!g.active&&travel>10){
   cancel(false);cardPress=null;
   return;
  }
  if(g.compact&&travel>g.dragLimit){
   stop(e);cancel();blockedPointer=e.pointerId;cardPress=null;
   return;
  }
  if(!g.active&&!g.holdOnly&&travel>10)activate(g);
  if(g.active){stop(e);highlight(g,e.clientX,e.clientY);}
 },true);
 document.addEventListener('touchmove',e=>{
  if(gesture?.holdOnly&&gesture.active&&!gesture.pinned&&e.touches.length===1&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 document.addEventListener('contextmenu',e=>{
  if(globalThis.BiliMobileLayouts?.layout==='1'&&e.composedPath().some(node=>node?.matches?.(`${favoriteSelector},[data-bili-card-action="favorite"]`)))stop(e);
 },true);
 document.addEventListener('pointerup',e=>{if(blockedPointer===e.pointerId){stop(e);lastRelease={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+600};blockedPointer=null;return;}const g=gesture;if(!g||e.pointerId!==g.pointerId)return;clearTimeout(g.timer);if(!g.active){gesture=null;return;}stop(e);highlight(g,e.clientX,e.clientY);const item=g.items[g.selected];lastRelease={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+600};cancel(false);if(item)choose(g,item);},true);
 for(const type of ['mousedown','mouseup','click','dblclick','contextmenu'])document.addEventListener(type,e=>{if((gesture?.active&&!gesture.pinned)||blockedPointer!==null){stop(e);return;}const r=lastRelease;if(r&&performance.now()<r.until&&Math.abs(e.clientX-r.x)<5&&Math.abs(e.clientY-r.y)<5&&(e.pointerId==null||e.pointerId===r.id))stop(e);},true);
 document.addEventListener('pointercancel',e=>{if(gesture?.pointerId===e.pointerId){stop(e);cancel();}},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture){stop(e);cancel();}},true);window.addEventListener('blur',cancel);window.addEventListener('resize',cancel);window.addEventListener('pagehide',cancel);
 document.addEventListener('bili-dual-audio-status',e=>{if(performance.now()<quickAudioUntil)try{toast(JSON.parse(e.detail).message);}catch{}});
 document.addEventListener('fullscreenchange',()=>{cancel();mount();});
 document.addEventListener('bili-mobile-layout-change',()=>cancel());
 let settings,editor;
 const storageKey=mid=>'bili-wheel-config:'+mid,initializedAccounts=new Set(),configOwner=crypto.randomUUID();let configRevision=0;
 async function rememberAccount(data){if(!globalThis.chrome?.storage?.local)return;const key=storageKey(data.mid);let initial;
  if(!initializedAccounts.has(data.mid)){initializedAccounts.add(data.mid);const before=JSON.stringify(configFor(data)),stored=await chrome.storage.local.get(key);if(stored[key]&&before===JSON.stringify(configFor(data))){const prefs=preferences(data.mid);Object.assign(prefs,BiliWheelConfig.normalize(stored[key],data.folders));localStorage.setItem('bili-favorite-wheel:'+data.mid,JSON.stringify(prefs));}else if(!stored[key])initial=configFor(data);}
  await chrome.storage.local.set({...(initial?{[key]:{...initial,writeOwner:configOwner,writeRevision:++configRevision}}:{}),['bili-wheel-account:'+data.mid]:data,'bili-wheel-last-mid':data.mid});
 }
 async function saveConfig(config,ownerData){const data=cache?.data;if(ownerData&&data?.mid!==ownerData.mid)throw Error('账号已切换，请刷新收藏夹');if(!data)throw Error('请先读取收藏夹');const value=BiliWheelConfig.normalize(config,data.folders),prefs=preferences(data.mid);Object.assign(prefs,value);localStorage.setItem('bili-favorite-wheel:'+data.mid,JSON.stringify(prefs));if(globalThis.chrome?.storage?.local)await chrome.storage.local.set({[storageKey(data.mid)]:{...value,writeOwner:configOwner,writeRevision:++configRevision}});}
 function renderSettings(data){editor?.setData(data);}
 function attachSettings(){
  const section=document.getElementById('bili-dual-native')?.shadowRoot?.querySelector('section');
  if(!section||settings||!globalThis.BiliWheelSettings)return;
  const tab=section.querySelector('[data-player-tab="favorites"]');
  settings=document.createElement('details');
  settings.id='favorite-wheel-settings';
  settings.dataset.playerPane='favorites';
  settings.hidden=tab?.getAttribute('aria-selected')==='false';
  const summary=document.createElement('summary');
  summary.textContent='收藏轮盘设置';
  summary.style.cursor='pointer';
  settings.append(summary);
  section.append(settings);
  editor=BiliWheelSettings.mount(settings,{getFolders,getConfig:configFor,saveConfig,createFolder:values=>request('create-folder',{...values,mid:cache?.data.mid})});
  settings.addEventListener('toggle',()=>{if(settings.open)editor.reload();});
  if(cache)editor.setData(cache.data);
  if(tab&&!settings.hidden)settings.open=true;
 }
 if(globalThis.chrome?.storage?.onChanged)chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;for(const [key,change]of Object.entries(changes)){const match=key.match(/^bili-wheel-config:(\d+)$/),value=change.newValue;if(!match||!value||value.writeOwner===configOwner)continue;const mid=match[1],normalized=BiliWheelConfig.normalize(value,cache?.data.mid===mid?cache.data.folders:[]),prefs=preferences(mid);if(JSON.stringify(BiliWheelConfig.normalize(prefs))===JSON.stringify(normalized))continue;Object.assign(prefs,normalized);localStorage.setItem('bili-favorite-wheel:'+mid,JSON.stringify(prefs));if(cache?.data.mid===mid)editor?.refreshConfig();}});
 if(globalThis.chrome?.runtime?.onMessage)chrome.runtime.onMessage.addListener((message,sender,reply)=>{if(message?.type==='bili-wheel-create-folder'){request('create-folder',{...message.values,mid:message.mid}).then(data=>reply({ok:true,data}),error=>reply({ok:false,error:error.message}));return true;}if(message?.type==='bili-wheel-context'){getFolders(message.refresh===true).then(data=>reply({ok:true,data,config:configFor(data)}),error=>reply({ok:false,error:error.message}));return true;}if(message?.type==='bili-open-external-panel'){document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',settings:true})}));reply({ok:true});}});
 function turnWheelLayer(e){
  const g=gesture;
  if(!g?.active||!g.data)return;
  stop(e);
  changeWheelLayer(g,e.deltaY>0?1:-1);
 }
 function changeWheelLayer(g,direction){
  const size=g.config.visibleLayers;
  const last=Math.floor((g.config.layers.length-1)/size)*size;
  g.layerStart=Math.max(0,Math.min(last,(g.layerStart||0)+direction*size));
  draw(g,favorites(g.data));
 }
 document.addEventListener('pointerover',e=>{if(bvid()&&e.target.closest?.(favoriteSelector)&&(!cache||Date.now()-cache.time>30000))getFolders().catch(()=>{});},true);
 function syncContext(){
  const next=contextKey();
  if(currentRoute===next)return;
  currentRoute=next;
  if(gesture&&!stillCurrent(gesture.target))cancel();
  if(cache?.context!==next)cache=null;
  if(loading?.context!==next)loading=null;
  notice.hidden=true;
 }
 window.navigation?.addEventListener('currententrychange',syncContext);
 window.addEventListener('popstate',syncContext);
 window.addEventListener('pageshow',syncContext);
 document.addEventListener('bili-dual-ready',attachSettings);
 mount();attachSettings();
})();

;
(()=>{
 if(window.__biliSelectionCompat)return;window.__biliSelectionCompat=true;
 let candidate=null,active=null,style=null,timer=null,linkRestore=null,linkDrag=null,headerGesture=false;
 function isCommentTranslation(path){const text=path.find(n=>n?.nodeType===1&&n.closest?.('.bili-ja-zh-original'));if(!text)return null;let root=text.getRootNode(),comment=false;while(root?.host){if(root.host.tagName==='BILI-COMMENTS')comment=true;root=root.host.getRootNode();}return comment?text:null;}
 function clear(){active=null;candidate=null;if(timer){clearInterval(timer);timer=null;}if(style){style.remove();style=null;}}
 function isHcfy(event){return event.composedPath().some(n=>n?.id==='__hcfy__');}
 function update(){if(!active)return;const {root,text}=active;if(!text.isConnected){clear();return;}const selection=root.getSelection?.();if(!selection||selection.isCollapsed||!selection.rangeCount){clear();return;}let range;try{range=selection.getRangeAt(0);if(!range.intersectsNode(text)){clear();return;}}catch{clear();return;}const rect=range.getBoundingClientRect();if(!rect.width||!rect.height){clear();return;}const hcfy=document.getElementById('__hcfy__')?.shadowRoot;if(!hcfy)return;const btn=hcfy.querySelector('#translate-btn'),panel=hcfy.querySelector('#popper-container');if(!btn||!panel)return;if(!style||!style.isConnected){style=document.createElement('style');style.id='bili-hcfy-selection-position';hcfy.append(style);}const margin=8,buttonRect=btn.getBoundingClientRect(),panelRect=panel.getBoundingClientRect(),bw=buttonRect.width||btn.offsetWidth||24,bh=buttonRect.height||btn.offsetHeight||24,x=Math.max(margin,Math.min(innerWidth-bw-margin,rect.right-bw)),y=Math.max(margin,Math.min(innerHeight-bh-margin,rect.bottom+4)),pw=panelRect.width||panel.offsetWidth||290,ph=panelRect.height||panel.offsetHeight||300,px=Math.max(margin,Math.min(innerWidth-pw-margin,rect.left)),below=rect.bottom+8,py=below+ph<=innerHeight-margin?below:Math.max(margin,rect.top-ph-8);function position(element,box,wantX,wantY){const css=getComputedStyle(element),fixed=css.position==='fixed';if(!box.width||!box.height||!element.offsetWidth||!element.offsetHeight)return [wantX+(fixed?0:scrollX),wantY+(fixed?0:scrollY)];let matrix;try{matrix=new DOMMatrixReadOnly(css.transform==='none'?undefined:css.transform);}catch{matrix={m41:0,m42:0};}const sx=box.width/element.offsetWidth||1,sy=box.height/element.offsetHeight||1;return [matrix.m41+(wantX-box.left)/sx,matrix.m42+(wantY-box.top)/sy];}const [bx,by]=position(btn,buttonRect,x,y),[tx,ty]=position(panel,panelRect,px,py),css=`#translate-btn{transform:translate(${Math.round(bx*10)/10}px,${Math.round(by*10)/10}px)!important}#popper-container{transform:translate(${Math.round(tx*10)/10}px,${Math.round(ty*10)/10}px)!important}`;if(style.textContent!==css)style.textContent=css;}
 document.addEventListener('pointerdown',event=>{if(isHcfy(event)){headerGesture=event.composedPath().some(n=>n?.nodeType===1&&n.closest?.('#translate-panel .header'));return;}clear();linkDrag=null;const path=event.composedPath(),translation=path.find(n=>n?.nodeType===1&&n.closest?.('.bili-ja-zh-original'));const link=translation?.closest('a[href]');if(link){linkDrag={link,x:event.clientX,y:event.clientY,moved:false};const old=link.getAttribute('draggable'),value=link.style.getPropertyValue('-webkit-user-drag'),priority=link.style.getPropertyPriority('-webkit-user-drag'),oldSelect=link.style.getPropertyValue('user-select'),oldPriority=link.style.getPropertyPriority('user-select');link.setAttribute('draggable','false');link.style.setProperty('-webkit-user-drag','none');link.style.setProperty('user-select','text','important');linkRestore=()=>{if(old===null)link.removeAttribute('draggable');else link.setAttribute('draggable',old);if(value)link.style.setProperty('-webkit-user-drag',value,priority);else link.style.removeProperty('-webkit-user-drag');if(oldSelect)link.style.setProperty('user-select',oldSelect,oldPriority);else link.style.removeProperty('user-select');linkRestore=null;};}candidate=isCommentTranslation(path);},true);
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,event=>{if(headerGesture){headerGesture=false;setTimeout(clear,0);}if(linkDrag)linkDrag.moved=type==='pointerup'&&Math.hypot(event.clientX-linkDrag.x,event.clientY-linkDrag.y)>4;if(linkRestore){const restore=linkRestore;setTimeout(restore,0);}},true);
 document.addEventListener('click',event=>{if(linkDrag?.moved&&event.composedPath().includes(linkDrag.link)){event.preventDefault();event.stopPropagation();}linkDrag=null;},true);
 document.addEventListener('pointerup',()=>{if(!candidate)return;const text=candidate,root=text.getRootNode();candidate=null;const selection=root.getSelection?.();if(!selection||selection.isCollapsed||!selection.rangeCount)return;active={root,text};update();timer=setInterval(update,200);},true);
 window.addEventListener('scroll',update,true);window.addEventListener('resize',update);
})();

}catch(error){console.error("Bili mobile group 13",error)}}
;
if(["www.bilibili.com","t.bilibili.com","space.bilibili.com","search.bilibili.com","message.bilibili.com"].includes(location.hostname)){try{
(() => {
  const legacyKey = 'bili-page-fonts-v1';
  const prefix = 'bili-page-font:';
  const valid = key => /^(home|video|recommend|comments|dynamic|space|history|other):(zh|ja|en|gap)$/.test(key);
  const send = values => document.dispatchEvent(new CustomEvent('bili-page-fonts-state', {detail: JSON.stringify(values)}));
  const keys = ['home','video','recommend','comments','dynamic','space','history','other']
    .flatMap(region => ['zh','ja','en','gap'].map(setting => prefix + region + ':' + setting));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const patch = {};
    for (const [key, change] of Object.entries(changes)) {
      if (key.startsWith(prefix) && valid(key.slice(prefix.length))) patch[key.slice(prefix.length)] = change.newValue ?? null;
    }
    if (Object.keys(patch).length || changes[legacyKey]) send({...changes[legacyKey]?.newValue, ...patch});
  });
  chrome.storage.local.get([legacyKey, ...keys]).then(values => {
    const state = {...values[legacyKey]};
    for (const key of keys) state[key.slice(prefix.length)] = values[key] ?? null;
    send(state);
  });

  document.addEventListener('bili-page-fonts-save', event => {
    let values;
    try { values = JSON.parse(event.detail); } catch { return; }
    const patch = {};
    for (const [key, value] of Object.entries(values || {})) {
      const inRange = key.endsWith(':gap') ? Number.isInteger(value) && value >= 0 && value <= 24 :
        Number.isFinite(value) && value >= 9 && value <= 48;
      if (valid(key) && (value === null || inRange)) {
        patch[prefix + key] = value;
      }
    }
    if (Object.keys(patch).length) chrome.storage.local.set(patch);
  });
})();

}catch(error){console.error("Bili mobile group 17",error)}}