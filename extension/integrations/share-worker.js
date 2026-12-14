importScripts(chrome.runtime.getURL('vendor/js-md5.js'));

(() => {
  const webOrigin = 'https://www.bilibili.com';
  const dynamicOrigin = 'https://t.bilibili.com';
  const trustedOrigins = new Set([webOrigin, dynamicOrigin, 'https://space.bilibili.com']);
  const uid = /^[1-9]\d{0,19}$/;
  const mixinOrder = [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
    27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
    37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
    22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52
  ];

  function shareUrl(value) {
    if (typeof value !== 'string' || value.length > 260) return '';
    let source;
    try { source = new URL(value); } catch { return ''; }
    if (source.username || source.password || source.hash) return '';
    if (source.search) return '';
    const dynamic = source.origin === webOrigin ? /^\/opus\/([1-9]\d{0,19})\/?$/.exec(source.pathname) :
      source.origin === dynamicOrigin && /^\/([1-9]\d{0,19})\/?$/.exec(source.pathname);
    return dynamic ? webOrigin + '/opus/' + dynamic[1] : '';
  }

  function failed(code, message) {
    return {ok: false, code, message};
  }

  function signedEndpoint(images, mid, recipient, deviceId) {
    const stem = value => typeof value === 'string' && /\/([a-f0-9]{32})\.[a-z]+$/i.exec(value)?.[1];
    const image = stem(images?.img_url);
    const sub = stem(images?.sub_url);
    if (!image || !sub) return null;
    const key = image + sub;
    const mixed = mixinOrder.slice(0, 32).map(index => key[index]).join('');
    const endpoint = new URL('https://api.vc.bilibili.com/web_im/v1/web_im/send_msg');
    endpoint.search = new URLSearchParams({
      w_dev_id: deviceId,
      w_receiver_id: recipient,
      w_sender_uid: mid,
      wts: String(Math.round(Date.now() / 1000))
    });
    endpoint.searchParams.set('w_rid', globalThis.md5(endpoint.searchParams.toString() + mixed));
    return endpoint.href;
  }

  async function prepareShare({mid, recipient}, url) {
    let nav;
    try {
      const response = await fetch('https://api.bilibili.com/x/web-interface/nav', {
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(6000)
      });
      if (!response.ok) return failed('account-network', '暂时无法核对 B 站账号');
      nav = await response.json();
    } catch {
      return failed('account-network', '暂时无法核对 B 站账号');
    }
    if (nav?.code === -101 || nav?.data?.isLogin === false) return failed('auth', '请先登录 B 站');
    if (nav?.code !== 0 || nav.data?.isLogin !== true) return failed('account-network', '暂时无法核对 B 站账号');
    if (String(nav.data.mid) !== mid) return failed('account-changed', '登录账号已经切换，请重新打开轮盘');

    const deviceId = crypto.randomUUID().toUpperCase();
    const endpoint = signedEndpoint(nav.data.wbi_img, mid, recipient, deviceId);
    if (!endpoint) return failed('account-network', '暂时无法获取私信签名，请重新打开轮盘');
    const fields = {
      'msg[sender_uid]': mid,
      'msg[receiver_id]': recipient,
      'msg[receiver_type]': '1',
      'msg[msg_type]': '1',
      'msg[msg_status]': '0',
      'msg[dev_id]': deviceId,
      'msg[timestamp]': String(Math.floor(Date.now() / 1000)),
      'msg[new_face_version]': '1',
      'msg[content]': JSON.stringify({content: url}),
      from_firework: '0',
      build: '0',
      mobi_app: 'web'
    };
    return {ok: true, endpoint, fields};
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'bili-share-prepare' || sender.id !== chrome.runtime.id ||
        sender.frameId !== 0 || !Number.isInteger(sender.tab?.id) ||
        !trustedOrigins.has(sender.origin) || !sender.url) return;
    try { if (new URL(sender.url).origin !== sender.origin) return; } catch { return; }
    const {mid, recipient} = message;
    const url = shareUrl(message.url);
    if (!url || typeof mid !== 'string' || typeof recipient !== 'string' || !uid.test(mid) ||
        !uid.test(recipient) || recipient === mid) {
      respond(failed('invalid', '转发对象或链接无效'));
      return;
    }
    prepareShare(message, url).then(respond, () => respond(failed('prepare', '暂时无法准备转发，请重试')));
    return true;
  });
})();
