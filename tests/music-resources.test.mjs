import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
import {albumIdentity,createMusicResources,downloadMusicImage} from '../local/music-resources.mjs';

const image=(codec,size='360x480')=>execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=blue:s='+size,'-frames:v','1','-threads','1','-c:v',codec,'-f','image2pipe','pipe:1']);

test('Identité d’édition : éditions distinctes, titre seul et année de la chanson exclus',()=>{
 const base={album:'Recommence-moi',albumArtist:'Santa',releaseYear:2024,releaseType:'album',year:1994};
 assert.equal(albumIdentity(base),albumIdentity({...base,year:2019}));
 assert.notEqual(albumIdentity(base),albumIdentity({...base,releaseType:'deluxe'}));
 assert.notEqual(albumIdentity(base),albumIdentity({...base,albumArtist:'Autre artiste'}));
 assert.equal(albumIdentity({album:base.album,artist:'Santa',year:2024}),null);
 assert.notEqual(albumIdentity({deezerAlbumId:'123'}),albumIdentity({deezerAlbumId:'124'}));
});

test('JPEG, PNG et WebP décodés et dédupliqués. Rejet des images corrompues et URL internes',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'declic-image-'));
 t.after(()=>rm(folder,{recursive:true,force:true}));
 const service=createMusicResources(folder),png=image('png');
 const [first,duplicate]=await Promise.all([service.prepare(png),service.prepare(png)]);
 assert.equal(first,duplicate);
 assert.equal((await readdir(join(folder,'music-resources'))).length,2);
 for(const codec of ['mjpeg','libwebp'])assert.ok(service.has(await service.prepare(image(codec))));
 const jpeg=await service.read(first);
 assert.equal(jpeg.subarray(0,3).toString('hex'),'ffd8ff');
 const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height','-of','json','-i','pipe:0'],{input:jpeg}));
 assert.equal(metadata.streams[0].width/metadata.streams[0].height,0.75);
 await assert.rejects(service.prepare(Buffer.from('89504e470d0a1a0a','hex')),/corrompue|illisible/);
 await assert.rejects(service.prepare(Buffer.from('<svg></svg>')),/JPEG/);
 for(const address of ['http://example.org','https://127.0.0.1/','https://169.254.169.254/','https://192.168.1.1/','https://[::1]/','file:///etc/passwd','https://user:password@example.org/']){
  await assert.rejects(downloadMusicImage(address));
 }
 assert.equal(service.has('/api/music/resources/../../music-resources'),false);
});

