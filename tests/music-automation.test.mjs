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

test('Studio : même mode manquant pour une fiche et une playlist',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-studio-missing-'));const runs=[];
 const a=createMusicAutomation(dir,{delay:1e9,eveningActive:()=>false,run:async(o,t)=>{runs.push(t);return {done:true};}});
 try{
  a.command(owner,{action:'enqueue-library',scope:'selection',ids:['a'],fields:['year'],immediate:true});
  a.command(owner,{action:'enqueue-library',scope:'selection',ids:['b','c'],fields:['year']});
  await a.tick();await a.tick();assert.deepEqual(runs.map(t=>t.mode),['missing','missing']);
 }finally{await a.close();await rm(dir,{recursive:true,force:true});}
});
test('Studio : Deezer suffit pour une pochette et un album identifiés, sans MusicBrainz',async()=>{
 const calls=[],track={title:'Fictif',artist:'Recette',deezerId:'1'};
 const out=await inspectVerification({track,fields:['album','artwork']},{
  policy,deezerFirst:true,metadata:async(t,fields)=>{calls.push(fields);return {providerId:'1',album:'Album fictif',artwork:'https://example.org/cover.png'};},
  recording:async()=>assert.fail('MusicBrainz inutile'),checkArtwork:async()=>null
 });
 assert.deepEqual(calls,[['album','artwork']]);assert.equal(out.album.status,'verified');assert.equal(out.artwork.status,'verified');
});
test('Studio : première sortie Deezer exacte, date de réédition non confondue',async()=>{
 const out=await inspectVerification({track:{title:'Fictif',artist:'Recette'},fields:['year']},{
  policy,deezerFirst:true,metadata:async()=>({providerId:'1',earliestSelected:true,releaseYear:2001}),
  recording:async()=>assert.fail('Autre recherche inutile')
 });
 assert.equal(out.year.status,'verified');assert.equal(out.year.fill.year,2001);
});

test('Studio : une date Deezer de réédition reste proposée et la première sortie est différée',async()=>{
 const calls=[],retryAt=Date.now()+60000;
 const out=await inspectVerification({track:{title:'Fictif',artist:'Recette',deezerId:'1'},fields:['album','year']},{
  policy,deezerFirst:true,metadata:async()=>{calls.push('Deezer');return {providerId:'1',album:'Album fictif',releaseYear:2020};},
  recording:async()=>{calls.push('MusicBrainz');throw Object.assign(Error('Limite'),{retryAt});}
 });
 assert.deepEqual(calls,['Deezer','MusicBrainz']);assert.equal(out.album.status,'verified');assert.equal(out.year.status,'temporary-error');assert.equal(out.year.value,2020);assert.equal(out.year.retryAt,retryAt);
});

test('Une seule version liée est importée sur preuve ISRC et jamais fusionnée avec la source',async()=>{
 const {prepareRelatedRecording}=await import('../src/music-related-recording.js');
 const source={id:'a',isrc:'FRABC0000001'},other={recordingId:'recording-b',artist:'Autre artiste',title:'Titre fictif',kind:'related'};
 const result={sourceIsCover:true,versions:[other]};
 let lookups=0,imports=0,existing=false;
 const assistant={musicBrainzVerification:async v=>{lookups++;assert.equal(v.recordingMbid,other.recordingId);return {trusted:true,recordingMbid:v.recordingMbid,isrc:'FRABC0000002'};}};
 const lib={musicRelationCandidate:async()=>existing?{status:'existing',id:'b'}:{status:'missing'},importDiscoveredTracks:async tracks=>{imports++;assert.equal(tracks[0].artist,other.artist);assert.equal(tracks[0].isrc,'FRABC0000002');return {results:[{status:'added',id:'b'}]};}};
 const metadata=async()=>({providerId:'123',isrc:'FRABC0000002'});
 assert.deepEqual(await prepareRelatedRecording(lib,assistant,source,result,()=>true,metadata),{status:'added',id:'b'});
 existing=true;
 assert.deepEqual(await prepareRelatedRecording(lib,assistant,source,result,()=>true,metadata),{status:'existing',id:'b'});
 assert.equal(imports,1);
 assert.deepEqual(await prepareRelatedRecording(lib,assistant,source,{...result,versions:[other,{...other,recordingId:'c'}]},()=>true,metadata),{status:'review'});
 assert.equal(lookups,2);
});
test('Version ambiguë, fiche exclue et pause : pas d’import automatique',async()=>{
 const {prepareRelatedRecording}=await import('../src/music-related-recording.js');
 const source={isrc:'FRABC0000001'},v={title:'Titre fictif',artist:'Autre',recordingId:'b',kind:'cover'},result={sourceIsCover:false,versions:[v]};
 const assistant={musicBrainzVerification:async()=>({trusted:true,recordingMbid:'b',isrc:'FRABC0000002'})};
 let status='blocked';
 const lib={musicRelationCandidate:async()=>({status}),importDiscoveredTracks:async()=>assert.fail('Import interdit')};
 assert.deepEqual(await prepareRelatedRecording(lib,assistant,source,result,()=>true,async()=>assert.fail('Recherche inutile')),{status:'review'});
 status='missing';
 assert.deepEqual(await prepareRelatedRecording(lib,assistant,source,result,()=>true,async()=>({providerId:'123',isrc:'FRABC0000003'})),{status:'review'});
 assert.equal(await prepareRelatedRecording(lib,assistant,source,result,()=>false,async()=>assert.fail('Recherche pendant pause')),null);
});

test('Liaison automatique : identifiants distincts et première sortie strictement antérieure',async()=>{
 const {prepareRelatedRecording}=await import('../src/music-related-recording.js');
 const source={id:'cover',year:2014,isrc:'FRABC0000001'},other={recordingId:'recording-b',artist:'Autre artiste',title:'Titre fictif',kind:'related'};
 const result={recordingId:'recording-a',sourceIsCover:true,eligibleRecordingCount:1,versions:[other],directionProof:{originalRecordingId:other.recordingId,sourceRecordingId:'recording-a',sourceIsrc:source.isrc,sourceYear:2014}};
 let year=1978;
 const assistant={musicBrainzVerification:async()=>({trusted:true,recordingMbid:other.recordingId,isrc:'FRABC0000002',year})};
 const library={musicRelationCandidate:async()=>({status:'existing',id:'original'})};
 const metadata=async()=>assert.fail('Fiche connue : aucune recherche Deezer');
 const confirmed=await prepareRelatedRecording(library,assistant,source,result,()=>true,metadata);
 assert.equal(confirmed.evidence.targetYear,1978);assert.equal(confirmed.evidence.sourceYear,2014);
 year=2014;assert.equal((await prepareRelatedRecording(library,assistant,source,result,()=>true,metadata)).evidence,undefined);
 year=2018;assert.equal((await prepareRelatedRecording(library,assistant,source,result,()=>true,metadata)).evidence,undefined);
 assert.deepEqual(await prepareRelatedRecording(library,assistant,source,{...result,eligibleRecordingCount:2},()=>true,metadata),{status:'review'});
});
