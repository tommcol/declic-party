import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,BINGO_CARD_SIZE,BINGO_DRAW_SIZE,BINGO_MILESTONE_BONUSES} from '../public/engine.js';
test('Bingo 40 tirages : cartons distincts, marquage limité à la grille et bonus',()=>{
 const qs=Array.from({length:40},(_,i)=>({id:'s'+i,title:'Titre '+i,artist:'Artiste '+i,kind:'audio',target:'title',answer:'Titre '+i,options:['Titre '+i,'Autre'],duration:30,points:100}));
 let g=createGame(qs,[{id:'a',name:'A'},{id:'b',name:'B'}],'phone','qcm',{bingo:true});
 g=applyAction(g,{type:'play'},1000);
 assert.equal(g.teams[0].bingo.card.length,BINGO_CARD_SIZE);
 assert.equal(g.questions.length,BINGO_DRAW_SIZE);
 assert.notDeepEqual(g.teams[0].bingo.card.map(s=>s.id).sort(),g.teams[1].bingo.card.map(s=>s.id).sort());
 for(let i=0;i<40;i++){
  const q=g.questions[g.index];
  g=applyAction(g,{type:'reveal'},g.startAt+1000);
  for(const t of g.teams)assert.equal(t.bingo.marked.includes(q.id),t.bingo.card.some(s=>s.id===q.id));
  if(i<39){g=applyAction(g,{type:'next'},g.endAt+1000);g=applyAction(g,{type:'play'},g.endAt+2000);}
 }
 assert.deepEqual(g.teams.map(t=>t.bingo.marked.length),[16,16]);
 assert.deepEqual(g.bingoMilestones.map(x=>x.rows),[1,2,3,4]);
 assert.equal(g.bingoMilestones.reduce((sum,m)=>sum+BINGO_MILESTONE_BONUSES[m.rows],0),750);
});
