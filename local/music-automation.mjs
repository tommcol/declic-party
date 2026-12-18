import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

export const automationGroups={audio:['audio'],images:['artwork','poster'],metadata:['identity','album','year','genre','identifiers'],classification:['classification'],verify:['audio','mp3','artwork','poster','identity','album','year','genre','identifiers','classification'],duplicates:[],playlists:[],lyrics:[],analysis:[],'analysis-advanced':[]};
const defaults={mode:'manual',interval:24,high:90,probable:65,playlists:[],analyzeNew:false};
const terminal=new Set(['done','cancelled','error']);
export function createMusicAutomation(directory,{run,eveningActive,clock=Date.now,delay=1500,enabled=true}){
 mkdirSync(directory,{recursive:true,mode:0o700});
 const path=join(directory,'music-automation.json');
 let profiles={};
 try{profiles=JSON.parse(readFileSync(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 let stopped=false,timer,flight=null;
 const save=()=>{for(const p of Object.values(profiles)){const old=p.tasks.filter(t=>terminal.has(t.status)&&!(t.status==='cancelled'&&t.jobId&&!t.cleaned));const discard=new Set(old.slice(0,Math.max(0,old.length-100)).map(t=>t.id));p.tasks=p.tasks.filter(t=>!discard.has(t.id));}const tmp=path+'.tmp';writeFileSync(tmp,JSON.stringify(profiles),{mode:0o600});renameSync(tmp,path);};
 const profile=owner=>profiles[owner]??={settings:{...defaults},tasks:[],nextAt:0,paused:false};
 const validOwner=owner=>/^[a-f0-9]{64}$/.test(owner);
 function enqueue(p,kind,mode='missing',priority=50,scope=null,scopeIds=null,libraryBatch=null){
  if(!Object.hasOwn(automationGroups,kind))throw Error('Tâche inconnue.');
  if(!libraryBatch&&p.tasks.some(t=>t.kind===kind&&!t.libraryBatch&&!terminal.has(t.status)))return;
  p.tasks.push({id:randomUUID(),kind,mode,priority,status:'queued',created:clock(),settings:structuredClone(p.settings),...(scope?{scope}:{}),...(scopeIds?{scopeIds}:{}),...(libraryBatch?{libraryBatch}:{})});
 }
 function view(owner){const p=profile(owner);return {settings:p.settings,paused:p.paused,evening:eveningActive(),nextAt:p.nextAt,tasks:p.tasks.slice().reverse().map(({targets,scopeIds,...task})=>task)};}
 function command(owner,data){
  if(!enabled||!validOwner(owner))throw Error('Assistant indisponible sur ce serveur.');
  const p=profile(owner),action=data.action;
  if(action==='settings'){
   const s=data.settings||{};
   if(!['manual','automatic','scheduled'].includes(s.mode)||!Number.isInteger(s.interval)||s.interval<1||s.interval>168||!Number.isInteger(s.high)||!Number.isInteger(s.probable)||s.high>100||s.probable<0||s.probable>=s.high||!Array.isArray(s.playlists)||s.playlists.length>100||s.playlists.some(x=>typeof x!=='string'||x.length>512))throw Error('Paramètres invalides.');
   p.settings={mode:s.mode,interval:s.interval,high:s.high,probable:s.probable,playlists:[...new Set(s.playlists)],analyzeNew:s.analyzeNew===true};p.nextAt=clock();
  }else if(action==='enqueue-library'){
   // An explicit library request is persisted in full before any worker starts.
   const scope=data.scope;
   if(!['all','selection'].includes(scope))throw Error('Périmètre invalide.');
   const ids=scope==='selection'?data.ids:null;
   if(scope==='selection'&&(!Array.isArray(ids)||!ids.length||ids.length>10000||ids.some(id=>typeof id!=='string'||id.length>180)))throw Error('Sélection invalide.');
   const fields=data.fields||[];
   if(!Array.isArray(fields)||fields.some(f=>!automationGroups.verify.includes(f))||(!fields.length&&!data.analysis&&!data.duplicates&&!data.lyrics))throw Error('Traitement invalide.');
   if(data.analysis&&!['basic','advanced','auto'].includes(data.analysis))throw Error('Analyse inconnue.');
   if(data.lyrics&&data.lyricsAuthorized!==true)throw Error('Confirmez votre droit d’utiliser les paroles.');
   const label=typeof data.label==='string'?data.label.slice(0,160):'Bibliothèque';
   const batch={id:randomUUID(),label,fields:[...new Set(fields)],analysis:data.analysis||null,lyricsAuthorized:data.lyrics===true&&data.lyricsAuthorized===true};
   const unique=ids?[...new Set(ids)]:null;
   if(fields.length)enqueue(p,'verify','missing',80,scope,unique,batch);
   if(data.analysis)enqueue(p,data.analysis==='advanced'?'analysis-advanced':'analysis','missing',60,scope,unique,batch);
   if(data.duplicates)enqueue(p,'duplicates','missing',50,scope,unique,batch);
   if(data.lyrics)enqueue(p,'lyrics','missing',40,scope,unique,batch);
  }else if(action==='enqueue'){
   const kinds=data.kind==='all'?['verify','duplicates','playlists']:[data.kind];
   if(kinds.some(k=>!Object.hasOwn(automationGroups,k)||k==='lyrics'))throw Error('Tâche inconnue.');
   const scope=['analysis','analysis-advanced'].includes(data.kind)?data.scope||'priorities':null;
   if(scope&&!['priorities','all','selection'].includes(scope))throw Error('Périmètre MP3 invalide.');
   const scopeIds=scope==='selection'?data.ids:null;
   if(scope==='selection'&&(!Array.isArray(scopeIds)||!scopeIds.length||scopeIds.length>500||scopeIds.some(id=>typeof id!=='string'||id.length>180)))throw Error('Sélection MP3 invalide (500 fiches maximum par tâche).');
   for(const k of kinds)enqueue(p,k,data.retry===true?'retry':'missing',k==='audio'?90:k==='verify'?80:k==='images'?70:50,scope,scopeIds?[...new Set(scopeIds)]:null);
  }else if(action==='pause-all')p.paused=true;
  else if(action==='resume-all')p.paused=false;
  else{
   const t=p.tasks.find(t=>t.id===data.id);if(!t)throw Error('Tâche inconnue.');
   if(action==='priority'&&Number.isInteger(data.priority)&&data.priority>=0&&data.priority<=100)t.priority=data.priority;
   else if(action==='pause'&&!terminal.has(t.status))t.status='paused';
   else if(action==='resume'&&['paused','error'].includes(t.status)){t.status='queued';t.error=null;}
   else if(action==='cancel'&&t.status!=='done'&&t.status!=='cancelled')t.status='cancelled';
   else throw Error('Commande invalide.');
  }
  save();return view(owner);
 }
 async function tick(){
  if(stopped||!enabled||eveningActive())return;
  for(const [owner,p] of Object.entries(profiles)){
   if(p.paused)continue;
   if(p.settings.mode!=='manual'&&clock()>=p.nextAt){
    enqueue(p,'verify',p.settings.mode==='automatic'?'new':'missing',80);
    if(p.settings.analyzeNew)enqueue(p,'analysis','missing',60,'priorities');
    if(p.settings.mode==='scheduled'){enqueue(p,'duplicates');enqueue(p,'playlists');}
    p.nextAt=clock()+(p.settings.mode==='automatic'?15*60000:p.settings.interval*3600000);save();
   }
   // One verification job per catalogue: a paused or running job owns its slot.
   const reserved=p.tasks.find(t=>t.jobId&&!['done','cancelled'].includes(t.status));
   const cancelled=p.tasks.find(t=>t.status==='cancelled'&&t.jobId&&!t.cleaned);
   const task=cancelled||reserved||p.tasks.filter(t=>t.status==='queued'||t.status==='running').sort((a,b)=>b.priority-a.priority||a.created-b.created)[0];
   if(!task||['paused','error'].includes(task.status))continue;
   if(task.status!=='cancelled')task.status='running';save();
   try{
    const result=await run(owner,structuredClone(task),()=>!stopped&&!eveningActive()&&!p.paused&&task.status==='running');
    Object.assign(task,result);
    if(task.status==='cancelled')task.cleaned=result.cleaned===true;
    else if(task.status==='running'&&result.done)task.status='done';
    else if(task.status==='running'&&result.paused)task.status='paused';
   }catch(error){if(task.status==='running'){task.status='error';task.error=String(error.message||error).slice(0,240);}}
   save();return;
  }
 }
 const schedule=()=>{if(stopped||!enabled)return;timer=setTimeout(()=>{flight=tick().catch(e=>console.error('Automatisation musicale :',e.message)).finally(()=>{flight=null;schedule();});},delay);timer.unref();};
 schedule();
 return {view,command,tick,owns(owner,jobId){return !!profiles[owner]?.tasks.some(t=>t.jobId===jobId&&!terminal.has(t.status));},async close(){stopped=true;clearTimeout(timer);await flight;}};
}

