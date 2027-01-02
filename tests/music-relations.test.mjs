import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedPerformances} from '../local/music-assistant.mjs';
import {knownCoverRelations} from '../public/catalog.js';
const recording=(id,title,artist)=>({id:id+'0000000-0000-0000-0000-000000000000',title,'artist-credit':[{name:artist}]});
test('Catalogue Reprises : recherche dans les deux sens et adaptation avec un autre titre',()=>{
 assert.ok(knownCoverRelations('Désenchantée','Mylène Farmer').some(r=>r.artist==='Kate Ryan'&&r.kind==='cover'));
 assert.ok(knownCoverRelations('Désenchantée','Kate Ryan').some(r=>r.artist==='Mylène Farmer'&&r.kind==='original'));
 assert.ok(knownCoverRelations('The King Is Dead','Tony Cole').some(r=>r.title==='Gabrielle'));
 assert.deepEqual(knownCoverRelations('Désenchantée','Artiste inconnu'),[]);
});
test('MusicBrainz : seules les performances documentées sont proposées, sans deviner le premier interprète',()=>{
 const source=recording('1','Titre','Interprète A'),original=recording('2','Autre titre','Interprète B'),cover=recording('3','Titre','Interprète C'),live=recording('4','Titre','Interprète D');
 const result=linkedPerformances({id:'work',title:'Composition',relations:[{type:'performance',recording:source,attributes:['cover']},{type:'performance',recording:original,attributes:[]},{type:'performance',recording:cover,attributes:['cover']},{type:'performance',recording:live,attributes:['live']}]},source,{attributes:['cover']});
 assert.equal(result.sourceIsCover,true);
 assert.deepEqual(result.versions.map(r=>[r.artist,r.kind]),[['Interprète C','cover'],['Interprète B','related']]);
});

test('Preuve du sens : un seul enregistrement non marqué reprise et source concordante des deux côtés',()=>{
 const original=recording('1','Titre fictif','Artiste initial'),cover=recording('2','Titre fictif','Autre artiste');
 const relation=(r,attributes)=>({type:'performance',recording:r,attributes});
 const source={type:'performance',attributes:['cover']};
 const works={id:'work',relations:[relation(original,[]),relation(cover,['cover'])]};
 const result=linkedPerformances(works,cover,source);
 assert.equal(result.directionProof.originalRecordingId,original.id);
 assert.equal(result.eligibleRecordingCount,1);
 const hidden=recording('3','Titre fictif','Artiste initial');
 const ambiguous=linkedPerformances({...works,relations:[...works.relations,relation(hidden,[])]},cover,source);
 assert.equal(ambiguous.directionProof,undefined);
 assert.equal(ambiguous.eligibleRecordingCount,2);
 assert.equal(linkedPerformances(works,cover,{type:'performance',attributes:[]}).directionProof,undefined);
 const otherCover=recording('4','Titre fictif','Autre artiste');
 const multiple=linkedPerformances({...works,relations:[...works.relations,relation(otherCover,['cover'])]},original,{type:'performance',attributes:[]});
 assert.equal(multiple.eligibleRecordingCount,2);assert.equal(multiple.directionProof.coverRecordingId,undefined);
});
