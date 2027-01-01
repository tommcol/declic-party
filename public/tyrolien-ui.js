// Stage coordinates measured on the five individual paintings (1648 × 928).
// Level 0 is the departure; older saved games retain their original track.
export const ALPINE_ART={
 5:{points:[[318,744],[542,584],[800,454],[1000,355],[1158,275],[1318,204]],stairs:[[[305,696],[365,623]],[[595,557],[659,481]],[[832,432],[901,380]],[[1024,334],[1087,302]],[[1185,253],[1248,219]]]},
 6:{points:[[213,744],[423,626],[663,511],[868,423],[1051,350],[1209,290],[1346,234]],stairs:[[[284,710],[342,660]],[[534,599],[585,548]],[[752,486],[797,453]],[[945,405],[986,371]],[[1120,334],[1157,309]],[[1262,276],[1294,252]]]},
 7:{points:[[218,813],[345,695],[576,556],[767,470],[936,393],[1082,329],[1228,273],[1364,222]],stairs:[[[228,800],[265,754]],[[410,660],[469,607]],[[647,535],[692,500]],[[825,448],[874,417]],[[988,377],[1025,350]],[[1136,316],[1173,290]],[[1274,260],[1311,238]]]},
 8:{points:[[304,747],[424,637],[587,548],[745,473],[905,410],[1046,355],[1167,308],[1266,263],[1365,220]],stairs:[[[320,711],[363,674]],[[476,613],[526,576]],[[646,525],[690,500]],[[802,453],[849,429]],[[957,397],[995,374]],[[1088,342],[1125,321]],[[1197,295],[1232,278]],[[1301,252],[1331,232]]]},
 9:{points:[[245,725],[434,620],[587,548],[727,480],[862,421],[989,366],[1093,320],[1190,276],[1278,235],[1374,192]],stairs:[[[305,695],[355,651]],[[486,598],[533,565]],[[635,531],[677,503]],[[773,462],[813,441]],[[905,406],[943,384]],[[1025,354],[1060,335]],[[1128,309],[1158,291]],[[1220,266],[1248,251]],[[1308,226],[1338,208]]]}
};
const legacyTrack=[[16.9,22.7],[26.3,31.1],[36.6,40.6],[46.3,48.2],[54.4,54.6],[61.6,60.6],[68.4,65.9],[74.7,70.4],[80,74.1]];
const point=([x,y])=>({x:x/1648*100,y:100-y/928*100});
export function alpineBackdrop(levels){
 return ALPINE_ART[levels]?'/tyrolien-art/mountain-'+levels+'.webp':'/tyrolien-plateau.webp';
}
export function trackPoint(level,levels){
 const art=ALPINE_ART[levels];
 const track=art?art.points.map(point):legacyTrack.map(([x,y])=>({x,y}));
 const index=Math.max(0,Math.min(Number(level)||0,levels))/levels*(track.length-1);
 const a=track[Math.floor(index)],b=track[Math.ceil(index)],f=index%1;
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
}
export function stairRoute(level,levels){
 const to=trackPoint(level,levels),from=trackPoint(level-1,levels);
 const steps=ALPINE_ART[levels]?.stairs[level-1];
 const at=t=>({x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t});
 return steps?{from,low:point(steps[0]),high:point(steps[1]),to}:{from,low:at(.3),high:at(.7),to};
}
export function fearIntensity(position,levels){
 return Math.max(0,Math.min(1,Math.max(0,position)/Math.max(1,levels)));
}
export function fearStage(position,levels){return Math.ceil(fearIntensity(position,levels)*4);}
function fearStyle(intensity){return '--fear-shake:'+(1.2+intensity*6).toFixed(2)+'px;--fear-speed:'+(0.48-intensity*.25).toFixed(3)+'s';}
export function mascotIndex(team,teams){
 const index=teams.findIndex(t=>t.id===team?.id);
 return Math.max(0,index)%6;
}
const faceUrl=index=>'/tyrolien-art/portrait-'+index+'.webp';
const actorUrl=index=>'/tyrolien-art/lab-'+index+'.webp';
// Each transparent sprite is 1024 × 1536. The split runs between the boots.
const rigs=[
 {split:76,mid:51,left:32,right:71},{split:75,mid:50,left:35,right:68},
 {split:75,mid:50,left:34,right:67},{split:78,mid:52,left:37,right:69},
 {split:76,mid:50,left:36,right:68},{split:76,mid:51,left:35,right:67}
];
function alpineActor(index=0,emotion='ready',fear=0,walking=false,intensity=fear/4){
 const rig=rigs[index]||rigs[0],url=actorUrl(index);
 const src=walking?'<img class="ty-sprite-layer ty-sprite-body" src="'+url+'" alt="" draggable="false"><img class="ty-sprite-layer ty-sprite-leg ty-sprite-left" src="'+url+'" alt="" draggable="false"><img class="ty-sprite-layer ty-sprite-leg ty-sprite-right" src="'+url+'" alt="" draggable="false">':'<img class="ty-sprite-static" src="'+url+'" alt="" draggable="false">';
 return `<span class="ty-art-actor" data-fear="${fear}" data-emotion="${emotion}" data-walking="${walking}" style="--sprite-aspect:2/3;--hip-y:${rig.split}%;--leg-split:${rig.mid}%;--hip-left:${rig.left}%;--hip-right:${rig.right}%;${fearStyle(intensity)}">${src}</span>`;
}
const fearMessages=['Un départ tranquille.','Ça commence à grimper…','Oh là là, ça devient haut !','Ne regarde surtout pas en bas !','Au bord du vide… au secours !'];
function movedOnRound(g,id){
 return g.losers?.includes(id) ?? (g.loser===id);
}
function groupVerdict(g,name){
 const moving=g.teams.filter(t=>movedOnRound(g,t.id));
 const names=out=>moving.filter(t=>!!t.eliminated===out).map(t=>name(t.id));
 const up=names(false),down=names(true);
 return [up.length&&('Montée · '+up.join(', ')),down.length&&('Chute · '+down.join(', '))].filter(Boolean).join(' — ');
}
export function mountainReaction(game,esc,animate=true,now=Date.now()){
 const g=game?.mountain;
 if(game?.phase!=='reveal'||!g||!['result','attack'].includes(g.phase))return '';
 const team=g.teams.find(t=>t.id===g.team);
 if(!team)return '';
 const actor=g.phase==='attack'?g.target:g.loser;
 const moved=g.phase==='attack'?actor===team.id:movedOnRound(g,team.id);
 if(team.eliminated&&!moved)return '';
 if(!moved&&actor==null&&!g.results?.length)return '';
 const outcome=moved?(team.eliminated?'fall':'fear'):'relief';
 const fear=fearStage(team.position,g.levels);
 const elapsed=g.showStartedAt?Math.max(0,now-g.showStartedAt):Infinity;
 const wait=animate&&(actor!=null||g.losers?.length)?Math.max(0,2000-elapsed):0;
 const index=mascotIndex(team,g.teams);
 const key=JSON.stringify([game.gameId||'',g.round||g.roundsPlayed||game.index||0,g.phase,actor,team.id,team.position,team.eliminated,g.showStartedAt||0]);
 const headline=outcome==='relief'?'Ouf !':outcome==='fall'?'Aaaaaah !':'Oh non, on monte !';
 const message=outcome==='relief'?(g.individual?'Vous restez sur votre palier.':'Votre équipe reste sur son palier.'):outcome==='fall'?(g.individual?'Vous quittez la course. Continuez à jouer hors compétition !':'Votre équipe quitte la course. Continuez à jouer hors compétition !'):fearMessages[fear];
 const color=/^#[0-9a-f]{6}$/i.test(team.color||'')?team.color:'#d39b58';
 return `<aside class="ty-phone-reaction" data-ty-reaction-key="${esc(key)}" data-outcome="${outcome}" data-fear="${fear}" data-animate="${animate}" data-wait="${wait>0}" style="--team:${color};--reveal-wait:${wait}ms;${fearStyle(fearIntensity(team.position,g.levels))}" role="status"><div class="ty-phone-wait">Qui va monter ?</div><div class="ty-phone-reaction-content"><img src="${faceUrl(index)}" alt="" draggable="false"><div><small>${esc(team.name)}</small><strong>${headline}</strong><span>${message}</span><b>${team.eliminated?'Hors course':`Palier ${team.position} / ${g.levels}`}</b></div></div></aside>`;
}

