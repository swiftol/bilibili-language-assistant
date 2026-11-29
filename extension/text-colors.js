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
