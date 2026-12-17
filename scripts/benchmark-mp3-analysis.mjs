// Reproducible, entirely synthetic benchmark. Not a musical-genre accuracy test.
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {analyzeFile} from '../local/music-analysis.mjs';
const dir=await mkdtemp(join(tmpdir(),'declic-benchmark-')),results=[];
try{
 for(let i=0;i<50;i++){
  const path=join(dir,i+'.mp3'),duration=12+(i%10)*2,frequency=180+i*13,lead=i%5;
  // Generated sine tones with a known silent prefix. No copyrighted audio.
  execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','sine=frequency='+frequency+':duration='+duration,'-af','adelay='+lead*1000+':all=1','-y',path]);
  const start=performance.now(),cpu=process.cpuUsage();
  try{
   const analysis=await analyzeFile(path);const usage=process.cpuUsage(cpu);
   results.push({i,duration,expectedLead:lead,estimatedLead:analysis.detail.acousticStart,wallMs:Math.round(performance.now()-start),nodeCpuMs:Math.round((usage.user+usage.system)/1000),nodeRssBytes:process.memoryUsage().rss,resultBytes:Buffer.byteLength(JSON.stringify(analysis)),fingerprinted:Boolean(analysis.detail.acousticFingerprint)});
  }catch(error){results.push({i,error:error.message});}
 }
 const good=results.filter(r=>!r.error),avg=k=>Math.round(good.reduce((n,r)=>n+r[k],0)/Math.max(1,good.length));
 console.log(JSON.stringify({kind:'synthetic-50-not-real-music',node:process.version,total:results.length,successful:good.length,failed:results.length-good.length,meanWallMs:avg('wallMs'),meanNodeCpuMs:avg('nodeCpuMs'),peakNodeRssBytes:Math.max(...good.map(r=>r.nodeRssBytes),0),meanResultBytes:avg('resultBytes'),totalResultBytes:good.reduce((n,r)=>n+r.resultBytes,0),leadWithinOneSecond:good.filter(r=>Math.abs(r.estimatedLead-r.expectedLead)<=1).length,fingerprinted:good.filter(r=>r.fingerprinted).length,results},null,2));
}finally{await rm(dir,{recursive:true,force:true});}
