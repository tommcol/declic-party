import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame,bingoQuestionId,bingoGrandWinners,audioRemaining,DEMO,roundStatistics,roundSuccessRates,snapshotGame,eveningGamePoints,competitionRanking} from '../public/engine.js';
const teams=[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}];
const audio={id:'audio',kind:'audio',prompt:'Le titre ?',answer:'Titre',title:'Titre',artist:'Artiste',target:'title',options:['Titre','Faux','Non','Autre'],duration:30,points:100};
const start=(input='buzzer',settings={},q=audio)=>applyAction(createGame([q],teams,'phone',input,{speed:false,streak:false,...settings}),{type:'play'},1000);
test('Téléphone-buzzer : priorité, mauvaise réponse, blocage et validation animateur',()=>{let s=start();s=applyAction(s,{type:'buzz',team:'a'},5000);assert.equal(s.buzz,'a');assert.equal(applyAction(s,{type:'buzz',team:'b'},5001),s);assert.equal(applyAction(s,{type:'answer',team:'a',answer:'Titre'},5100),s);s=applyAction(s,{type:'judge',correct:false},6000);assert.ok(s.blocked.includes('a'));assert.equal(applyAction(s,{type:'buzz',team:'a'},6100),s);s=applyAction(s,{type:'buzz',team:'b'},6200);s=applyAction(s,{type:'judge',correct:true},6300);assert.equal(s.phase,'reveal');assert.equal(s.teams[1].score,50);});
test('Un téléphone QCM ne peut pas interrompre la manche avec un buzz',()=>{const s=start('qcm');assert.equal(applyAction(s,{type:'buzz',team:'a'},5000),s);});
test('Progressif : arrêt du son après 1s, nouveau départ de 2s et réduction des points',()=>{let s=start('buzzer',{listening:'progressive',speed:true});assert.equal(audioRemaining(s,3999),0);assert.equal(audioRemaining(s,4500),.5);assert.equal(audioRemaining(s,5100),0);s=applyAction(s,{type:'listen-more',questionId:'audio'},6000);assert.equal(s.listenStep,1);assert.equal(audioRemaining(s,7500),1.5);s=applyAction(s,{type:'buzz',team:'a'},8000);s=applyAction(s,{type:'judge',correct:true},9000);assert.equal(s.teams[0].score,40);assert.equal(s.history[0].results[0].result.breakdown.speed,0);});
test('Une pause conserve le temps d’écoute restant, même après une longue attente',()=>{let s=start('buzzer',{listening:'progressive'});s=applyAction(s,{type:'pause'},4500);s=applyAction(s,{type:'resume'},20000);assert.ok(Math.abs(audioRemaining(s,20200)-.3)<1e-9);assert.equal(audioRemaining(s,21000),0);});
test('Toutes les équipes bloquées en progressif peuvent retenter au palier suivant',()=>{let s=start('buzzer',{listening:'progressive'});for(const [i,team]of ['a','b'].entries()){s=applyAction(s,{type:'buzz',team},5000+i*1000);s=applyAction(s,{type:'judge',correct:false},5500+i*1000);}assert.equal(s.phase,'paused');s=applyAction(s,{type:'listen-more'},7000);assert.deepEqual(s.blocked,[]);assert.equal(s.phase,'playing');});
test('Progressif QCM : nouvel essai à chaque palier, points déjà acquis inchangés',()=>{let s=start('qcm',{listening:'progressive'});s=applyAction(s,{type:'answer',team:'a',answer:'Faux'},5000);s=applyAction(s,{type:'answer',team:'b',answer:'Titre'},5001);s=applyAction(s,{type:'listen-more'},6000);s=applyAction(s,{type:'answer',team:'a',answer:'Titre'},8000);s=applyAction(s,{type:'reveal'},9000);assert.equal(s.teams[0].score,40);assert.equal(s.teams[1].score,50);});
test('La quatrième écoute est la dernière et une ancienne question est refusée',()=>{let s=start('buzzer',{listening:'progressive'});for(let i=0;i<3;i++)s=applyAction(s,{type:'listen-more'},6000+i*2000);assert.equal(s.listenStep,3);assert.equal(applyAction(s,{type:'listen-more'},13000),s);assert.equal(applyAction(s,{type:'buzz',team:'a',questionId:'ancienne'},13000),s);});
test('Paroles : coupure précise, aucun retour du son après pause et réponse générique',()=>{const q={...DEMO.find(q=>q.kind==='lyrics'),title:'Titre privé',artist:'Artiste privé'};let s=start('text',{},q);assert.equal(audioRemaining(s,6500),.5);assert.equal(audioRemaining(s,7000),0);s=applyAction(s,{type:'pause'},8000);s=applyAction(s,{type:'resume'},12000);assert.equal(audioRemaining(s,12001),0);s=applyAction(s,{type:'answer',team:'a',answer:'Pierrot'},13000);s=applyAction(s,{type:'reveal'},14000);assert.equal(s.teams[0].score,100);});
test('Vue téléphone : état du palier partagé, solution et médias personnels protégés',()=>{const s=start('buzzer',{listening:'progressive'});s.questions[0].mediaKey='secret';s.questions[0].audioUrl='/private';const p=publicGame(s,'a');assert.equal(p.settings.listening,'progressive');assert.equal(p.listenStep,0);assert.equal(p.question.title,undefined);assert.equal(p.question.audioUrl,undefined);assert.equal(p.question.mediaKey,undefined);assert.deepEqual(p.question.options,[]);});

