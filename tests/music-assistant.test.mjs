import test from 'node:test';
import assert from 'node:assert/strict';
import {musicTags,normalizeMusicProbe,validateMusicClassification} from '../local/music-assistant.mjs';
test('Métadonnées MP3 et classification limitée aux tags autorisés',()=>{
 assert.deepEqual(musicTags('Pop Rock'),['rock','pop']);
 assert.equal(normalizeMusicProbe({format:{tags:{title:'Test'}}}),null);
 const probe=normalizeMusicProbe({format:{duration:100,tags:{TITLE:'Titre',ARTIST:'Artiste',DATE:'2026',GENRE:'Pop'}},streams:[{codec_type:'audio'}]});
 assert.deepEqual(probe,{title:'Titre',artist:'Artiste',year:2026,playlists:['pop']});
 assert.deepEqual(validateMusicClassification([{index:0,tags:['rock','inconnu','fr','intl'],year:2020}],[{id:'a'}]),[{id:'a',tags:['rock'],year:2020}]);
 assert.throws(()=>validateMusicClassification([],[{id:'a'}]));
});
