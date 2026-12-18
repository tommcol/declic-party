import test from 'node:test';
import assert from 'node:assert/strict';
import {reconnectDelay,heartbeatDelay,clockSample} from '../public/realtime.js';
test('Reconnexion progressive et désynchronisée : bornes et 300 clients répartis',()=>{
 assert.equal(reconnectDelay(0,()=>0),1000);
 assert.equal(reconnectDelay(0,()=>1),2000);
 assert.equal(reconnectDelay(3,()=>0),8000);
 assert.equal(reconnectDelay(999,()=>1),30000);
 const delays=new Set(Array.from({length:300},(_,i)=>reconnectDelay(0,()=>i/299)));
 assert.equal(delays.size,300);
 assert.equal(heartbeatDelay(()=>0),18000);
 assert.equal(heartbeatDelay(()=>1),30000);
});
test('Horloge serveur : compensation RTT et rejet des échantillons trop lents',()=>{
 assert.deepEqual(clockSample(10000,100,200),{time:10050,sample:200});
 assert.equal(clockSample(10000,100,5000),null);
 assert.equal(clockSample(10000,200,100),null);
});
import {receiveStateFrame} from '../public/realtime.js';
test('États différentiels : base obligatoire, doublons et désordre ignorés, cache isolé',()=>{
 const first=receiveStateFrame(null,{type:'state',sequence:1,state:{revision:10,teams:[{id:'p',score:4}],me:{attempts:1}}});
 first.state.teams[0].score=999;
 assert.equal(first.cache.state.teams[0].score,4);
 const patch={type:'state-patch',sequence:2,base:1,changes:{revision:11,phase:'reveal'},removed:['me']};
 const next=receiveStateFrame(first.cache,patch);
 assert.deepEqual(next.state,{revision:11,teams:[{id:'p',score:4}],phase:'reveal'});
 assert.deepEqual(receiveStateFrame(next.cache,patch),{ignored:true});
 assert.deepEqual(receiveStateFrame(next.cache,{...patch,sequence:4,base:3}),{resync:true});
 assert.deepEqual(receiveStateFrame(next.cache,{type:'state',sequence:1,state:{}}),{ignored:true});
});
