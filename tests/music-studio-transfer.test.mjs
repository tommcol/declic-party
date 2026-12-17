import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {copyFile, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('Music Studio transfère les analyses entre deux serveurs et sert un extrait après redémarrage', {timeout:30000}, async t=>{
 try{
  for(const tool of ['ffmpeg','ffprobe'])execFileSync(tool,['-version'],{stdio:'ignore'});
 }catch(error){
  if(process.env.CI)throw error;
  t.skip('FFmpeg et FFprobe sont nécessaires');
  return;
 }
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const root=await mkdtemp(join(tmpdir(),'declic-studio-transfer-'));
 const servers=new Set();
 t.after(async()=>{
  await Promise.all([...servers].map(app=>app.close()));
  await rm(root,{recursive:true,force:true});
 });
 async function start(state){
  const app=createLocalServer({worker,PartyRoom,MusicLibrary},state);
  servers.add(app);
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const origin='http://127.0.0.1:'+app.server.address().port;
  const authorization='Bearer '+'a'.repeat(64);
  async function studio(action,data,expected=200){
   const path='/api/library/music-studio';
   const response=data===undefined
    ?await fetch(origin+path+'?action='+action,{headers:{authorization}})
    :await fetch(origin+path,{method:'POST',headers:{authorization,origin,'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
   const body=await response.json();
   assert.equal(response.status,expected,JSON.stringify(body));
   return body;
  }
  return {app,origin,studio};
 }
 const sourceFiles=join(root,'preparation'),destinationFiles=join(root,'diffusion');
 const shared=join(root,'partage'),sourceState=join(root,'source-state'),destinationState=join(root,'destination-state');
 await Promise.all([sourceFiles,destinationFiles,shared].map(folder=>mkdir(folder)));
 const input=join(sourceFiles,'source.mp3');
 execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','sine=frequency=440:duration=66',
  '-metadata','title=Extrait de recette','-metadata','artist=Déclic Test','-y',input]);
 const original=await readFile(input);
 const destinationFile=join(destinationFiles,'copie renommée.mp3');
 await copyFile(input,destinationFile);
 const [source,destination]=await Promise.all([start(sourceState),start(destinationState)]);
 for(const [server,folder] of [[source,sourceFiles],[destination,destinationFiles]]){
  await server.studio('folder-save',{kind:'root',path:folder});
  await server.studio('folder-save',{kind:'share',path:shared});
  assert.equal((await server.studio('index',{offset:0})).total,1);
 }
 const analyzed=await source.studio('analyze',{offset:0});
 assert.equal(analyzed.error,null);
 const bundle=await source.studio('export');
 assert.equal(bundle.tracks.length,1);
 assert.ok(bundle.tracks[0].profile);
 for(const privateValue of [root,'source.mp3','Extrait de recette','Déclic Test']){
  assert.ok(!JSON.stringify(bundle).includes(privateValue));
 }
 const sourceTrack=(await source.studio('list')).tracks[0];
 assert.ok(sourceTrack.analysis.detail.waveform.length>0);
 const custom={kind:'custom',start:5,duration:3};
 await source.studio('clip-review',{localId:sourceTrack.id,clip:custom,decision:'manual'});
 await source.studio('section-review',{localId:sourceTrack.id,section:{label:'intro',start:0,end:12},decision:'save'});
 const destinationTrack=(await destination.studio('list')).tracks[0];
 assert.notEqual(sourceTrack.id,destinationTrack.id);
 const question={id:'recette-extrait-1',localId:destinationTrack.id,target:'title'};
 const selection={difficulty:'balanced',input:'qcm',questions:[question]};
 assert.deepEqual((await destination.studio('select',selection)).choices,[]);
 assert.equal((await source.studio('sync-publish',{})).published,1);
 assert.equal((await destination.studio('sync-receive',{})).imported,1);
 assert.equal((await destination.studio('import',{bundle})).total,1);
 assert.equal((await destination.studio('sync-receive',{})).unchanged,true);
 const detail=(await destination.studio('list')).tracks[0].analysis.detail;
 assert.deepEqual(detail.manual,[custom]);assert.equal(detail.sections[0].label,'intro');
 assert.equal((await fetch(destination.origin+'/api/music/local/'+question.localId+'/5/3')).status,200);
 assert.equal((await fetch(destination.origin+'/api/music/local/'+question.localId+'/65/3')).status,404);
 const {choices:[first]}=await destination.studio('select',selection);
 assert.ok(bundle.tracks[0].candidates.some(candidate=>candidate.start===first.start));
 await destination.studio('heard',{...question,start:first.start});
 await destination.app.close();
 servers.delete(destination.app);
 const restarted=await start(destinationState);
 assert.equal((await restarted.studio('status')).analyzed,1);
 const {choices:[second]}=await restarted.studio('select',{...selection,questions:[{...question,id:'recette-extrait-2'}]});
 assert.notEqual(second.start,first.start);
 const response=await fetch(restarted.origin+'/api/music/local/'+question.localId+'/'+second.start);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('content-type'),'audio/mpeg');
 const bytes=Buffer.from(await response.arrayBuffer());
 const excerpt=join(root,'extrait.mp3');
 await writeFile(excerpt,bytes);
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries',
  'stream=codec_name:format=duration','-of','json',excerpt],{encoding:'utf8'}));
 assert.equal(probe.streams[0].codec_name,'mp3');
 assert.ok(Math.abs(Number(probe.format.duration)-30)<.1);
 execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',excerpt,'-f','null','-']);
 assert.deepEqual(await readFile(input),original);
 assert.deepEqual(await readFile(destinationFile),original);
 assert.equal((await fetch(restarted.origin+'/api/music/local/'+question.localId+'/999')).status,404);
});

