const threadSetting = 'bili-integration-btr';
const threadScript = {
  id: 'bili-thread-ripper',
  matches: ['https://*.bilibili.com/*'],
  excludeMatches: ['https://www.bilibili.com/', 'https://www.bilibili.com/?*'],
  js: ['integrations/thread-entry.js'],
  runAt: 'document_start',
  world: 'MAIN',
  persistAcrossSessions: true
};

let threadUpdate = Promise.resolve();

async function applyThreadRegistration(enabled) {
  const filter = {ids: [threadScript.id]};
  const registered = await chrome.scripting.getRegisteredContentScripts(filter);
  if (enabled && !registered.length) await chrome.scripting.registerContentScripts([threadScript]);
  if (!enabled && registered.length) await chrome.scripting.unregisterContentScripts(filter);
}

function syncThreadRegistration(enabled) {
  const update = threadUpdate.catch(() => {}).then(async () => {
    const saved = await chrome.storage.local.get(threadSetting);
    const previous = saved[threadSetting] === true;
    await applyThreadRegistration(enabled ?? previous);
    if (enabled === undefined || enabled === previous) return;
    try {
      await chrome.storage.local.set({[threadSetting]:enabled});
    } catch (error) {
      await applyThreadRegistration(previous);
      throw error;
    }
  });
  threadUpdate = update;
  return update;
}

const syncThread = () => syncThreadRegistration().catch(error => console.error('线程撕裂者注册失败', error));
chrome.runtime.onInstalled.addListener(syncThread);
chrome.runtime.onStartup.addListener(syncThread);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[threadSetting]) syncThread();
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'bili-set-thread-registration' || typeof message.enabled !== 'boolean' || sender.id !== chrome.runtime.id ||
      sender.frameId !== 0 || !sender.url?.startsWith('https://www.bilibili.com/')) return;
  syncThreadRegistration(message.enabled).then(() => respond({ok:true}), () => respond({ok:false}));
  return true;
});
