// Régie-only presentation; state remains owned by app.js.
// Explicit context keeps the existing game engine, protocols and configuration shared.
export function catalogScreen(context,...args){
 const {busy,catalogMessage,catalogPool,catalogQuery,catalogResults,catalogReturn,catalogSearchType,esc,trackRow}=context;
 return (function catalogScreen(){return `<main class="library">${catalogReturn?'<button class="btn ghost" data-action="music-catalog-back">← Retour à Music Studio / bibliothèque</button>':''}<div class="row"><div><span class="eyebrow">LA BOÎTE À TUBES</span><h1>Trouvez les sons de votre soirée.</h1><p class="help">Recherche de titres et de playlists Deezer. Les extraits sont écoutés à la demande.</p></div><div class="row"><button class="btn primary" data-action="v2-use-catalog">Utiliser ma sélection →</button></div></div><form id="catalog-search" class="catalog-search"><input name="query" placeholder="Un artiste, un titre…" aria-label="Rechercher des musiques" value="${esc(catalogQuery)}" minlength="2" required maxlength="120"><select name="type" aria-label="Type de recherche"><option value="tracks" ${catalogSearchType==='tracks'?'selected':''}>Titres</option><option value="playlists" ${catalogSearchType==='playlists'?'selected':''}>Playlists</option></select><button class="btn primary" ${busy?'disabled':''}>Rechercher</button></form><form id="playlist-import" class="playlist-import"><label for="playlist-url">Ou collez le lien d’une playlist Deezer publique</label><div class="row"><input id="playlist-url" name="url" placeholder="https://www.deezer.com/fr/playlist/…" required><button class="btn ghost" ${busy?'disabled':''}>Importer</button></div></form>${catalogMessage?`<div class="catalog-message" role="status">${esc(catalogMessage)}</div>`:''}<div class="catalog-meta"><strong>${esc(catalogPool.name||'Ma sélection')} · ${catalogPool.tracks.length} titre(s)</strong><div class="row"><button class="textbtn" data-action="v2-add-all" ${!catalogResults.tracks?.length?'disabled':''}>＋ Tous les résultats</button><button class="textbtn" data-action="v2-clear-pool" ${!catalogPool.tracks.length?'disabled':''}>Vider la sélection</button></div></div><div id="catalog-player" class="callout hidden" role="status"><span></span> <button class="btn ghost" data-action="v2-stop-preview">■ Arrêter l’écoute</button></div><div class="track-list">${(catalogSearchType==='playlists'?(catalogResults.playlists||[]):(catalogResults.tracks||[])).map(t=>catalogSearchType==='playlists'?`<article class="track-row"><img src="${esc(t.artwork||'')}" alt="" loading="lazy"><div><strong>${esc(t.title)}</strong><small>${esc(t.author||'')} · ${t.tracks||'?'} titres</small></div><button class="btn ghost" data-action="v2-playlist" data-value="${esc(t.id)}">Importer</button></article>`:trackRow(t)).join('')}</div>${!catalogResults.tracks?.length&&!catalogResults.playlists?.length?'<div class="empty">Recherchez un artiste ou chargez vos thèmes depuis le studio.<br>Votre sélection est conservée dans ce navigateur.</div>':''}${catalogPool.tracks.length?`<div class="sectiontitle"><h2>Dans votre sélection</h2><span class="badge">${catalogPool.tracks.length} TITRES</span></div><div class="track-list">${catalogPool.tracks.map(t=>trackRow(t,true)).join('')}</div>`:''}<div class="callout">La connexion musicale active est Deezer. Spotify et Apple Music ne sont pas connectés dans cette version. Les fichiers audio personnels restent disponibles dans « Mes questions ».</div></main>`;})(...args);
}

export function trackRow(context,...args){
 const {catalogPool,esc}=context;
 return (function trackRow(t,inPool=false){const added=catalogPool.tracks.some(v=>v.id===t.id);return `<article class="track-row"><img src="${esc(t.artwork||'')}" alt="" loading="lazy"><div><strong>${esc(t.title)}</strong><small>${esc(t.artist)} ${t.explicit?'<b class="explicit">E</b>':''}</small><a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">Sur Deezer ↗</a></div><button class="btn ghost" data-action="v2-preview" data-value="${esc(t.id)}" aria-label="Écouter ${esc(t.title)}">▶</button><button class="btn ${inPool?'ghost':added?'good':'primary'}" data-action="${inPool?'v2-remove-track':'v2-add-track'}" data-value="${esc(t.id)}" ${!inPool&&added?'disabled':''}>${inPool?'Retirer':added?'✓ Ajouté':'＋ Ajouter'}</button></article>`;})(...args);
}

// Order matches the approved Grand Soir poster sheet, independent of game order.
const posterIds=['blind','bingo','timeline','tyrolien','covers','coversQuiz','chain','survival'];
function poster(id){
 const i=posterIds.indexOf(id);
 if(i>=0)return `<span class="gs-poster gs-art-${i}" aria-hidden="true"><img src="${id==='tyrolien'?'/motion-studio/media/tyrolien.webp':'/lab/'+id+'-small.webp'}" alt=""></span>`;
 return '';
}

export function musicGames(context,...args){
 const {MUSIC_GAMES,availableGame,config,homeIcon,rehearsal,selectionControls,selectionPanel,soloMode}=context;
 return (function musicGames(){
 return `<section id="music-games"><h1 data-setup-heading tabindex="-1">On joue à quoi ?</h1>${rehearsal.active&&soloMode?`<p class="help">${soloMode==='alone'?'Solo individuel : cinq jeux. Pour les trois jeux compétitifs, choisissez le mode avec adversaires depuis l’accueil.':soloMode==='humans'?'Répétition avec vos téléphones : rejoignez la soirée avec le code.':'Solo avec trois adversaires virtuels : les huit jeux sont disponibles.'}</p>`:''}<div class="game-picker-grid">${MUSIC_GAMES.filter(([id])=>availableGame(id)).sort(([a],[b])=>posterIds.indexOf(a)-posterIds.indexOf(b)).map(([id,name,description])=>
 `<button class="game-picker-card" data-action="music-game" data-value="${id}" aria-pressed="${config.musicGame===id}">
 ${poster(id)}<strong>${name}</strong><small>${description}</small></button>`).join('')}<button type="button" class="game-picker-card singing-card" data-action="singing-open"><span class="game-picker-icon">🎙️</span><strong>Karaoké</strong><small>Libre ou participatif</small></button><button class="game-picker-card" data-action="selection-panel" data-value="game" aria-expanded="${selectionPanel==='game'}"><span class="game-picker-icon">🎲</span><strong>Roulette / Vote</strong></button><button class="game-picker-card" data-action="surprise-total"><span class="game-picker-icon">✨</span><strong>Surprise totale</strong></button></div>${selectionPanel==='game'?selectionControls('game'):''}</section>`;
})(...args);
}

export function homeCard(context,...args){
 const {homeIcon}=context;
 return (function homeCard(action,icon,label,detail='',{prominent=false,disabled=false}={}){
 return `<button type="button" class="host-card${prominent?' host-card-primary':''}" ${action?`data-action="${action}"`:''} ${disabled?'disabled':''}>
  <span class="host-card-icon">${homeIcon(icon)}</span>
  <span><strong>${label}</strong>${detail?`<small>${detail}</small>`:''}</span>
  ${disabled?'':`<span class="host-card-arrow">${homeIcon('arrow')}</span>`}
 </button>`;
})(...args);
}

