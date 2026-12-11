import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-tyrolien-closeup-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
const captures=process.env.DECLIC_TV_CAPTURES;
let browser;
try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const television=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 television.on('pageerror',error=>errors.push(error.message));
 const epoch=Date.now();
 await television.addInitScript(now=>{
  // Freeze only the shared game clock so slow software GPUs can capture an exact frame.
  window.alpineTestTime=now;
  Date.now=()=>window.alpineTestTime;
  localStorage.setItem('declic.showQuality',JSON.stringify('spectacular'));
 },epoch);
 let attach;
 const connected=new Promise(resolve=>{attach=resolve;});
 await television.routeWebSocket('**/api/rooms/ABCDEFGH',attach);
 await television.goto('http://127.0.0.1:'+app.server.address().port+'/tv?code=ABCDEFGH');
 const scene=television.frameLocator('iframe');
 const root=scene.locator('#app');
 const socket=await connected;
 const teams=[{id:'a',name:'Ambre',color:'#f6b449',position:1,score:100},
  {id:'b',name:'Bleu',color:'#69acff',position:2,score:30}];
 const question={id:'tyrolien',kind:'audio',prompt:'Quel titre entendez-vous ?',title:'Mélodie du soir',
  artist:'Artiste test',answer:'Mélodie du soir',options:['Autre titre','Mélodie du soir','Troisième titre','Quatrième titre'],duration:20,target:'title'};
 const mountain={teams,loser:'b',phase:'result',levels:6,results:[],eliminated:[],round:1,
  showStartedAt:epoch-4350,showUntil:epoch+5650};
 let revision=0;
 function display(mountain,phase='reveal'){
  const state={gameId:'tyrolien-closeup',musicGame:'tyrolien',phase,showAnimations:true,version:2,
   mode:'phone',input:'qcm',index:0,total:4,revision:++revision,teams,question,settings:{},
   answered:['a'],history:[],startAt:epoch-1000,endAt:epoch+24000,mountain};
  socket.send(JSON.stringify({type:'state',state}));
 }
 const closeUp=scene.locator('.ty-tv-shot canvas');
 const map=scene.locator('.ty-live-map');
 async function capture(name){
  if(!captures)return;
  await mkdir(captures,{recursive:true});
  await television.screenshot({path:join(captures,name+'.jpg'),type:'jpeg',quality:90});
 }

 // The first TV verdict arrives mid-movement, as it would on reconnection.
 display(mountain);
 await closeUp.waitFor();
 assert.equal(await closeUp.evaluate(node=>node.width),1440);
 await closeUp.evaluate(node=>{node.dataset.originalShot='yes';});
 display({...mountain,suddenDeath:true});
 await scene.locator('.ty-sudden-death').waitFor({state:'attached'});
 assert.equal(await closeUp.getAttribute('data-original-shot'),'yes');
 await capture('tyrolien-gros-plan-3d');
 await closeUp.evaluate(node=>node.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
 await closeUp.waitFor({state:'detached'});
 display(mountain);
 await scene.locator('.ty-sudden-death').waitFor({state:'detached'});
 await map.locator('.ty-climber.climbing').waitFor({state:'attached'});
 assert.equal(await closeUp.count(),0);
 await capture('tyrolien-gros-plan-secours');

 const fall={...mountain,round:2,teams:[teams[0],{...teams[1],position:7,eliminated:true}]};
 display(fall);
 await closeUp.waitFor();
 await capture('tyrolien-chute-3d');
 await root.evaluate(node=>{node.ownerDocument.defaultView.alpineTestTime+=5000;});
 await closeUp.waitFor({state:'detached'});
 display({...fall,round:3,showStartedAt:epoch+650,showUntil:epoch+10650});
 await closeUp.waitFor();
 await television.emulateMedia({reducedMotion:'reduce'});
 await closeUp.waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log('Tyrolien TV : montée, chute, verdict en cours, perte WebGL, sortie et mouvement réduit.');
}finally{
 await browser?.close();
 app.server.closeAllConnections();
 app.server.close();
 await rm(directory,{recursive:true,force:true});
}
