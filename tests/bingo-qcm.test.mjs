import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame,bingoQuestionId} from '../public/engine.js';
import {qcmVerdictForGame} from '../public/qcm-verdict.js';
test('Bingo QCM : points sur/hors carton, absence, confidentialité et marquage',()=>{
 const qs=Array.from({length:40},(_,i)=>({id:'s'+i,title:'Titre '+i,artist:'Artiste '+i,kind:'audio',target:'title',answer:'Titre '+i,options:['Titre '+i,'Autre','C','D'],duration:30,points:100}));
 const teams=['a','b','c','d'].map(id=>({id,name:id}));
 let g=createGame(qs,teams,'phone','qcm',{bingo:true,bingoQcm:true,speed:false});
 g=applyAction(g,{type:'play'},1000);
 // Deterministic cards for the scoring test, without changing the engine draw.
 g.teams[0].bingo.card=qs.slice(0,16).map(({id,title,artist})=>({id,title,artist}));
 g.teams[1].bingo.card=qs.slice(1,17).map(({id,title,artist})=>({id,title,artist}));
 g.teams[2].bingo.card=qs.slice(0,16).map(({id,title,artist})=>({id,title,artist}));
 g.teams[3].bingo.card=qs.slice(0,16).map(({id,title,artist})=>({id,title,artist}));
 const q=publicGame(g,'a').question;
 assert.equal(q.id,bingoQuestionId(g));assert.ok(q.id.includes(g.gameId));assert.equal(q.answer,undefined);assert.equal(q.options.length,4);
 for(const [team,answer] of [['a','Titre 0'],['b','Titre 0'],['c','Autre']])g=applyAction(g,{type:'answer',team,answer},g.startAt+100);
 assert.deepEqual(['a','b','c'].map(id=>g.answers[id].total),[50,20,0]);
 g=applyAction(g,{type:'reveal'},g.startAt+1000);
 assert.deepEqual(g.teams.map(t=>t.score),[50,20,0,0]);assert.deepEqual(g.teams.map(t=>t.bingo.marked.includes('s0')),[true,false,true,true]);
 const tv=publicGame(g);assert.equal(qcmVerdictForGame(tv,tv.question).votes,3);
});

test('Bingo : une réponse retardée ne peut pas cibler le même tirage du jeu suivant',()=>{
 const qs=Array.from({length:40},(_,i)=>({id:'s'+i,title:'Titre '+i,artist:'Artiste '+i,kind:'audio',universe:'music',target:'title',answer:'Titre '+i,options:['Titre '+i,'Autre','C','D'],duration:30,points:100}));
 const teams=[{id:'a',name:'A'}];
 const first=applyAction(createGame(qs,teams,'phone','qcm',{bingo:true,bingoQcm:true}),{type:'play'},1000);
 const next=applyAction(createGame(qs,teams,'phone','qcm',{bingo:true,bingoQcm:true}),{type:'play'},2000);
 assert.equal(first.index,next.index);assert.notEqual(first.gameId,next.gameId);
 assert.notEqual(publicGame(first,'a').question.id,publicGame(next,'a').question.id);
 assert.equal(publicGame(next,'a').question.id,bingoQuestionId(next));
});
