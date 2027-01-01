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
   (u.hostname==='m.media-amazon.com'&&/^\/images\/M\/[A-Za-z0-9._%@=+-]+\.jpg$/i.test(u.pathname))||
   (u.hostname==='upload.wikimedia.org'&&u.pathname.startsWith('/wikipedia/commons/'));
 }catch{return false;}
}
export function normalizePoster(value){
 return validPosterURL(value?.url)&&typeof value.source==='string'&&value.source.trim()&&value.source.length<=150?
 {url:value.url,source:value.source,...(typeof value.frenchTitle==='string'&&value.frenchTitle.trim()&&value.frenchTitle.length<=300?{frenchTitle:value.frenchTitle.trim()}:{}),...(Number.isInteger(value.year)&&value.year>=1900&&value.year<=2100?{year:value.year}:{}),...(typeof value.reference==='string'&&/^https:\/\//.test(value.reference)?{reference:value.reference.slice(0,500)}:{})}:null;
}
let registry={...LEGACY_POSTERS};
export function setWorkPosters(rows){
 registry={...LEGACY_POSTERS};
 for(const [key,value] of Object.entries(rows||{})){const item=normalizePoster(value);if(item&&key.length<=200)registry[key]=item;}
}
export function lookupWorkPoster(work){return equivalentPoster(registry,posterKey(work));}
