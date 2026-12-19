import {freemem,totalmem,loadavg,availableParallelism} from 'node:os';

const EVENTS=Object.freeze({
 'server-start':['info','Serveur démarré'],
 'http-invalid':['warning','Requête HTTP malformée'],
 'http-rejected':['warning','Requête refusée'],
 'http-error':['critical','Erreur interne HTTP'],
 'network-error':['warning','Incident WebSocket'],
 'network-overload':['warning','File réseau limitée'],
 'game-error':['warning','Commande de jeu refusée'],
 'media-missing':['warning','Média local indisponible'],
 'storage-error':['critical','Écriture SQLite impossible'],
 'resource-missing':['warning','Ressource audiovisuelle manquante']
});
// Fixed vocabulary only. Never retain arbitrary messages, room IDs, URLs or names.
export function createDiagnostics({clock=Date.now,capacity=120}={}){
 const started=clock(),events=[],counts=Object.fromEntries(Object.keys(EVENTS).map(key=>[key,0]));
 const limit=Math.max(1,Math.min(500,Number.isInteger(capacity)?capacity:120));
 return {
  record(code){
   if(!Object.hasOwn(EVENTS,code))return;
   counts[code]++;
   const [level,label]=EVENTS[code];
   const now=clock(),previous=events.at(-1);
   if(previous?.code===code&&now-previous.at<10000){previous.count++;previous.at=now;return;}
   if(events.length===limit)events.shift();
   events.push({code,level,label,at:now,count:1});
  },
  report(network=[],{rehearsal=false}={}){
   const sum=key=>network.reduce((total,row)=>total+(Number.isFinite(row[key])?row[key]:0),0);
   const max=key=>network.reduce((value,row)=>Math.max(value,Number.isFinite(row[key])?row[key]:0),0);
   return {
    schema:1,generatedAt:new Date(clock()).toISOString(),mode:rehearsal?'répétition':'soirée',
    uptimeSeconds:Math.max(0,Math.floor((clock()-started)/1000)),
    runtime:{node:process.version,platform:process.platform,cores:availableParallelism(),freeMemoryMB:Math.round(freemem()/1024**2),totalMemoryMB:Math.round(totalmem()/1024**2),rssMB:Math.round(process.memoryUsage.rss()/1024**2),load1:Math.round(loadavg()[0]*100)/100},
    network:{rooms:network.length,connections:sum('connections'),tv:sum('tv'),received:sum('received'),sent:sum('sent'),pending:sum('pending'),queueMax:max('queueMax'),bufferedMax:max('bufferedMax'),errors:sum('errors'),reconnects:sum('reconnects'),processingMs:Math.round(sum('processingMs')),processed:sum('processed')},
    counts:{...counts},events:events.map(event=>({...event}))
   };
  }
 };
}
