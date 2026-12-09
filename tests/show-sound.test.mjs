import test from 'node:test';
import assert from 'node:assert/strict';
import {SOUND_WORLDS,worldCue,cuePlan,playWorldCue} from '../public/show-sound.js';
test('nine distinct original sonic signatures and bounded levels',()=>{
 assert.equal(SOUND_WORLDS.length,9);
 for(const kind of ['intro','victory','reveal','tick']){
  assert.equal(new Set(SOUND_WORLDS.map(id=>JSON.stringify(cuePlan(worldCue(id,kind))))).size,9);
 }
 for(const kind of ['intro','victory','reveal']){
  const rhythms=SOUND_WORLDS.map(id=>cuePlan(worldCue(id,kind)).voices.map(voice=>voice.at).join(','));
  assert.equal(new Set(rhythms).size,9);
 }
 for(const id of SOUND_WORLDS)for(const kind of ['intro','victory','reveal','suspense','elimination','bank','tick']){
  const plan=cuePlan(worldCue(id,kind));assert.ok(plan.voices.length);
  if(kind==='tick')assert.ok([...plan.voices,...plan.hits].every(v=>v.at+v.length<=.1));
  for(const v of plan.voices){assert.ok(v.volume>0&&v.volume<=.12);assert.ok(v.at>=0&&v.at+v.length<3);}
 }
 assert.equal(cuePlan('world:unknown:intro'),null);assert.equal(cuePlan('tick'),null);
});
test('world cues connect only to supplied effect destination',()=>{
 const destination={},connections=[],times=[];
 const node=()=>({connect(n){connections.push(n);},disconnect(){},start(t){times.push(t);},stop(){},frequency:{},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}});
 const ctx={currentTime:5,sampleRate:8000,createOscillator:node,createGain:node,createBufferSource:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})};
 assert.equal(playWorldCue(ctx,worldCue('bingo','victory'),destination),true);
 assert.ok(connections.includes(destination));assert.ok(times.every(t=>t>=5));
 assert.equal(playWorldCue(ctx,'tick',destination),false);
});
