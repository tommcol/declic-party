import test from 'node:test';
import assert from 'node:assert/strict';
import {qcmVerdict,qcmVerdictForGame} from '../public/qcm-verdict.js';
const q={id:'round1',options:['A','B','C','D'],answer:'B'};
const row=(id,result)=>({id,result});
test('QCM : ordre, compte final, pourcentages, absents et anciennes réponses inconnues',()=>{
 const round={question:q,results:[row('1',{attempts:2,selectedChoice:'B'}),row('2',{attempts:1,selectedArtist:'A'}),row('3',{attempts:1,selectedCover:'B'}),row('4',{}),row('5',{attempts:1,correct:true}),row('6',{attempts:1,selectedChoice:'B'})]};
 const result=qcmVerdict(q,round);
 assert.deepEqual(result.choices.map(c=>[c.option,c.count,c.percent,c.correct]),[['A',1,25,false],['B',3,75,true],['C',0,0,false],['D',0,0,false]]);
 assert.deepEqual([result.total,result.votes,result.absent,result.unknown],[6,4,1,1]);
 assert.equal(qcmVerdict(q,{question:{id:'old'},results:round.results}),null);
});
test('Aucun vote : quatre zéros et aucun résultat avant la révélation',()=>{
 const game={phase:'reveal',mode:'phone',input:'qcm',history:[{question:q,results:[row('1',{}),row('2',{})]}]};
 assert.deepEqual(qcmVerdictForGame(game,q).choices.map(c=>[c.count,c.percent]),[[0,0],[0,0],[0,0],[0,0]]);
 assert.equal(qcmVerdictForGame({...game,phase:'playing'},q),null);
 assert.equal(qcmVerdictForGame({...game,settings:{bingo:true}},q),null);
 assert.equal(qcmVerdictForGame({...game,timelineMode:'collective'},q),null);
});
