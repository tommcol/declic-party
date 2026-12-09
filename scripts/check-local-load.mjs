import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

await buildLocal();
const runtime=await import('../dist/local-worker.mjs');
const authorization='Bearer '+'a'.repeat(64);
const levels=[3,10,20,30,50,100,200,300];
const requested=process.argv.slice(2).map(Number);
assert.ok(requested.every(n=>levels.includes(n)),'Paliers acceptés : '+levels.join(', '));
const gameId=process.env.DECLIC_LOAD_GAME||'blind';
assert.ok(['blind','bingo','timeline','covers','coversQuiz','survival','chain','tyrolien'].includes(gameId),'Jeux de charge : blind, bingo, timeline, covers, coversQuiz, survival, chain et tyrolien.');
const bingo=gameId==='bingo';
const timeline=gameId==='timeline';
const covers=gameId==='covers';
const coversQuiz=gameId==='coversQuiz';
const survival=gameId==='survival';
const chain=gameId==='chain';
const alpine=gameId==='tyrolien';
const alpineAttack=alpine&&process.env.DECLIC_LOAD_ALPINE_ATTACK==='1';
assert.ok(!alpineAttack||requested.length&&requested.every(n=>n>=10),'Indiquez un palier d’au moins dix joueurs pour le vote alpin.');
const selectionField=covers?'selectedCover':coversQuiz?'selectedArtist':survival||chain||alpine?'selectedChoice':null;
const timelineMode=process.env.DECLIC_LOAD_TIMELINE_MODE||'collective';
assert.ok(['collective','individual'].includes(timelineMode),'Modes Frise : collective ou individual.');
const timelineAnchor={id:'charge-anchor',title:'Titre repère',artist:'Studio',year:1960};
const roundOverride=process.env.DECLIC_LOAD_ROUNDS;
if(roundOverride!==undefined){
 const count=Number(roundOverride);
 assert.ok(Number.isInteger(count)&&count>=3&&count<=100,'DECLIC_LOAD_ROUNDS doit être compris entre 3 et 100.');
}
assert.ok(!timeline||roundOverride===undefined||Number(roundOverride)>=5,'La Frise nécessite au moins cinq titres.');
assert.ok(!survival||roundOverride===undefined||Number(roundOverride)>=4,'Le Dernier survivant nécessite au moins quatre manches.');
assert.ok(!alpine||roundOverride===undefined||Number(roundOverride)===(alpineAttack?4:7),'Le scénario Tyrolien utilise quatre manches avec vote ou sept avec chute.');
assert.ok(!chain||roundOverride===undefined||Number(roundOverride)===7,'Le scénario Maillon faible utilise un cycle de six et une manche finale.');
assert.ok(!bingo||roundOverride===undefined||Number(roundOverride)===40,'Le Bingo QCM utilise exactement 40 tirages.');
const reconnectOverride=process.env.DECLIC_LOAD_RECONNECTS;
const reconnectBatch=reconnectOverride===undefined?1:Number(reconnectOverride);
assert.ok(Number.isInteger(reconnectBatch)&&reconnectBatch>=1&&reconnectBatch<=300,
 'DECLIC_LOAD_RECONNECTS doit être compris entre 1 et 300.');
const quantile=(samples,p)=>samples.toSorted((a,b)=>a-b)[Math.ceil(samples.length*p)-1];
const rounded=n=>Math.round(n*10)/10;
const song={id:'charge',kind:'question',universe:'music',prompt:'Quel instrument ?',answer:'Piano',options:['Piano','Guitare'],points:100,duration:30};

