import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const root=process.cwd();
const tracks=[
 {id:'browse-1',title:'A Star Is Born (Shallow)',artist:'Lady Gaga',album:'A Star Is Born',year:2018,genres:['pop'],genreLabels:['Pop'],origins:['intl'],originLabels:['International'],playlists:['mix','pop'],localFile:'/music/shallow.mp3',preview:{preview:'/preview/shallow.mp3'},artwork:'/artwork/shallow.jpg',audioReviewed:true,popularity:90,difficulty:2,addedAt:'2026-01-03'},
 {id:'browse-2',title:'123 — Démo',artist:'Björk',album:'Debut',year:1993,genres:['jazz'],genreLabels:['Jazz'],origins:['intl'],originLabels:['International'],playlists:['mix','custom'],popularity:40,difficulty:4,addedAt:'2025-01-03'}
];
const summary={
 categories:[{id:'main',name:'Bibliothèque',icon:'♫',playlists:[{id:'mix',name:'Toutes les chansons',references:2,icon:'♫'},{id:'fr',name:'Français',references:1,icon:'🇫🇷'},{id:'pop',name:'Pop',references:1,icon:'🎸'}]}],
 filterFamilies:{origin:[],period:[],genres:[],artists:[],themes:[]},
 manualMusicTags:['fr','pop'],playlists:[{id:'custom',name:'Mes classiques',references:1,imported:true,source:'Deezer'}],total:2,references:2,import:{version:'test'},localAudio:false
};
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const page=`<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module">
import {openMusicLibrary} from '/music-library.js';
const summary=${JSON.stringify(summary)}, tracks=${JSON.stringify(tracks)};
window.bulkUpdates=[];
const request=async(path,method,body)=>{if(path==='/api/library/correction'){window.bulkUpdates.push(body);const track=tracks.find(item=>item.id===body.id);if(track)track.playlists=[...track.playlists.filter(id=>!summary.manualMusicTags.includes(id)),...body.changes.tags];return {};}return path==='/api/library'?summary:path.startsWith('/api/library/tracks')?{tracks,total:tracks.length,next:null}:{};};
openMusicLibrary(document.querySelector('#root'),request,value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),{playlist:'mix',favorites:()=>[],isSelected:()=>false,select:()=>{},favorite:()=>{},invalidate:()=>{}});
</script>`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/') {res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(page);return;}
 if(path==='/music-library.js'||path==='/music-library-browser.js'){
  res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end(await readFile(join(root,'public',path.slice(1))));return;
 }
 if(path==='/catalog.js') {res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end('export const knownCoverRelations = new Map();');return;}
 res.writeHead(404);res.end('not found');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({args:['--disable-gpu']});
 const tab=await browser.newPage({viewport:{width:1440,height:900}});
 await tab.goto(`http://127.0.0.1:${server.address().port}/`);
 await tab.locator('[data-library="browse-mode"][value="titles"]').click();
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
 await tab.locator('.music-library-filter-panel').nth(1).locator('summary').click();
 await tab.locator('[data-library="browse-column"][value="genre"]').uncheck();
 assert.equal(await tab.locator('.browse-column-genre').count(),0);
 assert.ok(JSON.parse(await tab.evaluate(()=>localStorage.getItem('declic.musicLibraryColumns'))).includes('artist'));
 await tab.locator('[data-library="browse-filter-clear"]').click();
 await tab.locator('[data-library="browse-select"][value="browse-1"]').check();
 await tab.locator('[data-library="browse-select"][value="browse-2"]').check();
 await tab.locator('[data-library="browse-compare"]').click();
 assert.equal(await tab.locator('[aria-label="Comparaison des références"] tbody tr').count(),10);
 await tab.locator('[data-library="browse-compare-close"]').click();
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
 await tab.locator('[data-library="browse-bulk-playlist"]').selectOption('fr');
 tab.once('dialog',dialog=>dialog.accept());
 await tab.locator('[data-library="browse-bulk-remove"]').click();
 await tab.waitForFunction(()=>window.bulkUpdates.length===2);
 assert.deepEqual(await tab.evaluate(()=>window.bulkUpdates),[
  {id:'browse-1',action:'save',changes:{tags:['pop']}},
  {id:'browse-2',action:'save',changes:{tags:[]}}
 ]);
 assert.equal(await tab.locator('.music-library-tracks li').count(),2);
 await tab.locator('[data-library="browse-mode"][value="playlists"]').click();
 const custom=tab.locator('.library-card').filter({hasText:'Mes classiques'});
 const playlistText=await custom.textContent();
 assert.match(playlistText,/1 chanson/);assert.match(playlistText,/0 exploitables/);assert.match(playlistText,/0 extraits/);assert.match(playlistText,/0 MP3/);assert.match(playlistText,/1 ressources audio manquantes/);assert.match(playlistText,/Deezer/);
 console.log('Music Studio : filtres, tris, colonnes, comparaison, actions groupées et compteurs de playlist vérifiés dans Chromium.');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
