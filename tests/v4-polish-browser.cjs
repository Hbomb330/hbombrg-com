// Optional real-browser smoke test. Start the local HTTP preview before running.
// npm install --no-save --package-lock=false playwright@1.56.1
// npx playwright install chrome
// node tests/v4-polish-browser.cjs
// V4_BROWSER_PATH can select another compatible Chromium executable.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const base = new URL(process.env.V4_BASE_URL || 'http://127.0.0.1:8174');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname),
  'Use only a local preview; this test must not access production.');
const viewports = [[1440,900],[1920,1080],[1024,600],[600,1024],[800,360],[390,844],[360,800]];
const ids = ['gravity-of-ghosts','gravity-of-ghosts-2','glass-static','ghost-on-the-gardiner','last-mile','new-eden','beautiful-chaos','the-re-up','cold-city','sleep-walker'];
const shotDir=process.env.V4_SCREENSHOTS;
async function main() {
 const browser=await chromium.launch(process.env.V4_BROWSER_PATH ?
  {executablePath:process.env.V4_BROWSER_PATH} : {channel:'chrome'});
 const context=await browser.newContext({reducedMotion:'reduce'});
 // Only localhost traffic is permitted. No download or external checkout is clicked.
 await context.route('**/*', route=>new URL(route.request().url()).origin===base.origin ?
   route.continue() : route.abort());
 const page=await context.newPage();
 page.setDefaultTimeout(12000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  for(const [width,height] of viewports) {
   await page.setViewportSize({width,height});
   await page.goto(new URL('/',base).href);
   await page.locator('.app-card').first().waitFor();
   assert.equal(await page.locator('.app-card').count(),5);
   assert.equal(await page.locator('.track-card').count(),10);
   assert(!/local prototype|current website/i.test(await page.locator('body').innerText()));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflow at '+width);
   for(const id of ids) {
    const card=page.locator('#track-'+id);
    assert.equal(await card.locator('.price').innerText(),'$2.99 CAD');
    assert.equal(await card.locator('a[aria-label^="Buy MP3"]').getAttribute('href'),'https://music.hbombtech.com/?track='+id);
   }
   assert.equal(await page.locator('a[href="classic.html"]').count(),1);
   assert.equal(await page.locator('a[href="https://payhip.com/HbombRG"]').count(),2);
   await page.locator('#about').scrollIntoViewIfNeeded();
   const portrait=page.locator('#about-portrait');
   await portrait.evaluate(img=>img.decode());
   assert(await portrait.isVisible());
   assert.deepEqual(await portrait.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[640,585]);
   const img=await portrait.boundingBox(), text=await page.locator('#about-heading').boundingBox();
   assert(img.width>0 && img.height>0);
   assert(img.x>=0 && img.x+img.width<=width+1);
   assert(img.x+img.width<=text.x+1 || img.y+img.height<=text.y+1,'About portrait overlaps copy');
   assert.equal(await page.locator('#about a').getAttribute('href'),'https://github.com/Hbomb330/hbombrg-com');
   assert(await page.locator('#about a').isVisible());
   if(shotDir) {
    fs.mkdirSync(shotDir,{recursive:true});
    await page.locator('#about').screenshot({path:path.join(shotDir,'about-'+width+'x'+height+'.png')});
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:path.join(shotDir,'home-'+width+'x'+height+'.png')});
   }
   console.log('PASS viewport '+width+'x'+height+': portrait decoded, nonoverlapping, all cards, prices, destinations, no horizontal overflow');
  }
  await page.setViewportSize({width:1440,height:900});
  await page.goto(new URL('/',base).href);
  await page.locator('[data-app-preview="blue-wave"]').click();
  assert(await page.locator('#preview-overlay').isVisible());
  await page.locator('#app-forward').click();
  assert.equal(await page.locator('#preview-image').getAttribute('src'),'previews/time-core.svg');
  await page.keyboard.press('Escape');
  assert(await page.locator('#preview-overlay').isHidden());
  await page.locator('#search-toggle').click();
  await page.locator('#search-field').fill('sleep');
  assert.equal(await page.locator('#search-results a').getAttribute('href'),'#track-sleep-walker');
  await page.keyboard.press('Escape');
  const audio=page.locator('#audio');
  for(const id of ids) {
   await page.locator('[data-track="'+id+'"]').click();
   await page.waitForFunction(id=>{
    const a=document.getElementById('audio');
    return a.currentSrc.endsWith('/assets/previews/'+id+'.mp3') && a.currentTime>0.05 && !a.error;
   },id);
   assert.equal(await page.locator('#player-store').getAttribute('href'),'https://music.hbombtech.com/?track='+id);
   const duration=await audio.evaluate(a=>{a.pause();return a.duration});
   assert(duration>=29 && duration<=31,'Unexpected preview length '+id+': '+duration);
   console.log('PASS decoded audio '+id+': '+duration.toFixed(2)+' seconds');
  }
  await page.locator('#blue-wave a[href="holiday-gallery.html"]').click();
  await page.waitForURL('**/holiday-gallery.html');
  assert.equal(await page.locator('.theme-panel:visible').getAttribute('id'),'christmas');
  for(const id of ['halloween','new-year','christmas']) {
   await page.locator('[data-theme="'+id+'"]').click();
   assert.equal(await page.locator('.theme-panel:visible').getAttribute('id'),id);
  }
  await page.goto(new URL('/',base).href);
  await page.getByRole('link',{name:'Classic desktop'}).click();
  await page.waitForURL('**/classic.html');
  await page.locator('.about-portrait').evaluate(img=>img.decode());
  assert.deepEqual(await page.locator('.about-portrait').evaluate(img=>[img.naturalWidth,img.naturalHeight]),[640,585]);
  await page.locator('#blue-wave .window-open-btn').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('open'));
  await page.locator('#windowMin').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('minimized'));
  await page.locator('.dockbtn[data-target="blue-wave"]').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('open'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.getElementById('appWindow').getAttribute('aria-hidden')==='true');
  assert.deepEqual(errors,[]);
  console.log('PASS search, app modal, gallery themes, classic desktop portrait and simulator controls; no page errors.');
 } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
