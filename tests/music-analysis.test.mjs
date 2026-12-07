import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {extractCandidates,validateAnalysis,openAnalysisStore,chooseCandidate,observedDifficulty,sampleIndices} from '../local/music-analysis.mjs';
test('similar passages are grouped and silence excluded',()=>{
 const frames=Array.from({length:120},(_,i)=>({energy:i<30?0:.5,chroma:Array.from({length:12},(_,k)=>k===Math.floor((i%30)/10)?1:0)}));
 const c=extractCandidates(frames);
 assert.ok(c.length);assert.ok(c.every(x=>x.activity>=.65));assert.ok(c.some(x=>x.repetition>.9));assert.ok(c.some((x,i)=>c.slice(0,i).some(y=>y.group===x.group)));
});
test('portable analysis validates ranges and survives restart',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'declic-analysis-'));
 try{
  const path=join(folder,'analysis.json'),store=await openAnalysisStore(path);
  const row={fingerprint:'a'.repeat(64),version:1,engine:'ffmpeg-chroma-v1',duration:100,candidates:[{start:0,duration:30,group:0,energy:.5,activity:1,repetition:.2,difficulty:'hard'},{start:40,duration:30,group:1,energy:.8,activity:1,repetition:.9,difficulty:'easy'}]};
  assert.equal(validateAnalysis({...row,duration:20}),null);
  await store.merge({format:'declic-music-analysis',version:1,tracks:[row]});
  const restored=await openAnalysisStore(path);
  assert.deepEqual(restored.get(row.fingerprint),row);
  assert.equal(chooseCandidate(row,[],'easy').start,40);
  assert.equal(chooseCandidate(row,[row.candidates[1]],'balanced').start,0);
  assert.equal(chooseCandidate(row,[row.candidates[1]],'easy').start,40);
  await assert.rejects(async()=>restored.merge({format:'declic-music-analysis',version:1,tracks:[{...row,duration:10}]}));
  assert.equal(restored.export().tracks.length,1);
 }finally{await rm(folder,{recursive:true,force:true});}
});

import {attachStructure,normalizeStructure,analyzeStructure} from '../local/music-structure.mjs';
import {writeFile} from 'node:fs/promises';
test('All-In-One : repères et tempo transférables sans données audio',async()=>{
 const row={fingerprint:'b'.repeat(64),version:1,engine:'ffmpeg-chroma-v1',duration:100,candidates:[{start:0,duration:30,group:0,energy:.5,activity:1,repetition:.2,difficulty:'hard'},{start:40,duration:30,group:1,energy:.8,activity:1,repetition:.9,difficulty:'easy'}]};
 const raw={bpm:120,segments:[{start:0,end:30,label:'verse'},{start:30,end:75,label:'chorus'},{start:75,end:100,label:'outro'}],path:'private-path'};
 const enhanced=attachStructure(row,raw);
 assert.equal(enhanced.candidates[0].section,'verse');
 assert.equal(enhanced.candidates[0].difficulty,'medium');
 assert.equal(enhanced.candidates[1].section,'chorus');
 assert.equal(enhanced.structure.bpm,120);
 assert.deepEqual(validateAnalysis(enhanced),enhanced);
 assert.equal(JSON.stringify(enhanced).includes('private-path'),false);
 assert.throws(()=>normalizeStructure({segments:[{start:20,end:10,label:'verse'}]},100));
 const result=await analyzeStructure('song.mp3','allin1',{runner:async(bin,args,options)=>{
  assert.equal(bin,'allin1');assert.equal(args[1],'cpu');
  await writeFile(join(options.cwd,'song.json'),JSON.stringify(raw));
 }});
 assert.deepEqual(result,raw);
});

test('la difficulté observée exige des données comparables et le titre prononcé peut être évité',()=>{
 const a={start:0,group:0,difficulty:'easy',activity:1,review:{section:'chorus',difficulty:'auto',titleRisk:true}};
 const b={start:40,group:1,difficulty:'hard',activity:1};
 const row={candidates:[a,b]};
 const context={target:'title',input:'qcm'};
 const history=[{start:40,result:{target:'title',input:'qcm',total:6,correct:5}},{start:40,result:{target:'title',input:'qcm',total:6,correct:5}}];
 assert.equal(observedDifficulty(history,40,context).difficulty,'easy');
 assert.equal(observedDifficulty(history,40,{target:'artist',input:'qcm'}),null);
 assert.equal(chooseCandidate(row,history,'easy',context).start,40);
 assert.equal(chooseCandidate(row,[],'easy',{target:'artist',input:'qcm'}).start,0);
});

test('un échantillon de 50 MP3 est déterministe et sans doublon',()=>{
 const offsets=sampleIndices(5380);
 assert.equal(offsets.length,50);
 assert.equal(new Set(offsets).size,50);
 assert.ok(offsets.every(i=>i>=0&&i<5380));
 assert.deepEqual(sampleIndices(3),[0,1,2]);
 assert.deepEqual(sampleIndices(0),[]);
});
test('les corrections sont sauvegardées et préservées à l’import',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'declic-review-'));
 try{
  const path=join(folder,'analysis.json'),store=await openAnalysisStore(path);
  const row={fingerprint:'c'.repeat(64),version:1,engine:'ffmpeg-chroma-v1',duration:100,candidates:[{start:0,duration:30,group:0,energy:.5,activity:1,repetition:.2,difficulty:'hard'}]};
  const bundle={format:'declic-music-analysis',version:1,tracks:[row]};
  await store.merge(bundle);
  await store.review(row.fingerprint,0,{section:'chorus',difficulty:'easy',titleRisk:true});
  await store.merge(bundle);
  const current=(await openAnalysisStore(path)).get(row.fingerprint);
  assert.equal(current.candidates[0].section,'chorus');
  assert.equal(current.candidates[0].difficulty,'easy');
  assert.equal(current.candidates[0].review.titleRisk,true);
  await store.review(row.fingerprint,0,{section:'auto',difficulty:'auto',titleRisk:false});
  assert.equal(store.get(row.fingerprint).candidates[0].difficulty,'hard');
 }finally{await rm(folder,{recursive:true,force:true});}
});