function attackRoute(source,target,levels){
 const from=trackPoint(source.position,levels);
 const to=trackPoint(Math.max(0,target.position-1),levels);
 const dx=to.x-from.x,dy=(from.y-to.y)*9/16;
 const distance=Math.hypot(dx,dy);
 const angle=Math.atan2(dy,dx);
 const marker=`left:${from.x}%;bottom:${from.y}%`;
 if(distance<.01)return `<i class="ty-attack-origin" style="${marker}" aria-hidden="true"></i>`;
 return `<i class="ty-attack-route" style="${marker};width:${distance}%;--route-angle:${angle}rad" aria-hidden="true"></i>`;
}

export function alpineCinema(game,esc,animate){
 const g=game.mountain, moment=mountainMoment(game);
 if(!animate||!['climb','attack','fall'].includes(moment.kind))return '';
 const team=g.teams.find(t=>t.id===moment.actor);
 if(!team)return '';
 const point=trackPoint(Math.max(0,team.position-1),g.levels);
 const color=t=>/^#[0-9a-f]{3,8}$/i.test(t.color||'')?t.color:'#d39b58';
 const cast=g.teams.filter(t=>!t.eliminated||t.id===team.id);
 const label=moment.kind==='fall'?'La chute !':moment.kind==='attack'?'Attaque !':'Un palier de plus !';
 return `<div class="ty-cinema" data-cinema-kind="${moment.kind}" style="--focus-x:${point.x}%;--focus-y:${100-point.y}%;--team:${color(team)}" aria-hidden="true">
 <div class="ty-cinema-suspense"><small>LE TYROLIEN · VERDICT</small><strong>${moment.kind==='fall'?'Qui va tomber ?':'Qui va monter ?'}</strong><div class="ty-cinema-cast">${cast.map(t=>`<div style="--team:${color(t)}">${alpineActor(mascotIndex(t,g.teams),'fear',fearStage(t.position,g.levels),false,fearIntensity(t.position,g.levels))}<b>${esc(t.name)}</b></div>`).join('')}</div></div>
 <div class="ty-cinema-shot"><div class="ty-cinema-caption"><small>${label}</small><strong>${esc(team.name)}</strong><span>${moment.kind==='fall'?'Au-delà du dernier palier':`Palier ${team.position} / ${g.levels}`}</span><div class="ty-cinema-emotion" data-fear="${fearStage(team.position,g.levels)}" style="${fearStyle(fearIntensity(team.position,g.levels))}"><img src="${faceUrl(mascotIndex(team,g.teams))}" alt=""><b>${moment.kind==='fall'?'Aaaaaah !':fearMessages[fearStage(team.position,g.levels)]}</b></div></div></div></div>`;
}

