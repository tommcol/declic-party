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


// Reference metadata read from MusicBrainz's public recording/release pages on
// 27/12/2026, shaped like the API for reproducibility. No network or audio.
const lorie={title:'À 20 ans',artist:'Lorie',year:2003,isrc:'FR43U0200021',playlists:[]};
const lorieId='cbda5ba0-c31e-4eb9-9c6f-db4b2f7d7b9f',originalId='920ab66b-571b-4214-a085-c4a7ba1822b6';
const edition=(id,title,date,country,type='Album',secondary=[])=>({id,title,date,country,status:'Official','artist-credit':[{name:'Lorie'}],'release-group':{'primary-type':type,'secondary-types':secondary}});
const lorieRecording={id:lorieId,title:'À 20 ans','artist-credit':[{name:'Lorie'}],isrcs:[lorie.isrc],length:200000,'first-release-date':'2002',genres:[{name:'europop',count:1}],releases:[
 edition('01722368-d3bd-437a-886f-17614fee8b8f','Tendrement','2002','CA'),
 edition('1d31a010-93a6-4332-bea8-473549c75f18','Tendrement','2002-12','FR'),
 edition(originalId,'Tendrement','2002-09','FR'),
 edition('aad77710-7988-4972-8fb0-f7a40a0a6a7e','À 20 ans','2003','FR','Single'),
 edition('8364672a-8c82-4fb6-9159-e844700b45d5','Best Of','2005-04','FR','Album',['Compilation'])]};
