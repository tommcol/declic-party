import {cleanScreenWorkTitle} from './screen-titles.js';
export const CHALLENGES=[['title','🎵','Le titre'],['artist','🎤','L’artiste'],['both','⚡','Titre + artiste'],['cover','🖼️','Pochette mystère'],['artistTitle','💿','Parmi ses titres'],['mix','🎲','Surprise !']];
export function isChronologyPlaylist(id){return /^(?:year-|decade-)\d{4}$|^\d{4}$/.test(String(id));}
export function screenTitle(value){return cleanScreenWorkTitle(value);}
