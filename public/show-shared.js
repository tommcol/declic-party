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
  arena: 'Arène',
  chain: 'La Chaîne'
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
  tyrolien:game.mountain?.individual?'Laissez les joueurs répondre.':'Laissez les équipes répondre.'
 })[game.musicGame]||'Laissez les joueurs répondre.';
}

export function updateShowIdentity(root,{role,game,wheel,ceremony,reduced}){
 const scene=role==='tv'||role==='player'?showScene(game,wheel,ceremony):'';
 root.dataset.showScene=scene;
 root.dataset.showRole=role;
 root.dataset.showTheme=scene&&scene!=='plateau'?game?.showTheme||'general':'general';
 root.dataset.showPhase=game?.phase||'lobby';
 root.classList.toggle('show-reduced',reduced);
 return scene;
}
