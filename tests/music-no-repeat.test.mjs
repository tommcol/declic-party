import test from 'node:test';
import assert from 'node:assert/strict';
import {uniqueMusicQuestions} from '../public/engine.js';
import {musicQuestions,fairWrongChoices} from '../public/catalog.js';
test('Identité musicale : même extrait ou réédition, un seul tirage',()=>{
 const rows=[{trackId:'1',title:'Été',artist:'Artiste'},{trackId:'1',title:'Autre crédit',artist:'Autre'},{trackId:'2',title:'Ete (Remastered 2020)',artist:'Artiste'},{trackId:'3',title:'Été',artist:'Autre artiste'}];
 assert.deepEqual(uniqueMusicQuestions(rows),[rows[0],rows[3]]);
});
test('Quarante manches distinctes et distracteurs diversifiés',()=>{
 const tracks=Array.from({length:60},(_,i)=>({id:String(i),title:'Titre '+i,artist:'Artiste '+i,preview:'/preview/'+i,choiceTitles:Array.from({length:100},(_,j)=>'Autre '+j)}));
 tracks.push({...tracks[0],id:'duplicate',title:'Titre 0 (Remaster)'});
 const questions=musicQuestions(tracks,{count:40,musicGame:'tyrolien',challenge:'title',difficulty:'balanced',duration:30});
 assert.equal(questions.length,40);assert.equal(uniqueMusicQuestions(questions).length,40);
 for(const q of questions){assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer));}
 const wrong=questions.flatMap(q=>q.options.filter(v=>v!==q.answer));assert.ok(new Set(wrong).size>=40);
});
test('Évite de reproposer immédiatement les mêmes mauvaises réponses',()=>{
 const values=Array.from({length:12},(_,i)=>'Choix '+i),usage=new Map();
 const first=fairWrongChoices(values,'Correct',3,usage);
 const second=fairWrongChoices(values,'Correct',3,usage,first);
 assert.equal(second.filter(v=>first.includes(v)).length,0);
});
