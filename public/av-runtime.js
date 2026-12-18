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
  this.makeImage=makeImage;this.limit=limit;this.parallel=parallel;this.pending=new Map();this.seen=new Set();this.queue=[];this.cancel=new Map();
 }
 prepare(urls){
  this.queue=[...new Set(urls.filter(url=>typeof url==='string'&&/^(https?:\/\/|\/(?!\/))/.test(url)))].slice(0,this.limit).filter(url=>!this.seen.has(url)&&!this.pending.has(url));
  this.pump();
 }
 pump(){
  while(this.pending.size<this.parallel&&this.queue.length){
   const url=this.queue.shift(),img=this.makeImage();
   this.pending.set(url,img);
   const finish=(cancelled=false)=>{
    if(this.pending.get(url)!==img)return;
    clearTimeout(timer);img.onload=img.onerror=null;this.pending.delete(url);this.cancel.delete(url);
    if(cancelled){img.removeAttribute?.('src');}else this.seen.add(url);while(this.seen.size>this.limit*4)this.seen.delete(this.seen.values().next().value);
    this.pump();
   };
   const timer=setTimeout(()=>finish(true),8000);
   this.cancel.set(url,()=>finish(true));img.onload=img.onerror=()=>finish();img.decoding='async';img.fetchPriority='low';img.src=url;
  }
 }
 clear(){this.queue=[];for(const cancel of [...this.cancel.values()])cancel();this.seen.clear();}
}
export function questionVisuals(q){return q?[q.artwork,q.workPoster,q.imageUrl,q.otherArtwork,...(Array.isArray(q.optionArtwork)?q.optionArtwork:[])]:[];}

// Suppress a duplicate button/transport delivery, not distinct effects.
export class CueGate{
 constructor(windowMs=240){this.windowMs=windowMs;this.last=new Map();}
 accept(key,now=performance.now()){
  const previous=this.last.get(key);if(previous!==undefined&&now-previous<this.windowMs)return false;
  this.last.set(key,now);while(this.last.size>32)this.last.delete(this.last.keys().next().value);return true;
 }
 clear(){this.last.clear();}
}

// Only the authoritative public state and fixed scenery are supplied on a remote TV.
// Never derive URLs from private host question arrays or send future answer-specific media.
const stageArts=Object.freeze({
 studio:'/jeux-plateaux.webp',disco:'/jeux-plateaux.webp',chronology:'/jeux-plateaux.webp',
 cinema:'/jeux-plateaux.webp',duel:'/grand-soir-univers.webp',gallery:'/grand-soir-univers.webp',
 arena:'/grand-soir-univers.webp',chain:'/grand-soir-univers.webp','alpine-preview':'/tyrolien-plateau.webp',
 plateau:'/grand-soir-salon.webp'
});
export function publicStageVisuals(game,scene){
 const q=game?.question;
 return [stageArts[scene||'alpine-preview'],...questionVisuals(q)].filter(Boolean);
}

// Bounded FIFO: no avalanche of cartoucheur fetch/decode operations during a show.
export class EffectQueue{
 constructor(parallel=2,maxWaiting=4){this.parallel=parallel;this.maxWaiting=maxWaiting;this.active=0;this.waiting=[];}
 run(task,signal){
  if(signal?.aborted)return Promise.resolve();
  if(this.active>=this.parallel&&this.waiting.length>=this.maxWaiting)return Promise.reject(Error('Trop de sons en préparation. Réessayez.'));
  return new Promise((resolve,reject)=>{
   const item={task,signal,resolve,reject};
   item.cancel=()=>{const i=this.waiting.indexOf(item);if(i!==-1){this.waiting.splice(i,1);resolve();}};
   this.waiting.push(item);signal?.addEventListener('abort',item.cancel,{once:true});this.pump();
  });
 }
 pump(){
  while(this.active<this.parallel&&this.waiting.length){
   const item=this.waiting.shift();item.signal?.removeEventListener('abort',item.cancel);
   if(item.signal?.aborted){item.resolve();continue;}
   this.active++;
   Promise.resolve().then(()=>item.signal?.aborted?undefined:item.task()).then(item.resolve,item.reject).finally(()=>{this.active--;this.pump();});
  }
 }
}

// Measures actual submitted stage frames, not monitor refresh or GPU completion.
// No per-frame DOM writes; discard gaps while hidden/recovering.
export class StageFrameMeter{
 constructor(windowMs=2000){this.windowMs=windowMs;this.reset();}
 reset(){this.start=null;this.last=null;this.intervals=[];}
 frame(now){
  if(!Number.isFinite(now))return null;
  if(this.last!==null&&(now<=this.last||now-this.last>500))this.reset();
  if(this.start===null)this.start=now;
  if(this.last!==null)this.intervals.push(now-this.last);
  this.last=now;
  const duration=now-this.start;if(duration<this.windowMs)return null;
  const times=[...this.intervals].sort((a,b)=>a-b);
  const fps=Math.round(times.length*1000/duration*10)/10;
  const p95=Math.round((times[Math.max(0,Math.ceil(times.length*.95)-1)]||0)*10)/10;
  this.reset();this.start=this.last=now;
  return {fps,p95};
 }
}

// Local audio owner must renew its lease. A disposed tab cannot retain the mix.
export class AudioLease{
 constructor(timeout=12000){this.timeout=timeout;this.owner=null;this.at=0;}
 claim(owner,now=performance.now()){this.owner=owner||null;this.at=now;}
 renew(owner,now=performance.now()){if(!owner||owner!==this.owner)return false;this.at=now;return true;}
 expired(now=performance.now()){return Boolean(this.owner&&now-this.at>this.timeout);}
 release(owner){if(owner!==this.owner)return false;this.owner=null;this.at=0;return true;}
}
