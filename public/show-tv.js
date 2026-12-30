let stageMotion,stageMotionLoading;
export function preloadStageMotion(){
 if(!stageMotionLoading)stageMotionLoading=import('./show-motion.js').then(module=>{stageMotion=module.updateStageMotion;}).catch(error=>{stageMotionLoading=null;throw error;});
 return stageMotionLoading;
}
const wantedStage=new WeakMap();
function updateStageMotion(backdrop,...args){
 wantedStage.set(backdrop,args);
 if(stageMotion){stageMotion(backdrop,...args);return;}
 void preloadStageMotion().then(()=>{if(wantedStage.get(backdrop)===args&&backdrop.isConnected)stageMotion(backdrop,...args);}).catch(error=>console.error('Animation TV indisponible',error));
}
import {playWorldTransition,clearWorldTransition} from './show-broadcast.js';
import {stageArts} from './av-runtime.js';
import {updateShowIdentity} from './show-shared.js';
const lobbySnapshots = new WeakMap();

export function updateLobbyArrivals(root, {room, game, reduced, avatarFor, onArrival}) {
  const lobby = game?.phase === 'lobby' && !game.tyrolien && !game.teamPlan?.gather;
  const layer = root.querySelector('.show-arrivals');
  if (!lobby || !layer) {
    lobbySnapshots.delete(root);
    layer?.replaceChildren();
    return;
  }
  const ids = new Set(game.teams.map(team => team.id));
  const previous = lobbySnapshots.get(root);
  const known=previous?.room===room?new Set([...previous.ids,...ids]):ids;
  lobbySnapshots.set(root, {room, ids:known});
  if (!previous || previous.room !== room || reduced) {
    layer.replaceChildren();
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const arrivals = game.teams.filter(team => !previous.ids.has(team.id));
  if (!arrivals.length) return;
  onArrival?.();
  const labels = arrivals.slice(0, 4).map(team => [avatarFor(team), team.name]);
  if (arrivals.length > 4) labels.push(['', '+ ' + (arrivals.length - 4) + ' arrivées']);
  labels.forEach(([avatar, name], index) => {
    while (layer.childElementCount >= 8) layer.firstElementChild.remove();
    const bubble = document.createElement('div');
    bubble.className = 'show-arrival';
    bubble.style.setProperty('--arrival-lane', index);
    if (avatar) {
      const portrait=document.createElement('span');
      portrait.className='show-arrival-portrait';
      portrait.dataset.avatarMotion='arrival';
      portrait.textContent=avatar;
      bubble.append(portrait);
    }
    const nickname=document.createElement('strong');
    nickname.textContent=name;
    bubble.append(nickname);
    layer.append(bubble);
    setTimeout(() => bubble.remove(), 3600);
  });
}

export function showBackdrop() {
  return `<div class="show-backdrop" aria-hidden="true">
    <div class="show-artwork"></div>
    <div class="show-arrivals"></div>
    <div class="show-wash"></div>
    <div class="show-set-motion"></div>
    <div class="show-floor"></div>
    <div class="show-set-piece show-set-piece-left"></div>
    <div class="show-set-piece show-set-piece-right"></div>
    <div class="show-wing show-wing-left"></div>
    <div class="show-wing show-wing-right"></div>
    <div class="show-wall"></div>
    <div class="show-podium"></div>
    <div class="show-beam show-beam-left"></div>
    <div class="show-beam show-beam-right"></div>
  </div>`;
}

export function updateShow(root, {role, game, wheel, ceremony, reduced, quality='spectacular', sound=null, now=Date.now(), silent=false}) {
  const scene=updateShowIdentity(root,{role,game,wheel,ceremony,reduced});
  let backdrop = root.previousElementSibling;
  if (!backdrop?.classList.contains('show-backdrop')) {
    if ((!scene && !game?.tyrolien && !game?.mountain) || role !== 'tv') return;
    root.insertAdjacentHTML('beforebegin', showBackdrop());
    backdrop = root.previousElementSibling;
  }
  const previousScene = backdrop.hasAttribute('data-alpine-motion')?'alpine-preview':backdrop.dataset.showScene;
  const alpine = role === 'tv' && !scene && Boolean(game?.tyrolien || game?.mountain || game?.musicGame === 'tyrolien');
  backdrop.hidden = !scene && !alpine || role !== 'tv';
  backdrop.toggleAttribute('data-alpine-motion',alpine);
  backdrop.dataset.showScene = scene;
  const painting=stageArts[scene];
  if(painting?.startsWith('/lab/')||scene==='alpine-preview'){
   if(backdrop.dataset.illustration!==scene){
    backdrop.dataset.illustration=scene;
    backdrop.style.setProperty('--studio-painting','url("'+painting+'")');
   }
  }else if(backdrop.dataset.illustration){
   delete backdrop.dataset.illustration;
   backdrop.style.removeProperty('--studio-painting');
  }
  backdrop.dataset.showTheme = root.dataset.showTheme;
  backdrop.dataset.showPhase = root.dataset.showPhase;
  backdrop.classList.toggle('show-reduced', reduced);
  updateStageMotion(backdrop,alpine?'alpine-preview':scene,game,now,reduced,quality,sound,silent);
  const nextScene=alpine?'alpine-preview':scene;
  if(reduced||backdrop.hidden||silent)clearWorldTransition(backdrop);
  else if(previousScene!==nextScene)playWorldTransition(backdrop,previousScene,nextScene,reduced);
}

const tvVerdicts = new WeakMap();

function animateBingoPath(grid){
 const cells=[...grid.children];
 const paths=JSON.parse(grid.dataset.bingoPaths);
 const tracks=paths.map(path=>path.map(index=>cells[index]).filter(Boolean));
 for(const [index,track] of tracks.entries()){
  if(track.length<2)continue;
  const [first,last]=[track[0],track.at(-1)];
  const dx=last.offsetLeft-first.offsetLeft,dy=last.offsetTop-first.offsetTop;
  const trace=document.createElement('i');
  trace.className='bingo-tv-trace';
  trace.style.left=(first.offsetLeft+first.offsetWidth/2)+'px';
  trace.style.top=(first.offsetTop+first.offsetHeight/2)+'px';
  trace.style.width=Math.hypot(dx,dy)+'px';
  const rotation='translateY(-50%) rotate('+Math.atan2(dy,dx)+'rad)';
  grid.append(trace);
  const animation=trace.animate([
   {transform:rotation+' scaleX(0)',opacity:0},
   {transform:rotation+' scaleX(1)',opacity:1,offset:.7},
   {transform:rotation+' scaleX(1)',opacity:0}
  ],{duration:570,delay:260+index*180,fill:'backwards',easing:'ease-out'});
  animation.onfinish=()=>trace.remove();
 }
 return 890+Math.max(0,paths.length-1)*180;
}

function openTimelineSlot(root,previous){
 for(const node of root.querySelectorAll('[data-tv-timeline-card]:not(.chronoscope-revealed)')){
  const old=previous.get(node.dataset.tvTimelineCard);
  if(!old)continue;
  const next=node.getBoundingClientRect();
  const scale=next.width/node.offsetWidth||1;
  const dx=(old.left-next.left)/scale,dy=(old.top-next.top)/scale;
  if(Math.abs(dx)+Math.abs(dy)<2)continue;
  node.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],
   {duration:420,easing:'cubic-bezier(.27,.75,.3,1)'});
 }
}

