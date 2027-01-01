import assert from 'node:assert/strict';
import test from 'node:test';
import {mountainMoment, mountainPanel, mountainExplanation, alpineCinema, trackPoint, ALPINE_ART, alpineBackdrop, stairRoute, fearStage, fearIntensity, mountainReaction} from '../public/tyrolien-ui.js';

const team=(id,name,position,eliminated=false)=>({id,name,position,eliminated,color:'#ac8056',icon:'◆'});
const teams=[team('a','A <Nord>',0),team('b','B',5),team('c','C',6)];
const base={phase:'reveal',nextAt:0,mountain:{
  teams,levels:6,eliminated:[],results:[{id:'a',players:2,correct:2,totalTime:4000}],
  loser:'b',beneficiary:'a',round:3,phase:'result'
}};
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

test('Le Tyrolien distingue montée, vote, attaque, chute et podium',()=>{
  const render=(phase,mountain)=>mountainMoment({...base,phase,mountain:{...base.mountain,...mountain}});
  assert.equal(render('reveal',{}).kind,'climb');
  assert.equal(render('reveal',{phase:'vote'}).kind,'vote');
  assert.equal(render('reveal',{phase:'attack',target:'c'}).kind,'attack');
  const fallen=[...teams.slice(0,2),team('c','C',7,true)];
  assert.deepEqual(render('reveal',{phase:'attack',target:'c',teams:fallen}),
    {kind:'fall',label:'La chute',actor:'c',attacker:'a'});
  assert.equal(render('reveal',{loser:'c',teams:fallen}).kind,'fall');
  assert.equal(render('paused',{}).kind,'pause');
  assert.equal(render('finished',{winner:'a'}).kind,'podium');
});

test('La régie et la TV reprennent les résultats publics sans changer les commandes joueurs',()=>{
  const tv=mountainPanel(base,'tv',escape,true);
  const desk=mountainPanel(base,'host',escape,true);
  assert.match(tv,/Un palier de plus/);
  assert.match(tv,/<meter min="0" max="100" value="100"/);
  assert.match(desk,/L’équipe « B » monte d’un palier/);
  assert.match(desk,/quatrième manche consécutive/);
  assert.match(desk,/Meilleure performance · <b>A &lt;Nord>/);
  const vote={...base,mountain:{...base.mountain,phase:'vote',team:'a'}};
  assert.match(mountainPanel(vote,'player',escape,false),/data-action="mountain-vote"/);
  assert.doesNotMatch(mountainPanel(vote,'tv',escape,false),/data-action="mountain-vote"/);
});

test('La régie explique séparément égalité, vote, attaque et chute',()=>{
 const explain=patch=>mountainExplanation({...base,mountain:{...base.mountain,...patch}});
 assert.match(explain({loser:null,beneficiary:null,results:[{},{}]})[0],/aucune équipe ne monte/i);
 assert.match(explain({phase:'vote'})[0],/quatre manches de suite/);
 const fell=explain({phase:'attack',target:'c',teams:[...teams.slice(0,2),team('c','C',7,true)]});
 assert.match(fell[0],/L’attaque de « A <Nord> »/);
 assert.match(fell[1],/dépassé le dernier palier/);
});

test('Le gros plan utilise uniquement la véritable équipe désignée et respecte le mode sans animation',()=>{
 const scene=alpineCinema(base,escape,true);
 assert.match(scene,/Qui va monter/);
 assert.match(scene,/data-cinema-kind="climb"/);
 assert.match(scene,/<strong>B<\/strong>/);
 assert.doesNotMatch(scene,/<strong>A &lt;Nord><\/strong>/);
 assert.equal(alpineCinema(base,escape,false),'');
 assert.equal(alpineCinema({...base,mountain:{...base.mountain,loser:null}},escape,true),'');
 const attack={...base,mountain:{...base.mountain,phase:'attack',target:'c'}};
 assert.match(alpineCinema(attack,escape,true),/<strong>C<\/strong>/);
 assert.doesNotMatch(mountainPanel(base,'host',escape,true),/class="ty-cinema"/);
});

