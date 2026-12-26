import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStorage} from '../local/storage.mjs';
import {albumIdentity} from '../local/music-resources.mjs';
import {enrichmentProposal,versionFromDeezer} from '../src/deezer-enrichment.js';

test('La comparaison ne coche ni données existantes ni changements de version',()=>{
 const track={title:'Chanson',artist:'Artiste',year:1990,localFile:false,preview:{id:'8'},deezerId:'8',protectedFields:['artwork'],artwork:'ancienne'};
 const hit={id:'9',title:'Chanson (Live)',artist:'Autre',versionType:'live',originalYear:2000,preview:null,artwork:'nouvelle'};
 const p=enrichmentProposal(track,hit);
 assert.ok(p.warnings.length>=3);
 assert.ok(p.fields.every(f=>!f.selected));
 assert.equal(p.fields.find(f=>f.field==='deezerAssociation').selectable,false);
 assert.equal(p.fields.find(f=>f.field==='originalYear').current,1990);
 assert.equal(versionFromDeezer('Chanson','Re-recorded','album'),'rerecorded');
 assert.equal(versionFromDeezer('Chanson (Remix)','',null),'remix');
 const recovered=enrichmentProposal({title:'Chanson',artist:'Artiste',deezerId:'9'},{id:'9',title:'Chanson',artist:'Artiste',preview:'/api/music/preview/9'});
 assert.equal(recovered.fields.find(f=>f.field==='deezerAssociation').selected,true);
});

