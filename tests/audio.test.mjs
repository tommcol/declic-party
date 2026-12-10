import test from 'node:test';
import assert from 'node:assert/strict';
import {SoundDesk} from '../public/audio.js';
function decodedAudio(samples,extra={}){
 return {duration:samples.length/1000,sampleRate:1000,numberOfChannels:1,
  getChannelData:()=>samples,...extra};
}
test('Une écoute limitée programme son arrêt et le palier suivant repart du début',()=>{
 const calls=[];const desk=new SoundDesk();desk.buffer={duration:30};desk.ctx={currentTime:10,destination:{},createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(...v){calls.push(['start',...v]);},stop(...v){calls.push(['stop',...v]);}};},createGain(){return {gain:{},connect(){}};}};
 desk.play(1);assert.deepEqual(calls,[['start',0,0],['stop',11]]);desk.play(1);assert.equal(calls.length,2);desk.ctx.currentTime=11.2;desk.pause();desk.stop();desk.play(2);assert.deepEqual(calls.at(-2),['start',0,0]);assert.deepEqual(calls.at(-1),['stop',13.2]);
});

test('Le volume de l’extrait peut changer pendant la lecture indépendamment du mixage',()=>{
 const desk=new SoundDesk();
 desk.ctx={currentTime:10,destination:{},createBufferSource(){
  return {playbackRate:{},connect(){},start(){}};
 },createGain(){return {gain:{},connect(){}};}};
 desk.buffer={duration:30};
 desk.play();
 desk.setLevel('excerpt',.2);
 desk.setLevel('ambience',.6);
 desk.setLevel('effects',.8);
 assert.equal(desk.excerptGain.gain.value,.2);
 assert.equal(desk.ambience,.6);
 assert.equal(desk.effects,.8);
});

test('Un extrait indisponible ne peut pas rejouer le morceau précédent',async t=>{
 const desk=new SoundDesk();
 desk.ctx={state:'running'};
 desk.buffer={duration:30};
 t.mock.method(globalThis,'fetch',async ()=>new Response(null,{status:503}));
 await assert.rejects(()=>desk.load({id:'absent',audioUrl:'/api/music/preview/123'}),/ne peut pas être chargé/);
 assert.equal(desk.buffer,null);
});

test('Le préchargement du prochain extrait garde la lecture et réutilise une seule requête',async t=>{
 const desk=new SoundDesk();
 const oldBuffer={duration:30};
 desk.id='active';desk.buffer=oldBuffer;
 let calls=0;
 t.mock.method(globalThis,'fetch',async ()=>{
  calls++;
  return new Response(Uint8Array.of(1,2,3));
 });
 desk.ctx={state:'running',decodeAudioData:async bytes=>decodedAudio(new Float32Array(1000).fill(.2),{bytes})};
 const url='/api/music/preview/321';
 desk.prefetch(url);
 desk.prefetch(url);
 assert.equal(desk.id,'active');
 assert.equal(desk.buffer,oldBuffer);
 await desk.load({id:'next',audioUrl:url});
 assert.equal(calls,1);
 assert.deepEqual([...new Uint8Array(desk.buffer.bytes)],[1,2,3]);
});

test('Un extrait distant est décodé et analysé sans modifier son introduction ni son volume manuel',async t=>{
 const desk=new SoundDesk();
 const samples=new Float32Array(2000);
 samples.fill(.8,1000);
 let offset;
 desk.ctx={
  state:'running',currentTime:5,destination:{},
  decodeAudioData:async()=>decodedAudio(samples),
  createBufferSource:()=>({playbackRate:{},connect(){},start(_when,value){offset=value;}}),
  createGain:()=>({gain:{},connect(){}})
 };
 t.mock.method(globalThis,'fetch',async()=>new Response(Uint8Array.of(1)));
 const url='/api/music/preview/8';
 assert.deepEqual(await desk.checkExcerpt(url),{duration:2,leadingSilence:1,gain:.5});
 await desk.load({id:'track',audioUrl:url});
 desk.play();
 assert.equal(offset,0);
 assert.equal(desk.excerptGain.gain.value,.375);
 desk.setLevel('excerpt',.4);
 assert.equal(desk.excerptGain.gain.value,.2);
 assert.equal(samples[1000],Math.fround(.8));
});

