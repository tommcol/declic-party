import test from 'node:test';
import assert from 'node:assert/strict';
import {acoustidMatch,lookupAcousticIdentity} from '../local/music-identity.mjs';
const recording={id:'12345678-1234-1234-1234-123456789abc',title:'Désenchantée',artists:[{name:'Mylène Farmer'}]};
const payload=(recordings=[recording],score=.98)=>({status:'ok',results:[{score,recordings}]});
test('Identification acoustique : consensus élevé et respect des informations existantes',()=>{
 assert.equal(acoustidMatch(payload(),{artist:'Mylene Farmer'}).title,'Désenchantée');
 assert.equal(acoustidMatch(payload(),{artist:'Autre'}),null);
 assert.equal(acoustidMatch(payload([recording],.92)),null);
 assert.equal(acoustidMatch(payload([recording,{...recording,title:'Autre chanson'}])),null);
 assert.equal(acoustidMatch(payload([{...recording,artists:[{name:'A'},{name:'B'}]}])),null);
 assert.equal(acoustidMatch(payload([recording,{...recording,id:'aaaaaaaa-1234-1234-1234-123456789abc'}])).recordingId,null);
});
test('AcoustID reçoit uniquement une empreinte, une durée et la clé applicative',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'https://api.acoustid.org/v2/lookup');
  assert.equal(options.method,'POST');
  assert.deepEqual(Object.fromEntries(options.body),{client:'test-key',duration:'180',fingerprint:'AQABcdefghijklmnop',format:'json',meta:'recordings'});
  return Response.json(payload());
 };
 try{
  assert.equal((await lookupAcousticIdentity('test-key',{duration:180,fingerprint:'AQABcdefghijklmnop'})).artist,'Mylène Farmer');
  await assert.rejects(lookupAcousticIdentity('test-key',{duration:2,fingerprint:'AQABcdefghijklmnop'}));
 }finally{globalThis.fetch=original;}
});
