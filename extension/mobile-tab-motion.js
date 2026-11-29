(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const easing = 'cubic-bezier(.2,.72,.25,1)';
  const barWidth = 48;

  function indicator(tabs, bar) {
    bar.style.width = barWidth + 'px';
    bar.style.transformOrigin = 'left center';
    let positions = [];
    let animation;
    function measure() {
      const bounds = tabs.getBoundingClientRect();
      positions = [...tabs.querySelectorAll('[role=tab]')].map(tab => {
        const box = tab.getBoundingClientRect();
        const width = Math.max(20, Math.min(68, box.width - 14));
        return {left: box.left - bounds.left + tabs.scrollLeft + (box.width - width) / 2, width};
      });
      bar.hidden = positions.length < 2;
    }
    function shape(from, to, progress) {
      const a = positions[from], b = positions[to];
      if (!a || !b) return null;
      const stretch = Math.sin(Math.PI * progress) * Math.min(16, Math.abs(b.left - a.left) / 6);
      const left = a.left + (b.left - a.left) * progress - stretch / 2;
      const width = a.width + (b.width - a.width) * progress + stretch;
      return {transform: `translate3d(${left}px,0,0) scaleX(${width / barWidth})`};
    }
    function move(from, to = from, progress = 0) {
      animation?.cancel();
      animation = null;
      const next = shape(from, to, progress);
      if (next) Object.assign(bar.style, next);
    }
    function settle(from, to, progress, end, options) {
      move(from, to, end);
      const keyframes = Array.from({length: 7}, (_, index) => shape(from, to, progress + (end - progress) * index / 6));
      if (keyframes[0]) animation = bar.animate(keyframes, options);
    }
    return {measure, move, settle};
  }

  function acceptsSwipe(distance, width, elapsed) {
    return distance >= Math.min(42, width * .11) ||
      (distance >= 16 && distance / Math.max(1, elapsed) >= .28);
  }

  function settleOptions(distance, width) {
    return {duration: Math.min(235, 125 + Math.abs(distance) / width * 100), easing, fill: 'forwards'};
  }

  globalThis.BiliMobileTabMotion = {indicator, acceptsSwipe, settleOptions, motion};
})();
