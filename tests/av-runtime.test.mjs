import test from 'node:test';
import assert from 'node:assert/strict';
import {PresentationRecovery,VisualWarmup,questionVisuals,CueGate} from '../public/av-runtime.js';
import {SoundDesk} from '../public/audio.js';

test('La récupération conserve le verdict courant sans masquer une nouvelle manche ou un futur compte à rebours',()=>{
 const recovery=new PresentationRecovery(),game={gameId:'g',index:0,phase:'reveal',question:{id:'q'}};
 recovery.recover(game);
 assert.equal(recovery.silent(game),true);
 assert.equal(recovery.silent({...game,event:{id:'late'}}),true);
 assert.equal(recovery.silent({...game,index:1,phase:'ready'}),false);
 assert.equal(recovery.silent(game),false);
 recovery.recover({...game,phase:'playing'});
 assert.equal(recovery.silent({...game,phase:'playing'}),false);
});
test('Le préchargement visuel limite les requêtes simultanées et remplace les ressources obsolètes',()=>{
 const images=[],warm=new VisualWarmup({makeImage:()=>{const image={};images.push(image);return image;},limit:3,parallel:2});
 warm.prepare(['/a','/b','/c','/d','/a']);
 assert.deepEqual(images.map(image=>image.src),['/a','/b']);
 warm.prepare(['/d','/e']);
 images[0].onload();assert.equal(images[2].src,'/d');
 images[1].onerror();assert.equal(images[3].src,'/e');
 images[2].onload();images[3].onload();
 assert.equal(warm.pending.size,0);
 assert.deepEqual(questionVisuals({artwork:'/a',optionArtwork:['/b']} ).filter(Boolean),['/a','/b']);
});
test('Le cartoucheur ignore un doublon rapproché mais accepte un autre effet et une répétition volontaire',()=>{
 const gate=new CueGate(240);
 assert.equal(gate.accept('a',0),true);assert.equal(gate.accept('a',100),false);
 assert.equal(gate.accept('b',100),true);assert.equal(gate.accept('a',241),true);
 for(let i=0;i<100;i++)gate.accept('x'+i,500+i);
 assert.equal(gate.last.size,32);
});
test('Un changement de partie annule les téléchargements et invalide un décodage déjà en cours',async t=>{
 const desk=new SoundDesk();let signal,finish;
 desk.ctx={state:'running',decodeAudioData:()=>new Promise(resolve=>{finish=resolve;})};
 t.mock.method(globalThis,'fetch',async (_url,options)=>{signal=options.signal;return new Response(Uint8Array.of(1));});
 const loading=desk.load({id:'old',audioUrl:'/api/music/preview/12'});
 while(!finish)await new Promise(resolve=>setImmediate(resolve));
 desk.resetExcerpt();
 assert.equal(signal.aborted,true);
 finish({duration:1,sampleRate:1000,numberOfChannels:1,getChannelData:()=>new Float32Array(1000).fill(.2)});
 await loading;
 assert.equal(desk.buffer,null);assert.equal(desk.id,null);
});
test('Le préchargement d’un extrait abandonné est annulé, seul le prochain est conservé',async t=>{
 const requests=[],desk=new SoundDesk();
 t.mock.method(globalThis,'fetch',async (url,{signal})=>{requests.push({url,signal});return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));});
 desk.prefetch('/api/music/preview/12');desk.prefetch('/api/music/preview/13');
 assert.equal(requests[0].signal.aborted,true);assert.equal(requests[1].signal.aborted,false);
 desk.clearPrefetch();assert.equal(requests[1].signal.aborted,true);
});

