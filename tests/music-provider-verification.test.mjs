import test from 'node:test';
import assert from 'node:assert/strict';
import {matchVerificationRecording} from '../local/music-assistant.mjs';
import {inspectVerification} from '../src/music-verification-runner.js';
import {selectTMDBPoster} from '../local/work-posters.mjs';
const recordingMbid='11111111-1111-4111-8111-111111111111',releaseMbid='22222222-2222-4222-8222-222222222222';
const track={title:'Exemple',artist:'Artiste test',isrc:'FRABC2600001',album:'Album test',versionType:'studio'};
const record={id:recordingMbid,title:track.title,'artist-credit':[{name:track.artist}],isrcs:[track.isrc],'first-release-date':'2001-02-01',releases:[{id:releaseMbid,title:track.album}]};
test('MusicBrainz exige crédits et enregistrement concordants',()=>{
 const found=matchVerificationRecording({count:1,recordings:[record]},track);
 assert.ok(found.trusted);assert.equal(found.year,2001);assert.equal(found.releaseMbid,releaseMbid);
 assert.equal(matchVerificationRecording({count:1,recordings:[record]},{...track,isrc:'FRABC2600002'}),null);
 assert.equal(matchVerificationRecording({count:2,recordings:[record,{...record,id:releaseMbid}]},track),null);
 assert.equal(matchVerificationRecording({count:1,recordings:[record]},{...track,isrc:null}).trusted,false);
});
test('Vérification : AcoustID, MusicBrainz et CAA réutilisés si Deezer est incomplet',async()=>{
 const found=matchVerificationRecording({count:1,recordings:[record]},track);
 const r=await inspectVerification({track:{...track,localFile:true},fields:['identity','identifiers','year','artwork','audio']},{
  acoustic:async()=>({recordingId:recordingMbid}),recording:async t=>{assert.equal(t.recordingMbid,recordingMbid);return found;},
  metadata:async()=>({}),cover:async t=>t.releaseMbid?{url:'/api/music/resources/test.jpg',source:'Cover Art Archive'}:null,
  audio:()=>{throw Error('La source locale suffit');}
 });
 assert.equal(r.identity.status,'verified');assert.equal(r.identifiers.fill.recordingMbid,recordingMbid);
 assert.equal(r.year.fill.year,2001);assert.equal(r.artwork.source,'Cover Art Archive');assert.equal(r.audio.source,'MP3 local');
});
test('Le rapprochement sans identifiant reste une proposition',async()=>{
 const r=await inspectVerification({track:{...track,isrc:null},fields:['year','identifiers']},{
  metadata:async()=>({}),recording:async()=>({trusted:false,year:2001,recordingMbid})
 });
 assert.equal(r.year.status,'review');assert.equal(r.identifiers.status,'review');assert.equal(r.year.fill,undefined);
});
test('Pochette locale et source déjà vérifiée : pas de recherche Internet inutile',async()=>{
 const r=await inspectVerification({track:{...track,localFile:true},fields:['artwork']},{
  cover:async()=>({url:'/api/music/resources/test.jpg',source:'MP3'}),metadata:()=>{throw Error('inutile');},recording:()=>{throw Error('inutile');}
 });
 assert.equal(r.artwork.status,'verified');assert.equal(r.artwork.source,'MP3');
});
test('TMDB conserve le titre localisé proposé avec la référence',()=>{
 const result=selectTMDBPoster({title:'Exemple',year:2001},[{id:123,title:'Exemple',original_title:'Example',poster_path:'/example.jpg',release_date:'2001-01-01'}]);
 assert.equal(result.frenchTitle,'Exemple');
});
test('Une contradiction acoustique bloque la validation automatique',async()=>{
 const r=await inspectVerification({track:{...track,localFile:true,recordingMbid},fields:['identity','identifiers']},{
  metadata:async()=>({}),acoustic:async()=>({recordingId:releaseMbid}),
  recording:()=>{throw Error('Recherche inutile après contradiction');}
 });
 assert.equal(r.identity.status,'review');assert.equal(r.identifiers.status,'review');
 assert.equal(r.identifiers.fill,undefined);
});
test('MusicBrainz prioritaire : Deezer ne remplace pas les données concordantes',async()=>{
 const found=matchVerificationRecording({count:1,recordings:[record]},track);
 const calls=[];
 const r=await inspectVerification({track,fields:['identity','album','year','identifiers','genre']},{
  recording:async()=>{calls.push('MusicBrainz');return found;},
  metadata:async(t,fields)=>{calls.push('Deezer');assert.deepEqual(fields,['genre']);return {providerId:1,album:'Autre album',genreLabels:['Pop'],isrc:track.isrc};}
 });
 assert.deepEqual(calls,['MusicBrainz','Deezer']);assert.equal(r.album.source,'MusicBrainz');assert.equal(r.year.fill.year,2001);assert.equal(r.genre.source,'Deezer');
});
test('MusicBrainz : ISRC indépendant confirme la proposition textuelle',async()=>{
 const input={...track,isrc:null};const calls=[];
 const r=await inspectVerification({track:input,fields:['identity','year','identifiers']},{
  recording:async t=>{calls.push('MusicBrainz');return matchVerificationRecording({count:1,recordings:[record]},t);},
  metadata:async()=>{calls.push('Deezer');return {providerId:1,isrc:track.isrc};}
 });
 assert.deepEqual(calls,['MusicBrainz','Deezer','MusicBrainz']);assert.equal(r.identity.status,'verified');assert.equal(r.year.fill.year,2001);
});
test('ISRC contradictoire : ne confirme pas une proposition MusicBrainz',async()=>{
 const input={...track,isrc:null};
 const r=await inspectVerification({track:input,fields:['identity','year','identifiers']},{
  recording:async t=>matchVerificationRecording({count:1,recordings:[record]},t),
  metadata:async()=>({providerId:1,isrc:'FRABC2600002'})
 });
 assert.equal(r.identity.status,'review');assert.equal(r.year.fill,undefined);assert.equal(r.identifiers.status,'review');
});
test('Une édition Deezer déjà associée conserve son fournisseur de pochette',async()=>{
 const r=await inspectVerification({track:{...track,deezerAlbumId:'123',albumResourceId:'dz:123'},fields:['artwork']},{
  recording:async()=>matchVerificationRecording({count:1,recordings:[record]},track),
  cover:()=>{throw Error('Édition différente');},
  metadata:async()=>({providerId:1,albumId:'123',artwork:'https://example.test/cover.jpg'}),checkArtwork:async()=>{}
 });
 assert.equal(r.artwork.source,'Deezer');assert.equal(r.artwork.status,'verified');
});
test('MusicBrainz : jointures, apostrophes et ordre des crédits multiples',()=>{
 const t={title:'7 Seconds',artist:"Youssou N'Dour & Neneh Cherry",isrc:'USSM10021897'};
 const r={...record,title:t.title,isrcs:[t.isrc],'first-release-date':'1994-05-16','artist-credit':[{name:'Neneh Cherry',joinphrase:' feat. '},{name:'Youssou N’Dour'}]};
 assert.equal(matchVerificationRecording({count:1,recordings:[r]},t).year,1994);
 assert.equal(matchVerificationRecording({count:1,recordings:[{...r,'artist-credit':[{name:'Youssou N’Dour'}]}]},t),null);
});
test('Enregistrement commun, édition ambiguë : audio confirmé et pochette proposée seulement',async()=>{
 const t={title:'7 Seconds',artist:"Youssou N'Dour & Neneh Cherry",year:1994};
 const m={providerId:'70775725',isrc:'USSM10021897',recordingConsensus:true,editionAmbiguous:true,choices:[{providerId:'70775725',album:'The Guide (Wommat)'},{providerId:'1015065',album:'The Guide (Wommat)'}],artwork:'https://example.test/cover.jpg',album:'The Guide (Wommat)'};
 const r=await inspectVerification({track:t,fields:['audio','artwork','album','identifiers']},{
  recording:async()=>null,metadata:async()=>m,policy:{high:90,probable:65},
  audio:async()=>({hit:{id:m.providerId},metadata:m}),checkAudio:async()=>{},
  checkArtwork:()=>{throw Error('Édition non confirmée');}
 });
 assert.equal(r.audio.status,'verified');assert.equal(r.artwork.status,'review');assert.equal(r.artwork.value,m.artwork);
 assert.equal(r.album.status,'review');assert.equal(r.identifiers.status,'verified');
});
