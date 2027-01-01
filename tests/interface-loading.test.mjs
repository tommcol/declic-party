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
for(const [path,expected,role] of [['/join?code=ABCD2345','Rejoindre la soirée','player'],['/join?code=ABCD2345','Rejoindre la soirée','player-handoff'],['/','host-home','host'],['/tv','grand-soir-waiting','tv'],['/cartoucheur','Associer cette tablette','cartoucheur']])test('Démarrage isolé : '+role,async()=>{
 // Isolated browser-environment stubs: this is an ES module execution smoke
 // test, not a layout test. No WebSocket or audio backend is required here.
 const attrs=new Map(),cl={add(){},remove(){},toggle(){},contains(){return false;}};
 const root={dataset:{},classList:cl,style:{setProperty(){}},querySelector(){return null;},querySelectorAll(){return [];},setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);},toggleAttribute(){},hasAttribute(k){return attrs.has(k);},innerHTML:''};
 if(role==='player-handoff'){
  const {joinScreen}=await import('../public/player-entry-views.js');
  const initial=joinScreen('ABCD2345').replace('autocomplete="nickname"','autocomplete="nickname" value="Thomas"');
  root.innerHTML=initial;
  root.dataset.joinEntry='ready';
  root.querySelector=selector=>selector==='#join-form'?{}:null;
 }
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
  if(role.startsWith('player')){
  assert.match(root.innerHTML,/value="ABCD2345"/);
  assert.match(root.innerHTML,/Votre avatar/);
  assert.doesNotMatch(root.innerHTML,/music-library|cartoucheur-shell|regie-studio/);
  assert.equal(root.dataset.showRole,'player');
  if(role==='player-handoff'){assert.match(root.innerHTML,/value="Thomas"/);assert.equal(root.dataset.joinEntry,undefined);}
  }
 }finally{
  for(const [key,descriptor] of Object.entries(descriptors))if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
 }
});

