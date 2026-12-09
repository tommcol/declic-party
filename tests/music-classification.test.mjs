
import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyGenreLabels,buildArtistGenreIndex,classifyMusicRecord} from '../src/music-classification.js';
test('Genres : sous-genres rattachés aux catégories existantes sans IA',()=>{
 assert.deepEqual(classifyGenreLabels(['Alternative rock','Synthpop']),['rock','pop']);
 assert.deepEqual(classifyGenreLabels('Hip-hop français'),['rapfr']);
 assert.deepEqual(classifyGenreLabels('Hip hop'),[]);
 assert.deepEqual(classifyGenreLabels('genre inédit'),[]);
});
test('Consensus éditorial : profil stable, données insuffisantes ou contradictoires',()=>{
 const index=buildArtistGenreIndex([
 ...Array.from({length:4},()=>({artist:'Artiste A',playlists:['rock','fr']})),
 {artist:'Artiste A',playlists:['pop']},
 {artist:'Artiste B',playlists:['rock']},
 {artist:'Artiste C',playlists:['rock']},{artist:'Artiste C',playlists:['pop']},{artist:'Artiste C',playlists:['dance']}
 ]);
 assert.deepEqual(classifyMusicRecord({artist:'Artiste A'},index),{tags:['rock'],source:'artist-consensus',review:false});
 assert.deepEqual(classifyMusicRecord({artist:'Artiste A',genreLabels:['Reggae']},index),{tags:['reggae'],source:'genre',review:false});
 assert.equal(classifyMusicRecord({artist:'Artiste B'},index).review,true);
 assert.equal(classifyMusicRecord({artist:'Artiste C'},index).review,true);
 assert.equal(classifyMusicRecord({artist:'Inconnu'},index).review,true);
});
