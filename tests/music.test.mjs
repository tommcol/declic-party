import {test} from 'node:test';import assert from 'node:assert/strict';
import {createGame,applyAction,publicGame,matches,eveningGameResult} from '../public/engine.js';
import {musicQuestions,SPECIAL_TRACKS,specialQuestions,matchSpecialTrack} from '../public/catalog.js';
const q={id:'song',universe:'music',kind:'audio',title:'Get Lucky',artist:'Daft Punk',artistAliases:['Daft Punk'],answer:'Get Lucky',target:'both',options:['Get Lucky','Imagine','Billie Jean','Dancing Queen'],duration:30,points:100};
const start=(input='buzzer',settings={})=>applyAction(createGame([q],[{id:'a',name:'A'},{id:'b',name:'B'}],'phone',input,{speed:false,streak:false,...settings}),{type:'play'},0);
test('Titre puis artiste peuvent être trouvés par deux équipes, sans double attribution',()=>{let s=start();s=applyAction(s,{type:'buzz',team:'a'},5000);s=applyAction(s,{type:'judge',correct:true,part:'title'},5100);assert.equal(s.phase,'playing');assert.equal(s.pending.a,50);s=applyAction(s,{type:'buzz',team:'b'},6000);const invalid=applyAction(s,{type:'judge',correct:true,part:'title'},6100);assert.equal(invalid,s);s=applyAction(s,{type:'judge',correct:true,part:'artist'},6200);assert.equal(s.phase,'reveal');assert.equal(s.teams[0].score,50);assert.equal(s.teams[1].score,50);assert.equal(s.history.length,1);});
test('Reprise manuelle conserve le délai, une pause ne peut pas expirer',()=>{let s=start('buzzer',{resume:'manual'});s=applyAction(s,{type:'buzz',team:'a'},5000);const left=s.remaining;s=applyAction(s,{type:'judge',correct:false},10000);assert.equal(s.phase,'paused');assert.equal(applyAction(s,{type:'timeout'},999999),s);s=applyAction(s,{type:'resume'},50000);assert.equal(s.endAt,50000+left);});
test('Rebuzz différé bloque trois secondes puis autorise le même joueur',()=>{let s=start('buzzer',{rebuzz:'3'});s=applyAction(s,{type:'buzz',team:'a'},5000);s=applyAction(s,{type:'judge',correct:false},5100);assert.equal(applyAction(s,{type:'buzz',team:'a'},8099),s);s=applyAction(s,{type:'buzz',team:'a'},8100);assert.equal(s.buzz,'a');});
test('Réponses écrites indépendantes, petites fautes et soumissions répétées sans doublons',()=>{let s=start('text');s=applyAction(s,{type:'answer',team:'a',artist:'daft pun'},5000);assert.deepEqual(s.answers.a.parts,['artist']);assert.equal(s.pending.a,50);s=applyAction(s,{type:'answer',team:'a',title:'getlucky',artist:'Daft Punk'},6000);assert.equal(s.pending.a,100);assert.equal(applyAction(s,{type:'answer',team:'a',title:'Get Lucky'},6500),s);s=applyAction(s,{type:'reveal'},7000);assert.equal(s.teams[0].score,100);});
test('Les fautes trop larges et réponses très courtes ne passent pas',()=>{assert.equal(matches('AB','ABBA'),false);assert.equal(matches('daftpunk','Daft Punk'),true);assert.equal(matches('daft pun','Daft Punk'),true);assert.equal(matches('Queen','Daft Punk'),false);});
test('Une réponse arrivée avec un ancien identifiant de manche est ignorée',()=>{const s=start('text');assert.equal(applyAction(s,{type:'answer',team:'a',questionId:'old',artist:'Daft Punk'},5000),s);});
test('Une équipe ne voit que son propre résultat partiel avant révélation',()=>{let s=start('text');s=applyAction(s,{type:'answer',team:'a',artist:'Daft Punk'},5000);const p=publicGame(s,'b');assert.equal(p.me,undefined);assert.ok(!JSON.stringify(p).includes('Get Lucky'));assert.ok(!JSON.stringify(p).includes('Daft Punk'));assert.equal(p.question.musical,true);assert.equal(p.teams[0].score,0);assert.deepEqual(publicGame(s,'a').me.parts,['artist']);});
test('Le bilan ne contient que les manches révélées et ne duplique pas les points',()=>{let s=start('text');assert.equal(s.history.length,0);s=applyAction(s,{type:'answer',team:'a',title:'Get Lucky'},5000);s=applyAction(s,{type:'reveal'},6000);const once=s.teams[0].score;s=applyAction(s,{type:'reveal'},6100);assert.equal(s.history.length,1);assert.equal(s.teams[0].score,once);assert.equal(s.history[0].results[0].result.breakdown.title,50);});
test('Les bonus sont attribués une fois et une bonne manche incrémente la série',()=>{let s=start('text',{speed:true,streak:true});s.teams[0].streak=2;s=applyAction(s,{type:'answer',team:'a',artist:'Daft Punk'},6000);const first=s.pending.a;s=applyAction(s,{type:'answer',team:'a',title:'Get Lucky'},7000);assert.equal(s.pending.a,first+50);s=applyAction(s,{type:'reveal'},8000);assert.equal(s.teams[0].streak,3);assert.equal(s.answers.a.breakdown.streak,20);assert.ok(s.answers.a.breakdown.speed<=50);});
test('Génération de QCM : bons artistes, quatre choix uniques, titre du même artiste',()=>{const tracks=Array.from({length:7},(_,i)=>({id:String(i),title:'Titre '+i,artist:i<5?'Artiste A':'Artiste B',preview:'/api/music/preview/'+(i+1),link:'https://www.deezer.com/track/1',artwork:'https://cdns-images.dzcdn.net/images/a.jpg'}));for(const challenge of ['artist','title','cover','artistTitle']){const qs=musicQuestions(tracks,{challenge,count:5,duration:30,mode:'phone',input:'qcm'});assert.ok(qs.length);for(const q of qs){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer));if(challenge==='artistTitle'){assert.equal(q.artist,'Artiste A');assert.ok(q.options.every(o=>/^Titre [0-4]$/.test(o)));}}}});

