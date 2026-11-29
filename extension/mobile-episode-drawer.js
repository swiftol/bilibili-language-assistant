// Creator collections and multipart videos, using the video's own episode data.
(()=>{
  if(location.hostname!=='www.bilibili.com'||window.top!==window||document.documentElement.dataset.mobileAppPage==='home')return;
  const narrow=matchMedia('(max-width:699px), (orientation:portrait)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const html=document.documentElement;
  const style=document.createElement('style');
  style.textContent=`
@media(max-width:699px),(orientation:portrait){
html.bili-mobile-web .video-container-v1[data-mobile-episodes] :is(.video-pod,#multi_page),
html[data-bili-episodes-reserved] .video-container-v1 :is(.video-pod,#multi_page){display:none!important}
.video-container-v1[data-mobile-panel=comments] #bili-mobile-episodes{display:none!important}
html[data-bili-episodes-reserved]:not([data-bili-fast-full],[data-bili-folder-playback])
  .video-container-v1:not([data-mobile-panel=comments],[data-mobile-episodes])>.left-container::after{
  content:"";display:block;order:7;width:100%;height:var(--bili-episodes-height);pointer-events:none
}
}
:is(#bili-mobile-episodes,#bili-mobile-folder-player){order:7!important;min-width:0;width:100%;box-sizing:border-box;padding:6px 12px 8px;color:#edf4f5}
#bili-mobile-episodes{font:12px/1.5 system-ui}
#bili-mobile-episodes .bili-episode-rail{box-sizing:border-box;height:60px}
#bili-mobile-episodes .bili-episode-open{height:42px}
#bili-mobile-folder-player{
  position:relative;padding:0 12px;height:46px;border-block:1px solid var(--line_regular,#ffffff15);
  color:var(--text1,#edf4f5)
}
#bili-mobile-folder-player .bili-episode-actions{height:44px;margin:0;gap:0}
#bili-mobile-folder-player .bili-episode-actions button{
  min-height:44px;border:0;border-radius:0;background:transparent;color:inherit
}
#bili-mobile-folder-player .bili-episode-actions button:hover{background:#ffffff09}
#bili-mobile-folder-player .bili-episode-open{padding-inline:8px;font-size:14px}
#bili-mobile-folder-player .bili-episode-open span:last-child{font-size:12px;color:var(--text2,#a0b0b8)}
#bili-mobile-folder-player .bili-episode-status:not(:empty){
  position:absolute;inset:0 50px;display:grid;place-items:center;margin:0;padding:0 8px;
  background:var(--bg1,#151b1f);font-size:12px;text-align:center;pointer-events:none
}
@media(max-width:699px),(orientation:portrait){
  html[data-bili-folder-playback]:not([data-bili-fast-full]) .video-container-v1:not([data-mobile-panel=comments])
  >.left-container:not(:has(>#bili-mobile-folder-player))::after{
    content:var(--bili-folder-start-label);order:7;display:block;box-sizing:border-box;
    width:100%;height:46px;padding:0 58px;border-block:1px solid var(--line_regular,#ffffff15);
    color:var(--text1,#edf4f5);font-size:14px;line-height:44px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none
  }
}
@media(min-width:700px) and (orientation:landscape){#bili-mobile-episodes{display:none!important}}
html[data-bili-fast-full] :is(#bili-mobile-episodes,#bili-mobile-folder-player),
.video-container-v1[data-mobile-panel=comments] #bili-mobile-folder-player{display:none!important}
.bili-episode-group+.bili-episode-group{margin-top:10px}
.bili-episode-rail{display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;scroll-snap-type:x proximity;touch-action:pan-x pan-y;padding:2px}
.bili-episode-rail::-webkit-scrollbar{display:none}
.bili-episode-card,.bili-episode-open{box-sizing:border-box;border:1px solid transparent;border-radius:9px;background:#222d33;color:#edf4f5;text-align:left;font:inherit}
.bili-episode-card{display:flex;align-items:center;min-width:0;min-height:50px;padding:9px 10px;text-decoration:none}
.bili-episode-rail .bili-episode-card{flex:0 0 39%;scroll-snap-align:start}
.bili-episode-card span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.bili-episode-card[aria-current=true]{color:#99d7e6;border-color:#99d7e64d;background:#263b43;font-weight:650}
.bili-episode-open{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:42px;margin-top:8px;padding:8px 11px;cursor:pointer}
.bili-episode-open span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bili-episode-open span:last-child{white-space:nowrap;color:#99d7e6}
.bili-episode-actions{display:flex;gap:6px;align-items:stretch;margin-top:8px}
.bili-episode-actions .bili-episode-open{min-width:0;flex:1;margin-top:0}
.bili-episode-step{width:38px;min-height:42px;flex:none;justify-content:center;padding:0;font-size:22px}
.bili-episode-actions button:disabled{opacity:.45;cursor:default}
.bili-episode-status:not(:empty){display:block;margin:4px 2px;color:#9dabb2}
#bili-episode-sheet{position:fixed;inset:var(--sheet-top,25dvh) 0 0;width:100%;max-width:none;height:auto;max-height:none;margin:0;padding:0;box-sizing:border-box;border:0;border-radius:18px 18px 0 0;background:#151b1f;color:#edf4f5;font:14px/1.4 system-ui;overflow:hidden;overscroll-behavior:contain}
#bili-episode-sheet[open]{display:flex;flex-direction:column}
#bili-episode-sheet::backdrop{background:#0003}
.bili-episode-grip{display:grid;place-items:center;flex:none;height:30px;touch-action:none;cursor:grab;user-select:none}
.bili-episode-grip::before{content:'';width:38px;height:4px;border-radius:8px;background:#77878f}
.bili-episode-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 14px 10px}
.bili-episode-head h2{font-size:17px;line-height:1.35;margin:0;color:inherit}
.bili-episode-head small{color:#9dabb2}
.bili-episode-close{flex:none;width:42px;height:42px;background:#222d33;color:inherit;border:0;border-radius:50%;font-size:23px;cursor:pointer}
.bili-episode-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:8px;overflow:auto;overscroll-behavior:contain;padding:4px 14px max(16px,env(safe-area-inset-bottom));touch-action:pan-y}
.bili-episode-section{grid-column:1/-1;font-weight:650;padding:7px 0 2px}
.bili-episode-more{grid-column:1/-1;min-height:42px;text-align:center;color:#99d7e6}
.bili-episode-foot{flex:none;display:flex;flex-wrap:wrap;gap:0 16px;padding:8px 14px max(10px,env(safe-area-inset-bottom));border-top:1px solid #fff1}
.bili-episode-foot :is(a,button){display:inline-flex;align-items:center;min-height:36px;color:#99d7e6;text-decoration:none}
.bili-episode-foot button{padding:0;border:0;background:none;font:inherit;cursor:pointer}
`;
  document.documentElement.append(style);

  let route='',view=null,request=null,strip=null,container=null,scheduled=false;
  let apiTried=false,retry=null,attempts=0,nextProbe=0;
  let sheet=null,motion=null,drag=null;
  function getRoute(){
    const url=new URL(location.href);
    const video=url.pathname.match(/\/(?:video)\/(BV[0-9A-Za-z]+|av\d+)(?:\/|$)/)?.[1];
    const listed=url.pathname.startsWith('/list/')&&url.searchParams.get('bvid');
    const id=video||(/^BV[0-9A-Za-z]+$/.test(listed||'')?listed:'');
    const part=Number(url.searchParams.get('p'))||1;
    return id?{id,part,key:url.pathname+'|'+id+'|'+part}:null;
  }
  function episodeUrl(episode){
    const id=/^BV[0-9A-Za-z]+$/.test(episode.bvid||'')?episode.bvid:/^\d+$/.test(String(episode.aid||''))?'av'+episode.aid:'';
    if(!id)return '';
    const path='/video/'+id+'/'+(episode.part>1?'?p='+episode.part:'');
    return globalThis.BiliVideoRoute?.canonicalURL(path).href||path;
  }
  function groupsFor(data,current){
    const groups=[];
    const parts=(data.pages||[]).map(p=>({bvid:data.bvid,aid:data.aid,part:Number(p.page)||1,title:p.part||'第 '+p.page+' 集',selected:(Number(p.page)||1)===current.part}));
    if(parts.length>1)groups.push({title:'视频选集',episodes:parts});
    const season=data.ugc_season;
    const episodes=(season?.sections||[]).flatMap(section=>(section.episodes||[]).map(e=>({
      bvid:e.bvid||e.arc?.bvid,aid:e.aid||e.arc?.aid,part:Number(e.page?.page)||1,
      title:e.title||e.arc?.title||e.page?.part||'视频',section:season.sections.length>1?section.title:'',
      selected:(e.bvid||e.arc?.bvid)===data.bvid||Boolean(data.aid&&String(e.aid||e.arc?.aid)===String(data.aid))
    }))).filter(e=>episodeUrl(e));
    if(episodes.length>1)groups.push({kind:'collection',title:season.title||'视频合集',episodes});
    return groups;
  }
  function groupFromPod(pod,current){
    if(!pod?.matches('.video-pod'))return null;
    const episodes=[];
    for(const row of pod.querySelectorAll('.video-pod__item[data-key]')){
      const key=row.dataset.key;
      const bvid=/^BV[0-9A-Za-z]+$/.test(key)?key:'';
      const aid=/^(?:av)?\d+$/.test(key)?key.replace(/^av/,''):'';
      const heading=row.querySelector('.simple-base-item:not(.page-item) .title');
      const title=heading?.getAttribute('title')||heading?.textContent.trim();
      if((!bvid&&!aid)||!title)continue;
      episodes.push({bvid,aid,title,part:1,selected:current.id===(bvid||'av'+aid)});
    }
    if(episodes.length<2||!episodes.some(episode=>episode.selected))return null;
    return {title:pod.querySelector('.video-pod__header .title')?.textContent.trim()||'视频合集',episodes};
  }
  function el(tag,className,text){
    const node=document.createElement(tag);
    node.className=className;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function card(episode){
    const link=el('a','bili-episode-card');
    link.href=episode.href||episodeUrl(episode);
    link.append(el('span','',episode.title));
    if(episode.selected){
      link.setAttribute('aria-current','true');
      link.setAttribute('aria-label','正在播放：'+episode.title);
    }
    if(episode.selected||episode.activate)link.onclick=event=>{
      if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(!episode.selected)episode.activate();
    };
    return link;
  }
  function alignCurrent(list){
    const item=list.querySelector('[aria-current=true]');
    if(!item||!list.clientHeight)return;
    const box=list.getBoundingClientRect(),active=item.getBoundingClientRect();
    if(list.classList.contains('bili-episode-rail'))list.scrollLeft+=active.left-box.left-2;
    else if(active.bottom>box.bottom)list.scrollTop+=active.top-box.top-4;
  }
  function discardSheet(){
    motion?.cancel();
    motion=null;
    if(sheet){
      if(sheet.open)sheet.close();
      sheet.remove();
    }
    sheet=null;
    drag=null;
  }
  function animateSheet(from,to,duration,finish){
    motion?.cancel();
    if(reduced.matches){finish();return;}
    const node=sheet;
    const animation=node.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],{duration,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'});
    motion=animation;
    animation.onfinish=()=>{
      if(motion!==animation)return;
      animation.cancel();
      motion=null;
      finish();
    };
  }
  function closeSheet(offset=drag?.offset||0){
    if(!sheet)return;
    drag=null;
    animateSheet(offset,sheet.offsetHeight,200,discardSheet);
  }
  function openSheet(group,parent){
    discardSheet();
    sheet=el('dialog','');
    sheet.id='bili-episode-sheet';
    sheet.setAttribute('aria-labelledby','bili-episode-title');
    const playerBottom=document.querySelector('.video-container-v1 .player-wrap')?.getBoundingClientRect().bottom||0;
    sheet.style.setProperty('--sheet-top',Math.max(0,Math.min(innerHeight*.44,playerBottom))+'px');
    const grip=el('div','bili-episode-grip');
    grip.setAttribute('aria-hidden','true');
    const head=el('header','bili-episode-head'),caption=el('div','');
    const title=el('h2','',group.title);
    title.id='bili-episode-title';
    const count=el('small','',group.summary?.()||'共 '+group.episodes.length+' 集');
    caption.append(title,count);
    const close=el('button','bili-episode-close','×');
    close.type='button';
    close.setAttribute('aria-label','关闭选集');
    close.onclick=()=>closeSheet();
    head.append(caption,close);
    const grid=el('div','bili-episode-grid');
    let previousSection='',rendered=0;
    function appendEpisodes(){
      const fragment=document.createDocumentFragment();
      for(const episode of group.episodes.slice(rendered)){
        if(episode.section&&previousSection!==episode.section)fragment.append(el('div','bili-episode-section',episode.section));
        previousSection=episode.section;
        fragment.append(card(episode));
      }
      rendered=group.episodes.length;
      grid.append(fragment);
    }
    appendEpisodes();
    sheet.append(grip,head,grid);
    if(group.more){
      const more=el('button','bili-episode-open bili-episode-more','加载更多');
      more.type='button';
      if(group.hasMore())grid.append(more);
      more.onclick=async()=>{
        more.disabled=true;
        more.textContent='正在加载…';
        try{
          await group.more();
          if(!more.isConnected)return;
          more.remove();
          appendEpisodes();
          count.textContent=group.summary();
          if(group.hasMore())grid.append(more);
          more.textContent='加载更多';
        }catch(error){
          more.textContent='加载失败，点按重试';
        }finally{more.disabled=false;}
      };
    }
    const related=group.related?.()||[];
    if(group.back||parent||related.length){
      const foot=el('footer','bili-episode-foot');
      if(group.back){
        const back=el('a','','返回收藏夹');
        back.href=group.back;
        foot.append(back);
      }
      for(const entry of parent?[parent]:related){
        const button=el('button','',parent?'返回收藏队列':entry.title);
        button.type='button';
        button.onclick=()=>openSheet(entry,parent?undefined:group);
        foot.append(button);
      }
      sheet.append(foot);
    }
    sheet.addEventListener('cancel',event=>{event.preventDefault();closeSheet();});
    sheet.addEventListener('click',event=>{
      if(event.target!==sheet)return;
      const rect=sheet.getBoundingClientRect();
      if(event.clientY<rect.top)closeSheet();
    });
    grip.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      motion?.cancel();
      motion=null;
      drag={id:event.pointerId,start:event.clientY,offset:0};
      grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId)return;
      drag.offset=Math.max(0,event.clientY-drag.start);
      sheet.style.transform='translateY('+drag.offset+'px)';
    });
    function release(event){
      if(drag?.id!==event.pointerId)return;
      const offset=drag.offset;
      drag=null;
      if(event.type==='pointerup'&&offset>=60){closeSheet(offset);return;}
      sheet.style.transform='';
      if(offset)animateSheet(offset,0,175,()=>{});
    }
    grip.addEventListener('pointerup',release);
    grip.addEventListener('pointercancel',release);
    grip.addEventListener('lostpointercapture',release);
    document.body.append(sheet);
    sheet.showModal();
    alignCurrent(grid);
    animateSheet(sheet.offsetHeight,0,240,()=>{});
  }
  function createGroup(group,steps=[]){
    const block=el('div','bili-episode-group'),rail=steps.length?null:el('div','bili-episode-rail');
    if(rail){
      rail.setAttribute('aria-label',group.title+'选集');
      block.append(rail);
    }
    const open=el('button','bili-episode-open');
    open.type='button';
    open.setAttribute('aria-haspopup','dialog');
    const current=group.episodes.findIndex(episode=>episode.selected);
    const position=el('span','');
    open.append(el('span','',group.title),position);
    open.onclick=()=>openSheet(group);
    const actions=steps.length?el('div','bili-episode-actions'):open;
    if(steps.length)actions.append(steps[0],open,steps[1]);
    block.append(actions);
    function refresh(){
      if(rail){
        rail.replaceChildren(...group.episodes.map(card));
        requestAnimationFrame(()=>alignCurrent(rail));
      }
      position.textContent=(current>=0?(current+1)+'/':'')+(group.total?.()??group.episodes.length)+' · 全部 ›';
    }
    refresh();
    return {block,refresh};
  }
  globalThis.BiliMobileEpisodeDrawer=Object.freeze({createGroup,videoGroups});
  function render(groups){
    const toolbar=container.querySelector('.video-toolbar-container');
    if(!toolbar||container.hasAttribute('data-bili-comments-preload'))return;
    strip=el('section','');
    strip.id='bili-mobile-episodes';
    strip.setAttribute('aria-label','视频分集');
    for(const group of groups)strip.append(createGroup(group).block);
    toolbar.after(strip);
    container.dataset.mobileEpisodes='true';
    html.removeAttribute('data-bili-episodes-reserved');
  }
  function readPageData(id){
    let data;
    const receive=event=>{try{data=JSON.parse(event.detail);}catch{}};
    document.addEventListener('bili-mobile-episode-data',receive,{once:true});
    document.dispatchEvent(new CustomEvent('bili-mobile-read-episodes',{detail:id}));
    document.removeEventListener('bili-mobile-episode-data',receive);
    return data;
  }
  function videoGroups(current=getRoute(),root=document.querySelector('.video-container-v1')){
    const local=current&&readPageData(current.id);
    const groups=local?groupsFor(local,current):[];
    if(current&&!groups.some(group=>group.kind==='collection')){
      const native=groupFromPod(root?.querySelector('.video-pod'),current);
      if(native)groups.push(native);
    }
    return groups;
  }
  function showGroups(groups){
    view=groups;
    if(retry!==null)clearTimeout(retry);
    retry=null;
    request?.abort();
    request=null;
    if(narrow.matches&&container?.querySelector('.video-toolbar-container'))render(view);
  }
  function retryPageData(){
    if(retry!==null||attempts>=8)return;
    attempts++;
    retry=setTimeout(()=>{retry=null;schedule();},300);
  }
  function sync(){
    const hydrating=globalThis.BiliVideoHydration?.pending();
    if(hydrating||html.hasAttribute('data-bili-folder-playback'))return;
    const current=getRoute();
    const next=document.querySelector('.video-container-v1');
    const key=current?.key||'';
    if(route!==key||container!==next){
      request?.abort();
      request=null;
      if(retry!==null)clearTimeout(retry);
      retry=null;
      apiTried=false;
      attempts=0;
      nextProbe=0;
      view=null;
      strip?.remove();
      strip=null;
      if(route&&route!==key)html.removeAttribute('data-bili-episodes-reserved');
      if(container)delete container.dataset.mobileEpisodes;
      discardSheet();
      route=key;
      container=next;
    }
    if(!current||!narrow.matches||!container?.querySelector('.video-toolbar-container'))return;
    if(view){
      if(!strip?.isConnected)render(view);
      return;
    }
    if(performance.now()<nextProbe){retryPageData();return;}
    nextProbe=performance.now()+250;
    const local=readPageData(current.id);
    const groups=local?groupsFor(local,current):[];
    const pod=container.querySelector('.video-pod');
    if(!groups.some(group=>group.kind==='collection')){
      const native=groupFromPod(pod,current);
      if(native)groups.push(native);
    }
    if(groups.length){
      showGroups(groups);
      return;
    }
    if(!local||pod)retryPageData();
    if(local||apiTried)return;
    apiTried=true;
    const controller=new AbortController();
    request=controller;
    const query=current.id.startsWith('BV')?'bvid='+current.id:'aid='+current.id.slice(2);
    fetch('https://api.bilibili.com/x/web-interface/view?'+query,{credentials:'include',signal:controller.signal})
      .then(response=>response.json()).then(result=>{
        if(controller.signal.aborted||getRoute()?.key!==key)return;
        const groups=result.code===0&&result.data?groupsFor(result.data,current):[];
        if(groups.length)showGroups(groups);
      }).catch(()=>{}).finally(()=>{if(request===controller)request=null;});
  }
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;sync();});
  }
  const mountSelector='.video-container-v1,.video-toolbar-container,.video-pod,#multi_page';
  new MutationObserver(records=>{
    if(strip&&!strip.isConnected||globalThis.BiliVideoHydration?.mountChanged(records,mountSelector)||
       records.some(record=>record.target.closest?.('.video-pod,#multi_page')))schedule();
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  document.addEventListener('loadedmetadata',event=>{if(event.target.matches?.('.bpx-player-container video'))schedule();},true);
  document.addEventListener('bili-mobile-panel-settled',schedule);
  narrow.addEventListener('change',()=>{discardSheet();schedule();});
  window.addEventListener('popstate',schedule);
  document.addEventListener('fullscreenchange',discardSheet);
  schedule();
})();
