(()=>{
 let started=false;
 document.addEventListener('bili-integrations-ready',event=>{
  if(started)return;started=true;let settings;try{settings=JSON.parse(event.detail)}catch{return}
  const styledFooters=new WeakSet();
  let footerSheet;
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
    if('adoptedStyleSheets' in footer&&typeof CSSStyleSheet.prototype.replaceSync==='function'){
     if(!footerSheet){footerSheet=new CSSStyleSheet();footerSheet.replaceSync(footerCSS);}
     footer.adoptedStyleSheets=[...footer.adoptedStyleSheets,footerSheet];
    }else{
     const style=document.createElement('style');style.textContent=footerCSS;
     footer.append(style);
    }
    styledFooters.add(footer);
   }
   if(pub)compactText(pub,shortDate(pub.textContent.trim()));
   const region=footer.querySelector('#location,.reply-location,.bili-integrated-location');
   const raw=region?.textContent.trim(),place=raw?.replace(/^IP\s*(?:属地)?\s*[:：]?\s*/i,'');
   if(place)compactText(region,'IP：'+place);
  }
  function renderLocation(target,value){
   if(!target)return;
   const row=target.parentElement||target.getRootNode();
   let region=row.querySelector('.bili-integrated-location');
   const place=typeof value==='string'?value.trim():'';
   if(!place||row.querySelector('#location,.reply-location')){region?.remove();return;}
   if(!region){
    region=document.createElement('span');
    region.className='bili-integrated-location';
    region.style.cssText='margin-left:12px;color:var(--Ga5,#9499a0);font-size:12px';
    target.after(region);
   }
   if(region.textContent!==place)region.textContent=place;
  }
  const actionRenderer='bili-comment-action-buttons-renderer';
  function updateFooter(actions){
   const footer=actions.shadowRoot;
   if(!footer)return;
   const pub=footer.querySelector('#pubdate');
   if(settings.comments)renderLocation(pub,actions.data?.reply_control?.location);
   layoutFooter(footer,pub);
  }
  // A comment may have rendered before the extension settings arrived.
  function updateExistingFooters(root){
   for(const el of root.querySelectorAll('*')){
    if(el.localName===actionRenderer)updateFooter(el);
    else if(el.shadowRoot)updateExistingFooters(el.shadowRoot);
   }
  }
  void customElements.whenDefined(actionRenderer).then(Component=>{
   const prototype=Component.prototype;
   const nativeUpdated=prototype.updated;
   if(typeof nativeUpdated!=='function')return;
   prototype.updated=function updateCommentFooter(...args){
    const result=nativeUpdated.apply(this,args);
    updateFooter(this);
    return result;
   };
   for(const host of document.querySelectorAll('bili-comments')){
    if(host.shadowRoot)updateExistingFooters(host.shadowRoot);
   }
  });

  // The mobile client uses the modern comment widget, including inline dynamic replies.
  if(!settings.comments||document.documentElement.hasAttribute('data-mobile-app-page'))return;
  const legacyTime='.browser-pc :is(.reply-item .reply-time,.sub-reply-item .sub-reply-time)';
  function updateLegacyLocation(el){
   const props=el.__vueParentComponent?.props,item=props?.reply||props?.subReply;
   renderLocation(el,item?.reply_control?.location);
  }
  for(const el of document.querySelectorAll(legacyTime))updateLegacyLocation(el);
  new MutationObserver(records=>{
   for(const record of records){
    const inComments=record.target.closest?.('#commentapp,.browser-pc');
    for(const node of record.addedNodes){
     if(node.nodeType!==Node.ELEMENT_NODE||node.classList.contains('bili-integrated-location'))continue;
     if(node.matches(legacyTime))updateLegacyLocation(node);
     if(inComments||node.matches('#commentapp,.browser-pc')){
      for(const el of node.querySelectorAll(legacyTime))updateLegacyLocation(el);
     }
    }
   }
  }).observe(document.documentElement||document,{childList:true,subtree:true});
 },{once:true});
})();