test('La bonne pochette : quatre albums, choix anonymes et correction de la lettre',()=>{
 const tracks=Array.from({length:5},(_,i)=>({
  id:String(i),title:'Titre '+i,artist:'Artiste '+i,preview:'/preview/'+i,
  artwork:'https://example.dzcdn.net/'+Math.min(i,3)
 }));
 const config={challenge:'coverChoice',difficulty:'balanced'};
 assert.deepEqual(musicQuestions(tracks.slice(0,3),config),[]);
 const [q]=musicQuestions(tracks,config);
 assert.equal(new Set(q.optionArtwork).size,4);
 assert.equal(q.optionArtwork[q.options.indexOf(q.answer)],q.artwork);
 let s=createGame([q],[{id:'a',name:'Alpha'}],'phone','qcm',{speed:false,streak:false});
 s.effect='image';
 s=applyAction(s,{type:'play'},1000);
 const visible=publicGame(s,'a').question;
 assert.deepEqual(visible.optionArtwork,q.optionArtwork);
 assert.equal(visible.artwork,undefined);
 assert.equal(visible.answer,undefined);
 assert.equal(visible.title,undefined);
 s=applyAction(s,{type:'answer',team:'a',answer:q.answer},5000);
 assert.equal(s.answers.a.total,100);
});

