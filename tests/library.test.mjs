import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createLocalServer} from '../local/server.mjs';
import {LIBRARY_MASTER} from '../src/library-master.js';
import {SCREEN_WORKS,screenWorkByRecording} from '../src/library-screen-works.js';
import {buildLocal} from '../build.mjs';
import {coverEntry} from '../public/catalog.js';
import {LIBRARY_VERIFIED_COVERS} from '../src/library-corrections.js';

test('Le catalogue local croise les filtres, conserve les références et retrouve les playlists enregistrées',async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-library-'));
 let app,origin;
 t.after(async()=>{await app?.close();await rm(directory,{recursive:true,force:true});});
 async function boot(){
  app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  origin='http://127.0.0.1:'+app.server.address().port;
 }
 async function request(path,data,method='POST',status=data===undefined?200:201){
  const response=await fetch(origin+'/api/library'+path,{method:data===undefined?'GET':method,
   headers:{Origin:origin,Authorization:'Bearer '+'b'.repeat(64),'Content-Type':'application/json'},
   body:data===undefined?undefined:JSON.stringify(data)});
  assert.equal(response.status,status,await response.clone().text());
  assert.equal(response.headers.get('cache-control'),'no-store');
  return response.json();
 }
 await boot();
 const summary=await request('');
 assert.equal(summary.total,5521);
 assert.ok(summary.references<summary.total);
 assert.equal(Object.values(summary.audioCounts).reduce((a,b)=>a+b,0),summary.references);
 assert.equal(Object.values(summary.artworkCounts).reduce((a,b)=>a+b,0),summary.references);
 assert.equal(summary.artworkCounts.local+summary.artworkCounts.remote,summary.artworkCovered);
 assert.equal((await request('/tracks?playlist=mix&q=Le+Bleu+lumiere')).total,1);
 assert.equal((await request('/tracks?playlist=disney&q=Let+It+Go+Idina')).total,0);
 assert.equal((await request('/tracks?playlist=mix&q=Let+It+Go+Idina')).total,1);
 assert.equal((await request('/tracks?playlist=disney&q=Liberee+delivree')).total,1);
 assert.ok((await request('/tracks?playlist=mix&review=duplicates&q=Le+Bleu+lumiere')).total>=3);
 assert.ok(summary.reviewCounts.duplicates>=3);
 assert.ok(summary.duplicateCounts.grouped>=20);
 assert.equal((await request('/tracks?playlist=mix&q=Take+My+Breath+Away')).total,1);
 assert.equal((await request('/tracks?playlist=films&q=Top+Gun+Take+My+Breath+Away')).total,1);
 const aliases=(await request('/tracks?playlist=mix&review=duplicates&q=Take+My+Breath+Away')).tracks;
 assert.equal(aliases.length,2);
 assert.ok(aliases.every(t=>t.duplicateReasons.includes('Alias éditorial identifié')&&t.duplicateGroup));
 // Historical audio identifiers remain available for repeat avoidance even when an alias is hidden.
 await request('/verified-preview',{id:aliases[0].id,providerId:'890001',explicit:false},'POST',200);
 await request('/verified-preview',{id:aliases[1].id,providerId:'890002',explicit:false},'POST',200);
 const groupedCandidate=(await request('/candidates?playlist=films')).tracks.find(t=>t.id===aliases[0].duplicateGroup);
 assert.ok(groupedCandidate);
 assert.deepEqual(new Set(groupedCandidate.aliasAudioIds),new Set(['890001','890002']));
 // Restore neutral preview status so other catalogue coverage fixtures are unchanged.
 for(const alias of aliases)await request('/verified-preview',{id:alias.id,providerId:null,explicit:false},'POST',200);
 assert.equal((await request('/tracks?playlist=mix&q=Ce+reve+bleu')).total,1);
 const uncertain=(await request('/tracks?playlist=mix&review=duplicates&q=Inspecteur+Gadget')).tracks;
 assert.ok(uncertain.some(t=>t.duplicateReasons.length>0));
 assert.equal((await request('/tracks?playlist=cartoons&q=Capitaine+Flam+Richard+Simon')).total,1);
 assert.equal((await request('/tracks?playlist=cartoons&q=Capitaine+Flam+Jean+Jacques+Debout')).total,0);
 assert.equal((await request('/tracks?playlist=mix&q=Capitaine+Flam+Jean+Jacques+Debout')).total,2);
 assert.equal((await request('/tracks?playlist=disney&q=L+Histoire+de+la+vie+Debbie+Davis')).total,1);
 assert.equal((await request('/tracks?playlist=disney&q=L+Histoire+de+la+vie+Michel+Barouille')).total,0);
 const coco=await request('/tracks?playlist=disney&q=Un+Poco+Loco');
 assert.equal(coco.total,1);
 assert.equal(coco.tracks[0].artist,'Andrea Santamaria & Damien Ferrette');
 assert.equal(coco.tracks[0].creditCorrected,true);
 const denver=await request('/tracks?playlist=cartoons&q=Denver');
 assert.ok(denver.tracks.some(t=>t.artist==='Bernard Lorne'));
 assert.ok(denver.tracks.every(t=>t.artist!=='Jean-Claude Corbel'));
 assert.equal((await request('/tracks?playlist=disney&q=A+Whole+New+World')).total,0);
 assert.equal((await request('/tracks?playlist=disney&q=Friend+Like+Me')).total,0);
 assert.equal((await request('/tracks?playlist=disney&q=The+Bare+Necessities')).total,0);
 assert.equal((await request('/tracks?playlist=mix&q=Jeanne+et+Serge')).total,1);
 assert.equal((await request('/tracks?playlist=mix&q=Gangsta+s+Paradise+Coolio')).total,1);
 assert.equal((await request('/tracks?playlist=disney&q=Reflection+Lea+Salonga')).total,0);
 assert.equal((await request('/tracks?playlist=disney&q=Reflexion+Marie+Galey')).total,1);
 assert.equal((await request('/tracks?playlist=disney&q=Go+the+Distance+Roger+Bart')).total,0);
 assert.equal((await request('/tracks?playlist=disney&q=Go+the+Distance+Michael+Bolton')).total,1);
 assert.equal((await request('/tracks?playlist=mix&q=Baby+Mine')).total,2);
 assert.equal((await request('/tracks?playlist=mix&review=duplicates&q=Baby+Mine')).total,0);
 assert.ok(summary.disneyFilms.length>=60);
 const disney=await request('/tracks?playlist=disney&work='+encodeURIComponent('Dumbo'));
 assert.ok(disney.tracks.some(track=>track.title==='Baby Mine'&&track.artist==='Betty Noyes'));
 assert.ok(disney.tracks.every(track=>track.work==='Dumbo'));
 assert.equal((await request('/tracks?playlist=disney&q=Happy+Pharrell+Williams')).total,0);
 assert.ok((await request('/tracks?playlist=disney&q=Nobody+Like+U')).total>0);
 for(const [title,artist] of LIBRARY_VERIFIED_COVERS){
  const result=await request('/tracks?playlist=covers&q='+encodeURIComponent(title));
  assert.ok(result.tracks.some(track=>track.title===title&&track.artist===artist),artist+' / '+title);
  assert.ok(coverEntry(title,artist)?.[2],artist+' / '+title);
 }
 assert.equal(coverEntry('Smooth Criminal','Michael Jackson'),null);
 assert.equal(coverEntry('The Tide Is High','Blondie')[2],'The Paragons');
 const catalog=new Map(LIBRARY_MASTER.map(track=>[track[1]+'|'+track[0],track]));
 assert.equal(screenWorkByRecording.size,SCREEN_WORKS.reduce((total,entry)=>total+entry[3].length,0));
 for(const [recording,credit] of screenWorkByRecording){
  const track=catalog.get(recording);
  assert.ok(track,recording);
  assert.equal(track[4],null,recording);
  assert.ok(credit.work);
 }
 const film=await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love');
 assert.equal(film.tracks.find(track=>track.artist==='Bee Gees')?.work,'La Fièvre du samedi soir');
 assert.equal(film.tracks.find(track=>track.artist==='Bee Gees')?.workSource,'https://www.loc.gov/item/95781649/');
 const recording=film.tracks.find(track=>track.artist==='Bee Gees');
 const reference={id:recording.id,providerId:'1234',explicit:false};
 assert.equal(summary.localAudio,true);
 await request('/verified-preview',{...reference,providerId:'https://example.org/clip.mp3'},'POST',400);
 await request('/verified-preview',reference,'POST',200);
 const coverUrl='https://cdn-images.dzcdn.net/images/cover/test/500x500.jpg';
 assert.equal((await request('/artwork',{action:'remember',rows:[{id:reference.id,url:'https://example.org/false.jpg'}]},'POST',200)).saved,0);
 assert.equal((await request('/artwork',{action:'remember',rows:[{id:reference.id,url:coverUrl}]},'POST',200)).saved,1);
 await app.close();app=null;
 await boot();
 const savedTrack=(await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love')).tracks.find(track=>track.id===reference.id);
 assert.equal(savedTrack.audioReviewed,true);
 assert.equal((await request('')).audioCounts.verified,summary.audioCounts.verified+1);
 assert.equal(savedTrack.artwork,coverUrl);
 assert.equal(savedTrack.preview.artwork,coverUrl);
 assert.ok((await request('/artwork')).covered>=1);
 assert.equal(savedTrack.preview.preview,'/api/music/preview/1234');
 const readyForGame=(await request('/candidates?playlist=films')).tracks.find(track=>track.id===reference.id);
 assert.deepEqual(readyForGame.preview,savedTrack.preview);
 const retry=await request('/preview-retry',{id:reference.id,reason:'playback'},'POST',200);
 assert.equal(retry.attempts,1);assert.ok(retry.nextAt>Date.now());
 const secondRetry=await request('/preview-retry',{id:reference.id,reason:'playback'},'POST',200);
 assert.equal(secondRetry.attempts,2);assert.ok(secondRetry.nextAt>retry.nextAt);
 await app.close();app=null;await boot();
 const deferredTrack=(await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love')).tracks.find(t=>t.id===reference.id);
 assert.equal(deferredTrack.preview.id,'1234');assert.equal(deferredTrack.audioRetryAttempts,2);
 assert.ok((await request('')).audioRetryCounts.scheduled>=1);
 await request('/preview-retry',{id:reference.id,reason:'success'},'POST',200);
 assert.equal((await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love')).tracks.find(t=>t.id===reference.id).audioRetryAt,undefined);
 await request('/verified-preview',{...reference,providerId:null},'POST',200);
 const checked=(await request('/candidates?playlist=films')).tracks.find(track=>track.id===reference.id);
 assert.equal(checked.audioReviewed,true);
 assert.equal(checked.preview,null);
 const series=await request('/tracks?playlist=series&q=Every+Breath+You+Take');
 assert.ok(!series.tracks.some(track=>track.artist==='The Police'));
 const allTracks=await request('/tracks?q=Every+Breath+You+Take');
 assert.equal(allTracks.tracks.find(track=>track.artist==='The Police')?.work,null);
 const added=await request('/tracks?playlist=films&q=A+Million+Dreams');
 assert.equal(added.tracks.find(track=>track.artist==='Hugh Jackman')?.work,'The Greatest Showman');
 const unconfirmed=await request('/tracks?playlist=films&q=Moon+River');
 assert.ok(unconfirmed.tracks.some(track=>track.artist==='Audrey Hepburn'&&track.work==='Diamants sur canapé'&&track.workUnconfirmed));
 const cartoon=await request('/tracks?playlist=cartoons&q=Le+Bleu+lumiere');
 assert.ok(cartoon.tracks.some(track=>/Vaiana/i.test(track.work||'')));
 assert.equal((await request('/tracks?playlist=cartoons&q=How+Far+Ill+Go')).total,0);
 const periods=summary.categories.find(group=>group.id==='decades').playlists;
 assert.equal(periods[0].name,'Années 1960');
 assert.equal(periods.find(item=>item.id.startsWith('year-')).name,'1960');
 assert.ok(periods.every(item=>Number(item.id.split('-').at(-1))>=1960));
 assert.ok((await request('/tracks?period=1950')).total>0);
 for(const type of ['films','series','cartoons']){
  const {tracks}=await request('/tracks?playlist='+type);
  assert.ok(tracks.some(track=>track.work));
 }

 assert.match(summary.import.version,/^[a-f0-9]{12}$/);
 const index=new Map(summary.categories.flatMap(group=>group.playlists).map(item=>[item.name.toLowerCase(),item]));
 const santa=index.get('santa'),indochine=index.get('indochine');
 assert.ok(santa.references>0);
 assert.ok(index.get('florent pagny').references>0);
 assert.ok(index.get('pierre garnier').references>0);
 for(const item of [santa,index.get('hits français'),index.get('hits internationaux')]){
  const result=await request('/tracks?playlist='+item.id);
  assert.equal(result.total,item.references);
  assert.ok(result.tracks.length>0);
  assert.ok(result.tracks.every(track=>track.playlists.includes(item.id)));
 }
 const santaTracks=await request('/tracks?playlist='+santa.id);
 for(const [title,year] of [['La Différence',2024],['Dis-moi oui',2025]]){
  const track=santaTracks.tracks.find(track=>track.title===title);
  assert.equal(track?.year,year);
  assert.ok(track.playlists.includes('year-'+year));
 }
 const disputedCredit=await request('/tracks?playlist=mix&q=Les%20Yeux%20de%20la%20mama');
 assert.ok(disputedCredit.tracks.some(track=>track.artist==='Marc Lavoine'&&track.year===null));
 const sorted=await request('/tracks?playlist=fr&sort=year');
 assert.ok(sorted.tracks.every((track,i)=>!i||track.year>=sorted.tracks[i-1].year));
 const filtered=[
  ['origin=fr&genres=rock&period=1980',track=>track.origins.includes('fr')&&track.genres.includes('rock')&&track.year>=1980&&track.year<1990],
  ['origin=intl&genres=disco&period=1970',track=>track.origins.includes('intl')&&track.genres.includes('disco')&&track.year>=1970&&track.year<1980],
  ['origin=fr&genres=rock&period=year-2020',track=>track.origins.includes('fr')&&track.genres.includes('rock')&&track.year===2020],
  ['genres=rock&genres=pop',track=>track.genres.includes('rock')||track.genres.includes('pop')],
  ['artists='+santa.id+'&artists='+indochine.id,track=>/^(santa|indochine)$/i.test(track.artist)]
 ];
 for(const [query,accept] of filtered){
  const {tracks}=await request('/candidates?'+query);
  assert.ok(tracks.length>0);
  assert.ok(tracks.every(accept));
  assert.equal(tracks.length,new Set(tracks.map(track=>track.id)).size);
  const page=await request('/tracks?'+query);
  assert.equal(page.total,tracks.length);
  if(page.next!==null){
   const second=await request('/tracks?'+query+'&offset='+page.next);
   assert.ok(second.tracks.every(track=>!page.tracks.some(first=>first.id===track.id)));
  }
 }
 assert.equal((await request('/tracks?origin=to-edit',undefined,undefined,400)).error,'Recherche ou filtres invalides.');
 assert.equal((await request('/tracks?origin=intl&artists='+santa.id)).total,0);
 const combined=await request('/candidates?playlist=fr&playlist=rock&combine=mix');
 const union=new Set();
 for(const id of ['fr','rock']){
  for(const track of (await request('/candidates?playlist='+id)).tracks)union.add(track.id);
 }
 assert.equal(combined.tracks.length,union.size);
 assert.deepEqual(new Set(combined.tracks.map(t=>t.id)),union);
 const shortcut=await request('/candidates?playlist=fr&playlist=rock&playlist=1980');
 assert.deepEqual(shortcut.tracks,(await request('/candidates?'+filtered[0][0])).tracks);
 const filters={origin:['fr'],genres:['rock'],period:['1980']};
 const {playlist}=await request('/playlists',{name:'Rock français années 1980',filters});
 const {tracks:initial}=await request('/candidates?playlist='+playlist.id);
 const restricted=await request('/playlists',{name:'Uniquement le rock de 1981',filters:{base:[playlist.id],period:['year-1981']}});
 const narrowed=await request('/candidates?playlist='+restricted.playlist.id);
 assert.ok(narrowed.tracks.every(track=>track.year===1981&&initial.some(entry=>entry.id===track.id)));
 assert.deepEqual(initial,(await request('/candidates?'+filtered[0][0])).tracks);
 await request('/tracks',{id:initial[0].id,excluded:true},'PATCH',200);
 await app.close();app=null;await boot();
 const restored=await request('');
 assert.equal(restored.total,5521);
 assert.equal(restored.references,summary.references-1);
 assert.ok(restored.categories.find(item=>item.id==='custom').playlists.some(item=>item.id===playlist.id));
 assert.equal((await request('/tracks?playlist='+playlist.id)).total,initial.length-1);
 assert.equal((await request('/tracks?playlist='+playlist.id+'&excluded=1')).tracks[0].id,initial[0].id);
 await request('/tracks',{id:initial[0].id,excluded:false},'PATCH',200);
 assert.equal((await request('/tracks?playlist='+playlist.id)).total,initial.length);
 // Mock the public provider; no external service or key is needed in CI.
 let musicFailure='track';
 const realFetch=globalThis.fetch;
 globalThis.fetch=async (input,options)=>{
  const url=new URL(input instanceof Request?input.url:input);
  if(url.hostname==='musicbrainz.org'){
   const source={id:'11111111-1111-4111-8111-111111111111',title:'Titre inédit de test','artist-credit':[{name:'Artiste de test'}]};
   const cover={id:'22222222-2222-4222-8222-222222222222',title:'Titre inédit de recherche','artist-credit':[{name:'Bee Gees'}]};
   const workId='33333333-3333-4333-8333-333333333333';
   if(url.pathname==='/ws/2/recording')return Response.json({count:1,recordings:[source]});
   if(url.pathname==='/ws/2/recording/'+source.id)return Response.json({...source,relations:[{type:'performance',attributes:[],work:{id:workId}}]});
   if(url.pathname==='/ws/2/work/'+workId)return Response.json({id:workId,title:'Composition de test',relations:[{type:'performance',attributes:[],recording:source},{type:'performance',attributes:['cover'],recording:cover}]});
   throw Error('Unexpected MusicBrainz request');
  }
  if(url.hostname!=='api.deezer.com')return realFetch(input,options);
  if(url.pathname==='/playlist/123')return Response.json({title:'Tubes test'});
  if(url.pathname==='/playlist/123/tracks')return Response.json({total:2,data:[
   {id:12345,title:'How Deep Is Your Love',artist:{name:'Bee Gees'}},
   {id:12346,title:'Titre inédit de test',artist:{name:'Artiste de test'}}
  ]});
  if(url.pathname==='/search')return Response.json({total:3,data:[
   {id:12345,title:'How Deep Is Your Love',artist:{name:'Bee Gees'}},
   {id:45678,title:'Titre inédit de recherche',artist:{name:'Bee Gees'}},
   {id:45679,title:'Autre titre',artist:{name:'Autre artiste'}}
  ]});
  if(url.pathname==='/track/12345')return Response.json({id:12345,title:'How Deep Is Your Love',artist:{name:'Bee Gees'}});
  if(url.pathname==='/track/98765')return Response.json({id:98765,title:'Libérée, délivrée',artist:{name:'Anaïs Delva'},preview:'https://cdns-preview-a.dzcdn.net/test.mp3',album:{title:'Test'}});
  if(url.pathname==='/track/12346')return musicFailure==='track'?new Response(null,{status:503}):Response.json({id:12346,title:'Titre inédit de test',artist:{name:'Artiste de test'},album:{id:5,title:'Album test'}});
  if(url.pathname==='/album/5')return musicFailure==='album'?new Response(null,{status:503}):Response.json({id:5,genres:{data:[{name:'Alternative Rock'}]}});
  if(url.pathname==='/track/45678')return Response.json({id:45678,title:'Titre inédit de recherche',artist:{name:'Bee Gees'}});
  if(url.pathname==='/track/98766')return Response.json({id:98766,title:'Libérée, délivrée',artist:{name:'Anaïs Delva (VF)'}});
  if(url.pathname==='/track/98767')return Response.json({id:98767,title:'Titre indépendant',artist:{name:'Artiste test ISRC'},isrc:'FRABC2600001'});
  if(url.pathname==='/track/98768')return Response.json({id:98768,title:'Titre indépendant (réédition)',artist:{name:'Artiste test ISRC'},isrc:'FRABC2600001'});
  throw Error('Unexpected provider request');
 };
 try{
  const suggestions=await request('/version-previews?title=How+Deep+Is+Your+Love&artist=Bee+Gees');
  assert.deepEqual(suggestions.matches.map(({providerId,hasPreview})=>({providerId,hasPreview})),
   [{providerId:'12345',hasPreview:false}]);
  await request('/version-previews?title=How+Deep+Is+Your+Love',undefined,'GET',400);
  const manualId=(await request('/tracks?playlist=disney&q=Liberee+delivree')).tracks[0].id;
  const manual=await request('/manual-preview',{id:manualId,action:'inspect',link:'https://www.deezer.com/fr/track/98765'},'POST',200);
  assert.equal(manual.hit.id,'98765');
  await request('/manual-preview',{id:manualId,action:'inspect',link:'https://example.org/track/98765'},'POST',400);
  await request('/manual-preview',{id:manualId,action:'confirm',link:'98765'},'POST',200);
  await request('/verified-preview',{id:manualId,explicit:false,providerId:'1234'},'POST',200);
  const locked=(await request('/tracks?playlist=disney&q=Liberee+delivree')).tracks.find(t=>t.id===manualId);
  assert.equal(locked.manualAudio,true);assert.equal(locked.preview.id,'98765');
  await request('/manual-preview',{id:manualId,action:'confirm',link:'12345'},'POST',409);
  const manualCardPath='/track-card?id='+encodeURIComponent(manualId);
  let manualCard=await request(manualCardPath);
  await request('/manual-preview',{id:manualId,action:'confirm',link:'98766',revision:manualCard.revision},'POST',200);
  manualCard=await request(manualCardPath);
  assert.equal(manualCard.track.deezerId,'98766');
  assert.equal(manualCard.track.preview,null);
  assert.equal(manualCard.track.manualAudio,true);
  assert.equal(manualCard.history[0].source,'Deezer, association confirmée');
  await request('/correction',{id:manualId,action:'restore',revision:manualCard.revision},'PATCH',200);
  assert.equal((await request(manualCardPath)).track.preview.id,'98765');

  const {playlist:cinemaReport}=await request('/playlists',{name:'Cinéma — rapport import',filters:{base:['films']}});
  const {playlist:nestedReport}=await request('/playlists',{name:'Cinéma années 70 — rapport import',filters:{base:[cinemaReport.id],period:['1970']}});
  const inspected=await request('/deezer-import',{id:'123',action:'inspect'},'POST',200);
  const existingRow=inspected.rows.find(row=>row.providerId==='12345'),newRow=inspected.rows.find(row=>row.providerId==='12346');
  assert.equal(existingRow.existingInLibrary,true);
  assert.ok(existingRow.existingPlaylists.some(p=>p.id==='films'));
  assert.ok(existingRow.existingPlaylists.some(p=>p.id===cinemaReport.id));
  assert.ok(existingRow.existingPlaylists.some(p=>p.id===nestedReport.id));
  assert.ok(!existingRow.existingPlaylists.some(p=>p.id==='mix'));
  assert.equal(newRow.existingInLibrary,false);
  assert.deepEqual(newRow.existingPlaylists,[]);
  assert.equal(inspected.duplicates,0);
  assert.equal(inspected.excluded,0);
  assert.equal(inspected.existing,1);assert.equal(inspected.added,1);
  assert.equal((await request('')).total,5521);
  const imported=await request('/deezer-import',{id:'123',action:'apply'},'POST',200);
  assert.equal((await request('')).total,5522);
  const tracks=await request('/candidates?playlist='+imported.playlistId);
  const own=await request('/candidates?playlist=mix&scope=imports');
  assert.deepEqual(own.tracks.map(t=>t.id).sort(),tracks.tracks.map(t=>t.id).sort());
  assert.equal((await request('/candidates?playlist=mix&scope=mp3')).tracks.length,0);
  const eighties=(await request('/candidates?playlist=var&playlist=1980&scope=all')).tracks;
  assert.ok(eighties.length>0&&eighties.every(t=>t.year>=1980&&t.year<1990&&t.playlists.includes('var')));
  const filteredOwn=(await request('/candidates?playlist=var&playlist=1980&scope=imports')).tracks;
  assert.deepEqual(filteredOwn.map(t=>t.id),eighties.filter(t=>own.tracks.some(i=>i.id===t.id)).map(t=>t.id));
  assert.equal(tracks.tracks.length,2);
  assert.ok(tracks.tracks.some(track=>track.deezerId==='12346'&&track.classificationReview===true&&track.classificationSource==='unknown'));
  assert.ok((await request('')).musicClassificationReview>=1);
  const checks=await request('/tracks?playlist=mix&review=genre&q=Titre+inédit+de+test');
  assert.equal(checks.total,1);assert.equal(checks.tracks[0].classificationReview,true);
  assert.equal((await request('/tracks?playlist=mix&review=year&q=Titre+inédit+de+test')).total,1);
  assert.equal((await request('/tracks?playlist=mix&review=artwork&q=Titre+inédit+de+test')).total,1);
  assert.equal((await request('/tracks?playlist=mix&review=audio&q=Titre+inédit+de+test')).total,1);
  assert.ok((await request('')).reviewCounts.genre>=1);
  assert.equal((await request('/assistant',{action:'classify'},'POST',200)).remaining,0);
  const partial=await request('/assistant',{action:'enrich'},'POST',200);
  assert.deepEqual(partial,{processed:1,deferred:1,remaining:1});
  musicFailure='album';
  const deferred=await request('/assistant',{action:'enrich'},'POST',200);
  assert.deepEqual(deferred,{processed:0,deferred:1,remaining:1});
  const retained=(await request('/tracks?playlist=mix&q=Titre+inédit+de+test')).tracks[0];
  assert.equal(retained.album,'Album test');assert.equal(retained.deezerId,'12346');
  await app.close();app=null;await boot();
  musicFailure='';
  const recovered=await request('/assistant',{action:'enrich'},'POST',200);
  assert.deepEqual(recovered,{processed:1,deferred:0,remaining:0});
  assert.equal((await request('/assistant',{action:'classify'},'POST',200)).remaining,0);
  const enriched=(await request('/tracks?playlist=rock&q=Titre+inédit+de+test')).tracks[0];
  assert.equal(enriched.classificationReview,false);assert.deepEqual(enriched.genreLabels,['Alternative Rock']);
  await app.close();app=null;await boot();
  const second=await request('/deezer-import',{id:'123',action:'apply'},'POST',200);
  assert.equal(second.playlistId,imported.playlistId);
  assert.ok(second.rows.every(row=>row.existingInLibrary&&row.existingPlaylists.some(p=>p.id===imported.playlistId)));
  assert.equal((await request('')).total,5522);
  await request('/deezer-import',{action:'undo'},'POST',200);
  assert.equal((await request('')).total,5522);
  const page=await request('/discovery?mode=artist&q=Bee+Gees');
  assert.equal(page.rows.length,2);assert.equal(page.rows.find(r=>r.providerId==='12345').status,'existing');
  assert.equal(page.rows.find(r=>r.providerId==='45678').status,'new');
  const before=await request('');
  const added=await request('/discovery',{ids:['45678']},'POST',200);
  assert.equal(added.results[0].status,'added');
  assert.equal((await request('')).total,before.total+1);
  assert.equal((await request('')).deezerSources.length,before.deezerSources.length);
  const repeat=await request('/discovery',{ids:['45678']},'POST',200);
  assert.equal(repeat.results[0].status,'existing');
  assert.equal((await request('')).total,before.total+1);
  await app.close();app=null;await boot();
  assert.equal((await request('/discovery?mode=artist&q=Bee+Gees')).rows.find(r=>r.providerId==='45678').status,'existing');
  const source=(await request('/tracks?playlist=mix&q=Titre+inédit+de+test')).tracks[0];
  const version=(await request('/tracks?playlist=mix&q=Titre+inédit+de+recherche')).tracks[0];
  const countBeforeDedup=(await request('')).total;
  const aliasImport=await request('/discovery',{ids:['98766']},'POST',200);
  assert.equal(aliasImport.results[0].status,'conflict');
  assert.equal((await request('')).total,countBeforeDedup);
  const sameRecording=await request('/discovery',{ids:['98767','98768']},'POST',200);
  assert.equal(sameRecording.results.filter(row=>row.status==='added').length,1);
  assert.equal((await request('')).total,countBeforeDedup+1);
  const recordingId='22222222-2222-4222-8222-222222222222';
  assert.equal((await request('/assistant',{action:'relations',id:source.id},'POST',200)).result.versions[0].kind,'cover');
  assert.equal((await request('/tracks?playlist=covers&q=Titre+inédit+de+recherche')).total,0);
  await request('/assistant',{action:'confirm-cover',id:source.id,recordingId:'44444444-4444-4444-8444-444444444444'},'POST',400);
  const confirmed=await request('/assistant',{action:'confirm-cover',id:source.id,recordingId},'POST',200);
  const originalCard=await request('/track-card?id='+encodeURIComponent(source.id));
  const coverCard=await request('/track-card?id='+encodeURIComponent(version.id));
  assert.equal(originalCard.versionTracks[0].id,version.id);
  assert.equal(originalCard.versionTracks[0].relation,'Reprise validée');
  assert.equal(coverCard.versionTracks[0].id,source.id);
  assert.equal(coverCard.versionTracks[0].relation,'Original validé');

  assert.equal(confirmed.coverId,version.id);
  const pair=()=>request('/candidates?playlist=covers');
  assert.equal((await pair()).tracks.find(row=>row.id===version.id).confirmedCover.originalId,source.id);
  await app.close();app=null;await boot();
  assert.equal((await pair()).tracks.find(row=>row.id===version.id).confirmedCover.originalId,source.id);
  await request('/tracks',{id:source.id,excluded:true},'PATCH',200);
  assert.ok(!(await pair()).tracks.some(row=>row.id===version.id));
  await request('/tracks',{id:source.id,excluded:false},'PATCH',200);
  assert.ok((await pair()).tracks.some(row=>row.id===version.id));
  await request('/assistant',{action:'remove-cover',id:version.id},'POST',200);
  assert.ok(!(await pair()).tracks.some(row=>row.id===version.id));
  const seed=(await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love')).tracks.find(row=>row.artist==='Bee Gees');
  const complete=await request('/classification-transfer?scope=all&limit=0');
  assert.equal(complete.tracks.length,complete.total);assert.ok(complete.total>=5000);
  assert.equal(complete.next,null);
  assert.ok(Buffer.byteLength(JSON.stringify(complete))<32*1024*1024);
  assert.equal(new Set(complete.tracks.map(t=>t.id)).size,complete.total);
  assert.ok(complete.tracks.every(t=>t.base.media&&Object.hasOwn(t.base.media,'artworkUrl')&&Object.hasOwn(t.base.media,'previewUrl')));
  const exported=await request('/classification-transfer?scope=selection&playlist=films&limit=0');
  assert.equal(exported.schema,'declic-classification-export-v2');
  assert.ok(exported.instructions.length&&exported.reference.editableTags.includes('rock'));
  const record=exported.tracks.find(t=>t.id===seed.id);
  assert.ok(record);assert.equal(record.base.year,seed.year);
  const correction={id:record.id,base:record.base,changes:{year:1978},confidence:'high',sources:['https://example.org/test'],reason:'Test simulé'};
  const bundle={schema:'declic-classification-patch-v2',corrections:[correction]};
  const transfer=(data,status=200)=>request('/classification-transfer',data,'POST',status);
  assert.equal((await transfer({action:'inspect',bundle})).rows[0].status,'ready');
  assert.equal((await transfer({action:'inspect',bundle:{...bundle,corrections:[correction,correction]}})).rows[0].status,'invalid');
  assert.equal((await transfer({action:'apply',bundle,selected:[record.id]})).applied,1);
  assert.equal((await transfer({action:'inspect',bundle})).rows[0].status,'conflict');
  assert.equal((await request('/classification-transfer?action=history')).history[0].count,1);
  assert.equal((await transfer({action:'undo'})).restored,1);
  assert.equal((await transfer({action:'inspect',bundle})).rows[0].status,'ready');
  await request('/correction',{id:seed.id,action:'save',changes:{title:'HOW DEEP IS YOUR LOVE',year:1978,tags:['rock','intl']}},'PATCH',200);
  const edited=(await request('/tracks?playlist=rock&q=How+Deep+Is+Your+Love')).tracks.find(row=>row.id===seed.id);
  assert.equal(edited.title,'HOW DEEP IS YOUR LOVE');assert.equal(edited.year,1978);assert.ok(edited.playlists.includes('year-1978'));assert.ok(!edited.playlists.includes('year-1977'));assert.ok(edited.playlists.includes('films'));assert.equal(edited.manualCorrection,true);
  assert.equal((await request('/tracks?playlist=mix&review=corrected&q=How+Deep+Is+Your+Love')).tracks.find(row=>row.id===seed.id).manualCorrection,true);
  await request('/correction',{id:seed.id,action:'save',changes:{title:'Autre chanson'}},'PATCH',400);
  await request('/correction',{id:seed.id,action:'save',changes:{tags:['films']}},'PATCH',400);
  await request('/correction',{id:seed.id,action:'save',changes:{screenTags:['films'],work:''}},'PATCH',400);
  await request('/correction',{id:seed.id,action:'save',changes:{screenTags:['films','tv'],work:'La Fièvre du samedi soir'}},'PATCH',200);
  assert.ok((await request('/tracks?playlist=tv&q=How+Deep+Is+Your+Love')).tracks.some(row=>row.id===seed.id&&row.work==='La Fièvre du samedi soir'));
  await request('/deezer-import',{id:'123',action:'apply'},'POST',200);
  await app.close();app=null;await boot();
  assert.equal((await request('/tracks?playlist=rock&q=How+Deep+Is+Your+Love')).tracks.find(row=>row.id===seed.id).year,1978);
  const cardPath='/track-card?id='+encodeURIComponent(seed.id);
  const cardBefore=await request(cardPath);
  assert.equal(cardBefore.track.year,1978);assert.ok(cardBefore.history.length);
  assert.ok(cardBefore.track.protectedFields.includes('year'));
  assert.equal(cardBefore.analysis,null);
  await request('/correction',{id:seed.id,action:'save',revision:cardBefore.revision,changes:{originalYear:1977,recordingYear:1976,releaseYear:2000,versionType:'studio',album:'Édition test',language:'en'}},'PATCH',200);
  const updated=await request(cardPath);
  assert.equal(updated.track.originalYear,1977);assert.equal(updated.track.recordingYear,1976);assert.equal(updated.track.releaseYear,2000);assert.equal(updated.track.year,1978);
  assert.equal(updated.track.album,'Édition test');assert.ok(updated.track.protectedFields.includes('album'));assert.equal(updated.history[0].action,'manual');
  assert.ok(updated.history[0].changes.some(c=>c.field==='releaseYear'&&c.after===2000));
  await request('/correction',{id:seed.id,action:'save',revision:cardBefore.revision,changes:{language:'fr'}},'PATCH',409);
  await request('/correction',{id:seed.id,action:'save',changes:{recordingYear:3000}},'PATCH',400);
  await request('/correction',{id:seed.id,action:'unlock',field:'album',revision:updated.revision},'PATCH',200);
  const unlocked=await request(cardPath);assert.ok(!unlocked.track.protectedFields.includes('album'));assert.equal(unlocked.track.releaseYear,2000);
  await app.close();app=null;await boot();
  const persisted=await request(cardPath);assert.equal(persisted.track.releaseYear,2000);assert.equal(persisted.history[0].action,'unlock');
  await request('/correction',{id:seed.id,action:'restore',revision:persisted.revision},'PATCH',200);
  assert.equal((await request(cardPath)).track.album,'Édition test');
  let artworkCard=await request(cardPath);
  await request('/card-artwork',{id:seed.id,revision:artworkCard.revision,image:'data:image/jpeg;base64,AA=='},'POST',400);
  assert.equal((await request(cardPath)).revision,artworkCard.revision);
  const bytes=Buffer.from([255,216,255,224,255,217]);
  await request('/card-artwork',{id:seed.id,revision:artworkCard.revision,image:'data:image/jpeg;base64,'+bytes.toString('base64')},'POST',200);
  artworkCard=await request(cardPath);
  assert.ok(artworkCard.track.protectedFields.includes('artwork'));
  const picture=artworkCard.track.artwork;
  assert.match(picture,/^\/api\/music\/card-artwork\//);
  await app.close();app=null;await boot();
  const image=await fetch(origin+picture);
  assert.equal(image.headers.get('content-type'),'image/jpeg');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()),bytes);
  await request('/correction',{id:seed.id,action:'save',revision:artworkCard.revision,changes:{playlistMembership:{[cinemaReport.id]:false}}},'PATCH',200);
  assert.ok(!(await request('/tracks?playlist='+cinemaReport.id+'&q=How+Deep+Is+Your+Love')).tracks.some(t=>t.id===seed.id));
  const cardWithOverrides=await request(cardPath);
  assert.equal(cardWithOverrides.savedPlaylists.find(p=>p.id===cinemaReport.id).member,false);
  await request('/correction',{id:seed.id,action:'restore',revision:cardWithOverrides.revision},'PATCH',200);
  assert.equal((await request(cardPath)).savedPlaylists.find(p=>p.id===cinemaReport.id).member,true);
  const beforeReview=await request(cardPath);
  await request('/correction',{id:seed.id,action:'save',revision:beforeReview.revision,changes:{
   fieldReview:{field:'recordingMbid',status:'verified',source:''}
  }},'PATCH',400);
  await request('/correction',{id:seed.id,action:'save',revision:beforeReview.revision,changes:{
   fieldReview:{field:'recordingMbid',status:'missing',source:'Catalogue MusicBrainz'}
  }},'PATCH',200);
  const reviewed=await request(cardPath);
  assert.equal(reviewed.reviews.recordingMbid.status,'missing');
  assert.equal(reviewed.track.recordingMbid,null);
  assert.ok(reviewed.history[0].changes.some(c=>c.field==='review:recordingMbid'&&c.after==='missing'));
  await request('/correction',{id:seed.id,action:'restore',revision:reviewed.revision},'PATCH',200);
  assert.equal((await request(cardPath)).reviews.recordingMbid,undefined);


  await request('/correction',{id:seed.id,action:'reset'},'PATCH',200);
  const restoredSeed=(await request('/tracks?playlist=films&q=How+Deep+Is+Your+Love')).tracks.find(row=>row.id===seed.id);
  assert.equal(restoredSeed.title,seed.title);assert.equal(restoredSeed.year,seed.year);assert.equal(restoredSeed.manualCorrection,false);
 }finally{globalThis.fetch=realFetch;}
});
