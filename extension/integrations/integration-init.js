(()=>{
 let queue=Promise.resolve();const areas=['sync','local'];const emit=(type,data)=>document.dispatchEvent(new CustomEvent(type,{detail:JSON.stringify(data)}));
 document.addEventListener('btr-userscript-storage-request',event=>{if(!document.documentElement?.hasAttribute('data-bili-integrated-btr-owner'))return;let req;try{req=JSON.parse(event.detail)}catch{return}if(!req||!areas.includes(req.area)||!['get','set','remove'].includes(req.op))return;queue=queue.then(async()=>{let key='bili-integrated-btr:'+req.area,data=await chrome.storage.local.get(key),value=data[key]||{};if(req.op==='set')Object.assign(value,req.items||{});if(req.op==='remove')for(const k of [].concat(req.keys||[]))delete value[k];if(req.op!=='get')await chrome.storage.local.set({[key]:value});emit('btr-userscript-storage-reply',{id:req.id,value})}).catch(error=>emit('btr-userscript-storage-reply',{id:req.id,error:String(error)}))});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local'||!document.documentElement?.hasAttribute('data-bili-integrated-btr-owner'))return;for(const a of areas){let change=changes['bili-integrated-btr:'+a];if(change)emit('btr-userscript-storage-change',{area:a,value:JSON.stringify(change.newValue||{})})}});
 function begin(s){
  const start=()=>{
   const btr=s['bili-integration-btr']===true,html=document.documentElement;
   if(btr){
    if(!html.hasAttribute('data-btr-userscript'))html.setAttribute('data-btr-userscript-storage','manager live');
    html.setAttribute('data-bili-integrated-btr-enabled','');
   }
   document.dispatchEvent(new CustomEvent('bili-integrations-ready',{detail:JSON.stringify({comments:s['bili-integration-comments']!==false})}));
  };
  if(document.documentElement)start();
  else{
   const observer=new MutationObserver(()=>{if(document.documentElement){observer.disconnect();start();}});
   observer.observe(document,{childList:true});
  }
 }
 chrome.storage.local.get(['bili-integration-btr','bili-integration-comments']).then(begin).catch(()=>begin({}));
})();
