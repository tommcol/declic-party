import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {LEGACY_POSTERS,posterKey,posterTitle,normalizePoster,equivalentPoster} from '../public/work-posters.js';

const aliases={
  astarisborn:['A Star Is Born'],
  laffairethomascrown:['The Thomas Crown Affair'],
  piratesdescaraibes:['Pirates des Caraïbes : La Malédiction du Black Pearl','Pirates des Caraïbes : La Malédiction de la Perle Noire','Pirates of the Caribbean: The Curse of the Black Pearl'],
  heidi:['Heidi, Girl of the Alps','Alps no Shōjo Heidi','Heidi'],
  ungarsunefille:['Un gars, une fille'],
  digimon:['Digimon Adventure','Dejimon adobenchâ','Digimon'],

  asterixetobelixmissioncleopatre:['Astérix & Obélix : Mission Cléopâtre','Astérix et Obélix : Mission Cléopâtre','Asterix & Obelix: Mission Cleopatra'],
  lacitedelapeur:['La Cité de la peur','Fear City: A Family-Style Comedy'],
  labelleauboisdormant:['Sleeping Beauty'],lareinedesneiges2:['Frozen II','La Reine des Neiges II'],
  hercule:['Hercules'],leparrain:['The Godfather'],peaudane:['Donkey Skin'],blancheneigeetlesseptnains:['Snow White and the Seven Dwarfs'],
  labamba:['La Bamba'],marchealombre:['Marche à l’ombre'],mourirdaimer:["Mourir d'aimer"],robindesbois:['Robin Hood'],
  supermariobroslefilm:['The Super Mario Bros. Movie','Super Mario Bros. le film'],
  candy:['Candy Candy'],cobra:['Space Cobra','Cobra the Animation','Cobra'],inspecteurgadget:['Inspector Gadget'],
  undostres:['Un paso adelante'],embrassemoilucile:['Ai Shite Night','Lucile, Amour et Rock’n Roll'],
  mayalabeille:['Maya the Bee','Mitsubachi Māya no Bōken'],nordetsud:['North and South'],
  pawpatrollapatpatrouille:['PAW Patrol'],digimon:['Digimon Adventure'],ranma12:['Ranma ½','Ranma 1/2'],
  scoobydoo:['Scooby-Doo, Where Are You!'],tortuesninja:['Teenage Mutant Ninja Turtles'],
  tomsawyer:['The Adventures of Tom Sawyer'],magnum:['Magnum, P.I.'],

  'oliveettom':['Captain Tsubasa'],'jeanneetserge':['Attacker You!'],'nickylarson':['City Hunter'],
  'leschevaliersduzodiaque':['Saint Seiya'],'albator78':['Space Pirate Captain Harlock'],'lesentrechats':['Heathcliff'],
  'remisansfamille':['Nobody’s Boy Remi','Ie Naki Ko'],'bouba':['Monarch: The Big Bear of Tallac','Seton Dōbutsuki: Kuma no Ko Jacky'],
  'denverledernierdinosaure':['Denver, the Last Dinosaur'],'litedevoir':['Tour of Duty'],
  'lenferdudevoir':['Tour of Duty'],'lenferdudevoirtourofduty':['Tour of Duty'],
  'lesbisounours':['The Care Bears'],'superbaloo':['TaleSpin'],'mystermask':['Darkwing Duck'],
  'labandeapicsou':['DuckTales'],'ticettaclesrangersdurisque':['Chip ’n Dale: Rescue Rangers'],
  'lespierrafeu':['The Flintstones'],'lesrazmoket':['Rugrats'],'sailormoon':['Sailor Moon'],
  'lamaisondanslaprairie':['Little House on the Prairie'],'lemanègeenchante':['The Magic Roundabout'],
  'unmonstreaparis':['A Monster in Paris'],'leschoristes':['The Chorus'],
  'arcane':['Arcane'],'13reasonswhy':['13 Reasons Why'],
  'aladdinsérieanimée':['Aladdin'],'aladdinserieanimee':['Aladdin'],
  'lesaventuresdetintin':['The Adventures of Tintin'],
  'lesexperts':['CSI: Crime Scene Investigation'],'lescraquantes':['The Golden Girls'],

  '24heureschrono':['24'],'alerteamalibu':['Baywatch'],'amicalementvotre':['The Persuaders!'],
  'amourgloireetbeaute':['The Bold and the Beautiful'],'bobleponge':['SpongeBob SquarePants'],'buffycontrelesvampires':['Buffy the Vampire Slayer'],
  'capitainefurillo':['Hill Street Blues'],'chapeaumelonetbottesdecuir':['The Avengers'],'dawson':["Dawson's Creek"],
  'deuxflicsamiami':['Miami Vice'],'drhouse':['House'],'k2000':['Knight Rider'],'lagencetousrisques':['The A-Team'],
  'lacasadepapel':['Money Heist','La casa de papel'],'lafamilleaddams':['The Addams Family'],'lapetitemaisondanslaprairie':['Little House on the Prairie'],
  'leprincebelair':['The Fresh Prince of Bel-Air'],'leprincedebelair':['The Fresh Prince of Bel-Air'],'lescraquantes':['The Golden Girls'],
  'lesexperts':['CSI: Crime Scene Investigation'],'lesfeuxdelamour':['The Young and the Restless'],'lesfreresscott':['One Tree Hill'],
  'lessimpson':['The Simpsons'],'malcolm':['Malcolm in the Middle'],'masorcierebienaimee':['Bewitched'],'newportbeach':['The O.C.'],
  'mercredi':['Wednesday'],'xfiles':['The X-Files'],'lesrazmoket':['Rugrats'],'doralexploratrice':['Dora the Explorer'],
  'lebossudenotredame':['The Hunchback of Notre Dame'],'leroilion':['The Lion King'],'lareinedesneiges':['Frozen'],
  'labelleetlabete':['Beauty and the Beast'],'lapetitesirene':['The Little Mermaid'],'vaiana':['Moana'],
  'lesaristochats':['The Aristocats'],'lesindestructibles':['The Incredibles'],'lelivredelajungle':['The Jungle Book'],
  'sosfantomes':['Ghostbusters'],'bodyguard':['The Bodyguard'],'retourverslefutur':['Back to the Future'],
  'lefabuleuxdestindameliepoulain':['Amélie'],'mammamia':['Mamma Mia!'],'espritsrebelles':['Dangerous Minds'],
  'laprincesseetlagrenouille':['The Princess and the Frog'],'legrandblondavecunechaussurenoire':['The Tall Blond Man with One Black Shoe']
};
// Explicit editorial corrections: these names have misleading homonyms or remakes.
const reviewedTVIds={catseyes:1927,lesschtroumpfs:4583,ulysse31:19318,goldorak:19607};
const withheldTV=new Set(['staracademy','bonnenuitlespetits']);
// Film release years are editorial metadata, not the song recording year.
const posterYears={aladdin:1992,leroilion:1994,labelleetlabete:1991,lapetitesirene:1989,lareinedesneiges:2013,lareinedesneiges2:2019,coco:2017,encanto:2021,vaiana:2016,raiponce:2010,cendrillon:1950,lelivredelajungle:1967,peterpan:1953,mulan:1998,tarzan:1999,pocahontas:1995,blancheneigeetlesseptnains:1937,lesaristochats:1970,les101dalmatiens:1961,lesindestructibles:2004,ratatouille:2007,toystory:1995,toystory2:1999,lahaut:2009,lebuslesbleusengreve:2026,titanic:1997,retourverslefutur:1985,pulpfiction:1994,dirtydancing:1987,flashdance:1983,footloose:1984,grease:1978,topgun:1986,topgunmaverick:2022,bodyguard:1992,sosfantomes:1984,shrek:2001,rocky:1976,rockyiii:1982,rocky3:1982,mammamia:2008,leschoristes:2004,ledinerdecons:1998,asterixetobelixmissioncleopatre:2002,lefabuleuxdestindameliepoulain:2001,laboum:1980,laboum2:1982,lesbronzésfontduski:1979,lesbronzesfontduski:1979};
Object.assign(posterYears,{armageddon:1998,peaudane:1970,gladiator:2000,help:1965,hercule:1997,highlander:1986,labamba:1987,labelleauboisdormant:1959,lacitedelapeur:1994,leparrain:1972,marchealombre:1984,mourirdaimer:1971,pinocchio:1940,robindesbois:1973,supermariobroslefilm:2023,superman:1978,yellowsubmarine:1968,starwarslempirecontreattaque:1980,lempirecontreattaque:1980});
Object.assign(posterYears,{astarisborn:2018,laffairethomascrown:1968,lebossudenotredame:1996,piratesdescaraibes:2003,taxi:1998});
const expectedYear=w=>w.year||posterYears[posterKey(w.title)];
const sameYear=(w,value)=>!expectedYear(w)||Number(String(value||'').slice(0,4))===expectedYear(w);
const tvYears={oliveettom:1983,jeanneetserge:1984,nickylarson:1987,leschevaliersduzodiaque:1986,albator78:1978,lesentrechats:1984,denverledernierdinosaure:1988,superbaloo:1990,mystermask:1991,labandeapicsou:1987,ticettaclesrangersdurisque:1989,lespierrafeu:1960,lesrazmoket:1991,sailormoon:1992,aladdinserieanimee:1994,lesaventuresdetintin:1991,lenferdudevoir:1987,lenferdudevoirtourofduty:1987};
Object.assign(tvYears,{ '13reasonswhy':2017,candy:1976,cobra:1982,charmed:1998,dallas:1978,digimon:1999,inspecteurgadget:1983,undostres:2002,macgyver:1985,magnum:1980,lafamilleaddams:1964,nordetsud:1985,mayalabeille:1975,pawpatrollapatpatrouille:2013,ranma12:1989,scoobydoo:1969,tomsawyer:1980,tortuesninja:1987,embrassemoilucile:1983});
Object.assign(tvYears,{heidi:1974,ungarsunefille:1999});
const sameTVYear=(w,value)=>!(w.year||tvYears[posterKey(w.title)])||Number(String(value||'').slice(0,4))===(w.year||tvYears[posterKey(w.title)]);
const aliasKeys=w=>new Set([posterKey(w.title),...(aliases[posterKey(w.title)]||[]).map(posterKey)]);
const matches=(w,...values)=>values.some(s=>typeof s==='string'&&aliasKeys(w).has(posterKey(s)));
const isTV=w=>['series','tv','theme'].includes(w.type)||Boolean(tvYears[posterKey(w.title)])||(!expectedYear(w)&&w.tags.some(t=>['series','shows','tv'].includes(t))&&!w.tags.includes('films'));
const isMovie=w=>!isTV(w)&&(Boolean(expectedYear(w))||w.tags.includes('films')||w.tags.includes('disney')||['film','disney','musical','cartoon'].includes(w.type));
function unique(items){return items.length===1?items[0]:null;}
// Editorial identifiers checked against the actual original adaptations.
const verifiedImdb=Object.freeze({
 aladdin:'tt0103639',blancheneigeetlesseptnains:'tt0029583',hercule:'tt0119282',mulan:'tt0120762',
 astarisborn:'tt1517451',laffairethomascrown:'tt0063688',peaudane:'tt0066207',lebossudenotredame:'tt0116583',
 rocky:'tt0075148',piratesdescaraibes:'tt0325980',taxi:'tt0152930',heidi:'tt0070968',digimon:'tt0211145'
});
function imdb(w){
 if(Object.hasOwn(verifiedImdb,posterKey(w.title)))return verifiedImdb[posterKey(w.title)];
 if(posterKey(w.title)==='lesbronzesfontduski')return 'tt0078907';
 // An episode soundtrack reference is not a series identifier.
 if(posterKey(w.title)==='lessimpson')return null;
 return typeof w.imdb==='string'&&/^tt\d{7,10}$/.test(w.imdb)?w.imdb:null;
}
function isRejectedPoster(key,p){
 return key==='lesbronzesfontduski'&&(/\/movie\/28942(?:\/|$)/.test(p.reference||'')||/chromosome 3/i.test(p.source));
}
function restoreEquivalents(s,works){
 for(const w of works){
  if(s.posters[w.key])continue;
  const p=equivalentPoster(s.posters,w.key);
  if(p){s.posters[w.key]=p;delete s.attempts[w.key];}
 }
}
function clean(s){return String(s??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();}
const baseWorkTitle=value=>{
 const raw=posterTitle(value).replace(/\s*\([^)]*\)\s*/g,' ').trim();
 const head=raw.split(/\s*(?::|—|–|\s-\s)\s*/)[0].trim();
 return head.length>=3&&posterKey(head)!==posterKey(value)?head:'';
};
const searchTitlesFor=work=>[...new Set([posterTitle(work.title),...(aliases[work.key]||[]),baseWorkTitle(work.title)].filter(Boolean))];
const matchesClose=(w,...values)=>{
 const keys=[...aliasKeys(w),...(baseWorkTitle(w.title)?[posterKey(baseWorkTitle(w.title))]:[])];
 return values.some(s=>{if(typeof s!=='string')return false;const k=posterKey(s);return k&&keys.some(ref=>k===ref||(ref.length>=5&&(k.startsWith(ref)||ref.startsWith(k))));});
};
const formatTMDVCandidate=(s,reason)=>s&&/^\/[A-Za-z0-9_-]+\.(?:jpg|png|webp)$/i.test(s.poster_path||'')?normalizePoster({url:'https://image.tmdb.org/t/p/w500'+s.poster_path,source:'TMDB · '+(s.title||s.name),frenchTitle:s.title||s.name,reference:'https://www.themoviedb.org/'+(s.title?'movie':'tv')+'/'+s.id,year:Number(String(s.release_date||s.first_air_date||'').slice(0,4))}):null;
const formatTVCandidate=s=>s?.image?.original?normalizePoster({url:s.image.original,source:'TVmaze · '+s.name+' · CC BY-SA (données)',reference:s.url,year:Number(String(s.premiered||'').slice(0,4))}):null;
const dedupeCandidates=items=>{
 const out=new Map();
 for(const item of items){if(item&&!out.has(item.url))out.set(item.url,item);}
 return [...out.values()].slice(0,5);
};
export function selectTVPoster(work,rows){
 const candidates=rows.filter(s=>s&&matches(work,s.name,...(s.akas||[]))&&sameTVYear(work,s.premiered));
 const show=unique(candidates);
 return formatTVCandidate(show);
}
export function selectTMDBPoster(work,rows){
 const exact=rows.filter(s=>s&&matches(work,s.title,s.original_title,s.name,s.original_name)&&sameYear(work,s.release_date||s.first_air_date));
 const show=unique(exact.filter(s=>sameTVYear(work,s.first_air_date||s.release_date)));
 return formatTMDVCandidate(show);
}
export function createWorkPosterService(directory,{fetcher=fetch,seed={},tmdbToken=process.env.DECLIC_TMDB_TOKEN||'',getTMDBToken,getOMDbKey,omdbKey=process.env.DECLIC_OMDB_KEY||''}={}){
 const file=join(directory,'work-posters.json');let cached=null,busy=false;const cooldown=new Map();
 const currentToken=override=>override||(getTMDBToken?.()??tmdbToken)||'';
 const currentOMDb=()=>getOMDbKey?.()??omdbKey;
 const fetchJSON=async(url,headers={})=>{
  const host=new URL(url).hostname;
  if((cooldown.get(host)||0)>Date.now())throw Error('HTTP 429 : nouvelle tentative ultérieure');
  const response=await fetcher(url,{headers:{'Accept':'application/json','User-Agent':'DeclicParty/1.0 (personal local music quiz; artwork metadata)',...headers},signal:AbortSignal.timeout(9000)});
  if(response.status===429){
   const seconds=Number(response.headers?.get?.('retry-after'))||60;
   cooldown.set(host,Date.now()+Math.max(1000,Math.min(3600000,seconds*1000)));
  }
  if(!response.ok)throw Error('HTTP '+response.status);
  return response.json();
 };
 async function state(){
  if(cached)return cached;
  let previous={};try{previous=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const posters={...LEGACY_POSTERS};
  for(const [key,v] of Object.entries({...seed,...previous.posters})){const p=normalizePoster(v);if(p&&!withheldTV.has(key)&&!isRejectedPoster(key,p))posters[key]=p;}
  cached={posters,attempts:previous.attempts||{}};if(previous.posters?.lesbronzesfontduski&&isRejectedPoster('lesbronzesfontduski',previous.posters.lesbronzesfontduski))cached.attempts.lesbronzesfontduski={message:'Association erronée supprimée : relancer la recherche.'};return cached;
 }
 async function save(s){await mkdir(directory,{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(s,null,2));await rename(tmp,file);}
 async function tv(work){
  if(!isTV(work)||withheldTV.has(work.key))return {poster:null,candidates:[]};
  const reviewed=reviewedTVIds[work.key];
  if(reviewed){const show=await fetchJSON('https://api.tvmaze.com/shows/'+reviewed);const poster=show?.id===reviewed?formatTVCandidate(show):null;return {poster,candidates:[]};}
  let list=[];
  if(imdb(work)){
   try{const show=await fetchJSON('https://api.tvmaze.com/lookup/shows?imdb='+imdb(work));if(show?.externals?.imdb===imdb(work)&&show.image?.original){
    // IMDb ids belong to explicit curated work references; title may be translated.
    const exact=formatTVCandidate(show);if(exact)return {poster:exact,candidates:[]};
   }}catch(e){if(e.message!=='HTTP 404')throw e;}
  }
  for(const title of searchTitlesFor(work)){
   const results=await fetchJSON('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
   const candidates=(Array.isArray(results)?results:[]).map(x=>x.show);
   list.push(...candidates);
  }
  const uniqueShows=[...new Map(list.filter(Boolean).map(s=>[s.id,s])).values()];
  const poster=selectTVPoster(work,uniqueShows);
  if(poster)return {poster,candidates:[]};
  const exactPool=uniqueShows.filter(s=>matches(work,s.name,...(s.akas||[]))&&s.image?.original);
  const closePool=exactPool.length?exactPool:uniqueShows.filter(s=>matchesClose(work,s.name,...(s.akas||[]))&&s.image?.original);
  return {poster:null,candidates:dedupeCandidates(closePool.map(formatTVCandidate))};
 }
 async function tmdb(work,token){
  token=currentToken(token);
  if(!token||!isTV(work)&&!isMovie(work)||withheldTV.has(work.key))return {poster:null,candidates:[]};
  const key=/^[a-f0-9]{32}$/i.test(token)?'&api_key='+token:'';
  const headers=key?{}:{Authorization:'Bearer '+token};
  const get=path=>fetchJSON('https://api.themoviedb.org/3/'+path+key,headers);
  if(imdb(work)){
   const r=await get('find/'+imdb(work)+'?external_source=imdb_id&language=fr-FR');
   const rows=isMovie(work)?r.movie_results:r.tv_results;
   // An exact external identifier is stronger than an ambiguous translated title.
   const editorialId=Object.hasOwn(verifiedImdb,posterKey(work.title));
   const chosen=unique((rows||[]).filter(s=>(editorialId||matches(work,s.title,s.original_title,s.name,s.original_name))&&sameYear(work,s.release_date||s.first_air_date)&&sameTVYear(work,s.first_air_date||s.release_date)));
   if(chosen?.poster_path)return {poster:formatTMDVCandidate(chosen),candidates:[]};
  }
  const type=isMovie(work)?'movie':'tv';
  const found=new Map(),year=type==='movie'?expectedYear(work):work.year||tvYears[posterKey(work.title)];
  for(const title of searchTitlesFor(work)){
   const r=await get('search/'+type+'?language=fr-FR&include_adult=false&query='+encodeURIComponent(title)+(year?'&'+(type==='movie'?'year':'first_air_date_year')+'='+year:''));
   for(const row of r.results||[])found.set(row.id,row);
  }
  let rows=[...found.values()];
  const poster=selectTMDBPoster(work,rows);
  if(poster)return {poster,candidates:[]};
  // If a strict year filter returned zero matches, retry once without the year to offer candidates for review.
  if(year&&!rows.length){
   const r=await get('search/'+type+'?language=fr-FR&include_adult=false&query='+encodeURIComponent(posterTitle(work.title)));
   for(const row of r.results||[])found.set(row.id,row);
   rows=[...found.values()];
  }
  const exactPool=rows.filter(s=>s.poster_path&&matches(work,s.title,s.original_title,s.name,s.original_name));
  const closePool=exactPool.length?exactPool:rows.filter(s=>s.poster_path&&matchesClose(work,s.title,s.original_title,s.name,s.original_name));
  return {poster:null,candidates:dedupeCandidates(closePool.map(formatTMDVCandidate))};
 }
 async function omdb(work){
  const key=currentOMDb();
  if(!key||(!isMovie(work)&&!isTV(work))||withheldTV.has(work.key))return {poster:null,candidates:[]};
  const type=isMovie(work)?'movie':'series',year=isMovie(work)?expectedYear(work):work.year||tvYears[posterKey(work.title)];
  const get=async params=>{
   let r;
   try{r=await fetchJSON('https://www.omdbapi.com/?'+new URLSearchParams({apikey:key,type,...params}));}
   catch{throw Error('Service OMDb temporairement indisponible');}
   if(r.Response==='False'&&!/not found|too many results/i.test(r.Error||'')){
    cooldown.set('www.omdbapi.com',Date.now()+3600000);throw Error('OMDb indisponible ou clé/quota à vérifier');
   }
   return r;
  };
  const format=r=>r?.Type===type&&/^tt\d{7,10}$/.test(r.imdbID||'')?normalizePoster({url:r.Poster,source:('OMDb · '+clean(r.Title)).slice(0,150),reference:'https://www.imdb.com/title/'+r.imdbID+'/',year:Number(String(r.Year||'').slice(0,4))}):null;
  const id=imdb(work);
  if(id){
   const row=await get({i:id});
   const poster=row.imdbID===id&&(!year||Number(String(row.Year).slice(0,4))===year)?format(row):null;
   if(poster)return {poster,candidates:[]};
  }
  const found=new Map();let incomplete=false;
  for(const title of searchTitlesFor(work).slice(0,3)){
   const r=await get({s:title,...(year?{y:String(year)}:{})});
   if(Number(r.totalResults)>10||/too many results/i.test(r.Error||''))incomplete=true;
   for(const row of r.Search||[])if(matches(work,row.Title)&&(!year||Number(String(row.Year).slice(0,4))===year)&&format(row))found.set(row.imdbID,row);
  }
  const candidates=dedupeCandidates([...found.values()].map(format));
  // No automatic choice for homonyms or an unconfirmed release year.
  return year&&!id&&!incomplete&&found.size===1?{poster:candidates[0],candidates:[]}:{poster:null,candidates};
 }
 async function commons(work){
  if(!isMovie(work)&&!isTV(work))return {poster:null,candidates:[]};
  let hits=[];
  for(const title of searchTitlesFor(work).slice(0,2)){
   const search=await fetchJSON('https://www.wikidata.org/w/api.php?action=wbsearchentities&language=fr&uselang=fr&format=json&limit=8&search='+encodeURIComponent(title));
   const matched=(search.search||[]).filter(x=>matches(work,x.label,...(x.aliases||[]))&&/^Q\d+$/.test(x.id));
   hits.push(...matched);
   if(hits.length)break;
  }
  hits=[...new Map(hits.map(x=>[x.id,x])).values()];
  if(!hits.length)return {poster:null,candidates:[]};
  const info=await fetchJSON('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims%7Clabels&languages=fr%7Cen&ids='+hits.map(x=>x.id).join('%7C'));
  const all=Object.values(info.entities||{}).filter(x=>matches(work,x.labels?.fr?.value,x.labels?.en?.value));
  const expected=work.year||expectedYear(work)||tvYears[posterKey(work.title)];
  const types=isTV(work)?['Q5398426','Q15416']:['Q11424'];
  const dateMatches=x=>!expected||[...(x.claims?.P577||[]),...(x.claims?.P580||[]),...(x.claims?.P571||[])].some(c=>Number(String(c.mainsnak?.datavalue?.value?.time||'').match(/^\+(\d{4})-/)?.[1])===expected);
  const candidates=imdb(work)?all.filter(x=>x.claims?.P345?.some(c=>c.mainsnak?.datavalue?.value===imdb(work))):all.filter(x=>x.claims?.P31?.some(c=>types.includes(c.mainsnak?.datavalue?.value?.id))&&dateMatches(x));
  const loadCommons=async entity=>{
   const files=(entity.claims?.P3383||[]).filter(x=>x.rank!=='deprecated').map(x=>x.mainsnak?.datavalue?.value).filter(x=>typeof x==='string');
   if(!files.length)return null;
   const filename=files[0];
   const r=await fetchJSON('https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=500&format=json&titles='+encodeURIComponent('File:'+filename));
   const image=Object.values(r.query?.pages||{})[0]?.imageinfo?.[0],meta=image?.extmetadata;
   const license=clean(meta?.LicenseShortName?.value);
   if(!/^(?:CC BY(?:-SA)? [1-4]\.\d|CC0|Public domain)$/i.test(license))return null;
   return normalizePoster({url:image.thumburl||image.url,frenchTitle:entity.labels?.fr?.value,source:('Wikimedia Commons · '+license+' · '+clean(meta.Artist?.value)).slice(0,150),reference:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(filename.replace(/ /g,'_'))});
  };
  const entity=unique(candidates);
  if(entity){const poster=await loadCommons(entity);return {poster,candidates:[]};}
  const pool=[];
  for(const item of candidates.slice(0,3)){const c=await loadCommons(item);if(c)pool.push(c);}
  return {poster:null,candidates:dedupeCandidates(pool)};
 }
 // Separate soundtrack discovery from the existing title-keyed poster registry.
 // No guessed aliases, popularity ranking or writes to a shared film image.
 const soundtrackCache=new Map();
 async function identifySoundtrack(candidate){
  const {title,tag,year,album}=candidate||{};
  if(typeof title!=='string'||title.length>180||!posterKey(title)||!['films','series'].includes(tag)||!Number.isInteger(year)||year<1900||year>2100)
   return {status:'review',source:'Catalogue',detail:'Titre, type ou année de la bande originale à confirmer'};
  const token=currentToken(''),omdbKey=currentOMDb(),type=tag==='films'?'movie':'tv';
  const exactKey=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const key=JSON.stringify([exactKey(title),tag,year,Boolean(token),Boolean(omdbKey)]);
  const cachedResult=soundtrackCache.get(key);
  const exact=(...names)=>names.some(name=>typeof name==='string'&&exactKey(name)===exactKey(title));
  const sameDate=date=>Number(String(date||'').slice(0,4))===year;
  const errors=[];
  const verified=(name,poster,source)=>poster&&typeof name==='string'&&name.trim()&&name.length<=180?
   {status:'verified',source,detail:'Bande originale explicite, titre et année de l’œuvre concordants',fill:{screenCredit:{title:name.trim(),tag,year,album,poster,source}}}:null;
  const remember=result=>{if(soundtrackCache.size>=500)soundtrackCache.delete(soundtrackCache.keys().next().value);soundtrackCache.set(key,{result,until:Date.now()+(result.status==='temporary-error'?300000:86400000)});return result;};
  // Keep the album as part of the proof even for several recordings sharing the same lookup.
  const adapt=result=>result.fill?.screenCredit?{...result,fill:{screenCredit:{...result.fill.screenCredit,album}}}:result;
  if(cachedResult?.until>Date.now())return adapt(cachedResult.result);
  if(token)try{
   const apiKey=/^[a-f0-9]{32}$/i.test(token),params=new URLSearchParams({language:'fr-FR',include_adult:'false',query:title,[type==='movie'?'year':'first_air_date_year']:String(year)});
   if(apiKey)params.set('api_key',token);
   const r=await fetchJSON('https://api.themoviedb.org/3/search/'+type+'?'+params,apiKey?{}:{Authorization:'Bearer '+token});
   const rows=(r.results||[]).filter(row=>Number.isSafeInteger(row.id)&&exact(row.title,row.original_title,row.name,row.original_name)&&sameDate(row.release_date||row.first_air_date));
   const one=Number(r.total_pages)===1&&unique([...new Map(rows.map(row=>[row.id,row])).values()]);
   const result=one&&verified(one.title||one.name,formatTMDVCandidate(one),'TMDB');
   if(result)return remember(result);
   if(rows.length>1||Number(r.total_pages)>1)return remember({status:'review',source:'TMDB',detail:'Plusieurs adaptations possibles : confirmation requise'});
  }catch(e){errors.push('TMDB : '+e.message);}
  if(tag==='series')try{
   const r=await fetchJSON('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title));
   const rows=(Array.isArray(r)?r:[]).map(row=>row.show).filter(row=>row&&Number.isSafeInteger(row.id)&&exact(row.name)&&sameDate(row.premiered));
   const one=unique([...new Map(rows.map(row=>[row.id,row])).values()]);
   const result=one&&verified(one.name,formatTVCandidate(one),'TVmaze');
   if(result)return remember(result);
   if(rows.length>1)return remember({status:'review',source:'TVmaze',detail:'Plusieurs séries possibles : confirmation requise'});
  }catch(e){errors.push('TVmaze : '+e.message);}
  if(omdbKey)try{
   const params=new URLSearchParams({apikey:omdbKey,type:tag==='films'?'movie':'series',s:title,y:String(year)});
   const r=await fetchJSON('https://www.omdbapi.com/?'+params);
   if(r.Response==='False'&&!/not found|too many results/i.test(r.Error||''))throw Error('Clé ou quota OMDb à vérifier');
   const rows=(r.Search||[]).filter(row=>row.Type===(tag==='films'?'movie':'series')&&/^tt\d{7,10}$/.test(row.imdbID||'')&&exact(row.Title)&&sameDate(row.Year));
   const one=Number(r.totalResults)<=10&&unique([...new Map(rows.map(row=>[row.imdbID,row])).values()]);
   const poster=one&&normalizePoster({url:one.Poster,source:'OMDb · '+clean(one.Title),reference:'https://www.imdb.com/title/'+one.imdbID+'/',year});
   const result=one&&verified(one.Title,poster,'OMDb');
   if(result)return remember(result);
  }catch{errors.push('OMDb : service indisponible ou clé/quota à vérifier');}
  return remember(errors.length?{status:'temporary-error',source:'Affiches cinéma / TV',detail:errors.join(' · ').slice(0,240),retryAt:Date.now()+300000}:{status:'review',source:'Affiches cinéma / TV',detail:'Bande originale détectée ; film ou série et affiche non confirmés (TMDB / OMDb si disponibles)'});
 }
 async function status(works){const s=await state();restoreEquivalents(s,works);return {works,posters:s.posters,attempts:s.attempts,busy};}
 async function refresh(works,offset,token='',force=false){
  if(busy)throw Error('Une recherche d’affiches est déjà en cours.');
  if(!Number.isSafeInteger(offset)||offset<0||offset>works.length||typeof token!=='string'||token.length>512||/[\r\n]/.test(token))throw Error('Paramètres invalides.');
  busy=true;
  try{
   const s=await state(),batch=works.slice(offset,offset+3),hasTMDB=Boolean(currentToken(token)),hasOMDb=Boolean(currentOMDb());restoreEquivalents(s,works);
   for(const work of batch){
    const prev=s.attempts[work.key];
    const retryForTMDB=hasTMDB&&prev&&!prev.withTMDB&&(prev.status==='missing'||prev.status==='review');
    const retryForOMDb=hasOMDb&&prev&&!prev.withOMDb&&['missing','review','temporary'].includes(prev.status);
    if(s.posters[work.key]||(!force&&!retryForTMDB&&!retryForOMDb&&(prev?.status==='missing'||prev?.retryAt>Date.now())))continue;
    const errors=[],proposals=[];let poster=null;
    for(const [name,fn] of [['TMDB',()=>tmdb(work,token)],['TVmaze',()=>tv(work)],['Wikimedia',()=>commons(work)],['OMDb',()=>omdb(work)]]){
     try{const res=await fn();if(res?.poster){poster=res.poster;break;}if(res?.candidates?.length)proposals.push(...res.candidates);}catch(e){errors.push(name+' : '+e.message);}
    }
    if(poster){s.posters[work.key]=poster;delete s.attempts[work.key];restoreEquivalents(s,works);}
    else{
     const list=dedupeCandidates(proposals);
     if(list.length)s.attempts[work.key]={status:'review',withTMDB:hasTMDB,withOMDb:hasOMDb,retryAt:0,candidates:list,message:list.length>1?list.length+' affiches possibles : choix manuel requis.':'Affiche proche trouvée : validation manuelle requise.'};
     else s.attempts[work.key]={status:errors.length?'temporary':'missing',withTMDB:hasTMDB,withOMDb:hasOMDb,retryAt:errors.length?Date.now()+3600000:0,message:errors.length?errors.join(' · ').slice(0,250):(hasTMDB||hasOMDb?'Aucune correspondance unique avec affiche vérifiée.':'Aucune affiche libre trouvée (configurez TMDB ou OMDb pour les films et séries).')};
    }
   }
   await save(s);return {...await status(works),next:offset+batch.length,busy:false};
  }finally{busy=false;}
 }
 return {status,refresh,identifySoundtrack};
}
