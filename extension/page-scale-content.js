(() => {
  if (window.top !== window || !matchMedia('(any-pointer: coarse)').matches
      || Math.min(screen.width, screen.height) > 699 || globalThis.biliPageScaleStarted) return;
  globalThis.biliPageScaleStarted = true;

  let timer;
  let inFlight = false;
  let dirty = false;
  let lastMeasurement;
  let explicitChange = false;
  let videoScaleChecked = false;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(apply, 100);
  }

  async function apply() {
    if (document.fullscreenElement || document.hidden) return;
    const playingPage = /\/(?:video|bangumi\/play)\//.test(location.pathname)
      || /\/list\/watchlater\/?$/.test(location.pathname);
    if (playingPage && !explicitChange && videoScaleChecked) return;
    const layoutWidth = document.documentElement?.clientWidth;
    const screenWidth = screen.width;
    if (!layoutWidth || !screenWidth) return;
    const fitsPhone = layoutWidth >= screenWidth * .8 && layoutWidth <= screenWidth * 1.25;
    if (playingPage && !explicitChange && fitsPhone) {
      if (document.readyState !== 'loading') videoScaleChecked = true;
      return;
    }
    if (inFlight) {
      dirty = true;
      return;
    }
    const measurement = layoutWidth + ':' + screenWidth;
    if (measurement === lastMeasurement) return;
    inFlight = true;
    explicitChange = false;
    try {
      const result = await chrome.runtime.sendMessage({type: 'bili-fit-phone-page', layoutWidth, screenWidth});
      if (result?.ok) {
        if (playingPage) videoScaleChecked = true;
        if (!dirty) lastMeasurement = measurement;
      }
    } catch {
      // A page left open during an extension update can no longer send messages.
    } finally {
      inFlight = false;
      if (dirty) {
        dirty = false;
        schedule();
      }
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[BiliPageScale.key]) return;
    explicitChange = true;
    lastMeasurement = null;
    if (inFlight) dirty = true;
    schedule();
  });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  document.addEventListener('DOMContentLoaded', schedule, {once: true});
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('fullscreenchange', schedule);
  schedule();
})();
