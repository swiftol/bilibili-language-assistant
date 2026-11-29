(() => {
  let loading,compactStyles;
  const scriptSelector='script[src*="/commentpc/bili-comments"]';

  function stylesheet(rules){
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(rules);
    return sheet;
  }

  async function styleComponent(component,sheet){
    await component.updateComplete;
    const root=component.shadowRoot;
    if(root&&!root.adoptedStyleSheets.includes(sheet))root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];
    return root;
  }

  async function compactWidget(widget){
    const sheets=compactStyles??={
      widget:stylesheet(`
        #contents{padding-top:6px}
        .bottombar{margin-top:8px}
        #end .bottombar,#end.limit .bottombar{padding-bottom:6px}
      `),
      header:stylesheet('#navbar{margin-bottom:10px}'),
      thread:stylesheet('#div{padding-bottom:7px}'),
      comment:stylesheet('#body{padding-top:12px}')
    };
    const root=await styleComponent(widget,sheets.widget);
    if(!root)return;
    const selector='bili-comments-header-renderer,bili-comment-thread-renderer';
    const styled=new WeakSet();
    async function styleChild(component){
      if(styled.has(component))return;
      styled.add(component);
      const isHeader=component.localName==='bili-comments-header-renderer';
      const shadow=await styleComponent(component,isHeader?sheets.header:sheets.thread);
      const comment=shadow?.querySelector('bili-comment-renderer');
      if(comment)await styleComponent(comment,sheets.comment);
    }
    function styleChildren(node){
      if(node.matches?.(selector))void styleChild(node);
      for(const child of node.querySelectorAll?.(selector)||[])void styleChild(child);
    }
    new MutationObserver(records=>{
      for(const record of records)for(const node of record.addedNodes)styleChildren(node);
    }).observe(root,{childList:true,subtree:true});
    styleChildren(root);
  }

  function loadComments(){
    if(customElements.get('bili-comments'))return Promise.resolve();
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      const existing=document.querySelector(scriptSelector);
      const script=existing||document.createElement('script');
      const stop=()=>{
        clearTimeout(timeout);
        script.removeEventListener('error',fail);
      };
      const fail=()=>{
        stop();
        if(!existing)script.remove();
        reject(new Error('评论组件暂未加载'));
      };
      const timeout=setTimeout(fail,12000);
      script.addEventListener('error',fail,{once:true});
      customElements.whenDefined('bili-comments').then(()=>{stop();resolve();});
      if(!existing){
        script.src='https://s1.hdslb.com/bfs/seed/jinkela/commentpc/bili-comments.js';
        document.head.append(script);
      }
    }).finally(()=>{loading=null;});
    return loading;
  }

  document.addEventListener('bili-mobile-open-dynamic-comments',async event=>{
    const panel=event.composedPath()[0];
    if(!panel?.matches?.('.dynamic-comments')||panel.getRootNode().host?.id!=='bili-mobile-app')return;
    const params=panel.dataset.commentParams;
    if(!/^[1-9]\d{0,2},[1-9]\d{0,19}$/.test(params||'')||panel.querySelector('bili-comments')||panel.dataset.commentState==='loading')return;
    panel.dataset.commentState='loading';
    try{
      await loadComments();
      if(!panel.isConnected||panel.hidden){delete panel.dataset.commentState;return;}
      const widget=document.createElement('bili-comments');
      widget.setAttribute('data-params',params);
      widget.setAttribute('lang',document.documentElement.lang||'zh-Hans');
      widget.setAttribute('fixed-comment-box','false');
      widget.setAttribute('disable-video-time','true');
      widget.theme='dark';
      widget.addEventListener('count',event=>{
        if(Number.isFinite(event.detail))panel.dispatchEvent(new CustomEvent('bili-mobile-dynamic-comment-count',{detail:String(event.detail)}));
      });
      panel.prepend(widget);
      void compactWidget(widget).catch(()=>{});
      panel.dataset.commentState='ready';
      document.dispatchEvent(new Event('bili-web-translation-refresh'));
    }catch{
      panel.dataset.commentState='error';
    }finally{
      panel.dispatchEvent(new Event('bili-mobile-dynamic-comments-state'));
    }
  });
})();
