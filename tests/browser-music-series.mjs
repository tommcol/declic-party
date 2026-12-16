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
let session=JSON.parse(localStorage.getItem('seriesFixture')||'null');
const storedAlbum=localStorage.getItem('seriesAlbum');if(storedAlbum)tracks[0].album=storedAlbum;tracks[0].year=0;tracks[1].year=0;
const request=async(path,method,body)=>{
 if(path==='/api/library')return summary;
 if(path==='/api/library/series'){
  if(method==='POST'){
   if(body.action==='start')session={id:'s',revision:'r',kind:body.kind,queue:body.queue,index:0,outcomes:{},undoAvailable:false};
   if(body.action==='save'){tracks[0].album=body.changes.album;localStorage.setItem('seriesAlbum',tracks[0].album);session.outcomes.a='corrected';session.index++;session.undoAvailable=true;}
   if(body.action==='move'){if(body.direction==='later')session.outcomes[session.queue[session.index].id]='later';session.index+=body.direction==='prev'?-1:1;}
   localStorage.setItem('seriesFixture',JSON.stringify(session));
  }
  return {session};
 }
 if(path.startsWith('/api/library/tracks'))return {tracks,total:tracks.length,next:null};
 if(path==='/api/library/quality')return {rows:tracks,playlists,job};
 if(path.startsWith('/api/library/track-card?'))return {track:tracks.find(t=>t.id===new URLSearchParams(path.split('?')[1]).get('id')),history:[],reviews:{},revision:'null',eveningActive:false,savedPlaylists:[],versionTracks:[]};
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
 await page.locator('[data-library=quality-kind][value=year]').click();
 await page.locator('[data-library=quality-series]').click();
 await page.locator('[data-series-field=album]').fill('Album corrigé');
 await page.locator('[data-series=save]').click();
 await page.getByRole('heading',{name:'Titre B',exact:true}).waitFor();
 await page.locator('[data-series=exit]').click();
 await page.locator('[data-library=quality-series-resume]').waitFor();
 await page.reload();
 await page.locator('[data-library=review]').click();
 await page.locator('[data-library=quality-series-resume]').click();
 await page.getByRole('heading',{name:'Titre B',exact:true}).waitFor();
 await page.locator('[data-series=move][value=later]').click();
 await page.getByRole('heading',{name:'Bilan de session'}).waitFor();
 assert.match(await page.locator('[data-series-body]').innerText(),/Chansons traitées/);
 await page.locator('[data-series=exit]').first().click();
 await page.locator('[data-library=quality-series-resume]').waitFor();
 assert.deepEqual(errors,[]);
 console.log('Chromium : lancement, correction, reprise après rechargement, mise à revoir, bilan et tableau de bord OK (API simulée).');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
