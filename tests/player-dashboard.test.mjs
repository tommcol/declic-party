import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,preparePlayerDashboard,playerEveningDashboard,mergeSpectatorStats,spectatorRoundStats,returnToLobby,eveningTotals} from '../public/engine.js';
const teams=[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}];
const questions=[1,2].map(n=>({id:'q'+n,kind:'audio',universe:'music',target:'title',title:'Titre '+n,artist:'Artiste',answer:'Titre '+n,options:['Titre '+n,'Autre'],duration:10,points:100}));
test('Bilan personnel : temps, rang, historique au salon',()=>{
 let game=createGame(questions,teams,'phone','qcm',{speed:false,streak:false});game.musicGame='blind';
 for(let i=0;i<2;i++){
  game=applyAction(game,{type:'play'},i*30000);
  game=applyAction(game,{type:'answer',team:'a',answer:questions[i].answer},game.startAt+1000+i*2000);
  game=applyAction(game,{type:'reveal'},game.startAt+4000);
  game=applyAction(game,{type:'next'},game.endAt+1000);
 }
 const prepared=preparePlayerDashboard(game);const data=playerEveningDashboard(game,'a',prepared);
 assert.equal(playerEveningDashboard(game,'b',prepared).rankings,data.rankings);
 assert.equal(data.correct,2);assert.equal(data.played,2);assert.equal(data.average,2000);assert.equal(data.best,1000);assert.equal(data.slowest,3000);
 assert.equal(data.games[0].score,game.teams[0].score);
 assert.equal(data.games[0].points,100);
 assert.equal(data.rank,1);assert.equal(data.wins,1);assert.equal(data.games.length,1);assert.equal(data.rankings.speed[0].id,'a');
 const lobby=returnToLobby(game,eveningTotals(game));const next=playerEveningDashboard(lobby,'a');
 assert.equal(next.points,data.points);assert.equal(next.games.length,1);assert.equal(next.slowest,3000);
});
test('Hors compétition : temps des bonnes réponses uniquement et points séparés',()=>{
 const one=spectatorRoundStats(questions[0],{correct:true,attempts:1,elapsed:1200,total:100});
 const two=spectatorRoundStats(questions[1],{correct:false,attempts:1,elapsed:9000,total:0});
 assert.deepEqual(mergeSpectatorStats(one,two),{answered:2,correct:1,timed:1,elapsed:1200,best:1200,slowest:1200,points:100});
});
