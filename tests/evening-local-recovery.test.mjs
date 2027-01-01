import test from 'node:test';
import {openStorage} from '../local/storage.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {request as httpRequest} from 'node:http';
import {buildLocal} from '../build.mjs';
import {createLocalServer,isLocalRecoveryPeer} from '../local/server.mjs';

test('La régie récupère la soirée après un changement de navigateur avec autorisation',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-regie-recovery-'));
 const previousCode=process.env.DECLIC_FOLDER_CODE;
 process.env.DECLIC_FOLDER_CODE='test-recovery-secret';
 let app,origin,lan;
 try{
  await buildLocal();
  const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
  async function boot(){
   app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
   app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
   origin='http://127.0.0.1:'+app.server.address().port;
   lan='declic.lan:'+app.server.address().port;
  }
  async function request(profile,method='GET',body,{remote=true}={}){
   const payload=body===undefined?undefined:JSON.stringify(body);
   return new Promise((resolve,reject)=>{
    const req=httpRequest(origin+'/api/evening',{
     method,headers:{authorization:'Bearer '+profile.repeat(64),origin:remote?'http://'+lan:origin,...(remote?{host:lan}:{}),'content-type':'application/json',...(payload!==undefined?{'content-length':Buffer.byteLength(payload)}:{})}
    },res=>{
     let content='';res.setEncoding('utf8');res.on('data',chunk=>content+=chunk);
     res.on('end',()=>{try{resolve({status:res.statusCode,body:JSON.parse(content||'null')});}catch(error){reject(error);}});
    });
    req.on('error',reject);req.end(payload);
   });

  }
  await boot();
  const created=await request('a','POST',{expected:null,id:crypto.randomUUID()});
  assert.equal(created.status,200);
  const {code,token}=created.body.active;
  const snapshot={code,revision:0,id:crypto.randomUUID(),state:{mode:'usb',questions:[],teams:[{score:42}]}};
  assert.equal((await request('a','PUT',snapshot)).status,405);
  await app.close();app=null;
  const legacy=openStorage(directory,async()=>{});
  try{
   const host=legacy.room('host:'+legacy.eveningOwner());
   host.put('active',{...host.get('active'),usb:{...snapshot,revision:1}});
  }finally{legacy.close();}
  await boot();
  assert.deepEqual((await request('b')).body,{active:{code,locked:true}});
  assert.equal((await request('b','POST',{expected:null,id:crypto.randomUUID()})).status,403);
  assert.equal((await request('b','DELETE',{expected:code})).status,403);
  assert.equal((await request('b','POST',{code,activity:true,client:crypto.randomUUID()})).status,403);
  assert.equal((await request('b','POST',{recover:'ABCDEFGH'===code?'BCDEFGHJ':'ABCDEFGH'})).status,409);
  assert.equal((await request('b','POST',{recover:code})).status,403);
  assert.equal((await request('b','POST',{recover:code,recoveryCode:'wrong-code'})).status,403);
  const recovered=await request('b','POST',{recover:code,recoveryCode:'test-recovery-secret'});
  assert.equal(recovered.status,200,JSON.stringify(recovered));
  assert.equal(recovered.body.active.token,token);
  assert.equal(recovered.body.active.usb.state.teams[0].score,42);
  assert.equal(recovered.body.active.usb.revision,1);
  assert.deepEqual((await request('c')).body,{active:{code,locked:true}});
  assert.equal((await request('c','POST',{recover:code},{remote:false})).status,200);
  await app.close();app=null;await boot();
  assert.equal((await request('b')).body.active.token,token);
  const replacement=await request('b','POST',{expected:code,id:crypto.randomUUID()});
  assert.equal(replacement.status,200,JSON.stringify(replacement));
  const next=replacement.body.active.code;
  assert.notEqual(next,code);
  assert.equal((await fetch(origin+'/api/rooms/'+code)).status,404);
  assert.equal((await request('a')).body.active.code,next);
  assert.equal((await request('b','DELETE',{expected:next})).status,200);
  assert.deepEqual((await request('a')).body,{active:null});
 }finally{
  if(previousCode===undefined)delete process.env.DECLIC_FOLDER_CODE;else process.env.DECLIC_FOLDER_CODE=previousCode;
  await app?.close();await rm(directory,{force:true,recursive:true});
 }
});

test('Le périmètre réseau autorisé pour le code de récupération exclut les adresses publiques',()=>{
 for(const ip of ['127.0.0.1','::1','::ffff:192.168.1.25','192.168.1.147','10.1.2.3','172.16.0.2','172.31.255.254','169.254.1.1','fd12::1','fc00::42','fe80::a'])assert.equal(isLocalRecoveryPeer(ip),true,ip);
 for(const ip of ['8.8.8.8','172.32.0.1','192.169.1.1','100.64.0.2','2001:4860::1','::','0.0.0.0','192.168.1.1.evil','',null])assert.equal(isLocalRecoveryPeer(ip),false,String(ip));
});
