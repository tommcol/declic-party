const accelerationMs = 650;
const turnsPerMs = 1 / 820;
const brakingMs = 2400;

const wrapTurn = turn => turn - Math.floor(turn);
export const wheelSector = (turn, count) => Math.min(count - 1, Math.floor(wrapTurn(-turn) * count));
export const wheelCenter = (index, count) => -(index + 0.5) / count;

function freeTurn(state, now) {
 const elapsed = state.preview ? 0 : Math.max(0, now - state.startAt);
 const ramp = Math.min(elapsed, accelerationMs);
 return (state.initialTurn ?? 0) + turnsPerMs * (elapsed - ramp + ramp * ramp / (2 * accelerationMs));
}

function brake(state, choices, selected, now, from, speed) {
 if (!state.animation) return {selected, stopAt:now, revealAt:now};
 const center = wheelCenter(choices.findIndex(choice => choice.id === selected.id), choices.length);
 const distance = Math.max(0.6, speed * brakingMs / 3);
 const to = center + Math.ceil(from + distance - center);
 return {selected, stopAt:now, revealAt:now + brakingMs, motion:{from, to, speed}};
}

export function wheelTurn(state, now) {
 const motion = state.motion;
 if (!motion) {
  if (state.stopAt === null && state.animation) return freeTurn(state, now);
  const choices = wheelChoices(state);
  const index = choices.findIndex(choice => choice.id === state.result?.id);
  return index < 0 ? 0 : wheelCenter(index, choices.length);
 }
 const duration = state.revealAt - state.stopAt;
 const elapsed = Math.max(0, Math.min(1, (now - state.stopAt) / duration));
 const easing = elapsed * elapsed * (3 - 2 * elapsed);
 return motion.from + (motion.to - motion.from) * easing
  + motion.speed * duration * elapsed * (1 - elapsed) ** 2;
}

const votesFor = (state, id) => Object.hasOwn(state.tally, id) ? state.tally[id] : 0;

export function wheelChoices(state) {
 if (!state.tiebreak) return state.choices;
 const highest = Math.max(0, ...Object.values(state.tally));
 return state.choices.filter(choice => votesFor(state, choice.id) === highest);
}

export function rouletteIndex(length) {
 if (!Number.isInteger(length) || length < 1 || length > 2**32) throw new RangeError('Nombre de choix invalide.');
 const limit=2**32-(2**32%length);
 const word=new Uint32Array(1);
 do crypto.getRandomValues(word); while(word[0]>=limit);
 return word[0]%length;
}

function finishVote(state,now){
 const highest=Math.max(0,...Object.values(state.tally));
 const leaders=state.choices.filter(option=>votesFor(state,option.id)===highest);
 const tiebreak=leaders.length>1;
 const selected=leaders.length===1?leaders[0]:leaders[rouletteIndex(leaders.length)];
 const outcome=tiebreak?brake(state,leaders,selected,now,0,0):{selected,stopAt:now,revealAt:now};
 return {...state,...outcome,tiebreak,optionsCount:leaders.length};
}

function updateVote(state,action,identity,participants,now){
 const host=identity.role==='host', server=identity.role==='server';
 if(action.type==='roulette-stop'&&(host||server))return finishVote(state,now);
 if(action.type==='vote-presence'&&server){
  const connected=new Set(participants.map(person=>person.id));
  const eligible=state.eligible.filter(id=>connected.has(id)||state.voted.includes(id));
  if(eligible.length===state.eligible.length)return state;
  const next={...state,eligible};
  return eligible.length===state.voted.length?finishVote(next,now):next;
 }
 if(action.type!=='roulette-vote'||identity.role!=='player'||now>=state.deadline||
  !state.eligible.includes(identity.team)||state.voted.includes(identity.team)||
  !state.choices.some(option=>option.id===action.choice))return state;
 const next={...state,voted:[...state.voted,identity.team],
  tally:{...state.tally,[action.choice]:votesFor(state,action.choice)+1}};
 return next.voted.length===next.eligible.length?finishVote(next,now):next;
}

function cleanOptions(options){
 return [...new Map((Array.isArray(options)?options:[])
  .filter(option=>typeof option?.id==='string'&&option.id.length>0&&option.id.length<=120&&typeof option?.name==='string'&&option.name.trim())
  .map(({id,name})=>[id,{id,name}])).values()];
}

function choosePlayer(participants,history,settings,previousPlayer){
 if(settings.hostOnly||!participants.length)return null;
 if(settings.player&&!previousPlayer){
  const assigned=participants.find(person=>person.id===settings.player);
  if(assigned)return assigned;
 }
 const others=participants.filter(person=>person.id!==previousPlayer);
 const eligible=others.length?others:participants;
 const count=id=>history.filter(previous=>previous===id).length;
 const minimum=Math.min(...eligible.map(person=>count(person.id)));
 const pool=eligible.filter(person=>count(person.id)===minimum);
 return pool[rouletteIndex(pool.length)];
}

export function rouletteAdvanceAt(state){
 return state?.categories&&state.revealAt!==null?state.revealAt+(state.animation?1600:0):null;
}

