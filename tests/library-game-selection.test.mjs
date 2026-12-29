import test from 'node:test';
import assert from 'node:assert/strict';
import {musicQuestions,timelineEntry,isChronologyPlaylist,coverPair,orientCoverEntries,specialQuestions,vinylArtistProfile} from '../public/catalog.js';
const image=i=>'https://cdn-images.dzcdn.net/images/cover/'+i+'/500x500.jpg';
const track=(i)=>({id:String(i),title:'Titre '+i,artist:'Artiste '+i,year:1980+i,preview:'/api/music/preview/'+i,artwork:image(i)});
test('Vinyl : les distracteurs ne deviennent jamais des extraits de la playlist',()=>{
 const qs=musicQuestions([track(1),track(2)],{challenge:'coverChoice',count:2,artworkPool:[track(3),track(4),track(5)]});
 assert.equal(qs.length,2);assert.ok(qs.every(q=>['1','2'].includes(q.trackId)&&new Set(q.optionArtwork).size===4&&q.optionArtwork[q.options.indexOf(q.answer)]===q.artwork));
});
test('Frise cinéma : date de sortie, pas année de la chanson',()=>{
 assert.deepEqual(timelineEntry({...track(1),work:'Le Roi Lion'},true),['Le Roi Lion','Titre 1 · Artiste 1',1994]);
 assert.equal(timelineEntry({...track(1),work:'Œuvre inconnue'},true),null);
 assert.ok(isChronologyPlaylist('year-1980')&&isChronologyPlaylist('1980')&&isChronologyPlaylist('decade-2020'));
 assert.equal(isChronologyPlaylist('films'),false);
});
test('Reprises : inverse et mélangé à partir des mêmes paires',()=>{
 const pair=coverPair('Hallelujah','Jeff Buckley');assert.equal(pair[2],'Leonard Cohen');
 const rows=[{entry:pair,track:{...track(1),artist:'Jeff Buckley'},originalTrack:{...track(2),artist:'Leonard Cohen'}},{entry:['Respect','Aretha Franklin','Otis Redding'],track:track(3),originalTrack:track(4)}];
 const inverse=orientCoverEntries(rows,'original');assert.ok(inverse.every(row=>row.coverDirection==='original'));
 const mixed=orientCoverEntries(rows,'mixed');assert.deepEqual(mixed.map(row=>row.coverDirection),['cover','original']);
 const qs=specialQuestions('coversQuiz',mixed,{count:2,duration:30,coversDirection:'mixed'});assert.equal(qs.length,2);assert.match(qs[0].prompt,/version originale/);assert.match(qs[1].prompt,/reprise/);
});

test('Une adaptation avec un autre titre retrouve la première version',()=>{
 const pair=coverPair('Gabrielle','Johnny Hallyday');assert.deepEqual(pair.slice(2,4),['Tony Cole','The King Is Dead']);
 const row={entry:pair,track:{...track(1),title:'Gabrielle'},originalTrack:{...track(2),title:'The King Is Dead'}};
 const [reverse]=orientCoverEntries([row],'original');assert.equal(reverse.entry[0],'The King Is Dead');assert.equal(reverse.otherTitle,'Gabrielle');
 const [forward]=orientCoverEntries([row],'cover');assert.equal(forward.otherTitle,'The King Is Dead');
 assert.equal(coverPair("I'm a Believer",'Smash Mouth')[2],'The Monkees');
 assert.equal(coverPair("Tu m'oublieras",'Larusso')[2],'Irma Jackson');
});


test('Vinyl : pochettes proches du genre et de l’époque, sans autre édition du même titre',()=>{
 const answer={...track(1),title:'Extrait choisi',artist:'Artiste choisi',year:1990,genres:['rock']};
 const peers=[2,3,4].map((id,i)=>({...track(id),year:1989+i,genres:['rock'],preview:undefined}));
 const wrong=[{...track(5),title:answer.title,artist:answer.artist,year:1990,genres:['rock']},{...track(6),year:1990,genres:['disco']},{...track(7),year:1970,genres:['rock']}];
 const [q]=musicQuestions([answer],{challenge:'coverChoice',count:1,artworkPool:[...wrong,...peers]});
 assert.equal(q.trackId,answer.id);assert.deepEqual(new Set(q.optionArtwork),new Set([answer.artwork,...peers.map(t=>t.artwork)]));
 assert.deepEqual(musicQuestions([answer],{challenge:'coverChoice',count:1,artworkPool:[wrong[0],...peers.slice(0,2)]}),[]);
});


