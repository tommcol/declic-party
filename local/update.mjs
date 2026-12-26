import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {readFileSync} from 'node:fs';
const exec=promisify(execFile);
export const remote='https://github.com/tommcol/declic-party.git';
export const branch='show-experience';
export const shaPattern=/^[a-f0-9]{40}$/;
export async function git(cwd,...args){
 return (await exec('git',args,{cwd,timeout:120000,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0'},maxBuffer:1024*1024})).stdout.trim();
}
export async function checkUpdate(cwd){
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version;
 const current=await git(cwd,'rev-parse','HEAD');
 const currentBranch=await git(cwd,'branch','--show-current');
 const dirty=await git(cwd,'status','--porcelain','--untracked-files=normal');
 const latest=(await git(cwd,'ls-remote','--exit-code',remote,'refs/heads/'+branch)).split(/\s+/)[0];
 if(!shaPattern.test(current)||!shaPattern.test(latest))throw Error('Révision Git invalide.');
 return {version,current,latest,available:current!==latest,eligible:currentBranch===branch&&!dirty,reason:currentBranch!==branch?'Branche show-experience requise.':dirty?'Fichiers locaux modifiés : mise à jour bloquée.':''};
}
const peerLocal=ip=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip);
const localHost=host=>['localhost','127.0.0.1','[::1]'].includes(host);
export function createMaintenance({cwd,supervised=false,canStop,requestUpdate,check=checkUpdate}){
 let locked=false,checked=null,checking=false;
 const code=randomBytes(8).toString('hex');
 if(supervised)console.log('Déclic Party — code de maintenance distante : '+code);
 const safeEqual=input=>typeof input==='string'&&Buffer.byteLength(input)===Buffer.byteLength(code)&&timingSafeEqual(Buffer.from(input),Buffer.from(code));
 const json=(res,status,value)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(value));
 return {get locked(){return locked;},claimStop(){if(locked||checking||!canStop())return false;locked=true;return true;},async handle(req,res){
  const path=req.url?.split('?')[0];
  if(!['/api/system/update','/api/system/update/check'].includes(path))return false;
  try{
   const host=new URL('http://'+req.headers.host);
   const peer=String(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
   const local=peerLocal(req.socket.remoteAddress)&&localHost(host.hostname);
   const lan=isIP(peer)===4&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(peer);
   if(!local&&!lan){json(res,403,{error:'Accès réservé au PC serveur ou au réseau privé.'});return true;}
   // Browser must use a same-origin POST; no permissive CORS and no GET side effects.
   if(req.method!=='POST'||req.headers.origin!==host.origin||req.headers['content-type']!=='application/json'){
    json(res,403,{error:'Origine ou méthode refusée.'});return true;
   }
   if(path.endsWith('/check')){
    if(locked||checking){json(res,409,{error:'Une opération est déjà en cours.'});return true;}
    checking=true;checked=null;
    try{checked=await check(cwd);json(res,200,{...checked,supervised,codeRequired:!local,blocked:!canStop()});}
    finally{checking=false;}
    return true;
   }
   if(!supervised||!requestUpdate||locked||checking){json(res,409,{error:'Lancement supervisé requis ou opération déjà en cours.'});return true;}
   if(!local&&!safeEqual(req.headers['x-declic-maintenance-code'])){json(res,403,{error:'Code de maintenance incorrect.'});return true;}
   if(!checked?.available||!checked.eligible||req.headers['x-declic-update-sha']!==checked.latest){json(res,409,{error:'Recherchez les mises à jour à nouveau.'});return true;}
   if(!canStop()){json(res,409,{error:'Fermez les soirées et la répétition, et attendez la fin des traitements musicaux.'});return true;}
   locked=true;
   json(res,202,{message:'Installation demandée. Déclic Party va redémarrer.',target:checked.latest});
   requestUpdate(checked.latest);
   return true;
  }catch(error){json(res,503,{error:'Vérification impossible. Vérifiez Git et la connexion Internet.'});return true;}
 }};
}
