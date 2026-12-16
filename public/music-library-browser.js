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

export function musicSearchMatches(text, query) {
  const needle = normalizeMusicLabel(query);
  if (!needle) return true;
  const haystack = normalizeMusicLabel(text);
  if (haystack.includes(needle)) return true;
  const words = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return needle.split(/\s+/).filter(Boolean).every(term => words.some(word => {
    const limit = term.length >= 8 ? 2 : term.length >= 5 ? 1 : 0;
    if (!limit || Math.abs(word.length - term.length) > limit) return false;
    let previous = Array.from({length: word.length + 1}, (_, i) => i);
    for (let i = 1; i <= term.length; i++) {
      const current = [i];
      for (let j = 1; j <= word.length; j++) {
        current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (term[i - 1] === word[j - 1] ? 0 : 1));
      }
      if (i > 1) {
        for (let j = 1; j < word.length; j++) {
          if (term[i - 1] === word[j - 1] && term[i - 2] === word[j]) current[j + 1] = Math.min(current[j + 1], previous[j - 1] + 1);
        }
      }
      previous = current;
    }
    return previous[word.length] <= limit;
  }));
}

export function compareMusicLabels(a, b, locale = 'fr') {
  return String(a ?? '').localeCompare(String(b ?? ''), locale, {sensitivity: 'base', numeric: true, ignorePunctuation: true});
}
