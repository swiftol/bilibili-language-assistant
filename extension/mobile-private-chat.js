(() => {
  const root = document.documentElement;
  const route = /^#\/?whisper\/(?:mygroups\/fans|mid)\d+(?:[?&]|$)/;
  let header;
  let frame = 0;

  function fitViewport() {
    if (!root.hasAttribute('data-bili-private-chat')) return;
    const viewport = window.visualViewport;
    root.style.setProperty('--bili-chat-height', `${viewport?.height || innerHeight}px`);
    root.style.setProperty('--bili-chat-top', `${viewport?.offsetTop || 0}px`);
  }

  function attachHeader() {
    frame = 0;
    if (!root.hasAttribute('data-bili-private-chat')) return;
    header = document.querySelector('.whisper [class^="_ChatHeader_"]');
    if (!header || header.querySelector('.bili-chat-back')) return;

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'bili-chat-back';
    back.setAttribute('aria-label', '返回私信列表');
    back.textContent = '‹';
    back.addEventListener('click', () => {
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
    if(!active){observer.disconnect();return;}
    observer.observe(root, { childList: true, subtree: true });
    fitViewport();
    if (!frame) frame = requestAnimationFrame(attachHeader);
  }

  const observer=new MutationObserver(() => {
    if (root.hasAttribute('data-bili-private-chat') && !header?.isConnected && !frame) {
      frame = requestAnimationFrame(attachHeader);
    }
  });
  addEventListener('hashchange', updateRoute);
  addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);
  updateRoute();
})();