test('Dernier survivant : vies, départage et réponses des éliminés',()=>{
 const participants=[...teams,{id:'c',name:'Gamma'}];
 let s=createGame([audio,audio,audio],participants,'phone','qcm',{survival:true,survivalLives:1});
 const act=(type,now,extra={})=>{s=applyAction(s,{type,...extra},now);};
 act('play',1000);
 act('answer',5000,{team:'a',answer:'Titre'});
 act('answer',5001,{team:'b',answer:'Titre'});
 act('reveal',6000);
 assert.equal(publicGame(s,'c').teams.find(t=>t.id==='c').lives,0);
 act('next',7000);
 act('play',8000);
 act('answer',12000,{team:'c',answer:'Titre'});
 assert.deepEqual(publicGame(s,'c').me,{attempts:1,selectedChoice:'Titre'});
 assert.deepEqual(publicGame(s).answered,[]);
 assert.equal(publicGame(s,'c').spectatorPoints,0);
 const accepted=s;
 act('answer',12001,{team:'c',answer:'Faux'});
 assert.equal(s,accepted);
 act('reveal',13000);
 assert.equal(s.teams.find(t=>t.id==='c').eliminated,true);
 assert.equal(s.teams.find(t=>t.id==='c').score,0);
 assert.ok(!s.history.at(-1).results.some(row=>row.id==='c'));
 assert.equal(publicGame(s,'c').spectatorPoints,50);
 assert.equal(publicGame(s,'a').spectatorPoints,undefined);
 assert.equal(publicGame(s).spectatorPoints,undefined);
 assert.equal(publicGame(s).survivalRound.replay,true);
 assert.deepEqual(publicGame(s).survivalRound.outcomes,[
  {id:'a',status:'eliminated',answered:false},{id:'b',status:'eliminated',answered:false}
 ]);
 assert.equal(s.survivalWinner,undefined);
 assert.deepEqual(s.teams.map(t=>t.lives),[1,1,0]);
 act('next',14000);
 act('play',15000);
 act('answer',19000,{team:'b',answer:'Titre'});
 act('reveal',20000);
 assert.equal(publicGame(s,'b').survivalWinner,'b');
 assert.equal(s.teams.find(t=>t.id==='b').lives,1);
 act('next',21000);
 assert.equal(s.phase,'finished');
 assert.equal(publicGame(s).survivalWinner,'b');
 assert.equal(eveningGamePoints(s).b,100);
});

test('Bingo : mêmes 16 titres, choix secret, cochage à la révélation et trois étapes',()=>{
 const questions=Array.from({length:16},(_,i)=>({...audio,id:'song-'+i,title:'Titre '+i}));
 let s=createGame(questions,teams,'phone','qcm',{bingo:true});
 let now=1000;
 const act=(type,extra={})=>{s=applyAction(s,{type,...extra},now);};
 act('play');
 assert.equal(new Set(s.teams[0].bingo.card.map(q=>q.id)).size,16);
 assert.notDeepEqual(s.teams[0].bingo.card,s.teams[1].bingo.card);
 assert.equal(publicGame(s).bingoCard,undefined);
 assert.equal(publicGame(s,'a').question.id,bingoQuestionId(s));
 assert.equal(applyAction(s,{type:'reveal'},now+1),s);
 assert.deepEqual(s.teams[0].bingo.marked,[]);
 const beforeAnswer=s;
 now+=3000;
 act('bingo-mark',{team:'a',song:'song-0'});
 assert.deepEqual(beforeAnswer.answers,{});
 assert.deepEqual(publicGame(s,'a').me,{attempts:1,selectedSong:'song-0'});
 assert.deepEqual(s.teams[0].bingo.marked,[]);
 const first=s;
 act('bingo-mark',{team:'a',song:'song-1'});
 assert.equal(s,first);
 while(s.phase!=='finished'){
  act('reveal');
  if(s.index===0)assert.deepEqual(publicGame(s,'a').bingoFastest,['a']);
  assert.ok(s.teams.every(team=>team.bingo.marked.includes(questions[s.index].id)));
  act('next');
  if(s.phase!=='finished'){
   now+=1000;
   act('play');
   now+=3000;
  }
 }
 assert.deepEqual(s.bingoMilestones.map(goal=>goal.rows),[1,2,3]);
 assert.equal(s.index,16);
 assert.equal(s.history.length,16);
});

test('Bingo : les points finaux départagent les gagnants simultanés du Triple Bingo',()=>{
 const milestone=[{rows:3,winners:['a','b'],index:12}];
 const finalists=[{id:'a',score:80},{id:'b',score:110},{id:'c',score:200}];
 assert.deepEqual(bingoGrandWinners(finalists,milestone).map(team=>team.id),['b']);
 finalists[0].score=110;
 assert.deepEqual(bingoGrandWinners(finalists,milestone).map(team=>team.id),['a','b']);
 assert.deepEqual(bingoGrandWinners(finalists),[]);
});

