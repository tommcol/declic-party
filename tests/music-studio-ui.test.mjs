import test from 'node:test';
import assert from 'node:assert/strict';
import {studioControlReasons} from '../public/music-studio.js';
const ready={configured:true,indexed:12,stored:10,advancedConfigured:false,shareConfigured:true,busy:false,eveningActive:false};
test('Music Studio explains unavailable controls without blocking normal JSON import',()=>{
 const empty=studioControlReasons({...ready,configured:false,indexed:0,stored:0,shareConfigured:false});
 assert.ok(empty.scan);assert.ok(empty.analyze);assert.equal(empty.import,null);assert.ok(empty.export);assert.ok(empty.receive);
 const local=studioControlReasons(ready);
 assert.equal(local.scan,null);assert.equal(local.analyze,null);assert.ok(local.advanced);assert.equal(local.publish,null);assert.ok(local.receive);
 const receiver=studioControlReasons(ready,{mode:'receiver'});
 assert.equal(receiver.scan,null);assert.ok(receiver.analyze);assert.equal(receiver.import,null);assert.equal(receiver.receive,null);
 assert.ok(receiver.publish);
});
test('active party blocks mutations but does not prevent backup export',()=>{
 const state=studioControlReasons({...ready,eveningActive:true});
 for(const key of ['scan','analyze','advanced','publish','receive','import','review'])assert.match(state[key],/Clôturez/);
 assert.equal(state.export,null);
 assert.ok(studioControlReasons(ready,{running:true}).import);
});

test('Les corrections manuelles restent disponibles en préparation, mais pas durant un traitement',()=>{
 assert.equal(studioControlReasons(ready).review,null);
 assert.equal(studioControlReasons(ready,{mode:'receiver'}).review,null);
 assert.match(studioControlReasons(ready,{running:true}).review,/traitement/);
 assert.match(studioControlReasons(undefined).review,/Chargement/);
 assert.match(studioControlReasons({...ready,busy:true}).review,/traitement/);
});

test('La détection des fichiers respecte les verrous de soirée et de traitement',()=>{
 assert.equal(studioControlReasons(ready).detect,null);
 assert.match(studioControlReasons({...ready,eveningActive:true}).detect,/Clôturez/);
 assert.ok(studioControlReasons({...ready,configured:false}).detect);
 assert.ok(studioControlReasons(ready,{running:true}).detect);
});

test('Identification acoustique facultative, verrouillée en réception et en soirée',()=>{
 assert.ok(studioControlReasons(ready).identify);
 assert.equal(studioControlReasons({...ready,identityConfigured:true}).identify,null);
 assert.ok(studioControlReasons({...ready,identityConfigured:true},{mode:'receiver'}).identify);
 assert.ok(studioControlReasons({...ready,identityConfigured:true,eveningActive:true}).identify);
});
