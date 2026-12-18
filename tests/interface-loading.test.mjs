import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeferredModule} from '../public/deferred-module.js';

test('Un chargement différé est partagé, y compris si plusieurs états réseau arrivent',async()=>{
 let calls=0,finish;
 const deferred=createDeferredModule(()=>{calls++;return new Promise(resolve=>{finish=resolve;});});
 assert.equal(deferred.status,'idle');
 const first=deferred.load(),second=deferred.load();
 assert.equal(first,second);
 assert.equal(deferred.status,'loading');
 await Promise.resolve();
 assert.equal(calls,1);
 const module={screen(){}};
 finish(module);
 assert.equal(await first,module);
 assert.equal(deferred.value,module);
 assert.equal(deferred.status,'ready');
 assert.equal(await deferred.load(),module);
});
test('Un import échoué est signalé, sans boucle automatique de téléchargement',async()=>{
 let calls=0;
 const deferred=createDeferredModule(()=>{calls++;throw Error('version obsolète');});
 await assert.rejects(deferred.load(),/version obsolète/);
 assert.equal(deferred.status,'failed');
 await assert.rejects(deferred.load(),/version obsolète/);
 assert.equal(calls,1);
});
for(const [path,expected,role] of [['/join?code=ABCD2345','Rejoindre la soirée','player'],['/','host-home','host'],['/tv','grand-soir-waiting','tv'],['/cartoucheur','Associer cette tablette','cartoucheur']])test('Démarrage isolé : '+role,async()=>{
 // Isolated browser-environment stubs: this is an ES module execution smoke
 // test, not a layout test. No WebSocket or audio backend is required here.
 const attrs=new Map(),cl={add(){},remove(){},toggle(){},contains(){return false;}};
 const root={dataset:{},classList:cl,style:{setProperty(){}},querySelector(){return null;},querySelectorAll(){return [];},setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);},toggleAttribute(){},hasAttribute(k){return attrs.has(k);},innerHTML:''};
 const globals={window:globalThis,location:new URL(path,'http://127.0.0.1'),innerWidth:390,innerHeight:844,
  document:{querySelector:s=>s==='#app'?root:null,querySelectorAll:()=>[],addEventListener(){},documentElement:root,body:root,visibilityState:'visible',getElementById(){return null;}},
  addEventListener(){},localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  sessionStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  BroadcastChannel:class{addEventListener(){}postMessage(){}close(){}},setInterval:()=>0,matchMedia:()=>({matches:false}),fetch:async()=>({ok:true,json:async()=>({})})};
 const descriptors=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 try{
  for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  await import('../public/app.js?smoke='+role);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(root.innerHTML.includes(expected));
  if(role==='player'){
  assert.match(root.innerHTML,/value="ABCD2345"/);
  assert.match(root.innerHTML,/Votre avatar/);
  assert.doesNotMatch(root.innerHTML,/music-library|cartoucheur-shell|regie-studio/);
  assert.equal(root.dataset.showRole,'player');
  }
 }finally{
  for(const [key,descriptor] of Object.entries(descriptors))if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
 }
});
