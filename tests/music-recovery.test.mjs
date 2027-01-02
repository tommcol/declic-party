import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {buildLocal} from '../build.mjs';
import {openStorage} from '../local/storage.mjs';
import {deezerLibraryMetadata} from '../src/catalog.js';
import {inspectVerification,automationConfidence} from '../src/music-verification-runner.js';
import {createMusicAutomation} from '../local/music-automation.mjs';
const policy={high:90,probable:65};
test('100 fiches synthétiques : référence périmée, crédits, seconde recherche et protections',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});
 for(let i=0;i<100;i++){
  const title=['Été','Tomorrow','Duo','Festival (Live)','Film'][i%5]+' '+i;
  const artist=i%5===2?'Alpha et Beta':'Artiste '+i;
  const row={id:100+i,title,artist:{name:artist.replace(' et ',' & ')},isrc:'FRABC26'+String(i).padStart(5,'0')};
  const input={title,artist,deezerId:'1',...(i%4===0?{isrc:row.isrc}:{})};
  globalThis.fetch=async url=>{
   if(url.pathname==='/track/1')return Response.json({error:{code:800}});
   if(url.pathname==='/search')return Response.json({data:url.searchParams.get('q').startsWith('track:')?[row]:[]});
   assert.ok(url.pathname.startsWith('/track/'));return Response.json(row);
  };
  const hit=await deezerLibraryMetadata(input,null,null,{strictEdition:true});
  assert.equal(hit.providerId,String(row.id));assert.equal(hit.staleReference,true);
  if(!input.isrc)assert.equal(automationConfidence(input,hit,policy).level,'uncertain');
  const manual=await deezerLibraryMetadata({...input,manualAudio:true},null,null,{strictEdition:true});
  assert.equal(manual.providerId,undefined);
 }
});
test('ISRC indépendant de la sélection d’album',async()=>{
 const track={title:'Test',artist:'Artiste',deezerId:'9',album:'Original'};
 const metadata=async()=>({providerId:'9',album:'Compilation',isrc:'FRABC2600001'});
 const results=await inspectVerification({track,fields:['album','identifiers']},{policy,metadata,recording:async()=>null});
 assert.equal(results.album.status,'review');assert.equal(results.identifiers.fill.isrc,'FRABC2600001');assert.equal(results.identifiers.status,'verified');
});
test('SQLite : autre édition avec ISRC identique, album préservé et recherche de reprises indépendante',async t=>{
 await buildLocal();const {MusicLibrary,default:worker}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'music-recovery-')),storage=openStorage(dir,()=>{});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const owner='a'.repeat(64),library=new Proxy({},{get:(_,key)=>(...args)=>call(key,...args)});
 const env={MUSIC_LIBRARY:{getByName:()=>library},musicAssistant:{musicBrainzVersions:async()=>({status:'found',versions:[{kind:'cover'}]})}};
 const queue=createMusicAutomation(dir,{delay:1e9,eveningActive:()=>false,run:(o,task,allowed)=>worker.automationRun(o,task,allowed,env)});
 t.after(async()=>{await queue.close();storage.close();await rm(dir,{recursive:true,force:true});});
 const song={providerId:'1234',title:'Test indépendant',artist:'Artiste inédit',album:'Original',isrc:'FRABC2600001',hasPreview:false};
 const add=s=>call('importDeezer',{id:'456',name:'Lot',songs:[s]});
 const id=add(song).rows[0].id;
 const repaired=add({...song,providerId:'5678',album:'Compilation',hasPreview:true});
 assert.equal(repaired.recoveredAudio,1);assert.equal(repaired.added,0);
 const card=call('cardTrack',id).track;
 assert.equal(card.album,'Original');assert.equal(card.preview.id,'5678');
 assert.equal(add({...song,providerId:'5678',album:'Compilation',hasPreview:true}).repaired,0);
 const noCode=add({...song,providerId:'333',title:'Sans identifiant',isrc:null}).rows[0].id;
 queue.command(owner,{action:'enqueue-library',scope:'selection',ids:[noCode],fields:[],relations:true});
 await queue.tick();assert.equal(queue.view(owner).tasks[0].found,1);
 assert.equal(call('musicRelationTrack',noCode).result.status,'found');
 queue.command(owner,{action:'enqueue-library',scope:'selection',ids:[id],fields:['audio'],retry:true,immediate:true});
 assert.equal(queue.view(owner).tasks[0].mode,'retry');
});

