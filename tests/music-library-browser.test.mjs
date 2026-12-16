import test from 'node:test';
import assert from 'node:assert/strict';
import {MUSIC_ALPHABET, alphabetCounts, compareMusicLabels, filterMusicAlphabet, musicInitial, musicSearchMatches, musicSearchText, normalizeMusicLabel} from '../public/music-library-browser.js';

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
