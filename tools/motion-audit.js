// Exercise real SVG motion and pause/resume without a video or a timer loop.
async page => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(new URL('/',page.url()).href);
  const cover=page.locator('.cover');
  const motion=page.locator('#motion');
  if(await motion.locator('svg').count() || await motion.getAttribute('title')) throw Error('Unexpected player UI');
  const area=await cover.boundingBox();
  const toggleAt=(x,y)=>page.mouse.click(area.x+area.width*x,area.y+area.height*y);
  for (const link of await cover.locator('a').all()) await link.click({trial:true});
  const read=()=>page.evaluate(()=>['.dusk','.flight','.gull','.boat','.tail','.cat-head','.ripples use','.glow'].map(sel=>{
    const style=getComputedStyle(document.querySelector(sel));
    return [style.transform,style.d,style.opacity].join('/');
  }));
  const a=await read();
  await page.waitForTimeout(630);
  const b=await read();
  for(const i of [0,1,2,3,4,6,7]) if(a[i]===b[i])throw Error('Missing movement '+i);
  await toggleAt(.78,.35);
  await page.waitForTimeout(90);
  const paused=await read();
  await page.waitForTimeout(300);
  if(JSON.stringify(paused)!==JSON.stringify(await read()))throw Error('Pause failed');
  await toggleAt(.25,.45);
  if(await cover.evaluate(el=>el.classList.contains('still')))throw Error('Tap to resume failed');
  await motion.press('Space');
  await page.reload();
  await page.getByRole('button',{name:'播放风景动画'}).press('Enter');
  if(await cover.evaluate(el=>el.classList.contains('still')))throw Error('Keyboard resume failed');
  await page.setViewportSize({width:390,height:620});
  await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
  await page.locator('.cover.away').waitFor({state:'attached'});
  await page.emulateMedia({reducedMotion:'reduce'});
  if(await page.locator('#motion').isVisible() || await page.locator('.lake').evaluate(el=>el.getAnimations({subtree:true}).length)) throw Error('Reduced motion failed');
}
