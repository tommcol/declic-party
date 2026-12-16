import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {classifyLive,inferVersion,compositionCandidate,baseVersionTitle} from '../public/music-versions.js';
import {uniqueMusicQuestions} from '../public/engine.js';
import {versionFromDeezer} from '../src/deezer-enrichment.js';
import {inspectVerification} from '../src/music-verification-runner.js';
import {openStorage} from '../local/storage.mjs';
const hook=registerHooks({resolve(specifier,context,next){return specifier==='cloudflare:workers'?{url:new URL('../local/runtime.mjs',import.meta.url).href,shortCircuit:true}:next(specifier,context);}});
const {MusicLibrary}=await import('../src/library.js');hook.deregister();
test('Versions explicites, acoustique non nécessairement live et titres ambigus',()=>{
 assert.equal(inferVersion({title:'Live Forever'}),null);
 assert.equal(inferVersion({title:'Titre (MTV Unplugged)'}),'unplugged');
 assert.equal(inferVersion({title:'Titre - Live at Wembley'}),'live');
 assert.equal(versionFromDeezer('Titre','Réenregistré',null),'rerecorded');
 assert.equal(inferVersion({title:'Titre',releaseType:'live'}),'live');
 assert.equal(inferVersion({title:'Titre (Live)',versionType:'studio',protectedFields:['versionType']}),'studio');
 assert.ok(!classifyLive({title:'Titre (Acoustic)'}).playlists.includes('live'));
 assert.ok(classifyLive({title:'Titre (Acoustic)',releaseType:'live',festival:'Festival',origin:'fr'}).playlists.includes('live-festival'));
 assert.equal(compositionCandidate({title:'Titre (Live)',artist:'Édith'}),compositionCandidate({title:'Titre',artist:'Edith'}));
 assert.equal(baseVersionTitle('Titre (Partie 2)'),'Titre (Partie 2)');
});
test('Parties : une seule composition, même si les interprètes diffèrent après validation',()=>{
 const rows=[{trackId:'s',referenceId:'studio',title:'Un titre',artist:'A'},{trackId:'l',referenceId:'live',versionGroup:'studio',title:'Un titre (Live)',artist:'B'},{trackId:'u',title:'Un titre (Unplugged)',artist:'A'},{trackId:'x',title:'Autre',artist:'A'}];
 assert.deepEqual(uniqueMusicQuestions(rows),[rows[0],rows[3]]);
});
test('SQLite : import distinct, catégories dynamiques, association, correction, persistance',()=>{
 const folder=mkdtempSync(join(tmpdir(),'declic-live-'));let store=openStorage(folder,()=>{});const owner='a'.repeat(64);
 const run=(method,...args)=>store.library(owner,true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const add=song=>run('importDiscoveredTracks',[song]).results[0];
 const base={title:'Chanson test chantier douze',artist:'Interprète test',hasPreview:true};
 try{
  const studio=add({...base,providerId:'990000000001',isrc:'FRABC2500001',versionType:'studio'});
  const live=add({...base,providerId:'990000000002',isrc:'FRABC2500002',versionType:'live'});
  assert.equal(studio.status,'added');assert.equal(live.status,'added');assert.notEqual(live.id,studio.id);
  let card=run('cardTrack',live.id);
  assert.equal(card.track.versionType,'live');assert.equal(card.track.year,null);
  assert.ok(card.versionTracks.some(r=>r.id===studio.id&&r.relation==='Correspondance à confirmer'));
  assert.ok(run('saveMusicCorrection',live.id,{versionGroup:studio.id,concertName:'Concert test',performanceDate:'2025-03-01',originalYear:1987,liveCategories:'live-essential'},card.revision).ok);
  const candidates=p=>run('candidates',{playlists:[p],filters:{}});
  assert.ok(candidates('live').some(t=>t.id===live.id));
  assert.ok(candidates('live-essential').some(t=>t.id===live.id));
  assert.ok(!candidates('live').some(t=>t.id===studio.id));
  assert.ok(candidates('studio-only').some(t=>t.id===studio.id));
  assert.ok(!run('catalogView',undefined,'duplicates').find(t=>t.id===live.id).duplicateReview);
  assert.equal(run('cardTrack',studio.id).versionTracks.find(v=>v.id===live.id).relation,'Association validée');
  store.close();store=openStorage(folder,()=>{});
  card=run('cardTrack',live.id);assert.equal(card.track.performanceDate,'2025-03-01');assert.equal(card.track.year,1987);assert.equal(card.track.versionGroup,studio.id);
  assert.ok(run('saveMusicCorrection',live.id,{versionGroup:null,versionType:'studio'},card.revision).ok);
  assert.ok(!candidates('live').some(t=>t.id===live.id));
  assert.ok(run('cardTrack',studio.id));
 }finally{store.close();rmSync(folder,{recursive:true,force:true});}
});
test('MusicBrainz : relation live isolée des reprises ; une date de captation ne devient pas une année originale',async()=>{
 const {linkedPerformances}=await import('../local/music-assistant.mjs');
 const recording=(id,title,artist)=>({id:id+'0000000-0000-0000-0000-000000000000',title,'artist-credit':[{name:artist}]});
 const original=recording('1','Titre','Interprète'),live=recording('2','Titre (Live)','Interprète');
 const result=linkedPerformances({id:'work',relations:[{type:'performance',recording:original,attributes:[]},{type:'performance',recording:live,attributes:['live']}]},original,{type:'performance',attributes:[]});
 assert.equal(result.versions.length,0);assert.equal(result.liveVersions[0].recordingId,live.id);
 const outcomes=await inspectVerification({track:{id:'test',title:'Titre (Live)',artist:'Interprète',versionType:'live',isrc:'FRABC2500002'},fields:['year']},{metadata:async()=>({providerId:'1',isrc:'FRABC2500002',releaseYear:2025,versionType:'live'}),year:async()=>{throw Error('Ne doit pas être appelée')}});
 assert.equal(outcomes.year.status,'review');
});
test('Playlist Deezer choisie : studio et deux captations distinctes, ordre et dates conservés',()=>{
 const folder=mkdtempSync(join(tmpdir(),'declic-live-playlist-'));const store=openStorage(folder,()=>{});
 const run=(method,...args)=>store.library('c'.repeat(64),true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true'})[method](...args));
 const common={title:'Chanson playlist live test',artist:'Interprète test playlist',hasPreview:true};
 const songs=[
  {...common,providerId:'990000000011',isrc:'FRABC2500011',versionType:'studio',verifiedYear:1987,releaseYear:1987},
  {...common,providerId:'990000000012',isrc:'FRABC2500012',versionType:'live',releaseType:'live',verifiedYear:2000,releaseYear:2000,distinctVersions:true},
  {...common,providerId:'990000000013',isrc:'FRABC2500013',versionType:'live',releaseType:'live',verifiedYear:2020,releaseYear:2020,distinctVersions:true}
 ];
 try{
  const report=run('importDeezer',{id:'9912345',name:'Concerts sélectionnés',songs});
  assert.equal(report.added,3); assert.equal(report.conflicts,0);
  const items=run('candidates',{playlists:[report.playlistId],filters:{}});
  assert.deepEqual(run('importState').sources.find(s=>s.sourceId==='9912345').ids.map(id=>items.find(t=>t.id===id).deezerId),songs.map(s=>s.providerId));
  assert.equal(items.length,3);assert.equal(items.filter(t=>t.versionType==='live').length,2);
  assert.ok(items.filter(t=>t.versionType==='live').every(t=>t.year===null&&[2000,2020].includes(t.releaseYear)));
  assert.equal(items.find(t=>t.versionType==='studio').year,1987);
 }finally{store.close();rmSync(folder,{recursive:true,force:true});}
});
