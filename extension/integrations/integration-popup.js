(async()=>{
 const status=document.getElementById('integration-status');
 const switches=[['switch-blocker','bili-integration-blocker'],['switch-comments','bili-integration-comments']];
 const values=await chrome.storage.local.get(switches.map(x=>x[1]));
 for(const [id,key] of switches){const box=document.getElementById(id);box.checked=values[key]!==false;box.addEventListener('change',async()=>{try{await chrome.storage.local.set({[key]:box.checked});const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(tab?.id&&/^https:\/\/(?:[^/]+\.)?bilibili\.com\//.test(tab.url||'')){await chrome.tabs.reload(tab.id);status.textContent='已保存并刷新当前页面';}else status.textContent='已保存，下次打开 B 站时生效';}catch(error){status.textContent=error.message}})}
 for(const [id,type] of [['integrated-blocker','bili-integrated-blocker-open']]){
  document.getElementById(id).addEventListener('click',async()=>{
   try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id)throw Error('请先打开 B 站页面');const reply=await chrome.tabs.sendMessage(tab.id,{type});if(!reply?.ok)throw Error('当前页面未运行该集成；如果油猴版本已启用，请使用原脚本的设置入口');window.close();}
   catch(error){status.textContent=error.message||'请在 B 站页面重新打开';}
  });
 }
})();
