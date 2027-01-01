import test from 'node:test';
import assert from 'node:assert/strict';
import {liveBrief,liveStrip} from '../public/host-views.js';
import {targets,roundOutcome,responseElapsed,bingoProgress} from '../public/engine.js';

function context(){
 const players=[{id:'a',name:'A',score:10},{id:'b',name:'B',score:9},{id:'c',eliminated:true}];
 return {players,game:{phase:'playing',answers:{}},q:{title:'Secret',artist:'Test',target:'both'},
  targets,roundOutcome,responseElapsed,bingoProgress,esc:v=>String(v).replaceAll('<','&lt;'),seconds:t=>t+' ms'};
}
test('Direct privé, masqué en participation, conduite automatique et au verdict',()=>{
 const ctx=context();
 ctx.q.prompt='<img>';
 assert.match(liveStrip(ctx),/&lt;img>/);
 for(const flags of [{hostPlayer:'a'},{settings:{autoHost:true}},{phase:'reveal'},{phase:'finished'}]){
  assert.equal(liveStrip({...ctx,game:{...ctx.game,...flags}}),'');
 }
});
test('Direct : réponses partielles, temps de validation, éliminés et écart',()=>{
 const ctx=context(),answers=ctx.game.answers;
 answers.a={attempts:1,parts:['title'],elapsed:500};
 answers.c={attempts:1,parts:['title','artist'],elapsed:50};
 assert.match(liveBrief(ctx).cue,/partie de la réponse/);
 answers.a={...answers.a,parts:['title','artist'],completedElapsed:3000};
 answers.b={attempts:1,parts:['title','artist'],elapsed:2000};
 assert.match(liveBrief(ctx).stats,/2 justes.*2000 ms/);
 assert.doesNotMatch(liveBrief(ctx).cue,/trois secondes/);
 assert.match(liveBrief(ctx).lines[0],/1 pt d’avance/);
 answers.a.completedElapsed=2900;
 assert.match(liveBrief(ctx).cue,/2 bonnes réponses en moins/);
 ctx.players[1].score=10;
 assert.match(liveBrief(ctx).lines[0],/égalité/);
});
test('Enjeux du Tyrolien, duel et Bingo',()=>{
 const ctx=context();
 ctx.game.mountain={levels:6,bonuses:true,teams:[{name:'Rouges',streak:3},{name:'Bleus',position:6}]};
 assert.match(liveBrief(ctx).lines.join(' '),/Rouges.*attaque.*chute.*Bleus/);
 delete ctx.game.mountain;
 ctx.game.settings={survival:true};
 assert.match(liveBrief(ctx).lines[0],/Duel final/);
 ctx.game.settings={bingo:true};
 ctx.players[0].bingo={card:Array.from({length:16},(_,id)=>({id})),marked:[0,1,2]};
 assert.match(liveBrief(ctx).lines[0],/une case/);
});

test('Préparation : progression sur les extraits contrôlés et remplacement',async()=>{
 const {verifyGameAudio}=await import('../public/host-commands.js');
 const reports=[];
 const ctx={reportPreparation:r=>reports.push(r),questionPreview:q=>q.title,desk:{
  checkExcerpt:async title=>{if(title==='absent')throw Error('Absent');return {duration:10};}
 }};
 const result=await verifyGameAudio(ctx,[{title:'absent'},{title:'valide'}],[{title:'réserve'}]);
 assert.deepEqual(result.questions.map(q=>q.title),['réserve','valide']);
 assert.equal(reports[0].ready,0);
 assert.equal(reports.at(-1).ready,2);
 assert.equal(reports.at(-1).replaced,1);
 assert.equal(reports.at(-1).failed,1);
});

test('Préparation bloquée du Blind test, délai de 45 secondes et nouvel essai',async t=>{
 const {verifySelection}=await import('../public/host-commands.js');
 t.mock.timers.enable({apis:['setTimeout']});
 let attempts=0;
 const ctx={config:{musicGame:'blind'},render(){},desk:{unlock:async()=>{}},
  prepareBlind:async({signal})=>{
   if(++attempts===1)await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  }};
 const pending=verifySelection(ctx);
 await new Promise(resolve=>setImmediate(resolve));
 await verifySelection(ctx);
 assert.equal(attempts,1);
 t.mock.timers.tick(45000);
 await pending;
 assert.match(ctx.launchError,/trop de temps/);
 assert.equal(ctx.busy,false);
 assert.equal(ctx.preparationController,null);
 await verifySelection(ctx);
 assert.equal(attempts,2);
 assert.equal(ctx.launchError,'');
});
