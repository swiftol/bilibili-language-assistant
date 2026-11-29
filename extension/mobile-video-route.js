(() => {
  if (window.top !== window || globalThis.BiliVideoRoute) return;
  const origin = 'https://www.bilibili.com';
  const videoPath = /^\/(?:([a-z]{2,3}(?:-[a-z]{4})?)\/)?(video\/(?:BV[A-Za-z0-9]+|av\d+)\/?$)/i;
  const knownLocale = /^(?:zh-(?:hans|hant)|en|ja|th|vi|id|ar|pt|es|tr|ru|ms)$/i;
  const localeSlug = value => /^zh-(hans|hant)$/i.test(value) ? 'zh-' + value[3].toUpperCase() + value.slice(4).toLowerCase() : value.toLowerCase();
  const routePreference = 'bili-mobile-video-locale';
  const pathKey = pathname => videoPath.exec(pathname)?.[2].replace(/\/$/, '') || '';
  function pageLocale() {
    const segment = location.pathname.split('/')[1];
    if (knownLocale.test(segment)) return segment;
    try {
      const saved = localStorage.getItem(routePreference);
      if (knownLocale.test(saved)) return saved;
    } catch {}
    return 'zh-Hans';
  }
  function canonicalURL(value) {
    const url = new URL(value, origin);
    if (url.origin !== origin) return url;
    const match = videoPath.exec(url.pathname);
    if (!match || match[1]) return url;
    const site = url.searchParams.get('site')?.toUpperCase();
    if (site === 'CN' || (site !== 'OVERSEAS' && /(?:^|;\s*)user_site=CN(?:;|$)/.test(document.cookie))) return url;
    const requested = url.searchParams.get('lang');
    const locale = knownLocale.test(requested) ? requested : pageLocale();
    url.pathname = '/' + localeSlug(locale) + '/' + match[2];
    return url;
  }
  globalThis.BiliVideoRoute = Object.freeze({canonicalURL, pathKey});
  if (location.origin === origin) {
    const locale = videoPath.exec(location.pathname)?.[1];
    if (knownLocale.test(locale)) {
      try { localStorage.setItem(routePreference, locale); } catch {}
    } else if (pathKey(location.pathname)) {
      const target = canonicalURL(location.href);
      if (target.href !== location.href) location.replace(target.href);
    }
  }
  function canonicalizeLink(event) {
    const link = event.composedPath().find(node => node instanceof HTMLAnchorElement && node.hasAttribute('href'));
    if (!link) return;
    try {
      const url = canonicalURL(link.href);
      if (url.href !== link.href) link.href = url.href;
    } catch {}
  }
  document.addEventListener('click', canonicalizeLink, true);
  document.addEventListener('auxclick', canonicalizeLink, true);
  if (location.origin !== origin) return;
  document.addEventListener('click', event => {
    const target = event.target;
    if (event.defaultPrevented || event.button !== 0 || !(target instanceof Element) ||
        target.closest('button,input,select,textarea,[role=button],.watch-later-video,[data-bili-card-actions]')) return;
    const translation = target.closest('.bili-ja-zh-original[data-font-region=recommend]');
    const card = translation?.previousElementSibling || target.closest('.video-page-card-small');
    if (!card?.matches('.rcmd-tab .video-page-card-small')) return;
    const clickedLink = target.closest('a');
    if (clickedLink && (!clickedLink.matches('.upname > a') ||
        document.documentElement.hasAttribute('data-bili-recommend-uploader-links'))) return;
    const videoLink = card.querySelector('a.video-awesome-img[href],.info > a[href*="/video/"]');
    if (!videoLink) return;
    event.preventDefault();
    videoLink.dispatchEvent(new MouseEvent('click', {
      bubbles: true, cancelable: true, composed: true, view: window, detail: event.detail,
      ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey
    }));
  });
})();
