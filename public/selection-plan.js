import {isChronologyPlaylist} from './catalog-display.js';
import {BINGO_DRAW_SIZE} from './engine.js';

export function emptyMusicPool(){return {name:'',tracks:[],themeKey:'',playlistIds:[]};}
export function rouletteGameSettings(musicGame,preferences={}){
 return {count:10,timelineCount:5,...preferences,musicGame};
}
export function rouletteGameEligible(id,{players=0,mode='phone',allowPracticeFill=false}={}){
 if(mode!=='phone')return false;
 if(id==='chain')return players>=3||allowPracticeFill&&players>0;
 if(id==='survival'||id==='tyrolien')return players>=2;
 return ['blind','bingo','timeline','covers','coversQuiz'].includes(id);
}
export function requiredPlaylistSize(settings){
 if(settings.musicGame==='tyrolien')return 1;
 if(settings.musicGame==='bingo')return BINGO_DRAW_SIZE;
 if(settings.musicGame==='timeline')return Math.max(5,Number(settings.timelineCount)||5)+1;
 return Number(settings.count)||10;
}
export function compatiblePlaylistGroups(groups,settings,shortlist=[]){
 const required=requiredPlaylistSize(settings);
 return (groups||[]).map(group=>({...group,playlists:group.playlists.filter(item=>
  (settings.musicGame!=='timeline'||!isChronologyPlaylist(item.id))&&
  item.references>=required&&(!shortlist.length||shortlist.includes(item.id)))}))
  .filter(group=>group.playlists.length);
}
