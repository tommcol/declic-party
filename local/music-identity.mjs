// Optional acoustic identification. No audio upload and no generated metadata.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const identityKey=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
export function acoustidMatch(data,partial={}){
 if(data?.status!=='ok'||!Array.isArray(data.results))return null;
 const close=data.results.filter(r=>Number.isFinite(r?.score)&&r.score>=.90&&r.score<=1);
 if(!close.some(r=>r.score>=.95))return null;
 const candidates=[];
 for(const result of close){
  if(!Array.isArray(result.recordings)||!result.recordings.length)return null;
  for(const recording of result.recordings){
   // A multi-artist credit needs human verification, not guessed join phrases.
   if(!uuid(recording.id)||!Array.isArray(recording.artists)||recording.artists.length!==1)return null;
   const title=String(recording.title||'').trim(),artist=String(recording.artists[0]?.name||'').trim();
   if(!title||!artist||title.length>180||artist.length>180)return null;
   candidates.push({title,artist,recordingId:recording.id,score:result.score});
  }
 }
 if(!candidates.length||new Set(candidates.map(r=>identityKey(r.artist)+'|'+identityKey(r.title))).size!==1)return null;
 const best=candidates.sort((a,b)=>b.score-a.score)[0];
 if(partial.title&&identityKey(partial.title)!==identityKey(best.title)||partial.artist&&identityKey(partial.artist)!==identityKey(best.artist))return null;
 return {...best,recordingId:new Set(candidates.map(r=>r.recordingId)).size===1?best.recordingId:null};
}
let lookupTail=Promise.resolve(),lastLookup=0,cooldown=0;
export function lookupAcousticIdentity(client,signature,partial={}){
 const duration=Math.round(signature?.duration),fingerprint=signature?.fingerprint;
 if(!client||!Number.isSafeInteger(duration)||duration<20||duration>86400||typeof fingerprint!=='string'||fingerprint.length<16||fingerprint.length>100000||!/^[A-Za-z0-9_=-]+$/.test(fingerprint))return Promise.reject(Error('Empreinte acoustique invalide ou trop courte.'));
 const task=lookupTail.then(async()=>{
  await new Promise(resolve=>setTimeout(resolve,Math.max(0,1100-(Date.now()-lastLookup))));
  if(cooldown>Date.now())throw Error("AcoustID temporairement limité.");
  lastLookup=Date.now();
  const response=await fetch('https://api.acoustid.org/v2/lookup',{
   method:'POST',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},signal:AbortSignal.timeout(10000),
   body:new URLSearchParams({client,duration:String(duration),fingerprint,format:'json',meta:'recordings'})
  });
  if([429,503].includes(response.status))cooldown=Date.now()+Math.min(3600000,Math.max(60000,(Number(response.headers.get('Retry-After'))||60)*1000));
  if(!response.ok)throw Error('AcoustID indisponible (HTTP '+response.status+').');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024*1024){await reader.cancel();throw Error('Réponse AcoustID trop volumineuse.');}chunks.push(value);}}finally{reader.releaseLock();}
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(data.status!=='ok')throw Error('AcoustID a refusé la recherche. Vérifiez la clé et le quota.');
  return acoustidMatch(data,partial);
 });
 lookupTail=task.catch(()=>null);
 return task;
}
export async function identifyMusicFile(path,{client,binary='fpcalc',partial={}}={}){
 if(!client)throw Error('AcoustID non configuré.');
 let signature;
 try{
  const {stdout}=await run(binary,['-json','-length','120',path],{timeout:25000,maxBuffer:160000});
  signature=JSON.parse(stdout);
 }catch(error){if(error.code==='ENOENT')throw Error('Chromaprint absent : installer libchromaprint-tools (fpcalc).');throw Error('Empreinte Chromaprint non calculable.');}
 return lookupAcousticIdentity(client,signature,partial);
}
