import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

const playwright=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(playwright?pathToFileURL(playwright).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-rehearsal-browser-'));
const runtime={worker,PartyRoom,MusicLibrary};
const live=createLocalServer(runtime,join(directory,'live'));
let rehearsal,browser,socket,control,latePlayer;
async function listen(app){
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 return app.server.address().port;
}
try {
 const livePort=await listen(live);
 rehearsal=createLocalServer(runtime,join(directory,'rehearsal'),{active:true,livePort});
 const port=await listen(rehearsal);
 const origin='http://127.0.0.1:'+port;
 const count=Number(process.env.DECLIC_REHEARSAL_TEST_PLAYERS||10);
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1440,height:900}});
 host.setDefaultTimeout(15000);
 host.on('console',message=>{if(message.type()==='error')console.error(message.text());});
 host.on('pageerror',error=>console.error(error.message));

 await host.goto(origin);
 const size=host.locator('#rehearsal-players');
 await size.selectOption(String(count));
 assert.deepEqual(await size.locator('option').evaluateAll(options=>options.map(option=>Number(option.value))),
  [1,2,3,10,20,30,50,100,200,300]);
 await host.getByRole('button',{name:'Répéter le Blind test'}).click();
 try {
  await host.locator('[data-action="play"]').waitFor({timeout:55000});
 } catch(error) {
  console.error(await host.locator('body').innerText());
  throw error;
 }
 const deskActions=host.locator('.desk-tv-actions');
 await deskActions.locator('[data-action="app-back"]').waitFor();
 await deskActions.locator('[data-action="screen"]').waitFor();
 await deskActions.locator('[data-action="cartoucheur-open"]').waitFor();
 assert.equal(await host.locator('.topbar-host-actions').count(),0);
 const rail=host.locator('.desk-command-rail');
 const captures=process.env.DECLIC_DESK_CAPTURES;
 if(captures)await mkdir(captures,{recursive:true});
 for(const viewport of [{width:1280,height:720},{width:1024,height:768},{width:1440,height:900}]){
  await host.setViewportSize(viewport);
  await host.waitForFunction(()=>{
   const surface=document.querySelector('.desk-shell[data-live-desk]').getBoundingClientRect();
   return Math.abs(surface.width-innerWidth)<2&&Math.abs(surface.height-innerHeight)<2;
  });
  const surface=await host.locator('.desk-shell[data-live-desk]').boundingBox();
  assert.ok(Math.abs(surface.width-viewport.width)<2&&Math.abs(surface.height-viewport.height)<2,'La régie utilise la fenêtre entière');
  assert.ok(surface.x>=-1&&surface.y>=-1);
  assert.ok(surface.x+surface.width<=viewport.width+1&&surface.y+surface.height<=viewport.height+1);
  const slots=await rail.locator(':scope > div').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
  assert.equal(slots.length,6);
  assert.ok(slots.every(top=>top===slots[0]),'Les commandes restent sur une seule rangée');
 }
 const cartoucheurPopupPromise=host.waitForEvent('popup');
 await deskActions.locator('[data-action="cartoucheur-open"]').click();
 const cartoucheurPopup=await cartoucheurPopupPromise;
 await cartoucheurPopup.waitForURL(/\/cartoucheur/);
 const closePairing=host.locator('dialog.modal [data-action="close-modal"]');
 await closePairing.waitFor();
 await closePairing.click();
 assert.equal(await host.locator('dialog.modal').count(),0);
 const revealButton=cartoucheurPopup.locator('[data-action="cartoucheur-fire"][data-kind="visual"][data-value="reveal"]');
 await cartoucheurPopup.locator('.cartoucheur-status').getByText('Connecté à la soirée').waitFor();
 await cartoucheurPopup.waitForURL(url=>!url.hash);
 await cartoucheurPopup.reload();
 await cartoucheurPopup.locator('.cartoucheur-status').getByText('Connecté à la soirée').waitFor();
 await revealButton.click();
 await cartoucheurPopup.getByText('Aucun écran TV connecté.',{exact:true}).waitFor();
 const bank=cartoucheurPopup.getByRole('combobox',{name:'Banque sonore'});
 await bank.selectOption('kenney');
 const sampleButton=cartoucheurPopup.locator('[data-action="cartoucheur-fire"][data-value="kenney-confirm"]');
 const samplePath='/cartoucheur-audio/confirmation_001.ogg';
 const sample=host.waitForResponse(response=>new URL(response.url()).pathname===samplePath);
 await sampleButton.click();
 assert.equal((await sample).status(),200);
 const openingTv=host.waitForEvent('popup');
 await deskActions.locator('[data-action="screen"]').click();
 const tvPage=await openingTv;
 await tvPage.locator('.tv-display-audio').click();
 await tvPage.locator('.tv-display-audio[aria-pressed="true"]').waitFor();
 const acceptingTv=tvPage.waitForResponse(response=>new URL(response.url()).pathname===samplePath);
 await sampleButton.click();
 assert.equal((await acceptingTv).status(),200);
 await bank.selectOption('jingles');
 const jingles=cartoucheurPopup.locator('[data-action="cartoucheur-fire"][data-value^="kenney-"]');
 assert.equal(await jingles.count(),8);
 const soundPages=cartoucheurPopup.getByRole('navigation',{name:'Pages de la banque sonore'});
 await soundPages.getByText('1 / 4',{exact:true}).waitFor();
 await soundPages.getByRole('button',{name:'Page suivante'}).click();
 await soundPages.getByText('2 / 4',{exact:true}).waitFor();
 assert.equal(await jingles.count(),8);
 await cartoucheurPopup.getByRole('button',{name:/Accent de plateau/}).first().waitFor();
 await soundPages.getByRole('button',{name:'Page précédente'}).click();
 await soundPages.getByText('1 / 4',{exact:true}).waitFor();
 const finale=tvPage.waitForResponse(response=>new URL(response.url()).pathname==='/cartoucheur-audio/jingles_STEEL01.ogg');
 await cartoucheurPopup.getByRole('button',{name:'Finale steel',exact:false}).click();
 assert.equal((await finale).status(),200);
 await bank.selectOption('impact');
 await soundPages.getByText('1 / 3',{exact:true}).waitFor();
 assert.equal(await jingles.count(),8);
 await cartoucheurPopup.getByRole('button',{name:/Cloche/}).first().waitFor();
 await bank.selectOption('cards');
 await soundPages.getByText('1 / 2',{exact:true}).waitFor();
 await cartoucheurPopup.getByRole('button',{name:/Carte posée/}).first().waitFor();
 await bank.selectOption('atmosphere');
 await soundPages.getByText('1 / 2',{exact:true}).waitFor();
 await cartoucheurPopup.getByRole('button',{name:/Porte ouverte/}).first().waitFor();
 await revealButton.click();
 await cartoucheurPopup.getByText('Commande transmise.',{exact:true}).waitFor();
 await tvPage.close();
 await revealButton.waitFor();
 assert.equal(await cartoucheurPopup.locator('#cartoucheur-code').count(),0);
 await cartoucheurPopup.close();
 const credential=await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.hostKey')));
 const authorization='Bearer '+credential;
 const fetched=await fetch(origin+'/api/evening',{headers:{authorization}});
 const {active:{code,token}}=await fetched.json();

 socket=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 await once(socket,'open');
 function next(predicate,value=message=>message.state){
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{socket.off('message',receive);reject(Error('État de répétition manquant'));},15000);
   function receive(raw){
    const message=JSON.parse(raw.toString());
    const candidate=value(message);
    if(!candidate||!predicate(candidate))return;
    clearTimeout(timeout);
    socket.off('message',receive);
    resolve(candidate);
   }
   socket.on('message',receive);
  });
 }
 const state=predicate=>next(predicate);
 const wheel=predicate=>next(predicate,message=>message.wheel);
 const joined=state(value=>value.teams.length===count);
 socket.send(JSON.stringify({type:'tv'}));
 const lobby=await joined;
 assert.ok(lobby.teams.every(player=>Number.isInteger(player.avatar)));
 await host.locator('.host-player-picker > summary').click();
 const hostChoice=host.locator(`[data-action="host-player-select"][data-value="${lobby.teams[0].id}"]`);
 const personal=state(value=>value.hostPlayer===lobby.teams[0].id);
 await hostChoice.click();
 await personal;
 await host.locator('.desk-shell[data-safe-desk]').waitFor();
 assert.equal(await host.locator('.answerbox,.regie-round-details,[data-desk-score-list]').count(),0);
 assert.equal(await host.locator('.desk-context').textContent(),'');
 await rail.locator('[data-action="play"]').waitFor();
 if(captures)await host.screenshot({path:join(captures,'regie-animateur-joueur.png')});
 const detached=state(value=>!value.hostPlayer);
 await host.locator('[data-action="host-player-select"][data-value=""]').click();
 await detached;
 await host.locator('.desk-shell[data-safe-desk]').waitFor({state:'detached'});
 await host.locator('[data-action="play"]').click();
 await host.locator('[data-action="desk-tab"][data-value="round"]').click();
 const answered=state(value=>value.phase==='playing'&&value.answered.length===count-Math.floor(count/3));
 await host.getByRole('button',{name:'Simuler juste, faux et absent'}).click();
 await answered;
 await host.getByRole('button',{name:'Reconnexion d’un figurant'}).click();
 await host.getByText('Figurant 1 est reconnecté avec son inscription.').waitFor();
 const transition=rail.locator('[data-action="pause"]');
 await transition.waitFor();
 const anchor=await transition.boundingBox();
 const paused=state(value=>value.phase==='paused');
 await transition.click();
 await paused;
 const resume=rail.locator('[data-action="resume"]');
 await resume.waitFor();
 const resumedAnchor=await resume.boundingBox();
 assert.ok(Math.abs(anchor.x-resumedAnchor.x)<1,'Position horizontale Pause/Reprendre');
 assert.ok(Math.abs(anchor.y-resumedAnchor.y)<1,'Position verticale Pause/Reprendre');
 const resumed=state(value=>value.phase==='playing');
 await resume.click();
 await resumed;
 await transition.waitFor();
 if(captures)await host.screenshot({path:join(captures,'regie-manche.png')});
 const verdict=state(value=>value.phase==='reveal');
 await host.locator('[data-action="reveal"]').click();
 const result=await verdict;
 const counts=result.history.at(-1).results.reduce((sum,player)=>{
  sum[player.result.correct?'correct':player.result.attempts?'wrong':'absent']++;
  return sum;
 },{correct:0,wrong:0,absent:0});
 assert.deepEqual(counts,{correct:Math.ceil(count/3),wrong:Math.floor((count+1)/3),absent:Math.floor(count/3)});
 assert.deepEqual(result.teams.map(player=>player.id),lobby.teams.map(player=>player.id));
 if(count===10){
  for(let index=1;index<3;index++){
   const ready=state(value=>value.phase==='ready'&&value.index===index);
   await host.locator('[data-action="next"]').click();
   await ready;
   const scored=state(value=>value.phase==='playing'&&value.answered.length===7);
   await host.getByRole('button',{name:'Simuler une égalité'}).click();
   await scored;
   const revealed=state(value=>value.phase==='reveal'&&value.index===index);
   await host.locator('[data-action="reveal"]').click();
   const row=await revealed;
   assert.equal(row.history.at(-1).results.filter(player=>player.result.correct).length,7);
  }
  const finished=state(value=>value.phase==='finished');
  await host.locator('[data-action="next"]').click();
  await finished;

  control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
  await once(control,'open');
  const send=message=>control.send(JSON.stringify(message));
  send({type:'host',token});
  const action=async message=>{
   const response=await fetch(origin+'/api/rehearsal/players',{
    method:'POST',headers:{origin,authorization,'Content-Type':'application/json'},body:JSON.stringify(message)
   });
   assert.equal(response.status,200,await response.text());
  };
  const options=[{id:'blind',name:'Blind test'},{id:'bingo',name:'Bingo musical'}];
  const startingVote=wheel(value=>value.mode==='vote'&&value.stopAt===null);
  send({type:'roulette-start',kind:'game',mode:'vote',options});
  const vote=await startingVote;
  const tie=wheel(value=>value.id===vote.id&&value.stopAt!==null);
  await action({type:'wheel',id:vote.id,choices:options.map(option=>option.id)});
  const result=await tie;
  assert.equal(result.tiebreak,true);
  assert.deepEqual(result.tally,{blind:5,bingo:5});
  send({type:'roulette-dismiss',id:vote.id});
  const spinning=wheel(value=>value.mode==='participatory'&&value.stopAt===null);
  send({type:'roulette-start',kind:'game',mode:'participatory',options});
  const spin=await spinning;
  assert.ok(spin.player.name.startsWith('Figurant'));
  const stopped=wheel(value=>value.id===spin.id&&value.stopAt!==null);
  await action({type:'wheel',id:spin.id,playerId:spin.player.id});
  assert.ok((await stopped).stopAt<spin.deadline);
 }
 if(count===10){
  await host.goto(origin);
  await host.locator('#rehearsal-players').selectOption('3');
  host.once('dialog',dialog=>dialog.accept());
  await host.getByRole('button',{name:'Choisir un autre jeu à répéter'}).click();
  const games=host.locator('.game-picker-card[data-action="music-game"]');
  await games.first().waitFor();
  assert.equal(await games.count(),8);
  const tyrolien=games.filter({hasText:'Tyrolien'});
  await tyrolien.focus();
  await host.keyboard.press('Enter');
  await games.first().waitFor({state:'hidden'});
  const currentHeading=text=>host.locator('.game-setup').getByRole('heading',{name:text}).evaluate(node=>node===document.activeElement);
  assert.equal(await currentHeading(/Mode et règles · .*Tyrolien/),true);
  async function tabTo(selector){
   for(let index=0;index<100;index++){
    if(await host.evaluate(target=>document.activeElement.matches(target),selector))return;
    await host.keyboard.press('Tab');
   }
   assert.fail('Commande inaccessible par Tab : '+selector);
  }
  await tabTo('.show-rules [data-action="setup-step"][data-value="music"]');
  await host.keyboard.press('Enter');
  assert.equal(await currentHeading('On écoute quoi ?'),true);
  const search=host.getByRole('searchbox',{name:'Rechercher une playlist'});
  await tabTo('#setup-playlist-search');
  const firstTile=host.locator('.playlist-tile strong').first();
  const searchText=await firstTile.textContent();
  const query=searchText.trim();
  await host.keyboard.type(query);
  await host.keyboard.press('Shift+ArrowLeft');
  const previousSelection=await search.evaluate(node=>[node.selectionStart,node.selectionEnd]);
  const {active:nextEvening}=await (await fetch(origin+'/api/evening',{headers:{authorization}})).json();
  latePlayer=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+nextEvening.code,{origin});
  await once(latePlayer,'open');
  latePlayer.send(JSON.stringify({type:'join',name:'Arrivée pendant la saisie',avatar:0}));
  await host.locator('#setup-invitations').getByText('4 participant(s)',{exact:true}).waitFor({state:'attached'});
  assert.deepEqual(await search.evaluate(node=>({
   focused:node===document.activeElement,value:node.value,selection:[node.selectionStart,node.selectionEnd]
  })),{focused:true,value:query,selection:previousSelection});
  await host.keyboard.press('Backspace');
  await host.keyboard.type(query.slice(-1));
  assert.equal(await search.inputValue(),query);
  const tile=host.locator('.playlist-tile[aria-pressed="false"]').first();
  await tile.waitFor();
  const playlist=await tile.getAttribute('data-value');
  await tabTo(`.playlist-tile[data-value="${playlist}"]`);
  await host.keyboard.press('Space');
  await host.locator(`.playlist-chip[data-value="${playlist}"]`).waitFor();
  assert.equal(await host.locator(`.playlist-add[data-value="${playlist}"]`).textContent(),'Consulter');
  await tabTo('.setup-music [data-action="setup-step"][data-value="cast"]');
  await host.keyboard.press('Enter');
  assert.equal(await currentHeading('Prêt à jouer ?'),true);
  console.log('Chromium : jeu, règles, recherche et sélection de playlist, puis participants au clavier.');
  const response=await fetch(origin+'/api/rehearsal/players',{
   method:'POST',headers:{origin,authorization,'Content-Type':'application/json'},
   body:JSON.stringify({type:'status'})
  });
  assert.equal((await response.json()).players,3);

  // Use the built-in melodies so this check does not depend on the music provider.
  async function activate(selector,key='Enter'){
   await host.locator(selector).waitFor();
   await tabTo(selector);
   await host.keyboard.press(key);
  }
  await activate('.setup-step-link[data-value="game"]');
  await activate('.game-picker-card[data-action="music-game"][data-value="tyrolien"]');
  await activate('.show-rules [data-action="setup-choice"][data-key="participation"][data-value="team"]','Space');
  await activate('.show-rules [data-action="setup-step"][data-value="music"]');
  await activate(`.playlist-chip[data-value="${playlist}"]`,'Space');
  await host.locator(`.playlist-chip[data-value="${playlist}"]`).waitFor({state:'detached'});
  await activate('[data-action="setup-choice"][data-key="source"][data-value="demo"]');
  await activate('.setup-music [data-action="setup-step"][data-value="cast"]');
  await activate('[data-action="teams-config"][data-value="2"]');
  await host.locator('[data-action="teams-config"][data-value="2"][aria-pressed="true"]').waitFor();
  await activate('[data-action="teams-shuffle"]');
  await host.locator('[data-team-admin]').getByText('4 participant(s) · 2 équipes · 0 sans équipe',{exact:true}).waitFor();
  await activate('.setup-launch [data-action="launch"]:enabled');
  await activate('.desk-command-rail [data-action="play"]:enabled','Space');
  await host.locator('.desk-command-rail [data-action="pause"]').waitFor();
  console.log('Chromium : équipes réparties et première manche du Tyrolien démarrée au clavier.');
 }
 const liveEvening=await fetch('http://127.0.0.1:'+livePort+'/api/evening',{headers:{authorization}});
 assert.deepEqual(await liveEvening.json(),{active:null});
 console.log(`Chromium : répétition avec ${count} figurants, reconnexion, résultats et séparation des soirées.`);
} finally {
 latePlayer?.close();
 control?.close();
 socket?.close();
 await browser?.close();
 await rehearsal?.close();
 await live.close();
 await rm(directory,{recursive:true,force:true});
}
