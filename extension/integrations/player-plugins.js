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