function actorLane(teams,team,position,levels){
 const colocated=teams.filter(entry=>!entry.eliminated&&entry.position===position);
 const index=Math.max(0,colocated.findIndex(entry=>entry.id===team.id));
 const row=Math.floor(index/3);
 const lane=index%3-(Math.min(3,colocated.length-row*3)||1)/2+.5;
 return {lane,x:lane*(position/levels>.7?62:74),y:row?-61:0,stacked:colocated.length>1};
}

export function tyrolienMountain(g,esc,animate=true,puppet=false) {
  const points=g.teams.map((team,index)=>{
    const falling=team.eliminated&&(g.phase==='result'&&movedOnRound(g,team.id)||g.phase==='attack'&&team.id===g.target);
    if(team.eliminated&&!falling)return '';
    const {x,y}=trackPoint(falling?g.levels:team.position,g.levels);
    const path=stairRoute(team.position,g.levels),previous=path.from;
    const fear=fearStage(team.position,g.levels);
    const climbing=g.phase==='result'&&movedOnRound(g,team.id)||g.phase==='attack'&&team.id===g.target;
    const finalLane=falling?{lane:0,x:0,y:0,stacked:false}:actorLane(g.teams,team,team.position,g.levels);
    const before=climbing&&!falling
      ?actorLane(g.teams.map(item=>item===team?{...item,position:team.position-1}:item),team,team.position-1,g.levels)
      :finalLane;
    const label=`${team.name} · ${falling?'Éliminée':`Palier ${team.position}/${g.levels}`}`;
    return `<div class="ty-climber ${falling?'falling':climbing?'climbing':''} ${g.winner===team.id?'ty-winner':''}" aria-label="${esc(label)}"${puppet&&team.position===g.levels&&!team.eliminated?' data-at-precipice':''} data-stacked="${finalLane.stacked}" style="--x:${x}%;--y:${y}%;--lane:${finalLane.lane};--lane-x:${finalLane.x}px;--lane-y:${finalLane.y}px;--from-lane-x:${before.x}px;--from-lane-y:${before.y}px;--actor-size:${finalLane.stacked?110:158}px;--from-x:${previous.x}%;--from-y:${previous.y}%;--stair-low-x:${path.low.x}%;--stair-low-y:${path.low.y}%;--stair-high-x:${path.high.x}%;--stair-high-y:${path.high.y}%;--team:${team.color}">${puppet?`<span class="ty-puppet" aria-hidden="true">${alpineActor(mascotIndex(team,g.teams),fear>=3?'fear':'ready',fear,animate&&climbing&&!falling,fearIntensity(team.position,g.levels))}</span>`:'<span aria-hidden="true">🧗</span>'}<b>${esc(team.icon||'')} ${esc(team.name)}</b></div>`;
  }).join('');
  const steps=Array.from({length:g.levels+1},(_,i)=>{
    // The numbered stone medallions are part of the five paintings. Only add an unprinted departure.
    if(ALPINE_ART[g.levels]&&(i!==0||g.levels===8))return '';
    const {x,y}=trackPoint(i,g.levels);
    return `<span class="ty-step" aria-hidden="true" style="left:${x}%;bottom:${y}%">${i}</span>`;
  }).join('');
  const source=puppet&&g.phase==='attack'&&g.teams.find(team=>team.id===g.beneficiary);
  const target=source&&g.teams.find(team=>team.id===g.target);
  const route=target?attackRoute(source,target,g.levels):'';
  return `<div class="ty-mountain ty-set ${animate?'':'ty-still'}" aria-label="Positions sur la montagne" style="--ty-art:url('${alpineBackdrop(g.levels)}')">${steps}${route}${points}</div>`;
}

