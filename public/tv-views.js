// Interface tv : présentation isolée, état partagé dans app.js.
export function bingoTVVerdict(context,...args){
 const {bingoAnnouncement,game,recordingCreditMarkup,roundRecap,tvQcmCards,tvTrackHeader}=context;
 return (function bingoTVVerdict(q,total){
 const announcement=bingoAnnouncement();
 return `<span class="counter">${game.index+1} / ${total}</span><div class="stage-content bingo-tv-verdict"${announcement?' data-bingo-milestone':''}>
  ${tvTrackHeader(q,'Studio 54 · Le tirage','bingo-verdict-track')}
  ${announcement}
  <div class="bingo-verdict-statistics">${tvQcmCards(q,'reveal')}${roundRecap({includeBingo:false})}${recordingCreditMarkup(q)}</div>
 </div>`;
})(...args);
}

export function tvGamePodium(context,...args){
 const {avatarBadge,compareTimeline,esc,game,seconds,showVenue,sorted}=context;
 return (function tvGamePodium(){
 const timeline=game.timelineMode||game.settings?.timelineMode;
 const ranked=sorted().filter(player=>!player.eliminated).sort(timeline?compareTimeline:(a,b)=>b.score-a.score);
 let rank=0;
 const medals=ranked.flatMap((player,index)=>{
  const previous=ranked[index-1];
  if(!previous||(timeline?compareTimeline(previous,player)!==0:previous.score!==player.score))rank=index+1;
  return rank<=3?[{player,rank}]:[];
 });
 const winners=medals.filter(row=>row.rank===1);
 const rounds=game.historyCount??game.history?.length??0;
 const title=({blind:'Podium du Grand Studio',soundtrack:'Le podium du Ciné Palace',coversQuiz:'Le podium des Reprises',covers:'Le podium de Vinyl Factory',timeline:'Le podium du Chronoscope'})[game.musicGame]||'Les champions du déclic !';
 return `<div class="stage-content game-ceremony-content"><span class="eyebrow">${esc(showVenue(game))}</span><h1>${title}</h1>
 ${winners.length>1?'<p class="game-ceremony-tie">Première place ex æquo</p>':''}
 <div class="podium game-ceremony-podium" data-medal-count="${Math.min(6,medals.length)}">${medals.slice(0,6).map(({player,rank})=>`
  <div data-medal-rank="${rank}"><span class="game-medal-rank" aria-label="Place ${rank}">${rank}</span>
   <strong>${avatarBadge(player)} ${esc(player.name)}</strong><span>${player.score} points</span>
   ${timeline&&Number.isFinite(player.timelineElapsed)?`<small>${seconds(player.timelineElapsed)} · temps cumulé</small>`:''}</div>`).join('')}</div>
 ${medals.length>6?`<p>${medals.length} participants sur le podium, ex æquo compris</p>`:''}
 <p class="game-ceremony-rounds">${rounds} ${rounds===1?'manche terminée':'manches terminées'}</p></div>`;
})(...args);
}

export function tvGameProp(context,...args){
 const {BINGO_CARD_SIZE,game}=context;
 return (function tvGameProp(){
 if(game.settings?.bingo){
  const total=game.total||game.questions?.length||BINGO_CARD_SIZE;
  const completed=game.historyCount??game.history?.length??0;
  const lamps=total;
  return `<div class="bingo-live-draw"><span>Tirage ${Math.min(total,game.index+1)} / ${total}</span>
   <div class="bingo-live-lamps" style="--bingo-live-columns:${Math.min(lamps,8)}" aria-hidden="true">${Array.from({length:lamps},(_,index)=>
    `<i data-lamp="${index<completed?'played':index===game.index?'live':'waiting'}"></i>`
   ).join('')}</div></div>`;
 }
 if(game.settings?.chain){
  const {atRisk,secured}=game.audienceRound||{};
  return `<div class="chain-tv-stakes">
   <div data-chain-at-risk><span>À risque</span><strong>${Number.isFinite(atRisk)?atRisk+' pts':'—'}</strong></div>
   <div class="chain-live-links" data-tension="${atRisk>0}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
   <div data-chain-bank><span>Sécurisés sur la manche</span><strong>${Number.isFinite(secured)?secured+' pts':'—'}</strong></div>
  </div>`;
 }
 return '';
})(...args);
}

