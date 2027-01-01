import assert from 'node:assert/strict';
import test from 'node:test';
import {eveningGameResult, createGame, publicGame, roundStatistics, snapshotGame, musicPerformance} from '../public/engine.js';
import {teamIdentity} from '../public/teams.js';
import {applyMountain, mountainSettings, mountainView, startMountain} from '../src/tyrolien-game.js';

const clip=id=>({id,kind:'audio',universe:'music',target:'title',title:'Chanson '+id,artist:'Musicien',
 prompt:'Quel titre ?',answer:'Chanson '+id,options:['Chanson '+id,'Autre titre'],duration:5,points:100});

function fixture(count, settings={}, options={}){
 const groups=Array.from({length:count},(_,index)=>teamIdentity(index));
 const players=Array.from({length:count+1},(_,index)=>({id:'p'+index,name:'Joueur '+index}));
 const assignments=Object.fromEntries(players.map(({id},index)=>[id,String(index%count)]));
 let room={...createGame(['a',...Array.from({length:29},(_,i)=>'unique-'+i)].map(clip),players,'phone','qcm',settings),mountain:mountainSettings(options)};
 startMountain(room,{groups,assignments});
 room=applyMountain(room,{type:'play'},0);
 return room;
}
function playReady(room,now){
 assert.equal(room.phase,'ready');
 return applyMountain(room,{type:'play',questionId:room.questions[room.index].id},now);
}
function answer(room,player,right,elapsed){
 const q=room.questions[room.index];
 return applyMountain(room,{type:'answer',team:player,answer:right?q.answer:'Autre titre',questionId:q.id},room.startAt+elapsed);
}

for(const count of [2,3,4,5,6]){
 test(`Tyrolien intégré · ${count} équipes, tailles différentes et points communs`,()=>{
  let room=fixture(count,{titlePoints:200,speed:true});
  room=answer(room,'p0',true,100);
  const dup=answer(room,'p0',true,200);
  assert.equal(dup,room);
  for(let index=1;index<count;index++)room=answer(room,'p'+index,index!==1,200+index);
  room=answer(room,"p"+count,true,300);
  const result=applyMountain(room,{type:'reveal'},room.startAt+500);
  assert.equal(result.mountain.loser,'1');
  assert.equal(result.mountain.teams[1].position,1);
  assert.equal(result.mountain.results.find(team=>team.id==='0').players,2);
  assert.ok(result.teams[0].score>200);
  assert.equal(result.teams[1].score,0);
  assert.equal(applyMountain(result,{type:'reveal'},9000),result);
  assert.equal(publicGame(room,'p0').question.answer,undefined);
  assert.equal(publicGame(result,'p0').question.title,'Chanson a');
 });
}

