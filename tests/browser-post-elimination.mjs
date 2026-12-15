import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-post-elimination-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;
try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const credential='a'.repeat(64);
 async function post(path,data){
  const response=await fetch(origin+path,{method:'POST',
   headers:{origin,authorization:'Bearer '+credential,'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const {active:{code,token}}=await post('/api/evening',{expected:null,id:crypto.randomUUID()});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 let latest;
 control.on('message',raw=>{
  const message=JSON.parse(raw.toString());
  if(message.state)latest=message.state;
 });
 await once(control,'open');
 const send=(type,details={})=>control.send(JSON.stringify({type,...details}));
 send('host',{token});
 async function state(predicate,label,timeout=7000){
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline){
   if(latest&&predicate(latest))return latest;
   await sleep(20);
  }
  assert.fail('État manquant : '+label);
 }
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 mobile.setDefaultTimeout(7500);
 const errors=[];
 mobile.on('pageerror',error=>errors.push(error.message));
 const playerName='Camille mobile';
 await mobile.goto(origin+'/join?code='+code);
 await mobile.locator('#join-name').fill(playerName);
 await mobile.locator('#join-form button[type=submit]').click();
 const joined=await state(s=>s.teams.some(player=>player.name===playerName),'inscription');
 const playerId=joined.teams.find(player=>player.name===playerName).id;
 await post('/api/rehearsal/players',{type:'start',count:3});

 const questions=['one','two'].map(id=>({
  id,kind:'audio',universe:'music',title:id==='one'?'Premier morceau':'Mélodie',artist:'Studio',target:'title',
  answer:id==='one'?'Premier morceau':'Mélodie',prompt:'Quel titre ?',options:[id==='one'?'Premier morceau':'Mélodie','Autre titre'],points:100,duration:20
 }));
 await post('/api/rooms',{room:code,token,musicGame:'survival',questions,settings:{survival:true,survivalLives:1},input:'qcm'});
 send('play',{questionId:'one'});
 await mobile.getByRole('button',{name:'Autre titre',exact:true}).click();
 await mobile.getByRole('status').filter({hasText:'Réponse enregistrée · Autre titre.'}).waitFor();
 await post('/api/rehearsal/players',{type:'answer',questionId:'one',scenario:'tie'});
 await state(s=>s.phase==='playing'&&Object.keys(s.answers).length>=3,'réponses avant élimination');
 send('reveal',{questionId:'one'});
 await state(s=>s.phase==='reveal'&&s.teams.find(p=>p.id===playerId).eliminated,'élimination');
 send('next');
 await state(s=>s.phase==='ready'&&s.index===1,'manche suivante');
 send('play',{questionId:'two'});
 await mobile.getByRole('button',{name:'Mélodie',exact:true}).click();
 await mobile.getByRole('status').filter({hasText:'Réponse enregistrée · Mélodie.'}).waitFor();
 await mobile.reload();
 await mobile.getByRole('status').filter({hasText:'Réponse enregistrée · Mélodie.'}).waitFor();
 send('sync-state');
 const live=await state(s=>s.phase==='playing'&&s.index===1,'réponse hors classement');
 assert.equal(live.answers[playerId],undefined);
 send('reveal',{questionId:'two'});
 await mobile.getByText('Bonne réponse hors classement').waitFor();
 send('stop');
 await mobile.getByText('Après élimination · hors compétition').waitFor();
 const points=mobile.locator('.personal-spectator p').first();
 assert.match(await points.innerText(),/50/);
 await mobile.reload();
 await points.waitFor();
 assert.match(await points.innerText(),/50/);
 const finished=await state(s=>s.phase==='finished','bilan');
 assert.equal(finished.teams.find(p=>p.id===playerId).score,0);
 console.log('Chrome : réponse hors classement, confirmation après rechargement et bilan à 50 points.');
 assert.deepEqual(errors,[]);
}finally{
 control?.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
