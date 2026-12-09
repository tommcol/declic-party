import {cleanScreenWorkTitle,screenWorkKey} from './screen-titles.js';
// Artwork registry: exact works, never a record sleeve presented as a film poster.
export const LEGACY_POSTERS=Object.freeze({
 labelleetleclochard:{url:'https://www.originalfilmart.com/cdn/shop/products/lady_and_the_tramp_1955_linen_original_film_art_1800x.jpg?v=1551891263',source:'Original Film Art · affiche originale de 1955'},
 toystory:{url:'https://printedoriginals.com/cdn/shop/files/toys4_1fd96847-52f2-4d65-b68c-b32190c03718_1024x1024%402x.jpg?v=1686942919',source:'Printed Originals · affiche de 1995'}
});
export const posterTitle=cleanScreenWorkTitle;
export const posterKey=screenWorkKey;
const verifiedFilmYears=Object.assign({aladdin:1992,leroilion:1994,labelleetlabete:1991,lapetitesirene:1989,lareinedesneiges:2013,lareinedesneiges2:2019,coco:2017,encanto:2021,vaiana:2016,raiponce:2010,cendrillon:1950,lelivredelajungle:1967,peterpan:1953,mulan:1998,tarzan:1999,pocahontas:1995,blancheneigeetlesseptnains:1937,lesaristochats:1970,les101dalmatiens:1961,lesindestructibles:2004,ratatouille:2007,toystory:1995,toystory2:1999,lahaut:2009,lebuslesbleusengreve:2026,titanic:1997,retourverslefutur:1985,pulpfiction:1994,dirtydancing:1987,flashdance:1983,footloose:1984,grease:1978,topgun:1986,topgunmaverick:2022,bodyguard:1992,sosfantomes:1984,shrek:2001,rocky:1976,rockyiii:1982,rocky3:1982,mammamia:2008,leschoristes:2004,ledinerdecons:1998,asterixetobelixmissioncleopatre:2002,lefabuleuxdestindameliepoulain:2001,laboum:1980,laboum2:1982,lesbronzésfontduski:1979,lesbronzesfontduski:1979},{armageddon:1998,peaudane:1970,gladiator:2000,help:1965,hercule:1997,highlander:1986,labamba:1987,labelleauboisdormant:1959,lacitedelapeur:1994,leparrain:1972,marchealombre:1984,mourirdaimer:1971,pinocchio:1940,robindesbois:1973,supermariobroslefilm:2023,superman:1978,yellowsubmarine:1968,starwarslempirecontreattaque:1980,lempirecontreattaque:1980},{astarisborn:2018,laffairethomascrown:1968,lebossudenotredame:1996,piratesdescaraibes:2003,taxi:1998});
const verifiedTVYears=Object.assign({oliveettom:1983,jeanneetserge:1984,nickylarson:1987,leschevaliersduzodiaque:1986,albator78:1978,lesentrechats:1984,denverledernierdinosaure:1988,superbaloo:1990,mystermask:1991,labandeapicsou:1987,ticettaclesrangersdurisque:1989,lespierrafeu:1960,lesrazmoket:1991,sailormoon:1992,aladdinserieanimee:1994,lesaventuresdetintin:1991,lenferdudevoir:1987,lenferdudevoirtourofduty:1987},{ '13reasonswhy':2017,candy:1976,cobra:1982,charmed:1998,dallas:1978,digimon:1999,inspecteurgadget:1983,undostres:2002,macgyver:1985,magnum:1980,lafamilleaddams:1964,nordetsud:1985,mayalabeille:1975,pawpatrollapatpatrouille:2013,ranma12:1989,scoobydoo:1969,tomsawyer:1980,tortuesninja:1987,embrassemoilucile:1983},{heidi:1974,ungarsunefille:1999});
export function workReleaseYear(work){const key=posterKey(work),canonical=POSTER_EQUIVALENTS[key]||key;return verifiedTVYears[key]||verifiedFilmYears[key]||verifiedTVYears[canonical]||verifiedFilmYears[canonical]||lookupWorkPoster(work)?.year||null;}
// Same work, different catalogue spelling; do not merge remakes or films with series.
export const POSTER_EQUIVALENTS=Object.freeze({
 rocky3:'rockyiii',questionpourunchampion:'questionspourunchampion',
 vaianalalegendeduboutdumonde:'vaiana',pocahontas:'pocahontasunelegendeindienne',
 encantolafantastiquefamillemadrigal:'encanto',starwarslempirecontreattaque:'lempirecontreattaque'
});
export function equivalentPoster(rows,key){
 const canonical=POSTER_EQUIVALENTS[key]||key;
 for(const k of [canonical,key,...Object.keys(POSTER_EQUIVALENTS).filter(k=>POSTER_EQUIVALENTS[k]===canonical)]){
  if(Object.hasOwn(rows,k)&&normalizePoster(rows[k]))return rows[k];
 }
 return undefined;
}
export function validPosterURL(value){
 if(typeof value!=='string'||value.length>500)return false;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return false;
  return (['www.originalfilmart.com','printedoriginals.com'].includes(u.hostname)&&u.pathname.startsWith('/cdn/shop/'))||
   (u.hostname==='static.tvmaze.com'&&/^\/uploads\/images\/(?:original_untouched|medium_portrait)\/\d+\/\d+\.jpg$/i.test(u.pathname))||
   (u.hostname==='image.tmdb.org'&&/^\/t\/p\/w(?:342|500)\/[A-Za-z0-9_-]+\.(?:jpg|png|webp)$/i.test(u.pathname))||
   (u.hostname==='upload.wikimedia.org'&&u.pathname.startsWith('/wikipedia/commons/'));
 }catch{return false;}
}
export function normalizePoster(value){
 return validPosterURL(value?.url)&&typeof value.source==='string'&&value.source.trim()&&value.source.length<=150?
 {url:value.url,source:value.source,...(Number.isInteger(value.year)&&value.year>=1900&&value.year<=2100?{year:value.year}:{}),...(typeof value.reference==='string'&&/^https:\/\//.test(value.reference)?{reference:value.reference.slice(0,500)}:{})}:null;
}
let registry={...LEGACY_POSTERS};
export function setWorkPosters(rows){
 registry={...LEGACY_POSTERS};
 for(const [key,value] of Object.entries(rows||{})){const item=normalizePoster(value);if(item&&key.length<=200)registry[key]=item;}
}
export function lookupWorkPoster(work){return equivalentPoster(registry,posterKey(work));}
export function openWorkPosters(root,request,{backToHub=false}={}){
 root.innerHTML='<section class="music-library">'+(backToHub?'<button class="btn ghost" data-action="music-tool-back">← Music Studio</button>':'<button class="btn ghost" data-action="settings">← Paramètres et outils</button>')+'<h1>Affiches cinéma & télévision</h1><p>Une référence d’affiche par œuvre. Les affiches sont visibles uniquement après la réponse. Les recherches suivantes reprennent les œuvres manquantes sans effacer les résultats conservés.</p><p>Recherche sans clé : TVmaze et Wikimedia Commons. Pour compléter les films récents, une clé TMDB gratuite pour un usage non commercial est facultative.</p><label>Clé API ou jeton de lecture TMDB (facultatif)<input type="password" data-poster-token autocomplete="off"></label><p class="mini">La clé n’est pas enregistrée. <a href="https://developer.themoviedb.org/docs/faq" target="_blank" rel="noopener">Conditions et accès TMDB</a>.</p><div class="row"><button class="btn primary" data-poster-run>Récupérer toutes les affiches</button><button class="btn ghost" data-poster-stop disabled>Mettre en pause</button><button class="btn ghost" data-poster-export disabled>Exporter le rapport</button></div><p data-poster-status role="status">Inventaire…</p><progress data-poster-progress max="1" value="0" style="width:100%"></progress><label><input type="checkbox" data-poster-missing> Afficher uniquement les œuvres sans affiche</label><div data-poster-list class="work-poster-list"></div><p class="mini">Données de TVmaze (CC BY-SA) : <a href="https://www.tvmaze.com/api" target="_blank" rel="noopener">source</a>. Les visuels Wikimedia conservent leurs crédits. This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>';
 const el=s=>root.querySelector(s);let report=null,running=false,stop=false;
 function draw(){
  if(!root.isConnected||!report)return;
  const {works,posters,attempts}=report;
  const count=works.filter(w=>posters[w.key]).length;
  el('[data-poster-status]').textContent=count+' / '+works.length+' œuvres illustrées · '+(works.length-count)+' à compléter';
  el('[data-poster-export]').disabled=false;
  el('[data-poster-run]').disabled=running;el('[data-poster-stop]').disabled=!running;
  const list=el('[data-poster-list]');list.replaceChildren();
  for(const w of works){
   const poster=posters[w.key];if(poster&&el('[data-poster-missing]').checked)continue;
   const article=document.createElement('article');
   if(poster){const img=document.createElement('img');img.src=poster.url;img.alt='Visuel de '+posterTitle(w.title);img.loading='lazy';img.onerror=()=>{img.hidden=true;const warning=document.createElement('small');warning.textContent='Image inaccessible — référence conservée';article.prepend(warning);};article.append(img);}
   const h=document.createElement('strong');h.textContent=posterTitle(w.title);article.append(h);
   const p=document.createElement('small');p.textContent=poster?poster.source:attempts[w.key]?.message||'À rechercher';article.append(p);
   if(poster?.reference){const a=document.createElement('a');a.textContent='Source';a.href=poster.reference;a.target='_blank';a.rel='noopener noreferrer';article.append(a);}
   list.append(article);
  }
  setWorkPosters(posters);
 }
 async function refresh(){report=await request('/api/library/work-posters');draw();}
 el('[data-poster-missing]').addEventListener('change',draw);
 el('[data-poster-stop]').onclick=()=>{stop=true;};
 el('[data-poster-run]').onclick=async()=>{
  if(running)return;running=true;stop=false;draw();
  const token=el('[data-poster-token]').value.trim();
  try{
   for(let offset=0;!stop&&root.isConnected&&offset<report.works.length;){
    const result=await request('/api/library/work-posters','POST',{offset,token});
    report=result;offset=result.next;
    if(!root.isConnected)return;
    el('[data-poster-progress]').max=report.works.length||1;el('[data-poster-progress]').value=offset;draw();
   }
  }catch(e){if(root.isConnected)el('[data-poster-status]').textContent='Recherche interrompue : '+e.message;}
  finally{running=false;if(root.isConnected){el('[data-poster-run]').disabled=false;el('[data-poster-stop]').disabled=true;}}
 };
 el('[data-poster-export]').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='declic-affiches-cinema-tv.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 el('[data-poster-run]').disabled=true;refresh().catch(e=>{if(root.isConnected)el('[data-poster-status]').textContent=e.message;});
}
