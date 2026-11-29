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
