import test from 'node:test';
import assert from 'node:assert/strict';
import {ruleDemoSteps} from '../public/rule-demo.js';
test('Every active musical game has three independent teaching beats',()=>{
 for(const id of ['blind','bingo','timeline','covers','coversQuiz','survival','chain','tyrolien']){
  const steps=ruleDemoSteps(id);assert.equal(steps.length,3,id);for(const step of steps)assert.equal(step.length,3,id);
 }
 assert.deepEqual(ruleDemoSteps('unknown'),[]);
});