export function home(context,...args){
 const {GRAND_SOIR_LOGO,LOGO_ALT,activeEvening,changingEvening,esc,eveningStatus,homeCard,homeIcon,rehearsal,rehearsalSize,rehearsalSizes,rehearsalUrl,savedMusicGame}=context;
 return (function home(){
 const active=activeEvening||savedMusicGame('declic.localGame');
 const ready=eveningStatus==='ready'&&!changingEvening;
 const status=changingEvening?'updating':ready&&active?'active':eveningStatus;
 const statusText={
  updating:'Mise à jour de la soirée…',
  loading:'Récupération de la soirée…',
  error:'Impossible de vérifier la soirée active',
  active:'Soirée récupérable',
  ready:'Aucune soirée active'
 }[status];
 return `<div class="host-home">
  <header class="host-top">
   <div class="host-brand"><div><strong>RÉGIE</strong><small>LE GRAND SOIR</small></div></div>
   <div class="host-tools">
    <span class="host-status" data-status="${status}" role="status">${statusText}</span>
    ${status==='error'?'<button type="button" class="host-link" data-action="retry-evening">Réessayer</button>':''}
    <button type="button" class="host-tv" data-action="screen">${homeIcon('screen')} Écran TV</button>
    <button type="button" class="host-tv" data-action="cartoucheur-open">Cartoucheur</button>
   </div>
  </header>
  <main class="host-main">
   <section class="host-welcome" aria-labelledby="host-title">
    <img class="host-official-logo" src="${GRAND_SOIR_LOGO}" alt="${LOGO_ALT}" width="1671" height="941">
    <h1 id="host-title">Le Grand <em>Soir</em></h1>
    <p>PC pour animer, TV pour regarder, téléphone pour jouer.</p>
   </section>
   <div class="host-actions">
    ${active?homeCard('resume-evening','play','Reprendre la soirée','Participants et scores conservés',{prominent:true,disabled:!ready}):''}
    ${homeCard('create-evening','plus',rehearsal.active?'Répétition libre':'J’organise une soirée','Régie complète · je ne participe pas',{prominent:true,disabled:!ready})}
    ${!rehearsal.active?homeCard('create-playing','play','J’anime et je participe','Je choisis mon pseudo · réponses masquées',{disabled:!ready}):''}
   </div>
   ${rehearsal.active?
   `<a class="btn ghost" href="${esc(rehearsalUrl(rehearsal.livePort))}">Retour à la vraie soirée</a>
    <section class="control" aria-label="Jouer en solo"><h2>Je joue seul</h2><p>Ouvrez votre écran joueur depuis la régie. Les résultats restent dans l’espace d’essai, séparé des soirées.</p><div class="row"><button class="btn primary" data-action="solo-start" data-value="bots" ${ready?'':'disabled'}>Jouer avec 3 adversaires virtuels · 8 jeux</button><button class="btn ghost" data-action="solo-start" data-value="alone" ${ready?'':'disabled'}>Jouer seul · 5 jeux</button><button class="btn primary" data-action="solo-start" data-value="humans" ${ready?'':'disabled'}>Essai automatique avec téléphones</button></div><p class="mini">Les figurants répondent et votent automatiquement. La régie reste disponible pour tester les commandes.</p></section>
    <section class="control" aria-label="Répétition avec figurants">
     <h2>Je répète mon animation</h2><p>Scores et participants séparés de la soirée. Vous pouvez aussi connecter des téléphones.</p><label for="rehearsal-players">Nombre de joueurs fictifs</label>
     <select id="rehearsal-players" ${ready?'':'disabled'}>${rehearsalSizes.map(count=>`<option value="${count}" ${count===rehearsalSize?'selected':''}>${count} joueurs</option>`).join('')}</select>
     <button class="btn primary" data-action="rehearsal-start" ${ready?'':'disabled'}>Répéter le Blind test</button>
     <button class="btn ghost" data-action="rehearsal-start" data-value="choose" ${ready?'':'disabled'}>Choisir un autre jeu à répéter</button>
     ${changingEvening?`<p role="status" data-rehearsal-progress>Connexion de ${rehearsalSize} figurants…</p>`:''}
    </section>`:
   rehearsal.port?`<div class="host-actions">${homeCard('solo-open','play','Je joue seul','Avec ou sans adversaires virtuels')}
    ${homeCard('practice-open','plus','Je répète mon animation','Régie complète · figurants et téléphones')}</div>`:''}
   <div class="host-secondary">
    ${homeCard('music-hub','music','Déclic Music Studio','Bibliothèque, imports et analyses',{disabled:changingEvening})}
    <a class="host-card alpine-lab" href="/laboratoire.html"><span class="host-card-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 20 9 6l4 8 3-6 6 12ZM6 12l3 2 3-2M9 6V2h6l-2 2 2 2Z"/></svg></span><span><strong>Laboratoire</strong><small>Les huit plateaux · Démos</small></span><span class="host-card-arrow">${homeIcon('arrow')}</span></a>
    ${homeCard('settings','gear','Paramètres et outils','Motion Studio et réglages',{disabled:changingEvening})}
   </div>
  </main>
  <footer class="host-join">
   <span>Vous êtes participant ? <a class="host-link" href="/join">Rejoindre une soirée ${homeIcon('arrow')}</a></span>
  </footer>
 </div>`;
})(...args);
}

export function musicHubMarkup(context,...args){
 const {}=context;
 return (function musicHubMarkup(){
 const spaces=[['library','Ma bibliothèque','Titres, artistes, albums, œuvres et fiches musicales.'],['playlists','Mes playlists','Parcourir les sélections et préparer celles des jeux.'],['live','Live & Concerts','Préparer les concerts et versions live.'],['discover','Ajouter des titres','Rechercher sur Deezer et compléter les fiches existantes.'],['review','À vérifier','Ouvrir les listes réelles de corrections et de ressources manquantes.'],['karaoke','Paroles & Karaoké','Préparer les paroles synchronisées de vos MP3.'],['games','Mes jeux','Consulter les huit jeux musicaux et leur préparation.'],['automation','Automatisation','Suivre les traitements, planifier et accéder aux outils avancés.']];
 const stats=[['references','Références actives','library'],['local','MP3 locaux','automation'],['verified','Extraits vérifiés auparavant','artwork'],['missingArtwork','Pochettes manquantes','review'],['years','Années à examiner','review'],['duplicates','Doublons à examiner','review']];
 return '<button class="btn ghost" data-action="music-hub-back">← Retour</button><span class="eyebrow">DÉCLIC PARTY · PRÉPARATION MUSICALE</span><h1>Music Studio</h1><p>Votre bibliothèque, vos playlists et les outils de préparation réunis au même endroit.</p><div class="music-dashboard-grid" data-music-dashboard role="group" aria-label="État réel de la bibliothèque">'+stats.map(([id,label,target])=>'<button type="button" class="music-dashboard-stat" data-action="music-section" data-value="'+target+'"><strong data-music-stat="'+id+'">—</strong><span>'+label+' · ouvrir</span></button>').join('')+'</div><div class="music-hub-grid">'+spaces.map(([id,title,detail])=>'<button type="button" class="music-hub-card" data-action="music-section" data-value="'+id+'"><strong>'+title+'</strong><span>'+detail+'</span><span aria-hidden="true">Ouvrir →</span></button>').join('')+'</div><p class="mini" data-music-hub-summary role="status">Lecture de l’inventaire réel…</p>';
})(...args);
}