test('Vinyl : une chanteuse privilégie trois chanteuses, sans choisir d’après le prénom',()=>{
 const answer={...track(1),title:'Extrait choisi',artist:'Hélène Ségara',year:2000,genres:['var'],origins:['fr']};
 const peers=['Lara Fabian','Natasha St-Pier','Céline Dion'].map((artist,i)=>({...track(i+2),artist,year:2000+i,genres:['var'],origins:['fr'],preview:undefined}));
 const wrong=['2Pac','Johnny Hallyday','Vianney'].map((artist,i)=>({...track(i+5),artist,year:2000,genres:['var'],origins:['fr']}));
 const unknown={...track(8),artist:'Hélène Artiste Inconnue'};
 assert.equal(vinylArtistProfile(answer),'chanteuse');
 assert.equal(vinylArtistProfile(unknown),'unknown');
 assert.equal(vinylArtistProfile({artist:'ABBA'}),'groupe');
 assert.equal(vinylArtistProfile({artist:'Andrea Bocelli & Hélène Ségara'}),'duo');
 const [q]=musicQuestions([answer],{challenge:'coverChoice',count:1,artworkPool:[...wrong,...peers,unknown]});
 assert.deepEqual(new Set(q.optionArtwork),new Set([answer.artwork,...peers.map(t=>t.artwork)]));
 const [fallback]=musicQuestions([answer],{challenge:'coverChoice',count:1,artworkPool:[...wrong,peers[0],unknown]});
 assert.equal(new Set(fallback.optionArtwork).size,4);
 assert.ok(fallback.optionArtwork.includes(peers[0].artwork));
 assert.ok(fallback.optionArtwork.includes(unknown.artwork));
});

test('Vinyl : une réserve suffisante privilégie des artistes distincts et écarte les visuels explicites',()=>{
 const answer={...track(1),artist:'Hélène Ségara',year:2000,genres:['var']};
 const peers=[{...track(2),artist:'Lara Fabian',year:2000,genres:['var']},{...track(3),artist:'Lara Fabian',year:2000,genres:['var']},{...track(4),artist:'Natasha St-Pier',year:2001,genres:['var']},{...track(5),artist:'Céline Dion',year:2002,genres:['var']}];
 const forbidden={...track(6),artist:'Julie Zenatti',year:2000,genres:['var'],explicit:true};
 const [q]=musicQuestions([answer],{challenge:'coverChoice',count:1,explicit:false,artworkPool:[...peers,forbidden]});
 assert.ok(q.optionArtwork.includes(peers[2].artwork)&&q.optionArtwork.includes(peers[3].artwork));
 assert.ok(!q.optionArtwork.includes(forbidden.artwork));
 assert.equal(q.optionArtwork.filter(v=>[peers[0].artwork,peers[1].artwork].includes(v)).length,1);
});

import {prepareBattle,battleKey} from '../public/host-commands.js';
import {coverEntry} from '../public/catalog.js';
test('Reprises sans playlist : double écoute, sélection confirmée, exclusion des duos incomplets',async()=>{
 const row=i=>({...track(i),preview:track(i)});
 const rows=[row(1),row(2),row(3),row(4),row(5)];
 for(const i of [1,3])rows[i].confirmedCover={originalId:rows[i-1].id,title:rows[i-1].title,artist:rows[i-1].artist};
 for(const direction of ['cover','original']){
  const ctx={config:{count:5,coversDirection:direction},selectedPlaylists:['ancienne'],explicitPreference:true,
   hostRequest:async url=>{assert.equal(url,'/api/library/candidates?playlist=mix');return {tracks:rows};},
   shuffle:items=>items,workKey:x=>x,eveningUsage:{songs:[]},wheelPrefs:{avoidSongs:true},coverEntry,
   checkPreview:async path=>{if(path.endsWith('/3'))throw Error('Indisponible');},
   orientCoverEntries,specialQuestions,battleKey:()=>battleKey(ctx)};
  const questions=await prepareBattle(ctx);
  assert.equal(questions.length,1);
  assert.equal(questions[0].audioUrl,track(direction==='cover'?2:1).preview);
  assert.equal(questions[0].otherAudioUrl,track(direction==='cover'?1:2).preview);
 }
});
