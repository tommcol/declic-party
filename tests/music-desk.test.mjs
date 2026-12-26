import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readiness} from '../public/music-desk.js';
import {createMusicAssistant} from '../local/music-assistant.mjs';

const song={title:'Essai',artist:'Studio',year:1990,artwork:'cover.jpg',localFile:true};
test('Studio : une ressource de jeu manquante prime sur le karaoké',()=>{
 assert.equal(readiness({...song,year:0,localFile:false},true,'missing',true)[0],3);
 assert.equal(readiness(song,false,'available',false)[0],3);
 assert.equal(readiness({...song,playlists:['films']},true,'missing',false)[0],3);
 assert.equal(readiness({...song,localFile:false},true,'na',false)[0],2);
 assert.equal(readiness(song,true,'missing',false)[0],2);
 assert.equal(readiness(song,true,'available',true)[0],2);
 assert.equal(readiness(song,true,'available',false)[0],1);
});
test('Import local : rejet, reprise et conservation des titres précédents',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'studio-import-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const app=createMusicAssistant(dir);
 await assert.rejects(app.uploadTrack('!'));
 if(['ffmpeg','ffprobe'].some(binary=>spawnSync(binary,['-version']).status!==0))return t.skip('FFmpeg absent');
 await assert.rejects(app.uploadTrack(Buffer.from('invalid').toString('base64')));
 const audio=title=>spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc','-t','2','-metadata','artist=Studio','-metadata','title='+title,'-f','mp3','pipe:1']).stdout.toString('base64');
 const a=await app.uploadTrack(audio('Premier'));
 const b=await app.uploadTrack(audio('Second'));
 assert.equal(a.title,'Premier');
 assert.notEqual(a.localId,b.localId);
 assert.equal((await app.uploadTrack(audio('Premier'))).localId,a.localId);
 const restored=createMusicAssistant(dir);
 assert.ok(restored.hasAudio(a.localId));
 assert.ok(restored.hasAudio(b.localId));
});
