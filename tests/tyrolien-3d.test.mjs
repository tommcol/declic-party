import test from 'node:test';
import assert from 'node:assert/strict';
import {course,walkContacts,fear,verdict} from '../public/tyrolien-3d-motion.js';
test('Un vrai parcours 3D a un départ, N paliers et trois marches par liaison',()=>{
 for(let n=5;n<=9;n++){const p=course(n);assert.equal(p.platforms.length,n+1);assert.equal(p.stairs.length,n);for(let i=0;i<n;i++){assert.equal(p.stairs[i].length,3);let previous=p.platforms[i];for(const s of [...p.stairs[i],p.platforms[i+1]]){assert.ok(s.x>previous.x&&s.y>previous.y);previous=s}}}
 assert.equal(course(3).levels,5);assert.equal(course(15).levels,9);
});
test('Les deux pieds partent du palier et terminent sur le suivant',()=>{
 for(let n=5;n<=9;n++){const p=course(n);for(let i=0;i<n;i++){const a=walkContacts(p,i,0),b=walkContacts(p,i,1);assert.deepEqual(a.feet,[p.platforms[i],p.platforms[i]]);for(const foot of b.feet){assert.ok(Math.abs(foot.x-p.platforms[i+1].x)<1e-8);assert.ok(Math.abs(foot.y-p.platforms[i+1].y)<1e-8)};let prev=a.root.x;for(let j=1;j<=100;j++){const v=walkContacts(p,i,j/100);assert.ok(v.root.x>=prev-1e-8);prev=v.root.x}}}
});
test('La peur augmente à chaque palier et le verdict reste individuel',()=>{
 for(let n=5;n<=9;n++)for(let i=1;i<=n;i++)assert.ok(fear(i,n)>fear(i-1,n));
 assert.equal(verdict({id:0,out:false},0),'fear');assert.equal(verdict({id:1,out:false},0),'relief');assert.equal(verdict({id:1,out:true},0),'out');
});
