import test from 'node:test';
import assert from 'node:assert/strict';
import {posterKey,validPosterURL,setWorkPosters,lookupWorkPoster} from '../public/work-posters.js';
import {selectTVPoster,selectTMDBPoster,createWorkPosterService} from '../local/work-posters.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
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
