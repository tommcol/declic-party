import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseSmartRules,smartMatches,smartTrackValues,smartDistribution} from '../src/music-smart.js';
import {openStorage} from '../local/storage.mjs';
const hook=registerHooks({resolve(specifier,context,next){return specifier==='cloudflare:workers'?{url:new URL('../local/runtime.mjs',import.meta.url).href,shortCircuit:true}:next(specifier,context);}});
const {MusicLibrary}=await import('../src/library.js');hook.deregister();
const simple=(field,op,value)=>({groups:[[{field,op,value}]]});
test('ET/OU, négation, inconnues, ressources, compatibilité',()=>{
 const rules=parseSmartRules({groups:[[{field:'decade',op:'eq',value:1980},{field:'artist',op:'contains',value:'cÉLine',not:true}],[{field:'mp3',op:'eq',value:true}]]});
 assert.ok(smartMatches(rules,{decade:1980,artist:'Queen',mp3:false}));
 assert.ok(!smartMatches(rules,{decade:1980,mp3:false}));
 assert.ok(smartMatches(rules,{decade:2000,mp3:true}));
 assert.equal(parseSmartRules(simple('year','eq','1980')),null);
 assert.equal(parseSmartRules(simple('__proto__','eq','1980')),null);
 const v=smartTrackValues({year:1982,artwork:'cover',playlists:['films'],work:'Film'},{audio:true,mp3:true,stats:{total:9,correct:9}});
 assert.equal(v.recognition,null);assert.ok(v.game.includes('timeline'));assert.ok(v.game.includes('covers'));assert.ok(v.game.includes('tyrolien'));assert.ok(!v.game.includes('coversQuiz'));
 assert.deepEqual(smartDistribution([{year:1980},{year:null},{year:1980}],['year']).year,[{value:'Non renseigné',count:1},{value:1980,count:2}]);
});
test('catalogue réel, actualisation, exclusion, import et persistance SQLite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'declic-smart-'));let store=openStorage(dir,()=>{});const owner='a'.repeat(64);
 const run=(method,...args)=>store.library(owner,true,state=>new MusicLibrary({storage:state},{DECLIC_LOCAL:'true',smartHistory:()=>store.musicHistory(owner)})[method](...args));
 try{
  const start=performance.now();
  const balance=run('smartView',{action:'balance'});assert.ok(balance.total>4500);assert.ok(balance.dimensions.decade.length>4);
  const created=run('smartCommand',{action:'save',name:'80s',rules:simple('decade','eq',1980)}).playlist;
  const list=()=>run('candidates',{playlists:[created.id],filters:{}});
  const initial=list();assert.ok(initial.length>100);assert.ok(initial.every(t=>t.year>=1980&&t.year<=1989));
  const track=initial[0];
  assert.ok(run('smartCommand',{action:'exclude',id:created.id,track:track.id}).playlist);assert.ok(!list().some(t=>t.id===track.id));
  const copied=run('smartCommand',{action:'convert',id:created.id,name:'Fixe'}).playlist;
  assert.equal(copied.filters.static.length,initial.length-1);
  assert.ok(run('smartCommand',{action:'include',id:created.id,track:track.id}).playlist);assert.equal(list().length,initial.length);
  const imported=run('importDiscoveredTracks',[{providerId:'999999999991',title:'Test inédit 11',artist:'Artiste test',hasPreview:true,album:'Test'}]);
  assert.equal(imported.results[0].status,'added');
  const added=imported.results[0].id;
  const card=run('cardTrack',added);
  assert.ok(run('saveMusicCorrection',added,{year:1985},card.revision).ok);
  assert.ok(list().some(t=>t.id===added));
  assert.equal(run('discoveryReport',[{providerId:'999999999991',title:'Test inédit 11',artist:'Artiste test'}])[0].status,'existing');
  run('smartDiscoveryState','refused','set',{ids:['999999999991']});
  store.close();store=openStorage(dir,()=>{});
  assert.ok(list().some(t=>t.id===added));assert.deepEqual(run('smartDiscoveryState','refused','get').ids,['999999999991']);
  assert.ok(run('smartCommand',{action:'delete',id:created.id}).ok);
  assert.ok(run('cardTrack',added));
  console.log('Catalogue',balance.total,'titres ; scénario complet :',Math.round(performance.now()-start),'ms');
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
test('historique réel des archives, sans valeurs inventées',()=>{
 const dir=mkdtempSync(join(tmpdir(),'declic-history-'));const store=openStorage(dir,()=>{}),owner='b'.repeat(64);
 try{
  assert.equal(store.musicHistory(owner).size,0);
  const host=store.room('host:'+owner);host.put('archive-index',[{code:'ABCD'}]);host.put('archive:ABCD',{endedAt:Date.now(),games:[{rounds:[{question:{trackId:'42',target:'title'},results:Array.from({length:10},(_,i)=>({result:{correct:i<6,elapsed:1000}}))}]}]});
  const stats=store.musicHistory(owner).get('42');assert.equal(stats.rounds,1);assert.equal(stats.correct,6);
  const v=smartTrackValues({playlists:[]},{stats});assert.equal(v.recognition,60);assert.equal(v.responseTime,1);
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
