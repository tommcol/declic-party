// Interface joueur spécialisée; les règles restent dans engine.js.
export function view(context,...args){
 const {battleDuo,brand,cinemaReveal,esc,eveningRanking,game,jokerPanel,leaderboard,phoneScore,roundNow,scoreBreakdown,timerMarkup}=context;
 return (function battlePhone(q){
 const {phase}=game,r=game.me||{},now=roundNow(),reveal=phase==='reveal';
 const active=phase==='playing'&&now>=game.startAt&&now<game.endAt;
 const canAnswer=active&&(r.attempts||0)<(game.joker?.retry?2:1);
 return `<main class="phone-shell battle-phone"><div class="row">${brand()}${phoneScore()}</div><section class="stage"><div class="stage-content">
 <span class="eyebrow">${q.target==='soundtrack'?'Ciné Palace':'Battle Stage'}</span>${reveal&&q.target==='soundtrack'?cinemaReveal(q):`<h1>${reveal?esc(q.title):phase==='paused'?'En pause':esc(q.prompt)}</h1>`}
 ${reveal?(q.target==='soundtrack'?'':battleDuo(q)):timerMarkup()}
 ${canAnswer?`<div class="options">${q.options.map(option=>`<button class="option" data-action="answer" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`:''}
 ${r.selectedArtist?`<p role="status">Votre choix · ${esc(r.selectedArtist)}${reveal?(r.correct?' · Bonne réponse':' · Réponse incorrecte'):' · Réponse reçue'}</p>`:reveal?'<p>Sans réponse</p>':''}
 ${reveal?`<p>+${r.total||0} points</p>${scoreBreakdown(r)}`:''}
 </div></section>${jokerPanel()}${eveningRanking()}<details class="control"><summary>Classement</summary>${leaderboard()}</details></main>`;
})(...args);
}
