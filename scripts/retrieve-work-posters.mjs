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
 const covered=report.works.filter(w=>report.posters[w.key]);
 console.log('COUVERTURE '+covered.length+'/'+report.works.length);
 const missing=report.works.filter(w=>!report.posters[w.key]);
 console.log('MANQUANTS '+JSON.stringify(missing.map(w=>({key:w.key,title:w.title,tags:w.tags,reason:report.attempts[w.key]?.message}))));
 // Check real HTTP image responses without redistributing the copyrighted images.
 const results=[];
 for(let i=0;i<covered.length;i+=5){
  const batch=await Promise.all(covered.slice(i,i+5).map(async w=>{
   const poster=report.posters[w.key];
   try{
    const response=await fetch(poster.url,{method:'GET',headers:{Range:'bytes=0-1023'},redirect:'follow',signal:AbortSignal.timeout(10000)});
    const type=response.headers.get('content-type')||'';
    const ok=response.ok&&/^image\/(?:jpeg|png|webp|gif|avif)/i.test(type);
    await response.body?.cancel();
    return {key:w.key,ok,status:response.status,type};
   }catch(error){return {key:w.key,ok:false,error:error.message};}
  }));
  results.push(...batch);
 }
 await writeFile('work-posters-check.json',JSON.stringify(results,null,2));
 console.log('IMAGES_ACCESSIBLES '+results.filter(x=>x.ok).length+'/'+results.length);
 console.log('IMAGES_A_VERIFIER '+JSON.stringify(results.filter(x=>!x.ok)));
}finally{await app.close();await rm(dir,{recursive:true,force:true});}