for(const n of requested.length?requested:levels){
 const compactAnswer=!timeline&&(!selectionField||survival||alpine)&&process.env.DECLIC_LOAD_LEGACY!=='1';
 let alpineCorrect;
 let alpineTeams;
 const rounds=bingo?40:alpineAttack?4:chain||alpine?7:roundOverride===undefined?(timeline||survival?10:n===300?15:3):Number(roundOverride);
 const isSpectator=(index,playerIndex)=>survival&&index>=2&&playerIndex%2===1||chain&&index===6&&playerIndex===1;
 const survivalStatus=(index,playerIndex)=>{
  if(playerIndex%2&&index<2)return index===0?'lost':'eliminated';
  if(playerIndex!==0&&index>=rounds-2)return index===rounds-2?'lost':'eliminated';
  return 'safe';
 };
 const competitiveIndices=index=>Array.from({length:n},(_,i)=>i).filter(i=>!isSpectator(index,i));
 const checkRoundResults=(round,index,joins)=>{
  const indices=competitiveIndices(index);
  assert.deepEqual(new Set(round.results.map(row=>row.id)),new Set(indices.map(i=>joins[i].id)));
  assert.equal(round.results.length,indices.length);
  const correct=alpine?alpineCorrect:survival?indices.filter(i=>survivalStatus(index,i)==='safe').length:Math.ceil(n/2);
  assert.equal(round.results.filter(row=>row.result.correct).length,correct);
  if(survival){
   const outcomes=new Map(round.survivalRound.outcomes.map(row=>[row.id,row.status]));
   assert.equal(outcomes.size,indices.length);
   for(const i of indices)assert.equal(outcomes.get(joins[i].id),survivalStatus(index,i));
  }
 };
 const questions=Array.from({length:rounds},(_,index)=>{
  const title='Titre '+(index+1);
  const optionArtwork=['a','b','c','d'].map(letter=>'https://cover.dzcdn.net/charge-'+index+'-'+letter);
  if(alpine)return {...song,id:'charge-'+index,kind:'audio',title,artist:'Studio',target:'title',
   prompt:'Quel titre ?',answer:title,options:[title,'Guitare','Flûte','Orgue']};
  if(covers)return {...song,id:'charge-'+index,kind:'audio',title,artist:'Studio',target:'coverChoice',
   prompt:'Quelle pochette ?',answer:'A',options:['A','B','C','D'],optionArtwork,artwork:optionArtwork[0]};
  if(coversQuiz)return {...song,id:'charge-'+index,kind:'audio',title,artist:'Studio',year:1990+index,
   target:'coversQuiz',prompt:'Qui interprète cette version ?',answer:'Studio',options:['Studio','Guitare','Flûte','Orgue']};
  return {...song,id:'charge-'+index,...(bingo?{kind:'audio',title,artist:'Artiste '+(index+1),
   target:'title',prompt:'Quel titre ?',answer:title,options:[title,'Guitare','Flûte','Orgue']}:{}),
   ...(timeline?{kind:'audio',title,artist:'Studio',year:1961+index,target:'timeline',answer:title,options:[title,'Autre titre']}:{})};
 });
 const data=await mkdtemp(join(tmpdir(),'declic-charge-'));
 const app=createLocalServer({worker:runtime.default,PartyRoom:runtime.PartyRoom,MusicLibrary:runtime.MusicLibrary},data);
 const delay=monitorEventLoopDelay({resolution:10});
 try{
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const origin='http://127.0.0.1:'+app.server.address().port;
  const sockets=[];
  const clients=[];
  let bytes=0;
  let unexpectedDisconnects=0;
  const expectedCloses=new Set();
  const errors=[];
  async function api(path,method,data){
   const res=await fetch(origin+path,{method,headers:{origin,authorization,'content-type':'application/json'},body:data&&JSON.stringify(data)});
   assert.equal(res.status,200,await res.clone().text());
   return res.json();
  }
  function connect(code){
   return new Promise((resolve,reject)=>{
    const ws=new WebSocket(origin.replace('http','ws')+'/api/rooms/'+code,{origin});
    sockets.push(ws);
    const queue=[];
    const watchers=new Set();
    const client={
     async disconnect(){
      expectedCloses.add(ws);
      const closed=once(ws,'close');
      ws.close();
      await closed;
     },
     clear:()=>{queue.length=0;},
     send:message=>ws.send(JSON.stringify(message)),
     take(test,timeout=30000){
      const found=queue.findIndex(test);
      if(found>=0)return Promise.resolve(queue.splice(found,1)[0]);
      return new Promise((done,fail)=>{
       const watcher={test,resolve:message=>{clearTimeout(timer);watchers.delete(watcher);done(message);}};
       const timer=setTimeout(()=>{watchers.delete(watcher);fail(Error('État attendu absent pour '+n+' joueurs, messages en attente : '+queue.length));},timeout);
       watchers.add(watcher);
      });
     }
    };
    ws.addEventListener('open',()=>resolve(client),{once:true});
    ws.on('error',error=>{errors.push(error.message);reject(error);});
    ws.once('close',()=>{if(!expectedCloses.has(ws))unexpectedDisconnects++;});
    ws.addEventListener('message',event=>{
     bytes+=Buffer.byteLength(event.data);
     const message=JSON.parse(event.data);
     if(message.type==='error')errors.push(message.message);
     const watcher=[...watchers].find(item=>item.test(message));
     if(watcher)watcher.resolve(message);
     else if(message.type==='session'||message.type==='received'||message.type==='round-answer'||message.type==='mountain-answer'||message.state){
      if(queue.length>=16)queue.shift();
      queue.push(message);
     }
    });
   });
  }
  const {active:{code,token}}=await api('/api/evening','POST',{expected:null,id:crypto.randomUUID()});
  const [host,tv]=await Promise.all([connect(code),connect(code)]);
  host.send({type:'host',token});tv.send({type:'tv'});
  await Promise.all([host.take(m=>m.state?.phase==='lobby'),tv.take(m=>m.state?.phase==='lobby')]);
  delay.enable();
  let started=performance.now();
  clients.push(...await Promise.all(Array.from({length:n},()=>connect(code))));
  const joins=await Promise.all(clients.map(async(client,index)=>{
   client.send({type:'join',name:'Joueur '+(index+1),avatar:index%40,compactAnswer});
   const {id,token}=await client.take(m=>m.type==='session');
   return {id,token,ms:performance.now()-started};
  }));
  assert.equal(new Set(joins.map(j=>j.id)).size,n);
  await tv.take(m=>m.state?.teams.length===n);
  await api('/api/rooms','POST',{...(alpine?{mountain:{levels:6,bonuses:alpineAttack},showAnimations:false}:{}),room:code,token,questions,input:'qcm',musicGame:gameId,settings:bingo?{bingo:true,bingoQcm:true}:timeline?{timelineMode,timelineAnchor}:survival?{survival:true,survivalLives:2,survivalSuddenDeath:true}:chain?{chain:true,chainCycle:6}:{}});
  if(alpine){
   const count=alpineAttack?3:2;
   host.send({type:'teams-config',count});
   host.send({type:'teams-mode',mode:'auto'});
   host.send({type:'teams-shuffle'});
   await host.take(m=>m.teamPlan?.groups.length===count&&m.teamPlan.groups.every(group=>group.members.length>0));
  }
  let nextQuestionId;
  const eveningStart=performance.now();
  const cpuStart=process.cpuUsage();
  const rssStart=process.memoryUsage().rss;
  let memory=rssStart;
  const memorySamples=[];
  const acknowledgements=[];
  const sync=[];
  const tvStarts=[], tvReveals=[];
  const reconnects=[];
  let voteMs;
  let voteCount;
  const sampler=setInterval(()=>{memory=Math.max(memory,process.memoryUsage().rss);},50);
  sampler.unref();
  delay.reset();
  try{
   for(const [index,question] of questions.entries()){
    for(const client of [host,tv,...clients])client.clear();
    const startCommand=performance.now();
    host.send({type:'play',questionId:nextQuestionId});
    const isRound=phase=>m=>m.state?.phase===phase&&m.state.index===index;
    const {state}=await tv.take(isRound('playing'));
    tvStarts.push(performance.now()-startCommand);
    assert.equal(state.question.answer,undefined);
    const playing=await Promise.all(clients.map(client=>client.take(isRound('playing'))));
    const alpineWinners=new Set();
    if(alpine){
     alpineTeams??=state.mountain.teams.map(team=>team.id);
     const [first,second]=state.mountain.teams;
     assert.deepEqual([first.position,second.position],[0,index]);
     assert.ok(playing.every(({state:personal})=>alpineTeams.includes(personal.mountain.team)));
     const middle=alpineAttack?playing.findIndex(({state:personal})=>personal.mountain.team===alpineTeams[2]):-1;
     for(const [i,{state:personal}] of playing.entries()){
      if(personal.mountain.team===alpineTeams[0]||i===middle)alpineWinners.add(i);
     }
     alpineCorrect=alpineWinners.size;
    }
    if(bingo&&index===0)assert.ok(playing.every(({state:personal})=>personal.bingoCard?.card.length===16));
    const questionId=state.question.id;
    assert.ok(Date.now()<state.endAt);
    await sleep(Math.max(0,state.startAt-Date.now())+35);

    const answerFor=playerIndex=>{
     const slots=playing[playerIndex].state.timelineSlots;
     if(timeline){
      assert.ok(slots.length>=2);
      return String(playerIndex%2?slots[0]:slots.at(-1));
     }
     if(alpine)return alpineWinners.has(playerIndex)?question.answer:state.question.options.find(option=>option!==question.answer);
     if(chain&&isSpectator(index,playerIndex))return question.answer;
     if(survival)return isSpectator(index,playerIndex)||survivalStatus(index,playerIndex)==='safe'?question.answer:'Guitare';
     return playerIndex%2?(covers?'B':'Guitare'):question.answer;
    };
    const checkSelection=(me,answer)=>{
     assert.equal(me.attempts,1);
     if(selectionField)assert.equal(me[selectionField],answer);
     else assert.equal(me.selectedChoice,timeline?undefined:answer);
     assert.equal(me.correct,undefined);
    };
    async function reconnectPlayers(){
     if(index%3!==1)return;
     const reconnectAt=performance.now();
     const indices=Array.from({length:Math.min(reconnectBatch,n)},(_,i)=>(i+index-1)%n);
     await Promise.all(indices.map(playerIndex=>clients[playerIndex].disconnect()));
     await Promise.all(indices.map(async playerIndex=>{
      const client=await connect(code);
      clients[playerIndex]=client;
      client.send({type:'join',token:joins[playerIndex].token,compactAnswer});
      const session=await client.take(m=>m.type==='session');
      assert.equal(session.id,joins[playerIndex].id);
      const resumed=(await client.take(isRound('playing'))).state;
      assert.equal(resumed.endAt,state.endAt);
      if(timeline){
       assert.deepEqual(resumed.timelineSlots,playing[playerIndex].state.timelineSlots);
       assert.deepEqual(resumed.timelineCards,playing[playerIndex].state.timelineCards);
      }
      if(alpine){
       assert.deepEqual(resumed.mountain.teams,state.mountain.teams);
       assert.equal(resumed.mountain.team,playing[playerIndex].state.mountain.team);
      }
      if(selectionField){
       assert.equal(resumed.question.answer,undefined);
       checkSelection(resumed.me,answerFor(playerIndex));
       if(survival&&isSpectator(index,playerIndex))assert.equal(resumed.spectatorPoints,(index-2)*song.points);
      }
      reconnects.push(performance.now()-reconnectAt);
     }));
    }

    if(!selectionField)await reconnectPlayers();
    const expectedAnswers=competitiveIndices(index).length;
    started=performance.now();
    const alpineHostAnswer=alpine?new Map():null;
    const alpineHostSync=alpine?host.take(m=>{
     if(m.type!=='mountain-answer'||m.questionId!==questionId)return false;
     alpineHostAnswer.set(m.revision,performance.now()-started);
     return alpineHostAnswer.size===n;
    }):null;
    const alpineSync=alpine?(async()=>{
     const complete=await tv.take(m=>m.type==='mountain-answer'&&m.questionId===questionId&&m.count===n);
     const elapsed=performance.now()-started;
     await alpineHostSync;
     assert.ok(alpineHostAnswer.has(complete.revision));
     return {regie:alpineHostAnswer.get(complete.revision),tv:elapsed};
    })():null;
    const results=await Promise.all([
     ...clients.map(async (client,playerIndex)=>{
      const answer=answerFor(playerIndex);
      client.send({type:'answer',questionId,answer});
      const reply=await client.take(m=>m.type==='received');
      assert.equal(reply.accepted,true);
      acknowledgements.push(performance.now()-started);
      if(compactAnswer||bingo||timeline||selectionField){
       const response=await client.take(m=>compactAnswer
        ?m.type==='round-answer'&&m.questionId===questionId
        :isRound('playing')(m)&&m.state.me?.attempts===1);
       if(!compactAnswer)assert.equal(response.state.question.answer,undefined);
       checkSelection(compactAnswer?response.me:response.state.me,answer);
      }
     }),
     ...(alpine?[]:[host,tv]).map(async observer=>{
      const {state:live}=await observer.take(m=>isRound('playing')(m)&&(m.state.answered?.length??Object.keys(m.state.answers||{}).length)===expectedAnswers);
      return {elapsed:performance.now()-started,revision:live.revision};
     })
    ]);
    if(alpine)sync.push(await alpineSync);
    else{
     const [regie,television]=results.slice(-2);
     assert.equal(regie.revision,television.revision);
     sync.push({regie:regie.elapsed,tv:television.elapsed});
    }
    if(selectionField)await reconnectPlayers();
    const revealCommand=performance.now();
    host.send({type:'reveal'});
    const {state:result}=await tv.take(isRound('reveal'));
    tvReveals.push(performance.now()-revealCommand);
    if(selectionField)assert.equal(result.question.answer,question.answer);
    assert.equal(result.history.at(-1).index,index);
    checkRoundResults(result.history.at(-1),index,joins);
    if(alpine){
     const [first,second]=result.mountain.teams;
     assert.deepEqual([first.position,second.position],[0,index+1]);
     assert.equal(result.mountain.loser,second.id);
     const fallen=!alpineAttack&&index===rounds-1;
     assert.equal(second.eliminated,fallen);
     assert.equal(result.mountain.winner,fallen?first.id:null);
     if(alpineAttack)assert.equal(result.mountain.teams[2].position,0);
    }
    if(survival){
     const players=new Map(result.teams.map(team=>[team.id,team]));
     for(const [i,{id}] of joins.entries()){
      const lives=i%2?Math.max(1-index,0):i===0?2:Math.min(2,rounds-index-1);
      const player=players.get(id);
      assert.equal(player.lives,lives);
      assert.equal(player.eliminated,lives===0);
     }
     assert.equal(result.survivalWinner,index===rounds-1?joins[0].id:undefined);
    }
    if(timeline&&timelineMode==='collective'){
     assert.equal(result.timelineCards.at(-1).id,question.id);
     assert.equal(result.collectivePlacements[index+1],Math.ceil(n/2));
     assert.equal(Object.values(result.collectivePlacements).reduce((total,count)=>total+count,0),n);
    }
    if(bingo){
     const {state:verdict}=await host.take(isRound('reveal'));
     for(const player of verdict.teams){
      const onCard=player.bingo.card.some(entry=>entry.id===question.id);
      assert.equal(player.bingo.marked.includes(question.id),onCard);
      if(index+1===rounds)assert.equal(player.bingo.marked.length,16);
     }
    }
    if(chain&&index===0){
     clients[0].send({type:'chain-bank',questionId});
     const {state:banked}=await clients[0].take(m=>isRound('reveal')(m)&&m.state.chainBanked===80);
     assert.equal(banked.chainUnbanked,0);
     assert.equal(banked.teams.find(team=>team.id===joins[0].id).score,80);
    }
    if(chain&&index===5){
     assert.equal(result.chainVoting,true);
     const voteStarted=performance.now();
     const candidate=i=>joins[i===1?0:1].id;
     const confirmations=clients.map((client,i)=>client.take(m=>isRound('reveal')(m)&&m.state.chainMyVote===candidate(i)));
     for(const [i,client] of clients.entries())client.send({type:'chain-vote',questionId,candidate:candidate(i)});
     const observerVotes=[host,tv].map(observer=>observer.take(m=>isRound('reveal')(m)&&
      (m.state.chainVoteCount??Object.keys(m.state.chainVote||{}).length)===n));
     const [votes]=await Promise.all([Promise.all(observerVotes),Promise.all(confirmations)]);
     assert.equal(votes[0].state.revision,votes[1].state.revision);
     assert.equal(votes[1].state.chainMyVote,undefined);
     voteMs=rounded(performance.now()-voteStarted);
     await clients[0].disconnect();
     clients[0]=await connect(code);
     clients[0].send({type:'join',token:joins[0].token,compactAnswer});
     assert.equal((await clients[0].take(m=>m.type==='session')).id,joins[0].id);
     assert.equal((await clients[0].take(isRound('reveal'))).state.chainMyVote,candidate(0));
     host.send({type:'next',closeVote:true});
     const {state:elimination}=await tv.take(m=>isRound('reveal')(m)&&m.state.chainResult);
     assert.deepEqual(elimination.chainResult,{eliminated:joins[1].id,votes:n,reason:'eliminated'});
    }
    if(alpineAttack&&index===rounds-1){
     const [beneficiary,loser,target]=alpineTeams;
     assert.equal(result.mountain.beneficiary,beneficiary);
     host.send({type:'next'});
     const {state:voting}=await tv.take(m=>isRound('reveal')(m)&&m.state.mountain.phase==='vote');
     const members=playing.flatMap(({state:personal},i)=>personal.mountain.team===beneficiary?[i]:[]);
     voteCount=members.length;
     const outsider=playing.findIndex(({state:personal})=>personal.mountain.team!==beneficiary);
     clients[outsider].clear();
     clients[outsider].send({type:'ty-vote',questionId,value:loser});
     const untouched=await clients[outsider].take(m=>m.state?.mountain?.phase==='vote');
     assert.equal(untouched.state.mountain.voted,false);
     assert.equal(untouched.state.mountain.voteCount,0);

     const voteStarted=performance.now();
     const confirmations=members.map(async i=>{
      clients[i].send({type:'ty-vote',questionId,value:target});
      return clients[i].take(m=>m.state?.mountain?.phase==='vote'&&m.state.mountain.voted);
     });
     const runningTally=observer=>observer.take(m=>m.state?.mountain?.phase==='vote'&&m.state.mountain.voteCount===voteCount);
     const [hostTally,tvTally]=await Promise.all([runningTally(host),runningTally(tv),...confirmations]);
     voteMs=rounded(performance.now()-voteStarted);
     assert.equal(hostTally.state.revision,tvTally.state.revision);
     assert.equal(hostTally.state.mountain.tallies[target],voteCount);
     assert.equal(hostTally.state.mountain.tallies[loser],0);

     const voter=members[0];
     await clients[voter].disconnect();
     clients[voter]=await connect(code);
     clients[voter].send({type:'join',token:joins[voter].token,compactAnswer});
     assert.equal((await clients[voter].take(m=>m.type==='session')).id,joins[voter].id);
     const resumed=await clients[voter].take(m=>m.state?.mountain?.phase==='vote');
     assert.equal(resumed.state.mountain.voted,true);
     assert.equal(resumed.state.nextAt,voting.nextAt);
     clients[voter].send({type:'ty-vote',questionId,value:loser});
     const duplicate=await clients[voter].take(m=>m.state?.mountain?.phase==='vote');
     assert.equal(duplicate.state.revision,resumed.state.revision);

     const {state:attacked}=await tv.take(m=>m.state?.mountain?.phase==='attack');
     assert.equal(attacked.mountain.target,target);
     assert.deepEqual(attacked.mountain.teams.map(team=>team.position),[0,4,1]);
     host.send({type:'stop'});
    }else host.send({type:'next'});
    const advanced=await tv.take(m=>m.state?.phase===(index+1===rounds?'finished':'ready'));
    nextQuestionId=alpine?advanced.state.question?.id:undefined;
    if(timeline&&timelineMode==='individual'&&index+1===rounds){
     const playerVerdicts=await Promise.all(clients.map(client=>client.take(message=>message.state?.phase==='finished')));
     for(const [playerIndex,{state:personal}] of playerVerdicts.entries()){
      assert.equal(personal.timelineCards.length,playerIndex%2?1:rounds+1);
      assert.equal(personal.timelineReview.length,rounds+1);
      assert.equal(personal.timelineResult.correct,playerIndex%2?0:rounds);
     }
    }
    memorySamples.push(rounded(process.memoryUsage().rss/2**20));
    if(process.env.DECLIC_LOAD_PROGRESS==='1')console.error(gameId+' · '+n+' joueurs · '+(index+1)+'/'+rounds);
    if(index+1<rounds)await sleep(1500);
   }
  }finally{clearInterval(sampler);}
  const cpu=process.cpuUsage(cpuStart);
  const rssEnd=process.memoryUsage().rss;
  memory=Math.max(memory,rssEnd);
  assert.equal(unexpectedDisconnects,0);
  assert.deepEqual(errors,[]);
  const roundDuration=performance.now()-eveningStart;
  // Closing a finished evening can legitimately close the connected sockets.
  for(const ws of sockets)expectedCloses.add(ws);
  const archiveStarted=performance.now();
  await api('/api/evening','DELETE',{expected:code});
  const {archive}=await api('/api/evening?archive='+encodeURIComponent(code),'GET');
  const played=archive.games.find(entry=>entry.game===gameId);
  assert.equal(archive.participants.length,n);
  assert.equal(played.roundsPlayed,rounds);
  assert.equal(played.rounds.length,rounds);
  for(const [index,round] of played.rounds.entries())checkRoundResults(round,index,joins);
  if(survival){
   const archived=new Map(played.participants.map(row=>[row.id,row]));
   for(const [i,{id}] of joins.entries()){
    if(i%2){
     const {score,spectatorPoints}=archived.get(id);
     assert.equal(score,0);
     assert.equal(spectatorPoints,(rounds-2)*song.points);
    }
   }
  }
  if(alpine){
   assert.equal(played.status,'finished');
   assert.equal(played.teams.find(team=>team.id===alpineTeams[0]).position,0);
   assert.equal(played.teams.find(team=>team.id===alpineTeams[1]).position,alpineAttack?4:7);
   assert.equal(played.teams.find(team=>team.id===alpineTeams[1]).eliminated,!alpineAttack);
   if(alpineAttack)assert.equal(played.teams.find(team=>team.id===alpineTeams[2]).position,1);
  }
  if(chain){
   const eliminated=played.participants.find(row=>row.id===joins[1].id);
   assert.equal(eliminated.eliminated,true);
   assert.equal(eliminated.score,0);
   assert.equal(eliminated.spectatorPoints,80);
   assert.equal(played.participants.find(row=>row.id===joins[0].id).score,710);
  }
  const archiveMs=performance.now()-archiveStarted;
  const percentiles=samples=>Object.fromEntries([50,95,99].map(p=>['p'+p,rounded(quantile(samples,p/100))]));
  console.log(JSON.stringify({jeu:gameId,...(chain||alpineAttack?{voteMs,voteCount}:{}),...(timeline?{modeFrise:timelineMode}:{}),joueurs:n,manches:rounds,dureeS:rounded(roundDuration/1000),inscrits:joins.length,confirmations:acknowledgements.length,
   inscriptionP95Ms:rounded(quantile(joins.map(j=>j.ms),.95)),reponseP50Ms:rounded(quantile(acknowledgements,.5)),
   reponseP95Ms:rounded(quantile(acknowledgements,.95)),reponseP99Ms:rounded(quantile(acknowledgements,.99)),reponseMaxMs:rounded(Math.max(...acknowledgements)),
   tvPhaseMs:{depart:percentiles(tvStarts),reponses:percentiles(sync.map(sample=>sample.tv)),verdict:percentiles(tvReveals)},
   regieSyncMaxMs:rounded(Math.max(...sync.map(sample=>sample.regie))),tvSyncMaxMs:rounded(Math.max(...sync.map(sample=>sample.tv))),
   reconnexions:reconnects.length,reconnexionsParRafale:Math.min(reconnectBatch,n),reconnexionMaxMs:rounded(Math.max(...reconnects)),erreurs:errors.length,deconnexionsInattendues:unexpectedDisconnects,
   archiveMs:rounded(archiveMs),cpuMs:rounded((cpu.user+cpu.system)/1000),rssDebutMio:rounded(rssStart/2**20),rssPicMio:rounded(memory/2**20),rssFinMio:rounded(rssEnd/2**20),
   rssApresMancheMio:memorySamples,jitterP95Ms:rounded(delay.percentile(95)/1e6),mebibytes:rounded(bytes/2**20)}));
  for(const ws of sockets){
   expectedCloses.add(ws);
   ws.close();
  }
 }finally{
  delay.disable();
  await app.close();
  await rm(data,{recursive:true,force:true});
 }
}
