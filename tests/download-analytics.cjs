const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const expected=[
 'Blue-Wave-4.1-Windows.zip',
 'Blue-Wave-V4.zip',
 'HBOMB-Media-Player-1.6.4-Fullscreen-Test.zip',
 'HBOMB-Media-Player-1.7-Chrome-Edition-Windows.zip',
 'HBOMB-Weather-1.1.6-Portable.zip',
 'HBOMB.Notepad.Setup.1.3.0.exe',
 'HBOMB.Time.Core.Setup.2.3.0.exe'
].sort();
const base='https://github.com/Hbomb330/hbombrg-com/releases/download/';
const script=read('download-analytics.js');
const ctx={window:{}};
vm.runInNewContext(read('data.js'),ctx);
const urls=Array.from(ctx.window.HBOMB_DATA.apps).flatMap(a=>[a.download,...a.links.map(l=>l.href)])
 .filter(s=>s.startsWith(base)&&/\.(zip|exe|msi)$/i.test(s));
const names=links=>[...new Set(links.map(s=>new URL(s).pathname.split('/').pop()))].sort();
function setup(navigator={},mode='ok'){
 const handlers={},calls=[];
 vm.runInNewContext(script,{URL,navigator,document:{addEventListener:(n,f)=>{assert(!handlers[n]);handlers[n]=f;}},
  fetch:(url,opts)=>{calls.push({url,opts});if(mode==='throw')throw Error('blocked');return mode==='reject'?Promise.reject(Error('offline')):Promise.resolve();}});
 return {calls,fire:(href,extra={})=>{
  const event={type:'click',button:0,isTrusted:true,target:{closest:()=>({href})},
   preventDefault(){assert.fail('Analytics prevented navigation');},stopPropagation(){assert.fail('Analytics stopped propagation');},...extra};
  handlers[event.type](event);
 }};
}
test('all seven PR #36 markers are exact and public',()=>{
 assert.deepEqual(fs.readdirSync(path.join(root,'analytics/download-click')).sort(),expected.map(f=>f+'.txt'));
 for(const f of expected)assert.equal(read('analytics/download-click/'+f+'.txt').trim(),'ok');
 assert.match(read('_headers'),/\/analytics\/download-click\/\*\r?\n  Cache-Control: no-store/);
 assert.match(read('scripts/build-workers-assets.py'),/"analytics\/download-click"/);
 assert.match(read('scripts/build-workers-assets.py'),/"download-analytics.js"/);
});
test('V4 data and classic download anchors cover exactly the original seven',()=>{
 assert.deepEqual(names(urls),expected);
 const classic=[...read('classic.html').matchAll(/href="(https:\/\/github\.com\/Hbomb330\/hbombrg-com\/releases\/download\/[^"]+\.(?:zip|exe|msi))"/gi)].map(m=>m[1]);
 assert.deepEqual(names(classic),expected);
 for(const page of ['index.html','classic.html']){
  assert.equal([...read(page).matchAll(/<script[^>]*src="download-analytics\.js"[^>]*>/g)].length,1);
 }
});
test('every asset produces exactly one no-store marker request from delegated clicks',()=>{
 for(const href of urls){
  const x=setup();x.fire(href);assert.equal(x.calls.length,1);
  assert.equal(x.calls[0].url,'/analytics/download-click/'+href.split('/').pop()+'.txt');
  assert.deepEqual({...x.calls[0].opts},{method:'GET',keepalive:true,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 }
});
test('middle click, keyboard activation and modifier click use identical marker',()=>{
 const x=setup();const href=urls[0];
 x.fire(href,{type:'auxclick',button:1});x.fire(href,{detail:0});x.fire(href,{ctrlKey:true});
 assert.equal(x.calls.length,3);assert.equal(new Set(x.calls.map(c=>c.url)).size,1);
});
test('privacy settings and untrusted clicks are ignored',()=>{
 for(const n of [{globalPrivacyControl:true},{doNotTrack:'1'}]){
  const x=setup(n);x.fire(urls[0]);assert.equal(x.calls.length,0);
 }
 const x=setup();x.fire(urls[0],{isTrusted:false});assert.equal(x.calls.length,0);
});
test('unrelated links, checksums, unknown binaries and right click do not record',()=>{
 const x=setup(), href=urls[0];
 for(const link of ['https://payhip.com/HbombRG','https://music.hbombtech.com/?track=sleep-walker',
 'https://hbombrg2.com/time-core','https://github.com/Other/repo/releases/download/x/'+expected[0],
 base+'tag/SHA256.txt',base+'tag/not-listed.zip','https://github.com.evil.example/'+expected[0],'bad url'])x.fire(link);
 x.fire(href,{type:'auxclick',button:2});x.fire(href,{target:{closest:()=>null}});x.fire(href,{target:null});
 assert.equal(x.calls.length,0);
});
test('blocked or failed requests never interrupt navigation',async()=>{
 for(const mode of ['throw','reject']){
  const x=setup({},mode);assert.doesNotThrow(()=>x.fire(urls[0]));assert.equal(x.calls.length,1);
 }
 await new Promise(resolve=>setImmediate(resolve));
});
