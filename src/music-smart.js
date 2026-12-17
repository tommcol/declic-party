// Local, deterministic criteria. Unknown metadata is never inferred.
export const smartFields={
 year:'number',decade:'number',genre:'text',subgenres:'text',artist:'text',language:'text',origin:'text',
 popularity:'text',mood:'text',themes:'text',difficulty:'text',observedDifficulty:'text',version:'text',mp3:'boolean',excerpt:'boolean',
 artwork:'boolean',karaoke:'boolean',karaokeRequests:'number',game:'text',recognition:'number',responseTime:'number',plays:'number',daysSincePlayed:'number',
 query:'text',tag:'text',work:'text',album:'text'
};
export const smartGameIds=['blind','bingo','timeline','covers','coversQuiz','chain','survival','tyrolien','soundtrack'];
export const smartNormalize=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export function parseSmartRules(input){
 if(!input||!Array.isArray(input.groups)||!input.groups.length||input.groups.length>12)return null;
 const groups=[];
 for(const group of input.groups){
  if(!Array.isArray(group)||!group.length||group.length>20)return null;
  const rules=[];
  for(const rule of group){
   const type=Object.hasOwn(smartFields,rule?.field)?smartFields[rule.field]:null,op=rule?.op,value=rule?.value;
   if(!type||!['eq','contains','gte','lte','known','unknown'].includes(op)||typeof rule.not!=='boolean'&&rule.not!==undefined)return null;
   if(op==='known'||op==='unknown'){rules.push({field:rule.field,op,not:!!rule.not});continue;}
   if(type==='number'&&(!['eq','gte','lte'].includes(op)||typeof value!=='number'||!Number.isFinite(value)))return null;
   if(type==='boolean'&&(op!=='eq'||typeof value!=='boolean'))return null;
   if(type==='text'&&(!['eq','contains'].includes(op)||typeof value!=='string'||!value.trim()||value.length>240))return null;
   if(rule.field==='game'&&!smartGameIds.includes(value))return null;
   rules.push({field:rule.field,op,value,not:!!rule.not});
  }
  groups.push(rules);
 }
 return {groups};
}
export function smartGames(track,audio,pairAudio){
 if(!audio)return [];
 const games=['blind','bingo','chain','survival','tyrolien'];
 if(track.year>0)games.push('timeline');
 if(track.artwork)games.push('covers');
 if(pairAudio)games.push('coversQuiz');
 if(track.work&&!track.workUnconfirmed&&track.playlists?.some(t=>['films','series','shows','tv','cartoons','disney'].includes(t)))games.push('soundtrack');
 return games;
}
export function smartTrackValues(track,{audio,mp3,excerpt,stats,pairAudio,now=Date.now()}={}){
 const tags=track.playlists||[], statsKnown=stats&&stats.total>=10;
 return {year:track.year||null,decade:track.year?Math.floor(track.year/10)*10:null,
 genre:[...(track.genreLabels||[]),...tags],subgenres:track.subgenres,artist:track.artist,language:track.language,
 origin:[track.origin,...tags.filter(tag=>['fr','intl'].includes(tag))].filter(Boolean),popularity:track.cataloguePopularity,
 mood:track.mood,themes:[track.themes,...tags].filter(Boolean),difficulty:track.estimatedDifficulty,
 version:track.versionType||(track.confirmedCover?'cover':tags.includes('live')?'live':null),mp3:!!mp3,excerpt:!!excerpt,
 artwork:!!track.artwork,game:smartGames(track,audio,pairAudio),recognition:statsKnown?100*stats.correct/stats.total:null,
 observedDifficulty:statsKnown?(stats.correct/stats.total>=.75?'easy':stats.correct/stats.total<=.35?'hard':'medium'):null,
 responseTime:stats&&stats.timed>=10?stats.elapsed/stats.timed/1000:null,plays:stats?.rounds??null,
 daysSincePlayed:stats?.lastPlayed?Math.floor((now-stats.lastPlayed)/86400000):null,
 album:track.album,query:[track.title,track.artist,track.album,track.work].filter(Boolean).join(' '),tag:tags,work:track.work};
}
export function smartMatches(rules,values){
 return rules.groups.some(group=>group.every(rule=>{
  const raw=values[rule.field],list=Array.isArray(raw)?raw.filter(v=>v!=null&&v!==''):raw==null||raw===''?[]:[raw],known=list.length>0;
  let result;
  if(rule.op==='known')result=known;
  else if(rule.op==='unknown')result=!known;
  else if(!known)return false; // a negative comparison is not proof about an unknown field
  else result=list.some(v=>rule.op==='gte'?v>=rule.value:rule.op==='lte'?v<=rule.value:rule.op==='contains'?smartNormalize(v).includes(smartNormalize(rule.value)):typeof rule.value==='string'?smartNormalize(v)===smartNormalize(rule.value):v===rule.value);
  return rule.not?!result:result;
 }));
}
export function smartDistribution(rows,fields=['year','decade','genre','origin','artist','difficulty','version','game']){
 return Object.fromEntries(fields.map(field=>{
  const counts=new Map();
  for(const row of rows){
   let values=row[field];values=Array.isArray(values)?values:values==null?[]:[values];
   if(!values.length)values=['Non renseigné'];
   for(const value of new Set(values))counts.set(value,(counts.get(value)||0)+1);
  }
  return [field,[...counts].map(([value,count])=>({value,count})).sort((a,b)=>a.count-b.count||String(a.value).localeCompare(String(b.value),'fr'))];
 }));
}

