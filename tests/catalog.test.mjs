import test from 'node:test';
import assert from 'node:assert/strict';
import {musicRoute,deezerLibraryMetadata} from '../src/catalog.js';

test('Une sélection à thème écarte les artistes sans rapport renvoyés par le fournisseur',async()=>{
 const previousFetch=globalThis.fetch,previousCaches=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 globalThis.fetch=async input=>{
  const query=new URL(input).searchParams.get('q');
  assert.ok(!query.includes('artist:'));
  const artist=query.includes('Goldman')?'Jean-Jacques Goldman':query.includes('Gall')?'France Gall':query.includes('Dion')?'Céline Dion':'Stromae';
  const make=(id,name)=>({id,title:'Morceau '+id,artist:{name},preview:'https://cdn.dzcdn.net/preview/'+id+'.mp3',album:{cover_medium:'https://cdn-images.dzcdn.net/cover.jpg'}});
  return Response.json({data:[make(query.length,artist),make(999,'Artiste sans rapport')]});
 };
 try{const response=await musicRoute(new Request('https://declic.test/api/music/selection?themes=fr'));assert.equal(response.status,200);const body=await response.json();assert.equal(body.tracks.length,4);assert.ok(body.tracks.every(t=>t.artist!=='Artiste sans rapport'));}finally{globalThis.fetch=previousFetch;globalThis.caches=previousCaches;}
});