test('Serveur Node : éditions, futurs imports, affiches distinctes, corrections et redémarrage',async t=>{
 await buildLocal();
 const runtime=await import('../dist/local-worker.mjs');
 const folder=await mkdtemp(join(tmpdir(),'declic-resources-'));
 const route='/api/library/music-resources',credential='c'.repeat(64);
 const owner=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(credential))).toString('hex');
 let app,origin;
 t.after(async()=>{await app?.close();await rm(folder,{recursive:true,force:true});});
 async function boot(){
  app=createLocalServer({...runtime,worker:runtime.default},folder);
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  origin='http://127.0.0.1:'+app.server.address().port;
 }
 const request=async(path,data,expected=200,headers={})=>{
  const response=await fetch(origin+path,{method:data?'POST':'GET',headers:{origin,authorization:'Bearer '+credential,'Content-Type':'application/json',...headers},body:data?JSON.stringify(data):undefined});
  assert.equal(response.status,expected,await response.clone().text());return response.json();
 };
 const song=(number,albumId)=>({providerId:String(number),albumId,title:'Titre '+number,artist:'Artiste chantier test',album:'Mon édition',hasPreview:true});
 await boot();
 await request(route,undefined,403,{authorization:''});
 await request(route,{action:'save'},403,{origin:'https://example.org'});
 const originalFetch=globalThis.fetch;
 let searches=0;
 globalThis.fetch=(url,options)=>{
  if(String(url).startsWith('https://api.deezer.com/track/')){searches++;return Promise.resolve(Response.json({error:{code:800}}));}
  return originalFetch(url,options);
 };
 t.after(()=>{globalThis.fetch=originalFetch;});
 const {openStorage}=await import('../local/storage.mjs');
 const storage=openStorage(folder,()=>{});
 t.after(()=>storage.close());
 const insert=songs=>storage.library(owner,true,state=>new runtime.MusicLibrary({storage:state},{DECLIC_LOCAL:'true'}).importDiscoveredTracks(songs));
 insert([song(1234,'2468'),song(1235,'2468'),song(1236,'2469')]);
 let result=await request(route);
 const first=result.records.find(item=>item.id==='dz:2468'),second=result.records.find(item=>item.id==='dz:2469');
 assert.equal(first.tracks.length,2);
 assert.equal(second.tracks.length,1);
 assert.ok(result.issues.unidentified.length>1000);
 assert.equal(result.issues.albumMissing.find(item=>item.id===first.id).affected,2);
 const imageUpload=async(codec,size)=>{
  const body={action:'upload',bytes:image(codec,size).toString('base64')};
  return (await request(route,body)).image;
 };
 const common=await imageUpload('png','720x720'),specific=await imageUpload('libwebp','360x360');
 assert.equal((await fetch(origin+common)).headers.get('content-type'),'image/jpeg');
 await request(route,{action:'image',id:first.id,revision:result.revision,image:common});
 const trackId=first.tracks[0].id,card=()=>request('/api/library/track-card?id='+encodeURIComponent(trackId));
 const initial=await card();
 assert.equal(initial.track.artwork,common);
 await request(route,{action:'track-image',id:trackId,revision:initial.revision,image:specific});
 assert.equal((await card()).track.artwork,specific);
 const addition=insert([song(1237,'2468')]).results[0];
 assert.equal(addition.status,'added');
 result=await request(route);
 assert.equal(result.records.find(item=>item.id===first.id).tracks.length,3);
 const newTrack=result.records.find(item=>item.id===first.id).tracks.find(track=>track.id!==trackId&&track.title==='Titre 1237');
 assert.equal((await request('/api/library/track-card?id='+encodeURIComponent(newTrack.id))).track.artwork,common);
 await request(route,{action:'search',id:first.id},409);
 const missed=await request(route,{action:'search',id:second.id,force:false});
 assert.equal(missed.status,'missing');
 assert.equal(searches,1);
 result=await request(route);
 const cached=await request(route,{action:'search',id:second.id});
 assert.ok(cached.cached);
 assert.equal(searches,1);
 const film=await request(route,{action:'save',kind:'work',title:'Le Roi Lion',year:1994,type:'film',revision:result.revision});
 const remake=await request(route,{action:'save',kind:'work',title:'Le Roi Lion',year:2019,type:'film',revision:film.revision});
 const series=await request(route,{action:'save',kind:'work',title:'Série test',year:2001,type:'series',revision:remake.revision});
 assert.notEqual(film.id,remake.id);
 const poster=await imageUpload('png','360x480');
 const updated=await request(route,{action:'image',id:film.id,image:poster,revision:series.revision});
 const linked=await request(route,{action:'link',kind:'work',trackId,ids:[film.id,remake.id],primaryWork:remake.id,revision:updated.revision});
 assert.deepEqual((await card()).track.workResourceIds,[film.id,remake.id]);
 assert.equal((await card()).track.primaryWork,remake.id);
 assert.equal((await request(route)).records.find(row=>row.id===film.id).image,poster);
 const linkedAgain=await request(route,{action:'link',kind:'work',trackId:newTrack.id,ids:[film.id],primaryWork:film.id,revision:linked.revision});
 const secondCard=await request('/api/library/track-card?id='+encodeURIComponent(newTrack.id));
 assert.equal(secondCard.track.workPoster,poster);
 assert.equal((await request(route)).records.find(row=>row.id===film.id).tracks.length,2);
 const undoSecond=await request(route,{action:'restore',revision:linkedAgain.revision});
 const undoFirst=await request(route,{action:'restore',revision:undoSecond.revision});
 assert.deepEqual((await card()).track.workResourceIds,[]);
 const refused=await request(route,{action:'merge',id:first.id,from:second.id,revision:undoFirst.revision},409);
 assert.match(refused.error,/Confirmez/);
 const merged=await request(route,{action:'merge',id:first.id,from:second.id,revision:undoFirst.revision,confirm:true});
 assert.equal((await request(route)).records.find(row=>row.id===first.id).tracks.length,4);
 await request(route,{action:'restore',revision:merged.revision});
 assert.equal((await request(route)).records.find(row=>row.id===first.id).tracks.length,3);
 await app.close();app=null;
 await boot();
 assert.ok((await request(route,{action:'search',id:second.id})).cached);
 assert.equal(searches,1);
 assert.equal((await card()).track.artwork,specific);
 assert.equal((await request(route)).records.find(row=>row.id===film.id).image,poster);
});