export function tyrolienScreen(g, role, esc, invite, code, draft={}, plan=null,teamManager='') {
  const host=role==='host', tv=role==='tv';
  const answering=role==='player'&&['answer','vote','listen'].includes(g.phase);
  const me=g.teams.find(team=>team.id===g.me?.team);
  const winner=g.teams.find(team=>team.id===g.winner);
  const turn={lobby:'En attendant les joueurs',listen:'Écoutez l’extrait',answer:'À vous de jouer',
    result:'Résultats de la manche',vote:'Bonus d’attaque',attack:'Attaque !',paused:'En pause',finished:'Fin de la partie'};
  const button=(action,label,value='')=>`<button class="btn ghost" data-action="ty-${action}" data-value="${esc(value)}">${label}</button>`;
  const info=g.winner&&g.phase==='finished'?`<h2>🏆 ${esc(winner?.name)} remporte la partie !</h2>`:`<h2>${turn[g.phase]}</h2>`;
  const mountain=tyrolienMountain(g,esc,true,tv);
  const teamCards=`<div class="ty-teams">${g.teams.map(team=>{
    const row=g.results.find(item=>item.id===team.id);
    return `<div style="--team:${team.color}"><strong>${esc(team.icon||'')} ${esc(team.name)}</strong><small>${team.eliminated?'Éliminée':team.position===g.levels?'Au bord du précipice !':`Palier ${team.position}/${g.levels}`}${g.bonuses?` · Série ${team.streak}/4`:''}</small>${row?`<small>${row.correct}/${row.players} · ${Math.round(row.correct/Math.max(1,row.players)*100)} %</small>`:''}</div>`;
  }).join('')}</div>`;
  const choices=g.phase==='answer'&&g.question?`<p>${esc(g.question.prompt)}</p>${role==='player'?
    g.me?.answered?'<p>Réponse enregistrée ✓</p>':`<div class="options">${g.question.options.map(option=>button('answer',esc(option),option)).join('')}</div>`:''}`:'';
  const revealed=['result','vote','attack'].includes(g.phase)&&g.question?
    `<p>Bonne réponse <strong>${esc(g.question.answer)}</strong>${g.me?.answered?` · ${g.me.correct?'Bravo !':'Réponse incorrecte'}`:''}</p>`:'';
  const vote=g.phase==='vote'&&me?.id===g.beneficiary?`<p>Quelle équipe souhaitez-vous faire monter ?</p>${g.me.voted?'Vote enregistré ✓':g.teams.filter(team=>!team.eliminated&&team.id!==me.id).map(team=>button('vote',esc(team.name),team.id)).join('')}`:'';
  const setup=host&&g.phase==='lobby'?`<form id="ty-start-form"><div class="formgrid">
   <label>Paliers<input type="number" name="levels" value="${esc(Math.max(5,Math.min(9,Number(draft.levels)||6)))}" min="5" max="9" required></label>
   <label>Temps de réponse en secondes<input type="number" name="seconds" value="${esc(draft.seconds??15)}" min="5" max="60" required></label>
   <label><input type="checkbox" name="bonuses" ${draft.bonuses===false?'':'checked'}> Bonus d’attaque</label>
   </div><p>36 extraits de démonstration. Écoutez les notes et répondez sur votre téléphone.</p>
   <button class="btn primary" type="submit" ${!plan||plan.groups.length>6||plan.unassigned.length||plan.groups.some(group=>!group.members.length)?'disabled':''}>Démarrer</button></form>`:'';
  const controls=host?`<div class="row ty-controls">
   <a class="btn ghost" target="_blank" rel="noopener" href="/tv?code=${esc(code)}">Écran TV ↗</a>
   ${g.phase==='paused'?button('resume','Reprendre'):['listen','answer','result','vote','attack'].includes(g.phase)?button('pause','Pause'):''}
   ${['listen','answer'].includes(g.phase)?button('replay','Réécouter')+button('skip','Passer l’extrait'):''}
   ${['result','attack'].includes(g.phase)?button('next','Continuer'):''}
   ${g.phase!=='finished'?button('stop','Terminer'):button('new-game','Choisir le jeu suivant')+button('home','Retour au salon')}
  </div>`:'';
  const final=g.phase==='finished'?`<div class="ty-final">${winner||g.draw?`<h3>${g.draw?'Égalité finale':'Classement des équipes'}</h3><ol>${[...(winner?[winner.id]:[]),...g.eliminated.slice().reverse()].map((id,i)=>`<li value="${g.teams.find(t=>t.id===id)?.sharedRank||i+1}">${esc(g.teams.find(team=>team.id===id)?.name)}</li>`).join('')}</ol>`:''}<h3>Classement individuel</h3><ol>${g.scores.map(score=>`<li>${esc(score.name)} · ${score.points||0}/${score.played||0} bonne(s) réponse(s)</li>`).join('')}</ol></div>`:'';
  return `<main class="ty-screen ${tv?'ty-tv':''} ${answering?'ty-player-question':''}"><header><div><h1>Le Tyrolien</h1><span>${g.round?`Manche ${g.round}`:'Blind test par équipes'}</span></div>${g.nextAt?`<strong data-ty-clock>${Math.max(0,Math.ceil((g.nextAt-Date.now())/1000))} s</strong>`:''}</header>
    ${info}${teamManager}${setup}${g.phase==='lobby'&&(host||tv)?`<div class="ty-invite">${invite}</div>`:''}
    ${g.phase!=='lobby'&&(tv||host)?mountain:''}${me?`<p>${esc(me.name)} · ${g.me.points} pt${g.me.points===1?'':'s'}${me.eliminated?' · Continuez pour le classement individuel !':''}</p>`:''}
    ${choices}${host&&g.phase==='answer'?`<p>Réponse animateur <strong data-ty-answer>${esc(g.question.answer)}</strong> · ${g.answered} réponse(s)</p>`:''}${revealed}${vote}${g.phase==='attack'?`<p>${esc(g.teams.find(team=>team.id===g.target)?.name)} monte d’un palier.</p>`:''}${answering?'':teamCards}${final}${controls}</main>`;
}

