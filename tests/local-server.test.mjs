import assert from 'node:assert/strict';
import {once} from 'node:events';
import {connect as tcpConnect} from 'node:net';
import {cp, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {CARTOUCHEUR_SAMPLES,cartoucheurSampleUrl} from '../public/spectacle.js';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';

test('Le serveur Node synchronise une manche et reprend ses données et alarmes après un arrêt',{timeout:44000},async t=>{
 await buildLocal();
 const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
 const directory=await mkdtemp(join(tmpdir(),'declic-test-'));
 let app, origin;
 t.after(async()=>{
  await app?.close();
  app=null;
  await rm(directory,{recursive:true,force:true});
 });

 async function boot(dataDirectory=directory){
  app=createLocalServer({worker,PartyRoom,MusicLibrary},dataDirectory);
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  origin='http://127.0.0.1:'+app.server.address().port;
 }
 const authorization='Bearer '+'a'.repeat(64);
 async function request(path,method='GET',data){
  const response=await fetch(origin+path,{
   method,headers:{origin,authorization,'content-type':'application/json'},
   body:data===undefined?undefined:JSON.stringify(data)
  });
  assert.equal(response.status,200,await response.clone().text());
  return response.json();
 }
 async function connect(code){
  const ws=new WebSocket(origin.replace('http:','ws:')+'/api/rooms/'+code,{origin});
  const messages=[];
  ws.on('message',data=>{
   const raw=data.toString();
   messages.push(raw==='pong'?raw:JSON.parse(raw));
  });
  await once(ws,'open');
  return {
   close:()=>ws.close(),
   async closeAndWait(){
    const closed=once(ws,'close');
    ws.close();
    await closed;
   },
   messages,
   send:message=>ws.send(typeof message==='string'?message:JSON.stringify(message)),
   async waitFor(predicate,timeout=2500){
    const deadline=Date.now()+timeout;
    while(Date.now()<deadline){
     const index=messages.findIndex(predicate);
     if(index>=0)return messages.splice(index,1)[0];
     await sleep(15);
    }
    assert.fail('Message WebSocket manquant : '+JSON.stringify(messages));
   }
  };
 }
 const phase=(client,value,timeout)=>client.waitFor(m=>m.state?.phase===value,timeout).then(m=>m.state);

 await boot();
 // A loopback-only listener must never advertise an unusable LAN URL.
 assert.deepEqual(await request('/api/local/invitation-address'),{origin:null});
 for(const path of ['/','/tv','/join','/cartoucheur']){
  const response=await fetch(origin+path);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.match(await response.text(),/Déclic/i);
 }
 const stageArt=await fetch(origin+'/grand-soir-salon.webp');
 assert.equal(stageArt.status,200);
 assert.equal(stageArt.headers.get('content-type'),'image/webp');
 const motion=await fetch(origin+'/motion-studio/');
 assert.equal(motion.status,200);
 const motionHtml=await motion.text();
 assert.match(motionHtml,/Motion Studio/);
 const script=motionHtml.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)?.[1];
 assert.ok(script);
 assert.match(motion.headers.get('content-security-policy'),/script-src 'self' 'sha256-/);
 const preflightModule=await fetch(origin+'/preflight-music.js');
 assert.equal(preflightModule.status,200);
 assert.match(await preflightModule.text(),/export function musicPreflight/);
 const selectionPlan=await fetch(origin+'/selection-plan.js');
 assert.equal(selectionPlan.status,200);
 assert.match(selectionPlan.headers.get('content-type'),/javascript/);
 assert.match(await selectionPlan.text(),/export function compatiblePlaylistGroups/);
 const musicStudio=await fetch(origin+'/music-studio.js');
 assert.equal(musicStudio.status,200);
 assert.equal((await request('/api/library/music-studio?action=status')).indexed,0);
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,false);
 assert.deepEqual(await request('/api/evening'),{active:null});
 const {active}=await request('/api/evening','POST',{expected:null,id:crypto.randomUUID()});
 const {code,token}=active;
 const diagnostic=await request('/api/local/preflight');
 assert.ok(diagnostic.rows.some(row=>row.id==='save'&&row.status==='green'));
 assert.ok(diagnostic.rows.some(row=>row.id==='jingles'&&row.status==='green'));
 assert.equal((await fetch(origin+'/api/local/preflight')).status,403);
 assert.equal((await fetch(origin+'/api/local/preflight',{headers:{authorization:'Bearer '+'b'.repeat(64)}})).status,403);
 const report=await request('/api/local/diagnostic');
 assert.equal(report.schema,1);
 assert.equal(report.counts['server-start'],1);
 assert.doesNotMatch(JSON.stringify(report),new RegExp(code+'|'+token));
 assert.equal((await fetch(origin+'/api/local/diagnostic')).status,403);
 assert.equal((await fetch(origin+'/api/local/diagnostic',{headers:{authorization:'Bearer '+'b'.repeat(64)}})).status,403);
 assert.equal((await fetch(origin+'/api/rooms',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{'})).status,400);
 async function rawHTTP(raw){
  const socket=tcpConnect(app.server.address().port,'127.0.0.1');
  let result='';socket.setEncoding('utf8');socket.on('data',data=>result+=data);
  await once(socket,'connect');socket.write(raw);await once(socket,'end');socket.destroy();return result;
 }
 assert.match(await rawHTTP('GET //bad HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'),/^HTTP\/1.1 400/);
 assert.match(await rawHTTP('GET / HTTP/1.1\r\nHost: bad/host\r\nConnection: close\r\n\r\n'),/^HTTP\/1.1 400/);
 assert.match(await rawHTTP('GET / HTTP/1.1\r\nBad Header\r\n\r\n'),/^HTTP\/1.1 400/);
 assert.equal((await fetch(origin+'/api/health')).status,200);
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,true);
 const blocked=await fetch(origin+'/api/library/music-studio',{method:'POST',headers:{origin,authorization,'content-type':'application/json'},body:JSON.stringify({action:'analyze',offset:0})});
 assert.equal(blocked.status,409);
 const roomPath='/api/rooms/'+code;
 const available=await fetch(origin+roomPath);
 assert.equal(available.status,204);
 assert.equal(available.headers.get('cache-control'),'no-store');
 const flooding=new WebSocket(origin.replace('http:','ws:')+roomPath,{origin});
 flooding.on('error',()=>{});
 await once(flooding,'open');
 const closed=once(flooding,'close');
 for(let i=0;i<80;i++)flooding.send('{"type":"sync-state"}');
 await closed;
 assert.ok((await request('/api/local/diagnostic')).counts['network-overload']>=1);
 assert.equal((await fetch(origin+roomPath)).status,204);

 const pairedResponse=await fetch(origin+'/api/cartoucheur/pair',{
  method:'POST',headers:{origin,authorization,'content-type':'application/json'},
  body:JSON.stringify({room:code,roomToken:token})
 });
 assert.equal(pairedResponse.status,201,await pairedResponse.clone().text());
 const paired=await pairedResponse.json();
 assert.match(paired.code,/^[A-Z2-9]{18}$/);
 const connectResponse=await fetch(origin+'/api/cartoucheur/connect',{
  method:'POST',headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({code:paired.code})
 });
 assert.equal(connectResponse.status,201,await connectResponse.clone().text());
 const tablet=await connectResponse.json();
 const assetsResponse=await fetch(origin+'/api/cartoucheur/assets?room='+code,{headers:{authorization:'Bearer '+tablet.token}});
 assert.equal(assetsResponse.status,200,await assetsResponse.clone().text());
 const tabletSocket=await connect(code);
 tabletSocket.send({type:'cartoucheur',token:tablet.token});
 await tabletSocket.waitFor(message=>message.type==='cartoucheur-ready');
 const cartoucheurHost=await connect(code);
 cartoucheurHost.send({type:'cartoucheur-host',token});
 await cartoucheurHost.waitFor(message=>message.type==='cartoucheur-ready');
 const hostCue=cartoucheurHost.waitFor(message=>message.type==='cartoucheur-command'&&message.cue==='suspense');
 const cartoucheurTV=await connect(code);
 cartoucheurTV.send({type:'tv'});
 await cartoucheurTV.waitFor(message=>message.state);
 const revealCue=cartoucheurTV.waitFor(message=>message.type==='spectacle'&&message.effect==='reveal');
 tabletSocket.send({type:'cartoucheur-fire',kind:'sound',cue:'suspense'});
 const fired=await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired');
 assert.equal(fired.delivered,true);
 await hostCue;
 const samplePath='/cartoucheur-audio/confirmation_001.ogg';
 const sample=await fetch(origin+samplePath);
 assert.equal(sample.status,200);
 assert.equal(sample.headers.get('content-type'),'audio/ogg');
 assert.equal(Buffer.from(await sample.arrayBuffer()).subarray(0,4).toString(),'OggS');
 const sampleCue=cartoucheurHost.waitFor(message=>message.type==='cartoucheur-command'&&message.cue==='kenney-confirm');
 tabletSocket.send({type:'cartoucheur-fire',kind:'sound',cue:'kenney-confirm'});
 assert.equal((await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired')).delivered,true);
 assert.equal((await sampleCue).kind,'sound');
 const sounds=Object.keys(CARTOUCHEUR_SAMPLES);
 assert.equal(sounds.length,102);
 for(const path of [...sounds.map(cartoucheurSampleUrl),'/cartoucheur-audio/grand-soir-public.ogg']){
  const audio=await fetch(origin+path);
  assert.equal(audio.status,200);
  assert.equal(audio.headers.get('content-type'),'audio/ogg');
  assert.equal(Buffer.from(await audio.arrayBuffer()).subarray(0,4).toString(),'OggS');
 }
 const finalCue=cartoucheurHost.waitFor(message=>message.type==='cartoucheur-command'&&message.cue==='kenney-steel-final');
 tabletSocket.send({type:'cartoucheur-fire',kind:'sound',cue:'kenney-steel-final'});
 assert.equal((await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired')).delivered,true);
 assert.equal((await finalCue).kind,'sound');
 tabletSocket.send({type:'cartoucheur-fire',kind:'visual',effect:'reveal'});
 const revealFired=await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired');
 assert.equal(revealFired.delivered,true);
 assert.equal((await revealCue).visualOnly,true);
 await cartoucheurHost.closeAndWait();
 const triggerSample=()=>tabletSocket.send({type:'cartoucheur-fire',kind:'sound',cue:'kenney-confirm'});
 triggerSample();
 assert.equal((await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired'&&message.kind==='sound')).delivered,false);
 await cartoucheurTV.closeAndWait();
 tabletSocket.send({type:'cartoucheur-fire',kind:'visual',effect:'reveal'});
 assert.equal((await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired'&&message.kind==='visual')).delivered,false);
 tabletSocket.send({type:'cartoucheur-fire',kind:'sound',cue:'inconnu'});
 await tabletSocket.waitFor(message=>message.type==='error'&&message.message==='Effet cartoucheur indisponible.');
 const host=await connect(code);
 host.send({type:'host',token});
 await phase(host,'lobby');
 triggerSample();
 assert.equal((await tabletSocket.waitFor(message=>message.type==='cartoucheur-fired'&&message.kind==='sound')).delivered,true);
 assert.equal((await host.waitFor(message=>message.type==='cartoucheur-command')).cue,'kenney-confirm');
 tabletSocket.close();
 const tv=await connect(code);
 const players=await Promise.all([connect(code),connect(code)]);
 host.send({type:'host',token});
 tv.send({type:'tv'});
 players.forEach((player,index)=>player.send({type:'join',name:'Équipe '+index,avatar:index===0?39:40,compactAnswer:index===0}));
 const sessions=await Promise.all(players.map(p=>p.waitFor(m=>m.type==='session')));
 const {state:lobby}=await tv.waitFor(m=>m.state?.teams.length===2);
 assert.equal(lobby.teams.find(team=>team.id===sessions[0].id).avatar,39);
 assert.equal(lobby.teams.find(team=>team.id===sessions[1].id).avatar,undefined);
 tv.send('ping');
 await tv.waitFor(m=>m==='pong');
 assert.equal(new Set(sessions.map(s=>s.id)).size,2);
 // Les jeux retirés restent dans les archives, mais ne peuvent plus être lancés ni tirés.
 for(const [musicGame,message] of [['soundtrack',/archivé/],['progressive',/retiré/]]){
  const rejected=await fetch(origin+'/api/rooms',{method:'POST',headers:{origin,authorization,'content-type':'application/json'},body:JSON.stringify({room:code,token,musicGame})});
  assert.equal(rejected.status,400);
  assert.match((await rejected.json()).error,message);
  host.send({type:'roulette-start',kind:'game',mode:'auto',options:[{id:'blind',name:'Blind test'},{id:musicGame,name:'Jeu retiré'}]});
  assert.match((await host.waitFor(m=>m.type==='error')).message,message);
 }
 const stale=await connect(code);
 stale.send({type:'join',token:crypto.randomUUID()});
 assert.equal((await stale.waitFor(m=>m.type==='error')).code,'player-session-missing');
 stale.close();

 players[0].send({type:'show-preview',stage:'world',game:'bingo'});
 assert.match((await players[0].waitFor(m=>m.type==='error')).message,/non autorisée/);
 host.send({type:'show-preview',stage:'rules',game:'bingo'});
 await tv.waitFor(m=>m.state?.showPreview?.stage==='rules'&&m.state.showPreview.game==='bingo');
 host.send({type:'show-preview',stage:'cast',game:'bingo'});
 await tv.waitFor(m=>m.state?.showPreview?.stage==='cast');
 const lateTv=await connect(code);
 lateTv.send({type:'tv'});
 assert.deepEqual((await phase(lateTv,'lobby')).showPreview,{stage:'cast',game:'bingo'});
 lateTv.close();
 assert.ok(players.every(player=>!player.messages.some(m=>m.state?.showPreview)));
 // Only the host can show the QR on the TV; late TV connections restore the flag.
 players[0].send({type:'tv-invitation',visible:true});
 assert.match((await players[0].waitFor(m=>m.type==='error')).message,/non autorisée/);
 tv.send({type:'tv-invitation',visible:true});
 assert.match((await tv.waitFor(m=>m.type==='error')).message,/non autorisée/);
 host.send({type:'tv-invitation',visible:true});
 assert.equal((await host.waitFor(m=>m.type==='tv-invitation')).visible,true);
 assert.equal((await tv.waitFor(m=>m.type==='tv-invitation')).visible,true);
 const inviteTv=await connect(code);
 inviteTv.send({type:'tv'});
 assert.equal((await phase(inviteTv,'lobby')).tvInvitation,true);
 host.send({type:'tv-invitation',visible:false});
 assert.equal((await tv.waitFor(m=>m.type==='tv-invitation')).visible,false);
 assert.equal((await inviteTv.waitFor(m=>m.type==='tv-invitation')).visible,false);
 inviteTv.close();
 assert.ok(players.every(p=>!p.messages.some(m=>m.type==='tv-invitation'||m.state?.tvInvitation)));


 const groups=[{id:'genres',name:'Genres'},{id:'decades',name:'Décennies'}];
 const playlists=Array.from({length:7},(_,index)=>({id:'p'+index,name:'Playlist '+index}));
 host.send({type:'roulette-start',mode:'vote',kind:'playlist',animation:false,
  options:groups,categories:groups.map(group=>({...group,playlists}))});
 const {wheel:vote}=await players[0].waitFor(m=>m.wheel?.canVote);
 players.forEach(player=>player.send({type:'roulette-vote',id:vote.id,choice:'genres'}));
 const {wheel:playlistVote}=await players[0].waitFor(m=>m.wheel?.stage==='choice'&&m.wheel.canVote);
 assert.equal(playlistVote.category.id,'genres');
 players.forEach(player=>player.send({type:'roulette-vote',id:playlistVote.id,choice:playlists[3].id}));
 const {wheel:selection}=await tv.waitFor(m=>m.wheel?.result&&m.wheel?.stage==='choice');
 assert.equal(selection.optionsCount,1);
 assert.equal(selection.mode,'vote');
 assert.deepEqual(selection.result,playlists[3]);
 assert.equal((await request('/api/evening')).active.code,code);
 host.send({type:'roulette-dismiss',id:selection.id});
 await tv.waitFor(m=>m.type==='roulette'&&m.wheel===null);
 const full=await request('/api/library/candidates?playlist=mix');
 const librarySummary=await request('/api/library');
 assert.equal(full.tracks.length,librarySummary.references);
 assert.equal(librarySummary.total,5521);
 assert.ok(full.tracks.length<librarySummary.total);
 assert.equal(new Set(full.tracks.map(track=>track.id)).size,full.tracks.length);

 const question={id:'piano',universe:'music',kind:'question',prompt:'Quel instrument ?',answer:'Piano',options:['Piano','Guitare'],points:100,duration:5};
 await request('/api/rooms','POST',{room:code,token,questions:[question],input:'qcm',musicGame:'blind',randomTeamCount:2,playlist:[selection.result.name]});
 assert.equal((await tv.waitFor(m=>m.state?.question?.id===question.id)).state.showPreview,undefined);
 const prepared=await host.waitFor(m=>m.state?.questions?.[0]?.id===question.id);
 assert.deepEqual(prepared.state.playlist,[selection.result.name]);
 assert.ok(sessions.every(session=>prepared.state.teams.some(player=>player.id===session.id)));
 const expected={gameId:prepared.state.gameId,index:prepared.state.index,phase:prepared.state.phase,chainVote:false,mountainPhase:null,tyrolienPhase:null};
 players[0].send({type:'play',expected});
 await players[0].waitFor(m=>m.type==='error');
 host.send({type:'play',expected});
 host.send({type:'play',expected});
 await host.waitFor(m=>m.type==='error'&&m.message.includes('évolué'));
 const playing=await phase(tv,'playing');
 assert.equal(playing.question.answer,undefined);
 assert.equal(playing.teams.find(team=>team.id===sessions[0].id).avatar,39);
 assert.deepEqual(playing.randomTeams.map(group=>group.score),[0,0]);
 const assigned=await Promise.all(players.map(player=>phase(player,'playing')));
 assert.equal(new Set(assigned.map(state=>state.myRandomTeam)).size,2);
 const beforeSync=Date.now();
 players[0].send({type:'sync-state'});
 const synced=await players[0].waitFor(m=>m.type==='state'&&m.serverTime>=beforeSync&&m.state.phase==='playing');
 assert.equal(synced.state.startAt,playing.startAt);
 assert.equal(synced.state.endAt,playing.endAt);
 players[0].send({type:'question-displayed',questionId:question.id});
 const display=await host.waitFor(m=>m.type==='question-display'&&m.questionId===question.id);
 assert.equal(display.player,sessions[0].id);

 await sleep(Math.max(0,playing.startAt-Date.now())+40);
 players[0].send({type:'answer',questionId:question.id,answer:'Piano'});
 players[1].send({type:'answer',questionId:question.id,answer:'Guitare'});
 await Promise.all(players.map(p=>p.waitFor(m=>m.type==='received'&&m.accepted)));
 const receipt=await players[0].waitFor(m=>m.type==='round-answer');
 assert.equal(receipt.questionId,question.id);
 assert.deepEqual(receipt.me,{attempts:1,selectedChoice:'Piano'});
 assert.equal((await players[1].waitFor(m=>m.state?.me?.attempts===1)).state.me.selectedChoice,'Guitare');
 players[0].send({type:'answer',questionId:question.id,answer:'Guitare'});
 const duplicateAnswerReceipt=await players[0].waitFor(m=>m.type==='received');
 assert.equal(duplicateAnswerReceipt.accepted,false);
 assert.equal(duplicateAnswerReceipt.questionId,question.id);
 const confirmed=await players[0].waitFor(m=>m.type==='state'&&m.state?.me?.attempts===1);
 assert.equal(confirmed.state.me.selectedChoice,'Piano');
 const live=await tv.waitFor(m=>m.state?.phase==='playing'&&m.state.answered?.length===2);
 assert.equal(live.state.question.answer,undefined);
 players[0].send({type:'spectacle',effect:'spotlight'});
 assert.match((await players[0].waitFor(m=>m.type==='error')).message,/non autorisée/);
 host.send({type:'spectacle',effect:'spotlight'});
 assert.deepEqual(await tv.waitFor(m=>m.type==='spectacle'),{
  type:'spectacle',effect:'spotlight',title:'Projecteurs',detail:''
 });
 assert.equal((await host.waitFor(m=>m.type==='spectacle')).effect,'spotlight');
 assert.ok(players.every(player=>!player.messages.some(m=>m.type==='spectacle')));
 const monitor=await connect(code);
 monitor.send({type:'tv'});
 const sameRound=await phase(monitor,'playing');
 assert.equal(sameRound.endAt,live.state.endAt);
 assert.equal(sameRound.revision,live.state.revision);
 monitor.close();

 const {tracks}=await request('/api/library/tracks?playlist=mix');
 assert.ok(tracks.length>0);
 await request('/api/library/tracks','PATCH',{id:tracks[0].id,excluded:true});

 await app.close();
 app=null;
 await boot();
 assert.equal((await request('/api/evening')).active.code,code);
 const restoredPlayer=await connect(code);
 const restoredTv=await connect(code);
 restoredPlayer.send({type:'join',token:sessions[0].token});
 restoredTv.send({type:'tv'});
 assert.equal((await restoredPlayer.waitFor(m=>m.type==='session')).id,sessions[0].id);
 const revealed=await phase(restoredTv,'reveal',9000);
 assert.equal(revealed.question.answer,'Piano');
 assert.equal(revealed.randomTeams[0].id,assigned[0].myRandomTeam);
 assert.equal(revealed.randomTeams[0].score,revealed.teams.find(team=>team.id===sessions[0].id).score);
 assert.ok(revealed.teams.find(team=>team.id===sessions[0].id).score>0);
 assert.equal(revealed.teams.find(team=>team.id===sessions[1].id).score,0);
 const exclusions=await request('/api/library/tracks?playlist=mix&excluded=1');
 assert.ok(exclusions.tracks.some(track=>track.id===tracks[0].id));
 assert.ok(!(await request('/api/library/candidates?playlist=mix')).tracks.some(track=>track.id===tracks[0].id));

 const leader=await connect(code);
 leader.send({type:'host',token});
 await phase(leader,'reveal');
 leader.send({type:'next'});
 await phase(leader,'finished');
 const teamMessage=(client,predicate)=>client.waitFor(m=>m.type==='team-plan'&&predicate(m.teamPlan)).then(m=>m.teamPlan);
 for(const count of [4,6,8,10,7,2]){
  leader.send({type:'teams-config',count});
  await teamMessage(leader,plan=>plan.groups.length===count);
 }
 const second=await connect(code);
 second.send({type:'join',token:sessions[1].token});
 await second.waitFor(m=>m.type==='session');
 leader.send({type:'teams-open',open:true});
 await teamMessage(restoredPlayer,plan=>plan.open);
 restoredPlayer.send({type:'teams-choose',group:'0'});
 second.send({type:'teams-choose',group:'0'});
 const races=await Promise.all([restoredPlayer,second].map(player=>player.waitFor(m=>m.type==='error'||m.teamPlan?.groups[0].members.length===1)));
 assert.ok(races.some(m=>m.teamPlan));
 const filled=await teamMessage(leader,plan=>plan.groups[0].members.length===1);
 const firstId=filled.groups[0].members[0].id;
 const loser=firstId===sessions[0].id?second:restoredPlayer;
 const loserId=filled.unassigned[0].id;
 const rejected=races.some(m=>m.type==='error')?races.find(m=>m.type==='error'):await loser.waitFor(m=>m.type==='error');
 assert.match(rejected.message,/complète/);
 leader.send({type:'teams-mode',mode:'manual'});
 await teamMessage(leader,plan=>plan.mode==='manual');
 leader.send({type:'teams-choose',player:loserId,group:'1'});
 await teamMessage(leader,plan=>plan.unassigned.length===0&&plan.groups[1].members.length===1);

 const third=await connect(code);
 third.send({type:'join',name:'Troisième personne'});
 const thirdSession=await third.waitFor(m=>m.type==='session');
 const grown=await teamMessage(leader,plan=>plan.total===3);
 assert.deepEqual(grown.groups.map(group=>group.capacity),[2,1]);
 assert.equal(grown.groups[0].members[0].id,firstId);
 leader.send({type:'teams-mode',mode:'free'});
 await teamMessage(leader,plan=>plan.total===3&&plan.mode==='free');
 third.send({type:'teams-choose',group:'0'});
 await teamMessage(leader,plan=>plan.groups[0].members.length===2);
 await sleep(1050); // Respect the WebSocket per-client burst limit.
 leader.send({type:'teams-style',group:'1',name:'Les Comètes',color:'#a01132',icon:'☄️'});
 await teamMessage(leader,plan=>plan.groups[1].name==='Les Comètes');
 leader.send({type:'teams-gather',active:true});
 const gathering=await teamMessage(loser,plan=>plan.gather);
 assert.equal(gathering.groups[1].color,'#a01132');
 const gatheringOthers=await teamMessage(third,plan=>plan.gather);
 assert.notEqual(gatheringOthers.groups[0].color,gatheringOthers.groups[1].color);
 const traffic=third.messages.filter(m=>m.type==='team-plan').length;
 await sleep(200);
 assert.equal(third.messages.filter(m=>m.type==='team-plan').length,traffic);
 leader.send({type:'teams-gather',active:false});
 await teamMessage(third,plan=>!plan.gather&&plan.groups[1].name==='Les Comètes');

 await request('/api/rooms','POST',{room:code,token,questions:[question,{...question,id:'annulation',trackId:'99'}],input:'qcm',musicGame:'blind',teamPlay:true,randomTeamCount:2});
 await leader.waitFor(m=>m.state?.teamPlay&&m.state.phase==='lobby');
 leader.send({type:'teams-gather',active:true});
 await teamMessage(leader,plan=>plan.gather&&plan.total===3);
 leader.send({type:'play'});
 const grouped=await third.waitFor(m=>m.state?.phase==='playing'&&m.state.teamPlay);
 assert.equal(grouped.state.teamPlan,null);
 assert.equal(grouped.state.myRandomTeam,0);
 third.send({type:'teams-choose',group:'1'});
 assert.match((await third.waitFor(m=>m.type==='error')).message,/verrouillées/);
 await sleep(Math.max(0,grouped.state.startAt-Date.now())+25);
 const answer={type:'answer',questionId:question.id,answer:'Piano'};
 third.send(answer);
 await third.waitFor(message=>message.type==='received'&&message.accepted);
 leader.send({type:'pause'});
 const paused=await phase(leader,'paused');
 assert.ok(paused.remaining>0);
 const participants=[third,loser];
 for(const player of participants)for(let index=0;index<4;index++)player.send(answer);
 await Promise.all(participants.map(async player=>{
  for(let index=0;index<4;index++)assert.equal((await player.waitFor(message=>message.type==='received')).accepted,false);
 }));
 leader.send({type:'teams-gather',active:true});
 await teamMessage(leader,plan=>plan.gather);
 leader.send({type:'resume'});
 const resumed=await leader.waitFor(m=>m.state?.phase==='playing'&&m.state.event?.type==='resume');
 assert.equal(resumed.state.teamPlan,null);
 assert.equal(resumed.state.endAt-resumed.state.startAt,paused.remaining);
 assert.deepEqual(Object.keys(resumed.state.answers),[thirdSession.id]);
 loser.send(answer);
 await loser.waitFor(message=>message.type==='received'&&message.accepted);
 leader.send({type:'reveal'});
 const groupedVerdict=await phase(leader,'reveal');
 assert.deepEqual(groupedVerdict.history.at(-1).results.filter(row=>row.result.correct).map(row=>row.id).sort(),
  [thirdSession.id,loserId].sort());
 leader.send({type:'next'});
 await leader.waitFor(m=>m.state?.phase==='ready'&&m.state.index===1);
 leader.send({type:'play',questionId:'annulation'});
 const cancelledRound=await leader.waitFor(m=>m.state?.phase==='playing'&&m.state.index===1);
 await sleep(Math.max(0,cancelledRound.state.startAt-Date.now())+25);
 third.send({type:'answer',questionId:'annulation',answer:'Piano'});
 await third.waitFor(m=>m.type==='received'&&m.accepted);
 third.send({type:'cancel-round',questionId:'annulation'});
 assert.match((await third.waitFor(m=>m.type==='error')).message,/non autorisée/);
 leader.send({type:'restart-round',questionId:'annulation'});
 const {state:retry}=await leader.waitFor(m=>m.state?.phase==='ready'&&m.state.questions[1]?.sourceId==='annulation');
 const retryId=retry.questions[1].id;
 assert.notEqual(retryId,'annulation');
 assert.equal(retry.questions[1].trackId,'99');
 assert.deepEqual(retry.answers,{});
 assert.equal(retry.index,1);
 leader.send({type:'play',questionId:retryId});
 const {state:retryPlaying}=await leader.waitFor(m=>m.state?.phase==='playing'&&m.state.questions[1]?.id===retryId);
 await sleep(Math.max(0,retryPlaying.startAt-Date.now())+25);
 third.send({type:'answer',questionId:'annulation',answer:'Piano'});
 assert.match((await third.waitFor(m=>m.type==='error')).message,/terminée/i);
 third.send({type:'answer',questionId:retryId,answer:'Piano'});
 await third.waitFor(m=>m.type==='received'&&m.accepted);
 leader.send({type:'cancel-round',questionId:retryId});
 const {state:cancelled}=await leader.waitFor(m=>m.state?.phase==='finished'&&m.state.gameId===cancelledRound.state.gameId);
 assert.equal(cancelled.finishReason,'completed');
 assert.equal(cancelled.history.length,1);
 assert.deepEqual(cancelled.interruptedRounds,[{index:1,status:'restarted',trackId:'99'},{index:1,status:'cancelled',trackId:'99'}]);
 assert.deepEqual(cancelled.teams.map(team=>team.score),groupedVerdict.teams.map(team=>team.score));
 assert.equal(Object.keys(cancelled.answers).length,0);
 await request('/api/rooms','POST',{room:code,token,questions:[question],input:'qcm',musicGame:'blind'});
 const individual=await leader.waitFor(m=>m.state?.phase==='lobby'&&m.state.teamPlay===false&&m.state.teamPlan?.total===3);
 assert.equal(individual.state.randomTeams,undefined);
 assert.ok(individual.state.teamPlan.groups[0].members.some(member=>member.id===thirdSession.id));
 assert.ok(individual.state.teamResults.some(result=>result.game==='blind'&&result.groups.some(group=>group.name==='Les Comètes')));
 assert.ok(individual.state.eveningRanking.some(row=>row.id===sessions[0].id&&row.points>0));

 const clip={...question,id:'clip-piano',trackId:'77',kind:'audio',target:'title',title:'Piano',artist:'Déclic Party'};
 await request('/api/rooms','POST',{room:code,token,musicGame:'tyrolien',showAnimations:false,questions:[clip,{...clip,id:'clip-guitare',trackId:'78',title:'Guitare',answer:'Guitare'}],input:'qcm',mountain:{levels:4,bonuses:false}});
 await leader.waitFor(m=>m.state?.mountain&&m.state.phase==='lobby');
 await sleep(1050);
 leader.send({type:'teams-config',count:6});
 await teamMessage(leader,plan=>plan.groups.length===6);
 const extraPlayers=await Promise.all([connect(code),connect(code),connect(code)]);
 extraPlayers.forEach((client,index)=>client.send({type:'join',name:'Nouvelle personne '+index}));
 await Promise.all(extraPlayers.map(client=>client.waitFor(m=>m.type==='session')));
 leader.send({type:'teams-mode',mode:'auto'});
 leader.send({type:'teams-shuffle'});
 await teamMessage(leader,plan=>plan.mode==='auto'&&plan.total===6&&plan.groups.every(group=>group.members.length===1));
 leader.send({type:'play'});
 const {state:ty}=await restoredTv.waitFor(m=>m.state?.mountain&&m.state.phase==='playing');
 assert.equal(ty.mountain.teams.length,6);
 assert.ok(ty.mountain.teams.some(group=>group.name==='Les Comètes'&&group.color==='#a01132'));
 assert.equal(ty.question.answer,undefined);
 assert.equal(ty.mountain.roster,undefined);
 await sleep(Math.max(0,ty.startAt-Date.now())+30);
 extraPlayers.forEach(client=>client.send({type:'answer',questionId:ty.question.id,answer:'Piano'}));
 const replies=await Promise.all(extraPlayers.map(client=>client.waitFor(m=>m.type==='received'&&m.accepted)));
 assert.equal(replies.length,3);
 const audience=await restoredTv.waitFor(m=>m.type==='mountain-answer'&&m.count===3);
 assert.equal(audience.questionId,ty.question.id);
 assert.equal(audience.result,undefined);
 assert.equal(audience.player,undefined);
 leader.send({type:'reveal',questionId:ty.question.id});
 const {state:reveal}=await restoredTv.waitFor(m=>m.state?.mountain&&m.state.phase==='reveal');
 assert.equal(reveal.question.artist,'Déclic Party');
 assert.equal(reveal.history[0].results.filter(player=>player.result.correct).length,3);
 assert.equal(reveal.mountain.teams.filter(team=>team.position===1).length,3);
 leader.send({type:'next',questionId:ty.question.id});
 const {state:recycled}=await restoredTv.waitFor(m=>m.state?.mountain?.round===2);
 assert.equal(recycled.question.id!==ty.question.id,true);
 assert.notEqual(recycled.question.id,ty.question.id);
 assert.equal(recycled.phase,'ready');
 assert.equal(recycled.startAt,0);
 assert.equal(recycled.question.answer,undefined);
 extraPlayers[0].send({type:'answer',questionId:recycled.question.id,answer:'Piano'});
 await extraPlayers[0].waitFor(m=>m.type==='received'&&m.accepted===false);
 leader.send({type:'play',questionId:recycled.question.id});
 const alpineSecond=await restoredTv.waitFor(m=>m.state?.mountain?.round===2&&m.state.phase==='playing');
 await sleep(Math.max(0,alpineSecond.state.startAt-Date.now())+30);
 leader.send({type:'reveal',questionId:recycled.question.id});
 await restoredTv.waitFor(m=>m.state?.mountain?.round===2&&m.state.phase==='reveal');
 leader.send({type:'next',questionId:recycled.question.id});
 const {state:thirdRound}=await restoredTv.waitFor(m=>m.state?.mountain?.round===3);
 assert.equal(thirdRound.phase,'ready');
 assert.ok(![ty.question.id,recycled.question.id].includes(thirdRound.question.id));
 assert.equal(thirdRound.question.answer,undefined);
 assert.deepEqual(thirdRound.mountain.teams.map(t=>t.position),reveal.mountain.teams.map(t=>t.position));
 leader.send({type:'stop'});
 const {state:finished}=await restoredTv.waitFor(m=>m.state?.mountain&&m.state.phase==='finished');
 assert.equal(finished.gameStatistics.filter(player=>player.correct===1).length,3);
 const {state:hostResult}=await leader.waitFor(m=>m.state?.phase==='finished'&&m.state?.mountain);
 assert.equal(hostResult.eveningGameResult.status,'interrupted');
 assert.ok(hostResult.playedTracks.includes('77'));
 assert.equal(finished.playedTracks,undefined);
 assert.ok(hostResult.eveningGameResult.rows.every(row=>row.points===0));
 assert.deepEqual(hostResult.eveningRanking,finished.eveningRanking);
 const {state:phoneResult}=await extraPlayers[0].waitFor(m=>m.state?.phase==='finished'&&m.state?.mountain);
 assert.deepEqual(phoneResult.eveningPersonal,finished.eveningRanking.find(row=>row.id===phoneResult.eveningPersonal.id));
 await request('/api/rooms','POST',{room:code,token,questions:[question],input:'qcm',musicGame:'blind'});
 const {state:after}=await restoredTv.waitFor(m=>m.state?.musicGame==='blind'&&m.state.phase==='lobby'&&m.state.teams.length===6);
 assert.equal(after.eveningRanking.filter(row=>row.correct>=1).length>=3,true);
 const freshHost=await connect(code);
 freshHost.send({type:'host',token});
 const {state:freshSetup}=await freshHost.waitFor(m=>m.state?.phase==='lobby');
 assert.ok(freshSetup.playedTracks.includes('77'));
 freshHost.close();
 assert.equal((await request('/api/evening')).active.code,code);

 await request('/api/evening','DELETE',{expected:code});
 assert.equal((await fetch(origin+roomPath)).status,404);
 assert.deepEqual(await request('/api/evening?history=1'),{history:[]});
 assert.equal((await fetch(origin+'/api/evening?archive='+code,{headers:{authorization}})).status,404);
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,false);
 const fresh=(await request('/api/evening','POST',{expected:null,id:crypto.randomUUID()})).active;
 await app.close();app=null;await boot();
 assert.equal((await request('/api/evening')).active.code,fresh.code);
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,false);
 const client=crypto.randomUUID();
 assert.deepEqual(await request('/api/evening','POST',{code:fresh.code,client,activity:true}),{live:true});
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,true);
 assert.deepEqual(await request('/api/evening','POST',{code:fresh.code,client,activity:false}),{live:false});
 assert.equal((await request('/api/library/music-studio?action=status')).eveningActive,false);
 await request('/api/evening','DELETE',{expected:fresh.code});
 assert.deepEqual(await request('/api/evening'),{active:null});

});
