(() => {
  if (location.hostname !== 'www.bilibili.com' || window.top !== window) return;
  let active;
  const requests = new WeakMap();

  function parse(data) {
    const columns = Number(data?.img_x_len ?? data?.v_x_len);
    const rows = Number(data?.img_y_len ?? data?.v_y_len);
    const width = Number(data?.img_x_size ?? data?.v_x_size);
    const height = Number(data?.img_y_size ?? data?.v_y_size);
    if (![columns, rows].every(n => Number.isInteger(n) && n > 0 && n <= 16)
        || !width || !height || !Array.isArray(data.image) || !data.image.length) return null;
    const times = Array.isArray(data.index) && data.index.every(n => Number.isFinite(n)) ? data.index : [];
    return {columns, rows, width, height, times, urls: data.image};
  }

  function cdnUrl(raw) {
    if (typeof raw !== 'string' || !raw) return null;
    try {
      const url = new URL(raw, location.href);
      if (url.protocol === 'http:') url.protocol = 'https:';
      return url.protocol === 'https:' && /(^|\.)hdslb\.com$/.test(url.hostname) ? url : null;
    } catch { return null; }
  }

  async function readIndex(data, signal) {
    const url = cdnUrl(data);
    if (!url) return [];
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error('预览时间索引暂不可用');
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength % 2 || bytes.byteLength > 1048576) return [];
    const view = new DataView(bytes);
    return Array.from({length: view.byteLength / 2}, (_, i) => view.getUint16(i * 2));
  }

  function current() {
    const media = globalThis.BiliMobileVideoLayout?.readMedia();
    if (!/^BV[0-9A-Za-z]+$/.test(media?.bvid || '') || !/^\d+$/.test(String(media.cid))) return null;
    const key = media.bvid + ':' + media.cid;
    if (active?.key === key) return active;
    active?.controller.abort();
    const query = new URLSearchParams({bvid: media.bvid, cid: String(media.cid), index: '1'});
    const state = {key, query, controller: new AbortController(), sprites: new Map(), retryAt: 0};
    active = state;
    return state;
  }

  function prepare(state) {
    if (performance.now() >= state.retryAt && !state.data) {
      state.retryAt = Infinity;
      const signal = AbortSignal.any([state.controller.signal, AbortSignal.timeout(10000)]);
      state.ready = fetch('https://api.bilibili.com/x/player/videoshot?' + state.query, {credentials: 'include', signal}).then(response => {
        if (!response.ok) throw new Error('预览暂不可用');
        return response.json();
      }).then(async result => {
        if (result?.code === 0) {
          const data = parse(result.data);
          if (data && !data.times.length) data.times = await readIndex(result.data.pvdata, signal);
          if (data?.times.length) state.data = data;
        } else if (result?.code !== -404) state.retryAt = performance.now() + 1500;
      }).catch(() => { state.retryAt = performance.now() + 1500; });
    }
    return state.ready;
  }

  function indexAt(time, times) {
    let low = 0, high = times.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (times[middle] <= time) low = middle + 1;
      else high = middle;
    }
    return Math.max(0, low - 1);
  }

  function spriteAt(state, number) {
    const cached = state.sprites.get(number);
    if (cached && performance.now() < cached.retryAt) return cached;
    const url = cdnUrl(state.data.urls[number]);
    if (!url) return null;
    const original = url.href, image = new Image(), sprite = {url: '', retryAt: Infinity};
    if (/\.jpg$/i.test(url.pathname) && state.data.width > 120) url.pathname += '@' + state.data.columns * 120 + 'w';
    image.decoding = 'async';
    image.src = url.href;
    sprite.ready = image.decode().catch(() => {
      if (image.src === original) return Promise.reject();
      image.src = original;
      return image.decode();
    }).then(() => { sprite.url = image.src; }).catch(() => { sprite.retryAt = performance.now() + 1500; });
    state.sprites.set(number, sprite);
    if (state.sprites.size > 3) state.sprites.delete(state.sprites.keys().next().value);
    return sprite;
  }

  function paint(node, request) {
    const {state, time} = request, data = state.data;
    if (state !== active || !node.isConnected || !data) return;
    const count = data.columns * data.rows;
    const index = indexAt(time, data.times);
    const sprite = spriteAt(state, Math.floor(index / count));
    if (!sprite?.url) {
      node.hidden = true;
      if (sprite && request.waiting !== sprite) {
        request.waiting = sprite;
        sprite.ready.then(() => { if (sprite.url && requests.get(node) === request) paint(node, request); });
      }
      return;
    }
    const tile = index % count;
    const x = data.columns > 1 ? (tile % data.columns) / (data.columns - 1) * 100 : 0;
    const y = data.rows > 1 ? Math.floor(tile / data.columns) / (data.rows - 1) * 100 : 0;
    if (request.index !== index || node.hidden) {
      node.style.aspectRatio = data.width + ' / ' + data.height;
      node.style.backgroundImage = 'url("' + sprite.url + '")';
      node.style.backgroundSize = data.columns * 100 + '% ' + data.rows * 100 + '%';
      node.style.backgroundPosition = x + '% ' + y + '%';
      node.hidden = false;
      request.index = index;
    }
  }

  globalThis.BiliMobileSeekFrames = {
    show(node, time) {
      let request = requests.get(node);
      if (!request) {
        const state = current();
        if (!state) return;
        request = {state, time};
        requests.set(node, request);
      }
      request.time = time;
      const {state} = request;
      if (state.data) paint(node, request);
      else {
        const ready = prepare(state);
        if (request.preparing === ready) return;
        request.preparing = ready;
        ready.then(() => { if (requests.get(node) === request) paint(node, request); });
      }
    }
  };
  const warmed = new WeakSet();
  document.addEventListener('playing', event => {
    const video = event.target;
    if (!matchMedia('(any-pointer:coarse)').matches || !video.matches?.('.player-wrap .bpx-player-container video') || warmed.has(video)) return;
    const state = current();
    if (!state) return;
    warmed.add(video);
    setTimeout(() => {
      if (document.hidden || state !== active || !video.isConnected || video.readyState < 2) return;
      prepare(state).then(() => {
        if (state !== active || !video.isConnected || !state.data) return;
        const {times, columns, rows} = state.data;
        spriteAt(state, Math.floor(indexAt(video.currentTime, times) / (columns * rows)));
      });
    }, 3500);
  }, true);
})();
