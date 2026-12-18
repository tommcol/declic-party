// Run separately from the short unit suite: node tests/realtime-load.mjs
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {receiveStateFrame} from '../public/realtime.js';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-realtime-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},dir,{active:true});
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const post=async(path,data)=>{
  const response=await fetch(origin+path,{method:'POST',headers:{origin,authorization:'Bearer '+'a'.repeat(64),'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());return response.json();
 };
 const {active:{code,token}}=await post('/api/evening',{expected:null,id:crypto.randomUUID()});
 const stats=()=>app.networkDiagnostics()[code]||Object.values(app.networkDiagnostics()).find(x=>x.connections>0);
 async function connect(auth){
  const ws=new WebSocket(origin.replace('http','ws')+'/api/rooms/'+code,{origin});
  let state,session,cache=null,pongs=0,states=0,acks=0,patches=0;
  ws.on('message',raw=>{
   const text=raw.toString();
   if(text.startsWith('pong:')){pongs++;return;}
   const m=JSON.parse(text);
   if(m.type==='state'||m.type==='state-patch'){
    const frame=receiveStateFrame(cache,m);assert.ok(frame.state);state=frame.state;cache=frame.cache;states++;if(m.type==='state-patch')patches++;
   }
   if(m.type==='session')session=m;
   if(m.type==='round-answer')acks++;
  });
  const wait=async(predicate,label)=>{
   const deadline=Date.now()+45000;
   while(!predicate()){if(Date.now()>deadline)throw Error('Timeout '+label);await sleep(10);}
  };
  await once(ws,'open');
  const send=m=>ws.send(typeof m==='string'?m:JSON.stringify(m));
  send(auth);
  await wait(()=>state&& (auth.type!=='join'||session),'auth '+auth.type);
  return {ws,send,wait,get state(){return state;},get session(){return session;},get pongs(){return pongs;},get states(){return states;},get acks(){return acks;},get patches(){return patches;}};
 }
 const host=await connect({type:'host',token});
 const tv=await connect({type:'tv'});
 const players=[];
 for(const n of [10,50,100,200,300]){
  const started=performance.now();
  // Batches avoid overwhelming the test runner itself.
  while(players.length<n){
   const first=players.length;
   players.push(...await Promise.all(Array.from({length:Math.min(25,n-first)},(_,i)=>connect({type:'join',name:'Joueur '+(first+i),avatar:(first+i)%40,compactAnswer:true,deltaState:true}))));
  }
  await host.wait(()=>host.state.teams.length===n,'effectif '+n);
  await sleep(100);
  await sleep(300);
  const a=stats(),oldStates=players.map(p=>p.states),oldPongs=players.map(p=>p.pongs);
  players.forEach(p=>p.send('ping:123'));
  await Promise.all(players.map((p,i)=>p.wait(()=>p.pongs>oldPongs[i],'pong '+i)));
  // For successive levels some players have previous pongs; wait for TCP to drain.
  await sleep(100);
  const b=stats();
  assert.equal(b.fullStates,a.fullStates);
  assert.equal(b.heartbeats-a.heartbeats,n);
  players.forEach(p=>p.send({type:'sync-state'}));
  await Promise.all(players.map((p,i)=>p.wait(()=>p.states>oldStates[i],'sync '+i)));
  const c=stats();
  assert.equal(c.fullStates-b.fullStates,n);
  console.log(JSON.stringify({players:n,elapsedMs:Math.round(performance.now()-started),heartbeatBytes:b.bytesSent-a.bytesSent,syncBytes:c.bytesSent-b.bytesSent,heartbeatFullStates:b.fullStates-a.fullStates,queueMax:c.queueMax}));
 }
 const question={id:'network-round',universe:'music',kind:'question',prompt:'Instrument ?',answer:'Piano',options:['Piano','Guitare'],points:100,duration:25};
 await post('/api/rooms',{room:code,token,musicGame:'blind',questions:[question],input:'qcm',randomTeamCount:2});
 host.send({type:'play'});
 await tv.wait(()=>tv.state.phase==='playing','round');
 await sleep(Math.max(0,tv.state.startAt-Date.now())+50);
 assert.ok(players.every(p=>p.patches>0),'différentiels reçus par les 300 joueurs');
 const target=players[0],playerId=target.session.id,requestId=crypto.randomUUID();
 const responseStart=performance.now(),beforeAnswers=stats();
 players.forEach((p,i)=>p.send({type:'answer',questionId:question.id,answer:'Piano',requestId:i===0?requestId:crypto.randomUUID()}));
 await Promise.all(players.map((p,i)=>p.wait(()=>p.acks===1,'answer '+i)));
 await host.wait(()=>Object.keys(host.state.answers||{}).length===300,'300 réponses régie');
 const afterAnswers=stats();
 console.log(JSON.stringify({answers:300,elapsedMs:Math.round(performance.now()-responseStart),bytes:afterAnswers.bytesSent-beforeAnswers.bytesSent,fullStates:afterAnswers.fullStates-beforeAnswers.fullStates,deltas:afterAnswers.deltas-beforeAnswers.deltas}));
 const assignments=players.map(p=>p.state.myRandomTeam);
 target.send({type:'answer',questionId:question.id,answer:'Piano',requestId});
 target.send({type:'answer',questionId:'ancienne',answer:'Piano'});
 await sleep(100);
 const saved=players.map(p=>p.session);
 await Promise.all(players.map(async p=>{const closed=once(p.ws,'close');p.ws.terminate();await closed;}));
 const resumed=await Promise.all(saved.map(s=>connect({type:'join',token:s.token,compactAnswer:true,deltaState:true})));
 assert.deepEqual(resumed.map(p=>p.session.id),saved.map(s=>s.id));
 assert.equal(resumed[0].state.me.attempts,1);
 assert.deepEqual(resumed.map(p=>p.state.myRandomTeam),assignments);
 assert.ok(resumed.every(p=>p.state.me.attempts===1));
 assert.equal(resumed[0].state.teams.find(p=>p.id===playerId).avatar,0);
 assert.equal(resumed[0].state.endAt,tv.state.endAt);
 assert.equal(host.state.teams.length,300);
 host.send({type:'reveal'});
 await host.wait(()=>host.state.phase==='reveal','reveal');
 assert.equal(host.state.history.at(-1).results.find(r=>r.id===playerId).result.attempts,1);
 assert.ok(host.state.history.at(-1).results.every(r=>r.result.attempts===1&&r.result.correct));
 console.log(JSON.stringify({reconnected:resumed.length,diagnostics:stats(),score:host.state.teams.find(p=>p.id===playerId).score}));
 host.send({type:'stop'});
 await host.wait(()=>host.state.phase==='finished','finished');
 host.send({type:'leave-game',gameId:question.id});
 await host.wait(()=>host.state.phase==='lobby','lobby again');
 const written={...question,id:'network-text',duration:25};
 await post('/api/rooms',{room:code,token,musicGame:'blind',questions:[written],input:'text'});
 await host.wait(()=>host.state.questions?.[0]?.id===written.id,'written round ready');
 host.send({type:'play'});
 await host.wait(()=>host.state.phase==='playing'&&host.state.questions?.[0]?.id===written.id,'written active');
 await sleep(Math.max(0,host.state.startAt-Date.now())+50);
 const replayId=crypto.randomUUID();
 const replay={type:'answer',questionId:written.id,answer:'Incorrect',requestId:replayId};
 resumed[0].send(replay);
 await host.wait(()=>host.state.answers?.[playerId]?.attempts===1,'first text attempt');
 const closed=once(resumed[0].ws,'close');resumed[0].ws.terminate();await closed;
 const restored=await connect({type:'join',token:saved[0].token,compactAnswer:true,deltaState:true});
 assert.equal(restored.state.me.attempts,1);
 restored.send(replay);
 await sleep(100);
 assert.equal(restored.state.me.attempts,1);
 restored.send({...replay,requestId:crypto.randomUUID(),answer:'Piano'});
 await host.wait(()=>host.state.answers?.[playerId]?.attempts===2,'second intentional text attempt');
 assert.equal(host.state.answers[playerId].correct,true);
 console.log('Replay texte après reconnexion : 1 tentative conservée ; nouvelle réponse correcte : 2 tentatives.');
}finally{await app.close();await rm(dir,{recursive:true,force:true});}
