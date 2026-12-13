// Playwright run-code. Simulate an unavailable client, a silent iframe, then recovery.
async page => {
  const origin = new URL(page.url()).origin;
  let hits = 0;
  await page.route("https://giscus.app/client.js", route => {
    if (++hits === 1) return route.abort();
    return route.fulfill({contentType:"text/javascript", headers:{"Access-Control-Allow-Origin":"*"},
      body:"{const f=document.createElement('iframe'); f.className='giscus-frame'; f.src='https://giscus.app/widget'; document.currentScript.replaceWith(f);}"});
  });
  await page.route("https://giscus.app/widget", route => route.fulfill({
    contentType:"text/html", body:hits===2 ? "<p>offline</p>" :
      "<script>parent.postMessage({giscus:{resizeHeight:280}},'*')</script>"
  }));
  await page.addInitScript(() => Object.defineProperty(navigator.connection,'saveData',{get:()=>true}));
  await page.goto(origin + "/link.html");
  const button=page.locator('#cmButton');
  if (hits || await button.getAttribute('data-issue') !== '4' ||
      !(await page.locator('.discussion a').getAttribute('href')).endsWith('/issues/4')) throw Error('Invalid link');
  for (const label of ['重新加载评论','重新加载评论','刷新评论']) {
    await button.click();
    await page.getByRole('button',{name:label,exact:true,disabled:false}).waitFor({timeout:19000});
  }
  const config=await page.locator('#cmButton').getAttribute('data-issue');
  if(config!=='4') throw Error('Wrong discussion');
  if(hits!==3 || await page.locator('#comments iframe').count()!==1 ||
     await page.locator('#comment-status').innerText()) throw Error('Comment retry failed');
}
