// Exercise real SVG motion and pause/resume without a video or a timer loop.
async page => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(new URL('/',page.url()).href);
  const read=()=>page.evaluate(()=>['.dusk','.flight','.gull','.boat','.tail','.cat-head','.ripples use','.glow'].map(sel=>{
    const style=getComputedStyle(document.querySelector(sel));
    return [style.transform,style.d,style.opacity].join('/');
  }));
  const a=await read();
  await page.waitForTimeout(630);
  const b=await read();
  for(const i of [0,1,2,3,4,6,7]) if(a[i]===b[i])throw Error('Missing movement '+i);
  await page.locator('#motion').click();
  await page.waitForTimeout(90);
  const paused=await read();
  await page.waitForTimeout(300);
  if(JSON.stringify(paused)!==JSON.stringify(await read()))throw Error('Pause failed');
  await page.reload();
  await page.getByRole('button',{name:'播放风景动画'}).click();
  await page.setViewportSize({width:390,height:620});
  await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
  await page.locator('.cover.away').waitFor({state:'attached'});
  await page.emulateMedia({reducedMotion:'reduce'});
  if(await page.locator('#motion').isVisible() || await page.locator('.lake').evaluate(el=>el.getAnimations({subtree:true}).length)) throw Error('Reduced motion failed');
}
