import {readFileSync} from 'node:fs';
import {writeFile,rename,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {validateLyrics,parseLyrics} from '../public/karaoke-lyrics.js';
export function createKaraokeStore(directory,{lookup,lookupFingerprint,hasAudio,safePath,analysis}){
 const path=join(directory,'music-karaoke.json');
 let rows={};try{rows=JSON.parse(readFileSync(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 let tail=Promise.resolve(),lookupBusy=false,retryAfter=0;const searched=new Map();const tickets=new Map(),byTicket=new Map();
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
  const available=item.validated&&item.lines.every(x=>x.start!==null)&&row.size<=24*1024*1024;
  return {...base,available,status:available?'Karaoké disponible':item.lines.some(x=>x.start===null)?'Paroles non synchronisées':!item.validated?'Synchronisation à vérifier':'MP3 trop volumineux',duration:item.duration,quality:item.lines.every(x=>x.words.length)?'Mot par mot':'Ligne par ligne',markers:item.markers||[],updatedAt:item.updatedAt,stats:item.stats||[],...(media?{url:ticket(row)}:{}),...(lyrics?{lines:item.lines,validated:item.validated,source:item.source,fingerprint:row.fingerprint}:{})};
 }
 async function get(id){const row=lookup(id);if(!row||!hasAudio(id))return info(id);const a=await analysis(row);return {...info(id,{media:true,lyrics:true}),duration:a?.duration||info(id).duration||null,waveform:a?.detail?.waveform||a?.detail?.envelope||[],sections:a?.detail?.sections||[],fingerprint:row.fingerprint};}
 async function findLyrics(data){
  if(data.authorized!==true)throw Error('Confirmez votre droit d’utiliser les paroles.');
  const row=lookup(data.localId);
  if(!row?.fingerprint||!hasAudio(data.localId))throw Error('MP3 absent.');
  const track=await get(data.localId);
  if(!track.duration||!row.title||!row.artist)throw Error('Analysez le MP3 et renseignez le titre et l’artiste.');
  const searchKey=JSON.stringify([row.fingerprint,row.title,row.artist,row.album||"",Math.round(track.duration)]);
  const previous=searched.get(searchKey);
  if(previous&&previous.until>Date.now())return previous.result;
  if(lookupBusy||Date.now()<retryAfter)throw Error('LRCLIB : veuillez patienter avant une nouvelle recherche.');
  lookupBusy=true;
  try{
   const url=new URL('https://lrclib.net/api/get');url.search=new URLSearchParams({track_name:row.title,artist_name:row.artist,duration:String(Math.round(track.duration)),...(row.album?{album_name:row.album}:{})});
   const response=await fetch(url,{headers:{'User-Agent':'Declic Party Music Studio (https://github.com/tommcol/declic-party)'},signal:AbortSignal.timeout(10000),redirect:'error'});
   const result={found:false};
   if(response.status===429||response.status===503){retryAfter=Date.now()+1000*Math.max(60,Number(response.headers.get('Retry-After'))||60);throw Error('LRCLIB temporairement limité. Réessayez plus tard.');}
   if(response.status!==404){
    if(!response.ok)throw Error('LRCLIB indisponible.');
    const text=await response.text();if(text.length>1000000)throw Error('Réponse trop volumineuse.');
    const found=JSON.parse(text),norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
    if(norm(found.trackName)===norm(row.title)&&norm(found.artistName)===norm(row.artist)&&Math.abs(Number(found.duration)-track.duration)<=2&&!found.instrumental&&(found.syncedLyrics||found.plainLyrics)){
     result.found=true;result.lines=validateLyrics(parseLyrics(found.syncedLyrics||found.plainLyrics,found.syncedLyrics?'lrc':'text'),track.duration);result.source='LRCLIB #'+Number(found.id);result.album=String(found.albumName||'');result.duration=found.duration;
    }
   }
   searched.delete(searchKey);searched.set(searchKey,{until:Date.now()+(result.found?3600000:86400000),result});
   while(searched.size>128)searched.delete(searched.keys().next().value);
   return result;
  }finally{lookupBusy=false;retryAfter=Math.max(retryAfter,Date.now()+500);}
 }
 async function save(data){
  if(data.action==='lookup')return findLyrics(data);
  if(data.action==='import-draft'){
   if(!/^[a-f0-9]{64}$/.test(data.fingerprint||''))throw Error('Empreinte invalide.');
   const match=lookupFingerprint?.(data.fingerprint);if(!match)throw Error('MP3 correspondant absent.');
   data={...data,localId:match.localId,validated:false,replaceValidated:false};
  }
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
