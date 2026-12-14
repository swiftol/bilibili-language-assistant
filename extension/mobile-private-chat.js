(() => {
  const root = document.documentElement;
  const route = /^#\/?whisper\/(?:mygroups\/fans|mid)\d+(?:[?&]|$)/;
  const parentOrigin = 'https://www.bilibili.com';
  const embedded = window.parent !== window;
  if (embedded && !new URLSearchParams(location.search).has('bili_inline_chat')) return;
  const videoPath = /^\/(?:([a-z]{2,3}(?:-[a-z]{4})?)\/)?(video\/(?:BV[A-Za-z0-9]+|av\d+)\/?$)/i;
  const knownLocale = /^(?:zh-(?:hans|hant)|en|ja|th|vi|id|ar|pt|es|tr|ru|ms)$/i;
  function appURL(raw) {
    if (typeof raw !== 'string' || raw.length > 8192) return null;
    let u;
    try { u = new URL(raw,location.href); } catch { return null; }
    if (u.protocol !== 'https:' || u.port || u.username || u.password) return null;
    if (u.hostname === 'space.bilibili.com' && /^\/[1-9]\d{0,19}(?:\/(?:video|dynamic|upload\/video)?)?\/?$/.test(u.pathname)) return u;
    if (u.hostname === 'b23.tv' && /^\/[a-zA-Z0-9_-]{3,48}\/?$/.test(u.pathname)) return u;
    if (!['www.bilibili.com','m.bilibili.com','bilibili.com'].includes(u.hostname)) return null;
    const match = videoPath.exec(u.pathname);
    if (!match || (match[1] && !knownLocale.test(match[1]))) return null;
    u.hostname = 'www.bilibili.com';
    return u;
  }
  const listRoute = '#/whisper';
  let header;
  let frame = 0;
  let job;
  let listReady = false;
  let retriedList = false;

  function reply(type, detail = {}) {
    window.parent.postMessage({channel:'bili-inline-chat',type,...detail}, parentOrigin);
  }

  function fitViewport() {
    if (!root.hasAttribute('data-bili-private-chat')) return;
    const viewport = window.visualViewport;
    root.style.setProperty('--bili-chat-height', `${viewport?.height || innerHeight}px`);
    root.style.setProperty('--bili-chat-top', `${viewport?.offsetTop || 0}px`);
  }

  function attachHeader() {
    frame = 0;
    if (embedded && !listReady && location.hash === listRoute) {
      listReady = !!document.querySelector('.whisper [class^="_Sidebar_"] [class^="_SessionItem_"]');
      const retry = !listReady && !retriedList && document.querySelector('.whisper [class^="_ChatList__Retry_"]');
      if (retry) {
        retriedList = true;
        retry.click();
      }
    }
    const nativeHeader = document.querySelector('.whisper [class^="_ChatHeader_"]');
    if (job && !job.started && listReady && location.hash === listRoute && !nativeHeader) {
      job.started = true;
      location.replace(job.route);
      return;
    }
    if (!root.hasAttribute('data-bili-private-chat')) {
      if (!job && listReady) observer.disconnect();
      return;
    }
    header = nativeHeader;
    if (!header) return;
    if (!header.querySelector('.bili-chat-back')) installBack();
    if (!job?.started || job.ready || location.hash !== job.route) return;
    const chat = header.closest('[class^="_ChatWindow_"]');
    const footer = chat?.querySelector('[class^="_ChatFooter_"]');
    const composer = footer?.querySelector('[class^="_MessageSendBox_"]');
    if (footer?.firstElementChild && (!composer || composer.querySelector('.msb-textarea')) &&
        chat.querySelector('[class^="_ChatContent_"] .im-scroll')) {
      job.ready = true;
      reply('ready', {id:job.id,route:job.route});
    }
  }

  function installBack() {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'bili-chat-back';
    back.setAttribute('aria-label', '返回私信列表');
    back.textContent = '‹';
    back.addEventListener('click', () => {
      if (embedded) {
        if (job?.ready) reply('back', {id:job.id});
        return;
      }
      if (document.referrer.startsWith('https://www.bilibili.com/') && history.length > 1) {
        history.back();
        return;
      }
      location.replace('https://www.bilibili.com/#bili-mobile-messages?type=whisper');
    });
    header.prepend(back);
  }

  function updateRoute() {
    const active=route.test(location.hash);
    root.toggleAttribute('data-bili-private-chat', active);
    if(!active&&!job&&(!embedded||listReady)){observer.disconnect();return;}
    observer.observe(root, { childList: true, subtree: true });
    fitViewport();
    if (!frame) frame = requestAnimationFrame(attachHeader);
  }

  const observer=new MutationObserver(() => {
    if (!frame && ((!header?.isConnected && root.hasAttribute('data-bili-private-chat')) || (job && !job.ready) || (embedded && !listReady))) {
      frame = requestAnimationFrame(attachHeader);
    }
  });
  if (embedded) {
    // The chat is cross-origin: the selected parent owns the video, not the iframe.
    addEventListener('click', event => {
      if (!job?.appLinks || !job.ready || location.hash !== job.route ||
          event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
          event.metaKey || event.shiftKey) return;
      const path = event.composedPath();
      if (path.some(n => n?.isContentEditable || n?.matches?.('button,input,select,textarea,a[download]'))) return;
      const link = path.find(n => n instanceof HTMLAnchorElement && n.hasAttribute('href'));
      const data = path.find(n => n?.matches?.('[data-url],[data-href]'))?.dataset;
      const raw = link?.href || data?.url || data?.href;
      if (!raw) return;
      const url = appURL(raw);
      if (!url) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      reply('open-in-app', {id:job.id,route:job.route,href:url.href});
    }, true);
    addEventListener('message', event => {
      if (event.source !== parent || event.origin !== parentOrigin || event.data?.channel !== 'bili-inline-chat') return;
      const {type,id,route:target} = event.data;
      if (type === 'init') {
        reply('listening');
      } else if (type === 'reset') {
        job = null;
        if (location.hash !== listRoute) location.replace(listRoute);
        updateRoute();
      } else if (type === 'open' && job?.id !== id && Number.isSafeInteger(id) &&
          typeof target === 'string' && /^#\/whisper\/(?:mid|mygroups\/fans)\d{1,20}$/.test(target)) {
        job = {id,route:target,appLinks:event.data.appLinks===true};
        if (location.hash !== listRoute) location.replace(listRoute);
        updateRoute();
      }
    });
    reply('listening');
  }
  addEventListener('hashchange', updateRoute);
  addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  updateRoute();
})();