export function musicWorkspaceMarkup(context,...args){
 const {MUSIC_GAMES,esc}=context;
 return (function musicWorkspaceMarkup(workspace){
 const back='<button class="btn ghost" data-action="music-workspace-back">← Retour à Music Studio</button>';
 if(workspace==='games'){
  return back+'<span class="eyebrow">ESPACE DE PRÉPARATION</span><h1>Mes jeux</h1><p>Les jeux actifs de Déclic Party partagent la bibliothèque musicale. Aucun score de préparation n’est affiché : les liens précis entre chaque jeu, ses ressources et ses anomalies ne sont pas encore calculés par les données disponibles.</p><div class="music-game-grid">'+MUSIC_GAMES.map(([id,name,description])=>'<article class="music-game-card"><strong>'+esc(name)+'</strong><p>'+esc(description)+'</p><small>État détaillé des ressources : à établir depuis des critères réels.</small></article>').join('')+'</div><button class="btn primary" data-action="music-section" data-value="playlists">Parcourir les playlists</button>';
 }
 const tools=[['automation-assistant','Assistant musical automatique','File persistante, planification et rapports de vérification.'],['analysis','Analyse des MP3','Indexation, analyse et transfert de résultats depuis un ordinateur déporté.'],['import','Importer une playlist Deezer','Examiner puis confirmer l’import et la synchronisation d’une playlist.'],['artwork','Pochettes et extraits','Rechercher ou vérifier les ressources déjà prises en charge.'],['posters','Affiches des œuvres','Ouvrir l’outil existant de gestion des affiches.'],['classification','Classification musicale','Utiliser le transfert de classification existant.'],['selection','Sélection Deezer pour jouer','Préparer une sélection sans l’importer dans la bibliothèque.']];
 return back+'<span class="eyebrow">OUTILS TECHNIQUES</span><h1>Automatisation</h1><p>Les traitements existants sont regroupés ici pour garder les espaces musicaux simples.</p><div class="music-hub-grid">'+tools.map(([id,title,detail])=>'<button type="button" class="music-hub-card" data-action="music-section" data-value="'+id+'"><strong>'+title+'</strong><span>'+detail+'</span><span aria-hidden="true">Ouvrir →</span></button>').join('')+'</div>';
})(...args);
}

export function settingsScreen(context,...args){
 const {arrivalSoundButton,audioOutputButton,desk,showQuality}=context;
 return (function settingsScreen(){
 return `<main class="library"><h1>Paramètres et outils</h1>
  <div class="host-secondary">
   <a class="btn ghost" href="/motion-studio/" target="_blank" rel="noopener">Motion Studio · Animations et décors ↗</a><a class="btn ghost" href="/tyrolien-3d.html" target="_blank" rel="noopener">Tyrolien · Essai 3D Three.js ↗</a>
  </div>
  <h2>Audio et animations</h2>
  <label class="field-label">Qualité graphique TV<select data-show-quality>${[['spectacular','Spectaculaire · GPU 1080p'],['standard','Standard · GPU 720p'],['light','Légère · Canvas 2D']].map(([id,name])=>`<option value="${id}" ${showQuality===id?'selected':''}>${name}</option>`).join('')}</select></label><p class="mini">Calcul graphique dans le navigateur de la TV, indépendant du serveur. Secours Canvas 2D automatique.</p>
  ${audioOutputButton()}${arrivalSoundButton()}<button class="btn ghost" data-action="sound" aria-pressed="${!desk.muted}">${desk.muted?'♪ Jingles coupés':'♫ Jingles actifs'}</button>
  <button class="btn ghost" data-action="cartoucheur-open">Cartoucheur</button>
 </main>`;
})(...args);
}

export function setupGameRules(context,...args){
 const {MUSIC_GAMES,config,esc,gameExample,gameRuleSummary,setupStartConditions}=context;
 return (function setupGameRules(){
 const description=MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[2];
 return `<p>${esc(description)}</p><p>${esc(gameRuleSummary(config.musicGame))}</p><p><strong>Exemple :</strong> ${esc(gameExample(config.musicGame).replace(/^Exemple : /,''))}</p>${setupStartConditions()}`;
})(...args);
}

