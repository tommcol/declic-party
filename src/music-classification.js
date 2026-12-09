// Deterministic playlist classification. No model, network request or generated metadata.
const classGenreRules=[
 ['rock',/\b(rock|metal|punk|grunge|shoegaze|britpop)\b/],
 ['disco',/\b(disco|funk|boogie)\b/],
 ['dance',/\b(dance|electronic|electronique|electronica|house|techno|trance|electro|edm|dubstep|drum and bass)\b/],
 ['pop',/\b(pop|synthpop|electropop|k pop|j pop)\b/],
 ['var',/\b(variete francaise|chanson francaise|french chanson|french pop|varietes francaises)\b/],
 ['rapfr',/\b(rap francais|french rap|french hip hop|hip hop francais)\b/],
 ['rapus',/\b(rap us|american rap|us hip hop|american hip hop|r b|rhythm and blues)\b/],
 ['reggae',/\b(reggae|ska|rocksteady|dub)\b/],
 ['world',/\b(world|world music|musique du monde|afrobeat|afrobeats|salsa|samba|flamenco|bossa nova)\b/],
 ['instrumental',/\b(instrumental)\b/]
];
const classGenreIds=new Set(classGenreRules.map(([id])=>id));
const classKey=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function classifyGenreLabels(labels){
 const text=(Array.isArray(labels)?labels:[labels]).map(classKey).join(' ');
 return classGenreRules.filter(([,rule])=>rule.test(text)).map(([id])=>id);
}
export function buildArtistGenreIndex(catalogue){
 const index=new Map();
 for(const song of catalogue){
  const key=classKey(song.artist);if(!key)continue;
  const entry=index.get(key)||{total:0,counts:new Map()};entry.total++;
  for(const tag of new Set(song.playlists||[]))if(classGenreIds.has(tag))entry.counts.set(tag,(entry.counts.get(tag)||0)+1);
  index.set(key,entry);
 }
 return index;
}
export function classifyMusicRecord(track,index){
 const supplied=classifyGenreLabels(track.genreLabels||[]);
 const existing=(track.playlists||[]).filter(tag=>classGenreIds.has(tag));
 const explicit=[...new Set([...existing,...supplied])];
 if(explicit.length)return {tags:explicit,source:'genre',review:false};
 const evidence=index.get(classKey(track.artist));
 const tags=evidence&&evidence.total>=3?[...evidence.counts].filter(([,n])=>n>=3&&n/evidence.total>=.75).map(([id])=>id):[];
 return {tags,source:tags.length?'artist-consensus':'unknown',review:!tags.length};
}
