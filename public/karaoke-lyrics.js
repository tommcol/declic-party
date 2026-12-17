const MAX=2000;
const clock=(m,s,frac='0')=>Number(m)*60+Number(s)+Number('0.'+frac);
const stamp=s=>{const parts=s.trim().replace(',','.').split(':').map(Number);return parts.length===3?parts[0]*3600+parts[1]*60+parts[2]:parts.length===2?parts[0]*60+parts[1]:NaN;};
const lrc=/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const word=/<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;
export function validateLyrics(lines,duration=1800){
 if(!Array.isArray(lines)||!lines.length||lines.length>MAX)throw Error('Paroles vides ou trop longues (2 000 lignes maximum).');
 const clean=lines.map(row=>{
  const text=String(row.text||'').trim();
  if(!text||text.length>500)throw Error('Ligne invalide (500 caractères maximum).');
  const start=row.start==null?null:Number(row.start),end=row.end==null?null:Number(row.end);
  if(start!==null&&(!Number.isFinite(start)||start<0||start>=duration)||end!==null&&(!Number.isFinite(end)||start===null||end<=start||end>duration+.1))throw Error('Repère hors de la chanson.');
  const words=Array.isArray(row.words)?row.words.map(w=>({start:Number(w.start),text:String(w.text||'')})):[];
  if(words.length>100||words.some((w,i)=>!w.text.trim()||w.text.length>200||start===null||!Number.isFinite(w.start)||w.start<start-.01||w.start>=duration||i&&w.start<words[i-1].start))throw Error('Repères de mots invalides.');
  if(words.length&&words.map(w=>w.text).join('').trim()!==text)throw Error('Les mots ne correspondent pas au texte.');
  return {start,end,text,words};
 });
 if(clean.every(r=>r.start!==null))clean.sort((a,b)=>a.start-b.start);
 return clean;
}
export function parseLyrics(raw,format='lrc'){
 if(typeof raw!=='string'||raw.length>200000)throw Error('Fichier de paroles trop volumineux.');
 const lines=[];raw=raw.replace(/^\ufeff/,'').replace(/\r/g,'');
 if(format==='srt'){
  for(const block of raw.split(/\n\s*\n/)){const rows=block.split('\n'),i=rows.findIndex(x=>x.includes('-->'));if(i<0)continue;const [a,b]=rows[i].split('-->');const text=rows.slice(i+1).join(' ').replace(/<[^>]*>/g,'').trim();if(text)lines.push({start:stamp(a),end:stamp(b.trim().split(/\s/)[0]),text});}
 }else if(format==='ass'){
  let fields=[];
  for(const row of raw.split('\n')){
   if(/^Format:/i.test(row))fields=row.slice(7).split(',').map(x=>x.trim().toLowerCase());
   if(!/^Dialogue:/i.test(row)||!fields.includes('start')||fields.at(-1)!=='text')continue;
   const cols=row.slice(9).split(','),start=stamp(cols[fields.indexOf('start')]),end=stamp(cols[fields.indexOf('end')]),value=cols.slice(fields.length-1).join(',').replace(/\\[Nn]/g,' ');
   let at=start;const words=[];for(const m of value.matchAll(/\{[^}]*\\(?:kf|ko|k|K)(\d+)[^}]*\}([^{}]+)/g)){words.push({start:at,text:m[2]});at+=Number(m[1])/100;}
   const text=value.replace(/\{[^}]*\}/g,'').trim();if(text)lines.push({start,end,text,words:words.map(x=>({...x}))});
  }
 }else if(format==='lrc'){
  const offset=Number(raw.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000;
  for(const line of raw.split('\n')){const times=[...line.matchAll(lrc)];if(!times.length)continue;const body=line.slice(times.at(-1).index+times.at(-1)[0].length);const marks=[...body.matchAll(word)],text=body.replace(word,'').trim();if(!text)continue;
   for(const t of times){const start=Math.max(0,clock(t[1],t[2],t[3])+offset);const words=marks.map((m,i)=>({start:Math.max(start,clock(m[1],m[2],m[3])+offset),text:body.slice(m.index+m[0].length,marks[i+1]?.index??body.length)})).filter(w=>w.text.trim());lines.push({start,text,words:words.map(w=>({...w}))});}
  }
 }else for(const text of raw.split('\n').map(x=>x.trim()).filter(Boolean))lines.push({start:null,text});
 return validateLyrics(lines);
}
export function lyricFrame(lines,time){
 let i=-1;for(let j=0;j<lines.length;j++){if(lines[j].start==null||lines[j].start>time)break;i=j;}
 const line=lines[i],next=lines[i+1],end=line?.end??next?.start??(line?.start??0)+6;
 return {line:line&&time<end?line:null,next:line&&time>=end?next:next,progress:line?Math.max(0,Math.min(1,(time-line.start)/Math.max(.1,end-line.start))):0};
}
