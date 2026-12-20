(function(){
'use strict';
var data=window.HBOMB_DATA, apps=data.apps, tracks=data.tracks;
var $=function(id){return document.getElementById(id)};
var esc=function(v){return String(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
if(['#labs','#test-downloads','#bug-report-note'].includes(location.hash)){
 location.replace('classic.html'+location.hash);
 return;
}
var shortName=function(a){return a.id==='media-player'?'Media Player':a.name.replace(/^HBOMB /,'')};
var artwork=function(t){return t.localArtwork||t.artURL};
var byId=function(id){return tracks.find(function(t){return t.id===id})};
var order=['sleep-walker','beautiful-chaos','cold-city','the-re-up'].map(byId).concat(tracks.filter(function(t){return ['sleep-walker','beautiful-chaos','cold-city','the-re-up'].indexOf(t.id)===-1}));
$('featured-apps').innerHTML=apps.map(function(a){return '<a class="mini-app" href="#'+a.id+'"><img src="'+esc(a.icon)+'" alt=""><strong>'+esc(shortName(a))+'</strong><small>'+esc(a.version)+'</small></a>'}).join('');
$('featured-music').innerHTML=order.slice(0,3).map(function(t){return '<a class="mini-track" href="#track-'+t.id+'"><img src="'+esc(artwork(t))+'" alt=""><strong>'+esc(t.title)+'</strong><small>'+t.price+'</small></a>'}).join('');
$('app-grid').innerHTML=apps.map(function(a){
 return '<article class="app-card" id="'+a.id+'"><div class="app-top"><img src="'+esc(a.icon)+'" alt=""><div><h3>'+esc(a.name)+'</h3><span class="version">'+esc(a.version)+' · '+(a.id==='media-player'?'Owner-tested Windows prerelease':'Free Download')+'</span></div></div><p>'+esc(a.description)+'</p>'+(a.note?'<p>'+esc(a.note)+'</p>':'')+(a.warning?'<p class="warning">'+esc(a.warning)+'</p>':'')+'<div class="actions"><a data-app-download="'+a.id+'" class="button primary" aria-label="Download '+esc(a.name)+'" href="'+esc(window.HBOMB_APP_CONFIG[a.id]?.downloadUrl || a.download)+'">↓ Download</a>'+(a.preview?'<button class="button subtle" aria-haspopup="dialog" aria-label="Open Preview for '+esc(a.name)+'" data-app-preview="'+a.id+'">Open Preview</button>':'')+(a.web?'<a class="button cyan" href="'+esc(a.web)+'">Launch Web App ↗</a>':'')+'</div><div class="app-links">'+a.links.map(function(l){return '<a href="'+esc(l.href)+'">'+esc(l.label)+' ↗</a>'}).join('')+'</div></article>'
}).join('');
$('track-grid').innerHTML=order.map(function(t){
 return '<article class="track-card" id="track-'+t.id+'"><img loading="lazy" src="'+esc(artwork(t))+'" alt="'+esc(t.title)+' cover artwork"><h3>'+esc(t.title)+'</h3><span class="price">'+esc(t.price)+'</span><div class="actions"><button class="button subtle" aria-label="Preview '+esc(t.title)+'" data-track="'+t.id+'">▷ Preview</button><a class="button primary" aria-label="Buy MP3 — '+esc(t.title)+'" href="'+esc(t.listen)+'">Buy MP3 ↗</a></div></article>'
}).join('');
$('install-help').innerHTML=data.installHelp;
var audio=$('audio'),current=order[0],player=$('player');
function setTrack(t,play){
 current=t;
 $('track-position').textContent=(order.indexOf(t)+1)+' / '+order.length;
 $('player-art').src=artwork(t);
 $('player-title').textContent=t.title;
 $('player-store').href=t.listen;
 audio.src=t.localPreview||t.preview;
 $('player-status').textContent=play?'Loading preview…':'Ready to preview';
 if(play){var promise=audio.play();if(promise&&promise.catch)promise.catch(function(){if(current===t&&!audio.error)$('player-status').textContent='Press Play to start the preview.'})}
}
setTrack(current,false);
function stepTrack(delta){
 setTrack(order[(order.indexOf(current)+delta+order.length)%order.length],true);
}
$('track-back').addEventListener('click',function(){stepTrack(-1)});
$('track-forward').addEventListener('click',function(){stepTrack(1)});
audio.addEventListener('playing',function(){$('player-status').textContent='Playing 30-second preview'});
audio.addEventListener('pause',function(){if(audio.paused&&!audio.ended&&!audio.error)$('player-status').textContent='Paused'});
audio.addEventListener('ended',function(){$('player-status').textContent='Preview finished'});
audio.addEventListener('error',function(){$('player-status').textContent='Preview unavailable. Listen on HBOMB Music.'});
document.querySelectorAll('[data-track]').forEach(function(b){b.addEventListener('click',function(){setTrack(byId(b.dataset.track),true);player.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})})});
var overlay=$('preview-overlay'),opener=null;
function closePreview(){overlay.hidden=true;document.body.style.overflow='';if(opener)opener.focus()}
var concepts=apps.filter(function(a){return a.preview}),position=0;
function showApp(index){
 position=(index+concepts.length)%concepts.length;
 var a=concepts[position];
 $('preview-title').textContent=a.name+' — Interface simulation';
 $('preview-image').src=a.preview;
 $('preview-image').alt=a.name+' interface concept preview';
 $('app-position').textContent=(position+1)+' / '+concepts.length;
}
document.querySelectorAll('[data-app-preview]').forEach(function(b){
 b.addEventListener('click',function(){
  opener=b;
  showApp(concepts.findIndex(function(a){return a.id===b.dataset.appPreview}));
  overlay.hidden=false;
  document.body.style.overflow='hidden';
  $('close-preview').focus();
 })
});
$('app-back').addEventListener('click',function(){showApp(position-1)});
$('app-forward').addEventListener('click',function(){showApp(position+1)});
document.addEventListener('click',function(e){
 if(!e.target.closest('#site-nav,#nav-toggle,#search-panel,#search-toggle')){
  menu(false);search(false);
 }
});
$('close-preview').addEventListener('click',closePreview);
overlay.addEventListener('click',function(e){if(e.target===overlay)closePreview()});
var nav=$('site-nav'),navButton=$('nav-toggle'),searchButton=$('search-toggle'),searchPanel=$('search-panel'),input=$('search-field');
function menu(open){nav.classList.toggle('open',open);navButton.setAttribute('aria-expanded',String(open));navButton.setAttribute('aria-label',open?'Close navigation':'Open navigation')}
function search(open){searchPanel.hidden=!open;searchButton.setAttribute('aria-expanded',String(open));if(open){menu(false);input.focus()}}
navButton.addEventListener('click',function(){var open=!nav.classList.contains('open');search(false);menu(open)});
searchButton.addEventListener('click',function(){search(searchPanel.hidden)});
nav.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){nav.querySelectorAll('a').forEach(function(l){l.classList.toggle('active',a===l)});menu(false)})});
function renderSearch(){var q=input.value.trim().toLowerCase();
 if(!q){$('search-results').textContent='';return}
 var items=apps.map(function(a){return {name:a.name+' '+a.version,href:'#'+a.id}}).concat(tracks.map(function(t){return {name:t.title,href:'#track-'+t.id}})).filter(function(a){return a.name.toLowerCase().indexOf(q)!==-1});
 $('search-results').innerHTML=items.length?items.map(function(a){return '<a href="'+a.href+'">'+esc(a.name)+' ›</a>'}).join(''):'<p>No matching apps or tracks.</p>';
}
input.addEventListener('input',renderSearch);
$('search-results').addEventListener('click',function(e){if(e.target.closest('a'))search(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(!overlay.hidden)closePreview();else if(!searchPanel.hidden){search(false);searchButton.focus()}else if(nav.classList.contains('open')){menu(false);navButton.focus()}}if(overlay.hidden)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();showApp(position+(e.key==='ArrowLeft'?-1:1));
 }
 if(e.key==='Tab'){
  var controls=[$('close-preview'),$('app-back'),$('app-forward')];
  e.preventDefault();
  controls[(controls.indexOf(document.activeElement)+(e.shiftKey?2:1))%3].focus();
 }
});
})();
