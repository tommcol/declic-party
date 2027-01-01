import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-host-preparation-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory,{active:true});
let browser,control;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1280,height:720}});
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 for(const page of [host,tv]){page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));}
 // No real provider audio is needed. The blind-test fixtures contain a test tone.
 const rate=16000,sound=Buffer.alloc(44+rate*2);
 sound.write('RIFF',0);sound.writeUInt32LE(sound.length-8,4);sound.write('WAVEfmt ',8);
 sound.writeUInt32LE(16,16);sound.writeUInt16LE(1,20);sound.writeUInt16LE(1,22);
 sound.writeUInt32LE(rate,24);sound.writeUInt32LE(rate*2,28);sound.writeUInt16LE(2,32);
 sound.writeUInt16LE(16,34);sound.write('data',36);sound.writeUInt32LE(rate*2,40);
 for(let i=0;i<rate;i++)sound.writeInt16LE(Math.round(6000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
 let probes=0,candidateRequests=0;
 await host.route('**/api/music/preview/*',route=>{probes++;return route.fulfill({contentType:'audio/wav',body:sound});});
 host.on('request',request=>{if(request.url().includes('/api/library/candidates?'))candidateRequests++;});
 await host.addInitScript(()=>localStorage.setItem('declic.config',JSON.stringify({mode:'usb',input:'text',teams:[{key:'a'}]})));
 await host.goto(origin);
 await host.locator('[data-action="create-evening"]:enabled').click();
 await host.locator('.evening-salon').waitFor();
 for(const [action,path] of [['screen','/tv'],['cartoucheur-open','/cartoucheur']]){
  const control=host.locator('.desk-quick-actions [data-action="'+action+'"]');
  await control.waitFor();
  const [popup]=await Promise.all([host.waitForEvent('popup'),control.click()]);
  await popup.waitForURL(url=>url.pathname===path);
  if(action==='cartoucheur-open')await popup.locator('.cartoucheur-status').filter({hasText:'Connecté'}).waitFor();
  await popup.close();
  if(action==='cartoucheur-open')await host.locator('[data-action="close-modal"]').click();
 }
 await host.locator('[data-action="salon-choose"]:enabled').click();
 await host.locator('#music-games').waitFor();
 const credential=await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.hostKey')));
 const headers={origin,authorization:'Bearer '+credential,'content-type':'application/json'};
 const request=async(path,data)=>{
  const response=await fetch(origin+path,data?{method:'POST',headers,body:JSON.stringify(data)}:{headers});
  assert.equal(response.status,200,await response.clone().text());return response.json();
 };
 const {active:{code,token}}=await request('/api/evening');
 await request('/api/rehearsal/players',{type:'start',count:3});
 control=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 const states=[];
 control.on('message',raw=>{const message=JSON.parse(raw.toString());if(message.state)states.push(message.state);});
 await once(control,'open');
 const send=(type,details={})=>control.send(JSON.stringify({type,...details}));
 const state=async(predicate,label)=>{
  const end=Date.now()+15000;
  while(Date.now()<end){const i=states.findIndex(predicate);if(i!==-1)return states.splice(i,1)[0];await sleep(20);}
  assert.fail('État absent : '+label);
 };
 send('host',{token});
 await state(s=>s.teams.length===3,'participants');
 await tv.goto(origin+'/tv?code='+code);
 const scene=tv.frameLocator('iframe');
 await scene.locator('[data-tv-join-overlay="waiting"] svg').waitFor();
 assert.equal(await host.locator('.host-player-picker').getAttribute('open'),null);
 assert.equal(await host.locator('.desk-spectacle').getAttribute('open'),null);
 await host.locator('.host-player-picker summary').click();
 await host.locator('.host-player-picker[open]').waitFor();
 await host.locator('.host-player-picker summary').click();
 await host.locator('.desk-spectacle summary').click();
 await host.locator('.desk-spectacle[open] [data-action="show-auto"]').waitFor();
 await host.locator('.desk-spectacle summary').click();
 await host.locator('#setup-invitations summary').click();
 assert.equal(await host.locator('[data-action="mode"], .customkey, [data-action="add-team"]').count(),0);
 assert.doesNotMatch(await host.locator('#setup-invitations').innerText(),/buzzers? USB/i);
 assert.equal(await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.config')).mode),'phone');
 assert.equal(await host.locator('#setup-invitations svg,.desk-content .room-qr').count(),0);
 await host.locator('#setup-invitations summary').click();
 await host.locator('[data-action="music-game"][data-value="tyrolien"]').click();
 await scene.locator('.lobby-tv[data-rules="true"]').waitFor();
 await host.locator('[data-key="participation"][data-value="team"]').click();
 await host.locator('.show-rules [data-action="setup-step"][data-value="music"]').click();
 await scene.locator('.lobby-tv[data-rules="false"][data-lobby-moment="world"]').waitFor();
 await scene.locator('[data-tv-join-overlay="rules"] svg').waitFor();
 const tile=host.locator('.playlist-tile').first();
 await tile.click();
 await host.locator('.playlist-chip').first().waitFor();
 await sleep(900);
 assert.equal(candidateRequests,0,'La sélection ne doit pas interroger les titres');
 assert.equal(probes,0,'La sélection ne doit pas contrôler les extraits');
 for(const scope of ['imports','mp3','all']){
  const button=host.locator('[data-action="gs-source"][data-value="'+scope+'"]');
  await button.click();
  assert.equal(await button.getAttribute('aria-pressed'),'true');
  if(scope==='mp3'){
   const response=host.waitForResponse(r=>r.url().includes('/api/library/candidates?'));
   await host.locator('[data-action="gs-count"]').click();
   assert.equal(new URL((await response).url()).searchParams.get('scope'),'mp3');
   await host.getByText(/sélection insuffisante/).first().waitFor({timeout:5000});
  }
 }
 assert.equal(probes,0);
 await host.locator('.playlist-chip').first().click();
 await host.locator('[data-key="source"][data-value="demo"]').click();
 await host.locator('.setup-music [data-action="setup-step"][data-value="cast"]').click();
 await host.locator('[data-action="gs-add"]').click();
 await host.locator('#gs-plan [data-action="gs-load"]').click();
 await host.locator('[data-action="teams-config"][data-value="2"]').click();
 await host.locator('[data-team-admin]').getByText('3 participant(s) · 2 équipes · 0 sans équipe',{exact:true}).waitFor();
 await host.locator('.setup-launch [data-action="launch"]').click();
 const ty=await state(s=>s.musicGame==='tyrolien'&&s.phase==='lobby'&&s.teamPlay,'Tyrolien équipe');
 assert.equal(ty.teamPlan.groups.length,2);
 await host.locator('.desk-command-rail [data-action="play"]:enabled').click();
 await state(s=>s.musicGame==='tyrolien'&&s.phase==='playing','première manche');
 const layout=async(width,height)=>{
  await host.setViewportSize({width,height});
  const rect=await host.locator('.desk-shell[data-live-desk]').evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,transform:getComputedStyle(el).transform};});
  assert.ok(Math.abs(rect.w-width)<2&&Math.abs(rect.h-height)<2&&Math.abs(rect.x)<2&&Math.abs(rect.y)<2,JSON.stringify(rect));
  assert.equal(rect.transform,'none');
  const rail=await host.locator('.desk-command-rail').boundingBox();
  assert.ok(rail.x>=0&&rail.y>=0&&rail.x+rail.width<=width&&rail.y+rail.height<=height);
 };
 await layout(1280,720);await layout(1920,1080);await layout(1440,900);
 send('stop');await state(s=>s.musicGame==='tyrolien'&&s.phase==='finished','fin Tyrolien');
 await host.locator('[data-action="new-game"]').first().click();
 await host.locator('[data-action="music-game"][data-value="blind"]').click();
 await host.locator('[data-key="participation"][data-value="individual"][aria-pressed="true"]').waitFor();
 await host.locator('.show-rules [data-action="setup-step"][data-value="music"]').click();
 await scene.locator('.lobby-tv[data-lobby-moment="world"][data-rules="false"]').waitFor();
 await host.locator('.setup-music [data-action="setup-step"][data-value="cast"]').click();
 assert.equal(await host.locator('.setup-launch [data-team-admin]').count(),0);
 const questions=Array.from({length:3},(_,i)=>({id:'test-'+i,title:'Titre de test '+i,artist:'Test',universe:'music',kind:'audio',target:'title',prompt:'Quel titre ?',answer:'Titre de test '+i,options:['Titre de test '+i,'Autre'],duration:10,points:100,trackId:String(i+1),provider:'Deezer',link:'https://www.deezer.com/track/'+(i+1)}));
 await request('/api/rooms',{room:code,token,musicGame:'blind',questions,input:'qcm',teamPlay:false,settings:{}});
 const blind=await state(s=>s.musicGame==='blind'&&s.phase==='lobby','Blind test individuel');
 assert.equal(blind.teamPlay,false);
 assert.equal(blind.teamPlan.groups.length,2,'Compositions conservées');
 assert.deepEqual(blind.teams.map(t=>t.id),ty.teams.map(t=>t.id));
 await host.reload();await host.locator('[data-action="resume-evening"]:enabled').click();
 await host.locator('[data-action="gs-layout"][data-value="tv"]').click();
 await host.frameLocator('.gs-monitor').frameLocator('iframe').locator('#app').waitFor();
 await host.locator('[data-action="gs-layout"][data-value="scores"]').click();
 assert.equal(await host.locator('.gs-monitor').count(),0);
 await host.locator('.desk-live').filter({hasText:'Mode individuel'}).waitFor();
 await host.locator('[data-action="desk-tab"][data-value="participants"]').click();
 assert.equal(await host.locator('[data-team-admin],.team-results,[data-action="desk-tab"][data-value="teams"]').count(),0);
 await host.locator('[data-action="desk-tab"][data-value="scores"]').click();
 await host.locator('.desk-command-rail [data-action="play"]:enabled').click();
 const first=await state(s=>s.musicGame==='blind'&&s.phase==='playing'&&s.index===0,'Blind test première manche');
 const brief=host.locator('.desk-brief');
 await brief.filter({hasText:'Titre de test'}).waitFor();
 for(const [width,height] of [[1280,720],[1920,1080]]){
  await layout(width,height);
  const box=await brief.boundingBox();
  const rail=await host.locator('.desk-command-rail').boundingBox();
  assert.ok(box.y+box.height<=rail.y+1&&box.x>=0&&box.x+box.width<=width);
 }
 await host.locator('[data-action="desk-tab"][data-value="assistant"]').click();
 assert.match(await brief.innerText(),/Au micro/);
 await sleep(Math.max(0,first.startAt-Date.now())+100);
 await request('/api/rehearsal/players',{type:'answer',questionId:first.questions[0].id,scenario:'tie'});
 await brief.filter({hasText:'2 justes'}).waitFor({timeout:4500});
 assert.match(await brief.innerText(),/2 bonnes réponses/);
 await host.locator('.desk-command-rail [data-action="reveal"]:enabled').click();
 await state(s=>s.musicGame==='blind'&&s.phase==='reveal','verdict');
 await brief.waitFor({state:'detached'});
 await host.locator('.desk-command-rail [data-action="next"]:enabled').click();
 await state(s=>s.musicGame==='blind'&&s.phase==='playing'&&s.index===1,'démarrage automatique');
 assert.equal(await host.locator('.karaoke-regie').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Régie : menus repliables, QR TV uniquement, plateau pendant Playlists, sélection sans vérification, équipes indépendantes, trois résolutions et extrait suivant automatique : OK.');
}finally{control?.close();await browser?.close();await app.close();await rm(directory,{force:true,recursive:true});}
