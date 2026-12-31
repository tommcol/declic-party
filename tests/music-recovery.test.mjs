import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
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
