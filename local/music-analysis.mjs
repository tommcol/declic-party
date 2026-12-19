// Portable local analysis. No external API or neural model required.
import {createHash,randomBytes} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,mkdir,writeFile,rename,stat} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {normalizeStructure,attachStructure} from './music-structure.mjs';
import {buildDetail,validateDetail,mergeDetail,normalizeClip,normalizeSection,clipKey,acousticFingerprint,audioQuality} from './music-detail.mjs';
const run=promisify(execFile),RATE=8000,MAX_SECONDS=900;
export const ANALYSIS_VERSION=1;
export async function fileFingerprint(path){
 const hash=createHash('sha256');
 for await(const chunk of createReadStream(path))hash.update(chunk);
 return hash.digest('hex');
}
const round=n=>Math.round(n*1000)/1000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const reviewLabels=new Set(['unknown','intro','verse','chorus','bridge','outro','instrumental','solo','break','pre-chorus']);
export function normalizeReview(raw){
 if(!raw||!['auto','easy','medium','hard'].includes(raw.difficulty)||!['auto',...reviewLabels].includes(raw.section)||typeof raw.titleRisk!=='boolean')return null;
 return {section:raw.section,difficulty:raw.difficulty,titleRisk:raw.titleRisk};
}
function applyReview(c){const review=c.review;if(!review)return c;return {...c,...(review.section!=='auto'?{section:review.section}:{}),...(review.difficulty!=='auto'?{difficulty:review.difficulty}:{})};}
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const n=Math.sqrt(dot(a,a))||1;return a.map(v=>v/n);};
// One chroma vector per second, derived from a bank of musical frequencies.
// This is a lightweight similarity heuristic, not a chorus/verse classifier.
export function audioFrames(pcm){
 const frames=[],sampleCount=Math.floor(pcm.length/2);
 const coeff=Array.from({length:48},(_,i)=>2*Math.cos(2*Math.PI*440*2**((i+36-69)/12)/RATE));
 for(let start=0;start+RATE<=sampleCount;start+=RATE){
  let energy=0;
  for(let i=0;i<RATE;i+=4){const x=pcm.readInt16LE(2*(start+i))/32768;energy+=x*x;}
  const chroma=Array(12).fill(0);
  for(const offset of [0,3500]){
   const window=Array.from({length:1024},(_,i)=>pcm.readInt16LE(2*(start+offset+i))/32768*(.5-.5*Math.cos(2*Math.PI*i/1023)));
   for(let k=0;k<coeff.length;k++){
    let a=0,b=0;for(const x of window){const c=x+coeff[k]*a-b;b=a;a=c;}
    chroma[k%12]+=Math.sqrt(Math.max(0,a*a+b*b-coeff[k]*a*b));
   }
  }
  frames.push({energy:Math.sqrt(energy/(RATE/4)),chroma:norm(chroma)});
 }
 return frames;
}
export function extractCandidates(frames){
 const seconds=frames.length;
 if(!seconds)return [];
 const width=Math.min(30,seconds),step=seconds>180?15:10;
 const windows=[];
 for(let start=0;start+width<=seconds;start+=step)windows.push(start);
 if(windows.at(-1)!==seconds-width)windows.push(seconds-width);
 const peak=Math.max(...frames.map(f=>f.energy),.001),floor=Math.max(.006,peak*.07);
 const candidates=windows.map(start=>{
  const portion=frames.slice(start,start+width),activity=portion.filter(f=>f.energy>=floor).length/width;
  const energy=portion.reduce((s,f)=>s+f.energy,0)/width/peak;
  const signature=norm(Array.from({length:12},(_,k)=>portion.reduce((s,f)=>s+f.chroma[k]*f.energy,0)));
  return {start,duration:width,activity,energy,signature};
 }).filter(x=>x.activity>=.65);
 for(const a of candidates){
  a.repetition=0;
  for(const b of candidates){
   if(Math.abs(a.start-b.start)<width)continue;
   // Compare aligned chroma sequences, not only average pitch class.
   let sim=0;for(let i=0;i<width;i++)sim+=dot(frames[a.start+i].chroma,frames[b.start+i].chroma);
   a.repetition=Math.max(a.repetition,sim/width);
  }
 }
 const groups=[];
 return candidates.map(c=>{
  const match=groups.find(g=>{
   if(Math.abs(g.start-c.start)<width*.5)return true;
   let sim=0;for(let i=0;i<width;i++)sim+=dot(frames[g.start+i].chroma,frames[c.start+i].chroma);
   return sim/width>.94;
  });
  const group=match?match.group:groups.length;
  if(!match)groups.push({...c,group});
  return {start:c.start,duration:c.duration,group,energy:round(c.energy),activity:round(c.activity),repetition:round(c.repetition),
   difficulty:c.repetition>=.88&&c.energy>=.3?'easy':c.repetition<.65?'hard':'medium'};
 });
}
// Track-level descriptors, calculated from the same decoded PCM as the excerpt
// analysis. Tempo is only an estimate: ambiguous pulse or silence returns null.
export function estimatePulse(envelope){
 const step=.02;
 if(envelope.length<500)return {bpm:null,confidence:0};
 const onset=envelope.map((v,i)=>i?Math.max(0,Math.log1p(v*100)-Math.log1p(envelope[i-1]*100)):0);
 const mean=onset.reduce((s,v)=>s+v,0)/onset.length;
 const centered=onset.map(v=>v-mean);
 const variance=centered.reduce((s,v)=>s+v*v,0);
 if(variance<.01)return {bpm:null,confidence:0};
 const scores=[];
 for(let lag=14;lag<=76;lag++){
  let ab=0,aa=0,bb=0;
  for(let i=lag;i<centered.length;i++){const x=centered[i],y=centered[i-lag];ab+=x*y;aa+=x*x;bb+=y*y;}
  scores[lag]=aa&&bb?ab/Math.sqrt(aa*bb):0;
 }
 const peaks=[];
 for(let lag=15;lag<=75;lag++)if(scores[lag]>=scores[lag-1]&&scores[lag]>=scores[lag+1]&&scores[lag]>=.25)peaks.push(lag);
 if(!peaks.length)return {bpm:null,confidence:0};
 const max=Math.max(...peaks.map(lag=>scores[lag]));
 // Resolve similarly strong half/double pulses toward the shorter period,
 // while refusing similarly strong unrelated rhythmic interpretations.
 const strong=peaks.filter(lag=>scores[lag]>=max*.92);
 const best=strong[0];
 if(strong.some(lag=>Math.abs(lag/best-Math.round(lag/best))>.08))return {bpm:null,confidence:0};
 const a=scores[best-1],b=scores[best],c=scores[best+1];
 const delta=a-2*b+c?clamp(.5*(a-c)/(a-2*b+c),-.5,.5):0;
 return {bpm:Math.round(60/(step*(best+delta))*10)/10,confidence:round(clamp(b,0,1))};
}
export function audioProfile(pcm,frames,candidates){
 const envelope=[],size=RATE/50,count=Math.floor(pcm.length/2);
 let total=0,clipped=0;
 for(let start=0;start+size<=count;start+=size){
  let sum=0;
  for(let i=start;i<start+size;i++){const value=pcm.readInt16LE(i*2)/32768;sum+=value*value;if(Math.abs(value)>=.999)clipped++;}
  total+=sum;envelope.push(Math.sqrt(sum/size));
 }
 const sorted=[...envelope].sort((a,b)=>a-b),quantile=q=>sorted[Math.floor((sorted.length-1)*q)]||0;
 const db=v=>20*Math.log10(Math.max(v,.00001));
 const active=envelope.filter(v=>v>=.006).length/Math.max(1,envelope.length);
 const pulse=estimatePulse(envelope);
 const chroma=norm(Array.from({length:12},(_,k)=>frames.reduce((s,f)=>s+f.energy*f.chroma[k],0))).map(round);
 return {version:1,bpm:pulse.bpm,tempoConfidence:pulse.confidence,rmsDb:round(db(Math.sqrt(total/Math.max(1,envelope.length*size)))),dynamicDb:round(db(quantile(.95))-db(quantile(.10))),activity:round(active),clipped:round(clipped/Math.max(1,envelope.length*size)),repetition:round(candidates.reduce((s,c)=>s+c.repetition,0)/Math.max(1,candidates.length)),chroma};
}
export function validateAudioProfile(p){
 if(!p||p.version!==1||p.bpm!==null&&(!Number.isFinite(p.bpm)||p.bpm<39||p.bpm>210)||!Number.isFinite(p.rmsDb)||p.rmsDb<-100||p.rmsDb>0||!Number.isFinite(p.dynamicDb)||p.dynamicDb<0||p.dynamicDb>100||['activity','clipped','repetition','tempoConfidence'].some(k=>!Number.isFinite(p[k])||p[k]<0||p[k]>1)||!Array.isArray(p.chroma)||p.chroma.length!==12||p.chroma.some(v=>!Number.isFinite(v)||v<0||v>1))return null;
 return {version:1,bpm:p.bpm,tempoConfidence:p.tempoConfidence,rmsDb:p.rmsDb,dynamicDb:p.dynamicDb,activity:p.activity,clipped:p.clipped,repetition:p.repetition,chroma:[...p.chroma]};
}
// Descriptive similarity, not recognition or genre classification.
export function acousticDistance(a,b){
 if(!a||!b)return null;
 const terms=[[.15,Math.min(1,Math.abs(a.rmsDb-b.rmsDb)/24)],[.15,Math.min(1,Math.abs(a.dynamicDb-b.dynamicDb)/36)],[.15,Math.abs(a.activity-b.activity)],[.20,Math.abs(a.repetition-b.repetition)],[.15,1-clamp(dot(norm(a.chroma),norm(b.chroma)),0,1)]];
 if(a.bpm!==null&&b.bpm!==null)terms.push([.20,Math.min(1,Math.abs(Math.log2(a.bpm/b.bpm)))]);
 return terms.reduce((s,[weight,value])=>s+weight*value,0)/terms.reduce((s,[weight])=>s+weight,0);
}
export async function analyzeFile(path,fingerprint,{fpcalcBinary='fpcalc',signal}={}){
 signal?.throwIfAborted();
 const before=await stat(path);
 const hash=fingerprint||await fileFingerprint(path);
 const {stdout}=await run('ffmpeg',['-nostdin','-v','error','-i',path,'-t',String(MAX_SECONDS+1),'-vn','-ac','1','-ar',String(RATE),'-f','s16le','pipe:1'],{encoding:'buffer',timeout:120000,maxBuffer:RATE*2*(MAX_SECONDS+2),signal});
 if(stdout.length>RATE*2*MAX_SECONDS)throw Error('MP3 de plus de 15 minutes : analyse non prise en charge.');
 signal?.throwIfAborted();
 const frames=audioFrames(stdout);
 const detail={...buildDetail(frames),acousticFingerprint:await acousticFingerprint(path,fpcalcBinary,signal),quality:await audioQuality(path,signal)};
 signal?.throwIfAborted();
 const after=await stat(path);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('Fichier modifié pendant l’analyse.');
 const candidates=extractCandidates(frames);
 if(!candidates.length)throw Error('Aucun passage sonore exploitable.');
 return {fingerprint:hash,version:ANALYSIS_VERSION,engine:'ffmpeg-chroma-v1',duration:frames.length,candidates,profile:audioProfile(stdout,frames,candidates),detail};
}
export function validateAnalysis(row){
 if(!row||!/^[a-f0-9]{64}$/.test(row.fingerprint)||row.version!==ANALYSIS_VERSION||row.engine!=='ffmpeg-chroma-v1'||!Number.isInteger(row.duration)||row.duration<1||row.duration>MAX_SECONDS||!Array.isArray(row.candidates)||!row.candidates.length||row.candidates.length>100)return null;
 const seen=new Set(),candidates=[];
 for(const c of row.candidates){
  if(!c||!Number.isInteger(c.start)||c.start<0||!Number.isInteger(c.duration)||c.duration<1||c.duration>30||c.start+c.duration>row.duration||seen.has(c.start)||!Number.isInteger(c.group)||c.group<0||c.group>100||!['easy','medium','hard'].includes(c.difficulty)||['energy','activity','repetition'].some(k=>!Number.isFinite(c[k])||c[k]<0||c[k]>1.001))return null;
  const review=c.review===undefined?undefined:normalizeReview(c.review);
  if(c.review!==undefined&&!review)return null;
  seen.add(c.start);candidates.push({start:c.start,duration:c.duration,group:c.group,energy:c.energy,activity:c.activity,repetition:c.repetition,difficulty:c.difficulty,...(review?{review}:{})});
 }
 let base={fingerprint:row.fingerprint,version:row.version,engine:row.engine,duration:row.duration,candidates};
 if(row.detail!==undefined){const detail=validateDetail(row.detail,row.duration);if(!detail)return null;base.detail=detail;}
 if(row.profile!==undefined){const profile=validateAudioProfile(row.profile);if(!profile)return null;base.profile=profile;}
 if(row.structure!==undefined){try{if(row.structure?.source!=='all-in-one')return null;base=attachStructure(base,normalizeStructure(row.structure,row.duration));}catch{return null;}}
 return {...base,candidates:base.candidates.map(applyReview)};
}
export async function openAnalysisStore(path){
 let rows=new Map();
 try{const data=JSON.parse(await readFile(path,'utf8'));for(const raw of data.tracks||[]){const row=validateAnalysis(raw);if(!row)throw Error('Analyse enregistrée invalide.');rows.set(row.fingerprint,row);}}catch(e){if(e.code!=='ENOENT')throw e;}
 let tail=Promise.resolve();
 function merge(bundle){
  if(bundle?.format!=='declic-music-analysis'||bundle.version!==ANALYSIS_VERSION||!Array.isArray(bundle.tracks)||bundle.tracks.length>50000)throw Error('Format d’analyse non compatible.');
  const validated=bundle.tracks.map(validateAnalysis);
  if(validated.some(r=>!r))throw Error('Analyse invalide : aucun fichier importé.');
  const task=tail.then(async()=>{
   const next=new Map(rows);
   for(const row of validated){
    const old=next.get(row.fingerprint);
    // Do not replace a richer analysis or local manual corrections with a basic import.
    let candidate=old?.structure&&!row.structure?old:row;
    if(old?.detail||row.detail)candidate={...candidate,detail:mergeDetail(old?.detail,row.detail)};
    if(row.profile||old?.profile)candidate={...candidate,profile:row.profile||old.profile};
    const reviews=new Map((old?.candidates||[]).filter(c=>c.review).map(c=>[c.start,c.review]));
    candidate={...candidate,candidates:candidate.candidates.map(c=>reviews.has(c.start)?{...c,review:reviews.get(c.start)}:c)};
    for(const c of old?.candidates||[])if(c.review&&!candidate.candidates.some(x=>x.start===c.start)&&c.start+c.duration<=candidate.duration&&candidate.candidates.length<100)candidate.candidates.push(c);
    const verified=validateAnalysis(candidate);if(!verified)throw Error('Fusion incompatible : aucune analyse écrasée.');next.set(row.fingerprint,verified);
   }
   if(next.size>50000)throw Error('Limite de 50 000 analyses atteinte.');
   await mkdir(dirname(path),{recursive:true});
   const temp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
   await writeFile(temp,JSON.stringify({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...next.values()]}),{mode:0o600});
   await rename(temp,path);rows=next;
   return {imported:validated.length,total:rows.size};
  });
  tail=task.catch(()=>{});return task;
 }
 async function review(fingerprint,start,value){
  const correction=normalizeReview(value);
  if(!correction)throw Error('Correction invalide.');
  const task=tail.then(async()=>{
   const row=rows.get(fingerprint);
   if(!row||!row.candidates.some(c=>c.start===start))throw Error('Extrait inconnu.');
   const next=new Map(rows);
   const candidates=row.candidates.map(c=>c.start===start?{...c,review:correction}:{...c});
   // A previous manual difficulty must not become the acoustic estimate when set back to Auto.
   for(const c of candidates)if(c.review){
    c.difficulty=c.repetition>=.88&&c.energy>=.3?'easy':c.repetition<.65?'hard':'medium';
   }
   next.set(fingerprint,validateAnalysis({...row,candidates}));
   await mkdir(dirname(path),{recursive:true});
   const temp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
   await writeFile(temp,JSON.stringify({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...next.values()]}),{mode:0o600});
   await rename(temp,path);rows=next;
   return {ok:true};
  });
  tail=task.catch(()=>{});return task;
 }
 async function editClip(fingerprint,raw,decision){
  if(!['manual','rejected','remove'].includes(decision))throw Error('Décision inconnue.');
  const task=tail.then(async()=>{
   const row=rows.get(fingerprint),clip=normalizeClip(raw,row?.duration);
   if(!row?.detail||!clip)throw Error('Extrait invalide ou analyse à actualiser.');
   const detail={...row.detail};
   for(const key of ['manual','rejected'])detail[key]=detail[key].filter(c=>clipKey(c)!==clipKey(clip));
   if(decision!=='remove'){if(detail[decision].length>=100)throw Error('Limite de 100 corrections.');detail[decision].push(clip);}
   const next=new Map(rows);next.set(fingerprint,validateAnalysis({...row,detail}));
   await mkdir(dirname(path),{recursive:true});
   const temp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
   await writeFile(temp,JSON.stringify({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...next.values()]}),{mode:0o600});
   await rename(temp,path);rows=next;return {ok:true};
  });
  tail=task.catch(()=>{});return task;
 }
 async function editSection(fingerprint,raw,decision){
  if(!['save','remove'].includes(decision))throw Error('Décision inconnue.');
  const task=tail.then(async()=>{
   const row=rows.get(fingerprint),section=normalizeSection(raw,row?.duration);
   if(!row?.detail||!section)throw Error('Repère invalide.');
   const sections=(row.detail.sections||[]).filter(s=>decision==='remove'?!(s.start===section.start&&s.end===section.end&&s.label===section.label):!(s.start<section.end&&s.end>section.start));
   if(decision==='save'){if(sections.length>=180)throw Error('Limite de 180 repères.');sections.push(section);}
   sections.sort((a,b)=>a.start-b.start);
   const detail={...row.detail,sections},next=new Map(rows);next.set(fingerprint,validateAnalysis({...row,detail}));
   await mkdir(dirname(path),{recursive:true});const temp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
   await writeFile(temp,JSON.stringify({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...next.values()]}),{mode:0o600});await rename(temp,path);rows=next;return {ok:true};
  });
  tail=task.catch(()=>{});return task;
 }
 return {editSection,editClip,get:id=>rows.get(id),export:()=>({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...rows.values()]}),merge,review};
}
// Stable choice by preference and least recent similar group. History is external.
export function sampleIndices(total,limit=50){
 if(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('Échantillon invalide.');
 const count=Math.min(total,limit);
 return Array.from({length:count},(_,i)=>Math.floor((i+.5)*total/count));
}
export function observedDifficulty(history,start,context){
 if(!context||!['title','artist','both'].includes(context.target)||!['text','qcm'].includes(context.input))return null;
 const rows=history.filter(h=>h.start===start&&h.result?.target===context.target&&h.result?.input===context.input);
 const total=rows.reduce((n,h)=>n+h.result.total,0),correct=rows.reduce((n,h)=>n+h.result.correct,0);
 if(rows.length<2||total<10)return null;
 const timed=rows.reduce((n,h)=>n+(h.result.timed||0),0),timeSum=rows.reduce((n,h)=>n+(h.result.timeSumMs||0),0);
 const responded=rows.every(h=>Number.isInteger(h.result.responded))?rows.reduce((n,h)=>n+h.result.responded,0):null;
 return {difficulty:correct/total>=.75?'easy':correct/total<=.35?'hard':'medium',rate:correct/total,total,rounds:rows.length,...(responded!==null?{responded}:{}),...(timed?{meanRecognitionMs:Math.round(timeSum/timed),timed}:{})};
}
export function chooseCandidate(analysis,history=[],difficulty='balanced',context={}){
 let candidates=analysis?.candidates||[];
 const excluded=(analysis?.detail?.sections||[]).filter(s=>['speech','crowd','applause'].includes(s.label));
 const safeAudio=candidates.filter(c=>!excluded.some(s=>s.start<c.start+c.duration&&s.end>c.start)&&!analysis?.detail?.rejected?.some(r=>r.start===c.start&&r.duration===c.duration));
 if(safeAudio.length)candidates=safeAudio;
 if(context.target==='title'||context.target==='both'){const safe=candidates.filter(c=>!c.review?.titleRisk);if(safe.length)candidates=safe;}
 if(!candidates.length)return null;
 const rank={easy:0,medium:1,hard:2},target=rank[difficulty];
 const lastGroup=c=>Math.max(-1,...history.map((h,i)=>h.group===c.group?i:-1));
 const lastExact=c=>Math.max(-1,...history.map((h,i)=>h.start===c.start?i:-1));
 const effective=c=>c.review?.difficulty&&c.review.difficulty!=='auto'?c.review.difficulty:observedDifficulty(history,c.start,context)?.difficulty||c.difficulty;
 const distance=c=>Math.abs(rank[effective(c)]-target);
 let eligible=target===undefined?candidates:candidates.filter(c=>distance(c)===Math.min(...candidates.map(distance)));
 // If all ideal passages have been used, allow an unplayed adjacent difficulty, never the opposite extreme.
 if(target!==undefined&&eligible.every(c=>lastExact(c)>=0)){
  const alternate=candidates.filter(c=>distance(c)<=1&&lastExact(c)<0);
  if(alternate.length)eligible=alternate;
 }
 return [...eligible].sort((a,b)=>lastGroup(a)-lastGroup(b)||lastExact(a)-lastExact(b)||b.activity-a.activity||a.start-b.start)[0];
}

