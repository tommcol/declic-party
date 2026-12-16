// Proposals are computed from server-fetched data, never from client metadata.
const enrichmentNorm=v=>String(v||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const enrichmentPresent=v=>v!==null&&v!==undefined&&v!==''&&v!==0&&(!Array.isArray(v)||v.length>0);
export function versionFromDeezer(title,version,releaseType){
 const text=String(version||'')+' '+String(title||'').match(/(?:\(|\[| - )([^()\[\]]+)/g)?.join(' ');
 for(const [kind,re] of [['live',/\blive\b|en concert/i],['remix',/\bremix\b/i],['remaster',/remaster/i],['acoustic',/acoustic|acoustique/i],['instrumental',/instrumental|karaoke/i],['cover',/\bcover\b|reprise/i],['radio',/radio edit/i],['other',/re.record|réenregistr/i]])if(re.test(text))return kind;
 return releaseType==='live'?'live':null;
}
export function enrichmentProposal(track,hit){
 const warnings=[];
 if(enrichmentNorm(track.title)!==enrichmentNorm(hit.title))warnings.push('Titre différent : vérifiez la chanson et sa version.');
 if(enrichmentNorm(track.artist)!==enrichmentNorm(hit.artist))warnings.push('Interprète différent : reprise ou autre chanson possible.');
 if(track.isrc&&hit.isrc&&enrichmentNorm(track.isrc)!==enrichmentNorm(hit.isrc))warnings.push('ISRC différent : autre enregistrement possible.');
 if(track.versionType!==hit.versionType&&(hit.versionType||track.versionType&&track.versionType!=='studio'&&(!track.isrc||track.isrc!==hit.isrc)))warnings.push('Version différente ou non confirmée : '+(hit.versionType||'non identifiée')+'.');
 if(track.durationSeconds&&hit.durationSeconds&&Math.abs(track.durationSeconds-hit.durationSeconds)>10)warnings.push('Durée différente : vérifiez l’enregistrement.');
 if(track.deezerId&&track.deezerId!==hit.id)warnings.push('Référence Deezer différente : vérifiez l’édition.');
 const values={title:hit.title,artist:hit.artist,album:hit.album,albumArtist:hit.albumArtist,originalYear:hit.originalYear,releaseYear:hit.releaseYear,releaseDate:hit.releaseDate,releaseType:hit.releaseType,isrc:hit.isrc,durationSeconds:hit.durationSeconds,genreLabels:hit.genreLabels,versionType:hit.versionType,artwork:hit.artwork,deezerAssociation:hit.id};
 const fields=Object.entries(values).map(([field,found])=>{
  const current=field==='deezerAssociation'?track.deezerId||null:field==='originalYear'?track.originalYear||track.year||null:track[field]??null;
  const protectedField=(track.protectedFields||[]).includes(field)||(field==='deezerAssociation'&&track.manualAudio)||(field==='artwork'&&track.manualArtwork)||(field==='originalYear'&&track.protectedFields?.includes('year'));
  const blocked=field==='deezerAssociation'&&!hit.preview&&track.preview&&!track.localFile;
  const changed=JSON.stringify(current)!==JSON.stringify(found)||field==='deezerAssociation'&&Boolean(hit.preview)!==Boolean(track.preview);
  return {field,current,found:found??null,changed,protected:Boolean(protectedField),selectable:enrichmentPresent(found)&&!blocked,selected:enrichmentPresent(found)&&!blocked&&!warnings.length&&!protectedField&&(!enrichmentPresent(current)||(!changed&&field==='deezerAssociation')),status:hit.statuses?.[field]|| (enrichmentPresent(found)?'found':'missing')};
 });
 return {fields,warnings};
}
