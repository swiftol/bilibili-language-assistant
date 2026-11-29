(async () => {
  const mode = document.getElementById('bili-page-scale-mode');
  const controls = document.getElementById('bili-page-scale-controls');
  const percent = document.getElementById('bili-page-scale-percent');
  const value = document.getElementById('bili-page-scale-value');
  const status = document.getElementById('bili-page-scale-status');
  const {key, normalize} = BiliPageScale;
  let writes = Promise.resolve();
  let revision = 0;

  function render() {
    controls.hidden = mode.value !== 'manual';
    value.textContent = percent.value + '%';
  }

  function save() {
    const config = normalize({mode: mode.value, percent: percent.value});
    const current = ++revision;
    status.textContent = '';
    writes = writes.catch(() => {}).then(() => chrome.storage.local.set({[key]: config}));
    writes.then(
      () => { if (current === revision) status.textContent = '已保存'; },
      () => { if (current === revision) status.textContent = '保存失败，请重试'; }
    );
  }

  try {
    const saved = await chrome.storage.local.get(key);
    const config = normalize(saved[key]);
    mode.value = config.mode;
    percent.value = config.percent;
    render();
    mode.disabled = false;
    mode.addEventListener('change', () => { render(); save(); });
    percent.addEventListener('input', render);
    percent.addEventListener('change', save);
  } catch {
    status.textContent = '无法读取页面缩放设置';
  }
})();
