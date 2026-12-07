import test from 'node:test';
import assert from 'node:assert/strict';
import {gameStatus,hostBack,liveGameWarning,afterGameState} from '../public/host-navigation.js';
test('Retour depuis la régie : salon, dans une vraie soirée comme en répétition',()=>{
 for(const mode of ['live','rehearsal'])assert.deepEqual(hostBack('studio','game',!!mode),{view:'salon',step:'game'});
 assert.deepEqual(hostBack('setup','game',true),{view:'salon',step:'game'});
 assert.deepEqual(hostBack('setup','music',true),{view:'setup',step:'rules',preview:true});
 assert.equal(hostBack('history','game',true).view,'studio');
 assert.equal(hostBack('salon','game',true).view,'home');
});
test('Le salon distingue jeu en cours, terminé et absence de jeu',()=>{
 assert.equal(gameStatus({phase:'playing',questions:[{}]}),'active');
 assert.equal(gameStatus({phase:'finished',questions:[{}]}),'finished');
 assert.equal(gameStatus({phase:'lobby',questions:[]}),'empty');
 assert.equal(gameStatus({phase:'lobby',tyrolien:{phase:'answer'}}),'active');
 assert.equal(gameStatus({phase:'finished',tyrolien:{phase:'finished'}}),'finished');
});
test('Retour non destructif et retour au salon après abandon confirmé par le serveur',()=>{
 const state={phase:'lobby',questions:[],event:{type:'salon'},teams:[{id:'p'}],eveningRanking:[{points:100}]};
 const before=JSON.stringify(state);
 assert.equal(afterGameState('studio',state),'salon');
 assert.equal(afterGameState('setup',state),'setup');
 assert.equal(afterGameState('studio',{phase:'finished',questions:[{}]}),'studio');
 assert.equal(JSON.stringify(state),before);
 assert.equal(liveGameWarning({phase:'playing'}),true);
 assert.equal(liveGameWarning({phase:'paused'}),false);
 assert.equal(liveGameWarning({tyrolien:{phase:'answer'}}),true);
});
