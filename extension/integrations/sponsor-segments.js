(() => {
  const origin = 'https://www.bilibili.com';
  const videoPath = /^\/(?:[a-z]{2,3}(?:-[A-Za-z]{4})?\/)?video\/(BV[a-zA-Z0-9]{10})\/?$/;
  const buckets = new Map();
  const ttl = 10 * 60 * 1000;
  const supportedCategories = new Set(['sponsor', 'selfpromo', 'intro', 'outro', 'interaction']);

  async function fetchBucket(prefix) {
    const url = new URL('/api/skipSegments/' + prefix, 'https://bsb.prts.cc');
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: AbortSignal.timeout(4500)
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error('Segment lookup failed');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid segment response');
    return data;
  }

  async function lookup(bvid, cid) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bvid));
    const prefix = Array.from(new Uint8Array(hash, 0, 2), byte => byte.toString(16).padStart(2, '0')).join('');
    let entry = buckets.get(prefix);
    if (!entry || entry.expires <= Date.now()) {
      if (buckets.size >= 64) buckets.delete(buckets.keys().next().value);
      entry = {expires: Date.now() + ttl, data: fetchBucket(prefix)};
      buckets.set(prefix, entry);
    }
    let bucket;
    try {
      bucket = await entry.data;
    } catch (error) {
      if (buckets.get(prefix) === entry) buckets.delete(prefix);
      throw error;
    }
    const rows = bucket.find(row => row?.videoID === bvid)?.segments;
    if (!Array.isArray(rows)) return [];
    return rows
      .filter(row => row && String(row.cid) === cid && supportedCategories.has(row.category) &&
        row.actionType === 'skip' && Array.isArray(row.segment) && row.segment.length === 2)
      .map(({segment, videoDuration, category}) => ({
        start: segment[0], end: segment[1], duration: videoDuration, category
      }))
      .filter(({start, end}) => Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start);
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'bili-sponsor-segments' || sender.id !== chrome.runtime.id ||
        sender.frameId !== 0 || !sender.tab?.id || sender.origin !== origin || !sender.url ||
        typeof message.cid !== 'string' || !/^\d{1,20}$/.test(message.cid)) return;
    const bvid = videoPath.exec(new URL(sender.url).pathname)?.[1];
    if (!bvid || bvid !== message.bvid) return;
    lookup(bvid, message.cid).then(segments => respond({segments}), () => respond({unavailable: true}));
    return true;
  });
})();
