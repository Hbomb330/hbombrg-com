const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=process.env.V4_ROOT?path.resolve(process.env.V4_ROOT):path.join(__dirname,'..');
const read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'), css=read('styles.css');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(read('data.js'),ctx);
const {apps,tracks}=ctx.window.HBOMB_DATA;
assert.deepEqual(Array.from(apps,a=>a.version),['V4.1','V2.3.0','V1.1.6','V1.3.0','V1.7']);
assert.equal(apps.length,5);assert.equal(tracks.length,10);
assert.equal(new Set(tracks.map(t=>t.id)).size,10);
assert.equal(apps.filter(a=>a.preview).length,4);
for(const a of apps){
 assert(a.download.startsWith('https://github.com/Hbomb330/hbombrg-com/releases/download/'));
 assert(fs.existsSync(path.join(root,a.icon)));
 if(a.preview)assert(fs.existsSync(path.join(root,a.preview)));
}
for(const t of tracks){
 assert.equal(t.price,'$2.99 CAD');
 assert.equal(t.listen,'https://music.hbombtech.com/?track='+t.id);
 assert.equal(t.preview,'https://media.hbombtech.com/previews/'+t.id+'.mp3');
 assert.equal(t.checkout,'https://music.hbombtech.com/buy/'+t.id);
 for(const f of [t.localArtwork,t.localPreview])assert(fs.statSync(path.join(root,f)).size>0);
}
assert(html.includes('https://payhip.com/HbombRG'));
assert(html.includes('name="robots" content="index,follow"'));
assert(css.includes('@media(max-width:790px)')&&css.includes('@media(max-width:480px)'));
const links=Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1]);
for(const l of links){if(!l.startsWith('#')&&!l.startsWith('https:'))assert(fs.existsSync(path.join(root,l)),l);}
assert(!/fetch\(|XMLHttpRequest|checkout\.stripe\.com/i.test(read('app.js')),'Unexpected checkout/network call');
// Minimal DOM test doubles: verify rendering, event wiring, navigation, search, track selection and modal logic.
// This is not a browser rendering or real media-playback test.
function el(){
 const classes=new Set(),handlers={};
 return {innerHTML:'',textContent:'',value:'',hidden:false,style:{},dataset:{},handlers,attrs:{},
  classList:{toggle(n,b){if(b===undefined)b=!classes.has(n);b?classes.add(n):classes.delete(n)},contains(n){return classes.has(n)}},
  addEventListener(n,f){handlers[n]=f},setAttribute(n,v){this.attrs[n]=v},focus(){this.focused=true},scrollIntoView(){this.scrolled=true},
  play(){this.played=true;return Promise.resolve()},querySelectorAll(){return []}};
}
const els=new Map();
for(const m of html.matchAll(/id="([^"]+)"/g))els.set(m[1],el());
els.get('search-panel').hidden=true;els.get('preview-overlay').hidden=true;
const trackButtons=Array.from(tracks,t=>Object.assign(el(),{dataset:{track:t.id}}));
const previewButtons=Array.from(apps.filter(a=>a.preview),a=>Object.assign(el(),{dataset:{appPreview:a.id}}));
const navLinks=['home','apps','music','news','about','contact'].map(()=>el());
els.get('site-nav').querySelectorAll=()=>navLinks;
const doc={body:el(),getElementById:id=>{assert(els.has(id),id);return els.get(id)},querySelectorAll:s=>s==='[data-track]'?trackButtons:previewButtons,addEventListener(n,f){this[n]=f}};
ctx.location={hash:''};
vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
for(const a of apps){
 if(a.preview)assert.equal(ctx.window.HBOMB_APP_CONFIG[a.id].downloadUrl,a.download);
 assert(html.includes('data-app-download="'+a.id+'" href="'+a.download+'"'));
}
ctx.document=doc;ctx.matchMedia=()=>({matches:true});
vm.runInContext(read('app.js'),ctx);
assert.equal((els.get('app-grid').innerHTML.match(/class="app-card"/g)||[]).length,5);
assert.equal((els.get('track-grid').innerHTML.match(/class="track-card"/g)||[]).length,10);
assert.equal(els.get('player-title').textContent,'Sleep Walker');
trackButtons.find(b=>b.dataset.track==='cold-city').handlers.click();
assert.equal(els.get('player-title').textContent,'Cold City');
assert.equal(els.get('audio').src,'assets/previews/cold-city.mp3');
assert(els.get('audio').played);assert.equal(els.get('player-store').href,'https://music.hbombtech.com/?track=cold-city');
previewButtons[0].handlers.click();assert.equal(els.get('preview-overlay').hidden,false);
assert.equal(els.get('preview-image').src,'previews/blue-wave.svg');
els.get('close-preview').handlers.click();assert.equal(els.get('preview-overlay').hidden,true);
els.get('nav-toggle').handlers.click();assert.equal(els.get('nav-toggle').attrs['aria-expanded'],'true');
navLinks[1].handlers.click();assert.equal(els.get('nav-toggle').attrs['aria-expanded'],'false');
els.get('search-toggle').handlers.click();assert.equal(els.get('search-panel').hidden,false);
els.get('search-field').value='sleep';els.get('search-field').handlers.input();assert(els.get('search-results').innerHTML.includes('#track-sleep-walker'));
els.get('search-field').value='no-matching-title';els.get('search-field').handlers.input();assert(els.get('search-results').innerHTML.includes('No matching'));
doc.keydown({key:'Escape'});assert.equal(els.get('search-panel').hidden,true);
console.log('PASS: 5 app releases, 10 tracks, 10 price/link checks, all local assets present, Payhip link, no checkout request, responsive breakpoints, mocked DOM rendering/search/navigation/preview/modal controls.');
const clickId=id=>els.get(id).handlers.click();
const seen=new Set();
for(let i=0;i<10;i++){
 const t=tracks.find(t=>t.title===els.get('player-title').textContent);
 seen.add(t.id);
 assert.equal(els.get('player-store').href,t.listen);
 assert.equal(els.get('audio').src,t.localPreview||t.preview);
 clickId('track-forward');
}
assert.equal(seen.size,10);
assert.equal(els.get('player-title').textContent,'Cold City');
clickId('track-back');
assert.equal(els.get('player-title').textContent,'Beautiful Chaos');
previewButtons[0].handlers.click();
const concepts=apps.filter(a=>a.preview);
for(const a of concepts){
 assert.equal(els.get('preview-image').src,a.preview);
 clickId('app-forward');
}
doc.keydown({key:'ArrowLeft',preventDefault(){}});
assert.equal(els.get('preview-image').src,concepts.at(-1).preview);
doc.keydown({key:'ArrowRight',preventDefault(){}});
assert.equal(els.get('preview-image').src,concepts[0].preview);
doc.keydown({key:'Escape'});
assert(els.get('preview-overlay').hidden);
clickId('nav-toggle');
doc.click({target:{closest:()=>null}});
assert.equal(els.get('nav-toggle').attrs['aria-expanded'],'false');
console.log('PASS: track cycling, purchase destinations, app cycling, arrows, Escape and outside click');
const rendered=html+['featured-apps','featured-music','app-grid','track-grid'].map(id=>els.get(id).innerHTML).join('');
const ids=Array.from(rendered.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
assert.equal(ids.length,new Set(ids).size);
for(const [,anchor] of rendered.matchAll(/href="#([^"]+)"/g))assert(ids.includes(anchor),anchor);
for(const [,src] of rendered.matchAll(/(?:src|href)="((?:assets\/|previews\/|styles\.css|app\.js|data\.js)[^"]*)"/g))assert(fs.statSync(path.join(root,src)).size,src);
for(const key of ['description','og:title','og:description','og:image','twitter:card','twitter:image'])assert(html.includes('"'+key+'" content="'),key);
for(const t of tracks)assert(rendered.includes('aria-label="Preview '+t.title+'"'));
console.log('PASS: unique IDs, internal links, referenced assets, metadata and preview labels');

// V4.0.1 polish: production copy, the exact approved classic portrait, release
// identification and the replacement About CTA. The classic simulator is untouched.
const about=html.match(/<section\b[^>]*\bid="about"[\s\S]*?<\/section>/)?.[0];
assert(about,'Homepage About section missing');
assert(!/\b(?:local prototype|current website|this prototype)\b/i.test(html),'Prototype wording resurfaced');
assert(about.includes('id="about-portrait"'));
assert(about.includes('loading="eager"'));
assert(about.includes('alt="Henry Klassen wearing the HBOMB RG pendant"'));
assert(about.includes('width="640" height="585"'));
const classic=read('classic.html');
const classicPortrait=classic.match(/<img\b[^>]*class="about-portrait"[^>]*src="([^"]+)"/)?.[1];
const homePortrait=about.match(/<img\b[^>]*id="about-portrait"[^>]*src="([^"]+)"/)?.[1];
assert.equal(homePortrait,'assets/henry-klassen.webp');
assert.equal(homePortrait,classicPortrait);
const portrait=fs.readFileSync(path.join(root,homePortrait));
const blobSha=require('node:crypto').createHash('sha1')
 .update(Buffer.from('blob '+portrait.length+'\0')).update(portrait).digest('hex');
assert.equal(blobSha,'9eee361ec8a1b7c238dd6ee3dd3f8bc2b35a590e','Approved portrait bytes differ');
assert(about.includes('href="https://github.com/Hbomb330/hbombrg-com" class="button subtle">Explore HBOMB on GitHub'));
assert(!about.includes('href="https://hbombrg.com/"'),'About CTA points back to itself');
assert(html.includes('V4.0.1 · <a href="classic.html">Classic desktop'));
assert(html.includes('<small>V4.0.1</small>'));
assert.equal(JSON.parse(read('build-info.json')).version,'4.0.1');
assert(html.includes('Purchases are completed on the HBOMB Music storefront.'));
assert(html.includes('No subscription.'));
assert(html.includes('https://music.hbombtech.com/#help'));
console.log('PASS: V4.0.1 release labels, production copy, approved portrait hash/markup, nonredundant About CTA, purchase reassurance and classic desktop link');
