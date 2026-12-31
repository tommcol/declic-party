import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSinging} from '../local/singing.mjs';

function fixture(){
 let time=100;
 const service=createSinging({
  karaokeList:()=>[{available:false},{localId:'private',available:true,title:'Titre',artist:'Test',stats:[1]}],
  karaoke:{info:()=>({available:true,url:'private',duration:30,lines:[{start:1,text:'Essai'}]})}
 },()=>time);
 const url=new URL('http://192.168.1.3:3000/api/singing/host');
 const {secret,screen,songs}=service({action:'open'},'host',url);
 const host=(action,data={})=>service({action,key:secret,...data},'host',url);
 const guest=(key,action,data={})=>service({action,key,...data},null,url,'client');
 return {host,guest,screen,songs,expire:()=>time+=31000};
}
test('Chant libre : aperçu privé, lecture TV, pause, arrêt et expiration',()=>{
 const {host,guest,screen,songs,expire}=fixture();
 assert.equal(songs.length,1);
 assert.ok(!JSON.stringify(songs).includes('private'));
 assert.throws(()=>host('load',{id:1}));
 host('load',{id:0,preview:true});
 assert.equal(guest(screen,'tv').active,false);
 const {serial}=host('load',{id:0});
 host('sync',{serial,time:7,playing:false});
 const tv=guest(screen,'tv');
 assert.equal(tv.track.lines[0].text,'Essai');
 assert.ok(!JSON.stringify(tv).includes('private'));
 assert.equal(tv.time,7);assert.equal(tv.playing,false);
 assert.equal(guest(screen,'tv',{serial}).track,undefined);
 host('stop');assert.equal(guest(screen,'tv').active,false);
 expire();assert.throws(()=>guest(screen,'tv'));
});
test('Propositions : rôles séparés, refus des doublons et révocation du QR',()=>{
 const {host,guest,screen}=fixture();
 const key=new URL(host('mode',{on:true}).link).searchParams.get('chant');
 assert.deepEqual(guest(key,'list').songs,[{id:0,title:'Titre',artist:'Test'}]);
 for(const action of ['tv','resolve','open','load','close'])assert.throws(()=>guest(key,action));
 assert.throws(()=>guest(screen,'list'));
 guest(key,'suggest',{id:0,name:'Camille'});
 assert.throws(()=>guest(key,'suggest',{id:0}));
 const [t]=host('sync').pending;
 assert.equal(t.name,'Camille');
 assert.deepEqual(host('resolve',{ref:t.ref}).pending,[]);
 host('mode',{on:false});assert.throws(()=>guest(key,'list'));
 host('close');assert.throws(()=>guest(screen,'tv'));
});