import {studioImportBatches} from '../public/music-workspace.js';
import {musicBrainzRetryAt,createMusicAssistant} from '../local/music-assistant.mjs';
import {execFileSync} from 'node:child_process';
test('Un fichier ou plusieurs : lots automatiques et doublons entre lots bloqués',()=>{
 const schema='declic-classification-patch-v2';
 const corrections=Array.from({length:322},(_,i)=>({id:'s'+i,changes:{deezerId:String(i+1)}}));
 const batches=studioImportBatches([{schema,corrections}]);
 assert.equal(batches.length,13);
 assert.deepEqual(batches.flatMap(b=>b.corrections),corrections);
 assert.deepEqual(studioImportBatches(batches),batches);
 assert.throws(()=>studioImportBatches([...batches,{schema,corrections:[{id:'other',changes:{deezerId:'1'}}]}]),/Doublon/);
 assert.throws(()=>studioImportBatches([...batches,batches[0]]),/Doublon/);
});
test('MusicBrainz : Retry-After en secondes ou date HTTP, attente minimale',()=>{
 const now=Date.parse('2026-01-01T10:00:00Z');
 assert.equal(musicBrainzRetryAt('180',now),now+180000);
 assert.equal(musicBrainzRetryAt('Thu, 01 Jan 2026 10:02:00 GMT',now),now+120000);
 assert.equal(musicBrainzRetryAt(null,now),now+60000);
});
test('Import répété : même identifiant complété, affiche associée, reprise du même titre',async t=>{
 await buildLocal();const {MusicLibrary,default:worker,importedScreenCredit,withImportedScreenCredit}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'studio-reimport-')),storage=openStorage(dir,()=>{});
 t.after(async()=>{storage.close();await rm(dir,{recursive:true,force:true});});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const song={providerId:'21234',title:'Thème de test',artist:'Interprète test',isrc:'FRZZZ2600002',artwork:'https://e-cdn-images.dzcdn.net/images/cover/test/250x250.jpg',hasPreview:true};
 const add=s=>call('importDeezer',{id:'456',name:'Films',songs:[s]});
 const id=add(song).rows[0].id;
 assert.equal(importedScreenCredit(song),null);
 assert.equal(importedScreenCredit({title:'Every Breath You Take',artist:'The Police'}),null);
 const full={...song,album:'Muriel (Original Motion Picture Soundtrack)',durationSeconds:123,metadataComplete:true,genreLabels:['Pop']};
 assert.equal(add(full).repaired,1);assert.equal(add(full).repaired,0);
 const track=call('cardTrack',id).track;
 assert.equal(track.album,full.album);assert.equal(track.durationSeconds,123);assert.equal(track.work,'Muriel');
 const isolated={...full,title:'Autre thème de test',providerId:'21235',isrc:'FRZZZ2600003'};
 const single=call('importDiscoveredTracks',[isolated]).results[0];
 assert.equal(single.status,'added');assert.equal(call('cardTrack',single.id).track.work,'Muriel');
 for(const locked of [{work:'Film choisi'},{workUnconfirmed:true},{protectedFields:['screenTags']},{protectedFields:['work']}]){
  const item={...isolated,playlists:[],...locked};assert.equal(withImportedScreenCredit(item),item);
 }
 const posters={muriel:{url:'https://example.org/affiche.jpg'}};
 const fetchCard=async changes=>{
  const env={DECLIC_LOCAL:'true',ROOMS:{getByName:()=>({evening:async()=>({body:{}})})},
   MUSIC_LIBRARY:{getByName:()=>({cardTrack:()=>({track:{...track,...changes}}),screenPosterInventory:()=>[]})},
   workPosters:{status:async()=>({posters})}};
  const response=await worker.fetch(new Request('http://localhost/api/library/track-card?id='+encodeURIComponent(id),{headers:{authorization:'Bearer '+'a'.repeat(64)}}),env);
  assert.equal(response.status,200);return (await response.json()).track;
 };
 assert.equal((await fetchCard({})).workPoster,posters.muriel.url);
 assert.equal((await fetchCard({workPoster:'manual'})).workPoster,'manual');
 assert.ok(!(await fetchCard({workUnconfirmed:true})).workPoster);
 assert.equal(call('allTracks').filter(r=>r.id===id).length,1);
 const job=call('verificationStart','force',null,['year'],[id],{taskId:'test',settings:{}}).job;
 assert.deepEqual(job.currentFields,['year']);
 const next=call('verificationNext'),expected={year:next.records.year.signature};
 const retryAt=Date.now()+65000;
 const deferred=call('verificationFinish',job.id,0,expected,{year:{status:'temporary-error',retryAt,source:'MusicBrainz'}}).job;
 assert.equal(deferred.cursor,1);assert.equal(deferred.processed,1);assert.equal(deferred.deferredCount,1);
 const paused=call('verificationNext').job;assert.equal(paused.status,'paused');assert.ok(paused.retryAt>=retryAt);
 const now=t.mock.method(Date,'now',()=>paused.retryAt+1);
 call('verificationControl','resume');
 const second=call('verificationNext');assert.equal(second.entry.deferred,true);assert.equal(second.job.cursor,1);
 const done=call('verificationFinish',job.id,1,{year:second.records.year.signature},{year:{status:'verified',source:'MusicBrainz',detail:'test'}}).job;
 assert.equal(done.status,'done');assert.equal(done.counts.year.verified,1);
 now.mock.restore();
 const nextJob=call('verificationStart','force',null,['year','artwork'],[id],{taskId:'fallback',settings:{}}).job;
 const step=call('verificationNext');
 const signatures=Object.fromEntries(Object.entries(step.records).map(([field,row])=>[field,row.signature]));
 const finished=call('verificationFinish',nextJob.id,0,signatures,{
  year:{status:'temporary-error',retryAt:Date.now()+65000,source:'MusicBrainz'},
  artwork:{status:'verified',source:'Deezer',detail:'Pochette confirmée'}
 }).job;
 assert.equal(finished.status,'running');assert.equal(finished.cursor,1);assert.equal(finished.deferredCount,1);
 assert.equal(finished.counts.artwork.verified,1);assert.equal(finished.counts.year['temporary-error'],1);
 assert.equal(call('verificationNext').job.status,'paused');
});
test('Sources locales WAV et FLAC : conversion de silence sans fichier musical externe',async t=>{
 try{execFileSync('ffmpeg',['-version']);execFileSync('ffprobe',['-version']);}catch{return t.skip('FFmpeg absent');}
 const dir=await mkdtemp(join(tmpdir(),'studio-convert-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const app=createMusicAssistant(dir);
 for(const format of ['wav','flac']){
  const source=join(dir,'test.'+format);execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc','-t','2','-f',format,source]);const bytes=await readFile(source);
  const row=await app.uploadTrack(bytes.toString('base64'),{format,title:'Silence '+format,artist:'Test'});
  assert.equal(row.title,'Silence '+format);assert.ok(app.hasAudio(row.localId));
 }
});

test('SQLite : découverte tardive de bande originale, affiche traitée dans la même demande, protection des corrections',async t=>{
 await buildLocal();const {MusicLibrary,soundtrackSuggestion}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'studio-screen-followup-'));let storage=openStorage(dir,()=>{});
 t.after(async()=>{storage.close();await rm(dir,{recursive:true,force:true});});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const song={providerId:'912111',title:'Thème de recette fictif',artist:'Artiste de recette inédit',isrc:'FRZZZ2600004',hasPreview:true};
 const id=call('importDiscoveredTracks',[song]).results[0].id;
 const album='Un film imaginaire (Original Motion Picture Soundtrack)';
 assert.equal(soundtrackSuggestion({...song,album:'Best of film'}),null);
 assert.equal(soundtrackSuggestion({...song,album:'Un film imaginaire (OST)'}).tag,null);
 assert.equal(soundtrackSuggestion({...song,album,protectedFields:['screenTags']}),null);
 assert.equal(soundtrackSuggestion({artist:'The Police',title:'Every Breath You Take',album}),null);
 const start=call('verificationStart','missing',null,['album','poster'],[id],{taskId:'screen',settings:{}});
 assert.equal(start.job.queueLength,1);
 const first=call('verificationNext');assert.deepEqual(first.fields,['album']);
 const after=call('verificationFinish',first.job.id,first.job.cursor,{album:first.records.album.signature},{album:{status:'verified',source:'Deezer',fill:{album,releaseYear:2005}}}).job;
 assert.equal(after.status,'running');assert.equal(after.queueLength,2);
 const second=call('verificationNext');assert.deepEqual(second.fields,['poster']);assert.equal(second.track.screenCandidate.title,'Un film imaginaire');assert.equal(second.track.work,null);
 const credit={title:'Film imaginaire',tag:'films',year:2005,album,source:'TMDB',poster:{url:'https://image.tmdb.org/t/p/w500/test.jpg',source:'TMDB'}};
 const done=call('verificationFinish',second.job.id,second.job.cursor,{poster:second.records.poster.signature},{poster:{status:'verified',source:'TMDB',fill:{screenCredit:credit}}}).job;
 assert.equal(done.status,'done');
 storage.close();storage=openStorage(dir,()=>{});
 const stored=call('cardTrack',id).track;assert.equal(stored.work,credit.title);assert.ok(stored.playlists.includes('films'));assert.equal(stored.workPoster,credit.poster.url);
 assert.equal(call('verificationStart','missing',null,['poster'],[id],{taskId:'again',settings:{}}).job.status,'done');
 // A deliberate correction must remove the automatic association and its image.
 call('writeCardCorrection',id,{work:'',screenTags:[]},'manual');
 const cleared=call('cardTrack',id).track;assert.equal(cleared.work,null);assert.equal(cleared.screenCandidate,null);assert.equal(cleared.workPoster,null);
});

