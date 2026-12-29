import {StageFrameMeter} from './av-runtime.js';
import {GRAPHICS_LEVELS,graphicsLevel,createCinemaRenderer,stageSignals,eventSignature} from './show-cinema.js';
import {triggerStageEvent,stopStageEvent,clockStageCue} from './show-events.js';
import {drawStageProps} from './show-props.js';
// Fixed 16:9 staging, driven by the public game state. Drawn behind live UI.
const W=1920,H=1080,TAU=Math.PI*2;
const units=new WeakMap();
const reduce=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>1-(1-clamp(n))**3;
const wave=(t,i=0)=>Math.sin(t+i);
const palettes={
 plateau:['#e9c58b','#7bb8d1'],
 studio:['#ffce87','#75d9ef'],disco:['#ffd087','#ff8aa2'],chronology:['#dfb776','#a2e8db'],
 duel:['#ffaa68','#82dfff'],cinema:['#ffd89c','#c44c4c'],gallery:['#ffa873','#9beacf'],
 arena:['#ffac72','#f6705c'],chain:['#ffad6e','#b9d1e5'],'alpine-preview':['#d0f0ff','#f9d197']
};

function path(c,points,color){
 c.beginPath();
 points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.closePath();c.fillStyle=color;c.fill();
}
function bar(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function line(c,x,y,toX,toY,color,width=2){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(toX,toY);c.stroke();
}
function arc(c,x,y,r,start,end,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,start,end);c.stroke();
}
function glow(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,'#0000');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function beam(c,x,y,tx,ty,width,color){
 const g=c.createLinearGradient(x,y,tx,ty);
 g.addColorStop(0,color+'c4');g.addColorStop(1,color+'00');
 path(c,[[x-9,y],[x+9,y],[tx+width,ty],[tx-width,ty]],g);
}
function strip(c,x,y,w,h,color){
 bar(c,x,y,w,h,'#17121be0');
 for(let i=8;i<h-13;i+=35){
  bar(c,x+8,y+i,10,15,color+'ac');
  bar(c,x+w-18,y+i,10,15,color+'ac');
 }
}
function ring(c,x,y,r,color,width=3){arc(c,x,y,r,0,TAU,color,width);}
function soundDisc(c,x,y,t,a,b){
 ring(c,x,y,128,a+'a5',4);
 for(let i=1;i<=5;i++)ring(c,x,y,26+i*17,a+'43',2);
 arc(c,x,y,110,t,t+1.5,b+'c4',7);
 ring(c,x,y,21,b+'8a',6);
}

