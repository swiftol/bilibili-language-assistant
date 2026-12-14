if(["www.bilibili.com"].includes(location.hostname)){try{
let saveWarmEpisode, previousEpisode, preferReturn, offerRelated, noteVideoInit;
// Pick a compatible rendition in the original DASH selection pass, before any segment request.
const biliStartCodec = (() => {
  const allowed = window === top && location.hostname === 'www.bilibili.com' &&
    Math.min(screen.width,screen.height) <= 699 && navigator.maxTouchPoints > 0 &&
    new URLSearchParams(location.search).get('bili_mobile_player') !== 'direct';
  // OPPO: the browser selects the failing AVC decoder from the avcC
  // level hint *before* reading the SPS. Keep the SPS and all samples intact.
  function compatibleInit(input, rows) {
    const size=input?.byteLength;
    if (!(size>=128 && size<=65536)) return;
    const b=ArrayBuffer.isView(input) ? new Uint8Array(input.buffer,input.byteOffset,size) :
      input instanceof ArrayBuffer ? new Uint8Array(input) : null;
    if (!b) return;
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
    const word=i=>v.getUint32(i);
    // Walk only complete init boxes; never scan arbitrary byte patterns in samples.
    if (word(4)!==0x66747970 && word(4)!==0x6d6f6f76) return;
    function box(from,end,type) {
      let found=null;
      for (let i=from;i<end;){
        if (i+8>end) return;
        const n=word(i),tag=word(i+4);
        if (n<8 || i+n>end || tag===0x70737368 || tag===0x73696e66 ||
            tag===0x6d646174 || tag===0x6d6f6f66) return;
        if (tag===type) {
          if (found) return;
          found=[i+8,i+n];
        }
        i+=n;
      }
      return found;
    }
    let region=[0,size];
    // moov/trak/mdia/minf/stbl/stsd
    for (const tag of [0x6d6f6f76,0x7472616b,0x6d646961,0x6d696e66,0x7374626c,0x73747364]) {
      region=box(region[0],region[1],tag);
      if (!region) return;
    }
    const [st,end]=region;
    if (end-st<8 || word(st)!==0 || word(st+4)!==1) return;
    const entry=box(st+8,end,0x61766331);
    if (!entry || entry[1]-entry[0]<78) return;
    const w=v.getUint16(entry[0]+24),h=v.getUint16(entry[0]+26);
    if (!w || !h || Math.max(w,h)>1920 || Math.min(w,h)>1080) return;
    const matches=rows.filter(r=>r.width===w && r.height===h);
    if (!matches.length || !matches.every(r=>r.id>0 && r.id<=80 && r.codecid===7 &&
        /^avc1\.640033$/i.test(r.codecs) && r.bandwidth>0 && r.bandwidth<=24000000 &&
        Number(r.frameRate||r.frame_rate)>0 && Number(r.frameRate||r.frame_rate)<=60)) return;
    const config=box(entry[0]+78,entry[1],0x61766343);
    if (!config) return;
    const [i,limit]=config;
    if (limit-i<16 || word(i)!==0x01640033 || b[i+4]!==255 || b[i+5]!==225) return;
    const sps=v.getUint16(i+6),pps=i+8+sps;
    if (sps<6 || pps+4>limit || (b[i+8]&31)!==7 || b[i+9]!==100 ||
        b[i+10]!==0 || b[i+11]!==51 || b[pps]!==1 || !(v.getUint16(pps+1)>0) ||
        pps+3+v.getUint16(pps+1)>limit || (b[pps+3]&31)!==8) return;
    const copy=b.slice();
    copy[i+3]=50;
    return copy;
  }
  function watchAvc(mediaSource,buffer) {
    const append=buffer.appendBuffer;
    if (typeof append!=='function') return;
    buffer.appendBuffer=function(data,...args) {
      let init;
      if (this===buffer && data?.byteLength>=128 && data.byteLength<=65536) {
        try {
          const view=ArrayBuffer.isView(data)?new DataView(data.buffer,data.byteOffset,8):new DataView(data,0,8);
          const type=view.getUint32(4);
          if (type===0x66747970 || type===0x6d6f6f76) init=prepare(data);
        } catch {}
      }
      const result=append.call(this,init||data,...args);
      if (init) performance.mark('bili-video:avc-init-compat');
      return result;
    };
    function prepare(data) {
      if (!/\/video\/(?:BV\w+|av\d+)/i.test(location.pathname)) return;
      const core=window.player?.__core?.(),dash=core?.player,source=dash?.getSource?.();
      if (!source?.video?.length || source.drm_tech_type || source.is_preview ||
          !source.video.every(r=>r.codecid===7 && !r.drm_tech_type && !r.is_preview) ||
          !core.video?.isConnected || core.video.mediaKeys || core.video!==window.player.mediaElement?.() ||
          document.querySelector('[data-btr-mse-active="true"]')) return;
      const proc=dash.getActiveStream?.()?.getProcessors?.()?.find(p=>p.getType?.()==='video');
      if (proc?.getMediaSource?.()!==mediaSource || proc.getBuffer?.()?.getBuffer?.()!==buffer) return;
      return compatibleInit(data,source.video);
    }
  }
  if (allowed && typeof MediaSource==='function') {
    const proto=MediaSource.prototype,add=proto.addSourceBuffer;
    if (typeof add==='function') try {
      proto.addSourceBuffer=function(type,...args){
        const sb=add.call(this,type,...args);
        if (typeof type==='string' && /^video\/mp4\b.*\bavc1\.640033\b/i.test(type)) {
          try { watchAvc(this,sb); } catch {}
        }
        return sb;
      };
    } catch {}
  }
  const supported = new Map();
  function playable(row) {
    if (!/^(hvc1|hev1)\.[\w.]+$/i.test(row.codecs) || row.mimeType && row.mimeType !== 'video/mp4') return false;
    if (!supported.has(row.codecs))
      supported.set(row.codecs, MediaSource.isTypeSupported('video/mp4; codecs="'+row.codecs+'"'));
    return supported.get(row.codecs);
  }
  function covers(rows, candidates) {
    return rows.every(r => r.width > 0 && r.height > 0 && candidates.some(h =>
      h.codecid === 12 && h.id === r.id && h.width === r.width && h.height === r.height && playable(h)));
  }
  function prefer(rows) {
    try {
      if (!allowed || !Array.isArray(rows) || !rows.some(r => r.codecid === 7 && /^avc1\.640033$/i.test(r.codecs))) return false;
      const pref = localStorage.getItem('bilibili_player_codec_prefer_type');
      if (pref !== null && pref !== '0') return false;
      if (['enableHEVCError','decodeHEVCError'].some(k => localStorage.getItem(k) || sessionStorage.getItem(k))) return false;
      if (rows.some(r=>r.drm_tech_type || r.is_preview || r.id > 80)) return false;
      return covers(rows, rows);
    } catch { return false; }
  }
  function preferredId(rows) {
    if (prefer(rows)) return 12;
    try { return ({1:12,2:7,3:13})[localStorage.getItem('bilibili_player_codec_prefer_type')] || 0; }
    catch { return 0; }
  }
  const wrapped = new WeakSet();
  function install(Ctor) {
    const proto=Ctor?.prototype, original=proto?.filterManifest;
    if (typeof original !== 'function' || wrapped.has(proto)) return;
    function select(input,...tail) {
      const manifest=input?.manifest, rows=manifest?.video;
      if (!/\/video\/(?:BV\w+|av\d+)/i.test(location.pathname)) return original.call(this,input,...tail);
      if (!this.externalMediaLoader && !manifest?.drm_tech_type && !manifest?.is_preview &&
          Array.isArray(rows) && rows.some(r=>r?.codecid===7)) {
        try { preferredId.retain?.({dash:manifest}); } catch {}
      }
      if (prefer(rows) && !this.externalMediaLoader && !manifest.drm_tech_type &&
          !manifest.is_preview && !document.querySelector('[data-btr-mse-active="true"]')) {
        try {
          const opts={...input, enableHEVC:true,enableAV1:false,
            manifest:{...manifest,video:rows.filter(r=>r.codecid===12 && playable(r))}};
          const out=original.call(this,opts,...tail);
          const next=out?.manifest?.video;
          if (next?.length && next.every(r=>r.codecid===12 && playable(r)) &&
              covers(rows, next)) {
            performance.mark('bili-video:hevc-start');
            return out;
          }
          performance.mark('bili-video:hevc-miss');
        } catch {}
      }
      return original.call(this,input,...tail);
    }
    proto.filterManifest=select;
    wrapped.add(proto);
  }
  if (allowed) {
    try {
      if (window.DashPlayer) install(window.DashPlayer);
      else if (!Object.hasOwn(window,'DashPlayer')) {
        Object.defineProperty(window,'DashPlayer',{configurable:true,
          set(value) {
            Object.defineProperty(window,'DashPlayer',{configurable:true,writable:true,enumerable:true,value});
            try { install(value); } catch {}
          }
        });
      }
    } catch {}
  }
  return preferredId;
})();
// Shared by the page scripts and the extension's gesture handler.
(()=>{
 function matches(pathname=location.pathname){
  return /^\/(?:zh-Hans\/|ja\/|en\/)?list\/watchlater\/?$/.test(pathname);
 }
 function videoId(){
  if(!matches())return '';
  const queryId=new URLSearchParams(location.search).get('bvid')||'';
  const titleLink=document.querySelector('.video-info-container h1.video-title a.video-title-href[href]');
  const titleId=titleLink?.pathname.match(/^\/(?:zh-Hans\/|ja\/|en\/)?video\/(BV[A-Za-z0-9]+)(?:\/|$)/)?.[1]||'';
  if(!/^BV[A-Za-z0-9]+$/.test(queryId))return titleId;
  // During a list switch, the address may update before the previous heading is replaced.
  return titleId&&titleId!==queryId?'':queryId;
 }
 globalThis.BiliWatchLaterRoute={matches,videoId};
})();

;
(() => {
  if (window.top !== window || !/\/video\/(?:BV\w+|av\d+)/i.test(location.pathname)) return;

  const mobile = Math.min(screen.width, screen.height) <= 699 &&
    (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
  const direct = mobile && /\/video\/BV[\da-z]+\/?$/i.test(location.pathname) &&
    new URLSearchParams(location.search).get('bili_mobile_player') === 'direct';
  const mediaConnections = new Set();

  if (mobile) {
    if(location.pathname.includes('/video/')){
      function syncEarlyDm(event){
        const host=document.getElementById('bili-mobile-shortcuts');
        if(!host?.hasAttribute('data-pending-inline')||document.hidden)return;
        const button=host.shadowRoot?.querySelector('button.early-dm');
        if(!button)return;
        if(event?.type==='click'&&(!event.isTrusted||!event.composedPath().includes(button)))return;
        try{
          const dm=window.player?.danmaku;
          if(!dm||typeof dm.isOpen!=='function'||!dm.open||!dm.close||dm.isDisabled?.()){button.hidden=true;return}
          if(event?.type==='click'){
            if(dm.isOpen())dm.close();else dm.open();
          }
          button.hidden=false;
          button.setAttribute('aria-pressed',String(dm.isOpen()));
        }catch{button.hidden=true}
      }
      document.addEventListener('bili-early-dm-ready',syncEarlyDm);
      for(const type of ['loadedmetadata','playing'])document.addEventListener(type,syncEarlyDm,true);
      document.addEventListener('click',event=>{if(event.target?.id==='bili-mobile-shortcuts')syncEarlyDm(event)},true);
    }
    // Leave automatic docking disabled. The mobile player has an explicit
    // small-window control and its own paused scroll behavior.
    try {
      if (localStorage.getItem('open_b_miniplayer') !== '2') localStorage.setItem('open_b_miniplayer', '2');
      if (localStorage.getItem('b_miniplayer') !== '0') localStorage.setItem('b_miniplayer', '0');
    } catch {}

    document.addEventListener('bili-mobile-small-window', event => {
      const player = window.player;
      const screen = window.nano?.ScreenKind;
      const current = player?.getManifest?.()?.screenKind;
      if (!screen || typeof player?.requestStatue !== 'function') return;
      if (event.detail === 'close' && current === screen.Mini) {
        player.requestStatue(null);
      } else if (event.detail === 'open' &&
        document.documentElement.hasAttribute('data-bili-allow-small-window') &&
        (current === screen.Normal || current === screen.Wide)) {
        player.requestStatue(screen.Mini);
        event.preventDefault();
      }
    });

    const media = '.player-wrap video';
    const scope = new AbortController();
    const listener = {capture:true, signal:scope.signal};
    let gate;
    let gatePath, gateSearch;

    function clearGate(state) {
      if (!state) return;
      clearTimeout(state.timer);
      for (const [video, frame] of state.frames) video.cancelVideoFrameCallback?.(frame);
      state.frames.clear();
    }

    function release(state) {
      if (state !== gate || !state.pending || state.releasing || scope.signal.aborted) return;
      state.releasing = true;
      clearGate(state);
      const allow = () => {
        if (state !== syncGate() || scope.signal.aborted) return;
        state.pending = false;
        state.resolve();
        document.dispatchEvent(new Event('bili-video-playback-ready'));
      };
      // Let an available frame paint before extras resume.
      if (globalThis.scheduler?.postTask) void scheduler.postTask(allow,{priority:'background'});
      else setTimeout(allow,0);
    }

    // Tap-to-play or unavailable media also needs usable page features.
    // Do not lift the gate merely because a genuinely loading video takes time.
    function checkParkedVideo(state) {
      if (state !== syncGate() || !state.pending || state.releasing || scope.signal.aborted) return;
      const video = document.querySelector(media);
      if (video?.networkState === HTMLMediaElement.NETWORK_LOADING ||
          (video && !video.paused && !video.ended && video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) {
        state.timer = setTimeout(() => checkParkedVideo(state), 1500);
      } else release(state);
    }

    function scheduleParkedCheck(state) {
      if (!state.pending || state.releasing || state.timer !== undefined) return;
      state.timer = setTimeout(() => checkParkedVideo(state), 6500);
    }

    function syncGate() {
      const pathname = location.pathname, search = location.search;
      if (scope.signal.aborted || (pathname === gatePath && search === gateSearch)) return gate;
      gatePath = pathname;
      gateSearch = search;
      const key = /\/video\/(?:BV\w+|av\d+)/i.test(pathname)
        ? pathname + '?p=' + (new URLSearchParams(search).get('p') || '1') : '';
      if (key === gate?.key) return gate;
      clearGate(gate);
      const state = {key, pending:Boolean(key), frames:new Map()};
      state.playbackReady = new Promise(resolve => { state.resolve = resolve; });
      gate = state;
      if (!state.pending) state.resolve();
      else if (document.readyState !== 'loading') scheduleParkedCheck(state);
      return state;
    }

    function trackPlayback(event) {
      const video = event.target;
      if (!video.matches?.(media)) return;
      const state = syncGate();
      if (!state.pending || state.releasing) return;
      if (event.type === 'loadedmetadata' && video.requestVideoFrameCallback) {
        if (!state.frames.has(video)) {
          const frame = video.requestVideoFrameCallback(() => {
            state.frames.delete(video);
            if (state === syncGate()) release(state);
          });
          state.frames.set(video,frame);
        }
      } else if (event.type === 'playing' || (event.type === 'loadeddata' && !state.frames.has(video))) {
        release(state);
      } else if (event.type === 'emptied' && state.frames.has(video)) {
        video.cancelVideoFrameCallback?.(state.frames.get(video));
        state.frames.delete(video);
      }
    }

    syncGate();
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', () => scheduleParkedCheck(syncGate()), {once:true, signal:scope.signal});
    for (const type of ['loadedmetadata','loadeddata','playing','emptied']) document.addEventListener(type,trackPlayback,listener);
    window.navigation?.addEventListener('currententrychange',syncGate,{signal:scope.signal});
    window.addEventListener('popstate',syncGate,{signal:scope.signal});
    window.addEventListener('pagehide', event => {
      if (event.persisted) return;
      scope.abort();
      clearGate(gate);
    }, {signal:scope.signal});
    globalThis.BiliVideoStartup = {
      waiting: () => syncGate().pending,
      get playbackReady() { return syncGate().playbackReady; },
      warmMedia
    };
  }

  function readPage(state) {
    const button = state?.elecFullInfo?.show_info;
    if (button?.icon) button.icon = '';
    if (!mobile) return;
    const entry=state?.videoData;
    if(entry?.bvid&&!document.hidden&&!navigator.connection?.saveData){
      const part=Number(new URLSearchParams(location.search).get('p'))||1;
      const cid=entry.pages?.find(p=>Number(p.page)===part)?.cid||(part===1?entry.cid:null);
      if(cid)document.dispatchEvent(new CustomEvent('bili-seek-seed',{detail:entry.bvid+':'+cid}));
    }
    if (direct) {
      document.dispatchEvent(new Event('bili-video-initial-state'));
      return;
    }

    const avatar = imageURL(state?.upData?.face || state?.videoData?.owner?.face, '@96w_96h_1c_1s_!web-avatar.avif');
    if (avatar) {
      if(!document.hidden&&!navigator.connection?.saveData)appendLink('preload',avatar,'image','low');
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
        if (!document.hidden) appendLink('preload', comments, 'script', 'low');
      }
    }

    if(!document.hidden && !navigator.connection?.saveData) prioritizeFirstCovers(state?.related);
  }

  function prioritizeFirstCovers(related) {
    if (!Array.isArray(related) || !location.pathname.includes('/video/')) return;
    const rules=[];
    for (const item of related.slice(0,2)) {
      const id=item?.bvid;
      if (!/^BV[0-9a-zA-Z]{10}$/.test(id)) continue;
      const src=imageURL(item.pic,'@336w_190h_1c_!web-video-rcmd-cover.avif');
      if (!src) continue;
      appendLink('preload',src,'image','low');
      const link='.rcmd-tab .video-page-card-small a.video-awesome-img[href*="/video/'+id+'"]';
      rules.push(link+':empty,'+link+' .b-img{background:center/cover no-repeat url('+JSON.stringify(src)+')!important}');
    }
    if (!rules.length) return;
    const style=document.createElement('style');
    style.textContent=rules.join('\n');
    (document.head||document.documentElement).append(style);
    setTimeout(()=>style.remove(),12000);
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
    const data = playinfo?.data?.video_info || playinfo?.data;
    const dash = data?.dash;
    const quality = dash?.video?.filter(item => item.id === data.quality) || [];
    const codec = biliStartCodec(dash?.video);
    const video = quality.find(item => item.codecid === codec) || quality[0] || dash?.video?.[0];
    for (const track of [video || data?.durl?.[0], dash?.audio?.[0]]) {
      const raw = track?.baseUrl || track?.base_url || track?.url;
      if (!raw) continue;
      let url;
      try { url = new URL(raw, location.href); } catch { continue; }
      if (url.protocol !== 'https:' || !/(?:\.bilivideo\.(?:com|cn)|\.akamaized\.net)$/.test(url.hostname) ||
          mediaConnections.has(url.origin)) continue;
      mediaConnections.add(url.origin);
      appendLink('preconnect', url.origin);
    }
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
  if (mobile) onInitialValue('__playinfo__', playinfo => {
    warmMedia(playinfo);
    if (direct) document.dispatchEvent(new Event('bili-video-play-info'));
  });
})();

;
(() => {
  'use strict';

  const historySeconds = 22;
  const forwardSeconds = 30;
  const indexLimit = 2 * 1024 * 1024;
  const rangeLimit = 96 * 1024 * 1024;
  const warmLimit = 4 * 1024 * 1024;
  const precision = 0.12;

  function manifestData(value) {
    return value?.data?.video_info || value?.data || value?.video_info || value;
  }

  function encrypted(item) {
    const drm = value => !!value && value !== '0' && value !== 'false';
    return drm(item?.is_drm) || drm(item?.isDrm) || drm(item?.drm) ||
      drm(item?.drm_tech_type) || drm(item?.contentProtection);
  }

  function byteRange(value) {
    const fields = typeof value === 'string' && /^(\d+)-(\d+)$/.exec(value);
    const start = Number(fields?.[1]), end = Number(fields?.[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start)
      throw new Error('Invalid DASH SegmentBase range');
    return {start, end};
  }

  function selectTracks(data, options) {
    const dash = data?.dash;
    if (!dash || encrypted(data) || encrypted(dash) || typeof MediaSource !== 'function')
      throw new Error('Direct media requires unprotected DASH and Media Source Extensions');
    const quality = Number(options.quality ?? data.quality);
    const codec = Number(options.codec ?? 7);
    const video = dash.video?.find(item => Number(item.id) === quality && Number(item.codecid) === codec &&
      /^(?:avc[13]|av01|hev1|hvc1)\.[\w.]+$/i.test(item.codecs || '') && !encrypted(item));
    const audioTracks = dash.audio?.filter(item => /^mp4a\.40\.\d+$/i.test(item.codecs || '') && !encrypted(item));
    const audio = audioTracks?.find(item => Number(item.id) === Number(options.audioId ?? 30280)) ||
      (options.audioId === undefined ? audioTracks?.[0] : undefined);
    if (!video || !audio) throw new Error('The requested AVC and AAC tracks are unavailable');
    return [[video, 'video'], [audio, 'audio']].map(([item, kind]) => {
      const url = new URL(item.baseUrl || item.base_url);
      if (url.protocol !== 'https:' || url.username || url.password ||
          !/\.(?:bilivideo\.(?:com|cn)|akamaized\.net)$/i.test(url.hostname))
        throw new Error('Unrecognized DASH media CDN');
      const info = item.segment_base || item.segmentBase || item.SegmentBase;
      const init = byteRange(info?.initialization || info?.Initialization || info?.initialization_range);
      const index = byteRange(info?.index_range || info?.indexRange || info?.IndexRange);
      if (index.start <= init.end || index.end - init.start >= indexLimit)
        throw new Error('Unexpected DASH initialization and index ranges');
      const mime = kind + '/mp4; codecs="' + item.codecs + '"';
      if (!MediaSource.isTypeSupported(mime)) throw new Error('Unsupported DASH codec ' + mime);
      return {kind, id:item.id, mime, init, index, url:url.href, source:null, segments:null,
        busy:false, prepared:null, startup:null};
    });
  }

  function parseSidx(buffer, absoluteStart) {
    const view = new DataView(buffer);
    const uint64 = offset => {
      const value = Number(view.getBigUint64(offset));
      if (!Number.isSafeInteger(value)) throw new Error('DASH index offset exceeds the safe integer range');
      return value;
    };
    for (let offset = 0; offset + 8 <= view.byteLength;) {
      let size = view.getUint32(offset);
      const type = view.getUint32(offset + 4);
      let header = 8;
      if (size === 1) {
        if (offset + 16 > view.byteLength) break;
        size = uint64(offset + 8);
        header = 16;
      } else if (size === 0) size = view.byteLength - offset;
      const end = offset + size;
      if (size < header || end > view.byteLength) break;
      if (type !== 0x73696478) { offset = end; continue; }

      let cursor = offset + header;
      if (cursor + 12 > end) break;
      const version = view.getUint8(cursor), timescale = view.getUint32(cursor + 8);
      if (!timescale || (version !== 0 && version !== 1)) break;
      cursor += 12;
      const width = version === 1 ? 8 : 4;
      if (cursor + 2 * width + 4 > end) break;
      let time = version === 1 ? uint64(cursor) : view.getUint32(cursor);
      const firstOffset = version === 1 ? uint64(cursor + width) : view.getUint32(cursor + width);
      cursor += 2 * width + 2;
      const count = view.getUint16(cursor);
      cursor += 2;
      if (!count || cursor + count * 12 > end) break;

      let start = absoluteStart + end + firstOffset;
      const segments = [];
      for (let i = 0; i < count; i++, cursor += 12) {
        const sizeAndType = view.getUint32(cursor);
        const duration = view.getUint32(cursor + 4);
        if (sizeAndType >>> 31 || !sizeAndType || !duration)
          throw new Error('Nested or invalid DASH index reference');
        const lastByte = start + sizeAndType - 1;
        if (!Number.isSafeInteger(lastByte) || !Number.isSafeInteger(time + duration))
          throw new Error('DASH segment exceeds the safe integer range');
        segments.push({start, end:lastByte, from:time / timescale, to:(time + duration) / timescale});
        time += duration;
        start = lastByte + 1;
      }
      return segments;
    }
    throw new Error('Missing DASH segment index');
  }

  function segmentAt(segments, seconds) {
    let low = 0, high = segments.length - 1;
    while (low <= high) {
      const middle = (low + high) >>> 1, segment = segments[middle];
      if (seconds < segment.from) high = middle - 1;
      else if (seconds >= segment.to) low = middle + 1;
      else return middle;
    }
    return Math.min(Math.max(0, low), segments.length - 1);
  }

  function hasSegment(source, part) {
    const midpoint = (part.from + part.to) / 2;
    const ranges = source.buffered;
    for (let i = 0; i < ranges.length; i++)
      if (ranges.start(i) <= midpoint && ranges.end(i) > midpoint) return true;
    return false;
  }

  async function fetchRangeRecord(url, {start, end}, signal, priority = 'auto') {
    const length = end - start + 1;
    if (!Number.isSafeInteger(length) || length < 1 || length > rangeLimit)
      throw new Error('DASH media range exceeds buffer limit');
    signal.throwIfAborted();
    const response = await fetch(url, {
      method:'GET', headers:{Range:'bytes=' + start + '-' + end}, mode:'cors',
      credentials:'same-origin', priority, redirect:'error',
      signal:AbortSignal.any([signal, AbortSignal.timeout(20000)])
    });
    const range = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('Content-Range') || '');
    if (response.status !== 206 || !range || Number(range[1]) !== start ||
        Number(range[2]) !== end || !Number.isSafeInteger(Number(range[3])) || Number(range[3]) <= end) {
      if (response.body) void response.body.cancel().catch(() => {});
      throw new Error('DASH range validation failed (HTTP ' + response.status + ')');
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength !== length) throw new Error('Incomplete DASH media range');
    return {url, start, end, total:Number(range[3]), bytes};
  }

  async function fetchRange(url, range, signal, priority) {
    return (await fetchRangeRecord(url, range, signal, priority)).bytes;
  }

  // Plan audio AND video before spending any spare bytes. Native seeks can
  // request the tail of this segment plus a prefix of the next in one Range.
  function expandStartup(plans, time, reserve) {
    for (const plan of plans) {
      const {part,parts,at,track} = plan;
      let start = part.start, end = part.end;
      const left = parts[at-1], right = parts[at+1];
      if (left && time-part.from <= precision && left.end+1 === start && reserve(left))
        start = left.start;
      const allowance = track.kind === 'video' ? 576*1024 : 96*1024;
      if (right && right.start === end+1 && right.end-end <= allowance &&
          (time > 0 || track.kind === 'audio') && reserve(right)) end = right.end;
      plan.range = {start,end};
    }
    for (const plan of plans) {
      const first = plan.parts[0];
      // Close to the end the native history policy can restart at zero.
      if (time > 0 && plan.range.start > first.start &&
          (time < 6 || plan.parts.at(-1).to-time < 6) &&
          first.end-first.start < 576*1024 && reserve(first)) plan.restart = first;
    }
  }


  async function warm(raw, time, options) {
    const signal = options.signal;
    const tracks = selectTracks(manifestData(raw), options);
    let budget = warmLimit;
    function reserve(range) {
      const length = range.end - range.start + 1;
      if (length > budget) return false;
      budget -= length;
      return true;
    }
    function fetchTrack(track, range) {
      return fetchRangeRecord(track.url, range, signal, 'low')
        .then(record => ({...record, mime:track.kind + '/mp4'}));
    }
    const indexes = await Promise.all(tracks.map(track => {
      const range = {start:track.init.start, end:track.index.end};
      if (!reserve(range)) throw new Error('Startup indexes exceed the prefetch budget');
      return fetchTrack(track, range);
    }));
    const plans = tracks.map((track, i) => {
      const {index, init} = track;
      const bytes = indexes[i].bytes.slice(index.start - init.start, index.end - init.start + 1);
      const parts = parseSidx(bytes, index.start);
      const at = segmentAt(parts, time);
      const part = parts[at];
      if (time < part.from - precision || time > part.to + precision || !reserve(part))
        throw new Error('Startup fragment exceeds the prefetch budget or time range');
      const neighbor = time - part.from <= precision ? parts[at - 1] :
        part.to - time <= precision ? parts[at + 1] : undefined;
      return {track, part, neighbor, at, parts};
    });
    if (options.episode) {
      expandStartup(plans,time,reserve);
      const jobs=plans.map(({track,range})=>fetchTrack(track,range));
      for (const {track,restart} of plans) if (restart) jobs.push(fetchTrack(track,restart).catch(()=>null));
      return [...indexes,...(await Promise.all(jobs)).filter(Boolean)];
    }
    const fetches = plans.map(({track, part}) => fetchTrack(track, part));
    for (const {track, neighbor} of plans) {
      if (neighbor && reserve(neighbor)) fetches.push(fetchTrack(track, neighbor).catch(() => null));
    }
    const media = await Promise.all(fetches);
    return [...indexes, ...media.filter(Boolean)];
  }

  function waitFor(target, event, signal, operation) {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const clear = () => {
        target.removeEventListener(event, success);
        target.removeEventListener('error', failure);
        signal.removeEventListener('abort', cancel);
      };
      const success = () => { clear(); resolve(); };
      const failure = () => { clear(); reject(new Error('DASH ' + event + ' failed')); };
      const cancel = () => { clear(); reject(signal.reason); };
      target.addEventListener(event, success, {once:true});
      target.addEventListener('error', failure, {once:true});
      signal.addEventListener('abort', cancel, {once:true});
      try { operation?.(); }
      catch (error) { clear(); reject(error); }
    });
  }

  function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    void promise.catch(() => {});
    return {promise, resolve, reject};
  }

  function start(raw, video, time = 0, options = {}) {
    const controller = new AbortController();
    const signal = options.signal ? AbortSignal.any([controller.signal, options.signal]) : controller.signal;
    const firstFrame = deferred(), readiness = deferred();
    const started = performance.now(), marks = {};
    const mark = label => { marks[label] ??= Math.round(performance.now() - started); };
    const requestedTime = Number(time);
    let mse, tracks, objectUrl, timer, startupTimer, scheduled = 0, frameRequest;
    let generation = new AbortController();
    let position = requestedTime, ready = false, presented = false;

    function dispose() {
      clearInterval(timer);
      clearTimeout(startupTimer);
      clearTimeout(scheduled);
      generation.abort(signal.reason);
      if (frameRequest !== undefined) video.cancelVideoFrameCallback?.(frameRequest);
      if (objectUrl) {
        if (video.src === objectUrl) {
          video.removeAttribute('src');
          video.load();
        }
        URL.revokeObjectURL(objectUrl);
        objectUrl = undefined;
      }
      firstFrame.reject(signal.reason);
      readiness.reject(signal.reason);
    }

    function fail(error) {
      if (signal.aborted) return;
      controller.abort(error);
      if (typeof options.onFatal === 'function') options.onFatal(error);
    }

    function snapshot() {
      return {requestedTime, currentTime:video.currentTime, marks,
        tracks:tracks.map(({kind, id, mime}) => ({kind, id, mime}))};
    }

    function observeFrame() {
      if (typeof video.requestVideoFrameCallback !== 'function') return;
      const receive = (now, metadata) => {
        if (signal.aborted) return;
        mark('firstFrameCallback');
        if (metadata.mediaTime + precision < position && !video.ended) {
          frameRequest = video.requestVideoFrameCallback(receive);
          return;
        }
        presented = true;
        marks.presented = Math.round(metadata.presentationTime - started);
        marks.frameCallback = Math.round(now - started);
        firstFrame.resolve({...snapshot(), mediaTime:metadata.mediaTime, presentedFrames:metadata.presentedFrames});
        schedule();
      };
      frameRequest = video.requestVideoFrameCallback(receive);
    }

    function onSeek() {
      const next = video.currentTime;
      if (Math.abs(next - position) > 0.03) {
        generation.abort();
        generation = new AbortController();
        position = next;
      }
      schedule();
    }

    function checkReady() {
      if (ready || !tracks.every(track => track.prepared === generation)) return;
      ready = true;
      clearTimeout(startupTimer);
      mark('firstMediaReady');
      readiness.resolve(snapshot());
      if (typeof video.requestVideoFrameCallback !== 'function') {
        presented = true;
        firstFrame.resolve(snapshot());
      }
      schedule();
    }

    async function prune(track, target, behind = historySeconds, ahead = forwardSeconds) {
      const {source, segments} = track;
      const ranges = source.buffered;
      if (!ranges.length) return;
      const keepFrom = segments[segmentAt(segments, Math.max(0, target - behind))].from;
      const keepTo = segments[segmentAt(segments, target + ahead)].to;
      if (keepFrom > 0 && ranges.start(0) < keepFrom - precision)
        await waitFor(source,'updateend',signal, () => source.remove(0, keepFrom));
      const retained = source.buffered;
      if (retained.length && retained.end(retained.length - 1) > keepTo + precision)
        await waitFor(source,'updateend',signal, () => source.remove(keepTo, retained.end(retained.length - 1)));
    }

    async function append(track, bytes, target) {
      const {source} = track;
      const write = () => waitFor(source,'updateend',signal, () => source.appendBuffer(bytes));
      try { await write(); }
      catch (error) {
        if (signal.aborted || error.name !== 'QuotaExceededError') throw error;
        await prune(track, target, 0, 0);
        await write();
      }
    }

    async function requestSegment(track, part, requestSignal, priority) {
      mark(track.kind + 'Range0Start');
      const bytes = await fetchRange(track.url, part, requestSignal, priority);
      mark(track.kind + 'Range0Ready');
      return bytes;
    }

    async function fill(track) {
      if (signal.aborted || track.busy || !track.segments) return;
      const epoch = generation;
      const combined = AbortSignal.any([signal, epoch.signal]);
      const {segments, source} = track;
      const target = ready ? video.currentTime : position;
      const first = segmentAt(segments, target);
      const last = presented ? segmentAt(segments, target + forwardSeconds) :
        Math.min(segments.length - 1, ready ? first + 1 : first);
      const startup = track.startup?.epoch === epoch ? track.startup.transfers : null;
      if (!startup) track.startup = null;
      track.busy = true;
      try {
        await prune(track, target);
        for (let i = first; i <= last && !combined.aborted; i++) {
          const part = segments[i];
          const pending = startup?.get(i);
          startup?.delete(i);
          if (!hasSegment(source, part)) {
            const bytes = await (pending ||
              requestSegment(track, part, combined, ready ? 'auto' : 'high'));
            if (combined.aborted) break;
            await append(track, bytes, target);
            mark(track.kind + 'Range0Appended');
          }
          if (i === first && !combined.aborted) {
            track.prepared = epoch;
            checkReady();
          }
        }
      } catch (error) {
        if (!combined.aborted) fail(error);
      } finally {
        track.busy = false;
        if (!signal.aborted && epoch !== generation) schedule();
        maybeEnd();
      }
    }

    function maybeEnd() {
      if (signal.aborted || mse?.readyState !== 'open' || !ready || video.seeking ||
          !tracks.every(track => track.segments && !track.busy && hasSegment(track.source, track.segments.at(-1)))) return;
      try { mse.endOfStream(); }
      catch (error) { fail(error); }
    }

    function schedule() {
      if (signal.aborted || scheduled || !tracks) return;
      scheduled = setTimeout(() => {
        scheduled = 0;
        for (const track of tracks) void fill(track);
      }, 0);
    }

    async function readTrack(track) {
      const {init, index} = track;
      const bytes = await fetchRange(track.url, {start:init.start, end:index.end}, signal, 'high');
      mark(track.kind + 'IndexReady');
      const segments = parseSidx(bytes.slice(index.start - init.start, index.end - init.start + 1), index.start);
      const first = segmentAt(segments,position), part = segments[first];
      if (position + precision >= part.from && position <= part.to + precision) {
        const epoch = generation;
        const startSignal = AbortSignal.any([signal, epoch.signal]);
        const transfers = new Map([[first, requestSegment(track, part, startSignal, 'high')]]);
        // When the requested frame is at the end of a fragment, playback also needs the next one.
        const next = segments[first + 1];
        if (next && part.to - position <= precision) {
          transfers.set(first + 1, fetchRange(track.url, next, startSignal, 'low').catch(error => {
            if (startSignal.aborted) throw error;
            return requestSegment(track, next, startSignal, 'auto');
          }));
        }
        for (const transfer of transfers.values()) void transfer.catch(() => {});
        track.startup = {epoch, transfers};
      }
      return {segments, initialization:bytes.slice(0, init.end - init.start + 1)};
    }

    async function prepareTrack(track, reading) {
      const {segments, initialization} = await reading;
      if (position > segments.at(-1).to + precision || position < segments[0].from - precision)
        throw new Error('DASH track does not cover the starting position');
      await append(track, initialization, position);
      mark(track.kind + 'InitAppended');
      track.segments = segments;
      schedule();
    }

    async function initialize() {
      signal.throwIfAborted();
      if (!(video instanceof HTMLVideoElement) || !video.isConnected) throw new Error('Direct media video is unavailable');
      if (!Number.isFinite(requestedTime) || requestedTime < 0) throw new Error('Invalid direct media position');
      const data = manifestData(raw);
      tracks = selectTracks(data, options);
      const duration = Number(data.timelength) / 1000 || Number(data.dash.duration);
      if (duration > 0 && requestedTime >= duration) throw new Error('The requested position is after the video');
      startupTimer = setTimeout(() => fail(new DOMException('Direct media startup timed out','TimeoutError')),
        Math.max(1000, Number(options.timeoutMs) || 25000));
      mse = new MediaSource();
      const opened = waitFor(mse,'sourceopen',signal, () => {
        video.playsInline = true;
        if (options.muted !== undefined) video.muted = !!options.muted;
        objectUrl = URL.createObjectURL(mse);
        video.src = objectUrl;
        mark('attached');
      });
      const readings = tracks.map(readTrack);
      for (const reading of readings) void reading.catch(() => {});
      await opened;
      mark('sourceOpen');
      for (const track of tracks) track.source = mse.addSourceBuffer(track.mime);
      if (Number.isFinite(duration) && duration > 0) mse.duration = duration;
      for (const name of ['loadedmetadata','loadeddata','seeked','playing'])
        video.addEventListener(name, () => mark(name), {once:true, signal});
      video.addEventListener('seeking', onSeek, {signal});
      for (const name of ['timeupdate','waiting','play']) video.addEventListener(name, schedule, {signal});
      video.addEventListener('error', () => fail(new Error('Direct media decoding failed')), {signal});
      mse.addEventListener('sourceclose', () => fail(new Error('Direct media source closed')), {signal});
      observeFrame();
      video.currentTime = position;
      mark('seekRequested');
      if (options.play !== false) void video.play().catch(error => {
        if (error.name === 'NotAllowedError') mark('autoplayBlocked');
        else if (error.name !== 'AbortError') fail(error);
      });
      await Promise.all(tracks.map((track, index) => prepareTrack(track, readings[index])));
      timer = setInterval(schedule, 550);
    }

    const cancel = reason => controller.abort(reason || new DOMException('Direct media stopped','AbortError'));
    if (signal.aborted) dispose();
    else {
      signal.addEventListener('abort', dispose, {once:true});
      window.addEventListener('pagehide', event => { if (!event.persisted) cancel(); }, {signal});
      void initialize().catch(fail);
    }
    return Object.assign(firstFrame.promise, {cancel, ready:readiness.promise, marks});
  }

  // Read a single clear, independently decodable video fragment. SIDX gives
  // byte ranges, not frame times. A sample's display time includes the CTS
  // offset (B frames); using the decode order or fastSeek loses precision.
  function previewSamples(init, bytes, part, codec) {
    const check = ok => { if (!ok) throw Error('unsupported preview fragment'); };
    function boxes(buf, start=0, end=buf.byteLength) {
      const v = new DataView(buf), out = [];
      for (let p=start; p+8<=end;) {
        const size=v.getUint32(p);
        check(size>=8 && p+size<=end && out.length<128);
        out.push({type:String.fromCharCode(...new Uint8Array(buf,p+4,4)), at:p, p:p+8, end:p+size});
        p+=size;
      }
      return out;
    }
    const child=(buf,box,type,skip=0)=>boxes(buf,box.p+skip,box.end).find(x=>x.type===type);
    const moov=boxes(init).find(x=>x.type==='moov');
    const trak=child(init,moov,'trak'), mdia=child(init,trak,'mdia');
    const mdhd=child(init,mdia,'mdhd'), table=child(init,child(init,mdia,'minf'),'stbl');
    const entry=child(init,child(init,table,'stsd'),codec.slice(0,4),8);
    const config=child(init,entry,/^avc/.test(codec)?'avcC':/^av01/.test(codec)?'av1C':'hvcC',78);
    const trex=child(init,child(init,moov,'mvex'),'trex');
    const hdr=new DataView(init), scale=hdr.getUint32(mdhd.p+(hdr.getUint8(mdhd.p)?20:12));
    check(scale && config && config.end-config.p<=65536);
    const description=init.slice(config.p,config.end);
    const body=new DataView(bytes), samples=[];
    const top=boxes(bytes), moofs=top.filter(b=>b.type==='moof');
    check(moofs.length===1);
    const moof=moofs[0], traf=child(bytes,moof,'traf'), tfhd=child(bytes,traf,'tfhd');
    const tf=body.getUint32(tfhd.p)&0xffffff, data=top.find(b=>b.type==='mdat');
    check(!(tf&1) && data && !child(bytes,traf,'senc') && !child(bytes,traf,'saiz'));
    let p=tfhd.p+8+(tf&2?4:0), dts=0;
    const next=()=>{const n=body.getUint32(p);p+=4;return n};
    const duration=tf&8?next():hdr.getUint32(trex.p+12);
    const size=tf&16?next():hdr.getUint32(trex.p+16);
    const flags=tf&32?next():hdr.getUint32(trex.p+20);
    let at=data.p;
    for(const trun of boxes(bytes,traf.p,traf.end).filter(x=>x.type==='trun')){
      p=trun.p;
      const word=next(), count=next();
      check(count && count+samples.length<=360);
      if(word&1) at=moof.at+(next()|0);
      const first=word&4?next():flags;
      for(let i=0;i<count;i++){
        const dur=word&256?next():duration, n=word&512?next():size;
        const f=word&1024?next():i?flags:first;
        const cto=word&2048?next():0;
        check(p<=trun.end && at>=data.p && n && at+n<=data.end && dur);
        samples.push({pts:dts+(word>>>24?cto|0:cto), type:f&65536?'delta':'key', data:new Uint8Array(bytes,at,n)});
        at+=n; dts+=dur;
      }
    }
    check(samples[0]?.type==='key' && Math.abs(dts/scale-(part.to-part.from))<0.5);
    const start=Math.min(...samples.map(s=>s.pts));
    for(const sample of samples) sample.timestamp=Math.round((part.from+(sample.pts-start)/scale)*1e6);
    const wanted=new Map(), sorted=samples.slice().sort((a,b)=>a.timestamp-b.timestamp);
    let cursor=0;
    for(let slot=Math.ceil(part.from*2);slot/2<part.to;slot++){
      const target=slot*500000;
      while(cursor+1<sorted.length && sorted[cursor+1].timestamp<=target)cursor++;
      const pts=sorted[cursor].timestamp;
      if(target-pts<=250000 && !wanted.has(pts))wanted.set(pts,slot);
    }
    return {description,samples,wanted};
  }

  async function previewDecode(track, bytes, part, signal, save) {
    const {description,samples,wanted}=previewSamples(track.initData,bytes,part,track.codec);
    const config={codec:track.codec,description,hardwareAcceleration:'prefer-software'};
    if(!(await VideoDecoder.isConfigSupported(config)).supported)config.hardwareAcceleration='no-preference';
    signal.throwIfAborted();
    const job=new AbortController(), stop=AbortSignal.any([signal,job.signal]);
    const decoder=new VideoDecoder({
      output(frame){
        try{
          const slot=wanted.get(frame.timestamp);
          if(slot!=null && !stop.aborted)save(slot,frame,frame.timestamp/1e6);
        }catch(e){job.abort(e)}finally{frame.close()}
      },
      error:e=>job.abort(e)
    });
    const close=()=>{if(decoder.state!=='closed')decoder.close()};
    stop.addEventListener('abort',close,{once:true});
    try{
      decoder.configure(config);
      for(const sample of samples){
        stop.throwIfAborted();
        if(decoder.decodeQueueSize>=10) await new Promise((resolve,reject)=>{
          const fail=()=>reject(stop.reason);
          stop.addEventListener('abort',fail,{once:true});
          decoder.ondequeue=()=>{decoder.ondequeue=null;stop.removeEventListener('abort',fail);resolve()};
        });
        stop.throwIfAborted();
        decoder.decode(new EncodedVideoChunk(sample));
      }
      await decoder.flush();
      stop.throwIfAborted();
    }finally{stop.removeEventListener('abort',close);close()}
  }

  // If the platform has no WebCodecs decoder for this stream, let MSE
  // demux the same bounded bytes. Not attached to the page, no play/audio.
  async function previewSingle(track, bytes, part, slot, signal, save){
    signal.throwIfAborted();
    const v=document.createElement('video'), ms=new MediaSource(), url=URL.createObjectURL(ms);
    v.muted=true;v.playsInline=true;v.preload='auto';
    const ready=(o,name)=>new Promise((ok,fail)=>{
      const done=e=>{
        o.removeEventListener(name,done);
        o.removeEventListener('error',done);
        v.removeEventListener('error',done);
        signal.removeEventListener('abort',done);
        if(e.type===name)ok();else fail(Error('preview interrupted'));
      };
      o.addEventListener(name,done);o.addEventListener('error',done);
      v.addEventListener('error',done);signal.addEventListener('abort',done);
    });
    try{
      const opened=ready(ms,'sourceopen');v.src=url;await opened;
      const sb=ms.addSourceBuffer(track.mime);
      sb.timestampOffset=-part.from;
      for(const buf of [track.initData,bytes]){
        signal.throwIfAborted();
        sb.appendBuffer(buf);
        await ready(sb,'updateend');
      }
      ms.endOfStream();
      if(!sb.buffered.length)throw Error('no preview range');
      const start=sb.buffered.start(0), end=sb.buffered.end(0);
      const pos=Math.min(end-0.001,Math.max(start,slot/2-part.from+start));
      if(pos<start||Math.abs(pos-start+part.from-slot/2)>0.25)throw Error('no precise media time');
      v.currentTime=pos;
      await ready(v,'seeked');
      signal.throwIfAborted();
      if(v.readyState<2||Math.abs(v.currentTime-pos)>0.12)throw Error('imprecise seek');
      save(slot,v,null);
    }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
  }

  // Only the current video can supply a track; the gesture never provides URLs.
  // Keep one low-resolution, clear representation, no audio or playurl requests.
  let latestPreview;
  function notePreview(raw) {
    const data=manifestData(raw);
    if(data?.dash?.video?.length && !encrypted(raw) && !encrypted(data) && !encrypted(data.dash) &&
       !raw.is_preview && !data.is_preview)latestPreview=data.dash.video;
  }
  function previewTrack(cid) {
    const rows=[];
    let source;
    try{source=window.player?.__core?.()?.player?.getSource?.()}catch{}
    const initial=manifestData(window.__playinfo__);
    for(const group of [source,initial?.dash,{video:latestPreview}]){
      if(encrypted(group) || group?.is_preview || !Array.isArray(group?.video))continue;
      if(group===initial?.dash && (encrypted(initial)||initial?.is_preview))continue;
      for(const r of group.video){
        try{
          if(!r||encrypted(r)||r.is_preview||!/^(?:avc[13]|hvc1|hev1|av01)\.[\w.]+$/i.test(r.codecs))continue;
          const url=new URL(r.baseUrl||r.base_url);
          if(url.protocol!=='https:'||url.username||url.password||url.port||
             !/\.(?:bilivideo\.(?:com|cn)|akamaized\.net)$/i.test(url.hostname)||
             url.pathname.split('/').pop().match(/^(\d+)(?:_[a-z0-9]+)?-\d+-\d+\.m4s$/i)?.[1]!==cid)continue;
          const info=r.segment_base||r.segmentBase||r.SegmentBase;
          const init=byteRange(info?.initialization||info?.Initialization||info?.initialization_range);
          const index=byteRange(info?.indexRange||info?.index_range||info?.IndexRange);
          const pixels=Number(r.width)*Number(r.height), bw=Number(r.bandwidth)||0;
          if(init.start!==0||index.start<=init.end||index.end>=512*1024||
             !(pixels>0&&pixels<=1280*720)||bw>2200000)continue;
          const mime='video/mp4; codecs="'+r.codecs+'"';
          if(!MediaSource.isTypeSupported(mime))continue;
          rows.push({url:url.href,codec:r.codecs,init,index,mime,pixels,bw,rank:/^avc/i.test(r.codecs)?0:1});
        }catch{}
      }
    }
    return rows.sort((a,b)=>a.pixels-b.pixels||a.rank-b.rank||a.bw-b.bw)[0];
  }

  if(typeof document!=='undefined' && typeof location!=='undefined' &&
     location.hostname==='www.bilibili.com' && window===window.top){
    let job,cache,priming;
    function stopPreview(clear=false){
      if(job){
        clearTimeout(job.timer);
        job.scope.abort();
        job=null;
      }
      if(clear||cache?.spare?.gesture)discardSpare();
      if(clear){priming?.abort();cache=null;}
    }
    function valid(j){
      return j===job&&!j.scope.signal.aborted&&!document.hidden&&(j.canvas?j.canvas.isConnected:j.video.paused)&&j.video.isConnected&&
        j.video.currentSrc===j.src&&j.route===location.pathname+location.search&&!j.video.mediaKeys;
    }
    function show(j){
      const item=cache?.images.get(j.slot);
      if(!item||!valid(j))return false;
      if(!j.canvas)return true;
      const c=j.canvas;
      c.getContext('2d',{alpha:false}).drawImage(item.img,0,0,c.width,c.height);
      c.dataset.sample=item.pts==null?'seek':String(item.pts);
      c.dataset.slot=String(j.slot);c.hidden=false;c.parentElement.hidden=false;
      return true;
    }
    function save(j,slot,frame,pts){
      if(!valid(j))return;
      const img=document.createElement('canvas');
      img.width=192;img.height=108;
      const w=frame.displayWidth||frame.videoWidth,h=frame.displayHeight||frame.videoHeight;
      if(!(w>0&&h>0))return;
      const k=Math.min(img.width/w,img.height/h);
      const ctx=img.getContext('2d',{alpha:false});
      ctx.drawImage(frame,(img.width-w*k)/2,(img.height-h*k)/2,w*k,h*k);
      cache.images.set(slot,{img,pts});
      if(cache.images.size>48)cache.images.delete(cache.images.keys().next().value);
      if(j.slot===slot)show(j);
    }
    function makeJob(video,key,canvas,slot){
      const src=video.currentSrc;
      if(cache?.key!==key||cache.src!==src||cache.video!==video||(!cache.track.parts&&!cache.track.pending)){
        const track=previewTrack(key.split(':')[1]);
        if(!track)return;
        priming?.abort();
        discardSpare();
        cache={key,src,track,video,images:new Map()};
      }
      return {key,src,track:cache.track,video,route:location.pathname+location.search,
        canvas,slot,scope:new AbortController(),next:0,failed:new Set(),extra:0};
    }
    async function readPreviewIndex(t){
      if(t.parts)return;
      if(!t.pending){
        priming=new AbortController();
        const signal=AbortSignal.any([priming.signal,AbortSignal.timeout(3500)]);
        t.pending=fetchRange(t.url,{start:0,end:t.index.end},signal,'low').then(bytes=>{
          t.initData=bytes.slice(0,t.init.end+1);
          const parts=parseSidx(bytes.slice(t.index.start),t.index.start);
          // A short presentation lead (typical for B frames) is not a missing
          // first tile. Use stream-relative positions for the half-second grid.
          const lead=parts[0].from;
          if(lead>0&&lead<=.25)for(const part of parts){part.from-=lead;part.to-=lead}
          t.parts=parts;
        }).finally(()=>{t.pending=null});
      }
      await t.pending;
    }
    // Borrow bandwidth only with a healthy primary buffer. There is one
    // directional transfer, and the visible slot can take it over in flight.
    const spareOK=v=>{
      if(document.hidden||v.mediaKeys||v.seeking||v.ended||v.error||v.readyState<3||
         navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType))return false;
      if(v.paused)return true;
      for(let i=0;i<v.buffered.length;i++){
        if(v.buffered.start(i)<=v.currentTime&&v.buffered.end(i)-v.currentTime>6)return true;
      }
      return false;
    };
    function discardSpare(){
      const spare=cache?.spare;
      if(spare){cache.spare=null;spare.abort.abort()}
    }
    function fillSpare(j,part,gesture){
      if(!part||!cache||cache.track!==j.track||!spareOK(j.video)||!j.video.isConnected||
         j.video.currentSrc!==j.src||j.route!==location.pathname+location.search||
         part.end-part.start>=640*1024||part.to-part.from>12||
         cache.images.has(Math.ceil(part.from*2))||cache.spare?.part===part)return;
      if(gesture&&(j.extra>=2||j.failed.has(part)))return;
      discardSpare();
      if(gesture)j.extra++;
      const abort=new AbortController(),signal=AbortSignal.any([abort.signal,AbortSignal.timeout(3200)]);
      const spare=cache.spare={part,abort,gesture};
      spare.bytes=fetchRange(j.track.url,part,signal,'low').catch(()=>{
        if(cache?.spare===spare)cache.spare=null;
        return null;
      });
    }
    function prediction(j){
      const parts=j.track.parts;
      if(!parts||!j.canvas||!j.dir||j.single||!spareOK(j.video))return;
      const i=segmentAt(parts,j.slot/2),next=parts[i+j.dir];
      if(!next||cache.images.has(Math.ceil(next.from*2))||j.failed.has(next))return;
      return next;
    }
    function anticipate(j){
      const next=prediction(j);
      if(!next||j.part===next||j.bytesFor===next)return;
      if(cache.spare?.part===j.track.parts[segmentAt(j.track.parts,j.slot/2)])return;
      fillSpare(j,next,true);
    }
    async function takePart(j,part,signal){
      const spare=cache?.spare;
      let bytes;
      if(spare?.part===part){
        cache.spare=null;
        const cancel=()=>spare.abort.abort();
        signal.addEventListener('abort',cancel,{once:true});
        try{bytes=await spare.bytes}finally{signal.removeEventListener('abort',cancel)}
      }
      signal.throwIfAborted();
      return bytes||fetchRange(j.track.url,part,signal,'low');
    }
    // Once the first frame is playable, prepare one small video-only range.
    // No background decoder while the main stream is playing.
    document.addEventListener('bili-seek-prime',e=>{
      const v=e.target, key=String(e.detail);
      if(job||!v?.matches?.('.player-wrap .bpx-player-container video')||!v.currentSrc||!spareOK(v)||
         !Number.isFinite(v.duration)||!/^BV[0-9A-Za-z]+:\d+$/.test(key)||
         location.pathname.match(/\/video\/(BV[0-9A-Za-z]+)(?:\/|$)/)?.[1]!==key.split(':')[0])return;
      const j=makeJob(v,key,null,Math.floor(v.currentTime*2));
      if(!j)return;
      if(!v.paused){
        if(j.track.warmed)return;
        j.track.warmed=true;
        void readPreviewIndex(j.track).then(()=>{
          if(job||j.track!==cache?.track||!spareOK(v)||v.paused)return;
          const list=j.track.parts;
          fillSpare(j,list[segmentAt(list,v.currentTime)],false);
        }).catch(()=>{j.track.warmed=false});
        return;
      }
      if(cache.images.has(j.slot))return;
      job=j;plan(j);
    });
    for(const name of ['waiting','stalled','seeking'])document.addEventListener(name,e=>{
      if(e.target!==cache?.video)return;
      discardSpare();
      if(job&&!job.canvas)stopPreview();
    },true);
    document.addEventListener('play',e=>{if(job&&!job.canvas&&e.target===job.video)stopPreview()},true);
    function wantedPart(j){
      const list=j.track.parts;
      if(!list)return;
      const i=segmentAt(list,j.slot/2), current=list[i];
      if(!cache.images.has(j.slot))return current;
      const next=prediction(j);
      if(next&&(cache.spare?.part===next||j.part===next)&&j.bytesFor!==next)return next;
      return current;
    }
    const ahead=j=>j.track.parts&&wantedPart(j)!==j.track.parts[segmentAt(j.track.parts,j.slot/2)];
    function plan(j){
      if(!valid(j)||j.disabled)return;
      const hit=show(j);
      if(hit)anticipate(j);
      if(j.running){
        if(!hit&&j.part&&j.part!==wantedPart(j))j.segment?.abort();
        return;
      }
      if(j.timer||hit&&!ahead(j))return;
      j.timer=setTimeout(()=>{j.timer=0;void work(j)},Math.max(0,j.next-performance.now()));
    }
    async function work(j){
      if(!valid(j)){if(job===j)stopPreview();return}
      if(show(j)&&!ahead(j))return;
      j.running=true;
      // The previous request may have been aborted during a direction
      // change. A skipped oversized range must not requeue that abort.
      j.segment=null;
      const t=j.track;
      let slot=j.slot;
      try{
        await readPreviewIndex(t);
        if(!valid(j))return;
        slot=j.slot;
        const part=j.part=wantedPart(j);
        const neighbor=ahead(j);
        if(!part||(!j.canvas&&part.end-part.start>=640*1024)||(!neighbor&&(part.from>slot/2||part.to<=slot/2))||part.to-part.from>12||
           part.end-part.start>=1536*1024||j.failed.has(part))return;
        j.segment=new AbortController();
        const signal=AbortSignal.any([j.scope.signal,j.segment.signal,AbortSignal.timeout(4000)]);
        const put=(...args)=>{if(!signal.aborted)save(j,...args)};
        if(j.bytesFor!==part){
          j.next=performance.now()+110;
          const request=takePart(j,part,signal);
          if(!neighbor&&j.canvas)anticipate(j);
          const bytes=await request;
          signal.throwIfAborted();
          if(!valid(j)||wantedPart(j)!==part)return;
          j.bytesFor=part;j.bytes=bytes;
        }
        if(typeof VideoDecoder==='function'&&!j.single){
          try{await previewDecode(t,j.bytes,part,signal,put)}
          catch(e){signal.throwIfAborted();j.single=true}
        }
        signal.throwIfAborted();
        if(valid(j)&&wantedPart(j)===part&&!cache.images.has(j.slot)){
          slot=j.slot;
          await previewSingle(t,j.bytes,part,slot,signal,put);
        }
      }catch{
        if(!j.part)j.disabled=true;
        else if(!j.segment?.signal.aborted)j.failed.add(j.part);
      }finally{
        const last=j.part,interrupted=j.segment?.signal.aborted;
        j.running=false;j.part=null;j.segment=null;
        if(job===j&&!j.canvas)stopPreview();
        else if(valid(j)){
          if(cache.images.has(j.slot))anticipate(j);
          if(((slot!==j.slot||interrupted)&&!cache.images.has(j.slot))||
            (last&&ahead(j)&&wantedPart(j)!==last))plan(j);
        }
      }
    }
    // SPA autoplay leaves __INITIAL_STATE__ on the previous BV. Only use
    // the live player, and only if every video representation agrees.
    document.addEventListener('bili-seek-identify',e=>{
      try{
        const bv=location.pathname.match(/\/video\/(BV[0-9A-Za-z]+)(?:\/|$)/)?.[1];
        const core=window.player?.__core?.(), v=core?.video;
        if(!bv||bv!==e.detail||!v?.isConnected||v.mediaKeys||v.readyState<2||
           v!==document.querySelector('.player-wrap .bpx-player-container video'))return;
        const src=core.player?.getSource?.();
        if(!src?.video?.length||encrypted(src)||src.is_preview)return;
        const ids=src.video.map(r=>{
          if(encrypted(r))return;
          const url=new URL(r.baseUrl||r.base_url);
          if(url.protocol==='https:'&&/\.(?:bilivideo\.(?:com|cn)|akamaized\.net)$/.test(url.hostname))
            return url.pathname.split('/').pop().match(/^(\d+)(?:_[a-z0-9]+)?-\d+-\d+\.m4s$/i)?.[1];
        });
        if(ids[0]&&ids.every(id=>id===ids[0]))
          document.dispatchEvent(new CustomEvent('bili-seek-identity',{detail:ids[0]}));
      }catch{}
    });
    document.addEventListener('bili-seek-fine',e=>{
      const c=e.target;
      if(!c?.matches?.('canvas.bili-seek-precise'))return;
      if(!e.detail){if(job?.canvas===c)stopPreview();return}
      const [bv,cid,number]=String(e.detail).split(':');
      const slot=Number(number);
      if(!/^BV[0-9A-Za-z]+$/.test(bv)||!/^\d+$/.test(cid)||!Number.isSafeInteger(slot)||slot<0||
         location.pathname.match(/\/video\/(BV[0-9A-Za-z]+)(?:\/|$)/)?.[1]!==bv||document.hidden||navigator.connection?.saveData)return;
      if(job&&!job.canvas&&job.key===bv+':'+cid&&valid(job)&&c.closest('.bpx-player-container')?.contains(job.video))
        job.canvas=c;
      if(job?.canvas!==c||job.key!==bv+':'+cid||!valid(job)){
        stopPreview();
        const video=c.closest('.bpx-player-container[data-mobile-scrubbing]')?.querySelector('video');
        if(!video?.currentSrc||video.mediaKeys||video.readyState<2||slot/2>=video.duration)return;
        job=makeJob(video,bv+':'+cid,c,slot);
      }
      if(!job||!Number.isFinite(job.video.duration)||slot/2>=job.video.duration)return;
      const dir=Math.sign(slot-job.slot)||Math.sign(slot-Math.floor(job.video.currentTime*2));
      if(dir&&job.dir&&dir!==job.dir&&cache.spare?.part!==job.track.parts?.[segmentAt(job.track.parts,slot/2)])discardSpare();
      job.dir=dir;
      c.dataset.accepted=String(slot);
      job.slot=slot;
      plan(job);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview(true)});
    window.addEventListener('pagehide',()=>stopPreview(true));
    document.addEventListener('emptied',e=>{if(e.target===job?.video)stopPreview(true)},true);
  }

  window.BiliDirectMedia = Object.freeze({
    notePreview,
    start,
    warm,
    supports(raw, options = {}) {
      try { selectTracks(manifestData(raw), options); return true; }
      catch { return false; }
    }
  });
})();