const introKeys=new WeakMap();
export function playTVEntrance(root,game,presentation,reduced=false){
 if(reduced||game?.showAnimations===false||matchMedia('(prefers-reduced-motion: reduce)').matches){introKeys.delete(root);return;}
 const title=root.querySelector('.lobby-tv-title h1,.tv-intro h1,.grand-welcome h1');
 const panel=root.querySelector('.lobby-tv-title,.tv-intro,.grand-welcome');
 if(!title||!panel){introKeys.delete(root);return;}
 const scene=root.dataset.showScene;
 const key=JSON.stringify([scene,presentation?.stage||game?.phase||'welcome',presentation?.game||game?.musicGame,title.textContent]);
 if(introKeys.get(root)===key)return;
 introKeys.set(root,key);
 const entrance={
  plateau:[{opacity:0,transform:'scale(.86) translateY(28px)'},{opacity:1,transform:'none'}],
  studio:[{opacity:.15,clipPath:'inset(0 100% 0 0)',transform:'translateX(-22px)'},{opacity:1,clipPath:'inset(0)',transform:'none'}],
  disco:[{opacity:0,transform:'perspective(900px) rotateX(-35deg) translateY(35px)'},{opacity:1,transform:'none'}],
  chronology:[{opacity:0,transform:'perspective(800px) translateZ(-240px) scale(.8)'},{opacity:1,transform:'none'}],
  duel:[{opacity:0,clipPath:'inset(0 48%)',transform:'skewX(-7deg)'},{opacity:1,clipPath:'inset(0)',transform:'none'}],
  cinema:[{opacity:.1,clipPath:'inset(48% 0)',letterSpacing:'.18em'},{opacity:1,clipPath:'inset(0)',letterSpacing:'normal'}],
  gallery:[{opacity:0,transform:'perspective(950px) rotateY(-46deg)'},{opacity:1,transform:'none'}],
  arena:[{opacity:0,transform:'scale(1.13) translateY(-30px)'},{opacity:1,transform:'none'}],
  chain:[{opacity:0,clipPath:'inset(0 0 95% 0)',transform:'translateY(-32px)'},{opacity:1,clipPath:'inset(0)',transform:'none'}],
  'alpine-preview':[{opacity:0,transform:'translateY(45px) scale(.92)'},{opacity:1,transform:'none'}]
 };
 entrance.laboratory=[{opacity:0,clipPath:'inset(0 50%)',transform:'scale(.96)'},{opacity:1,clipPath:'inset(0)',transform:'none'}];
 const timing={studio:900,disco:720,chronology:1050,duel:680,cinema:1100,gallery:950,arena:780,chain:850,laboratory:520,'alpine-preview':1000};
 const duration=timing[scene]||850;
 title.animate(entrance[scene]||entrance.plateau,{duration,fill:'backwards',easing:'cubic-bezier(.16,.76,.24,1)'});
 for(const [i,node] of [...panel.querySelectorAll('p,.eyebrow,.stage-wave')].entries())node.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:420,delay:Math.min(650,duration*.3+i*85),fill:'backwards',easing:'ease-out'});
 const rules=root.querySelector('.lobby-rule-block');
 if(rules)rules.animate([{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'none'}],{duration:450,delay:360,fill:'backwards',easing:'ease-out'});
}
export function playTVVerdict(root, game, previousTimeline=new Map()) {
 if(!game||game.phase==='lobby')tvVerdicts.delete(root);
 if(!game||game.phase!=='reveal'||game.showAnimations===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const {musicGame,index,gameId}=game;
 const question=game.question||game.questions?.[index];
 const elimination=musicGame==='chain'&&game.chainResult?.eliminated;
 const key=JSON.stringify([gameId,question?.id,index,musicGame,elimination||null]);
 if(tvVerdicts.get(root)===key)return;
 tvVerdicts.set(root,key);

 const enter=(selector,frames,duration,delay=0,stagger=0)=>{
  for(const [position,node] of [...root.querySelectorAll(selector)].entries()){
   node.animate(frames,{duration,delay:delay+stagger*position,fill:'backwards',easing:'cubic-bezier(.18,.74,.28,1)'});
  }
 };
 const up=(distance,scale=1)=>[
  {opacity:0,transform:`translateY(${distance}px) scale(${scale})`},
  {opacity:1,transform:'none'}
 ];
 const bingoMilestone=root.querySelector('.bingo-tv-verdict[data-bingo-milestone]');
 const statisticsAt={blind:850,bingo:bingoMilestone?0:450,coversQuiz:1090,chain:830,survival:950}[musicGame]??260;
 if(!elimination&&!bingoMilestone){
  enter('[data-qcm-verdict="true"] .tv-qcm-card',up(12,.98),320,statisticsAt,70);
  enter('.tv-qcm-meter',[
   {transform:'scaleX(0)'},{transform:'scaleX(1)'}
  ],420,statisticsAt+160,70);
 }
 enter('.common-round-verdict .common-tv-track,.alpine-common-verdict .common-tv-track',up(12),330);
 switch(musicGame){
  case 'blind':
   enter('.blind-choice-breakdown li',up(12,.97),340,450,65);
   enter('.blind-reveal > div:first-child',[
    {opacity:.2,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0)'}
   ],360);
   enter('.blind-reveal > div:nth-child(2)',up(15),370,370);
   enter('.blind-verdict-tv .show-recap,.blind-verdict-tv .show-awards',up(10),320,1210,80);
   enter('.blind-stage .show-round-distinction > span',up(12),340,1260,90);
   break;
  case 'bingo':
   for(const cell of root.querySelectorAll('[data-bingo-line]')){
    const step=Number(cell.dataset.bingoLine);
    const last=cell.hasAttribute('data-bingo-last');
    cell.animate([
     {background:'#25203a',color:'transparent',transform:last?'scale(.76)':'none'},
     {background:'#ffe291',color:'#271530',transform:last?'scale(1.13)':'none',offset:.65},
     {transform:'none'}
    ],{duration:400,delay:last?0:290+step*90,fill:'backwards'});
   }
   const traces=[...root.querySelectorAll('[data-bingo-paths]')].map(animateBingoPath);
   const awardAt=traces.length?Math.max(920,...traces):0;
   enter('.bingo-tv-console',[
    {boxShadow:'0 0 0 #f6b25300'},{boxShadow:'0 0 28px #f6b25399',offset:.4},
    {boxShadow:'0 0 0 #f6b25300'}
   ],580,awardAt-140);
   enter('[data-bingo-award]',up(18,.91),420,awardAt);
   enter('.bingo-verdict-track',up(12),330);
   if(bingoMilestone){
    const statisticsAfter=awardAt+420;
    bingoMilestone.style.setProperty('--qcm-fill-delay',statisticsAfter+'ms');
    enter('.bingo-verdict-statistics',up(10),320,statisticsAfter);
   }
   break;
  case 'timeline':
   openTimelineSlot(root,previousTimeline);
   enter('.chronoscope-verdict-title',up(14),380);
   enter('.chronoscope-verdict-axis',[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],590,140);
   enter('.chronoscope-revealed',[
    {opacity:0,transform:'translateX(-22px) translateY(-57px) rotate(-6deg) scale(.93)'},
    {opacity:1,transform:'translateX(6px) translateY(-17px) rotate(2deg)',offset:.53},
    {transform:'translateY(3px) rotate(-1deg)',offset:.78},
    {transform:'none'}
   ],620,170);
   enter('.chronoscope-placement,.stage-content > h2',up(12),360,760);
   enter('.chronoscope-placement [data-placement-valid]',[
    {opacity:.25,transform:'translateX(-20px)'},{opacity:1,transform:'none'}
   ],360,910,45);
   enter('.chronoscope-revealed .chronoscope-year',[{transform:'scale(.72)',opacity:.2},{transform:'scale(1.09)',offset:.7},{transform:'none',opacity:1}],540,240);
   break;
  case 'coversQuiz':
   enter('.battle-heard',[
    {opacity:0,transform:'perspective(1000px) translateX(-58px) rotateY(13deg)'},
    {opacity:1,transform:'none'}
   ],470);
   enter('.battle-answer',[
    {opacity:0,clipPath:'inset(0 0 0 100%)',transform:'perspective(1000px) translateX(58px) rotateY(-16deg)'},
    {opacity:1,clipPath:'inset(0)',transform:'none'}
   ],610,460);
   enter('.battle-answer .battle-turntable i',[
    {rotate:'-150deg'},{rotate:'18deg',offset:.82},{rotate:'0deg'}
   ],820,520);
   break;
  case 'soundtrack':
   enter('.cinema-reveal h1',[
    {opacity:.15,clipPath:'inset(49% 0)',transform:'scale(.97)'},
    {opacity:1,clipPath:'inset(4% 0)',transform:'scale(1.015)',offset:.62},
    {opacity:1,clipPath:'inset(0)',transform:'none'}
   ],620,110);
   enter('.cinema-reveal p',up(12),350,710);
   enter('.cinema-reveal small',[{opacity:0,letterSpacing:'.3em'},{opacity:1,letterSpacing:'.08em'}],380);
   break;
  case 'covers':
   enter('.vinyl-stage .vinyl-choice:not(.is-correct)',up(10,.98),330,820,65);
   enter('.vinyl-stage .is-correct .vinyl-sleeve',[
    {transform:'perspective(900px) translateZ(-105px) rotateY(-64deg)'},
    {transform:'perspective(900px) translateZ(120px) rotateY(9deg) translateY(-8px)',offset:.67},
    {transform:'perspective(900px) translateZ(0) rotateY(0deg)'}
   ],910,85);
   enter('.vinyl-pullout',[
    {opacity:0,transform:'translateX(-54%) rotate(-24deg)'},
    {opacity:1,transform:'none'}
   ],610,300);
   enter('.vinyl-stage .vinyl-votes,.vinyl-stage .tv-qcm-caption,.vinyl-stage .show-recap',up(8),280,1050,38);
   break;
  case 'survival':
   enter('.arena-verdict-impact > strong',up(15,.94),370,120);
   enter('.arena-lost-heart',[
    {opacity:1,transform:'scale(1.25)'},{opacity:.75,transform:'translateY(6px) rotate(16deg)'},
    {opacity:.2,transform:'translateY(18px) rotate(28deg)'}
   ],490);
   enter('.arena-roster [data-outcome="lost"] .arena-lives',[
    {opacity:1,transform:'translateX(-6px)'},{opacity:.45,transform:'translateX(4px)'},{opacity:1,transform:'none'}
   ],460);
   enter('.arena-roster [data-outcome="eliminated"]',[
    {opacity:1,transform:'none'},{opacity:.25,transform:'translateX(25px)'},{opacity:1,transform:'none'}
   ],620,300,75);
   enter('.arena-roster [data-outcome="shield"]',up(12,.95),400);
   enter('.arena-roster [data-outcome="eliminated"] .arena-life-lamp',[{opacity:1,filter:'brightness(1.8)'},{opacity:.2,filter:'brightness(.7)'},{opacity:1,filter:'none'}],580,380,70);
   break;
  case 'chain':
   if(elimination){
    enter('[data-chain-verdict="elimination"]',[
     {opacity:0,transform:'translateX(-36px)'},{opacity:1,transform:'none'}
    ],530);
   }else{
    enter('.chain-tv-locked[data-secured="true"] strong',[
     {opacity:0,transform:'translateY(-24px) scale(.76)'},
     {opacity:1,transform:'translateY(5px) scale(1.16)',offset:.71},
     {transform:'none'}
    ],610);
    enter('.chain-lock-actuator i:first-child',[
     {transform:'translateX(-28px)'},{transform:'none'}
    ],430);
    enter('.chain-lock-actuator i:last-child',[
     {transform:'translateX(28px)'},{transform:'none'}
    ],430);
    enter('.chain-vault-bolt',[
     {opacity:.25,transform:'translateY(-13px)'},{opacity:1,transform:'translateY(3px)',offset:.75},
     {opacity:1,transform:'none'}
    ],310,430);
    enter('.chain-tv-locked[data-secured="false"]',up(9),360);
    enter('.chain-verdict-answer',up(14),360,560);
    enter('.chain-verdict-statistics .show-recap,.chain-verdict-statistics .show-awards',up(10),310,1160);
   }
   break;
  default:
   // The persistent Tyrolien map animates the climber when its confirmed position changes.
   if(musicGame==='tyrolien')enter('.ty-live-message',up(18,.96),500,200);
   break;
 }
}

const liveRoundLabels={
 blind:'Le Grand Studio',
 bingo:'Studio 54',
 timeline:'Chronoscope',
 coversQuiz:'Battle Stage',
 soundtrack:'Ciné Palace',
 covers:'Vinyl Factory',
 survival:'Dernier survivant',
 chain:'Maillon faible',
 tyrolien:'Le Tyrolien'
};

function liveRoundDetail(game,active){
 switch(game.musicGame){
  case 'bingo':{
   const near=game.audienceRound?.nearFirstLine;
   return Number.isInteger(near)&&near>0
    ? near===1?'Un carton à une case du premier Bingo':near+' cartons à une case du premier Bingo'
    : 'Objectif · première ligne';
  }
  case 'timeline':{
   const years=(game.timelineCards||[]).map(card=>card.year).filter(Number.isInteger);
   if(!years.length)return game.timelineMode==='individual'?'Placement individuel':'Placement collectif';
   const first=Math.min(...years),last=Math.max(...years);
   return first===last?'Frise · '+first:'Frise · '+first+' à '+last;
  }
  case 'covers':
   return 'Pochettes A · B · C · D';
  case 'survival':{
   const danger=active.filter(team=>team.lives===1).length;
   return danger===1?'1 joueur n’a plus qu’une vie':danger>1?danger+' joueurs n’ont plus qu’une vie':
    active.length===1?'1 joueur en lice':active.length+' joueurs en lice';
  }
  case 'chain':{
   const {atRisk,secured}=game.audienceRound||{};
   if(!Number.isFinite(atRisk)||!Number.isFinite(secured))return 'Chaîne de points';
   return atRisk+' pts à risque · '+secured+' sécurisés sur la manche';
  }
  case 'tyrolien':{
   const mountain=game.mountain;
   const danger=mountain?.teams.filter(team=>!team.eliminated&&team.position===mountain.levels).length??0;
   if(mountain?.individual&&danger)return danger+(danger===1?' joueur':' joueurs')+' au bord du précipice';
   return danger===1?'1 équipe au bord du précipice':danger>1?danger+' équipes au bord du précipice':'Course aux paliers';
  }
  default:
   return '';
 }
}

const liveMilestones=new WeakMap();
export function updateTVRound(root,game,now){
 const band=root.querySelector('[data-tv-live-round]');
 if(!band||!game?.teams||game.phase!=='playing')return;
 const {musicGame,startAt,endAt}=game;
 if(!band.firstElementChild||band.dataset.game!==musicGame){
  band.dataset.game=musicGame||'';
  band.innerHTML=`<div class="tv-live-round-title"><span>${liveRoundLabels[musicGame]||'Le Grand Soir'}</span><strong data-tv-live-status></strong></div>
   <div class="tv-live-round-body"><div class="tv-live-round-copy"><span data-tv-live-detail></span><strong data-tv-live-count></strong></div>
   <div class="tv-live-round-meter" aria-hidden="true"><i></i></div></div>`;
 }
 const before=now<startAt;
 const closed=endAt>0&&now>=endAt;
 const lastSeconds=!before&&!closed&&endAt>0&&endAt-now<=5000;
 const status=before?'Départ dans '+Math.ceil((startAt-now)/1000)+' s':closed?'Réponses closes':
  lastSeconds?'Dernières secondes':'Réponses ouvertes';
 const phase=before?'countdown':closed?'closed':'open';
 if(band.dataset.roundStatus!==phase)band.dataset.roundStatus=phase;
 band.toggleAttribute('data-last-seconds',lastSeconds);
 const statusNode=band.querySelector('[data-tv-live-status]');
 if(statusNode.textContent!==status)statusNode.textContent=status;

 const countOverride=game.bingoAnswered??game.audienceAnswered;
 if(band.roundState===game&&band.roundCount===countOverride&&band.roundBefore===before)return;
 band.roundState=game;
 band.roundCount=countOverride;
 band.roundBefore=before;
 const buzzer=game.input==='buzzer';
 const active=game.teams.filter(team=>!team.eliminated);
 const eligible=new Set(active.map(({id})=>id));
 const answered=game.bingoAnswered??game.audienceAnswered??(game.answered||Object.keys(game.answers||{})).filter(id=>eligible.has(id)).length;
 const total=active.length;
 const lamps=root.querySelector('[data-blind-lamps]');
 if(lamps){
  const count=before||!total?0:Math.ceil(lamps.children.length*Math.min(1,answered/total));
  for(const [index,lamp] of [...lamps.children].entries())lamp.toggleAttribute('data-lit',index<count);
 }
 const responseLabel=musicGame==='timeline'?'placements':'réponses';
 const detail=liveRoundDetail(game,active);
 const key=JSON.stringify([detail,buzzer,before,answered,total]);
 if(band.roundCopy===key)return;
 const previous=liveMilestones.get(root);
 const roundKey=JSON.stringify([game.gameId,game.index,startAt]);
 const share=before||!total?0:Math.min(1,answered/total);
 const milestone=Math.floor(share*4);
 liveMilestones.set(root,{roundKey,milestone});
 if(previous?.roundKey===roundKey&&milestone>previous.milestone&&!buzzer&&!closed&&game.showAnimations!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const meter=band.querySelector('.tv-live-round-meter');
  const poses={bingo:'scaleY(1.35)',timeline:'scaleX(1.025)',covers:'scaleY(1.25)',survival:'scaleY(1.4)',chain:'scaleX(1.035)',soundtrack:'scaleY(1.2)',coversQuiz:'scaleX(1.025)'};
  meter.animate?.([{transform:'none',filter:'none'},{transform:poses[musicGame]||'scaleY(1.2)',filter:'brightness(1.45)'},{transform:'none',filter:'none'}],{duration:milestone===4?650:340,easing:'ease-out'});
 }
 band.roundCopy=key;
 band.querySelector('[data-tv-live-detail]').textContent=detail;
 band.querySelector('[data-tv-live-count]').textContent=buzzer?'Buzzers':before||!total?'':Math.min(total,answered)+' / '+total+' '+responseLabel;
 const meter=band.querySelector('.tv-live-round-meter');
 meter.hidden=buzzer||before||!total;
 meter.style.setProperty('--tv-round-share',Math.max(0,Math.min(1,answered/(total||1))));
}

