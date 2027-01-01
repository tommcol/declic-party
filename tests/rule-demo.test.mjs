import test from 'node:test';
import assert from 'node:assert/strict';
import {ruleDemoSteps,gameRuleSummary,recordingCredit} from '../public/rule-demo.js';
test('Every active musical game has three independent teaching beats',()=>{
 for(const id of ['blind','bingo','timeline','covers','coversQuiz','survival','chain','tyrolien']){
  const steps=ruleDemoSteps(id);assert.equal(steps.length,3,id);for(const step of steps)assert.equal(step.length,3,id);
 }
 assert.deepEqual(ruleDemoSteps('unknown'),[]);
});

test('Les règles modernes explicites correspondent aux huit jeux actifs',()=>{
 assert.match(gameRuleSummary('bingo'),/16 titres parmi 40/);
 assert.match(gameRuleSummary('bingo'),/zéro point de réponse/);
 assert.match(gameRuleSummary('chain'),/80, 90, 100, 110, 120 puis 130/);
 assert.match(gameRuleSummary('survival'),/30 secondes.*20, 10 et 5 secondes/);
 assert.match(gameRuleSummary('tyrolien'),/2 à 6 concurrents/);
 assert.match(gameRuleSummary('tyrolien'),/tout le monde a répondu juste/);
 assert.match(gameRuleSummary('coversQuiz'),/mode mélangé/);
});
test('Les extraits locaux ne sont jamais présentés comme des liens Deezer',()=>{
 assert.deepEqual(recordingCredit({provider:'MP3 local',link:'https://www.deezer.com/track/1'}),{label:'Extrait issu de la bibliothèque MP3 locale'});
 assert.deepEqual(recordingCredit({provider:'Deezer',link:'https://www.deezer.com/track/1'}),{label:'Extrait fourni par Deezer',link:'https://www.deezer.com/track/1'});
 assert.deepEqual(recordingCredit({provider:'Deezer',link:'https://example.com/'}),{label:'Extrait fourni par Deezer'});
 assert.equal(recordingCredit({}),null);
});

import {ruleFrame,ruleGuide,ruleBoard} from '../public/rule-demo.js';
import {createGame,applyAction,publicGame} from '../public/engine.js';
test('Présentation synchronisée, pause, reprise et attente sans lancement ni solution',()=>{
 const game=createGame([{id:'q',kind:'audio',title:'SECRET',answer:'SECRET',target:'artist'}],['A'],'phone','qcm',{});
 game.musicGame='blind';
 const command={type:'rule-cue',step:0,running:true,gameId:game.gameId};
 const live=applyAction(game,command,1000);
 assert.equal(live.phase,'lobby');
 const visible=publicGame(live);
 assert.deepEqual([1000,7000,13000,19000,90000].map(now=>ruleFrame(visible.ruleCue,now)),[0,1,2,-1,-1]);
 assert.doesNotMatch(ruleBoard(visible,'Blind test',String,true),/SECRET/);
 const paused=applyAction(live,{...command,step:1,running:false},8000);
 assert.equal(ruleFrame(paused.ruleCue,90000),1);
 assert.equal(applyAction(game,{...command,step:3}),game);
 assert.equal(applyAction(game,{...command,gameId:'ancien'}),game);
 const playing=applyAction(paused,{type:'play'},95000);
 assert.equal(playing.phase,'playing');
 assert.equal(publicGame(playing).ruleCue,undefined);
 assert.equal(applyAction(playing,command),playing);
});
test('Les huit présentations suivent les réglages sans montrer de réponse',()=>{
 for(const musicGame of ['blind','bingo','timeline','covers','coversQuiz','survival','chain','tyrolien']){
  const game={musicGame,settings:{chainCycle:6},mountain:{individual:true,bonuses:false}};
  assert.equal(ruleGuide(game).length,3);
  assert.equal(ruleBoard(game,'Test',String).match(/data-cue=/g).length,3);
  if(musicGame==='tyrolien')assert.doesNotMatch(ruleBoard(game,'Test',String,true),/attaque/);
 }
 assert.match(ruleGuide({musicGame:'blind',mode:'phone',input:'buzzer'}).flat().join(' '),/Buzzez/);
});

test('TV concise, règles détaillées à la demande sur téléphone',()=>{
 for(const musicGame of ['blind','bingo','timeline','covers','coversQuiz','survival','chain','tyrolien']){
  const game={musicGame,question:{target:'artist'}};
  const board=ruleBoard(game,'Test',String);
  assert.doesNotMatch(board,/<footer|<p>|<small>|donnera le départ|Touchez|Écoutez/);
  assert.match(ruleBoard(game,'Test',String,true),/<details[^>]*><summary>Règles détaillées/);
  if(musicGame==='blind')assert.match(board,/>Artiste</);
 }
});
