import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame} from '../public/engine.js';
import {resolveTyrolienRound} from '../src/tyrolien.js';
import {screenQuestionPrompt} from '../public/catalog.js';
const qs=Array.from({length:12},(_,i)=>({id:'s'+i,kind:'audio',universe:'music',target:'title',title:'Titre '+i,artist:'Artiste '+i,answer:'Titre '+i,options:['Titre '+i,'Autre','C','D'],duration:30,points:100}));
const teams=['a','b','c'].map(id=>({id,name:id}));
test('Maillon faible : six extraits, barème fixe, sécurisation uniquement au verdict',()=>{
 let game=createGame(qs,teams,'phone','qcm',{chain:true,chainCycle:6});
 for(let i=0;i<6;i++){
  game=applyAction(game,{type:'play'},100000+i*60000);
  const t=game.startAt+100;
  const before=game;
  assert.equal(applyAction(game,{type:'chain-bank',team:'a'},t),before);
  game=applyAction(game,{type:'answer',team:'a',answer:qs[i].answer},t);
  assert.equal(game.answers.a.total,80+i*10);
  game=applyAction(game,{type:'reveal'},t+1000);
  assert.equal(!!game.chainVote,i===5);
  game=applyAction(game,{type:'chain-bank',team:'a'},t+1100);
  assert.equal(game.teams[0].unbanked,0);
  if(i<5)game=applyAction(game,{type:'next'},t+2000);
 }
 assert.equal(game.teams[0].score,630);
});
test('Tyrolien : tous justes, pas de montée directe, pas de départage au temps',()=>{
 const teams=[{id:'a',position:1,streak:3},{id:'b',position:0,streak:0}];
 const roster=[{id:'1',team:'a'},{id:'2',team:'b'}];
 const result=resolveTyrolienRound(teams,roster,{'1':{correct:true,elapsed:100},'2':{correct:true,elapsed:500}},{levels:6,bonuses:true});
 assert.equal(result.loser,null);assert.equal(result.bonus,null);assert.equal(result.teams[0].streak,0);assert.deepEqual(result.teams.map(t=>t.position),[1,0]);
});
test('Intitulé selon catégorie audiovisuelle',()=>{
 assert.match(screenQuestionPrompt(['films']),/^De quel film /);
 assert.match(screenQuestionPrompt(['cartoons']),/^De quel dessin animé /);
 assert.match(screenQuestionPrompt(['series']),/^De quelle série /);
 assert.match(screenQuestionPrompt(['tv','shows']),/^De quelle émission /);
});

function chainRound(game,answer=true){
 game=applyAction(game,{type:'play'},100000+game.index*60000);
 if(answer!==null)game=applyAction(game,{type:'answer',team:'a',answer:answer?game.questions[game.index].answer:'Autre'},game.startAt+100);
 return applyAction(game,{type:'reveal'},game.startAt+1000);
}
const bank=game=>applyAction(game,{type:'chain-bank',team:'a'},game.startAt+1200);
const next=game=>applyAction(game,{type:'next'},game.startAt+2000);
test('Maillon faible : six réussites sans banque donnent 945 pts, y compris au dernier verdict',()=>{
 for(const size of [6,12]){
  let game=createGame(qs.slice(0,size),teams,'phone','qcm',{chain:true,chainCycle:6});
  for(const [i,total] of [80,187,324,494,700,945].entries()){
   game=chainRound(i?next(game):game);
   const view=publicGame(game,'a');
   assert.equal(view.chainUnbanked||view.chainAutoBank,total);
   assert.equal(publicGame(game,'b').chainBonus,0);
   assert.equal(publicGame(game).chainBonus,undefined);
  }
  if(size===6)assert.equal(game.chainFinalBank.a,945);
  else{
   assert.equal(game.chainVote!==null,true);
   assert.equal(publicGame(game,'a').chainBonus,315);
   game=bank(game);
   assert.equal(publicGame(game).chainBankedTotal,945);
  }
  assert.equal(bank(game),game);
  assert.equal(game.teams[0].score,945);
  assert.equal(publicGame(game,'a').chainBankBonus,315);
 }
});
test('Maillon faible : banque, erreur et absence réinitialisent la série, les points acquis restent protégés',()=>{
 for(const answer of [false,null]){
  let game=createGame(qs,teams,'phone','qcm',{chain:true,chainCycle:6});
  game=bank(chainRound(next(chainRound(game))));
  assert.equal(game.teams[0].score,187);
  game=chainRound(next(game));
  assert.equal(game.teams[0].unbanked,100);
  assert.equal(publicGame(game,'a').chainBankBonus,undefined);
  game=chainRound(next(game));
  assert.equal(game.teams[0].unbanked,231);
  game=chainRound(next(game),answer);
  assert.equal(game.teams[0].unbanked,0);
  game=bank(chainRound(next(game)));
  assert.equal(game.teams[0].score,317);
 }
});
test('Maillon faible : le bonus reste plafonné après le vote et lors du transfert final',()=>{
 let game=createGame(qs,teams,'phone','qcm',{chain:true,chainCycle:6});
 for(let i=0;i<6;i++)game=chainRound(i?next(game):game);
 game=applyAction(game,{type:'next',closeVote:true},game.startAt+1400);
 game=chainRound(next(game));
 assert.equal(game.teams[0].unbanked,1065);
 game=applyAction(game,{type:'stop'},game.startAt+2000);
 assert.equal(game.teams[0].score,1065);
});
