importScripts('page-scale-config.js');
importScripts('integrations/thread-registration.js');

const supportedHosts = new Set([
  'www.bilibili.com', 't.bilibili.com', 'space.bilibili.com',
  'message.bilibili.com', 'search.bilibili.com'
]);

const lazyPageScripts = {
  'bili-load-kana-library': ['vendor/kuromoji.js'],
  'bili-load-blocker-menu': ['integrations/vue.global.prod.js', 'integrations/blocker-render.js']
};
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const type = message?.type;
  if (!Object.hasOwn(lazyPageScripts, type) || sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 || !sender.documentId || !sender.tab?.id || !sender.url) return;
  const {protocol, hostname} = new URL(sender.url);
  if (protocol !== 'https:' || !hostname.endsWith('.bilibili.com')) return;
  chrome.scripting.executeScript({
    target: {tabId: sender.tab.id, documentIds: [sender.documentId]},
    files: lazyPageScripts[type]
  }).then(() => respond({ok:true}), () => respond({ok:false}));
  return true;
});

async function fitPage(tabId, layoutWidth, screenWidth) {
  const tab = await chrome.tabs.get(tabId);
  if (!tab.active) return false;
  const saved = await chrome.storage.local.get(BiliPageScale.key);
  const config = BiliPageScale.normalize(saved[BiliPageScale.key]);
  const currentZoom = await chrome.tabs.getZoom(tabId);
  const factor = config.mode === 'manual' ? config.percent / 100 : 1;
  const target = Math.max(.25, Math.min(5, currentZoom * layoutWidth / screenWidth * factor));
  const settings = await chrome.tabs.getZoomSettings(tabId);
  const needsOriginScope = settings.mode !== 'automatic' || settings.scope !== 'per-origin';
  if (!needsOriginScope && Math.abs(target / currentZoom - 1) < .015) return true;
  if (needsOriginScope) {
    await chrome.tabs.setZoomSettings(tabId, {mode: 'automatic', scope: 'per-origin'});
  }
  await chrome.tabs.setZoom(tabId, target);
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'bili-fit-phone-page' || sender.frameId !== 0 || !sender.tab?.id || !sender.url) return;
  const origin = new URL(sender.url);
  if (origin.protocol !== 'https:' || !supportedHosts.has(origin.hostname)) return;
  const {layoutWidth, screenWidth} = message;
  if (!Number.isFinite(layoutWidth) || !Number.isFinite(screenWidth)
      || screenWidth < 240 || screenWidth > 1400 || layoutWidth < 100 || layoutWidth > 3200) return;
  fitPage(sender.tab.id, layoutWidth, screenWidth).then(
    ok => respond({ok}),
    () => respond({ok: false})
  );
  return true;
});
