import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,copyFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildDetail,validateDetail,estimateKey} from '../local/music-detail.mjs';
import {openAnalysisStore,fileFingerprint,observedDifficulty,chooseCandidate} from '../local/music-analysis.mjs';
import {proposeClips} from '../public/music-analysis-detail.js';
import {encodeSharedAnalysis,decodeSharedAnalysis} from '../local/music-analysis-transfer.mjs';
import {createMusicAssistant} from '../local/music-assistant.mjs';
const frames=Array.from({length:80},(_,i)=>({energy:i<10?.001:.5,chroma:Array.from({length:12},(_,k)=>k===i%12?1:0)}));
const candidate=start=>({start,duration:30,group:start,energy:.5,activity:1,repetition:.9,difficulty:'easy'});
const row={fingerprint:'a'.repeat(64),version:1,engine:'ffmpeg-chroma-v1',duration:80,candidates:[candidate(10),candidate(40)],detail:buildDetail(frames)};
const bundle=tracks=>({format:'declic-music-analysis',version:1,tracks});
test('Enveloppe, silences, suggestions de durée et repères live sans invention',()=>{
 assert.equal(row.detail.acousticStart,10);assert.deepEqual(row.detail.silences,[{start:0,end:10}]);
 assert.equal(estimateKey(frames),null);
 for(const length of [1,3,5,10,15,20,30]){
  const clips=proposeClips(row,length);assert.ok(clips.some(c=>c.kind==='easy'&&c.duration===length));
  assert.ok(clips.every(c=>c.start>=10&&c.start+c.duration<=80));
 }
 const edited={...row,detail:{...row.detail,sections:[{label:'crowd',start:10,end:40}]}};
 assert.ok(proposeClips(edited,15).every(c=>c.start>=40));assert.equal(chooseCandidate(edited).start,40);
 assert.equal(validateDetail({...row.detail,waveform:[-1]},80),null);
});
test('Transfert, décisions et repères persistants; les données locales priment',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-detail-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'analysis.json'),store=await openAnalysisStore(file);await store.merge(bundle([row]));
 const clip={kind:'remarkable',start:12,duration:5};
 await store.editClip(row.fingerprint,clip,'manual');
 await store.editSection(row.fingerprint,{label:'speech',start:0,end:12},'save');
 await store.merge(bundle([{...row,detail:{...row.detail,rejected:[clip],sections:[{label:'crowd',start:0,end:14}]}}]));
 const saved=(await openAnalysisStore(file)).get(row.fingerprint);
 assert.deepEqual(saved.detail.manual,[clip]);assert.equal(saved.detail.rejected.length,0);
 assert.deepEqual(saved.detail.sections,[{label:'speech',start:0,end:12}]);
 await assert.rejects(store.editClip(row.fingerprint,{kind:'custom',start:79,duration:2},'manual'));
 await assert.rejects(store.editSection(row.fingerprint,{label:'intro',start:30,end:10},'save'));
 await assert.rejects(async()=>store.merge(bundle([{...row,detail:{...row.detail,waveform:[1]}}])));
 assert.deepEqual(store.get(row.fingerprint).detail.manual,[clip]);
 const zipped=encodeSharedAnalysis(bundle([saved]),{limit:10});
 assert.equal(zipped.format,'declic-music-analysis-gzip');assert.deepEqual(decodeSharedAnalysis(zipped),bundle([saved]));
 assert.throws(()=>decodeSharedAnalysis({...zipped,bytes:1}));
});
test('Statistiques mesurées uniquement sur mêmes extraits et contexte',()=>{
 const r={target:'title',input:'qcm',total:6,correct:5,responded:6,timed:5,timeSumMs:25000};
 const history=[{start:40,result:r},{start:40,result:r},{start:10,result:r}];
 const stats=observedDifficulty(history,40,{target:'title',input:'qcm'});
 assert.equal(stats.meanRecognitionMs,5000);assert.equal(stats.responded,12);assert.equal(stats.total,12);
 assert.equal(observedDifficulty(history,10,{target:'title',input:'qcm'}),null);
});
test('FFmpeg : MP3 synthétique, écoute variable, relecture après transfert et absence de modification',async t=>{
 try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});execFileSync('ffprobe',['-version'],{stdio:'ignore'});}catch(e){if(process.env.CI)throw e;t.skip('FFmpeg absent');return;}
 const dir=await mkdtemp(join(tmpdir(),'declic-detail-file-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'source'),destination=join(dir,'destination');await mkdir(source);await mkdir(destination);
 const file=join(source,'sample.mp3'),copy=join(destination,'renamed.mp3');
 execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=45','-metadata','title=Signal de recette','-metadata','artist=Test','-y',file]);await copyFile(file,copy);
 const fingerprint=await fileFingerprint(file),a=createMusicAssistant(join(dir,'a'),{root:source}),b=createMusicAssistant(join(dir,'b'),{root:destination});
 const scan=await a.scan(),id=scan.tracks[0].localId;
 assert.deepEqual((await a.studio('analysis-queue')).ids,[id]);const r=await a.studio('analyze',{localId:id});assert.equal(r.error,null);assert.ok(r.metrics.wallMs>=0);assert.ok(r.metrics.resultBytes>100);
 assert.deepEqual((await a.studio('analysis-queue')).ids,[]);
 const clip={kind:'custom',start:12,duration:3};await a.studio('clip-review',{localId:id,clip,decision:'manual'});
 await a.studio('section-review',{localId:id,section:{label:'intro',start:0,end:10},decision:'save'});
 await a.studio('analyze',{localId:id,force:true});
 const analysis=(await a.studio('card',{localId:id})).analysis;
 assert.deepEqual(analysis.detail.manual,[clip]);assert.equal(analysis.detail.sections[0].label,'intro');
 const receive=await b.scan(),bid=receive.tracks[0].localId;await b.studio('import',{bundle:await a.studio('export')});
 assert.deepEqual((await b.studio('card',{localId:bid})).analysis.detail.manual,[clip]);
 for(const length of [1,3,5,10,15,20,30]){
  const out=join(dir,'clip.mp3');await writeFile(out,await b.excerpt(bid,5,length));
  const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',out],{encoding:'utf8'}));
  assert.ok(Math.abs(duration-length)<.1,JSON.stringify({duration,length}));
 }
 await assert.rejects(b.excerpt(bid,44,5));assert.equal(await fileFingerprint(file),fingerprint);assert.equal(await fileFingerprint(copy),fingerprint);
});