;
(() => {
  'use strict';

  if (window.top !== window || location.origin !== 'https://www.bilibili.com' ||
      Math.min(screen.width, screen.height) > 699 ||
      (!matchMedia('(any-pointer: coarse)').matches && !navigator.maxTouchPoints) ||
      !window.caches || window.BiliNativeWarmCache) return;

  const nativeFetch = window.fetch;
  const cacheName = 'bili-language-native-media-warm-v1';
  const cacheKey = location.origin + '/.bili-language-cache/native-media-warm-v1';
  const metadataHeader = 'X-Bili-Language-Warm-Metadata';
  const handoff = 'bili-language-native-media-warm-v1';
  const ttl = 50000;
  const byteLimit = 4 * 1024 * 1024;
  const pathLimit = 1024;
  const bvPattern = /^BV[A-Za-z0-9]+$/;
  const videoPath = /^\/(?:[a-z]{2,3}(?:-[a-z]{4})?\/)?video\/(BV[A-Za-z0-9]+)\/?$/i;
  let pendingWrite = Promise.resolve();
  let cached;
  let hint;
  let authorized;

  function mediaURL(input) {
    try {
      const url = new URL(input);
      if (url.protocol === 'https:' && !url.username && !url.password &&
          /\.(?:bilivideo\.(?:com|cn)|akamaized\.net)$/i.test(url.hostname) &&
          /\.(?:m4s|mp4)$/i.test(url.pathname) && url.pathname.length <= pathLimit) {
        url.hash = '';
        return url;
      }
    } catch {}
    return null;
  }

  function positiveID(value) {
    if (typeof value === 'number' && !Number.isSafeInteger(value)) return '';
    const text = String(value ?? '');
    return /^[1-9]\d{0,19}$/.test(text) ? text : '';
  }

  function protectedContent(value) {
    if (!value) return false;
    return ['is_preview','is_drm','isDrm','drm','drm_tech_type','contentProtection',
      'is_upower_exclusive','is_upower_play','is_upower_preview'].some(key => {
      const setting = value[key];
      return !!setting && setting !== '0' && setting !== 'false';
    });
  }

  function currentRoute() {
    const route = new URL(location.href);
    const bvid = videoPath.exec(route.pathname)?.[1];
    const part = Number(route.searchParams.get('p') || 1);
    if (!bvid || !bvPattern.test(bvid) || !Number.isSafeInteger(part) || part < 1 ||
        route.searchParams.get('bili_mobile_player') === 'direct') return null;
    return {bvid,part};
  }

  // RAM only, inside this tab. Never put a signed media URL or resume data
  // into storage. The old persistent cache is still used for full navigations.
  const hotEpisodes = new Map();
  function storeEpisode(bvid,part,ranges,signal,videoCid,time) {
    if (signal.aborted || part !== 1) return false;
    const cid=positiveID(videoCid), packet=encode(bvid,part,ranges,cid,true);
    if (!packet) return false;
    const record={...JSON.parse(packet.info),body:packet.body};
    hotEpisodes.delete(bvid);
    for (const [key,entry] of hotEpisodes) {
      if (record.created-entry.created >= ttl || entry.length+record.length > byteLimit ||
          hotEpisodes.size >= 2) hotEpisodes.delete(key);
    }
    hotEpisodes.set(bvid,record);
    const created=record.created;
    setTimeout(()=>{
      if (hotEpisodes.get(bvid)?.created === created) hotEpisodes.delete(bvid);
      if (cached?.until === created+ttl && cached.key === bvid+':1') cached=undefined;
    },ttl);
    performance.mark('bili-video-warm:prepared',{detail:{bvid,ms:Math.round(time*1000),
      bytes:record.length,paths:new Set(record.entries.map(e=>e.path)).size}});
    return true;
  }
  function adoptEpisode(bvid) {
    const entry=hotEpisodes.get(bvid);
    if (!entry || Date.now()<entry.created || Date.now()-entry.created>=ttl) return;
    const {cid,part,created}=entry;
    hint={bvid,cid,part,created};
    cached={key:bvid+':'+part,until:created+ttl,promise:Promise.resolve(entry)};
    performance.mark('bili-video-warm:adopted',{detail:bvid});
  }
  window.addEventListener('pagehide',()=>{hotEpisodes.clear();cached=undefined;});

  saveWarmEpisode=storeEpisode;
  // One short-lived hint for going back to the just-watched collection item.
  // This only plans a Range. It never seeks the player or supplies the new
  // player's manifest: Bilibili still decides the real position and source.
  function rememberExit(from) {
    previousEpisode=undefined;
    try {
      if (navigator.connection?.saveData || localStorage.getItem('bili-video-warm-disabled')==='1') return;
      const source=currentVideo(), video=document.querySelector('.bpx-player-container video,.player-wrap video');
      if (source?.bvid!==from.bvid || source.part!==1 || !video || !video.currentSrc?.startsWith('blob:') || video.seeking || video.readyState<2 ||
          !Number.isFinite(video.duration) || video.duration<=0) return;
      const player=window.player, quality=player?.getQuality?.()?.realQ;
      const live=player?.__core?.()?.player?.getSource?.()?.video?.find(v=>v.id===quality);
      const url=mediaURL(live?.baseUrl || live?.base_url);
      if (!url || !matchesManifest(url,source) || protectedContent(source.dash)) return;
      const time=video.ended ? 0 : Math.floor(video.currentTime);
      const created=performance.now();
      previousEpisode={created,bvid:from.bvid,cid:source.cid,time,codec:live.codecid,
        data:{quality,dash:source.dash}};
      setTimeout(()=>{if(previousEpisode?.created===created)previousEpisode=undefined;},30000);
    } catch {}
  }


  // Originating card and native row must each name the same collection target.
  // Let the site's handler own history, player, recommendations and comments.
  let transition;
  function switchEpisode(event) {
    if (!event.isTrusted || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.altKey || document.hidden || document.fullscreenElement ||
        document.documentElement.hasAttribute('data-bili-folder-playback')) return;
    const link = event.target.closest?.('.bili-episode-rail a.bili-episode-card[href]');
    if (!link || link.hasAttribute('aria-current') || link.target || link.hasAttribute('download')) return;
    const url = new URL(link.href), to = videoPath.exec(url.pathname)?.[1], from = currentRoute();
    if (url.origin !== location.origin || url.search || url.hash || !to || !from ||
        from.part !== 1 || from.bvid === to || new URLSearchParams(location.search).has('bili_folder_play')) return;
    const container = link.closest('.video-container-v1');
    const pod = container?.querySelector('.video-pod');
    if (!pod || !pod.querySelector('.video-pod__item[data-key="'+from.bvid+'"] .simple-base-item.active')) return;
    const item = pod.querySelector('.video-pod__item[data-key="'+to+'"]');
    const row = item?.querySelector('.single-p .simple-base-item:not(.active)');
    if (!row || row.closest('a') || typeof item.__vue__?.handleClick !== 'function' ||
        typeof item.__vue__?.$listeners?.click !== 'function') return;
    if (transition?.from === from.bvid && performance.now() < transition.until) {
      if (transition.to === to) event.preventDefault();
      return;
    }
    // Only predict a return after a real A -> B -> A, never on ordinary sequential play.
    const bounce = transition?.from===to && transition.to===from.bvid &&
      performance.now() < transition.until+27500;
    rememberExit(from);
    preferReturn = bounce ? {bvid:from.bvid,to,until:performance.now()+15000} : undefined;
    disarmResume?.();
    const current=document.querySelector('.bpx-player-container video,.player-wrap video');
    transition = {from:from.bvid,to,until:performance.now()+2500,running:!!current && !current.paused && !current.ended};
    authorized = undefined;
    adoptEpisode(to);
    transition.warm = hint?.bvid===to && hotEpisodes.get(to)?.created===hint.created;
    if (hint?.bvid === to && hint.part === 1 && Date.now() - hint.created < ttl) void cacheRecord(hint);
    try {
      row.click();
    } catch {
      transition = preferReturn = undefined;
      return;
    }
    event.preventDefault();
    performance.mark('bili-video:episode-native');
  }
  document.addEventListener('click',switchEpisode,true);
  for (const name of ['popstate','pagehide']) window.addEventListener(name,()=>{transition=undefined;previousEpisode=undefined;preferReturn=undefined;});

  function currentVideo() {
    const route = currentRoute();
    if (!route) return null;
    const {bvid,part} = route;
    // During a native handoff, media requests precede the pathname change.
    // Only a fresh, validated playurl for this exact click can use the warm slot.
    if (transition?.from === bvid && part === 1 && performance.now() < transition.until &&
        authorized?.bvid === transition.to && authorized.part === 1 && authorized.cid === hint?.cid)
      return authorized;
    if (authorized?.bvid === bvid && authorized.part === part && authorized.cid === hint?.cid)
      return authorized;
    // A prior document payload is not authorization for a later native return.
    if (transition?.to === bvid && hint?.bvid === bvid) return null;
    const video = window.__INITIAL_STATE__?.videoData;
    const raw = window.__playinfo__?.data;
    const playback = raw?.video_info || raw;
    const rights = video?.rights;
    if (video?.bvid !== bvid || !rights || !playback?.dash || protectedContent(video) ||
        protectedContent(raw) || protectedContent(playback) || protectedContent(playback.dash) ||
        ['arc_pay','ugc_pay','ugc_pay_preview','is_stein_gate'].some(key => rights[key] && rights[key] !== '0')) return null;
    const page = Array.isArray(video.pages) ? video.pages.find(item => Number(item.page) === part) : null;
    const cid = positiveID(page?.cid ?? (part === 1 ? video.cid : undefined));
    const playCid = positiveID(playback.cid ?? raw?.cid);
    if (!cid || (playCid && playCid !== cid) || (playback.bvid && playback.bvid !== bvid)) return null;
    return {bvid,part,cid,dash:playback.dash};
  }

  // Seed only the native first range planner. No video.currentTime assignment,
  // decoder, autoplay, stream URL, or persisted setting is changed here.
  let disarmResume;
  function armResume(playerSource, response) {
    const tx=transition, proto=window.DashPlayer?.prototype;
    if (!tx || tx.to!==playerSource.bvid || performance.now()>=tx.until ||
        !tx.running || !tx.warm || document.hidden || !proto || typeof proto.startPlayer!=='function' ||
        positiveID(response.last_play_cid)!==playerSource.cid ||
        (response.bvid && response.bvid!==tx.to) ||
        (response.cid && positiveID(response.cid)!==playerSource.cid)) return;
    const query=new URLSearchParams(location.search);
    if (['t','start_progress','bili_folder_play','bili_mobile_player'].some(k=>query.has(k))) return;
    const at=Number(response.last_play_time)/1000, duration=Number(response.timelength)/1000;
    if (!(Number.isFinite(duration) && duration>30 && at>=5 && at<duration-5)) return;
    disarmResume?.();
    const start=proto.startPlayer;
    function clear(){
      clearTimeout(timer);
      if (proto.startPlayer===before) proto.startPlayer=start;
      if (disarmResume===clear) disarmResume=undefined;
    }
    function before(...args) {
      clear();
      try {
        const state=this.state, v=this.video;
        if (tx===transition && performance.now()<tx.until && authorized===playerSource &&
            !document.hidden && !document.fullscreenElement && v?.isConnected &&
            v.matches('.bpx-player-container video,.player-wrap video') &&
            state?.playAt==null && !state?.preloadData && !state?.audioOnlyStartup &&
            typeof this.player?.setPlayAt==='function' && !this.externalMediaLoader &&
            !protectedContent(state.mpd) && state.mpd?.video?.length && state.mpd.video.every(track=>{
              const url=mediaURL(track.baseUrl||track.base_url);
              return url && Number(track.codecid)===12 && matchesManifest(url,playerSource);
            })) {
          state.playAt=at;
          performance.mark('bili-video:resume-plan',{detail:Math.round(at*1000)});
        }
      } catch {}
      return start.apply(this,args);
    }
    const timer=setTimeout(clear,Math.max(1,tx.until-performance.now()));
    proto.startPlayer=before;
    disarmResume=clear;
  }

  let observePrefixManifest;
  function authorize(url, json) {
    try{observePrefixManifest?.(url,json)}catch{}
    if (!hint || json?.code !== 0 || Date.now() - hint.created >= ttl) return;
    const playback = json.data?.video_info || json.data;
    if (!playback?.dash || protectedContent(json.data) || protectedContent(playback) ||
        protectedContent(playback.dash) || url.origin !== 'https://api.bilibili.com' ||
        !/^\/x\/player\/(?:wbi\/)?playurl$/.test(url.pathname) ||
        url.searchParams.get('bvid') !== hint.bvid || url.searchParams.get('cid') !== hint.cid ||
        url.searchParams.has('cur_language') || url.searchParams.has('cur_production_type')) return;
    authorized = {bvid:hint.bvid,part:hint.part,cid:hint.cid,dash:playback.dash};
    try { armResume(authorized,playback); } catch {}
  }

  function matchesManifest(url, video) {
    if (!url.pathname.split('/').includes(video.cid)) return false;
    const dash = video.dash;
    return [dash.video,dash.audio].some(tracks => Array.isArray(tracks) && tracks.some(track => {
      if (!track || protectedContent(track)) return false;
      const backup = track.backupUrl || track.backup_url;
      const candidates = [track.baseUrl, track.base_url, ...(Array.isArray(backup) ? backup : [])];
      return candidates.some(candidate => candidate && mediaURL(candidate)?.href === url.href);
    }));
  }

  function validRange({start,end,total}) {
    return Number.isSafeInteger(start) && Number.isSafeInteger(end) && Number.isSafeInteger(total) &&
      start >= 0 && end >= start && total > end && end - start + 1 <= byteLimit;
  }

  function validMime(value) {
    return /^(?:video\/mp4|audio\/mp4|application\/octet-stream)$/i.test(value);
  }

  function encode(bvid, part, ranges, cid, memory = false) {
    if (!bvPattern.test(bvid) || !Number.isSafeInteger(part) || part < 1 || !cid ||
        !Array.isArray(ranges) || !ranges.length || ranges.length > 8) return null;
    const chunks = [], entries = [];
    let offset = 0;
    for (const range of ranges) {
      if (!range || !validRange(range) || !validMime(range.mime) || !(range.bytes instanceof ArrayBuffer))
        return null;
      const {start,end,total,bytes,mime} = range, url = mediaURL(range.url);
      if (!url || !url.pathname.split('/').includes(cid) ||
          bytes.byteLength !== end - start + 1 || offset + bytes.byteLength > byteLimit) return null;
      if (entries.some(entry => entry.path === url.pathname && entry.total !== total)) return null;
      entries.push({path:url.pathname,start,end,total,mime,offset});
      chunks.push(bytes);
      offset += bytes.byteLength;
    }
    const created = Date.now();
    const info = JSON.stringify({bvid,part,cid,created,length:offset,entries});
    return {info,created,body:memory ? chunks : new Blob(chunks,{type:'application/octet-stream'})};
  }

  async function deleteMatching(cache, info) {
    const entry = await cache.match(cacheKey);
    if (entry?.headers.get(metadataHeader) === info) await cache.delete(cacheKey);
  }

  function put(bvid, part, ranges, signal, videoCid) {
    if (signal?.aborted) return Promise.resolve(false);
    const cid = positiveID(videoCid);
    const packet = encode(bvid,part,ranges,cid);
    if (!packet) return Promise.resolve(false);
    const job = pendingWrite.then(async () => {
      if (signal?.aborted) return false;
      const cache = await caches.open(cacheName);
      if (signal?.aborted) return false;
      await cache.put(cacheKey,new Response(packet.body,{headers:{[metadataHeader]:packet.info}}));
      if (signal?.aborted) {
        await deleteMatching(cache,packet.info);
        return false;
      }
      cached = undefined;
      hint = {bvid,part,cid,created:packet.created};
      try { sessionStorage.setItem(handoff, JSON.stringify(hint)); }
      catch { return false; }
      setTimeout(() => { void deleteMatching(cache,packet.info).catch(() => {}); }, ttl);
      return true;
    }).catch(() => false);
    pendingWrite = job;
    return job;
  }

  async function read() {
    const response = await caches.match(cacheKey,{cacheName});
    const info = response?.headers.get(metadataHeader);
    if (!info) return null;
    const record = JSON.parse(info);
    if (!Number.isFinite(record.created) || Date.now() < record.created || Date.now() - record.created >= ttl) {
      const cache = await caches.open(cacheName);
      await deleteMatching(cache,info);
      return null;
    }
    if (!bvPattern.test(record.bvid) || !Number.isSafeInteger(record.part) || record.part < 1 ||
        !positiveID(record.cid) ||
        !Number.isSafeInteger(record.length) || record.length < 1 || record.length > byteLimit ||
        !Array.isArray(record.entries) || !record.entries.length || record.entries.length > 8) return null;
    let size = 0;
    for (const range of record.entries) {
      if (!range || !validRange(range) || !validMime(range.mime) || range.offset !== size ||
          typeof range.path !== 'string' || !range.path.startsWith('/') || range.path.length > pathLimit) return null;
      size += range.end - range.start + 1;
    }
    if (size !== record.length) return null;
    const body = await response.blob();
    return body.size === record.length ? {...record,body} : null;
  }

  function cacheRecord(video) {
    const key = video.bvid + ':' + video.part;
    if (cached?.key !== key || Date.now() >= cached.until)
      cached = {key,until:Date.now() + ttl,promise:read().catch(() => null)};
    return cached.promise;
  }

  function identify(response, url) {
    const clone = response.clone.bind(response);
    Object.defineProperties(response,{
      url:{value:url},
      clone:{value:() => identify(clone(),url)}
    });
    return response;
  }

  function sliceRange(record, path, start, end) {
    let position = start;
    let resource;
    const chunks = [];
    while (position <= end) {
      const range = record.entries.find(item => item.path === path &&
        item.start <= position && item.end >= position);
      if (!range || (resource && (range.total !== resource.total || range.mime !== resource.mime)))
        return null;
      resource = range;
      const offset = range.offset + position - range.start;
      const length = Math.min(end, range.end) - position + 1;
      // RAM entries keep only validated binary chunks, not URLs. Give the
      // player its own copy: MSE can detach buffers passed to appendBuffer.
      if (Array.isArray(record.body)) {
        const data = record.body[record.entries.indexOf(range)], begin=position-range.start;
        if (!data || data.byteLength < begin+length) return null;
        chunks.push(data.slice(begin,begin+length));
      } else chunks.push(record.body.slice(offset, offset + length));
      position += length;
    }
    return {resource, body:chunks.length === 1 ? chunks[0] : new Blob(chunks)};
  }

  const warmXHR = new WeakMap();
  async function fromCache(request, url, video, start, end, forXHR) {
    if (request.signal.aborted) return null;
    let expiry;
    const wait = new Promise(resolve => { expiry = setTimeout(resolve,160,null); });
    try {
      const record = await Promise.race([cacheRecord(video),wait]);
      if (!record || request.signal.aborted || Date.now() - record.created >= ttl ||
          record.bvid !== video.bvid || record.part !== video.part || record.cid !== video.cid) return null;
      const now = currentVideo();
      if (now?.bvid !== video.bvid || now?.part !== video.part || now?.cid !== video.cid ||
          !matchesManifest(url,now)) return null;
      const saved = sliceRange(record, url.pathname, start, end);
      if (!saved) return null;
      const {body, resource} = saved;
      const direct = forXHR && body instanceof ArrayBuffer;
      const length = body.byteLength ?? body.size;
      if (length !== end-start+1) return null;
      const response = new Response(direct ? null : body,{
        status:206, statusText:'Partial Content',
        headers:{'Content-Type':resource.mime,'Content-Length':String(length),'Accept-Ranges':'bytes',
          'Content-Range':'bytes ' + start + '-' + end + '/' + resource.total}
      });
      if (direct) warmXHR.set(response,body);
      performance.mark('bili-video-warm:hit',{detail:{kind:resource.mime,bytes:length,start,direct}});
      return identify(response,request.url);
    } finally { clearTimeout(expiry); }
  }

  function routeHint() {
    const route = currentRoute();
    if (!route) return null;
    try {
      if (localStorage.getItem('bili-video-warm-disabled') === '1') return null;
      const hint = JSON.parse(sessionStorage.getItem(handoff));
      const age = Date.now() - hint?.created;
      if (hint?.bvid === route.bvid && hint.part === route.part && positiveID(hint.cid) && age >= 0 && age < ttl)
        return hint;
    } catch {}
    return null;
  }

  function plan(url, request, forXHR = false) {
    if (!hint || Date.now() - hint.created >= ttl || !url) return null;
    const video = currentVideo();
    if (!video || video.bvid !== hint.bvid || video.part !== hint.part || video.cid !== hint.cid ||
        !matchesManifest(url,video)) return null;
    if (request.method !== 'GET' || request.mode !== 'cors' || request.credentials === 'include' ||
        request.integrity || !['default','force-cache'].includes(request.cache) || request.signal.aborted ||
        [...request.headers.keys()].some(key => key !== 'range' && key !== 'accept')) return null;
    const header = /^bytes=(\d+)-(\d+)$/i.exec(request.headers.get('range') || '');
    if (!header) return null;
    const start = Number(header[1]), end = Number(header[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start ||
        end - start + 1 > byteLimit) return null;
    return fromCache(request,url,video,start,end,forXHR);
  }

  window.BiliNativeWarmCache = Object.freeze({put,authorize});
  hint = routeHint();
  if (hint) void cacheRecord(hint);
  window.fetch = function fetchWithNativeWarmCache(input, init) {
    const args = arguments;
    const original = () => nativeFetch.apply(this,args);
    try {
      const url = hint && mediaURL(input instanceof Request ? input.url : input);
      const response = url && plan(url, new Request(input,init));
      return response ? response.then(value => value || original(),original) : original();
    } catch { return original(); }
  };

  // Bilibili's native DASH loader also uses XHR in the mobile player.
  const proto = window.XMLHttpRequest?.prototype;
  if (!proto) return;
  const {open,send,setRequestHeader,abort,getResponseHeader,getAllResponseHeaders} = proto;
  const requests = new WeakMap();
  const fields = ['readyState','status','statusText','response','responseURL'];
  // A newly opened document often fetches init+SIDX, then the same init bytes
  // again. Reuse only validated native 206 responses for the identical URL.
  const prefixes=new Map();
  // A recommendation click often changes the route, not the document. Re-arm
  // the short init window only for a new route. Never carry data across it.
  let prefixRoute, prefixSource, prefixTimer, prefixEnd=0, lastPage;
  function forgetPrefix(){
    prefixRoute=null;
    prefixSource=null;
    prefixes.clear();
    clearTimeout(prefixTimer);
  }
  function resetPrefix(){
    const route=currentRoute();
    const key=route ? route.bvid+':'+route.part : '';
    if(key===lastPage)return;
    lastPage=key;
    forgetPrefix();
    if(!route || document.prerendering)return;
    try{if(localStorage.getItem('bili-video-warm-disabled')==='1')return;}catch{return;}
    prefixRoute=route;
    prefixEnd=performance.now()+30000;
    prefixTimer=setTimeout(forgetPrefix,30000);
  }
  resetPrefix();
  window.navigation?.addEventListener('currententrychange',resetPrefix);
  window.addEventListener('popstate',resetPrefix);
  window.addEventListener('pagehide',forgetPrefix);
  document.addEventListener('playing',event=>{
    if(!event.target?.matches||event.target.matches('.bpx-player-container video,.player-wrap video'))forgetPrefix();
  },true);
  // Use only the live player's standard, non-protected manifest. Never infer
  // permission from a stale SSR payload or a guessed media path.
  observePrefixManifest=(url,json)=>{
    if(json?.code!==0 || url.origin!=='https://api.bilibili.com' ||
       !/^\/x\/player\/(?:wbi\/)?playurl$/.test(url.pathname) ||
       url.searchParams.has('cur_language') || url.searchParams.has('cur_production_type'))return;
    resetPrefix();
    if(!samePrefixRoute() || url.searchParams.get('bvid')!==prefixRoute.bvid)return;
    const cid=positiveID(url.searchParams.get('cid'));
    const data=json.data, play=data?.video_info||data;
    if(!cid || !play?.dash || (play.bvid && play.bvid!==prefixRoute.bvid) ||
       (play.cid && String(play.cid)!==cid) || (data.cid && String(data.cid)!==cid) ||
       [data,play,play.dash].some(protectedContent))return;
    if(prefixSource && prefixSource.cid!==cid)prefixes.clear();
    prefixSource={...prefixRoute,cid,dash:play.dash};
  };
  function samePrefixRoute() {
    if (!prefixRoute || performance.now()>=prefixEnd || document.hidden || transition) return false;
    const active=currentRoute();
    return active?.bvid===prefixRoute.bvid && active.part===prefixRoute.part;
  }
  // A stalled first video body can keep the native retry asleep for 10s.
  // Cap only the no-progress phase of one request. Never issue our own retry.
  function firstBodyDeadline(xhr,state) {
    if(xhr.timeout!==10000 || !prefixRoute || prefixRoute.tried || !samePrefixRoute() ||
       performance.now()>prefixEnd-22000 || typeof navigator==='undefined' ||
       navigator.connection?.saveData || /[23]g$/.test(navigator.connection?.effectiveType||''))return;
    const hit=prefixes.get(state.url.href);
    const range=/^bytes=([1-9]\d{0,5})-(\d{1,8})$/.exec(state.headers.get('range')||'');
    if(!hit||!range||Number(range[1])!==hit.bytes.byteLength||Number(range[2])>=hit.total||
       Number(range[2])<=Number(range[1])||Number(range[2])-Number(range[1])>=2097152||
       [...state.headers.keys()].some(k=>k!=='range'&&k!=='accept'))return;
    const video=prefixSource||currentVideo();
    if(!video||hit.cid!==video.cid||!video.dash?.video?.length||
       !matchesManifest(state.url,{cid:video.cid,dash:{video:video.dash.video}}))return;
    const cap=2200;
    const restore=()=>{
      xhr.removeEventListener('readystatechange',received,true);
      xhr.removeEventListener('loadend',restore,true);
      if(xhr.timeout===cap)xhr.timeout=10000;
    };
    const received=()=>{
      if(xhr.readyState===2||xhr.readyState===3)restore();
    };
    xhr.timeout=cap;
    prefixRoute.tried=true;
    xhr.addEventListener('readystatechange',received,true);
    xhr.addEventListener('loadend',restore,true);
    performance.mark('bili-video:first-body-guard');
  }
  function prefixResponse(xhr,state) {
    if (!samePrefixRoute() || [...state.headers.keys()].some(k=>k!=='range'&&k!=='accept'))return;
    const match=/^bytes=0-(\d{1,6})$/.exec(state.headers.get('range')||'');
    const length=match&&Number(match[1])+1;
    if (!length||length>65536) return;
    const video=prefixSource||currentVideo(),url=state.url;
    if (!video||!matchesManifest(url,video))return;
    const hit=prefixes.get(url.href);
    if (hit&&hit.cid===video.cid&&hit.accept===state.headers.get('accept')&&length<hit.bytes.byteLength) {
      const res=new Response(null,{status:206,statusText:'Partial Content',headers:{
        'Content-Range':'bytes 0-'+(length-1)+'/'+hit.total,'Accept-Ranges':'bytes',
        'Content-Length':String(length),'Content-Type':hit.mime}});
      warmXHR.set(res,hit.bytes.slice(0,length));
      performance.mark('bili-video:init-reuse',{detail:length});
      return Promise.resolve(identify(res,url.href));
    }
    if (prefixes.size>=3||hit)return;
    const routeAtSend=prefixRoute;
    if(typeof noteVideoInit==='function'&&video.dash?.video&&matchesManifest(url,{cid:video.cid,dash:{video:video.dash.video}}))state.initBV=routeAtSend.bvid;
    const save=()=>{
      if(xhr.readyState!==4)return;
      xhr.removeEventListener('readystatechange',save,true);
      try{
        if(requests.get(xhr)!==state||xhr.status!==206||xhr.responseURL!==url.href||
           !samePrefixRoute()||routeAtSend!==prefixRoute||prefixes.size>=3||xhr.withCredentials||
           !(xhr.response instanceof ArrayBuffer)||xhr.response.byteLength!==length)return;
        const range=/^bytes 0-(\d+)\/(\d+)$/.exec(getResponseHeader.call(xhr,'Content-Range')||'');
        const mime=(getResponseHeader.call(xhr,'Content-Type')||'').split(';')[0].trim();
        if(!range||Number(range[1])+1!==length||!validMime(mime)||
           !Number.isSafeInteger(Number(range[2]))||Number(range[2])<=length)return;
        if(/\b(?:no-store|no-cache)\b/i.test(getResponseHeader.call(xhr,'Cache-Control')||''))return;
        prefixes.set(url.href,{cid:video.cid,accept:state.headers.get('accept'),total:Number(range[2]),mime,bytes:xhr.response.slice(0)});
      }catch{}
    };
    xhr.addEventListener('readystatechange',save,true);
  }
  function emit(xhr, type, length) {
    const event = type === 'readystatechange' ? new Event(type) : new ProgressEvent(type,{
      lengthComputable:length !== undefined, loaded:length || 0, total:length || 0
    });
    xhr.dispatchEvent(event);
  }
  proto.open = function(method, input, async, ...rest) {
    const previous = requests.get(this);
    previous?.controller?.abort();
    if (previous?.response) for (const field of fields) delete this[field];
    requests.delete(this);
    const url = (hint || (prefixRoute && performance.now()<prefixEnd)) && String(method).toUpperCase() === 'GET' && async !== false && !rest.some(Boolean) && mediaURL(input);
    if (url) requests.set(this,{url,headers:new Headers()});
    return arguments.length === 2 ? open.call(this,method,input) : open.call(this,method,input,async,...rest);
  };
  proto.setRequestHeader = function(name, value) {
    const result = setRequestHeader.call(this,name,value);
    requests.get(this)?.headers.append(name,value);
    return result;
  };
  proto.send = function(body) {
    const state = requests.get(this);
    if (!state || this.withCredentials || this.responseType !== 'arraybuffer' || body != null || state.controller)
      return send.apply(this,arguments);
    let result,controller;
    if(hint){
      controller=new AbortController();
      const request=new Request(state.url,{headers:state.headers,signal:controller.signal});
      result=plan(state.url,request,true);
    }
    const possiblePrefix=prefixRoute&&/^bytes=0-/.test(state.headers.get('range')||'');
    const tryPrefixOnMiss=possiblePrefix&&!!result;
    if(!result && possiblePrefix){
      try{result=prefixResponse(this,state)}catch{}
    }
    if(result && !controller) controller=new AbortController();
    if (!result) {
      try{firstBodyDeadline(this,state)}catch{}
      const sent=send.apply(this,arguments);
      if(state.initBV)try{noteVideoInit(state.initBV)}catch{}
      return sent;
    }
    state.controller = controller;
    const xhr = this, native = () => {
      if (controller.signal.aborted || requests.get(xhr) !== state) return;
      state.controller = null;
      try{firstBodyDeadline(xhr,state)}catch{}
      send.call(xhr);
      if(state.initBV)try{noteVideoInit(state.initBV)}catch{}
    };
    void result.then(async response => {
      if (!response && tryPrefixOnMiss && !controller.signal.aborted && requests.get(xhr)===state) {
        try{response=await prefixResponse(xhr,state)}catch{}
      }
      if (!response) { native(); return; }
      const bytes = warmXHR.get(response) ?? await response.arrayBuffer();
      if (controller.signal.aborted || requests.get(xhr) !== state) return;
      state.response = response;
      state.controller = null;
      state.ready = 2;
      Object.defineProperties(xhr,{
        readyState:{configurable:true,get:() => state.ready},
        status:{configurable:true,value:response.status},
        statusText:{configurable:true,value:response.statusText},
        responseURL:{configurable:true,value:response.url},
        response:{configurable:true,get:() => state.ready === 4 ? bytes : null}
      });
      emit(xhr,'loadstart');
      for (const ready of [2,3,4]) {
        if (requests.get(xhr) !== state) return;
        state.ready = ready;
        emit(xhr,'readystatechange');
      }
      if (requests.get(xhr) !== state) return;
      emit(xhr,'progress',bytes.byteLength);
      emit(xhr,'load',bytes.byteLength);
      if (requests.get(xhr) === state) emit(xhr,'loadend',bytes.byteLength);
    }).catch(native);
  };
  proto.abort = function() {
    const state = requests.get(this);
    if (state?.controller || state?.response) {
      state.controller?.abort();
      requests.delete(this);
      if (state.response) for (const field of fields) delete this[field];
      const result = abort.call(this);
      if (state.controller) { emit(this,'abort'); emit(this,'loadend'); }
      return result;
    }
    return abort.call(this);
  };
  proto.getResponseHeader = function(name) {
    const result = requests.get(this)?.response;
    return result ? result.headers.get(name) : getResponseHeader.call(this,name);
  };
  proto.getAllResponseHeaders = function() {
    const result = requests.get(this)?.response;
    return result ? [...result.headers].map(([name,value]) => name + ': ' + value + '\r\n').join('') :
      getAllResponseHeaders.call(this);
  };
})();

;
(() => {
  const videoPath = /^\/(?:[a-z]{2}(?:-[a-z]+)?\/)?video\/(BV[\da-z]+)\/?$/i;
  let route = videoPath.exec(location.pathname);
  if (window.top !== window || document.prerendering ||
      Math.min(screen.width, screen.height) > 699 ||
      (!matchMedia('(pointer: coarse)').matches && !navigator.maxTouchPoints) ||
      new URLSearchParams(location.search).get('bili_mobile_player') === 'direct') return;
  try { if (localStorage.getItem('bili-video-warm-disabled') === '1') return; } catch {}
  if (navigator.connection?.saveData || !globalThis.BiliNativeWarmCache) return;

  const cardLink = '.video-page-card-small a.video-awesome-img[href]';
  const videoSelector = '.player-wrap video';
  const scope = new AbortController();
  const listeners = {capture:true, signal:scope.signal};
  const nearby = new Set();
  let list, queuedScan = 0, retryTimer, pending, warmed, attempts = 0, completed = false, nextAt = 0;
  let observed = new WeakSet();

  function candidate(link) {
    if (!link.href) return;
    const url = new URL(link.href);
    const match = videoPath.exec(url.pathname);
    if (url.origin !== location.origin || !match || match[1] === route?.[1] || url.hash ||
        url.searchParams.has('bili_folder_play') || url.searchParams.has('bili_mobile_player')) return;
    const part = Number(url.searchParams.get('p') || 1);
    if (!Number.isSafeInteger(part) || part < 1) return;
    return {url, bvid:match[1], part, link};
  }

  // Parse embedded JSON as data without running scripts or creating a second page.
  function readEmbedded(html, start, end) {
    let depth = 0, quoted = false, escaped = false;
    for (let i = start; i < end; i++) {
      const char = html[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === '{') depth++;
      else if (char === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
  }

  function scanSection(html, section) {
    if (section.data) return;
    if (section.start === undefined) {
      const match = section.marker.exec(html);
      if (!match) {
        section.marker.lastIndex = Math.max(0, html.length - 256);
        return;
      }
      section.start = section.cursor = section.marker.lastIndex;
    }
    const end = html.indexOf('</script>', section.cursor);
    if (end < 0) {
      section.cursor = Math.max(section.start, html.length - 8);
      return;
    }
    section.data = readEmbedded(html, section.start, end);
  }

  async function readPage(url, signal) {
    const response = await fetch(url, {signal, credentials:'same-origin', priority:'low', redirect:'error'});
    if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/html')) return;
    const reader = response.body.getReader(), decoder = new TextDecoder();
    const initial = {marker:/(?:^|\W)window\.__INITIAL_STATE__\s*=\s*(?=\{)/g};
    const media = {marker:/(?:^|\W)window\.__playinfo__\s*=\s*(?=\{)/g};
    const limit = 1024 * 1024;
    let html = '', bytes = 0;
    try {
      while (bytes < limit) {
        const {value, done} = await reader.read();
        if (done) break;
        const chunk = value.subarray(0, limit - bytes);
        bytes += chunk.byteLength;
        html += decoder.decode(chunk, {stream:true});
        scanSection(html, initial);
        scanSection(html, media);
        if (initial.data && media.data) return {initial:initial.data, media:media.data};
      }
    } finally { void reader.cancel().catch(() => {}); }
  }

  function playback(page, {url, bvid, part}) {
    const initial = page.initial.videoData;
    const playback = page.media.data;
    const data = playback?.video_info || playback;
    const rights = initial?.rights;
    if (initial?.bvid !== bvid || !rights || rights.arc_pay || rights.ugc_pay || rights.ugc_pay_preview || rights.is_stein_gate ||
        initial.is_upower_exclusive || initial.is_upower_play || initial.is_upower_preview ||
        !data?.dash || playback.is_preview || data.is_preview || playback.drm_tech_type || data.drm_tech_type) return;
    const cid = initial.pages?.find(item => Number(item.page) === part)?.cid || (part === 1 ? initial.cid : null);
    if (!cid) return;
    const requested = Number(url.searchParams.get('t'));
    const history = String(data.last_play_cid) === String(cid) ? Number(data.last_play_time) / 1000 : 0;
    const time = requested > 0 ? requested : history;
    const duration = Number(data.timelength) / 1000 || Number(data.dash.duration);
    const codec = biliStartCodec(data.dash?.video);
    return {data, cid, time:time > 0 && time < duration ? time : 0, codec:codec || Number(data.video_codecid) || 7};
  }

  function bufferAhead(video) {
    const ranges = video.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= video.currentTime + .05 && video.currentTime < ranges.end(i))
        return ranges.end(i) - video.currentTime;
    }
    return 0;
  }

  function safeToWarm(video, minimumBuffer) {
    if (navigator.connection?.saveData || document.hidden || video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA ||
        /(?:^|-)2g$/.test(navigator.connection?.effectiveType || '')) return false;
    return video.paused || video.ended ||
      bufferAhead(video) >= Math.min(minimumBuffer * Math.max(1, video.playbackRate || 1),
        Math.max(0, video.duration - video.currentTime - .1));
  }

  async function prepare(target, signal) {
    const previous=target.episode && previousEpisode;
    const reuse=previous && previous.bvid===target.bvid && target.part===1 && performance.now()-previous.created<30000;
    const page=reuse?null:await readPage(target.url,signal);
    if(!target.feed&&!signal.aborted)rememberRelated(page,target);
    const source=reuse?previous:playbackIfPresent(page,target);
    if (!source || signal.aborted) return false;
    const options=warmOptions(source,signal);
    if(target.feed){
      if(!feedSafe()||!validLane())return false;
      if(source.data.dash.audio?.some(a=>a.id===30232))options.audioId=30232;
    }
    options.episode=!!target.episode;
    performance.mark('bili-video-warm:info',{detail:{bvid:target.bvid,recent:!!reuse,
      ms:Math.round(source.time*1000),codec:source.codec,quality:options.quality||source.data.quality}});
    const ranges=await globalThis.BiliDirectMedia.warm(source.data,source.time,options);
    signal.throwIfAborted();
    const success=target.episode && saveWarmEpisode
      ? saveWarmEpisode(target.bvid,target.part,ranges,signal,source.cid,source.time)
      : await globalThis.BiliNativeWarmCache.put(target.bvid,target.part,ranges,signal,source.cid);
    if (!success || signal.aborted) return false;
    performance.mark('bili-video-warm:ready',{detail:target.bvid});
    return true;
  }
  function playbackIfPresent(page,target) { return page && playback(page,target); }


  function stop(reason) {
    if (!pending || pending.controller.signal.aborted) return;
    pending.controller.abort(reason);
    performance.mark('bili-video-warm:stop', {detail:reason});
  }

  // A horizontal scroll can select the card to the left, not just "next".
  function visibleEpisode(only) {
    const rail = document.querySelector('.video-container-v1 .bili-episode-rail');
    const active = rail?.querySelector('a[aria-current="true"]');
    if (!active || !active.pathname.includes('/video/'+route[1])) return;
    const box = rail.getBoundingClientRect();
    if (!box.height || box.bottom < box.height*.5 || box.top + box.height*.5 > innerHeight) return;
    // The rail auto-aligns the active card on the left. In a repeat A/B
    // session the last item may be just outside the rail, not at its center.
    // User scroll wins. No additional slot, background player or network budget.
    if (!only && preferReturn?.to===route[1] && performance.now()<preferReturn.until &&
        Math.abs(active.getBoundingClientRect().left-box.left)<4) {
      for (const link of [active.previousElementSibling,active.nextElementSibling]) {
        if (!link?.matches('a.bili-episode-card[href]')) continue;
        const last = candidate(link);
        if (last && last.bvid===preferReturn.bvid && last.part===1 && !last.url.search)
          return {...last,episode:true};
      }
    }
    const middle=(box.left+box.right)*.5;
    let best, score=Infinity;
    const center = document.elementFromPoint?.(middle,box.top+box.height*.5)?.closest?.('a.bili-episode-card');
    for (const link of only ? [only] : new Set([center,active.nextElementSibling,active.previousElementSibling])) {
      if (!link || link===active || link.parentNode !== rail || !link.matches('a.bili-episode-card[href]')) continue;
      const target = candidate(link);
      if (!target || target.part !== 1 || target.url.search) continue;
      const b=link.getBoundingClientRect(),dist=Math.abs(b.left+b.width*.5-middle);
      if (b.width && Math.min(box.right,b.right)-Math.max(box.left,b.left)>=b.width*.45 && dist<score) {
        best={...target,episode:true};
        score=dist;
      }
    }
    return best;
  }

  function warmOptions(source, signal) {
    const options = {signal,codec:source.codec};
    // Auto resolution in the page JSON is a hint; the active DASH player can
    // select a different video quality and audio track on this connection.
    try {
      const p = window.player, quality = Number(p?.getQuality?.()?.realQ);
      const audio = p?.__core?.()?.player?.getSource?.()?.audio?.[0]?.id;
      const dash = source.data.dash;
      if (quality > 0 && quality <= 80 && dash.video?.some(t=>t.id === quality && t.codecid === source.codec))
        options.quality = quality;
      if (audio && dash.audio?.some(t=>t.id === audio)) options.audioId = audio;
    } catch {}
    return options;
  }

  function nearestRecommendation(only) {
    const header = list?.closest('.video-container-v1')?.querySelector('.bili-mobile-video-header');
    const nav = document.querySelector('#bili-mobile-web-nav')?.getBoundingClientRect();
    const top = Math.max(0, header?.getBoundingClientRect().bottom || 0);
    const bottom = nav?.width >= innerWidth * .6 ? Math.min(innerHeight, nav.top) : innerHeight;
    const center = (top + bottom) / 2;
    let nearest, distance = Infinity;
    for (const link of only ? [only] : nearby) {
      if (!link.isConnected || !nearby.has(link)) continue;
      const target = candidate(link);
      if (!target) continue;
      const rect = link.getBoundingClientRect();
      if (!rect.height || Math.min(rect.bottom, bottom) - Math.max(rect.top, top) < rect.height * .3) continue;
      const offset = Math.abs(rect.top + rect.height / 2 - center);
      if (offset >= distance) continue;
      nearest = target;
      distance = offset;
    }
    return nearest;
  }

  // One same-tab handoff; no autoplay, second media element or hidden document.
  const feedHost=()=>document.getElementById('bili-mobile-app');
  let feedJob,feedTimer,feedLane,feedView,lastFeed,feedCount=0;
  const cardSelector='a.home-card-link[href],article.dynamic a.card[href]';
  const feedMark=(kind,bv)=>performance.mark('bili-feed:'+kind,{detail:bv});
  function feedSafe(){
    const net=navigator.connection;
    if(document.hidden||document.prerendering||document.fullscreenElement||document.pictureInPictureElement||
       net?.saveData||/(^|-)2g$/.test(net?.effectiveType||''))return false;
    try{if(localStorage.getItem('bili-video-warm-disabled')==='1')return false}catch{return false}
    for(const v of document.querySelectorAll('video,audio')){
      if(v.seeking||(!v.paused&&!v.ended))return false;
    }
    return true;
  }
  function stopFeed(){
    clearTimeout(feedTimer);
    if(!feedJob)return;
    const task=feedJob;feedJob=null;task.cancel.abort();
    feedMark('stop',task.bv);
  }
  function validLane(){
    const host=feedHost();
    if(!host||host.hidden||!['home','dynamic','history'].includes(host.dataset.feedView))return;
    return host.shadowRoot?.querySelector('.pager-track:not([hidden]) .page-lane:not([hidden]):not([inert])');
  }
  function visibleTarget(lane){
    const bounds=lane.getBoundingClientRect(),top=Math.max(bounds.top,0),bottom=Math.min(innerHeight-60,bounds.bottom);
    // Hit testing stays bounded even after scrolling hundreds of cards.
    for(const dy of [84,144,204,264,324,384,444,504])for(const k of [.23,.71]){
      const y=top+dy;if(y>=bottom)return;
      const hit=lane.getRootNode().elementFromPoint(innerWidth*k,y);
      const link=hit?.closest(cardSelector);
      if(!link||!lane.contains(link)||link.target||link.hasAttribute('download'))continue;
      const box=(link.querySelector('.cover')||link).getBoundingClientRect();
      if(box.width<30||Math.min(box.bottom,bottom)-Math.max(box.top,top)<box.height*.56)continue;
      const target=candidate(link);
      if(target)return target;
    }
  }
  async function startFeed(){
    const lane=validLane();
    if(!lane||lane!==feedLane||!feedSafe()||feedJob||feedCount>=2)return;
    const pick=visibleTarget(lane);
    if(!pick||pick.url.href===lastFeed?.url&&performance.now()-lastFeed.at<42000)return;
    const cancel=new AbortController(),task=feedJob={cancel,bv:pick.bvid};
    const signal=AbortSignal.any([cancel.signal,AbortSignal.timeout(9500)]);
    lastFeed={url:pick.url.href,at:performance.now()};feedCount++;
    feedMark('start',pick.bvid);
    try{
      const ok=await prepare({...pick,feed:true},signal);
      if(feedJob===task)feedMark(ok?'ready':'skip',pick.bvid);
    }catch{
      if(feedJob===task)feedMark('miss',pick.bvid);
    }finally{
      if(feedJob===task)feedJob=null;
      cancel.abort();
    }
  }
  function queueFeed(){
    const lane=validLane(),view=feedHost()?.dataset.feedView;
    if(lane!==feedLane||view!==feedView){
      stopFeed();feedLane?.removeEventListener('scroll',feedScroll);
      feedLane=lane;feedView=view;feedCount=0;lastFeed=null;
      lane?.addEventListener('scroll',feedScroll,{passive:true});
    }
    if(!lane||document.hidden)return;
    if(pending)stop('feed');
    clearTimeout(feedTimer);
    if(!feedJob)feedTimer=setTimeout(startFeed,380);
  }
  function feedScroll(){
    stopFeed();feedTimer=setTimeout(startFeed,500);
  }
  document.addEventListener('bili-feed-visible',queueFeed);
  window.addEventListener('pagehide',stopFeed);
  window.addEventListener('pageshow',()=>{feedCount=0;lastFeed=null;queueFeed()});
  window.addEventListener('hashchange',queueFeed);
  document.addEventListener('visibilitychange',()=>document.hidden?stopFeed():queueFeed());
  for(const type of ['play','playing','waiting','seeking'])document.addEventListener(type,stopFeed,true);
  window.addEventListener('click',e=>{
    if(feedJob&&e.composedPath().some(n=>n?.matches?.(cardSelector)))stopFeed();
  },true);
  queueFeed();
  if(!route)return;
  // A tap on desktop-style art also synthesizes a hover. Never spawn a second
  // (muted) card player; the video timeline and mouse on desktop are unrelated.
  let touched, pressAt=-Infinity;
  const recommendation='.rcmd-tab .video-page-card-small';
  const owner=node=>node?.closest?.(recommendation);
  window.addEventListener('pointerdown',e=>{
    touched=e.pointerType==='touch'?owner(e.target):null;pressAt=performance.now();
  },{capture:true,passive:true});
  function ignorePreview(e){
    if(!(e.sourceCapabilities?.firesTouchEvents||e.pointerType==='touch'||
         touched&&performance.now()-pressAt<950))return;
    const card=owner(e.target);
    if(card&&(card===touched||e.sourceCapabilities?.firesTouchEvents||e.pointerType==='touch')&&
       e.target.closest('.pic-box,.framepreview-box,.video-awesome-img,.v-recommend-inline-player'))
      e.stopImmediatePropagation();
  }
  for(const type of ['mouseover','mouseenter','mousemove','pointerover','pointerenter'])
    window.addEventListener(type,ignorePreview,{capture:true,passive:true});

  let swap,flight,tail;
  function cancelTail(){
    if(!tail)return;
    clearTimeout(tail.timer);
    document.removeEventListener('playing',tail.play,true);
    tail=null;
  }
  // Do not re-render the first cards if the site's detail request got here first.
  function scheduleTail(t,s,head,rows){
    if(head===rows||s.state.related!==head)return;
    const job=tail={};
    function finish(){
      if(tail!==job)return;
      cancelTail();
      if(swap||document.hidden||currentBV()!==t.bv||!t.list.isConnected||
         s.state.related!==head||head.length!==3||s.state.currentRcmdTab?.tab_order!==0||
         s.state.videoData?.bvid!==t.bv||head.some((v,i)=>v!==rows[i]))return;
      try{s.commit('setRelated',rows);performance.mark('bili-related:tail')}catch{}
    }
    job.play=e=>{
      if(tail!==job||!e.target?.matches?.('.player-wrap video')||currentBV()!==t.bv)return;
      document.removeEventListener('playing',job.play,true);
      clearTimeout(job.timer);job.timer=setTimeout(finish,380);
    };
    document.addEventListener('playing',job.play,true);
    job.timer=setTimeout(finish,4700);
  }
  // One bounded JSON request, never a second player or second card tree.
  const recCache=new Map();
  function recentRows(bv){
    const record=recCache.get(bv);
    if(record&&performance.now()-record.at<40000)return record.rows;
    recCache.delete(bv);
  }
  function dropRequest(){
    if(!flight)return;
    flight.controller.abort();
    flight=null;
  }
  function fetchRows(bv,background=false){
    if(!/^BV[0-9A-Za-z]{10}$/.test(bv)||document.hidden||recentRows(bv)||flight?.bv===bv||
       typeof fetch!=='function'||background&&(flight||swap||navigator.connection?.saveData))return;
    dropRequest();
    const job=flight={bv,controller:new AbortController()};
    const signal=AbortSignal.any([job.controller.signal,AbortSignal.timeout(3800)]);
    performance.mark('bili-related:request');
    void fetch('https://api.bilibili.com/x/web-interface/archive/related?bvid='+bv,
      {signal,credentials:'include',priority:'low',redirect:'error'}).then(async res=>{
        if(!res.ok||signal.aborted)return;
        const j=await res.json();
        if(signal.aborted||flight!==job||j?.code!==0||!Array.isArray(j.data))return;
        const rows=j.data.filter(row=>row?.bvid!==bv&&row?.aid&&row.pic&&row.owner?.name&&
          row.stat&&row.title&&/^BV[0-9A-Za-z]{10}$/.test(row.bvid)).slice(0,40);
        if(!rows.length)return;
        performance.mark('bili-related:received');
        rememberRelated({initial:{videoData:{bvid:bv},related:rows}},{bvid:bv,direct:true});
      }).catch(()=>{}).finally(()=>{if(flight===job)flight=null});
  }
  // The episode rail and the recommendation list are different targets.
  // A pending episode must not suppress one small, visible list request.
  let leadTimer,recentPage,attempted=new Set(),nextCheck=0;
  function queueRelated(video,changed=false){
    if(!video?.matches?.('.player-wrap video')||document.hidden||swap||
       navigator.connection?.saveData||(!changed&&performance.now()<nextCheck))return;
    if(changed)clearTimeout(leadTimer);
    else if(leadTimer)return;
    leadTimer=setTimeout(()=>{
      leadTimer=0;nextCheck=performance.now()+2300;
      const page=currentBV();
      if(!page||swap||flight||document.hidden||!video.isConnected||!safeToWarm(video,16)||
         feedJob||feedHost()?.hidden===false||document.fullscreenElement||
         list?.closest('[data-mobile-panel="comments"]'))return;
      if(page!==recentPage){recentPage=page;attempted.clear()}
      if(attempted.size>=2)return;
      // The native media observer can disconnect after two attempts. Read
      // the visible links directly on settle, not on each scroll or mutation.
      const root=document.querySelector('.rcmd-tab:not([data-bili-related-stale]) .recommend-list-v1');
      if(!root)return;
      const top=document.querySelector('.bili-mobile-video-header')?.getBoundingClientRect().bottom||0;
      let bv;
      for(const link of root.querySelectorAll(cardLink)){
        const box=link.getBoundingClientRect();
        if(box.top>innerHeight-48)break;
        if(!box.width||!box.height||Math.min(box.bottom,innerHeight-48)-Math.max(top,box.top)<box.height*.45)continue;
        const target=candidate(link);
        if(target&&target.bvid!==page){bv=target.bvid;break}
      }
      if(!bv||attempted.has(bv)||recentRows(bv))return;
      attempted.add(bv);
      performance.mark('bili-related:preparing',{detail:bv});
      fetchRows(bv,true);
    },changed?270:420);
  }
  const settled=()=>queueRelated(document.querySelector('.player-wrap video'),true);
  for(const name of ['playing','pause','canplay','timeupdate'])document.addEventListener(name,e=>queueRelated(e.target,name!=='timeupdate'),true);
  document.addEventListener('scrollend',settled,{capture:true,passive:true});
  document.addEventListener('bili-related-refresh',settled);
  for(const name of ['waiting','seeking','stalled'])document.addEventListener(name,()=>{
    if(!swap){clearTimeout(leadTimer);leadTimer=0;dropRequest()}
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dropRequest()});
  window.addEventListener('pagehide',()=>{cancelTail();clearTimeout(leadTimer);leadTimer=0;dropRequest();recCache.clear()});
  // Only use data already delivered by this page's own detail request.
  offerRelated=(view,rows)=>{
    const t=swap;
    if(!t||t.bv!==view?.bvid||currentBV()!==t.bv)return;
    rememberRelated({initial:{videoData:view,related:rows}},{bvid:t.bv});
  };
  const currentBV=()=>videoPath.exec(location.pathname)?.[1];
  function rememberRelated(page,target){
    const rows=page?.initial?.related;
    if(page?.initial?.videoData?.bvid!==target.bvid||!Array.isArray(rows)||!rows.length||
       !rows.every(x=>/^BV[\da-zA-Z]{10}$/.test(x?.bvid)&&typeof x.title==='string'&&x.owner&&x.stat))return;
    recCache.delete(target.bvid);
    while(recCache.size>=3)recCache.delete(recCache.keys().next().value);
    recCache.set(target.bvid,{at:performance.now(),rows,direct:target.direct===true});
    if(swap?.bv===target.bvid)queueAdopt(swap);
  }
  function releaseSwap(t,why){
    if(swap!==t)return;
    if(flight?.bv===t.bv)dropRequest();
    swap=null;t.unwatch?.();t.mo.disconnect();clearTimeout(t.timeout);clearTimeout(t.retry);clearTimeout(t.gate);clearTimeout(t.task);
    t.root.removeAttribute('data-bili-related-stale');
    performance.mark('bili-related:'+why);
    document.dispatchEvent(new Event('bili-related-refresh'));
  }
  function firstIds(r){
    return [...r.querySelectorAll('.video-page-card-small a.video-awesome-img')].slice(0,3)
      .map(a=>videoPath.exec(a.pathname)?.[1]).filter(Boolean).join('/');
  }
  function refreshSwap(t){
    if(t!==swap)return;
    const id=currentBV();
    if(!t.root.isConnected||id!==t.bv&&id!==t.from)return releaseSwap(t,'changed');
    const list=t.root.querySelector('.recommend-list-v1');
    if(!list)return;
    t.list=list;
    const now=firstIds(list);
    if(now&&id===t.bv&&(now!==t.oldIds||t.same))return releaseSwap(t,'fresh');
    if(id===t.bv)queueAdopt(t);
  }
  // The existing native XHR path already verified the actual DASH URL and CID.
  // Its send returns before this callback. No URL guessing, response copies or extra player.
  noteVideoInit=bv=>{
    const t=swap;
    if(!t||t.ready||t.bv!==bv)return;
    t.ready=true;clearTimeout(t.gate);performance.mark('bili-related:video-sent');queueAdopt(t);
  };
  function queueAdopt(t){
    if(!t.ready||t.task||t.seeded||currentBV()!==t.bv||!recentRows(t.bv))return;
    t.task=setTimeout(()=>{
      t.task=0;
      if(t!==swap)return;
      adoptRelated(t);
      if(t.seeded&&t===swap)refreshSwap(t);
    },0);
  }
  function adoptRelated(t){
    if(t!==swap||t.seeded||currentBV()!==t.bv)return;
    const rows=recentRows(t.bv);
    if(!rows||t.list.isConnected===false||t.bv===t.from)return;
    // Feed the site's own list, not a parallel group of DOM cards. Never touch a
    // non-default tab or supersede data that the current route already received.
    const s=t.list.__vue__?.$store, state=s?.state;
    if(!s?._mutations?.setRelated || typeof s.commit!=='function'||!Array.isArray(state?.related)||
       state.currentRcmdTab?.tab_order!==0||
       (state.videoData?.bvid!==t.bv&&!(recCache.get(t.bv)?.direct&&state.videoData?.bvid===t.from))||
       state.related.slice(0,3).map(x=>x.bvid).join('/')!==t.oldState)return;
    t.seeded=true;
    recCache.delete(t.bv);
    try{
      const head=rows.length>3?rows.slice(0,3):rows;
      s.commit('setRelated',head);
      scheduleTail(t,s,head,rows);
      t.same=rows.slice(0,3).map(x=>x.bvid).join('/')===t.oldState;
      if(t.same)refreshSwap(t);
      performance.mark('bili-related:seeded');
    }catch{} // The normal detail request remains authoritative.
  }
  function invalidate(bv,from=currentBV()){
    if(!bv||swap?.bv===bv)return;
    cancelTail();if(swap)releaseSwap(swap,'superseded');
    const root=document.querySelector('.rcmd-tab'),list=root?.querySelector('.recommend-list-v1');
    if(!list)return;
    const oldIds=firstIds(list);if(!oldIds)return;
    const oldList=list.__vue__?.$store?.state?.related;
    const oldState=Array.isArray(oldList)?oldList.slice(0,3).map(x=>x.bvid).join('/'):'';
    const t=swap={root,list,oldIds,oldState,bv,from};
    // Warm prefix, non-DASH or failed playback: keep the list independent and bounded.
    t.gate=setTimeout(()=>{if(t===swap&&!t.ready){t.ready=true;performance.mark('bili-related:deadline');queueAdopt(t)}},1420);
    if(flight&&flight.bv!==bv)dropRequest();
    if(recentRows(bv))performance.mark('bili-related:hit');else fetchRows(bv);
    const store=list.__vue__?.$store;
    if(typeof store?.watch==='function'){
      t.unwatch=store.watch(s=>s.videoData?.bvid,()=>refreshSwap(t));
    }
    t.mo=new MutationObserver(()=>refreshSwap(t));
    t.mo.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
    root.setAttribute('data-bili-related-stale','');
    performance.mark('bili-related:pending');
    document.dispatchEvent(new Event('bili-related-retire'));
    // A cancelled tap can be undone, but a slow *new* route is not a
    // cancellation. Never unhide the previous video's links on a timer.
    t.timeout=setTimeout(()=>{
      if(t!==swap)return;
      if(currentBV()!==bv)return releaseSwap(t,'cancelled');
      refreshSwap(t);
    },3200);
  }
  let activeBV=currentBV();
  window.addEventListener('click',e=>{
    if(!e.isTrusted||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||document.hidden)return;
    const link=e.target.closest?.('a[href]');
    if(!link||link.target||link.origin!==location.origin||!owner(link))return;
    const bv=videoPath.exec(link.pathname)?.[1];if(!bv||bv===currentBV())return;
    invalidate(bv);
    if(pending?.target.bvid!==bv)stop('route');
  },true);
  function changedRoute(){
    const id=currentBV();
    if(!id||id===activeBV)return;
    const previous=activeBV;
    activeBV=id;
    clearTimeout(leadTimer);leadTimer=0;recentPage=id;attempted.clear();nextCheck=0;
    if(!swap||swap.bv!==id)invalidate(id,previous);
    if(!swap)return;
    const t=swap;
    refreshSwap(t);
    if(swap===t)t.retry=setTimeout(()=>refreshSwap(t),100);
  }
  window.navigation?.addEventListener('currententrychange',changedRoute);
  window.addEventListener('popstate',changedRoute);
  window.addEventListener('pagehide',()=>{if(swap)releaseSwap(swap,'exit')});

  function evaluate(video, checkTarget = false) {
    if(feedJob||feedHost()?.hidden===false||swap)return;
    syncRoute();
    if (!route) return;
    if (pending) {
      if (!pending.video.isConnected || (pending.video === video && !safeToWarm(video, 3))) {
        stop('foreground');
      } else if (checkTarget) {
        const visible = visibleEpisode() || nearestRecommendation(pending.target.link);
        if (visible?.url.href !== pending.target.url.href) stop('offscreen');
      }
      return;
    }
    if (!video?.isConnected || completed || performance.now() < nextAt || list?.closest('[data-mobile-panel="comments"]') ||
        !safeToWarm(video, attempts ? 12 : 7)) return;
    if (warmed && !checkTarget) return;
    const episode = visibleEpisode();
    if (warmed && performance.now()-warmed.at<46000 &&
        (episode || nearestRecommendation(warmed.link))?.url.href === warmed.url.href) return;
    const target = episode || nearestRecommendation();
    if (!target) return;
    attempts++;
    const controller = new AbortController();
    const job = pending = {controller, target, video};
    const signal = AbortSignal.any([controller.signal, scope.signal, AbortSignal.timeout(18000)]);
    performance.mark('bili-video-warm:start', {detail:target.bvid});
    let ready = false;
    void prepare(target, signal).then(prepared => { ready = prepared === true; }).catch(() => {
      if (!signal.aborted) performance.mark('bili-video-warm:miss');
    }).finally(() => {
      const reason = controller.signal.reason;
      const retry = attempts === 1 && ['waiting','stalled','foreground','offscreen'].includes(reason);
      controller.abort();
      if (pending !== job || scope.signal.aborted) return;
      pending = null;
      if (ready && attempts === 1) {
        warmed = {...target,at:performance.now()};
        // Keep the ready entry until the viewer moves away. At most one other
        // recommendation may use the same preparation slot on this video page.
      } else if (retry) {
        const delay = reason === 'offscreen' ? 160 : 3000;
        nextAt = performance.now() + delay;
        retryTimer = setTimeout(() => evaluate(document.querySelector(videoSelector)), delay + 50);
      } else {
        completed = true;
        intersection.disconnect();
        changes.disconnect();
      }
    });
  }

  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.intersectionRatio >= .35) nearby.add(entry.target);
      else nearby.delete(entry.target);
    }
    evaluate(document.querySelector(videoSelector), true);
  }, {threshold:[0,.35]});
  function syncRoute() {
    const next = videoPath.exec(location.pathname);
    if (next?.[1] === route?.[1]) return;
    stop('route');
    clearTimeout(retryTimer);
    route = next;
    pending = null;
    warmed = null;
    attempts = 0;
    completed = false;
    nextAt = performance.now() + 300;
    nearby.clear();
    observed = new WeakSet();
    intersection.disconnect();
    changes.disconnect();
    changes.observe(document, {childList:true, subtree:true});
    list = null;
    scan();
  }
  function scan() {
    queuedScan = 0;
    const next = document.querySelector('.video-container-v1 .rcmd-tab');
    if (!next) return;
    if (list !== next) {
      list = next;
      changes.disconnect();
      changes.observe(list, {childList:true, subtree:true});
    }
    for (const link of list.querySelectorAll(cardLink)) {
      if (observed.has(link)) continue;
      observed.add(link);
      intersection.observe(link);
    }
  }
  const changes = new MutationObserver(() => {
    if (!queuedScan && !completed && !pending) queuedScan = requestAnimationFrame(scan);
  });
  changes.observe(document, {childList:true, subtree:true});
  for (const name of ['loadstart', 'playing', 'pause', 'timeupdate']) document.addEventListener(name, event => {
    if (event.target.matches?.(videoSelector)) evaluate(event.target);
  }, listeners);
  for (const name of ['waiting', 'stalled', 'seeking', 'emptied']) document.addEventListener(name, event => {
    if (event.target === pending?.video) stop(name);
  }, listeners);
  document.addEventListener('scrollend', () => evaluate(document.querySelector(videoSelector), true), listeners);
  document.addEventListener('bili-mobile-comments-intent', () => stop('comments'), listeners);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop('hidden'); }, listeners);
  window.addEventListener('pagehide', event => {
    stop('navigation');
    clearTimeout(retryTimer);
    if (event.persisted) return;
    scope.abort();
    intersection.disconnect();
    changes.disconnect();
    cancelAnimationFrame(queuedScan);
  }, {signal:scope.signal});
  scan();
})();

