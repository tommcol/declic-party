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
test('Tyrolien : tous justes, pas de montée directe, quatrième première place au temps récompensée',()=>{
 const teams=[{id:'a',position:1,streak:3},{id:'b',position:0,streak:0}];
 const roster=[{id:'1',team:'a'},{id:'2',team:'b'}];
 const result=resolveTyrolienRound(teams,roster,{'1':{correct:true,elapsed:100},'2':{correct:true,elapsed:500}},{levels:6,bonuses:true});
 assert.equal(result.loser,null);assert.equal(result.bonus,'a');assert.equal(result.teams[0].streak,4);assert.deepEqual(result.teams.map(t=>t.position),[1,0]);
});
test('Intitulé selon catégorie audiovisuelle',()=>{
 assert.match(screenQuestionPrompt(['films']),/^De quel film /);
 assert.match(screenQuestionPrompt(['cartoons']),/^De quel dessin animé /);
 assert.match(screenQuestionPrompt(['series']),/^De quelle série /);
 assert.match(screenQuestionPrompt(['tv','shows']),/^De quelle émission /);
});
