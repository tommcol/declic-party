import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const playwright=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(playwright?pathToFileURL(playwright).href:'playwright');
const modules=await Promise.all(['audio.js','show.js','engine.js'].map(async name=>[
 '/'+name,['text/javascript',await readFile(new URL('../public/'+name,import.meta.url))]
]));

function waveform(silent=false){
 const rate=16000;
 const wave=Buffer.alloc(44+4*rate);
 wave.write('RIFF',0);
 wave.writeUInt32LE(wave.length-8,4);
 wave.write('WAVEfmt ',8);
 wave.writeUInt32LE(16,16);
 wave.writeUInt16LE(1,20);
 wave.writeUInt16LE(1,22);
 wave.writeUInt32LE(rate,24);
 wave.writeUInt32LE(rate*2,28);
 wave.writeUInt16LE(2,32);
 wave.writeUInt16LE(16,34);
 wave.write('data',36);
 wave.writeUInt32LE(wave.length-44,40);
 if(!silent)for(let sample=rate;sample<rate*2;sample++){
  wave.writeInt16LE(Math.round(6000*Math.sin(2*Math.PI*440*sample/rate)),44+sample*2);
 }
 return wave;
}
const resources=new Map([
 ['/',['text/html','<!doctype html><button>Test audio</button>']],
 ...modules,
 ['/api/music/preview/1',['audio/wav',waveform()]],
 ['/api/music/preview/2',['audio/wav',waveform(true)]],
 ['/api/music/preview/3',['audio/wav','Ce fichier est corrompu']]
]);
const server=createServer((request,response)=>{
 const asset=resources.get(request.url);
 if(!asset){response.writeHead(404).end();return;}
 response.writeHead(200,{'Content-Type':asset[0]}).end(asset[1]);
});
let browser;
try{
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{
  const {SoundDesk}=await import('/audio.js');
  const desk=new SoundDesk();
  const first=await desk.checkExcerpt('/api/music/preview/1');
  async function error(id){
   try{await desk.checkExcerpt('/api/music/preview/'+id);}
   catch(failure){return failure.message;}
   return '';
  }
  return {first,silent:await error(2),corrupt:await error(3)};
 });
 assert.equal(result.first.duration,2);
 assert.ok(result.first.leadingSilence>.95&&result.first.leadingSilence<=1);
 assert.match(result.silent,/pas de son audible/);
 assert.match(result.corrupt,/illisible/);
 console.log('Chromium : décodage WAV, durée, silence initial conservé, fichier silencieux et fichier corrompu refusés.');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
