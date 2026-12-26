import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const url='http://127.0.0.1:3099';
test('gestion Windows : démarrage, accès local, arrêt propre, sauvegarde et restauration', {timeout:90000},async()=>{
 const base=await mkdtemp(join(tmpdir(),'declic-manager-'));
 const child=fork(new URL('../scripts/windows-manager.mjs',import.meta.url),[],{env:{...process.env,DECLIC_DATA_DIR:join(base,'data'),DECLIC_BACKUP_DIR:join(base,'backup'),DECLIC_MANAGER_NO_BROWSER:'1'},stdio:['ignore','ignore','ignore','ipc']});
 const exit=new Promise(ok=>child.once('close',ok));
 async function wait(fn){for(let i=0;i<200;i++){try{const value=await fn();if(value)return value;}catch{}await new Promise(r=>setTimeout(r,250));}throw Error('Délai de démarrage/arrêt dépassé.');}
 try{
  const html=await wait(async()=>{const r=await fetch(url);return r.ok&&await r.text();});
  const token=html.match(/const token='([a-f0-9]{64})'/)[1];const headers={'X-Declic-Manager':token};
  const status=async()=>await (await fetch(url+'/status',{headers})).json();
  const action=async(name,id)=>{const r=await fetch(url+'/action',{method:'POST',headers:{...headers,Origin:url,'Content-Type':'application/json'},body:JSON.stringify({name,id})});assert.equal(r.status,200,await r.text());};
  assert.equal((await fetch(url+'/status')).status,403);
  assert.equal((await fetch(url+'/action',{method:'POST',headers:{...headers,Origin:'http://evil.invalid','Content-Type':'application/json'},body:'{}'})).status,403);
  await wait(async()=> (await status()).state==='running');
  await action('stop');assert.equal((await status()).state,'stopped');
  await action('backup');const saved=(await status()).backups[0];assert.ok(saved);
  await action('restore',saved.id);await action('start');await wait(async()=> (await status()).state==='running');await action('stop');
 }finally{child.kill();await exit;await rm(base,{recursive:true,force:true});}
});
