import assert from 'node:assert/strict';
import test from 'node:test';
import {changeRoulette,rouletteIndex,rouletteView,wheelChoices,wheelSector,wheelCenter,wheelTurn,roulettePresentation,wheelReel} from '../public/roulette.js';

const host={role:'host'};
const players=[{id:'a',name:'Alice'},{id:'b',name:'Bastien'}];
const choices=[{id:'bingo',name:'Bingo'},{id:'blind',name:'Blind test'}];
const start={type:'roulette-start',kind:'game',options:choices};

test('Le serveur réserve le STOP au joueur désigné et masque le résultat jusqu’à la révélation',()=>{
 const wheel=changeRoulette(null,start,host,players,['a'],1000);
 assert.equal(wheel.player.id,'b');
 assert.equal(wheel.deadline,16000);
 assert.equal(changeRoulette(wheel,start,host,players,[],1100),wheel);
 assert.equal(rouletteView(wheel,1000).result,null);
 const stop={type:'roulette-stop',id:wheel.id};
 assert.equal(changeRoulette(wheel,stop,{role:'player',team:'a'},players,[],2000),wheel);
 const slowed=changeRoulette(wheel,stop,{role:'player',team:'b'},players,[],2000);
 assert.equal(changeRoulette(slowed,stop,host,players,[],2200),slowed);
 assert.equal(rouletteView(slowed,4399).result,null);
 assert.equal(wheel.selected,null);
 assert.deepEqual(rouletteView(slowed,4400).result,choices[wheelSector(wheelTurn(wheel,2000),choices.length)]);
});

test('Une roulette sans animation révèle immédiatement et déduplique les choix',()=>{
 const wheel=changeRoulette(null,{...start,animation:false,options:[choices[0],choices[0]]},host,players,[],100);
 assert.equal(wheel.optionsCount,1);
 assert.equal(changeRoulette(wheel,start,host,players,[],100),wheel);
 assert.deepEqual(rouletteView(wheel,100).result,choices[0]);
 assert.equal(changeRoulette(wheel,{type:'roulette-dismiss',id:wheel.id},{role:'tv'},players,[],100),wheel);
 assert.equal(changeRoulette(wheel,{type:'roulette-dismiss',id:wheel.id},host,players,[],100),null);
 assert.throws(()=>rouletteIndex(0),RangeError);
});

test('Une roulette réservée à l’animateur ne désigne aucun joueur',()=>{
 const wheel=changeRoulette(null,{...start,hostOnly:true},host,players,[],100);
 assert.equal(wheel.player,null);
 const stop={type:'roulette-stop',id:wheel.id};
 assert.equal(changeRoulette(wheel,stop,{role:'player',team:'a'},players,[],150),wheel);
 assert.equal(changeRoulette(wheel,stop,host,players,[],200).stopAt,200);
});

test('Le vote compte une voix par joueur et départage uniquement les premiers',()=>{
 const options=[...choices,{id:'third',name:'Troisième choix'}];
 const vote=changeRoulette(null,{...start,mode:'vote',options},host,players,[],1000);
 const cast=(state,team,choice,now)=>changeRoulette(state,{type:'roulette-vote',id:state.id,choice},{role:'player',team},players,[],now);
 assert.equal(rouletteView(vote,1001,'a').canVote,true);
 assert.equal(cast(vote,'absent',choices[0].id,1100),vote);
 assert.equal(cast(vote,'a','invalid',1100),vote);
 const first=cast(vote,'a',choices[0].id,1100);
 assert.equal(cast(first,'a',choices[1].id,1200),first);
 assert.equal(rouletteView(first,1200,'a').hasVoted,true);
 assert.equal(rouletteView(first,1200,'b').hasVoted,false);
 assert.equal(rouletteView(first,1200,'b').voted,undefined);
 const tie=cast(first,'b',choices[1].id,1300);
 assert.equal(tie.tiebreak,true);
 assert.equal(rouletteView(tie,3699).result,null);
 assert.ok(choices.some(choice=>choice.id===rouletteView(tie,3700).result.id));
});

