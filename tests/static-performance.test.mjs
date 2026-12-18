import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {createServer,request} from 'node:http';
import {brotliDecompressSync,gunzipSync} from 'node:zlib';
import {createStaticResponder} from '../local/static.mjs';
import {buildLocal} from '../build.mjs';

function raw(origin,path,headers={},method='GET'){
 return new Promise((resolve,reject)=>{
  const req=request(origin+path,{headers,method},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));res.on('error',reject);
  });req.on('error',reject);req.end();
 });
}
test('Distribution locale : routes, compression, révision, cache, médias et erreurs',async t=>{
 await buildLocal();
 const {default:worker}=await import('../dist/local-worker.mjs');
 const serve=createStaticResponder(worker.localAssets);
 const server=createServer((req,res)=>{if(!serve(req,res))res.writeHead(404,{'Cache-Control':'no-store'}).end();});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const origin='http://127.0.0.1:'+server.address().port;
 const home=await raw(origin,'/');
 const join=await raw(origin,'/join?code=ABCD2345');
 const tv=await raw(origin,'/tv?canvas=1');
 const cart=await raw(origin,'/cartoucheur');
 for(const page of [home,join,tv,cart]){assert.equal(page.status,200);assert.equal(page.headers['cache-control'],'no-store');assert.match(page.headers['content-security-policy'],/script-src 'self'/);}
 assert.match(home.body.toString(),/host-home.css/);
 for(const page of [join,cart])assert.doesNotMatch(page.body.toString(),/host-home.css|grand-soir-waiting.css|system-update.js/);
 assert.match(tv.body.toString(),/grand-soir-waiting.css/);
 assert.match(cart.body.toString(),/cartoucheur-style.css/);
 assert.match(join.body.toString(),/player-style.css/);
 const rev=join.body.toString().match(/screen\.js\?v=([a-f0-9]+)/)[1];
 const screen=await raw(origin,'/screen.js?v='+rev);
 assert.match(screen.body.toString(),new RegExp("import\\('./app.js\\?v="+rev));
 const path='/app.js?v='+rev;
 const plain=await raw(origin,path);
 const gzip=await raw(origin,path,{'Accept-Encoding':'gzip'});
 const br=await raw(origin,path,{'Accept-Encoding':'br, gzip'});
 assert.equal(br.headers['content-encoding'],'br');
 assert.equal(gzip.headers['content-encoding'],'gzip');
 assert.equal(br.headers.vary,'Accept-Encoding');
 assert.deepEqual(brotliDecompressSync(br.body),plain.body);
 assert.deepEqual(gunzipSync(gzip.body),plain.body);
 assert.notEqual(br.headers.etag,plain.headers.etag);
 assert.ok(br.body.length<plain.body.length/2);
 assert.equal(plain.headers['cache-control'],'public, max-age=31536000, immutable');
 assert.equal((await raw(origin,'/app.js')).headers['cache-control'],'no-cache');
 assert.equal((await raw(origin,path,{'Accept-Encoding':'br','If-None-Match':br.headers.etag})).status,304);
 assert.equal((await raw(origin,path,{'Accept-Encoding':'gzip','If-None-Match':br.headers.etag})).status,200);
 assert.equal((await raw(origin,path,{'Accept-Encoding':'br;q=0,gzip;q=1'})).headers['content-encoding'],'gzip');
 assert.equal((await raw(origin,path,{'Accept-Encoding':'br;q=0,gzip;q=0,identity;q=0'})).status,406);
 assert.equal((await raw(origin,path,{'Accept-Encoding':'br'},'HEAD')).body.length,0);
 assert.equal((await raw(origin,'/app.js?v=obsolete')).status,409);
 assert.equal((await raw(origin,'/api/private')).status,404);
 const logo=await raw(origin,'/grand-soir-logo.webp',{'Accept-Encoding':'br'});
 assert.ok(logo.body.length<250000);
 assert.equal(logo.headers['content-encoding'],undefined);
 const media=await raw(origin,'/motion-studio/media/atmosphere.webm');
 const range=await raw(origin,'/motion-studio/media/atmosphere.webm',{Range:'bytes=5-14','Accept-Encoding':'br'});
 assert.equal(range.status,206);
 assert.equal(range.headers['content-range'],'bytes 5-14/'+media.body.length);
 assert.deepEqual(range.body,media.body.subarray(5,15));
 assert.equal((await raw(origin,'/motion-studio/media/atmosphere.webm',{Range:'bytes=999999999-'})).status,416);
 assert.equal((await raw(origin,'/motion-studio/media/atmosphere.webm',{Range:'bytes=0-9','If-Range':'"old"'})).status,200);
 // A simulated slow client and abrupt disconnect must not block other requests.
 const slowRequest=request(origin+'/motion-studio/media/atmosphere.webm');
 const slowResponse=once(slowRequest,'response');slowRequest.end();
 const [slow]=await slowResponse;slow.pause();
 await sleep(100);
 assert.equal((await raw(origin,'/join')).status,200);
 slow.destroy();
 const resumed=await raw(origin,'/motion-studio/media/atmosphere.webm',{Range:'bytes=10-19'});
 assert.deepEqual(resumed.body,media.body.subarray(10,20));

});

test('Styles smartphone : conserve les groupes mixtes, le joueur et les animations',async()=>{
 const {playerCSS}=await import('../local/player-css.mjs');
 const css='/* x */ .tv-shell{a:b}.phone-shell,.tv-shell{a:c}@media(max-width:500px){#app[data-show-role="tv"] .stage{a:d}.phone-shell{a:e}.cartoucheur-grid{a:g}.regie-controls{a:h}.music-library-card{a:i}}@keyframes test{from{opacity:0}to{opacity:1}}[data-show-role="player"] .stage{a:f}';
 const result=playerCSS(css);
 assert.doesNotMatch(result,/a:b|a:d|a:g|a:h|a:i/);
 assert.match(result,/\.phone-shell,\.tv-shell\{a:c\}/);
 assert.match(result,/\.phone-shell\{a:e\}/);
 assert.match(result,/@keyframes test\{from\{opacity:0\}to\{opacity:1\}\}/);
 assert.match(result,/a:f/);
 const cart=playerCSS(css,'cartoucheur');
 assert.match(cart,/a:g/);
 assert.doesNotMatch(cart,/a:h|a:i|a:f/);
});
