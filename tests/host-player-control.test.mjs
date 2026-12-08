import test from 'node:test';
import assert from 'node:assert/strict';
import {hostPlayerControl} from '../public/engine.js';
const state={hostPlayer:'a',mode:'phone',input:'qcm',phase:'playing',questions:[{id:'q'}],index:0,startAt:1000,endAt:2000,teams:[{id:'a'},{id:'b'},{id:'c',eliminated:true}],answers:{a:{attempts:1},b:{attempts:1}}};
test('Seul le participant animateur peut révéler après les réponses',()=>{
 assert.equal(hostPlayerControl(state,'b',1500),null);
 assert.equal(hostPlayerControl({...state,answers:{a:{attempts:1}}},'a',1500),null);
 assert.equal(hostPlayerControl(state,'a',900),null);
 assert.equal(hostPlayerControl(state,'a',1500).action,'reveal');
 assert.equal(hostPlayerControl({...state,input:'buzzer'},'a',1500),null);
});
test('Le passage respecte le vote et la scène alpine',()=>{
 const revealed={...state,phase:'reveal'};
 assert.equal(hostPlayerControl({...revealed,chainVote:{a:'b'}},'a',1500),null);
 assert.equal(hostPlayerControl({...revealed,chainVote:{a:'b',b:'a'}},'a',1500).action,'close-vote');
 assert.deepEqual(hostPlayerControl({...revealed,mountain:{phase:'result',showUntil:5000}},'a',1500),{action:'next',notBefore:5000});
 assert.equal(hostPlayerControl({...revealed,mountain:{phase:'vote'}},'a',1500),null);
});