test('Bingo : colonne, ligne et double étape simultanée avec ex æquo',()=>{
 const questions=Array.from({length:16},(_,i)=>({...audio,id:'song-'+i,target:'artist'}));
 let now=1000;
 let state=createGame(questions,teams,'phone','qcm',{bingo:true});
 function act(type,extra={}){state=applyAction(state,{type,...extra},now);}
 act('play');
 const layout=[6,0,1,2,3,7,8,9,4,10,11,12,5,13,14,15];
 for(const team of state.teams)team.bingo.card=layout.map(i=>questions[i]);
 for(let i=0;i<7;i++){
  now+=3100;
  if(i===0){
   act('bingo-mark',{team:'a',song:'song-1'});
   assert.equal(publicGame(state,'a').me.correct,undefined);
   assert.equal(publicGame(state,'b').me,undefined);
  }
  if(i===6){
   assert.deepEqual(publicGame(state).audienceRound,{nearFirstLine:2});
   assert.equal(publicGame(state,'a').audienceRound,undefined);
  }
  act('reveal');
  if(i===0)assert.equal(publicGame(state,'a').me.correct,false);
  if(i<6){
   assert.deepEqual(state.bingoMilestones,[]);
   act('next');
   act('play');
  }
 }
 assert.deepEqual(state.bingoMilestones,[
  {rows:1,winners:['a','b'],index:6},{rows:2,winners:['a','b'],index:6}
 ]);
 const spotlight={size:4,cell:0,lines:[[0,1,2,3],[0,4,8,12]]};
 assert.deepEqual(state.bingoProgressions,[
  {id:'a',previous:0,count:2,linesCompleted:2,bonus:20,spotlight},{id:'b',previous:0,count:2,linesCompleted:2,bonus:20,spotlight}
 ]);
 assert.deepEqual(publicGame(state).bingoProgressions[0].spotlight,spotlight);
 act('next');
 assert.equal(state.phase,'ready');
});

test('Maillon faible : points sécurisés, points perdus et vote privé',()=>{
 const participants=[...teams,{id:'c',name:'Gamma'}];
 const questions=Array.from({length:5},(_,i)=>({...audio,id:'track-'+i}));
 let s=createGame(questions,participants,'phone','qcm',{chain:true,speed:false,streak:false});
 const action=(type,now,extra={})=>{s=applyAction(s,{type,...extra},now);};
 action('play',1000);
 action('answer',4500,{team:'a',answer:'Titre'});
 action('answer',4500,{team:'b',answer:'Titre'});
 action('reveal',5000);
 assert.equal(publicGame(s,'a').chainUnbanked,50);
 assert.equal(s.teams[0].score,0);
 action('next',5100);
 action('play',5200);
 action('chain-bank',8500,{team:'a'});
 assert.deepEqual(publicGame(s).audienceRound,{atRisk:50,secured:50});
 assert.equal(publicGame(s,'a').audienceRound,undefined);
 action('answer',9000,{team:'b',answer:'Faux'});
 action('reveal',9100);
 assert.equal(s.teams[0].score,50);
 assert.equal(publicGame(s,'b').chainUnbanked,0);
 action('next',9200);
 action('play',9300);
 action('reveal',13000);
 const beforeVote=s;
 action('chain-vote',13100,{team:'a',candidate:'c'});
 assert.deepEqual(beforeVote.chainVote,{});
 assert.equal(s.history,beforeVote.history);
 action('chain-vote',13200,{team:'b',candidate:'c'});
 assert.equal(publicGame(s,'a').chainMyVote,'c');
 assert.equal(publicGame(s,'c').chainMyVote,undefined);
 const voting=s;
 const tied=applyAction({...voting,chainVote:{a:'b',b:'c'}},{type:'next',closeVote:true},14000);
 assert.deepEqual(tied.chainResult,{eliminated:null,votes:2,reason:'tie'});
 const blank=applyAction({...voting,chainVote:{}},{type:'next',closeVote:true},14000);
 assert.deepEqual(blank.chainResult,{eliminated:null,votes:0,reason:'no-votes'});
 action('next',14000);
 assert.equal(s,voting);
 assert.equal(publicGame(s).chainVoteCount,2);
 action('next',14000,{closeVote:true});
 assert.equal(s.teams[2].eliminated,true);
 assert.equal(publicGame(s).chainResult.eliminated,'c');
 assert.equal(s.phase,'reveal');
 action('next',14050);
 action('play',14100);
 action('answer',18000,{team:'c',answer:'Titre'});
 assert.deepEqual(s.answers,{});
 assert.deepEqual(s.pending,{});
 assert.deepEqual(publicGame(s,'c').me,{attempts:1,selectedChoice:'Titre'});
 action('answer',18100,{team:'a',answer:'Titre'});
 action('reveal',18200);
 assert.equal(publicGame(s,'c').spectatorPoints,50);
 assert.ok(!s.history.at(-1).results.some(row=>row.id==='c'));
 action('next',18300);
 action('play',18400);
 action('answer',21500,{team:'a',answer:'Titre'});
 action('reveal',21600);
 action('next',21700);
 assert.equal(s.phase,'finished');
 assert.equal(s.teams[0].score,150);
 assert.equal(s.teams[0].unbanked,0);
 assert.equal(publicGame(s).chainFinalBank.a,100);
 assert.equal(eveningGamePoints(s).a,100);
});

