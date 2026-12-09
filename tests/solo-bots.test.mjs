import test from 'node:test';
import assert from 'node:assert/strict';
import {soloBotDecision} from '../local/rehearsal.mjs';
import {rehearsalAnswerKey} from '../public/engine.js';
test('solo bots vary their results and response times without changing real game rules',()=>{
 const all=Array.from({length:40},(_,i)=>soloBotDecision('question-'+i,i%3));
 assert.deepEqual(soloBotDecision('q',1),soloBotDecision('q',1));
 assert.ok(all.some(x=>x.correct));assert.ok(all.some(x=>!x.correct));
 assert.ok(new Set(all.map(x=>x.delay)).size>10);
 assert.ok(all.every(x=>x.delay>=900&&x.delay<3300));
});

test('Rehearsal deduplication distinguishes each draw, listening step and game',()=>{
 const state={gameId:'g1',index:0,questions:[{id:'q'},{id:'r'}],settings:{bingo:true}};
 const first=rehearsalAnswerKey(state);
 assert.equal(first,rehearsalAnswerKey(structuredClone(state)));
 assert.notEqual(first,rehearsalAnswerKey({...state,bingoDrawSerial:1}));
 assert.notEqual(first,rehearsalAnswerKey({...state,gameId:'g2'}));
 assert.notEqual(first,rehearsalAnswerKey({...state,listenStep:1}));
 assert.equal(rehearsalAnswerKey({...state,index:2}),null);
});
