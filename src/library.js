import {CURATED_COVER_PAIRS} from '../public/music-cover-pairs.js';
import {livePlaylists,versionLabels,inferVersion,classifyLive,compositionCandidate,distinctRecording} from '../public/music-versions.js';
import {parseSmartRules,smartMatches,smartTrackValues,smartDistribution} from './music-smart.js';
import {verificationFields,currentVerification,verificationIdentityKey,planVerification,shouldVerify,recordResult} from './music-verification.js';
import {enrichmentProposal} from './deezer-enrichment.js';
import {cardArtworkUrl} from './music-card-artwork.js';
import { DurableObject } from "cloudflare:workers";
import { LIBRARY_ARTISTS, LIBRARY_MASTER } from './library-master.js';

import {LIBRARY_CORRECTED_TRACKS,LIBRARY_ADDED_TRACKS,LIBRARY_ADDED_ARTISTS,LIBRARY_UNCONFIRMED_WORKS,LIBRARY_VERIFIED_COVERS} from './library-corrections.js';
import {screenWorkByRecording,SCREEN_WORKS,DISNEY_FILM_RECORDINGS,disneyAlbumCredit} from './library-screen-works.js';
import {classifyMusicRecord,buildArtistGenreIndex,classifyGenreLabels} from './music-classification.js';
import {cleanScreenWorkTitle,screenWorkKey} from '../public/screen-titles.js';

const catalogueArtists=[...LIBRARY_ARTISTS,...LIBRARY_ADDED_ARTISTS];
// Only use a soundtrack explicitly naming a unique, curated film or series.
const soundtrackWorks=new Map();
for(const [work,tags,source] of SCREEN_WORKS){
 if(!tags.some(t=>['films','series','disney','cartoons'].includes(t)))continue;
 const key=screenWorkKey(work),prior=soundtrackWorks.get(key);
 soundtrackWorks.set(key,prior===null||prior&&prior.work!==work?null:{work,tags,source});
}
function screenCreditRejected(song){
 const key=song.artist+'|'+song.title,corrected=correctionsByRecording.get(key);
 return unconfirmedWorkKeys.has(key)||Boolean(corrected&&!corrected[1]);
}
export function importedScreenCredit(song){
 // An editorial rejection must survive imports and subsequent metadata completion.
 if(screenCreditRejected(song))return null;
 const direct=screenWorkByRecording.get(song.artist+'|'+song.title)||disneyAlbumCredit(song.album,song.albumLabel);
 if(direct)return direct;
 const match=String(song.album||'').match(/^(.+?)\s*(?:[-–—:(]|\[)\s*(?:original (?:motion picture |television |film )?soundtrack|bande originale (?:du film|de la série)|ost)\s*[)\]]?$/iu);
 return match?soundtrackWorks.get(screenWorkKey(match[1]))||null:null;
}
// A soundtrack title is evidence, not proof of a particular adaptation.
export function soundtrackSuggestion(item){
 if(item.work||item.workUnconfirmed||screenCreditRejected(item)||item.protectedFields?.some(f=>f==='work'||f==='screenTags'))return null;
 const album=String(item.album||'').trim();
 const m=album.match(/^(.+?)\s*(?:[-–—:(]|\[)\s*(original (?:motion picture |television |film |tv |series )?soundtrack|bande originale (?:du film|de la série)|ost|soundtrack)\s*[)\]]?$/iu);
 if(!m)return null;
 const title=m[1].trim(),marker=m[2].toLowerCase();
 if(title.length<2||title.length>180||!screenWorkKey(title))return null;
 const tag=/motion picture |film|du film/.test(marker)?'films':/television |tv |series |de la série/.test(marker)?'series':null;
 const year=Number.isInteger(item.releaseYear)&&item.releaseYear>=1900&&item.releaseYear<=2100?item.releaseYear:null;
 return {title,tag,year,album};
}
// Apply verified credits identically after either import or metadata verification.
export function withImportedScreenCredit(item){
 if(item.work||item.workUnconfirmed||item.protectedFields?.some(f=>f==='work'||f==='screenTags'))return item;
 const credit=importedScreenCredit(item);
 return credit?{...item,work:credit.work,workSource:credit.source,workUnconfirmed:false,playlists:[...new Set([...item.playlists,...credit.tags])],search:normalizeLibraryText(item.title+' '+item.artist+' '+credit.work)}:item;
}
const screenPlaylistTags=new Set(['films','series','cartoons','tv','shows','disney','ads']);

const librarySources = {
 fr20261106: 'Official Charts / SNEP, 6–12 novembre 2026',
 cherie: 'Chérie FM, titres diffusés',
 fun2021: 'Fun Radio, titres les plus diffusés en 2021',
 fortboyard: 'Le Monde, portrait de Paul Koulak (2021)'
};

const groups = [
 ['decades','Décennies & années','📀',[]],
 ['genres','Genres musicaux','🎧',[
  ['disco','Disco & Funk','🪩'],['rapus','Rap US & R&B','🎤'],['rapfr','Rap français','🎙️'],
  ['rock','Rock & Hard Rock','🎸'],['pop','Pop','🌍'],['dance','Dance & Électro','⚡'],['var','Variété française','🎶'],
  ['reggae','Reggae','🎵'],['world','Musiques du monde','🌎'],['instrumental','Musiques instrumentales','🎼']
 ]],
 ['screen','Cinéma & Télévision','🎬',[
  ['cartoons','Dessins animés','✏️'],['films','Films','🎬'],['series','Séries TV','📺'],['tv','Génériques TV','🎵'],
  ['shows','Émissions cultes','🎥'],['disney','Disney & Pixar','✨'],['ads','Publicités','📣']
 ]],
 ['party','Ambiance & Fête','🎉',[
  ['karaoke','Karaokés incontournables','🎤'],['party','Tubes de soirée','🪩'],['summer','Tubes de l’été','☀️']
 ]],
 ['themes','Thèmes originaux','🎛️',[
  ...livePlaylists,['duos','Duos célèbres','🎙️'],['covers','Reprises & Covers','🔁'],['forgotten','Hits oubliés','📻']
 ]],
 ['hits','Grands succès','⭐',[
  ['fr','Hits français','🇫🇷'],['intl','Hits internationaux','🌍'],['alltime','Tubes de tous les temps','🏆'],['mix','Toutes les musiques','🔀']
 ]],
 ['artists','Artistes','🎤',catalogueArtists]
];

const firstDisplayedYear=1960;
const decadeId=decade=>decade<2020?String(decade):'decade-'+decade;

export function libraryGroups(year = new Date().getUTCFullYear()) {
 return groups.map(([id,name,icon,entries])=>{
  const playlists=entries.map(([id,name,icon])=>({id,name,icon}));
  if(id==='decades'){
   for(let decade=firstDisplayedYear;decade<=year;decade+=10){
    playlists.push({id:decadeId(decade),name:'Années '+decade,icon:'📀'});
   }
   for(let current=firstDisplayedYear;current<=year;current++){
    playlists.push({id:'year-'+current,name:String(current),icon:'📀'});
   }
  }
  return {id,name,icon,playlists};
 });
}

const normalizeLibraryText = value => value.normalize('NFKD')
 .replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();


// Editorial aliases only: keep historical IDs and saved audio intact.
// Distinct recordings, covers and translations are not merged by title alone.
const recordingKey=(title,artist)=>normalizeLibraryText(artist)+'|'+normalizeLibraryText(title);
const editorialAliasGroups=[
 [['Libérée, délivrée','Anaïs Delva'],['Libérée, délivrée','Anaïs Delva (VF)']],
 [['Le Bleu lumière','Cerise Calixte'],['Le Bleu lumière (Vaiana)','Cerise Calixte'],['Le Bleu lumière','Cerise Calixte (VF)']],
 [['Je voudrais un bonhomme de neige','Emmylou Homs'],['Je voudrais un bonhomme de neige','Emmylou Homs (VF)']],
 [['Ne parlons pas de Bruno','Distribution Encanto'],['Ne parlons pas de Bruno','VF Encanto']],
 [['A Star Is Born (Shallow)','Lady Gaga & Bradley Cooper'],['Shallow','Lady Gaga & Bradley Cooper']],
 [["L'Air du vent",'Laura Mayne'],["L'Air du vent",'Laura Mayne (VF)']],
 [["Take My Breath Away","Berlin"],["Top Gun (Take My Breath Away)","Berlin"]],
 [["Gonna Fly Now","Bill Conti"],["Rocky (Gonna Fly Now)","Bill Conti"]],
 [["You Never Can Tell","Chuck Berry"],["Pulp Fiction (You Never Can Tell)","Chuck Berry"]],
 [["Your Eyes","Cook da Books"],["La Boum 2 (Your Eyes)","Cook da Books"]],
 [["Axel F","Harold Faltermeyer"],["Le Flic de Beverly Hills (Axel F)","Harold Faltermeyer"]],
 [["The Power of Love","Huey Lewis and the News"],["Retour vers le futur (The Power of Love)","Huey Lewis and the News"]],
 [["Miami Vice Theme","Jan Hammer"],["Deux flics à Miami (Miami Vice Theme)","Jan Hammer"]],
 [["I'm Always Here","Jimi Jamison"],["Alerte à Malibu (I'm Always Here)","Jimi Jamison"]],
 [["Summer Nights","John Travolta & Olivia Newton-John"],["Grease (Summer Nights)","John Travolta & Olivia Newton-John"]],
 [["You’re the One That I Want","John Travolta & Olivia Newton-John"],["Grease (You're the One That I Want)","John Travolta & Olivia Newton-John"]],
 [["The Imperial March","John Williams"],["The Imperial March (Darth Vader's Theme)","John Williams"]],
 [["Running Up That Hill","Kate Bush"],["Running Up That Hill (A Deal with God)","Kate Bush"]],
 [["Danger Zone","Kenny Loggins"],["Top Gun (Danger Zone)","Kenny Loggins"]],
 [["Stranger Things","Kyle Dixon & Michael Stein"],["Stranger Things (Main Theme)","Kyle Dixon & Michael Stein"]],
 [["Teardrop","Massive Attack"],["Dr House (Teardrop)","Massive Attack"]],
 [["Fort Boyard","Paul Koulak"],["Fort Boyard (Générique)","Paul Koulak"]],
 [["Reality","Richard Sanderson"],["La Boum (Reality)","Richard Sanderson"]],
 [["Oh Pretty Woman","Roy Orbison"],["Pretty Woman (Oh, Pretty Woman)","Roy Orbison"]],
 [["Eye of the Tiger","Survivor"],["Rocky (Eye of the Tiger)","Survivor"]],
 [["I’ll Be There for You","The Rembrandts"],["Friends (I'll Be There for You)","The Rembrandts"]],
 [["Comptine d'un autre été","Yann Tiersen"],["Le Fabuleux Destin d'Amélie Poulain (Comptine d'un autre été)","Yann Tiersen"]],
 [["Ce rêve bleu","Paolo Domingo & Karine Costa"],["Ce rêve bleu","Karine Costa & Paolo Domingo (VF)"]],
 [["C'est la fête","Daniel Beretta"],["C'est la fête","VF La Belle et la Bête"]],
 [["Histoire éternelle","Lucie Dolène"],["Histoire éternelle","VF La Belle et la Bête"]],
 [["Il en faut peu pour être heureux","Jean Stout & Pascal Bressy"],["Il en faut peu pour être heureux","Mowgli & Baloo (VF)"]],
 [["Je suis ton meilleur ami","Richard Darbois"],["Je suis ton meilleur ami","VF Aladdin"]],
 [["Je voudrais déjà être roi","Dimitri Rougeul & Michel Elias"],["Je voudrais déjà être roi","VF Le Roi Lion"]],
 [["Hakuna Matata","Jean-Philippe Puymartin, Michel Elias & Emmanuel Curtil"],["Hakuna Matata","VF Le Roi Lion"]],
 [["Jeanne et Serge","Claude Lombard"],["Jeanne et Serge","Générique VF"]],
 [["Pokémon (Attrapez-les tous)","Jean-Marc Anthony Kabeya"],["Pokémon (Attrapez-les tous)","Pokémon FR"]],
 [["Premiers baisers","Emmanuelle Mottaz"],["Premiers Baisers","Emmanuelle"]],
 [["Dragon Ball Z","Ariane"],["Dragon Ball Z","Ariane Gil (Club Dorothée)"]],
 [["Un poco loco","Andrea Santamaria & Ary Abittan"],["Un Poco Loco","Andrea Santamaria & Damien Ferrette"]],
 [["Denver, le dernier dinosaure","Générique VF"],["Denver, le dernier dinosaure","Bernard Lorne"]],
 [["Gangsta’s Paradise","Coolio feat. L.V."],["Gangsta's Paradise","Coolio"]],
 [["Bibbidi-Bobbidi-Boo","La Bonne Fée"],["Bibbidi-Bobbidi-Boo","VF Cendrillon"]],
 [["Être un homme comme vous","José Germain & Jean Stout"],["Être un homme comme vous","Le Roi Louie & Baloo (VF)"]],
 [["L'Amour brille sous les étoiles","Emmanuel Curtil & Maïdi Roth"],["L'Amour brille sous les étoiles","VF Le Roi Lion"]],
 [["Tout le monde veut devenir un cat","José Germain"],["Tout le monde veut devenir un cat","VF Les Aristochats"]],
 [["Un jour mon prince viendra","Lucienne Dugard"],["Un jour mon prince viendra","VF Blanche-Neige"]],
 [["Inspecteur Gadget","Jacques Cardona"],["Inspecteur Gadget","Générique VF"]]
].map(group=>group.map(([title,artist])=>recordingKey(title,artist)));
// Verified translated song pairs. Remove only screen categories, never the VO recording.
// Original-language songs with no confirmed replacement remain untouched.
const frenchScreenPairs=[
 ['Libérée, délivrée','Anaïs Delva',[['Let It Go','Idina Menzel'],['Let It Go','Demi Lovato']]],
 ['Je voudrais un bonhomme de neige','Emmylou Homs',[['Do You Want to Build a Snowman?','Kristen Bell, Agatha Lee Monn & Katie Lopez']]],
 ['En été','Dany Boon',[['In Summer','Josh Gad']]],
 ['Le Bleu lumière','Cerise Calixte',[["How Far I'll Go","Auli'i Cravalho"],["How Far I'll Go",'Alessia Cara']]],
 ['Pour les hommes','Anthony Kavanagh',[["You're Welcome",'Dwayne Johnson']]],
 ['Ne parlons pas de Bruno','Distribution Encanto',[["We Don't Talk About Bruno",'Carolina Gaitán & cast']]],
 ['Dans un autre monde','Charlotte Hervieux',[['Into the Unknown','Idina Menzel & AURORA'],['Into the Unknown','Panic! at the Disco']]],
 ["L'Air du vent",'Laura Mayne',[['Colors of the Wind','Judy Kuhn'],['Colors of the Wind','Vanessa Williams']]],
 ['Au détour de la rivière','Laura Mayne',[['Just Around the Riverbend','Judy Kuhn']]],
 ["Sous l'océan",'Henri Salvador',[['Under the Sea','Samuel E. Wright']]],
 ['Partir là-bas','Claire Guyot',[['Part of Your World','Jodi Benson']]],
 ['Embrasse-la','Henri Salvador',[['Kiss the Girl','Samuel E. Wright']]],
 ["C'est la fête",'Daniel Beretta',[['Be Our Guest','Angela Lansbury']]],
 ['Histoire éternelle','Lucie Dolène',[['Beauty and the Beast','Angela Lansbury']]],
 ['Hakuna Matata','Jean-Philippe Puymartin, Michel Elias & Emmanuel Curtil',[['Hakuna Matata','Nathan Lane & Ernie Sabella']]],
 ['Je voudrais déjà être roi','Dimitri Rougeul & Michel Elias',[["I Just Can't Wait to Be King",'Jason Weaver']]],
 ["L'Amour brille sous les étoiles",'Emmanuel Curtil & Maïdi Roth',[['Can You Feel the Love Tonight','Joseph Williams & Sally Dworsky']]],
 ["Ce rêve bleu","Paolo Domingo & Karine Costa",[["A Whole New World","Brad Kane & Lea Salonga"],["A Whole New World","Peabo Bryson & Regina Belle"]]],
 ["Je suis ton meilleur ami","Richard Darbois",[["Friend Like Me","Robin Williams"]]],
 ["Prince Ali","Richard Darbois",[["Prince Ali","Robin Williams"]]],
 ["Il en faut peu pour être heureux","Jean Stout & Pascal Bressy",[["The Bare Necessities","Phil Harris"],["The Bare Necessities","Phil Harris & Bruce Reitherman"]]],
 ["Un jour mon prince viendra","Lucienne Dugard",[["Some Day My Prince Will Come","Adriana Caselotti"]]],
 ["Un poco loco","Andrea Santamaria & Ary Abittan",[["Un Poco Loco","Anthony Gonzalez & Gael García Bernal"]]],
 ["Supercalifragilisticexpialidocious","Éliane Thibault & Michel Roux",[["Supercalifragilisticexpialidocious","Julie Andrews & Dick Van Dyke"]]],
 ["Dragon Ball Z","Ariane",[["Dragon Ball Z (Cha-La Head-Cha-La)","Hironobu Kageyama"]]],
 ["Réflexion","Marie Galey",[["Reflection","Lea Salonga"]]],
 ["Comme un homme","Patrick Fiori",[["I'll Make a Man Out of You","Donny Osmond"]]],
 ["Le Monde qui est le mien","Emmanuel Dahl",[["Go the Distance","Roger Bart"]]],
 ["De zéro en héros","Les Muses",[["Zero to Hero","Lillias White"]]],
 ["Cheminée cheminée","Michel Roux",[["Chim Chim Cher-ee","Dick Van Dyke"],["Chim Chim Cher-ee","Dick Van Dyke & Julie Andrews"]]],
 ["Un morceau de sucre","Éliane Thibault",[["A Spoonful of Sugar","Julie Andrews"]]],
 ["Tendre Rêve","Paulette Rollin",[["A Dream Is a Wish Your Heart Makes","Ilene Woods"]]],
 ["Bibbidi-Bobbidi-Boo","La Bonne Fée",[["Bibbidi-Bobbidi-Boo","Verna Felton"]]],
 ["Être un homme comme vous","José Germain & Jean Stout",[["I Wan’na Be Like You","Louis Prima & Phil Harris"]]],
 ["Aie confiance","Roger Carel",[["Trust in Me","Sterling Holloway"]]],
 ["Tout le monde veut devenir un cat","José Germain",[["Everybody Wants to Be a Cat","Scatman Crothers"]]],
 ["Des gammes et des arpèges","Les Aristochats",[["Scales and Arpeggios","Robie Lester"]]],
 ["Soyez prêtes","Jean Piat",[["Be Prepared","Jeremy Irons"]]]
].map(([title,artist,rows])=>[recordingKey(title,artist),rows.map(([t,a])=>recordingKey(t,a))]);
// Preferred credited French television/film recordings; other credits are not proven identical.
const screenCreditPreferences=[[["Capitaine Flam","Richard Simon"],[["Capitaine Flam","Jean-Jacques Debout"],["Capitaine Flam","Richard Clayderman & Jean-Jacques Debout"],["Capitaine Flam","Sébastien Parmi"]]],[["Ulysse 31","Lionel Leroy"],[["Ulysse 31","Denis Duran"]]],[["L'Histoire de la vie","Debbie Davis"],[["L'Histoire de la vie","Michel Barouille (VF)"]]],[["Les Mystérieuses Cités d'Or","Jacques Cardona"],[["Les Mystérieuses Cités d'or","Jacques Cardona & Leslie Mann"],["Les Mystérieuses Cités d'or","Noam Kaniel"],["Les Mystérieuses Cités d'or","Sabine & Jacques Cardona"]]]].map(([preferred,others])=>[recordingKey(...preferred),others.map(row=>recordingKey(...row))]);
// Verified editorial credit corrections keep the old IDs; prior automatic audio must be checked against the new credit.
const editorialCreditFixes=new Map([["Un poco loco","Andrea Santamaria & Ary Abittan","Un Poco Loco","Andrea Santamaria & Damien Ferrette","https://www.mediatheques.strasbourg.eu/doc/IGUANA_2/962259/coco-bande-originale-francaise-du-film"],["Denver, le dernier dinosaure","Générique VF","Denver, le dernier dinosaure","Bernard Lorne","https://bibliotheques.agglopolys.fr/EXPLOITATION/Default/doc/AGLO/500549"]].map(([oldTitle,oldArtist,title,artist,source])=>[recordingKey(oldTitle,oldArtist),{title,artist,source}]));
// Compare stable provider identifiers and recording codes before display names.
const validRecordingIsrc=value=>/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/i.test(String(value||''))?String(value).toUpperCase():null;
const editorialAliasIndex=new Map(editorialAliasGroups.flatMap(group=>group.map(id=>[id,group])));
function importIdentityIndex(tracks,previews){
 const known=new Map(),providers=new Map(),codes=new Map(),soft=new Map();
 const put=(map,key,id)=>{if(!key)return;if(!map.has(key))map.set(key,new Set());map.get(key).add(id);};
 const softKey=(title,artist)=>recordingKey(title,String(artist).replace(/\s*\(VF\)\s*$/i,''));
 function add(item){
  known.set(item.id,item);
  for(const provider of [item.deezerId,previews.get(item.id)?.provider_id])if(provider)put(providers,String(provider),item.id);
  put(codes,validRecordingIsrc(item.isrc),item.id);
  put(soft,softKey(item.title,item.artist),item.id);
 }
 for(const item of tracks)add(item);
 function resolve(song,mode="compare"){
  const rawId=recordingKey(song.title,song.artist),exact=known.get(rawId);
  const providerIds=providers.get(String(song.providerId||''))||new Set();
  const codeIds=codes.get(validRecordingIsrc(song.isrc))||new Set();
  const stable=new Set([...providerIds,...codeIds]);
  const alias=editorialAliasIndex.get(rawId);
  const compatible=id=>id===rawId||Boolean(alias?.includes(id));
  // Disagreement between identifiers or different existing records is not silently merged.
  if(stable.size>1&&![...stable].every(compatible))return {id:rawId,conflict:true};
  if(exact&&stable.size&&!([...stable].every(compatible))){
   const alternative=stable.size===1&&known.get([...stable][0]);
   if(!alternative||!alternative.id.startsWith(rawId+'|dz:'))return {id:rawId,conflict:true};
  }
  let item=exact;
  if(stable.size===1)item=known.get([...stable][0]);
  else if(stable.size>1)item=[...(alias||[])].filter(id=>stable.has(id)).map(id=>known.get(id))[0]||exact;
  if(alias&&!stable.size){
   const members=alias.map(id=>known.get(id)).filter(Boolean);
   const linked=members.filter(t=>previews.get(t.id)?.provider_id||t.deezerId);
   if(linked.length>1&&song.providerId)return {id:rawId,conflict:true};
   if(linked.length===1)item=linked[0];
   else item=item||members[0];
  }
  if(!item&&(soft.get(softKey(song.title,song.artist))?.size||0)>0)return {id:rawId,conflict:true};
  if(item){
   if(song.providerId&&item.rejectedVersions?.includes(String(song.providerId)))return {id:item.id,item,conflict:true};
   const code=validRecordingIsrc(item.isrc),incoming=validRecordingIsrc(song.isrc);
   if(stable.size&&inferVersion(item)&&inferVersion(song)&&inferVersion(item)!==inferVersion(song))return {id:item.id,item,conflict:true};
   if(!stable.size&&song.providerId&&inferVersion(item)&&inferVersion(song)&&inferVersion(item)!==inferVersion(song)&&!providerIds.size&&!codeIds.size)return {id:rawId+'|dz:'+song.providerId,item:null};
   if(!stable.size&&inferVersion(song)&&inferVersion(song)!==inferVersion(item)&&!inferVersion(item)&&song.providerId&&!providerIds.size&&!codeIds.size)return {id:rawId+'|dz:'+song.providerId,item:null};
   if(!stable.size&&song.localId&&inferVersion(song)&&inferVersion(song)!==inferVersion(item))return {id:rawId,conflict:true};
   if(code&&incoming&&code!==incoming){
    if((song.distinctVersions||['live','unplugged','acoustic'].includes(inferVersion(song)))&&song.providerId&&!providerIds.size&&!codeIds.size)return {id:rawId+'|dz:'+song.providerId,item:null};
    return {id:item.id,item,conflict:true};
   }
   const existingProvider=previews.get(item.id)?.provider_id||item.deezerId;
   // Same ISRC can identify a reissue, but never overwrite an existing provider.
   if(song.providerId&&existingProvider&&String(existingProvider)!==String(song.providerId)){
    if(code&&code===incoming){
     const repair=mode==='playlist'&&!item.alternatePreviewId&&previews.get(item.id)?.status!=='manual'&&normalizeLibraryText(item.title)===normalizeLibraryText(song.title)&&normalizeLibraryText(item.artist)===normalizeLibraryText(song.artist)&&!item.hasPreview&&song.hasPreview&&!previews.get(item.id)?.provider_id&&!item.deezerAssociation&&!item.protectedFields?.includes('audio')&&!item.rejectedVersions?.includes(String(song.providerId));
     return {id:item.id,item,alreadyLinked:!repair,alternatePreview:repair};
    }
    return {id:item.id,item,conflict:true};
   }
   const manual=previews.get(item.id)?.status==='manual'||item.deezerAssociation;
   const extra=(!item.album&&song.album)||(!item.durationSeconds&&song.durationSeconds)||
    (!item.releaseYear&&song.releaseYear)||(!item.genreLabels?.length&&song.genreLabels?.length)||
    (!item.work&&importedScreenCredit(song))||(mode==='playlist'&&!item.album&&!song.album);
   const repair=mode!=="compare"&&!manual&&(!existingProvider||String(existingProvider)===String(song.providerId))&&
    (extra||(!item.isrc&&(mode==='playlist'||song.isrc)&&!item.protectedFields?.includes('isrc'))||(!item.hasPreview&&(mode==='playlist'||song.hasPreview)&&!previews.get(item.id)?.provider_id)||(!item.artwork&&song.artwork));
   return {id:item.id,item,alreadyLinked:Boolean(existingProvider)&&!repair};
  }
  return {id:rawId,item:null};
 }
 return {add,resolve};
}
// Different recorded interpretations: ignore only the weak same-work/title signal.
const knownDistinctRecordings=[[["Baby Mine","Alison Krauss"],["Baby Mine","Betty Noyes"]],[["The Good, the Bad and the Ugly","Ennio Morricone"],["The Good, the Bad and the Ugly","Hugo Montenegro"]]].map(group=>new Set(group.map(([title,artist])=>recordingKey(title,artist))));
function recordingDuplicateGroups(tracks,previews){
 const groups=new Map(),byId=new Map(tracks.map(t=>[t.id,t]));
 function put(key,id){if(!groups.has(key))groups.set(key,new Set());groups.get(key).add(id);}
 for(const track of tracks){
  for(const provider of new Set([track.deezerId,previews.get(track.id)?.provider_id].filter(Boolean)))put('deezer:'+provider,track.id);
  const isrc=validRecordingIsrc(track.isrc);if(isrc)put('isrc:'+isrc,track.id);
  const artist=normalizeLibraryText(track.artist.replace(/\s*\(VF\)\s*$/i,''));
  put('text:'+artist+'|'+normalizeLibraryText(track.title)+'|'+(inferVersion(track)||'unknown'),track.id);
  // Same title and screen work with different performers is only a review signal.
  if(track.work&&track.playlists.some(tag=>screenPlaylistTags.has(tag)))put('screen:'+screenWorkKey(track.work)+'|'+normalizeLibraryText(track.title),track.id);
 }
 return [...groups].filter(([key,ids])=>ids.size>1&&(!key.startsWith('text:')||[...ids].some((id,i,arr)=>arr.slice(i+1).some(other=>!distinctRecording(byId.get(id),byId.get(other)))))&&!(key.startsWith('screen:')&&knownDistinctRecordings.some(group=>[...ids].every(id=>group.has(id))))).map(([key,ids])=>({key,ids:[...ids]}));
}
const duplicateReason=key=>key.startsWith('deezer:')?'Même référence Deezer':key.startsWith('isrc:')?'Même code ISRC':key.startsWith('screen:')?'Même chanson et œuvre, crédits différents':'Titre et artiste similaires';
function safeRecordingGroup(members,previews,assistant){
 if(members.length<2||members.some(t=>t.confirmedCover||t.playlists.includes('covers'))||members.some((t,i)=>members.slice(i+1).some(other=>distinctRecording(t,other))))return false;
 const workKeys=new Set(members.filter(t=>t.work&&!t.workUnconfirmed).map(t=>screenWorkKey(t.work)));
 if(workKeys.size>1)return false;
 const codes=new Set(members.map(t=>validRecordingIsrc(t.isrc)).filter(Boolean));
 if(codes.size>1)return false;
 const manualProviders=new Set(members.filter(t=>previews.get(t.id)?.status==='manual').map(t=>previews.get(t.id)?.provider_id));
 if(manualProviders.size>1)return false;
 const local=members.filter(t=>t.localId&&assistant?.hasAudio(t.localId));
 if(local.length>1&&!local.every(t=>t.localId===local[0].localId||assistant?.sameAudio?.(local[0].localId,t.localId)))return false;
 return true;
}