test('Recette Lorie : ISRC confirmé, album original, genre, durée et pochette associée ; année existante à vérifier',async()=>{
 const calls=[];
 const result=await inspectVerification({track:lorie,fields:['identity','album','year','genre','identifiers','artwork']},{
  recording:async t=>matchVerificationRecording({count:1,recordings:[lorieRecording]},t),
  cover:async t=>{calls.push(t.releaseMbid);return {url:'/api/music/resources/recette.jpg',source:'Cover Art Archive'};},
  metadata:()=>{throw Error('La source MusicBrainz suffit');}
 });
 assert.equal(result.identity.status,'verified');
 assert.deepEqual(result.album.fill,{album:'Tendrement',albumArtist:'Lorie',releaseYear:2002,releaseType:'album',releaseMbid:originalId});
 assert.equal(result.identifiers.fill.recordingMbid,lorieId);assert.equal(result.identifiers.fill.durationSeconds,200);
 assert.equal(result.year.status,'review');assert.equal(result.year.value,2002);
 assert.deepEqual(result.genre.fill.genreLabels,['europop']);
 assert.equal(result.artwork.status,'verified');assert.deepEqual(calls,[originalId]);
});
test('Suffixe radio edit : toléré seulement avec ISRC concordant ; une autre version reste distincte',()=>{
 const radio={...lorieRecording,title:'À 20 ans (radio edit)'};
 const find=(r,t)=>matchVerificationRecording({count:1,recordings:[r]},t);
 assert.equal(find(radio,lorie).versionType,'radio');
 assert.equal(find(radio,{...lorie,isrc:null}),null);
 assert.equal(find(radio,{...lorie,isrc:'FRABC2600002'}),null);
 assert.equal(find({...radio,title:'À 20 ans (remix)'},lorie),null);
 assert.equal(find(radio,{...lorie,versionType:'live'}),null);
});
test('Une édition ambiguë ou une pochette protégée ne reçoit pas de remplacement automatique',async()=>{
 const r={...lorieRecording,releases:[edition(originalId,'Tendrement','2002-09','FR'),edition('1d31a010-93a6-4332-bea8-473549c75f18','Tendrement','2002-09','FR')]};
 assert.equal(matchVerificationRecording({count:1,recordings:[r]},lorie).releaseMbid,null);
 const found=matchVerificationRecording({count:1,recordings:[lorieRecording]},lorie);
 const result=await inspectVerification({track:{...lorie,album:'Mon album',artwork:'https://example.test/manual.jpg',protectedFields:['artwork']},fields:['album','identifiers']},{recording:async()=>found,metadata:async()=>({})});
 assert.equal(result.album.status,'review');assert.equal(result.artwork,undefined);
});
test('Deezer complète les métadonnées de l’édition lorsque MusicBrainz ne trouve rien',async()=>{
 const m={providerId:'123',album:'Tendrement',albumArtist:'Lorie',releaseYear:2002,releaseType:'album',genreLabels:['Pop'],isrc:lorie.isrc,versionType:'radio',durationSeconds:200};
 const r=await inspectVerification({track:lorie,fields:['album','genre','identifiers']},{recording:async()=>null,metadata:async()=>m});
 assert.equal(r.album.fill.albumArtist,'Lorie');assert.equal(r.album.fill.releaseYear,2002);
 assert.equal(r.identifiers.fill.versionType,'radio');assert.equal(r.identifiers.fill.durationSeconds,200);
});
test('Remaster et radio edit sont équivalents au studio avec ISRC concordant ; live reste distinct',async()=>{
 const {musicBrainzMatch}=await import('../local/music-assistant.mjs');
 const {enrichmentProposal}=await import('../src/deezer-enrichment.js');
 const mb={count:1,recordings:[{id:'11111111-1111-1111-1111-111111111111',title:'Billie Jean (Remastered 2009)',isrcs:['USSM19902991','USSM18200001'],'first-release-date':'1982-11-30','artist-credit':[{name:'Michael Jackson',joinphrase:''}],releases:[]}]};
 assert.equal(musicBrainzMatch(mb,'ussm19902991','Billie Jean','Michael Jackson'),1982);
 assert.equal(musicBrainzMatch(mb,'USSM19902991','Billie Jean (Radio Edit)','Michael Jackson'),1982);
 assert.equal(musicBrainzMatch(mb,'USSM19902991','Billie Jean (Live)','Michael Jackson'),0);
 assert.equal(matchVerificationRecording(mb,{title:'Billie Jean',artist:'Michael Jackson',isrc:'USSM19902991',versionType:'studio'})?.isrc,'USSM19902991');
 assert.equal(matchVerificationRecording(mb,{title:'Billie Jean',artist:'Michael Jackson',recordingMbid:'11111111-1111-1111-1111-111111111111',versionType:'studio'})?.isrc,'USSM19902991');
 const remasterProposal=enrichmentProposal({title:'Billie Jean',artist:'Michael Jackson',versionType:'studio'},{id:'1',title:'Billie Jean',artist:'Michael Jackson',versionType:'remaster',isrc:'USSM19902991',originalYear:1982});
 assert.equal(remasterProposal.warnings.length,0);
 assert.equal(remasterProposal.fields.find(f=>f.field==='isrc')?.selected,true);
 assert.equal(remasterProposal.fields.find(f=>f.field==='originalYear')?.selected,true);
 const liveProposal=enrichmentProposal({title:'Billie Jean',artist:'Michael Jackson',versionType:'studio'},{id:'2',title:'Billie Jean',artist:'Michael Jackson',versionType:'live',isrc:'USSM19902992',originalYear:1982});
 assert.ok(liveProposal.warnings.length>0);
});


test('MusicBrainz limité : Deezer propose la date de l’édition sans la valider comme date originale',async()=>{
 const error=Object.assign(new Error('MusicBrainz limité'),{retryAt:Date.now()+60000});
 let metadataCalls=0,yearCalls=0;
 const r=await inspectVerification({track:{...track,deezerId:'123'},fields:['year','identifiers']},{
  studioPipeline:true,policy:{high:90,probable:65},
  recording:async()=>{throw error;},year:async()=>{yearCalls++;throw error;},
  metadata:async()=>{metadataCalls++;return {providerId:'123',isrc:track.isrc,proposedYear:2005};}
 });
 assert.equal(r.year.status,'review');assert.equal(r.year.source,'Deezer');assert.equal(r.year.value,2005);assert.equal(r.year.fill,undefined);
 assert.equal(r.identifiers.status,'verified');assert.equal(metadataCalls,1);assert.equal(yearCalls,1);
});
