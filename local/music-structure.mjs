// Optional All-In-One CLI adapter. No cloud API and no bundled model weights.
// See https://github.com/mir-aidj/all-in-one (MIT source code).
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join,parse,resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const labels=new Set(['start','end','intro','verse','chorus','bridge','outro','inst','instrumental','solo','break','pre-chorus','unknown']);
export function normalizeStructure(raw,duration){
 if(!raw||!Array.isArray(raw.segments)||!raw.segments.length||raw.segments.length>180||!Number.isFinite(duration)||duration<1)throw Error('Structure musicale invalide.');
 const segments=[];
 let previousEnd=0;
 for(const segment of raw.segments){
  if(!segment||!Number.isFinite(segment.start)||!Number.isFinite(segment.end)||segment.start<0||segment.end<=segment.start||segment.end>duration+2||segment.start<previousEnd-.15)throw Error('Repères de structure incohérents.');
  const start=Math.max(previousEnd,Math.min(duration,segment.start)),end=Math.min(duration,segment.end);
  if(end-start<.05)continue;
  const label=labels.has(segment.label)?segment.label:'unknown';
  segments.push({start:Math.round(start*1000)/1000,end:Math.round(end*1000)/1000,label});
  previousEnd=end;
 }
 if(!segments.length)throw Error('Structure musicale vide.');
 const bpm=Number.isFinite(raw.bpm)&&raw.bpm>=20&&raw.bpm<=350?Math.round(raw.bpm*10)/10:null;
 return {source:'all-in-one',bpm,segments};
}
export function attachStructure(analysis,raw){
 const structure=normalizeStructure(raw,analysis.duration);
 const sections=structure.segments;
 const candidates=analysis.candidates.map(c=>{
  const overlaps=sections.map(s=>({label:s.label,overlap:Math.max(0,Math.min(c.start+c.duration,s.end)-Math.max(c.start,s.start))})).sort((a,b)=>b.overlap-a.overlap);
  const dominant=overlaps[0];
  const section=dominant&&dominant.overlap/c.duration>=.5?dominant.label:'unknown';
  const difficulty=section==='chorus'?'easy':section==='verse'?'medium':['intro','outro','bridge','inst','instrumental','solo','break'].includes(section)?'hard':c.difficulty;
  return {...c,section,difficulty};
 });
 return {...analysis,structure,candidates};
}
export async function analyzeStructure(path,binary,{device='cpu',runner=run}={}){
 if(!binary)throw Error('Moteur All-In-One non configuré.');
 if(!['cpu','cuda'].includes(device))throw Error('Périphérique All-In-One non pris en charge.');
 const folder=await mkdtemp(join(tmpdir(),'declic-structure-'));
 try{
  const actual=resolve(path),executable=binary.includes('/')||binary.includes('\\')?resolve(binary):binary;
  // Unique working directory prevents colliding outputs or leaving demixed stems in the music folder.
  await runner(executable,['-d',device,'-o',folder,actual],{cwd:folder,timeout:15*60*1000,maxBuffer:2*1024*1024,windowsHide:true});
  const output=join(folder,parse(basename(actual)).name+'.json');
  if((await stat(output)).size>2*1024*1024)throw Error('Résultat All-In-One trop volumineux.');
  return JSON.parse(await readFile(output,'utf8'));
 }finally{await rm(folder,{recursive:true,force:true});}
}
