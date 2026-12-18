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
import {playWorldCue} from './show-sound.js';
import {playWorldTransition,clearWorldTransition} from './show-broadcast.js';
import {roundOutcome,responseElapsed,roundProgress,competitionRanking} from './engine.js';

const gameScenes = {
  blind: 'studio',
  progressive: 'laboratory',
  bingo: 'disco',
  timeline: 'chronology',
  coversQuiz: 'duel',
  soundtrack: 'cinema',
  covers: 'gallery',
  survival: 'arena',
  chain: 'chain',
};

export function normalizeLobbyPreview(stage, game) {
  if (stage === 'welcome') return {stage};
  if (['rules', 'world', 'cast'].includes(stage) && (Object.hasOwn(gameScenes, game) || game === 'tyrolien')) {
    return {stage, game};
  }
  return null;
}

export function showScene(game, wheel, ceremony) {
  if (wheel || ceremony) return 'plateau';
  if (game?.showPreview && ['lobby', 'finished'].includes(game.phase)) {
    return game.showPreview.stage === 'welcome' ? 'plateau' : gameScenes[game.showPreview.game] || 'alpine-preview';
  }
  if (game?.tyrolien || game?.mountain || game?.musicGame === 'tyrolien') {
    return wheel || ceremony ? 'plateau' : '';
  }
  if (wheel || ceremony || !game || game.phase === 'paused' || game.phase === 'lobby' && !(game.questions?.length || game.question || game.total > 0)) {
    return 'plateau';
  }
  return game.settings?.chain ? 'chain' : gameScenes[game.musicGame] || ((game.timelineMode || game.settings?.timelineMode) ? 'chronology' : 'studio');
}

const sceneNames = {
  plateau: 'Salle principale',
  studio: 'Le Grand Studio',
  laboratory: 'Le Laboratoire du son',
  'alpine-preview': 'Le Tyrolien',
  disco: 'Studio 54',
  chronology: 'Le Chronoscope',
  duel: 'Battle Stage',
  cinema: 'Ciné Palace',
  gallery: 'Vinyl Factory',
  arena: 'Last One Standing',
  chain: 'Réaction'
};

export function showVenue(game, wheel, ceremony) {
  return sceneNames[showScene(game, wheel, ceremony)] || 'Le Tyrolien';
}

export function vinylVoteCounts(round){
  const counts={A:0,B:0,C:0,D:0};
  for(const {result} of round.results){
    const choice=result.selectedCover;
    if(Object.hasOwn(counts,choice))counts[choice]++;
  }
  return counts;
}

function latestTimedResponses(answered){
  const timed=answered.filter(({result})=>Number.isFinite(responseElapsed(result)));
  if(timed.length<2)return [];
  const last=Math.max(...timed.map(({result})=>responseElapsed(result)));
  return timed.filter(({result})=>(responseElapsed(result))===last);
}

export function showRoundSummary(round) {
  const results = round?.results || [];
  const outcome=({result})=>roundOutcome(round?.question,result);
  const answered=results.filter(row=>outcome(row)!=='absent');
  const complete=answered.filter(row=>outcome(row)==='complete');
  const partial=answered.filter(row=>outcome(row)==='partial');
  const timed = complete.filter(({result}) => Number.isFinite(responseElapsed(result)))
    .sort((left, right) => responseElapsed(left.result) - responseElapsed(right.result));
  const middle = timed.length / 2;
  const median = timed.length ? (responseElapsed(timed[Math.floor(middle)].result) +
    responseElapsed(timed[Math.ceil(middle) - 1].result)) / 2 : null;
  const fastest = timed.length?responseElapsed(timed[0].result):null;
  const slowest = timed.length?responseElapsed(timed.at(-1).result):null;
  return {
    complete: complete.length,
    partial: partial.length,
    wrong: answered.length - complete.length - partial.length,
    absent: results.length - answered.length,
    median,
    mean:timed.length?timed.reduce((total,row)=>total+responseElapsed(row.result),0)/timed.length:null,
    fastest: timed.filter(({result}) => responseElapsed(result) === fastest),
    slowest: slowest === fastest ? [] : timed.filter(({result}) => responseElapsed(result) === slowest),
    latestResponses: latestTimedResponses(answered)
  };
}

function participantNames(rows){
 const names=rows.slice(0,3).map(row=>row.name).join(', ');
 return rows.length>3?names+` et ${rows.length-3} autres`:names;
}

