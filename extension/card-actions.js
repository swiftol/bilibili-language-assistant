(() => {
  const {cardSelector, coverSelector, videoId} = BiliVideoCardContext;
  const blockedVideos = new Set(), blockedUploaders = new Set();
  const style = document.createElement('style');
  style.textContent = `
    [data-bili-blocked-card],.feed-card:has(> .bili-video-card[data-bili-blocked-card]){display:none!important}
    .video-page-card-small .framepreview-box:has(> [data-bili-card-actions]){position:relative}
    [data-bili-card-actions] {
      position:absolute; top:8px; right:42px; display:flex; gap:5px;
      color:white; z-index:3; opacity:0; pointer-events:none;
    }
    :is(.bili-video-card,.video-page-card-small,.card,.video-row):not([data-bili-home-card]):is(:hover,:focus-within) [data-bili-card-actions] {
      opacity:1; pointer-events:auto;
    }
    @media (hover:none), (pointer:coarse) {
      [data-bili-card-actions]{opacity:1;pointer-events:auto;top:auto;bottom:4px;right:4px}
      .bili-video-card [data-bili-card-actions]{top:4px;bottom:auto;right:42px}
      :is(.video-page-card-small,.video-row) [data-bili-card-actions]{
        top:4px;left:4px;right:auto;bottom:auto;z-index:6
      }
    }
    .dynamic .card .cover {position:relative!important;}
    .dynamic .card .cover > [data-bili-card-actions] {
      opacity:1;pointer-events:auto;top:auto;bottom:4px;right:4px;
    }
    [data-bili-card-actions] button {
      touch-action:none; -webkit-touch-callout:none; user-select:none;
      box-sizing:border-box; display:grid; place-items:center;
      width:28px; height:28px; padding:0; border:1px solid #486073; border-radius:8px;
      background:#101923e8; color:#edf4fb; cursor:pointer;
    }
    [data-bili-card-actions] button:hover,
    [data-bili-card-actions] button:focus-visible { background:#223747; border-color:#83ebce; }
    [data-bili-card-actions] button:disabled { opacity:.5; cursor:wait; }
    [data-bili-card-actions] svg { width:19px; height:19px; pointer-events:none; }
    :host-context(html[data-bili-mobile-layout="1"]) [data-bili-card-action=favorite],
    html[data-bili-mobile-layout="1"] [data-bili-card-action=favorite] { touch-action:pan-y!important; }
    [data-bili-home-card] { position:relative; isolation:isolate; }
    [data-bili-home-card] > [data-bili-card-actions] {
      position:absolute; inset:4px calc(var(--home-cover-right,0%) + 4px) auto 4px;
      display:flex; justify-content:space-between; gap:0; opacity:1; pointer-events:none;
    }
    [data-bili-home-card] [data-action-slot] { display:flex; flex-direction:column; gap:3px; pointer-events:none; }
    [data-bili-home-card] [data-action-slot][hidden] { display:none; }
    [data-bili-home-card] [data-bili-card-action] { width:24px; height:24px; border-radius:6px; pointer-events:auto; }
    [data-bili-home-card] [data-bili-card-action] svg { width:15px; height:15px; }
  `;
  (document.head || document.documentElement).append(style);

  function button(action, label, path) {
    const control = document.createElement('button');
    control.type = 'button';
    control.dataset.biliCardAction = action;
    control.title = label;
    control.setAttribute('aria-label', label);
    control.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
    return control;
  }

  function attach(card) {
    if (globalThis.BiliVideoHydration?.pending() && card.closest('#app')) return;
    const bvid = videoId(card);
    const mid = card.dataset.biliUploader || card.querySelector('a[href*="space.bilibili.com/"]')?.href.match(/space\.bilibili\.com\/([1-9]\d*)(?=[/?#]|$)/)?.[1];
    const blocked = blockedVideos.has(bvid) || blockedUploaders.has(mid);
    card.toggleAttribute('data-bili-blocked-card', blocked);
    if (blocked) return;
    const previous = card.querySelector('[data-bili-card-actions]');
    const home = card.hasAttribute('data-bili-home-card');
    if (previous?.dataset.biliCardActions === bvid) {
      if (home) placeHomeControls(previous);
      return;
    }
    previous?.remove();
    if (!bvid) return;
    const dynamic = !!card.closest('.dynamic') && card.matches('a.card');
    const cover = card.querySelector(home || dynamic ? '.cover' : coverSelector);
    if (!cover) return;
    const controls = document.createElement('div');
    controls.id = 'bili-card-actions-' + crypto.randomUUID();
    controls.dataset.biliCardActions = bvid;
    controls.append(
      button('favorite', home ? '按住拖到收藏夹，松手确认' : '收藏轮盘（点击打开，或长按拖动）', '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>')
    );
    if (home) {
      for (const name of ['cover-left','cover-right','hidden']) {
        const slot = document.createElement('div');
        slot.dataset.actionSlot = name;
        slot.hidden = name === 'hidden';
        controls.append(slot);
      }
      card.append(controls);
      placeHomeControls(controls);
    } else if (dynamic) {
      cover.append(controls);
    } else {
      const wrapper = cover.parentElement;
      if (!wrapper.matches('.video-page-card-small .framepreview-box') && getComputedStyle(wrapper).position === 'static') {
        wrapper.style.position = 'relative';
      }
      cover.after(controls);
    }
  }

  function placeHomeControls(controls) {
    const host = controls.getRootNode().host;
    for (const control of controls.querySelectorAll('[data-bili-card-action]')) {
      const position = host?.dataset[control.dataset.biliCardAction+'Position'];
      const slot = [...controls.children].find(node => node.dataset.actionSlot === position)
        || controls.querySelector('[data-action-slot="cover-left"]');
      if (control.parentElement !== slot) slot.append(control);
    }
  }

  function collect(node, cards) {
    if (!(node instanceof Element)) return;
    const card = node.closest(cardSelector);
    if (card) cards.add(card);
    node.querySelectorAll(cardSelector).forEach(candidate => cards.add(candidate));
  }

  const observer = new MutationObserver(records => {
    const cards = new Set();
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName === 'data-server-rendered') {
          if (!record.target.hasAttribute('data-server-rendered')) collect(record.target, cards);
        } else if (record.target.matches(coverSelector)) collect(record.target, cards);
      } else {
        for (const node of record.addedNodes) {
          if (node instanceof Element && !node.closest('[data-bili-card-actions]')) collect(node, cards);
        }
      }
    }
    for (const card of cards) if (card.isConnected) attach(card);
  });
  const watched = new WeakSet();
  function watch(root) {
    if (!root || watched.has(root)) return;
    watched.add(root);
    if (root instanceof ShadowRoot) {
      root.append(style.cloneNode(true));
      if (root.host.id === 'bili-mobile-app') root.host.addEventListener('bili-home-card-actions-change', () => {
        root.querySelectorAll('[data-bili-home-card] > [data-bili-card-actions]').forEach(placeHomeControls);
      });
    }
    root.querySelectorAll(cardSelector).forEach(attach);
    observer.observe(root, {childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'data-server-rendered']});
  }
  function watchMobileCards() {
    for (const id of ['bili-mobile-app','bili-mobile-me']) watch(document.getElementById(id)?.shadowRoot);
  }
  globalThis.BiliCardActions={
    hideBlockedUploader(bvid,mid){
      if(/^BV[\w]+$/.test(bvid))blockedVideos.add(bvid);
      if(/^[1-9]\d*$/.test(mid))blockedUploaders.add(mid);
      for(const scope of [document,...['bili-mobile-app','bili-mobile-me'].map(id=>document.getElementById(id)?.shadowRoot)])scope?.querySelectorAll(cardSelector).forEach(attach);
    }
  };
  if (document.body) watch(document.body);
  else document.addEventListener('DOMContentLoaded', () => watch(document.body), {once:true});
  watchMobileCards();
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.id === 'bili-mobile-app' || node.id === 'bili-mobile-me'))) {
      watchMobileCards();
    }
  }).observe(document.documentElement, {childList:true});
})();
