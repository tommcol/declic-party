import {createDesk,readiness} from './music-desk.js';
import {parseLyrics} from './karaoke-lyrics.js';
const verifyFields=['identity','album','year','genre','identifiers','classification','artwork','poster','audio','mp3'];
const labels={identity:'Identité',album:'Album',year:'Année',genre:'Genres',identifiers:'Identifiants',classification:'Catégories',artwork:'Pochette',poster:'Affiche',audio:'Extrait',mp3:'MP3'};
const states={verified:'Confirmé',manual:'Validé manuellement',review:'À confirmer',missing:'Introuvable','temporary-error':'Service indisponible',unverified:'À vérifier','not-applicable':'Non applicable'};
const endpoints={queue:'/api/library/automation',deezer:'/api/library/deezer-import',resources:'/api/library/music-resources',correction:'/api/library/correction',karaoke:'/api/library/karaoke',mp3:'/api/library/music-studio',smart:'/api/library/smart',catalog:'/api/library/classification-transfer'};
const screenTags=['films','series','ads','tv','shows','disney','cartoons'];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const enc=encodeURIComponent;
const pairKey=v=>[v.artist,v.title].map(s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()).join('|');
const readBase64=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Lecture du fichier impossible.'));reader.readAsDataURL(file);});

// Retain the server's verification budget per request and check cross-batch
// conflicts before allowing the first write.
export function studioImportBatches(files){
 const rows=[],claims=new Set();
 const claim=(key,value)=>{
  if(!value)return;
  const token=key+':'+String(value).trim().toUpperCase();
  if(claims.has(token))throw Error('Doublon dans les fichiers ('+key+'). Vérifie la sélection avant de réessayer.');
  claims.add(token);
 };
 const schema=files[0]?.schema;
 for(const file of files){
  if(!['declic-classification-patch-v1','declic-classification-patch-v2'].includes(schema)||file?.schema!==schema||!Array.isArray(file.corrections))throw Error('Format de retour IA invalide ou versions différentes.');
  for(const entry of file.corrections){
   if(!entry?.id||!entry.changes||typeof entry.id!=='string')throw Error('Correction sans identifiant ou sans modification.');
   const c=entry.changes;
   claim('fiche',entry.id);claim('Deezer',c.deezerId??(c.artwork===true?entry.base?.media?.deezerId:null));
   claim('ISRC',String(c.isrc||'').replaceAll('-',''));claim('MusicBrainz',c.recordingMbid);
   rows.push(entry);
   if(rows.length>10000)throw Error('Maximum de 10 000 fiches dépassé.');
  }
 }
 if(!rows.length)throw Error('Aucune correction dans la sélection.');
 const batches=[];
 let corrections=[],media=0;
 for(const row of rows){
  const hasMedia=Object.hasOwn(row.changes,'deezerId')||row.changes.artwork===true;
  if(corrections.length===500||hasMedia&&media===25){batches.push({schema,corrections});corrections=[];media=0;}
  corrections.push(row);if(hasMedia)media++;
 }
 batches.push({schema,corrections});return batches;
}