test('Jeux spécialisés : contrôle de l’interprète, réponse cachée et correction QCM',()=>{
 for(const mode of ['timeline','coversQuiz','soundtrack','tvThemes']){
  const entry=SPECIAL_TRACKS[mode][0];
  const [title,artist,value]=entry;
  const track={title,artist,preview:'/preview/123'};
  assert.equal(matchSpecialTrack([{...track,artist:'Autre interprète'},track],title,artist),track);
  const [question]=specialQuestions(mode,[{track,entry}],{duration:20,count:5});
  let s=createGame([question],[{id:'a',name:'Alpha'}],'phone','qcm',{speed:false,streak:false});
  s=applyAction(s,{type:'play'},1000);
  const visible=publicGame(s,'a').question;
  assert.equal(visible.answer,undefined);
  assert.equal(visible.explanation,undefined);
  assert.equal(visible.options.length,4);
  if(mode==='timeline'){
   const years=visible.timeline.map(label=>Number(label.split(' · ').at(-1)));
   assert.equal(question.answer,visible.options[years.filter(year=>year<value).length]);
  }else assert.equal(question.answer,value);
  s=applyAction(s,{type:'answer',team:'a',answer:question.answer},5000);
  assert.equal(s.answers.a.total,100);
 }
});


test('Génériques TV : les variantes de titre sont reconnues et le salon utilise le mode Cinéma musical',()=>{
 const entry=SPECIAL_TRACKS.tvThemes.find(row=>row[2]==='Les Simpson');
 const [title,artist,show,alternateTitle]=entry;
 const track={title:alternateTitle,artist,preview:'/preview/123'};
 assert.equal(matchSpecialTrack([track],title,artist,alternateTitle),track);
 const [q]=specialQuestions('tvThemes',[{track,entry}],{duration:20,count:5});
 assert.equal(q.target,'soundtrack');
 assert.equal(q.universe,'film');
 assert.equal(q.answer,show);
 assert.equal(new Set(q.options).size,4);
});

test('Reprises : deux sens, duos uniques, choix non ambigus et année révélée',()=>{
 const [title,cover,original]=SPECIAL_TRACKS.coversQuiz[0];
 for(const coversDirection of ['original','cover']){
  const heard=coversDirection==='original'?original:cover;
  const other=coversDirection==='original'?cover:original;
  const track={id:'one',title,artist:heard,year:1994,preview:'/preview/one'};
  assert.equal(matchSpecialTrack([{...track,artist:heard+' Tribute'},track],title,heard,undefined,{exactArtist:true}),track);
  const entry=[title,heard,other];
  const questions=specialQuestions('coversQuiz',[{track,entry},{track:{...track,id:'duplicate'},entry}],
   {coversDirection,count:10,duration:20});
  assert.equal(questions.length,1);
  const [q]=questions;
  assert.equal(q.answer,other);
  assert.equal(q.options.length,4);
  assert.ok(!q.options.includes(heard));
  let state=createGame([q],[{id:'a',name:'Alpha'}],'phone','qcm');
  state=applyAction(state,{type:'play'},1000);
  assert.equal(publicGame(state,'a').question.year,undefined);
  state=applyAction(state,{type:'answer',team:'a',answer:other},4100);
  state=applyAction(state,{type:'reveal'},4200);
  assert.equal(publicGame(state).question.year,1994);
 }
});

test('Ciné Palace : formats uniformes, œuvres distinctes et révélation automatique lisible',()=>{
 const track={title:'Extrait (OST)',artist:'Interprète',year:1998,preview:'/preview/123'};
 const entries=['Exemple (OST)','EXEMPLE — BO'].map(work=>({track,entry:[track.title,track.artist,work]}));
 const [q,...rest]=specialQuestions('soundtrack',entries,{duration:20,count:5,soundtrackChoices:5});
 assert.equal(rest.length,0);
 assert.ok(q.options.includes(q.answer));
 assert.equal(q.options.length,5);
 assert.ok(q.options.every(option=>!/(OST|\bBO\b)/i.test(option)));
 let state=createGame([q],[{id:'a',name:'Alpha'}],'phone','qcm',{autoNext:true,autoNextSeconds:3});
 state=applyAction(state,{type:'play'},1000);
 assert.equal(publicGame(state,'a').question.year,undefined);
 state=applyAction(state,{type:'answer',team:'a',answer:q.answer},4100);
 state=applyAction(state,{type:'reveal'},4200);
 assert.equal(publicGame(state).question.year,1998);
 assert.equal(state.nextAt,10200);
});

