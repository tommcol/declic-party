import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {buildLocal} from './build.mjs';
import {createMaintenance} from './local/update.mjs';
import {createLocalServer} from './local/server.mjs';

const args=process.argv.slice(2);
const options=new Map();
for(let index=0;index<args.length;index+=2){
 const [name,value]=args.slice(index,index+2);
 if(!['--port','--rehearsal-port'].includes(name)||options.has(name)||!validPort(value))throw usage();
 options.set(name,Number(value));
}
const portValue=String(options.get('--port')??(process.env.PORT||'3000'));
const port=Number(portValue);
const explicitRehearsal=options.has('--rehearsal-port');
const rehearsalPort=options.get('--rehearsal-port')??(port<65535?port+1:0);
if(!validPort(portValue)||port===rehearsalPort)throw usage();

function validPort(port){
 return /^[0-9]+$/.test(port||'')&&Number(port)>=1&&Number(port)<=65535;
}
function usage(){
 return Error('Usage : node dev.mjs [--port 3000] [--rehearsal-port 3102]');
}
function listen(server,port){
 return new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(port,'0.0.0.0',()=>{
   server.off('error',reject);
   resolve();
  });
 });
}

await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('./dist/local-worker.mjs');
const runtime={worker,PartyRoom,MusicLibrary};
const directory=process.env.DECLIC_DATA_DIR||fileURLToPath(new URL('.declic-local/',import.meta.url));
const servers=[];
const maintenance=createMaintenance({cwd:fileURLToPath(new URL('.',import.meta.url)),supervised:typeof process.send==='function',canStop:()=>servers.length===2&&servers.every(app=>app.canMaintain()),requestUpdate:target=>{process.send({type:'update',target},error=>{if(error)console.error(error);else void stop();});}});
let stopping=false;
async function stop(requireClean=false){
 if(stopping)return;
 stopping=true;
 const results=await Promise.allSettled(servers.map(app=>app.close()));
 if(requireClean&&results.some(result=>result.status==='rejected')){console.error('Fermeture de stockage incomplète.');process.exitCode=1;}
 if(process.connected)process.disconnect();
}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>void stop());
process.on('message',message=>{if(message?.type==='stop')void stop();
 if(message?.type==='managed-stop'){
  if(!maintenance.claimStop()){process.send?.({type:'managed-stop-rejected'});return;}
  process.send?.({type:'managed-stopping'});void stop(true);
 }});
try{
 let practicePort;
 const rehearsalDirectory=resolve(directory)+'-repetition';
 const practice=createLocalServer(runtime,rehearsalDirectory,{active:true,livePort:port},maintenance);
 servers.push(practice);
 try{await listen(practice.server,rehearsalPort);}
 catch(error){
  if(explicitRehearsal||error.code!=='EADDRINUSE')throw error;
  await listen(practice.server,0);
 }
 practicePort=practice.server.address().port;
 console.log('Déclic Party — solo et répétition sur http://0.0.0.0:'+practicePort);
 const live=createLocalServer(runtime,directory,{port:practicePort},maintenance);
 servers.push(live);
 await listen(live.server,port);
 console.log('Déclic Party — serveur local sur http://0.0.0.0:'+port);
 if(process.connected)process.send({type:'ready'});
}catch(error){
 console.error(error.message);
 process.exitCode=1;
 await stop();
}
