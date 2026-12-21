const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
const fs=require('node:fs');
const base=process.env.HOLIDAY_BASE_URL || 'http://127.0.0.1:8765';
const shot=name=>path.join(os.tmpdir(),name);
const markup=fs.readFileSync(path.join(__dirname,'../holiday-gallery.html'),'utf8');
const feature=markup.match(/id="gallery" data-default-theme="([^"]+)"/)?.[1];
assert.ok(['christmas','new-year'].includes(feature));
if(process.env.HOLIDAY_EXPECTED_DEFAULT) assert.equal(feature,process.env.HOLIDAY_EXPECTED_DEFAULT);
(async()=>{
 // The original H.264 previews need the codecs bundled with branded Chrome.
 // Playwright's Chromium headless shell does not include those codecs.
 const browser=await chromium.launch({channel:process.env.HOLIDAY_BROWSER_CHANNEL || 'chrome'});
 console.log('Chrome launched',browser.version());
 try {
  const page=await browser.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(20000);const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().endsWith('.mp4'))console.log('Media response',r.status(),r.url(),JSON.stringify(r.headers()))});
  page.on('requestfailed',r=>console.error('Request failed',r.url(),r.failure()));
  assert(await page.evaluate(()=>document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001f"')),'Test browser must support the original H.264 previews');
  for(const width of [1440,768,390]) {
   console.log(`Testing viewport ${width}`);
   await page.setViewportSize({width,height:900});
   await page.goto(base+'/holiday-gallery.html');
   assert.equal(await page.locator('.theme-panel:visible').getAttribute('id'),feature);
   assert.equal(await page.locator('[data-theme][aria-current="true"]').getAttribute('data-theme'),feature);
   assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'),'https://hbombrg.com/previews/holidays/'+feature+'.jpg');
   assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'),'https://hbombrg.com/previews/holidays/'+feature+'.jpg');
   assert.equal(await page.locator('#'+feature+' video').getAttribute('poster'),'previews/holidays/'+feature+'.jpg');
   assert(await page.locator('video').evaluateAll(v=>v.every(x=>x.paused&&!x.autoplay&&x.preload==='none')));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:shot(`holiday-${width}.png`),fullPage:true});
   for(const key of ['halloween','christmas','new-year']) {
    await page.locator(`[data-theme="${key}"]`).focus();await page.keyboard.press('Enter');
    await page.waitForFunction(k=>!document.getElementById(k).hidden,key);
    assert.equal(await page.locator('.theme-panel:visible').getAttribute('id'),key);
    assert.equal(await page.locator('[data-theme][aria-current="true"]').getAttribute('data-theme'),key);
    assert.ok(await page.locator('.theme-panel[hidden] video').evaluateAll(v=>v.every(x=>x.paused)));
    console.log(`Testing playback ${width}: ${key}`);
    await page.locator(`#${key} video`).evaluate(v=>{v.play().catch(e=>{v.dataset.playError=e.message})});
    try {
     await page.waitForFunction(k=>{const v=document.querySelector(`#${k} video`);if(v.dataset.playError)throw Error(v.dataset.playError);return v.currentTime>.1},key,{timeout:20000});
    } catch(error) {
     console.error('Playback diagnostics',JSON.stringify(await page.locator(`#${key} video`).evaluate(v=>({src:v.currentSrc,paused:v.paused,currentTime:v.currentTime,duration:v.duration,readyState:v.readyState,networkState:v.networkState,error:v.error&&{code:v.error.code,message:v.error.message},playError:v.dataset.playError,videoWidth:v.videoWidth,visibility:document.visibilityState,h264:v.canPlayType('video/mp4; codecs="avc1.64001f"'),buffered:Array.from({length:v.buffered.length},(_,i)=>[v.buffered.start(i),v.buffered.end(i)])}))));
     await page.screenshot({path:shot(`holiday-failure-${width}-${key}.png`),fullPage:true});
     throw error;
    }
    assert(await page.locator(`#${key} video`).evaluate(v=>v.videoWidth>0&&!v.error));
    await page.screenshot({path:shot(`holiday-${width}-${key}.png`),fullPage:true});
   }
   assert(await page.locator('#christmas video').evaluate(v=>v.paused));
   await page.goBack();await page.waitForFunction(()=>!document.getElementById('christmas').hidden);
   await page.goForward();await page.waitForFunction(()=>!document.getElementById('new-year').hidden);
   assert.ok(await page.locator('video').evaluateAll(v=>v.every(x=>x.paused)));
  }
  // Direct hashes override the feature; unknown hashes and the bare URL fall back.
  for(const key of ['halloween','christmas','new-year','not-a-theme']){
   await page.goto(base+'/holiday-gallery.html#'+key);
   const selected=key==='not-a-theme'?feature:key;
   await page.waitForFunction(k=>!document.getElementById(k).hidden,selected);
   assert.equal(await page.locator('.theme-panel:visible').getAttribute('id'),selected);
   assert.ok(await page.locator('video').evaluateAll(v=>v.every(x=>x.paused)));
  }
  // Simulate the visibility event; actual tab visibility is OS/browser dependent.
  const active=page.locator('#'+feature+' video');
  await active.evaluate(v=>v.play());
  assert.equal(await active.evaluate(v=>v.paused),false);
  await page.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true});
   try{document.dispatchEvent(new Event('visibilitychange'));}
   finally{delete document.hidden;}
  });
  assert.ok(await page.locator('video').evaluateAll(v=>v.every(x=>x.paused)));
  await page.goto(base+'/');
  await page.locator('#blue-wave a[href="holiday-gallery.html"]').click();await page.waitForURL('**/holiday-gallery.html');
  await page.locator('.back').click();await page.waitForURL('**/index.html#blue-wave');
  assert.equal(await page.locator('[data-app-download="blue-wave"]').getAttribute('href'),'https://github.com/Hbomb330/hbombrg-com/releases/download/blue-wave-v4.1.0/Blue-Wave-4.1-Windows.zip');
  if(await page.locator('#blue-wave [data-app-preview]').count()) {
   await page.locator('#blue-wave [data-app-preview]').click();
   await page.locator('#close-preview').click();
   for(const [width,height] of [[360,800],[800,360],[600,1024],[1024,600],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width);
    assert.equal(await page.locator('.track-card').count(),10);
    await page.screenshot({path:shot('holiday-v4-'+width+'.png')});
   }
   // The original simulator and its dock remain accessible through Classic desktop.
   await page.getByRole('link',{name:'Classic desktop'}).click();
   await page.waitForURL('**/classic.html');
  } else {
   assert.ok(await page.locator('#blue-wave .window-open-btn').count(),'Unknown Blue Wave layout');
  }
  await page.locator('#blue-wave .window-open-btn').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('open'));
  await page.locator('#windowMin').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('minimized'));
  await page.locator('.dockbtn[data-target="blue-wave"]').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').classList.contains('open'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.getElementById('appWindow').getAttribute('aria-hidden')==='true');
  await page.locator('#blue-wave .window-open-btn').click();
  await page.locator('#windowClose').click();
  await page.waitForFunction(()=>document.getElementById('appWindow').getAttribute('aria-hidden')==='true');
  const ctx=await browser.newContext({javaScriptEnabled:false});const nojs=await ctx.newPage();
  await nojs.goto(base+'/holiday-gallery.html');
  assert.equal(await nojs.locator('.theme-panel:visible').count(),3);
  assert.equal(await nojs.locator('.theme-panel').first().getAttribute('id'),feature);
  await nojs.locator('[data-theme="new-year"]').click();
  await nojs.waitForURL('**/holiday-gallery.html#new-year');
  assert.equal(await nojs.locator('.theme-panel:visible').count(),3);
  await ctx.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: seasonal default and metadata, desktop/tablet/mobile, keyboard themes, H.264 playback, pause on switch and visibility, deep links and history, homepage navigation, Blue Wave 4.1 download and no-JS fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
