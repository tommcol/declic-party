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