for(const timelineMode of ['collective','individual']){
 test('Frise '+timelineMode+' : placement, dates égales, confidentialité et classement',()=>{
  const anchor={id:'anchor',title:'Point de départ',artist:'Artiste',year:1980};
  const questions=[1980,1995,1965,2000,2010,2020].map((year,index)=>({
   ...audio,id:'timeline-'+index,target:'timeline',year,prompt:'Titre visible uniquement par l’animateur'
  }));
  let game=createGame(questions,teams,'phone','qcm',{timelineMode,timelineAnchor:anchor});
  let now=1000;
  const act=(type,extra={})=>{game=applyAction(game,{type,...extra},now);};
  act('play');
  now=game.startAt+20;
  assert.equal(publicGame(game,'a').question.year,undefined);
  assert.doesNotMatch(publicGame(game).question.prompt,/Titre visible/);
  assert.deepEqual(publicGame(game,'a').timelineSlots,[0,1]);
  act('answer',{team:'a',answer:'0'});
  const waiting=game;
  act('reveal');
  assert.equal(game,waiting);
  now+=10;
  act('answer',{team:'b',answer:'1'});
  const answered=game;
  act('answer',{team:'a',answer:'1'});
  assert.equal(game,answered);
  assert.deepEqual(publicGame(game,'a').me,{attempts:1});
  assert.deepEqual(game.timelinePlacements,{index:0,counts:{0:1,1:1}});
  assert.equal(publicGame(game,'a').timelinePlacements,undefined);
  assert.equal(publicGame(game).collectivePlacements,undefined);
  act('reveal');
  assert.equal(game.phase,'reveal');
  assert.deepEqual(publicGame(game).collectivePlacements,timelineMode==='collective'?{0:1,1:1}:undefined);
  assert.deepEqual(game.teams.map(team=>team.score),[1,1]);
  assert.equal(publicGame(game,'a').teams[0].score,undefined);
  assert.deepEqual(publicGame(game,'a').me,{attempts:1,correct:true,total:1});
  assert.equal(publicGame(game,'a').timelineCards.length,timelineMode==='collective'?2:1);
  assert.equal(publicGame(game,'a').timelineSlots,undefined);
  const stopped=applyAction(game,{type:'stop'},now);
  assert.deepEqual(publicGame(stopped,'a').timelineResult,{rank:1,correct:1,total:1});
  act('next');
  act('play');
  assert.equal(publicGame(game,'a').timelineCards.length,2);
  now=game.startAt+20;
  act('answer',{team:'a',answer:'0'});
  assert.deepEqual(game.timelinePlacements,{index:1,counts:{0:1}});
  assert.equal(publicGame(game,'a').misplacement,undefined);
  now=game.endAt;
  act('timeout');
  assert.deepEqual(publicGame(game,'a').misplacement,{slot:0,boundary:1980});
  assert.equal(publicGame(game,'b').misplacement,undefined);
  assert.equal(publicGame(game).misplacement,undefined);
  assert.equal(publicGame(game,'a').timelineCards.length,timelineMode==='collective'?3:2);
  while(game.phase!=='finished'){
   act('next');
   if(game.phase==='finished')break;
   act('play');
   now=game.endAt;
   act('timeout');
  }
  assert.equal(publicGame(game,'a').timelineResult.rank,1);
  assert.equal(publicGame(game,'a').timelineResult.correct,1);
  assert.equal(publicGame(game,'a').timelineResult.total,6);
  if(timelineMode==='individual')assert.deepEqual(publicGame(game).distribution,[{correct:1,players:2}]);
 });
}

test('Jokers : séries distinctes, cumul impossible, réinitialisation et points bruts',()=>{
 const questions=Array.from({length:8},(_,index)=>({...audio,id:'joker-'+index,target:'soundtrack',answer:'Titre'}));
 let game=createGame(questions,teams,'phone','qcm',{jokers:true,speed:false,streak:false});
 let now=1000;
 const act=(type,extra={})=>{game=applyAction(game,{type,...extra},now);};
 for(let round=0;round<4;round++){
  act('play');
  now=game.startAt+10;
  act('answer',{team:'a',answer:'Titre'});
  now+=10;
  act('answer',{team:'b',answer:'Titre'});
  now=game.endAt;
  act('timeout');
  if(round===1)assert.equal(game.teams[0].joker.earned.length,1);
  act('next');
 }
 assert.equal(game.teams[0].joker.earned.length,1);
 assert.equal(game.teams[1].joker.earned.length,1);
 game.teams[0].joker.held='double';
 const before=game.teams[0].score;
 act('play');
 now=game.startAt+10;
 act('joker',{team:'a'});
 assert.equal(game.teams[0].joker.correct,0);
 assert.equal(game.teams[0].joker.fastest,0);
 assert.equal(game.teams[0].joker.held,undefined);
 const used=game;
 act('joker',{team:'a'});
 assert.equal(game,used);
 act('answer',{team:'a',answer:'Titre'});
 now=game.endAt;
 act('timeout');
 assert.equal(game.teams[0].score,before+200);
 assert.equal(game.history.at(-1).results[0].result.total,100);
});

