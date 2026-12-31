import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WebSocket} from 'ws';
import {chromium} from 'playwright';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-solo-ui-'));
const runtime={worker,PartyRoom,MusicLibrary};
let practice,live,browser,player;
async function listen(app){app.server.listen(0,'127.0.0.1');await once(app.server,'listening');return app.server.address().port;}
try{

 practice=createLocalServer(runtime,join(dir,'practice'),{active:true,livePort:1});const port=await listen(practice);
 live=createLocalServer(runtime,join(dir,'live'),{port});const livePort=await listen(live);
 const origin='http://127.0.0.1:'+livePort;
 browser=await chromium.launch({args:['--disable-gpu'],executablePath:process.env.DECLIC_CHROMIUM_PATH||undefined});
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(15000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const button=action=>page.locator('[data-action="'+action+'"]:enabled').first();
 await page.goto(origin);
 await button('practice-open').waitFor();
 for(const action of ['create-evening','create-playing','solo-open','practice-open']){
  const box=await button(action).boundingBox();
  assert.ok(box&&box.x>=0&&box.y>=0&&box.y+box.height<=720&&box.x+box.width<=1280,action+JSON.stringify(box));
 }
 await button('create-playing').click();
 await page.locator('.host-player-picker[open]').waitFor();
 await page.locator('.gs-role').filter({hasText:'pseudo à choisir'}).waitFor();
 const code=await page.evaluate(()=>JSON.parse(localStorage.getItem('declic.playingRoom')));
 player=new WebSocket(origin.replace('http','ws')+'/api/rooms/'+code,{origin});
 await once(player,'open');
 player.send(JSON.stringify({type:'join',name:'Camille',avatar:0}));
 await page.locator('[data-action="host-player-select"]').filter({hasText:'Camille'}).click();
 await page.locator('.gs-role').filter({hasText:'Camille'}).waitFor();
 await page.reload();await button('resume-evening').click();
 await page.locator('.gs-role').filter({hasText:'Camille'}).waitFor();
 await page.goto(origin);await button('practice-open').click();
 await button('rehearsal-start').waitFor();
 assert.equal(await button('solo-start').isVisible(),false);
 await page.locator('[data-action="rehearsal-start"][data-value="choose"]').click();
 await page.locator('.gs-role').filter({hasText:'Répétition'}).waitFor();
 await page.goto(origin);await button('solo-open').click();
 await button('solo-start').waitFor();
 assert.equal(await button('rehearsal-start').isVisible(),false);
 page.once('dialog',d=>d.accept());
 await button('solo-start').click();
 await page.locator('.gs-role').filter({hasText:'Solo'}).waitFor();
 await page.goto(origin);await button('resume-evening').click();
 await page.locator('.gs-role').filter({hasText:'Camille'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Quatre modes, désignation, reprise et séparation des essais OK');
}finally{player?.close();await browser?.close();await live?.close();await practice?.close();await rm(dir,{recursive:true,force:true});}
