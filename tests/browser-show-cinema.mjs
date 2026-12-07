import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-cinema-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
let browser;
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 await page.goto(origin+'/');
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
  renderer.dispose();return {hashes};
 });
 assert.ok(!results.error,results.error);
 assert.equal(new Set(results.hashes.map(x=>x.hash)).size,10);
 assert.ok(results.hashes.every(x=>x.total>1000&&x.error===0));
 const tv=await browser.newPage({viewport:{width:1920,height:1080}});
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
  await tv.screenshot({path:'.tv-visuals/'+musicGame+'-opening.png'});
 }
 await frame.locator('.show-backdrop').evaluate(async backdrop=>{
  const {updateStageMotion}=await import('/show-motion.js');
  updateStageMotion(backdrop,'studio',{phase:'playing'},Date.now(),false,'light');
 });
 await frame.locator('.show-backdrop[data-renderer="canvas2d"]').waitFor();
 assert.equal(await frame.locator('.show-cinema-plane').isVisible(),false);
 assert.equal(await frame.locator('.show-backdrop').getAttribute('data-artwork-live'),null);
 assert.deepEqual(errors,[]);
 console.log('WebGL: 10 rendus distincts, 9 ouvertures TV, captures et secours Canvas 2D.');
}finally{await browser?.close();await app.close();await rm(directory,{recursive:true,force:true});}
