import test from 'node:test';
import assert from 'node:assert/strict';
import {BROADCAST_WORLDS,transitionPlan,rewardPlan} from '../public/show-broadcast.js';
test('each destination has a separate broadcast transition',()=>{
 assert.equal(BROADCAST_WORLDS.length,10);
 const plans=BROADCAST_WORLDS.filter(x=>x!=='plateau').map(x=>transitionPlan('plateau',x));
 assert.equal(new Set(plans.map(x=>x.style)).size,9);
 assert.ok(plans.every(x=>x.duration<=1100));
 assert.equal(transitionPlan('studio','studio'),null);
 assert.equal(transitionPlan('studio','unknown'),null);
});
test('broadcast rewards only use confirmed reaction and existing highlights',()=>{
 assert.equal(rewardPlan(null),null);
 assert.equal(rewardPlan({kind:'wrong',players:[{name:'A'}]}),null);
 assert.equal(rewardPlan({kind:'leader',players:[]}),null);
 const reaction={kind:'leader',players:[{name:'Ambre'},{name:'Bleu'},{name:'Ciel'}]};
 assert.deepEqual(rewardPlan(reaction),{kind:'leader',label:'NOUVEAU LEADER',detail:'Ambre'});
 assert.deepEqual(rewardPlan(reaction,[['record',{title:'Record de rapidité',detail:'Ambre · 1,25 s'}]]),{kind:'record',label:'Record de rapidité',detail:'Ambre · 1,25 s'});
});

test('reward highlights do not credit participants unrelated to the event',()=>{
 assert.deepEqual(rewardPlan({kind:'tie',players:[{name:'A',points:100},{name:'B',points:100},{name:'C',points:60}]}),{kind:'tie',label:'EX ÆQUO',detail:'A · B'});
 assert.equal(rewardPlan({kind:'correct',label:'Réponse partielle validée',players:[{name:'A'}]}),null);
 assert.deepEqual(rewardPlan({kind:'streak',players:[{name:'A',streak:3},{name:'B',streak:1}]}),{kind:'streak',label:'SÉRIE DE BONNES RÉPONSES',detail:'A'});
});
