import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {studioState,studioDecision,studioStages} from '../public/music-studio-state.js';
import {createMusicAutomation} from '../local/music-automation.mjs';
import {inspectVerification} from '../src/music-verification-runner.js';
import {playerCSS} from '../local/player-css.mjs';
import {buildLocal} from '../build.mjs';
const owner='a'.repeat(64),base={id:'a',title:'Titre',artist:'Artiste',localFile:true,artwork:'image',album:'Album',genre:true,identifiers:true,year:1990,records:{}};
test('Studio : MP3 et Deezer alternatifs, états réels et choix rapides',()=>{
 assert.equal(studioState(base).ready,true);
 assert.equal(studioState(base).kind,'ready');
 const missing={...base,localFile:false,excerpt:false};
 assert.equal(studioState(missing).kind,'pending');
 assert.equal(studioDecision(missing),'audio');
 const ambiguous={...missing,records:{audio:{status:'review',at:'2026-01-01'}}};
 assert.equal(studioState(ambiguous).kind,'review');
 assert.equal(studioDecision(ambiguous,ambiguous.records),'audio');
 const uncertain={...base,records:{year:{status:'review',at:'2026-01-01'}}};
 assert.equal(studioDecision(uncertain,uncertain.records),'year');
 assert.equal(studioState(uncertain).kind,'review');
 assert.equal(studioDecision(base),'expert');
 assert.equal(studioState({...base,localFile:false,excerpt:true,records:{audio:{status:'manual'}}}).ready,true);
});
test('Pipeline réel : cinq étapes, état persistant, pause et soirée puis annulation',async t=>{
 await buildLocal();
 const {default:worker}=await import('../dist/local-worker.mjs');
 const dir=await mkdtemp(join(tmpdir(),'declic-studio-home-'));
 let evening=false,job=null,scans=0,selectedFields=[],current={...base,year:null,artwork:null,work:'Film',classificationReview:true};
 const library={
  attachLocalMusic:()=>({added:0,matched:0,conflicts:[]}),
  qualitySnapshot:()=>({rows:[current]}),
  verificationView:()=>job,
  verificationStart:(mode,id,fields,ids,automation)=>{assert.deepEqual(ids,['a']);selectedFields.push(fields);job={id:'job-'+selectedFields.length,status:'done',automation,processed:0};return {job};},
  verificationControl:()=>({job}),verificationDiscardSuspended:()=>({ok:true})
 };
 const env={MUSIC_LIBRARY:{getByName:()=>library},musicAssistant:{configured:()=>({mp3Configured:true}),studio:()=>({identityConfigured:false}),scan:()=>{scans++;return {tracks:[],issues:[],total:1,next:null};}}};
 const make=()=>createMusicAutomation(dir,{delay:1e9,eveningActive:()=>evening,run:(o,task,allowed)=>worker.automationRun(o,task,allowed,env)});
 let automation=make();t.after(async()=>{await automation.close();await rm(dir,{recursive:true,force:true});});
 const start=automation.command(owner,{action:'complete-studio',triAI:true}).tasks[0];
 automation.command(owner,{action:'complete-studio'});assert.equal(automation.view(owner).tasks.length,1);
 evening=true;await automation.tick();assert.equal(scans,0);evening=false;
 await automation.tick();assert.equal(scans,1);assert.equal(automation.view(owner).tasks[0].stage,1);
 automation.command(owner,{action:'pause',id:start.id});await automation.tick();assert.equal(selectedFields.length,0);
 await automation.close();automation=make();assert.equal(automation.view(owner).tasks[0].status,'paused');
 automation.command(owner,{action:'resume',id:start.id});await automation.tick();
 for(let i=0;i<4;i++)await automation.tick();
 assert.deepEqual(selectedFields,studioStages.slice(1).map(s=>s.fields));
 await automation.tick();assert.equal(automation.view(owner).tasks[0].status,'done');
 const next=automation.command(owner,{action:'complete-studio'}).tasks[0];
 automation.command(owner,{action:'cancel',id:next.id});await automation.tick();assert.equal(scans,1);
});
test('Année MusicBrainz par ISRC et IA limitée aux catégories',async()=>{
 const track={...base,isrc:'FRABC2600001',year:1990,playlists:[]};
 const year=await inspectVerification({track,fields:['year']},{studioPipeline:true,year:async()=>1989,metadata:()=>{throw Error('Deezer ne doit pas être interrogé');}});
 assert.equal(year.year.status,'review');assert.equal(year.year.value,1989);
 const classification=await inspectVerification({track,fields:['classification']},{studioPipeline:true,policy:{},classify:async()=>({source:'Gemini · tri éditorial',tags:['pop'],year:2026,artwork:'fake',review:false})});
 assert.deepEqual(classification.classification.fill,{autoTags:['pop']});
});
test('CSS Studio exclue de la feuille joueur',()=>assert.equal(playerCSS('.music-hub-table td{color:white}@media(max-width:640px){.music-hub-actions{display:grid}}.phone{color:red}'),'@media(max-width:640px){}.phone{color:red}'));
