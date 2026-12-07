// Run the actual local catalog and provider service; emit a reusable registry and a coverage report.
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-poster-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},dir);
try{
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
 const origin='http://127.0.0.1:'+app.server.address().port,url=origin+'/api/library/work-posters';
 const headers={authorization:'Bearer '+'a'.repeat(64),origin,'content-type':'application/json'};
 const request=async data=>{const r=await fetch(url,{headers,...(data?{method:'POST',body:JSON.stringify(data)}:{})});if(!r.ok)throw Error(await r.text());return r.json();};
 let report=await request();console.log('INVENTAIRE '+report.works.length);
 const token=process.env.DECLIC_TMDB_TOKEN||'';
 for(let offset=0;offset<report.works.length;){
  const old=report.posters;report=await request({offset,token});offset=report.next;
  for(const [key,poster] of Object.entries(report.posters))if(!old[key])console.log('POSTER '+JSON.stringify([key,poster]));
  console.log('PROGRESSION '+offset+'/'+report.works.length);
  await writeFile('work-posters-report.json',JSON.stringify(report,null,2));
  await writeFile('work-posters-seed.json',JSON.stringify(report.posters,null,2));
  await new Promise(r=>setTimeout(r,350));
 }
 console.log('COUVERTURE '+report.works.filter(w=>report.posters[w.key]).length+'/'+report.works.length);
}finally{await app.close();await rm(dir,{recursive:true,force:true});}
