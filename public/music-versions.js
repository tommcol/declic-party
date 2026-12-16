import {liveDiscoveries} from './music-live-curation.js';
// Recording identity is distinct from composition identity. No audio analysis here.
export const livePlaylists=[
 ['live','Live & Concerts','🎤'],['live-mythic','Concerts mythiques','🎤'],['live-essential','Performances incontournables','⭐'],
 ['live-famous','Versions live célèbres','🎵'],['live-acoustic','Concerts acoustiques','🎸'],['live-festival','Festivals','🎪'],
 ['live-duet','Duos sur scène','🎙️'],['live-historic','Concerts historiques','🏛️'],['live-tv','Performances télévisées','📺'],
 ['live-fr','Live français','🇫🇷'],['live-intl','Live international','🌍'],['studio-only','Versions studio confirmées','💿'],
 ['version-acoustic','Versions acoustiques / unplugged','🎸']
];
export const versionLabels={studio:'Studio',live:'Live / concert',acoustic:'Acoustique',unplugged:'Unplugged',cover:'Reprise',remix:'Remix',rerecorded:'Réenregistrée',duet:'Duo / collaboration',remaster:'Remaster',instrumental:'Instrumental',radio:'Radio edit',other:'Autre'};
export const versionKey=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const markers=[['unplugged',/\bunplugged\b/i],['acoustic',/acoustic|acoustique/i],['live',/\blive\b|en concert|captation/i],['remix',/\bremix\b/i],['remaster',/remaster/i],['rerecorded',/re.record|réenregistr/i],['instrumental',/instrumental|karaoke|karaoké/i],['cover',/\bcover\b|reprise/i],['duet',/\bduet\b|\bduo\b|\bfeat\.?\b/i],['studio',/studio version|version studio/i],['radio',/radio edit/i]];
function suffix(title){return String(title??'').match(/(?:\(|\[|\s-\s)([^()\[\]]+)/g)?.join(' ')||'';}
export function inferVersion(track){
 if(track.protectedFields?.includes('versionType'))return track.versionType||null;
 if(track.versionType&&track.versionType!=='other')return track.versionType;
 const tail=suffix(track.title);
 const matched=markers.find(([,re])=>re.test(tail));
 if(matched)return matched[0];
 if(/\bmtv unplugged\b/i.test(track.album||''))return 'unplugged';
 if(track.releaseType==='live'||track.playlists?.includes('live')||/\b(?:live (?:at|in|au|aux|à) |en concert\b)/i.test(track.album||''))return 'live';
 if(track.confirmedCover)return 'cover';
 return track.versionType||null;
}
export function baseVersionTitle(title){
 let result=String(title??'').trim(),previous;
 do{previous=result;result=result.replace(/\s*(?:\(([^()]*)\)|\[([^\[\]]*)\]|\s-\s([^]+))\s*$/g,(full,...args)=>markers.some(([,re])=>re.test(args.slice(0,3).find(Boolean)||''))||/\bversion\b|edition|édition/i.test(full)?'':full).trim();}while(result!==previous);
 return result;
}
export const compositionCandidate=track=>versionKey(track.artist)+'|'+versionKey(baseVersionTitle(track.title));
export const liveRecording=track=>{const type=inferVersion(track);return ['live','unplugged'].includes(type)|| (type==='acoustic'||type==='duet')&&(track.releaseType==='live'||!!track.concertName||/\blive\b|en concert/i.test(suffix(track.title))||track.playlists?.includes('live'));};
export function distinctRecording(a,b){
 const av=inferVersion(a),bv=inferVersion(b);
 return Boolean(av&&bv&&av!==bv||a.isrc&&b.isrc&&String(a.isrc).toUpperCase()!==String(b.isrc).toUpperCase());
}
export function classifyLive(track){
 const versionType=inferVersion(track),live=liveRecording(track),ids=new Set(track.playlists||[]);
 for(const [id] of livePlaylists)if(id!=='live')ids.delete(id);
 if(!live&&versionType)ids.delete('live');
 if(versionType==='studio')ids.add('studio-only');
 if(['acoustic','unplugged'].includes(versionType))ids.add('version-acoustic');
 if(live){
  ids.add('live');
  if(['acoustic','unplugged'].includes(versionType))ids.add('live-acoustic');
  if(track.festival)ids.add('live-festival');
  const evidence=versionKey([track.title,track.album,track.concertName].filter(Boolean).join(' '));
  for(const row of liveDiscoveries)if(row.match&&row.categories&&versionKey(row.artist)===versionKey(track.artist)&&versionKey(row.title)===versionKey(baseVersionTitle(track.title))&&evidence.includes(versionKey(row.match)))for(const id of row.categories)ids.add(id);
  if(track.collaborators||versionType==='duet')ids.add('live-duet');
  if(track.origin==='fr'||ids.has('fr'))ids.add('live-fr');
  if(track.origin==='intl'||ids.has('intl'))ids.add('live-intl');
  for(const id of String(track.liveCategories||'').split(',').map(s=>s.trim()))if(['live-mythic','live-essential','live-famous','live-historic','live-tv','live-duet','live-festival','live-acoustic'].includes(id))ids.add(id);
 }
 return {...track,versionType,playlists:[...ids]};
}
