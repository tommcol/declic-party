// Local presentation only. Never alters a question, clock, score or server state.
export function presentationKey(game){
 if(!game)return '';
 const mountain=game.mountain||game.tyrolien;
 return JSON.stringify([game.gameId,game.question?.id||game.questions?.[game.index]?.id,game.index,game.phase,mountain?.round,mountain?.phase]);
}

// A reconnect snapshot is a baseline rather than a new show cue.
export class PresentationRecovery{
 recover(game){const phase=game?.mountain?.phase||game?.tyrolien?.phase||game?.phase;this.baseline=['reveal','finished','result','attack'].includes(phase)?presentationKey(game):null;}
 silent(game){const key=presentationKey(game);if(this.baseline===key)return Boolean(key);this.baseline=null;return false;}
}

// Warm at most a handful of public visual resources, never hidden game answers
// on player clients. Images use the browser's normal HTTP cache.
export class VisualWarmup{
 constructor({makeImage=()=>new Image(),limit=6,parallel=2}={}){
  this.makeImage=makeImage;this.limit=limit;this.parallel=parallel;this.pending=new Map();this.seen=new Set();this.queue=[];
 }
 prepare(urls){
  this.queue=[...new Set(urls.filter(url=>typeof url==='string'&&/^(https?:\/\/|\/(?!\/))/.test(url)))].slice(0,this.limit).filter(url=>!this.seen.has(url)&&!this.pending.has(url));
  this.pump();
 }
 pump(){
  while(this.pending.size<this.parallel&&this.queue.length){
   const url=this.queue.shift(),img=this.makeImage();
   this.pending.set(url,img);
   const finish=()=>{
    if(this.pending.get(url)!==img)return;
    clearTimeout(timer);img.onload=img.onerror=null;this.pending.delete(url);
    this.seen.add(url);while(this.seen.size>this.limit*4)this.seen.delete(this.seen.values().next().value);
    this.pump();
   };
   const timer=setTimeout(finish,8000);
   img.onload=img.onerror=finish;img.decoding='async';img.fetchPriority='low';img.src=url;
  }
 }
 clear(){this.queue=[];this.seen.clear();}
}
export function questionVisuals(q){return q?[q.artwork,q.workPoster,q.imageUrl,...(Array.isArray(q.optionArtwork)?q.optionArtwork:[])]:[];}

// Suppress a duplicate button/transport delivery, not distinct effects.
export class CueGate{
 constructor(windowMs=240){this.windowMs=windowMs;this.last=new Map();}
 accept(key,now=performance.now()){
  const previous=this.last.get(key);if(previous!==undefined&&now-previous<this.windowMs)return false;
  this.last.set(key,now);while(this.last.size>32)this.last.delete(this.last.keys().next().value);return true;
 }
 clear(){this.last.clear();}
}
