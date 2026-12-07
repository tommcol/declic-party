import {mkdtemp, mkdir, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {musicTags,normalizeMusicProbe,validateMusicClassification,musicBrainzMatch,createMusicAssistant} from '../local/music-assistant.mjs';
test('Métadonnées MP3 et classification limitée aux tags autorisés',()=>{
 assert.deepEqual(musicTags('Pop Rock'),['rock','pop']);
 assert.equal(normalizeMusicProbe({format:{tags:{title:'Test'}}}),null);
 const probe=normalizeMusicProbe({format:{duration:100,tags:{TITLE:'Titre',ARTIST:'Artiste',DATE:'2026',GENRE:'Pop'}},streams:[{codec_type:'audio'}]});
 assert.deepEqual(probe,{title:'Titre',artist:'Artiste',year:2026,playlists:['pop']});
 assert.deepEqual(validateMusicClassification([{index:0,tags:['rock','inconnu','fr','intl'],year:2020}],[{id:'a'}]),[{id:'a',tags:['rock'],year:2020}]);
 assert.throws(()=>validateMusicClassification([],[{id:'a'}]));
});

test('MusicBrainz ne valide une année que sur un ISRC et une attribution exacts',()=>{
 const recording={title:'Chanson',isrcs:['FRABC2600001'],'artist-credit':[{name:'Artiste'}],'first-release-date':'2026-01-01'};
 assert.equal(musicBrainzMatch({count:1,recordings:[recording]},'FRABC2600001','Chanson','Artiste'),2026);
 assert.equal(musicBrainzMatch({count:1,recordings:[recording]},'FRABC2600001','Chanson','Autre'),0);
 assert.equal(musicBrainzMatch({count:2,recordings:[recording,{...recording,'first-release-date':'2025'}]},'FRABC2600001','Chanson','Artiste'),0);
});

test('Un MP3 local est indexé, associé à un identifiant persistant et lu sans déplacer le fichier',async t=>{
 try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});execFileSync('ffprobe',['-version'],{stdio:'ignore'});}
 catch{t.skip('FFmpeg non installé dans cet environnement');return;}
 const directory=await mkdtemp(join(tmpdir(),'declic-mp3-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const root=join(directory,'MP3'),state=join(directory,'state');
 await mkdir(root);
 const file=join(root,'exemple.mp3');
 execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','sine=frequency=440:duration=2','-metadata','title=Exemple','-metadata','artist=Artiste','-metadata','date=2026','-metadata','genre=Pop','-y',file]);
 const assistant=createMusicAssistant(state,{root});
 const scan=await assistant.scan();
 assert.equal(scan.tracks.length,1,JSON.stringify(scan.issues));assert.equal(scan.tracks[0].title,'Exemple');
 const id=scan.tracks[0].localId;
 assert.ok(assistant.hasAudio(id));assert.ok((await assistant.excerpt(id)).length>1000);
 assert.equal((await createMusicAssistant(state,{root}).scan()).tracks[0].localId,id);
 await assert.rejects(assistant.excerpt('inconnu'));
});
