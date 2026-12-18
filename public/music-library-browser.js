export const MUSIC_ALPHABET = Object.freeze(['TOUS', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#']);

const fold = value => String(value ?? '')
  .normalize('NFD')
  .replace(/\p{M}/gu, '')
  .toLocaleLowerCase('fr-FR')
  .replace(/[’‘`]/g, "'")
  .replace(/\s+/g, ' ')
  .trim();

export function normalizeMusicLabel(value) {
  return fold(value).replace(/[’‘`]/g, "'");
}

export function musicInitial(value) {
  const first = String(value ?? '').trim().replace(/^[\p{P}\p{S}\s]+/u, '').normalize('NFD').replace(/\p{M}/gu, '').charAt(0).toLocaleUpperCase('fr-FR');
  if (!first) return '#';
  if (/^[0-9]$/.test(first)) return '#';
  return /^[A-Z]$/.test(first) ? first : '#';
}

export function alphabetCounts(items, getLabel = item => item?.name ?? item?.title ?? '') {
  const counts = Object.fromEntries(MUSIC_ALPHABET.slice(1).map(letter => [letter, 0]));
  for (const item of items) counts[musicInitial(getLabel(item))]++;
  return counts;
}

export function filterMusicAlphabet(items, letter, getLabel = item => item?.name ?? item?.title ?? '') {
  if (!letter || letter === 'TOUS') return [...items];
  return items.filter(item => musicInitial(getLabel(item)) === letter);
}

export function musicSearchText(item = {}) {
  return [item.title, item.name, item.artist, item.album, item.year, item.work,
    ...(item.genreLabels || item.genres || []), ...(item.originLabels || item.origins || []), ...(item.playlists || [])]
    .filter(value => value !== null && value !== undefined && value !== '')
    .join(' ');
}

export function musicSearchMatches(text, query) {
  const needle = normalizeMusicLabel(query);
  if (!needle) return true;
  const haystack = normalizeMusicLabel(text);
  if (haystack.includes(needle)) return true;
  const words = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return needle.split(/\s+/).filter(Boolean).every(term => words.some(word => {
    if (word === term) return true;
    const limit = term.length >= 8 ? 2 : term.length >= 5 ? 1 : 0;
    if (!limit || Math.abs(word.length - term.length) > limit) return false;
    const matrix = Array.from({length: term.length + 1}, () => Array(word.length + 1).fill(0));
    for (let i = 0; i <= term.length; i++) matrix[i][0] = i;
    for (let j = 0; j <= word.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= term.length; i++) {
      for (let j = 1; j <= word.length; j++) {
        matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + (term[i - 1] === word[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && term[i - 1] === word[j - 2] && term[i - 2] === word[j - 1]) matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
    return matrix[term.length][word.length] <= limit;
  }));
}
export function compareMusicLabels(a, b, locale = 'fr') {
  return String(a ?? '').localeCompare(String(b ?? ''), locale, {sensitivity: 'base', numeric: true, ignorePunctuation: true});
}

export function musicTrackMatchesFilters(track, filters = {}, hasPreview = track?.preview?.preview || track?.preview?.url || track?.audioPreview) {
  for (const [key, expected] of Object.entries(filters)) {
    if (!expected) continue;
    if (key === 'genre' && !(track.genreLabels || track.genres || []).some(value => normalizeMusicLabel(value) === normalizeMusicLabel(expected))) return false;
    if (key === 'origin' && !(track.originLabels || track.origins || []).some(value => normalizeMusicLabel(value) === normalizeMusicLabel(expected))) return false;
    if (key === 'playlist' && !(track.playlists || []).some(value => normalizeMusicLabel(value) === normalizeMusicLabel(expected))) return false;
    if (key === 'artist' && normalizeMusicLabel(track.artist) !== normalizeMusicLabel(expected)) return false;
    if (key === 'album' && normalizeMusicLabel(track.album) !== normalizeMusicLabel(expected)) return false;
    if (key === 'year' && Number(track.year || 0) !== Number(expected)) return false;
    if (key === 'language' && normalizeMusicLabel(track.language) !== normalizeMusicLabel(expected)) return false;
    if (key === 'game' && ![track.games || track.compatibleGames].flat().filter(Boolean).some(value => normalizeMusicLabel(value) === normalizeMusicLabel(expected))) return false;
    if (key === 'popularity' && Number(track.popularity ?? track.popularityScore) !== Number(expected)) return false;
    if (key === 'difficulty' && Number(track.difficulty ?? track.difficultyScore) !== Number(expected)) return false;
    if (key === 'version' && normalizeMusicLabel(track.versionType) !== normalizeMusicLabel(expected)) return false;
    if (key === 'decade') {
      const year = Number(track.year || 0);
      if (!year || `${Math.floor(year / 10) * 10}` !== expected) return false;
    }
    if (key === 'mp3' && Boolean(track.localFile) !== (expected === 'available')) return false;
    if (key === 'preview' && Boolean(hasPreview) !== (expected === 'available')) return false;
    if (key === 'cover' && Boolean(track.artwork || track.cover || track.coverUrl) !== (expected === 'available')) return false;
    if (key === 'verified' && Boolean(track.manualMusicVerified || track.audioReviewed || track.metadataVerified) !== (expected === 'verified')) return false;
  }
  return true;
}

export function musicTrackMissingFields(track = {}, hasPreview = track?.preview?.preview || track?.preview?.url || track?.audioPreview) {
  const genres = track.genreLabels || track.genres || [];
  const missing = [];
  if (!track.title || !track.artist) missing.push('Identité musicale');
  if (!track.album) missing.push('Album');
  if (!Number(track.year)) missing.push('Année');
  if (!genres.length) missing.push('Genre');
  if (!track.versionType) missing.push('Version musicale');
  if (!track.localFile) missing.push('MP3 local');
  if (!hasPreview) missing.push('Extrait');
  if (!(track.artwork || track.cover || track.coverUrl)) missing.push('Pochette');
  if (!(track.manualMusicVerified || track.metadataVerified)) missing.push('Vérification de la fiche');
  return missing;
}

// Preserve the eight existing panes and their deep links behind four entry points.
export const musicCardGroups=[
 {id:'info',label:'Informations',tabs:[['identity','Identité'],['history','Vérifications & historique']]},
 {id:'sound',label:'Audio',tabs:[['audio','Source audio'],['analysis','Analyse & jeux']]},
 {id:'visuals',label:'Visuels',tabs:[['album','Album & pochette'],['screen','Cinéma / TV']]},
 {id:'use',label:'Utilisation',tabs:[['playlists','Playlists'],['versions','Versions & reprises']]}
];
export const musicCardGroup=pane=>musicCardGroups.find(g=>g.tabs.some(([id])=>id===pane))||musicCardGroups[0];

// The sticky card action must target a pending Deezer proposal instead of the unrelated metadata form.
export function musicCardSaveAction(id,link,savedLink,proposal){
 if(proposal?.trackId===id&&proposal.link===link)return 'manual-preview-confirm';
 if(link&&link!==savedLink)return 'manual-preview-inspect';
 return 'music-editor-save';
}
