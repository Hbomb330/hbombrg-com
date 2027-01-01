'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root,'holiday-gallery.html'),'utf8');
const script = fs.readFileSync(path.join(root,'previews/holidays/gallery.js'),'utf8');
const ids = ['halloween','christmas','new-year'];
const feature = html.match(/id="gallery" data-default-theme="([^"]+)"/)?.[1];
const titles = {christmas:'Frozen Wave','new-year':'Midnight Wave'};
const meta = key => html.match(new RegExp('<meta (?:name|property)="' + key + '" content="([^"]+)"'))?.[1];
const panels = [...html.matchAll(/<section id="([^"]+)" class="theme-panel"[\s\S]*?<\/section>/g)];
const links = [...html.matchAll(/<a href="#([^"]+)" data-theme="([^"]+)">/g)];
const blobHashes = {
 'halloween.jpg':'ecdb3fbdd94aa4b886eae2a424c10931e416dece',
 'halloween.mp4':'06c7bec27f11551a32c015ad4e7e95bc3f98ed95',
 'christmas.jpg':'1dead23c814cc7fc654bbfa40740cab7fb1a6a6a',
 'christmas.mp4':'e2efe436750e5598a067f511d04a52b54421b4ac',
 'new-year.jpg':'0be4a57f41a890a04c785705666e05729c879cf7',
 'new-year.mp4':'7dcf632f0beebc9ed43baf346f6f1359b2753bbc'
};
test('static featured theme, accessible order, crawler metadata and canonical URL match', () => {
 assert.ok(Object.hasOwn(titles,feature),'Expected Christmas or New Year feature');
 if(process.env.HOLIDAY_EXPECTED_DEFAULT) assert.equal(feature,process.env.HOLIDAY_EXPECTED_DEFAULT);
 assert.deepEqual(panels.map(p=>p[1]).sort(),[...ids].sort());
 assert.deepEqual(links.map(l=>l[2]),panels.map(p=>p[1]));
 assert.equal(links[0][2],feature);
 assert.equal(panels[0][1],feature);
 for(const l of links) assert.equal(l[1],l[2]);
 for(const key of ['og:image','twitter:image']) assert.equal(meta(key),'https://hbombrg.com/previews/holidays/'+feature+'.jpg');
 assert.equal(meta('og:image:type'),'image/jpeg');
 assert.equal(meta('twitter:card'),'summary_large_image');
 const alt=panels[0][0].match(/<video[^>]*aria-label="([^"]+)"/)[1];
 for(const key of ['og:image:alt','twitter:image:alt']) assert.equal(meta(key),alt);
 for(const key of ['og:title','twitter:title']) assert.ok(meta(key).includes(titles[feature]));
 assert.ok(html.match(/<title>(.*?)<\/title>/)[1].includes(titles[feature]));
 for(const key of ['description','og:description','twitter:description']) assert.match(meta(key),/Frozen Wave.*Midnight Wave|Midnight Wave.*Frozen Wave/);
 assert.equal(meta('og:url'),'https://hbombrg.com/holiday-gallery.html');
 assert.match(html,/<link rel="canonical" href="https:\/\/hbombrg\.com\/holiday-gallery\.html">/);
});
test('all three panels preserve original posters, video controls, fallback links and website disclaimer', () => {
 for(const [panel,id] of panels) {
  assert.ok(!/<section[^>]*\bhidden\b/.test(panel),'No-JS panels must remain visible');
  const video=panel.match(/<video[^>]*>/)[0];
  assert.match(video,/\bcontrols\b/); assert.match(video,/\bplaysinline\b/);
  assert.match(video,/preload="none"/); assert.doesNotMatch(video,/\b(?:autoplay|loop)\b/);
  assert.ok(video.includes('poster="previews/holidays/'+id+'.jpg"'));
  assert.ok(panel.includes('<source src="previews/holidays/'+id+'.mp4" type="video/mp4">'));
  assert.ok(panel.includes('<a href="previews/holidays/'+id+'.mp4">'));
  assert.ok(video.includes('aria-describedby="'+id+'-description"'));
  assert.ok(panel.includes('id="'+id+'-description"'));
 }
 assert.equal((html.match(/href="index\.html#blue-wave"/g)||[]).length,2);
 assert.match(html,/not confirmed to be bundled/);
 assert.match(html,/countdown is part of the artwork, not a live timer/);
});
test('existing six media files are identical to the December 20 main and Alpha 2 Git blobs', () => {
 for(const [name,expected] of Object.entries(blobHashes)) {
  const file=fs.readFileSync(path.join(root,'previews','holidays',name));
  const actual=crypto.createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex');
  assert.equal(actual,expected,name);
 }
});
function setup(hash='',defaultTheme=feature) {
 const listeners={},location={hash};
 const mockPanels=panels.map(([,id])=>{
  const video={paused:true,pauses:0,play(){this.paused=false;},pause(){this.paused=true;this.pauses++;}};
  return {id,hidden:false,video,querySelector:selector=>{assert.equal(selector,'video');return video;}};
 });
 const mockLinks=links.map(([,href,theme])=>({dataset:{theme},attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}}));
 const doc={hidden:false,querySelectorAll(selector){return selector==='.theme-panel'?mockPanels:mockLinks;},getElementById(id){assert.equal(id,'gallery');return {dataset:{defaultTheme}};},addEventListener(name,fn){listeners[name]=fn;}};
 vm.runInNewContext(script,{document:doc,location,addEventListener:(name,fn)=>listeners[name]=fn});
 return {mockPanels,mockLinks,doc,select(hash){location.hash=hash;listeners.hashchange();},visibility(){listeners.visibilitychange();}};
}
function assertSelected(x,id){
 assert.deepEqual(x.mockPanels.filter(p=>!p.hidden).map(p=>p.id),[id]);
 assert.deepEqual(x.mockLinks.filter(l=>l.attrs['aria-current']==='true').map(l=>l.dataset.theme),[id]);
}
test('empty and unknown hashes select seasonal default; valid deep links override it',()=>{
 for(const hash of ['', '#not-a-theme','#gallery','#']) assertSelected(setup(hash),feature);
 for(const id of ids) assertSelected(setup('#'+id),id);
 assertSelected(setup('', 'missing'),panels[0][1]);
});
test('theme changes and history hash events pause inactive videos without starting any playback',()=>{
 const x=setup();
 assertSelected(x,feature);
 assert.ok(x.mockPanels.every(p=>p.video.paused));
 const active=x.mockPanels.find(p=>p.id===feature).video;
 active.play();
 const next=ids.find(id=>id!==feature);
 x.select('#'+next);
 assertSelected(x,next); assert.ok(active.paused);
 assert.ok(x.mockPanels.every(p=>p.video.paused));
 x.select('#'+feature); assertSelected(x,feature);
 assert.ok(active.paused,'Returning must not autoplay');
 x.select('#'+next); assertSelected(x,next);
});
test('visibilitychange pauses all videos, and returning never autoplays',()=>{
 const x=setup();
 const active=x.mockPanels.find(p=>p.id===feature).video;
 active.play(); x.doc.hidden=true; x.visibility();
 assert.ok(x.mockPanels.every(p=>p.video.paused));
 x.doc.hidden=false; x.visibility(); assert.ok(active.paused);
});

