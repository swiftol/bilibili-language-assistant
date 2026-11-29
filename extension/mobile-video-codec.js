(() => {
  if (window.top !== window || !/\/(?:video|bangumi\/play)\//.test(location.pathname)) return;
  if ((!matchMedia('(any-pointer: coarse)').matches && !navigator.maxTouchPoints)
      || Math.min(screen.width, screen.height) > 699) return;
  const capabilities = navigator.mediaCapabilities;
  if (!capabilities?.decodingInfo) return;

  const preference = 'bilibili_player_codec_prefer_type';
  const avc = '2';
  function probe(codec) {
    return capabilities.decodingInfo({
      type: 'media-source',
      video: {
        contentType: 'video/mp4; codecs="' + codec + '"',
        width: 1080,
        height: 1920,
        bitrate: 5000000,
        framerate: 30
      }
    });
  }

  async function preferHardwareDecoder() {
    try {
      if (localStorage.getItem(preference) !== null) return;
      const [h264, av1] = await Promise.all([probe('avc1.640028'), probe('av01.0.08M.08')]);
      if (!h264.supported || !h264.powerEfficient || !av1.supported || av1.powerEfficient) return;
      if (localStorage.getItem(preference) !== null || document.querySelector('video[src], video source[src]')) return;
      // Use Bilibili's own AVC preference before the first stream is selected.
      localStorage.setItem(preference, avc);
    } catch {
      // Keep the site's choice if codec capabilities or site storage are unavailable.
    }
  }
  void preferHardwareDecoder();
})();