;
(() => {
  const route = new URL(location.href);
  const flag = 'bili_mobile_player';
  const id = /\/video\/(BV[\da-z]+)\/?$/i.exec(route.pathname)?.[1];
  if (!id || route.searchParams.get(flag) !== 'direct' || window.top !== window ||
      Math.min(screen.width,screen.height) > 699 ||
      (!matchMedia('(pointer: coarse)').matches && !navigator.maxTouchPoints)) return;

  const nativeURL = new URL(route);
  nativeURL.searchParams.delete(flag);
  const lifecycle = new AbortController();
  let mounted = false;

  function playerData() {
    const initial = window.__INITIAL_STATE__?.videoData;
    const playback = window.__playinfo__?.data;
    const data = playback?.video_info || playback;
    const rights = initial?.rights;
    if (initial?.bvid !== id || !data?.dash || !rights || rights.arc_pay || rights.is_stein_gate ||
        initial.is_upower_exclusive || initial.is_upower_play || initial.is_upower_preview ||
        data.is_preview || playback?.is_preview || data.drm_tech_type || playback?.drm_tech_type) return;
    return {initial, data};
  }

  function position(initial, data) {
    const part = Number(route.searchParams.get('p') || 1);
    const page = initial.pages?.find(item => Number(item.page) === part);
    const cid = page?.cid || (part === 1 ? initial.cid : null);
    const requested = Number(route.searchParams.get('t'));
    const resume = cid && String(data.last_play_cid) === String(cid) ? Number(data.last_play_time) / 1000 : 0;
    const time = route.searchParams.has('t') ? requested : resume;
    return Number.isFinite(time) && time > 0 && time < Number(data.timelength) / 1000 ? time : 0;
  }

  function posterURL(raw) {
    try {
      const url = new URL(raw, location.href);
      return url.protocol === 'https:' && /^i\d+\.hdslb\.com$/.test(url.hostname) ? url.href : '';
    } catch { return ''; }
  }

  function openPlayer(initial, data, start) {
    const oldVideo = document.querySelector('.player-wrap video,.bpx-player-container video');
    if (oldVideo) {
      oldVideo.pause();
      oldVideo.removeAttribute('src');
      oldVideo.load();
    }
    window.stop();

    document.documentElement.setAttribute('data-bili-direct-player','');
    const style = document.createElement('style');
    style.textContent = `
      html[data-bili-direct-player] { background:#10191e!important;color-scheme:dark }
      html[data-bili-direct-player] :is(#bili-mobile-web-nav,#bili-dual-native,#bili-language-host,#bili-ja-zh-toggle,#bili-translation-settings) { display:none!important }
    `;
    document.documentElement.append(style);
    const shell = document.createElement('main');
    shell.id = 'bili-direct-player';
    const shadow = shell.attachShadow({mode:'open'});
    shadow.innerHTML = `
      <style>
        :host{display:block;min-height:100dvh;background:#10191e;color:#e4edf0;font:15px system-ui}
        header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px}
        a{color:#9adbea;text-decoration:none;padding:10px 0}
        small, p{color:#a7bac2}
        video{display:block;width:100%;max-height:72dvh;aspect-ratio:16/9;object-fit:contain;background:#000}
        video[data-portrait]{aspect-ratio:9/16}
        h1{font-size:16px;line-height:1.5;margin:12px 16px}
        p{font-size:13px;margin:10px 16px 0}
      </style>
      <header><a id="original">‹ 原播放器</a><small>快速播放 · 实验</small></header>
      <video controls playsinline></video>
      <h1></h1>
      <p role="status">正在准备视频…</p>
    `;
    const video = shadow.querySelector('video');
    const status = shadow.querySelector('[role=status]');
    const original = shadow.querySelector('#original');
    const poster = posterURL(initial.pic);
    if (poster) video.poster = poster;
    const shape = initial.dimension;
    video.toggleAttribute('data-portrait',Number(shape?.height) > Number(shape?.width));
    shadow.querySelector('h1').textContent = initial.title || document.title;
    original.href = nativeURL.href;
    original.addEventListener('click', () => {
      if (video.readyState < HTMLMediaElement.HAVE_METADATA || !Number.isFinite(video.currentTime)) return;
      const target = new URL(nativeURL);
      target.searchParams.set('t',String(Math.floor(video.currentTime)));
      original.href = target.href;
    });
    document.body.replaceChildren(shell);
    const onError = () => { status.textContent = '快速播放加载失败，可切回原播放器。'; };
    video.addEventListener('playing',() => { status.textContent = ''; });
    const task = window.BiliDirectMedia.start(data, video, start, {signal:lifecycle.signal,onFatal:onError});
    void task.then(() => performance.mark('bili-direct-player:first-frame'),onError);
    void task.ready.then(() => {
      status.textContent = video.paused ? '点视频下方的播放键继续。' : '';
    },onError);
  }

  function tryMount() {
    if (mounted || document.hidden || !document.body || !window.BiliDirectMedia) return;
    const info = playerData();
    if (!info) return;
    const directMedia = window.BiliDirectMedia;
    try {
      if (!directMedia.supports(info.data)) { returnToNative(); return; }
      const start = position(info.initial, info.data);
      finishMount();
      openPlayer(info.initial, info.data, start);
    } catch { returnToNative(); }
  }

  function finishMount() {
    mounted = true;
    observer.disconnect();
    clearTimeout(deadline);
  }

  function returnToNative() {
    finishMount();
    lifecycle.abort();
    location.replace(nativeURL);
  }

  const observer = new MutationObserver(tryMount);
  observer.observe(document.documentElement,{childList:true});
  const deadline = setTimeout(() => {
    if (!mounted) returnToNative();
  }, 6000);
  document.addEventListener('bili-video-initial-state',tryMount,{signal:lifecycle.signal});
  document.addEventListener('bili-video-play-info',tryMount,{signal:lifecycle.signal});
  document.addEventListener('visibilitychange',tryMount,{signal:lifecycle.signal});
  document.addEventListener('DOMContentLoaded',tryMount,{once:true,signal:lifecycle.signal});
  window.addEventListener('pagehide',event => {
    if (event.persisted) return;
    lifecycle.abort();
    observer.disconnect();
    clearTimeout(deadline);
  },{signal:lifecycle.signal});
  tryMount();
})();

