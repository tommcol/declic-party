import test from 'node:test';
import assert from 'node:assert/strict';
import {MUSIC_ALPHABET, alphabetCounts, compareMusicLabels, filterMusicAlphabet, musicInitial, musicSearchMatches, musicSearchText, musicTrackMatchesFilters, musicTrackMissingFields, normalizeMusicLabel, musicCardSaveAction} from '../public/music-library-browser.js';

test('alphabet is complete and counts accents, symbols, and numbers safely', () => {
  const rows = ['Édith Piaf', 'À cause', '123 chansons', '#Music', 'Björk', 'Жанна', ''].map(name => ({name}));
  assert.deepEqual(MUSIC_ALPHABET, ['TOUS', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#']);
  assert.equal(musicInitial('Édith Piaf'), 'E');
  assert.equal(musicInitial('  “À cause”'), 'A');
  assert.equal(musicInitial('123 chansons'), '#');
  assert.equal(alphabetCounts(rows).A, 1);
  assert.equal(alphabetCounts(rows).E, 1);
  assert.equal(alphabetCounts(rows)['#'], 3);
  assert.deepEqual(filterMusicAlphabet(rows, 'B').map(row => row.name), ['Björk']);
  assert.equal(filterMusicAlphabet(rows, 'TOUS').length, rows.length);
});

test('search normalization ignores case, accents, and repeated whitespace', () => {
  assert.equal(normalizeMusicLabel('  Édith   PIAF '), 'edith piaf');
  assert.equal(normalizeMusicLabel('L’artiste'), "l'artiste");
});

test('sorting handles numbers naturally and keeps French accents together', () => {
  assert.ok(compareMusicLabels('2e album', '10e album') < 0);
  assert.equal(compareMusicLabels('Été', 'ete'), 0);
});


test('local search tolerates short typing errors without external lookups', () => {
  assert.equal(musicSearchMatches('Jean-Jacques Goldman', 'Goldmna'), true);
  assert.equal(musicSearchMatches(musicSearchText({title:'A Star Is Born (Shallow)',artist:'Lady Gaga'}), 'A Star Is Born Shallow'), true);
  assert.equal(musicSearchMatches('Jean-Jacques Goldman', 'Goldx'), false);
  assert.equal(musicSearchMatches('Été', 'ete'), true);
});

test('combined library filters use only the selected reference data', () => {
  const track = {artist:'Édith Piaf',album:'Hymne à l’amour',year: 1984, genres: ['pop'], origins: ['fr'], playlists: ['mix'], localFile: '/music/song.mp3', artwork: '/covers/song.jpg', audioReviewed: true,popularity:90,difficulty:2};
  assert.equal(musicTrackMatchesFilters(track, {artist:'Edith Piaf',album:'Hymne à l’amour',year:'1984',decade:'1980',genre:'pop',origin:'fr',playlist:'mix',mp3:'available',preview:'available',cover:'available',verified:'verified',popularity:'90',difficulty:'2'}, true), true);
  assert.equal(musicTrackMatchesFilters(track, {decade:'1990',genre:'pop'}, true), false);
  assert.equal(musicTrackMatchesFilters(track, {mp3:'missing'}, true), false);
  assert.equal(musicTrackMatchesFilters({year:0,genres:[],playlists:[]}, {decade:'1980'}, false), false);
});

test('verification checklist reports only missing fields from the track record', () => {
  assert.deepEqual(musicTrackMissingFields({title:'La vie en rose',artist:'Édith Piaf',album:'Chansons parisiennes',year:1947,genres:['chanson'],versionType:'originale',localFile:'/music/song.mp3',preview:{preview:'/preview/song.mp3'},artwork:'/covers/song.jpg',metadataVerified:true}), []);
  assert.deepEqual(musicTrackMissingFields({title:'Chanson'}), ['Identité musicale','Album','Année','Genre','Version musicale','MP3 local','Extrait','Pochette','Vérification de la fiche']);
});

test('alphabet and local filtering handle a 6,000-reference library', () => {
  const rows=Array.from({length:6000},(_,index)=>({name:`Titre ${index}`,artist:index%2?'Björk':'Édith Piaf',year:1960+index%67,genres:['pop']}));
  const started=performance.now();
  const counts=alphabetCounts(rows);
  const titles=filterMusicAlphabet(rows,'T');
  const matches=rows.filter(row=>musicSearchMatches(musicSearchText(row),'edith piaf'));
  const elapsed=performance.now()-started;
  assert.equal(Object.values(counts).reduce((sum,count)=>sum+count,0),rows.length);
  assert.equal(titles.length,rows.length);
  assert.equal(matches.length,3000);
  assert.ok(elapsed<1500,`6,000 local records should filter quickly (took ${Math.round(elapsed)} ms)`);
});

import {musicCardGroup,musicCardGroups} from '../public/music-library-browser.js';
test('Les quatre groupes couvrent les huit onglets historiques sans doublon',()=>{
 const panes=musicCardGroups.flatMap(group=>group.tabs.map(([key])=>key));
 assert.equal(musicCardGroups.length,4);assert.equal(new Set(panes).size,8);
 assert.deepEqual([...panes].sort(),['album','analysis','audio','history','identity','playlists','screen','versions']);
 for(const pane of panes)assert.ok(musicCardGroup(pane).tabs.some(([key])=>key===pane));
 assert.equal(musicCardGroup('screen').id,'visuals');assert.equal(musicCardGroup('history').id,'info');
});

test('La sauvegarde de la fiche tient compte du lien et de la sélection Deezer',()=>{
 const link='https://link.deezer.com/s/test',proposal={trackId:'a',link};
 assert.equal(musicCardSaveAction('a',link,'',null),'manual-preview-inspect');
 assert.equal(musicCardSaveAction('a',link,'',proposal),'manual-preview-confirm');
 assert.equal(musicCardSaveAction('b',link,'',proposal),'manual-preview-inspect');
 assert.equal(musicCardSaveAction('a','https://www.deezer.com/track/1','',proposal),'manual-preview-inspect');
 assert.equal(musicCardSaveAction('a',link,link,null),'music-editor-save');
 assert.equal(musicCardSaveAction('a','','',null),'music-editor-save');
});
