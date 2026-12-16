import {verificationCompareValue} from './music-verification.js';
const verificationOutcome=(status,source,detail,extra={})=>({status,source,detail,...extra});
const verificationTemporary=(source,error)=>verificationOutcome('temporary-error',source,String(error?.message||error).slice(0,240));
export async function inspectVerification({track:t,fields,shared={}},services){
 const out={};const has=f=>fields.includes(f);
 const put=(f,r)=>{if(has(f))out[f]=r;};
 const metadataFields=['identity','album','year','genre','identifiers','artwork'];
 const need=metadataFields.filter(f=>has(f)&&!shared[f]);
 if(has('artwork')&&shared.artwork)out.artwork=shared.artwork;
 if(has('poster')&&shared.poster)out.poster=shared.poster;
 if(has('mp3')){
  put('mp3',t.localFile?verificationOutcome('verified','Index MP3 local','Fichier indexé et inchangé'):t.localId?verificationOutcome('review','Index MP3 local','Fichier absent ou modifié ; réindexer le dossier'):services.mp3Configured?verificationOutcome('missing','Index MP3 local','Aucun MP3 associé dans l’index actuel'):verificationOutcome('review','Index MP3 local','Dossier MP3 non configuré'));
 }
 if(has('classification')){
  try{const c=await services.classify(t);const consistent=c.tags.every(tag=>t.playlists?.includes(tag));put('classification',verificationOutcome(c.review||!consistent?'review':'verified',c.source||'Classification locale',c.review?'Genres incertains':consistent?'Classification cohérente':'Proposition de catégories à confirmer', {value:c.tags}));}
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
   }else if(t.isrc&&m.isrc&&t.isrc.toUpperCase()!==m.isrc.toUpperCase()){
    for(const f of need)put(f,verificationOutcome('review','Deezer','ISRC différent : version à confirmer'));
   }else{
    put('identity',verificationOutcome('verified','Deezer','Crédits identiques'));
    if(has('album'))put('album',{...verificationCompareValue(t.album,m.album),fill:{album:m.album}});
    if(has('identifiers'))put('identifiers',{...verificationCompareValue(t.isrc,m.isrc),fill:{isrc:m.isrc}});
    if(has('genre'))put('genre',m.metadataRetry?verificationTemporary('Deezer','Informations album temporairement indisponibles'):{...verificationCompareValue(t.genreLabels,m.genreLabels),fill:{genreLabels:m.genreLabels}});
    if(has('year')){
     if(m.isrc){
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
   }
  }catch(e){for(const f of need)if(!out[f])put(f,verificationTemporary('Deezer',e));}
 }
 if(has('audio')){
  try{
   const {hit,status}=await services.audio(t);
   if(hit){await services.checkAudio(hit);put('audio',verificationOutcome('verified','Deezer','Extrait accessible',{providerId:hit.id,explicit:hit.explicit}));}
   else put('audio',verificationOutcome(status==='ambiguous'?'review':'missing','Deezer',status==='unavailable'?'Version trouvée sans extrait':status==='ambiguous'?'Version à confirmer':'Aucun extrait correspondant'));
  }catch(e){put('audio',verificationTemporary('Deezer',e));}
 }
 return out;
}
