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
