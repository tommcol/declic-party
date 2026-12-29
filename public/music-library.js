import {analysisDetailMarkup,bindAnalysisDetail} from './music-analysis-detail.js';
import {livePlaylists,versionLabels} from './music-versions.js';
import {liveDiscoveries} from './music-live-curation.js';
import {openSmartMusic} from './music-smart.js';
import {openMusicAutomation} from './music-automation.js';
import {createMusicSeries} from './music-series.js';
import {createQualityDashboard} from './music-quality.js';
import {showMusicResources} from './music-resources.js';
import {prepareCardArtwork,previewCardArtwork} from './music-card-artwork.js';
import {knownCoverRelations} from './catalog.js';
import {musicCardGroups,musicCardGroup,MUSIC_ALPHABET, alphabetCounts, compareMusicLabels, filterMusicAlphabet, musicSearchMatches, musicSearchText, musicTrackMatchesFilters, musicTrackMissingFields, normalizeMusicLabel, musicCardSaveAction} from './music-library-browser.js';
import {lookupWorkPoster, setWorkPosters, workReleaseYear} from './work-posters.js';
const normalizeSearch=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const screenTags=['films','series','cartoons','tv','shows','disney','ads'];
const format=new Intl.NumberFormat('fr-FR');
const familyNames={origin:'Origine',period:'Période',genres:'Genres',artists:'Artistes',themes:'Thèmes'};

