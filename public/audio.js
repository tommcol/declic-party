import {EffectQueue} from './av-runtime.js';
import {playShowCue} from './show-audio.js';
import {broadcastLayers,effectFile,stageAccent,stageAudience,STAGE_ACCENT_FILES,STAGE_AUDIENCE_FILE} from './show-sound.js';

const CARTOUCHEUR_VOICES=3;
const CARTOUCHEUR_PEAK=.28;
const STAGE_ACCENT_RETRY_MS=60000;

function lobbyInstrumental(context) {
 const beats=[48,55,59,64,45,52,55,60,50,57,60,65,43,50,53,59];
 const beat=.55;
 const sampleRate=context.sampleRate;
 const buffer=context.createBuffer(1,Math.round(beats.length*beat*sampleRate),sampleRate);
 const samples=buffer.getChannelData(0);
 beats.forEach((note,index)=>{
  const frequency=440*2**((note-69)/12);
  const start=Math.round(index*beat*sampleRate);
  const duration=Math.round(beat*sampleRate);
  for(let offset=0;offset<duration&&start+offset<samples.length;offset++){
   const seconds=offset/sampleRate;
   const angle=2*Math.PI*frequency*seconds;
   const envelope=Math.min(1,seconds/.045,(beat-seconds)/.08)*Math.exp(-3*seconds);
   samples[start+offset]=envelope*(.7*Math.sin(angle)+.2*Math.sin(2*angle)+.06*Math.sin(4*angle));
  }
 });
 return buffer;
}

async function fetchExcerpt(url,signal){
 const full=/^\/api\/music\/karaoke\/[a-f0-9]{48}$/.test(url);
 if(!full&&!/^\/api\/music\/(?:preview\/\d{1,20}|local\/[a-f0-9]{32}(?:\/\d{1,3})?)$/.test(url))throw Error('Source audio invalide');
 const response=await fetch(url,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
 if(!response.ok||!response.body)throw Error('Cet extrait ne peut pas être chargé. Choisissez un autre titre.');
 return readBoundedAudio(response,(full?24:8)*1024*1024,'Extrait trop volumineux');
}

async function readBoundedAudio(response,maxBytes,message){
 if(!response.body)throw Error('Fichier audio vide.');
 const reader=response.body.getReader(),chunks=[];
 let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>maxBytes)throw Error(message);
   chunks.push(value);
  }
 }finally{await reader.cancel().catch(()=>{});}
 if(!size)throw Error('Extrait vide.');
 const bytes=new Uint8Array(size);
 let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return bytes.buffer;
}

function analyseExcerpt(buffer) {
 const blockSize=Math.max(1,Math.round(buffer.sampleRate*.025));
 let peak=0,totalPower=0,activeSamples=0,firstAudible=Infinity;
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
  const samples=buffer.getChannelData(channel);
  for(let start=0;start<samples.length;start+=blockSize){
   const end=Math.min(samples.length,start+blockSize);
   let power=0;
   for(let index=start;index<end;index++){
    const sample=samples[index];
    peak=Math.max(peak,Math.abs(sample));
    power+=sample*sample;
   }
   const count=end-start;
   if(power/count<.003**2)continue;
   firstAudible=Math.min(firstAudible,start);
   totalPower+=power;
   activeSamples+=count;
  }
 }
 if(!activeSamples||!Number.isFinite(peak))throw Error('Cet extrait ne contient pas de son audible.');
 const rms=Math.sqrt(totalPower/activeSamples);
 return {duration:buffer.duration,leadingSilence:firstAudible/buffer.sampleRate,
  gain:Math.min(.95/peak,Math.max(.5,Math.min(1.6,.13/rms)))};
}

