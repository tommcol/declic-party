export const verificationFields=['audio','mp3','artwork','poster','identity','album','year','genre','identifiers','classification'];
export const verificationTerminalStatuses=new Set(['verified','manual','not-applicable']);
const verificationStatuses=new Set(['unverified','verified','manual','review','missing','temporary-error','not-applicable']);
const verificationCanon=v=>JSON.stringify(v??null);
const verificationNorm=v=>String(v||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const verificationPresent=v=>Array.isArray(v)?v.length>0:Boolean(v);
export function verificationIdentityKey(t){return verificationCanon([t.title,t.artist]);}
export function verificationSignature(t,field){
 const identity=[t.title,t.artist], edition=[t.albumResourceId,t.album,t.releaseMbid,t.deezerAlbumId,t.deezerAssociation?.albumId];
 const fields={
  audio:[t.preview?.id,t.deezerId,t.deezerAssociation?.id,t.audioStatus,t.audioRetryAt,t.isrc],
  mp3:[t.localId,t.localFile],
  artwork:[...edition,t.artwork,t.manualArtwork],
  poster:[t.work,t.workUnconfirmed,t.workResourceIds,t.workPoster,...(t.screenCandidate?[t.screenCandidate]:[])],
  identity:[],album:[...edition,t.albumArtist,t.releaseYear,t.releaseDate,t.releaseType],year:[t.year,t.yearSource],genre:[t.genreLabels],
  identifiers:[t.isrc,t.deezerId,t.recordingMbid,t.releaseMbid,t.versionType,t.durationSeconds],classification:[t.classificationSource,t.classificationReview,t.genreLabels,t.playlists?.filter(p=>['rock','disco','dance','pop','var','rapfr','rapus','reggae','world','instrumental'].includes(p)).sort()]
 };
 return verificationCanon([...identity,...fields[field]]);
}
const verificationFieldMap={identity:['title','artist'],artwork:['artwork'],poster:['work','screenTags'],album:['album'],year:['year','originalYear'],genre:['genreLabels'],identifiers:['isrc','recordingMbid','releaseMbid','deezerAssociation'],classification:['tags'],audio:['audio','deezerAssociation'],mp3:[]};
export function evidence(t,field,ctx={}){
 const locks=new Set(t.protectedFields||[]), keys=verificationFieldMap[field], reviews=ctx.reviews||{};
 const result=(status,source,detail,at=null,attempts=0,nextAt=0)=>({status,source,detail,at,attempts,nextAt});
 const relevant=keys.map(k=>reviews[k]).filter(Boolean);
 const isLocked=field==='identity'?keys.every(k=>locks.has(k)):keys.some(k=>locks.has(k));
 if(field==='audio'&&t.manualAudio)return result('manual','Association manuelle','Association protégée ; disponibilité non garantie');
 if(field==='audio'&&t.audioRetryAt)return result('temporary-error','Contrôle audio précédent',t.audioRetryReason||'Lecture indisponible',null,t.audioRetryAttempts||1,t.audioRetryAt);
 if(field==='mp3'&&t.localFile)return result('verified','Index MP3 local','Fichier indexé et inchangé');
 if(field==='audio'&&t.preview&&['verified','credit-verified'].includes(t.audioStatus))return result('verified','Contrôle audio précédent','Extrait contrôlé');
 if(field==='audio'&&['no-match','ambiguous','unavailable'].includes(t.audioStatus))return result(t.audioStatus==='ambiguous'?'review':t.audioStatus==='unavailable'?'temporary-error':'missing','Recherche audio précédente',t.audioStatus,null,1,0);
 const resource=field==='artwork'?ctx.album:field==='poster'?ctx.work:null;
 if(field==='artwork'&&t.manualArtwork&&t.artwork)return result('manual','Correction protégée','Pochette confirmée manuellement');
 if(field==='artwork'&&ctx.artworkAttempt&&!t.artwork)return result(ctx.artworkAttempt===Number.MAX_SAFE_INTEGER?'missing':'temporary-error','Recherche de pochette précédente','Tentative conservée',null,1,ctx.artworkAttempt===Number.MAX_SAFE_INTEGER?0:ctx.artworkAttempt);
 if(resource?.status==='manual'&&verificationPresent(field==='artwork'?t.artwork:t.workPoster))return result('manual',resource.imageSource||'Ressource validée', 'Image confirmée');
 if(resource?.status==='notApplicable')return result('not-applicable','Ressource partagée','Déclarée non applicable');
 if(resource?.status==='missing')return result('missing','Recherche de ressource précédente','Aucune correspondance',null,1);
 if(resource?.status==='temporary')return result('temporary-error','Recherche de ressource précédente','Fournisseur indisponible',null,1,resource.retryAt||0);
 if(resource?.status==='review'&&resource.candidates?.length)return result('review','Recherche de ressource précédente','Image à confirmer',null,1);
 if(isLocked&&field!=='poster'){
  const value={identity:t.title&&t.artist,artwork:t.artwork,album:t.album,year:t.year,genre:t.genreLabels,identifiers:t.isrc||t.deezerId||t.recordingMbid,classification:t.playlists,audio:t.preview}[field];
  return result('manual','Correction protégée',verificationPresent(value)?'Valeur confirmée manuellement':'Valeur volontairement laissée vide',t.deezerVerification?.checkedAt||null);
 }
 if(field==='year'&&t.year&&/MusicBrainz · ISRC|Correction manuelle/.test(t.yearSource||''))return result(t.yearSource==='Correction manuelle'?'manual':'verified',t.yearSource,'Année confirmée');
 if(relevant.length&&(field!=='identity'||relevant.length===2)){
  const r=relevant.find(x=>x.status!=='verified')||relevant[0];
  const status=r.status==='unprocessed'?'unverified':r.status;
  if(verificationStatuses.has(status))return result(status,r.source||'Contrôle de fiche', 'État enregistré dans la fiche',r.at,1,status==='temporary-error'?(Date.parse(r.at)||0)+3600000:0);
 }
 if(field==='poster'&&!t.work&&!t.workResourceIds?.length&&!t.screenCandidate?.tag)return result('not-applicable','Catalogue','Aucune œuvre associée');
 if(field==='poster'&&t.workUnconfirmed)return result('review','Catalogue','Œuvre à confirmer');
 if(field==='classification'&&t.classificationReview)return result('review',t.classificationSource||'Catalogue','Classification à confirmer');
 if(field==='classification'&&t.classified&&t.classificationVersion===1&&['genre','artist-consensus'].includes(t.classificationSource))return result('verified',t.classificationSource,'Classification déjà calculée');
 return result('unverified',null,null);
}
export function currentVerification(t,field,stored,ctx={}){
 const signature=verificationSignature(t,field), initial=evidence(t,field,ctx);
 // Explicit manual validation always takes precedence. A changed identity or resource invalidates old results.
 if(initial.status==='manual'||initial.status==='not-applicable')return {...initial,signature};
 if(stored?.signature===signature){
  if(initial.at&&Date.parse(initial.at)>Date.parse(stored.at||0))return {...initial,signature};
  return stored;
 }
 if(stored)return {...initial,status:initial.status==='verified'&&field!=='mp3'?'review':initial.status,signature};
 return {...initial,signature};
}
export function shouldVerify(record,mode,now=Date.now()){
 if(record.status==='manual'||record.status==='not-applicable')return false;
 if(mode==='retry'&&record.previousFailure)return true;
 if(mode==='force'||mode==='track')return true;
 if(record.status==='temporary-error')return mode==='retry'||record.nextAt<=now;
 if(mode==='individual'&&['missing','review'].includes(record.status))return true;
 if(record.status==='missing'||record.status==='review'&&record.attempts>0)return mode==='retry';
 return !verificationTerminalStatuses.has(record.status)&&mode!=='retry';
}
export function recordResult(previous,outcome,signature,now=Date.now()){
 if(!verificationStatuses.has(outcome.status))throw Error('État de vérification inconnu.');
 const attempts=(previous?.attempts||0)+1;
 return {...outcome,signature,attempts,at:new Date(now).toISOString(),nextAt:outcome.status==='temporary-error'?Math.max(outcome.retryAt||0,now+Math.min(7*86400000,300000*2**Math.min(11,attempts-1))):0};
}
export function verificationCompareValue(current,found,source='Deezer'){
 if(!verificationPresent(found))return {status:'missing',source,detail:'Information non trouvée'};
 const equal=Array.isArray(current)?verificationCanon([...current].sort())===verificationCanon([...found].sort()):verificationNorm(current)===verificationNorm(found);
 return !verificationPresent(current)||equal?{status:'verified',source,detail:'Information confirmée',value:found}:{status:'review',source,detail:'Valeur différente ; correction manuelle requise',value:found};
}
export function planVerification(items,mode,fields=verificationFields){
 const queue=[];let ignored=0;
 for(const {track,records,isNew} of items){
  if(mode==='new'&&!isNew)continue;
  const pending=fields.filter(f=>shouldVerify(records[f],mode));
  ignored+=fields.length-pending.length;
  if(pending.length)queue.push({id:track.id,fields:pending});
 }
 return {queue,total:queue.reduce((n,x)=>n+x.fields.length,0),ignored};
}