test('SQLite : Je vole dans les deux sens sans fournisseur, et refus manuel durable',async t=>{
 await buildLocal();const {MusicLibrary,default:worker}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'studio-curated-cover-'));let storage=openStorage(dir,()=>{});
 t.after(async()=>{storage.close();await rm(dir,{recursive:true,force:true});});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const tracks=call('allTracks'),cover=tracks.find(r=>r.title==='Je vole'&&r.artist==='Louane'),original=tracks.find(r=>r.title==='Je vole'&&r.artist==='Michel Sardou');
 assert.equal(cover.year,2014);assert.equal(original.year,1978);
 const library=new Proxy({},{get:(_,key)=>(...args)=>call(key,...args)}),enqueued=[];
 const env={MUSIC_LIBRARY:{getByName:()=>library},musicAssistant:{musicBrainzVersions:async()=>assert.fail('Paire connue : pas de MusicBrainz')},musicAutomation:{command:(_,data)=>enqueued.push(data)}};
 const task={kind:'relations',scopeIds:[cover.id]};
 const result=await worker.automationRun('test',task,()=>true,env);
 assert.equal(result.done,true);assert.equal(result.found,1);
 assert.equal(call('cardTrack',cover.id).track.confirmedCover.originalId,original.id);
 assert.ok(call('cardTrack',original.id).versionTracks.some(v=>v.id===cover.id&&v.relation==='Reprise validée'));
 assert.deepEqual(enqueued[0].ids,[original.id]);assert.equal(enqueued[0].relations,false);
 assert.equal(call('allTracks').length,tracks.length);
 assert.equal(call('removeCoverRelation',cover.id),true);
 storage.close();storage=openStorage(dir,()=>{});
 assert.equal(call('confirmCuratedCovers',original.id).confirmedIds.length,0);
 assert.equal(call('cardTrack',cover.id).track.confirmedCover,null);
 assert.equal(call('confirmCuratedPair',cover.id,original.id).ok,true);
 assert.equal(call('cardTrack',cover.id).track.confirmedCover.originalId,original.id);
});
test('SQLite : paire externe confirmée seulement avec preuves conservées et sans conflit',async t=>{
 await buildLocal();const {MusicLibrary}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'studio-proof-cover-')),storage=openStorage(dir,()=>{});
 t.after(async()=>{storage.close();await rm(dir,{recursive:true,force:true});});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const original={providerId:'97101',title:'Titre fictif de recette',artist:'Original fictif',isrc:'FRZZZ7800001',hasPreview:true};
 const cover={...original,providerId:'97102',artist:'Reprise fictive',isrc:'FRZZZ1400002'};
 const [a,b]=call('importDiscoveredTracks',[original,cover]).results.map(r=>r.id);
 const item=call('musicRelationTrack',b),r1='10000000-0000-0000-0000-000000000000',r2='20000000-0000-0000-0000-000000000000';
 const result={status:'found',source:'MusicBrainz',recordingId:r2,sourceIsCover:true,directionProof:{originalRecordingId:r1,sourceRecordingId:r2,sourceIsrc:cover.isrc,sourceYear:2014},versions:[{title:original.title,artist:original.artist,recordingId:r1,kind:'related'}]};
 const candidate={id:a,evidence:{sourceIsrc:cover.isrc,sourceYear:2014,targetRecordingId:r1,targetIsrc:original.isrc,targetYear:1978}};
 assert.equal(call('saveMusicRelations',b,item.isrc,result,item),true);
 assert.equal(call('autoConfirmCoverRelation',b,{...candidate,evidence:{...candidate.evidence,targetYear:2015}}).ok,undefined);
 assert.equal(call('autoConfirmCoverRelation',b,candidate).ok,true);
 assert.equal(call('cardTrack',b).track.confirmedCover.originalId,a);
 assert.equal(call('removeCoverRelation',b),true);
 assert.equal(call('autoConfirmCoverRelation',b,candidate).ok,undefined);
});

