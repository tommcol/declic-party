import {verificationCompareValue} from './music-verification.js';
const verificationOutcome=(status,source,detail,extra={})=>({status,source,detail,...extra});
const verificationTemporary=(source,error)=>verificationOutcome('temporary-error',source,String(error?.message||error).slice(0,240));
// Strict candidate scoring: exact credits are required by the provider adapter.
const candidateNorm=v=>String(v||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function automationConfidence(track,candidate,policy){
 const criteria=[];
 if(!candidate?.providerId)return {score:0,level:'uncertain',criteria:['Aucun candidat unique']};
 let score=65;criteria.push('Titre et artiste exacts : 65');
 const id=track.creditCorrected?null:track.deezerId;
 if(id&&String(id)!==String(candidate.providerId)||track.isrc&&candidate.isrc&&track.isrc.toUpperCase()!==candidate.isrc.toUpperCase())return {score:0,level:'uncertain',criteria:['Identifiant contradictoire']};
 if(id&&String(id)===String(candidate.providerId)){score+=35;criteria.push('Identifiant Deezer identique : +35');}
 if(track.isrc&&candidate.isrc&&track.isrc.toUpperCase()===candidate.isrc.toUpperCase()){score+=35;criteria.push('ISRC identique : +35');}
 if(track.album&&candidate.album&&candidateNorm(track.album)===candidateNorm(candidate.album)){score+=15;criteria.push('Album identique : +15');}
 const expected=track.deezerAlbumId||track.deezerAssociation?.albumId;
 if(expected&&candidate.albumId&&String(expected)!==String(candidate.albumId))return {score:0,level:'uncertain',criteria:['Édition différente']};
 if(track.album&&candidate.album&&candidateNorm(track.album)!==candidateNorm(candidate.album))score=Math.min(score,64);
 score=Math.min(score,100);
 return {score,level:score>=policy.high?'reliable':score>=policy.probable?'probable':'uncertain',criteria};
}
export async function inspectVerification({track:t,fields,shared={}},services){
 const out={};const has=f=>fields.includes(f);
 const put=(f,r)=>{if(has(f))out[f]=r;};
 const metadataFields=['identity','album','year','genre','identifiers','artwork'];
 const directYear=services.studioPipeline&&has('year')&&t.isrc;
 let coverError=null;
 if(has('artwork')&&!shared.artwork&&!t.artwork&&services.cover&&(t.localFile||t.releaseMbid)){
  try{const image=await services.cover(t);if(image)put('artwork',verificationOutcome('verified',image.source,'Pochette associée à la référence',{fill:{artwork:image.url},share:Boolean(t.albumResourceId&&image.source.startsWith('Cover Art Archive'))}));}catch(error){coverError=error;}
 }
 const need=metadataFields.filter(f=>has(f)&&!shared[f]&&!out[f]&&!(f==='year'&&directYear));
 if(directYear){
  if(t.versionType&&t.versionType!=='studio')put('year',verificationOutcome('review','MusicBrainz','Version distincte : année originale à confirmer'));
  else try{const year=await services.year(t.isrc,t);put('year',{...verificationCompareValue(t.year,year,'MusicBrainz · ISRC'),fill:{year}});}catch(e){put('year',verificationTemporary('MusicBrainz',e));}
 }
 if(has('artwork')&&shared.artwork)out.artwork=shared.artwork;
 if(has('poster')&&shared.poster)out.poster=shared.poster;
 if(has('mp3')){
  put('mp3',t.localFile?verificationOutcome('verified','Index MP3 local','Fichier indexé et inchangé'):t.localId?verificationOutcome('review','Index MP3 local','Fichier absent ou modifié ; réindexer le dossier'):services.mp3Configured?verificationOutcome('missing','Index MP3 local','Aucun MP3 associé dans l’index actuel'):verificationOutcome('review','Index MP3 local','Dossier MP3 non configuré'));
 }
 if(has('classification')){
  try{const c=await services.classify(t);const consistent=c.tags.every(tag=>t.playlists?.includes(tag));const apply=services.policy&&(c.source==='genre'||services.studioPipeline&&c.source==='Gemini · tri éditorial')&&!c.review&&c.tags.length&&!t.protectedFields?.includes('tags');put('classification',verificationOutcome(c.review||!consistent&&!apply?'review':'verified',c.source||'Classification locale',c.review?'Genres incertains':consistent?'Classification cohérente':apply?'Catégories issues des genres documentés':'Proposition de catégories à confirmer', {value:c.tags,...(apply&&!consistent?{fill:{autoTags:c.tags}}:{})}));}
  catch(e){put('classification',verificationTemporary('Classification locale',e));}
 }
 if(has('poster')&&!out.poster){
  try{put('poster',await services.poster(t));}catch(e){put('poster',verificationTemporary('Affiches cinéma / TV',e));}
 }
 if(need.length){
  try{
   const m=await services.metadata(t,need);
   if(!m.providerId){
    for(const f of need)put(f,verificationOutcome(m.choices?.length?'review':'missing','Deezer',m.choices?.length?'Plusieurs éditions possibles':'Aucune correspondance exacte'));
   }else if(t.isrc&&m.isrc&&t.isrc.toUpperCase()!==m.isrc.toUpperCase()||t.versionType&&m.versionType&&t.versionType!==m.versionType){
    for(const f of need)put(f,verificationOutcome('review','Deezer','ISRC différent : version à confirmer'));
   }else{
    const confidence=services.policy?automationConfidence(t,m,services.policy):null;
    put('identity',verificationOutcome('verified','Deezer','Crédits identiques'));
    if(has('album'))put('album',{...verificationCompareValue(t.album,m.album),fill:{album:m.album}});
    if(has('identifiers'))put('identifiers',{...verificationCompareValue(t.isrc,m.isrc),fill:{isrc:m.isrc,...(m.versionType&&(t.deezerId===m.providerId||t.isrc&&m.isrc&&t.isrc===m.isrc)?{versionType:m.versionType}:{})}});
    if(has('genre'))put('genre',m.metadataRetry?verificationTemporary('Deezer','Informations album temporairement indisponibles'):{...verificationCompareValue(t.genreLabels,m.genreLabels),fill:{genreLabels:m.genreLabels}});
    if(has('year')){
     if((t.versionType&&t.versionType!=='studio')||(m.versionType&&m.versionType!=='studio'))put('year',verificationOutcome('review','MusicBrainz','Version distincte : année originale à confirmer, date d’enregistrement séparée'));
     else if(m.isrc){
      try{const year=await services.year(m.isrc,t);put('year',{...verificationCompareValue(t.year,year,'MusicBrainz · ISRC'),fill:{year}});}
      catch(e){put('year',verificationTemporary('MusicBrainz',e));}
     }else put('year',verificationOutcome('review','Deezer','Année de l’édition seulement ; année originale non confirmée'));
    }
    if(has('artwork')&&!out.artwork){
     const key=t.albumResourceId;
     if(key?.startsWith('dz:')&&m.albumId!==key.slice(3))put('artwork',verificationOutcome('review','Deezer','L’édition ne correspond pas à l’album associé'));
     else if(m.artwork){
      await services.checkArtwork(m.artwork);
      if(t.artwork&&t.artwork!==m.artwork)put('artwork',verificationOutcome('review','Deezer','Pochette différente ; confirmation nécessaire',{value:m.artwork}));
      else put('artwork',verificationOutcome('verified','Deezer','Pochette de la référence exacte',{fill:{artwork:m.artwork},share:Boolean(key?.startsWith('dz:')&&!t.artwork)}));
     }else put('artwork',verificationOutcome('missing','Deezer','Pochette non trouvée',{share:Boolean(key?.startsWith('dz:')&&m.albumId===key.slice(3))}));
    }
    if(confidence)for(const f of need)if(out[f]){
     out[f].confidence=confidence;
     if(out[f].status==='verified'&&confidence.level!=='reliable')out[f]={...out[f],status:'review',detail:confidence.level==='probable'?'Correspondance probable : validation requise':'Correspondance incertaine : à vérifier'};
    }
   }
  }catch(e){for(const f of need)if(!out[f])put(f,verificationTemporary('Deezer',e));}
 }
 // Additional local providers only handle unresolved fields. Never replace an accepted result.
 const pending=f=>has(f)&&out[f]?.status!=='verified'&&!shared[f];
 const missingFields=['identity','album','year','identifiers','artwork','genre'].filter(pending);
 let acoustic=null,recording=null,acousticConflict=false;
 if(t.localFile&&services.acoustic&&(has('identity')||has('identifiers')||has('mp3'))){
  try{
   acoustic=await services.acoustic(t);
   if(acoustic?.recordingId&&t.recordingMbid&&acoustic.recordingId!==t.recordingMbid){
    put('identity',verificationOutcome('review','AcoustID · Chromaprint','Identifiant de l’enregistrement différent : à confirmer'));
    put('identifiers',verificationOutcome('review','AcoustID · Chromaprint','Identifiant de l’enregistrement différent : à confirmer'));
    acousticConflict=true;acoustic=null;
   }
  }catch(e){if(pending('identity'))put('identity',verificationTemporary('AcoustID · Chromaprint',e));}
 }
 if(!acousticConflict&&services.recording&&(missingFields.length||acoustic?.recordingId&&has('identifiers'))){
  try{
   const evidence={...t,...(!t.recordingMbid&&acoustic?.recordingId?{recordingMbid:acoustic.recordingId}:{})};
   recording=await services.recording(evidence);
   if(recording){
    const source=acoustic?.recordingId?'MusicBrainz · AcoustID':'MusicBrainz';
    const compare=(f,key,value)=>{
     if(!pending(f)||!value)return;
     // Conflicting provider proposals must remain manual decisions.
     if(out[f]?.status==='review'&&out[f].value&&candidateNorm(out[f].value)!==candidateNorm(value))return;
     const r=verificationCompareValue(t[key],value,source);
     put(f,recording.trusted?{...r,fill:{[key]:value}}:{...r,status:'review',detail:'Correspondance textuelle : confirmer la version'});
    };
    if(pending('identity')&&recording.trusted)put('identity',verificationOutcome('verified',source,'Crédits et identifiant concordants'));
    compare('album','album',recording.album);
    if(pending('genre')&&recording.genres?.length&&!t.genreLabels?.length)put('genre',verificationOutcome('review',source,'Genres proposés : vérifier la classification',{value:recording.genres}));
    if(!t.versionType||t.versionType==='studio')compare('year','year',recording.year);
    if(pending('identifiers')){
     const r=verificationCompareValue(t.recordingMbid,recording.recordingMbid,source);
     put('identifiers',recording.trusted?{...r,fill:{recordingMbid:recording.recordingMbid,...(recording.isrc?{isrc:recording.isrc}:{})}}:{...r,status:'review',detail:'Identifiant MusicBrainz proposé : version à confirmer'});
    }
   }
  }catch(e){for(const f of missingFields)if(!out[f]||out[f].status==='missing')put(f,verificationTemporary('MusicBrainz',e));}
 }
 if(pending('artwork')&&!t.artwork&&services.cover&&recording?.trusted&&recording.releaseMbid&&!t.releaseMbid){
  // Do not infer the edition from a recording when the album is unknown or linked to another edition.
  if(t.album&&candidateNorm(t.album)===candidateNorm(recording.album)&&!t.deezerAlbumId&&!t.deezerAssociation?.albumId&&!t.albumResourceId?.startsWith('dz:')){
   try{const image=await services.cover({...t,releaseMbid:recording.releaseMbid});if(image)put('artwork',verificationOutcome('verified',image.source,'Édition unique concordante',{fill:{artwork:image.url}}));}
   catch(e){if(out.artwork?.status!=='review')put('artwork',verificationTemporary('Cover Art Archive',e));}
  }else if(!out.artwork||out.artwork.status==='missing')put('artwork',verificationOutcome('review','MusicBrainz · Cover Art Archive','Édition proposée : confirmer l’album avant de récupérer sa pochette',{value:recording.releaseMbid}));
 }
 if(coverError&&pending('artwork')&&out.artwork?.status==='missing')put('artwork',verificationTemporary('Pochette locale / Cover Art Archive',coverError));
 if(has('audio')&&t.localFile){put('audio',verificationOutcome('verified','MP3 local','Source audio locale disponible'));}
 else if(has('audio')){
  try{
   const {hit,status,metadata}=await services.audio(t);
   if(hit){
    const confidence=services.policy?automationConfidence(t,metadata,services.policy):null;
    if(confidence&&confidence.level!=='reliable')put('audio',verificationOutcome('review','Deezer','Extrait proposé : '+confidence.level,{providerId:hit.id,confidence}));
    else {await services.checkAudio(hit);put('audio',verificationOutcome('verified','Deezer','Extrait accessible',{providerId:hit.id,explicit:hit.explicit,...(confidence?{confidence}:{})}));}
   }
   else put('audio',verificationOutcome(status==='ambiguous'?'review':'missing','Deezer',status==='unavailable'?'Version trouvée sans extrait':status==='ambiguous'?'Version à confirmer':'Aucun extrait correspondant'));
  }catch(e){put('audio',verificationTemporary('Deezer',e));}
 }
 return out;
}

