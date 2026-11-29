// Resolve the native cover link in both extension worlds so actions follow the card.
(() => {
  const cardSelector = '.bili-video-card,.video-page-card-small,a.card,a.video-row,[data-bili-home-card]';
  const coverSelector = '.bili-video-card__image--link,a[href*="/video/"],.cover,.video-cover';
  function videoId(card) {
    const href = card?.href || card?.querySelector('a[href*="/video/"]')?.href;
    if (!href) return '';
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return '';
    return url.pathname.match(/\/video\/(BV[\w]+)(?:\/|$)/)?.[1] || '';
  }
  function matches(key, bvid) {
    if (typeof key !== 'string' || !bvid) return false;
    const controls = document.getElementById(key) || ['bili-mobile-app','bili-mobile-me']
      .map(id => document.getElementById(id)?.shadowRoot?.getElementById(key)).find(Boolean);
    return controls?.matches('[data-bili-card-actions]') &&
      videoId(controls.closest(cardSelector)) === bvid;
  }
  globalThis.BiliVideoCardContext = { cardSelector, coverSelector, videoId, matches };
})();
