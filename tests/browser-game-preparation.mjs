import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const games=process.argv.slice(2);
for(const musicGame of games.length?games:['covers','blind','coversQuiz','timeline','bingo','chain','survival','tyrolien']){
const directory=await mkdtemp(join(tmpdir(),'declic-host-preparation-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser;
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 host.setDefaultTimeout(20000);host.on('pageerror',error=>errors.push(error.message));
 // No real provider audio is needed. The blind-test fixtures contain a test tone.
 const rate=16000,sound=Buffer.alloc(44+rate*2);
 sound.write('RIFF',0);sound.writeUInt32LE(sound.length-8,4);sound.write('WAVEfmt ',8);
 sound.writeUInt32LE(16,16);sound.writeUInt16LE(1,20);sound.writeUInt16LE(1,22);
 sound.writeUInt32LE(rate,24);sound.writeUInt32LE(rate*2,28);sound.writeUInt16LE(2,32);
 sound.writeUInt16LE(16,34);sound.write('data',36);sound.writeUInt32LE(rate*2,40);
 for(let i=0;i<rate;i++)sound.writeInt16LE(Math.round(6000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
 const tracks=Array.from({length:48},(_,i)=>{
  const title='Test '+i,artist='Artiste '+i,id=String(1000+i);
  const artwork='https://cover.dzcdn.net/images/cover/'+id.padStart(32,'0')+'/250x250.jpg';
  return {id,title,artist,artwork,manualArtwork:true,year:1970+i,playlists:['var'],
   preview:{id,title,artist,artwork,preview:'/api/music/preview/'+id,provider:'Deezer',link:'https://www.deezer.com/track/'+id}};
 });
 for(let i=1;i<tracks.length;i+=2){
  const {id:originalId,title,artist}=tracks[i-1];
  tracks[i].confirmedCover={originalId,title,artist};
 }
 let pending=true;
 const calls=[];
 await host.route('**/api/library/candidates?*',route=>route.fulfill({json:{tracks}}));
 await host.route('**/api/music/preview/*',route=>{
  if(pending)return;
  calls.push(route.request().url());
  return route.fulfill({contentType:'audio/wav',body:sound});
 });
 await host.route('https://cover.dzcdn.net/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50" fill="red"/></svg>'}));
 await host.goto(origin);
 await host.locator('[data-action="create-evening"]:enabled').click();
 await host.locator('.evening-salon').waitFor();
 await host.locator('[data-action="salon-choose"]:enabled').click();
 await host.locator('#music-games').waitFor();
 const credential=await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.hostKey')));
 const headers={origin,authorization:'Bearer '+credential,'content-type':'application/json'};
 const request=async(path,data)=>{
  const response=await fetch(origin+path,data?{method:'POST',headers,body:JSON.stringify(data)}:{headers});
  assert.equal(response.status,200,await response.clone().text());return response.json();
 };
 await request('/api/rehearsal/players',{type:'start',count:3});

 await host.locator('[data-action="music-game"][data-value="'+musicGame+'"]').click();
 if(musicGame!=='coversQuiz'){
  await host.locator('.show-rules [data-action="setup-step"][data-value="music"]').click();
  await host.locator('#setup-playlist-results').waitFor();
 }
 await host.locator('.gs-continue[data-value="cast"],.setup-launch-actions [data-value="cast"]').click();
 const launch=host.locator('.gs-start [data-action="launch"]');
 async function cancel(action){
  const started=host.waitForRequest(r=>r.url().includes('/api/music/preview/'));
  await action.click();
  await started;
  await host.locator('[data-action="cancel-preparation"]').click();
  await host.locator('.setup-launch [role="alert"]').filter({hasText:'annulée'}).waitFor({timeout:3000});
 }
 const verify={blind:'blind-check',covers:'vinyl-check',coversQuiz:'battle-check'}[musicGame];
 if(verify)await cancel(host.locator('[data-action="'+verify+'"]'));
 await cancel(launch);
 pending=false;
 const response=host.waitForResponse(r=>r.url().endsWith('/api/rooms')&&r.request().method()==='POST');
 await launch.click();
 const result=await response;
 assert.equal(result.status(),200);
 assert.equal(calls.length,new Set(calls).size);
 assert.ok(calls.length>0);
 assert.deepEqual(errors,[]);
 console.log(musicGame,'OK',calls.length);
} catch(error){
 if(browser?.contexts()[0]?.pages()[0])console.log(musicGame,(await browser.contexts()[0].pages()[0].locator('.setup-launch [role="alert"]').allTextContents()).join(' '));
 throw error;
}finally{await browser?.close();await app.close();await rm(directory,{force:true,recursive:true});}
}
