import test from 'node:test';
import assert from 'node:assert/strict';
import {musicQuestions,fairWrongChoices,frenchScreenTitle,screenChoiceWorks,specialQuestions} from '../public/catalog.js';
import {createGame,applyAction,publicGame,targets} from '../public/engine.js';
const works=['Lady and the Tramp','Toy Story','Shrek','Le Roi Lion','Goldorak','Pokémon','Coco','Raiponce'];
const tracks=works.map((work,i)=>({id:String(i),title:'Extrait '+i,artist:'Artiste '+i,preview:'/audio/'+i,work,screenSelection:true,screenOptions:works}));
test('Dessins animés : les quatre réponses sont exclusivement des œuvres et la bonne réponse est en français',()=>{
 const questions=musicQuestions(tracks,{musicGame:'tyrolien',count:8,challenge:'title',difficulty:'balanced',input:'qcm'});
 assert.equal(questions.length,8);
 for(const q of questions){assert.equal(q.target,'screenWork');assert.ok(q.options.includes(q.answer));assert.ok(q.options.every(o=>works.map(frenchScreenTitle).includes(o)));assert.equal(new Set(q.options).size,4);}
 const bella=questions.find(q=>q.answer==='La Belle et le Clochard');assert.ok(bella.workPoster);
 assert.equal(targets(bella)[0],'answer');
 const state=createGame([bella],[{id:'p',name:'P'}],'phone','qcm');
 const live=applyAction(state,{type:'play'},0);
 assert.equal(publicGame(live,'p').question.workPoster,undefined);
 const answered=applyAction(live,{type:'answer',team:'p',answer:bella.answer},live.startAt+100);
 assert.ok(answered.answers.p.correct);
 const reveal=applyAction(answered,{type:'reveal'},live.startAt+200);
 assert.equal(publicGame(reveal,'p').question.workPoster,bella.workPoster);
});
test('Les distracteurs peu utilisés sont choisis avant les plus fréquents',()=>{
 const use=new Map([['a',10],['b',10]]);
 assert.deepEqual(new Set(fairWrongChoices(['A','B','C','D','E'],'X',3,use)),new Set(['C','D','E']));
});
test('Le catalogue ne propose pas une œuvre non confirmée ni hors catégorie',()=>{
 assert.deepEqual(screenChoiceWorks([{work:'Shrek',playlists:['cartoons']},{work:'Titanic',playlists:['films']},{work:'Inconnu',workUnconfirmed:true,playlists:['cartoons']}],['cartoons']),['Shrek']);
});
test('Ciné Palace sélectionné : pas de titres génériques hors playlist',()=>{
 const qs=specialQuestions('soundtrack',tracks.map(t=>({track:t,entry:[t.title,t.artist,t.work]})),{count:8,duration:20,screenOptions:works});
 assert.equal(qs.length,8);assert.ok(qs.every(q=>q.options.every(o=>works.map(frenchScreenTitle).includes(o))));
});
