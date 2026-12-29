import {creditKey,equalCredits} from '../src/music-credits.js';
import {inferVersion,baseVersionTitle} from '../public/music-versions.js';

const norm=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const artist=r=>(r?.['artist-credit']||[]).map(a=>(a.name||a.artist?.name||'')+(a.joinphrase||'')).join('');
const matchingCredits=(r,name)=>creditKey(artist(r))===creditKey(name)||equalCredits(name,(r?.['artist-credit']||[]).map(a=>a.name||a.artist?.name||''));
const isrc=value=>/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(value||'');
const yearOf=value=>{const y=Number(String(value||'').match(/^\d{4}/)?.[0]);return y>=1900&&y<=new Date().getFullYear()?y:0;};
const partialDate=value=>/^\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(value||'')&&yearOf(value)?value:null;
const dateOf=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value?value:null;
const releaseType=r=>{
 const g=r['release-group']||{},secondary=(g['secondary-types']||[]).map(x=>String(x).toLowerCase());
 return ['compilation','live','soundtrack'].find(x=>secondary.includes(x))||['album','single','ep'].find(x=>x===String(g['primary-type']||'').toLowerCase())||null;
};
function titleMatches(r,track,trusted){
 if(norm(r.title)===norm(track.title))return true;
 // A neutral catalogue title may omit a remaster/radio suffix. Only an
 // independent identifier can authorize the match, never a textual guess.
 const actual=inferVersion({title:r.title}),expected=inferVersion(track);
 const std=v=>!v||['studio','radio','remaster'].includes(v);
 return trusted&&['radio','remaster'].includes(actual)&&std(expected)&&norm(baseVersionTitle(r.title))===norm(baseVersionTitle(track.title));
}
function chooseRelease(r,track){
 const releases=(r.releases||[]).filter(x=>uuid(x.id)&&(!track.releaseMbid||x.id===track.releaseMbid)&&(!track.album||norm(x.title)===norm(track.album))&&(!track.albumArtist||!artist(x)||norm(artist(x))===norm(track.albumArtist))&&(!track.releaseYear||!yearOf(x.date)||yearOf(x.date)===track.releaseYear)&&(!track.releaseType||!releaseType(x)||releaseType(x)===track.releaseType));
 // Do not mix a MusicBrainz edition with a known Deezer edition when its album
 // name is missing; the Deezer adapter will resolve the actual album instead.
 if(!track.releaseMbid&&!track.album&&(track.deezerAlbumId||track.deezerAssociation?.albumId||track.albumResourceId?.startsWith('dz:')))return null;
 if(releases.length===1)return releases[0];
 const original=releases.filter(x=>x.status==='Official'&&['album','single','ep'].includes(releaseType(x))&&norm(artist(x))===norm(track.artist)&&partialDate(x.date));
 if(!original.length)return null;
 const firstYear=Math.min(...original.map(x=>yearOf(x.date)));
 const earliest=original.filter(x=>yearOf(x.date)===firstYear);
 // Prefer an original French edition in this French catalogue, never a later
 // French reissue over an earlier documented edition elsewhere.
 const french=earliest.filter(x=>x.country==='FR');
 const candidates=french.length?french:earliest;
 candidates.sort((a,b)=>a.date.localeCompare(b.date));
 const [first,second]=candidates;
 // An incomplete date overlapping the next one is not an exact edition.
 return first&&(!second||first.date<second.date&&!second.date.startsWith(first.date))?first:null;
}
export function matchVerificationRecording(data,track){
 const code=String(track.isrc||'').toUpperCase(),id=track.recordingMbid;
 const rows=Array.isArray(data?.recordings)?data.recordings:[];
 const trusted=Boolean(id||code);
 const exact=rows.filter(r=>uuid(r.id)&&matchingCredits(r,track.artist)&&(!id||r.id===id)&&(!code||r.isrcs?.some(x=>String(x).toUpperCase()===code))&&titleMatches(r,track,trusted));
 if((Number(data?.count)>25&&!id&&!code)||exact.length!==1)return null;
 const r=exact[0],release=chooseRelease(r,track),codes=[...new Set((r.isrcs||[]).filter(isrc).map(x=>x.toUpperCase()))];
 const positive=rows=>[...new Set((rows||[]).filter(g=>typeof g.name==='string'&&g.name.length<=100&&g.count>0).map(g=>g.name))].slice(0,8);
 const genres=positive(r.genres),tags=genres.length?[]:positive(r.tags);
 return {trusted,recordingMbid:r.id,year:yearOf(r['first-release-date']),genres:genres.length?genres:tags,genresConfirmed:!!genres.length,
  album:release?.title||null,releaseMbid:release?.id||null,albumArtist:release?artist(release)||null:null,releaseYear:yearOf(release?.date)||null,releaseDate:dateOf(release?.date),releaseType:release?releaseType(release):null,
  versionType:inferVersion({title:r.title,releaseType:release?releaseType(release):null}),durationSeconds:Number.isFinite(r.length)&&r.length>0&&r.length<=86400000?Math.round(r.length/1000):null,
  isrc:code||codes[0]||null};
}
