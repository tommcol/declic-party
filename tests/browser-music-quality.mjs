import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
const html=`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><div id="root"></div><script type="module">
import {openMusicLibrary} from '/music-library.js';
const tracks=[{id:'a',title:'Titre A',artist:'Édith',album:'Album',year:1990,playlists:['mix','pop'],genres:[],origins:[],localFile:true,excerpt:false,records:{audio:{status:'unverified'}}},{id:'b',title:'Titre B',artist:'Artiste B',album:'Album',year:2000,playlists:['mix','pop'],genres:[],origins:[],excerpt:true,artwork:'/cover.jpg',records:{audio:{status:'verified'}}}];
const playlists=[{id:'mix',name:'Toutes',references:2,icon:'♫'},{id:'pop',name:'Pop',references:2,icon:'♫'}];
const summary={categories:[{id:'hits',name:'Musique',playlists}],filterFamilies:{origin:[],period:[],genres:[],artists:[],themes:[]},manualMusicTags:[],localAudio:true,total:2,references:2,import:{version:'test'}};
let job=null;window.calls=[];
const request=async(path,method,body)=>{
 if(path==='/api/library')return summary;
 if(path.startsWith('/api/library/tracks'))return {tracks,total:tracks.length,next:null};
 if(path==='/api/library/quality')return {rows:tracks,playlists,job};
 if(path.startsWith('/api/library/track-card?'))return {track:tracks.find(t=>t.id===new URLSearchParams(path.split('?')[1]).get('id')),history:[],reviews:{},revision:'null',eveningActive:false,savedPlaylists:[]};
 if(path.startsWith('/api/library/verifications?'))return {records:{}};
 if(path==='/api/library/verifications'&&method==='POST'){window.calls.push(body);if(body.action==='start'){job={status:'running',total:1,processed:0,ignored:0,skipped:0,recovered:0,review:0,failed:0};}if(body.action==='step'){tracks[0].excerpt=true;job={...job,status:'done',processed:1,recovered:1};}return {job};}
 return {};
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
openMusicLibrary(document.querySelector('#root'),request,esc,{playlist:'mix',favorites:()=>[],isSelected:()=>false,select:()=>{},favorite:()=>{},invalidate:()=>{}});
</script>`;
const server=createServer(async(req,res)=>{const path=new URL(req.url,'http://localhost').pathname;if(path==='/'){res.setHeader('content-type','text/html');return res.end(html);}try{const file=await readFile(join(process.cwd(),'public',path));res.setHeader('content-type',path.endsWith('.css')?'text/css':'text/javascript');res.end(file);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('[data-library=review]').click();
 await page.locator('[data-library=quality-kind][value=excerpt]').click();
 assert.equal(await page.locator('.quality-table tbody tr').count(),1);
 assert.match(await page.locator('.quality-table tbody').innerText(),/Titre A/);
 await page.locator('[data-quality-filter=artist]').fill('edith');
 await page.locator('[data-library=quality-correct]').click();
 await page.waitForTimeout(300);
 if(!await page.locator('[data-library=music-editor-back]').count())throw Error('Correction : '+await page.locator('[data-library-message]').innerText()+' / '+errors.join('; '));
 await page.locator('[data-library=music-editor-back]').click();
 await page.locator('.quality-table tbody tr').waitFor();
 assert.equal(await page.locator('[data-quality-filter=artist]').inputValue(),'edith');
 await page.locator('[data-library=quality-select-all]').click();
 await page.locator('[data-library=quality-run]').click();
 await page.waitForFunction(()=>document.querySelector('[data-library=quality-kind][value=excerpt] strong')?.textContent==='0');
 assert.equal(await page.locator('.quality-table tbody tr').count(),0);
 assert.deepEqual((await page.evaluate(()=>window.calls))[0],{action:'start',mode:'missing',ids:['a'],fields:['audio']});
 await page.locator('[data-library=quality-playlists]').click();
 await page.locator('[data-quality-list-choice]').selectOption('pop');
 assert.match(await page.locator('[data-quality-list-detail]').innerText(),/2 titres · 2 exploitables/);
 await page.locator('[data-library=quality-playlist-open]').click();
 assert.equal(await page.locator('[data-quality-filter=playlist]').inputValue(),'pop');
 assert.deepEqual(errors,[]);
 console.log('Chromium : compteurs, filtre, fiche, retour, lot ciblé, actualisation, playlist OK.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
