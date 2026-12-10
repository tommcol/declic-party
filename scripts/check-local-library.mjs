import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const origin=process.argv[2]||'http://127.0.0.1:3000';
const revision=createHash('sha256').update((await readFile(
 new URL('../src/library-master.js',import.meta.url),'utf8')).replace(/^export /gm,'')).update((await readFile(
 new URL('../src/library-screen-works.js',import.meta.url),'utf8')).replace(/^export /gm,'')).update((await readFile(
 new URL('../src/library-corrections.js',import.meta.url),'utf8')).replace(/^export /gm,'')).digest('hex').slice(0,12);
const authorization='Bearer '+randomBytes(32).toString('hex');
async function get(path){
 const response=await fetch(origin+path,{headers:{Authorization:authorization},signal:AbortSignal.timeout(4000)});
 if(!response.ok)throw Error(path+' : HTTP '+response.status);
 return response.json();
}
const library=await get('/api/library');
assert.equal(library.import?.version,revision,'Le serveur ne sert pas le catalogue du dépôt installé.');
assert.ok(Number.isInteger(library.total)&&Number.isInteger(library.references));
assert.ok(library.total>=library.references,'Le catalogue actif dépasse le total historique.');
const artists=library.categories.find(group=>group.id==='artists').playlists;
for(const name of ['Santa','Florent Pagny','Pierre Garnier']){
 const item=artists.find(item=>item.name.toLowerCase()===name.toLowerCase());
 assert.ok(item?.references,'Artiste absent : '+name);
 const {total,tracks}=await get('/api/library/tracks?playlist='+encodeURIComponent(item.id));
 assert.equal(total,item.references);
 assert.ok(tracks.every(track=>track.artist.toLowerCase()===name.toLowerCase()));
 console.log(name+' : '+total+' titre(s)');
}
console.log('Catalogue '+revision+' — '+library.references+' titres actifs / '+library.total+' références historiques servies par '+origin);

const {tracks}=await get('/api/library/candidates?playlist=mix');
const genreIds=new Set(library.categories.find(group=>group.id==='genres').playlists.map(playlist=>playlist.id));
const dated=tracks.filter(track=>Number.isInteger(track.year)&&track.year>0);
const withGenre=tracks.filter(track=>track.playlists.some(id=>genreIds.has(id)));
const withWork=tracks.filter(track=>track.work&&!track.workUnconfirmed);
assert.equal(tracks.length,library.references);
assert.equal(new Set(tracks.map(track=>track.id)).size,tracks.length);
const coverage=count=>`${count}/${tracks.length} (${(100*count/tracks.length).toFixed(1)} %)`;
console.log('Année renseignée — '+coverage(dated.length));
console.log('Genre renseigné — '+coverage(withGenre.length));
console.log('Œuvre renseignée sans marqueur d’incertitude — '+coverage(withWork.length));
console.log('Couverture des champs uniquement. Les versions et les extraits restent à vérifier.');
