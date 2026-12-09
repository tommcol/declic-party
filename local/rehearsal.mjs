import {WebSocket} from 'ws';
import {publicGame,bingoQuestionId,isOutOfCompetition,rehearsalAnswerKey} from '../public/engine.js';

export const rehearsalSizes=[1,2,3,10,20,30,50,100,200,300];
export function soloBotDecision(questionId,index,step=0){
 let h=2166136261;
 for(const c of String(questionId)+':'+index+':'+step)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
 return {absent:h%20===0,correct:h%100<58+index%3*8,delay:900+(h>>>8)%2400};
}

export function rehearsalPlayers(storage){
 const sessions=new Map();

 function clear(code){
  const session=sessions.get(code);
  if(!session)return;
  sessions.delete(code);
  for(const timer of session.timers)clearTimeout(timer);
  for(const player of session.players)player.socket?.close();
 }

 function join(origin,code,player){
  const socket=player.socket=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>fail(Error(player.name+' n’a pas rejoint la répétition.')),10000);
   function fail(error){
    clearTimeout(timeout);
    socket.close();
    reject(error);
   }
   socket.on('error',fail);
   socket.once('open',()=>socket.send(JSON.stringify({
    type:'join',name:player.token?undefined:player.name,avatar:player.avatar,token:player.token,compactAnswer:true
   })));
   function receive(raw){
    const message=JSON.parse(raw.toString());
    if(message.type==='error')fail(Error(message.message));
    if(message.type!=='session')return;
    clearTimeout(timeout);
    socket.off('message',receive);
    player.id=message.id;
    player.token=message.token;
    resolve();
   }
   socket.on('message',receive);
  });
 }

 async function start(origin,code,count,saved){
  if(!rehearsalSizes.includes(count))throw Error('Nombre de figurants invalide.');
  if(sessions.has(code))throw Error('Les figurants de cette soirée existent déjà.');
  const players=saved?.players||Array.from({length:count},(_,index)=>({name:`Figurant ${index+1}`,avatar:index%40}));
  const session={players,timers:new Set(),pending:new Set(),wheels:new Set(),reconnecting:false};
  sessions.set(code,session);
  try{
   for(let offset=0;offset<count;offset+=20){
    if(sessions.get(code)!==session)throw Error('La répétition a été interrompue.');
    await Promise.all(players.slice(offset,offset+20).map(player=>join(origin,code,player)));
   }
   for(const player of players)player.socket.once('close',()=>{
    if(!session.reconnecting&&players.every(bot=>bot.socket.readyState===WebSocket.CLOSED))clear(code);
   });
   if(sessions.get(code)!==session)throw Error('La répétition a été interrompue.');
   persist(code,session);
   return {players:players.length};
  }catch(error){
   clear(code);
   throw error;
  }
 }


 function persist(code,session){
  const players=session.players.map(({id,name,avatar,token})=>({id,name,avatar,token}));
  storage.put('active',{code,players});
 }

 function answerAction(room,question,team,correct,partial){
  const questionId=question.id;
  if(room.settings?.bingoQcm&&room.settings?.bingo){return {type:'answer',questionId:bingoQuestionId(room),answer:correct?question.answer:question.options.find(option=>option!==question.answer)};}
  if(room.settings?.bingo){
   const card=team.bingo;
   const song=card?.card.find(row=>!card.marked.includes(row.id)&&(row.id===questionId)===correct);
   return song?{type:'bingo-mark',questionId:bingoQuestionId(room),song:song.id}:null;
  }
  if(room.settings?.timelineMode){
   const {timelineSlots,timelineCards}=publicGame(room,team.id);
   const slot=timelineSlots.find(index=>{
    const previous=timelineCards[index-1]?.year??-Infinity;
    const next=timelineCards[index]?.year??Infinity;
    return (previous<=question.year&&question.year<=next)===correct;
   });
   return slot===undefined?null:{type:'answer',questionId,answer:String(slot)};
  }
  if(room.input==='buzzer')return {type:'buzz',questionId};
  const incorrect=question.options.find(option=>option!==question.answer)||'Réponse de test incorrecte';
  if(room.input==='text'&&question.title&&question.artist&&['title','artist','both','artistTitle'].includes(question.target)){
   return {type:'answer',questionId,title:correct||partial?question.title:incorrect,artist:correct?question.artist:'Artiste incorrect'};
  }
  return {type:'answer',questionId,answer:correct?question.answer:incorrect};
 }

 // A stable, varied simulation: no dependence on client clocks or player scores.
 function answer(session,message,room){
  const {questionId,scenario,listenStep=0}=message;
  const question=room?.questions?.[room.index];
  if(!question||questionId!==question.id||listenStep!==(room.listenStep||0)||room.phase!=='playing'||Date.now()<room.startAt||Date.now()>=room.endAt||
   !['mixed','tie','solo'].includes(scenario))throw Error('Cette manche n’est pas ouverte à la répétition.');
  const answerKey=rehearsalAnswerKey(room);
  if(session.pending.has(answerKey))return;
  session.pending.add(answerKey);
  const teams=new Map(room.teams.map(team=>[team.id,team]));
  for(const [index,player] of session.players.entries()){
   const team=teams.get(player.id);
   const outside=team&&isOutOfCompetition(room,player.id);
   const continues=room.settings?.chain||room.settings?.survival||room.mountain?.separateSpectatorPoints;
   if(!team||outside&&!continues||room.answers?.[player.id]?.attempts||room.spectatorAnswers?.[player.id]?.attempts)continue;
   const decision=soloBotDecision(questionId,index,listenStep);
   if(scenario==='solo'?decision.absent:index%3===2&&!(outside&&scenario==='tie'))continue;
   const correct=scenario==='solo'?decision.correct:scenario==='tie'||index%3===0;
   const action=answerAction(room,question,team,correct,scenario==='mixed'&&index%6===4);
   if(!action)continue;
   const wait=scenario==='solo'?Math.max(30,Math.min(decision.delay,room.endAt-Date.now()-150)):scenario==='tie'?0:90+index*173%(room.settings?.listening==='progressive'?800:1800);
   const timer=setTimeout(()=>{
    session.timers.delete(timer);
    if(player.socket.readyState===WebSocket.OPEN)player.socket.send(JSON.stringify(action));
   },wait);
   session.timers.add(timer);
  }
 }

 return {
  async run(origin,code,message,room){
   if(!message||typeof message!=='object')throw Error('Action de répétition invalide.');
   if(message.type==='start')return start(origin,code,message.count);
   if(message.type==='close'){clear(code);storage.delete('active');return {};}
   if(message.type==='status'&&!sessions.has(code)){
    const saved=storage.get('active');
    if(saved?.code===code)await start(origin,code,saved.players.length,saved);
   }
   const session=sessions.get(code);
   if(message.type==='status')return session?{players:session.players.length,answered:[...session.pending]}:{players:0};
   if(!session)throw Error('Aucun figurant n’est connecté à cette soirée.');
   if(message.type==='answer'){answer(session,message,room);return {};}
   if(message.type==='joker'){
    const questionId=room?.questions?.[room.index]?.id;
    if(!questionId||questionId!==message.questionId||room.phase!=='playing'||Date.now()<room.startAt||Date.now()>=room.endAt)
     throw Error('Le joker ne peut être joué que pendant la manche.');
    const teams=new Map(room.teams.map(team=>[team.id,team]));
    const player=session.players.find(bot=>{
     const team=teams.get(bot.id),prior=room.answers[bot.id],held=team?.joker?.held;
     return bot.socket.readyState===WebSocket.OPEN&&!team?.eliminated&&
      (held==='retry'?prior?.attempts&&!prior.correct:held==='double'&&!prior?.attempts);
    });
    if(!player)throw Error('Aucun figurant ne peut utiliser son joker à cet instant.');
    player.socket.send(JSON.stringify({type:'joker',questionId}));
    return {};
   }
   if(message.type==='game-vote'){
    const questionId=room?.questions?.[room.index]?.id;
    if(!questionId||questionId!==message.questionId||room.phase!=='reveal')throw Error('Ce vote n’est plus ouvert.');
    const mountain=room.mountain;
    const attack=mountain?.phase==='vote'&&Date.now()<room.nextAt;
    if(!attack&&!room.chainVote)throw Error('Ce vote n’est plus ouvert.');
    const key='game:'+rehearsalAnswerKey(room);
    if(session.wheels.has(key))return {};
    session.wheels.add(key);
    const candidates=room.teams.filter(team=>!team.eliminated);
    const attackTarget=attack&&mountain.teams.find(team=>!team.eliminated&&team.id!==mountain.beneficiary);
    for(const player of session.players){
     if(player.socket.readyState!==WebSocket.OPEN)continue;
     if(attack){
      if(attackTarget&&!mountain.votes[player.id]&&mountain.roster.some(member=>member.id===player.id&&member.team===mountain.beneficiary))
       player.socket.send(JSON.stringify({type:'ty-vote',questionId,value:attackTarget.id}));
     }else if(!room.chainVote[player.id]&&candidates.some(team=>team.id===player.id)){
      const candidate=candidates.find(team=>team.id!==player.id);
      if(candidate)player.socket.send(JSON.stringify({type:'chain-vote',questionId,candidate:candidate.id}));
     }
    }
    return {};
   }
   if(message.type==='wheel'){
    const {id,choices,playerId}=message;
    if(typeof id!=='string'||id.length>80)throw Error('Tirage invalide.');
    if(session.wheels.has(id))return {};
    if(Array.isArray(choices)&&choices.length>0&&choices.length<=2&&choices.every(choice=>typeof choice==='string'&&choice.length<=120)){
     session.wheels.add(id);
     for(const [index,player] of session.players.entries()){
      if(player.socket.readyState===WebSocket.OPEN)player.socket.send(JSON.stringify({type:'roulette-vote',id,choice:choices[index%choices.length]}));
     }
    }else{
     const player=session.players.find(actor=>actor.id===playerId);
     if(player?.socket.readyState!==WebSocket.OPEN)throw Error('Le joueur désigné n’est pas un figurant connecté.');
     session.wheels.add(id);
     player.socket.send(JSON.stringify({type:'roulette-stop',id}));
    }
    return {};
   }
   if(message.type==='reconnect'){
    if(session.reconnecting)throw Error('La reconnexion est déjà en cours.');
    session.reconnecting=true;
    try{
     const player=session.players[0];
     const id=player.id;
     if(player.socket.readyState!==WebSocket.CLOSED)await new Promise(resolve=>{
      player.socket.once('close',resolve);
      player.socket.close();
     });
     if(sessions.get(code)!==session)throw Error('La répétition a été interrompue.');
     await join(origin,code,player);
     if(player.id!==id)throw Error('Le figurant a perdu son inscription.');
     return {name:player.name};
    }finally{session.reconnecting=false;}
   }
   throw Error('Action de répétition inconnue.');
  },
  close(){for(const code of sessions.keys())clear(code);}
 };
}