export function arenaTVLives(context,...args){
 const {game,survivalLives}=context;
 return (function arenaTVLives(player){
 const lives=player.eliminated?0:player.lives??game.settings.survivalLives??3;
 const slots=Math.max(lives,game.settings.survivalLives??3);
 return `<span class="arena-lives" aria-label="${lives?lives+(lives===1?' vie':' vies'):'Hors course'}">${Array.from({length:slots},(_,index)=>
  `<i class="arena-life-lamp" data-lit="${index<lives}" aria-hidden="true"></i>`).join('')}</span>`;
})(...args);
}

export function tvQcmCards(context,...args){
 const {esc,game,qcmVerdictCaption,qcmVerdictForGame,role,roundWindow}=context;
 return (function tvQcmCards(q,phase=game.phase){
 if(role!=='tv'||game.mode!=='phone'||game.input!=='qcm'||game.settings?.bingo&&!game.settings?.bingoQcm||game.timelineMode||game.settings?.timelineMode||q?.target==='coverChoice'||!q?.options?.length)return '';
 const revealed=phase==='reveal';
 if(!revealed&&!(phase==='playing'&&roundWindow()==='open'))return '';
 const stats=revealed?qcmVerdictForGame(game,q):null;
 if(revealed&&!stats)return '';
 const choices=stats?.choices||q.options.map((option,i)=>({option,letter:String.fromCharCode(65+i)}));
 return `<section class="tv-qcm-panel" data-qcm-verdict="${revealed}" aria-label="${revealed?'Répartition des réponses':'Propositions'}"><div class="tv-qcm-grid">${choices.map(row=>`<div class="tv-qcm-card" data-choice="${row.letter}" ${revealed?`data-correct="${row.correct}" data-votes="${row.count}"`:''}><span class="tv-qcm-letter">${row.letter}</span><strong class="tv-qcm-option">${esc(row.option)}</strong>${revealed?`<span class="tv-qcm-result"><strong>${row.count}</strong><small>${row.percent} %</small></span><i class="tv-qcm-meter" aria-hidden="true" style="--qcm-fill:${row.percent/100}"></i>${row.correct?'<span class="tv-qcm-correct">✓ Bonne réponse</span>':''}`:''}</div>`).join('')}</div>${stats?`<p class="tv-qcm-caption">${qcmVerdictCaption(stats)} · % des votes identifiés</p>`:''}</section>`;
})(...args);
}

export function tvTeamCards(context,...args){
 const {esc,teamCards,tvTeamCount}=context;
 return (function tvTeamCards(plan){
 const groups=plan.groups.slice(0,12);
 return teamCards({...plan,groups},'tv',null,esc)+tvTeamCount(groups.length,plan.groups.length);
})(...args);
}

export function tvAudioButton(context,...args){
 const {role,showQuality,tvAudioEnabled,tvAudioOwner,tvInstanceId}=context;
 return (function tvAudioButton(){
 if(role!=='tv')return '';
 const enabled=tvAudioEnabled&&tvAudioOwner===tvInstanceId;
 return `<button class="btn ghost tv-quality-toggle" data-action="tv-quality" title="Modifier la qualité graphique de cet écran">${{light:'Léger',standard:'Standard',spectacular:'Spectacle'}[showQuality]}</button><button class="btn ghost tv-audio-toggle" data-action="tv-audio" aria-pressed="${enabled}">${enabled?'Son TV activé · désactiver':'Activer et tester le son TV'}</button>`;
})(...args);
}

export function tvLobbyPresentation(context,...args){
 const {currentQ,game,localLobbyPreview,room,stage}=context;
 return (function tvLobbyPresentation(){
 const phase=game?.phase;
 if(!game||['lobby','finished'].includes(phase)){
  const preview=room?game?.showPreview:localLobbyPreview;
  if(preview)return preview;
  if(!game||phase==='lobby'&&!currentQ()&&!game?.mountain)return {stage:'welcome'};
 }
 if(phase==='paused'&&!game.mountain&&!game.tyrolien)return {stage:'break'};
 return null;
})(...args);
}

