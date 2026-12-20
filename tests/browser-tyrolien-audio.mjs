import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {WebSocket} from 'ws';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-tyrolien-audio-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
const sockets=[];
let browser;

function wave(){
 const rate=16000, wav=Buffer.alloc(44+rate*2);
 wav.write('RIFF',0);
 wav.writeUInt32LE(wav.length-8,4);
 wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);
 wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(rate,24);
 wav.writeUInt32LE(rate*2,28);
 wav.writeUInt16LE(2,32);
 wav.writeUInt16LE(16,34);
 wav.write('data',36);
 wav.writeUInt32LE(rate*2,40);
 for(let n=0;n<rate;n++)wav.writeInt16LE(Math.round(6000*Math.sin(n*2*Math.PI*440/rate)),44+n*2);
 return wav;
}

try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port;
 const credential='a'.repeat(64);
 async function request(path,data){
  const response=await fetch(origin+path,{method:'POST',
   headers:{origin,authorization:'Bearer '+credential,'content-type':'application/json'},
   body:JSON.stringify(data)});
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 const {active:{code,token}}=await request('/api/evening',{expected:null,id:crypto.randomUUID()});
 const questions=['Piano','Guitare','Batterie'].map((title,index)=>({
  id:'question-'+index,trackId:String(index+1),kind:'audio',universe:'music',target:'title',
  title,answer:title,provider:'Deezer',link:'https://www.deezer.com/track/'+(index+1),prompt:'Quel instrument ?',options:['Piano','Guitare','Batterie','Flûte'],
  duration:10,points:100
 }));
 await request('/api/rooms',{room:code,token,musicGame:'tyrolien',input:'qcm',questions});
 async function connect(){
  const socket=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
  const messages=[];
  socket.on('message',data=>messages.push(JSON.parse(data.toString())));
  sockets.push(socket);
  await once(socket,'open');
  return {
   send:value=>socket.send(JSON.stringify(value)),
   async take(predicate){
    const deadline=Date.now()+10000;
    while(Date.now()<deadline){
     const found=messages.findIndex(predicate);
     if(found>=0)return messages.splice(found,1)[0];
     await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.fail('Message attendu absent');
   }
  };
 }
 const control=await connect();
 control.send({type:'host',token});
 await control.take(m=>m.state?.phase==='lobby');
 await Promise.all(['Ambre','Bleu'].map(async name=>{
  const player=await connect();
  player.send({type:'join',name});
  await player.take(m=>m.type==='session');
 }));
 control.send({type:'teams-mode',mode:'auto'});
 control.send({type:'teams-shuffle'});
 await control.take(m=>m.teamPlan?.groups.every(group=>group.members.length===1));
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const host=await browser.newPage({viewport:{width:1440,height:900}});
 host.setDefaultTimeout(10000);
 await host.addInitScript(key=>localStorage.setItem('declic.hostKey',JSON.stringify(key)),credential);
 const sound=wave();
 let failedLoads=0;
 let trackTwoMode='unreadable';
 await host.route('**/api/music/preview/*',async route=>{
  const track=new URL(route.request().url()).pathname.split('/').at(-1);
  if(track==='2'&&trackTwoMode!=='available'){
   failedLoads++;
   if(trackTwoMode==='unavailable'){
    await route.fulfill({status:503,body:'Source temporairement indisponible'});
    return;
   }
   await new Promise(resolve=>setTimeout(resolve,1800));
   await route.fulfill({contentType:'audio/wav',body:'extrait illisible'});
  }else await route.fulfill({contentType:'audio/wav',body:sound});
 });
 await host.goto(origin);
 await host.locator('[data-action="resume-evening"]').click();
 await host.locator('[data-action="play"]').click();
 const first=(await control.take(m=>m.state?.phase==='playing')).state;
 await host.waitForTimeout(Math.max(0,first.startAt-Date.now())+150);
 await host.locator('[data-action="reveal"]').click();
 await control.take(m=>m.state?.phase==='reveal');
 await host.locator('[data-action="next"]').click();
 const ready=(await control.take(m=>m.state?.phase==='ready')).state;
 assert.equal(ready.startAt,0);
 await host.getByText('Extrait indisponible. Utilise le bouton de lancement pour réessayer.',{exact:true}).first().waitFor();
 control.send({type:'sync-state'});
 const stillReady=(await control.take(m=>m.state?.questions[m.state.index].id===ready.questions[ready.index].id)).state;
 assert.equal(stillReady.phase,'ready');
 assert.equal(stillReady.history.length,1);
 await host.locator('[data-action="skip"]').click();
 const replacement=(await control.take(m=>m.state?.phase==='playing'&&m.state.index===2)).state;
 assert.equal(replacement.history.length,1);
 assert.deepEqual(replacement.interruptedRounds||[],[]);
 assert.deepEqual(replacement.teams.map(team=>team.score),first.teams.map(team=>team.score));
 console.log('Chromium : un extrait Tyrolien lent et illisible laisse le chrono arrêté. Remplacement sans pénalité.');
 control.send({type:'stop'});
 await control.take(m=>m.state?.phase==='finished');
 const timelineQuestions=Array.from({length:5},(_,i)=>({...questions[i%3],id:'timeline-'+i,trackId:String(i+1),title:'Titre chronologique '+i,artist:'Studio',year:1970+i,target:'timeline',duration:5}));
 await request('/api/rooms',{room:code,token,musicGame:'timeline',input:'qcm',questions:timelineQuestions,
  settings:{timelineMode:'individual',timelineAnchor:{id:'anchor',title:'Ancre',artist:'Studio',year:1960}}});
 await control.take(m=>m.state?.phase==='lobby'&&m.state.musicGame==='timeline');
 // These games are prepared through the API, rather than via the host's game
 // picker. Resume the new game through the real host entry point.
 await host.goto(origin);
 await host.locator('[data-action="resume-evening"]:enabled').click();
 await host.locator('[data-action="play"]:enabled').click();
 const timelineFirst=(await control.take(m=>m.state?.phase==='playing'&&m.state.musicGame==='timeline')).state;
 await control.take(m=>m.state?.phase==='reveal'&&m.state.musicGame==='timeline');
 await host.locator('[data-action="next"]:enabled').click();
 const timelineReady=(await control.take(m=>m.state?.phase==='ready'&&m.state.musicGame==='timeline')).state;
 assert.equal(timelineReady.index,1);
 await host.getByText('Le fichier de cet extrait est illisible.',{exact:true}).first().waitFor();
 control.send({type:'sync-state'});
 const held=(await control.take(m=>m.state?.phase==='ready'&&m.state.musicGame==='timeline'&&m.state.index===1)).state;
 assert.equal(held.history.length,1);
 await host.locator('[data-action="skip"]:enabled').click();
 const passed=(await control.take(m=>m.state?.phase==='ready'&&m.state.musicGame==='timeline'&&m.state.index===2)).state;
 assert.equal(passed.history.length,1);
 assert.deepEqual(passed.teams.map(t=>t.score),held.teams.map(t=>t.score));
 await host.locator('[data-action="play"]:enabled').click();
 await control.take(m=>m.state?.phase==='playing'&&m.state.musicGame==='timeline'&&m.state.index===2);
 console.log('Chromium : la Frise avance vers un extrait prêt, refuse le fichier illisible et autorise son remplacement.');
 control.send({type:'stop'});
 await control.take(m=>m.state?.phase==='finished'&&m.state.musicGame==='timeline');
 const autoQuestions=timelineQuestions.map(q=>({...q,id:'auto-'+q.id}));
 await request('/api/rooms',{room:code,token,musicGame:'timeline',input:'qcm',questions:autoQuestions,
  settings:{autoHost:true,autoNextSeconds:3,timelineMode:'individual',timelineAnchor:{id:'anchor',title:'Ancre',artist:'Studio',year:1960}}});
 await control.take(m=>m.state?.phase==='lobby'&&m.state.settings?.autoHost);
 const attemptsBefore=failedLoads;
 await host.goto(origin);
 await host.locator('[data-action="resume-evening"]:enabled').click();
 await host.locator('[data-action="play"]:enabled').click();
 const autoFirst=(await control.take(m=>m.state?.phase==='playing'&&m.state.settings?.autoHost&&m.state.index===0)).state;
 await control.take(m=>m.state?.phase==='reveal'&&m.state.settings?.autoHost&&m.state.index===0);
 await host.getByText('Lancement automatique en attente',{exact:true}).waitFor();
 await host.getByRole('button',{name:'Réessayer l’extrait',exact:true}).waitFor();
 assert.equal(await host.getByText('Titre chronologique 1',{exact:true}).count(),0);
 await host.waitForTimeout(650);
 assert.equal(failedLoads,attemptsBefore+1,'Une seule tentative automatique sur le fichier illisible');
 control.send({type:'sync-state'});
 const blocked=(await control.take(m=>m.state?.phase==='ready'&&m.state.settings?.autoHost&&m.state.index===1)).state;
 assert.equal(blocked.history.length,1);
 assert.ok(blocked.startAt===0||blocked.startAt===autoFirst.startAt);
 await host.locator('[data-action="skip"]:enabled').click();
 const automaticReplacement=(await control.take(m=>m.state?.phase==='playing'&&m.state.settings?.autoHost&&m.state.index===2)).state;
 assert.equal(automaticReplacement.history.length,1);
 assert.deepEqual(automaticReplacement.teams.map(t=>t.score),blocked.teams.map(t=>t.score));
 console.log('Chromium : la Frise automatique s’arrête sur le fichier illisible, garde les réponses masquées et repart seule après remplacement.');

 trackTwoMode='unavailable';
 await control.take(m=>m.state?.phase==='reveal'&&m.state.settings?.autoHost&&m.state.index===2);
 await control.take(m=>m.state?.phase==='playing'&&m.state.settings?.autoHost&&m.state.index===3);
 await control.take(m=>m.state?.phase==='reveal'&&m.state.settings?.autoHost&&m.state.index===3);
 const unavailable=(await control.take(m=>m.state?.phase==='ready'&&m.state.settings?.autoHost&&m.state.index===4)).state;
 await host.locator('.automatic-safe-studio [role="alert"]').getByText('Cet extrait ne peut pas être chargé.',{exact:false}).waitFor();
 const unavailableId=unavailable.questions[unavailable.index].id;
 assert.equal(await host.getByText('Titre chronologique 4',{exact:true}).count(),0);
 trackTwoMode='available';
 await host.getByRole('button',{name:'Réessayer l’extrait',exact:true}).click();
 const retried=(await control.take(m=>m.state?.phase==='playing'&&m.state.settings?.autoHost&&m.state.index===4)).state;
 assert.equal(retried.questions[retried.index].id,unavailableId);
 assert.deepEqual(retried.history,unavailable.history);
 assert.deepEqual(retried.teams.map(team=>team.score),unavailable.teams.map(team=>team.score));
 assert.equal(await host.locator('.automatic-safe-studio [role="alert"]').count(),0);
 await control.take(m=>m.state?.phase==='reveal'&&m.state.settings?.autoHost&&m.state.index===4);
 const completed=(await control.take(m=>m.state?.phase==='finished'&&m.state.settings?.autoHost)).state;
 assert.deepEqual(completed.history.map(round=>round.index),[0,2,3,4]);
 assert.equal(completed.finishReason,'completed');
 console.log('Chromium : après retour de la source, la régie réessaie le même titre et la Frise termine automatiquement.');

}finally{
 for(const socket of sockets)socket.close();
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