test('Le lecteur ne suit pas une redirection audio hors du CDN autorisé',async()=>{
 const previousFetch=globalThis.fetch,previousCaches=globalThis.caches;let calls=0;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 globalThis.fetch=async(input,options)=>{calls++;if(String(input).startsWith('https://api.deezer.com'))return Response.json({id:1,title:'Titre',artist:{name:'Artiste'},preview:'https://cdn.dzcdn.net/preview.mp3'});assert.equal(options.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://untrusted.example/audio.mp3'}});};
 try{const response=await musicRoute(new Request('https://declic.test/api/music/preview/1'));assert.equal(response.status,502);assert.equal(calls,2);assert.equal((await response.json()).diagnostic,undefined);}finally{globalThis.fetch=previousFetch;globalThis.caches=previousCaches;}
});


test('Le lecteur distingue un titre introuvable d’une panne du fournisseur',async()=>{
 const previousFetch=globalThis.fetch;
 try{
  globalThis.fetch=async()=>Response.json({error:{type:'DataException',message:'no data',code:800}});
  const preview=()=>musicRoute(new Request('https://declic.test/api/music/preview/1'));
  assert.equal((await preview()).status,404);
  globalThis.fetch=async()=>new Response(null,{status:503});
  assert.equal((await preview()).status,502);
 }finally{globalThis.fetch=previousFetch;}
});


test('Pochette Deezer : l’identifiant joué détermine l’album, même sans extrait',async()=>{
 const original=globalThis.fetch,cache=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 const image='https://cdn-images.dzcdn.net/images/cover/albumA/250x250.jpg';
 try{
  globalThis.fetch=async input=>{
   assert.equal(new URL(input).pathname,'/track/42');
   return Response.json({id:42,title:'Titre',artist:{name:'Artiste'},album:{title:'Album A',cover_medium:image}});
  };
  const response=await musicRoute(new Request('https://declic.test/api/music/artwork/deezer/42'));
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{providerId:'42',artwork:image,album:'Album A'});
  assert.equal((await deezerLibraryMetadata({id:'local-ref',title:'Titre',artist:'Artiste',deezerId:'42'})).artwork,image);
 }finally{globalThis.fetch=original;globalThis.caches=cache;}
});
test('Pochette Deezer : éditions identiques acceptées, albums différents non devinés',async()=>{
 const original=globalThis.fetch,cache=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 let ambiguous=false;
 const row=(id,hash)=>({id,title:'Titre',artist:{name:'Artiste'},album:{title:hash,cover_medium:'https://cdn-images.dzcdn.net/images/cover/'+hash+'/250x250.jpg'}});
 try{
  globalThis.fetch=async input=>Response.json(new URL(input).pathname==='/search'?{data:[row(1,'same'),row(2,ambiguous?'different':'same')]}:row(1,'same'));
  const input={id:'ref',title:'Titre',artist:'Artiste'};
  assert.equal((await deezerLibraryMetadata(input)).providerId,'1');
  ambiguous=true;
  const result=await deezerLibraryMetadata(input);assert.equal(result.artwork,undefined);assert.equal(result.choices.length,2);
 }finally{globalThis.fetch=original;globalThis.caches=cache;}
});

test('Deezer : métadonnées de genre de l’album, sans dépendance à une IA',async()=>{
 const original=globalThis.fetch,cache=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 try{
  globalThis.fetch=async input=>{
   const path=new URL(input).pathname;
   if(path==='/track/42')return Response.json({id:42,title:'Titre',artist:{name:'Artiste'},album:{id:5,title:'Album'}});
   if(path==='/album/5')return Response.json({id:5,genres:{data:[{name:'Alternative Rock'}]}});
   throw Error('Route inattendue');
  };
  const row=await deezerLibraryMetadata({id:'ref',title:'Titre',artist:'Artiste',deezerId:'42'});
  assert.equal(row.album,'Album');assert.deepEqual(row.genreLabels,['Alternative Rock']);
 }finally{globalThis.fetch=original;globalThis.caches=cache;}
});

test('Métadonnées : une panne temporaire de l’album conserve le titre et permet un nouvel essai',async()=>{
 const original=globalThis.fetch,cache=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 let offline=true;
 try{
  globalThis.fetch=async input=>{
   const path=new URL(input).pathname;
   if(path==='/track/42')return Response.json({id:42,title:'Titre',artist:{name:'Artiste'},album:{id:5,title:'Album'}});
   if(path==='/album/5')return offline?new Response(null,{status:503}):Response.json({id:5,genres:{data:[{name:'Rock'}]}});
   throw Error('Route inattendue');
  };
  const input={id:'ref',title:'Titre',artist:'Artiste',deezerId:'42'};
  const partial=await deezerLibraryMetadata(input);
  assert.equal(partial.providerId,'42');assert.equal(partial.album,'Album');assert.equal(partial.metadataRetry,true);
  offline=false;
  const recovered=await deezerLibraryMetadata(input);
  assert.equal(recovered.metadataRetry,false);assert.deepEqual(recovered.genreLabels,['Rock']);
 }finally{globalThis.fetch=original;globalThis.caches=cache;}
});

test('Recherche d’extrait : le nom du film est retiré et les deux crédits sont contrôlés',async()=>{
 const {libraryPreviewMatch,previewSearchTitle}=await import('../src/catalog.js');
 const reference={title:'A Star Is Born (Shallow)',artist:'Lady Gaga & Bradley Cooper',work:'A Star Is Born'};
 assert.equal(previewSearchTitle(reference),'Shallow');
 assert.equal(previewSearchTitle({...reference,work:'Autre film'}),reference.title);
 const original=globalThis.fetch,cache=globalThis.caches;
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 let duet=true;
 try{
  globalThis.fetch=async input=>{
   const url=new URL(input);
   if(url.pathname==='/search'){assert.equal(url.searchParams.get('q'),'Shallow Lady Gaga');return Response.json({data:[{id:42,title:'Shallow',artist:{name:'Lady Gaga'},preview:'https://audio.dzcdn.net/extrait.mp3'}]});}
   if(url.pathname==='/track/42')return Response.json({id:42,title:'Shallow',artist:{name:'Lady Gaga'},contributors:duet?[{name:'Lady Gaga',role:'Main'},{name:'Bradley Cooper',role:'Main'}]:[{name:'Lady Gaga',role:'Main'}],preview:'https://audio.dzcdn.net/extrait.mp3'});
   throw Error('Route inattendue');
  };
  assert.equal((await libraryPreviewMatch(reference)).hit.id,'42');
  duet=false;assert.equal((await libraryPreviewMatch(reference)).status,'ambiguous');
 }finally{globalThis.fetch=original;globalThis.caches=cache;}
});

test('La recherche accepte le crédit invité en suffixe, en gardant la priorité au titre exact',async()=>{
 const {libraryPreviewMatch}=await import('../src/catalog.js');
 const original=globalThis.fetch;
 const row=(id,title,artist='Guy2bezbar')=>({id,title,artist:{name:artist},preview:'https://audio.dzcdn.net/extrait.mp3'});
 const wrongVersions=[
  row(1,'Coco (Live) (feat. Tayc)'),row(2,'Coco (Remix)'),row(3,'Coco (Single Version)'),
  row(4,'Coco (feat. Tayc)','Autre artiste')
 ];
 const guest=row(5,'Coco (feat. Tayc)');
 let data=[...wrongVersions,guest];
 globalThis.fetch=async()=>Response.json({data});
 try{
  const reference={title:'Coco',artist:'Guy2Bezbar'};
  assert.equal((await libraryPreviewMatch(reference)).hit.id,'5');
  data.push(row(6,'Coco'));
  assert.equal((await libraryPreviewMatch(reference)).hit.id,'6');
  data=wrongVersions;
  assert.equal((await libraryPreviewMatch(reference)).status,'no-match');
 }finally{globalThis.fetch=original;}
});

test('7 Seconds : invités, versions et éditions distinctes sans inventer une pochette',async()=>{
 const {libraryPreviewMatch}=await import('../src/catalog.js');
 const original=globalThis.fetch;
 const main="Youssou N'Dour",guest='Neneh Cherry',reference={id:'seven',title:'7 seconds',artist:main+' & '+guest,year:1994};
 const row=(id,title,album,isrc='USSM10021897',artist=main)=>({id,title,artist:{name:artist},contributors:[{name:artist,role:'Main'},{name:guest,role:'Featured'}],isrc,release_date:id===1015065?'1994-05-20':'1994-05-16',album:{id, title:album,cover_medium:'https://e-cdn-images.dzcdn.net/images/cover/'+id+'/250x250.jpg'},preview:'https://audio.dzcdn.net/test.mp3'});
 const tracks=[row(1015065,'7 Seconds (feat. Neneh Cherry)','The Guide (Wommat)'),row(70775725,'7 Seconds (feat. Neneh Cherry)','The Guide (Wommat)'),row(13147398,'7 Seconds (Duet With Neneh Cherry)','The Guide (Wommat)'),row(3170995,'7 Seconds','Man'),row(1,'7 Seconds (Live)','Live','OTHER'),row(2,'7 Seconds (feat. Other)','Faux','OTHER')];
 try{
  globalThis.fetch=async input=>{
   const url=new URL(input);
   if(url.pathname==='/search'){assert.equal(url.searchParams.get('q'),"7 seconds Youssou N'Dour");return Response.json({data:tracks.map(({contributors,isrc,...entry})=>entry)});}
   if(url.pathname.startsWith('/track/'))return Response.json(tracks.find(t=>String(t.id)===url.pathname.split('/').pop()));
   throw Error('Requête imprévue : '+url.pathname);
  };
  const meta=await deezerLibraryMetadata(reference,new Map(),undefined,{strictEdition:true,albumDetails:false});
  assert.equal(meta.isrc,'USSM10021897');assert.equal(meta.recordingConsensus,true);assert.equal(meta.editionAmbiguous,true);
  assert.equal(meta.choices.length,4);assert.ok(meta.hasPreview);assert.ok(meta.artwork);
  assert.equal((await libraryPreviewMatch({...reference,deezerId:meta.providerId,isrc:meta.isrc})).status,'found');
  tracks[1].isrc='FRABC2600001';
  const conflicting=await deezerLibraryMetadata(reference,new Map(),undefined,{strictEdition:true,albumDetails:false});
  assert.equal(conflicting.providerId,undefined);assert.equal(conflicting.choices.length,4);
 }finally{globalThis.fetch=original;}
});

test('Recette Lorie : accès Deezer par ISRC, suffixe radio et détails du single',async()=>{
 const previous=globalThis.fetch,calls=[];
 const input={title:'À 20 ans',artist:'Lorie',isrc:'FR43U0200021'};
 const item={id:545841,title:'A 20 Ans (Radio Edit)',title_version:'Radio Edit',isrc:input.isrc,duration:200,artist:{name:'Lorie'},album:{id:71973,title:'A 20 Ans',cover_medium:'https://cdn-images.dzcdn.net/cover.jpg'}};
 try{
  globalThis.fetch=async url=>{const path=new URL(url).pathname;calls.push(path);if(path==='/track/isrc:FR43U0200021')return Response.json(item);if(path==='/album/71973')return Response.json({id:71973,title:'A 20 Ans',artist:{name:'Lorie'},release_date:'2003-01-31',record_type:'ep',genres:{data:[{name:'Pop'}]}});throw Error('Recherche superflue : '+path);};
  const result=await deezerLibraryMetadata(input,new Map(),undefined,{strictEdition:true});
  assert.equal(result.providerId,'545841');assert.equal(result.versionType,'radio');assert.equal(result.albumArtist,'Lorie');assert.equal(result.releaseYear,2003);assert.equal(result.durationSeconds,200);assert.ok(result.artwork);
  assert.deepEqual(calls,['/track/isrc:FR43U0200021','/album/71973']);
 }finally{globalThis.fetch=previous;}
});

test('ISRC : ne prend ni une autre version ni une autre édition déjà choisie',async()=>{
 const previous=globalThis.fetch;
 const input={title:'À 20 ans',artist:'Lorie',isrc:'FR43U0200021',album:'Tendrement'};
 const single={id:545841,title:'A 20 Ans (Radio Edit)',isrc:input.isrc,artist:{name:'Lorie'},album:{id:71973,title:'A 20 Ans'}};
 try{
  globalThis.fetch=async url=>{const path=new URL(url).pathname;if(path.startsWith('/track/isrc:'))return Response.json(single);if(path==='/search')return Response.json({data:[]});throw Error('Route inattendue');};
  const result=await deezerLibraryMetadata(input,new Map(),undefined,{strictEdition:true});assert.equal(result.providerId,undefined);
 }finally{globalThis.fetch=previous;}
});
