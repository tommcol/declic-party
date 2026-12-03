import test from 'node:test';
import assert from 'node:assert/strict';
import {SoundDesk} from '../public/audio.js';

test('SoundDesk selects a single sink and remembers it after success',async()=>{
 const desk=new SoundDesk(), calls=[];
 desk.ctx={state:'running',setSinkId:async id=>calls.push(id)};
 await desk.selectOutput('hdmi','TV');
 assert.deepEqual(calls,['hdmi']);
 assert.deepEqual(desk.outputPreference,{id:'hdmi',label:'TV'});
 await desk.unlock();
 assert.deepEqual(calls,['hdmi']);
 await desk.selectOutput('','Sortie système');
 assert.deepEqual(calls,['hdmi','']);
});

test('saved sink is restored on first unlock only',async()=>{
 const desk=new SoundDesk(), calls=[];
 desk.ctx={state:'running',setSinkId:async id=>calls.push(id)};
 desk.configureOutput({id:'usb',label:'Enceinte'});
 await desk.unlock();await desk.unlock();
 assert.deepEqual(calls,['usb']);
});

test('unsupported device selection leaves system output available',async()=>{
 const desk=new SoundDesk();
 desk.ctx={state:'running'};
 await assert.rejects(desk.selectOutput('hdmi','TV'),/paramètres de son/);
 assert.equal(desk.outputPreference,undefined);
 await desk.selectOutput('','Sortie système');
 assert.equal(desk.outputPreference.id,'');
});

test('an unavailable saved output reports its failure without blocking audio',async()=>{
 const desk=new SoundDesk();
 desk.ctx={state:'running',setSinkId:async()=>{throw Error('Sortie indisponible');}};
 desk.configureOutput({id:'missing',label:'TV'});
 await desk.unlock();
 assert.equal(desk.outputError,'Sortie indisponible');
});