export function setupScreen(context,...args){
 const {MUSIC_GAMES,advancedOpen,answerSetup,auth,automaticChoicesAvailable,avatarBadge,battlePreparationStatus,blindModeLabel,blindPreparationStatus,busy,catalogMessage,ceremony,choiceButtons,cinemaPreparationStatus,config,esc,eveningSettings,fixedGameMusic,game,generalSelectionSettings,inputSettings,invitationMarkup,invitationsOpen,launchError,musicGameSettings,musicGames,participationSetup,playlistIndex,playlistSetup,previousTeamGames,questionSetup,room,rouletteMarkup,selectedPlaylists,setupAdvanced,setupGameRules,setupStartConditions,setupStep,sharedTeamsSelected,showAnimations,teamAdmin,verifiedPlaylists,vinylPreparationStatus,wheel}=context;
 return (function setupScreen(){
 const invite=room&&auth?.type==='host'&&config.mode==='phone';
 const fixedMusic=fixedGameMusic();
 const battle=config.musicGame==='coversQuiz';
 const steps=battle?[['game','01 · Jeu'],['cast','02 · Départ']]:[['game','01 · Jeu'],['music','02 · Musique'],['cast','03 · Départ']];
 return `<main class="game-setup" id="multiplayer" data-step="${setupStep}">
 <ol class="desk-steps" aria-label="Préparation du jeu">
  ${steps.map(([step,label])=>
   `<li ${step===setupStep||step==='game'&&setupStep==='rules'?'aria-current="step"':''}><button type="button" class="setup-step-link" data-action="setup-step" data-value="${step}" ${step!=='game'&&!config.musicGame?'disabled':''}>${label}</button></li>`).join('')}
 </ol>
 <details class="qcard" id="setup-invitations" ${invitationsOpen?'open':''}><summary>Paramètres de la soirée${invite?' et invitations':''}</summary>
 <button class="btn ghost" data-action="toggle-show" aria-pressed="${showAnimations}">${showAnimations?'Animations actives':'Animations coupées'}</button>
 ${eveningSettings()}${generalSelectionSettings()}${invite?`<div class="divider"></div>${invitationMarkup()}<div class="row"><button class="btn ghost" data-action="copy-link">Copier le lien</button><button class="btn ghost" data-action="screen">Écran public</button></div><p class="mini">${game?.teams?.length||game?.tyrolien?.participants?.length||0} participant(s)</p>`:''}
 </details>
 ${setupStep==='game'?musicGames():''}
 ${setupStep==='rules'?`<section class="qcard show-rules"><h2 data-setup-heading tabindex="-1">Mode et règles · ${esc(MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[1]||'Blind test')}</h2>
 <details class="settings-details gs-explain"><summary>Règles et exemple</summary>${setupGameRules()}</details>
 ${fixedMusic?musicGameSettings():''}
 ${config.musicGame==='blind'?`<p>${blindModeLabel(config.mode,config.input)}</p>${config.mode==='phone'?inputSettings():''}`:''}
 ${questionSetup()}
 ${participationSetup()}
 ${answerSetup()}
 ${config.musicGame==='blind'&&config.mode==='phone'&&config.input==='qcm'?'<p>Pour chercher le titre et l’artiste ensemble, choisissez les réponses écrites ou le buzzer.</p>':''}
 <details class="settings-details auto-choice"><summary>Conduite automatique de la partie</summary>
 ${automaticChoicesAvailable()?`<label><input type="checkbox" data-setting="autoHost" ${config.settings.autoHost?'checked':''}> Enchaînement automatique · réponses masquées</label><p class="help">Après le lancement, les manches s’enchaînent. Les réponses restent masquées sur l’écran animateur. Rejoins la soirée avec ton téléphone.</p>`:'<p class="help">Ce mode nécessite un jeu compatible sur téléphone, avec réponses écrites ou QCM.</p>'}
 </details>
 ${config.musicGame==='tyrolien'?`<div class="two-fields"><label>Paliers<select data-config="mountainLevels">${[5,6,7,8,9].map(n=>`<option value="${n}" ${n===Math.max(5,Math.min(9,Number(config.mountainLevels)||6))?'selected':''}>${n} paliers</option>`).join('')}</select></label><label>Attaques<select data-config="mountainAttacks"><option value="on">Activées</option><option value="off" ${config.mountainAttacks==='off'?'selected':''}>Désactivées</option></select></label></div>`:''}
 <details class="settings-details" id="advanced-setup" ${advancedOpen?'open':''}><summary>Réglages avancés</summary>${setupAdvanced(fixedMusic)}</details>
 <button class="btn primary gs-continue" data-action="setup-step" data-value="${battle?'cast':'music'}">${battle?'Vérifier la partie':'Choisir la musique'} →</button></section>`:''}
 ${setupStep==='music'?`<section class="setup-music gs-music">
 
 <h2 data-setup-heading tabindex="-1">On écoute quoi ?</h2><button class="btn ghost gs-adjust" data-action="setup-step" data-value="rules">Modifier le jeu et ses règles</button>
 ${config.musicGame==='tyrolien'?choiceButtons('Source musicale','source',[['catalog','Playlists'],['demo','Découverte musicale']],config.source):''}
 ${config.musicGame==='tyrolien'&&config.source==='demo'?'<p>Mélodies de découverte de Déclic Party.</p>':playlistSetup()}
 <div class="row setup-launch-actions"><button class="btn primary" data-action="setup-step" data-value="cast">${sharedTeamsSelected()?'Former les équipes →':'Vérifier la partie →'}</button></div>${launchError?`<p role="alert">${esc(launchError)}</p>`:''}</section>`:''}
 ${setupStep==='cast'?`<section class="qcard setup-launch">
 <h2 data-setup-heading tabindex="-1">Prêt à jouer ?</h2>
 <div class="gs-review">
 <button class="btn ghost" data-action="setup-step" data-value="rules"><small>Jeu et format · modifier</small>${esc(MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[1]||'Jeu')} · ${sharedTeamsSelected()?'En équipes':config.mode==='usb'?'Buzzers USB':config.participation==='shared-device'?'Un téléphone par équipe':'Individuel'}</button>
 ${battle?'<p>Duos original et reprise · sélection automatique</p>':`<button class="btn ghost" data-action="setup-step" data-value="music"><small>Musique · modifier</small>${esc(selectedPlaylists.map(id=>playlistIndex().get(id)?.name||verifiedPlaylists[id]?.name||id).join(' + ')||(config.source==='demo'?'Découverte musicale':fixedMusic?'Sélection du jeu':'Ambiances par défaut'))}</button>`}
 </div><h3>Participants</h3>
 <div class="row show-cast">${(config.mode==='phone'?game?.teams||[]:config.teams).map(team=>`<span>${avatarBadge(team)} ${esc(team.name)}</span>`).join('')||'<p>En attente des joueurs.</p>'}</div>
 ${config.mode==='phone'&&sharedTeamsSelected()?teamAdmin()+previousTeamGames():''}
 ${game?.phase==='finished'?`<button class="textbtn" data-action="ceremony">${ceremony?'Fermer le podium de la soirée':'Afficher le podium de la soirée'}</button>`:''}
 ${battlePreparationStatus()}${cinemaPreparationStatus()}${blindPreparationStatus()}${config.musicGame==='covers'?vinylPreparationStatus():catalogMessage?`<p role="status">${esc(catalogMessage)}</p>`:''}
 <p class="mini">${esc(MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[1]||'Jeu à choisir')} · ${esc(selectedPlaylists.map(id=>playlistIndex().get(id)?.name||verifiedPlaylists[id]?.name).filter(Boolean).join(', ')||(fixedMusic?'Sélection du jeu':'Ambiances par défaut'))}</p>
 ${setupStartConditions()}
 ${launchError?`<p role="alert">${esc(launchError)}</p>`:''}
 <div class="gs-start"><button class="btn ghost" data-action="gs-add">＋ Programme</button><button class="btn primary full" data-action="launch" ${busy?'disabled':''}>${busy?'Vérification des extraits…':'Préparer le jeu →'}</button></div>
 </section>`:''}${wheel?`<div class="setup-roulette-overlay">${rouletteMarkup()}</div>`:''}</main>`;
})(...args);
}

export function generalSelectionSettings(context,...args){
 const {explicitPreference,seconds,wheelPrefs,wheelSettings}=context;
 return (function generalSelectionSettings(){
 return `<div class="setup-options">
 <label class="checkboxline"><input type="checkbox" data-wheel-setting="explicit" ${explicitPreference?'checked':''}> Exclure les titres explicites</label>
 <label class="checkboxline"><input type="checkbox" data-wheel-filter="avoidSongs" ${wheelPrefs.avoidSongs?'checked':''}> Éviter les chansons déjà entendues</label>
 <label class="field-label">Durée du vote (secondes)<input type="number" min="5" max="60" value="${Number(wheelSettings.seconds)||15}" data-wheel-setting="seconds"></label>
 <label class="checkboxline"><input type="checkbox" data-wheel-setting="animation" ${wheelSettings.animation?'checked':''}> Animer les roulettes</label></div>`;
})(...args);
}