test('SQLite : une fiche originale incomplète peut être reliée à sa référence exacte sans doublon',async t=>{
 await buildLocal();const {MusicLibrary}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'studio-cover-existing-')),storage=openStorage(dir,()=>{});
 t.after(async()=>{storage.close();await rm(dir,{recursive:true,force:true});});
 const call=(method,...args)=>storage.library('test',true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 // Use a referenced catalogue track with no Deezer or ISRC yet.
 const row=call('allTracks').find(r=>!r.isrc&&!r.deezerId&&!r.localId&&!r.recordingMbid&&(!r.versionType||r.versionType==='studio')&&!r.creditCorrected);
 assert.ok(row);
 const isrc='FRZZZ7800009',before=call('allTracks').length;
 const candidate=call('musicRelationCandidate',row.title,row.artist,isrc);assert.equal(candidate.status,'unidentified');
 const result=call('importDiscoveredTracks',[{title:row.title,artist:row.artist,providerId:'97109',isrc,hasPreview:false}]).results[0];
 assert.equal(result.status,'linked');assert.equal(result.id,row.id);
 assert.equal(call('musicRelationCandidate',row.title,row.artist,isrc).status,'existing');
 assert.equal(call('allTracks').length,before);
 assert.equal(call('musicRelationCandidate',row.title,row.artist,'FRZZZ7800010').status,'blocked');
});
