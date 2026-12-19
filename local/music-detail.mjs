// Complement to the existing chroma analysis. No external service or audio copy.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
export const DETAIL_VERSION=1;
export const clipKinds=['easy','medium','hard','intro','chorus','instrumental','remarkable','short','custom','solo','bridge','verse','outro','pre-chorus','transition','climax'];
export const sectionKinds=['intro','verse','pre-chorus','chorus','bridge','solo','instrumental','transition','climax','outro','speech','crowd','applause','music','unknown'];
export function normalizeSection(raw,duration){
 if(!raw||!sectionKinds.includes(raw.label)||!Number.isInteger(raw.start)||!Number.isInteger(raw.end)||raw.start<0||raw.end<=raw.start||raw.end>duration)return null;
 return {label:raw.label,start:raw.start,end:raw.end};
}
// Correlation with major/minor tonal profiles; the gap is a relative indicator, not a probability.
export function estimateKey(frames){
 const major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
 const chroma=Array(12).fill(0);
 for(const f of frames)for(let k=0;k<12;k++)chroma[k]+=f.chroma[k]*f.energy;
 const corr=(a,b)=>{const am=a.reduce((n,x)=>n+x,0)/12,bm=b.reduce((n,x)=>n+x,0)/12;let ab=0,aa=0,bb=0;for(let i=0;i<12;i++){const x=a[i]-am,y=b[i]-bm;ab+=x*y;aa+=x*x;bb+=y*y;}return aa&&bb?ab/Math.sqrt(aa*bb):0;};
 const notes=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],scores=[];
 for(let k=0;k<12;k++)for(const [mode,profile] of [['major',major],['minor',minor]])scores.push({key:notes[k],mode,score:corr(chroma,Array.from({length:12},(_,i)=>profile[(i-k+12)%12]))});
 scores.sort((a,b)=>b.score-a.score);const best=scores[0],margin=best.score-scores[1].score;
 if(best.score<.5||margin<.05)return null;
 return {key:best.key,mode:best.mode,score:Math.round(best.score*1000)/1000,margin:Math.round(margin*1000)/1000};
}
export function buildDetail(frames){
 const peak=Math.max(.001,...frames.map(f=>f.energy));
 const waveform=frames.map(f=>Math.min(100,Math.round(f.energy/peak*100)));
 const floor=Math.max(.006,peak*.07),silences=[];
 let start=null;
 for(let i=0;i<=frames.length;i++){
  if(i<frames.length&&frames[i].energy<floor){if(start===null)start=i;}
  else if(start!==null){silences.push({start,end:i});start=null;}
 }
 return {version:DETAIL_VERSION,at:new Date().toISOString(),waveform,silences,acousticStart:frames.findIndex(f=>f.energy>=floor),manual:[],rejected:[],sections:[],key:estimateKey(frames)};
}
// Optional acoustic fingerprint. SHA-256 remains the only automatic exact-match key.
export async function acousticFingerprint(path,binary='fpcalc',signal){
 signal?.throwIfAborted();
 try{
  const {stdout}=await run(binary,['-json','-length','120',path],{timeout:25000,maxBuffer:160000,windowsHide:true,signal});
  const result=JSON.parse(stdout);
  return typeof result.fingerprint==='string'&&/^[A-Za-z0-9_=-]{16,16000}$/.test(result.fingerprint)?result.fingerprint:null;
 }catch{
  signal?.throwIfAborted();
  // FFmpeg compiled with libchromaprint can produce the same type of identity
  // locally even when fpcalc is not separately installed.
  try{
   const {stdout}=await run('ffmpeg',['-nostdin','-v','error','-i',path,'-t','120','-map','0:a:0','-vn','-ac','2','-ar','44100','-f','chromaprint','-fp_format','base64','pipe:1'],{timeout:25000,maxBuffer:160000,windowsHide:true,signal});
   const fingerprint=stdout.trim();return /^[A-Za-z0-9_=-]{16,16000}$/.test(fingerprint)?fingerprint:null;
  }catch{signal?.throwIfAborted();return null;}
 }
}
export async function audioQuality(path,signal){
 signal?.throwIfAborted();
 try{
  const {stdout}=await run('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=codec_name,sample_rate,channels,bit_rate:format=duration,bit_rate','-of','json',path],{timeout:8000,maxBuffer:64000,windowsHide:true,signal});
  const p=JSON.parse(stdout),s=p.streams?.[0]||{};
  return {codec:String(s.codec_name||'').slice(0,40),sampleRate:Number(s.sample_rate)||0,channels:Number(s.channels)||0,bitrate:Number(s.bit_rate||p.format?.bit_rate)||0};
 }catch{signal?.throwIfAborted();return null;}
}
export function normalizeClip(raw,duration){
 if(!Number.isInteger(duration)||!raw||!clipKinds.includes(raw.kind)||!Number.isInteger(raw.start)||!Number.isInteger(raw.duration)||raw.start<0||raw.duration<1||raw.duration>30||raw.start+raw.duration>duration)return null;
 return {kind:raw.kind,start:raw.start,duration:raw.duration};
}
export function validateDetail(raw,duration){
 if(!raw||raw.version!==DETAIL_VERSION||typeof raw.at!=='string'||!Number.isFinite(Date.parse(raw.at))||!Array.isArray(raw.waveform)||raw.waveform.length!==duration||raw.waveform.some(n=>!Number.isInteger(n)||n<0||n>100)||!Array.isArray(raw.silences)||raw.silences.length>duration||!Number.isInteger(raw.acousticStart)||raw.acousticStart< -1||raw.acousticStart>=duration)return null;
 let last=0;
 const silences=[];
 for(const s of raw.silences){if(!s||!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.start<last||s.end<=s.start||s.end>duration)return null;silences.push({start:s.start,end:s.end});last=s.end;}
 const lists={};
 for(const key of ['manual','rejected']){
  if(!Array.isArray(raw[key])||raw[key].length>100)return null;
  lists[key]=raw[key].map(c=>normalizeClip(c,duration));if(lists[key].some(c=>!c))return null;
 }
 if(raw.acousticFingerprint!=null&&(typeof raw.acousticFingerprint!=='string'||!/^[A-Za-z0-9_=-]{16,16000}$/.test(raw.acousticFingerprint)))return null;
 const sections=raw.sections??[];
 if(!Array.isArray(sections)||sections.length>180||sections.some(s=>!normalizeSection(s,duration)))return null;
 const tonal=raw.key??null;
 if(tonal!==null&&(!/^[A-G]#?$/.test(tonal.key)||!['major','minor'].includes(tonal.mode)||!Number.isFinite(tonal.score)||tonal.score<0||tonal.score>1||!Number.isFinite(tonal.margin)||tonal.margin<0||tonal.margin>2))return null;
 const q=raw.quality;
 if(q!=null&&(!q||typeof q.codec!=='string'||q.codec.length>40||['sampleRate','channels','bitrate'].some(k=>!Number.isSafeInteger(q[k])||q[k]<0||q[k]>10000000)))return null;
 return {version:DETAIL_VERSION,at:raw.at,waveform:[...raw.waveform],silences,acousticStart:raw.acousticStart,...lists,sections:sections.map(s=>normalizeSection(s,duration)),key:tonal?{key:tonal.key,mode:tonal.mode,score:tonal.score,margin:tonal.margin}:null,acousticFingerprint:raw.acousticFingerprint||null,quality:q?{codec:q.codec,sampleRate:q.sampleRate,channels:q.channels,bitrate:q.bitrate}:null};
}
export const clipKey=c=>c.kind+':'+c.start+':'+c.duration;
export function mergeDetail(previous,incoming){
 if(!previous)return incoming;
 if(!incoming)return previous;
 const edits=new Map();
 for(const [d,local] of [[incoming,false],[previous,true]]){
  for(const key of ['manual','rejected'])for(const c of d[key])edits.set(clipKey(c),{key,c,local});
 }
 const manual=[...edits.values()].filter(x=>x.key==='manual').map(x=>x.c),rejected=[...edits.values()].filter(x=>x.key==='rejected').map(x=>x.c);
 if(manual.length>100||rejected.length>100)throw Error('Trop de décisions cumulées : import refusé pour préserver les corrections.');
 const local=previous.sections||[],remote=(incoming.sections||[]).filter(s=>!local.some(l=>l.start<s.end&&l.end>s.start));
 const sections=[...remote,...local].sort((a,b)=>a.start-b.start);
 if(sections.length>180)throw Error('Trop de repères manuels : import refusé.');
 return {...incoming,manual,rejected,sections};
}
