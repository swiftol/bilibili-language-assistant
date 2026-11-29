(() => {
  if(location.hostname!=='www.bilibili.com'||document.documentElement.dataset.mobileAppPage==='home')return;
  let binding=null;
  const mobileRecommendations=matchMedia('(max-width:699px), (orientation:portrait)');
  let recommendations=null;
  const moreRecommendations=new IntersectionObserver(entries=>{
    const entry=entries.findLast(entry=>entry.target===recommendations?.footer);
    if(!entry)return;
    recommendations.nearEnd=entry.isIntersecting;
    revealRecommendations();
  },{rootMargin:'0px 0px 280px'});

  function revealRecommendations(){
    const state=recommendations;
    if(!state?.nearEnd||!state.footer.isConnected||document.hidden||
       state.container.dataset.mobilePanel!=='details'||state.container.hasAttribute('data-bili-comments-preload'))return;
    const label=state.footer.textContent.trim();
    if(!/^(?:展开|展開|expand|show more|see more|もっと見る)$/i.test(label))return;
    const route=location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1');
    if(state.route===route)return;
    state.route=route;
    state.footer.click();
  }

  function bindRecommendations(container){
    const footer=mobileRecommendations.matches?container?.querySelector('.rcmd-tab .recommend-list-v1 > .rec-footer'):null;
    if(footer===recommendations?.footer){revealRecommendations();return;}
    if(recommendations){
      moreRecommendations.unobserve(recommendations.footer);
      recommendations.footer.parentElement?.removeAttribute('data-bili-auto-recommendations');
      recommendations=null;
    }
    if(!footer)return;
    footer.parentElement.setAttribute('data-bili-auto-recommendations','');
    recommendations={container,footer,nearEnd:false,route:''};
    moreRecommendations.observe(footer);
  }

  function install(){
    if(globalThis.BiliVideoHydration?.pending())return;
    const container=document.querySelector('.video-container-v1');
    bindRecommendations(container);
    const left=container?.querySelector(':scope > .left-container');
    const player=left?.querySelector(':scope > .player-wrap');
    if(binding&&(binding.container!==container||binding.player!==player)){
      binding.dispose();
      binding=null;
    }
    if(!player)return;
    if(binding){binding.sync();return;}
    const scope=new AbortController();
    const listener={capture:true,signal:scope.signal};
    const {indicator,acceptsSwipe,settleOptions,motion}=globalThis.BiliMobileTabMotion;
    const panelNames=['details','comments'];
    const tabs=document.createElement('div'),bar=document.createElement('span');
    tabs.id='bili-mobile-video-tabs';
    tabs.setAttribute('role','tablist');
    tabs.setAttribute('aria-label','视频详情');
    bar.className='tab-indicator';
    bar.setAttribute('aria-hidden','true');
    const tabButtons=panelNames.map((name,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('role','tab');
      button.setAttribute('aria-selected','false');
      button.textContent=index===0?'简介':'评论';
      button.addEventListener('click',()=>select(name));
      tabs.append(button);
      return button;
    });
    tabs.append(bar);
    player.after(tabs);
    const tabIndicator=indicator(tabs,bar);
    function syncTabs(name){
      const index=panelNames.indexOf(name);
      for(const [i,button] of tabButtons.entries())button.setAttribute('aria-selected',String(i===index));
      tabIndicator.measure();
      tabIndicator.move(index);
    }
    const headerObserver=new ResizeObserver(records=>{
      for(const entry of records){
        if(entry.target===player)tabs.style.setProperty('--bili-video-tab-top',entry.borderBoxSize[0].blockSize+'px');
        else if(!scene)syncTabs(container.dataset.mobilePanel);
      }
    });
    headerObserver.observe(player,{box:'border-box'});
    headerObserver.observe(tabs);
    function syncCommentVisibility(){
      const landscape=matchMedia('(min-width:700px) and (orientation:landscape)').matches;
      const host=container.querySelector('#commentapp');
      if(!host)return;
      if(host.inert!==(container.dataset.mobilePanel==='details'&&!landscape))
        host.inert=container.dataset.mobilePanel==='details'&&!landscape;
    }
    const panelScroll=new Map();
    let scrollRoute=location.pathname+location.search;
    function syncScrollRoute(){
      const route=location.pathname+location.search;
      if(scrollRoute!==route){panelScroll.clear();scrollRoute=route;}
    }
    function commitPanel(name,beforeScroll=Math.max(0,scrollY)){
      syncScrollRoute();
      const previous=container.dataset.mobilePanel;
      const switched=previous&&previous!==name;
      if(switched)panelScroll.set(previous,beforeScroll);
      const y=switched?(panelScroll.get(name)??0):beforeScroll;
      function showPanel(){
        container.dataset.mobilePanel=name;
        syncCommentVisibility();
        if(Math.abs(scrollY-y)>1)window.scrollTo({top:y,behavior:'instant'});
      }
      const layout=globalThis.BiliMobileVideoLayout;
      if(switched&&layout)layout.preservePausedPreview(showPanel);
      else showPanel();
      syncTabs(name);
      if(name==='details')revealRecommendations();
      if(previous!==name)document.dispatchEvent(new Event('bili-web-translation-refresh'));
    }
    let scene=null,frame=0,animations=[];
    let start=null, suppress=false, suppressTimer=0;
    const translation=offset=>'translate3d('+offset+'px,0,0)';
    function panelNodes(name){
      const nodes=[],comments=container.querySelector('#commentapp');
      function walk(parent){
        for(const node of parent.children){
          if(node.matches('.player-wrap,#bili-mobile-shortcuts,#bili-mobile-video-tabs'))continue;
          if(node===comments){if(name==='comments')nodes.push(node);continue;}
          if(name==='comments'&&!node.contains(comments))continue;
          const css=getComputedStyle(node);
          if(css.display==='none'||css.visibility==='hidden')continue;
          if(css.display==='contents'||node.contains(player)||node.contains(comments))walk(node);
          else nodes.push(node);
        }
      }
      walk(container);
      return nodes;
    }
    function stopFrame(){cancelAnimationFrame(frame);frame=0;}
    function interruptMotion(){
      stopFrame();
      if(!animations.length)return;
      const transform=getComputedStyle(scene.nodes[0]).transform;
      const offset=transform==='none'?scene.offset:new DOMMatrixReadOnly(transform).m41;
      for(const animation of animations)animation.cancel();
      animations=[];
      renderScene(offset);
    }
    function stopMotion(){
      stopFrame();
      for(const animation of animations)animation.cancel();
      animations=[];
      if(!scene)return;
      for(const [node,css] of scene.saved.reverse())node.style.cssText=css;
      container.removeAttribute('data-bili-comments-preload');
      scene=null;
      if(container.isConnected)document.dispatchEvent(new Event('bili-mobile-panel-settled'));
    }
    function prepareScene(){
      if(scene)return scene;
      syncScrollRoute();
      container.setAttribute('data-bili-comments-preload','');
      const scroll=Math.max(0,scrollY),selected=container.dataset.mobilePanel;
      const box=container.getBoundingClientRect(),width=box.width;
      const top=Math.max(0,tabs.getBoundingClientRect().bottom);
      const nav=document.getElementById('bili-mobile-web-nav')?.getBoundingClientRect();
      const bottom=Math.min(innerHeight,nav?.top>0?nav.top:innerHeight);
      const saved=new Map([[container,container.style.cssText]]),entries=[],offscreen=[];
      container.style.setProperty('min-height',box.height+'px','important');
      container.style.setProperty('overflow-anchor','none','important');
      container.style.setProperty('justify-content','flex-start','important');
      // Measure the real content once. The player stays in its original layout.
      for(const [page,name] of panelNames.entries()){
        container.dataset.mobilePanel=name;
        const scrollDelta=name===selected?0:scroll-(panelScroll.get(name)??0);
        for(const node of panelNodes(name)){
          const rect=node.getBoundingClientRect(),y=rect.top+scrollDelta;
          if(!rect.width||!rect.height||y+rect.height<=top||y>=bottom||rect.right<=box.left||rect.left>=box.right){
            offscreen.push(node);
            continue;
          }
          const css=getComputedStyle(node);
          entries.push({node,rect,y,page,display:css.display,overflow:css.overflow});
        }
      }
      container.dataset.mobilePanel=selected;
      // Promoted nodes leave the document flow. Park the remaining content so
      // it cannot jump into the space they vacate during the transition.
      for(const node of offscreen){
        saved.set(node,node.style.cssText);
        node.style.setProperty('display','none','important');
      }
      for(const {node,rect,y,page,display,overflow} of entries){
        for(let parent=node.parentElement;parent&&parent!==container;parent=parent.parentElement){
          if(parent.matches('.right-container,.right-container-inner')&&!saved.has(parent)){
            saved.set(parent,parent.style.cssText);
            parent.style.setProperty('display','contents','important');
          }
        }
        if(!saved.has(node))saved.set(node,node.style.cssText);
        const left=rect.left+page*width;
        const clip='inset('+[top-y,rect.right-box.right,y+rect.height-bottom,box.left-rect.left]
          .map(value=>Math.max(0,value)+'px').join(' ')+')';
        const style=node.style;
        for(const [key,value] of Object.entries({
          position:'fixed',inset:y+'px auto auto '+left+'px',width:rect.width+'px',height:rect.height+'px',
          overflow:node.id==='commentapp'?'visible':overflow,'min-height':'0','max-height':'none',
          margin:'0','box-sizing':'border-box',display,visibility:'visible','pointer-events':'none',
          'z-index':'24','will-change':'transform','clip-path':clip
        }))style.setProperty(key,value,'important');
        if(node.id==='commentapp')style.setProperty('opacity','1','important');
      }
      scene={saved:[...saved],nodes:entries.map(({node})=>node),scroll,width,offset:selected==='comments'?-width:0};
      tabIndicator.measure();
      renderScene(scene.offset);
      return scene;
    }
    function renderScene(offset){
      if(!scene)return;
      scene.offset=offset;
      for(const node of scene.nodes)node.style.setProperty('transform',translation(offset),'important');
      tabIndicator.move(0,1,-offset/scene.width);
    }
    function movePanel(){
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;
        if(!start)return;
        const view=prepareScene();
        start.base??=view.offset;
        renderScene(Math.max(-view.width,Math.min(0,start.base+start.dx)));
      });
    }
    function select(name,animate=true){
      interruptMotion();
      if(!animate||motion.matches||!scene&&name===container.dataset.mobilePanel){
        const before=scene?.scroll??Math.max(0,scrollY);
        stopMotion();commitPanel(name,before);return;
      }
      const view=prepareScene(),from=view.offset,to=name==='comments'?-view.width:0;
      if(Math.abs(from-to)<1||!view.nodes.length){stopMotion();commitPanel(name,view.scroll);return;}
      const options=settleOptions(to-from,view.width);
      tabIndicator.settle(0,1,-from/view.width,-to/view.width,options);
      animations=view.nodes.map(node=>{
        node.style.removeProperty('transform');
        return node.animate([{transform:translation(from)},{transform:translation(to)}],options);
      });
      animations[0].onfinish=()=>{stopMotion();commitPanel(name,view.scroll);};
    }
    function commentLink(){
      return /^#reply([1-9]\d{0,19})$/.exec(location.hash)?.[1];
    }
    function followCommentLink(reply){
      select('comments',false);
      document.dispatchEvent(new CustomEvent('bili-mobile-focus-comment',{detail:reply}));
    }
    binding={container,player,sync:syncCommentVisibility,dispose(){scope.abort();clearTimeout(suppressTimer);stopMotion();headerObserver.disconnect();tabs.remove();}};
    const linkedReply=commentLink();
    if(linkedReply)followCommentLink(linkedReply);
    else commitPanel('details');
    window.addEventListener('hashchange',()=>{
      const reply=commentLink();
      if(reply&&container.isConnected)followCommentLink(reply);
    },{signal:scope.signal});
    function beginDrag(e,point,id,source){
      suppress=false;
      if(matchMedia('(min-width:700px) and (orientation:landscape)').matches ||
         e.target.closest('#bili-mobile-me,#bili-mobile-shortcuts,#bili-mobile-video-tabs,#bili-mobile-folder-player,.bili-episode-rail,.player-wrap') ||
         e.composedPath().some(node=>node?.matches?.('input,textarea,select,[contenteditable=true],[role=textbox]')))return;
      interruptMotion();
      start={x:point.clientX,y:point.clientY,at:e.timeStamp,dx:0,id,source,base:scene?.offset,
        panel:scene?(scene.offset<=-scene.width/2?'comments':'details'):container.dataset.mobilePanel,
        dragging:false,vertical:false};
    }
    function updateDrag(e,point){
      if(start.vertical)return;
      const dx=point.clientX-start.x,dy=point.clientY-start.y;
      if(!start.dragging){
        if(Math.hypot(dx,dy)<7)return;
        if(Math.abs(dx)<Math.abs(dy)*1.2){start.vertical=true;return;}
        start.dragging=true;
        if(start.source==='mouse')container.setPointerCapture(start.id);
      }
      if(e.cancelable)e.preventDefault();
      start.dx=dx;
      if(!motion.matches)movePanel();
    }
    function finishDrag(point,time){
      const state=start;
      start=null;
      if(!state.dragging){if(scene)select(state.panel);return;}
      const dx=point?point.clientX-state.x:0;
      const valid=point&&acceptsSwipe(Math.abs(dx),scene?.width||container.clientWidth,time-state.at);
      select(valid?(dx<0?'comments':'details'):state.panel);
      clearTimeout(suppressTimer);
      suppress=true;
      suppressTimer=setTimeout(()=>suppress=false,350);
    }
    container.addEventListener('touchstart',e=>{
      if(e.touches.length!==1){if(start?.source==='touch')finishDrag(null);return;}
      const touch=e.touches[0];
      beginDrag(e,touch,touch.identifier,'touch');
    },{...listener,passive:true});
    container.addEventListener('touchmove',e=>{
      if(start?.source!=='touch'||e.touches.length!==1||e.touches[0].identifier!==start.id)return;
      updateDrag(e,e.touches[0]);
    },{...listener,passive:false});
    container.addEventListener('touchend',e=>{
      if(start?.source!=='touch')return;
      const touch=Array.from(e.changedTouches).find(t=>t.identifier===start.id);
      if(touch)finishDrag(touch,e.timeStamp);
    },{...listener,passive:true});
    container.addEventListener('touchcancel',()=>{if(start?.source==='touch')finishDrag(null);},listener);
    container.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'&&e.isPrimary&&e.button===0)beginDrag(e,e,e.pointerId,'mouse');
    },listener);
    container.addEventListener('pointermove',e=>{
      if(start?.source==='mouse'&&start.id===e.pointerId)updateDrag(e,e);
    },listener);
    container.addEventListener('pointerup',e=>{
      if(start?.source==='mouse'&&start.id===e.pointerId)finishDrag(e,e.timeStamp);
    },listener);
    container.addEventListener('pointercancel',e=>{
      if(start?.source==='mouse'&&start.id===e.pointerId)finishDrag(null);
    },listener);
    window.addEventListener('resize',()=>{start=null;stopMotion();syncTabs(container.dataset.mobilePanel);syncCommentVisibility();},{signal:scope.signal});

    container.addEventListener('click',e=>{
      if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}
    },listener);
  }
  function sync(){
    install();
    const avatar=document.querySelector('.video-container-v1 .up-avatar');
    if(avatar&&!document.documentElement.hasAttribute('data-bili-startup-avatar')&&!avatar.querySelector('img,picture,.bili-avatar-img'))
      document.dispatchEvent(new Event('bili-mobile-fill-video-avatar'));
  }
  let pending=0;
  const mountSelector='.video-container-v1,.left-container,.right-container,.player-wrap,#commentapp,.up-avatar,.recommend-list-v1,.rec-footer';
  new MutationObserver(records=>{
    if(pending||document.hidden||!globalThis.BiliVideoHydration?.mountChanged(records,mountSelector))return;
    pending=requestAnimationFrame(()=>{pending=0;sync();});
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  window.addEventListener('popstate',sync);
  mobileRecommendations.addEventListener('change',sync);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)sync();
  });
  sync();
})();







