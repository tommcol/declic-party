import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyMusicPool,rouletteGameSettings,rouletteGameEligible,requiredPlaylistSize,compatiblePlaylistGroups} from '../public/selection-plan.js';
const groups=[{id:'decades',playlists:[{id:'decade-1980',references:500}]},
 {id:'genres',playlists:[{id:'rock',references:60},{id:'year-2020',references:100},{id:'small',references:8}]}];
test('Le tirage respecte la quantité par jeu et les sélections transversales de la frise',()=>{
 assert.equal(requiredPlaylistSize(rouletteGameSettings('bingo',{count:5})),40);
 assert.equal(requiredPlaylistSize(rouletteGameSettings('timeline',{timelineCount:15})),16);
 assert.equal(requiredPlaylistSize(rouletteGameSettings('blind')),10);
 assert.equal(requiredPlaylistSize(rouletteGameSettings('tyrolien')),1);
 assert.deepEqual(compatiblePlaylistGroups(groups,rouletteGameSettings('timeline')).flatMap(g=>g.playlists.map(p=>p.id)),['rock','small']);
 assert.deepEqual(compatiblePlaylistGroups(groups,rouletteGameSettings('bingo'),['small']),[]);
 assert.deepEqual(compatiblePlaylistGroups(groups,rouletteGameSettings('bingo'),['rock']).flatMap(g=>g.playlists.map(p=>p.id)),['rock']);
});
test('Le tirage écarte les jeux compétitifs sans assez de joueurs',()=>{
 assert.equal(rouletteGameEligible('chain',{players:2}),false);
 assert.equal(rouletteGameEligible('chain',{players:3}),true);
 assert.equal(rouletteGameEligible('chain',{players:1,allowPracticeFill:true}),true);
 for(const id of ['survival','tyrolien'])assert.equal(rouletteGameEligible(id,{players:1}),false);
 assert.equal(rouletteGameEligible('blind',{mode:'usb'}),false);
 assert.equal(rouletteGameEligible('bingo',{mode:'usb'}),false);
 assert.equal(rouletteGameEligible('soundtrack',{players:5}),false);
});
test('Une nouvelle sélection ne conserve aucun ancien extrait ni playlist',()=>{
 const pool=emptyMusicPool();pool.tracks.push({id:'ancien'});
 assert.deepEqual(emptyMusicPool(),{name:'',tracks:[],themeKey:'',playlistIds:[]});
});
