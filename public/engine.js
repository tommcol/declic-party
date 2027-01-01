import {baseVersionTitle} from './music-versions.js';
// randomUUID is unavailable on plain HTTP LAN origins, but getRandomValues is available.
export function randomUUID(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&0x0f)|0x40;
 bytes[8]=(bytes[8]&0x3f)|0x80;
 const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
export const normalize = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function matches(value, expected, aliases=[]){const a=normalize(value);if(!a)return false;return [expected,...aliases].filter(Boolean).some(v=>{const b=normalize(v);if(a===b)return true;if(Math.min(a.length,b.length)<5)return false;const max=Math.min(a.length,b.length)>=9?2:1;if(Math.abs(a.length-b.length)>max)return false;let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]===b[j]?0:1)));row=next;}return row[b.length]<=max;});}
// Only known dataset origins may be displayed as source links in rooms.
export function normalizeQuizCredit(credit){
 if(!credit||typeof credit.author!=='string'||typeof credit.source!=='string')return undefined;
 const source=credit.source;let publisher,license,licenseUrl;
 if(/^https:\/\/github\.com\/Zeuh\/OpenQuizzDB\/blob\/[a-f0-9]{40}\/data\/openquizzdb_\d+\.json$/.test(source)){publisher='OpenQuizzDB';license='CC BY-SA 4.0';licenseUrl='https://creativecommons.org/licenses/by-sa/4.0/';}
 else if(source==='https://www.qulture-app.com/open-data/qulture-reviewed-questions.json'){publisher='Qulture';license='CC BY 4.0';licenseUrl='https://creativecommons.org/licenses/by/4.0/';}
 else if(/^https:\/\/github\.com\/Pluxia-GmbH\/learnclash-open-trivia\/blob\/[a-f0-9]{40}\/fr\/index\.html$/.test(source)){publisher='LearnClash';license='CC BY 4.0';licenseUrl='https://creativecommons.org/licenses/by/4.0/';}
 else return undefined;
 return {publisher,author:credit.author.slice(0,100),source,license,licenseUrl};
}
export const LISTEN_STEPS=[1,2,5,10];
export const isBuzzer=s=>s.input==='buzzer';
export const isProgressive=(s,q=s.question||s.questions?.[s.index])=>s.settings?.listening==='progressive'&&q?.kind==='audio';
export const listeningLimit=(s,q=s.question||s.questions?.[s.index])=>q?.kind==='lyrics'?Number(q.cutAt)||5:isProgressive(s,q)?LISTEN_STEPS[s.listenStep||0]:Infinity;
export function audioRemaining(s,now=Date.now()){if(s.phase!=='playing'||now<s.startAt)return 0;return Math.max(0,listeningLimit(s)-((s.audioElapsed||0)+now-s.startAt)/1000);}
export function targets(q){if(q.kind==='lyrics'||['coverChoice','timeline','coversQuiz','soundtrack','screenWork'].includes(q.target))return ['answer'];return (q.title&&q.artist)||q.musical?(q.target==='both'?['title','artist']:[q.target==='artist'||q.target==='cover'?'artist':'title']):['answer'];}
export const BINGO_CARD_SIZE=16;
export const BINGO_DRAW_SIZE=40;
export const BINGO_MILESTONE_BONUSES=[0,100,150,200,300];
export const BINGO_LINE_BONUS=10;
export function bingoProgress({card, marked}) {
 const size=Math.sqrt(card.length);
 const indices=Array.from({length:size},(_,index)=>index);
 const marks=new Set(marked);
 const rows=indices.map(row=>indices.map(col=>card[row*size+col].id));
 const columns=indices.map(col=>indices.map(row=>card[row*size+col].id));
 const complete=lines=>lines.filter(line=>line.every(id=>marks.has(id)));
 const fullRows=complete(rows),fullColumns=complete(columns);
 return {
  rows:fullRows.length,columns:fullColumns.length,
  total:fullRows.length+fullColumns.length,
  cells:[...new Set([...fullRows,...fullColumns].flat())],
  size,lines:[...fullRows,...fullColumns],
  remaining:Math.min(...[...rows,...columns].map(line=>line.filter(id=>!marks.has(id)).length).filter(Boolean),size)
 };
}
export function bingoGrandWinners(teams,milestones=[]){
 const triple=[...milestones].sort((a,b)=>b.rows-a.rows)[0];
 if(!triple)return [];
 const contenders=teams.filter(team=>triple.winners.includes(team.id));
 const best=Math.max(...contenders.map(team=>team.score));
 return contenders.filter(team=>team.score===best);
}
export const responseElapsed=result=>result.completedElapsed??result.elapsed;
export function roundOutcome(question,result={}){
 const parts=result.parts||[];
 const required=question?.target==='both'?['title','artist']:null;
 if(required) {
  if(required.every(part=>parts.includes(part)))return 'complete';
  if(parts.length)return 'partial';
 }else if(result.correct===true||parts.length&&result.correct!==false)return 'complete';
 else if(parts.length)return 'partial';
 return result.attempts||result.responded?'wrong':'absent';
}
export function competitionRanking(players,score=player=>player.score){
 const ordered=[...players].sort((a,b)=>score(b)-score(a));
 let previous,rank;
 return ordered.map((player,index)=>{
  const value=score(player);
  if(index===0||value!==previous)rank=index+1;
  previous=value;
  return {...player,rank};
 });
}
export function compareTimeline(a,b){
 return b.score-a.score||(a.timelineElapsed||0)-(b.timelineElapsed||0);
}
export function eveningGameResult(state, statistics=roundStatistics(state.history,state.teams||[],state.archivedStats)){
 const alpine=state.mountain||state.tyrolien;
 const assignments=state.mountain?Object.fromEntries((alpine.roster||[]).map(row=>[row.id,row.team]))
  :state.tyrolien?alpine.assignments:state.randomTeamAssignments;
 const statsById=new Map(statistics.map(row=>[row.id,row]));
 const status=state.phase!=='finished'||state.finishReason==='interrupted'||alpine&&alpine.winner==null&&!alpine.draw?'interrupted'
  :state.finishReason||'completed';
 const milestones=(state.bingoMilestones||[]).filter(goal=>!state.bingoFinishRows||goal.rows===state.bingoFinishRows);
 const bingoWinners=new Set(state.settings?.bingo?bingoGrandWinners(state.teams,milestones).map(player=>player.id):[]);
 const rows=(state.teams||[]).flatMap(player=>{
  const stats=statsById.get(player.id);
  const legacy=state.tyrolien?.scores?.[player.id];
  if(!(legacy?.played||stats?.played))return [];
  const score=legacy?.points??(player.score||0)+(player.timelineBonus||0);
  return [{id:player.id,name:player.name,score,group:assignments?.[player.id],
   eligible:Boolean(legacy?.points||stats?.correct||stats?.partial),
   finalist:state.settings?.chain||state.settings?.survival?!player.eliminated:bingoWinners.has(player.id),
   time:player.timelineElapsed||0,
   bonuses:stats?.bonuses??null}];
 });
 const groups=new Map();
 for(const row of rows){
  if(row.group==null)continue;
  groups.set(row.group,(groups.get(row.group)||0)+row.score);
 }
 const standing=alpine?alpine.teams.filter(t=>!t.eliminated&&!(alpine.eliminated||[]).includes(t.id)).sort((a,b)=>(a.position||0)-(b.position||0)).map(t=>t.id):[];
 const order=alpine?[...new Set([alpine.winner,...standing,...(alpine.eliminated||[]).slice().reverse()].filter(id=>id!=null))]:[];
 const alpineScores=new Map(order.map((id,index)=>[id,order.length-index]));
 const board=alpine?competitionRanking(alpine.teams,team=>team.sharedRank?order.length+1-team.sharedRank:alpineScores.get(team.id)||0)
  :assignments?competitionRanking([...groups].map(([id,score])=>({id,score})))
  :[...rows].sort((a,b)=>Number(b.finalist)-Number(a.finalist)||b.score-a.score||
   (state.settings?.timelineMode?a.time-b.time:0));
 if(!assignments&&!alpine){
  let previous,rank;
  for(const [index,row] of board.entries()){
   if(!previous||row.finalist!==previous.finalist||row.score!==previous.score||
      state.settings?.timelineMode&&row.time!==previous.time)rank=index+1;
   row.rank=rank;
   previous=row;
  }
 }
 const ranks=new Map(board.map(row=>[row.id,row.rank]));
 const totals=state.eveningTotals||{};
 return {version:2,status,rows:rows.map(({id,name,score,group,eligible,bonuses})=>{
  const rank=ranks.get(assignments||alpine?group:id)??null;
  const points=status!=='interrupted'&&eligible&&rank!==null?([100,70,50][rank-1]??30):0;
  const reason=status==='interrupted'?'Partie interrompue':!eligible?'Aucune contribution positive':
   rank===null?'Hors classement':assignments?'Place de l’équipe et contribution vérifiée':'Place et contribution vérifiée';
  return {id,name,score,rank,bonuses,points,reason,cumulative:(totals[id]?.scoringVersion?totals[id].points||0:0)+points};
 })};
}
export function mergeSpectatorStats(a={},b={}){
 const best=[a.best,b.best].filter(Number.isFinite),slow=[a.slowest,b.slowest].filter(Number.isFinite);
 return {answered:(a.answered||0)+(b.answered||0),correct:(a.correct||0)+(b.correct||0),timed:(a.timed||0)+(b.timed||0),elapsed:(a.elapsed||0)+(b.elapsed||0),best:best.length?Math.min(...best):null,slowest:slow.length?Math.max(...slow):null,points:(a.points||0)+(b.points||0)};
}
export function spectatorRoundStats(question,result){
 const correct=roundOutcome(question,result)==='complete',elapsed=responseElapsed(result),timed=correct&&Number.isFinite(elapsed);
 return {answered:1,correct:Number(correct),timed:Number(timed),elapsed:timed?elapsed:0,best:timed?elapsed:null,slowest:timed?elapsed:null,points:result.total||0};
}
// Prepared once for a phase broadcast instead of recalculating the evening for each phone.
export function preparePlayerDashboard(state){
 const completed=state.phase==='finished'?saveGameSnapshot(state):state.completedGames||[];
 const totals=state.phase==='finished'?eveningTotals(state):state.eveningTotals||{};
 const gamesByPlayer=new Map(),pastStats=new Map(),wins=new Map();
 for(const g of completed){
  for(const r of g.result?.rows||[]){
   const games=gamesByPlayer.get(r.id)||[];
   games.push({id:g.id,game:g.game,rank:r.rank,score:r.score,points:r.points,reason:r.reason,status:g.result.status});
   gamesByPlayer.set(r.id,games);
   if(g.result.status!=='interrupted'&&r.rank===1&&r.points>0)wins.set(r.id,(wins.get(r.id)||0)+1);
  }
  for(const r of roundStatistics(g.rounds||[],g.participants?.length?g.participants:Object.values(totals))){
   const prior=pastStats.get(r.id)||{slowest:null,bestStreak:0};
   const times=[prior.slowest,r.slowest].filter(Number.isFinite);
   pastStats.set(r.id,{slowest:times.length?Math.max(...times):null,bestStreak:Math.max(prior.bestStreak,r.bestStreak)});
  }
 }
 const rows=Object.values(totals).filter(row=>row.played).map(row=>({id:row.id,name:row.name,points:row.points||0,correct:row.correct||0,played:row.played||0,average:row.timed?row.elapsed/row.timed:null,wins:wins.get(row.id)||0}));
 const general=competitionRanking(rows,row=>row.points);
 return {totals,gamesByPlayer,pastStats,officialById:new Map(general.map(row=>[row.id,row])),
  rankings:{general,answers:competitionRanking(rows,row=>row.correct),speed:competitionRanking(rows.filter(row=>Number.isFinite(row.average)),row=>-row.average),wins:competitionRanking(rows,row=>row.wins)}};
}
export function playerEveningDashboard(state,id,prepared=preparePlayerDashboard(state)){
 const personal=prepared.totals[id]||{},mine=prepared.officialById.get(id),past=prepared.pastStats.get(id);
 const times=[personal.slowest,past?.slowest].filter(Number.isFinite);
 return {rank:mine?.rank??null,participants:prepared.rankings.general.length,points:personal.points||0,games:prepared.gamesByPlayer.get(id)||[],correct:personal.correct||0,played:personal.played||0,average:personal.timed?personal.elapsed/personal.timed:null,best:personal.best??null,slowest:times.length?Math.max(...times):null,bestStreak:Math.max(personal.bestStreak||0,past?.bestStreak||0),wins:mine?.wins||0,spectator:state.phase==='finished'?mergeSpectatorStats(personal.spectator):mergeSpectatorStats(personal.spectator,state.spectatorStatistics?.[id]),rankings:prepared.rankings};
}
export function eveningGamePoints(state){
 if(state.phase!=='finished')return {};
 return Object.fromEntries(eveningGameResult(state).rows.map(row=>[row.id,row.points]));
}
export function eveningTotals(room){
 const totals={...room.eveningTotals};
 if(room.phase!=='finished')return totals;
 const stats=roundStatistics(room.history,room.teams,room.archivedStats);
 const results=eveningGameResult(room,stats);
 const statsById=new Map(stats.map(row=>[row.id,row]));
 const players=new Map(room.teams.map(player=>[player.id,player]));
 for(const row of results.rows){
  const player=players.get(row.id), measured=statsById.get(row.id), legacy=room.tyrolien?.scores?.[row.id];
  const prior=totals[row.id]||{};
  const played=legacy?.played??measured.played, correct=legacy?.points??measured.correct;
  const bestTimes=[prior.best,measured.best].filter(Number.isFinite);
  const slowTimes=[prior.slowest,measured.slowest].filter(Number.isFinite);
  totals[row.id]={id:row.id,name:player.name,avatar:player.avatar,
   games:(prior.games||0)+1,points:row.cumulative,scoringVersion:2,
   rawPoints:(prior.rawPoints??prior.points??0)+row.score,
   jokersEarned:(prior.jokersEarned||0)+(player.joker?.earned?.length||0),
   jokersUsed:(prior.jokersUsed||0)+(player.joker?.used?.length||0),
   correct:(prior.correct||0)+correct,played:(prior.played||0)+played,
   partial:(prior.partial||0)+measured.partial,wrong:(prior.wrong||0)+measured.wrong,
   absent:(prior.absent||0)+measured.absent,elapsed:(prior.elapsed||0)+(legacy?.elapsed??measured.elapsed),
   timed:(prior.timed||0)+(legacy?.points??measured.timed),best:bestTimes.length?Math.min(...bestTimes):null,
   slowest:slowTimes.length?Math.max(...slowTimes):null,bestStreak:Math.max(prior.bestStreak||0,measured.bestStreak||0),
   spectator:mergeSpectatorStats(prior.spectator,room.spectatorStatistics?.[row.id])};
 }
 return totals;
}
export function canCancelRound(state,question){
 const settings=state.settings||{};
 return Boolean(question&&['blind','covers','coversQuiz','soundtrack','timeline'].includes(state.musicGame)&&
  !state.mountain&&!settings.bingo&&!settings.chain&&!settings.survival&&(!settings.timelineMode||state.musicGame==='timeline')&&
  ['ready','playing','paused','buzzed'].includes(state.phase));
}
export function bingoQuestionId(state){return `bingo-round-${state.gameId?state.gameId+'-':''}${state.index}${state.bingoDrawSerial?'-'+state.bingoDrawSerial:''}`;}
export function rehearsalAnswerKey(state){
 const question=state?.questions?.[state.index];
 if(!question)return null;
 return JSON.stringify([state.gameId||state.questions[0]?.id||null,question.id,state.settings?.bingo?bingoQuestionId(state):state.index,state.listenStep||0]);
}
export function canSkipRound(state,question){
 if(!question||!['lobby','ready','playing','paused','buzzed'].includes(state.phase)||state.mountain?.pausedReveal!==undefined)return false;
 if(state.phase==='lobby'||state.settings?.bingo)return state.index+1<(state.questions?.length||state.total||0);
 return true;
}
export function canRestartRound(state,question){
 return canCancelRound(state,question)&&state.input!=='buzzer'&&['playing','paused'].includes(state.phase);
}
export function interruptedRound(state,now=Date.now()){
 if(!['playing','paused','buzzed'].includes(state.phase)||state.mountain?.pausedReveal!==undefined)return null;
 const trackId=(state.phase!=='playing'||now>=state.startAt)?state.questions?.[state.index]?.trackId:undefined;
 return {index:state.mountain?.round?state.mountain.round-1:state.index,status:'interrupted',...(trackId?{trackId}:{})};
}
export function snapshotGame(state){
 const rounds=[...(state.archivedRounds||[]),...(state.history||[])];
 const result=eveningGameResult(state);
 if(!rounds.length&&!result.rows.length&&(!state.gameId||!state.questions?.length||
    state.phase==='lobby'&&!state.startAt))return null;
 return {id:state.gameId||state.questions?.[0]?.id||'tyrolien-'+state.tyrolien?.round,game:state.musicGame||'blind',mode:state.mode,
  playlist:state.playlist?.slice(0,30)||[],status:state.phase,rounds,
  roundsPlayed:state.mountain?.roundsPlayed??rounds.length,
  scoreCorrections:state.scoreCorrections||[],
  interruptedRounds:[...(state.interruptedRounds||[]),...([interruptedRound(state)].filter(Boolean))],result,
  participants:state.teams.map(({id,name,avatar,score,eliminated})=>({id,name,avatar,score,eliminated,spectatorPoints:state.spectatorPoints?.[id]})),
  teams:state.mountain?.teams||state.tyrolien?.teams||state.roundTeamIdentities||[],
  assignments:state.mountain?Object.fromEntries((state.mountain.roster||[]).map(row=>[row.id,row.team]))
   :state.tyrolien?.assignments||state.randomTeamAssignments,
  points:Object.fromEntries(result.rows.map(row=>[row.id,row.points]))};
}
export function saveGameSnapshot(state){
 const snapshot=snapshotGame(state);
 return snapshot?[...(state.completedGames||[]).filter(game=>game.id!==snapshot.id),snapshot]:state.completedGames||[];
}
export function playedTrackIds(games){
 const ids=new Set();
 for(const game of games){
  for(const round of game.rounds||[])if(round.question?.trackId)ids.add(String(round.question.trackId));
  for(const round of game.interruptedRounds||[])if(round.trackId)ids.add(String(round.trackId));
 }
 return [...ids];
}
export function roundProgress(rounds){
 const latest=rounds.at(-1), previous=rounds.at(-2);
 const before=new Map(competitionRanking(previous?.results||[]).map(row=>[row.id,row.rank]));
 return competitionRanking(latest?.results||[]).map(row=>({...row,previousRank:before.get(row.id),gain:before.has(row.id)?before.get(row.id)-row.rank:0}));
}
export function musicPerformance(rounds){
 const dimensions={artist:new Map(),genre:new Map(),decade:new Map(),track:new Map()};
 for(const round of rounds){
  const q=round.question||{}, key=q.trackId||(q.title&&normalize(q.title+' '+(q.artist||'')));
  const labels={artist:q.artist,genre:q.genre,decade:q.year?String(Math.floor(q.year/10)*10):null,track:key};
  for(const [kind,label] of Object.entries(labels)){
   if(!label)continue;
   const values=dimensions[kind], row=values.get(label)||{name:kind==='track'?q.title||q.answer:label,total:0,correct:0,rounds:0};
   row.total+=round.results.length;
   row.correct+=round.results.filter(item=>roundOutcome(q,item.result)==='complete').length;
   row.rounds++;
   values.set(label,row);
  }
 }
 return Object.fromEntries(Object.entries(dimensions).map(([key,values])=>[key,[...values.values()].map(row=>({...row,rate:row.total?row.correct/row.total:0}))]));
}
export function eveningDistinctions(games,ranking=[]){
 const players=new Map(), awards=[];
 const entry=row=>{
  if(!players.has(row.id))players.set(row.id,{id:row.id,name:row.name,played:0,good:0,genres:new Set(),titles:new Set(),streak:0,
   accuracy:0,diesel:0,comeback:0,chases:0,recovery:0,invincible:0,fastest:Infinity,deadline:Infinity,solo:0});
  return players.get(row.id);
 };
 for(const {rounds=[],status,teams=[],assignments} of games){
  const local=new Map();
  let rank=new Map(), midRank=new Map();
  for(const [index,round] of rounds.entries()){
   const rows=round.results||[], q=round.question;
   const good=rows.filter(row=>roundOutcome(q,row.result)==='complete');
   for(const row of rows){
    const p=entry(row), result=row.result, outcome=roundOutcome(q,result);
    const run=local.get(row.id)||{good:0,played:0,streak:0,errors:0,recovering:false,first:0,firstGood:0,last:0,lastGood:0};
    local.set(row.id,run);
    p.played++;run.played++;
    const half=index<Math.floor(rounds.length/2)?'first':'last';
    run[half]++;
    if(outcome==='complete'){
     p.good++;run.good++;run[half+'Good']++;run.streak++;
     p.streak=Math.max(p.streak,run.streak);
     if(run.errors>=2)run.recovering=true;
     run.errors=0;
     if(run.recovering)p.recovery=Math.max(p.recovery,run.streak);
     if(q?.title)p.titles.add(q.trackId||normalize(q.title+' '+(q.artist||'')));
     if(q?.genre)p.genres.add(q.genre);
     if(Number.isFinite(responseElapsed(result)))p.fastest=Math.min(p.fastest,responseElapsed(result));
     if(Number.isFinite(result.remaining)&&result.remaining>=0)p.deadline=Math.min(p.deadline,result.remaining);
     if(good.length===1&&rows.length>=2)p.solo++;
    }else{run.streak=0;run.recovering=false;run.errors++;}
   }
   const after=competitionRanking(rows);
   for(const row of after){
    const previous=rank.get(row.id);
    if(previous!=null)entry(row).chases+=Math.max(0,previous-row.rank);
   }
   rank=new Map(after.map(row=>[row.id,row.rank]));
   if(index===Math.floor(rounds.length/2)-1)midRank=rank;
  }
  for(const [id,run] of local){
   const p=players.get(id);
   if(run.first>=2&&run.last>=2)p.diesel=Math.max(p.diesel,run.lastGood/run.last-run.firstGood/run.first);
   if(status==='finished'&&run.played>=5&&run.played===rounds.length&&run.good===run.played)p.invincible=Math.max(p.invincible,run.played);
   if(midRank.has(id)&&rank.has(id))p.comeback=Math.max(p.comeback,midRank.get(id)-rank.get(id));
  }
  if(assignments&&rounds.length>=5){
   for(const group of teams){
    const rates=rounds.map(round=>{
     const members=round.results.filter(row=>String(assignments[row.id])===String(group.id));
     return members.length>=2?members.filter(row=>roundOutcome(round.question,row.result)==='complete').length/members.length:null;
    }).filter(Number.isFinite);
    if(rates.length>=5&&rates.every(rate=>rate>=.5))awards.push({title:'Les Inséparables',name:group.name,detail:rates.length+' manches à au moins 50 %',id:null});
   }
  }
 }
 const award=(title,measure,format,minimum=1,ascending=false)=>{
  const rows=[...players.values()].map(player=>({player,value:measure(player)})).filter(row=>Number.isFinite(row.value)&&row.value>=minimum);
  rows.sort((a,b)=>ascending?a.value-b.value:b.value-a.value);
  for(const {player,value} of rows.filter(row=>row.value===rows[0]?.value))awards.push({title,id:player.id,name:player.name,detail:format(value)});
 };
 const pct=value=>Math.round(100*value)+' %';
 const sec=value=>(value/1000).toFixed(2)+' s';
 award('L’Éclair',p=>p.fastest,sec,0,true);
 award('Le Diesel',p=>p.diesel,v=>'+'+pct(v),.001);
 const top=ranking[0]?.points;
 const contributors=new Set(games.flatMap(game=>game.result?.rows.filter(row=>row.points>0).map(row=>row.id)||[]));
 for(const row of ranking.filter(row=>top>0&&row.points===top&&contributors.has(row.id)))awards.push({title:'Le Patron',id:row.id,name:row.name,detail:top+' points de soirée'});
 award('En Feu',p=>p.streak,v=>v+' bonnes de suite',3);
 award('La Remontada',p=>p.comeback,v=>'+'+v+' places');
 award('Le Sniper',p=>p.played>=5?p.good/p.played:0,pct,.001);
 award('L’Encyclopédie',p=>p.titles.size,v=>v+' titres distincts',3);
 award('L’Invincible',p=>p.invincible,v=>v+' manches sans faute',5);
 award('Le Mélomane',p=>p.genres.size,v=>v+' genres reconnus',2);
 award('In Extremis',p=>p.deadline,v=>sec(v)+' avant la fin',0,true);
 award('Le Solitaire',p=>p.solo,v=>v+' manche(s) en solo');
 award('Le Chasseur',p=>p.chases,v=>v+' places gagnées en cours de jeu');
 award('Le Roi du Retour',p=>p.recovery,v=>v+' bonnes après deux erreurs',2);
 return awards;
}
export function roundSuccessRates({played,correct,partial}){
 if(!played)return {complete:null,partial:null,atLeastPartial:null};
 const percent=count=>Math.round(100*count/played);
 return {complete:percent(correct),partial:percent(partial),atLeastPartial:percent(correct+partial)};
}
export function roundStatistics(history,teams,previous) {
 const rows=new Map(teams.map(({id,name})=>[id,{id,name,correct:0,wrong:0,absent:0,
  played:0,partial:0,timed:0,elapsed:0,best:null,slowest:null,last:null,fastest:0,streak:0,bestStreak:0,...previous?.[id],
  bonuses:previous?.[id]?.bonuses?{...previous[id].bonuses}:previous?.[id]?.played?null:{speed:0,streak:0,joker:0}}]));
 for(const round of history||[]){
  let fastest=Infinity;
  const timed=[];
  for(const {id,result} of round.results){
   const row=rows.get(id);
   if(!row)continue;
   const elapsed=responseElapsed(result);
   row.last=elapsed??null;
   row.played++;
   if(row.bonuses){
    row.bonuses.speed+=result.breakdown?.speed||0;
    row.bonuses.streak+=result.breakdown?.streak||0;
    row.bonuses.joker+=result.breakdown?.joker||0;
   }
   const outcome=roundOutcome(round.question,result);
   if(outcome==='complete'){
    row.correct++;
    row.bestStreak=Math.max(row.bestStreak,++row.streak);
    if(Number.isFinite(elapsed)){
     row.elapsed+=elapsed;
     row.timed++;
     row.best=Math.min(row.best??Infinity,elapsed);
     row.slowest=Math.max(row.slowest??0,elapsed);
     fastest=Math.min(fastest,elapsed);
     timed.push([row,elapsed]);
    }
   }else{
    row.streak=0;
    if(outcome==='partial')row.partial++;
    else if(outcome==='wrong')row.wrong++;
    else row.absent++;
   }
  }
  for(const [row,elapsed] of timed)if(elapsed===fastest)row.fastest++;
 }
 return [...rows.values()].map(row=>({...row,average:row.timed?row.elapsed/row.timed:null}));
}
export function shuffleSongs(catalog) {
 const songs=[...catalog];
 for(let i=songs.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [songs[i],songs[j]]=[songs[j],songs[i]];
 }
 return songs;
}
function timelineMode(input){
 return ['collective','individual'].includes(input)?input:undefined;
}
function timelineSong(question){
 return {id:question.id,title:question.title,artist:question.artist,year:question.year};
}
function timelineInsert(cards,question){
 cards.push(timelineSong(question));
 cards.sort((left,right)=>left.year-right.year);
}
function timelineCards(state,team){
 return state.settings.timelineMode==='individual'?team?.timelineCards||[]:state.timelineCards||[];
}
export function inChronologicalOrder(cards,slot,year){
 return (cards[slot-1]?.year??-Infinity)<=year&&year<=(cards[slot]?.year??Infinity);
}
function timelineSlots(cards,question){
 const total=cards.length+1;
 if(total<=5)return Array.from({length:total},(_,slot)=>slot);
 const valid=cards.findIndex(card=>card.year>=question.year);
 const firstValid=valid===-1?cards.length:valid;
 const earliest=Math.max(0,firstValid-4), latest=Math.min(firstValid,total-5);
 const offset=[...question.id].reduce((value,char)=>(value*31+char.charCodeAt(0))>>>0,0);
 const start=earliest+offset%(latest-earliest+1);
 return Array.from({length:5},(_,index)=>start+index);
}
function compatibleJokers(state,question){
 if(!state.settings.jokers||state.mode!=='phone'||state.input==='buzzer'||state.settings.bingo||state.settings.chain)return [];
 if(state.settings.timelineMode)return ['decade','double'];
 if(state.settings.survival)return ['life','shield','half'];
 if(question.target==='coverChoice')return ['half','retry'];
 if(question.target==='coversQuiz')return ['half','retry','double'];
 if(question.target==='soundtrack')return ['half','double'];
 return state.input==='qcm'?['double','retry']:['double'];
}
function jokerProgress(state,question){
 const available=compatibleJokers(state,question);
 if(!available.length)return;
 const fastest=state.mountain?null:state.teams.filter(team=>state.answers[team.id]?.correct&&Number.isFinite(state.answers[team.id].elapsed))
  .sort((left,right)=>state.answers[left.id].elapsed-state.answers[right.id].elapsed)[0]?.id;
 state.jokerAwards=0;
 for(const team of state.teams){
  const joker=team.joker??={correct:0,fastest:0,earned:[],used:[]};
  if(joker.held||joker.armed)continue;
  joker.correct=state.answers[team.id]?.correct?joker.correct+1:0;
  joker.fastest=fastest===team.id?joker.fastest+1:0;
  if(joker.correct<4&&joker.fastest<2)continue;
  const compatible=available.filter(kind=>kind!=='life'&&kind!=='shield'||!team.eliminated);
  if(!compatible.length)continue;
  joker.held=compatible[Math.floor(Math.random()*compatible.length)];
  joker.earned.push(joker.held);
  state.jokerAwards++;
 }
}
function applyJoker(state,question,team){
 const joker=team?.joker,kind=joker?.held;
 if(!kind||!compatibleJokers(state,question).includes(kind))return false;
 const prior=state.answers[team.id];
 if(kind==='retry'&&(!prior?.attempts||prior.correct))return false;
 if(kind==='half'&&(prior?.attempts||question.options.length<3))return false;
 if(kind==='life'&&(team.eliminated||team.lives>=state.settings.survivalLives))return false;
 if(kind==='shield'&&team.eliminated)return false;
 if((kind==='double'||kind==='shield')&&(prior?.attempts||joker.armed))return false;
 switch(kind){
  case 'life': team.lives++;break;
  case 'retry': joker.extraAttempt=true;break;
  case 'double':
  case 'shield': joker.armed=kind;break;
  case 'half': joker.hidden=question.options.filter(option=>option!==question.answer).slice(0,Math.floor((question.options.length-1)/2));break;
  case 'decade': joker.decade=Math.floor(question.year/10)*10;break;
 }
 joker.used.push(kind);
 joker.held=undefined;
 joker.correct=0;
 joker.fastest=0;
 return true;
}

