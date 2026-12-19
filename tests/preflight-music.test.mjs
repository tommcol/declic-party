import test from 'node:test';
import assert from 'node:assert/strict';
import {musicPreflight} from '../public/preflight-music.js';

test('Diagnostic musical : dédoublonnage, MP3, extraits, visuels et réserve de titres',()=>{
 const rows=[
  {id:'a',localFile:true,preview:{preview:'/api/music/local/'+'a'.repeat(32)},artwork:'cover'},
  {id:'b',preview:{preview:'/api/music/preview/123'}},
  {id:'c',preview:{preview:'/api/music/preview/456'},workPoster:'poster'},
  {id:'d',preview:null},
  {id:'a',localFile:true,preview:{preview:'/api/music/local/'+'a'.repeat(32)},artwork:'cover'},
  {id:'excluded'}
 ];
 const result=musicPreflight(rows,{required:4,eligible:t=>t.id!=='excluded',screen:true});
 assert.equal(result.rows.find(r=>r.label==='Titres compatibles').status,'green');
 assert.match(result.rows.find(r=>r.label==='MP3 locaux').detail,/1 fichier/);
 assert.equal(result.rows.find(r=>r.label==='Sources audio').status,'orange');
 assert.equal(result.rows.find(r=>r.label==='Pochettes').status,'orange');
 assert.equal(result.rows.find(r=>r.label==='Affiches').status,'orange');
 assert.equal(result.probes.length,2);
 assert.equal(musicPreflight(rows,{required:20}).rows[0].status,'red');
});