test('Sans vote, le délai déclenche un tirage et une déconnexion ajuste le quorum',()=>{
 const vote=changeRoulette(null,{...start,mode:'vote',seconds:5},host,players,[],100);
 assert.equal(vote.deadline,5100);
 const close={type:'roulette-stop',id:vote.id};
 assert.equal(changeRoulette(vote,close,{role:'player',team:'a'},players,[],200),vote);
 const absent=changeRoulette(vote,close,{role:'server'},players,[],5100);
 assert.equal(absent.tiebreak,true);
 assert.ok(rouletteView(absent,7500).result);
 const first=changeRoulette(vote,{type:'roulette-vote',id:vote.id,choice:choices[0].id},{role:'player',team:'a'},players,[],600);
 const disconnected=changeRoulette(first,{type:'vote-presence',id:vote.id},{role:'server'},[players[0]],[],700);
 assert.equal(rouletteView(disconnected,700).result.id,choices[0].id);
});

test('La roulette automatique ne désigne personne et utilise son propre délai',()=>{
 const wheel=changeRoulette(null,{...start,mode:'automatic',player:'a'},host,players,[],100);
 assert.equal(wheel.player,null);
 assert.equal(wheel.deadline,3500);
});

test('Un vote conserve tous les candidats et résout directement un candidat unique',()=>{
 const options=Array.from({length:221},(_,index)=>({id:'list-'+index,name:'Playlist '+index}));
 const vote=changeRoulette(null,{...start,mode:'vote',options},host,players,[],1000);
 assert.equal(rouletteView(vote,1000,'a').choices.length,221);
 const choice=options.at(-1).id;
 const first=changeRoulette(vote,{type:'roulette-vote',id:vote.id,choice},{role:'player',team:'a'},players,[],1100);
 const last=changeRoulette(first,{type:'roulette-vote',id:vote.id,choice},{role:'player',team:'b'},players,[],1200);
 assert.equal(rouletteView(last,1200).result.id,choice);
 assert.equal(last.stopAt,1200);
 const single=changeRoulette(null,{...start,mode:'vote',options:[options[0]]},host,players,[],1400);
 assert.equal(rouletteView(single,1400).result.id,options[0].id);
 assert.equal(single.player,undefined);
});

test('Le choix musical enchaîne les catégories et les playlists et donne le second STOP à un autre joueur',()=>{
 const options=[{id:'genres',name:'Genres'},{id:'artists',name:'Artistes'}];
 const playlists=Array.from({length:221},(_,index)=>({id:'list-'+index,name:'Playlist '+index}));
 const categories=options.map(group=>({...group,playlists}));
 const first=changeRoulette(null,{...start,kind:'playlist',options,categories},host,players,['a','a','b'],1000);
 assert.equal(first.player.id,'b');
 assert.equal(rouletteView(first,1000).categories,undefined);
 const stopped=changeRoulette(first,{type:'roulette-stop',id:first.id},{role:'player',team:'b'},players,[],1100);
 const advance={type:'roulette-advance',id:first.id};
 assert.equal(changeRoulette(stopped,advance,{role:'server'},players,[],5099),stopped);
 const second=changeRoulette(stopped,advance,{role:'server'},players,['a','a','b','b'],5100);
 assert.equal(second.player.id,'a');
 assert.equal(second.optionsCount,221);
 assert.equal(second.category.id,stopped.selected.id);
 assert.equal(second.deadline,20100);
 const expired=changeRoulette(second,{type:'roulette-stop',id:second.id},{role:'server'},players,[],20100);
 assert.ok(playlists.some(item=>item.id===rouletteView(expired,22500).result.id));
});

test('Le vote musical sans voix tire une catégorie puis enchaîne automatiquement',()=>{
 const options=[{id:'decades',name:'Décennies'},{id:'genres',name:'Genres'}];
 const categories=options.map(group=>({...group,playlists:choices}));
 const vote=changeRoulette(null,{...start,kind:'playlist',mode:'vote',options,categories},host,players,[],1000);
 const stopped=changeRoulette(vote,{type:'roulette-stop',id:vote.id},{role:'server'},players,[],16000);
 const stage=changeRoulette(stopped,{type:'roulette-advance',id:vote.id},{role:'server'},players,[],20000);
 assert.equal(stage.mode,'automatic');
 assert.equal(stage.originMode,'vote');
 assert.equal(stage.category.id,stopped.selected.id);
 assert.equal(stage.deadline,23400);
});

