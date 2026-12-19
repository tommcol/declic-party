import {analysisDetailMarkup,bindAnalysisDetail} from './music-analysis-detail.js';
// Same user interface on the server or on a separate preparation PC.
export function studioControlReasons(status,{mode='local',running=false,report=false}={}){
 const waiting=!status?'Chargement de l’état du serveur.':running||status.busy?'Un traitement est en cours.':null;
 const locked=waiting||(status?.eveningActive?'Clôturez la soirée active avant de modifier la bibliothèque.':null);
 const local=locked||(mode==='receiver'?'Sélectionnez « Analyser ici » sur le PC de préparation.':null);
 const indexed=local||(!status?.configured?'Dossier MP3 non configuré sur ce serveur.':!status?.indexed?'Cliquez d’abord sur « Indexer les MP3 ».':null);
 const advanced=indexed||(!status?.advancedConfigured?'Installez et configurez le moteur facultatif All-In-One.':null);
 const share=locked||(!status?.shareConfigured?'Configurez le dossier partagé sur ce serveur. Le transfert JSON manuel reste disponible.':null);
 return {folders:locked,review:locked,identify:local||(!status?.configured?'Dossier MP3 non configuré sur ce serveur.':!status?.identityConfigured?'Configurez la clé AcoustID et installez Chromaprint (fpcalc).':null),detect:locked||(!status?.configured?'Dossier MP3 non configuré sur ce serveur.':null),scan:locked||(!status?.configured?'Dossier MP3 non configuré sur ce serveur.':null),analyze:indexed,advanced,sample:indexed,'sample-advanced':advanced,
  'sample-export':waiting||(!report?'Effectuez d’abord un test sur 50 MP3.':null),
  export:waiting||(!status?.stored?'Aucune analyse enregistrée à exporter.':null),import:locked,
  publish:share||(mode==='receiver'?'Sélectionnez « Analyser ici » sur l’ordinateur émetteur.':!status?.stored?'Aucune analyse à publier.':null),
  receive:share||(mode!=='receiver'?'Sélectionnez le mode réception.':null),
  autoShare:share};
}
export function openMusicStudio(root,request,escape,{backToHub=false,backToLibrary=false}={}){
 const route='/api/library/music-studio';
 let status,offset=0,running=false,stop=false,issues=[],sampleReport=null;
 let autoShare=false,autoIndex=true;
 try{autoIndex=localStorage.getItem('declic.musicAutoIndex')!=='0';}catch{}
 try{autoShare=localStorage.getItem('declic.musicAutoShare')==='1';}catch{}
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const sectionNames={start:'Début',end:'Fin',intro:'Intro',verse:'Couplet',chorus:'Refrain',bridge:'Pont',outro:'Outro',inst:'Instrumental',instrumental:'Instrumental',solo:'Solo',break:'Break','pre-chorus':'Pré-refrain',unknown:'Non identifié'};
 let mode='local';
 try{mode=localStorage.getItem('declic.musicStudioMode')==='receiver'?'receiver':'local';}catch{}
 const get=action=>request(route+'?action='+action);
 const post=data=>request(route,'POST',data);
 root.innerHTML='<section class="music-library"><div class="row">'+(backToHub||backToLibrary?'<button class="btn ghost" data-action="music-tool-back">← '+(backToHub?'Music Studio':'Bibliothèque')+'</button>':'<button class="btn ghost" data-action="settings">← Paramètres et outils</button>')+(backToLibrary?'':'<button class="btn ghost" data-action="music-library">Bibliothèque musicale</button>')+'</div><h1>Music Studio</h1><button class="btn ghost" data-action="karaoke-studio">Paroles & Karaoké</button><p>Préparer les extraits sans envoyer vos MP3 à une IA externe.</p><details class="control studio-help" open><summary>Mode d’emploi · analyse et transfert</summary><ol><li>Sur le PC de préparation, lancez sa propre installation locale de Déclic Party. Ouvrir le serveur depuis un autre PC ne déplace pas les calculs.</li><li>Sélectionnez « Analyser ici », indexez les MP3, puis lancez l’analyse rapide. Le moteur approfondi est facultatif.</li><li>Exportez les analyses : <strong>declic-analyses-musicales.json</strong> est téléchargé sur votre ordinateur.</li><li>Ouvrez ensuite Déclic Party sur le serveur de jeu, choisissez le mode réception, indexez les mêmes MP3 et cliquez sur « Importer un JSON ».</li><li>Si les deux installations utilisent un dossier partagé configuré, activez le transfert automatique des deux côtés.</li></ol><p>Le JSON contient uniquement les empreintes des chansons et leurs repères. Ne le placez pas manuellement dans les données internes de l’application.</p></details><div data-studio-status role="status">Chargement…</div><div class="control studio-folders"><h2>Dossiers de cet ordinateur serveur</h2><p>Choisissez le dossier contenant les MP3 et, si nécessaire, le dossier partagé des analyses. Les fichiers restent à leur emplacement.</p><button class="btn primary" data-music-studio="folders">Choisir les dossiers…</button><div data-studio-folders hidden></div></div><div class="control"><label for="music-studio-mode">Utilisation de cet ordinateur</label><select id="music-studio-mode"><option value="local">Analyser ici (installation normale ou PC de préparation)</option><option value="receiver">Recevoir les analyses d’un autre ordinateur (serveur léger)</option></select><p data-studio-mode></p><div class="row"><button class="btn ghost" data-music-studio="detect">Détecter les nouveaux MP3</button><button class="btn primary" data-music-studio="scan">Indexer les MP3</button><button class="btn ghost" data-music-studio="identify">Identifier les MP3 sans titre ou artiste</button><p>AcoustID (facultatif) : envoie uniquement une empreinte et la durée du morceau. Ne modifie pas les fichiers.</p><label><input type="checkbox" data-studio-auto-index> Indexer automatiquement à l’ouverture</label><p data-studio-detection role="status"></p><button class="btn primary" data-music-studio="analyze">Analyse rapide</button><button class="btn ghost" data-music-studio="advanced">Analyse approfondie · refrains et couplets</button><p data-studio-engine></p><div class="row"><button class="btn ghost" data-music-studio="sample">Test rapide sur 50 MP3</button><button class="btn ghost" data-music-studio="sample-advanced">Test approfondi sur 50 MP3</button><button class="btn ghost" data-music-studio="sample-export" disabled>Exporter le rapport de test</button></div><button class="btn ghost" data-music-studio="stop" disabled>Mettre en pause</button></div><p data-studio-progress role="status" aria-live="polite"></p><div data-studio-reasons class="studio-reasons" aria-live="polite"></div><progress data-studio-progressbar max="1" value="0" style="width:100%"></progress></div><div class="control"><h2>Transférer les analyses</h2><p>Seules les empreintes des fichiers et leurs repères temporels sont transférés. Aucun MP3, mot de passe ou clé API.</p><div class="row"><button class="btn ghost" data-music-studio="export">Exporter le JSON</button><button class="btn primary" data-music-studio="import">Importer un JSON…</button><input type="file" accept=".json,application/json" data-studio-file multiple hidden><div data-studio-downloads></div></div><h3>Dossier partagé (facultatif)</h3><p data-studio-share></p><div class="row"><button class="btn ghost" data-music-studio="publish">Publier les analyses</button><button class="btn ghost" data-music-studio="receive">Récupérer les analyses</button><label><input type="checkbox" data-studio-auto-share> Transfert automatique</label></div></div><div class="row"><button class="btn ghost" data-music-studio="refresh">Actualiser</button><button class="btn ghost" data-music-studio="previous">Précédent</button><button class="btn ghost" data-music-studio="next">Suivant</button></div><div data-studio-list></div><p data-studio-issues></p><audio controls data-studio-audio hidden></audio></section>';
 const el=s=>root.querySelector(s),button=a=>el('[data-music-studio="'+a+'"]');
 const notice=s=>{const target=el('[data-studio-progress]');if(root.isConnected&&target)target.textContent=s;};
 let folderCode='',folderKind='root';
 const folderPanel=()=>el('[data-studio-folders]');
 const folderPost=payload=>post({...payload,code:folderCode});
 async function browseFolders(path=''){
  const result=await folderPost({action:'folder-browse',path});
  const list=el('[data-folder-list]');list.replaceChildren();
  el('[data-folder-path]').value=result.path;
  const up=document.createElement('button');up.className='btn ghost';up.textContent='↑ Dossier précédent';up.dataset.folderPath=result.parent;list.append(up);
  for(const entry of result.entries){const b=document.createElement('button');b.className='btn ghost';b.textContent='📁 '+entry.name;b.dataset.folderPath=entry.path;list.append(b);}
 }
 async function openFolders(){
  const panel=folderPanel();panel.hidden=false;
  panel.innerHTML='<p data-folder-message role="status">Connexion au serveur…</p><div data-folder-auth hidden><label>Code de configuration affiché sur la console du serveur <input type="password" data-folder-code autocomplete="off"></label><button class="btn primary" data-folder-unlock>Déverrouiller</button></div><div data-folder-chooser hidden><p data-folder-current></p><label>Dossier à configurer <select data-folder-kind><option value="root">Bibliothèque MP3</option><option value="share">Synchronisation des analyses</option></select></label><div class="row"><input type="text" data-folder-path aria-label="Chemin du dossier sur le serveur" placeholder="Chemin sur le serveur"><button class="btn ghost" data-folder-go>Ouvrir</button><button class="btn primary" data-folder-save>Utiliser ce dossier</button></div><div data-folder-list class="studio-folder-list"></div></div>';
  try{
   const current=await folderPost({action:'folder-settings'});
   el('[data-folder-auth]').hidden=true;el('[data-folder-chooser]').hidden=false;
   el('[data-folder-current]').textContent='MP3 : '+(current.root||'non configuré')+' · Synchronisation : '+(current.share||'non configurée');
   el('[data-folder-kind]').value=folderKind;
   el('[data-folder-message]').textContent='Navigation dans les dossiers du serveur, pas dans les téléchargements du navigateur.';
   await browseFolders();
  }catch(error){el('[data-folder-message]').textContent=error.message;el('[data-folder-auth]').hidden=false;}
 }
 root.addEventListener('click',async e=>{
  const target=e.target.closest('button');
  if(!target||!folderPanel()?.contains(target))return;
  try{
   if(target.hasAttribute('data-folder-unlock')){folderCode=el('[data-folder-code]').value.trim();await openFolders();return;}
   if(target.hasAttribute('data-folder-path'))await browseFolders(target.dataset.folderPath);
   if(target.hasAttribute('data-folder-go'))await browseFolders(el('[data-folder-path]').value.trim());
   if(target.hasAttribute('data-folder-save')){
    if(running||status?.busy||status?.eveningActive)throw Error('Clôturez la soirée ou attendez la fin du traitement.');
    target.disabled=true;folderKind=el('[data-folder-kind]').value;
    const path=el('[data-folder-path]').value.trim();
    if(!path)throw Error('Sélectionnez un dossier.');
    if(!confirm('Utiliser ce dossier sur le serveur ? Les fichiers originaux ne seront pas déplacés.')){target.disabled=false;return;}
    await folderPost({action:'folder-save',kind:folderKind,path});
    offset=0;await refresh();await openFolders();notice(folderKind==='root'?'Dossier MP3 enregistré. Cliquez sur Indexer les MP3.':'Dossier partagé enregistré. Activez le transfert automatique si souhaité.');
   }
  }catch(error){if(el('[data-folder-message]'))el('[data-folder-message]').textContent=error.message;target.disabled=false;}
 });
 const refreshMode=()=>{
  if(!root.isConnected)return;
  el('#music-studio-mode').value=mode;
  el('[data-studio-mode]').textContent=mode==='local'?'Ce PC calcule les analyses. Vous pouvez les utiliser ici ou les exporter.':'Ce PC indexe les fichiers pour les associer aux analyses importées, sans effectuer de calcul acoustique.';
  const reasons=studioControlReasons(status,{mode,running,report:!!sampleReport});
  const hints=new Map();
  for(const [action,reason] of Object.entries(reasons)){
   if(action==='autoShare')continue;
   const node=button(action);if(!node)continue;
   node.disabled=!!reason;node.title=reason||'';
   if(reason){const names=hints.get(reason)||[];names.push(node.textContent.trim());hints.set(reason,names);}
  }
  el('[data-studio-reasons]').replaceChildren(...Array.from(hints,([reason,names])=>{const p=document.createElement('p');p.textContent=names.join(' / ')+' : '+reason;return p;}));
  el('[data-studio-engine]').textContent=status?.advancedConfigured?'Moteur All-In-One configuré. Le calcul peut prendre plusieurs minutes par titre.':'Moteur approfondi facultatif : All-In-One non configuré. L’analyse rapide reste disponible.';
  el('[data-studio-share]').textContent=status?.shareConfigured?'Dossier partagé configuré. Le transfert automatique publie après analyse ou reçoit à l’ouverture du studio.':'Dossier partagé non configuré. Import et export JSON restent disponibles.';
  el('[data-studio-auto-index]').checked=autoIndex;el('[data-studio-auto-index]').disabled=!!reasons.detect;
  el('[data-studio-auto-share]').checked=autoShare;el('[data-studio-auto-share]').disabled=!!reasons.autoShare;
  el('[data-studio-auto-share]').title=reasons.autoShare||'';
  button('stop').disabled=!running||stop;
  for(const node of root.querySelectorAll('[data-studio-review], [data-detail-action=manual], [data-detail-action=rejected], [data-detail-action=remove], [data-marker-action]')){
   node.disabled=!!reasons.review;node.title=reasons.review||'';
  }
  el('[data-studio-file]').disabled=!!reasons.import;
  el('#music-studio-mode').disabled=running;
  if(el('[data-folder-save]'))el('[data-folder-save]').disabled=!!reasons.folders;
 };
 const fmt=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 const difficultyNames={auto:'Automatique',easy:'Facile',medium:'Moyen',hard:'Difficile'};
 const options=(values,current)=>Object.entries(values).map(([v,n])=>'<option value="'+escape(v)+'"'+(current===v?' selected':'')+'>'+escape(n)+'</option>').join('');
 const edit=(track,c)=>'<details><summary>Vérifier / corriger</summary><label>Section <select data-review-section>'+options({auto:'Automatique',unknown:'Non identifié',intro:'Intro',verse:'Couplet',chorus:'Refrain',bridge:'Pont',outro:'Fin',instrumental:'Instrumental',solo:'Solo',break:'Break','pre-chorus':'Pré-refrain'},c.review?.section||'auto')+'</select></label><label>Difficulté <select data-review-difficulty>'+options(difficultyNames,c.review?.difficulty||'auto')+'</select></label><label><input type="checkbox" data-review-risk '+(c.review?.titleRisk?'checked':'')+'> Le titre est prononcé dans cet extrait</label><button class="btn ghost" data-studio-review="'+escape(track.id+'/'+c.start)+'">Enregistrer</button>'+((track.observations||[]).filter(o=>o.start===c.start).map(o=>'<p>Blind test · '+escape(o.target)+' · '+escape(o.input)+' : '+Math.round(o.rate*100)+' % · '+o.total+' réponses · '+o.rounds+' manches'+(Number.isFinite(o.meanRecognitionMs)?' · '+(o.meanRecognitionMs/1000).toFixed(2)+' s de reconnaissance moyenne':'')+(Number.isInteger(o.responded)?' · '+o.responded+' répondants':'')+'</p>').join(''))+'</details>';
 const profileMarkup=t=>{const p=t.analysis?.profile;if(!p)return '<p>Relancer l’analyse rapide pour calculer le profil acoustique.</p>';return '<div class="control"><strong>Profil acoustique · estimations locales</strong><p>Tempo : '+(p.bpm===null?'indéterminé':p.bpm+' BPM')+' · Niveau RMS : '+p.rmsDb+' dBFS · Dynamique : '+p.dynamicDb+' dB · Activité sonore : '+Math.round(p.activity*100)+' % · Répétitions : '+Math.round(p.repetition*100)+' %</p><button class="btn ghost" data-studio-similar="'+escape(t.id)+'">Morceaux acoustiquement proches</button><div data-studio-similar-results aria-live="polite"></div></div>';};
 let refreshGeneration=0;
 async function refresh(){
  const generation=++refreshGeneration;
  const nextStatus=await get('status');
  if(!root.isConnected||generation!==refreshGeneration)return;
  status=nextStatus;
  el('[data-studio-status]').textContent=status.indexed+' MP3 indexés · '+status.analyzed+' analysés et associés · '+status.stored+' analyses enregistrées · '+(status.profiled||0)+' profils acoustiques · '+(status.detailed||0)+' éditeurs disponibles · '+(status.advancedAnalyzed||0)+' structures approfondies'+(status.eveningActive?' · Soirée active : modifications bloquées.':'')+(status.configured?'':' · Dossier MP3 non configuré (DECLIC_MP3_DIR).');
  refreshMode();
  const data=await get('list&offset='+offset);
  if(!root.isConnected||generation!==refreshGeneration)return;
  button('previous').disabled=offset===0;
  button('next').disabled=offset+30>=data.total;
  el('[data-studio-list]').innerHTML=data.tracks.map(t=>'<details class="control"><summary>'+escape(t.artist+' — '+t.title)+(t.identitySource?' · '+escape(t.identitySource):'')+(t.analysis?' · '+t.analysis.candidates.length+' passages · '+t.heard+' dernières utilisations enregistrées':' · à analyser')+'</summary>'+(t.analysis?(t.analysis.structure?'<p>Structure prédite par All-In-One · '+(t.analysis.structure.bpm||'—')+' BPM · à vérifier.</p><div>'+t.analysis.structure.segments.map(s=>'<span style="display:inline-block;margin:4px;padding:4px;border:1px solid currentColor">'+fmt(Math.floor(s.start))+'–'+fmt(Math.floor(s.end))+' '+escape(sectionNames[s.label]||'Non identifié')+'</span>').join('')+'</div>':'<p>Repères acoustiques estimés, pas de reconnaissance certaine des paroles ou des refrains.</p>') +profileMarkup(t)+'<button class="btn ghost" data-studio-reanalyze="'+escape(t.id)+'">Recalculer cette analyse</button>'+analysisDetailMarkup(t.analysis,t.id,escape,!!status?.eveningActive)+t.analysis.candidates.map(c=>'<div class="row"><span>'+fmt(c.start)+' – '+fmt(c.start+c.duration)+' · '+({easy:'Facile',medium:'Moyen',hard:'Difficile'}[c.difficulty])+' (estimé)'+(c.section?' · '+escape(sectionNames[c.section]||'Non identifié'):'')+' · groupe '+(c.group+1)+(c.review?.titleRisk?' · titre prononcé':'')+'</span><button class="btn ghost" data-studio-preview="'+escape(t.id+'/'+c.start)+'">Écouter</button>'+edit(t,c)+'</div>').join(''):'<p>Analyse absente.</p>')+'</details>').join('')||'<p>Indexez les MP3 pour consulter les résultats.</p>';
  for(const t of data.tracks)if(t.analysis?.detail)bindAnalysisDetail(root.querySelector('[data-analysis-detail="'+t.id+'"]'),t.analysis,request,!!status?.eveningActive);
  refreshMode();
 }
 function showIssues(){el('[data-studio-issues]').textContent=issues.length?'Fichiers à vérifier ('+issues.length+') : '+issues.slice(0,15).join(' · '):'';}
 function progress(done,total){el('[data-studio-progressbar]').max=Math.max(total,1);el('[data-studio-progressbar]').value=done;}
 async function process(action,sample=false){
  if(running)return;
  running=true;stop=false;issues=[];showIssues();refreshMode();
  let next=0,done=0,analyzed=0,identified=0,sampleOffsets=null,sampleIndex=0,report=[];
  const indexing=action==='scan'||action==='identify';
  try{
   if(sample){sampleOffsets=(await get('sample')).offsets;next=sampleOffsets[0]??null;if(next===null){notice('Aucun MP3 indexé.');return;}}
   do{
    const started=performance.now();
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
    }else data=indexing?await post({action:'index',offset:next,identify:action==='identify'}):await post({action:'analyze',offset:next});
    if(!root.isConnected)return;
    if(data.paused){stop=true;notice('Soirée prioritaire : traitement suspendu. Les résultats validés sont conservés.');break;}
    done=data.next??data.total;
    if(indexing){
     identified+=data.identified||0;
     issues.push(...(data.issues||[]).map(x=>x.file+' : '+x.reason),...(data.conflicts||[]).map(x=>x.artist+' — '+x.title+' : doublon'));
    }else{
     if(data.error)issues.push((data.artist||'')+' — '+(data.title||'')+' : '+data.error);
     else if(!data.skipped&&data.title)analyzed++;
    }
    if(sample){report.push({artist:data.artist||'',title:data.title||'',seconds:Math.round((performance.now()-started)/100)/10,status:data.error?'error':data.skipped?'already-analyzed':'analyzed',error:data.error||null,metrics:data.metrics||null});sampleIndex++;next=sampleOffsets[sampleIndex]??null;done=sampleIndex;}else next=data.next;
    const total=sample?sampleOffsets.length:data.total;
    progress(done,total);notice((sample?'Test sur échantillon':action==='identify'?'Identification acoustique':indexing?'Indexation':'Analyse acoustique')+' : '+done+' / '+total+(action==='identify'?' · '+identified+' identifiés':!indexing?' · '+analyzed+' nouvelles analyses':''));
    showIssues();
   }while(next!==null&&!stop&&root.isConnected);
   if(root.isConnected){
    if(sample){const measured=report.filter(r=>r.status==='analyzed');sampleReport={engine:action==='advanced'?'all-in-one':'ffmpeg-chroma-v1',date:new Date().toISOString(),tracks:report};notice('Échantillon : '+report.length+' traités, '+measured.length+' nouvelles analyses, '+issues.length+' erreurs. Temps moyen des nouveaux calculs : '+(measured.length?(measured.reduce((n,r)=>n+r.seconds,0)/measured.length).toFixed(1)+' s':'—')+'. Rapport disponible.');}
    else{notice(stop?'Pause enregistrée. Relancez pour reprendre : les fichiers déjà traités seront ignorés.':'Traitement terminé. '+(action==='identify'?identified+' identifiés · ':'')+issues.length+' fichier(s) à vérifier.');if(!stop&&!indexing&&mode==='local'&&autoShare&&status?.shareConfigured){const result=await post({action:'sync-publish'});notice(result.published+' analyses publiées dans le dossier partagé.');}}
    await refresh();
   }
  }catch(e){if(root.isConnected)notice(e.message);}
  finally{running=false;if(root.isConnected)refreshMode();}
 }
 async function checkNewFiles(automatic=false){
  const reason=studioControlReasons(status,{mode,running,report:!!sampleReport}).detect;
  if(reason){if(!automatic)notice(reason);return;}
  const panel=el('[data-studio-detection]');if(!panel)return;
  running=true;refreshMode();panel.textContent='Vérification du dossier MP3…';
  let changes;
  try{changes=await get('detect');}
  catch(error){if(panel.isConnected)panel.textContent=error.message;return;}
  finally{running=false;if(panel.isConnected)refreshMode();}
  if(!panel.isConnected)return;
  panel.textContent=changes.added+' nouveaux · '+changes.changed+' modifiés · '+changes.removed+' absents · '+changes.unchanged+' inchangés'+(changes.issues?' · '+changes.issues+' erreurs de lecture':'');
  if(automatic&&(changes.added||changes.changed||changes.removed))await process('scan');
 }
 el('[data-studio-auto-index]').addEventListener('change',e=>{autoIndex=e.target.checked;try{localStorage.setItem('declic.musicAutoIndex',autoIndex?'1':'0');}catch{}});
 el('[data-studio-auto-share]').addEventListener('change',e=>{autoShare=e.target.checked;try{localStorage.setItem('declic.musicAutoShare',autoShare?'1':'0');}catch{}});
 el('#music-studio-mode').addEventListener('change',e=>{mode=e.target.value;try{localStorage.setItem('declic.musicStudioMode',mode);}catch{}refreshMode();});
 root.addEventListener('click',async e=>{
  const recalc=e.target.closest('[data-studio-reanalyze]');
  if(recalc){
   const reason=studioControlReasons(status,{mode,running}).analyze;
   if(reason){notice(reason);return;}
   if(!confirm('Recalculer les mesures acoustiques de ce MP3 ? Les décisions manuelles et la structure approfondie seront conservées.'))return;
   running=true;refreshMode();
   try{const result=await post({action:'analyze',localId:recalc.dataset.studioReanalyze,force:true});if(result.error)throw Error(result.error);notice('Analyse actualisée.');await refresh();}catch(error){notice(error.message);}finally{running=false;refreshMode();}return;
  }
  const correction=e.target.closest('[data-studio-review]');
  if(correction){
   const reason=studioControlReasons(status,{mode,running,report:!!sampleReport}).review;
   if(reason){notice(reason);return;}
   const [localId,start]=correction.dataset.studioReview.split('/'),parent=correction.closest('details');
   correction.disabled=true;
   try{await post({action:'review',localId,start:Number(start),review:{section:parent.querySelector('[data-review-section]').value,difficulty:parent.querySelector('[data-review-difficulty]').value,titleRisk:parent.querySelector('[data-review-risk]').checked}});await refresh();notice('Correction enregistrée.');}catch(error){notice(error.message);correction.disabled=false;}
   return;
  }
  const similar=e.target.closest('[data-studio-similar]');
  if(similar){
   const panel=similar.parentElement.querySelector('[data-studio-similar-results]');similar.disabled=true;panel.textContent='Comparaison des profils…';
   try{const result=await get('similar&localId='+encodeURIComponent(similar.dataset.studioSimilar));if(panel.isConnected)panel.innerHTML=result.tracks.length?'<p>'+result.total+' autres profils comparés. Proximité acoustique estimée, pas une preuve de même genre.</p><ol>'+result.tracks.map(t=>'<li>'+escape(t.artist+' — '+t.title)+(t.bpm===null?'':' · '+t.bpm+' BPM')+'</li>').join('')+'</ol>':'<p>Aucun autre morceau analysé.</p>';}
   catch(error){if(panel.isConnected)panel.textContent=error.message;}finally{similar.disabled=false;}
   return;
  }
  const preview=e.target.closest('[data-studio-preview]');
  if(preview){
   const audio=el('[data-studio-audio]');
   audio.src='/api/music/local/'+preview.dataset.studioPreview;audio.hidden=false;try{await audio.play();}catch{notice('Écoute indisponible.');}return;
  }
  const action=e.target.closest('[data-music-studio]')?.dataset.musicStudio;
  if(!action)return;
  if(action==='stop'){stop=true;refreshMode();notice('Pause après le fichier en cours…');return;}
  if(action==='import'){el('[data-studio-file]').click();return;}
  if(action==='folders'){await openFolders();return;}
  if(action==='detect'){await checkNewFiles(false);return;}
  if(action==='scan'||action==='analyze'||action==='advanced'||action==='identify'){
   const reason=studioControlReasons(status,{mode,running,report:!!sampleReport})[action];if(reason){notice(reason);return;}
   if(action==='identify'&&!confirm('Autoriser l’envoi des empreintes acoustiques des MP3 sans titre ou artiste à AcoustID ? Les MP3 restent locaux.'))return;
   await process(action);return;
  }
  if(action==='sample'||action==='sample-advanced'){await process(action==='sample'?'analyze':'advanced',true);return;}
  try{
   if(action==='publish'||action==='receive'){
    const result=await post({action:action==='publish'?'sync-publish':'sync-receive',force:action==='receive'});
    await refresh();notice(action==='publish'?result.published+' analyses publiées.':result.imported+' analyses récupérées.');return;
   }
   if(action==='sample-export'&&sampleReport){
    const url=URL.createObjectURL(new Blob([JSON.stringify(sampleReport,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='declic-test-music-studio-'+sampleReport.engine+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);return;
   }
   if(action==='export'){
    const bundle=await get('export'),parts=[];let tracks=[],bytes=100;
    for(const track of bundle.tracks){const n=new Blob([JSON.stringify(track)]).size+1;if(bytes+n>24*1024*1024&&tracks.length){parts.push(tracks);tracks=[];bytes=100;}tracks.push(track);bytes+=n;}
    if(tracks.length)parts.push(tracks);
    const panel=el('[data-studio-downloads]');panel.replaceChildren();
    for(let i=0;i<parts.length;i++){
     const a=document.createElement('button');a.type='button';a.className='btn ghost';a.textContent='Télécharger '+(parts.length===1?'le JSON':'le lot '+(i+1)+' / '+parts.length);
     a.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({...bundle,tracks:parts[i]})],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='declic-analyses-musicales'+(parts.length===1?'':'-'+(i+1))+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});panel.append(a);if(parts.length===1)a.click();
    }
    notice(bundle.tracks.length+' analyses prêtes dans '+parts.length+' fichier(s) JSON.');return;
   }
   if(action==='previous')offset=Math.max(0,offset-30);
   if(action==='next')offset+=30;
   await refresh();
  }catch(e){notice(e.message);}
 });
 el('[data-studio-file]').addEventListener('change',async e=>{
  const files=[...(e.target.files||[])];if(!files.length)return;
  try{
   if(!confirm('Importer '+files.length+' fichier(s) d’analyse ? Aucun MP3 ne sera modifié.'))return;
   let imported=0;
   for(const file of files){if(file.size>32*1024*1024-1024)throw Error('Lot JSON trop volumineux : sélectionner les lots de l’export récent.');
    const bundle=JSON.parse(await file.text()),data=await post({action:'import',bundle});imported+=data.imported;notice(imported+' analyses importées…');}
   await refresh();notice(imported+' analyses importées. Indexez les MP3 si des analyses ne sont pas encore associées.');
  }catch(error){notice(error.message);}
  finally{e.target.value='';}
 });
 refreshMode();
 refresh().then(async()=>{if(autoIndex&&el('[data-studio-detection]'))await checkNewFiles(true);if(mode==='receiver'&&autoShare&&status?.shareConfigured&&!status.eveningActive&&!status.busy&&root.isConnected){try{const result=await post({action:'sync-receive'});if(!result.unchanged){await refresh();notice(result.imported+' analyses récupérées automatiquement.');}}catch(e){notice('Synchronisation : '+e.message);}}}).catch(error=>{const target=el('[data-studio-status]');if(root.isConnected&&target)target.textContent=error.message;});
}


