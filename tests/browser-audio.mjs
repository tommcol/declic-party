import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const playwright=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(playwright?pathToFileURL(playwright).href:'playwright');
// Resolve every actual static import, rather than maintaining an incomplete list.
const moduleNames=new Set();
const modules=[];
async function include(name){
 if(moduleNames.has(name))return;
 moduleNames.add(name);
 const body=await readFile(new URL('../public/'+name,import.meta.url),'utf8');
 modules.push(['/'+name,['text/javascript',body]]);
 for(const match of body.matchAll(/(?:from\s+|import\s*)['"]\.\/([^'"]+\.js)['"]/g))await include(match[1]);
}
await include('audio.js');

function waveform(silent=false){
 const rate=16000;
 const wave=Buffer.alloc(44+4*rate);
 wave.write('RIFF',0);
 wave.writeUInt32LE(wave.length-8,4);
 wave.write('WAVEfmt ',8);
 wave.writeUInt32LE(16,16);
 wave.writeUInt16LE(1,20);
 wave.writeUInt16LE(1,22);
 wave.writeUInt32LE(rate,24);
 wave.writeUInt32LE(rate*2,28);
 wave.writeUInt16LE(2,32);
 wave.writeUInt16LE(16,34);
 wave.write('data',36);
 wave.writeUInt32LE(wave.length-44,40);
 if(!silent)for(let sample=rate;sample<rate*2;sample++){
  wave.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*440*sample/rate)),44+sample*2);
 }
 return wave;
}
const resources=new Map([
 ['/',['text/html','<!doctype html><button>Test audio</button>']],
 ...modules,
 ['/api/music/preview/1',['audio/wav',waveform()]],
 ['/api/music/preview/2',['audio/wav',waveform(true)]],
 ['/api/music/preview/3',['audio/wav','Ce fichier est corrompu']]
]);
const {STAGE_ACCENT_FILES}=await import('../public/show-sound.js');
for(const file of STAGE_ACCENT_FILES){
 const path='/cartoucheur-audio/'+file;
 resources.set(path,['audio/ogg',await readFile(new URL('../public'+path,import.meta.url))]);
}
for(const id of ['blind','bingo','timeline','covers','coversQuiz','survival','chain']){
 const path='/lab/'+id+'.ogg';
 resources.set(path,['audio/ogg',await readFile(new URL('../public'+path,import.meta.url))]);
}
const server=createServer((request,response)=>{
 const asset=resources.get(request.url);
 if(!asset){response.writeHead(404).end();return;}
 response.writeHead(200,{'Content-Type':asset[0]}).end(asset[1]);
});
let browser;
try{
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.getByRole('button',{name:'Test audio'}).click();
 const result=await page.evaluate(async()=>{
  const {SoundDesk}=await import('/audio.js');
  const desk=new SoundDesk();
  const first=await desk.checkExcerpt('/api/music/preview/1');
  async function error(id){
   try{await desk.checkExcerpt('/api/music/preview/'+id);}
   catch(failure){return failure.message;}
   return '';
  }
  await desk.unlock();
  await desk.load({id:'audible',audioUrl:'/api/music/preview/1'});
  await desk.prepareStageAccents();
  const {worldCue,STAGE_AUDIENCE_FILE}=await import('/show-sound.js');
  const accent=desk.stageAccents.get('cardPlace2.ogg'),starts=[];
  const createBufferSource=desk.ctx.createBufferSource.bind(desk.ctx);
  desk.ctx.createBufferSource=()=>{
   const source=createBufferSource(),start=source.start.bind(source);
   source.start=(...args)=>{
    if(source.buffer===accent)starts.push(args[0]);
    return start(...args);
   };
   return source;
  };
  desk.play(.12,1.1);
  const excerpt=desk.source;
  const before=desk.ctx.currentTime;
  desk.jingle(worldCue('bingo','reveal'));
  const scheduled=starts.length===1&&starts[0]>=before&&starts[0]<=before+.05;
  const excerptUnaffected=desk.source===excerpt;
  const decoded=desk.stageAccents.size;
  const noCrowdAtOrdinaryReveal=!desk.audienceSource;
  desk.jingle(worldCue('bingo','victory'));
  const celebration=desk.audienceSource;
  const recordedCrowd=celebration?.buffer===desk.stageAccents.get(STAGE_AUDIENCE_FILE);
  desk.jingle('applause');
  const replacedCrowd=Boolean(desk.audienceSource&&desk.audienceSource!==celebration);
  const oldEffects=desk.effectGain;
  let disconnectedEffects=false;
  const disconnect=oldEffects.disconnect.bind(oldEffects);
  oldEffects.disconnect=()=>{
   disconnectedEffects=true;
   return disconnect();
  };
  desk.stopCartoucheur();
  desk.jingle(worldCue('bingo','tick'));
  const freshEffects=Boolean(desk.effectGain&&desk.effectGain!==oldEffects);
  const stoppedCrowd=desk.audienceSource===null;
  const excerptUnderCrowd=desk.source===excerpt;
  const started=!!desk.source,offset=desk.offset;
  await new Promise(resolve=>setTimeout(resolve,300));
  const ended=desk.source===null;
  desk.play(.2,1.5);
  const resumed=!!desk.source&&desk.offset===1.5;
  desk.pause();
  const paused=desk.source===null;
  for(const id of ['blind','bingo','timeline','covers','coversQuiz','survival','chain']){
   desk.jingle(worldCue(id,'intro'));
   for(let i=0;i<50&&!desk.opening?.node;i++)await new Promise(r=>setTimeout(r,20));
   if(!desk.opening?.node?.buffer)throw Error('Ouverture manquante '+id);
   desk.play(.12,1.1);
   if(desk.opening||!desk.source)throw Error('Priorité à l’extrait '+id);
   desk.pause();
  }
  desk.jingle(worldCue('blind','intro'));
  desk.stopCartoucheur();
  await new Promise(r=>setTimeout(r,80));
  if(desk.opening)throw Error('Reprise tardive de l’ouverture');
  const silent=await error(2),corrupt=await error(3);
  await desk.ctx.close();
  return {first,silent,corrupt,started,offset,ended,resumed,paused,decoded,scheduled,excerptUnaffected,noCrowdAtOrdinaryReveal,recordedCrowd,replacedCrowd,stoppedCrowd,excerptUnderCrowd,disconnectedEffects,freshEffects};
 });
 assert.equal(result.decoded,STAGE_ACCENT_FILES.length);
 assert.equal(result.scheduled,true);
 assert.equal(result.excerptUnaffected,true);
 for(const check of ['noCrowdAtOrdinaryReveal','recordedCrowd','replacedCrowd','stoppedCrowd','excerptUnderCrowd','disconnectedEffects','freshEffects']){
  assert.equal(result[check],true,check);
 }
 assert.equal(result.first.duration,2);
 assert.ok(result.first.leadingSilence>.95&&result.first.leadingSilence<=1);
 assert.match(result.silent,/pas de son audible/);
 assert.match(result.corrupt,/illisible/);
 assert.equal(result.started,true);assert.equal(result.offset,1.1);
 assert.equal(result.ended,true);assert.equal(result.resumed,true);assert.equal(result.paused,true);
 const cues=await page.evaluate(async()=>{
  const {SOUND_WORLDS,worldCue,playWorldCue}=await import('/show-sound.js');
  const tests=[];
  for(const game of SOUND_WORLDS)for(const kind of ['intro','tick','reveal','victory']){
   const context=new OfflineAudioContext(1,48000,16000);
   playWorldCue(context,worldCue(game,kind),context.destination);
   const samples=(await context.startRendering()).getChannelData(0);
   let peak=0,last=0;
   for(let i=0;i<samples.length;i++){
    peak=Math.max(peak,Math.abs(samples[i]));
    if(Math.abs(samples[i])>.001)last=i;
   }
   tests.push({game,kind,peak,duration:last/16000});
  }
  return tests;
 });
 for(const {game,kind,peak,duration} of cues){
  assert.ok(peak>.005&&peak<.85,`${game}/${kind} : niveau ${peak}`);
  if(kind==='tick')assert.ok(duration<=.11,`${game} : décompte trop long`);
 }
 console.log('Chromium : 36 jingles rendus par Web Audio, niveau non saturé et décomptes courts.');
 console.log('Chromium : accents OGG et public décodés, réaction de victoire et sortie audio contrôlées sans interrompre l’extrait.');
 console.log('Chromium : décodage WAV, durée, silence initial conservé, fichier silencieux et fichier corrompu refusés.');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