test('Le même départ participatif peut désigner tous les choix selon le moment du STOP',()=>{
 const options=Array.from({length:24},(_,index)=>({id:'option-'+index,name:'Option '+index}));
 const wheel=changeRoulette(null,{...start,options},host,players,[],1000);
 const stop={type:'roulette-stop',id:wheel.id};
 const player={role:'player',team:wheel.player.id};
 const outcomes=new Set();
 for(let time=1650;time<2470;time++){
  const stopped=changeRoulette(wheel,stop,player,players,[],time);
  outcomes.add(stopped.selected.id);
 }
 assert.equal(outcomes.size,options.length);
 assert.equal(changeRoulette(wheel,stop,player,players,[],wheel.deadline),wheel);
 const fallback=changeRoulette(wheel,stop,{role:'server'},players,[],wheel.deadline+250);
 assert.equal(fallback.stopAt,wheel.deadline);
 assert.equal(fallback.selected.id,options[wheelSector(wheelTurn(wheel,wheel.deadline),options.length)].id);
 assert.equal(changeRoulette(fallback,{type:'roulette-dismiss',id:wheel.id},host,players,[],wheel.deadline+500),null);
});

test('12 000 tirages de production freinent sans recul jusqu’au centre du choix révélé',()=>{
 const lengths=[2,3,4,7,10,11,32,221,512];
 const pools=lengths.map(count=>Array.from({length:count},(_,index)=>({
  id:'playlist-'+index,name:'Écouter · Années 1980 / 1990 — Artistes français '+index
 })));
 for(let draw=0;draw<12_000;draw++){
  const mode=['automatic','participatory','vote'][draw%3];
  const options=pools[Math.floor(draw/3)%pools.length];
  const wheel=changeRoulette(null,{...start,options,mode},host,players,[],1000);
  const stopAt=mode==='automatic'?wheel.deadline:1000+draw%12000;
  const stopped=changeRoulette(wheel,{type:'roulette-stop',id:wheel.id},{role:'server'},players,[],stopAt);
  assert.ok(stopped.selected);
  const publicWheel=rouletteView(stopped,stopAt);
  assert.equal(publicWheel.result,null);
  const sectors=wheelChoices(publicWheel);
  const winner=sectors.findIndex(choice=>choice.id===stopped.selected.id);
  const finalTurn=wheelTurn(publicWheel,stopped.revealAt);
  assert.equal(wheelSector(finalTurn,sectors.length),winner);
  assert.ok(Math.abs(finalTurn-wheelCenter(winner,sectors.length)-Math.round(finalTurn-wheelCenter(winner,sectors.length)))<1e-10);
  let previous=wheelTurn(publicWheel,stopAt);
  if(mode!=='vote')assert.ok(Math.abs(previous-wheelTurn(wheel,stopAt))<1e-10);
  for(let time=stopAt+40;time<=stopped.revealAt;time+=40){
   const turn=wheelTurn(publicWheel,time);
   assert.ok(turn>=previous);
   previous=turn;
  }
  assert.equal(rouletteView(stopped,stopped.revealAt).result.id,stopped.selected.id);
 }
});

test('Une roulette en cours créée avant la mise à jour reste lisible',()=>{
 const state=changeRoulette(null,{...start,mode:'automatic'},host,players,[],100);
 delete state.initialTurn;
 const stopped={...state,stopAt:200,revealAt:2600};
 const view=rouletteView(stopped,2600);
 assert.equal(wheelChoices(view)[wheelSector(wheelTurn(view,2600),choices.length)].id,view.result.id);
});

