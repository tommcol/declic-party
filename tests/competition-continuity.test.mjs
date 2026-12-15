import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame,chainVoteStatistics} from '../public/engine.js';
const teams=['a','b','c'].map(id=>({id,name:id}));
const q=i=>({id:'s'+i,title:'Titre '+i,artist:'Artiste',kind:'audio',universe:'music',target:'title',answer:'Titre '+i,options:['Titre '+i,'Autre','C','D'],duration:30,points:100});
test('Les votes reçoivent les véritables statistiques de tous les candidats',()=>{
 const state={settings:{chain:true,chainCycle:6},phase:'reveal',chainVote:{},teams:teams.map(t=>({...t,score:80})),history:[{results:[{id:'a',result:{correct:true,elapsed:100}},{id:'b',result:{correct:true,elapsed:700}},{id:'c',result:{correct:false,elapsed:50}}]}]};
 assert.deepEqual(chainVoteStatistics(state).map(({id,correct,average})=>({id,correct,average})),[{id:'a',correct:1,average:100},{id:'b',correct:1,average:700},{id:'c',correct:0,average:null}]);
});
test('Dernier survivant : limite progressive et départage final',()=>{
 let g=createGame(Array.from({length:15},(_,i)=>q(i)),teams,'phone','qcm',{survival:true,survivalSuddenDeath:true,survivalLives:3});
 for(let i=0;i<15;i++){
  g=applyAction(g,{type:'play'},i*60000);
  assert.equal(g.endAt-g.startAt,(i<5?30:i<10?20:10)*1000);
  for(const [id,elapsed] of [['a',100],['b',200],['c',300]])g=applyAction(g,{type:'answer',team:id,answer:q(i).answer},g.startAt+elapsed);
  g=applyAction(g,{type:'reveal'},g.startAt+1000);
  if(i<14){assert.equal(g.survivalWinner,undefined);g=applyAction(g,{type:'next'},g.endAt+1000);}
 }
 assert.equal(g.survivalWinner,'a');assert.ok(g.teams.filter(t=>t.id!=='a').every(t=>t.eliminated));
});
test('Égalité finale : aucun recyclage si la réserve est épuisée',()=>{
 let g=createGame([q(0),q(1)],teams,'phone','qcm',{survival:true,survivalSuddenDeath:true,survivalLives:3});
 for(let i=0;i<2;i++){
  g=applyAction(g,{type:'play'},i*60000);
  for(const t of teams)g=applyAction(g,{type:'answer',team:t.id,answer:q(i).answer},g.startAt+100);
  g=applyAction(g,{type:'reveal'},g.startAt+1000);
  g=applyAction(g,{type:'next'},g.endAt+1000);
 }
 assert.equal(g.phase,'finished');assert.equal(g.questions.length,2);assert.equal(g.finishReason,'interrupted');
 assert.equal(g.survivalWinner,undefined);assert.equal(publicGame(g,'a').survivalTieBreak,true);
});
