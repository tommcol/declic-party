const labels={verify:'Toutes les vérifications',audio:'Extraits manquants',images:'Pochettes et affiches',metadata:'Albums et métadonnées',classification:'Classification',analysis:'Analyse rapide des MP3','analysis-advanced':'Analyse approfondie (PC puissant)',duplicates:'Doublons potentiels',playlists:'Actualisation des playlists'};
const states={queued:'En attente',running:'En cours',paused:'En pause',done:'Terminée',cancelled:'Annulée',error:'Erreur'};
const fields={audio:'Extrait',mp3:'MP3',artwork:'Pochette',poster:'Affiche',identity:'Crédits',album:'Album',year:'Année',genre:'Genre',identifiers:'Identifiants',classification:'Classification'};
export function openMusicAutomation(panel,{request,escape,playlists=[],selected=[],onCard,onPlaylist}){
 const endpoint='/api/library/automation';
 panel.innerHTML='<div class="control"><h2>Mode de fonctionnement</h2><label>Mode <select data-auto-mode><option value="manual">Manuel</option><option value="automatic">Automatique · nouveaux titres</option><option value="scheduled">Planifié · bibliothèque complète</option></select></label> <label>Intervalle en heures <input data-auto-interval type="number" min="1" max="168" value="24"></label><div class="row"><label>Fiable à partir de <input data-auto-high type="number" min="1" max="100" value="90"> / 100</label><label>Probable à partir de <input data-auto-probable type="number" min="0" max="99" value="65"> / 100</label></div><p>Crédits exacts : 65 points. Identifiant Deezer ou ISRC identique : +35. Album identique : +15. Une contradiction bloque la validation automatique. Les scores ne sont pas des probabilités statistiques.</p><details><summary>Playlists prioritaires</summary><div data-auto-playlists></div></details><label><input type="checkbox" data-auto-analyze-new> Inclure l’analyse rapide des nouveaux MP3 indexés (opt-in)</label><button class="btn primary" data-auto-action="settings">Enregistrer les réglages</button></div><div class="control"><h2>Lancer un traitement</h2><div class="row"><select data-auto-kind>'+Object.entries(labels).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'<option value="all">Tout lancer</option></select><label data-auto-analysis-scope hidden>Périmètre MP3 <select data-auto-scope><option value="priorities">Playlists prioritaires (ou toute la bibliothèque)</option><option value="all">Tous les MP3 indexés</option></select></label><button class="btn primary" data-auto-action="enqueue">Démarrer</button><button class="btn ghost" data-auto-action="retry">Réessayer les recherches infructueuses</button></div><p>Le serveur continue à travailler lorsque cet écran est fermé. Les traitements sont suspendus pendant une soirée.</p></div><div class="row"><button class="btn ghost" data-auto-action="pause-all">Tout mettre en pause</button><button class="btn ghost" data-auto-action="resume-all">Tout reprendre</button></div><p data-auto-status role="status"></p><h2>File et résultats</h2><div data-auto-tasks></div><h2>Historique des chansons</h2><p>Les 100 dernières vérifications sont affichées. L’annulation est refusée si la fiche a changé depuis. Les affiches du cache partagé ne sont pas supprimées.</p><div data-auto-history></div>';
 const el=s=>panel.querySelector(s),btn=(action,id,label)=>'<button class="btn ghost" data-auto-action="'+action+'" data-auto-id="'+escape(String(id))+'">'+label+'</button>';
 el('[data-auto-kind]').addEventListener('change',()=>{el('[data-auto-analysis-scope]').hidden=!['analysis','analysis-advanced'].includes(el('[data-auto-kind]').value);});
 let initialized=false,busy=false,timer,expanded=new Set();
 function render(data){
  if(!initialized){
   initialized=true;el('[data-auto-mode]').value=data.settings.mode;el('[data-auto-interval]').value=data.settings.interval;el('[data-auto-high]').value=data.settings.high;el('[data-auto-probable]').value=data.settings.probable;el('[data-auto-analyze-new]').checked=data.settings.analyzeNew===true;
   const priorities=new Set(data.settings.playlists.length?data.settings.playlists:selected);
   el('[data-auto-playlists]').innerHTML=playlists.map(p=>'<label class="row"><input type="checkbox" data-auto-playlist value="'+escape(p.id)+'" '+(priorities.has(p.id)?'checked':'')+'> '+escape(p.name)+'</label>').join('');
  }
  el('[data-auto-status]').textContent=data.evening?'Suspendu : soirée ou analyse locale en cours.':data.paused?'Assistant en pause.':data.settings.mode==='manual'?'Mode manuel.':'Prochain passage : '+new Date(data.nextAt||Date.now()).toLocaleString('fr-FR');
  for(const d of panel.querySelectorAll('details[data-auto-detail][open]'))expanded.add(d.dataset.autoDetail);
  el('[data-auto-tasks]').innerHTML=data.tasks.map(t=>{
   const j=t.job,progress=j?j.processed:t.cursor||0,total=j?j.total:t.total||0;
   return '<article class="control"><h3>'+labels[t.kind]+' · '+states[t.status]+'</h3>'+(total?'<progress style="width:100%" value="'+progress+'" max="'+total+'"></progress><p>'+progress+' / '+total+'</p>':'')+(j?'<p>'+j.recovered+' confirmés ou récupérés · '+j.review+' à vérifier · '+j.failed+' échecs · '+j.skipped+' ignorés</p>':'')+(j?.counts?'<p>'+Object.entries(j.counts).map(([field,c])=>fields[field]+' : '+c.verified+' confirmés, '+c.review+' à vérifier, '+(c.missing+c['temporary-error'])+' échecs').join(' · ')+'</p>':'')+(t.error||j?.pauseReason?'<p>'+escape(t.error||j.pauseReason)+'</p>':'')+
    (['analysis','analysis-advanced'].includes(t.kind)&&t.report?'<p>'+t.report.analyzed+' analysés · '+t.report.skipped+' déjà traités · '+t.report.failed+' erreurs</p>'+((t.analysisErrors||[]).map(v=>'<p>'+escape(v.artist+' — '+v.title+' : '+v.error)+'</p>').join('')):'')+(t.report?.duplicates!=null?'<p>'+t.report.duplicates+' doublons potentiels (aucune fusion).</p>':t.report?.smart!=null?'<p>'+t.report.smart+' playlists intelligentes calculées localement.</p>':'')+
    (t.items?.length?'<details data-auto-detail="'+escape(t.id)+'" '+(expanded.has(t.id)?'open':'')+'><summary>Voir les résultats</summary>'+t.items.map(v=>'<p>'+escape(v.artist?v.artist+' — '+v.title:v.title)+' '+(v.sourceId?' · '+v.added+' ajoutés · '+v.conflicts+' conflits'+(v.review?' · à vérifier':'')+' · '+v.remote+' titres distants '+btn('playlist',v.sourceId,'Examiner la synchronisation'):btn('card',v.id,'Ouvrir la fiche'))+'</p>').join('')+'</details>':'')+
    (!['done','cancelled'].includes(t.status)?'<div class="row">'+(t.status==='paused'||t.status==='error'?btn('resume',t.id,'Reprendre'):btn('pause',t.id,'Pause'))+btn('cancel',t.id,'Annuler')+'<label>Priorité <input type="number" min="0" max="100" value="'+t.priority+'" data-auto-priority></label>'+btn('priority',t.id,'Modifier')+'</div>':'')+'</article>';
  }).join('')||'<p>Aucune tâche enregistrée.</p>';
  const entries=data.history||[];
  el('[data-auto-history]').innerHTML=entries.map(h=>'<article class="control"><strong>'+escape(h.artist+' — '+h.title)+'</strong><p>'+escape(new Date(h.at).toLocaleString('fr-FR'))+' · '+(h.undone?'Annulée':Object.keys(h.fields).map(f=>fields[f]||f).join(', '))+'</p>'+Object.entries(h.fields).map(([f,v])=>'<p>'+fields[f]+' : '+escape(v.status+' · '+(v.detail||''))+(v.confidence?' · '+v.confidence.score+'/100 · '+escape(v.confidence.criteria.join(' ; ')):'')+'</p>').join('')+btn('card',h.trackId,'Ouvrir la fiche')+(!h.undone?btn('undo',h.id,'Annuler les modifications'):'')+'</article>').join('')||'<p>Aucune vérification enregistrée.</p>';
 }
 async function refresh(){if(!panel.isConnected)return;try{if(!busy&&!(panel.contains(document.activeElement)&&document.activeElement.matches('input,select')))render(await request(endpoint));else if(!initialized)render(await request(endpoint));}catch(e){if(panel.isConnected)el('[data-auto-status]').textContent=e.message;}finally{if(panel.isConnected)timer=setTimeout(refresh,4000);}}
 panel.addEventListener('click',async e=>{
  const b=e.target.closest('[data-auto-action]');if(!b||busy)return;
  const action=b.dataset.autoAction,id=b.dataset.autoId;
  if(action==='card'){onCard(id);return;}if(action==='playlist'){onPlaylist(id);return;}
  if(action==='undo'&&!confirm('Annuler les modifications de cette vérification ?'))return;
  busy=true;b.disabled=true;
  try {
   let data={action,id};if(action==='settings')data.settings={mode:el('[data-auto-mode]').value,interval:Number(el('[data-auto-interval]').value),high:Number(el('[data-auto-high]').value),probable:Number(el('[data-auto-probable]').value),analyzeNew:el('[data-auto-analyze-new]').checked,playlists:[...panel.querySelectorAll('[data-auto-playlist]:checked')].map(e=>e.value)};
   if(action==='enqueue'||action==='retry')data={action:'enqueue',kind:el('[data-auto-kind]').value,retry:action==='retry',scope:el('[data-auto-scope]').value};
   if(action==='priority')data.priority=Number(b.closest('article').querySelector('[data-auto-priority]').value);
   if(action==='undo')data.id=Number(id);
   await request(endpoint,'POST',data);render(await request(endpoint));
  }catch(e){el('[data-auto-status]').textContent=e.message;}
  finally{busy=false;b.disabled=false;}
 });
 void refresh();
}

