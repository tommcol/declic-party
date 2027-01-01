import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

function testWave(duration=30){
 const rate=16000,samples=Math.round(rate*duration),wave=Buffer.alloc(44+samples*2);
 wave.write('RIFF',0);wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
 wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
 wave.writeUInt32LE(rate,24);wave.writeUInt32LE(rate*2,28);wave.writeUInt16LE(2,32);
 wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(samples*2,40);
 for(let i=0;i<samples;i++)wave.writeInt16LE(Math.round(6000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
 return wave;
}
const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-player-reconnect-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;
try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const credential='a'.repeat(64);
 async function post(path,data){
  const response=await fetch(origin+path,{method:'POST',
   headers:{origin,authorization:'Bearer '+credential,'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const {active:{code,token}}=await post('/api/evening',{expected:null,id:crypto.randomUUID()});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 let latest,teamPlan;
 control.on('message',raw=>{
  const message=JSON.parse(raw.toString());
  if(message.state)latest=message.state;
  if(message.teamPlan)teamPlan=message.teamPlan;
 });
 await once(control,'open');
 const send=(type,details={})=>control.send(JSON.stringify({type,...details}));
 send('host',{token});
 async function state(predicate,label,timeout=7000){
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline){
   if(latest&&predicate(latest))return latest;
   await sleep(20);
  }
  assert.fail('État manquant : '+label);
 }
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const hostContext=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await hostContext.addInitScript(()=>localStorage.setItem('declic.showQuality',JSON.stringify('light')));
 const host=await hostContext.newPage();
 host.setDefaultTimeout(15000);
 await host.addInitScript(key=>{
  localStorage.setItem('declic.hostKey',JSON.stringify(key));
  window.testCartStarts=0;
  window.testTvOwners=[];
  window.testAudioChannel=new BroadcastChannel('declic-screen');
  window.testAudioChannel.addEventListener('message',({data})=>{
   if(data.type==='tv-audio-owner'&&data.owner)window.testTvOwners.push(data.owner);
  });
  window.testExcerptStarts=[];
  window.testExcerptStops=0;
  const stop=AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop=function(...args){
   const result=stop.apply(this,args);
   if(!args.length&&this.loop&&Math.abs((this.buffer?.duration||0)-30)<.01)window.testExcerptStops++;
   return result;
  };
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   const result=start.apply(this,args);
   if(Math.abs((this.buffer?.duration||0)-.731)<.001)window.testCartStarts++;
   if(this.loop&&Math.abs((this.buffer?.duration||0)-30)<.01)
    window.testExcerptStarts.push({offset:args[1]||0,at:Date.now()});
   return result;
  };
 },credential);
 const wave=testWave();
 const audioRequests=[];
 await host.route('**/api/music/preview/*',route=>{
  audioRequests.push(new URL(route.request().url()).pathname);
  return route.fulfill({contentType:'audio/wav',body:wave});
 });
 await host.route('**/api/music/local/**',route=>{
  audioRequests.push(new URL(route.request().url()).pathname);
  return route.fulfill({contentType:'audio/wav',body:wave});
 });
 mobile.setDefaultTimeout(7500);
 const captures=process.env.DECLIC_PHONE_CAPTURES;
 if(captures)await mkdir(captures,{recursive:true});
 const errors=[];
 const compactReceipts=[];
 mobile.on('websocket',socket=>socket.on('framereceived',({payload})=>{
  if(typeof payload!=='string'||!payload.startsWith('{'))return;
  const message=JSON.parse(payload);
  if(message.type==='round-answer')compactReceipts.push(message);
 }));
 mobile.on('pageerror',error=>errors.push(error.message));
 host.on('pageerror',error=>errors.push(error.message));
 const playerName='Camille mobile';
 await mobile.goto(origin+'/join?code='+code);
 await mobile.locator('#join-name').fill(playerName);
 await mobile.locator('#join-form button[type=submit]').click();
 const joined=await state(s=>s.teams.some(player=>player.name===playerName),'inscription');
 const playerId=joined.teams.find(player=>player.name===playerName).id;
 await post('/api/rehearsal/players',{type:'start',count:3});

 const anchor={id:'anchor',title:'Ancre',artist:'Studio',year:1960};
 const art=['a','b','c','d'].map(name=>'https://cover.dzcdn.net/'+name);
 for(const page of [mobile,host])await page.route('https://cover.dzcdn.net/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',
  body:'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="gold"/></svg>'}));
 const games=[
  ['bingo',{bingo:true,bingoQcm:true},{},'answer','Mélodie 0',/Réponse enregistrée/,/Bonne réponse|Titre absent de votre carton/],
  ['timeline',{timelineMode:'individual',timelineAnchor:anchor},{target:'timeline'},'answer','1',/Réponse enregistrée/,/Bien placé !/],
  ['covers',{},{target:'coverChoice',answer:'A',options:['A','B','C','D'],optionArtwork:art,artwork:art[0]},
   'answer','A',/Réponse reçue/,/Bonne réponse/],
  ['blind',{},{},'answer','Mélodie 0',/Réponse reçue|Réponse enregistrée/,/Mélodie 0/],
  ['coversQuiz',{},{target:'coversQuiz'},'answer','Mélodie 0',/Réponse reçue/,/Bonne réponse/],
  ['survival',{survival:true},{},'answer','Mélodie 0',/Réponse enregistrée/,/Vie conservée/],
  ['chain',{chain:true,chainCycle:6},{},'answer','Mélodie 0',/Réponse reçue|Réponse enregistrée/,/points à risque/],
  ['tyrolien',{},{},'answer','Mélodie 0',/Réponse reçue|Réponse enregistrée/,/Bonne réponse/]
 ];
 for(const [musicGame,settings,details,action,value,receipt,verdict] of games){
  const count=settings.bingo?40:settings.timelineMode?5:settings.chain?7:1;
  const questions=Array.from({length:count},(_,index)=>{
   const title='Mélodie '+index;
   const local=['blind','bingo','timeline','chain'].includes(musicGame);
   const track=String(1000+index);
   return {id:musicGame+'-'+index,kind:'audio',universe:'music',title,artist:'Studio',
    ...(local?{trackId:'local-'+track.padStart(32,'0'),provider:'MP3 local',clipStart:12}:
     {trackId:track,provider:'Deezer',link:'https://www.deezer.com/track/'+track}),
    year:1970+index,target:'title',answer:title,prompt:'Quel titre ?',
    options:[title,'Autre titre','Troisième titre','Quatrième titre'],points:100,duration:settings.timelineMode?10:25,...details};
  });
  const questionId=questions[0].id;
  await mobile.setViewportSize(musicGame==='bingo'||musicGame==='covers'?{width:320,height:680}:{width:390,height:844});
  await post('/api/rooms',{room:code,token,musicGame,questions,settings,input:'qcm'});
  const inGame=s=>s.musicGame===musicGame;
  await state(s=>inGame(s)&&s.phase==='lobby',musicGame+' salon');
  if(musicGame==='tyrolien'){
   send('teams-config',{count:2});
   send('teams-mode',{mode:'auto'});
   send('teams-shuffle');
   await state(()=>teamPlan?.groups.length===2&&teamPlan.groups.every(group=>group.members.length),musicGame+' équipes');
  }
  // Start through the real host UI: the browser must load/decode the excerpt first.
  await host.goto(origin);
  await host.locator('[data-action="resume-evening"]:enabled').click();
  const beforeAudio=audioRequests.length;
  await host.locator('[data-action="play"]:enabled').click();
  const started=await state(s=>inGame(s)&&s.phase==='playing',musicGame+' départ',15000);
  assert.ok(audioRequests.slice(beforeAudio).some(url=>url===(
   ['blind','bingo','timeline','chain'].includes(musicGame)?'/api/music/local/'+'1000'.padStart(32,'0')+'/12':'/api/music/preview/1000'
  )),musicGame+' source audio correcte');
  await host.waitForFunction(()=>window.testExcerptStarts.length>0);
  const first=await host.evaluate(()=>window.testExcerptStarts[0]);
  assert.ok(first.offset>=0&&first.offset<1,musicGame+' départ synchronisé');
  if(musicGame==='blind'){
   await sleep(900);
   send('pause');
   const paused=await state(s=>inGame(s)&&s.phase==='paused','audio en pause');
   await sleep(350);
   send('resume');
   await state(s=>inGame(s)&&s.phase==='playing','audio repris');
   await host.waitForFunction(()=>window.testExcerptStarts.length===2);
   const second=await host.evaluate(()=>window.testExcerptStarts[1]);
   assert.ok(second.offset>=paused.audioElapsed/1000-.1&&second.offset<paused.audioElapsed/1000+1);
   const openingCart=host.waitForEvent('popup');
   await host.locator('.desk-shell [data-action="cartoucheur-open"]').click();
   const cart=await openingCart;
   await cart.locator('.cartoucheur-status').getByText('Connecté à la soirée').waitFor();
   await host.locator('dialog.modal [data-action="close-modal"]').click();
   const upload=cart.locator('input[data-cart-upload="sound"]');
   await upload.setInputFiles({name:'Essai personnel.wav',mimeType:'audio/wav',buffer:testWave(.731)});
   const personal=cart.getByRole('button',{name:'Essai personnel.wav',exact:true});
   await personal.waitFor();
   await upload.setInputFiles({name:'Essai illisible.wav',mimeType:'audio/wav',buffer:Buffer.from('WAV invalide')});
   const broken=cart.getByRole('button',{name:'Essai illisible.wav',exact:true});
   await broken.waitFor();
   await cart.reload();
   await cart.locator('.cartoucheur-status').getByText('Connecté à la soirée').waitFor();
   await personal.waitFor();
   await cart.getByRole('combobox',{name:'Banque sonore'}).selectOption('kenney');
   const cue=cart.locator('[data-action="cartoucheur-fire"][data-value="kenney-confirm"]');
   await host.context().route('**/cartoucheur-audio/confirmation_001.ogg',route=>
    route.fulfill({contentType:'audio/wav',body:testWave(.731)}));
   // Same-browser cast mode: exactly one audio owner, no restart of the song.
   async function openTv(){
    const page=await host.context().newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
     window.testExcerptStarts=[];
     window.testExcerptStops=0;
     window.testCartStarts=0;
     const stop=AudioBufferSourceNode.prototype.stop;
     AudioBufferSourceNode.prototype.stop=function(...args){
      const result=stop.apply(this,args);
      if(!args.length&&this.loop&&Math.abs((this.buffer?.duration||0)-30)<.01)window.testExcerptStops++;
      return result;
     };
     const connect=AudioBufferSourceNode.prototype.connect;
     AudioBufferSourceNode.prototype.connect=function(node,...args){
      if(this.loop&&Math.abs((this.buffer?.duration||0)-30)<.01)window.testExcerptGain=node;
      return connect.call(this,node,...args);
     };
     const start=AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args);
      if(Math.abs((this.buffer?.duration||0)-.731)<.001)window.testCartStarts++;
      if(this.loop&&Math.abs((this.buffer?.duration||0)-30)<.01)
       window.testExcerptStarts.push({offset:args[1]||0,at:Date.now()});
      return result;
     };
    });
    await page.route('**/api/music/local/**',route=>route.fulfill({contentType:'audio/wav',body:wave}));
    await page.goto(origin+'/tv?code='+code);
    await page.frameLocator('iframe').locator('#app').waitFor();
    return page;
   }
   const tv=await openTv();
   const muteTv=await openTv();
   const muteCanvas=muteTv.frames().find(frame=>frame.url().includes('canvas=1'));
   assert.ok(muteCanvas);
   await muteTv.frameLocator('iframe').locator('[data-tv-live-round]').waitFor();
   const sound=tv.locator('.tv-display-audio');
   const previousStops=await host.evaluate(()=>window.testExcerptStops);
   await sound.click();
   await tv.waitForFunction(()=>document.querySelector('.tv-display-audio')?.getAttribute('aria-pressed')==='true');
   await host.waitForFunction(n=>window.testExcerptStops>n,previousStops);
   const canvas=tv.frames().find(frame=>frame.url().includes('canvas=1'));
   assert.ok(canvas);
   await canvas.waitForFunction(()=>window.testExcerptStarts.length===1);
   const onTV=await canvas.evaluate(()=>window.testExcerptStarts[0]);
   assert.ok(onTV.offset>=second.offset&&onTV.offset<20);
   assert.equal(await host.evaluate(()=>window.testExcerptStarts.length),2,'Le PC reste silencieux quand la TV possède le son');
   const initialGain=await canvas.evaluate(()=>window.testExcerptGain.gain.value);
   await host.locator('[data-mix="excerpt"]').evaluate(input=>{
    input.value='25';
    input.dispatchEvent(new Event('input',{bubbles:true}));
   });
   await canvas.waitForFunction(initial=>Math.abs(window.testExcerptGain.gain.value/initial-1/3)<.01,initialGain);
   await cue.click();
   await canvas.waitForFunction(()=>window.testCartStarts===1);
   await sleep(900);
   assert.deepEqual(await canvas.evaluate(()=>[window.testCartStarts,window.testExcerptStarts.length,window.testExcerptStops]),[1,1,0]);
   assert.deepEqual(await muteCanvas.evaluate(()=>[window.testCartStarts,window.testExcerptStarts.length]),[0,0]);
   assert.equal(await host.evaluate(()=>window.testCartStarts),0);

   await broken.click();
   await tv.frameLocator('iframe').locator('#toast').getByText('Ce son est illisible.',{exact:false}).waitFor();
   assert.equal(await canvas.evaluate(()=>window.testCartStarts),1);
   await personal.click();
   await canvas.waitForFunction(()=>window.testCartStarts===2);
   assert.deepEqual(await canvas.evaluate(()=>[window.testExcerptStarts.length,window.testExcerptStops]),[1,0]);
   assert.equal(await muteCanvas.evaluate(()=>window.testCartStarts),0);
   assert.equal(await host.evaluate(()=>window.testCartStarts),0);
   assert.equal(await cart.locator('#cartoucheur-code').count(),0);
   console.log('Cartoucheur : WAV personnel importé et conservé, erreur de décodage signalée, extrait continu.');

   let releaseSound;
   const holdSound=new Promise(resolve=>{releaseSound=resolve;});
   let notifySound;
   const startedSound=new Promise(resolve=>{notifySound=resolve;});
   // Hold the personal file on TV1 until after TV2 takes ownership.
   await tv.route('**/api/cartoucheur/media/**',async route=>{
    notifySound();
    await holdSound;
    await route.fulfill({contentType:'audio/wav',body:testWave(.731)});
   },{times:1});
   // The intentional replay must be outside the 240 ms duplicate-cue gate.
   await sleep(300);
   await personal.click();
   await Promise.race([startedSound,sleep(5000).then(()=>assert.fail('Chargement du son personnel absent'))]);
   const secondSound=muteTv.locator('.tv-display-audio');
   await secondSound.click();
   await muteCanvas.waitForFunction(()=>window.testExcerptStarts.length===1);
   await canvas.waitForFunction(()=>window.testExcerptStops===1);
   releaseSound();
   assert.ok(Math.abs((await muteCanvas.evaluate(()=>window.testExcerptGain.gain.value))/initialGain-1/3)<.01);
   const secondTvStart=await muteCanvas.evaluate(()=>window.testExcerptStarts[0]);
   assert.ok(secondTvStart.offset>=onTV.offset&&secondTvStart.offset<22);
   await host.waitForFunction(()=>window.testTvOwners.length===2);
   await host.evaluate(url=>window.testAudioChannel.postMessage({
    type:'tv-sound-asset',owner:window.testTvOwners[0],url
   }),'/cartoucheur-audio/confirmation_001.ogg');
   await sleep(350);
   assert.equal(await muteCanvas.evaluate(()=>window.testCartStarts),0,'Un son destiné à la première TV ne doit pas suivre le transfert');
   await cue.click();
   await muteCanvas.waitForFunction(()=>window.testCartStarts===1);
   assert.equal(await canvas.evaluate(()=>window.testCartStarts),2);
   assert.equal(await host.evaluate(()=>window.testCartStarts),0);
   assert.equal(await tv.frameLocator('iframe').locator('#toast.show').filter({hasText:/aborted|interrompu/i}).count(),0);

   await secondSound.click();
   await host.waitForFunction(()=>window.testExcerptStarts.length===3);
   const back=await host.evaluate(()=>window.testExcerptStarts[2]);
   assert.ok(back.offset>=secondTvStart.offset&&back.offset<25);
   // Replay after the anti-duplicate window on both the cartoucheur and host.
   await sleep(300);
   await cue.click();
   await host.waitForFunction(()=>window.testCartStarts===1);
   assert.equal(await canvas.evaluate(()=>window.testCartStarts),2);
   assert.equal(await muteCanvas.evaluate(()=>window.testCartStarts),1);
   await muteTv.close();
   await tv.close();
   await cart.close();
   console.log('Cartoucheur : un seul jingle sur la sortie active, transfert TV1 → TV2 → régie sans retour au début de l’extrait.');
   console.log('Blind test : transfert PC → TV → PC, position conservée et pas de double lecture');
  }
  console.log(musicGame+' : décodage et lecture Web Audio via régie (source synthétique)');
  const banner=mobile.locator(`[data-phone-game="${musicGame}"][data-phone-round-state="open"]`);
  await banner.getByText('Réponses ouvertes',{exact:true}).waitFor();
  assert.match(await banner.textContent(),/Manche 1/);
  const announcement=mobile.locator('#phone-round-announcer[role="status"]');
  await announcement.getByText('Réponses ouvertes.',{exact:true}).waitFor({state:'attached'});
  await announcement.evaluate(node=>{node.dataset.testPersistent='yes';});
  if(captures)await mobile.screenshot({path:join(captures,musicGame+'-manche.png')});
  const receiptCount=compactReceipts.length;
  const choice=mobile.locator(`[data-action="${action}"][data-value="${value}"]:enabled`);
  if(musicGame==='covers'){
   await choice.focus();
   await mobile.keyboard.press('Enter');
  }else await choice.click();
  const stage=mobile.locator('.phone-shell .stage');
  await stage.getByRole('status').filter({hasText:receipt}).first().waitFor();
  await announcement.getByText('Réponse enregistrée.',{exact:true}).waitFor({state:'attached'});
  assert.equal(await announcement.getAttribute('data-test-persistent'),'yes');
  if(settings.bingo){
   const frames=compactReceipts.slice(receiptCount);
   assert.equal(frames.length,1);
   assert.match(frames[0].questionId,/^bingo-round-/);
   assert.deepEqual(frames[0].me,{attempts:1,selectedChoice:value});
  }
  send('sync-state');
  const live=await state(s=>inGame(s)&&s.answers?.[playerId]?.attempts===1,musicGame+' réponse acceptée');
  assert.equal(live.answers[playerId].correct,true,musicGame);
  await mobile.reload();
  await stage.getByRole('status').filter({hasText:receipt}).first().waitFor();
  assert.equal(await choice.count(),0,musicGame+' réponse verrouillée après rechargement');
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),
   musicGame+' ne déborde pas horizontalement');
  if(!settings.timelineMode)send('reveal',{questionId});
  const revealed=await state(s=>inGame(s)&&s.phase==='reveal',musicGame+' verdict',16000);
  const row=revealed.history.at(-1).results.find(row=>row.id===playerId);
  assert.equal(row.result.attempts,1,musicGame);
  assert.equal(row.result.correct,true,musicGame);
  if(musicGame==='chain'){
   const player=revealed.teams.find(player=>player.id===playerId);
   assert.equal(player.unbanked,row.result.total);
   assert.equal(player.score,0);
  }
  await stage.getByText(verdict).first().waitFor();
  await mobile.locator('[data-phone-round-state="reveal"]').getByText('Verdict',{exact:true}).waitFor();
  await announcement.getByText('Réponses closes.',{exact:true}).waitFor({state:'attached'});
  await mobile.reload();
  await stage.getByText(verdict).first().waitFor();
  if(!['timeline','bingo'].includes(musicGame)){
   const suffix=musicGame==='chain'?' points à risque':' points';
   await stage.getByText('+'+row.result.total+suffix,{exact:true}).waitFor();
  }
  if(musicGame==='chain'){
   await mobile.getByRole('button',{name:'Sécuriser 80 pts'}).waitFor();
   send('next',{questionId});
   await state(s=>inGame(s)&&s.phase==='ready'&&s.index===1,'deuxième extrait');
   send('play',{questionId:questions[1].id});
   const secondChoice=mobile.locator('[data-action="answer"][data-value="Mélodie 1"]:enabled');
   await secondChoice.click();
   await stage.getByRole('status').filter({hasText:receipt}).first().waitFor();
   send('reveal',{questionId:questions[1].id});
   await mobile.getByText(/170 pts .*17 pts de bonus/).waitFor();
   await mobile.getByRole('button',{name:'Sécuriser 187 pts'}).click();
   await mobile.getByText(/187 pts sécurisés dont 17 pts de bonus/).waitFor();
   await mobile.reload();
   await mobile.getByText(/187 pts sécurisés dont 17 pts de bonus/).waitFor();
   await state(s=>s.teams.find(t=>t.id===playerId)?.score===187,'banque avec bonus');
  }
  send('stop');
  const finished=await state(s=>inGame(s)&&s.phase==='finished',musicGame+' fin');
  console.log(musicGame+' : inscription conservée, confirmation et verdict après rechargement');
  if(musicGame==='coversQuiz'){
   assert.deepEqual(finished.playlist||[],[],'Les reprises se jouent sans playlist');
   continue;
  }
  // Simule une sélection importée lors du jeu précédent, y compris sa copie persistante.
  await host.goto(origin);
  await host.evaluate(()=>{
   localStorage.setItem('declic.playlistSelection',JSON.stringify(['mix']));
   localStorage.setItem('declic.musicPool',JSON.stringify({name:'Ancienne sélection',tracks:[{id:'old-track'}],themeKey:'',playlistIds:['mix']}));
   localStorage.setItem('declic.playlistFavorites',JSON.stringify(['mix']));
  });
  await host.reload();
  await host.locator('[data-action="resume-evening"]:enabled').click();
  await host.locator('[data-action="replay-playlist"]').click();
  await host.locator('.setup-music').waitFor();
  const persisted=()=>host.evaluate(()=>({
   playlists:JSON.parse(localStorage.getItem('declic.playlistSelection')),
   pool:JSON.parse(localStorage.getItem('declic.musicPool')),
   favorites:JSON.parse(localStorage.getItem('declic.playlistFavorites')),
   config:JSON.parse(localStorage.getItem('declic.config'))
  }));
  const cleared=await persisted();
  assert.equal(cleared.config.musicGame,musicGame);
  assert.deepEqual(cleared.playlists,[]);
  assert.deepEqual(cleared.pool,{name:'',tracks:[],themeKey:'',playlistIds:[]});
  assert.deepEqual(cleared.favorites,['mix']);
  if(musicGame==='timeline'){
   await host.locator('[data-action="playlist-category"][data-value="genres"]').click();
  }
  const tile=host.locator('.playlist-tile[aria-pressed="false"]').first();
  await tile.waitFor();
  const playlist=await tile.getAttribute('data-value');
  await tile.click();
  await host.locator('.playlist-chip').waitFor();
  assert.deepEqual((await persisted()).playlists,[playlist]);
  await host.reload();
  assert.deepEqual((await persisted()).playlists,[playlist]);
  assert.deepEqual((await persisted()).pool.tracks,[]);
  // Repréparation via le serveur avec des questions synthétiques de la nouvelle playlist.
  // Aucun appel au fournisseur musical externe dans ce scénario.
  const nextQuestions=questions.map(q=>({...q,id:q.id+'-replay'}));
  await post('/api/rooms',{room:code,token,musicGame,questions:nextQuestions,settings,input:'qcm',playlist:[playlist]});
  const replay=await state(s=>inGame(s)&&s.phase==='lobby'&&s.gameId!==finished.gameId,musicGame+' nouvelle partie');
  assert.deepEqual(replay.teams.map(t=>t.id).sort(),finished.teams.map(t=>t.id).sort());
  assert.ok(replay.teams.every(t=>t.score===0));
  assert.deepEqual(replay.eveningRanking.map(t=>[t.id,t.points]),finished.eveningRanking.map(t=>[t.id,t.points]));
  assert.deepEqual(replay.playlist,[playlist]);
  assert.equal(replay.history.length,0);
  console.log(musicGame+' : rejeu, nouvelle sélection persistante et résultats de soirée conservés');
 }
 // Un ancien réglage écrit doit produire des boutons, même après reconnexion.
 const textQuestion={id:'written',kind:'audio',universe:'music',title:'Mélodie',artist:'Studio',target:'both',
  answer:'Mélodie',prompt:'Quel titre et artiste ?',options:['Mélodie','Autre titre'],points:100,duration:25};
 await post('/api/rooms',{room:code,token,musicGame:'blind',questions:[textQuestion],settings:{},input:'text'});
 await state(s=>s.phase==='lobby'&&s.questions?.[0]?.id==='written','Blind test écrit');
 send('play',{questionId:'written'});
 const choice=mobile.locator('[data-action="answer"][data-value="Mélodie"]');
 await choice.waitFor();
 assert.equal(await mobile.locator('#answer-form, .music-reply input, .textreply input').count(),0);
 await choice.evaluate(button=>{button.click();button.click();});
 const clicked=await state(s=>s.questions?.[0]?.id==='written'&&s.answers?.[playerId]?.attempts===1,'un seul clic accepté');
 assert.equal(clicked.input,'qcm');
 assert.deepEqual(clicked.answers[playerId].parts,['title']);
 send('reveal',{questionId:'written'});
 await state(s=>s.phase==='reveal','verdict QCM');
 send('stop');
 await state(s=>s.phase==='finished','fin QCM');
 console.log('Ancien réglage écrit converti en QCM, double clic bloqué.');
 assert.deepEqual(errors,[]);
}finally{
 control?.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
