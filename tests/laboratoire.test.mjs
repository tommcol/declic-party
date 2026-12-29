import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {studios,studioStory} from '../public/studio-scene.js';
import {effectFile} from '../public/show-sound.js';

// Match the local asset alias in build.mjs without exposing room or server code.
const source=await readFile(new URL('../public/alpine-demo.js',import.meta.url),'utf8');
const fixture=source.replace('./alpine-rules.js',new URL('../src/tyrolien.js',import.meta.url).href)
 .replace('./show-sound.js',new URL('../public/show-sound.js',import.meta.url).href);
const {simulation}=await import('data:text/javascript;base64,'+Buffer.from(fixture).toString('base64'));

test('Laboratoire : les huit plateaux ont leurs médias locaux et leurs chapitres',async()=>{
 assert.equal(Object.keys(studios).length,8);
 async function media(path,signature){
  const bytes=await readFile(new URL('../public/'+path,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),signature,path);
 }
 for(const id of Object.keys(studios)){
  const alpine=id==='tyrolien';
  const story=alpine?simulation():studioStory(id);
  if(alpine)for(let i=0;i<6;i++)await media('tyrolien-art/lab-'+i+'.webp','RIFF');
  else for(const suffix of ['.webp','-small.webp'])await media('lab/'+id+suffix,'RIFF');
  for(const [at,key] of story.cues){
   assert.ok(at>=0&&at<story.end);
   await media(key.startsWith('lab/')?key+'.ogg':'cartoucheur-audio/'+effectFile(key),'OggS');
  }
  assert.equal(story.chapters[0][0],0);
  assert.ok(story.chapters.at(-1)[0]<story.end);
 }
});

test('Tyrolien : de deux à six équipes, attaque valide puis duel et victoire',()=>{
 for(let n=2;n<=6;n++){
  const {scenes,champion}=simulation(n);
  assert.equal(scenes[0].teams.length,n);
  assert.equal(scenes[1].target,n===2?0:2);
  assert.equal(scenes.at(-1).teams.filter(team=>!team.eliminated).length,2);
  for(const scene of scenes)assert.ok(!scene.teams[scene.target].eliminated);
  assert.equal(scenes.at(-1).teams[scenes.at(-1).target].position,6);
  assert.equal(champion,1);
 }
 assert.throws(()=>simulation(7),RangeError);
});
