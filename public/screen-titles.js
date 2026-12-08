// Remove catalogue provenance, not meaningful subtitles, years or adaptation names.
export function cleanScreenWorkTitle(value){
 return String(value??'').trim()
  .replace(/^(?:(?:B\.?O\.?|OST|bande originale)\s+(?:de\s+)?(?:film\s+)?|film\s+|générique\s+(?:(?:de\s+)?(?:dessin animé|série|émission|TV)\s+)?)+/iu,'')
  .replace(/\s+(?:B\.?O\.?|OST|bande originale|original soundtrack)\s*\/\s*.*$/iu,'')
  .replace(/\s*[([{]\s*(?:BO|B\.O\.|OST|bande originale|original soundtrack|générique|Disney|Pixar|Antenne 2)\s*[)\]}]\s*$/iu,'')
  .replace(/(?:\s*[-–—:/]\s*|\s+)(?:BO|B\.O\.|OST|bande originale|original soundtrack)\s*$/iu,'')
  .replace(/\s{2,}/g,' ').trim();
}
export const screenWorkKey=value=>cleanScreenWorkTitle(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
