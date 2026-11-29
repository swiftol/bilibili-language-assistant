(() => {
  document.addEventListener('bili-mobile-read-video-layout', event => {
    const video = window.__INITIAL_STATE__?.videoData;
    if (!video || (event.detail !== video.bvid && event.detail !== 'av' + video.aid)) return;
    const part = Number(new URLSearchParams(location.search).get('p')) || 1;
    const page = video.pages?.find(item => Number(item.page) === part);
    const dimension = page?.dimension || (part === 1 ? video.dimension : null);
    document.dispatchEvent(new CustomEvent('bili-mobile-video-layout', {
      detail: JSON.stringify({bvid: video.bvid, cid: page?.cid || (part === 1 ? video.cid : null), dimension})
    }));
  });
  document.addEventListener('bili-mobile-read-episodes', event => {
    const video = window.__INITIAL_STATE__?.videoData;
    if (!video || (event.detail !== video.bvid && event.detail !== 'av' + video.aid)) return;
    if (!Array.isArray(video.pages) && !video.ugc_season?.sections?.length) return;
    const pages = (video.pages || []).map(({page, part}) => ({page, part}));
    const season = video.ugc_season;
    const collection = season && {
      title: season.title,
      sections: (season.sections || []).map(section => ({
        title: section.title,
        episodes: (section.episodes || []).map(episode => ({
          bvid: episode.bvid || episode.arc?.bvid,
          aid: episode.aid || episode.arc?.aid,
          title: episode.title || episode.arc?.title || episode.page?.part,
          page: {page: episode.page?.page}
        }))
      }))
    };
    document.dispatchEvent(new CustomEvent('bili-mobile-episode-data', {
      detail: JSON.stringify({bvid: video.bvid, aid: video.aid, pages, ugc_season: collection})
    }));
  });
  let focusSequence=0;
  document.addEventListener('bili-mobile-focus-comment', async event => {
    const reply=event.detail;
    if(typeof reply!=='string'||!/^[1-9]\d{0,19}$/.test(reply)||location.hash!=='#reply'+reply)return;
    const sequence=++focusSequence;
    const route=location.href;
    const deadline=performance.now()+13000;
    const selectors='bili-comment-thread-renderer,bili-comment-renderer,bili-comment-replies-renderer,bili-comment-reply-renderer';
    function findReply(root){
      for(const node of root.querySelectorAll(selectors)){
        if(node.matches('bili-comment-renderer,bili-comment-reply-renderer')&&node.data?.rpid_str===reply)return node;
        const match=node.shadowRoot&&findReply(node.shadowRoot);
        if(match)return match;
      }
    }
    const active=()=>sequence===focusSequence&&location.href===route&&
      document.querySelector('.video-container-v1')?.dataset.mobilePanel==='comments';
    let requested;
    while(active()&&performance.now()<deadline){
      const comments=document.querySelector('#commentapp bili-comments');
      if(comments?.shadowRoot){
        const target=findReply(comments.shadowRoot);
        if(target){
          const player=document.querySelector('.video-container-v1 .player-wrap');
          const playerRect=player?.getBoundingClientRect();
          const pinned=player&&getComputedStyle(player).position==='sticky';
          const top=pinned?Math.max(0,playerRect.height):0;
          const bottom=document.getElementById('bili-mobile-web-nav')?.getBoundingClientRect().top||innerHeight;
          const offset=Math.min(top+12,Math.max(12,bottom-100));
          window.scrollBy({top:target.getBoundingClientRect().top-offset,behavior:'instant'});
          const body=target.shadowRoot?.querySelector('#body');
          body?.animate([{backgroundColor:'#99d7e64d'},{backgroundColor:'transparent'}],{duration:2400});
          return;
        }
        if(requested!==comments&&comments.seekRpid!==reply&&comments.getAttribute('seek-id')!==reply&&
           comments.oid&&comments.type&&typeof comments.reload==='function'){
          requested=comments;
          comments.setAttribute('seek-id',reply);
          void comments.reload({oid:comments.oid,type:comments.type,seekRpid:reply,spmPrefix:comments.spmPrefix,
            disableUpActions:comments.disableUpActions}).catch(()=>{});
        }
      }
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    if(active()){
      const host=document.querySelector('#commentapp');
      if(!host)return;
      const message=document.createElement('div');
      message.setAttribute('role','status');
      message.textContent='暂时无法定位这条评论';
      message.style.cssText='padding:10px 14px;color:var(--text2,#91a4ae);font-size:14px';
      host.prepend(message);
      message.scrollIntoView({block:'center',behavior:'instant'});
      setTimeout(()=>message.remove(),5000);
    }
  });
  document.addEventListener('bili-mobile-fill-video-avatar', () => {
    const state=window.__INITIAL_STATE__; if(!state||document.querySelector('#app[data-server-rendered]'))return;
    function fill(el,url){if(!el || !url || el.querySelector('img, picture, .bili-avatar-img') || el.dataset.mobileImage)return;el.dataset.mobileImage='1';const image=document.createElement('img');image.alt='';image.loading='lazy';image.src=url.replace(/^http:/,'https:');image.style.cssText='width:100%;height:100%;object-fit:cover;display:block';el.append(image)}
    fill(document.querySelector('.up-avatar'),state.videoData?.owner?.face);
  });
})();
