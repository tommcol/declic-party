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