export function roundHighlights(rounds,teams){
 const round=rounds.at(-1);
 if(!round?.results.length)return [];
 const cards=[];
 const summary=showRoundSummary(round);
 const history=rounds.slice(0,-1);
 const fastest=summary.fastest[0]&&responseElapsed(summary.fastest[0].result);
 let previousBest=Infinity;
 for(const earlier of history){
  for(const row of earlier.results){
   const elapsed=responseElapsed(row.result);
   if(Number.isFinite(elapsed)&&roundOutcome(earlier.question,row.result)==='complete'){
    previousBest=Math.min(previousBest,elapsed);
   }
  }
 }
 if(Number.isFinite(previousBest)&&Number.isFinite(fastest)&&fastest<previousBest){
  const seconds=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
  cards.push(['record',{title:'Record de rapidité',detail:`${participantNames(summary.fastest)} · ${seconds.format(fastest/1000)} s, contre ${seconds.format(previousBest/1000)} s jusque-là.`,effect:'applause'}]);
 }
 const progression=roundProgress(rounds);
 const priorLeaders=competitionRanking(rounds.at(-2)?.results||[]).filter(row=>row.rank===1);
 const leaders=progression.filter(row=>row.rank===1&&row.score>0);
 if(leaders.length>1&&priorLeaders.length===1){
  cards.push(['tie-lead',{title:'Égalité en tête',detail:`${participantNames(leaders)} à ${leaders[0].score} points.`,effect:'suspense'}]);
 }
 const series=teams.filter(player=>[3,5,10].includes(player.streak)&&
  round.results.some(row=>row.id===player.id&&roundOutcome(round.question,row.result)==='complete'));
 if(series.length){
  const count=Math.max(...series.map(row=>row.streak));
  cards.push(['series',{title:'Série de bonnes réponses',detail:`${participantNames(series.filter(player=>player.streak===count))} · ${count} bonnes réponses consécutives.`,effect:'applause'}]);
 }
 return cards;
}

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

