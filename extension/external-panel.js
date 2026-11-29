(() => {
  if (window.top !== window || !document.getElementById('bili-dual-native') || document.getElementById('bili-language-external')) return;

  const storageKey = 'bili-language-launcher-position';
  const margin = 8;
  const snapDistance = 18;
  const dragThreshold = 6;
  const host = document.createElement('div');
  host.id = 'bili-language-external';
  host.hidden = true;
  host.style.cssText = 'position:fixed;z-index:2147483646';
  host.style.setProperty('bottom', 'auto', 'important');
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      button{position:relative;display:flex;align-items:center;gap:5px;box-sizing:border-box;
        min-width:98px;min-height:42px;padding:9px 13px;white-space:nowrap;font:13px system-ui;
        border:1px solid #71e3c377;border-radius:9px;color:#10222a;background:#71e3c3;
        box-shadow:0 4px 20px #0004;cursor:grab;touch-action:none;user-select:none}
      button:active{cursor:grabbing}
      :host([data-dock]) .label{visibility:hidden}
      .gear{display:grid;justify-items:center;align-content:center;line-height:1.05;font-size:18px}
      .version{font:10px/1.15 system-ui;font-variant-numeric:tabular-nums;margin-top:2px}
      :host([data-dock]) .gear{position:absolute;inset-block:0;width:var(--dock-visible)}
      :host([data-dock="left"]) .gear{right:0}
      :host([data-dock="right"]) .gear{left:0}
    </style>
    <button type="button" id="bili-language-external-button" aria-label="语言助手设置">
      <span class="label">语言助手</span><span class="gear" aria-hidden="true">⚙<small class="version"></small></span>
    </button>`;
  const button = root.querySelector('button');
  // Development label. Remove this assignment and markup for release builds.
  root.querySelector('.version').textContent = chrome.runtime.getManifest().version;
  document.documentElement.append(host);

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let position = {x:1,y:1,dock:''};
  let drag = null;
  let ignoreClick = false;
  let changedHere = false;

  function readPosition(value) {
    if (!Number.isFinite(value?.x) || !Number.isFinite(value?.y)) return;
    position = {
      x:clamp(value.x,0,1),
      y:clamp(value.y,0,1),
      dock:value.dock === 'left' || value.dock === 'right' ? value.dock : ''
    };
    render();
  }

  chrome.storage.local.get(storageKey).then(stored => {
    if (!changedHere && !drag) readPosition(stored[storageKey]);
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[storageKey] && !drag) {
      readPosition(changes[storageKey].newValue);
    }
  });

  function bounds() {
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const width = viewport?.width || innerWidth;
    const height = viewport?.height || innerHeight;
    const size = button.getBoundingClientRect();
    const nav = document.getElementById('bili-mobile-web-nav')?.getBoundingClientRect();
    const bottom = nav?.height && nav.top > top && nav.top < top + height ? nav.top : top + height;
    const right = left + width;
    const minX = left + margin;
    const minY = top + margin;
    // Keep enough exposed to drag from beside Android's screen-edge gesture area.
    const grip = Math.min(size.width - 12, Math.max(size.width / 2, 58 * width / (screen.width || width)));
    return {
      minX, maxX:Math.max(minX,right - size.width - margin),
      minY, maxY:Math.max(minY,bottom - size.height - margin),
      dockLeft:left - size.width + grip, dockRight:right - grip, grip
    };
  }

  function place(x, y) {
    host.style.left = x + 'px';
    host.style.top = y + 'px';
  }

  function showDock(dock, grip) {
    if (dock) {
      host.dataset.dock = dock;
      host.style.setProperty('--dock-visible', grip + 'px');
    } else {
      delete host.dataset.dock;
    }
  }

  function render() {
    if (host.hidden || drag) return;
    const b = bounds();
    let x = b.minX + position.x * (b.maxX - b.minX);
    if (position.dock) x = position.dock === 'left' ? b.dockLeft : b.dockRight;
    showDock(position.dock, b.grip);
    place(x, b.minY + position.y * (b.maxY - b.minY));
  }

  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const box = host.getBoundingClientRect();
    ignoreClick = false;
    drag = {id:event.pointerId,startX:event.clientX,startY:event.clientY,x:box.left,y:box.top,moved:false};
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx,dy) < dragThreshold) return;
    drag.moved = true;
    ignoreClick = true;
    const b = bounds();
    showDock('', b.grip);
    place(clamp(drag.x + dx,b.dockLeft,b.dockRight),clamp(drag.y + dy,b.minY,b.maxY));
  });

  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const moved = drag.moved;
    drag = null;
    if (moved && event.type === 'pointerup') {
      const b = bounds();
      const box = host.getBoundingClientRect();
      const dock = box.left <= b.minX + snapDistance ? 'left'
        : box.left >= b.maxX - snapDistance ? 'right' : '';
      position = {
        x:clamp((box.left - b.minX) / (b.maxX - b.minX || 1),0,1),
        y:clamp((box.top - b.minY) / (b.maxY - b.minY || 1),0,1),
        dock
      };
      changedHere = true;
      chrome.storage.local.set({[storageKey]:position}).catch(() => {});
    }
    render();
  }

  button.addEventListener('pointerup', endDrag);
  button.addEventListener('pointercancel', endDrag);
  button.addEventListener('lostpointercapture', endDrag);
  button.addEventListener('click', event => {
    if (ignoreClick && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    document.dispatchEvent(new CustomEvent('bili-panel-open',{detail:JSON.stringify({location:'external',toggle:true})}));
  });

  function update() {
    const full = document.fullscreenElement
      || document.documentElement.hasAttribute('data-bili-language-fullscreen')
      || document.querySelector('.bpx-player-container[data-screen=web],.bpx-player-container[data-screen=full]');
    const hidden = Boolean(full || !document.getElementById('bili-dual-native')?.dataset.playerIntegrated);
    if (host.hidden === hidden) return;
    host.hidden = hidden;
    if (hidden) drag = null;
    else render();
  }

  new MutationObserver(update).observe(document.documentElement,{
    subtree:true,attributes:true,attributeFilter:['data-screen','data-bili-language-fullscreen','data-player-integrated']
  });
  new ResizeObserver(render).observe(button);
  document.addEventListener('fullscreenchange',update);
  window.addEventListener('resize',render);
  window.visualViewport?.addEventListener('resize',render);
  window.visualViewport?.addEventListener('scroll',render);
  update();
})();
