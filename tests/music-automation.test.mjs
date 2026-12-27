import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMusicAutomation} from '../local/music-automation.mjs';
import {automationConfidence,inspectVerification} from '../src/music-verification-runner.js';
import {currentVerification,recordResult,shouldVerify} from '../src/music-verification.js';
const owner='a'.repeat(64),policy={high:90,probable:65};
test('File persistante, priorité, pause, reprise après redémarrage, protection soirée',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-auto-'));let evening=false;const calls=[];
 const make=()=>createMusicAutomation(dir,{delay:1e9,eveningActive:()=>evening,run:async(o,t,allowed)=>{assert.equal(o,owner);assert.ok(allowed()||t.status==='cancelled');calls.push(t.kind);return {done:true};}});
 let a=make();try{
  a.command(owner,{action:'enqueue',kind:'images'});a.command(owner,{action:'enqueue',kind:'audio'});a.command(owner,{action:'enqueue',kind:'audio'});
  assert.equal(a.view(owner).tasks.length,2);
  a.command(owner,{action:'pause-all'});await a.tick();assert.equal(calls.length,0);
  await a.close();a=make();assert.equal(a.view(owner).paused,true);
  a.command(owner,{action:'resume-all'});evening=true;await a.tick();assert.equal(calls.length,0);
  evening=false;await a.tick();assert.deepEqual(calls,['audio']);
  await a.close();a=make();await a.tick();assert.deepEqual(calls,['audio','images']);
  assert.ok(a.view(owner).tasks.every(t=>t.status==='done'));
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('Planification et mode automatique évitent de doubler les tâches',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-auto-'));let now=100;const calls=[];
 const a=createMusicAutomation(dir,{delay:1e9,clock:()=>now,eveningActive:()=>false,run:async(o,t)=>{calls.push(t.mode);return {done:true};}});
 try{a.command(owner,{action:'settings',settings:{mode:'automatic',interval:24,...policy,playlists:[]}});
 await a.tick();await a.tick();assert.deepEqual(calls,['new']);
 now+=15*60000;await a.tick();assert.deepEqual(calls,['new','new']);
 assert.throws(()=>a.command(owner,{action:'settings',settings:{mode:'automatic',interval:0,...policy,playlists:[]}}));
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('Confiance : crédits exacts seulement, preuve identifiant, contradiction et édition',()=>{
 assert.equal(automationConfidence({}, {providerId:'1'},policy).level,'probable');
 assert.equal(automationConfidence({deezerId:'1'}, {providerId:'1'},policy).level,'reliable');
 assert.equal(automationConfidence({deezerId:'2'}, {providerId:'1'},policy).level,'uncertain');
 assert.equal(automationConfidence({isrc:'FRABC2600001'}, {providerId:'1',isrc:'FRABC2600002'},policy).score,0);
 assert.equal(automationConfidence({album:'Live',deezerId:'1'}, {providerId:'1',album:'Studio'},policy).level,'uncertain');
});
test('Candidat sans preuve forte proposé, jamais validé automatiquement ; mémoire réutilisée',async()=>{
 const track={title:'Titre',artist:'Artiste',playlists:[]};
 const m={providerId:'1',album:'Album',isrc:'FRABC2600001'};
 const services={policy,metadata:async()=>m,audio:async()=>({hit:{id:'1'},metadata:m}),checkAudio:async()=>{throw Error('Ne doit pas être appelé');}};
 const out=await inspectVerification({track,fields:['album','audio']},services);
 assert.equal(out.album.status,'review');assert.equal(out.audio.status,'review');
 const prior=currentVerification(track,'album');
 const stored=recordResult(prior,out.album,prior.signature);
 assert.equal(shouldVerify(stored,'missing'),false);assert.equal(shouldVerify(stored,'retry'),true);
 const locked=currentVerification({...track,protectedFields:['album']},'album');assert.equal(shouldVerify(locked,'missing'),false);
});
test('Annulation et priorité modifiable',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-auto-'));const calls=[];
 const a=createMusicAutomation(dir,{delay:1e9,eveningActive:()=>false,run:async(o,t)=>{calls.push(t.kind);return {done:true};}});
 try{a.command(owner,{action:'enqueue',kind:'audio'});a.command(owner,{action:'enqueue',kind:'images'});
 const [images,audio]=a.view(owner).tasks;
 a.command(owner,{action:'priority',id:images.id,priority:100});
 await a.tick();assert.deepEqual(calls,['images']);
 a.command(owner,{action:'cancel',id:audio.id});await a.tick();assert.deepEqual(calls,['images']);
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('File bibliothèque : doublons exacts, chevauchements, champs nouveaux et lots distincts',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-auto-dedup-'));const runs=[];
 const a=createMusicAutomation(dir,{delay:1e9,eveningActive:()=>false,run:async(o,t)=>{runs.push(t);return {done:true};}});
 const add=(ids,fields,extra={})=>a.command(owner,{action:'enqueue-library',scope:'selection',ids,fields,...extra});
 try{
  assert.equal(add(['a','b','a'],['audio']).enqueueResult.added,1);
  assert.equal(add(['b','a'],['audio']).enqueueResult.added,0);
  assert.equal(add(['b','c'],['audio','year']).enqueueResult.added,2);
  assert.equal(add(['a'],['audio'],{duplicates:true,immediate:true}).enqueueResult.added,1);
  assert.equal(add(['a'],['audio'],{duplicates:true,immediate:true}).enqueueResult.added,0);
  while(a.view(owner).tasks.some(t=>t.status==='queued'))await a.tick();
  const work=runs.filter(t=>t.kind==='verify').flatMap(t=>t.scopeIds.flatMap(id=>t.libraryBatch.fields.map(f=>id+':'+f)));
  assert.deepEqual(work.sort(),['a:audio','b:audio','b:year','c:audio','c:year']);
  assert.equal(runs.filter(t=>t.kind==='duplicates').length,1);
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('File bibliothèque : reprise automatique persistante, pause manuelle et soirée prioritaires',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-auto-retry-'));let now=1000,evening=false,calls=0;
 const make=()=>createMusicAutomation(dir,{delay:1e9,clock:()=>now,eveningActive:()=>evening,run:async()=>++calls===1?{paused:true,autoResumeAt:now+300000,pauseReason:'Panne fournisseur'}:{done:true}});
 let a=make();
 try{
  a.command(owner,{action:'enqueue-library',scope:'selection',ids:['a'],fields:['audio']});
  await a.tick();const t=a.view(owner).tasks[0];assert.equal(t.status,'paused');assert.equal(t.autoResumeAt,301000);
  await a.close();a=make();now=300999;await a.tick();assert.equal(calls,1);
  now++;evening=true;await a.tick();assert.equal(calls,1);
  evening=false;a.command(owner,{action:'pause-all'});await a.tick();assert.equal(calls,1);
  a.command(owner,{action:'resume-all'});await a.tick();assert.equal(calls,2);assert.equal(a.view(owner).tasks[0].status,'done');
  a.command(owner,{action:'enqueue-library',scope:'selection',ids:['b'],fields:['audio']});
  const id=a.view(owner).tasks[0].id;a.command(owner,{action:'pause',id});now+=600000;await a.tick();assert.equal(calls,2);
  a.command(owner,{action:'resume',id});await a.tick();assert.equal(calls,3);
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('Refonte : anciennes demandes suspendues, neuf titres explicites sans traitement parasite, transition idempotente',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-studio-mode-'));const runs=[];
 const a=createMusicAutomation(dir,{delay:1e9,eveningActive:()=>false,run:async(o,t)=>{runs.push(t);return {done:true};}});
 try{
  a.command(owner,{action:'settings',settings:{mode:'automatic',interval:24,...policy,playlists:[]}});
  const old=Array.from({length:1520},(_,i)=>'old-'+i);
  a.command(owner,{action:'enqueue-library',scope:'selection',ids:old,fields:['audio']});
  let state=a.command(owner,{action:'studio-mode'});assert.equal(state.settings.mode,'manual');assert.equal(state.tasks[0].parked,true);
  const ids=old.slice(0,9);state=a.command(owner,{action:'enqueue-library',scope:'selection',ids,fields:['audio']});
  assert.equal(state.tasks[0].scopeCount,9);assert.equal(state.enqueueResult.added,1);
  assert.equal(a.command(owner,{action:'enqueue-library',scope:'selection',ids,fields:['audio']}).enqueueResult.added,0);
  a.command(owner,{action:'studio-mode'});await a.tick();await a.tick();
  assert.equal(runs.length,1);assert.deepEqual(runs[0].scopeIds,ids);
  assert.equal(a.command(owner,{action:'cancel-parked'}).tasks.find(t=>t.parked).status,'cancelled');
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('MusicBrainz indisponible : Deezer confirme les métadonnées sans masquer une erreur de pochette',async()=>{
 const track={title:'Test',artist:'Recette',deezerId:'1',playlists:[]};
 const out=await inspectVerification({track,fields:['identity','album','artwork']},{
  policy,recording:async()=>{throw Error('MusicBrainz HTTP 403');},
  metadata:async()=>({providerId:'1',album:'Album recette',artwork:'https://example.org/cover.png'}),
  checkArtwork:async()=>{throw Error('Pochette HTTP 503');}
 });
 assert.equal(out.identity.status,'verified');assert.equal(out.album.status,'verified');
 assert.equal(out.artwork.status,'temporary-error');assert.equal(out.artwork.source,'Deezer · pochette');
});