export function openMusicLibrary(root, request, escape, options={}) {
 let summary, entries, category='', playlist=options.playlist||'', dynamic=Boolean(options.dynamic);
 let query='', sort='title', offset=0, excluded=false, filters={}, artistQuery='', letter='', categoryPage=0,review='',disneyWork='';
 const reviewLabels={metadata:'Métadonnées Deezer incomplètes',genre:'Genres à vérifier',year:'Années inconnues',artwork:'Pochettes manquantes',audio:'Sans source audio associée',corrected:'Fiches corrigées',duplicates:'Doublons et éditions à vérifier'};
 let generation=0, timer,albumCache=null,albumRows=[],albumQuery='',albumOpenKey='';
  let browseMode='titles',browseLetter='TOUS',browseQuery='',browseOffset=0,browseDetail=null,browseTracksCache=null,browseBusy=false,browseSort='title',browseFilters={},browseCompareOpen=false,browseReviewOpen=false,browseReturnMode='',browseEditorReturn=null,browsePostersLoaded=false,browsePostersBusy=null;
  let libraryChip='',libraryStatusLoading=null,libraryAnalysis=new Map(),libraryLyrics=new Map(),libraryAnalysisReady=false,libraryStatusAttempted=false,libraryTaskBusy=false,libraryTaskId='',libraryQuality=new Map(),libraryQueueTimer=null,libraryQueueSeen=new Map(),libraryQueueBusy=false,libraryQueueInitialized=false,librarySingleId='',libraryLyricsAuthorized=false,libraryTrackTasks=new Map(),libraryRefreshTimer=null;
  const browsePageSize=40, browseSelection=new Set(), browseTextCache=new WeakMap();
  const browseColumnChoices=[['cover','Pochette'],['artist','Artiste'],['album','Album'],['year','Année'],['genre','Genre'],['version','Version'],['resources','Ressources']];
  const browseColumns=(()=>{try{const saved=JSON.parse(localStorage.getItem('declic.musicLibraryCompactColumns')||'null');return new Set(['title',...(Array.isArray(saved)?saved.filter(key=>browseColumnChoices.some(([id])=>id===key)):['cover','artist','year'])]);}catch{return new Set(['title','cover','artist','year']);}})();
  function invalidateBrowse(){browseTracksCache=null;albumCache=null;albumRows=[];libraryAnalysisReady=false;libraryStatusAttempted=false;}
 async function loadBrowsePosters(){
  if(browsePostersLoaded)return;
  if(browsePostersBusy)return browsePostersBusy;
  browsePostersBusy=(async()=>{
   try{const data=await request('/api/library/work-posters');if(data?.posters)setWorkPosters(data.posters);}
   catch{/* Affiches facultatives : les autres modes de la bibliothèque restent utilisables. */}
   finally{browsePostersLoaded=true;browsePostersBusy=null;}
  })();
  return browsePostersBusy;
 }
 let deezerReport=null,deezerReportFilter='all',deezerReportPage=0,deezerJob=null,deezerSkipped=new Set(),deezerRunning=false;
 let editorOrigin='',discoveryDest=[],discoveryNewOnly=false;
  let discoveryQuery='',discoveryMode='artist',discoveryPage=0,discoveryNext=null,discoveryHistory=[],discoveryRows=[],discoveryBusy=false;
 const discoverySelected=new Map();
 const previews=new Map();
 let scanning=false, pauseScan=false,scanningArtwork=false,pauseArtwork=false,artworkMode='';
 const previewFor=track=>track.localFile&&track.preview?{url:track.preview.preview,message:'MP3 local disponible'}:previews.get(track.id)??(track.preview?{url:track.preview.preview,message:track.manualAudio?'Association Deezer manuelle protégée':track.audioReviewed?'Extrait vérifié':'Extrait Deezer non contrôlé'}:null);
 const favorites=options.favorites;
 const button=(label,action,value='',attributes='')=>
  `<button type="button" class="btn ghost" data-library="${action}" value="${escape(value)}" ${attributes}>${label}</button>`;
 const results=()=>root.querySelector('[data-library-results]');
 const label=id=>id==='fr'?'Français et francophone':id==='intl'?'International':entries.get(id)?.name||id;
 const chips=()=>Object.entries(filters).flatMap(([family,ids])=>ids.map(id=>
  button(escape(label(id))+' ×','remove-filter',family+':'+id))).join('');
 const params=()=>{
  const p=new URLSearchParams({offset:String(offset),q:query,sort,excluded:excluded?'1':'0'});
  if(playlist)p.set('playlist',playlist);
  if(review)p.set('review',review);
  if(disneyWork)p.set('work',disneyWork);
  for(const [family,ids] of Object.entries(filters))for(const id of ids)p.append(family,id);
  return p;
 };
 const audioMessages={'credit-review':'Crédit corrigé · ancienne association conservée, extrait à contrôler','no-match':'Aucune correspondance reconnue',ambiguous:'Version ou crédits à confirmer',unavailable:'Titre trouvé · extrait indisponible',legacy:'Aucun extrait associé · relancer la recherche'};
 const trackStatus=track=>{const base=previewFor(track)?.message||audioMessages[track.audioStatus]||(track.audioReviewed?'Aucun extrait associé · relancer la recherche':'Extrait non recherché');return base+(track.audioRetryAt&&!track.localFile?' · '+(track.audioRetryAt>Date.now()?'Relance à partir du '+new Date(track.audioRetryAt).toLocaleString('fr-FR'):'Relance disponible au prochain passage'):'');};
 const pageControls=(previous,next,action)=>`<div class="row">${previous===null?'':button('← Précédent',action,String(previous))}
  ${next===null?'':button('Suivant →',action,String(next))}</div>`;
 const card=item=>`<div class="library-card">
  ${button(escape(item.icon)+' '+escape(item.name)+' · '+format.format(item.references),'playlist',item.id)}
  <label><input type="checkbox" data-library="choose" value="${escape(item.id)}" ${options.isSelected(item.id)?'checked':''}> Jouer</label>
  ${button(favorites().includes(item.id)?'★':'☆','favorite',item.id,
   `aria-label="Favori · ${escape(item.name)}" aria-pressed="${favorites().includes(item.id)}"`)}
 </div>`;

 const backLabel=()=>options.returnView==='music-hub'?'Music Studio':options.returnView==='setup'?'Configuration':options.returnView==='settings'?'Paramètres et outils':'Accueil animateur';
 const navigation=(compact=false)=>options.returnView==='setup'?
  '<nav class="music-library-actions"><button data-action="library-back">← Configuration</button>'+button('Catégories','home')+'<button data-action="music-hub">Music Studio</button><span data-library-message role="status"></span></nav>':simple&&!compact?
  '<nav class="music-library-actions">'+button('← Bibliothèque','playlist','mix')+button('Mes playlists','smart-home')+button('Catégories','home')+button('Recherche Deezer','discover')+button('Importer une playlist','assistant')+button('Import / Export','classification-transfer')+'<span data-library-message role="status"></span></nav>':compact?compactNavigation():`<nav class="music-library-actions music-studio-nav" aria-label="Espaces Music Studio">
  <div class="music-workspace-tabs">
   <button type="button" class="btn ghost" data-action="library-back">← ${backLabel()}</button>
   ${button('Bibliothèque','playlist','mix')}${button('Playlists','home')}${button('Live & Concerts','live-home')}${button('À vérifier','review')}${button('Rechercher sur Deezer','discover')}
   <button type="button" class="btn ghost" data-library="workspace-games">Jeux</button><button type="button" class="btn ghost" data-action="karaoke-studio">Karaoké</button><button type="button" class="btn ghost" data-library="workspace-automation">Automatisation</button>
  </div>
  <div class="music-global-search" role="search"><label class="sr-only" for="music-global-query">Rechercher dans toute la bibliothèque</label><input id="music-global-query" data-global-library-query type="search" maxlength="120" placeholder="Rechercher un titre, artiste, album, playlist, œuvre, année ou genre" value="${escape(browseQuery||query)}"><button type="button" class="btn ghost" data-library="global-search">Rechercher localement</button>${summary.localAudio?button('Ajouter des titres','assistant')+button('Compléter la bibliothèque','library-complete')+button('⚙ Réglages','library-settings','','aria-expanded="false" aria-controls="music-library-settings"'):''}</div>
  <div class="music-library-shortcuts" aria-label="Parcourir la bibliothèque">${[['Titres','titles'],['Artistes','artists'],['Albums','albums'],['Playlists','playlists'],['Films et séries','works']].map(([name,mode])=>button(name,'browse-mode',mode,`aria-pressed="${browseMode===mode}"`)).join('')}${button('Toutes les catégories','library-home')}</div>
  ${summary.localAudio?'<aside id="music-library-settings" class="music-studio-tools music-library-settings" hidden><div class="row"><strong>Réglages</strong>'+button('Fermer','library-settings')+'</div><div class="music-studio-tools-links">'+button('Importer une playlist Deezer','assistant')+button('Playlists intelligentes','smart-home')+button('Mémoire des vérifications','verification-home')+button('Classification','classification-transfer')+button('Disney & Pixar','disney')+button('Analyse MP3','analysis')+button('Pochettes & extraits','artwork')+button('Affiches cinéma / TV','posters')+(summary.resourcesEnabled?button('Ressources à vérifier','resource-issues'):'')+button('Sélection rapide Deezer','legacy')+button('Vue historique de la bibliothèque','library-legacy')+'</div></aside>':''}
 </nav>`;
 function compactNavigation(){
  return '<aside class="music-studio-sidebar"><div class="music-studio-brand"><span aria-hidden="true">♪</span><div><strong>Déclic</strong><small>Music Studio</small></div></div><nav aria-label="Espaces Music Studio">'+button('Bibliothèque','browse-mode','titles','aria-current="'+(browseMode==='titles'?'page':'false')+'"')+button('Playlists','browse-mode','playlists','aria-current="'+(browseMode==='playlists'?'page':'false')+'"')+button('Jeux','workspace-games')+'<button type="button" class="btn ghost" data-action="karaoke-studio">Karaoké</button>'+button('Réglages','library-settings','','aria-expanded="false" aria-controls="music-library-settings"')+'</nav><button type="button" class="btn ghost music-studio-return" data-action="library-back">← '+backLabel()+'</button><aside id="music-library-settings" class="music-studio-tools music-library-settings" hidden><div class="row"><strong>Réglages</strong>'+button('Fermer','library-settings')+'</div><div class="music-studio-tools-links">'+button('Automatisation','workspace-automation')+button('Importer une playlist Deezer','assistant')+button('Rechercher sur Deezer','discover')+button('Mes playlists','home')+button('Playlists intelligentes','smart-home')+button('Live & Concerts','live-home')+button('À vérifier','review')+button('Mémoire des vérifications','verification-home')+button('Classification','classification-transfer')+button('Disney & Pixar','disney')+button('Analyse MP3','analysis')+button('Pochettes & extraits','artwork')+button('Affiches cinéma / TV','posters')+(summary.resourcesEnabled?button('Ressources à vérifier','resource-issues'):'')+button('Sélection rapide Deezer','legacy')+button('Vue historique de la bibliothèque','library-legacy')+'</div></aside></aside>';
 }
 function audioSummaryMarkup(){
  const c=summary.audioCounts;
  if(!c)return '';
  const count=n=>format.format(n||0);
  return '<strong>Audio · '+count(c.local)+' MP3 locaux disponibles · '+count(c.verified)+' extraits Deezer validés auparavant</strong><br>'+count(c.linked)+' associés non contrôlés · '+count(c.unsearched)+' non recherchés · '+count(c.unavailable)+' indisponibles · '+count(c.noMatch)+' sans correspondance · '+count(c.ambiguous)+' versions incertaines · '+count(c.legacy)+' anciens résultats à reprendre'+(summary.audioRetryCounts?'<br>Relances · '+count(summary.audioRetryCounts.scheduled)+' différées · '+count(summary.audioRetryCounts.due)+' disponibles au prochain passage':'');
 }
 function artworkSummaryMarkup(){
  const c=summary.artworkCounts;
  if(!c)return format.format(summary.artworkCovered||0)+' / '+format.format(summary.references)+' pochettes référencées';
  return '<strong>Pochettes</strong> · '+format.format(c.remote)+' adresses Internet · '+format.format(c.local)+' images locales · '+format.format(c.missing)+' manquantes';
 }
 function catalogSummaryMarkup(){return '<div class="mini" data-catalog-summary><p>'+format.format(summary.references)+' titres actifs</p><p>'+audioSummaryMarkup()+'</p><p>'+artworkSummaryMarkup()+'</p></div>';}
 function refreshCatalogSummary(){
  const el=root.querySelector('[data-catalog-summary]');if(el)el.outerHTML=catalogSummaryMarkup();
  const art=root.querySelector('[data-artwork-progress]');if(art)art.innerHTML=artworkSummaryMarkup();
  const audio=root.querySelector('[data-audio-summary]');if(audio)audio.innerHTML=audioSummaryMarkup();
 }
 const verificationEndpoint='/api/library/verifications';
 const verificationNames={audio:'Extrait audio',mp3:'MP3 local',artwork:'Pochette',poster:'Affiche de film / série',identity:'Titre et artiste',album:'Album',year:'Année originale',genre:'Genre',identifiers:'Identifiants musicaux',classification:'Classification'};
 const verificationStates={unverified:'Non vérifié',verified:'Vérifié et disponible',manual:'Validé manuellement',review:'À vérifier',missing:'Introuvable','temporary-error':'Erreur temporaire','not-applicable':'Non applicable'};
 let verificationRunning=false,verificationGeneration=0;
 let qualityReturn=false;
 const series=createMusicSeries({root,request,escape,back:async()=>{await loadSummary();await showQuality(true);},invalidate:()=>{options.invalidate();invalidateBrowse();browsePostersLoaded=false;}});
 const quality=createQualityDashboard({root,request,escape,button,navigation,renderJob:job=>verificationPanel(job),
  onSeries:(rows,kind)=>series.open(rows,kind),
   resourceTools:()=>summary.resourcesEnabled?button('Albums et œuvres à vérifier','resource-issues'):'',
  onCorrect:async(row,kind)=>{
   const data=await request('/api/library/track-card?id='+encodeURIComponent(row.id));
   qualityReturn=true;editorOrigin='';editorContext=[];editorLegacyParams=null;reviewBatch&&(reviewBatch.active=false);
   const tab=({excerpt:'audio',unavailable:'audio',mp3:'audio',artwork:'album',poster:'screen',album:'album',uncertain:'history',temporary:'history',duplicate:'versions',pair:'versions',work:'screen'})[kind]||'identity';
   showMusicEditor(data.track,data,tab);
  },
  onBatch:async(kind,ids)=>{
   const fields=kind==='audio'?['audio']:kind==='artwork'?['artwork']:kind==='metadata'?['identity','album','year','genre','identifiers','classification']:Object.keys(verificationNames);
   const {job}=await request(verificationEndpoint,'POST',{action:'start',mode:kind==='retry'?'retry':'missing',ids,fields});
   verificationPanel(job);if(job?.status==='running')await runVerification();
  }
 });
 async function showQuality(restore=false){generation++;clearTimeout(timer);verificationGeneration++;await quality.open({restore});}
 function verificationPanel(job){
  const panel=root.querySelector('[data-verification-job]');if(!panel)return;
  if(!job){panel.innerHTML='<p>Aucun traitement enregistré.</p>';return;}
  const states={running:'En cours ou à reprendre',paused:'En pause',stopped:'Arrêté',done:'Terminé'};
  panel.innerHTML='<h3>'+escape(states[job.status]||job.status)+'</h3><progress max="'+Math.max(1,job.total)+'" value="'+job.processed+'" style="width:100%"></progress><p><strong>'+job.processed+' / '+job.total+' contrôles traités · '+job.cursor+' / '+job.queueLength+' titres</strong> · '+job.ignored+' ignorés dès le départ · '+job.skipped+' devenus inutiles · '+job.recovered+' informations confirmées ou récupérées · '+job.review+' à vérifier · '+job.failed+' échecs</p>'+(job.pauseReason?'<p>'+escape(job.pauseReason)+'</p>':'')+
   (job.status!=='done'?'<div class="row">'+button('Mettre en pause','verification-control','pause',job.status==='running'?'':'disabled')+button('Arrêter','verification-control','stop',job.status!=='stopped'?'':'disabled')+button('Reprendre','verification-control','resume')+'</div>':'');
 }
 function showLive(){
  generation++;clearTimeout(timer);verificationGeneration++;
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Live & Concerts</h1><div class="library-grid">'+livePlaylists.map(([id,name,icon])=>entries.has(id)?card(entries.get(id)):'').join('')+'</div><div class="row">'+button('Parcourir les lives A–Z','live-browse','live')+button('Créer une sous-playlist intelligente','live-smart')+button('Toutes les versions','playlist','mix')+'</div><h2>Performances à découvrir</h2><p>Suggestions documentées : vérifiez la captation et l’extrait avant de les ajouter. Aucun album importé automatiquement.</p><ul class="music-library-tracks">'+liveDiscoveries.map((r,i)=>'<li><div><strong>'+escape(r.artist+' — '+r.title)+'</strong><span>'+escape(r.event)+'</span><a href="'+escape(r.source)+'" target="_blank" rel="noopener noreferrer">Source</a></div>'+button('Chercher sur Deezer','live-discover',i)+'</li>').join('')+'</ul></section>';
 }
 function showSmart(initial){
  generation++;clearTimeout(timer);verificationGeneration++;
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Mes playlists</h1><div data-smart-workspace></div></section>';
  openSmartMusic(root.querySelector('[data-smart-workspace]'),{request,escape,initial,onChange:async()=>{options.invalidate();invalidateBrowse();await loadSummary();},onOpen:id=>{playlist=id;category='';dynamic=false;filters={};query='';offset=0;review='';disneyWork='';excluded=false;show();},onDiscover:(q,field)=>{showDiscovery();const input=root.querySelector('[data-discovery-query]');input.value=field==='decade'?q+'-'+(Number(q)+9):field==='genre'||field==='origin'?label(q):q;root.querySelector('[data-discovery-mode]').value=field==='artist'?'artist':field==='year'||field==='decade'?'historical':'keyword';root.querySelector('[data-library="discover-search"]').click();}});
 }
 function showAutomation(){
  generation++;clearTimeout(timer);verificationGeneration++;
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Automatisation</h1><p>Planifier, surveiller et relancer les traitements. Les résultats incertains restent dans À vérifier.</p><div class="row">'+button('À vérifier','review')+button('Contrôles par champ','verification-home')+button('Analyse MP3','analysis')+button('Importer une playlist Deezer','assistant')+'</div><div data-music-automation></div><p data-library-message role="status"></p></section>';
  openMusicAutomation(root.querySelector('[data-music-automation]'),{request,escape,playlists:[...entries.values()],selected:[...entries.keys()].filter(id=>options.isSelected?.(id)),onCard:async id=>{try{const data=await request('/api/library/track-card?id='+encodeURIComponent(id));editorOrigin='automation';qualityReturn=false;editorContext=[];editorLegacyParams=null;browseEditorReturn=null;showMusicEditor(data.track,data,'history');}catch(e){message(e.message);}},onPlaylist:async id=>{await loadSummary();root.querySelector('[data-library="assistant"]')?.click();setTimeout(()=>{[...root.querySelectorAll('[data-library="deezer-sync"]')].find(b=>b.value===id)?.click();},100);}});
 }
 async function showVerification(){
  generation++;clearTimeout(timer);verificationGeneration++;
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Mémoire des vérifications</h1><p>Chaque information possède son propre état. Les validations manuelles sont protégées et les recherches infructueuses ne sont pas répétées automatiquement.</p><div class="music-editor-checks">'+Object.entries(verificationNames).map(([id,name])=>'<label><input type="checkbox" data-verification-kind value="'+id+'" checked> '+name+'</label>').join('')+'</div><div class="row">'+button('Vérifier les éléments manquants','verification-start','missing')+button('Réessayer les recherches infructueuses','verification-start','retry')+button('Vérifier les nouveaux titres','verification-start','new')+button('Forcer une vérification complète','verification-start','force')+'</div><div data-verification-job aria-live="polite"></div><p data-library-message role="status" aria-live="polite"></p></section>';
  verificationPanel((await request(verificationEndpoint)).job);
 }
 async function runVerification(){
  if(verificationRunning)return;
  verificationRunning=true;const marker=verificationGeneration;
  try{
   while(marker===verificationGeneration&&root.isConnected&&root.querySelector('[data-verification-job]')){
    const {job}=await request(verificationEndpoint,'POST',{action:'step'});
    if(marker!==verificationGeneration||!root.querySelector('[data-verification-job]'))break;
    verificationPanel(job);
    if(!job||job.status!=='running')break;
    await new Promise(resolve=>setTimeout(resolve,1200));
   }
   options.invalidate();invalidateBrowse();
  }catch(error){message('Recherche interrompue : '+error.message+' · progression conservée.');}
  finally{verificationRunning=false;if(quality.active())try{await quality.refresh();}catch(error){message(error.message);}}
 }
 async function verificationStart(mode,id=null,fields=null){
  if(mode==='force'&&!confirm('Revérifier toutes les informations sélectionnées, y compris les résultats déjà confirmés automatiquement ? Les corrections manuelles restent protégées.'))return;
  if(!root.querySelector('[data-verification-job]'))await showVerification();
  const selected=fields||[...root.querySelectorAll('[data-verification-kind]:checked')].map(e=>e.value);
  if(!selected.length){message('Sélectionnez au moins un type d’information.');return;}
  const {job}=await request(verificationEndpoint,'POST',{action:'start',mode,id,fields:selected,confirm:mode==='force'});
  verificationPanel(job);if(job?.status==='running')await runVerification();
 }
 async function loadVerificationCard(id,panel){
  try{
   const {records}=await request(verificationEndpoint+'?id='+encodeURIComponent(id));
   if(!panel.isConnected)return;
   panel.innerHTML='<h3>Mémoire permanente</h3><ul>'+Object.entries(verificationNames).map(([key,name])=>{
    const row=records[key]||{};return '<li><strong>'+name+'</strong> · '+escape(verificationStates[row.status]||'Non vérifié')+(row.source?' · '+escape(row.source):'')+(row.at?' · '+escape(new Date(row.at).toLocaleString('fr-FR')):'')+' · '+(row.attempts||0)+' tentative(s)'+(row.detail?' · '+escape(row.detail):'')+(row.choices?.length?'<ul>'+row.choices.filter(c=>/^\d{1,20}$/.test(c.providerId)).map(c=>'<li><a target="_blank" rel="noopener noreferrer" href="https://www.deezer.com/track/'+escape(c.providerId)+'">'+escape(c.album||c.providerId)+'</a> '+button('Comparer cette édition','verification-compare-edition',c.providerId)+'</li>').join('')+'</ul>':'')+(row.nextAt?' · nouvelle tentative après '+escape(new Date(row.nextAt).toLocaleString('fr-FR')):'')+'<details><summary>Renseigner l’état</summary><div class="row"><input type="hidden" data-verification-signature value="'+escape(row.signature||'')+'"><label>État <select data-verification-state>'+Object.entries(verificationStates).map(([v,n])=>'<option value="'+v+'" '+(v===row.status?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Source ou note <input data-verification-source maxlength="240" value="'+escape(row.source||'')+'"></label>'+button('Enregistrer','verification-mark',key)+'</div></details></li>';
   }).join('')+'</ul>'+button('Revérifier cette chanson','verification-track',id);
  }catch(error){if(panel.isConnected)panel.textContent='Mémoire indisponible : '+error.message;}
 }

 function artworkControls(){return `<div class="row">${button(scanning?'Mettre en pause':'Rechercher les extraits automatiquement','scan')}${button(scanningArtwork&&artworkMode==='remote'?'Mettre en pause la recherche':'Rechercher les adresses des pochettes (Deezer)','scan-artwork','',scanningArtwork&&artworkMode!=='remote'?'disabled':'')}${summary.assistant?.mp3Configured?button(scanningArtwork&&artworkMode==='local'?'Mettre en pause les MP3':'Extraire les pochettes des MP3','scan-local-artwork','',scanningArtwork&&artworkMode!=='local'?'disabled':''):''}</div><p data-artwork-progress>${artworkSummaryMarkup()}</p>`;}
 function showArtwork(){generation++;clearTimeout(timer);root.innerHTML='<section class="music-library">'+navigation()+'<h1>Pochettes et extraits musicaux</h1><p>Compléter les pochettes depuis Deezer, extraire celles des MP3 et vérifier les extraits. Les données existantes sont conservées.</p>'+artworkControls()+'<p data-audio-summary>'+audioSummaryMarkup()+'</p><p data-library-message role="status"></p></section>';}
 function showDisney(){
  generation++;clearTimeout(timer);disneyWork='';
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Disney & Pixar</h1><p>Priorité aux versions françaises confirmées ; versions originales conservées lorsqu’aucun remplacement n’a été validé. Génériques et musiques instrumentales.</p><div class="row">'+button('Toutes les chansons Disney','playlist','disney')+'</div><h2>Par film ou œuvre</h2><div class="music-hub-grid">'+(summary.disneyFilms||[]).map(film=>'<button type="button" class="music-hub-card" data-library="disney-film" value="'+escape(film.name)+'"><strong>'+escape(film.name)+'</strong><span>'+format.format(film.count)+' référence(s)</span><span>Consulter →</span></button>').join('')+'</div><p data-library-message role="status"></p></section>';
 }
 async function getBrowseTracks(){
  if(browseTracksCache)return browseTracksCache;
  if(albumCache){browseTracksCache=albumCache;return browseTracksCache;}
  if(browseBusy)throw Error('Chargement du catalogue déjà en cours.');
  browseBusy=true;
  try{
   const first=await request('/api/library/tracks?catalog=1&offset=0&q=&sort=title&excluded=0&playlist=mix');
   const tracks=[...first.tracks],pageSize=Number(first.next)||first.tracks.length||1,offsets=[];
   for(let offset=first.next;offset!==null&&offset<first.total;offset+=pageSize)offsets.push(offset);
   for(let index=0;index<offsets.length;index+=6){
    const pages=await Promise.all(offsets.slice(index,index+6).map(offset=>request('/api/library/tracks?catalog=1&offset='+offset+'&q=&sort=title&excluded=0&playlist=mix')));
    for(const page of pages)tracks.push(...page.tracks);
   }
   browseTracksCache=tracks;currentTracks=tracks;return tracks;
  }finally{browseBusy=false;}
 }
 function browseRows(mode){
  if(mode==='playlists'){
   const customKind=item=>item.imported?'Importée':item.intelligent||item.smart?'Intelligente':item.automatic?'Automatique':item.theme||item.thematic?'Thématique':item.type||item.kind||'Personnalisée';
   const rows=[...summary.categories.flatMap(group=>group.playlists.map(item=>({...item,kind:group.id==='custom'?(item.imported?'Importée Deezer':item.kind==='classic'?'Classique':'Intelligente'):['themes','party','screen'].includes(group.id)?'Thématique':'Intégrée',group:group.name}))),
    ...(summary.playlists||[]).map(item=>({...item,kind:customKind(item),group:item.imported?(item.source||'Deezer'):item.group||'Personnalisée'}))];
   return [...new Map(rows.map(row=>[row.id,row])).values()].map(row=>{const all=browseTracksCache||[],members=all.filter(track=>row.id==='mix'||(track.playlists||[]).includes(row.id)),readinessKnown=row.kind==='Intégrée'||row.id==='mix'||(all.length>0&&all.every(track=>Array.isArray(track.playlists))),hasExcerpt=track=>Boolean(track.preview?.preview||track.preview?.url||track.audioPreview||previews.get(track.id)?.url);return {...row,songCount:row.references??members.length,readinessKnown,playable:readinessKnown?members.filter(track=>track.localFile||hasExcerpt(track)).length:null,excerpts:readinessKnown?members.filter(hasExcerpt).length:null,localMp3:readinessKnown?members.filter(track=>track.localFile).length:null,missing:readinessKnown?members.filter(track=>!track.localFile&&!hasExcerpt(track)).length:null};}).sort((a,b)=>compareMusicLabels(a.name,b.name));
  }
  const tracks=browseTracksCache||[];
  if(mode==='titles'||mode==='search')return tracks;
  const groups=new Map();
  for(const track of tracks){
   let key='',name='',artist='';
   if(mode==='artists'){name=(track.artist||'').trim();key=normalizeMusicLabel(name);artist=name;}
   else if(mode==='albums'){name=(track.album||'').trim();artist=(track.albumArtist||track.artist||'').trim();if(!name)continue;key=track.albumResourceId||track.releaseMbid?.toLowerCase()||track.id;}
   else if(mode==='works'){
    name=(track.work||'').trim();const tags=track.playlists.filter(tag=>screenTags.includes(tag));if(!name||!tags.length)continue;
    const kind=tags.includes('series')?'series':tags.includes('films')?'films':tags.includes('shows')?'shows':tags.includes('tv')?'tv':tags.includes('cartoons')?'cartoons':'ads';
    key=normalizeMusicLabel(name)+'|'+kind;
   }
   else continue;
   if(!name)continue;
   let row=groups.get(key);
   if(!row){row={key,name,artist,tracks:[]};groups.set(key,row);}
   row.tracks.push(track);
  }
  const workNameCounts=new Map();if(mode==='works')for(const row of groups.values()){const normalized=normalizeMusicLabel(row.name);workNameCounts.set(normalized,(workNameCounts.get(normalized)||0)+1);}
  return [...groups.values()].map(row=>{const ambiguousWork=mode==='works'&&workNameCounts.get(normalizeMusicLabel(row.name))>1;return {...row,albums:new Set(row.tracks.map(track=>track.album).filter(Boolean)).size,
   previews:row.tracks.filter(track=>previewFor(track)?.url).length,
   mp3:row.tracks.filter(track=>track.localFile).length,
   missingAudio:row.tracks.filter(track=>!track.localFile&&!previewFor(track)?.url).length,
   types:[...new Set(row.tracks.flatMap(track=>track.playlists.filter(tag=>screenTags.includes(tag))))],
   ...(mode==='works'?{poster:ambiguousWork?null:lookupWorkPoster(row.name)||null,releaseYear:ambiguousWork?null:workReleaseYear(row.name)}:{})
  };}).sort((a,b)=>compareMusicLabels(a.name,b.name)||compareMusicLabels(a.artist,b.artist));
 }
 const browseLabel=row=>typeof row==='string'?row:(row.name||row.title||'');
 function browseAlpha(rows){
  const counts=alphabetCounts(rows,browseLabel);
  return '<div class="music-library-actions music-alpha" role="group" aria-label="Navigation alphabétique" style="position:sticky;top:0;z-index:4;display:flex;flex-wrap:nowrap;overflow-x:auto;background:#111;padding:.35rem 0">'+MUSIC_ALPHABET.map(letter=>{
   const count=letter==='TOUS'?rows.length:counts[letter];
   return '<button type="button" class="btn ghost" data-library="browse-letter" value="'+letter+'" aria-pressed="'+(browseLetter===letter)+'" '+(!count&&letter!=='TOUS'?'disabled':'')+' title="'+letter+' · '+format.format(count)+'">'+letter+'</button>';
  }).join('')+'</div>';
 }
 function browseFiltered(rows){
  const selected=filterMusicAlphabet(rows,browseLetter,browseLabel),needle=normalizeMusicLabel(browseQuery);
  return selected.filter(row=>{
   if(typeof row==='string')return !needle?true:normalizeMusicLabel(row).includes(needle);
   const textForTrack=track=>{if(!browseTextCache.has(track))browseTextCache.set(track,[musicSearchText(track),...(track.genres||[]).map(label),...(track.origins||[]).map(label),...(track.playlists||[]).map(label)].join(' '));return browseTextCache.get(track);};
   const related=typeof row.title==='string'?[row]:row.tracks||((row.id&&browseMode==='playlists')?(browseTracksCache||[]).filter(track=>track.playlists.includes(row.id)):[]);
   const passesFilters=!Object.values(browseFilters).some(Boolean)||related.some(track=>musicTrackMatchesFilters(track,browseFilters,Boolean(previewFor(track)?.url)));
   if(!passesFilters)return false;
   if(!needle)return true;
   const searchable=typeof row.title==='string'?textForTrack(row):[row.name,row.artist,row.year,row.kind,row.group,...related.map(textForTrack)].join(' ');
   return musicSearchMatches(searchable,browseQuery);
  });
 }
 function browseFilterControls(){
  const tracks=browseTracksCache||[], controls=[];
  const options=(key,title,values)=>{if(values.length)controls.push('<label>'+title+' <select data-library="browse-filter" data-filter="'+key+'"><option value="">Tous</option>'+values.map(([value,name])=>'<option value="'+escape(value)+'" '+(browseFilters[key]===value?'selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label>');};
  const names=(values)=>[...new Map(values.filter(Boolean).map(value=>[normalizeMusicLabel(value),value])).values()].sort((a,b)=>compareMusicLabels(label(a),label(b)));
  const genres=names(tracks.flatMap(track=>track.genreLabels||track.genres||[]));
  const origins=names(tracks.flatMap(track=>track.originLabels||track.origins||[]));
  options('artist','Artiste',names(tracks.map(track=>track.artist)).map(value=>[value,value]));
  options('album','Album',names(tracks.map(track=>track.album)).map(value=>[value,value]));
  const decades=[...new Set(tracks.map(track=>Number(track.year||0)).filter(year=>year>0).map(year=>String(Math.floor(year/10)*10)))].sort((a,b)=>Number(a)-Number(b));
  const years=[...new Set(tracks.map(track=>Number(track.year||0)).filter(year=>year>0))].sort((a,b)=>a-b);
  options('genre','Genre',genres.map(value=>[value,label(value)]));
  options('origin','Origine',origins.map(value=>[value,label(value)]));
  options('year','Année',years.map(value=>[String(value),String(value)]));
  options('decade','Décennie',decades.map(value=>[value,value+'–'+(Number(value)+9)]));
  const playlistNames=new Map((summary.categories||[]).flatMap(group=>group.playlists.map(item=>[item.id,item.name])));
  for(const item of summary.playlists||[])playlistNames.set(item.id,item.name);
  const playlistIds=[...new Set([...tracks.flatMap(track=>track.playlists||[]),browseFilters.playlist].filter(Boolean))].filter(id=>playlistNames.has(id));
  if(!root.querySelector('[data-browse-content]'))options('playlist','Playlist',playlistIds.map(id=>[id,playlistNames.get(id)]));
  if(tracks.some(track=>Object.hasOwn(track,'versionType')))options('version','Version',names(tracks.map(track=>track.versionType)).map(value=>[value,versionLabels[value]||label(value)]));
  if(tracks.some(track=>Object.hasOwn(track,'language')))options('language','Langue',names(tracks.map(track=>track.language)).map(value=>[value,label(value)]));
  const gameValues=names(tracks.flatMap(track=>track.games||track.compatibleGames||[]));
  options('game','Jeu compatible',gameValues.map(value=>[value,label(value)]));
  const numericOptions=(key,title,fields)=>{
   const values=[...new Set(tracks.map(track=>fields.map(field=>track[field]).find(value=>value!==undefined&&value!==null&&value!=='')).filter(value=>value!==undefined&&value!==null&&value!==''))].sort((a,b)=>Number(a)-Number(b));
   options(key,title,values.map(value=>[String(value),String(value)]));
  };
  numericOptions('popularity','Popularité',['popularity','popularityScore']);
  numericOptions('difficulty','Difficulté',['difficulty','difficultyScore']);
  const has=(...keys)=>tracks.some(track=>keys.some(key=>Object.hasOwn(track,key)));
  if(has('localFile'))options('mp3','MP3',[['available','Disponible'],['missing','Manquant']]);
  if(has('preview','audioPreview','audioReviewed'))options('preview','Extrait',[['available','Disponible'],['missing','Manquant']]);
  if(has('artwork','cover','coverUrl'))options('cover','Pochette',[['available','Disponible'],['missing','Manquante']]);
  if(has('manualMusicVerified','audioReviewed','metadataVerified'))options('verified','Vérification',[['verified','Vérifiée'],['unverified','À vérifier']]);
  if(!controls.length)return '';
  const count=Object.values(browseFilters).filter(Boolean).length;
  return '<details class="music-library-filter-panel"><summary>Filtres avancés'+(count?' · '+count+' actif(s)':'')+'</summary><div class="music-library-actions">'+controls.join('')+(count?button('Réinitialiser les filtres','browse-filter-clear'):'')+'</div></details>';
 }
 function browseColumnControls(){
  return '<details class="music-library-filter-panel"><summary>Colonnes visibles</summary><div class="music-library-actions">'+[['title','Titre'],...browseColumnChoices].map(([key,title])=>'<label><input type="checkbox" data-library="browse-column" value="'+key+'" '+(browseColumns.has(key)?'checked':'')+(key==='title'?' disabled':'')+'> '+title+'</label>').join('')+'</div></details>';
 }
 function browseCompareMarkup(){
  if(!browseCompareOpen||browseSelection.size<2||browseSelection.size>4)return '';
  const tracks=(browseTracksCache||[]).filter(track=>browseSelection.has(track.id));
  const fields=[['Artiste',track=>track.artist],['Album',track=>track.album],['Année',track=>track.year],['Genre',track=>(track.genreLabels||track.genres||[]).map(label).join(', ')],['Origine',track=>(track.originLabels||track.origins||[]).map(label).join(', ')],['Version',track=>track.versionType],['ISRC',track=>track.isrc],['MP3 local',track=>track.localFile?'Disponible':'Absent'],['Extrait',track=>previewFor(track)?.url?'Disponible':'Absent'],['État de vérification',track=>track.audioReviewed?'Vérifié':track.audioStatus||'À vérifier']];
  return '<section class="music-library-filter-panel" aria-label="Comparaison des références"><h2>Comparer les références</h2><div style="overflow-x:auto"><table><thead><tr><th scope="col">Information</th>'+tracks.map(track=>'<th scope="col">'+escape(track.title)+'</th>').join('')+'</tr></thead><tbody>'+fields.map(([title,get])=>'<tr><th scope="row">'+title+'</th>'+tracks.map(track=>'<td>'+escape(get(track)||'Non renseigné')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+button('Fermer la comparaison','browse-compare-close')+'</section>';
 }
 function browseVerificationMarkup(){
  if(!browseReviewOpen||!browseSelection.size)return '';
  const selected=(browseTracksCache||[]).filter(track=>browseSelection.has(track.id));
  const rows=selected.map(track=>({track,missing:musicTrackMissingFields(track,Boolean(previewFor(track)?.url))}));
  const needsReview=rows.filter(row=>row.missing.length).length;
  return '<section class="music-library-filter-panel" aria-label="Préparation des vérifications"><h2>Vérifications préparées</h2><p>'+format.format(selected.length)+' référence(s) sélectionnée(s) · '+format.format(needsReview)+' avec au moins une information à contrôler.</p><p class="mini">Cette liste est calculée à partir des informations présentes. Elle ne lance aucune recherche externe et ne modifie aucune fiche.</p><ul class="music-library-tracks">'+rows.map(({track,missing})=>'<li data-review-track="'+escape(track.id)+'"><div><strong>'+escape(track.title||'Titre non renseigné')+'</strong><span>'+escape(track.artist||'Artiste non renseigné')+'</span><small>'+escape(missing.length?missing.join(' · '):'Aucun manque détecté dans les champs suivis')+'</small></div></li>').join('')+'</ul><div class="row">'+button('Exporter cette liste','browse-review-export')+button('Fermer','browse-review-close')+'</div></section>';
 }
 function browseBulkPlaylistControls(){
  const editable=summary.manualMusicTags||[];
  if(!editable.length)return '';
  return '<div class="music-library-actions" aria-label="Actions groupées"><label>Playlist <select data-library="browse-bulk-playlist"><option value="">Choisir une playlist</option>'+editable.map(id=>'<option value="'+escape(id)+'">'+escape(label(id))+'</option>').join('')+'</select></label>'+button('Ajouter les titres sélectionnés','browse-bulk-add','',browseSelection.size?'':'disabled')+button('Retirer les titres sélectionnés','browse-bulk-remove','',browseSelection.size?'':'disabled')+'</div><p class="mini">Ces actions modifient uniquement les associations manuelles. Les chansons et leurs fichiers restent dans la bibliothèque.</p>';
 }
 function libraryLocalId(track){
  const id=track.preview?.id;
  return track.localFile&&typeof id==='string'&&id.startsWith('local-')?id.slice(6):null;
 }
 function libraryBadge(name,state){
  const labels={available:'Disponible',missing:'Manquant',review:'À vérifier',unknown:'État non chargé',na:'Non applicable'};
  return '<span class="music-track-badge music-track-badge--'+state+'" title="'+name+' : '+labels[state]+'" aria-label="'+name+' : '+labels[state]+'">'+name+' <span aria-hidden="true">'+({available:'✓',missing:'−',review:'!',unknown:'?',na:'–'}[state])+'</span></span>';
 }
 function libraryAnalysisState(track){
  if(!track.localFile)return 'na';
  const id=libraryLocalId(track);
  return libraryAnalysis.has(id)?(libraryAnalysis.get(id)?'available':'missing'):'unknown';
 }
 function libraryLyricsState(track){
  if(!track.localFile)return 'na';
  const item=libraryLyrics.get(libraryLocalId(track));
  return !item?'unknown':item.available?'available':item.status==='Paroles manquantes'?'missing':'review';
 }
 async function loadLibraryStatuses(){
  if(!summary.localAudio||libraryAnalysisReady)return;
  if(libraryStatusLoading)return libraryStatusLoading;
  const tracks=browseTracksCache||[];
  if(!tracks.length){
   libraryAnalysisReady=!tracks.some(track=>track.localFile);
   libraryStatusAttempted=true;
   if(root.querySelector('[data-browse-content]'))renderBrowser();
   return;
  }
  libraryStatusLoading=(async()=>{
   try{
     const status=await request('/api/library/music-studio?action=library-status');
     if(!Array.isArray(status.tracks)||!Array.isArray(status.quality)||!Array.isArray(status.lyrics))throw Error('État compact indisponible');
     libraryAnalysis=new Map(status.tracks.map(t=>[t.id,Boolean(t.analysis)]));libraryLyrics=new Map(status.lyrics.map(t=>[t.localId,t]));libraryQuality=new Map(status.quality.map(t=>[t.id,t]));
     libraryAnalysisReady=true;libraryStatusAttempted=true;
     if(root.querySelector('[data-browse-content]'))renderBrowser();
     return;
    }catch{/* Compatibilité avec les installations précédentes. */}
    if(!tracks.some(libraryLocalId)){libraryAnalysisReady=!tracks.some(t=>t.localFile);libraryStatusAttempted=true;if(root.querySelector('[data-browse-content]'))renderBrowser();return;}
    const pages=async(url,size,consume)=>{
    const first=await request(url+'0');first.tracks.forEach(consume);
    for(let offset=size;offset<first.total;offset+=size*4){
     const positions=Array.from({length:4},(_,i)=>offset+i*size).filter(n=>n<first.total);
     const batch=await Promise.all(positions.map(n=>request(url+n)));
     for(const page of batch)page.tracks.forEach(consume);
    }
   };
   const analyses=new Map(),lyrics=new Map();
   const outcomes=await Promise.allSettled([
    pages('/api/library/music-studio?action=list&offset=',30,t=>analyses.set(t.id,Boolean(t.analysis?.profile&&t.analysis?.detail))),
    pages('/api/library/karaoke?offset=',100,t=>lyrics.set(t.localId,{available:t.available,status:t.status}))
   ]);
   libraryStatusAttempted=true;
   if(outcomes[0].status==='fulfilled'){libraryAnalysis=analyses;libraryAnalysisReady=true;}
   if(outcomes[1].status==='fulfilled')libraryLyrics=lyrics;
   if(root.querySelector('[data-browse-content]'))renderBrowser();
  })().finally(()=>{libraryStatusLoading=null;});
  return libraryStatusLoading;
 }
 function libraryHasExcerpt(track){return libraryQuality.has(track.id)?Boolean(libraryQuality.get(track.id).excerpt):Boolean(previewFor(track)?.url);}
 function libraryNeedsReview(track){return libraryQuality.has(track.id)?Boolean(libraryQuality.get(track.id).review):musicTrackMissingFields(track,libraryHasExcerpt(track)).length>0;}
 function libraryChipMatches(track,chip=libraryChip){
  if(chip==='cover')return musicTrackMatchesFilters(track,{cover:'missing'},libraryHasExcerpt(track));
  if(chip==='excerpt')return !libraryHasExcerpt(track);
  if(chip==='mp3')return !track.localFile;
  if(chip==='analysis')return libraryAnalysisState(track)==='missing';
  if(chip==='lyrics')return libraryLyricsState(track)==='missing';
  if(chip==='review')return libraryNeedsReview(track);
  if(chip==='incomplete')return libraryNeedsReview(track)||!track.localFile||!libraryHasExcerpt(track)||libraryAnalysisState(track)==='missing'||libraryLyricsState(track)==='missing';
  return true;
 }
 function libraryPills(){
  const tracks=browseFiltered(browseTracksCache||[]);
  const items=[['Tous','all'],['Incomplets','incomplete'],['Sans pochette','cover'],['Sans extrait','excerpt'],['Sans MP3','mp3'],['Sans analyse','analysis'],['Sans paroles','lyrics'],['À vérifier','review']];
  return '<div class="music-library-pills" aria-label="Filtres rapides">'+items.map(([name,key])=>{const count=['analysis','lyrics'].includes(key)&&!libraryAnalysisReady?(libraryStatusAttempted?'Indisponible':'…'):format.format(tracks.filter(t=>libraryChipMatches(t,key)).length);return button(name+' · '+count,'library-chip',key,'aria-pressed="'+(key===libraryChip||key==='all'&&!libraryChip)+'"');}).join('')+'</div>';
 }
 function libraryBulkActions(){
  if(!browseSelection.size||!summary.localAudio)return '';
  return '<div class="music-library-selection-bar" role="group" aria-label="Actions sur les titres sélectionnés"><strong>'+format.format(browseSelection.size)+' titre(s) sélectionné(s)</strong>'+button('Analyser','library-treatment','complete-selection')+button('Chercher la pochette','library-treatment','artwork')+button('Affiche','library-treatment','poster')+button('Paroles','library-treatment','lyrics')+button('Vérifier','library-treatment','verify')+button('Supprimer la sélection','browse-delete')+button('Tout désélectionner','browse-clear')+'</div>';
 }
 function libraryCategoryOptions(){
  const built=(summary.categories||[]).map(g=>'<optgroup label="'+escape(g.name)+'">'+g.playlists.filter(p=>p.id!=='mix').map(p=>'<option value="'+escape(p.id)+'">'+escape(p.name)+'</option>').join('')+'</optgroup>').join('');
  const custom=(summary.playlists||[]).filter(p=>p.id!=='mix');
  return built+(custom.length?'<optgroup label="Playlists personnelles">'+custom.map(p=>'<option value="'+escape(p.id)+'">'+escape(p.name)+'</option>').join('')+'</optgroup>':'');
 }
 function libraryCompleteMarkup(){
  return '<dialog class="music-library-complete music-compact-dialog" data-library-complete><h2>Vérifier et compléter</h2><p>Le studio croise les sources disponibles. Les validations manuelles sont conservées.</p><label>Périmètre <select data-library-treatment-scope><option value="all">Toute la bibliothèque</option><option value="category">Une catégorie ou playlist</option><option value="filtered">Résultats affichés</option><option value="selection">Titres sélectionnés</option><option value="single">Ce titre</option></select></label><label data-library-category-wrap hidden>Catégorie ou playlist <select data-library-treatment-category><option value="">Choisir</option>'+libraryCategoryOptions()+'</select></label><label>Traitement <select data-library-treatment-kind><option value="complete">Analyse complète</option><option value="analysis">Analyse audio des MP3</option><option value="advanced">Analyse approfondie (moteur externe)</option><option value="artwork">Pochettes</option><option value="audio">Extraits</option><option value="poster">Affiches</option><option value="metadata">Informations musicales</option><option value="classification">Classification</option><option value="lyrics">Paroles</option><option value="verify">Vérifications</option><option value="duplicates">Doublons</option></select></label><label><input type="checkbox" data-library-lyrics-authorized> Je confirme avoir le droit d’utiliser les paroles recherchées</label><p data-library-treatment-estimate role="status"></p><p class="mini">Avec votre autorisation, les paroles manquantes sont recherchées et enregistrées comme brouillons. La synchronisation reste à vérifier dans Karaoké.</p><div class="row">'+button('Annuler','library-complete')+button('Lancer le traitement','library-treatment','launch')+'</div></dialog>';
 }
 function libraryTreatmentEstimate(){
  const panel=root.querySelector('[data-library-complete]');if(!panel)return;
  const scope=panel.querySelector('[data-library-treatment-scope]').value;
  panel.querySelector('[data-library-category-wrap]').hidden=scope!=='category';
  const tracks=browseTracksCache||[],value=panel.querySelector('[data-library-treatment-category]').value;
  const n=scope==='selection'?tracks.filter(t=>browseSelection.has(t.id)).length:scope==='single'?Number(Boolean(librarySingleId)):scope==='filtered'?(root.querySelector('.mdesk')?desk.filtered():editorBrowseRows).length:scope==='category'?null:tracks.length;
  panel.querySelector('[data-library-treatment-estimate]').textContent=n===null?(value?'Le périmètre sera calculé avant confirmation.':'Choisissez une catégorie ou une playlist.'):(format.format(n)+' titre(s) dans le périmètre · seuls les éléments incomplets seront traités.');
 }
 function openLibraryTreatment(scope='all',kind='complete',id=''){
  const panel=root.querySelector('[data-library-complete]');if(!panel)return;
  if(panel.open){panel.close();return;}
  librarySingleId=id;
  panel.querySelector('[data-library-treatment-scope]').value=scope;
  panel.querySelector('[data-library-treatment-scope] option[value="single"]').disabled=!id;
  panel.querySelector('[data-library-treatment-kind]').value=kind;panel.querySelector('[data-library-lyrics-authorized]').checked=libraryLyricsAuthorized;
  if(scope==='category'&&browseFilters.playlist)panel.querySelector('[data-library-treatment-category]').value=browseFilters.playlist;
  libraryTreatmentEstimate();panel.showModal();
 }
 async function libraryScopedTracks(scope){
  const tracks=browseTracksCache||[];
  if(scope==='all')return tracks;
  if(scope==='filtered'&&root.querySelector('.mdesk'))return desk.filtered();
   if(scope==='single')return tracks.filter(t=>t.id===librarySingleId);
  if(scope==='selection')return tracks.filter(t=>browseSelection.has(t.id));
  if(scope==='category'){
   const playlistId=root.querySelector('[data-library-treatment-category]')?.value;
   if(!playlistId)throw Error('Choisissez une catégorie ou une playlist.');
   if(playlistId==='mix')return tracks;
   const rows=[];let next=0;
   do{const page=await request('/api/library/tracks?catalog=1&offset='+next+'&q=&sort=title&excluded=0&playlist='+encodeURIComponent(playlistId));rows.push(...page.tracks);next=page.next;}while(next!==null);
   return rows;
  }
  if(!['titles','search'].includes(browseMode)&&!browseDetail)throw Error('Ouvrez une liste de titres avant de lancer le traitement.');
  return editorBrowseRows.slice();
 }
 async function refreshLibrary(){
  if(!root.querySelector('[data-browse-content]'))return;
  await loadSummary();await getBrowseTracks();if(libraryStatusLoading)await libraryStatusLoading;libraryAnalysisReady=false;libraryStatusAttempted=false;renderBrowser();void loadLibraryStatuses();
 }
 function libraryTaskMessage(value){
  const node=root.querySelector('[data-library-task-status]');if(node)node.textContent=value;
 }
 async function libraryAnalyze(tracks,all=false){
  const ids=tracks.filter(t=>t.localFile&&libraryAnalysisState(t)!=='available').map(t=>t.id);
  if(!ids.length&&!all){libraryTaskMessage('Aucun MP3 incomplet connu dans ce périmètre.');return;}
  const batches=all?[null]:Array.from({length:Math.ceil(ids.length/500)},(_,i)=>ids.slice(i*500,i*500+500));
  const endpoint='/api/library/automation';
  for(let i=0;i<batches.length;i++){
   const before=await request(endpoint);
   if(before.tasks.some(t=>t.kind==='analysis'&&!['done','cancelled','error'].includes(t.status)))throw Error('Une analyse MP3 est déjà en cours. Consultez Automatisation.');
   const selected=batches[i];
   if(selected){const targets=await request('/api/library/music-studio','POST',{action:'analysis-targets',ids:selected});if(!targets.ids.length)continue;}
   const job=await request(endpoint,'POST',{action:'enqueue',kind:'analysis',scope:all?'all':'selection',...(selected?{ids:selected}:{})});
   const task=job.tasks.find(t=>t.kind==='analysis'&&!before.tasks.some(old=>old.id===t.id));
   if(!task)throw Error('Le serveur n’a pas enregistré une nouvelle analyse.');
   libraryTaskId=task.id;
   const controls=root.querySelector('[data-library-analysis-controls]');if(controls)controls.hidden=false;
   while(root.isConnected){
    const state=await request(endpoint),current=state.tasks.find(t=>t.id===task.id);
    if(!current)throw Error('Tâche MP3 introuvable.');
    libraryTaskMessage('Analyse MP3 · lot '+(i+1)+' / '+batches.length+' · '+({queued:'En attente',running:'En cours',paused:'En pause',done:'Terminée',cancelled:'Arrêtée',error:'Erreur'}[current.status]||current.status)+(current.report?' · '+(current.report.analyzed||0)+' analysés · '+(current.report.skipped||0)+' déjà traités':''));
    if(current.status==='done')break;
    if(current.status==='cancelled')return;
    if(current.status==='error')throw Error(current.error||'Analyse interrompue.');
    await new Promise(resolve=>setTimeout(resolve,3000));
   }
   if(!root.isConnected)return;
   libraryTaskId='';
   options.invalidate();invalidateBrowse();await refreshLibrary();
  }
  libraryTaskMessage('Analyse des MP3 terminée.');
 }
 async function libraryTreatment(kind){
  if(libraryTaskBusy)throw Error('Un traitement est déjà en cours.');
  if(root.querySelector('[data-library-card-pane] .music-editor')&&!discardCardDraft())return;
  const panel=root.querySelector('[data-library-complete]');
  const scope=kind==='launch'?panel.querySelector('[data-library-treatment-scope]').value:'selection';
  if(kind==='launch')kind=panel.querySelector('[data-library-treatment-kind]').value;
  libraryTaskBusy=true;
  try{
  const tracks=[...new Map((await libraryScopedTracks(scope)).map(t=>[t.id,t])).values()];
  if(!tracks.length)throw Error('Aucun titre dans ce périmètre.');
  const lyricsAuthorized=Boolean(panel?.querySelector('[data-library-lyrics-authorized]')?.checked);libraryLyricsAuthorized=lyricsAuthorized;
  if(kind==='lyrics'&&!lyricsAuthorized){throw Error('Confirmez votre droit d’utiliser les paroles avant de les rechercher.');}
  const lyrics=(['complete','verify','lyrics'].includes(kind))&&lyricsAuthorized;
  const fields=kind==='complete'||kind==='verify'?Object.keys(verificationNames):kind==='metadata'?['identity','album','year','genre','identifiers']:Object.hasOwn(verificationNames,kind)?[kind]:[];
  const analysis=kind==='complete'?'auto':kind==='analysis'||lyrics?'basic':kind==='advanced'?'advanced':null;
  const duplicates=kind==='complete'||kind==='duplicates';
  if(!fields.length&&!analysis&&!duplicates&&!lyrics)throw Error('Traitement inconnu.');
  const labelText=scope==='single'?tracks[0].title:scope==='category'?panel.querySelector('[data-library-treatment-category]').selectedOptions[0]?.textContent:scope==='all'?'Bibliothèque complète':scope==='filtered'?'Résultats affichés':'Sélection';
  if(!confirm('Lancer le traitement des éléments incomplets de '+format.format(tracks.length)+' titre(s) dans ce périmètre'+(scope==='selection'?' (y compris les titres sélectionnés hors filtre)':'')+' ?'))return;
   const result=await request('/api/library/automation','POST',{action:'enqueue-library',scope:'selection',ids:tracks.map(t=>t.id),fields,analysis,duplicates,lyrics,lyricsAuthorized,immediate:scope==='single',label:labelText});
   panel?.close();message(result.enqueueResult?.added===0?'Ce traitement est déjà dans la file.':result.enqueueResult?.covered?'Traitement ajouté pour les éléments non encore planifiés.':'Traitement ajouté à la file du serveur. Vous pouvez continuer à utiliser la bibliothèque.');await refreshLibraryQueue();
  }finally{libraryTaskBusy=false;}
 }
 async function libraryAnalyzeTrack(id){
  const track=(browseTracksCache||[]).find(t=>t.id===id);if(!track)throw Error('Titre inconnu.');
  if(libraryTrackTasks.get(id)==='running')return;
  const lyrics=libraryLyricsAuthorized&&Boolean(track.localFile)&&libraryLyricsState(track)!=='available';
  const analysis=track.localFile&&libraryAnalysisState(track)!=='available'?'auto':null;
  libraryTrackTasks.set(id,'running');
  let data;try{data=await request('/api/library/automation','POST',{action:'enqueue-library',scope:'selection',ids:[id],fields:Object.keys(verificationNames),analysis,duplicates:true,lyrics,lyricsAuthorized:lyrics,immediate:true,label:track.title});}catch(error){libraryTrackTasks.delete(id);throw error;}
  libraryTrackTasks.set(id,'queued');renderBrowser();
  message(data.enqueueResult?.added===0?'Ce titre est déjà dans la file de traitements.':data.evening?'Analyse prioritaire demandée : une soirée ou un traitement local est en cours.':'Analyse de '+track.title+' lancée en priorité.');
  await refreshLibraryQueue();
 }
 async function refreshLibraryQueue(){
  if(libraryQueueBusy||!root.isConnected||!root.querySelector('[data-library-queue]'))return;
  libraryQueueBusy=true;
  try{
   const data=await request('/api/library/automation?compact=1');
   if(!Array.isArray(data.tasks))return;
   const node=root.querySelector('[data-library-queue]');if(!node)return;
   const labels={verify:'Vérifications',analysis:'Analyse MP3','analysis-advanced':'Analyse approfondie',duplicates:'Doublons',lyrics:'Recherche de paroles',audio:'Extraits',images:'Pochettes et affiches',metadata:'Métadonnées',classification:'Classification',playlists:'Actualisation des playlists'};
   const states={queued:'En attente',running:'En cours',paused:'En pause',done:'Terminé',cancelled:'Arrêté',error:'Erreur'};
   const changed=libraryQueueInitialized&&data.tasks.some(t=>['done','error','cancelled'].includes(t.status)&&libraryQueueSeen.get(t.id)!==t.status);
   const previous=JSON.stringify([...libraryTrackTasks]);libraryTrackTasks=new Map();
   for(const t of data.tasks)if(t.trackId&&['queued','running','paused','error'].includes(t.status)){const old=libraryTrackTasks.get(t.trackId);if(!old||t.status==='running'||old==='paused'&&t.status==='queued')libraryTrackTasks.set(t.trackId,t.status);}
   if(previous!==JSON.stringify([...libraryTrackTasks])&&root.querySelector('[data-browse-content]')&&browseTracksCache)renderBrowser();
   libraryQueueInitialized=true;libraryQueueSeen=new Map(data.tasks.map(t=>[t.id,t.status]));
   const fieldLabels={audio:'Extrait',mp3:'MP3',artwork:'Pochette',poster:'Affiche',identity:'Crédits',album:'Album',year:'Année',genre:'Genre',identifiers:'Identifiants',classification:'Classification'};
   const rowLabels={verified:'Importé',review:'À vérifier',missing:'Manquant','temporary-error':'Erreur temp.',skipped:'Ignoré'};
   const openDetails=new Set([...node.querySelectorAll('details[data-queue-detail][open]')].map(d=>d.dataset.queueDetail));
   const activeFilters=new Map([...node.querySelectorAll('[data-queue-detail]')].map(d=>[d.dataset.queueDetail,d.dataset.queueFilter||'all']));
   const renderJobResults=t=>{
    const rows=Array.isArray(t.job?.results)?t.job.results.slice().reverse():[];
    if(!rows.length)return '';
    const filter=activeFilters.get(t.id)||'all';
    const filtered=rows.filter(r=>filter==='all'||(filter==='missing'?['missing','temporary-error'].includes(r.status):r.status===filter));
    const counts={all:rows.length,missing:rows.filter(r=>['missing','temporary-error'].includes(r.status)).length,review:rows.filter(r=>r.status==='review').length,verified:rows.filter(r=>r.status==='verified').length};
    const fmt=list=>list.map(f=>fieldLabels[f]||f).join(', ');
    const reason=r=>Object.entries(r.details||{}).map(([f,d])=>(fieldLabels[f]||f)+' : '+d).join(' · ');
    return '<details data-queue-detail="'+escape(t.id)+'" data-queue-filter="'+escape(filter)+'" '+(openDetails.has(t.id)?'open':'')+'><summary>Détail des titres ('+rows.length+(t.job?.queueLength>rows.length?' derniers':'')+')</summary><div class="row">'
     +['all','missing','review','verified'].map(k=>'<button type="button" class="btn '+(filter===k?'primary':'ghost')+'" data-library="queue-filter" value="'+escape(t.id+'|'+k)+'">'+({all:'Tous',missing:'Manquants',review:'À vérifier',verified:'Confirmés'}[k])+' ('+counts[k]+')</button>').join('')
     +'</div><div class="music-queue-results">'
     +(filtered.map(r=>'<p><strong>'+escape((r.artist?r.artist+' — ':'')+r.title)+'</strong> · '+escape(rowLabels[r.status]||r.status)
      +(r.imported?.length?' · Importé : '+escape(fmt(r.imported)):'')
      +(r.review?.length?' · À vérifier : '+escape(fmt(r.review)):'')
      +(r.missing?.length?' · Manquant : '+escape(fmt(r.missing)):'')
      +(reason(r)?'<br><small>'+escape(reason(r))+'</small>':'')
      +' '+button('Ouvrir la fiche','verification-results',r.id)+'</p>').join('')||'<p><small>Aucun titre pour ce filtre.</small></p>')
     +'</div></details>';
   };
   const active=data.tasks.filter(t=>['queued','running','paused','error'].includes(t.status)),recent=data.tasks.filter(t=>['done','cancelled'].includes(t.status)).slice(0,20);
   const progressText=j=>(Number.isInteger(j.queueLength)?j.cursor+'/'+j.queueLength+' titres · ':'')+j.processed+'/'+j.total+' contrôles'+(Number.isInteger(j.scopeCount)?' (sur '+j.scopeCount+' titres du périmètre)':'');
   const latest=active.find(t=>t.kind==='verify'&&t.status==='running')||active.find(t=>t.kind==='verify')||data.tasks.find(t=>t.kind==='verify'&&t.job);
   const report=latest?' · '+(latest.libraryBatch?.label||'Vérifications')+' · '+(states[latest.status]||latest.status)+' : '+(latest.job?progressText(latest.job)+' · '+latest.job.recovered+' confirmés · '+latest.job.review+' à vérifier · '+latest.job.failed+' échecs':latest.scopeCount?latest.scopeCount+' titres dans le périmètre':'Préparation du périmètre') : '';
   node.innerHTML='<details class="music-queue-panel" '+(node.querySelector('details.music-queue-panel')?.open?'open':'')+'><summary>Traitements · '+active.filter(t=>t.status==='running').length+' en cours · '+active.filter(t=>t.status==='queued').length+' en attente · '+active.filter(t=>t.status==='paused'||t.status==='error').length+' en pause ou en erreur'+escape(report)+'</summary><div class="music-queue-content">'+(data.paused?'<p>Pause générale active. Les analyses individuelles demandées restent prioritaires.</p>'+button('Reprendre les traitements','library-queue-resume-all'):'')+button('Effacer l’historique terminé','library-queue-clear-history')+(data.evening?'<p>Traitements suspendus pendant une soirée ou un traitement local</p>':'')+([...active,...recent].map(t=>{const done=t.job?(t.job.cursor??t.job.processed):t.cursor||0,total=t.job?(t.job.queueLength??t.job.total):t.total||0;
    return '<article><div><strong>'+escape((t.libraryBatch?.label?t.libraryBatch.label+' · ':'')+(labels[t.kind]||t.kind))+'</strong><span>'+escape(states[t.status]||t.status)+'</span></div>'+(total?'<progress max="'+total+'" value="'+done+'"></progress><small>'+escape(t.job?progressText(t.job):done+' / '+total)+'</small>':t.job?'<small>'+escape(progressText(t.job))+'</small>':t.scopeCount?'<small>'+t.scopeCount+' titres dans le périmètre</small>':'')+(t.report?'<small>'+escape(t.kind==='duplicates'?(t.report.duplicates||0)+' doublons à examiner':t.kind==='lyrics'?(t.report.found||0)+' brouillons · '+(t.report.missing||0)+' introuvables · '+(t.report.failed||0)+' échecs':(t.report.analyzed||0)+' analysés · '+(t.report.failed||0)+' échecs')+'</small>':'')+(t.job?'<small>'+t.job.recovered+' confirmés · '+t.job.review+' à vérifier · '+t.job.failed+' échecs</small>':'')+(t.status==='paused'&&t.pauseReason?'<p>'+escape(t.pauseReason+(t.autoResumeAt?' Reprise automatique prévue à '+new Date(t.autoResumeAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''))+'</p>':t.error?'<p>'+escape(t.error)+'</p>':'')+renderJobResults(t)+(t.trackId?button('Voir les résultats','verification-results',t.trackId):'')+(['running','queued'].includes(t.status)?button('Pause','library-queue-pause',t.id):'')+(['paused','error'].includes(t.status)?button('Reprendre','library-queue-resume',t.id):'')+(!['done','cancelled'].includes(t.status)?button('Arrêter','library-queue-cancel',t.id):'')+button(t.removeWhenCleaned?'Suppression en cours':'Supprimer','library-queue-delete',t.id,t.removeWhenCleaned?'disabled':'')+'</article>';
   }).join('')||'<p>Aucun traitement enregistré</p>')+'</div></details>';
   if(changed){clearTimeout(libraryRefreshTimer);libraryRefreshTimer=setTimeout(async()=>{if(!root.isConnected||!root.querySelector('[data-browse-content]')||browseBusy)return;try{options.invalidate();invalidateBrowse();await refreshLibrary();}catch(error){message(error.message);}},1800);}
  }catch(error){const node=root.querySelector('[data-library-queue]');if(node&&!node.querySelector('summary'))node.textContent='File de traitements indisponible';}
  finally{libraryQueueBusy=false;}
 }
 function startLibraryQueue(){
  clearInterval(libraryQueueTimer);void refreshLibraryQueue();
  libraryQueueTimer=setInterval(()=>{if(!root.isConnected||!root.querySelector('[data-library-queue]')){clearInterval(libraryQueueTimer);return;}void refreshLibraryQueue();},4000);
 }
 function browseTrackList(tracks){
  const one=track=>'<li class="music-library-title-row" data-track-row="'+escape(track.id)+'"><label class="music-track-select"><input type="checkbox" data-library="browse-select" value="'+escape(track.id)+'" '+(browseSelection.has(track.id)?'checked':'')+' aria-label="Sélectionner '+escape(track.title)+'"></label>'+(browseColumns.has('cover')?(track.artwork?'<img class="browse-column-cover" src="'+escape(track.artwork)+'" alt="" width="34" height="34" loading="lazy">':'<span class="browse-column-cover music-cover-placeholder" aria-hidden="true">♪</span>'):'<span></span>')+
   '<div class="music-track-identity">'+(summary.localAudio?'<button class="music-track-title" data-library="edit-music" value="'+escape(track.id)+'"><strong>'+escape(track.title)+'</strong></button>':'<strong>'+escape(track.title)+'</strong>')+(browseColumns.has('artist')?'<span class="browse-column-artist">'+escape(track.artist)+'</span>':'')+(browseColumns.has('album')?'<small class="browse-column-album">'+escape(track.album||'Album non renseigné')+'</small>':'')+(browseColumns.has('genre')?'<small class="browse-column-genre">'+escape((track.genreLabels||track.genres||[]).map(label).join(', ')||'Genre non renseigné')+'</small>':'')+(browseColumns.has('version')?'<small class="browse-column-version">'+escape(track.versionType||'Version non renseignée')+'</small>':'')+(browseColumns.has('resources')?'<small class="browse-column-resources">'+escape(trackStatus(track))+'</small>':'')+'</div><span class="browse-column-year">'+(browseColumns.has('year')?(track.year||'—'):'')+'</span><div class="music-track-badges">'+libraryBadge('Pochette',musicTrackMatchesFilters(track,{cover:'available'})?'available':'missing')+libraryBadge('Extrait',libraryHasExcerpt(track)?'available':'missing')+libraryBadge('MP3',track.localFile?'available':'missing')+libraryBadge('Analyse',libraryAnalysisState(track))+libraryBadge('Paroles',libraryLyricsState(track))+'</div><div class="music-track-row-actions">'+(summary.localAudio?button(({running:'Analyse en cours',queued:'Analyser en priorité',paused:'Reprendre en priorité',error:'Réessayer'}[libraryTrackTasks.get(track.id)]||'Analyser'),'library-analyze-track',track.id,libraryTrackTasks.get(track.id)==='running'?'disabled':''):'')+'<details><summary aria-label="Autres actions">⋯</summary>'+(previewFor(track)?.url?button('Écouter','listen',track.id):button('Vérifier l’extrait','verify',track.id))+'</details></div></li>';
  return '<div class="music-compact-list"><div class="music-compact-list-head"><input type="checkbox" data-library="browse-select-page" aria-label="Sélectionner les titres affichés" '+(tracks.length&&tracks.every(t=>browseSelection.has(t.id))?'checked':'')+'><span></span><span>Titre / artiste</span><span>Année</span><div><span>Pochette</span><span>Extrait</span><span>MP3</span><span>Analyse</span><span>Paroles</span></div><span>Action</span></div><ul class="music-library-tracks music-library-title-list">'+tracks.map(one).join('')+'</ul></div>';
 }
 let simple=Boolean(options.desk),desk,readiness;
 let removalBusy=false;
 async function removeSongs(ids){
  if(removalBusy)return;
  ids=[...new Set(ids)];if(!ids.length)return;
  if(root.querySelector('.music-editor')&&!discardCardDraft())return;
  const name=ids.length===1?(editingTrack?.id===ids[0]?editingTrack.title:(browseTracksCache||[]).find(t=>t.id===ids[0])?.title):'';
  if(!confirm('Supprimer '+(name?'« '+name+' »':format.format(ids.length)+' titre(s) sélectionné(s) (y compris hors filtre)')+' du catalogue ? Les MP3, paroles, corrections et associations sont conservés. Réintégration possible via Titres exclus.'))return;
  removalBusy=true;
  try{
   const result=await request('/api/library/tracks','PATCH',{ids,excluded:true});
   for(const id of ids)browseSelection.delete(id);
   editingTrack=null;cardDetails=null;browseEditorReturn=null;editorOrigin='';qualityReturn=false;
   if(reviewBatch?.active){reviewBatch.active=false;saveReviewBatch();}
   options.invalidate();invalidateBrowse();await loadSummary();await showBrowser('titles');
   message(format.format(result.count)+' titre(s) retiré(s) du catalogue.');
  }finally{removalBusy=false;}
 }
 async function initDesk(){
 const module=await import('./music-desk.js');
 readiness=module.readiness;
 desk=module.createDesk({root,escape,button,request,preview:previewFor,selection:browseSelection,category:libraryCategoryOptions,
  playlists:()=>summary.categories.find(group=>group.id==='custom')?.playlists.filter(p=>p.kind==='classic'&&!p.imported)||[],
  remove:removeSongs,
  changed:async()=>{options.invalidate();invalidateBrowse();await loadSummary();await showBrowser('titles')},
  complete:(scope,list,id)=>{browseFilters=list?{playlist:list}:{};openLibraryTreatment(scope,'complete',id)},
  advanced:()=>root.dispatchEvent(new CustomEvent('studio-tools')),
  refresh:()=>{invalidateBrowse();options.invalidate();void refreshLibrary().catch(err=>message(err.message))}
 });
 }
 function renderBrowser(){
  if(root.querySelector('.mdesk')&&browseTracksCache){
   currentTracks=browseTracksCache;
   editorBrowseRows=desk.update(currentTracks,t=>readiness(t,Boolean(previewFor(t)?.url),libraryLyricsState(t),libraryQuality.get(t.id)?.review??(!(t.manualMusicVerified||t.metadataVerified))),t=>[...(t.genreLabels?.length?t.genreLabels:(t.genres||[])),...(t.playlists||[]).filter(p=>p==='fr'||p==='intl')].slice(0,2).map(label));
   return;
  }
  const target=root.querySelector('[data-browse-content]');if(!target)return;
  const openPanels=[...target.querySelectorAll('details')].filter(d=>d.open).map(d=>d.className); 
  const allRows=browseRows(browseMode);let rows=browseFiltered(allRows);if(['titles','search'].includes(browseMode)&&libraryChip)rows=rows.filter(t=>libraryChipMatches(t));
  if(browseMode==='titles'||browseMode==='search'){
   const fields={addedAt:['addedAt','addedOn','createdAt'],genre:['genre','mainGenre','genreLabel'],popularity:['popularity','popularityScore'],difficulty:['difficulty','difficultyScore'],status:['preparationStatus','status']};
   const get=(row,key)=>key==='genre'?(row.genreLabels||row.genres||[]).map(label).join(', '):fields[key]?fields[key].map(field=>row[field]).find(value=>value!==undefined&&value!==null&&value!=='')||'':row[key];
   rows.sort((a,b)=>{
    const av=get(a,browseSort),bv=get(b,browseSort);
    if(['year','popularity','difficulty'].includes(browseSort))return (Number(av)||999999)-(Number(bv)||999999)||compareMusicLabels(a.title,b.title);
    if(browseSort==='addedAt'){const diff=new Date(av||0)-new Date(bv||0);return diff||compareMusicLabels(a.title,b.title);}
    return compareMusicLabels(av,bv)||compareMusicLabels(a.title,b.title);
   });
  }
  editorBrowseRows=['titles','search'].includes(browseMode)?rows:browseDetail?rows.find(row=>row.key===browseDetail)?.tracks||[]:[];
  browseOffset=Math.min(browseOffset,Math.max(0,Math.floor((rows.length-1)/browsePageSize)*browsePageSize));const page=rows.slice(browseOffset,browseOffset+browsePageSize);
  const modeName={titles:'Titres',artists:'Artistes',albums:'Albums',playlists:'Playlists',works:'Films, séries et œuvres',search:'Résultats de recherche'}[browseMode]||'Bibliothèque';
  const header='<details class="music-library-alpha-fold"><summary>Navigation A–Z</summary>'+browseAlpha(allRows)+'</details>';
  const optionalSorts=[['addedAt','Date d’ajout',['addedAt','addedOn','createdAt']],['genre','Genre',['genre','mainGenre','genreLabel']],['popularity','Popularité',['popularity','popularityScore']],['difficulty','Difficulté',['difficulty','difficultyScore']],['status','État de préparation',['preparationStatus','status']]].filter(([, ,keys])=>rows.some(row=>keys.some(key=>row[key]!==undefined&&row[key]!==null&&row[key]!=='')));
  const sortOptions=[['title','Titre'],['artist','Artiste'],['album','Album'],['year','Année'],...optionalSorts.map(([key,title])=>[key,title])];
  const search='<div class="music-library-actions music-compact-sort"><label>Catégorie <select data-library="browse-filter" data-filter="playlist"><option value="">Toutes les catégories</option>'+libraryCategoryOptions().replace('value="'+escape(browseFilters.playlist||'__none__')+'"','value="'+escape(browseFilters.playlist||'__none__')+'" selected')+'</select></label>'+(['titles','search'].includes(browseMode)?'<label>Trier <select data-library="browse-sort" aria-label="Trier les chansons">'+sortOptions.map(([key,title])=>'<option value="'+key+'" '+(browseSort===key?'selected':'')+'>'+title+'</option>').join('')+'</select></label>':'')+'</div>';
  let body='';
  if(browseDetail&&['artists','works','albums'].includes(browseMode)){
   const row=rows.find(item=>item.key===browseDetail);
   if(row){
    const workArtwork=browseMode==='works'?((row.poster?'<img data-work-poster src="'+escape(row.poster.url)+'" alt="Affiche de '+escape(row.name)+'" loading="lazy" style="max-width:130px;max-height:190px;object-fit:contain">':'<p class="mini" data-work-poster-status>Aucune affiche référencée</p>')+(row.releaseYear?'<p>Année · '+row.releaseYear+'</p>':'<p>Année · Non renseignée</p>')):'';
    const heading=browseMode==='artists'?'<p>'+format.format(row.tracks.length)+' chansons · '+format.format(row.albums)+' albums représentés · '+format.format(row.previews)+' extraits · '+format.format(row.mp3)+' MP3 locaux</p><p class="mini">Les types live, les reprises et les collaborateurs ne sont comptés que si ces informations sont structurées dans le catalogue.</p>':
     browseMode==='albums'?'<h3>'+escape(row.artist)+'</h3><p>'+(row.tracks[0]?.releaseMbid?
      format.format(row.tracks.length)+' piste(s) de cette édition MusicBrainz.':'Édition à identifier pour relier les pistes.')+'</p>':'<p>'+format.format(row.tracks.length)+' chanson(s) associée(s) · '+(row.poster?'Affiche disponible':'Affiche manquante')+' · '+format.format(row.missingAudio)+' chanson(s) sans source audio. Les liens non confirmés restent signalés dans chaque fiche.</p>';
    body='<button type="button" class="btn ghost" data-library="browse-back">← Retour à la liste</button>'+(browseMode==='artists'?button('Rechercher les succès absents sur Deezer','artist-deezer',row.key):'')+'<h2>'+escape(row.name)+'</h2>'+workArtwork+heading+browseTrackList(row.tracks);
   }
  }else if(browseMode==='titles'||browseMode==='search'){
   body='<p class="music-compact-count"><strong>'+format.format(rows.length)+' titre(s)</strong> · '+format.format(browseSelection.size)+' sélectionné(s)</p><details class="music-compact-advanced-actions"><summary>Autres actions sur la sélection</summary><div class="row">'+button('Tout désélectionner','browse-clear')+button('Comparer ('+browseSelection.size+')','browse-compare',String(browseSelection.size),browseSelection.size>=2&&browseSelection.size<=4?'':'disabled')+button('Préparer les vérifications','browse-review','',browseSelection.size?'':'disabled')+button('Exporter la sélection','browse-export',String(browseSelection.size),browseSelection.size?'':'disabled')+(summary.localAudio?button('Analyser les MP3 sélectionnés','browse-analyze','',browseSelection.size?'':'disabled')+button('Enregistrer la recherche intelligente','smart-save-browser'):'')+'</div>'+browseBulkPlaylistControls()+ '</details>'+browseCompareMarkup()+browseVerificationMarkup()+browseTrackList(page)+pageControls(browseOffset?Math.max(0,browseOffset-browsePageSize):null,browseOffset+browsePageSize<rows.length?browseOffset+browsePageSize:null,'browse-page');
  }else if(browseMode==='playlists'){
   body='<p>'+format.format(rows.length)+' playlists · intégrées, personnalisées et importées conservées séparément.</p><div class="library-grid">'+page.map(row=>'<div class="library-card">'+(row.image?'<img src="'+escape(row.image)+'" alt="" loading="lazy" width="64" height="64" style="object-fit:cover">':'')+'<strong>'+escape(row.name)+'</strong><span>'+escape(row.group||row.kind)+' · '+format.format(row.songCount||0)+' chanson(s)</span>'+ (row.readinessKnown?'<span>'+format.format(row.playable||0)+' exploitables · '+format.format(row.excerpts||0)+' extraits · '+format.format(row.localMp3||0)+' MP3 · '+format.format(row.missing||0)+' ressources audio manquantes</span>':'<span>Ressources détaillées non calculées pour cette playlist.</span>')+'<span>Type · '+escape(row.kind||'Non renseigné')+'</span>'+button('Ouvrir la playlist','playlist',row.id)+'</div>').join('')+'</div>'+pageControls(browseOffset?Math.max(0,browseOffset-browsePageSize):null,browseOffset+browsePageSize<rows.length?browseOffset+browsePageSize:null,'browse-page');
  }else{
   body='<p>'+format.format(rows.length)+' '+modeName.toLocaleLowerCase('fr-FR')+'</p><div class="library-grid">'+page.map(row=>'<div class="library-card">'+(browseMode==='works'&&row.poster?'<img data-work-poster src="'+escape(row.poster.url)+'" alt="Affiche de '+escape(row.name)+'" loading="lazy" width="64" height="92" style="object-fit:cover">':'')+'<strong>'+escape(row.name)+'</strong>'+(browseMode==='albums'?'<small>'+escape(row.tracks[0]?.title||'Référence musicale')+'</small>':'')+'<span>'+format.format(row.tracks.length)+' chanson(s) · '+(browseMode==='artists'?format.format(row.albums)+' albums · ':'')+format.format(row.previews)+' extraits · '+format.format(row.mp3)+' MP3 locaux</span>'+ (browseMode==='artists'?'<small>Live / reprises : information non structurée</small>':browseMode==='works'?'<small>'+((row.releaseYear?'Année '+row.releaseYear+' · ':'Année inconnue · ')+(row.poster?'Affiche disponible':'Affiche manquante'))+' · '+escape(row.types.map(label).join(' · ')||'catégories non renseignées')+' · '+format.format(row.missingAudio)+' chanson(s) sans source audio</small>':'')+button('Consulter','browse-open',row.key)+'</div>').join('')+'</div>'+pageControls(browseOffset?Math.max(0,browseOffset-browsePageSize):null,browseOffset+browsePageSize<rows.length?browseOffset+browsePageSize:null,'browse-page');
  }
  if(browseMode==='search'&&browseQuery){
   const sections=[['Artistes','artists'],['Albums','albums'],['Films, séries et œuvres','works']].map(([title,mode])=>{
    const hits=browseRows(mode).filter(row=>musicSearchMatches([row.name,row.artist].join(' '),browseQuery)).slice(0,12);
    return hits.length?'<section class="music-search-category"><h2>'+title+' · '+format.format(hits.length)+'</h2><div class="library-grid">'+hits.map(row=>'<div class="library-card"><strong>'+escape(row.name)+'</strong><span>'+escape(row.artist||format.format(row.tracks.length)+' référence(s)')+'</span>'+button('Ouvrir','browse-search-open',JSON.stringify({mode,key:row.key}))+'</div>').join('')+'</div></section>':'';
   }).join('');
   const lists=browseRows('playlists').filter(row=>musicSearchMatches(row.name,browseQuery)).slice(0,12);
   body+='<section class="music-search-category"><h2>Playlists · '+format.format(lists.length)+'</h2><div class="library-grid">'+lists.map(row=>'<div class="library-card"><strong>'+escape(row.name)+'</strong><span>'+format.format(row.songCount||0)+' chanson(s) · '+escape(row.kind||'Playlist')+'</span>'+button('Ouvrir la playlist','playlist',row.id)+'</div>').join('')+'</div></section>';
   body+=sections;
  }
  target.innerHTML=(['titles','search'].includes(browseMode)?libraryPills():'')+(libraryChip==='analysis'&&!libraryAnalysisReady?'<p role="status">'+(libraryStatusAttempted?'État des analyses indisponible. Vous pouvez relancer la consultation.':'Chargement des analyses enregistrées…')+'</p>':'')+search+'<details class="music-compact-browse"><summary>Parcourir par</summary><div class="row">'+[['Titres','titles'],['Artistes','artists'],['Albums','albums'],['Playlists','playlists'],['Films et séries','works']].map(([n,m])=>button(n,'library-chip',m==='titles'?'all':m)).join('')+button('Toutes les catégories','library-home')+'</div></details>'+header+browseFilterControls()+(['titles','search'].includes(browseMode)?browseColumnControls():'')+body+(rows.length?'':'<p>Aucun résultat pour cette lettre, ces filtres ou cette recherche.</p>');for(const d of target.querySelectorAll('details'))if(d.className&&openPanels.includes(d.className))d.open=true;const bar=root.querySelector('[data-library-selection-bar]');if(bar)bar.innerHTML=libraryBulkActions();const stats=root.querySelector('[data-library-summary]');if(stats)stats.textContent=format.format((browseTracksCache||[]).length)+' titres · '+format.format((browseTracksCache||[]).filter(t=>libraryChipMatches(t,'incomplete')).length)+' à compléter · '+format.format((browseTracksCache||[]).filter(t=>t.localFile).length)+' MP3 locaux'+((browseTracksCache||[]).length&&!(browseTracksCache||[]).some(t=>t.localFile)?' · Aucun MP3 associé : analyse audio indisponible':'');
 }
 async function showBrowser(mode=browseMode){
  browseMode=mode;browseDetail=null;browseOffset=0;
  if(simple&&mode==='titles'){
   if(!desk)await initDesk();
   desk.mount(libraryCompleteMarkup());
   const pane=root.querySelector('[data-browse-content]');
   pane.textContent='Chargement des chansons…';
   try{await getBrowseTracks();if(!pane.isConnected)return;renderBrowser();startLibraryQueue();void loadLibraryStatuses()}
   catch(err){pane.textContent=err.message}
   return;
  }
  if(root.querySelector('.mdesk'))root.innerHTML='';
  const target=root.querySelector('[data-browse-content]');if(target&&!browseTracksCache)target.textContent='Chargement des références musicales…';
  if(!root.querySelector('[data-browse-content]')){
   root.innerHTML='<section class="music-library music-library-unified">'+navigation(true)+'<div class="music-unified-main"><h1>Ma bibliothèque · '+({titles:'Titres',artists:'Artistes',albums:'Albums',playlists:'Playlists',works:'Films, séries et œuvres',search:'Recherche globale'}[mode]||'Bibliothèque')+'</h1><p data-library-summary class="mini"></p><div class="music-unified-toolbar"><input type="search" data-library="browse-query" maxlength="120" value="'+escape(browseQuery)+'" placeholder="Rechercher un titre, artiste, album…" aria-label="Rechercher dans la bibliothèque">'+button('Ajouter des titres','library-add')+button('Analyser la bibliothèque','library-complete')+'<label class="music-lyrics-consent"><input type="checkbox" data-library-single-lyrics '+(libraryLyricsAuthorized?'checked':'')+'> Inclure les paroles autorisées</label></div><div data-library-add hidden class="music-add-tools">'+button('Rechercher sur Deezer','discover')+button('Importer une playlist Deezer','assistant')+'</div><div data-library-queue></div><p data-library-message role="status" aria-live="polite"></p>'+libraryCompleteMarkup()+'<section class="music-library-treatment-progress"><p data-library-task-status role="status" aria-live="polite"></p><div data-verification-job></div><div class="row" data-library-analysis-controls hidden>'+button('Mettre l’analyse en pause','library-task-control','pause')+button('Reprendre l’analyse','library-task-control','resume')+button('Arrêter l’analyse','library-task-control','cancel')+'</div></section><div class="music-library-split"><div data-browse-content aria-live="polite"></div><aside class="music-library-card-pane" data-library-card-pane><p>Sélectionnez une fiche musicale</p></aside></div><div data-library-selection-bar></div></div></section>';
  }else root.querySelector('h1').textContent='Ma bibliothèque · '+({titles:'Titres',artists:'Artistes',albums:'Albums',playlists:'Playlists',works:'Films, séries et œuvres',search:'Recherche globale'}[mode]||'Bibliothèque');
  const loading=root.querySelector('[data-browse-content]');if(!browseTracksCache&&loading)loading.textContent='Chargement des références musicales…';
  try{await getBrowseTracks();}catch(error){if(loading?.isConnected)loading.textContent='Impossible de charger le catalogue : '+error.message;return;}
  if(!loading?.isConnected)return;
  if(mode==='works')await loadBrowsePosters();
  renderBrowser();startLibraryQueue();void loadLibraryStatuses();
  }
  function renderAlbumIndex(){
  const target=root.querySelector('[data-album-index]');if(!target)return;
  const needle=normalizeSearch(albumQuery);
  const rows=albumRows.filter(row=>!needle||normalizeSearch(row.name+' '+row.artist).includes(needle));
  target.innerHTML='<div class="music-album-grid">'+rows.slice(0,200).map(row=>'<button class="music-album-card" data-library="album-open" value="'+escape(row.key)+'">'+(row.cover?'<img src="'+escape(row.cover)+'" alt="" loading="lazy">':'<span class="album-placeholder" aria-hidden="true">♫</span>')+'<strong>'+escape(row.name)+'</strong><span>'+escape(row.artist)+'</span><small>'+format.format(row.tracks.length)+' titre(s)</small></button>').join('')+(rows.length>200?'<p>Affinez la recherche pour voir la suite ('+format.format(rows.length)+' albums).</p>':'')+(rows.length? '':'<p>Aucun album ne correspond à la recherche.</p>')+'</div>';
 }
 async function showAlbums(){
  albumOpenKey='';generation++;clearTimeout(timer);
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Albums</h1><p>Groupement de consultation par artiste et nom d’album. L’édition discographique n’est pas identifiée par un identifiant dédié dans les données actuelles; aucune pochette n’est partagée ni aucune version fusionnée ici.</p><div class="music-library-actions"><input data-album-query type="search" maxlength="100" placeholder="Rechercher un album ou un artiste" aria-label="Rechercher un album ou un artiste"></div><p data-album-progress role="status">Chargement des albums depuis les titres actifs…</p><div data-album-index></div></section>';
  if(albumCache){root.querySelector('[data-album-query]').value=albumQuery;renderAlbumIndex();root.querySelector('[data-album-progress]').textContent=format.format(albumRows.length)+' regroupements album-artiste calculés depuis les références actives.';return;}
  try{
   const first=await request('/api/library/tracks?offset=0&q=&sort=title&excluded=0&playlist=mix');
   const tracks=[...first.tracks],pageSize=Number(first.next)||first.tracks.length||1,offsets=[];
   for(let offset=first.next;offset!==null&&offset<first.total;offset+=pageSize)offsets.push(offset);
   for(let index=0;index<offsets.length;index+=6){
    const pages=await Promise.all(offsets.slice(index,index+6).map(offset=>request('/api/library/tracks?offset='+offset+'&q=&sort=title&excluded=0&playlist=mix')));
    for(const page of pages)tracks.push(...page.tracks);
    const progress=root.querySelector('[data-album-progress]');if(progress)progress.textContent='Albums en cours… '+format.format(Math.min(tracks.length,first.total))+' / '+format.format(first.total)+' titres parcourus.';
   }
   const grouped=new Map();
   for(const track of tracks){const name=(track.album||'').trim();if(!name)continue;const artist=(track.artist||'').trim();const key=normalizeSearch(artist)+'|'+normalizeSearch(name);let row=grouped.get(key);if(!row){row={key,name,artist,cover:track.artwork||'',tracks:[]};grouped.set(key,row);}row.tracks.push(track);}
   albumCache=tracks;albumRows=[...grouped.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr')||a.artist.localeCompare(b.artist,'fr'));
   currentTracks=tracks;renderAlbumIndex();
   const progress=root.querySelector('[data-album-progress]');if(progress)progress.textContent=format.format(albumRows.length)+' regroupements album-artiste calculés depuis '+format.format(tracks.length)+' références actives.';
  }catch(error){const progress=root.querySelector('[data-album-progress]');if(progress)progress.textContent='Impossible de charger la liste des albums : '+error.message;}
 }
 function showAlbumDetail(key){
  const album=albumRows.find(row=>row.key===key);if(!album)return;albumOpenKey=key;currentTracks=album.tracks;
  root.innerHTML='<section class="music-library">'+navigation()+'<div class="row">'+button('← Tous les albums','albums')+'</div><h1>'+escape(album.name)+'</h1><h2>'+escape(album.artist)+'</h2><p>'+format.format(album.tracks.length)+' titre(s) · édition à confirmer par les informations de chaque fiche.</p><ul class="music-library-tracks">'+album.tracks.map(track=>'<li><div><strong>'+escape(track.title)+'</strong><span>'+escape(track.artist)+' · '+(track.year||'Année inconnue')+'</span><small>'+escape(track.genres.map(label).join(', ')||'Genre inconnu')+' · '+escape(track.album||'')+'</small></div><div class="row">'+button(previewFor(track)?.url?'Écouter':'Vérifier l’extrait',previewFor(track)?.url?'listen':'verify',track.id)+button('Fiche musicale','edit-music',track.id)+'</div></li>').join('')+'</ul></section>';
 }
 function showReview(){
  generation++;clearTimeout(timer);
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Vérifications musicales</h1><p>Ouvrez une liste pour corriger les fiches concernées. Les compteurs portent sur les titres actifs. Une source audio associée ne garantit pas sa disponibilité réelle.</p><p class="mini">'+format.format(summary.duplicateCounts?.grouped||0)+' alias regroupés · '+format.format(summary.duplicateCounts?.unresolved||0)+' fiches à examiner (pas de suppression automatique).</p><div class="music-hub-grid">'+Object.entries(reviewLabels).map(([id,name])=>'<button type="button" class="music-hub-card" data-library="review-filter" value="'+id+'"><strong>'+escape(name)+'</strong><span>'+format.format(summary.reviewCounts?.[id]||0)+' titres</span><span>Consulter →</span></button>').join('')+'</div><div class="row">'+button('Enrichissement, versions Deezer et années proposées','assistant')+button('Pochettes et extraits','artwork')+'</div><div class="music-batch-review"><h2>Correction en série</h2><p>Traitez une anomalie après l’autre. Chaque correction reste enregistrée sur sa fiche.</p><label>Type de vérification <select data-batch-review-kind>'+Object.entries(reviewLabels).filter(([id])=>id!=='corrected').map(([id,name])=>'<option value="'+id+'">'+escape(name)+'</option>').join('')+'</select></label>'+button(reviewBatch?('Reprendre la correction en série · fiche '+(reviewBatch.index+1)):'Commencer la correction en série','batch-review',reviewBatch?'resume':'start')+'<p data-batch-progress role="status"></p></div><p data-library-message role="status"></p></section>';
 }
 function show() {
  const group=summary.categories.find(item=>item.id===category);
  const items=category==='favorites'?favorites().map(id=>entries.get(id)).filter(Boolean):group?.playlists;
  const list=entries.get(playlist);
  const browser=dynamic||list;
  root.innerHTML=`<section class="music-library">
   ${navigation()}
   <h1>${escape(disneyWork|| (options.initialSection==='playlists'&&!review?'Mes playlists':review?reviewLabels[review]:list?.name||(dynamic?'Playlist personnalisée':'Bibliothèque musicale')))}</h1>
   ${disneyWork?'<p>'+button('Retour aux films Disney','disney')+' · Liste du film ; la playlist Disney complète reste disponible pour jouer.</p>':''}
   ${review?'<p>Liste de vérification · modifier les fiches individuellement. '+button('Retour aux vérifications','review')+'</p>':''}
   ${catalogSummaryMarkup()}
   ${browser?`
    <div class="music-library-actions">
     ${button(dynamic?'Utiliser cette playlist':'Utiliser pour jouer','play',playlist,'disabled')}
     ${dynamic?'<input id="dynamic-name" maxlength="80" aria-label="Nom de la playlist" placeholder="Nom de la playlist">'+button('Enregistrer dans mes favoris','save',playlist,'disabled'):button(favorites().includes(playlist)?'★ Favori':'☆ Favori','favorite',playlist,`aria-pressed="${favorites().includes(playlist)}"`)}
     ${summary.localAudio&&options.returnView!=='setup'&&playlist==='mix'&&!review&&!disneyWork&&!excluded?button(scanning?'Mettre en pause':'Vérifier automatiquement les extraits Deezer','scan'):''}
    </div>
    ${summary.localAudio&&options.returnView!=='setup'&&playlist==='mix'&&!review&&!disneyWork&&!excluded?'<p class="mini">Vérification du catalogue complet : les extraits déjà validés et les MP3 locaux sont conservés.</p><p data-library-message role="status" aria-live="polite"></p>':''}
    ${filterMarkup()}
    ${summary.localAudio&&options.returnView!=='setup'&&!excluded&&!review&&!disneyWork&&!playlist.startsWith('custom-')?button('Enregistrer cette recherche intelligente','smart-save-search'):''}
    <div class="music-library-actions">
     <input data-library="search" type="search" maxlength="100" aria-label="Filtrer la liste par titre ou artiste" placeholder="Filtrer cette liste : titre ou artiste" value="${escape(query)}">
     <select data-library="sort" aria-label="Trier">${[...(summary.playlists||[]).some(p=>p.id===playlist&&p.imported)?[['source','Ordre Deezer']]:[],['title','Titre A–Z'],['artist','Artiste A–Z'],['year','Année croissante'],['year-desc','Année décroissante']].map(([id,name])=>`<option value="${id}" ${sort===id?'selected':''}>${name}</option>`).join('')}</select>
     <label><input type="checkbox" data-library="excluded" ${excluded?'checked':''}> Titres exclus</label>
    </div>
    <div data-library-results aria-live="polite"></div>
    <audio data-library-audio controls hidden></audio>`:
    `<p>${format.format(summary.total)} références · Catalogue ${escape(summary.import.version)}</p>
     <div class="music-library-actions library-browse-actions">${button('Toutes les chansons','playlist','mix')}${button('Artistes','category','artists')}${button('Albums','albums')}${button('Films, séries et œuvres','works')}${button('★ Favoris','category','favorites')}${summary.localAudio&&options.returnView!=='setup'?button('Playlists intelligentes','smart-home')+button('Importer une playlist Deezer','assistant'):''}</div>
     <h2>Parcourir par catégorie</h2><div class="music-library-actions">${summary.categories.filter(item=>item.id!=='artists').map(item=>button(escape(item.icon)+' '+escape(item.name),'category',item.id)).join('')}</div>
     ${items?`<h2>${escape(group?.name||'Favoris')}</h2>
       ${category==='artists'?artistSearch(artistQuery):''}
       <div data-library-category></div>`:''}`}
   ${summary.localAudio&&options.returnView!=='setup'&&browser&&playlist==='mix'&&!review&&!disneyWork&&!excluded?'':'<p data-library-message role="status"></p>'}
  </section>`;
  if(items)showCategory();
  if(browser)void loadTracks();
 }

 function artistSearch(value) {
  return `<label>Rechercher un artiste <input type="search" data-library="artist-search" value="${escape(value)}"></label>
   <label>Initiale <select data-library="letter"><option value="">Toutes</option>
    ${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(initial=>`<option ${letter===initial?'selected':''}>${initial}</option>`).join('')}</select></label>`;
 }

 function artistMatches(item) {
  const name=normalizeSearch(item.name);
  return name.includes(normalizeSearch(artistQuery))&&(!letter||name.startsWith(letter.toLowerCase()));
 }

 function showCategory() {
  const items=category==='favorites'?favorites().map(id=>entries.get(id)).filter(Boolean):
   summary.categories.find(item=>item.id===category)?.playlists||[];
  const matches=category==='artists'?items.filter(artistMatches).sort((a,b)=>a.name.localeCompare(b.name,'fr')):items;
  const limit=24;
  root.querySelector('[data-library-category]').innerHTML=`<div class="library-grid">${matches.slice(categoryPage,categoryPage+limit).map(card).join('')||'<p>Aucune playlist.</p>'}</div>
   ${pageControls(categoryPage?Math.max(0,categoryPage-limit):null,categoryPage+limit<matches.length?categoryPage+limit:null,'category-page')}`;
 }

 function artistChoices() {
  const ids=summary.filterFamilies.artists.filter(id=>artistMatches(entries.get(id))).sort((a,b)=>label(a).localeCompare(label(b),'fr'));
  return optionsList('artists',ids.slice(0,36))+(ids.length>36?'<small>Affinez la recherche ou choisissez une initiale.</small>':'');
 }

 function optionsList(family,ids) {
  return ids.map(id=>`<label><input type="checkbox" data-library="filter" data-family="${family}" value="${escape(id)}"
   ${filters[family]?.includes(id)?'checked':''}> ${escape(label(id))}</label>`).join('');
 }

 function filterMarkup() {
  return `<details class="library-filters" ${dynamic?'open':''}><summary>Filtres ${dynamic?'combinés':'de consultation'}</summary>
   <div class="row" data-library-chips>${chips()}</div>
   <div class="row">${button('Réinitialiser les filtres','reset')}${button('Consulter les chansons','results')}</div>
   <div class="library-filter-grid">${Object.entries(summary.filterFamilies).map(([family,ids])=>
    `<details><summary>${familyNames[family]}</summary>${family==='artists'?`${artistSearch(artistQuery)}
     <div class="library-filter-options" data-library-artists>${artistChoices()}</div>`:
     `<div class="library-filter-options">${optionsList(family,ids)}</div>`}</details>`).join('')}</div></details>`;
 }

 async function loadTracks() {
  if(!root.isConnected)return;
  const current=++generation;
  for(const control of root.querySelectorAll('[data-library="play"],[data-library="save"]'))control.disabled=true;
  try {
   const page=await request('/api/library/tracks?'+params());
   if(current!==generation||!results())return;
   for(const action of ['play','save']){
    const control=root.querySelector(`[data-library="${action}"]`);
    if(control)control.disabled=!page.total||excluded||Boolean(review||disneyWork);
   }
   const verified=page.tracks.filter(track=>previewFor(track)?.url&&(track.localFile||track.audioReviewed||previews.get(track.id)?.message==='Extrait vérifié')).length;
   results().innerHTML=`<p><strong>${format.format(page.total)} titre(s)</strong> · ${verified?
    verified+' extrait(s) vérifié(s) sur cette page':'Disponibilité audio à vérifier'}</p>
    ${page.total?'<ul class="music-library-tracks">'+page.tracks.map(track=>`<li>
     <div><strong>${escape(track.title)}</strong>
      ${track.playlists.some(tag=>screenTags.includes(tag))?`<small>Œuvre · ${escape(track.work ? track.work+(track.workUnconfirmed?' (lien à confirmer)':'') : 'Lien à confirmer')}</small>`:''}
      <span>${escape(track.artist)} · ${track.year||'Année inconnue'}</span>
      <small>${escape(track.genres.map(label).join(', ')||'Genre inconnu')} · ${escape(track.origins.map(label).join(', ')||'Origine inconnue')}</small>
      <small>${escape(trackStatus(track))}${track.creditCorrected?' · Crédit éditorial corrigé':''}${track.manualCorrection?' · Correction manuelle':''}${track.classificationReview?' · Genre à vérifier':''}</small>${review==='duplicates'?'<small>'+escape((track.duplicateReasons||[]).join(' · '))+' · '+(track.duplicateGroup?(track.duplicateGroup===track.id?'Fiche retenue':'Alias regroupé, données conservées'):'À examiner')+'</small>':''}${track.deezerLink?`<a href="${escape(track.deezerLink)}" target="_blank" rel="noopener noreferrer">Deezer</a>`:''}</div>
     <div class="row">${previewFor(track)?.url?button('Écouter','listen',track.id):button('Vérifier l’extrait','verify',track.id)}
      ${summary.localAudio?button('Fiche musicale','edit-music',track.id):''}${button(track.excluded?'Réintégrer':'Exclure','exclude',track.id)}</div></li>`).join('')+'</ul>':'<p>Aucun titre ne correspond à cette sélection.</p>'}
    ${pageControls(offset?Math.max(0,offset-30):null,page.next,'page')}`;
   currentTracks=page.tracks;editorLegacyNext=page.next;
  }catch(error){if(current===generation&&results())results().textContent=error.message;}
 }
 let editorContext=[],editorBrowseRows=[],editorLegacyParams=null,editorLegacyNext=null,editorLegacyOffset=0,cardDetails=null;
 const cardFieldLabels={concertName:'Concert',tourName:'Tournée',performanceDate:'Date de la performance (AAAA-MM-JJ)',festival:'Festival',liveCategories:'Catégories live (séparées par des virgules)',compositionMbid:'MusicBrainz · œuvre musicale',cataloguePopularity:'Popularité dans la sélection',audioStartSeconds:'Début réel de l’audio (s)',introHighlight:'Introduction remarquable',estimatedDifficulty:'Difficulté estimée',workUse:'Nature de l’association audiovisuelle',alternateTitle:'Titre alternatif',collaborators:'Collaborateurs',album:'Album',albumArtist:'Artiste de l’album',originalYear:'Année originale de la chanson',recordingYear:'Année de cet enregistrement',releaseYear:'Année de cette édition',releaseDate:'Date de sortie de cette édition',releaseType:'Type de parution',releaseMbid:'MusicBrainz · édition',recordingMbid:'MusicBrainz · enregistrement',isrc:'ISRC',language:'Langue chantée',origin:'Origine documentée',subgenres:'Sous-genres',versionType:'Type de version',durationSeconds:'Durée (secondes)',mood:'Ambiance',themes:'Thèmes',recordingLocation:'Lieu d’enregistrement',introSeconds:'Durée de l’introduction (s)',vocalStartSeconds:'Arrivée du chant (s)',karaokeStatus:'Ressources karaoké'};
 const cardChoices={cataloguePopularity:{niche:'Public de connaisseurs',known:'Titre connu',hit:'Grand succès'},introHighlight:{candidate:'À écouter',validated:'Validée',rejected:'Écartée'},estimatedDifficulty:{easy:'Facile',medium:'Intermédiaire',hard:'Difficile'},versionType:versionLabels,releaseType:{single:'Single',album:'Album studio',live:'Album live',compilation:'Compilation',soundtrack:'Bande originale',reissue:'Réédition',remaster:'Remaster',deluxe:'Deluxe',ep:'EP',other:'Autre'},karaokeStatus:{unknown:'À vérifier',instrumental:'Version instrumentale',lyrics:'Paroles disponibles',synchronized:'Paroles synchronisées'}};
 const cardNumeric=new Set(['originalYear','recordingYear','releaseYear','durationSeconds','introSeconds','vocalStartSeconds','audioStartSeconds']);
 const cardField=(track,key)=>{
  if(key==='liveCategories'){const selected=new Set(String(track[key]||'').split(',').map(v=>v.trim()));return '<fieldset><legend>Catégories de cette performance</legend>'+livePlaylists.filter(([id])=>['live-mythic','live-essential','live-famous','live-historic','live-tv','live-duet','live-festival','live-acoustic'].includes(id)).map(([id,name])=>'<label><input type="checkbox" data-live-category value="'+id+'" '+(selected.has(id)?'checked':'')+'> '+escape(name)+'</label>').join('')+'</fieldset>';}
  const choices=cardChoices[key],value=track[key]??'',attr=' data-music-edit="'+key+'"';
  const field=choices?'<select'+attr+'><option value="">Non renseigné</option>'+Object.entries(choices).map(([v,n])=>'<option value="'+v+'" '+(value===v?'selected':'')+'>'+n+'</option>').join('')+'</select>':'<input'+attr+(cardNumeric.has(key)?' type="number" min="0" step="any"':' maxlength="240"')+' value="'+escape(String(value))+'" placeholder="Non renseigné">';
  return '<label>'+cardFieldLabels[key]+field+(track.protectedFields?.includes(key)?'<small>Protégé</small>':'')+'</label>';
 };
 const cardFields=(track,keys)=>'<div class="control music-editor-fields">'+keys.map(key=>cardField(track,key)).join('')+'</div>';
 const cardValue=value=>escape(Array.isArray(value)?value.join(', '):value===null||value===undefined||value===''?'Non renseigné':String(value));
 const activeCardTab=()=>root.querySelector('[data-library="editor-tab"][aria-pressed="true"]')?.value||'identity';
 const cardFieldName=key=>key.startsWith('review:')?'Vérification · '+cardFieldName(key.slice(7)):cardFieldLabels[key]||({title:'Titre',artist:'Interprète',year:'Année du catalogue',tags:'Classification',screenTags:'Catégories cinéma / TV',work:'Œuvre',artwork:'Pochette',deezerAssociation:'Identifiant Deezer et extrait',genreLabels:'Genres Deezer',deezerVerification:'Vérification Deezer',deezerSharedArtwork:'Pochette mutualisée Deezer',playlistMembership:'Playlists personnalisées et importées',rejectedVersions:'Versions refusées'}[key]||key);
 let currentTracks=[],editingTrack=null,manualPreview=null,artworkDraft=null,reviewBatch=(()=>{try{const saved=JSON.parse(localStorage.getItem('declic.musicReviewBatch'));return saved&&Object.hasOwn(reviewLabels,saved.kind)?{kind:saved.kind,index:Math.max(0,Number(saved.index)||0),rows:[],active:false}:null;}catch{return null;}})();
 function manualPreviewMarkup(track){
  const search='https://www.deezer.com/search/'+encodeURIComponent(track.artist+' '+track.title);
  return '<hr><h3>Compléter la fiche avec Deezer</h3><p class="mini">Comparez les informations, puis cochez celles à enregistrer. Le MP3 local reste prioritaire.</p><a class="btn ghost" href="'+escape(search)+'" target="_blank" rel="noopener noreferrer">Rechercher sur Deezer</a><div class="row"><label>Lien Deezer <input data-manual-deezer-link type="text" maxlength="500" value="'+escape(track.deezerLink||'')+'" placeholder="https://www.deezer.com/fr/track/…"></label>'+button('Rechercher et compléter','manual-preview-inspect',track.id)+button('Relancer la recherche','manual-preview-refresh',track.id)+'</div><div data-manual-preview-result aria-live="polite"></div>';
 }
 function versionMarkup(track,result,confirmedCover=track.confirmedCover){
  const known=knownCoverRelations(track.title,track.artist),seen=new Set(known.map(v=>normalizeSearch(v.artist+'|'+v.title)));
  const related=(result?.versions||[]).filter(v=>!(track.rejectedVersions||[]).includes(v.recordingId)&&!seen.has(normalizeSearch(v.artist+'|'+v.title)));
  const liveRelated=(result?.liveVersions||[]).filter(v=>!(track.rejectedVersions||[]).includes(v.recordingId));
  const liveLine=v=>'<div class="row"><span>'+escape(v.artist+' — '+v.title)+' · '+escape(v.kind==='live'?'Live documenté':'Interprétation associée')+'</span>'+button('Chercher des extraits','card-version-search',JSON.stringify({title:v.title,artist:v.artist}))+'</div>';
  const line=v=>'<div data-version-suggestion><div class="row"><span>'+escape(v.artist+' — '+v.title)+' · '+escape(v.kind==='original'?'Version originale connue':v.kind==='cover'?'Reprise':'Interprétation liée · original à vérifier')+'</span>'+button('Chercher des extraits','card-version-search',JSON.stringify({title:v.title,artist:v.artist}))+(v.recordingId&&(result?.sourceIsCover?v.kind==='related':v.kind==='cover')?button('Valider la paire pour le jeu','confirm-cover',v.recordingId):'')+(v.recordingId?button('Refuser cette suggestion','card-reject-version',v.recordingId):'')+'</div><div data-version-candidates role="status"></div></div>';
  return (confirmedCover?'<p>Original validé : '+escape(confirmedCover.artist+' — '+confirmedCover.title)+' '+button('Retirer la validation','remove-cover',track.id)+'</p>':'')+(known.length?'<h3>Correspondances du catalogue Reprises</h3>'+known.map(line).join(''):'')+(result?'<h3>MusicBrainz</h3><p>'+escape(result.status==='ambiguous'?'Plusieurs enregistrements possibles : aucune relation déduite.':result.status==='none'?'Aucune autre interprétation trouvée dans cette recherche.':result.sourceIsCover?'Cet enregistrement est signalé comme une reprise. La première version n’est pas nécessairement identifiée.':'Autres interprétations de la même composition. L’absence de marqueur reprise ne prouve pas une version originale.')+'</p>'+related.map(line).join('')+(liveRelated.length?'<h3>Autres captations liées</h3>'+liveRelated.map(liveLine).join(''):''):'<p>Recherche complémentaire non effectuée.</p>');
 }
 async function loadVersions(track,lookup=false){
  const panel=root.querySelector('[data-music-versions]');if(!panel)return;
  if(lookup)panel.innerHTML=versionMarkup(track,null)+'<p>Recherche MusicBrainz…</p>';
  try{const data=lookup?await request('/api/library/assistant','POST',{action:'relations',id:track.id}):await request('/api/library/relations?id='+encodeURIComponent(track.id));if(panel.isConnected&&editingTrack?.id===track.id)panel.innerHTML=versionMarkup(track,data.result,data.confirmedCover===undefined?track.confirmedCover:data.confirmedCover);}
  catch(error){if(panel.isConnected)panel.innerHTML=versionMarkup(track,null)+'<p>'+escape(error.message)+'</p>';}
 }
 function cardChanges(track,validateClassification=false){
  const changes={};
  for(const key of ['title','artist',...Object.keys(cardFieldLabels)]){
   const input=root.querySelector('[data-music-edit="'+key+'"]');if(!input)continue;
   const raw=input.value.trim(),value=key==='title'||key==='artist'?raw:raw===''?null:cardNumeric.has(key)?Number(raw):raw;
   const previous=typeof track[key]==='string'?track[key].trim()||null:track[key]??null;
   if(value!==previous)changes[key]=value;
  }
  const chosenLive=[...root.querySelectorAll('[data-live-category]:checked')].map(e=>e.value).join(',')||null;if(chosenLive!==(track.liveCategories||null))changes.liveCategories=chosenLive;
  const year=Number(root.querySelector('[data-music-edit="year"]').value||0);if(year!==(track.year||0))changes.year=year;
  const tags=[...root.querySelectorAll('[data-music-edit-tag]:checked')].map(e=>e.value),editable=new Set(summary.manualMusicTags||[]),old=track.playlists.filter(id=>editable.has(id));
  if(tags.length!==old.length||tags.some(tag=>!old.includes(tag))||validateClassification&&track.classificationReview)changes.tags=tags;
  const membership=Object.fromEntries([...root.querySelectorAll('[data-card-playlist]')].filter(e=>e.checked!==(e.dataset.member==='true')).map(e=>[e.value,e.checked]));
  if(Object.keys(membership).length)changes.playlistMembership=membership;
  const screenInputs=[...root.querySelectorAll('[data-music-edit-screen]')],visibleScreen=new Set(screenInputs.map(e=>e.value));
  const oldScreen=track.playlists.filter(id=>screenTags.includes(id)),work=root.querySelector('[data-music-edit="work"]').value.trim();
  const screen=[...oldScreen.filter(id=>!visibleScreen.has(id)),...screenInputs.filter(e=>e.checked).map(e=>e.value)];
  if(work!==(track.work||'')||screen.length!==oldScreen.length||screen.some(id=>!oldScreen.includes(id))){changes.screenTags=screen;changes.work=work;}
  return changes;
 }
 function discardCardDraft(){return !editingTrack||!Object.keys(cardChanges(editingTrack)).length||confirm('Abandonner les modifications non enregistrées de cette fiche ?');}
 function showCardData(data){
  const track=editingTrack;
  if(data.localId){
   const changed=!data.analysisError&&libraryAnalysis.get(data.localId)!==Boolean(data.analysis?.analysis)||data.karaoke&&libraryLyrics.get(data.localId)?.status!==data.karaoke.status;
   if(!data.analysisError)libraryAnalysis.set(data.localId,Boolean(data.analysis?.analysis));
   if(data.karaoke)libraryLyrics.set(data.localId,{available:data.karaoke.available,status:data.karaoke.status});
   if(changed&&root.querySelector('[data-browse-content]'))renderBrowser();
  }
  const related=(rows,title,empty)=>'<h3>'+title+'</h3>'+(rows?.length?
   '<ul>'+rows.map(row=>'<li>'+escape(row.artist+' — '+row.title)+' '+button('Ouvrir la fiche','card-related',row.id)+'</li>').join('')+'</ul>':'<p>'+empty+'</p>');
  const deezerPanel=root.querySelector('[data-card-deezer-metadata]');
  if(data.deezerVerification){const input=root.querySelector('[data-manual-deezer-link]');if(input)input.value=data.deezerVerification.link;}
  if(deezerPanel&&data.deezerVerification)deezerPanel.innerHTML='<p>Dernière vérification : '+escape(new Date(data.deezerVerification.checkedAt).toLocaleString('fr-FR'))+' · '+escape(data.deezerVerification.link)+'</p>';
  if(deezerPanel&&data.deezerMetadata){
   const source=data.deezerMetadata;
   deezerPanel.innerHTML+='<details><summary>Données de la version confirmée sur Deezer</summary><p>Album · '+cardValue(source.album)+
    ' · Année d’édition · '+cardValue(source.releaseYear)+' · ISRC · '+cardValue(source.isrc)+'</p></details>';
  }
  const playlistPanel=root.querySelector('[data-card-playlists]');
  if(playlistPanel&&data.savedPlaylists?.length){
   playlistPanel.innerHTML='<h3>Playlists personnalisées et importées</h3><div class="music-editor-checks">'+data.savedPlaylists.map(p=>
    '<label><input type="checkbox" data-card-playlist data-member="'+p.member+'" value="'+escape(p.id)+'" '+(p.member?'checked ':'')+
    (data.eveningActive?'disabled ':'')+'> '+escape(p.name)+' <small>('+ (p.imported?'Importée':'Personnalisée par filtres')+')</small></label>').join('')+'</div>';
  }
  const albumPanel=root.querySelector('[data-card-album-related]');
  if(albumPanel)albumPanel.innerHTML=related(data.albumTracks,'Même édition dans la bibliothèque',
   track.releaseMbid?'Aucun autre titre pour cette édition.':'Renseignez l’identifiant MusicBrainz de l’édition pour relier ses titres.');
  const versionPanel=root.querySelector('[data-card-version-related]');
  if(versionPanel){
   versionPanel.hidden=false;
  }
  if(versionPanel){
   versionPanel.innerHTML='<h3>Comparer les enregistrements et les suggestions</h3><div class="row">'+
    button('Écouter cette fiche','listen',track.id,data.eveningActive||!previewFor(track)?.url?'disabled':'')+'</div><ul>'+
    (data.versionTracks||[]).map(v=>'<li><strong>'+escape(v.artist+' — '+v.title)+'</strong> · '+escape(v.relation)+
     ' · '+cardValue(v.year)+' · '+cardValue(cardChoices.versionType[v.versionType])+ ' '+
     button('Écouter cette version','card-version-listen',v.id,!v.audio||data.eveningActive?'disabled':'')+' '+
     button('Ouvrir la fiche','card-related',v.id)+(v.relation==='Correspondance à confirmer'&&!data.eveningActive?button('Associer','live-associate',v.id):'')+'</li>').join('')+'</ul>'+button('Ajouter une autre version','live-add-version',track.id)+(track.versionGroup?button('Retirer mon association','live-unassociate',track.id):'');
  }
  const workPanel=root.querySelector('[data-card-work-related]');
  if(workPanel&&track.work){
   void loadBrowsePosters().then(()=>{
   if(!workPanel.isConnected)return;
   const matches=(browseTracksCache||[]).filter(row=>normalizeMusicLabel(row.work||'')===normalizeMusicLabel(track.work));
   const workKinds=new Set(matches.map(row=>(row.playlists||[]).find(tag=>['films','series','shows','cartoons'].includes(tag))).filter(Boolean));
   const ambiguous=workKinds.size>1||track.workUnconfirmed;
   const poster=track.workPoster?{url:track.workPoster}:ambiguous?null:lookupWorkPoster(track.work),year=ambiguous?null:workReleaseYear(track.work);
   workPanel.innerHTML=(poster?'<img class="music-card-poster" src="'+escape(poster.url)+'" alt="Affiche de '+escape(track.work)+'" loading="lazy">':'')+
    '<p>Année de l’œuvre · '+cardValue(year)+'</p>'+button('Gérer les affiches','posters')+
    related(data.workTracks,'Autres titres associés','Aucun autre titre avec cette association confirmée.');
   });
  }
  const a=data.analysis,analysis=a?.analysis,p=analysis?.profile;
  const analysisPanel=root.querySelector('[data-card-analysis]');
  if(analysisPanel){
   const profile=p?'<p>Tempo : '+cardValue(p.bpm)+' BPM · Niveau RMS : '+cardValue(p.rmsDb)+' dBFS · Dynamique : '+cardValue(p.dynamicDb)+' dB · Activité : '+(typeof p.activity==='number'?Math.round(p.activity*100)+' %':'Non renseignée')+'</p>':'<p>Profil acoustique non disponible.</p>';
   const structure=analysis?.structure?.segments||[];
   const segments=structure.length?'<p>Structure prédite, à confirmer : '+structure.map(s=>cardValue(s.label)+' '+cardValue(s.start)+'–'+cardValue(s.end)+' s').join(' · ')+'</p>':'';
   const candidates=(analysis?.candidates||[]).map(c=>'<div class="row"><span>'+cardValue(c.start)+'–'+cardValue(c.start+c.duration)+' s · '+cardValue(({easy:'Facile',medium:'Moyen',hard:'Difficile'})[c.review?.difficulty==='auto'?c.difficulty:c.review?.difficulty||c.difficulty])+' · '+cardValue(c.review?.section==='auto'?c.section:c.review?.section||c.section)+'</span>'+button('Écouter','card-excerpt',String(c.start),data.eveningActive?'disabled':'')+'<details><summary>Corriger l’extrait</summary><label>Section <select data-card-section>'+Object.entries({auto:'Automatique',unknown:'Non identifié',intro:'Intro',verse:'Couplet',chorus:'Refrain',bridge:'Pont',outro:'Fin',instrumental:'Instrumental',solo:'Solo',break:'Break','pre-chorus':'Pré-refrain'}).map(([v,n])=>'<option value="'+v+'" '+(v===(c.review?.section||'auto')?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Difficulté <select data-card-difficulty>'+Object.entries({auto:'Automatique',easy:'Facile',medium:'Moyen',hard:'Difficile'}).map(([v,n])=>'<option value="'+v+'" '+(v===(c.review?.difficulty||'auto')?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label><input type="checkbox" data-card-title-risk '+(c.review?.titleRisk?'checked':'')+'> Le titre est prononcé</label>'+button('Enregistrer l’extrait','card-excerpt-review',String(c.start),data.eveningActive?'disabled':'')+'</details></div>').join('');
   const totals=a?.totals;
   const aggregate=totals?.responses?'<p>'+new Intl.NumberFormat('fr-FR',{style:'percent',maximumFractionDigits:1}).format(totals.correct/totals.responses)+' de bonnes réponses sur '+format.format(totals.responses)+' réponses enregistrées pour les extraits de ce MP3.</p>':'';
   const observed=(a?.observations||[]).map(o=>'<li>'+cardValue(o.start)+' s · '+cardValue(o.target)+' / '+cardValue(o.input)+' · '+Math.round(o.rate*100)+' % · '+cardValue(o.total)+' réponses · '+cardValue(o.rounds)+' manches'+(Number.isFinite(o.meanRecognitionMs)?' · '+(o.meanRecognitionMs/1000).toFixed(2)+' s de reconnaissance moyenne':'')+(Number.isInteger(o.responded)?' · '+o.responded+' répondants':'')+'</li>').join('');
   const games=typeof options.cardGames==='function'?options.cardGames(track):[];
   const compatibility=games.length?'<h3>Compatibilité des jeux actifs</h3><ul>'+games.map(g=>'<li><strong>'+escape(g.name)+'</strong> · '+escape(g.missing.length?g.missing.join(' ; '):'Ressources individuelles présentes')+'<small> · '+escape(g.notes)+'</small></li>').join('')+'</ul><p class="mini">Cette vérification individuelle ne garantit pas une partie complète.</p>':'';
   analysisPanel.innerHTML=(a?.localId?button(analysis?.detail?'Recalculer le MP3':'Analyser le MP3','card-analyze','',data.eveningActive?'disabled':''):'')+(data.analysisError?'<p>Erreur de lecture : '+escape(data.analysisError)+'</p>':analysis?'<p>Analyse '+cardValue(analysis.engine)+' · version '+cardValue(analysis.version)+' · durée '+cardValue(analysis.duration)+' s</p>'+profile+segments+analysisDetailMarkup(analysis,a.localId,escape,data.eveningActive)+candidates:'<p>Aucune analyse enregistrée pour ce MP3.</p>')+'<h3>Statistiques disponibles</h3>'+(a?'<p>'+cardValue(a.heard)+' utilisations d’extraits dans le relevé local · dernière : '+(a.lastHeard?escape(new Date(a.lastHeard).toLocaleString('fr-FR')):'Non renseignée')+'.</p>':'<p>Pas de relevé local associé.</p>')+aggregate+(observed?'<ul>'+observed+'</ul>':'<p>Aucune difficulté observée disponible.</p>')+'<p class="mini">Les moyennes et résultats globaux non collectés ne sont pas estimés.</p>'+compatibility;
   if(analysis?.detail)bindAnalysisDetail(analysisPanel.querySelector('[data-analysis-detail]'),analysis,request,data.eveningActive);
   if(data.karaoke)analysisPanel.insertAdjacentHTML('beforeend','<section class="control"><h3>Paroles & Karaoké</h3><p>'+escape(data.karaoke.status)+'</p><button class="btn ghost" data-action="karaoke-studio" data-value="'+escape(data.karaoke.localId||'')+'">Ouvrir Paroles & Karaoké</button></section>');
  }
  const panel=root.querySelector('[data-card-history]');
  if(panel){
   const reviewLabelsByState={unprocessed:'Non traité',verified:'Vérifié',review:'À vérifier',missing:'Introuvable',
    'temporary-error':'Erreur temporaire','not-applicable':'Non applicable'};
   const locks=new Set(track.protectedFields||[]),keys=['title','artist','year',...Object.keys(cardFieldLabels),'tags','screenTags','work','artwork','deezerAssociation','playlistMembership','rejectedVersions'];
   const fields=keys.map(key=>{
    const value=key==='tags'?track.playlists.filter(t=>(summary.manualMusicTags||[]).includes(t)):key==='screenTags'?track.playlists.filter(t=>screenTags.includes(t)):key==='deezerAssociation'?track.deezerId:key==='artwork'?(track.artwork?'Pochette associée':null):track[key];
    const review=data.reviews?.[key];
    const recorded=(data.history||[]).find(event=>event.changes.some(c=>c.field===key));
    const status=locks.has(key)?recorded&&recorded.changes.some(c=>c.field===key&&c.protectedAfter)?'Validé manuellement':'Protégé (origine antérieure non précisée)':review?reviewLabelsByState[review.status]:value===null||value===undefined||value===''||Array.isArray(value)&&!value.length?'Non traité':'À vérifier';
    const check=!locks.has(key)&&!data.eveningActive&&!['playlistMembership','rejectedVersions'].includes(key)
     ?'<details><summary>Renseigner la vérification</summary><div class="row"><label>État <select data-card-review-state>'+
       Object.entries(reviewLabelsByState).map(([id,name])=>'<option value="'+id+'" '+(id===review?.status?'selected':'')+'>'+name+'</option>').join('')+
       '</select></label><label>Source ou note <input data-card-review-source maxlength="240" value="'+escape(review?.source||'')+'"></label>'+
       button('Enregistrer l’état','card-field-review',key)+'</div></details>':'';
    const provenance=review?'<small> · '+escape(review.source||'Contrôle manuel')+' · '+escape(new Date(review.at).toLocaleDateString('fr-FR'))+'</small>':
     recorded?'<small> · '+escape(recorded.source)+' · '+escape(new Date(recorded.created).toLocaleDateString('fr-FR'))+'</small>':'';
    return '<li><strong>'+escape(cardFieldName(key))+'</strong> · '+cardValue(value)+' · '+escape(status)+provenance+
     (locks.has(key)?' '+button('Déverrouiller','card-unlock',key,data.eveningActive?'disabled':''):'')+check+'</li>';
   }).join('');
   const audioState=data.track.manualAudio?'Validé manuellement':({verified:'Vérifié','credit-verified':'Vérifié',ambiguous:'À vérifier',
    'no-match':'Introuvable',unavailable:'Introuvable','credit-review':'À vérifier'})[data.track.audioStatus]||
    (data.track.audioRetryAt?'Erreur temporaire':data.track.localFile?'Vérifié':data.track.preview?'À vérifier':'Non traité');
   const history=(data.history||[]).map(h=>'<details class="control"><summary>'+escape(new Date(h.created).toLocaleString('fr-FR'))+' · '+escape(({manual:'Correction',unlock:'Déverrouillage',restore:'Restauration',reset:'Réinitialisation'})[h.action]||h.action)+'</summary>'+h.changes.map(c=>'<p>'+escape(cardFieldName(c.field))+' : '+cardValue(c.before)+' → '+cardValue(c.after)+' · '+(c.protectedAfter?'protégé':'non protégé')+'</p>').join('')+'<p>Source : '+escape(h.source)+'</p></details>').join('');
   panel.innerHTML='<div data-card-verification></div><p>Source du catalogue : '+cardValue(track.source)+' · Année : '+cardValue(track.yearSource)+' · Classification : '+cardValue(track.classificationSource)+'</p><p>Audio : '+escape(trackStatus(track))+' · '+audioState+' '+button('Audio','card-jump','audio')+' · '+(track.artwork?'Pochette associée':'Pochette manquante')+' '+button('Pochette','card-jump','album')+'</p><details class="control"><summary>État des informations et protections</summary><ul>'+fields+'</ul></details><h3>Historique des nouvelles corrections</h3>'+(history||'<p>Aucune correction historisée.</p>')+(history?button('Restaurer la dernière modification','card-restore','',data.eveningActive?'disabled':''):'');
  }
  const verificationPanelElement=root.querySelector('[data-card-verification]');if(verificationPanelElement)void loadVerificationCard(track.id,verificationPanelElement);
  const status=root.querySelector('[data-card-availability]');if(status)status.textContent=data.eveningActive?'Soirée active · corrections et préécoutes désactivées.':'Fiche locale · les recherches externes restent volontaires.';
  if(data.eveningActive)for(const el of root.querySelectorAll('[data-library="music-editor-save"],[data-library="music-editor-reset"],[data-library="listen"],[data-library="manual-preview-inspect"],[data-library="manual-preview-refresh"],[data-library="editor-verify"],[data-library="card-art-search"],[data-library="card-art-preview"]'))el.disabled=true;
 }
 async function loadCardData(track){
  const panel=root.querySelector('[data-card-availability]');
  try{
   const data=await request('/api/library/track-card?id='+encodeURIComponent(track.id));
   if(!panel?.isConnected||editingTrack!==track)return;
   const fresh={...data.track,excluded:track.excluded};
   const relevant=['title','artist','year','work','playlists','protectedFields',...Object.keys(cardFieldLabels)];
   if(relevant.some(key=>JSON.stringify(track[key]??null)!==JSON.stringify(fresh[key]??null))){
    if(Object.keys(cardChanges(track)).length){panel.textContent='La fiche a changé depuis la liste. Annulez puis ouvrez à nouveau pour éviter une modification concurrente.';return;}
    showMusicEditor(fresh,data,activeCardTab());return;
   }
   cardDetails=data;showCardData(data);
  }catch(error){if(panel?.isConnected)panel.textContent='Fiche détaillée indisponible : '+error.message;}
 }
 function showMusicEditor(track,details=null,initialTab='identity'){
  editingTrack=track;cardDetails=details;manualPreview=null;artworkDraft=null;
  generation++;clearTimeout(timer);
  const editable=new Set(summary.manualMusicTags||[]),selected=new Set(track.playlists);
  const categories=summary.categories.filter(group=>group.playlists.some(p=>editable.has(p.id)));
  const screen=summary.categories.find(group=>group.id==='screen')?.playlists||[];
  const cover=track.artwork?'<img src="'+escape(track.artwork)+'" alt="Pochette associée" width="100" height="100" loading="lazy">':'<div class="music-editor-cover" aria-hidden="true">♫</div>';
  const checkbox=(p,kind)=>'<label><input type="checkbox" '+kind+' value="'+escape(p.id)+'" '+(selected.has(p.id)?'checked':'')+'> '+escape(p.name)+'</label>';
  const tabs=musicCardGroups.flatMap(group=>group.tabs);
   const group=musicCardGroup(initialTab);
  const pane=(id,body)=>'<div class="music-editor-pane'+(id===initialTab?'':' hidden')+'" data-editor-pane="'+id+'">'+body+'</div>';
  const batchBar=reviewBatch?.active?'<aside class="music-batch-toolbar" aria-label="Correction en série"><strong>'+escape(reviewLabels[reviewBatch.kind])+' · fiche '+(reviewBatch.index+1)+' / '+reviewBatch.rows.length+'</strong><div class="row">'+button('Précédent','batch-prev','',reviewBatch.index===0?'disabled':'')+button('Écouter','listen',track.id)+button('Rechercher','batch-search',track.id)+button('Passer','batch-next')+button('Quitter et reprendre','batch-exit')+'</div></aside>':'';
  const at=editorContext.findIndex(row=>row.id===track.id);
  const cardNav=!reviewBatch?.active&&at>=0?'<span>Fiche '+(at+1+editorLegacyOffset)+(editorLegacyParams?' · sélection':' / '+editorContext.length)+'</span>'+button('← Précédente','card-prev','',at===0&&(!editorLegacyParams||editorLegacyOffset===0)?'disabled':'')+button('Suivante →','card-next','',at===editorContext.length-1&&(!editorLegacyParams||editorLegacyNext===null)?'disabled':''):'';
  const cardTarget=browseEditorReturn&&!editorOrigin&&!qualityReturn&&!reviewBatch?.active&&root.querySelector('[data-library-card-pane]')||root;
  cardTarget.innerHTML='<section class="music-library music-editor"><div class="row">'+button('← Retour à la liste','music-editor-back')+cardNav+button('Supprimer la chanson','delete-music',track.id)+'</div>'+batchBar+'<h1>Fiche musicale</h1><div class="control music-editor-header">'+cover+'<div><h2>'+escape(track.title)+'</h2><p>'+escape(track.artist)+' · '+(track.year||'Année inconnue')+'</p><p>'+escape(track.work||'')+'</p><p data-editor-audio-status>'+escape(trackStatus(track))+'</p><div class="row">'+button('Écouter','listen',track.id,previewFor(track)?.url?'':'disabled')+'</div><p data-card-availability role="status">Chargement de la fiche locale…</p></div></div><nav class="music-library-actions" aria-label="Fiche musicale">'+musicCardGroups.map(g=>button(g.label,'editor-group',g.id,'aria-pressed="'+(g.id===group.id)+'"')).join('')+'</nav><nav class="music-library-actions" aria-label="Rubriques de la fiche">'+tabs.map(([id,name])=>button(name,'editor-tab',id,'aria-pressed="'+(id===initialTab)+'"'+(musicCardGroup(id).id===group.id?'':' hidden style="display:none"'))).join('')+'</nav>'+
   pane('identity','<div class="control">'+manualPreviewMarkup(track)+'<div data-card-deezer-metadata></div></div><div class="control music-editor-fields"><label>Titre <input data-music-edit="title" maxlength="180" value="'+escape(track.title)+'"></label><label>Interprète <input data-music-edit="artist" maxlength="180" value="'+escape(track.artist)+'"></label><label>Année du catalogue / Chronoscope <input data-music-edit="year" type="number" min="1900" max="'+new Date().getFullYear()+'" value="'+(track.year||'')+'" placeholder="Inconnue"></label><p>'+escape(track.yearSource||'Année du catalogue ou à confirmer')+'</p><p>Genres déclarés : '+escape((track.genreLabels||[]).join(', ')||'non renseignés')+'</p><p class="mini">L’année du catalogue prime si elle est corrigée manuellement. Sinon, une année originale renseignée alimente Chronoscope.</p></div>'+cardFields(track,['alternateTitle','collaborators','originalYear','recordingYear','versionType','language','origin','subgenres','durationSeconds','isrc','recordingMbid']))+
   pane('album',(summary.resourcesEnabled?button('Gérer l’édition et sa pochette','resource-card','album'):'')+cardFields(track,['album','albumArtist','releaseYear','releaseDate','releaseType','releaseMbid'])+
    (summary.resourcesEnabled?'':'<div class="control"><h3>Pochette</h3><div class="row">'+button('Chercher sur Deezer','card-art-search')+
    '<label>Lien direct HTTPS <input type="url" data-card-image-url maxlength="500"></label>'+
    '<label>Depuis cet ordinateur <input type="file" accept="image/jpeg,image/png,image/webp" data-card-image-file></label>'+
    button('Prévisualiser','card-art-preview')+'</div><div class="row" data-card-artwork-preview aria-live="polite"></div></div>')+'<div data-card-album-related></div>')+
   pane('audio','<div class="control"><h3>Source musicale</h3><p data-editor-audio-detail>'+escape(trackStatus(track))+'</p>'+(track.deezerLink?'<p><a href="'+escape(track.deezerLink)+'" target="_blank" rel="noopener noreferrer">Version Deezer associée</a></p>':'')+'<div class="row">'+button('Rechercher / vérifier l’extrait','editor-verify',track.id)+button('Écouter','listen',track.id,previewFor(track)?.url?'':'disabled')+'</div><audio data-library-audio controls hidden></audio><p class="mini">La recherche contrôle le titre et les crédits. Une version incertaine n’est pas automatiquement associée.</p>'+button('Compléter avec un lien Deezer','card-jump','identity')+'</div>')+
   pane('playlists',categories.map(group=>'<fieldset class="control"><legend>'+escape(group.name)+'</legend><div class="music-editor-checks">'+group.playlists.filter(p=>editable.has(p.id)).map(p=>checkbox(p,'data-music-edit-tag')).join('')+'</div></fieldset>').join('')+cardFields(track,['mood','themes','cataloguePopularity','estimatedDifficulty'])+'<div class="control" data-card-playlists></div><h3>Autres playlists associées</h3><p class="mini">'+escape(track.playlists.filter(id=>!editable.has(id)&&!screenTags.includes(id)).map(label).join(' · ')||'Aucune')+'</p>')+
   pane('screen',(summary.resourcesEnabled?button('Gérer les œuvres et leurs affiches','resource-card','work'):'')+'<div class="control"><h3>Œuvre associée</h3><label>Film, série ou émission <input data-music-edit="work" maxlength="180" value="'+escape(track.work||'')+'" placeholder="Nom de l’œuvre"></label><p class="mini">'+escape(track.workUnconfirmed?'Lien à confirmer':track.work?'Œuvre déjà associée':'Aucune œuvre associée')+'</p><div class="music-editor-checks">'+screen.map(p=>checkbox(p,'data-music-edit-screen')).join('')+'</div></div>'+cardFields(track,['workUse'])+'<div data-card-work-related></div>')+
   pane('versions',cardFields(track,['concertName','tourName','performanceDate','festival','compositionMbid','liveCategories'])+'<div class="control"><p>La date du concert, l’année de la chanson originale et la date de publication sont indépendantes.</p><h3>Original et reprises</h3><p>Les suggestions MusicBrainz ne deviennent pas automatiquement des réponses de jeu.</p>'+button('Rechercher les versions liées','music-versions',track.id)+'<div data-music-versions aria-live="polite">'+versionMarkup(track,null)+'</div></div><div class="control" data-card-version-related></div>')+
   pane('analysis','<div class="control" data-card-analysis>Lecture des analyses enregistrées…</div><h3>Préparation des ressources futures</h3>'+cardFields(track,['recordingLocation','audioStartSeconds','introSeconds','vocalStartSeconds','introHighlight','karaokeStatus'])+'<p class="mini">Les repères manuels restent distincts des analyses. Les applaudissements, interventions parlées, solos et refrains ne sont pas déduits du titre ; leur détection détaillée relève du chantier 13.</p>')+
   pane('history','<div class="control" data-card-history>Chargement de l’historique…</div>')+
   '<div class="row music-editor-save">'+button('Enregistrer les corrections','music-editor-save',track.id)+button('Annuler les modifications','card-cancel',track.id)+(track.manualCorrection?button('Rétablir les données automatiques','music-editor-reset',track.id):'')+'<p data-library-message role="status" aria-live="polite" style="width:100%;margin:0"></p></div></section>';
  void loadVersions(track);
  if(details)showCardData(details);else void loadCardData(track);
 }

 async function reloadEditedCard(id,tab,notice){
  previews.delete(id);options.invalidate();invalidateBrowse();albumCache=null;
  const data=await request('/api/library/track-card?id='+encodeURIComponent(id));
  if(editingTrack?.id!==id)return;
  const fresh={...data.track,excluded:editingTrack.excluded};
  editorContext=editorContext.map(row=>row.id===id?fresh:row);
  currentTracks=currentTracks.map(row=>row.id===id?fresh:row);
  showMusicEditor(fresh,data,tab);message(notice);
 }

 function stillNeedsReview(track,kind){
  if(kind==='audio')return !track.preview;
  if(kind==='artwork')return !track.artwork;
  if(kind==='year')return !track.year;
  if(kind==='metadata')return Boolean(track.deezerId&&(!track.album||!track.isrc||!track.releaseYear||!track.versionType));
  if(kind==='genre')return track.classificationReview===true;
  return true;
 }
 async function advanceDeezerBatch(id){
  const batch=reviewBatch;if(!batch?.active)return;
  const card=await request('/api/library/track-card?id='+encodeURIComponent(id));
  if(reviewBatch!==batch||editingTrack?.id!==id)return;
  if(!stillNeedsReview(card.track,batch.kind))batch.rows.splice(batch.index,1);else batch.index++;
  while(batch.index<batch.rows.length){
   const next=await request('/api/library/track-card?id='+encodeURIComponent(batch.rows[batch.index].id));
   if(reviewBatch!==batch||editingTrack?.id!==id)return;
   if(!stillNeedsReview(next.track,batch.kind)){batch.rows.splice(batch.index,1);continue;}
   batch.rows[batch.index]=next.track;saveReviewBatch();showMusicEditor(next.track,next);message('Correction enregistrée.');return;
  }
  reviewBatch=null;saveReviewBatch();editingTrack=null;showReview();message('Fin de la liste. Les anomalies non résolues restent disponibles.');
 }
 function saveReviewBatch(){try{if(reviewBatch)localStorage.setItem('declic.musicReviewBatch',JSON.stringify({kind:reviewBatch.kind,index:reviewBatch.index}));else localStorage.removeItem('declic.musicReviewBatch');}catch{}}
 async function fetchReviewRows(kind,progress){
  const first=await request('/api/library/tracks?offset=0&q=&sort=title&excluded=0&playlist=mix&review='+encodeURIComponent(kind));
  const pageSize=Number(first.next)||first.tracks.length||1,offsets=[];
  for(let offset=first.next;offset!==null&&offset<first.total;offset+=pageSize)offsets.push(offset);
  const rows=[...first.tracks];
  for(let i=0;i<offsets.length;i+=6){const pages=await Promise.all(offsets.slice(i,i+6).map(offset=>request('/api/library/tracks?offset='+offset+'&q=&sort=title&excluded=0&playlist=mix&review='+encodeURIComponent(kind))));for(const page of pages)rows.push(...page.tracks);if(progress?.isConnected)progress.textContent='Liste préparée : '+format.format(rows.length)+' / '+format.format(first.total)+' fiches.';}
  return rows;
 }
 const message=value=>{for(const node of root.querySelectorAll('[data-library-message]'))node.textContent=value;};

 function renderDeezerReportRows(){
  const target=root.querySelector('[data-deezer-report-rows]');
  if(!target||!deezerReport)return;
  const labels={existing:'Déjà présent',new:'Nouveau titre',conflict:'Version à vérifier',duplicate:'Doublon dans cet import',excluded:'Titre exclu'};
  const rows=deezerReport.rows.filter(row=>deezerReportFilter==='all'||row.status===deezerReportFilter);
  const pageSize=25,lastPage=Math.max(0,Math.ceil(rows.length/pageSize)-1);
  deezerReportPage=Math.min(lastPage,Math.max(0,deezerReportPage));
  const start=deezerReportPage*pageSize;
  const navigation='<div class="row">'+button('Précédent','deezer-report-page',String(deezerReportPage-1),deezerReportPage===0?'disabled':'')+'<span>Page '+(deezerReportPage+1)+' / '+(lastPage+1)+' · '+rows.length+' titre(s)</span>'+button('Suivant','deezer-report-page',String(deezerReportPage+1),deezerReportPage===lastPage?'disabled':'')+'</div>';
  target.innerHTML='<div class="row"><label>Afficher <select data-library="deezer-report-filter" aria-label="Filtrer le rapport d’importation">'+[['all','Tous les titres'],...Object.entries(labels)].map(([id,name])=>'<option value="'+id+'" '+(deezerReportFilter===id?'selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label></div>'+navigation+
   (rows.length?'<ul class="music-library-list">'+rows.slice(start,start+pageSize).map(row=>{
    const groups=new Map();
    for(const p of row.existingPlaylists||[]){if(!groups.has(p.category))groups.set(p.category,[]);groups.get(p.category).push(p.name);}
    const membership=[...groups].map(([category,names])=>'<div class="mini"><strong>'+escape(category)+' :</strong> '+escape(names.join(' · '))+'</div>').join('');
    const explanation=row.status==='conflict'?'Correspondance non confirmée : playlists de la fiche proche, si identifiée.':row.status==='excluded'?'Référence exclue de la bibliothèque active.':row.status==='duplicate'?'Déjà rencontré dans ce lot ; aucun nouvel enregistrement.':row.existingInLibrary?'Déjà dans la bibliothèque avant cet import.':'Absent de la bibliothèque avant cet import.';
    const original=row.sourceTitle&&((row.sourceTitle!==row.title)||(row.sourceArtist!==row.artist))?'<div class="mini">Dans Deezer : '+escape(row.sourceArtist+' — '+row.sourceTitle)+'</div>':'';
    return '<li><div>'+(deezerJob?.stage==='preview'?'<label><input type="checkbox" data-library="deezer-include" value="'+escape(row.providerId)+'" '+(deezerSkipped.has(row.providerId)?'':'checked')+'> Inclure</label> ':'')+'<strong>'+escape(row.artist+' — '+row.title)+'</strong><div>'+escape(labels[row.status]||row.status)+'</div>'+original+'<div class="mini">'+escape([row.album,row.proposedYear?'Édition '+row.proposedYear:'',row.hasPreview?'Extrait annoncé':'',row.isrc].filter(Boolean).join(' · '))+'</div><div class="mini">'+escape(explanation)+'</div>'+ (membership||'<div class="mini">'+(row.existingInLibrary?'Aucune playlist spécifique (hors Toutes les musiques).':'Aucune appartenance confirmée avant import.')+'</div>')+'</div></li>';
   }).join('')+'</ul>':'<p>Aucun titre pour ce statut.</p>')+navigation;
 }
 function renderDeezerJob(job){
  deezerJob=job;
  const panel=root.querySelector('[data-deezer-report]');if(!panel||!job)return;
  deezerReport=job.report;
  const r=job.report,preview=job.stage==='preview',done=job.stage==='done';
  const picture=r.image?'<img src="'+escape(r.image)+'" alt="" width="90" height="90" style="object-fit:cover;border-radius:8px">':'';
  panel.innerHTML='<section class="control"><div class="row">'+picture+'<div><h2>'+escape(r.name)+'</h2><a href="'+escape(r.link)+'" target="_blank" rel="noopener noreferrer">Playlist Deezer d’origine</a></div></div><p>'+r.existing+' titres '+(done?'réutilisés':'déjà présents')+' · '+r.added+' '+(done?'ajoutés':'nouveaux')+' · '+r.conflicts+' versions à vérifier · '+r.duplicates+' doublons · '+r.excluded+' exclus de la bibliothèque.</p>'+
   (preview?'<p>Décochez les titres à écarter. Les corrections et les MP3 locaux sont conservés.</p><div class="row">'+button('Tout sélectionner','deezer-select-all')+button('Tout désélectionner','deezer-select-none')+button('Lancer l’import','deezer-start')+'</div><p data-deezer-selection></p>':
    done?'<p>'+r.previews+' sources audio annoncées ou locales · '+r.artworks+' pochettes annoncées · '+r.pending+' enrichissements à reprendre · '+(r.missingMetadata||0)+' fiches incomplètes · '+(r.userSkipped||0)+' titres écartés. Les anciens titres restent disponibles.</p>'+button('Ouvrir la playlist','playlist',r.playlistId):
    '<progress max="'+Math.max(1,job.total)+'" value="'+job.cursor+'" style="width:100%"></progress><p>'+job.cursor+' / '+job.total+' titres examinés. La bibliothèque sera mise à jour à la fin.</p>'+button(deezerRunning?'Mettre en pause':'Reprendre l’import',deezerRunning?'deezer-pause':'deezer-resume'))+
   '<h3>'+ (done?'Bilan des titres':'Prévisualisation')+'</h3><div data-deezer-report-rows></div></section>';
  renderDeezerReportRows();renderDeezerSelection();
 }
 function renderDeezerSelection(){
  const target=root.querySelector('[data-deezer-selection]');
  if(target)target.textContent=new Set(deezerReport.rows.filter(r=>!deezerSkipped.has(r.providerId)).map(r=>r.providerId)).size+' titres sélectionnés.';
  const start=root.querySelector('[data-library="deezer-start"]');if(start)start.disabled=!deezerReport.rows.some(r=>!deezerSkipped.has(r.providerId));
 }
 async function runDeezerJob(){
  if(deezerRunning||deezerJob?.stage!=='enrich')return;
  deezerRunning=true;renderDeezerJob(deezerJob);
  try{
   while(deezerRunning&&root.isConnected&&root.querySelector('[data-deezer-report]')&&deezerJob.stage==='enrich'){
    const prior=deezerJob.id;
    const job=await request('/api/library/deezer-import','POST',{action:'step',jobId:prior});
    if(!root.querySelector('[data-deezer-report]')||deezerJob?.id!==prior)break;
    deezerJob={...job,report:job.report||deezerJob.report};renderDeezerJob(deezerJob);
    if(job.providerPause){message('Deezer a signalé une erreur temporaire. Lot sauvegardé ; reprenez plus tard. Les données manquantes resteront à vérifier.');break;}
    if(job.stage==='done'){options.invalidate();invalidateBrowse();await loadSummary();message('Import enregistré. Les données manquantes restent dans À vérifier.');break;}
    await new Promise(resolve=>setTimeout(resolve,300));
   }
  }finally{deezerRunning=false;if(root.isConnected&&root.querySelector('[data-deezer-report]'))renderDeezerJob(deezerJob);}
 }
 async function loadSummary() {
  summary=await request('/api/library');
  entries=new Map(summary.categories.flatMap(group=>group.playlists).map(item=>[item.id,item]));
 }

 function refreshFilters() {
  root.querySelector('[data-library-chips]').innerHTML=chips();
  root.querySelectorAll('[data-library="filter"]').forEach(input=>{input.checked=filters[input.dataset.family]?.includes(input.value)||false;});
  offset=0;
  void loadTracks();
 }

 async function rememberRetry(track,reason){
  if(!summary.localAudio)return;
  try{await request('/api/library/preview-retry','POST',{id:track.id,reason});}catch{}
 }
 async function verify(track,automatic=false) {
  let hit,status;
  try{
   if(track.localFile&&track.preview){return {message:'MP3 local disponible',url:track.preview.preview};}
   if(track.preview&&(track.manualAudio||track.audioReviewed&&track.audioRetryAt)){
    try{await options.checkPreview(track.preview.preview);await rememberRetry(track,'success');return {message:track.manualAudio?'Association Deezer manuelle protégée':'Extrait vérifié',url:track.preview.preview,recovered:true};}
    catch{await rememberRetry(track,'playback');return {message:'Lecture temporairement indisponible · association conservée',url:track.preview.preview,retry:true};}
   }
   if(automatic&&track.audioReviewed&&track.preview)return {message:'Extrait vérifié',url:track.preview.preview};
   if(summary.localAudio){const result=await request('/api/library/preview-match?id='+encodeURIComponent(track.id));hit=result.hit;status=result.status;}
   else{
    const p=new URLSearchParams({q:(track.title+' '+track.artist).slice(0,180)});
    const {results:[hits]}=await request('/api/library/previews?'+p);
    if(hits===null)throw Error('Fournisseur audio indisponible.');
    hit=options.match(hits,track.title,track.artist);status=hit?'found':'no-match';
   }
  }catch(error){await rememberRetry(track,'provider');return {message:'Erreur fournisseur · '+error.message,url:track.preview?.preview,retry:true,providerError:true};}
  if(hit){
   try{await options.checkPreview(hit.preview);}
   catch{await rememberRetry(track,'playback');return {message:'Lecture temporairement indisponible · association conservée',url:track.preview?.preview,retry:true};}
   if(summary.localAudio)await request('/api/library/verified-preview','POST',{id:track.id,providerId:hit.id,explicit:Boolean(hit.explicit),status:'verified'});
   if(summary.localAudio&&hit.artwork&&!track.artwork)try{await request('/api/library/artwork','POST',{action:'remember',rows:[{id:track.id,url:hit.artwork}]});}catch{}
   return {message:'Extrait vérifié',url:hit.preview};
  }
  if(summary.localAudio&&!track.preview)await request('/api/library/verified-preview','POST',{id:track.id,providerId:null,explicit:false,status});
  if(status==='unavailable')await rememberRetry(track,'unavailable');
  return {message:audioMessages[status]||'Aucun extrait associé',url:track.preview?.preview,retry:status==='unavailable'};
 }

 async function scanArtwork(local=false){
  if(scanningArtwork){pauseArtwork=true;return;}
  scanningArtwork=true;pauseArtwork=false;artworkMode=local?'local':'remote';
  const action=local?'scan-local-artwork':'scan-artwork';
  const other=root.querySelector('[data-library="'+(local?'scan-artwork':'scan-local-artwork')+'"]');
  if(other)other.disabled=true;
  const control=root.querySelector('[data-library="'+action+'"]');if(control)control.textContent='Mettre en pause';
  let next=0,unmatched=0,failures=0,processed=0;
  try{
   while(root.isConnected&&!pauseArtwork&&root.querySelector('[data-library="'+action+'"]')){
    const batch=await request('/api/library/artwork','POST',{offset:next,...(local?{action:'local'}:{})});
    next=batch.next;processed+=batch.processed;unmatched+=batch.unmatched;failures+=batch.failed;
    const progress=root.querySelector('[data-artwork-progress]');
    if(progress)progress.textContent=format.format(batch.covered)+' / '+format.format(batch.total)+' pochettes référencées · '+format.format(batch.localCovered||0)+' sur le serveur · '+format.format(processed)+' examiné(s) · '+format.format(batch.remaining)+' restant(s)';
    if(next===null||!batch.processed||!root.querySelector('[data-library="'+action+'"]'))break;
    if(failures>=15){message('Trop d’erreurs : relancez plus tard. Les résultats trouvés sont conservés.');break;}
   }
   await loadSummary();refreshCatalogSummary();
   message(format.format(summary.artworkLocal||0)+' pochettes sur le serveur · '+format.format(summary.artworkCovered||0)+' référencées. '+unmatched+(local?' MP3 sans pochette intégrée':' sans correspondance exacte')+' ; '+failures+' erreurs lors de ce passage.');
  }catch(error){message('Recherche interrompue : '+error.message+' · résultats conservés.');}
  finally{
   scanningArtwork=false;artworkMode='';
   const control=root.querySelector('[data-library="'+action+'"]');if(control)control.textContent=local?'Extraire les pochettes des MP3':'Rechercher les adresses des pochettes (Deezer)';
   const other=root.querySelector('[data-library="'+(local?'scan-artwork':'scan-local-artwork')+'"]');if(other)other.disabled=false;
  }
 }
 async function scanLibrary() {
  if(scanning){pauseScan=true;return;}
  async function run() {
   scanning=true;pauseScan=false;
   const updateButton=label=>{const control=root.querySelector('[data-library="scan"]');if(control)control.textContent=label;};
   updateButton('Mettre en pause');
   message('Lecture des références du catalogue…');
   try{
    const {tracks}=await request('/api/library/candidates?playlist=mix');
    const now=Date.now();
    const eligible=track=>!track.localFile&&(track.audioRetryAt||!track.audioReviewed||!track.preview&&['legacy','unavailable'].includes(track.audioStatus));
    const pending=tracks.filter(track=>eligible(track)&&(!track.audioRetryAt||track.audioRetryAt<=now));
    const deferred=tracks.filter(track=>eligible(track)&&track.audioRetryAt>now).length;
    let processed=0,retry=0,consecutiveProviderErrors=0,providerPaused=false;
    const localCount=tracks.filter(track=>track.localFile&&track.preview).length;
    let verified=tracks.filter(track=>!track.localFile&&track.preview&&track.audioReviewed).length, newlyVerified=0;
    for(let offset=0;offset<pending.length&&!pauseScan&&root.isConnected;offset+=500){
     const batch=pending.slice(offset,offset+500);
     for(const track of batch){
      if(pauseScan||!root.isConnected||!root.querySelector('[data-library="scan"]')){pauseScan=true;break;}
      const result=await verify(track,true);
      previews.set(track.id,result);
      processed++;
      if(result.retry)retry++;
      consecutiveProviderErrors=result.providerError?consecutiveProviderErrors+1:0;
      if(result.message==='Extrait vérifié'&&result.url&&!result.retry&&!track.localFile&&!track.audioReviewed){verified++;newlyVerified++;}
      if(consecutiveProviderErrors>=3){providerPaused=true;pauseScan=true;break;}
      message(`Lot ${Math.floor(offset/500)+1} · ${processed}/${pending.length} traités · ${newlyVerified} nouveaux extraits validés · ${verified} extraits Deezer validés auparavant ou pendant ce passage · ${localCount} MP3 locaux · ${retry} à réessayer`);
      await new Promise(resolve=>setTimeout(resolve,1500));
     }
    }
    await loadSummary();refreshCatalogSummary();
    if(results())await loadTracks();
    message(`${providerPaused?'Deezer indisponible · recherche suspendue':pauseScan?'Recherche en pause':'Passage terminé'} · ${deferred} nouvelles tentatives différées · ${processed}/${pending.length} traités · ${newlyVerified} nouveaux extraits validés · ${verified} extraits Deezer validés auparavant ou pendant ce passage · ${localCount} MP3 locaux${retry?' · '+retry+' lectures à réessayer':''}`);
   }finally{
    scanning=false;updateButton(results()?'Vérifier automatiquement les extraits Deezer':'Rechercher les extraits automatiquement');
   }
  }
  if(navigator.locks){
   await navigator.locks.request('declic.library.scan',{ifAvailable:true},async lock=>{
    if(lock)await run();
    else message('Une recherche est déjà en cours dans un autre onglet.');
   });
  }else await run();
 }

 async function enrichAssistant(){
  const active=()=>root.isConnected&&root.querySelector('[data-deezer-report], [data-discovery-results]');
  let notice='';
  try{
   let count=0;
   for(let batch=0;batch<10&&active();batch++){
    const data=await request('/api/library/assistant','POST',{action:'enrich'});
    count+=data.processed;message(count+' fiches traitées · '+data.remaining+' restantes.');
    if(data.deferred){notice='Service musical temporairement indisponible pour '+data.deferred+' fiche(s) du dernier lot. '+data.remaining+' fiche(s) restent à traiter ; les informations déjà obtenues sont conservées. Relancez l’enrichissement plus tard.';break;}
    if(!data.remaining)break;
    if(batch===9)notice=data.remaining+' fiche(s) à enrichir après ce passage. Relancez pour poursuivre.';
   }
  }catch(error){notice='Enrichissement Deezer interrompu : '+error.message;}
  {
   try{
    let count=0;
    for(let batch=0;batch<10&&active();batch++){
     const data=await request('/api/library/assistant','POST',{action:'classify'});
     count+=data.classified;message(count+' titres examinés par le classement automatique · '+data.remaining+' restants.');
     if(!data.remaining)break;
     if(batch===9)notice+=(notice?' · ':'')+data.remaining+' fiche(s) à classer après ce passage.';
    }
   }catch(error){notice+=(notice?' · ':'')+'Classement automatique interrompu : '+error.message;}
  }
  // One recording per request; the MusicBrainz queue is shared with release-year lookup.
  try{for(let batch=0;batch<10&&active();batch++){
   const data=await request('/api/library/assistant','POST',{action:'relations'});
   message('Recherche des originaux et reprises · '+data.remaining+' restantes.');
   if(!data.remaining)break;
   if(batch===9)notice+=(notice?' · ':'')+data.remaining+' recherches de versions restantes ; relancez l’enrichissement.';
  }}catch(error){notice+=(notice?' · ':'')+'Recherche des versions différée : '+error.message;}
  return notice?'Les imports sont conservés. '+notice:'';
 }
 function discoverySelection(){
  const panel=root.querySelector('[data-discovery-selection]');
  if(panel)panel.textContent=discoverySelected.size+' titre(s) sélectionné(s)';
  const add=root.querySelector('[data-library="discover-add"]');if(add)add.disabled=discoveryBusy||!discoverySelected.size;
 }
 function discoveryMarkup(){
  const panel=root.querySelector('[data-discovery-results]');if(!panel)return;
  const visible=discoveryRows.filter(row=>!root.querySelector('[data-discovery-new-only]')?.checked||row.status==='new');
  const statuses={new:'Nouveauté possible',link:'Déjà référencé · associer Deezer',existing:'Déjà présent',conflict:'Doublon ou version à vérifier',excluded:'Titre exclu'};
  panel.innerHTML='<div class="row">'+button('Tout sélectionner sur cette page','discover-all')+button('Tout désélectionner','discover-clear')+'</div>'+
   (visible.length?'<ul class="music-library-tracks">'+visible.map(row=>'<li>'+(row.artwork?'<img src="'+escape(row.artwork)+'" width="48" height="48" alt="" loading="lazy">':'')+'<div><strong>'+escape(row.title)+'</strong><span>'+escape(row.artist)+(row.album?' · '+escape(row.album):'')+(row.year?' · '+row.year:'')+'</span><small>'+escape(row.versionCandidate?'Version différente proposée · '+row.relatedTitle:statuses[row.status]||'À vérifier')+' · '+(row.hasPreview?'Extrait annoncé disponible':'Sans extrait Deezer annoncé')+'</small><small>'+escape(row.reason||'Source Deezer')+(row.evidence&&/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/.test(row.evidence)?' · <a href="'+escape(row.evidence)+'" target="_blank" rel="noopener noreferrer">Classement sourcé</a>':'')+' · <a href="https://www.deezer.com/track/'+escape(row.providerId)+'" target="_blank" rel="noopener noreferrer">Source</a></small>'+(row.playlists?.length?'<small>'+escape(row.playlists.map(label).join(' · '))+'</small>':'')+'</div>'+(row.hasPreview?button('Écouter','discover-listen',row.providerId):'')+(['existing','link'].includes(row.status)&&row.id?button('Ouvrir la fiche','discover-card',row.id):'')+button('Écarter','discover-refuse',row.providerId)+'<label><input type="checkbox" data-library="discover-select" value="'+escape(row.providerId)+'" '+(discoverySelected.has(row.providerId)?'checked ':'')+(!['new','link'].includes(row.status)?'disabled':'')+'> Ajouter</label></li>').join('')+'</ul>':'<p>Aucun titre correspondant sur cette page.</p>')+
   pageControls(discoveryHistory.length?discoveryHistory.at(-1):null,discoveryNext,'discover-page');
  discoverySelection();
 }
 async function loadDiscovery(){
  const current=++generation;
  const panel=root.querySelector('[data-discovery-results]');if(!panel)return;
  panel.textContent='Recherche dans Deezer…';
  const page=await request('/api/library/discovery?'+new URLSearchParams({q:discoveryQuery,mode:discoveryMode,offset:String(discoveryPage)}));
  if(current!==generation||!root.querySelector('[data-discovery-results]'))return;
  discoveryRows=page.rows;discoveryNext=page.next;
  for(const row of discoveryRows)if(!['new','link'].includes(row.status))discoverySelected.delete(row.providerId);
  discoveryMarkup();
 }
 function showDiscovery({restore=false}={}){
  generation++;clearTimeout(timer);
  if(!restore){discoveryQuery='';discoveryMode='artist';discoveryPage=0;discoveryNext=null;discoveryHistory=[];discoveryRows=[];discoverySelected.clear();discoveryDest=[];discoveryNewOnly=false;}
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Ajouter des titres à la bibliothèque</h1><p>Découvrez les titres classés par indice Deezer. Une recherche par mots-clés suggère des candidats, sans prouver leur appartenance au thème ni leur notoriété historique. Ajoutez uniquement les titres choisis.</p><div class="row">'+(reviewBatch?button('Reprendre la correction en série','batch-review','resume'):'')+'<select data-discovery-mode aria-label="Mode de recherche"><option value="artist">Par artiste (nom exact)</option><option value="title">Par titre</option><option value="link">Lien Deezer ou identifiant</option><option value="keyword">Thème, genre, ambiance, pays, film, événement (mots-clés)</option><option value="year">Année / période</option><option value="chart">Classement Deezer actuel</option><option value="historical">Top 10 historiques UK / USA (année ou 1980-1989)</option></select><input data-discovery-query type="search" maxlength="500" placeholder="Artiste, titre, période ou lien Deezer…" aria-label="Artiste, titre ou période">'+button('Rechercher','discover-search')+'</div><div class="row"><label>Suggestions de recherche <select data-library="discover-preset"><option value="">Choisir un thème</option><option value="historical|1980-1989">Top 10 historiques années 80</option><option value="historical|1990-1999">Top 10 historiques années 90</option><option value="historical|2000-2009">Top 10 historiques années 2000</option><option value="keyword|tubes français années 2000">Succès français années 2000 · recherche</option><option value="keyword|tubes été">Tubes de l’été · recherche</option><option value="keyword|musique de films">Cinéma · recherche</option><option value="keyword|génériques télévision">Télévision · recherche</option><option value="keyword|classic rock">Classiques du rock · recherche</option><option value="keyword|party hits">Soirée festive · recherche</option><option value="keyword|live concert">Versions live · recherche</option><option value="keyword|cover reprise">Reprises · recherche</option></select></label></div><div class="row"><strong data-discovery-selection>0 titre(s) sélectionné(s)</strong>'+button('Ajouter les titres sélectionnés','discover-add','','disabled')+'</div><div class="row"><label>Ajouter aussi aux playlists classiques <select data-discovery-dest multiple size="3">'+summary.categories.flatMap(g=>g.playlists.filter(p=>p.kind==='classic').map(p=>'<option value="'+escape(p.id)+'">'+escape(p.name)+'</option>')).join('')+'</select></label>'+button('Rétablir les suggestions écartées','discover-restore')+'</div><label><input type="checkbox" data-library="discover-only-new" data-discovery-new-only> Nouveautés uniquement</label><audio data-discovery-audio controls></audio><div data-discovery-results aria-live="polite"></div><p data-library-message role="status"></p></section>';
 if(restore){root.querySelector('[data-discovery-mode]').value=discoveryMode;root.querySelector('[data-discovery-query]').value=discoveryQuery;root.querySelector('[data-discovery-new-only]').checked=discoveryNewOnly;for(const opt of root.querySelector('[data-discovery-dest]').options)opt.selected=discoveryDest.includes(opt.value);discoveryMarkup();}
  }
 let aiBundle=null,aiRows=[],aiPage=0,aiSelected=new Set(),aiAllowManual=false;
 const aiEndpoint='/api/library/classification-transfer';
 async function aiHistory(){
  const target=root.querySelector('[data-ai-history]');if(!target)return;
  const {history}=await request(aiEndpoint+'?action=history');
  if(!target.isConnected)return;
  target.innerHTML=history.length?history.map(h=>'<p>'+escape(new Date(h.created).toLocaleString('fr-FR'))+' · '+format.format(h.count)+' corrections · '+(h.undone?'Annulé':'Appliqué')+'</p>').join(''):'<p>Aucun import enregistré.</p>';
  const undo=root.querySelector('[data-library="ai-undo"]');if(undo)undo.disabled=!history.some(h=>!h.undone);
 }
 function showAiTransfer(){
  generation++;clearTimeout(timer);aiBundle=null;aiRows=[];aiPage=0;aiSelected.clear();
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>Catalogue · analyse IA externe</h1><p>Téléchargez les fiches et les consignes pour votre IA, avec les adresses disponibles des pochettes et extraits. Importez ensuite les propositions et validez les changements. Aucun MP3 ni chemin de fichier privé n’est transmis.</p><h2>1. Exporter</h2><div class="row"><label>Périmètre <select data-ai-scope><option value="all">Toute la bibliothèque active</option><option value="review">Titres à vérifier</option><option value="media">Médias manquants ou en anomalie</option><option value="new">Titres importés non corrigés</option><option value="selection">Sélection de playlists</option></select></label><label>Lot <select data-ai-limit><option value="0">Tous les titres</option><option value="500">500 titres</option><option value="250">250 titres</option><option value="100">100 titres</option></select></label><label>Départ (0 = début) <input data-ai-offset type="number" min="0" value="0"></label></div><label>Playlists (Ctrl/Cmd pour plusieurs) <select data-ai-playlists multiple size="5">'+summary.categories.flatMap(g=>g.playlists.filter(p=>p.id!=='mix').map(p=>'<option value="'+escape(p.id)+'">'+escape(g.name+' · '+p.name)+'</option>')).join('')+'</select></label><div class="row">'+button('Exporter le catalogue avec consignes','ai-export')+'</div><h2>2. Importer les propositions</h2><p>Les nouvelles références Deezer sont vérifiées auprès du catalogue officiel (25 maximum par fichier). Les liens existants et les MP3 sont conservés. Une adresse annoncée ne garantit pas la disponibilité de lecture.</p><input data-ai-file type="file" accept=".json,application/json"><label><input type="checkbox" data-ai-manual> Autoriser aussi les corrections de fiches déjà modifiées manuellement</label><div class="row">'+button('Vérifier le fichier et les références Deezer','ai-inspect')+'</div><div data-ai-report></div><h2>3. Historique et restauration</h2>'+button('Annuler le dernier import','ai-undo','','disabled')+'<div data-ai-history></div><p data-library-message role="status" aria-live="polite"></p></section>';
  void aiHistory().catch(error=>message(error.message));
 }
 function renderAiReport(){
  const panel=root.querySelector('[data-ai-report]');if(!panel)return;
  const ready=aiRows.filter(r=>r.status==='ready'),start=aiPage*50;
  const changedFields=(before,after)=>{
   const flat=value=>({...Object.fromEntries(Object.entries(value||{}).filter(([key])=>!['metadata','media','protectedFields'].includes(key))),...value?.metadata,...value?.media});
   const a=flat(before),b=flat(after);
   return Object.keys(b).filter(key=>JSON.stringify(a[key])!==JSON.stringify(b[key])).map(key=>({key,before:a[key],after:b[key]}));
  };
  const names={ready:'Proposition valide',conflict:'Conflit',protected:'Protégée',unchanged:'Inchangée',invalid:'Refusée'};
  panel.innerHTML='<h3>Bilan de vérification</h3><p>'+format.format(aiRows.length)+' propositions · '+format.format(ready.length)+' valides · '+format.format(aiRows.length-ready.length)+' non applicables · '+format.format(aiSelected.size)+' sélectionnées</p><div class="row">'+button('Sélectionner confiance haute','ai-high')+button('Tout désélectionner','ai-none')+button('Appliquer la sélection','ai-apply','',aiSelected.size?'':'disabled')+'</div>'+pageControls(aiPage?aiPage-1:null,start+50<aiRows.length?aiPage+1:null,'ai-page')+'<ul>'+aiRows.slice(start,start+50).map(r=>'<li><label>'+(r.status==='ready'?'<input type="checkbox" data-ai-select value="'+escape(r.id)+'" '+(aiSelected.has(r.id)?'checked':'')+'> ':'')+'<strong>'+escape(r.artist+' — '+r.title)+'</strong> · '+escape(names[r.status]||r.status)+'</label><p>'+escape(r.reason||'')+'</p>'+(r.status==='ready'?'<p>Confiance : '+escape(r.confidence)+' · '+changedFields(r.before,r.after).map(field=>escape(field.key)+': '+escape(JSON.stringify(field.before))+' → '+escape(JSON.stringify(field.after))).join('<br>')+'</p><p>'+r.sources.map(s=>escape(s)).join(' · ')+'</p>':'')+'</li>').join('')+'</ul>';
 }
 root.addEventListener('change',event=>{
  if(event.target.matches('[data-ai-scope],[data-ai-limit],[data-ai-playlists]')){const offsetField=root.querySelector('[data-ai-offset]');if(offsetField)offsetField.value='0';}
  if(event.target.matches('[data-ai-select]')){const id=event.target.value;if(event.target.checked)aiSelected.add(id);else aiSelected.delete(id);renderAiReport();}
  if(event.target.matches('[data-ai-file],[data-ai-manual]')){aiBundle=null;aiRows=[];aiSelected.clear();const panel=root.querySelector('[data-ai-report]');if(panel)panel.textContent='Relancez l’analyse du fichier.';}
 });
 root.addEventListener('click',async event=>{
  const target=event.target.closest('button[data-library]');
  if(!target||target.disabled)return;
  const {value}=target;let action=target.dataset.library;
  if(action==='music-editor-save'&&editingTrack?.id===value){
   const link=root.querySelector('[data-manual-deezer-link]')?.value.trim();
   action=musicCardSaveAction(value,link,cardDetails?.deezerVerification?.link||editingTrack.deezerLink||'',manualPreview);
  }
  try{
   const embeddedEditor=root.querySelector('[data-library-card-pane] .music-editor');
   if(embeddedEditor&&!embeddedEditor.contains(target)&&((action==='playlist'&&value!=='mix')||(action==='browse-mode'&&summary.resourcesEnabled&&['albums','works'].includes(value))||['home','category','dynamic','live-home','discover','review','verification-home','workspace-games','workspace-automation','assistant','smart-home','classification-transfer','disney','analysis','artwork','posters','resource-issues','legacy','library-home','albums','works'].includes(action))){
    if(!discardCardDraft())return;
    editingTrack=null;browseEditorReturn=null;
   }
   if(action==='library-settings'){const drawer=root.querySelector('#music-library-settings');if(drawer){drawer.hidden=!drawer.hidden;root.querySelector('[data-library="library-settings"]')?.setAttribute('aria-expanded',String(!drawer.hidden));}return;}
   if(action==='library-complete'){
    if(!root.querySelector('[data-browse-content]')){
     if(editingTrack&&root.querySelector('.music-editor')&&!discardCardDraft())return;
     await showBrowser('titles');
    }
    openLibraryTreatment(browseFilters.playlist?'category':'all');return;
   }
   if(action==='delete-music'){await removeSongs([value]);return;}
   if(action==='browse-delete'){await removeSongs([...browseSelection]);return;}
   if(action==='library-legacy'||action==='library-excluded'){if(root.querySelector('[data-library-card-pane] .music-editor')&&!discardCardDraft())return;playlist='mix';category='';review='';disneyWork='';dynamic=false;query='';offset=0;filters={};excluded=action==='library-excluded';show();return;}
   if(action==='library-chip'){
    if(['playlists','albums','works','artists'].includes(value)){libraryChip='';browseLetter='TOUS';browseOffset=0;await showBrowser(value);return;}
    libraryChip=value==='all'?'':value;browseLetter='TOUS';browseOffset=0;await showBrowser('titles');return;
   }
   if(action==='library-add'){const node=root.querySelector('[data-library-add]');if(node)node.hidden=!node.hidden;return;}
   if(action==='library-analyze-track'){target.disabled=true;await libraryAnalyzeTrack(value);return;}
   if(action==='library-treatment'){if(value==='complete-selection'){openLibraryTreatment('selection');return;}if(value==='lyrics'){openLibraryTreatment('selection','lyrics');return;}target.disabled=true;await libraryTreatment(value);return;}
   if(action==='queue-filter'){const [id,filter]=String(value||'').split('|');const details=root.querySelector('[data-queue-detail="'+CSS.escape(id)+'"]');if(details){details.dataset.queueFilter=filter||'all';details.open=true;await refreshLibraryQueue();}return;}
   if(action.startsWith('library-queue-')){if(action==='library-queue-delete'&&!confirm('Supprimer ce traitement sans supprimer les résultats déjà obtenus ?'))return;await request('/api/library/automation','POST',{action:action.slice('library-queue-'.length),id:value});await refreshLibraryQueue();return;}
   if(action==='library-task-control'){if(!libraryTaskId){message('Aucune analyse MP3 lancée depuis cette bibliothèque.');return;}await request('/api/library/automation','POST',{action:value,id:libraryTaskId});return;}
   if(action==='live-home'){showLive();return;}
   if(action==='live-browse'){browseFilters={playlist:value};browseQuery='';browseLetter='TOUS';browseSelection.clear();void showBrowser('titles');return;}
   if(action==='live-smart'){showSmart({name:'Live & Concerts — sélection',groups:[[{field:'tag',op:'eq',value:'live'}]]});return;}
   if(action==='live-discover'||action==='live-add-version'){
    const q=action==='live-discover'?liveDiscoveries[Number(value)]?.query:editingTrack?.artist+' '+editingTrack?.title+' live';
    if(!q||action==='live-add-version'&&!discardCardDraft())return;
    showDiscovery();root.querySelector('[data-discovery-mode]').value='keyword';root.querySelector('[data-discovery-query]').value=q;root.querySelector('[data-library="discover-search"]').click();return;
   }
   if(action==='live-associate'||action==='live-unassociate'){
    if(!cardDetails||cardDetails.eveningActive||!discardCardDraft())return;
    let group=null;
    if(action==='live-associate'){
     const related=await request('/api/library/track-card?id='+encodeURIComponent(value));
     group=related.track.versionGroup||related.track.id;
     if(!confirm('Confirmer que ces deux enregistrements correspondent à la même chanson ?'))return;
    }
    await request('/api/library/correction','PATCH',{id:editingTrack.id,action:'save',revision:cardDetails.revision,changes:{versionGroup:group}});
    await reloadEditedCard(editingTrack.id,'versions','Association mise à jour.');return;
   }
   if(action==='smart-home'){showSmart();return;}
   if(action==='smart-save-browser'){
    const rules=browseQuery?[{field:'query',op:'contains',value:browseQuery}]:[];
    for(const [key,value] of Object.entries(browseFilters)){
     const field=({playlist:'tag',preview:'excerpt',cover:'artwork'})[key]||key;
     if(['verified','popularity','difficulty'].includes(key)||key==='playlist'&&value.startsWith('custom-'))throw Error('Ce filtre ne peut pas être enregistré fidèlement. Créez la playlist avec les critères avancés.');
     rules.push({field,op:'eq',value:['year','decade'].includes(key)?Number(value):['mp3','preview','cover'].includes(key)?value==='available':value});
    }
    if(!rules.length)throw Error('Ajoutez un filtre ou une recherche.');
    showSmart({name:'',groups:[rules]});return;
   }
   if(action==='smart-save-search'){
    const groups=Object.values(filters).reduce((acc,ids)=>acc.flatMap(g=>ids.map(id=>[...g,{field:'tag',op:'eq',value:id}])),[query?[{field:'query',op:'contains',value:query}]:[]]);
    if(playlist&&playlist!=='mix'&&!playlist.startsWith('custom-'))groups.forEach(g=>g.push({field:'tag',op:'eq',value:playlist}));
    if(groups.length>12||groups.some(g=>!g.length))throw Error('Ajoutez un filtre ou une recherche (12 combinaisons maximum).');
    showSmart({name:'',groups});return;
   }
   if(action==='workspace-automation'&&summary.localAudio){showAutomation();return;}
   if(action==='workspace-games'||action==='workspace-automation'){root.dispatchEvent(new CustomEvent('music-workspace',{detail:{workspace:action==='workspace-games'?'games':'automation'},bubbles:true}));return;}
   if(action==='classification-transfer'){await loadSummary();showAiTransfer();return;}
   if(action==='ai-export'){
    target.disabled=true;
    const params=new URLSearchParams({scope:root.querySelector('[data-ai-scope]').value,limit:root.querySelector('[data-ai-limit]').value,offset:root.querySelector('[data-ai-offset]').value||'0'});
    for(const option of root.querySelector('[data-ai-playlists]').selectedOptions)params.append('playlist',option.value);
    const data=await request(aiEndpoint+'?'+params);if(!target.isConnected)return;
    const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='declic-catalogue-ia-'+data.scope+'-'+data.offset+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    if(data.next!==null)root.querySelector('[data-ai-offset]').value=data.next;
    message(data.tracks.length+' titres exportés sur '+data.total+(data.next!==null?' · prochain lot à partir de '+data.next:' · dernier lot'));return;
   }
   if(action==='ai-inspect'){
    const file=root.querySelector('[data-ai-file]').files[0];if(!file||file.size>32*1024*1024){message('Sélectionnez un JSON de moins de 32 Mio.');return;}
    target.disabled=true;aiBundle=null;aiRows=[];aiSelected.clear();root.querySelector('[data-ai-report]').textContent='';
    const bundle=JSON.parse(await file.text()),allowManual=root.querySelector('[data-ai-manual]').checked;
    const data=await request(aiEndpoint,'POST',{action:'inspect',bundle,allowManual});
    if(!target.isConnected||root.querySelector('[data-ai-file]').files[0]!==file||root.querySelector('[data-ai-manual]').checked!==allowManual)return;
    aiBundle=bundle;aiAllowManual=allowManual;aiRows=data.rows;aiPage=0;renderAiReport();message(data.observationCount+' observations non importées (à consulter dans le fichier de retour). Vérifiez les sources avant application.');return;
   }
   if(action==='ai-page'){aiPage=Number(value);renderAiReport();return;}
   if(action==='ai-high'||action==='ai-none'){aiSelected=new Set(action==='ai-high'?aiRows.filter(r=>r.status==='ready'&&r.confidence==='high').map(r=>r.id):[]);renderAiReport();return;}
   if(action==='ai-apply'){
    if(!aiBundle||!aiSelected.size||!confirm('Appliquer '+aiSelected.size+' corrections sélectionnées ? Une sauvegarde de ces fiches sera conservée.'))return;
    target.disabled=true;const data=await request(aiEndpoint,'POST',{action:'apply',bundle:aiBundle,selected:[...aiSelected],allowManual:aiAllowManual});
    options.invalidate();invalidateBrowse();await loadSummary();showAiTransfer();message(data.applied+' corrections appliquées.');return;
   }
   if(action==='ai-undo'){
    if(!confirm('Annuler le dernier import du catalogue IA ?'))return;
    target.disabled=true;const data=await request(aiEndpoint,'POST',{action:'undo'});
    options.invalidate();invalidateBrowse();await loadSummary();showAiTransfer();message(data.restored+' fiches restaurées.');return;
   }
   if(action==='editor-tab'||action==='card-jump'||action==='editor-group'){
    const pane=action==='editor-group'?musicCardGroups.find(g=>g.id===value)?.tabs[0][0]:value;
    if(!pane)return;
    const group=musicCardGroup(pane);
    for(const panel of root.querySelectorAll('[data-editor-pane]'))panel.classList.toggle('hidden',panel.dataset.editorPane!==pane);
    for(const tab of root.querySelectorAll('[data-library="editor-tab"]')){tab.hidden=musicCardGroup(tab.value).id!==group.id;tab.style.display=tab.hidden?'none':'';tab.setAttribute('aria-pressed',String(tab.value===pane));}
    for(const tab of root.querySelectorAll('[data-library="editor-group"]'))tab.setAttribute('aria-pressed',String(tab.value===group.id));
    return;
   }
   if(['manual-preview-inspect','manual-preview-refresh'].includes(action)){
    if(editingTrack?.id!==value||!cardDetails||cardDetails.eveningActive)return;
    target.disabled=true;manualPreview=null;
    const save=root.querySelector('[data-library="music-editor-save"]');if(save)save.textContent='Enregistrer les corrections';
    const searchControls=[...root.querySelectorAll('[data-library="music-editor-save"],[data-library="manual-preview-inspect"],[data-library="manual-preview-refresh"]')];searchControls.forEach(el=>el.disabled=true);
    const panel=root.querySelector('[data-manual-preview-result]');
    panel.textContent='Recherche du titre Deezer…';
    const link=root.querySelector('[data-manual-deezer-link]').value.trim();
    let result;try{result=await request('/api/library/deezer-enrichment','POST',{id:value,action:'inspect',link,force:action==='manual-preview-refresh'});}
    finally{searchControls.forEach(el=>el.disabled=false);}
    if(editingTrack?.id!==value||!panel.isConnected||root.querySelector('[data-manual-deezer-link]')?.value.trim()!==link)return;
    if(!result.hit){panel.textContent=(result.cached?'Résultat mémorisé · ':'')+(result.error||'Aucune donnée trouvée.');return;}
    const {hit,fields,warnings}=result;
    panel.innerHTML='<p><strong>'+escape(hit.title)+' — '+escape(hit.artist)+'</strong> · '+(result.cached?'Recherche mémorisée':'Nouvelle recherche')+'</p>'+
      (warnings.length?'<p role="alert"><strong>Correspondance à vérifier</strong></p><ul>'+warnings.map(w=>'<li>'+escape(w)+'</li>').join('')+'</ul>':'<p>Crédits compatibles ; écoutez la version avant validation.</p>')+
      (hit.artwork?'<img src="'+escape(hit.artwork)+'" alt="Pochette trouvée sur Deezer" width="100" height="100">':'')+
      (hit.preview?'<audio controls preload="none" data-deezer-proposal-audio src="'+escape(hit.preview)+'"></audio><p data-deezer-audio-feedback role="status"></p>':'<p>Aucun extrait disponible pour cette version.</p>')+button('Chercher d’autres éditions avec extrait','manual-preview-alternatives',value)+'<div data-deezer-alternatives role="status"></div>'+(hit.firstRecordingReleaseYear?'<p>Première parution de cet enregistrement (MusicBrainz / ISRC) : '+cardValue(hit.firstRecordingReleaseYear)+'</p>':'')+
      '<p class="mini">Les informations existantes ne sont pas cochées automatiquement. Les champs protégés exigent votre confirmation.</p><div class="music-editor-checks">'+fields.map(f=>'<label><input type="checkbox" data-deezer-field value="'+escape(f.field)+'" '+(f.selected?'checked ':'')+(!f.selectable?'disabled ':'')+'> <strong>'+escape(cardFieldName(f.field))+'</strong> · '+(f.field==='artwork'?(f.current?'Pochette présente':'Aucune pochette'):cardValue(f.current))+' → '+(f.field==='artwork'?(f.found?'Pochette trouvée':'Aucune pochette'):cardValue(f.found))+(f.protected?' · protégé':'')+(f.status==='temporary'?' · erreur temporaire':f.status==='missing'?' · introuvable':'')+(!f.selectable&&f.field==='deezerAssociation'?' · extrait existant préservé':'')+'</label>').join('')+'</div>'+
      button('Enregistrer la sélection','manual-preview-confirm',value)+(reviewBatch?.active?button('Enregistrer et passer au suivant','manual-preview-next',value):'');
    manualPreview={trackId:value,link,result};
    if(save)save.textContent='Enregistrer la sélection Deezer';
    message('Informations Deezer récupérées. Vérifiez la sélection puis enregistrez.');return;
   }
   if(action==='manual-preview-alternatives'){
    const proposal=manualPreview;
    if(!proposal||proposal.trackId!==value||cardDetails?.eveningActive)return;
    const panel=root.querySelector('[data-deezer-alternatives]'),hit=proposal.result.hit;
    target.disabled=true;panel.textContent='Recherche des autres éditions…';
    try{
     const {matches}=await request('/api/library/version-previews?'+new URLSearchParams({title:hit.title,artist:hit.artist}));
     if(!panel.isConnected||manualPreview!==proposal)return;
     const candidates=matches.filter(m=>m.hasPreview&&m.providerId!==hit.id);
     panel.innerHTML=candidates.length?'<p>Écoutez et comparez la version avant de l’associer.</p>'+candidates.map(m=>'<div class="control"><strong>'+escape(m.title+' — '+m.album)+'</strong><audio controls preload="none" src="/api/music/preview/'+escape(m.providerId)+'"></audio>'+button('Comparer cette édition','manual-preview-alternative',m.providerId)+'</div>').join(''):'<p>Aucune autre édition avec extrait annoncée par Deezer.</p>';
    }catch(error){if(panel.isConnected)panel.textContent=error.message;}
    return;
   }
   if(action==='verification-compare-edition'){
    if(!editingTrack||!cardDetails||cardDetails.eveningActive||!/^\d{1,20}$/.test(value)||!discardCardDraft())return;
    root.querySelector('[data-library="editor-tab"][value="identity"]')?.click();
    root.querySelector('[data-manual-deezer-link]').value='https://www.deezer.com/track/'+value;
    root.querySelector('[data-library="manual-preview-inspect"]')?.click();return;
   }
   if(action==='manual-preview-alternative'){
    if(!editingTrack||!manualPreview||!/^\d{1,20}$/.test(value))return;
    root.querySelector('[data-manual-deezer-link]').value='https://www.deezer.com/track/'+value;
    root.querySelector('[data-library="manual-preview-inspect"]')?.click();return;
   }
   if(['manual-preview-confirm','manual-preview-next'].includes(action)){
    if(editingTrack?.id!==value||manualPreview?.trackId!==value||cardDetails?.eveningActive)return;
    if(root.querySelector('[data-manual-deezer-link]')?.value.trim()!==manualPreview.link){message('Le lien a changé : recherchez et comparez à nouveau avant de valider.');return;}
    if(!discardCardDraft())return;
    const {link,result}=manualPreview;
    const selected=[...root.querySelectorAll('[data-deezer-field]:checked:not(:disabled)')].map(el=>el.value);
    if(!selected.length){message('Cochez au moins une information Deezer à enregistrer, notamment l’association audio si elle est disponible.');return;}
    const risk=result.warnings.length||result.fields.some(f=>f.protected&&f.changed&&selected.includes(f.field));
    if(!confirm(risk?'Attention : version différente ou données protégées. Confirmez-vous qu’il s’agit du même enregistrement et souhaitez-vous appliquer les champs cochés ?':'Enregistrer les champs cochés et mémoriser la vérification ?'))return;
    const controls=[...root.querySelectorAll('[data-library="music-editor-save"],[data-library="manual-preview-confirm"],[data-library="manual-preview-next"],[data-library="manual-preview-inspect"],[data-library="manual-preview-refresh"]')];
    controls.forEach(el=>el.disabled=true);message('Enregistrement des informations Deezer…');
    try{await request('/api/library/deezer-enrichment','POST',{id:value,action:'apply',link,token:result.token,revision:result.revision,selected,confirmed:Boolean(risk)});}
    finally{controls.forEach(el=>el.disabled=false);}
    previews.delete(value);options.invalidate();invalidateBrowse();albumCache=null;await loadSummary();
    if(action==='manual-preview-next'&&reviewBatch?.active){await advanceDeezerBatch(value);return;}
    await reloadEditedCard(value,'identity','Fiche enrichie et vérification enregistrée.');return;
   }
   if(action==='card-field-review'){
    if(!editingTrack||!cardDetails||cardDetails.eveningActive||!discardCardDraft())return;
    const {id}=editingTrack,details=target.closest('details');
    target.disabled=true;
    await request('/api/library/correction','PATCH',{id,action:'save',revision:cardDetails.revision,changes:{
     fieldReview:{field:value,status:details.querySelector('[data-card-review-state]').value,source:details.querySelector('[data-card-review-source]').value}
    }});
    await reloadEditedCard(id,'history','État de vérification enregistré.');return;
   }
   if(action==='card-reject-version'){
    if(!editingTrack||!cardDetails||cardDetails.eveningActive||!discardCardDraft())return;
    const {id}=editingTrack;
    target.disabled=true;
    await request('/api/library/correction','PATCH',{id,action:'save',revision:cardDetails.revision,
     changes:{rejectedVersions:[...new Set([...(editingTrack.rejectedVersions||[]),value])]}});
    await reloadEditedCard(id,'versions','Suggestion refusée.');return;
   }
   if(action==='card-version-search'){
    if(!cardDetails||cardDetails.eveningActive)return;
    const panel=target.closest('[data-version-suggestion]').querySelector('[data-version-candidates]');
    const match=JSON.parse(value);
    target.disabled=true;panel.textContent='Recherche des extraits sur Deezer…';
    try{
     const {matches}=await request('/api/library/version-previews?'+new URLSearchParams(match));
     if(!panel.isConnected)return;
     panel.innerHTML=matches.length?'<p>Correspondances Deezer à écouter pour identifier la bonne édition.</p><ul>'+
      matches.map(row=>'<li>'+escape(row.title)+' — '+escape(row.artist)+' · '+escape(row.album||'Album non renseigné')+' '+
       (row.hasPreview?button('Écouter l’extrait','card-version-candidate',JSON.stringify({id:row.providerId,title:row.title,artist:row.artist})):
        '<span>Extrait indisponible</span>')+'</li>').join('')+'</ul>':'<p>Aucune correspondance exacte trouvée sur Deezer.</p>';
    }catch(error){if(panel.isConnected)panel.textContent=error.message;}
    return;
   }
   if(action==='card-version-candidate'){
    if(!cardDetails||cardDetails.eveningActive)return;
    const {id,title,artist}=JSON.parse(value);
    if(/^\d{1,20}$/.test(id))document.dispatchEvent(new CustomEvent('declic-music-preview',{
     detail:{url:'/api/music/preview/'+id,title,artist},bubbles:true
    }));
    return;
   }
   if(action==='card-version-listen'){
    if(!cardDetails||cardDetails.eveningActive)return;
    const version=(cardDetails.versionTracks||[]).find(row=>row.id===value);
    if(version?.audio)document.dispatchEvent(new CustomEvent('declic-music-preview',{
     detail:{url:version.audio,title:version.title,artist:version.artist},bubbles:true
    }));
    return;
   }
   if(action==='card-related'){
    if(!discardCardDraft())return;
    const panel=target.closest('[data-card-album-related],[data-card-work-related],[data-card-version-related]');
    const rows=panel?.hasAttribute('data-card-album-related')?cardDetails.albumTracks:
     panel?.hasAttribute('data-card-version-related')?cardDetails.versionTracks:cardDetails.workTracks;
    const entry=rows?.find(row=>row.id===value);
    if(entry){const data=await request('/api/library/track-card?id='+encodeURIComponent(value));if(target.isConnected)showMusicEditor(data.track,data,activeCardTab());}
    return;
   }
   if(['card-art-search','card-art-preview','card-art-save'].includes(action)){
    if(!editingTrack||!cardDetails||cardDetails.eveningActive)return;
    const {id}=editingTrack,revision=cardDetails.revision,tab=activeCardTab();
    const panel=root.querySelector('[data-card-artwork-preview]');
    target.disabled=true;
    if(action==='card-art-save'){
     if(!artworkDraft||!discardCardDraft())return;
     await request('/api/library/card-artwork','POST',{id,revision,...artworkDraft});
     await reloadEditedCard(id,tab,'Pochette enregistrée et protégée.');return;
    }
    artworkDraft=null;panel.textContent='Chargement de la pochette…';
    let image,url;
    if(action==='card-art-search'){
     const result=await request('/api/library/card-artwork','POST',{id,revision,action:'search'});
     url=result.hit?.artwork;
     if(!url){if(panel.isConnected)panel.textContent='Aucune pochette proposée. Vous pouvez choisir une image ou coller son lien.';return;}
    }else{
     const file=root.querySelector('[data-card-image-file]').files[0];
     if(file)image=await prepareCardArtwork(file);
     else url=root.querySelector('[data-card-image-url]').value.trim();
    }
    const preview=await previewCardArtwork(image||url);
    if(!panel.isConnected)return;
    artworkDraft=image?{image}:{url};
    panel.replaceChildren(preview);
    panel.insertAdjacentHTML('beforeend',button('Valider cette pochette','card-art-save'));
    return;
   }
   if(action==='editor-verify'){
    if(editingTrack?.id!==value||!cardDetails||cardDetails.eveningActive)return;
    target.disabled=true;const track=editingTrack;
    const result=await verify(track);if(editingTrack?.id!==value)return;
    previews.set(value,result);for(const node of root.querySelectorAll('[data-editor-audio-status],[data-editor-audio-detail]'))node.textContent=result.message;
    const listen=(root.querySelector('[data-library-card-pane] .music-editor')||root).querySelector('[data-library="listen"]');if(listen)listen.disabled=!result.url;
    options.invalidate();invalidateBrowse();message(result.message);return;
   }
   if(action==='edit-music'||action==='verification-results'){
    if(options.returnView==='setup'){root.dispatchEvent(new CustomEvent('studio-card',{detail:{id:value}}));return;}
    if(root.querySelector('.mdesk'))editorBrowseRows=desk.filtered();
     if(root.querySelector('[data-library-card-pane] .music-editor')&&!discardCardDraft())return;
     editorOrigin='';qualityReturn=false;
    manualPreview=null;
    browseEditorReturn=root.querySelector('[data-browse-content]')?{mode:browseMode,detail:browseDetail,offset:browseOffset,returnMode:browseReturnMode}:null;
    editorLegacyParams=!browseEditorReturn&&results()?new URLSearchParams(params()):null;
    editorLegacyOffset=editorLegacyParams?offset:0;
    editorContext=browseEditorReturn?editorBrowseRows.slice():currentTracks.slice();
    const track=editorContext.find(t=>t.id===value)||currentTracks.find(t=>t.id===value);if(track)showMusicEditor(track,null,action==='verification-results'?'history':'identity');return;
   }
   if(action==='card-prev'||action==='card-next'){
    if(!editingTrack||!discardCardDraft())return;
    const direction=action==='card-prev'?-1:1,at=editorContext.findIndex(t=>t.id===editingTrack.id);
    let next=editorContext[at+direction];
    if(!next&&editorLegacyParams){
     const newOffset=direction<0?Math.max(0,editorLegacyOffset-30):editorLegacyNext;
     if(newOffset===null||newOffset===editorLegacyOffset)return;
     const p=new URLSearchParams(editorLegacyParams);p.set('offset',String(newOffset));
     target.disabled=true;const page=await request('/api/library/tracks?'+p);
     if(!target.isConnected)return;
     editorContext=page.tracks;editorLegacyNext=page.next;editorLegacyOffset=newOffset;
     next=direction<0?editorContext.at(-1):editorContext[0];
    }
    if(next)showMusicEditor(next,null,activeCardTab());return;
   }
   if(action==='card-cancel'){if(editingTrack&&discardCardDraft())showMusicEditor(editingTrack,cardDetails,activeCardTab());return;}
   if(action==='card-unlock'||action==='card-restore'){
    if(!editingTrack||!cardDetails||cardDetails.eveningActive||!discardCardDraft())return;
    if(!confirm(action==='card-unlock'?'Retirer la protection et revenir à la valeur automatique ?':'Restaurer les valeurs et protections avant la dernière correction ?'))return;
    const id=editingTrack.id,tab=activeCardTab();target.disabled=true;
    await request('/api/library/correction','PATCH',{id,action:action==='card-unlock'?'unlock':'restore',field:value,revision:cardDetails.revision});
    options.invalidate();invalidateBrowse();await loadSummary();
    const data=await request('/api/library/track-card?id='+encodeURIComponent(id));
    if(editingTrack?.id!==id)return;
    const fresh={...data.track,excluded:editingTrack.excluded};editorContext=editorContext.map(row=>row.id===id?fresh:row);
    showMusicEditor(fresh,data,tab);message('Fiche actualisée.');return;
   }
   if(action==='card-analyze'){
    if(!editingTrack||!cardDetails?.analysis?.localId||cardDetails.eveningActive)return;
    const id=editingTrack.id,localId=cardDetails.analysis.localId,force=Boolean(cardDetails.analysis.analysis?.detail);
    if(force&&!confirm('Recalculer les mesures acoustiques en conservant les corrections manuelles ?'))return;
    target.disabled=true;message('Analyse du MP3 en cours…');
    try{const result=await request('/api/library/music-studio','POST',{action:'analyze',localId,force});if(result.error)throw Error(result.error);const data=await request('/api/library/track-card?id='+encodeURIComponent(id));if(editingTrack?.id===id){cardDetails=data;showCardData(data);message('Analyse enregistrée.');}}finally{target.disabled=false;}
    return;
   }
   if(action==='card-excerpt'||action==='card-excerpt-review'){
    if(!editingTrack||!cardDetails?.analysis?.localId||cardDetails.eveningActive)return;
    const localId=cardDetails.analysis.localId,start=Number(value),id=editingTrack.id;
    if(!Number.isFinite(start)||start<0)return;
    if(action==='card-excerpt'){
     document.dispatchEvent(new CustomEvent('declic-music-preview',{detail:{url:'/api/music/local/'+encodeURIComponent(localId)+'/'+start,title:editingTrack.title,artist:editingTrack.artist},bubbles:true}));return;
    }
    const parent=target.closest('details');target.disabled=true;
    await request('/api/library/music-studio','POST',{action:'review',localId,start,review:{section:parent.querySelector('[data-card-section]').value,difficulty:parent.querySelector('[data-card-difficulty]').value,titleRisk:parent.querySelector('[data-card-title-risk]').checked}});
    const data=await request('/api/library/track-card?id='+encodeURIComponent(id));if(editingTrack?.id===id){cardDetails=data;showCardData(data);message('Extrait corrigé.');}return;
   }
   if(action==='confirm-cover'||action==='remove-cover'){
    if(!editingTrack||!discardCardDraft())return;
    if(!confirm(action==='confirm-cover'?'Confirmez-vous que la version proposée comme originale est bien la première version de la chanson ? Les deux titres doivent être présents dans la bibliothèque.':'Retirer cette paire du jeu Reprises ?'))return;
    target.disabled=true;
    await request('/api/library/assistant','POST',{action,id:editingTrack.id,...(action==='confirm-cover'?{recordingId:value}:{})});
    await reloadEditedCard(editingTrack.id,'versions','Validation enregistrée.');return;
   }
   if(action==='music-versions'){if(editingTrack?.id!==value)return;target.disabled=true;await loadVersions(editingTrack,true);return;}
   if(action==='music-editor-back'){if(!discardCardDraft())return;editingTrack=null;const pane=root.querySelector('[data-library-card-pane]');if(pane&&pane.contains(target)){pane.innerHTML='<p>Sélectionnez une fiche musicale</p>';browseEditorReturn=null;await refreshLibrary();return;}if(editorOrigin==='discovery'){editorOrigin='';showDiscovery({restore:true});return;}if(editorOrigin==='automation'){editorOrigin='';showAutomation();return;}if(qualityReturn){qualityReturn=false;await loadSummary();await showQuality(true);return;}if(reviewBatch?.active){reviewBatch.active=false;saveReviewBatch();showReview();}else if(browseEditorReturn){const saved=browseEditorReturn;browseEditorReturn=null;await showBrowser(saved.mode);if(saved.detail&&browseRows(saved.mode).some(row=>row.key===saved.detail))browseDetail=saved.detail;browseReturnMode=saved.returnMode||'';browseOffset=saved.offset;renderBrowser();}else show();return;}
   if(action==='batch-prev'||action==='batch-next'||action==='batch-exit'){
    if(!reviewBatch||!discardCardDraft())return;
    if(action==='batch-exit'){reviewBatch.active=false;saveReviewBatch();editingTrack=null;showReview();return;}
    if(action==='batch-next'&&reviewBatch.index===reviewBatch.rows.length-1){reviewBatch=null;saveReviewBatch();editingTrack=null;showReview();message('Fin de la liste de vérification. Les fiches passées restent dans les anomalies.');return;}
    reviewBatch.index=Math.max(0,Math.min(reviewBatch.rows.length-1,reviewBatch.index+(action==='batch-prev'?-1:1)));saveReviewBatch();
    editingTrack=null;showMusicEditor(reviewBatch.rows[reviewBatch.index]);return;
   }
   if(action==='batch-search'){
    if(reviewBatch){reviewBatch.active=false;saveReviewBatch();}
    const track=reviewBatch?.rows[reviewBatch.index]||editingTrack;if(!track)return;
    showDiscovery();root.querySelector('[data-discovery-mode]').value='title';root.querySelector('[data-discovery-query]').value=track.title+' '+track.artist;return;
   }
   if(action==='batch-review'){
    if(value==='resume'&&reviewBatch){const progress=root.querySelector('[data-batch-progress]');if(progress)progress.textContent='Reprise de la liste…';if(!reviewBatch.rows.length)reviewBatch.rows=await fetchReviewRows(reviewBatch.kind,progress);if(!reviewBatch.rows.length){reviewBatch=null;saveReviewBatch();showReview();message('Aucune fiche ne nécessite plus cette correction.');return;}reviewBatch.index=Math.min(reviewBatch.index,reviewBatch.rows.length-1);reviewBatch.active=true;saveReviewBatch();showMusicEditor(reviewBatch.rows[reviewBatch.index]);return;}
    const kind=root.querySelector('[data-batch-review-kind]')?.value;if(!Object.hasOwn(reviewLabels,kind)||kind==='corrected')return;
    const progress=root.querySelector('[data-batch-progress]');if(progress)progress.textContent='Préparation de la liste complète…';target.disabled=true;
    let rows;try{rows=await fetchReviewRows(kind,progress);}finally{if(target.isConnected)target.disabled=false;}
    if(!rows.length){message('Aucune fiche dans cette liste.');return;}
    currentTracks=rows;reviewBatch={kind,rows,index:0,active:true};saveReviewBatch();showMusicEditor(rows[0]);return;
   }
   if(action==='global-search'){
    browseQuery=root.querySelector('[data-global-library-query]')?.value.trim()||'';browseLetter='TOUS';libraryChip='';void showBrowser('search');return;
   }
   if(action==='artist-deezer'){const artist=browseRows('artists').find(row=>row.key===value);if(artist)window.open('https://www.deezer.com/search/'+encodeURIComponent(artist.name),'_blank','noopener');return;}
   if(action==='library-home'){browseMode='titles';browseQuery='';browseLetter='TOUS';browseSelection.clear();show();return;}
   if(action==='browse-letter'){browseLetter=value; browseOffset=0; renderBrowser();return;}
   if(action==='browse-page'){browseOffset=Number(value)||0;renderBrowser();return;}
   if(action==='browse-back'){browseDetail=null;if(browseReturnMode){browseMode=browseReturnMode;browseReturnMode='';root.querySelector('h1').textContent='Ma bibliothèque · Recherche globale';}renderBrowser();return;}
   if(action==='browse-search-open'){const item=JSON.parse(value);if(!['artists','albums','works'].includes(item.mode))return;if(item.mode==='works')await loadBrowsePosters();browseReturnMode='search';browseMode=item.mode;browseDetail=item.key;browseOffset=0;root.querySelector('h1').textContent='Ma bibliothèque · '+({artists:'Artistes',albums:'Albums',works:'Films, séries et œuvres'}[item.mode]);renderBrowser();return;}
   if(summary.resourcesEnabled&&(['resource-card','resource-issues','resource-index'].includes(action)||action==='browse-mode'&&['albums','works'].includes(value)||['albums','works'].includes(action))){
    const track=action==='resource-card'?editingTrack:null;
    const tab=value==='work'?'screen':'album';
    if(track&&!discardCardDraft())return;
    const openTrack=async id=>{try{const data=await request('/api/library/track-card?id='+encodeURIComponent(id));showMusicEditor(data.track,data,tab);}
     catch(error){message(error.message);}};
    await showMusicResources(root,request,escape,{
     kind:action==='works'||['works','work'].includes(value)?'work':'album',
     id:track?(value==='work'?track.workResourceIds?.[0]:track.albumResourceId)||'':'',
     track,revision:cardDetails?.revision,issues:action==='resource-issues',initialIssue:options.resourceIssue||'',
     back:()=>track?openTrack(track.id):showBrowser('titles'),
     openTrack,
     listen:async(id,notify)=>{try{
      const data=await request('/api/library/track-card?id='+encodeURIComponent(id)),preview=previewFor(data.track);
      if(!preview?.url){notify('Aucun extrait associé à ce titre.');return;}
      document.dispatchEvent(new CustomEvent('declic-music-preview',{detail:{url:preview.url,title:data.track.title,artist:data.track.artist},bubbles:true}));
     }catch(error){notify(error.message);}},
     invalidate:()=>{options.invalidate();invalidateBrowse();browsePostersLoaded=false;}
    });
    return;
   }
   if(action==='browse-mode'){libraryChip='';browseReviewOpen=false;browseFilters={};browseQuery='';const input=root.querySelector('[data-library="browse-query"]');if(input)input.value='';void showBrowser(value);return;}
   if(action==='browse-open'){browseDetail=value;renderBrowser();return;}
   if(action==='browse-clear'){browseSelection.clear();browseCompareOpen=false;browseReviewOpen=false;renderBrowser();return;}
   if(action==='browse-compare'){browseCompareOpen=browseSelection.size>=2&&browseSelection.size<=4;renderBrowser();return;}
   if(action==='browse-compare-close'){browseCompareOpen=false;renderBrowser();return;}
   if(action==='browse-review'){browseReviewOpen=browseSelection.size>0;renderBrowser();return;}
   if(action==='browse-review-close'){browseReviewOpen=false;renderBrowser();return;}
   if(action==='browse-analyze'){
    const ids=[...browseSelection];if(!ids.length)return;
    if(ids.length>500){message('Sélectionnez 500 fiches maximum par tâche.');return;}
    target.disabled=true;
    try{const targets=await request('/api/library/music-studio','POST',{action:'analysis-targets',ids});if(!targets.ids.length){message('Aucun MP3 local associé à cette sélection.');return;}
     if(!confirm('Analyser les '+targets.ids.length+' MP3 locaux de cette sélection ? Le traitement se poursuit dans l’assistant musical automatique.'))return;
     await request('/api/library/automation','POST',{action:'enqueue',kind:'analysis',scope:'selection',ids});message('Tâche MP3 demandée. Consultez la file de l’assistant automatique.');
    }finally{target.disabled=false;}return;
   }
   if(action==='browse-review-export'){
    const tracks=(browseTracksCache||[]).filter(track=>browseSelection.has(track.id)).map(track=>({id:track.id,title:track.title||'',artist:track.artist||'',missingFields:musicTrackMissingFields(track,Boolean(previewFor(track)?.url))}));
    const blob=new Blob([JSON.stringify({schema:'declic-music-review-v1',exportedAt:new Date().toISOString(),tracks},null,2)],{type:'application/json'});
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='declic-verifications-musicales.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
   }
   if(action==='browse-bulk-add'||action==='browse-bulk-remove'){
    const playlistId=root.querySelector('[data-library="browse-bulk-playlist"]')?.value;
    const editable=new Set(summary.manualMusicTags||[]);
    if(!playlistId||!editable.has(playlistId)){message('Choisissez une playlist modifiable.');return;}
    const selected=(browseTracksCache||[]).filter(track=>browseSelection.has(track.id));
    if(!selected.length)return;
    const adding=action==='browse-bulk-add',verb=adding?'ajouter':'retirer';
    if(!confirm('Confirmer : '+verb+' '+selected.length+' titre(s) '+(adding?'à':'de')+' « '+label(playlistId)+' » ? Les chansons et fichiers resteront conservés.'))return;
    let updated=0,unchanged=0,failure=null;
    for(const track of selected){
     const old=(track.playlists||[]).filter(id=>editable.has(id)),tags=new Set(old);
     if(adding)tags.add(playlistId);else tags.delete(playlistId);
     if((adding&&old.includes(playlistId))||(!adding&&!old.includes(playlistId))){unchanged++;continue;}
     try{await request('/api/library/correction','PATCH',{id:track.id,action:'save',changes:{tags:[...tags]}});updated++;}
     catch(error){failure=error;break;}
    }
    options.invalidate();invalidateBrowse();await loadSummary();browseSelection.clear();browseCompareOpen=false;await showBrowser(browseMode);
    const status=root.querySelector('[data-library-message]');if(status)status.textContent=failure?updated+' modifié(s), '+unchanged+' déjà dans cet état avant erreur : '+failure.message:updated+' titre(s) modifié(s) · '+unchanged+' déjà dans cet état. Les autres informations des fiches sont conservées.';
    return;
   }
   if(action==='browse-filter-clear'){browseFilters={};browseOffset=0;renderBrowser();return;}
   if(action==='browse-export'){
    const rows=(browseTracksCache||[]).filter(track=>browseSelection.has(track.id)).map(({id,title,artist,album,year,isrc,playlists})=>({id,title,artist,album:album||'',year:year||0,isrc:isrc||'',playlists:[...(playlists||[])]}));
    const blob=new Blob([JSON.stringify({schema:'declic-music-selection-v1',exportedAt:new Date().toISOString(),tracks:rows},null,2)],{type:'application/json'});
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='declic-selection-musicale.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
   }
   if(action==='albums'){albumQuery='';void showAlbums();return;}
   if(action==='album-open'){showAlbumDetail(value);return;}
   if(action==='works'){category='screen';playlist='';review='';disneyWork='';dynamic=false;offset=0;show();return;}
   if(action==='album-track'){const track=albumCache?.find(item=>item.id===value);if(track)showMusicEditor(track);return;}
   if(action==='music-editor-save'||action==='music-editor-reset'){
    if(!editingTrack||editingTrack.id!==value)return;
    target.disabled=true;
    if(!cardDetails){message('Les informations de la fiche ne sont pas encore chargées.');return;}
    if(cardDetails.eveningActive){message('Clôturez la soirée avant de corriger les fiches.');return;}
    let payload={id:value,action:'reset',revision:cardDetails.revision};
    if(action==='music-editor-save'){
     const changes=cardChanges(editingTrack,true);
     if(!Object.keys(changes).length){message('Aucune modification. Corrigez la fiche ou utilisez Passer.');return;}
     const identityChanged=['title','artist'].some(key=>Object.hasOwn(changes,key)&&normalizeSearch(changes[key])!==normalizeSearch(editingTrack[key]));
     if(identityChanged&&!confirm('Confirmez-vous que ces corrections concernent le même enregistrement audio ?'))return;
     payload={id:value,action:'save',changes,revision:cardDetails.revision,...(identityChanged?{sameRecording:true}:{})};
    }else if(!confirm('Rétablir les informations automatiques de cette fiche ?'))return;
    await request('/api/library/correction','PATCH',payload);
    options.invalidate();invalidateBrowse();albumCache=null;await loadSummary();
    if(reviewBatch?.active){reviewBatch.index++;editingTrack=null;if(reviewBatch.index<reviewBatch.rows.length){saveReviewBatch();showMusicEditor(reviewBatch.rows[reviewBatch.index]);message('Correction enregistrée · fiche '+(reviewBatch.index+1)+' sur '+reviewBatch.rows.length);return;}reviewBatch=null;saveReviewBatch();showReview();message('Correction en série terminée.');return;}
    const tab=activeCardTab(),data=await request('/api/library/track-card?id='+encodeURIComponent(value));
    if(editingTrack?.id!==value)return;
    const fresh={...data.track,excluded:editingTrack.excluded};editorContext=editorContext.map(row=>row.id===value?fresh:row);currentTracks=currentTracks.map(row=>row.id===value?fresh:row);
    showMusicEditor(fresh,data,tab);message('Fiche musicale enregistrée.');return;
   }
   if(action==='disney'){await loadSummary();showDisney();return;}
   if(action==='disney-film'){if(!summary.disneyFilms?.some(f=>f.name===value))return;generation++;clearTimeout(timer);disneyWork=value;review='';playlist='disney';category='';dynamic=false;query='';offset=0;filters={};excluded=false;show();return;}
   if(action==='review'){if(summary.localAudio)await showQuality();else{await loadSummary();showReview();}return;}
   if(action==='quality-legacy'){await loadSummary();showReview();return;}
   if(action.startsWith('quality-')){await quality.action(action,value);return;}
   if(action==='review-filter'){
    if(!Object.hasOwn(reviewLabels,value))return;
    generation++;clearTimeout(timer);review=value;disneyWork='';playlist='mix';category='';dynamic=false;query='';offset=0;filters={};excluded=false;show();return;
   }
   if(action==='analysis'||action==='posters'){root.dispatchEvent(new CustomEvent(action==='analysis'?'music-analysis':'music-posters',{bubbles:true}));return;}
   if(action==='artwork'){showArtwork();return;}
   if(action==='discover'){showDiscovery();return;}
   if(action==='discover-card'){
     if(discoveryBusy)return;
     discoveryDest=[...root.querySelector('[data-discovery-dest]').selectedOptions].map(o=>o.value);discoveryNewOnly=root.querySelector('[data-discovery-new-only]').checked;
     const data=await request('/api/library/track-card?id='+encodeURIComponent(value));if(!target.isConnected)return;
     editorOrigin='discovery';qualityReturn=false;editorContext=[];editorLegacyParams=null;browseEditorReturn=null;if(reviewBatch)reviewBatch.active=false;
     showMusicEditor(data.track,data,'identity');return;
    }
    if(action==='discover-listen'){const audio=root.querySelector('[data-discovery-audio]');audio.src='/api/music/preview/'+value;await audio.play();return;}
   if(action==='discover-refuse'){await request('/api/library/discovery','POST',{action:'refuse',id:value});discoverySelected.delete(value);discoveryRows=discoveryRows.filter(r=>r.providerId!==value);discoveryMarkup();return;}
   if(action==='discover-restore'){await request('/api/library/discovery','POST',{action:'restore-refusals'});if(discoveryQuery)await loadDiscovery();message('Suggestions rétablies.');return;}
   if(action==='discover-search'){
    if(discoveryBusy)return;
    let mode=root.querySelector('[data-discovery-mode]').value;const value=mode==='chart'?'Classement':root.querySelector('[data-discovery-query]').value.trim();
     if(/^https:\/\//i.test(value)){mode='link';root.querySelector('[data-discovery-mode]').value=mode;}
    if(value.length<2)throw Error('Saisissez au moins deux caractères.');
    discoveryQuery=value;discoveryMode=mode;discoveryPage=0;discoveryHistory=[];discoveryNext=null;discoveryRows=[];discoverySelected.clear();
    discoverySelection();target.disabled=true;await loadDiscovery();return;
   }
   if(action==='discover-page'){
    if(discoveryBusy)return;
    const page=Number(value);
    if(page<discoveryPage)discoveryHistory.pop();else discoveryHistory.push(discoveryPage);
    discoveryPage=page;target.disabled=true;await loadDiscovery();return;
   }
   if(action==='discover-all'||action==='discover-clear'){
    if(discoveryBusy)return;
    if(action==='discover-clear')discoverySelected.clear();
    else for(const row of discoveryRows)if(['new','link'].includes(row.status)&&discoverySelected.size<2000)discoverySelected.set(row.providerId,row);
    discoveryMarkup();return;
   }
   if(action==='discover-add'){
    if(discoveryBusy||!discoverySelected.size)return;
    discoveryBusy=true;discoverySelection();
    const ids=[...discoverySelected.keys()],counts={added:0,linked:0,failed:0,skipped:0},completed=[];
    try{
     for(let i=0;i<ids.length;i+=8){
      if(!root.isConnected||!root.querySelector('[data-discovery-results]'))break;
      const playlists=[...root.querySelector('[data-discovery-dest]').selectedOptions].map(o=>o.value);
      const result=await request('/api/library/discovery','POST',{ids:ids.slice(i,i+8),playlists});
      for(const row of result.results){
       if(row.status==='failed'){counts.failed++;continue;}
       if(row.status==='added')counts.added++;else if(row.status==='linked')counts.linked++;else counts.skipped++;
        if(['added','linked'].includes(row.status)&&row.id)completed.push(row.id);
       discoverySelected.delete(row.providerId);
      }
      message(counts.added+' ajoutés · '+counts.linked+' associés · '+counts.failed+' erreurs');
     }
     options.invalidate();invalidateBrowse();await loadSummary();
     if(root.querySelector('[data-discovery-results]')){
      const notice=await enrichAssistant();await loadSummary();await loadDiscovery();
      message(counts.added+' ajoutés · '+counts.linked+' associés · '+counts.skipped+' ignorés · '+counts.failed+' erreurs. '+(notice||'Classement automatique effectué ; compléments incertains à vérifier.'));
       if(ids.length===1&&completed.length===1)root.querySelector('[data-library-message]')?.insertAdjacentHTML('beforeend',' '+button('Compléter la fiche musicale','discover-card',completed[0]));
     }
    }finally{discoveryBusy=false;discoverySelection();}
    return;
   }
   if(action==='assistant'){
    deezerReport=null;deezerJob=null;deezerReportFilter='all';deezerReportPage=0;
    generation++;clearTimeout(timer);
    root.innerHTML='<section class="music-library">'+navigation()+'<h1>Assistant musical</h1><p>Importer une playlist Deezer publique, comparer les références et actualiser les playlists locales.</p><div class="row"><input data-deezer-link placeholder="Lien Deezer complet ou identifiant" maxlength="250" aria-label="Playlist Deezer">'+button('Analyser','deezer-inspect')+button('Annuler la dernière modification','deezer-undo')+'</div><h2>MP3 et classement</h2><p>'+ (summary.assistant?.mp3Configured?'Dossier MP3 configuré.':'Dossier MP3 à configurer sur le serveur.')+' · '+'Classement automatique sans IA générative.'+'</p><div class="row">'+button('Analyser les MP3','mp3-scan','',summary.assistant?.mp3Configured?'':'disabled')+button('Enrichir et classer les nouveaux titres','ai-classify')+'</div><p>'+summary.metadataPending+' titres à enrichir · '+summary.musicPending+' à classer · '+(summary.musicClassificationReview||0)+' genres à vérifier.</p><h3>Versions Deezer à confirmer</h3><div>'+((summary.linkProposals||[]).map(row=>'<div class="row">'+escape(row.artist+' — '+row.title)+' <select aria-label="Version Deezer">'+row.choices.map(choice=>'<option value="'+escape(choice.providerId)+'">'+escape(choice.album||choice.providerId)+'</option>').join('')+'</select>'+button('Associer','choose-link',row.id)+'</div>').join(''))+'</div><p>Années de sortie à confirmer : '+(summary.yearProposals||[]).length+'</p><div>'+((summary.yearProposals||[]).map(row=>'<div class="row">'+escape(row.artist+' — '+row.title)+' <input type="number" min="1900" max="'+new Date().getFullYear()+'" value="'+row.year+'" aria-label="Année de sortie">'+button('Valider l’année','confirm-year',row.id)+'</div>').join(''))+'</div><h2>Playlists synchronisées</h2>'+((summary.deezerSources||[]).map(source=>'<div class="row">'+escape(source.name)+' · '+source.count+' titres '+button('Actualiser','deezer-sync',source.sourceId)+button('Renommer','deezer-rename',source.sourceId)+(source.link?' <a href="'+escape(source.link)+'" target="_blank" rel="noopener noreferrer">Source Deezer</a>':'')+(source.issues?.length?'<details><summary>'+source.issues.length+' anomalies à vérifier</summary>'+source.issues.map(row=>'<p>'+escape(row.artist+' — '+row.title)+' · '+(row.status==='conflict'?'Version incertaine':'Métadonnées à compléter')+' <a href="https://www.deezer.com/track/'+escape(row.providerId)+'" target="_blank" rel="noopener noreferrer">Deezer</a></p>').join('')+'</details>':'')+'</div>').join('')||'<p>Aucun import enregistré.</p>')+'<div data-deezer-report></div><p data-library-message role="status"></p></section>';
    const saved=await request('/api/library/deezer-import','POST',{action:'status'});
    if(saved.job&&root.querySelector('[data-deezer-report]')){deezerSkipped=new Set(saved.job.report.previouslySkipped||[]);renderDeezerJob(saved.job);}
    return;
   }
   if(['mp3-scan','ai-classify','confirm-year','choose-link'].includes(action)){
    target.disabled=true;
    if(action==='choose-link'){
     const providerId=target.parentElement.querySelector('select').value;
     await request('/api/library/assistant','POST',{action:'choose-link',id:value,providerId});
     options.invalidate();invalidateBrowse();await loadSummary();target.parentElement.remove();message('Lien associé. Lancez l’enrichissement pour compléter la fiche.');return;
    }
    if(action==='confirm-year'){
     const year=Number(target.parentElement.querySelector('input').value);
     await request('/api/library/assistant','POST',{action:'confirm-year',id:value,year});
     options.invalidate();invalidateBrowse();await loadSummary();target.parentElement.remove();message('Année confirmée.');return;
    }
    if(action==='mp3-scan'){
     let offset=0,added=0,matched=0,issues=[],conflicts=[];
     do{
      const data=await request('/api/library/assistant','POST',{action:'scan',offset});
      added+=data.added;matched+=data.matched;issues.push(...data.issues);conflicts.push(...data.conflicts);offset=data.next;
      message('Analyse MP3 : '+(offset??data.total)+' / '+data.total+' · '+added+' nouveaux · '+matched+' associés');
     }while(offset!==null&&root.isConnected&&root.querySelector('[data-deezer-report]'));
     const panel=root.querySelector('[data-deezer-report]');
     if(panel)panel.innerHTML='<h2>Analyse MP3</h2><p>'+added+' nouveaux titres · '+matched+' associations · '+issues.length+' fichiers à vérifier · '+conflicts.length+' doublons possibles</p><textarea readonly rows="6" aria-label="Fichiers à vérifier">'+escape([...issues.map(row=>row.file+' — '+row.reason),...conflicts.map(row=>row.artist+' — '+row.title+' : plusieurs fichiers')].join('\n'))+'</textarea>';
    }
    const notice=await enrichAssistant();
    options.invalidate();invalidateBrowse();await loadSummary();
    message(notice||'Mise à jour enregistrée. Rouvrez l’assistant pour voir les vérifications restantes.');
    return;
   }
   if(action==='deezer-report-page'){
    if(deezerReport&&Number.isInteger(Number(value))){deezerReportPage=Number(value);renderDeezerReportRows();}
    return;
   }
   if(['deezer-select-all','deezer-select-none'].includes(action)){
    if(deezerJob?.stage!=='preview')return;
    deezerSkipped=new Set(action==='deezer-select-none'?deezerReport.rows.map(r=>r.providerId):[]);
    renderDeezerReportRows();renderDeezerSelection();return;
   }
   if(action==='deezer-pause'){deezerRunning=false;message('Pause demandée. Le lot en cours se termine avant l’arrêt.');return;}
   if(action==='deezer-resume'){await runDeezerJob();return;}
   if(action==='deezer-start'){
    target.disabled=true;
    const job=await request('/api/library/deezer-import','POST',{action:'start',jobId:deezerJob.id,skipped:[...deezerSkipped]});
    renderDeezerJob(job);await runDeezerJob();return;
   }
   if(action==='deezer-rename'){const source=summary.deezerSources.find(s=>s.sourceId===value);const name=prompt('Nom de la playlist',source?.name||'');if(name===null)return;await request('/api/library/deezer-import','POST',{action:'rename',id:value,name});options.invalidate();invalidateBrowse();await loadSummary();root.querySelector('[data-library="assistant"]')?.click();return;}
   if(['deezer-inspect','deezer-sync','deezer-undo'].includes(action)){
    target.disabled=true;
    if(deezerRunning)throw Error('Mettez d’abord l’import en pause.');
    if(action==='deezer-undo'){
     if(!confirm('Annuler la dernière modification ?'))return;
     await request('/api/library/deezer-import','POST',{action:'undo'});
     options.invalidate();invalidateBrowse();await loadSummary();root.querySelector('[data-library="home"]').click();return;
    }
    if(deezerJob?.stage==='enrich'&&!confirm('Remplacer l’import en pause ? La bibliothèque n’a pas encore été modifiée.'))return;
    const raw=(action==='deezer-inspect'?root.querySelector('[data-deezer-link]').value:value).trim();
    if(!raw)throw Error('Collez un lien de playlist publique Deezer.');
    message('Lecture de la playlist Deezer…');
    const panel=root.querySelector('[data-deezer-report]');
    const job=await request('/api/library/deezer-import','POST',{id:raw,action:'prepare'});
    if(!panel?.isConnected)return;
    deezerReportPage=0;deezerReportFilter='all';deezerSkipped=new Set(job.report.previouslySkipped||[]);
    renderDeezerJob(job);message('Vérifiez les titres avant de lancer l’import.');
    return;
   }
   if(action==='verification-home'){await showVerification();return;}
   if(action==='verification-start'){await verificationStart(value);return;}
   if(action==='verification-track'){await verificationStart('track',value,Object.keys(verificationNames));return;}
   if(action==='verification-mark'){const row=target.closest('details');const id=editingTrack?.id;if(!id)return;target.disabled=true;await request(verificationEndpoint,'POST',{action:'mark',id,field:value,status:row.querySelector('[data-verification-state]').value,source:row.querySelector('[data-verification-source]').value,signature:row.querySelector('[data-verification-signature]').value});const panel=root.querySelector('[data-card-verification]');if(panel)await loadVerificationCard(id,panel);return;}
   if(action==='verification-control'){const {job}=await request(verificationEndpoint,'POST',{action:value});verificationPanel(job);if(value==='resume')await runVerification();if(quality.active())await quality.refresh();return;}
   if(action==='scan'){if(summary.localAudio)await verificationStart('missing',null,['audio']);else await scanLibrary();return;}
   if(action==='scan-artwork'||action==='scan-local-artwork'){if(action==='scan-artwork'&&summary.localAudio)await verificationStart('missing',null,['artwork']);else await scanArtwork(action==='scan-local-artwork');return;}
   if(action==='legacy'){root.dispatchEvent(new CustomEvent('legacy-music',{bubbles:true}));return;}
   if(action==='playlist'&&value==='mix'&&options.desk){simple=true;await showBrowser('titles');return;}
    if(action==='playlist'&&value==='mix'&&!options.dynamic&&options.returnView!=='setup'){libraryChip='';browseQuery='';browseLetter='TOUS';browseFilters={};await showBrowser('titles');return;}
   if(['home','category','playlist','dynamic'].includes(action)){
    generation++;clearTimeout(timer);
    category=action==='category'?value:'';
    playlist=action==='playlist'?value:'';
    sort=(summary.playlists||[]).some(p=>p.id===playlist&&p.imported)?'source':'title';
    dynamic=action==='dynamic';review='';disneyWork='';query='';offset=0;categoryPage=0;artistQuery='';letter='';excluded=false;filters={};
    show();return;
   }
   if(action==='category-page'){categoryPage=Number(value);showCategory();return;}
   if(action==='page'){offset=Number(value);await loadTracks();return;}
   if(action==='results'){results().scrollIntoView({block:'start'});return;}
   if(action==='favorite'){
    options.favorite(value);
    if(playlist){
     const active=favorites().includes(value);
     target.textContent=active?'★ Favori':'☆ Favori';
     target.setAttribute('aria-pressed',String(active));
    }
    else showCategory();
    return;
   }
   if(action==='reset'||action==='remove-filter'){
    if(action==='reset')filters={};
    else{const [family,id]=value.split(':');filters[family]=filters[family].filter(tag=>tag!==id);}
    refreshFilters();return;
   }
   if(action==='listen'){
    if(editingTrack?.id===value&&(!cardDetails||cardDetails.eveningActive)){message('Préécoute indisponible pendant une soirée ou le chargement de la fiche.');return;}
    const track=editingTrack?.id===value?editingTrack:currentTracks.find(item=>item.id===value);
    const preview=track&&previewFor(track);
    if(!preview?.url)return;
    document.dispatchEvent(new CustomEvent('declic-music-preview',{detail:{url:preview.url,title:track.title,artist:track.artist}}));
    return;
   }
   target.disabled=true;
   if(action==='exclude'){
    await request('/api/library/tracks','PATCH',{id:value,excluded:!excluded});
    offset=0;
    options.invalidate();invalidateBrowse();await loadTracks();
   }
   if(action==='verify'){
    const track=currentTracks.find(item=>item.id===value);
    if(track){const result=await verify(track);previews.set(value,result);options.invalidate();invalidateBrowse();}
    if(root.querySelector('[data-browse-content]'))await refreshLibrary();else await loadTracks();
   }
   if(action==='play'||action==='save'){
    if(review||disneyWork)throw Error('Cette liste de consultation ne constitue pas une playlist de jeu.');
    let item=entries.get(playlist);
    if(dynamic||Object.values(filters).some(ids=>ids.length)){
     const input=root.querySelector('#dynamic-name');
     const name=input?.value.trim()||Object.values(filters).flatMap(ids=>ids.map(label)).join(' · ').slice(0,80)||'Toutes les musiques';
     if(action==='save'&&!input?.value.trim()){input?.focus();throw Error('Donnez un nom à la playlist.');}
     const selectedFilters=structuredClone(filters);
     if(playlist&&playlist!=='mix'){
      // Preserve the base playlist as a separate intersection, including when a filter uses the same family.
      selectedFilters.base=[playlist];
     }
     const saved=await request('/api/library/playlists','POST',{name,filters:selectedFilters});
     item=saved.playlist;options.invalidate();invalidateBrowse();
     if(action==='save')await loadSummary();
    }
    if(action==='save'){
     if(!favorites().includes(item.id))options.favorite(item.id);
     message('Playlist enregistrée dans les favoris.');
    }else if(item)root.dispatchEvent(new CustomEvent('play-library-selection',{detail:[[item.id,item.name]],bubbles:true}));
   }
  }catch(error){message(error.message);if(root.querySelector('[data-library-complete][open]'))root.querySelector('[data-library-treatment-estimate]').textContent=error.message;if(['manual-preview-inspect','manual-preview-refresh'].includes(action)){const panel=root.querySelector('[data-manual-preview-result]');if(panel)panel.textContent=error.message;}}
  finally{target.disabled=false;if(root.querySelector('[data-browse-content]')&&!browseTracksCache&&!browseBusy&&!libraryTaskBusy)try{await refreshLibrary();}catch(error){message(error.message);}}
 });
 root.addEventListener('error',event=>{
  if(event.target.matches?.('[data-deezer-proposal-audio]')){const feedback=root.querySelector('[data-deezer-audio-feedback]');if(feedback)feedback.textContent='La lecture de cet extrait a échoué. Essayez une autre édition ou relancez la recherche.';}
 },true);
 root.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&event.target.matches('[data-global-library-query]')){event.preventDefault();root.querySelector('[data-library="global-search"]')?.click();}
  if(event.key==='Enter'&&event.target.matches('[data-library="browse-query"]')){event.preventDefault();browseQuery=event.target.value; browseOffset=0;renderBrowser();}
 });
 root.addEventListener('input',event=>{
  const input=event.target;
  if(input.matches('[data-manual-deezer-link]')){
   if(manualPreview&&input.value.trim()!==manualPreview.link){manualPreview=null;const panel=root.querySelector('[data-manual-preview-result]');if(panel)panel.textContent='Lien modifié : relancez la comparaison.';const save=root.querySelector('[data-library="music-editor-save"]');if(save)save.textContent='Enregistrer les corrections';}
   return;
  }
  if(input.matches('input[data-quality-filter]')){quality.change(input);return;}
  if(input.matches('[data-library="browse-query"]')){browseQuery=input.value;browseOffset=0;renderBrowser();}
  if(input.matches('[data-album-query]')){albumQuery=input.value;renderAlbumIndex();}
  if(input.dataset.library==='search'){
   query=input.value;offset=0;generation++;clearTimeout(timer);timer=setTimeout(loadTracks,150);
  }
  if(input.dataset.library==='artist-search'){
   artistQuery=input.value;categoryPage=0;
   if(category==='artists')showCategory();
   else root.querySelector('[data-library-artists]').innerHTML=artistChoices();
  }
 });
 root.addEventListener('change',event=>{
  const {dataset,value,checked}=event.target;
  if(event.target.matches('select[data-quality-filter],[data-quality-select],[data-quality-list-choice]')){quality.change(event.target);return;}
  if(dataset.library==='deezer-include'){if(event.target.checked)deezerSkipped.delete(value);else deezerSkipped.add(value);renderDeezerReportRows();renderDeezerSelection();return;}
  if(dataset.library==='deezer-report-filter'){
   deezerReportFilter=value;deezerReportPage=0;renderDeezerReportRows();return;
  }
  if(dataset.library==='discover-preset'){if(value){const [mode,query]=value.split('|');root.querySelector('[data-discovery-mode]').value=mode;root.querySelector('[data-discovery-query]').value=query;root.querySelector('[data-library="discover-search"]').click();}return;}
  if(dataset.library==='discover-only-new'){discoveryMarkup();return;}
  if(dataset.library==='discover-select'){
   const row=discoveryRows.find(item=>item.providerId===value);
   if(discoveryBusy||!row||!['new','link'].includes(row.status)){event.target.checked=discoverySelected.has(value);return;}
   if(checked&&discoverySelected.size<2000)discoverySelected.set(value,row);else{discoverySelected.delete(value);event.target.checked=false;}
   discoverySelection();return;
  }
  if(dataset.library==='choose')options.select(value,checked);
  if(event.target.matches('[data-library-single-lyrics]')){libraryLyricsAuthorized=checked;return;}
   if(event.target.matches('[data-library-treatment-scope],[data-library-treatment-category],[data-library-treatment-kind]')){libraryTreatmentEstimate();return;}
   if(dataset.library==='browse-select-page'){const ids=[...root.querySelectorAll('[data-library="browse-select"]')].map(e=>e.value);for(const id of ids)if(checked)browseSelection.add(id);else browseSelection.delete(id);renderBrowser();return;}
   if(dataset.library==='browse-select'){if(checked)browseSelection.add(value);else browseSelection.delete(value);if(browseSelection.size<2||browseSelection.size>4)browseCompareOpen=false;renderBrowser();}
  if(dataset.library==='browse-sort'){browseSort=value;browseOffset=0;renderBrowser();}
  if(dataset.library==='browse-filter'){if(value)browseFilters[event.target.dataset.filter]=value;else delete browseFilters[event.target.dataset.filter];browseOffset=0;renderBrowser();}
  if(dataset.library==='browse-column'){
   if(value==='title')return;
   if(checked)browseColumns.add(value);else browseColumns.delete(value);
   localStorage.setItem('declic.musicLibraryCompactColumns',JSON.stringify([...browseColumns]));renderBrowser();
  }
  if(dataset.library==='letter'){
   letter=value;categoryPage=0;
   if(category==='artists')showCategory();
   else root.querySelector('[data-library-artists]').innerHTML=artistChoices();
  }
  if(dataset.library==='filter'){
   const family=dataset.family, prior=filters[family]||[];
   filters[family]=checked?[...prior,value]:prior.filter(id=>id!==value);
   refreshFilters();
  }
  if(dataset.library==='sort'||dataset.library==='excluded'){
   if(dataset.library==='sort')sort=value;
   else excluded=checked;
   offset=0;void loadTracks();
  }
 });
 root.textContent='Chargement de la bibliothèque…';
 void loadSummary().then(()=>{if(!root.isConnected)return;const initial=options.initialSection;if(initial==='track'&&options.trackId&&summary.localAudio){void request('/api/library/track-card?id='+encodeURIComponent(options.trackId)).then(data=>{if(root.isConnected){editorOrigin='';showMusicEditor(data.track,data);}},error=>{root.textContent=error.message;});return;}if(summary.localAudio&&(!options.playlist||options.playlist==='mix')&&!options.dynamic&&options.returnView!=='setup'&&(initial==='library'||!initial&&(!options.playlist||options.returnView))){void showBrowser('titles');return;}show();if(!summary.localAudio)return;if(initial==='automation-assistant'){showAutomation();return;}if(initial==='live'){showLive();return;}if(initial==='resource-issues'||initial==='discover'||initial==='artwork'||initial==='import'||initial==='review'||initial==='disney'||initial==='classification'){const action=initial==='import'?'assistant':initial==='classification'?'classification-transfer':initial;root.querySelector('[data-library="'+action+'"]')?.click();}},error=>{root.textContent=error.message;});
}

