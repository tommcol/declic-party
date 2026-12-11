import {mascotIndex} from './tyrolien-ui.js';

const START=2400;
const END=8100;
const attempted=new WeakSet();
const reducedMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
let active;
let engine;

export function alpineShotCue(game,now){
 const mountain=game?.mountain;
 if(game?.phase!=='reveal'||!mountain?.showStartedAt||mountain.phase!=='result')return null;
 const team=mountain.teams?.find(item=>item.id===mountain.loser);
 if(!team)return null;
 const kind=team.eliminated?'fall':'climb';
 const {levels,showStartedAt,showUntil}=mountain;
 if(!Number.isInteger(levels)||levels<5||levels>9||!Number.isInteger(team.position))return null;
 const from=kind==='fall'?levels:team.position-1;
 if(from<0||kind==='climb'&&from>=levels)return null;
 const start=showStartedAt+START,end=Math.min(showStartedAt+END,showUntil||Infinity);
 if(now>=end||end<=start)return null;
 return {kind,from,levels,start,end,index:mascotIndex(team,mountain.teams),color:team.color};
}

function stop(shot){
 if(active!==shot)return;
 active=null;
 cancelAnimationFrame(shot.frame);
 shot.renderer?.close();
}

export function syncAlpineShot(root,game,{enabled,now}){
 enabled=enabled&&!reducedMotion?.matches;
 const map=enabled&&root.querySelector('.ty-live-map:has(.ty-cinema)');
 if(active&&active.map!==map)stop(active);
 // Fetch the renderer during the question so the suspense window is available for setup.
 if(enabled&&game?.mountain&&game.phase==='playing')loadEngine().catch(()=>{});
 if(!map)return;
 const cue=alpineShotCue(game,now());
 if(!cue||attempted.has(map))return;
 attempted.add(map);
 const shot={map};
 active=shot;
 loadEngine().then(module=>{
  if(active!==shot||!map.isConnected||now()>=cue.end)return stop(shot);
  shot.renderer=module.createAlpineShot(map,cue,()=>stop(shot));
  const draw=()=>{
   const at=now();
   if(!map.isConnected||at>=cue.end||reducedMotion?.matches)return stop(shot);
   try{
    if(at>=cue.start)shot.renderer.draw(at-cue.start,cue.end-at);
    shot.frame=requestAnimationFrame(draw);
   }catch{stop(shot);}
  };
  draw();
 }).catch(()=>stop(shot));
}

function loadEngine(){
 return engine??=import('./tyrolien-tv-renderer.js').catch(error=>{engine=null;throw error;});
}