export function gameSettings(input={}){return {chain:input.chain===true,chainCycle:input.chainCycle===6?6:3,jokers:input.jokers===true,bingo:input.bingo===true,bingoQcm:input.bingoQcm===true,survival:input.survival===true,survivalSuddenDeath:input.survivalSuddenDeath===true,timelineMode:timelineMode(input.timelineMode),timelineAnchor:timelineMode(input.timelineMode)?input.timelineAnchor:undefined,survivalLives:Math.max(1,Math.min(5,Math.trunc(Number(input.survivalLives)||3))),listening:input.listening==='progressive'?'progressive':'continuous',duration:Math.max(5,Math.min(90,Number(input.duration)||30)),titlePoints:Math.max(1,Math.min(1000,Number(input.titlePoints)||50)),artistPoints:Math.max(1,Math.min(1000,Number(input.artistPoints)||50)),speed:input.speed!==false,streak:input.streak!==false,rebuzz:['round','none','3','5','10'].includes(String(input.rebuzz))?String(input.rebuzz):'round',resume:input.resume==='manual'?'manual':'auto',autoHost:input.autoHost===true,autoNext:input.autoNext===true,autoNextSeconds:Math.max(3,Math.min(60,Math.trunc(Number(input.autoNextSeconds)||8)))};}
// A musical identity is independent of the random round ID and the edition.
export function musicIdentityKeys(question){
 const title=normalize(baseVersionTitle(question?.title));
 const artist=normalize(question?.artist);
 return [...(question?.compositionMbid?['work:'+question.compositionMbid]:[]),...(question?.versionGroup?['group:'+question.versionGroup]:[]),...(question?.referenceId?['group:'+question.referenceId]:[]),...(question?.trackId!=null&&String(question.trackId).trim()?['track:'+String(question.trackId)]:[]),...(title&&artist?['song:'+artist+'|'+title]:[])];
}
export function uniqueMusicQuestions(questions){
 const seen=new Set();
 return questions.filter(question=>{
  const keys=musicIdentityKeys(question);
  if(keys.some(key=>seen.has(key)))return false;
  keys.forEach(key=>seen.add(key));
  return true;
 });
}
export function createGame(questions, teams=[], mode='phone', input='qcm', settings={}) {
 if(mode!=='phone')throw Error('Les parties se jouent sur téléphone.');
 return {version:2,gameId:randomUUID(),questions:structuredClone(questions),teams:teams.map((t,i)=>({id:t.id||String(i),name:t.name||t,score:0,key:t.key||String(i+1),streak:0})),mode,input,settings:gameSettings(settings),index:0,phase:'lobby',buzz:null,blocked:[],cooldowns:{},claimed:{},answers:{},pending:{},startAt:0,endAt:0,remaining:0,event:null,revision:0,history:[],listenStep:0,audioElapsed:0};
}
export function isOutOfCompetition(room,id){
 if(room.teams?.some(t=>t.id===id&&t.eliminated))return true;
 const mountain=room.mountain;
 if(!mountain?.separateSpectatorPoints)return false;
 const group=mountain.roster?.find(row=>row.id===id)?.team??(room.teams?.some(t=>t.id===id)&&mountain.team);
 return mountain.teams.some(t=>t.id===group&&t.eliminated);
}
// The displayed pot already includes its bonus. Recalculate from the base
// after each correct answer so previous bonuses never earn interest.
function updateChainPot(team,points,progressive){
 const base=(team.unbanked||0)-(team.chainBonus||0);
 if(!points){
  team.unbanked=0;
  if(progressive){team.chainRun=0;team.chainBonus=0;}
  return;
 }
 if(progressive){
  team.chainRun=Math.min(6,(team.chainRun||(base?1:0))+1);
  team.chainBonus=Math.round((base+points)*(team.chainRun-1)/10);
 }
 team.unbanked=base+points+(team.chainBonus||0);
}

