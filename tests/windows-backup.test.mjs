import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeBackup,listBackups,restoreBackup} from '../scripts/windows-backup.mjs';
const rev='a'.repeat(40);
test('sauvegarde Windows : deux espaces, restauration contrôlée et conservation des données précédentes',async()=>{
 const base=await mkdtemp(join(tmpdir(),'declic-backup-'));
 try{
  const data=join(base,'données'),root=join(base,'sauvegardes');
  await mkdir(data);await mkdir(data+'-repetition');
  await writeFile(join(data,'catalogue.sqlite'),'live');await writeFile(join(data+'-repetition','catalogue.sqlite'),'solo');
  const id=await makeBackup(data,root,rev);assert.equal((await listBackups(root))[0].id,id);
  await writeFile(join(data,'catalogue.sqlite'),'modifié');
  await assert.rejects(restoreBackup(data,root,id,'b'.repeat(40)),/autre version/);
  await assert.rejects(restoreBackup(data,root,'../evil',rev),/inconnue/);
  const previous=await restoreBackup(data,root,id,rev);
  assert.equal(await readFile(join(data,'catalogue.sqlite'),'utf8'),'live');
  assert.equal(await readFile(join(data+'-repetition','catalogue.sqlite'),'utf8'),'solo');
  assert.equal(await readFile(join(previous[0],'catalogue.sqlite'),'utf8'),'modifié');
 }finally{await rm(base,{recursive:true,force:true});}
});
