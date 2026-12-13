// Keep ordinary links, scroll restoration, history and keyboard navigation native.
(async () => {
  if (!('serviceWorker' in navigator)) return;
  const connection = navigator.connection;
  const limited = () => connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType);
  await navigator.serviceWorker.register('/journal-sw.js', {updateViaCache:'none'});
  const registration = await navigator.serviceWorker.ready;
  const sent = new Set();
  function warm(path, reuse = false) {
    if (!path || limited() || !navigator.onLine || document.hidden || sent.has(path)) return;
    sent.add(path);
    registration.active?.postMessage({warm:path, reuse});
  }
  const current = location.pathname === '/index.html' ? '/' : location.pathname;
  let timer;
  function anticipate(event) {
    const anchor = event.target?.closest?.('a[href]');
    if (!anchor || anchor.origin !== location.origin || anchor.target || anchor.hasAttribute('download')) return;
    const path = anchor.pathname === '/index.html' ? '/' : anchor.pathname;
    if (path === current || (path !== '/' && !path.endsWith('.html'))) return;
    clearTimeout(timer);
    if (event.type === 'pointerover') timer = setTimeout(() => warm(path), 65);
    else warm(path);
  }
  document.addEventListener('pointerover', anticipate, {passive:true});
  document.addEventListener('pointerout', () => clearTimeout(timer), {passive:true});
  document.addEventListener('focusin', anticipate);
  document.addEventListener('pointerdown', anticipate, {passive:true});

  // The first document was delivered before the worker controlled this tab.
  if (!performance.getEntriesByType('navigation')[0]?.workerStart) {
    warm(current, true);
    warm(document.querySelector('img.gitiu-brand-logo')?.getAttribute('src'), true);
    warm('/logos/mark.svg', true);
  }
  const next = document.querySelector('.gitiu-post-item,.SideNav-item,.gitiu-talk-item');
  const candidates = current === '/' ? ['/tag.html', next?.pathname, '/talk.html'] :
    ['/', current === '/tag.html' || current === '/talk.html' ? next?.pathname : '/tag.html'];
  for (const path of candidates) {
    await new Promise(resolve => setTimeout(resolve, 300));
    if (document.hidden || limited()) break;
    warm(path);
  }
})().catch(() => { /* Storage disabled or registration unavailable: use normal navigation. */ });
