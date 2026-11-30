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
const directory=await mkdtemp(join(tmpdir(),'declic-bingo-ligne-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;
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
 const questions=Array.from({length:16},(_,i)=>({
  id:'bingo-'+i,title:'Mélodie '+i,artist:'Studio',universe:'music',kind:'audio',target:'title',
  prompt:'Quel titre ?',answer:'Mélodie '+i,options:['Mélodie '+i,'Autre titre'],duration:10,points:100
 }));
 await request('/api/rooms',{room:code,token,musicGame:'bingo',input:'qcm',questions,settings:{bingo:true}});
 await request('/api/rehearsal/players',{type:'start',count:3});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 const states=[];
 control.on('message',raw=>{
  const message=JSON.parse(raw.toString());
  if(message.state)states.push(message.state);
 });
 await once(control,'open');
 const send=message=>control.send(JSON.stringify(message));
 async function state(predicate,label){
  const deadline=Date.now()+5000;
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
 await host.goto(origin);
 await host.locator('[data-action="resume-evening"]').click();
 await host.locator('[data-action="play"]').waitFor();
 let first;
 for(const [index,question] of questions.entries()){
  send({type:'play',questionId:question.id});
  const playing=await state(value=>value.phase==='playing'&&value.index===index,'lecture');
  await sleep(Math.max(0,playing.startAt-Date.now())+40);
  await request('/api/rehearsal/players',{type:'answer',questionId:question.id,scenario:'tie'});
  await sleep(250);
  send({type:'reveal',questionId:question.id});
  const revealed=await state(value=>value.phase==='reveal'&&value.index===index,'révélation');
  first=revealed.bingoMilestones.find(row=>row.rows===1);
  if(first)break;
  send({type:'next',questionId:question.id});
  await state(value=>value.phase==='ready'&&value.index===index+1,'tirage suivant');
 }
 assert.ok(first&&first.index<15);
 await host.locator('.regie-exit summary').first().click();
 const stopAtLine=host.getByRole('button',{name:'Terminer sur le premier Bingo',exact:true});
 await stopAtLine.waitFor();
 assert.equal(await host.getByRole('button',{name:'Terminer le jeu et afficher les résultats',exact:true}).count(),1);
 host.once('dialog',dialog=>dialog.accept());
 await stopAtLine.click();
 const finished=await state(value=>value.phase==='finished','résultat après clic en régie');
 assert.equal(finished.finishReason,'bingo-line');
 assert.equal(finished.bingoFinishRows,1);
 assert.equal(finished.history.length,first.index+1);
 const winners=finished.eveningGameResult.rows.filter(row=>row.rank===1).map(row=>row.id).sort();
 const contenders=finished.teams.filter(team=>first.winners.includes(team.id));
 const best=Math.max(...contenders.map(team=>team.score));
 assert.deepEqual(winners,contenders.filter(team=>team.score===best).map(team=>team.id).sort());
 console.log('Chromium : première ligne Bingo, arrêt depuis la régie et vainqueurs confirmés.');
}finally{
 control?.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
