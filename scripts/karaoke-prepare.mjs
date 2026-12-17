// Exécuter uniquement sur le PC de préparation, jamais pendant une partie.
// Le MP3 original est ouvert en lecture. Les paroles doivent être autorisées.
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,writeFile,mkdir,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,basename,extname} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {parseLyrics,validateLyrics} from '../public/karaoke-lyrics.js';
const run=promisify(execFile);
const norm=s=>s.normalize('NFKC').toLocaleLowerCase('fr').replace(/[^\p{L}\p{N}]/gu,'');
export async function fingerprint(file){const h=createHash('sha256');for await(const chunk of createReadStream(file))h.update(chunk);return h.digest('hex');}
// Preserve the exact supplied words, accents and punctuation. Reject mismatches rather than
// silently replacing lyrics with a transcription. All output remains a draft.
export function alignDraft(lines,result,duration){
 if(result.source!=='reference'||result.gate?.passed!==true)throw Error('Alignement non fiable : contrôle manuel nécessaire.');
 const predicted=(result.segments||[]).flatMap(s=>s.words||[]).filter(w=>norm(String(w.word||'')));
 const tokens=lines.flatMap((l,i)=>[...l.text.matchAll(/\S+\s*/gu)].map(m=>({i,text:m[0]}))).filter(t=>norm(t.text));
 if(tokens.length!==predicted.length||tokens.some((t,i)=>norm(t.text)!==norm(predicted[i].word)))throw Error('Les mots alignés diffèrent des paroles fournies.');
 const draft=lines.map(l=>({...l,start:null,end:null,words:[]}));
 let last=-1;
 for(let i=0;i<tokens.length;i++){const {i:line,text}=tokens[i],w=predicted[i],start=Number(w.start);if(w.start==null||!Number.isFinite(start)||start<last||start>=duration)throw Error('Repères incohérents.');last=start;draft[line].start??=start;draft[line].words.push({start,text});}
 // Standalone punctuation not represented by the model is handled by falling back to line timing.
 for(const l of draft){if(l.start===null)throw Error('Ligne non alignée.');if(l.words.map(w=>w.text).join('').trim()!==l.text)l.words=[];}
 return validateLyrics(draft,duration);
}
async function files(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())out.push(...await files(p));else if(e.isFile()&&/\.mp3$/i.test(e.name))out.push(p);}return out;}
async function prepare(manifest,mp3Dir,outDir,lyricsDir,{demucs=false}={}){
 await mkdir(outDir,{recursive:true});const report=[],wanted=new Map(manifest.tracks.map(t=>[t.fingerprint,t]));
 for(const file of await files(mp3Dir)){
  const hash=await fingerprint(file),track=wanted.get(hash);if(!track)continue;wanted.delete(hash);
  const target=join(outDir,hash+'.json'),entry={fingerprint:hash,title:track.title,status:'à vérifier'};
  let temp;
  try{
   try{await readFile(target);entry.status='déjà préparé';continue;}catch(e){if(e.code!=='ENOENT')throw e;}
   if(track.validated){entry.status='validation conservée';continue;}
   const candidates=[join(lyricsDir,hash+'.lrc'),join(lyricsDir,hash+'.txt'),join(lyricsDir,basename(file,extname(file))+'.lrc'),join(lyricsDir,basename(file,extname(file))+'.txt')];
   let source,lines;
   for(const candidate of candidates){try{lines=parseLyrics(await readFile(candidate,'utf8'),candidate.endsWith('.lrc')?'lrc':'text');source=candidate;break;}catch(e){if(e.code!=='ENOENT')throw e;}}
   if(!lines&&track.lines?.length)lines=validateLyrics(track.lines);
   if(!lines)throw Error('Paroles autorisées absentes.');
   if(!Number.isFinite(track.duration)||track.duration<=0)throw Error('Durée inconnue : analyser le MP3 dans Music Studio.');
   if(lines.every(l=>l.start!==null)){entry.status='LRC à écouter';}
   else{
    temp=await mkdtemp(join(tmpdir(),'declic-align-'));
    const ref=join(temp,'reference.json'),json=join(temp,'result.json');await writeFile(ref,JSON.stringify(lines.map(l=>l.text)));
    let audio=file;
    if(demucs){await run('python',['-m','demucs','--two-stems=vocals','-n','htdemucs','-o',temp,file],{timeout:3600000,maxBuffer:8*1024*1024});audio=join(temp,'htdemucs',basename(file,extname(file)),'vocals.wav');}
    await run('python',['-c','import json,sys; from turbo_lyrics import Transcriber; tr=Transcriber(); song=tr.prepare(sys.argv[1]); result=tr.align_reference(song,json.load(open(sys.argv[2],encoding="utf-8"))); json.dump(result.data,open(sys.argv[3],"w",encoding="utf-8"))',audio,ref,json],{timeout:3600000,maxBuffer:8*1024*1024});
    lines=alignDraft(lines,JSON.parse(await readFile(json,'utf8')),track.duration);entry.status='Alignement proposé';
   }
   await writeFile(target,JSON.stringify({fingerprint:hash,lines:validateLyrics(lines,track.duration),markers:track.markers||[],source:source?'Paroles fournies · '+basename(source):'Paroles fournies · alignement local',validated:false},null,2),{flag:'wx'});
  }catch(e){entry.status='à traiter';entry.error=e.message;}finally{if(temp)await rm(temp,{recursive:true,force:true});report.push(entry);console.log(entry.title+': '+entry.status);}
 }
 for(const track of wanted.values())report.push({fingerprint:track.fingerprint,title:track.title,status:'MP3 absent ou différent'});
 await writeFile(join(outDir,'report.json'),JSON.stringify(report,null,2));return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [manifest,mp3Dir,lyricsDir,outDir,...flags]=process.argv.slice(2);
 if(!outDir||!flags.includes('--authorized')){console.error('Usage : node scripts/karaoke-prepare.mjs lot.json dossier-mp3 dossier-paroles dossier-resultats --authorized [--demucs]');process.exitCode=1;}
 else try{await prepare(JSON.parse(await readFile(manifest,'utf8')),mp3Dir,outDir,lyricsDir,{demucs:flags.includes('--demucs')});}catch(e){console.error(e.message);process.exitCode=1;}
}