test('Série collective, attaque votée et participation après élimination',()=>{
 let room=fixture(3,{streak:true,jokers:true},{levels:5});
 room.mountain.teams.find(t=>t.id==='2').position=1;
 for(let i=0;i<4;i++){
  room=answer(room,'p0',true,100);
  room=answer(room,'p3',true,110);
  room=answer(room,'p1',false,200);
  room=answer(room,'p2',false,200);
  room=applyMountain(room,{type:'reveal'},room.startAt+500);
  if(i<3)room=playReady(applyMountain(room,{type:'next'},room.mountain.showUntil||room.startAt+600),room.mountain.showUntil||room.startAt+600);
 }
 assert.equal(room.mountain.beneficiary,'0');
 assert.ok(room.teams[0].joker.held);
 assert.ok(room.answers.p0.breakdown.streak>0);
 room=applyMountain(room,{type:'next'},room.mountain.showUntil||room.startAt+1000);
 assert.equal(room.mountain.phase,'vote');
 assert.equal(mountainView(room,'player','p0').tallies,undefined);
 assert.equal(applyMountain(room,{type:'ty-vote',player:'p2',value:'1'},room.nextAt-5000),room);
 room=applyMountain(room,{type:'ty-vote',player:'p0',value:'2'},room.nextAt-5000);
 assert.equal(applyMountain(room,{type:'ty-vote',player:'p0',value:'1'},room.nextAt-3000),room);
 room=applyMountain(room,{type:'ty-tick'},room.nextAt);
 assert.equal(room.mountain.target,'2');
 assert.deepEqual(room.mountain.eliminated,['2']);
 assert.equal(room.mountain.teams[0].streak,0);
 assert.equal(room.nextAt,0);
 room=playReady(applyMountain(room,{type:'next'},Math.max(room.startAt+17000,room.mountain.showUntil||0)),Math.max(room.startAt+17000,room.mountain.showUntil||0));
 assert.equal(mountainView(room,'player','p2').team,'2');
 room=answer(room,'p2',true,10);
 room=answer(room,'p0',true,100);
 room=applyMountain(room,{type:'reveal'},room.startAt+500);
 assert.equal(room.teams[2].score,0);
 assert.ok(room.spectatorPoints.p2>0);
 assert.equal(publicGame(room,'p2').spectatorPoints,room.spectatorPoints.p2);
 assert.ok(!room.history.at(-1).results.some(row=>row.id==='p2'));
 assert.ok(!room.mountain.results.some(team=>team.id==='2'));
 assert.deepEqual(room.mountain.losers.sort(),['0','1']);
});

test('Égalité parfaite, pause, titres uniques et historique borné',()=>{
 let room=fixture(2,{autoNext:true,autoNextSeconds:3});
 room=applyMountain(room,{type:'pause'},room.startAt+500);
 assert.equal(room.phase,'paused');
 room=applyMountain(room,{type:'resume'},10000);
 assert.equal(room.endAt,14500);
 let previous,first;const heard=new Set();
 for(let i=0;i<25;i++){
  const q=room.questions[room.index];
  first??=q;
  assert.ok(!heard.has(q.title));heard.add(q.title);
  assert.notEqual(q.title,previous?.title);
  assert.notEqual(q.id,previous?.id);
  if(previous)assert.equal(applyMountain(room,{type:'answer',team:'p0',questionId:previous.id,answer:q.answer},room.startAt+100),room);
  room=applyMountain(room,{type:'timeout'},room.endAt);
  assert.equal(room.mountain.loser,null);
  previous=q;
  const now=room.nextAt;
  room=applyMountain(room,{type:'ty-tick'},now);
  const ready=room;
  assert.equal(ready.startAt,0);
  assert.equal(applyMountain(ready,{type:'ty-tick'},now+60000),ready);
  assert.equal(applyMountain(ready,{type:'answer',team:'p0',answer:'Autre titre'},now+60000),ready);
  assert.equal(applyMountain(ready,{type:'play',questionId:q.id},now+60000),ready);
  room=playReady(ready,now+60000);
 }
 assert.equal(room.mountain.roundsPlayed,25);
 assert.equal(room.history.length,20);
 assert.equal(publicGame(room,'p0').history.length,20);
 const archive=snapshotGame(room);
 assert.equal(archive.rounds.length,25);
 assert.equal(archive.rounds[0].question.id,first.id);
 assert.equal(musicPerformance(archive.rounds).artist[0].rounds,25);
 assert.equal(roundStatistics(room.history,room.teams,room.archivedStats)[0].absent,25);
});

test('Deux équipes, attaque directe, victoire et arrêt du moteur',()=>{
 let room=fixture(2,{},{levels:5});
 room.mountain.teams.find(t=>t.id==='1').position=1;
 for(let i=0;i<4;i++){
  room=answer(room,'p0',true,100);
  room=answer(room,'p2',true,100);
  room=applyMountain(room,{type:'reveal'},room.startAt+500);
  if(i<3)room=playReady(applyMountain(room,{type:'next'},room.mountain.showUntil||room.startAt+600),room.mountain.showUntil||room.startAt+600);
 }
 room=applyMountain(room,{type:'ty-tick'},room.nextAt);
 assert.equal(room.mountain.phase,'attack');
 assert.equal(room.mountain.winner,'0');
 room=applyMountain(room,{type:'ty-tick'},room.nextAt);
 assert.equal(room.phase,'finished');
 assert.equal(room.nextAt,0);
 assert.equal(applyMountain(room,{type:'next'},100000),room);
});