test('Chaque décor a ses propres coordonnées et ses escaliers',()=>{
 for(const n of [5,6,7,8,9]){
  assert.equal(ALPINE_ART[n].points.length,n+1);
  assert.equal(ALPINE_ART[n].stairs.length,n);
  assert.equal(alpineBackdrop(n),'/tyrolien-art/mountain-'+n+'.webp');
  for(let i=1;i<=n;i++){const p=stairRoute(i,n);assert.deepEqual(p.from,trackPoint(i-1,n));assert.deepEqual(p.to,trackPoint(i,n));assert.ok(p.to.x>p.from.x);assert.ok(p.to.y>p.from.y);}
 }
 assert.equal(alpineBackdrop(15),'/tyrolien-plateau.webp');
 assert.doesNotMatch(mountainPanel(base,'tv',escape,true),/ty-adaptive-deck/);
 assert.match(mountainPanel(base,'tv',escape,true),/tyrolien-art\/mountain-6.webp/);
});
test('Le téléphone distingue montée, soulagement, attaque, chute et équipe déjà éliminée',()=>{
 const at=(patch={})=>({...base,mountain:{...base.mountain,showStartedAt:1000,...patch}});
 assert.match(mountainReaction(at({team:'b'}),escape,true,1200),/data-outcome="fear"/);
 assert.match(mountainReaction(at({team:'b'}),escape,true,1200),/data-wait="true"/);
 assert.match(mountainReaction(at({team:'a'}),escape,true,3100),/Ouf !/);
 assert.match(mountainReaction(at({team:'a'}),escape,true,3100),/data-wait="false"/);
 assert.match(mountainReaction(at({team:'c',phase:'attack',target:'c'}),escape,true,3100),/data-outcome="fear"/);
 const fallen=[...teams.slice(0,2),team('c','C',7,true)];
 assert.match(mountainReaction(at({team:'c',teams:fallen,phase:'attack',target:'c'}),escape,true,3100),/data-outcome="fall"/);
 assert.equal(mountainReaction(at({team:'c',teams:fallen}),escape,true,3100),'');
 assert.match(mountainReaction(at({team:'a',loser:null}),escape,true,3100),/Ouf !/);
 assert.equal(mountainReaction({...at({team:'b'}),phase:'playing'},escape,true,3100),'');
 assert.match(mountainReaction(at({team:'b'}),escape,false,1200),/data-wait="false"/);
 assert.equal(fearStage(0,6),0);assert.ok(fearStage(2,6)<fearStage(5,6));assert.equal(fearStage(7,6),4);
});

test('La peur augmente à chaque palier, même à neuf paliers',()=>{for(const n of [5,6,7,8,9])for(let i=1;i<=n;i++)assert.ok(fearIntensity(i,n)>fearIntensity(i-1,n));});

test('Finale TV dédiée et décor sans reprise de la montée terminée',()=>{
 const final={...base,phase:'finished',mountain:{...base.mountain,winner:'a'}};
 assert.match(mountainPanel(final,'tv',escape,true),/data-alpine-finale="victory"/);
 assert.doesNotMatch(mountainPanel(final,'tv',escape,true),/ty-climber climbing/);
 const completed={...base,mountain:{...base.mountain,showStartedAt:1000,showUntil:11000}};
 const markup=mountainPanel(completed,'tv',escape,true,12000);
 assert.doesNotMatch(markup,/class="ty-cinema"/);assert.doesNotMatch(markup,/ty-climber climbing/);
});

test('Les six mascottes HD suivent les équipes, la réaction mobile et la vraie victoire',()=>{
 const cast=Array.from({length:6},(_,i)=>team(String(i),'Équipe '+i,0));
 const game={...base,mountain:{...base.mountain,teams:cast,team:'5',loser:'5'}};
 const tv=mountainPanel(game,'tv',escape,false);
 for(let i=0;i<6;i++){
  assert.ok(tv.includes('/tyrolien-art/lab-'+i+'.webp'));
  assert.ok(tv.includes('/tyrolien-art/portrait-'+i+'.webp'));
 }
 assert.match(mountainReaction(game,escape,false),/portrait-5\.webp/);
 assert.match(mountainPanel({...game,phase:'finished',mountain:{...game.mountain,winner:'4'}},'tv',escape,false),/class="ty-champion"[^>]+lab-4\.webp/);
 assert.doesNotMatch(mountainPanel({...game,phase:'finished'},'tv',escape,false),/class="ty-champion"/);
});

test('En individuel, le Tyrolien présente les joueurs sans les appeler équipes',()=>{
 const game={...base,mountain:{...base.mountain,individual:true,team:'a'}};
 for(const text of [mountainExplanation(game).join(' '),mountainReaction(game,escape,false),mountainPanel({...game,phase:'finished'},'host',escape,false)]){
  assert.ok(text);
  assert.doesNotMatch(text,/équipe/i);
 }
});

test('Le verdict collectif sépare les montées des chutes',()=>{
 const game={...base,mountain:{...base.mountain,loser:null,losers:['b','c'],teams:[...teams.slice(0,2),team('c','C',7,true)]}};
 assert.equal(mountainMoment(game).kind,'group');
 assert.deepEqual(mountainExplanation(game),['Montée · B — Chute · C']);
 assert.match(mountainPanel(game,'host',escape,false),/Montée · B — Chute · C/);
});
