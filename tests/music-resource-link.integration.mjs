import assert from 'node:assert/strict';
import {EventEmitter, once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import test from 'node:test';

test('Lien HTTPS : redirection, prévisualisation, validation et lecture de la pochette',async t=>{
 const fixture=process.env.DECLIC_TEST_IMAGE_FIXTURE;
 const bytes=fixture?await readFile(fixture):execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=blue:s=360x480','-frames:v','1','-threads','1','-c:v','png','-f','image2pipe','pipe:1']);
 const hosts=[];
 t.mock.module('node:dns/promises',{namedExports:{lookup:async host=>{hosts.push(host);return [{address:'93.184.215.14',family:4}];}}});
 t.mock.module('node:https',{namedExports:{get(url,options,onResponse){
  options.lookup(url.hostname,{},(error,address,family)=>{
   assert.ifError(error);
   assert.equal(address,'93.184.215.14');
   assert.equal(family,4);
  });
  const req=new EventEmitter();
  queueMicrotask(()=>{
   const response=Readable.from(url.pathname==='/redirect'?[]:[bytes]);
   response.statusCode=url.pathname==='/redirect'?302:200;
   response.headers=url.pathname==='/redirect'?{location:'https://images.example.org/cover'}:{'content-length':String(bytes.length)};
   onResponse(response);
  });
  return req;
 }}});
 const [{buildLocal},{createLocalServer}]=await Promise.all([import('../build.mjs'),import('../local/server.mjs')]);
 await buildLocal();
 const runtime=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-cover-url-'));
 const app=createLocalServer({...runtime,worker:runtime.default},directory);
 t.after(async()=>{await app.close();await rm(directory,{recursive:true,force:true});});
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const route=origin+'/api/library/music-resources';
 async function request(data){
  const response=await fetch(route,{method:data?'POST':'GET',headers:{origin,authorization:'Bearer '+'a'.repeat(64),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const album=await request({action:'save',kind:'album',title:'Édition test',revision:null});
 const preview=await request({action:'url',url:'https://example.org/redirect'});
 assert.deepEqual(hosts,['example.org','images.example.org']);
 const image=await fetch(origin+preview.image);
 assert.equal(image.headers.get('content-type'),'image/jpeg');
 assert.equal(Buffer.from(await image.arrayBuffer()).subarray(0,3).toString('hex'),'ffd8ff');
 assert.equal((await request()).records.find(row=>row.id===album.id).image,undefined);
 await request({action:'image',id:album.id,image:preview.image,source:preview.source,revision:album.revision});
 const saved=(await request()).records.find(row=>row.id===album.id);
 assert.equal(saved.image,preview.image);
 assert.equal(saved.imageSource,'https://example.org/redirect');
 assert.equal(saved.status,'manual');
});
