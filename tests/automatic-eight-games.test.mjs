import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,eveningGameResult,eveningTotals,returnToLobby} from '../public/engine.js';
import {applyMountain,mountainSettings,startMountain} from '../src/tyrolien-game.js';
import {teamIdentity} from '../public/teams.js';

const teams=['a','b','c'].map(id=>({id,name:id}));
const anchor={id:'anchor',title:'Ancre',artist:'Studio',year:1960};
const games=[
 ['blind',{},3],['bingo',{bingo:true,bingoQcm:true},40],
 ['timeline',{timelineMode:'individual',timelineAnchor:anchor},5],
 ['covers',{},3],['coversQuiz',{},3],
 ['chain',{chain:true,chainCycle:6},8],
 ['survival',{survival:true,survivalLives:2,survivalSuddenDeath:true},15],
 ['tyrolien',{},25]
];
function questions(game,count){
 return Array.from({length:count},(_,i)=>{
  const title='Titre '+i;
  const target=game==='timeline'?'timeline':game==='covers'?'coverChoice':game==='coversQuiz'?'coversQuiz':'title';
  return {id:game+'-'+i,kind:'audio',universe:'music',title,artist:'Studio',year:1970+i,target,
   answer:game==='covers'?'A':title,options:game==='covers'?['A','B','C','D']:[title,'Autre','C','D'],duration:5,points:100,prompt:'Quel titre ?'};
 });
}
for(const [musicGame,settings,count] of games)test('Cycle automatique sur horloge simulée · '+musicGame,()=>{
 let g={...createGame(questions(musicGame,count),teams,'phone','qcm',{...settings,autoHost:true,autoNextSeconds:3,speed:false}),musicGame,showAnimations:false};
 const mountain=musicGame==='tyrolien';
 if(mountain){
  g.mountain=mountainSettings({individual:true,bonuses:false});
  startMountain(g,{groups:teams.map((_,i)=>teamIdentity(i)),assignments:{a:'0',b:'1',c:'2'}});
 }
 const act=(action,at)=>{g=(mountain?applyMountain:applyAction)(g,action,at);};
 let now=1000,played=0,votes=0;
 while(g.phase!=='finished'&&played<=count+5){
  assert.ok(['lobby','ready'].includes(g.phase),musicGame+' attente');
  const q=g.questions[g.index];act({type:'play',questionId:q.id},now);
  assert.equal(g.phase,'playing');
  const active=g.teams.filter(t=>!t.eliminated);
  for(const [i,t] of active.entries()){
   const answer=musicGame==='timeline'?String(g.history.length+1):mountain&&(t.id==='c'||t.id==='b'&&played>=20)?'Autre':q.answer;
   act({type:'answer',team:t.id,answer,questionId:q.id},g.startAt+100+i*100);
  }
  act({type:'timeout'},g.endAt);
  assert.equal(g.phase,'reveal');
  assert.ok(g.nextAt>g.endAt,musicGame+' échéance de révélation');
  played++;
  if(g.chainVote){
   const ids=g.teams.filter(t=>!t.eliminated).map(t=>t.id);
   for(const id of ids)act({type:'chain-vote',team:id,candidate:id===ids[0]?ids[1]:ids[0]},g.endAt+100);
   now=g.nextAt;act({type:'next'},now);
   assert.equal(g.chainVote,null);assert.equal(g.phase,'reveal');
   votes++;
  }
  now=g.nextAt;
  act({type:mountain?'ty-tick':'next'},now);
  now+=1;
 }
 assert.equal(g.phase,'finished',musicGame);
 assert.ok(played>0);
 if(!mountain)assert.equal(played,count);
 if(musicGame==='chain')assert.equal(votes,1);
 if(musicGame==='bingo')assert.ok(g.teams.every(t=>t.bingo.marked.length===16));
 if(mountain){
  assert.ok(played>count);
  assert.equal(g.mountain.winner,'0');
  assert.equal(g.mountain.eliminated.length,2);
 }
 assert.equal(eveningGameResult(g).status,'completed');
 const totals=eveningTotals(g);
 const lobby=returnToLobby(g,totals);
 assert.equal(lobby.phase,'lobby');
 assert.deepEqual(lobby.teams.map(t=>t.id),g.teams.map(t=>t.id));
 assert.deepEqual(lobby.eveningTotals,totals);
 assert.ok(lobby.teams.every(t=>t.score===0));
});
