// Portable local analysis. No external API or neural model required.
import {createHash,randomBytes} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,mkdir,writeFile,rename,stat} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {normalizeStructure,attachStructure} from './music-structure.mjs';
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
export async function analyzeFile(path,fingerprint){
 const before=await stat(path);
 const hash=fingerprint||await fileFingerprint(path);
 const {stdout}=await run('ffmpeg',['-nostdin','-v','error','-i',path,'-t',String(MAX_SECONDS+1),'-vn','-ac','1','-ar',String(RATE),'-f','s16le','pipe:1'],{encoding:'buffer',timeout:120000,maxBuffer:RATE*2*(MAX_SECONDS+2)});
 if(stdout.length>RATE*2*MAX_SECONDS)throw Error('MP3 de plus de 15 minutes : analyse non prise en charge.');
 const frames=audioFrames(stdout),after=await stat(path);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('Fichier modifié pendant l’analyse.');
 const candidates=extractCandidates(frames);
 if(!candidates.length)throw Error('Aucun passage sonore exploitable.');
 return {fingerprint:hash,version:ANALYSIS_VERSION,engine:'ffmpeg-chroma-v1',duration:frames.length,candidates};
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
    const reviews=new Map((old?.candidates||[]).filter(c=>c.review).map(c=>[c.start,c.review]));
    candidate={...candidate,candidates:candidate.candidates.map(c=>reviews.has(c.start)?{...c,review:reviews.get(c.start)}:c)};
    next.set(row.fingerprint,validateAnalysis(candidate));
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
 return {get:id=>rows.get(id),export:()=>({format:'declic-music-analysis',version:ANALYSIS_VERSION,tracks:[...rows.values()]}),merge,review};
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
 return {difficulty:correct/total>=.75?'easy':correct/total<=.35?'hard':'medium',rate:correct/total,total,rounds:rows.length};
}
export function chooseCandidate(analysis,history=[],difficulty='balanced',context={}){
 let candidates=analysis?.candidates||[];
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
