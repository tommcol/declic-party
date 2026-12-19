import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
function run(command,args){
 const result=spawnSync(command,args,{cwd:root,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
function sources(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const path=join(dir,entry.name);
  return entry.isDirectory()?(['vendor','node_modules'].includes(entry.name)?[]:sources(path)):
   /\.(mjs|js)$/.test(entry.name)&&entry.name!=='assets.generated.js'?[path]:[];
 });
}
const files=['build.mjs','dev.mjs',...['src','local','public','scripts','tests','music-rebuild'].flatMap(dir=>sources(join(root,dir)).map(path=>relative(root,path)))];
for(const file of files.sort())run(process.execPath,['--check',file]);
console.log('Syntaxe : '+files.length+' fichiers vérifiés.');
run(process.execPath,['--input-type=module','-e',"import {buildLocal} from './build.mjs'; await buildLocal(); await import('./dist/local-worker.mjs');"]);
console.log('Compilation et chargement du serveur local : OK.');
run(process.execPath,['--test',...readdirSync(join(root,'tests')).filter(name=>name.endsWith('.test.mjs')).sort().map(name=>'tests/'+name)]);
