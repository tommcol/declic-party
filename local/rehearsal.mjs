import {WebSocket} from 'ws';

export const rehearsalSizes=[3,10,20,30,50,100,200,300];

export function rehearsalPlayers(){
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
    type:'join',name:player.name,avatar:player.avatar,token:player.token,compactAnswer:true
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

 async function start(origin,code,count,questions){
  if(!rehearsalSizes.includes(count))throw Error('Nombre de figurants invalide.');
  if(!Array.isArray(questions)||questions.length!==3||questions.some(id=>typeof id!=='string'||id.length>80))throw Error('Manches de répétition invalides.');
  if(sessions.has(code))throw Error('Les figurants de cette soirée existent déjà.');
  const players=Array.from({length:count},(_,index)=>({name:`Figurant ${index+1}`,avatar:index%40}));
  const session={players,questions,timers:new Set(),pending:new Set(),wheels:new Set(),reconnecting:false};
  sessions.set(code,session);
  try{
   for(let offset=0;offset<count;offset+=20){
    if(sessions.get(code)!==session)throw Error('La répétition a été interrompue.');
    await Promise.all(players.slice(offset,offset+20).map(player=>join(origin,code,player)));
   }
   for(const player of players)player.socket.once('close',()=>{
    if(!session.reconnecting&&players.every(bot=>bot.socket.readyState===WebSocket.CLOSED))clear(code);
   });
   return {players:players.length};
  }catch(error){
   clear(code);
   throw error;
  }
 }

 function answer(session,message){
  const {questionId,answer,incorrect,scenario}=message;
  if(typeof questionId!=='string'||typeof answer!=='string'||typeof incorrect!=='string'
   ||!['mixed','tie'].includes(scenario))throw Error('Réponses de répétition invalides.');
  if(!session.questions.includes(questionId))throw Error('Cette manche ne fait pas partie de la répétition.');
  if(session.pending.has(questionId))return;
  session.pending.add(questionId);
  for(const [index,player] of session.players.entries()){
   if(index%3===2)continue;
   const choice=scenario==='tie'||index%3===0?answer:incorrect;
   const wait=scenario==='tie'?0:90+index*173%1800;
   const timer=setTimeout(()=>{
    session.timers.delete(timer);
    if(player.socket.readyState===WebSocket.OPEN)player.socket.send(JSON.stringify({type:'answer',questionId,answer:choice}));
   },wait);
   session.timers.add(timer);
  }
 }

 return {
  async run(origin,code,message){
   if(!message||typeof message!=='object')throw Error('Action de répétition invalide.');
   if(message.type==='start')return start(origin,code,message.count,message.questions);
   if(message.type==='close'){clear(code);return {};}
   const session=sessions.get(code);
   if(message.type==='status')return session?{players:session.players.length,questions:session.questions,answered:[...session.pending]}:{players:0};
   if(!session)throw Error('Aucun figurant n’est connecté à cette soirée.');
   if(message.type==='answer'){answer(session,message);return {};}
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
