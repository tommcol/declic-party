import {normalizeShowCue} from '../public/spectacle.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {showRoundSummary,roundHighlights,vinylVoteCounts,showScene,showVenue,stageReaction,regieLiveInstruction} from '../public/show.js';

test('Grand Soir ouvre un décor par jeu et revient en salle aux entractes', () => {
  const expected={blind:'studio',progressive:'laboratory',bingo:'disco',timeline:'chronology',coversQuiz:'duel',
    soundtrack:'cinema',covers:'gallery',survival:'arena',chain:'chain'};
  for(const [musicGame,scene] of Object.entries(expected)){
    assert.equal(showScene({musicGame,phase:'playing'}),scene);
    assert.equal(showScene({musicGame,phase:'lobby',total:5}),scene);
    assert.equal(showScene({musicGame,phase:'finished'}),scene);
    assert.equal(showScene({musicGame,phase:'finished'},null,true),'plateau');
    for(const phase of ['lobby','paused']){
      assert.equal(showVenue({musicGame,phase}),'Salle principale');
    }
  }
  assert.equal(showVenue({musicGame:'tyrolien',phase:'playing'}),'Le Tyrolien');
  assert.equal(showVenue({musicGame:'tyrolien',phase:'playing'},true),'Salle principale');
});

test('La régie distingue réponses partielles, absences et ex æquo', () => {
  const answer=(id,result)=>({id,name:id,result});
  const rows=[
    answer('a',{attempts:1,correct:true,elapsed:1000}),
    answer('b',{attempts:1,correct:true,elapsed:1000}),
    answer('c',{attempts:1,correct:true,elapsed:4000}),
    answer('d',{attempts:1,correct:false,parts:['title']}),
    answer('e',{attempts:1,correct:false,elapsed:5000}),
    answer('f',{})
  ];
  const summary=showRoundSummary({results:rows});
  assert.equal(summary.complete,3);
  assert.equal(summary.partial,1);
  assert.equal(summary.wrong,1);
  assert.equal(summary.absent,1);
  assert.equal(summary.median,1000);
  assert.deepEqual(summary.latestResponses.map(row=>row.id),['e']);
  assert.deepEqual(summary.fastest.map(row=>row.id),['a','b']);
  assert.deepEqual(summary.slowest.map(row=>row.id),['c']);
  assert.deepEqual(showRoundSummary({results:rows.slice(0,2)}).slowest,[]);
});

test('La TV couronne le premier Bingo même lorsque la deuxième étape a un autre gagnant',()=>{
 const game={event:{type:'podium'},settings:{bingo:true},bingoFinishRows:1,
  teams:[{id:'a',name:'Alpha',score:100},{id:'b',name:'Beta',score:150}],
  bingoMilestones:[{rows:1,winners:['a']},{rows:2,winners:['b']}]};
 assert.deepEqual(stageReaction(game).players.map(player=>player.id),['a']);
});

test('Le graphique TV accepte uniquement quatre compteurs de réponses bornés',()=>{
 const cue={effect:'card',title:'Résultat',distribution:[12,2,3,1]};
 assert.deepEqual(normalizeShowCue(cue).distribution,[12,2,3,1]);
 assert.equal(normalizeShowCue({...cue,distribution:[300,1,0,0]}).distribution,undefined);
 assert.equal(normalizeShowCue({...cue,distribution:[12,-2,3,1]}).distribution,undefined);
 assert.equal(normalizeShowCue({...cue,effect:'spotlight'}).distribution,undefined);
});

test('L’effet Révélation du cartoucheur est reconnu par la TV',()=>{
 assert.deepEqual(normalizeShowCue({effect:'reveal'}),{
  type:'spectacle',effect:'reveal',title:'Révélation',detail:''
 });
});

test('Blind test écrit : le deuxième élément décide de la rapidité de la réponse complète',()=>{
 const result=(id,elapsed,completedElapsed)=>({id,name:id,result:{attempts:1,correct:true,parts:['title','artist'],elapsed,completedElapsed}});
 const round={question:{target:'both'},results:[result('a',1000,5000),result('b',3000,3000),result('c',2000,3000)]};
 const summary=showRoundSummary(round);
 assert.deepEqual(summary.fastest.map(row=>row.id),['b','c']);
 assert.equal(summary.median,3000);
});

test('Vinyl Factory compte le dernier choix de chaque joueur sans compter les absents',()=>{
 assert.deepEqual(vinylVoteCounts({results:[
  {result:{selectedCover:'A',attempts:2}},
  {result:{selectedCover:'C',attempts:1}},
  {result:{selectedCover:'C',attempts:1}},
  {result:{attempts:0}}
 ]}),{A:1,B:0,C:2,D:0});
});

test('Les annonces détectent un nouveau record, une égalité et une série au seuil atteint',()=>{
 const row=(id,score,elapsed,correct=true)=>({id,name:id,score,result:{attempts:1,correct,elapsed}});
 const before={results:[row('Alice',100,1500),row('Bastien',50,400,false)]};
 const latest={results:[row('Alice',150,1200),row('Bastien',150,1200)]};
 const stories=new Map(roundHighlights([before,latest],[{id:'Alice',name:'Alice',streak:3}]));
 assert.match(stories.get('record').detail,/Alice, Bastien.*1,20 s.*1,50 s/);
 assert.match(stories.get('tie-lead').detail,/Alice, Bastien à 150 points/);
 assert.match(stories.get('series').detail,/Alice · 3 bonnes réponses/);
 assert.deepEqual(roundHighlights([latest,latest],[{id:'Alice',name:'Alice',streak:4}]),[]);
 assert.deepEqual(roundHighlights([latest],[]),[]);
});

test('Une interruption et une réponse partielle ont un libellé fidèle à la manche',()=>{
 assert.deepEqual(stageReaction({phase:'finished',finishReason:'interrupted',event:{type:'podium'}},null),
  {kind:'round',label:'Bilan de la partie',players:[]});
 const row={id:'a',name:'Alice',result:{total:50,attempts:1,parts:['title'],correct:true}};
 const partial={phase:'reveal',index:0,event:{type:'reveal'},history:[{
  index:0,question:{target:'both',title:'Titre',artist:'Artiste'},results:[row]
 }],teams:[row]};
 assert.equal(stageReaction(partial,null).label,'Réponse partielle');
});

test('La régie adapte la consigne aux neuf jeux et au buzzer', () => {
  const mechanics={
    blind:/répondre/,
    bingo:/grille/,
    timeline:/frise/,
    covers:/pochette/,
    coversQuiz:/reprise/,
    soundtrack:/œuvre/,
    survival:/encore en lice/,
    chain:/sécuriser/,
    tyrolien:/équipes/
  };
  for(const [musicGame,mechanic] of Object.entries(mechanics)){
    assert.match(regieLiveInstruction({musicGame,input:'qcm'}),mechanic);
  }
  assert.match(regieLiveInstruction({musicGame:'blind',input:'buzzer'}),/buzzer/);
});