const editablePlaylistIds=new Set(groups.filter(([id])=>!['artists','decades'].includes(id))
 .flatMap(([, , , entries])=>entries.map(([id])=>id)).filter(id=>id!=='mix'));
const manualMusicTags=new Set([...editablePlaylistIds].filter(id=>!screenPlaylistTags.has(id)&&id!=='covers'&&id!=='duos'&&!livePlaylists.some(([key])=>key===id&&key!=='live')));
const correctionsByRecording=new Map(LIBRARY_CORRECTED_TRACKS.map(([title,artist,...fields])=>[artist+'|'+title,fields]));

const unconfirmedWorkKeys=new Set(LIBRARY_UNCONFIRMED_WORKS.map(([title,artist])=>artist+'|'+title));

const verifiedCoverKeys=new Set(LIBRARY_VERIFIED_COVERS.map(([title,artist])=>artist+'|'+title));

let seedTracks;
let tracksById;
let tracksByPlaylist;
let libraryArtistGenreIndex;
export function seedLibrary() {
 if(seedTracks)return seedTracks;
 const tracks=new Map();
 for(const [title,artist,year,playlists,work,source] of LIBRARY_MASTER){
  const id=normalizeLibraryText(artist)+'|'+normalizeLibraryText(title);
  const decade=year&&decadeId(year-year%10);
  const credit=work?null:screenWorkByRecording.get(artist+'|'+title);
  const tags=playlists.filter(tag=>(!year||!/^\d{4}$/.test(tag))&&(!credit||!screenPlaylistTags.has(tag)));
  if(credit)tags.push(...credit.tags);
  if(year)tags.push(decade,'year-'+year);
  const correction=correctionsByRecording.get(artist+'|'+title);
  if(correction){
   const [correctedTags,correctedWork,correctedSource]=correction;
   const retainedTags=tags.filter(tag=>!editablePlaylistIds.has(tag));
   tracks.set(id,{id,title,artist,year:year||0,playlists:[...new Set([...retainedTags,...correctedTags])],
    work:correctedWork,source,workSource:correctedSource});
  }else{
   tracks.set(id,{id,title,artist,year:year||0,playlists:[...new Set(tags)],work:work||credit?.work||null,source,workSource:credit?.source||null});
  }
 }
 for(const [title,artist,year,playlists,work,workSource] of LIBRARY_ADDED_TRACKS){
  const id=normalizeLibraryText(artist)+'|'+normalizeLibraryText(title);
  const period=year?[decadeId(year-year%10),'year-'+year]:[];
  tracks.set(id,{id,title,artist,year:year||0,playlists:[...new Set([...playlists,...period])],work,source:null,workSource});
 }
 // Do not remove any reference; remove incorrect studio tags only (DreamWorks, Illumination, Morgan Creek).
 for(const [title,artist] of [["Can’t Stop the Feeling!","Justin Timberlake"],["Happy","Pharrell Williams"],["(Everything I Do) I Do It for You","Bryan Adams"]]){
  const item=tracks.get(normalizeLibraryText(artist)+'|'+normalizeLibraryText(title));
  if(item)item.playlists=item.playlists.filter(id=>id!=='disney');
 }
 for(const [work,en,year,animated,source,rows] of DISNEY_FILM_RECORDINGS){
  for(const [title,artist,recordingYear=year] of rows){
   const id=normalizeLibraryText(artist)+'|'+normalizeLibraryText(title),existing=tracks.get(id);
   const tags=['disney','films',...(animated?['cartoons']:[])];
   if(existing){
    if(!existing.work||screenWorkKey(existing.work)===screenWorkKey(work)){
     existing.playlists=[...new Set([...existing.playlists,...tags])];
     if(!existing.work){existing.work=work;existing.workSource=source;}
    }
    continue;
   }
   const period=recordingYear?[decadeId(recordingYear-recordingYear%10),'year-'+recordingYear]:[];
   tracks.set(id,{id,title,artist,year:recordingYear||0,playlists:[...tags,'intl',...period],work,source:null,workSource:source});
  }
 }
 tracksById=tracks;
 seedTracks=[...tracks.values()].sort((a,b)=>a.title.localeCompare(b.title,'fr')||a.id.localeCompare(b.id,'fr'));
 tracksByPlaylist=new Map();
 for(const track of seedTracks){
  if(verifiedCoverKeys.has(track.artist+'|'+track.title)&&!track.playlists.includes('covers'))track.playlists.push('covers');
  track.workUnconfirmed=unconfirmedWorkKeys.has(track.artist+'|'+track.title);
  const fix=editorialCreditFixes.get(track.id);
  if(fix){
   const oldSearch=track.title+' '+track.artist;
   track.title=fix.title;track.artist=fix.artist;track.workSource=fix.source;track.creditCorrected=true;
   track.search=normalizeLibraryText(track.title+' '+track.artist+' '+(track.work??'')+' '+oldSearch);
  }else track.search=normalizeLibraryText(track.title+' '+track.artist+' '+(track.work??''));
  for(const playlist of new Set([...track.playlists,'mix'])){
   if(!tracksByPlaylist.has(playlist))tracksByPlaylist.set(playlist,[]);
   tracksByPlaylist.get(playlist).push(track);
  }
 }
 libraryArtistGenreIndex=buildArtistGenreIndex(seedTracks);
 return seedTracks;
}

const filterFamilies={
 origin:['fr','intl'],
 period:libraryGroups()[0].playlists.map(item=>item.id),
 genres:groups.find(group=>group[0]==='genres')[3].map(([id])=>id),
 artists:catalogueArtists.map(([id])=>id),
 themes:groups.filter(([id])=>['screen','party','themes','hits'].includes(id))
  .flatMap(group=>group[3].map(([id])=>id)).filter(id=>!['fr','intl','mix'].includes(id))
};
const validFilters=Object.fromEntries(Object.entries(filterFamilies).map(([key,ids])=>[key,new Set(ids)]));
const familyByPlaylist=new Map(Object.entries(filterFamilies).flatMap(([family,ids])=>ids.map(id=>[id,family])));
const playlistIds=new Set(libraryGroups().flatMap(group=>group.playlists.map(item=>item.id)));
// Keep older saved filters usable without listing these years in new selections.
for(let year=1900;year<firstDisplayedYear;year++){
 const id='year-'+year;
 validFilters.period.add(id);
 playlistIds.add(id);
 if(year%10===0){
  const decade=String(year);
  validFilters.period.add(decade);
  playlistIds.add(decade);
  familyByPlaylist.set(decade,'period');
 }
 familyByPlaylist.set(id,'period');
}
const customId=id=>/^custom-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
const legacyYear=id=>/^20[2-9][0-9]$/.test(id)&&playlistIds.has('year-'+id)?'year-'+id:id;
const isPlaylist=id=>playlistIds.has(id)||customId(id);

export function parseLibraryFilters(input) {
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const filters={};
 for(const [family,values] of Object.entries(input)){
  const allowed=family==='base'?{size:1,has:isPlaylist}:validFilters[family];
  if(!allowed||!Array.isArray(values)||values.length>allowed.size||values.some(value=>typeof value!=='string'||!allowed.has(value)))return null;
  if(values.length)filters[family]=[...new Set(values)];
 }
 return filters;
}

export function libraryRouteParams(url) {
 const p=url.searchParams, offset=Number(p.get('offset')||0);
 const scope=p.get('scope');
 if(scope!==null&&!['all','imports','mp3'].includes(scope))return null;
 const filters=parseLibraryFilters(Object.fromEntries(Object.keys(filterFamilies).map(key=>[key,p.getAll(key)])));
 const playlists=p.getAll('playlist').map(legacyYear);
 const sort=p.get('sort')||'title',review=p.get('review')||'',work=p.get('work')||'';
 if(!filters||playlists.some(id=>!isPlaylist(id))||!Number.isSafeInteger(offset)||offset<0||offset>100000||
    !['title','artist','year','year-desc','source'].includes(sort)||!['','genre','year','artwork','audio','corrected','duplicates','metadata'].includes(review)||work.length>200)return null;
 return {...(scope?{scope}:{}),...(p.get('combine')==='mix'?{combine:'mix'}:{}),playlists,filters,offset,sort,query:normalizeLibraryText((p.get('q')||'').slice(0,100)),
  excluded:p.get('excluded')==='1',review,work};
}

const libraryPage=30;
function musicReviewMatch(track,review,preview){
 switch(review){
  case 'genre':return track.classificationReview===true;
  case 'metadata':return Boolean(track.deezerId&&(!track.album||!track.isrc||!track.releaseYear||!track.versionType));
  case 'year':return !track.year;
  case 'artwork':return !track.artwork;
  case 'audio':return !preview.preview;
  case 'corrected':return track.manualCorrection===true;
  case 'duplicates':return track.duplicateReview===true;
  default:return true;
 }
}

function libraryAudioState(info){
 if(info.preview?.provider==='MP3 local')return 'local';
 if(info.preview)return info.audioReviewed?'verified':'linked';
 if(info.audioStatus==='ambiguous')return 'ambiguous';
 if(info.audioStatus==='no-match')return 'noMatch';
 if(info.audioStatus==='unavailable')return 'unavailable';
 if(info.audioReviewed)return 'legacy';
 return 'unsearched';
}
function libraryAudioCounts(tracks,previewFor){
 const counts={local:0,verified:0,linked:0,ambiguous:0,noMatch:0,unavailable:0,legacy:0,unsearched:0};
 for(const track of tracks)counts[libraryAudioState(previewFor(track))]++;
 return counts;
}

// Metadata remains in the persistent local correction overlay, never in the MP3.
const cardMetadataFields=["concertName","tourName","performanceDate","festival","liveCategories","versionGroup","compositionMbid","alternateTitle","collaborators","album","albumArtist","originalYear","recordingYear","releaseYear","releaseDate","genreLabels","releaseType","releaseMbid","recordingMbid","isrc","language","origin","subgenres","versionType","durationSeconds","mood","themes","recordingLocation","introSeconds","vocalStartSeconds","karaokeStatus","workUse","estimatedDifficulty","audioStartSeconds","introHighlight","cataloguePopularity"];
// External audit may enrich descriptive metadata, never game settings, relations or local files.
const externalMetadataFields=['alternateTitle','collaborators','album','albumArtist','recordingYear','releaseYear','releaseDate','genreLabels','releaseType','releaseMbid','recordingMbid','isrc','language','origin','subgenres','versionType','durationSeconds','mood','themes','recordingLocation','workUse','estimatedDifficulty','cataloguePopularity'];
const externalClassificationFields=['title','artist','year','tags','screenTags','work'];
const externalMediaFields=['deezerId','artwork'];
const cardVersions=new Set(Object.keys(versionLabels));
const cardReviewStates=new Set(['unprocessed','verified','review','missing','temporary-error','not-applicable']);
const cardReviewFields=new Set(['title','artist','year','tags','screenTags','work','artwork','audio','deezerAssociation',...cardMetadataFields]);
const cardReleaseTypes=new Set(['single','album','compilation','reissue','ep','live','soundtrack','deluxe','remaster','other']);
function sameExternalSnapshot(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameExternalSnapshot(a[key],b[key]));
}
function validateCardValue(key,value){
 if(value===null)return {value:null};
 if(key==='liveCategories'&&typeof value==='string'&&value.split(',').some(v=>!livePlaylists.some(([id])=>id===v.trim()&&id.startsWith('live-'))))return {error:'Catégorie live inconnue.'};
 if(key==='versionGroup')return typeof value==='string'&&value.length<=360?{value}:{error:'Association invalide.'};
 if(key==='genreLabels')return Array.isArray(value)&&value.length<=12&&value.every(v=>typeof v==='string'&&v.trim()&&v.length<=100)?{value:[...new Set(value)]}:{error:'Genres invalides.'};
 if(['releaseDate','performanceDate'].includes(key))return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value?{value}:{error:'Date de sortie invalide.'};
 if(['originalYear','recordingYear','releaseYear'].includes(key)){
  return Number.isInteger(value)&&value>=1800&&value<=new Date().getFullYear()?{value}:{error:'Année invalide : '+key};
 }
 if(['durationSeconds','introSeconds','vocalStartSeconds','audioStartSeconds'].includes(key)){
  return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=86400?{value}:{error:'Durée invalide : '+key};
 }
 if(typeof value!=='string'||value.trim().length>240||!value.trim())return {error:'Valeur invalide : '+key};
 value=value.trim();
 if(key==='isrc'){value=value.replace(/-/g,'').toUpperCase();if(!/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/.test(value))return {error:'ISRC invalide.'};}
 if(['releaseMbid','recordingMbid','compositionMbid'].includes(key)&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))return {error:'Identifiant MusicBrainz invalide.'};
 if(key==='compositionMbid')value=value.toLowerCase();
 if(key==='versionType'&&!cardVersions.has(value))return {error:'Version inconnue.'};
 if(key==='releaseType'&&!cardReleaseTypes.has(value))return {error:'Type de parution inconnu.'};
 if(key==='cataloguePopularity'&&!['niche','known','hit'].includes(value))return {error:'Popularité invalide.'};
 if(key==='introHighlight'&&!['candidate','validated','rejected'].includes(value))return {error:'Statut d’introduction invalide.'};
 if(key==='estimatedDifficulty'&&!['easy','medium','hard'].includes(value))return {error:'Difficulté invalide.'};
 if(key==='karaokeStatus'&&!['unknown','instrumental','lyrics','synchronized'].includes(value))return {error:'État karaoké invalide.'};
 return {value};
}
function importVersionType(title){return inferVersion({title});}
export class MusicLibrary extends DurableObject {
 constructor(ctx,env) {
  super(ctx,env);
  this.db=ctx.storage.sql;
  this.localAudio=env.DECLIC_LOCAL==='true';
  this.musicAssistant=env.musicAssistant;
  this.smartHistory=env.smartHistory;
  this.musicResources=this.localAudio?env.musicResources:null;
  seedLibrary();
 }

