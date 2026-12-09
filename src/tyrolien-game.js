import {applyAction, interruptedRound, roundStatistics, targets, normalize} from '../public/engine.js';
import {rouletteIndex} from '../public/roulette.js';
import {resolveTyrolienRound, resolveTyrolienAttack, rankTyrolienTeams, resolveTyrolienTiebreak} from './tyrolien.js';

export const ALPINE_SHOW_MS=10000;
export const ALPINE_TIEBREAK_AFTER=20;
function markAlpineShow(room,now,actor){
 const mountain=room.mountain;
 delete mountain.showStartedAt;delete mountain.showUntil;
 if(actor==null||room.showAnimations===false)return;
 mountain.showStartedAt=now;mountain.showUntil=now+ALPINE_SHOW_MS;
 if(room.nextAt)room.nextAt=Math.max(room.nextAt,mountain.showUntil);
}

export function mountainSettings(input) {
  return {
    levels: Math.min(9, Math.max(5, Math.trunc(Number(input?.levels) || 6))),
    bonuses: input?.bonuses !== false,
    individual: input?.individual===true,
    separateSpectatorPoints:true,
    teams: [],
    eliminated: [],
    results: [],
    roundsPlayed: 0
  };
}

export function startMountain(room, plan) {
  room.mountain.teams = plan.groups.map(group => ({...group, position:0, streak:0, eliminated:false}));
  room.mountain.roster = room.teams.map(({id}) => ({id, team:plan.assignments[id]}));
}

function updateMountain(room, result) {
  const mountain = room.mountain;
  for (const team of result.teams) {
    if (team.eliminated && !mountain.eliminated.includes(team.id)) mountain.eliminated.push(team.id);
  }
  mountain.teams = result.teams;
  mountain.winner = result.winner;
}

function attackMountain(room, now) {
  const mountain = room.mountain;
  const result = resolveTyrolienAttack(mountain.teams, mountain.beneficiary, mountain.roster, mountain.votes, mountain.levels);
  updateMountain(room, result);
  mountain.target = result.target;
  mountain.phase = 'attack';
  room.nextAt = result.winner || room.settings.autoHost || room.settings.autoNext ? now + 2300 : 0;
  markAlpineShow(room,now,result.target);
}

