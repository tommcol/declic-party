import test from 'node:test';
import assert from 'node:assert/strict';
import {soloBotDecision} from '../local/rehearsal.mjs';
test('solo bots vary their results and response times without changing real game rules',()=>{
 const all=Array.from({length:40},(_,i)=>soloBotDecision('question-'+i,i%3));
 assert.deepEqual(soloBotDecision('q',1),soloBotDecision('q',1));
 assert.ok(all.some(x=>x.correct));assert.ok(all.some(x=>!x.correct));
 assert.ok(new Set(all.map(x=>x.delay)).size>10);
 assert.ok(all.every(x=>x.delay>=900&&x.delay<3300));
});
