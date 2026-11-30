import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import test from 'node:test';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('Les figurants répondent dans les neuf jeux via les mêmes actions que les téléphones',{timeout:75000},async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-repetition-jeux-'));
 let app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
 let socket;
 t.after(async()=>{
  socket?.close();
  await app.close();
  await rm(directory,{recursive:true,force:true});
 });
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 let origin='http://127.0.0.1:'+app.server.address().port;
 const headers={origin,authorization:'Bearer '+'a'.repeat(64),'content-type':'application/json'};
 async function post(path,data){
  const response=await fetch(origin+path,{method:'POST',headers,body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const rehearse=data=>post('/api/rehearsal/players',data);
 const {active:{code,token}}=await post('/api/evening',{expected:null,id:crypto.randomUUID()});
 await rehearse({type:'start',count:3});
 const messages=[];
 async function connectHost(){
  messages.length=0;
  socket=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
  socket.on('message',raw=>messages.push(JSON.parse(raw.toString())));
  await once(socket,'open');
  send({type:'host',token});
 }
 const send=data=>socket.send(JSON.stringify(data));
 await connectHost();
 async function wait(predicate,label){
  const deadline=Date.now()+5000;
  while(Date.now()<deadline){
   const index=messages.findIndex(predicate);
   if(index>=0)return messages.splice(index,1)[0].state;
   await sleep(15);
  }
  assert.fail('État manquant · '+label);
 }

 const anchor={id:'anchor',title:'Ancre',artist:'Studio',year:1960};
 const coverUrls=['a','b','c','d'].map(name=>'https://cover.dzcdn.net/'+name);
 const games=[
  ['blind',{},{}],
  ['bingo',{bingo:true},{}],
  ['timeline',{timelineMode:'individual',timelineAnchor:anchor},{target:'timeline'}],
  ['covers',{},{target:'coverChoice',answer:'A',options:['A','B','C','D'],optionArtwork:coverUrls,artwork:coverUrls[0]}],
  ['soundtrack',{},{target:'soundtrack',universe:'film'}],
  ['coversQuiz',{},{target:'coversQuiz'}],
  ['survival',{survival:true},{}],
  ['chain',{chain:true},{}],
  ['tyrolien',{},{}]
 ];
 for(const [musicGame,settings,details] of games){
  const count=settings.bingo?16:settings.timelineMode?5:settings.chain?4:1;
  const questions=Array.from({length:count},(_,index)=>{
   const title='Mélodie '+index;
   return {id:musicGame+'-'+index,kind:'audio',universe:'music',title,artist:'Studio',
    year:1970+index,target:'title',answer:title,prompt:'Quel titre ?',
    options:[title,'Autre titre','Troisième titre','Quatrième titre'],points:100,duration:10,...details};
  });
  await post('/api/rooms',{room:code,token,musicGame,questions,settings,input:'qcm'});
  const inGame=message=>message.state?.musicGame===musicGame;
  await wait(message=>inGame(message)&&message.state.phase==='lobby',musicGame+' salon');
  if(musicGame==='tyrolien'){
   send({type:'teams-mode',mode:'auto'});
   send({type:'teams-shuffle'});
   await wait(message=>message.teamPlan?.groups.every(group=>group.members.length>0),musicGame+' équipes');
  }
  send({type:'play',questionId:questions[0].id});
  const live=await wait(message=>inGame(message)&&message.state.phase==='playing',musicGame+' départ');
  await sleep(Math.max(0,live.startAt-Date.now())+40);
  await rehearse({type:'answer',questionId:questions[0].id,scenario:'mixed'});
  await sleep(550);
  send({type:'sync-state'});
  const answered=await wait(message=>inGame(message)&&message.state.phase==='playing'&&Object.keys(message.state.answers||{}).length===2,
   musicGame+' deux réponses');
  assert.deepEqual(Object.values(answered.answers).map(answer=>answer.correct).sort(),[false,true],musicGame);
  if(musicGame==='blind'){
   send({type:'pause'});
   await wait(message=>message.state?.phase==='paused','Blind test en pause');
   await app.close();
   app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
   app.server.listen(0,'127.0.0.1');
   await once(app.server,'listening');
   origin='http://127.0.0.1:'+app.server.address().port;
   headers.origin=origin;
   assert.equal((await rehearse({type:'status'})).players,3);
   await connectHost();
   const restored=await wait(message=>message.state?.phase==='paused','Pause conservée après redémarrage');
   assert.deepEqual(restored.teams.map(team=>team.id),answered.teams.map(team=>team.id));
   assert.deepEqual(restored.answers,answered.answers);
   assert.equal((await rehearse({type:'reconnect'})).name,'Figurant 1');
   send({type:'resume'});
   await wait(message=>message.state?.phase==='playing','Blind test repris');
  }
  send({type:'stop'});
  await wait(message=>inGame(message)&&message.state.phase==='finished',musicGame+' arrêt');
 }
});
