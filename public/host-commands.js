import {requiredPlaylistSize} from './selection-plan.js';
import {cleanTitle,isScreenSelection,screenChoiceWorks} from './catalog.js';
import {normalize} from './engine.js';

export function mountainChoiceIssue(settings,tracks,ids){
 if(!tracks.length)return 'Aucun titre dans cette sélection. Changez de source ou de playlist.';
 const screen=isScreenSelection(ids),artist=settings.challenge==='artist';
 const choices=screen?screenChoiceWorks(tracks,ids):tracks.map(t=>artist?t.artist:cleanTitle(t.title||''));
 if(new Set(choices.map(normalize).filter(Boolean)).size>=4)return '';
 return 'Pour le QCM, choisissez au moins quatre '+(screen?'œuvres différentes':artist?'artistes différents':'titres différents')+'.';
}

// Le décodage Web Audio peut rester en attente même après l’arrêt du téléchargement.
function waitForCheck(promise,signal){
 if(!signal)return promise;
 return new Promise((resolve,reject)=>{
  const stop=()=>reject(signal.reason);
  if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
  Promise.resolve(promise).then(resolve,reject).finally(()=>signal.removeEventListener('abort',stop));
 });
}

function checkAudio(check,desk,url){
 check.signal.throwIfAborted();
 if(!check.audio.has(url)){
  const signal=AbortSignal.any([check.signal,AbortSignal.timeout(8000)]);
  check.audio.set(url,waitForCheck(desk.checkExcerpt(url,signal),signal));
 }
 return check.audio.get(url);
}

function probe(ctx,check,url){
 return check?checkAudio(check,ctx.desk,url):(0,ctx.checkPreview)(url);
}

async function runPreparation(ctx,task){
 if(ctx.busy)return;
 const controller=new AbortController();
 const check={signal:controller.signal,audio:new Map()};
 const timeout=setTimeout(()=>controller.abort(Error('La vérification prend trop de temps. Vérifiez la connexion ou essayez une autre sélection.')),45000);
 check.finish=()=>{
  clearTimeout(timeout);
  ctx.preparationController=null;
 };
 ctx.busy=true;
 ctx.launchError=ctx.catalogMessage=ctx.audioError='';
 ctx.preparationController=controller;
 try{
  (0,ctx.render)();
  ctx.reportPreparation?.({phase:'Activation du son…'});
  await waitForCheck(ctx.desk.unlock(),AbortSignal.any([check.signal,AbortSignal.timeout(6000)]));
  ctx.reportPreparation?.({phase:'Lecture de la sélection…'});
  await task(check);
 }catch(e){
  ctx.launchError=check.signal.aborted?check.signal.reason.message:e.name==='TimeoutError'?'Délai dépassé. Vérifiez le son et la connexion, puis réessayez.':e.message||'Impossible de préparer la partie.';
 }finally{
  check.finish();
  ctx.busy=false;
  (0,ctx.render)();
 }
}

export function verifySelection(ctx){
 const game=ctx.config.musicGame;
 const method={blind:'Blind',covers:'Vinyl',coversQuiz:'Battle'}[game];
 if(!method)return;
 return runPreparation(ctx,async check=>{
  ctx[method.toLowerCase()+'Preparation']=undefined;
  await (0,ctx['prepare'+method])(check);
 });
}

export function catalogParams(config,ids){
 const params=new URLSearchParams((ids.length?ids:['mix']).map(id=>['playlist',id]));
 if(config.combine==='mix')params.set('combine','mix');
 if(config.catalogScope)params.set('scope',config.catalogScope);
 return params;
}

function sourceSelection(ctx){
 if(!ctx.selectedPlaylists.length&&ctx.config.catalogScope==='all'&&ctx.config.catalogFrom==='explorer'&&ctx.catalogPool.tracks.length&&!ctx.catalogPool.playlistIds?.length)return [];
 return ctx.selectedPlaylists.length?ctx.selectedPlaylists:ctx.config.catalogScope?['mix']:[];
}

