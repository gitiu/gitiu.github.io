// Playwright CLI run-code on a local static server with gzip enabled.
// Use a separate context per URL. No worker, prefetch, HTTP cache, or shared cookies.
async page => {
  const origin = new URL(page.url()).origin;
  const browser = page.context().browser();
  const index = await page.request.get(origin + '/gitiu-post-meta.json');
  if (!index.ok()) throw Error('Missing generated post metadata');
  const posts = Object.values(await index.json()).filter(post => post.postUrl);
  const routes = ['/', '/page2.html', '/tag.html', '/talk.html', '/about.html', '/link.html',
    ...posts.map(post => new URL(post.postUrl, origin).pathname)];
  const results = [];
  for (const route of routes) {
    const context = await browser.newContext({
      serviceWorkers: 'block',
      viewport: {width: 390, height: 844},
      deviceScaleFactor: 3
    });
    try {
      const tab = await context.newPage();
      const errors = [];
      tab.on('pageerror', error => errors.push(error.message));
      tab.on('response', response => {
        if (!response.ok() || response.fromServiceWorker()) errors.push(response.url());
      });
      tab.on('requestfailed', request => errors.push(request.url()));
      const cdp = await context.newCDPSession(tab);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', {cacheDisabled: true});
      await cdp.send('Network.setBypassServiceWorker', {bypass: true});
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 80, downloadThroughput: 200000, uploadThroughput: 100000
      });
      await tab.addInitScript(() => {
        delete Navigator.prototype.serviceWorker;
        new PerformanceObserver(list => {
          window.lastPaint = list.getEntries().at(-1).startTime;
        }).observe({type: 'largest-contentful-paint', buffered: true});
      });
      await tab.goto(origin + route);
      await tab.waitForFunction(() => window.lastPaint && window.__gitiuBentoReady);
      const lead = tab.locator('#postBody img').first();
      if (await lead.count()) await lead.evaluate(image => image.decode());
      await tab.waitForTimeout(160);
      const sample = await tab.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        const first = document.querySelector('#postBody img');
        return {
          inlineLead: first?.currentSrc.startsWith('data:image/avif') || false,
          duplicateLead: first && resources.some(e => e.name === first.src ||
            [...first.closest('picture')?.querySelectorAll('source[media]') || []]
              .some(source => source.srcset.startsWith('/') && e.name === new URL(source.srcset, location.href).href)),
          path: location.pathname,
          fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime,
          lcp: window.lastPaint,
          load: Math.round(nav.loadEventEnd),
          photo: Math.round(resources.find(e => e.name === first?.currentSrc)?.responseEnd || 0),
          bytes: nav.transferSize,
          worker: nav.workerStart,
          prefetch: resources.some(e => e.name.includes('/journal-nav.js')),
          content: document.querySelector('main').innerText.trim().length
        };
      });
      if (errors.length || sample.prefetch || sample.worker || !sample.bytes || !sample.content)
        throw Error(JSON.stringify({sample, errors}));
      if (route === '/post/12.html' && (!sample.inlineLead || sample.duplicateLead))
        throw Error('Expected one inline lead photo: ' + JSON.stringify(sample));
      results.push(sample);
    } finally {
      await context.close();
    }
  }
  return results;
}