export function tvInvitation(context,...args){
 const {game,invitationMarkup,room}=context;
 return (function tvInvitation(){
 if(!room||game?.mode!=='phone')return '';
 const count=game.teams?.length??game.tyrolien?.participants?.length??0;
 return `<aside class="show-tv-invite" aria-label="Rejoindre la soirée">${invitationMarkup(room,true)}
  <span>${count} inscrit${count===1?'':'s'}</span></aside>`;
})(...args);
}

export function syncTVInvitation(context,...args){
 const {invitationMarkup,room}=context;
 return (function syncTVInvitation(root,mode){
 const existing=document.querySelector('[data-tv-join-overlay]');
 root.toggleAttribute('data-waiting-invite',mode==='waiting');
 if(!mode){existing?.remove();return;}
 const markup=invitationMarkup(room,true);
 if(!existing||existing.dataset.code!==room){
  existing?.remove();
  const panel=document.createElement('aside');
  panel.dataset.tvJoinOverlay=mode;panel.dataset.code=room;
  panel.setAttribute('aria-label','Rejoindre la soirée');
  panel.innerHTML='<span class="tv-join-heading">Rejoignez la soirée</span>'+markup;
  document.body.append(panel);
 }else existing.dataset.tvJoinOverlay=mode;
})(...args);
}

export function lobbyCast(context,...args){
 const {avatarBadge,esc,game,icons}=context;
 return (function lobbyCast(){
 const players=game?.teams||[];
 const recent=players.slice(-6);
 return recent.length?`<div class="lobby-cast" aria-label="Participants">
  ${recent.map((player,index)=>`<div class="lobby-portrait"><span class="lobby-medallion">${avatarBadge(player)||
   `<span class="lobby-fallback" aria-hidden="true">${icons[index]}</span>`}</span><strong>${esc(player.name)}</strong></div>`).join('')}
  ${players.length>recent.length?`<span class="lobby-more">+ ${players.length-recent.length}</span>`:''}
 </div>`:'';
})(...args);
}

export function lobbyScreen(context,...args){
 const {MUSIC_GAMES,esc,game,gameRuleSummary,lobbyCast,ruleDemoMarkup,showVenue,stage,tvAudioButton,tvInvitation}=context;
 return (function lobbyScreen(presentation){
 const {stage:moment,game:gameId}=presentation;
 const selected=MUSIC_GAMES.find(([id])=>id===gameId);
 const title=moment==='welcome'?'Le Grand Soir':moment==='break'?'Entracte':moment==='cast'?'Les participants':selected?.[1];
 const detail=moment==='break'?'La manche reprend au signal de la régie.':
  moment==='world'?showVenue({musicGame:gameId,phase:'ready',showPreview:presentation}):'';
 const opening=moment==='world'&&selected;
 const cast=opening&&gameId==='tyrolien'?Array.from({length:6},(_,i)=>`<img alt="" src="/tyrolien-art/lab-${i}.webp">`).join(''):'';
 const rules=moment==='rules'?gameRuleSummary(gameId):'';
 const count=game?.teams?.length||0;
 return `<main class="lobby-tv${opening?' studio-opening':''}" data-lobby-moment="${moment==='rules'?'world':moment}" data-lobby-arrivals="${moment==='welcome'&&count>0}" data-rules="${moment==='rules'}">
  <div class="lobby-tv-actions">${tvAudioButton()}<button class="btn lobby-tv-fullscreen" data-action="fullscreen">⛶ Plein écran</button></div>
  ${cast?'<div class="studio-cast" aria-hidden="true">'+cast+'</div>':''}
  <div class="lobby-tv-title">${opening?'<span class="studio-brand">DÉCLIC PARTY</span>':''}${moment==='welcome'?'<span class="eyebrow">DÉCLIC PARTY</span>':''}
   <h1>${esc(title)}</h1>${opening?'<div class="studio-wave" aria-hidden="true">'+Array.from({length:40},(_,i)=>'<i style="--height:'+Math.round(9+Math.abs(Math.sin(i*.4))*40)+'px;--delay:-'+i*73+'ms"></i>').join('')+'</div>':''}${detail&&detail.trim().toLocaleLowerCase('fr')!==String(title||'').trim().toLocaleLowerCase('fr')?`<p>${esc(detail)}</p>`:''}
   ${moment==='cast'?`<p>${count} participant${count===1?'':'s'}</p>`:''}</div>${rules?`<div class="lobby-rule-block"><span class="lobby-rule-label">PRINCIPE DU JEU</span><p class="lobby-rule-summary">${esc(rules)}</p>${ruleDemoMarkup(gameId)}</div>`:''}
  ${!['world','rules'].includes(moment)?lobbyCast():''}
  ${['welcome','cast'].includes(moment)&&game?.phase==='lobby'?tvInvitation():''}
 </main>`;
})(...args);
}

