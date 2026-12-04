import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'site');
const types={'.html':'text/html; charset=utf-8','.webp':'image/webp','.webm':'video/webm'};
const port=Number(process.argv[2]||3120);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Port invalide.');
createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!path.startsWith(root+sep)||!Object.hasOwn(types,extname(path))){res.writeHead(404).end();return;}
    const info=await stat(path);
    if(!info.isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':types[extname(path)],'Content-Length':info.size,'X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD'){res.end();return;}
    const stream=createReadStream(path);
    stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch{res.writeHead(404).end();}
}).listen(port,'0.0.0.0',()=>console.log('Motion Studio · http://localhost:'+port+'/'));
