import {studioStages,studioState,studioDecision} from './music-studio-state.js';
const automation='/api/library/automation';
const fmt=new Intl.NumberFormat('fr-FR');
const active=t=>t&&!['done','cancelled','error'].includes(t.status);
const norm=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function openMusicStudioHome(root,request,esc){
 const e=v=>esc(String(v??'')),q=s=>root.querySelector(s),post=(path,data)=>request(path,'POST',data);
 const btn=(label,action,value='',primary=false)=>'<button type="button" class="btn '+(primary?'primary':'ghost')+'" data-studio-home="'+action+'" value="'+e(value)+'">'+e(label)+'</button>';
 const link=(label,value)=>'<button type="button" class="btn ghost" data-action="music-section" data-value="'+e(value)+'">'+e(label)+'</button>';
 let listening=null,rows=[],labels=new Map(),filter='all',page=0,task=null,queue=null,reviewIds=[],index=0,card=null,records={},busy=false,refreshing=false,loaded=false,lastQuality=0;
 root.innerHTML='<section class="music-library music-hub-home"><nav class="music-hub-top" aria-label="Music Studio"><span class="music-hub-selected" aria-current="page">Studio</span>'+link('Playlists','playlists')+'<button class="btn ghost" data-action="music-hub-back">Soirée</button><button class="btn ghost" data-studio-home="advanced">Mode avancé</button></nav><header class="music-hub-heading"><div><h1>Music Studio</h1><p>Importez votre musique, puis complétez les fiches.</p></div><div class="music-hub-actions">'+link('Ajouter des MP3','analysis')+link('Importer Deezer','import')+link('Exporter / importer IA','classification')+btn('Compléter automatiquement','start','',true)+'</div></header><p data-home-status role="status" aria-live="polite">Chargement de la bibliothèque…</p><section class="music-hub-progress" data-home-progress hidden></section><div class="music-hub-filters" data-home-filters></div><div class="music-hub-search"><label>Recherche <input type="search" data-home-search placeholder="Titre, artiste ou catégorie"></label><label><input type="checkbox" data-home-ai> Tri IA des ambiances</label></div><div data-home-table></div><dialog class="music-hub-dialog" data-home-advanced><header><h2>Mode avancé</h2>'+btn('Fermer','close-advanced')+'</header><div class="music-hub-expert">'+[['Automatisation & règles','automation'],['Analyse audio détaillée','analysis'],['Affiches films & séries','posters'],['Studio Karaoké & paroles','karaoke'],['Dossier MP3 & configuration','analysis'],['Édition groupée & colonnes','library'],['Découvrir sur Deezer','discover'],['Live & Concerts','live'],['Ressources et corrections','review'],['Catalogue · analyse IA externe','classification'],['Disney & Pixar','disney'],['Mes jeux','games']].map(([n,v])=>link(n,v)).join('')+'</div></dialog><dialog class="music-hub-dialog music-hub-review" data-home-review><header><h2>Vérifier</h2>'+btn('Fermer','close-review')+'</header><div data-home-decision></div><p data-home-review-status role="status" aria-live="polite"></p>'+btn('Passer au suivant','next')+'</dialog></section>';
 const status=s=>{if(root.isConnected)q('[data-home-status]').textContent=s;};
 const reviewStatus=s=>{if(root.isConnected)q('[data-home-review-status]').textContent=s;};
 const counts=()=>({all:rows.length,ready:rows.filter(r=>r.state.ready).length,pending:rows.filter(r=>r.state.pending.length).length,review:rows.filter(r=>r.state.review.length).length});
 const localBlocked=()=>Boolean(queue?.evening)||!loaded;
 function renderProgress(){
  const target=q('[data-home-progress]');target.hidden=!task;if(!task)return;
  const stage=task.stage||0,job=task.job,fraction=stage===0?(task.scanTotal?task.scanOffset/task.scanTotal:0):(job?.total?job.processed/job.total:0);
  const percent=task.status==='done'?100:Math.min(99,Math.floor((stage+fraction)*100/studioStages.length));
  const state=queue?.evening==='session-active'&&active(task)?'Suspendu · priorité à la soirée':queue?.evening==='local-processing'&&active(task)?'Traitement MP3 en cours':queue?.paused&&active(task)?'File globale en pause':({queued:'En attente',running:'En cours',paused:'En pause',error:'Interrompu',done:'Terminé',cancelled:'Annulé'})[task.status];
  target.innerHTML='<div class="row"><strong>'+e(state)+'</strong><span>'+percent+' %</span></div><progress max="100" value="'+percent+'"></progress><p>'+e(studioStages[stage]?.label||'Traitement terminé')+(job?.currentTitle?' · '+e(job.currentTitle):'')+'</p>'+
   (task.error||job?.pauseReason?'<p role="alert">'+e(task.error||job.pauseReason)+'</p>':'')+(task.scanIssues?'<p>'+fmt.format(task.scanIssues)+' fichiers MP3 à examiner dans Analyse audio.</p>':'')+
   (active(task)||task.status==='error'?'<div class="row">'+btn(task.status==='paused'||task.status==='error'?'Reprendre':'Pause',task.status==='paused'||task.status==='error'?'resume':'pause')+btn('Annuler','cancel')+'</div>':'')+
   (task.summary?'<p><strong>'+fmt.format(task.summary.completed)+' complétés · '+fmt.format(task.summary.review)+' à vérifier</strong></p>'+btn('Vérifier ('+fmt.format(task.summary.review)+')','filter','review'):'');
 }
 function renderRows(){
  const c=counts(),query=norm(q('[data-home-search]').value);
  q('[data-home-filters]').innerHTML=Object.entries({all:'Tous',ready:'Prêts à jouer',pending:'En attente',review:'À vérifier'}).map(([v,n])=>'<button type="button" data-studio-home="filter" value="'+v+'" aria-pressed="'+(v===filter)+'"><span>'+n+'</span><strong>'+fmt.format(c[v])+'</strong></button>').join('');
  const filtered=rows.filter(r=>(filter==='all'||filter==='ready'&&r.state.ready||filter==='pending'&&r.state.pending.length||filter==='review'&&r.state.review.length)&&(!query||norm([r.title,r.artist,r.album,...r.categories].join(' ')).includes(query)));
  page=Math.min(page,Math.max(0,Math.ceil(filtered.length/50)-1));
  q('[data-home-table]').innerHTML='<div class="music-hub-table-wrap"><table class="music-hub-table"><thead><tr><th>Titre / artiste</th><th>Source</th><th>Année</th><th>Catégories</th><th>État</th><th>Action</th></tr></thead><tbody>'+filtered.slice(page*50,page*50+50).map(r=>{
   const processing=active(task)&&task.job?.currentId===r.id&&task.status==='running'&&!queue?.evening;
   const state=processing?'En cours':r.state.review.length?'À vérifier':!r.localFile&&!r.excerpt?'Extrait manquant':r.state.pending.length?'À compléter':r.state.ready?'Prêt':'Extrait manquant';
   const source=r.localFile?'MP3 local':r.excerpt?'Deezer':'Aucune';
   return '<tr><td><div class="music-hub-song">'+(r.artwork?'<img loading="lazy" src="'+e(r.artwork)+'" alt="" width="42" height="42">':'<span aria-hidden="true">♫</span>')+'<div><strong>'+e(r.title)+'</strong><small>'+e(r.artist)+'</small></div></div></td><td>'+source+'</td><td>'+e(r.year||'—')+'</td><td>'+e(r.categories.join(' · ')||'—')+'</td><td><span class="music-hub-state" data-state="'+(processing?'pending':r.state.kind)+'">'+(state==='Prêt'?'✓':state==='En cours'?'↻':'●')+' '+state+'</span></td><td><div class="music-hub-row-actions">'+(r.audioUrl&&r.state.ready?btn(listening===r.id&&!document.querySelector('#declic-music-preview-dock')?.hidden?'Stop':'Écouter','listen',r.id):'')+(r.state.pending.length||r.state.review.length||!r.state.ready?btn('Vérifier','review',r.id):'')+'</div></td></tr>';
  }).join('')+'</tbody></table>'+(filtered.length?'':'<p>Aucun titre correspondant.</p>')+'</div><div class="row">'+btn('Précédent','page',String(page-1))+'<span>Page '+(page+1)+' / '+Math.max(1,Math.ceil(filtered.length/50))+'</span>'+btn('Suivant','page',String(page+1))+'</div>';
  const start=q('[data-studio-home="start"]');start.textContent='Compléter automatiquement'+(c.pending?' ('+fmt.format(c.pending)+')':'');start.disabled=localBlocked()||active(task)||queue?.paused;
  q('[data-studio-home="page"][value="'+(page-1)+'"]').disabled=page===0;
  q('[data-studio-home="page"][value="'+(page+1)+'"]').disabled=(page+1)*50>=filtered.length;
 }
 async function refresh(force=false){
  if(refreshing||!root.isConnected)return;refreshing=true;
  try{
   queue=await request(automation+'?compact=1');const previous=task?.status;task=queue.tasks.find(t=>t.kind==='studio')||null;
   const updateRows=force||!loaded||Date.now()-lastQuality>20000&&active(task)||previous!==task?.status;
   if(updateRows){
    const data=await request('/api/library/quality');labels=new Map(data.playlists.map(p=>[p.id,p.name]));
    rows=data.rows.map(r=>({...r,state:studioState(r),categories:r.genreLabels?.length?r.genreLabels:r.playlists.filter(p=>p!=='mix'&&!/^(year|decade)-/.test(p)).map(p=>labels.get(p)||p).slice(0,4)})).sort((a,b)=>a.title.localeCompare(b.title,'fr'));loaded=true;lastQuality=Date.now();
   }
   status(queue.evening==='session-active'?'Soirée active : préparation suspendue.':queue.evening==='local-processing'?'Traitement MP3 local en cours.':queue.paused?'File globale en pause : reprenez-la dans Automatisation.':'');
   renderProgress();if(updateRows||active(task))renderRows();else q('[data-studio-home="start"]').disabled=localBlocked()||active(task)||queue?.paused;
  }catch(error){status(error.message);}finally{refreshing=false;}
 }
 async function openReview(id){
  reviewIds=[id,...rows.filter(r=>r.id!==id&&r.state.review.length).map(r=>r.id)];index=0;
  q('[data-home-review]').showModal();await showDecision();
 }
 async function showDecision(){
  card=null;records={};reviewStatus('');
  const box=q('[data-home-decision]'),id=reviewIds[index];if(!id){box.textContent='Vérification terminée.';return;}
  box.textContent='Chargement…';
  const [data,verification]=await Promise.all([request('/api/library/track-card?id='+encodeURIComponent(id)),request('/api/library/verifications?id='+encodeURIComponent(id))]);
  if(!q('[data-home-review]').open)return;
  card=data;records=verification.records;const t=card.track,r=rows.find(x=>x.id===id)||t,decision=studioDecision(r,records);
  box.innerHTML='<p>'+fmt.format(index+1)+' / '+fmt.format(reviewIds.length)+'</p><h3>'+e(t.title)+' — '+e(t.artist)+'</h3>'+
   (decision==='audio'?'<p>Extrait manquant ou version à confirmer. Comparez les éditions avant de choisir.</p>'+btn('Rechercher sur Deezer','search')+btn('Associer un MP3 local','local')+link('Ajouter un MP3','analysis')+'<div data-home-matches></div>':decision==='year'?'<p>Année actuelle : '+e(t.year||'non renseignée')+'</p>'+
    (t.year?btn('Garder '+t.year,'year',String(t.year)):'')+(records.year?.source?.startsWith('MusicBrainz')&&Number.isInteger(records.year.value)&&records.year.value!==t.year?btn('Adopter MusicBrainz : '+records.year.value,'year',String(records.year.value)):'')+
    '<label>Année originale <input type="number" min="1900" max="'+new Date().getFullYear()+'" data-home-year value="'+e(t.year||t.proposedYear||'')+'"></label>'+btn('Valider l’année','year'):'<p>Cette anomalie nécessite la fiche complète.</p>'+link('Ouvrir la fiche complète','track:'+t.id));
  if(data.eveningActive||queue?.evening)for(const b of box.querySelectorAll('button'))b.disabled=true;
 }
 async function next(){index++;await showDecision();}
 root.addEventListener('input',ev=>{if(ev.target.matches('[data-home-search]')){page=0;renderRows();}});
 root.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-studio-home]');if(!b||b.disabled)return;
  const action=b.dataset.studioHome,value=b.value;
  if(action==='filter'){filter=value;page=0;renderRows();return;}
  if(action==='page'){page=Number(value);renderRows();return;}
  if(action==='advanced'){q('[data-home-advanced]').showModal();return;}
  if(action==='close-advanced'){q('[data-home-advanced]').close();return;}
  if(action==='close-review'){q('[data-home-review]').close();return;}
  if(action==='listen'){if(listening===value&&!document.querySelector('#declic-music-preview-dock')?.hidden){document.querySelector('[data-preview-close]')?.click();listening=null;renderRows();return;}const r=rows.find(r=>r.id===value);listening=value;document.dispatchEvent(new CustomEvent('declic-music-preview',{detail:{url:r.audioUrl,title:r.title,artist:r.artist}}));b.textContent='Stop';return;}
  if(busy)return;busy=true;b.disabled=true;
  try{
   if(action==='start'){await post(automation,{action:'complete-studio',triAI:q('[data-home-ai]').checked});await refresh(true);}
   else if(['pause','resume','cancel'].includes(action)){await post(automation,{action,id:task.id});await refresh(true);}
   else if(action==='review')await openReview(value);
   else if(action==='next')await next();
   else if(action==='search'&&card){
    const t=card.track,{matches}=await request('/api/library/version-previews?'+new URLSearchParams({title:t.title,artist:t.artist}));
    q('[data-home-matches]').innerHTML=matches.length?matches.map(m=>'<div class="music-hub-candidate"><strong>'+e(m.title)+' · '+e(m.album||'Album inconnu')+'</strong>'+(m.hasPreview?'<audio controls preload="none" src="/api/music/preview/'+e(m.providerId)+'"></audio>'+btn('Choisir','choose',m.providerId):'<small>Sans extrait</small>')+'</div>').join(''):'<p>Aucun extrait correspondant. Ajoutez un MP3 local.</p>';
   }else if(action==='local'&&card){
    const {candidates}=await request('/api/library/studio-local?id='+encodeURIComponent(card.track.id));
    q('[data-home-matches]').innerHTML=candidates.length?candidates.map(m=>'<div class="music-hub-candidate"><strong>'+e(m.title)+' — '+e(m.artist)+'</strong><audio controls preload="none" src="/api/music/local/'+e(m.localId)+'"></audio>'+btn('Associer','associate',m.localId)+'</div>').join(''):'<p>Aucun fichier non associé correspondant. Indexez d’abord le dossier MP3.</p>';
   }else if(action==='associate'&&card){
    if(!confirm('Associer ce fichier à cette fiche musicale ?'))return;
    await post('/api/library/studio-local',{id:card.track.id,localId:value,revision:card.revision});await refresh(true);await next();
   }else if(action==='choose'&&card){
    if(!confirm('Confirmer cette édition Deezer pour cette chanson ?'))return;
    await post('/api/library/manual-preview',{action:'confirm',id:card.track.id,link:value,revision:card.revision});await refresh(true);await next();
   }else if(action==='year'&&card){
    const year=Number(value||q('[data-home-year]').value);
    if(!Number.isInteger(year)||year<1900||year>new Date().getFullYear())throw Error('Indiquez une année valide.');
    await request('/api/library/correction','PATCH',{action:'save',id:card.track.id,revision:card.revision,changes:{year}});await refresh(true);await next();
   }
  }catch(error){(q('[data-home-review]').open?reviewStatus:status)(error.message);}finally{busy=false;if(b.isConnected)b.disabled=false;if(loaded)renderRows();}
 });
 q('[data-studio-home="start"]').disabled=true;void refresh(true);
 const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return;}void refresh();},2500);
}