function nextMountainQuestion(room, countRound=true) {
  const mountain = room.mountain;
  const questions = room.questions;
  const previous = questions[room.index];
  let index = room.index + 1;
  if (index >= questions.length) {
    index = 0;
    for (let offset = questions.length - 1; offset > 0; offset--) {
      const pick = rouletteIndex(offset + 1);
      [questions[offset], questions[pick]] = [questions[pick], questions[offset]];
    }
    if (questions.length > 1 && (questions[0].sourceId || questions[0].id) === (previous.sourceId || previous.id)) {
      [questions[0], questions[1]] = [questions[1], questions[0]];
    }
  }
  delete mountain.showStartedAt;delete mountain.showUntil;
  const question = questions[index];
  const sourceId = question.sourceId || question.id;
  let options=question.options;
  if(room.input==='qcm'&&options?.length===4&&question.target!=='both'){
   const pool=new Map(questions.filter(q=>q.target===question.target).flatMap(q=>q.options||[]).filter(v=>normalize(v)!==normalize(question.answer)).map(v=>[normalize(v),v]));
   const use=new Map();for(const round of room.history||[])for(const value of round.question?.options||[])if(normalize(value)!==normalize(round.question.answer))use.set(normalize(value),(use.get(normalize(value))||0)+1);
   const candidates=[...pool.values()];for(let i=candidates.length-1;i>0;i--){const j=rouletteIndex(i+1);[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
   if(candidates.length>=3){options=[question.answer,...candidates.sort((a,b)=>(use.get(normalize(a))||0)-(use.get(normalize(b))||0)).slice(0,3)];for(let i=options.length-1;i>0;i--){const j=rouletteIndex(i+1);[options[i],options[j]]=[options[j],options[i]];}}
  }
  questions[index] = {...question, options, sourceId, id:crypto.randomUUID(),duration:mountain.suddenDeath?Math.min(question.duration,5):question.duration};
  Object.assign(mountain, {phase:null, loser:null, target:null, beneficiary:null, results:[], votes:{}, round:(mountain.round || 1) + (countRound?1:0)});
  return {...room,index,phase:'ready',nextAt:0,startAt:0,endAt:0,remaining:0,
    answers:{},pending:{},spectatorAnswers:undefined,event:null,revision:room.revision+1};
}

export function applyMountain(game, action, now) {
  const {type} = action;
  const question = game.questions[game.index];
  if (action.questionId && action.questionId !== question?.id) return game;
  if (game.phase === 'finished' || type === 'reveal' && game.phase === 'playing' && now < game.startAt) return game;
  if (['pause','resume'].includes(type) && game.mountain.phase && ['paused','reveal'].includes(game.phase)) {
    if (type === 'pause' && game.phase === 'reveal' && (!game.nextAt || now < game.nextAt)) {
      return {...game, phase:'paused', nextAt:0, revision:game.revision+1,
        mountain:{...game.mountain, pausedReveal:game.nextAt ? game.nextAt-now : 0}};
    }
    if (type === 'resume' && game.phase === 'paused' && game.mountain.pausedReveal !== undefined) {
      const {pausedReveal,...mountain}=game.mountain;
      return {...game, mountain, phase:'reveal', nextAt:pausedReveal ? now+pausedReveal : 0, revision:game.revision+1};
    }
  }
  if (game.mountain.pausedReveal !== undefined && type !== 'stop') return game;
  if(['next','ty-tick'].includes(type)&&game.phase==='reveal'&&now<(game.mountain.showUntil||0))return game;
  if (type === 'ty-vote') {
    const mountain = game.mountain;
    if (game.phase !== 'reveal' || mountain.phase !== 'vote' || now >= game.nextAt ||
        !mountain.roster.some(player => player.id === action.player && player.team === mountain.beneficiary) ||
        Object.hasOwn(mountain.votes, action.player) ||
        !mountain.teams.some(team => team.id === action.value && !team.eliminated && team.id !== mountain.beneficiary)) return game;
    return {...game, revision:game.revision + 1, mountain:{...mountain, votes:{...mountain.votes, [action.player]:action.value}}};
  }
  if (type === 'stop' || type === 'skip' && ['playing','paused','ready'].includes(game.phase) && game.mountain.pausedReveal === undefined ||
      ['next','ty-tick'].includes(type) && game.phase === 'reveal') {
    const room = structuredClone(game);
    const mountain = room.mountain;
    if (type === 'stop' || type === 'skip') {
      const interrupted = interruptedRound(room,now);
      if (interrupted) (room.interruptedRounds ??= []).push(interrupted);
    }
    if (type === 'stop' || mountain.winner) {
      return {...room, phase:'finished', finishReason:mountain.winner?'completed':'interrupted', nextAt:0, pending:{}, revision:room.revision + 1, event:{type:'podium',id:crypto.randomUUID()}};
    }
    if (type === 'skip') return nextMountainQuestion(room,false);
    if (mountain.phase === 'vote' && type !== 'ty-tick') return game;
    if (mountain.phase === 'vote' || mountain.phase === 'result' && mountain.beneficiary &&
        mountain.teams.filter(team => !team.eliminated).length === 2) {
      attackMountain(room, now);
    } else if (mountain.phase === 'result' && mountain.beneficiary) {
      delete mountain.showStartedAt;delete mountain.showUntil;
      mountain.phase = 'vote';
      room.nextAt = now + 10000;
    } else {
      return nextMountainQuestion(room);
    }
    room.revision++;
    return room;
  }
  if (type === 'play' && game.phase === 'ready' && action.questionId !== question?.id) return game;
  const room = applyAction(game, action, now);
  if (room === game || room.phase !== 'reveal' || game.phase === 'reveal') return room;
  const mountain = room.mountain;
  const answers = Object.fromEntries(Object.entries(room.answers).map(([id, answer]) => [
    id, {elapsed:answer.completedElapsed ?? answer.elapsed, correct:targets(question).every(part => answer.parts.includes(part))}
  ]));
  const decisive=mountain.suddenDeath===true;
  const result=decisive?{teams:mountain.teams,ranking:rankTyrolienTeams(mountain.teams,mountain.roster,answers),loser:null,bonus:null,winner:resolveTyrolienTiebreak(mountain.teams,mountain.roster,answers,true)}:resolveTyrolienRound(mountain.teams,mountain.roster,answers,mountain);
  if(!result.winner&&mountain.roundsPlayed+1>=ALPINE_TIEBREAK_AFTER){
   result.winner=resolveTyrolienTiebreak(result.teams,mountain.roster,answers,false);
   result.bonus=null;mountain.suddenDeath=!result.winner;
  }
  updateMountain(room, result);
  Object.assign(mountain, {phase:'result', results:result.ranking, loser:result.loser, beneficiary:result.bonus, votes:{}});
  mountain.roundsPlayed++;
  const excess = room.history.length - 20;
  if (excess > 0) {
    const compacted = room.history.splice(0, excess);
    room.archivedRounds = [...(room.archivedRounds || []), ...compacted];
    room.archivedStats = Object.fromEntries(roundStatistics(compacted, room.teams, room.archivedStats).map(row => [row.id,row]));
  }
  if (result.winner || result.bonus) room.nextAt ||= now + 5600;
  markAlpineShow(room,now,result.loser);
  return room;
}

export function mountainView(room, role, playerId) {
  const {roster, votes, ...mountain} = room.mountain;
  const team = roster?.find(player => player.id === playerId)?.team;
  const host = role === 'host';
  return {...mountain, team, voteEligible:roster?.filter(player=>player.team===mountain.beneficiary).length, voted:!!votes?.[playerId], voteCount:Object.keys(votes || {}).length,
    tallies:host && votes ? Object.fromEntries(mountain.teams.map(team =>
      [team.id, Object.values(votes).filter(value => value === team.id).length])) : undefined};
}
