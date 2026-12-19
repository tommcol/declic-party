import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {openStorage} from '../local/storage.mjs';

test('Les réponses locales survivent au redémarrage et rejoignent l’historique à la révélation',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-live-'));
 const history=[{index:0,results:[{id:'a',score:100}]}];
 const archivedRounds=[{index:0,results:[{id:'a',score:50}]}];
 const initial={gameId:'game',revision:5,phase:'playing',history,archivedRounds,answers:{}};
 const answer={...initial,revision:6,answers:{a:{correct:true}}};
 let storage=openStorage(directory,()=>{});
 try{
  let room=storage.room('test');
  room.put('room',initial);
  await assert.rejects(room.transaction(async tx=>{
   tx.get('room');
   tx.putRoomAnswer(answer);
   throw Error('transaction interrompue');
  }),/transaction interrompue/);
  assert.deepEqual(room.get('room'),initial);
  await room.transaction(async tx=>{
   assert.deepEqual(tx.getRoomForAnswer(),initial);
   tx.putRoomAnswer(answer);
  });
  const second={...answer,revision:7,answers:{...answer.answers,b:{correct:false}}};
  await room.transaction(async tx=>{
   assert.deepEqual(tx.getRoomForAnswer(),answer);
   tx.putRoomAnswer(second);
  });
  storage.close();
  storage=openStorage(directory,()=>{});
  room=storage.room('test');
  const revealed={...second,revision:8,phase:'reveal',history:[...history,{index:1,results:[{id:'a',score:200}]}]};
  await room.transaction(async tx=>{
   assert.deepEqual(tx.getRoomForAnswer(),second);
   tx.put('room',revealed);
  });
  await room.transaction(async tx=>assert.deepEqual(tx.getRoomForAnswer(),revealed));
  assert.deepEqual(room.get('room'),revealed);
  await room.transaction(async tx=>{
   tx.get('room');
   tx.delete('room');
  });
  assert.equal(room.get('room'),undefined);
 }finally{
  storage.close();
  await rm(directory,{recursive:true,force:true});
 }
});

test('Migration sauvegardée et présence de soirée non persistante',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-migration-'));
 const {readdir}=await import('node:fs/promises');
 const {DatabaseSync}=await import('node:sqlite');
 const owner='a'.repeat(64),code='ABCDEFGH',actor='host:'+owner;
 let store=openStorage(directory,()=>{});
 try{
  store.room(actor).put('active',{code});
  store.room(actor).put('archive-index',[{code:'OLD'}]);
  store.room(actor).put('archive:OLD',{games:[]});
  store.room(code).put('room',{teams:[{id:'p',score:42}],phase:'finished'});
  store.room('music-test').put('permanent',{keep:true});
  assert.equal(store.eveningOwner('b'.repeat(64)),owner);
  assert.equal(store.eveningOwner(owner),owner);
  assert.equal(store.eveningAuthorized(owner,'b'.repeat(64)),false);
  store.authorizeEvening(owner,'b'.repeat(64));
  assert.equal(store.eveningAuthorized(owner,'b'.repeat(64)),true);
  assert.equal(store.eveningActive(),false);
  assert.equal(store.activity(code,'tab',true),true);
  assert.equal(store.eveningActive(),true);
  store.activity(code,'other-tab',true);
  store.activity(code,'tab',false);
  assert.equal(store.eveningActive(),true,'Une autre régie réellement active reste protégée');
  store.activity(code,'other-tab',false);
  assert.equal(store.eveningActive(),false);
  store.activity(code,'tab',true);
  store.close();store=openStorage(directory,()=>{});
  assert.equal(store.eveningActive(),false);
  assert.equal(store.room(code).get('room').teams[0].score,42);
  assert.deepEqual(store.room('music-test').get('permanent'),{keep:true});
  assert.equal(store.room(actor).get('archive:OLD'),undefined);
  assert.equal(store.room(actor).get('archive-index'),undefined);
  const files=(await readdir(directory)).filter(x=>x.startsWith('rooms-before-history-removal-'));
  assert.equal(files.length,1);
  const backup=new DatabaseSync(join(directory,files[0]),{readOnly:true});
  try{assert.ok(backup.prepare("SELECT value FROM records WHERE actor=? AND key='archive:OLD'").get(actor));}
  finally{backup.close();}
  store.close();store=openStorage(directory,()=>{});
  assert.equal((await readdir(directory)).filter(x=>x.startsWith('rooms-before-history-removal-')).length,1);
  store.room(actor).delete('active');
  assert.equal(store.eveningOwner('b'.repeat(64)),'b'.repeat(64));
 }finally{store.close();await rm(directory,{recursive:true,force:true});}
});

test('Les anciennes soirées multiples sont proposées successivement sans suppression',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-legacy-evenings-'));
 const store=openStorage(directory,()=>{}),old='a'.repeat(64),recent='b'.repeat(64),caller='c'.repeat(64);
 try{
  store.room('host:'+old).put('active',{code:'ABCDEFGH',startedAt:1});
  store.room('host:'+recent).put('active',{code:'JKLMNPQR',startedAt:2});
  assert.equal(store.eveningOwner(caller),recent);
  store.room('host:'+old).put('pending',{old:{code:'ABCDEFGH'},next:null});
  assert.equal(store.eveningOwner(caller),old);
  store.room('host:'+old).delete('pending');
  assert.equal(store.eveningOwner(caller),recent);
  assert.equal(store.room('host:'+old).get('active').code,'ABCDEFGH');
  store.room('host:'+recent).delete('active');
  assert.equal(store.eveningOwner(caller),old);
  assert.equal(store.eveningAuthorized(old,caller),false);
 }finally{store.close();await rm(directory,{force:true,recursive:true});}
});


test('La perte de régie ne libère pas les traitements secondaires pendant une manche',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-live-priority-'));
 const store=openStorage(directory,()=>{}),code='ABCDEFGH';
 try{
  store.room('host:'+'a'.repeat(64)).put('active',{code});
  store.room(code).put('room',{phase:'playing'});
  store.checkWritable();
  assert.equal(store.eveningActive(),true);
  store.room(code).put('room',{phase:'finished'});
  assert.equal(store.eveningActive(),false);
 }finally{store.close();await rm(directory,{force:true,recursive:true});}
});
