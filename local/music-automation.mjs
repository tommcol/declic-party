import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

export const automationGroups={studio:[],relations:[],audio:['audio'],images:['artwork','poster'],metadata:['identity','album','year','genre','identifiers'],classification:['classification'],verify:['audio','mp3','artwork','poster','identity','album','year','genre','identifiers','classification'],duplicates:[],playlists:[],lyrics:[],analysis:[],'analysis-advanced':[]};
const defaults={mode:'manual',interval:24,high:90,probable:65,playlists:[],analyzeNew:false};
const terminal=new Set(['done','cancelled','error']);
export function createMusicAutomation(directory,{run,eveningActive,clock=Date.now,delay=1500,enabled=true}){
 mkdirSync(directory,{recursive:true,mode:0o700});
 const path=join(directory,'music-automation.json');
 let profiles={};
 try{profiles=JSON.parse(readFileSync(path,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 // Recover provider pauses saved by older versions, without resuming intentional user pauses.
 for(const p of Object.values(profiles))for(const t of p.tasks){
  if(t.status==='paused'&&!t.manualPause&&t.job?.pauseReason?.startsWith('MusicBrainz temporairement limité')){
   t.status='queued';t.resumeRequested=true;delete t.autoResumeAt;delete t.pauseReason;
  }
  if(t.kind==='verify'&&t.libraryBatch&&t.mode==='individual'&&!t.jobId)t.mode='missing';
 }
 for(const p of Object.values(profiles))for(const t of p.tasks)if(t.status==='paused'&&!t.manualPause&&!t.autoResumeAt&&t.job?.pauseReason?.startsWith('Plusieurs erreurs temporaires')){
  t.autoResumeAt=t.job.retryAt||clock()+300000;t.pauseReason=t.job.pauseReason;
 }
 let stopped=false,timer,flight=null,executing=null;
 const save=()=>{for(const p of Object.values(profiles)){const old=p.tasks.filter(t=>terminal.has(t.status)&&!(t.status==='cancelled'&&t.jobId&&!t.cleaned));const discard=new Set(old.slice(0,Math.max(0,old.length-100)).map(t=>t.id));p.tasks=p.tasks.filter(t=>!discard.has(t.id)&&!(t.removeWhenCleaned&&t.cleaned));}const tmp=path+'.tmp';writeFileSync(tmp,JSON.stringify(profiles),{mode:0o600});renameSync(tmp,path);};
 const profile=owner=>profiles[owner]??={settings:{...defaults},tasks:[],nextAt:0,paused:false};
 const validOwner=owner=>/^[a-f0-9]{64}$/.test(owner);
 function enqueue(p,kind,mode='missing',priority=50,scope=null,scopeIds=null,libraryBatch=null){
  if(!Object.hasOwn(automationGroups,kind))throw Error('Tâche inconnue.');
  if(!libraryBatch&&p.tasks.some(t=>t.kind===kind&&!t.libraryBatch&&!terminal.has(t.status)&&t.scope=== (scope||undefined)&&JSON.stringify([...(t.scopeIds||[])].sort())===JSON.stringify([...(scopeIds||[])].sort())))return;
  p.tasks.push({id:randomUUID(),kind,mode,priority,status:'queued',created:clock(),settings:structuredClone(p.settings),...(scope?{scope}:{}),...(scopeIds?{scopeIds}:{}),...(libraryBatch?{libraryBatch}:{})});
 }
 function view(owner){const p=profile(owner);return {settings:p.settings,paused:p.paused,evening:eveningActive(),nextAt:p.nextAt,tasks:p.tasks.slice().reverse().map(({targets,scopeIds,studioIds,...task})=>({...task,...(scopeIds?{scopeCount:scopeIds.length}:{}),...(scopeIds?.length===1?{trackId:scopeIds[0]}:{})}))};}
 function command(owner,data){
  if(!enabled||!validOwner(owner))throw Error('Assistant indisponible sur ce serveur.');
  const p=profile(owner),action=data.action;let enqueueResult;
  if(action==='studio-mode'){
   // One-time transition from legacy automatic batches. Keep every result and cursor.
   if(!p.studioMode){
    p.studioMode=2;p.settings.mode='manual';p.paused=false;
    for(const t of p.tasks)if(!terminal.has(t.status)){
     t.status='paused';t.parked=true;t.manualPause=true;delete t.autoResumeAt;t.pauseReason='Ancien traitement suspendu après la refonte.';
    }
   }
  }else if(action==='cancel-parked'||action==='cancel-pending'){
   for(const t of p.tasks)if(!terminal.has(t.status)&&(action==='cancel-pending'||t.parked))t.status='cancelled';
  }else if(action==='settings'){
   const s=data.settings||{};
   if(!['manual','automatic','scheduled'].includes(s.mode)||!Number.isInteger(s.interval)||s.interval<1||s.interval>168||!Number.isInteger(s.high)||!Number.isInteger(s.probable)||s.high>100||s.probable<0||s.probable>=s.high||!Array.isArray(s.playlists)||s.playlists.length>100||s.playlists.some(x=>typeof x!=='string'||x.length>512))throw Error('Paramètres invalides.');
   p.settings={mode:s.mode,interval:s.interval,high:s.high,probable:s.probable,playlists:[...new Set(s.playlists)],analyzeNew:s.analyzeNew===true};p.nextAt=clock();
  }else if(action==='complete-studio'){
   if(!p.tasks.some(t=>t.kind==='studio'&&!terminal.has(t.status))){enqueue(p,'studio','missing',95);const t=p.tasks.at(-1);t.stage=0;t.triAI=data.triAI===true;}
  }else if(action==='enqueue-library'){
   // An explicit library request is persisted in full before any worker starts.
   const scope=data.scope;
   if(!['all','selection'].includes(scope))throw Error('Périmètre invalide.');
   const ids=scope==='selection'?data.ids:null;
   if(scope==='selection'&&(!Array.isArray(ids)||!ids.length||ids.length>10000||ids.some(id=>typeof id!=='string'||id.length>180)))throw Error('Sélection invalide.');
   const fields=data.fields||[];
   if(!Array.isArray(fields)||fields.some(f=>!automationGroups.verify.includes(f))||(!fields.length&&!data.analysis&&!data.duplicates&&!data.lyrics&&!(data.relations===true&&scope==='selection')))throw Error('Traitement invalide.');
   if(data.analysis&&!['basic','advanced','auto'].includes(data.analysis))throw Error('Analyse inconnue.');
   if(data.lyrics&&data.lyricsAuthorized!==true)throw Error('Confirmez votre droit d’utiliser les paroles.');
   const label=typeof data.label==='string'?data.label.slice(0,160):'Bibliothèque';
   const immediate=data.immediate===true&&scope==='selection'&&ids.length===1;
   const batch={id:randomUUID(),label,fields:[...new Set(fields)],analysis:data.analysis||null,lyricsAuthorized:data.lyrics===true&&data.lyricsAuthorized===true,immediate};
   const unique=ids?[...new Set(ids)]:null;
   enqueueResult={added:0,covered:0};
   const add=(kind,priority)=>{
    const requested=kind==='verify'?batch.fields:['work'];
    const existing=p.tasks.filter(t=>!terminal.has(t.status)&&!t.parked&&t.kind===kind&&t.libraryBatch&&(kind!=='verify'||(t.mode==='retry')===(data.retry===true))&&(kind!=='analysis'||t.libraryBatch.analysis===batch.analysis));
    const coverage=t=>kind==='verify'?t.libraryBatch.fields:['work'];
    const allCovered=new Set(existing.filter(t=>t.scope==='all').flatMap(coverage));
    const byId=new Map();
    if(unique)for(const t of existing)for(const id of t.scopeIds||[]){const set=byId.get(id)||new Set();for(const f of coverage(t))set.add(f);byId.set(id,set);}
    const groups=new Map();
    for(const id of unique||[null]){
     const remaining=requested.filter(f=>!allCovered.has(f)&&!byId.get(id)?.has(f));
     if(!remaining.length){enqueueResult.covered++;continue;}
     const key=remaining.join(',');if(!groups.has(key))groups.set(key,{fields:remaining,ids:[]});
     if(id!==null)groups.get(key).ids.push(id);
    }
    for(const {fields:remaining,ids:pending} of groups.values()){
     enqueue(p,kind,kind==='verify'&&data.retry===true?'retry':'missing',priority,scope,unique?pending:null,{...batch,...(kind==='verify'?{fields:remaining}:{})});
     enqueueResult.added++;
    }
    if(immediate)for(const t of existing)if(t.scopeIds?.length===1&&t.scopeIds[0]===unique[0]&&coverage(t).some(f=>requested.includes(f))){
     t.libraryBatch.immediate=true;t.created=clock();if(kind==='verify'&&!t.jobId&&t.mode!=='retry')t.mode='missing';
    }
   };
   if(fields.length)add('verify',80);
   if(data.analysis)add(data.analysis==='advanced'?'analysis-advanced':'analysis',60);
   if(data.relations===true&&scope==='selection')add('relations',55);
   if(data.duplicates)add('duplicates',50);
   if(data.lyrics)add('lyrics',40);
  }else if(action==='enqueue'){
   const kinds=data.kind==='all'?['verify','duplicates','playlists']:[data.kind];
   if(kinds.some(k=>!Object.hasOwn(automationGroups,k)||(k==='lyrics'||k==='studio'||k==='relations')))throw Error('Tâche inconnue.');
   const scope=['analysis','analysis-advanced'].includes(data.kind)?data.scope||'priorities':null;
   if(scope&&!['priorities','all','selection'].includes(scope))throw Error('Périmètre MP3 invalide.');
   const scopeIds=scope==='selection'?data.ids:null;
   if(scope==='selection'&&(!Array.isArray(scopeIds)||!scopeIds.length||scopeIds.length>500||scopeIds.some(id=>typeof id!=='string'||id.length>180)))throw Error('Sélection MP3 invalide (500 fiches maximum par tâche).');
   for(const k of kinds)enqueue(p,k,data.retry===true?'retry':'missing',k==='audio'?90:k==='verify'?80:k==='images'?70:50,scope,scopeIds?[...new Set(scopeIds)]:null);
  }else if(action==='pause-all'){p.paused=true;p.pauseAt=clock();}
  else if(action==='resume-all')p.paused=false;
  else if(action==='clear-history'){p.tasks=p.tasks.filter(t=>!['done','cancelled'].includes(t.status)||t.status==='cancelled'&&t.jobId&&!t.cleaned);}
  else{
   const t=p.tasks.find(t=>t.id===data.id);if(!t)throw Error('Tâche inconnue.');
   if(action==='priority'&&Number.isInteger(data.priority)&&data.priority>=0&&data.priority<=100)t.priority=data.priority;
   else if(action==='pause'&&!terminal.has(t.status)){t.status='paused';t.manualPause=true;delete t.autoResumeAt;t.pauseReason='Pause manuelle.';}
   else if(action==='resume'&&['paused','error'].includes(t.status)){t.status='queued';t.error=null;t.resumeRequested=true;delete t.manualPause;delete t.parked;delete t.autoResumeAt;delete t.pauseReason;}
   else if(action==='cancel'&&t.status!=='done'&&t.status!=='cancelled')t.status='cancelled';
   else if(action==='delete'){
    if(executing===t||t.jobId&&!['done','cancelled'].includes(t.status)||t.jobId&&t.status==='cancelled'&&!t.cleaned){t.status='cancelled';t.removeWhenCleaned=true;}
    else p.tasks=p.tasks.filter(item=>item!==t);
   }
   else throw Error('Commande invalide.');
  }
  save();if(action==='enqueue-library'&&data.immediate===true&&!flight&&!executing){clearTimeout(timer);schedule(0);}return {...view(owner),...(enqueueResult?{enqueueResult}:{})};
 }
 async function tick(){
  if(stopped||!enabled||executing||eveningActive())return;
  for(const [owner,p] of Object.entries(profiles)){
   if(!p.paused&&p.settings.mode!=='manual'&&clock()>=p.nextAt){
    enqueue(p,'verify',p.settings.mode==='automatic'?'new':'missing',80);
    if(p.settings.analyzeNew)enqueue(p,'analysis','missing',60,'priorities');
    if(p.settings.mode==='scheduled'){enqueue(p,'duplicates');enqueue(p,'playlists');}
    p.nextAt=clock()+(p.settings.mode==='automatic'?15*60000:p.settings.interval*3600000);save();
   }
   // A paused job does not block the rest. Explicit single-title requests are prioritized.
   const explicitlyAllowed=t=>!p.paused||t.libraryBatch?.immediate&&t.created>(p.pauseAt??-1);
   let resumed=false;
   for(const t of p.tasks)if(t.status==='paused'&&!t.manualPause&&t.autoResumeAt&&clock()>=t.autoResumeAt&&explicitlyAllowed(t)){
    t.status='queued';delete t.autoResumeAt;delete t.pauseReason;t.error=null;resumed=true;
   }
   if(resumed)save();
   const cancelled=p.tasks.find(t=>t.status==='cancelled'&&!t.cleaned&&(t.jobId||t.removeWhenCleaned));
   const task=cancelled||p.tasks.filter(t=>['queued','running'].includes(t.status)&&explicitlyAllowed(t)).sort((a,b)=>Number(Boolean(b.libraryBatch?.immediate))-Number(Boolean(a.libraryBatch?.immediate))||b.priority-a.priority||a.created-b.created)[0];
   if(!task)continue;
   if(task.status!=='cancelled'){
    for(const other of p.tasks)if(other!==task&&other.status==='running')other.status='queued';
    task.status='running';
   }
   executing=task;save();
   try{
    const result=await run(owner,structuredClone(task),()=>!stopped&&!eveningActive()&&explicitlyAllowed(task)&&task.status==='running');
    Object.assign(task,result);delete task.resumeRequested;
    if(task.manualPause){delete task.autoResumeAt;task.pauseReason='Pause manuelle.';}
    if(task.status==='cancelled')task.cleaned=result.cleaned===true||!task.jobId;
    else if(task.status==='running'&&result.done)task.status='done';
    else if(task.status==='running'&&result.paused){task.status='paused';task.pauseReason=result.pauseReason||result.job?.pauseReason||result.error||'Traitement suspendu.';}
   }catch(error){if(task.status==='running'){task.status='error';task.error=String(error.message||error).slice(0,240);}}
   executing=null;save();return;
  }
 }
 const schedule=(wait=delay)=>{if(stopped||!enabled)return;timer=setTimeout(()=>{flight=tick().catch(e=>console.error('Automatisation musicale :',e.message)).finally(()=>{executing=null;flight=null;schedule();});},wait);timer.unref();};
 schedule();
 return {view,command,tick,owns(owner,jobId){return !!profiles[owner]?.tasks.some(t=>t.jobId===jobId&&!terminal.has(t.status));},async close(){stopped=true;clearTimeout(timer);await flight;}};
}