test('La bonne pochette ignore les différentes tailles d’une même image et les images manquantes',()=>{
 const tracks=['one','two','three','three',null].map((hash,index)=>({
  id:String(index),title:'Titre '+index,artist:'Artiste '+index,preview:'/preview/'+index,
  artwork:hash&&`https://cdn.dzcdn.net/images/cover/${hash}/${index}x${index}-000000-80-0-0.jpg`
 }));
 const config={challenge:'coverChoice',count:4,difficulty:'balanced',mode:'phone',input:'qcm'};
 assert.deepEqual(musicQuestions(tracks,config),[]);
 tracks.push({...tracks[0],id:'four',title:'Dernier titre',artwork:'https://cdn.dzcdn.net/images/cover/four/240x240.jpg'});
 const questions=musicQuestions(tracks,config);
 assert.equal(questions.length,4);
 assert.ok(questions.every(q=>new Set(q.optionArtwork.map(url=>url.split('/')[5])).size===4));
});

const matchTracks=Array.from({length:5},(_,index)=>({
 id:'track-'+index,title:'Titre '+index,artist:'Artiste '+index,
 year:1990+index,preview:'/preview/'+index,artwork:'https://example.dzcdn.net/album-'+index,
}));

for(const [name,prepare] of [
 ['Blind test',()=>musicQuestions(matchTracks,{challenge:'title',count:3,duration:20,mode:'phone',input:'qcm'})],
 ['Reprises',()=>specialQuestions('coversQuiz',SPECIAL_TRACKS.coversQuiz.slice(0,3).map((entry,index)=>({
  entry,track:{...matchTracks[index],title:entry[0],artist:entry[1]},
 })),{coversDirection:'cover',count:3,duration:20})],
 ['Cinéma musical',()=>specialQuestions('soundtrack',SPECIAL_TRACKS.soundtrack.slice(0,3).map((entry,index)=>({
  entry,track:{...matchTracks[index],title:entry[0],artist:entry[1]},
 })),{count:3,duration:20})],
 ['La bonne pochette',()=>musicQuestions(matchTracks,{challenge:'coverChoice',count:3,duration:20,mode:'phone',input:'qcm'})],
]){
 test(name+' : trois manches jusqu’au podium, avec égalité et absence',()=>{
  const questions=prepare();
  assert.equal(questions.length,3);
  const pointsPerAnswer=name==='Blind test'?50:100;
  const players=['a','b','c','d'].map(id=>({id,name:id.toUpperCase()}));
  let state=createGame(questions,players,'phone','qcm',{speed:false,streak:false});
  for(const [index,question] of questions.entries()){
   const start=index*30000;
   assert.equal(state.phase,index===0?'lobby':'ready');
   state=applyAction(state,{type:'play'},start);
   assert.equal(publicGame(state,'a').question.answer,undefined);
   for(const [team,correct] of [['a',true],['b',true],['c',index===0]]){
    const answer=correct?question.answer:question.options.find(choice=>choice!==question.answer);
    state=applyAction(state,{type:'answer',team,answer,questionId:question.id},start+5000);
   }
   state=applyAction(state,{type:'reveal'},start+7000);
   assert.equal(state.phase,'reveal');
   assert.equal(publicGame(state).question.answer,question.answer);
   assert.equal(state.history.length,index+1);
   assert.equal(state.history.at(-1).results.find(row=>row.id==='d').result.total,0);
   state=applyAction(state,{type:'next'},start+8000);
  }
  assert.equal(publicGame(state).phase,'finished');
  assert.equal(state.finishReason,'completed');
  assert.deepEqual(state.teams.map(player=>player.score),[3*pointsPerAnswer,3*pointsPerAnswer,pointsPerAnswer,0]);
  assert.deepEqual(eveningGameResult(state).rows.map(({rank,points})=>[rank,points]),[
   [1,100],[1,100],[3,50],[4,0],
  ]);
 });
}
