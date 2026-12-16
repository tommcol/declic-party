import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('API locale : découverte, cache, refus, import volontaire, playlists et autorisation',async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'declic-smart-api-'));
 const app=createLocalServer({worker,PartyRoom,MusicLibrary},dir);
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port,originalFetch=globalThis.fetch;
 let searches=0,charts=0;
 const provider={id:987654321,artist:{name:'Artiste chantier test'},title:'Nouveauté du test',album:{id:123,title:'Album test'},rank:900001,release_date:'1985-01-01',preview:'https://cdns-preview.dzcdn.net/test.mp3',isrc:'FRABC8500001'};
 globalThis.fetch=async (input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.hostname==='query.wikidata.org'){
   charts++;return Response.json({results:{bindings:[{entity:{value:'http://www.wikidata.org/entity/Q123'},title:{value:provider.title},chartLabel:{value:'UK Singles Chart'},position:{value:'1'},date:{value:'1985-01-01T00:00:00Z'},deezer:{value:String(provider.id)}}]}});
  }
  if(url.hostname==='api.deezer.com'){
   if(url.pathname==='/search'){searches++;return Response.json({data:[provider],total:1});}
   if(url.pathname==='/track/'+provider.id)return Response.json(provider);
   throw Error('Appel Deezer inattendu : '+url.pathname);
  }
  return originalFetch(input,init);
 };
 t.after(async()=>{globalThis.fetch=originalFetch;await app.close();await rm(dir,{recursive:true,force:true});});
 async function api(path,body,status=200,token='a'.repeat(64),from=origin){
  const res=await originalFetch(origin+'/api/library/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,Origin:from,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const data=await res.json();assert.equal(res.status,status,JSON.stringify(data));return data;
 }
 const rules={groups:[[{field:'artist',op:'eq',value:provider.artist.name}]]};
 const p=(await api('smart',{action:'save',name:'Intelligente',rules})).playlist;
 const classic=(await api('smart',{action:'convert',name:'Classique',id:p.id})).playlist;
 assert.equal((await api('smart?action=preview&id='+p.id)).total,0);
 const query='discovery?mode=artist&q='+encodeURIComponent(provider.artist.name);
 let r=await api(query);assert.equal(r.rows[0].status,'new');assert.equal(searches,1);
 r=await api(query);assert.equal(searches,1);assert.equal(r.cached,true);
 await api('discovery',{action:'refuse',id:String(provider.id)});
 assert.equal((await api(query)).rows.length,0);
 await api('discovery',{action:'restore-refusals'});
 const history=await api('discovery?mode=historical&q=1980-1989');
 assert.equal(charts,1);assert.match(history.rows[0].reason,/n° 1/);
 const result=await api('discovery',{ids:[String(provider.id)],playlists:[classic.id]});
 assert.equal(result.results[0].status,'added');
 assert.equal((await api('smart?action=preview&id='+p.id)).total,1);
 assert.equal((await api('smart?action=preview&id='+classic.id)).total,1);
 assert.equal((await api(query)).rows[0].status,'existing');
 await api('smart',{action:'delete',id:p.id},403,'a'.repeat(64),'http://example.test');
 await api('smart',{action:'delete',id:p.id});
 assert.equal((await api('smart?action=preview&id='+classic.id)).total,1);
});