test('Vinyl Factory conserve la pochette choisie sans révéler la réponse avant le signal',()=>{
 const covers={...audio,id:'vinyl',target:'coverChoice',options:['A','B','C','D'],answer:'C',
  optionArtwork:['cover-a','cover-b','cover-c','cover-d'],artwork:'cover-c'};
 let game=createGame([covers],teams,'phone','qcm',{speed:true,jokers:true});
 game=applyAction(game,{type:'play'},1000);
 assert.equal(applyAction(game,{type:'reveal'},game.startAt-1),game);
 game.teams[0].joker={held:'retry',correct:0,fastest:0,earned:['retry'],used:[]};
 game=applyAction(game,{type:'answer',team:'a',answer:'A'},game.startAt+1);
 const first=publicGame(game,'a');
 assert.deepEqual(first.me,{attempts:1,selectedCover:'A'});
 assert.equal(first.question.answer,undefined);
 assert.equal(first.question.artwork,undefined);
 assert.equal(publicGame(game,'b').me,undefined);
 game=applyAction(game,{type:'joker',team:'a'},game.startAt+2);
 game=applyAction(game,{type:'answer',team:'a',answer:'C'},game.startAt+3);
 assert.deepEqual(publicGame(game,'a').me,{attempts:2,selectedCover:'C'});
 game=applyAction(game,{type:'reveal'},game.startAt+4);
 assert.equal(publicGame(game,'a').me.correct,true);
 assert.equal(publicGame(game,'a').me.selectedCover,'C');
 assert.equal(publicGame(game,'a').question.artwork,'cover-c');
 assert.equal(publicGame(game).me,undefined);
});

test('Vinyl Factory réaffiche les images retirées par le joker à la révélation',()=>{
 const covers={...audio,id:'vinyl-half',target:'coverChoice',options:['A','B','C','D'],answer:'C',
  optionArtwork:['cover-a','cover-b','cover-c','cover-d'],artwork:'cover-c'};
 let game=createGame([covers],teams,'phone','qcm',{jokers:true});
 game=applyAction(game,{type:'play'},1000);
 game.teams[0].joker={held:'half',correct:0,fastest:0,earned:['half'],used:[]};
 game=applyAction(game,{type:'joker',team:'a'},game.startAt+1);
 assert.deepEqual(publicGame(game,'a').question.optionArtwork,['cover-b','cover-c','cover-d']);
 assert.deepEqual(publicGame(game).question.optionArtwork,covers.optionArtwork);
 game=applyAction(game,{type:'reveal'},game.startAt+2);
 assert.deepEqual(publicGame(game,'a').question.optionArtwork,covers.optionArtwork);
});

test('Dernier survivant : durée, compte à rebours et bouclier',()=>{
 let room=start('qcm',{survival:true,survivalLives:1,jokers:true},{...audio,duration:15});
 assert.equal(room.endAt-room.startAt,15000);
 assert.equal(applyAction(room,{type:'reveal'},room.startAt-1),room);
 room.teams[0].joker={held:'shield',earned:['shield'],used:[]};
 room=applyAction(room,{type:'joker',team:'a'},room.startAt+1);
 assert.equal(publicGame(room,'a').joker.shield,true);
 assert.equal(publicGame(room).survivalRound,undefined);
 room=applyAction(room,{type:'answer',team:'b',answer:'Titre'},room.startAt+2);
 room=applyAction(room,{type:'reveal'},room.startAt+3);
 assert.deepEqual(room.teams.map(team=>team.lives),[1,1]);
 assert.deepEqual(publicGame(room).survivalRound.outcomes,[
  {id:'a',status:'shield',answered:false},{id:'b',status:'safe',answered:true}
 ]);
 assert.equal(publicGame(room,'a').joker.shield,undefined);
});

test('Ciné Palace protège la réponse pendant le compte à rebours et confirme le titre choisi',()=>{
 const question={...audio,target:'soundtrack',answer:'Une œuvre',options:['Une œuvre','Une autre œuvre']};
 let state=start('qcm',{},question);
 assert.equal(applyAction(state,{type:'reveal'},state.startAt-1),state);
 state=applyAction(state,{type:'answer',team:'a',answer:'Une œuvre'},state.startAt+1);
 assert.equal(publicGame(state,'a').me.selectedArtist,'Une œuvre');
 assert.equal(publicGame(state,'b').me,undefined);
 assert.equal(publicGame(state).question.answer,undefined);
 state=applyAction(state,{type:'reveal'},state.startAt+2);
 assert.equal(publicGame(state,'a').me.correct,true);
 assert.equal(publicGame(state).question.answer,'Une œuvre');
});

