(() => {
  const coarse = matchMedia('(any-pointer: coarse)');
  let lastTouch = -Infinity;
  let startTap,previousTap;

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
      if (viewport.content !== content) viewport.content = content;
      for (const other of head.querySelectorAll('meta[name="viewport" i]')) {
        if (other !== viewport) other.remove();
      }
    }

    new MutationObserver(syncViewport).observe(document.documentElement, { childList: true });
    syncViewport();
  }

  window.addEventListener('touchstart',event=>{
    lastTouch=performance.now();
    if(event.touches.length!==1){
      startTap=previousTap=null;
      if(event.cancelable)event.preventDefault();
      return;
    }
    const {identifier,clientX:x,clientY:y}=event.touches[0];
    startTap={identifier,x,y,time:lastTouch};
    const target=event.target;
    const playerSurface=document.fullscreenElement?.tagName!=='VIDEO' &&
      target.closest?.('.bpx-player-video-area') &&
      !target.closest('.bpx-player-control-wrap,.bili-touch-control-bottom,#bili-dual-native,#bili-dual-subtitle-overlay,.bili-dm-kana,button,input,select');
    const secondTap=previousTap&&lastTouch-previousTap.time<420&&
      Math.hypot(x-previousTap.x,y-previousTap.y)<48;
    // The player handles pointer events. Cancel its native touch gesture before Vivaldi can zoom.
    if((playerSurface||secondTap)&&event.cancelable)event.preventDefault();
  },{capture:true,passive:false});

  window.addEventListener('touchend',event=>{
    lastTouch=performance.now();
    const start=startTap;
    startTap=null;
    const end=start&&Array.from(event.changedTouches).find(touch=>touch.identifier===start.identifier);
    if(!end||event.touches.length||lastTouch-start.time>380||Math.hypot(end.clientX-start.x,end.clientY-start.y)>12){previousTap=null;return;}
    const tap={x:end.clientX,y:end.clientY,time:lastTouch};
    if(previousTap&&tap.time-previousTap.time<420&&Math.hypot(tap.x-previousTap.x,tap.y-previousTap.y)<48){
      // Chromium may synthesize a browser zoom even after the player's pointerup handler.
      if(event.cancelable)event.preventDefault();
      previousTap=null;
    }else previousTap=tap;
  },{capture:true,passive:false});
  window.addEventListener('touchcancel',()=>{startTap=previousTap=null;},{capture:true,passive:true});

  window.addEventListener('contextmenu', event => {
    const touch = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents ||
      performance.now() - lastTouch < 1500;
    if (!touch && (!coarse.matches || event.pointerType === 'mouse')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
})();