export class SoundDesk {
 constructor(){this.ctx=null;this.source=null;this.buffer=null;this.offset=0;this.started=0;this.rate=1;this.muted=false;this.master=.75;this.ambience=.5;this.effects=.7;this.id=null;this.generation=0;this.excerptAnalysis=null;this.effectQueue=new EffectQueue();}
 // A single Web Audio destination carries excerpts, ambience and jingles.
 configureOutput(preference){this.outputPreference=typeof preference?.id==='string'?preference:null;this.outputApplied=false;this.outputError='';}
 watchContext(ctx){
  if(this.watchedContext===ctx)return;
  this.watchedContext=ctx;
  ctx.addEventListener?.('statechange',()=>{
   if(this.ctx!==ctx||ctx.state==='running')return;
   // Cancel audible leftovers; playback can resume from the server clock.
   this.pause();this.stopCartoucheur();this.setLobbyAmbience(false);
  });
 }
 async unlock(){
  if(!this.ctx||this.ctx.state==='closed'){
   if(this.ctx){this.pause();this.lobbyVoice=null;this.outputLimiter=null;this.outputApplied=false;}
   this.ctx=new AudioContext();
  }
  this.watchContext(this.ctx);
  if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')await this.ctx.resume();
  if(this.outputPreference&&!this.outputApplied){
   this.outputApplied=true;
   try{await this.applyOutput(this.outputPreference.id);}
   catch(error){this.outputError=error.message;}
  }
 }
 async prepareStageAccents(){
  if(!this.ctx)return;
  if(this.stageAccentLoading)return this.stageAccentLoading;
  this.stageAccents??=new Map();
  const files=STAGE_ACCENT_FILES.filter(file=>!this.stageAccents.has(file));
  if(!files.length||Date.now()<(this.stageAccentRetryAt||0))return;
  this.stageAccentRetryAt=Date.now()+STAGE_ACCENT_RETRY_MS;
  const ctx=this.ctx;
  const fetchNext=async()=>{while(files.length){const file=files.shift();
   try{
    const response=await fetch('/cartoucheur-audio/'+file,{signal:AbortSignal.timeout(6000)});
    if(response.ok)this.stageAccents.set(file,await ctx.decodeAudioData(await response.arrayBuffer()));
   }catch{/* The existing cue still plays when an accent is unavailable. */}
  }};
  this.stageAccentLoading=Promise.all([fetchNext(),fetchNext()]).finally(()=>{this.stageAccentLoading=null;});
  return this.stageAccentLoading;
 }
 destination(){
  // A shared limiter protects the physical output when excerpts, ambience
  // and effects peak together. Individual category gains remain independent.
  if(!this.ctx.createDynamicsCompressor)return this.ctx.destination;
  if(!this.outputLimiter){
   const limiter=this.ctx.createDynamicsCompressor();
   limiter.threshold.value=-3;limiter.knee.value=3;limiter.ratio.value=12;
   limiter.attack.value=.003;limiter.release.value=.12;
   limiter.connect(this.ctx.destination);this.outputLimiter=limiter;
  }
  return this.outputLimiter;
 }
 async applyOutput(id){
  if(typeof this.ctx?.setSinkId!=='function'){
   if(id==='')return;
   throw Error('Choisissez la sortie audio dans les paramètres de son de votre appareil.');
  }
  await this.ctx.setSinkId(id);
 }
 async selectOutput(id,label){
  await this.unlock();
  await this.applyOutput(id);
  this.outputPreference={id,label};
  this.outputApplied=true;
  this.outputError='';
 }
 async testOutput(){
  await this.unlock();
  const ctx=this.ctx,osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
  osc.frequency.value=660;gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(.12,now+.03);
  gain.gain.linearRampToValueAtTime(0,now+.45);
  osc.connect(gain);gain.connect(this.destination());
  osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(now);osc.stop(now+.46);
 }
 setLevel(channel,value){
  if(!Number.isFinite(value))return;
  const level=Math.max(0,Math.min(1,value));
  if(channel==='excerpt'){
   this.master=level;
   if(this.excerptGain)this.excerptGain.gain.value=level*(this.excerptAnalysis?.gain??1);
  }else if(channel==='ambience'){
   this.ambience=level;
   const gain=this.lobbyVoice?.gain.gain;
   if(gain){gain.cancelScheduledValues(this.ctx.currentTime);gain.value=level*.14;}
  }else if(channel==='effects'){
   this.effects=level;
   if(this.effectGain)this.effectGain.gain.value=level;
  }
 }
 duckAmbience(){
  const gain=this.lobbyVoice?.gain.gain;
  if(!gain)return;
  const now=this.ctx.currentTime;
  gain.cancelAndHoldAtTime(now);
  gain.linearRampToValueAtTime(this.ambience*.045,now+.08);
  gain.linearRampToValueAtTime(this.ambience*.045,now+.75);
  gain.linearRampToValueAtTime(this.ambience*.14,now+1.15);
 }
 setLobbyAmbience(active){
  if(!active){
   if(!this.lobbyVoice)return;
   const {source,gain}=this.lobbyVoice;
   const now=this.ctx.currentTime;
   if(this.ctx.state==='closed'){try{source.disconnect();gain.disconnect();}catch{}}
   else{gain.gain.cancelAndHoldAtTime(now);gain.gain.linearRampToValueAtTime(0,now+.12);try{source.stop(now+.12);}catch{}}
   this.lobbyVoice=null;
   return;
  }
  if(this.ctx?.state!=='running'||this.lobbyVoice)return;
  const source=this.ctx.createBufferSource();
  const gain=this.ctx.createGain();
  source.buffer=this.lobbyBuffer??=lobbyInstrumental(this.ctx);
  source.loop=true;
  gain.gain.setValueAtTime(0,this.ctx.currentTime);
  gain.gain.linearRampToValueAtTime(this.ambience*.14,this.ctx.currentTime+.35);
  source.connect(gain);
  gain.connect(this.destination());
  source.onended=()=>{source.disconnect();gain.disconnect();};
  source.start();
  this.lobbyVoice={source,gain};
 }
 prefetch(url){
  if(!url){this.clearPrefetch();return;}
  if(this.nextExcerpt?.url===url||this.loadingUrl===url)return;
  this.clearPrefetch();
  const controller=new AbortController();
  this.nextExcerpt={url,controller,bytes:fetchExcerpt(url,controller.signal).catch(()=>null)};
 }
 clearPrefetch(){this.nextExcerpt?.controller.abort();this.nextExcerpt=null;}
 resetExcerpt(){
  this.generation++;this.loadController?.abort();this.loadingUrl=null;this.clearPrefetch();
  this.stop();this.id=null;this.buffer=null;this.excerptAnalysis=null;
 }
 async decodeExcerpt(bytes){
  this.ctx??=new AudioContext();
  let buffer;
  try{buffer=await this.ctx.decodeAudioData(bytes);}
  catch{throw Error('Le fichier de cet extrait est illisible.');}
  return {buffer,analysis:analyseExcerpt(buffer)};
 }
 async checkExcerpt(url,signal){return (await this.decodeExcerpt(await fetchExcerpt(url,signal))).analysis;}
 async load(q,blob,effect){const generation=++this.generation;this.loadController?.abort();const controller=this.loadController=new AbortController();this.loadingUrl=q.audioUrl;try{await this.unlock();if(generation!==this.generation)return;this.stop();this.buffer=null;this.excerptAnalysis=null;this.id=q.id;this.offset=0;this.full=/^\/api\/music\/karaoke\//.test(q.audioUrl||'');this.fullStart=this.full?Math.max(0,Number(q.fullStart)||0):0;this.rate=effect==='fast'?1.35:effect==='slow'?.7:effect==='chipmunk'?1.8:1;
  if(q.audioUrl){
   const prepared=this.nextExcerpt;
   if(prepared?.url===q.audioUrl){
    this.nextExcerpt=null;
    controller.signal.addEventListener('abort',()=>prepared.controller.abort(),{once:true});
   }else this.clearPrefetch();
   const bytes=await (prepared?.url===q.audioUrl?prepared.bytes:null)||await fetchExcerpt(q.audioUrl,controller.signal);
   if(generation!==this.generation)return;
   const {buffer,analysis}=this.full?{buffer:await this.ctx.decodeAudioData(bytes),analysis:{gain:1}}:await this.decodeExcerpt(bytes);
   if(generation!==this.generation)return;
   this.buffer=buffer;
   this.excerptAnalysis=analysis;
  }
  else if(blob){const decoded=await this.ctx.decodeAudioData(await blob.arrayBuffer());if(generation!==this.generation)return;this.buffer=decoded;}
  else if(q.notes){const sr=this.ctx.sampleRate,duration=q.notes.reduce((a,n)=>a+n[1],0)+.3;const b=this.ctx.createBuffer(1,Math.ceil(sr*duration),sr),d=b.getChannelData(0);let at=0;for(const [note,len] of q.notes){const hz=440*2**((note-69)/12);for(let i=0;i<len*sr;i++){const t=i/sr,e=Math.min(1,t/.012)*Math.exp(-t*3)*Math.min(1,(len-t)/.04);d[Math.floor(at*sr)+i]=Math.sin(2*Math.PI*hz*t)*e*.5+Math.sin(4*Math.PI*hz*t)*e*.1;}at+=len;}this.buffer=b;}
  else{this.buffer=null;return;}
  if(effect==='reverse'){const b=this.ctx.createBuffer(this.buffer.numberOfChannels,this.buffer.length,this.buffer.sampleRate);for(let c=0;c<b.numberOfChannels;c++)b.copyToChannel(this.buffer.getChannelData(c).slice().reverse(),c);this.buffer=b;}
  }catch(error){if(generation===this.generation)throw error;}finally{if(generation===this.generation)this.loadingUrl=null;}
 }
 // Read the decoded excerpt envelope without connecting another audio node or changing playback.
 visualEnergy(){
  if(!this.source||!this.buffer||!this.ctx||!this.buffer.length)return 0;
  const sampleRate=this.buffer.sampleRate,duration=this.buffer.duration;
  const position=((this.fullStart||0)+this.offset+(this.ctx.currentTime-this.started)*this.rate)%duration;
  const data=this.buffer.getChannelData(0),start=Math.max(0,Math.floor(position*sampleRate));
  let power=0,count=0;
  for(let i=0;i<Math.min(2048,data.length);i+=16){const sample=data[(start+i)%data.length];power+=sample*sample;count++;}
  return Math.min(1,Math.sqrt(power/Math.max(1,count))*3.4);
 }
 play(limit=Infinity,elapsed){
  this.stopOpening();
  if(!this.buffer||this.source||limit<=0||this.ctx?.state&&this.ctx.state!=='running')return;
  if(Number.isFinite(elapsed))this.offset=Math.max(0,elapsed)*this.rate;
  this.setLobbyAmbience(false);
  const s=this.ctx.createBufferSource(),g=this.ctx.createGain();
  s.buffer=this.buffer;s.loop=!this.full;s.playbackRate.value=this.rate;
  g.gain.value=this.master*(this.excerptAnalysis?.gain??1);s.connect(g);g.connect(this.destination());
  const position=this.full?this.fullStart+this.offset:this.offset%this.buffer.duration;
  if(position>=this.buffer.duration){s.disconnect();g.disconnect();return;}
  s.start(0,position);
  if(Number.isFinite(limit)){s.stop(this.ctx.currentTime+limit+(this.full?1.5:0));if(this.full)this.fullDeadline=this.ctx.currentTime+limit+1.5;}else this.fullDeadline=null;
  this.started=this.ctx.currentTime;this.source=s;this.excerptGain=g;
  s.onended=()=>{
   if(this.source!==s)return;
   this.offset+=Math.max(0,this.ctx.currentTime-this.started)*this.rate;
   this.source=null;this.excerptGain=null;s.disconnect();g.disconnect?.();
  };
 }
 extendFull(seconds){
  if(!this.full||!this.source||!Number.isFinite(seconds)||seconds<=0)return;
  const deadline=this.ctx.currentTime+seconds+.35;
  if(!this.fullDeadline||Math.abs(deadline-this.fullDeadline)>.1){this.source.stop(deadline);this.fullDeadline=deadline;}
 }
 pause(){if(this.source){
  const source=this.source,gain=this.excerptGain;
  this.offset+=Math.max(0,this.ctx.currentTime-this.started)*this.rate;
  this.source=null;this.excerptGain=null;
  try{source.stop();}catch{}source.disconnect();gain?.disconnect?.();
 }}
 stop(){this.pause();this.offset=0;}
 jingle(type,{preview=false}={}){
  if((this.muted&&!preview)||!this.ctx||this.ctx.state&&this.ctx.state!=='running')return;
  if(type!=='wheel-tick'){const now=this.ctx.currentTime;if(this.lastCue?.type===type&&now-this.lastCue.time<.12)return;this.lastCue={type,time:now};}
  this.duckAmbience();
  if(!this.effectGain){
   this.effectGain=this.ctx.createGain();
   this.effectGain.gain.value=this.effects;
   this.effectGain.connect(this.destination());
  }
  const opening=/^world:(blind|bingo|timeline|covers|coversQuiz|chain|survival):intro$/.exec(type);
  if(opening){void this.playOpening(opening[1],type);return;}
  if(type!=='arrival')this.stopOpening();
  const audience=stageAudience(type),buffered=this.stageAccents?.get(STAGE_AUDIENCE_FILE);
  if(audience&&buffered&&this.ctx.state==='running'){
   this.stopAudience();
   const crowd=this.ctx.createBufferSource(),gain=this.ctx.createGain();
   crowd.buffer=buffered;
   gain.gain.value=audience.level*(this.source ? .45 : 1);
   crowd.connect(gain);gain.connect(this.effectGain);
   this.audienceSource=crowd;
   crowd.onended=()=>{
    if(this.audienceSource===crowd)this.audienceSource=null;
    crowd.disconnect();gain.disconnect();
   };
   crowd.start(this.ctx.currentTime+audience.delay);
   if(type==='applause')return;
  }
  const layers=broadcastLayers(type);
  const ready=layers.length&&layers.every(([,name])=>this.stageAccents?.has(effectFile(name)));
  const start=this.ctx.currentTime;
  const playLayer=(file,level,offset,rate=1)=>{
   const buffer=this.stageAccents?.get(file);
   if(!buffer)return;
   const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
   source.buffer=buffer;
   if(rate!==1)source.playbackRate.value=rate;
   gain.gain.value=level*(this.source?.buffer ? .55 : 1);
   source.connect(gain);gain.connect(this.effectGain);
   source.onended=()=>{source.disconnect();gain.disconnect();};
   source.start(start+offset);
  };
  if(ready){
   for(const [offset,name,level,rate] of layers)playLayer(effectFile(name),level,offset,rate);
   if(type.startsWith('alpine-'))return;
  }else playShowCue(this.ctx,type,this.effectGain);
  const accent=stageAccent(type);
  if(accent&&this.ctx.state==='running')playLayer(...accent);
 }
 stopAudience(){
  try{this.audienceSource?.stop();}catch{}
  this.audienceSource=null;
 }
 stopOpening(){
  const opening=this.opening;
  if(!opening)return;
  this.opening=null;
  opening.request.abort();
  if(opening.node){try{opening.node.stop();}catch{}}
 }
 async playOpening(id,type){
  this.stopOpening();
  if(this.source)return;
  const ctx=this.ctx,bus=this.effectGain,request=new AbortController();
  const opening=this.opening={request};
  const timer=setTimeout(()=>request.abort(),1400);
  try{
   const response=await fetch('/lab/'+id+'.ogg',{signal:request.signal});
   if(!response.ok)throw Error('Ouverture indisponible');
   const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
   if(this.opening!==opening||this.source||ctx.state!=='running'||this.muted)return;
   const node=opening.node=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime;
   node.buffer=buffer;
   gain.gain.setValueAtTime(.73,now);
   gain.gain.setValueAtTime(.73,now+2.6);
   gain.gain.linearRampToValueAtTime(0,now+3.4);
   node.connect(gain);gain.connect(bus);
   node.onended=()=>{
    if(this.opening===opening)this.opening=null;
    node.disconnect();gain.disconnect();
   };
   node.start(now,0,3.4);
  }catch{
   if(this.opening===opening&&!this.source&&!this.muted&&ctx.state==='running')playShowCue(ctx,type,bus);
  }finally{
   clearTimeout(timer);
   if(this.opening===opening&&!opening.node)this.opening=null;
  }
 }
 stopCartoucheur(){
  this.stopOpening();
  this.stopAudience();
  this.cartoucheurRoute?.abort();
  this.cartoucheurRoute=null;this.lastCue=null;
  for(const source of this.cartoucheurSources||[]){try{source.stop();}catch{}}
  this.cartoucheurSources?.clear();
  // Scheduled jingles may outlive the route that started them.
  this.effectGain?.disconnect();
  this.effectGain=null;
 }
 async playAsset(url){
  if(this.muted)return;
  this.cartoucheurRoute??=new AbortController();
  const route=this.cartoucheurRoute.signal;
  return this.effectQueue.run(()=>this.playAssetNow(url,route),route);
 }
 async playAssetNow(url,route){
  let buffer;
  try{
   await this.unlock();
   if(route.aborted||this.muted||this.ctx.state!=='running')return;
   const response=await fetch(url,{cache:'no-store',signal:AbortSignal.any([route,AbortSignal.timeout(15000)])});
   if(!response.ok)throw Error('Ce son personnalisé est indisponible.');
   const bytes=await readBoundedAudio(response,10*1024*1024,'Ce son dépasse 10 Mo.');
   if(route.aborted)return;
   try{buffer=await this.ctx.decodeAudioData(bytes);}
   catch{throw Error('Ce son est illisible. Essayez un fichier MP3, WAV ou OGG valide.');}
  }catch(error){
   if(route.aborted)return;
   throw error;
  }
  if(route.aborted||this.muted||this.ctx.state!=='running')return;
  this.duckAmbience();
  if(!this.effectGain){
   this.effectGain=this.ctx.createGain();
   this.effectGain.gain.value=this.effects;
   this.effectGain.connect(this.destination());
  }
  this.cartoucheurSources??=new Set();
  if(this.cartoucheurSources.size>=CARTOUCHEUR_VOICES){
   const oldest=this.cartoucheurSources.values().next().value;
   this.cartoucheurSources.delete(oldest);
   oldest.stop();
  }
  let peak=0;
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
   const samples=buffer.getChannelData(channel);
   for(let index=0;index<samples.length;index++)peak=Math.max(peak,Math.abs(samples[index]));
  }
  const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
  source.buffer=buffer;
  gain.gain.value=peak>CARTOUCHEUR_PEAK?CARTOUCHEUR_PEAK/peak:1;
  source.connect(gain);gain.connect(this.effectGain);
  this.cartoucheurSources.add(source);
  source.onended=()=>{this.cartoucheurSources.delete(source);source.disconnect();gain.disconnect();};
  source.start();
 }
}
export {mediaDB,storeBlob,getBlob} from './media-store.js';