// Host-only preparation and launch. The app supplies live state and shared services.
export async function loadVinylArtworkPool(ctx,check){
 const {tracks}=await (0,ctx.hostRequest)('/api/library/candidates?'+catalogParams(ctx.config,[]),'GET',undefined,check?.signal);
 const available=tracks.filter(t=>(t.artwork||t.preview?.artwork)&&(ctx.config.explicit||!t.explicit));
 if(!ctx.config.catalogScope&&new Set(available.map(t=>t.artwork||t.preview?.artwork)).size<4){
  try{const fallback=await (0,ctx.apiJSON)('/api/music/selection?themes=fr,pop,dance',check?.signal);available.push(...(fallback.tracks||[]).filter(t=>ctx.config.explicit||!t.explicit));}catch{}
 }
 // Mix the profiles instead of randomly filling the entire reserve with
 // one category. Within each profile, favor the selected playlists.
 const selected=new Set(ctx.selectedPlaylists);
 const byProfile=new Map();
 for(const track of (0,ctx.shuffle)(available)){
  const profile=(0,ctx.vinylArtistProfile)(track);
  if(!byProfile.has(profile))byProfile.set(profile,[]);
  byProfile.get(profile).push(track);
 }
 const affinity=t=>(t.playlists||[]).filter(id=>selected.has(id)&&id!=='mix').length;
 const buckets=[...byProfile.values()].map(group=>group.sort((a,b)=>affinity(b)-affinity(a)));
 const rows=[];
 for(let index=0;rows.length<160&&buckets.some(group=>index<group.length);index++){
  for(const group of buckets)if(group[index]&&rows.length<160)rows.push(group[index]);
 }
 const verified=[];
 const unique=()=>new Set(verified.map(t=>t.artwork.match(/\/images\/cover\/([^/]+)\//i)?.[1]||t.artwork)).size;
 const verify=async rows=>{for(let offset=0;offset<rows.length&&unique()<36;offset+=8){
  check?.signal.throwIfAborted();
  ctx.reportPreparation?.({phase:'Vérification des pochettes',target:Math.min(rows.length,36),ready:unique(),checked:offset,available:rows.length,failed:offset-verified.length});
  const batch=await Promise.allSettled(rows.slice(offset,offset+8).map(async t=>{const artwork=t.artwork||t.preview?.artwork;await (0,ctx.checkVinylImage)(artwork,check?.signal);return {...t,artwork};}));
  verified.push(...batch.filter(x=>x.status==='fulfilled').map(x=>x.value));
 }};
 await verify(rows);
 if(!ctx.config.catalogScope&&unique()<4){try{const fallback=await (0,ctx.apiJSON)('/api/music/selection?themes=fr,pop,dance',check?.signal);await verify((fallback.tracks||[]).filter(t=>ctx.config.explicit||!t.explicit).slice(0,80));}catch{}}
 return verified;
}

export function vinylSelectionKey(ctx){
 const imported=!sourceSelection(ctx).length&&ctx.config.catalogFrom==='explorer'?ctx.catalogPool.tracks.map(track=>track.id):[];
 return JSON.stringify([ctx.config.catalogScope,ctx.config.combine,ctx.selectedPlaylists,imported,ctx.config.count,ctx.config.duration,ctx.config.difficulty,ctx.config.themes,ctx.explicitPreference,ctx.wheelPrefs.avoidSongs]);
}

export async function exactVinylArtwork(ctx,track,check){
 if(track.manualArtwork&&track.artwork)return track.artwork;
 if(/^\/api\/music\/preview\/\d{1,20}$/.test(track.preview||'')){
  const id=track.preview.split('/').at(-1);
  const resolved=await (0,ctx.apiJSON)('/api/music/artwork/deezer/'+id,check?AbortSignal.any([check.signal,AbortSignal.timeout(8000)]):undefined);
  if(resolved.providerId!==id||!resolved.artwork)throw Error('Pochette de cette édition introuvable.');
  return resolved.artwork;
 }
 return track.artwork;
}

export async function prepareVinyl(ctx,check){
 const key=(0,ctx.vinylSelectionKey)();
 if(ctx.vinylPreparation?.key===key)return ctx.vinylPreparation.questions;
 ctx.vinylPreparation=undefined;
 ctx.vinylImages.clear();
 ctx.config.explicit=!ctx.explicitPreference;
 const count=Number(ctx.config.count)||10;
 try{ctx.vinylArtworkPool=await (0,ctx.loadVinylArtworkPool)(check);}catch{ctx.vinylArtworkPool=[];}
 check?.signal.throwIfAborted();
 const settings={...ctx.config,challenge:'coverChoice',count,artworkPool:ctx.vinylArtworkPool};
 let tracks;
 if(sourceSelection(ctx).length){
  const index=(0,ctx.playlistIndex)();
  await (0,ctx.resolvePlaylistSelection)(sourceSelection(ctx).map(id=>[id,index.get(id)?.name||ctx.verifiedPlaylists[id]?.name||id]),{check});
  tracks=ctx.catalogPool.tracks;
 }else{
  if(!ctx.catalogPool.tracks.length||ctx.config.catalogFrom!=='explorer'&&ctx.catalogPool.themeKey!==ctx.config.themes.join(','))await (0,ctx.loadThemes)(check);
  const candidates=ctx.catalogPool.tracks.filter(track=>track.preview&&(track.artwork||/^\/api\/music\/preview\/\d{1,20}$/.test(track.preview))&&(settings.explicit||!track.explicit));
  tracks=[];
  for(let offset=0;offset<candidates.length&&(0,ctx.musicQuestions)(tracks,settings).length<count;offset+=8){
   check?.signal.throwIfAborted();
   const batch=await Promise.allSettled(candidates.slice(offset,offset+8).map(async track=>{
    const artwork=await (0,ctx.exactVinylArtwork)(track,check);
    await Promise.all([(0,ctx.checkVinylImage)(artwork,check?.signal),probe(ctx,check,track.preview)]);
    return {...track,artwork};
   }));
   tracks.push(...batch.filter(result=>result.status==='fulfilled').map(result=>result.value));
  }
 }
 const questions=(0,ctx.musicQuestions)(tracks,settings);
 if(questions.length<count)throw (0,ctx.vinylSelectionError)(questions.length,count);
 check?.signal.throwIfAborted();
 if(key!==(0,ctx.vinylSelectionKey)())throw Error('La sélection a changé. Relancez la vérification.');
 ctx.vinylPreparation={key,questions};
 return questions;
}

export function vinylSelectionError(ctx,playable,required){
 return Error(`Vinyl Factory : ${playable} / ${required} extraits jouables parmi les titres vérifiés. Il faut au moins quatre pochettes différentes. Changez de playlist ou réduisez le nombre de manches.`);
}

export function blindKey(ctx){
 return JSON.stringify([ctx.config.catalogScope,ctx.config.combine,ctx.selectedPlaylists,ctx.config.mode,ctx.config.input,ctx.config.challenge,ctx.config.count,ctx.config.duration,ctx.config.difficulty,ctx.config.settings.listening,ctx.config.themes,ctx.explicitPreference,ctx.wheelPrefs.avoidSongs]);
}

export async function prepareBlind(ctx,check){
 const key=(0,ctx.blindKey)();
 if(ctx.blindPreparation?.key===key)return ctx.blindPreparation.questions;
 ctx.config.explicit=!ctx.explicitPreference;
 let questions;
 if(sourceSelection(ctx).length){
  const names=(0,ctx.playlistIndex)();
  await (0,ctx.resolvePlaylistSelection)(sourceSelection(ctx).map(id=>[id,names.get(id)?.name||ctx.verifiedPlaylists[id]?.name||id]),{allowPartial:true,check});
  questions=(0,ctx.selectedQuestions)();
 }else{
  if(!ctx.catalogPool.tracks.length||ctx.config.catalogFrom!=='explorer'&&ctx.catalogPool.themeKey!==ctx.config.themes.join(','))await (0,ctx.loadThemes)(check);
  const tracks=[],count=Number(ctx.config.count)||10;
  const candidates=ctx.catalogPool.tracks.filter(track=>track.preview&&(ctx.config.explicit||!track.explicit));
  for(let offset=0;offset<candidates.length&&tracks.length<count;offset+=8){
   check?.signal.throwIfAborted();
   const batch=await Promise.allSettled(candidates.slice(offset,offset+8).map(async track=>{
    await probe(ctx,check,track.preview);
    return track;
   }));
   tracks.push(...batch.filter(item=>item.status==='fulfilled').map(item=>item.value));
  }
  questions=(0,ctx.musicQuestions)(tracks,ctx.config);
 }
 check?.signal.throwIfAborted();
 if(key!==(0,ctx.blindKey)())throw Error('La sélection a changé. Relancez la vérification.');
 ctx.blindPreparation={key,questions};
 return questions;
}

export function cinemaKey(ctx){
 return JSON.stringify([ctx.config.catalogScope,ctx.config.combine,ctx.selectedPlaylists,ctx.config.catalogFrom,ctx.config.soundtrackCategory,ctx.config.soundtrackChoices,ctx.config.count,ctx.config.duration,ctx.explicitPreference,ctx.wheelPrefs.avoidSongs]);
}

export async function prepareCinema(ctx,check){
 if(ctx.cinemaPreparation?.key===(0,ctx.cinemaKey)())return ctx.cinemaPreparation.questions;
 ctx.config.explicit=!ctx.explicitPreference;
 if(sourceSelection(ctx).length){
  const names=(0,ctx.playlistIndex)();
  await (0,ctx.resolvePlaylistSelection)(sourceSelection(ctx).map(id=>[id,names.get(id)?.name||id]),{allowPartial:true});
 }
 const key=(0,ctx.cinemaKey)();
 const questions=await (0,ctx.loadSpecialQuestions)(ctx.config.soundtrackCategory||'soundtrack',sourceSelection(ctx).length>0);
 check?.signal.throwIfAborted();
 if(key!==(0,ctx.cinemaKey)())throw Error('La sélection a changé. Relancez la vérification.');
 ctx.cinemaPreparation={key,questions};
 return questions;
}

export function battleKey(ctx){
 return JSON.stringify([ctx.config.catalogScope,ctx.config.coversDirection,ctx.config.count,ctx.config.duration,ctx.explicitPreference,ctx.wheelPrefs.avoidSongs]);
}

export async function prepareBattle(ctx,check){
 const key=(0,ctx.battleKey)();
 if(ctx.battlePreparation?.key===key)return ctx.battlePreparation.questions;
 ctx.config.explicit=!ctx.explicitPreference;
 const path='/api/library/candidates?'+catalogParams(ctx.config,[]);
 const {tracks}=await (ctx.candidates?ctx.candidates(path,check?.signal):ctx.hostRequest(path,'GET',undefined,check?.signal));
 const byId=new Map(tracks.map(t=>[t.id,t]));
 const keyFor=(title,artist)=>[title,artist].map(ctx.workKey).join('|');
 const recordings=new Map();
 for(const t of tracks)if(t.preview?.preview)recordings.set(keyFor(t.title,t.artist),t);
 const playable=t=>t?.preview?.preview&&(ctx.config.explicit||!(t.explicit||t.preview.explicit));
 const audio=t=>({...t.preview,referenceId:t.id,year:t.year||t.preview.year,artwork:t.artwork||t.preview.artwork});
 const pairs=[];
 for(const cover of tracks){
  if(!playable(cover))continue;
  const relation=cover.confirmedCover;
  const entry=relation?[cover.title,cover.artist,relation.artist,relation.title,cover.title]:(0,ctx.coverEntry)(cover.title,cover.artist);
  if(!entry)continue;
  const original=relation?byId.get(relation.originalId):recordings.get(keyFor(entry[3]||entry[0],entry[2]));
  if(!playable(original)||original.preview.preview===cover.preview.preview)continue;
  pairs.push({entry,track:audio(cover),originalTrack:audio(original)});
 }
 const played=new Set(ctx.eveningUsage.songs.map(String));
 const used=row=>Number([row.track,row.originalTrack].some(t=>played.has(String(t.id))));
 const ordered=(0,ctx.shuffle)(pairs);
 if(ctx.wheelPrefs.avoidSongs)ordered.sort((a,b)=>used(a)-used(b));
 const verified=[];
 for(let i=0;i<ordered.length&&verified.length<ctx.config.count;i+=4){
  check?.signal.throwIfAborted();
  const checks=await Promise.allSettled(ordered.slice(i,i+4).map(async row=>{
   await Promise.all([row.track,row.originalTrack].map(t=>probe(ctx,check,t.preview)));
   return row;
  }));
  verified.push(...checks.filter(x=>x.status==='fulfilled').map(x=>x.value));
  const checked=i+checks.length;
  ctx.reportPreparation?.({phase:'Duos jouables',target:ctx.config.count,ready:Math.min(verified.length,ctx.config.count),checked,available:ordered.length,failed:checked-verified.length});
 }
 const questions=(0,ctx.specialQuestions)('coversQuiz',(0,ctx.orientCoverEntries)(verified.slice(0,ctx.config.count),ctx.config.coversDirection),ctx.config);
 check?.signal.throwIfAborted();
 if(key!==(0,ctx.battleKey)())throw Error('La sélection a changé. Relancez la vérification.');
 ctx.battlePreparation={key,questions};
 return questions;
}

export async function verifyGameAudio(ctx,questions,reserves=[],check){
 const chosen=[],unavailable=[],substitutions=[];
 const names=question=>question.title||question.prompt;
 const progress=phase=>ctx.reportPreparation?.({phase,target:questions.length,ready:chosen.length,
  checked:chosen.length+unavailable.length,available:questions.length,failed:unavailable.length+substitutions.length,replaced:substitutions.length});
 progress('Contrôle audio');
 async function available(q){
  const preview=(0,ctx.questionPreview)(q);
  if(preview){
   const {duration}=await (check?checkAudio(check,ctx.desk,preview):ctx.desk.checkExcerpt(preview));
   if(q.kind==='lyrics'&&q.cutAt>=duration)throw Error('La coupure dépasse la durée de l’extrait.');
   return;
  }
  if(q.mediaKey){if(await (0,ctx.getBlob)(q.mediaKey))return;throw Error('Fichier introuvable');}
  if(['audio','lyrics'].includes(q.kind)&&!q.notes?.length)throw Error('Extrait introuvable');
 }
 for(let offset=0;offset<questions.length;offset+=6){
  const batch=questions.slice(offset,offset+6);
  const checks=await Promise.allSettled(batch.map(available));
  check?.signal.throwIfAborted();
  for(const [index,q] of batch.entries()){
   if(checks[index].status==='fulfilled'){chosen.push(q);continue;}
   let replacement;
   if(reserves.length)progress("Recherche de remplacement");
   while(reserves.length&&!replacement){
    check?.signal.throwIfAborted();
    const candidate=reserves.shift();
    try{await available(candidate);replacement=candidate;}catch{}
   }
   if(replacement){chosen.push(replacement);substitutions.push(names(q)+' → '+names(replacement));}
   else unavailable.push(names(q)+' ('+checks[index].reason.message+')');
  }
  progress('Contrôle audio');
 }
 if(unavailable.length)throw Error('Extraits indisponibles : '+unavailable.slice(0,5).join(' · ')+
  (unavailable.length>5?` · + ${unavailable.length-5} autres`:'')+'. Ajustez la sélection ou réessayez.');
 return {questions:chosen,substitutions};
}

export async function launch(ctx,verifiedDuos){if(ctx.busy)return;
 if(ctx.config.musicGame==='soundtrack'){(0,ctx.toast)('Cinéma musical est archivé. Choisissez un autre jeu et une playlist cinéma/TV.');return;}
 return runPreparation(ctx,async check=>{
 const mountain=ctx.config.musicGame==='tyrolien';
 if(!mountain&&isScreenSelection(ctx.selectedPlaylists)){
  try{
   const signal=AbortSignal.any([check.signal,AbortSignal.timeout(4000)]);
   const visuals=await (0,ctx.hostRequest)('/api/library/work-posters','GET',undefined,signal);
   (await import('./work-posters.js')).setWorkPosters(visuals.posters);
  }catch{check.signal.throwIfAborted();}
 }
 const blind=ctx.config.musicGame==='blind';
 ctx.config.mode='phone';
 if(ctx.config.input==='text')ctx.config.input='qcm';
 const demoMountain=mountain&&ctx.config.source==='demo'&&!ctx.selectedPlaylists.length;
 ctx.config.effect='normal';
 if(!demoMountain)ctx.config.source='catalog';
 if(ctx.config.challenge==='lyrics')ctx.config.challenge='title';
 ctx.config.explicit=!ctx.explicitPreference;
 const special=ctx.config.source==='catalog'&&Object.hasOwn(ctx.SPECIAL_TRACKS,ctx.config.musicGame)?ctx.config.musicGame:null;
 const chain=ctx.config.musicGame==='chain'&&ctx.config.source==='catalog'&&ctx.config.universe==='music';
 if(ctx.rehearsal.active&&ctx.soloMode==='humans'&&chain&&!ctx.rehearsalCount&&(ctx.game?.teams?.length||0)>0&&(ctx.game?.teams?.length||0)<3){const missing=3-ctx.game.teams.length;const {players}=await (0,ctx.rehearsalRequest)({type:'start',count:missing});ctx.rehearsalCount=players;(0,ctx.toast)('Maillon faible : '+players+' figurant(s) pour atteindre trois participants.');}
 const bingo=ctx.config.musicGame==='bingo'&&ctx.config.source==='catalog'&&ctx.config.universe==='music';
 const survival=ctx.config.musicGame==='survival'&&ctx.config.source==='catalog'&&ctx.config.universe==='music';
 const covers=ctx.config.musicGame==='covers'&&ctx.config.source==='catalog'&&ctx.config.universe==='music';
 if(ctx.game?.hostPlayer&&(ctx.config.mode!=='phone'||ctx.config.input==='buzzer'))throw Error('Pour jouer aussi, choisissez le QCM sur téléphone, ou retirez votre rôle de joueur dans le salon.');
 if((chain||special||bingo||survival||covers)&&(ctx.config.mode!=='phone'||ctx.config.input!=='qcm'))throw Error('Ce jeu se joue en QCM sur téléphone.');
 if(covers)ctx.config.challenge='coverChoice';
 if(!blind&&!covers&&!['coversQuiz','soundtrack'].includes(special)&&!demoMountain&&sourceSelection(ctx).length){
  if(!ctx.playlistGroups){
   ctx.playlistGroups=(await (0,ctx.hostRequest)('/api/library','GET',undefined,check?.signal)).categories;
   ctx.playlistLoadedAt=Date.now();
  }
  const index=(0,ctx.playlistIndex)();
  const choices=sourceSelection(ctx).map(id=>id==='mix'?{id,name:'Toutes les musiques'}:index.get(id)||ctx.verifiedPlaylists[id]).filter(Boolean).map(item=>[item.id,item.name]);
  if(choices.length!==sourceSelection(ctx).length)throw Error('Une playlist sélectionnée est introuvable. Retirez-la puis réessayez.');
  await (0,ctx.resolvePlaylistSelection)(choices,{check});
 }
 if(!blind&&!covers&&!special&&ctx.config.source==='catalog'&&ctx.config.universe==='music'&&(!ctx.catalogPool.tracks.length||ctx.config.catalogFrom!=='explorer'&&ctx.catalogPool.themeKey!==ctx.config.themes.join(',')))await (0,ctx.loadThemes)(check);
 const selection=special==='soundtrack'?(ctx.config.soundtrackCategory||'soundtrack'):special;
 let qs=demoMountain?ctx.DEMO.filter(q=>q.kind==='audio').map(q=>({...q,title:q.answer,artist:q.id==='m2'?'Ludwig van Beethoven':'Traditionnel',titleAliases:q.aliases,target:'title'})):selection==='coversQuiz'?(verifiedDuos||await (0,ctx.prepareBattle)(check)):special==='soundtrack'?await (0,ctx.prepareCinema)():selection?await (0,ctx.loadSpecialQuestions)(selection,sourceSelection(ctx).length>0):covers?await (0,ctx.prepareVinyl)(check):blind?await (0,ctx.prepareBlind)(check):(0,ctx.selectedQuestions)();if(!qs.length)throw Error(selection==='coversQuiz'?'Aucun duo complet. Vérifiez les deux extraits et le lien original/reprise dans Music Studio.':covers?'Choisissez des titres issus d’au moins quatre albums différents.':ctx.config.challenge==='artistTitle'?'Il faut au moins 4 titres du même artiste pour ce défi. Recherchez un artiste dans Les musiques.':'Aucun contenu jouable dans cette sélection. Ajoutez des titres ou choisissez Découverte.');
 qs=(0,ctx.uniqueMusicQuestions)(qs);
 if(bingo){
  if(qs.length<ctx.BINGO_DRAW_SIZE)throw Error('Choisissez au moins 40 chansons avec un extrait disponible.');
  qs=qs.map(q=>({...q,prompt:q.target==='screenWork'?q.prompt:ctx.config.challenge==='artist'?'Qui interprète cet extrait ?':'Quel est le titre de cet extrait ?'}));
 }
 if(!special&&!bingo&&ctx.config.effect==='image'){qs=qs.filter(q=>q.kind==='image'||q.artwork);if(!qs.length)throw Error('Choisissez des questions avec une image ou des pochettes pour cet effet.');}
 const requested=mountain?requiredPlaylistSize(ctx.config):special==='timeline'?Math.max(5,Number(ctx.config.timelineCount)||5)+1:bingo?ctx.BINGO_DRAW_SIZE:ctx.config.count;
 if(!verifiedDuos&&!demoMountain&&qs.length<requested)throw Error(`La sélection contient ${qs.length} question(s) pour ${requested} demandées. Ajoutez des titres ou réduisez le nombre de questions.`);
 const reserves=!special&&!bingo&&!covers&&!demoMountain?(0,ctx.uniqueMusicQuestions)([...qs,...(0,ctx.musicQuestions)(ctx.catalogPool.tracks,{...ctx.config,count:qs.length+16})]).slice(qs.length):[];
 const checked=await (0,ctx.verifyGameAudio)(qs,reserves,check);
 qs=checked.questions;
 if(checked.substitutions.length)(0,ctx.toast)('Extraits remplacés : '+checked.substitutions.slice(0,3).join(' · '));
 if(!(0,ctx.availableGame)(ctx.config.musicGame||'blind'))throw Error('Ce jeu nécessite des téléphones.');
 check.signal.throwIfAborted();
 const questions=qs.map(q=>({...q,id:(0,ctx.randomUUID)(),duration:bingo||special==='timeline'?30:Math.min(q.audioUrl?30:90,Math.max(ctx.config.duration,q.kind==='lyrics'?q.cutAt+5:0)),target:q.target,artwork:q.artwork}));
 if(!ctx.activeEvening)throw Error('Créez une soirée depuis l’accueil.');
 const localQuestions=questions.flatMap(q=>{const localId=typeof q.trackId==='string'&&q.trackId.match(/^local-([a-f0-9]{32})$/)?.[1];return localId&&q.kind==='audio'?[{id:q.id,localId,target:q.target}]:[];});
 if(localQuestions.length){
  try{
   ctx.reportPreparation?.({phase:'Préparation des MP3…'});
   const difficulty=['easy','medium','balanced','hard'].includes(ctx.config.excerptDifficulty)?ctx.config.excerptDifficulty:ctx.config.difficulty||'balanced';
   const {choices}=await (0,ctx.hostRequest)('/api/library/music-studio','POST',{action:'select',questions:localQuestions,difficulty,input:ctx.config.input},AbortSignal.any([check.signal,AbortSignal.timeout(6000)]));
   const starts=new Map(choices.map(c=>[c.id,c.start]));
   for(const q of questions)if(starts.has(q.id)){
    q.clipStart=starts.get(q.id);
    q.audioUrl=(0,ctx.questionPreview)(q);
   }
  }catch(error){check?.signal.throwIfAborted();(0,ctx.toast)('Sélection variable indisponible : extraits habituels conservés. '+error.message);}
 }
 const showTheme=(0,ctx.playlistShowTheme)(ctx.config.source==='catalog'?(ctx.catalogPool.playlistIds||[]):[]);
 let timelineAnchor, timelineOpening;
 if(special==='timeline'){
  if(questions.length<6)throw Error('Il faut au moins six chansons datées et jouables, dont une pour commencer.');
  timelineOpening=questions.shift();
  const {id,title,artist,year}=timelineOpening;
  timelineAnchor={id,title,artist,year};
 }
 const clean=questions.map(({mediaKey,mediaType,notes,audioUrl,otherAudioUrl,...q})=>q);
 const existing={room:ctx.activeEvening.code,token:ctx.activeEvening.token};
 const effect=bingo||special?'normal':ctx.config.effect;
 check.signal.throwIfAborted();
 check.finish();
 ctx.reportPreparation?.({phase:'Ouverture de la partie…'});
 (0,ctx.render)();
 const data=await (0,ctx.requestRoom)({...existing,questions:clean,playlist:ctx.selectedPlaylists.map(id=>(0,ctx.playlistIndex)().get(id)?.name||id),mountain:mountain?{levels:Math.max(5,Math.min(9,Number(ctx.config.mountainLevels)||6)),bonuses:ctx.config.mountainAttacks!=='off',individual:ctx.config.participation==='individual'}:undefined,input:ctx.config.input,musicGame:ctx.config.musicGame,showAnimations:ctx.showAnimations,showTheme,teamPlay:(0,ctx.sharedTeamsSelected)(),randomTeamCount:(0,ctx.sharedTeamsSelected)()?ctx.game?.teamPlan?.groups.length||2:0,settings:{...ctx.config.settings,autoHost:ctx.config.settings.autoHost&&(0,ctx.automaticChoicesAvailable)(),survival,survivalSuddenDeath:survival,bingo,bingoQcm:bingo,chain,chainCycle:chain?6:undefined,timelineMode:timelineAnchor?(ctx.config.timelineMode||'collective'):undefined,timelineAnchor,listening:bingo||chain?'continuous':ctx.config.settings.listening},effect});
 // Local display only: one phone represents one side, with no shared roster.
 if(ctx.config.participation==='shared-device'&&['blind','covers','coversQuiz'].includes(ctx.config.musicGame)){
  for(const question of questions)question.sharedDevice=true;
 }
 (0,ctx.recordLaunch)();
 (0,ctx.openHostRoom)(data,timelineOpening?[timelineOpening,...questions]:questions,effect,'studio');
 });
}

export async function prepareLibrarySelection(ctx,selection){
 if(ctx.busy||!selection.length)return;
 ctx.selectedPlaylists=[...new Set(selection.map(([id])=>id))];
 (0,ctx.savePlaylistSelection)();
 ctx.view='setup';
 (0,ctx.render)();
}

export async function resolvePlaylistSelection(ctx,selection,{allowPartial=false,check}={}){
 if(ctx.config.musicGame==='timeline'&&selection.some(([id])=>(0,ctx.isChronologyPlaylist)(id)))throw Error('Choisissez une playlist couvrant plusieurs époques pour la frise.');
 const required=requiredPlaylistSize(ctx.config);
 const started=Date.now();
 const desired=['tyrolien','survival'].includes(ctx.config.musicGame)?(0,ctx.musicalPreparationCount)(ctx.config):required;
 const settings={...ctx.config,count:required,...(ctx.config.musicGame==='covers'?{challenge:'coverChoice',artworkPool:ctx.vinylArtworkPool}:{})};
 const params=catalogParams(ctx.config,selection.map(([id])=>id));
 const path='/api/library/candidates?'+params;
 const {tracks:references}=await (ctx.candidates?ctx.candidates(path,check?.signal):ctx.hostRequest(path,'GET',undefined,check?.signal));
 if(settings.musicGame==='tyrolien'){
  const issue=mountainChoiceIssue(settings,references,selection.map(([id])=>id));
  if(issue)throw Error(issue);
 }
 const screenSelected=(0,ctx.isScreenSelection)(selection.map(([id])=>id));
 const screenMode=screenSelected&&!['covers','timeline','coversQuiz'].includes(settings.musicGame);
 const screenPlaylists=selection.map(([id])=>id);
 const screenOptions=(0,ctx.screenChoiceWorks)(references,selection.map(([id])=>id));
 const candidates=references.filter(candidate=>(!candidate.manualAudio||candidate.preview)&&Boolean((0,ctx.specialEntry)(candidate))&&(!screenMode||candidate.work&&!candidate.workUnconfirmed));
 const choiceTitles=(0,ctx.shuffle)([...new Set(references.map(t=>t.title).filter(Boolean))]).slice(0,300);
 const choiceArtists=(0,ctx.shuffle)([...new Set(references.map(t=>t.artist).filter(Boolean))]).slice(0,300);
 if(screenMode&&screenOptions.length<4)throw Error('Cette sélection contient moins de quatre œuvres cinéma/TV identifiées. Choisissez une playlist plus large.');
 if(!allowPartial&&candidates.length<required)throw Error(`Cette sélection contient ${candidates.length} titre(s) compatible(s) pour ${required} nécessaires.`);
 const known=new Map(Object.values(ctx.config.catalogScope?{}:ctx.verifiedPlaylists).flatMap(playlist=>playlist.tracks)
  .filter(track=>track.referenceId).map(track=>[track.referenceId,track]));
 for(const candidate of candidates)if(candidate.preview)known.set(candidate.id,candidate.preview);else if(candidate.manualAudio)known.delete(candidate.id);
 const played=new Set(ctx.eveningUsage.songs.map(String));
 const alreadyHeard=(candidate,hit)=>Boolean(hit?.id&&played.has(String(hit.id))||candidate?.aliasAudioIds?.some(id=>played.has(String(id))));
 const fresh=[], heard=[];
 let failedBatches=0;
 const neededCovers=settings.musicGame==='coversQuiz'&&settings.coversDirection!=='cover'?Math.max(required,Math.min(candidates.length,required*2)):required;
 const enough=tracks=>settings.musicGame==='soundtrack'?new Set(tracks.map(track=>(0,ctx.workKey)(track.entry?.[2]))).size>=required:
  settings.musicGame==='coversQuiz'?new Set(tracks.map(track=>track.entry?.map(ctx.workKey).join('|'))).size>=neededCovers:
  settings.musicGame==='timeline'&&screenSelected?new Set(tracks.map(track=>(0,ctx.workKey)(track.entry?.[0]))).size>=required:tracks.length>=required&&((0,ctx.fixedGameMusic)()||(0,ctx.musicQuestions)(tracks,settings).length>=required);
 const ordered=(0,ctx.shuffle)(candidates).sort((a,b)=>
  (check?Number(known.has(b.id))-Number(known.has(a.id)):0)||
  Number(alreadyHeard(a,known.get(a.id)))-Number(alreadyHeard(b,known.get(b.id)))||
  Number(known.has(b.id))-Number(known.has(a.id)));
 const limit=settings.catalogScope==='mp3'?ordered.length:Math.min(ordered.length,Math.max(48,desired*3));
 const knownCount=check?ordered.filter(t=>known.has(t.id)).length:0;
 const report=checked=>ctx.reportPreparation?.({phase:desired>required?'Extraits avec réserve':'Sélection des extraits',
  target:check?Math.min(desired,limit):desired,ready:Math.min(desired,fresh.length),checked,available:candidates.length,failed:checked-fresh.length-heard.length});
 report(0);
 const sufficientlyPrepared=tracks=>enough(tracks)&&(desired===required||(0,ctx.musicQuestions)(tracks,{...settings,count:desired}).length>=desired);
 for(let offset=0;offset<limit&&!sufficientlyPrepared(fresh);){
  check?.signal.throwIfAborted();
  if(check&&desired>required&&enough([...fresh,...heard])&&(Date.now()-started>=10000||!known.has(ordered[offset].id)))break;
  const batch=ordered.slice(offset,Math.min(offset+8,offset<knownCount?knownCount:limit));
  const missing=settings.catalogScope==='mp3'?[]:batch.filter(candidate=>!known.has(candidate.id)&&(!candidate.versionType||candidate.versionType==='studio'));
  const queries=new URLSearchParams(missing.map(({title,artist})=>['q',((settings.musicGame==='coversQuiz'?(0,ctx.coverPair)(title,artist)?.[4]||title:title)+' '+artist).slice(0,180)]));
  if(check&&missing.length)ctx.reportPreparation?.({phase:'Recherche des extraits manquants…'});
  const preview=missing.length?await (0,ctx.hostRequest)('/api/library/previews?'+queries,'GET',undefined,check?.signal):null;
  if(preview){
   failedBatches=preview.results.every(result=>result===null)?failedBatches+1:0;
   if(failedBatches>=2)throw Error('Le fournisseur d’extraits est indisponible. Réessayez dans quelques instants.');
  }
  const matches=new Map(missing.map((candidate,index)=>[candidate.id,
   (0,ctx.matchSpecialTrack)(preview?.results[index]||[],candidate.title,candidate.artist,settings.musicGame==='coversQuiz'?(0,ctx.coverPair)(candidate.title,candidate.artist)?.[4]:undefined,{exactArtist:settings.musicGame==='coversQuiz'})]));
  const checked=await Promise.allSettled(batch.map(async candidate=>{
   const hit=known.get(candidate.id)||matches.get(candidate.id);
   if(!hit||!ctx.config.explicit&&hit.explicit||settings.catalogScope==='mp3'&&hit.provider!=='MP3 local')return null;
   if(settings.musicGame==='coversQuiz'&&!(0,ctx.matchSpecialTrack)([hit],candidate.title,candidate.artist,(0,ctx.coverPair)(candidate.title,candidate.artist)?.[4],{exactArtist:true}))return null;
   let artwork=(candidate.manualArtwork||candidate.sharedArtwork||candidate.artwork?.startsWith('/api/music/artwork/'))?candidate.artwork:hit.artwork||candidate.artwork;
   if(settings.musicGame==='covers'&&!candidate.manualArtwork&&!candidate.sharedArtwork&&/^\/api\/music\/preview\/\d{1,20}$/.test(hit.preview)){
    // Cached library artwork can refer to a different edition. Use the actual
    // Deezer track played, not a title search or a possibly stale cover URL.
    artwork=await (0,ctx.exactVinylArtwork)(hit,check);
   }
   if(settings.musicGame==='covers')await (0,ctx.checkVinylImage)(artwork,check?.signal);
   if(!check&&artwork&&!candidate.artwork&&candidate.id)try{await (0,ctx.hostRequest)('/api/library/artwork','POST',{action:'remember',rows:[{id:candidate.id,url:artwork}]});}catch{}
   await probe(ctx,check,hit.preview);
   return {...hit,artwork,workPoster:candidate.gameWorkPoster,workPosterSource:candidate.gameWorkPosterSource,manualArtwork:candidate.manualArtwork,referenceId:candidate.id,versionGroup:candidate.versionGroup,compositionMbid:candidate.compositionMbid,aliasAudioIds:candidate.aliasAudioIds,year:candidate.year,genre:candidate.genre,genres:candidate.genres,origins:candidate.origins,timelineWork:settings.musicGame==='timeline'&&screenSelected,work:candidate.work,workUnconfirmed:candidate.workUnconfirmed,screenSelection:screenMode,screenPlaylists:screenMode?screenPlaylists:undefined,screenOptions:screenMode?screenOptions:undefined,choiceTitles,choiceArtists,entry:(0,ctx.specialEntry)(candidate),confirmedCover:candidate.confirmedCover};
  }));
  for(const result of checked){
   const track=result.status==='fulfilled'&&result.value;
   if(track)(ctx.wheelPrefs.avoidSongs&&alreadyHeard(track,track)?heard:fresh).push(track);
  }
  offset+=batch.length;
  report(offset);
 }
 check?.signal.throwIfAborted();
 const tracks=enough(fresh)?fresh:[...fresh,...heard];
 if(settings.musicGame==='tyrolien'&&!enough(tracks))throw Error('Aucun extrait jouable pour ce QCM. Vérifiez la source ou choisissez une autre playlist.');
 if(tracks!==fresh&&heard.length)(0,ctx.toast)('La sélection contient trop peu de titres inédits. Certains titres déjà joués pourront revenir.');
 if(!enough(tracks)&&settings.musicGame==='covers')throw (0,ctx.vinylSelectionError)((0,ctx.musicQuestions)(tracks,settings).length,required);
 if(!enough(tracks)&&ctx.config.musicGame==='bingo'){
  const playable=(0,ctx.musicQuestions)(tracks,settings).length;
  throw Error(`Bingo : ${playable} / 40 ${ctx.config.challenge==='artist'?'artistes distincts':'titres distincts'} vérifiés dans cette recherche. Ajoutez une autre playlist ou relancez la recherche.`);
 }
 if(!allowPartial&&!enough(tracks))throw Error(limit<ordered.length?'Pas assez d’extraits vérifiés dans les titres testés. Réduisez le nombre de questions ou réessayez.':'Cette sélection ne contient pas assez d’extraits disponibles pour ce jeu.');
 const ids=selection.map(([id])=>id);
 const name=ids.length===1&&ids[0]==='mix'?'Toutes les musiques':selection.map(([,label])=>label).join(' + ');
 if(ids.length===1){
  const id=ids[0];
  const previous=ctx.verifiedPlaylists[id]?.tracks||[];
  ctx.verifiedPlaylists[id]={id,name,tracks:[...new Map([...previous,...tracks].map(track=>[track.id,track])).values()].slice(-150)};
  try{(0,ctx.write)('declic.verifiedPlaylists',ctx.verifiedPlaylists);}catch{/* Le cache reste disponible en mémoire. */}
 }
 ctx.catalogPool={name,tracks,themeKey:'',playlistIds:ids};
 ctx.config.catalogFrom='explorer';(0,ctx.persistPool)();(0,ctx.saveConfig)();
}

export function musicCardCompatibility(ctx,candidate){
 const audio=candidate.preview?.preview;
 const cover=(0,ctx.coverEntry)(candidate.title,candidate.artist)||candidate.confirmedCover;
 return ctx.MUSIC_GAMES.map(([id,name])=>{
  const missing=[];
  if(!audio)missing.push('Source audio à associer');
  if(id==='timeline'&&!(0,ctx.timelineEntry)(candidate,false))missing.push('Année du catalogue requise');
  if(id==='coversQuiz'&&!cover)missing.push('Paire originale / reprise validée requise');
  if(id==='covers'&&!candidate.artwork)missing.push('Pochette à associer');
  return {id,name,missing,notes:id==='coversQuiz'?'La direction choisie et la disponibilité de l’autre enregistrement doivent être contrôlées.':id==='covers'?'La pochette et les trois propositions distinctes seront contrôlées à la préparation.':id==='timeline'?'Chronoscope nécessite aussi une sélection de dates adaptées.':'La disponibilité audio et la sélection complète sont vérifiées avant le jeu.'};
 });
}

export function specialEntry(ctx,candidate){
 const {title,artist,year,work,workUnconfirmed,playlists}=candidate;
 switch(ctx.config.musicGame){
  case 'timeline':return (0,ctx.timelineEntry)(candidate,(0,ctx.isScreenSelection)(ctx.selectedPlaylists));
  case 'soundtrack':{
   const category=ctx.config.soundtrackCategory||'soundtrack';
   const tags=category==='soundtrack'?['films','disney']:category==='tvThemes'?['tv','series','shows','cartoons']:['films','disney','tv','series','shows','cartoons'];
   return work&&!workUnconfirmed&&tags.some(tag=>playlists?.includes(tag))?[title,artist,(0,ctx.frenchScreenTitle)(work)]:null;
  }
  case 'coversQuiz':{
   return (0,ctx.coverEntry)(title,artist)||(candidate.confirmedCover?[title,artist,candidate.confirmedCover.artist,candidate.confirmedCover.title,title]:null);
  }
  default:return [];
 }
}

export async function completeCoverEntries(ctx,entries){
 const completed=[];
 let originals=new Map();
 if(entries.some(row=>row.track.confirmedCover))try{const data=await (0,ctx.hostRequest)('/api/library/candidates?'+catalogParams(ctx.config,[]));originals=new Map(data.tracks.map(t=>[t.id,t.preview]));}catch{}
 for(let offset=0;offset<entries.length;offset+=6){
  const batch=entries.slice(offset,offset+6);
  const queries=new URLSearchParams(batch.map(({entry})=>['q',((entry[3]||entry[0])+' '+entry[2]).slice(0,180)]));
  let results=[];try{results=(await (0,ctx.hostRequest)('/api/library/previews?'+queries)).results||[];}catch{}
  const checked=await Promise.all(batch.map(async (row,i)=>{const originalTrack=originals.get(row.track.confirmedCover?.originalId)||(0,ctx.matchSpecialTrack)(results[i]||[],row.entry[3]||row.entry[0],row.entry[2],undefined,{exactArtist:true});if(originalTrack&&(ctx.config.explicit||!originalTrack.explicit)){try{await (0,ctx.checkPreview)(originalTrack.preview);return {...row,originalTrack};}catch{}}return row;}));
  completed.push(...checked);
 }
 return (0,ctx.orientCoverEntries)(completed,ctx.config.coversDirection);
}

export async function loadSpecialQuestions(ctx,mode,fromLibrary=false){
 if(fromLibrary){
  const count=mode==='timeline'?Math.max(5,Number(ctx.config.timelineCount)||5)+1:Number(ctx.config.count)||10;
  let entries=ctx.catalogPool.tracks.map(track=>({track,entry:track.entry}));
  if(mode==='coversQuiz')entries=await (0,ctx.completeCoverEntries)(entries);
  return (0,ctx.specialQuestions)(mode,entries,{...ctx.config,count,screenOptions:(0,ctx.isScreenSelection)(ctx.selectedPlaylists)?ctx.catalogPool.tracks[0]?.screenOptions:undefined});
 }
 const entries=[];
 const selected=ctx.config.catalogFrom==='explorer'?ctx.catalogPool.tracks:[];
 if(mode==='timeline'&&selected.filter(track=>track.year>0).length>=6){
  const entries=selected.filter(track=>track.year>0).map(track=>({track,entry:[track.title,track.artist,track.year]}));
  return (0,ctx.specialQuestions)(mode,entries,{...ctx.config,count:Number(ctx.config.timelineCount||5)+1});
 }
 if((0,ctx.isCinema)(mode)&&selected.length){
  const checked=await Promise.allSettled(selected.filter(track=>(ctx.config.explicit||!track.explicit)&&(0,ctx.specialEntry)(track)).map(async track=>{
   await (0,ctx.checkPreview)(track.preview);
   return {track,entry:(0,ctx.specialEntry)(track)};
  }));
  return (0,ctx.specialQuestions)(mode,checked.filter(result=>result.status==='fulfilled').map(result=>result.value),ctx.config);
 }
 const source=mode==='allSoundtracks'?[...ctx.SPECIAL_TRACKS.soundtrack,...ctx.SPECIAL_TRACKS.tvThemes]:ctx.SPECIAL_TRACKS[mode];
 const distinct=mode==='allSoundtracks'?[...new Map(source.map(entry=>[entry[2],entry])).values()]:source;
 const seeds=(0,ctx.shuffle)(distinct);
 const needed=mode==='timeline'?Math.max(6,Number(ctx.config.timelineCount||5)+1):ctx.config.count;
 for(let i=0;i<seeds.length&&entries.length<(mode==='coversQuiz'&&ctx.config.coversDirection!=='cover'?needed*2:needed);i+=3){
  const batch=await Promise.allSettled(seeds.slice(i,i+3).map(async entry=>{
   const [title,artist,,alternateTitle,providerTitle]=entry;
   const data=await (0,ctx.apiJSON)('/api/music/search?q='+encodeURIComponent((mode==='coversQuiz'?providerTitle||title:title)+' '+artist));
   const track=(0,ctx.matchSpecialTrack)(data.tracks||[],title,artist,mode==='coversQuiz'?providerTitle:alternateTitle,{exactArtist:mode==='coversQuiz'});
   if(track&&(mode==='coversQuiz'||(0,ctx.isCinema)(mode))){
    if(!ctx.config.explicit&&track.explicit)return null;
    await (0,ctx.checkPreview)(track.preview);
   }
   return track?{entry,track}:null;
  }));
  for(const item of batch)if(item.status==='fulfilled'&&item.value)entries.push(item.value);
 }
 if(!entries.length&&mode!=='coversQuiz'&&!(0,ctx.isCinema)(mode))throw Error('Aucun extrait de cette sélection n’est disponible sur Deezer pour le moment.');
 return (0,ctx.specialQuestions)(mode,mode==='coversQuiz'?await (0,ctx.completeCoverEntries)(entries):entries,{...ctx.config,count:needed});
}

export async function loadThemes(ctx,check){ctx.catalogMessage='Recherche des extraits disponibles…';(0,ctx.render)();const key=ctx.config.themes.join(','),data=await (0,ctx.apiJSON)('/api/music/selection?themes='+encodeURIComponent(key),check?.signal);check?.signal.throwIfAborted();ctx.catalogPool={name:data.name,tracks:data.tracks,themeKey:key};ctx.config.catalogFrom='themes';ctx.config.source='catalog';(0,ctx.persistPool)();(0,ctx.saveConfig)();ctx.catalogMessage=`${data.tracks.length} titres avec un extrait disponible. Les titres seront mélangés au lancement.`;}

export async function loadPlaylist(ctx,id){const data=await (0,ctx.apiJSON)('/api/music/playlist?id='+encodeURIComponent(id));if(!data.tracks.length)throw Error('Cette playlist ne contient pas d’extrait disponible. Essayez une autre sélection.');ctx.catalogPool={name:data.name,tracks:data.tracks,themeKey:''};ctx.config.catalogFrom='explorer';ctx.config.source='catalog';ctx.catalogResults={tracks:data.tracks,playlists:[]};ctx.catalogSearchType='tracks';(0,ctx.persistPool)();(0,ctx.saveConfig)();ctx.catalogMessage=`${data.tracks.length} titres jouables importés${data.limited?' parmi les 100 premiers de la playlist':''}.`;}

export async function withBusy(ctx,task){if(ctx.busy)return;ctx.busy=true;(0,ctx.render)();try{await task();}catch(e){ctx.catalogMessage=e.message||'Impossible de charger cette sélection.';(0,ctx.toast)(ctx.catalogMessage);}finally{ctx.busy=false;(0,ctx.render)();}}