test('crawler metadata is static and matches the selected seasonal feature in every title and description', () => {
 const title=titles[feature]+' | Blue Wave Holiday Previews — HBOMB R.G.';
 assert.equal(html.match(/<title>(.*?)<\/title>/)[1],title);
 for(const key of ['og:title','twitter:title']) assert.equal(meta(key),title);
 for (const key of ['og:description','twitter:description']) assert.equal(meta(key),meta('description'));
 assert.match(meta('description'),/2027/);
 assert.equal((html.match(/<meta property="og:image" /g)||[]).length,1);
 assert.equal((html.match(/<meta name="twitter:image" /g)||[]).length,1);
 if(feature==='new-year'){
  assert.match(meta('description'),/^Ring in 2027 with Midnight Wave/);
  assert.match(html,/<p class="lede">Ring in 2027 with Midnight Wave/);
  assert.deepEqual(panels.map(p=>p[1]),['new-year','christmas','halloween']);
  assert.equal(meta('og:image:alt'),'Gold and blue waves under fireworks with an artistic countdown.');
 }
 assert.doesNotMatch(script,/\b(?:Date|setInterval|setTimeout|fetch)\b/,'Handover must not depend on time or a request');
});
test('first numbered native tab and panel are paired; switching back to an empty hash never autoplays',()=>{
 const x=setup();
 for(let i=0;i<panels.length;i++){
  const [panel,id]=panels[i], n=String(i+1).padStart(2,'0');
  assert.ok(panel.includes(n+' / HOLIDAY STUDY'));
  assert.ok(html.includes('data-theme="'+id+'"><span>'+n+'</span>'));
 }
 const active=x.mockPanels.find(p=>p.id===feature).video;
 active.play(); x.select('#halloween'); assertSelected(x,'halloween'); assert.ok(active.paused);
 x.select(''); assertSelected(x,feature); assert.ok(x.mockPanels.every(p=>p.video.paused));
});