const scenes={
 plateau(c,{a,b,t,k}){for(let i=0;i<4;i++)beam(c,170+i*525,0,960+Math.sin(t*.6+i)*680,840,180,i%2?a:b);if(k)glow(c,960,250,450,a+'44');},
 studio(c,{a,b,t,k,share}){
  for(let i=0;i<5;i++){
   const x=75+i*440;
   beam(c,x,0,x+(960-x)*(.22+.68*k)+wave(t*.72,i)*240*(1-k),790,205,i%2?b:a);
  }
  for(let i=0;i<28;i++){
   const x=160+i*59;
   const lit=i<Math.ceil(28*share);
   bar(c,x,921+24*Math.sin(i/28*Math.PI),38,7,lit?a+'cf':b+'28');
  }
  if(k) glow(c,960,173,375,a+'50');
 },
 disco(c,{a,b,t,k}){
  for(let i=0;i<29;i++){
   const angle=i*2.39+t*.55,r=210+i%9*104;
   const x=960+r*Math.cos(angle),y=440+r*.51*Math.sin(angle);
   const s=6+i%4*4;
   path(c,[[x-s,y],[x,y-s*.6],[x+s,y],[x,y+s*.6]],(i%2?a:b)+'92');
  }
  for(let y=0;y<5;y++)for(let x=0;x<13;x++){
   const spread=49+y*15,px=960+(x-6)*spread*1.7,py=764+y*56;
   const alpha=(wave(t*2-x*.62-y*.8)+k)>.53?'89':'2b';
   path(c,[[px,py],[px+spread,py],[px+spread+8,py+27],[px-8,py+27]],(y%2?b:a)+alpha);
  }
 },
 chronology(c,{a,b,t,k}){
  for(let i=0;i<6;i++){
   const u=(i/6+t*(.21+k*.14))%1,w=247+u*790,h=128+u*427;
   const col=(i%2?a:b)+(u>.59?'a0':'32');
   line(c,960-w,530-h,960+w,530-h,col,3);
   line(c,960-w,530-h,960-w,530+h,col,4);
   line(c,960+w,530-h,960+w,530+h,col,4);
  }
  line(c,170,913,1750,913,b+'96',4);
  for(let i=0;i<20;i++)bar(c,155+i*84,895-i%4*5,4,36+i%4*10,i%4?a+'54':a+'a2');
  if(k){
   for(const direction of [-1,1])path(c,[[960+direction*480*(1-k),870],[960+direction*(480*(1-k)+24),900],[960+direction*(480*(1-k)+55),871]],a+'e0');
  }
 },
 duel(c,{a,b,t,k,alternate}){
  const shift=alternate?-210:210;
  const seam=960+shift*k+wave(t*.51)*85;
  path(c,[[0,0],[seam-185,0],[seam+185,1080],[0,1080]],a+'24');
  path(c,[[seam-185,0],[W,0],[W,H],[seam+185,H]],b+'25');
  line(c,seam-185,0,seam+185,H,(alternate?b:a)+'90',3+6*k);
  for(const [side,x] of [[0,192],[1,1728]]){
   soundDisc(c,x,626,t*(side?-1:1)*1.8,a,b);
   beam(c,x,90,x+(side?-1:1)*190,875,135,(side?b:a));
  }
 },
 cinema(c,{a,b,t,k,intro}){
  const opening=intro?ease(intro*1.55):1;
  for(let side=0;side<2;side++)for(let fold=0;fold<12;fold++){
   const x=side?W-fold*51+350*opening:-50+fold*51-350*opening;
   const g=c.createLinearGradient(x,0,x+62,0);
   g.addColorStop(0,'#2c111b');g.addColorStop(.47,b+'b9');g.addColorStop(1,'#271018');
   bar(c,x,0,63,H,g);
  }
  beam(c,1712,128,1000+wave(t*.55)*258,775,330,a);
  strip(c,96,59+t*40%34,79,876,a);
  strip(c,1749,47+t*53%34,79,876,a);
  if(k)glow(c,1515,228,210,a+'50');
 },
 gallery(c,{a,b,t,k}){
  for(let side=0;side<2;side++){
   const x=side?1730:190;
   soundDisc(c,x,624,t*1.4,a,b);
   line(c,x+(side?-117:117),419,x+(side?-117:117),515,b+'c4',8);
   line(c,x+(side?-117:117),515,x+(side?-20:20)*(1-k),598,a+'c9',8);
   for(let i=0;i<4;i++){
    const y=212+i*151+wave(t*.72,i)*21,px=x+wave(t*.56,i)*82;
    const w=104*(.12+.88*Math.abs(wave(t*.7,i*.78)));
    path(c,[[px-w,y],[px+w,y-31],[px+w,y+58],[px-w,y+88]],(i%2?a:b)+'68');
    line(c,px-w,y,px+w,y-31,a+'82',3);
   }
  }
 },
 arena(c,{a,b,t,k}){
  for(let i=0;i<6;i++){
   const r=425+i*93-74*k;
   const start=t*.24+i*.61;
   arc(c,960,543,r,start,start+1.72,(i%2?a:b)+'9d',3);
   arc(c,960,543,r,start+Math.PI,start+Math.PI+1.72,a+'78',3);
  }
  for(let side=0;side<2;side++)for(let i=0;i<11;i++){
   const x=(side?1440:95)+i*31;
   const y=927-(i*87+t*(77+i*3))%560;
   line(c,x,y,x+13,y+23,(side?a:b)+'9b',2);
  }
 },
 chain(c,{a,b,t,k}){
  for(let side=0;side<2;side++)for(let i=0;i<7;i++){
   c.save();c.translate(side?1715:205,81+i*147+wave(t*1.1,i)*13);
   c.rotate((i%2?.28:-.28)+wave(t*.9,i)*.09);
   c.strokeStyle=(i%2?a:b)+'a2';c.lineWidth=9;
   c.beginPath();c.ellipse(0,0,47+k*9,67,0,0,TAU);c.stroke();
   c.restore();
  }
  glow(c,210,981,260,a+'61');glow(c,1715,981,260,a+'61');
  for(let i=0;i<19;i++){
   const y=968-(i*71+t*147)%290,x=(i%2?1550:95)+i*37%230;
   line(c,x,y,x+6,y+14,a+'bf',2);
  }
 },
 'alpine-preview'(c,{a,b,t,k}){
  for(let i=0;i<48;i++){
   const x=(i*397+t*(38+k*61+i%5*11))%W,y=(i*257+t*(27+i%8*8))%H;
   line(c,x,y,x+7+k*13,y+4,a+'a3',1+i%3);
  }
  for(let i=0;i<4;i++)glow(c,285+i*450+wave(t*.29,i)*180,275+i*92,230,a+'35');
  if(k)glow(c,960,264,510,b+'33');
 }
};

