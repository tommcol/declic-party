import {createServer} from 'node:http';
import {fork,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {git} from '../local/update.mjs';
import {makeBackup,listBackups,restoreBackup} from './windows-backup.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
if(!process.env.DECLIC_DATA_DIR||!process.env.DECLIC_BACKUP_DIR)throw Error('Dossiers de données et de sauvegarde obligatoires.');
const data=resolve(process.env.DECLIC_DATA_DIR),backups=resolve(process.env.DECLIC_BACKUP_DIR);
const host='127.0.0.1:3099',origin='http://'+host,live='http://127.0.0.1:3101';
const token=randomBytes(32).toString('hex');
let child=null,state='stopped',busy=false,logs='',notice='',checked=null,unsafeExit=false;
const log=chunk=>{logs=(logs+chunk.toString()).slice(-80000);};
function start(){
 if(child||unsafeExit)throw Error('Vérifiez les journaux avant de relancer.');
 state='starting';checked=null;
 child=fork(join(root,'scripts','launcher.mjs'),['--port','3101','--rehearsal-port','3102'],{cwd:root,env:{...process.env,DECLIC_OPEN_BROWSER:'0'},stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});
 child.stdout.on('data',log);child.stderr.on('data',log);
 child.on('message',m=>{if(m?.type==='launcher-state'){state=m.state;if(m.error)notice=m.error;}});
 child.on('error',e=>{notice=e.message;});
 child.once('close',(code)=>{unsafeExit=code!==0;state=unsafeExit?'error':'stopped';child=null;checked=null;log('\nServeur arrêté ('+code+').\n');});
}
async function stop(){
 if(!child||state!=='running')throw Error('Le serveur n’est pas prêt.');
 state='stop-requested';notice='';child.send({type:'managed-stop'});
 const deadline=Date.now()+120000;
 while(child&&state!=='running'&&Date.now()<deadline)await new Promise(r=>setTimeout(r,200));
 if(child)throw Error(notice||'Arrêt non confirmé ; aucune donnée modifiée.');
 if(unsafeExit)throw Error('Arrêt anormal ; aucune donnée modifiée.');
}
async function update(path,headers={}){
 const r=await fetch(live+path,{method:'POST',headers:{Origin:live,'Content-Type':'application/json',...headers},body:'{}',signal:AbortSignal.timeout(125000)});
 const result=await r.json();if(!r.ok)throw Error(result.error||'Maintenance indisponible.');return result;
}
async function action(name,id){
 if(name==='start'){start();return 'Démarrage demandé.';}
 if(name==='stop'){await stop();return 'Serveur arrêté.';}
 if(name==='restart'){await stop();start();return 'Redémarrage demandé.';}
 if(name==='check'){if(state!=='running')throw Error('Démarrez le serveur.');checked=await update('/api/system/update/check');return checked.reason||(!checked.available?'Déclic Party est à jour.':checked.blocked?'Fermez les soirées et traitements avant la mise à jour.':'Nouvelle version : '+checked.latest.slice(0,8));}
 if(name==='update'){
  if(state!=='running'||!checked?.available||!checked.eligible||checked.blocked||id!==checked.latest)throw Error('Recherchez à nouveau les mises à jour.');
  await update('/api/system/update',{'X-Declic-Update-Sha':id});checked=null;state='updating';return 'Mise à jour et sauvegarde automatique demandées.';
 }
 if(!['backup','restore'].includes(name))throw Error('Action inconnue.');
 if(child||unsafeExit||state!=='stopped')throw Error('Arrêtez proprement le serveur avant cette opération.');
 const revision=await git(root,'rev-parse','HEAD');
 if(name==='backup'){await makeBackup(data,backups,revision);return 'Sauvegarde terminée.';}
 await restoreBackup(data,backups,id,revision);return 'Restauration terminée. Les données précédentes ont été conservées.';
}
const html=(await readFile(new URL('./windows-manager.html',import.meta.url),'utf8')).replace('%%TOKEN%%',token);
const server=createServer({requestTimeout:150000,headersTimeout:10000},async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');
 const reply=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
 if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1')return reply(403,{error:'Accès local uniquement.'});
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});return res.end(html);}
 if(req.headers['x-declic-manager']!==token)return reply(403,{error:'Accès refusé.'});
 try{
  if(req.method==='GET'&&req.url==='/status')return reply(200,{state,busy,notice,logs,checked,revision:await git(root,'rev-parse','HEAD'),backups:busy?[]:await listBackups(backups)});
  if(req.method!=='POST'||req.url!=='/action'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,{error:'Requête refusée.'});
  if(busy)return reply(409,{error:'Opération en cours.'});
  busy=true;
  try{let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)throw Error('Requête trop longue.');}
   const {name,id}=JSON.parse(body);notice=await action(name,id);reply(200,{notice});
  }finally{busy=false;}
 }catch(e){notice=e.message;reply(409,{error:e.message});}
});
await mkdir(resolve(data,'..'),{recursive:true});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(3099,'127.0.0.1',()=>{
 console.log('Gestion Déclic Party : '+origin);start();
 if(process.platform==='win32'&&process.env.DECLIC_MANAGER_NO_BROWSER!=='1'){const browser=spawn('cmd.exe',['/d','/c','start','',origin],{stdio:'ignore',windowsHide:true});browser.on('error',()=>{});browser.unref();}
});
