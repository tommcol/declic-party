// Distinguish explicit partnerships from a partial artist match. The full
// name is always checked first, including groups with punctuation.
export const creditKey=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’‘ʼ]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const creditParts=value=>String(value||'').split(/\s+(?:&|and|et|avec|feat\.?|featuring|ft\.?|with|×|x)\s+|\s*,\s*/i).map(s=>s.trim()).filter(Boolean);
export function equalCredits(value,names){
 const wanted=creditKey(value),actual=names.map(creditKey).filter(Boolean);
 if(actual.length===1&&wanted===actual[0])return true;
 const parts=[...new Set(creditParts(value).map(creditKey))],set=new Set(actual);
 return parts.length>1&&parts.length===set.size&&parts.every(p=>set.has(p));
}
