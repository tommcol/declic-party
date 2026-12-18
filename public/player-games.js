import {createDeferredModule} from './deferred-module.js';

export function createPlayerGames(){
 return {
  survival:createDeferredModule(()=>import('./player-survival.js')),
  timeline:createDeferredModule(()=>import('./player-timeline.js')),
  bingo:createDeferredModule(()=>import('./player-bingo.js')),
  battle:createDeferredModule(()=>import('./player-battle.js')),
  vinyl:createDeferredModule(()=>import('./player-vinyl.js'))
 };
}
export function previewViewKey(id){
 return ({survival:'survival',timeline:'timeline',bingo:'bingo',coversQuiz:'battle',soundtrack:'battle',covers:'vinyl'})[id]||null;
}
export function playerViewKey(game,q){
 if(!game)return null;
 if(game.settings?.survival)return 'survival';
 if(game.timelineMode)return 'timeline';
 if(game.settings?.bingo)return 'bingo';
 if(['ready','playing','paused','reveal'].includes(game.phase)){
  if(['coversQuiz','soundtrack'].includes(q?.target))return 'battle';
  if(q?.target==='coverChoice')return 'vinyl';
 }
 return null;
}
