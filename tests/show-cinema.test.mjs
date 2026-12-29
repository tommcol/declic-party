import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPHICS_LEVELS,CINEMA_WORLDS,graphicsLevel,stageSignals,eventSignature} from '../public/show-cinema.js';
test('nine production worlds plus lobby, independent quality presets',()=>{
 assert.equal(Object.keys(CINEMA_WORLDS).length,10);
 assert.equal(new Set(Object.values(CINEMA_WORLDS)).size,10);
 assert.equal(graphicsLevel('wrong'),'spectacular');
 assert.equal(GRAPHICS_LEVELS.light.gpu,false);
 assert.equal(GRAPHICS_LEVELS.spectacular.width,1920);
});
test('stage cues never expose answers and distinguish actual mountain outcomes',()=>{
 const game={phase:'reveal',mountain:{phase:'attack',target:'a',round:2,teams:[{id:'a',eliminated:true}]}};
 assert.equal(eventSignature('alpine-preview',game).kind,'fall');
 game.mountain.teams[0].eliminated=false;
 assert.equal(eventSignature('alpine-preview',game).kind,'attack');
 assert.equal(eventSignature('arena',{phase:'reveal',survivalRound:{outcomes:[{status:'eliminated'}]}}).kind,'elimination');
 assert.equal(eventSignature('disco',{phase:'reveal',bingoProgressions:[{}]}).kind,'bingo');
 assert.equal(eventSignature('studio',{phase:'finished',finishReason:'interrupted'}).kind,'idle');
});
test('suspense tracks real deadline and stops at closure',()=>{
 const s={active:true,before:1000,until:10000,share:2};
 assert.equal(stageSignals(s,900,0,10,10).deadline,0);
 assert.equal(stageSignals(s,9000,0,10,10).deadline,.8);
 assert.equal(stageSignals(s,10000,0,10,10).deadline,0);
 assert.equal(stageSignals(s,9000,0,10,10).share,1);
});

import {eventDuration,eventAllowed,paintEvent} from '../public/show-events.js';
test('all stage event renderers draw without DOM or game mutation',()=>{
 let strokes=0;const g={addColorStop(){}};
 const c=new Proxy({createLinearGradient:()=>g,createRadialGradient:()=>g,stroke:()=>strokes++,fill:()=>strokes++},{get(o,k){return o[k]??(()=>{});}});
 for(const scene of Object.keys(CINEMA_WORLDS)){
  const before=strokes;paintEvent(c,{scene,kind:'reveal',progress:.5,count:24});
  assert.ok(strokes>before,scene);
 }
 assert.equal(eventAllowed('unknown'),false);assert.ok(eventDuration('victory')>eventDuration('reveal'));
});

import {STAGE_PAINTINGS} from '../public/show-cinema.js';
test('Les huit décors validés occupent toute la texture et conservent le cadrage en rendu léger',async()=>{
 const {stageArts}=await import('../public/av-runtime.js');
 const {access}=await import('node:fs/promises');
 assert.deepEqual(Object.keys(STAGE_PAINTINGS).sort(),Object.keys(CINEMA_WORLDS).sort());
 assert.equal(new Set(Object.values(STAGE_PAINTINGS).map(x=>x.path)).size,10);
 for(const [scene,{path,crop}] of Object.entries(STAGE_PAINTINGS)){
  assert.equal(path,stageArts[scene]);
  assert.deepEqual(crop,scene==='cinema'?[.5,.5,.5,.5]:[0,0,1,1]);
  await access(new URL('../public'+path,import.meta.url));
 }
});

import {PROP_WORLDS,drawStageProps,sphereMesh,torusMesh,projectPoint} from '../public/show-props.js';
test('independent scene objects have valid 3D meshes and a distinct animation for every world',()=>{
 assert.deepEqual(Object.keys(PROP_WORLDS).sort(),Object.keys(CINEMA_WORLDS).sort());
 for(const mesh of [sphereMesh(),torusMesh()]){
  assert.ok(mesh.vertices.some(v=>Math.abs(v[2])>.1));
  assert.ok(mesh.faces.every(f=>f.length===4&&f.every(i=>i>=0&&i<mesh.vertices.length)));
 }
 assert.ok(projectPoint([100,0,100])[0]>projectPoint([100,0,-100])[0]);
 const captures=[];
 for(const scene of Object.keys(PROP_WORLDS)){
  const frames=[];
  for(const time of [1,3]){
   let hash=0,draws=0;const g={addColorStop(){}};
   const c=new Proxy({createLinearGradient:()=>g,createRadialGradient:()=>g,fill:()=>draws++},{get(o,k){return o[k]??((...args)=>{for(const n of args)if(typeof n==='number'){assert.ok(Number.isFinite(n));hash=Math.imul(hash^Math.round(n*100),16777619);}});}});
   drawStageProps(c,{scene,time,signals:{energy:.5,impact:.3,deadline:.2,opening:.1},a:'#ffc880',b:'#80cfff',quality:'light'});
   assert.ok(draws>0,scene);frames.push(hash);
  }
  assert.notEqual(frames[0],frames[1],scene);captures.push(frames[0]);
 }
 assert.ok(new Set(captures).size>=9);
});

test('chain cues distinguish actual bank, vote and elimination',()=>{
 assert.equal(eventSignature('chain',{phase:'reveal',chainBankedTotal:0}).kind,'reveal');
 assert.equal(eventSignature('chain',{phase:'reveal',chainBankedTotal:120}).kind,'bank');
 assert.equal(eventSignature('chain',{phase:'reveal',chainVoting:true}).kind,'vote');
 assert.equal(eventSignature('chain',{phase:'reveal',chainResult:{eliminated:'a'}}).kind,'elimination');
});

import {clockStageCue} from '../public/show-events.js';
import {finalePlan} from '../public/show-finale.js';
test('suspense is driven by actual answer window, with no delay before reveal',()=>{
 const state={active:true,before:1000,until:15000};
 assert.equal(clockStageCue(state,999),null);
 assert.equal(clockStageCue(state,9999),null);
 assert.equal(clockStageCue(state,10000),'suspense');
 assert.equal(clockStageCue(state,15000),'closed');
 assert.equal(clockStageCue({...state,active:false},15000),null);
 assert.equal(clockStageCue({...state,until:Infinity},999999),null);
});
test('finale sequences the existing podium without reordering or inferring ranks',()=>{
 assert.deepEqual(finalePlan(0),[]);
 const plan=finalePlan(3,{overall:true});
 assert.deepEqual(plan.map(p=>p.index),[0,1,2]);
 assert.ok(plan[0].delay>plan[1].delay&&plan[1].delay>plan[2].delay);
 assert.equal(finalePlan(300).length,6);
});