export function patchAlpineMarkup(context,...args){
 const {lastTvRoot}=context;
 return (function patchAlpineMarkup(root,markup,oldMap){
 const template=document.createElement('template');template.innerHTML=markup;
 const fresh=template.content.querySelector('.ty-live-map');
 if(!fresh||oldMap.dataset.mapKey!==fresh.dataset.mapKey||root.firstElementChild!==lastTvRoot)return false;
 let old=oldMap,next=fresh;
 while(old.parentElement&&next.parentElement){
  const parent=old.parentElement,replacement=next.parentElement;
  if(parent.tagName!==replacement.tagName)return false;
  const sides=(node)=>{const children=[...node.parentElement.children],i=children.indexOf(node);return [children.slice(0,i),children.slice(i+1)];};
  const [before,after]=sides(old),[newBefore,newAfter]=sides(next);
  if(before.map(n=>n.outerHTML).join('')!==newBefore.map(n=>n.outerHTML).join('')){before.forEach(n=>n.remove());for(const node of newBefore)parent.insertBefore(node,old);}
  if(after.map(n=>n.outerHTML).join('')!==newAfter.map(n=>n.outerHTML).join('')){after.forEach(n=>n.remove());parent.append(...newAfter);}
  old=parent;next=replacement;
 }
 return old===root.firstElementChild;
})(...args);
}

export function tvScreen(context,...args){
 const {brand,ceremony,esc,eveningRanking,game,lobbyScreen,mountainMarkup,mountainStats,scorebar,showVenue,stage,tvAudioButton,tvInvitation,tvLobbyPresentation,wheel}=context;
 return (function tvScreen(){
 const presentation=tvLobbyPresentation();
 if(presentation)return lobbyScreen(presentation);
 const live=game?.phase==='playing';
 const alpine=game?.mountain?.teams?.length&&['playing','ready','reveal','paused','buzzed','finished'].includes(game.phase);
 const finished=game?.phase==='finished';
 const alpineFinal=alpine&&finished;
 const scores=mountainStats()+scorebar()+eveningRanking({expanded:finished?false:undefined});
 const finalScores=finished?`<details class="game-ceremony-scores" data-game="${esc(game.gameId||game.musicGame)}">
  <summary>Classements</summary><section><h2>Classement de la partie</h2>${scores}</section></details>`:'';

 return `<main class="tv-shell${alpine?' ty-full-show':''}${finished?' tv-game-ceremony':''}" data-ty-phase="${esc(game?.phase)}"><div class="row tv-toolbar">${brand()}<span class="right show-venue">GRAND SOIR · ${showVenue(game,wheel,ceremony)}</span><button class="btn" data-action="fullscreen">⛶ Plein écran</button>${tvAudioButton()}</div>${live?'<aside class="tv-live-round" aria-label="Suivi de la manche" data-tv-live-round></aside>':''}<section class="stage ${game?.mountain?'mountain-stage':''} ${game?.phase==='playing'?'playing':''}">${game?.mountain?mountainMarkup():''}${alpineFinal?'':stage()}
 ${game?.phase==='lobby'?tvInvitation():''}</section>${finished?finalScores:alpine?`<details class="ty-live-individual"><summary>Classements et statistiques</summary><div>${scores}</div></details>`:scores}</main>`;
})(...args);
}
