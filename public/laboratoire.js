import {alpineFoley,effectFile} from './show-sound.js';
import {loadArt,paint} from './alpine-scene.js';
import {resolveTyrolienRound,resolveTyrolienAttack} from './alpine-rules.js';

const $=s=>document.querySelector(s);
const main=$('main'),canvas=$('canvas'),play=$('#play'),seek=$('input'),menu=$('select'),sound=$('#audio'),full=$('#full');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const end=Number(seek.max);
const chapters=[
 [0,'Ouverture','La dernière équipe monte. Après le sixième palier, c’est la chute !'],
 [5,'Verdict','Les Rouges terminent derniers. Les Bleus décrochent leur quatrième première place de suite.'],
 [8,'Ascension','Les Rouges passent du palier 4 au palier 5.'],
 [13,'Attaque','Les Bleus choisissent les Verts. Ils montent au dernier palier.'],
 [20,'Chute','Les Jaunes terminent derniers au sommet. Ils sont éliminés.'],
 [27,'Duel final','Quelques manches plus tard, seuls les Bleus et les Verts sont encore en jeu.'],
 [34,'Victoire','Les Bleus remportent le Tyrolien !']
];
chapters.forEach(([start,title],i)=>menu.add(new Option((i+1)+' · '+title,start)));

// Fictional answers, three participants per team. Use the same pure rules as the room.
function simulation(){
 let teams=[4,3,5,6].map((position,i)=>({id:String(i),position,streak:i===1?3:0}));
 const roster=teams.flatMap(({id})=>[0,1,2].map(n=>({id:id+'-'+n,team:id,n})));
 const scenes=[];
 function round(start,correct){
  const answers=Object.fromEntries(roster.map(p=>[p.id,{correct:p.n<correct[p.team],elapsed:900+p.n*200}]));
  const result=resolveTyrolienRound(teams,roster,answers,{levels:6,bonuses:true});
  scenes.push({start,teams,target:Number(result.loser),correct});
  teams=result.teams;
  return result;
 }
 const {bonus}=round(8,[0,3,2,1]);
 const vote=resolveTyrolienAttack(teams,bonus,roster,{'1-0':'2','1-1':'2','1-2':'0'},6);
 scenes.push({start:15,teams,target:Number(vote.target)});
 teams=vote.teams;
 round(22,[2,1,3,0]);
 // Skip the intervening rounds for the final duel.
 for(let i=0;i<2;i++)round(Infinity,[0,2,3,0]);
 const final=round(29,[0,3,0,0]);
 return {scenes:scenes.filter(s=>isFinite(s.start)),champion:Number(final.winner)};
}
const story=simulation();
let art,time=0,playing=false,last=0,frame,hideTimer;
const cues=[[.05,'vent',.5],[.45,'cloche',.44],[5,'roulement',.44],[6.5,'impactSoft_medium_003',.45],
 [13,'eclat',.44],[20,'roulement',.43],[27,'roulement',.5],[34,'final',.66],[34.28,'grand-soir-public',.55]];
for(const {start,teams,target} of story.scenes)cues.push(...alpineFoley(teams[target].position===6,start));
const clips=new Map(),sources=new Set();
let context;
async function loadSounds(){
 if(!window.AudioContext)return;
 context=new AudioContext();
 await Promise.all([...new Set(cues.map(c=>c[1]))].map(async name=>{
  const response=await fetch('/cartoucheur-audio/'+effectFile(name));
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
 if(menu.selectedIndex!==i||!time){menu.selectedIndex=i;$('p').textContent=chapters[i][2];}
 seek.value=time;
 paint(canvas.getContext('2d'),art,story,time,reduced);
}
function tick(now){

 time=Math.min(end,time+(now-last)/1000);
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
menu.onchange=()=>{time=Number(menu.value);draw();$('p').textContent=chapters[menu.selectedIndex][2];run(true);};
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
 if(e.key==='Escape'){main.classList.remove('expand');resize();}
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();run(!playing);}
};
document.onvisibilitychange=()=>{if(document.hidden)run(false);};
menu.disabled=seek.disabled=true;
try{
 [art]=await Promise.all([loadArt(),loadSounds().catch(()=>{})]);draw();play.disabled=menu.disabled=seek.disabled=false;run(false);
}catch(error){$('p').textContent='Décor indisponible. Rechargez la page.';console.error(error);}
