import test from 'node:test';
import assert from 'node:assert/strict';
import {deezerDiscovery} from '../src/catalog.js';

test('La découverte par lien Deezer utilise la référence exacte et non la recherche par mots-clés',async t=>{
 const previous=globalThis.fetch;
 t.after(()=>{globalThis.fetch=previous;});
 const urls=[];
 globalThis.fetch=async input=>{
  const url=new URL(input);urls.push(url.href);
  assert.equal(url.hostname,'api.deezer.com');assert.equal(url.pathname,'/track/123');
  return Response.json({id:123,title:'Titre test',artist:{name:'Artiste'},album:{id:45,title:'Album'},release_date:'2000-01-01',isrc:'FRABC0000001'});
 };
 const result=await deezerDiscovery('https://www.deezer.com/fr/track/123','link',0);
 assert.equal(result.total,1);assert.equal(result.next,null);assert.equal(result.songs[0].providerId,'123');assert.equal(result.songs[0].title,'Titre test');
 assert.ok(urls.length>0);
 await assert.rejects(deezerDiscovery('https://example.com/track/123','link',0),/non reconnu/);
});
