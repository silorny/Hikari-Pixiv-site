const header = document.querySelector('header');
const nav = document.querySelector('nav');
const links = [...document.querySelectorAll('nav a')];
const sections = links.map(link => document.querySelector(link.hash));
const gallery = document.querySelector('.gallery');
const shots = [...gallery.querySelectorAll('a')];
const previews = [...document.querySelectorAll('[data-preview]')];
const controls = document.querySelector('.controls');
const [left, right] = controls.querySelectorAll('button');
const viewer = document.querySelector('dialog');
const image = viewer.querySelector('img');
const caption = viewer.querySelector('span');
const [previous, next, dismiss] = viewer.querySelectorAll('button');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const easeOut = 'cubic-bezier(.18,.9,.25,1)';
let current = 0;
let previewOrigin;

function updateNavigation() {
  header.classList.toggle('scrolled', window.scrollY > 8);
  const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const selected = bottom ? links.length - 1 : sections.findLastIndex(
    section => section.getBoundingClientRect().top <= header.offsetHeight + 40
  );
  const active = links[selected] ?? links[0];
  nav.style.setProperty('--marker', `${active.offsetLeft + active.offsetWidth / 2}px`);
  links.forEach((link, i) => {
    if (i === selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function updateControls() {
  const limit = gallery.scrollWidth - gallery.clientWidth;
  controls.hidden = limit < 2;
  left.disabled = gallery.scrollLeft <= 1;
  right.disabled = gallery.scrollLeft >= limit - 1;
}

function slide(direction) {
  const step = shots[1].offsetLeft - shots[0].offsetLeft;
  const behavior = reducedMotion.matches ? 'auto' : 'smooth';
  gallery.scrollBy({ left: direction * step, behavior });
}

const availableShots = () => shots.filter(shot => shot.hasAttribute('href'));
function showShot(index) {
  const available = availableShots();
  if (!available.length) return;
  const direction = index > current ? 1 : -1;
  current = (index + available.length) % available.length;
  const shot = available[current];
  image.src = shot.href;
  image.alt = shot.textContent.trim();
  caption.textContent = `${image.alt} · ${current + 1}/${available.length}`;
  if (viewer.open && !reducedMotion.matches) {
    image.animate([{ opacity: .3, translate: `${direction * 24}px 0`, scale: .976 },
      { opacity: 1, translate: '0 0', scale: 1 }], { duration: 320, easing: easeOut });
  }
}

// Animate the actual dialog image between its thumbnail and its fitted position.
function zoomPreview(closing = false) {
  if (reducedMotion.matches) return;
  const shot = availableShots()[current];
  const excerpt = previewOrigin?.dataset.preview === shot?.dataset.screen
    ? previewOrigin?.querySelector('.excerpt') : null;
  const thumb = excerpt || shot?.querySelector('img');
  if (!thumb) return;
  image.getAnimations().forEach(animation => animation.cancel());
  const origin = thumb.getBoundingClientRect();
  const fitted = image.getBoundingClientRect();
  if (!fitted.width || !origin.width) return;
  const galleryBounds = (excerpt ? previewOrigin : gallery).getBoundingClientRect();
  const visible = origin.left >= galleryBounds.left - 1 && origin.right <= galleryBounds.right + 1
    && origin.top < innerHeight && origin.bottom > header.offsetHeight;
  const x = origin.left - fitted.left + (origin.width - fitted.width) / 2;
  const y = origin.top - fitted.top + (origin.height - fitted.height) / 2;
  const start = visible ? `translate(${x}px, ${y}px) scale(${origin.width / fitted.width})` : 'scale(.93)';
  return image.animate([{ transform: start, opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: closing ? 225 : 445, direction: closing ? 'reverse' : 'normal',
    easing: closing ? 'cubic-bezier(.35,.85,.5,1)' : easeOut
  });
}

function closeViewer() {
  if (!viewer.open || viewer.classList.contains('closing')) return;
  const zoom = zoomPreview(true);
  if (!zoom) return viewer.close();
  viewer.classList.add('closing');
  const finish = () => {
    viewer.close();
    viewer.classList.remove('closing');
  };
  zoom.onfinish = zoom.oncancel = finish;
}

function bindPreview(link, shot, origin = null) {
  link.addEventListener('click', event => {
    if (!shot.hasAttribute('href') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    previewOrigin = origin;
    showShot(availableShots().indexOf(shot));
    viewer.showModal();
    zoomPreview();
  });
}
shots.forEach(shot => bindPreview(shot, shot));
previews.forEach(card => bindPreview(card.querySelector('a'),
  shots.find(shot => shot.dataset.screen === card.dataset.preview), card));
previous.onclick = () => showShot(current - 1);
next.onclick = () => showShot(current + 1);
dismiss.onclick = closeViewer;
viewer.oncancel = event => {
  event.preventDefault();
  closeViewer();
};
viewer.onclick = event => { if (event.target === viewer) closeViewer(); };
viewer.onkeydown = event => {
  if (viewer.classList.contains('closing')) return;
  if (event.key === 'ArrowLeft') showShot(current - 1);
  if (event.key === 'ArrowRight') showShot(current + 1);
};
left.onclick = () => slide(-1);
right.onclick = () => slide(1);
gallery.addEventListener('scroll', updateControls, { passive: true });
window.addEventListener('scroll', updateNavigation, { passive: true });
window.addEventListener('resize', () => {
  updateControls();
  updateNavigation();
});
const picker = document.querySelector('.language');
const language = picker.querySelector('.language-trigger');
const menu = picker.querySelector('#languages');
const options = [...menu.querySelectorAll('a')];
const selectedLanguage = menu.querySelector('[aria-checked="true"]');
const themeButton = document.querySelector('.theme');
let mode = document.documentElement.dataset.theme || 'light';
const assets = new URL('assets/', document.querySelector('script[src$="script.js"]').src);
const pictures = [...document.querySelectorAll('img[src*="screenshots/"]')];
const galleryLabels = shots.map(shot => shot.querySelector('strong').textContent);
const themedURL = url => url.replace(/_(light|dark)\./, '_' + mode + '.');

function renderTheme() {
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name="theme-color"]').content = mode === 'dark' ? '#101b31' : '#f1faff';
  themeButton.setAttribute('aria-label', themeButton.dataset[mode === 'light' ? 'dark' : 'light']);
  for (const img of pictures) {
    img.dataset.original ||= img.getAttribute('src');
    const url = themedURL(img.dataset.original);
    const shot = img.closest('[data-screen]');
    if (shot) {
      shot.href = url;
      shot.querySelector('strong').textContent = galleryLabels[shots.indexOf(shot)];
    }
    const fallback = () => {
      img.onerror = null;
      if (shot) {
        shot.removeAttribute('href');
        shot.querySelector('strong').textContent += ' · ' + language.dataset.pending;
      }
      img.src = new URL('placeholder.svg', assets);
    };
    img.onerror = fallback;
    if (img.getAttribute('src') !== url) img.src = url;
    else if (img.complete && !img.naturalWidth) fallback();
  }
  for (const card of previews) {
    const link = card.querySelector('a');
    const shot = shots.find(item => item.dataset.screen === card.dataset.preview);
    link.href = themedURL(link.href);
    link.setAttribute('aria-label', [link.textContent, viewer.getAttribute('aria-label'), galleryLabels[shots.indexOf(shot)]].join(' · '));
  }
  updateControls();
  updateNavigation();
}
function setMenu(open, restoreFocus = false) {
  language.setAttribute('aria-expanded', open);
  menu.inert = !open;
  if (open) selectedLanguage.focus({ preventScroll: true });
  else if (restoreFocus) language.focus({ preventScroll: true });
}

language.onclick = () => setMenu(menu.inert);
options.forEach(option => {
  option.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMenu(false, true);
    if (option === selectedLanguage) event.preventDefault();
    else {
      const section = nav.querySelector('[aria-current]')?.hash || location.hash;
      option.hash = section === '#top' ? '' : section;
    }
  });
});
picker.addEventListener('keydown', event => {
  const index = options.indexOf(event.target);
  const last = options.length - 1;
  switch (event.key) {
    case ' ': if (index < 0) return; options[index].click(); break;
    case 'Escape': setMenu(false, true); break;
    case 'ArrowDown':
    case 'ArrowUp': {
      if (menu.inert) setMenu(true);
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        options[(index + step + options.length) % options.length].focus();
      }
      break;
    }
    case 'Home': if (!menu.inert) options[0].focus(); break;
    case 'End': if (!menu.inert) options[last].focus(); break;
    default: return;
  }
  event.preventDefault();
});
function dismissMenu(event) {
  if (!menu.inert && !picker.contains(event.target)) setMenu(false);
}
document.addEventListener('pointerdown', dismissMenu);
document.addEventListener('focusin', dismissMenu);
// The new palette spreads from the switch, including imagery and the sky.
let activeTransition;
function transitionPage(kind, update) {
  if (reducedMotion.matches || !document.startViewTransition) {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.change = kind;
  if (kind === 'theme') {
    const rect = themeButton.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--origin-x', `${x}px`);
    root.style.setProperty('--origin-y', `${y}px`);
    root.style.setProperty('--reach-end', `${radius + 60}px`);
  }
  activeTransition?.skipTransition();
  const transition = document.startViewTransition(async () => {
    update();
    // Only hold the first frame for the two locally bundled hero images.
    await Promise.allSettled([...document.querySelectorAll('.phone img')].map(img => img.decode()));
  });
  activeTransition = transition;
  transition.ready.catch(() => {}); // The browser can skip a transition on rapid input.
  transition.finished.finally(() => {
    if (activeTransition !== transition) return;
    activeTransition = null;
    delete root.dataset.change;
  });
}

themeButton.onclick = () => transitionPage('theme', () => {
  mode = mode === 'light' ? 'dark' : 'light';
  renderTheme();
  try { localStorage.setItem('hikari-mode', mode); } catch { /* Storage is optional. */ }
});
// Some browsers target the root snapshot during the wave, even over the switch.
document.documentElement.addEventListener('click', event => {
  if (event.target !== document.documentElement || document.documentElement.dataset.change !== 'theme') return;
  const { left, right, top, bottom } = themeButton.getBoundingClientRect();
  if (event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom) {
    themeButton.click();
  }
});
renderTheme();

// Stagger only elements entering together; offscreen items never block the layout.
if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (reducedMotion.matches || entry.target.matches(':focus-within')) continue;
      entry.target.animate([
        { opacity: 0, transform: 'translateY(24px) scale(.985)' },
        { opacity: 1, transform: 'none' }
      ], { duration: 600, delay: Math.min(order++, 4) * 65, easing: easeOut, fill: 'backwards' });
    }
  }, { rootMargin: '0px 0px -4% 0px' });
  document.querySelectorAll('.section h2, .gallery a, article, #download > *').forEach(node => reveal.observe(node));
}
