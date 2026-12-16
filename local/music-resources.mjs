import {createHash, randomUUID} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import {BlockList} from 'node:net';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir, writeFile, rename, readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

const run=promisify(execFile);
const maxImage=8*1024*1024;
const hash=value=>createHash('sha256').update(value).digest('hex');
const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const assetPattern=/^\/api\/music\/resources\/([a-f0-9]{64})(?:-small)?\.jpg$/;
const privateIp=new BlockList();
for(const [ip,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]])privateIp.addSubnet(ip,bits);

export function albumIdentity(track){
 const mb=track.releaseMbid?.toLowerCase();
 if(uuid.test(mb||''))return 'mb:'+mb;
 const dz=track.deezerAssociation?.albumId||track.deezerAlbumId;
 if(/^\d{1,20}$/.test(dz||''))return 'dz:'+dz;
 const {album,albumArtist,releaseYear,releaseType}=track;
 if(!album||!albumArtist||!releaseYear||!releaseType||releaseType==='other')return null;
 return 'meta:'+hash(JSON.stringify([album,albumArtist,releaseYear,releaseType,track.versionType||''].map(normalize)));
}

export async function downloadMusicImage(input,{remaining=3,deadline=Date.now()+10000}={}){
 let url;
 try{url=new URL(input);}catch{throw Error('Adresse d’image invalide.');}
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.href.length>2000)throw Error('Une adresse HTTPS publique est requise.');
 const timeout=deadline-Date.now();
 if(timeout<=0)throw Error('Délai de téléchargement dépassé.');
 const signal=AbortSignal.timeout(timeout);
 let addresses;
 let timer;
 try{
  addresses=await Promise.race([lookup(url.hostname,{all:true,family:4}),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('Délai de résolution dépassé.')),timeout);
  })]);
 }catch(error){
  if(['EAI_AGAIN','ENOTFOUND'].includes(error.code))throw Error('Le serveur ne parvient pas à joindre le site de cette image. Vérifiez le lien ou importez le fichier.');
  throw error;
 }finally{clearTimeout(timer);}
 if(!addresses.length||addresses.some(({address})=>privateIp.check(address)))throw Error('Adresse réseau non publique.');
 return new Promise((resolve,reject)=>{
  const req=get(url,{agent:false,family:4,signal,lookup:(_host,_options,done)=>done(null,addresses[0].address,4)},res=>{
   if([301,302,303,307,308].includes(res.statusCode)){
    res.destroy();
    if(!remaining||!res.headers.location){reject(Error('Trop de redirections.'));return;}
    try{resolve(downloadMusicImage(new URL(res.headers.location,url).href,{remaining:remaining-1,deadline}));}catch(error){reject(error);}
    return;
   }
   if(res.statusCode!==200||Number(res.headers['content-length'])>maxImage){
    res.destroy();reject(Error('Image inaccessible ou supérieure à 8 Mio.'));return;
   }
   let total=0;
   const chunks=[];
   res.on('data',chunk=>{
    total+=chunk.length;
    if(total>maxImage){res.destroy(Error('Image supérieure à 8 Mio.'));return;}
    chunks.push(chunk);
   });
   res.on('error',reject);
   res.on('end',()=>resolve(Buffer.concat(chunks,total)));
  });
  req.on('error',reject);
 });
}

function imageFormat(bytes){
 if(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return 'png_pipe';
 if(bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')))return 'jpeg_pipe';
 if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'webp_pipe';
 throw Error('Image JPEG, PNG ou WebP attendue.');
}

export function createMusicResources(directory){
 const folder=join(directory,'music-resources');
 const filename=(id,small=false)=>join(folder,id+(small?'-small':'')+'.jpg');
 const pending=new Map();
 let active=0;
 async function saveVariant(bytes,format,id,size,small){
  const job=run('ffmpeg',['-nostdin','-v','error','-xerror','-max_pixels','24000000','-threads','1',
   '-protocol_whitelist','pipe','-f',format,'-i','pipe:0','-frames:v','1','-an','-map_metadata','-1',
   '-filter_threads','1','-vf','scale='+size+':'+size+':force_original_aspect_ratio=decrease',
   '-threads','1','-c:v','mjpeg','-q:v','3','-f','image2pipe','pipe:1'],
  {encoding:'buffer',timeout:12000,maxBuffer:4*1024*1024});
  job.child.stdin.on('error',()=>{});
  job.child.stdin.end(bytes);
  const {stdout}=await job;
  if(!stdout.length)throw Error('Image corrompue.');
  const temporary=join(folder,randomUUID()+'.tmp');
  await writeFile(temporary,stdout,{mode:0o600,flag:'wx'});
  await rename(temporary,filename(id,small));
 }
 async function prepare(input){
  const bytes=Buffer.isBuffer(input)?input:Buffer.from(input);
  if(!bytes.length||bytes.length>maxImage)throw Error('Image vide ou supérieure à 8 Mio.');
  const format=imageFormat(bytes),id=hash(bytes);
  if(pending.has(id))return pending.get(id);
  if(active>=2)throw Error('Deux images sont déjà en cours de traitement. Réessayez.');
  active++;
  const job=(async()=>{
   try{
    await mkdir(folder,{recursive:true,mode:0o700});
    if(!existsSync(filename(id,true)))await saveVariant(bytes,format,id,320,true);
    if(!existsSync(filename(id)))await saveVariant(bytes,format,id,1600,false);
    return '/api/music/resources/'+id+'.jpg';
   }catch(error){
    throw Error(error.code==='ENOENT'?'FFmpeg est requis pour importer ces images.':'Image illisible, corrompue ou de dimensions excessives.');
   }
  })();
  pending.set(id,job);
  try{return await job;}finally{pending.delete(id);active--;}
 }
 function asset(url){
  const match=typeof url==='string'&&url.match(assetPattern);
  return match?filename(match[1],url.endsWith('-small.jpg')):null;
 }
 return {
  albumIdentity,prepare,
  has(url){const path=asset(url);return Boolean(path&&existsSync(path));},
  read(url){const path=asset(url);return path?readFile(path):null;},
  async prepareUrl(url){return prepare(await downloadMusicImage(url));}
 };
}
