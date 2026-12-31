import {coverEntry,isChronologyPlaylist,isScreenSelection,timelineEntry} from './catalog.js';
import {screenWorkKey} from './screen-titles.js';
import {normalizeMusicLabel} from './music-library-browser.js';

export const qualityLabels={total:'Chansons actives',verified:'Entièrement vérifiées',playable:'Exploitables dans les jeux',excerpt:'Extraits manquants',unavailable:'Extraits indisponibles',mp3:'MP3 manquants',artwork:'Pochettes manquantes',poster:'Affiches manquantes',album:'Albums non renseignés',year:'Années manquantes',uncertain:'Informations incertaines',duplicate:'Doublons potentiels',temporary:'Erreurs temporaires'};
const extraLabels={identity:'Identité manquante',genre:'Genre manquant',identifiers:'Identifiants manquants',work:'Œuvre à confirmer',pair:'Paire originale / reprise à confirmer'};
const names={...qualityLabels,...extraLabels};
const games={blind:'Blind test',bingo:'Bingo',tyrolien:'Tyrolien',chain:'Maillon faible',survival:'Dernier survivant',timeline:'Frise musicale',covers:'Bonne pochette',coversQuiz:'Reprises'};
const states={unverified:'Non vérifié',verified:'Vérifié',manual:'Validé manuellement',review:'À confirmer',missing:'Introuvable','temporary-error':'Erreur temporaire','not-applicable':'Non applicable'};
const terminal=new Set(['verified','manual','not-applicable']);
const screenTags=['films','series','shows','cartoons','tv','disney'];
const fmt=new Intl.NumberFormat('fr-FR');
const collator=new Intl.Collator('fr',{sensitivity:'base',numeric:true,ignorePunctuation:true});
const compareMusicLabels=(a,b)=>collator.compare(String(a??''),String(b??''));
export function qualityRow(t,posters={}){
 const records=t.records||{}, status=f=>records[f]?.status||'unverified';
 const screen=t.playlists.some(p=>screenTags.includes(p));
 const needsPoster=Boolean(screen&&t.work&&!t.workUnconfirmed&&status('poster')!=='not-applicable');
 const poster=!!(t.workPoster||(needsPoster&&posters[screenWorkKey(t.work)]?.url));
 const unavailable=t.remoteStatus==='unavailable'||(status('audio')==='missing'&&/sans extrait/i.test(records.audio?.detail||''))||(t.excerpt&&['temporary-error','missing','review'].includes(status('audio')));
 const audio=Boolean(t.localFile||t.excerpt&&!unavailable&&!['review','missing'].includes(status('audio')));
 const identity=Boolean(t.title&&t.artist), playable=audio&&identity;
 const present={audio:audio,mp3:t.localFile,artwork:!!t.artwork,poster,identity,album:!!t.album,year:Number(t.year)>=1900,genre:t.genre,identifiers:t.identifiers,classification:!t.classificationReview};
 const applicable=Object.keys(present).filter(f=>f!=='mp3'&&status(f)!=='not-applicable'&&(f!=='poster'||needsPoster));
 const verified=applicable.every(f=>present[f]&&terminal.has(status(f)));
 const issue=[];
 if(!t.excerpt&&!unavailable)issue.push('excerpt');
 if(unavailable)issue.push('unavailable');
 if(!t.localFile&&status('mp3')!=='not-applicable')issue.push('mp3');
 for(const f of ['artwork','album','year','identity','genre','identifiers'])if(!present[f]&&status(f)!=='not-applicable')issue.push(f);
 if(needsPoster&&!poster)issue.push('poster');
 if(screen&&(!t.work||t.workUnconfirmed))issue.push('work');
 if(t.classificationReview||applicable.some(f=>status(f)==='review')||issue.includes('work'))issue.push('uncertain');
 if(t.duplicate)issue.push('duplicate');
 if(t.playlists.includes('covers')&&!t.confirmedCover&&!coverEntry(t.title,t.artist))issue.push('pair');
 if(applicable.some(f=>status(f)==='temporary-error'))issue.push('temporary');
 const priority=!playable?'blocking':issue.some(f=>['artwork','year','uncertain','work','duplicate','pair'].includes(f))?'important':issue.length?'secondary':'none';
 const last=Object.values(records).map(r=>r.at).filter(Boolean).sort().at(-1)||null;
 return {...t,issue,priority,verified,playable,poster,screen,last,complete:applicable.filter(f=>present[f]).length,applicable:applicable.length, statuses:[...new Set(applicable.map(status))]};
}
export function qualityMatches(row,key){return key==='total'||key==='verified'&&row.verified||key==='playable'&&row.playable||key==='issues'&&row.issue.length>0||row.issue.includes(key);}
export function qualityPriority(row,game,playlist){
 if(!row.playable)return 'blocking';
 if(game==='covers'&&row.issue.includes('artwork')||game==='timeline'&&(isScreenSelection([playlist])?!timelineEntry(row,true):row.issue.includes('year'))||game==='coversQuiz'&&row.issue.includes('pair')||game&&isScreenSelection([playlist])&&!['covers','timeline','coversQuiz'].includes(game)&&row.issue.includes('work'))return 'blocking';
 return row.priority;
}
export function filterQuality(rows,f){
 const norm=normalizeMusicLabel;
 return rows.filter(r=>qualityMatches(r,f.kind||'issues')&&(!f.query||norm([r.title,r.artist,r.album,r.year,r.work].join(' ')).includes(norm(f.query)))&&(!f.artist||norm(r.artist).includes(norm(f.artist)))&&(!f.album||norm(r.album).includes(norm(f.album)))&&(!f.year||(String(f.year).length===3?String(r.year||'').startsWith(f.year):String(r.year||'')===f.year))&&(!f.playlist||r.playlists.includes(f.playlist))&&(!f.status||r.statuses.includes(f.status))&&(!f.priority||qualityPriority(r,f.game,f.playlist)===f.priority)).sort((a,b)=>compareMusicLabels(a[f.sort||'title'],b[f.sort||'title'])||compareMusicLabels(a.title,b.title));
}
export function qualityPlaylist(rows,id){
 const members=rows.filter(r=>r.playlists.includes(id)),screen=isScreenSelection([id]);
 const compatible=Object.fromEntries(Object.keys(games).map(g=>[g,members.filter(r=>r.playable&&
  (g==='timeline'?!isChronologyPlaylist(id)&&!!timelineEntry(r,screen):g==='covers'?!!r.artwork:g==='coversQuiz'?!!(r.confirmedCover||coverEntry(r.title,r.artist)):!screen||!!r.work&&!r.workUnconfirmed)).length]));
 return {total:members.length,playable:members.filter(r=>r.playable).length,excerpt:members.filter(r=>r.issue.includes('excerpt')).length,unavailable:members.filter(r=>r.issue.includes('unavailable')).length,images:members.filter(r=>r.issue.includes('artwork')||r.issue.includes('poster')).length,metadata:members.filter(r=>r.issue.some(k=>['identity','album','year','genre','identifiers','uncertain','work','pair'].includes(k))).length,compatible};
}
export function createQualityDashboard({root,request,escape:esc,button,navigation,onCorrect,onBatch,onSeries,renderJob,resourceTools=()=>''}){
 const filters={kind:'issues',query:'',artist:'',album:'',year:'',playlist:'',status:'',priority:'',game:'',sort:'title'};
 let rows=[],playlists=[],offset=0,selected=new Set(),container=null,loading=0,showLists=false,scroll=0,scrollParent=null;
 const pageSize=40;
 const current=()=>container?.isConnected;
 const select=(key,values,all)=>'<label>'+all+' <select data-quality-filter="'+key+'">'+values.map(([id,n])=>'<option value="'+esc(id)+'" '+(filters[key]===id?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
 const input=(key,label,placeholder='')=>'<label>'+label+' <input type="search" data-quality-filter="'+key+'" value="'+esc(filters[key])+'" placeholder="'+placeholder+'"></label>';
 const reset=()=>{Object.assign(filters,{kind:'issues',query:'',artist:'',album:'',year:'',playlist:'',status:'',priority:'',game:'',sort:'title'});offset=0;selected.clear();};
 const counts=()=>Object.fromEntries(Object.keys(qualityLabels).map(k=>[k,rows.filter(r=>qualityMatches(r,k)).length]));
 function renderRows(){
  if(!current())return;
  const list=filterQuality(rows,filters);
  offset=Math.min(offset,Math.max(0,Math.floor((list.length-1)/pageSize)*pageSize));
  const page=list.slice(offset,offset+pageSize), batch=container.querySelector('[data-quality-batch]')?.value||'audio';
  container.querySelector('[data-quality-rows]').innerHTML='<div class="row"><strong>'+fmt.format(list.length)+' titre(s) · '+fmt.format(selected.size)+' sélectionné(s)</strong>'+button('Correction en série','quality-series','',list.length?'':'disabled')+button('Sélectionner les résultats','quality-select-all')+button('Tout désélectionner','quality-clear')+'<label>Action groupée <select data-quality-batch><option value="audio">Rechercher les extraits manquants</option><option value="artwork">Rechercher les pochettes</option><option value="metadata">Compléter les informations</option><option value="retry">Relancer les recherches infructueuses</option></select></label>'+button('Lancer','quality-run','',selected.size?'':'disabled')+'</div><div class="quality-table-wrap"><table class="quality-table"><thead><tr><th>Choix</th><th>Pochette / titre</th><th>Artiste</th><th>Album</th><th>Année</th><th>Anomalies</th><th>Dernier contrôle</th><th>Action</th></tr></thead><tbody>'+page.map(r=>'<tr><td><input type="checkbox" data-quality-select value="'+esc(r.id)+'" aria-label="Sélectionner '+esc(r.title)+'" '+(selected.has(r.id)?'checked':'')+'></td><td><div class="quality-song">'+(r.artwork?'<img loading="lazy" src="'+esc(r.artwork)+'" alt="" width="42" height="42">':'<span class="quality-placeholder">♫</span>')+'<strong>'+esc(r.title)+'</strong></div></td><td>'+esc(r.artist)+'</td><td>'+esc(r.album||'—')+'</td><td>'+esc(String(r.year||'—'))+'</td><td><span class="quality-priority" data-priority="'+qualityPriority(r,filters.game,filters.playlist)+'">'+({blocking:'Bloquante',important:'Importante',secondary:'Secondaire',none:'Aucune'}[qualityPriority(r,filters.game,filters.playlist)])+'</span><div>'+esc(r.issue.map(k=>names[k]).join(' · ')||'Aucune')+'</div></td><td>'+esc(r.last?new Date(r.last).toLocaleDateString('fr-FR'):'Non renseigné')+'</td><td>'+button('Corriger','quality-correct',r.id)+'</td></tr>').join('')+'</tbody></table>'+(page.length?'':'<p>Aucun titre correspondant.</p>')+'</div><div class="row">'+button('← Précédent','quality-page',String(offset-pageSize),offset?'':'disabled')+'<span>Page '+(Math.floor(offset/pageSize)+1)+' / '+Math.max(1,Math.ceil(list.length/pageSize))+'</span>'+button('Suivant →','quality-page',String(offset+pageSize),offset+pageSize<list.length?'':'disabled')+'</div>';
  container.querySelector('[data-quality-batch]').value=batch;
 }
 function render(){
  if(!current())return;
  const c=counts(),den=rows.reduce((n,r)=>n+r.applicable,0),num=rows.reduce((n,r)=>n+r.complete,0),percent=den?Math.round(num/den*100):0;
  container.querySelector('[data-quality-content]').innerHTML='<div class="quality-completion"><strong>'+percent+' % de complétude</strong><progress value="'+percent+'" max="100"></progress><small>Champs renseignés / champs applicables · distinct de la vérification effective. Identité + source audio : '+fmt.format(c.playable)+' / '+fmt.format(c.total)+' titres exploitables.</small></div><div class="quality-counts">'+Object.entries(qualityLabels).map(([id,name])=>'<button class="music-hub-card" data-library="quality-kind" value="'+id+'" aria-pressed="'+(filters.kind===id)+'"><strong>'+fmt.format(c[id])+'</strong><span>'+esc(name)+'</span></button>').join('')+'</div><p class="mini">Les sources audio associées doivent encore être contrôlées avant le jeu. MP3, album et affiche sont facultatifs selon le titre et le jeu.</p><div class="row">'+button('Toutes les anomalies','quality-kind','issues')+button(showLists?'Masquer les playlists':'Qualité des playlists','quality-playlists')+'</div><div data-quality-playlists></div><div class="quality-filters">'+select('kind',[['issues','Toutes les anomalies'],...Object.entries(names)],'Type')+input('query','Recherche')+input('artist','Artiste')+input('album','Album')+select('year',[['','Toutes'],...Array.from(new Set(rows.map(r=>r.year).filter(Boolean))).sort((a,b)=>b-a).map(y=>[String(y),String(y)]),...Array.from(new Set(rows.map(r=>r.year).filter(Boolean).map(y=>String(y).slice(0,3)))).sort().reverse().map(y=>[y,y+'0–'+y+'9'])],'Année / décennie')+select('playlist',[['','Toutes'],...playlists.map(p=>[p.id,p.name])],'Playlist')+select('status',[['','Tous'],...Object.entries(states)],'État')+select('game',[['','Tous'],...Object.entries(games)],'Jeu concerné')+select('priority',[['','Toutes'],['blocking','Bloquantes'],['important','Importantes'],['secondary','Secondaires']],'Priorité')+select('sort',[['title','Titre A–Z'],['artist','Artiste A–Z'],['album','Album A–Z'],['year','Année']],'Tri')+'</div><div data-quality-rows></div>';
  if(showLists){
   const totals=new Map();for(const r of rows)for(const id of r.playlists)totals.set(id,(totals.get(id)||0)+1);
   const list=playlists.map(p=>({...p,total:totals.get(p.id)||0}));
   container.querySelector('[data-quality-playlists]').innerHTML='<details open><summary>Qualité des playlists · '+list.length+'</summary><p class="mini">Nombre de titres potentiellement compatibles, pas une garantie de partie complète : taille de sélection, alternatives et paires restent à contrôler. Les jeux cinéma archivés ne sont pas inclus.</p><label>Choisir une playlist <select data-quality-list-choice><option value="">Choisir…</option>'+list.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+p.total+' titres</option>').join('')+'</select></label><div data-quality-list-detail></div></details>';
   const choice=container.querySelector('[data-quality-list-choice]');choice.value=filters.playlist;renderPlaylist(choice.value);
  }
  renderRows();
 }
 function renderPlaylist(id){
  const target=container.querySelector('[data-quality-list-detail]');if(!target)return;
  if(!id){target.innerHTML='';return;}
  const p=qualityPlaylist(rows,id);
  target.innerHTML='<p><strong>'+p.total+' titres · '+p.playable+' exploitables</strong> · '+p.excerpt+' extraits manquants · '+p.unavailable+' indisponibles · '+p.images+' images manquantes · '+p.metadata+' métadonnées incomplètes</p><div class="quality-games">'+Object.entries(p.compatible).map(([key,n])=>'<span>'+esc(games[key])+' : <strong>'+n+'</strong> / '+p.total+'</span>').join('')+'</div>'+button('Voir les anomalies de cette playlist','quality-playlist-open',id);
 }
 async function refresh(){
  const marker=++loading;
  const data=await request('/api/library/quality');
  if(marker!==loading||!current())return;
  rows=data.rows.map(t=>qualityRow(t,data.legacyPosters));playlists=data.playlists.sort((a,b)=>compareMusicLabels(a.name,b.name));
  const valid=new Set(rows.map(r=>r.id));selected=new Set([...selected].filter(id=>valid.has(id)));
  render();renderJob(data.job);
 }
 async function open({restore=false}={}){
  root.innerHTML='<section class="music-library">'+navigation()+'<h1>À vérifier</h1><p>Corriger les anomalies. Les traitements et leur suivi restent dans Automatisation.</p><div class="row">'+resourceTools()+button('Automatisation','workspace-automation')+button('Actualiser','quality-refresh')+button('Reprendre une session','quality-series-resume')+button('Ancien suivi','quality-legacy')+'</div><div data-quality-container><p data-library-message role="status" aria-live="polite"></p><div data-verification-job aria-live="polite"></div><div data-quality-content>Calcul de la qualité…</div></div></section>';
  container=root.querySelector('[data-quality-container]');
  await refresh();
  if(restore&&current()){(scrollParent?.isConnected?scrollParent:document.scrollingElement)?.scrollTo(0,scroll);}
 }
 function active(){return current();}
 function change(target){
  if(!current())return;
  if(target.matches('[data-quality-filter]')){filters[target.dataset.qualityFilter]=target.value;offset=0;selected.clear();if(target.dataset.qualityFilter==='kind')for(const card of container.querySelectorAll('[data-library=quality-kind]'))card.setAttribute('aria-pressed',String(card.value===filters.kind));renderRows();}
  if(target.matches('[data-quality-select]')){if(target.checked)selected.add(target.value);else selected.delete(target.value);renderRows();}
  if(target.matches('[data-quality-list-choice]'))renderPlaylist(target.value);
 }
 async function action(key,value){
  if(!current())return;
  if(key==='quality-series'){const list=filterQuality(rows,filters).filter(r=>!selected.size||selected.has(r.id));if(list.length)await onSeries?.(list,filters.kind);return;}
  if(key==='quality-series-resume'){await onSeries?.(null);return;}
  if(key==='quality-kind'){reset();filters.kind=value;render();}
  if(key==='quality-refresh')await refresh();
  if(key==='quality-playlists'){showLists=!showLists;render();}
  if(key==='quality-playlist-open'){reset();filters.playlist=value;render();}
  if(key==='quality-select-all'){selected=new Set(filterQuality(rows,filters).map(r=>r.id));renderRows();}
  if(key==='quality-clear'){selected.clear();renderRows();}
  if(key==='quality-page'){offset=Number(value)||0;renderRows();}
  if(key==='quality-correct'){scrollParent=root;while(scrollParent.parentElement&&!(scrollParent.scrollHeight>scrollParent.clientHeight&&/auto|scroll/.test(getComputedStyle(scrollParent).overflowY)))scrollParent=scrollParent.parentElement;if(scrollParent===document.documentElement)scrollParent=document.scrollingElement;scroll=scrollParent?.scrollTop||0;const r=rows.find(t=>t.id===value);if(r)await onCorrect(r,filters.kind);}
  if(key==='quality-run'){
   const kind=container.querySelector('[data-quality-batch]').value,ids=[...selected];
   if(!ids.length)return;
   const start=container.querySelector('[data-library=quality-run]');start.disabled=true;
   try{await onBatch(kind,ids);
   if(current()){selected.clear();await refresh();}}finally{if(start.isConnected)start.disabled=false;}
  }
 }
 return {open,refresh,active,change,action};
}
