import assert from 'node:assert/strict';
import test from 'node:test';
import {mountainMoment, mountainPanel, mountainExplanation, alpineCinema, trackPoint, alpineDeck} from '../public/tyrolien-ui.js';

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
  assert.match(desk,/seule dernière de la manche/);
  assert.match(desk,/quatrième manche consécutive/);
  assert.match(desk,/Meilleure performance · <b>A &lt;Nord>/);
  const vote={...base,mountain:{...base.mountain,phase:'vote',team:'a'}};
  assert.match(mountainPanel(vote,'player',escape,false),/data-action="mountain-vote"/);
  assert.doesNotMatch(mountainPanel(vote,'tv',escape,false),/data-action="mountain-vote"/);
});

test('La régie explique séparément égalité, vote, attaque et chute',()=>{
 const explain=patch=>mountainExplanation({...base,mountain:{...base.mountain,...patch}});
 assert.match(explain({loser:null,beneficiary:null,results:[{},{}]})[0],/aucune équipe ne monte/);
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

test('La montagne dynamique a exactement le départ et le nombre choisi de paliers',()=>{
 for(const n of [4,5,6,7,9,15]){
  const svg=alpineDeck(n);assert.equal((svg.match(/data-platform="/g)||[]).length,n+1);
  for(let i=1;i<=n;i++){assert.ok(trackPoint(i,n).x>trackPoint(i-1,n).x);assert.ok(trackPoint(i,n).y>trackPoint(i-1,n).y);}
 }
 assert.equal(alpineDeck(8),'');
 assert.deepEqual(trackPoint(6,6),{x:80,y:74.1});
});
