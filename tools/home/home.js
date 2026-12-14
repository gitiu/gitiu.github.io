const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const toggle = document.querySelector('#theme');

const choice = new URLSearchParams(location.search).get('logo');
const alternate = ['seal', 'fold'].includes(choice) && new Image(120, 36);
if (alternate) {
  alternate.className = 'gitiu-brand-logo';
  alternate.alt = 'Gitiu';
  document.querySelector('.gitiu-brand-logo').replaceWith(alternate);
}

function syncTheme() {
  const mode = root.dataset.colorMode;
  root.dataset.gitiuSystemDark = system.matches;
  const dark = mode === 'dark' || (mode === 'auto' && system.matches);
  if (alternate) alternate.src = '/logos/gitiu-' + choice + (dark ? '-dark' : '') + '.svg';
  toggle.dataset.mode = mode;
  toggle.title = '切换主题';
  toggle.ariaDescription = '当前' + {light:'浅色', dark:'深色', auto:'跟随系统'}[mode];
}
toggle.addEventListener('click', () => {
  const next = {light:'dark', dark:'auto', auto:'light'}[root.dataset.colorMode];
  root.dataset.colorMode = next;
  try { localStorage.setItem('meek_theme', next); } catch {}
  syncTheme();
});
system.addEventListener('change', syncTheme);
syncTheme();

const today = new Date();
document.querySelector('#copyrightYear').textContent = today.getFullYear();
window.__gitiuBentoReady = 'journal';

// Start after the first paint, even if images or a comment frame are still loading.
if ('serviceWorker' in navigator) {
  requestAnimationFrame(() => requestAnimationFrame(() => import('/journal-nav.js').catch(() => {})));
}