function opening(c,scene,p,a,b){
 const lift=ease(p);
 const opacity=1-lift;
 const tone=scene==='cinema'?b:a;
 c.save();c.globalAlpha=opacity*.75;
 if(scene==='cinema'||scene==='chain'||scene==='arena'){
  const depth=420*(1-lift),step=scene==='chain'?34:0;
  path(c,[[0,0],[depth+step,0],[depth,1080],[0,1080]],'#0b0b13');
  path(c,[[W,0],[W-depth-step,0],[W-depth,1080],[W,1080]],'#0b0b13');
  line(c,depth+step,0,depth,H,tone,7);
  line(c,W-depth-step,0,W-depth,H,tone,7);
 }else if(scene==='studio'||scene==='duel'){
  const runway=420+lift*1230;
  path(c,[[runway-430,0],[runway-370,0],[runway+40,H],[runway-20,H]],tone+'97');
  path(c,[[W-runway+430,0],[W-runway+370,0],[W-runway-40,H],[W-runway+20,H]],b+'84');
 }else if(scene==='chronology'||scene==='gallery'){
  const r=90+lift*1000;
  for(let i=0;i<3;i++)ring(c,960,540,r+i*37,i%2?b:a,6-i);
 }else{
  const spread=115+lift*950;
  for(let i=0;i<8;i++){
   const x=960+(i%2?-1:1)*spread, y=145+i*113;
   path(c,[[x-92,y],[x,y-38],[x+92,y],[x,y+38]],(i%2?a:b)+'92');
  }
 }
 c.restore();
}

function snapshot(scene,game,now,silent){
 const phase=game?.phase||'lobby';
 const preview=game?.showPreview?.stage;
 const mountain=game?.tyrolien||game?.mountain;
 const revealed=phase==='reveal'||mountain?.phase==='result';
 const active=phase==='playing';
 const until=Number.isFinite(game?.endAt)&&game.endAt>0?game.endAt:Infinity;
 const before=Number.isFinite(game?.startAt)?game.startAt:0;
 const total=game?.teams?.filter(team=>!team.eliminated).length||0;
 const replies=game?.bingoAnswered??game?.audienceAnswered??game?.answered?.length??Object.keys(game?.answers||{}).length;
 return {
  scene,phase,active,revealed,until,before,now,silent,sampled:performance.now(),event:eventSignature(scene,game),
  share:clamp(replies/(total||1)),
  alternate:Boolean(game?.question?.version==='cover'||game?.index%2),
  introKey:['rules','world','cast'].includes(preview)?scene+':'+preview:null,
  roundKey:JSON.stringify([scene,game?.gameId,game?.index,game?.question?.id,mountain?.round]),
 };
}