;
(()=>{
 const module={exports:{}};const exports=module.exports;
/**
 * [js-md5]{@link https://github.com/emn178/js-md5}
 *
 * @namespace md5
 * @version 0.9.2
 * @author Chen, Yi-Cyuan [emn178@gmail.com]
 * @copyright Chen, Yi-Cyuan 2014-2026
 * @license MIT
 */
!function(){var t="input is invalid type",r="object"==typeof window,e=r?window:{};e.JS_MD5_NO_WINDOW&&(r=!1);var i="undefined"!=typeof WorkerGlobalScope&&"undefined"!=typeof self&&self instanceof WorkerGlobalScope,s=!e.JS_MD5_NO_NODE_JS&&!r&&"object"==typeof process&&process.versions&&process.versions.node;s?e=global:i&&(e=self);var h=!e.JS_MD5_NO_COMMON_JS&&"object"==typeof module&&module.exports,n="function"==typeof define&&define.amd,o=!e.JS_MD5_NO_ARRAY_BUFFER&&"undefined"!=typeof ArrayBuffer,a="0123456789abcdef".split(""),f=[128,32768,8388608,-2147483648],u=[0,8,16,24],c=["hex","array","digest","arrayBuffer"];c.push("buffer"),c.push("base64");var y,p="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".split(""),d=[];if(o){var l=new ArrayBuffer(68);y=new Uint8Array(l),d=new Uint32Array(l)}var b=Array.isArray;!e.JS_MD5_NO_NODE_JS&&b||(b=function(t){return"[object Array]"===Object.prototype.toString.call(t)});var v=ArrayBuffer.isView;!o||!e.JS_MD5_NO_ARRAY_BUFFER_IS_VIEW&&v||(v=function(t){return"object"==typeof t&&t.buffer&&t.buffer.constructor===ArrayBuffer});var w=function(r){var e=typeof r;if("string"===e)return[r,!0];if("object"!==e||null===r)throw new Error(t);if(o&&r.constructor===ArrayBuffer)return[new Uint8Array(r),!1];if(!b(r)&&!v(r))throw new Error(t);return[r,!1]},A=function(t){return function(r){return new g(!0).update(r)[t]()}},_=function(r){var i=require("crypto"),s=require("buffer").Buffer,h=s.from;!e.JS_MD5_NO_BUFFER_FROM&&h||(h=function(t){return new s(t)});return function(e){if("string"==typeof e)return i.createHash("md5").update(e,"utf8").digest("hex");if(null==e)throw new Error(t);return e.constructor===ArrayBuffer&&(e=new Uint8Array(e)),b(e)||v(e)||e.constructor===s?i.createHash("md5").update(h(e)).digest("hex"):r(e)}},B=function(t){return function(r,e){return new S(r,!0).update(e)[t]()}};function g(t){if(t)d[0]=d[16]=d[1]=d[2]=d[3]=d[4]=d[5]=d[6]=d[7]=d[8]=d[9]=d[10]=d[11]=d[12]=d[13]=d[14]=d[15]=0,this.blocks=d,this.buffer8=y;else if(o){var r=new ArrayBuffer(68);this.buffer8=new Uint8Array(r),this.blocks=new Uint32Array(r)}else this.blocks=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];this.h0=this.h1=this.h2=this.h3=this.start=this.bytes=this.hBytes=0,this.finalized=this.hashed=!1,this.first=!0}function S(t,r){var e,i=w(t);if(t=i[0],i[1]){var s,h=[],n=t.length,o=0;for(e=0;e<n;++e)(s=t.charCodeAt(e))<128?h[o++]=s:s<2048?(h[o++]=192|s>>>6,h[o++]=128|63&s):s<55296||s>=57344?(h[o++]=224|s>>>12,h[o++]=128|s>>>6&63,h[o++]=128|63&s):(s=65536+((1023&s)<<10|1023&t.charCodeAt(++e)),h[o++]=240|s>>>18,h[o++]=128|s>>>12&63,h[o++]=128|s>>>6&63,h[o++]=128|63&s);t=h}t.length>64&&(t=new g(!0).update(t).array());var a=[],f=[];for(e=0;e<64;++e){var u=t[e]||0;a[e]=92^u,f[e]=54^u}g.call(this,r),this.update(f),this.oKeyPad=a,this.inner=!0,this.sharedMemory=r}g.prototype.update=function(t){if(this.finalized)throw new Error("finalize already called");var r=w(t);t=r[0];for(var e,i,s=r[1],h=0,n=t.length,a=this.blocks,f=this.buffer8;h<n;){if(this.hashed&&(this.hashed=!1,a[0]=a[16],a[16]=a[1]=a[2]=a[3]=a[4]=a[5]=a[6]=a[7]=a[8]=a[9]=a[10]=a[11]=a[12]=a[13]=a[14]=a[15]=0),s)if(o)for(i=this.start;h<n&&i<64;++h)(e=t.charCodeAt(h))<128?f[i++]=e:e<2048?(f[i++]=192|e>>>6,f[i++]=128|63&e):e<55296||e>=57344?(f[i++]=224|e>>>12,f[i++]=128|e>>>6&63,f[i++]=128|63&e):(e=65536+((1023&e)<<10|1023&t.charCodeAt(++h)),f[i++]=240|e>>>18,f[i++]=128|e>>>12&63,f[i++]=128|e>>>6&63,f[i++]=128|63&e);else for(i=this.start;h<n&&i<64;++h)(e=t.charCodeAt(h))<128?a[i>>>2]|=e<<u[3&i++]:e<2048?(a[i>>>2]|=(192|e>>>6)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]):e<55296||e>=57344?(a[i>>>2]|=(224|e>>>12)<<u[3&i++],a[i>>>2]|=(128|e>>>6&63)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]):(e=65536+((1023&e)<<10|1023&t.charCodeAt(++h)),a[i>>>2]|=(240|e>>>18)<<u[3&i++],a[i>>>2]|=(128|e>>>12&63)<<u[3&i++],a[i>>>2]|=(128|e>>>6&63)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]);else if(o)for(i=this.start;h<n&&i<64;++h)f[i++]=t[h];else for(i=this.start;h<n&&i<64;++h)a[i>>>2]|=t[h]<<u[3&i++];this.lastByteIndex=i,this.bytes+=i-this.start,i>=64?(this.start=i-64,this.hash(),this.hashed=!0):this.start=i}return this.bytes>4294967295&&(this.hBytes+=this.bytes/4294967296|0,this.bytes=this.bytes%4294967296),this},g.prototype.finalize=function(){if(!this.finalized){this.finalized=!0;var t=this.blocks,r=this.lastByteIndex;t[r>>>2]|=f[3&r],r>=56&&(this.hashed||this.hash(),t[0]=t[16],t[16]=t[1]=t[2]=t[3]=t[4]=t[5]=t[6]=t[7]=t[8]=t[9]=t[10]=t[11]=t[12]=t[13]=t[14]=t[15]=0),t[14]=this.bytes<<3,t[15]=this.hBytes<<3|this.bytes>>>29,this.hash()}},g.prototype.hash=function(){var t,r,e,i,s,h,n=this.blocks;this.first?r=((r=((t=((t=n[0]-680876937)<<7|t>>>25)-271733879|0)^(e=((e=(-271733879^(i=((i=(-1732584194^2004318071&t)+n[1]-117830708)<<12|i>>>20)+t|0)&(-271733879^t))+n[2]-1126478375)<<17|e>>>15)+i|0)&(i^t))+n[3]-1316259209)<<22|r>>>10)+e|0:(t=this.h0,r=this.h1,e=this.h2,r=((r+=((t=((t+=((i=this.h3)^r&(e^i))+n[0]-680876936)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[1]-389564586)<<12|i>>>20)+t|0)&(t^r))+n[2]+606105819)<<17|e>>>15)+i|0)&(i^t))+n[3]-1044525330)<<22|r>>>10)+e|0),r=((r+=((t=((t+=(i^r&(e^i))+n[4]-176418897)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[5]+1200080426)<<12|i>>>20)+t|0)&(t^r))+n[6]-1473231341)<<17|e>>>15)+i|0)&(i^t))+n[7]-45705983)<<22|r>>>10)+e|0,r=((r+=((t=((t+=(i^r&(e^i))+n[8]+1770035416)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[9]-1958414417)<<12|i>>>20)+t|0)&(t^r))+n[10]-42063)<<17|e>>>15)+i|0)&(i^t))+n[11]-1990404162)<<22|r>>>10)+e|0,r=((r+=((t=((t+=(i^r&(e^i))+n[12]+1804603682)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[13]-40341101)<<12|i>>>20)+t|0)&(t^r))+n[14]-1502002290)<<17|e>>>15)+i|0)&(i^t))+n[15]+1236535329)<<22|r>>>10)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[1]-165796510)<<5|t>>>27)+r|0)^r))+n[6]-1069501632)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[11]+643717713)<<14|e>>>18)+i|0)^i))+n[0]-373897302)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[5]-701558691)<<5|t>>>27)+r|0)^r))+n[10]+38016083)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[15]-660478335)<<14|e>>>18)+i|0)^i))+n[4]-405537848)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[9]+568446438)<<5|t>>>27)+r|0)^r))+n[14]-1019803690)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[3]-187363961)<<14|e>>>18)+i|0)^i))+n[8]+1163531501)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[13]-1444681467)<<5|t>>>27)+r|0)^r))+n[2]-51403784)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[7]+1735328473)<<14|e>>>18)+i|0)^i))+n[12]-1926607734)<<20|r>>>12)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[5]-378558)<<4|t>>>28)+r|0))+n[8]-2022574463)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[11]+1839030562)<<16|e>>>16)+i|0))+n[14]-35309556)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[1]-1530992060)<<4|t>>>28)+r|0))+n[4]+1272893353)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[7]-155497632)<<16|e>>>16)+i|0))+n[10]-1094730640)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[13]+681279174)<<4|t>>>28)+r|0))+n[0]-358537222)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[3]-722521979)<<16|e>>>16)+i|0))+n[6]+76029189)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[9]-640364487)<<4|t>>>28)+r|0))+n[12]-421815835)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[15]+530742520)<<16|e>>>16)+i|0))+n[2]-995338651)<<23|r>>>9)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[0]-198630844)<<6|t>>>26)+r|0)|~e))+n[7]+1126891415)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[14]-1416354905)<<15|e>>>17)+i|0)|~t))+n[5]-57434055)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[12]+1700485571)<<6|t>>>26)+r|0)|~e))+n[3]-1894986606)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[10]-1051523)<<15|e>>>17)+i|0)|~t))+n[1]-2054922799)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[8]+1873313359)<<6|t>>>26)+r|0)|~e))+n[15]-30611744)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[6]-1560198380)<<15|e>>>17)+i|0)|~t))+n[13]+1309151649)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[4]-145523070)<<6|t>>>26)+r|0)|~e))+n[11]-1120210379)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[2]+718787259)<<15|e>>>17)+i|0)|~t))+n[9]-343485551)<<21|r>>>11)+e|0,this.first?(this.h0=t+1732584193|0,this.h1=r-271733879|0,this.h2=e-1732584194|0,this.h3=i+271733878|0,this.first=!1):(this.h0=this.h0+t|0,this.h1=this.h1+r|0,this.h2=this.h2+e|0,this.h3=this.h3+i|0)},g.prototype.hex=function(){this.finalize();var t=this.h0,r=this.h1,e=this.h2,i=this.h3;return a[t>>>4&15]+a[15&t]+a[t>>>12&15]+a[t>>>8&15]+a[t>>>20&15]+a[t>>>16&15]+a[t>>>28&15]+a[t>>>24&15]+a[r>>>4&15]+a[15&r]+a[r>>>12&15]+a[r>>>8&15]+a[r>>>20&15]+a[r>>>16&15]+a[r>>>28&15]+a[r>>>24&15]+a[e>>>4&15]+a[15&e]+a[e>>>12&15]+a[e>>>8&15]+a[e>>>20&15]+a[e>>>16&15]+a[e>>>28&15]+a[e>>>24&15]+a[i>>>4&15]+a[15&i]+a[i>>>12&15]+a[i>>>8&15]+a[i>>>20&15]+a[i>>>16&15]+a[i>>>28&15]+a[i>>>24&15]},g.prototype.toString=g.prototype.hex,g.prototype.digest=function(){this.finalize();var t=this.h0,r=this.h1,e=this.h2,i=this.h3;return[255&t,t>>>8&255,t>>>16&255,t>>>24&255,255&r,r>>>8&255,r>>>16&255,r>>>24&255,255&e,e>>>8&255,e>>>16&255,e>>>24&255,255&i,i>>>8&255,i>>>16&255,i>>>24&255]},g.prototype.array=g.prototype.digest,g.prototype.arrayBuffer=function(){this.finalize();var t=new ArrayBuffer(16),r=new Uint32Array(t);return r[0]=this.h0,r[1]=this.h1,r[2]=this.h2,r[3]=this.h3,t},g.prototype.buffer=g.prototype.arrayBuffer,g.prototype.base64=function(){for(var t,r,e,i="",s=this.array(),h=0;h<15;)t=s[h++],r=s[h++],e=s[h++],i+=p[t>>>2]+p[63&(t<<4|r>>>4)]+p[63&(r<<2|e>>>6)]+p[63&e];return t=s[h],i+=p[t>>>2]+p[t<<4&63]+"=="},S.prototype=new g,S.prototype.finalize=function(){if(g.prototype.finalize.call(this),this.inner){this.inner=!1;var t=this.array();g.call(this,this.sharedMemory),this.update(this.oKeyPad),this.update(t),g.prototype.finalize.call(this)}};var O=function(){var t=A("hex");s&&(t=_(t)),t.create=function(){return new g},t.update=function(r){return t.create().update(r)};for(var r=0;r<c.length;++r){var e=c[r];t[e]=A(e)}return t}();O.md5=O,O.md5.hmac=function(){var t=B("hex");t.create=function(t){return new S(t)},t.update=function(r,e){return t.create(r).update(e)};for(var r=0;r<c.length;++r){var e=c[r];t[e]=B(e)}return t}(),h?module.exports=O:(e.md5=O,n&&define(function(){return O}))}();

 const digest=module.exports;

 const rawFetch=window.fetch;const cache=new Map();let route='',epoch=0,media=null,catalog=[],catalogKnown=false;const pending=new Set();
 const routeKey=()=>location.pathname+'?p='+(new URL(location.href).searchParams.get('p')||'1');
 const bvid=()=>location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||'';
 function emit(type,data){const message={type,data,page:location.pathname,route,epoch,mediaKey:media?.key||''},detail=JSON.stringify(message);const key=type==='play'?'play:'+data.language:/^subtitle-(body|error)$/.test(type)?type+':'+data.language:type;cache.set(key,detail);document.dispatchEvent(new CustomEvent('bili-dual-data',{detail}));}
 function updateRoute(){const next=routeKey();if(next!==route){route=next;epoch++;media=null;activeView=null;catalog=[];catalogKnown=false;cache.clear();emit('media-reset',{});}}
 let activeView=null;
 function setMedia(view){updateRoute();if(!view||view.bvid!==bvid())return;const part=Number(new URL(location.href).searchParams.get('p')||1),cid=String(view.pages?.find(p=>p.page===part)?.cid||((part===1)?view.cid:'')||'');if(!/^\d+$/.test(cid))return;activeView={key:routeKey(),view:{bvid:view.bvid,cid,rights:view.rights,pages:[{page:part,cid}]}};const next={bvid:view.bvid,aid:String(view.aid||''),cid,duration:Number(view.pages?.find(p=>p.page===part)?.duration||view.duration)||0,ownerId:/^\d+$/.test(String(view.owner?.mid||''))?String(view.owner.mid):'',key:view.bvid+':'+part+':'+cid};if(media?.key===next.key){if(next.ownerId&&media.ownerId!==next.ownerId){media.ownerId=next.ownerId;emit('media',media);}return;}epoch++;cache.clear();catalog=[];catalogKnown=false;media=next;emit('media',next);}
 function bootstrap(){updateRoute();const state=window.__INITIAL_STATE__;if(state?.videoData?.bvid===bvid())setMedia(state.videoData);}
 function context(){bootstrap();return {route,epoch,mediaKey:media?.key||'',page:location.pathname};}
 function isCurrent(c){updateRoute();return c.route===route&&c.epoch===epoch&&c.mediaKey===media?.key;}
 function matches(u){if(!media)return false;const cid=u.searchParams.get('cid'),bv=u.searchParams.get('bvid'),aid=u.searchParams.get('avid')||u.searchParams.get('aid');return cid===media.cid&&(!bv||bv===media.bvid)&&(!aid||aid===media.aid);}