export function selectionControls(context,...args){
 const {MUSIC_GAMES,availableGame,config,esc,game,preferredModes,selectionModes,wheelGameSelection,wheelSettings}=context;
 return (function selectionControls(kind){
 const players=config.mode==='usb'?config.teams:game?.roulettePlayers||[];
 return `<div class="selection-controls qcard">
 <div class="row">${selectionModes.map(([id,name])=>`<button class="btn ghost" data-action="selection-mode" data-kind="${kind}" data-value="${id}" aria-pressed="${preferredModes[kind]===id}">${name}</button>`).join('')}
 ${preferredModes[kind]!=='manual'?`<button class="btn primary" data-action="roulette-${kind}" data-value="${preferredModes[kind]}">Lancer le choix du jeu</button>`:''}</div>
 ${kind==='game'?`<details><summary>Choix du tirage ou du vote</summary>
 <p class="mini">Sans sélection, tous les jeux compatibles participent.</p><div class="setup-options">
 ${MUSIC_GAMES.filter(([id])=>availableGame(id)).map(([id,name])=>`<label class="checkboxline"><input type="checkbox" data-wheel-game="${id}" ${wheelGameSelection.includes(id)?'checked':''}> ${name}</label>`).join('')}</div></details>`:'<p class="mini">Coche les playlists pour limiter la sélection.</p>'}
 <details><summary>Préférences de ce choix</summary>
 <label class="field-label">Qui arrête la roue ?<select data-wheel-setting="player">
 <option value="">Un joueur au hasard</option><option value="host" ${wheelSettings.player==='host'?'selected':''}>L’animateur</option>
 ${players.map(({id,name})=>`<option value="${esc(id)}" ${wheelSettings.player===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>
 </details></div>`;
})(...args);
}

export function categoryPlaylists(context,...args){
 const {favoritePlaylists,playlistCategory,playlistGroups,playlistIndex,recentPlaylists}=context;
 return (function categoryPlaylists(){
 const entries=playlistIndex();
 if(playlistCategory==='favorites')return favoritePlaylists.map(id=>entries.get(id)).filter(Boolean);
 if(playlistCategory==='recent')return recentPlaylists.map(id=>entries.get(id)).filter(Boolean);
 return playlistGroups?.find(group=>group.id===playlistCategory)?.playlists||[];
})(...args);
}

export function vinylPreparationStatus(context,...args){
 const {busy,catalogMessage,config,esc,vinylPreparation,vinylSelectionKey}=context;
 return (function vinylPreparationStatus(){
 if(config.musicGame!=='covers')return '';
 const prepared=vinylPreparation?.key===vinylSelectionKey()?vinylPreparation.questions.length:0;
 return `<div class="vinyl-preparation"><p role="status">${prepared?`${prepared} extraits jouables · 4 pochettes vérifiées par manche`:busy?'Vérification des extraits et des pochettes…':esc(catalogMessage)||'Vérifiez les extraits et les pochettes de cette sélection.'}</p>
 <button class="btn ghost" data-action="vinyl-check" ${busy?'disabled':''}>Vérifier la sélection</button></div>`;
})(...args);
}

export function blindPreparationStatus(context,...args){
 const {blindKey,blindPreparation,busy,config}=context;
 return (function blindPreparationStatus(){
 if(config.musicGame!=='blind')return '';
 const count=blindPreparation?.key===blindKey()?blindPreparation.questions.length:null;
 return `<div class="blind-preparation"><p role="status">${busy?'Vérification des extraits…':count===null?'Vérifiez les extraits de la sélection.':`${count} / ${config.count} extraits jouables`}</p><button class="btn ghost" data-action="blind-check" ${busy?'disabled':''}>Vérifier les extraits</button></div>`;
})(...args);
}

export function cinemaPreparationStatus(context,...args){
 const {busy,catalogMessage,cinemaKey,cinemaPreparation,config,esc}=context;
 return (function cinemaPreparationStatus(){
 if(config.musicGame!=='soundtrack')return '';
 const count=cinemaPreparation?.key===cinemaKey()?cinemaPreparation.questions.length:null;
 return `<div class="cinema-preparation"><p role="status">${busy?'Vérification des œuvres…':count===null?esc(catalogMessage)||'Vérifiez les œuvres de la sélection.':`${count} / ${config.count} œuvres distinctes avec extrait vérifié`}</p><button class="btn ghost" data-action="cinema-check" ${busy?'disabled':''}>Vérifier les œuvres</button></div>`;
})(...args);
}

export function battlePreparationStatus(context,...args){
 const {battleKey,battlePreparation,busy,catalogMessage,config,esc,setupStep}=context;
 return (function battlePreparationStatus(){
 if(config.musicGame!=='coversQuiz')return '';
 const prepared=battlePreparation?.key===battleKey()?battlePreparation.questions.length:null;
 const shortage=prepared!==null&&prepared<config.count;
 return `<div class="battle-preparation"><p role="status">${busy?'Vérification des duos…':prepared!==null?`${prepared} / ${config.count} duos avec les deux extraits vérifiés`:esc(catalogMessage)||'Vérifiez les duos dans le sens choisi.'}</p><div class="row">
 <button class="btn ghost" data-action="battle-check" ${busy?'disabled':''}>Vérifier les duos</button>
 ${shortage&&!busy?`${prepared>0?`<button class="btn primary" data-action="battle-play-verified">Jouer avec ${prepared===1?'le duo vérifié':`les ${prepared} duos vérifiés`}</button>`:''}
 <p>Vérifiez les deux versions dans Music Studio ou réduisez le nombre de manches.</p>`:''}</div></div>`;
})(...args);
}

export function playlistSetup(context,...args){
 const {battlePreparationStatus,blindPreparationStatus,catalogMessage,catalogPool,cinemaPreparationStatus,config,esc,playlistCategory,playlistGroups,playlistIndex,playlistResults,playlistSearch,preferredModes,selectedPlaylists,selectionModes,verifiedPlaylists,vinylPreparationStatus}=context;
 return (function playlistSetup(){
 const mode=preferredModes.playlist;
 const emptySelection={
  manual:config.catalogFrom==='explorer'&&catalogPool.tracks.length
   ?'La sélection importée sera utilisée.' : 'Les ambiances par défaut seront utilisées.',
  automatic:'Le jukebox tire directement une playlist compatible parmi toute la bibliothèque.',
  participatory:'Le joueur désigné arrête le jukebox pour choisir une playlist compatible.',
  vote:'Les participants votent pour une catégorie, puis pour une playlist compatible.'
 }[mode];
 const entries=playlistIndex();
 const chosen=selectedPlaylists.map(id=>({id,name:id==='mix'?'Toutes les musiques':entries.get(id)?.name||verifiedPlaylists[id]?.name||id}));
 const categories=[...(playlistGroups||[]).filter(group=>config.musicGame!=='timeline'||group.id!=='decades'),{id:'favorites',name:'Favoris',icon:'★'},{id:'recent',name:'Récentes',icon:'◷'}];
 return `<div class="row playlist-modes">${selectionModes.map(([id,name])=>`<button class="btn ghost" data-action="selection-mode" data-kind="playlist" data-value="${id}" aria-pressed="${preferredModes.playlist===id}">${name}</button>`).join('')}
 ${preferredModes.playlist!=='manual'?`<button class="btn primary" data-action="roulette-playlist" data-value="${preferredModes.playlist}">Lancer le choix musical</button>`:''}
 ${!chosen.length&&['automatic','participatory'].includes(mode)?`<button class="btn ghost" data-action="roulette-playlist-category" data-value="${mode}">Tirer par catégorie</button>`:''}</div>
 <div class="playlist-selected"><div class="row playlist-selected-header"><strong>Playlists sélectionnées · ${chosen.length}</strong>
 ${chosen.length>1&&mode==='manual'?`<div class="row gs-combine"><button class="btn ghost" data-action="gs-combine" data-value="mix" aria-pressed="${config.combine==='mix'}">Mélanger</button><button class="btn ghost" data-action="gs-combine" data-value="cross" aria-pressed="${config.combine!=='mix'}">Croiser</button></div><small>${config.combine==='mix'?'Tous les titres, sans doublons.':'Intersection entre catégories, union dans chaque catégorie.'}</small>`:''}
 ${chosen.length?'<button class="textbtn" data-action="playlist-clear">Tout retirer</button>':''}</div>
 <div class="row">${chosen.map(({id,name})=>`<button class="playlist-chip" data-action="playlist-toggle" data-value="${esc(id)}" aria-label="Retirer ${esc(name)}"><span>${esc(name)}</span><span aria-hidden="true">×</span></button>`).join('')||`<p class="mini">${emptySelection}</p>`}</div></div>
 <button class="btn ghost" data-action="playlist-filters">Créer une playlist par filtres</button>
 <label class="field-label">Rechercher une playlist<input id="setup-playlist-search" type="search" value="${esc(playlistSearch)}"></label>
 <div class="playlist-tabs" aria-label="Catégories musicales">${categories.map(({id,name,icon})=>`<button class="btn ghost" data-action="playlist-category" data-value="${id}" aria-pressed="${id===playlistCategory&&!playlistSearch}"><span aria-hidden="true">${esc(icon)}</span><span>${esc(name)}</span></button>`).join('')}</div>
 <button class="textbtn" data-action="playlist-open" data-value="mix">Consulter toutes les musiques</button>
 ${vinylPreparationStatus()}${battlePreparationStatus()}${cinemaPreparationStatus()}${blindPreparationStatus()}${config.musicGame==='blind'&&catalogMessage?`<p role="status">${esc(catalogMessage)}</p>`:''}<div id="setup-playlist-results">${playlistResults()}</div>`;
})(...args);
}

export function playlistTile(context,...args){
 const {config,esc,favoritePlaylists,playlistShowTheme,requiredPlaylistSize,selectedPlaylists,verifiedPlaylists}=context;
 return (function playlistTile(item){
 const pressed=selectedPlaylists.includes(item.id), favorite=favoritePlaylists.includes(item.id);
 const minimum=requiredPlaylistSize(config);
 const artworkCount=config.musicGame==='covers'?verifiedPlaylists[item.id]?.tracks.filter(t=>t.artwork&&t.preview).length:0;
 const short=item.references<minimum;
 return `<div class="playlist-choice" data-cover-theme="${playlistShowTheme([item.id])}"><button class="theme-card playlist-tile ${pressed?'active':''}" data-action="playlist-toggle" data-value="${esc(item.id)}" aria-pressed="${pressed}">
 <span class="gs-sleeve gs-art-${Array.from(item.id).reduce((n,c)=>(n+c.charCodeAt(0))%8,0)}" aria-hidden="true">${esc(item.name.match(/(?:19|20)\d{2}/)?.[0]||item.icon)}</span><strong>${esc(item.name)}</strong>
 <small>${item.references} titres au catalogue${short?` · ${minimum} requis pour le tirage`:''}</small></button>
 <button class="btn ghost playlist-add" data-action="playlist-open" data-value="${esc(item.id)}" aria-label="Consulter ${esc(item.name)}">Consulter</button>
 ${verifiedPlaylists[item.id]?.tracks.length?`<small>${verifiedPlaylists[item.id].tracks.length} extraits vérifiés précédemment</small>`:''}
 ${artworkCount?`<small>${artworkCount} avec pochette en mémoire · contrôle au départ</small>`:''}
 <button class="iconbtn playlist-star"  data-action="playlist-favorite" data-value="${esc(item.id)}" aria-label="Favori · ${esc(item.name)}" aria-pressed="${favorite}">${favorite?'★':'☆'}</button></div>`;
})(...args);
}

export function playlistResults(context,...args){
 const {categoryPlaylists,config,isChronologyPlaylist,playlistCategory,playlistGroups,playlistLetter,playlistPage,playlistSearch,playlistTile,requiredPlaylistSize,selectedPlaylists}=context;
 return (function playlistResults(){
 if(!playlistGroups)return '<p>Chargement des playlists…</p>';
 if(!playlistGroups.length)return '<button class="btn ghost" data-action="playlist-reload">Réessayer de charger les playlists</button>';
 const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const words=normalize(playlistSearch).split(' ').filter(Boolean);
 const letter=item=>normalize(item.name).charAt(0).toUpperCase();
 const alphabetical=!words.length&&playlistCategory==='artists';
 const items=words.length?playlistGroups.flatMap(group=>group.playlists.filter(item=>
  words.every(word=>normalize([group.name,item.name,item.id].join(' ')).includes(word)))):categoryPlaylists();
 const letters=alphabetical?[...new Set(items.map(letter))].sort():[];
 const required=config.musicGame==='tyrolien'?1:requiredPlaylistSize(config);
 const browsingCatalogue=alphabetical||words.length>0;
 const matches=(alphabetical&&playlistLetter?items.filter(item=>letter(item)===playlistLetter):items)
  .filter(item=>config.musicGame!=='timeline'||!isChronologyPlaylist(item.id))
  .filter(item=>item.references==null||item.references>=required||browsingCatalogue&&item.references>0||selectedPlaylists.includes(item.id));
 if(alphabetical)matches.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 const size=36;
 const page=Math.min(playlistPage,Math.max(0,Math.ceil(matches.length/size)-1));
 return `${letters.length?`<div class="playlist-tabs" aria-label="Filtrer les artistes par initiale">${['',...letters].map(value=>`<button class="btn ghost" data-action="playlist-letter" data-value="${value}" aria-pressed="${value===playlistLetter}">${value||'Tous'}</button>`).join('')}</div>`:''}
 ${matches.length?`<div class="playlist-quick">${matches.slice(page*size,(page+1)*size).map(playlistTile).join('')}</div>`:'<p>Aucune playlist trouvée.</p>'}
 ${matches.length>size?`<div class="row"><button class="textbtn" data-action="playlist-page" data-value="-1" ${page===0?'disabled':''}>Précédent</button><span>${page+1} / ${Math.ceil(matches.length/size)}</span><button class="textbtn" data-action="playlist-page" data-value="1" ${(page+1)*size>=matches.length?'disabled':''}>Suivant</button></div>`:''}`;
})(...args);
}

export function questionSetup(context,...args){
 const {SPECIAL_TRACKS,config,custom,customQuestionCount,quickQuestionCounts}=context;
 return (function questionSetup(){
 if(config.musicGame==='survival')return '<p>La partie se joue par élimination. Les extraits sont une réserve. Réglez les vies de départ dans les réglages avancés.</p>';
 if(['bingo','tyrolien'].includes(config.musicGame))return config.musicGame==='bingo'?'<p>40 extraits · grille personnelle 4 × 4</p>':'';
 const timeline=config.musicGame==='timeline', key=timeline?'timelineCount':'count';
 const count=Number(config[key])||5;
 const max=timeline?SPECIAL_TRACKS.timeline.length-1:100;
 const custom=customQuestionCount||!quickQuestionCounts.includes(count);
 return `<h3>Combien de questions ?</h3><div class="question-picks">${quickQuestionCounts.filter(n=>n<=max).map(n=>`<button class="btn ghost" data-action="question-count" data-value="${n}" aria-pressed="${!custom&&n===count}">${n}</button>`).join('')}
 <button class="btn ghost" data-action="question-count" data-value="custom" aria-pressed="${custom}">Personnalisé</button></div>
 ${custom?`<label class="field-label">Nombre de questions<input type="number" min="5" max="${max}" value="${count}" data-config="${key}"></label>`:''}`;
})(...args);
}

export function setupAdvanced(context,...args){
 const {config,gameRules,inputSettings}=context;
 return (function setupAdvanced(fixedMusic){
 const flexible=!config.musicGame||['blind','tyrolien'].includes(config.musicGame);
 return `${!fixedMusic?`<button class="textbtn" data-action="v2-catalog">Recherche et import musical</button>`:''}
 ${config.musicGame==='soundtrack'?`<label class="field-label">Propositions<select data-config="soundtrackChoices">${[2,3,4,5].map(n=>`<option value="${n}" ${n===Number(config.soundtrackChoices||4)?'selected':''}>${n}</option>`).join('')}</select></label>`:''}
 ${flexible&&config.mode==='phone'&&config.musicGame!=='blind'?inputSettings():''}${gameRules(flexible,fixedMusic)}`;
})(...args);
}

export function choiceButtons(context,...args){
 const {}=context;
 return (function choiceButtons(label,key,choices,value){
 return `<fieldset class="setup-choices"><legend>${label}</legend><div class="row">${choices.map(([id,name])=>`<button class="btn ghost" data-action="setup-choice" data-key="${key}" data-value="${id}" aria-pressed="${String(value)===String(id)}">${name}</button>`).join('')}</div></fieldset>`;
})(...args);
}

export function participationSetup(context,...args){
 const {choiceButtons,config,sharedTeamsSelected,supportsRandomTeams}=context;
 return (function participationSetup(){
 if(config.musicGame==='tyrolien')return choiceButtons('Participants','participation',[['individual','Individuel · 2 à 6 joueurs'],['team','En équipes · 2 à 6 équipes']],config.participation==='individual'?'individual':'team');
 if(config.musicGame==='survival')return '<p>En individuel</p>';
 if(config.musicGame==='chain')return '<p>QCM sur téléphone · trois joueurs et quatre extraits minimum.</p>';
 if(config.musicGame==='bingo')return '<p>En individuel · une grille par téléphone</p>';
 if(config.musicGame==='timeline')return '<p>Un téléphone par joueur · frise collective ou individuelle selon le mode choisi.</p>';
 if(config.mode==='usb')return '<p>En équipes · buzzers USB</p>';
 const supported=supportsRandomTeams();
 const choices=[['individual','Individuel'],['team','En équipes']];
 if(supported)choices.push(['shared-device','Un téléphone par équipe']);
 const selected=config.participation==='random'?'team':config.participation||'individual';
 return choiceButtons('Participants','participation',choices,selected)+
 (sharedTeamsSelected()?'<p class="mini">Un téléphone par joueur.</p>':selected==='team'||selected==='shared-device'?'<p class="mini">Un téléphone par équipe.</p>':'');
})(...args);
}

export function answerSetup(context,...args){
 const {choiceButtons,config}=context;
 return (function answerSetup(){
 if(config.musicGame==='tyrolien'&&config.source==='demo')return '';
 const blind=!config.musicGame||['blind','tyrolien'].includes(config.musicGame);
 if(!blind&&!['bingo','survival'].includes(config.musicGame))return '';
 const options=[['title','Le titre'],['artist','L’artiste'],...(blind&&(config.musicGame!=='blind'||config.mode==='usb'||config.input!=='qcm')?[['both','Les deux']]:[])];
 return choiceButtons('Que faut-il retrouver ?','challenge',options,config.challenge);
})(...args);
}

export function musicGameSettings(context,...args){
 const {choiceButtons,config}=context;
 return (function musicGameSettings(){
 if(config.musicGame==='timeline')return choiceButtons('Type de frise','timelineMode',[['collective','Collective'],['individual','Individuelle']],config.timelineMode||'collective');
 if(config.musicGame==='soundtrack')return choiceButtons('Extraits','soundtrackCategory',[['soundtrack','Films et séries'],['tvThemes','Génériques TV'],['allSoundtracks','Les deux']],config.soundtrackCategory||'soundtrack');
 if(config.musicGame==='coversQuiz')return choiceButtons('Version diffusée','coversDirection',[['cover','La reprise'],['original','L’original'],['mixed','Mélangé']],config.coversDirection||'cover');
 return '';
})(...args);
}

export function eveningSettings(context,...args){
 const {colors,config,esc,icons}=context;
 return (function eveningSettings(){return `<div class="segmented"><button data-action="mode" data-value="usb" class="${config.mode==='usb'?'active':''}">◉ Buzzers USB</button><button data-action="mode" data-value="phone" class="${config.mode==='phone'?'active':''}">▯ Téléphones</button></div><p class="help">${config.mode==='usb'?'Les équipes buzzent. Vous validez leurs réponses.':'Les participants rejoignent la soirée avec un code.'}</p>${config.mode==='phone'?'':`<span class="field-label">Les équipes · touches personnalisables</span>${config.teams.map((t,i)=>`<div class="teamrow"><span class="avatar" style="--team:${colors[i]}">${icons[i]}</span><input aria-label="Nom de l’équipe ${i+1}" data-team="${i}" value="${esc(t.name)}" maxlength="24"><input class="customkey" aria-label="Touche de l’équipe ${i+1}" data-key="${i}" value="${esc(t.key)}" maxlength="1"><button class="iconbtn" aria-label="Retirer l’équipe ${i+1}" data-action="remove-team" data-value="${i}" ${config.teams.length<=2?'disabled':''}>×</button></div>`).join('')}<button class="textbtn" data-action="add-team" ${config.teams.length>=10?'disabled':''}>＋ Ajouter une équipe</button>`}`;})(...args);
}

export function inputSettings(context,...args){
 const {config}=context;
 return (function inputSettings(){return `<label class="field-label" for="inputmode">Réponse sur téléphone</label><select id="inputmode">${config.musicGame==='tyrolien'?'':`<option value="buzzer" ${config.input==='buzzer'?'selected':''}>Buzzer · réponse orale</option>`}<option value="qcm" ${config.input==='qcm'?'selected':''}>QCM · 4 choix</option><option value="text" ${config.input==='text'?'selected':''}>Écrit · titre et artiste séparés</option></select>`;})(...args);
}

export function gameRules(context,...args){
 const {config,survivalLives}=context;
 return (function gameRules(flexible,fixedMusic){return `${config.musicGame==='survival'?'<label class="field-label">Vies au départ<input type="number" min="1" max="5" data-setting="survivalLives" value="'+config.settings.survivalLives+'"></label>':''}${fixedMusic||['bingo','progressive','chain'].includes(config.musicGame)?'':`<label class="field-label">Écoute<select aria-label="Écoute" data-setting="listening"><option value="continuous" ${config.settings.listening!=='progressive'?'selected':''}>Extrait continu</option><option value="progressive" ${config.settings.listening==='progressive'?'selected':''}>Progressive · 1, 2, 5 puis 10 s</option></select></label><p class="mini">En progressif : 100 %, 80 %, 60 %, 40 % des points de réponse. Pas de bonus de rapidité. Seuls les défis audio utilisent ces paliers.</p>`}${['timeline','bingo'].includes(config.musicGame)?'':`<div class="two-fields"><label>Durée<select data-config="duration">${[10,15,20,30].map(n=>`<option value="${n}" ${config.duration===n?'selected':''}>${n} s</option>`).join('')}</select></label></div>`}<label class="field-label" for="difficulty">Sélection des titres</label><select id="difficulty" data-config="difficulty"><option value="easy" ${config.difficulty==='easy'?'selected':''}>Les plus populaires</option><option value="balanced" ${config.difficulty==='balanced'?'selected':''}>Un mélange équilibré</option><option value="hard" ${config.difficulty==='hard'?'selected':''}>Des titres moins connus</option></select><label class="field-label">Difficulté des extraits MP3 analysés<select data-config="excerptDifficulty">${[['auto','Suivre la difficulté des titres'],['easy','Facile (estimée)'],['balanced','Variée'],['hard','Difficile (estimée)']].map(([id,name])=>`<option value="${id}" ${(config.excerptDifficulty||'auto')===id?'selected':''}>${name}</option>`).join('')}</select></label><details class="settings-details"><summary>⚙ Points et déroulement</summary><label class="checkboxline"><input type="checkbox" data-setting="jokers" ${config.settings.jokers?'checked':''}> Activer les jokers de ce jeu</label><div class="two-fields"><label>Points titre<input type="number" min="1" max="1000" data-setting="titlePoints" value="${config.settings.titlePoints}"></label><label>Points artiste<input type="number" min="1" max="1000" data-setting="artistPoints" value="${config.settings.artistPoints}"></label></div><label class="checkboxline"><input type="checkbox" data-setting="speed" ${config.settings.speed?'checked':''}> Bonus de rapidité · jusqu’à 50 pts</label><label class="checkboxline"><input type="checkbox" data-setting="streak" ${config.settings.streak?'checked':''}> Bonus de série · jusqu’à 50 pts</label>${config.mode==='usb'||config.input==='buzzer'?`<label class="field-label">Après une mauvaise réponse<select data-setting="rebuzz">${[['round','Bloqué pour cette question'],['none','Rebuzz immédiat'],['3','Rebuzz après 3 secondes'],['5','Rebuzz après 5 secondes'],['10','Rebuzz après 10 secondes']].map(([id,name])=>`<option value="${id}" ${config.settings.rebuzz===id?'selected':''}>${name}</option>`).join('')}</select></label><label class="field-label">Reprise de la musique<select data-setting="resume"><option value="auto" ${config.settings.resume==='auto'?'selected':''}>Automatique après validation</option><option value="manual" ${config.settings.resume==='manual'?'selected':''}>Manuelle · je garde la main</option></select></label>`:''}<label class="checkboxline"><input type="checkbox" data-setting="autoNext" ${config.settings.autoNext?'checked':''}> Passer automatiquement à la question suivante</label>${config.settings.autoNext?`<label class="field-label">Délai avant la question suivante (secondes)<input type="number" min="3" max="60" data-setting="autoNextSeconds" value="${config.settings.autoNextSeconds}"></label>`:''}</details>`;})(...args);
}

// Les indications restent dans la régie. Aucun envoi vers le plateau.
export function liveBrief({game,q,players,roundOutcome,responseElapsed,bingoProgress,seconds}){
 const active=players.filter(p=>!p.eliminated);
 const results=active.map(p=>game.answers?.[p.id]).filter(r=>r?.attempts||r?.responded);
 const counts={complete:0,partial:0,wrong:0,absent:0};
 let best=Infinity,quick=0;
 for(const r of results){
  const outcome=roundOutcome(q,r);
  counts[outcome]++;
  if(outcome!=='complete')continue;
  const time=responseElapsed(r);
  if(Number.isFinite(time)&&time>=0){best=Math.min(best,time);if(time<3000)quick++;}
 }
 const lines=[];
 const mountain=game.mountain;
 if(mountain){
  const teams=mountain.teams.filter(t=>!t.eliminated);
  const danger=teams.filter(t=>t.position===mountain.levels);
  const attack=mountain.bonuses&&teams.find(t=>t.streak===3);
  if(attack)lines.push(attack.name+' peut débloquer une attaque sur cette question !');
  if(danger.length)lines.push('À une montée de la chute · '+danger.map(t=>t.name).join(', '));
 }else if(game.settings?.survival){
  lines.push(active.length===2?'Duel final, il ne reste que deux joueurs !':active.length+' en lice');
 }else if(game.settings?.bingo){
  const near=active.filter(p=>{
   if(!p.bingo)return false;
   const {total,remaining}=bingoProgress(p.bingo);
   return total<3&&remaining===1;
  }).length;
  if(near)lines.push(near===1?'Un joueur est à une case de compléter une ligne ou une colonne !':near+' joueurs sont à une case de compléter une ligne ou une colonne !');
 }else if(game.settings?.chain){
  const risk=active.reduce((sum,p)=>sum+(p.unbanked||0),0);
  if(risk)lines.push(risk+' points à risque avant le prochain verdict !');
 }else if(!game.tyrolien){
  const [a,b]=[...(game.randomTeams?.length?game.randomTeams:active)].sort((a,b)=>b.score-a.score);
  if(a?.score>0&&Number.isFinite(b?.score)){
   const gap=a.score-b.score;
   lines.push(gap?a.name+' en tête · '+gap+' pt'+(gap>1?'s':'')+' d’avance':a.name+' et '+b.name+' à égalité en tête');
  }
 }
 const oral=game.input==='buzzer'||game.mode==='usb';
 const stats=oral?'Réponse orale':[
  counts.complete+' juste'+(counts.complete>1?'s':''),
  counts.partial&&counts.partial+' partielle'+(counts.partial>1?'s':''),
  counts.wrong+' erreur'+(counts.wrong>1?'s':''),
  best<Infinity&&'Meilleur temps '+seconds(best)
 ].filter(Boolean).join(' · ');
 const cue=game.phase==='paused'?'Petite pause, je vous annonce la reprise.':
  game.phase==='buzzed'?'On écoute la réponse !':
  game.phase==='ready'?'Préparez-vous pour le prochain extrait !':
  oral?'Qui va buzzer en premier ?':
  quick>1?quick+' bonnes réponses en moins de trois secondes !':
  q.target==='both'&&counts.partial&&!counts.complete?'Une partie de la réponse a été trouvée. Qui aura les deux ?':
  counts.complete===1?'Une seule bonne réponse pour le moment !':
  counts.complete>1?counts.complete+' bonnes réponses déjà !':
  results.length?'Personne n’a encore trouvé la réponse complète !':
  'Qui va ouvrir le bal ?';
 return {stats,cue,lines};
}

export function liveStrip(ctx){
 const {game,q,esc,targets,audio}=ctx;
 if(!q||game.hostPlayer||game.settings?.autoHost||!['ready','playing','paused','buzzed'].includes(game.phase))return '';
 const {stats,cue,lines}=liveBrief(ctx);
 const answer=q.target==='timeline'?q.year:game.input==='qcm'&&q.answer?q.answer:targets(q).map(k=>q[k]).filter(Boolean).join(' et ')||q.answer;
 const track=[q.title,q.artist,q.year].filter(Boolean).join(' · ');
 const expected=q.target==='coversQuiz'&&Number.isInteger(q.otherYear)?answer+' · '+q.otherYear:answer;
 const cover=q.artwork?'<img alt="" width="50" height="50" src="'+esc(q.artwork)+'">':'';
 const cell=(label,value,detail)=>'<div><small>'+esc(label)+'</small><strong>'+esc(value||'—')+'</strong><span>'+esc(detail||'')+'</span></div>';
 return '<section class="desk-brief" aria-label="Suivi en direct">'+cover+
  cell(track||'Question',q.prompt,'Réponse · '+(expected||'—'))+
  cell('En direct',stats,audio)+cell('Au micro',cue,lines.join(' · '))+'</section>';
}
