import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction} from '../public/engine.js';
import {karaokeAction,karaokeAfterAction,karaokeView,karaokeKey,karaokeActive} from '../public/karaoke.js';
import {parseLyrics,validateLyrics,lyricFrame} from '../public/karaoke-lyrics.js';
import {SoundDesk} from '../public/audio.js';
import {createKaraokeStore} from '../local/karaoke-store.mjs';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const info={available:true,duration:180,quality:'Ligne par ligne',url:'/api/music/karaoke/'+'a'.repeat(48),lines:[{start:0,text:'Un chant original'}],markers:[35,60]};
const q={id:'q',kind:'audio',trackId:'local-'+'b'.repeat(32),clipStart:10,title:'Chant',artist:'Test',target:'title',answer:'Chant',options:['Chant','Autre'],duration:20,points:100};
function round(n=5,config={}){let s=createGame([q,{...q,id:'q2'}],Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i})),'phone','qcm',{autoNext:true});s.musicGame='blind';s.karaokeConfig={mode:'approval',percent:60,minimum:3,maxSeconds:45,every:3,...config};return applyAction(s,{type:'play'},1000);}
const connected=s=>s.teams.map(t=>t.id);
const answer=(s,id,now=5000)=>applyAction(s,{type:'answer',team:id,answer:'Chant'},now);
const kact=(s,type,extra={},ctx={})=>karaokeAction(s,{type,key:karaokeKey(s),...extra},{now:6000,connected:connected(s),info,role:'host',...ctx});
const demand=(s,id)=>kact(s,'karaoke-request',{}, {role:'player',id});
test('Demandes uniques seulement après réponse définitive et pas de fuite des paroles',()=>{
 let s=round();assert.equal(demand(s,'p0'),s);s=answer(s,'p0');s=demand(s,'p0');assert.equal(demand(s,'p0'),s);
 const host=karaokeView(s,connected(s),info,'host');assert.equal(host.requests,1);assert.equal(host.percent,20);assert.equal(host.threshold,false);
 for(const role of ['tv','player','host'])assert.equal(karaokeView(s,connected(s),info,role,'p0').lines,undefined);
 assert.equal(karaokeView(s,connected(s),info,'player','p0').mediaUrl,undefined);
});
test('Validation attend la fermeture puis scores et historique verrouillés',()=>{
 let s=round();s=answer(s,'p0');s=demand(s,'p0');s=kact(s,'karaoke-start');assert.equal(s.phase,'playing');assert.equal(s.karaokeRound.status,'approved');
 const now=s.endAt,normal=applyAction(s,{type:'timeout'},now);s=karaokeAfterAction(s,normal,{now,connected:connected(s),info});
 assert.equal(karaokeActive(s),true);assert.equal(s.phase,'reveal');assert.equal(s.nextAt,0);assert.deepEqual(s.teams,normal.teams);assert.deepEqual(s.history,normal.history);
 assert.equal(applyAction(s,{type:'answer',team:'p1',answer:'Chant'},now+1),s);
 assert.deepEqual(karaokeView(s,connected(s),info,'tv').lines,info.lines);assert.equal(karaokeView(s,connected(s),info,'player').lines,undefined);
 const stopped=kact(s,'karaoke-stop',{}, {now:now+4000});assert.equal(stopped.karaokeRound.status,'finished');assert.equal(stopped.karaokeStats[0].duration,4000);assert.deepEqual(stopped.teams,normal.teams);assert.deepEqual(stopped.history,normal.history);assert.equal(kact(stopped,'karaoke-stop'),stopped);
});
test('300 joueurs : seuil réel, dédoublonnage, reconnexion et automatique uniquement après verdict',()=>{
 let s=round(300,{mode:'auto',percent:60,minimum:3});for(let i=0;i<180;i++){s=answer(s,'p'+i);s=demand(s,'p'+i);}
 assert.equal(s.karaokeRound.requests.length,180);assert.equal(karaokeView(s,connected(s),info,'host').threshold,true);
 const online=connected(s).slice(0,100);assert.equal(karaokeView(s,online,info,'host').percent,100);
 assert.equal(karaokeView(s,connected(s).slice(179,300),info,'host').threshold,false);
 assert.equal(kact(s,'karaoke-start',{}, {role:'server'}),s);const now=s.endAt;const next=karaokeAfterAction(s,applyAction(s,{type:'timeout'},now),{now,connected:connected(s),info});assert.equal(karaokeActive(next),true);assert.equal(next.karaokeRound.count,180);
});
test('Manuel immédiat, refus, désactivation, MP3 absent et mécaniques incompatibles',()=>{
 let s=round(3,{mode:'manual'});s=answer(s,'p0');assert.equal(demand(s,'p0'),s);assert.equal(kact(s,'karaoke-start',{force:true}).phase,'reveal');
 assert.equal(kact(s,'karaoke-start',{force:true},{info:null}),s);
 assert.equal(kact({...s,mountain:{}},'karaoke-start',{force:true}).phase,'playing');
 const disabled={...s,karaokeConfig:{enabled:false}};assert.equal(kact(disabled,'karaoke-start',{force:true}),disabled);
 const refused=kact(s,'karaoke-refuse');assert.equal(kact(refused,'karaoke-start',{force:true}),refused);
});
test('LRC, LRC mot par mot, SRT, ASS, texte, offset et validation',()=>{
 const l=parseLyrics('[offset:100]\n[00:02.00]<00:02.00>Bonjour <00:03.00>à tous','lrc');assert.equal(l[0].start,2.1);assert.equal(l[0].words.length,2);
 assert.equal(parseLyrics('1\n00:00:02,000 --> 00:00:04,000\nBonjour','srt')[0].end,4);
 assert.equal(parseLyrics('[Events]\nFormat: Layer, Start, End, Text\nDialogue: 0,0:00:02.00,0:00:04.00,{\\k100}Bon{\\k100}jour','ass')[0].words.length,2);
 assert.equal(parseLyrics('Bonjour','text')[0].start,null);assert.throws(()=>validateLyrics([{start:9,text:'Test'}],8));assert.equal(lyricFrame(l,2.5).line.text,'Bonjour à tous');
});
test('Source complète : même instance audio, même position et pas de boucle ni de coupure programmée',()=>{
 const desk=new SoundDesk(),calls=[];desk.full=true;desk.fullStart=10;desk.buffer={duration:180};desk.ctx={currentTime:1,destination:{},createBufferSource:()=>({playbackRate:{},connect(){},disconnect(){},start(...a){calls.push(a);},stop(...args){calls.push(args.length?['stop',...args]:'stop');}}),createGain:()=>({gain:{},connect(){},disconnect(){}})};
 desk.play(20,3);const source=desk.source;assert.equal(source.loop,false);assert.deepEqual(calls,[[0,13],['stop',22.5]]);desk.play(20,23);assert.equal(desk.source,source);assert.equal(calls.length,2);desk.extendFull(45);assert.equal(desk.source,source);assert.deepEqual(calls.at(-1),['stop',46.35]);desk.pause();assert.equal(calls.at(-1),'stop');
});
test('Stockage local : droits explicites, empreinte, conservation des validations et jeton audio',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'karaoke-'));try{
 const file=join(dir,'test.mp3');await writeFile(file,'test');const id='b'.repeat(32),row={localId:id,title:'Test',artist:'Test',path:file,size:4,mtime:1,fingerprint:'a'.repeat(64)};
 const store=createKaraokeStore(dir,{lookup:i=>i===id?row:null,hasAudio:i=>i===id,safePath:async()=>({actual:file,info:{size:4,mtimeMs:1}}),analysis:async()=>({duration:180,detail:{waveform:[20,40]}})});
 const data={localId:id,lines:[{start:1,text:'Chant original'}],validated:true};
 await assert.rejects(store.save(data));const saved=await store.save({...data,authorized:true});assert.equal(saved.available,true);
 await assert.rejects(store.save({...data,authorized:true}));assert.equal((await store.resolveTicket(saved.url.split('/').at(-1))).actual,file);
 await assert.rejects(store.resolveTicket('invalid'));row.fingerprint='c'.repeat(64);assert.equal(store.info(id).available,false);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('À dix secondes, toutes les réponses définitives permettent un départ immédiat',()=>{
 let s=round(3);for(let i=0;i<3;i++){s=answer(s,'p'+i,5500);s=demand(s,'p'+i);}
 assert.equal(karaokeView(s,connected(s),info,'host').allAnswered,true);
 const original=applyAction(s,{type:'reveal'},11000);
 s=kact(s,'karaoke-start',{}, {now:11000});assert.equal(karaokeActive(s),true);
 assert.equal(s.karaokeRound.position,10+(11000-s.startAt)/1000);
 assert.equal(s.karaokeRound.endAt,11000+(180-s.karaokeRound.position)*1000);
 assert.deepEqual(s.history,original.history);assert.deepEqual(s.teams,original.teams);
 const full=s.karaokeRound.endAt;
 s=kact(s,'karaoke-extend',{until:'marker'},{now:12000});
 assert.ok(s.karaokeRound.endAt<full);assert.equal(s.karaokeRound.stopMode,'marker');
 s=kact(s,'karaoke-extend',{until:'full'},{now:13000});assert.equal(s.karaokeRound.endAt,full);
});
test('Validation anticipée déclenche sur la dernière réponse ; vote automatique sur la dernière demande',()=>{
 for(const mode of ['approval','auto']){
  let s=round(3,{mode});for(let i=0;i<2;i++){s=answer(s,'p'+i);s=demand(s,'p'+i);}
  if(mode==='approval')s=kact(s,'karaoke-start');
  const next=answer(s,'p2');s=karaokeAfterAction(s,next,{now:5000,connected:connected(s),info});
  if(mode==='auto'){assert.equal(s.phase,'playing');s=demand(s,'p2');}
  assert.equal(karaokeActive(s),true);assert.equal(s.history.length,1);
 }
});
test('Alignement déporté : propositions exactes, aucun remplacement des paroles',async()=>{
 const {alignDraft}=await import('../scripts/karaoke-prepare.mjs');
 const lines=[{text:'Salut à tous !'}],result={source:'reference',gate:{passed:true},segments:[{words:[{word:'Salut',start:1},{word:'à',start:2},{word:'tous',start:3}]}]};
 assert.equal(alignDraft(lines,result,20)[0].text,lines[0].text);
 assert.throws(()=>alignDraft(lines,{...result,gate:{passed:false}},20));
 assert.throws(()=>alignDraft([{text:'Autres paroles'}],result,20));
});
