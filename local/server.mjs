import {createSinging} from './singing.mjs';
import {createServer} from 'node:http';
import {createStaticResponder} from './static.mjs';
import {asRequest,requestURL,byteRange,isLocalRecoveryPeer} from './http.mjs';
import {createDiagnostics} from './diagnostics.mjs';
export {isLocalRecoveryPeer} from './http.mjs';
import {publicGame,competitionRanking,eveningTotals} from '../public/engine.js';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {WebSocketServer} from 'ws';
import {openStorage} from './storage.mjs';
import {rehearsalPlayers} from './rehearsal.mjs';
import {createMusicAutomation} from './music-automation.mjs';
import {createMusicProviderSettings} from './music-provider-settings.mjs';
import {createMusicAssistant} from './music-assistant.mjs';
import {createMusicResources} from './music-resources.mjs';
import {createWorkPosterService} from './work-posters.mjs';
import {readFileSync,createReadStream,statfsSync} from 'node:fs';
import {freemem,totalmem,loadavg,availableParallelism} from 'node:os';
import {CARTOUCHEUR_SAMPLES,cartoucheurSampleUrl} from '../public/spectacle.js';

export function createLocalServer({worker, PartyRoom, MusicLibrary}, directory, rehearsal = {}, maintenance = null) {
  const staticResponse=createStaticResponder(worker.localAssets);
  const rooms=new Map();
  const diagnostics=createDiagnostics();
  diagnostics.record('server-start');
  const reportError=()=>diagnostics.record('http-error');
  let closing=false;
  const upgrades=new WeakMap();
  const sockets=new WebSocketServer({noServer:true,maxPayload:80000});
  // Control frames are handled by browsers even when their JS is suspended.
  const liveness=new WeakMap();
  const nativeHeartbeat=setInterval(()=>{
    for(const client of sockets.clients){
      if(liveness.get(client)===false){client.terminate();continue;}
      if(client.readyState===client.OPEN){liveness.set(client,false);client.ping();}
    }
  },30000);
  nativeHeartbeat.unref();
  const storage=openStorage(directory,(name,deliver)=>runRoom(name,room=>deliver(()=>room.alarm())));
  const actors=rehearsal.active?rehearsalPlayers(storage.room('rehearsal-actors')):null;
  const musicProviderSettings=createMusicProviderSettings(directory);
  const musicAssistant=createMusicAssistant(directory,{eveningActive:()=>storage.eveningActive(),getAcoustidClient:()=>musicProviderSettings.key('acoustid')});
  const musicResources=createMusicResources(directory);
  let posterSeed={};try{posterSeed=JSON.parse(readFileSync(new URL('../public/work-posters-seed.json',import.meta.url),'utf8'));}catch{}
  const workPosters=createWorkPosterService(directory,{seed:posterSeed,getTMDBToken:()=>musicProviderSettings.key('tmdb')});
  const folderCode=process.env.DECLIC_FOLDER_CODE||randomBytes(8).toString('hex');
  console.log('Music Studio'+(rehearsal.active?' (solo / répétition)':'')+' — code de configuration distante : '+folderCode);
  const folderAuthorized=code=>typeof code==='string'&&Buffer.byteLength(code)===Buffer.byteLength(folderCode)&&timingSafeEqual(Buffer.from(code),Buffer.from(folderCode));
  const env={
    singing:createSinging(musicAssistant),
    musicAssistant,workPosters,musicResources,musicProviderSettings,
    recordDiagnostic:code=>diagnostics.record(code),
    DECLIC_LOCAL:'true',
    eveningActive:()=>storage.eveningActive()||musicAssistant.priorityPending(),
    eveningActivity:(...args)=>storage.activity(...args),
    eveningOwner:owner=>storage.eveningOwner(owner),
    eveningAuthorized:(owner,caller)=>storage.eveningAuthorized(owner,caller),
    authorizeEvening:(owner,caller)=>storage.authorizeEvening(owner,caller),
    ROOMS:{getByName:name=>new Proxy({},{
      get:(_,method)=>(...args)=>runRoom(name,room=>room[method](...args))
    })},
    MUSIC_LIBRARY:{getByName:name=>new Proxy({},{
      get:(_,method)=>(...args)=>storage.library(name,['smartCommand','smartDiscoveryState','automationUndo','automationRefreshPlaylist','seriesCommand','verificationMark','verificationStart','verificationControl','verificationFinish','verificationSuspend','verificationRestore','verificationDiscardSuspended','studioAssociateLocal','setExcluded','setExcludedMany','setCatalogMode','confirmCoverRelation','removeCoverRelation','saveMusicRelations','saveMusicCorrection','rememberDeezerEnrichment','applyDeezerEnrichment','resetMusicCorrection','changeCardProtection','classificationApply','classificationUndo','savePlaylist','savePreview','saveArtwork','rememberArtworkAttempts','changeMusicResource','importDeezer','prepareDeezerJob','commitDeezerSimple','renameDeezerPlaylist','startDeezerJob','finishDeezerBatch','importDiscoveredTracks','undoImport','attachLocalMusic','applyMusicClassification','confirmMusicYear','applyMusicMetadata','chooseMusicLink','saveCartoucheurAsset','deleteCartoucheurAsset'].includes(method),state=>
        new MusicLibrary({storage:state},{...env,smartHistory:()=>storage.musicHistory(name)})[method](...args))
    })}
  };

  const automation=createMusicAutomation(directory,{enabled:!rehearsal.active,eveningActive:()=>storage.eveningActive()||musicAssistant.priorityPending()?'session-active':musicAssistant.isProcessing?.()?'local-processing':false,run:(owner,task,allowed)=>worker.automationRun(owner,task,allowed,env)});
  if(!rehearsal.active)env.musicAutomation=automation;

  function runRoom(name,action) {
    let entry=rooms.get(name);
    if(!entry){
      const clients=new Set();
      const metrics={received:0,sent:0,bytesReceived:0,bytesSent:0,fullStates:0,deltas:0,heartbeats:0,reconnects:0,errors:0,queueMax:0,processingMs:0,processed:0,bufferedMax:0};
      let heartbeat;
      const snapshot=()=>({...metrics,connections:clients.size,tv:[...clients].filter(ws=>{const a=ws.deserializeAttachment();return a?.role==='tv'&&!a.monitor;}).length,pending:entry.pending});
      const ctx={
        storage:storage.room(name),
        getWebSockets:()=>[...clients],
        networkSnapshot:snapshot,
        recordReconnect:()=>metrics.reconnects++,
        setWebSocketAutoResponse:pair=>{heartbeat=pair;},
        upgradeWebSocket(request){
          const {req,socket,head}=upgrades.get(request);
          if(socket.destroyed)return new Response(null,{status:400});
          sockets.handleUpgrade(req,socket,head,client=>{
            let attachment={role:'guest',last:0,count:0};
            liveness.set(client,true);
            client.on('pong',()=>liveness.set(client,true));
            let lastHeartbeat=0,pendingMessages=0;
            const ws={
              send:data=>{
                if(client.readyState!==client.OPEN)return false;
                // Do not let a slow/disconnected consumer exhaust server RAM.
                metrics.bufferedMax=Math.max(metrics.bufferedMax,client.bufferedAmount);
                if(client.bufferedAmount>4*1024*1024){metrics.errors++;diagnostics.record('network-overload');client.terminate();return false;}
                metrics.sent++;metrics.bytesSent+=Buffer.byteLength(data);
                if(data.startsWith('{"type":"state"'))metrics.fullStates++;
                else if(/^\{"type":"(?:state-patch|round-answer|mountain-answer|bingo-answer|karaoke-state|team-plan|presence)"/.test(data))metrics.deltas++;
                client.send(data);
              },
              close:(code,reason)=>client.close(code,reason),
              serializeAttachment:value=>{attachment=structuredClone(value);},
              deserializeAttachment:()=>structuredClone(attachment)
            };
            clients.add(ws);
            client.on('message',(payload,binary)=>{
              if(maintenance?.locked)return;
              const message=binary?payload:payload.toString();
              metrics.received++;metrics.bytesReceived+=payload.length;
              liveness.set(client,true);
              if(message===heartbeat?.request){metrics.heartbeats++;ws.send(heartbeat.response);}
              else if(typeof message==='string'&&/^ping:\d{1,15}$/.test(message)){
                // Bypass the serialized game/SQLite queue: no read or write.
                const now=Date.now();
                if(now-lastHeartbeat>=250){lastHeartbeat=now;metrics.heartbeats++;ws.send('pong:'+message.slice(5)+':'+now);}
              }
              else {
                if(pendingMessages>=24){
                  metrics.errors++;diagnostics.record('network-overload');
                  client.terminate();return;
                }
                pendingMessages++;
                const receivedAt=Date.now();
                runRoom(name,room=>room.webSocketMessage(ws,message,receivedAt))
                  .catch(()=>diagnostics.record('game-error')).finally(()=>pendingMessages--);
              }
            });
            client.on('error',()=>{metrics.errors++;diagnostics.record('network-error');runRoom(name,room=>room.webSocketError(ws)).catch(reportError);});
            client.on('close',()=>{
              clients.delete(ws);
              if(!closing&&client.readyState===client.CLOSED&&liveness.get(client)===false)metrics.errors++;
              if(!closing)runRoom(name,room=>room.webSocketClose(ws)).catch(reportError);
              release(name,entry);
            });
          });
          return new Response(null,{status:204});
        }
      };
      entry={clients,metrics,snapshot,room:new PartyRoom(ctx,env),tail:Promise.resolve(),pending:0};
      rooms.set(name,entry);
    }
    entry.pending++;
    entry.metrics.queueMax=Math.max(entry.metrics.queueMax,entry.pending);
    const result=entry.tail.then(async()=>{
      const started=performance.now();
      try{return await action(entry.room);}
      finally{entry.metrics.processingMs+=performance.now()-started;entry.metrics.processed++;}
    });
    entry.tail=result.catch(()=>{}).finally(()=>{
      entry.pending--;
      release(name,entry);
    });
    return result;
  }

  function release(name,entry) {
    if(!entry.pending&&!entry.clients.size)rooms.delete(name);
  }

  let eveningTail=Promise.resolve();
  let requests=0;
  const canMaintain=()=>!closing&&!requests&&!storage.hasOpenEvening()&&!musicAssistant.isProcessing?.()&&![...rooms.values()].some(entry=>entry.pending);
  const server=createServer({requestTimeout:30000,headersTimeout:10000},async(req,res)=>{
    // Validate before static handling or any URL-dependent API dispatch.
    try{requestURL(req);}catch{diagnostics.record('http-invalid');res.writeHead(400,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'}).end(JSON.stringify({error:'Requête HTTP invalide.'}));return;}
    if(['CONNECT','TRACE','TRACK'].includes(req.method)){res.writeHead(405,{'Connection':'close'}).end();return;}

    if(maintenance&&req.url?.startsWith('/api/system/update')){
      if(await maintenance.handle(req,res))return;
    }
    if(maintenance?.locked){res.writeHead(503,{'Retry-After':'30'}).end();return;}
    requests++;
    res.once('finish',()=>{
      if(res.statusCode>=500)diagnostics.record('http-error');
      else if([400,403,405,413,429].includes(res.statusCode))diagnostics.record('http-rejected');
      else if(res.statusCode===404&&req.url?.startsWith('/api/music/'))diagnostics.record('media-missing');
    });
    try {
      if(staticResponse(req,res))return;
      if(req.method==='GET'&&['/api/local/preflight','/api/local/diagnostic'].includes(req.url)){
        const request=asRequest(req);
        const verification=await worker.fetch(new Request(new URL('/api/evening',request.url),{headers:{authorization:request.headers.get('authorization')||''}}),env);
        const profile=await verification.json();
        if(!verification.ok||!profile.active||profile.active.locked){res.writeHead(403,{'Cache-Control':'no-store','Content-Type':'application/json'}).end(JSON.stringify({error:'Accès régie requis.'}));return;}
        if(req.url==='/api/local/diagnostic'){
          const report=diagnostics.report([...rooms.values()].map(entry=>entry.snapshot()),{rehearsal:!!rehearsal.active});
          res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(report));
          return;
        }
        const rows=[];
        const add=(id,label,status,detail)=>rows.push({id,label,status,detail});
        add('server','Serveur','green','Réponse HTTP reçue.');
        const available=await env.ROOMS.getByName(profile.active.code).roomAvailable();
        add('invitation','Code de connexion',available?'green':'red',available?'Le salon répond au serveur.':'Salon introuvable : reconnectez la soirée.');

        try{
          const disk=statfsSync(directory),free=Number(disk.bavail)*Number(disk.bsize);
          add('disk','Stockage',free<64*1024**2?'red':free<512*1024**2?'orange':'green',Math.floor(free/1024**2)+' Mo libres.');
        }catch{add('disk','Stockage','red','Stockage inaccessible. Vérifiez le disque.');}
        try{storage.checkWritable();add('save','Sauvegarde','green','Écriture SQLite vérifiée.');}
        catch{diagnostics.record('storage-error');add('save','Sauvegarde','red','Écriture impossible. Vérifiez le disque et les permissions.');}
        const memory=freemem(),load=loadavg()[0],cores=availableParallelism();
        add('resources','Ressources',memory<256*1024**2||load>cores*1.5?'orange':'green',Math.round(memory/1024**2)+' Mo libres sur '+Math.round(totalmem()/1024**2)+' Mo · charge '+load.toFixed(1)+' / '+cores+' cœurs.');
        const missing=Object.keys(CARTOUCHEUR_SAMPLES).filter(cue=>!worker.localAssets?.[cartoucheurSampleUrl(cue)]).length;
        if(missing)diagnostics.record('resource-missing');
        add('jingles','Jingles et effets',missing?'orange':'green',missing?missing+' fichier(s) manquant(s).':'Banque de sons intégrée présente.');
        add('background','Music Studio',musicAssistant.isProcessing?.()?'orange':'green',musicAssistant.isProcessing?.()?'Traitement en cours : attendez sa fin.':'Aucun traitement MP3 en cours.');
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({rows}));
        return;
      }
      if(req.method==='GET'&&req.url?.split('?')[0]==='/api/tv/session'){
        const preferred=new URL(req.url,'http://localhost').searchParams.get('code');
        const session=storage.tvSession(preferred);
        let result={status:session.status};
        if(session.status==='active'){
          const usb=session.usb;
          if(usb?.state){
            const state=publicGame(usb.state);
            state.gameId=usb.state.gameId;
            state.eveningRanking=competitionRanking(Object.values(eveningTotals(usb.state)),row=>row.points);
            state.tvCeremony=usb.state.tvCeremony&&['lobby','finished'].includes(state.phase)?{...usb.state.tvCeremony,ranking:state.eveningRanking}:null;
            result={...result,code:session.code,mode:'usb',revision:usb.revision,state};
          }else result={...result,code:session.code,mode:'phone'};
        }
        // Never send the host credential, room token or private USB questions.
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        res.end(JSON.stringify(result));
        return;
      }
      if(req.method==='GET'&&req.url==='/api/rehearsal'){
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
        res.end(JSON.stringify(rehearsal));
        return;
      }
      if(actors&&req.method==='POST'&&req.url==='/api/rehearsal/players'){
        const request=asRequest(req);
        if(request.headers.get('origin')!==new URL(request.url).origin){
          res.writeHead(403).end(JSON.stringify({error:'Origine refusée.'}));
          return;
        }
        const status=await worker.fetch(new Request(new URL('/api/evening',request.url),{
          headers:{authorization:request.headers.get('authorization')||''}
        }),env);
        const {active}=await status.json();
        if(!active||active.locked){
          res.writeHead(403).end(JSON.stringify({error:'Aucune répétition autorisée.'}));
          return;
        }
        try{
          const chunks=[];
          let size=0;
          for await(const chunk of request.body){
            size+=chunk.byteLength;
            if(size>4096)throw Error('Demande de répétition trop longue.');
            chunks.push(chunk);
          }
          const message=JSON.parse(Buffer.concat(chunks,size).toString('utf8'));
          const room=['answer','game-vote','joker'].includes(message?.type)?await runRoom(active.code,actor=>actor.ctx.storage.get('room')):undefined;
          const result=await actors.run('http://127.0.0.1:'+server.address().port,active.code,message,room);

          res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result));
        }catch(error){
          res.writeHead(400,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({error:error.message}));
        }
        return;
      }
      if(req.method==='GET'&&/^\/api\/music\/resources\/[a-f0-9]{64}(?:-small)?\.jpg$/.test(req.url||'')){
        const bytes=await musicResources.read(req.url).catch(()=>null);
        if(!bytes){res.writeHead(404,{'Cache-Control':'no-store'}).end();return;}
        res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cache-Control':'private, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}).end(bytes);
        return;
      }
      const cardArtwork=req.method==='GET'&&req.url?.match(/^\/api\/music\/card-artwork\/([a-f0-9]{64})\/([a-f0-9]{64})\.jpg$/);
      if(cardArtwork){
        const bytes=await env.MUSIC_LIBRARY.getByName(cardArtwork[1]).cardArtwork(cardArtwork[2]);
        if(!bytes){res.writeHead(404,{'Cache-Control':'no-store'}).end();return;}
        res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}).end(Buffer.from(bytes));
        return;
      }
      const localArtwork=req.method==='GET'&&req.url?.match(/^\/api\/music\/artwork\/([a-f0-9]{64})\.jpg$/);
      if(localArtwork){
        try{
          const bytes=await musicAssistant.readArtwork(localArtwork[1]);
          res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}).end(bytes);
        }catch(error){res.writeHead(404,{'Cache-Control':'no-store'}).end();}
        return;
      }
      const karaokeMedia=req.method==='GET'&&req.url?.match(/^\/api\/music\/karaoke\/([a-f0-9]{48})$/);
      if(karaokeMedia){
        try{
          const {actual,size}=await musicAssistant.karaoke.resolveTicket(karaokeMedia[1]);
          let start=0,end=size-1,status=200;
          if(req.headers.range){
            const range=byteRange(req.headers.range,size);
            if(!range){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
            ({start,end}=range);
            status=206;
          }
          res.writeHead(status,{'Content-Type':'audio/mpeg','Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(status===206?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})});
          await pipeline(createReadStream(actual,{start,end}),res);
        }catch(error){if(!res.headersSent)res.writeHead(404,{'Cache-Control':'no-store'});res.end();}
        return;
      }
      const localClip=req.method==='GET'&&req.url?.match(/^\/api\/music\/local\/([a-f0-9]{32})(?:\/(\d{1,3})(?:\/(\d{1,2}))?)?$/);
      if(localClip){
        try{
          const bytes=await musicAssistant.excerpt(localClip[1],localClip[2]===undefined?undefined:Number(localClip[2]),localClip[3]===undefined?undefined:Number(localClip[3]));
          res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(bytes);
        }catch(error){res.writeHead(404,{'Cache-Control':'no-store'}).end();}
        return;
      }
      const request=asRequest(req);
      const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)&&['localhost','127.0.0.1','[::1]'].includes(new URL(request.url).hostname);
      const dispatch=()=>worker.fetch(request,{...env,singingPeer:req.socket.remoteAddress,musicFolderAuthorized:code=>loopback||folderAuthorized(code),musicProviderAuthorized:code=>loopback||isLocalRecoveryPeer(req.socket.remoteAddress)&&folderAuthorized(code),eveningRecoveryAuthorized:code=>loopback||isLocalRecoveryPeer(req.socket.remoteAddress)&&folderAuthorized(code)});
      // Serialize lifecycle operations across host profiles, not just within one room.
      const response=await (new URL(request.url).pathname==='/api/evening'?(eveningTail=eveningTail.catch(()=>{}).then(dispatch)):dispatch());
      res.writeHead(response.status,Object.fromEntries(response.headers));
      if(response.body)await pipeline(Readable.fromWeb(response.body),res);
      else res.end();
    } catch(error) {
      if(res.destroyed)return;
      if(!res.headersSent)res.writeHead(500);
      res.end();
    } finally {requests--;}
  });

  server.on('clientError',(error,socket)=>{
    diagnostics.record('http-invalid');
    if(!socket.destroyed&&socket.writable)socket.end('HTTP/1.1 '+(error.code==='HPE_HEADER_OVERFLOW'?'431 Request Header Fields Too Large':'400 Bad Request')+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    else socket.destroy();
  });
  // Route the handshake through the same origin, room and capacity checks as Cloudflare.
  server.on('upgrade',async(req,socket,head)=>{
    if(maintenance?.locked){socket.destroy();return;}
    const onError=()=>socket.destroy();
    socket.on('error',onError);
    try {
      const request=asRequest(req);
      upgrades.set(request,{req,socket,head});
      const response=await worker.fetch(request,env);
      if(response.status!==204){
        socket.end('HTTP/1.1 '+response.status+' Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      }
    } catch(error) {
      reportError(error);
      socket.destroy();
    } finally {
      if(!socket.destroyed)socket.removeListener('error',onError);
    }
  });

  storage.restoreAlarms();
  return {server, canMaintain, networkDiagnostics:()=>Object.fromEntries([...rooms].map(([name,entry])=>[name,entry.snapshot()])), async close(){
    closing=true;
    clearInterval(nativeHeartbeat);
    actors?.close();
    await automation.close();
    storage.stopAlarms();
    for(const socket of sockets.clients)socket.terminate();
    await new Promise(resolve=>server.close(resolve));
    await Promise.all([...rooms.values()].map(entry=>entry.tail));
    storage.close();
  }};
}

