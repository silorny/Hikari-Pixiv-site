// A single light source for the sky and the nearby interactive surfaces.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = document.querySelector('.sky');
  const light = document.querySelector('.skylight');
  const dialog = document.querySelector('dialog');
  const surfaces = [...document.querySelectorAll('.btn, main button, dialog button, footer a, .gallery a, [data-preview]')];
  surfaces.forEach(surface => surface.classList.add('luminous'));
  const lit = new Set();
  let frame = 0;
  let pointer;

  function clearLight() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = null;
    light.classList.remove('lit');
    for (const surface of lit) surface.classList.remove('lit');
    lit.clear();
  }

  function paint() {
    frame = 0;
    const { clientX: x, clientY: y, target, pointerType } = pointer;
    pointer = null;
    const touch = pointerType === 'touch';
    const skyBounds = sky.getBoundingClientRect();
    const nearby = new Map();
    const modal = dialog.open;
    // Read geometry together. Only update the few surfaces within the light's reach.
    for (const surface of surfaces) {
      if (modal !== dialog.contains(surface) || surface.matches(':disabled, a:not([href])')) continue;
      const direct = surface.contains(target);
      if (!direct && (touch || surface.closest('.gallery'))) continue;
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const dx = Math.max(rect.left - x, 0, x - rect.right);
      const dy = Math.max(rect.top - y, 0, y - rect.bottom);
      const distance = Math.hypot(dx, dy);
      const radius = surface.matches('.btn') ? 50 : 24;
      if (!direct && distance >= radius) continue;
      nearby.set(surface, {
        x: x - rect.left, y: y - rect.top,
        power: direct ? 1 : .54 * (1 - distance / radius) ** 2
      });
    }

    const inSky = !modal && !touch && !!target.closest('.sky') && y < skyBounds.bottom;
    light.classList.toggle('lit', inSky);
    if (inSky) light.style.transform = `translate3d(${x - skyBounds.left}px, ${y - skyBounds.top}px, 0)`;
    for (const surface of lit) {
      if (!nearby.has(surface)) {
        surface.classList.remove('lit');
        lit.delete(surface);
      }
    }
    for (const [surface, spot] of nearby) {
      surface.style.setProperty('--spot-x', `${spot.x}px`);
      surface.style.setProperty('--spot-y', `${spot.y}px`);
      surface.style.setProperty('--strength', spot.power);
      surface.classList.add('lit');
      lit.add(surface);
    }
  }

  function follow(event) {
    if (reduced.matches || !event.isPrimary) return;
    pointer = event;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  document.addEventListener('pointermove', follow, { passive: true });
  document.addEventListener('pointerdown', follow, { passive: true });
  document.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') clearLight();
  });
  document.addEventListener('pointercancel', clearLight);
  document.documentElement.addEventListener('pointerleave', clearLight);
  document.addEventListener('scroll', clearLight, true);
  window.addEventListener('blur', clearLight);
  window.addEventListener('resize', clearLight);
  dialog.addEventListener('close', clearLight);
  reduced.addEventListener('change', clearLight);
})();
