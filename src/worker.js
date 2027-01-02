import {studioStages,studioState} from '../public/music-studio-state.js';
import {karaokeAction,karaokeAfterAction,karaokeActive,karaokeView,karaokeQuestion,karaokeKey,compatibleKaraoke} from '../public/karaoke.js';
import {verificationFields} from './music-verification.js';
import {prepareRelatedRecording} from './music-related-recording.js';
import {inspectVerification} from './music-verification-runner.js';
import {screenWorkKey} from '../public/screen-titles.js';
const verificationBusy=new Set();
import {enrichmentProposal} from './deezer-enrichment.js';
import {cardArtworkUrl,uploadedCardArtwork} from './music-card-artwork.js';
import {mountainSettings,startMountain,applyMountain,mountainView} from './tyrolien-game.js';
import {MAX_PARTICIPANTS,TYROLIEN_TEAMS,teamIdentity,teamCapacity,changeTeamPlan,fillTeams,startTeamPlan} from '../public/teams.js';
import {changeRoulette,rouletteView,rouletteIndex,rouletteAdvanceAt} from '../public/roulette.js';
import {normalizeShowCue,cartoucheurSampleUrl} from '../public/spectacle.js';
import {applyTyrolien,tyrolienView} from './tyrolien-room.js';
import { DurableObject } from 'cloudflare:workers';
import {setRuleCue,preparePlayerDashboard,playerEveningDashboard,uniqueMusicQuestions,returnToLobby,hostPlayerControl,bingoQuestionId,createGame,applyAction,publicGame,publicRoundAnswer,normalizeQuizCredit,roundStatistics,BINGO_CARD_SIZE,BINGO_DRAW_SIZE,competitionRanking,eveningTotals,eveningGameResult,saveGameSnapshot,playedTrackIds,eveningDistinctions,musicPerformance} from '../public/engine.js';
import {MusicLibrary,libraryRouteParams} from './library.js';
export {MusicLibrary};
import {musicRoute,libraryPreviews,deezerLibraryPlaylist,deezerLibraryMetadata,deezerDiscovery,deezerDiscoveryTrack,libraryPreviewMatch,resolveManualDeezerTrack,deezerVersionPreviews,resolveDeezerPlaylist} from './catalog.js';
import {ASSETS} from './assets.generated.js';
async function boundedText(req,max){
 return new TextDecoder().decode(await boundedBytes(req,max,'Partie trop volumineuse'));
}
async function boundedBytes(req,max,message='Fichier trop volumineux'){
 const reader=req.body?.getReader();
 if(!reader)return new Uint8Array();
 const chunks=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>max){await reader.cancel();throw Error(message);}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return bytes;
}
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
const cartoucheurCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
const PLAYER_LIMIT=300;
const CONNECTION_LIMIT=PLAYER_LIMIT+32;
const MUSIC_GAME_IDS=['blind','bingo','timeline','coversQuiz','covers','survival','chain','tyrolien'];
const RETIRED_GAME_MESSAGES={soundtrack:'Cinéma musical est archivé. Choisissez un autre jeu.',progressive:'Une seconde pour trouver est retiré. Choisissez le Blind test pour une écoute progressive.'};
const retiredGameMessage=id=>Object.hasOwn(RETIRED_GAME_MESSAGES,id)?RETIRED_GAME_MESSAGES[id]:null;
const validCode=code=>typeof code==='string'&&/^[A-Z2-9]{8}$/.test(code);
const hostToken=token=>typeof token==='string'&&/^[0-9a-f-]{36}$/.test(token);
async function eveningRoute(req,env,url){
 const method=req.method;
 if(!['GET','POST','DELETE'].includes(method))return json({error:'Méthode non autorisée.'},405);
 if(method!=='GET'&&req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
 const credential=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
 if(!credential)return json({error:'Accès animateur refusé.'},403);
 // Music Studio needs the live presence state, not the existence of a saved evening.
 if(method==='GET'&&url.searchParams.has('presence')&&env.eveningActive)return json({live:Boolean(env.eveningActive())});
 let data={};
 if(method!=='GET'){
  try{data=JSON.parse(await boundedText(req,2048));}
  catch{return json({error:'Demande invalide ou trop volumineuse.'},400);}
  if(!data||typeof data!=='object')return json({error:'Demande invalide.'},400);
 }
 if(method==='GET')data={history:url.searchParams.has('history'),archive:url.searchParams.get('archive')};
 const caller=await digest(credential);
 let owner=env.eveningOwner?.(caller)??caller;
 let host=env.ROOMS.getByName('host:'+owner);
 // A different browser may see that the server has a saved evening, but
 // receives its host token only when explicitly recovering from the local network
 // (or using previously established host credentials).
 let saved;
 if(env.eveningOwner){
  // Finish an interrupted lifecycle before selecting a remaining legacy session.
  for(let attempts=0;attempts<32;attempts++){
   saved=await host.evening('GET',{});
   if(saved.status!==200)return json(saved.body,saved.status);
   const next=env.eveningOwner(caller);
   if(next===owner)break;
   if(attempts===31)return json({error:'Plusieurs opérations de récupération sont en attente. Réessayez.'},409);
   owner=next;host=env.ROOMS.getByName('host:'+owner);
  }
  const authorized=env.eveningAuthorized(owner,caller);
  if(method==='POST'&&Object.hasOwn(data,'recover')){
   if(!saved?.body.active||data.recover!==saved.body.active.code)return json({error:'La soirée a changé. Rechargez l’accueil.'},409);
   const knownToken=hostToken(data.roomToken)&&data.roomToken===saved.body.active.token;
   if(!authorized&&!knownToken&&!env.eveningRecoveryAuthorized?.(data.recoveryCode))return json({error:'Code de régie requis pour récupérer cette soirée depuis un autre appareil.'},403);
   env.authorizeEvening(owner,caller);
   return json({active:saved.body.active});
  }
  if(!authorized){
   if(method==='GET'&&!data.history&&!data.archive)return json({active:saved?.body.active?{code:saved.body.active.code,locked:true}:null});
   return json({error:'Autorisez cette régie à récupérer la soirée avant de continuer.'},403);
  }
 }
 if(method==='POST'&&Object.hasOwn(data,'activity')){
  if(typeof data.activity!=='boolean'||!validCode(data.code)||!hostToken(data.client))return json({error:'Présence invalide.'},400);
  const {body}=await host.evening('GET',{});
  if(body.active?.code!==data.code)return json({error:'Soirée introuvable.'},409);
  if(data.activity&&env.musicAssistant?.beginEveningPriority){
   try{
    if(!await env.musicAssistant.beginEveningPriority())return json({error:'Le traitement finit une opération non interruptible. Réessayez dans quelques secondes.'},409);
    env.eveningActivity?.(data.code,data.client,true);
   }finally{env.musicAssistant.endEveningPriority();}
  }else env.eveningActivity?.(data.code,data.client,data.activity);
  return json({live:data.activity});
 }
 const reserve=method==='POST'&&(!env.eveningOwner||data.expected===(saved?.body.active?.code||null)||data.adopt)&&env.musicAssistant?.beginEveningPriority;
 let result;
 try{
  if(reserve&&!await env.musicAssistant.beginEveningPriority())return json({error:'Le traitement finit une opération non interruptible. Réessayez dans quelques secondes.'},409);
  result=await host.evening(method,data);
  if(method==='POST'&&result.status===200&&result.body.active&&!data.adopt)env.eveningActivity?.(result.body.active.code,hostToken(data.client)?data.client:'initial',true);
 }finally{if(reserve)env.musicAssistant.endEveningPriority();}
 if(method==='GET'&&url.searchParams.has('presence')&&result.status===200)return json({live:Boolean(result.body.active)});
 return json(result.body,result.status);
}
async function cartoucheurRoute(req,env,url){
 const pathname=url.pathname;
 const hostCredential=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
 if(pathname==='/api/cartoucheur/pair'&&req.method==='POST'){
  if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
  if(!hostCredential)return json({error:'Accès animateur refusé.'},403);
  let data;
  try{data=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Demande invalide.'},400);}
  if(!validCode(data?.room)||!hostToken(data?.roomToken))return json({error:'Soirée introuvable.'},400);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
  const code=cartoucheurCode();
  const owner=await digest(hostCredential),room=env.ROOMS.getByName(data.room);
  if(!await room.pairCartoucheur(await digest(data.roomToken),owner,await digest(token),await digest(code)))return json({error:'Ouvrez d’abord la soirée dans la régie.'},404);
  return json({room:data.room,token,code:data.room+code},201);
 }
 if(pathname==='/api/cartoucheur/connect'&&req.method==='POST'){
  if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
  let data;
  try{data=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Demande invalide.'},400);}
  const combinedCode=typeof data?.code==='string'?data.code.toUpperCase().replace(/[\s-]/g,''):'';
  const roomCodeValue=combinedCode.slice(0,8),code=combinedCode.slice(8);
  if(combinedCode.length!==18||!validCode(roomCodeValue)||!/^[A-Z2-9]{10}$/.test(code))return json({error:'Vérifiez le code cartoucheur affiché dans la régie.'},400);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
  const paired=await env.ROOMS.getByName(roomCodeValue).connectCartoucheur(await digest(code),await digest(token));
  return paired?json({room:roomCodeValue,token},201):json({error:'Code invalide ou soirée terminée.'},403);
 }
 const media=pathname.match(/^\/api\/cartoucheur\/media\/([0-9a-f]{64})\/([0-9a-f-]{36})$/i);
 if(media&&req.method==='GET'){
  const asset=await env.MUSIC_LIBRARY.getByName(media[1]).getCartoucheurAsset(media[2]);
  if(!asset)return json({error:'Fichier introuvable.'},404);
  return new Response(asset.data,{headers:{
   'Content-Type':asset.mime,'Content-Length':String(asset.size),'Cache-Control':'no-store',
   'X-Content-Type-Options':'nosniff','Content-Disposition':'inline'
  }});
 }
 const collection=pathname==='/api/cartoucheur/assets';
 const item=pathname.match(/^\/api\/cartoucheur\/assets\/([0-9a-f-]{36})$/i);
 if(!collection&&!item)return json({error:'Route cartoucheur inconnue.'},404);
 const controllerToken=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
 let owner=null;
 if(url.searchParams.has('room')&&controllerToken&&validCode(url.searchParams.get('room'))){
  owner=await env.ROOMS.getByName(url.searchParams.get('room')).cartoucheurOwner(await digest(controllerToken));
 }else if(!url.searchParams.has('room')&&hostCredential)owner=await digest(hostCredential);
 if(!owner)return json({error:'Accès cartoucheur refusé.'},403);
 if(req.method!=='GET'&&req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
 const library=env.MUSIC_LIBRARY.getByName(owner);
 if(collection&&req.method==='GET'){
  const assets=await library.listCartoucheurAssets();
  return json({assets:assets.map(asset=>({...asset,url:'/api/cartoucheur/media/'+owner+'/'+asset.id}))});
 }
 if(collection&&req.method==='POST'){
  const kind=url.searchParams.get('kind'),name=url.searchParams.get('name')||'',mime=req.headers.get('Content-Type')?.split(';')[0].toLowerCase()||'';
  if(name.length>160||!['sound','visual'].includes(kind))return json({error:'Nom ou type de fichier invalide.'},400);
  let data;
  try{data=await boundedBytes(req,10*1024*1024);}catch{return json({error:'Chaque fichier doit faire 10 Mo maximum.'},413);}
  const id=crypto.randomUUID();
  const saved=await library.saveCartoucheurAsset({id,name,kind,mime,data});
  if(!saved)return json({error:'Format non pris en charge, maximum de 8 fichiers par catégorie ou stockage total de 50 Mo. Utilisez MP3, WAV, OGG, PNG, JPG, WebP ou GIF.'},400);
  const asset=(await library.listCartoucheurAssets()).find(row=>row.id===id);
  return json({asset:{...asset,url:'/api/cartoucheur/media/'+owner+'/'+id}},201);
 }
 if(item&&req.method==='DELETE'){
  return await library.deleteCartoucheurAsset(item[1])
   ?json({ok:true}):json({error:'Fichier introuvable.'},404);
 }
 return json({error:'Méthode non autorisée.'},405);
}
// Posters are cached separately from manually selected images. Only attach
// a cache hit to an identified work of a single type, never to a playlist name.
function studioPoster(track,posters){
 if(!track.work||track.workUnconfirmed||track.workPoster||track.gameWorkPoster)return null;
 const tags=track.playlists||[];
 const film=tags.includes('films')||tags.includes('disney'),tv=tags.includes('series')||tags.includes('tv')||tags.includes('shows');
 if(film&&tv||!film&&!tv&&!tags.includes('cartoons'))return null;
 const poster=posters?.[screenWorkKey(track.work)];
 return poster?.url?poster:null;
}
async function studioPosters(env,library){
 if(!env.workPosters)return {};
 try{return (await env.workPosters.status(await library.screenPosterInventory())).posters||{};}
 catch{return {};}
}
async function verificationStep(owner,env,url,allowed){
 const library=env.MUSIC_LIBRARY.getByName(owner);
   if(verificationBusy.size)return {error:"Une vérification est déjà en cours."};
   verificationBusy.add(owner);
   try{
    const next=await library.verificationNext();
    if(!next.entry)return {job:next.job};
    const t=next.track;
    if(!allowed())return {job:next.job};
    const policy=next.job.automation?.settings;
    let candidate;
    const albumCache=new Map();
    const metadata=async(track,fields)=>{const m=await (candidate??=deezerLibraryMetadata({...track,deezerId:track.creditCorrected?null:track.deezerId},albumCache,undefined,{albumDetails:fields.includes("genre")||fields.includes("album"),strictEdition:true,preferEarliest:true}));return m;};
    const results=t?await inspectVerification(next,{
     mp3Configured:env.musicAssistant?.configured()?.mp3Configured,
     classify:async track=>{
      const local=await library.verificationClassify(track);
      if(!next.job.automation?.settings?.triAI||!local.review||!env.musicAssistant?.configured()?.geminiConfigured)return local;
      try{const [ai]=await env.musicAssistant.classify([{id:track.id,title:track.title,artist:track.artist}]);return ai?.tags?.length?{tags:ai.tags,source:'Gemini · tri éditorial',review:false}:local;}catch{return local;}
     },
     metadata,
     recording:env.musicAssistant?.musicBrainzVerification,
     acoustic:env.musicAssistant?.verifyAcoustic,
     cover:env.musicResources&&env.musicAssistant?async track=>{
      if(track.localFile&&track.localId){
       await env.musicAssistant.extractArtwork(track.localId);
       const image=env.musicAssistant.localArtworkUrl(track.localId);
       if(image)return {url:await env.musicResources.prepare(await env.musicAssistant.readArtwork(image.slice(-68,-4))),source:'Pochette intégrée au MP3'};
      }
      if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(track.releaseMbid||''))
       return {url:await env.musicResources.prepareUrl('https://coverartarchive.org/release/'+track.releaseMbid+'/front-500'),source:'Cover Art Archive · édition MusicBrainz'};
      return null;
     }:undefined,
     policy,
     studioPipeline:next.job.automation?.settings?.studioPipeline===true,
      deezerFirst:policy?.deezerFirst===true,
     year:(isrc,track)=>env.musicAssistant.musicBrainzYear(isrc,track.title,track.artist,{strict:true}),
     audio:async track=>{
      if(!policy)return libraryPreviewMatch({...track,deezerId:track.creditCorrected?null:track.deezerId,isrc:track.creditCorrected?null:track.isrc});
      if(track.alternatePreviewId&&track.isrc&&!track.manualAudio&&!track.creditCorrected){
       const alternate=await deezerLibraryMetadata({...track,deezerId:track.alternatePreviewId},albumCache,undefined,{albumDetails:false});
       if(alternate.hasPreview&&alternate.isrc===track.isrc&&alternate.providerId===track.alternatePreviewId){
        const match=await libraryPreviewMatch({...track,deezerId:alternate.providerId});
        if(match.hit?.id===alternate.providerId)return {...match,metadata:alternate,alternate:true};
       }
      }
      const m=await metadata(track,[]);
      if(m.providerId){
       const match=await libraryPreviewMatch({...track,deezerId:m.providerId});
       if(match.hit?.id===m.providerId)return {hit:match.hit,status:match.status,metadata:m};
      }
      const editionLocked=Boolean((!track.creditCorrected&&track.deezerId)||(!track.creditCorrected&&track.isrc)||track.album||track.deezerAlbumId||track.deezerAssociation?.albumId);
      if(editionLocked)return {hit:null,status:m.choices?.length?'ambiguous':'no-match',metadata:m};
      const fallback=await libraryPreviewMatch({...track,deezerId:null,isrc:null});
      return fallback.hit?{hit:fallback.hit,status:fallback.status,metadata:null,fallbackAudio:true}:{hit:null,status:fallback.status==='no-match'&&m.choices?.length?'ambiguous':fallback.status};
     },
     checkArtwork:async image=>{
      const target=new URL(image);if(target.protocol!=='https:'||!target.hostname.endsWith('.dzcdn.net'))throw Error('Adresse image non reconnue.');
      if(env.musicResources)try{return await env.musicResources.prepareUrl(image);}catch{/* A working online image remains usable if local import fails. */}
      const response=await fetch(target,{redirect:'error',headers:{Range:'bytes=0-4095'},signal:AbortSignal.timeout(8000)});
      try{if(!response.ok||!response.headers.get('Content-Type')?.startsWith('image/'))throw Error('Image temporairement inaccessible.');}finally{await response.body?.cancel();}
     },
     checkAudio:async hit=>{
      const response=await musicRoute(new Request(new URL(hit.preview,url.origin)));
      if(!response.ok){await response.body?.cancel();throw Error('Extrait temporairement inaccessible (HTTP '+response.status+')');}
      const reader=response.body?.getReader();
      if(!reader)throw Error('Extrait vide');
      try{const {value}=await reader.read();if(!value?.length)throw Error('Extrait vide');}finally{await reader.cancel();}
     },
     poster:async track=>{
      if(!track.work&&track.screenCandidate?.tag){
       if(!env.workPosters?.identifySoundtrack)return {status:'review',source:'Catalogue',detail:'Bande originale détectée, œuvre à confirmer'};
       return env.workPosters.identifySoundtrack(track.screenCandidate);
      }
      const inventory=await library.screenPosterInventory();
      const work=inventory.find(item=>item.key===screenWorkKey(track.work));
      if(!work)return {status:'review',source:'Catalogue',detail:'Œuvre ou adaptation à confirmer'};
      const response=await env.workPosters.refresh([work],0,'',['retry','track','force','individual'].includes(next.job.mode));
      const poster=response.posters[work.key],attempt=response.attempts[work.key];
      return poster?{status:'verified',source:poster.source||'Affiches cinéma / TV',detail:'Affiche de l’œuvre trouvée'+(poster.frenchTitle?' · Titre français proposé : '+poster.frenchTitle:''),...(poster.frenchTitle?{value:poster.frenchTitle}:{}),share:true}:attempt?.status==='review'&&attempt.candidates?.length?{
       status:'review',source:'Affiches cinéma / TV',detail:attempt.message||'Plusieurs affiches possibles : à vérifier',candidates:attempt.candidates,share:true}:{
       status:attempt?.status==='temporary'?'temporary-error':'missing',source:'Affiches cinéma / TV',detail:attempt?.message||'Aucune affiche trouvée',share:true};
     }
    }):{};
    const expected=Object.fromEntries(Object.entries(next.records||{}).map(([field,record])=>[field,record.signature]));
    if(policy&&t?.preview&&!t.localFile&&results.audio?.providerId&&results.audio.providerId!==t.preview.id)results.audio={...results.audio,status:'review',detail:'Une autre association existe : validation manuelle requise'};
    if(!allowed())return {job:next.job};
    const result=await library.verificationFinish(next.job.id,next.job.cursor,expected,results);
    // Reuse the persistent relation cache; never look up without a reliable recording code.
    if(!policy?.deezerFirst&&result.job?.status!=='paused'&&t&&next.fields?.some(f=>['identity','identifiers','year'].includes(f))&&env.musicAssistant&&allowed()){
     try{const item=await library.musicRelationTrack(t.id);if(item?.isrc&&!item.result&&!item.confirmedCover){const relation=await env.musicAssistant.musicBrainzVersions(item);if(allowed())await library.saveMusicRelations(item.id,item.isrc,relation,item);}}catch{/* External lookup unavailable; no invented relation. */}
    }
    return result;
   }finally{verificationBusy.delete(owner);}
}
// Shared by the background queue and the explicit search in a track card.
async function completeMusicRelation(owner,env,library,item,allowed,{force=false}={}){
 if(!allowed())return null;
 const curated=await library.confirmCuratedCovers(item.id);
 if(!allowed())return null;
 const enqueue=id=>env.musicAutomation?.command(owner,{action:'enqueue-library',scope:'selection',ids:[id],fields:verificationFields.filter(f=>f!=='mp3'),relations:false,label:'Version associée'});
 if(curated){
  if(!await library.saveMusicRelations(item.id,item.isrc,curated,item))return null;
  for(const id of curated.confirmedIds)enqueue(id);
  return curated;
 }
 let result=item.result;
 if(!force&&result&&(result.status!=='found'||result.counterpart&&result.directionVersion))return result;
 // Upgrade the old found proposals once. No request for already processed
 // negative results, or for pairs whose evidence has already been checked.
 if(force||!result||result.status==='found'&&!result.directionVersion)result=await env.musicAssistant.musicBrainzVersions(item);
 if(!allowed()||!result)return null;
 if(result.status==='found'&&!result.counterpart){
  if(!await library.saveMusicRelations(item.id,item.isrc,result,item))return null;
  const counterpart=await prepareRelatedRecording(library,env.musicAssistant,item,result,allowed,deezerLibraryMetadata);
  if(!allowed()||!counterpart)return null;
  if(counterpart.id){
   if(counterpart.evidence){
    const paired=await library.autoConfirmCoverRelation(item.id,counterpart);
    if(paired.ok)counterpart.status='confirmed';
    else counterpart.confirmation='review';
   }
   enqueue(counterpart.id);
  }
  result={...result,counterpart};
 }
 if(!allowed())return null;
 if(!await library.saveMusicRelations(item.id,item.isrc,result,item))return null;
 return result;
}
async function automationRun(owner,task,allowed,env){
 const library=env.MUSIC_LIBRARY.getByName(owner);
 if(task.status==='cancelled'){
  const job=await library.verificationView();
  if(job?.id===task.jobId)await library.verificationControl('stop');
  else if(task.jobId)await library.verificationDiscardSuspended(task.jobId);
  return {cleaned:true};
 }
 if(!allowed())return {};
 if(task.kind==='relations'){
  const cursor=task.cursor||0,total=task.scopeIds.length,now=Date.now();
  const deferred=[...(task.deferredRelations||[])];
  const retrying=cursor>=total;
  const index=retrying?deferred.findIndex(row=>row.retryAt<=now):-1;
  if(retrying&&index<0)return deferred.length?{paused:true,autoResumeAt:Math.min(...deferred.map(row=>row.retryAt)),pauseReason:'Reprises différées par MusicBrainz.'}:{done:true};
  const entry=retrying?deferred.splice(index,1)[0]:{id:task.scopeIds[cursor],attempts:0};
  const item=await library.musicRelationTrack(entry.id);
  let result=item?.result,failed=task.relationFailures||0;
  if(item&&!item.confirmedCover){
   try{
    result=await completeMusicRelation(owner,env,library,item,allowed);
    if(!allowed()||!result)return {};
   }catch(error){
    const attempts=entry.attempts+1;
    if(attempts<2)deferred.push({...entry,attempts,retryAt:Math.max(error.retryAt||0,now+60000)});
    else failed++;
   }
  }
  if(!allowed())return {};
  const found=Boolean(result?.versions?.some(v=>v.kind===(result.sourceIsCover?'related':'cover')))&&(!retrying||!entry.found);
  if(found)for(const d of deferred)if(d.id===entry.id)d.found=true;
  const matches=found?[...(task.matches||[]),{id:item.id,title:item.title,artist:item.artist}].slice(-100):task.matches;
  const next=retrying?cursor:cursor+1;
  return {cursor:next,total,matches,deferredRelations:deferred,relationFailures:failed,attempts:0,found:(task.found||0)+Number(found),done:next>=total&&!deferred.length};
 }
 if(task.kind==='studio'){
  const stage=task.stage||0;
  if(stage===0){
   if(env.musicAssistant?.configured()?.mp3Configured){
    const status=await env.musicAssistant.studio('status',{});
    if(!allowed())return {};
    const batch=await env.musicAssistant.scan(task.scanOffset||0,{identify:Boolean(status.identityConfigured)});
    if(!allowed())return {};
    const attached=await library.attachLocalMusic(batch.tracks);
    if(!attached)throw Error('Limite de la bibliothèque atteinte.');
    const scanIssues=(task.scanIssues||0)+batch.issues.length+attached.conflicts.length;
    if(batch.next!==null)return {scanOffset:batch.next,scanTotal:batch.total,scanIssues};
    return {stage:1,scanOffset:batch.total,scanTotal:batch.total,scanIssues};
   }
   return {stage:1};
  }
  if(!task.studioIds){
   const snapshot=await library.qualitySnapshot();
   const studioIds=snapshot.rows.filter(r=>studioState(r).pending.length).map(r=>r.id);
   return {studioIds,studioTotal:studioIds.length};
  }
  if(stage>=studioStages.length||!task.studioIds.length){
   const snapshot=await library.qualitySnapshot(),selected=new Set(task.studioIds);
   const completed=snapshot.rows.filter(r=>selected.has(r.id)&&studioState(r).kind==='ready').length;
   return {done:true,stage:studioStages.length,summary:{completed,review:task.studioIds.length-completed}};
  }
  const fields=studioStages[stage].fields;
  const result=await automationRun(owner,{...task,id:task.id+':'+stage,kind:'verify',scope:'selection',scopeIds:task.studioIds,libraryBatch:{fields},settings:{...task.settings,studioPipeline:true,triAI:task.triAI===true}},allowed,env);
  if(result.done)return {stage:stage+1,jobId:null,job:null,stageCounts:[...(task.stageCounts||[]),result.job?.processed||0]};
  return result;
 }
 if(['analysis','analysis-advanced'].includes(task.kind)){
  const advanced=task.advanced??(task.kind==='analysis-advanced'||task.libraryBatch?.analysis==='auto'&&Boolean((await env.musicAssistant?.studio('status',{}))?.advancedConfigured));
  if(!env.musicAssistant)throw Error('Analyse MP3 locale indisponible.');
  if(!task.targets){
   const playlists=task.scope==='all'||task.scope==='selection'?[]:task.settings?.playlists||[];
   const localIds=task.scope==='selection'?await library.analysisTargets({ids:task.scopeIds}):task.libraryBatch&&task.scope==='all'?await library.analysisTargets({}):playlists.length?await library.analysisTargets({playlists}):undefined;
   const {ids:targets}=await env.musicAssistant.studio('analysis-queue',{localIds,advanced});
   return {targets,advanced,cursor:0,total:targets.length,done:targets.length===0,report:{analyzed:0,skipped:0,failed:0}};
  }
  const cursor=task.cursor||0;
  if(cursor>=task.targets.length)return {done:true};
  if(!allowed())return {};
  const result=await env.musicAssistant.studio('analyze',{localId:task.targets[cursor],advanced});
  if(result.paused)return {};
  const report={...task.report};
  if(result.error)report.failed++;else if(result.skipped)report.skipped++;else report.analyzed++;
  const errors=result.error?[...(task.analysisErrors||[]),{title:result.title||'MP3',artist:result.artist||'',error:result.error}].slice(-30):task.analysisErrors||[];
  return {cursor:cursor+1,total:task.targets.length,report,analysisErrors:errors,done:cursor+1>=task.targets.length};
 }
 if(task.kind==='lyrics'){
  const karaoke=env.musicAssistant?.karaoke;
  if(!karaoke||!task.libraryBatch?.lyricsAuthorized)throw Error('Recherche de paroles non autorisée ou indisponible.');
  if(!task.targets){
   const ids=await library.analysisTargets(task.scope==='selection'?{ids:task.scopeIds}:{});
   const targets=ids.filter(id=>karaoke.info(id).status==='Paroles manquantes');
   return {targets,cursor:0,total:targets.length,done:targets.length===0,report:{found:0,missing:0,skipped:0,failed:0}};
  }
  const cursor=task.cursor||0,id=task.targets[cursor],report={...task.report};
  if(!id)return {done:true};
  if(!allowed())return {};
  let failures=task.lyricsErrors||[];
  try{
   if(karaoke.info(id).status!=='Paroles manquantes')report.skipped++;
   else{
    const found=await karaoke.save({action:'lookup',localId:id,authorized:true});
    if(!allowed())return {};
    if(!found.found)report.missing++;
    else if(karaoke.info(id).status!=='Paroles manquantes')report.skipped++;
    else{await karaoke.save({localId:id,authorized:true,validated:false,replaceValidated:false,lines:found.lines,duration:found.duration,source:found.source});report.found++;}
   }
  }catch(error){report.failed++;failures=[...failures,{error:String(error.message||error).slice(0,200)}].slice(-30);}
  return {cursor:cursor+1,total:task.targets.length,report,lyricsErrors:failures,done:cursor+1>=task.targets.length};
 }
 if(task.kind==='duplicates'){
  const candidates=await library.duplicateCandidates(task.scope==='selection'?task.scopeIds:null);
  return {done:true,report:{duplicates:candidates.length},items:candidates.slice(0,200)};
 }
 if(task.kind==='playlists'){
  const sources=await library.importedSources();
  const cursor=task.cursor||0;
  if(cursor>=sources.length){const smart=await library.smartView({action:'list'});return {done:true,total:sources.length,report:{smart:smart.playlists.filter(p=>p.kind==='smart').length}};}
  const source=sources[cursor],remote=await deezerLibraryPlaylist(source.sourceId);
  if(!allowed())return {};
  const sync=await library.automationRefreshPlaylist(remote);
  if(sync.error)throw Error(sync.error);
  const report=sync.report;
  const item={sourceId:source.sourceId,title:source.name,added:sync.added,review:sync.review,conflicts:report.conflicts,remote:remote.songs.length,local:source.count};
  return {cursor:cursor+1,total:sources.length,items:[...(task.items||[]),item],done:cursor+1>=sources.length};
 }
 let job=await library.verificationView();
 if(job?.automation?.taskId!==task.id){
  if(job&&!['done','stopped'].includes(job.status)){
   if(!job.automation){
    // No old verification screen remains open in the new studio. Keep committed
    // results, stop the orphaned job and let the requested explicit batch proceed.
    if(!task.libraryBatch||verificationBusy.has(owner))return {paused:true,autoResumeAt:Date.now()+60000,pauseReason:'Une vérification manuelle est déjà ouverte. Reprise automatique.'};
    job=(await library.verificationControl('stop')).job;
   }
   if(job.automation){if(verificationBusy.size)return {};
   const suspended=await library.verificationSuspend(job.id);if(suspended.error)throw Error(suspended.error);}
  }
  if(task.jobId){const restored=await library.verificationRestore(task.jobId);if(restored.error)throw Error(restored.error);if(restored.job)return {jobId:restored.job.id,job:restored.job,done:false};}
  const fields={audio:['audio'],images:['artwork','poster'],metadata:['identity','album','year','genre','identifiers'],classification:['classification'],verify:verificationFields}[task.kind];
  const result=await library.verificationStart(task.mode,null,task.libraryBatch?.fields||fields,task.scope==='selection'?task.scopeIds:null,{taskId:task.id,settings:{...task.settings,deezerFirst:Boolean(task.libraryBatch)}});
  if(result.error)throw Error(result.error);
  return {jobId:result.job.id,job:result.job,done:result.job.status==='done'};
 }
 if(job.status==='paused'&&job.retryAt>Date.now()&&!task.resumeRequested&&!job.pauseReason?.startsWith('MusicBrainz temporairement limité'))return {jobId:job.id,job,paused:true,autoResumeAt:job.retryAt,pauseReason:job.pauseReason};
 if(job.status==='paused')job=(await library.verificationControl('resume')).job;
 if(job.status==='done'||job.status==='stopped')return {jobId:job.id,job,done:true};
 const result=await verificationStep(owner,env,new URL('http://localhost'),allowed);
 if(result.error)return {};
 return {jobId:job.id,job:result.job,done:result.job?.status==='done',paused:result.job?.status==='paused',...(result.job?.status==='paused'?{autoResumeAt:result.job.retryAt,pauseReason:result.job.pauseReason}:{})};
}
async function libraryRoute(req,env,url){
 const credential=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
 if(!credential)return json({error:'Accès animateur refusé.'},403);
 const owner=await digest(credential);
 const library=env.MUSIC_LIBRARY.getByName(owner);
 if(url.pathname==='/api/library/smart'&&env.DECLIC_LOCAL==='true'){
  try{
   if(req.method==='GET'){
    const action=url.searchParams.get('action')||'list';
    if(!['list','balance','preview'].includes(action))return json({error:'Action inconnue.'},400);
    const result=await library.smartView({action,id:url.searchParams.get('id'),offset:Number(url.searchParams.get('offset')||0)});
    return json(result,result.error?400:200);
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,50000));
   if(data.action==='preview'){
    const result=await library.smartView(data);return json(result,result.error?400:200);
   }
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active))||env.musicAutomation?.view(owner).evening)return json({error:'Clôturez la soirée avant de modifier les playlists.'},409);
   const result=await library.smartCommand(data);return json(result,result.error?400:200);
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/studio-local'&&env.DECLIC_LOCAL==='true'){
  try{
   if(req.method==='GET'){
    const id=url.searchParams.get('id');if(!id||id.length>360)return json({error:'Titre invalide.'},400);
    return json({candidates:await library.studioLocalCandidates(id)});
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,4096));
   if(typeof data.id!=='string'||data.id.length>360||!(/^[a-f0-9]{32}$/).test(data.localId)||typeof data.revision!=='string')return json({error:'Association invalide.'},400);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active))||env.musicAutomation?.view(owner).evening||verificationBusy.size)return json({error:'Attendez la fin du traitement ou de la soirée.'},409);
   const result=await library.studioAssociateLocal(data.id,data.localId,data.revision);
   return json(result,result.ok?200:409);
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/automation'&&env.DECLIC_LOCAL==='true'&&env.musicAutomation){
  try{
   if(req.method==='GET')return json({...env.musicAutomation.view(owner),...(url.searchParams.get('compact')==='1'?{}:{history:await library.automationHistory()})});
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,2*1024*1024));
   if(data.action==='undo'){
    if(env.musicAutomation.view(owner).evening||verificationBusy.size)return json({error:'Attendez la fin du traitement ou de la soirée.'},409);
    const result=await library.automationUndo(data.id);return json(result,result.error?409:200);
   }
   return json(env.musicAutomation.command(owner,data));
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/series'&&env.DECLIC_LOCAL==='true'){
  if(req.method==='GET')return json({session:await library.seriesView()});
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
  try{
   const data=JSON.parse(await boundedText(req,4*1024*1024));
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de corriger les chansons.'},409);
   const result=await library.seriesCommand(data);return json(result,result.error?409:200);
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/quality'&&env.DECLIC_LOCAL==='true'){
  if(req.method!=='GET')return json({error:'Méthode non autorisée.'},405);
  try{
   const snapshot=await library.qualitySnapshot();
   const legacy=env.workPosters?await env.workPosters.status(await library.screenPosterInventory()):null;
   return json({...snapshot,legacyPosters:legacy?.posters||{}});
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/verifications'&&env.DECLIC_LOCAL==='true'){
  try{
   if(req.method==='GET'){
    const id=url.searchParams.get('id');if(id){const card=await library.verificationCard(id);return card?json({records:card.records}):json({error:'Titre inconnu.'},404);}
    return json({job:await library.verificationView()});
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,1024*1024));
   if(['pause','stop','resume'].includes(data.action)){const job=await library.verificationView();if(env.musicAutomation?.owns(owner,job?.id))return json({error:'Pilotez ce traitement depuis Automatisation.'},409);return json(await library.verificationControl(data.action));}
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de vérifier la bibliothèque.'},409);
   if(verificationBusy.has(owner))return json({error:'Une vérification est déjà en cours. Réessayez dans quelques secondes.'},409);
   if(data.action==='mark'){const result=await library.verificationMark(data.id,data.field,data.status,data.source,data.signature);return json(result,result.error?409:200);}
   if(data.action==='start'){
    if(!['missing','retry','new','track','force'].includes(data.mode)||data.mode==='track'&&!data.id||data.mode==='force'&&data.confirm!==true||data.id&&typeof data.id!=='string')return json({error:'Commande invalide ou confirmation requise.'},400);
    if(data.ids!==undefined&&(!Array.isArray(data.ids)||!data.ids.length||data.ids.length>10000||data.ids.some(id=>typeof id!=='string'||id.length>512)||data.id||!['missing','retry'].includes(data.mode)))return json({error:'Sélection groupée invalide.'},400);
    const result=await library.verificationStart(data.mode,data.id||null,data.fields||verificationFields,data.ids||null);
    return json(result,result.error?409:200);
   }
   if(data.action!=='step')return json({error:'Action inconnue.'},400);
   const existing=await library.verificationView();
   if(env.musicAutomation?.owns(owner,existing?.id))return json({job:existing});
   const result=await verificationStep(owner,env,url,()=>true);
   return json(result,result.error?409:200);
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/music-resources'&&env.musicResources){
  try{
   if(req.method==='GET'){
    const view=await library.musicResourceView();
    const legacy=await env.workPosters.status(await library.screenPosterInventory());
    const keyOf=row=>row.id.slice(5).split('|')[0];
    const counts=new Map();
    for(const row of view.records)if(row.kind==='work')counts.set(keyOf(row),(counts.get(keyOf(row))||0)+1);
    const posterFor=row=>counts.get(keyOf(row))===1?legacy.posters[keyOf(row)]:null;
    view.issues.workMissing=view.issues.workMissing.filter(row=>!posterFor(row));
    for(const row of view.records)if(row.kind==='work'&&!row.image&&posterFor(row)){
     const poster=posterFor(row);
     row.image=poster.url;row.source=poster.source;row.year??=poster.year;
    }
    return json(view);
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de corriger les ressources.'},409);
   if(url.searchParams.get('action')==='upload'){
    const bytes=await boundedBytes(req,8*1024*1024);
    return json({image:await env.musicResources.prepare(bytes),source:'Import depuis l’ordinateur'});
   }
   const data=JSON.parse(await boundedText(req,11500000));
   if(data.action==='upload'){
    if(typeof data.bytes!=='string'||!(/^[A-Za-z0-9+/]+={0,2}$/).test(data.bytes))return json({error:'Fichier image invalide.'},400);
    return json({image:await env.musicResources.prepare(Uint8Array.from(atob(data.bytes),character=>character.charCodeAt(0))),source:'Import depuis l’ordinateur'});
   }
   if(data.action==='url')return json({image:await env.musicResources.prepareUrl(data.url),source:data.url});
   if(data.action==='search'){
    const view=await library.musicResourceView();
    const row=view.records.find(row=>row.id===data.id);
    if(!row)return json({error:'Ressource introuvable.'},404);
    if(row.status==='manual')return json({error:'Déverrouillez volontairement cette image avant de chercher.'},409);
    if((row.status==='missing'||row.retryAt>Date.now()||row.candidates?.length)&&data.force!==true)return json({status:row.status,candidates:row.candidates||[],cached:true});
    const candidates=[];
    let temporary=false;
    try{
     if(row.kind==='album'){
      if(!data.force)for(const image of row.localCandidates||[row.image].filter(Boolean))candidates.push({image,source:'Bibliothèque locale'});
      if(!candidates.length&&row.localId){
       await env.musicAssistant.extractArtwork(row.localId);
       const url=env.musicAssistant.localArtworkUrl(row.localId);
       if(url){const bytes=await env.musicAssistant.readArtwork(url.slice(-68,-4));candidates.push({image:await env.musicResources.prepare(bytes),source:'Image intégrée au MP3'});}
      }
      if(!candidates.length&&row.id.startsWith('mb:')){
       const id=row.id.slice(3);
       const response=await fetch('https://coverartarchive.org/release/'+id,{signal:AbortSignal.timeout(8000)});
       if(response.ok){
        const result=await response.json();
        for(const image of (result.images||[]).filter(image=>image.front).slice(0,5))
         candidates.push({image:String(image.thumbnails?.large||image.image).replace(/^http:/,'https:'),source:'Cover Art Archive · édition '+id});
       }else if(response.status!==404)temporary=true;
      }
      if(!candidates.length&&row.deezerTrackId&&row.id.startsWith('dz:')){
       const track=row.tracks[0];
       const hit=await deezerLibraryMetadata({...track,deezerId:row.deezerTrackId});
       if(hit.albumId===row.id.slice(3)&&hit.artwork)candidates.push({image:hit.artwork,source:'Deezer · édition '+hit.albumId});
      }
     }else if(row.type==='ads'){
      return json({status:'missing',candidates:[]});
     }else{
      const inventory=await library.screenPosterInventory();
      const legacyKey=row.id.slice(5).split('|')[0];
      const known=inventory.find(item=>item.key===legacyKey);
      const work={...known,key:row.id.slice(5),title:row.frenchTitle||row.title,tags:row.tags||known?.tags||[],year:row.year,type:row.type};
      const response=await env.workPosters.refresh([work],0,data.token||'',data.force===true);
      const poster=response.posters[work.key],attempt=response.attempts[work.key];
      if(poster)candidates.push({image:poster.url,source:poster.source});
      else if(attempt?.candidates?.length)for(const c of attempt.candidates)candidates.push({image:c.url,source:c.source});
      temporary=attempt?.status==='temporary';
     }
    }catch{temporary=true;}
    const status=candidates.length?'review':temporary?'temporary':'missing';
    const result=await library.changeMusicResource({action:'attempt',id:row.id,revision:view.revision,status,candidates,retryAt:temporary?Date.now()+3600000:0});
    return json({...result,status,candidates},result.ok?200:409);
   }
   if(data.action==='track-image'){
    if(!env.musicResources.has(data.image))return json({error:'Prévisualisez une image valide.'},400);
    const result=await library.saveMusicCorrection(data.id,{artwork:data.image},data.revision,null,String(data.source||'Import local').slice(0,500));
    return json(result,result.ok?200:409);
   }
   if(!['save','link','image','unlock','merge','restore','notApplicable'].includes(data.action))return json({error:'Action inconnue.'},400);
   const result=await library.changeMusicResource(data);
   return json(result,result.ok?200:409);
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/artwork'){
  if(env.DECLIC_LOCAL!=='true')return json({error:'La récupération de pochettes nécessite le serveur local.'},404);
  if(req.method==='GET'){const {total,covered,localCovered}=await library.artworkInventory(0);return json({total,covered,localCovered});}
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
  let data;try{data=JSON.parse(await boundedText(req,8192));}catch{return json({error:'Demande invalide.'},400);}
  if(data?.action==='remember'){
   if(!Array.isArray(data.rows)||data.rows.length>8||data.rows.some(row=>typeof row?.id!=='string'||row.id.length>360||typeof row.url!=='string'||row.url.length>500))return json({error:'Références invalides.'},400);
   return json({saved:await library.saveArtwork(data.rows)});
  }
  if(!Number.isSafeInteger(data?.offset)||data.offset<0||data.offset>100000)return json({error:'Position invalide.'},400);
  const local=data.action==='local';
  if(local&&!env.musicAssistant?.extractArtwork)return json({error:'Extraction locale indisponible.'},404);
  const inventory=await library.artworkInventory(0,local),attempts=[];
  let saved=0,unmatched=0,failed=0,cached=0;
  if(local){
   for(const row of inventory.batch){
    try{
     const result=await env.musicAssistant.extractArtwork(row.localId);
     if(result.status==='saved')saved++;
     else if(result.status==='cached')cached++;
     else {unmatched++;attempts.push({key:row.key,status:'missing'});}
    }catch{failed++;attempts.push({key:row.key,status:'temporary'});}
   }
  }else{
   const albumCache=new Map(),found=[];
   for(let i=0;i<inventory.batch.length;i+=2){
    found.push(...await Promise.allSettled(inventory.batch.slice(i,i+2).map(item=>deezerLibraryMetadata(item,albumCache,undefined,{preferEarliest:true}))));
   }
   const rows=[];
   found.forEach((result,index)=>{
    const row=inventory.batch[index];
    if(result.status==='rejected'){failed++;attempts.push({key:row.key,status:'temporary'});}
    else if(result.value.artwork)rows.push({id:row.id,url:result.value.artwork});
    else{unmatched++;attempts.push({key:row.key,status:'missing'});}
   });
   saved=await library.saveArtwork(rows);
  }
  await library.rememberArtworkAttempts(attempts);
  const current=await library.artworkInventory(0,local);
  return json({total:current.total,covered:current.covered,localCovered:current.localCovered,scanTotal:inventory.scanTotal,
   next:current.scanTotal?0:null,remaining:current.scanTotal,processed:inventory.batch.length,saved,cached,unmatched,failed});
 }
 if(url.pathname==='/api/library/work-posters'){
  if(env.DECLIC_LOCAL!=='true'||!env.workPosters)return json({error:'Les affiches nécessitent une installation locale.'},404);
  try{
   const works=await library.screenPosterInventory();
   if(req.method==='GET')return json(await env.workPosters.status(works));
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,2048));
   return json(await env.workPosters.refresh(works,data.offset,data.token||''));
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/karaoke'&&env.DECLIC_LOCAL==='true'&&env.musicAssistant?.karaoke){
  try{
   const service=env.musicAssistant.karaoke;
   if(req.method==='GET'){
    const id=url.searchParams.get('localId');if(id)return json(await service.get(id));
    const tracks=env.musicAssistant.karaokeList();
    const counts=tracks.reduce((a,t)=>(a[t.status]=(a[t.status]||0)+1,a),{});
    const query=(url.searchParams.get('q')||'').toLocaleLowerCase('fr');
    const status=url.searchParams.get('status');
    const filtered=tracks.filter(t=>(!status||t.status===status)&&(!query||[t.title,t.artist].join(' ').toLocaleLowerCase('fr').includes(query)));
    return json({counts,total:filtered.length,tracks:filtered.slice(Math.max(0,Number(url.searchParams.get('offset'))||0),Math.max(0,Number(url.searchParams.get('offset'))||0)+100)});
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de modifier les paroles.'},409);
   return json(await service.save(JSON.parse(await boundedText(req,500000))));
  }catch(error){return json({error:error.message},400);}
 }
 if(url.pathname==='/api/library/music-providers'){
  if(env.DECLIC_LOCAL!=='true'||!env.musicProviderSettings)return json({error:'Configuration locale indisponible.'},404);
  if(req.method==='GET')return json(env.musicProviderSettings.status());
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
  try{
   const data=JSON.parse(await boundedText(req,8192));
   if(!env.musicProviderAuthorized?.(data.code))return json({error:'Utilisez le PC serveur ou le code de configuration distante.'},403);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de modifier les clés.'},409);
   return json(env.musicProviderSettings.save(data.keys));
  }catch(error){return json({error:'Configuration non enregistrée. Vérifiez les clés et le stockage local.'},400);}
 }
 if(url.pathname==='/api/library/settings'){
  if(env.DECLIC_LOCAL!=='true')return json({error:'Réglages locaux indisponibles.'},404);
  if(req.method==='GET')return json({catalogMode:await library.catalogMode()});
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
  try{
   const data=JSON.parse(await boundedText(req,4096));
   if(data?.catalogMode!=='full'&&data?.catalogMode!=='custom')return json({error:'Mode de catalogue invalide.'},400);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if(env.eveningActive?.()??Boolean(evening.body?.active))return json({error:'Clôturez la soirée avant de changer de catalogue.'},409);
   const result=await library.setCatalogMode(data.catalogMode);
   return json(result,result.ok?200:400);
  }catch{return json({error:'Réglage non enregistré.'},400);}
 }
 if(url.pathname==='/api/library/music-studio'){
  if(env.DECLIC_LOCAL!=='true'||!env.musicAssistant)return json({error:'Music Studio nécessite une installation locale.'},404);
  try{
   if(req.method==='GET'){
    const action=url.searchParams.get('action')||'status';
    if(!['status','list','library-status','export','advanced-status','sample','detect','similar'].includes(action))return json({error:'Action inconnue.'},400);
    if(action==='detect'){
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de vérifier le dossier MP3.'},409);
    }
    const result=await env.musicAssistant.studio(action,{offset:url.searchParams.get('offset')||0,localId:url.searchParams.get('localId')||''});
    if(action==='library-status'){
     const snapshot=await library.qualitySnapshot();
     const posters=await studioPosters(env,library);
     const quality=snapshot.rows.map(r=>{
      const poster=studioPoster(r,posters);
      const review=r.duplicate||r.classificationReview||r.workUnconfirmed||Object.entries(r.records).some(([field,v])=>
       field!=='mp3'&&!(field==='poster'&&poster)&&!['verified','manual','not-applicable'].includes(v.status));
      return {id:r.id,...(poster?{workPoster:poster.url}:{}),isrc:r.isrc,audioStatus:r.records.audio.status,excerpt:r.excerpt,review};
     });
     return json({...result,lyrics:env.musicAssistant.karaokeList().map(({localId,available,status})=>({localId,available,status})),quality});
    }
    if(action==='status'){
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     return json({...result,eveningActive:Boolean((env.eveningActive?.()??Boolean(evening.body?.active)))});
    }
    return json(result);
   }
   if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine ou méthode refusée.'},403);
   const data=JSON.parse(await boundedText(req,32*1024*1024));
   if(data?.action==='upload-track'){
    if(!env.musicFolderAuthorized?.(data.code))return json({error:'Import MP3 disponible depuis le PC serveur.'},403);
    const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
    if(env.eveningActive?.()??Boolean(evening.body?.active))return json({error:'Clôturez la soirée avant l’import.'},409);
    let target=null;
    if(data.targetId!==undefined){
     if(typeof data.targetId!=='string'||data.targetId.length>360||typeof data.revision!=='string')return json({error:'Fiche invalide.'},400);
     target=await library.cardTrack(data.targetId);
     if(!target||target.revision!==data.revision||target.track.localFile)return json({error:'Fiche modifiée ou MP3 déjà associé.'},409);
    }
    const format=data.format??'mp3';
    if(format!=='mp3'&&(!target||!['wav','flac'].includes(format)))return json({error:'Format audio invalide.'},400);
    const track=await env.musicAssistant.uploadTrack(data.bytes,format==='mp3'?null:{format,title:target.track.title,artist:target.track.artist});
    if(target){
     if(env.eveningActive?.())return json({error:'Fichier importé, association suspendue pendant la soirée.'},409);
     const result=await library.studioAssociateLocal(data.targetId,track.localId,data.revision);
     return json({...result,localId:track.localId,title:track.title,artist:track.artist},result.ok?200:409);
    }
    const result=await library.attachLocalMusic([track]);
    return result?json({...result,localId:track.localId,title:track.title,artist:track.artist}):json({error:'Catalogue complet.'},409);
   }
   if(['folder-settings','folder-browse','folder-save'].includes(data?.action)){
    if(!env.musicFolderAuthorized?.(data.code))return json({error:'Configuration des dossiers : code affiché dans la console du serveur requis.'},403);
    if(data.action==='folder-save'){
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de changer de dossier.'},409);
    }
    return json(await env.musicAssistant.studio(data.action,data));
   }
   if(!['analysis-targets','index','analyze','advanced-start','import','review','clip-review','section-review','select','heard','result','sync-publish','sync-receive'].includes(data?.action))return json({error:'Action inconnue.'},400);
   if(['index','analyze','advanced-start','import','review','clip-review','section-review','sync-publish','sync-receive'].includes(data.action)){
    const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de modifier ou analyser la bibliothèque sur ce serveur.'},409);
   }
   if(data.action==='analysis-targets'){const ids=await library.analysisTargets({playlists:data.playlists||[],ids:data.ids||[]});return json({ids});}
   if(data.action==='index'){
    const batch=await env.musicAssistant.scan(data.offset??0,{identify:data.identify===true});
    const result=await library.attachLocalMusic(batch.tracks);
    return result?json({...result,identified:batch.identified,issues:batch.issues,total:batch.total,next:batch.next,paused:batch.paused}):json({error:'Limite de la bibliothèque atteinte.'},409);
   }
   return json(await env.musicAssistant.studio(data.action,data.action==='analyze'?{offset:data.offset,force:data.force===true,localId:data.localId}:data));
  }catch(error){return json({error:error.message},400);}
 }
 if(req.method==='GET'){
  if(url.pathname==='/api/library')return json(await library.summary());
  if(url.pathname==='/api/library/classification-transfer'&&env.DECLIC_LOCAL==='true'){
   if(url.searchParams.get('action')==='history')return json({history:await library.classificationHistory()});
   const result=await library.classificationExport({scope:url.searchParams.get('scope')||'all',playlists:url.searchParams.getAll('playlist'),offset:Number(url.searchParams.get('offset')||0),limit:Number(url.searchParams.get('limit')??500)});
   return json(result,result.error?400:200);
  }
  if(url.pathname==='/api/library/candidates'||url.pathname==='/api/library/tracks'){
   const params=libraryRouteParams(url);
   if(!params)return json({error:'Recherche ou filtres invalides.'},400);
   const response=url.pathname.endsWith('/tracks')?await library.list(params,env.DECLIC_LOCAL==='true'&&url.searchParams.get('catalog')==='1'?10000:undefined):await library.candidates(params);
   if(!response)return json({error:'Playlist inconnue.'},404);
   return json(url.pathname.endsWith('/tracks')?response:{tracks:response});
  }
  if(url.pathname==='/api/library/track-card'&&env.DECLIC_LOCAL==='true'){
   const id=url.searchParams.get('id');if(!id||id.length>360)return json({error:'Titre invalide.'},400);
   const card=await library.cardTrack(id);if(!card)return json({error:'Titre introuvable.'},404);
   const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
   const poster=card.track.work?studioPoster(card.track,await studioPosters(env,library)):null;
   if(poster)card.track={...card.track,workPoster:poster.url,workPosterSource:poster.source};
   let analysis=null,analysisError=null;
   if(card.localId&&env.musicAssistant){try{analysis=await env.musicAssistant.studio('card',{localId:card.localId});}catch(error){analysisError=error.message;}}
   return json({...card,karaoke:card.localId?env.musicAssistant?.karaoke?.info(card.localId):{status:'MP3 complet manquant'},analysis,analysisError,eveningActive:Boolean((env.eveningActive?.()??Boolean(evening.body?.active)))});
  }
  if(url.pathname==='/api/library/relations'&&env.DECLIC_LOCAL==='true'){
   const id=url.searchParams.get('id');if(!id||id.length>360)return json({error:'Titre invalide.'},400);
   const item=await library.musicRelationTrack(id);
   return item?json({result:item.result,confirmedCover:item.confirmedCover}):json({error:'Titre introuvable.'},404);
  }
  if(url.pathname==='/api/library/version-previews'&&env.DECLIC_LOCAL==='true'){
   const title=url.searchParams.get('title')?.trim(),artist=url.searchParams.get('artist')?.trim();
   if(!title||!artist||title.length>180||artist.length>180)return json({error:'Titre ou interprète invalide.'},400);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Préécoute désactivée pendant une soirée active.'},409);
   try{return json({matches:await deezerVersionPreviews(title,artist)});}
   catch{return json({error:'Deezer est momentanément indisponible.'},502);}
  }
  if(url.pathname==='/api/library/discovery'&&env.DECLIC_LOCAL==='true'){
   const query=(url.searchParams.get('q')||'').trim(),mode=url.searchParams.get('mode'),offset=Number(url.searchParams.get('offset')||0);
   if(query.length<2||query.length>(mode==='link'?500:120)||!['artist','title','keyword','year','chart','historical','link'].includes(mode)||!Number.isSafeInteger(offset)||offset<0||offset>=10000)return json({error:'Recherche invalide.'},400);
   try{
    const key='search:'+JSON.stringify([mode==='link'?query:query.toLowerCase(),mode,offset]),cached=await library.smartDiscoveryState(key,'get');
    const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active))||env.musicAutomation?.view(owner).evening)return json({error:'Découverte suspendue pendant une soirée.'},409);
    let page=cached&&Date.now()-cached.updated<86400000?cached:null;
    if(!page){page=await deezerDiscovery(query,mode,offset);await library.smartDiscoveryState(key,'set',page);}
    const rows=await library.discoveryReport(page.songs),refusals=await library.smartDiscoveryState('refused','get');
    const refused=new Set(refusals?.ids||[]);
    return json({rows:rows.filter(r=>!refused.has(r.providerId)),next:page.next,total:page.total,cached:page===cached,refused:refused.size});
   }
   catch(error){return json({error:'Recherche Deezer impossible : '+error.message},502);}
  }
  if(url.pathname==='/api/library/preview-match'&&env.DECLIC_LOCAL==='true'){
   const id=url.searchParams.get('id');if(!id||id.length>360)return json({error:'Titre invalide.'},400);
   const item=await library.previewReference(id);if(!item)return json({error:'Titre introuvable.'},404);
   try{return json(await libraryPreviewMatch(item));}catch{return json({error:'Deezer indisponible : réessayez plus tard.'},502);}
  }
  if(url.pathname==='/api/library/previews'){
   const queries=url.searchParams.getAll('q');
   if(!queries.length||queries.length>8||queries.some(q=>q.length<2||q.length>180))return json({error:'Recherche invalide.'},400);
   return json({results:await libraryPreviews(queries)});
  }
 }
 if(req.method==='POST'||req.method==='PATCH'){
  if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
  if(req.method==='POST'&&url.pathname==='/api/library/assistant'&&env.DECLIC_LOCAL==='true'&&env.musicAssistant){
   let data;
   try{data=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Demande invalide.'},400);}
   try{
    if(data?.action==='scan'){
     const batch=await env.musicAssistant.scan(data.offset??0);
     const result=await library.attachLocalMusic(batch.tracks);
     return result?json({...result,issues:batch.issues,total:batch.total,next:batch.next,paused:batch.paused}):json({error:'Limite de la bibliothèque atteinte.'},409);
    }
    if(data?.action==='enrich'){
     const pending=await library.metadataPending(),results=[];
     for(const item of pending){
      try{
       const metadata=await deezerLibraryMetadata(item);
       if(!item.year&&metadata.isrc)metadata.verifiedYear=await env.musicAssistant.musicBrainzYear(metadata.isrc,item.title,item.artist);
       results.push(metadata);
      }catch{results.push({id:item.id,metadataRetry:true});}
     }
     const processed=await library.applyMusicMetadata(results);
     return json({processed,deferred:results.filter(row=>row.metadataRetry).length,remaining:(await library.metadataPending(10000)).length});
    }
    if(['confirm-cover','confirm-curated-cover','remove-cover'].includes(data?.action)){
     if(typeof data.id!=='string'||data.id.length>360)return json({error:'Titre invalide.'},400);
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de valider les reprises.'},409);
     if(data.action==='remove-cover')return await library.removeCoverRelation(data.id)?json({ok:true}):json({error:'Paire introuvable.'},404);
     if(data.action==='confirm-curated-cover'){
      if(typeof data.otherId!=='string'||data.otherId.length>360||data.otherId===data.id)return json({error:'Autre fiche invalide.'},400);
      const result=await library.confirmCuratedPair(data.id,data.otherId);return json(result,result.ok?200:400);
     }
     if(typeof data.recordingId!=='string'||data.recordingId.length!==36)return json({error:'Enregistrement invalide.'},400);
     const result=await library.confirmCoverRelation(data.id,data.recordingId);
     return result.ok?json(result):json(result,400);
    }
    if(data?.action==='relations'){
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de chercher les reprises.'},409);
     const item=typeof data.id==='string'&&data.id.length<=360?await library.musicRelationTrack(data.id):(await library.musicRelationPending()).track;
     if(!item)return data.id?json({error:'Titre introuvable.'},404):json({processed:0,remaining:0});
     const result=await completeMusicRelation(owner,env,library,item,()=>!env.eveningActive?.(),{force:true});
     if(!result)return json({error:'Recherche interrompue ou fiche modifiée.'},409);
     return json({processed:1,result,remaining:(await library.musicRelationPending()).remaining});
    }
    if(data?.action==='choose-link'&&typeof data.id==='string'&&data.id.length<=360&&typeof data.providerId==='string'&&/^\d{1,20}$/.test(data.providerId)){
     return await library.chooseMusicLink(data.id,data.providerId)?json({ok:true}):json({error:'Référence non proposée.'},400);
    }
    if(data?.action==='classify'){
     const rows=await library.classifyMusicPending();
     if(!rows.length)return json({classified:0,remaining:0});
     const classified=await library.applyMusicClassification(rows);
     return json({classified,remaining:(await library.musicPending(10000)).length});
    }
    if(data?.action==='confirm-year'&&typeof data.id==='string'&&data.id.length<=360){
     return await library.confirmMusicYear(data.id,data.year)?json({ok:true}):json({error:'Année ou titre invalide.'},400);
    }
    return json({error:'Action inconnue.'},400);
   }catch(error){return json({error:error.message},502);}
  }
  if(req.method==='POST'&&url.pathname==='/api/library/discovery'&&env.DECLIC_LOCAL==='true'){
   let data;
   try{data=JSON.parse(await boundedText(req,16000));}catch{return json({error:'Demande invalide.'},400);}
   if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active))||env.musicAutomation?.view(owner).evening)return json({error:'Découverte suspendue pendant une soirée.'},409);
   if(data.action==='refuse'||data.action==='restore-refusals'){
    if(data.action==='restore-refusals'){await library.smartDiscoveryState('refused','delete');return json({ok:true});}
    if(!/^\d{1,20}$/.test(data.id||''))return json({error:'Référence invalide.'},400);
    const previous=await library.smartDiscoveryState('refused','get'),ids=[...new Set([...(previous?.ids||[]),data.id])];
    if(ids.length>10000)return json({error:'Limite des refus atteinte.'},409);
    await library.smartDiscoveryState('refused','set',{ids});return json({ok:true});
   }
   if(!Array.isArray(data?.ids)||!data.ids.length||data.ids.length>8||new Set(data.ids).size!==data.ids.length||data.ids.some(id=>typeof id!=='string'||!/^\d{1,20}$/.test(id)))return json({error:'Sélection invalide.'},400);
   const targets=data.playlists||[];
   if(!Array.isArray(targets)||targets.length>20)return json({error:'Playlists invalides.'},400);
   const saved=targets.length?(await library.savedPlaylists()):[];
   if(targets.some(id=>!saved.some(p=>p.id===id&&p.kind==='classic')))return json({error:'Choisissez des playlists classiques.'},400);
   const fetched=await Promise.allSettled(data.ids.map(deezerDiscoveryTrack));
   const songs=fetched.filter(result=>result.status==='fulfilled').map(result=>result.value);
   const result=await library.importDiscoveredTracks(songs);
   if(!result)return json({error:'Limite de la bibliothèque atteinte.'},409);
   for(const id of targets){const tracks=result.results.filter(r=>r.id).map(r=>r.id);if(tracks.length)await library.smartCommand({action:'add',id,tracks});}
   const failures=data.ids.filter((_,index)=>fetched[index].status==='rejected').map(providerId=>({providerId,status:'failed'}));
   return json({results:[...result.results,...failures]});
  }
  if(req.method==='POST'&&url.pathname==='/api/library/deezer-import'&&env.DECLIC_LOCAL==='true'){
   let data;
   try{data=JSON.parse(await boundedText(req,60000));}catch{return json({error:'Demande invalide.'},400);}
   const action=data?.action;
   if(action==='status')return json({job:await library.deezerJobView()});
   if(action==='undo')return await library.undoImport()?json({ok:true}):json({error:'Aucun import à annuler.'},409);
   if(['prepare','start','step','apply','commit-simple'].includes(action)){
    const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant d’importer des chansons.'},409);
   }
   if(action==='rename'){const result=await library.renameDeezerPlaylist(data.id,data.name);return json(result,result.error?400:200);}
   if(action==='commit-simple'){const result=await library.commitDeezerSimple(data.jobId,data.skipped);return json(result,result.error?409:200);}
   if(action==='start'){
    const result=await library.startDeezerJob(data.jobId,data.skipped);
    return json(result,result.error?409:200);
   }
   if(action==='step'){
    const batch=await library.deezerJobBatch(data.jobId);
    if(!batch)return json({error:'Import introuvable ou terminé. Rechargez la progression.'},409);
    const albumCache=new Map(),metadata=[];
    for(const song of batch.songs){
     try{
      const row=await deezerLibraryMetadata({id:song.providerId,title:song.title,artist:song.artist,deezerId:song.providerId},albumCache);
      if(!row.providerId){metadata.push({providerId:song.providerId,metadataRetry:true});continue;}
      if(row.isrc&&!row.metadataRetry&&env.musicAssistant)try{row.verifiedYear=await env.musicAssistant.musicBrainzYear(row.isrc,song.title,song.artist);}catch{}
      metadata.push(row);
     }catch{metadata.push({providerId:song.providerId,metadataRetry:true});}
    }
    const result=await library.finishDeezerBatch(data.jobId,batch.revision,metadata);
    return json(result,result.error?409:200);
   }
   if(!['prepare','inspect','apply'].includes(action))return json({error:'Action inconnue.'},400);
   let id,source;
   try{id=await resolveDeezerPlaylist(data.id);source=await deezerLibraryPlaylist(id);}
   catch(error){return json({error:'Import Deezer impossible : '+error.message},502);}
   const result=action==='prepare'?await library.prepareDeezerJob(source):action==='inspect'?await library.inspectImport(source):await library.importDeezer(source);
   return result?json(result):json({error:'Limite de la bibliothèque atteinte.'},409);
  }
  if(req.method==='POST'&&url.pathname==='/api/library/card-artwork'&&env.DECLIC_LOCAL==='true'){
   try{
    const data=JSON.parse(await boundedText(req,360000));
    if(typeof data.id!=='string'||data.id.length>360||typeof data.revision!=='string')return json({error:'Fiche invalide.'},400);
    const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de corriger les pochettes.'},409);
    if(data.action==='search'){
     const item=await library.previewReference(data.id);
     if(!item)return json({error:'Titre introuvable.'},404);
     const result=await libraryPreviewMatch(item);
     return json(result);
    }
    const asset=data.image?await uploadedCardArtwork(data.image):null;
    const url=asset?'/api/music/card-artwork/'+owner+'/'+asset.id+'.jpg':env.musicResources?await env.musicResources.prepareUrl(data.url):cardArtworkUrl(data.url);
    if(!url||(!asset&&!url.startsWith('https://')&&!env.musicResources?.has(url)))return json({error:'Adresse HTTPS ou image locale requise.'},400);
    const result=await library.saveMusicCorrection(data.id,{artwork:url},data.revision,asset,asset?'Import depuis l’ordinateur':'Lien image validé');
    return json(result,result.ok?200:409);
   }catch(error){return json({error:error.message},400);}
  }
  if(req.method==='POST'&&url.pathname==='/api/library/deezer-enrichment'&&env.DECLIC_LOCAL==='true'){
   let data;try{data=JSON.parse(await boundedText(req,8192));}catch{return json({error:'Demande invalide.'},400);}
   if(typeof data?.id!=='string'||data.id.length>360||!['inspect','apply'].includes(data.action)||typeof data.link!=='string'||!data.link.trim()||data.link.length>500)return json({error:'Lien ou fiche invalide.'},400);
   const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de corriger les fiches.'},409);
   const card=await library.cardTrack(data.id);if(!card)return json({error:'Titre introuvable.'},404);
   const raw=data.link.trim();
   let key=raw;
   try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['www.deezer.com','deezer.com','m.deezer.com'].includes(u.hostname))key=u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?track\/(\d{1,20})\/?$/i)?.[1]||raw;}catch{}
   if(data.action==='apply'){
    const result=await library.applyDeezerEnrichment(data.id,key,data.token,data.revision,data.selected,data.confirmed===true);
    return json(result,result.ok?200:409);
   }
   let record=data.force===true?null:await library.deezerEnrichmentCache(key);
   if(record?.hit?.isrc&&record.hit.statuses?.originalYear==='temporary')record=null;
   const cached=Boolean(record);
   if(!record){
    let result;
    try{
     const hit=await resolveManualDeezerTrack(raw,{enrich:true});
     if(hit.isrc&&env.musicAssistant){
      try{hit.firstRecordingReleaseYear=await env.musicAssistant.musicBrainzYear(hit.isrc,hit.title,hit.artist,{strict:true})||null;hit.originalYear=hit.versionType&&!['studio','remaster','radio'].includes(hit.versionType)?null:hit.firstRecordingReleaseYear;hit.statuses.originalYear=hit.originalYear?'found':'missing';}
      catch{hit.statuses.originalYear='temporary';}
     }else hit.statuses.originalYear='missing';
     for(const row of enrichmentProposal({},hit).fields)hit.statuses[row.field]=row.status;
     hit.statuses.audio=hit.preview?'found':'missing';
     result={hit,status:'found'};
    }catch(error){
     const status=error.invalidLink?'invalid':error.providerCode===800?'missing':'temporary';
     result={status,error:status==='temporary'?'Service Deezer momentanément indisponible. Réessayez explicitement.':error.message};
    }
    record=await library.rememberDeezerEnrichment(key,result);
   }
   if(!record.hit)return json({...record,cached},200);
   return json({...record,cached,revision:card.revision,...enrichmentProposal(card.track,record.hit)});
  }
  if(req.method==='POST'&&url.pathname==='/api/library/manual-preview'&&env.DECLIC_LOCAL==='true'){
   let data;try{data=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Demande invalide.'},400);}
   if(typeof data?.id!=='string'||data.id.length>360||!['inspect','confirm'].includes(data.action)||typeof data.link!=='string'||data.link.length>500)return json({error:'Lien ou fiche invalide.'},400);
   const item=await library.previewReference(data.id);
   if(!item)return json({error:'Titre introuvable.'},404);
   try{
    const hit=await resolveManualDeezerTrack(data.link);
    if(data.action==='inspect')return json({hit});
    if(!hit.preview&&typeof data.revision!=='string')return json({error:'Ouvrez la fiche pour confirmer une version sans extrait.'},409);
    const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de confirmer l’association.'},409);
    const result=await library.saveMusicCorrection(data.id,{deezerAssociation:{id:hit.id,hasPreview:Boolean(hit.preview),explicit:hit.explicit,album:hit.album,albumId:hit.albumId,isrc:hit.isrc,releaseYear:hit.releaseYear,artwork:hit.artwork}},data.revision,null,'Deezer, association confirmée');
    return result.ok?json({hit,ok:true}):json(result,409);
   }catch(error){return json({error:error.message},400);}
  }
  if(req.method==='POST'&&url.pathname==='/api/library/preview-retry'&&env.DECLIC_LOCAL==='true'){
   let data;try{data=JSON.parse(await boundedText(req,2048));}catch{return json({error:'Demande invalide.'},400);}
   if(typeof data?.id!=='string'||data.id.length>360||!['provider','playback','unavailable','success'].includes(data.reason))return json({error:'État de lecture invalide.'},400);
   if(!await library.previewReference(data.id))return json({error:'Titre introuvable.'},404);
   if(data.reason==='success'){await library.clearPreviewFailure(data.id);return json({ok:true});}
   const retry=await library.recordPreviewFailure(data.id,data.reason);
   return retry?json(retry):json({error:'Nouvelle tentative impossible.'},409);
  }
  if(req.method==='POST'&&url.pathname==='/api/library/verified-preview'&&env.DECLIC_LOCAL==='true'){
   let data;
   try{data=JSON.parse(await boundedText(req,2048));}
   catch{return json({error:'Demande invalide.'},400);}
   if(typeof data?.id!=='string'||data.id.length>360||typeof data.explicit!=='boolean'||
      (data.providerId!==null&&(typeof data.providerId!=='string'||!/^\d{1,20}$/.test(data.providerId)))){
    return json({error:'Référence d’extrait invalide.'},400);
   }
   if(data.status!==undefined&&!['verified','no-match','ambiguous','unavailable'].includes(data.status))return json({error:'Statut audio invalide.'},400);
   return await library.savePreview(data.id,data.providerId,data.explicit,data.status)
    ?json({ok:true}):json({error:'Titre introuvable.'},404);
  }
  if(req.method==='POST'&&url.pathname==='/api/library/playlists'){
   let data;
   try{data=JSON.parse(await boundedText(req,16000));}
   catch{return json({error:'Demande invalide.'},400);}
   const playlist=await library.savePlaylist(data?.name,data?.filters);
   return playlist?json({playlist},201):json({error:'Vérifiez le nom, les filtres et la limite de 100 playlists.'},400);
  }
  if(req.method==='POST'&&url.pathname==='/api/library/refresh'){
   return json({import:await library.refresh(true)},202);
  }
  if(req.method==='POST'&&url.pathname==='/api/library/classification-transfer'&&env.DECLIC_LOCAL==='true'){
   let data;try{data=JSON.parse(await boundedText(req,32*1024*1024));}catch{return json({error:'Fichier JSON invalide ou trop volumineux (32 Mio maximum).'},400);}
   if(!['inspect','apply','undo'].includes(data?.action))return json({error:'Action invalide.'},400);
   if(data.action!=='inspect'){
    const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
    if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de modifier la classification.'},409);
   }
   // Only consult the provider's JSON catalogue for explicitly proposed media. Never
   // use arbitrary URLs or download audio during an external catalogue audit.
   const verifiedMedia={};
   if(data.action!=='undo'&&data.bundle?.schema==='declic-classification-patch-v2'&&Array.isArray(data.bundle.corrections)&&data.bundle.corrections.length<=10000){
    const selected=data.action==='apply'?new Set(Array.isArray(data.selected)?data.selected:[]):null;
    const ids=new Set();
    for(const entry of data.bundle.corrections){
     if(!entry?.changes||selected&&!selected.has(entry.id))continue;
     const id=Object.hasOwn(entry.changes,'deezerId')?entry.changes.deezerId:entry.changes.artwork===true?entry.base?.media?.deezerId:null;
     if(typeof id==='string'&&/^\d{1,20}$/.test(id))ids.add(id);
    }
    if(ids.size>25)return json({error:'25 références Deezer maximum par fichier de retour. Répartissez les propositions de médias en plusieurs lots.'},400);
    const list=[...ids];
    for(let i=0;i<list.length;i+=3){
     await Promise.all(list.slice(i,i+3).map(async id=>{
      try{verifiedMedia[id]=await resolveManualDeezerTrack(id);}catch{ /* Unavailable: refused by the import planner. */ }
     }));
    }
    // A session could have started while waiting for the catalogue.
    if(data.action==='apply'&&ids.size){
     const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
     if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de modifier le catalogue.'},409);
    }
   }
   const result=data.action==='inspect'?await library.classificationInspect(data.bundle,data.allowManual===true,verifiedMedia):data.action==='apply'?await library.classificationApply(data.bundle,data.selected,data.allowManual===true,verifiedMedia):await library.classificationUndo();
   return json(result,result.error?400:200);
  }
  if(req.method==='PATCH'&&url.pathname==='/api/library/correction'&&env.DECLIC_LOCAL==='true'){
   let data;
   try{data=JSON.parse(await boundedText(req,8192));}catch{return json({error:'Demande invalide.'},400);}
   if(typeof data?.id!=='string'||data.id.length>360||!['save','reset','restore','unlock'].includes(data.action))return json({error:'Correction invalide.'},400);
   const evening=await env.ROOMS.getByName('host:'+await digest(credential)).evening('GET',{});
   if((env.eveningActive?.()??Boolean(evening.body?.active)))return json({error:'Clôturez la soirée avant de corriger les fiches musicales.'},409);
   if(['restore','unlock'].includes(data.action)){
    const result=await library.changeCardProtection(data.id,data.action,data.field,data.revision);
    return json(result,result.ok?200:409);
   }
   if(data.revision!==undefined){
    const card=await library.cardTrack(data.id);
    if(!card||card.revision!==data.revision)return json({error:'Fiche modifiée depuis son ouverture. Rechargez-la.'},409);
   }
   if(data.action==='reset')return await library.resetMusicCorrection(data.id)?json({ok:true}):json({error:'Titre introuvable.'},404);
   const result=await library.saveMusicCorrection(data.id,data.changes,data.revision,null,undefined,typeof data.revision==='string'&&data.sameRecording===true);
   return result.ok?json(result):json(result,400);
  }
  if(req.method==='PATCH'&&url.pathname==='/api/library/tracks'){
   let data;
   try{data=JSON.parse(await boundedText(req,4*1024*1024));}
   catch{return json({error:'Demande invalide.'},400);}
   const ids=data?.ids??[data?.id];
   if(env.DECLIC_LOCAL!=='true'&&ids?.length!==1)return json({error:'Suppression groupée réservée au studio local.'},400);
   if(!Array.isArray(ids)||!ids.length||ids.length>10000||ids.some(id=>typeof id!=='string'||!id.length||id.length>360)||typeof data?.excluded!=='boolean')return json({error:'Titre invalide.'},400);
   // Preserve the historical single-reference API; new Studio deletion is protected during a show.
   if(Array.isArray(data.ids)){
    const evening=await env.ROOMS.getByName('host:'+owner).evening('GET',{});
    if(env.eveningActive?.()??Boolean(evening.body?.active))return json({error:'Clôturez la soirée avant de modifier le catalogue.'},409);
   }
   const result=await library.setExcludedMany(ids,data.excluded);
   return json(result,result.ok?200:404);
  }
 }
 return json({error:'Route de bibliothèque inconnue.'},404);
}
export default {
 automationRun,
 async fetch(req,env){
  try{
   const url=new URL(req.url);
   if(env.singing&&['/api/singing','/api/singing/host'].includes(url.pathname)){
    if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée.'},403);
    const host=url.pathname.endsWith('/host');
    const credential=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    if(host&&!credential)return json({error:'Accès animateur requis.'},403);
    try{
     const data=JSON.parse(await boundedText(req,1024));
     const owner=host?await digest(credential):null;
     if(owner&&data.action==='open'&&!env.eveningAuthorized(env.eveningOwner(owner),owner))return json({error:'Soirée réservée à une autre régie.'},403);
     return json(env.singing(data,owner,url,env.singingPeer));
    }catch(error){return json({error:error.message},400);}
   }
   if(url.pathname.startsWith('/api/cartoucheur/'))return await cartoucheurRoute(req,env,url);
   if(url.pathname==='/api/library'||url.pathname.startsWith('/api/library/'))return await libraryRoute(req,env,url);
   if(url.pathname==='/api/evening')return await eveningRoute(req,env,url);
   if(req.method==='GET'&&url.pathname.startsWith('/api/music/'))return musicRoute(req);
   if(url.pathname==='/api/health')return json({ok:true,version:'0.8.0'});
   if(req.method==='POST'&&url.pathname==='/api/rooms'){
    if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée'},403);
    if(Number(req.headers.get('Content-Length'))>150000)return json({error:'Partie trop volumineuse'},413);
    let data;try{data=JSON.parse(await boundedText(req,150000));}catch{return json({error:'Demande de jeu invalide ou trop volumineuse.'},400);}
    if(!validCode(data?.room)||!hostToken(data.token))return json({error:'Accès animateur refusé.'},403);
    const retired=retiredGameMessage(data.musicGame);if(retired)return json({error:retired},400);
    data=clickAnswers(data,true);
    const mountain=data.musicGame==='tyrolien';
    if(mountain){
     if(!Array.isArray(data.questions)||data.questions.some(q=>q?.kind!=='audio'||
        q.target!==undefined&&!['title','artist','both','screenWork'].includes(q.target))||data.input!=='qcm'){
      return json({error:'Choisissez des extraits musicaux et des réponses en QCM.'},400);
     }
     const {duration,titlePoints,artistPoints,speed,streak,jokers,listening,autoHost,autoNext,autoNextSeconds}=data.settings||{};
     data.settings={duration,titlePoints,artistPoints,speed:false,streak,jokers,listening,autoHost,autoNext,autoNextSeconds};
    }
    if(!Array.isArray(data.questions)||data.questions.length<1||data.questions.length>100)return json({error:'Choisissez entre 1 et 100 questions.'},400);
    if(data.questions.some(q=>q?.universe!=='music'&&!(q?.universe==='film'&&q.target==='soundtrack')))return json({error:'Choisissez un jeu musical.'},400);
    for(const q of data.questions){if(typeof q.answer!=='string'||!q.answer.trim()||q.answer.length>180||typeof q.prompt!=='string'||q.prompt.length>300||!Array.isArray(q.options)||q.options.length>(q.target==='soundtrack'?5:4)||q.options.some(o=>typeof o!=='string'||o.length>180)||!q.options.includes(q.answer)||!Number.isFinite(q.duration)||q.duration<5||q.duration>90||!Number.isFinite(q.points)||q.points<1||q.points>1000)return json({error:'Question invalide : vérifiez les réponses, les points et la durée.'},400);}
    if(data.questions.some(q=>q.kind==='lyrics'&&(!Number.isFinite(q.cutAt)||q.cutAt<.1||q.cutAt>30||q.cutAt>=q.duration)))return json({error:'Choisissez une coupure entre 0,1 et 30 secondes, avant la fin de la manche.'},400);
    const isCardCover=url=>env.DECLIC_LOCAL==='true'&&Boolean(cardArtworkUrl(url))&&(!url.startsWith('/api/music/resources/')||env.musicResources?.has(url));
    const isCoverUrl=url=>typeof url==='string'&&url.length<=500&&(isCardCover(url)||/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//i.test(url)||(env.DECLIC_LOCAL==='true'&&/^\/api\/music\/artwork\/[a-f0-9]{64}\.jpg$/.test(url)&&env.musicAssistant?.hasArtwork?.(url.slice(-68,-4))));
    if(data.questions.some(q=>q.target==='coverChoice'&&(data.input!=='qcm'||!Array.isArray(q.optionArtwork)||q.optionArtwork.length!==4||q.options.join(',')!=='A,B,C,D'||new Set(q.optionArtwork).size!==4||!q.optionArtwork.every(isCoverUrl)||q.optionArtwork[q.options.indexOf(q.answer)]!==q.artwork)))return json({error:'Ce jeu nécessite quatre pochettes distinctes.'},400);
    if(data.settings?.chain&&(data.input!=='qcm'||data.settings.bingo===true||data.settings.survival===true||data.questions.length<4))return json({error:'Ce jeu nécessite au moins quatre questions en QCM.'},400);
    if(data.settings?.bingo&&(data.input!=='qcm'||data.settings.survival===true||![BINGO_CARD_SIZE,BINGO_DRAW_SIZE].includes(data.questions.length)||data.questions.some(q=>q.kind!=='audio'||typeof q.title!=='string'||!q.title.trim()||typeof q.artist!=='string'||!q.artist.trim())||new Set(data.questions.map(q=>String(q.id).slice(0,80))).size!==data.questions.length))return json({error:'Le bingo nécessite 40 extraits distincts (16 pour une ancienne partie) et un salon sur téléphone.'},400);
    if(data.settings?.timelineMode){
     const validModes=['collective','individual'];
     const anchor=data.settings.timelineAnchor;
     const validSong=song=>typeof song?.id==='string'&&song.id.length>0&&song.id.length<=80&&
      typeof song.title==='string'&&song.title.trim()&&song.title.length<=180&&
      typeof song.artist==='string'&&song.artist.trim()&&song.artist.length<=180&&
      Number.isInteger(song.year)&&song.year>=1900&&song.year<=new Date().getFullYear();
     if(!validModes.includes(data.settings.timelineMode)||data.input!=='qcm'||!validSong(anchor)||
        data.questions.length<5||data.questions.some(q=>q.target!=='timeline'||q.kind!=='audio'||!validSong(q))||
        new Set([anchor.id,...data.questions.map(q=>q.id)]).size!==data.questions.length+1){
      return json({error:'Choisissez au moins cinq extraits et une chanson de départ datés.'},400);
     }
     const {id,title,artist,year}=anchor;
     data.settings={
      timelineMode:data.settings.timelineMode,timelineAnchor:{id,title,artist,year},
      jokers:data.settings.jokers===true,autoHost:data.settings.autoHost===true,autoNext:data.settings.autoNext===true,autoNextSeconds:data.settings.autoNextSeconds
     };
    }
    const allowedTargets=['both','title','artist','cover','artistTitle','coverChoice','timeline','coversQuiz','soundtrack','screenWork'];
    const knownPoster=url=>typeof url==='string'&&url.length<=500&&(env.musicResources?.has(url)||/^https:\/\/(?:(?:www\.originalfilmart\.com|printedoriginals\.com)\/cdn\/shop\/|static\.tvmaze\.com\/uploads\/images\/(?:original_untouched|medium_portrait)\/\d+\/\d+\.jpg$|image\.tmdb\.org\/t\/p\/w(?:342|500)\/[A-Za-z0-9_-]+\.(?:jpg|png|webp)$|m\.media-amazon\.com\/images\/M\/[A-Za-z0-9._%@=+-]+\.jpg$|upload\.wikimedia\.org\/wikipedia\/commons\/)/i.test(url));
    data.questions=data.questions.map(q=>({id:String(q.id).slice(0,80),universe:q.target==='soundtrack'?q.universe:'music',cutAt:q.kind==='lyrics'?q.cutAt:undefined,kind:['audio','image','question','lyrics'].includes(q.kind)?q.kind:'question',prompt:q.prompt,answer:q.answer,explanation:typeof q.explanation==='string'?q.explanation.slice(0,1500):undefined,theme:typeof q.theme==='string'?q.theme.slice(0,80):undefined,credit:normalizeQuizCredit(q.credit),aliases:(Array.isArray(q.aliases)?q.aliases:[]).filter(v=>typeof v==='string').slice(0,15).map(v=>v.slice(0,180)),options:q.options,trackId:typeof q.trackId==='string'||Number.isSafeInteger(q.trackId)?String(q.trackId).slice(0,100):undefined,clipStart:env.DECLIC_LOCAL==='true'&&typeof q.trackId==='string'&&/^local-[a-f0-9]{32}$/.test(q.trackId)&&Number.isInteger(q.clipStart)&&q.clipStart>=0&&q.clipStart<=899?q.clipStart:undefined,genre:typeof q.genre==='string'?q.genre.slice(0,80):undefined,year:Number.isInteger(q.year)&&q.year>=1900&&q.year<=2100?q.year:undefined,otherYear:Number.isInteger(q.otherYear)&&q.otherYear>=1900&&q.otherYear<=2100?q.otherYear:undefined,otherArtwork:isCoverUrl(q.otherArtwork)?q.otherArtwork:undefined,otherTitle:typeof q.otherTitle==='string'?q.otherTitle.slice(0,180):undefined,timelineWork:q.target==='timeline'&&q.timelineWork===true,timeline:q.target==='timeline'&&Array.isArray(q.timeline)?q.timeline.filter(v=>typeof v==='string').slice(0,3).map(v=>v.slice(0,180)):undefined,optionArtwork:q.target==='coverChoice'?q.optionArtwork:undefined,duration:q.duration,points:q.points,title:typeof q.title==='string'?q.title.slice(0,180):undefined,artist:typeof q.artist==='string'?q.artist.slice(0,180):undefined,titleAliases:(Array.isArray(q.titleAliases)?q.titleAliases:[]).filter(v=>typeof v==='string').slice(0,10).map(v=>v.slice(0,180)),artistAliases:(Array.isArray(q.artistAliases)?q.artistAliases:[]).filter(v=>typeof v==='string').slice(0,10).map(v=>v.slice(0,180)),target:allowedTargets.includes(q.target)?q.target:'title',workPoster:['screenWork','soundtrack'].includes(q.target)&&knownPoster(q.workPoster)?q.workPoster:undefined,workPosterSource:typeof q.workPosterSource==='string'?q.workPosterSource.slice(0,150):undefined,emoji:typeof q.emoji==='string'?q.emoji.slice(0,80):undefined,artwork:isCoverUrl(q.artwork)?q.artwork:undefined,link:typeof q.link==='string'&&/^https:\/\/www\.deezer\.com\//.test(q.link)?q.link:undefined,provider:q.provider==='Deezer'?'Deezer':q.provider==='MP3 local'&&env.DECLIC_LOCAL==='true'?'MP3 local':undefined}));
    if(uniqueMusicQuestions(data.questions).length!==data.questions.length)return json({error:'La sélection contient des chansons en double. Relancez la préparation avec des titres distincts.'},400);
    const randomTeamCount=Number.isInteger(data.randomTeamCount)&&data.randomTeamCount>=2&&data.randomTeamCount<=MAX_PARTICIPANTS&&
     !data.settings?.bingo&&!data.settings?.survival&&!data.settings?.timelineMode&&!data.settings?.chain&&data.input!=='buzzer'?data.randomTeamCount:0;
    const musicGame=MUSIC_GAME_IDS.includes(data.musicGame)?data.musicGame:undefined;
    const setup={playlist:Array.isArray(data.playlist)?data.playlist.filter(value=>typeof value==='string').slice(0,30).map(value=>value.slice(0,160)):[],mountain:mountain?mountainSettings(data.mountain):undefined,teamPlay:mountain?!data.mountain?.individual:data.teamPlay===true&&Boolean(randomTeamCount),musicGame,showTheme:typeof data.showTheme==='string'&&/^[a-z-]{1,20}$/.test(data.showTheme)?data.showTheme:undefined,showAnimations:data.showAnimations!==false,randomTeamCount,questions:data.questions,input:data.input==='buzzer'?'buzzer':'qcm',settings:data.settings&&typeof data.settings==='object'?data.settings:{},effect:['normal','fast','slow','chipmunk','reverse','image'].includes(data.effect)?data.effect:'normal'};
    const status=await env.ROOMS.getByName(data.room).prepare(setup,await digest(data.token));
    return status===200?json({code:data.room,token:data.token}):json({error:status===404?'Cette soirée a expiré. Créez une nouvelle soirée.':status===403?'Accès animateur refusé.':'Terminez le jeu en cours avant de changer de jeu.'},status);
   }
   const m=url.pathname.match(/^\/api\/rooms\/([A-Z2-9]{8})$/);
   if(m){
    if(req.headers.get('Upgrade')!=='websocket'&&req.method==='GET'){
     const available=await env.ROOMS.getByName(m[1]).roomAvailable();
     return available?new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
      :json({error:'Cette partie est introuvable ou a expiré.'},404);
    }
    if(req.headers.get('Upgrade')!=='websocket')return json({error:'Connexion WebSocket attendue'},426);
    if(req.headers.get('Origin')!==url.origin)return json({error:'Origine refusée'},403);
    return env.ROOMS.getByName(m[1]).fetch(req);
   }
   if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Méthode non autorisée',{status:405});
   if(url.pathname==='/solo.html')return Response.redirect(new URL('/',url),302);
   const path=['/','/join','/tv','/cartoucheur'].includes(url.pathname)?'/index.html':url.pathname;
   const asset=ASSETS[path];if(!asset)return new Response('Introuvable',{status:404});
   const body=req.method==='HEAD'?null:asset.base64?Uint8Array.from(atob(asset.body), char=>char.charCodeAt(0)):asset.body;
   return new Response(body,{headers:{'Content-Type':asset.type,'Cache-Control':env.DECLIC_LOCAL==='true'?'no-store':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self'"+(asset.scriptHashes?.length?' '+asset.scriptHashes.join(' '):'')+"; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://*.dzcdn.net https://*.deezer.com https://www.originalfilmart.com https://printedoriginals.com https://static.tvmaze.com https://image.tmdb.org https://upload.wikimedia.org https://m.media-amazon.com"+(env.DECLIC_LOCAL==='true'?' https:':'')+"; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'"}});
  }catch(e){if(!env.recordDiagnostic)console.error(JSON.stringify({event:'request_error'}));return json({error:'Impossible de traiter cette demande.'},500);}
 }
};
// Old written rounds stored title choices for a combined title/artist question.
function clickAnswers(room,preparing=false){
 if(room.input==='buzzer'||!Array.isArray(room.questions))return room;
 if(room.input!=='text'&&(!preparing||!room.questions.some(q=>q?.target==='both')))return room;
 return {...room,input:'qcm',questions:room.questions.map(q=>q?.target==='both'
  ?{...q,target:'title',prompt:'Quel est le titre de cet extrait ?'}:q)};
}

export class PartyRoom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));}
 // A host object stores one active room and a recoverable lifecycle operation.
 async evening(method,data){
  const run=(this.lifecycle||Promise.resolve()).then(()=>this.updateEvening(method,data));
  this.lifecycle=run.catch(()=>{});
  return run;
 }
 async updateEvening(method,data){
  const storage=this.ctx.storage, rooms=this.env.ROOMS;
  const reply=(body,status=200)=>({body,status});
  const conflict=()=>reply({error:'La soirée a changé dans un autre onglet. Rechargez son état.'},409);
  let active=await storage.get('active')||null;
  let pending=await storage.get('pending');
  if(pending){
   active=await this.finishEvening(pending);
  }
  if(method==='GET'){
   if(data.archive)return reply({error:'Les anciennes soirées ne sont plus conservées.'},404);
   if(data.history)return reply({history:[]});
   return reply({active});
  }
  if(method==='DELETE'&&Object.hasOwn(data,'archive'))return reply({error:'Les anciennes soirées ne sont plus conservées.'},404);

  if(method==='POST'&&data.adopt){
   if(active)return reply({active});
   const {code,token}=data.adopt;
   if(!validCode(code)||!hostToken(token))return reply({error:'Accès animateur refusé.'},403);
   const hash=await digest(token);
   if(!await rooms.getByName(code).adoptRoom(hash))return reply({active:null});
   active={code,token};
   await storage.put('active',active);
   return reply({active});
  }
  if(method==='POST'&&active?.operation===data.id)return reply({active});
  if((active?.code||null)!==data.expected)return conflict();
  if(method==='DELETE'){
   if(!active)return reply({active:null});
   pending={old:{code:active.code,token:active.token,usb:active.usb?.state,usbGames:active.usbGames,startedAt:active.startedAt},next:null};
  }else{
   if(!hostToken(data.id))return reply({error:'Identifiant de création invalide.'},400);
   let code=roomCode();
   while(code===active?.code)code=roomCode();
   pending={old:active&&{code:active.code,token:active.token,usb:active.usb?.state,usbGames:active.usbGames,startedAt:active.startedAt},next:{code,token:crypto.randomUUID(),operation:data.id,startedAt:Date.now()}};
  }
  await storage.put('pending',pending);
  return reply({active:await this.finishEvening(pending)});
 }
 async finishEvening(pending){
  const storage=this.ctx.storage, rooms=this.env.ROOMS;
  if(pending.next){
   const {code,token}=pending.next;
   const initialized=await rooms.getByName(code).initialize({questions:[],input:'qcm',effect:'normal',hostHash:await digest(token),code,managed:true});
   if(!initialized){
    await storage.delete('pending');
    throw Error('Code de soirée déjà utilisé.');
   }
  }
  if(pending.old){
   const {code,token}=pending.old;
   const room=rooms.getByName(code), hash=await digest(token);
   const status=await room.removeRoom(hash);
   if(status===403)throw Error('Accès à la soirée précédente refusé.');
  }
  await storage.transaction(async tx=>{
   if(pending.next)await tx.put('active',pending.next);
   else await tx.delete('active');
   await tx.delete('pending');
  });
  return pending.next;
 }
 async initialize(data){
  const existing=await this.ctx.storage.get('room');
  if(existing)return data.managed&&existing.hostHash===data.hostHash;
  const expires=data.managed?undefined:Date.now()+86400000;
  await this.ctx.storage.put('room',{...createGame(data.questions,[],'phone',data.input,data.settings),effect:data.effect,hostHash:data.hostHash,code:data.code,expires});
  if(expires)await this.ctx.storage.setAlarm(expires);
  return true;
 }
 async adoptRoom(hostHash){
  const room=await this.ctx.storage.get('room');
  if(!room||room.expires<=Date.now()||room.hostHash!==hostHash)return false;
  delete room.expires;
  await this.ctx.storage.put('room',room);
  await this.schedule(room);
  return true;
 }
 async removeRoom(hostHash){
  const room=await this.ctx.storage.get('room');
  if(!room)return 404;
  if(room.hostHash!==hostHash)return 403;
  await this.ctx.storage.deleteAll();
  await this.ctx.storage.deleteAlarm();
  for(const ws of this.ctx.getWebSockets())ws.close(4001,'Soirée terminée');
  return 200;
 }
 async schedule(room,storage=this.ctx.storage){
  const at=karaokeActive(room)?room.karaokeRound.endAt:room.tyrolien?room.tyrolien.nextAt:room.phase==='playing'?room.endAt:room.nextAt;
  const wheel=room.roulette;
  const wheelAlarm=wheel&&(wheel.preview?null:wheel.stopAt===null?wheel.deadline:wheel.revealAt>Date.now()?wheel.revealAt:rouletteAdvanceAt(wheel));
  const alarm=Math.min(at||Infinity,room.expires||Infinity,wheelAlarm||Infinity);
  if(Number.isFinite(alarm))await storage.setAlarm(alarm);
  else await storage.deleteAlarm();
 }
 completedTeamGames(room){
  const history=room.teamResults||[];
  if(room.phase!=='finished')return history;
  if(room.tyrolien?.round||room.mountain?.teams.length){
   const ty=room.mountain||room.tyrolien;
   const order=[...(ty.winner?[ty.winner]:[]),...ty.eliminated.slice().reverse()];
   const offset=ty.teams.length-order.length;
   const groups=ty.teams.map(team=>({name:team.name,icon:team.icon,color:team.color,
    position:team.position,rank:order.includes(team.id)?offset+order.indexOf(team.id)+1:null}))
    .sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity));
   return [...history,{game:'tyrolien',groups}];
  }
  if(room.randomTeamAssignments)return [...history,{game:room.musicGame,groups:this.classicTeamScores(room)}];
  return history;
 }
 classicTeamScores(room){
  const groups=Array.from({length:room.randomTeamCount},(_,id)=>({name:'Équipe '+(id+1),...room.roundTeamIdentities?.[id],id,score:0}));
  for(const player of room.teams){
   const group=groups[room.randomTeamAssignments[player.id]];
   if(group)group.score+=player.score;
  }
  return groups.sort((left,right)=>right.score-left.score||left.id-right.id);
 }
 async prepare(data,hostHash){
  const prepared=await this.ctx.storage.transaction(async tx=>{
   const current=await tx.get('room');
   if(!current||current.expires<=Date.now())return {status:404};
   if(current.hostHash!==hostHash)return {status:403};
   if(!['lobby','finished'].includes(current.phase))return {status:409};
   if(current.hostPlayer&&data.input==='buzzer')return {status:409};
   const next={
    ...createGame(data.questions,current.teams,'phone',data.input,data.settings),
    karaokeConfig:current.karaokeConfig,karaokeStats:current.karaokeStats,
    teams:current.teams.map(({id,name,key,token,avatar})=>({id,name,key,token,avatar,score:0,streak:0})),
    teamPlan:current.teamPlan||(data.mountain?{groups:[teamIdentity(0),teamIdentity(1)],assignments:{},mode:'free',open:false,gather:false}:undefined),
    mountain:data.mountain,teamPlay:data.teamPlay,teamResults:this.completedTeamGames(current),
    musicGame:data.musicGame,playlist:data.playlist,showTheme:data.showTheme,showAnimations:data.showAnimations,randomTeamCount:data.randomTeamCount||undefined,roulettePlayers:current.roulettePlayers,completedGames:saveGameSnapshot(current),eveningTotals:eveningTotals(current),effect:data.effect,hostHash,hostPlayer:current.hostPlayer,code:current.code,expires:current.expires,revision:(current.revision||0)+1
   };
   if(!next.teamPlay&&next.teamPlan){next.teamPlan={...next.teamPlan,open:false,gather:false};}
   await tx.put('room',next);
   return {status:200,room:next};
  });
  if(prepared.room){await this.schedule(prepared.room);this.broadcast(prepared.room);}
  return prepared.status;
 }
 async pairCartoucheur(hostHash,libraryHash,tokenHash,codeHash){
  const room=await this.ctx.storage.get('room');
  const now=Date.now();
  if(!room||room.expires<=now||room.hostHash!==hostHash)return false;
  const session={hostHash,libraryHash,controllerHashes:[tokenHash],codeHash,expires:room.expires};
  await this.ctx.storage.put('cartoucheur',session);
  return true;
 }
 async connectCartoucheur(codeHash,tokenHash){
  const session=await this.ctx.storage.get('cartoucheur');
  if(!session||session.expires<=Date.now()||session.codeHash!==codeHash)return false;
  const hashes=session.controllerHashes||[session.tokenHash].filter(Boolean);
  if(hashes.length>=6&&!hashes.includes(tokenHash))return false;
  if(!hashes.includes(tokenHash))hashes.push(tokenHash);
  await this.ctx.storage.put('cartoucheur',{...session,controllerHashes:hashes});
  return true;
 }
 async cartoucheurOwner(tokenHash){
  const session=await this.ctx.storage.get('cartoucheur');
  const hashes=session?.controllerHashes||[session?.tokenHash].filter(Boolean);
  return session&&(!session.expires||session.expires>Date.now())&&hashes.includes(tokenHash)?session.libraryHash:null;
 }
 async roomAvailable(){
  const now=Date.now(),room=await this.ctx.storage.get('room'),controller=await this.ctx.storage.get('cartoucheur');
  return Boolean(room&&(!room.expires||room.expires>now)||controller&&(!controller.expires||controller.expires>now));
 }
 async fetch(req){if(!await this.roomAvailable())return json({error:'Cette partie est introuvable ou a expiré.'},404);if(this.ctx.getWebSockets().length>=CONNECTION_LIMIT)return json({error:'Salon complet'},429);if(this.ctx.upgradeWebSocket)return this.ctx.upgradeWebSocket(req);const [client,server]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(server);server.serializeAttachment({role:'guest',last:0,count:0});return new Response(null,{status:101,webSocket:client});}
 send(ws,data){try{return ws.send(JSON.stringify(data))!==false;}catch{return false;}}
 eveningRanking(s){
  const showCurrent=['paused','reveal','finished','result','vote','attack'].includes(s.phase);
  const totals=showCurrent?eveningTotals(s):s.eveningTotals;
  return competitionRanking(Object.values(totals||{}),player=>player.points);
 }
 distinctions(room,ranking){return eveningDistinctions(saveGameSnapshot(room),ranking);}
 karaokeContext(s,now=Date.now()){
  const connected=[...new Set(this.ctx.getWebSockets().map(ws=>ws.deserializeAttachment()).filter(a=>a?.role==='player').map(a=>a.team))];
  const id=karaokeQuestion(s)?.trackId?.match(/^local-([a-f0-9]{32})$/)?.[1];
  const info=id&&compatibleKaraoke(s)&&this.env.musicAssistant?.karaoke?.info(id,{media:true,lyrics:true});
  return {connected,info,now};
 }
 karaokeBroadcast(s){
  const c=this.karaokeContext(s);
  for(const ws of this.ctx.getWebSockets()){
   const a=ws.deserializeAttachment();if(!['host','tv','player'].includes(a?.role))continue;
   this.send(ws,{type:'karaoke-state',revision:s.revision,karaoke:karaokeView(s,c.connected,c.info,a.role,a.team)});
  }
 }
 async recordKaraoke(s){
  const stat=s.karaokeStats?.at(-1);if(stat&&s.karaokeRound?.status==='finished')await this.env.musicAssistant?.karaoke?.record(stat).catch(()=>{});
 }
 personalHistory(history,player){
  if(this.historySource!==history){
   this.historySource=history;
   this.historyIndex=history.map(round=>{
    const byPlayer=new Map();
    for(const result of round.results){if(!byPlayer.has(result.id))byPlayer.set(result.id,[]);byPlayer.get(result.id).push(result);}
    return {round,byPlayer};
   });
  }
  return this.historyIndex.map(({round,byPlayer})=>({...round,results:byPlayer.get(player)||[]}));
 }
 sendState(ws,s,a,eveningRanking,teamPlan,awards,preparedDashboard,karaokeContext,forceFull=false){
  s=clickAnswers(s);
  const state=s.tyrolien?tyrolienView(s,a.role,a.team):a.role==='host'
   ?{...s,hostHash:undefined}:publicGame(s,a.role==='player'?a.team:undefined);
  const kc=karaokeContext||this.karaokeContext(s);
  state.karaoke=karaokeView(s,kc.connected,kc.info,a.role,a.team);
  delete state.karaokeRound;delete state.karaokeStats;delete state.karaokeLast;
  delete state.completedGames;
  delete state.archivedRounds;
  delete state.answerReceipts;
  delete state.spectatorAnswers;
  delete state.spectatorStatistics;
  state.hostPlayer=s.hostPlayer||null;
  if(a.role==='player'){
   state.hostPlayerControl=hostPlayerControl(s,a.team);
   if(['lobby','finished','paused'].includes(s.phase)&&!s.tyrolien)state.personalDashboard=playerEveningDashboard(s,a.team,preparedDashboard);
   else if(['ready','reveal'].includes(s.phase)&&!s.tyrolien&&(s.teams.some(t=>t.id===a.team&&t.eliminated)||s.mountain?.teams.some(t=>t.eliminated&&s.mountain.roster?.some(r=>r.id===a.team&&r.team===t.id)))){
    const row=roundStatistics(s.history,s.teams.filter(t=>t.id===a.team),s.archivedStats)[0];
    const result=eveningGameResult(s),personalRank=result.rows.find(r=>r.id===a.team)?.rank;
    state.personalEliminated={...row,rank:personalRank??null,teamRank:Boolean(s.mountain||s.randomTeamAssignments),spectator:s.spectatorStatistics?.[a.team]};
   }
  }
  if(a.role!=='player')delete state.spectatorPoints;
  if(a.role==='host'&&s.phase==='finished')state.spectatorTotals=s.spectatorPoints||{};
  if(a.role==='host'&&s.phase==='finished')state.eveningGameResult=eveningGameResult(s);
  if(a.role==='host'&&s.phase==='finished')state.eveningAwards=awards||this.distinctions(s,eveningRanking||this.eveningRanking(s));
  if(s.mountain){
   state.mountain=mountainView(s,a.role,a.team);
   if(a.role==='host'&&s.phase==='finished')state.gameMusicPerformance=musicPerformance([...(s.archivedRounds||[]),...s.history]);
   state.gameStatistics=s.phase==='finished'?roundStatistics(s.history,s.teams,s.archivedStats)
    .filter(row=>a.role!=='player'||row.id===a.team):undefined;
   delete state.archivedStats;
  }
  state.teamPlan=teamPlan??this.teamPlanView(s);
  state.teamPlay=s.teamPlay;
  state.roulette=rouletteView(s.roulette,Date.now(),a.team);
  state.musicGame=s.musicGame;
  if(a.role==='tv'){
   state.showPreview=s.showPreview;
   state.tvCeremony=s.tvCeremony&&['lobby','finished'].includes(s.phase)
    ?{...s.tvCeremony,ranking:eveningRanking||this.eveningRanking(s)}:null;
  }else{delete state.showPreview;if(a.role==='player')delete state.tvCeremony;}
  if(a.role==='player'&&['lobby','finished'].includes(s.phase)&&s.showPreview?.game)state.nextGame=s.showPreview.game;
  if(a.role==='host'||a.role==='tv')state.tvInvitation=s.tvInvitation===true;
  else delete state.tvInvitation;
  state.showAnimations=s.showAnimations;
  state.showTheme=s.showTheme;
  if(s.randomTeamAssignments){
   state.randomTeams=this.classicTeamScores(s);
   state.myRandomTeam=s.randomTeamAssignments[a.team];
  }
  state.teamResults=['lobby','paused','finished'].includes(s.phase)&&(a.role==='host'||a.role==='tv')?s.teamResults:undefined;
  if(a.role==='host'&&['lobby','finished'].includes(s.phase)){
   state.roulettePlayers=this.rouletteParticipants(s);
   state.playedTracks=playedTrackIds([...(s.completedGames||[]),{
    rounds:[...(s.archivedRounds||[]),...(s.history||[])],interruptedRounds:s.interruptedRounds
   }]);
  }
  if(a.role==='host'){
   state.network=this.ctx.networkSnapshot?.();
   state.connectedPlayers=(state.roulettePlayers||this.rouletteParticipants(s)).map(player=>player.id);
  }
  if(a.role==='host'||a.role==='tv'||a.role==='player'&&['lobby','paused','finished'].includes(s.phase)){
   const ranking=eveningRanking||this.eveningRanking(s);
   if(a.role==='player'){
    const rank=ranking.findIndex(team=>team.id===a.team);
    if(rank>=0)state.eveningPersonal={...ranking[rank],rank:ranking[rank].rank??rank+1};
    if(s.phase==='finished')state.personalAwards=(awards||this.distinctions(s,ranking)).filter(item=>item.id===a.team);
   }else state.eveningRanking=ranking;
  }
  if(!s.tyrolien&&a.role==='tv'){
   state.historyCount=state.history.length;
   state.history=state.history.slice(-1);
  }else if(!s.tyrolien&&a.role==='player'){
   state.history=this.personalHistory(state.history,a.team);
  }
  if(a.role==='host'){
   const id=this.displayQuestionId(s);
   state.displayedPlayers=id?[...new Set(this.ctx.getWebSockets().map(socket=>socket.deserializeAttachment())
    .filter(identity=>identity?.role==='player'&&identity.displayedQuestion===id).map(identity=>identity.team))]:[];
  }
  this.sendStateFrame(ws,a,state,forceFull);
 }
 sendStateFrame(ws,identity,state,forceFull){
  const serverTime=Date.now();
  if(identity.role!=='player'||!identity.deltaState){this.send(ws,{type:'state',serverTime,state});return;}
  this.stateFrames??=new WeakMap();
  const prior=this.stateFrames.get(ws);
  const sequence=(prior?.sequence||0)+1;
  const fields={};
  let size=0;
  for(const [key,value] of Object.entries(state)){
   const encoded=JSON.stringify(value);
   if(encoded!==undefined){fields[key]=encoded;size+=encoded.length;}
  }
  let frame={type:'state',serverTime,state,sequence};
  if(prior?.fields&&!forceFull&&size<=256000){
   const changes={},removed=[];
   for(const key of Object.keys(fields))if(fields[key]!==prior.fields[key])changes[key]=state[key];
   for(const key of Object.keys(prior.fields))if(!Object.hasOwn(fields,key))removed.push(key);
   const patch={type:'state-patch',serverTime,sequence,base:prior.sequence,changes,removed};
   // Never send a delta larger than the corresponding snapshot.
   if(JSON.stringify(patch).length<size)frame=patch;
  }
  if(this.send(ws,frame))this.stateFrames.set(ws,{sequence,fields:size<=256000?fields:null});
 }
 broadcast(s,respondingPlayer){
  clearTimeout(this.answerObserverTimer);
  this.answerObserverTimer=null;
  this.pendingAnswerState=null;
  // Full phase broadcasts supersede pending lobby updates.
  if(!respondingPlayer)this.pendingTeams=null;
  const ranking=this.eveningRanking(s);
  const kc=this.karaokeContext(s);
  const teamPlan=this.teamPlanView(s);
  const awards=s.phase==='finished'?this.distinctions(s,ranking):undefined;
  const preparedDashboard=['lobby','finished','paused'].includes(s.phase)&&!s.tyrolien?preparePlayerDashboard(s):undefined;
  for(const ws of this.ctx.getWebSockets()){
   const identity=ws.deserializeAttachment();
   if(identity?.role==='host'||identity?.role==='tv'||
      (identity?.role==='player'&&(!respondingPlayer||identity.team===respondingPlayer||hostPlayerControl(s,identity.team)))){
    this.sendState(ws,s,identity,ranking,teamPlan,awards,preparedDashboard,kc);
   }
  }
 }
 broadcastClassicAnswer(room,socket,identity){
  const player=identity.team;
  const compactGame=room.musicGame==='blind'||room.settings?.timelineMode||room.settings?.chain|| (room.musicGame==='survival'&&room.settings?.survival===true)||(room.musicGame==='bingo'&&room.settings?.bingoQcm===true);
  if(identity.compactAnswer&&compactGame&&room.input==='qcm')this.sendCompactRoundAnswer(socket,room,player);
  else this.sendState(socket,room,identity);
  if(room.spectatorAnswers?.[player])return;
  this.queueLiveObservers(room);
 }
 sendCompactRoundAnswer(socket,room,player){
  const answer=room.answers[player]||room.spectatorAnswers?.[player];
  const joker=room.teams.find(team=>team.id===player)?.joker;
  this.send(socket,{type:'round-answer',questionId:this.displayQuestionId(room),revision:room.revision,
   me:publicRoundAnswer(room,player),karaoke:(()=>{const c=this.karaokeContext(room);return karaokeView(room,c.connected,c.info,'player',player);})(),canRetry:joker?.held==='retry'&&!!answer?.attempts&&!answer.correct});
 }
 queueLiveObservers(room){
  this.pendingAnswerState=room;
  if(this.answerObserverTimer)return;
  this.answerObserverTimer=setTimeout(()=>{
   const latest=this.pendingAnswerState;
   this.answerObserverTimer=null;
   this.pendingAnswerState=null;
   if(!latest)return;
   // Players receive their own confirmation immediately. Observers only need
   // the newest snapshot during a burst of answers or votes.
   const ranking=this.eveningRanking(latest);
   for(const observer of this.ctx.getWebSockets()){
    const identity=observer.deserializeAttachment();
    if(identity?.role==='host'||identity?.role==='tv'||identity?.role==='player'&&hostPlayerControl(latest,identity.team))this.sendState(observer,latest,identity,ranking);
   }
  },75);
 }
 broadcastMountainAnswer(room,player){
  const message={type:'mountain-answer',questionId:room.questions[room.index].id,revision:room.revision};
  const count=Object.keys(room.answers).length;
  for(const socket of this.ctx.getWebSockets()){
   const identity=socket.deserializeAttachment();
   if(identity?.role==='host')this.send(socket,{...message,player,result:room.answers[player]});
   else if(identity?.role==='tv')this.send(socket,{...message,count});
   else if(identity?.role==='player'){
    if(identity.team===room.hostPlayer){
     if(identity.team===player||hostPlayerControl(room,identity.team))this.sendState(socket,room,identity);
    }else if(identity.team===player){
     if(identity.compactAnswer&&room.input==='qcm')this.sendCompactRoundAnswer(socket,room,player);
     else this.sendState(socket,room,identity);
    }
   }
  }
 }
 broadcastBingoAnswer(s,player){
  const count=Object.keys(s.answers).length;
  const result=s.answers[player];
  for(const socket of this.ctx.getWebSockets()){
   const identity=socket.deserializeAttachment();
   const message={type:'bingo-answer',index:s.index,revision:s.revision,count};
   if(identity?.role==='host')this.send(socket,{...message,player,result});
   else if(identity?.role==='tv')this.send(socket,message);
   else if(identity?.role==='player'&&identity.team===player){
    this.send(socket,{...message,me:{attempts:result.attempts,selectedSong:result.selectedSong}});
   }
  }
 }
 rouletteParticipants(room){
  const ids=new Set(this.ctx.getWebSockets().map(socket=>socket.deserializeAttachment())
   .filter(identity=>identity?.role==='player').map(identity=>identity.team));
  return room.teams.filter(team=>ids.has(team.id)).map(({id,name})=>({id,name}));
 }
 displayQuestionId(room){
  if(room.phase!=='playing')return null;
  return room.settings?.bingo?bingoQuestionId(room):room.questions[room.index]?.id;
 }
 publishPresence(room){
  const connectedPlayers=this.rouletteParticipants(room).map(player=>player.id);
  for(const socket of this.ctx.getWebSockets()){
   if(socket.deserializeAttachment()?.role==='host')this.send(socket,{type:'presence',connectedPlayers,network:this.ctx.networkSnapshot?.()});
  }
 }
 async updateRoulette(action, identity, now){
  const updated=await this.ctx.storage.transaction(async tx=>{
   const room=await tx.get('room');
   if(!room||!['lobby','finished'].includes(room.phase))throw Error('Terminez le jeu avant le tirage.');
   if(action.type==='roulette-start'&&action.kind==='game'&&Array.isArray(action.options)){
    const retired=action.options.map(option=>retiredGameMessage(option?.id)).find(Boolean);
    if(retired)throw Error(retired+' Relancez le tirage avec les jeux disponibles.');
   }
   const previous=room.roulette;
   const next=changeRoulette(previous,action,identity,this.rouletteParticipants(room),room.roulettePlayers||[],now);
   if(next===previous)return null;
   room.roulette=next;
   if(next?.player&&next.stopAt!==null&&previous?.stopAt!==next.stopAt){
    room.roulettePlayers=[...(room.roulettePlayers||[]),next.player.id];
   }
   await tx.put('room',room);
   return room;
  });
  if(updated){
   if(action.type==='roulette-vote'&&updated.roulette.stopAt===null){
    // Individual votes only update the voter, the host and the TV.
    this.broadcastWheel(updated,identity.team);
   }else{
    this.broadcastWheel(updated);
    await this.schedule(updated);
   }
  }
 }
 broadcastWheel(room,respondingPlayer){
  const now=Date.now();
  for(const socket of this.ctx.getWebSockets()){
   const identity=socket.deserializeAttachment();
   if(identity?.role&&identity.role!=='guest'&&(!respondingPlayer||identity.role!=='player'||identity.team===respondingPlayer))this.send(socket,{type:'roulette',wheel:rouletteView(room.roulette,now,identity.team)});
  }
 }
 teamPlanView(room){
  return room.teamPlan&&['lobby','paused','finished'].includes(room.phase)?teamCapacity(room.teamPlan,room.teams):null;
 }
 publishTeams(room){
  this.pendingTeams=room;
  if(this.teamPushTimer)return;
  this.teamPushTimer=setTimeout(()=>{
   this.teamPushTimer=null;
   const latest=this.pendingTeams;
   this.pendingTeams=null;
   if(!latest)return;
   const payload=JSON.stringify({type:'team-plan',teamPlan:this.teamPlanView(latest)});
   for(const socket of this.ctx.getWebSockets()){
    const role=socket.deserializeAttachment()?.role;
    if(['host','tv','player'].includes(role)){
     try{socket.send(payload);}catch{}
    }
   }
  },100);
 }
 async joinParticipant(message,now){
  return this.ctx.storage.transaction(async tx=>{
   const room=await tx.get('room');
   if(!room||room.expires<=now)throw Error('Partie expirée');
   const existing=typeof message.token==='string'?room.teams.find(player=>player.token===message.token):null;
   if(existing)return {room,player:existing,joined:false};
   if(message.token&&!message.name)throw Object.assign(Error('Ton inscription ne peut plus être retrouvée.'),{code:'player-session-missing'});
   if(room.phase!=='lobby'&&!(room.teamPlan&&room.phase==='finished'))throw Error('La partie a commencé. Rejoignez la prochaine !');
   if(room.teams.length>=PLAYER_LIMIT)throw Error(PLAYER_LIMIT+' participants maximum');
   const name=String(message.name||'').trim().slice(0,24);
   if(!name)throw Error('Entrez votre prénom');
   if(room.teams.some(player=>player.name.toLowerCase()===name.toLowerCase()))throw Error('Ce nom est déjà utilisé');
   const avatar=Number.isInteger(message.avatar)&&message.avatar>=0&&message.avatar<40?message.avatar:undefined;
   const player={id:crypto.randomUUID(),name,avatar,score:0,key:'',token:crypto.randomUUID()};
   room.teams.push(player);
   if(room.teamPlan?.mode==='auto')fillTeams(room.teamPlan,room.teams);
   await tx.put('room',room);
   return {room,player,joined:true};
  });
 }
 async updateTeamPlan(action,identity,now){
  const room=await this.ctx.storage.transaction(async tx=>{
   const latest=await tx.get('room');
   if(!latest||latest.expires<=now)throw Error('Partie expirée');
   if(!changeTeamPlan(latest,action,identity))return null;
   await tx.put('room',latest);
   return latest;
  });
  if(room)this.publishTeams(room);
 }
 async startClassic(action,now){
  const room=await this.ctx.storage.transaction(async tx=>{
   const latest=await tx.get('room');
   if(!latest||latest.expires<=now||latest.tyrolien)throw Error('Ce jeu n’est plus en attente.');
   if(latest.phase!=='lobby'||action.questionId&&action.questionId!==latest.questions[latest.index]?.id)return null;
   const minimum=latest.settings?.chain?3:latest.settings?.survival&&latest.input==='qcm'?2:1;
   if(latest.teams.length<minimum)throw Error(`Attendez au moins ${minimum} participant(s).`);
   if(latest.mountain){
    if(latest.mountain.individual){
     if(latest.teams.length<2||latest.teams.length>TYROLIEN_TEAMS)throw Error('Le Tyrolien individuel accepte 2 à 6 joueurs.');
     const groups=latest.teams.map((player,index)=>({...teamIdentity(index),name:player.name}));
     const assignments=Object.fromEntries(latest.teams.map((player,index)=>[player.id,groups[index].id]));
     startMountain(latest,{groups,assignments});
    }else startMountain(latest,startTeamPlan(latest,TYROLIEN_TEAMS));
   }else if(latest.teamPlay){
    const plan=startTeamPlan(latest);
    latest.randomTeamCount=plan.groups.length;
    latest.roundTeamIdentities=plan.groups.map(group=>({...group}));
    latest.randomTeamAssignments=Object.fromEntries(Object.entries(plan.assignments).map(([id,group])=>[id,Number(group)]));
   }else if(latest.randomTeamCount){
    if(latest.teams.length<latest.randomTeamCount)throw Error('Attendez au moins '+latest.randomTeamCount+' joueurs pour former les équipes.');
    const ids=latest.teams.map(player=>player.id);
    for(let index=ids.length-1;index>0;index--){
     const pick=rouletteIndex(index+1);
     [ids[index],ids[pick]]=[ids[pick],ids[index]];
    }
    latest.randomTeamAssignments=Object.fromEntries(ids.map((id,index)=>[id,index%latest.randomTeamCount]));
   }
   const next=applyAction(latest,action,now);
   if(next===latest)return null;
   if(next.teamPlan){next.teamPlan.gather=false;next.teamPlan.open=false;}
   await tx.put('room',next);
   await this.schedule(next,tx);
   return next;
  });
  if(room)this.broadcast(room);
 }
 async webSocketMessage(ws,msg,receivedAt=Date.now()){
  try{
   if(typeof msg!=='string'||msg.length>80000)throw Error('Message invalide');
   if(/^ping:\d{1,15}$/.test(msg)){ws.send('pong:'+msg.slice(5)+':'+Date.now());return;}
   const a=ws.deserializeAttachment()||{role:'guest'};
   if(!Number.isFinite(a.windowStart)||receivedAt-a.windowStart>=1000){
    a.windowStart=receivedAt;
    a.count=0;
   }
   a.count++;
   ws.serializeAttachment(a);
   if(a.count>12)throw Error('Trop de demandes');
   const m=JSON.parse(msg);
   if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.type!=='string')throw Error('Commande invalide.');
   const now=a.role==='player'?receivedAt:Date.now();
   if(m.type==='cartoucheur-host'||m.type==='cartoucheur'){
    const session=await this.ctx.storage.get('cartoucheur');
    if(!session||session.expires<=now)throw Error('Cartoucheur expiré. Rouvrez-le depuis la régie.');
    const supplied=typeof m.token==='string'?await digest(m.token):null;
    const valid=m.type==='cartoucheur-host'
     ?hostToken(m.token)&&supplied===session.hostHash
     :/^[0-9a-f]{64}$/.test(m.token||'')&&(session.controllerHashes||[session.tokenHash]).includes(supplied);
    if(!valid)throw Error('Accès au cartoucheur refusé.');
    a.role=m.type==='cartoucheur-host'?'cartoucheur-host':'cartoucheur';
    ws.serializeAttachment(a);
    this.send(ws,{type:'cartoucheur-ready'});
    return;
   }
   if(a.role==='cartoucheur'){
    const session=await this.ctx.storage.get('cartoucheur');
    if(!session||session.expires<=now)throw Error('Cartoucheur expiré.');
    if(m.type!=='cartoucheur-fire')throw Error('Action cartoucheur invalide.');
    const id=typeof m.requestId==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(m.requestId)?m.requestId:null;
    if(id&&a.lastCartoucheur?.id===id){this.send(ws,{type:'cartoucheur-fired',kind:m.kind,delivered:a.lastCartoucheur.delivered});return;}
    const ack=delivered=>{
     if(id){a.lastCartoucheur={id,delivered};ws.serializeAttachment(a);}
     this.send(ws,{type:'cartoucheur-fired',kind:m.kind,delivered});
    };
    const sockets=this.ctx.getWebSockets();
    const sound=command=>{
     // A single audio destination. The legacy bridge remains available to older tabs.
     const ordered=sockets.filter(socket=>socket.deserializeAttachment()?.role==='cartoucheur-host').reverse()
      .concat(sockets.filter(socket=>socket.deserializeAttachment()?.role==='host').reverse());
     return ordered.some(socket=>this.send(socket,{type:'cartoucheur-command',...command}));
    };
    const visual=command=>{
     let delivered=false;
     for(const socket of sockets)if(socket.deserializeAttachment()?.role==='tv')
      delivered=this.send(socket,command)||delivered;
     return delivered;
    };
    const sounds=new Set(['applause','suspense','celebration','vinyl','arrival','streak','tie','leader','round','final','start','correct','wrong','reveal','podium']);
    if(m.kind==='sound'&&typeof m.cue==='string'&&(sounds.has(m.cue)||cartoucheurSampleUrl(m.cue))){
     ack(sound({kind:'sound',cue:m.cue}));
     return;
    }
    const library=this.env.MUSIC_LIBRARY.getByName(session.libraryHash);
    if(m.kind==='sound'&&typeof m.assetId==='string'){
     const asset=await library.getCartoucheurAsset(m.assetId);
     if(asset?.kind!=='sound')throw Error('Ce son n’est pas disponible.');
     ack(sound({kind:'sound-asset',url:'/api/cartoucheur/media/'+session.libraryHash+'/'+asset.id}));
     return;
    }
    if(m.kind==='visual'&&typeof m.effect==='string'){
     const cue=normalizeShowCue({effect:m.effect});
     if(!cue||['card','podium'].includes(m.effect))throw Error('Effet visuel indisponible.');
     ack(visual({...cue,visualOnly:true}));
     return;
    }
    if(m.kind==='visual'&&typeof m.assetId==='string'){
     const asset=await library.getCartoucheurAsset(m.assetId);
     if(asset?.kind!=='visual')throw Error('Ce visuel n’est pas disponible.');
     const url='/api/cartoucheur/media/'+session.libraryHash+'/'+asset.id;
     ack(visual({type:'cartoucheur-visual',name:asset.name,url}));
     return;
    }
    throw Error('Effet cartoucheur indisponible.');
   }
   if(['teams-config','teams-open','teams-mode','teams-shuffle','teams-style','teams-choose','teams-gather'].includes(m.type)){
    await this.updateTeamPlan(m,a,now);
    return;
   }
   const hash=m.type==='host'&&hostToken(m.token)?await digest(m.token):null;
   const playerAnswer=m.type==='answer'&&a.role==='player';
   // Answers validate against the persisted room inside the transaction below.
   let s;
   if(!playerAnswer){
    s=await this.ctx.storage.get('room');
    if(!s||s.expires<now)throw Error('Partie expirée');
   }
   if(a.role==='host'&&m.expected){
    const expected=m.expected;
    const stale=s.tyrolien?expected.tyrolienPhase!==s.tyrolien.phase||expected.tyrolienRound!==s.tyrolien.round:
     expected.gameId!==s.gameId||expected.index!==s.index||expected.phase!==s.phase||expected.chainVote!==Boolean(s.chainVote)||expected.mountainPhase!==(s.mountain?.phase||null)||Object.hasOwn(expected,'question')&&expected.question!==(s.questions?.[s.index]?.id||null)||Object.hasOwn(expected,'listenStep')&&expected.listenStep!==(s.listenStep||0);
    if(stale){
     this.sendState(ws,s,a);throw Error('La partie a évolué. Vérifiez la régie avant de relancer la commande.');
    }
   }
   if(m.type==='host'){if(hash!==s.hostHash)throw Error('Accès animateur refusé');a.role='host';ws.serializeAttachment(a);this.sendState(ws,s,a);return;}
   if(m.type==='tv'){a.role='tv';a.monitor=m.monitor===true;ws.serializeAttachment(a);this.sendState(ws,s,a);this.publishPresence(s);return;}
   if(m.type==='join'){
    if(a.role==='player'){this.sendState(ws,s,a);return;}
    const {room,player,joined}=await this.joinParticipant(m,now);
    a.role='player';a.team=player.id;a.compactAnswer=m.compactAnswer===true;a.deltaState=m.deltaState===true;ws.serializeAttachment(a);
    if(!joined){
     this.ctx.recordReconnect?.();
     for(const previous of this.ctx.getWebSockets()){
      if(previous===ws)continue;
      const prior=previous.deserializeAttachment();
      if(prior?.role==='player'&&prior.team===player.id){
       previous.serializeAttachment({...prior,role:'guest'});
       previous.close(4002,'Session reprise sur un autre écran');
      }
     }
    }
    this.send(ws,{type:'session',id:player.id,token:player.token});
    if(joined){
     this.broadcast(room,player.id);
     if(room.teamPlan?.open||room.teamPlan?.gather)this.publishTeams(room);
    }else{
     this.sendState(ws,room,a);
     this.publishPresence(room);
    }
    if(room.karaokeRound)this.karaokeBroadcast(room);
    return;
   }
   if(m.type==='play'&&a.role==='host'&&s.phase==='lobby'&&!s.tyrolien){
    await this.startClassic(m,now);
    return;
   }
   if(m.type==='sync-state'&&a.role!=='guest'){this.sendState(ws,s,a,undefined,undefined,undefined,undefined,undefined,true);return;}
   if(m.type==='host-player-select'){
    if(a.role!=='host')throw Error('Action non autorisée');
    const updated=await this.ctx.storage.transaction(async tx=>{const room=await tx.get('room');if(!room||!['lobby','finished'].includes(room.phase))throw Error('Désignez l’animateur entre deux jeux.');if(m.player&&!room.teams.some(t=>t.id===m.player))throw Error('Participant introuvable.');room.hostPlayer=m.player||null;room.revision=(room.revision||0)+1;await tx.put('room',room);return room;});
    this.broadcast(updated);return;
   }
   if(m.type==='question-displayed'&&a.role==='player'){
    if(!m.questionId||m.questionId!==this.displayQuestionId(s)||a.displayedQuestion===m.questionId)return;
    a.displayedQuestion=m.questionId;
    ws.serializeAttachment(a);
    for(const socket of this.ctx.getWebSockets()){
     if(socket.deserializeAttachment()?.role==='host')this.send(socket,{type:'question-display',questionId:m.questionId,player:a.team});
    }
    return;
   }
   if(m.type==='rule-cue'){
    if(a.role!=='host')throw Error('Action non autorisée');
    const updated=await this.ctx.storage.transaction(async tx=>{
     const latest=await tx.get('room');
     if(!latest||latest.expires<=now||latest.tyrolien)throw Error('Jeu indisponible.');
     const next=setRuleCue(latest,m,now);
     if(next===latest)throw Error('Présentation indisponible.');
     await tx.put('room',next);
     return next;
    });
    this.broadcast(updated);
    return;
   }
   if(m.type==='show-preview'){
    if(a.role!=='host')throw Error('Action non autorisée');
    if(!['lobby','finished'].includes(s.phase))throw Error('Cette présentation est indisponible.');
    if(m.stage==='welcome')s.showPreview={stage:'welcome'};
    else if(['rules','world','cast'].includes(m.stage)&&MUSIC_GAME_IDS.includes(m.game)){
     s.showPreview={stage:m.stage,game:m.game};
    }else throw Error('Cette présentation est indisponible.');
    if(typeof m.animation==='boolean')s.showAnimations=m.animation;
    await this.ctx.storage.put('room',s);
    const preparedDashboard=s.tyrolien?undefined:preparePlayerDashboard(s);
    for(const socket of this.ctx.getWebSockets()){
     const identity=socket.deserializeAttachment();
     if(['host','tv','player'].includes(identity?.role))this.sendState(socket,s,identity,undefined,undefined,undefined,preparedDashboard);
    }
    return;
   }
   if(m.type==='tv-invitation'){
    if(a.role!=='host'||s.mode!=='phone'||typeof m.visible!=='boolean')throw Error('Action non autorisée');
    s.tvInvitation=m.visible;
    await this.ctx.storage.put('room',s);
    // A batched answer snapshot must not restore the previous QR preference.
    if(this.pendingAnswerState)this.pendingAnswerState.tvInvitation=s.tvInvitation;
    for(const socket of this.ctx.getWebSockets()){
     if(['host','tv'].includes(socket.deserializeAttachment()?.role))this.send(socket,{type:'tv-invitation',visible:s.tvInvitation});
    }
    return;
   }
   if(m.type==='spectacle'){
    if(a.role!=='host')throw Error('Action non autorisée');
    const cue=normalizeShowCue(m);
    if(cue&&m.visualOnly===true)cue.visualOnly=true;
    if(!cue)throw Error('Effet de spectacle indisponible.');
    if(cue.distribution&&!['reveal','finished'].includes(s.phase))throw Error('La répartition sera disponible après la révélation.');
    for(const socket of this.ctx.getWebSockets()){
     const identity=socket.deserializeAttachment();
     if(identity?.role==='host'||identity?.role==='tv')this.send(socket,cue);
    }
    return;
   }
   if(m.type==='ceremony'&&a.role==='host'&&['lobby','finished'].includes(s.phase)){
    const ranking=m.open?this.eveningRanking(s):null;
    s.tvCeremony=m.open?{display:m.display==='ranking'?'ranking':'podium',animation:m.animation!==false}:null;
    await this.ctx.storage.put('room',s);
    for(const socket of this.ctx.getWebSockets()){
     if(['host','tv'].includes(socket.deserializeAttachment()?.role))this.send(socket,{type:'ceremony',ranking,display:m.display==='ranking'?'ranking':'podium',animation:m.animation!==false});
    }
    return;
   }
   if(['roulette-start','roulette-launch','roulette-stop','roulette-dismiss','roulette-vote'].includes(m.type)){
    await this.updateRoulette(m,a,now);
    return;
   }
   if(m.type.startsWith('karaoke-')){
    if(!['player','host'].includes(a.role)||!s||s.tyrolien)throw Error('Karaoké indisponible.');
    const updated=await this.ctx.storage.transaction(async tx=>{
     const prior=await tx.get('room');
     const c=this.karaokeContext(prior,now);
     const next=karaokeAction(prior,m,{...c,role:a.role,id:a.team});
     if(next===prior)return null;
     await tx.put('room',next);await this.schedule(next,tx);return next;
    });
    if(!updated){this.sendState(ws,s,a);return;}
    if(!karaokeActive(updated)&&['karaoke-request','karaoke-refuse','karaoke-config','karaoke-audio-failed'].includes(m.type))this.karaokeBroadcast(updated);
    else this.broadcast(updated);
    await this.recordKaraoke(updated);
    return;
   }
   if(s&&karaokeActive(s)&&!['sync-state'].includes(m.type))throw Error('Terminez le karaoké avant de reprendre le jeu.');
   if(m.type==='leave-game'){
    if(a.role!=='host')throw Error('Action non autorisée');
    const lobby=await this.ctx.storage.transaction(async tx=>{
     const current=await tx.get('room');
     if(!current||current.expires<=now)throw Error('Partie expirée');
     if(m.gameId!==(current.questions?.[0]?.id||null))throw Error('Le jeu a changé.');
     const finished=current.phase==='finished';
     const next=returnToLobby(current,finished?eveningTotals(current):current.eveningTotals,
      finished?this.completedTeamGames(current):current.teamResults);
     await tx.put('room',next);
     await this.schedule(next,tx);
     return next;
    });
    this.broadcast(lobby);
    return;
   }
   if(s?.tyrolien){
    if(m.type==='ty-tick')throw Error('Action non autorisée');
    s=await this.updateTyrolien(m,a,now);
    this.broadcast(s,m.type==='ty-answer'||m.type==='ty-vote'?a.team:undefined);
    return;
   }
   const result=await this.ctx.storage.transaction(async tx=>{
    s=await (playerAnswer&&tx.getRoomForAnswer?tx.getRoomForAnswer():tx.get('room'));
    if(playerAnswer){
     if(!s||s.expires<now)throw Error('Partie expirée');
     if(s.tyrolien)throw Error('Cette action est indisponible.');
    }
    if(!s||s.expires<=now||s.tyrolien)throw Error('Cette partie est indisponible.');
    if(karaokeActive(s))throw Error('Les réponses sont définitivement fermées.');
    s=clickAnswers(s);
    const previous=s;
    const requestId=playerAnswer&&typeof m.requestId==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(m.requestId)?m.requestId:null;
    const receiptQuestion=playerAnswer?(s.settings?.bingoQcm?bingoQuestionId(s):s.questions[s.index]?.id):null;
    const receipts=s.answerReceipts?.questionId===receiptQuestion?s.answerReceipts.players:{};
    if(requestId&&receiptQuestion===m.questionId&&receipts?.[a.team]?.includes(requestId))return {room:s,changed:false};
    const act=(action)=>s.mountain?applyMountain(s,action,now):applyAction(s,action,now);
    if(m.type==='battle-hold'&&a.role==='host'&&s.phase==='reveal'&&s.nextAt&&
       s.questions[s.index]?.target==='coversQuiz'&&s.questions[s.index].id===m.questionId){
     s={...s,nextAt:0,revision:s.revision+1};
    }
    else if(m.type==='host-player-advance'&&a.role==='player'){
     const control=hostPlayerControl(s,a.team,now);
     const expected=s.settings?.bingo&&s.phase==='playing'?bingoQuestionId(s):s.questions[s.index]?.id;
     if(!control||m.questionId!==expected||now<control.notBefore)throw Error('Commande indisponible : attendez la fin des réponses ou du verdict.');
     s=act({type:control.action==='reveal'?'reveal':'next',closeVote:control.action==='close-vote'});
    }
    else if(m.type==='buzz'&&a.role==='player'&&s.input==='buzzer'){if(m.questionId!==s.questions[s.index]?.id)throw Error('Cette question est terminée');s=act({type:'buzz',team:a.team});}
    else if(['chain-bank','chain-vote'].includes(m.type)&&a.role==='player'&&s.settings?.chain){
     if(m.questionId!==s.questions[s.index]?.id)throw Error('Cette manche est terminée.');
     s=act({type:m.type,team:a.team,candidate:m.candidate});
    }
    else if(m.type==='bingo-mark'&&a.role==='player'&&s.settings?.bingo){
     if(m.questionId!==bingoQuestionId(s))throw Error('Cet extrait est terminé.');
     s=act({type:m.type,team:a.team,song:m.song});
    }
    else if(m.type==='joker'&&a.role==='player'){
     if(m.questionId!==s.questions[s.index]?.id)throw Error('Cette manche est terminée.');
     s=act({type:'joker',team:a.team});
    }
    else if(m.type==='answer'&&a.role==='player'&&s.input!=='buzzer'){if(m.questionId!==(s.settings?.bingoQcm?bingoQuestionId(s):s.questions[s.index]?.id))throw Error('Cette question est terminée');s=act({type:'answer',team:a.team,answer:m.answer,title:m.title,artist:m.artist});}
    else if(m.type==='timeline-next'&&a.role==='host'&&s.settings?.timelineMode&&s.phase==='reveal'){
     s=act({type:'next'});
     if(s.phase==='ready')s=act({type:'play'});
    }
    else if(m.type==='ty-vote'&&a.role==='player'&&s.mountain){
     if(m.questionId!==s.questions[s.index]?.id)throw Error('Ce vote est terminé.');
     s=act({type:m.type,player:a.team,value:m.value});
    }
    else if(a.role==='host'&&(['play','pause','resume','reveal','next','adjust','judge','listen-more','stop','cancel-round','restart-round','skip'].includes(m.type)||
       s.mountain&&['skip','stop'].includes(m.type)))s=act(m);
    else throw Error('Action non autorisée');

    if(s!==previous)s=karaokeAfterAction(previous,s,this.karaokeContext(previous,now));
    if(s===previous)return {room:s,changed:false};
    if(requestId)s.answerReceipts={questionId:receiptQuestion,players:{...receipts,[a.team]:[...(receipts?.[a.team]||[]),requestId].slice(-8)}};
    if(s.teamPlan?.gather&&!['lobby','paused','finished'].includes(s.phase))s.teamPlan={...s.teamPlan,gather:false};
    if((playerAnswer&&s.phase==='playing'||m.type==='chain-vote'||m.type==='ty-vote')&&s.history===previous.history&&tx.putRoomAnswer){
     await tx.putRoomAnswer(s);
    }else await tx.put('room',s);
    if(s.phase!==previous.phase||s.endAt!==previous.endAt||s.nextAt!==previous.nextAt)await this.schedule(s,tx);
    return {room:s,changed:true};
   });
   s=result.room;
   if(result.changed&&s.phase==='reveal')await this.recordKaraoke(s);
   if(m.type==='answer')this.send(ws,{type:'received',questionId:m.questionId,accepted:result.changed&&!!(s.answers[a.team]||s.spectatorAnswers?.[a.team])});
   if(!result.changed){
    if(m.type==='answer'||m.type==='bingo-mark'||m.type==='ty-vote'||m.expected)this.sendState(ws,s,a);
    if(a.role==='host'&&m.expected)throw Error('Commande indisponible dans cet état de la partie.');
    return;
   }
   if(karaokeActive(s))this.broadcast(s);
   else if(m.type==='answer'&&s.spectatorAnswers?.[a.team]&&s.musicGame!=='survival')this.sendState(ws,s,a);
   else if(m.type==='answer'&&s.mountain)this.broadcastMountainAnswer(s,a.team);
   else if(m.type==='bingo-mark')this.broadcastBingoAnswer(s,a.team);
   else if(m.type==='answer'&&s.phase==='playing'){
    this.broadcastClassicAnswer(s,ws,a);
   }
   else if(m.type==='chain-vote'||m.type==='ty-vote'){
    this.sendState(ws,s,a);
    this.queueLiveObservers(s);
   }
   else this.broadcast(s,['answer','joker'].includes(m.type)?a.team:undefined);
  }catch(e){this.env.recordDiagnostic?.('game-error');this.send(ws,{type:'error',message:e.message,code:e.code==='player-session-missing'?e.code:undefined});}
 }
 async updateTyrolien(action,identity,now){
  return this.ctx.storage.transaction(async tx=>{
   const latest=await tx.get('room');
   if(!latest?.tyrolien)throw Error('Le Tyrolien est terminé.');
   if(action.type==='ty-start'&&identity.role==='host'&&latest.teamPlan&&latest.phase==='lobby'){
    const plan=startTeamPlan(latest,TYROLIEN_TEAMS);
    action={...action,names:plan.groups.map(group=>group.name),assignments:plan.assignments,teamIdentities:plan.groups};
   }
   applyTyrolien(latest.tyrolien,action,identity,latest.teams,now);
   if(latest.teamPlan&&!['lobby','paused','finished'].includes(latest.tyrolien.phase))latest.teamPlan.gather=false;
   latest.phase=latest.tyrolien.phase;
   await tx.put('room',latest);
   const alarm=Math.min(latest.tyrolien.nextAt||Infinity,latest.expires||Infinity);
   if(Number.isFinite(alarm))await tx.setAlarm(alarm);
   else await tx.deleteAlarm();
   return latest;
  });
 }
 async alarm(){
  let s=await this.ctx.storage.get('room');
  if(!s)return;
  const now=Date.now();
  if(s.expires<=now){
   for(const ws of this.ctx.getWebSockets())ws.close(4001,'Partie expirée');
   await this.ctx.storage.deleteAll();
   return;
  }
  const wheel=s.roulette;
  if(wheel&&!wheel.preview&&wheel.stopAt===null&&wheel.deadline<=now){
   await this.updateRoulette({type:'roulette-stop',id:wheel.id},{role:'server'},now);
   return;
  }
  const advanceAt=rouletteAdvanceAt(wheel);
  if(advanceAt!==null&&advanceAt<=now){
   await this.updateRoulette({type:'roulette-advance',id:wheel.id},{role:'server'},now);
   return;
  }
  if(wheel?.revealAt!=null&&wheel.revealAt<=now)this.broadcastWheel(s);
  if(s.tyrolien?.nextAt&&s.tyrolien.nextAt<=now){
   this.broadcast(await this.updateTyrolien({type:'ty-tick'},{role:'server'},now));
   return;
  }
  const updated=await this.ctx.storage.transaction(async tx=>{
   const latest=await tx.get('room');
   if(!latest)return null;
   if(karaokeActive(latest)){
    const next=karaokeAction(latest,{type:'karaoke-stop',key:karaokeKey(latest)},{...this.karaokeContext(latest,now),role:'server'});
    if(latest.karaokeRound.endAt<=now){await tx.put('room',next);await this.schedule(next,tx);return next;}
    await this.schedule(latest,tx);return null;
   }
   const type=latest.phase==='playing'&&latest.endAt<=now?'timeout':
    latest.phase==='reveal'&&latest.nextAt&&latest.nextAt<=now?(latest.mountain?'ty-tick':'next'):null;
   let next=type?(latest.mountain?applyMountain(latest,{type},now):applyAction(latest,{type},now)):latest;
   if(next!==latest)next=karaokeAfterAction(latest,next,this.karaokeContext(latest,now));
   if(next!==latest)await tx.put('room',next);
   await this.schedule(next,tx);
   return next!==latest?next:null;
  });
  if(updated){this.broadcast(updated);await this.recordKaraoke(updated);}
 }
 async webSocketClose(ws){
  const role=ws.deserializeAttachment()?.role;
  if(!['player','tv'].includes(role))return;
  const s=await this.ctx.storage.get('room');
  if(!s||s.expires<=Date.now())return;
  this.publishPresence(s);
  if(role==='tv')return;
  if(s.karaokeRound)this.karaokeBroadcast(s);
  const wheel=s.roulette;
  if(wheel?.stopAt===null&&wheel.mode==='vote'&&!this.rouletteParticipants(s).some(person=>person.id===ws.deserializeAttachment().team)){
   await this.updateRoulette({type:'vote-presence',id:wheel.id},{role:'server'},Date.now());
   return;
  }
  if(wheel?.stopAt===null&&!wheel.preview&&wheel.player?.id===ws.deserializeAttachment().team&&!this.rouletteParticipants(s).some(person=>person.id===wheel.player.id)){
   await this.updateRoulette({type:'roulette-stop',id:wheel.id},{role:'server'},Date.now());
   return;
  }
  if(!s.settings?.bingo&&!['lobby','finished'].includes(s.phase))return;
  for(const host of this.ctx.getWebSockets()){
   const identity=host.deserializeAttachment();
   if(identity?.role==='host')this.sendState(host,s,identity);
  }
 }
 webSocketError(ws){ws.close(1011,'Connexion interrompue');}
}



