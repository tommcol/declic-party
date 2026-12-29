import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('Import Deezer : snapshot, sélection, reprise persistante, versions, ordre et mise à jour additive',async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-deezer-'));
 let app,origin;
 const realFetch=globalThis.fetch;
 t.after(async()=>{globalThis.fetch=realFetch;await app?.close();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  origin='http://127.0.0.1:'+app.server.address().port;
 }
 const request=async(path,data,status=200)=>{
  const response=await realFetch(origin+'/api/library'+path,{method:data?'POST':'GET',headers:{Origin:origin,Authorization:'Bearer '+'a'.repeat(64),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  assert.equal(response.status,status,await response.clone().text());return response.json();
 };
 const action=(action,data={},status=200)=>request('/deezer-import',{action,...data},status);
 const cover='https://e-cdn-images.dzcdn.net/images/cover/test/250x250.jpg';
 const track=(id,title,artist='Artiste fictif du chantier',extra={})=>({id,title,artist:{name:artist},album:{id:345,title:'Album commun',cover_medium:cover},preview:'https://cdns-preview-a.dzcdn.net/test.mp3',...extra});
 const a=track(81001,'Zulu (Live)',undefined,{isrc:'FRABC2600001'});
 const b=track(81002,'Même nom',undefined,{isrc:'FRABC2600002'});
 const c=track(81003,'Même nom',undefined,{isrc:'FRABC2600003'});
 const d=track(81004,'À écarter');
 const e=track(81005,'Alpha');
 const f=track(81006,'Nouveau après mise à jour');
 const byId=new Map([a,b,c,d,e,f].map(row=>[String(row.id),row]));
 let remote=[a,b,c,d,e,a],trackCalls=0,albumCalls=0,playlistReads=0,fail=false;
 globalThis.fetch=async (input,opts)=>{
  const url=new URL(input instanceof Request?input.url:input);
  if(url.hostname==='musicbrainz.org')return Response.json({count:0,recordings:[]});
  if(url.hostname==='deezer.page.link')return new Response(null,{status:302,headers:{location:'https://www.deezer.com/fr/playlist/99'}});
  if(url.hostname!=='api.deezer.com')return realFetch(input,opts);
  if(url.pathname==='/playlist/99'){playlistReads++;return Response.json({id:99,title:'Playlist test',picture_medium:cover});}
  if(url.pathname==='/playlist/99/tracks'){const index=Number(url.searchParams.get('index'));return Response.json({total:remote.length,data:remote.slice(index,index+3),next:index+3<remote.length?'next':undefined});}
  if(url.pathname==='/album/345'){albumCalls++;return Response.json({id:345,artist:{name:'Artiste album'},genres:{data:[{name:'Alternative Rock'}]}});}
  const id=url.pathname.split('/').pop();
  if(byId.has(id)){trackCalls++;if(fail&&id==='81006')return new Response(null,{status:429});return Response.json({...byId.get(id),release_date:'2020-05-01',duration:180});}
  throw Error('Appel fournisseur inattendu : '+url.pathname);
 };
 await boot();
 const before=(await request('')).total;
 await action('prepare',{id:'https://example.org/playlist/99'},502);
 const draft=await action('prepare',{id:'https://deezer.page.link/test'});
 assert.equal(draft.stage,'preview');assert.equal(draft.report.image,cover);assert.equal(draft.report.rows.length,6);
 assert.equal((await request('')).total,before);
 await action('start',{jobId:draft.id,skipped:['999']},409);
 let job=await action('start',{jobId:draft.id,skipped:['81004']});
 assert.equal(job.total,4);
 job=await action('step',{jobId:job.id});assert.equal(job.cursor,3);assert.equal(job.stage,'enrich');
 assert.equal((await request('')).total,before);
 await app.close();app=null;await boot();
 const restored=(await action('status')).job;assert.equal(restored.cursor,3);
 job=await action('step',{jobId:restored.id});assert.equal(job.stage,'done');assert.equal(job.report.added,4);
 assert.equal(job.report.userSkipped,1);assert.equal(job.report.previews,4);assert.equal(job.report.artworks,4);
 assert.equal(trackCalls,4);assert.equal(albumCalls,1);assert.equal(playlistReads,1);
 const id=job.report.playlistId;
 let list=await request('/tracks?sort=source&playlist='+id);
 assert.deepEqual(list.tracks.map(row=>row.deezerId),['81001','81002','81003','81005']);
 assert.equal(list.tracks[0].versionType,'live');assert.equal(list.tracks[0].releaseYear,2020);assert.equal(list.tracks[0].year,null);
 assert.ok(list.tracks.every(row=>row.playlists.includes('rock')&&row.albumResourceId==='dz:345'));
 assert.equal((await request('/tracks?playlist=live&q=Zulu')).total,1);
 assert.equal((await request('/candidates?playlist='+id)).tracks.length,4);
 assert.equal((await request('/tracks?playlist=mix&q=À+écarter')).total,0);
 await action('rename',{id:'99',name:'Ma playlist'});
 // Removing a title from the source never deletes any existing local membership.
 remote=[b,f];fail=true;
 const draft2=await action('prepare',{id:'https://www.deezer.com/fr/playlist/99'});
 job=await action('start',{jobId:draft2.id,skipped:[]});job=await action('step',{jobId:job.id});
 assert.equal(job.stage,'done');assert.equal(job.report.playlistId,id);assert.equal(job.report.name,'Ma playlist');
 assert.equal(job.report.pending,1);assert.equal(trackCalls,5);
 list=await request('/tracks?sort=source&playlist='+id);assert.equal(list.total,5);
 assert.equal((await request('')).total,before+5);
 assert.equal((await request('')).deezerSources.find(s=>s.sourceId==='99').name,'Ma playlist');
 assert.equal((await request('/tracks?playlist=mix&review=genre&q=Nouveau+après')).total,1);
 await action('undo');assert.equal((await request('/tracks?playlist='+id)).total,4);

 const missing=track(81007,'Réparation','test',{preview:null});
 remote=[missing];
 const draft3=await action('prepare',{id:'99'});
 await action('commit-simple',{jobId:draft3.id,skipped:[]});
 byId.set('81007',track(81007,'Réparation','test',{isrc:'FRABC2600007'}));
 async function repair(){
  const preview=await action('prepare',{id:'99'});
  await action('start',{jobId:preview.id,skipped:[]});
  return (await action('step',{jobId:preview.id})).report;
 }
 const fixed=await repair();
 assert.equal(fixed.added,0);assert.equal(fixed.repaired,1);
 assert.equal(fixed.recoveredAudio,1);assert.equal(fixed.recoveredIsrc,1);
 const restoredTrack=(await request('/tracks?playlist=mix&q=Réparation')).tracks.find(t=>t.artist==='test');
 assert.equal(restoredTrack.isrc,'FRABC2600007');assert.ok(restoredTrack.preview);
 assert.equal((await repair()).repaired,0);
});
