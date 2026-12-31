// Interface joueur spécialisée; les règles restent dans engine.js.
export function view(context,...args){
 const {bingoGrandWinner,bingoProgress,brand,countdown,currentQ,esc,eveningRanking,game,pendingBingo,phoneScore,roundNow,teamId,timerMarkup}=context;
 return (function bingoPhone(){
 const card=game.bingoCard,q=currentQ(),phase=game.phase;
 const now=roundNow();
 const countdown=phase==='playing'&&now<game.startAt;
 const closed=phase==='playing'&&now>=game.endAt;
 const sending=Boolean(pendingBingo&&pendingBingo.id===q?.id);
 const selected=game.me?.selectedSong||(sending&&pendingBingo.song);
 const modern=game.settings.bingoQcm===true;
 const canMark=!modern&&phase==='playing'&&!countdown&&!closed&&!game.me?.attempts&&!selected;
 const canAnswer=modern&&phase==='playing'&&!countdown&&!closed&&!game.me?.attempts;
 const target=game.settings.bingoTarget==='screenWork'?'work':game.settings.bingoTarget==='artist'?'artist':'title';
 const progress=card&&bingoProgress(card);
 const ownProgress=phase==='reveal'&&game.bingoProgressions?.find(p=>p.id===teamId);
 const personal=game.bingoFinal?.find(row=>row.id===teamId);
 const fastest=game.bingoFastest?.includes(teamId);
 const combo=game.teams.find(player=>player.id===teamId)?.streak>=3&&game.me?.correct;
 return `<main class="phone-shell bingo-phone ${phase==='playing'?'phone-question':''}"><div class="row">${brand()}<span class="phone-game-label">Bingo musical${card&&['playing','paused','reveal'].includes(phase)?' · Tirage '+(game.index+1)+' / '+game.total:''}</span>${phoneScore()}</div>
 <section class="stage"><div class="stage-content">${phase==='finished'?`<h1>Mon bilan Bingo</h1><p>${personal?.correct||0} bonnes réponses · ${progress?.total||0} combinaisons</p>
  <p>${game.teams.find(player=>player.id===teamId)?.score||0} points</p>
  ${bingoGrandWinner()}`:!card?'<h1>En attente du tirage</h1>':`
 <h1>${countdown?'À vos marques…':phase==='reveal'?esc(q.target==='screenWork'?q.answer:q.title):phase==='paused'?'Pause':modern?esc(q?.prompt||'Prochain extrait'):target==='artist'?'Choisis l’artiste':'Choisis le titre'}</h1>
 <p class="help" role="status">${phase==='reveal'?esc(q.artist):game.me?.attempts?'Réponse enregistrée.':sending?'Envoi en cours…':closed?'Tirage clos. Attendez la révélation.':modern?'Répondez au QCM, même si le morceau ne figure pas sur votre carton.':'Si le morceau ne figure pas sur votre grille, attendez le tirage suivant.'}</p>
 ${phase==='playing'?timerMarkup():''}
 ${canAnswer?`<div class="options bingo-qcm">${(q.options||[]).map((option,i)=>`<button class="option" data-action="answer" data-value="${esc(option)}"><span class="letter">${'ABCD'[i]}</span>${esc(option)}</button>`).join('')}</div>`:''}${modern&&game.me?.selectedChoice?`<p role="status">Votre réponse · ${esc(game.me.selectedChoice)}</p>`:''}${modern&&phase==='reveal'?`<p class="timeline-verdict ${game.me?.correct?'is-correct':'is-wrong'}">${game.me?.correct?'✓ Bonne réponse':game.me?.attempts?'✗ Mauvaise réponse':'Sans réponse'}</p>`:''}
 <p>${card.marked.length===card.card.length?'Grille complète':`Carton · ${card.marked.length} / ${card.card.length} cases`} · ${progress.rows} ligne(s) · ${progress.columns} colonne(s)</p>
 <div class="bingo-card ${card.card.length===9?'bingo-card-legacy':''}">${card.card.map(song=>{
  const active=selected===song.id;
  const marked=card.marked.includes(song.id);
  const result=phase==='reveal'&&active?(game.me?.correct?'correct':'wrong'):'';
  const status=result||(phase==='reveal'&&q.id===song.id?'revealed':marked?'marked':active?'selected':'available');
  const icon={selected:'🔒',correct:'✓',wrong:'×',revealed:'✓',marked:'✓'}[status];
  return `<button class="option bingo-${status} ${progress.cells.includes(song.id)?'bingo-complete':''}" aria-pressed="${active||marked}" data-action="bingo-mark" data-value="${esc(song.id)}" ${canMark&&!marked?'':'disabled'}>${icon?`<span aria-hidden="true">${icon}</span>`:''}<strong>${esc(song[target]||song.title)}</strong></button>`;
 }).join('')}</div>
 ${phase==='reveal'?`<p role="status">${!card.card.some(song=>song.id===q.id)?modern&&game.me?.correct?'Titre absent de votre carton · +20 pts':'Ce morceau ne figurait pas sur votre grille.':!game.me?.attempts?'Non trouvé · case cochée automatiquement':game.me.correct?'Bonne réponse ✓':'Réponse incorrecte · case cochée automatiquement'}</p><p class="round-points">+${game.me?.total||0} points</p>
 ${fastest?'<span class="bingo-honour">L’Éclair</span>':''}${combo?'<span class="bingo-honour">Combo</span>':''}`:''}
 ${ownProgress?`<p class="bingo-congrats">Bravo ! ${ownProgress.count} combinaison(s) complète(s)</p>`:''}`}</div></section>${eveningRanking()}</main>`;
})(...args);
}
