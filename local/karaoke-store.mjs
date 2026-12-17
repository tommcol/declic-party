import {readFileSync} from 'node:fs';
import {writeFile,rename,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {validateLyrics} from '../public/karaoke-lyrics.js';
export function createKaraokeStore(directory,{lookup,hasAudio,safePath,analysis}){
 const path=join(directory,'music-karaoke.json');
 let rows={};try{rows=JSON.parse(readFileSync(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 let tail=Promise.resolve();const tickets=new Map(),byTicket=new Map();
 const persist=fn=>{const job=tail.then(async()=>{const next=fn(structuredClone(rows));await mkdir(directory,{recursive:true});const tmp=path+'.'+randomBytes(8).toString('hex')+'.tmp';await writeFile(tmp,JSON.stringify(next),{mode:0o600});await rename(tmp,path);rows=next;});tail=job.catch(()=>{});return job;};
 function ticket(row){
  const old=byTicket.get(row.localId);
  if(old&&old.expires>Date.now()+60000&&old.fingerprint===row.fingerprint)return old.url;
  if(old)tickets.delete(old.url.split('/').at(-1));
  for(const [key,value] of tickets)if(value.expires<Date.now())tickets.delete(key);
  const key=randomBytes(24).toString('hex'),entry={id:row.localId,fingerprint:row.fingerprint,expires:Date.now()+24*3600000,url:'/api/music/karaoke/'+key};
  tickets.set(key,entry);byTicket.set(row.localId,entry);return entry.url;
 }
 function info(id,{media=false,lyrics=false}={}){
  const row=lookup(id);if(!row||!hasAudio(id)||!row.fingerprint)return {status:'MP3 complet manquant',available:false};
  const item=rows[row.fingerprint];const base={available:false,status:'Paroles manquantes',localId:id,title:row.title,artist:row.artist};
  if(!item)return {...base,...(media?{url:ticket(row)}:{})};
  const available=item.validated&&item.lines.every(x=>x.start!==null)&&row.size<=24*1024*1024&&item.duration<=600;
  return {...base,available,status:available?'Karaoké disponible':item.lines.some(x=>x.start===null)?'Paroles non synchronisées':!item.validated?'Synchronisation à vérifier':'MP3 trop long ou volumineux',duration:item.duration,quality:item.lines.every(x=>x.words.length)?'Mot par mot':'Ligne par ligne',markers:item.markers||[],updatedAt:item.updatedAt,stats:item.stats||[],...(media?{url:ticket(row)}:{}),...(lyrics?{lines:item.lines,validated:item.validated,source:item.source,fingerprint:row.fingerprint}:{})};
 }
 async function get(id){const row=lookup(id);if(!row||!hasAudio(id))return info(id);const a=await analysis(row);return {...info(id,{media:true,lyrics:true}),duration:a?.duration||info(id).duration||null,waveform:a?.detail?.waveform||a?.detail?.envelope||[],sections:a?.detail?.sections||[],fingerprint:row.fingerprint};}
 async function save(data){
  const row=lookup(data.localId);if(!row?.fingerprint||!hasAudio(data.localId))throw Error('MP3 absent ou modifié.');
  if(data.authorized!==true)throw Error('Confirmez votre droit d’utiliser les paroles.');
  const a=await analysis(row),duration=Number(a?.duration||data.duration);
  if(!Number.isFinite(duration)||duration<=0||duration>1800)throw Error('Durée invalide : écoutez ou analysez le MP3.');
  const lines=validateLyrics(data.lines,duration),validated=data.validated===true&&lines.every(x=>x.start!==null);
  const markers=(Array.isArray(data.markers)?data.markers:[]).map(Number).filter(x=>Number.isFinite(x)&&x>0&&x<=duration).slice(0,100).sort((a,b)=>a-b);
  const source=String(data.source||'Import autorisé').slice(0,250);
  await persist(next=>{const old=next[row.fingerprint];if(old?.validated&&data.replaceValidated!==true)throw Error('Confirmez le remplacement de la synchronisation validée.');next[row.fingerprint]={lines,duration,markers,validated,source,updatedAt:Date.now(),stats:old?.stats||[]};return next;});
  return get(data.localId);
 }
 async function resolveTicket(key){
  const entry=tickets.get(key),row=entry&&lookup(entry.id);
  if(!entry||entry.expires<Date.now()||!row||row.fingerprint!==entry.fingerprint||!hasAudio(entry.id))throw Error('Audio indisponible.');
  const {actual,info}=await safePath(row.path);if(info.size!==row.size||info.mtimeMs!==row.mtime||info.size>24*1024*1024)throw Error('MP3 modifié ou trop volumineux.');
  return {actual,size:info.size};
 }
 async function record(item){
  const id=item.trackId?.match(/^local-([a-f0-9]{32})$/)?.[1],row=id&&lookup(id);if(!row?.fingerprint||!rows[row.fingerprint])return;
  await persist(next=>{const entry=next[row.fingerprint];if(entry&&!entry.stats?.some(x=>x.id===item.id))entry.stats=[...(entry.stats||[]),item].slice(-300);return next;});
 }
 return {info,get,save,resolveTicket,record};
}
