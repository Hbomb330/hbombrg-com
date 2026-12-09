const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const script=html.match(/<script id="hb-download-analytics">([\s\S]*?)<\/script>/)[1];
function setup(navigator={},fail=false){
 const handlers={},calls=[];
 vm.runInNewContext(script,{URL,navigator,document:{addEventListener:(name,fn)=>handlers[name]=fn},fetch:(url,opts)=>{calls.push({url,opts});return fail?Promise.reject(Error('offline')):Promise.resolve();}});
 return {calls,fire:(href,extra={})=>handlers[extra.type||'click']({type:'click',isTrusted:true,target:{closest:()=>({href})},...extra})};
}
const base='https://github.com/Hbomb330/hbombrg-com/releases/download/';
const href=base+'blue-wave-v4.1.0/Blue-Wave-4.1-Windows.zip';
test('all binary links have static markers',()=>{
 const links=[...html.matchAll(/https:\/\/github\.com\/Hbomb330\/hbombrg-com\/releases\/download\/[^"'<>\s]+\/([a-zA-Z0-9._-]+\.(?:zip|exe|msi))/gi)];
 assert.ok(links.length>=7);
 for(const [,file] of links)assert.ok(fs.existsSync('analytics/download-click/'+file+'.txt'));
});
test('click records only filename and omits credentials',()=>{
 const x=setup();x.fire(href);assert.equal(x.calls.length,1);
 assert.equal(x.calls[0].url,'/analytics/download-click/Blue-Wave-4.1-Windows.zip.txt');
 assert.equal(x.calls[0].opts.credentials,'omit');assert.equal(x.calls[0].opts.keepalive,true);
 assert.equal(x.calls[0].opts.referrerPolicy,'no-referrer');
});
test('privacy preferences and unrelated links are ignored',()=>{
 for(const nav of [{globalPrivacyControl:true},{doNotTrack:'1'}]){const x=setup(nav);x.fire(href);assert.equal(x.calls.length,0);}
 const x=setup();x.fire(base+'tag/SHA256.txt');x.fire('https://example.com/test.zip');x.fire(href,{isTrusted:false});assert.equal(x.calls.length,0);
});
test('middle click and offline failure do not interrupt navigation',()=>{
 const x=setup({},true);x.fire(href,{type:'auxclick',button:1});x.fire(href,{type:'auxclick',button:2});assert.equal(x.calls.length,1);
});
test('mobile menu and ecosystem links exist',()=>{
 assert.match(html,/<details class="alpha2-menu">/);
 for(const host of ['hbombrg2.com','hbombtech.com'])assert.ok(html.includes('href="https://'+host+'/"'));
});