test('Le formulaire QR est autonome puis transmet une seule soumission au moteur en préservant les champs',async()=>{
 const {startPlayerEntry}=await import('../public/player-entry.js');
 let calls=0,submits=0,finish;
 const button={disabled:false},message={textContent:''};
 const form={isConnected:true,querySelector:s=>s.includes('submit')?button:message,requestSubmit(){submits++;}};
 const handlers=new Map();
 const root={dataset:{},classList:{add(){}},querySelector:()=>form,innerHTML:'',
  addEventListener(name,fn){handlers.set(name,fn);},removeEventListener(name){handlers.delete(name);}};
 const load=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 startPlayerEntry(root,{url:'http://localhost/join?code=ABCD2345',load});
 assert.match(root.innerHTML,/value="ABCD2345"/);
 assert.equal(root.dataset.joinEntry,'ready');
 assert.equal(calls,0);
 handlers.get('focusin')();
 handlers.get('input')();
 await Promise.resolve();
 assert.equal(calls,1);
 let stopped=0;
 const action={target:form,preventDefault(){stopped++;},stopImmediatePropagation(){stopped++;}};
 handlers.get('submit')(action);
 handlers.get('submit')(action);
 assert.equal(stopped,4);
 assert.equal(button.disabled,true);
 finish();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(button.disabled,false);
 assert.equal(submits,1);
 assert.equal(handlers.has('submit'),false);
});
test('Un joueur déjà identifié reconnecte immédiatement le moteur',async()=>{
 const {startPlayerEntry}=await import('../public/player-entry.js');
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>key==='declic.player.ABCD2345'?JSON.stringify({id:'player',token:'session'}):null}});
 try{
  let calls=0;
  await startPlayerEntry({}, {url:'http://localhost/join?code=ABCD2345',load:async()=>{calls++;}});
  assert.equal(calls,1);
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;}
});
test('Les métadonnées joueur sont mises à jour sans remplacer le formulaire, uniquement si le reste est identique',async()=>{
 const {patchPlayerMetadata}=await import('../public/player-render.js');
 const score={textContent:' · 20 pts'},connection={textContent:'● Dans la partie',classList:{toggle(name,value){connection.offline=value;}}};
 const root={querySelectorAll:s=>s.includes('points')?[score]:[connection]};
 const before='<span data-player-points> · 20 pts</span><span data-player-connection class="connection ">● Dans la partie</span><form>QCM</form>';
 const after='<span data-player-points> · 50 pts</span><span data-player-connection class="connection offline">○ Reconnexion en cours…</span><form>QCM</form>';
 assert.equal(patchPlayerMetadata(root,before,after),true);
 assert.equal(score.textContent,' · 50 pts');
 assert.equal(connection.offline,true);
 assert.equal(patchPlayerMetadata(root,after,after.replace('QCM','Buzzer')),false);
});
test('Si le moteur ne se charge pas, une seule nouvelle navigation est proposée et la saisie reste présente',async()=>{
 const {startPlayerEntry}=await import('../public/player-entry.js');
 let calls=0,reloads=0;
 const button={disabled:false},message={textContent:''},form={isConnected:true,querySelector:s=>s.includes('submit')?button:message};
 const handlers=new Map(),root={dataset:{},classList:{add(){}},querySelector:()=>form,innerHTML:'',addEventListener(name,fn){handlers.set(name,fn);},removeEventListener(name){handlers.delete(name);}};
 const originalError=console.error;
 try{
  console.error=()=>{};
  startPlayerEntry(root,{url:'http://localhost/join?code=ABCD2345',load:async()=>{calls++;throw Error('offline');},reload:()=>{reloads++;}});
  const action={target:form,preventDefault(){},stopImmediatePropagation(){}};
  handlers.get('submit')(action);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);
  assert.equal(button.disabled,false);
  assert.match(message.textContent,/Wi-Fi/);
  assert.match(root.innerHTML,/ABCD2345/);
  handlers.get('submit')(action);
  assert.equal(reloads,1);
 }finally{console.error=originalError;}
});
test('Les vues régie isolées utilisent les paramètres réels, la recherche et la pagination',async()=>{
 const {playlistResults}=await import('../public/host-views.js');
 const playlists=Array.from({length:45},(_,i)=>({id:'p'+i,name:'Playlist '+String(i).padStart(2,'0'),references:100}));
 const context={config:{musicGame:'blind'},playlistGroups:[{name:'Tous',playlists}],playlistCategory:'decades',playlistSearch:'',playlistLetter:'',playlistPage:0,selectedPlaylists:[],
  categoryPlaylists:()=>playlists,playlistTile:item=>'<article>'+item.name+'</article>',requiredPlaylistSize:()=>5,isChronologyPlaylist:()=>false};
 assert.match(playlistResults(context),/Playlist 00/);
 assert.doesNotMatch(playlistResults(context),/Playlist 44/);
 context.playlistPage=1;
 assert.match(playlistResults(context),/Playlist 44/);
 assert.doesNotMatch(playlistResults(context),/Playlist 00/);
 context.playlistSearch='44';
 assert.match(playlistResults(context),/Playlist 44/);
 assert.doesNotMatch(playlistResults(context),/Playlist 43/);
});
test('La vue TV isolée conserve le QCM ouvert puis les statistiques de révélation',async()=>{
 const {tvQcmCards}=await import('../public/tv-views.js');
 const context={role:'tv',game:{phase:'playing',mode:'phone',input:'qcm',settings:{}},roundWindow:()=>'open',esc:String,qcmVerdictCaption:()=>'18 votes',
  qcmVerdictForGame:()=>({choices:[{option:'A',letter:'A',count:18,percent:100,correct:true}]})};
 const q={options:['A','B']};
 assert.match(tvQcmCards(context,q),/data-choice="B"/);
 context.game.phase='reveal';
 assert.match(tvQcmCards(context,q),/18 votes/);
 assert.match(tvQcmCards(context,q),/Bonne réponse/);
});
test('Un jeu annoncé ne charge que sa vue, les cinq autres parcours restent indépendants',async()=>{
 const {createPlayerGames,playerViewKey,previewViewKey}=await import('../public/player-games.js');
 const games=createPlayerGames();
 const fixtures=[
  ['bingo',{settings:{bingo:true}},undefined],
  ['timeline',{timelineMode:'individual'},undefined],
  ['survival',{settings:{survival:true}},undefined],
  ['battle',{phase:'playing'},{target:'coversQuiz'}],
  ['vinyl',{phase:'reveal'},{target:'coverChoice'}]
 ];
 for(const [key,state,q] of fixtures){
  assert.equal(playerViewKey(state,q),key);
  assert.equal(games[key].status,'idle');
  assert.equal(typeof (await games[key].load()).view,'function');
 }
 assert.equal(previewViewKey('blind'),null);
 assert.equal(previewViewKey('tyrolien'),null);
 assert.equal(previewViewKey('soundtrack'),'battle');
 assert.equal(playerViewKey({phase:'lobby'},{target:'coverChoice'}),null);
 assert.equal(playerViewKey({phase:'playing'},{target:'artist'}),null);
});

