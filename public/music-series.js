import {qualityRow,qualityLabels} from './music-quality.js';
import {normalizeMusicLabel} from './music-library-browser.js';
const endpoint='/api/library/series',resourceEndpoint='/api/library/music-resources',deezerEndpoint='/api/library/deezer-enrichment';
const fieldNames={title:'Titre',artist:'Artiste',album:'Album',year:'Année originale',genreLabels:'Genres',isrc:'ISRC',originalYear:'Année originale',releaseYear:'Année de l’édition',deezerAssociation:'Extrait / version Deezer',artwork:'Pochette',poster:'Affiche',playlistMembership:'Playlist'};
const val=v=>Array.isArray(v)?v.join(', '):v??'';
export function seriesBalance(session,rows){
 const byId=new Map(rows.map(r=>[r.id,r]));
 const counts={treated:0,corrected:0,ignored:0,later:0,remaining:0,resolved:0,excerpt:0,artwork:0,poster:0,metadata:0};
 for(const item of session.queue){
  const outcome=session.outcomes[item.id],r=byId.get(item.id);
  if(outcome)counts.treated++;
  if(outcome==='corrected')counts.corrected++;
  if(outcome==='ignored')counts.ignored++;
  if(outcome==='later')counts.later++;
  if(!r)continue;
  const fixed=item.issues.filter(k=>!r.issue.includes(k));
  counts.resolved+=fixed.length;counts.remaining+=r.issue.length;
  if(fixed.some(k=>['excerpt','unavailable'].includes(k)))counts.excerpt++;
  if(fixed.includes('artwork'))counts.artwork++;
  if(fixed.includes('poster'))counts.poster++;
  counts.metadata+=fixed.filter(k=>['album','year','identity','genre','identifiers','uncertain','work'].includes(k)).length;
 }
 return counts;
}
export function seriesConfidence(track,hit){
 const same=(a,b)=>a&&b&&normalizeMusicLabel(a)===normalizeMusicLabel(b);
 if(!same(track.title,hit.title)||!same(track.artist,hit.artist)||track.isrc&&hit.isrc&&!same(track.isrc,hit.isrc)||hit.versionType&&track.versionType!==hit.versionType)return 'Incertaine';
 if(same(track.deezerId,hit.id)||same(track.isrc,hit.isrc))return 'Très fiable · identifiant identique';
 return 'Probable · écoute nécessaire';
}
export function createMusicSeries({root,request,escape:esc,back,invalidate}){
 let session,card,verification={},rows=[],rowMap=new Map(),resourceView,resource,draft,proposal,container,busy=false,groupTargets=[];
 const e=v=>esc(String(v??'')),btn=(name,action,value='',disabled=false)=>'<button type="button" class="btn '+(action==='save'||action==='apply'?'primary':'ghost')+'" data-series="'+action+'" value="'+e(value)+'" '+(disabled?'disabled':'')+'>'+e(name)+'</button>';
 const q=s=>container.querySelector(s),post=(path,data)=>request(path,'POST',data);
 const notify=s=>{if(container?.isConnected)q('[data-series-status]').textContent=s;};
 async function loadRows(){const data=await request('/api/library/quality');rows=data.rows.map(r=>qualityRow(r,data.legacyPosters));rowMap=new Map(rows.map(r=>[r.id,r]));}
 async function command(data){const result=await post(endpoint,{sessionId:session.id,sessionRevision:session.revision,...data});session=result.session;return session;}
 function toolbar(){
  const n=session.queue.length,i=session.index,count=Object.keys(session.outcomes).length;
  return '<header class="music-batch-toolbar"><div class="row"><strong>Correction en série · '+(qualityLabels[session.kind]||'Sélection personnalisée')+'</strong><span>'+Math.min(i+1,n)+' / '+n+' · '+count+' traitées</span></div><progress max="'+n+'" value="'+count+'"></progress><div class="row">'+btn('Précédent','move','prev',i===0)+btn('Suivant','move','next',i>=n)+btn('Passer','move','skip',i>=n)+btn('À revoir plus tard','move','later',i>=n)+btn('Annuler la dernière modification','undo','',!session.undoAvailable)+btn('Quitter et reprendre','exit')+'</div></header>';
 }
 function balance(){
  const c=seriesBalance(session,rows);
  return '<h1>Bilan de session</h1><div class="quality-counts">'+Object.entries({treated:'Chansons traitées',corrected:'Chansons modifiées',ignored:'Ignorées',later:'À revoir',excerpt:'Extraits récupérés',artwork:'Pochettes récupérées',poster:'Affiches récupérées',metadata:'Informations complétées / confirmées',resolved:'Anomalies résolues',remaining:'Anomalies restantes (dans la sélection)'}).map(([k,n])=>'<div class="music-hub-card"><strong>'+c[k]+'</strong><span>'+n+'</span></div>').join('')+'</div>'+btn('Revenir au tableau de bord','exit');
 }
 async function render(){
  if(!container?.isConnected)return;
  card=null;proposal=null;resourceView=null;resource=null;draft=null;groupTargets=[];
  container.innerHTML=toolbar()+'<p data-series-status role="status" aria-live="polite"></p><div data-series-body>Chargement…</div>';
  if(session.index>=session.queue.length){await loadRows();if(container.isConnected)q('[data-series-body]').innerHTML=balance();return;}
  const item=session.queue[session.index];
  try{card=await request('/api/library/track-card?id='+encodeURIComponent(item.id));}catch(error){q('[data-series-body]').textContent='Fiche indisponible : '+error.message+' · utilisez Suivant.';return;}
  if(!container.isConnected)return;
  verification=(await request('/api/library/verifications?id='+encodeURIComponent(item.id))).records||{};
  if(!container.isConnected)return;
  const t=card.track,r=rowMap.get(t.id),locked=new Set(t.protectedFields||[]),issues=r?.issue||item.issues;
  const field=(k,type='text')=>'<label>'+fieldNames[k]+(locked.has(k)?' · Protégé':'')+'<input data-series-field="'+k+'" type="'+type+'" '+(type==='number'?'min="1900" max="'+new Date().getFullYear()+'"':'maxlength="180"')+' value="'+e(val(t[k]))+'" '+(card.eveningActive?'disabled':'')+'></label>';
  const pic=(url,label)=>url?'<img class="series-image" src="'+e(url)+'" alt="'+label+'">':'<div class="series-image series-empty">'+label+' manquante</div>';
  q('[data-series-body]').innerHTML='<div class="series-overview"><div class="row">'+pic(t.artwork,'Pochette')+(t.work?pic(t.workPoster||t.gameWorkPoster,'Affiche'):'')+'<div><h1>'+e(t.title)+'</h1><h2>'+e(t.artist)+'</h2><p>'+e(t.album||'Album inconnu')+' · '+e(t.year||'Année inconnue')+'</p><p>'+e(t.work||'')+'</p><p><strong>Anomalies :</strong> '+e(issues.map(k=>qualityLabels[k]||k).join(' · ')||'Aucune')+'</p>'+(t.preview?.preview?'<audio controls preload="none" src="'+e(t.preview.preview)+'"></audio>':'<p>Aucun audio associé</p>')+'</div></div></div>'+
   (card.eveningActive?'<p role="alert">Soirée active : corrections désactivées.</p>':'')+
   '<div class="series-columns"><section class="control"><h2>Informations</h2><div class="music-editor-fields">'+field('title')+field('artist')+field('album')+field('year','number')+field('genreLabels')+field('isrc')+'</div>'+btn('Enregistrer et suivant','save','',card.eveningActive)+'<details><summary>Corrections groupées</summary><p>Choisissez les titres de la session. Les années et données protégées sont exclues des corrections groupées.</p><label>Champ <select data-series-group-field>'+['album','artist','genreLabels','artwork','playlistMembership'].map(k=>'<option value="'+k+'">'+fieldNames[k]+'</option>').join('')+'</select></label><label>Valeur commune <input data-series-group-value maxlength="2000" placeholder="Nom, genres séparés par des virgules ou lien image"></label><label>Playlist personnalisée <select data-series-group-playlist><option value="">Choisir…</option>'+(card.savedPlaylists||[]).map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('')+'</select></label><label><input type="checkbox" data-series-group-remove> Retirer de la playlist (sinon ajouter)</label><div class="series-selection">'+session.queue.slice(Math.floor(session.index/30)*30,Math.floor(session.index/30)*30+30).map(x=>{const r=rowMap.get(x.id);return '<label><input type="checkbox" data-series-group-id value="'+e(x.id)+'" '+(x.id===t.id?'checked':'')+'> '+e(r?r.artist+' — '+r.title:x.id)+'</label>';}).join('')+'</div>'+btn('Préparer la correction groupée','group-preview')+'<div data-series-group-preview></div></details><details><summary>Confirmer une information incertaine</summary><label>Information <select data-series-verification>'+Object.entries(verification).filter(([k,v])=>v.status!=='manual'&&v.status!=='not-applicable').map(([k,v])=>'<option value="'+e(k)+'">'+e((fieldNames[k]||k)+' · '+v.status)+'</option>').join('')+'</select></label><label>Source vérifiée <input data-series-verification-source maxlength="240"></label>'+btn('Confirmer la vérification','verify')+'</details><details><summary>Versions et doublons</summary><p>Aucune fusion automatique. Comparez les crédits et l’ISRC ; utilisez À revoir plus tard si la version ne peut être distinguée.</p><p>ISRC : '+e(t.isrc||'inconnu')+' · Version : '+e(t.versionType||'non identifiée')+'</p>'+rows.filter(x=>x.id!==t.id&&(x.isrc&&x.isrc===t.isrc||normalizeMusicLabel(x.title)===normalizeMusicLabel(t.title)&&normalizeMusicLabel(x.artist)===normalizeMusicLabel(t.artist))).slice(0,12).map(v=>'<p>'+e(v.artist+' — '+v.title+' · '+(v.year||'année inconnue')+' · '+(v.isrc||'ISRC inconnu')+' · '+(v.album||'album inconnu'))+(v.deezerId&&v.excerpt?'<audio controls preload="none" src="/api/music/preview/'+e(v.deezerId)+'"></audio>':'')+'</p>').join('')+(card.versionTracks||[]).map(v=>'<p>'+e(v.artist+' — '+v.title)+' '+(v.audio?'<audio controls preload="none" src="'+e(v.audio)+'"></audio>':'')+'</p>').join('')+'</details></section>'+
   '<section class="control"><h2>Extraits et enrichissement Deezer</h2><div class="row">'+btn('Recherche automatique','search','',card.eveningActive)+'</div><label>Lien Deezer <input data-series-link value="'+e(t.deezerLink||'')+'" placeholder="Lien ou identifiant de chanson"></label>'+btn('Rechercher et comparer','inspect','',card.eveningActive)+'<div data-series-candidates></div><div data-series-proposal></div><h2>Pochette / affiche</h2><label>Type <select data-series-image-kind><option value="album">Pochette</option><option value="work" '+(session.kind==='poster'?'selected':'')+'>Affiche</option></select></label>'+btn('Charger les images disponibles','images','',card.eveningActive)+'<div data-series-images></div></section></div>';
 }
 function hasDraft(){return card&&[...container.querySelectorAll('[data-series-field]')].some(input=>input.value.trim()!==String(val(card.track[input.dataset.seriesField])));}
 function changes(){const out={};for(const input of container.querySelectorAll('[data-series-field]')){const k=input.dataset.seriesField,v=input.value.trim();if(v===String(val(card.track[k])))continue;if(!v)throw Error('Pour effacer une information, utilisez la fiche centrale.');out[k]=k==='year'?Number(v):k==='genreLabels'?v.split(',').map(s=>s.trim()).filter(Boolean):v;}return out;}
 function groupChanges(){const k=q('[data-series-group-field]').value,v=q('[data-series-group-value]').value.trim();if(k==='playlistMembership'){const id=q('[data-series-group-playlist]').value;if(!id)throw Error('Choisissez une playlist.');return {[k]:{[id]:!q('[data-series-group-remove]').checked}};}if(!v)throw Error('Renseignez la valeur commune.');return {[k]:k==='genreLabels'?v.split(',').map(s=>s.trim()).filter(Boolean):v};}
 function fileBase64(file){return new Promise((resolve,reject)=>{if(!file||file.size>8*1024*1024)return reject(Error('Image de 8 Mio maximum.'));const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Lecture impossible.'));reader.readAsDataURL(file);});}
 async function loadImages(){
  resourceView=await request(resourceEndpoint);
  const kind=q('[data-series-image-kind]').value,t=card.track;
  const id=kind==='album'?t.albumResourceId:t.primaryWork||t.workResourceIds?.[0];
  resource=resourceView.records.find(r=>r.id===id&&r.kind===kind);
  q('[data-series-images]').innerHTML='<p>'+e(resource?resource.title+' · '+resource.tracks.length+' chanson(s) associée(s)':kind==='album'?'Pas d’édition confirmée : correction individuelle possible.':'Aucune œuvre confirmée. Utilisez la fiche centrale pour associer l’œuvre.')+'</p>'+
   (resource?.status==='manual'?'<p>Image commune protégée. Seule la fiche centrale permet son déverrouillage.</p>':'')+
   '<label>Importer <input type="file" accept="image/jpeg,image/png,image/webp" data-series-file></label><label>Lien HTTPS <input data-series-image-url type="url" maxlength="2000"></label>'+btn('Prévisualiser','image-preview')+btn('Recherche automatique','image-search','',kind==='work'&&!resource||resource?.status==='manual')+
   '<label>Image existante <select data-series-existing><option value="">Choisir…</option>'+resourceView.records.filter(r=>r.kind===kind&&r.image).map(r=>'<option value="'+e(r.image)+'">'+e(r.title+' — '+(r.artist||''))+'</option>').join('')+'</select></label>'+btn('Prévisualiser cette image','image-existing')+'<div data-series-image-preview></div>';
 }
 function showImage(value){draft=value;q('[data-series-image-preview]').innerHTML='<img class="series-image" src="'+e(value.image)+'" alt="Image proposée"><p>'+e(value.source)+'</p>'+(q('[data-series-image-kind]').value==='album'?btn('Valider pour cette chanson','image-single','',card.track.manualArtwork):'')+(resource&&resource.status!=='manual'?'<details open><summary>Appliquer à '+resource.tracks.length+' chansons de la même '+(resource.kind==='work'?'œuvre':'édition')+'</summary><div class="series-selection">'+resource.tracks.map(t=>'<p>'+e(t.artist+' — '+t.title)+'</p>').join('')+'</div><p>Les pochettes individuelles validées restent prioritaires.</p>'+btn('Valider l’image commune','image-shared')+'</details>':'');}
 async function inspect(link){
  const result=await post(deezerEndpoint,{id:card.track.id,action:'inspect',link});
  if(!result.hit){q('[data-series-proposal]').textContent=result.error||'Aucune correspondance.';return;}
  proposal={result,link};
  const {hit,fields,warnings}=result;
  q('[data-series-proposal]').innerHTML='<h3>'+e(seriesConfidence(card.track,hit))+'</h3><p>'+e(hit.title+' — '+hit.artist+' · '+(hit.album||''))+'</p>'+warnings.map(w=>'<p role="alert">'+e(w)+'</p>').join('')+(hit.preview?'<audio controls preload="none" src="'+e(hit.preview)+'"></audio>':'<p>Aucun extrait.</p>')+'<div class="music-editor-checks">'+fields.filter(f=>f.changed||f.field==='deezerAssociation').map(f=>'<label><input type="checkbox" data-series-deezer-field value="'+e(f.field)+'" '+(f.selected?'checked ':'')+(!f.selectable?'disabled':'')+'> '+e((fieldNames[f.field]||f.field)+' : '+(f.field==='artwork'?'image proposée':val(f.found))+(f.protected?' · protégé':''))+'</label>').join('')+'</div>'+btn('Valider et passer au suivant','apply');
 }
 async function handle(event){
  const target=event.target.closest('[data-series]');if(!target||target.disabled||busy)return;
  busy=true;target.disabled=true;
  const action=target.dataset.series,value=target.value;
  try{
   if(action==='exit'){if(hasDraft()&&!confirm('Quitter sans enregistrer le brouillon ? La position reste mémorisée.'))return;invalidate();await back();return;}
   if(action==='move'||action==='undo'){
    if(action==='undo'&&!confirm('Annuler la dernière correction enregistrée dans cette session ?'))return;
    if(action==='move'&&hasDraft()&&!confirm('Abandonner les modifications non enregistrées ?'))return;
    await command(action==='move'?{action,direction:value}:{action});if(action==='undo')await loadRows();await render();return;
   }
   if(!card||card.eveningActive)return;
   if(['apply','group-apply','image-single','image-shared'].includes(action)&&hasDraft()&&!confirm('Les modifications manuelles non enregistrées seront abandonnées. Continuer ?'))return;
   const id=card.track.id,revision=card.revision;
   if(action==='verify'){
    const field=q('[data-series-verification]').value,source=q('[data-series-verification-source]').value.trim();
    if(!field||!source)throw Error('Indiquez une source qui confirme l’information.');
    if(hasDraft()&&!confirm('Abandonner les modifications manuelles non enregistrées ?'))return;
    await command({action:'verify',id,field,source,signature:verification[field].signature,advance:false});
   }else if(action==='save'){
    const c=changes();if(!Object.keys(c).length)throw Error('Aucune modification. Utilisez Suivant ou Passer.');
    const risk=Object.keys(c).some(k=>['title','artist'].includes(k)||card.track.protectedFields?.includes(k));
    if(risk&&!confirm('Confirmez-vous le même enregistrement et la modification des données sélectionnées ?'))return;
    await command({action,id,revision,changes:c,confirm:risk});
   }else if(action==='search'){
    const {matches}=await request('/api/library/version-previews?title='+encodeURIComponent(card.track.title)+'&artist='+encodeURIComponent(card.track.artist));
    q('[data-series-candidates]').innerHTML=matches.length?matches.map(m=>'<div class="series-candidate"><strong>'+e(m.title+' · '+m.album)+'</strong><p>'+e(m.providerId===card.track.deezerId?'Identifiant identique':'Probable · version à confirmer')+'</p>'+(m.hasPreview?'<audio controls preload="none" src="/api/music/preview/'+e(m.providerId)+'"></audio>':'Sans extrait')+btn('Comparer cette version','candidate',m.providerId)+'</div>').join(''):'<p>Aucune version en correspondance exacte.</p>';return;
   }else if(action==='inspect'||action==='candidate'){await inspect(action==='candidate'?value:q('[data-series-link]').value.trim());return;}
   else if(action==='apply'){
    if(!proposal)throw Error('Recherchez une chanson.');
    const selected=[...container.querySelectorAll('[data-series-deezer-field]:checked')].map(x=>x.value),result=proposal.result;
    if(!selected.length)throw Error('Cochez les champs à enregistrer.');
    const risk=Boolean(result.warnings.length||result.fields.some(f=>f.protected&&selected.includes(f.field)));
    if(!confirm(risk?'Version ou données protégées : confirmez le même enregistrement et les changements cochés.':'Valider les informations cochées ?'))return;
    await command({action:'enrich',id,revision,key:result.hit.id,token:result.token,selected,confirm:risk});
   }else if(action==='group-preview'){
    const ids=[...container.querySelectorAll('[data-series-group-id]:checked')].map(x=>x.value);
    if(!ids.length)throw Error('Sélectionnez des chansons.');
    const c=groupChanges(),cards=await Promise.all(ids.map(id=>request('/api/library/track-card?id='+encodeURIComponent(id))));
    groupTargets=cards.filter(x=>!Object.keys(c).some(k=>x.track.protectedFields?.includes(k)||k==='artwork'&&x.track.manualArtwork)).map(x=>({id:x.track.id,revision:x.revision}));
    const accepted=new Set(groupTargets.map(x=>x.id));
    q('[data-series-group-preview]').innerHTML='<p>'+e(JSON.stringify(c))+'</p><ul>'+cards.map(x=>'<li>'+e(x.track.artist+' — '+x.track.title)+(accepted.has(x.track.id)?'':' · protégée, exclue')+'</li>').join('')+'</ul>'+btn('Confirmer le lot','group-apply','',!groupTargets.length);
    groupTargets.changes=c;return;
   }else if(action==='group-apply'){
    if(!groupTargets.length||!confirm('Appliquer la correction aux '+groupTargets.length+' chansons affichées ?'))return;
    await command({action:'save',id,targets:groupTargets,changes:groupTargets.changes,confirm:true,advance:false});
   }else if(action==='images'){await loadImages();return;}
   else if(action==='image-preview'||action==='image-existing'){
    const file=q('[data-series-file]').files[0],url=action==='image-existing'?q('[data-series-existing]').value:q('[data-series-image-url]').value.trim();
    const res=action==='image-preview'&&file?await post(resourceEndpoint,{action:'upload',bytes:await fileBase64(file)}):url.startsWith('/api/music/resources/')?{image:url,source:'Bibliothèque locale'}:await post(resourceEndpoint,{action:'url',url});
    showImage(res);return;
   }else if(action==='image-search'){
    const res=resource?await post(resourceEndpoint,{action:'search',id:resource.id}):await post('/api/library/card-artwork',{action:'search',id,revision});
    const candidates=res.candidates|| (res.hit?.artwork?[{image:res.hit.artwork,source:'Deezer'}]:[]);
    q('[data-series-image-preview]').innerHTML=candidates.length?candidates.map(c=>'<div class="row"><img class="series-image" src="'+e(c.image)+'" alt="Proposition">'+e(c.source)+btn('Choisir','image-candidate',c.image)+'</div>').join(''):'<p>Aucune image trouvée.</p>';
    resourceView=await request(resourceEndpoint);resource=resourceView.records.find(r=>r.id===resource?.id);return;
   }else if(action==='image-candidate'){
    showImage(value.startsWith('/api/music/resources/')?{image:value,source:'Bibliothèque locale'}:await post(resourceEndpoint,{action:'url',url:value}));return;
   }else if(action==='image-single'){
    if(!draft||card.track.manualArtwork)throw Error('Image non disponible ou protégée.');
    await command({action:'save',id,revision,changes:{artwork:draft.image}});
   }else if(action==='image-shared'){
    if(!draft||!resource||!confirm('Appliquer à toutes les chansons affichées de cette édition ou œuvre ?'))return;
    await command({action:'image',id,revision,resourceId:resource.id,resourceRevision:resourceView.revision,affected:resource.tracks.map(r=>r.id),image:draft.image,source:draft.source,confirm:true});
   }else return;
   invalidate();await loadRows();await render();
  }catch(error){notify(error.message);}
  finally{busy=false;if(target.isConnected)target.disabled=false;}
 }
 async function open(selection=null,kind='issues'){
  const existing=(await request(endpoint)).session;
  if(selection){
   if(existing&&existing.index<existing.queue.length&&!confirm('Remplacer la session en cours ? Les corrections déjà enregistrées restent conservées.'))return;
   const result=await post(endpoint,{action:'start',queue:selection.map(r=>({id:r.id,issues:r.issue})),kind,replace:true});session=result.session;
  }else session=existing;
  if(!session){alert('Aucune session enregistrée. Sélectionnez des chansons dans le tableau de bord.');return;}
  root.innerHTML='<section class="music-library music-series" data-series-container></section>';
  container=root.querySelector('[data-series-container]');container.addEventListener('click',handle);
  await loadRows();await render();
 }
 return {open};
}