test('API locale : liens, cache persistant, sélection, protection, album et restauration',async t=>{
 // Same source modules as the local worker; mock only static assets and the Worker superclass.
 const hooks=registerHooks({resolve(specifier,context,next){
  if(specifier==='cloudflare:workers')return next(new URL('../local/runtime.mjs',import.meta.url).href,context);
  if(specifier==='./assets.generated.js')return {url:'data:text/javascript,export const ASSETS={}',shortCircuit:true};
  return next(specifier,context);
 }});
 const {default:worker,MusicLibrary}=await import('../src/worker.js');
 hooks.deregister();
 const dir=await mkdtemp(join(tmpdir(),'declic-enrichment-'));
 let storage=openStorage(dir,()=>{}),active=false;
 const realFetch=globalThis.fetch;
 t.after(async()=>{globalThis.fetch=realFetch;storage.close();await rm(dir,{recursive:true,force:true});});
 const env={DECLIC_LOCAL:'true',eveningActive:()=>active,musicAssistant:{hasAudio:id=>id==='local-file',musicBrainzYear:async()=>1998},musicResources:{albumIdentity,has:()=>false},
  ROOMS:{getByName:()=>({evening:async()=>({body:{active:{code:'ABCDEFGH'}}})})},
  MUSIC_LIBRARY:{getByName:()=>new Proxy({}, {get:(_,key)=>(...args)=>call(lib=>lib[key](...args))})}};
 const call=fn=>storage.library('test',true,state=>fn(new MusicLibrary({storage:state},env)));
 const row=(id,title,extra={})=>({id,title,artist:'Groupe fictif',year:0,playlists:[],search:title.toLowerCase(),...extra});
 call(lib=>{lib.importState();return lib.writeImportState({tracks:[row('a','Titre test',{localId:'local-file',deezerAlbumId:'345'}),row('b','Autre titre',{deezerAlbumId:'345'}),row('c','Troisième titre',{deezerAlbumId:'345',artwork:'https://example.com/keep.jpg'}),row('d','Doublon',{deezerId:'999'}),row('e','Sans extrait',{deezerId:'777',hasPreview:true}),row('f','Recherche audio',{deezerId:'1234'}),row('audit','Piste de recette'),row('audit2','Piste de recette')],sources:[]},{tracks:[],sources:[]});});
 const cover='https://e-cdn-images.dzcdn.net/images/cover/test/250x250.jpg';
 let calls=0,temporary=false;
 globalThis.fetch=async input=>{
  const u=new URL(input instanceof Request?input.url:input);
  if(u.hostname==='deezer.page.link'||u.pathname==='/s/abc')return new Response(null,{status:302,headers:{location:'https://www.deezer.com/fr/track/123'}});
  if(u.hostname!=='api.deezer.com')throw Error('Host interdit : '+u.hostname);
  calls++;
  if(temporary)return new Response(null,{status:429});
  if(u.pathname==='/album/345')return Response.json({id:345,artist:{name:'Groupe fictif'},release_date:'2005-04-03',record_type:'album',genres:{data:[{name:'Rock'}]}});
  const id=u.pathname.split('/').pop();
  if(id==='404')return Response.json({error:{code:800,type:'DataException'}});
  return Response.json({id:Number(id),title:id==='2468'?'Piste de recette':id==='777'?'Sans extrait':id==='999'?'Autre chanson':id==='1234'?'Recherche audio':'Titre test',artist:{name:'Groupe fictif'},album:{id:345,title:'Album test',cover_medium:cover},isrc:id==='2468'?'FRABC2600099':'FRABC2600001',duration:180,preview:id==='777'?null:'https://cdns-preview-a.dzcdn.net/test.mp3'});
 };
 const request=async(data,status=200)=>{
  const response=await worker.fetch(new Request('http://localhost/api/library/deezer-enrichment',{method:'POST',headers:{Origin:'http://localhost',Authorization:'Bearer '+'a'.repeat(64),'Content-Type':'application/json'},body:JSON.stringify(data)}),env);
  assert.equal(response.status,status,await response.clone().text());return response.json();
 };
 // External audit uses only the catalogue JSON mock, never the preview audio URL.
 const transfer=async(data,status=200)=>{
  const response=await worker.fetch(new Request('http://localhost/api/library/classification-transfer'+(data?'':'?scope=media&limit=0'),{method:data?'POST':'GET',headers:{Origin:'http://localhost',Authorization:'Bearer '+'a'.repeat(64),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env);
  assert.equal(response.status,status,await response.clone().text());return response.json();
 };
 const exported=await transfer();
 assert.equal(exported.schema,'declic-classification-export-v2');
 const record=exported.tracks.find(t=>t.id==='audit'),secondRecord=exported.tracks.find(t=>t.id==='audit2');
 assert.equal(record.base.media.previewUrl,null);assert.equal(record.base.media.artworkUrl,null);
 assert.equal(exported.tracks.find(t=>t.id==='a').base.media.localAudio,true);
 assert.ok(!JSON.stringify(exported).includes('local-file'));
 const proposalFor=(changes,rec=record)=>({id:rec.id,base:rec.base,changes,confidence:'high',sources:['https://www.deezer.com/track/2468'],reason:'Recette synthétique'});
 const patch=corrections=>({schema:'declic-classification-patch-v2',corrections});
 const bundle=patch([proposalFor({deezerId:'2468',artwork:true,album:'Album test',language:'fr',isrc:'FRABC2600099'})]);
 const inspectPatch=async bundle=>(await transfer({action:'inspect',bundle})).rows;
 assert.equal((await inspectPatch(patch([proposalFor({previewUrl:'https://example.org/music.mp3'})])))[0].status,'invalid');
 assert.equal((await inspectPatch(patch([proposalFor({artwork:'https://example.org/cover.jpg'})])))[0].status,'invalid');
 assert.equal((await inspectPatch(patch([proposalFor({deezerId:'999'})])))[0].status,'invalid');
 assert.ok((await inspectPatch(patch([proposalFor({deezerId:'2468'}),proposalFor({deezerId:'2468'},secondRecord)]))).every(r=>r.status==='invalid'));
 const preview=await inspectPatch(bundle);
 assert.equal(preview[0].status,'ready',JSON.stringify(preview[0]));
 assert.equal(preview[0].after.media.previewUrl,'/api/music/preview/2468');
 assert.equal(preview[0].after.media.artworkUrl,cover);
 active=true;await transfer({action:'apply',bundle,selected:['audit']},409);active=false;
 assert.equal((await transfer({action:'apply',bundle,selected:['audit']})).applied,1);
 let auditCard=call(lib=>lib.cardTrack('audit'));
 assert.equal(auditCard.track.preview.preview,'/api/music/preview/2468');assert.equal(auditCard.track.artwork,cover);assert.equal(auditCard.track.language,'fr');assert.equal(auditCard.track.album,'Album test');assert.ok(auditCard.deezerVerification.checkedAt);
 assert.equal((await inspectPatch(bundle))[0].status,'conflict');
 assert.equal((await transfer({action:'undo'})).restored,1);
 auditCard=call(lib=>lib.cardTrack('audit'));assert.equal(auditCard.track.preview,undefined);assert.equal(auditCard.track.artwork,null);assert.equal(auditCard.track.language,null);
 assert.equal((await inspectPatch(bundle))[0].status,'ready');
 const v1base=Object.fromEntries(['title','artist','year','tags','screenTags','work'].map(k=>[k,record.base[k]]));
 const legacy={schema:'declic-classification-patch-v1',corrections:[{...proposalFor({year:2000}),base:v1base}]};
 assert.equal((await inspectPatch(legacy))[0].status,'ready');
 const presence=async()=>worker.fetch(new Request('http://localhost/api/evening?presence=1',{headers:{Authorization:'Bearer '+'a'.repeat(64)}}),env);
 assert.deepEqual(await (await presence()).json(),{live:false});
 const audioRequest=async id=>worker.fetch(new Request('http://localhost/api/library/preview-match?id='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+'a'.repeat(64)}}),env);
 const audio=await audioRequest('f');assert.equal(audio.status,200,await audio.clone().text());assert.equal((await audio.json()).hit.preview,'/api/music/preview/1234');
 const invalidAudio=await audioRequest('');assert.equal(invalidAudio.status,400);
 const missingAudio=await audioRequest('fiche-inexistante');assert.equal(missingAudio.status,404);assert.equal((await missingAudio.json()).error,'Titre introuvable.');
 const inspect=(link,id='a',force=false)=>request({action:'inspect',id,link,force});
 const apply=(proposal,fields,id='a',confirmed=false,status=200,link='123')=>request({action:'apply',id,link,token:proposal.token,revision:proposal.revision,selected:fields,confirmed},status);
 assert.equal((await inspect('https://example.org/track/123')).status,'invalid');
 assert.equal((await inspect('https://www.deezer.com/fr/playlist/123')).status,'invalid');
 assert.equal((await inspect('404')).status,'missing');
 temporary=true;assert.equal((await inspect('456')).status,'temporary');temporary=false;
 assert.equal((await inspect('456')).cached,true);assert.equal((await inspect('456','a',true)).status,'found');
 const p=await inspect('https://deezer.page.link/abc');
 assert.equal(p.hit.releaseDate,'2005-04-03');assert.equal(p.hit.originalYear,1998);assert.ok(p.hit.preview);
 const count=calls;storage.close();storage=openStorage(dir,()=>{});
 assert.equal((await inspect('123')).cached,true);assert.equal(calls,count);
 const second=await inspect('https://www.deezer.com/s/abc');assert.equal(second.hit.id,'123');
 // The refreshed short alias has a new token; inspect canonical proposal again.
 const proposal=await inspect('123');
 await apply(proposal,['album','releaseDate','releaseYear','genreLabels','originalYear','artwork','deezerAssociation','isrc']);
 const card=call(lib=>lib.cardTrack('a'));assert.equal(card.track.album,'Album test');assert.equal(card.track.releaseDate,'2005-04-03');
 assert.equal(card.track.year,1998);assert.equal(card.track.preview.provider,'MP3 local');
 assert.deepEqual(card.track.genreLabels,['Rock']);assert.equal(card.deezerVerification.link,'https://www.deezer.com/track/123');
 assert.equal(call(lib=>lib.cardTrack('b')).track.artwork,cover);
 assert.equal(call(lib=>lib.cardTrack('c')).track.artwork,'https://example.com/keep.jpg');
 assert.equal(call(lib=>lib.changeCardProtection('a','restore',null,card.revision)).ok,true);
 assert.equal(call(lib=>lib.cardTrack('b')).track.artwork,null);
 assert.equal(call(lib=>lib.cardTrack('a')).track.album,null);
 const original=call(lib=>lib.cardTrack('a'));
 assert.equal(call(lib=>lib.saveMusicCorrection('a',{artwork:'https://example.com/manual.jpg'},original.revision)).ok,true);
 const locked=await inspect('123');assert.equal(locked.fields.find(f=>f.field==='artwork').protected,true);
 await apply(locked,['artwork'],'a',false,409);
 await apply(locked,['releaseYear']);assert.equal(call(lib=>lib.cardTrack('a')).track.artwork,'https://example.com/manual.jpg');
 const wrong=await inspect('999');assert.ok(wrong.warnings.length);
 await apply(wrong,['deezerAssociation'],'a',false,409,'999');
 await apply(wrong,['deezerAssociation'],'a',true,409,'999');
 const absent=await inspect('777','e');assert.equal(absent.hit.preview,null);
 assert.equal(absent.fields.find(f=>f.field==='deezerAssociation').selectable,false);
 await apply(absent,['releaseYear'],'e',false,200,'777');assert.equal(call(lib=>lib.cardTrack('e')).track.preview.id,'777');
 active=true;assert.deepEqual(await (await presence()).json(),{live:true});await request({action:'inspect',id:'a',link:'123'},409);
 active=false;assert.deepEqual(await (await presence()).json(),{live:false});assert.equal((await inspect('123')).status,'found');
});
