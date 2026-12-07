import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {buildLocal} from './build.mjs';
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
let stopping=false;
async function stop(){
 if(stopping)return;
 stopping=true;
 await Promise.allSettled(servers.map(app=>app.close()));
}
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>void stop());
try{
 let practicePort;
 const rehearsalDirectory=resolve(directory)+'-repetition';
 const practice=createLocalServer(runtime,rehearsalDirectory,{active:true,livePort:port});
 servers.push(practice);
 try{await listen(practice.server,rehearsalPort);}
 catch(error){
  if(explicitRehearsal||error.code!=='EADDRINUSE')throw error;
  await listen(practice.server,0);
 }
 practicePort=practice.server.address().port;
 console.log('Déclic Party — solo et répétition sur http://0.0.0.0:'+practicePort);
 const live=createLocalServer(runtime,directory,{port:practicePort});
 servers.push(live);
 await listen(live.server,port);
 console.log('Déclic Party — serveur local sur http://0.0.0.0:'+port);
}catch(error){
 console.error(error.message);
 process.exitCode=1;
 await stop();
}
