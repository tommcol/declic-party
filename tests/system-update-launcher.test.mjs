import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, readdir, cp, rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const git=async(cwd,...args)=>(await exec('git',args,{cwd})).stdout.trim();
const url='https://github.com/tommcol/declic-party.git';
async function scenario(fail){
 const base=await mkdtemp(join(tmpdir(),'declic-update-'));
 try{
  const origin=join(base,'origin'),app=join(base,'app'),data=join(base,'data'),backups=join(base,'backups'),marker=join(base,'requested');
  await mkdir(origin);await mkdir(data);
  await writeFile(join(data,'catalogue.txt'),'bibliothèque intacte');
  await mkdir(join(origin,'scripts'));await mkdir(join(origin,'local'));
  await cp(new URL('../scripts/launcher.mjs',import.meta.url),join(origin,'scripts','launcher.mjs'));
  await cp(new URL('../local/update.mjs',import.meta.url),join(origin,'local','update.mjs'));
  await writeFile(join(origin,'package.json'),JSON.stringify({name:'fixture',version:'1.0.0',type:'module'}));
  await writeFile(join(origin,'package-lock.json'),JSON.stringify({name:'fixture',version:'1.0.0',lockfileVersion:3,packages:{'':{name:'fixture',version:'1.0.0'}}}));
  await writeFile(join(origin,'dev.mjs'),`import {existsSync,writeFileSync} from 'node:fs';
process.send({type:'ready'});
if(!existsSync(process.env.TEST_MARKER)){
 writeFileSync(process.env.TEST_MARKER,'1');
 process.send({type:'update',target:process.env.TEST_TARGET},()=>process.disconnect());
}else process.disconnect();
`);
  await git(origin,'init','-b','show-experience');
  await git(origin,'config','user.email','test@example.invalid');await git(origin,'config','user.name','Test');
  await git(origin,'add','.');await git(origin,'commit','-m','ancienne version');
  const old=await git(origin,'rev-parse','HEAD');
  await git(base,'clone','-b','show-experience',origin,app);
  await git(app,'config','url.'+origin.replaceAll('\\','/')+'.insteadOf',url);
  await writeFile(join(origin,'dev.mjs'),fail?`import {writeFileSync} from 'node:fs';writeFileSync(process.env.DECLIC_DATA_DIR+'/catalogue.txt','version échouée');process.exit(1);`:`process.send({type:'ready'},()=>process.disconnect());`);
  await git(origin,'add','dev.mjs');await git(origin,'commit','-m','nouvelle version');
  const target=await git(origin,'rev-parse','HEAD');
  const result=await exec(process.execPath,['scripts/launcher.mjs'],{cwd:app,env:{...process.env,DECLIC_DATA_DIR:data,DECLIC_BACKUP_DIR:backups,TEST_MARKER:marker,TEST_TARGET:target},timeout:35000});
  assert.equal(await git(app,'rev-parse','HEAD'),fail?old:target,result.stdout+'\n'+result.stderr);
  assert.equal(await readFile(join(data,'catalogue.txt'),'utf8'),'bibliothèque intacte');
  const dirs=await readdir(backups);
  assert.equal(await readFile(join(backups,dirs[0],'live','catalogue.txt'),'utf8'),'bibliothèque intacte');
  if(fail)assert.ok((await readdir(base)).some(name=>name.startsWith('data-failed-')));
 }finally{await rm(base,{recursive:true,force:true});}
}
test('lanceur : avance Git, sauvegarde et redémarre la nouvelle version',()=>scenario(false));
test('lanceur : retour Git et restauration des données après échec de démarrage',()=>scenario(true));
