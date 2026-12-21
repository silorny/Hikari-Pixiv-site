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
const options = [...menu.querySelectorAll('button')];
const themeButton = document.querySelector('.theme');
let mode = 'light';
try {
  const saved = localStorage.getItem('hikari-language');
  if (Object.hasOwn(locales, saved)) language.value = saved;
  if (localStorage.getItem('hikari-mode') === 'dark') mode = 'dark';
} catch { /* Local file previews may block storage. */ }

function renderScreens(copy) {
  const folder = `assets/screenshots/${language.value}`;
  // The author and reader keep the original README mock screenshots.
  const source = key => `${folder}/${key}_${mode}.${key === 'author' || key === 'reader' ? 'jpg' : 'webp'}`;
  for (const shot of shots) {
    const key = shot.dataset.screen;
    const label = copy.screens[key];
    const img = shot.querySelector('img');
    const pending = () => {
      img.onerror = null;
      shot.removeAttribute('href');
      shot.querySelector('strong').textContent = `${label} · ${copy.pending}`;
      img.src = 'assets/placeholder.svg';
    };
    const url = source(key);
    shot.querySelector('strong').textContent = label;
    shot.href = url;
    img.onerror = pending;
    img.src = url;
  }
  for (const [position, key] of [['front', 'home'], ['back', 'detail']]) {
    const hero = document.querySelector(`.${position} img`);
    hero.alt = copy.screens[key];
    hero.onerror = () => {
      hero.onerror = null;
      hero.src = 'assets/placeholder.svg';
    };
    hero.src = source(key);
  }
  for (const card of previews) {
    const key = card.dataset.preview;
    const link = card.querySelector('a');
    link.href = source(key);
    link.setAttribute('aria-label', `${link.textContent} · ${copy.nav[1]} · ${copy.screens[key]}`);
    card.querySelector('img').src = source(key === 'home' ? 'spotlight' : key);
  }
}

function render() {
  const copy = locales[language.value];
  const one = selector => document.querySelector(selector);
  const setTexts = (selector, values) => document.querySelectorAll(selector).forEach((node, i) => {
    node.textContent = values[i];
  });
  document.documentElement.lang = language.value;
  document.documentElement.dataset.theme = mode;
  document.title = `${copy.name === 'Hikari' ? 'Hikari' : copy.name + ' Hikari'} · ${copy.intro} · Android`;
  one('meta[name="description"]').content = copy.description.join(language.value === 'en' ? ' ' : '');
  one('meta[name="theme-color"]').content = mode === 'dark' ? '#101b31' : '#f1faff';
  one('.logo b').textContent = copy.name;
  one('.logo span').hidden = copy.name === 'Hikari';
  one('nav').setAttribute('aria-label', copy.menu);
  const label = options.find(option => option.value === language.value).textContent;
  language.querySelector('span').textContent = label;
  language.setAttribute('aria-label', `${copy.language}: ${label}`);
  one('#language-heading').textContent = copy.language;
  options.forEach(option => option.setAttribute('aria-checked', option.value === language.value));
  themeButton.setAttribute('aria-label', mode === 'light' ? copy.dark : copy.light);
  setTexts('nav a', copy.nav);
  setTexts('h1 b', copy.headline);
  setTexts('.lead span', copy.description);
  one('.kicker').textContent = copy.intro;
  one('.meta span').textContent = copy.min;
  setTexts('.actions span', [copy.android, copy.nav[1]]);
  setTexts('.section h2 span', copy.nav.slice(1, 3));
  viewer.setAttribute('aria-label', copy.nav[1]);
  document.querySelectorAll('.controls button, .viewer-bar button').forEach((button, i) => {
    button.setAttribute('aria-label', copy.controls[i]);
  });
  setTexts('article h3 span, .feature-list h3, article p', copy.features.flat());
  one('#download h2').textContent = copy.download;
  one('#download p').textContent = copy.install;
  one('#download .btn span').textContent = copy.github;
  one('footer p').textContent = copy.legal;
  one('footer .rights-note').textContent = copy.rights;
  setTexts('footer a', copy.footer);
  renderScreens(copy);
  updateControls();
  updateNavigation();
}

function applyPreferences() {
  render();
  try {
    localStorage.setItem('hikari-language', language.value);
    localStorage.setItem('hikari-mode', mode);
  } catch { /* Keep the choice for this page even without storage. */ }
}
function setMenu(open, restoreFocus = false) {
  language.setAttribute('aria-expanded', open);
  menu.inert = !open;
  if (open) options.find(option => option.value === language.value).focus({ preventScroll: true });
  else if (restoreFocus) language.focus({ preventScroll: true });
}

language.onclick = () => setMenu(menu.inert);
options.forEach(option => {
  option.onclick = () => {
    setMenu(false, true);
    if (language.value === option.value) return;
    transitionPage('locale', () => {
      language.value = option.value;
      applyPreferences();
    });
  };
});
picker.addEventListener('keydown', event => {
  const index = options.indexOf(event.target);
  const last = options.length - 1;
  switch (event.key) {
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
  applyPreferences();
});
// Some browsers target the root snapshot during the wave, even over the switch.
document.documentElement.addEventListener('click', event => {
  if (event.target !== document.documentElement || document.documentElement.dataset.change !== 'theme') return;
  const { left, right, top, bottom } = themeButton.getBoundingClientRect();
  if (event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom) {
    themeButton.click();
  }
});
render();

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
