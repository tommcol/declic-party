// Navigation only: never mutate a game, room, participants or accumulated scores.
export function gameStatus(game){
 if(!game)return 'empty';
 const phase=game.tyrolien?.phase||game.phase;
 if(phase==='finished')return 'finished';
 if(game.tyrolien||game.mountain||game.questions?.length||game.question||game.total>0)return 'active';
 return 'empty';
}
export function hostBack(view,step,session){
 if(view==='history')return {view:'studio',step};
 if(view==='setup'){
  const previous={cast:'music',music:'rules',rules:'game'}[step];
  if(previous)return {view:'setup',step:previous,preview:true};
 }
 if(view==='salon')return {view:'home',step};
 return {view:session?'salon':'home',step};
}
export function liveGameWarning(game){
 const phase=game?.tyrolien?.phase||game?.phase;
 return ['playing','buzzed','listen','answer','vote'].includes(phase)||phase==='reveal'&&!!game?.nextAt||phase==='ready'&&!!game?.settings?.autoHost;
}
export function afterGameState(view,game){
 return view==='studio'&&game?.event?.type==='salon'&&gameStatus(game)==='empty'?'salon':view;
}

// The authoritative state and the actual socket handshake must both be ready.
export function roundStartKey(game,room){
 return JSON.stringify([room,game?.gameId,game?.index,game?.question?.id||game?.questions?.[game?.index]?.id]);
}
export function hostAutoStartAllowed(game,{room,connected,synced,audioUnlocked,attempted}={}){
 return Boolean(game?.phase==='ready'&&(game.mountain||game.settings?.autoHost||game.hostPlayer)&&
  connected&&(game.mode!=='phone'||synced)&&audioUnlocked&&attempted!==roundStartKey(game,room));
}

export function nextRoundStartKey(game,room){
 if(game?.phase!=='reveal'||game.chainVote||game.survivalWinner||game.mountain?.winner||!game.questions?.[game.index+1])return null;
 if(game.mountain&&(game.mountain.phase==='vote'||game.mountain.phase==='result'&&game.mountain.beneficiary))return null;
 return roundStartKey({...game,question:undefined,index:game.index+1},room);
}

// A saved evening alone does not mean the host is using the live control room.
export function isEveningRegieView(view,catalogReturn=''){
 return ['studio','setup','salon','history'].includes(view)||view==='catalog'&&!catalogReturn;
}
