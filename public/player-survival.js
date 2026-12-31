// Interface joueur spécialisée; les règles restent dans engine.js.
export function view(context,...args){
 const {brand,esc,eveningRanking,game,jokerPanel,leaderboard,phoneScore,roundNow,scoreBreakdown,spectatorPointsLine,survivalLives,survivalOutcomeLabel,survivalPlayers,survivalRoundTitle,teamId,timerMarkup}=context;
 return (function survivalPhone(q){
 const phase=game.phase,me=game.teams.find(player=>player.id===teamId);
 const {active,outcomes}=survivalPlayers(),outcome=outcomes?.find(result=>result.id===teamId);
 const r=game.me||{},reveal=phase==='reveal',finished=phase==='finished';
 const now=roundNow(),canAnswer=phase==='playing'&&now>=game.startAt&&now<game.endAt&&!r.attempts;
 const playing=phase==='playing'||phase==='paused';
 const headline=finished?'Votre bilan':reveal?survivalRoundTitle(q):phase==='paused'?'En pause':phase==='playing'?q?.prompt||'À vous de jouer':phase==='ready'?'Prochain extrait':'Entrez dans l’arène';
 const successes=(game.history||[]).filter(round=>round.results?.some(row=>row.id===teamId&&row.result.correct)).length;
 const verdict=outcome?survivalOutcomeLabel(outcome):reveal&&me?.eliminated&&r.attempts?(r.correct?'Bonne réponse hors classement':'Réponse incorrecte'):
  !reveal&&r.attempts?`Réponse enregistrée${r.selectedChoice?' · '+esc(r.selectedChoice):''}.`:'';
 return `<main class="phone-shell arena-phone"><div class="row">${brand()}${phoneScore()}</div>
 <section class="stage"><div class="stage-content arena-stage"><span class="eyebrow">Dernier survivant</span><h1>${esc(headline)}</h1>
 <div class="arena-personal">${me?survivalLives(me):''}<span>${playing||reveal?'Manche '+(game.index+1)+' · ':''}${active.length} en lice · ${game.teams.length-active.length} éliminé(s)</span></div>
 ${game.joker?.shield&&!me?.eliminated?'<p>Bouclier actif</p>':''}
 ${me?.eliminated&&playing?'<p>Vous pouvez répondre hors classement.</p>':''}
 ${playing?timerMarkup():''}
 ${canAnswer?`<div class="options">${(q?.options||[]).map(option=>`<button type="button" class="option" data-action="answer" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`:''}
 ${verdict?`<p role="status">${verdict}</p>`:''}${reveal&&r.selectedChoice?`<p>Votre réponse · ${esc(r.selectedChoice)}</p>`:''}
 ${reveal&&q?`<p>${esc(me?.eliminated?survivalRoundTitle(q):q.target==='artist'?q.title:q.artist)}</p>${r.attempts?`<div class="round-points">+${r.total||0} points</div>${scoreBreakdown(r)}`:''}`:''}
 ${finished?`${spectatorPointsLine()}<p>${successes} ${successes===1?'bonne réponse':'bonnes réponses'} · ${me?.score||0} points</p>
 <p>${game.survivalWinner===teamId?'Vous êtes le dernier survivant.':me?.eliminated?'Hors course':active.length>1?'Plusieurs joueurs terminent encore en lice.':'Partie terminée'}</p>`:''}
 </div></section>${!me?.eliminated?jokerPanel():''}${eveningRanking()}
 <details class="control"><summary>Classement</summary>${leaderboard()}</details></main>`;
})(...args);
}