export async function openMusicWorkspace(root,request,e,options={}){
 let summary,tracks=[],quality=new Map(),lyrics=new Map(),refreshing=null,queueBusy=false,focused=new Set(),lastQueue=null,queueState=null,activeCard=null,poll,closed=false;
 const selection=new Set(),q=(s,p=root)=>p.querySelector(s),all=(s,p=root)=>[...p.querySelectorAll(s)];
 const button=(label,action,value='',attributes='')=>'<button type="button" class="btn ghost" data-library="'+action+'" value="'+e(String(value))+'" '+attributes+'>'+label+'</button>';
 const btn=(label,action,attrs='')=>'<button type="button" data-command="'+action+'" '+attrs+'>'+label+'</button>';
 const post=(path,data)=>request(path,'POST',data);
 const notify=t=>{const el=q('[data-library-message]');if(el)el.textContent=t;};
 const preview=t=>t.preview?.preview||t.preview?.url?{url:t.preview.preview||t.preview.url}:null;
 const localId=t=>t.preview?.id?.startsWith('local-')?t.preview.id.slice(6):null;
 const category=()=>summary.categories.map(g=>'<optgroup label="'+e(g.name)+'">'+g.playlists.map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('')+'</optgroup>').join('');
 const playlistList=()=>summary.categories.find(g=>g.id==='custom')?.playlists.filter(p=>p.kind==='classic'&&!p.imported)||[];
 const status=t=>readiness(t,Boolean(t.localFile||(quality.get(t.id)?.excerpt??Boolean(preview(t)))),lyrics.get(localId(t))?.available?'available':'missing',quality.get(t.id)?.review??!t.manualCorrection);
 function draw(){desk.update(tracks.map(t=>({...t,...quality.get(t.id),hasLyrics:lyrics.get(localId(t))?.available})),status,t=>[...(t.genreLabels||[]),...(t.playlists||[]).filter(p=>screenTags.includes(p)).map(p=>summary.categories.flatMap(g=>g.playlists).find(x=>x.id===p)?.name||p)].slice(0,3));}
 async function getAll(excluded=false){
  const base='/api/library/tracks?catalog=1&q=&sort=title&playlist=mix&excluded='+Number(excluded)+'&offset=';
  let page=await request(base+0),rows=[...page.tracks];
  while(page.next!==null){page=await request(base+page.next);rows.push(...page.tracks);}
  return [...new Map(rows.map(t=>[t.id,t])).values()];
 }
 async function refresh(){
  if(refreshing)return refreshing;
  refreshing=(async()=>{
   [summary,tracks]=await Promise.all([request('/api/library'),getAll()]);
   if(!root.isConnected)return;
   const cat=q('[data-list]');if(cat){const old=cat.value;cat.innerHTML='<option value="">Toutes les catégories</option>'+category();cat.value=old;}
   desk.setCatalogMode(summary.catalogMode||'full',summary.fullCount,summary.customCount);
   draw();options.invalidate?.();
   try{const a=await request(endpoints.mp3+'?action=library-status');quality=new Map((a.quality||[]).map(t=>[t.id,t]));lyrics=new Map((a.lyrics||[]).map(t=>[t.localId,t]));if(root.isConnected)draw();}catch{/* metadata remains visible */}
  })().finally(()=>refreshing=null);return refreshing;
 }
 function modal(title,markup,{wide=false,parent=q('.mdesk')}={}){
  const d=document.createElement('dialog');d.className='music-drop ms-window'+(wide?' ms-wide':'');d.dataset.window=title;
  d.innerHTML='<header><h2>'+e(title)+'</h2>'+btn('×','close','aria-label="Fermer"')+'</header><div class="ms-body">'+markup+'</div><p role="status" data-notice></p>';
  parent.append(d);d.showModal();
  d.addEventListener('close',()=>d.remove(),{once:true});
  q('[data-command=close]',d).onclick=()=>d.close();
  return d;
 }
 const message=(d,text)=>{if(d.isConnected)q('[data-notice]',d).textContent=text;};
 function bind(d,action,fn){
  const b=q('[data-command="'+action+'"]',d);if(!b)return;
  b.onclick=async()=>{if(d.dataset.busy)return;d.dataset.busy='1';b.disabled=true;const close=q('[data-command=close]',d);close.disabled=true;d.oncancel=ev=>ev.preventDefault();
   try{await fn(b);}catch(err){message(d,err.message||'Action impossible.');}finally{delete d.dataset.busy;b.disabled=false;close.disabled=false;d.oncancel=null;}};
 }
 async function remove(ids){
  if(!ids.length||!confirm('Retirer '+ids.length+' titre(s) du catalogue ? Les MP3, paroles et corrections sont conservés. Réintégration possible.'))return false;
  await request('/api/library/tracks','PATCH',{ids,excluded:true});ids.forEach(id=>selection.delete(id));await refresh();notify(ids.length+' titre(s) retiré(s).');return true;
 }
 async function enqueue(ids,label,kind='verify',authorized=false){
  ids=[...new Set(ids)];if(!ids.length)throw Error('Aucun titre dans la sélection.');
  const fields=['analysis','lyrics','relations'].includes(kind)?[]:verifyFields.filter(f=>f!=='mp3');
  const before=new Set(queueState?.tasks?.map(t=>t.id)||[]);
  const result=await post(endpoints.queue,{action:'enqueue-library',scope:'selection',ids,fields,retry:kind==='retry',relations:kind==='relations'||kind==='complete'||kind==='verify',analysis:kind==='analysis'||kind==='complete'?'auto':null,duplicates:kind==='complete',lyrics:kind==='lyrics',lyricsAuthorized:authorized,immediate:ids.length===1,label});
  const fresh=result.tasks.filter(t=>!before.has(t.id)&&t.libraryBatch);
  if(fresh.length)focused=new Set(fresh.map(t=>t.id));queueState=result;
  notify(result.enqueueResult?.added===0?'Ces titres sont déjà planifiés.':ids.length+' titre(s) envoyé(s) à la vérification.');
  renderQueue(result);return result;
 }
 function complete(scope,list,id){
  const chosen=scope==='selection'?tracks.filter(t=>selection.has(t.id)):scope==='single'?tracks.filter(t=>t.id===id):desk.filtered();
  const ids=chosen.map(t=>t.id),label=scope==='single'?chosen[0]?.title:'Sélection · '+ids.length+' titres';
  const local=chosen.filter(t=>t.localFile).length,linked=chosen.filter(t=>quality.get(t.id)?.excerpt??t.excerpt).length;
  const checked=chosen.filter(t=>!t.localFile&&quality.get(t.id)?.excerpt&&quality.get(t.id)?.audioStatus==='verified').length;
  const stats='<p>'+local+' MP3 locaux · '+linked+' extraits référencés · '+checked+' extraits contrôlés hors MP3 · '+chosen.filter(t=>!t.isrc).length+' sans ISRC</p>';
  const d=modal('Vérifier et compléter',stats+'<p><strong>'+ids.length+' titre(s)</strong> dans le périmètre.</p><p>Recherche des informations manquantes · identité, album, année, genres, ISRC, catégories, pochette, affiche si œuvre identifiée et extrait. MP3 et paroles facultatifs. Les corrections validées restent protégées.</p><label>Traitement <select data-kind><option value="verify">Vérifications</option><option value="retry">Relancer les échecs et les cas à vérifier</option><option value="relations">Originales et reprises · MusicBrainz</option><option value="complete">Vérifications + reprises + analyse MP3</option><option value="analysis">Analyse MP3</option><option value="lyrics">Paroles</option></select></label><label><input type="checkbox" data-rights> Je suis autorisé à rechercher les paroles.</label>'+btn('Lancer','launch','class="gold"'));
  bind(d,'launch',async()=>{const kind=q('[data-kind]',d).value,rights=q('[data-rights]',d).checked;if(kind==='lyrics'&&!rights)throw Error('Confirme les droits sur les paroles.');await enqueue(ids,label,kind,rights);d.close();});
 }
 function renderQueue(data){
  if(!root.isConnected)return;const node=q('[data-library-queue]');if(!node)return;
  const active=data.tasks.filter(t=>['queued','running','paused','error'].includes(t.status));
  const recent=data.tasks.filter(t=>['done','cancelled'].includes(t.status)).slice(0,15);
  const current=data.tasks.find(t=>focused.has(t.id)&&['verify','relations'].includes(t.kind)&&!['done','cancelled'].includes(t.status))||active.find(t=>t.kind==='verify'&&!t.parked)||recent.find(t=>t.kind==='verify'&&!t.parked);
  const progress=t=>t.kind==='relations'?(t.cursor||0)+' / '+t.scopeCount+' titres · '+(t.found||0)+' avec propositions':t.job?(t.job.scopeCount&&t.job.scopeCount!==t.job.queueLength?t.job.scopeCount+' demandés · ':'')+(t.job.cursor??0)+'/'+(t.job.queueLength??0)+(t.job.deferredCount?' passages · ':' titres · ')+t.job.processed+'/'+t.job.total+' contrôles':t.scopeCount?t.scopeCount+' titres':'Préparation';
  const state={queued:'En attente',running:'En cours',paused:'En pause',done:'Terminé',cancelled:'Arrêté',error:'Erreur'};
  const fieldLabels={audio:'Extrait',mp3:'MP3',artwork:'Pochette',poster:'Affiche',identity:'Crédits',album:'Album',year:'Année',genre:'Genre',identifiers:'Identifiants',classification:'Classification'};
  const breakdown=t=>{
   const job=t.job;if(!job)return '';
   const title=job.currentTitle?(t.status==='paused'?'En pause · ':'Titre · ')+job.currentTitle:'';
   const current=(job.currentFields||[]).map(f=>fieldLabels[f]||f).join(', ');
   const lines=Object.entries(job.counts||{}).map(([field,x])=>'<li>'+e(fieldLabels[field]||field)+' · '+(x.verified||0)+' confirmés · '+(x.review||0)+' à vérifier · '+(x.missing||0)+' manquants · '+(x['temporary-error']||0)+' indisponibles temporairement</li>');
   return (title?'<p>'+e(title)+(current?' — '+e(current):'')+'</p>':'')+(lines.length?'<details data-queue-detail="fields-'+e(t.id)+'" '+(openDetails.has('fields-'+t.id)?'open':'')+'><summary>Résultats par information</summary><ul>'+lines.join('')+'</ul></details>':'');
  };
  const rowLabels={verified:'Confirmé',review:'À vérifier',missing:'Manquant','temporary-error':'Erreur temp.',skipped:'Ignoré'};
  const open=q('details.music-queue-panel',node)?.open;
  const openDetails=new Set(all('details[data-queue-detail][open]',node).map(d=>d.dataset.queueDetail));
  const activeFilters=new Map(all('details[data-queue-detail]',node).map(d=>[d.dataset.queueDetail,d.dataset.queueFilter||'all']));
  const renderResults=t=>{
   if(t.kind==='relations')return (t.matches||[]).map(row=>'<p>'+button(e(row.title+' — '+row.artist),'edit-music',row.id)+'</p>').join('');
   if(t.kind!=='verify'||!t.job)return '';
   const rows=Array.isArray(t.job.results)?t.job.results.slice().reverse():[];
   if(!rows.length)return t.job.cursor>0?'<small>Détail titre par titre disponible sur les nouvelles vérifications.</small>':'';
   const filter=activeFilters.get(t.id)||'all';
   const filtered=rows.filter(r=>filter==='all'||(filter==='missing'?['missing','temporary-error'].includes(r.status):r.status===filter));
   const counts={all:rows.length,missing:rows.filter(r=>['missing','temporary-error'].includes(r.status)).length,review:rows.filter(r=>r.status==='review').length,verified:rows.filter(r=>r.status==='verified').length};
   const fmt=list=>list.map(f=>fieldLabels[f]||f).join(', ');
   const reason=r=>Object.entries(r.details||{}).map(([f,d])=>(fieldLabels[f]||f)+' : '+d).join(' · ');
   return '<details data-queue-detail="'+e(t.id)+'" data-queue-filter="'+e(filter)+'" '+(openDetails.has(t.id)?'open':'')+'><summary>Détail des titres ('+rows.length+(t.job.queueLength>rows.length?' derniers':'')+')</summary><div class="row">'
    +['all','missing','review','verified'].map(k=>'<button type="button" class="btn '+(filter===k?'primary':'ghost')+'" data-library="queue-filter" value="'+e(t.id+'|'+k)+'">'+({all:'Tous',missing:'Manquants',review:'À vérifier',verified:'Confirmés'}[k])+' ('+counts[k]+')</button>').join('')
    +'</div><div class="music-queue-results">'
    +(filtered.map(r=>'<p><strong>'+e((r.artist?r.artist+' — ':'')+r.title)+'</strong> · '+e(rowLabels[r.status]||r.status)
     +(r.imported?.length?' · Confirmé : '+e(fmt(r.imported)):'')
     +(r.review?.length?' · À vérifier : '+e(fmt(r.review)):'')
     +(r.missing?.length?' · Manquant : '+e(fmt(r.missing)):'')
     +(reason(r)?'<br><small>'+e(reason(r))+'</small>':'')
     +' '+button('Ouvrir la fiche','edit-music',r.id)+'</p>').join('')||'<p><small>Aucun titre pour ce filtre.</small></p>')
    +'</div></details>';
  };
  node.innerHTML='<details class="music-queue-panel" '+(open?'open':'')+'><summary>Traitements · '+active.filter(t=>t.status==='running').length+' en cours · '+active.filter(t=>t.status==='queued').length+' en attente'+(current?' · '+e(current.libraryBatch?.label||'Vérifications')+' : '+e(progress(current)):'')+'</summary><div class="music-queue-content">'+(data.evening?'<p>Pause pendant la soirée.</p>':'')+(data.paused?button('Reprendre les traitements','queue-resume-all'):'')+button('Effacer l’historique terminé','queue-clear-history')+(active.length?button('Annuler les traitements en attente','queue-cancel-pending'):'')+[...active,...recent].map(t=>'<article><div><strong>'+e(t.libraryBatch?.label||'Ancien traitement')+' · '+e(({verify:'Vérifications',relations:'Originales et reprises',analysis:'Analyse MP3',duplicates:'Doublons',lyrics:'Paroles'})[t.kind]||t.kind)+'</strong><span>'+e(state[t.status]||t.status)+'</span></div><small>'+e(progress(t))+'</small>'+(t.job?'<small>'+t.job.recovered+' confirmés · '+t.job.review+' à vérifier · '+t.job.failed+' échecs</small>':'')+(t.pauseReason||t.error?'<p>'+e(t.pauseReason||t.error)+(t.autoResumeAt?' · reprise '+e(new Date(t.autoResumeAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})):'')+'</p>':'')+(t.parked?'<small>Ancienne demande suspendue, aucun traitement automatique.</small>':'')+breakdown(t)+renderResults(t)+(['running','queued'].includes(t.status)?button('Pause','queue-pause',t.id):'')+(['paused','error'].includes(t.status)?button('Reprendre','queue-resume',t.id):'')+(!['done','cancelled'].includes(t.status)?button('Arrêter','queue-cancel',t.id):'')+button('Supprimer','queue-delete',t.id)+'</article>').join('')+'</div></details>';
 }
 async function pollQueue(){
  if(queueBusy||!root.isConnected)return;queueBusy=true;
  try{const data=await request(endpoints.queue+'?compact=1');queueState=data;renderQueue(data);const key=data.tasks.filter(t=>t.status==='done').map(t=>t.id).join();if(lastQueue!==null&&lastQueue!==key)void refresh().catch(err=>notify(err.message));lastQueue=key;}catch{if(!q('details',q('[data-library-queue]')))q('[data-library-queue]').textContent='Suivi indisponible';}finally{queueBusy=false;}
 }
 async function importPlaylist(){
  const d=modal('Importer une playlist Deezer','<label>Lien de la playlist publique <input data-link maxlength="250" placeholder="https://www.deezer.com/playlist/…"></label>'+btn('Importer','import','class="gold" disabled')+'<div data-result></div>');
  const report=(job)=>{const r=job.report||{};q('[data-result]',d).textContent=job.stage==='done'?(r.added||0)+' ajoutés · '+(r.existing||0)+' déjà présents · '+(r.duplicates||0)+' doublons · '+(r.conflicts||0)+' à vérifier':job.cursor+' / '+job.total+' titres analysés';};
  let saved=null;try{saved=(await post(endpoints.deezer,{action:'status'})).job;}catch(err){message(d,err.message);}q('[data-command=import]',d).disabled=false;
  if(saved?.stage==='enrich'){message(d,'Import précédent en attente. Clique sur Importer pour reprendre.');q('[data-link]',d).disabled=true;}
  bind(d,'import',async()=>{
   let job=saved?.stage==='enrich'?saved:await post(endpoints.deezer,{action:'prepare',id:q('[data-link]',d).value.trim()});
   if(job.stage==='preview'){
    const excluded=job.report.rows.filter(r=>['conflict','excluded'].includes(r.status)&&!r.resolveByIsrc).map(r=>r.providerId);
    if(!job.report.rows.some(r=>!excluded.includes(r.providerId))){message(d,'Aucun nouveau titre admissible.');return;}
    job=await post(endpoints.deezer,{action:job.report.rows.some(r=>r.needsDetails&&!excluded.includes(r.providerId))?'start':'commit-simple',jobId:job.id,skipped:[...new Set([...excluded,...(job.report.previouslySkipped||[])])]});
   }
   saved=job;report(job);
   while(job.stage==='enrich'&&d.isConnected){
    const next=await post(endpoints.deezer,{action:'step',jobId:job.id});job={...job,...next,report:next.report||job.report};saved=job;report(job);
    if(job.providerPause){message(d,'Deezer indisponible temporairement. Clique sur Importer pour reprendre l’import sauvegardé.');return;}
    if(job.stage==='enrich')await delay(200);
   }
   if(job.stage==='done'){
    await refresh();const added=(job.report.rows||[]).filter(r=>(['new','existing'].includes(r.status))&&r.id).map(r=>r.id);
    if(added.length)await enqueue(added,'Import Deezer · '+added.length+' titres');
    message(d,'Import terminé. '+(job.report.repaired||0)+' fiches réparées · '+(job.report.recoveredAudio||0)+' extraits référencés (lecture à contrôler) · '+(job.report.recoveredIsrc||0)+' ISRC récupérés.');saved=null;q('[data-link]',d).disabled=false;
   }
  });
 }
 function discover(){
  const d=modal('Rechercher sur Deezer','<div class="ms-inline"><input data-query aria-label="Titre ou artiste" placeholder="Titre, artiste ou lien Deezer"><select data-mode><option value="keyword">Titre ou artiste</option><option value="artist">Artiste</option><option value="title">Titre</option><option value="link">Lien Deezer</option></select>'+btn('Rechercher','search','class="gold"')+'</div><div data-result></div>'+btn('Ajouter les titres choisis','add'));
  bind(d,'search',async()=>{const result=await request('/api/library/discovery?'+new URLSearchParams({q:q('[data-query]',d).value.trim(),mode:q('[data-mode]',d).value,offset:'0'}));q('[data-result]',d).innerHTML=result.rows.map(r=>'<label class="ms-result"><input type="checkbox" value="'+e(r.providerId)+'" '+(!r.repairable&&['existing','excluded','conflict','duplicate'].includes(r.status)?'disabled':'')+'>'+e(r.title+' — '+r.artist)+' · '+e(r.status==='new'?'Nouveau':r.repairable?'Rechercher les infos manquantes':r.status==='existing'?'Déjà présent':r.status==='link'?'Compléter la fiche':r.status)+'</label>').join('')||'<p>Aucun résultat.</p>';});
  bind(d,'add',async()=>{const ids=all('[data-result] input:checked',d).map(x=>x.value),added=[];if(!ids.length)throw Error('Choisis au moins un titre.');for(let i=0;i<ids.length;i+=8){const r=await post('/api/library/discovery',{ids:ids.slice(i,i+8),playlists:[]});added.push(...r.results.filter(x=>['added','linked'].includes(x.status)).map(x=>x.id));}await refresh();if(added.length)await enqueue(added,'Ajout Deezer');message(d,added.length+' titre(s) ajouté(s) ou associé(s).');});
 }
 const input=(key,title,value='',type='text')=>'<label>'+title+'<input data-field="'+key+'" type="'+type+'" '+(type==='number'?'min="0" step="any"':'maxlength="240"')+' value="'+e(String(value??''))+'"></label>';
 const img=(url,cls='')=>url?'<img class="'+cls+'" src="'+e(url)+'" alt="">':'<div class="ms-empty '+cls+'">Aucun visuel</div>';
 async function openCard(id){
  if(activeCard?.open){activeCard.close();}
  const card=await request('/api/library/track-card?id='+enc(id)),t=card.track;
  const d=modal(t.title+' — '+t.artist,'',{wide:true});activeCard=d;
  const body=q('.ms-body',d);
  let current=card;
  const reload=async()=>{const fresh=await request('/api/library/track-card?id='+enc(id));current=fresh;renderCard(fresh);await refresh();};
  function renderCard(c){
   const t=c.track,manual=new Set(summary.manualMusicTags||[]),tags=summary.categories.flatMap(g=>g.playlists).filter(p=>manual.has(p.id));
   body.innerHTML='<div class="ms-card-main"><section class="ms-data"><h3>Informations</h3><div class="ms-fields">'+input('title','Titre',t.title)+input('artist','Artiste / groupe',t.artist)+input('year','Année originale',t.year,'number')+input('album','Album',t.album)+input('genreLabels','Genres (séparés par virgule)',(t.genreLabels||[]).join(', '))+input('isrc','ISRC',t.isrc)+'</div><details><summary>Catégories et playlists</summary><div class="ms-checks">'+tags.map(p=>'<label><input data-tag type="checkbox" value="'+e(p.id)+'" '+(t.playlists?.includes(p.id)?'checked':'')+'>'+e(p.name)+'</label>').join('')+(c.savedPlaylists||[]).filter(p=>!p.imported).map(p=>'<label><input data-member type="checkbox" value="'+e(p.id)+'" '+(p.member?'checked':'')+'>'+e(p.name)+'</label>').join('')+'</div></details><details><summary>Autres informations</summary><div class="ms-fields">'+input('releaseYear','Année de l’édition',t.releaseYear,'number')+input('recordingMbid','MusicBrainz',t.recordingMbid)+input('albumArtist','Artiste album',t.albumArtist)+input('versionType','Type de version',t.versionType)+input('introSeconds','Durée intro (secondes)',t.introSeconds,'number')+input('vocalStartSeconds','Début du chant (secondes)',t.vocalStartSeconds,'number')+input('concertName','Concert',t.concertName)+'</div></details></section><section class="ms-data"><h3>Visuels</h3><div class="ms-visuals"><div><strong>Pochette</strong>'+img(t.artwork)+btn('Changer la pochette','cover')+'</div><div><strong>Affiche</strong>'+img(t.workPoster||t.gameWorkPoster,'ms-poster')+btn('Changer l’affiche','poster')+'</div></div><div class="ms-fields">'+input('work','Film, série ou publicité (titre français)',t.work)+'<label>Type d’œuvre <select data-work-type><option value="">Aucune / non renseignée</option>'+[['films','Film'],['series','Série'],['ads','Publicité'],['tv','Émission'],['cartoons','Dessin animé'],['disney','Disney / Pixar'],['shows','Spectacle']].map(([key,label])=>'<option value="'+key+'" '+(t.playlists?.includes(key)?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div></section><section class="ms-data"><h3>Audio et karaoké</h3><p>'+(t.localFile?'MP3 associé':preview(t)?'Extrait disponible':'Extrait manquant')+'</p>'+(preview(t)?'<audio controls preload="none" src="'+e(preview(t).url)+'"></audio>':'')+btn('Associer un MP3','mp3',''+(t.localFile?'disabled':''))+btn('Paroles / Karaoké','lyrics',c.localId?'':'disabled')+btn('Analyser le MP3','analyze',c.localId?'':'disabled')+'<p>'+e(c.karaoke?.status||'MP3 manquant')+'</p>'+btn('Associer un lien Deezer','audio-link')+'</section></div><div class="ms-actions">'+btn('Supprimer la chanson','delete')+btn('Original et reprises','covers')+btn('Historique / résultats','history')+btn('Vérifier et compléter','verify')+btn('Enregistrer','save','class="gold"')+'</div><div data-card-results></div>';
   if(t.screenCandidate){
    const proposal=document.createElement('p');proposal.className='ms-help';
    proposal.innerHTML='Bande originale détectée : <strong>'+e(t.screenCandidate.title)+'</strong>'+ (t.screenCandidate.year?' ('+e(String(t.screenCandidate.year))+')':'')+' · '+btn('Proposer dans la fiche','use-screen-candidate');
    const field=q('[data-field=work]',d);field.closest('label').parentElement.before(proposal);
    bind(d,'use-screen-candidate',()=>{field.value=t.screenCandidate.title;if(t.screenCandidate.tag)q('[data-work-type]',d).value=t.screenCandidate.tag;field.focus();message(d,'Vérifie le titre français et le type, puis enregistre.');});
   }
   const oldType=q('[data-work-type]',d).value;
   const val=(key,raw)=>key==='year'?Number(raw||0):key==='genreLabels'?raw.split(',').map(x=>x.trim()).filter(Boolean):['releaseYear','introSeconds','vocalStartSeconds'].includes(key)?raw===''?null:Number(raw):raw===''?null:raw;
   async function save(){
    const changes={};
    for(const f of all('[data-field]',d)){
     const key=f.dataset.field,value=val(key,f.value.trim()),prior=key==='year'?Number(t.year||0):key==='genreLabels'?t.genreLabels||[]:t[key]??null;
     if(JSON.stringify(value)!==JSON.stringify(prior))changes[key]=value;
    }
    const selected=all('[data-tag]:checked',d).map(x=>x.value),old=(t.playlists||[]).filter(x=>manual.has(x));
    if(selected.length!==old.length||selected.some(x=>!old.includes(x)))changes.tags=selected;
    const membership={};for(const el of all('[data-member]',d))if(el.checked!==Boolean(c.savedPlaylists.find(p=>p.id===el.value)?.member))membership[el.value]=el.checked;
    if(Object.keys(membership).length)changes.playlistMembership=membership;
    const type=q('[data-work-type]',d).value;
    if(type!==oldType)changes.screenTags=type?[type]:[];
    if(Object.hasOwn(changes,'work')&&changes.work===null)changes.work='';
    if(!Object.keys(changes).length)return;
    await request(endpoints.correction,'PATCH',{id,revision:c.revision,action:'save',changes});current=await request('/api/library/track-card?id='+enc(id));await refresh();
   }
   bind(d,'save',async()=>{await save();renderCard(current);message(d,'Fiche enregistrée.');});
   bind(d,'cover',async()=>{await save();await imageWindow('cover',current,reload,d);});
   bind(d,'poster',async()=>{await save();await imageWindow('poster',current,reload,d);});
   bind(d,'mp3',async()=>{await save();await attachMp3(current,reload,d);});
   bind(d,'lyrics',async()=>{await save();await karaokeEditor(current.localId,current.track.title,reload,d);});
   bind(d,'analyze',async()=>{await enqueue([id],t.title,'analysis');message(d,'Analyse MP3 planifiée.');});
   bind(d,'verify',async()=>{await save();await enqueue([id],t.title);message(d,'Vérification de ce titre demandée.');});
   bind(d,'delete',async()=>{if(await remove([id]))d.close();});
   bind(d,'covers',async()=>{
    await save();
    const panel=q('[data-card-results]',d);
    panel.textContent='Recherche des originaux et reprises…';
    const fresh=async()=>{current=await request('/api/library/track-card?id='+enc(id));await refresh();};
    const show=result=>{
     const confirmed=(current.versionTracks||[]).filter(v=>['Original validé','Reprise validée'].includes(v.relation));
     const known=new Set(confirmed.map(v=>v.id));
     const versions=(result?.versions||[]).filter(v=>v.kind===(result.sourceIsCover?'related':'cover')&&!known.has(v.candidateId||pairKey(v))&&!confirmed.some(c=>pairKey(c)===pairKey(v)));
     const label=result?.sourceIsCover?'Original possible':'Reprise possible';
     panel.innerHTML='<h3>Original et reprises</h3>'+btn('Relancer la recherche','retry-covers')+
      confirmed.map((v,i)=>'<div class="ms-result"><strong>'+e(v.relation+' · '+v.title+' — '+v.artist)+'</strong>'+btn('Ouvrir la fiche','open-associated-'+i)+btn('Dissocier','remove-associated-'+i)+'</div>').join('')+
      versions.map((v,i)=>'<div class="ms-result">'+e(label+' · '+v.title+' — '+v.artist)+(v.candidateId||v.recordingId&&tracks.some(x=>x.id!==id&&x.id===pairKey(v))?btn('Valider la paire','pair-'+i):btn('Chercher dans Deezer','find-'+i))+'</div>').join('')+
      (!confirmed.length&&!versions.length?'<p>'+(result?.status==='ambiguous'?'Plusieurs correspondances possibles.':'Aucune paire identifiable pour le moment.')+'</p>':'');
     bind(d,'retry-covers',async()=>{const r=await post('/api/library/assistant',{action:'relations',id});await fresh();show(r.result);});
     confirmed.forEach((v,i)=>{
      bind(d,'open-associated-'+i,()=>openCard(v.id));
      bind(d,'remove-associated-'+i,async()=>{if(!confirm('Dissocier ces deux fiches ?'))return;await post('/api/library/assistant',{action:'remove-cover',id:v.relation==='Reprise validée'?v.id:id});await fresh();show(result);});
     });
     versions.forEach((v,i)=>bind(d,'find-'+i,()=>{discover();const input=q('[data-query]',all('dialog').at(-1));if(input){input.value=(v.title+' '+v.artist).slice(0,180);input.focus();}}));
     versions.forEach((v,i)=>bind(d,'pair-'+i,async()=>{
      const other=v.title+' — '+v.artist,here=t.title+' — '+t.artist;
      if(!confirm('Original : '+(result.sourceIsCover?other:here)+'\nReprise : '+(result.sourceIsCover?here:other)+'\nConfirmer cette paire ?'))return;
      await post('/api/library/assistant',v.candidateId?{action:'confirm-curated-cover',id,otherId:v.candidateId}:{action:'confirm-cover',id,recordingId:v.recordingId});
      await fresh();show(result);message(d,'Paire validée.');
     }));
     panel.scrollIntoView({block:'nearest'});
    };
    const cached=await request('/api/library/relations?id='+enc(id));
    if(cached.result||cached.confirmedCover||current.versionTracks?.some(v=>v.relation==='Reprise validée'))show(cached.result);
    else{const r=await post('/api/library/assistant',{action:'relations',id});await fresh();show(r.result);}
   });
   bind(d,'history',async()=>{const data=await request('/api/library/verifications?id='+enc(id));q('[data-card-results]',d).innerHTML='<h3>Résultats de vérification</h3>'+Object.entries(data.records||{}).map(([field,row])=>'<p><strong>'+e(labels[field]||field)+'</strong> · '+e(states[row.status]||row.status)+' · '+e(row.source||'')+' '+e(row.detail||'')+(row.value!=null?' · Proposition : '+e(Array.isArray(row.value)?row.value.join(', '):typeof row.value==='object'?JSON.stringify(row.value):String(row.value)):'')+(row.providerId?' · Deezer : '+e(String(row.providerId)):'')+'</p>').join('')+'<h3>Corrections</h3>'+((current.history||[]).slice(0,12).map(h=>'<p>'+e(h.action||h.source||'Correction')+' · '+e(h.created||h.date||'')+'</p>').join('')||'<p>Aucune correction enregistrée.</p>');});
   bind(d,'audio-link',async()=>{await save();await deezerLink(current,reload,d);});
  }
  renderCard(card);
 }
 async function imageWindow(kind,card,reload,parent){
  const t=card.track,poster=kind==='poster';
  const d=modal(poster?'Affiche de l’œuvre':'Pochette musicale','<div class="ms-image-preview">'+img(poster?t.workPoster:t.artwork,poster?'ms-poster':'')+'</div>'+(poster?'<label>Titre français de l’œuvre <input data-work maxlength="180" value="'+e(t.work||'')+'"></label><label>Type <select data-type>'+[['film','Film'],['series','Série'],['ads','Publicité'],['tv','Émission'],['cartoon','Dessin animé'],['disney','Disney / Pixar']].map(([v,n])=>'<option value="'+v+'" '+(t.playlists?.includes(v==='film'?'films':v==='cartoon'?'cartoons':v)?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'')+'<label>Depuis mon ordinateur <input type="file" accept="image/jpeg,image/png,image/webp" data-file></label><label>Lien direct HTTPS <input type="url" data-url placeholder="https://…"></label>'+btn('Prévisualiser','preview')+btn('Recadrer','crop')+btn('Enregistrer le visuel','save','class="gold" disabled'),{parent});
  let draft=null;
  bind(d,'preview',async()=>{const f=q('[data-file]',d).files[0],url=q('[data-url]',d).value.trim();if(f&&(!f.size||f.size>8*1024**2))throw Error('Image de 8 Mo maximum.');draft=f?await post(endpoints.resources,{action:'upload',bytes:await readBase64(f)}):await post(endpoints.resources,{action:'url',url});q('.ms-image-preview',d).innerHTML=img(draft.image,poster?'ms-poster':'');q('[data-command=save]',d).disabled=false;message(d,'Image prête à enregistrer.');});
  bind(d,'crop',async()=>{if(!draft)throw Error('Prévisualise d’abord une image.');const image=new Image();image.src=draft.image;await image.decode();const div=q('.ms-image-preview',d);div.innerHTML='<canvas width="500" height="'+(poster?750:500)+'"></canvas><label>Zoom <input type="range" min="0" max="100" value="0"></label><label>Horizontal <input type="range" min="0" max="100" value="50"></label><label>Vertical <input type="range" min="0" max="100" value="50"></label>';const canvas=q('canvas',div),ctx=canvas.getContext('2d');const draw=()=>{const [z,x,y]=all('input',div).map(el=>Number(el.value)/100);const scale=Math.max(canvas.width/image.width,canvas.height/image.height)*(1+z*2);ctx.drawImage(image,(canvas.width-image.width*scale)*x,(canvas.height-image.height*scale)*y,image.width*scale,image.height*scale);};div.oninput=draw;draw();});
  bind(d,'save',async()=>{
   if(!draft)throw Error('Prévisualise un visuel.');
   const canvas=q('canvas',d);if(canvas)draft=await post(endpoints.resources,{action:'upload',bytes:canvas.toDataURL('image/jpeg',.9).split(',')[1]});
   if(!poster)await post(endpoints.resources,{action:'track-image',id:t.id,revision:card.revision,image:draft.image,source:draft.source});
   else{
    const title=q('[data-work]',d).value.trim(),type=q('[data-type]',d).value;if(!title)throw Error('Renseigne le titre français de l’œuvre.');
    let view=await request(endpoints.resources);let row=view.records.find(r=>r.kind==='work'&&(t.workResourceIds||[]).includes(r.id)&&((r.frenchTitle||r.title).toLowerCase()===title.toLowerCase()));
    if(!row){const matches=view.records.filter(r=>r.kind==='work'&&r.type===type&&(r.frenchTitle||r.title).toLowerCase()===title.toLowerCase());if(matches.length===1)row=matches[0];}
    if(row&&row.tracks?.length>1&&!confirm('Cette affiche est partagée avec '+row.tracks.length+' chansons. Remplacer pour cette œuvre ?'))return;
    if(!row){const create=await post(endpoints.resources,{action:'save',kind:'work',title,frenchTitle:title,type,revision:view.revision});view=await request(endpoints.resources);row=view.records.find(r=>r.id===create.id);}
    if(!row)throw Error('Œuvre introuvable.');
    await post(endpoints.resources,{action:'image',kind:'work',id:row.id,revision:view.revision,image:draft.image,source:draft.source});view=await request(endpoints.resources);
    await post(endpoints.resources,{action:'link',kind:'work',trackId:t.id,ids:[...new Set([...(t.workResourceIds||[]),row.id])],primaryWork:row.id,revision:view.revision});
    const fresh=await request('/api/library/track-card?id='+enc(t.id));
    const tag=({film:'films',cartoon:'cartoons'})[type]||type;
    await request(endpoints.correction,'PATCH',{id:t.id,action:'save',revision:fresh.revision,changes:{work:title,screenTags:[...new Set([...(t.playlists||[]).filter(p=>screenTags.includes(p)),tag])]}});
   }
   d.close();await reload();
  });
 }
 async function attachMp3(card,reload,parent){
  const d=modal('Associer un MP3','<p>Choisis un MP3, WAV ou FLAC autorisé de 23 Mo maximum. Les WAV et FLAC sont convertis en MP3 local avec FFmpeg. Le fichier original reste intact.</p><input type="file" accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac" data-file><label><input type="checkbox" data-karaoke> Préparer aussi le karaoké</label><label><input type="checkbox" data-rights> Autorisation d’utiliser les paroles</label><label>Code du serveur (si demandé) <input data-code type="password" autocomplete="off"></label>'+btn('Importer','import','class="gold"'),{parent});
  bind(d,'import',async()=>{const file=q('[data-file]',d).files[0];if(!file||!file.size||file.size>23*1024**2||!/\.(mp3|wav|flac)$/i.test(file.name))throw Error('Choisis un MP3, WAV ou FLAC de 23 Mo maximum.');
   const karaoke=q('[data-karaoke]',d).checked;if(karaoke&&!q('[data-rights]',d).checked)throw Error('Confirme les droits sur les paroles.');
   if(!confirm('Associer ce fichier à '+card.track.title+' ?'))return;
   const r=await post(endpoints.mp3,{action:'upload-track',bytes:await readBase64(file),format:file.name.split('.').pop().toLowerCase(),targetId:card.track.id,revision:card.revision,code:q('[data-code]',d).value});
   d.close();await reload();if(karaoke)await enqueue([card.track.id],card.track.title,'lyrics',true);else await enqueue([card.track.id],card.track.title,'analysis');
  });
 }
 async function deezerLink(card,reload,parent){
  const fieldNames={title:'Titre',artist:'Artiste',album:'Album',albumArtist:'Artiste album',originalYear:'Année originale (MusicBrainz)',releaseYear:'Année de l’édition',releaseDate:'Date de sortie',releaseType:'Type d’édition',isrc:'ISRC',durationSeconds:'Durée (s)',genreLabels:'Genres',versionType:'Version',artwork:'Pochette',deezerAssociation:'Lien audio Deezer'};
  const fmt=v=>v==null||v===''?'—':Array.isArray(v)?v.join(', '):String(v);
  const d=modal('Associer un lien Deezer','<label>Lien Deezer du titre <input data-link maxlength="500"></label>'+btn('Rechercher','search')+'<div data-result></div><label><input type="checkbox" data-mb-verify checked> Lancer ensuite la vérification MusicBrainz pour compléter les autres champs</label>'+btn('Valider la sélection','save','class="gold" disabled'),{parent,wide:true});let proposal=null;
  bind(d,'search',async()=>{
   proposal=await post('/api/library/deezer-enrichment',{id:card.track.id,action:'inspect',link:q('[data-link]',d).value});
   const box=q('[data-result]',d);
   if(!proposal?.hit){box.textContent=proposal?.error||'Aucune correspondance';q('[data-command=save]',d).disabled=true;return;}
   const warnings=(proposal.warnings||[]).length?'<p><strong>Attention :</strong> '+e(proposal.warnings.join(' · '))+'</p>':'';
   const rows=(proposal.fields||[]).filter(r=>r.selectable&&r.changed).map(r=>'<label class="ms-result"><input type="checkbox" data-dz-field value="'+e(r.field)+'" '+(r.selected?'checked':'')+'> <strong>'+e(fieldNames[r.field]||r.field)+'</strong> : '+e(fmt(r.current))+' → '+e(fmt(r.found))+(r.protected?' (protégé)':'')+'</label>').join('');
   box.innerHTML='<p><strong>'+e([proposal.hit.title,proposal.hit.artist,proposal.hit.album].filter(Boolean).join(' · '))+'</strong></p>'+warnings+(rows||'<p>Aucun champ nouveau à appliquer : tu peux lancer la vérification MusicBrainz.</p>');
   q('[data-command=save]',d).disabled=!proposal.token;
   message(d,rows?'Vérifie les champs cochés avant validation.':'Fiche déjà alignée sur ce lien Deezer.');
  });
  bind(d,'save',async()=>{
   if(!proposal?.token)return;
   const selected=all('[data-dz-field]:checked',d).map(el=>el.value);
   const verifyMB=q('[data-mb-verify]',d).checked;
   if(!selected.length&&!verifyMB){message(d,'Coche au moins un champ ou la vérification MusicBrainz.');return;}
   if(selected.length){
    if(!confirm('Appliquer les '+selected.length+' champ(s) cochés depuis Deezer / MusicBrainz ?'))return;
    const saved=await post('/api/library/deezer-enrichment',{id:card.track.id,action:'apply',link:q('[data-link]',d).value,token:proposal.token,revision:proposal.revision,selected,confirmed:true});
    if(saved?.error)throw Error(saved.error);
   }
   d.close();await reload();
   if(verifyMB)await enqueue([card.track.id],card.track.title);
  });
 }
 async function karaokeEditor(id,title,reload,parent=q('.mdesk')){
  if(!id)throw Error('Associe d’abord un MP3.');
  const d=modal('Karaoké · '+title,'<p>Chargement…</p>',{wide:true,parent});let data=await request(endpoints.karaoke+'?localId='+enc(id)),lines=data.lines||[];
  const render=()=>{
   q('.ms-body',d).innerHTML='<p>'+e(data.status||'Paroles')+'</p>'+(data.url?'<audio data-audio controls preload="none" src="'+e(data.url)+'"></audio>':'')+'<label><input type="checkbox" data-rights> Je suis autorisé à utiliser ces paroles.</label><div class="ms-inline">'+btn('Rechercher les paroles','lookup')+'<label>Importer LRC, SRT ou texte <input type="file" data-file accept=".lrc,.srt,.txt"></label></div><label>Durée (secondes) <input data-duration type="number" step=".1" value="'+e(String(data.duration||''))+'"></label><textarea data-text rows="6" placeholder="Colle tes paroles autorisées ou un fichier LRC"></textarea>'+btn('Préparer les lignes','parse')+'<div data-lines></div>'+btn('Enregistrer le brouillon','draft')+btn('Valider le karaoké','save','class="gold"');
   const draw=()=>{q('[data-lines]',d).innerHTML=lines.map((l,i)=>'<div class="ms-lyric"><input type="number" min="0" step=".01" placeholder="Début" value="'+e(String(l.start??''))+'" data-time="'+i+'"><input data-word="'+i+'" maxlength="500" value="'+e(l.text)+'"><button type="button" data-stamp="'+i+'">Repère</button></div>').join('');for(const b of all('[data-stamp]',d))b.onclick=()=>{const audio=q('[data-audio]',d);if(audio)q('[data-time="'+b.dataset.stamp+'"]',d).value=audio.currentTime.toFixed(2);};};draw();
   q('[data-file]',d).onchange=async ev=>{try{const file=ev.target.files[0];if(!file)return;const ext=file.name.split('.').pop().toLowerCase();lines=parseLyrics(await file.text(),ext==='txt'?'text':ext);draw();}catch(err){message(d,err.message);}};
   bind(d,'parse',async()=>{const raw=q('[data-text]',d).value;lines=parseLyrics(raw,/\[\d+:\d+/.test(raw)?'lrc':'text');draw();});
   const rights=()=>{if(!q('[data-rights]',d).checked)throw Error('Confirme les droits sur les paroles.');};
   bind(d,'lookup',async()=>{rights();const found=await post(endpoints.karaoke,{localId:id,action:'lookup',authorized:true});if(!found.found){message(d,'Paroles non trouvées. Tu peux importer un fichier.');return;}if(lines.length&&!confirm('Remplacer le brouillon affiché ?'))return;lines=found.lines;data.duration=found.duration||data.duration;q('[data-duration]',d).value=data.duration;draw();message(d,'Paroles proposées : vérifie la synchronisation.');});
   const save=async validated=>{rights();const next=all('[data-word]',d).map((el,i)=>{const start=q('[data-time="'+i+'"]',d).value;const old=lines[i];return {...old,start:start===''?null:Number(start),text:el.value,...(Number(start)!==old.start||el.value!==old.text?{words:[],end:null}:{})};});if(validated&&next.some(l=>l.start===null))throw Error('Tous les repères doivent être renseignés.');const replaceValidated=Boolean(data.validated);if(replaceValidated&&!confirm('Remplacer les paroles et la synchronisation déjà validées ?'))return;data=await post(endpoints.karaoke,{localId:id,authorized:true,lines:next,duration:Number(q('[data-duration]',d).value),markers:data.markers||[],source:'Correction manuelle',validated,replaceValidated});lines=data.lines||next;render();message(d,'Paroles enregistrées.');await refresh();};
   bind(d,'draft',()=>save(false));bind(d,'save',()=>save(true));
  };render();
 }
 function playlistsWindow(){
  const d=modal('Mes playlists','<label>Nom <input data-name maxlength="80"></label><label>Type <select data-type><option value="classic">Playlist classique</option><option value="smart">Playlist automatique par catégorie</option></select></label><label>Catégorie automatique <select data-category>'+category()+'</select></label>'+btn('Créer','create','class="gold"')+'<div data-list></div>');
  const render=()=>{q('[data-list]',d).innerHTML=[...playlistList(),...(summary.categories.find(g=>g.id==='custom')?.playlists.filter(p=>p.kind!=='classic'&&!p.imported)||[]),...(summary.deezerSources||[]).map(s=>({id:s.playlistId,name:s.name,imported:true,source:s.sourceId}))].map(p=>'<div class="ms-result"><strong>'+e(p.name)+'</strong><button type="button" data-open-list="'+e(p.id)+'">Afficher</button>'+(!p.imported?'<button type="button" data-rename-list="'+e(p.id)+'">Renommer</button><button type="button" data-remove-list="'+e(p.id)+'">Retirer la sélection</button><button type="button" data-delete-list="'+e(p.id)+'">Supprimer</button>':'<button type="button" data-rename-source="'+e(p.source)+'">Renommer</button>')+'</div>').join('')||'<p>Aucune playlist personnelle.</p>';};
  render();
  bind(d,'create',async()=>{const name=q('[data-name]',d).value.trim(),type=q('[data-type]',d).value;if(!name)throw Error('Renseigne un nom.');const data=type==='classic'?{action:'classic',name}:{action:'save',name,rules:{groups:[[{field:'tag',op:'eq',value:q('[data-category]',d).value}]]}};await post(endpoints.smart,data);await refresh();render();message(d,'Playlist créée. Sélectionne des chansons pour les ajouter.');});
  q('[data-list]',d).onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;try{if(b.dataset.openList){const cat=q('[data-list]');cat.value=b.dataset.openList;cat.dispatchEvent(new Event('change'));d.close();return;}if(b.dataset.deleteList&&confirm('Supprimer cette playlist sans supprimer les chansons ?'))await post(endpoints.smart,{action:'delete',id:b.dataset.deleteList});else if(b.dataset.renameList){const name=prompt('Nouveau nom');if(name)await post(endpoints.smart,{action:'rename',id:b.dataset.renameList,name});}else if(b.dataset.removeList){const ids=[...selection];if(!ids.length)throw Error('Sélectionne les chansons à retirer de cette playlist.');if(confirm('Retirer les '+ids.length+' titres de cette playlist ?'))for(let i=0;i<ids.length;i+=100)await post(endpoints.smart,{action:'remove',id:b.dataset.removeList,tracks:ids.slice(i,i+100)});}else if(b.dataset.renameSource){const name=prompt('Nouveau nom');if(name)await post(endpoints.deezer,{action:'rename',id:b.dataset.renameSource,name});}await refresh();render();}catch(err){message(d,err.message);}};
 }
 function catalogWindow(){
  const d=modal('Catalogue · import / export','<label>Périmètre <select data-scope><option value="all">Tous les titres</option><option value="review">À vérifier</option><option value="media">Visuels / extraits manquants</option><option value="new">Nouveaux titres</option></select></label>'+btn('Exporter le JSON','export','class="gold"')+'<hr><label>Importer les propositions de l’IA <input type="file" accept=".json,application/json" multiple data-file></label>'+btn('Vérifier le fichier','inspect')+'<div data-report></div>'+btn('Appliquer la sélection','apply','class="gold" disabled')+btn('Annuler le dernier lot','undo'),{wide:true});let batches=[];
  bind(d,'export',async()=>{const result=await request(endpoints.catalog+'?scope='+enc(q('[data-scope]',d).value)+'&offset=0&limit=0');const url=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='declic-catalogue.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);message(d,'Catalogue exporté.');});
  const report=q('[data-report]',d),choose=q('[data-file]',d),apply=q('[data-command=apply]',d);
  const reset=()=>{batches=[];report.replaceChildren();apply.disabled=true;};
  choose.onchange=reset;
  bind(d,'inspect',async()=>{
   reset();const files=[...choose.files];
   if(!files.length||files.reduce((n,f)=>n+f.size,0)>32*1024**2)throw Error('Choisis un ou plusieurs JSON, 32 Mo maximum au total.');
   choose.disabled=true;
   try{
    const pending=studioImportBatches(await Promise.all(files.map(async f=>JSON.parse(await f.text()))));
    let ready=0,total=0;
    const output=document.createDocumentFragment();
    for(const [index,bundle] of pending.entries()){
     message(d,'Vérification du lot '+(index+1)+' / '+pending.length+' · '+total+' fiches contrôlées');
     const r=await post(endpoints.catalog,{action:'inspect',bundle,allowManual:false});
     const section=document.createElement('details');
     section.open=pending.length===1;
     const valid=r.rows.filter(x=>x.status==='ready').length;
     total+=r.rows.length;ready+=valid;
     section.innerHTML='<summary>Lot '+(index+1)+' · '+valid+' / '+r.rows.length+' applicables</summary>'+r.rows.map((x,i)=>'<label class="ms-result">'+(x.status==='ready'?'<input type="checkbox" value="'+e(x.id)+'">':'')+'<span>'+e(x.title+' — '+x.artist)+' · '+e(x.status==='ready'?'Prêt':'Écarté')+'<small>'+e(x.reason||'')+' '+e(JSON.stringify(bundle.corrections[i]?.changes||{}))+'</small></span></label>').join('');
     output.append(section);
    }
    const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Tout sélectionner / désélectionner';
    toggle.onclick=()=>{const boxes=all('input:not(:disabled)',report),check=boxes.some(b=>!b.checked);for(const b of boxes)b.checked=check;};
    if(ready)report.append(toggle);
    report.append(output);batches=pending;apply.disabled=!ready;
    message(d,ready+' propositions valides sur '+total+'. Sélectionne les corrections à appliquer.');
   }finally{choose.disabled=false;}
  });
  bind(d,'apply',async()=>{
   const boxes=all('input:checked:not(:disabled)',report),ids=new Set(boxes.map(b=>b.value));
   if(!ids.size)throw Error('Choisis les propositions à appliquer.');
   const pending=batches.filter(b=>b.corrections.some(c=>ids.has(c.id)));
   if(!confirm('Appliquer '+ids.size+' corrections en '+pending.length+' lot(s) ? Chaque lot enregistré peut être annulé séparément, du dernier au premier.'))return;
   choose.disabled=true;let done=0;
   try{
    for(const [index,bundle] of pending.entries()){
     const selected=bundle.corrections.filter(c=>ids.has(c.id)).map(c=>c.id);
     message(d,'Enregistrement du lot '+(index+1)+' / '+pending.length+' · '+done+' fiches enregistrées');
     const result=await post(endpoints.catalog,{action:'apply',bundle,selected,allowManual:false});
     if(result.applied!==selected.length)throw Error('Réponse incomplète du serveur.');
     done+=result.applied;
     const saved=new Set(selected);
     for(const b of boxes)if(saved.has(b.value)){b.checked=false;b.disabled=true;b.closest('label').append(' · Enregistré');}
    }
    message(d,done+' corrections enregistrées.');
   }catch(err){message(d,done+' corrections confirmées avant interruption. Vérifie à nouveau les fichiers avant de reprendre. '+err.message);}
   finally{choose.disabled=false;await refresh();}
  });
  bind(d,'undo',async()=>{if(confirm('Annuler le dernier lot IA ?')){await post(endpoints.catalog,{action:'undo'});reset();await refresh();message(d,'Import annulé.');}});
 }
 function pickTracks(kind){
  const karaoke=kind==='karaoke',d=modal(karaoke?'Karaoké':'Visuels de la bibliothèque','<input data-find placeholder="Rechercher un titre ou un artiste"><div data-list></div>',{wide:true});
  if(karaoke){
   q('[data-find]',d).insertAdjacentHTML('afterend','<select data-preparation aria-label="Préparation karaoké"><option value="">Tous les MP3</option><option value="missing">À préparer</option><option value="ready">Paroles disponibles</option></select>');
   q('[data-preparation]',d).onchange=()=>render();
  }
  const render=()=>{const stage=q('[data-preparation]',d)?.value;const term=q('[data-find]',d).value.toLowerCase();const found=tracks.filter(t=>(!karaoke||t.localFile&&(!stage||Boolean(lyrics.get(localId(t))?.available)===(stage==='ready')))&&[t.title,t.artist].join(' ').toLowerCase().includes(term));q('[data-list]',d).innerHTML=found.slice(0,100).map(t=>'<div class="ms-result">'+(karaoke?'':img(t.artwork))+'<span>'+e(t.title+' — '+t.artist)+'</span><button type="button" data-pick="'+e(t.id)+'">'+(karaoke?e(lyrics.get(localId(t))?.status||'Préparer les paroles'):'Ouvrir la fiche')+'</button></div>').join('')||'<p>Aucun titre correspondant.</p>';};render();q('[data-find]',d).oninput=render;
  q('[data-list]',d).onclick=async ev=>{const id=ev.target.closest('[data-pick]')?.dataset.pick;if(!id)return;try{if(karaoke){const c=await request('/api/library/track-card?id='+enc(id));await karaokeEditor(c.localId,c.track.title,refresh,d);}else{d.close();await openCard(id);}}catch(err){message(d,err.message);}};
 }
 async function excluded(){
  const d=modal('Titres exclus','<div data-list>Chargement…</div>');const rows=await getAll(true);
  q('[data-list]',d).innerHTML=rows.map(t=>'<div class="ms-result">'+e(t.title+' — '+t.artist)+button('Réintégrer','restore-title',t.id)+'</div>').join('')||'<p>Aucun titre exclu.</p>';
 }
 function settings(){
  const d=modal('Réglages','<p>MusicBrainz prioritaire · Deezer, Cover Art Archive et autres services en complément.</p><p>Les clés se trouvent dans le bouton Clés API de la bibliothèque.</p><p>Catalogue actif : <strong>'+(summary.catalogMode==='custom'?'Catalogue personnalisé (imports Deezer & MP3 uniquement)':'Catalogue intégré')+'</strong>. Changez de catalogue depuis le menu en haut à droite sans rien supprimer.</p><label>Dossier à configurer <select data-folder-kind><option value="root">Bibliothèque MP3</option><option value="share">Dossier partagé analyses</option></select></label><label>Chemin sur le serveur <input data-path placeholder="Chemin du dossier"></label><label>Code du serveur si nécessaire <input type="password" data-code autocomplete="off"></label>'+btn('Configurer le dossier','folder')+btn('Indexer les MP3 du dossier','index')+'<hr>'+btn('Annuler les anciens traitements','cancel-old')+'<div data-info></div>');
  const showFolders=async()=>{try{const current=await post(endpoints.mp3,{action:'folder-settings',code:q('[data-code]',d).value});q('[data-info]',d).textContent='MP3 : '+(current.root||'non configuré')+' · Synchronisation : '+(current.share||'non configurée');}catch{q('[data-info]',d).textContent='Code du serveur requis pour consulter les dossiers.';}};void showFolders();
  bind(d,'folder',async()=>{const path=q('[data-path]',d).value.trim();if(!path)throw Error('Renseigne le chemin du dossier sur le serveur.');await post(endpoints.mp3,{action:'folder-save',kind:q('[data-folder-kind]',d).value,path,code:q('[data-code]',d).value});await showFolders();message(d,'Dossier enregistré.');});
  bind(d,'index',async()=>{let offset=0;do{const r=await post(endpoints.mp3,{action:'index',offset});offset=r.next;message(d,(r.total||0)+' fichiers · indexation');}while(offset!==null&&offset!==undefined);await refresh();message(d,'Indexation terminée.');});
  bind(d,'cancel-old',async()=>{if(!confirm('Annuler les anciennes demandes suspendues ? Les résultats restent enregistrés.'))return;await post(endpoints.queue,{action:'cancel-parked'});await pollQueue();message(d,'Anciennes demandes annulées.');});
 }
 async function changeCatalogMode(mode){
  try{
   await post('/api/library/settings',{catalogMode:mode});
   selection.clear();
   await refresh();
   notify(mode==='custom'?'Catalogue personnalisé actif : '+tracks.length.toLocaleString('fr')+' titre(s). Le catalogue intégré reste conservé.':'Catalogue intégré actif : '+tracks.length.toLocaleString('fr')+' titre(s).');
  }catch(err){
   desk.setCatalogMode(summary?.catalogMode||'full',summary?.fullCount,summary?.customCount);
   notify(err.message||'Impossible de changer de catalogue.');
   throw err;
  }
 }
 const desk=createDesk({root,escape:e,button,request,preview,selection,complete,refresh:()=>void refresh().catch(err=>notify(err.message)),advanced:settings,category,playlists:playlistList,changed:refresh,remove,modern:true,onCatalogMode:changeCatalogMode});
 root.innerHTML='<p>Chargement de la bibliothèque…</p>';
 try{summary=await request('/api/library');if(!root.isConnected)return;desk.mount('');desk.setCatalogMode(summary.catalogMode||'full',summary.fullCount,summary.customCount);if(!summary.localAudio){notify('Le Music Studio nécessite une installation locale.');return;}queueState=await post(endpoints.queue,{action:'studio-mode'});renderQueue(queueState);await refresh();}catch(err){root.textContent=err.message;return;}
 root.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-library]');if(!b||b.disabled)return;
  const action=b.dataset.library,id=b.value;ev.stopPropagation();
  b.disabled=true;
  try{
   if(action==='edit-music')await openCard(id);
   else if(action==='assistant')await importPlaylist();
   else if(action==='discover')discover();
   else if(action==='smart-home')playlistsWindow();
   else if(action==='classification-transfer')catalogWindow();
   else if(action==='browse-mode')pickTracks('works');
   else if(action==='karaoke')pickTracks('karaoke');
   else if(action==='library-excluded')await excluded();
   else if(action==='restore-title'){await request('/api/library/tracks','PATCH',{ids:[id],excluded:false});b.closest('.ms-result').remove();await refresh();}
   else if(action==='queue-filter'){const [taskId,filter]=String(id||'').split('|');const d=q('details[data-queue-detail="'+CSS.escape(taskId)+'"]');if(d){d.dataset.queueFilter=filter||'all';d.open=true;if(queueState)renderQueue(queueState);}}
   else if(action.startsWith('queue-')){const command=action.slice(6);if(['delete','cancel','cancel-pending'].includes(command)&&!confirm('Arrêter cette demande sans supprimer ses résultats ?'))return;await post(endpoints.queue,{action:command,id});await pollQueue();}
  }catch(err){const d=b.closest('dialog');if(d)message(d,err.message);else notify(err.message);}finally{b.disabled=false;}
 });
 await pollQueue();
 poll=setInterval(()=>{if(!root.isConnected){clearInterval(poll);closed=true;return;}if(!closed)void pollQueue();},4000);
 if(options.initialSection==='works')pickTracks('works');else if(options.initialSection==='settings')settings();else if(options.initialSection==='karaoke'){if(options.localId)await karaokeEditor(options.localId,'MP3 local',refresh);else pickTracks('karaoke');}else if(options.trackId)await openCard(options.trackId);
}