export function changeRoulette(current, action, identity, participants, history, now) {
 const host=identity.role==='host';
 if(action.type==='roulette-start'&&host&&!current){
  const options=cleanOptions(action.options);
  if(!options.length||!['game','playlist'].includes(action.kind))throw Error('Aucun choix compatible.');
  const categories=action.kind==='playlist'&&Array.isArray(action.categories)?Object.fromEntries(options.map(({id})=>{
   return [id,cleanOptions(action.categories.find(group=>group?.id===id)?.playlists)];
  }).filter(([,playlists])=>playlists.length)):null;
  if(categories&&options.some(({id})=>!Object.hasOwn(categories,id)))throw Error('Catégorie musicale vide.');
  const mode=['automatic','vote'].includes(action.mode)?action.mode:'participatory';
  return beginWheel(options,action.kind,mode,participants,history,now,{
   player:action.player,hostOnly:action.hostOnly,animation:action.animation!==false,seconds:action.seconds,
   presentation:action.kind==='playlist'&&action.presentation==='jukebox'?'jukebox':null,
   preview:action.preview===true
  },categories);
 }
 if(action.type==='roulette-advance'&&identity.role==='server'&&current?.id===action.id){
  const advanceAt=rouletteAdvanceAt(current);
  if(advanceAt===null||now<advanceAt)return current;
  const fallback=current.mode==='vote'&&!current.voted?.length;
  const mode=fallback?'automatic':current.mode;
  return beginWheel(current.categories[current.selected.id],'playlist',mode,
   participants,history,now,fallback?{...current.settings,preview:false}:current.settings,null,current.selected,current.player?.id,current.originMode);
 }
 if(!current||action.id!==current.id)return current;
 if(action.type==='roulette-dismiss'&&host)return null;
 if(current.stopAt!==null)return current;
 if(current.preview){
  if(action.type!=='roulette-launch'||!host)return current;
  const duration=current.mode==='automatic'?3400:15000;
  return {...current,preview:false,startAt:now,deadline:now+duration};
 }
 if(current.mode==='vote')return updateVote(current,action,identity,participants,now);
 const automatic=identity.role==='server';
 if(action.type==='roulette-stop'&&(host||automatic||identity.role==='player'&&current.player?.id===identity.team)){
  if(identity.role==='player'&&now>=current.deadline)return current;
  const stopAt=Math.min(now,current.deadline);
  const from=freeTurn(current,stopAt);
  const speed=turnsPerMs*Math.max(0,Math.min(1,(stopAt-current.startAt)/accelerationMs));
  const selected=current.mode==='participatory'?current.choices[wheelSector(from,current.choices.length)]:current.selected;
  return {...current,...brake(current,current.choices,selected,stopAt,from,speed)};
 }
 return current;
}

function beginWheel(options,kind,mode,participants,history,now,settings,categories=null,category=null,previousPlayer=null,originMode=mode){
 const animation=settings.animation;
 const state={id:crypto.randomUUID(),kind,mode,originMode,category,categories,settings,animation,
  stage:categories?'category':'choice',optionsCount:options.length,startAt:now,
  presentation:kind==='game'?'imperial':categories||category||settings.presentation==='jukebox'?'jukebox':'vinyl'};
 if(options.length===1)return {...state,mode:'automatic',animation:animation&&Boolean(category),choices:options,
  selected:options[0],deadline:now,stopAt:now,revealAt:now};
 if(mode==='vote'){
  const vote={...state,choices:options,tally:{},eligible:participants.map(person=>person.id),voted:[],
   deadline:now+1000*Math.max(5,Math.min(60,Math.trunc(Number(settings.seconds)||15))),stopAt:null,revealAt:null};
  return participants.length?vote:finishVote(vote,now);
 }
 const player=mode==='participatory'?choosePlayer(participants,history,settings,previousPlayer):null;
 const shouldWait=animation||mode==='participatory';
 const selected=mode==='automatic'?options[rouletteIndex(options.length)]:null;
 const initialTurn=mode==='participatory'?wheelCenter(rouletteIndex(options.length),options.length):0;
 const preview=Boolean(settings.preview&&shouldWait);
 return {...state,player,choices:options,selected,initialTurn,preview,
  deadline:preview?null:now+(shouldWait?(mode==='automatic'?3400:15000):0),stopAt:shouldWait?null:now,revealAt:shouldWait?null:now};
}

export function rouletteView(state, now=Date.now(), playerId) {
 if(!state)return null;
 const {selected,eligible,voted,categories,settings,...publicState}=state;
 const vote=eligible?{eligibleCount:eligible.length,voteCount:voted.length,
  canVote:eligible.includes(playerId)&&!voted.includes(playerId),hasVoted:voted.includes(playerId)}:{};
 return {...publicState,...vote,result:state.revealAt!==null&&state.revealAt<=now?selected:null};
}

// The reel and the radial wheel read the very same authoritative angular position.
export function roulettePresentation(state){
 return state.kind==='game'?'imperial':state.presentation==='jukebox'||state.category||state.stage==='category'?'jukebox':'vinyl';
}
export function wheelReel(state,now){
 const count=wheelChoices(state).length;
 if(!count)return {index:0,offset:0};
 const turn=wheelTurn(state,now);
 const index=wheelSector(turn,count);
 const position=wrapTurn(-turn)*count;
 return {index,offset:Math.max(-.5,Math.min(.5,position-index-.5))};
}
