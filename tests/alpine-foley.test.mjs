import {test} from 'node:test';
import assert from 'node:assert/strict';
import {alpineFoley,broadcastLayers,effectFile,STAGE_ACCENT_FILES,SOUND_WORLDS} from '../public/show-sound.js';

test('La régie et le laboratoire partagent les mêmes pas et la même chute',()=>{
 for(const kind of ['climb','attack','summit','fall']){
  const layers=broadcastLayers('alpine-'+kind);
  assert.deepEqual(layers.slice(1),alpineFoley(kind==='fall',2));
  assert.equal(layers.filter(([,name])=>name==='pas').length,kind==='fall'?0:8);
  for(const [,name] of layers)assert.ok(STAGE_ACCENT_FILES.includes(effectFile(name)));
 }
});
test('Les effets de plateau sont disponibles localement et le chrono reste distinct',()=>{
 for(const game of SOUND_WORLDS){
  for(const kind of ['reveal','suspense','victory']){
   const [[,name,level,rate]]=broadcastLayers('world:'+game+':'+kind);
   assert.ok(STAGE_ACCENT_FILES.includes(effectFile(name)));
   assert.ok(level>0&&level<1&&rate>0);
  }
  assert.deepEqual(broadcastLayers('world:'+game+':tick'),[]);
 }
});
