import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('Catalogue actif : bascule non destructive intégré / personnalisé, persistance et protection soirée',async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-catalog-mode-'));
 let app,origin;
 const realFetch=globalThis.fetch;
 t.after(async()=>{globalThis.fetch=realFetch;await app?.close();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  origin='http://127.0.0.1:'+app.server.address().port;
 }
 const headers=(extra={})=>({Origin:origin,Authorization:'Bearer '+'b'.repeat(64),'Content-Type':'application/json',...extra});
 const request=async(path,data,method=data?'POST':'GET',status=200,extraHeaders={})=>{
  const response=await realFetch(origin+path,{method,headers:headers(extraHeaders),body:data?JSON.stringify(data):undefined});
  const text=await response.clone().text();
  assert.equal(response.status,status,text);
  return response.json();
 };
 const cover='https://e-cdn-images.dzcdn.net/images/cover/test-mode/250x250.jpg';
 globalThis.fetch=async(input,opts)=>{
  const url=new URL(input instanceof Request?input.url:input);
  if(url.hostname==='api.deezer.com'&&url.pathname==='/track/99001'){
   return Response.json({id:99001,title:'Titre Sain Test',artist:{name:'Artiste Sain Test'},album:{id:991,title:'Album Sain',cover_medium:cover},preview:'https://cdns-preview-a.dzcdn.net/sain.mp3',isrc:'FRZZZ2600099',release_date:'2022-03-01',duration:185});
  }
  if(url.hostname==='api.deezer.com'&&url.pathname==='/album/991'){
   return Response.json({id:991,artist:{name:'Artiste Sain Test'},genres:{data:[{name:'Pop'}]}});
  }
  if(url.hostname==='musicbrainz.org')return Response.json({count:0,recordings:[]});
  return realFetch(input,opts);
 };

 await boot();
 const initial=await request('/api/library');
 assert.equal(initial.catalogMode,'full');
 assert.ok(initial.fullCount>100);
 assert.equal(initial.customCount,0);
 assert.equal(initial.total,initial.fullCount);

 // Strict validation and Origin protection.
 await request('/api/library/settings',{catalogMode:'invalid'},'POST',400);
 await request('/api/library/settings',{catalogMode:'custom'},'POST',403,{Origin:'https://evil.example'});

 // Switch to clean custom catalog and verify persistence across restart.
 const switched=await request('/api/library/settings',{catalogMode:'custom'});
 assert.equal(switched.catalogMode,'custom');
 await app.close();app=null;await boot();

 const customEmpty=await request('/api/library');
 assert.equal(customEmpty.catalogMode,'custom');
 assert.equal(customEmpty.total,0);
 assert.equal(customEmpty.references,0);
 assert.equal(customEmpty.customCount,0);
 assert.equal(customEmpty.fullCount,initial.fullCount);
 const emptyList=await request('/api/library/tracks?catalog=1&playlist=mix&offset=0');
 assert.equal(emptyList.total,0);
 assert.deepEqual(emptyList.tracks,[]);

 // Import one track via discovery -> visible in custom catalog while seed tracks remain hidden.
 const added=await request('/api/library/discovery',{ids:['99001'],playlists:[]});
 assert.equal(added.results[0]?.status,'added');
 const customOne=await request('/api/library');
 assert.equal(customOne.catalogMode,'custom');
 assert.equal(customOne.customCount,1);
 assert.equal(customOne.total,1);
 assert.equal(customOne.references,1);
 assert.equal(customOne.fullCount,initial.fullCount+1);
 const listOne=await request('/api/library/tracks?catalog=1&playlist=mix&offset=0');
 assert.equal(listOne.total,1);
 assert.equal(listOne.tracks[0].title,'Titre Sain Test');

 // Switch back to full catalog -> every built-in track restored untouched plus imported track.
 await request('/api/library/settings',{catalogMode:'full'});
 const restored=await request('/api/library');
 assert.equal(restored.catalogMode,'full');
 assert.equal(restored.fullCount,initial.fullCount+1);
 assert.equal(restored.customCount,1);
 assert.equal(restored.total,initial.fullCount+1);

 // Active evening guard blocks catalog switching with 409.
 const {active}=await request('/api/evening',{expected:null,id:crypto.randomUUID()},'POST',200);
 await request('/api/evening',{code:active.code,client:crypto.randomUUID(),activity:true},'POST',200);
 await request('/api/library/settings',{catalogMode:'custom'},'POST',409);
 await request('/api/evening',{expected:active.code},'DELETE',200);
});
