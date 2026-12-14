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

const musicGame=process.env.DECLIC_INCIDENT_GAME||'blind';
const artwork=['a','b','c','d'].map(name=>'https://cover.dzcdn.net/'+name);
const questionDetails={
 blind:{},
 covers:{target:'coverChoice',answer:'A',options:['A','B','C','D'],optionArtwork:artwork,artwork:artwork[0]},
 coversQuiz:{target:'coversQuiz'},
 timeline:{target:'timeline',kind:'audio'},
 bingo:{kind:'audio'},
 chain:{},
 survival:{}
}[musicGame];
assert.ok(questionDetails,'Jeu non pris en charge par ce scénario');
const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-relance-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;

function wave(){
 const rate=16000, wav=Buffer.alloc(44+rate*2);
 wav.write('RIFF',0);
 wav.writeUInt32LE(wav.length-8,4);
 wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);
 wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(rate,24);
 wav.writeUInt32LE(rate*2,28);
 wav.writeUInt16LE(2,32);
 wav.writeUInt16LE(16,34);
 wav.write('data',36);
 wav.writeUInt32LE(rate*2,40);
 for(let n=0;n<rate;n++)wav.writeInt16LE(Math.round(6000*Math.sin(n*2*Math.PI*440/rate)),44+n*2);
 return wav;
}

