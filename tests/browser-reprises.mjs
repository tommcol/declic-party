import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-duos-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1280,height:720}});
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 for(const page of [host,tv]){page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));}
 // No real provider audio is needed. The duo fixtures contain a test tone.
 const rate=16000,sound=Buffer.alloc(44+rate*2);
 sound.write('RIFF',0);sound.writeUInt32LE(sound.length-8,4);sound.write('WAVEfmt ',8);
 sound.writeUInt32LE(16,16);sound.writeUInt16LE(1,20);sound.writeUInt16LE(1,22);
 sound.writeUInt32LE(rate,24);sound.writeUInt32LE(rate*2,28);sound.writeUInt16LE(2,32);
 sound.writeUInt16LE(16,34);sound.write('data',36);sound.writeUInt32LE(rate*2,40);
 for(let i=0;i<rate;i++)sound.writeInt16LE(Math.round(6000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
 const probes=[];
 await host.route('**/api/music/preview/*',route=>{probes.push(route.request().url().split('/').at(-1));return route.fulfill({contentType:'audio/wav',body:sound});});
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
 const {active:{code,token}}=await request('/api/evening');
 await request('/api/rehearsal/players',{type:'start',count:2});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 const states=[];
 control.on('message',raw=>{const message=JSON.parse(raw.toString());if(message.state)states.push(message.state);});
 await once(control,'open');
 const send=(type,details={})=>control.send(JSON.stringify({type,...details}));
 const state=async(predicate,label)=>{
  const end=Date.now()+15000;
  while(Date.now()<end){const i=states.findIndex(predicate);if(i!==-1)return states.splice(i,1)[0];await sleep(20);}
  assert.fail('État absent : '+label);
 };
 send('host',{token});
 await state(s=>s.teams.length===2,'participants');
 const rows=Array.from({length:20},(_,i)=>{
 const id=String(i+1),title='Essai '+id,artist='Artiste '+id;
 return {id,title,artist,year:1980+i,preview:{id,title,artist,provider:'Deezer',link:'https://www.deezer.com/track/'+id,preview:'/api/music/preview/'+id},confirmedCover:i%2?{originalId:String(i),title:'Essai '+i,artist:'Artiste '+i}:null};
 });
 await host.route('**/api/library/candidates?*',r=>r.fulfill({json:{tracks:rows}}));
 await host.locator('[data-action="music-game"][data-value="coversQuiz"]').click();
 assert.equal(await host.locator('[data-action="setup-step"][data-value="music"]').count(),0);
 await host.locator('.auto-choice summary').click();
 await host.locator('[data-setting="autoHost"]').check();
 await host.locator('.gs-continue').click();
 await host.locator('[data-action="launch"]').click();
 await host.locator('.desk-command-rail [data-action="play"]:enabled').click();
 const first=await state(s=>s.phase==='playing','lecture');
 await sleep(Math.max(0,first.startAt-Date.now())+150);
 await request('/api/rehearsal/players',{type:'answer',questionId:first.questions[0].id,scenario:'tie'});
 await host.getByRole('button',{name:'Révéler la réponse',exact:true}).click();
 const verdict=await state(s=>s.phase==='reveal','verdict');assert.ok(verdict.nextAt);
 for(const v of ['original','cover','stop']){
 const b=host.locator('[data-action="battle-listen"][data-value="'+v+'"]');
 const before=probes.length;await b.click();
 const until=Date.now()+3000;
 while(v!=='stop'&&probes.length===before&&Date.now()<until)await sleep(30);
 if(v!=='stop'){
   assert.ok(probes.length>before);
   const id=Number(first.questions[0].trackId);
   assert.equal(Number(probes.at(-1)),v==='cover'?id:id-1);
  }
 }
 await state(s=>s.phase==='reveal'&&!s.nextAt,'comparaison manuelle');
 assert.deepEqual(errors,[]);console.log('Duos OK');
}finally{control?.close();await browser?.close();await app.close();await rm(directory,{force:true,recursive:true});}
