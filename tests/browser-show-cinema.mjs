import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
async function loseWebGL(locator){
 await locator.evaluate(canvas=>{
  const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
  const loss=gl?.getExtension('WEBGL_lose_context');
  if(!loss)throw Error('WEBGL_lose_context indisponible');
  canvas.restoreTestContext=()=>loss.restoreContext();
  loss.loseContext();
 });
}
async function restoreWebGL(locator){
 // Chromium requires a lost-context frame before accepting restoration.
 await locator.evaluate(async canvas=>{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  canvas.restoreTestContext();
  delete canvas.restoreTestContext;
 });
}
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-cinema-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
let browser;
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 await page.goto(origin+'/');
 await mkdir('.tv-visuals',{recursive:true});
 const results=await page.evaluate(async()=>{
  const {createCinemaRenderer,CINEMA_WORLDS}=await import('/show-cinema.js');
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
  const renderer=createCinemaRenderer(canvas);
  if(!renderer)return {error:'Impossible de compiler le shader WebGL'};
  const gl=canvas.getContext('webgl'),pixels=new Uint8Array(canvas.width*canvas.height*4),hashes=[];
  for(const scene of Object.keys(CINEMA_WORLDS)){
   renderer.draw({scene,time:5,a:'#ffc880',b:'#80cfff',signals:{impact:.5,opening:.2,deadline:.4,share:.7,energy:.6}});
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let hash=0,total=0;
   for(let i=0;i<pixels.length;i+=4){hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16,16777619);total+=pixels[i]+pixels[i+1]+pixels[i+2];}
   hashes.push({scene,hash,total,error:gl.getError()});
  }
  const paintings=[];
  for(const scene of Object.keys(CINEMA_WORLDS)){
   const args={scene,time:3,a:'#ffc880',b:'#80cfff',signals:{impact:.5,opening:.2,deadline:.4,share:.7,energy:.6},artwork:true};
   renderer.draw(args);
   for(let i=0;i<150&&!renderer.artworkReady;i++){renderer.draw(args);await new Promise(r=>setTimeout(r,40));}
   renderer.draw(args);
   if(!renderer.artworkReady)return {error:'Texture non chargée : '+scene};
   const image=canvas.toDataURL('image/png');
   renderer.draw({...args,time:8});
   paintings.push({scene,image,animated:image!==canvas.toDataURL('image/png')});
  }
  renderer.dispose();return {hashes,paintings};
 });
 assert.ok(!results.error,results.error);
 assert.equal(new Set(results.hashes.map(x=>x.hash)).size,10);
 assert.ok(results.hashes.every(x=>x.total>1000&&x.error===0));
 assert.ok(results.paintings.every(p=>p.animated));
 for(const {scene,image} of results.paintings)await writeFile('.tv-visuals/'+scene+'-gpu-background.png',Buffer.from(image.split(',')[1],'base64'));
 await page.close();
 const tv=await browser.newPage({viewport:{width:960,height:540}});
 await tv.addInitScript(()=>localStorage.setItem('declic.showQuality',JSON.stringify('standard')));
 const errors=[];tv.on('pageerror',e=>errors.push(e.message));
 let attach;const connected=new Promise(r=>attach=r);
 await tv.routeWebSocket('**/api/rooms/ABCDEFGH',attach);
 await tv.goto(origin+'/tv?code=ABCDEFGH');
 const frame=tv.frameLocator('iframe'),socket=await connected;
 const worlds=['blind','bingo','timeline','coversQuiz','soundtrack','covers','survival','chain','tyrolien'];
 const expected=['studio','disco','chronology','duel','cinema','gallery','arena','chain','alpine-preview'];
 await mkdir('.tv-visuals',{recursive:true});
 for(const [index,musicGame] of worlds.entries()){
  const teams=[{id:'a',name:'Ambre',score:250,lives:2},{id:'b',name:'Bleu',score:130,lives:1}];
  const state={gameId:'visual-'+musicGame,musicGame,phase:'lobby',showAnimations:true,mode:'phone',input:'qcm',index:0,total:10,revision:index+1,teams,settings:{},showPreview:{stage:'world',game:musicGame}};
  socket.send(JSON.stringify({type:'state',state,serverTime:Date.now()}));
  await frame.locator('.show-motion-plane[data-world="'+expected[index]+'"]').waitFor({state:'visible'});
  await frame.locator('.show-backdrop[data-renderer="webgl"][data-artwork-live="true"]').waitFor();
  assert.equal(await frame.locator('.show-artwork').evaluate(n=>getComputedStyle(n).visibility),'hidden');
  await frame.locator('.show-backdrop[data-props-world="'+expected[index]+'"]').waitFor();
  await frame.locator('.show-props-plane[data-world="'+expected[index]+'"]').waitFor({state:'visible'});
  console.log('TV validée : '+musicGame);
  // The actual GPU backgrounds were captured synchronously above. Avoid full-page
  // screenshots of continuous software GPU animation (CI timeout, not a game failure).
 }
 const backdrop=frame.locator('.show-backdrop');
 const gpu=frame.locator('.show-cinema-plane');
 const artwork=frame.locator('.show-artwork');
 await backdrop.evaluate(async node=>{
  const {updateStageMotion}=await import('/show-motion.js');
  updateStageMotion(node,'alpine-preview',{phase:'playing'},Date.now(),false,'spectacular');
 });
 await frame.locator('.show-backdrop[data-quality="spectacular"][data-renderer="webgl"][data-artwork-live="true"]').waitFor();
 const plateauText=await frame.locator('#app').textContent();
 await loseWebGL(gpu);
 await frame.locator('.show-backdrop[data-quality="spectacular"][data-renderer="canvas2d"]').waitFor();
 assert.equal(await gpu.isVisible(),false);
 assert.equal(await artwork.evaluate(node=>getComputedStyle(node).visibility),'visible');
 assert.equal(await frame.locator('#app').textContent(),plateauText);
 await restoreWebGL(gpu);
 await frame.locator('.show-backdrop[data-quality="spectacular"][data-renderer="webgl"][data-artwork-live="true"]').waitFor();
 assert.equal(await gpu.isVisible(),true);
 assert.equal(await artwork.evaluate(node=>getComputedStyle(node).visibility),'hidden');
 assert.equal(await frame.locator('#app').textContent(),plateauText);
 await backdrop.evaluate(async backdrop=>{
  const {updateStageMotion}=await import('/show-motion.js');
  updateStageMotion(backdrop,'studio',{phase:'playing'},Date.now(),false,'light');
 });
 await frame.locator('.show-backdrop[data-renderer="canvas2d"]').waitFor();
 assert.equal(await frame.locator('.show-cinema-plane').isVisible(),false);
 assert.equal(await frame.locator('.show-backdrop').getAttribute('data-artwork-live'),null);
 assert.deepEqual(errors,[]);
 const overlay=await frame.locator('#app').evaluate(async root=>{
  const {playWorldTransition,showBroadcastReward,clearBroadcastReward,clearWorldTransition}=await import('/show-broadcast.js');
  const backdrop=root.previousElementSibling;
  const transition=playWorldTransition(backdrop,'studio','cinema');
  const style=backdrop.querySelector('.broadcast-transition')?.dataset.transition;
  const reward=showBroadcastReward(root,{kind:'record',label:'Record de rapidité',detail:'Ambre · 1,25 s'},'test');
  const detail=backdrop.querySelector('.broadcast-reward strong')?.textContent;
  const repeated=showBroadcastReward(root,{kind:'record',label:'Record',detail:'Autre'},'test');
  clearBroadcastReward(root);clearWorldTransition(backdrop);
  return {transition,style,reward,detail,repeated,cleared:!backdrop.querySelector('.broadcast-reward,.broadcast-transition')};
 });
 assert.deepEqual(overlay,{transition:true,style:'film',reward:true,detail:'Ambre · 1,25 s',repeated:false,cleared:true});
 await tv.close();
 const alpine=await browser.newPage({viewport:{width:960,height:540}});
 alpine.on('pageerror',error=>errors.push(error.message));
 await alpine.goto(origin+'/tyrolien-3d.html');
 const canvas=alpine.locator('#viewport canvas');
 const fallback=alpine.locator('#fallback');
 const firstScore=alpine.locator('#score article').first();
 await canvas.waitFor();
 await alpine.locator('#climb').click();
 await alpine.getByText('VERDICT',{exact:true}).waitFor();
 await loseWebGL(canvas);
 await fallback.getByText('Rendu 3D en pause').waitFor();
 assert.equal(await canvas.isVisible(),false);
 assert.match(await fallback.locator('#fallback-score li').first().textContent(),/Palier 0 \/ 6/);
 await restoreWebGL(canvas);
 await fallback.waitFor({state:'hidden'});
 await canvas.waitFor();
 assert.equal(await alpine.locator('#climb').isDisabled(),true);
 await firstScore.getByText('Palier 1 / 6',{exact:true}).waitFor();
 await loseWebGL(canvas);
 await fallback.waitFor();
 assert.match(await fallback.locator('#fallback-score li').first().textContent(),/Palier 1 \/ 6/);
 await restoreWebGL(canvas);
 await fallback.waitFor({state:'hidden'});
 assert.equal(await alpine.locator('#climb').isEnabled(),true);
 assert.equal(await alpine.locator('#phase').textContent(),'UN PALIER DE PLUS');
 assert.match(await firstScore.textContent(),/Palier 1 \/ 6/);
 assert.deepEqual(errors,[]);
 console.log('Tyrolien 3D : perte WebGL pendant une montée et après arrivée, paliers conservés, reprise sans nouveau déplacement.');
 console.log('WebGL: 10 rendus distincts, 9 ouvertures TV, captures, habillage de diffusion, perte du contexte en qualité Spectaculaire et restauration après secours Canvas 2D.');
}finally{await browser?.close();await app.close();await rm(directory,{recursive:true,force:true});}
