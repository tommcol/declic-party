import {mkdtemp, mkdir, rm, copyFile} from 'node:fs/promises';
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
 catch{if(process.env.CI)throw Error('FFmpeg obligatoire dans les tests CI');t.skip('FFmpeg non installé dans cet environnement');return;}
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

test('Music Studio : même MP3 sur deux ordinateurs, export, import, lecture et historique',async t=>{
 try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});execFileSync('ffprobe',['-version'],{stdio:'ignore'});}
 catch{if(process.env.CI)throw Error('FFmpeg obligatoire dans les tests CI');t.skip('FFmpeg non installé');return;}
 const dir=await mkdtemp(join(tmpdir(),'declic-studio-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const root=join(dir,'source'),dest=join(dir,'receiver'),sourceState=join(dir,'source-state'),destState=join(dir,'receiver-state');
 await mkdir(root);await mkdir(dest);
 const path=join(root,'exemple.mp3');
 execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','sine=frequency=440:duration=65','-metadata','title=Exemple','-metadata','artist=Artiste','-y',path]);
 await copyFile(path,join(dest,'nom différent.mp3'));
 const share=join(dir,'share');await mkdir(share);
 const source=createMusicAssistant(sourceState,{root,share});
 const scan=await source.scan();
 assert.equal(scan.tracks.length,1);
 const result=await source.studio('analyze',{offset:0});
 assert.equal(result.error,null);
 assert.equal((await source.studio('status')).analyzed,1);
 const bundle=await source.studio('export');
 assert.ok(bundle.tracks[0].candidates.length>1);
 const receiver=createMusicAssistant(destState,{root:dest,share});
 const received=await receiver.scan(),localId=received.tracks[0].localId;
 assert.notEqual(localId,scan.tracks[0].localId);
 assert.equal((await receiver.studio('status')).analyzed,0);
 assert.equal((await source.studio('sync-publish')).published,1);
 assert.equal((await receiver.studio('sync-receive')).imported,1);
 assert.equal((await receiver.studio('sync-receive')).unchanged,true);
 await receiver.studio('import',{bundle});
 assert.equal((await receiver.studio('status')).analyzed,1);
 const request={difficulty:'balanced',questions:[{id:'question-1',localId}]};
 const {choices:[first]}=await receiver.studio('select',request);
 assert.ok((await receiver.excerpt(localId,first.start)).length>1000);
 await receiver.studio('heard',{id:'question-1',localId,start:first.start});
 await receiver.studio('heard',{id:'question-1',localId,start:first.start});
 const restarted=createMusicAssistant(destState,{root:dest});
 assert.equal((await restarted.studio('list')).tracks[0].heard,1);
 const {choices:[second]}=await restarted.studio('select',{...request,questions:[{id:'question-2',localId}]});
 assert.notEqual(first.start,second.start);
 await assert.rejects(restarted.excerpt(localId,999));
 assert.equal((await source.studio('analyze',{offset:0})).skipped,true);
 await source.studio('folder-save',{kind:'root',path:dest});
 const moved=await source.scan();
 assert.ok(source.sameAudio(scan.tracks[0].localId,moved.tracks[0].localId));
 assert.equal(source.hasAudio(scan.tracks[0].localId),false);
 assert.equal((await source.studio('status')).analyzed,1);
});

test('folder chooser persists local settings and rejects invalid paths',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-folders-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const root=join(dir,'MP3'),share=join(dir,'Shared'),state=join(dir,'state');await mkdir(root);await mkdir(share);
 const assistant=createMusicAssistant(state);
 const browse=await assistant.studio('folder-browse',{path:dir});
 assert.ok(browse.entries.some(row=>row.name==='MP3'));
 await assert.rejects(assistant.studio('folder-save',{kind:'root',path:'relative'}));
 await assistant.studio('folder-save',{kind:'root',path:root});
 await assistant.studio('folder-save',{kind:'share',path:share});
 const restored=createMusicAssistant(state);
 assert.deepEqual(await restored.studio('folder-settings'),{root,share});
 assert.equal((await restored.studio('status')).configured,true);
 assert.equal((await restored.studio('status')).shareConfigured,true);
});