export function updateStageMotion(backdrop,scene,game,now,reduced,quality='spectacular',sound=null,silent=false){
 if(!backdrop)return;
 let unit=units.get(backdrop);
 const enabled=Object.hasOwn(scenes,scene)&&!reduced&&!reduce?.matches&&!backdrop.hidden;
 if(!enabled){
  delete backdrop.dataset.artworkLive;delete backdrop.dataset.propsWorld;delete backdrop.dataset.clockCue;delete backdrop.dataset.renderFps;delete backdrop.dataset.renderP95;
  if(unit){unit.unlisten?.();unit.unlisten=null;cancelAnimationFrame(unit.frame);unit.frame=0;unit.canvas.hidden=true;if(unit.gpuCanvas)unit.gpuCanvas.hidden=true;if(unit.propsCanvas)unit.propsCanvas.hidden=true;unit.current=null;unit.gpu?.dispose();unit.gpu=null;unit.gpuCanvas?.remove();unit.gpuCanvas=null;unit.level=null;}
  stopStageEvent(backdrop);
  return;
 }
 if(!unit){
  const canvas=document.createElement('canvas');
  canvas.className='show-motion-plane';canvas.width=960;canvas.height=540;
  const context=canvas.getContext('2d');
  if(!context)return;
  unit={canvas,context,frame:0,last:0,opened:0,verdict:0,meter:new StageFrameMeter()};
  units.set(backdrop,unit);backdrop.append(canvas);
  const props=document.createElement('canvas');props.className='show-props-plane';props.hidden=true;
  const propsContext=props.getContext('2d');
  if(propsContext){unit.propsCanvas=props;unit.propsContext=propsContext;unit.lastProps=0;backdrop.append(props);}
 }
 if(!unit.unlisten){
  const resume=()=>{
   if(!unit.current||!unit.canvas.isConnected){unit.unlisten?.();unit.unlisten=null;return;}
   if(document.hidden||reduce?.matches){cancelAnimationFrame(unit.frame);unit.frame=0;unit.meter.reset();delete backdrop.dataset.renderFps;delete backdrop.dataset.renderP95;stopStageEvent(backdrop);return;}
   if(!unit.frame){unit.last=0;unit.lastDraw=0;unit.frame=requestAnimationFrame(time=>paint(unit,time));}
  };
  document.addEventListener('visibilitychange',resume);
  reduce?.addEventListener?.('change',resume);
  unit.unlisten=()=>{document.removeEventListener('visibilitychange',resume);reduce?.removeEventListener?.('change',resume);};
 }
 const level=graphicsLevel(quality),profile=GRAPHICS_LEVELS[level];
 if(unit.level!==level){
  unit.level=level;unit.profile=profile;unit.canvas.width=profile.gpu?Math.min(profile.width,1280):profile.width;unit.canvas.height=Math.round(unit.canvas.width*9/16);
  if(!profile.gpu&&unit.gpuCanvas){unit.gpu?.dispose();unit.gpu=null;unit.gpuCanvas.remove();unit.gpuCanvas=null;}
  if(profile.gpu&&!unit.gpuCanvas){
   const canvas=document.createElement('canvas');canvas.className='show-cinema-plane';canvas.hidden=true;backdrop.insertBefore(canvas,unit.canvas);
   unit.gpuCanvas=canvas;unit.gpu=createCinemaRenderer(canvas);
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();unit.gpu=null;canvas.hidden=true;delete backdrop.dataset.artworkLive;backdrop.dataset.renderer='canvas2d';});
   canvas.addEventListener('webglcontextrestored',()=>{if(unit.gpuCanvas===canvas&&unit.profile?.gpu)unit.gpu=createCinemaRenderer(canvas);});
  }
  if(unit.gpuCanvas){unit.gpuCanvas.width=profile.width;unit.gpuCanvas.height=profile.height;}
  if(unit.propsCanvas){unit.propsCanvas.width=Math.min(profile.width,1280);unit.propsCanvas.height=Math.round(unit.propsCanvas.width*9/16);}
  unit.meter.reset();delete backdrop.dataset.renderFps;delete backdrop.dataset.renderP95;unit.lastProps=0;unit.slowFrames=0;unit.fastFrames=0;unit.last=0;unit.lastDraw=0;
 }
 backdrop.dataset.quality=level;backdrop.dataset.renderer=profile.gpu&&unit.gpu?'webgl':'canvas2d';
 if(!unit.gpu&&profile.gpu&&unit.canvas.width>1280){unit.canvas.width=1280;unit.canvas.height=720;}
 const old=unit.current;
 const next=snapshot(scene,game,now,silent);
 if(next.roundKey!==old?.roundKey||next.phase!==old?.phase){unit.clockKey=null;delete backdrop.dataset.clockCue;}
 if(old?.scene!==scene||!profile.gpu)delete backdrop.dataset.artworkLive;
 if(old?.scene!==scene){delete backdrop.dataset.propsWorld;unit.lastProps=0;if(unit.propsCanvas)unit.propsCanvas.hidden=true;}
 const stamp=next.sampled;
 if(!old||old.scene!==scene||next.introKey&&old.introKey!==next.introKey)unit.opened=silent?stamp-2500:stamp;
 if(silent){unit.verdict=0;if(!old?.silent)stopStageEvent(backdrop);}
 else if(next.event.key!==old?.event.key&& !['idle','listen'].includes(next.event.kind)){unit.verdict=stamp;triggerStageEvent(backdrop,scene,next.event.kind,level,next.event.key);}
 else if(['idle','listen'].includes(next.event.kind)){unit.verdict=0;if(old&&old.event.kind!==next.event.kind)stopStageEvent(backdrop);}
 if(!silent&&(!old||old.scene!==scene||next.introKey&&old.introKey!==next.introKey)&&['idle','listen'].includes(next.event.kind))triggerStageEvent(backdrop,scene,'opening',level,'opening:'+scene+':'+stamp);
 backdrop.dataset.stageEvent=next.event.kind;
 unit.current=next;unit.sound=typeof sound==='function'?sound:null;
 unit.canvas.dataset.world=scene;
 unit.canvas.hidden=false;
 if(unit.gpuCanvas)unit.gpuCanvas.hidden=!profile.gpu||!unit.gpu;
 if(!unit.frame&&!document.hidden)unit.frame=requestAnimationFrame(time=>paint(unit,time));
}