test('Grand Studio : révélation après le départ et choix QCM privé',()=>{
 let room=createGame([audio],teams,'phone','qcm',{});
 room.musicGame='blind';
 room=applyAction(room,{type:'play'},1000);
 assert.equal(applyAction(room,{type:'reveal'},room.startAt-1),room);
 room=applyAction(room,{type:'answer',team:'a',answer:'Titre'},room.startAt+1);
 assert.deepEqual(publicGame(room,'a').me,{attempts:1,selectedChoice:'Titre'});
 assert.equal(publicGame(room,'b').me,undefined);
 assert.equal(publicGame(room).question.answer,undefined);
 room=applyAction(room,{type:'reveal'},room.startAt+2);
 assert.equal(publicGame(room,'a').me.correct,true);
});

test('Les réponses orales et partielles alimentent des statistiques distinctes',()=>{
 const question={...audio,target:'both'};
 let oral=start('buzzer',{},question);
 oral=applyAction(oral,{type:'buzz',team:'a'},4500);
 oral=applyAction(oral,{type:'judge',correct:true,part:'both'},4600);
 assert.equal(roundStatistics(oral.history,oral.teams)[0].correct,1);
 assert.equal(roundStatistics(oral.history,oral.teams)[0].best,500);
 let text=start('text',{},question);
 text=applyAction(text,{type:'answer',team:'a',title:'Titre',artist:'Faux'},4500);
 text=applyAction(text,{type:'reveal'},4600);
 const stats=roundStatistics(text.history,text.teams);
 assert.equal(stats[0].partial,1);
 assert.equal(stats[0].correct,0);
 assert.equal(stats[1].absent,1);
});

test('Le classement général plafonne les jeux à 100 points et partage les rangs',()=>{
 let game=start('qcm');
 game=applyAction(game,{type:'answer',team:'a',answer:'Titre'},4500);
 game=applyAction(game,{type:'reveal'},4600);
 assert.deepEqual(eveningGamePoints(game),{});
 game=applyAction(game,{type:'next'},4700);
 assert.deepEqual(eveningGamePoints(game),{a:100,b:0});
 assert.deepEqual(competitionRanking([{score:100},{score:100},{score:20}]).map(row=>row.rank),[1,1,3]);
});

test('Bingo complet : 16 cases cochées, co-vainqueurs à égalité et arrêt sur le premier palier',()=>{
 const questions=Array.from({length:16},(_,i)=>({...audio,id:'bingo-complet-'+i,title:'Titre '+i}));
 let game=createGame(questions,teams,'phone','qcm',{bingo:true,speed:false,streak:false});
 let early;
 for(const [index,question] of questions.entries()){
  const now=1000+index*5000;
  game=applyAction(game,{type:'play'},now);
  if(index===0){
   // Layouts mirrored by row are distinct and reach their milestones on the same draws.
   game.teams[0].bingo.card=questions.slice();
   game.teams[1].bingo.card=questions.flatMap((_,i)=>i%4===0?questions.slice(i,i+4).reverse():[]);
  }
  for(const team of teams)game=applyAction(game,{type:'bingo-mark',team:team.id,song:question.id},now+3100);
  game=applyAction(game,{type:'reveal'},now+3200);
  if(!early&&game.bingoMilestones.length){
   early=applyAction(game,{type:'stop',bingoLine:true},now+3300);
   assert.equal(early.phase,'finished');
   assert.equal(early.bingoFinishRows,1);
   assert.deepEqual(eveningGamePoints(early),{a:100,b:100});
  }
  game=applyAction(game,{type:'next'},now+3400);
 }
 assert.ok(early);
 assert.equal(game.phase,'finished');
 assert.equal(game.history.length,16);
 assert.deepEqual(game.teams.map(team=>team.bingo.marked.length),[16,16]);
 assert.deepEqual(bingoGrandWinners(game.teams,game.bingoMilestones).map(team=>team.id),['a','b']);
});

test('Le taux de réussite distingue les quatre issues d’une manche',()=>{
 const question={...audio,target:'both'};
 const results=[
  {attempts:1,parts:['title','artist']},
  {attempts:1,parts:['title']},
  {attempts:1,parts:[]},
  {}
 ];
 const history=results.map(result=>({question,results:[{id:'a',result}]}));
 const [stats]=roundStatistics(history,teams);
 assert.deepEqual(roundSuccessRates(stats),{complete:25,partial:25,atLeastPartial:50});
});

test('La Frise donne le même rang aux joueurs à égalité stricte',()=>{
 const game=createGame([{...audio,year:2000}],teams,'phone','qcm',{timelineMode:'individual'});
 game.phase='finished';
 game.teams=game.teams.map(team=>({...team,score:1,timelineElapsed:500}));
 assert.equal(publicGame(game,'a').timelineResult.rank,1);
 assert.equal(publicGame(game,'b').timelineResult.rank,1);
 game.teams.find(team=>team.id==='b').timelineElapsed=600;
 assert.equal(publicGame(game,'b').timelineResult.rank,2);
});

