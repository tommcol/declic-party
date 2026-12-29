// Distinguish explicit partnerships from a partial artist match. The full
// name is always checked first, including groups with punctuation.
export const cleanArtistCredit=value=>String(value||'').replace(/\s*\((?:vf|vo|vostfr|club doroth[ée]e|ost|bo|version fran[çc]aise)\)\s*$/i,'').trim();
export const creditKey=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’‘ʼ]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const creditParts=value=>String(value||'').split(/\s+(?:&|and|et|avec|feat\.?|featuring|ft\.?|with|×|x)\s+|\s*,\s*/i).map(s=>s.trim()).filter(Boolean);
export function equalCredits(value,names){
 const cleaned=cleanArtistCredit(value),wanted=creditKey(cleaned),actual=names.map(n=>creditKey(cleanArtistCredit(n))).filter(Boolean);
 if(actual.length===1&&wanted===actual[0])return true;
 const parts=[...new Set(creditParts(cleaned).map(creditKey))],set=new Set(actual);
 if(parts.length>1&&parts.length===set.size&&parts.every(p=>set.has(p)))return true;
 if(parts.length>1&&names.length===1){
  const actualParts=[...new Set(creditParts(cleanArtistCredit(names[0])).map(creditKey))];
  if(actualParts.length===parts.length&&parts.every(p=>actualParts.includes(p)))return true;
 }
 return false;
}
