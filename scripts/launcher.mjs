import {fork,spawn} from 'node:child_process';

import {cp,mkdir,rename,writeFile,stat,lstat} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {git,remote,branch,shaPattern} from '../local/update.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const data=resolve(process.env.DECLIC_DATA_DIR||join(root,'.declic-local'));
const backupRoot=resolve(process.env.DECLIC_BACKUP_DIR||join(dirname(root.replace(/[\\/]$/,'')),'declic-backups'));
const args=process.argv.slice(2);
const env={...process.env,DECLIC_DATA_DIR:data};
let child,stopping=false,requested=null;
const report=(state,extra={})=>{if(process.connected)process.send({type:'launcher-state',state,...extra},()=>{});};
function run(command,argv){
 return new Promise((ok,fail)=>{
  const p=spawn(command,argv,{cwd:root,env,stdio:'inherit',windowsHide:true,shell:false});
  p.once('error',fail);p.once('exit',code=>code===0?ok():fail(Error(command+' : '+code)));
 });
}
async function npm(){
 // npm.cmd is a shell script on Windows; node executes the actual npm CLI instead.
 if(process.platform==='win32')return run(process.execPath,[join(dirname(process.execPath),'node_modules','npm','bin','npm-cli.js'),'ci','--omit=dev','--ignore-scripts']);
 return run('npm',['ci','--omit=dev','--ignore-scripts']);
}
function start(){
 requested=null;report('starting');
 const p=fork(join(root,'dev.mjs'),args,{cwd:root,env,stdio:['inherit','inherit','inherit','ipc']});
 child=p;
 let resolveReady,rejectReady;
 const ready=new Promise((ok,fail)=>{resolveReady=ok;rejectReady=fail;});
 const exited=new Promise(ok=>p.once('close',(code,signal)=>{rejectReady(Error('Serveur arrêté avant démarrage ('+code+'/'+signal+').'));ok({code,signal});}));
 p.on('error',rejectReady);
 p.on('message',message=>{
  if(message?.type==='ready')resolveReady();
  if(message?.type==='update'&&shaPattern.test(message.target)&&!requested&&!stopping){requested=message.target;report('updating');}
  if(message?.type==='managed-stop-rejected')report('running',{error:'Fermez les soirées et attendez la fin des traitements.'});
  if(message?.type==='managed-stopping'){stopping=true;report('stopping');}
 });
 return {p,ready,exited};
}
async function waitReady(instance){
 let timer;
 try{await Promise.race([instance.ready,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Démarrage trop long.')),90000);})]);}
 finally{clearTimeout(timer);}
}
async function stopChild(instance){
 if(instance.p.exitCode!==null||instance.p.signalCode!==null||!instance.p.pid)return;
 if(instance.p.connected)instance.p.send({type:'stop'});
 await instance.exited;
}
async function exists(path){try{await stat(path);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}}
async function backup(old){
 const dir=join(backupRoot,new Date().toISOString().replace(/[:.]/g,'-')+'-'+old.slice(0,8));
 await mkdir(dir,{recursive:true});
 for(const [name,path] of [['live',data],['repetition',data+'-repetition']]){
  if(await exists(path)){
   if(!(await lstat(path)).isDirectory())throw Error('Le dossier de données doit être un dossier réel : '+path);
   await cp(path,join(dir,name),{recursive:true,verbatimSymlinks:true,errorOnExist:true,force:false});
  }
 }
 await writeFile(join(dir,'revision.txt'),old+'\n');
 return dir;
}
async function restore(dir){
 for(const [name,path] of [['live',data],['repetition',data+'-repetition']]){
  // Keep the failed version's entire data directory, never delete it.
  if(await exists(path))await rename(path,path+'-failed-'+Date.now());
  if(await exists(join(dir,name)))await cp(join(dir,name),path,{recursive:true,verbatimSymlinks:true,errorOnExist:true,force:false});
 }
}
async function apply(target){
 let old,saved;
 try{
  old=await git(root,'rev-parse','HEAD');
  if(!shaPattern.test(old)||await git(root,'branch','--show-current')!==branch||await git(root,'status','--porcelain','--untracked-files=normal'))throw Error('Le dépôt local a été modifié. Mise à jour annulée.');
  if(old===target)return start();
  await git(root,'fetch','--no-tags',remote,'refs/heads/'+branch);
  const fetched=await git(root,'rev-parse','FETCH_HEAD');
  if(fetched!==target)throw Error('Une nouvelle révision est arrivée. Relancez la recherche.');
  await git(root,'merge-base','--is-ancestor',old,target);
  saved=await backup(old);
 }catch(error){console.error('Mise à jour annulée : '+error.message);return start();}
 console.log('Sauvegarde : '+saved);
 let merged=false,attempt;
 try{
  await git(root,'merge','--ff-only','--no-overwrite-ignore',target);merged=true;
  await npm();
  attempt=start();await waitReady(attempt);
  console.log('Mise à jour réussie : '+target);
  return attempt;
 }catch(error){
  if(attempt)await stopChild(attempt);
  if(merged){
   await git(root,'reset','--keep',old);
   await npm();
   await restore(saved);
  }
  console.error('Mise à jour annulée : '+error.message+' ; sauvegarde : '+saved);
  return start();
 }
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{
 stopping=true;
 if(child?.connected)child.send({type:'stop'});
});
if(process.connected){
 process.on('message',message=>{if(message?.type==='managed-stop'&&!requested&&!stopping&&child?.connected)child.send({type:'managed-stop'});});
 process.on('disconnect',()=>{stopping=true;if(child?.connected)child.send({type:'stop'});});
}
let instance=start();
let opened=false;
try{
 while(true){
  await waitReady(instance);
  report('running');
  if(!opened&&!stopping&&process.platform==='win32'&&process.env.DECLIC_OPEN_BROWSER==='1'){
   opened=true;
   const browser=spawn('cmd.exe',['/d','/c','start','','http://localhost:3000'],{stdio:'ignore',windowsHide:true});
   browser.on('error',()=>console.error('Ouvrez http://localhost:3000 dans votre navigateur.'));
   browser.unref();
  }
  if(stopping)await stopChild(instance);
  const result=await instance.exited;
  if(stopping||!requested){process.exitCode=stopping?0:(result.code??1);break;}
  const target=requested;
  try{instance=await apply(target);}
  catch(error){console.error('Maintenance : '+error.message);process.exitCode=1;break;}
 }
}catch(error){
 console.error(error.message);if(child?.connected)child.send({type:'stop'});process.exitCode=1;
}

if(process.connected)process.disconnect();