test('Une montée ne peut pas être interrompue par une avance automatique ou manuelle',()=>{
 let room=fixture(2,{autoNext:true,autoNextSeconds:3});
 room=answer(room,'p0',true,100);room=answer(room,'p2',true,110);
 room=applyMountain(room,{type:'reveal'},room.startAt+500);
 assert.equal(room.mountain.loser,'1');
 assert.equal(room.mountain.showUntil-room.mountain.showStartedAt,10000);
 assert.ok(room.nextAt>=room.mountain.showUntil);
 assert.equal(applyMountain(room,{type:'next'},room.mountain.showUntil-1),room);
 assert.equal(applyMountain(room,{type:'ty-tick'},room.mountain.showUntil-1),room);
 assert.equal(applyMountain(room,{type:'next'},room.mountain.showUntil).phase,'ready');
});

test('Les nouvelles montagnes sont limitées à cinq à neuf paliers',()=>{assert.equal(mountainSettings({levels:4}).levels,5);assert.equal(mountainSettings({levels:15}).levels,9);assert.equal(mountainSettings({levels:7}).levels,7);});

test('La vingtième manche ne donne pas la victoire au plus bas et ne raccourcit pas le chrono',()=>{
 let room=fixture(2,{},{bonuses:false});room.mountain.roundsPlayed=19;
 room.mountain.teams[0].position=1;room.mountain.teams[1].position=2;
 room.questions[1].duration=17;
 room=answer(room,'p0',true,100);room=answer(room,'p1',true,200);room=answer(room,'p2',true,100);
 room=applyMountain(room,{type:'reveal'},room.startAt+500);
 assert.equal(room.mountain.winner,null);
 room=applyMountain(room,{type:'next'},room.endAt+500);
 assert.equal(room.phase,'ready');
 assert.equal(room.questions[room.index].duration,17);
 assert.deepEqual(room.mountain.teams.map(t=>t.position),[1,2]);
});

test('Tyrolien : passer un extrait ne compte pas comme un palier ni une manche jouée',()=>{
 let room=fixture(2);
 room=answer(room,'p0',true,100);
 const before=structuredClone(room);
 const questionId=room.questions[room.index].id;
 room=applyMountain(room,{type:'skip',questionId},room.startAt+200);
 assert.equal(room.phase,'ready');assert.equal(room.history.length,0);
 assert.equal(room.mountain.roundsPlayed,0);
 assert.equal(room.mountain.round||1,before.mountain.round||1);
 assert.deepEqual(room.mountain.teams,before.mountain.teams);
 assert.deepEqual(room.teams,before.teams);
 assert.deepEqual(room.answers,{});assert.deepEqual(room.pending,{});
 room=playReady(room,10000);
 assert.equal(applyMountain(room,{type:'answer',team:'p0',questionId,answer:'Chanson a'},room.startAt+100),room);
});


test('Une sélection courte boucle sans doublon consécutif, sans perdre les manches ni les paliers',()=>{
 let room=fixture(2);room.questions=room.questions.slice(0,3);
 room.mountain.teams[1].position=2;
 const ids=new Set(),titles=room.questions.map(q=>q.title).sort();
 let previous,cycle=[];
 for(let i=0;i<33;i++){
  const q=room.questions[room.index];
  assert.notEqual(q.title,previous);previous=q.title;
  assert.ok(!ids.has(q.id));ids.add(q.id);
  cycle.push(q.title);
  if(cycle.length===3){assert.deepEqual(cycle.sort(),titles);cycle=[];}
  room=applyMountain(room,{type:'timeout'},room.endAt);
  room=playReady(applyMountain(room,{type:'next'},room.endAt+1),room.endAt+2);
 }
 assert.equal(room.mountain.teams[1].position,2);
 assert.equal(room.mountain.round,34);
 assert.equal(snapshotGame(room).rounds.length,33);
 assert.equal(room.questions.length,3);
 assert.equal(applyMountain(room,{type:'stop'},room.startAt+100).finishReason,'interrupted');
});

