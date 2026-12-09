import {normalize,randomUUID} from './engine.js';
import {lookupWorkPoster,workReleaseYear} from './work-posters.js';
import {cleanScreenWorkTitle} from './screen-titles.js';
export const THEMES=[['fr','🇫🇷','Variété française','Des classiques aux refrains récents'],['pop','🎸','Pop & rock','Les voix et les riffs incontournables'],['dance','🪩','Disco & dance','De quoi faire danser la salle'],['rap','🎤','Rap français','Flow, refrains et générations'],['eighties','📼','Les années 80','Une sélection de titres de cette décennie'],['family','🌈','En famille','Petits et grands dans la même équipe']];
export const CHALLENGES=[['title','🎵','Le titre'],['artist','🎤','L’artiste'],['both','⚡','Titre + artiste'],['cover','🖼️','Pochette mystère'],['artistTitle','💿','Parmi ses titres'],['mix','🎲','Surprise !']];
export function shuffle(values){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export const cleanTitle=s=>String(s).replace(/\s*\((?:.*?remaster.*?|.*?version.*?|.*?edition.*?)\)\s*/gi,' ').replace(/\s*-\s*(?:remaster|radio edit).*$/i,'').trim();
// The year belongs to the recording listed here, not to a later reissue.
export const SPECIAL_TRACKS={
 timeline:[
  ['I Want to Hold Your Hand','The Beatles',1963],['Respect','Aretha Franklin',1967],
  ['Bohemian Rhapsody','Queen',1975],['Dancing Queen','ABBA',1976],
  ['Billie Jean','Michael Jackson',1982],['Take On Me','a-ha',1985],
  ['Smells Like Teen Spirit','Nirvana',1991],['Wannabe','Spice Girls',1996],
  ['Crazy in Love','Beyoncé',2003],['Umbrella','Rihanna',2007],
  ['Rolling in the Deep','Adele',2010],['Get Lucky','Daft Punk',2013],
  ['Shape of You','Ed Sheeran',2017],['Blinding Lights','The Weeknd',2019],
  ['Flowers','Miley Cyrus',2023]
 ],
 coversQuiz:[
  ['Hallelujah','Jeff Buckley','Leonard Cohen'],['I Will Always Love You','Whitney Houston','Dolly Parton'],
  ['Nothing Compares 2 U','Sinéad O’Connor','The Family'],['Girls Just Want to Have Fun','Cyndi Lauper','Robert Hazard'],
  ['Tainted Love','Soft Cell','Gloria Jones'],['I Love Rock ’n’ Roll','Joan Jett & The Blackhearts','The Arrows'],
  ['The Man Who Sold the World','Nirvana','David Bowie'],['Valerie','Mark Ronson','The Zutons'],
  ['Respect','Aretha Franklin','Otis Redding'],['Killing Me Softly With His Song','Fugees','Lori Lieberman'],
  ['Twist and Shout','The Beatles','The Top Notes'],['All Along the Watchtower','Jimi Hendrix','Bob Dylan'],
  ["Les Mots bleus","Alain Bashung","Christophe"],
  ["Ma Benz","Brigitte","Suprême NTM"],
  ["Axel F","Crazy Frog","Harold Faltermeyer"],
  ["Caruso","Florent Pagny","Lucio Dalla"],
  ["Mad World","Gary Jules","Tears for Fears"],
  ["It's Raining Men","Geri Halliwell","The Weather Girls"],
  ["Diego libre dans sa tête","Johnny Hallyday","France Gall"],
  ["Désenchantée","Kate Ryan","Mylène Farmer"],
  ["Ella, elle l'a","Kate Ryan","France Gall"],
  ["Bette Davis Eyes","Kim Carnes","Jackie DeShannon"],
  ["Self Control","Laura Branigan","Raf"],
  ["La Bamba","Los Lobos","Ritchie Valens"],
  ["Je vais t'aimer","Louane","Michel Sardou"],
  ["Je vole","Louane","Michel Sardou"],
  ["À nos actes manqués","M. Pokora","Fredericks Goldman Jones"],
  ["Beggin'","Måneskin","The Four Seasons"],
  ["Mon amant de Saint-Jean","Patrick Bruel","Lucienne Delyle"],
  ["Only You","The Flying Pickets","Yazoo"],
  ["I'm Every Woman","Whitney Houston","Chaka Khan"],
  ["Killing Me Softly","Fugees","Lori Lieberman","Killing Me Softly With His Song"],
  ["On écrit sur les murs","Kids United","Demis Roussos"],
  ["Smooth Criminal","Alien Ant Farm","Michael Jackson"],
  ["I Shot the Sheriff","Eric Clapton","Bob Marley & the Wailers"],
  ["Knockin' on Heaven's Door","Guns N' Roses","Bob Dylan"],
  ["With a Little Help from My Friends","Joe Cocker","The Beatles"],
  ["The Tide Is High","Blondie","The Paragons"],
  ["Don't Let Me Be Misunderstood","Santa Esmeralda","Nina Simone"],
  ["Don't Leave Me This Way","The Communards","Harold Melvin & The Blue Notes"],
  ["Don't Leave Me This Way","Thelma Houston","Harold Melvin & The Blue Notes"],
  // Adaptations : le titre de la première version peut être différent.
  ["Belinda","Claude François","Boulevard","Miss Belinda"],
  ["Belles ! Belles ! Belles !","Claude François","The Everly Brothers","Made to Love"],
  ["Cette année-là","Claude François","The Four Seasons","December, 1963 (Oh, What a Night)"],
  ["Gabrielle","Johnny Hallyday","Tony Cole","The King Is Dead"],
  ["L'Idole des jeunes","Johnny Hallyday","Ricky Nelson","Teenage Idol"],
  ["Noir c'est noir","Johnny Hallyday","Los Bravos","Black Is Black"],
  ["À présent tu peux t’en aller","Les Surfs","Dusty Springfield","I Only Want to Be with You"],
  ["Le Premier Jour (du reste de ta vie)","Étienne Daho","Sarah Cracknell","Ready or Not"],
  ["My Way","Frank Sinatra","Claude François","Comme d'habitude"],
  ["I Will Survive (Version Coupe du Monde 98)","Hermes House Band","Gloria Gaynor","I Will Survive","I Will Survive (La La La)"],
  ["Popcorn (Générique / Pub)","Hot Butter","Gershon Kingsley","Popcorn","Popcorn"],
  ["The Good, the Bad and the Ugly","Hugo Montenegro","Ennio Morricone","The Good, the Bad and the Ugly"],
  ["Charmed (How Soon Is Now?)","Love Spit Love","The Smiths","How Soon Is Now?","How Soon Is Now?"],
  ["I'm a Believer (Shrek / Smash Mouth)","Smash Mouth","The Monkees","I'm a Believer","I'm a Believer"],
  ["Tu m’oublieras","Larusso","Irma Jackson","You Will Forget"]
 ],
 tvThemes:[
  ['I’ll Be There for You','The Rembrandts','Friends'],
  ['Game of Thrones','Ramin Djawadi','Game of Thrones'],
  ['Stranger Things','Kyle Dixon','Stranger Things'],
  ['Pokémon Theme','Jason Paige','Pokémon','Pokémon Theme-New Studio Recording'],
  ['The Simpsons Theme','Danny Elfman','Les Simpson','"The Simpsons" Main Title Theme'],
  ['The X-Files Theme','Mark Snow','X-Files','Materia Primoris: The X-Files Theme (Main Title)'],
  ['Where Everybody Knows Your Name','Gary Portnoy','Cheers'],
  ['The Fresh Prince of Bel-Air','DJ Jazzy Jeff & The Fresh Prince','Le Prince de Bel-Air'],
  ['I Don’t Want to Wait','Paula Cole','Dawson'],
  ['California','Phantom Planet','Newport Beach'],
  ['Teardrop','Massive Attack','Dr House'],
  ['Boss of Me','They Might Be Giants','Malcolm'],
  ['Love and Marriage','Frank Sinatra','Mariés, deux enfants'],
  ['Goldorak','Noam','Goldorak','Goldorak (Générique original de la série TV)'],
  ['Capitaine Flam','Richard Simon','Capitaine Flam','Capitaine Flam: La chevauchée du Capitaine Flam'],
  ['Boogie Body','Rock the Factory','C’est pas sorcier']
 ],
 soundtrack:[
  ['My Heart Will Go On','Céline Dion','Titanic'],['Eye of the Tiger','Survivor','Rocky III'],
  ['Ghostbusters','Ray Parker Jr.','SOS Fantômes'],['Footloose','Kenny Loggins','Footloose'],
  ['A Thousand Miles','Vanessa Carlton','FBI : Fausses blondes infiltrées'],
  ['You’ve Got a Friend in Me','Randy Newman','Toy Story'],
  ['I’ll Be There for You','The Rembrandts','Friends'],
  ['Game of Thrones','Ramin Djawadi','Game of Thrones'],
  ['Stranger Things','Kyle Dixon','Stranger Things'],
  ['Shallow','Lady Gaga','A Star Is Born'],
  ['Happy','Pharrell Williams','Moi, moche et méchant 2'],
  ['(I’ve Had) The Time of My Life','Bill Medley','Dirty Dancing']
 ]
};
export function matchSpecialTrack(tracks,title,artist,alternateTitle,{exactArtist=false}={}){
 const titles=[title,alternateTitle].filter(Boolean).map(normalize);
 const artistKey=normalize(artist);
 return tracks.find(t=>t.preview&&titles.includes(normalize(cleanTitle(t.title)))&&(exactArtist?exactCoverArtist(t.artist,artist):normalize(t.artist).startsWith(artistKey)));
}
export function isChronologyPlaylist(id){return /^(?:year-|decade-)\d{4}$|^\d{4}$/.test(String(id));}
export function timelineEntry(track,screen=false){
 if(screen){if(!track.work||track.workUnconfirmed)return null;const title=frenchScreenTitle(track.work),year=workReleaseYear(track.work)||workReleaseYear(title);return year?[title,cleanTitle(track.title)+' · '+track.artist,year]:null;}
 return Number.isInteger(track.year)&&track.year>=1900?[track.title,track.artist,track.year]:null;
}
const COVER_ARTIST_ALIASES=[['The Four Seasons','Frankie Valli & The Four Seasons','Frankie Valli and The Four Seasons'],['The Everly Brothers','Everly Brothers'],['Hugo Montenegro','Hugo Montenegro and His Orchestra'],['Suprême NTM','NTM'],['M. Pokora','Matt Pokora'],['Fredericks Goldman Jones','Fredericks, Goldman, Jones'],['The Monkees','Monkees'],['Ricky Nelson','Rick Nelson'],['Fugees','The Fugees'],['The Communards','Communards','Communards with Sarah Jane Morris'],['Bob Marley & the Wailers','Bob Marley and the Wailers'],['Harold Melvin & The Blue Notes','Harold Melvin and the Blue Notes']];
function exactCoverArtist(a,b){const left=normalize(a),right=normalize(b);return left===right||COVER_ARTIST_ALIASES.some(group=>{const keys=group.map(normalize);return keys.includes(left)&&keys.includes(right);});}
export function coverPair(title,artist){
 const key=value=>normalize(cleanTitle(value));
 return SPECIAL_TRACKS.coversQuiz.find(([name,cover,,,providerTitle])=>[name,providerTitle].filter(Boolean).some(value=>key(value)===key(title))&&exactCoverArtist(cover,artist))||null;
}
export function coverEntry(title,artist){const pair=coverPair(title,artist);return pair?[title,artist,pair[2],pair[3]||pair[0],pair[4]||pair[0]]:null;}
export function orientCoverEntries(entries,direction='cover'){
 const ordered=shuffle(entries),out=[];
 for(const row of ordered){
  const reverse=direction==='original'||direction==='mixed'&&out.length%2===1;
  if(reverse&&row.originalTrack)out.push({entry:[row.originalTrack.title||row.entry[3]||row.entry[0],row.entry[2],row.entry[1]],track:row.originalTrack,coverDirection:'original',otherTrack:row.track,otherTitle:row.entry[4]||row.entry[0]});
  else if(direction!=='original')out.push({...row,coverDirection:'cover',otherTrack:row.originalTrack,otherTitle:row.entry[3]||row.entry[0]});
 }
 return out;
}
export function screenTitle(value){return cleanScreenWorkTitle(value);}

const frenchWorks={ladyandthetramp:'La Belle et le Clochard',thelionking:'Le Roi Lion',beautyandthebeast:'La Belle et la Bête',thelittlemermaid:'La Petite Sirène',tangled:'Raiponce',frozen:'La Reine des neiges',moana:'Vaiana, la légende du bout du monde',thejunglebook:'Le Livre de la jungle',snowwhiteandthesevendwarfs:'Blanche-Neige et les Sept Nains',sleepingbeauty:'La Belle au bois dormant',cinderella:'Cendrillon',despicableme:'Moi, moche et méchant',despicableme2:'Moi, moche et méchant 2',thearistocats:'Les Aristochats',thehunchbackofnotredame:'Le Bossu de Notre-Dame',theprincessandthefrog:'La Princesse et la Grenouille',theincredibles:'Les Indestructibles',findingnemo:'Le Monde de Nemo',findingdory:'Le Monde de Dory',ghostbusters:'SOS Fantômes',thebodyguard:'Bodyguard',backtothefuture:'Retour vers le futur',thepinkpanther:'La Panthère rose',thefreshprinceofbelair:'Le Prince de Bel-Air',thesimpsons:'Les Simpson'};
export const SCREEN_PLAYLISTS=['cartoons','films','series','tv','shows','disney'];
export function isScreenSelection(ids){return !!ids?.length&&ids.every(id=>SCREEN_PLAYLISTS.includes(id));}
export function screenQuestionPrompt(ids){
 const types=new Set((ids||[]).map(id=>id==='films'?'film':id==='cartoons'?'cartoon':id==='series'?'series':['tv','shows'].includes(id)?'tv':'mixed'));
 if(types.size===1){const type=[...types][0];return ({film:'De quel film vient cet extrait ?',cartoon:'De quel dessin animé vient cet extrait ?',series:'De quelle série vient cet extrait ?',tv:'De quelle émission vient cet extrait ?'})[type]||'De quelle œuvre vient cet extrait ?';}
 return 'De quel film, dessin animé, série ou émission vient cet extrait ?';
}
export function frenchScreenTitle(value){const title=screenTitle(value);return frenchWorks[normalize(title)]||title;}
export function screenChoiceWorks(references,ids){
 if(!isScreenSelection(ids))return [];
 return [...new Map(references.filter(t=>t.work&&!t.workUnconfirmed&&ids.some(id=>t.playlists?.includes(id))).map(t=>[normalize(frenchScreenTitle(t.work)),frenchScreenTitle(t.work)])).values()].filter(Boolean);
}
export function screenPoster(work){return lookupWorkPoster(work)||lookupWorkPoster(frenchScreenTitle(work));}
export function fairWrongChoices(values,answer,count,usage=new Map(),recent=[]){
 const unique=[...new Map(values.filter(v=>normalize(v)&&normalize(v)!==normalize(answer)).map(v=>[normalize(v),v])).values()];
 const usedRecently=new Set(recent.map(normalize));
 const picked=shuffle(unique).sort((a,b)=>(usage.get(normalize(a))||0)-(usage.get(normalize(b))||0)||Number(usedRecently.has(normalize(a)))-Number(usedRecently.has(normalize(b)))).slice(0,count);
 for(const value of picked)usage.set(normalize(value),(usage.get(normalize(value))||0)+1);
 return picked;
}

export function specialQuestions(mode,entries,config){
 const soundtrack=['soundtrack','tvThemes','allSoundtracks'].includes(mode);
 const sources=mode==='allSoundtracks'?[...SPECIAL_TRACKS.soundtrack,...SPECIAL_TRACKS.tvThemes]:SPECIAL_TRACKS[mode];
 const choiceIndex=mode==='coversQuiz'&&config.coversDirection==='original'?1:2;
 const values=[...new Set([...sources.map(entry=>entry[choiceIndex]),...(mode==='coversQuiz'&&config.coversDirection==='mixed'?sources.map(entry=>entry[1]):[]),...entries.map(item=>item.entry[2])])];
 const worksOptions=soundtrack?[...new Map((config.screenOptions?.length?config.screenOptions:values).map(frenchScreenTitle).filter(Boolean).map(title=>[normalize(title),title])).values()]:[];
 const usage=new Map();let recent=[];
 const out=[],works=new Set(),duos=new Set(),timelineWorks=new Set();
 for(const {track,entry,coverDirection,otherTrack,otherTitle} of (mode==='coversQuiz'&&config.coversDirection==='mixed'?entries:shuffle(entries))){
  if(soundtrack){
   const work=normalize(frenchScreenTitle(entry[2]));
   if(!work||works.has(work))continue;
   works.add(work);
  }
  const [title,artist,value]=entry;
  if(mode==='timeline'&&track.timelineWork){const key=normalize(title);if(timelineWorks.has(key))continue;timelineWorks.add(key);}
  if(mode==='coversQuiz'){
   if(!track.preview||!normalize(artist)||!normalize(value)||normalize(artist)===normalize(value))continue;
   const duo=[title,artist,value].map(normalize).join('|');
   if(duos.has(duo))continue;
   duos.add(duo);
  }
  let prompt,answer,options,timeline;
  if(mode==='timeline'){
   const anchors=shuffle(SPECIAL_TRACKS.timeline.filter(row=>row!==entry)).slice(0,3).sort((a,b)=>a[2]-b[2]);
   timeline=anchors.map(row=>row[0]+' · '+row[2]);
   options=['A','B','C','D'];
   answer=options[anchors.filter(row=>row[2]<value).length];
   prompt='Où placer « '+title+' » sur la frise ?';
  }else{
   answer=soundtrack?frenchScreenTitle(value):value;
   const choiceCount=soundtrack?Math.min(5,Math.max(2,Number(config.soundtrackChoices)||4)):4;
   const other=mode==='coversQuiz'?[...new Map(values.filter(value=>normalize(value)&&normalize(value)!==normalize(answer)&&
    normalize(value)!==normalize(artist)).map(value=>[normalize(value),value])).values()]:soundtrack?worksOptions.filter(value=>normalize(value)!==normalize(answer)):values.filter(value=>value!==answer);
   if((soundtrack||mode==='coversQuiz')&&other.length<choiceCount-1)continue;
   const wrong=fairWrongChoices(other,answer,choiceCount-1,usage,recent);recent=wrong;
   options=shuffle([answer,...wrong]);
   prompt=mode==='coversQuiz'?((coverDirection||config.coversDirection)==='original'?'Qui a interprété la reprise ?':'Qui a interprété la version originale ?'):'À quel film, série, dessin animé ou émission appartient cette musique ?';
  }
  if(mode==='tvThemes')prompt='À quelle série, émission ou dessin animé appartient ce générique ?';
  out.push({id:randomUUID(),universe:soundtrack?'film':'music',kind:'audio',
   target:soundtrack?'soundtrack':mode,prompt,answer,options,timeline,title,artist,year:mode==='timeline'?value:(soundtrack||mode==='coversQuiz')&&Number.isInteger(track.year)&&track.year>=1900&&track.year<=2100?track.year:undefined,
   explanation:mode==='timeline'?title+' — '+artist+' ('+value+').':(soundtrack?screenTitle(title):title)+' — '+artist+'.',
   trackId:track.id,genre:track.genre,audioUrl:track.preview,duration:config.duration,points:100,provider:track.provider||'Deezer',link:track.link,artwork:track.artwork,otherArtwork:otherTrack?.artwork,otherYear:otherTrack?.year,otherTitle:mode==='coversQuiz'?otherTitle:undefined,timelineWork:mode==='timeline'&&track.timelineWork===true,...(soundtrack?{workPoster:screenPoster(answer)?.url,workPosterSource:screenPoster(answer)?.source}: {})});
 }
 return out.slice(0,config.count);
}
function vinylRecordingKey(track){return normalize(track.artist)+'|'+normalize(cleanTitle(track.title));}
function vinylGenres(track){return new Set([...(Array.isArray(track.genres)?track.genres:[]),track.genre].filter(Boolean));}
function vinylProximity(candidate,answer){
 const genres=vinylGenres(answer),shared=[...vinylGenres(candidate)].some(g=>genres.has(g));
 const year=Number(candidate.year),answerYear=Number(answer.year);
 const distance=year>=1900&&answerYear>=1900?Math.abs(year-answerYear):1000;
 return [shared?0:1,distance];
}
function vinylArtworkKey(url){
 return url.match(/\/images\/cover\/([^/]+)\//i)?.[1]||url;
}
export function musicQuestions(tracks,config){
 let pool=tracks.filter(t=>t.id&&t.title&&t.artist&&t.preview&&(config.explicit!==false||!t.explicit));const seen=new Set();pool=pool.filter(t=>{const k=normalize(t.artist+cleanTitle(t.title));if(seen.has(k))return false;seen.add(k);return true;});
 if(config.difficulty==='easy')pool.sort((a,b)=>(b.rank||0)-(a.rank||0));else if(config.difficulty==='hard')pool.sort((a,b)=>(a.rank||0)-(b.rank||0));else pool=shuffle(pool);
 if(config.musicGame==='bingo'){
  const labels=new Set();
  pool=shuffle(pool).filter(track=>{
   const label=normalize(track.screenSelection&&track.work?frenchScreenTitle(track.work):config.challenge==='artist'?track.artist:cleanTitle(track.title));
   if(labels.has(label))return false;
   labels.add(label);
   return true;
  });
 }
 if(config.challenge==='coverChoice'){
  pool=pool.filter(t=>t.artwork);
  const covers=new Set([...pool,...(config.artworkPool||[])].filter(t=>t.artwork).map(t=>vinylArtworkKey(t.artwork)));
  if(covers.size<4)return [];
 }
 const screenMode=!['covers','timeline','coversQuiz','soundtrack'].includes(config.musicGame)&&pool.length>0&&pool.every(t=>t.screenSelection);
 if(screenMode)pool=pool.filter(t=>t.work&&!t.workUnconfirmed);
 const count=Number(config.count)||10;const chosen=shuffle(pool.slice(0,config.difficulty==='balanced'?pool.length:Math.max(count,Math.ceil(pool.length/2)))).slice(0,count),out=[];
 const usage=new Map();let recent=[];
 for(const [index,t] of chosen.entries()){
  let target=config.challenge||'title';if(target==='mix'){const variants=['title','artist','cover'];if(config.mode==='usb'||config.input==='text')variants.push('both');target=variants[index%variants.length];}
  if(target==='both'&&config.mode==='phone'&&config.input==='qcm')target='title';
   if(screenMode){
    const answer=frenchScreenTitle(t.work),title=cleanTitle(t.title),artist=t.artist;
    const works=pool.flatMap(v=>[v.work,...(v.screenOptions||[])]).map(frenchScreenTitle);
    const wrong=fairWrongChoices(works,answer,3,usage,recent);if(wrong.length<3)continue;recent=wrong;
    const poster=screenPoster(t.work)||screenPoster(answer);
    out.push({id:randomUUID(),trackId:t.id,genre:t.genre,year:t.year,universe:'music',kind:'audio',target:'screenWork',prompt:screenQuestionPrompt(t.screenPlaylists),title,artist,answer,aliases:[screenTitle(t.work)],options:shuffle([answer,...wrong]),duration:Math.min(30,Number(config.duration)||30),points:Number(config.settings?.titlePoints)||100,workPoster:poster?.url,workPosterSource:poster?.source,artwork:t.artwork,audioUrl:t.preview,provider:t.provider||'Deezer',link:t.link});
    continue;
   }
  if(target==='coverChoice'){
   const eligible=shuffle([...pool,...(config.artworkPool||[])]).filter(v=>v.artwork&&vinylArtworkKey(v.artwork)!==vinylArtworkKey(t.artwork)&&vinylRecordingKey(v)!==vinylRecordingKey(t));
   eligible.sort((a,b)=>{const [ag,ay]=vinylProximity(a,t),[bg,by]=vinylProximity(b,t);return ag-bg||ay-by;});
   const images=new Map();
   for(const v of eligible){const key=vinylArtworkKey(v.artwork);if(!images.has(key))images.set(key,v.artwork);}
   if(images.size<3)continue;
   const distractors=[...images.values()].slice(0,3);
   const optionArtwork=shuffle([t.artwork,...distractors]);
   const options=['A','B','C','D'];
   out.push({id:randomUUID(),trackId:t.id,genre:t.genre,year:t.year,universe:'music',kind:'audio',target,
    prompt:'Quelle pochette correspond à cet extrait ?',title:cleanTitle(t.title),artist:t.artist,
    answer:options[optionArtwork.indexOf(t.artwork)],options,optionArtwork,
    duration:Math.min(30,Number(config.duration)||30),points:100,artwork:t.artwork,
    audioUrl:t.preview,provider:t.provider||'Deezer',link:t.link});
   continue;
  }
  const peers=pool.filter(v=>normalize(v.artist)===normalize(t.artist));if(target==='artistTitle'&&new Set(peers.map(v=>normalize(cleanTitle(v.title)))).size<4)continue;
  if(target==='cover'&&!t.artwork)continue;
  const title=cleanTitle(t.title),artist=t.artist,artistTarget=['artist','cover'].includes(target),answer=artistTarget?artist:title;
  const source=artistTarget?pool.map(v=>v.artist):(target==='artistTitle'?peers:pool).map(v=>cleanTitle(v.title));
  const alternatives=[...new Map(source.filter(v=>normalize(v)!==normalize(answer)).map(v=>[normalize(v),v])).values()];
  const fallback=artistTarget?['Queen','Stromae','ABBA','Michael Jackson','Céline Dion','Daft Punk']:['La Vie en rose','Billie Jean','Dancing Queen','Get Lucky','Imagine'];
  const extra=pool.flatMap(v=>artistTarget?(v.choiceArtists||[]):(v.choiceTitles||[]));
   const eligible=target==='artistTitle'?alternatives:[...alternatives,...extra];
   const candidates=eligible.length>=3||pool.some(v=>v.referenceId)||target==='artistTitle'?eligible:[...eligible,...fallback];
   const wrong=fairWrongChoices(candidates,answer,3,usage,recent);if(wrong.length<3)continue;recent=wrong;
  const prompts={title:'Quel est le titre de cet extrait ?',artist:'Qui interprète cet extrait ?',both:'Retrouvez le titre et l’artiste.',cover:'À quel artiste appartient cette pochette ?',artistTitle:'Quel titre de cet artiste écoutez-vous ?'};
  out.push({id:randomUUID(),trackId:t.id,genre:t.genre,year:t.year,universe:'music',kind:'audio',target,prompt:prompts[target],title,artist,titleAliases:[t.title],artistAliases:artist.split(/,| & | feat\.? /i).map(v=>v.trim()).filter(Boolean),answer,options:shuffle([answer,...wrong]),duration:Math.min(30,Number(config.duration)||30),points:100,artwork:t.artwork,audioUrl:t.preview,provider:t.provider||'Deezer',link:t.link});
 }
 return out;
}
