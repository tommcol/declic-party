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

test('Les figurants répondent dans les jeux actifs via les mêmes actions que les téléphones',{timeout:170000},async t=>{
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
 async function wait(predicate,label,timeout=5000){
  const deadline=Date.now()+timeout;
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
  ['blind',{listening:'progressive',jokers:true},{}],
  ['bingo',{bingo:true,bingoQcm:true},{}],
  ['timeline',{timelineMode:'individual',timelineAnchor:anchor},{target:'timeline'}],
  ['covers',{},{target:'coverChoice',answer:'A',options:['A','B','C','D'],optionArtwork:coverUrls,artwork:coverUrls[0]}],

  // Cinéma musical est archivé dans cette version.
  ['coversQuiz',{},{target:'coversQuiz'}],
  ['survival',{survival:true},{}],
  ['chain',{chain:true,chainCycle:6},{}],
  ['tyrolien',{},{}]
 ];
 for(const [musicGame,settings,details] of games){
  const count=settings.bingo?40:settings.timelineMode?5:settings.chain?7:['blind','tyrolien'].includes(musicGame)?4:1;
  const questions=Array.from({length:count},(_,index)=>{
   const title='Mélodie '+index;
   return {id:musicGame+'-'+index,kind:'audio',universe:'music',title,artist:'Studio',
    year:1970+index,target:'title',answer:title,prompt:'Quel titre ?',
    options:[title,'Autre titre','Troisième titre','Quatrième titre'],points:100,duration:10,...details};
  });
  await post('/api/rooms',{room:code,token,musicGame,questions,settings,showAnimations:musicGame!=='tyrolien',input:'qcm'});
  const inGame=message=>message.state?.musicGame===musicGame;
  await wait(message=>inGame(message)&&message.state.phase==='lobby',musicGame+' salon');
  if(musicGame==='tyrolien'){
   send({type:'teams-config',count:3});
   send({type:'teams-mode',mode:'auto'});
   send({type:'teams-shuffle'});
   await wait(message=>message.teamPlan?.groups.length===3&&message.teamPlan.groups.every(group=>group.members.length===1),musicGame+' équipes');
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
   // Fix the QCM joker draw to double so this scenario always tests its score.
   const draw=t.mock.method(Math,'random',()=>0.25);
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
   send({type:'listen-more',questionId:questions[0].id});
   const second=await wait(message=>message.state?.listenStep===1,'Deuxième écoute');
   await sleep(Math.max(0,second.startAt-Date.now())+40);
   await rehearse({type:'answer',questionId:questions[0].id,scenario:'tie',listenStep:1});
   const retried=await wait(message=>Object.values(message.state?.answers||{}).filter(answer=>answer.correct).length===2,'Nouvelle réponse au second extrait');
   const initialWinner=Object.entries(answered.answers).find(([,answer])=>answer.correct)[0];
   assert.deepEqual(retried.answers[initialWinner].breakdown,answered.answers[initialWinner].breakdown);
   send({type:'reveal'});
   await wait(message=>message.state?.phase==='reveal'&&message.state.index===0,'Premier verdict Blind test');
   for(const index of [1,2,3]){
    send({type:'next'});
    await wait(message=>message.state?.musicGame==='blind'&&message.state?.phase==='ready'&&message.state.index===index,'Blind test prêt');
    const questionId=questions[index].id;
    send({type:'play',questionId});
    const playing=await wait(message=>message.state?.musicGame==='blind'&&message.state?.phase==='playing'&&message.state.index===index,'Blind test ouvert');
    await sleep(Math.max(0,playing.startAt-Date.now())+40);
    const held=playing.teams.find(team=>team.id===initialWinner).joker?.held;
    if(index===3){
     assert.equal(held,'double');
     await rehearse({type:'joker',questionId});
     await wait(message=>message.state?.musicGame==='blind'&&message.state?.index===index&&message.state?.teams.find(team=>team.id===initialWinner)?.joker?.armed==='double','Joker double armé');
    }
    await rehearse({type:'answer',questionId,scenario:'mixed'});
    await wait(message=>message.state?.musicGame==='blind'&&message.state?.index===index&&message.state?.answers?.[initialWinner]?.correct&&Object.keys(message.state.answers).length===2,'Réponses Blind test');
    send({type:'reveal'});
    const verdict=await wait(message=>message.state?.musicGame==='blind'&&message.state?.phase==='reveal'&&message.state.index===index,'Verdict Blind test');
    if(index===2)assert.equal(verdict.teams.find(team=>team.id===initialWinner).joker.held,'double');
    if(index===3){
     assert.ok(verdict.teams.find(team=>team.id===initialWinner).joker.used.includes('double'));
     assert.ok(verdict.history.at(-1).results.find(row=>row.id===initialWinner).result.breakdown.joker>0);
    }
   }
   draw.mock.restore();
  }
  if(musicGame==='bingo'){
   assert.equal(live.questions.length,40);
   assert.ok(live.teams.every(team=>team.bingo.card.length===16));
   // Le cycle complet des 40 tirages est couvert par bingo-40.test.mjs.
   for(const [index,question] of questions.slice(0,3).entries()){
    if(index){
     send({type:'next'});
     await wait(message=>message.state?.musicGame==='bingo'&&message.state?.phase==='ready'&&message.state.index===index,'Bingo prêt');
     send({type:'play',questionId:question.id});
     const playing=await wait(message=>message.state?.musicGame==='bingo'&&message.state?.phase==='playing'&&message.state.index===index,'Bingo ouvert');
     await sleep(Math.max(0,playing.startAt-Date.now())+40);
    }
    send({type:'reveal'});
    const verdict=await wait(message=>message.state?.musicGame==='bingo'&&message.state?.phase==='reveal'&&message.state.index===index,'Verdict Bingo');
    for(const team of verdict.teams)assert.equal(team.bingo.marked.includes(question.id),team.bingo.card.some(song=>song.id===question.id));
   }
  }
  if(musicGame==='chain'){
   assert.equal(Object.values(answered.answers).find(answer=>answer.correct).total,80);
   for(let index=0;index<6;index++){
    if(index){
     send({type:'next'});
     await wait(message=>inGame(message)&&message.state.phase==='ready'&&message.state.index===index,'Maillon faible prêt');
     send({type:'play',questionId:questions[index].id});
     const playing=await wait(message=>inGame(message)&&message.state.phase==='playing'&&message.state.index===index,'Maillon faible ouvert');
     await sleep(Math.max(0,playing.startAt-Date.now())+40);
    }
    send({type:'reveal'});
    const verdict=await wait(message=>inGame(message)&&message.state.phase==='reveal'&&message.state.index===index,'Verdict Maillon faible');
    assert.equal(!!verdict.chainVote,index===5);
   }
   const questionId=questions[5].id;
   await rehearse({type:'game-vote',questionId});
   const voted=await wait(message=>Object.keys(message.state?.chainVote||{}).length===3,'Trois bulletins');
   await rehearse({type:'game-vote',questionId});
   send({type:'next',closeVote:true});
   const eliminated=await wait(message=>message.state?.chainResult?.votes===3,'Vote dépouillé');
   assert.equal(eliminated.chainResult.eliminated,voted.teams[0].id);
   const eliminatedId=eliminated.chainResult.eliminated;
   const competitiveScore=eliminated.teams.find(team=>team.id===eliminatedId).score;
   send({type:'next'});
   await wait(message=>inGame(message)&&message.state.phase==='ready'&&message.state.index===6,'Maillon faible après élimination');
   send({type:'play',questionId:questions[6].id});
   const postElimination=await wait(message=>inGame(message)&&message.state.phase==='playing'&&message.state.index===6,'Manche hors compétition');
   await sleep(Math.max(0,postElimination.startAt-Date.now())+40);
   await rehearse({type:'answer',questionId:questions[6].id,scenario:'tie'});
   await sleep(550);
   send({type:'reveal'});
   const lastVerdict=await wait(message=>inGame(message)&&message.state.phase==='reveal'&&message.state.index===6,'Verdict hors compétition');
   assert.equal(lastVerdict.teams.find(team=>team.id===eliminatedId).score,competitiveScore);
   assert.ok(!lastVerdict.history.at(-1).results.some(row=>row.id===eliminatedId));
   send({type:'next'});
   const finished=await wait(message=>inGame(message)&&message.state.phase==='finished','Bilan hors compétition');
   assert.ok(finished.spectatorTotals?.[eliminatedId]>0);
   continue;
  }
  if(musicGame==='tyrolien'){
   let questionId=questions[0].id;
   for(let round=1;round<=4;round++){
    if(round>1){
     const ready=await wait(message=>message.state?.phase==='ready'&&message.state.mountain?.round===round,'Tyrolien prêt');
     questionId=ready.questions[ready.index].id;
     send({type:'play',questionId});
     const playing=await wait(message=>message.state?.phase==='playing'&&message.state.mountain?.round===round,'Tyrolien ouvert');
     await sleep(Math.max(0,playing.startAt-Date.now())+40);
     await rehearse({type:'answer',questionId,scenario:'mixed'});
     await sleep(550);
    }
    send({type:'reveal',questionId});
    await wait(message=>message.state?.mountain?.phase==='result'&&(message.state.mountain.round||1)===round,'Verdict Tyrolien');
    send({type:'next',questionId});
   }
   const voting=await wait(message=>message.state?.mountain?.phase==='vote','Vote Tyrolien ouvert');
   const target=voting.mountain.teams.find(team=>team.id!==voting.mountain.beneficiary);
   await rehearse({type:'game-vote',questionId});
   const voted=await wait(message=>message.state?.mountain?.voteCount===1,'Bulletin du Tyrolien');
   assert.equal(voted.mountain.tallies[target.id],1);
   await rehearse({type:'game-vote',questionId});
   const attack=await wait(message=>message.state?.mountain?.phase==='attack','Attaque Tyrolien',12000);
   assert.equal(attack.mountain.target,target.id);
   assert.equal(attack.mountain.teams.find(team=>team.id===target.id).position,target.position+1);
  }
  send({type:'stop'});
  await wait(message=>inGame(message)&&message.state.phase==='finished',musicGame+' arrêt');
 }
});
