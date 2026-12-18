import {createHash} from 'node:crypto';
import {playerCSS,interfaceCSSRevision} from './player-css.mjs';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';

// Built once per worker revision, shared by live and rehearsal servers.
// No per-request compression, disk reads or decoding of base64 assets.
const builds=new WeakMap();
const routes=new Set(['/','/join','/tv','/cartoucheur']);
const versionable=/\.(?:js|css)$/;
const compressible=/^(?:text\/|application\/(?:json|javascript))/;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function withRevision(source,revision){
 const version=path=>path+'?v='+revision;
 return source.replace(/(\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])((?:\.\.?\/|\/)[\w./-]+\.js)\2/g,
  (_,prefix,quote,path)=>prefix+quote+version(path)+quote);
}
function indexFor(source,path,revision){
 if(path!=='/')source=source.replace('<script type="module" src="/system-update.js"></script>','').replace('<link rel="stylesheet" href="/host-home.css">','');
 if(path==='/join'||path==='/cartoucheur'){
  const scope=path==='/join'?'player':'cartoucheur';
  source=source.replace('href="/style.css"','href="/'+scope+'-style.css"').replace('href="/show.css"','href="/'+scope+'-show.css"');
 }
 if(path==='/join'||path==='/cartoucheur')source=source.replace('<link rel="stylesheet" href="/grand-soir-waiting.css">','');
 source=source.replace('<div id="app"></div>','<div id="app"><main class="phone-shell"><p role="status">Déclic Party · Connexion… <a href="">Actualiser</a></p></main></div>');
 return source.replace(/((?:src|href)=")(\/[\w.-]+\.(?:js|css))"/g,(_,prefix,file)=>prefix+file+'?v='+revision+'"');
}
function representation(bytes,encoding){
 return {bytes,etag:'"'+hash(bytes)+'-'+encoding+'"'};
}
function prepare(assets){
 let cached=builds.get(assets);if(cached)return cached;
 const revisionHash=createHash('sha256');
 for(const [path,asset] of Object.entries(assets))revisionHash.update(path).update(asset.type).update(asset.body);
 const revision=revisionHash.update(interfaceCSSRevision).update(indexFor.toString()).update(withRevision.toString()).digest('hex').slice(0,20);
 const entries=new Map();
 function add(path,asset,source){
  const bytes=asset.base64?Buffer.from(asset.body,'base64'):Buffer.from(source??asset.body);
  const variants={identity:representation(bytes,'identity')};
  if(compressible.test(asset.type)&&bytes.length>=512){
   const gzip=gzipSync(bytes,{level:6});
   const br=brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
   if(gzip.length<bytes.length)variants.gzip=representation(gzip,'gzip');
   if(br.length<bytes.length)variants.br=representation(br,'br');
  }
  const csp="default-src 'self'; script-src 'self'"+(asset.scriptHashes?.length?' '+asset.scriptHashes.join(' '):'')+"; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://*.dzcdn.net https://*.deezer.com https://www.originalfilmart.com https://printedoriginals.com https://static.tvmaze.com https://image.tmdb.org https://upload.wikimedia.org https:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'";
  entries.set(path,{variants,type:asset.type,headers:{'Content-Type':asset.type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':csp}});
 }
 for(const [path,asset] of Object.entries(assets)){
  if(path==='/index.html')continue;
  if(path==='/grand-soir-logo.webp'&&assets['/grand-soir-logo-screen.webp']){
   add(path,assets['/grand-soir-logo-screen.webp']);continue;
  }
  add(path,asset,path.endsWith('.js')?withRevision(asset.body,revision):undefined);
 }
 for(const scope of ['player','cartoucheur'])for(const file of ['style.css','show.css'])add('/'+scope+'-'+file,assets['/'+file],playerCSS(assets['/'+file].body,scope));
 for(const path of [...routes,'/index.html'])add(path,assets['/index.html'],indexFor(assets['/index.html'].body,path==='/'||path==='/index.html'?'/':path,revision));
 cached={revision,entries};builds.set(assets,cached);return cached;
}
function chooseEncoding(header,variants){
 const values=new Map();
 for(const part of String(header||'').split(',')){
  const [name,...params]=part.trim().toLowerCase().split(';');
  if(!name)continue;
  const raw=params.map(s=>s.trim()).find(s=>s.startsWith('q='));const q=raw?Number(raw.slice(2)):1;
  values.set(name,Number.isFinite(q)&&q>=0&&q<=1?q:0);
 }
 const quality=name=>values.get(name)??(name==='identity'?(values.get('*')===0?0:1):values.get('*')??0);
 return ['br','gzip','identity'].filter(name=>variants[name]&&quality(name)>0).sort((a,b)=>quality(b)-quality(a))[0];
}
function matchesETag(value,etag){return String(value||'').split(',').some(tag=>tag.trim()==='*'||tag.trim().replace(/^W\//,'')===etag);}
function byteRange(header,length){
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!match||!length||(!match[1]&&!match[2]))return null;
 let start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
 let end=match[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1;
 return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<=end&&start<length?{start,end}:null;
}
export function createStaticResponder(assets){
 if(!assets)return ()=>false;
 const {entries,revision}=prepare(assets);
 return (req,res)=>{
  if(!['GET','HEAD'].includes(req.method)||!req.url?.startsWith('/')||req.url.startsWith('//'))return false;
  const url=new URL(req.url,'http://localhost'),entry=entries.get(url.pathname);
  if(!entry)return false;
  const requested=url.searchParams.get('v');
  if(versionable.test(url.pathname)&&requested!==null&&requested!==revision){
   res.writeHead(409,{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff'}).end('Déclic Party a été mis à jour. Actualisez la page.');return true;
  }
  const html=entry.type.startsWith('text/html'),range=req.headers.range;
  const canRange=!html&&!compressible.test(entry.type);
  const encoding=chooseEncoding(req.headers['accept-encoding'],range&&canRange?{identity:entry.variants.identity}:entry.variants);
  const headers={...entry.headers,'Cache-Control':html?'no-store':versionable.test(url.pathname)&&requested===revision?'public, max-age=31536000, immutable':'no-cache','Vary':'Accept-Encoding'};
  if(!encoding){res.writeHead(406,headers).end();return true;}
  const {bytes,etag}=entry.variants[encoding];headers.ETag=etag;
  if(encoding!=='identity')headers['Content-Encoding']=encoding;
  if(canRange)headers['Accept-Ranges']='bytes';
  if(!html&&matchesETag(req.headers['if-none-match'],etag)){res.writeHead(304,headers).end();return true;}
  if(range&&canRange&&(!req.headers['if-range']||req.headers['if-range']===etag)){
   const selection=byteRange(range,bytes.length);
   if(!selection){res.writeHead(416,{...headers,'Content-Range':'bytes */'+bytes.length}).end();return true;}
   const {start,end}=selection;
   res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length,'Content-Length':end-start+1});res.end(req.method==='HEAD'?undefined:bytes.subarray(start,end+1));return true;
  }
  res.writeHead(200,{...headers,'Content-Length':bytes.length});res.end(req.method==='HEAD'?undefined:bytes);return true;
 };
}
