import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const root=process.cwd();
const tracks=[
 {id:'browse-1',title:'A Star Is Born (Shallow)',artist:'Lady Gaga',album:'A Star Is Born',year:2018,genres:['pop'],genreLabels:['Pop'],origins:['intl'],originLabels:['International'],playlists:['mix','pop'],localFile:'/music/shallow.mp3',preview:{preview:'/preview/shallow.mp3'},artwork:'/artwork/shallow.jpg',audioReviewed:true,popularity:90,difficulty:2,addedAt:'2026-01-03'},
 {id:'browse-2',title:'123 — Démo',artist:'Björk',album:'Debut',year:1993,genres:['jazz'],genreLabels:['Jazz'],origins:['intl'],originLabels:['International'],playlists:['mix','custom'],popularity:40,difficulty:4,addedAt:'2025-01-03'},
 {id:'browse-3',title:'Unique Film Song',artist:'Test Artist',album:'Unique',year:2020,genres:['pop'],genreLabels:['Pop'],origins:['intl'],originLabels:['International'],playlists:['mix'],localFile:'/music/unique.mp3'}
];
const summary={
 categories:[{id:'main',name:'Bibliothèque',icon:'♫',playlists:[{id:'mix',name:'Toutes les chansons',references:3,icon:'♫'},{id:'fr',name:'Français',references:1,icon:'🇫🇷'},{id:'pop',name:'Pop',references:1,icon:'🎸'}]}],
 filterFamilies:{origin:[],period:[],genres:[],artists:[],themes:[]},
 manualMusicTags:['fr','pop'],playlists:[{id:'custom',name:'Mes classiques',references:1,imported:true,source:'Deezer'}],total:3,references:3,import:{version:'test'},localAudio:true
};
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const page=`<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module">
import {openMusicLibrary} from '/music-library.js';
const summary=${JSON.stringify(summary)}, tracks=${JSON.stringify(tracks)};
window.bulkUpdates=[];window.fixtureTracks=tracks;window.posterRequests=0;
document.addEventListener('declic-music-preview',event=>{window.lastCardPreview=event.detail;});
const request=async(path,method,body)=>{if(path==='/api/library/correction'){window.bulkUpdates.push(body);const track=tracks.find(item=>item.id===body.id);if(track)track.playlists=[...track.playlists.filter(id=>!summary.manualMusicTags.includes(id)),...body.changes.tags];return {};}if(path.startsWith('/api/library/relations?'))return {result:{versions:[{title:'Version de test',artist:'Autre interprète',kind:'related'}]}};
if(path.startsWith('/api/library/discovery?')){const params=new URLSearchParams(path.split('?')[1]);if(params.get('mode')!=='link')throw Error('Mode lien attendu');return {rows:[{providerId:'123',id:'browse-1',title:tracks[0].title,artist:tracks[0].artist,status:'existing',hasPreview:true}],next:null,total:1};}if(path.startsWith('/api/library/version-previews?')){const params=new URLSearchParams(path.split('?')[1]);if(params.get('title')!=='Version de test'||params.get('artist')!=='Autre interprète')throw Error('Recherche incomplète');return {matches:[{providerId:'321',title:'Version de test',artist:'Autre interprète',album:'Album comparaison',hasPreview:true}]};}if(path.startsWith('/api/library/track-card?')){const id=new URLSearchParams(path.split('?')[1]).get('id');return {track:tracks.find(item=>item.id===id),history:[],reviews:{},revision:'null',eveningActive:false,savedPlaylists:[]};}if(path==='/api/library/work-posters'){window.posterRequests++;return {posters:{auniquefilm:{url:'https://static.tvmaze.com/uploads/images/original_untouched/41/104565.jpg',source:'TVmaze · test',year:2018}}};}return path==='/api/library'?summary:path.startsWith('/api/library/tracks')?{tracks,total:tracks.length,next:null}:{};};
openMusicLibrary(document.querySelector('#root'),request,value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),{playlist:'mix',favorites:()=>[],isSelected:()=>false,select:()=>{},favorite:()=>{},invalidate:()=>{}});
</script>`;
const scaleTracks=Array.from({length:6000},(_,index)=>({id:'scale-'+index,title:`Titre ${index}`,artist:index%2?'Björk':'Édith Piaf',album:`Album ${Math.floor(index/10)}`,year:1960+index%67,genres:['pop'],genreLabels:['Pop'],origins:['intl'],originLabels:['International'],playlists:['mix'],localFile:index%4===0?'/music/'+index+'.mp3':null}));
const scalePage=`<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module">
import {openMusicLibrary} from '/music-library.js';
const summary=${JSON.stringify({...summary,total:6000,references:6000})}, tracks=${JSON.stringify(scaleTracks)};
window.scaleRequests=0;window.scaleStatusRequests=[];
const request=async(path)=>{
 if(path==='/api/library')return summary;
 if(path==='/api/library/automation?compact=1'){window.scaleStatusRequests.push(path);return {tasks:[]};}
 if(path==='/api/library/music-studio?action=library-status'){window.scaleStatusRequests.push(path);return {tracks:[],quality:[],lyrics:[]};}
 if(!path.startsWith('/api/library/tracks?'))throw Error('Requête imprévue : '+path);
 window.scaleRequests++;
 const offset=Number(new URLSearchParams(path.split('?')[1]).get('offset')||0),next=offset+500;
 return {tracks:tracks.slice(offset,next),total:tracks.length,next:next<tracks.length?next:null};
};
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
openMusicLibrary(document.querySelector('#root'),request,escape,{playlist:'mix',favorites:()=>[],isSelected:()=>false,select:()=>{},favorite:()=>{},invalidate:()=>{}});
</script>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/') {res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(page);return;}
 if(path==='/scale') {res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(scalePage);return;}
 if(path==='/music-library.js'||path==='/music-library-browser.js'||path==='/music-card-artwork.js'||path==='/music-resources.js'||path==='/music-quality.js'||path==='/screen-titles.js'||path==='/music-smart.js'||path==='/music-series.js'||path==='/music-automation.js'||path==='/music-analysis-detail.js'||path==='/music-versions.js'||path==='/music-live-curation.js'){
  res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end(await readFile(join(root,'public',path.slice(1))));return;
 }
 if(path==='/catalog.js') {res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end('export function knownCoverRelations(){return [];} export function coverEntry(){return null;} export function isChronologyPlaylist(){return false;} export function isScreenSelection(){return false;} export function timelineEntry(t){return t.year?[t.title,t.artist,t.year]:null;}');return;}
 if(path==='/work-posters.js') {res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end("let posters={}; export function setWorkPosters(rows){posters=rows||{}} export function lookupWorkPoster(work){return posters[String(work).toLowerCase().replace(/[^a-z0-9]/g,'')]||null} export function workReleaseYear(work){return lookupWorkPoster(work)?.year||null}");return;}
 res.writeHead(404);res.end('not found');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({args:['--disable-gpu'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 const tab=await browser.newPage({viewport:{width:1440,height:900}});
 await tab.goto(`http://127.0.0.1:${server.address().port}/`);
 // Music Studio now folds advanced controls. Open them as a user would,
 // preserving the same behavioural assertions rather than forcing hidden inputs.
 const openPanel=async panel=>{
  await panel.waitFor({state:'attached'});
  if(!await panel.evaluate(el=>el.open))await panel.locator(':scope > summary').click();
 };
 const openFilters=()=>openPanel(tab.locator('details.music-library-filter-panel').filter({hasText:'Filtres avancés'}));
 const openActions=()=>openPanel(tab.locator('details.music-compact-advanced-actions'));
 const chooseBrowse=async mode=>{
  const traditional=tab.locator('[data-library="browse-mode"][value="'+mode+'"]');
  if(await traditional.isVisible())await traditional.click();
  else{
   await openPanel(tab.locator('details.music-compact-browse'));
   await tab.locator('details.music-compact-browse [data-library="library-chip"][value="'+(mode==='titles'?'all':mode)+'"]').click();
  }
 };

 await chooseBrowse('titles');
 await openFilters();
 await tab.locator('[data-library="browse-filter"][data-filter="genre"]').waitFor();
 await tab.locator('[data-library="browse-filter"][data-filter="artist"]').selectOption('Lady Gaga');
 await tab.locator('[data-library="browse-filter"][data-filter="album"]').selectOption('A Star Is Born');
 await tab.locator('[data-library="browse-filter"][data-filter="genre"]').selectOption('Pop');
 await tab.locator('[data-library="browse-filter"][data-filter="year"]').selectOption('2018');
 await tab.locator('[data-library="browse-filter"][data-filter="decade"]').selectOption('2010');
 await tab.locator('[data-library="browse-filter"][data-filter="mp3"]').selectOption('available');
 assert.equal(await tab.locator('.music-library-tracks li').count(),1);
 assert.equal(await tab.locator('.music-library-tracks li strong').first().textContent(),'A Star Is Born (Shallow)');
 await tab.locator('[data-library="browse-filter"][data-filter="mp3"]').selectOption('missing');
 assert.equal(await tab.locator('.music-library-tracks li').count(),0);
 await tab.locator('[data-library="browse-filter"][data-filter="mp3"]').selectOption('');
 const sort=tab.locator('[data-library="browse-sort"]');
 assert.equal(await sort.locator('option[value="popularity"]').count(),1);
 await sort.selectOption('difficulty');
 assert.equal(await tab.locator('.music-library-tracks li strong').first().textContent(),'A Star Is Born (Shallow)');
 await openPanel(tab.locator('details.music-library-filter-panel').filter({hasText:'Colonnes visibles'}));
 await tab.locator('[data-library="browse-column"][value="genre"]').check();
 assert.ok(await tab.locator('.browse-column-genre').count()>0);
 await tab.locator('[data-library="browse-column"][value="genre"]').uncheck();
 assert.equal(await tab.locator('.browse-column-genre').count(),0);
 assert.ok(JSON.parse(await tab.evaluate(()=>localStorage.getItem('declic.musicLibraryCompactColumns'))).includes('artist'));
 await openFilters();
 await tab.locator('[data-library="browse-filter-clear"]').click();
 await tab.locator('[data-library="browse-select"][value="browse-1"]').check();
 await tab.locator('[data-library="browse-select"][value="browse-2"]').check();
 await openActions();
 await tab.locator('[data-library="browse-review"]').click();
 assert.equal(await tab.locator('[aria-label="Préparation des vérifications"] [data-review-track]').count(),2);
 assert.match(await tab.locator('[data-review-track="browse-2"]').textContent(),/MP3 local · Extrait · Pochette/);
 assert.match(await tab.locator('[aria-label="Préparation des vérifications"]').textContent(),/ne lance aucune recherche externe/);
 await tab.locator('[data-library="browse-review-close"]').click();
 await tab.locator('[data-library="browse-compare"]').click();
 assert.equal(await tab.locator('[aria-label="Comparaison des références"] tbody tr').count(),10);
 await tab.locator('[data-library="browse-compare-close"]').click();
 await openActions();
 await tab.locator('[data-library="browse-bulk-playlist"]').selectOption('fr');
 tab.once('dialog',dialog=>dialog.accept());
 await tab.locator('[data-library="browse-bulk-add"]').click();
 await tab.waitForFunction(()=>window.bulkUpdates.length===2);
 assert.deepEqual(await tab.evaluate(()=>window.bulkUpdates),[
  {id:'browse-1',action:'save',changes:{tags:['pop','fr']}},
  {id:'browse-2',action:'save',changes:{tags:['fr']}}
 ]);
 assert.match(await tab.locator('[data-library-message]').textContent(),/2 titre\(s\) modifié\(s\)/);
 await tab.evaluate(()=>{window.bulkUpdates=[];});
 await tab.locator('[data-library="browse-select"][value="browse-1"]').check();
 await tab.locator('[data-library="browse-select"][value="browse-2"]').check();
 await openActions();
 await tab.locator('[data-library="browse-bulk-playlist"]').selectOption('fr');
 tab.once('dialog',dialog=>dialog.accept());
 await tab.locator('[data-library="browse-bulk-remove"]').click();
 await tab.waitForFunction(()=>window.bulkUpdates.length===2);
 assert.deepEqual(await tab.evaluate(()=>window.bulkUpdates),[
  {id:'browse-1',action:'save',changes:{tags:['pop']}},
  {id:'browse-2',action:'save',changes:{tags:[]}}
 ]);
 assert.equal(await tab.locator('.music-library-tracks li').count(),3);
 await chooseBrowse('playlists');
 const custom=tab.locator('.library-card').filter({hasText:'Mes classiques'});
 const playlistText=await custom.textContent();
 assert.match(playlistText,/1 chanson/);assert.match(playlistText,/0 exploitables/);assert.match(playlistText,/0 extraits/);assert.match(playlistText,/0 MP3/);assert.match(playlistText,/1 ressources audio manquantes/);assert.match(playlistText,/Deezer/);
 await tab.evaluate(()=>{window.fixtureTracks[0].work='The Test Film';window.fixtureTracks[0].playlists.push('films');window.fixtureTracks[1].work='The Test Film';window.fixtureTracks[1].playlists.push('series');window.fixtureTracks[2].work='A Unique Film';window.fixtureTracks[2].playlists.push('films');});
 await chooseBrowse('works');
 assert.equal(await tab.locator('.library-card button[data-library="browse-open"]').count(),3);
 assert.equal(await tab.locator('.library-card').filter({hasText:'The Test Film'}).count(),2);
 assert.equal(await tab.locator('[data-work-poster]').count(),1);
 assert.match(await tab.locator('.library-card').first().textContent(),/Année 2018/);
 await tab.locator('.library-card button[data-library="browse-open"]').first().click();
 assert.equal(await tab.locator('[data-work-poster]').count(),1);
 assert.match(await tab.locator('[data-browse-content]').textContent(),/Affiche disponible/);
 assert.equal(await tab.evaluate(()=>window.posterRequests),1);
 await tab.locator('[data-library="browse-back"]').click();
 await chooseBrowse('works');
 assert.equal(await tab.evaluate(()=>window.posterRequests),1);
 await chooseBrowse('titles');
 await openFilters();
 const artistFilter=tab.locator('[data-library="browse-filter"][data-filter="artist"]');
 await artistFilter.selectOption('Lady Gaga');
 await tab.locator('[data-library="edit-music"][value="browse-1"]').click();
 await tab.waitForFunction(()=>document.querySelector('[data-card-availability]')?.textContent.includes('Fiche locale'));
 await tab.locator('[data-library="editor-group"][value="visuals"]').click();
 await tab.locator('[data-library="editor-tab"][value="album"]').click();
 assert.equal(await tab.locator('[data-music-edit="album"]').inputValue(),'A Star Is Born');
 await tab.locator('[data-library="editor-group"][value="use"]').click();
 await tab.locator('[data-library="editor-tab"][value="versions"]').click();
 await tab.locator('[data-library="card-version-search"]').click();
 await tab.getByText('Album comparaison',{exact:false}).waitFor();
 await tab.locator('[data-library="card-version-candidate"]').click();
 assert.deepEqual(await tab.evaluate(()=>window.lastCardPreview),{url:'/api/music/preview/321',title:'Version de test',artist:'Autre interprète'});
 await tab.locator('[data-library="editor-group"][value="info"]').click();
 await tab.locator('[data-library="editor-tab"][value="history"]').click();
 await tab.getByText('État des informations et protections',{exact:true}).click();
 assert.ok(await tab.getByText('Renseigner la vérification',{exact:true}).count()>10);
 await tab.locator('[data-library="music-editor-back"]').click();
 assert.equal(await artistFilter.inputValue(),'Lady Gaga');
 assert.equal(await tab.locator('.music-library-tracks li').count(),1);
 await openFilters();
 await tab.locator('[data-library="browse-filter-clear"]').click();
 await tab.locator('[data-library="browse-sort"]').selectOption('title');
 await tab.locator('[data-library="edit-music"][value="browse-1"]').click();
 await tab.locator('[data-library="card-next"]').click();
 assert.notEqual(await tab.locator('.music-editor-header h2').textContent(),tracks[0].title);
 await tab.locator('[data-library="card-prev"]').click();
 assert.equal(await tab.locator('.music-editor-header h2').textContent(),tracks[0].title);
 await tab.locator('[data-library="music-editor-back"]').click();
 await tab.locator('[data-library="library-add"]').click();
 await tab.locator('[data-library-add] [data-library="discover"]').click();
 await tab.locator('[data-discovery-query]').fill('https://www.deezer.com/fr/track/123');
 await tab.locator('[data-library="discover-search"]').click();
 await tab.getByText('Déjà présent',{exact:false}).waitFor();
 await tab.locator('[data-library="discover-card"][value="browse-1"]').click();
 assert.equal(await tab.locator('.music-editor-header h2').textContent(),tracks[0].title);
 assert.equal(await tab.locator('[data-library="editor-group"]').count(),4);
 await tab.locator('[data-library="music-editor-back"]').click();
 assert.equal(await tab.locator('[data-discovery-query]').inputValue(),'https://www.deezer.com/fr/track/123');
 assert.equal(await tab.locator('[data-library="discover-card"][value="browse-1"]').count(),1);
 const scaleTab=await browser.newPage({viewport:{width:1440,height:900}});
 await scaleTab.goto(`http://127.0.0.1:${server.address().port}/scale`);
 const requestsBeforeBrowse=await scaleTab.evaluate(()=>window.scaleRequests);
 const started=Date.now();
 await scaleTab.locator('[data-library="browse-mode"][value="titles"]').click();
 await scaleTab.locator('.music-library-tracks li').first().waitFor();
 const elapsed=Date.now()-started;
 assert.equal(await scaleTab.locator('.music-library-tracks li').count(),40);
 assert.match(await scaleTab.locator('[data-browse-content]').textContent(),/6\s?000 titre\(s\)/);
 assert.equal(await scaleTab.evaluate(()=>window.scaleRequests)-requestsBeforeBrowse,12);
 // Two distinct compact endpoints are no longer mistaken for catalogue pages.
 const statusPaths=await scaleTab.evaluate(()=>window.scaleStatusRequests);
 assert.equal(statusPaths.filter(path=>path==='/api/library/music-studio?action=library-status').length,1);
 assert.ok(statusPaths.includes('/api/library/automation?compact=1'));

 assert.ok(elapsed<8000,`6,000 references should load and render under 8 seconds (took ${elapsed} ms)`);
 await scaleTab.close();
 console.log('Music Studio : filtres, tris, colonnes, comparaison, actions groupées, playlists et affiches d’œuvres vérifiés dans Chromium.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