try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const credential='a'.repeat(64);
 async function request(path,data){
  const response=await fetch(origin+path,{method:'POST',
   headers:{origin,authorization:'Bearer '+credential,'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const {active:{code,token}}=await request('/api/evening',{expected:null,id:crypto.randomUUID()});
 const timeline=musicGame==='timeline';
 const bingo=musicGame==='bingo';
 const skipOnly=['bingo','chain','survival'].includes(musicGame);
 const needsAudio=timeline||bingo;
 const settings={
  timeline:{timelineMode:'collective',timelineAnchor:{id:'anchor',title:'Ancre',artist:'Studio',year:1960}},
  bingo:{bingo:true,bingoQcm:true},chain:{chain:true,chainCycle:6},survival:{survival:true,survivalLives:2}
 }[musicGame]||{};
 const questions=Array.from({length:bingo?16:timeline?5:4},(_,i)=>({
  id:'essai-'+i,title:'Mélodie '+i,artist:'Studio',universe:'music',kind:'question',target:'title',
  prompt:'Quel titre ?',answer:'Mélodie '+i,options:['Mélodie '+i,'Autre titre'],duration:10,points:100,year:1970+i,...(needsAudio?{trackId:String(i+1),provider:'Deezer',link:'https://www.deezer.com/track/'+(i+1)}:{}),...questionDetails
 }));
 await request('/api/rooms',{room:code,token,musicGame,input:'qcm',questions,settings});
 await request('/api/rehearsal/players',{type:'start',count:3});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 const states=[];
 control.on('message',raw=>{
  const message=JSON.parse(raw.toString());
  if(message.state)states.push(message.state);
 });
 await once(control,'open');
 const send=message=>control.send(JSON.stringify(message));
 async function state(predicate,label,timeout=5000){
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline){
   const index=states.findIndex(predicate);
   if(index!==-1)return states.splice(index,1)[0];
   await sleep(15);
  }
  assert.fail('État manquant : '+label);
 }
 send({type:'host',token});
 await state(value=>value.phase==='lobby','salon');
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1440,height:900}});
 await host.addInitScript(key=>localStorage.setItem('declic.hostKey',JSON.stringify(key)),credential);
 if(needsAudio){
  const sound=wave();
  await host.route('**/api/music/preview/*',route=>route.fulfill({contentType:'audio/wav',body:sound}));
 }
 if(musicGame==='covers'){
  await host.route('https://cover.dzcdn.net/**',route=>route.fulfill({
   status:200,contentType:'image/svg+xml',
   body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="gold"/></svg>'
  }));
 }
 await host.goto(origin);
 await host.locator('[data-action="resume-evening"]').click();
 await host.locator('[data-action="play"]').waitFor();

 if(skipOnly){
  const progress=value=>value.teams.map(team=>({
   id:team.id,score:team.score,unbanked:team.unbanked,lives:team.lives,eliminated:team.eliminated,
   marked:team.bingo?.marked
  }));
  await host.locator('[data-action="play"]:enabled').click();
  const first=await state(value=>value.phase==='playing'&&value.index===0,'premier extrait');
  await sleep(Math.max(0,first.startAt-Date.now())+40);
  await request('/api/rehearsal/players',{type:'answer',questionId:questions[0].id,scenario:'tie'});
  await state(value=>value.phase==='playing'&&value.index===0&&Object.keys(value.answers).length===2,'réponses du premier extrait');
  await host.locator('[data-action="reveal"]:enabled').click();
  const result=await state(value=>value.phase==='reveal'&&value.index===0,'premier verdict');
  assert.equal(result.history.length,1);
  if(bingo)assert.ok(result.teams.some(team=>team.bingo?.marked.length));
  if(musicGame==='chain')assert.ok(result.teams.some(team=>team.unbanked>0));
  if(musicGame==='survival')assert.ok(result.teams.some(team=>team.lives===1));
  await host.locator('[data-action="next"]:enabled').click();
  await host.locator('[data-action="play"]:enabled').click();
  const second=await state(value=>value.phase==='playing'&&value.index===1,'deuxième extrait');
  await sleep(Math.max(0,second.startAt-Date.now())+40);
  await host.locator('.desk-command-rail [data-action="skip"]:enabled').focus();
  await host.keyboard.press('Space');
  const skipped=await state(value=>value.phase==='ready'&&value.questions[value.index]?.id===questions[2].id,'extrait passé');
  assert.deepEqual(skipped.history,result.history);
  assert.deepEqual(progress(skipped),progress(result));
  assert.deepEqual(skipped.answers,{});
  assert.equal(skipped.interruptedRounds.at(-1).status,'cancelled');
  await host.waitForFunction(()=>document.activeElement.matches('button[data-action="play"]:enabled'),null,{timeout:3500});
  await host.keyboard.press('Space');
  await state(value=>value.phase==='playing'&&value.questions[value.index]?.id===questions[2].id,'départ du nouvel extrait');
  console.log(musicGame+' : passage au clavier, progression du jeu conservée et extrait suivant lancé.');
 }else{
  const questionId=questions[0].id;
  await host.locator('[data-action="play"]').click();
  const first=await state(value=>value.phase==='playing'&&value.questions[0].id===questionId,'premier essai');
  await sleep(Math.max(0,first.startAt-Date.now())+40);
  await request('/api/rehearsal/players',{type:'answer',questionId,scenario:'tie'});
  const answered=await state(value=>value.phase==='playing'&&Object.keys(value.answers).length===2,'réponses du premier essai');
  const incidents=host.locator('.regie-exit summary').first();
  await incidents.focus();
  await host.keyboard.press('Enter');
  await host.keyboard.press('Tab');
  const restart=host.getByRole('button',{name:'Relancer cette manche',exact:true});
  assert.equal(await restart.evaluate(button=>button===document.activeElement),true);
  host.once('dialog',dialog=>dialog.dismiss());
  await host.keyboard.press('Space');
  send({type:'sync-state'});
  const unchanged=await state(value=>value.revision>=answered.revision,'relance refusée');
  assert.equal(unchanged.phase,'playing');
  assert.equal(Object.keys(unchanged.answers).length,2);
  assert.equal(await restart.evaluate(button=>button===document.activeElement),true);
  host.once('dialog',dialog=>dialog.accept());
  await host.keyboard.press('Space');
  const ready=await state(value=>value.phase==='ready'&&value.questions[0].sourceId===questionId,'relance confirmée');
  assert.equal(ready.index,0);
  assert.deepEqual(ready.answers,{});
  assert.equal(ready.interruptedRounds.at(-1).status,'restarted');
  const nextId=ready.questions[0].id;
  assert.notEqual(nextId,questionId);
  await host.waitForFunction(()=>document.activeElement.matches('button[data-action="play"]:enabled'),null,{timeout:3500});
  await host.keyboard.press('Space');
  const restarted=await state(value=>value.phase==='playing'&&value.questions[0].id===nextId,'nouveau départ');
  await sleep(Math.max(0,restarted.startAt-Date.now())+40);
  await request('/api/rehearsal/players',{type:'answer',questionId:nextId,scenario:'tie'});
  await state(value=>value.phase==='playing'&&value.questions[0].id===nextId&&Object.keys(value.answers).length===2,'nouvelles réponses');
  if(!timeline)await host.locator('[data-action="reveal"]').click();
  const revealed=await state(value=>value.phase==='reveal','verdict après relance',15000);
  if(timeline)assert.deepEqual(revealed.timelineCards.map(card=>card.id),['anchor',nextId]);
  assert.equal(revealed.history.length,1);
  assert.equal(revealed.history[0].question.id,nextId);
  assert.equal(revealed.history[0].results.filter(row=>row.result.correct).length,2);
  await host.locator('[data-action="next"]').click();
  if(!timeline)await host.locator('[data-action="play"]').click();
  const second=await state(value=>value.phase==='playing'&&value.index===1,'deuxième manche');
  await sleep(Math.max(0,second.startAt-Date.now())+40);
  if(!await incidents.evaluate(summary=>summary.parentElement.open)){
   await incidents.focus();
   await host.keyboard.press('Enter');
  }
  await incidents.focus();
  await host.keyboard.press('Tab');
  await host.keyboard.press('Tab');
  const cancel=host.getByRole('button',{name:'Annuler cette manche',exact:true});
  assert.equal(await cancel.evaluate(button=>button===document.activeElement),true);
  host.once('dialog',dialog=>dialog.accept());
  await host.keyboard.press('Space');
  const cancelled=await state(value=>value.phase==='ready'&&value.index===2,'annulation');
  assert.equal(cancelled.history.length,1);
  assert.equal(cancelled.interruptedRounds.at(-1).status,'cancelled');
  assert.deepEqual(cancelled.answers,{});
  if(timeline)assert.deepEqual(cancelled.timelineCards,revealed.timelineCards);
  await host.waitForFunction(()=>document.activeElement.matches('button[data-action="play"]:enabled'),null,{timeout:3500});
  await host.keyboard.press('Space');
  const third=await state(value=>value.phase==='playing'&&value.index===2,'troisième manche');
  await sleep(Math.max(0,third.startAt-Date.now())+40);
  await host.locator('.desk-command-rail [data-action="skip"]').focus();
  await host.keyboard.press('Space');
  const skipped=await state(value=>value.phase==='ready'&&value.index===3,'remplacement par le prochain extrait');
  assert.equal(skipped.questions[skipped.index].id,questions[3].id);
  assert.deepEqual(skipped.history,cancelled.history);
  if(timeline)assert.deepEqual(skipped.timelineCards,revealed.timelineCards);
  assert.deepEqual(skipped.answers,{});
  assert.deepEqual(skipped.interruptedRounds.map(round=>round.status),['restarted','cancelled','cancelled']);
  await host.waitForFunction(()=>document.activeElement.matches('button[data-action="play"]:enabled'),null,{timeout:3500});
  await host.keyboard.press('Space');
  await state(value=>value.phase==='playing'&&value.index===3,'départ avec le nouvel extrait');
  console.log(musicGame+' : relance, annulation et passage à l’extrait suivant sans modifier le verdict officiel.');
 }
}finally{
 control?.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
