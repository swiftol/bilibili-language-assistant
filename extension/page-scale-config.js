globalThis.BiliPageScale = {
  key: 'bili-page-scale',
  normalize(value) {
    const fixedPercent = Number(value?.percent);
    return {
      mode: value?.mode === 'manual' ? 'manual' : 'auto',
      percent: Number.isFinite(fixedPercent) ? Math.max(75, Math.min(150, fixedPercent)) : 100
    };
  }
};
