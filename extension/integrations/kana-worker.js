(() => {
  const kanji = /[\u3400-\u9fff々]/u;
  const hosts = new Set([
    'www.bilibili.com', 't.bilibili.com', 'space.bilibili.com',
    'message.bilibili.com', 'search.bilibili.com'
  ]);
  const readings = new Map();
  let tokenizer;

  function loadTokenizer() {
    if (!tokenizer) {
      tokenizer = new Promise((resolve, reject) => {
        kuromoji.builder({dicPath: chrome.runtime.getURL('vendor/dict/')})
          .build((error, value) => error ? reject(error) : resolve(value));
      }).catch(error => {
        tokenizer = null;
        throw error;
      });
    }
    return tokenizer;
  }

  async function annotate(text) {
    if (!kanji.test(text)) return text;
    const engine = await loadTokenizer();
    if (readings.has(text)) return readings.get(text);
    const result = engine.tokenize(text).map(token => {
      const surface = token.surface_form;
      if (!kanji.test(surface) || !token.reading || token.reading === '*') return surface;
      const kana = token.reading.replace(/[\u30a1-\u30f6]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60));
      return surface + '（' + kana + '）';
    }).join('');
    if (text.length <= 1000) {
      readings.set(text, result);
      if (readings.size > 500) readings.delete(readings.keys().next().value);
    }
    return result;
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'bili-kana-annotate' || sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
        !sender.url || typeof message.text !== 'string' || message.text.length > 50000) return;
    const {protocol, hostname} = new URL(sender.url);
    if (protocol !== 'https:' || !hosts.has(hostname)) return;
    annotate(message.text).then(text => respond({text}), () => respond({error: true}));
    return true;
  });
})();
