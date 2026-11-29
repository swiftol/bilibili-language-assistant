(()=>{
 if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
 function install(){if(globalThis.BiliVideoHydration?.pending())return;const container=document.querySelector('.video-container-v1'),info=container?.querySelector('.video-info-container');if(!info)return;const video=location.pathname;if(container.dataset.mobileDescriptionVideo!==video){container.dataset.mobileDescriptionVideo=video;container.dataset.mobileDescriptionExpanded='false';const old=info.querySelector('#bili-mobile-description-toggle');if(old){old.setAttribute('aria-expanded','false');old.setAttribute('aria-label','展开视频详情');old.textContent='⌄'}}if(info.querySelector('#bili-mobile-description-toggle'))return;const button=document.createElement('button');button.id='bili-mobile-description-toggle';button.type='button';button.setAttribute('aria-label','展开视频详情');button.setAttribute('aria-expanded','false');button.textContent='⌄';const toggle=()=>{const expanded=container.dataset.mobileDescriptionExpanded!=='true';container.dataset.mobileDescriptionExpanded=String(expanded);button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-label',expanded?'收起视频详情':'展开视频详情');button.textContent=expanded?'⌃':'⌄'};button.addEventListener('click',toggle);info.addEventListener('click',event=>{if(event.target.closest('h1.video-title')&&window.getSelection()?.isCollapsed!==false)toggle()});info.append(button)}
 let pending=false;
 const selector='.video-info-container';
 new MutationObserver(records=>{
  if(pending||!records.some(record=>record.attributeName==='data-server-rendered'||record.target.closest?.(selector)||
   [...record.addedNodes].some(node=>node instanceof Element&&(node.matches(selector)||node.querySelector(selector)))))return;
  pending=true;
  requestAnimationFrame(()=>{pending=false;install();});
 }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
 window.addEventListener('popstate',install);
 install();
})();

