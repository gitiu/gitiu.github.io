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
  // Fetch only documents, two at a time. Keep the smaller budget on 3G.
  const slow = connection?.effectiveType === '3g';
  const links = [...document.querySelectorAll('.gitiu-post-item,.SideNav-item,.gitiu-talk-item')]
    .filter(a => a.origin === location.origin && !a.hidden && a.getClientRects().length)
    .slice(0, slow ? 1 : 4);
  const candidates = new Set([current === '/' ? '/tag.html' : '/', links[0]?.pathname,
    current === '/' ? '/talk.html' : '/tag.html', ...links.slice(1).map(a => a.pathname)]);
  let count = 0;
  for (const path of candidates) {
    if (!path || path === current || sent.has(path)) continue;
    if (slow || (count && count % 2 === 0))
      await new Promise(resolve => setTimeout(resolve, 300));
    if (document.hidden || limited()) break;
    warm(path);
    count++;
  }
})().catch(() => { /* Storage disabled or registration unavailable: use normal navigation. */ });
