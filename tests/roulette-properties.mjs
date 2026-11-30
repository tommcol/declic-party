import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {changeRoulette,rouletteView,wheelSector,wheelTurn} from '../public/roulette.js';

const packagePath=process.env.DECLIC_FAST_CHECK_PATH;
const fc=await import(packagePath?pathToFileURL(packagePath).href:'fast-check');
const host={role:'host'};
const player={role:'player',team:'joueur'};
const participants=[{id:'joueur',name:'Joueur'}];
const seed=Number(process.env.DECLIC_QA_SEED||20261130);
const scenario=fc.record({
 count:fc.integer({min:2,max:300}),
 offset:fc.integer({min:0,max:14_999}),
 repeats:fc.array(fc.integer({min:0,max:3600}),{maxLength:8}),
 animation:fc.boolean(),
 clock:fc.integer({min:1000,max:2_000_000_000_000})
});

fc.assert(fc.property(scenario,({count,offset,repeats,animation,clock})=>{
 const choices=Array.from({length:count},(_,index)=>({id:'choix-'+index,name:'Titre · '+index}));
 const wheel=changeRoulette(null,{type:'roulette-start',kind:'game',options:choices,animation},host,participants,[],clock);
 const stop={type:'roulette-stop',id:wheel.id};
 assert.equal(changeRoulette(wheel,{...stop,id:'ancien-tirage'},player,participants,[],clock+offset),wheel);
 assert.equal(changeRoulette(wheel,stop,{role:'tv'},participants,[],clock+offset),wheel);
 const decided=changeRoulette(wheel,stop,player,participants,[],clock+offset);
 for(const delay of repeats){
  assert.equal(changeRoulette(decided,stop,player,participants,[],clock+offset+delay),decided);
 }
 const publicState=rouletteView(decided,decided.revealAt);
 assert.deepEqual(publicState.result,decided.selected);
 const sector=wheelSector(wheelTurn(publicState,decided.revealAt),count);
 assert.equal(choices[sector].id,publicState.result.id);
 assert.equal(changeRoulette(decided,{type:'roulette-dismiss',id:wheel.id},host,participants,[],publicState.revealAt),null);
}),{seed,numRuns:2_000});
console.log('Fast-check : 2 000 scénarios de STOP, annulation et commandes obsolètes. Graine '+seed+'.');
