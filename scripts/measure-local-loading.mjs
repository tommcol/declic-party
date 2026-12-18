// Reproducible transport benchmark, not a browser or Wi-Fi simulation.
// Usage: node scripts/measure-local-loading.mjs [repository directory] [--load]
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {Agent,request} from 'node:http';
import {brotliDecompressSync,gunzipSync} from 'node:zlib';
const repo=resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'.');
const from=path=>pathToFileURL(join(repo,path)).href;
const {buildLocal}=await import(from('build.mjs'));
await buildLocal();
const runtime=await import(from('dist/local-worker.mjs'));
const {createLocalServer}=await import(from('local/server.mjs'));
const directory=await mkdtemp(join(tmpdir(),'declic-perf-'));
const cpuStart=process.cpuUsage(),memoryStart=process.memoryUsage(),start=performance.now();
const instance=createLocalServer({worker:runtime.default,PartyRoom:runtime.PartyRoom,MusicLibrary:runtime.MusicLibrary},directory);
instance.server.listen(0,'127.0.0.1');await once(instance.server,'listening');
const origin='http://127.0.0.1:'+instance.server.address().port;
const agent=new Agent({keepAlive:true,maxSockets:300,maxFreeSockets:20});
const startup={ms:Math.round(performance.now()-start),cpuMs:Math.round((process.cpuUsage(cpuStart).user+process.cpuUsage(cpuStart).system)/1000),rssDelta:process.memoryUsage().rss-memoryStart.rss};
function get(path,headers={}){
 return new Promise((resolve,reject)=>{
  const req=request(origin+path,{agent,headers:{'Accept-Encoding':'br, gzip',...headers}},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>{
    const wire=Buffer.concat(chunks),encoding=res.headers['content-encoding'];
    const body=wire.length&&encoding==='br'?brotliDecompressSync(wire):wire.length&&encoding==='gzip'?gunzipSync(wire):wire;
    resolve({path,status:res.statusCode,headers:res.headers,wire:wire.length,bytes:body.length,body});
   });res.on('error',reject);
  });req.on('error',reject);req.end();
 });
}
async function graph(role){
 const root=({player:'/join?code=ABCD2345','player-connected':'/join?code=ABCD2345','player-tyrolien':'/join?code=ABCD2345','player-bingo':'/join?code=ABCD2345','player-timeline':'/join?code=ABCD2345','player-survival':'/join?code=ABCD2345','player-battle':'/join?code=ABCD2345','player-vinyl':'/join?code=ABCD2345',host:'/',tv:'/tv?canvas=1',cartoucheur:'/'+'cartoucheur',studio:'/'})[role];
 const seen=new Map();
 async function visit(path){
  if(seen.has(path))return;
  const r=await get(path);if(r.status!==200)throw Error(path+' HTTP '+r.status);seen.set(path,r);
  const type=r.headers['content-type']||'',source=r.body.toString(),base=new URL(path,origin);
  const add=spec=>{const url=new URL(spec,base);return visit(url.pathname+url.search);};
  if(type.startsWith('text/html')){
   for(const match of source.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\/(?!\/)[^"]+\.(?:css|js)(?:\?[^"]*)?)"/g))await add(match[1]);
  }else if(type.includes('javascript')){
   for(const match of source.matchAll(/\b(?:from\s*|import\s*)(['"])((?:\.\.?\/|\/)[\w./-]+\.js(?:\?[^'"]*)?)\1/g))await add(match[2]);
   const file=base.pathname;
   // Conditional dynamic branches that execute before first render.
   for(const match of source.matchAll(/\bimport\(\s*(['"])((?:\.\.?\/|\/)[\w./-]+\.js(?:\?[^'"]*)?)\1/g)){
    const module=match[2].split('?')[0].split('/').at(-1);
    const host=['host','studio'].includes(role),audio=host||role==='tv';
    const playerRole=role.startsWith('player');
    if(file==='/screen.js'&&(playerRole?module==='player-entry.js':module==='app.js')||
     file==='/player-entry.js'&&role!=='player'&&module==='app.js'||
     file==='/player-games.js'&&module===role+'.js'||
     file==='/app.js'&&(
     audio&&['qrcode.js','audio.js','show-sound.js'].includes(module)||
     host&&['catalog.js','host-views.js','host-commands.js'].includes(module)||
     role!=='player'&&!role.startsWith('player-')&&module==='spectacle.js'||
     role==='cartoucheur'&&module==='cartoucheur-views.js'||
     role==='tv'&&['tv-views.js','show-events.js','show-finale.js','show-tv.js','show-broadcast.js'].includes(module)||
     role==='player-tyrolien'&&module==='tyrolien-ui.js'||
     role==='studio'&&module==='music-library.js')||
     ['/show.js','/show-tv.js'].includes(file)&&role==='tv'&&module==='show-motion.js')await add(match[2]);
   }
  }
 }
 await visit(root);
 if(['host','tv'].includes(role))await visit('/grand-soir-logo.webp');
 const values=[...seen.values()],sum=(predicate,key)=>values.filter(predicate).reduce((n,r)=>n+r[key],0);
 const js=r=>r.headers['content-type']?.includes('javascript');
 const css=r=>r.headers['content-type']?.includes('text/css');
 const image=r=>r.headers['content-type']?.startsWith('image/');
 // Cached immutable JS/CSS are not requested again; unversioned assets revalidate if supported.
 const warm=await Promise.all(values.filter(r=>!r.headers['cache-control']?.includes('immutable')).map(r=>get(r.path,r.headers.etag?{'If-None-Match':r.headers.etag}:{})));
 return {values,result:{requests:seen.size,js:sum(js,'bytes'),css:sum(css,'bytes'),images:sum(image,'bytes'),jsCssWire:sum(r=>js(r)||css(r),'wire'),wire:sum(()=>true,'wire'),warmRequests:warm.length,warmWire:warm.reduce((n,r)=>n+r.wire,0),notModified:warm.filter(r=>r.status===304).length}};
}
try{
 const results={startup,interfaces:{}};
 let player;
 for(const role of ['player','player-connected','player-tyrolien','player-bingo','player-timeline','player-survival','player-battle','player-vinyl','host','tv','cartoucheur','studio']){
  const measured=await graph(role);results.interfaces[role]=measured.result;if(role==='player-connected')player=measured.values;
 }
 if(process.argv.includes('--load')){
  results.load=[];
  for(const clients of [10,50,100,200,300]){
   const cpu=process.cpuUsage(),rss=process.memoryUsage().rss,t=performance.now();let bytes=0,errors=0;
   const times=await Promise.all(Array.from({length:clients},async()=>{
    const at=performance.now();
    // Six simultaneous requests per synthetic client, a fresh cache throughout.
    for(let i=0;i<player.length;i+=6)await Promise.all(player.slice(i,i+6).map(async r=>{
     try{const response=await get(r.path);if(response.status!==200)errors++;bytes+=response.wire;}catch{errors++;}
    }));
    return performance.now()-at;
   }));
   times.sort((a,b)=>a-b);const usage=process.cpuUsage(cpu);
   results.load.push({clients,requests:clients*player.length,errors,wire:bytes,wallMs:Math.round(performance.now()-t),p95Ms:Math.round(times[Math.ceil(times.length*.95)-1]),cpuMs:Math.round((usage.user+usage.system)/1000),rssDelta:process.memoryUsage().rss-rss});
  }
 }
 console.log(JSON.stringify(results,null,2));
}finally{agent.destroy();await instance.close();await rm(directory,{recursive:true,force:true});}
