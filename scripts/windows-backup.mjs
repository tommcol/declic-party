import {cp,mkdir,rename,writeFile,readFile,readdir,lstat,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

const idPattern=/^manual-[a-f0-9-]{36}$/;
const revisionPattern=/^[a-f0-9]{40}$/;
const entries=data=>[['live',data],['repetition',data+'-repetition']];
async function present(path){try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function copy(source,target){
 await cp(source,target,{recursive:true,force:false,errorOnExist:true,filter:async path=>{
  const info=await lstat(path);
  if(!info.isDirectory()&&!info.isFile())throw Error('Lien ou fichier spécial interdit dans la sauvegarde.');
  return true;
 }});
}
export async function makeBackup(data,root,revision){
 if(!revisionPattern.test(revision))throw Error('Révision invalide.');
 await mkdir(root,{recursive:true});
 const id='manual-'+randomUUID(),dir=join(root,id),stage=dir+'.partial';
 await mkdir(stage);
 try{
  const names=[];
  for(const [name,path] of entries(data))if(await present(path)){await copy(path,join(stage,name));names.push(name);}
  await writeFile(join(stage,'manifest.json'),JSON.stringify({revision,created:new Date().toISOString(),names}));
  await rename(stage,dir);return id;
 }catch(error){await rm(stage,{recursive:true,force:true});throw error;}
}
async function manifest(root,id){
 if(!idPattern.test(id))throw Error('Sauvegarde inconnue.');
 const dir=join(root,id);
 if(!(await lstat(dir)).isDirectory()||!(await lstat(join(dir,'manifest.json'))).isFile())throw Error('Sauvegarde invalide.');
 const m=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
 if(!revisionPattern.test(m.revision)||!Array.isArray(m.names)||m.names.some(n=>!['live','repetition'].includes(n))||new Set(m.names).size!==m.names.length||!Number.isFinite(Date.parse(m.created)))throw Error('Manifest invalide.');
 for(const name of m.names)if(!(await lstat(join(dir,name))).isDirectory())throw Error('Dossier manquant.');
 return m;
}
export async function listBackups(root){
 await mkdir(root,{recursive:true});
 const result=[];
 for(const entry of await readdir(root,{withFileTypes:true}))if(entry.isDirectory()&&idPattern.test(entry.name)){
  try{result.push({id:entry.name,...await manifest(root,entry.name)});}catch{/* Ignore incomplete backups. */}
 }
 return result.sort((a,b)=>b.created.localeCompare(a.created));
}
export async function restoreBackup(data,root,id,revision){
 const m=await manifest(root,id);
 if(m.revision!==revision)throw Error('Cette sauvegarde correspond à une autre version de Déclic Party.');
 const suffix='-'+randomUUID(),staged=[],moved=[],installed=[];
 // Copy and validate everything before moving any current data. Keep originals after success.
 try{
  for(const [name,path] of entries(data))if(m.names.includes(name)){
   const target=path+'-restore'+suffix;staged.push([target,path]);await copy(join(root,id,name),target);
  }
  for(const [,path] of entries(data))if(await present(path)){
   const previous=path+'-before-restore'+suffix;await rename(path,previous);moved.push([previous,path]);
  }
  for(const [stage,path] of staged){await rename(stage,path);installed.push([path,stage]);}
 }catch(error){
  // If rollback itself fails, leave all remaining directories intact for recovery.
  for(const [path,stage] of installed.reverse())await rename(path,stage);
  for(const [previous,path] of moved.reverse())await rename(previous,path);
  throw error;
 }
 return moved.map(([previous])=>previous);
}
