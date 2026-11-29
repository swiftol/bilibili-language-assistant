(()=>{
 let started=false;
 document.addEventListener('bili-integrations-ready',event=>{
  if(started)return;started=true;let settings;try{settings=JSON.parse(event.detail)}catch{return}
  const locations=new Map(),styledFooters=new WeakSet();let timer=0;
  const footerCSS=`
   :host{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;gap:clamp(3px,1.2vw,6px)!important;min-width:0!important}
   #pubdate,#location,.reply-location,.bili-integrated-location,#like,#dislike,#reply,#more{margin:0!important;white-space:nowrap!important}
   #pubdate,#like,#dislike,#reply,#more{flex:none!important}
   :is(#location,.reply-location,.bili-integrated-location){min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:12px!important}
   #more{margin-inline-start:auto!important;width:auto!important;min-width:0!important}
   :is(#like,#dislike,#reply,#more) button{padding-inline:0!important;align-items:center!important;flex-wrap:nowrap!important;white-space:nowrap!important;gap:3px!important}
   :is(#pubdate,#location,.reply-location,.bili-integrated-location)[data-bili-compact-text]{font-size:0!important}
   :is(#pubdate,#location,.reply-location,.bili-integrated-location)[data-bili-compact-text]::after{content:attr(data-bili-compact-text);font-size:12px;white-space:nowrap}
  `;
  function shortDate(raw){
   const match=raw.match(/^(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})(?:日)?(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/);
   if(!match)return raw;
   const [,year,month,day]=match;
   return year&&Number(year)!==new Date().getFullYear()?`${year}/${Number(month)}/${Number(day)}`:`${Number(month)}月${Number(day)}日`;
  }
  function compactText(node,value){
   if(!node)return;
   const raw=node.textContent.trim();
   if(value===raw){node.removeAttribute('data-bili-compact-text');return;}
   if(node.getAttribute('data-bili-compact-text')!==value)node.setAttribute('data-bili-compact-text',value);
   if(!node.hasAttribute('title'))node.title=raw;
  }
  function layoutFooter(footer,pub){
   if(!footer||!document.documentElement.classList.contains('bili-mobile-web'))return;
   if(!styledFooters.has(footer)){
    const style=document.createElement('style');style.textContent=footerCSS;
    footer.append(style);styledFooters.add(footer);
   }
   if(pub)compactText(pub,shortDate(pub.textContent.trim()));
   const region=footer.querySelector('#location,.reply-location,.bili-integrated-location');
   const raw=region?.textContent.trim(),place=raw?.replace(/^IP\s*(?:属地)?\s*[:：]?\s*/i,'');
   if(place)compactText(region,'IP：'+place);
  }
  const replyURL=url=>/\/x\/v2\/reply(?:\/|\?|$)/.test(String(url));
  function stamp(seconds){let d=new Date(Number(seconds)*1000);if(!Number.isFinite(d.getTime()))return '';let pad=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`}
  function collect(value,depth=0){if(!value||typeof value!=='object'||depth>12)return;if(Array.isArray(value)){for(const v of value)collect(v,depth+1);return}let uid=value.mid??value.member?.mid,location=value.reply_control?.location,time=stamp(value.ctime);if(uid&&location&&time){let key=`${uid}|${time}`,v=String(location);if(locations.has(key)&&locations.get(key)!==v)locations.set(key,null);else if(!locations.has(key))locations.set(key,v)}for(const key of ['data','replies','top_replies','upper','reply','hots','root'])if(value[key])collect(value[key],depth+1)}
  if(settings.comments){
   const oldFetch=window.fetch;if(oldFetch)window.fetch=function(...args){const result=oldFetch.apply(this,args);if(replyURL(args[0]?.url||args[0]))result.then(response=>response.clone().json().then(data=>{collect(data);schedule()}).catch(()=>{})).catch(()=>{});return result};
   const oldOpen=XMLHttpRequest.prototype.open,oldSend=XMLHttpRequest.prototype.send,requests=new WeakMap();XMLHttpRequest.prototype.open=function(method,url,...rest){requests.set(this,replyURL(url));return oldOpen.call(this,method,url,...rest)};XMLHttpRequest.prototype.send=function(...args){if(requests.get(this))this.addEventListener('load',()=>{try{let data=this.responseType==='json'?this.response:JSON.parse(this.responseText);collect(data);schedule()}catch{}},{once:true});return oldSend.apply(this,args)};
  }
  function add(target,value){if(!target||!value||(target.parentElement||target.getRootNode())?.querySelector('#location,.reply-location,.bili-integrated-location'))return;const span=document.createElement('span');span.className='bili-integrated-location';span.textContent=value;span.style.cssText='margin-left:12px;color:var(--Ga5,#9499a0);font-size:12px';target.after(span)}
  function scan(root){for(const el of root.querySelectorAll('*')){if(!el.shadowRoot)continue;const shadow=el.shadowRoot;if(el.tagName==='BILI-COMMENT-RENDERER'||el.tagName==='BILI-COMMENT-REPLY-RENDERER'){const link=shadow.querySelector('a[href*="space.bilibili.com/"]'),uid=link?.href.match(/space\.bilibili\.com\/(?:[a-z]{2}(?:-[a-z]+)?\/)?(\d+)/)?.[1],footer=shadow.querySelector('bili-comment-action-buttons-renderer')?.shadowRoot,pub=footer?.querySelector('#pubdate'),time=pub?.textContent?.trim();if(settings.comments&&uid&&time)add(pub,locations.get(`${uid}|${time}`));layoutFooter(footer,pub)}scan(shadow)}}
  const wide=matchMedia('(min-width:700px) and (orientation:landscape)');
  function visible(){return !document.hidden&&(wide.matches||!document.querySelector('.video-container-v1[data-mobile-panel=details]'));}
  function run(){timer=0;if(!visible())return;for(const host of document.querySelectorAll('bili-comments'))if(host.shadowRoot)scan(host.shadowRoot);if(settings.comments)for(const el of document.querySelectorAll('.browser-pc .reply-item .reply-time,.browser-pc .sub-reply-item .sub-reply-time')){let props=el.__vueParentComponent?.props,item=props?.reply||props?.subReply;add(el,item?.reply_control?.location)}}
  function schedule(){if(!timer)timer=setTimeout(run,300)}
  new MutationObserver(records=>{
   if(records.some(record=>record.type==='attributes'||record.target.closest?.('#commentapp,.browser-pc')||[...record.addedNodes].some(node=>node.matches?.('bili-comments,#commentapp'))))schedule();
  }).observe(document.documentElement||document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-mobile-panel']});
  setInterval(()=>{if(visible()&&document.querySelector('bili-comments,.browser-pc'))schedule()},2000);
 },{once:true});
})();
