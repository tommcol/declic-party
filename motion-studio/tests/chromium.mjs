import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.MOTION_URL||'http://127.0.0.1:3120';
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--disable-webgl','--no-sandbox','--disable-dev-shm-usage']});
const errors=[];
try{
  const c=await b.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
  await c.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('file:')?r.continue():r.abort());
  c.on('page',page=>page.on('pageerror',err=>errors.push(String(err))));
  const p=await c.newPage();await p.goto(origin);
  await p.waitForFunction(()=>document.querySelector('canvas')?.width===1440);
  const inspection=await p.evaluate(()=>{
    let count=0, frames=0;
    const all=Object.keys(events);
    const sim=simulate(823,300,6,'normal');
    if(JSON.stringify(sim.players)!==JSON.stringify(simulate(823,300,6,'normal').players))throw Error('Simulation non déterministe');
    if(sim.bins.reduce((a,b)=>a+b,0)!==300||sim.arrived(1)!==300||sim.arrived(0)!==0)throw Error('Participants perdus');
    if(simulate(42,1,1,'normal').players.length!==1)throw Error('Un joueur');
    if(simulate(42,300,6,'burst').arrived(.55)!==300)throw Error('Réponse simultanée');
    if(simulate(42,8,2,'tie').ranked[0].score!==simulate(42,8,2,'tie').ranked[1].score)throw Error('Égalité');
    for(const id of all){
      const game=events[id][2]||'grand';
      for(const [variant] of variants)for(const p of [.02,.48,.94]){
        mainStage.draw({game,id,p,t:p*4,ambient:1,sim,turn:1,volume:.2,reduced:false,settings:{...settings,playing:false}},variant,'live');frames++;
      }
      count++;
    }
    const idx=Object.keys(worlds).filter(g=>g!=='grand');
    for(const game of idx){
      const q=show(game);
      if(q.length<14||q.at(-1)[1]!=='podium')throw Error('Démo incomplète '+game);
      const e=new Timeline(()=>{});
      e.load(q);
      for(let i=0;i<q.length;i++)e.step(e.duration+.01,1,false);
      if(e.playing||e.turn!==2||e.cue[1]!=='podium')throw Error('Séquence '+game);
    }
    if(new Set(evening().map(([game])=>game)).size!==11)throw Error('Soirée incomplète');
    return {count,frames,games:idx.length};
  });
  assert.equal(inspection.games,10);
  const renderedEffects=await p.evaluate(()=>{
    let total=0;
    for(const [game,list] of Object.entries(effects)){
      const c=document.createElement('canvas').getContext('2d',{alpha:false});
      c.canvas.width=480;c.canvas.height=270;c.scale(.25,.25);
      const signatures=new Set();
      for(const [index,[name,,id]] of list.entries()){
        if(!events[id]||effectName(game,id,'e'+index)!==name)throw Error('Effet mal référencé');
        c.clearRect(0,0,1920,1080);
        drawWorldEffect(c,{game,id,p:.88,ambient:1.75,t:.75,sim:simulate(31,300,4,'normal')},index,...worlds[game].slice(2,4),.25,90,1);
        const frame=c.getImageData(0,0,480,270).data;
        let hash=0;
        for(let i=0;i<frame.length;i+=4)hash=Math.imul(hash^frame[i]^frame[i+1]<<8^frame[i+2]<<16,16777619)|0;
        signatures.add(hash);total++;
      }
      if(signatures.size!==list.length||signatures.has(0))throw Error('Effets visuellement identiques ou invisibles : '+game);
    }
    return total;
  });
  assert.equal(renderedEffects,44);
  await p.selectOption('#world','disco');
  assert.equal(await p.locator('#effect-cards button').count(),4);
  await p.getByRole('button',{name:/Double bingo/}).click();
  assert.equal(await p.inputValue('#effect'),'e2');
  await p.click('#compare-effects');
  assert.match(await p.locator('#comparison-label').textContent(),/Double bingo.*Rubans disco/);
  assert.equal(await p.inputValue('#method'),await p.inputValue('#methodB'));
  assert.equal(await p.inputValue('#variant'),await p.inputValue('#variantB'));
  await p.click('#compare');

  await p.selectOption('#world','tyrolien');assert.equal(await p.inputValue('#event'),'climb');
  await p.fill('#players','300');await p.locator('#players').press('Tab');
  await p.fill('#teams','9');await p.locator('#teams').press('Tab');assert.equal(await p.inputValue('#teams'),'6');
  await p.click('#pause');await p.locator('#seek').focus();await p.keyboard.press('End');
  await p.click('#compare');assert.equal(await p.locator('canvas').count(),2);
  await p.selectOption('#methodB','video');await p.selectOption('#variantB','shutter');
  await p.click('#play');await p.click('#sound');assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
  await p.waitForFunction(()=>audio.context.state==='running');
  await p.selectOption('#event','visualizer');
  await p.waitForFunction(()=>audio.voices.size>0);
  await p.click('#pause');await p.waitForFunction(()=>audio.voices.size===0);
  await p.selectOption('#rating','Favorite');const download=p.waitForEvent('download');await p.click('#export');
  assert.equal((await download).suggestedFilename(),'Evaluations-Motion-Studio.json');
  await p.click('#compare');assert.equal(await p.locator('canvas').count(),1);
  await p.click('#slow');assert.equal(await p.inputValue('#speed'),'0.5');
  for(const [mode,width] of [['light',960],['standard',1440],['high',1920]]){
    await p.selectOption('#quality',mode);await p.waitForFunction(w=>mainStage.canvas.width===w,width);
  }
  await p.selectOption('#quality','standard');
  const tvReady=p.waitForEvent('popup');await p.click('#tv');const tv=await tvReady;
  await tv.waitForFunction(()=>lastMessage?.id==='visualizer');
  await tv.setViewportSize({width:1000,height:1000});
  await tv.waitForFunction(()=>Math.abs(mainStage.host.getBoundingClientRect().width-1000)<2);
  const box=await tv.locator('#stage').boundingBox();
  assert.ok(Math.abs(box.width/box.height-16/9)<.001);assert.ok(box.y>200);
  assert.equal(await tv.evaluate(()=>document.documentElement.scrollHeight),1000);
  await p.click('#demo');await tv.waitForFunction(()=>lastMessage?.id==='universe');
  await p.click('#evening');await tv.waitForFunction(()=>lastMessage?.game==='grand'&&lastMessage?.id==='opening');
  await tv.close();
  await p.selectOption('#world','blind');await p.selectOption('#event','track');
  await p.waitForTimeout(1400);
  if(process.env.MOTION_CAPTURE)await p.screenshot({path:process.env.MOTION_CAPTURE});
  console.log({...inspection,renderedEffects},await p.locator('#metrics').textContent());
  await p.reload();assert.equal(await p.inputValue('#players'),'300');
  if(process.argv[2]){
    const f=await c.newPage();let remote=0;f.on('request',req=>{if(/^https?:/.test(req.url()))remote++;});
    await f.goto(pathToFileURL(resolve(process.argv[2])).href);await f.waitForFunction(()=>mainStage.image('grand').naturalWidth===960);
    await f.selectOption('#world','cinema');await f.waitForFunction(()=>mainStage.image('cinema').naturalWidth===960);
    assert.equal(remote,0);
  }
  assert.deepEqual(errors,[]);
  console.log('Commandes, TV 16:9, son, export, préférences et HTML hors ligne validés.');
} finally {await b.close();}
