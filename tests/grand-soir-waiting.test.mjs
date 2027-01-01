import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGame,DEMO} from '../public/engine.js';
import {openStorage} from '../local/storage.mjs';
import {shouldShowWaiting,waitingMarkup,GRAND_SOIR_LOGO,tvInvitationMode} from '../public/grand-soir-waiting.js';

test('Attente : avant la création et durant la préparation, sans modifier la partie',()=>{
 const empty=createGame([],[],'phone','qcm');
 const before=JSON.stringify(empty);
 assert.equal(shouldShowWaiting(null),true);
 assert.equal(shouldShowWaiting(empty,{preview:{stage:'welcome'}}),true);
 assert.equal(shouldShowWaiting(empty,{preview:{stage:'world',game:'blind'}}),false);
 assert.equal(shouldShowWaiting(null,{preview:{stage:'world',game:'blind'}}),false);
 assert.equal(JSON.stringify(empty),before);
});

test('Les séquences publiques explicites et tous les états actifs restent prioritaires',()=>{
 const lobby=createGame([],[],'phone','qcm');
 for(const stage of ['rules','world','cast'])assert.equal(shouldShowWaiting(lobby,{preview:{stage}}),false);
 assert.equal(shouldShowWaiting(lobby,{wheel:{}}),false);
 assert.equal(shouldShowWaiting(lobby,{ceremony:[]}),false);
 assert.equal(shouldShowWaiting({...lobby,teamPlan:{gather:true}}),false);
 for(const phase of ['lobby','ready','playing','buzzed','paused','reveal','finished']){
  const game={...createGame([DEMO[0]],[],'phone','qcm'),phase};
  assert.equal(shouldShowWaiting(game),false,phase);
  assert.equal(shouldShowWaiting({...game,mode:'usb'}),false,phase);
 }
 assert.equal(shouldShowWaiting({...lobby,mountain:{}}),false);
 assert.equal(shouldShowWaiting({...lobby,tyrolien:{phase:'listen'}}),false);
 assert.equal(shouldShowWaiting({...lobby,karaoke:{active:true}}),false);
 assert.equal(shouldShowWaiting({...lobby,phase:'finished'},{preview:{stage:'welcome'}}),true);
 assert.equal(shouldShowWaiting({...lobby,phase:'finished'},{preview:{stage:'world',game:'blind'}}),false);
 assert.equal(shouldShowWaiting({...lobby,phase:'finished'},{preview:{stage:'world'},ceremony:[{}]}),false);
});

test('Le décor utilise le logo original sans lecteur automatique ni commande visible',()=>{
 const markup=waitingMarkup('<button>Son</button>');
 assert.match(markup,new RegExp(GRAND_SOIR_LOGO));
 assert.match(markup,/<div hidden><button>Son<\/button><\/div>/);
 assert.doesNotMatch(markup,/<(?:video|audio|canvas|iframe)\b/);
 assert.equal((markup.match(/gs-wait-equalizer/g)||[]).length,1);
});

test('Découverte locale persistante : aucune soirée, une soirée, plusieurs, USB, clôture',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'declic-tv-'));
 let storage=openStorage(directory,async()=>{});
 try{
  assert.deepEqual(storage.tvSession(),{status:'none'});
  storage.room('host:a').put('pending',{});
  assert.equal(storage.tvSession().status,'pending');
  storage.room('host:a').delete('pending');
  storage.room('host:a').put('active',{code:'ABCDEFGH',token:'secret'});
  assert.deepEqual(storage.tvSession(),{status:'active',code:'ABCDEFGH'});
  const game={...createGame([DEMO[0]],[{name:'Équipe A'}]),mode:'usb'};
  game.phase='playing';
  storage.room('host:a').put('active',{code:'ABCDEFGH',token:'secret',usb:{state:game,revision:7}});
  storage.room('host:b').put('active',{code:'JKLMNPQR',token:'secret2'});
  assert.deepEqual(storage.tvSession(),{status:'ambiguous'});
  assert.equal(storage.tvSession('JKLMNPQR').code,'JKLMNPQR');
  assert.deepEqual(storage.tvSession('ABCDEFGH'),{status:'active',code:'ABCDEFGH'});
  assert.equal(storage.eveningActive(),false);
  assert.equal(storage.room('host:a').get('active').usb.revision,7);
  storage.close();storage=openStorage(directory,async()=>{});
  assert.equal(storage.room('host:a').get('active').usb.state.phase,'playing');
  assert.deepEqual(storage.tvSession('ABCDEFGH'),{status:'active',code:'ABCDEFGH'});
  storage.room('host:b').delete('active');
  assert.equal(storage.tvSession('JKLMNPQR').code,'ABCDEFGH');
  storage.room('host:a').delete('active');
  assert.equal(storage.tvSession().status,'none');
 }finally{storage.close();await rm(directory,{recursive:true,force:true});}
});

test('QR TV : attente et règles automatiques, commande manuelle en partie, jamais en USB',()=>{
 const game={mode:'phone',phase:'lobby'},room='ABCDEFGH';
 assert.equal(tvInvitationMode(null,{room,waiting:true}),null);
 assert.equal(tvInvitationMode(game,{waiting:true}),null);
 assert.equal(tvInvitationMode({...game,mode:'usb'},{room,waiting:true}),null);
 assert.equal(tvInvitationMode(game,{room,waiting:true}),'waiting');
 assert.equal(tvInvitationMode(game,{room,preview:{stage:'rules'}}),'rules');
 assert.equal(tvInvitationMode(game,{room,preview:{stage:'world'}}),'rules');
 assert.equal(tvInvitationMode({...game,phase:'finished'},{room,waiting:true}),'waiting');
 assert.equal(tvInvitationMode({...game,phase:'playing'},{room}),null);
 assert.equal(tvInvitationMode({...game,phase:'playing',tvInvitation:true},{room}),'manual');
 assert.equal(tvInvitationMode({...game,tvInvitation:true},{room}),null);
});
