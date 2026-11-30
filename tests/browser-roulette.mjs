import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

const playwright = process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium} = await import(playwright ? pathToFileURL(playwright).href : 'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-wheel-browser-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
let browser;
let socket;
try {
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({
  executablePath:process.env.DECLIC_CHROMIUM_PATH,
  args:['--disable-gpu']
 });
 const host=await browser.newPage({viewport:{width:1440,height:900}});
 const television=await browser.newPage({viewport:{width:1280,height:1024}});
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 for(const page of [host,television,phone])page.setDefaultTimeout(10_000);

 await host.goto(origin);
 await host.locator('[data-action="create-evening"]').click();
 await host.locator('#music-games').waitFor();
 const hostKey=await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.hostKey')));
 const response=await fetch(origin+'/api/evening',{headers:{Authorization:'Bearer '+hostKey}});
 const {active:{code,token}}=await response.json();
 await television.goto(origin+'/tv?code='+code);
 const tv=television.frameLocator('iframe');
 await phone.goto(origin+'/join?code='+code);
 await phone.locator('input[name="name"]').fill('Alice');
 await phone.locator('form button[type="submit"]').click();
 await phone.getByText('Vous êtes dans la place !').waitFor();

 socket=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
 await once(socket,'open');
 const send=value=>socket.send(JSON.stringify(value));
 const waitFor=predicate=>new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{socket.off('message',receive);reject(Error('État roulette manquant'));},10000);
  function receive(raw){
   const message=JSON.parse(raw.toString());
   if(!predicate(message))return;
   clearTimeout(timeout);
   socket.off('message',receive);
   resolve(message);
  }
  socket.on('message',receive);
 });
 send({type:'host',token});
 await waitFor(message=>message.state?.phase==='lobby');

 async function checkPointer(screen,choices,result) {
  const face=screen.locator('[data-wheel-face]');
  const sample=await face.evaluate(element=>{
   const computed=getComputedStyle(element);
   const matrix=new DOMMatrixReadOnly(computed.transform);
   const bearing=((-Math.atan2(matrix.b,matrix.a)*180/Math.PI)%360+360)%360;
   return {bearing,gradient:computed.backgroundImage,
    pointer:getComputedStyle(element.parentElement,'::after').left,
    frameWidth:element.parentElement.offsetWidth};
  });
  const width=360/choices.length;
  assert.ok(Math.abs(Number.parseFloat(sample.pointer)-sample.frameWidth/2)<1);
  const position=sample.bearing/width;
  assert.ok(Math.abs(position%1-.5)<0.001,'La flèche doit viser le milieu du secteur');
  assert.equal(choices[Math.floor(position)].id,result.id);
  assert.match(sample.gradient,/rgb\(177, 110, 24\)/,'Le secteur gagnant doit être doré');
 }

 const games=[{id:'blind',name:'Blind test'},{id:'bingo',name:'Bingo musical'}];
 const longName='Une playlist musicale aux intitulés complexes — génériques, reprises et morceaux francophones des années 1970 à nos jours';
 const playlists=Array.from({length:221},(_,index)=>({id:'playlist-'+index,name:longName+' '+index}));
 const groups=[{id:'genres',name:'Genres'},{id:'decades',name:'Décennies'}];
 const modes=['automatic','participatory','vote'];
 for(const mode of modes){
  const grouped=mode==='participatory';
  const start=waitFor(message=>message.wheel?.mode===mode&&message.wheel.stopAt===null);
  send({type:'roulette-start',kind:grouped?'playlist':'game',mode,options:grouped?groups:games,
   categories:grouped?groups.map(group=>({...group,playlists})):undefined});
  const {wheel}=await start;
  let expected=waitFor(message=>message.wheel?.id===wheel.id&&message.wheel.result);
  if(mode==='participatory'){
   await phone.getByRole('button',{name:'STOP',exact:true}).click();
  }else if(mode==='vote'){
   await host.getByRole('button',{name:'Clôturer le vote'}).click();
  }
  const {wheel:finish}=await expected;
  await tv.getByRole('status').filter({hasText:finish.result.name}).waitFor();
  await checkPointer(tv,grouped?groups:games,finish.result);
  if(grouped){
   const stage=await waitFor(message=>message.wheel?.category&&message.wheel.stopAt===null);
   assert.equal(stage.wheel.category.id,finish.result.id);
   expected=waitFor(message=>message.wheel?.id===stage.wheel.id&&message.wheel.result);
   await phone.getByRole('button',{name:'STOP',exact:true}).click();
   const {wheel:result}=await expected;
   for(const screen of [host,tv,phone]){
    await screen.getByRole('status').filter({hasText:result.result.name}).waitFor();
    await checkPointer(screen,playlists,result.result);
   }
   await television.reload();
   await tv.getByRole('status').filter({hasText:result.result.name}).waitFor();
   await checkPointer(tv,playlists,result.result);
   await host.getByRole('button',{name:'Continuer'}).click();
   assert.deepEqual(await host.evaluate(()=>JSON.parse(localStorage.getItem('declic.playlistSelection'))),[result.result.id]);
  }else{
   await host.getByRole('button',{name:'Continuer'}).click();
   await host.getByRole('heading',{name:'Mode et règles · '+finish.result.name}).waitFor();
  }
  await tv.locator('.roulette-surfaces').waitFor({state:'detached'});
 }
 const spin=waitFor(message=>message.wheel?.player&&message.wheel.stopAt===null);
 send({type:'roulette-start',kind:'game',mode:'participatory',options:games});
 const {wheel:disconnected}=await spin;
 await phone.getByRole('button',{name:'STOP',exact:true}).waitFor();
 const resolved=waitFor(message=>message.wheel?.id===disconnected.id&&message.wheel.result);
 await phone.goto('about:blank');
 const {wheel:afterDisconnect}=await resolved;
 assert.ok(afterDisconnect.stopAt<disconnected.deadline);
 await checkPointer(tv,games,afterDisconnect.result);
 await phone.goto(origin+'/join?code='+code);
 await phone.getByRole('status').filter({hasText:afterDisconnect.result.name}).waitFor();
 await host.getByRole('button',{name:'Continuer'}).click();

 const question={id:'browser-blind',universe:'music',kind:'question',prompt:'Quel instrument ?',answer:'Piano',options:['Piano','Guitare'],points:100,duration:10};
 const prepared=await fetch(origin+'/api/rooms',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({room:code,token,questions:[question],input:'qcm',musicGame:'blind'})
 });
 assert.equal(prepared.status,200,await prepared.text());
 send({type:'play',questionId:question.id});
 await phone.getByRole('button',{name:/Piano/}).click();
 await phone.getByRole('status').filter({hasText:'Réponse reçue · Piano'}).waitFor();
 await phone.reload();
 await phone.getByRole('status').filter({hasText:'Réponse reçue · Piano'}).waitFor();
 send({type:'reveal',questionId:question.id});
 await phone.getByRole('heading',{name:'Piano',exact:true}).waitFor();
 send({type:'spectacle',effect:'card',title:'Résultats de la manche',distribution:[1,0,0,0]});
 const bars=tv.locator('.show-response-bars');
 await bars.waitFor();
 assert.equal(await bars.locator('li').count(),4);
 assert.equal(await bars.locator('li').first().locator('strong').textContent(),'1');
 assert.equal(await bars.locator('i').first().evaluate(node=>node.style.getPropertyValue('--bar-share')),'1');
 for(const [width,height] of [[1280,1024],[1920,1080],[3840,2160]]){
  await television.setViewportSize({width,height});
  await television.waitForFunction(expected=>Math.abs(document.querySelector('iframe').getBoundingClientRect().width-expected)<2,Math.min(width,height*16/9));
  const canvas=await television.locator('iframe').boundingBox();
  assert.ok(Math.abs(canvas.width/canvas.height-16/9)<.002);
  assert.ok(Math.abs(canvas.width-Math.min(width,height*16/9))<2);
  assert.equal(await tv.locator('html').evaluate(node=>node.scrollWidth),1920);
 }
 console.log('Chromium : roue automatique, STOP téléphone, catégories et 221 playlists, départage, reconnexions TV et téléphone, confirmation du Blind test.');
} finally {
 socket?.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