test('Avec un seul extrait, la manche suivante reste jouable et rejette les anciennes réponses',()=>{
 let room=fixture(2);room.questions=room.questions.slice(0,1);
 const id=room.questions[0].id;
 room=applyMountain(room,{type:'timeout'},room.endAt);
 room=playReady(applyMountain(room,{type:'next'},room.endAt+1),room.endAt+2);
 assert.equal(room.questions[0].sourceId,id);
 assert.notEqual(room.questions[0].id,id);
 assert.equal(applyMountain(room,{type:'answer',team:'p0',questionId:id,answer:'Chanson a'},room.startAt+100),room);
});

test('Quatre sans-faute collectifs ne départagent pas les équipes au chrono',()=>{
 let room=fixture(3);
 for(let i=1;i<=4;i++){
  for(const [id,ms] of [['p0',100],['p3',120],['p1',200],['p2',300]])room=answer(room,id,true,ms);
  room=applyMountain(room,{type:'reveal'},room.startAt+400);
  assert.equal(room.mountain.loser,null);
  assert.equal(room.mountain.teams[0].streak,0);
  if(i<4)room=playReady(applyMountain(room,{type:'next'},room.startAt+500),room.startAt+600);
 }
 assert.equal(room.mountain.beneficiary,null);
 assert.deepEqual(room.mountain.teams.map(t=>t.position),[0,0,0]);
});

test('Chute simultanée des finalistes, fin de partie sans faux gagnant',()=>{
 let room=fixture(2);
 room.mountain.teams.forEach(t=>t.position=room.mountain.levels);
 room=answer(room,'p0',false,120);
 room=applyMountain(room,{type:'timeout'},room.endAt);
 assert.equal(room.mountain.draw,true);
 assert.deepEqual(room.mountain.teams.map(t=>t.sharedRank),[1,1]);
 room=applyMountain(room,{type:'ty-tick'},room.nextAt);
 assert.equal(room.phase,'finished');
 assert.equal(room.mountain.winner,null);
 const report=eveningGameResult(room);
 assert.equal(report.status,'completed');
 assert.deepEqual(report.rows.map(t=>t.rank),[1,1,1]);
});

test('Tous faux, chaque équipe monte une seule fois, même après une seconde révélation',()=>{
 let room=fixture(3);
 room=answer(room,'p0',false,100);
 room=answer(room,'p1',false,250);
 room=answer(room,'p2',false,400);
 room=answer(room,'p3',false,600);
 room=applyMountain(room,{type:'reveal'},room.startAt+800);
 assert.equal(room.mountain.losers.length,3);
 room=applyMountain(room,{type:'reveal'},room.startAt+900);
 assert.deepEqual(room.mountain.teams.map(t=>t.position),[1,1,1]);
});

test('Une erreur suffit, les coéquipiers comptent et le sans-faute est protégé',()=>{
 let room=fixture(3);
 room=answer(room,'p0',false,100);
 room=answer(room,'p1',false,200);
 room=answer(room,'p3',true,700);
 room=answer(room,'p2',true,900);
 room=applyMountain(room,{type:'reveal'},room.startAt+1000);
 assert.deepEqual(room.mountain.losers.sort(),['0','1']);
 assert.deepEqual(room.mountain.teams.map(t=>t.position),[1,1,0]);
});

test('Une absence compte comme une erreur',()=>{
 let room=fixture(2);
 room=answer(room,'p0',true,100);
 room=answer(room,'p1',false,200);
 room=applyMountain(room,{type:'timeout'},room.endAt);
 assert.deepEqual(room.mountain.teams.map(t=>t.position),[1,1]);
});
