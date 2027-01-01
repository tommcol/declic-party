import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createMusicProviderSettings} from '../local/music-provider-settings.mjs';
test('Clés API locales : stockage persistant, statut sans secret, désactivation individuelle',()=>{
 const dir=mkdtempSync(join(tmpdir(),'declic-providers-'));
 try{
  const defaults={acoustid:'env-acoustid',tmdb:'env-tmdb'};
  let s=createMusicProviderSettings(dir,defaults);
  assert.deepEqual(s.status(),{acoustid:{configured:true,source:'serveur'},tmdb:{configured:true,source:'serveur'},omdb:{configured:false,source:null}});
  const result=s.save({acoustid:'fake-acoustid',tmdb:'fake.token'});
  assert.equal(JSON.stringify(result).includes('fake'),false);
  assert.equal(s.key('tmdb'),'fake.token');
  assert.throws(()=>s.save({tmdb:'invalid key',acoustid:'other'}));
  assert.throws(()=>s.save({unknown:'other'}));
  assert.equal(s.key('acoustid'),'fake-acoustid');
  s=createMusicProviderSettings(dir,defaults);
  assert.equal(s.key('acoustid'),'fake-acoustid');
  assert.equal(s.key('tmdb'),'fake.token');
  if(process.platform!=='win32')assert.equal(statSync(join(dir,'music-provider-settings.json')).mode&0o777,0o600);
  s.save({tmdb:''});
  s=createMusicProviderSettings(dir,defaults);
  assert.deepEqual(s.status().tmdb,{configured:false,source:'studio'});
  assert.equal(s.key('tmdb'),'');assert.equal(s.key('acoustid'),'fake-acoustid');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('API locale : autorisation, origine de la requête et persistance des clés',async()=>{
 const {buildLocal}=await import('../build.mjs');
 const {createLocalServer}=await import('../local/server.mjs');
 const {once}=await import('node:events');
 await buildLocal();
 const runtime=await import('../dist/local-worker.mjs');
 const dir=mkdtempSync(join(tmpdir(),'declic-providers-api-'));
 const app=createLocalServer({worker:runtime.default,PartyRoom:runtime.PartyRoom,MusicLibrary:runtime.MusicLibrary},dir);
 try{
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const origin='http://127.0.0.1:'+app.server.address().port;
  const url=origin+'/api/library/music-providers',authorization='Bearer '+'a'.repeat(64);
  const post=async(keys,headers={})=>fetch(url,{method:'POST',headers:{origin,authorization,'content-type':'application/json',...headers},body:JSON.stringify({keys})});
  assert.equal((await fetch(url)).status,403);
  assert.equal((await post({acoustid:'fake-acoustid'},{origin:'https://example.test'})).status,403);
  assert.equal((await post({tmdb:'bad key'})).status,400);
  const response=await post({acoustid:'fake-acoustid',tmdb:'fake.token',omdb:'fake-omdb'});
  assert.equal(response.status,200);assert.equal((await response.text()).includes('fake'),false);
  const status=await (await fetch(url,{headers:{authorization}})).json();
  assert.deepEqual(status,{acoustid:{configured:true,source:'studio'},tmdb:{configured:true,source:'studio'},omdb:{configured:true,source:'studio'}});
  assert.equal(createMusicProviderSettings(dir).key('tmdb'),'fake.token');
  assert.equal(createMusicProviderSettings(dir).key('omdb'),'fake-omdb');
  assert.equal((await post({tmdb:''})).status,200);
  assert.equal(createMusicProviderSettings(dir).key('tmdb'),'');
 }finally{await app.close();rmSync(dir,{recursive:true,force:true});}
});
