// Interface joueur spécialisée; les règles restent dans engine.js.
export function view(context,...args){
 const {brand,currentQ,esc,eveningRanking,game,jokerPanel,mountainMarkup,mountainStats,phoneScore,roundNow,timelineList,timerMarkup}=context;
 return (function timelinePhone(){
 const phase=game.phase,q=currentQ(),result=game.timelineResult;
 const now=roundNow();
 const canAnswer=phase==='playing'&&now>=game.startAt&&now<game.endAt&&!game.me?.attempts;
 const collective=game.timelineMode==='collective';
 const label=collective?'Frise collective':'Frise individuelle';
 const miss=phase==='reveal'&&game.misplacement;
 const gap=miss&&Math.abs(q.year-miss.boundary);
 const correction=miss?`Choix n° ${miss.slot+1} · ${q.year<miss.boundary?'Il fallait placer le morceau avant':'Il fallait placer le morceau après'} ${miss.boundary}, avec ${gap} an${gap>1?'s':''} d’écart.`:'';
 const feedback=game.me?.attempts
  ?(game.me.correct?'✓ Bien placé !':'✗ Placement incorrect')
  :'Sans réponse';
 return `<main class="phone-shell ${phase==='playing'?'phone-question phone-timeline':''}"><div class="row">${brand()}<span class="phone-game-label">${label}</span>${phoneScore({showPoints:phase==='finished'})}</div><section class="stage"><div class="stage-content">
 ${phase==='lobby'?'<p>Deux morceaux de la même année peuvent être placés dans les deux sens.</p>':''}
 <h1>${phase==='lobby'?'En attente de l’animateur':phase==='paused'?'Pause':phase==='reveal'?esc(q.title)+' · '+q.year:phase==='finished'?'Votre frise finale':q?.prompt||'Placez la chanson'}</h1>
 ${phase==='playing'&&game.me?.attempts?'<p role="status">Réponse enregistrée.</p>':''}
 ${phase==='reveal'?`<p>${esc(q.artist||'')}</p><p role="status" class="timeline-verdict ${game.me?.correct?'is-correct':'is-wrong'}">${feedback}</p>${correction?`<p>${esc(correction)}</p>`:''}`:''}
 ${phase==='finished'&&game.timelineReview?.length?`<ol class="timeline-review">${game.timelineReview.map(song=>`<li data-status="${song.status}"><strong>${song.status==='reference'?'◆':song.status==='correct'?'✓':'✗'} ${song.year} · ${esc(song.title)}</strong><small>${esc(song.artist||'')}${song.status==='reference'?' · Référence':''}</small></li>`).join('')}</ol>`:timelineList(game.timelineCards,canAnswer?game.timelineSlots:[])}
 ${phase==='playing'?timerMarkup():''}
 ${result?`<p>Votre place · ${result.rank}</p><p>${result.correct} bonnes réponses sur ${result.total} · ${result.total?Math.round(100*result.correct/result.total)+' %':'—'}</p>`:''}
 </div></section>${game.mountain?mountainMarkup():''}${mountainStats()}${jokerPanel()}${eveningRanking()}</main>`;
})(...args);
}