test('Une correction de score est motivée, archivée et réversible une seule fois',()=>{
 let game=start('qcm');
 game=applyAction(game,{type:'answer',team:'a',answer:'Titre'},4500);
 game=applyAction(game,{type:'reveal'},4600);
 game=applyAction(game,{type:'next'},4700);
 const original=game.teams[0].score;
 const points=eveningGamePoints(game).a;
 const correction={type:'adjust',team:'a',points:20,correctionId:'correction-1'};
 assert.equal(applyAction(game,correction,4800),game);
 game=applyAction(game,{...correction,reason:'Correction du jury'},4800);
 assert.equal(applyAction(game,{...correction,reason:'Retentative'},4900),game);
 const archive=snapshotGame(game);
 assert.equal(archive.result.rows.find(row=>row.id==='a').score,original+20);
 assert.deepEqual(archive.scoreCorrections[0],{
  id:'correction-1',team:'a',gameId:game.gameId,at:4800,reason:'Correction du jury',
  before:original,after:original+20,reverses:undefined
 });
 const undo={type:'adjust',correctionId:'correction-2',reverses:'correction-1',reason:'Retour au score initial'};
 game=applyAction(game,undo,5000);
 assert.equal(game.teams[0].score,original);
 assert.equal(eveningGamePoints(game).a,points);
 assert.equal(applyAction(game,{...undo,correctionId:'correction-3'},5100),game);
 assert.equal(snapshotGame(game).scoreCorrections.length,2);
});

test('Une manche annulée ne consomme pas le joker joué et refuse une réponse d’ancienne manche',()=>{
 const questions=[{...audio,id:'incident',trackId:'123'},{...audio,id:'suivante'}];
 let game=createGame(questions,teams,'phone','qcm',{jokers:true});
 game.musicGame='blind';
 game.teams[0].joker={held:'double',correct:0,fastest:0,earned:['double'],used:[]};
 game=applyAction(game,{type:'play'},1000);
 game=applyAction(game,{type:'joker',team:'a',questionId:'incident'},4100);
 game=applyAction(game,{type:'answer',team:'a',answer:audio.answer,questionId:'incident'},4200);
 const cancelled=applyAction(game,{type:'cancel-round',questionId:'incident'},4300);
 assert.equal(cancelled.phase,'ready');
 assert.equal(cancelled.teams[0].joker.held,'double');
 assert.deepEqual(cancelled.teams[0].joker.used,[]);
 assert.deepEqual(cancelled.interruptedRounds,[{index:0,status:'cancelled',trackId:'123'}]);
 assert.deepEqual(cancelled.history,[]);
 game=applyAction(cancelled,{type:'play',questionId:'suivante'},5000);
 assert.equal(applyAction(game,{type:'answer',team:'a',answer:audio.answer,questionId:'incident'},8200),game);
 assert.equal(applyAction(game,{type:'cancel-round',questionId:'incident'},8300),game);
});


test('Pochettes, Reprises et Cinéma : une manche annulée rend le 50/50 et conserve les résultats précédents',()=>{
 for(const [musicGame,target] of [['covers','coverChoice'],['coversQuiz','coversQuiz'],['soundtrack','soundtrack']]){
  const questions=['validée','annulée','suivante'].map(id=>({...audio,id,target}));
  let game={...createGame(questions,teams,'phone','qcm',{jokers:true}),musicGame};
  game=applyAction(game,{type:'play'},1000);
  game=applyAction(game,{type:'answer',team:'a',questionId:'validée',answer:audio.answer},4100);
  game=applyAction(game,{type:'reveal'},4300);
  const previous=game.history;
  game=applyAction(game,{type:'next'},4400);
  game=applyAction(game,{type:'play'},4500);
  game.teams[0].joker.held='half';
  game=applyAction(game,{type:'joker',team:'a',questionId:'annulée'},7600);
  assert.ok(game.teams[0].joker.hidden.length,musicGame);
  game=applyAction(game,{type:'cancel-round',questionId:'annulée'},7700);
  assert.equal(game.phase,'ready',musicGame);
  assert.equal(game.questions[game.index].id,'suivante');
  assert.deepEqual(game.history,previous);
  assert.equal(game.teams[0].joker.held,'half');
  assert.equal(game.teams[0].joker.hidden,undefined);
 }
});


test('Une manche de Frise annulée préserve la frise et restitue l’indice de décennie',()=>{
 const anchor={...audio,id:'ancre',year:1975};
 const questions=[{...audio,id:'incident',year:1985,target:'timeline'},{...audio,id:'suivante',year:1995,target:'timeline'}];
 let game={...createGame(questions,teams,'phone','qcm',{jokers:true,timelineMode:'collective',timelineAnchor:anchor}),musicGame:'timeline'};
 game.teams[0].joker={held:'decade',correct:0,fastest:0,earned:['decade'],used:[]};
 game=applyAction(game,{type:'play'},1000);
 game=applyAction(game,{type:'joker',team:'a',questionId:'incident'},4100);
 game=applyAction(game,{type:'answer',team:'a',questionId:'incident',answer:'1'},4200);
 assert.deepEqual(game.timelinePlacements.counts,{1:1});
 const cancelled=applyAction(game,{type:'cancel-round',questionId:'incident'},4300);
 assert.equal(cancelled.phase,'ready');
 assert.equal(cancelled.timelinePlacements,undefined);
 assert.deepEqual(cancelled.timelineCards.map(card=>card.id),['ancre']);
 assert.equal(cancelled.teams[0].joker.held,'decade');
 assert.equal(cancelled.teams[0].joker.decade,undefined);
});

