async page => {
  const origin = new URL(page.url()).origin;
  const tab = await page.context().browser().newPage({
    viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'
  });
  tab.setDefaultTimeout(5000);
  const errors = [];
  tab.on('pageerror', error => errors.push(error.message));
  await tab.route('https://**', route => route.abort());
  const visit = path => tab.goto(origin + path);
  try {
    await visit('/tag.html');
    const input = tab.locator('input[type=search]');
    await input.tap();
    await input.fill('看海');
    if (await tab.locator('.lists:visible').count() !== 1) throw Error('Live filter');
    await input.press('Enter');
    if (await input.evaluate(el => el === document.activeElement)) throw Error('Search focus');
    await tab.locator('#taglabel button').first().tap();
    await tab.goBack();
    if (await input.inputValue() !== '看海') throw Error('Search history');
    await visit('/post/1.html');
    await tab.locator('.toc-icon').tap();
    await tab.locator('#chapters a').nth(2).tap();
    await tab.waitForFunction(() => location.hash && document.querySelector('#chapters').hidden);
    await tab.evaluate(() => scrollTo(0,1200));
    await tab.waitForSelector('#header.tucked');
    await tab.evaluate(() => scrollBy(0,-160));
    await tab.waitForFunction(() => document.querySelector('#header').getBoundingClientRect().top === 0);
    await tab.locator('#theme').tap();
    await tab.waitForFunction(() => document.documentElement.dataset.colorMode === 'dark');
    await visit('/post/12.html');
    await tab.locator('#postBody img').first().tap();
    const dialog = tab.locator('dialog[open]');
    await dialog.waitFor();
    const session = await tab.context().newCDPSession(tab);
    const swipe = async (x,y,dx,dy) => {
      for (const [type,touchPoints] of [['touchStart',[{x,y}]],['touchMove',[{x:x+dx,y:y+dy}]],['touchEnd',[]]])
        await session.send('Input.dispatchTouchEvent',{type,touchPoints});
    };
    await swipe(260,365,-150,5);
    await tab.waitForFunction(() => !document.querySelector('[data-action=prev]').disabled);
    await tab.setViewportSize({width:812,height:375});
    await tab.waitForFunction(() => document.querySelector('.gv-stage').clientHeight > 290);
    await swipe(390,155,0,125);
    await dialog.waitFor({state:'hidden'});
    if (errors.length) throw Error(errors.join(', '));
    return 'Search, history, chapters, header, theme, gallery and gestures OK';
  } finally {
    await tab.close();
  }
}
