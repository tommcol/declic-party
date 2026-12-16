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

export function compareMusicLabels(a, b, locale = 'fr') {
  return String(a ?? '').localeCompare(String(b ?? ''), locale, {sensitivity: 'base', numeric: true, ignorePunctuation: true});
}
