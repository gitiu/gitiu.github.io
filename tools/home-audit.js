// Run against the generated docs/ site using playwright-cli run-code.
async page => {
  const origin = new URL(page.url()).origin;
  const results = [];
  for (const route of ["/", "/page2.html"]) {
    const tab = await page.context().browser().newPage({ colorScheme: "light" });
    try {
      const requests = [];
      tab.on("request", request => requests.push(new URL(request.url())));
      await tab.goto(origin + route);
      await tab.waitForFunction(() => window.__gitiuBentoReady);
      const posts = await tab.locator(".gitiu-post-item").allTextContents();
      if (!posts.length || posts.some(text => !text.trim())) throw Error("Missing posts on " + route);
      const paths = requests.map(url => url.pathname);
      if (requests.some(url => url.origin !== origin) ||
          paths.some(path => ![route, "/logos/mark.svg", "/journal-nav.js"].includes(path)) ||
          await tab.locator("#buttonHome svg.gitiu-brand-logo").count() !== 1) {
        throw Error("Unexpected home requests: " + paths.join(", "));
      }
      const theme = tab.getByRole("button", { name: "切换主题", exact: true });
      for (const expected of ["dark", "auto", "light"]) {
        await theme.press("Space");
        if (await tab.locator("html").getAttribute("data-color-mode") !== expected)
          throw Error("Failed to switch to " + expected);
      }
      results.push({route, posts: posts.length, paths});
    } finally {
      await tab.close();
    }
  }
  return results;
}
