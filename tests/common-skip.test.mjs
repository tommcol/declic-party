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

test('Premier extrait indisponible : le salon est conservé dans les sept jeux classiques',()=>{
 const anchor={id:'anchor',title:'Ancre',artist:'Studio',year:1960};
 for(const [musicGame,settings] of [
  ['blind',{}],['bingo',{bingo:true,bingoQcm:true}],['timeline',{timelineMode:'individual',timelineAnchor:anchor}],
  ['covers',{}],['coversQuiz',{}],['chain',{chain:true,chainCycle:6}],['survival',{survival:true,survivalLives:2}]
 ]){
  const count=settings.bingo?40:8;
  const questions=qs.slice(0,count).map((q,i)=>({...q,year:1970+i}));
  let g={...createGame(questions,teams,'phone','qcm',settings),musicGame,teamPlan:{groups:[]}};
  const ids=g.teams.map(t=>t.id),gameId=g.gameId;
  assert.equal(canSkipRound(g,g.questions[0]),true,musicGame);
  g=applyAction(g,{type:'skip',questionId:questions[0].id},1000);
  assert.equal(g.phase,'lobby',musicGame);
  assert.equal(g.gameId,gameId);assert.deepEqual(g.teams.map(t=>t.id),ids);
  assert.deepEqual(g.teamPlan,{groups:[]});assert.equal(g.history.length,0);
  assert.equal(g.questions[g.index].id,questions[1].id);
  assert.equal(applyAction(g,{type:'skip',questionId:questions[0].id},1001),g);
  g=applyAction(g,{type:'play'},2000);
  assert.equal(g.phase,'playing',musicGame);
  if(settings.bingo){assert.equal(g.questions.length,40);assert.ok(g.teams.every(t=>t.bingo.card.length===16));}
  if(settings.timelineMode)assert.ok(g.teams.every(t=>t.timelineCards[0].id===anchor.id));
  if(settings.survival)assert.ok(g.teams.every(t=>t.lives===2));
 }
 const single=createGame(qs.slice(0,1),teams,'phone','qcm');
 assert.equal(canSkipRound(single,single.questions[0]),false);
});
test('Passer pendant une manche classique efface uniquement les réponses provisoires',()=>{
 for(const musicGame of ['blind','timeline','covers','coversQuiz']){
  const settings=musicGame==='timeline'?{timelineMode:'collective',timelineAnchor:{id:'anchor',title:'Ancre',year:1960}}:{};
  let g={...createGame(qs.slice(0,5).map((q,i)=>({...q,year:1970+i})),teams,'phone','qcm',settings),musicGame};
  g=applyAction(g,{type:'play'},1000);
  g.teams[0].score=123;g.teams[0].streak=2;
  g=applyAction(g,{type:'answer',team:'a',answer:musicGame==='timeline'?'1':qs[0].answer},g.startAt+100);
  const old=structuredClone(g);
  g=applyAction(g,{type:'skip',questionId:qs[0].id},g.startAt+200);
  assert.equal(g.phase,'ready',musicGame);assert.equal(g.index,1);
  assert.deepEqual(g.teams,old.teams);assert.deepEqual(g.history,old.history);
  assert.deepEqual(g.timelineCards,old.timelineCards);
  assert.deepEqual(g.pending,{});assert.deepEqual(g.answers,{});
  assert.equal(applyAction(g,{type:'answer',team:'a',questionId:qs[0].id,answer:qs[0].answer},10000),g);
 }
});
