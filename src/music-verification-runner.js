import {verificationCompareValue} from './music-verification.js';
const verificationOutcome=(status,source,detail,extra={})=>({status,source,detail,...extra});
const verificationTemporary=(source,error)=>verificationOutcome('temporary-error',source,String(error?.message||error).slice(0,240),Number.isSafeInteger(error?.retryAt)?{retryAt:error.retryAt}:{});
// Strict candidate scoring: exact credits are required by the provider adapter.
const presentEntries=(source,keys)=>Object.fromEntries(keys.filter(k=>source[k]!==null&&source[k]!==undefined&&source[k]!==''&&source[k]!==0).map(k=>[k,source[k]]));
const albumFill=m=>presentEntries(m,['album','albumArtist','releaseYear','releaseDate','releaseType','releaseMbid']);
const recordingFill=m=>presentEntries(m,['recordingMbid','isrc','versionType','durationSeconds']);
const candidateNorm=v=>String(v||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function automationConfidence(track,candidate,policy){
 const criteria=[];
 if(!candidate?.providerId)return {score:0,level:'uncertain',criteria:['Aucun candidat unique']};
 let score=65;criteria.push('Titre et artiste exacts : 65');
 const id=track.creditCorrected?null:track.deezerId;
 if(candidate.staleReference&&(!track.isrc||track.isrc.toUpperCase()!==candidate.isrc?.toUpperCase()))
  return {score:0,level:'uncertain',criteria:['Ancienne référence indisponible, nouvelle édition à confirmer']};
 if(id&&String(id)!==String(candidate.providerId)&&!candidate.staleReference||track.isrc&&candidate.isrc&&track.isrc.toUpperCase()!==candidate.isrc.toUpperCase())return {score:0,level:'uncertain',criteria:['Identifiant contradictoire']};
 if(id&&String(id)===String(candidate.providerId)){score+=35;criteria.push('Identifiant Deezer identique : +35');}
 if(track.isrc&&candidate.isrc&&track.isrc.toUpperCase()===candidate.isrc.toUpperCase()){score+=35;criteria.push('ISRC identique : +35');}
 if(track.album&&candidate.album&&candidateNorm(track.album)===candidateNorm(candidate.album)){score+=15;criteria.push('Album identique : +15');}
 const expected=track.deezerAlbumId||track.deezerAssociation?.albumId;
 if(expected&&candidate.albumId&&String(expected)!==String(candidate.albumId))return {score:0,level:'uncertain',criteria:['Édition différente']};
 if(track.album&&candidate.album&&candidateNorm(track.album)!==candidateNorm(candidate.album))score=Math.min(score,64);
 if(candidate.recordingConsensus&&!track.isrc&&!id&&!track.album&&!expected){score=Math.max(score,90);criteria.push('Même ISRC dans plusieurs éditions concordantes : enregistrement identifié');}
 if(candidate.earliestSelected&&!track.isrc&&!id&&!track.album&&!expected){score=Math.max(score,90);criteria.push('Première sortie identifiée (titre, artiste et version exacts)');}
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
 // The compact studio starts with Deezer; use MusicBrainz for unresolved fields.
 const pending=f=>has(f)&&out[f]?.status!=='verified'&&!shared[f];
 const missingFields=['identity','album','year','identifiers','artwork','genre'].filter(pending);
 let acoustic=null,recording=null,acousticConflict=false,deezerCandidate=null;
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
 if(services.deezerFirst&&services.metadata&&!acousticConflict&&(missingFields.length||has('audio')&&!t.localFile)){
   try{deezerCandidate=await services.metadata(t,missingFields);}catch{/* Independent providers still run. */}
  }
  const deezerReliable=services.deezerFirst&&deezerCandidate?.providerId&&automationConfidence(t,deezerCandidate,services.policy||{high:90,probable:65}).level==='reliable';
  const deezerCoverage={identity:deezerReliable,album:deezerCandidate?.album&&!deezerCandidate.editionAmbiguous,year:deezerReliable&&deezerCandidate.earliestSelected&&Number.isInteger(deezerCandidate.releaseYear),identifiers:deezerCandidate?.isrc,artwork:deezerCandidate?.artwork&&!deezerCandidate.editionAmbiguous,genre:deezerCandidate?.genreLabels?.length&&!deezerCandidate.editionAmbiguous};
  const mbPending=f=>pending(f)&&!(deezerReliable&&deezerCoverage[f]);
  const needsRecording=!deezerReliable||missingFields.some(f=>!deezerCoverage[f])||acoustic?.recordingId&&has('identifiers');
  if(needsRecording&&!acousticConflict&&services.recording&&(missingFields.length||has('audio')&&!t.localFile||acoustic?.recordingId&&has('identifiers'))){
  try{
   const evidence={...t,...(!t.recordingMbid&&acoustic?.recordingId?{recordingMbid:acoustic.recordingId}:{})};
   recording=await services.recording(evidence);
   // A textual match alone cannot certify the recording. Try an independent ISRC
   // from Deezer, and require MusicBrainz to confirm the same recording.
   if(!recording?.trusted&&!evidence.isrc&&services.metadata&&(missingFields.length||has('audio'))){
    try{
     deezerCandidate??=await services.metadata(t,missingFields);
     const stdVer=v=>!v||['studio','remaster','radio'].includes(v);
     if(!deezerCandidate?.staleReference&&deezerCandidate?.providerId&&deezerCandidate.isrc&&(!t.versionType||!deezerCandidate.versionType||t.versionType===deezerCandidate.versionType||(stdVer(t.versionType)&&stdVer(deezerCandidate.versionType)))){
      const confirmed=await services.recording({...evidence,isrc:deezerCandidate.isrc,...(recording?.recordingMbid?{recordingMbid:recording.recordingMbid}:{})});
      if(confirmed?.trusted&&(!recording?.recordingMbid||confirmed.recordingMbid===recording.recordingMbid))recording=confirmed;
     }
    }catch{/* Keep the original MusicBrainz proposal. */}
   }
   if(recording){
    const source=acoustic?.recordingId?'MusicBrainz · AcoustID':'MusicBrainz';
    const compare=(f,key,value)=>{
     if(!mbPending(f)||!value)return;
     // Conflicting provider proposals must remain manual decisions.
     if(out[f]?.status==='review'&&out[f].value&&candidateNorm(out[f].value)!==candidateNorm(value))return;
     const r=verificationCompareValue(t[key],value,source);
     put(f,recording.trusted?{...r,fill:{[key]:value}}:{...r,status:'review',detail:'Correspondance textuelle : confirmer la version'});
    };
    if(mbPending('identity'))put('identity',recording.trusted?verificationOutcome('verified',source,'Crédits et identifiant concordants'):verificationOutcome('review',source,'Crédits concordants : confirmer l’enregistrement'));
    compare('album','album',recording.album);
    if(out.album?.status==='verified'&&recording.trusted)out.album.fill=albumFill(recording);
    if(mbPending('genre')&&recording.genres?.length){
     const r=verificationCompareValue(t.genreLabels,recording.genres,source);
     if(recording.trusted&&recording.genresConfirmed)put('genre',{...r,fill:{genreLabels:recording.genres}});
     else if(!t.genreLabels?.length)put('genre',verificationOutcome('review',source,'Genres proposés : vérifier la classification',{value:recording.genres}));
    }
    if((!t.versionType||['studio','remaster','radio'].includes(t.versionType))&&(!recording.versionType||['studio','remaster','radio'].includes(recording.versionType)))compare('year','year',recording.year);
    else if(mbPending('year')&&recording.year)put('year',verificationOutcome('review',source,'Date de cette version : année originale à confirmer',{value:recording.year}));
    if(mbPending('identifiers')){
     const r=verificationCompareValue(t.recordingMbid,recording.recordingMbid,source);
     put('identifiers',recording.trusted?{...r,fill:recordingFill(recording)}:{...r,status:'review',detail:'Identifiant MusicBrainz proposé : version à confirmer'});
    }
   }
  }catch(e){for(const f of missingFields)if(mbPending(f)&&(!out[f]||out[f].status==='missing'))put(f,verificationTemporary('MusicBrainz',e));}
 }
 if(pending('artwork')&&!(deezerReliable&&deezerCoverage.artwork)&&!t.artwork&&services.cover&&recording?.trusted&&recording.releaseMbid&&!t.releaseMbid){
  // A single, selected edition can supply both the missing album and its cover.
  if(recording.album&&(!t.album&&!t.protectedFields?.includes('album')||candidateNorm(t.album)===candidateNorm(recording.album))&&!t.deezerAlbumId&&!t.deezerAssociation?.albumId&&!t.albumResourceId?.startsWith('dz:')){
   try{const image=await services.cover({...t,releaseMbid:recording.releaseMbid});if(image)put('artwork',verificationOutcome('verified',image.source,'Édition unique concordante',{fill:{artwork:image.url}}));}
   catch(e){if(out.artwork?.status!=='review')put('artwork',verificationTemporary('Cover Art Archive',e));}
  }else if(!t.deezerAlbumId&&!t.deezerAssociation?.albumId&&!t.albumResourceId?.startsWith('dz:')&&(!out.artwork||out.artwork.status==='missing'))put('artwork',verificationOutcome('review','MusicBrainz · Cover Art Archive','Édition proposée : confirmer l’album avant de récupérer sa pochette',{value:recording.releaseMbid}));
 }
 // Keep an unconfirmed MusicBrainz suggestion, but accept independent recording evidence.
 if(pending('identifiers')&&!t.isrc&&!recording?.isrc&&!deezerCandidate?.staleReference&&deezerCandidate?.isrc&&deezerCandidate.providerId&&!recording?.trusted&&!acousticConflict){
  const confidence=automationConfidence(t,deezerCandidate,services.policy||{high:90,probable:65});
  if(confidence.level==='reliable'&&(!t.versionType||!deezerCandidate.versionType||t.versionType===deezerCandidate.versionType))
   put('identifiers',verificationOutcome('verified','Deezer','ISRC de l’enregistrement confirmé',{fill:{isrc:deezerCandidate.isrc},confidence}));
 }
 const supplementRecording=has('identifiers')&&out.identifiers?.status==='verified'&&recording?.trusted&&recording.isrc&&(!t.versionType&&!recording.versionType||!t.durationSeconds&&!recording.durationSeconds);
 const need=metadataFields.filter(f=>has(f)&&!shared[f]&&(!['verified','review'].includes(out[f]?.status)||f==='artwork'&&out[f]?.source==='MusicBrainz · Cover Art Archive')&&!(f==='year'&&directYear));
 if(directYear&&!["verified","review"].includes(out.year?.status)){
  if(t.versionType&&!['studio','remaster','radio'].includes(t.versionType))put('year',verificationOutcome('review','MusicBrainz','Version distincte : année originale à confirmer'));
  else try{const year=await services.year(t.isrc,t);put('year',{...verificationCompareValue(t.year,year,'MusicBrainz · ISRC'),fill:{year}});}catch(e){put('year',verificationTemporary('MusicBrainz',e));}
  if(['temporary-error','missing'].includes(out.year?.status)&&!need.includes('year'))need.push('year');
 }
 if(has('artwork')&&shared.artwork)out.artwork=shared.artwork;
 if(has('poster')&&shared.poster)out.poster=shared.poster;
 if(has('mp3')){
  put('mp3',t.localFile?verificationOutcome('verified','Index MP3 local','Fichier indexé et inchangé'):t.localId?verificationOutcome('review','Index MP3 local','Fichier absent ou modifié ; réindexer le dossier'):services.mp3Configured?verificationOutcome('missing','Index MP3 local','Aucun MP3 associé dans l’index actuel'):verificationOutcome('review','Index MP3 local','Dossier MP3 non configuré'));
 }
 if(has('classification')){
  try{const c=await services.classify({...t,...(out.genre?.status==='verified'?out.genre.fill:{})});const consistent=c.tags.every(tag=>t.playlists?.includes(tag));const apply=services.policy&&(c.source==='genre'||services.studioPipeline&&c.source==='Gemini · tri éditorial')&&!c.review&&c.tags.length&&!t.protectedFields?.includes('tags');put('classification',verificationOutcome(c.review||!consistent&&!apply?'review':'verified',c.source||'Classification locale',c.review?'Genres incertains':consistent?'Classification cohérente':apply?'Catégories issues des genres documentés':'Proposition de catégories à confirmer', {value:c.tags,...(apply&&!consistent?{fill:{autoTags:c.tags}}:{})}));}
  catch(e){put('classification',verificationTemporary('Classification locale',e));}
 }
 if(has('poster')&&!out.poster){
  try{put('poster',await services.poster(t));}catch(e){put('poster',verificationTemporary('Affiches cinéma / TV',e));}
 }
 if(need.length||supplementRecording){
  const putMetadata=(f,r)=>{if(need.includes(f)&&(!out[f]||!["temporary-error","review"].includes(out[f].status)||r.status!=="missing"))put(f,r);};
  try{
   const m=deezerCandidate||await services.metadata(t,need);
   if(supplementRecording&&m.providerId&&m.isrc?.toUpperCase()===recording.isrc.toUpperCase()){
    const extra=presentEntries(m,['versionType','durationSeconds'].filter(k=>!t[k]&&!recording[k]));
    if(Object.keys(extra).length)out.identifiers={...out.identifiers,source:out.identifiers.source+' · Deezer',fill:{...out.identifiers.fill,...extra}};
   }
   if(!m.providerId){
    for(const f of need)putMetadata(f,verificationOutcome(m.choices?.length?'review':'missing','Deezer',m.choices?.length?'Plusieurs éditions possibles':'Aucune correspondance exacte'));
   }else if(t.isrc&&m.isrc&&t.isrc.toUpperCase()!==m.isrc.toUpperCase()||t.versionType&&m.versionType&&t.versionType!==m.versionType&&!( ['studio','remaster','radio'].includes(t.versionType)&&['studio','remaster','radio'].includes(m.versionType) )){
    for(const f of need)putMetadata(f,verificationOutcome('review','Deezer','ISRC différent : version à confirmer'));
   }else{
    const confidence=services.policy?automationConfidence({...t,...(recording?.trusted&&recording.isrc?{isrc:recording.isrc}:{})},m,services.policy):null;
    putMetadata('identity',verificationOutcome('verified','Deezer','Crédits identiques'));
    if(need.includes('album')&&m.editionAmbiguous)putMetadata('album',verificationOutcome('review','Deezer','Plusieurs éditions du même enregistrement : confirmer l’album',{value:m.album,choices:m.choices}));
    else if(need.includes('album')){
     const sameEdition=!(t.deezerAlbumId||t.deezerAssociation?.albumId)||String(t.deezerAlbumId||t.deezerAssociation?.albumId)===String(m.albumId);
     const r=verificationCompareValue(t.album,m.album);
     putMetadata('album',sameEdition&&!t.releaseMbid?{...r,fill:albumFill(m)}:{...r,status:'review',detail:'Édition différente ou à confirmer'});
    }
    if(need.includes('identifiers'))putMetadata('identifiers',{...verificationCompareValue(t.isrc,m.isrc),fill:{...presentEntries(m,['isrc']),...(String(t.deezerId||'')===String(m.providerId)||m.earliestSelected||t.isrc&&m.isrc&&t.isrc.toUpperCase()===m.isrc.toUpperCase()?presentEntries(m,['versionType','durationSeconds']):{})}});
    if(need.includes('genre')&&m.editionAmbiguous)putMetadata('genre',verificationOutcome('review','Deezer','Genre de l’édition proposée à confirmer',{value:m.genreLabels}));
    else if(need.includes('genre'))putMetadata('genre',m.metadataRetry?verificationTemporary('Deezer','Informations album temporairement indisponibles'):{...verificationCompareValue(t.genreLabels,m.genreLabels),fill:{genreLabels:m.genreLabels}});
    if(need.includes('year')){
     if((t.versionType&&!['studio','remaster','radio'].includes(t.versionType))||(m.versionType&&!['studio','remaster','radio'].includes(m.versionType)))putMetadata('year',verificationOutcome('review','MusicBrainz','Version distincte : année originale à confirmer, date d’enregistrement séparée'));
     else {
      const reportedYear=m.releaseYear||m.proposedYear;
      const editionYear=Number.isInteger(reportedYear)&&reportedYear>=1900&&reportedYear<=new Date().getFullYear()&&(!t.isrc||t.isrc.toUpperCase()===m.isrc?.toUpperCase())&&!m.staleReference&&!m.editionAmbiguous?reportedYear:null;
      const proposal=()=>verificationOutcome('review','Deezer','Année de l’édition seulement ; année originale non confirmée',editionYear?{value:editionYear}:{});
      if(services.deezerFirst&&m.earliestSelected&&editionYear&&confidence?.level==='reliable')putMetadata('year',{...verificationCompareValue(t.year,editionYear,'Deezer · première sortie trouvée'),fill:{year:editionYear}});
      else if(m.isrc&&!['temporary-error','missing'].includes(out.year?.status)){
       try{const year=await services.year(m.isrc,t);putMetadata('year',!year&&editionYear?proposal():{...verificationCompareValue(t.year,year,'MusicBrainz · ISRC'),fill:{year}});}
       catch(e){putMetadata('year',editionYear&&!(services.deezerFirst&&e.retryAt)?proposal():{...verificationTemporary('MusicBrainz',e),...(editionYear?{value:editionYear}: {})});}
      }else if(services.deezerFirst&&out.year?.status==='temporary-error'&&out.year.retryAt&&editionYear)out.year={...out.year,value:editionYear,detail:'Année de l’édition Deezer proposée ; première sortie encore à vérifier.'};
      else if(editionYear||!['temporary-error','missing'].includes(out.year?.status))putMetadata('year',proposal());
     }
    }
    if(need.includes('artwork')){
     const key=t.albumResourceId;
     if(m.editionAmbiguous)putMetadata('artwork',verificationOutcome('review','Deezer','Pochette trouvée : plusieurs éditions, choisir dans la fiche',{value:m.artwork,choices:m.choices}));
     else if(t.releaseMbid||out.album?.fill?.releaseMbid||key?.startsWith('dz:')&&m.albumId!==key.slice(3))putMetadata('artwork',verificationOutcome('review','Deezer','L’édition ne correspond pas à l’album associé'));
     else if(m.artwork){
      if(t.artwork&&t.artwork!==m.artwork)putMetadata('artwork',verificationOutcome('review','Deezer','Pochette différente ; confirmation nécessaire',{value:m.artwork}));
      else try{const saved=await services.checkArtwork(m.artwork);putMetadata('artwork',verificationOutcome('verified','Deezer',saved?'Pochette de la référence exacte enregistrée localement':'Pochette de la référence exacte (en ligne)',{fill:{artwork:saved||m.artwork},share:Boolean(key?.startsWith('dz:')&&!t.artwork)}));}
      catch(e){putMetadata('artwork',verificationTemporary('Deezer · pochette',e));}
     }else putMetadata('artwork',verificationOutcome('missing','Deezer','Pochette non trouvée',{share:Boolean(key?.startsWith('dz:')&&m.albumId===key.slice(3))}));
    }
    if(confidence)for(const f of need)if(out[f]){
     out[f].confidence=confidence;
     if(f==='identifiers'&&confidence.level!=='reliable'&&m.isrc&&String(t.deezerId||'')===String(m.providerId)&&!m.staleReference&&out[f].status==='verified'){
      out[f].fill={isrc:m.isrc};continue;
     }
     if(out[f].status==='verified'&&confidence.level!=='reliable')out[f]={...out[f],status:'review',detail:confidence.level==='probable'?'Correspondance probable : validation requise':'Correspondance incertaine : à vérifier'};
    }
   }
  }catch(e){for(const f of need)if(!out[f])put(f,verificationTemporary('Deezer',e));}
 }
 if(coverError&&pending('artwork')&&out.artwork?.status==='missing')put('artwork',verificationTemporary('Pochette locale / Cover Art Archive',coverError));
 if(has('audio')&&t.localFile){put('audio',verificationOutcome('verified','MP3 local','Source audio locale disponible'));}
 else if(has('audio')){
  try{
   const confirmedTrack=recording?.trusted&&recording.isrc&&!t.isrc?{...t,isrc:recording.isrc}:t;
   const {hit,status,metadata,fallbackAudio,alternate}=await services.audio(confirmedTrack);
   if(hit){
    const confidence=services.policy?automationConfidence(alternate?{...confirmedTrack,deezerId:null,album:null,deezerAlbumId:null,deezerAssociation:null}:confirmedTrack,metadata,services.policy):null;
    if(fallbackAudio||confidence&&confidence.level!=='reliable')put('audio',verificationOutcome('review','Deezer',fallbackAudio?'Extrait de secours proposé : à vérifier':'Extrait proposé : '+confidence.level,{providerId:hit.id,...(confidence?{confidence}:{})}));
    else {await services.checkAudio(hit);put('audio',verificationOutcome('verified','Deezer','Extrait accessible',{providerId:hit.id,explicit:hit.explicit,...(confidence?{confidence}:{})}));}
   }
   else put('audio',verificationOutcome(status==='ambiguous'?'review':'missing','Deezer',status==='unavailable'?'Version trouvée sans extrait':status==='ambiguous'?'Version à confirmer':'Aucun extrait correspondant'));
  }catch(e){put('audio',verificationTemporary('Deezer',e));}
 }
 for(const field of fields)if(!out[field])put(field,verificationOutcome('missing','Sources consultées','Information non trouvée'));
 return out;
}

