// Same user interface on the server or on a separate preparation PC.
export function openMusicStudio(root,request,escape){
 const route='/api/library/music-studio';
 let status,offset=0,running=false,stop=false,issues=[];
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const sectionNames={start:'Début',end:'Fin',intro:'Intro',verse:'Couplet',chorus:'Refrain',bridge:'Pont',outro:'Outro',inst:'Instrumental',instrumental:'Instrumental',solo:'Solo',break:'Break','pre-chorus':'Pré-refrain',unknown:'Non identifié'};
 let mode='local';
 try{mode=localStorage.getItem('declic.musicStudioMode')==='receiver'?'receiver':'local';}catch{}
 const get=action=>request(route+'?action='+action);
 const post=data=>request(route,'POST',data);
 root.innerHTML='<section class="music-library"><div class="row"><button class="btn ghost" data-action="settings">← Paramètres et outils</button><button class="btn ghost" data-action="music-library">Bibliothèque musicale</button></div><h1>Music Studio</h1><p>Préparer les extraits sans envoyer vos MP3 à une IA externe.</p><div data-studio-status role="status">Chargement…</div><div class="control"><label for="music-studio-mode">Utilisation de cet ordinateur</label><select id="music-studio-mode"><option value="local">Analyser ici (installation normale ou PC de préparation)</option><option value="receiver">Recevoir les analyses d’un autre ordinateur (serveur léger)</option></select><p data-studio-mode></p><div class="row"><button class="btn primary" data-music-studio="scan">Indexer les MP3</button><button class="btn primary" data-music-studio="analyze">Analyse rapide</button><button class="btn ghost" data-music-studio="advanced">Analyse approfondie · refrains et couplets</button><p data-studio-engine></p><button class="btn ghost" data-music-studio="stop" disabled>Mettre en pause</button></div><p data-studio-progress role="status"></p><progress data-studio-progressbar max="1" value="0" style="width:100%"></progress></div><div class="control"><h2>Transférer les analyses</h2><p>Seules les empreintes des fichiers et leurs repères temporels sont transférés. Aucun MP3, mot de passe ou clé API.</p><div class="row"><button class="btn ghost" data-music-studio="export">Exporter le JSON</button><label>Importer le JSON <input type="file" accept=".json,application/json" data-studio-file></label></div></div><div class="row"><button class="btn ghost" data-music-studio="refresh">Actualiser</button><button class="btn ghost" data-music-studio="previous">Précédent</button><button class="btn ghost" data-music-studio="next">Suivant</button></div><div data-studio-list></div><p data-studio-issues></p><audio controls data-studio-audio hidden></audio></section>';
 const el=s=>root.querySelector(s),button=a=>el('[data-music-studio="'+a+'"]');
 const notice=s=>{el('[data-studio-progress]').textContent=s;};
 const refreshMode=()=>{
  el('#music-studio-mode').value=mode;
  el('[data-studio-mode]').textContent=mode==='local'?'Ce PC calcule les analyses. Vous pouvez les utiliser ici ou les exporter.':'Ce PC indexe les fichiers pour les associer aux analyses importées, sans effectuer de calcul acoustique.';
  button('analyze').disabled=running||mode==='receiver'||!status?.configured||!status?.indexed;
  button('advanced').disabled=running||mode==='receiver'||!status?.advancedConfigured||!status?.indexed;
  el('[data-studio-engine]').textContent=status?.advancedConfigured?'Moteur All-In-One configuré. Le calcul peut prendre plusieurs minutes par titre.':'Moteur approfondi facultatif : All-In-One non configuré. L’analyse rapide reste disponible.';
  button('scan').disabled=running||!status?.configured;
  button('stop').disabled=!running;
  el('[data-studio-file]').disabled=running;
  el('#music-studio-mode').disabled=running;
 };
 const fmt=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 const difficultyNames={auto:'Automatique',easy:'Facile',medium:'Moyen',hard:'Difficile'};
 const options=(values,current)=>Object.entries(values).map(([v,n])=>'<option value="'+escape(v)+'"'+(current===v?' selected':'')+'>'+escape(n)+'</option>').join('');
 const edit=(track,c)=>'<details><summary>Vérifier / corriger</summary><label>Section <select data-review-section>'+options({auto:'Automatique',unknown:'Non identifié',intro:'Intro',verse:'Couplet',chorus:'Refrain',bridge:'Pont',outro:'Fin',instrumental:'Instrumental',solo:'Solo',break:'Break','pre-chorus':'Pré-refrain'},c.review?.section||'auto')+'</select></label><label>Difficulté <select data-review-difficulty>'+options(difficultyNames,c.review?.difficulty||'auto')+'</select></label><label><input type="checkbox" data-review-risk '+(c.review?.titleRisk?'checked':'')+'> Le titre est prononcé dans cet extrait</label><button class="btn ghost" data-studio-review="'+escape(track.id+'/'+c.start)+'">Enregistrer</button>'+((track.observations||[]).filter(o=>o.start===c.start).map(o=>'<p>Blind test · '+escape(o.target)+' · '+escape(o.input)+' : '+Math.round(o.rate*100)+' % · '+o.total+' réponses · '+o.rounds+' manches</p>').join(''))+'</details>';
 async function refresh(){
  status=await get('status');
  el('[data-studio-status]').textContent=status.indexed+' MP3 indexés · '+status.analyzed+' analysés et associés · '+status.stored+' analyses enregistrées · '+(status.advancedAnalyzed||0)+' structures approfondies'+(status.configured?'':' · Dossier MP3 non configuré (DECLIC_MP3_DIR).');
  refreshMode();
  const data=await get('list&offset='+offset);
  button('previous').disabled=offset===0;
  button('next').disabled=offset+30>=data.total;
  el('[data-studio-list]').innerHTML=data.tracks.map(t=>'<details class="control"><summary>'+escape(t.artist+' — '+t.title)+(t.analysis?' · '+t.analysis.candidates.length+' passages · '+t.heard+' dernières utilisations enregistrées':' · à analyser')+'</summary>'+(t.analysis?(t.analysis.structure?'<p>Structure prédite par All-In-One · '+(t.analysis.structure.bpm||'—')+' BPM · à vérifier.</p><div>'+t.analysis.structure.segments.map(s=>'<span style="display:inline-block;margin:4px;padding:4px;border:1px solid currentColor">'+fmt(Math.floor(s.start))+'–'+fmt(Math.floor(s.end))+' '+escape(sectionNames[s.label]||'Non identifié')+'</span>').join('')+'</div>':'<p>Repères acoustiques estimés, pas de reconnaissance certaine des paroles ou des refrains.</p>')+t.analysis.candidates.map(c=>'<div class="row"><span>'+fmt(c.start)+' – '+fmt(c.start+c.duration)+' · '+({easy:'Facile',medium:'Moyen',hard:'Difficile'}[c.difficulty])+' (estimé)'+(c.section?' · '+escape(sectionNames[c.section]||'Non identifié'):'')+' · groupe '+(c.group+1)+(c.review?.titleRisk?' · titre prononcé':'')+'</span><button class="btn ghost" data-studio-preview="'+escape(t.id+'/'+c.start)+'">Écouter</button>'+edit(t,c)+'</div>').join(''):'<p>Analyse absente.</p>')+'</details>').join('')||'<p>Indexez les MP3 pour consulter les résultats.</p>';
 }
 function showIssues(){el('[data-studio-issues]').textContent=issues.length?'Fichiers à vérifier ('+issues.length+') : '+issues.slice(0,15).join(' · '):'';}
 function progress(done,total){el('[data-studio-progressbar]').max=Math.max(total,1);el('[data-studio-progressbar]').value=done;}
 async function process(action){
  if(running)return;
  running=true;stop=false;issues=[];showIssues();refreshMode();
  let next=0,done=0,analyzed=0;
  try{
   do{
    let data;
    if(action==='advanced'){
     const job=await post({action:'advanced-start',offset:next});
     notice('Analyse approfondie du fichier '+(next+1)+' en cours…');
     for(;;){
      await pause(1200);const state=await get('advanced-status');
      if(state.id!==job.id)throw Error('Le traitement a changé. Actualisez Music Studio.');
      if(state.state==='error')throw Error(state.error);
      if(state.state==='done'){data=state.result;break;}
      if(!root.isConnected)return;
     }
    }else data=action==='scan'?await post({action:'index',offset:next}):await post({action:'analyze',offset:next});
    done=data.next??data.total;
    if(action==='scan'){
     issues.push(...(data.issues||[]).map(x=>x.file+' : '+x.reason),...(data.conflicts||[]).map(x=>x.artist+' — '+x.title+' : doublon'));
    }else{
     if(data.error)issues.push((data.artist||'')+' — '+(data.title||'')+' : '+data.error);
     else if(!data.skipped&&data.title)analyzed++;
    }
    next=data.next;
    progress(done,data.total);notice((action==='scan'?'Indexation':'Analyse acoustique')+' : '+done+' / '+data.total+(action!=='scan'?' · '+analyzed+' nouvelles analyses':''));
    showIssues();
   }while(next!==null&&!stop&&root.isConnected);
   if(root.isConnected){notice(stop?'Pause enregistrée. Relancez pour reprendre : les fichiers déjà traités seront ignorés.':'Traitement terminé. '+issues.length+' fichier(s) à vérifier.');await refresh();}
  }catch(e){if(root.isConnected)notice(e.message);}
  finally{running=false;if(root.isConnected)refreshMode();}
 }
 el('#music-studio-mode').addEventListener('change',e=>{mode=e.target.value;try{localStorage.setItem('declic.musicStudioMode',mode);}catch{}refreshMode();});
 root.addEventListener('click',async e=>{
  const correction=e.target.closest('[data-studio-review]');
  if(correction){
   const [localId,start]=correction.dataset.studioReview.split('/'),parent=correction.closest('details');
   correction.disabled=true;
   try{await post({action:'review',localId,start:Number(start),review:{section:parent.querySelector('[data-review-section]').value,difficulty:parent.querySelector('[data-review-difficulty]').value,titleRisk:parent.querySelector('[data-review-risk]').checked}});await refresh();notice('Correction enregistrée.');}catch(error){notice(error.message);correction.disabled=false;}
   return;
  }
  const preview=e.target.closest('[data-studio-preview]');
  if(preview){
   const audio=el('[data-studio-audio]');
   audio.src='/api/music/local/'+preview.dataset.studioPreview;audio.hidden=false;try{await audio.play();}catch{notice('Écoute indisponible.');}return;
  }
  const action=e.target.closest('[data-music-studio]')?.dataset.musicStudio;
  if(!action)return;
  if(action==='stop'){stop=true;notice('Pause après le fichier en cours…');return;}
  if(action==='scan'||action==='analyze'||action==='advanced'){await process(action);return;}
  try{
   if(action==='export'){
    const bundle=await get('export'),url=URL.createObjectURL(new Blob([JSON.stringify(bundle)],{type:'application/json'})),a=document.createElement('a');
    a.href=url;a.download='declic-analyses-musicales.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    notice(bundle.tracks.length+' analyses exportées.');return;
   }
   if(action==='previous')offset=Math.max(0,offset-30);
   if(action==='next')offset+=30;
   await refresh();
  }catch(e){notice(e.message);}
 });
 el('[data-studio-file]').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   if(file.size>32*1024*1024)throw Error('Fichier JSON supérieur à 32 Mio.');
   const bundle=JSON.parse(await file.text());
   if(!confirm('Importer '+(bundle.tracks?.length||0)+' analyses ? Aucun MP3 ne sera modifié.'))return;
   const data=await post({action:'import',bundle});
   await refresh();notice(data.imported+' analyses importées. Indexez les MP3 si des analyses ne sont pas encore associées.');
  }catch(error){notice(error.message);}
  finally{e.target.value='';}
 });
 refreshMode();
 refresh().catch(error=>{el('[data-studio-status]').textContent=error.message;});
}
