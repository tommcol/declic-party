import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,isBuzzer} from '../public/engine.js';
import {musicQuestions} from '../public/catalog.js';
import {inputSettings,answerSetup} from '../public/host-views.js';

const tracks=Array.from({length:6},(_,i)=>({id:String(i+1),title:'Titre '+i,artist:'Groupe '+i,preview:'local'}));
for(const musicGame of ['blind','tyrolien']){
 test(musicGame+' : réponses cliquables même après un ancien réglage écrit',()=>{
  for(const input of ['qcm','text']){
   const config={mode:'phone',input,musicGame,challenge:'both',count:6,source:'catalog'};
   assert.doesNotMatch(inputSettings({config}),/value="text"|écrit/i);
   assert.match(answerSetup({config,choiceButtons:(_,key,choices)=>JSON.stringify(choices)}),/alternance/);
   const questions=musicQuestions(tracks,config);
   assert.equal(questions.length,6);
   questions.forEach((q,i)=>{
    assert.equal(q.target,i%2?'artist':'title');
    assert.equal(q.options.length,4);
    assert.ok(q.options.includes(q[q.target]));
   });
  }
 });
}

test('Le moteur démarre sur téléphone et garde le buzzer tactile',()=>{
 const game=createGame([]);
 assert.equal(game.mode,'phone');
 assert.equal(game.input,'qcm');
 assert.equal(isBuzzer(game),false);
 assert.equal(isBuzzer(createGame([],[],'phone','buzzer')),true);
 assert.throws(()=>createGame([],[],'usb','buzzer'),/téléphone/);
});
