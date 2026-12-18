import test from 'node:test';
import assert from 'node:assert/strict';
import {CINEMA_WORLDS} from '../public/show-cinema.js';
import {PresentationRecovery} from '../public/av-runtime.js';

// Exercise the real render loop and its cleanup, using deterministic Canvas2D
// and requestAnimationFrame doubles. This is not a GPU or a browser benchmark.
test('Trois heures de jeu simulées : transitions, qualité, récupération et aucun RAF orphelin',async t=>{
 let now=0,counter=0,draws=0;
 const frames=new Map(),listeners=new Map(),mediaListeners=new Set();
 const media={matches:false,addEventListener(_,fn){mediaListeners.add(fn);},removeEventListener(_,fn){mediaListeners.delete(fn);}};
 const gradient={addColorStop(){}};
 const context=()=>new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,fill:()=>draws++,
  stroke:()=>draws++,measureText:()=>({width:30}),setLineDash(){}},{get(o,k){return o[k]??(()=>{});}});
 const makeNode=()=>({dataset:{},children:[],hidden:false,isConnected:true,
  classList:{contains:()=>false},addEventListener(){},getContext(type){return type==='2d'?context():null;},
  append(node){node.parentElement=this;node.isConnected=true;this.children.push(node);},
  insertBefore(node,other){node.parentElement=this;node.isConnected=true;this.children.splice(this.children.indexOf(other),0,node);},
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.isConnected=false;}});
 const doc={hidden:false,createElement:()=>makeNode(),
  addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn);}};
 const old={document:globalThis.document,matchMedia:globalThis.matchMedia,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 Object.assign(globalThis,{document:doc,matchMedia:()=>media,requestAnimationFrame:fn=>{frames.set(++counter,fn);return counter;},cancelAnimationFrame:id=>frames.delete(id)});
 t.after(()=>Object.assign(globalThis,old));
 t.mock.method(performance,'now',()=>now);
 const {updateStageMotion}=await import('../public/show-motion.js?av-lifecycle-test');
 const {triggerStageEvent}=await import('../public/show-events.js');
 const backdrop=makeNode(),recovery=new PresentationRecovery();
 const advance=ms=>{now+=ms;const callbacks=[...frames];frames.clear();for(const [,fn] of callbacks)fn(now);};
 const fireVisibility=()=>{for(const fn of listeners.get('visibilitychange')||[])fn();};
 const scenes=Object.keys(CINEMA_WORLDS);
 const start=performance.now();
 for(let i=0;i<180;i++){
  const scene=scenes[i%scenes.length],quality=['light','standard','spectacular'][i%3];
  const game={gameId:'g'+Math.floor(i/10),index:i,question:{id:'q'+i},phase:'playing',teams:[],startAt:now,endAt:now+30000};
  updateStageMotion(backdrop,scene,game,now,false,quality);
  // 60 virtual seconds per round; draw several representative points.
  for(let f=0;f<3;f++)advance(16.7);
  advance(24500);
  const reveal={...game,phase:'reveal'};
  updateStageMotion(backdrop,scene,reveal,now,false,quality);
  triggerStageEvent(backdrop,scene,'applause',quality,null,0,true);
  advance(100);assert.ok(frames.size<=2);
  assert.ok(backdrop.children.length<=4);
  recovery.recover(reveal);
  updateStageMotion(backdrop,scene,reveal,now,false,quality,null,recovery.silent(reveal));
  assert.equal(backdrop.children.find(n=>n.className==='show-event-plane').hidden,true);
  doc.hidden=true;fireVisibility();assert.equal(frames.size,0);
  advance(35400);doc.hidden=false;fireVisibility();
  assert.ok(frames.size<=1);
  updateStageMotion(backdrop,scene,reveal,now,true,quality);assert.equal(frames.size,0);
  assert.equal(listeners.get('visibilitychange')?.size||0,0);
  assert.equal(mediaListeners.size,0);
 }
 assert.ok(now-start>=3*60*60*1000-1000);
 assert.ok(draws>1000);
 assert.equal(frames.size,0);
});
