importScripts('page-scale-config.js');
importScripts('integrations/thread-registration.js');
importScripts('integrations/sponsor-segments.js');
importScripts('vendor/kuromoji.js', 'integrations/kana-worker.js');
importScripts('integrations/share-worker.js');

const supportedHosts = new Set([
  'www.bilibili.com', 't.bilibili.com', 'space.bilibili.com',
  'message.bilibili.com', 'search.bilibili.com'
]);

// Android can open a saved web app before its local extension scripts are ready.
const checkingStandaloneTabs = new Set();
async function recoverStandaloneTab(tabId) {
  if (!tabId || checkingStandaloneTabs.has(tabId)) return;
  checkingStandaloneTabs.add(tabId);
  const key = `biliRecoveredStandaloneTab:${tabId}`;
  try {
    const recovered = await chrome.storage.session.get(key);
    if (recovered[key]) return;
    const [status] = await chrome.scripting.executeScript({
      target: {tabId},
      func: () => document.visibilityState === 'visible' && document.readyState === 'complete' &&
          matchMedia('(display-mode: standalone)').matches && navigator.maxTouchPoints > 0 &&
          !document.getElementById('bili-mobile-first-paint')
    });
    if (!status?.result) return;
    // Vivaldi can start the worker while it is still reading the content scripts
    // from Android storage. Let those reads finish before the one-time reload.
    await new Promise(resolve => setTimeout(resolve, 3500));
    await chrome.storage.session.set({[key]: true});
    await chrome.scripting.executeScript({
      target: {tabId, documentIds: [status.documentId]},
      func: () => {
        if (document.visibilityState === 'visible' && !document.getElementById('bili-mobile-first-paint')) {
          location.reload();
        }
      }
    });
  } catch {
    // The app may have navigated or closed while waiting for the browser.
  } finally {
    checkingStandaloneTabs.delete(tabId);
  }
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status === 'complete' && tab.url?.startsWith('https://www.bilibili.com/')) {
    void recoverStandaloneTab(tabId);
  }
});

let standaloneStartupCheck;
function checkStandaloneStartup() {
  if (standaloneStartupCheck) return;
  standaloneStartupCheck = (async () => {
    for (const delay of [0, 900, 2400, 5000, 10000]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const tabs = await chrome.tabs.query({url: 'https://www.bilibili.com/*'});
      await Promise.all(tabs.map(tab => recoverStandaloneTab(tab.id)));
    }
  })().catch(() => {}).finally(() => { standaloneStartupCheck = null; });
}
chrome.runtime.onStartup.addListener(checkStandaloneStartup);
checkStandaloneStartup();

if (chrome.alarms) {
  const prefix = 'bili-sleep:';
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (message?.type !== 'bili-sleep-timer' || sender.frameId !== 0 ||
        !sender.tab?.id || sender.origin !== 'https://www.bilibili.com') return;
    const name = prefix + sender.tab.id;
    const deadline = message.deadline;
    if (deadline === 0) void chrome.alarms.clear(name).catch(() => {});
    else if (Number.isSafeInteger(deadline) && deadline > Date.now() && deadline - Date.now() <= 4 * 60 * 60 * 1000) {
      void chrome.alarms.create(name, {when:deadline})?.catch(() => {});
    }
  });
  chrome.alarms.onAlarm.addListener(alarm => {
    if (!alarm.name.startsWith(prefix)) return;
    const tabId = Number(alarm.name.slice(prefix.length));
    if (!Number.isInteger(tabId) || tabId < 1) return;
    void chrome.tabs.sendMessage(tabId, {type:'bili-sleep-timer-expire'}, {frameId:0}).catch(() => {});
  });
  chrome.tabs.onRemoved.addListener(tabId => { void chrome.alarms.clear(prefix + tabId).catch(() => {}); });
}

const lazyPageScripts = {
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

async function fitPage(tabId, url, explicit, metric) {
  const [saved, settings, zoom] = await Promise.all([
    chrome.storage.local.get(BiliPageScale.key), chrome.tabs.getZoomSettings(tabId), chrome.tabs.getZoom(tabId)
  ]);
  if (settings.mode !== 'automatic') return true;
  const cfg = BiliPageScale.normalize(saved[BiliPageScale.key]);
  const manual = cfg.mode === 'manual';
  const baseline = settings.defaultZoomFactor || 1;
  const {width, visible, scale} = metric;
  // Only compensate Android's verified 980px desktop fit, never a transient
  // document width. No currentZoom * width ratio; no resize feedback loop.
  const desktop = width < 700 && Math.abs(980 * scale / 1000 - width) <= 2;
  const alreadyFits = Math.abs(visible - width) <= 2;
  if (!manual && !explicit && alreadyFits) return true;
  const legacy = zoom > baseline * 1.5 && visible < width * .74 && Math.abs(scale - 1000) <= 5;
  if (!manual && !explicit && !desktop && !legacy) return true;
  const base = desktop ? 980 / width : baseline;
  const target = Math.min(5, base * (manual ? cfg.percent / 100 : 1));
  if (Math.abs(zoom - target) < .005) return true;
  const tab = await chrome.tabs.get(tabId);
  if (!tab.active || tab.url !== url) return false;
  // Only this tab. Do not persist a site-wide zoom or change other tabs.
  if (settings.scope !== 'per-tab') {
    await chrome.tabs.setZoomSettings(tabId, {mode:'automatic', scope:'per-tab'});
  }
  await chrome.tabs.setZoom(tabId, target);
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'bili-stable-phone-fit' || sender.frameId !== 0 || !sender.tab?.id || !sender.url) return;
  const origin = new URL(sender.url);
  if (origin.protocol !== 'https:' || !supportedHosts.has(origin.hostname)) return;
  const m = message.metric;
  if (!m || ![m.width, m.visible, m.scale].every(Number.isFinite) ||
      m.width < 240 || m.width > 1400 || m.visible < 50 || m.visible > 4000 || m.scale <= 0) return;
  fitPage(sender.tab.id, sender.url, message.explicit === true, m).then(
    ok => respond({ok}), () => respond({ok:false})
  );
  return true;
});