export function mountainMoment(game) {
  const g=game.mountain;
  if(game.phase==='paused') return {kind:'pause',label:'Entracte alpin'};
  if(game.phase==='finished') return {kind:'podium',label:g.winner?'Victoire au Tyrolien':g.draw?'Égalité finale':'Classement final',actor:g.winner};
  if(game.phase==='lobby') return {kind:'lobby',label:'Au pied de la montagne'};
  if(game.phase!=='reveal') return {kind:'listen',label:'À l’écoute'};
  if(g.phase==='vote') return {kind:'vote',label:'Bonus d’attaque',actor:g.beneficiary};
  const attacking=g.phase==='attack';
  if(!attacking&&g.losers?.length>1)return {kind:'group',label:g.draw?'Égalité finale':'Plusieurs montées'};
  const actor=attacking?g.target:g.loser;
  const team=g.teams.find(item=>item.id===actor);
  if(team?.eliminated) return {kind:'fall',label:'La chute',actor,attacker:attacking?g.beneficiary:null};
  if(attacking) return {kind:'attack',label:'Attaque',actor,attacker:g.beneficiary};
  if(team) return {kind:'climb',label:'Un palier de plus',actor};
  return {kind:'result',label:'Résultats de la manche'};
}

export function mountainExplanation(game){
  if(game.phase!=='reveal'||!game.mountain)return [];
  const mountain=game.mountain;
  const name=id=>mountain.teams.find(team=>team.id===id)?.name;
  const moment=mountainMoment(game);
  const actor=name(moment.actor);
  const attacker=name(moment.attacker);
  const beneficiary=name(mountain.beneficiary);
  const notes=[];
  if(moment.kind==='group')return [groupVerdict(mountain,name)];
  if(mountain.individual){
    if(moment.kind==='vote'&&beneficiary)notes.push(`${beneficiary} choisit qui faire monter.`);
    else if(actor&&attacker)notes.push(`L’attaque de ${attacker} fait monter ${actor} d’un palier.`);
    else if(actor&&['climb','fall'].includes(moment.kind))notes.push(`${actor} monte d’un palier.`);
    else if(moment.kind==='result'&&mountain.results.length>=2)notes.push(mountain.results.every(r=>r.correct===r.players)?'Tous ont répondu juste. Personne ne monte.':'Personne ne monte sur cette manche.');
    if(moment.kind==='fall'&&actor)notes.push(`${actor} chute.`);
    if(mountain.phase==='result'&&beneficiary)notes.push(`${beneficiary} débloque une attaque après quatre premières places consécutives.`);
    return notes;
  }
  if(moment.kind==='vote'&&beneficiary){
    notes.push(`L’équipe « ${beneficiary} » a remporté quatre manches de suite. Elle vote pour choisir la cible de l’attaque.`);
  }else if(moment.kind==='attack'||moment.kind==='fall'&&moment.attacker!=null){
    if(actor&&attacker)notes.push(`L’attaque de « ${attacker} » fait monter « ${actor} » d’un palier.`);
  }else if(actor&&(moment.kind==='climb'||moment.kind==='fall')){
    notes.push(`L’équipe « ${actor} » monte d’un palier.`);
  }else if(moment.kind==='result'&&mountain.results.length>=2&&mountain.loser==null){
    notes.push(mountain.results.every(row=>row.players>0&&row.correct===row.players)?'Toutes les équipes ont répondu juste : aucune équipe ne monte.':'Aucune équipe ne monte sur cette manche.');
  }
  if(moment.kind==='fall'&&actor)notes.push(`L’équipe « ${actor} » a dépassé le dernier palier et chute.`);
  if(mountain.phase==='result'&&beneficiary)notes.push(`L’équipe « ${beneficiary} » remporte sa quatrième manche consécutive et débloque une attaque.`);
  return notes;
}

