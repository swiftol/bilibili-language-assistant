(() => {
  if (window.top !== window || !/\/video\/(?:BV\w+|av\d+)/i.test(location.pathname)) return;

  const mobile = Math.min(screen.width, screen.height) <= 699 &&
    (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

  if (mobile) {
    let pending = true, timer;
    const scope = new AbortController();
    const playbackReady = new Promise(resolve => {
      const release = () => { pending = false; clearTimeout(timer); scope.abort(); resolve(); };
      document.addEventListener('loadeddata', event => {
        if (event.target.matches?.('.player-wrap video,.bpx-player-container video')) release();
      }, {capture:true, signal:scope.signal});
      // Allow title and danmaku enrichment once the player has a frame. The
      // fallback also covers videos that require an explicit tap to start.
      const allowPausedVideo = () => { timer = setTimeout(release, 6500); };
      if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', allowPausedVideo, {once:true, signal:scope.signal});
      else allowPausedVideo();
    });
    globalThis.BiliVideoStartup = { waiting: () => pending, playbackReady };
  }

  function readPage(state) {
    const button = state?.elecFullInfo?.show_info;
    if (button?.icon) button.icon = '';
    if (!mobile) return;

    const avatar = imageURL(state?.upData?.face || state?.videoData?.owner?.face, '@96w_96h_1c_1s_!web-avatar.avif');
    if (avatar) {
      document.documentElement.style.setProperty('--bili-startup-avatar', 'url(' + JSON.stringify(avatar) + ')');
      document.documentElement.setAttribute('data-bili-startup-avatar', '');
    }
    const fans = state?.upData?.fans;
    if (Number.isFinite(fans) && fans >= 0) {
      const count = new Intl.NumberFormat('zh-CN', {notation:'compact', maximumFractionDigits:1}).format(fans);
      document.documentElement.style.setProperty('--bili-startup-fans', JSON.stringify(count + ' 粉丝'));
      document.documentElement.setAttribute('data-bili-startup-fans', '');
    }
    reserveEpisodes(state?.videoData);
    document.dispatchEvent(new Event('bili-video-initial-state'));

    const poster = imageURL(state?.videoData?.pic, '@672w_378h_1c.webp');
    if (poster) {
      document.documentElement.style.setProperty('--bili-startup-poster', 'url(' + JSON.stringify(poster) + ')');
      document.documentElement.setAttribute('data-bili-startup-poster', '');
    }
    if (!document.hidden) {
      // Match the responsive AVIF requested by the native mobile recommendation cards.
      for (const item of (Array.isArray(state?.related) ? state.related.slice(0, 2) : [])) {
        const cover = imageURL(item.pic, '@336w_190h_1c_!web-video-rcmd-cover.avif');
        if (cover) appendLink('preload', cover, 'image', 'low');
      }
      prioritizeFirstCovers();
    }

    // Use the exact same asset the page will insert later.
    const script = (state?.insertScripts || []).find(url =>
      /^(?:https:)?\/\/s1\.hdslb\.com\/bfs\/static\/jinkela\/video\/video\.[\w.]+\.js$/.test(url)
    );
    if (script) appendLink('preload', script, 'script');

    // The page picks this version when it creates its original comment widget.
    if (state?.isModern && new URLSearchParams(location.search).get('old_comment') !== '1') {
      const hash = state.abtest?.comment_version_hash || '';
      if (!hash || /^[a-z0-9]{6,40}$/i.test(hash)) {
        const comments = '//s1.hdslb.com/bfs/seed/jinkela/commentpc/bili-comments' + (hash ? '.' + hash : '') + '.js';
        eagerFirstComments();
        if (!document.hidden) appendLink('preload', comments, 'script', 'low');
      }
    }
  }

  function prioritizeFirstCovers() {
    const selector = '.rcmd-tab .video-page-card-small a.video-awesome-img img[src]';
    let timer;
    function prioritize() {
      const covers = [...document.querySelectorAll(selector)].slice(0, 3);
      for (const cover of covers) {
        if (cover.loading !== 'lazy') continue;
        cover.fetchPriority = 'low';
        cover.loading = 'eager';
      }
      if (covers.length >= 3) stop();
    }
    function stop() {
      observer.disconnect();
      clearTimeout(timer);
    }
    const observer = new MutationObserver(records => {
      if (records.some(record => record.target.closest?.('.rcmd-tab') ||
        [...record.addedNodes].some(node => node.matches?.('.rcmd-tab') || node.querySelector?.('.rcmd-tab')))) prioritize();
    });
    observer.observe(document, {childList:true, subtree:true});
    timer = setTimeout(stop, 12000);
    prioritize();
  }

  function reserveEpisodes(video) {
    if (!video || new URLSearchParams(location.search).has('bili_folder_play')) return;
    const collection = video.ugc_season?.sections?.flatMap(section => section.episodes || []) || [];
    const count = Number(video.pages?.length > 1) + Number(collection.length > 1);
    if (!count) return;
    const html = document.documentElement;
    html.style.setProperty('--bili-episodes-height', (120 * count + 4) + 'px');
    html.setAttribute('data-bili-episodes-reserved', '');
  }

  function eagerFirstComments() {
    const selector = '.video-container-v1 #commentapp > bili-comments';
    const stop = () => { observer.disconnect(); clearTimeout(timeout); };
    function enable(widget) {
      if (!widget?.isConnected) return false;
      // connectedCallback reads this attribute after its asynchronous locale setup.
      widget.removeAttribute('lazy-load');
      stop();
      return true;
    }
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (enable(node.matches(selector) ? node : node.querySelector(selector))) return;
      }
    });
    const timeout = setTimeout(stop, 45000);
    if (!enable(document.querySelector(selector))) observer.observe(document, {childList:true, subtree:true});
  }

  function imageURL(raw, size) {
    if (typeof raw !== 'string' || !raw) return '';
    let url;
    try { url = new URL(raw, location.href); } catch { return ''; }
    if (!/^https?:$/.test(url.protocol) || !/^i\d+\.hdslb\.com$/.test(url.hostname) ||
        !/^\/bfs\/(?:archive|face)\/[\w.-]+\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return '';
    return 'https://i0.hdslb.com' + url.pathname + size;
  }

  function appendLink(rel, href, as, priority) {
    const link = document.createElement('link');
    link.rel = rel;
    link.href = href;
    if (as) link.as = as;
    else link.crossOrigin = 'anonymous';
    if (priority) link.fetchPriority = priority;
    (document.head || document.documentElement).append(link);
  }

  function warmMedia(playinfo) {
    const dash = playinfo?.data?.dash;
    const quality = dash?.video?.filter(item => item.id === playinfo.data.quality) || [];
    let avc = false;
    try { avc = localStorage.getItem('bilibili_player_codec_prefer_type') === '2'; } catch {}
    const video = (avc && quality.find(item => item.codecid === 7)) || quality[0] || dash?.video?.[0];
    const audio = dash?.audio?.[0];
    const origins = new Set();
    for (const track of [video, audio]) {
      const raw = track?.baseUrl || track?.base_url;
      if (!raw) continue;
      let url;
      try { url = new URL(raw, location.href); } catch { continue; }
      if (url.protocol === 'https:' && /(?:\.bilivideo\.(?:com|cn)|\.akamaized\.net)$/.test(url.hostname))
        origins.add(url.origin);
    }
    for (const origin of origins) appendLink('preconnect', origin);
  }

  function onInitialValue(key, read) {
    const run = value => {
      try { read(value); } catch {}
    };
    if (Object.hasOwn(window, key)) {
      run(window[key]);
      return;
    }
    Object.defineProperty(window, key, {
      configurable: true,
      set(value) {
        Object.defineProperty(window, key, {
          configurable: true, enumerable: true, writable: true, value
        });
        run(value);
      }
    });
  }

  onInitialValue('__INITIAL_STATE__', readPage);
  if (mobile) onInitialValue('__playinfo__', warmMedia);
})();