// Android: recover a zero-filled YUV picture, not a merely green scene or network wait.
const rememberVideoVariants = (() => {
  if (!navigator.maxTouchPoints || Math.min(screen.width,screen.height) > 699 || top !== window || location.hostname !== 'www.bilibili.com')
    return () => {};
  const recent = new Map();
  const checks = new WeakMap();
  const attempted = new WeakSet();
  const cdn = r => {
    try {
      const url = new URL(r.baseUrl || r.base_url);
      if (url.protocol === 'https:' && /\.(?:bilivideo\.com|bilivideo\.cn|akamaized\.net)$/.test(url.hostname))
        return url.pathname.split('/').pop().match(/^(\d+)(?:_[a-z0-9]+)?-\d+-\d+\.m4s$/i)?.[1];
    } catch {}
  };
  function remember(payload) {
    const d = payload?.video_info || payload;
    if (!d || d.is_preview || d.drm_tech_type || payload.is_preview || payload.drm_tech_type) return;
    const rows = d.dash?.video;
    if (!Array.isArray(rows) || !rows.some(r => r?.codecid === 12 || r?.codecid === 13)) return;
    const id = cdn(rows[0]);
    if (!id || !rows.every(r => cdn(r) === id)) return;
    recent.delete(id);
    recent.set(id, rows.slice());
    if (recent.size > 3) recent.delete(recent.keys().next().value);
  }
  function replacements(info, rows) {
    for (const codec of [12, 13]) {
      const result = info.video.map(r => rows?.find(x =>
        x.id === r.id && x.width === r.width && x.height === r.height && x.codecid === codec &&
        cdn(x) === cdn(r) && /^(?:hvc1|hev1|av01)\./i.test(x.codecs) &&
        MediaSource.isTypeSupported('video/mp4; codecs="' + x.codecs + '"')));
      if (result.length && result.every(Boolean)) return result;
    }
  }
  // Some AVC-only titles repeatedly return a zero-filled YUV plane (RGB 0/135/0)
  // even after switching DASH resolutions. Ask for a public, single-file rendition
  // only after the same blank has been measured more than once on this source.
  async function recoverProgressive(v,a,current) {
    const {id,source,key,dash}=a;
    if (!current() || navigator.connection?.saveData || !(v.duration>1) || !Number.isFinite(v.duration) ||
        !source.video.some(r=>/^avc1\.640033$/i.test(r.codecs||'')) || !bvid()) return;
    const initial=window.__INITIAL_STATE__?.videoData;
    const part=Number(new URL(location.href).searchParams.get('p')||1);
    const info=initial?.bvid===bvid()?initial:typeof activeView!=='undefined'&&activeView?.key===key?activeView.view:null;
    const cid=info?.pages?.find(p=>Number(p.page)===part)?.cid || (part===1?info?.cid:null);
    if (info?.bvid!==bvid() || String(cid)!==id || info?.rights?.is_stein_gate || info?.rights?.is_drm) return;
    const quality=source.video.find(r=>r.width===v.videoWidth&&r.height===v.videoHeight)?.id;
    if (!quality || quality>80) return;
    const u=new URL('https://api.bilibili.com/x/player/playurl');
    u.search=new URLSearchParams({bvid:info.bvid,cid:id,qn:String(quality),fnver:'0',fnval:'1'});
    const res=await rawFetch(u.href,{credentials:'include',signal:AbortSignal.timeout(4500)});
    if (!res.ok || !current()) return;
    const reply=await res.json(),d=reply?.data;
    if (reply?.code!==0 || !d || d.is_preview || d.drm_tech_type || !/^mp4/i.test(d.format) ||
        (d.cid&&String(d.cid)!==id) || (d.bvid&&d.bvid!==info.bvid) ||
        !Array.isArray(d.durl) || d.durl.length!==1 || !d.durl[0]?.url ||
        !(d.quality>0&&d.quality<=quality) || !(Math.abs(d.timelength/1000-v.duration)<1.5)) return;
    const url=new URL(d.durl[0].url);
    if (url.protocol!=='https:' || url.username || url.password || url.port ||
        !/\.(?:bilivideo\.com|bilivideo\.cn|akamaized\.net)$/.test(url.hostname)) return;
    if (!current() || !blankFrame(v) || document.querySelector('[data-btr-mse-active="true"]')) return;
    const at=v.currentTime,rate=v.playbackRate,resume=!v.paused;
    if (!(at>=0&&v.duration-at>1) || (v.seeking&&Math.abs(at-a.at)>1)) return;
    // Retain the visible video element, controls, danmaku, volume and timeline.
    const owns=()=>v.isConnected&&v.src===url.href&&routeKey()===key&&window.player?.mediaElement?.()===v;
    const ready=()=>{
      if (!owns()) return;
      v.playbackRate=rate;
      if (at>0) v.currentTime=Math.min(at,Math.max(0,v.duration-.1));
      performance.mark('bili-video:green-mp4',{detail:d.quality});
    };
    const failed=()=>{
      if (!owns() || document.hidden || window.player?.__core?.()?.player!==dash) return;
      v.removeEventListener('loadedmetadata',ready);
      dash.setPlayAt(at);
      dash.switchSource({...source});
    };
    const clear=()=>{v.removeEventListener('error',failed);v.removeEventListener('loadedmetadata',ready);};
    v.addEventListener('loadedmetadata',ready,{once:true});
    v.addEventListener('error',failed,{once:true});
    v.addEventListener('loadeddata',clear,{once:true});
    v.src=url.href;
    if (resume) v.play().catch(()=>{});
    else v.pause();
  }
  async function recover(v, a, stallOnly=false) {
    const {id, source, dash, key, blob} = a;
    const current = () => !document.hidden && (!stallOnly || !v.paused) && !v.ended && !v.error &&
      v.isConnected && v.currentSrc === blob && routeKey() === key &&
      window.player?.mediaElement?.() === v && window.player?.__core?.()?.player === dash &&
      dash.getSource() === source && !v.mediaKeys;
    if (!current() || attempted.has(source)) return;
    if (document.querySelector('[data-btr-mse-active="true"]')) return;
    a.at = v.currentTime;
    if (!recent.has(id)) remember(window.__playinfo__?.data);
    let rows = replacements(source, recent.get(id));
    // A decoder stall without readable pixels must never initiate a fetch.
    if (stallOnly && !rows) return;
    attempted.add(source);
    const initial=window.__playinfo__?.data?.dash?.video;
    const avcOnly=initial?.length && initial.every(r=>r.codecid===7 && cdn(r)===id);
    if (!rows && avcOnly && !stallOnly) return recoverProgressive(v,a,current);
    if (!rows && !navigator.connection?.saveData) {
      // Some SPA transitions have already reduced the manifest to a single codec.
      // Re-read the public video page only on a confirmed fault; never run its scripts.
      const url = new URL('/video/' + bvid() + '/', location.origin);
      const part = new URL(location.href).searchParams.get('p');
      if (part && /^\d+$/.test(part)) url.searchParams.set('p',part);
      const res = await rawFetch(url.href, {
        credentials: 'same-origin', mode:'same-origin', signal: AbortSignal.timeout(4500)
      });
      if (!res.ok || !current()) return;
      const text = await res.text();
      const m = /window\.__playinfo__\s*=\s*(\{.*?\})\s*;?\s*<\/script>/.exec(text);
      if (!m) return;
      remember(JSON.parse(m[1]).data);
      rows = replacements(source, recent.get(id));
    }
    if (!rows && !stallOnly) return recoverProgressive(v,a,current);
    if (!rows || !current()) return;
    // Same DASH instance, audio, QN ladder, time and video node. No storage write,
    // no reload, no second player, no forced play after the user hits pause.
    if (v.seeking && Math.abs(v.currentTime - a.at) > 1) return;
    const at = v.currentTime, resume = !v.paused;
    if (!Number.isFinite(at) || !(v.duration - at > 1)) return;
    dash.setPlayAt(at);
    dash.switchSource({...source, video:rows});
    // Native DASH detaches the media source synchronously, resetting paused.
    // Resume in this task only; a later pause must never trigger an autoplay.
    if (resume && v.paused && !document.hidden && v.isConnected && routeKey() === key &&
        window.player?.mediaElement?.() === v) v.play().catch(() => {});
    performance.mark(stallOnly ? 'bili-video:avc-buffered-stall' : 'bili-video:green-recovery');
  }
  function blankFrame(v) {
    // During a failed seek Chrome can keep the last decoded green frame
    // readable even in HAVE_METADATA. An empty (transparent) canvas is not green.
    if (!v.videoWidth || (v.readyState < 2 && !(v.readyState===1 && v.seeking))) return null;
    const cv = document.createElement('canvas');
    cv.width = 16;
    cv.height = 9;
    const ctx = cv.getContext('2d', {willReadFrequently:true});
    try { ctx.drawImage(v, 0, 0, 16, 9); } catch { return null; }
    const pixels = ctx.getImageData(0, 0, 16, 9).data;
    let green = 0;
    for (let i=0; i<pixels.length; i+=4) {
      if (pixels[i] <= 1 && Math.abs(pixels[i+1]-135) <= 2 &&
          pixels[i+2] <= 1 && pixels[i+3] === 255) green++;
    }
    return green >= 140;
  }
  // Keep the unfiltered variants for this CID even if the page later
  // overwrites __playinfo__ with the selected AVC-only manifest.
  if (typeof biliStartCodec === 'function') biliStartCodec.retain = remember;

  function inspectPicture(e) {
    const v = e.target;
    if (!(v instanceof HTMLVideoElement) || document.hidden || (v.paused && !['seeking','seeked','pause'].includes(e.type)) || v.ended ||
        !bvid() || v.error || v.mediaKeys || !v.currentSrc.startsWith('blob:')) return;
    try {
      const core = window.player?.__core?.();
      const dash = core?.player;
      if (core?.video !== v || !dash?.getSource || !dash.setPlayAt || !dash.switchSource) return;
      const source = dash.getSource();
      if (!source?.video?.length || source.drm_tech_type || source.is_preview ||
          !source.video.every(r => r.codecid === 7 && !r.drm_tech_type && !r.is_preview)) return;
      const old = checks.get(v);
      const blob = v.currentSrc, key = routeKey();
      // Route changed first; wait for the new DASH source, not a late stall from the old one.
      if (old?.blob === blob && old.key !== key && old.source === source) return;
      const same = old?.blob === blob && old.key === key && old.source === source && old.dash === dash;
      if (same && old.running) return;
      if (same && !['playing','seeked','waiting','stalled','seeking','pause'].includes(e.type)) return;
      const id = cdn(source.video[0]);
      if (!id || attempted.has(source) || !source.video.every(r => cdn(r) === id) ||
          document.querySelector('[data-btr-mse-active="true"]')) return;
      const risk = source.video.some(r => /^avc1\.640033$/i.test(r.codecs || ''));
      const a = {id,source,dash,blob,key,running:true};
      checks.set(v,a);
      let seen=0, lastFrames=-1, probe=null, delayIndex=0, timer, callback;
      // A small bounded set of checks after startup/seek, not a sampling loop
      // for the duration of the video. No reading frames in the background.
      const gaps = risk ? [320,700,1300,2200,2100] : [320];
      function valid() {
        return checks.get(v) === a && a.running && !attempted.has(source) && v.isConnected &&
          !document.hidden && (risk || !v.paused) && !v.ended && !v.error && !v.mediaKeys &&
          v.currentSrc === blob && key === routeKey() && dash.getSource() === source;
      }
      function finish() {
        a.running = false;
        if (timer != null && typeof clearTimeout === 'function') clearTimeout(timer);
        if (callback != null) v.cancelVideoFrameCallback?.(callback);
      }
      function switchOnce(stall) {
        finish();
        void recover(v,a,stall).catch(()=>{});
      }
      function stalled(frames) {
        if (!risk || v.paused || v.readyState !== 1 || !v.seeking || !(v.playbackRate>0) ||
            !(frames>0) || !v.buffered || !(v.videoWidth>0)) return false;
        for(let i=0;i<v.buffered.length;i++){
          if (v.buffered.start(i)<=v.currentTime && v.buffered.end(i)-v.currentTime>=3) return true;
        }
        return false;
      }
      function sample(extra=false) {
        try {
          if (!valid()) return finish();
          const frames = v.webkitDecodedFrameCount ?? v.getVideoPlaybackQuality().totalVideoFrames;
          const bad = blankFrame(v);
          if (bad === true) {
            seen++;
            if (seen >= 3 || (seen === 2 && frames === lastFrames)) return switchOnce(false);
          } else if (bad === false) seen=0;
          lastFrames=frames;
          if (stalled(frames)) {
            // A paused clock alone, slow network, unbuffered target or an
            // advancing decoder is not the observed 4.17s failure.
            const now=performance.now();
            if (!probe || frames!==probe.frames || Math.abs(v.currentTime-probe.t)>.05)
              probe={at:now,t:v.currentTime,frames};
            else if (now-probe.at >= (seen ? 520 : 2200)) return switchOnce(!seen);
          } else probe=null;
          if (extra && !seen && !probe) return;
          if (timer != null && typeof clearTimeout === 'function') clearTimeout(timer);
          const next = gaps[delayIndex++];
          if (next == null && !seen && !probe) return finish();
          if (delayIndex > gaps.length+5) return finish();
          timer = setTimeout(()=>sample(), seen ? 180 : probe ? 500 : next);
        } catch { finish(); }
      }
      sample();
      if (risk && a.running && typeof v.requestVideoFrameCallback==='function') {
        let count=0;
        const nextFrame=()=>{
          if (!a.running || ++count>12) return;
          if (count===6 || count===10) sample(true);
          if (a.running && count<12) callback=v.requestVideoFrameCallback(nextFrame);
        };
        callback=v.requestVideoFrameCallback(nextFrame);
      }
    } catch {}
  }
  for (const ev of ['loadeddata','playing','canplay','seeked','waiting','stalled','seeking','pause'])
    document.addEventListener(ev, inspectPicture, true);
  return remember;
})();

 function inspect(url,json,c){try{updateRoute();const u=new URL(url,location.href);if(!/(^|\.)bilibili\.com$/.test(u.hostname))return;const d=json?.data;if(!d||json.code!==0)return;
 if(/playurl/.test(u.pathname)){globalThis.BiliNativeWarmCache?.authorize(u,json);rememberVideoVariants(d);}
 if(u.origin==='https://api.bilibili.com'&&/^\/x\/web-interface\/(wbi\/)?view\/detail$/.test(u.pathname)&&d.View?.bvid===bvid()&&Array.isArray(d.Related))offerRelated?.(d.View,d.Related);
 if(u.hostname==='api.bilibili.com'&&d.View?.bvid===bvid()&&Array.isArray(d.Related)&&d.Related.length)
  document.dispatchEvent(new CustomEvent('bili-current-related',{detail:{bv:d.View.bvid,items:d.Related.slice(0,2)}}));
 if(c.route!==route)return;
 if(/\/web-interface\/(wbi\/)?view(\/detail)?$/.test(u.pathname)){const view=d.View||d;if(view.bvid===bvid())setMedia(view);return;}
 if(!isCurrent(c)||!matches(u))return;
 if(/playurl/.test(u.pathname)){
  const data=d.video_info||d,startup=globalThis.BiliVideoStartup;
  globalThis.BiliDirectMedia?.notePreview?.(d);
  if(startup?.waiting()&&!u.searchParams.has('cur_language'))startup.warmMedia(json);
  if(data.dash?.audio?.length)emit('play',{language:data.cur_language||'',production:data.cur_production_type||0,duration:data.timelength,audio:data.dash.audio.map(a=>({id:a.id,url:a.baseUrl||a.base_url,codecs:a.codecs,bandwidth:a.bandwidth}))});
  if(data.language?.support)emit('languages',data.language.items.map(x=>({lang:x.lang,title:x.title,production:x.production_type})));
 }
 if(Array.isArray(d.subtitle?.subtitles)){catalogKnown=true;const incoming=d.subtitle.subtitles.map(s=>({language:s.lan,label:s.lan_doc,url:s.subtitle_url}));const byLanguage=new Map(catalog.map(s=>[s.language,s]));for(const s of incoming)byLanguage.set(s.language,s);catalog=[...byLanguage.values()];emit('subtitles',catalog);}
 }catch{}}
 const observedRequest=url=>typeof url==='string'&&/\/(?:player\/(?:wbi\/)?(?:v2|playurl)|web-interface\/(?:wbi\/)?view(?:\/detail)?)(?:\?|$)/.test(url);
 window.fetch=function(...args){const input=args[0],url=input instanceof URL?input.href:typeof input==='string'?input:input?.url;if(!observedRequest(url))return rawFetch.apply(this,args);const c=context();return rawFetch.apply(this,args).then(result=>{result.clone().json().then(j=>inspect(url,j,c)).catch(()=>{});return result;});};
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send,requests=new WeakMap();XMLHttpRequest.prototype.open=function(method,url,...rest){requests.set(this,{url:String(url)});return open.call(this,method,url,...rest);};XMLHttpRequest.prototype.send=function(...args){const req=requests.get(this),c=observedRequest(req?.url)?context():null;if(c)this.addEventListener('load',()=>{try{inspect(req.url,this.responseType==='json'?this.response:JSON.parse(this.responseText),c);}catch{}},{once:true});return send.apply(this,args);};
 document.addEventListener('bili-dual-ready',()=>{bootstrap();for(const detail of cache.values())document.dispatchEvent(new CustomEvent('bili-dual-data',{detail}));});
 document.addEventListener('DOMContentLoaded',()=>{bootstrap();if(!media)return;const data=window.__playinfo__?.data;if(!data)return;const audio=data.dash?.audio||[];const ownsAudio=audio.length&&audio.every(a=>{try{return new URL(a.baseUrl||a.base_url).pathname.includes('/'+media.cid+'/');}catch{return false;}});if(ownsAudio){const u='https://api.bilibili.com/x/player/wbi/playurl?cid='+media.cid+'&bvid='+media.bvid;inspect(u,{code:0,data},context());}},{once:true});
 document.addEventListener('bili-dual-load-subtitle',async e=>{let request;try{request=JSON.parse(e.detail);}catch{return;}const c=context();if(request.page!==location.pathname||!media)return;const item=catalog.find(x=>x.language===request.language);if(!item?.url)return;let u;try{u=new URL(item.url,location.href);if(u.protocol!=='https:'||!/(^|\.)hdslb\.com$/.test(u.hostname))return;}catch{return;}const key=c.mediaKey+'|'+item.language;if(pending.has(key))return;pending.add(key);try{const res=await rawFetch(u.href,{credentials:'omit'});if(!res.ok)throw Error('HTTP '+res.status);const j=await res.json();if(!isCurrent(c))return;if(!Array.isArray(j.body))throw Error('字幕格式不支持');emit('subtitle-body',{language:item.language,body:j.body});}catch(e){if(isCurrent(c))emit('subtitle-error',{language:item.language,message:e.message});}finally{pending.delete(key);}});
  // Direct official playurl requests; signing matches the current Bilibili player.
 let signingKey=null,signingTime=0,keyPromise=null;const directPending=new Map();
 const signingCache='bili-official-signing-key';
 const freshKey=(key,at)=>{
  const age=Date.now()-at;
  return typeof key==='string'&&/^[a-z0-9]{32}$/i.test(key)&&Number.isSafeInteger(at)&&age>=0&&age<300000;
 };
 async function loadOfficialKey(){
  const res=await rawFetch('https://api.bilibili.com/x/web-interface/nav',{credentials:'include',signal:AbortSignal.timeout(2500),priority:'low'});
  const {data}=await res.json(),images=data?.wbi_img;
  if(!images)throw Error('未取得官方请求签名');
  const stem=url=>new URL(url).pathname.split('/').pop().split('.')[0];
  const input=stem(images.img_url)+stem(images.sub_url);
  const order=[46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];
  signingKey=order.map(i=>input[i]||'').join('').slice(0,32);
  signingTime=Date.now();
  if(!freshKey(signingKey,signingTime))throw Error('官方请求签名格式错误');
  try{sessionStorage.setItem(signingCache,JSON.stringify([signingKey,signingTime]));}catch{}
  return signingKey;
 }
 async function officialKey(){
  if(freshKey(signingKey,signingTime))return signingKey;
  if(!keyPromise){
   try{
    const saved=JSON.parse(sessionStorage.getItem(signingCache));
    if(freshKey(saved?.[0],saved?.[1])){
     [signingKey,signingTime]=saved;
     return signingKey;
    }
   }catch{}
   keyPromise=loadOfficialKey().finally(()=>{keyPromise=null;});
  }
  return keyPromise;
 }
 window.__biliSignCommentUrl??=async function(url){const u=new URL(url);if(u.origin!=='https://api.bilibili.com'||!/^\/x\/v2\/reply\/wbi\/(main|reply)$/.test(u.pathname))throw Error('Invalid comment URL');u.searchParams.delete('w_rid');u.searchParams.set('wts',String(Math.floor(Date.now()/1000)));const query=[...u.searchParams.keys()].sort().map(k=>encodeURIComponent(k)+'='+encodeURIComponent(u.searchParams.get(k).replace(/[!'()*]/g,''))).join('&');return u.origin+u.pathname+'?'+query+'&w_rid='+digest(query+await officialKey());};
 async function directAudio(language,c){const id=c.mediaKey+'|'+language;if(directPending.has(id))return directPending.get(id);const job=(async()=>{try{const current={...media};const key=await officialKey();if(!isCurrent(c))return;const params={bvid:current.bvid,cid:current.cid,avid:current.aid,qn:80,fnver:0,fnval:4048,fourk:1,from_client:'BROWSER',is_main_page:true,web_location:1315873,wts:Math.round(Date.now()/1000)};if(language){params.cur_language=language;params.cur_production_type=2;}const query=Object.keys(params).sort().map(k=>encodeURIComponent(k)+'='+encodeURIComponent(params[k])).join('&'),url='https://api.bilibili.com/x/player/wbi/playurl?'+query+'&w_rid='+digest(query+key);const response=await rawFetch(url,{credentials:'include',signal:AbortSignal.timeout(4500)}),json=await response.json();if(!isCurrent(c))return;const d=json.data;if(json.code!==0||!d?.dash?.audio?.length)throw Error(json.message||'未取得可用音轨');if((d.cur_language||'')!==language)throw Error('官方返回的语言与所选语言不符');inspect(url,json,c);}catch(e){if(isCurrent(c))emit('audio-request-error',{language:language||'original',message:e.message});}})();directPending.set(id,job);try{await job;}finally{directPending.delete(id);}}
 document.addEventListener('bili-dual-request-audio',e=>{let r;try{r=JSON.parse(e.detail);}catch{return;}const c=context();if(!media||r.mediaKey!==media.key||r.route!==route)return;for(const language of [...new Set(r.languages||[])])if(typeof language==='string'&&/^(original|[a-z]{2,3}(-[A-Za-z]{2,8})?)$/.test(language))directAudio(language==='original'?'':language,c);});

 const recoveryAttempts=new Map();let recoveryBusy=false;
 async function recoverSubtitles(){
  if(recoveryBusy||!bvid())return;
  bootstrap();
  const identity=route+'|'+(media?.key||'view'),state=recoveryAttempts.get(identity)||{count:0,time:0};
  if(state.count>=3||Date.now()-state.time<2500)return;
  const nativeLanguages=[...document.querySelectorAll('.bpx-player-ctrl-subtitle-language-item[data-lan]')];
  const complete=catalogKnown&&nativeLanguages.every(el=>catalog.some(s=>s.language===el.dataset.lan));
  if(complete&&media?.ownerId)return;
  recoveryAttempts.set(identity,{count:state.count+1,time:Date.now()});
  if(recoveryAttempts.size>40)recoveryAttempts.delete(recoveryAttempts.keys().next().value);
  recoveryBusy=true;
  try{
   if(!media?.ownerId){const c=context(),u='https://api.bilibili.com/x/web-interface/view?bvid='+bvid();const r=await rawFetch(u,{credentials:'include',signal:AbortSignal.timeout(5000)});inspect(u,await r.json(),c);}
   if(!media||complete)return;
   const c=context(),params={bvid:media.bvid,aid:media.aid,cid:media.cid,web_location:1315873,wts:Math.floor(Date.now()/1000),'x-bili-device-req-json':JSON.stringify({platform:'web',device:'pc',mobi_app:'web_i'}),'x-bili-locale-json':JSON.stringify({c_locale:{language:'zh',script:'Hans'},always_translate:false})},query=Object.keys(params).sort().map(k=>encodeURIComponent(k)+'='+encodeURIComponent(params[k].toString().replace(/[!'()*]/g,''))).join('&'),u='https://api.bilibili.com/x/player/wbi/v2?'+query+'&w_rid='+digest(query+await officialKey());
   if(!isCurrent(c))return;
   const r=await rawFetch(u,{credentials:'include',signal:AbortSignal.timeout(5000)});
   inspect(u,await r.json(),c);
  }catch{}finally{recoveryBusy=false;}
 }
 if(document.documentElement.dataset.mobileAppPage!=='home'){
  const mobile=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=699;
  let canRecover=!mobile;
  if(mobile){
   document.addEventListener('loadeddata',event=>{
    if(event.target.matches?.('.player-wrap video'))canRecover=true;
   },true);
   document.addEventListener('bili-panel-open',()=>{canRecover=true;recoverSubtitles();});
   setTimeout(()=>{canRecover=true;},18000);
  }
  setInterval(()=>{if(canRecover&&!document.hidden&&bvid())recoverSubtitles();},1200);
 }
 bootstrap();
})();

;
// MAIN-world API adapter. Auth tokens remain here and never cross the page event bridge.
(()=>{
 const requestFetch=window.fetch.bind(window),inflight=new Set();
 const route=()=>location.pathname+location.search;
 const video=()=>location.pathname.match(/\/video\/(BV[\w]+)/)?.[1]||globalThis.BiliWatchLaterRoute?.videoId()||'';
 const cookie=name=>{const value=document.cookie.split('; ').find(x=>x.startsWith(name+'='));return value?decodeURIComponent(value.slice(name.length+1)):'';};
 async function json(url,options={}){const response=await requestFetch(url,{credentials:'include',signal:AbortSignal.timeout(8000),...options});if(!response.ok)throw Error('请求失败，请稍后重试');const body=await response.json();if(body.code!==0)throw Error(body.code===-101?'请先登录 B站':String(body.message||'B站暂未完成请求'));return body.data;}
 function cardMatches(key,bvid){
  if(typeof key!=='string')return false;
  const controls=document.getElementById(key)||['bili-mobile-app','bili-mobile-me']
   .map(id=>document.getElementById(id)?.shadowRoot?.getElementById(key)).find(Boolean);
  if(!controls||controls.dataset.biliCardActions!==bvid)return false;
  const card=controls.closest('[data-bili-home-card],.bili-video-card,.video-page-card-small,a.card,a.video-row');
  const href=card?.href||card?.querySelector('a[href*="/video/"]')?.href;
  if(!href)return false;
  const url=new URL(href,location.href);
  return url.origin===location.origin&&url.pathname.match(/\/video\/(BV[\w]+)(?:\/|$)/)?.[1]===bvid;
 }
 function valid(r){
  return r.route===route()&&(r.cardKey?cardMatches(r.cardKey,r.bvid):r.bvid===video());
 }
 async function videoData(r){
  let state=window.__INITIAL_STATE__?.videoData;
  if(r.cardKey||state?.bvid!==r.bvid||!state.aid)state=await json('https://api.bilibili.com/x/web-interface/view?bvid='+encodeURIComponent(r.bvid));
  if(!valid(r)||state?.bvid!==r.bvid||!/^\d+$/.test(String(state.aid)))throw Error('视频已切换，请重新选择');
  return state;
 }
 async function blockUploader(r){
  const state=await videoData(r);
  const fid=String(state.owner?.mid||''),csrf=cookie('bili_jct');
  if(!csrf)throw Error('请先登录 B站');
  if(!/^[1-9]\d*$/.test(fid))throw Error('无法确认这张卡片的 UP 主');
  if(!valid(r))throw Error('视频已切换，请重新选择');
  await json('https://api.bilibili.com/x/relation/modify',{
   method:'POST',
   body:new URLSearchParams({fid,act:'5',re_src:'11',gaia_source:'web_main',extend_content:JSON.stringify({entity:'user',entity_id:fid}),csrf})
  });
  return {mid:fid,name:String(state.owner?.name||'此 UP 主')};
 }
 async function folders(r){
  const account=await json('https://api.bilibili.com/x/web-interface/nav');if(!account?.isLogin||!account.mid)throw Error('请先登录 B站');
  const state=await videoData(r);
  const oid=!r.cardKey&&globalThis.BiliWatchLaterRoute?.matches()?new URLSearchParams(location.search).get('oid'):null;
  if(oid&&oid!==String(state.aid))throw Error('视频尚未切换完成，请重试');
  const query=new URLSearchParams({up_mid:String(account.mid),type:'2',rid:String(state.aid)});
  const data=await json('https://api.bilibili.com/x/v3/fav/folder/created/list-all?'+query);
  if(!valid(r))throw Error('视频已切换，请重新选择');
  return {mid:String(account.mid),aid:String(state.aid),folders:(data?.list||[]).filter(f=>/^\d+$/.test(String(f.id))).map(f=>({id:String(f.id),title:String(f.title||'未命名收藏夹'),saved:f.fav_state===1,isDefault:Number.isFinite(f.attr)?(f.attr&2)===0:f.title==='默认收藏夹',mediaCount:Number(f.media_count)||0}))};
 }
 document.addEventListener('bili-gesture-request',async event=>{
  let r;try{r=JSON.parse(event.detail);}catch{return;}
  if(!r||typeof r.id!=='string'||r.id.length>100||!['folders','add','remove','create-folder','block'].includes(r.action)||(r.action==='block'&&!r.cardKey)||(r.action==='create-folder'&&r.cardKey)||!valid(r)||!r.bvid)return;
  const key=r.action+':'+r.bvid+':'+(r.action==='folders'?r.cardKey||'':'')+':'+(r.folderId||'');
  const reply=(ok,data,message)=>document.dispatchEvent(new CustomEvent('bili-gesture-result',{detail:JSON.stringify({id:r.id,bvid:r.bvid,route:r.route,ok,data,message})}));
  if(inflight.has(key)){reply(false,null,'正在处理，请稍候');return;}inflight.add(key);
  try{
   if(r.action==='block'){reply(true,await blockUploader(r));return;}
   if(r.action==='create-folder'){const title=String(r.title||'').trim();if(!title||title.length>20)throw Error('收藏夹名称需要 1～20 个字符');const csrf=cookie('bili_jct');if(!csrf)throw Error('请先登录 B站');const account=await json('https://api.bilibili.com/x/web-interface/nav');if(!account?.isLogin)throw Error('请先登录 B站');if(r.mid&&String(account.mid)!==String(r.mid))throw Error('账号已切换，请刷新收藏夹');if(!valid(r))throw Error('视频已切换，请重新选择');const created=await json('https://api.bilibili.com/x/v3/fav/folder/add',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({title,intro:'',privacy:r.private===false?'0':'1',csrf})});reply(true,{id:String(created.id),title});return;}
   const data=await folders(r);
   if(r.action==='folders'){reply(true,data);return;}
   const folder=data.folders.find(f=>f.id===r.folderId);if(!folder)throw Error('收藏夹已不可用，请刷新列表');
   if(r.action==='remove'){if(!folder.saved){reply(true,{id:folder.id,title:folder.title,saved:false,already:true});return;}const csrf=cookie('bili_jct');if(!csrf)throw Error('登录状态已失效，请重新登录 B站');if(!valid(r))throw Error('视频已切换，请重新选择');await json('https://api.bilibili.com/x/v3/fav/resource/deal',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({rid:data.aid,type:'2',add_media_ids:'',del_media_ids:folder.id,csrf})});reply(true,{id:folder.id,title:folder.title,saved:false,already:false});return;}
   const targets=[folder];
   if(r.autoDefault!==false){const extra=r.defaultFolderId?data.folders.find(f=>f.id===r.defaultFolderId):data.folders.find(f=>f.isDefault);if(!extra)throw Error('未找到默认收藏夹，请在轮盘设置中选择');if(extra.id!==folder.id)targets.push(extra);}
   const pending=targets.filter(f=>!f.saved),result={id:folder.id,title:folder.title,saved:true,savedIds:targets.map(f=>f.id),savedTitles:targets.map(f=>f.title),already:pending.length===0};
   if(!pending.length){reply(true,result);return;}
   const csrf=cookie('bili_jct');if(!csrf)throw Error('登录状态已失效，请重新登录 B站');
   if(!valid(r))throw Error('视频已切换，请重新选择');
   await json('https://api.bilibili.com/x/v3/fav/resource/deal',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({rid:data.aid,type:'2',add_media_ids:pending.map(f=>f.id).join(','),del_media_ids:'',csrf})});
   reply(true,result);
  }catch(error){reply(false,null,error.message);}finally{inflight.delete(key);}
 });
})();

;
(()=>{
 function routeKey(){
  const query=new URLSearchParams(location.search),identity=new URLSearchParams();
  for(const key of ['p','bvid','oid','cid'])if(query.has(key))identity.set(key,query.get(key));
  return location.pathname+(identity.size?'?'+identity:'');
 }
 const rawFetch=window.fetch,languages=['zh','en','ja'],segments=new Map(),nativeSegments=new Map(),inflight=new Map(),completed=new Map(),queued=new Map();
 const danmakuRequest=/\/x\/v2\/dm\/(?:web\/view|(?:wbi\/)?web\/seg\.so)(?:[?#]|$)/;
 let enabled=false,generation=0,route=routeKey(),video=null,expectedOid='',plannedWindow='',controller=new AbortController();
 function fields(bytes){let i=0;const out=[];function read(){let x=0n,shift=0n,b;do{if(i>=bytes.length||shift>70n)throw Error('invalid protobuf');b=bytes[i++];x|=BigInt(b&127)<<shift;shift+=7n;}while(b&128);return x;}while(i<bytes.length){const tag=Number(read()),field=tag>>>3,wire=tag&7;if(!field)throw Error('invalid protobuf');if(wire===0)out.push([field,read()]);else if(wire===2){const n=Number(read());if(n<0||i+n>bytes.length)throw Error('invalid protobuf');out.push([field,bytes.subarray(i,i+n)]);i+=n;}else if(wire===1)i+=8;else if(wire===5)i+=4;else throw Error('invalid protobuf');}return out;}
 function decode(buffer){const decoder=new TextDecoder(),result=new Map();for(const [field,data] of fields(new Uint8Array(buffer))){if(field!==1||!(data instanceof Uint8Array))continue;let id='',text='';for(const [key,value] of fields(data)){if(key===1&&typeof value==='bigint'&&!id)id=value.toString();if(key===12&&value instanceof Uint8Array)id=decoder.decode(value);if(key===7&&value instanceof Uint8Array)text=decoder.decode(value);}if(id&&text)result.set(id,text);}return result;}
 function emit(payload){document.dispatchEvent(new CustomEvent('bili-danmaku-official-result',{detail:JSON.stringify(payload)}));}
 function cleanRoute(){
  const next=routeKey();
  if(next===route)return;
  route=next;segments.clear();nativeSegments.clear();video=null;expectedOid='';resetRequests();
 }
 function resetRequests(){
  controller.abort();controller=new AbortController();
  generation++;plannedWindow='';queued.clear();inflight.clear();completed.clear();
 }
 function segmentKey(url){
  return ['oid','segment_index','ps','pe'].map(name=>url.searchParams.get(name)).join(':');
 }
 function enqueue(url,priority){
  const key=segmentKey(url);
  if(inflight.has(key)||completed.get(key)?.size===languages.length)return;
  queued.set(key,{url,priority:priority||queued.get(key)?.priority});
 }
 function pump(){
  if(!enabled||document.hidden||globalThis.BiliVideoStartup?.waiting())return;
  while(!inflight.size&&queued.size){
   const [key,{url}]=[...queued].find(([,entry])=>entry.priority)||queued.entries().next().value;
   queued.delete(key);
   load(key,url);
  }
 }
 function resume(){
  if(!enabled||document.hidden||globalThis.BiliVideoStartup?.waiting())return;
  cleanRoute();
  for(const entry of nativeSegments.values())publishNative(entry);
  pump();
 }
 document.addEventListener('bili-video-playback-ready',resume);
 document.addEventListener('visibilitychange',resume);
 function prefetch(time){
  if(!enabled||!video?.duration)return;
  time??=document.querySelector('#bilibili-player video,.bpx-player-container video')?.currentTime||0;
  if(!Number.isFinite(time))return;
  const split=video.splitFirstSegment&&video.duration>120;
  const current=time<120&&split?0:time<360&&split?120:Math.floor(time/360)*360;
  const next=split&&current===0?120:(Math.floor(time/360)+1)*360;
  const readAhead=next<video.duration&&next-time<=30;
  const key=[current,readAhead,split].join(':');
  if(plannedWindow===key)return;
  plannedWindow=key;
  const total=Math.min(288,Math.ceil(video.duration/360));
  const template=new URL(video.url);
  template.searchParams.delete('ps');
  template.searchParams.delete('pe');
  template.searchParams.delete('pull_mode');
  template.searchParams.delete('duration');
  template.searchParams.delete('without_subtitle');
  function windowAt(position,priority){
   const index=Math.min(total,Math.floor(position/360)+1);
   const url=new URL(template);
   const params=url.searchParams;
   params.set('segment_index',String(index));
   if(index===1&&split){
    const first=position<120;
    params.set('pull_mode','1');
    params.set('ps',first?'0':'120000');
    params.set('pe',first?'120000':'360000');
   }
   enqueue(url,priority);
  }
  windowAt(current,true);
  // Read ahead only when the next playback window is close.
  if(readAhead)windowAt(next,false);
 }
 function remember(url){
  try{
   cleanRoute();
   const u=new URL(url,location.href);
   if(u.hostname!=='api.bilibili.com')return;
   const oid=u.searchParams.get('oid');
   if(!/^\d+$/.test(oid||'')||(expectedOid&&expectedOid!==oid)||(video&&video.oid!==oid))return;
   const view=u.pathname==='/x/v2/dm/web/view';
   const segment=/^\/x\/v2\/dm\/(?:wbi\/)?web\/seg\.so$/.test(u.pathname);
   if(!view&&!segment)return;
   if(!video)video={oid};
   if(view){
    const duration=Number(u.searchParams.get('duration'));
    if(duration>0){video.duration=duration;video.url=u;}
   }else{
    if(u.searchParams.get('pull_mode')==='1'&&u.searchParams.get('ps')==='0'&&u.searchParams.get('pe')==='120000')video.splitFirstSegment=true;
    segments.set(segmentKey(u),u);
    if(segments.size>24)segments.delete(segments.keys().next().value);
    if(enabled)enqueue(u,true);
   }
   prefetch();
   pump();
   return segment?u:null;
  }catch{}
 }
 async function readSegment(url,language,signal){
  const u=new URL(url);
  u.pathname='/x/v2/dm/web/seg.so';
  u.searchParams.delete('w_rid');
  u.searchParams.delete('wts');
  u.searchParams.set('x-bili-locale-json',JSON.stringify({c_locale:{language,...(language==='zh'?{script:'Hans'}:{})},always_translate:language!=='zh'}));
  const res=await rawFetch(u.href,{credentials:'include',priority:'low',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
  if(!res.ok)throw Error('B站弹幕接口 HTTP '+res.status);
  return decode(await res.arrayBuffer());
 }
 function localeOf(url){
  try{
   const language=JSON.parse(url.searchParams.get('x-bili-locale-json')||'{}').c_locale?.language;
   if(languages.includes(language))return language;
  }catch{}
  return location.pathname.match(/^\/(ja|en)(?=\/)/)?.[1]||'zh';
 }
 function publish(url,language,items,native=false){
  emit({ok:true,route,key:segmentKey(url),native,rows:[...items]
   .filter(([,text])=>text.trim()).map(([id,text])=>({id,[language]:text.trim()}))});
 }
 function finishedLanguages(key){
  let finished=completed.get(key);
  if(!finished){
   completed.set(key,finished=new Set());
   if(completed.size>24)completed.delete(completed.keys().next().value);
  }
  return finished;
 }
 function publishNative(entry){
  const key=segmentKey(entry.url);
  if(!enabled||document.hidden||globalThis.BiliVideoStartup?.waiting()||
     entry.published===generation)return;
  try{
   if(!entry.items)entry.items=decode(entry.buffer);
   entry.buffer=null;
   publish(entry.url,entry.language,entry.items,true);
   entry.published=generation;
   finishedLanguages(key).add(entry.language);
  }catch{nativeSegments.delete(key);}
 }
 async function load(key,url){
  if(inflight.has(key)||completed.get(key)?.size===languages.length)return;
  const current=generation;
  inflight.set(key,current);
  const signal=controller.signal;
  try{
   const native=nativeSegments.get(key);
   if(native)publishNative(native);
   const finished=finishedLanguages(key);
   await Promise.all(languages.filter(language=>!finished.has(language)).map(async language=>{
    const items=await readSegment(url,language,signal).catch(()=>null);
    cleanRoute();
    if(current!==generation||!enabled||!items||finished.has(language))return;
    publish(url,language,items);
    finished.add(language);
   }));
  }finally{
   if(inflight.get(key)===current){inflight.delete(key);pump();}
  }
 }
 function readNative(url,buffer,requestRoute){
  cleanRoute();
  if(route!==requestRoute||video?.oid!==url.searchParams.get('oid'))return;
  const key=segmentKey(url);
  const entry={url,buffer,language:localeOf(url)};
  nativeSegments.set(key,entry);
  if(nativeSegments.size>8)nativeSegments.delete(nativeSegments.keys().next().value);
  publishNative(entry);
 }
 document.addEventListener('bili-dual-data',event=>{
  let message;
  try{message=JSON.parse(event.detail);}catch{return;}
  if(message.type!=='media'||message.page!==location.pathname)return;
  cleanRoute();
  const {cid,aid,duration}=message.data||{};
  if(!/^\d+$/.test(cid||''))return;
  expectedOid=cid;
  if(video&&video.oid!==cid){
   segments.clear();nativeSegments.clear();video=null;resetRequests();
   document.dispatchEvent(new Event('bili-danmaku-official-reset'));
  }
  if(!video?.duration&&duration>0&&/^\d+$/.test(aid||'')){
   const url=new URL('https://api.bilibili.com/x/v2/dm/web/view');
   url.search=new URLSearchParams({type:'1',oid:cid,pid:aid,duration:String(duration),web_location:'1315873'});
   remember(url.href);
  }
 });
 document.addEventListener('bili-danmaku-official-toggle',e=>{
  cleanRoute();
  const next=e.detail==='on';
  if(next!==enabled){enabled=next;resetRequests();}
  if(enabled){
   if(next)for(const entry of nativeSegments.values())publishNative(entry);
   if(video?.duration)prefetch();
   else for(const url of segments.values())enqueue(url,true);
   pump();
  }
 });
 function playbackMoved(event){
  const element=event.target;
  if(!enabled||!video?.duration||!(element instanceof HTMLVideoElement)||
     !element.closest('#bilibili-player,.bpx-player-container'))return;
  cleanRoute();
  if(event.type==='seeking'){queued.clear();plannedWindow='';}
  prefetch(element.currentTime);
  pump();
 }
 document.addEventListener('timeupdate',playbackMoved,true);
 document.addEventListener('seeking',playbackMoved,true);
 window.fetch=function(...args){
  const input=args[0],path=typeof input==='string'?input:input?.url||input?.href;
  if(!danmakuRequest.test(path))return rawFetch.apply(this,args);
  const url=remember(path);
  const requestRoute=route;
  return rawFetch.apply(this,args).then(response=>{
   if(url&&response.ok)response.clone().arrayBuffer().then(buffer=>readNative(url,buffer,requestRoute)).catch(()=>{});
   return response;
  });
 };
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send,urls=new WeakMap();
 XMLHttpRequest.prototype.open=function(method,url,...rest){
  const path=String(url);
  if(danmakuRequest.test(path))urls.set(this,path);
  else urls.delete(this);
  return open.call(this,method,url,...rest);
 };
 XMLHttpRequest.prototype.send=function(...args){
  const path=urls.get(this);
  if(!path)return send.apply(this,args);
  const url=remember(path),requestRoute=route;
  if(url)this.addEventListener('load',()=>{
   if(this.status===200&&this.response instanceof ArrayBuffer)readNative(url,this.response,requestRoute);
  },{once:true});
  return send.apply(this,args);
 };
})();

;
(() => {
  const video = /^\/video\/(BV[\da-z]+|av\d+)\/?$/i.exec(location.pathname)?.[1];
  if (window.top !== window || !video || Math.min(screen.width, screen.height) > 699 ||
      (!matchMedia('(pointer: coarse)').matches && !navigator.maxTouchPoints)) return;

  const query = new URLSearchParams(location.search);
  const route = currentRoute(query);
  if (query.get('old_comment') === '1' || query.get('bili_mobile_player') === 'direct' ||
      query.has('seek_rpid') || query.has('cm_from_track_id') || location.hash) return;

  const api = 'https://api.bilibili.com';
  const locale = 'x-bili-locale-json';
  const chinese = {c_locale:{language:'zh',script:'Hans'},always_translate:false};
  const replyPath = '/x/v2/reply/wbi/main';
  const descriptionPath = '/x/v2/reply/subject/description';
  const emptyPage = JSON.stringify({offset:''});
  const attribution = new Set(['w_rid','wts','extra']);
  const maxAge = 25000;
  const fetchPage = window.fetch;
  const responseSlots = new Map();
  const adapters = new WeakSet();
  let started = false;

  function account() {
    return document.cookie.match(/(?:^|;\s*)(?:DedeUserID|bili_jct)=[^;]*/g)?.sort().join(';') || '';
  }

  function currentRoute(params) {
    const search = new URLSearchParams(params);
    search.delete('vd_source');
    return location.pathname + '?' + search;
  }

  function sameRoute() {
    return currentRoute(location.search) === route && !location.hash;
  }

  function release(path, slot) {
    if (responseSlots.get(path) === slot) responseSlots.delete(path);
    clearTimeout(slot.expire);
  }

  function cancelSlots() {
    for (const [path,slot] of responseSlots) {
      release(path,slot);
      slot.controller.abort();
    }
  }

  function preload(path, kind, params) {
    const controller = new AbortController();
    const slot = {kind, params, controller, account:account(), started:performance.now()};
    responseSlots.set(path, slot);
    slot.expire = setTimeout(() => {
      release(path,slot);
      controller.abort();
    }, maxAge);
    const url = api + path + '?' + params;
    slot.result = (async () => {
      const signed = kind === 'reply' ? await window.__biliSignCommentUrl(url) : url;
      if (controller.signal.aborted || !sameRoute() || slot.account !== account()) return null;
      if (kind === 'reply') performance.mark('bili-comments-prefetch-start');
      const deadline = setTimeout(() => controller.abort(), 4500);
      try {
        const response = await fetchPage.call(window, signed, {credentials:'include',priority:'low',signal:controller.signal});
        if (!response.ok) return null;
        const body = await response.clone().json();
        if (body?.code !== 0 || !body.data) return null;
        slot.ready = {response,body,url:signed};
        return slot.ready;
      } finally { clearTimeout(deadline); }
    })().catch(() => null).then(data => {
      if (!data) release(path,slot);
      return data;
    });
  }

  function prepare() {
    if (started || document.hidden || !sameRoute() || document.querySelector('#commentapp > bili-comments')) return;
    const state = window.__INITIAL_STATE__;
    const data = state?.videoData;
    const aid = String(data?.aid ?? '');
    if (!state?.isModern || state.lang !== 'zh-Hans' || document.documentElement.lang !== 'zh-Hans' ||
        (window.__LOAD_REQUEST_TYPE__ && window.__LOAD_REQUEST_TYPE__ !== 'web') ||
        !/^[1-9]\d{0,19}$/.test(aid) ||
        (typeof data.aid === 'number' && !Number.isSafeInteger(data.aid)) ||
        (data.bvid !== video && 'av' + aid !== video)) return;
    if (typeof window.__biliSignCommentUrl !== 'function') return;
    started = true;
    const shared = {oid:aid,type:'1',[locale]:JSON.stringify(chinese)};
    const spm = document.querySelector('meta[name="spm_prefix"]')?.content || '333.788';
    preload(descriptionPath, 'description', new URLSearchParams({...shared,web_location:spm}));
    preload(replyPath, 'reply', new URLSearchParams({...shared,mode:'3',plat:'1',pagination_str:emptyPage,
      seek_rpid:'',web_location:'1315875',extra:JSON.stringify({spmid:spm+'.0.0',from_spmid:query.get('spm_id_from')||undefined})}));
  }

  function matchingRequest(params, slot) {
    // Keep targeting, filters, sort order and regional metadata on the native path.
    for (const key of params.keys()) {
      if (!attribution.has(key) && (!slot.params.has(key) || params.getAll(key).length !== 1)) return false;
    }
    for (const [key,value] of slot.params) {
      if (attribution.has(key) || key === locale) continue;
      if ((params.get(key) ?? '') !== value) return false;
    }
    try {
      const value = JSON.parse(params.get(locale));
      return value?.always_translate === false && value.c_locale?.language === 'zh' && value.c_locale.script === 'Hans' &&
        Object.keys(value).length === 2 && Object.keys(value.c_locale).length === 2;
    } catch { return false; }
  }

  function eligible(slot) {
    return !!slot && sameRoute() && performance.now() - slot.started <= maxAge && slot.account === account();
  }

  function recordReuse(slot) {
    performance.mark('bili-comments-prefetch-used:' + slot.kind);
  }

  async function take(path, slot, signal) {
    if (signal?.aborted) return null;
    release(path,slot);
    let data = slot.ready;
    if (!data) {
      let timer, cancel;
      const fallback = new Promise(resolve => {
        cancel = () => resolve(null);
        timer = setTimeout(cancel,700);
        signal?.addEventListener('abort',cancel,{once:true});
      });
      try { data = await Promise.race([slot.result,fallback]); }
      finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort',cancel);
      }
    }
    if (data && eligible(slot) && !signal?.aborted) {
      recordReuse(slot);
      return data;
    }
    slot.controller.abort();
    return null;
  }

  function chineseWidget(widget) {
    return widget.isConnected && widget.lang === 'zh-Hans' && document.documentElement.lang === 'zh-Hans' &&
      window.__INITIAL_STATE__?.lang === 'zh-Hans';
  }

  function nativeSlot(options, widget) {
    const slot = responseSlots.get(options?.url);
    const params = options?.params;
    if (!eligible(slot) || !chineseWidget(widget) || !params || typeof options.chainProxy !== 'function' ||
        (options.method && options.method !== 'GET') || options.data || options.headers ||
        (options.credentials && options.credentials !== 'include')) return null;
    if (String(params.oid) !== slot.params.get('oid') || String(params.type) !== '1' ||
        (slot.kind === 'reply' && (Number(params.mode) !== 3 || Number(params.plat) !== 1 || params.pagination_str !== emptyPage)) ||
        params.seek_rpid || params.cm_from_track_id) return null;
    const query = new URLSearchParams(slot.params);
    for (const [key,value] of Object.entries(params)) {
      if (value !== undefined) query.set(key, String(value));
    }
    return matchingRequest(query, slot) ? slot : null;
  }

  function exposeData(data, slot) {
    if (slot.kind === 'reply') globalThis.BiliReadPrefetchedComments?.(data.url, data.body);
    return data.body;
  }

  // Reuse the verified authenticated response at the native API adapter, before
  // the widget waits for transport setup. Bilibili still renders the comments.
  globalThis.BiliMobileCommentPrefetch = {
    bind(widget) {
      if (!responseSlots.size || !chineseWidget(widget)) return;
      if (window.Unios) {
        bindAdapter(window.Unios, widget);
        return;
      }
      // The native comment client can load Unios on demand after load().
      const original = Object.getOwnPropertyDescriptor(window, 'Unios');
      if (original && (!original.configurable || original.get || original.set || !original.writable)) return;
      Object.defineProperty(window, 'Unios', {
        configurable:true, enumerable:original?.enumerable ?? true,
        get:() => original?.value,
        set(value) {
          Object.defineProperty(window, 'Unios', {value,configurable:true,enumerable:original?.enumerable ?? true,writable:true});
          bindAdapter(value, widget);
        }
      });
    },

    run(kind, widget, native, args, loadTransport) {
      const path = kind === 'reply' ? replyPath : descriptionPath;
      const expected = responseSlots.get(path);
      if (window.Unios || !eligible(expected) || !expected.ready || !chineseWidget(widget)) return native.apply(widget,args);
      const descriptor = Object.getOwnPropertyDescriptor(window,'Unios');
      if (descriptor && !descriptor.configurable) return native.apply(widget,args);

      // The native methods dispatch their first API call before the first await.
      // Give only that call its completed response while the real transport loads.
      let delivered;
      const bridge = {request(options) {
        const slot = nativeSlot(options, widget);
        if (slot !== expected || options.signal?.aborted) return Promise.resolve().then(loadTransport).then(client => client.request(options));
        release(path,slot);
        delivered = slot;
        recordReuse(slot);
        performance.mark('bili-comments-init-direct:' + kind);
        return Promise.resolve(slot.ready.body);
      }};
      Object.defineProperty(window,'Unios',{configurable:true,value:bridge});
      try { return native.apply(widget,args); }
      finally {
        if (Object.getOwnPropertyDescriptor(window,'Unios')?.value === bridge) {
          if (descriptor) Object.defineProperty(window,'Unios',descriptor);
          else delete window.Unios;
        }
        if (delivered) exposeData(delivered.ready,delivered);
      }
    }
  };

  function bindAdapter(adapter, widget) {
    if (typeof adapter?.request !== 'function' || adapters.has(adapter)) return;
    const descriptor = Object.getOwnPropertyDescriptor(adapter, 'request');
    if ((descriptor && !descriptor.writable && !descriptor.set) || (!descriptor && !Object.isExtensible(adapter))) return;
    const request = adapter.request;
    adapter.request = function(options) {
      const path = options?.url;
      const slot = nativeSlot(options, widget);
      if (!slot) return request.apply(this, arguments);
      return take(path, slot, options.signal).then(data => {
        if (!data) return request.apply(this, arguments);
        performance.mark('bili-comments-prefetch-adapter:' + slot.kind);
        return exposeData(data,slot);
      });
    };
    adapters.add(adapter);
  }

  window.fetch = function(input, options) {
    if (!responseSlots.size) return fetchPage.apply(this, arguments);
    const raw = typeof input === 'string' ? input : input?.url || input?.href;
    if (typeof raw !== 'string' || !raw.includes('/x/v2/reply/') || !sameRoute()) return fetchPage.apply(this, arguments);
    if (!URL.canParse(raw, location.href)) return fetchPage.apply(this, arguments);
    const url = new URL(raw, location.href);
    const slot = responseSlots.get(url.pathname);
    if (url.origin !== api || !eligible(slot) ||
        (options?.method || input?.method || 'GET').toUpperCase() !== 'GET' ||
        (options?.credentials || input?.credentials) !== 'include' ||
        !matchingRequest(url.searchParams, slot)) return fetchPage.apply(this, arguments);

    return take(url.pathname, slot, options?.signal || input?.signal).then(data => data?.response || fetchPage.call(this, input, options));
  };

  document.addEventListener('bili-video-initial-state', prepare, {once:true});
  document.addEventListener('visibilitychange', prepare);
  window.addEventListener('pagehide', cancelSlots);
  window.addEventListener('popstate', () => { if (!sameRoute()) cancelSlots(); });
  prepare();
})();

;
(() => {
  const mobile = Math.min(screen.width, screen.height) <= 699 &&
    (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
  const videoCommentsSelector = '.video-container-v1 #commentapp > bili-comments';
  const webTransport = '//s1.hdslb.com/bfs/seed/jinkela/short/unios/web.min.js';
  const nativeVideoPage = mobile && window.top === window && /\/video\/(?:BV\w+|av\d+)/i.test(location.pathname) &&
    new URLSearchParams(location.search).get('bili_mobile_player') !== 'direct';
  if (nativeVideoPage) {
    prepareVideoCommentLibrary();
  }

  function shareNativeScript(url, lib, priority = 'low') {
    if (window[lib]) return Promise.resolve(window[lib]);
    const cache = window.__BILI_X_ENGINE_SCRIPT_CACHE__ ||= {};
    if (cache[url]?.promise) return cache[url].promise;
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.fetchPriority = priority;
    const promise = new Promise((resolve, reject) => {
      script.onload = () => {
        if (!window[lib]) { reject(new Error('Comment library did not register')); return; }
        performance.mark('bili-comments-init-ready:' + lib);
        resolve(window[lib]);
      };
      script.onerror = () => reject(new Error('Comment library failed to load'));
    });
    cache[url] = {promise,lib};
    promise.catch(() => {
      if (cache[url]?.promise === promise) delete cache[url];
      script.remove();
    });
    (document.head || document.documentElement).append(script);
    return promise;
  }

  function isWebTransport() {
    return !window.__LOAD_REQUEST_TYPE__ || window.__LOAD_REQUEST_TYPE__ === 'web';
  }

  function prepareVideoCommentLibrary() {
    const path = location.pathname;
    const query = new URLSearchParams(location.search);
    if (query.get('old_comment') === '1') return;
    const startup = new AbortController();
    const listener = {capture:true, signal:startup.signal};
    const media = '.player-wrap video';

    function videoState() {
      const state = window.__INITIAL_STATE__;
      if (document.hidden || location.pathname !== path || location.hash.startsWith('#bili-mobile-') || !state?.isModern) return null;
      const hash = state.abtest?.comment_version_hash || '';
      return !hash || /^[a-z0-9]{6,40}$/i.test(hash) ? {hash} : null;
    }

    function warmInitialization() {
      const state = videoState();
      if (startup.signal.aborted || !state) return;
      startup.abort();
      const canPrepareTransport = isWebTransport() && (presented || pausedPlayer());
      warmNativeUser();
      const tag = state.hash ? '.' + state.hash : '';
      const comments = shareNativeScript('//s1.hdslb.com/bfs/seed/jinkela/commentpc/bili-comments' + tag + '.js',
        'BiliComments', presented ? 'auto' : 'low');
      void comments.then(() => {
        if (!canPrepareTransport) return;
        const prepare = () => {
          if (videoState()) void shareNativeScript(webTransport,'Unios').catch(() => {});
        };
        // The first native request can use its prepared response. Let the SDK
        // mount before running the transport needed by subsequent interactions.
        if (globalThis.scheduler?.postTask) void scheduler.postTask(prepare,{priority:'background'});
        else setTimeout(prepare,0);
      }).catch(() => {});
    }

    let preloaded = false;
    function preloadAdapter() {
      if (preloaded || !videoState() || window.Unios || !isWebTransport() ||
          window.__BILI_X_ENGINE_SCRIPT_CACHE__?.[webTransport]?.promise) return;
      preloaded = true;
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.fetchPriority = 'low';
      link.href = webTransport;
      (document.head || document.documentElement).append(link);
      performance.mark('bili-comments-init-preload:Unios');
    }

    function warmNativeUser() {
      // The native user singleton joins its current request or returns its cache.
      const user = window.__BiliUser__;
      if (typeof user?.get !== 'function') return;
      try { Promise.resolve(user.get()).catch(() => {}); } catch {}
    }

    let rulesQueued = false;
    function preloadLinkRules() {
      if (rulesQueued || !videoState() || document.querySelector(videoCommentsSelector)) return;
      const descriptor = Object.getOwnPropertyDescriptor(window,'KvSDK');
      const SDK = descriptor?.value;
      if (!descriptor?.writable || typeof SDK?.prototype?.getAll !== 'function') return;
      rulesQueued = true;
      const warm = () => {
        if (!videoState() || window.KvSDK !== SDK || document.querySelector(videoCommentsSelector)) return;
        const config = {appKey:'333.1339',nscode:7};
        try {
          // Hand the native URL-rule loader the same official SDK instance so
          // its normal validation waits on the request already in progress.
          const instance = new SDK(config);
          const rules = Promise.resolve(instance.getAll());
          let expire;
          function restore() {
            clearTimeout(expire);
            if (window.KvSDK === prepared) window.KvSDK = SDK;
            window.removeEventListener('pagehide',restore);
          }
          const prepared = new Proxy(SDK,{construct(target,args,newTarget){
            const options = args[0];
            if (args.length === 1 && options?.appKey === config.appKey && options.nscode === config.nscode &&
                Object.keys(options).length === 2 && location.pathname === path) {
              restore();
              performance.mark('bili-comments-init-reused:link-rules');
              return instance;
            }
            return Reflect.construct(target,args,newTarget);
          }});
          window.KvSDK = prepared;
          expire = setTimeout(restore,18000);
          window.addEventListener('pagehide',restore,{once:true});
          performance.mark('bili-comments-init-start:link-rules');
          void rules.then(() => performance.mark('bili-comments-init-ready:link-rules'),restore);
        } catch {}
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(warm);
      else if (globalThis.scheduler?.postTask) void scheduler.postTask(warm,{priority:'background'});
    }

    let presented = false, demanded = false, allowPaused = false, pausedTimer, warmScheduled = false;
    const pausedPlayer = () => {
      if (!allowPaused) return false;
      const video = document.querySelector(media);
      return !!video?.paused && !video.autoplay && video.networkState !== HTMLMediaElement.NETWORK_LOADING &&
        (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA || video.preload === 'none' || !video.currentSrc);
    };
    const startWhenSafe = () => {
      if (presented) { warmInitialization(); return; }
      if (warmScheduled || !videoState() ||
          !(demanded || document.querySelector('.video-container-v1[data-mobile-panel="comments"]') || pausedPlayer())) return;
      warmScheduled = true;
      const run = () => { warmScheduled = false; warmInitialization(); };
      if (globalThis.scheduler?.postTask) void scheduler.postTask(run,{priority:'background'});
      else setTimeout(run,0);
    };
    const allowPausedPlayback = () => {
      pausedTimer = setTimeout(() => { allowPaused = true; startWhenSafe(); }, 3000);
    };
    startup.signal.addEventListener('abort', () => clearTimeout(pausedTimer), {once:true});
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', allowPausedPlayback, {...listener, once:true});
    } else allowPausedPlayback();
    const afterFrame = () => { presented = true; startWhenSafe(); };
    const observed = new WeakSet();
    document.addEventListener('loadedmetadata', event => {
      const video = event.target;
      if (!video.matches?.(media)) return;
      preloadLinkRules();
      if (observed.has(video) || typeof video.requestVideoFrameCallback !== 'function') return;
      observed.add(video);
      video.requestVideoFrameCallback(afterFrame);
    }, listener);
    document.addEventListener('load', event => {
      if (event.target.tagName === 'SCRIPT' && event.target.src === 'https://s1.hdslb.com/bfs/seed/jinkela/kv-sdk/index.js') preloadLinkRules();
    }, listener);
    document.addEventListener('loadeddata', event => {
      if (event.target.matches?.(media) && !observed.has(event.target)) afterFrame();
    }, listener);
    function syncInitialization() { preloadAdapter(); preloadLinkRules(); startWhenSafe(); }
    document.addEventListener('bili-video-initial-state', syncInitialization, listener);
    document.addEventListener('visibilitychange', syncInitialization, listener);
    document.addEventListener('bili-mobile-comments-intent', () => { demanded = true; startWhenSafe(); }, listener);
    document.addEventListener('bili-web-translation-refresh', startWhenSafe, listener);
    syncInitialization();
  }

  if (nativeVideoPage) void customElements.whenDefined('bili-comments').then(Component => {
    const prototype = Component.prototype;
    const load = prototype.load;
    if (typeof load !== 'function') return;
    prototype.load = function loadMobileVideoComments(options, ...args) {
      // Both the initial mount and the native in-place reload pass this option.
      if (this.matches(videoCommentsSelector)) {
        globalThis.BiliMobileCommentPrefetch?.bind(this);
        if (options?.lazyLoad) options = {...options, lazyLoad:false};
      }
      return load.call(this, options, ...args);
    };
    const loadTransport = () => shareNativeScript(webTransport,'Unios');
    for (const [method,kind] of [['getList','reply'],['initDescription','description']]) {
      const native = prototype[method];
      if (typeof native !== 'function') continue;
      prototype[method] = function(...args) {
        const prefetch = globalThis.BiliMobileCommentPrefetch;
        if (!prefetch?.run || !this.matches(videoCommentsSelector) || !isWebTransport()) return native.apply(this,args);
        return prefetch.run(kind,this,native,args,loadTransport);
      };
    }
  });
  const picturesRenderer = 'bili-comment-pictures-renderer';
  void customElements.whenDefined(picturesRenderer).then(() => {
    const proto = customElements.get(picturesRenderer).prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'items');
    if (!descriptor?.configurable || !descriptor.get) return;
    Object.defineProperty(proto, 'items', {
      ...descriptor,
      get() {
        const items = descriptor.get.call(this);
        if (items.length !== 1 || !document.documentElement.classList.contains('bili-mobile-web')) return items;
        const [item] = items;
        const width = Number(item.original?.img_width), height = Number(item.original?.img_height);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return items;
        const scale = Math.min(item.width / width, item.height / height);
        const fittedWidth = Math.max(1, Math.round(width * scale));
        const fittedHeight = Math.max(1, Math.round(height * scale));
        if (fittedWidth === item.width && fittedHeight === item.height) return items;
        // Bilibili requests a crop for very long images. Resize the whole image for those thumbnails.
        const resize = width > height ? `${fittedWidth * 2}w` : `${fittedHeight * 2}h`;
        const src = typeof item.src === 'string' ? item.src.replace(/@\d+[wh]_\d+-\d+-\d+-\d+a(?=_)/, `@${resize}`) : item.src;
        return [{...item, width:fittedWidth, height:fittedHeight, src}];
      }
    });
  });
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
          const tabs=document.getElementById('bili-mobile-video-tabs');
          const top=Math.max(0,tabs?.getBoundingClientRect().bottom||0);
          const bottom=document.documentElement.dataset.biliNavPosition==='right'?innerHeight:
            document.getElementById('bili-mobile-web-nav')?.getBoundingClientRect().top||innerHeight;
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

}catch(error){console.error("Bili mobile group 7",error)}}
;
if(["www.bilibili.com","t.bilibili.com","space.bilibili.com","search.bilibili.com","message.bilibili.com"].includes(location.hostname)){try{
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

;
(()=>{
 if(!['www.bilibili.com','t.bilibili.com','space.bilibili.com','search.bilibili.com','message.bilibili.com'].includes(location.hostname)||window.__biliJaZhInstalled)return;window.__biliJaZhInstalled=true;
 const commentLinesKey='bili-comment-translation-lines';let foldLimit=6;try{const current=localStorage.getItem(commentLinesKey),legacy=Number(localStorage.getItem('bili-translation-fold-lines'));const saved=current===null&&legacy!==2?legacy:Number(current);if(Number.isInteger(saved)&&saved>=1&&saved<=100)foldLimit=saved;}catch{}let titleLines=2,titleFull=false,titleLabels=false,showVideoTitle=true,titleVisibilityInput=null;try{const saved=JSON.parse(localStorage.getItem('bili-title-display')||'{}');if(Number.isInteger(saved.lines)&&saved.lines>=1&&saved.lines<=20){titleLines=saved.lines===3&&saved.explicitLines!==true?2:saved.lines;}titleFull=saved.full===true;titleLabels=saved.labels===true;showVideoTitle=saved.videoTitle!==false;}catch{}const commentEmotes=new Map();const commentLayouts=new WeakMap();const placedLines=new WeakMap();const japaneseTexts=new Map();const isJapanese=()=>/^\/ja(?:\/|$)/.test(location.pathname);const feedVersions=new Map(),englishTexts=new Map(),feedRequests=new Set();const nativeFetch=window.fetch,originals=new Map(),videos=new Map(),jobs=new Map(),roots=new Map(),retryAfter=new Map();let uiReady=false,enabled=true,active=0,renderTimer=null;const queue=[],commentQueue=[];const key='bili-ja-zh-enabled';try{enabled=localStorage.getItem(key)!=='false';}catch{}
 const fontPages={home:'首页卡片',video:'视频标题',recommend:'推荐视频',comments:'评论区',dynamic:'动态',space:'UP 主空间',history:'历史',other:'其他页面'};
 const legacyFonts={home:12,video:13,dynamic:13,space:13,history:13,other:13};
 const languageFonts={},lineGaps={},fontStorage='bili-translation-language-fonts',fontInputs=new Map();
 const fontSamples=[['zh','中文','这段视频真有意思。'],['ja','日语','この動画、面白いね。'],['en','英语','This video is really interesting.']];
 const validFont=value=>Number.isFinite(value)&&value>=9&&value<=48;
 const validGap=value=>Number.isInteger(value)&&value>=0&&value<=24;
 const lineGap=region=>lineGaps[region+':gap']??0;
 const validFontKey=value=>/^(home|video|recommend|comments|dynamic|space|history|other):(zh|ja|en|gap)$/.test(value);
 function loadFonts(values){
  for(const [name,value] of Object.entries(values||{})){
   if(validFontKey(name)){
    const gap=name.endsWith(':gap'),settings=gap?lineGaps:languageFonts;
    if(value===null)delete settings[name];
    else if(gap?validGap(value):validFont(value))settings[name]=value;
   }else if(Object.hasOwn(legacyFonts,name)&&validFont(value))legacyFonts[name]=value;
  }
 }
 try{loadFonts(JSON.parse(localStorage.getItem('bili-translation-page-fonts')||'{}'));loadFonts(JSON.parse(localStorage.getItem(fontStorage)||'{}'));}catch{}
 let refreshFontPreview=()=>{};
 document.addEventListener('bili-page-fonts-state',event=>{
  try{loadFonts(JSON.parse(event.detail));}catch{return;}
  for(const [key,input] of fontInputs)if(input.getRootNode().activeElement!==input)input.value=languageFonts[key]??'';
  refreshFontPreview();schedule();
 });
 function fontPage(){
  const p=location.pathname.replace(/^\/(?:zh-Hans|ja|en)(?=\/|$)/,'');
  if(location.hostname==='t.bilibili.com')return 'dynamic';
  if(location.hostname==='space.bilibili.com')return 'space';
  if(/\/video\//.test(p)||globalThis.BiliWatchLaterRoute?.matches(p))return 'video';
  if(/history/.test(p))return 'history';
  return !p||p==='/'?'home':'other';
 }
 function fontLanguage(lang){return /^(ja|en)(?:-|$)/i.exec(lang||'')?.[1].toLowerCase()||'zh';}
 function clientRegion(root){
  const view=root?.host?.dataset.feedView;
  return view==='popular'?'home':view==='search'?'other':fontPages[view]?view:fontPage();
 }
 function fontSize(region,lang){
  return languageFonts[region+':'+fontLanguage(lang)]??legacyFonts[region]??legacyFonts[fontPage()];
 }
 function syncStartupSpacing(){
  if(fontPage()!=='video')return;
  const html=document.documentElement;
  function reserve(name,show,region){
   html.toggleAttribute('data-'+name,show);
   if(!show)return;
   const font=Math.max(fontSize(region,'ja'),fontSize(region,'en'));
   const lines=titleFull?2:titleLines;
   const height=(font*1.12*lines+(titleLabels?11.2:0))+'px';
   const property='--'+name;
   if(html.style.getPropertyValue(property)!==height)html.style.setProperty(property,height);
  }
  reserve('bili-video-title-space',enabled&&showVideoTitle,'video');
  reserve('bili-recommend-space',enabled,'recommend');
  if(enabled&&earlyHeadingLayout.matches){
   for(const lang of ['ja','en','lines']){
    const key='--bili-lead-'+lang,value=lang==='lines'?String(titleLines):fontSize('recommend',lang)+'px';
    if(html.style.getPropertyValue(key)!==value)html.style.setProperty(key,value);
   }
  }
 }
 function saveFontSetting(key,value){
  try{
   localStorage.setItem(fontStorage,JSON.stringify({...languageFonts,...lineGaps}));
   document.dispatchEvent(new CustomEvent('bili-page-fonts-save',{detail:JSON.stringify({[key]:value})}));
  }catch{}
 }
 function applyTranslationFonts(line){
  const region=line.dataset.fontRegion,gap=lineGap(region);
  const compactHome=line.closest('[data-bili-home-card]')&&line.getRootNode().host?.dataset.homeTitle==='compact';
  line.style.rowGap=gap+'px';
  for(const [index,row] of [...line.children].entries()){
   const size=compactHome?languageFonts['home:'+fontLanguage(row.lang)]:fontSize(region,row.lang);
   row.style.fontSize=size?size+'px':'';
   row.style.color='var(--bili-color-'+region+'-'+fontLanguage(row.lang)+',inherit)';
   row.style.lineHeight='1.12';
   if(line.style.display==='block')row.style.marginBlockStart=(index?gap:0)+'px';
  }
 }
 const nativeFonts=new Map(),nativeColors=new Map();
 const nativeLocale=()=>location.pathname.match(/^\/(ja|en)(?:\/|$)/)?.[1]||'zh';
 function applyNativeFonts(){
  const seen=new Set(),colored=new Set(),page=fontPage(),htmlStyle=document.documentElement.style;
  const apply=(node,region)=>{
   const lang=fontLanguage(node.getAttribute('lang')||nativeLocale()),value=languageFonts[region+':'+lang];
   const colorKey='--bili-color-'+region+'-'+lang;
   if(htmlStyle.getPropertyValue(colorKey)){
    if(!nativeColors.has(node))nativeColors.set(node,[node.style.getPropertyValue('color'),node.style.getPropertyPriority('color')]);
    if(node.style.color!=='var('+colorKey+')')node.style.color='var('+colorKey+')';
    colored.add(node);
   }
   if(!value)return;
   if(!nativeFonts.has(node))nativeFonts.set(node,[node.style.getPropertyValue('font-size'),node.style.getPropertyPriority('font-size')]);
   if(node.style.fontSize!==value+'px')node.style.setProperty('font-size',value+'px');
   seen.add(node);
  };
  const applyAll=(selector,region)=>{if(!clientOwnsPage())document.querySelectorAll(selector).forEach(node=>apply(node,region));};
  if(Object.keys(languageFonts).length||[...htmlStyle].some(key=>key.startsWith('--bili-color-')&&!/^--bili-color-(subtitle|danmaku)-/.test(key))){
   for(const id of ['bili-mobile-app','bili-mobile-me']){
     const root=clientContent(document.getElementById(id)?.shadowRoot);
    const region=id==='bili-mobile-app'?clientRegion(root?.getRootNode()):/history/.test(location.pathname)?'history':fontPage();
    root?.querySelectorAll('[data-bili-video],[data-bili-dynamic]').forEach(node=>apply(node,node.hasAttribute('data-bili-dynamic')?'dynamic':region));
   }
   applyAll('h1.video-title','video');
   applyAll('.bili-video-card__info--tit,.bili-video-card__info--title',page);
   applyAll('.video-page-card-small .title,.recommend-video-card .info .title','recommend');
   applyAll('.bili-dyn-card-video__title,.bili-dyn-item .bili-rich-text__content',page);
   if(languageFonts['comments:'+nativeLocale()]||htmlStyle.getPropertyValue('--bili-color-comments-'+nativeLocale()))for(const renderer of commentRenderers(!clientOwnsPage())){
    const content=renderer.shadowRoot?.querySelector('bili-rich-text')?.shadowRoot?.querySelector('#contents');
    if(content)apply(content,'comments');
   }
  }
  for(const [node,[value,priority]] of nativeFonts)if(!seen.has(node)){
   node.style.setProperty('font-size',value,priority);nativeFonts.delete(node);
  }
  for(const [node,[value,priority]] of nativeColors)if(!colored.has(node)){
   node.style.setProperty('color',value,priority);nativeColors.delete(node);
  }
 }
 function applyPageFonts(){
  for(const root of roots.keys()){
   if((root===document&&clientOwnsPage())||!visibleTranslationRoot(root))continue;
   for(const line of clientContent(root)?.querySelectorAll('.bili-ja-zh-original')||[])applyTranslationFonts(line);
  }
  applyNativeFonts();
 }
 const kanaJobs=new Map();let kanaSequence=0;window.addEventListener('message',event=>{const data=event.data;if(event.source!==window||event.origin!==location.origin||data?.source!=='bili-kana-result')return;const job=kanaJobs.get(data.id);if(!job)return;kanaJobs.delete(data.id);clearTimeout(job.timer);data.error?job.reject(Error('读音词典加载失败')):job.resolve(data.text);});
 function kanaText(text){return new Promise((resolve,reject)=>{const id=String(++kanaSequence),timer=setTimeout(()=>{kanaJobs.delete(id);reject(Error('读音加载超时'));},13000);kanaJobs.set(id,{resolve,reject,timer});window.postMessage({source:'bili-kana-request',id,text},location.origin);});}
 const kanaCandidates=new Map();
 let kanaBudget=3,kanaIdlePending=false;
 const kanaObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries){
   const candidate=kanaCandidates.get(entry.target);
   if(candidate)candidate.visible=entry.isIntersecting;
  }
  prepareVisibleKana();
 }):null;
 function prepareVisibleKana(){
  if(!kanaBudget||kanaIdlePending||document.hidden||globalThis.BiliVideoStartup?.waiting()||
     !Array.from(kanaCandidates.values()).some(candidate=>candidate.visible))return;
  kanaIdlePending=true;
  const run=()=>{
   kanaIdlePending=false;
   if(document.hidden||globalThis.BiliVideoStartup?.waiting())return;
   for(const [span,candidate] of kanaCandidates){
    if(span.isConnected&&!candidate.visible)continue;
    kanaObserver.unobserve(span);
    kanaCandidates.delete(span);
    if(!span.isConnected)continue;
    void candidate.prepare().catch(()=>{});
    if(--kanaBudget===0){kanaObserver.disconnect();kanaCandidates.clear();break;}
   }
  };
  if(window.requestIdleCallback)requestIdleCallback(run);
  else setTimeout(run,150);
 }
 function observeKana(span,text,prepare){
  if(!kanaObserver||!kanaBudget||!/[\u3400-\u9fff々]/u.test(text))return;
  if(kanaCandidates.size>=12){
   for(const el of kanaCandidates.keys())if(!el.isConnected){kanaObserver.unobserve(el);kanaCandidates.delete(el);}
   if(kanaCandidates.size>=12)return;
  }
  kanaCandidates.set(span,{visible:false,prepare});
  kanaObserver.observe(span);
 }
 document.addEventListener('bili-video-playback-ready',prepareVisibleKana);
 document.addEventListener('visibilitychange',prepareVisibleKana);
 function bindKana(span,text){span.tabIndex=0;span.setAttribute('role','button');span.setAttribute('aria-pressed','false');const setHint=value=>{span.dataset.kanaHint=value;span.title=value;span.dispatchEvent(new Event('bili-kana-hint-change'));};setHint('点击显示汉字读音，再点恢复');span.style.cursor='pointer';let annotated=null,preparing=null,shown=false,busy=false;const prepare=()=>{if(annotated!==null)return Promise.resolve(annotated);if(preparing)return preparing;preparing=(/[\u3400-\u9fff々]/u.test(text)?kanaText(text):Promise.resolve(text)).then(result=>{annotated=result;span.dataset.kanaReady='true';return result;}).finally(()=>{preparing=null;});return preparing;};observeKana(span,text,prepare);let pointerStart=null,dragged=false;span.addEventListener('pointerdown',e=>{pointerStart={id:e.pointerId,x:e.clientX,y:e.clientY};dragged=false;if(e.isPrimary&&e.button===0&&annotated===null)void prepare().catch(()=>{});});span.addEventListener('pointerup',e=>{if(pointerStart?.id===e.pointerId)dragged=Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>4;pointerStart=null;});span.addEventListener('pointercancel',()=>{pointerStart=null;dragged=false;});const toggle=async event=>{if(event.type==='click'){const moved=dragged;dragged=false;const selection=span.getRootNode().getSelection?.()||window.getSelection();let selecting=false;try{selecting=!!selection&&!selection.isCollapsed&&selection.rangeCount>0&&selection.getRangeAt(0).intersectsNode(span);}catch{}if(moved||selecting){event.preventDefault();event.stopPropagation();return;}}event.preventDefault();event.stopPropagation();if(busy)return;if(shown){span.textContent=text;shown=false;}else{busy=true;span.setAttribute('aria-busy','true');setHint('正在准备本地读音…');try{if(annotated===null)await prepare();if(!span.isConnected)return;span.textContent=annotated;shown=true;}catch{setHint('读音加载失败，点击重试');return;}finally{busy=false;span.removeAttribute('aria-busy');}}span.setAttribute('aria-pressed',String(shown));setHint(shown?'点击恢复日语原文':'点击显示汉字读音，再点恢复');};span.onclick=toggle;span.onkeydown=event=>{if(event.key==='Enter'||event.key===' ')toggle(event);};}

 function normalize(s){return String(s||'').replace(/\s+/g,' ').trim();}
 function canonical(text){return normalize(text).replace(/https?:\/\/\S+/g,'').replace(/\[[^\]\n]{1,35}\]/g,'').replace(/[\s\u200b-\u200d\ufeff]/g,'').replace(/[.…]+$/,'');}
 function sameContent(a,b){const x=canonical(a),y=canonical(b);return x===y||(Math.min(x.length,y.length)>=28&&(x.startsWith(y)||y.startsWith(x)));}
 function visibleText(target){if(target.dataset.biliBaseFull)return target.dataset.biliBaseFull;const copy=target.cloneNode(true);for(const img of copy.querySelectorAll('img'))img.replaceWith(img.alt||'');return copy.textContent;}
 function withoutCommentEmotes(text,id){if(!text)return text;let value=text;for(const token of commentEmotes.get(id)||[]){value=value.split(token).join('');if(token.startsWith('[')&&token.endsWith(']'))value=value.split(token.slice(0,-1)).join('');}return value.replace(/[ \t]{2,}/g,' ').trim();}
 const safeCommentId=value=>typeof value==='number'&&!Number.isSafeInteger(value)?'':/^[1-9]\d{0,19}$/.test(value||'')?String(value):'';
 function commentId(data){return safeCommentId(data?.rpid_str)||safeCommentId(data?.rpid);}
 function commentOid(data){return safeCommentId(data?.oid_str)||safeCommentId(data?.oid);}
 function visitCommentEntries(data,fallback,visit,depth=0){
  if(!data||typeof data!=='object'||depth>14)return;
  const id=commentId(data),oid=commentOid(data)||fallback;
  if(id&&oid)visit(data,oid+':'+id);
  for(const value of Object.values(data)){
   if(Array.isArray(value))for(const entry of value.slice(0,200))visitCommentEntries(entry,oid,visit,depth+1);
   else if(value&&typeof value==='object')visitCommentEntries(value,oid,visit,depth+1);
  }
 }
 function collect(data,oid=''){
  visitCommentEntries(data,oid,(entry,key)=>{
   const source=entry.content?.message;
   if(typeof source!=='string')return;
   originals.set(key,source);
   const tokens=new Set(Object.keys(entry.content.emote||{}));
   for(const token of source.match(/\[[^\]\n]{1,60}\]/g)||[])tokens.add(token);
   commentEmotes.set(key,tokens);
  });
 }
 const replayedComments=new Set(),pendingCommentLocales=new Map(),firstCommentPages=[];
 let deferredVideoComments;
 function videoCommentSubject(widget){
  return safeCommentId(widget?.oid)||safeCommentId(widget?.getAttribute('data-params')?.split(',')[1]);
 }
 function waitingForCommentTranslation(){
  if(!globalThis.BiliVideoStartup)return false;
  if(globalThis.BiliVideoStartup.waiting())return true;
  const video=document.querySelector('.player-wrap video,.bpx-player-container video');
  return !!video&&video.readyState<HTMLMediaElement.HAVE_CURRENT_DATA&&
   (!video.paused||video.networkState===HTMLMediaElement.NETWORK_LOADING);
 }
 function resumeVideoCommentTranslations(){
  const page=deferredVideoComments;
  if(!page||document.hidden)return;
  const {widget,route,oid,url,data}=page;
  if(!widget.isConnected||location.pathname+location.search!==route||videoCommentSubject(widget)!==oid){
   deferredVideoComments=null;
   return;
  }
  if(waitingForCommentTranslation())return;
  deferredVideoComments=null;
  replayComments(url,data,oid);
 }
 function replayComments(url,data,oid){
  if(!enabled||!oid||!/^\/x\/v2\/reply\/(?:wbi\/)?(?:main|reply)$/.test(url.pathname))return;
  const client=clientOwnsPage();
  const pagination=url.searchParams.get('pagination_str');
  const firstPage=url.pathname.endsWith('/main')&&(!pagination||pagination==='{"offset":""}');
  if(!client&&(!nativeCommentsVisible()||document.hidden||waitingForCommentTranslation())){
   const widget=document.querySelector('.video-container-v1 #commentapp > bili-comments');
   if(!firstPage||videoCommentSubject(widget)!==oid)return;
   if(document.hidden||waitingForCommentTranslation()){
    deferredVideoComments={widget,route:location.pathname+location.search,oid,url,data};
    return;
   }
  }
  if(client){
   const lane=clientContent(document.getElementById('bili-mobile-app')?.shadowRoot);
   if(![...lane?.querySelectorAll('.dynamic-comments:not([hidden]) bili-comments')||[]].some(widget=>widget.getAttribute('data-params')?.split(',')[1]===oid))return;
  }
  for(const key of ['x-bili-locale-json','w_rid','wts'])url.searchParams.delete(key);
  const base=url.href;
  if(replayedComments.has(base))return;
  replayedComments.add(base);
  if(replayedComments.size>200)replayedComments.delete(replayedComments.values().next().value);
  const keys=new Set();visitCommentEntries(data,oid,(_entry,key)=>keys.add(key));
  if(!keys.size)return;
  for(const locale of (isJapanese()?['zh','en']:['ja','en'])){
   const activeKeys=[...keys].map(key=>locale+':'+key);
   for(const key of activeKeys)pendingCommentLocales.set(key,(pendingCommentLocales.get(key)||0)+1);
   function finished(){
    for(const key of activeKeys){const remaining=pendingCommentLocales.get(key)-1;if(remaining)pendingCommentLocales.set(key,remaining);else pendingCommentLocales.delete(key);}
    schedule();
   }
   if(!request('comment-page-'+locale+':'+base,base,d=>locale==='zh'?collect(d,oid):collectTranslation(d,locale,oid),locale,firstPage?'page':true,finished))finished();
  }
 }
 function inspect(value,json){
  inspectFeed(value,json);
  try{
   const url=new URL(value,location.href);
   if(url.hostname!=='api.bilibili.com'||!/^\/x\/v2\/reply\/(?:wbi\/)?(?:main|reply)$/.test(url.pathname)||json.code!==0)return;
   const oid=safeCommentId(url.searchParams.get('oid'));
   collect(json.data,oid);
   try{const locale=JSON.parse(url.searchParams.get('x-bili-locale-json')||'{}').c_locale?.language;if(locale==='ja'||locale==='en')collectTranslation(json.data,locale,oid);}catch{}
   replayComments(url,json.data,oid);schedule();
  }catch{}
 }
 globalThis.BiliReadPrefetchedComments=inspect;
 const translatedRequest=/\/(?:reply|web-dynamic)(?:\/|\?)/;
 window.fetch=function(...args){
  const input=args[0],url=typeof input==='string'?input:input?.url||input?.href;
  const response=nativeFetch.apply(this,args);
  if(!translatedRequest.test(url))return response;
  return response.then(res=>{res.clone().json().then(j=>inspect(url,j)).catch(()=>{});return res;});
 };
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send,urls=new WeakMap();
 XMLHttpRequest.prototype.open=function(method,url,...rest){
  const path=String(url);
  if(translatedRequest.test(path))urls.set(this,path);
  else urls.delete(this);
  return open.call(this,method,url,...rest);
 };
 XMLHttpRequest.prototype.send=function(...args){
  const url=urls.get(this);
  if(url)this.addEventListener('load',()=>{try{inspect(url,this.responseType==='json'?this.response:JSON.parse(this.responseText));}catch{}},{once:true});
  return send.apply(this,args);
 };
 const recommendationQueue=[];
 let relatedLife=new AbortController();
 document.addEventListener('bili-related-retire',()=>{
  relatedLife.abort();relatedLife=new AbortController();
  for(const job of recommendationQueue.splice(0)){jobs.delete(job.id);}
 });
 document.addEventListener('bili-related-refresh',()=>{queueLead();schedule()});
 let activeRecommendations=0;
 function drain(){
  while(active<3){
   // Keep low-priority title work to one in-flight request until playback has a frame.
   const canStartRecommendation=recommendationQueue.length&&
    (!globalThis.BiliVideoStartup?.waiting()||activeRecommendations===0);
   const readingComments=canStartRecommendation&&document.querySelector('.video-container-v1[data-mobile-panel=comments]');
   const prioritizeRecommendation=!firstCommentPages.length&&canStartRecommendation&&(!readingComments||(!commentQueue.length&&!queue.length));
   const job=firstCommentPages.shift()||(prioritizeRecommendation?recommendationQueue.shift():commentQueue.shift()||queue.shift());
   if(!job)break;
   active++;
   if(prioritizeRecommendation)activeRecommendations++;
   job().finally(()=>{
    active--;
    if(prioritizeRecommendation)activeRecommendations--;
    drain();
   });
  }
 }
 function request(id,url,onData,locale='zh',comment=false,done,recommendation=false){
  if(jobs.has(id)||Date.now()<(retryAfter.get(id)||0))return false;
  jobs.set(id,true);
  const life=recommendation?relatedLife.signal:null;
  const pending=recommendation?recommendationQueue:comment==='page'?firstCommentPages:comment?commentQueue:queue;
  const job=async()=>{
   try{
    const target=new URL(url,location.href);
    target.searchParams.set('x-bili-locale-json',JSON.stringify({c_locale:{language:locale,script:locale==='zh'?'Hans':undefined},always_translate:locale!=='zh'}));
    const signed=/^\/x\/v2\/reply\/wbi\/(main|reply)$/.test(target.pathname)?await window.__biliSignCommentUrl(target.href):target.href;
    const options={credentials:'include',signal:AbortSignal.timeout(10000)};
    if(recommendation||comment)options.priority='low';
    if(life)options.signal=AbortSignal.any([life,options.signal]);
    const response=await nativeFetch(signed,options);
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();if(data.code!==0)throw Error(data.message||'读取失败');
    onData(data.data);
    if(job.bv&&leadIds.includes(job.bv))queueLead();
    schedule();
   }catch{jobs.delete(id);if(!life?.aborted)retryAfter.set(id,Date.now()+30000);}
   finally{done?.();}
  };
  job.id=id;
  if(id.startsWith('video'))job.bv=id.split(':')[1];
  const priority=recommendation?leadIds.indexOf(job.bv):-1;
  const before=priority<0?-1:pending.findIndex(other=>{const rank=leadIds.indexOf(other.bv);return rank<0||rank>priority;});
  if(before<0)pending.push(job);else pending.splice(before,0,job);
  drain();return true;
 }
 function clientOwnsPage(){return document.documentElement.matches('[data-mobile-app-page],[data-mobile-app-active],[data-bili-mobile-me]');}
 function clientContent(root){return root?.host?.id==='bili-mobile-app'?root.querySelector('.page-lane:not([inert])'):root;}
 function visibleTranslationRoot(root){
  for(let host=root.host;host;host=host.getRootNode().host){
   if(!host.isConnected||host.hidden||host.closest('.page-lane[inert],.dynamic-comments[hidden]'))return false;
  }
  return true;
 }
 function watch(root){
  if(roots.has(root))return;
  root.addEventListener('scroll',schedule,{capture:true,passive:true});
  const observer=new MutationObserver(records=>{
   updateClientTargets(root,records);
   if(root===document){
    if(!commentSettingsWidget?.isConnected&&location.hostname==='www.bilibili.com'&&fontPage()==='video')bindCommentSettings();
    if(!uiReady){
     if(!startupPainted&&document.body&&document.getElementById('app')&&leadEnabled())paintStartupTitles();
     return;
    }
   }
   if(visibleTranslationRoot(root)&&records.some(r=>r.attributeName==='data-server-rendered'||!r.target.closest?.('.bili-ja-zh-original,.bpx-player-container,.player-wrap')&&[...r.addedNodes,...r.removedNodes].some(n=>!n.matches?.('.bili-ja-zh-original'))))schedule();
  });
  observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-server-rendered']});
  roots.set(root,observer);
 }
 function forgetDetachedRoots(){
  for(const [root,observer] of roots){
   if(!root.host||root.host.isConnected)continue;
   observeClientScope(root,null);
   observer.disconnect();root.removeEventListener('scroll',schedule,true);roots.delete(root);
  }
 }
 function all(root,selector){const result=[...root.querySelectorAll(selector)];for(const host of root.querySelectorAll('bili-comments,bili-comment-thread-renderer,bili-comment-renderer,bili-comment-replies-renderer,bili-comment-reply-renderer'))if(host.shadowRoot){watch(host.shadowRoot);result.push(...all(host.shadowRoot,selector));}return result;}
 const desktopComments=matchMedia('(min-width:700px) and (orientation:landscape)');
 function nativeCommentsVisible(){
  if(desktopComments.matches||!document.documentElement.classList.contains('bili-mobile-web'))return true;
  const container=document.querySelector('.video-container-v1');
  return !container||container.dataset.mobilePanel==='comments';
 }
 function commentRenderers(native=true){
  const client=document.getElementById('bili-mobile-app');
  const lane=!client?.hidden&&client?.dataset.feedView==='dynamic'&&!client.hasAttribute('data-hide-page-translations')?
   client.shadowRoot?.querySelector('.page-lane:not([inert])'):null;
  const selector='bili-comment-renderer,bili-comment-reply-renderer';
  const list=native&&nativeCommentsVisible()?all(document,selector):[];
  if(lane)for(const panel of lane.querySelectorAll('.dynamic-comments:not([hidden])'))list.push(...all(panel,selector));
  return list;
 }
 function titleDisplay(line){if(!line)return;const host=line.getRootNode().host,client=host?.id==='bili-mobile-app';const full=!client&&titleFull,lines=client?host.style.getPropertyValue('--bili-card-translation-lines')||'2':titleLines;const key=JSON.stringify([line.dataset.signature,full,lines,titleLabels]);if(line.dataset.titleDisplay===key)return;line.dataset.titleDisplay=key;for(const span of line.querySelectorAll(':scope > div[lang=ja] > span,:scope > div[lang=en] > span'))if(!span.dataset.titleHover){span.dataset.titleHover='1';let hovered=false,focused=false;const update=()=>{const clipped=(hovered||focused)&&(span.scrollHeight>span.clientHeight+1||span.scrollWidth>span.clientWidth+1),hint=span.dataset.kanaHint||'';if((hovered||focused)&&clipped)span.title=span.textContent;else if(hint)span.title=hint;else span.removeAttribute('title');};span.addEventListener('mouseenter',()=>{hovered=true;update();});span.addEventListener('mouseleave',()=>{hovered=false;update();});span.addEventListener('focus',()=>{focused=true;update();});span.addEventListener('blur',()=>{focused=false;update();});span.addEventListener('bili-kana-hint-change',update);}for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';for(const text of line.querySelectorAll(':scope > div > span')){text.style.display=full?'block':'-webkit-box';text.style.overflow=full?'visible':'hidden';text.style.setProperty('-webkit-box-orient','vertical');text.style.setProperty('-webkit-line-clamp',full?'unset':String(lines));text.dispatchEvent(new Event('bili-kana-hint-change'));}}

 function addBelow(target,original,id,earlyParent){if(!target||!original)return;const rawEnglish=withoutCommentEmotes(englishTexts.get(id),id),english=rawEnglish&&(sameContent(rawEnglish,original)||sameContent(rawEnglish,visibleText(target)))?null:rawEnglish,same=sameContent(visibleText(target),original),rawJapanese=withoutCommentEmotes(japaneseTexts.get(id),id),japanese=rawJapanese&&!sameContent(rawJapanese,original)&&!sameContent(rawJapanese,visibleText(target))?rawJapanese:null;let line=placedLines.get(target)||target.nextElementSibling;if(!line?.classList.contains('bili-ja-zh-original'))line=null;if(line&&!line.isConnected)line=null;if(!enabled||(same&&!english&&!japanese)){line?.remove();return;}if(!line){line=document.createElement('div');line.className='bili-ja-zh-original';line.style.cssText='display:block;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.92em;line-height:1.6;margin:5px 0 8px;padding:4px 0 4px 10px;border-left:2px solid #00aeec;color:var(--text2,#8293a4);font-weight:400;';if(earlyParent)earlyParent.append(line);else target.after(line);placedLines.set(target,line);}const signature=JSON.stringify([id,original,english,japanese,same]);if(line.dataset.signature===signature){if(id.endsWith(':title'))titleDisplay(line);else if(id.startsWith('dyn:')&&id.endsWith(':desc'))for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';return;}line.dataset.fontRegion=id.startsWith('comment:')||target.closest('#content-text,#contents')||target.getRootNode().host?.matches('bili-rich-text')?'comments':id.startsWith('dyn:')?'dynamic':target.closest('#reco_list,.recommend-list,.video-page-card-small')?'recommend':target.getRootNode().host?.id==='bili-mobile-app'?clientRegion(target.getRootNode()):fontPage();line.dataset.signature=signature;line.replaceChildren();for(const [label,text,lang] of [['中文原文',same?'':original,'zh-CN'],['日本語',japanese,'ja'],['English',english,'en']]){if(!text)continue;const row=document.createElement('div');row.lang=lang;row.style.marginTop='3px';const caption=document.createElement('small');caption.textContent=label;caption.style.cssText='display:block;font-size:10px;opacity:.7';const span=document.createElement('span');span.textContent=text;if(lang==='ja'&&!target.closest('.rcmd-tab .video-page-card-small'))bindKana(span,text);row.append(caption,span);line.append(row);}if(id.endsWith(':title'))titleDisplay(line);else if(id.startsWith('dyn:')&&id.endsWith(':desc'))for(const caption of line.querySelectorAll('small'))caption.style.display=titleLabels?'block':'none';}
 function commentText(renderer){return renderer.shadowRoot?.querySelector('bili-rich-text')?.shadowRoot?.querySelector('#contents');}
 function resetComment(target){const state=commentLayouts.get(target);if(!state)return;state.control?.remove();target.style.cssText=state.style;state.wrapper.replaceWith(...state.wrapper.childNodes);commentLayouts.delete(target);}
 const commentMeasurement=document.createElement('canvas').getContext('2d');
 function layoutComment(target){
  if(!target)return;
  const line=placedLines.get(target);
  if(!line?.isConnected){resetComment(target);return;}
  let state=commentLayouts.get(target);
  if(!state){
   const wrapper=document.createElement('div');
   wrapper.className='bili-comment-languages';
   target.before(wrapper);
   state={wrapper,style:target.style.cssText};
   commentLayouts.set(target,state);
   wrapper.append(target,line);
  }
  const {wrapper}=state;
  const original=visibleText(target),identity=JSON.parse(line.dataset.signature)[0];
  if(state.identity!==identity||state.original!==original){state.identity=identity;state.original=original;state.expanded=false;}
  const rows=[...line.children],spans=rows.map(row=>row.querySelector('span'));
  const texts=[original,...spans.map(span=>span.textContent)];
  const width=wrapper.clientWidth,font=getComputedStyle(target).font,ja=isJapanese();
  const fontKeys=rows.map(row=>fontSize('comments',row.lang));
  const key=JSON.stringify([texts,width,font,fontKeys,state.expanded,foldLimit,ja]);
  if(state.layoutKey===key&&state.line===line)return;
  state.layoutKey=key;
  state.line=line;
  const order=lang=>lang==='zh-CN'?0:lang==='en'?1:2;
  const ctx=commentMeasurement;
  ctx.font=font;
  const needed=texts.reduce((sum,text)=>sum+ctx.measureText(text).width,0)+24*(texts.length-1);
  const short=texts.every(text=>text.length<=60&&!text.includes('\n'))&&needed<=width;
  wrapper.style.cssText='min-width:0;max-width:100%;';
  wrapper.style.display=short?'flex':'block';
  for(const caption of line.querySelectorAll('small'))caption.style.display='none';
  if(short){
   wrapper.style.flexWrap='wrap';
   wrapper.style.alignItems='baseline';
   wrapper.style.columnGap='16px';
   target.style.cssText=state.style+';display:block;flex:0 0 auto;width:auto;max-width:100%;margin:0;order:'+(ja?2:0)+';';
   line.style.cssText='display:contents;';
   for(const row of rows)row.style.cssText='display:block;min-width:0;margin:0;order:'+order(row.lang)+';';
   const items=[{el:target,order:ja?2:0},...rows.map(el=>({el,order:order(el.lang)}))].sort((a,b)=>a.order-b.order);
   for(const {el} of items.slice(1)){el.style.borderLeft='1px solid var(--text3,#777)';el.style.paddingLeft='10px';}
  }else{
   for(const row of rows)row.style.cssText='margin-top:3px;order:'+order(row.lang)+';';
   target.style.cssText=state.style;
   line.style.cssText='display:flex;flex-direction:column;gap:3px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.92em;line-height:1.6;margin:5px 0 8px;padding:4px 0 4px 10px;border-left:2px solid #00aeec;color:var(--text2,#8293a4);font-weight:400;';
  }
  applyTranslationFonts(line);
  foldComment(state,spans,short);
 }
 function foldComment(state,spans,short){
  for(const span of spans){
   span.style.display=short?'':'-webkit-box';
   span.style.overflow=short?'':'hidden';
   span.style.setProperty('-webkit-box-orient',short?'':'vertical');
   span.style.setProperty('-webkit-line-clamp',short?'':String(foldLimit));
  }
  const clipped=!short&&spans.some(span=>{
   const lineHeight=parseFloat(getComputedStyle(span).lineHeight);
   return span.scrollHeight-span.clientHeight>lineHeight/2;
  });
  if(state.expanded&&clipped){
   for(const span of spans){span.style.display='block';span.style.overflow='visible';span.style.removeProperty('-webkit-line-clamp');}
  }
  if(!clipped){state.control?.remove();state.control=null;return;}
  if(!state.control){
   const control=document.createElement('button');
   control.type='button';
   control.className='bili-translation-expand';
   control.style.cssText='display:block;border:0;background:none;color:#00aeec;padding:4px 0;margin:3px 0;font:inherit;cursor:pointer;';
   control.onclick=event=>{event.preventDefault();event.stopPropagation();state.expanded=!state.expanded;schedule();};
   state.control=control;
   state.wrapper.append(control);
  }
  const label=state.expanded?'收起译文':'展开完整译文';
  if(state.control.textContent!==label)state.control.textContent=label;
  state.control.setAttribute('aria-expanded',String(!!state.expanded));
 }
 function commentScope(el){
  const data=el.data,oid=commentOid(data),type=safeCommentId(data?.type);
  if(oid&&type)return {oid,type};
  for(let root=el.getRootNode();root?.host;root=root.host.getRootNode()){
   if(root.host.tagName!=='BILI-COMMENTS')continue;
   const [hostType,hostOid]=(root.host.getAttribute('data-params')||'').split(',');
   return {type:type||safeCommentId(hostType),oid:oid||safeCommentId(hostOid)};
  }
  return null;
 }
 function translateComment(el){
  const data=el.data,scope=commentScope(el),id=commentId(data);
  if(!scope?.oid||!scope.type||!id)return;
  const key=scope.oid+':'+id;
  if(!originals.has(key)&&typeof data.content?.message==='string')collect(data,scope.oid);
  const cached=originals.get(key),target=commentText(el);
  if(cached){
   if(target&&data.content?.message&&target.dataset.biliBaseFull!==data.content.message)target.dataset.biliBaseFull=data.content.message;
   addBelow(target,cached,key);layoutComment(target);
   requestCommentTranslation(scope,data,id,'en');
   if(!isJapanese())requestCommentTranslation(scope,data,id,'ja');
  }else{
   request('root:'+key,commentThreadURL(scope,data,id),d=>collect(d,scope.oid),'zh',true);
  }
 }
 const commentVisibility=new Map();
 let commentObserver=null,commentMargin=0;
 function stopObservingComments(){
  commentObserver?.disconnect();
  commentObserver=null;
  commentVisibility.clear();
 }
 function comments(native){
  const renderers=commentRenderers(native);
  if(!renderers.length){stopObservingComments();return;}
  const margin=Math.ceil(innerHeight/2);
  if(!commentObserver||commentMargin!==margin){
   stopObservingComments();
   commentMargin=margin;
   // Leave native rows in document flow. Let the browser test visibility
   // asynchronously instead of measuring every reply before translating.
   commentObserver=new IntersectionObserver((entries,observer)=>{
    if(observer!==commentObserver)return;
    for(const {target,isIntersecting,boundingClientRect} of entries){
     if(!commentVisibility.has(target))continue;
     const nearby=isIntersecting&&boundingClientRect.width>0;
     const wasNearby=commentVisibility.get(target);
     commentVisibility.set(target,nearby);
     if(nearby&&!wasNearby&&enabled&&!document.hidden&&target.isConnected)translateComment(target);
    }
   },{rootMargin:margin+'px 0px'});
  }
  const current=new Set(renderers);
  for(const el of commentVisibility.keys())if(!current.has(el)){
   commentObserver.unobserve(el);
   commentVisibility.delete(el);
  }
  for(const el of renderers){
   if(!commentVisibility.has(el)){
    commentVisibility.set(el,false);
    commentObserver.observe(el);
   }else if(commentVisibility.get(el))translateComment(el);
  }
 }
 const titleCacheKey='bili-title-session-cache-v1',titleCache=new Map();let titleCacheTimer;try{const values=JSON.parse(sessionStorage.getItem(titleCacheKey)||'[]');for(const entry of values)if(entry&&/^BV[\w]+$/.test(entry.bv)&&Date.now()-entry.time<21600000&&entry.time<=Date.now()&&entry.zh?.title){titleCache.set(entry.bv,entry);videos.set(entry.bv,entry.zh);if(typeof entry.ja==='string')japaneseTexts.set(entry.bv+':title',entry.ja);if(typeof entry.en==='string')englishTexts.set(entry.bv+':title',entry.en);}}catch{};
 function cacheTitle(bv,locale,value){
  if(!value||typeof value.title!=='string'||value.title.length>1000)return;
  const entry=titleCache.get(bv)||{bv};
  entry.time=Date.now();
  const original=videos.get(bv)?.title;
  if(locale==='zh')entry.zh={title:value.title,desc:''};
  else{
   entry[locale]=value.title;
   if(!entry.zh&&original)entry.zh={title:original,desc:''};
  }
  titleCache.delete(bv);titleCache.set(bv,entry);
  while(titleCache.size>200)titleCache.delete(titleCache.keys().next().value);
  if(!titleCacheTimer)titleCacheTimer=setTimeout(()=>{
   titleCacheTimer=null;
   try{sessionStorage.setItem(titleCacheKey,JSON.stringify([...titleCache.values()]));}catch{}
  },500);
 }
 if(globalThis.BiliVideoStartup){
  const resumeVideoFeatures=()=>{resumeVideoCommentTranslations();drain();schedule();};
  document.addEventListener('bili-video-playback-ready',resumeVideoFeatures);
  if(!globalThis.BiliVideoStartup.waiting())queueMicrotask(resumeVideoFeatures);
  document.addEventListener('loadeddata',event=>{
   if(event.target.matches?.('.player-wrap video,.bpx-player-container video'))resumeVideoCommentTranslations();
  },true);
 }
 function videoData(bv,includeJapanese=!isJapanese(),recommendation=false){
  if(!enabled||(!recommendation&&globalThis.BiliVideoStartup?.waiting()))return videos.get(bv);
  const url='https://api.bilibili.com/x/web-interface/view?bvid='+encodeURIComponent(bv);
  if(!videos.has(bv))request('video:'+bv,url,d=>{
   if(d.bvid!==bv)return;
   videos.set(bv,{title:d.title,desc:d.desc});cacheTitle(bv,'zh',d);
  },'zh',false,undefined,recommendation);
  if(includeJapanese&&!japaneseTexts.has(bv+':title'))request('video-ja:'+bv,url,d=>{
   if(d.bvid!==bv)return;
   japaneseTexts.set(bv+':title',d.title);cacheTitle(bv,'ja',d);
  },'ja',false,undefined,recommendation);
  if(!englishTexts.has(bv+':title'))request('video-en:'+bv,url,d=>{
   if(d.bvid!==bv)return;
   englishTexts.set(bv+':title',d.title);englishTexts.set(bv+':desc',d.desc);cacheTitle(bv,'en',d);
  },'en',false,undefined,recommendation);
  return videos.get(bv);
 }
 const cardTranslations=new Map();
 function cardHidden(card){
  if(!card.isConnected||card.hidden||card.hasAttribute('data-bili-blocked-card')||card.querySelector('.blockedOverlay'))return true;
  const style=getComputedStyle(card);
  return style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||!card.getClientRects().length;
 }
 function syncCardTranslation(card,state){
  if(!card.isConnected||!state.line.isConnected){
   state.observer.disconnect();if(!card.isConnected)state.line.remove();cardTranslations.delete(card);return;
  }
  const display=cardHidden(card)?'none':'grid';
  if(state.line.style.display!==display)state.line.style.display=display;
 }
 function trackCardTranslation(card,line){
  let state=cardTranslations.get(card);
  if(state){if(state.line!==line){state.line.remove();state.line=line;state.layout=null;}return state;}
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.target===card&&r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.('.blockedOverlay'))))syncCardTranslation(card,state);
  });
  observer.observe(card,{attributes:true,attributeFilter:['style','class','hidden','data-bili-blocked-card'],childList:true,subtree:true});
  state={observer,line,layout:null};cardTranslations.set(card,state);return state;
 }
 function layoutCard(card,title=card.querySelector('.bili-dyn-card-video__title')){
  const line=title&&placedLines.get(title);
  if(!line?.isConnected)return;
  const state=trackCardTranslation(card,line);
  if(line.previousElementSibling!==card)card.after(line);
  const key=line.dataset.signature;
  if(state.layout===key)return;
  state.layout=key;
  line.style.cssText='display:grid;gap:12px;padding:0;border:0;margin:6px 0 4px;min-width:0;max-width:100%;box-sizing:border-box;font-size:13px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text2,#8293a4);font-weight:400;';
  const fixedGap=earlyHeadingLayout.matches&&document.documentElement.hasAttribute('data-bili-recommend-space')&&card.matches(leadSelector)&&card.closest('.rcmd-tab');
  line.style.marginTop=fixedGap?'-6px':(6-(parseFloat(getComputedStyle(card).marginBottom)||0))+'px';
  const rows=[...line.children],ja=rows.find(r=>r.lang==='ja'),en=rows.find(r=>r.lang==='en');
  const paired=ja&&en||fixedGap&&nativeLocale()==='zh'&&(ja||en)&&!titleFull&&!titleLabels&&!rows.some(r=>r.lang==='zh-CN');
  line.style.gridTemplateColumns=paired?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)';
  for(const row of rows){
   row.style.minWidth='0';row.style.marginTop='0';
   if(paired)row.style.gridColumn=row===ja?'1':row===en?'2':'1 / -1';
  }
  if(paired&&en&&card.matches('.video-page-card-small')){en.style.borderLeft='1px solid #00aeec';en.style.paddingLeft='6px';}
 }
 const earlyHeadingLayout=matchMedia('(max-width:699px) and (orientation:portrait)');
 // The SPA's __INITIAL_STATE__ belongs to its first video. Always key paint by
 // the link now in the card, not by route, index, or the previous title node.
 const leadSelector=':is(.next-play,.rec-list)>.video-page-card-small';
 let leadRoot,leadQueued=false,leadIds=[],leadItems=[];
 function leadEnabled(){
  return enabled&&!document.hidden&&earlyHeadingLayout.matches&&nativeLocale()==='zh'&&
   location.pathname.includes('/video/')&&!clientOwnsPage()&&document.documentElement.classList.contains('bili-mobile-web');
 }
 function setLeadIds(ids){
  if(ids.length===leadIds.length&&ids.every((id,i)=>id===leadIds[i]))return;
  leadIds=ids;
  // Promote pending work rather than creating a second request or extra network slot.
  for(let i=ids.length-1;i>=0;i--){
   const promoted=[];
   for(let j=recommendationQueue.length-1;j>=0;j--)
    if(recommendationQueue[j].bv===ids[i])promoted.unshift(...recommendationQueue.splice(j,1));
   recommendationQueue.unshift(...promoted);
  }
 }
 function clearPreview(card){
  card.removeAttribute('data-bili-early-ja');
  card.removeAttribute('data-bili-early-en');
 }
 function drawLead({card,target,bv}){
  const prev=cardTranslations.get(card)?.line;
  if(prev&&prev!==placedLines.get(target))prev.remove();
  const title=target?.getAttribute('title')?.trim()||target?.textContent?.trim();
  if(!bv||!title||card.hasAttribute('data-bili-blocked-card')){
   clearPreview(card);prev?.remove();return;
  }
  if(!videos.has(bv)&&!/(?:\.\.\.|…)$/.test(title))videos.set(bv,{title,desc:''});
  const data=videoData(bv,true,true),key=bv+':title';
  if(!data?.title){clearPreview(card);prev?.remove();return;}
  if(document.querySelector('#app[data-server-rendered]')){
   // Before Vue takes ownership, fill the reserved CSS boxes only. Adding
   // sibling nodes here would invalidate hydration and recreate the cards.
   if(!titleFull&&!titleLabels&&sameContent(title,data.title)){
    for(const [lang,value] of [['ja',japaneseTexts.get(key)],['en',englishTexts.get(key)]]){
     const name='data-bili-early-'+lang;
     if(!value||sameContent(title,value))card.removeAttribute(name);
     else if(card.getAttribute(name)!==value)card.setAttribute(name,value);
    }
   }else clearPreview(card);
   return;
  }
  addBelow(target,data.title,key);
  const line=placedLines.get(target);
  if(line?.isConnected){layoutCard(card,target);applyTranslationFonts(line);}
  clearPreview(card);
 }
 function syncLead(){
  leadQueued=false;
  // Vue may replace the entire card while leaving the extension's sibling
  // attached. Retire that sibling in the same mutation batch, not at boot.
  for(const e of leadItems){
   if(e.card.isConnected!==false)continue;
   const state=cardTranslations.get(e.card);
   if(state)syncCardTranslation(e.card,state);
   placedLines.get(e.target)?.remove();
  }
  if(!leadEnabled()){
   for(const e of leadItems)clearPreview(e.card);
   leadItems=[];setLeadIds([]);leadObserver.disconnect();leadRoot=null;return;
  }
  const root=document.querySelector('.rcmd-tab');
  if(root?.hasAttribute?.('data-bili-related-stale'))return;
  if(!root){if(leadRoot&&!leadRoot.isConnected){leadObserver.disconnect();leadRoot=null;leadItems=[];}return;}
  const ssr=document.querySelector('#app[data-server-rendered]');
  if(ssr)watchRecommendationHydration(ssr);
  if(root!==leadRoot){
   leadObserver.disconnect();leadRoot=root;
   leadObserver.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['href','title','data-bili-blocked-card']});
  }
  const cards=[...root.querySelectorAll(leadSelector+':not([data-bili-blocked-card])')].slice(0,2);
  for(const e of leadItems)if(!cards.includes(e.card))clearPreview(e.card);
  leadItems=cards.map(card=>{
   const target=card.querySelector('.title');
   const bv=target?.closest('a[href*="/video/"]')?.pathname?.match(/\/video\/(BV[\da-zA-Z]{10})(?:\/|$)/)?.[1];
   return {card,target,bv};
  });
  if(!cards.length)return;
  setLeadIds(leadItems.map(e=>e.bv).filter(Boolean));
  for(const item of leadItems)drawLead(item);
 }
 function queueLead(){
  if(!leadQueued){leadQueued=true;queueMicrotask(syncLead);}
 }
 const leadObserver=new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='attributes'?(r.attributeName==='data-bili-blocked-card'||r.target.matches('.title,a[href*="/video/"]')):
    r.target.matches?.('.title')||[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.('.video-page-card-small,.next-play,.rec-list,.recommend-list-v1,.card-box,.title,a[href*="/video/"]'))){
    queueLead();return;
   }
  }
 });
 document.addEventListener('visibilitychange',queueLead);
 earlyHeadingLayout.addEventListener('change',queueLead);
 // Reuse the detail response already inspected by the audio/subtitle adapter.
 document.addEventListener('bili-current-related',event=>{
  const {bv,items}=event.detail||{};
  if(!leadEnabled()||!bv||!location.pathname.includes('/video/'+bv)||!Array.isArray(items))return;
  primeRecommendationTitles(bv,items);
 });
 let primedRecommendationVideo;
 function primeRecommendationTitles(bv,updated){
  if(!enabled||!bv||(!updated&&bv===primedRecommendationVideo)||document.hidden||!earlyHeadingLayout.matches||
     !document.documentElement.classList.contains('bili-mobile-web'))return;
  const state=window.__INITIAL_STATE__;
  const items=updated||(state?.videoData?.bvid===bv&&state.related);
  if(!Array.isArray(items)||!items.length)return;
  setLeadIds(items.slice(0,2).map(item=>item?.bvid).filter(Boolean));
  primedRecommendationVideo=bv;
  const chinesePage=nativeLocale()==='zh';
  let prefetched=0;
  for(const item of items){
   if(!/^BV[\da-zA-Z]+$/.test(item?.bvid))continue;
   if(chinesePage&&!videos.has(item.bvid)&&typeof item.title==='string'&&item.title.trim())
    videos.set(item.bvid,{title:item.title,desc:item.desc||''});
   if(prefetched<2){videoData(item.bvid,!isJapanese(),true);prefetched++;}
  }
 }
 const canAnchorHeading=CSS.supports('position-anchor:--bili-video-heading')&&CSS.supports('width:anchor-size(width)');
 let observedHeading;
 const headingChanges=new MutationObserver(()=>{
  if(!observedHeading?.isConnected){headingChanges.disconnect();observedHeading=null;return;}
  if(!leadEnabled()||!showVideoTitle||document.querySelector('#app[data-server-rendered]'))return;
  videoHeading(false);
 });
 function bindNativeHeading(target){
  if(observedHeading===target)return;
  headingChanges.disconnect();observedHeading=target;
  if(target)headingChanges.observe(target,{childList:true,subtree:true,characterData:true});
 }
 let earlyHeading=null,startupPainted=false;
 // Reuse the existing document observer until both native targets are parsed.
 // No layout reads, broad rerender or network work just to reveal a cache hit.
 function paintStartupTitles(){
  const app=document.getElementById('app');
  if(!app?.hasAttribute('data-server-rendered'))return;
  const root=app.querySelector('.rcmd-tab');
  const title=app.querySelector('.video-info-container h1.video-title');
  if(!root&&!title)return;
  const bv=location.pathname.match(/\/video\/(BV[\da-zA-Z]{10})(?:\/|$)/)?.[1];
  if(!bv)return;
  if(!earlyHeading&&title?.textContent?.trim()&&canAnchorHeading&&showVideoTitle&&!titleFull&&
     (japaneseTexts.has(bv+':title')||englishTexts.has(bv+':title'))&&
     sameContent(title.textContent,videos.get(bv)?.title||''))videoHeading(true);
  if(root&&leadRoot!==root)queueLead();
  startupPainted=!!root&&!!title?.textContent?.trim();
 }
 function videoHeading(early=false){
  const heading=document.querySelector('.video-info-container .video-info-title');
  const target=heading?.querySelector('h1.video-title');
  const container=heading?.parentElement;
  if(earlyHeading&&placedLines.get(target)!==earlyHeading){
   earlyHeading.remove();
   earlyHeading=null;
  }
  if(!target||!container)return;
  const bv=globalThis.BiliWatchLaterRoute?.matches()?BiliWatchLaterRoute.videoId():location.pathname.match(/\/(?:ja\/)?video\/(BV\w+)/)?.[1];
  const localTitle=showVideoTitle&&leadEnabled()&&!globalThis.BiliWatchLaterRoute?.matches();
  bindNativeHeading(localTitle?target:null);
  const data=showVideoTitle&&bv?videoData(bv):null;
  // The URL often changes a few seconds before the native h1. Do not
  // render the next Chinese title as a translation under the old h1.
  if(localTitle&&data?.title&&!sameContent(visibleText(target),data.title)){
   const old=placedLines.get(target);
   if(old?.isConnected){
    let original;try{original=JSON.parse(old.dataset.signature)[1];}catch{}
    if(!original||!sameContent(visibleText(target),original))old.remove();
   }
   return;
  }
  if(!data){
   placedLines.get(target)?.remove();
   if(!early)container.classList.remove('bili-translated-video-heading');
   return;
  }
  addBelow(target,data.title,bv+':title',early?document.body:null);
  const line=placedLines.get(target);
  if(!early)container.classList.toggle('bili-translated-video-heading',!!line?.isConnected);
  if(!line?.isConnected)return;
  if(!line.classList.contains('bili-video-heading-translation')){
   line.classList.add('bili-video-heading-translation');
   line.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 8px;margin:3px 0 0;padding:0;border:0;font-size:.88em;line-height:1.35;color:var(--text2,#8293a4);font-weight:400;overflow-wrap:anywhere;';
  }
  line.toggleAttribute('data-bili-early-title',early);
  if(early){
   applyTranslationFonts(line);
   earlyHeading=line;
  }else{
   if(heading.nextElementSibling!==line)heading.after(line);
   earlyHeading=null;
  }
 }
 function primeVideoHeading(){
  const bv=location.pathname.match(/\/video\/(BV\w+)(?:\/|$)/)?.[1];
  if(!bv||!enabled)return;
  primeRecommendationTitles(bv);
  queueLead();
  if(!showVideoTitle)return;
  const state=window.__INITIAL_STATE__?.videoData;
  if(nativeLocale()==='zh'&&state?.bvid===bv&&state.title&&!videos.has(bv))
   videos.set(bv,{title:state.title,desc:state.desc});
  videoData(bv);
  if(!startupPainted&&document.body&&leadEnabled())paintStartupTitles();
 }
 syncStartupSpacing();
 document.addEventListener('bili-video-initial-state',primeVideoHeading,{once:true});
 document.addEventListener('DOMContentLoaded',primeVideoHeading,{once:true});
 function titles(){videoHeading();for(const card of document.querySelectorAll('a.bili-dyn-card-video[href*="/video/"]')){const id=card.href.match(/\/video\/(BV\w+)/)?.[1];if(!id)continue;const rect=card.getBoundingClientRect();if(!videos.has(id)&&(rect.top>innerHeight*2||rect.bottom< -innerHeight))continue;if(cardHidden(card))continue;const data=videoData(id);if(!data)continue;addBelow(card.querySelector('.bili-dyn-card-video__title'),data.title,id+':title');layoutCard(card);}}

 const nativeTitleSelector='.bili-video-card__info--tit,.bili-video-card__info--title,.video-page-card-small .title';
 const recommendationTitleSelector='.rcmd-tab .video-page-card-small .title';
 const nearbyTitles=new Set(),observedTitles=new WeakSet();
 const titleObserver=new IntersectionObserver(entries=>{
  let changed=false;
  for(const {target,isIntersecting} of entries){
   if(isIntersecting&&!nearbyTitles.has(target)){nearbyTitles.add(target);changed=true;}
   else if(!isIntersecting)nearbyTitles.delete(target);
  }
  if(changed)schedule();
 },{rootMargin:'300px 0px'});
 function domesticCards(onlyRecommendations=false,renderTitles=true){
  const selector=onlyRecommendations?recommendationTitleSelector:nativeTitleSelector;
  for(const target of document.querySelectorAll(selector))if(!observedTitles.has(target)){
   observedTitles.add(target);titleObserver.observe(target);
  }
  if(!renderTitles)return;
  for(const target of nearbyTitles){
   if(!target.isConnected){titleObserver.unobserve(target);observedTitles.delete(target);nearbyTitles.delete(target);continue;}
   if(onlyRecommendations&&!target.matches(recommendationTitleSelector)||target.closest('[data-bili-related-stale]'))continue;
   const link=target.closest('a[href*="/video/"]')||target.querySelector('a[href*="/video/"]'),bv=link?.href.match(/\/video\/(BV\w+)/)?.[1];
   if(!bv)continue;
   const card=target.closest('.video-page-card-small,.bili-video-card');
   if(card?.hasAttribute('data-bili-blocked-card'))continue;
   const recommendation=earlyHeadingLayout.matches&&!!card?.closest('.rcmd-tab')&&
    document.documentElement.classList.contains('bili-mobile-web');
   const data=videoData(bv,!isJapanese(),recommendation);
   if(data){
    addBelow(target,data.title,bv+':title');
    if(card?.matches('.video-page-card-small'))layoutCard(card,target);
    const line=placedLines.get(target);
    if(onlyRecommendations&&line?.isConnected)applyTranslationFonts(line);
   }
  }
 }
 let pendingRecommendationRoot,recommendationHydrationObserver;
 function watchRecommendationHydration(app){
  if(pendingRecommendationRoot===app)return;
  recommendationHydrationObserver?.disconnect();
  pendingRecommendationRoot=app;
  recommendationHydrationObserver=new MutationObserver(()=>{
   if(app.hasAttribute('data-server-rendered'))return;
   if(leadEnabled()&&showVideoTitle&&!titleFull&&(earlyHeading||!uiReady))videoHeading(false);
   queueLead();schedule();
  });
  recommendationHydrationObserver.observe(app,{attributes:true,attributeFilter:['data-server-rendered']});
 }
 function collectTranslation(data,locale,oid){
  const texts=locale==='ja'?japaneseTexts:englishTexts;
  visitCommentEntries(data,oid,(entry,key)=>{
   const text=entry.translated_content?.message;
   if(typeof text==='string'&&normalize(text)!==normalize(entry.content?.message))texts.set(key,text);
  });
 }
 function commentThreadURL(scope,data,id){
  const root=safeCommentId(data.root_str)||safeCommentId(data.root)||id;
  return 'https://api.bilibili.com/x/v2/reply/reply?'+new URLSearchParams({type:scope.type,oid:scope.oid,root,pn:1,ps:20});
 }
 function requestCommentTranslation(scope,data,id,locale){
  if(!clientOwnsPage()&&waitingForCommentTranslation())return;
  const key=scope.oid+':'+id,texts=locale==='ja'?japaneseTexts:englishTexts;
  if(texts.has(key)||pendingCommentLocales.has(locale+':'+key))return;
  const url=commentThreadURL(scope,data,id);
  request('root-'+locale+':'+url,url,d=>{collectTranslation(d,locale,scope.oid);if(!texts.has(key))texts.set(key,null);},locale,true);
 }
 function storeFeed(item,locale){if(!item?.id_str||!item.modules)return;const id=item.id_str;let entry=feedVersions.get(id);if(!entry){entry={};feedVersions.set(id,entry);}entry[locale]=item;if(locale==='ja'){const text=item.modules?.module_dynamic?.desc?.text||item.modules?.module_dynamic?.major?.opus?.summary?.text;if(text)japaneseTexts.set('dyn:'+id+':desc',text);}if(locale==='en'){const text=item.modules?.module_dynamic?.desc?.text||item.modules?.module_dynamic?.major?.opus?.summary?.text;if(text)englishTexts.set('dyn:'+id+':desc',text);}const archive=item.modules?.module_dynamic?.major?.archive;if(archive?.bvid){if(locale==='ja')japaneseTexts.set(archive.bvid+':title',archive.title);if(locale==='zh')videos.set(archive.bvid,{title:archive.title,desc:archive.desc});if(locale==='en'){const zh=videos.get(archive.bvid);englishTexts.set(archive.bvid+':title',normalize(archive.title)!==normalize(zh?.title)?archive.title:null);englishTexts.set(archive.bvid+':desc',normalize(archive.desc)!==normalize(zh?.desc)?archive.desc:null);}}if(item.orig)storeFeed(item.orig,locale);}
 function storeFeedPage(data,locale){
  for(const item of data.items||[data.item].filter(Boolean))storeFeed(item,locale);
 }
 function replayFeed(url,source){
  if(!enabled)return;
  let target;
  try{target=new URL(url,location.href);}catch{return;}
  if(target.hostname!=='api.bilibili.com'||!/^\/x\/polymer\/web-dynamic\/v1\/(feed\/all|feed\/space|detail)$/.test(target.pathname))return;
  let sourceLocale;
  if(source){
   const localeQuery=target.searchParams.get('x-bili-locale-json');
   if(!localeQuery&&nativeLocale()==='zh')sourceLocale='zh';
   else try{
    const locale=JSON.parse(localeQuery)?.c_locale?.language;
    if(['zh','ja','en'].includes(locale))sourceLocale=locale;
   }catch{}
   if(sourceLocale){storeFeedPage(source,sourceLocale);schedule();}
  }
  target.searchParams.delete('x-bili-locale-json');
  const base=target.href;
  if(feedRequests.has(base))return;
  feedRequests.add(base);
  for(const locale of (isJapanese()?['zh','en']:['zh','ja','en'])){
   if(locale!==sourceLocale)request('feed-'+locale+':'+base,base,data=>storeFeedPage(data,locale),locale);
  }
 }
 function inspectFeed(url,json){if(json?.code===0&&json.data)replayFeed(url,json.data);}
 function dynamicPosts(){for(const node of document.querySelectorAll('.bili-dyn-item')){const view=node.__vue__?.data||node.__vue__?.$props?.data;if(!view?.id_str)continue;const versions=feedVersions.get(view.id_str);if(!versions?.zh){const rect=node.getBoundingClientRect();if(rect.top<innerHeight*2&&rect.bottom> -innerHeight)replayFeed('https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id='+encodeURIComponent(view.id_str));continue;}const pair=(container,zh,en,id)=>{const target=container?.querySelector('.bili-rich-text__content');const original=zh?.modules?.module_dynamic?.desc?.text;const nativeItem=id===view.id_str?view:view.orig;if(target&&nativeItem?.modules?.module_dynamic?.desc?.text)target.dataset.biliBaseFull=nativeItem.modules.module_dynamic.desc.text;const japanese=feedVersions.get(id)?.ja?.modules?.module_dynamic?.desc?.text;if(japanese)japaneseTexts.set('dyn:'+id+':desc',japanese);if(en?.modules?.module_dynamic?.desc?.text)englishTexts.set('dyn:'+id+':desc',en.modules.module_dynamic.desc.text);addBelow(target,original,'dyn:'+id+':desc');};const zh=versions.zh,en=versions.en;const body=node.querySelector('.bili-dyn-content');if(view.orig){pair(body?.querySelector('.bili-dyn-content__forw__desc'),zh,en,view.id_str);pair(body?.querySelector('.bili-dyn-content__orig__desc'),zh.orig,en?.orig,view.orig.id_str);}else pair(body?.querySelector('.bili-dyn-content__orig__desc'),zh,en,view.id_str);}}

 const compactCardSheet=new CSSStyleSheet();
 compactCardSheet.replaceSync(`
  [data-bili-compact-video-title]{white-space:normal;overflow-wrap:anywhere}
  [data-bili-compact-video-title]+.bili-ja-zh-original{
   display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 calc(5px * var(--u,1))!important;
   padding:0 var(--bili-card-title-inset,0)!important;border:0!important;
   margin:calc(3px * var(--u,1)) 0!important;white-space:normal!important
  }
  [data-bili-compact-video-title]+.bili-ja-zh-original>div{
   grid-row:1;min-width:0;margin:0!important;font-size:calc(10px * var(--u,1));line-height:1.25!important
  }
  [data-bili-compact-video-title]+.bili-ja-zh-original>[lang=ja]{grid-column:1}
  [data-bili-compact-video-title]+.bili-ja-zh-original:has(>[lang=ja])>[lang=en]{grid-column:2;padding-inline-start:calc(5px * var(--u,1));border-inline-start:1px solid #ffffff20}
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=ja]))>[lang=en],
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=en]))>[lang=ja]{grid-column:1/-1}
  [data-bili-compact-video-title]+.bili-ja-zh-original>:not([lang=ja],[lang=en]),
  [data-bili-compact-video-title]+.bili-ja-zh-original small,
  [data-bili-compact-video-title]+.bili-ja-zh-original:not(:has(>[lang=ja],>[lang=en])){display:none!important}
  [data-bili-compact-video-title]+.bili-ja-zh-original>div>span{
   display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:var(--bili-card-translation-lines,2)!important;
   overflow:hidden!important;overflow-wrap:anywhere
  }
 `);
 const clientTargetSelector='[data-bili-video],[data-bili-dynamic]';
 const clientScopes=new WeakMap();
 function observeClientScope(root,scope){
  const previous=clientScopes.get(root);
  if(previous?.scope===scope)return previous;
  if(previous){previous.observer.disconnect();clientScopes.delete(root);}
  if(!scope)return null;
  const state={scope,targets:new Set(),nearby:new Set(),observer:new IntersectionObserver(entries=>{
   if(clientScopes.get(root)!==state)return;
   let entered=false;
   for(const {target,isIntersecting,boundingClientRect} of entries){
    if(isIntersecting&&boundingClientRect.width&&state.targets.has(target)){
     if(!state.nearby.has(target)){state.nearby.add(target);entered=true;}
    }else state.nearby.delete(target);
   }
   if(entered&&!document.hidden&&visibleTranslationRoot(root)&&clientContent(root)===scope)renderClientTargets(root.host,state);
  },{root:scope===root?null:scope,rootMargin:'0px 0px 300px'})};
  clientScopes.set(root,state);
  scope.querySelectorAll(clientTargetSelector).forEach(target=>observeClientTarget(state,target));
  return state;
 }
 function observeClientTarget(state,target){
  if(state.targets.has(target))return;
  state.targets.add(target);
  state.observer.observe(target);
 }
 function updateClientTargets(root,records){
  const state=clientScopes.get(root);
  if(!state)return;
  const {scope,targets,nearby,observer}=state;
  function remove(target){
   if(scope.contains(target)||!targets.delete(target))return;
   nearby.delete(target);
   observer.unobserve(target);
  }
  function add(target){if(scope.contains(target))observeClientTarget(state,target);}
  function visit(node,apply){
   if(node.nodeType!==Node.ELEMENT_NODE||node.matches('.bili-ja-zh-original'))return;
   if(node.matches(clientTargetSelector))apply(node);
   node.querySelectorAll(clientTargetSelector).forEach(apply);
  }
  for(const record of records){
   if(record.target.closest?.('.bili-ja-zh-original'))continue;
   for(const node of record.removedNodes)visit(node,remove);
   for(const node of record.addedNodes)visit(node,add);
  }
 }
 // The active client pane can grow indefinitely as pages are appended.
 function clientTexts(){
  for(const name of ['bili-mobile-app','bili-mobile-me']){
   const host=document.getElementById(name),root=host?.shadowRoot;
   if(!root)continue;
   if(!root.adoptedStyleSheets.includes(compactCardSheet))root.adoptedStyleSheets=[...root.adoptedStyleSheets,compactCardSheet];
   watch(root);
   const scope=enabled&&!host.hidden&&!host.hasAttribute('data-hide-page-translations')?clientContent(root):null;
   const state=observeClientScope(root,scope);
   if(state)renderClientTargets(host,state);
  }
 }
 function renderClientTargets(host,state){
  if(!enabled||host.hidden||host.hasAttribute('data-hide-page-translations'))return;
  for(const target of state.nearby){
   if(!state.scope.contains(target))continue;
   if(target.hasAttribute('data-bili-dynamic')){
    const id=target.dataset.biliDynamic;
    if(!/^\d{1,30}$/.test(id))continue;
    const versions=feedVersions.get(id);
    if(!versions?.zh||!versions?.ja||!versions?.en)replayFeed('https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id='+id+'&features=itemOpusStyle,opusBigCover');
    const original=versions?.zh?.modules?.module_dynamic?.desc?.text||versions?.zh?.modules?.module_dynamic?.major?.opus?.summary?.text;
    if(original)addBelow(target,original,'dyn:'+id+':desc');
    continue;
   }
   const bv=target.dataset.biliVideo;
   if(!/^BV[0-9A-Za-z]+$/.test(bv))continue;
   const feedTitle=target.dataset.biliFeedTitle;
   const compact=feedTitle===undefined||host.dataset.homeTitle==='compact';
   target.toggleAttribute('data-bili-compact-video-title',compact);
   const data=videoData(bv,compact||!isJapanese());
   if(compact&&data?.title)target.lang='zh-CN';
   else if(!compact&&target.lang)target.removeAttribute('lang');
   const title=compact&&data?.title?data.title:feedTitle;
   if(title!==undefined&&target.dataset.biliBaseFull!==title){
    target.dataset.biliBaseFull=title;
    target.textContent=title;
   }
   if(data)addBelow(target,data.title,bv+':title');
  }
 }
 function translationSettings(){return {enabled,lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle};}
 document.addEventListener('bili-web-translation-change',event=>{let value;try{value=JSON.parse(event.detail);}catch{return;}if(typeof value.enabled==='boolean')enabled=value.enabled;if(typeof value.full==='boolean')titleFull=value.full;if(typeof value.labels==='boolean')titleLabels=value.labels;if(typeof value.videoTitle==='boolean')showVideoTitle=value.videoTitle;if(titleVisibilityInput)titleVisibilityInput.checked=showVideoTitle;if(Number.isInteger(value.lines)&&value.lines>=1&&value.lines<=20)titleLines=value.lines;try{localStorage.setItem(key,String(enabled));localStorage.setItem('bili-title-display',JSON.stringify({lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle,explicitLines:true}));}catch{}const toggle=document.getElementById('bili-ja-zh-toggle');if(toggle)toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';for(const [id,value] of [['bili-title-full',titleFull],['bili-title-labels',titleLabels]]){const input=document.getElementById(id);if(input)input.checked=value;}const lines=document.getElementById('bili-title-lines');if(lines){lines.value=String(titleLines);lines.disabled=titleFull;}document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();});
 // Observe scrolling inside client panels; document scrolling never sees these events.
 for(const name of ['bili-mobile-app','bili-mobile-me']){const root=document.getElementById(name)?.shadowRoot;if(root)watch(root);}
 document.addEventListener('bili-web-translation-refresh',()=>{resumeVideoCommentTranslations();schedule();});
 document.addEventListener('bili-web-colors-changed',schedule);
 document.addEventListener('visibilitychange',()=>{resumeVideoCommentTranslations();schedule();});
 window.addEventListener('resize',schedule,{passive:true});schedule();
 function render(){
  renderTimer=null;
  if(document.hidden)return;
  forgetDetachedRoots();
  primeRecommendationTitles(location.pathname.match(/\/video\/(BV\w+)(?:\/|$)/)?.[1]);
  if(!enabled){
   stopObservingComments();
   for(const name of ['bili-mobile-app','bili-mobile-me']){
    const root=document.getElementById(name)?.shadowRoot;
    if(!root)continue;
    observeClientScope(root,null);
    root.querySelectorAll('.bili-ja-zh-original').forEach(e=>e.remove());
   }
  }
  const hydrating=/\/video\//.test(location.pathname)&&document.querySelector('#app[data-server-rendered]');
  const activeLead=leadEnabled();
  if(activeLead?(!leadRoot?.isConnected||pendingRecommendationRoot&&!hydrating):leadItems.length)queueLead();
  if(!hydrating&&pendingRecommendationRoot){
   recommendationHydrationObserver.disconnect();
   recommendationHydrationObserver=null;pendingRecommendationRoot=null;
  }
  if(!uiReady||!document.body||hydrating){
   if(enabled&&fontPage()==='video'&&earlyHeadingLayout.matches&&document.body&&
      document.documentElement.classList.contains('bili-mobile-web')){
    if(hydrating)watchRecommendationHydration(hydrating);
    domesticCards(true,!hydrating);
   }
   if((hydrating||earlyHeading||!uiReady&&leadEnabled())&&document.body&&enabled&&showVideoTitle&&!titleFull&&nativeLocale()==='zh'&&canAnchorHeading&&earlyHeadingLayout.matches)
    videoHeading(!!hydrating);
   else if(earlyHeading){earlyHeading.remove();earlyHeading=null;}
   clientTexts();
   return;
  }
  for(const [card,state] of cardTranslations)
   if(!card.isConnected||!state.line.isConnected)syncCardTranslation(card,state);
  if(!enabled){
   bindNativeHeading(null);
   earlyHeading=null;
   document.querySelectorAll('.bili-translated-video-heading').forEach(e=>e.classList.remove('bili-translated-video-heading'));
   for(const renderer of commentRenderers(!clientOwnsPage())){
    const target=commentText(renderer);
    if(target){resetComment(target);placedLines.get(target)?.remove();}
   }
   for(const root of roots.keys())root.querySelectorAll('.bili-ja-zh-original').forEach(e=>e.remove());
   applyNativeFonts();
   return;
  }
  const ownPage=clientOwnsPage();
  comments(!ownPage);
  clientTexts();
  if(!ownPage){dynamicPosts();titles();domesticCards();}
  applyPageFonts();
 }
 function schedule(){
  if(!document.hidden&&!renderTimer)renderTimer=setTimeout(()=>{syncStartupSpacing();render();},180);
 }
 let legacyCommentLimit,videoCommentLimit,commentSettingsWidget,commentSettingsStyles,commentEditorStyles;
 function commentLimitField(id){
  const input=document.createElement('input');
  if(id)input.id=id;
  input.type='number';
  input.min='1';
  input.max='100';
  input.value=String(foldLimit);
  input.setAttribute('aria-label','评论译文行数');
  input.style.width='64px';
  input.onchange=()=>{
   const value=input.valueAsNumber;
   if(Number.isInteger(value)&&value>=1&&value<=100){
    foldLimit=value;
    try{localStorage.setItem(commentLinesKey,String(value));}catch{}
    for(const renderer of commentRenderers(!clientOwnsPage())){const state=commentLayouts.get(commentText(renderer));if(state)state.expanded=false;}
    schedule();
   }
   input.value=String(foldLimit);
   if(legacyCommentLimit)legacyCommentLimit.value=String(foldLimit);
   if(videoCommentLimit)videoCommentLimit.value=String(foldLimit);
  };
  return input;
 }
 const commentHeaderObserver=new MutationObserver(syncCommentSettings);
 function bindCommentSettings(){
  const widget=document.querySelector('#commentapp bili-comments');
  if(widget===commentSettingsWidget)return;
  commentSettingsWidget=widget;
  videoCommentLimit=null;
  commentHeaderObserver.disconnect();
  if(!widget)return;
  if(widget.shadowRoot)syncCommentSettings();
  else void customElements.whenDefined('bili-comments').then(()=>{
   if(commentSettingsWidget===widget)syncCommentSettings();
  });
 }
 function syncCommentSettings(){
  const root=commentSettingsWidget?.shadowRoot;
  if(!root||!commentSettingsWidget.isConnected)return;
  commentHeaderObserver.disconnect();
  commentHeaderObserver.observe(root,{childList:true});
  const slot=root.querySelector('#header');
  if(!slot)return;
  commentHeaderObserver.observe(slot,{childList:true,subtree:true});
  const shadow=slot.querySelector('bili-comments-header-renderer')?.shadowRoot;
  if(!shadow)return;
  commentHeaderObserver.observe(shadow,{childList:true,subtree:true});
  const box=shadow.querySelector('bili-comment-box')?.shadowRoot;
  if(box){
   commentHeaderObserver.observe(box,{childList:true,subtree:true});
   const input=box.querySelector('bili-comment-rich-textarea')?.shadowRoot;
   if(input){
    if(!commentEditorStyles){
     commentEditorStyles=new CSSStyleSheet();
     commentEditorStyles.replaceSync('@media (max-width:699px),(orientation:portrait){.brt-editor[contenteditable=true]:not(:focus-within):empty{touch-action:pan-y!important}}');
    }
    if(!input.adoptedStyleSheets.includes(commentEditorStyles))input.adoptedStyleSheets=[...input.adoptedStyleSheets,commentEditorStyles];
   }
  }
  const row=shadow.querySelector('#navbar');
  if(!row||row.querySelector('#bili-mobile-comment-settings'))return;
  if(!commentSettingsStyles){
   commentSettingsStyles=new CSSStyleSheet();
   commentSettingsStyles.replaceSync(`
    #navbar:has(> #bili-mobile-comment-settings){position:relative}
    #bili-mobile-comment-settings{position:absolute;inset-inline-end:10px;inset-block-start:50%;transform:translateY(-50%);z-index:2;color:var(--text2,#91a4ae);font:13px system-ui;white-space:nowrap}
    #bili-mobile-comment-settings > summary{list-style:none;cursor:pointer;padding:5px 0;touch-action:pan-y;user-select:none;-webkit-user-select:none}
    #bili-mobile-comment-settings > summary::-webkit-details-marker{display:none}
    #bili-mobile-comment-settings > label{position:absolute;inset-inline-end:0;inset-block-start:calc(100% + 5px);display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line_regular,#3b4850);border-radius:8px;background:var(--graph_bg_regular,#20292f);color:var(--text1,#ebf0f4)}
    #bili-mobile-comment-settings:not([open]) > label{display:none}
    #bili-mobile-comment-settings input{font-size:16px}
    @media (min-width:700px) and (orientation:landscape){#bili-mobile-comment-settings{display:none}}
   `);
  }
  if(!shadow.adoptedStyleSheets.includes(commentSettingsStyles))shadow.adoptedStyleSheets=[...shadow.adoptedStyleSheets,commentSettingsStyles];
  const settings=document.createElement('details');
  settings.id='bili-mobile-comment-settings';
  const summary=document.createElement('summary');
  summary.textContent='评论设置';
  const label=document.createElement('label');
  label.textContent='每种译文默认行数';
  videoCommentLimit=commentLimitField();
  label.append(videoCommentLimit);
  settings.append(summary,label);
  row.append(settings);
 }
 if(location.hostname==='www.bilibili.com'&&fontPage()==='video'){
  watch(document);
  bindCommentSettings();
 }
 let controlsMounted=false;
 function mountLanguageControls(){
  if(controlsMounted||!document.body||document.documentElement.hasAttribute('data-mobile-app-page'))return;
  controlsMounted=true;
  const toggle=document.createElement('button');toggle.id='bili-ja-zh-toggle';toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';toggle.style.cssText='position:fixed;right:18px;bottom:18px;z-index:2147483645;border:1px solid #00aeec;border-radius:20px;padding:8px 14px;background:#152536;color:#dff5ff;cursor:pointer;font:13px system-ui';toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem(key,String(enabled));}catch{}toggle.textContent=enabled?'日中英对照 ✓':'日中英对照';document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();};document.body.append(toggle);const settings=document.createElement('details');settings.id='bili-translation-settings';settings.style.cssText='position:fixed;right:18px;bottom:62px;z-index:2147483645;background:#152536;color:#dff5ff;border:1px solid #456;padding:7px 10px;border-radius:8px;font:13px system-ui;';const summary=document.createElement('summary');summary.textContent='翻译设置';summary.style.cursor='pointer';const label=document.createElement('label');label.textContent='评论译文行数';label.style.cssText='display:block;margin-top:10px;';legacyCommentLimit=commentLimitField('bili-translation-fold-limit');label.append(legacyCommentLimit);settings.append(summary,label);const fullLabel=document.createElement('label');fullLabel.style.cssText='display:block;margin-top:10px;';const full=document.createElement('input');full.id='bili-title-full';full.type='checkbox';full.checked=titleFull;fullLabel.append(full,' 标题译文显示全文');const countLabel=document.createElement('label');countLabel.style.cssText='display:block;margin-top:8px;';countLabel.textContent='省略时保留行数：';const count=document.createElement('input');count.id='bili-title-lines';count.type='number';count.min='1';count.max='20';count.value=String(titleLines);count.disabled=titleFull;count.style.width='54px';countLabel.append(count);const labelsLabel=document.createElement('label');labelsLabel.style.cssText='display:block;margin-top:8px;';const labels=document.createElement('input');labels.id='bili-title-labels';labels.type='checkbox';labels.checked=titleLabels;labelsLabel.append(labels,' 显示标题和动态语言标签');const saveTitle=()=>{try{localStorage.setItem('bili-title-display',JSON.stringify({lines:titleLines,full:titleFull,labels:titleLabels,videoTitle:showVideoTitle,explicitLines:true}));}catch{}document.dispatchEvent(new CustomEvent('bili-web-translation-state',{detail:JSON.stringify(translationSettings())}));schedule();};full.onchange=()=>{titleFull=full.checked;count.disabled=titleFull;saveTitle();};count.onchange=()=>{const value=Number(count.value);if(Number.isInteger(value)&&value>=1&&value<=20){titleLines=value;saveTitle();}else count.value=String(titleLines);};labels.onchange=()=>{titleLabels=labels.checked;saveTitle();}; function buildFontGroup({id,title,previewId,regions,samples}){
  const group=document.createElement('fieldset');
  group.id=id;
  group.className='bili-font-card';
  const legend=document.createElement('legend');
  legend.textContent=title;
  group.append(legend);
  const region=document.createElement('select');
  region.setAttribute('aria-label','字号区域');
  for(const key of regions)region.append(new Option(fontPages[key],key));
  region.value=regions.includes(fontPage())?fontPage():regions[0];
  if(regions.length>1)group.append(region);
  const preview=document.createElement('div');
  preview.id=previewId;preview.className='bili-font-preview';
  preview.setAttribute('aria-label',title+'字号预览');
  preview.style.display='grid';preview.style.lineHeight='1.12';
  group.append(preview);
  const spacing=document.createElement('label'),gap=document.createElement('input');
  spacing.className='bili-font-range-gap';
  gap.id=id+'-gap';gap.type='range';gap.min='0';gap.max='24';gap.step='1';
  gap.setAttribute('aria-label',title+'分行间距');
  spacing.append('分行间距',gap);
  const paintGap=()=>{preview.style.rowGap=lineGap(region.value)+'px';};
  gap.oninput=()=>{
   lineGaps[region.value+':gap']=gap.valueAsNumber;
   paintGap();schedule();
  };
  gap.onchange=()=>saveFontSetting(region.value+':gap',lineGap(region.value));
  const rows=new Map(),previewRows=new Map();
  for(const [index,[lang,,sample]] of fontSamples.entries()){
   const text=document.createElement('div');text.lang=lang;text.textContent=samples?.[index]||sample;
   previewRows.set(lang,text);preview.append(text);
  }
  function paint(){
   const key=region.value;
   gap.value=String(lineGap(key));
   paintGap();
   for(const [page,fields] of rows)fields.hidden=page!==key;
   for(const [lang,text] of previewRows){
    const size=fontSize(key,lang);
    text.style.fontSize=size+'px';
    const input=fontInputs.get(key+':'+lang);
    if(input)input.dataset.defaultSize=String(size);
   }
  }
  for(const key of regions){
   const fields=document.createElement('div');fields.className='bili-font-pixel-fields';rows.set(key,fields);
   for(const [lang,language] of fontSamples){
    const row=document.createElement('label'),input=document.createElement('input'),storageKey=key+':'+lang;
    input.type='number';input.min='9';input.max='48';input.step='1';input.placeholder='默认';
    input.value=languageFonts[storageKey]??'';
    input.dataset.fontPage=key;input.dataset.fontLanguage=lang;
    input.setAttribute('aria-label',fontPages[key]+language+'字号');
    fontInputs.set(storageKey,input);
    input.oninput=()=>{if(validFont(input.valueAsNumber))previewRows.get(lang).style.fontSize=input.valueAsNumber+'px';};
    input.onchange=()=>{
     const value=input.value===''?null:input.valueAsNumber;
     if(value!==null&&!validFont(value)){input.value=languageFonts[storageKey]??'';paint();return;}
     loadFonts({[storageKey]:value});
     saveFontSetting(storageKey,value);
     paint();schedule();
    };
    row.append(language,input);fields.append(row);
   }
   group.append(fields);
  }
  group.append(spacing);
  region.onchange=paint;
  paint();
  return {group,paint};
 }
 const commentFonts=buildFontGroup({id:'bili-comment-font-settings',title:'评论区',previewId:'bili-comment-font-preview',regions:['comments'],samples:['这段解释很清楚。','この説明はわかりやすい。','That explains it well.']});
 const pageFonts=buildFontGroup({id:'bili-page-font-settings',title:'网页文字',previewId:'bili-page-font-preview',regions:Object.keys(fontPages).filter(key=>key!=='comments')});
 refreshFontPreview=()=>{commentFonts.paint();pageFonts.paint();};

 const visibilityLabel=document.createElement('label');
 visibilityLabel.style.cssText='display:block;margin-top:8px';
 titleVisibilityInput=document.createElement('input');
 titleVisibilityInput.type='checkbox';titleVisibilityInput.checked=showVideoTitle;
 titleVisibilityInput.onchange=()=>{showVideoTitle=titleVisibilityInput.checked;saveTitle();};
 visibilityLabel.append(titleVisibilityInput,' 显示视频标题译文');
 settings.append(visibilityLabel,commentFonts.group,pageFonts.group,fullLabel,countLabel,labelsLabel);document.body.append(settings);document.dispatchEvent(new Event('bili-web-language-controls-ready'));
 }
 function boot(){
  if(!document.body||document.documentElement.hasAttribute('data-bili-private-chat'))return;
  uiReady=true;
  watch(document);
  for(const entry of performance.getEntriesByType('resource'))replayFeed(entry.name);
  if(!document.documentElement.hasAttribute('data-mobile-app-page')){
   const headingStyle=document.createElement('style');
   headingStyle.textContent='.video-info-container.bili-translated-video-heading{height:auto!important;box-sizing:border-box}.bili-video-heading-translation>[lang=zh-CN]{grid-column:1/-1}.bili-video-heading-translation>[lang=ja]{grid-column:1}.bili-video-heading-translation>[lang=en]{grid-column:2}.bili-video-heading-translation>div{min-width:0;margin:0!important}';
   document.head.append(headingStyle);
   if(!globalThis.BiliVideoStartup)mountLanguageControls();
  }
  schedule();
 }
 // Build the mobile video settings when the existing player gear opens the panel.
 if(globalThis.BiliVideoStartup)document.addEventListener('bili-panel-open',mountLanguageControls,{once:true});
 // Wait for the native Vue apps to hydrate before adding siblings to server-rendered nodes.
 const start=()=>setTimeout(boot,1800);if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
})();


}catch(error){console.error("Bili mobile group 8",error)}}