export function mountainPanel(game, role, esc, animate, now=Date.now()) {
  const g=game.mountain;
  if(!g?.teams.length) return '';
  const host=role==='host', tv=role==='tv', finished=game.phase==='finished';
  const team=g.teams.find(item=>item.id===g.team);
  const teamName=id=>esc(g.teams.find(item=>item.id===id)?.name);
  const position=item=>item.eliminated?'Éliminée':item.position===g.levels?'Au bord du précipice':`Palier ${item.position}/${g.levels}`;
  const moment=mountainMoment(game);
  const actor=teamName(moment.actor);
  const attacker=teamName(moment.attacker);
  const message={
    group:moment.kind==='group'?groupVerdict(g,teamName):'',
    fall:attacker?`Attaque de ${attacker} · Chute de ${actor}`:`Chute de ${actor} · Fin de la course`,
    attack:`${attacker} fait monter ${actor}`,
    vote:`${actor} choisit qui faire monter`,
    climb:g.individual?`${actor} monte d’un palier`:`L’équipe « ${actor} » monte d’un palier`,
    podium:g.winner?`${actor} remporte la partie !`:g.individual?'Classement individuel':'Classement des équipes',
    pause:'La manche reprend au signal de la régie.'
  }[moment.kind];
  const leaders=g.results[0];
  const tied=leaders?g.results.filter(row=>row.correct*leaders.players===leaders.correct*row.players):[];
  const best=leaders?.correct&&tied.length===1?teamName(leaders.id):'';
  const clock=game.phase==='reveal'&&g.phase==='vote';
  const round=g.round||Math.max(1,g.roundsPlayed||0);
  const subject=g.teams.find(item=>item.id===moment.actor);
  const from=subject?trackPoint(subject.position-1,g.levels):{x:50,y:50};
  const to=subject?trackPoint(subject.position,g.levels):from;
  const elapsed=g.showStartedAt?Math.min(9000,Math.max(0,now-g.showStartedAt)):0;
  const stageOutcome=tv&&game.phase==='reveal'&&subject&&['attack','climb','fall'].includes(moment.kind);
  const mapKey=JSON.stringify([game.gameId,game.phase,g.phase,round,g.loser,g.losers,g.target,g.winner,animate,g.showStartedAt,
    g.teams.map(item=>[item.id,item.position,item.eliminated,item.name,item.color,item.icon])]);
  const targets=g.teams.filter(item=>!item.eliminated&&item.id!==g.beneficiary);
  const vote=role==='player'&&g.phase==='vote'&&team?.id===g.beneficiary?`<div class="row">${g.voted?'Vote enregistré ✓':
    targets.map(item=>`<button class="btn ghost" data-action="mountain-vote" data-value="${esc(item.id)}">${teamName(item.id)}</button>`).join('')}</div>`:'';
  const standing=g.teams.filter(item=>!item.eliminated).sort((a,b)=>a.position-b.position).map(item=>item.id);
  const leadersAtStop=g.winner?[g.winner,...standing.filter(id=>id!==g.winner)]:standing;
  const order=[...leadersAtStop,...g.eliminated.slice().reverse()];
  const champion=g.teams.find(item=>item.id===g.winner);
  const finale=finished&&tv?`${champion?'<img class="ty-champion" alt="" src="'+actorUrl(mascotIndex(champion,g.teams))+'">':''}<section class="ty-finale" data-alpine-finale="${champion?'victory':'standings'}"><span class="eyebrow">LE TYROLIEN · FIN DE PARTIE</span><h1>${champion?teamName(champion.id):g.draw?'Égalité finale':'Classement final'}</h1><p>${champion?`Victoire · ${champion.position===0?'au pied de la montagne':`palier ${champion.position} / ${g.levels}`}`:'La course s’arrête ici'}</p><div class="ty-finale-order">${order.map((id,i)=>{const item=g.teams.find(t=>t.id===id);return `<div style="--team:${item.color}"><b>${champion||g.draw?(item.sharedRank||i+1)+'. ':''}${esc(item.icon||'')} ${teamName(id)}</b><span>${item.eliminated?'Hors course':`Palier ${item.position}`}</span></div>`;}).join('')}</div></section>`:'';
  const ranking=finished&&!tv?`<h3>${g.individual?'Classement individuel':'Classement des équipes'}</h3><div class="ty-podium">${order.map((id,i)=>
    `<div><strong>${g.winner||g.draw?`${g.teams.find(t=>t.id===id)?.sharedRank||i+1}. `:''}${teamName(id)}${!g.winner&&leadersAtStop.includes(id)?' · En course à l’arrêt':''}</strong></div>`).join('')}</div>`:'';
  return `<section class="mountain-panel ${host?'mountain-desk':tv?'mountain-tv':''}">
    ${(host||tv)&&!(tv&&finished)?`<header class="ty-live-header"><div><span class="eyebrow">LE TYROLIEN · MANCHE ${round}</span><h2>${moment.label}</h2></div>
     ${clock?`<div class="ty-vote-meter"><b data-ty-clock>${Math.max(0,Math.ceil((game.nextAt-Date.now())/1000))} s</b><span>${g.voteCount??Object.keys(g.votes||{}).length} / ${g.voteEligible??g.roster?.filter(player=>player.team===g.beneficiary).length??0} votes</span></div>`:''}</header>`:''}
    ${host||tv?`<div class="ty-live-map" data-moment="${moment.kind}" data-map-key="${esc(mapKey)}" style="--ty-art:url('${alpineBackdrop(g.levels)}');--alpine-elapsed:${elapsed}ms;--camera-x:${(from.x+to.x)/2}%;--camera-y:${100-(from.y+to.y)/2}%">
      ${tyrolienMountain(game.phase==='paused'||finished||g.showUntil&&now>=g.showUntil?{...g,phase:null}:g,esc,animate&&!finished,tv)}
      ${tv&&['climb','attack','fall','podium'].includes(moment.kind)?'<i class="ty-summit-flare" aria-hidden="true"></i>':''}
      ${tv?alpineCinema(game,esc,animate&&(!g.showUntil||now<g.showUntil)):''}
     </div>`:''}
    ${finale}${g.suddenDeath&&!finished?'<p class="ty-sudden-death">DÉPARTAGE · LES PLUS BAS RESTENT EN COURSE</p>':''}${message&&!finished?`<p class="ty-live-message${stageOutcome?' ty-verdict-tv':''}" data-moment="${moment.kind}"${stageOutcome?` style="--alpine-elapsed:${elapsed}ms"`:''} role="status">${stageOutcome?`<strong>${message}</strong><span>${subject.eliminated?'Hors course':`Palier ${subject.position} / ${g.levels}`}</span>`:message}</p>`:''}
    ${host?mountainExplanation(game).map(note=>`<p class="ty-round-reason">${esc(note)}</p>`).join(''):''}
    ${g.bonuses&&g.phase==='result'&&g.beneficiary?`<p class="ty-round-reason" role="status">Attaque débloquée · ${teamName(g.beneficiary)} · 4/4 · ${targets.length===1?'Cible automatique':'Vote à venir'}</p>`:''}
    ${clock?vote:''}
    ${host&&best&&game.phase==='reveal'?`<p class="ty-round-leader">Meilleure performance · <b>${best}</b></p>`:''}
    ${team?`<p class="ty-player-team" style="--team:${team.color}">${esc(team.icon)} ${teamName(team.id)} · ${position(team)}${g.bonuses&&!team.eliminated?` · Attaque ${team.streak}/4`: ''}
    ${team.eliminated?' · Vous continuez hors compétition !':''}</p>`:''}
    ${host||tv&&!finished||finished&&!tv?`<div class="ty-teams">${g.teams.map(item=>{
      const row=g.results.find(result=>result.id===item.id);
      const percent=row?Math.round(row.correct/Math.max(1,row.players)*100):null;
      const correct=percent===null?'':`<small>${row.correct}/${row.players} · ${percent} %</small>
       <meter min="0" max="100" value="${percent}" aria-label="Réussite de ${teamName(item.id)}">${percent} %</meter>`;
      const members=host&&game.phase==='playing'?g.roster?.filter(player=>player.team===item.id):null;
      const received=members?.filter(player=>game.answers?.[player.id]?.attempts).length;
      const progress=members?`<small>${received} / ${members.length} réponses · ${members.length-received} en attente</small>`:'';
      const votes=host&&['vote','attack'].includes(g.phase)&&item.id!==g.beneficiary?`<small>${g.tallies?.[item.id]||0} vote(s)</small>`:'';
      return `<div style="--team:${item.color}">${tv?'<img class="ty-team-portrait" alt="" src="'+faceUrl(mascotIndex(item,g.teams))+'">':''}<strong>${esc(item.icon)} ${teamName(item.id)}</strong><small>${position(item)}${g.bonuses?` · Série ${item.streak}/4`:''}</small>${progress}${correct}${votes}</div>`;
    }).join('')}</div>`:''}
    ${ranking}</section>`;
}