function secureChainPot(state,team,final=false){
 if(!team.unbanked)return;
 const key=final?'chainFinalBank':'chainBanked';
 const bank=state[key]??={};
 bank[team.id]=(bank[team.id]||0)+team.unbanked;
 if(team.chainBonus)(state.chainBankBonus??={})[team.id]=team.chainBonus;
 team.score+=team.unbanked;
 updateChainPot(team,0,state.settings.chainCycle===6);
}

export function chainVoteStatistics(room){
 if(!room.settings?.chain||room.phase!=='reveal'||!room.chainVote)return undefined;
 const recent=(room.history||[]).slice(-(room.settings.chainCycle===6?6:3));
 const results=new Map();
 for(const round of recent)for(const {id,result} of round.results){
  if(!result.correct)continue;
  const stats=results.get(id)||{correct:0,timed:0,elapsed:0};
  stats.correct++;
  const elapsed=responseElapsed(result);
  if(Number.isFinite(elapsed)){
   stats.timed++;
   stats.elapsed+=elapsed;
  }
  results.set(id,stats);
 }
 return room.teams.filter(team=>!team.eliminated).map(({id,score})=>{
  const stats=results.get(id);
  return {id,score,correct:stats?.correct??0,total:recent.length,average:stats?.timed?stats.elapsed/stats.timed:null};
 });
}
export function hostPlayerControl(room,playerId,now=Date.now()){
 if(!room.hostPlayer||room.hostPlayer!==playerId||room.mode!=='phone'||room.input==='buzzer'||!room.questions?.[room.index])return null;
 const active=room.teams.filter(t=>!isOutOfCompetition(room,t.id));
 if(room.phase==='playing'&&now>=room.startAt&&now<room.endAt&&active.length&&active.every(t=>room.answers?.[t.id]?.attempts>0))return {action:'reveal',notBefore:room.startAt};
 if(room.phase!=='reveal')return null;
 if(room.chainVote)return active.every(t=>Object.hasOwn(room.chainVote,t.id))?{action:'close-vote',notBefore:0}:null;
 if(room.mountain?.phase==='vote')return null;
 return {action:'next',notBefore:room.mountain?.showUntil||0};
}
export function returnToLobby(game, eveningTotals, teamResults=game.teamResults) {
 const next=createGame([],game.teams,game.mode,game.input);
 next.teams=next.teams.map((team,index)=>({
  ...team,token:game.teams[index].token,avatar:game.teams[index].avatar
 }));
 return {...next,code:game.code,hostHash:game.hostHash,expires:game.expires,hostPlayer:game.hostPlayer,
  teamPlan:game.teamPlan?{...game.teamPlan,gather:false,open:false}:undefined,
  teamResults,eveningTotals,completedGames:saveGameSnapshot(game),showAnimations:game.showAnimations,karaokeConfig:game.karaokeConfig,karaokeStats:game.karaokeStats,
  revision:(game.revision||0)+1,event:{type:'salon',id:randomUUID()}};
}
export function setRuleCue(game,action,now){
 if(game.phase!=='lobby'||!game.musicGame||!game.questions?.[game.index]||!game.gameId||game.gameId!==action.gameId||
    !Number.isInteger(action.step)||action.step< -1||action.step>2||typeof action.running!=='boolean'||action.running&&action.step===-1)return game;
 return {...game,revision:(game.revision||0)+1,ruleCue:{step:action.step,running:action.running,at:now}};
}
export function applyAction(game, action, now=Date.now()) {
 if(action.type==='rule-cue')return setRuleCue(game,action,now);
 // Une réponse Bingo ne modifie ni les cartons ni l'historique.
 const bingoMark=action.type==='bingo-mark'&&game.settings?.bingo&&game.mode==='phone'&&game.input==='qcm';
 const liveAnswer=action.type==='answer'&&game.phase==='playing'&&game.mode==='phone'&&(!game.settings?.bingo||game.settings?.bingoQcm);
 const liveVote=action.type==='chain-vote'&&game.phase==='reveal'&&game.chainVote;
 const s=liveVote?{...game,chainVote:{...game.chainVote}}
  :bingoMark||liveAnswer?{...game,answers:{...game.answers},pending:{...game.pending}}:structuredClone(game);
 if(liveAnswer&&Object.hasOwn(s.answers,action.team))s.answers[action.team]=structuredClone(s.answers[action.team]);
 const q=s.questions[s.index];s.settings=gameSettings(s.settings);s.history??=[];s.cooldowns??={};s.claimed??={};
 if(action.questionId&&action.questionId!==q?.id)return game;
 const emit=(type,extra={})=>{s.event={type,id:randomUUID(),...extra};};
 const roundResult=id=>s.answers[id]??={parts:[],breakdown:{title:0,artist:0,answer:0,speed:0,streak:0},total:0,attempts:0};
 const award=(id,part)=>{const r=roundResult(id);if(r.parts.includes(part))return;r.parts.push(part);const factor=isProgressive(s,q)?[1,.8,.6,.4][s.listenStep||0]:1;const fixedChain=s.settings.chain&&s.settings.chainCycle===6;const points=fixedChain?80+10*(s.history.length%6):Math.round(factor*(part==='title'?s.settings.titlePoints:part==='artist'?s.settings.artistPoints:(q.points||100)));r.breakdown[part]=points;r.total+=points;if(r.parts.length===1){const speed=!fixedChain&&s.settings.speed&&!isProgressive(s,q)?Math.round(50*Math.max(0,Math.min(1,(s.phase==='buzzed'?s.remaining:s.endAt-now)/((q.duration||s.settings.duration)*1000)))):0;const streak=!fixedChain&&s.settings.streak&&!(s.settings.bingo&&s.questions.length===BINGO_DRAW_SIZE)?Math.min(5,s.teams.find(t=>t.id===id)?.streak||0)*10:0;r.breakdown.speed=speed;r.breakdown.streak=streak;r.total+=speed+streak;}s.pending[id]=r.total;};
 const bingo=s.settings.bingo&&s.mode==='phone'&&s.input==='qcm';
 const chain=s.settings.chain&&s.mode==='phone'&&s.input==='qcm';
 const timeline=s.settings.timelineMode;
 const survival=s.settings.survival&&s.mode==='phone'&&s.input==='qcm';
 const reveal=()=>{
  if(s.spectatorAnswers){
   s.spectatorPoints??={};
   for(const [id,result] of Object.entries(s.spectatorAnswers)){
    s.spectatorPoints[id]=(s.spectatorPoints[id]||0)+result.total;
    s.spectatorStatistics??={};
    s.spectatorStatistics[id]=mergeSpectatorStats(s.spectatorStatistics[id],spectatorRoundStats(q,result));
   }
  }
  if(timeline){
   if(timeline==='collective')timelineInsert(s.timelineCards,q);
   for(const team of s.teams){
    const result=s.answers[team.id];
    if(result?.correct){
     team.timelineElapsed=(team.timelineElapsed||0)+result.elapsed;
     if(timeline==='individual')timelineInsert(team.timelineCards,q);
    }
   }
  }
  if(bingo){
   const correct=Object.entries(s.answers).filter(([,answer])=>answer.correct);
   const best=Math.min(...correct.map(([,answer])=>answer.elapsed));
   s.bingoFastest=correct.filter(([,answer])=>answer.elapsed===best).map(([id])=>id);
   s.bingoProgressions=[];
   for(const team of s.teams){
    const previous=bingoProgress(team.bingo).total;
    if(!team.bingo.card.some(song=>song.id===q.id)||team.bingo.marked.includes(q.id))continue;
    team.bingo.marked.push(q.id);
    const progress=bingoProgress(team.bingo);
    const count=progress.total;
    if(count>previous){
     const completed=count-previous;
     const cells=new Map(team.bingo.card.map(({id},index)=>[id,index]));
     const lines=progress.lines.filter(line=>line.includes(q.id)).map(line=>line.map(id=>cells.get(id)));
     s.bingoProgressions.push({id:team.id,previous,count,linesCompleted:completed,bonus:0,spotlight:{size:progress.size,cell:cells.get(q.id),lines}});
    }
   }
   s.bingoMilestones??=[];
   for(let goal=s.bingoMilestones.length+1;goal<=3;goal++){
    const winners=s.bingoProgressions.filter(({count})=>count>=goal);
    if(!winners.length)break;
    for(const progression of winners){
     const bonus=s.questions.length===BINGO_DRAW_SIZE?BINGO_MILESTONE_BONUSES[goal]:BINGO_LINE_BONUS;
     progression.bonus+=bonus;
     const result=roundResult(progression.id);
     result.breakdown.bingoLine=(result.breakdown.bingoLine||0)+bonus;
     result.total+=bonus;
     s.pending[progression.id]=(s.pending[progression.id]||0)+bonus;
    }
    s.bingoMilestones.push({rows:goal,winners:winners.map(({id})=>id),index:s.index});
    }
    if(s.questions.length===BINGO_DRAW_SIZE&&!s.bingoMilestones.some(goal=>goal.rows===4)){
     const full=s.bingoProgressions.filter(p=>s.teams.find(t=>t.id===p.id)?.bingo.marked.length===BINGO_CARD_SIZE);
     if(full.length){
      for(const p of full){const bonus=BINGO_MILESTONE_BONUSES[4],r=roundResult(p.id);p.bonus+=bonus;r.breakdown.bingoLine=(r.breakdown.bingoLine||0)+bonus;r.total+=bonus;s.pending[p.id]=(s.pending[p.id]||0)+bonus;}
      s.bingoMilestones.push({rows:4,winners:full.map(p=>p.id),index:s.index});
     }
    }
   }
  if(survival){
   const active=s.teams.filter(t=>!t.eliminated);
   const outcomes=[];
   for(const team of active){
    const lives=team.lives??s.settings.survivalLives;
    const correct=s.answers[team.id]?.correct===true;
    const protectedLife=!correct&&team.joker?.armed==='shield';
    team.lives=Math.max(0,lives-(correct||protectedLife?0:1));
    team.eliminated=team.lives===0;
    const status=team.eliminated?'eliminated':correct?'safe':protectedLife?'shield':'lost';
    outcomes.push({id:team.id,status,answered:!!s.answers[team.id]?.attempts});
   }
   const survivors=active.filter(t=>!t.eliminated);
   if(survivors.length===1)s.survivalWinner=survivors[0].id;
   const replay=survivors.length===0&&active.length>0;
   if(replay){
    for(const team of active){team.lives=1;team.eliminated=false;}
   }
   if(s.settings.survivalSuddenDeath&&!s.survivalWinner&&(s.history.length+1>=15||s.index===s.questions.length-1||s.survivalTieBreak)){
    s.survivalTieBreak=true;
    const candidates=active.filter(t=>!t.eliminated&&s.answers[t.id]?.correct).sort((a,b)=>(responseElapsed(s.answers[a.id])??Infinity)-(responseElapsed(s.answers[b.id])??Infinity));
    const first=candidates[0],second=candidates[1];
    if(first&&(!second||responseElapsed(s.answers[first.id])<responseElapsed(s.answers[second.id]))){
     s.survivalWinner=first.id;
     for(const t of active)if(t.id!==first.id&&!t.eliminated){t.eliminated=true;t.lives=0;const outcome=outcomes.find(row=>row.id===t.id);outcome.status='eliminated';outcome.tiebreak=true;}
    }
   }
   s.survivalRound={replay,outcomes,tiebreak:s.survivalTieBreak||undefined};
  }
  if(chain){
   const active=s.teams.filter(t=>!t.eliminated);
   const lastRound=s.index===s.questions.length-1;
   for(const team of active){
    updateChainPot(team,s.answers[team.id]?.correct?s.pending[team.id]:0,s.settings.chainCycle===6);
    if(lastRound)secureChainPot(s,team,true);
   }
   s.chainVote=!lastRound&&(s.settings.chainCycle===6?s.history.length+1:s.index+1)%s.settings.chainCycle===0&&active.length>2?{}:null;
  }
  for(const t of s.teams){
   const points=s.pending[t.id]||0;
   if(!chain)t.score+=points;
   if(t.joker?.armed==='double'&&points>0){
    s.answers[t.id].breakdown.joker=points;
    if(timeline)t.timelineBonus=(t.timelineBonus||0)+points;
    else t.score+=points;
   }
   if(t.joker){
    if(t.joker.armed==='double'&&points>0||t.joker.armed==='shield'&&!s.answers[t.id]?.correct)t.joker.armed=undefined;
    t.joker.extraAttempt=false;
    t.joker.hidden=undefined;
    t.joker.decade=undefined;
   }
   t.streak=roundOutcome(q,s.answers[t.id])==='complete'?(t.streak||0)+1:0;
  }
  jokerProgress(s,q);
  const eligible=survival?new Set(s.survivalRound.outcomes.map(row=>row.id)):s.mountain?.separateSpectatorPoints?new Set(s.teams.filter(t=>!isOutOfCompetition(s,t.id)).map(t=>t.id)):null;
  const inChain=chain?new Set(s.teams.filter(team=>!team.eliminated).map(team=>team.id)):null;
  s.pending={};s.phase='reveal';s.buzz=null;s.history.push({index:s.index,bingoProgressions:bingo?s.bingoProgressions:undefined,survivalRound:survival?s.survivalRound:undefined,question:{id:q.id,trackId:q.trackId,clipStart:q.clipStart,year:q.year,genre:q.genre,target:q.target,duration:q.duration,prompt:q.prompt,title:q.title,artist:q.artist,answer:q.answer,options:q.options,provider:q.provider,link:q.link,explanation:q.explanation,credit:q.credit,theme:q.theme},results:s.teams.filter(t=>(!eligible||eligible.has(t.id))&&(!inChain||inChain.has(t.id))).map(t=>({id:t.id,name:t.name,score:t.score,result:s.answers[t.id]||{parts:[],total:0,breakdown:{}}}))});emit('reveal');s.nextAt=s.chainVote?(s.settings.autoHost?now+30000:0):(s.settings.autoHost||s.settings.autoNext)?now+1000*Math.max(q.target==='soundtrack'?6:0,s.settings.autoNextSeconds||8):0;};
 const continueRound=()=>{s.buzz=null;if(s.settings.resume==='manual'){s.phase='paused';}else{s.phase='playing';s.startAt=now;s.endAt=now+s.remaining;}};
 if(action.type==='play'&&['lobby','ready'].includes(s.phase)&&q&&(!(survival||chain)||s.teams.length>=(chain?3:2))){
  if(timeline&&s.phase==='lobby'){
   const first=s.settings.timelineAnchor;
   if(!first||!Number.isInteger(first.year))return game;
   if(timeline==='collective')s.timelineCards=[first];
   else for(const team of s.teams)team.timelineCards=[{...first}];
  }
  if(survival&&s.phase==='lobby'){
   for(const team of s.teams)team.lives=s.settings.survivalLives;
  }
  if(bingo&&s.phase==='lobby'){
   if(![BINGO_CARD_SIZE,BINGO_DRAW_SIZE].includes(s.questions.length))return game;
   const permutations=new Set();
   const catalog=s.questions.map(({id,title,artist,target,answer})=>({id,title,artist,...(target==='screenWork'?{work:answer}:{})}));
   for(const team of s.teams){
    let card,key;
    do{
     card=shuffleSongs(catalog).slice(0,BINGO_CARD_SIZE);
     key=JSON.stringify(catalog.length===BINGO_CARD_SIZE?card.map(song=>song.id):card.map(song=>song.id).sort());
    }while(permutations.has(key));
    permutations.add(key);
    team.bingo={card,marked:[]};
   }
  }
  if(bingo&&Number.isFinite(action.sourceDuration)){
   q.duration=Math.min(30,Math.max(.25,action.sourceDuration));
  }
  if(chain){s.chainResult=null;s.chainBanked={};delete s.chainBankBonus;}
  if(survival&&s.settings.survivalSuddenDeath){const n=s.history.length+1;q.duration=Math.min(q.duration||s.settings.duration,s.survivalTieBreak||n>15?5:n>10?10:n>5?20:30);}
  s.phase='playing';s.listenStep=0;s.audioElapsed=0;s.startAt=now+3000;s.endAt=s.startAt+(q.duration||s.settings.duration)*1000;s.buzz=null;s.blocked=[];s.cooldowns={};s.claimed={};s.answers={};s.spectatorAnswers=undefined;s.pending={};emit('start');}
 else if(action.type==='pause'&&s.phase==='playing'&&now>=s.startAt){s.remaining=Math.max(0,s.endAt-now);s.audioElapsed=(s.audioElapsed||0)+Math.max(0,now-s.startAt);s.phase='paused';emit('pause');}
 else if(action.type==='resume'&&s.phase==='paused'){s.phase='playing';s.startAt=now;s.endAt=now+s.remaining;emit('resume');}
 else if(action.type==='buzz'&&isBuzzer(s)&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt&&s.teams.some(t=>t.id===action.team)&&!s.blocked.includes(action.team)&&(s.cooldowns[action.team]||0)<=now){s.buzz=action.team;s.remaining=s.endAt-now;s.audioElapsed=(s.audioElapsed||0)+Math.max(0,now-s.startAt);s.phase='buzzed';emit('buzz',{team:action.team});}
 else if(action.type==='listen-more'&&isProgressive(s,q)&&['playing','paused'].includes(s.phase)&&now>=s.startAt&&(s.phase==='paused'||now<s.endAt)&&(s.listenStep||0)<LISTEN_STEPS.length-1){s.listenStep=(s.listenStep||0)+1;s.audioElapsed=0;s.phase='playing';s.startAt=now+1000;s.endAt=s.startAt+(q.duration||s.settings.duration)*1000;s.blocked=[];s.cooldowns={};for(const r of Object.values(s.answers))r.attempts=0;emit('listen');}
 else if(action.type==='judge'&&s.phase==='buzzed'){
  const id=s.buzz;if(action.correct){const wanted=targets(q),requested=action.part&&action.part!=='both'?[action.part]:wanted;const fresh=requested.filter(p=>wanted.includes(p)&&!s.claimed[p]);if(!fresh.length)return game;const result=roundResult(id);result.attempts++;result.responded=true;result.elapsed=s.audioElapsed;result.remaining=s.remaining;for(const p of fresh){award(id,p);s.claimed[p]=id;}if(wanted.every(p=>s.claimed[p])){reveal();s.event.type='correct';s.event.team=id;}else{continueRound();emit('partial',{team:id});}}
  else{const result=roundResult(id);result.attempts++;result.responded=true;if(s.settings.rebuzz==='round')s.blocked.push(id);else if(s.settings.rebuzz!=='none')s.cooldowns[id]=now+Number(s.settings.rebuzz)*1000;if(s.blocked.length>=s.teams.length){if(isProgressive(s,q)&&(s.listenStep||0)<LISTEN_STEPS.length-1){s.buzz=null;s.phase='paused';emit('wrong');}else reveal();}else{continueRound();emit('wrong');}}
 }
 else if(bingo&&s.settings.bingoQcm&&action.type==='answer'&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt){
  const card=s.teams.find(t=>t.id===action.team)?.bingo;
  if(!card||s.answers[action.team]||!q.options?.includes(action.answer))return game;
  const result=roundResult(action.team);
  result.attempts=1;result.responded=true;result.selectedChoice=action.answer;result.elapsed=(s.audioElapsed||0)+now-s.startAt;
  result.correct=normalize(action.answer)===normalize(q.answer);
  if(result.correct){
   const present=card.card.some(song=>song.id===q.id);const base=present?50:20;
   const speed=present&&s.settings.speed?Math.round(50*Math.max(0,Math.min(1,(s.endAt-now)/((q.duration||s.settings.duration)*1000)))):0;
   result.parts.push('answer');result.breakdown.answer=base;result.breakdown.speed=speed;result.total=base+speed;s.pending[action.team]=result.total;
  }
 }
 else if(bingo&&!s.settings.bingoQcm&&action.type==='bingo-mark'&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt){
  const card=s.teams.find(t=>t.id===action.team)?.bingo;
  if(!card||s.answers[action.team]||card.marked.includes(action.song)||!card.card.some(song=>song.id===action.song))return game;
  const result=roundResult(action.team);
  result.attempts=1;
  result.elapsed=(s.audioElapsed||0)+now-s.startAt;
  result.selectedSong=action.song;
  result.correct=action.song===q.id;
  if(result.correct)award(action.team,q.target==='artist'?'artist':'title');
 }
 else if(chain&&action.type==='chain-bank'&&(s.settings.chainCycle===6?s.phase==='reveal':s.phase==='playing'&&now>=s.startAt&&now<s.endAt)){
  const team=s.teams.find(t=>t.id===action.team&&!t.eliminated);
  if(!team?.unbanked||(s.settings.chainCycle!==6&&s.answers[team.id]))return game;
  secureChainPot(s,team);
 }
 else if(chain&&action.type==='chain-vote'&&s.phase==='reveal'&&s.chainVote){
  const active=s.teams.filter(t=>!t.eliminated);
  if(action.team===action.candidate||s.chainVote[action.team]||!active.some(t=>t.id===action.team)||!active.some(t=>t.id===action.candidate))return game;
  s.chainVote[action.team]=action.candidate;
  if(s.settings.autoHost&&active.every(t=>s.chainVote[t.id]))s.nextAt=now+1000;
 }
 else if(action.type==='joker'&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt){
  const team=s.teams.find(team=>team.id===action.team);
  if((survival&&team?.eliminated)||!applyJoker(s,q,team))return game;
 }
 else if(timeline&&action.type==='answer'&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt){
  const team=s.teams.find(entry=>entry.id===action.team);
  if(!team||s.answers[team.id]||typeof action.answer!=='string'||!/^\d{1,3}$/.test(action.answer))return game;
  const cards=timelineCards(s,team),slot=Number(action.answer);
  if(!timelineSlots(cards,q).includes(slot))return game;
  const counts=s.timelinePlacements?.index===s.index?{...s.timelinePlacements.counts}:{};
  counts[slot]=(counts[slot]||0)+1;
  s.timelinePlacements={index:s.index,counts};
  const result=roundResult(team.id);
  result.correct=inChronologicalOrder(cards,slot,q.year);
  if(!result.correct){
   const boundary=cards[slot-1]?.year>q.year?cards[slot-1].year:cards[slot].year;
   result.misplacement={slot,boundary};
  }
  result.attempts=1;
  result.elapsed=(s.audioElapsed||0)+now-s.startAt;
  if(result.correct){
   result.parts.push('answer');
   result.breakdown.answer=result.total=s.pending[team.id]=1;
  }
 }
 else if((chain||survival||s.mountain?.separateSpectatorPoints)&&action.type==='answer'&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt&&isOutOfCompetition(s,action.team)){
  if(s.input==='text'){
   const id=action.team,wanted=targets(q),prior=s.spectatorAnswers?.[id];
   if((prior?.attempts||0)>=5||prior&&wanted.every(p=>prior.parts?.includes(p)))return game;
   const values=wanted[0]!=='answer'&&q.title&&q.artist?{title:action.title,artist:action.artist}:{[wanted[0]]:action.answer};
   if(!Object.values(values).some(v=>typeof v==='string'&&v.trim()))return game;
   const result={attempts:(prior?.attempts||0)+1,parts:[...(prior?.parts||[])],total:prior?.total||0};
   for(const part of wanted){if(result.parts.includes(part))continue;const expected=part==='title'?q.title:part==='artist'?q.artist:q.answer;const aliases=part==='artist'?(q.artistAliases||[]):part==='title'?(q.titleAliases||[]):(q.aliases||[]);if(matches(String(values[part]||'').trim().slice(0,180),expected,aliases)){result.parts.push(part);result.total+=part==='title'?s.settings.titlePoints:part==='artist'?s.settings.artistPoints:q.points||100;}}
   result.correct=result.parts.length>0;result.elapsed=now-s.startAt;
   if(wanted.every(part=>result.parts.includes(part)))result.completedElapsed=result.elapsed;
   s.spectatorAnswers={...s.spectatorAnswers,[id]:result};
  }else{
  if(s.spectatorAnswers?.[action.team]||!q.options?.includes(action.answer))return game;
  const [part]=targets(q);
  const expected=part==='title'?q.title:part==='artist'?q.artist:q.answer;
  const correct=normalize(action.answer)===normalize(expected);
  const points=chain&&s.settings.chainCycle===6?80+10*(s.history.length%6):part==='title'?s.settings.titlePoints:part==='artist'?s.settings.artistPoints:q.points||100;
  s.spectatorAnswers={...s.spectatorAnswers,[action.team]:{attempts:1,correct,selectedChoice:action.answer,total:correct?points:0,elapsed:now-s.startAt}};
  }
 }
 else if(!bingo&&action.type==='answer'&&s.mode==='phone'&&['text','qcm'].includes(s.input)&&s.phase==='playing'&&now>=s.startAt&&now<s.endAt&&s.teams.some(t=>t.id===action.team&&(!(chain||survival)||!t.eliminated))){
  const id=action.team,r=roundResult(id),wanted=targets(q);
  const joker=s.teams.find(team=>team.id===id)?.joker;
  if(r.attempts>=(s.input==='qcm'?(joker?.extraAttempt?2:1):5)||wanted.every(p=>r.parts.includes(p)))return game;
  if(joker?.hidden?.includes(action.answer))return game;
  const values=s.input==='text'&&wanted[0]!=='answer'&&q.title&&q.artist?{title:action.title,artist:action.artist}:{[wanted[0]]:action.answer};
  if(!Object.values(values).some(v=>typeof v==='string'&&v.trim()))return game;if(s.input==='qcm'&&!q.options.includes(action.answer))return game;
  if(s.input==='qcm'&&!['coverChoice','coversQuiz','soundtrack'].includes(q.target))r.selectedChoice=action.answer;
  if(q.target==='coverChoice')r.selectedCover=action.answer;
  if(['coversQuiz','soundtrack'].includes(q.target))r.selectedArtist=action.answer;
  r.attempts++;r.responded=true;r.remaining=s.endAt-now;r.elapsed??=(s.audioElapsed||0)+now-s.startAt;for(const part of wanted){if(r.parts.includes(part))continue;const text=String(values[part]||'').trim().slice(0,180);if(!text)continue;const expected=part==='title'?q.title:part==='artist'?q.artist:q.answer;const aliases=part==='artist'?(q.artistAliases||[]):part==='title'?(q.titleAliases||[]):(q.aliases||[]);if(s.input==='qcm'?normalize(text)===normalize(expected):matches(text,expected,aliases))award(id,part);}
  const wasCorrect=r.correct;
  r.correct=r.parts.length>0;
  if(r.correct&&!wasCorrect)r.elapsed=(s.audioElapsed||0)+now-s.startAt;
  if(wanted.length>1&&wanted.every(part=>r.parts.includes(part)))r.completedElapsed=(s.audioElapsed||0)+now-s.startAt;
  emit('answer');
 }
 else if((action.type==='reveal'||action.type==='timeout')&&['playing','buzzed','paused'].includes(s.phase)){
  if(action.type==='timeout'&&(s.phase!=='playing'||now<s.endAt))return game;
  if((s.musicGame==='blind'||bingo||survival||chain||['coverChoice','coversQuiz','soundtrack'].includes(q?.target))&&now<s.startAt)return game;
  if(timeline&&action.type==='reveal'&&(s.phase!=='playing'||now<s.startAt||
     now<s.endAt&&(!s.teams.length||!s.teams.every(team=>s.answers[team.id]?.attempts))))return game;
  reveal();
 }
 else if(['cancel-round','restart-round','skip'].includes(action.type)){
  const restarting=action.type==='restart-round',skipping=action.type==='skip';
  if(!(restarting?canRestartRound(s,q):skipping?canSkipRound(s,q):canCancelRound(s,q))||action.questionId!==q.id)return game;
  if(skipping&&s.phase==='lobby'){
   // No round has started: preserve lobby initialisation, team plan and cards.
   if(bingo){s.questions.push(...s.questions.splice(s.index,1));s.bingoDrawSerial=(s.bingoDrawSerial||0)+1;}
   else s.index++;
   emit('preview-next');s.revision++;return s;
  }
  const interrupted=interruptedRound(s,now);
  (s.interruptedRounds??=[]).push({...interrupted,index:s.index,status:restarting?'restarted':'cancelled'});
  for(const {joker} of s.teams){
   const refunded=joker?.extraAttempt?'retry':joker?.armed==='double'?'double':joker?.hidden?.length?'half':joker?.decade!=null?'decade':null;
   if(!refunded)continue;
   joker.held=refunded;
   joker.armed=undefined;
   joker.extraAttempt=false;
   joker.hidden=undefined;
   joker.decade=undefined;
   if(joker.used?.at(-1)===refunded)joker.used.pop();
  }
  if(restarting)s.questions[s.index]={...q,sourceId:q.sourceId||q.id,id:randomUUID()};
  else if(skipping&&bingo){s.questions.push(...s.questions.splice(s.index,1));s.bingoDrawSerial=(s.bingoDrawSerial||0)+1;}
  else s.index++;
  s.phase=s.index<s.questions.length?'ready':'finished';
  if(s.phase==='finished'){
   s.finishReason=s.history.length?'completed':'interrupted';
   if(chain)for(const team of s.teams)secureChainPot(s,team,true);
   if(timeline)s.teams.sort(compareTimeline);
  }
  Object.assign(s,{timelinePlacements:undefined,spectatorAnswers:undefined,answers:{},pending:{},claimed:{},blocked:[],cooldowns:{},buzz:null,startAt:0,endAt:0,nextAt:0,remaining:0,audioElapsed:0,listenStep:0});
  emit(s.phase==='finished'?'podium':'next');
 }
 else if(action.type==='stop'&&['ready','playing','buzzed','paused','reveal'].includes(s.phase)){
  if(action.bingoLine){
   if(!bingo||!s.bingoMilestones?.some(goal=>goal.rows===1))return game;
   s.bingoFinishRows=1;
  }
  // An interruption keeps the rounds that were already revealed.
  const alreadyComplete=s.phase==='reveal'&&(s.index===s.questions.length-1||s.survivalWinner);
  s.finishReason=action.bingoLine?'bingo-line':alreadyComplete?'completed':'interrupted';
  const interrupted=interruptedRound(s,now);
  if(interrupted)(s.interruptedRounds??=[]).push(interrupted);
  if(chain)for(const team of s.teams)secureChainPot(s,team,true);
  s.chainVote=null;s.phase='finished';s.buzz=null;s.blocked=[];s.answers={};s.pending={};s.claimed={};s.cooldowns={};s.nextAt=0;s.endAt=0;s.remaining=0;
  if(timeline)s.teams.sort(compareTimeline);
  emit('podium');
 }
 else if(action.type==='next'&&s.phase==='reveal'){
  if(chain&&s.chainVote){
   if(action.closeVote!==true&&!(s.settings.autoHost&&s.nextAt&&now>=s.nextAt))return game;
   const votes=Object.values(s.chainVote);
   const active=s.teams.filter(t=>!t.eliminated);
   const tallies=active.map(t=>({team:t,count:votes.filter(id=>id===t.id).length})).sort((a,b)=>b.count-a.count||a.team.score-b.team.score);
   const [first,second]=tallies;
   const eliminated=first?.count&&(first.count!==second?.count||first.team.score!==second?.team.score)?first.team:null;
   if(eliminated)eliminated.eliminated=true;
   s.chainResult={eliminated:eliminated?.id??null,votes:votes.length,
    reason:eliminated?'eliminated':votes.length?'tie':'no-votes'};
   s.chainVote=null;
   s.nextAt=s.settings.autoHost?now+1000*(s.settings.autoNextSeconds||8):0;
   emit('chain-result');
   s.revision++;
   return s;
  }
  s.index++;s.phase=s.survivalWinner||s.index>=s.questions.length?'finished':'ready';s.buzz=null;s.blocked=[];s.answers={};s.pending={};s.claimed={};s.cooldowns={};s.nextAt=0;
  if(s.phase==='finished')s.finishReason=survival&&s.settings.survivalSuddenDeath&&!s.survivalWinner?'interrupted':'completed';
  if(timeline&&s.phase==='finished')s.teams.sort(compareTimeline);
  emit(s.phase==='finished'?'podium':'next');}
 else if(action.type==='adjust'){
  const corrections=s.scoreCorrections??=[];
  const reason=typeof action.reason==='string'?action.reason.trim().slice(0,240):'';
  const id=typeof action.correctionId==='string'&&action.correctionId.length<=80?action.correctionId:'';
  if(!reason||!id||corrections.some(row=>row.id===id))return game;
  const original=action.reverses?corrections.find(row=>row.id===action.reverses):null;
  if(action.reverses&&(!original||original.reverses||corrections.some(row=>row.reverses===original.id)))return game;
  const team=s.teams.find(row=>row.id===(original?.team??action.team));
  const points=original?original.before-original.after:Math.round(action.points);
  if(!team||!Number.isFinite(points)||!points||Math.abs(points)>1000)return game;
  const before=team.score;
  team.score+=points;
  corrections.push({id,team:team.id,gameId:s.gameId,at:now,reason,before,after:team.score,reverses:original?.id});
  emit('adjust');
 }
 else return game;
 s.revision++;return s;
}
export function publicRoundAnswer(game,teamId){
 const answer=teamId?(game.answers[teamId]||(game.phase==='playing'||game.phase==='paused'||game.phase==='reveal'?game.spectatorAnswers?.[teamId]:undefined)):undefined;
 if(!answer)return undefined;
 const revealed=game.phase==='reveal';
 const timeline=game.settings?.timelineMode;
 if(game.input!=='qcm'||revealed&&!timeline)return answer;
 const target=game.questions[game.index]?.target;
 return {
  attempts:answer.attempts,
  ...(answer.selectedChoice!==undefined?{selectedChoice:answer.selectedChoice}:{}),
  ...(revealed&&timeline?{correct:answer.correct,total:answer.total}:{}),
  ...(game.settings?.bingo?{selectedSong:answer.selectedSong}:{}),
  ...(target==='coverChoice'?{selectedCover:answer.selectedCover}:{}),
  ...(['coversQuiz','soundtrack'].includes(target)?{selectedArtist:answer.selectedArtist}:{})
 };
}
function audienceRoundStats(game){
 if(game.phase!=='playing')return undefined;
 if(game.settings?.bingo){
  const near=game.teams.filter(({bingo})=>{
   if(!bingo)return false;
   const progress=bingoProgress(bingo);
   return progress.total===0&&progress.remaining===1;
  }).length;
  return {nearFirstLine:near};
 }
 if(game.settings?.chain){
  const active=game.teams.filter(team=>!team.eliminated);
  return {atRisk:active.reduce((sum,team)=>sum+(team.unbanked||0),0),
   secured:Object.values(game.chainBanked||{}).reduce((sum,points)=>sum+points,0)};
 }
 return undefined;
}
export function publicGame(s,teamId){
 const q=s.questions[s.index],revealed=s.phase==='reveal';
 const timeMode=s.settings?.timelineMode;
 const timelineTeam=teamId?s.teams.find(team=>team.id===teamId):undefined;
 const myJoker=timelineTeam?.joker;
 const cards=timeMode?(s.phase==='lobby'&&s.settings.timelineAnchor?[timelineSong(s.settings.timelineAnchor)]:timelineCards(s,timelineTeam)):undefined;
 const visibleCards=timeMode==='individual'&&teamId&&revealed?cards.filter(card=>card.id!==q.id):cards;
 const timelineReview=timeMode&&teamId&&s.phase==='finished'?[...(s.settings.timelineAnchor?[{...timelineSong(s.settings.timelineAnchor),status:'reference'}]:[]),...(s.history||[]).map(round=>({...timelineSong(round.question),status:round.results.find(row=>row.id===teamId)?.result?.correct?'correct':'wrong'}))].sort((a,b)=>a.year-b.year):undefined;
 const timelineResult=timeMode&&s.phase==='finished'&&timelineTeam?{
  rank:1+s.teams.filter(team=>compareTimeline(team,timelineTeam)<0).length,
  correct:timelineTeam.score,total:s.history?.length??0
 }:undefined;
 const distribution=timeMode==='individual'&&!teamId&&(revealed||s.phase==='finished')?Object.entries(
  s.teams.reduce((counts,team)=>(counts[team.score]=(counts[team.score]||0)+1,counts),{})
 ).map(([correct,players])=>({correct:Number(correct),players})).reverse():undefined;
 const question=q?{id:s.settings?.bingo&&!revealed?bingoQuestionId(s):q.id,universe:q.universe,kind:q.kind,prompt:timeMode?(q.timelineWork?'Où placer cette œuvre sur la frise ?':'Où placer cette chanson sur la frise ?'):q.prompt,timeline:timeMode?undefined:q.timeline,options:timeMode?[]:s.input==='qcm'&&(!s.settings?.bingo||s.settings?.bingoQcm)?(q.options||[]).filter(option=>(revealed&&q.target==='coverChoice')||!myJoker?.hidden?.includes(option)):[],optionArtwork:s.input==='qcm'&&q.optionArtwork?q.optionArtwork.filter((_,index)=>(revealed&&q.target==='coverChoice')||!myJoker?.hidden?.includes(q.options[index])):undefined,emoji:q.emoji,duration:q.duration,cutAt:q.kind==='lyrics'?q.cutAt:undefined,points:q.points,target:q.target,musical:targets(q)[0]!=='answer',displayArtist:q.target==='artistTitle'?q.artist:undefined,artwork:q.target==='cover'||q.target!=='coverChoice'&&s.effect==='image'||revealed?q.artwork:undefined,...(revealed?{answer:q.answer,title:q.title,artist:q.artist,workPoster:q.workPoster,workPosterSource:q.workPosterSource,otherArtwork:q.otherArtwork,otherYear:q.otherYear,otherTitle:q.otherTitle,provider:q.provider,link:q.link,explanation:q.explanation,credit:q.credit,theme:q.theme,year:q.year}: {})}:null;
 return {ruleCue:s.phase==='lobby'?s.ruleCue:undefined,audienceRound:teamId?undefined:audienceRoundStats(s),joker:teamId&&q&&!(s.settings?.survival&&timelineTeam?.eliminated)&&compatibleJokers(s,q).length&&s.phase!=='finished'?
 {held:myJoker?.held,correct:myJoker?.correct||0,fastest:myJoker?.fastest||0,
  decade:myJoker?.decade,shield:s.settings?.survival&&myJoker?.armed==='shield'||undefined,retry:myJoker?.extraAttempt===true,
  canRetry:myJoker?.held==='retry'&&!!s.answers[teamId]?.attempts&&!s.answers[teamId]?.correct}:undefined,
 jokerAwards:revealed?s.jokerAwards:undefined,timelineMode:timeMode,misplacement:timeMode&&revealed&&teamId?s.answers?.[teamId]?.misplacement:undefined,timelineCards:visibleCards,timelineReview,timelineSlots:q&&cards&&teamId&&!revealed?timelineSlots(cards,q):undefined,timelineResult,distribution,collectivePlacements:timeMode==='collective'&&revealed&&s.timelinePlacements?.index===s.index?s.timelinePlacements.counts:undefined,musicGame:s.musicGame,showTheme:s.showTheme,showAnimations:s.showAnimations,version:2,mode:s.mode,input:s.input,index:s.index,total:s.questions.length,phase:s.phase,finishReason:s.phase==='finished'?s.finishReason:undefined,buzz:s.buzz,blocked:s.blocked,claimed:s.claimed,cooldowns:s.cooldowns,answered:Object.keys(s.answers),remaining:s.remaining,settings:{listening:s.settings?.listening||'continuous',survival:s.settings?.survival===true,survivalLives:s.settings?.survival?s.settings.survivalLives:undefined,bingo:s.settings?.bingo===true,bingoQcm:s.settings?.bingoQcm===true,bingoTarget:s.questions[0]?.target,chain:s.settings?.chain===true,chainCycle:s.settings?.chainCycle===6?6:3},chainVoting:!!s.chainVote,chainVoteCount:s.chainVote?Object.keys(s.chainVote).length:undefined,chainResult:revealed?s.chainResult:undefined,chainFinalBank:s.phase==='finished'?s.chainFinalBank:undefined,chainBankedTotal:revealed&&!teamId&&s.settings?.chain?Object.values(s.chainBanked||{}).reduce((sum,points)=>sum+points,0):undefined,chainBanked:teamId?s.chainBanked?.[teamId]:undefined,chainMyVote:teamId?s.chainVote?.[teamId]:undefined,chainCandidates:teamId&&!isOutOfCompetition(s,teamId)?chainVoteStatistics(s):undefined,spectatorPoints:teamId&&isOutOfCompetition(s,teamId)?s.spectatorPoints?.[teamId]??0:undefined,chainUnbanked:timelineTeam?.unbanked,
 chainBonus:timelineTeam?.chainBonus,chainRun:timelineTeam?.chainRun,chainBankBonus:teamId?s.chainBankBonus?.[teamId]:undefined,
 chainAutoBank:teamId&&revealed?s.chainFinalBank?.[teamId]:undefined,
 bingoFinal:s.settings?.bingo&&s.phase==='finished'?roundStatistics(s.history,teamId?s.teams.filter(t=>t.id===teamId):s.teams):undefined,bingoProgressions:revealed?s.bingoProgressions:undefined,bingoFastest:revealed?s.bingoFastest:undefined,bingoMilestones:s.bingoMilestones,bingoFinishRows:s.bingoFinishRows,bingoCard:teamId?s.teams.find(t=>t.id===teamId)?.bingo:undefined,survivalWinner:s.survivalWinner,survivalTieBreak:s.survivalTieBreak||undefined,survivalRound:revealed&&s.settings?.survival?s.survivalRound:undefined,listenStep:s.listenStep||0,audioElapsed:s.audioElapsed||0,teams:s.teams.map(({id,name,avatar,score,key,streak,eliminated,lives,timelineElapsed})=>({id,name,avatar,timelineElapsed:timeMode&&s.phase==='finished'?timelineElapsed:undefined,score:timeMode&&teamId&&s.phase!=='finished'?undefined:score,key,streak:timeMode&&teamId?undefined:streak,eliminated,lives})),startAt:s.startAt,endAt:s.endAt,nextAt:s.nextAt,event:s.event,revision:s.revision,question,effect:s.effect,history:timeMode&&teamId&&s.phase!=='finished'?[]:s.history,me:publicRoundAnswer(s,teamId)};
}
export const DEMO=[
{id:'m1',universe:'music',kind:'audio',prompt:'Quel est le titre de cette mélodie ?',answer:'Frère Jacques',aliases:['frere jacques'],options:['Frère Jacques','Au clair de la lune','Sur le pont d’Avignon','Une souris verte'],notes:[[60,.4],[62,.4],[64,.4],[60,.4],[60,.4],[62,.4],[64,.4],[60,.4],[64,.4],[65,.4],[67,.8],[64,.4],[65,.4],[67,.8]],hint:'Une mélodie qui traverse les générations.',duration:25,points:100},
{id:'m2',universe:'music',kind:'audio',prompt:'Reconnaissez-vous cette œuvre ?',answer:'Ode à la joie',aliases:['hymne a la joie','ode a la joie','beethoven'],options:['La Marche turque','Ode à la joie','Le Lac des cygnes','Les Quatre Saisons'],notes:[[64,.4],[64,.4],[65,.4],[67,.4],[67,.4],[65,.4],[64,.4],[62,.4],[60,.4],[60,.4],[62,.4],[64,.4],[64,.6],[62,.2],[62,.8]],hint:'Un air de Beethoven.',duration:25,points:100},
{id:'m3',universe:'music',kind:'question',prompt:'Quel instrument possède généralement 88 touches ?',answer:'Le piano',aliases:['piano'],options:['L’accordéon','La guitare','Le piano','La batterie'],emoji:'🎹',hint:'Les touches noires et blanches.',duration:20,points:100},
{id:'m4',universe:'music',kind:'audio',prompt:'Retrouvez cette chanson traditionnelle.',answer:'Au clair de la lune',aliases:['au clair de lune'],options:['Alouette','Au clair de la lune','Frère Jacques','À la claire fontaine'],notes:[[60,.4],[60,.4],[60,.4],[62,.4],[64,.8],[62,.8],[60,.4],[64,.4],[62,.4],[62,.4],[60,1]],duration:25,points:100,hint:'Une chanson à fredonner la nuit.'},
{id:'m5',universe:'music',kind:'lyrics',prompt:'Complétez : « Au clair de la lune, mon ami ___ ».',answer:'Pierrot',aliases:[],options:['Pierrot','Jacquot','Charlot','Gaston'],notes:[[60,.4],[60,.4],[60,.4],[62,.4],[64,.8],[62,.8],[60,.4],[64,.4],[62,.4],[62,.4],[60,1]],cutAt:3,duration:30,points:100,hint:'Démonstration instrumentale. Préparez vos extraits chantés dans Mes questions.'},
];

