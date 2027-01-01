import {cleanArtistCredit,creditKey,creditParts,equalCredits} from './music-credits.js';
import {versionFromDeezer} from './deezer-enrichment.js';
import {baseVersionTitle} from '../public/music-versions.js';
const THEMES={
 fr:{name:'Variété française',emoji:'🇫🇷',queries:['artist:"Jean-Jacques Goldman"','artist:"France Gall"','artist:"Céline Dion"','artist:"Stromae"']},
 pop:{name:'Pop & rock',emoji:'🎸',queries:['artist:"Queen"','artist:"Coldplay"','artist:"Michael Jackson"','artist:"ABBA"']},
 dance:{name:'Disco & dance',emoji:'🪩',queries:['artist:"Daft Punk"','artist:"Earth, Wind & Fire"','artist:"Dua Lipa"','artist:"Kool & The Gang"']},
 rap:{name:'Rap français',emoji:'🎤',queries:['artist:"MC Solaar"','artist:"IAM"','artist:"Orelsan"','artist:"Soprano"']},
 eighties:{name:'Les années 80',emoji:'📼',queries:['artist:"Indochine" track:"L’aventurier"','artist:"Jean-Jacques Goldman" track:"Quand la musique est bonne"','artist:"Michael Jackson" track:"Billie Jean"','artist:"a-ha" track:"Take On Me"','artist:"Eurythmics" track:"Sweet Dreams"','artist:"Europe" track:"The Final Countdown"','artist:"Vanessa Paradis" track:"Joe le taxi"','artist:"France Gall" track:"Ella, elle l’a"']},
 family:{name:'En famille',emoji:'🌈',queries:['artist:"Henri Dès"','artist:"Aldebert"','artist:"Kids United"','artist:"Le Roi Lion"']}
};
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const catalogError=()=>reply({error:'Le catalogue Deezer est momentanément indisponible. Vos questions et fichiers personnels restent disponibles.'},502);
async function deezer(path,params={},attempt=0){
 const url=new URL('https://api.deezer.com'+path);for(const [k,v]of Object.entries(params))url.searchParams.set(k,String(v));
 const key=new Request(url),cache=globalThis.caches?.default;let response=await cache?.match(key);
 if(!response){
  response=await fetch(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Object.assign(Error('Catalogue indisponible'),response.status===404?{providerCode:800}:{});
  if(!response.headers.get('content-type')?.includes('json'))throw Error('Réponse non JSON');
  const raw=await boundedProviderBody(response,600000);const data=JSON.parse(raw);
  if(data.error){
   if(data.error.code===4&&attempt<2){await new Promise(resolve=>setTimeout(resolve,1200*(attempt+1)));return deezer(path,params,attempt+1);}
   throw Object.assign(Error('Deezer '+String(data.error.type||'API')+': '+String(data.error.message||'indisponible').slice(0,140)),{providerCode:data.error.code});
  }
  await cache?.put(key,new Response(raw,{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=300'}}));
  return data;
 }
 return response.json();
}
async function boundedProviderBody(response,max){const reader=response.body.getReader();let size=0;const chunks=[];try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Réponse trop grande');}chunks.push(value);}}finally{reader.releaseLock();}const bytes=new Uint8Array(size);let at=0;for(const b of chunks){bytes.set(b,at);at+=b.byteLength;}return new TextDecoder().decode(bytes);}
function track(t){if(!t?.id||!t.preview||!t.artist?.name)return null;let preview;try{preview=new URL(t.preview);}catch{return null;}if(preview.protocol!=='https:'||!preview.hostname.endsWith('.dzcdn.net'))return null;return {id:String(t.id),title:String(t.title||'').slice(0,180),artist:String(t.artist.name).slice(0,180),artwork:t.album?.cover_medium||t.album?.cover_big||null,link:t.link||`https://www.deezer.com/track/${t.id}`,preview:'/api/music/preview/'+t.id,rank:Number(t.rank)||0,explicit:!!t.explicit_lyrics,provider:'Deezer'};}
const catalogKey=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function uniqueTracks(ts){const seen=new Set();return ts.filter(t=>{if(!t)return false;const key=(t.artist+' '+t.title.replace(/\s*[-(].*$/,'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});}

export async function resolveManualDeezerTrack(value,{enrich=false}={}){
 let id=String(value||'').trim();
 if(!/^\d{1,20}$/.test(id)){
  let url;
  try{url=new URL(id);}catch{throw Object.assign(Error('Collez un lien Deezer vers un titre.'),{invalidLink:true});}
  for(let hop=0;hop<=5;hop++){
   if(url.protocol!=='https:'||url.username||url.password||url.port)throw Object.assign(Error('Lien Deezer invalide.'),{invalidLink:true});
   if(['www.deezer.com','deezer.com','m.deezer.com'].includes(url.hostname)){
    const match=url.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?track\/(\d{1,20})\/?$/i);
    if(match){id=match[1];break;}
    if(!url.pathname.startsWith('/s/'))throw Object.assign(Error('Le lien doit désigner une chanson, pas un album ou une playlist.'),{invalidLink:true});
   }
   if(!['deezer.page.link','link.deezer.com','www.deezer.com','deezer.com','m.deezer.com'].includes(url.hostname)||hop===5)throw Object.assign(Error('Lien de partage Deezer non reconnu.'),{invalidLink:true});
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
   const location=response.headers.get('location');
   await response.body?.cancel();
   if(![301,302,303,307,308].includes(response.status)||!location)throw Object.assign(Error('Lien court non résolu : ouvrez-le dans Deezer et copiez le lien complet du titre.'),response.status===404?{providerCode:800}:{invalidLink:response.status<400});
   url=new URL(location,url);
  }
 }
 if(!/^\d{1,20}$/.test(id))throw Object.assign(Error('Identifiant Deezer invalide.'),{invalidLink:true});
 const item=await deezer('/track/'+id);
 if(String(item?.id)!==id||!item.artist?.name)throw Object.assign(Error('Titre Deezer introuvable.'),{providerCode:800});
 const hit={id,title:String(item.title||'').slice(0,180),artist:String(item.artist.name).slice(0,180),albumId:/^\d{1,20}$/.test(String(item.album?.id||''))?String(item.album.id):null,album:String(item.album?.title||'').slice(0,180),releaseYear:Number(String(item.release_date||'').match(/^\d{4}/)?.[0])||null,isrc:String(item.isrc||'').slice(0,24),artwork:libraryArtwork(item.album?.cover_medium||item.album?.cover_big),link:'https://www.deezer.com/track/'+id,explicit:Boolean(item.explicit_lyrics),preview:track(item)?.preview||null};
 if(!enrich)return hit;
 const metadata=await deezerLibraryMetadata({id,title:hit.title,artist:hit.artist,deezerId:id},null,item);
 const {genreLabels,albumArtist,releaseYear,releaseDate,releaseType,durationSeconds,metadataRetry}=metadata;
 const statuses={};
 for(const field of ['albumArtist','releaseDate','releaseYear','releaseType','genreLabels'])statuses[field]=metadataRetry?'temporary':(Array.isArray(metadata[field])?metadata[field].length:Boolean(metadata[field]))?'found':'missing';
 return {...hit,genreLabels,albumArtist,releaseYear,releaseDate,releaseType,durationSeconds,isrc:metadata.isrc||hit.isrc||null,versionType:versionFromDeezer(item.title,item.title_version,releaseType),statuses};
}

export async function libraryPreviews(queries){
 const results=[];
 for(let offset=0;offset<queries.length;offset+=4){
  const batch=await Promise.allSettled(queries.slice(offset,offset+4).map(async q=>{
   const data=await deezer('/search',{q,limit:40});
   return uniqueTracks((data.data||[]).map(track));
  }));
  results.push(...batch.map(result=>result.status==='fulfilled'?result.value:null));
 }
 return results;
}
// Remove a film-name wrapper only when it exactly matches the known work.
export function previewSearchTitle(reference){
 const title=String(reference.title||'').trim(),work=String(reference.work||'').trim();
 const wrapped=title.match(/^(.+?)\s*\(([^()]+)\)$/);
 return work&&wrapped&&musicExact(wrapped[1])===musicExact(work)?wrapped[2].trim():title;
}
const guestSuffix=/\s+\(\s*(?:feat\.?|featuring|ft\.?|duet with|with)\s+([^()]+)\)\s*$/i;
const soundtrackSuffix=/\s*\(\s*(?:de\s+[«"“]|from\s+[«"“]|bande originale|original motion picture|soundtrack)[^()]*\)\s*$/i;
const providerTitleParts=item=>{
 let title=String(item.title||'').trim(),guests=[],changed=true;
 while(changed){
  changed=false;
  const nextSound=title.replace(soundtrackSuffix,'').trim();
  if(nextSound!==title){title=nextSound;changed=true;continue;}
  const guest=title.match(guestSuffix);
  if(guest){guests=[...creditParts(guest[1]),...guests];title=title.slice(0,guest.index).trim();changed=true;}
 }
 return {title,guests};
};
function deezerArtistMatches(rowArtist,wantedArtist){
 const cleaned=cleanArtistCredit(wantedArtist),candidate=cleanArtistCredit(rowArtist);
 if(creditKey(candidate)===creditKey(cleaned))return true;
 if(equalCredits(cleaned,[candidate]))return true;
 return creditParts(cleaned).map(creditKey).includes(creditKey(candidate));
}
function deezerCreditMatch(item,reference){
 const wanted=cleanArtistCredit(reference.artist),primary=cleanArtistCredit(item.artist?.name);
 if(creditKey(primary)===creditKey(wanted)||equalCredits(wanted,[primary]))return true;
 const contributors=(item.contributors||[]).filter(v=>!v.role||/^(main|featured|artist)$/i.test(v.role)).map(v=>v.name);
 const guests=providerTitleParts(item).guests;
 // A suffix describes a collaboration, not a remix or live version.
 // Structured credits, if supplied, must agree with the requested artists.
 return equalCredits(wanted,[primary,...contributors,...guests])&&(!contributors.length||equalCredits(wanted,[primary,...contributors]));
}
function deezerTitleMatch(item,reference){
 const wanted=musicExact(previewSearchTitle(reference)),parts=providerTitleParts(item);
 return musicExact(item.title)===wanted||musicExact(parts.title)===wanted||identifiedRadioTitle(item,reference,previewSearchTitle(reference));
}
function deezerVersionMatch(item,reference){
 const version=versionFromDeezer(providerTitleParts(item).title,item.title_version,null);
 return (!reference.versionType||String(item.id)===String(reference.deezerId)||reference.isrc&&item.isrc&&String(reference.isrc).toUpperCase()===String(item.isrc).toUpperCase()||version===reference.versionType||reference.versionType==='studio'&&!version)&&(!reference.isrc||!item.isrc||String(item.isrc).toUpperCase()===String(reference.isrc).toUpperCase());
}
const deezerCandidateMatch=(item,reference)=>deezerTitleMatch(item,reference)&&deezerCreditMatch(item,reference)&&deezerVersionMatch(item,reference);
export async function libraryPreviewMatch(reference){
 const title=previewSearchTitle(reference),artist=cleanArtistCredit(reference.artist),primary=creditParts(artist)[0]||artist;
 let found=false,uncertain=false;
 if(/^\d{1,20}$/.test(reference.deezerId||'')){
  try{const item=await deezer('/track/'+reference.deezerId);if(String(item.id)===reference.deezerId&&deezerCandidateMatch(item,reference)){found=true;const mapped=track(item);if(mapped)return {status:'found',hit:mapped};}}
  catch(error){if(error.providerCode!==800)throw error;}
 }
 if(!reference.deezerId&&validMusicIsrc(reference.isrc)){
  try{const item=await deezer('/track/isrc:'+reference.isrc.toUpperCase());if(deezerCandidateMatch(item,reference)&&sameMusicIsrc(reference.isrc,item.isrc)){found=true;const mapped=track(item);if(mapped)return {status:'found',hit:mapped};}}
  catch(error){if(error.providerCode!==800)throw error;}
 }
 const response=await deezer('/search',{q:(title+' '+primary).slice(0,180),limit:40});
 if(!Array.isArray(response.data))throw Error('Réponse Deezer invalide.');
 let details=0;
 const candidates=response.data.filter(row=>deezerTitleMatch(row,reference)).sort((a,b)=>Number(musicExact(b.title)===musicExact(title))-Number(musicExact(a.title)===musicExact(title)));
 for(const row of candidates){
  if(!deezerArtistMatches(row.artist?.name,artist))continue;
  let item=row;
  const exactArtist=creditKey(cleanArtistCredit(row.artist?.name))===creditKey(artist)||equalCredits(artist,[row.artist?.name]);
  if(!exactArtist||reference.isrc){
   if(details++>=8){uncertain=true;continue;}
   if(!/^\d{1,20}$/.test(String(row.id||'')))continue;
   try{item=await deezer('/track/'+row.id);}catch(error){if(error.providerCode===800)continue;throw error;}
   if(String(item.id)!==String(row.id)||!deezerCandidateMatch(item,reference)){uncertain=true;continue;}
  }
  if(!deezerCandidateMatch(item,reference)){uncertain=true;continue;}
  found=true;const mapped=track(item);if(mapped)return {status:'found',hit:mapped};
 }
 return {status:found?'unavailable':uncertain?'ambiguous':'no-match',hit:null};
}
function libraryArtwork(value){
 try{const url=new URL(value);return url.protocol==='https:'&&url.hostname.endsWith('.dzcdn.net')&&!url.username&&!url.password&&!url.port&&url.href.length<=500?url.href:null;}catch{return null;}
}
const musicExact=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const validMusicIsrc=v=>/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(v||'');
const sameMusicIsrc=(a,b)=>validMusicIsrc(a)&&validMusicIsrc(b)&&a.toUpperCase()===b.toUpperCase();
const identifiedRadioTitle=(item,input,title=input.title)=>sameMusicIsrc(input.isrc,item.isrc)&&(!input.versionType||input.versionType==='radio')&&versionFromDeezer(item.title,item.title_version,null)==='radio'&&musicExact(baseVersionTitle(item.title))===musicExact(title);
const matchingMetadataEdition=(item,input)=>(!input.album||musicExact(item.album?.title)===musicExact(input.album))&&(!(input.deezerAssociation?.albumId||input.deezerAlbumId)||String(item.album?.id)===String(input.deezerAssociation?.albumId||input.deezerAlbumId));
const playlistAlbumMemo=new Map();
async function deezerImportAlbum(id,batch){
 const cached=playlistAlbumMemo.get(id);if(cached&&cached.until>Date.now())return cached.value;
 if(!batch.has(id))batch.set(id,deezer('/album/'+id));
 const value=await batch.get(id);
 if(String(value.id)===id){if(playlistAlbumMemo.size>=500)playlistAlbumMemo.delete(playlistAlbumMemo.keys().next().value);playlistAlbumMemo.set(id,{value,until:Date.now()+3600000});}
 return value;
}
const compilationOrReissuePattern=/\b(?:best of|greatest hits|anthology|collection|essential|gold|ultimate|deluxe|super deluxe|anniversary|remaster(?:ed)?|karaoke|tribute|soundtrack|motion picture|this is it|hits|legacy|playlist|compil|coffret|intégrale|l['’]essentiel)\b/i;
const isReissueAlbum=(albumTitle,recordType,wantLive)=>recordType==='compilation'||compilationOrReissuePattern.test(albumTitle||'')||(!wantLive&&(recordType==='live'||/\blive\b/i.test(albumTitle||'')));
const isQuotaError=error=>error?.providerCode===4;
function earliestIsoDate(...values){
 const valid=values.filter(v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number(v.slice(0,4))>=1900).sort();
 return valid[0]||'9999-99-99';
}
export async function deezerLibraryMetadata(input, albumCache, suppliedTrack, options={}){
 let providerId=input.deezerId,t=suppliedTrack,editionAmbiguous=false,recordingConsensus=false,earliestSelected=false,choices=[];
 const wantLive=input.versionType==='live';
 const canAutoEarliest=Boolean(options.preferEarliest&&!input.deezerId&&!input.isrc&&!input.album&&!input.deezerAlbumId&&!input.deezerAssociation?.albumId);
 // A discontinued provider reference must not prevent an independent lookup.
 if(/^\d{1,20}$/.test(providerId||'')&&!t&&options.strictEdition&&!input.deezerAssociation&&!input.manualAudio){
  let direct;
  try{direct=await deezer('/track/'+providerId);}catch(error){if(error.providerCode!==800)throw error;}
  if(direct&&String(direct.id)===String(providerId)&&deezerCandidateMatch(direct,input))t=direct;
  else{
   const next=await deezerLibraryMetadata({...input,deezerId:null},albumCache,undefined,options);
   return {...next,staleReference:true};
  }
 }
 if(!providerId&&validMusicIsrc(input.isrc)&&(options.strictEdition||creditParts(cleanArtistCredit(input.artist)).length<=1)){
  try{const item=await deezer('/track/isrc:'+input.isrc.toUpperCase());
   if(sameMusicIsrc(input.isrc,item.isrc)&&deezerCandidateMatch(item,input)&&matchingMetadataEdition(item,input)&&/^\d{1,20}$/.test(String(item.id))){t=item;providerId=String(item.id);}
  }catch(error){if(error.providerCode!==800)throw error;}
 }
 if(!providerId){
  const artist=cleanArtistCredit(input.artist),parts=creditParts(artist),multi=parts.length>1;
  let found=await deezer('/search',{q:(multi?previewSearchTitle(input)+' '+parts[0]:artist+' '+previewSearchTitle(input)).slice(0,180),limit:40});
  if(!Array.isArray(found.data))throw Error('Réponse Deezer invalide.');
  if(options.strictEdition&&!found.data.some(row=>deezerTitleMatch(row,input)&&deezerArtistMatches(row.artist?.name,artist))){
   const title=previewSearchTitle(input).replace(/["\\]/g,' ');
   const alternate=await deezer('/search',{q:('track:"'+title+'" artist:"'+(parts[0]||artist).replace(/["\\]/g,' ')+'"').slice(0,180),limit:40});
   if(!Array.isArray(alternate.data))throw Error('Réponse Deezer invalide.');
   found=alternate;
  }
  const rows=[...new Map(found.data.filter(row=>deezerTitleMatch(row,input)&&/^\d{1,20}$/.test(String(row.id))&&deezerArtistMatches(row.artist?.name,artist)).map(row=>[String(row.id),row])).values()];
  let matches=rows,allRowsExamined=true;
  if(multi||options.strictEdition&&input.isrc){
   if(rows.length>10&&!canAutoEarliest)return {id:input.id,choices:rows.slice(0,8).map(row=>({providerId:String(row.id),album:String(row.album?.title||'').slice(0,120)}))};
   if(rows.length>10)allRowsExamined=false;
   matches=[];
   for(const row of rows.slice(0,10)){
    let detail;
    try{detail=await deezer('/track/'+row.id);}
    catch(error){if(error.providerCode===800)continue;if(canAutoEarliest&&isQuotaError(error)){allRowsExamined=false;break;}throw error;}
    if(String(detail.id)===String(row.id)&&deezerCandidateMatch(detail,input))matches.push(detail);
   }
  }else matches=matches.filter(row=>deezerCandidateMatch(row,input));
  const candidateChoices=()=>matches.slice(0,8).map(row=>({providerId:String(row.id),album:String(row.album?.title||'').slice(0,120)}));
  const knownAlbum=input.deezerAlbumId||input.deezerAssociation?.albumId;
  if(knownAlbum)matches=matches.filter(row=>String(row.album?.id)===String(knownAlbum));
  else if(input.album&&(input.isrc||matches.some(row=>musicExact(row.album?.title)===musicExact(input.album))))matches=matches.filter(row=>musicExact(row.album?.title)===musicExact(input.album));
  const keyOf=row=>{const url=libraryArtwork(row.album?.cover_medium||row.album?.cover_big);return url&&(url.match(/\/images\/cover\/([^/]+)\//i)?.[1]||url);};
  const coverKeys=matches.map(keyOf);
  if(matches.length===0)return {id:input.id,choices:[]};
  if(matches.length!==1&&(canAutoEarliest||options.strictEdition||coverKeys.some(key=>!key)||new Set(coverKeys).size!==1)){
   const codes=new Set(matches.map(row=>String(row.isrc||'').toUpperCase()));
   const sameIsrc=matches.length>=2&&codes.size===1&&/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test([...codes][0]);
   if(canAutoEarliest){
    const seenAlbums=new Set(),unique=[];
    for(const row of matches){
     const aid=String(row.album?.id||row.id);
     if(seenAlbums.has(aid))continue;
     seenAlbums.add(aid);unique.push(row);
    }
    const baseTitle=musicExact(previewSearchTitle(input));
    unique.sort((a,b)=>Number(isReissueAlbum(a.album?.title,null,wantLive))-Number(isReissueAlbum(b.album?.title,null,wantLive))||Number(musicExact(b.album?.title)===baseTitle)-Number(musicExact(a.album?.title)===baseTitle)||Number(Boolean(track(b)))-Number(Boolean(track(a)))||Number(a.id)-Number(b.id));
    let allExamined=allRowsExamined&&unique.length<=5;
    const pool=unique.slice(0,5);
    const cache=albumCache||new Map();
    const valid=[];
    for(const row of pool){
     let detail=row;
     if(!detail.release_date){
      try{
       const fetched=await deezer('/track/'+row.id);
       if(String(fetched.id)===String(row.id)&&deezerCandidateMatch(fetched,input))detail=fetched;
      }catch(error){
       if(error.providerCode===800)continue;
       allExamined=false;
       if(isQuotaError(error))break;
       continue;
      }
     }
     let album=null;
     const aid=String(detail.album?.id||'');
     if(/^\d{1,20}$/.test(aid)){
      try{album=await deezerImportAlbum(aid,cache);}
      catch(error){if(error.providerCode!==800)allExamined=false;if(isQuotaError(error))break;}
     }
     const effectiveDate=earliestIsoDate(detail.release_date,album?.release_date);
     const isReissue=isReissueAlbum(detail.album?.title,album?.record_type,wantLive);
     valid.push({detail,album,effectiveDate,isReissue,hasPreview:Boolean(track(detail)),hasCover:Boolean(libraryArtwork(detail.album?.cover_medium||detail.album?.cover_big))});
    }
    if(!valid.length)return {id:input.id,choices:candidateChoices()};
    valid.sort((a,b)=>Number(a.isReissue)-Number(b.isReissue)||a.effectiveDate.localeCompare(b.effectiveDate)||Number(b.hasPreview)-Number(a.hasPreview)||Number(b.hasCover)-Number(a.hasCover)||Number(a.detail.id)-Number(b.detail.id));
    const confirmedEarliest=allExamined&&!valid.every(v=>v.isReissue);
    t=valid[0].detail;
    providerId=String(t.id);
    earliestSelected=confirmedEarliest;
    recordingConsensus=sameIsrc;
    editionAmbiguous=!confirmedEarliest;
    choices=candidateChoices();
   }else{
    // Identical ISRCs can establish the recording, but not an arbitrary cover.
    if(!options.strictEdition||!sameIsrc)return {id:input.id,choices:candidateChoices()};
    recordingConsensus=true;editionAmbiguous=true;choices=candidateChoices();
    matches.sort((a,b)=>Number(Boolean(track(b)))-Number(Boolean(track(a)))||String(a.release_date||'9999').localeCompare(String(b.release_date||'9999'))||Number(a.id)-Number(b.id));
   }
  }
  if(!providerId){
   providerId=String(matches[0].id);
   if(multi||options.strictEdition&&input.isrc)t=matches[0];
  }
 }
 if(!/^\d{1,20}$/.test(providerId))throw Error('Référence Deezer invalide.');
 try{t=t||await deezer('/track/'+providerId);}
 catch(error){if(error.providerCode===800)return {id:input.id,choices:[]};throw error;}
 if(String(t.id)!==String(providerId)||!deezerCandidateMatch(t,input)||validMusicIsrc(input.isrc)&&!input.deezerId&&(!sameMusicIsrc(input.isrc,t.isrc)||!matchingMetadataEdition(t,input)))return {id:input.id,choices:[]};
 const year=Number(String(t.release_date||'').match(/^\d{4}/)?.[0]);
 let genreLabels=[],genreRetry=false,albumLabel='',albumArtist='',albumYear=0,releaseDate=null,releaseType=null;
 const albumId=String(t.album?.id||'');
 if(options.albumDetails!==false&&/^\d{1,20}$/.test(albumId))try{
  const album=albumCache?await deezerImportAlbum(albumId,albumCache):await deezer('/album/'+albumId);
  if(String(album.id)!==albumId)genreRetry=true;
  else {genreLabels=(album.genres?.data||[]).map(g=>String(g.name||'').trim().slice(0,100)).filter(Boolean).slice(0,12);albumLabel=String(album.label||'').slice(0,180);albumArtist=String(album.artist?.name||'').slice(0,180);albumYear=Number(String(album.release_date||'').match(/^\d{4}/)?.[0])||0;releaseDate=/^\d{4}-\d{2}-\d{2}$/.test(album.release_date||'')?album.release_date:null;releaseType=['album','single','ep','compilation','live','soundtrack'].includes(album.record_type)?album.record_type:null;}
 }catch(error){genreRetry=error.providerCode!==800;}
 const firstTrackDate=/^\d{4}-\d{2}-\d{2}$/.test(t.release_date||'')?t.release_date:null;
 if(earliestSelected&&firstTrackDate&&(!releaseDate||firstTrackDate<releaseDate)){releaseDate=firstTrackDate;albumYear=Number(firstTrackDate.slice(0,4))||albumYear;}

 return {id:input.id,providerId,editionAmbiguous,recordingConsensus,earliestSelected,choices,albumId:/^\d{1,20}$/.test(albumId)?albumId:null,album:String(t.album?.title||'').slice(0,180),genreLabels,albumLabel,albumArtist,releaseDate,releaseYear:albumYear>=1900&&albumYear<=new Date().getFullYear()?albumYear:null,releaseType,versionType:versionFromDeezer(providerTitleParts(t).title,t.title_version,releaseType),durationSeconds:Number.isFinite(t.duration)&&t.duration>=0?t.duration:null,metadataRetry:genreRetry,artwork:libraryArtwork(t.album?.cover_medium||t.album?.cover_big),explicit:!!t.explicit_lyrics,
  hasPreview:Boolean(track(t)),isrc:/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(t.isrc||'')?String(t.isrc).toUpperCase():null,proposedYear:Number.isInteger(year)&&year>=1900&&year<=new Date().getFullYear()?year:0};
}
// Catalogue discovery includes records whose excerpts are unavailable.
function deezerDiscoveryRow(item){
 const providerId=String(item?.id||''),title=String(item?.title||'').trim().slice(0,180),artist=String(item?.artist?.name||'').trim().slice(0,180);
 if(!/^\d{1,20}$/.test(providerId)||!title||!artist)return null;
 return {providerId,title,artist,...(Number.isSafeInteger(item.duration)&&item.duration>0&&item.duration<=86400?{durationSeconds:item.duration}:{}),versionType:versionFromDeezer(title,item.title_version,null),albumId:/^\d{1,20}$/.test(String(item.album?.id||''))?String(item.album.id):null,album:String(item.album?.title||'').slice(0,180),explicit:!!item.explicit_lyrics,artwork:libraryArtwork(item.album?.cover_medium||item.album?.cover_big),hasPreview:Boolean(track(item)),rank:Number.isFinite(item.rank)&&item.rank>0?item.rank:null,proposedYear:Number(String(item.release_date||'').slice(0,4))||null};
}
export async function deezerDiscovery(query,mode,offset){
 if(mode==='link'){
  if(offset!==0)return {songs:[],next:null,total:1};
  const hit=await resolveManualDeezerTrack(query);
  const row=await deezerDiscoveryTrack(hit.id);
  return {songs:[{...row,reason:'Lien Deezer exact',source:'Deezer'}],next:null,total:1};
 }
 const phrase=query.replace(/["\\:]/g,' ').replace(/\s+/g,' ').trim();
 if(phrase.length<2)throw Error('Recherche trop courte.');
 if(mode==='historical')return historicalDeezer(phrase,offset);
 const data=mode==='chart'?await deezer('/chart/0/tracks',{limit:50,index:offset}):await deezer('/search',{q:mode==='artist'?'artist:"'+phrase+'"':mode==='title'?'track:"'+phrase+'"':mode==='year'?'year:"'+phrase+'"':phrase,order:'RANKING',limit:50,index:offset});
 if(!Array.isArray(data.data))throw Error('Recherche Deezer indisponible.');
 const rows=[...new Map(data.data.map(deezerDiscoveryRow).filter(Boolean).filter(row=>mode!=='artist'||musicExact(row.artist)===musicExact(phrase)).map(row=>[row.providerId,row])).values()];
 const next=offset+data.data.length;
 return {songs:(mode==='chart'?rows:rows.sort((a,b)=>(b.rank??0)-(a.rank??0))).map((row,i)=>({...row,reason:mode==='chart'?'Classement Deezer · position '+(offset+i+1):row.rank?'Indice de popularité Deezer : '+row.rank:'Correspondance de recherche Deezer (popularité non confirmée)',source:'Deezer'})),next:data.data.length&&next<10000&&(data.next||next<Number(data.total))?next:null,total:Number.isFinite(Number(data.total))?Number(data.total):null};
}
// CC0 chart statements with explicit chart position, date, and source reference.
// A Wikidata cross-reference is a discovery lead, not a proof of recording identity.
async function historicalDeezer(phrase,offset){
 const match=phrase.match(/^(\d{4})(?:[-–](\d{4}))?$/);
 if(!match)throw Error('Indiquez une année ou une période, exemple 1980-1989.');
 const first=Number(match[1]),last=Number(match[2]||match[1]);
 if(first<1900||last<first||last-first>19||last>new Date().getFullYear())throw Error('Période invalide (20 ans maximum).');
 const sparql='PREFIX prov: <http://www.w3.org/ns/prov#> SELECT DISTINCT ?entity ?title ?chartLabel ?position ?date ?deezer WHERE { VALUES ?chart { wd:Q193259 wd:Q180072 } ?entity p:P2291 ?statement; wdt:P2724 ?deezer; rdfs:label ?title. ?statement ps:P2291 ?chart; pq:P1352 ?position; pq:P585 ?date; prov:wasDerivedFrom ?reference. ?reference pr:P854 ?referenceURL. ?chart rdfs:label ?chartLabel. FILTER(LANG(?title)="en" && LANG(?chartLabel)="en") FILTER(?position >= 1 && ?position <= 10) FILTER(?date >= "'+first+'-01-01T00:00:00Z"^^xsd:dateTime && ?date < "'+(last+1)+'-01-01T00:00:00Z"^^xsd:dateTime) } ORDER BY ?position ?date ?entity ?deezer LIMIT 8 OFFSET '+offset;
 const url=new URL('https://query.wikidata.org/sparql');url.searchParams.set('query',sparql);url.searchParams.set('format','json');
 const response=await fetch(url,{headers:{Accept:'application/sparql-results+json','User-Agent':'DeclicParty/0.6 (https://github.com/tommcol/declic-party)'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Classements Wikidata momentanément indisponibles.');
 const raw=JSON.parse(await boundedProviderBody(response,300000)),bindings=raw.results?.bindings;
 if(!Array.isArray(bindings))throw Error('Réponse Wikidata invalide.');
 const songs=[],seen=new Set();let failures=0;
 for(const row of bindings){
  const id=row.deezer?.value,entity=row.entity?.value?.match(/^https?:\/\/www\.wikidata\.org\/entity\/(Q\d+)$/)?.[1];
  if(!entity||!/^\d{1,20}$/.test(id||'')||seen.has(id))continue;
  seen.add(id);
  try{
   const track=await deezerDiscoveryTrack(id);
   if(musicExact(track.title)!==musicExact(row.title?.value))continue;
   songs.push({...track,source:'Wikidata + Deezer',evidence:'https://www.wikidata.org/wiki/'+entity,reason:'Classement '+String(row.chartLabel?.value||'').slice(0,100)+' · n° '+Number(row.position?.value)+' · '+String(row.date?.value||'').slice(0,10)+' (Wikidata, fiche sourcée)'});
  }catch{failures++;}
 }
 if(!songs.length&&failures)throw Error('Les références Deezer des classements n’ont pas pu être vérifiées.');
 return {songs,next:bindings.length===8?offset+8:null,total:null};
}
export async function deezerVersionPreviews(title,artist){
 const term=value=>value.replace(/["\\:]/g,' ').replace(/\s+/g,' ').trim();
 const data=await deezer('/search',{q:'track:"'+term(title)+'" artist:"'+term(artist)+'"',limit:40});
 if(!Array.isArray(data.data))throw Error('Recherche Deezer indisponible.');
 const matches=new Map();
 for(const item of data.data){
  if(musicExact(item?.artist?.name)!==musicExact(artist)||
     ![item.title,item.title_short].some(value=>musicExact(value)===musicExact(title)))continue;
  const row=deezerDiscoveryRow(item);
  if(row)matches.set(row.providerId,row);
 }
 return [...matches.values()];
}
export async function deezerDiscoveryTrack(id){
 if(!/^\d{1,20}$/.test(id))throw Error('Identifiant Deezer invalide.');
 const t=await deezer('/track/'+id),row=deezerDiscoveryRow(t);
 if(!row||row.providerId!==id)throw Error('Titre Deezer introuvable.');
 const year=Number(String(t.release_date||'').match(/^\d{4}/)?.[0]);
 return {...row,isrc:/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(t.isrc||'')?String(t.isrc).toUpperCase():null,proposedYear:Number.isInteger(year)&&year>=1900&&year<=new Date().getFullYear()?year:0};
}
// Do not fetch arbitrary user URLs; follow only Deezer sharing redirects.
export async function resolveDeezerPlaylist(value){
 const raw=String(value||'').trim();
 if(/^\d{1,20}$/.test(raw))return raw;
 let url;try{url=new URL(raw);}catch{throw Error('Lien de playlist Deezer invalide.');}
 for(let i=0;i<5;i++){
  if(url.protocol!=='https:'||url.port||url.username||url.password)break;
  if(['deezer.com','www.deezer.com'].includes(url.hostname)){
   const id=url.pathname.match(/^\/(?:[a-z]{2}\/)?playlist\/(\d{1,20})\/?$/i)?.[1];
   if(id)return id;
  }
  if(!['deezer.page.link','link.deezer.com','deezer.com','www.deezer.com'].includes(url.hostname))break;
  if(['deezer.com','www.deezer.com'].includes(url.hostname)&&!url.pathname.startsWith('/s/'))break;
  const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
  const location=response.headers.get('location');await response.body?.cancel();
  if(![301,302,303,307,308].includes(response.status)||!location)break;
  url=new URL(location,url);
 }
 throw Error('Lien Deezer non reconnu. Utilisez le lien complet d’une playlist publique.');
}
// Read all public playlist metadata, including recordings without previews.
export async function deezerLibraryPlaylist(id){
 if(!/^\d{1,20}$/.test(id))throw Error('Identifiant Deezer invalide.');
 const info=await deezer('/playlist/'+id);
 const songs=[];
 let offset=0;
 for(let page=0;page<20;page++){
  const data=await deezer('/playlist/'+id+'/tracks',{limit:100,index:offset});
  if(!Array.isArray(data.data))throw Error('Playlist inaccessible.');
  for(const item of data.data){
   const providerId=String(item.id||''),title=String(item.title||'').trim().slice(0,180),artist=String(item.artist?.name||'').trim().slice(0,180);
   if(!/^\d{1,20}$/.test(providerId)||!title||!artist)throw Error('Référence Deezer incomplète.');
   songs.push({...deezerDiscoveryRow(item),providerId,title,artist,isrc:/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(item.isrc||'')?String(item.isrc).toUpperCase():null,explicit:!!item.explicit_lyrics,artwork:libraryArtwork(item.album?.cover_medium||item.album?.cover_big),hasPreview:Boolean(track(item))});
  }
  offset+=data.data.length;
  if(offset>2000)throw Error('Playlist trop grande : limite de 2 000 titres par import.');
  if(!data.next&&(!Number.isFinite(Number(data.total))||offset>=Number(data.total))){
   if(!songs.length)throw Error('Playlist vide.');
   return {id,name:String(info.title||'Playlist Deezer').trim().slice(0,80)||'Playlist Deezer',image:libraryArtwork(info.picture_medium||info.picture_big||info.picture),link:'https://www.deezer.com/playlist/'+id,songs};
  }
  if(!data.data.length)throw Error('Pagination Deezer interrompue.');
 }
 throw Error('Playlist trop grande : limite de 2 000 titres par import.');
}
export async function musicRoute(req){const url=new URL(req.url),path=url.pathname;
 try{
  if(path==='/api/music/themes')return reply({themes:Object.entries(THEMES).map(([id,t])=>({id,name:t.name,emoji:t.emoji}))});
  if(path==='/api/music/search'){
   const q=(url.searchParams.get('q')||'').trim().slice(0,120);if(q.length<2)return reply({tracks:[],playlists:[]});
   if(url.searchParams.get('type')==='playlists'){const d=await deezer('/search/playlist',{q,limit:12});return reply({playlists:(d.data||[]).map(p=>({id:String(p.id),title:p.title,artwork:p.picture_medium,author:p.user?.name,tracks:p.nb_tracks}))});}
   const d=await deezer('/search',{q,limit:40});return reply({tracks:uniqueTracks((d.data||[]).map(track))});
  }
  if(path==='/api/music/playlist'){
   const id=url.searchParams.get('id')||'';if(!/^\d{1,20}$/.test(id))return reply({error:'Lien Deezer invalide. Utilisez une playlist publique.'},400);
   const [info,data]=await Promise.all([deezer('/playlist/'+id),deezer('/playlist/'+id+'/tracks',{limit:100})]);return reply({name:info.title,tracks:uniqueTracks((data.data||[]).map(track)),total:data.total,limited:Number(data.total)>100});
  }
  if(path==='/api/music/selection'){
   const ids=(url.searchParams.get('themes')||'fr').split(',').filter(id=>THEMES[id]).slice(0,3);if(!ids.length)return reply({error:'Choisissez un thème.'},400);
   const queries=[...new Set(ids.flatMap(id=>THEMES[id].queries))];let tracks=[];
   for(let i=0;i<queries.length;i+=3){const batch=await Promise.allSettled(queries.slice(i,i+3).map(q=>deezer('/search',{q:q.replace(/artist:|track:/g,'').replaceAll('\"',''),limit:25})));for(let j=0;j<batch.length;j++){const r=batch[j];if(r.status==='fulfilled'){const query=queries[i+j],wantedArtist=query.match(/artist:"([^"]+)"/)?.[1],wantedTitle=query.match(/track:"([^"]+)"/)?.[1];const list=(r.value.data||[]).map(track).filter(t=>t&&(!wantedArtist||catalogKey(t.artist)===catalogKey(wantedArtist))&&(!wantedTitle||catalogKey(t.title).includes(catalogKey(wantedTitle))));tracks.push(...(ids.length===1&&ids[0]==='eighties'?list.slice(0,1):list));}}}
   tracks=uniqueTracks(tracks);if(!tracks.length)return catalogError();return reply({name:ids.map(id=>THEMES[id].name).join(' + '),tracks});
  }
  const artwork=path.match(/^\/api\/music\/artwork\/deezer\/(\d{1,20})$/);
  if(artwork){
   let t;
   try{t=await deezer('/track/'+artwork[1]);}
   catch(error){if(error.providerCode===800)return reply({error:'Titre Deezer introuvable.'},404);throw error;}
   const image=libraryArtwork(t.album?.cover_medium||t.album?.cover_big);
   if(String(t.id)!==artwork[1]||!image)return reply({error:'Pochette Deezer indisponible.'},404);
   return reply({providerId:String(t.id),artwork:image,album:String(t.album?.title||'').slice(0,180)});
  }
  const preview=path.match(/^\/api\/music\/preview\/(\d{1,20})$/);
  if(preview){
   let t;
   try{t=await deezer('/track/'+preview[1]);}
   catch(error){
    if(error.providerCode===800)return reply({error:'Cet extrait n’est plus disponible.'},404);
    throw error;
   }
   const mapped=track(t);if(!mapped||mapped.id!==preview[1])return reply({error:'Cet extrait n’est plus disponible.'},404);let target=new URL(t.preview),remote;for(let hop=0;hop<4;hop++){if(target.protocol!=='https:'||!target.hostname.endsWith('.dzcdn.net'))throw Error('Redirection audio non reconnue');remote=await fetch(target,{signal:AbortSignal.timeout(15000),redirect:'manual'});if(remote.status<300||remote.status>=400)break;const location=remote.headers.get('Location');if(!location)throw Error('Redirection audio incomplète');target=new URL(location,target);}if(remote.status>=300&&remote.status<400)throw Error('Trop de redirections audio');if(!remote.ok)throw Error('CDN audio HTTP '+remote.status);return new Response(remote.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
  return reply({error:'Route musicale inconnue'},404);
 }catch(e){console.warn(JSON.stringify({event:'catalog_unavailable',message:e.message}));return reply({error:'Le catalogue Deezer est momentanément indisponible. Vos questions et fichiers personnels restent disponibles.'},502);}
}

