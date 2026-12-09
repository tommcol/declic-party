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
