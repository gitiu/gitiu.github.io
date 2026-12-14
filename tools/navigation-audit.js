// Playwright CLI run-code, served docs/ over localhost or HTTPS with caching enabled.
// Use isolated contexts: neither browser cache nor a previous worker can mask failures.
async page => {
  const origin = new URL(page.url()).origin;
  const browser = page.context().browser();
  const results = [];
  for (const saveData of [false, true]) {
    const context = await browser.newContext();
    try {
      const tab = await context.newPage();
      tab.setDefaultTimeout(8000);
      if (saveData) await tab.addInitScript(() => {
        Object.defineProperty(navigator.connection, 'saveData', {get: () => true});
      });
      await tab.goto(origin + '/');
      const articles = await tab.locator('.gitiu-post-item').evaluateAll(links =>
        links.slice(0, navigator.connection?.effectiveType === '3g' ? 1 : 4).map(link => link.pathname));
      const article = articles[0];
      await tab.waitForFunction(() => !!navigator.serviceWorker.controller);
      const cached = async path => {
        const deadline = Date.now() + 8000;
        while (Date.now() < deadline) {
          if (await tab.evaluate(async key => !!await caches.match(key), path)) return;
          await tab.waitForTimeout(60);
        }
        throw Error('Missing cached document: ' + path);
      };
      const clickCached = async selector => {
        const [response] = await Promise.all([
          tab.waitForEvent('response', r => r.request().isNavigationRequest()),
          tab.locator(selector).first().click()
        ]);
        if (!response.fromServiceWorker() || response.status() !== 200)
          throw Error('Expected a worker response for ' + response.url());
      };
      if (saveData) {
        await tab.waitForTimeout(1600);
        if (await tab.evaluate(async paths => (await Promise.all(paths.map(path => caches.match(path)))).some(Boolean),
          ['/tag.html', ...articles])) throw Error('Preloaded pages in data saver mode');
        results.push({saveData, skippedPreload:true});
        continue;
      }
      await Promise.all(['/', '/tag.html', ...articles, '/talk.html'].map(cached));
      await tab.locator('#header a[href="/about.html"]').hover();
      await cached('/about.html');
      await tab.locator('#header a[href="/link.html"]').focus();
      await cached('/link.html');
      await context.setOffline(true);
      await clickCached('#header a[href="/tag.html"]');
      await tab.locator('.SideNav-item').first().waitFor();
      await clickCached('#buttonHome');
      await clickCached('.gitiu-post-item');
      await tab.locator('#postBody').waitFor();
      await context.setOffline(false);
      await tab.goto(origin + '/tag.html?q=journal-audit-no-match');
      await tab.locator('.notFind').waitFor();
      if (await tab.evaluate(async () => !!await caches.match(location.href)))
        throw Error('Stored a search query in Cache Storage');
      results.push({saveData, article, offlineNavigation:true, search:true});
    } finally {
      await context.close();
    }
  }
  return results;
}
