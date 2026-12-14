(() => {
  const coarse = matchMedia('(any-pointer: coarse)');
  let lastTouch = -Infinity;

  if (coarse.matches || navigator.maxTouchPoints > 0) {
    document.documentElement.setAttribute('data-bili-touch-viewport','');
    const content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = content;
    const translation = document.createElement('meta');
    translation.name = 'google';
    translation.content = 'notranslate';
    let observedHead;
    const headObserver = new MutationObserver(syncViewport);

    function syncViewport() {
      const head = document.head;
      if (head !== observedHead) {
        headObserver.disconnect();
        if (head) headObserver.observe(head, { childList: true, subtree: true, attributes: true, attributeFilter: ['name', 'content'] });
        observedHead = head;
      }
      if (!head) return;
      if (viewport.parentNode !== head) head.prepend(viewport);
      if (translation.parentNode !== head) head.append(translation);
      if (viewport.name !== 'viewport') viewport.name = 'viewport';
      // Blink may keep a removed viewport active. Reapply once per conflicting
      // batch, not on every mutation caused by our own attribute update.
      let replaced = false;
      for (const other of head.querySelectorAll('meta[name="viewport" i]')) {
        if (other === viewport) continue;
        other.remove();
        replaced = true;
      }
      if (replaced || viewport.content !== content) viewport.setAttribute("content", content);
    }

    new MutationObserver(syncViewport).observe(document.documentElement, { childList: true });
    syncViewport();
  }

  if ((coarse.matches || navigator.maxTouchPoints > 0) && window.top === window) bindCommentPhotoBack();

  function bindCommentPhotoBack() {
    const marker = 'biliMobileCommentPhoto';
    let entry, parentKey, parentUrl, leaving, viewer, opener, observer, timeout;
    function stopWatching() {
      observer?.disconnect();
      clearTimeout(timeout);
    }
    function watch(thumbnail) {
      if (viewer?.isConnected) return;
      stopWatching();
      const url = location.href;
      function sync() {
        if (location.href !== url) { stopWatching(); viewer = null; return; }
        if (viewer) {
          if (viewer.isConnected) return;
          viewer = null;
          stopWatching();
          if (entry && history.state?.[marker] === entry) {
            leaving = true;
            history.back();
          }
          return;
        }
        viewer = document.querySelector('.pswp.pswp--open');
        if (!viewer) return;
        clearTimeout(timeout);
        opener = new WeakRef(thumbnail);
        if (!entry || history.state?.[marker] !== entry) {
          parentKey = window.navigation?.currentEntry?.key;
          parentUrl = location.href;
          entry = crypto.randomUUID();
          history.pushState({...history.state, [marker]: entry}, '');
        }
      }
      // The site's PhotoSwipe adds and removes its root directly under body.
      observer = new MutationObserver(sync);
      observer.observe(document.body, {childList: true});
      timeout = setTimeout(stopWatching, 15000);
      sync();
    }
    document.addEventListener('click', event => {
      const path = event.composedPath();
      if (path.some(node => node.localName === 'bili-comment-pictures-renderer')) watch(path[0]);
    }, true);
    window.addEventListener('popstate', event => {
      if (!entry || !event.isTrusted) return;
      if (event.state?.[marker] === entry) {
        const source = opener?.deref();
        if (!viewer && source?.isConnected) {
          event.stopImmediatePropagation();
          source.click();
        }
        return;
      }
      if ((!viewer && !leaving) || location.href !== parentUrl ||
          (parentKey && window.navigation?.currentEntry?.key !== parentKey)) return;
      leaving = false;
      // The URL and comment tab are unchanged. Keep their route handlers idle.
      event.stopImmediatePropagation();
      if (!viewer) return;
      const closing = viewer;
      // During its opening animation PhotoSwipe ignores close. Retry locally
      // until it accepts the action, including when Back is pressed immediately.
      const deadline = performance.now() + 1800;
      function closePhoto() {
        if (viewer !== closing || !closing.isConnected || closing.classList.contains('pswp--closing')) return;
        closing.querySelector('.pswp__button--close')?.click();
        if (performance.now() < deadline) setTimeout(closePhoto, 80);
      }
      closePhoto();
    }, true);
  }
  window.addEventListener('touchstart',()=>{
    lastTouch=performance.now();
  },{capture:true,passive:true});

  window.addEventListener('contextmenu', event => {
    const touch = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents ||
      performance.now() - lastTouch < 1500;
    if (!touch && (!coarse.matches || event.pointerType === 'mouse')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
})();
