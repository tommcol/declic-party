// Interface joueur spécialisée; les règles restent dans engine.js.
export function view(context,...args){
 const {brand,esc,eveningRanking,game,jokerPanel,leaderboard,phoneScore,roundNow,roundWindow,scoreBreakdown,timerMarkup,vinylGrid}=context;
 return (function vinylPhone(q){
 const phase=game.phase,r=game.me||{},reveal=phase==='reveal';
 const now=roundNow(),playing=phase==='playing'&&now>=game.startAt&&now<game.endAt;
 const canAnswer=playing&&(r.attempts||0)<(game.joker?.retry?2:1);
 const feedback=reveal?(r.correct?'Bonne réponse':r.attempts?'Réponse incorrecte':'Sans réponse'):
  r.attempts?(canAnswer?'Seconde chance : choisissez une pochette.':'Réponse reçue.'):'';
 return `<main class="phone-shell vinyl-phone"><div class="row">${brand()}${phoneScore()}</div>
 <section class="stage"><div class="stage-content vinyl-stage" data-vinyl-phase="${phase}">
 <span class="eyebrow">Vinyl Factory</span><h1>${reveal?esc(q.title||q.answer):phase==='paused'?'En pause':phase==='ready'?'Prochain extrait':esc(q.prompt)}</h1>
 ${reveal?`<p class="reveal-artist">${esc(q.artist||'')}</p>`:timerMarkup()}
 ${reveal||phase==='playing'&&roundWindow()==='open'?vinylGrid(q,phase,{selected:r.selectedCover,canAnswer}):''}
 ${feedback?`<p role="status">${feedback}${reveal?' · Pochette '+esc(q.answer):''}</p>`:''}${reveal?`<div class="round-points">+${r.total||0} points</div>${scoreBreakdown(r)}`:''}
 </div></section>${jokerPanel()}${eveningRanking()}
 <details class="control"><summary>Classement</summary>${leaderboard()}${game.history?.length?'<button class="textbtn" data-action="v2-history">Le détail des manches →</button>':''}</details></main>`;
})(...args);
}
