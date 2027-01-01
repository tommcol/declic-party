import test from 'node:test';
import assert from 'node:assert/strict';
import {posterKey,validPosterURL,setWorkPosters,lookupWorkPoster} from '../public/work-posters.js';
import {selectTVPoster,selectTMDBPoster,createWorkPosterService} from '../local/work-posters.mjs';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('variants éditoriales et adaptations différentes',()=>{
 assert.equal(posterKey('Le Roi Lion (Disney)'),posterKey('Le Roi Lion'));
 assert.notEqual(posterKey('Aladdin (série animée)'),posterKey('Aladdin'));
 assert.equal(posterKey('BO Film Flashdance'),posterKey('Flashdance'));
 assert.equal(validPosterURL('https://image.tmdb.org.evil.test/t/p/w500/a.jpg'),false);
 assert.equal(validPosterURL('https://image.tmdb.org/t/p/w500/abc.jpg'),true);
});
test('les recherches ambiguës ne publient pas une affiche arbitraire',()=>{
 const work={title:'Friends',tags:['series']},show={name:'Friends',id:1,image:{original:'https://static.tvmaze.com/uploads/images/original_untouched/1/2.jpg'},url:'https://www.tvmaze.com/shows/1/friends'};
 assert.ok(selectTVPoster(work,[show]));assert.equal(selectTVPoster(work,[show,{...show,id:2}]),null);
 assert.equal(selectTMDBPoster({title:'Aladdin'},[{title:'Aladdin',id:1,poster_path:'/a.jpg'},{title:'Aladdin',id:2,poster_path:'/b.jpg'}]),null);
});
test('récupération et conservation d’une affiche de série par API simulée',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const works=[{key:'friends',title:'Friends',tags:['series'],imdb:'tt0108778'}];
 const fetcher=async()=>({ok:true,json:async()=>({name:'Friends',externals:{imdb:'tt0108778'},image:{original:'https://static.tvmaze.com/uploads/images/original_untouched/1/2.jpg'},url:'https://www.tvmaze.com/shows/1/friends'})});
 const service=createWorkPosterService(dir,{fetcher});
 const result=await service.refresh(works,0);
 assert.equal(result.next,1);assert.ok(result.posters.friends);
 const restored=await createWorkPosterService(dir).status(works);
 setWorkPosters(restored.posters);assert.ok(lookupWorkPoster('Friends'));assert.ok(lookupWorkPoster('Toy Story (Pixar)'));
});

test('la version Disney de 1992 est distinguée de celle de 2019',()=>{
 const work={title:'Aladdin'};
 const rows=[{title:'Aladdin',id:1,release_date:'1992-11-25',poster_path:'/a.jpg'},{title:'Aladdin',id:2,release_date:'2019-05-22',poster_path:'/b.jpg'}];
 assert.equal(selectTMDBPoster(work,rows)?.url,'https://image.tmdb.org/t/p/w500/a.jpg');
 assert.equal(selectTMDBPoster(work,[rows[1]]),null);
});

test('la version de 1987 de La Bande à Picsou est distinguée du remake',()=>{
 const work={title:'La Bande à Picsou'};
 const base={name:'DuckTales',image:{original:'https://static.tvmaze.com/uploads/images/original_untouched/1/2.jpg'},url:'https://www.tvmaze.com/shows/1/ducktales'};
 assert.ok(selectTVPoster(work,[{...base,premiered:'1987-09-18'},{...base,premiered:'2017-08-12'}]));
 assert.equal(selectTVPoster(work,[{...base,premiered:'2017-08-12'}]),null);
});

test('un rapport existant conserve ses affiches et répare les équivalences et le mauvais film',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-repair-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const poster={url:'https://image.tmdb.org/t/p/w500/a.jpg',source:'TMDB · Rocky III',reference:'https://www.themoviedb.org/movie/1371'};
 await writeFile(join(dir,'work-posters.json'),JSON.stringify({posters:{rockyiii:poster,lesbronzesfontduski:{...poster,source:'TMDB · Chromosome 3',reference:'https://www.themoviedb.org/movie/28942'}},attempts:{rocky3:{message:'Absent'}}}));
 const works=[{key:'rocky3',title:'Rocky 3',tags:['films']},{key:'lesbronzesfontduski',title:'Film Les Bronzés font du ski',tags:['films'],imdb:'tt0078908'}];
 const fetched=[];
 const service=createWorkPosterService(dir,{fetcher:async url=>{
  fetched.push(url);
  return {ok:true,json:async()=>({movie_results:[{id:33701,title:'Les Bronzés font du ski',release_date:'1979-11-22',poster_path:'/b.jpg'}]})};
 }});
 const first=await service.status(works);assert.deepEqual(first.posters.rocky3,poster);assert.equal(first.posters.lesbronzesfontduski,undefined);
 const result=await service.refresh(works,0,'token');assert.ok(fetched.some(u=>u.includes('find/tt0078907')));
 assert.equal(result.posters.lesbronzesfontduski.reference,'https://www.themoviedb.org/movie/33701');
 assert.deepEqual(result.posters.rockyiii,poster);
});
test('les séries et films de même nom conservent leur année originale',()=>{
 assert.equal(selectTMDBPoster({title:'Charmed'},[{id:1,name:'Charmed',first_air_date:'1998-10-07',poster_path:'/a.jpg'},{id:2,name:'Charmed',first_air_date:'2018-10-14',poster_path:'/b.jpg'}]).reference,'https://www.themoviedb.org/tv/1');
});