 verificationClassify(track){return classifyMusicRecord(track,libraryArtistGenreIndex);}
 verificationRows(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_verification'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,data FROM library_verification').toArray().map(r=>[r.id,JSON.parse(r.data)]));
 }
 verificationRow(id){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_verification'").toArray().length)return null;
  const row=this.db.exec('SELECT data FROM library_verification WHERE id=?',id).toArray()[0];return row?JSON.parse(row.data):null;
 }
 verificationValues(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_verification_values'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,data FROM library_verification_values').toArray().map(r=>[r.id,{values:JSON.parse(r.data)}]));
 }
 verificationArtworkAttempts(){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_artwork_attempt'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT key,retry_at FROM library_artwork_attempt').toArray().map(r=>[r.key,r.retry_at]));
 }
 verificationContext(track,corrections,resources,attempts){
  const key=JSON.stringify(['remote',track.id,track.title,track.artist,track.preview?.provider==='Deezer'?track.preview.id:track.deezerId||'',track.albumResourceId||'']);
  return {reviews:corrections.get(track.id)?.fieldReviews||{},album:resources.records[track.albumResourceId],work:resources.records[track.primaryWork],artworkAttempt:attempts?.get(key)};
 }
 verificationTrack(track,previews,retries){
  return {...track,screenCandidate:soundtrackSuggestion(track),...this.previewInfo(previews,track),...this.previewRetryInfo(retries,track.id),localFile:Boolean(track.localId&&this.musicAssistant?.hasAudio(track.localId))};
 }
 verificationRecords(track,stored,ctx){
  return Object.fromEntries(verificationFields.map(f=>{
   const record=currentVerification(track,f,stored?.records?.[f],ctx);
   if(f==='album'&&track.screenCandidate?.tag&&!track.screenCandidate.year&&record.status==='verified'&&(record.providerSet||0)<6)return [f,{...record,status:'unverified'}];
   if(f==='identifiers'&&!track.isrc&&record.status==='verified'&&(record.providerSet||0)<4&&!track.protectedFields?.includes('isrc'))return [f,{...record,status:'unverified'}];
   // One fresh pass for old provider failures, without resetting manual decisions.
   if(['identity','album','year','genre','identifiers','artwork','poster','audio'].includes(f)&&
      ['missing','review'].includes(record.status)&&record.attempts&&(!record.providerSet||f==='poster'&&record.providerSet<5||record.providerSet<4&&['identity','album','year','genre','identifiers','artwork','audio'].includes(f))&&
      /^(Deezer|MusicBrainz|Affiches cinéma)/.test(record.source||'')&&record.detail!=='État renseigné par l’utilisateur')
    return [f,{...record,status:'unverified',previousFailure:true}];
   return [f,record];
  }));
 }
 verificationCard(id){
  const t=this.allTracks().find(t=>t.id===id);if(!t)return null;
  const track=this.verificationTrack(t,this.previews(),this.previewRetryRows());
  const stored=this.verificationRow(id);
  return {track,records:this.verificationRecords(track,stored,this.verificationContext(track,this.manualCorrections(),this.musicResourceState(),this.verificationArtworkAttempts()))};
 }
 verificationMark(id,field,status,source,signature){
  if(!verificationFields.includes(field)||!['unverified','verified','manual','review','missing','temporary-error','not-applicable'].includes(status)||typeof source!=='string'||source.length>240||['verified','manual'].includes(status)&&!source.trim())return {error:'Sélection ou source invalide.'};
  const card=this.verificationCard(id);if(!card||card.records[field].signature!==signature)return {error:'Fiche modifiée : rechargez-la.'};
  const stored=this.verificationRow(id)||{records:{},values:{}};
  const prior=card.records[field];
  if(prior.status==='manual'&&stored.records[field]?.status!=='manual')return {error:'Déverrouillez d’abord la correction protégée.'};
  this.db.exec('CREATE TABLE IF NOT EXISTS library_verification (id TEXT PRIMARY KEY,data TEXT NOT NULL)');
  const record=recordResult(prior,{status,source:source.trim()||'Contrôle manuel',detail:'État renseigné par l’utilisateur'},signature);
  stored.records[field]=record;
  this.db.exec('INSERT INTO library_verification VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',id,JSON.stringify(stored));
  return {records:this.verificationCard(id).records};
 }
 verificationJob(){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_verification_job'").toArray().length)return null;
  const row=this.db.exec('SELECT data FROM library_verification_job WHERE id=1').toArray()[0];return row?JSON.parse(row.data):null;
 }
 verificationSaveJob(job){
  this.db.exec('CREATE TABLE IF NOT EXISTS library_verification_job (id INTEGER PRIMARY KEY,data TEXT NOT NULL)');
  this.db.exec('INSERT INTO library_verification_job VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(job));
 }
 verificationView(job=this.verificationJob()){
  if(!job)return null;
  const current=job.automation&&job.cursor<job.queueLength?this.verificationEntry(job.cursor):null;
  return {...job,remaining:Math.max(0,job.total-job.processed),tracksRemaining:job.queueLength-job.cursor,...(current?{currentTitle:current.title,currentId:current.id,currentFields:current.fields}:{})};
 }
 seriesState(){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_series'").toArray().length)return null;
  const row=this.db.exec('SELECT data FROM library_series WHERE id=1').toArray()[0];return row?JSON.parse(row.data):null;
 }
 seriesView(state=this.seriesState()){
  if(!state)return null;
  const {log,...view}=state;
  return {...view,undoAvailable:log.some(x=>!x.undone),changes:log.filter(x=>!x.undone).flatMap(x=>x.cards.map(c=>({id:c.id,fields:c.fields})).concat(x.verification?[{id:x.verification.id,fields:[x.verification.field]}]:[]).concat(x.resource?[{id:x.resource.id,fields:[x.resource.kind]}]:[]))};
 }
 seriesCommand(data){
  const fail=error=>({error});
  const state=this.seriesState(), action=data.action;
  if(action==='start'){
   if(state&&state.index<state.queue.length&&data.replace!==true)return fail('Une session existe déjà. Reprenez-la ou confirmez son remplacement.');
   if(!Array.isArray(data.queue)||!data.queue.length||data.queue.length>10000||data.queue.some(x=>!x||typeof x.id!=='string'||x.id.length>360||!Array.isArray(x.issues)||x.issues.some(f=>typeof f!=='string'||f.length>40)||x.issues.length>30))return fail('Sélection invalide.');
   const excluded=this.exclusions(),known=new Set(this.catalogView().filter(t=>!excluded.has(t.id)).map(t=>t.id)),seen=new Set();
   const queue=data.queue.filter(x=>known.has(x.id)&&!seen.has(x.id)&&seen.add(x.id)).map(x=>({id:x.id,issues:[...new Set(x.issues)]}));
   if(!queue.length)return fail('Aucun titre actif dans cette sélection.');
   const next={id:crypto.randomUUID(),revision:crypto.randomUUID(),kind:String(data.kind||'issues').slice(0,40),queue,index:0,outcomes:{},log:[]};
   this.seriesPersist(next);return {session:this.seriesView(next)};
  }
  if(!state||data.sessionId!==state.id||data.sessionRevision!==state.revision)return fail('Session modifiée. Rechargez la session.');
  const id=state.queue[state.index]?.id;
  if(action==='move'){
   if(!['prev','next','skip','later'].includes(data.direction))return fail('Commande invalide.');
   if(id&&['skip','later'].includes(data.direction))state.outcomes[id]=data.direction==='skip'?'ignored':'later';
   state.index=Math.min(state.queue.length,Math.max(0,state.index+(data.direction==='prev'?-1:1)));
   this.seriesPersist(state);return {session:this.seriesView(state)};
  }
  if(!['save','enrich','image','verify','undo'].includes(action))return fail('Action inconnue.');
  const log={index:state.index,outcomes:{},cards:[]};
  const remember=(trackId,before,after,fields)=>{
   if(JSON.stringify(before)===JSON.stringify(after))return;
   log.cards.push({id:trackId,before,after,fields});log.outcomes[trackId]=state.outcomes[trackId]||null;state.outcomes[trackId]='corrected';
  };
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.seriesTransaction=true;
   if(action==='undo'){
    const last=state.log.findLast(x=>!x.undone);
    if(!last)throw Error('Aucune correction à annuler.');
    const current=this.manualCorrections();
    if(last.cards.some(c=>JSON.stringify(current.get(c.id)||null)!==JSON.stringify(c.after)))throw Error('Une fiche a changé depuis cette correction. Annulation refusée.');
    if(last.verification&&JSON.stringify(this.verificationRow(last.verification.id))!==JSON.stringify(last.verification.after))throw Error('La vérification a changé depuis cette session.');
    if(last.resource&&this.musicResourceState().revision!==last.resource.afterRevision)throw Error('Les ressources ont changé. Annulation refusée.');
    for(const c of last.cards){const result=this.writeCardCorrection(c.id,c.before,'restore',null,'Annulation correction en série');if(!result.ok)throw Error(result.error);}
    if(last.verification){const v=last.verification;if(v.before)this.db.exec('INSERT INTO library_verification VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',v.id,JSON.stringify(v.before));else this.db.exec('DELETE FROM library_verification WHERE id=?',v.id);}
    if(last.resource){const result=this.changeMusicResource({action:'restore',revision:last.resource.afterRevision});if(!result.ok)throw Error(result.error);}
    for(const [key,value] of Object.entries(last.outcomes)){if(value)state.outcomes[key]=value;else delete state.outcomes[key];}
    last.undone=true;state.index=last.index;
   }else{
    if(!id||data.id!==id)throw Error('Chanson courante modifiée. Rechargez la session.');
    const before=this.manualCorrections();
    if(action==='save'){
     const group=Array.isArray(data.targets);
     const targets=group?data.targets:[{id,revision:data.revision}];
     if(!targets.length||targets.length>30||new Set(targets.map(x=>x.id)).size!==targets.length)throw Error('Lot invalide (30 chansons maximum).');
     const all=new Map(this.catalogView().map(t=>[t.id,t])),queueIds=new Set(state.queue.map(x=>x.id));
     const changes=data.changes;
     if(!changes||!Object.keys(changes).length)throw Error('Aucune modification.');
     if(group&&(data.confirm!==true||Object.keys(changes).length!==1||!['album','artist','artwork','genreLabels','playlistMembership'].includes(Object.keys(changes)[0])))throw Error('Correction groupée non autorisée ; les années sont individuelles.');
     const plans=[];
     for(const target of targets){
      const track=all.get(target.id),prior=before.get(target.id)||null;
      if(!track||!queueIds.has(target.id)||this.exclusions().has(target.id)||target.revision!==JSON.stringify(prior))throw Error('Une fiche a changé ou n’appartient pas à la session.');
      if(Object.keys(changes).some(k=>Object.hasOwn(prior||{},k)||k==='artwork'&&track.manualArtwork)&&(group||data.confirm!==true))throw Error('Une donnée validée manuellement est protégée.');
      const result=this.validateMusicCorrection(track,changes,prior,data.confirm===true);
      if(result.error)throw Error(result.error);
      plans.push({target,prior,next:result.next});
     }
     for(const p of plans){const result=this.writeCardCorrection(p.target.id,p.next,'manual',null,'Correction en série');if(!result.ok)throw Error(result.error);remember(p.target.id,p.prior,p.next,Object.keys(changes));}
    }else if(action==='verify'){
     const previous=this.verificationRow(id);
     const result=this.verificationMark(id,data.field,'verified',data.source,data.signature);
     if(result.error)throw Error(result.error);
     log.verification={id,field:data.field,before:previous,after:this.verificationRow(id)};log.outcomes[id]=state.outcomes[id]||null;state.outcomes[id]='corrected';
    }else if(action==='enrich'){
     const result=this.applyDeezerEnrichment(id,data.key,data.token,data.revision,data.selected,data.confirm===true);
     if(!result.ok)throw Error(result.error);
     remember(id,before.get(id)||null,this.manualCorrections().get(id)||null,data.selected);
    }else{
     const card=this.cardTrack(id);
     if(!card||card.revision!==data.revision)throw Error('Fiche modifiée.');
     const view=this.musicResourceView(),row=view.records.find(r=>r.id===data.resourceId);
     if(!row||!row.tracks.some(t=>t.id===id)||row.status==='manual'||data.confirm!==true)throw Error('Ressource protégée ou non associée.');
     if(view.revision!==data.resourceRevision||JSON.stringify(row.tracks.map(t=>t.id).sort())!==JSON.stringify((data.affected||[]).slice().sort()))throw Error('Périmètre modifié. Rechargez les chansons concernées.');
     const result=this.changeMusicResource({action:'image',id:row.id,revision:view.revision,image:data.image,source:data.source});
     if(!result.ok)throw Error(result.error);
     log.resource={id:row.id,kind:row.kind==='work'?'poster':'artwork',afterRevision:result.revision};
     const queued=new Set(state.queue.map(q=>q.id));for(const t of row.tracks){if(queued.has(t.id)){log.outcomes[t.id]=state.outcomes[t.id]||null;state.outcomes[t.id]='corrected';}}
    }
    if(!log.cards.length&&!log.resource&&!log.verification)throw Error('Aucune modification enregistrée.');
    state.log.push(log);
    if(data.advance!==false)state.index=Math.min(state.queue.length,state.index+1);
   }
   this.seriesPersist(state);this.db.exec('COMMIT');return {session:this.seriesView(state)};
  }catch(error){this.db.exec('ROLLBACK');return fail(error.message);}
  finally{this.seriesTransaction=false;}
 }
 seriesPersist(state){
  state.revision=crypto.randomUUID();
  this.db.exec('CREATE TABLE IF NOT EXISTS library_series (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
  this.db.exec('INSERT INTO library_series (id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(state));
 }
 analysisTargets({playlists=[],ids=[]}={}){
  if(!Array.isArray(playlists)||playlists.length>100||playlists.some(p=>typeof p!=='string'||!isPlaylist(p))||!Array.isArray(ids)||ids.length>10000||ids.some(id=>typeof id!=='string'||id.length>180))throw Error('Sélection MP3 invalide.');
  const excluded=this.exclusions(),selected=new Set(ids),rows=new Map();
  if(playlists.length){for(const playlist of playlists){const matches=this.matches({playlists:[playlist],filters:{}});if(!matches)throw Error('Playlist inconnue.');for(const t of matches)rows.set(t.id,t);}}
  else for(const t of this.catalogView(this.allTracks()))rows.set(t.id,t);
  return [...new Set([...rows.values()].filter(t=>!excluded.has(t.id)&&(!selected.size||selected.has(t.id))&&t.localId&&this.musicAssistant?.hasAudio(t.localId)).map(t=>t.localId))];
 }
 duplicateCandidates(ids=null){
  const selected=ids?new Set(ids):null,excluded=this.exclusions();
  return this.catalogView(this.allTracks(),'duplicates').filter(t=>t.duplicateReview&&!t.duplicateGroup&&!excluded.has(t.id)&&(!selected||selected.has(t.id))).map(({id,title,artist})=>({id,title,artist}));
 }
 qualitySnapshot(){
  const raw=this.allTracks(), excluded=this.exclusions(), stored=this.verificationRows(), corrections=this.manualCorrections(), resources=this.musicResourceState(), attempts=this.verificationArtworkAttempts(), previews=this.previews(), retries=this.previewRetryRows();
  const saved=this.savedPlaylists(), byId=this.playlistMatcher(new Map(saved.map(p=>[p.id,p])));
  const playlists=[...new Map([...libraryGroups().flatMap(g=>g.playlists),...saved].map(p=>[p.id,{id:p.id,name:p.name}])).values()];
  const validPlaylists=new Set(playlists.map(p=>p.id)),savedIds=new Set(saved.map(p=>p.id)),rawById=new Map(raw.map(t=>[t.id,t]));
  const duplicateIds=new Set(this.catalogView(raw,'duplicates').filter(t=>t.duplicateReview&&!t.duplicateGroup).map(t=>t.id));
  const rows=this.catalogView(raw).filter(t=>!excluded.has(t.id)).map(t=>{
   const track=this.verificationTrack(rawById.get(t.id)||t,previews,retries), records=this.verificationRecords(track,stored.get(t.id),this.verificationContext(track,corrections,resources,attempts));
   const remote=this.previewInfo(previews,{...t,localId:null});
   return {id:t.id,title:t.title,artist:t.artist,album:t.album||null,year:t.year||null,artwork:t.artwork||null,work:t.work||null,screenCandidate:track.screenCandidate,workUnconfirmed:!!t.workUnconfirmed,workPoster:t.workPoster||t.gameWorkPoster||null,
    playlists:[...new Set(['mix',...t.playlists.filter(id=>validPlaylists.has(id)&&!savedIds.has(id)),...saved.filter(p=>byId(p.id)(t)).map(p=>p.id)])],confirmedCover:t.confirmedCover||null,localFile:track.localFile,excerpt:!!remote.preview?.preview,remoteStatus:remote.audioStatus||null,
    isrc:t.isrc||null,deezerId:t.deezerId||null,versionType:t.versionType||null,genre:!!t.genreLabels?.length,identifiers:!!t.isrc,classificationReview:!!t.classificationReview,duplicate:duplicateIds.has(t.id),
    audioUrl:this.previewInfo(previews,t).preview?.preview||null,genreLabels:t.genreLabels||[],proposedYear:t.proposedYear||null,
    records:Object.fromEntries(Object.entries(records).map(([f,r])=>[f,{status:r.status,at:r.at,nextAt:r.nextAt,detail:f==='audio'?r.detail:undefined}]))};
  });
  return {rows,playlists,job:this.verificationView()};
 }
 qualityNeedsVerification(track,records,field,previews){
  const needed={audio:!track.localFile&&(!this.previewInfo(previews,{...track,localId:null}).preview?.preview||records.audio.status==='unverified'),artwork:!track.artwork,album:!track.album||Boolean(track.screenCandidate?.tag&&!track.screenCandidate.year),year:!track.year,identity:!track.title||!track.artist,genre:!track.genreLabels?.length,identifiers:!track.isrc||Boolean(track.localFile&&!track.recordingMbid),classification:track.classificationReview,poster:!!(track.work&&!track.workUnconfirmed||track.screenCandidate?.tag)&&!track.workPoster,mp3:!track.localFile};
  return Boolean(needed[field]);
 }
 verificationStart(mode,id,fields,ids=null,automation=null){
  if(!this.localAudio||!['missing','retry','new','track','force','individual'].includes(mode)||!Array.isArray(fields)||!fields.length||fields.some(f=>!verificationFields.includes(f)))return {error:'Commande invalide.'};
  const prior=this.verificationJob();if(prior&&prior.cursor<prior.queueLength&&!['done','stopped'].includes(prior.status))return {error:'Une recherche existe déjà. Reprenez-la ou arrêtez-la.'};
  const corrections=this.manualCorrections(),resources=this.musicResourceState(),stored=this.verificationRows(),previews=this.previews(),retries=this.previewRetryRows(),excluded=this.exclusions(),imported=new Set(this.importState().tracks.map(t=>t.id));
  const attempts=this.verificationArtworkAttempts();
  const selected=ids?new Set(ids):null;
  const tracks=this.allTracks().filter(t=>!excluded.has(t.id)&&(id?t.id===id:(!selected||selected.has(t.id))));
  if(id&&!tracks.length)return {error:'Titre inconnu.'};
  const items=tracks.map(t=>{const track=this.verificationTrack(t,previews,retries);return {track,records:this.verificationRecords(track,stored.get(t.id),this.verificationContext(track,corrections,resources,attempts)),isNew:imported.has(t.id)&&(automation||!stored.has(t.id))};});
  if(automation){
   const selectedPlaylists=new Set(automation.settings.playlists||[]);
   const matcher=this.playlistMatcher(new Map(this.savedPlaylists().map(p=>[p.id,p])));
   const selectedMatchers=[...selectedPlaylists].map(p=>matcher(p));
   const score=({track:t,isNew})=>Number(!t.localFile&&!t.preview)*1000+Number(selectedMatchers.some(match=>match(t)))*100+Number(isNew)*10+Number(!t.year||!t.album||!t.artwork);
   const scores=new Map(items.map(item=>[item.track.id,score(item)]));items.sort((a,b)=>scores.get(b.track.id)-scores.get(a.track.id));
  }
  const requested=[...new Set(fields)];
  const plan=selected&&mode==='missing'?items.reduce((acc,item)=>{
   const needed=requested.filter(f=>automation?.settings?.studioPipeline?!(f==='audio'&&item.track.localFile)&&(this.qualityNeedsVerification(item.track,item.records,f,previews)||f==='audio'&&item.records.audio.status==='unverified'):this.qualityNeedsVerification(item.track,item.records,f,previews));
   const part=planVerification([item],mode,needed);
   acc.queue.push(...part.queue);acc.total+=part.total;acc.ignored+=part.ignored+requested.length-needed.length;return acc;
  },{queue:[],total:0,ignored:0}):planVerification(items,mode,requested);
  const shared={};
  if(['missing','new'].includes(mode))for(const {track,records} of items)for(const f of ['artwork','poster']){
   const record=records[f],key=f==='artwork'?track.albumResourceId:track.primaryWork;
   if(key&&record.share&&(record.status==='verified'||f==='artwork'&&record.status==='missing'))shared[f+':'+key]=Object.fromEntries(Object.entries(record).filter(([k])=>!['signature','at','attempts','nextAt'].includes(k)));
  }
  const job={id:crypto.randomUUID(),mode,scope:id||null,qualityScoped:Boolean(selected),requestedFields:requested,scopeCount:tracks.length,queueLength:plan.queue.length,total:plan.total,ignored:plan.ignored,cursor:0,processed:0,recovered:0,failed:0,review:0,skipped:0,status:plan.total?'running':'done',created:new Date().toISOString(),...(automation?{automation}:{})};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('CREATE TABLE IF NOT EXISTS library_verification_queue (position INTEGER PRIMARY KEY,data TEXT NOT NULL)');
   this.db.exec('CREATE TABLE IF NOT EXISTS library_verification_shared (key TEXT PRIMARY KEY,data TEXT NOT NULL)');
   this.db.exec('DELETE FROM library_verification_queue');this.db.exec('DELETE FROM library_verification_shared');
   const titles=automation?new Map(items.map(({track:t})=>[t.id,t.title+' — '+t.artist])):null;
   for(const [index,entry] of plan.queue.entries())this.db.exec('INSERT INTO library_verification_queue VALUES (?,?)',index,JSON.stringify(titles?{...entry,title:titles.get(entry.id)}:entry));
   for(const [key,value] of Object.entries(shared))this.db.exec('INSERT INTO library_verification_shared VALUES (?,?)',key,JSON.stringify(value));
   this.verificationSaveJob(job);this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
  return {job:this.verificationView(job)};
 }
 // A paused or preempted automation job keeps its exact cursor and shared results.
 verificationSuspend(jobId){
  const job=this.verificationJob();
  if(!job||job.id!==jobId||!job.automation||['done','stopped'].includes(job.status))return {error:'Vérification indisponible pour la suspension.'};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('CREATE TABLE IF NOT EXISTS library_verification_suspended (id TEXT PRIMARY KEY,data TEXT NOT NULL)');
   const queue=this.db.exec('SELECT position,data FROM library_verification_queue ORDER BY position').toArray();
   const shared=this.db.exec('SELECT key,data FROM library_verification_shared').toArray();
   this.db.exec('INSERT INTO library_verification_suspended VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',job.id,JSON.stringify({job,queue,shared}));
   this.db.exec('DELETE FROM library_verification_job WHERE id=1');
   this.db.exec('DELETE FROM library_verification_queue');this.db.exec('DELETE FROM library_verification_shared');
   this.db.exec('COMMIT');return {ok:true};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 verificationRestore(jobId){
  const active=this.verificationJob();
  if(active?.id===jobId)return {job:this.verificationView(active)};
  if(active&&!['done','stopped'].includes(active.status))return {error:'Une autre vérification est active.'};
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE name='library_verification_suspended'").toArray().length)return {job:null};
  const item=this.db.exec('SELECT data FROM library_verification_suspended WHERE id=?',jobId).toArray()[0];
  if(!item)return {job:null};
  const {job,queue,shared}=JSON.parse(item.data);
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('DELETE FROM library_verification_queue');this.db.exec('DELETE FROM library_verification_shared');
   for(const row of queue)this.db.exec('INSERT INTO library_verification_queue VALUES (?,?)',row.position,row.data);
   for(const row of shared)this.db.exec('INSERT INTO library_verification_shared VALUES (?,?)',row.key,row.data);
   this.verificationSaveJob(job);
   this.db.exec('DELETE FROM library_verification_suspended WHERE id=?',jobId);
   this.db.exec('COMMIT');return {job:this.verificationView(job)};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 verificationDiscardSuspended(jobId){
  if(this.db.exec("SELECT 1 FROM sqlite_master WHERE name='library_verification_suspended'").toArray().length)this.db.exec('DELETE FROM library_verification_suspended WHERE id=?',jobId);
  return {ok:true};
 }
 verificationEntry(cursor){
  const row=this.db.exec('SELECT data FROM library_verification_queue WHERE position=?',cursor).toArray()[0];return row?JSON.parse(row.data):null;
 }
 verificationControl(action){
  const job=this.verificationJob();if(!job)return {job:null};
  if(job.status!=='done'){
   if(action==='pause'){job.status='paused';delete job.retryAt;job.pauseReason='Pause manuelle.';}
   if(action==='stop')job.status='stopped';
   if(action==='resume'){job.status=job.cursor<job.queueLength?'running':'done';job.consecutiveErrors=0;delete job.pauseReason;delete job.retryAt;}
   this.verificationSaveJob(job);
  }
  return {job:this.verificationView(job)};
 }
 verificationNext(){
  const job=this.verificationJob();
  if(!job||job.status!=='running'||job.cursor>=job.queueLength)return {job:this.verificationView(job)};
  const entry=this.verificationEntry(job.cursor);
  // Only delayed fields wait, after every initial title has had its turn.
  if(entry.retryAt>Date.now()){
   job.status='paused';job.retryAt=entry.retryAt;job.pauseReason='Champs différés : reprise automatique après la limite du fournisseur.';
   this.verificationSaveJob(job);return {job:this.verificationView(job)};
  }
  const card=this.exclusions().has(entry.id)?null:this.verificationCard(entry.id);
  if(!card)return {job:this.verificationView(job),entry,fields:[]};
  const previews=job.qualityScoped&&job.mode==='missing'?this.previews():null;
  const fields=entry.fields.filter(f=>shouldVerify(card.records[f],job.mode)&&(!previews||this.qualityNeedsVerification(card.track,card.records,f,previews)));
  const shared={};for(const f of fields){
   const key=f==='artwork'?card.track.albumResourceId:f==='poster'?card.track.primaryWork:null;
   const row=key&&this.db.exec('SELECT data FROM library_verification_shared WHERE key=?',f+':'+key).toArray()[0];
   const cached=row&&JSON.parse(row.data);if(cached&&(f!=='artwork'||!card.track.artwork||card.track.artwork===cached.fill?.artwork))shared[f]=cached;
  }
  return {job:this.verificationView(job),entry,fields,...card,shared};
 }
 automationRefreshPlaylist(source){
  const report=this.inspectImport(source),existing=this.importState().sources.find(p=>p.sourceId===source.id);
  if(!existing)return {error:'Playlist non importée.'};
  const known=new Set(existing.ids),additions=report.rows.filter(r=>!known.has(r.id)&&['existing','new'].includes(r.status));
  // Existing import is additive; never reinsert intentionally skipped tracks or resolve conflicts.
  const repairs=report.rows.some(r=>r.status==='existing'&&!r.alreadyLinked);
  if((!additions.length&&!repairs)||report.conflicts||report.previouslySkipped.length||report.excluded)return {added:0,review:!!(report.conflicts||report.previouslySkipped.length||report.excluded),report};
  const job=this.deezerJob();if(job&&!['done'].includes(job.stage))return {added:0,review:true,report};
  const result=this.importDeezer(source);
  return result?{added:additions.length,review:false,report:result}:{added:0,review:true,report};
 }
 automationSnapshot(id){
  const tables=['library_verification','library_verification_values','library_preview','library_preview_status','library_preview_retry'];
  return Object.fromEntries(tables.map(table=>[table,this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",table).toArray().length?this.db.exec('SELECT * FROM '+table+' WHERE id=?',id).toArray()[0]||null:null]));
 }
 automationHistory(){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE name='library_automation_history'").toArray().length)return [];
  return this.db.exec('SELECT id,data,undone FROM library_automation_history ORDER BY id DESC LIMIT 100').toArray().map(r=>{const {before,after,guard,...entry}=JSON.parse(r.data);return {id:r.id,...entry,undone:!!r.undone};});
 }
 automationUndo(historyId){
  if(!Number.isSafeInteger(historyId))return {error:'Historique invalide.'};
  const row=this.db.exec('SELECT data,undone FROM library_automation_history WHERE id=?',historyId).toArray()[0];
  if(!row||row.undone)return {error:'Modification introuvable.'};
  const entry=JSON.parse(row.data),id=entry.trackId;
  if(JSON.stringify(this.automationSnapshot(id))!==JSON.stringify(entry.after)||JSON.stringify(this.manualCorrections().get(id)||null)!==entry.guard)return {error:'La fiche a changé depuis cette action. Annulation refusée.'};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   for(const [table,value] of Object.entries(entry.before)){
    if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE name=?",table).toArray().length)continue;
    this.db.exec('DELETE FROM '+table+' WHERE id=?',id);
    if(value){const keys=Object.keys(value);this.db.exec('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',...Object.values(value));}
   }
   this.db.exec('UPDATE library_automation_history SET undone=1 WHERE id=?',historyId);
   this.db.exec('COMMIT');return {ok:true};
  }catch(e){this.db.exec('ROLLBACK');throw e;}
 }
 verificationFinish(jobId,cursor,expected,outcomes){
  const job=this.verificationJob();
  if(!job||job.id!==jobId||job.cursor!==cursor)return {error:'Recherche modifiée.'};
  if(job.automation&&job.status!=='running')return {job:this.verificationView(job)};
  const entry=this.verificationEntry(cursor),card=this.exclusions().has(entry.id)?null:this.verificationCard(entry.id);
  const before=job.automation?this.automationSnapshot(entry.id):null;
  const old=this.verificationRow(entry.id)||{records:{},values:{}};
  const next=structuredClone(old);
  const values=next.values||={};
  const imported=[],reviewFields=[],missingFields=[],details={};
  let sawTemporary=false;
  if(card){
   this.db.exec('CREATE TABLE IF NOT EXISTS library_verification (id TEXT PRIMARY KEY,data TEXT NOT NULL)');
   const save=()=>this.db.exec('INSERT INTO library_verification VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',entry.id,JSON.stringify(next));
   this.db.exec('BEGIN IMMEDIATE');
   try{
    for(const f of entry.fields){
     const result=outcomes[f],prior=card.records[f];
     if(!result||prior.signature!==expected?.[f]||prior.status==='manual'){job.skipped++;continue;}
     // Only fill empty values; never replace the catalogue or protected values.
     if(result.status==='verified'&&result.fill&&['album','genre','identifiers','year','artwork','classification','poster'].includes(f)){
      for(const [key,value] of Object.entries(result.fill))if((f!=='poster'||key==='screenCredit')&&(key!=='screenCredit'||f==='poster'&&card.track.screenCandidate?.tag)&&!card.track.protectedFields?.includes(key==='autoTags'?'tags':key)&&(Array.isArray(card.track[key])?!card.track[key].length:!card.track[key]))values[key]={value,source:result.source,identity:verificationIdentityKey(card.track),provider:card.track.deezerId||null,edition:card.track.deezerAssociation?.albumId||card.track.deezerAlbumId||card.track.releaseMbid||null,albumResourceId:card.track.albumResourceId||null};
     }
     if(f==='audio'&&result.status==='verified'&&result.providerId&&!card.track.manualAudio&&(!job.automation||!card.track.localFile&&(!card.track.preview||card.track.preview.id===result.providerId)))this.savePreview(entry.id,result.providerId,Boolean(result.explicit),'verified');
     else if(f==='audio'&&['missing','review'].includes(result.status))this.clearPreviewFailure(entry.id);
     next.records[f]=recordResult(prior,{...result,providerSet:6},prior.signature);
     if(job.automation){const counts=job.counts||={};const bucket=counts[f]||={verified:0,review:0,missing:0,'temporary-error':0};bucket[result.status]=(bucket[result.status]||0)+1;}
     if(result.status==='verified'){job.recovered++;imported.push(f);}
     else if(result.status==='review'){job.review++;reviewFields.push(f);}
     else if(['temporary-error','missing'].includes(result.status)){job.failed++;missingFields.push(f);if(result.status==='temporary-error')sawTemporary=true;}
     if(result.status!=='verified'&&result.detail)details[f]=String(result.detail).slice(0,120);
     const key=f==='artwork'?card.track.albumResourceId:f==='poster'?card.track.primaryWork:null;
     if(key&&result.share===true)this.db.exec('INSERT INTO library_verification_shared VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data',f+':'+key,JSON.stringify(result));
    }
    if(Object.keys(values).length){
     this.db.exec('CREATE TABLE IF NOT EXISTS library_verification_values (id TEXT PRIMARY KEY,data TEXT NOT NULL)');
     this.db.exec('INSERT INTO library_verification_values VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',entry.id,JSON.stringify(values));
    }
    save();
    const after=this.verificationCard(entry.id);
    for(const f of entry.fields)if(outcomes[f]&&next.records[f]&&card.records[f].signature===expected?.[f]&&card.records[f].status!=='manual'&&(f!=='poster'||after.track.workPoster||JSON.stringify(card.track.screenCandidate)===JSON.stringify(after.track.screenCandidate)&&card.track.work===after.track.work))next.records[f].signature=after.records[f].signature;
    save();
    if(before){
     this.db.exec('CREATE TABLE IF NOT EXISTS library_automation_history (id INTEGER PRIMARY KEY AUTOINCREMENT,data TEXT NOT NULL,undone INTEGER NOT NULL DEFAULT 0)');
     const after=this.automationSnapshot(entry.id);
     this.db.exec('INSERT INTO library_automation_history (data) VALUES (?)',JSON.stringify({trackId:entry.id,title:card.track.title,artist:card.track.artist,at:new Date().toISOString(),taskId:job.automation.taskId,fields:Object.fromEntries(Object.keys(outcomes).filter(f=>card.records[f]?.signature===expected?.[f]&&card.records[f]?.status!=='manual').map(f=>[f,outcomes[f]])),before,after,guard:JSON.stringify(this.manualCorrections().get(entry.id)||null)}));
    }
    const rowStatus=sawTemporary?'temporary-error':missingFields.length?'missing':reviewFields.length?'review':imported.length?'verified':'skipped';
    job.results=[...(Array.isArray(job.results)?job.results:[]),{id:entry.id,title:card.track.title,artist:card.track.artist,status:rowStatus,imported,review:reviewFields,missing:missingFields,...(Object.keys(details).length?{details}:{})}].slice(-200);
    const newScreen=after.track.work!==card.track.work||JSON.stringify(after.track.screenCandidate)!==JSON.stringify(card.track.screenCandidate);
    if(job.requestedFields?.includes('poster')&&newScreen&&!after.track.workPoster&&(after.track.work&&!after.track.workUnconfirmed||after.track.screenCandidate?.tag)&&!entry.screenFollowup&&shouldVerify(after.records.poster,job.mode)){
     this.db.exec('INSERT INTO library_verification_queue VALUES (?,?)',job.queueLength,JSON.stringify({...entry,fields:['poster'],screenFollowup:true}));
     job.queueLength++;job.total++;
    }
    // Persist the failure and continue the first pass. Add at most one retry
    // containing only the MusicBrainz fields still temporarily unavailable.
    if(job.automation&&!entry.deferred){
     const deferred=entry.fields.filter(f=>outcomes[f]?.status==='temporary-error'&&outcomes[f].source?.startsWith('MusicBrainz')&&outcomes[f].retryAt>Date.now()&&card.records[f].signature===expected?.[f]&&card.records[f].status!=='manual');
     if(deferred.length){
      const retryAt=Math.max(...deferred.map(f=>next.records[f].nextAt));
      this.db.exec('INSERT INTO library_verification_queue VALUES (?,?)',job.queueLength,JSON.stringify({...entry,fields:deferred,deferred:true,retryAt}));
      job.queueLength++;job.total+=deferred.length;job.deferredCount=(job.deferredCount||0)+1;
     }
    }
    job.cursor++;job.processed+=entry.fields.length;
    const remote=Object.values(outcomes).filter(r=>!['MP3 local','Index MP3 local','Classification locale','Catalogue'].includes(r.source)&&!['genre','artist','catalogue'].includes(r.source));
    job.consecutiveErrors=remote.length&&remote.every(r=>r.status==='temporary-error')&&remote.some(r=>!r.source?.startsWith('MusicBrainz'))?(job.consecutiveErrors||0)+1:0;
    if(job.cursor>=job.queueLength)job.status='done';else if(job.consecutiveErrors>=3&&job.status==='running'){job.status='paused';job.pauseReason='Plusieurs erreurs temporaires : recherche suspendue pour protéger les fournisseurs.';job.retryAt=Date.now()+300000;}
    this.verificationSaveJob(job);
    this.db.exec('COMMIT');
   }catch(error){this.db.exec('ROLLBACK');throw error;}
  }else{
   job.results=[...(Array.isArray(job.results)?job.results:[]),{id:entry.id,title:entry.title||entry.id,artist:entry.artist||'',status:'skipped',imported:[],review:[],missing:[]}].slice(-200);
   job.skipped+=entry.fields.length;job.cursor++;job.processed+=entry.fields.length;
   if(job.cursor>=job.queueLength)job.status='done';this.verificationSaveJob(job);
  }
  return {job:this.verificationView(job)};
 }
 verificationOverlay(track,stored,resources){
  if(!stored?.values)return track;
  const identity=verificationIdentityKey(track),values={};
  const link=resources?.links?.[track.id];
  const albumOf=item=>{
   let album=Object.hasOwn(link||{},'album')?link.album:this.musicResources?.albumIdentity(item);
   while(album&&resources?.records?.[album]?.mergedInto)album=resources.records[album].mergedInto;
   return album||null;
  };
  const editionOf=item=>item.deezerAssociation?.albumId||item.deezerAlbumId||item.releaseMbid||null;
  const guarded=(key,row,item)=>row.identity===identity&&(row.provider||null)===(track.deezerId||null)&&(row.edition||null)===editionOf(item)&&(key!=='artwork'||(row.albumResourceId||null)===albumOf(item))&&!track.protectedFields?.includes(key==='autoTags'?'tags':key)&&(Array.isArray(track[key])?!track[key].length:!track[key]);
  // The first pass resolves the album/recording reference. A later verification
  // may then be guarded by that reference rather than the unmodified seed row.
  for(const [key,row] of Object.entries(stored.values))if(guarded(key,row,track))values[key]=row.value;
  const resolved={...track,...values};
  for(const [key,row] of Object.entries(stored.values))if(!Object.hasOwn(values,key)&&guarded(key,row,resolved))values[key]=row.value;
  const year=values.year,tags=values.autoTags,credit=values.screenCredit;delete values.autoTags;delete values.screenCredit;
  const item={...track,...values,...(year?{yearSource:stored.values.year?.source||'MusicBrainz · ISRC'}:{}),...((year||tags)?{playlists:[...new Set([...track.playlists,...(tags||[]),...(year?[decadeId(year-year%10),'year-'+year]:[])])]}:{})};
  const candidate=soundtrackSuggestion(item);
  if(credit&&candidate?.tag&&candidate.album===credit.album&&candidate.year===credit.year&&candidate.tag===credit.tag&&credit.title&&credit.poster){
   return {...item,work:credit.title,workSource:credit.source,workUnconfirmed:false,workPoster:credit.poster.url,workPosterSource:credit.poster.source,gameWorkPoster:credit.poster.url,gameWorkPosterSource:credit.poster.source,playlists:[...new Set([...item.playlists,credit.tag])],search:normalizeLibraryText(item.title+' '+item.artist+' '+credit.title)};
  }
  return item;
 }

 exclusions() {
  // Read exclusions from the previous catalogue as well as newly excluded tracks.
  const exists=this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_track'").toArray().length;
  if(!exists)return new Set();
  return new Set(this.db.exec('SELECT id FROM library_track WHERE excluded=1').toArray().map(row=>row.id));
 }

 // Persistent local overlay: never mutate the bundled catalogue.
 importState(){
  if(!this.localAudio)return {tracks:[],sources:[]};
  this.db.exec('CREATE TABLE IF NOT EXISTS library_import_state (id INTEGER PRIMARY KEY, current TEXT NOT NULL, previous TEXT)');
  const row=this.db.exec('SELECT current FROM library_import_state WHERE id=1').toArray()[0];
  return row?JSON.parse(row.current):{tracks:[],sources:[]};
 }
 writeImportState(next,previous,backup=true){
  if(!backup){this.db.exec('UPDATE library_import_state SET current=? WHERE id=1',JSON.stringify(next));return;}
  this.db.exec('INSERT INTO library_import_state (id,current,previous) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET current=excluded.current,previous=excluded.previous',JSON.stringify(next),JSON.stringify(previous));
 }
 musicResourceState(){
  if(!this.musicResources)return {records:{},links:{},history:[]};
  this.db.exec('CREATE TABLE IF NOT EXISTS library_music_resources (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
  const row=this.db.exec('SELECT data FROM library_music_resources WHERE id=1').toArray()[0];
  return row?JSON.parse(row.data):{records:{},links:{},history:[]};
 }
 musicResourceView(){
  const state=this.musicResourceState(),excluded=this.exclusions(),previews=this.previews();
  const records=new Map(Object.entries(state.records).filter(([,row])=>!row.mergedInto).map(([id,row])=>[id,{...row,tracks:[],mp3:0,previews:0}]));
  const albumImages=new Map();
  const issues={unidentified:[],albumReview:[],albumMissing:[],trackMissing:[],workMissing:[],workReview:[],invalid:[],notFound:[],temporary:[]};
  const attach=(id,base,track)=>{
   if(!records.has(id))records.set(id,{...base,id,tracks:[],mp3:0,previews:0});
   const row=records.get(id);
   row.tracks.push({id:track.id,title:track.title,artist:track.artist});
   const audio=this.previewInfo(previews,track);
   if(track.localId&&this.musicAssistant?.hasAudio(track.localId))row.mp3++;
   if(audio.preview?.preview&&!audio.preview.preview.startsWith('/api/music/local/'))row.previews++;
   if(base.image){
    if(!albumImages.has(id))albumImages.set(id,new Set());
    albumImages.get(id).add(base.image);
   }
   row.localId||=base.localId;
   row.deezerTrackId||=base.deezerTrackId;
   if(base.tags)row.tags=[...new Set([...(row.tags||[]),...base.tags])];
  };
  for(const track of this.catalogView()) {
   if(excluded.has(track.id))continue;
   const song={id:track.id,title:track.title,artist:track.artist};
   if(track.albumResourceId)attach(track.albumResourceId,{kind:'album',title:track.album,artist:track.albumArtist||track.artist,year:track.releaseYear,type:track.releaseType,deezerId:track.deezerAssociation?.albumId||track.deezerAlbumId,musicBrainzId:track.releaseMbid,
    image:track.manualArtwork?null:track.artwork,localId:track.localId,deezerTrackId:track.deezerId},track);
   else issues[track.album?'albumReview':'unidentified'].push(song);
   if(!track.artwork)issues.trackMissing.push(song);
   if(track.workUnconfirmed&&track.work&&!track.workResourceIds?.length)issues.workReview.push(song);
   for(const id of track.workResourceIds||[])attach(id,{kind:'work',title:cleanScreenWorkTitle(track.work),type:id.split('|')[1],tags:track.playlists},track);
  }
  for(const row of records.values()){
   const images=[...(albumImages.get(row.id)||[])];
   if(!row.image&&images.length===1)row.image=images[0];
   if(images.length>1)row.localCandidates=images.slice(0,8);
   const ref={id:row.id,title:row.title,affected:row.tracks.length};
   if(!row.image&&row.status!=='notApplicable')issues[row.kind==='album'?'albumMissing':'workMissing'].push(ref);
   if(row.image?.startsWith('/api/music/resources/')&&!this.musicResources.has(row.image))issues.invalid.push(ref);
   if(row.status==='missing')issues.notFound.push(ref);
   if(row.status==='temporary')issues.temporary.push(ref);
  }
  return {records:[...records.values()],issues,history:state.history.slice(-100).reverse(),revision:state.revision||null};
 }
 changeMusicResource(data){
  const state=this.musicResourceState();
  if((state.revision||null)!==data.revision)return {error:'Ressources modifiées depuis leur ouverture. Rechargez la page.'};
  let savedId;
  const view=this.musicResourceView();
  const row=view.records.find(row=>row.id===data.id);
  if(data.action==='restore'){
   const last=state.history.findLast(event=>!event.restoredAt);
   if(!last)return {error:'Aucune correction à restaurer.'};
   const table=last.table;
   if(last.destination){const {id,before}=last.destination;if(before)state.records[id]=before;else delete state.records[id];}
   if(last.before===null)delete state[table][last.id];
   else state[table][last.id]=last.before;
   last.restoredAt=new Date().toISOString();
  }else if(data.action==='link'){
   const track=this.allTracks().find(track=>track.id===data.trackId);
   if(!track||!['album','work'].includes(data.kind))return {error:'Association invalide.'};
   const ids=data.kind==='album'?(data.id===null?[]:[data.id]):data.ids;
   if(!Array.isArray(ids)||ids.length>12||ids.some(id=>!view.records.some(row=>row.id===id&&row.kind===data.kind)))return {error:'Référence introuvable.'};
   const link={...state.links[track.id],[data.kind]:data.kind==='album'?ids[0]??null:[...new Set(ids)]};
   if(data.kind==='work')link.primaryWork=ids.includes(data.primaryWork)?data.primaryWork:ids[0]||null;
   const prior=state.links[track.id]||null;
   state.links[track.id]=link;
   state.history.push({table:'links',id:track.id,before:prior,after:link,source:'Correction manuelle',date:new Date().toISOString()});
  }else{
   const kind=row?.kind||data.kind;
   const id=row?.id||(data.action==='save'&&['album','work'].includes(kind)?kind+':'+crypto.randomUUID():null);
   if(!id)return {error:'Ressource introuvable.'};
   const prior=state.records[id]||null;
   const {tracks,mp3,previews,localId,deezerTrackId,tags,localCandidates,...base}=row||{};
   const current=prior||{...base,id,kind};
   let next={...current};
   if(data.action==='merge'){
    const other=view.records.find(item=>item.id===data.from&&item.kind===kind&&item.id!==id);
    if(!other||data.confirm!==true)return {error:'Confirmez les deux références à fusionner.'};
    const previous=state.records[other.id]||null;
    state.records[other.id]={...previous,id:other.id,kind,title:other.title,mergedInto:id};
    state.history.push({table:'records',id:other.id,before:previous,after:state.records[other.id],source:'Fusion confirmée',date:new Date().toISOString()});
   }else if(data.action==='save'){
    for(const key of ['title','artist','originalTitle','frenchTitle','collaborators','type','edition','source','deezerId','musicBrainzId','externalId']){
     if(Object.hasOwn(data,key)){
      if(typeof data[key]!=='string'||data[key].length>500)return {error:'Information trop longue ou invalide.'};
      next[key]=data[key].trim();
     }
    }
    for(const key of ['year','originalYear']){
     if(!Object.hasOwn(data,key))continue;
     if(data[key]!==null&&(!Number.isInteger(data[key])||data[key]<1800||data[key]>2100))return {error:'Année invalide.'};
     next[key]=data[key];
    }
    next.verified=true;
    if(['title','artist','year','type','deezerId','musicBrainzId','externalId'].some(key=>next[key]!==current[key])&&next.status!=='manual'){
     next.status=next.image?'verified':'pending';next.retryAt=0;next.candidates=[];
    }
    savedId=id;
   }else if(data.action==='image'){
    if(!this.musicResources.has(data.image))return {error:'Prévisualisez une image valide avant de confirmer.'};
    if(kind==='work'&&!current.frenchTitle&&typeof data.frenchTitle==='string'&&data.frenchTitle.length<=500)next.frenchTitle=data.frenchTitle.trim();
    next={...next,image:data.image,status:'manual',imageSource:String(data.source||'Import local').slice(0,500)};
   }else if(data.action==='notApplicable'){
    next.status='notApplicable';next.candidates=[];next.retryAt=0;
   }else if(data.action==='unlock'){
    next.status=next.image?'verified':'pending';
   }else if(data.action==='attempt'){
    if(prior?.status==='manual')return {error:'Image protégée.'};
    next={...next,status:data.status,retryAt:data.retryAt||0,candidates:data.candidates||[]};
   }else return {error:'Action inconnue.'};
   if(data.action==='merge'){
    next={...next,image:next.image||view.records.find(item=>item.id===data.from)?.image};
    const operation=state.history.at(-1);operation.destination={id,before:prior};
   }
   if(!next.title)return {error:'Renseignez le titre.'};
   state.records[id]=next;
   if(!['attempt','merge'].includes(data.action))state.history.push({table:'records',id,before:prior,after:next,source:'Correction manuelle',date:new Date().toISOString()});
  }
  state.revision=crypto.randomUUID();
  this.db.exec('INSERT INTO library_music_resources (id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(state));
  return {ok:true,revision:state.revision,id:savedId};
 }
 decorateMusicResource(item,state){
  const link=state.links[item.id];
  const albumKey=Object.hasOwn(link||{},'album')?link.album:this.musicResources.albumIdentity(item);
  const canonical=id=>{
   while(state.records[id]?.mergedInto)id=state.records[id].mergedInto;
   return id;
  };
  const albumResourceId=canonical(albumKey);
  const workName=screenWorkKey(item.work);
  const tags=item.playlists;
  const workType=tags.includes('films')||tags.includes('disney')?'film':tags.includes('series')?'series':tags.includes('cartoons')?'cartoon':tags.includes('tv')||tags.includes('shows')?'tv':tags.includes('ads')?'ads':'';
  const workResourceIds=(link?.work??(workName&&!item.workUnconfirmed&&workType?['work:'+workName+'|'+workType]:[])).map(canonical);
  const album=state.records[albumResourceId],cover=album?.image;
  const primaryWork=canonical(link?.primaryWork)||workResourceIds[0]||null;
  const context=state.records[primaryWork];
  const matchesGameWork=record=>record&&(record.id?.startsWith('work:'+workName+'|')||screenWorkKey(record.title)===workName);
  const gameContext=matchesGameWork(context)?context:workResourceIds.map(id=>state.records[id]).find(matchesGameWork);
  const poster=record=>record?.image&&this.musicResources.has(record.image)?record.image:null;
  return {...item,albumResourceId,workResourceIds,primaryWork,
   ...(album?.title?{album:album.title,albumArtist:album.artist||item.albumArtist}:{}),
   ...(!item.manualArtwork&&cover&&this.musicResources.has(cover)?{artwork:cover,sharedArtwork:true}:{}),
   ...(poster(context)?{workPoster:context.image,workPosterSource:context.imageSource||context.source}:context?.status==='notApplicable'||context&&!matchesGameWork(context)?{workPoster:null,workPosterSource:null}:{}),
   ...(poster(gameContext)?{gameWorkPoster:gameContext.image,gameWorkPosterSource:gameContext.imageSource||gameContext.source}:gameContext?.status==='notApplicable'?{gameWorkPoster:null,gameWorkPosterSource:null}:{})};
 }
 artworkRows(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_artwork'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,url FROM library_artwork').toArray().map(row=>[row.id,row.url]));
 }
 artworkInventory(_offset=0,local=false){
  const excluded=this.exclusions();
  const tracks=this.catalogView().filter(track=>!excluded.has(track.id));
  const localCovered=tracks.filter(t=>/^\/api\/music\/(artwork|resources|card-artwork)\//.test(t.artwork||'')).length;
  const mode=local?'local':'remote';
  this.db.exec('CREATE TABLE IF NOT EXISTS library_artwork_attempt (key TEXT PRIMARY KEY, retry_at INTEGER NOT NULL)');
  const attempts=new Map(this.db.exec('SELECT key,retry_at FROM library_artwork_attempt').toArray().map(row=>[row.key,row.retry_at]));
  const previews=local?new Map():this.previews(),pending=[];
  for(const entry of tracks){
   const {id,title,artist,localId,albumResourceId}=entry;
   if(local?(!localId||entry.manualArtwork||entry.sharedArtwork||entry.artwork?.startsWith('/api/music/artwork/')):entry.artwork)continue;
   const deezerId=previews.get(id)?.provider_id||entry.deezerId;
   const key=JSON.stringify([mode,local?localId:id,title,artist,deezerId||'',albumResourceId||'']);
   if((attempts.get(key)||0)>Date.now())continue;
   pending.push({id,title,artist,deezerId,localId,key});
  }
  return {total:tracks.length,covered:tracks.filter(t=>t.artwork).length,localCovered,scanTotal:pending.length,batch:pending.slice(0,local?2:5)};
 }
 rememberArtworkAttempts(rows){
  this.db.exec('CREATE TABLE IF NOT EXISTS library_artwork_attempt (key TEXT PRIMARY KEY, retry_at INTEGER NOT NULL)');
  for(const {key,status} of rows){
   const retryAt=status==='temporary'?Date.now()+3600000:Number.MAX_SAFE_INTEGER;
   this.db.exec('INSERT INTO library_artwork_attempt (key,retry_at) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET retry_at=excluded.retry_at',key,retryAt);
  }
 }
 saveArtwork(rows){
  if(!this.localAudio)return 0;
  const known=new Set(this.allTracks().map(t=>t.id));
  this.db.exec('CREATE TABLE IF NOT EXISTS library_artwork (id TEXT PRIMARY KEY, url TEXT NOT NULL)');
  let count=0;
  for(const row of rows){let url;try{url=new URL(row.url);}catch{continue;}if(!known.has(row.id)||url.protocol!=='https:'||!url.hostname.endsWith('.dzcdn.net')||url.username||url.password||url.port||url.href.length>500)continue;
   this.db.exec('INSERT INTO library_artwork (id,url) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url',row.id,url.href);count++;
  }return count;
 }
 manualCorrections(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_music_correction'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,data FROM library_music_correction').toArray().map(row=>[row.id,JSON.parse(row.data)]));
 }
 applyManualCorrection(track,correction){
  if(!correction)return track;
  const protectedFields=Object.keys(correction).filter(key=>key!=='fieldReviews');
  const item={...track,manualCorrection:protectedFields.length>0,protectedFields};
  for(const key of cardMetadataFields)if(Object.hasOwn(correction,key))item[key]=correction[key];
  if(correction.artwork){item.artwork=correction.artwork;item.manualArtwork=true;}
  if(correction.deezerVerification)item.deezerVerification=correction.deezerVerification;
  if(correction.deezerSharedArtwork&&correction.artwork===correction.deezerSharedArtwork.url)item.deezerSharedArtwork=correction.deezerSharedArtwork;
  if(correction.playlistMembership) item.playlistMembership=correction.playlistMembership;
  if(correction.rejectedVersions) item.rejectedVersions=correction.rejectedVersions;
  if(correction.deezerAssociation){item.deezerId=correction.deezerAssociation.id;item.deezerAssociation=correction.deezerAssociation;if(correction.deezerAssociation.selective&&correction.deezerAssociation.albumId)item.deezerAlbumId=correction.deezerAssociation.albumId;if(!correction.deezerAssociation.selective&&!Object.hasOwn(correction,'album')&&!item.album)item.album=correction.deezerAssociation.album;}
  if(correction.title!==undefined)item.title=correction.title;
  if(correction.artist!==undefined)item.artist=correction.artist;
  if(normalizeLibraryText(item.title)!==normalizeLibraryText(track.title)||normalizeLibraryText(item.artist)!==normalizeLibraryText(track.artist)){
   item.creditCorrected=true;
  }
  if(correction.year!==undefined||correction.originalYear){
   item.year=correction.year??correction.originalYear;item.proposedYear=0;item.yearSource='Correction manuelle';
   item.playlists=item.playlists.filter(id=>!validFilters.period.has(id));
   if(item.year)item.playlists=[...new Set([...item.playlists,decadeId(item.year-item.year%10),'year-'+item.year])];
  }
  if(correction.tags!==undefined){
   item.playlists=[...new Set([...item.playlists.filter(id=>!manualMusicTags.has(id)),...correction.tags])];
   item.classificationSource='Correction manuelle';item.classificationReview=false;
  }
  if(correction.screenTags!==undefined){
   item.playlists=[...new Set([...item.playlists.filter(id=>!screenPlaylistTags.has(id)),...correction.screenTags])];
   item.work=correction.work||null;item.workSource=correction.work?'Correction manuelle':null;item.workUnconfirmed=false;
  }
  item.search=normalizeLibraryText(item.title+' '+item.artist+' '+(item.work??''));
  return item;
 }
 saveMusicCorrection(id,changes,revision,asset,source,sameRecording=false){
  if(!this.localAudio)return {error:'Serveur local requis.'};
  const track=this.allTracks().find(t=>t.id===id);
  if(!track)return {error:'Titre introuvable.'};
  const prior=this.manualCorrections().get(id)||null;
  if(revision!==undefined&&revision!==JSON.stringify(prior))return {error:'Fiche modifiée depuis son ouverture. Rechargez-la.'};
  const result=this.validateMusicCorrection(track,changes,prior,sameRecording);
  if(result.error)return result;
  return this.writeCardCorrection(id,result.next,'manual',asset,source);
 }
 deezerEnrichmentCache(key){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_deezer_enrichment'").toArray().length)return null;
  const row=this.db.exec('SELECT data FROM library_deezer_enrichment WHERE key=?',key).toArray()[0];
  return row?JSON.parse(row.data):null;
 }
 rememberDeezerEnrichment(key,result){
  this.db.exec('CREATE TABLE IF NOT EXISTS library_deezer_enrichment (key TEXT PRIMARY KEY, data TEXT NOT NULL)');
  const record={...result,token:crypto.randomUUID(),checkedAt:new Date().toISOString()};
  const write=k=>this.db.exec('INSERT INTO library_deezer_enrichment (key,data) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data',k,JSON.stringify(record));
  write(key);if(record.hit)write(record.hit.id);
  return record;
 }
 applyDeezerEnrichment(id,key,token,revision,selected,confirmed){
  if(!this.localAudio||typeof revision!=='string')return {error:'Fiche locale requise.'};
  const card=this.cardTrack(id),prior=this.manualCorrections().get(id)||null;
  if(!card||card.revision!==revision)return {error:'Fiche modifiée. Rechargez-la avant de confirmer.'};
  const record=this.deezerEnrichmentCache(key);
  if(!record?.hit||record.token!==token)return {error:'Recherche modifiée. Relancez la comparaison.'};
  const hit=record.hit,track=card.track,proposal=enrichmentProposal(track,hit);
  if(!Array.isArray(selected)||selected.length>proposal.fields.length||selected.some(field=>!proposal.fields.some(row=>row.field===field&&row.selectable)))return {error:'Sélection invalide.'};
  if((proposal.warnings.length||proposal.fields.some(row=>selected.includes(row.field)&&row.protected&&row.changed))&&!confirmed)return {error:'Confirmez explicitement la version et les modifications protégées.'};
  const all=this.allTracks(),previews=this.previews(),raw=all.find(t=>t.id===id);
  if((selected.includes('deezerAssociation')||selected.includes('isrc'))&&all.some(t=>t.id!==id&&(
    selected.includes('deezerAssociation')&&(t.deezerId===hit.id||previews.get(t.id)?.provider_id===hit.id)||
    selected.includes('isrc')&&hit.isrc&&validRecordingIsrc(t.isrc)===hit.isrc)))return {error:'Cette référence Deezer ou cet ISRC appartient déjà à une autre fiche. Aucun doublon créé.'};
  if((selected.includes('title')||selected.includes('artist'))&&all.some(t=>t.id!==id&&normalizeLibraryText(t.title)===normalizeLibraryText(selected.includes('title')?hit.title:track.title)&&normalizeLibraryText(t.artist)===normalizeLibraryText(selected.includes('artist')?hit.artist:track.artist))&&
   (normalizeLibraryText(hit.title)!==normalizeLibraryText(track.title)||normalizeLibraryText(hit.artist)!==normalizeLibraryText(track.artist)))return {error:'Une fiche possède déjà ces crédits. Vérifiez les doublons avant de modifier le titre ou l’interprète.'};
  const changes=Object.fromEntries(proposal.fields.filter(row=>selected.includes(row.field)&&row.field!=='deezerAssociation').map(row=>[row.field,row.found]));
  // The audio association and the edition are explicit, not implicit side effects.
  const sameEdition=Boolean(hit.albumId&&(raw.deezerAssociation?.albumId||raw.deezerAlbumId)===hit.albumId);
  const editionAccepted=sameEdition||selected.includes('album');
  if(selected.includes('deezerAssociation'))changes.deezerAssociation={id:hit.id,hasPreview:Boolean(hit.preview),explicit:hit.explicit,albumId:editionAccepted?hit.albumId:raw.deezerAssociation?.albumId||raw.deezerAlbumId||null};
  const checked=Object.keys(changes).length?this.validateMusicCorrection(raw,changes,prior,confirmed):{next:{...prior}};
  if(checked.error)return checked;
  const next=checked.next;
  if(selected.includes('deezerAssociation')){next.deezerAssociation.selective=true;if(!sameEdition)delete next.deezerSharedArtwork;}
  if(selected.includes('album')&&!sameEdition)delete next.deezerSharedArtwork;
  if(selected.includes('artwork')&&hit.albumId&&(sameEdition||selected.includes('deezerAssociation')&&editionAccepted)&&!raw.releaseMbid&&!Object.hasOwn(this.musicResourceState().links[id]||{},'album'))next.deezerSharedArtwork={albumId:hit.albumId,url:hit.artwork};
  next.deezerVerification={link:hit.link,checkedAt:record.checkedAt,selected:[...new Set(selected)],statuses:Object.fromEntries(proposal.fields.map(row=>[row.field,row.status])),audio:hit.preview?'found':'missing'};
  return this.writeCardCorrection(id,next,'deezer-enrichment',null,'Deezer · sélection confirmée');
 }
 cardHistory(id){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_card_history'").toArray().length)return [];
  return this.db.exec('SELECT seq,created,action,data FROM library_card_history WHERE track_id=? ORDER BY seq DESC LIMIT 50',id).toArray().map(row=>({seq:row.seq,created:row.created,action:row.action,...JSON.parse(row.data)}));
 }
 cardTrack(id){
  const raw=this.allTracks().find(t=>t.id===id);
  if(!raw)return null;
  const catalog=this.catalogView(), track=catalog.find(t=>t.id===id)||raw;
  const excluded=this.exclusions();
  const related=predicate=>catalog.filter(t=>t.id!==id&&!excluded.has(t.id)&&predicate(t)).map(({id,title,artist})=>({id,title,artist}));
  const edition=track.albumResourceId||track.releaseMbid?.toLowerCase();
  const workKey=track.work&&!track.workUnconfirmed&&screenWorkKey(track.work);
  const albumTracks=edition?related(t=>(t.albumResourceId||t.releaseMbid?.toLowerCase())===edition):[];
  const workTracks=track.workResourceIds?.length?related(t=>t.workResourceIds?.some(id=>track.workResourceIds.includes(id))):workKey?related(t=>!t.workUnconfirmed&&screenWorkKey(t.work)===workKey&&
   t.playlists.some(tag=>screenPlaylistTags.has(tag)&&track.playlists.includes(tag))):[];
  const previews=this.previews();
  const group=track.versionGroup||track.id;
  const versionTracks=catalog.filter(t=>t.id!==id&&!excluded.has(t.id)&&
   (t.id===track.confirmedCover?.originalId||t.confirmedCover?.originalId===track.id||(track.compositionMbid&&t.compositionMbid===track.compositionMbid)||(t.versionGroup||t.id)===group||((track.versionType||t.versionType)&&(track.versionType!==t.versionType||distinctRecording(track,t))&&compositionCandidate(t)===compositionCandidate(track)))).map(t=>({
    id:t.id,title:t.title,artist:t.artist,year:t.year||null,versionType:t.versionType||null,
    relation:t.id===track.confirmedCover?.originalId?'Original validé':t.confirmedCover?.originalId===track.id?'Reprise validée':(t.versionGroup||t.id)===group||track.compositionMbid&&t.compositionMbid===track.compositionMbid?'Association validée':'Correspondance à confirmer',
    audio:this.previewInfo(previews,t).preview?.preview||null
   }));
  const prior=this.manualCorrections().get(id)||null;
  const playlists=this.savedPlaylists();
  const matcher=this.playlistMatcher(new Map(playlists.map(p=>[p.id,p])));
  const saved=playlists.map(p=>({id:p.id,name:p.name,imported:Boolean(p.imported),member:matcher(p.id)(track)}));
  return {track:{...Object.fromEntries(cardMetadataFields.map(key=>[key,null])),...this.describe(track),...this.previewInfo(previews,track),...this.previewRetryInfo(this.previewRetryRows(),id)},localId:track.localId||null,revision:JSON.stringify(prior),history:this.cardHistory(id),albumTracks,workTracks,versionTracks,savedPlaylists:saved,reviews:prior?.fieldReviews||{},deezerMetadata:track.deezerAssociation||null,deezerVerification:track.deezerVerification||null};
 }
 writeCardCorrection(id,next,action,asset,source='Correction manuelle'){
  const track=this.allTracks().find(t=>t.id===id);
  if(!track)return {error:'Titre introuvable.'};
  const prior=this.manualCorrections().get(id)||null;
  if(JSON.stringify(prior)===JSON.stringify(next))return {ok:true,unchanged:true};
  if(!this.seriesTransaction)this.db.exec('BEGIN IMMEDIATE');
  try{
   if(asset){
    this.db.exec('CREATE TABLE IF NOT EXISTS library_card_artwork (id TEXT PRIMARY KEY, data BLOB NOT NULL)');
    this.db.exec('INSERT OR IGNORE INTO library_card_artwork VALUES (?,?)',asset.id,asset.bytes);
   }
   this.db.exec('CREATE TABLE IF NOT EXISTS library_music_correction (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
   this.db.exec('CREATE TABLE IF NOT EXISTS library_card_history (seq INTEGER PRIMARY KEY AUTOINCREMENT, track_id TEXT NOT NULL, created TEXT NOT NULL, action TEXT NOT NULL, data TEXT NOT NULL)');
   this.db.exec('CREATE INDEX IF NOT EXISTS library_card_history_track ON library_card_history(track_id,seq)');
   if(next&&Object.keys(next).length)this.db.exec('INSERT INTO library_music_correction (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',id,JSON.stringify(next));
   else this.db.exec('DELETE FROM library_music_correction WHERE id=?',id);
   const after=this.allTracks().find(t=>t.id===id);
   if(!after)throw Error('Titre introuvable après correction.');
   const keys=[...new Set([...Object.keys(prior||{}),...Object.keys(next||{})])];
   const effective=(item,key)=>key==='playlistMembership'?Object.entries(item.playlistMembership||{}).map(([id,included])=>id+(included?' (+)':' (−)')):key==='tags'?item.playlists.filter(x=>manualMusicTags.has(x)):key==='screenTags'?item.playlists.filter(x=>screenPlaylistTags.has(x)):key==='deezerAssociation'?item.deezerId??null:key==='deezerVerification'?item.deezerVerification?.link??null:key==='deezerSharedArtwork'?item.deezerSharedArtwork?.url??null:item[key]??null;
   const changes=keys.filter(key=>key!=='fieldReviews').filter(key=>Object.hasOwn(prior||{},key)!==Object.hasOwn(next||{},key)||JSON.stringify(prior?.[key])!==JSON.stringify(next?.[key])).map(key=>({field:key,before:effective(track,key),after:effective(after,key),protectedBefore:Object.hasOwn(prior||{},key),protectedAfter:Object.hasOwn(next||{},key)}));
   if(JSON.stringify(prior?.fieldReviews)!==JSON.stringify(next?.fieldReviews)){
    const before=prior?.fieldReviews||{},after=next?.fieldReviews||{};
    for(const field of new Set([...Object.keys(before),...Object.keys(after)])){
     if(JSON.stringify(before[field])!==JSON.stringify(after[field]))changes.push({
      field:'review:'+field,before:before[field]?.status??null,after:after[field]?.status??null,
      protectedBefore:false,protectedAfter:false
     });
    }
   }
   this.db.exec('INSERT INTO library_card_history (track_id,created,action,data) VALUES (?,?,?,?)',id,new Date().toISOString(),action,JSON.stringify({prior,next,changes,source}));
   if(!this.seriesTransaction)this.db.exec('COMMIT');return {ok:true};
  }catch(error){if(!this.seriesTransaction)this.db.exec('ROLLBACK');throw error;}
 }
 changeCardProtection(id,action,field,revision){
  if(!this.localAudio)return {error:'Serveur local requis.'};
  const prior=this.manualCorrections().get(id)||null;
  if(revision!==JSON.stringify(prior))return {error:'Cette fiche a changé. Rechargez-la avant de continuer.'};
  if(action==='restore'){
   const latest=this.cardHistory(id)[0];
   if(!latest||JSON.stringify(latest.next)!==JSON.stringify(prior))return {error:'Restauration impossible : les corrections ont changé depuis cet historique.'};
   return this.writeCardCorrection(id,latest.prior,'restore');
  }
  if(!prior||!Object.hasOwn(prior,field))return {error:'Champ non protégé.'};
  const next={...prior};delete next[field];
  if(['screenTags','work'].includes(field)){delete next.screenTags;delete next.work;}
  return this.writeCardCorrection(id,Object.keys(next).length?next:null,'unlock');
 }
 validateMusicCorrection(track,changes,previous,sameRecording=false){
  if(!changes||typeof changes!=='object'||Array.isArray(changes)||Object.keys(changes).some(key=>!['title','artist','year','tags','screenTags','work','artwork','deezerAssociation','playlistMembership','rejectedVersions','fieldReview',...cardMetadataFields].includes(key)))return {error:'Correction invalide.'};
  const next={...previous};
  if(Object.hasOwn(changes,'fieldReview')){
   const {field,status,source}=changes.fieldReview||{};
   if(!cardReviewFields.has(field)||!cardReviewStates.has(status)||typeof source!=='string'||source.trim().length>240){
    return {error:'Vérification de champ invalide.'};
   }
   if(status==='verified'&&!source.trim())return {error:'Indiquez la source qui confirme l’information.'};
   if(previous&&Object.hasOwn(previous,field))return {error:'Cette information est déjà validée manuellement.'};
   next.fieldReviews={...previous?.fieldReviews,[field]:{status,source:source.trim(),at:new Date().toISOString()}};
  }
  if(Object.hasOwn(changes,'playlistMembership')){
   const entries=Object.entries(changes.playlistMembership||{});
   const known=new Set(this.savedPlaylists().map(p=>p.id));
   if(!entries.length||entries.length>100||entries.some(([id,value])=>!known.has(id)||typeof value!=='boolean'))return {error:'Association de playlist invalide.'};
   next.playlistMembership={...previous?.playlistMembership,...Object.fromEntries(entries)};
  }
  if(Object.hasOwn(changes,'rejectedVersions')){
   const ids=changes.rejectedVersions;
   if(!Array.isArray(ids)||ids.length>100||ids.some(id=>typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)))return {error:'Version liée invalide.'};
   next.rejectedVersions=[...new Set(ids)];
  }
  if(Object.hasOwn(changes,'artwork')){
   const url=cardArtworkUrl(changes.artwork);
   if(!url)return {error:'Adresse de pochette HTTPS invalide.'};
   next.artwork=url;delete next.deezerSharedArtwork;
  }
  if(Object.hasOwn(changes,'deezerAssociation')){
   const {id,hasPreview,explicit,album,albumId,isrc,releaseYear,artwork}=changes.deezerAssociation||{};
   if(typeof id!=='string'||!/^\d{1,20}$/.test(id)||typeof hasPreview!=='boolean'||typeof explicit!=='boolean')return {error:'Association Deezer invalide.'};
   next.deezerAssociation={id,hasPreview,explicit,albumId:/^\d{1,20}$/.test(albumId||'')?String(albumId):null,album:typeof album==='string'?album.slice(0,180):null,
    isrc:typeof isrc==='string'?isrc.slice(0,24):null,releaseYear:Number.isInteger(releaseYear)?releaseYear:null,
    artwork:typeof artwork==='string'&&artwork.startsWith('https://')?cardArtworkUrl(artwork):null};
  }
  if(changes.versionGroup!=null){const tracks=this.allTracks();const anchor=tracks.find(t=>t.id===changes.versionGroup);if(!anchor||anchor.id===track.id||this.exclusions().has(anchor.id)||anchor.versionGroup&&anchor.versionGroup!==anchor.id||tracks.some(t=>t.versionGroup===track.id))return {error:'Choisissez une fiche de référence valide.'};}
  for(const key of cardMetadataFields){if(!Object.hasOwn(changes,key))continue;const checked=validateCardValue(key,changes[key]);if(checked.error)return checked;next[key]=checked.value;}
  for(const key of ['title','artist']){
   if(!Object.hasOwn(changes,key))continue;
   const value=changes[key];
   if(typeof value!=='string'||!value.trim()||value.trim().length>180)return {error:'Titre ou interprète invalide.'};
   if(normalizeLibraryText(value)!==normalizeLibraryText(track[key])&&!sameRecording){
    return {error:'Confirmez que vous corrigez le nom du même enregistrement.'};
   }
   next[key]=value.trim();
  }
  if(Object.hasOwn(changes,'year')){
   if(!Number.isInteger(changes.year)||changes.year!==0&&(changes.year<1900||changes.year>new Date().getFullYear()))return {error:'Année invalide.'};
   next.year=changes.year;
  }
  if(Object.hasOwn(changes,'tags')){
   if(!Array.isArray(changes.tags)||changes.tags.length>manualMusicTags.size||changes.tags.some(tag=>typeof tag!=='string'||!manualMusicTags.has(tag)))return {error:'Playlist non modifiable dans cette fiche.'};
   next.tags=[...new Set(changes.tags)];
  }
  if(Object.hasOwn(changes,'screenTags')||Object.hasOwn(changes,'work')){
   const tags=Object.hasOwn(changes,'screenTags')?changes.screenTags:track.playlists.filter(id=>screenPlaylistTags.has(id));
   const work=Object.hasOwn(changes,'work')?changes.work:track.work||'';
   if(!Array.isArray(tags)||tags.length>screenPlaylistTags.size||tags.some(tag=>!screenPlaylistTags.has(tag))||typeof work!=='string'||work.trim().length>180)return {error:'Association cinéma/TV invalide.'};
   if(tags.length&&!work.trim())return {error:'Renseignez le film, la série ou l’émission associée.'};
   if(!tags.length&&work.trim())return {error:'Choisissez au moins une catégorie cinéma/TV, ou effacez l’œuvre.'};
   next.screenTags=[...new Set(tags)];next.work=work.trim();
  }
  if(!Object.keys(next).length)return {error:'Aucune correction.'};
  return {next};
 }
 classificationBase(t,version=1,previews=new Map()){
  const original={title:t.title,artist:t.artist,year:t.year||0,tags:t.playlists.filter(id=>manualMusicTags.has(id)).sort(),screenTags:t.playlists.filter(id=>screenPlaylistTags.has(id)).sort(),work:t.work||''};
  if(version===1)return original;
  const remote=this.previewInfo(previews,{...t,localId:null});
  const providerId=remote.preview?.id||t.deezerId||previews.get(t.id)?.provider_id||null;
  const artworkUrl=typeof t.artwork==='string'&&t.artwork.startsWith('https://')?cardArtworkUrl(t.artwork):null;
  return {...original,metadata:Object.fromEntries(externalMetadataFields.map(key=>[key,t[key]??null])),
   media:{deezerId:providerId,deezerLink:providerId?'https://www.deezer.com/track/'+providerId:null,
    previewUrl:remote.preview?.preview||null,audioStatus:remote.audioStatus||(remote.preview?'linked':'unknown'),
    artworkUrl,localArtwork:!!t.artwork&&!artworkUrl,localAudio:Boolean(t.localId&&this.musicAssistant?.hasAudio(t.localId))},
   protectedFields:(t.protectedFields||[]).slice().sort()};
 }
 classificationExport({scope='all',playlists=[],offset=0,limit=500}={}){
  if(!this.localAudio||!['all','review','new','selection','media'].includes(scope)||![0,100,250,500].includes(limit)||!Number.isSafeInteger(offset)||offset<0||!Array.isArray(playlists)||playlists.length>100||playlists.some(id=>typeof id!=='string'||!isPlaylist(id))||scope==='selection'&&!playlists.length)return {error:'Paramètres d’export invalides.'};
  const previews=this.previews(),retries=this.previewRetryRows(),excluded=this.exclusions(),corrections=this.manualCorrections(),imported=new Set(this.importState().tracks.filter(t=>!tracksById.has(t.id)).map(t=>t.id));
  let tracks=this.allTracks().filter(t=>!excluded.has(t.id));
  if(scope==='media')tracks=tracks.filter(t=>!t.artwork||!this.previewInfo(previews,{...t,localId:null}).preview||retries.has(t.id));
  if(scope==='review')tracks=tracks.filter(t=>t.classificationReview||!t.year||t.workUnconfirmed||!t.playlists.some(id=>validFilters.genres.has(id)));
  if(scope==='new')tracks=tracks.filter(t=>imported.has(t.id)&&!corrections.has(t.id));
  if(scope==='selection'){
   const ids=new Set();
   for(const id of playlists){const rows=this.matches({playlists:[id],filters:{}});if(!rows)return {error:'Playlist inconnue.'};for(const t of rows)ids.add(t.id);}
   tracks=tracks.filter(t=>ids.has(t.id));
  }
  const total=tracks.length,end=limit?Math.min(total,offset+limit):total;
  return {schema:'declic-classification-export-v2',exportedAt:new Date().toISOString(),scope,total,offset,next:end<total?end:null,
   instructions:[
    'Tu es documentaliste musical pour Déclic Party. Vérifie les enregistrements exacts, pas seulement les artistes. Recherche des sources fiables (MusicBrainz, Discogs, éditeurs, classements, crédits officiels). N’invente rien.',
    'Retourne exclusivement un fichier JSON schema declic-classification-patch-v2 avec corrections et observations facultatives. Copie id et base EXACTEMENT depuis le titre exporté. changes contient uniquement les champs modifiés; ignore les titres inchangés. Chaque correction contient confidence (high, medium ou low), sources (URLs HTTPS) et reason (justification courte).',
    'Année = première sortie de CET enregistrement, jamais réédition ni année du film par défaut. Ne change pas une date certaine sans preuve. Les décennies sont recalculées automatiquement.',
    'tags = liste complète des catégories musicales éditables après correction; conserve les tags valides existants, ajoute uniquement ceux justifiés. Plusieurs genres sont possibles. fr/intl représentent les catégories éditoriales français/francophone et international; ne déduis pas la langue ou l’origine du seul nom. Les catégories ambiance/hits demandent une justification documentée et non le seul genre.',
    'screenTags = liste complète des catégories écran après correction; fournir work (œuvre exacte) avec toute modification de screenTags ou work. Ne confonds pas reprise, usage dans un film et chanson créée pour un film. Disney/Pixar uniquement sur association confirmée.',
    'Utilise les champs éditables de reference. Pour les métadonnées descriptives (album, langue, pays, genres, thème, etc.), propose seulement des valeurs sourcées et jamais nulles. Pour la difficulté (easy, medium, hard) et la popularité (niche, known, hit), indique qu’il s’agit d’estimations éditoriales. Ne confonds pas les dates de sortie et les dates d’enregistrement.',
    'Pour compléter un extrait ou une pochette manquants, propose changes.deezerId (identifiant numérique sous forme de chaîne) et/ou changes.artwork=true. Si une pochette est demandée sans deezerId, le studio utilisera l’identifiant déjà associé. Cite la page Deezer du titre exact. Le studio vérifiera les métadonnées officielles et construira une adresse stable d’extrait si disponible ; aucune URL audio directe ou pochette arbitraire n’est acceptée. Ne propose pas de remplacer un média déjà présent. Un seul fichier de retour suffit. Le studio traite les références par lots automatiques.',
    'Ne modifie pas les identifiants internes, fichiers MP3, exclusions, playlists personnalisées, catégories mix, relations original/reprise ou paramètres de jeu. Signale les doublons, autres versions et médias déjà présents mais suspects dans observations. Aucun téléchargement audio.',
    'Respecte les corrections manuelles; une contradiction documentée doit rester une observation. Ne transforme pas une valeur inconnue en supposition. Les sources doivent étayer tous les champs modifiés. Les corrections incertaines doivent être signalées et non appliquées automatiquement.'
   ],
   reference:{categories:libraryGroups().map(g=>({id:g.id,name:g.name,playlists:g.playlists.map(({id,name})=>({id,name}))})),editableTags:[...manualMusicTags],editableScreenTags:[...screenPlaylistTags],editableFields:[...externalClassificationFields,...externalMetadataFields,...externalMediaFields],values:{versionType:[...cardVersions],releaseType:[...cardReleaseTypes],estimatedDifficulty:['easy','medium','hard'],cataloguePopularity:['niche','known','hit']}},
   responseExample:{schema:'declic-classification-patch-v2',corrections:[{id:'COPIER_ID',base:{title:'COPIER_TITRE',artist:'COPIER_ARTISTE',year:0,tags:[],screenTags:[],work:'',metadata:Object.fromEntries(externalMetadataFields.map(key=>[key,null])),media:{deezerId:null,deezerLink:null,previewUrl:null,audioStatus:'unknown',artworkUrl:null,localArtwork:false,localAudio:false},protectedFields:[]},changes:{year:1985},confidence:'high',sources:['https://example.org/source-a-remplacer'],reason:'Première sortie documentée'}],observations:[]},
   tracks:tracks.slice(offset,end).map(t=>{const d=this.describe(t);return {id:t.id,base:this.classificationBase(t,2,previews),...this.previewRetryInfo(retries,t.id),deezerCheckedAt:t.deezerVerification?.checkedAt||null,manualCorrection:corrections.has(t.id),manualFields:Object.keys(corrections.get(t.id)||{}),album:d.album,isrc:d.isrc,deezerId:d.deezerId||null,genreLabels:d.genreLabels,playlists:d.playlists,origins:d.origins,genres:d.genres,yearSource:d.yearSource,proposedYear:d.proposedYear,workSource:d.workSource||null,workUnconfirmed:!!d.workUnconfirmed,classificationReview:d.classificationReview,classificationSource:d.classificationSource,confirmedCover:d.confirmedCover,source:d.source,localFile:d.localFile};})};
 }
 classificationMediaChanges(track,current,changes,verifiedMedia){
  const hasId=Object.hasOwn(changes,'deezerId'),wantArtwork=Object.hasOwn(changes,'artwork');
  if(!hasId&&!wantArtwork)return {};
  const providerId=hasId?changes.deezerId:current.media.deezerId;
  if(typeof providerId!=='string'||!/^\d{1,20}$/.test(providerId)||wantArtwork&&changes.artwork!==true)return {error:'Identifiant Deezer numérique ou demande de pochette invalide.'};
  const hit=verifiedMedia[providerId];
  if(!hit||hit.id!==providerId)return {error:'Métadonnées Deezer indisponibles ou non vérifiées. Réessayez.'};
  if(normalizeLibraryText(hit.title)!==normalizeLibraryText(track.title)||normalizeLibraryText(hit.artist)!==normalizeLibraryText(track.artist)||distinctRecording(track,hit)||(inferVersion(track)&&!['studio','cover'].includes(inferVersion(track))&&!inferVersion(hit)&&!track.isrc)||
     track.isrc&&validRecordingIsrc(track.isrc)!==validRecordingIsrc(hit.isrc)||
     changes.isrc&&validRecordingIsrc(String(changes.isrc).replace(/-/g,''))!==validRecordingIsrc(hit.isrc))return {error:'Enregistrement Deezer différent ou incertain. Vérifiez la fiche manuellement.'};
  if(hasId){
   if(current.media.deezerId&&current.media.deezerId!==providerId)return {error:'Association Deezer existante protégée.'};
   if(!hit.preview&&!wantArtwork)return {error:'Le fournisseur n’annonce aucun extrait pour ce titre.'};
   delete changes.deezerId;
   if(!current.media.previewUrl&&hit.preview)changes.deezerAssociation={id:providerId,hasPreview:true,explicit:hit.explicit,albumId:track.deezerAssociation?.albumId||track.deezerAlbumId||null};
  }
  if(wantArtwork){
   if(track.artwork)return {error:'Pochette existante protégée.'};
   if(!hit.artwork)return {error:'Le fournisseur n’annonce aucune pochette.'};
   if(track.album&&normalizeLibraryText(track.album)!==normalizeLibraryText(hit.album||'')||
      changes.album&&normalizeLibraryText(changes.album)!==normalizeLibraryText(hit.album||'')||
      (track.deezerAlbumId||track.deezerAssociation?.albumId)&&(track.deezerAssociation?.albumId||track.deezerAlbumId)!==hit.albumId)return {error:'Édition de la pochette différente ou incertaine.'};
   changes.artwork=hit.artwork;
  }
  return {hit};
 }
 classificationHistory(){
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_classification_history'").toArray().length)return [];
  return this.db.exec('SELECT id,created,count,undone FROM library_classification_history ORDER BY id DESC LIMIT 50').toArray();
 }
 classificationPlan(bundle,allowManual=false,verifiedMedia={}){
  const version=bundle?.schema==='declic-classification-patch-v2'?2:1;
  if(!bundle||!['declic-classification-patch-v1','declic-classification-patch-v2'].includes(bundle.schema)||!Array.isArray(bundle.corrections)||bundle.corrections.length>10000)return {error:'Format de retour IA invalide (10 000 corrections maximum).'};
  const byId=new Map(this.allTracks().map(t=>[t.id,t])),excluded=this.exclusions(),previous=this.manualCorrections(),previews=this.previews(),seen=new Set(),duplicates=new Set(),rows=[];
  const claims=new Map(),existing=new Map();
  const addClaim=(index,key,id)=>{const owners=index.get(key)||new Set();owners.add(id);index.set(key,owners);return owners;};
  if(version===2)for(const t of byId.values()){
   for(const value of [t.deezerId,previews.get(t.id)?.provider_id])if(value)addClaim(existing,'deezer:'+value,t.id);
   if(validRecordingIsrc(t.isrc))addClaim(existing,'isrc:'+validRecordingIsrc(t.isrc),t.id);
   if(t.recordingMbid)addClaim(existing,'mbid:'+t.recordingMbid.toLowerCase(),t.id);
  }
  const claimed=(kind,value,id)=>{
   if(!value)return false;
   const key=kind+':'+value;addClaim(claims,key,id);
   const owners=existing.get(key);return Boolean(owners&&(owners.size>1||!owners.has(id)));
  };
  for(const entry of bundle.corrections){
   const id=typeof entry?.id==='string'?entry.id:'', track=byId.get(id);
   const row={id,title:track?.title||'',artist:track?.artist||'',status:'invalid',reason:''};rows.push(row);
   if(!id||seen.has(id)){duplicates.add(id);row.reason='Identifiant absent ou doublon.';continue;}seen.add(id);
   if(!track||excluded.has(id)){row.reason='Titre absent ou exclu.';continue;}
   const current=this.classificationBase(track,version,previews);
   if(!entry.base||typeof entry.base!=='object'||Array.isArray(entry.base)||!sameExternalSnapshot(current,entry.base)){row.status='conflict';row.reason='Fiche modifiée depuis l’export ou base incomplète.';continue;}
   if(previous.has(id)&&!allowManual){row.status='protected';row.reason='Correction manuelle protégée.';continue;}
   if(!['high','medium','low'].includes(entry.confidence)||typeof entry.reason!=='string'||!entry.reason.trim()||entry.reason.length>1000||!Array.isArray(entry.sources)||!entry.sources.length||entry.sources.length>10||entry.sources.some(s=>typeof s!=='string'||s.length>1000||!/^https:\/\/[^\s]+$/i.test(s))){row.reason='Justification, confiance ou sources HTTPS manquantes.';continue;}
   if(!entry.changes||typeof entry.changes!=='object'||Array.isArray(entry.changes)||!Object.keys(entry.changes).length){row.reason='Aucune modification.';continue;}
   if((Object.hasOwn(entry.changes,'screenTags')||Object.hasOwn(entry.changes,'work'))&&(!Object.hasOwn(entry.changes,'screenTags')||!Object.hasOwn(entry.changes,'work'))){row.reason='L’œuvre et les catégories écran doivent être fournies ensemble.';continue;}
   if(entry.changes.year===0&&track.year){row.reason='Effacement d’une année connue refusé.';continue;}
   const allowed=version===2?[...externalClassificationFields,...externalMetadataFields,...externalMediaFields]:externalClassificationFields;
   if(Object.keys(entry.changes).some(key=>!allowed.includes(key))){row.reason='Champ non modifiable par cet import IA.';continue;}
   const changes={...entry.changes};let mediaHit;
   if(version===2){
    if(externalMetadataFields.some(key=>Object.hasOwn(changes,key)&&(changes[key]===null||changes[key]===''||Array.isArray(changes[key])&&!changes[key].length))){row.reason='Effacement de métadonnée refusé.';continue;}
    const media=this.classificationMediaChanges(track,current,changes,verifiedMedia);
    if(media.error){row.reason=media.error;continue;}mediaHit=media.hit;
    if(Object.hasOwn(changes,'isrc')){
     const isrc=validRecordingIsrc(String(changes.isrc).replace(/-/g,''));
     if(isrc&&((track.isrc&&validRecordingIsrc(track.isrc)!==isrc)||claimed('isrc',isrc,id))){row.reason='ISRC existant différent ou déjà associé à une autre fiche.';continue;}
    }
    if(Object.hasOwn(changes,'recordingMbid')&&typeof changes.recordingMbid==='string'){
     const mbid=changes.recordingMbid.toLowerCase();
     if((track.recordingMbid&&track.recordingMbid.toLowerCase()!==mbid)||claimed('mbid',mbid,id)){row.reason='Identifiant MusicBrainz déjà associé ou différent.';continue;}
    }
    if(changes.deezerAssociation&&claimed('deezer',changes.deezerAssociation.id,id)){row.reason='Référence Deezer déjà attribuée à une autre fiche.';continue;}
   }
   if(!Object.keys(changes).length){row.status='unchanged';row.reason='Aucun changement effectif.';continue;}
   const validated=this.validateMusicCorrection(track,changes,previous.get(id));
   if(validated.error){row.reason=validated.error;continue;}
   if(changes.deezerAssociation)validated.next.deezerAssociation.selective=true;
   if(mediaHit&&(changes.deezerAssociation||changes.artwork)){
    const fields=[...(changes.deezerAssociation?['deezerAssociation']:[]),...(changes.artwork?['artwork']:[])];
    const previousVerification=track.deezerVerification||{};
    validated.next.deezerVerification={...previousVerification,link:mediaHit.link,checkedAt:new Date().toISOString(),
     selected:[...new Set([...(previousVerification.selected||[]),...fields])],
     statuses:{...previousVerification.statuses,...Object.fromEntries(fields.map(key=>[key,'found']))},audio:mediaHit.preview?'found':'missing'};
   }
   const after=this.classificationBase(this.applyManualCorrection(track,validated.next),version,previews);
   if(sameExternalSnapshot({...current,protectedFields:null},{...after,protectedFields:null})){row.status='unchanged';row.reason='Aucun changement effectif.';continue;}
   Object.assign(row,{status:'ready',before:current,after,confidence:entry.confidence,sources:entry.sources,reason:entry.reason,prior:previous.get(id)||null,next:validated.next});
  }
  for(const owners of claims.values())if(owners.size>1)for(const id of owners)duplicates.add(id);
  for(const r of rows)if(duplicates.has(r.id)){r.status='invalid';r.reason='Identifiant interne ou référence musicale dupliqué dans le fichier.';delete r.next;delete r.prior;}
  return {rows,observationCount:Array.isArray(bundle.observations)?bundle.observations.length:0};
 }
 classificationInspect(bundle,allowManual=false,verifiedMedia={}){
  const plan=this.classificationPlan(bundle,allowManual,verifiedMedia);if(plan.error)return plan;
  return {rows:plan.rows.map(({prior,next,...row})=>row),observationCount:plan.observationCount};
 }
 classificationApply(bundle,selected,allowManual=false,verifiedMedia={}){
  if(!this.localAudio||!Array.isArray(selected)||!selected.length||selected.length>10000||selected.some(id=>typeof id!=='string')||new Set(selected).size!==selected.length)return {error:'Sélection invalide.'};
  const plan=this.classificationPlan(bundle,allowManual,verifiedMedia);if(plan.error)return plan;
  const ids=new Set(selected), rows=plan.rows.filter(r=>ids.has(r.id)&&r.status==='ready');
  if(rows.length!==ids.size)return {error:'Des fiches sélectionnées ne sont plus valides. Relancez la prévisualisation.'};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('CREATE TABLE IF NOT EXISTS library_music_correction (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
   this.db.exec('CREATE TABLE IF NOT EXISTS library_classification_history (id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT NOT NULL, count INTEGER NOT NULL, data TEXT NOT NULL, undone INTEGER NOT NULL DEFAULT 0)');
   for(const row of rows)this.db.exec('INSERT INTO library_music_correction (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',row.id,JSON.stringify(row.next));
   this.db.exec('INSERT INTO library_classification_history (created,count,data) VALUES (?,?,?)',new Date().toISOString(),rows.length,JSON.stringify(rows.map(({id,prior,next,confidence,sources,reason})=>({id,prior,next,confidence,sources,reason}))));
   this.db.exec('COMMIT');return {ok:true,applied:rows.length};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 classificationUndo(){
  if(!this.localAudio||!this.classificationHistory().some(h=>!h.undone))return {error:'Aucun import à annuler.'};
  const history=this.db.exec('SELECT id,data FROM library_classification_history WHERE undone=0 ORDER BY id DESC LIMIT 1').toArray()[0], rows=JSON.parse(history.data),current=this.manualCorrections();
  if(rows.some(r=>JSON.stringify(current.get(r.id)||null)!==JSON.stringify(r.next)))return {error:'Des fiches ont été modifiées depuis cet import. Annulation bloquée pour conserver ces modifications.'};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   for(const r of rows)if(r.prior)this.db.exec('UPDATE library_music_correction SET data=? WHERE id=?',JSON.stringify(r.prior),r.id);else this.db.exec('DELETE FROM library_music_correction WHERE id=?',r.id);
   this.db.exec('UPDATE library_classification_history SET undone=1 WHERE id=?',history.id);
   this.db.exec('COMMIT');return {ok:true,restored:rows.length};
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 resetMusicCorrection(id){
  if(!this.localAudio||!this.allTracks().some(t=>t.id===id))return false;
  return this.writeCardCorrection(id,null,'reset').ok===true;
 }
 curatedCoverPairs(id){
  // Most tracks do not belong to the existing editorial list; avoid scanning the whole library for them.
  if(!CURATED_COVER_PAIRS.some(([name,cover,original,originalTitle,providerTitle])=>id===recordingKey(providerTitle||name,cover)||id===recordingKey(originalTitle||name,original)))return [];
  const tracks=this.allTracks(),byKey=new Map(),excluded=this.exclusions();
  const standard=t=>!t.versionType||['studio','radio','remaster'].includes(t.versionType);
  for(const t of tracks){
   const key=recordingKey(t.title,t.artist),same=byKey.get(key)||[];
   same.push(t);byKey.set(key,same);
  }
  const exact=(title,artist)=>{
   const rows=byKey.get(recordingKey(title,artist))||[];
   return rows.length===1&&!excluded.has(rows[0].id)&&standard(rows[0])?rows[0]:null;
  };
  const pairs=new Map();
  for(const [name,coverArtist,originalArtist,originalTitle,providerTitle] of CURATED_COVER_PAIRS){
   const cover=exact(providerTitle||name,coverArtist),original=exact(originalTitle||name,originalArtist);
   if(!cover||!original||cover.id===original.id||!cover.year||!original.year||original.year>=cover.year)continue;
   pairs.set(cover.id+'|'+original.id,{cover,original});
  }
  const all=[...pairs.values()];
  return all.filter(p=>p.cover.id===id||p.original.id===id&&all.filter(q=>q.cover.id===p.cover.id).length===1);
 }
 coverRejected(id){
  return this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_cover_rejection'").toArray().length&&this.db.exec('SELECT 1 FROM library_cover_rejection WHERE cover_id=?',id).toArray().length>0;
 }
 writeCoverPair(coverId,originalId,{automatic=false,curated=false}={}){
  const tracks=new Map(this.allTracks().map(t=>[t.id,t])),excluded=this.exclusions();
  const cover=tracks.get(coverId),original=tracks.get(originalId);
  if(!cover||!original||excluded.has(coverId)||excluded.has(originalId)||coverId===originalId)return {error:'Ajoutez les deux versions à la bibliothèque avant de confirmer.'};
  if(automatic&&this.coverRejected(coverId))return {error:'Association précédemment retirée manuellement.'};
  if(verifiedCoverKeys.has(cover.artist+'|'+cover.title)&&!curated&&!this.curatedCoverPairs(coverId).some(p=>p.cover.id===coverId&&p.original.id===originalId))return {error:'Cette reprise appartient déjà au catalogue vérifié.'};
  const prior=this.confirmedCoverRows();
  if(prior.has(coverId)&&prior.get(coverId)!==originalId||prior.has(originalId)||[...prior.values()].includes(coverId))return {error:'Cette relation contredit une paire déjà validée.'};
  if(prior.get(coverId)===originalId)return {ok:true,coverId,originalId,already:true};
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('CREATE TABLE IF NOT EXISTS library_cover_confirmation (cover_id TEXT PRIMARY KEY, original_id TEXT NOT NULL)');
   this.db.exec('INSERT INTO library_cover_confirmation (cover_id,original_id) VALUES (?,?) ON CONFLICT(cover_id) DO UPDATE SET original_id=excluded.original_id',coverId,originalId);
   if(!automatic&&this.coverRejected(coverId))this.db.exec('DELETE FROM library_cover_rejection WHERE cover_id=?',coverId);
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
  return {ok:true,coverId,originalId};
 }
 confirmCuratedCovers(id){
  if(!this.localAudio)return null;
  const pairs=this.curatedCoverPairs(id);
  // A known cover can point to only one original; no automatic choice between conflicting references.
  const sourcePairs=pairs.filter(p=>p.cover.id===id);
  if(sourcePairs.length>1)return null;
  const chosen=sourcePairs.length?sourcePairs:pairs;
  const versions=[],ids=[];
  for(const {cover,original} of chosen){
   if(pairs.filter(p=>p.cover.id===cover.id).length>1)continue;
   const confirmed=this.writeCoverPair(cover.id,original.id,{automatic:true,curated:true});
   const other=id===cover.id?original:cover;
   versions.push({title:other.title,artist:other.artist,kind:id===cover.id?'related':'cover',candidateId:other.id,confirmedId:confirmed.ok?other.id:null});
   if(confirmed.ok)ids.push(other.id);
  }
  return versions.length?{status:'found',source:'Catalogue Déclic Party',sourceIsCover:sourcePairs.length>0,versions,confirmedIds:ids,counterpart:{status:ids.length?'confirmed':'review'}}:null;
 }
 confirmCuratedPair(id,otherId){
  if(!this.localAudio)return {error:'Serveur local requis.'};
  const pair=this.curatedCoverPairs(id).find(p=>p.cover.id===otherId||p.original.id===otherId);
  return pair?this.writeCoverPair(pair.cover.id,pair.original.id,{curated:true}):{error:'Paire du catalogue non identifiée.'};
 }
 autoConfirmCoverRelation(id,counterpart){
  if(!this.localAudio||!counterpart?.id||!counterpart.evidence)return {error:'Preuves insuffisantes.'};
  const item=this.musicRelationTrack(id),result=item?.result,proof=result?.directionProof,e=counterpart.evidence;
  const v=result?.versions.find(v=>v.recordingId===e.targetRecordingId);
  if(!item||!proof||!v||item.versionType&&!['studio','radio','remaster'].includes(item.versionType)||result.recordingId!==proof.sourceRecordingId||item.isrc!==proof.sourceIsrc||e.sourceIsrc!==item.isrc||e.sourceYear!==proof.sourceYear||item.year&&item.year!==e.sourceYear||
   (result.sourceIsCover?proof.originalRecordingId!==v.recordingId||v.kind!=='related'||e.targetYear>=e.sourceYear:proof.originalRecordingId!==result.recordingId||proof.coverRecordingId!==v.recordingId||v.kind!=='cover'||e.sourceYear>=e.targetYear))return {error:'Sens original/reprise incertain.'};
  const other=this.allTracks().find(t=>t.id===counterpart.id);
  if(!other||other.versionType&&!['studio','radio','remaster'].includes(other.versionType)||other.isrc!==e.targetIsrc||other.isrc===item.isrc||recordingKey(other.title,other.artist)!==recordingKey(v.title,v.artist)||other.year&&other.year!==e.targetYear||other.recordingMbid&&other.recordingMbid!==v.recordingId)return {error:'Identité ou année de la seconde fiche incertaine.'};
  if(![e.sourceYear,e.targetYear].every(y=>Number.isInteger(y)&&y>=1900&&y<=new Date().getFullYear()))return {error:'Années non confirmées.'};
  return this.writeCoverPair(result.sourceIsCover?id:other.id,result.sourceIsCover?other.id:id,{automatic:true});
 }
 confirmedCoverRows(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_cover_confirmation'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT cover_id,original_id FROM library_cover_confirmation').toArray().map(row=>[row.cover_id,row.original_id]));
 }
 confirmCoverRelation(id,recordingId){
  if(!this.localAudio)return {error:'Serveur local requis.'};
  const source=this.musicRelationTrack(id),result=source?.result;
  const related=result?.versions.find(v=>v.recordingId===recordingId);
  if(!source||result?.status!=='found'||!related)return {error:'Relation MusicBrainz non proposée.'};
  if(result.sourceIsCover?related.kind!=='related':related.kind!=='cover')return {error:'Le sens original/reprise reste incertain.'};
  const otherId=normalizeLibraryText(related.artist)+'|'+normalizeLibraryText(related.title);
  const coverId=result.sourceIsCover?id:otherId,originalId=result.sourceIsCover?otherId:id;
  return this.writeCoverPair(coverId,originalId);
 }
 removeCoverRelation(id){
  if(!this.confirmedCoverRows().has(id))return false;
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec('CREATE TABLE IF NOT EXISTS library_cover_rejection (cover_id TEXT PRIMARY KEY)');
   this.db.exec('INSERT OR IGNORE INTO library_cover_rejection (cover_id) VALUES (?)',id);
   this.db.exec('DELETE FROM library_cover_confirmation WHERE cover_id=?',id);
   this.db.exec('COMMIT');
  }catch(error){this.db.exec('ROLLBACK');throw error;}
  return true;
 }
 allTracks(){
  const corrections=this.manualCorrections(),confirmed=this.confirmedCoverRows(),verification=this.verificationValues(),relationRows=this.musicRelationRows();
  const withComposition=item=>{const row=relationRows.get(item.id);const work=row?.result?.workId;return !item.protectedFields?.includes('compositionMbid')&&item.isrc&&row?.isrc===item.isrc&&row.result.recordingId&&(!row.title||row.title===item.title&&row.artist===item.artist)&&/^[a-f0-9-]{36}$/i.test(work||'')?{...item,compositionMbid:work.toLowerCase()}:item;};
  const artwork=this.artworkRows();const withArtwork=item=>{
   const local=this.localAudio&&item.localId?this.musicAssistant?.localArtworkUrl?.(item.localId):null;
   const chosen=local||item.artwork||artwork.get(item.id);
   return chosen&&chosen!==item.artwork?{...item,artwork:chosen}:item;
  };
  const state=this.importState(), memberships=new Map();
  for(const source of state.sources)for(const id of source.ids){
   if(!memberships.has(id))memberships.set(id,[]);
   memberships.get(id).push(source.playlistId);
  }
  const resources=this.musicResources?this.musicResourceState():null;
  const decorate=item=>resources?this.decorateMusicResource(item,resources):item;
  const overlay=item=>withImportedScreenCredit(this.verificationOverlay(item,verification.get(item.id),resources));
  if(!state.tracks.length&&!state.sources.length&&!corrections.size&&!confirmed.size){
   if(!resources&&!artwork.size&&!verification.size)return seedTracks.map(item=>classifyLive(withComposition(item)));
   return seedTracks.map(item=>classifyLive(withComposition(decorate(overlay(withArtwork(item))))));
  }
  const combined=new Map(seedTracks.map(item=>[item.id,item]));
  for(const item of state.tracks){
   const existing=combined.get(item.id);
   combined.set(item.id,existing?{...existing,durationSeconds:existing.durationSeconds||item.durationSeconds,deezerId:item.deezerId,alternatePreviewId:item.alternatePreviewId,deezerAlbumId:item.deezerAlbumId,localId:item.localId,artwork:existing.artwork||item.artwork,explicit:item.explicit??existing.explicit,hasPreview:item.hasPreview??existing.hasPreview,album:existing.album||item.album,albumArtist:item.albumArtist||existing.albumArtist,releaseYear:item.releaseYear||existing.releaseYear,versionType:item.versionType||existing.versionType,releaseType:item.releaseType||existing.releaseType,releaseMbid:item.releaseMbid||existing.releaseMbid,isrc:item.isrc,genreLabels:item.genreLabels,...(!existing.work&&item.work?{work:item.work,workSource:item.workSource,workUnconfirmed:item.workUnconfirmed,playlists:[...new Set([...existing.playlists,...item.playlists])],search:normalizeLibraryText(existing.title+' '+existing.artist+' '+item.work)}:{})}:item);
  }
  const corrected=new Map([...combined.values()].map(withArtwork).map(item=>this.applyManualCorrection(item,corrections.get(item.id))).map(overlay).map(item=>[item.id,item]));
  const editionArtwork=new Map(),automaticArtwork=new Map(),deezerEnrichedArtwork=new Map();
  const remember=(index,key,url)=>{
   if(!index.has(key))index.set(key,url);
   else if(index.get(key)!==url)index.set(key,null);
  };
  for(const item of corrected.values()){
   if(!item.artwork)continue;
   if(item.deezerSharedArtwork)remember(deezerEnrichedArtwork,item.deezerSharedArtwork.albumId,item.deezerSharedArtwork.url);
   if(item.manualArtwork&&item.releaseMbid&&!item.artwork.startsWith('/api/music/resources/')){
    // Keep the legacy fallback for existing hand-picked images.
    remember(editionArtwork,item.releaseMbid.toLowerCase(),item.artwork);
   }else if(resources&&!item.manualArtwork){
    const key=this.musicResources.albumIdentity(item);
    if(key?.startsWith('dz:')&&/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//i.test(item.artwork))remember(automaticArtwork,key,item.artwork);
   }
  }
  const excluded=confirmed.size?this.exclusions():new Set();
  return [...corrected.values()].map(item=>{
   const original=corrected.get(confirmed.get(item.id));
   const relation=original&&!excluded.has(original.id)&&!excluded.has(item.id)?{originalId:original.id,title:original.title,artist:original.artist}:null;
   const exactDz=item.deezerAssociation?.albumId||item.deezerAlbumId;
   const editionCover=(!item.releaseMbid&&deezerEnrichedArtwork.get(exactDz))||(item.releaseMbid&&editionArtwork.get(item.releaseMbid.toLowerCase()))||(resources&&automaticArtwork.get(this.musicResources.albumIdentity(item)));
   const playlists=new Set([...item.playlists,...(memberships.get(item.id)||[]),...(relation?['covers']:[])]);
   for(const [id,included] of Object.entries(item.playlistMembership||{})){
    if(included)playlists.add(id);else playlists.delete(id);
   }
   return classifyLive(withComposition(decorate({...item,...(editionCover&&!item.artwork&&!Object.hasOwn(resources?.links[item.id]||{},'album')?{artwork:editionCover}:{}),...(relation?{confirmedCover:relation}:{}),playlists:[...playlists]})));
  })
   .sort((a,b)=>a.title.localeCompare(b.title,'fr')||a.id.localeCompare(b.id,'fr'));
 }
 discoveryReport(songs){
  const all=this.allTracks(),index=importIdentityIndex(all,this.previews()),excluded=this.exclusions();
  const base=(title,artist)=>recordingKey(String(title).replace(/\s*(?:\([^()]*\)|\[[^\]]*\]| - [^-]+)\s*$/,'').trim(),artist);
  const versions=new Map();
  for(const t of all){const key=base(t.title,t.artist);if(!versions.has(key))versions.set(key,t);}
  return songs.map(song=>{
   const {id,item:existing,conflict,alreadyLinked}=index.resolve(song);
   const status=conflict?'conflict':excluded.has(id)?'excluded':existing?(alreadyLinked?'existing':'link'):'new';
   const repairable=status==='existing'&&!index.resolve(song,'playlist').alreadyLinked;
   const related=!existing&&status==='new'&&importVersionType(song.title)?versions.get(base(song.title,song.artist)):null;
   return {...song,id,...(existing?{title:existing.title,artist:existing.artist}:{}),status,repairable,...(related?{versionCandidate:true,relatedTitle:related.title}:{}),playlists:existing?.playlists||[],year:existing?.year||(!inferVersion(song)||inferVersion(song)==='studio'?song.proposedYear:null)||null,localFile:Boolean(existing?.localId&&this.musicAssistant?.hasAudio(existing.localId))};
  });
 }
 importDiscoveredTracks(songs){
  if(!this.localAudio)return null;
  const previous=this.importState(),next=structuredClone(previous),known=new Map(next.tracks.map(item=>[item.id,item]));
  const artistTags=new Map(catalogueArtists.map(([id,name])=>[normalizeLibraryText(name),id]));
  const results=[],handled=new Set(),index=importIdentityIndex(this.allTracks(),this.previews()),excluded=this.exclusions();
  for(const incoming of songs){
   const match=index.resolve(incoming,"detail"),existing=match.item;
   const song={...incoming,id:match.id,...(existing?{title:existing.title,artist:existing.artist}:{}),status:match.conflict?'conflict':excluded.has(match.id)?'excluded':existing?(match.alreadyLinked?'existing':'link'):'new'};
   if(handled.has(song.id)){results.push({providerId:song.providerId,status:'duplicate'});continue;}
   if(!['new','link'].includes(song.status)){results.push({providerId:song.providerId,status:song.status});continue;}
   handled.add(song.id);
   const item=known.get(song.id);
   if(item){item.deezerId=song.providerId;item.deezerAlbumId=item.deezerAlbumId||song.albumId;item.artwork=item.artwork||song.artwork;item.album=item.album||song.album;item.explicit=song.explicit;item.hasPreview=Boolean(item.hasPreview||song.hasPreview);item.isrc||=song.isrc;item.durationSeconds??=song.durationSeconds;item.metadataChecked=false;}
   else{
    const tag=artistTags.get(normalizeLibraryText(song.artist)),classification=classifyMusicRecord(song,libraryArtistGenreIndex);
    const entry={id:song.id,title:song.title,artist:song.artist,year:0,proposedYear:inferVersion(song)&&inferVersion(song)!=='studio'?0:song.proposedYear||0,versionType:inferVersion(song),playlists:[...new Set([...(tag?[tag]:[]),...classification.tags])],genreLabels:song.genreLabels||[],classificationSource:classification.source,classificationReview:classification.review,classified:true,classificationVersion:1,source:'Deezer',work:null,workSource:null,workUnconfirmed:false,search:normalizeLibraryText(song.title+' '+song.artist),deezerId:song.providerId,deezerAlbumId:song.albumId,album:song.album,releaseYear:song.releaseYear||null,releaseType:song.releaseType||null,durationSeconds:song.durationSeconds||null,isrc:song.isrc,artwork:song.artwork,explicit:song.explicit,hasPreview:song.hasPreview};
    const credited=withImportedScreenCredit(entry);next.tracks.push(credited);known.set(song.id,credited);
   }
   index.add({...known.get(song.id),deezerId:song.providerId,isrc:song.isrc||known.get(song.id)?.isrc});
   results.push({providerId:song.providerId,id:song.id,status:song.status==='new'?'added':'linked'});
  }
  if(next.tracks.length>10000)return null;
  if(results.some(row=>['added','linked'].includes(row.status)))this.writeImportState(next,previous);
  return {results};
 }
 inspectImport(source){
  const all=this.allTracks(),previewRows=this.previews(),index=importIdentityIndex(all,previewRows),excluded=this.exclusions(),rows=[],seen=new Set();
  // Compare against a snapshot taken before the import, including dynamic playlists and grouped aliases.
  const active=new Map(this.catalogView(all).filter(t=>!excluded.has(t.id)).map(t=>[t.id,t]));
  const aliases=new Map(this.catalogView(all,'duplicates').filter(t=>t.duplicateGroup).map(t=>[t.id,t.duplicateGroup]));
  const saved=this.savedPlaylists(),bySavedId=new Map(saved.map(p=>[p.id,p]));
  const matchesPlaylist=this.playlistMatcher(bySavedId,all);
  const playlistChecks=[...libraryGroups().flatMap(group=>group.playlists.filter(p=>p.id!=='mix').map(p=>({id:p.id,name:p.name,category:group.name}))),...saved.map(p=>({id:p.id,name:p.name,category:'Playlists personnalisées'}))].map(p=>({...p,match:matchesPlaylist(p.id)}));
  const membershipCache=new Map();
  function memberships(id){
   const canonical=aliases.get(id)||id,track=active.get(canonical);
   if(!track)return [];
   if(!membershipCache.has(canonical))membershipCache.set(canonical,playlistChecks.filter(p=>p.match(track)).map(({id,name,category})=>({id,name,category})));
   return membershipCache.get(canonical);
  }
  for(const song of source.songs){
   const {id,item:known,conflict,alreadyLinked,alternatePreview}=index.resolve(song,"playlist");
   const status=conflict?'conflict':excluded.has(id)?'excluded':seen.has(id)?'duplicate':known?'existing':'new';
   const resolveByIsrc=Boolean(conflict&&known?.isrc&&!song.isrc&&!known.hasPreview&&!known.deezerAssociation&&!known.rejectedVersions?.includes(song.providerId)&&!excluded.has(id)&&recordingKey(song.title,song.artist)===recordingKey(known.title,known.artist));
   const existingInLibrary=active.has(aliases.get(id)||id);
   rows.push({...song,id,alternatePreview,resolveByIsrc,sourceTitle:song.title,sourceArtist:song.artist,...(known?{title:known.title,artist:known.artist}:{}),status,existingInLibrary,existingPlaylists:existingInLibrary?memberships(id):[],needsDetails:!alreadyLinked&&(!song.isrc||!song.hasPreview||!song.album||!song.durationSeconds),
    hadAlbum:!!known?.album,hadDuration:!!known?.durationSeconds,hadWork:!!known?.work,hadGenres:!!known?.genreLabels?.length,hadReleaseYear:!!known?.releaseYear,
    hadPreview:!!(known&&this.previewInfo(previewRows,known).preview),hadIsrc:!!known?.isrc,hadArtwork:!!known?.artwork,
    alreadyLinked:Boolean(alreadyLinked),mp3Present:!conflict&&Boolean(known?.localId&&this.musicAssistant?.hasAudio(known.localId))});
   if(!['conflict','excluded'].includes(status)){
    seen.add(id);
    index.add({...known,...(!known?{id,title:song.title,artist:song.artist}:{}),deezerId:known?.deezerId||song.providerId,isrc:known?.isrc||song.isrc});
   }
  }
  const previous=this.importState().sources.find(p=>p.sourceId===source.id);
  return {sourceId:source.id,name:source.name,image:source.image||null,link:source.link||'https://www.deezer.com/playlist/'+source.id,previouslySkipped:(previous?.skippedProviders||[]).filter(id=>source.songs.some(song=>song.providerId===id)),rows,existing:rows.filter(r=>r.status==='existing').length,
   added:rows.filter(r=>r.status==='new').length,conflicts:rows.filter(r=>r.status==='conflict').length,
   duplicates:rows.filter(r=>r.status==='duplicate').length,excluded:rows.filter(r=>r.status==='excluded').length,
   mp3Present:rows.filter(r=>r.mp3Present).length,mp3Missing:rows.filter(r=>!r.mp3Present).length,mp3Configured:Boolean(this.musicAssistant?.configured().mp3Configured)};
 }
 importDeezer(source){
  if(!this.localAudio)return null;
  const report=this.inspectImport(source),previous=this.importState(),next=structuredClone(previous);
  let playlist=next.sources.find(item=>item.sourceId===source.id);
  if(!playlist){
   if(next.sources.length>=100)return null;
   playlist={sourceId:source.id,playlistId:'custom-'+crypto.randomUUID(),ids:[]};
   next.sources.push(playlist);
  }
  const known=new Map(next.tracks.map(item=>[item.id,item])),artistTags=new Map(catalogueArtists.map(([id,name])=>[normalizeLibraryText(name),id]));
  for(const song of report.rows){
   if(['conflict','excluded','duplicate'].includes(song.status)||song.alreadyLinked)continue;
   if(song.alternatePreview){
    const original=known.get(song.id);
    if(original)original.alternatePreviewId=song.providerId;
    continue;
   }
   if(known.has(song.id)){
    const item=known.get(song.id);
    const credit=!item.work&&importedScreenCredit(song);
    if(credit){
     item.work=credit.work;item.workSource=credit.source;item.workUnconfirmed=false;
     item.playlists=[...new Set([...item.playlists,...credit.tags])];
     item.search=normalizeLibraryText(item.title+' '+item.artist+' '+item.work);
    }
    if(!item.deezerId)item.metadataChecked=false;item.deezerId||=song.providerId;item.deezerAlbumId||=song.albumId;item.album||=song.album;item.artwork||=song.artwork;item.explicit??=song.explicit;item.hasPreview=Boolean(item.hasPreview||song.hasPreview);item.durationSeconds??=song.durationSeconds;item.isrc||=song.isrc;item.releaseYear||=song.releaseYear||song.proposedYear||null;item.releaseType||=song.releaseType||null;item.albumArtist||=song.albumArtist||null;
    if(song.metadataComplete){item.metadataChecked=true;if(!item.genreLabels?.length&&song.genreLabels?.length){item.genreLabels=song.genreLabels;item.classificationVersion=0;}const v=inferVersion(song),std=!v||['studio','remaster','radio'].includes(v);if(!item.year&&!tracksById.has(item.id)&&std){item.proposedYear||=song.proposedYear||0;if(song.verifiedYear){item.year=song.verifiedYear;item.yearSource='MusicBrainz · ISRC';item.proposedYear=0;item.playlists=[...new Set([...item.playlists,decadeId(item.year-item.year%10),'year-'+item.year])];}}if(v==='live')item.playlists=[...new Set([...item.playlists,'live'])];}
    continue;
   }
   const tag=artistTags.get(normalizeLibraryText(song.artist));
   const classification=classifyMusicRecord(song,libraryArtistGenreIndex);
   const verifiedYear=Number.isInteger(song.verifiedYear)&&song.verifiedYear>=1900&&song.verifiedYear<=new Date().getFullYear()?song.verifiedYear:0;
   const version=inferVersion(song);
   const stdVersion=!version||['studio','remaster','radio'].includes(version);
   const origin=classifyGenreLabels(song.genreLabels||[]).includes('var')||(song.genreLabels||[]).some(label=>/french rap|rap français/i.test(label))?'fr':null;
   const disney=importedScreenCredit(song);
   const item={id:song.id,title:song.title,artist:song.artist,year:stdVersion?verifiedYear:0,proposedYear:stdVersion?(verifiedYear?0:song.proposedYear||0):0,releaseYear:song.releaseYear||song.proposedYear||null,releaseType:song.releaseType||null,yearSource:verifiedYear&&stdVersion?'MusicBrainz · ISRC':null,versionType:version, durationSeconds:song.durationSeconds||null,metadataChecked:song.metadataComplete===true,
    playlists:[...new Set([...(tag?[tag]:[]),...classification.tags,...(origin?[origin]:[]),...(verifiedYear&&stdVersion?[decadeId(verifiedYear-verifiedYear%10),'year-'+verifiedYear]:[]),...(version==='live'?['live']:[]),...(disney?.tags||[])])],genreLabels:song.genreLabels||[],classificationSource:classification.source,classificationReview:classification.review,classified:true,classificationVersion:1,
    source:'Deezer',work:disney?.work||null,workSource:disney?.source||null,workUnconfirmed:false,search:normalizeLibraryText(song.title+' '+song.artist+' '+(disney?.work||'')),deezerId:song.providerId,deezerAlbumId:song.albumId,album:song.album,albumArtist:song.albumArtist||null,isrc:song.isrc||null,artwork:song.artwork,explicit:song.explicit,hasPreview:song.hasPreview};
   next.tracks.push(item);known.set(item.id,item);
  }
  if(next.tracks.length>10000)return null;
  playlist.name=playlist.customName||source.name;
  playlist.remoteName=source.name;
  playlist.link=source.link||'https://www.deezer.com/playlist/'+source.id;
  playlist.image=source.image||playlist.image||null;
  if(source.skippedProviders)playlist.skippedProviders=source.skippedProviders;
  playlist.issues=report.rows.filter(row=>row.status==='conflict'||row.metadataRetry).map(({providerId,title,artist,status,metadataRetry})=>({providerId,title,artist,status,metadataRetry}));
  playlist.ids=[...new Set([...playlist.ids,...report.rows.filter(item=>!['conflict','excluded'].includes(item.status)).map(item=>item.id)])];
  playlist.updated=Date.now();
  this.writeImportState(next,previous);
  const included=report.rows.filter(r=>['new','existing'].includes(r.status));
  const actual=new Map(this.allTracks().map(t=>[t.id,t])),previews=this.previews();
  let repaired=0,recoveredAudio=0,recoveredIsrc=0;
  for(const row of included){
   const item=actual.get(row.id);
   if(!item||row.status!=='existing'||row.alreadyLinked)continue;
   const audio=!row.hadPreview&&!!this.previewInfo(previews,item).preview,code=!row.hadIsrc&&!!item.isrc;
   if(audio)recoveredAudio++;
   if(code)recoveredIsrc++;
   const enriched=(!row.hadAlbum&&item.album)||(!row.hadDuration&&item.durationSeconds)||(!row.hadWork&&item.work)||
    (!row.hadGenres&&item.genreLabels?.length)||(!row.hadReleaseYear&&item.releaseYear);
   if(audio||code||enriched||(!row.hadArtwork&&item.artwork)){row.repaired=true;repaired++;}
  }
  return {...report,repaired,recoveredAudio,recoveredIsrc,name:playlist.name,playlistId:playlist.playlistId,previews:included.filter(r=>actual.has(r.id)&&this.previewInfo(previews,actual.get(r.id)).preview).length,artworks:included.filter(r=>actual.get(r.id)?.artwork).length,pending:included.filter(r=>r.metadataRetry||(!r.alreadyLinked&&!r.metadataComplete)).length,missingMetadata:included.filter(r=>{const t=actual.get(r.id);return t&&(!t.album||!t.isrc||!t.releaseYear||!t.versionType||!t.year||t.classificationReview);}).length};
 }
 renameDeezerPlaylist(sourceId,name){
  if(typeof name!=='string'||!name.trim()||name.trim().length>80)return {error:'Nom invalide.'};
  const previous=this.importState(),next=structuredClone(previous),source=next.sources.find(row=>row.sourceId===sourceId);
  if(!source)return {error:'Playlist introuvable.'};
  source.name=source.customName=name.trim();this.writeImportState(next,previous);
  return {ok:true};
 }
 deezerJob(){
  this.db.exec('CREATE TABLE IF NOT EXISTS library_deezer_job (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
  const row=this.db.exec('SELECT data FROM library_deezer_job WHERE id=1').toArray()[0];
  return row?JSON.parse(row.data):null;
 }
 saveDeezerJob(job){
  this.deezerJob();
  this.db.exec('INSERT INTO library_deezer_job (id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(job));
 }
 prepareDeezerJob(source){
  const report=this.inspectImport(source);
  const job={id:crypto.randomUUID(),source,report,stage:'preview',cursor:0,selected:[],revision:0};
  this.saveDeezerJob(job);return this.deezerJobView(job);
 }
 deezerJobView(job=this.deezerJob()){
  if(!job)return null;
  return {id:job.id,stage:job.stage,cursor:job.cursor,total:job.selected.length,report:job.report,revision:job.revision};
 }
 startDeezerJob(id,skipped){
  const job=this.deezerJob();
  if(!job||job.id!==id||job.stage!=='preview')return {error:'Prévisualisation expirée. Rechargez l’import.'};
  const sourceIds=new Set(job.source.songs.map(s=>s.providerId));
  if(!Array.isArray(skipped)||skipped.some(p=>!sourceIds.has(p)))return {error:'Sélection invalide.'};
  const ignored=new Set(skipped);
  job.source.skippedProviders=[...ignored];
  job.selected=[...new Set(job.source.songs.filter(s=>!ignored.has(s.providerId)).map(s=>s.providerId))];
  if(!job.selected.length)return {error:'Sélectionnez au moins un titre.'};
  job.stage='enrich';job.revision++;this.saveDeezerJob(job);
  return this.deezerJobView(job);
 }
 // The compact studio commits catalogue metadata once, then schedules the existing
 // MusicBrainz-first verification engine for eligible new and existing references.
 commitDeezerSimple(id,skipped){
  const job=this.deezerJob();
  if(!job||job.id!==id||job.stage!=='preview'||!Array.isArray(skipped))return {error:'Prévisualisation expirée.'};
  const sourceIds=new Set(job.source.songs.map(s=>s.providerId));
  if(skipped.some(p=>!sourceIds.has(p)))return {error:'Sélection invalide.'};
  const ignored=new Set(skipped);
  const source={...job.source,skippedProviders:[...ignored],songs:job.source.songs.filter(s=>!ignored.has(s.providerId))};
  if(!source.songs.length)return {error:'Aucun titre à importer.'};
  this.db.exec('BEGIN');
  try{
   const report=this.importDeezer(source);
   if(!report){this.db.exec('ROLLBACK');return {error:'Limite de la bibliothèque atteinte.'};}
   job.selected=[...new Set(source.songs.map(s=>s.providerId))];job.cursor=job.selected.length;job.revision++;
   job.report={...report,userSkipped:job.source.songs.length-source.songs.length};job.stage='done';this.saveDeezerJob(job);
   this.db.exec('COMMIT');return this.deezerJobView(job);
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 deezerJobBatch(id){
  const job=this.deezerJob();
  if(!job||job.id!==id||job.stage!=='enrich')return null;
  const rows=new Map();for(const row of job.report.rows)if(!rows.has(row.providerId))rows.set(row.providerId,row);
  const songs=new Map(job.source.songs.map(s=>[s.providerId,s]));
  const ids=job.selected.slice(job.cursor,job.cursor+3);
  return {revision:job.revision,ids,songs:ids.filter(p=>!rows.get(p)?.alreadyLinked&&rows.get(p)?.status!=='excluded').map(p=>songs.get(p))};
 }
 finishDeezerBatch(id,revision,metadata){
  const job=this.deezerJob();
  if(!job||job.id!==id||job.stage!=='enrich'||job.revision!==revision)return {error:'Import déjà avancé dans un autre onglet. Rechargez la progression.'};
  const details=new Map(metadata.map(row=>[row.providerId,row]));
  job.source.songs=job.source.songs.map(song=>{
   const row=details.get(song.providerId);
   if(!row)return song;
   if(row.metadataRetry&&!row.albumId)return {...song,metadataRetry:true};
   return {...song,...row,isrc:row.isrc||song.isrc,hasPreview:row.hasPreview||song.hasPreview,artwork:row.artwork||song.artwork,id:undefined,distinctVersions:true,metadataComplete:!row.metadataRetry};
  });
  job.cursor=Math.min(job.selected.length,job.cursor+3);job.revision++;
  if(job.cursor<job.selected.length){this.saveDeezerJob(job);return {...this.deezerJobView(job),report:undefined,providerPause:metadata.some(row=>row.metadataRetry)};}
  const chosen=new Set(job.selected),source={...job.source,songs:job.source.songs.filter(s=>chosen.has(s.providerId))};
  // Commit and checkpoint in the same SQLite transaction. No partial library mutation on pause.
  this.db.exec('BEGIN');
  try{
   const report=this.importDeezer(source);
   if(!report){this.db.exec('ROLLBACK');return {error:'Limite de la bibliothèque atteinte.'};}
   job.report={...report,userSkipped:job.source.songs.filter(s=>!chosen.has(s.providerId)).length};job.stage='done';
   this.saveDeezerJob(job);this.db.exec('COMMIT');
   return this.deezerJobView(job);
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 attachLocalMusic(tracks){
  const previous=this.importState(),next=structuredClone(previous),known=new Map(next.tracks.map(item=>[item.id,item]));
  const artistTags=new Map(catalogueArtists.map(([id,name])=>[normalizeLibraryText(name),id]));
  let added=0,matched=0,changed=false;const conflicts=[],previews=this.previews();
  const index=importIdentityIndex(this.allTracks(),previews);
  for(const song of tracks){
   const resolved=index.resolve(song),id=resolved.id;
   const item=known.get(id),seed=tracksById.get(id);
   if(resolved.conflict){conflicts.push({title:song.title,artist:song.artist,reason:'Identité musicale ambiguë'});continue;}
   const same=[...known.values()].find(t=>t.id!==id&&t.localId&&(t.localId===song.localId||this.musicAssistant?.sameAudio?.(t.localId,song.localId)));
   if(same){conflicts.push({title:song.title,artist:song.artist,reason:'Fichier audio déjà associé à une autre fiche'});continue;}
   if(item?.localId&&item.localId!==song.localId&&!(this.musicAssistant?.sameAudio?.(item.localId,song.localId)&&!this.musicAssistant.hasAudio(item.localId))){conflicts.push({title:song.title,artist:song.artist});continue;}
   const metadata=Object.fromEntries(['album','albumArtist','releaseYear','releaseType','releaseMbid','versionType','isrc','recordingMbid'].filter(key=>song[key]).map(key=>[key,song[key]]));
   if(item){for(const [key,value] of Object.entries(metadata))if(!item[key]){item[key]=value;changed=true;}if(item.localId!==song.localId){item.localId=song.localId;changed=true;}if(!item.proposedYear&&!item.year&&song.year&&(!inferVersion(song)||inferVersion(song)==='studio')){item.proposedYear=song.year;changed=true;}const genres=[...new Set([...(item.playlists||[]),...(song.playlists||[])])];if(genres.length!==item.playlists.length){item.playlists=genres;item.classificationVersion=0;changed=true;}matched++;continue;}
   const tag=artistTags.get(normalizeLibraryText(song.artist));
   // MP3 dates are proposals, not verified dates of first publication.
   const classification=classifyMusicRecord(song,libraryArtistGenreIndex);
   const entry={id,title:resolved.item?.title||song.title,artist:resolved.item?.artist||song.artist,year:0,proposedYear:inferVersion(song)&&inferVersion(song)!=='studio'?0:song.year||0,playlists:[...new Set([...(song.playlists||[]),...(tag?[tag]:[]),...classification.tags])],classificationSource:classification.source,classificationReview:classification.review,classified:true,classificationVersion:1,
    ...metadata,source:'MP3 local',work:null,workSource:null,workUnconfirmed:false,search:normalizeLibraryText(song.title+' '+song.artist),localId:song.localId,deezerId:previews.get(id)?.provider_id||undefined};
   next.tracks.push(entry);known.set(id,entry);index.add(entry);changed=true;if(seed)matched++;else added++;
  }
  if(next.tracks.length>10000)return null;
  if(changed)this.writeImportState(next,previous);
  return {added,matched,conflicts};
 }

 studioLocalCandidates(id){
  const track=this.allTracks().find(t=>t.id===id);
  if(!track||!this.musicAssistant?.karaokeList)return [];
  const assigned=new Set(this.importState().tracks.map(t=>t.localId).filter(Boolean));
  return this.musicAssistant.karaokeList().filter(t=>!assigned.has(t.localId)&&![...assigned].some(other=>this.musicAssistant.sameAudio?.(other,t.localId))&&this.musicAssistant.hasAudio(t.localId)&&(normalizeLibraryText(t.title)===normalizeLibraryText(track.title)||normalizeLibraryText(t.artist)===normalizeLibraryText(track.artist))).slice(0,30).map(({localId,title,artist})=>({localId,title,artist}));
 }
 studioAssociateLocal(id,localId,revision){
  const card=this.cardTrack(id);
  if(!card||card.revision!==revision||card.track.localFile||this.exclusions().has(id))return {error:'Fiche modifiée ou MP3 déjà associé.'};
  if(!this.studioLocalCandidates(id).some(t=>t.localId===localId))return {error:'MP3 absent, déjà associé ou non proposé.'};
  const previous=this.importState(),next=structuredClone(previous);
  let item=next.tracks.find(t=>t.id===id);
  if(!item){
   if(next.tracks.length>=10000)return {error:'Limite de la bibliothèque atteinte.'};
   const t=this.allTracks().find(t=>t.id===id);
   item={id,title:t.title,artist:t.artist,year:t.year||0,playlists:t.playlists,source:t.source,search:normalizeLibraryText(t.title+' '+t.artist)};
   for(const key of ['deezerId','deezerAlbumId','isrc','genreLabels','album','albumArtist','releaseYear','versionType','releaseType','releaseMbid','hasPreview','explicit'])if(t[key]!==undefined)item[key]=t[key];
   next.tracks.push(item);
  }
  item.localId=localId;
  this.writeImportState(next,previous);
  return {ok:true};
 }
 musicRelationRows(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_music_relations'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,data FROM library_music_relations').toArray().map(row=>[row.id,JSON.parse(row.data)]));
 }
 musicRelationTrack(id){
  const item=this.allTracks().find(track=>track.id===id);
  if(!item||this.exclusions().has(id))return null;
  const stored=this.musicRelationRows().get(id);
  return {id:item.id,title:item.title,artist:item.artist,isrc:item.isrc||null,year:item.year||null,recordingMbid:item.recordingMbid||null,versionType:item.versionType||null,confirmedCover:item.confirmedCover||null,result:stored?.isrc===(item.isrc||null)&&stored.title===item.title&&stored.artist===item.artist&&(stored.result.status==='found'||Date.now()-stored.checked<30*86400000)?stored.result:null};
 }
 musicRelationCandidate(title,artist,isrc){
  const key=recordingKey(title,artist),excluded=this.exclusions();
  const matches=this.allTracks().filter(t=>t.id===key||recordingKey(t.title,t.artist)===key||t.isrc&&t.isrc===isrc);
  if(matches.length>1||matches.some(t=>excluded.has(t.id)))return {status:'blocked'};
  if(!matches.length)return {status:excluded.has(key)?'blocked':'missing'};
  const item=matches[0];
  if(recordingKey(item.title,item.artist)!==key)return {status:'blocked'};
  if(item.isrc===isrc)return {status:'existing',id:item.id,year:item.year||null,recordingMbid:item.recordingMbid||null};
  // A plain title/artist-only reference can be completed in place, but never
  // replace a previously chosen audio source or a protected identifier.
  if(!item.isrc&&!item.recordingMbid&&!item.deezerId&&!item.localId&&!item.deezerAssociation&&!item.creditCorrected&&
     (!item.versionType||['studio','radio','remaster'].includes(item.versionType))&&!item.protectedFields?.some(f=>['isrc','recordingMbid','audio','deezerAssociation','album','title','artist'].includes(f))&&!this.previews().get(item.id)?.provider_id)
   return {status:'unidentified',id:item.id,year:item.year||null};
  return {status:'blocked'};
 }
 musicRelationPending(){
  const stored=this.musicRelationRows(),excluded=this.exclusions();
  const pending=this.importState().tracks.filter(item=>item.metadataChecked&&!excluded.has(item.id)&&(!stored.has(item.id)||stored.get(item.id).isrc!==(item.isrc||null)));
  return {remaining:pending.length,track:pending.length?{id:pending[0].id,title:pending[0].title,artist:pending[0].artist,isrc:pending[0].isrc||null}:null};
 }
 saveMusicRelations(id,isrc,result,expected){
  const current=this.allTracks().find(t=>t.id===id);
  if(!current||expected&&(current.title!==expected.title||current.artist!==expected.artist||(current.isrc||null)!==(isrc||null)))return false;
  if(!this.localAudio||!['found','none','ambiguous'].includes(result?.status)||!Array.isArray(result.versions))return false;
  this.db.exec('CREATE TABLE IF NOT EXISTS library_music_relations (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
  this.db.exec('INSERT INTO library_music_relations (id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',id,JSON.stringify({isrc:isrc||null,title:current.title,artist:current.artist,result,checked:Date.now()}));
  return true;
 }
 previewReference(id){
  const item=this.allTracks().find(track=>track.id===id);
  return item?{id:item.id,title:item.title,artist:item.artist,versionType:item.versionType,work:item.work||null,deezerId:item.creditCorrected?null:item.deezerId||null,isrc:item.creditCorrected?null:item.isrc||null}:null;
 }
 metadataPending(limit=5){
  return this.importState().tracks.filter(item=>!item.metadataChecked).sort((a,b)=>(a.metadataRetryAt||0)-(b.metadataRetryAt||0)).slice(0,limit).map(({id,title,artist,deezerId,year})=>({id,title,artist,deezerId,year:tracksById.get(id)?.year||year}));
 }
 applyMusicMetadata(rows){
  const previous=this.importState(),next=structuredClone(previous),known=new Map(next.tracks.map(item=>[item.id,item]));
  let count=0,changed=false;
  for(const row of rows){
   const item=known.get(row.id);
   if(!item||item.metadataChecked)continue;
   changed=true;
   if(row.providerId&&(!item.deezerId||item.deezerId===row.providerId)){
    item.deezerId=row.providerId;item.artwork=row.artwork||item.artwork;item.explicit=row.explicit;item.hasPreview=row.hasPreview;
    if(row.album)item.album=row.album;
    if(row.releaseType)item.releaseType=row.releaseType;
    if(row.releaseYear)item.releaseYear=row.releaseYear;
    if(row.versionType&&!item.versionType)item.versionType=row.versionType;
    if(row.albumId)item.deezerAlbumId=row.albumId;
    const disney=importedScreenCredit({...item,...row});
    if(disney&&!item.work){item.work=disney.work;item.workSource=disney.source;item.workUnconfirmed=false;item.playlists=[...new Set([...item.playlists,...disney.tags])];item.search=normalizeLibraryText(item.title+' '+item.artist+' '+item.work);}
    if(row.isrc)item.isrc=row.isrc;
    if(row.genreLabels?.length){item.genreLabels=row.genreLabels;item.classificationVersion=0;}
    if(!tracksById.has(row.id)&&!item.year&&(!inferVersion(item)||inferVersion(item)==='studio')){
     if(Number.isInteger(row.verifiedYear)&&row.verifiedYear>=1900&&row.verifiedYear<=new Date().getFullYear()){
      item.year=row.verifiedYear;item.proposedYear=0;item.yearSource='MusicBrainz · ISRC';
      item.playlists=[...new Set([...item.playlists,decadeId(item.year-item.year%10),'year-'+item.year])];
     }else if(!item.proposedYear&&row.proposedYear)item.proposedYear=row.proposedYear;
    }
   }
   if(row.choices!==undefined)item.linkChoices=row.choices;
   if(row.metadataRetry===true){item.metadataRetryAt=Date.now();continue;}
   item.linkChoices=row.choices||[];
   item.metadataChecked=true;delete item.metadataRetryAt;count++;
  }
  if(changed)this.writeImportState(next,previous,false);
  return count;
 }
 linkProposals(){
  return this.importState().tracks.filter(item=>!item.deezerId&&item.linkChoices?.length).slice(0,100)
   .map(({id,title,artist,linkChoices})=>({id,title,artist,choices:linkChoices}));
 }
 chooseMusicLink(id,providerId){
  const previous=this.importState(),next=structuredClone(previous),item=next.tracks.find(track=>track.id===id);
  if(!item||item.deezerId||!item.linkChoices?.some(choice=>choice.providerId===providerId))return false;
  item.deezerId=providerId;item.linkChoices=[];item.metadataChecked=false;
  this.writeImportState(next,previous);return true;
 }

 classifyMusicPending(){return this.musicPending().map(item=>({id:item.id,...classifyMusicRecord(item,libraryArtistGenreIndex)}));}
 musicPending(limit=25){
  return this.importState().tracks.filter(item=>!tracksById.has(item.id)&&item.classificationVersion!==1).slice(0,limit).map(({id,title,artist,year,playlists,genreLabels})=>({id,title,artist,year,playlists,genreLabels}));
 }
 applyMusicClassification(rows){
  const previous=this.importState(),next=structuredClone(previous),known=new Map(next.tracks.map(item=>[item.id,item]));
  let count=0;
  for(const row of rows){
   const item=known.get(row.id);
   if(!item||item.classificationVersion===1||tracksById.has(row.id))continue;
   item.playlists=[...new Set([...item.playlists,...row.tags.filter(tag=>editablePlaylistIds.has(tag))])];
   if(!item.proposedYear&&row.year)item.proposedYear=row.year;
   item.classified=true;item.classificationVersion=1;item.classificationSource=row.source||'unknown';item.classificationReview=row.review===true;count++;
  }
  if(count)this.writeImportState(next,previous,false);
  return count;
 }
 yearProposals(){
  return this.importState().tracks.filter(item=>!tracksById.has(item.id)&&!item.year&&item.proposedYear).map(({id,title,artist,proposedYear})=>({id,title,artist,year:proposedYear}));
 }
 confirmMusicYear(id,year){
  const previous=this.importState(),next=structuredClone(previous),item=next.tracks.find(track=>track.id===id);
  if(!item||tracksById.has(id)||!Number.isInteger(year)||year<1900||year>new Date().getFullYear())return false;
  item.year=year;item.proposedYear=0;item.yearSource='Validation manuelle';
  item.playlists=[...new Set([...item.playlists.filter(tag=>!validFilters.period.has(tag)),decadeId(year-year%10),'year-'+year])];
  this.writeImportState(next,previous);return true;
 }

 importedSources(){
  return this.importState().sources.map(({ids,...source})=>({...source,count:ids.length}));
 }
 undoImport(){
  if(!this.localAudio)return false;
  this.importState();
  const row=this.db.exec('SELECT previous FROM library_import_state WHERE id=1').toArray()[0];
  if(!row?.previous)return false;
  this.db.exec('UPDATE library_import_state SET current=previous,previous=NULL WHERE id=1');
  if(this.deezerJob()?.stage==='done')this.db.exec('DELETE FROM library_deezer_job WHERE id=1');
  return true;
 }
 savedPlaylists() {
  this.db.exec('CREATE TABLE IF NOT EXISTS library_playlist (id TEXT PRIMARY KEY, name TEXT NOT NULL, filters TEXT NOT NULL)');
  return [...(this.musicAssistant?.karaoke?this.karaokePlaylists():[]),...this.db.exec('SELECT id,name,filters FROM library_playlist ORDER BY name').toArray()
   .map(row=>{const filters=JSON.parse(row.filters);return {...row,filters,kind:filters.static?'classic':'smart'};}),...this.importedSources().map(source=>({id:source.playlistId,name:source.name,filters:{},imported:true,sourceId:source.sourceId,image:source.image||null,link:source.link||null}))];
 }


 karaokePlaylists(){
  const yes={field:'karaoke',op:'eq',value:true},tag=value=>({field:'tag',op:'eq',value});
  const list=[
   ['Karaoké disponible',[yes]],
   ['Chansons à chanter ensemble',[yes,{field:'karaokeRequests',op:'gte',value:3}]],
   ['Grands refrains populaires',[yes,{field:'popularity',op:'eq',value:'hit'},tag('karaoke')]],
   ['Karaoké · Chansons françaises',[yes,{field:'origin',op:'eq',value:'fr'}]],
   ['Karaoké · Chansons internationales',[yes,{field:'origin',op:'eq',value:'intl'}]],
   ['Karaoké · Chansons festives',[yes,tag('party')]],
   ['Karaoké · Chansons intergénérationnelles',[yes,tag('alltime')]],
   ['Karaokés à compléter',[{field:'karaoke',op:'eq',value:false},{field:'mp3',op:'eq',value:true}]]
  ];
  return list.map(([name,rules],i)=>({id:'custom-15a00000-0000-4000-8000-'+String(i+1).padStart(12,'0'),name,kind:'smart',builtin:true,filters:{smart:{groups:[rules]}}}));
 }
 smartContext(tracks=this.allTracks()){
  const previews=this.previews(),history=this.smartHistory?.()||new Map(),byId=new Map(tracks.map(t=>[t.id,t])),audio=new Map(),cache=new Map();
  const audioFor=t=>{if(!t)return null;if(!audio.has(t.id))audio.set(t.id,this.previewInfo(previews,t));return audio.get(t.id);};
  return track=>{
   if(cache.has(track))return cache.get(track);
   const info=audioFor(track),remote=info?.preview?.provider==='MP3 local'?this.previewInfo(previews,{...track,localId:null}):info;
   const keys=[track.id,info?.preview?.id,track.deezerId,...(track.aliasAudioIds||[])].filter(Boolean).map(String);
   const observations=[...new Set(keys.map(k=>history.get(k)).filter(Boolean))];
   const stats=observations.length?observations.reduce((sum,row)=>({total:sum.total+row.total,correct:sum.correct+row.correct,rounds:sum.rounds+row.rounds,elapsed:sum.elapsed+row.elapsed,timed:sum.timed+row.timed,lastPlayed:Math.max(sum.lastPlayed,row.lastPlayed)}),{total:0,correct:0,rounds:0,elapsed:0,timed:0,lastPlayed:0}):null;
   const pair=track.confirmedCover&&byId.get(track.confirmedCover.originalId);
   const value=smartTrackValues(track,{audio:!!info?.preview,mp3:info?.preview?.provider==='MP3 local',excerpt:!!remote?.preview,stats,pairAudio:!!audioFor(pair)?.preview});
   if(this.musicAssistant?.karaoke){const k=this.musicAssistant.karaoke.info(track.localId);value.karaoke=Boolean(k.available);value.karaokeRequests=(k.stats||[]).reduce((n,r)=>n+(r.requests||0),0);}
   value.genre=[...(track.genreLabels||[]),...track.playlists.filter(tag=>validFilters.genres.has(tag))];
   value.themes=[track.themes,...track.playlists.filter(tag=>validFilters.themes.has(tag))].filter(Boolean);
   cache.set(track,value);return value;
  };
 }
 smartView(data={}){
  const all=this.catalogView(this.allTracks()),excluded=this.exclusions(),active=all.filter(t=>!excluded.has(t.id)),values=this.smartContext(all);
  const saved=this.savedPlaylists(),matcher=this.playlistMatcher(new Map(saved.map(p=>[p.id,p])),all);
  if(data.action==='balance')return {total:active.length,dimensions:smartDistribution(active.map(values)),historyAvailable:active.some(t=>values(t).plays!==null)};
  if(data.action==='list')return {playlists:saved.map(p=>({...p,count:active.filter(matcher(p.id)).length}))};
  const item=saved.find(p=>p.id===data.id),rules=data.rules?parseSmartRules(data.rules):null;
  if(data.rules&&!rules)return {error:'Critères invalides.'};
  if(!rules&&!item)return {error:'Playlist ou critères introuvables.'};
  const skip=new Set(item?.filters?.excluded||[]);
  const rows=active.filter(t=>rules?!skip.has(t.id)&&t.playlistMembership?.[item?.id]!==false&&smartMatches(rules,values(t)):matcher(item.id)(t));
  const offset=Number(data.offset||0);if(!Number.isSafeInteger(offset)||offset<0)return {error:'Page invalide.'};
  const previews=this.previews();
  return {total:rows.length,next:offset+40<rows.length?offset+40:null,tracks:rows.slice(offset,offset+40).map(t=>({...this.describe(t),...this.previewInfo(previews,t),smart:values(t)}))};
 }
 smartCommand(data){
  const saved=this.savedPlaylists(),item=saved.find(p=>p.id===data.id);
  if(item?.builtin&&!['duplicate','convert'].includes(data.action))return {error:'Playlist automatique : dupliquez-la pour la modifier.'};
  if(data.action==='exclude'||data.action==='include'){
   if(!item?.filters.smart)return {error:'Playlist intelligente inconnue.'};
   const ids=new Set(item.filters.excluded||[]);
   if(!this.allTracks().some(t=>t.id===data.track))return {error:'Chanson inconnue.'};
   if(data.action==='exclude')ids.add(data.track);else ids.delete(data.track);
   item.filters.excluded=[...ids];
   this.db.exec('UPDATE library_playlist SET filters=? WHERE id=?',JSON.stringify(item.filters),item.id);return {playlist:item};
  }
  if(data.action==='rename'){
   const name=typeof data.name==='string'?data.name.trim():'';
   if(!item||item.imported||!name||name.length>80)return {error:'Nom ou playlist invalide.'};
   this.db.exec('UPDATE library_playlist SET name=? WHERE id=?',name,item.id);return {ok:true};
  }
  if(data.action==='remove'){
   if(!item?.filters.static||!Array.isArray(data.tracks)||data.tracks.length>100||data.tracks.some(id=>typeof id!=='string'))return {error:'Playlist classique requise.'};
   const ids=new Set(data.tracks);item.filters.static=item.filters.static.filter(id=>!ids.has(id));
   this.db.exec('UPDATE library_playlist SET filters=? WHERE id=?',JSON.stringify(item.filters),item.id);return {ok:true};
  }
  if(data.action==='delete'){
   if(!item||item.imported)return {error:'Playlist personnalisée inconnue.'};
   if(saved.some(p=>p.id!==item.id&&p.filters.base?.includes(item.id)))return {error:'Cette playlist est utilisée par une autre playlist.'};
   this.db.exec('DELETE FROM library_playlist WHERE id=?',item.id);return {ok:true};
  }
  let filters;
  if(data.action==='save'){
   const rules=parseSmartRules(data.rules);if(!rules)return {error:'Critères invalides.'};
   if(data.id&&(!item||item.imported||item.filters.static))return {error:'Playlist non modifiable.'};
   filters={smart:rules,excluded:item?.filters.excluded||[]};
  }else if(data.action==='classic'){filters={static:[]};
  }else if(data.action==='duplicate'||data.action==='convert'){
   if(!item)return {error:'Playlist inconnue.'};
   if(data.action==='convert'||item.imported){
    const matcher=this.playlistMatcher(new Map(saved.map(p=>[p.id,p])));
    const excluded=this.exclusions();filters={static:this.catalogView().filter(t=>!excluded.has(t.id)&&matcher(item.id)(t)).map(t=>t.id)};
   }else filters=structuredClone(item.filters);
  }else if(data.action==='add'){
   if(!item?.filters.static||!Array.isArray(data.tracks)||data.tracks.length>100)return {error:'Playlist classique requise.'};
   const valid=new Set(this.allTracks().map(t=>t.id));if(data.tracks.some(id=>!valid.has(id)))return {error:'Chanson inconnue.'};
   item.filters.static=[...new Set([...item.filters.static,...data.tracks])];
   this.db.exec('UPDATE library_playlist SET filters=? WHERE id=?',JSON.stringify(item.filters),item.id);return {playlist:item};
  }else return {error:'Action inconnue.'};
  const name=typeof data.name==='string'?data.name.trim():'';
  if(!name||name.length>80)return {error:'Nom de playlist invalide.'};
  const editing=data.action==='save'&&item;
  if(!editing&&saved.length>=100)return {error:'Limite de 100 playlists.'};
  const id=editing?item.id:'custom-'+crypto.randomUUID();
  this.db.exec('INSERT OR REPLACE INTO library_playlist (id,name,filters) VALUES (?,?,?)',id,name,JSON.stringify(filters));
  return {playlist:{id,name,filters,kind:filters.static?'classic':'smart'}};
 }
 smartDiscoveryState(key,action,data){
  if(!this.localAudio||typeof key!=='string'||key.length>300)return null;
  this.db.exec('CREATE TABLE IF NOT EXISTS library_smart_discovery (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)');
  if(action==='get'){const row=this.db.exec('SELECT data,updated FROM library_smart_discovery WHERE id=?',key).toArray()[0];return row?{...JSON.parse(row.data),updated:row.updated}:null;}
  if(action==='set'){
   this.db.exec('INSERT OR REPLACE INTO library_smart_discovery (id,data,updated) VALUES (?,?,?)',key,JSON.stringify(data),Date.now());
   if(key.startsWith('search:'))this.db.exec("DELETE FROM library_smart_discovery WHERE id IN (SELECT id FROM library_smart_discovery WHERE id LIKE 'search:%' ORDER BY updated DESC LIMIT -1 OFFSET 100)");
   return {ok:true};
  }
  if(action==='delete'){this.db.exec('DELETE FROM library_smart_discovery WHERE id=?',key);return {ok:true};}
  return null;
 }

 savePlaylist(name,filters) {
  if(typeof name!=='string'||!name.trim()||name.trim().length>80||!parseLibraryFilters(filters))return null;
  const existing=this.savedPlaylists();
  if(filters.base?.some(id=>customId(id)&&!existing.some(item=>item.id===id)))return null;
  const prior=existing.find(item=>!item.imported&&item.name===name.trim()&&JSON.stringify(item.filters)===JSON.stringify(filters));
  if(prior)return prior;
  if(existing.length>=100)return null;
  const item={id:'custom-'+crypto.randomUUID(),name:name.trim(),filters};
  this.db.exec('INSERT INTO library_playlist (id,name,filters) VALUES (?,?,?)',item.id,item.name,JSON.stringify(filters));
  return item;
 }

 catalogMode(){
  if(!this.localAudio)return 'full';
  this.db.exec('CREATE TABLE IF NOT EXISTS library_settings (key TEXT PRIMARY KEY, data TEXT NOT NULL)');
  const row=this.db.exec("SELECT data FROM library_settings WHERE key='catalogMode'").toArray()[0];
  return row?.data==='custom'?'custom':'full';
 }

 setCatalogMode(mode){
  if(!this.localAudio)return {error:'Réglage disponible uniquement en mode local.'};
  if(mode!=='full'&&mode!=='custom')return {error:'Mode de catalogue invalide.'};
  this.db.exec('CREATE TABLE IF NOT EXISTS library_settings (key TEXT PRIMARY KEY, data TEXT NOT NULL)');
  this.db.exec("INSERT OR REPLACE INTO library_settings (key,data) VALUES ('catalogMode',?)",mode);
  return {ok:true,catalogMode:mode};
 }

 customCatalogIds(){
  const state=this.importState(),ids=new Set();
  for(const track of state.tracks)ids.add(track.id);
  for(const source of state.sources)for(const id of source.ids||[])ids.add(id);
  return ids;
 }

 filterActiveCatalog(all,mode=this.catalogMode()){
  if(mode!=='custom')return all;
  const imported=this.customCatalogIds();
  return all.filter(t=>!tracksById.has(t.id)||imported.has(t.id)||Boolean(t.localId));
 }

 catalogView(all=this.allTracks(),review='',scope){
  if(scope==='imports'){
   const ids=this.customCatalogIds();
   all=all.filter(t=>ids.has(t.id)||!!t.localId);
  }else if(scope==='mp3'){
   all=all.filter(t=>t.localId&&this.musicAssistant?.hasAudio(t.localId));
  }else if(scope!=='all')all=this.filterActiveCatalog(all);
  const excluded=this.exclusions(),previews=this.previews();
  const byId=new Map(all.map(t=>[t.id,t]));
  const suppressed=new Set();
  for(const [preferred,alternatives] of frenchScreenPairs){
   const vf=(editorialAliasIndex.get(preferred)||[preferred]).map(id=>byId.get(id)).find(t=>t&&!excluded.has(t.id)&&t.playlists.some(tag=>screenPlaylistTags.has(tag)));
   if(vf)for(const id of alternatives)suppressed.add(id);
  }
  // Keep alternative credits in the general catalogue, outside the screen categories, pending listening.
  const screenCreditReview=new Set();
  for(const [preferred,alternatives] of screenCreditPreferences){
   const main=byId.get(preferred);
   if(main&&!excluded.has(main.id)&&main.playlists.some(tag=>screenPlaylistTags.has(tag)))for(const id of alternatives){suppressed.add(id);screenCreditReview.add(id);}
  }
  // Incorrect/unsupported credits are not automatically treated as an identical recording.
  const denver=byId.get(recordingKey('Denver, le dernier dinosaure','Générique VF'));
  if(denver&&!excluded.has(denver.id))suppressed.add(recordingKey('Denver, le dernier dinosaure','Jean-Claude Corbel'));
  const toy=byId.get(recordingKey('Je suis ton ami','Charlélie Couture'));
  if(toy&&!excluded.has(toy.id))for(const id of [recordingKey('Je suis ton meilleur ami (Toy Story)','Richard Darbois / VF'),recordingKey('Ami, entends-tu / Je suis ton ami','Charlie Pivot (VF)')])suppressed.add(id);
  const screenView=item=>suppressed.has(item.id)&&!item.protectedFields?.includes('screenTags')?{...item,playlists:item.playlists.filter(tag=>!screenPlaylistTags.has(tag))}:item;
  const raw=all.map(screenView);
  const known=new Map(raw.map(t=>[t.id,t]));
  const active=raw.filter(t=>!excluded.has(t.id));
  const detected=recordingDuplicateGroups(active,previews),reasons=new Map();
  const note=(id,reason)=>{if(!reasons.has(id))reasons.set(id,new Set());reasons.get(id).add(reason);};
  for(const group of detected)for(const id of group.ids)note(id,duplicateReason(group.key));
  for(const track of active){
   if(screenCreditReview.has(track.id)&&!track.manualCorrection)note(track.id,'Autre crédit conservé hors des catégories écran — écoute à confirmer');
   const creditPending=track.creditCorrected&&!['manual','credit-verified'].includes(previews.get(track.id)?.status);
   if(creditPending||[recordingKey('Denver, le dernier dinosaure','Jean-Claude Corbel'),recordingKey('Je suis ton meilleur ami (Toy Story)','Richard Darbois / VF'),recordingKey('Ami, entends-tu / Je suis ton ami','Charlie Pivot (VF)')].includes(track.id))note(track.id,creditPending?'Crédit corrigé — contrôle audio conseillé':'Crédit ou version du film à confirmer');
  }
  const editorial=editorialAliasGroups.filter(group=>group.filter(id=>known.has(id)&&!excluded.has(id)).length>1);
  for(const group of editorial)for(const id of group)note(id,'Alias éditorial identifié');
  const hidden=new Set(),replacement=new Map(),grouped=new Map(),used=new Set();
  const editorialIds=new Set(editorial.flat());
  const stable=detected.filter(g=>g.key.startsWith('isrc:')||g.key.startsWith('deezer:')).filter(g=>g.ids.every(id=>!editorialIds.has(id)));
  const automatic=stable.filter(g=>{
   // Do not collapse overlapping or contradictory groups transitively.
   if(stable.some(other=>other!==g&&other.ids.some(id=>g.ids.includes(id))&&!(other.ids.length===g.ids.length&&other.ids.every(id=>g.ids.includes(id)))))return false;
   return safeRecordingGroup(g.ids.map(id=>known.get(id)),previews,this.musicAssistant);
  }).map(g=>g.ids);
  const score=t=>t.localId&&this.musicAssistant?.hasAudio(t.localId)?4:previews.get(t.id)?.status==='manual'?3:previews.get(t.id)?.provider_id?2:t.hasPreview&&t.deezerId?1:0;
  for(const group of [...editorial,...automatic]){
   const members=group.map(id=>known.get(id)).filter(t=>t&&!excluded.has(t.id));
   if(members.length<2||members.some(t=>used.has(t.id))||members.some((t,i)=>members.slice(i+1).some(other=>distinctRecording(t,other))))continue;
   // Explicit aliases are curated even when editorial work labels differ; avoid hiding contradictory recording evidence.
   if(new Set(members.map(t=>validRecordingIsrc(t.isrc)).filter(Boolean)).size>1)continue;
   const local=members.filter(t=>t.localId&&this.musicAssistant?.hasAudio(t.localId));
   if(local.length>1&&!local.every(t=>t.localId===local[0].localId||this.musicAssistant?.sameAudio?.(local[0].localId,t.localId)))continue;
   const manualProviders=new Set(members.filter(t=>previews.get(t.id)?.status==='manual').map(t=>previews.get(t.id)?.provider_id));
   if(manualProviders.size>1)continue;
   const best=members.reduce((a,b)=>score(b)>score(a)?b:a);
   const canonical=members.find(t=>t.work&&!t.workUnconfirmed)||members[0];
   for(const t of members){used.add(t.id);grouped.set(t.id,best.id);if(t.id!==best.id)hidden.add(t.id);}
   const aliasAudioIds=[...new Set(members.flatMap(t=>[t.localId?'local-'+t.localId:null,t.deezerId?String(t.deezerId):null,previews.get(t.id)?.provider_id?String(previews.get(t.id).provider_id):null]).filter(Boolean))];
   replacement.set(best.id,{...best,aliasAudioIds,work:best.manualCorrection?best.work:canonical.work||best.work,workSource:best.manualCorrection?best.workSource:canonical.workSource||best.workSource,workUnconfirmed:best.manualCorrection?best.workUnconfirmed:canonical.workUnconfirmed,artwork:best.artwork||members.find(t=>t.artwork)?.artwork,search:members.map(t=>t.search).join(' '),playlists:[...new Set(members.flatMap(t=>t.playlists))]});
  }
  if(review==='duplicates')return raw.map(t=>({...t,duplicateReview:reasons.has(t.id),duplicateReasons:[...(reasons.get(t.id)||[])],duplicateGroup:grouped.get(t.id)||null}));
  return raw.filter(t=>!hidden.has(t.id)).map(t=>replacement.get(t.id)||t);
 }

 matches({playlists,filters,review='',combine='cross',scope}) {
  const needsSaved=[...playlists,...(filters.base||[])].some(customId);
  const saved=needsSaved?new Map(this.savedPlaylists().map(item=>[item.id,item])):new Map();
  if([...playlists,...(filters.base||[])].some(id=>customId(id)&&!saved.has(id)))return null;
  const pool=this.catalogView(this.allTracks(),review,scope);
  const byId=this.playlistMatcher(saved,pool);
  const byFilters=selection=>{
   const families=Object.values(selection).map(ids=>ids.map(byId));
   return track=>families.every(family=>family.some(match=>match(track)));
  };
  const selectedFamilies=new Map();
  for(const id of playlists){
   if(id==='mix')continue;
   const family=combine==='mix'?'all':familyByPlaylist.get(id)||id;
   const members=selectedFamilies.get(family)||[];
   members.push(byId(id));
   selectedFamilies.set(family,members);
  }
  const selected=combine==='mix'&&playlists.includes('mix')?[]:[...selectedFamilies.values()];
  const extra=byFilters(filters);
  return pool.filter(track=>selected.every(family=>family.some(match=>match(track)))&&extra(track));
 }

 playlistMatcher(saved,tracks){
  const matchers=new Map(),resolving=new Set();
  let context;
  const values=track=>{context??=this.smartContext(tracks);return context(track);};
  function byId(id){
   if(matchers.has(id))return matchers.get(id);
   if(id==='mix')return ()=>true;
   const playlist=saved.get(id);
   if(validFilters.period.has(id))return track=>track.year>0&&(id==='year-'+track.year||id===decadeId(track.year-track.year%10));
   if(!playlist||playlist.imported)return track=>track.playlists.includes(id);
   if(resolving.has(id))return ()=>false;
   resolving.add(id);
   const f=playlist.filters||{};
   let match;
   if(f.smart){const rules=parseSmartRules(f.smart);const excluded=new Set(f.excluded||[]);match=track=>!excluded.has(track.id)&&track.playlistMembership?.[id]!==false&&!!rules&&smartMatches(rules,values(track));}
   else if(f.static){const ids=new Set(f.static);match=track=>track.playlistMembership?.[id]??ids.has(track.id);}
   else {const families=Object.values(f).map(ids=>ids.map(byId));match=track=>track.playlistMembership?.[id]??families.every(family=>family.some(test=>test(track)));}
   resolving.delete(id);
   matchers.set(id,match);
   return match;
  }
  return byId;
 }

 summary() {
  const excluded=this.exclusions();
  const mode=this.catalogMode();
  const historical=this.allTracks(),fullCount=historical.length,customCount=this.filterActiveCatalog(historical,'custom').length;
  const all=this.catalogView(historical),counts=new Map(),correctedYears=new Set([...this.manualCorrections()].filter(([,row])=>Object.hasOwn(row,'year')).map(([id])=>id));
  for(const track of all)if(!excluded.has(track.id))for(const id of new Set([...track.playlists,'mix']))counts.set(id,(counts.get(id)||0)+1);
  const categories=libraryGroups().map(group=>({...group,playlists:group.playlists.map(playlist=>({
   ...playlist,references:counts.get(playlist.id)||0,
   playable:null
  }))}));
  const active=all.filter(track=>!excluded.has(track.id)),previews=this.previews();
  const audioCounts=libraryAudioCounts(active,track=>this.previewInfo(previews,track));
  const retries=this.previewRetryRows();
  const retryTracks=active.filter(t=>retries.has(t.id)&&this.previewInfo(previews,t).preview?.provider!=='MP3 local');
  const audioRetryCounts={scheduled:retryTracks.filter(t=>retries.get(t.id).next_at>Date.now()).length,due:retryTracks.filter(t=>retries.get(t.id).next_at<=Date.now()).length};
  const artworkCounts={local:0,remote:0,missing:0};
  for(const track of active)artworkCounts[!track.artwork?'missing':/^\/api\/music\/(?:card-)?artwork\//.test(track.artwork)?'local':'remote']++;
  const reviewCounts=Object.fromEntries(['genre','year','artwork','audio','corrected','metadata'].map(review=>[review,active.filter(track=>musicReviewMatch(track,review,review==='audio'?this.previewInfo(previews,track):{})).length]));
  const duplicateRows=this.catalogView(historical,'duplicates').filter(t=>!excluded.has(t.id)&&t.duplicateReview);
  reviewCounts.duplicates=duplicateRows.length;
  const duplicateCounts={grouped:duplicateRows.filter(t=>t.duplicateGroup&&t.duplicateGroup!==t.id).length,unresolved:duplicateRows.filter(t=>!t.duplicateGroup).length};
  const disneyFilms=new Map();
  for(const track of active)if(track.playlists.includes('disney')&&track.work&&!track.workUnconfirmed){const name=cleanScreenWorkTitle(track.work),key=screenWorkKey(name);const old=disneyFilms.get(key)||{name,count:0};old.count++;disneyFilms.set(key,old);}
  const saved=this.savedPlaylists(),smartMatcher=this.playlistMatcher(new Map(saved.map(p=>[p.id,p])),active);
  if(saved.length)categories.push({id:'custom',name:'Playlists personnalisées',icon:'🎛️',
   playlists:saved.map(item=>({...item,icon:'🎛️',references:active.filter(smartMatcher(item.id)).length,playable:null}))});
  return {...(this.localAudio?{localAudio:true}:{}),...(this.musicResources?{resourcesEnabled:true}:{}),catalogMode:mode,fullCount,customCount,categories,references:categories.find(group=>group.id==='hits').playlists.find(item=>item.id==='mix').references,
   total:mode==='custom'?customCount:fullCount,audioCounts,audioRetryCounts,artworkCounts,duplicateCounts,artworkCovered:artworkCounts.local+artworkCounts.remote,artworkLocal:artworkCounts.local,playable:null,filterFamilies,deezerSources:this.importedSources(),assistant:this.musicAssistant?.configured(),musicPending:this.importState().tracks.filter(item=>!tracksById.has(item.id)&&item.classificationVersion!==1).length,musicClassificationReview:all.filter(item=>!excluded.has(item.id)&&item.classificationReview===true).length,reviewCounts,disneyFilms:[...disneyFilms.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr')),manualMusicTags:[...manualMusicTags],manualCorrectionCount:all.filter(item=>item.manualCorrection).length,metadataPending:this.importState().tracks.filter(item=>!item.metadataChecked).length,linkProposals:this.linkProposals(),yearProposals:this.yearProposals().filter(row=>!correctedYears.has(row.id)).slice(0,100),import:this.refresh()};
 }

 list(params,pageSize=libraryPage) {
  pageSize=Math.max(1,Math.min(10000,Number(pageSize)||libraryPage));
  const {offset,query,excluded,sort,review,work}=params;
  const exclusions=this.exclusions();
  const pool=this.matches(params);
  if(!pool)return null;
  const terms=query.split(' ').filter(Boolean);
  const previews=this.previews();
  const matches=pool.filter(track=>exclusions.has(track.id)===excluded&&terms.every(term=>track.search.includes(term))&&(!work||screenWorkKey(track.work)===screenWorkKey(work))&&musicReviewMatch(track,review,review==='audio'?this.previewInfo(previews,track):{}));
  if(sort==='source'&&params.playlists.length===1){const source=this.importState().sources.find(p=>p.playlistId===params.playlists[0]);if(source){const rank=new Map(source.ids.map((id,i)=>[id,i]));matches.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));}}
  if(sort==='artist')matches.sort((a,b)=>a.artist.localeCompare(b.artist,'fr'));
  if(sort.startsWith('year'))matches.sort((a,b)=>Number(!a.year)-Number(!b.year)||
   (sort==='year'?a.year-b.year:b.year-a.year));
  const retries=this.previewRetryRows();
  const custom=pageSize===10000&&params.playlists?.includes('mix')?this.savedPlaylists().filter(p=>!p.imported):[];
  const member=this.playlistMatcher(new Map(custom.map(p=>[p.id,p])),pool);
  const tracks=matches.slice(offset,offset+pageSize).map(track=>({...this.describe(track),
   ...(custom.length?{customLists:custom.filter(p=>member(p.id)(track)).map(p=>p.id)}:{}),
   excluded:Number(excluded),available:null,audioStatus:'unknown',...this.previewInfo(previews,track),...this.previewRetryInfo(retries,track.id)}));
  return {tracks,total:matches.length,next:offset+pageSize<matches.length?offset+pageSize:null,playable:null};
 }

 screenPosterInventory(){
  // Same normalization as the browser; keep different adaptations distinct.
  const keyOf=screenWorkKey;
  const rows=new Map(),explicit=new Map();
  for(const [work,tags,source] of SCREEN_WORKS){const id=source?.match(/^https:\/\/www\.imdb\.com\/title\/(tt\d{7,10})\//)?.[1];if(id)explicit.set(keyOf(work),id);}
  for(const track of this.allTracks()){
   if(!track.work||track.workUnconfirmed||!track.playlists.some(t=>screenPlaylistTags.has(t)&&t!=='ads'))continue;
   const key=keyOf(track.work);if(!key||key.length>200)continue;
   const old=rows.get(key)||{key,title:cleanScreenWorkTitle(track.work),tags:[],references:0,imdb:explicit.get(key)||null};
   old.tags=[...new Set([...old.tags,...track.playlists.filter(t=>screenPlaylistTags.has(t)&&t!=='ads')])];old.references++;
   rows.set(key,old);
  }
  return [...rows.values()].sort((a,b)=>a.title.localeCompare(b.title,'fr'));
 }
 describe({id,title,artist,year,work,source,workSource,workUnconfirmed,playlists,deezerId,localId,proposedYear,yearSource,artwork,album,isrc,genreLabels,classificationSource,classificationReview,manualCorrection,confirmedCover,duplicateReasons,duplicateGroup,creditCorrected,aliasAudioIds,protectedFields,...extra}) {
  return {...Object.fromEntries(cardMetadataFields.filter(key=>Object.hasOwn(extra,key)).map(key=>[key,extra[key]])),protectedFields:protectedFields||[],screenCandidate:soundtrackSuggestion({title,artist,album,work,workUnconfirmed,protectedFields,releaseYear:extra.releaseYear}),manualArtwork:Boolean(extra.manualArtwork),sharedArtwork:Boolean(extra.sharedArtwork),albumResourceId:extra.albumResourceId||null,workResourceIds:extra.workResourceIds||[],primaryWork:extra.primaryWork||null,workPoster:extra.workPoster||null,workPosterSource:extra.workPosterSource||null,gameWorkPoster:extra.gameWorkPoster||null,gameWorkPosterSource:extra.gameWorkPosterSource||null,rejectedVersions:extra.rejectedVersions||[],id,title,artist,...(aliasAudioIds?.length?{aliasAudioIds}:{}),creditCorrected:Boolean(creditCorrected),duplicateReasons:duplicateReasons||[],duplicateGroup:duplicateGroup||null,confirmedCover:confirmedCover||null,manualCorrection:manualCorrection===true,artwork:artwork||null,album:album||null,isrc:isrc||null,genreLabels:genreLabels||[],classificationSource:classificationSource||null,classificationReview:classificationReview===true,year:year||null,proposedYear:proposedYear||null,yearSource:yearSource||null,localFile:Boolean(localId&&this.musicAssistant?.hasAudio(localId)),...(deezerId?{deezerId,deezerLink:'https://www.deezer.com/track/'+deezerId}:{}),work:work?(['TMDB','TVmaze','OMDb'].includes(workSource)?work:cleanScreenWorkTitle(work)):work,workSource,workUnconfirmed,source:librarySources[source]??source??null,
   genres:playlists.filter(tag=>validFilters.genres.has(tag)),
   origins:playlists.filter(tag=>validFilters.origin.has(tag)),playlists};
 }

 candidates(params) {
  const excluded=this.exclusions();
  const previews=this.previews(),retries=this.previewRetryRows();
  const rows=this.matches({...params,review:''});if(!rows)return null;
  const saved=params.playlists?.includes('mix')?this.savedPlaylists():[],matcher=this.playlistMatcher(new Map(saved.map(p=>[p.id,p])),rows);
  return rows.filter(track=>!excluded.has(track.id)).map(track=>({...this.describe(track),
   ...(saved.length?{playlists:[...new Set([...track.playlists.filter(id=>!saved.some(p=>p.id===id)),...saved.filter(p=>matcher(p.id)(track)).map(p=>p.id)])]}:{}),
   ...this.previewInfo(previews,track),...this.previewRetryInfo(retries,track.id)}));
 }

 previewRetryRows(){
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_preview_retry'").toArray().length)return new Map();
  return new Map(this.db.exec('SELECT id,attempts,next_at,reason FROM library_preview_retry').toArray().map(row=>[row.id,row]));
 }
 recordPreviewFailure(id,reason){
  if(!this.localAudio||!['provider','playback','unavailable'].includes(reason)||!this.allTracks().some(t=>t.id===id))return null;
  this.db.exec('CREATE TABLE IF NOT EXISTS library_preview_retry (id TEXT PRIMARY KEY, attempts INTEGER NOT NULL, next_at INTEGER NOT NULL, reason TEXT NOT NULL)');
  const previous=this.previewRetryRows().get(id);
  const attempts=Math.min(20,(previous?.attempts||0)+1);
  const delay=Math.min(7*86400000,(reason==='unavailable'?86400000:300000)*2**Math.min(10,attempts-1));
  const nextAt=Date.now()+delay;
  this.db.exec('INSERT INTO library_preview_retry (id,attempts,next_at,reason) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET attempts=excluded.attempts,next_at=excluded.next_at,reason=excluded.reason',id,attempts,nextAt,reason);
  return {attempts,nextAt,reason};
 }
 clearPreviewFailure(id){
  if(this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_preview_retry'").toArray().length)this.db.exec('DELETE FROM library_preview_retry WHERE id=?',id);
 }
 previewRetryInfo(retries,id){
  const row=retries.get(id);
  return row?{audioRetryAt:row.next_at,audioRetryAttempts:row.attempts,audioRetryReason:row.reason}:{};
 }

 previews() {
  if(!this.localAudio||!this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_preview'").toArray().length)return new Map();
  const statuses=this.db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='library_preview_status'").toArray().length;
  const rows=this.db.exec(statuses?'SELECT p.id,p.provider_id,p.explicit,s.status FROM library_preview p LEFT JOIN library_preview_status s ON s.id=p.id':'SELECT id,provider_id,explicit FROM library_preview').toArray();
  return new Map(rows.map(row=>[row.id,row]));
 }

 previewInfo(previews,track) {
  const association=track.deezerAssociation;
  const selected=association?{provider_id:association.hasPreview?association.id:null,explicit:association.explicit,status:'manual'}:null;
  const manual=selected||previews.get(track.id);
  if(track.localId&&this.musicAssistant?.hasAudio(track.localId)){
   return {audioReviewed:true,...(manual?.status==='manual'?{manualAudio:true,deezerLink:'https://www.deezer.com/track/'+(association?.id||manual.provider_id)}:{}),preview:{id:'local-'+track.localId,title:track.title,artist:track.artist,
    preview:'/api/music/local/'+track.localId,provider:'MP3 local',explicit:Boolean(track.explicit),artwork:track.artwork||null,
    ...(track.deezerId?{link:'https://www.deezer.com/track/'+track.deezerId}:{})}};
  }
  const row=manual;
  if(track.creditCorrected&&row?.status!=='manual'&&row?.status!=='credit-verified'&&row?.provider_id)return {audioReviewed:false,preview:null,audioStatus:'credit-review',deezerLink:'https://www.deezer.com/track/'+row.provider_id};
  if(track.creditCorrected&&!row&&track.deezerId)return {audioReviewed:false,preview:null,audioStatus:'credit-review',deezerLink:'https://www.deezer.com/track/'+track.deezerId};
  if((!row||(!row.provider_id&&['no-match','ambiguous'].includes(row.status)))&&track.deezerId&&track.hasPreview)return {audioReviewed:false,preview:{id:track.deezerId,title:track.title,artist:track.artist,preview:'/api/music/preview/'+track.deezerId,provider:'Deezer',link:'https://www.deezer.com/track/'+track.deezerId,explicit:Boolean(track.explicit),artwork:track.artwork||null}};
  if(!association&&!track.creditCorrected&&track.alternatePreviewId&&!row?.provider_id&&!track.hasPreview)
   return {audioReviewed:false,preview:{id:track.alternatePreviewId,title:track.title,artist:track.artist,preview:'/api/music/preview/'+track.alternatePreviewId,provider:'Deezer',link:'https://www.deezer.com/track/'+track.alternatePreviewId,artwork:track.artwork||null}};
  if(!row)return {};
  const preview=row.provider_id?{
   id:row.provider_id,title:track.title,artist:track.artist,
   preview:'/api/music/preview/'+row.provider_id,provider:'Deezer',artwork:track.artwork||null,
   link:'https://www.deezer.com/track/'+row.provider_id,explicit:Boolean(row.explicit)
  }:null;
  return {audioReviewed:true,preview,audioStatus:row.status||(preview?'verified':'legacy'),manualAudio:row.status==='manual',...(association?{deezerLink:'https://www.deezer.com/track/'+association.id}:preview?{deezerLink:preview.link}:{})};
 }

 savePreview(id,providerId,explicit,status) {
  const reference=this.allTracks().find(track=>track.id===id);
  if(!this.localAudio||!reference)return false;
  const prior=this.previews().get(id);
  if(status!=='manual'&&(prior?.status==='manual'||reference.deezerAssociation))return true;
  if(providerId||['no-match','ambiguous'].includes(status))this.clearPreviewFailure(id);
  if(reference.creditCorrected&&!providerId&&prior?.provider_id)return true;
  if(reference.creditCorrected&&status==='verified'&&providerId)status='credit-verified';
  this.db.exec('CREATE TABLE IF NOT EXISTS library_preview (id TEXT PRIMARY KEY, provider_id TEXT, explicit INTEGER NOT NULL)');
  this.db.exec(`
   INSERT INTO library_preview (id,provider_id,explicit) VALUES (?,?,?)
   ON CONFLICT(id) DO UPDATE SET provider_id=excluded.provider_id,explicit=excluded.explicit
  `,id,providerId,Number(explicit));
  this.db.exec('CREATE TABLE IF NOT EXISTS library_preview_status (id TEXT PRIMARY KEY, status TEXT NOT NULL)');
  this.db.exec('INSERT INTO library_preview_status (id,status) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status',id,status||(providerId?'verified':'legacy'));
  return true;
 }

 cardArtwork(id){
  if(!this.localAudio||!/^[a-f0-9]{64}$/.test(id))return null;
  if(!this.db.exec("SELECT 1 FROM sqlite_master WHERE name='library_card_artwork'").toArray().length)return null;
  return this.db.exec('SELECT data FROM library_card_artwork WHERE id=?',id).toArray()[0]?.data||null;
 }

 setExcluded(id,excluded) {return this.setExcludedMany([id],excluded).ok;}

 setExcludedMany(ids,excluded) {
  const unique=[...new Set(ids)],wanted=new Set(unique);
  const tracks=this.allTracks().filter(t=>wanted.has(t.id));
  if(tracks.length!==unique.length)return {ok:false,error:'Titre introuvable. Aucun titre modifié.'};
  const existing=this.exclusions();
  if(this.localAudio)this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.exec(`CREATE TABLE IF NOT EXISTS library_track (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, artist TEXT NOT NULL,
    year INTEGER NOT NULL, work TEXT, source TEXT, search TEXT NOT NULL, excluded INTEGER NOT NULL DEFAULT 0
   )`);
   for(const track of tracks)if(existing.has(track.id)!==excluded)this.db.exec(`
    INSERT INTO library_track (id,title,artist,year,work,source,search,excluded) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET excluded=excluded.excluded
   `,track.id,track.title,track.artist,track.year,track.work,track.source,track.search,Number(excluded));
   if(this.localAudio)this.db.exec('COMMIT');
   return {ok:true,count:unique.length};
  }catch(error){if(this.localAudio)this.db.exec('ROLLBACK');throw error;}
 }

 refresh() {
  return {version:LIBRARY_REVISION,cursor:seedTracks.length,total:seedTracks.length,finished:true};
 }

 listCartoucheurAssets(){
  this.db.exec('CREATE TABLE IF NOT EXISTS cartoucheur_asset (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)');
  return this.db.exec('SELECT id,name,kind,mime,size,created FROM cartoucheur_asset ORDER BY created DESC,id').toArray();
 }

 getCartoucheurAsset(id){
  if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))return null;
  this.db.exec('CREATE TABLE IF NOT EXISTS cartoucheur_asset (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)');
  const rows=this.db.exec('SELECT id,name,kind,mime,size,created,data FROM cartoucheur_asset WHERE id=?',id).toArray();
  if(!rows.length)return null;
  const row=rows[0];
  return {...row,data:new Uint8Array(row.data)};
 }

 saveCartoucheurAsset({id,name,kind,mime,data}){
  const types={
   sound:new Set(['audio/mpeg','audio/wav','audio/x-wav','audio/ogg']),
   visual:new Set(['image/png','image/jpeg','image/webp','image/gif'])
  };
  if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)||
     typeof name!=='string'||!name.trim()||name.trim().length>80||
     !Object.hasOwn(types,kind)||!types[kind].has(mime)||
     !(data instanceof Uint8Array)||data.length<1||data.length>10*1024*1024)return false;
  this.db.exec('CREATE TABLE IF NOT EXISTS cartoucheur_asset (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)');
  const usage=this.db.exec('SELECT COUNT(*) AS count,COALESCE(SUM(size),0) AS size FROM cartoucheur_asset').toArray()[0];
  const kindCount=this.db.exec('SELECT COUNT(*) AS count FROM cartoucheur_asset WHERE kind=?',kind).toArray()[0]?.count||0;
  if(kindCount>=8||usage.size+data.length>50*1024*1024)return false;
  this.db.exec('INSERT INTO cartoucheur_asset (id,name,kind,mime,size,data,created) VALUES (?,?,?,?,?,?,?)',
   id,name.trim().slice(0,80),kind,mime,data.length,data,Date.now());
  return true;
 }

 deleteCartoucheurAsset(id){
  if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))return false;
  this.db.exec('CREATE TABLE IF NOT EXISTS cartoucheur_asset (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)');
  const exists=this.db.exec('SELECT id FROM cartoucheur_asset WHERE id=?',id).toArray().length>0;
  if(exists)this.db.exec('DELETE FROM cartoucheur_asset WHERE id=?',id);
  return exists;
 }

 // Alarms scheduled by the old importer can still be delivered after deployment.
 alarm() {}
}