function paint(unit,time){
 unit.frame=0;
 const state=unit.current;
 if(!state||!unit.canvas.isConnected){unit.unlisten?.();unit.unlisten=null;unit.gpu?.dispose();unit.gpu=null;unit.canvas.hidden=true;if(unit.gpuCanvas)unit.gpuCanvas.hidden=true;if(unit.propsCanvas)unit.propsCanvas.hidden=true;return;}
 if(reduce?.matches||document.hidden){unit.canvas.hidden=true;if(unit.gpuCanvas)unit.gpuCanvas.hidden=true;if(unit.propsCanvas)unit.propsCanvas.hidden=true;return;}
 unit.canvas.hidden=false;
 if(time-unit.last>=1000/unit.profile.fps-1){
  const interval=unit.lastDraw?time-unit.lastDraw:0;unit.lastDraw=time;
  if(unit.profile.gpu&&unit.gpu&&interval>0&&interval<250){
   unit.slowFrames=interval>1000/unit.profile.fps*1.6?(unit.slowFrames||0)+1:Math.max(0,(unit.slowFrames||0)-1);
   if(unit.slowFrames>=36&&unit.gpuCanvas.width>960){
    const w=Math.max(960,Math.floor(unit.gpuCanvas.width*.8/16)*16);unit.gpuCanvas.width=w;unit.gpuCanvas.height=w*9/16;unit.slowFrames=0;
   }
  }
  const framePeriod=1000/unit.profile.fps;
  unit.last=time-Math.max(0,Math.min(framePeriod,time-unit.last-framePeriod));
  const {context:c}=unit,[a,b]=palettes[state.scene];
  const elapsed=(time-unit.opened)/1000;
  const sinceVerdict=unit.verdict?(time-unit.verdict)/1000:10;
  const clock=state.now+time-state.sampled;
  const clockCue=clockStageCue(state,clock);
  if(clockCue&&!state.silent){
   const key=state.roundKey+':clock:'+clockCue+':'+state.until;
   if(unit.clockKey!==key){
    const backdrop=unit.canvas.parentElement;
    unit.clockKey=key;
    backdrop.dataset.clockCue=clockCue;
    const cueStart=clockCue==='closed'?state.until:Math.max(state.before,state.until-5000);
    triggerStageEvent(backdrop,state.scene,clockCue,unit.level,key,clock-cueStart);
   }
  }else if(unit.clockKey){unit.clockKey=null;delete unit.canvas.parentElement.dataset.clockCue;}
  const deadline=state.active&&clock>=state.before&&clock<state.until?1-clamp((state.until-clock)/4800):0;
  const intro=elapsed<1.6?Math.max(.001,elapsed/1.6):0;
  const impact=sinceVerdict<1.6?Math.sin(Math.PI*clamp(sinceVerdict/.24)/2)*(1-clamp(sinceVerdict/1.6))**1.5:0;
  // Quiet during listening, stronger for the opening, close and reveal.
  const k=Math.max(impact,deadline*.54,intro?Math.sin(intro*Math.PI)*.82:0);
  const signals=stageSignals(state,clock,elapsed,sinceVerdict,elapsed);
  if(unit.sound&&state.active){const audio=unit.sound();signals.energy=clamp(.24+audio*.9);}
  if(unit.gpuCanvas){
   let drawn=false;
   if(unit.profile.gpu&&unit.gpu)try{drawn=unit.gpu.draw({scene:state.scene,time:elapsed,a,b,signals,artwork:true,quiet:state.active});}catch{unit.gpu?.dispose();unit.gpu=null;}
   const backdrop=unit.canvas.parentElement;
   if(drawn&&unit.gpu.artworkReady){if(backdrop.dataset.artworkLive!=='true')backdrop.dataset.artworkLive='true';}else if(backdrop.dataset.artworkLive)delete backdrop.dataset.artworkLive;
   if(unit.gpuCanvas.hidden===drawn)unit.gpuCanvas.hidden=!drawn;
   const renderer=drawn?'webgl':'canvas2d',width=String(drawn?unit.gpuCanvas.width:unit.canvas.width);
   if(backdrop.dataset.renderer!==renderer)backdrop.dataset.renderer=renderer;
   if(backdrop.dataset.renderWidth!==width)backdrop.dataset.renderWidth=width;
  }
  c.setTransform(unit.canvas.width/W,0,0,unit.canvas.height/H,0,0);c.clearRect(0,0,W,H);
  c.globalAlpha=(unit.gpuCanvas&&!unit.gpuCanvas.hidden?.34:.64)+k*.24;
  scenes[state.scene](c,{...state,a,b,k:Math.max(k,signals.energy*.25),intro,t:Math.max(0,elapsed)});
  c.globalAlpha=1;
  const propsArgs={scene:state.scene,time:elapsed,signals,a,b,quality:unit.level,kind:state.event.kind};
  if(unit.propsContext){
   const interval=1000/(unit.level==='light'?20:unit.level==='standard'?24:30);
   if(!unit.lastProps||time-unit.lastProps>=interval-1){
    const pc=unit.propsContext,canvas=unit.propsCanvas;
    pc.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);pc.clearRect(0,0,W,H);
    drawStageProps(pc,propsArgs);unit.lastProps=time;canvas.hidden=false;
    canvas.dataset.world=state.scene;canvas.dataset.kind=state.event.kind;
    unit.canvas.parentElement.dataset.propsWorld=state.scene;
   }
  }else{drawStageProps(c,propsArgs);unit.canvas.parentElement.dataset.propsWorld=state.scene;}
  if(intro)opening(c,state.scene,intro,a,b);
  const metrics=unit.meter.frame(time);
  if(metrics){const data=unit.canvas.parentElement.dataset;data.renderFps=String(metrics.fps);data.renderP95=String(metrics.p95);}
 }
 unit.frame=requestAnimationFrame(next=>paint(unit,next));
}