test('nettoyage commun du catalogue, des questions et des affiches',async()=>{
 const {cleanScreenWorkTitle,screenWorkKey}=await import('../public/screen-titles.js');
 const {frenchScreenTitle}=await import('../public/catalog.js');
 for(const [raw,clean] of [
 ['BO Film La Boum','La Boum'],['Skyfall BO / SNEP 2012','Skyfall'],
 ['Générique série Bioman','Bioman'],['Toy Story (Pixar)','Toy Story'],
 ['Taxi BO / IAM','Taxi'],['Film Les Bronzés font du ski','Les Bronzés font du ski'],
 ['Aladdin (série animée)','Aladdin (série animée)'],['Eurovision 2024','Eurovision 2024'],
 ['Taxi / Pulp Fiction','Taxi / Pulp Fiction'],['Super Mario Bros. Le Film BO / SNEP 2023','Super Mario Bros. Le Film']
 ]){
  assert.equal(cleanScreenWorkTitle(raw),clean);
  assert.equal(frenchScreenTitle(raw),clean);
  assert.equal(screenWorkKey(raw),screenWorkKey(clean));
 }
});
test('un identifiant éditorial vérifié permet une affiche malgré un titre localisé',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-id-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const works=[{key:'piratesdescaraibes',title:'Pirates des Caraïbes',tags:['films']}];
 const fetched=[];
 const service=createWorkPosterService(dir,{fetcher:async url=>{
  fetched.push(url);
  return {ok:true,json:async()=>({movie_results:[{id:22,title:'Pirates des Caraïbes : La Malédiction du Black Pearl',release_date:'2003-07-09',poster_path:'/p.jpg'}]})};
 }});
 const result=await service.refresh(works,0,'token');
 assert.ok(fetched.some(u=>u.includes('find/tt0325980')));
 assert.equal(result.posters.piratesdescaraibes.reference,'https://www.themoviedb.org/movie/22');
});
test('des résultats d’affiches ambigus sont proposés à vérifier au lieu d’être jetés',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-review-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const works=[{key:'dune',title:'Dune',tags:['films']}];
 const fetcher=async url=>{
  if(url.includes('themoviedb.org'))return {ok:true,json:async()=>({results:[{id:1,title:'Dune',release_date:'1984-12-14',poster_path:'/a.jpg'},{id:2,title:'Dune',release_date:'2021-10-22',poster_path:'/b.jpg'}]})};
  return {ok:true,json:async()=>({search:[]})};
 };
 const service=createWorkPosterService(dir,{fetcher});
 const result=await service.refresh(works,0,'token');
 assert.equal(result.posters.dune,undefined);
 assert.equal(result.attempts.dune.status,'review');
 assert.equal(result.attempts.dune.withTMDB,true);
 assert.equal(result.attempts.dune.candidates.length,2);
});
test('un échec sans clé TMDB est automatiquement retenté après ajout de la clé',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-tmdb-retry-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const works=[{key:'filmtest',title:'Film Test Unique',tags:['films']}];
 let tmdbCalls=0;
 const fetcher=async url=>{
  if(url.includes('themoviedb.org')){tmdbCalls++;return {ok:true,json:async()=>({results:[{id:99,title:'Film Test Unique',release_date:'2010-05-01',poster_path:'/ok.jpg'}]})};}
  return {ok:true,json:async()=>({search:[]})};
 };
 const service=createWorkPosterService(dir,{fetcher});
 const first=await service.refresh(works,0,'');
 assert.equal(first.attempts.filmtest.status,'missing');
 assert.equal(first.attempts.filmtest.withTMDB,false);
 assert.equal(tmdbCalls,0);
 const second=await service.refresh(works,0,'tmdb-token');
 assert.equal(tmdbCalls,1);
 assert.equal(second.posters.filmtest.reference,'https://www.themoviedb.org/movie/99');
});


test('OMDb facultatif : repli après échec des autres sources, cache et validation des homonymes',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'declic-affiches-omdb-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const works=[{key:'testfiction',title:'Test Fiction',year:2001,tags:['films']},{key:'testambiguous',title:'Test Ambiguous',tags:['films']}];
 const image='https://m.media-amazon.com/images/M/MV5Babc@@._V1_SX300.jpg';
 let key='',calls=0;
 const fetcher=async url=>{
  if(url.includes('themoviedb.org'))return {ok:false,status:503};
  if(!url.includes('omdbapi.com'))return {ok:true,json:async()=>({search:[]})};
  calls++;
  const u=new URL(url);assert.equal(u.searchParams.get('apikey'),'testkey');
  const Title=u.searchParams.get('s');
  return {ok:true,json:async()=>({Response:'True',totalResults:'1',Search:[{Title,Year:'2001',Type:'movie',imdbID:Title==='Test Fiction'?'tt1234567':'tt1234568',Poster:image}]})};
 };
 const service=createWorkPosterService(dir,{fetcher,tmdbToken:'token',getOMDbKey:()=>key});
 await service.refresh(works,0);assert.equal(calls,0);
 key='testkey';
 const result=await service.refresh(works,0);
 assert.equal(result.posters.testfiction.url,image);assert.equal(result.posters.testambiguous,undefined);
 assert.equal(result.attempts.testambiguous.status,'review');
 assert.equal(result.attempts.testambiguous.candidates[0].url,image);
 assert.equal(validPosterURL('https://m.media-amazon.com.evil.example/images/M/a.jpg'),false);
 const before=calls;await service.refresh([works[0]],0);assert.equal(calls,before);
 assert.equal(JSON.stringify(result).includes('testkey'),false);
});
