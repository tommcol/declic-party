import {effectFile} from './show-sound.js';
import {loadArt,paint} from './alpine-scene.js';
import {simulation} from './alpine-demo.js';
import {studios,studioStory,studioFrame} from './studio-scene.js';

const $=s=>document.querySelector(s);
const main=$('main'),canvas=$('canvas'),play=$('#play'),seek=$('input'),menu=$('#chapter'),sound=$('#audio'),full=$('#full');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const count=$('#count'),gallery=$('dialog');
let end,chapters,story,cues,game,art,time=0,playing=false,last=0,frame,hideTimer,revision=0;
for(const [id,[title,venue]] of Object.entries(studios)){
 const link=document.createElement('a');
 link.href='#'+id;
 link.innerHTML='<img alt="" src="'+(id==='tyrolien'?'/motion-studio/media/tyrolien.webp':'/lab/'+id+'-small.webp')+'"><small>'+venue+'</small><strong>'+title+'</strong>';
 $('#studios').append(link);
}
for(let n=2;n<=6;n++)count.add(new Option(n+' équipes',n));
count.value='6';
const clips=new Map(),sources=new Set();
let context;
async function loadSounds(){
 if(!window.AudioContext)return;
 context??=new AudioContext();
 await Promise.all([...new Set(cues.map(c=>c[1]))].map(async name=>{
  if(clips.has(name))return;
  const response=await fetch(name.startsWith('lab/')?'/'+name+'.ogg':'/cartoucheur-audio/'+effectFile(name));
  clips.set(name,await context.decodeAudioData(await response.arrayBuffer()));
 }));
}
function schedule(){
 for(const source of sources)source.stop();
 sources.clear();
 if(!context||!playing||muted)return;
 context.resume().catch(()=>{});
 const now=context.currentTime;
 for(const [at,key,level,rate=1] of cues){
  const buffer=clips.get(key),elapsed=Math.max(0,time-at)*rate;
  if(!buffer||elapsed>=buffer.duration)continue;
  const node=context.createBufferSource(),gain=context.createGain();
  node.buffer=buffer;node.playbackRate.value=rate;gain.gain.value=level;
  node.connect(gain);gain.connect(context.destination);sources.add(node);
  node.onended=()=>{sources.delete(node);node.disconnect();gain.disconnect();};
  node.start(now+Math.max(0,at-time),elapsed);
 }
}
let muted=false;
function draw(){
 if(!art)return;
 const i=chapters.findLastIndex(([start])=>time>=start);
 if(menu.selectedIndex!==i)menu.selectedIndex=i;
 seek.value=time;
 (game==='tyrolien'?paint:studioFrame)(canvas.getContext('2d'),art,story,time,reduced);
}
function tick(now){

 time=Math.min(end,time+Math.max(0,now-last)/1000);
 last=now;
 draw();
 if(time>=end)run(false);else frame=requestAnimationFrame(tick);
}
function reveal(){
 main.classList.remove('hide');clearTimeout(hideTimer);
 if(playing)hideTimer=setTimeout(()=>main.classList.add('hide'),1600);
}
function run(on){
 if(!art)return;
 cancelAnimationFrame(frame);
 playing=on;
 if(on){
  if(time>=end)time=0;
  last=performance.now();frame=requestAnimationFrame(tick);
 }
 schedule();
 play.textContent=on?'Pause':time>=end?'Rejouer':time?'Reprendre':'Lancer la démo';
 reveal();
}
play.onclick=()=>run(!playing);
menu.onchange=()=>{time=Number(menu.value);draw();run(true);};
seek.oninput=()=>{time=Number(seek.value);draw();run(playing&&time<end);};
sound.onclick=()=>{
 muted=!muted;sound.textContent=muted?'Son coupé':'Son activé';
 schedule();
};
const expanded=()=>document.fullscreenElement||main.classList.contains('expand');
function resize(){full.textContent=expanded()?'Réduire':'Plein écran';reveal();}
full.onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen();
 else if(!main.classList.contains('expand')&&main.requestFullscreen){
  try{await main.requestFullscreen();}catch{main.classList.add('expand');}
 }else main.classList.toggle('expand');
 resize();
};
document.onfullscreenchange=resize;
main.onpointermove=main.onfocusin=main.onpointerdown=reveal;
canvas.onclick=()=>expanded()?reveal():run(!playing);
document.onkeydown=e=>{
 if(gallery.open){if(e.key==='ArrowRight')portrait(1);if(e.key==='ArrowLeft')portrait(-1);return;}
 if(e.key==='Escape'){main.classList.remove('expand');resize();}
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();run(!playing);}
};
document.onvisibilitychange=()=>{if(document.hidden)run(false);};

let index=0;
function portrait(delta){
 index=(index+delta+6)%6;
 $('figure img').src=art['lab-'+index].src;
 $('figcaption').textContent=['Les Rouges','Les Bleus','Les Verts','Les Jaunes','Les Violets','Les Oranges'][index];
}
$('#cast').onclick=()=>{run(false);portrait(0);gallery.showModal();};
$('#prev').onclick=()=>portrait(-1);
$('#next').onclick=()=>portrait(1);
$('#close').onclick=()=>gallery.close();
async function openStudio(){
 const token=++revision;
 run(false);gallery.close();main.classList.remove('expand');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 art=null;time=0;game=location.hash.slice(1);
 const valid=Object.hasOwn(studios,game);
 $('#foyer').hidden=valid;main.hidden=!valid;
 $('#back').href=valid?'#':'/';
 $('#back').textContent=valid?'‹ Plateaux':'‹ Accueil';
 $('p').textContent='';
 if(!valid)return;
 const alpine=game==='tyrolien';
 story=alpine?simulation(Number(count.value)):studioStory(game);
 ({end,chapters,cues}=story);
 seek.max=end;seek.value=0;menu.replaceChildren();
 chapters.forEach(([start,title],i)=>menu.add(new Option((i+1)+' · '+title,start)));
 count.hidden=$('#cast').hidden=!alpine;
 menu.disabled=seek.disabled=play.disabled=$('#cast').disabled=true;
 play.textContent='Chargement…';
 canvas.setAttribute('aria-label',studios[game][0]+' · Simulation');
 canvas.getContext('2d').clearRect(0,0,1920,1080);
 try{
  const image=new Image();
  if(!alpine)image.src='/lab/'+game+'.webp';
  const [images]=await Promise.all([alpine?loadArt():image.decode().then(()=>image),loadSounds().catch(()=>{}),document.fonts.load('bold 60px Barlow')]);
  if(token!==revision)return;
  art=images;draw();menu.disabled=seek.disabled=play.disabled=$('#cast').disabled=false;run(false);
 }catch(error){if(token===revision){play.textContent='Indisponible';$('p').textContent='Décor indisponible.';}console.error(error);}
}
count.onchange=openStudio;
window.onhashchange=openStudio;
openStudio();
