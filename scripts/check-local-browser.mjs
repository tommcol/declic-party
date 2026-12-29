import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const runtime=await import('../dist/local-worker.mjs');
const temp=await mkdtemp(join(tmpdir(),'declic-qa-browser-'));
const app=createLocalServer({worker:runtime.default,PartyRoom:runtime.PartyRoom,MusicLibrary:runtime.MusicLibrary},temp);
app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
const origin='http://127.0.0.1:'+app.server.address().port;
const profile=join(temp,'chrome');
const browser=spawn(process.env.DECLIC_CHROMIUM||'chromium',['--no-sandbox','--headless','--disable-gpu','--disable-dev-shm-usage','--no-proxy-server','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const key='a'.repeat(64);
const links=[];
const pauses=[];
const api=async(path,method='GET',data)=>{const r=await fetch(origin+path,{method,headers:{Origin:origin,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});assert.equal(r.status,200,await r.clone().text());return r.json();};
async function until(task,label,timeout=6000){
 const deadline=Date.now()+timeout;
 do{const value=await task();if(value)return value;await wait(60);}while(Date.now()<deadline);
 throw Error(label);
}
async function tab(port,name,width,height,mobile=false){
 const {webSocketDebuggerUrl}=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
 const ws=new WebSocket(webSocketDebuggerUrl);links.push(ws);await once(ws,'open');
 let id=0;const pending=new Map();
 ws.addEventListener('message',({data})=>{const m=JSON.parse(data);if(m.id){const t=pending.get(m.id);pending.delete(m.id);m.error?t.reject(Error(m.error.message)):t.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')pauses.push([name,m.params.exceptionDetails.exception?.description]);});
 function call(method,params={}){return new Promise((resolve,reject)=>{const k=++id;pending.set(k,{resolve,reject});ws.send(JSON.stringify({id:k,method,params}));});}
 async function run(expression){const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description);return result.result.value;}
 await call('Runtime.enable');await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
 const go=async path=>{await call('Page.navigate',{url:origin+path});await until(()=>run('document.readyState==="complete"'),'navigation '+name);};
 const bodyText=name==='TV'?'document.querySelector("iframe")?.contentDocument?.body?.innerText':'document.body?.innerText';
 const has=text=>until(()=>run('('+bodyText+')?.includes('+JSON.stringify(text)+')'),name+': '+text);
 const click=async s=>{await until(()=>run('(()=>{const b=document.querySelector('+JSON.stringify(s)+');if(!b||b.disabled)return false;b.click();return true})()'),name+': '+s);};
 return {run,go,has,click,call};
}
try{
 const port=await until(async()=>{try{return(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return null;}},'Chrome startup');
 const {active:{code,token}}=await api('/api/evening','POST',{expected:null,id:crypto.randomUUID()});
 const [host,tv,mobile,tablet]=await Promise.all([tab(port,'régie',1440,900),tab(port,'TV',1920,1080),tab(port,'smartphone',390,844,true),tab(port,'tablette',768,1024,true)]);
 await host.go('/');await host.run('localStorage.setItem("declic.hostKey",'+JSON.stringify(JSON.stringify(key))+')');await host.go('/');
 await Promise.all([tv.go('/tv?code='+code),mobile.go('/join?code='+code),tablet.go('/join')]);
 await mobile.has('Rejoindre la soirée');await tablet.has('Rejoindre la soirée');
 async function auditContrast(tab,label){
  if(!process.env.DECLIC_AXE_PATH)return;
  await tab.run(await readFile(process.env.DECLIC_AXE_PATH,'utf8')+'\n;true');
  const results=await tab.run(`axe.run({runOnly:['color-contrast']}).then(results=>({
   violations:results.violations.flatMap(rule=>rule.nodes.map(node=>({target:node.target,summary:node.failureSummary}))),
   manualReview:results.incomplete.flatMap(rule=>rule.nodes.map(node=>node.target))
  }))`);
  console.log(JSON.stringify({contrast:label,...results}));
  assert.deepEqual(results.violations,[],label);
 }
 await auditContrast(mobile,'inscription smartphone');
 await mobile.run(`document.querySelector("#join-name").value="Joueur mobile";document.querySelectorAll("[name=avatar]")[4].checked=true;document.querySelector("#join-form").requestSubmit();true`);
 await mobile.has('Vous êtes dans la place');await tv.has('Joueur mobile');
 // Both test tabs share Chromium storage. Simulate a second device without resuming the first player.
 const playerKey=JSON.stringify('declic.player.'+code);
 const savedPlayer=await mobile.run('localStorage.getItem('+playerKey+')');
 await tablet.run('localStorage.removeItem('+playerKey+')');
 await tablet.run('document.querySelector("#join-code").value='+JSON.stringify(code)+';document.querySelector("#join-name").value="Joueur tablette";document.querySelector("#join-form").requestSubmit();true');await tablet.has('Vous êtes dans la place');await tv.has('Joueur tablette');
 const question={id:'qa-browser',kind:'question',target:'title',universe:'music',prompt:'Reconnaissez ce titre',title:'Titre test',artist:'Artiste test',answer:'Titre test',options:['Titre test','Faux'],points:100,duration:15};
 await api('/api/rooms','POST',{room:code,token,questions:[question],input:'qcm',musicGame:'blind'});
 await host.click('[data-action=resume-evening]');
 await host.click('[data-action=play]');
 await tv.has('Reconnaissez ce titre');await mobile.has('Reconnaissez ce titre');
 await mobile.click('[data-action=answer][data-value="Titre test"]');
 await mobile.has('Réponse reçue');
 await mobile.has("Choix validé");
 await host.has('Laissez les joueurs répondre.');
 await auditContrast(mobile,'confirmation smartphone');
 await auditContrast(host,'régie pendant la manche');
 for(const [width,height] of [[1440,900],[1280,720]]){
  await host.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await until(()=>host.run(`['[data-action=pause]','[data-action=reveal]','[data-regie-next]'].map(selector=>{
   const node=document.querySelector(selector);
   const rect=node?.getBoundingClientRect();
   const panel=node?.closest('.desk-under')?.getBoundingClientRect();
   return Boolean(rect?.height&&rect.x>=0&&rect.y>=0&&rect.right<=innerWidth&&
    rect.bottom<=innerHeight&&(!panel||rect.bottom<=panel.bottom));
  }).every(Boolean)`),width+" × "+height+" : commandes visibles");
 }
 await host.call('Page.bringToFront');
 await host.run("document.querySelector('[data-action=pause]').focus()");
 async function pressSpace(){
  for(const type of ['keyDown','keyUp'])await host.call('Input.dispatchKeyEvent',{
   type,key:' ',code:'Space',windowsVirtualKeyCode:32,...(type==='keyDown'?{text:' '}:{}),
  });
 }
 await pressSpace();
 await tv.has('Entracte');
 await host.has('Reprendre la manche quand les joueurs sont prêts.');
 assert.equal(await host.run('document.activeElement.dataset.action'),'resume');
 await host.click('[data-action=desk-tab][data-value=assistant]');
 await host.has('On fait une courte pause. Je vous annonce la reprise.');
 await host.run("document.querySelector('[data-action=resume]').focus()");
 await pressSpace();
 await host.has('Laissez les joueurs répondre.');
 assert.equal(await host.run('document.activeElement.dataset.action'),'pause');
 await host.click('[data-action=reveal]');await tv.has('Artiste test');await mobile.has('Votre choix');
 await mobile.has("Bonne réponse !");await tablet.has("Sans réponse");
 await host.click('[data-action=desk-tab][data-value=assistant]');await host.has('Assistant local');
 await host.click('[data-action=next]');
 await host.has('Bilan de la partie');await tv.has('Podium du Grand Studio');
 assert.equal(await tv.run('(()=>{const frame=document.querySelector("iframe");const podium=frame?.contentDocument?.querySelector(".podium > div:first-child");return podium?frame.contentWindow.getComputedStyle(podium).color:null})()'),'rgb(255, 244, 219)');
 const preview='[data-action=assistant-preview][data-value=game-summary]';
 await host.call('Page.bringToFront');
 await until(()=>host.run(`!!document.querySelector('${preview}')`),'aperçu assistant');
 await host.run(`document.querySelector('${preview}').focus()`);
 const keypress=async (key,modifiers=0)=>{
  for(const type of ['rawKeyDown','keyUp'])await host.call('Input.dispatchKeyEvent',{type,key,code:key,modifiers,
   windowsVirtualKeyCode:{Tab:9,Escape:27}[key]});
 };
 await host.click(preview);
 await host.has('Diffuser à la TV');
 await auditContrast(host,'aperçu de diffusion');
 assert.equal(await host.run("document.querySelector('[role=dialog],dialog').getAttribute('aria-labelledby')!==null"),true);
 for(let i=0;i<6;i++){
  await keypress('Tab');
  assert.equal(await host.run("!!document.activeElement.closest('dialog,[role=dialog]')"),true);
 }
 await keypress('Tab',8);
 assert.equal(await host.run("!!document.activeElement.closest('dialog')"),true);
 assert.equal(await host.run('getComputedStyle(document.activeElement).outlineColor'),'rgb(83, 37, 130)');
 await keypress('Escape');
 assert.equal(await host.run(`document.activeElement.matches('${preview}')`),true);
 await host.click(preview);
 await host.has('Diffuser à la TV');
 await host.click('[data-action=assistant-air]');await tv.has('Bilan de la partie');
 const frames=[];
 for(const [width,height] of [[1920,1080],[3840,2160]]){
  await tv.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  const m=await tv.run('({width:innerWidth,scroll:document.documentElement.scrollWidth,stage:!!document.querySelector("iframe")?.contentDocument?.querySelector(".tv-shell .stage")})');
  assert.equal(m.width,width);assert.ok(m.scroll<=width+2&&m.stage,JSON.stringify(m));
  await tv.call('Page.bringToFront');
  const samples=await tv.run(`new Promise(resolve=>{const deltas=[];let prev;function frame(now){if(prev!=null)deltas.push(now-prev);prev=now;if(deltas.length===60)resolve(deltas);else requestAnimationFrame(frame);} requestAnimationFrame(frame);})`);
  frames.push({width,height,median:samples.sort((a,b)=>a-b)[29],p95:samples[56]});
  if(width===1920&&process.env.DECLIC_QA_SCREENSHOT){const shot=await tv.call('Page.captureScreenshot',{format:'jpeg',quality:73});await writeFile(process.env.DECLIC_QA_SCREENSHOT,Buffer.from(shot.data,'base64'));}

 }
 const layout=await mobile.run('({width:innerWidth,scroll:document.documentElement.scrollWidth})');assert.ok(layout.scroll<=layout.width+2,JSON.stringify(layout));
 await mobile.call('Network.enable');
 await mobile.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await mobile.call('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await mobile.run('localStorage.setItem('+playerKey+','+JSON.stringify(savedPlayer)+')');
 await mobile.go('/join?code='+code);await mobile.has('Joueur mobile');
 await until(()=>mobile.run('document.querySelector(".phone-score")?.innerText.includes("Joueur mobile")'),'reprise du bon joueur');
 await api('/api/evening','DELETE',{expected:code});
 // Closed evenings are deliberately no longer archived.
 assert.ok(!(await api('/api/evening')).active);
 assert.deepEqual((await api('/api/evening?history')).history,[]);
 const archived=await fetch(origin+'/api/evening?archive='+code,{headers:{Origin:origin,Authorization:'Bearer '+key}});
 assert.equal(archived.status,404);
 await host.go('/');
 await host.has('Créer une nouvelle soirée');
 assert.equal(await host.run('document.querySelectorAll("[data-action=evening-archives],[data-action=archive-open]").length'),0);
 assert.deepEqual(pauses,[]);
 console.log(JSON.stringify({pass:true,devices:['1440x900','390x844','768x1024','1920x1080','3840x2160'],reveal:true,assistant:true,closedWithoutArchive:true,frames}));
}finally{for(const ws of links)ws.close();browser.kill('SIGTERM');await app.close();await wait(250);await rm(temp,{recursive:true,force:true});}