test('La préparation régie isolée conserve le cache et refuse une sélection modifiée pendant la vérification',async()=>{
 const {prepareBlind}=await import('../public/host-commands.js');
 let key='A',release,checks=0;
 const tracks=[{preview:'audio'}],questions=[{title:'Titre'}];
 const ctx={config:{count:1,themes:[],catalogFrom:'explorer'},selectedPlaylists:[],catalogPool:{tracks},explicitPreference:false,
  blindKey:()=>key,checkPreview:()=>{checks++;return new Promise(resolve=>{release=resolve;});},musicQuestions:()=>questions};
 const pending=prepareBlind(ctx);
 assert.equal(checks,1);
 key='B';release();
 await assert.rejects(pending,/sélection a changé/);
 assert.equal(ctx.blindPreparation,undefined);
 const retry=prepareBlind(ctx);release();
 assert.equal(await retry,questions);
 assert.equal(await prepareBlind(ctx),questions);
 assert.equal(checks,2);
});
test('Les commandes de régie libèrent le verrou même après une erreur et conservent les substitutions audio',async()=>{
 const {withBusy,verifyGameAudio}=await import('../public/host-commands.js');
 let renders=0;
 const ctx={busy:false,render:()=>renders++,toast:()=>{},questionPreview:q=>q.preview,desk:{checkExcerpt:async url=>{if(url==='bad')throw Error('offline');return {duration:30};}}};
 await withBusy(ctx,async()=>{assert.equal(ctx.busy,true);throw Error('offline');});
 assert.equal(ctx.busy,false);assert.equal(renders,2);assert.equal(ctx.catalogMessage,'offline');
 const replacement={title:'B',preview:'good'};
 assert.deepEqual(await verifyGameAudio(ctx,[{title:'A',preview:'bad'}],[replacement]),{questions:[replacement],substitutions:['A → B']});
});

test('Cinéma sans playlist et sans MP3 conserve la source vide au lancement',async()=>{
 const {prepareCinema,catalogParams}=await import('../public/host-commands.js');
 const config={catalogScope:'mp3'};
 const ctx={config,selectedPlaylists:[],verifiedPlaylists:{},playlistIndex:()=>new Map(),cinemaKey:()=>'mp3',
  resolvePlaylistSelection:async choices=>assert.equal(String(catalogParams(config,choices.map(([id])=>id))),'playlist=mix&scope=mp3'),
  loadSpecialQuestions:async(mode,fromLibrary)=>{assert.equal(fromLibrary,true);return [];}};
 assert.deepEqual(await prepareCinema(ctx),[]);
});

test('Tyrolien : une seule lecture par URL et quatre choix distincts nécessaires au QCM',async()=>{
 const {verifyGameAudio,mountainChoiceIssue}=await import('../public/host-commands.js');
 const rows=['Nord','Sud','Est','Ouest'].map(title=>({title,artist:'Groupe'}));
 assert.equal(mountainChoiceIssue({challenge:'title'},rows,['mix']),'');
 assert.match(mountainChoiceIssue({challenge:'artist'},rows,['mix']),/quatre artistes/);
 assert.match(mountainChoiceIssue({challenge:'title'},[],['mix']),/Aucun titre/);
 const check={signal:new AbortController().signal,audio:new Map()};
 let reads=0;
 const ctx={questionPreview:q=>q.preview,desk:{checkExcerpt:async()=>{reads++;return {duration:20};}}};
 const q={title:'Nord',preview:'/api/music/preview/101'};
 await verifyGameAudio(ctx,[q],[],check);
 await verifyGameAudio(ctx,[q],[],check);
 assert.equal(reads,1);
});