test('Passer un extrait en cours garde les résultats et ne valide pas les réponses du tirage interrompu',()=>{
 const participants=[...teams,{id:'c',name:'Gamma'}];
 const modes=[
  ['blind','title',{}],
  ['covers','coverChoice',{}],
  ['coversQuiz','coversQuiz',{}],
  ['timeline','timeline',{timelineMode:'collective',timelineAnchor:{...audio,id:'ancre',year:1970}}],
  ['chain','title',{chain:true}],
  ['survival','title',{survival:true,survivalLives:2}],
  ['bingo','title',{bingo:true}]
 ];
 for(const [musicGame,target,settings] of modes){
  const questions=Array.from({length:16},(_,i)=>({...audio,id:'incident-'+i,
   trackId:String(100+i),title:'Extrait '+i,year:1980+i,target}));
  let game={...createGame(questions,participants,'phone','qcm',{speed:false,streak:false,...settings}),musicGame};
  game=applyAction(game,{type:'play'},1000);
  if(settings.survival)for(const team of participants)game=applyAction(game,{type:'answer',team:team.id,answer:audio.answer},4200);
  game=applyAction(game,{type:'reveal'},34001);
  assert.equal(game.history.length,1,musicGame);
  game=applyAction(game,{type:'next'},34100);
  game=applyAction(game,{type:'play'},34200);
  const oldQuestion=game.questions[game.index];
  const oldPublicId=publicGame(game,'a').question.id;
  const history=game.history;
  const before=game.teams.map(team=>[team.id,team.score,team.lives,team.unbanked,team.bingo?.marked]);
  const skipped=applyAction(game,{type:'skip',questionId:oldQuestion.id},38000);
  assert.equal(skipped.phase,'ready',musicGame);
  assert.equal(skipped.questions[skipped.index].id,questions[2].id,musicGame);
  assert.deepEqual(skipped.history,history,musicGame);
  assert.deepEqual(skipped.teams.map(team=>[team.id,team.score,team.lives,team.unbanked,team.bingo?.marked]),before,musicGame);
  assert.deepEqual(skipped.answers,{},musicGame);
  assert.deepEqual(snapshotGame(skipped).interruptedRounds.at(-1),{index:1,status:'cancelled',trackId:oldQuestion.trackId},musicGame);
  assert.equal(applyAction(skipped,{type:'skip',questionId:oldQuestion.id},38100),skipped,musicGame);
  game=applyAction(skipped,{type:'play'},38200);
  const late=musicGame==='bingo'?{type:'bingo-mark',song:oldQuestion.id}:{type:'answer',answer:audio.answer};
  assert.equal(applyAction(game,{...late,team:'a',questionId:oldPublicId},41500),game,musicGame);
 }
});

test('Relance QCM : Pochettes, Reprises et Frise écartent les réponses de l’ancien essai',()=>{
 const modes=[
  ['covers','coverChoice',{}],
  ['coversQuiz','coversQuiz',{}],
  ['timeline','timeline',{timelineMode:'collective',timelineAnchor:{...audio,id:'ancre',year:1970}}]
 ];
 for(const [musicGame,target,settings] of modes){
  const question={...audio,id:'ancien-essai',year:1980,target};
  let game={...createGame([question],teams,'phone','qcm',settings),musicGame};
  game=applyAction(game,{type:'play'},1000);
  const answer=musicGame==='timeline'?'1':audio.answer;
  game=applyAction(game,{type:'answer',team:'a',answer,questionId:question.id},4200);
  assert.ok(game.answers.a,musicGame);
  game=applyAction(game,{type:'restart-round',questionId:question.id},4300);
  assert.equal(game.phase,'ready',musicGame);
  const retry=game.questions[game.index];
  assert.equal(retry.sourceId,question.id,musicGame);
  assert.notEqual(retry.id,question.id,musicGame);
  assert.deepEqual(game.answers,{},musicGame);
  assert.equal(game.interruptedRounds.at(-1).status,'restarted',musicGame);
  if(musicGame==='timeline')assert.deepEqual(game.timelineCards.map(card=>card.id),['ancre']);
  game=applyAction(game,{type:'play'},5000);
  assert.equal(applyAction(game,{type:'answer',team:'a',answer,questionId:question.id},8200),game,musicGame);
  game=applyAction(game,{type:'answer',team:'a',answer,questionId:retry.id},8300);
  game=applyAction(game,{type:'reveal'},39000);
  assert.equal(game.history.length,1,musicGame);
  assert.equal(game.history[0].question.id,retry.id,musicGame);
 }
});