test('Des octets audio illisibles ou un extrait silencieux ne passent pas la préparation',async t=>{
 const desk=new SoundDesk();
 t.mock.method(globalThis,'fetch',async()=>new Response(Uint8Array.of(1)));
 const url='/api/music/preview/8';
 desk.ctx={state:'running',decodeAudioData:async()=>{throw Error('decode');}};
 await assert.rejects(()=>desk.checkExcerpt(url),/illisible/);
 desk.ctx.decodeAudioData=async()=>decodedAudio(new Float32Array(1000));
 await assert.rejects(()=>desk.checkExcerpt(url),/pas de son audible/);
});

test('Une reprise audio suit le temps serveur et non le début du morceau',()=>{
 const starts=[],desk=new SoundDesk();desk.buffer={duration:30};
 desk.ctx={currentTime:10,destination:{},createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(...args){starts.push(args);},stop(){}};},createGain(){return {gain:{},connect(){},disconnect(){}};}};
 desk.play(12,5.25);assert.deepEqual(starts,[[0,5.25]]);
 desk.ctx.currentTime=12;desk.pause();desk.play(8,9.5);assert.deepEqual(starts.at(-1),[0,9.5]);
 desk.stop();desk.rate=1.35;desk.play(2,32);assert.ok(Math.abs(starts.at(-1)[1]-13.2)<1e-8);
});
test('La fin programmée libère la source et une ancienne notification ne coupe pas la suivante',()=>{
 const desk=new SoundDesk();desk.buffer={duration:30};
 desk.ctx={currentTime:10,destination:{},createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(){},stop(){}};},createGain(){return {gain:{},connect(){},disconnect(){}};}};
 desk.play(1);const old=desk.source;desk.ctx.currentTime=11;old.onended();assert.equal(desk.source,null);
 desk.play(2,0);const next=desk.source;old.onended();assert.equal(desk.source,next);desk.stop();assert.equal(desk.source,null);
});

test('Une rafale du cartoucheur recycle les trois voix et limite les crêtes sans toucher à l’extrait',async t=>{
 const sources=[],gains=[],desk=new SoundDesk();
 const quiet=decodedAudio([.05,-.08]),loud=decodedAudio([.9,-1]);
 desk.ctx={
  currentTime:10,state:'running',destination:{},
  decodeAudioData:async bytes=>new Uint8Array(bytes)[0]===1?loud:quiet,
  createBufferSource(){
   const source={playbackRate:{},connect(){},disconnect(){},start(){},stops:0,stop(){this.stops++;}};
   sources.push(source);
   return source;
  },
  createGain(){
   const node={gain:{value:0},connect(){},disconnect(){this.disconnected=true;}};
   gains.push(node);
   return node;
  }
 };
 t.mock.method(globalThis,'fetch',async url=>new Response(Uint8Array.of(url.endsWith('fort')?1:0)));
 desk.buffer={duration:30};
 desk.play();
 await Promise.all(['fort','doux','doux','fort','doux'].map(label=>desk.playAsset('/'+label)));
 assert.equal(desk.cartoucheurSources.size,3);
 assert.deepEqual(sources.map(source=>source.stops),[0,1,1,0,0,0]);
 assert.deepEqual(gains.map(node=>node.gain.value),[desk.master,desk.effects,.28,1,1,.28,1]);
 assert.equal(desk.source,sources[0]);
 assert.equal(desk.excerptGain.gain.value,desk.master);
 sources[1].onended();
 assert.equal(gains[2].disconnected,true);
 assert.equal(desk.cartoucheurSources.size,3);
 desk.stopCartoucheur();
 assert.equal(desk.cartoucheurSources.size,0);
 assert.deepEqual(sources.map(source=>source.stops),[0,1,1,1,1,1]);
});