test('Le vote pour une catégorie est suivi d’un nouveau vote sur ses playlists',()=>{
 const categories=[
  {id:'genres',name:'Genres',playlists:choices},
  {id:'decades',name:'Décennies',playlists:[{id:'1980',name:'Années 1980'}]}
 ];
 const vote=changeRoulette(null,{...start,kind:'playlist',mode:'vote',options:categories,categories,animation:false},host,players,[],1000);
 const cast=(state,player,choice,now)=>changeRoulette(state,{type:'roulette-vote',id:state.id,choice},{role:'player',team:player},players,[],now);
 const chosen=cast(cast(vote,'a','genres',1100),'b','genres',1200);
 const stage=changeRoulette(chosen,{type:'roulette-advance',id:vote.id},{role:'server'},players,[],1200);
 assert.equal(stage.mode,'vote');
 assert.equal(stage.category.id,'genres');
 assert.deepEqual(stage.choices,choices);
 assert.equal(rouletteView(stage,1200,'a').canVote,true);
 assert.equal(cast(stage,'a','1980',1250),stage);
 const result=cast(cast(stage,'a',choices[1].id,1300),'b',choices[1].id,1350);
 assert.deepEqual(rouletteView(result,1350).result,choices[1]);
});

 test('Les trois habillages conservent le moteur et les choix exacts, même avec 512 playlists',()=>{
 const options=Array.from({length:512},(_,index)=>({id:'playlist-'+index,name:'Playlist '+index}));
 for(const [kind,presentation,expected] of [['game',undefined,'imperial'],['playlist',undefined,'vinyl'],['playlist','jukebox','jukebox']]){
  for(const mode of ['automatic','participatory','vote']){
   const state=changeRoulette(null,{...start,kind,options,mode,presentation},host,players,[],1000);
   assert.equal(roulettePresentation(rouletteView(state,1000)),expected);
   const stopped=changeRoulette(state,{type:'roulette-stop',id:state.id},{role:'server'},players,[],state.deadline);
   const view=rouletteView(stopped,stopped.revealAt);
   const reel=wheelReel(view,stopped.revealAt);
   assert.equal(wheelChoices(view)[reel.index].id,view.result.id);
   assert.ok(Math.abs(reel.offset)<1e-8);
  }
 }
 assert.equal(roulettePresentation({kind:'playlist',stage:'category'}),'jukebox');
 assert.equal(roulettePresentation({kind:'playlist',category:{id:'genres'}}),'jukebox');
});

test('Présentation immobile : seul l’animateur lance, puis le délai repart à zéro',()=>{
 for(const mode of ['automatic','participatory']){
  const state=changeRoulette(null,{...start,mode,preview:true},host,players,[],1000);
  assert.equal(state.preview,true);
  assert.equal(state.deadline,null);
  assert.equal(wheelTurn(state,1000),wheelTurn(state,90000));
  const stop={type:'roulette-stop',id:state.id},launch={type:'roulette-launch',id:state.id};
  assert.equal(changeRoulette(state,stop,host,players,[],90000),state);
  assert.equal(changeRoulette(state,stop,{role:'server'},players,[],90000),state);
  assert.equal(changeRoulette(state,launch,{role:'player',team:'a'},players,[],90000),state);
  const started=changeRoulette(state,launch,host,players,[],90000);
  assert.equal(started.preview,false);
  assert.equal(started.startAt,90000);
  assert.equal(started.deadline,90000+(mode==='automatic'?3400:15000));
  assert.equal(changeRoulette(started,launch,host,players,[],91000),started);
  const ended=changeRoulette(started,stop,{role:'server'},players,[],started.deadline);
  assert.ok(rouletteView(ended,ended.revealAt).result);
 }
});
test('Les votes et les choix uniques ne nécessitent pas de lancement supplémentaire',()=>{
 const vote=changeRoulette(null,{...start,mode:'vote',preview:true},host,players,[],1000);
 assert.ok(!vote.preview);
 const single=changeRoulette(null,{...start,options:[choices[0]],preview:true},host,players,[],1000);
 assert.ok(rouletteView(single,1000).result);
});

test('Un vote sans voix lancé depuis la régie poursuit le tirage sans rester en aperçu',()=>{
 const groups=[{id:'genres',name:'Genres'},{id:'artists',name:'Artistes'}];
 const vote=changeRoulette(null,{...start,kind:'playlist',mode:'vote',preview:true,options:groups,
  categories:groups.map(group=>({...group,playlists:choices}))},host,players,[],1000);
 const stopped=changeRoulette(vote,{type:'roulette-stop',id:vote.id},{role:'server'},players,[],vote.deadline);
 const stage=changeRoulette(stopped,{type:'roulette-advance',id:vote.id},{role:'server'},players,[],stopped.revealAt+1600);
 assert.equal(stage.mode,'automatic');assert.equal(stage.preview,false);
 assert.equal(stage.deadline,stage.startAt+3400);
 const result=changeRoulette(stage,{type:'roulette-stop',id:stage.id},{role:'server'},players,[],stage.deadline);
 assert.ok(choices.some(choice=>choice.id===rouletteView(result,result.revealAt).result.id));
});