import {EffectQueue,StageFrameMeter,publicStageVisuals} from '../public/av-runtime.js';
test('Préchargement distant : décor et médias publics seulement, jamais la réponse suivante',()=>{
 const game={phase:'playing',question:{optionArtwork:['/public-a.webp','/public-b.webp']},
  questions:[{artwork:'/secret-actuel.webp'},{artwork:'/secret-suivant.webp',workPoster:'/secret-film.webp'}]};
 assert.deepEqual(publicStageVisuals(game,'gallery'),['/grand-soir-univers.webp','/public-a.webp','/public-b.webp']);
 assert.deepEqual(publicStageVisuals({...game,phase:'reveal',question:{artwork:'/public-reveal.webp'}},'cinema'),['/jeux-plateaux.webp','/public-reveal.webp']);
 assert.deepEqual(publicStageVisuals({},'alpine-preview'),['/tyrolien-plateau.webp']);
});
test('Quitter la TV annule les images en cours et vide la file',()=>{
 const images=[],warm=new VisualWarmup({makeImage:()=>{const image={removeAttribute(name){if(name==='src')this.src=undefined;}};images.push(image);return image;}});
 warm.prepare(['/a','/b','/c']);
 const old=images[0].onload;warm.clear();
 assert.equal(warm.pending.size,0);assert.equal(warm.queue.length,0);assert.equal(images[0].src,undefined);
 old();assert.equal(images.length,2);
 warm.prepare(['/a']);assert.equal(images[2].src,'/a');images[2].onload();
});
test('La file des sons ne dépasse pas deux traitements et quatre commandes en attente',async()=>{
 const q=new EffectQueue(),controller=new AbortController(),started=[],releases=[];
 const tasks=Array.from({length:6},(_,i)=>q.run(()=>new Promise(resolve=>{started.push(i);releases.push(resolve);}),controller.signal));
 await Promise.resolve();
 assert.deepEqual(started,[0,1]);assert.equal(q.waiting.length,4);
 await assert.rejects(q.run(()=>{},controller.signal),/Trop de sons/);
 controller.abort();assert.equal(q.waiting.length,0);
 releases.forEach(resolve=>resolve());await Promise.all(tasks);
 assert.deepEqual(started,[0,1]);
});
test('Mesure de cadence : 60 images/s simulées, 30 images/s et interruption sans faux résultat',()=>{
 const meter=new StageFrameMeter(1000);
 let report;
 for(let i=0;i<=61;i++)report=meter.frame(i*1000/60)||report;
 assert.ok(Math.abs(report.fps-60)<.1);assert.equal(report.p95,16.7);
 meter.reset();report=null;
 for(let i=0;i<=31;i++)report=meter.frame(i*1000/30)||report;
 assert.ok(Math.abs(report.fps-30)<.1);assert.equal(report.p95,33.3);
 assert.equal(meter.frame(10000),null);
});
test('Interruption audio : une lecture obsolète est arrêtée, sans relancer le morceau avant reprise',async()=>{
 const desk=new SoundDesk(),listeners={},stops=[];
 const ctx=desk.ctx={state:'running',currentTime:0,destination:{},addEventListener:(type,fn)=>listeners[type]=fn,
  createBufferSource:()=>({playbackRate:{},connect(){},disconnect(){},start(){},stop(){stops.push('stop');}}),
  createGain:()=>({gain:{},connect(){},disconnect(){}})};
 desk.buffer={duration:30};await desk.unlock();desk.play();
 assert.ok(desk.source);ctx.state='interrupted';listeners.statechange();
 assert.equal(desk.source,null);assert.equal(stops.length,1);desk.play();assert.equal(desk.source,null);
 ctx.state='running';listeners.statechange();assert.equal(desk.source,null);
 desk.play(5,12);assert.ok(desk.source);
});

import {AudioLease} from '../public/av-runtime.js';
test('Un écran TV mort expire et un ancien écran ne peut prolonger ou libérer la nouvelle sortie',()=>{
 const lease=new AudioLease(12000);
 lease.claim('tv-a',0);assert.equal(lease.expired(10000),false);
 assert.equal(lease.renew('tv-a',10000),true);assert.equal(lease.expired(21000),false);
 lease.claim('tv-b',21000);
 assert.equal(lease.renew('tv-a',31000),false);assert.equal(lease.release('tv-a'),false);
 assert.equal(lease.expired(33001),true);assert.equal(lease.release('tv-b'),true);
 assert.equal(lease.expired(99999),false);
});