export function reactAvatars(root,motions){
  if(!root||root.classList.contains('no-show-animation')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const pending=new Map(motions.slice(0,6).map(({id,motion})=>[String(id),motion]));
  if(!pending.size)return;
  for(const portrait of root.querySelectorAll('[data-avatar-player]')){
    const id=portrait.dataset.avatarPlayer;
    if(!pending.has(id))continue;
    portrait.dataset.avatarMotion=pending.get(id);
    pending.delete(id);
    setTimeout(()=>delete portrait.dataset.avatarMotion,1100);
    if(!pending.size)break;
  }
}

const playlistThemes = {
  '1950': 'vintage', '1960': 'retro-pop', '1970': 'mirrorball',
  '1980': 'synthwave', '1990': 'broadcast', '2000': 'chrome',
  '2010': 'festival', disco: 'mirrorball', rock: 'concert', dance: 'festival',
  rapus: 'street', rapfr: 'street', var: 'warm', fr: 'warm',
  cartoons: 'illustrated', disney: 'illustrated', films: 'cinematic',
  tv: 'cinematic', series: 'cinematic', shows: 'cinematic', ads: 'broadcast',
  summer: 'summer', pop: 'retro-pop', party: 'festival',
  latino: 'summer', reggae: 'summer', world: 'summer',
  instrumental: 'cinematic', noel: 'winter', 'decade-2020': 'modern',
};

export function playlistShowTheme(ids) {
  if (ids.length !== 1) return 'general';
  const [id] = ids;
  if (/^202[0-9]$/.test(id)) return 'modern';
  return Object.hasOwn(playlistThemes, id) ? playlistThemes[id] : 'general';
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

export function updateShow(root, {role, game, wheel, ceremony, reduced, quality='spectacular', sound=null, now=Date.now()}) {
  const scene = role === 'tv' || role === 'player' ? showScene(game, wheel, ceremony) : '';
  root.dataset.showScene = scene;
  root.dataset.showRole = role;
  root.dataset.showTheme = scene && scene !== 'plateau' ? game?.showTheme || 'general' : 'general';
  root.dataset.showPhase = game?.phase || 'lobby';
  root.classList.toggle('show-reduced', reduced);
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
  backdrop.dataset.showTheme = root.dataset.showTheme;
  backdrop.dataset.showPhase = root.dataset.showPhase;
  backdrop.classList.toggle('show-reduced', reduced);
  updateStageMotion(backdrop,alpine?'alpine-preview':scene,game,now,reduced,quality,sound);
  const nextScene=alpine?'alpine-preview':scene;
  if(reduced||backdrop.hidden)clearWorldTransition(backdrop);
  else if(previousScene!==nextScene)playWorldTransition(backdrop,previousScene,nextScene,reduced);
}

export function playShowCue(context,type,destination=context.destination){
  if(playWorldCue(context,type,destination))return;
  if(type==='applause'){
    const rate=context.sampleRate;
    const buffer=context.createBuffer(1,Math.floor(rate*1.5),rate);
    const samples=buffer.getChannelData(0);
    for(let clap=0;clap<90;clap++){
      const start=Math.floor(Math.random()*rate*1.35);
      const volume=.045*(1-start/samples.length);
      for(let i=0;i<rate*.035;i++)samples[start+i]+=(Math.random()*2-1)*volume*Math.exp(-i/(rate*.009));
    }
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(destination);
    source.onended=()=>source.disconnect();
    source.start();
    return;
  }
  if(type==='vinyl'){
    const rate=context.sampleRate;
    const buffer=context.createBuffer(1,Math.floor(rate*.22),rate);
    const samples=buffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<samples.length;i++){
      const noise=(Math.random()*2-1)*.23;
      samples[i]=(noise-previous)*Math.exp(-i/(rate*.035));
      previous=noise;
    }
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(destination);
    source.onended=()=>source.disconnect();
    source.start();
  }
  const cues={
   vinyl:[[48,.04,.18],[60,.09,.25],[67,.14,.29]],
   'alpine-climb':[[43,0,.22],[43,.4,.22],[45,.8,.25],[55,1.22,.25],[67,1.22,.16],[71,1.42,.16],[74,1.62,.24],[50,1.9,.22],[74,1.92,.17],[71,2.12,.17],[67,2.32,.26],[55,2.65,.3],[79,2.65,.14],[71,2.8,.14],[79,2.95,.28],[67,3.25,.36]],
   'alpine-summit':[[43,0,.22],[45,.45,.22],[47,.9,.25],[55,1.22,.28],[72,1.22,.2],[76,1.44,.2],[79,1.66,.35],[84,2.05,.25],[76,2.32,.25],[84,2.6,.5],[55,2.6,.5]],
   'alpine-attack':[[42,0,.22],[42,.4,.22],[45,.8,.25],[55,1.22,.24],[67,1.22,.18],[71,1.44,.18],[74,1.66,.22],[79,1.92,.18],[71,2.14,.18],[79,2.36,.28],[55,2.7,.35],[74,2.7,.3]],
   'alpine-fall':[[43,0,.22],[43,.4,.22],[45,.8,.25],[72,1.22,.2],[79,1.42,.2],[72,1.62,.2],[84,1.82,.22],[76,2.08,.22],[67,2.32,.24],[55,2.6,.25],[41,2.9,.4],[36,3.35,.24]],
   'cinema-reveal':[[48,0,.24],[55,.07,.28],[67,.18,.38],[72,.3,.48]],
   'blind-reveal':[[43,0,.21],[55,.08,.23],[67,.17,.32],[74,.23,.43]],
   'battle-reveal':[[45,0,.2],[57,.09,.21],[69,.18,.4],[76,.19,.38]],
   'arena-reveal':[[40,0,.23],[52,.09,.32],[59,.19,.38]],
   'arena-replay':[[43,0,.22],[55,.08,.25],[67,.15,.26],[74,.23,.35]],
   'disco-reveal':[[48,0,.17],[60,.09,.16],[67,.18,.18],[72,.31,.32]],
   'chronology-reveal':[[52,0,.12],[59,.08,.12],[64,.16,.12],[71,.26,.42]],
   'chain-reveal':[[45,0,.17],[50,.11,.19],[57,.22,.2],[62,.34,.4]],
   arrival:[[55,0,.2],[67,.065,.2],[79,.14,.25]],
   streak:[[60,0,.14],[67,.07,.14],[72,.14,.2],[84,.24,.4]],
   tie:[[64,0,.22],[71,0,.22],[76,.16,.3],[83,.16,.3]],
   leader:[[45,0,.22],[57,.1,.2],[69,.2,.24],[81,.3,.42]],
   round:[[52,0,.25],[64,.13,.18],[71,.13,.18],[76,.26,.35]],
   final:[[36,0,.8],[48,0,.65],[60,.14,.28],[67,.23,.28],[72,.38,.55],[76,.38,.55],[79,.38,.56],[84,.64,.7]],
   start:[[48,0,.17],[60,.09,.18],[67,.2,.28]],
   tick:[[76,0,.09]],
   'wheel-tick':[[77,0,.035]],
   suspense:[[43,0,.44],[45,.5,.35],[47,.9,.36],[50,1.24,.26],[55,1.51,.45]],
   celebration:[[67,0,.2],[71,.12,.25],[74,.25,.33],[79,.4,.55],[83,.4,.55]],
   buzz:[[43,0,.11],[55,.035,.18]],
   correct:[[67,0,.13],[72,.07,.18],[76,.14,.22],[84,.23,.36]],
   wrong:[[55,0,.14],[49,.11,.22]],
   reveal:[[67,0,.14],[74,.085,.24]],
   podium:[[48,0,.32],[60,0,.23],[67,.13,.28],[72,.28,.5],[76,.28,.46],[84,.45,.58]]
  };
  for(const [note,delay,length] of cues[type]||[]){
   const oscillator=context.createOscillator(),gain=context.createGain();
   const at=context.currentTime+(type.startsWith('alpine-')?delay*(delay<1.2?1.6:2):delay);
   oscillator.type=type.startsWith('alpine-')&&delay>=1.2?'triangle':['wrong','buzz','start'].includes(type)?'triangle':'sine';
   oscillator.frequency.value=440*2**((note-69)/12);
   gain.gain.setValueAtTime(.0001,at);
   gain.gain.exponentialRampToValueAtTime(type==='podium'?.085:.12,at+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   oscillator.connect(gain);
   gain.connect(destination);
   oscillator.start(at);
   oscillator.stop(at+length);
  }
 }

export function stageReaction(game, previousLeader) {
  const teams=game.teams||[];
  const ranked=[...teams].sort((a,b)=>Number(!!a.eliminated)-Number(!!b.eliminated)||b.score-a.score);
  const leader=ranked[0];
  const event=game.event;
  if(event.type==='start')return {kind:'start',label:'Place au jeu',players:[]};
  if(event.type==='podium'){
    if(game.finishReason==='interrupted')return {kind:'round',label:'Bilan de la partie',players:[]};
    const goal=game.settings?.bingo&&[...(game.bingoMilestones||[])]
      .filter(row=>!game.bingoFinishRows||row.rows===game.bingoFinishRows).sort((a,b)=>b.rows-a.rows)[0];
    const mountainWinner=game.mountain?.teams.find(team=>team.id===game.mountain.winner);
    const contenders=goal?ranked.filter(team=>goal.winners.includes(team.id)):ranked;
    const winners=mountainWinner?[mountainWinner]:contenders.filter(team=>team.score===contenders[0]?.score);
    return {kind:'podium',label:winners.length>1?'Victoire ex æquo':'Victoire',players:winners};
  }
  if(game.phase==='reveal'){
    const round=game.history?.at(-1);
    if(!round||round.index!==game.index)return null;
    const results=round.results||[];
    const scores=results.filter(row=>row.result.total>0).sort((a,b)=>b.result.total-a.result.total);
    const players=scores.map(row=>({...teams.find(team=>team.id===row.id),name:row.name,points:row.result.total}));
    const milestone=game.bingoMilestones?.filter(goal=>goal.index===game.index).at(-1);
    if(milestone)return {kind:'round',label:milestone.rows===1?'Première ligne !':milestone.rows===3?'Carton plein !':'Deux lignes !',
      players:ranked.filter(team=>milestone.winners.includes(team.id))};
    if(!players.length){
      const wrong=results.filter(row=>row.result.attempts&&row.result.correct!==true)
        .map(row=>teams.find(team=>team.id===row.id)).filter(Boolean);
      return wrong.length?{kind:'wrong',label:'Manche sans bonne réponse',players:wrong}:null;
    }
    if(scores.length>1&&scores[0].result.total===scores[1].result.total)
      return {kind:'tie',label:'Ex æquo sur la manche',players};
    if(previousLeader&&leader?.id!==previousLeader&&leader?.score>ranked[1]?.score)
      return {kind:'leader',label:'Nouveau leader',players:[leader,...players.filter(player=>player.name!==leader.name)]};
    if(players.some(player=>player.streak>=3))return {kind:'streak',label:'Série de bonnes réponses',players};
    if(scores.length===1&&roundOutcome(round.question,scores[0].result)==='partial'){
      return {kind:'round',label:'Réponse partielle',players};
    }
    return {kind:scores.length>1?'round':'correct',label:scores.length>1?'Les points de la manche':'Bonne réponse',players};
  }
  if(event.type==='wrong')return {kind:'wrong',label:'Mauvaise réponse',players:[]};
  if(event.type==='partial'){
    const player=teams.find(team=>team.id===event.team);
    if(player)return {kind:'correct',label:'Réponse partielle validée',players:[player]};
  }
  return null;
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

export function regieLiveInstruction(game){
 if(game.input==='buzzer')return 'Laissez les joueurs buzzer.';
 return ({
  bingo:'Invitez les joueurs à vérifier leur grille.',
  timeline:'Laissez les joueurs placer le titre dans la frise.',
  covers:'Laissez les joueurs choisir une pochette.',
  coversQuiz:'Laissez les joueurs identifier la reprise.',
  soundtrack:'Laissez les joueurs identifier l’œuvre.',
  survival:'Laissez les joueurs encore en lice répondre.',
  chain:'Rappelez que les joueurs peuvent sécuriser leurs points.',
  tyrolien:'Laissez les équipes répondre.'
 })[game.musicGame]||'Laissez les joueurs répondre.';
}
