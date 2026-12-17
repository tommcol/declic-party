// Exécuter après buildLocal : node tests/karaoke-room.mjs
import assert from 'node:assert/strict';
import {PartyRoom} from '../dist/local-worker.mjs';
import {createGame,applyAction} from '../public/engine.js';
import {karaokeKey} from '../public/karaoke.js';
const now=Date.now(),q={id:'q',kind:'audio',trackId:'local-'+'b'.repeat(32),clipStart:5,title:'Test',artist:'Original',target:'title',answer:'Test',options:['Test','Autre'],duration:20,points:100};
let room=createGame([q,{...q,id:'q2'}],Array.from({length:3},(_,i)=>({id:'p'+i,name:'P'+i})),'phone','qcm',{autoNext:true});
room={...applyAction(room,{type:'play'},now-5000),expires:now+3600000,hostHash:'host',musicGame:'blind',karaokeConfig:{mode:'approval',minimum:2,percent:60,maxSeconds:45,every:3}};
let alarm;
const storage={get:async k=>k==='room'?structuredClone(room):undefined,put:async(k,v)=>{if(k==='room')room=structuredClone(v);},setAlarm:async v=>{alarm=v;},deleteAlarm:async()=>{alarm=null;},transaction:async f=>f(storage)};
const socket=(role,team)=>{let a={role,team},messages=[];return {messages,deserializeAttachment:()=>structuredClone(a),serializeAttachment:v=>{a=structuredClone(v);},send:data=>messages.push(JSON.parse(data))};};
const host=socket('host'),tv1=socket('tv'),tv2=socket('tv'),players=[0,1,2].map(i=>socket('player','p'+i)),sockets=[host,tv1,tv2,...players];
const service={info:()=>({available:true,duration:180,url:'/api/music/karaoke/'+'a'.repeat(48),lines:[{start:0,text:'Texte original'}],markers:[35]}),record:async()=>{}};
const actor=new PartyRoom({storage,getWebSockets:()=>sockets,setWebSocketAutoResponse(){}},{musicAssistant:{karaoke:service}});
const send=(ws,action)=>actor.webSocketMessage(ws,JSON.stringify(action),Date.now());
for(const p of players.slice(0,2)){await send(p,{type:'answer',questionId:'q',answer:'Test'});await send(p,{type:'karaoke-request',key:karaokeKey(room)});}
assert.equal(room.karaokeRound.requests.length,2);
assert.equal(tv1.messages.some(m=>m.state?.karaoke?.lines||m.karaoke?.lines),false);
await send(host,{type:'karaoke-start',key:karaokeKey(room),force:true});assert.equal(room.phase,'reveal');assert.equal(room.karaokeRound.status,'active');
assert.equal(tv1.messages.at(-1).state.karaoke.lines[0].text,'Texte original');assert.deepEqual(tv2.messages.at(-1).state.karaoke.lines,tv1.messages.at(-1).state.karaoke.lines);
assert.equal(players[0].messages.at(-1).state.karaoke.lines,undefined);const scores=room.teams.map(t=>t.score);assert.ok(scores[0]>0);
await send(players[2],{type:'answer',questionId:'q',answer:'Test'});await send(host,{type:'next'});assert.equal(room.index,0);assert.deepEqual(room.teams.map(t=>t.score),scores);
await send(host,{type:'karaoke-stop',key:karaokeKey(room)});assert.equal(room.karaokeRound.status,'finished');assert.equal(room.history.length,1);assert.deepEqual(room.teams.map(t=>t.score),scores);assert.ok(alarm>Date.now());
await send(host,{type:'next'});assert.equal(room.index,1);assert.deepEqual(room.teams.map(t=>t.score),scores);
console.log('Karaoké : intégration PartyRoom, 3 joueurs, 2 TV, arrêt et retour au jeu validés.');
