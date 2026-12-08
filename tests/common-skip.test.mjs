import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame,canSkipRound,bingoQuestionId} from '../public/engine.js';
const qs=Array.from({length:40},(_,i)=>({id:'s'+i,title:'Titre '+i,artist:'Artiste '+i,kind:'audio',universe:'music',target:'title',answer:'Titre '+i,options:['Titre '+i,'Autre','C','D'],duration:30,points:100}));
const teams=['a','b','c'].map(id=>({id,name:id}));
test('Passer sans perte de vie ni points du Maillon faible',()=>{
 for(const settings of [{survival:true,survivalLives:2},{chain:true,chainCycle:6}]){
  let g=createGame(qs.slice(0,8),teams,'phone','qcm',settings);
  g=applyAction(g,{type:'play'},1000);g.teams[0].unbanked=80;
  g=applyAction(g,{type:'answer',team:'a',answer:qs[0].answer},g.startAt+100);
  const old=g;
  g=applyAction(g,{type:'skip',questionId:qs[0].id},g.startAt+200);
  assert.equal(g.phase,'ready');assert.equal(g.index,1);assert.equal(g.history.length,0);assert.equal(g.teams[0].score,0);
  assert.equal(g.teams[0].unbanked,80);assert.equal(g.teams[0].lives,old.teams[0].lives);
  assert.deepEqual(g.answers,{});assert.deepEqual(g.pending,{});
  g=applyAction(g,{type:'play'},10000);g=applyAction(g,{type:'answer',team:'a',answer:qs[1].answer},g.startAt+100);
  if(settings.chain)assert.equal(g.answers.a.total,80);
 }
});
test('Bingo : extrait reporté et cartons intacts, identifiant renouvelé',()=>{
 let g=createGame(qs,teams,'phone','qcm',{bingo:true,bingoQcm:true});
 g=applyAction(g,{type:'play'},1000);const cards=structuredClone(g.teams.map(t=>t.bingo));
 const id=publicGame(g,'a').question.id;
 g=applyAction(g,{type:'skip',questionId:qs[0].id},g.startAt+100);
 assert.equal(g.index,0);assert.equal(g.phase,'ready');assert.equal(g.questions.at(-1).id,qs[0].id);assert.deepEqual(g.teams.map(t=>t.bingo),cards);assert.notEqual(bingoQuestionId(g),id);
 assert.equal(canSkipRound({...g,index:39},g.questions[39]),false);
});
