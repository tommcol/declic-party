// Coordinates follow the illuminated track on the TV artwork.
// Measured centers of the nine actual stone platforms on tyrolien-plateau.webp (1600 × 900).
const track=[[16.9,22.7],[26.3,31.1],[36.6,40.6],[46.3,48.2],[54.4,54.6],[61.6,60.6],[68.4,65.9],[74.7,70.4],[80,74.1]];
export function trackPoint(level,levels){
 const fractionOfTrack=Math.max(0,Math.min(level/levels,1))*(track.length-1);
 const index=fractionOfTrack;
 const [x,y]=track[Math.floor(index)];
 const [nextX,nextY]=track[Math.ceil(index)];
 const fraction=index%1;
 return {x:x+(nextX-x)*fraction,y:y+(nextY-y)*fraction};
}

/* Adapt the illuminated trail itself, not just the number labels.
   For eight levels the original painting already has nine matching platforms. */
export function alpineDeck(levels){
 if(levels===8)return '';
 const n=Math.max(4,Math.min(15,Math.trunc(levels)||6));
 const nodes=Array.from({length:n+1},(_,i)=>{const p=trackPoint(i,n);return {x:p.x*16,y:(100-p.y)*9};});
 const outline=[[142,730],[136,698],[279,637],[297,625],[454,559],[474,543],[637,470],[653,454],[780,393],[797,386],[913,338],[929,329],[1034,287],[1045,281],[1151,240],[1230,211],[1330,210],[1350,233],[1322,263],[1218,293],[1112,333],[1004,383],[892,432],[768,489],[634,558],[487,632],[356,700],[350,748]];
 const polygon=pts=>pts.map(([x,y])=>Math.round(x)+','+Math.round(y)).join(' ');
 const platforms=nodes.map((c,i)=>{
  const previous=nodes[Math.max(0,i-1)],next=nodes[Math.min(n,i+1)];
  const dx=next.x-previous.x,dy=next.y-previous.y,len=Math.hypot(dx,dy)||1;
  const ux=dx/len,uy=dy/len,vx=-uy,vy=ux;
  const span=Math.min(i?Math.hypot(c.x-previous.x,c.y-previous.y):Math.hypot(next.x-c.x,next.y-c.y),i<n?Math.hypot(next.x-c.x,next.y-c.y):Math.hypot(c.x-previous.x,c.y-previous.y))*.51;
  const halfWidth=53-(i/n)*29,depth=21-i/n*10;
  const pt=(a,b)=>[c.x+ux*a+vx*b,c.y+uy*a+vy*b];
  const a=pt(-span,-halfWidth),b=pt(span,-halfWidth*.82),d=pt(-span,halfWidth),e=pt(span,halfWidth*.82);
  const lower=([x,y])=>[x,y+depth];
  return `<g data-platform="${i}"><polygon points="${polygon([a,d,e,lower(e),lower(d),lower(a)])}" fill="url(#alpine-riser)" stroke="#503b32" stroke-width="1.5"/><polygon points="${polygon([a,b,e,d])}" fill="url(#alpine-gold)" stroke="#f4d18c" stroke-width="2"/><path d="M${d.join(' ')} L${e.join(' ')}" fill="none" stroke="#fff1bc" stroke-width="3"/><path d="M${(a[0]+d[0])/2} ${(a[1]+d[1])/2} L${(b[0]+e[0])/2} ${(b[1]+e[1])/2}" fill="none" stroke="#c9904d" stroke-opacity=".28" stroke-width="1"/></g>`;
 }).reverse().join('');
 return `<svg class="ty-adaptive-deck" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="alpine-gold" x2=".2" y2="1"><stop stop-color="#fff0b4"/><stop offset=".5" stop-color="#edc078"/><stop offset="1" stop-color="#b98145"/></linearGradient><linearGradient id="alpine-riser" x2="0" y2="1"><stop stop-color="#be9059"/><stop offset="1" stop-color="#67482f"/></linearGradient><pattern id="alpine-rock" patternUnits="userSpaceOnUse" width="172" height="155"><image href="/tyrolien-plateau.webp" x="-1010" y="-466" width="1600" height="900"/></pattern></defs><polygon points="${polygon(outline)}" fill="url(#alpine-rock)" stroke="#8194b2" stroke-width="3"/>${platforms}</svg>`;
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

/* Original vector actor, recolored from the real team. No remote assets. */
function alpineActor(){
 return '<svg class="ty-actor" viewBox="0 0 160 220" aria-hidden="true"><g stroke="#34261f" stroke-width="4" stroke-linejoin="round"><g class="ty-leg ty-leg-a"><path d="M66 142L59 177 43 198 61 207 83 180 91 146" fill="#584536"/><path d="M43 194L32 205Q34 215 61 215L72 203Z" fill="#302b28"/></g><g class="ty-leg ty-leg-b"><path d="M91 143L108 169 105 196 124 200 130 170 113 140" fill="#584536"/><path d="M104 193L100 211 137 213Q144 204 125 196Z" fill="#302b28"/></g><path d="M54 85Q31 97 40 136L57 146 68 107Z" fill="#9c6d3e"/><g class="ty-arm ty-arm-a"><path d="M64 87Q42 89 34 113L18 144 32 153 53 131 78 105" fill="var(--team,#d39b58)"/><circle cx="24" cy="151" r="10" fill="#f3bf89"/></g><path d="M65 82Q88 73 113 87L126 143Q96 160 59 143Z" fill="var(--team,#d39b58)"/><path d="M73 87L78 143M109 87L105 143M78 120L105 120" stroke="#67492f" stroke-width="9"/><path d="M72 145H115" stroke="#372b24" stroke-width="8"/><rect x="88" y="139" width="17" height="13" rx="3" fill="#f4c778"/><g class="ty-arm ty-arm-b"><path d="M111 87Q127 85 134 101L146 123 135 137 115 119 100 104" fill="var(--team,#d39b58)"/><circle cx="141" cy="132" r="10" fill="#f3bf89"/></g><g class="ty-head"><path d="M64 34Q57 14 95 17Q129 20 126 57Q124 83 99 90Q70 90 61 63Z" fill="#f3bf89"/><circle cx="63" cy="60" r="9" fill="#e9a973"/><path d="M65 39Q68 25 86 31L82 45 67 52Z" fill="#74472d"/><ellipse cx="92" cy="53" rx="9" ry="12" fill="#fff9e9"/><ellipse cx="113" cy="51" rx="8" ry="11" fill="#fff9e9"/><circle cx="95" cy="55" r="3.5" fill="#302923" stroke="none"/><circle cx="116" cy="53" r="3.5" fill="#302923" stroke="none"/><path d="M105 54Q129 58 110 67" fill="#e99c64"/><path d="M105 68Q97 59 82 73Q96 80 105 73Q115 79 124 69Q111 64 105 68Z" fill="#63412e"/><path d="M96 80Q104 87 113 79" fill="none" stroke-width="3"/><path d="M50 35L66 8Q87 -2 117 13L135 37Z" fill="#344c36"/><path d="M62 27L119 29" stroke="#d3b77f" stroke-width="7"/><path d="M102 22Q109 -3 140 2Q136 18 105 26" fill="#f5e7c7"/><path d="M42 38Q89 23 139 35L145 43Q99 49 48 48Z" fill="#4a6244"/></g></g></svg>';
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
 <div class="ty-cinema-suspense"><small>LE TYROLIEN · VERDICT</small><strong>${moment.kind==='fall'?'Qui va tomber ?':'Qui va monter ?'}</strong><div class="ty-cinema-cast">${cast.map(t=>`<div style="--team:${color(t)}">${alpineActor()}<b>${esc(t.name)}</b></div>`).join('')}</div></div>
 <div class="ty-cinema-shot"><div class="ty-cinema-caption"><small>${label}</small><strong>${esc(team.name)}</strong><span>${moment.kind==='fall'?'Au-delà du dernier palier':`Palier ${team.position} / ${g.levels}`}</span></div></div></div>`;
}

export function tyrolienMountain(g,esc,animate=true,puppet=false) {
  const points=g.teams.map((team,index)=>{
    const falling=team.eliminated&&(g.phase==='result'&&team.id===g.loser||g.phase==='attack'&&team.id===g.target);
    if(team.eliminated&&!falling)return '';
    const {x,y}=trackPoint(falling?g.levels:team.position,g.levels);
    const previous=trackPoint(team.position-1,g.levels);
    const climbing=g.phase==='result'&&team.id===g.loser||g.phase==='attack'&&team.id===g.target;
    const colocated=g.teams.filter(t=>!t.eliminated&&t.position===team.position);
    const lane=falling?0:colocated.findIndex(t=>t.id===team.id)-(colocated.length-1)/2;
    const label=`${team.name} · ${falling?'Éliminée':`Palier ${team.position}/${g.levels}`}`;
    return `<div class="ty-climber ${falling?'falling':climbing?'climbing':''} ${g.winner===team.id?'ty-winner':''}" aria-label="${esc(label)}"${puppet&&team.position===g.levels&&!team.eliminated?' data-at-precipice':''} style="--x:${x}%;--y:${y}%;--lane:${lane};--from-x:${previous.x}%;--from-y:${previous.y}%;--team:${team.color}">${puppet?`<span class="ty-puppet" aria-hidden="true">${alpineActor()}</span>`:'<span aria-hidden="true">🧗</span>'}<b>${esc(team.icon||'')} ${esc(team.name)}</b></div>`;
  }).join('');
  const steps=Array.from({length:g.levels+1},(_,i)=>{
    const {x,y}=trackPoint(i,g.levels);
    return `<span class="ty-step" aria-hidden="true" style="left:${x}%;bottom:${y}%">${i}</span>`;
  }).join('');
  const source=puppet&&g.phase==='attack'&&g.teams.find(team=>team.id===g.beneficiary);
  const target=source&&g.teams.find(team=>team.id===g.target);
  const route=target?attackRoute(source,target,g.levels):'';
  return `<div class="ty-mountain ty-set ${animate?'':'ty-still'}" aria-label="Positions sur la montagne">${alpineDeck(g.levels)}${steps}${route}${points}</div>`;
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
  const mountain=tyrolienMountain(g,esc);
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
   <label>Paliers<input type="number" name="levels" value="${esc(draft.levels??6)}" min="4" max="15" required></label>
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
  const final=g.phase==='finished'?`<div class="ty-final">${winner?`<h3>Classement des équipes</h3><ol>${[winner.id,...g.eliminated.slice().reverse()].map(id=>`<li>${esc(g.teams.find(team=>team.id===id)?.name)}</li>`).join('')}</ol>`:''}<h3>Classement individuel</h3><ol>${g.scores.map(score=>`<li>${esc(score.name)} · ${score.points||0}/${score.played||0} bonne(s) réponse(s)</li>`).join('')}</ol></div>`:'';
  return `<main class="ty-screen ${tv?'ty-tv':''} ${answering?'ty-player-question':''}"><header><div><h1>Le Tyrolien</h1><span>${g.round?`Manche ${g.round}`:'Blind test par équipes'}</span></div>${g.nextAt?`<strong data-ty-clock>${Math.max(0,Math.ceil((g.nextAt-Date.now())/1000))} s</strong>`:''}</header>
    ${info}${teamManager}${setup}${g.phase==='lobby'&&(host||tv)?`<div class="ty-invite">${invite}</div>`:''}
    ${g.phase!=='lobby'&&(tv||host)?mountain:''}${me?`<p>${esc(me.name)} · ${g.me.points} pt${g.me.points===1?'':'s'}${me.eliminated?' · Continuez pour le classement individuel !':''}</p>`:''}
    ${choices}${host&&g.phase==='answer'?`<p>Réponse animateur <strong data-ty-answer>${esc(g.question.answer)}</strong> · ${g.answered} réponse(s)</p>`:''}${revealed}${vote}${g.phase==='attack'?`<p>${esc(g.teams.find(team=>team.id===g.target)?.name)} monte d’un palier.</p>`:''}${answering?'':teamCards}${final}${controls}</main>`;
}

export function mountainMoment(game) {
  const g=game.mountain;
  if(game.phase==='paused') return {kind:'pause',label:'Entracte alpin'};
  if(game.phase==='finished') return {kind:'podium',label:g.winner?'Victoire au Tyrolien':'Classement final',actor:g.winner};
  if(game.phase==='lobby') return {kind:'lobby',label:'Au pied de la montagne'};
  if(game.phase!=='reveal') return {kind:'listen',label:'À l’écoute'};
  if(g.phase==='vote') return {kind:'vote',label:'Bonus d’attaque',actor:g.beneficiary};
  const attacking=g.phase==='attack';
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
  if(moment.kind==='vote'&&beneficiary){
    notes.push(`L’équipe « ${beneficiary} » a remporté quatre manches de suite. Elle vote pour choisir la cible de l’attaque.`);
  }else if(moment.kind==='attack'||moment.kind==='fall'&&moment.attacker!=null){
    if(actor&&attacker)notes.push(`L’attaque de « ${attacker} » fait monter « ${actor} » d’un palier.`);
  }else if(actor&&(moment.kind==='climb'||moment.kind==='fall')){
    notes.push(`L’équipe « ${actor} » monte d’un palier car elle termine seule dernière de la manche.`);
  }else if(moment.kind==='result'&&mountain.results.length>=2&&mountain.loser==null){
    notes.push('Égalité en dernière position : aucune équipe ne monte sur cette manche.');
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
    fall:attacker?`${attacker} attaque · ${actor} tombe`:`${actor} tombe et quitte la course par équipes`,
    attack:`${attacker} fait monter ${actor}`,
    vote:`${actor} choisit l’équipe à faire monter`,
    climb:`${actor} monte d’un palier`,
    podium:g.winner?`${actor} remporte la partie !`:'Classement des équipes',
    pause:'La manche reprend au signal de la régie.'
  }[moment.kind];
  const leaders=g.results[0];
  const tied=leaders?g.results.filter(row=>row.correct*leaders.players===leaders.correct*row.players &&
    row.totalTime*leaders.correct===leaders.totalTime*row.correct):[];
  const best=leaders?.correct&&tied.length===1?teamName(leaders.id):'';
  const clock=game.phase==='reveal'&&g.phase==='vote';
  const round=g.round||Math.max(1,g.roundsPlayed||0);
  const subject=g.teams.find(item=>item.id===moment.actor);
  const from=subject?trackPoint(subject.position-1,g.levels):{x:50,y:50};
  const to=subject?trackPoint(subject.position,g.levels):from;
  const elapsed=g.showStartedAt?Math.min(9000,Math.max(0,now-g.showStartedAt)):0;
  const mapKey=JSON.stringify([game.phase,g.phase,round,g.loser,g.target,g.winner,animate,g.showStartedAt,
    g.teams.map(item=>[item.id,item.position,item.eliminated,item.name,item.color,item.icon])]);
  const targets=g.teams.filter(item=>!item.eliminated&&item.id!==g.beneficiary);
  const vote=role==='player'&&g.phase==='vote'&&team?.id===g.beneficiary?`<div class="row">${g.voted?'Vote enregistré ✓':
    targets.map(item=>`<button class="btn ghost" data-action="mountain-vote" data-value="${esc(item.id)}">${teamName(item.id)}</button>`).join('')}</div>`:'';
  const leadersAtStop=g.winner?[g.winner]:g.teams.filter(item=>!item.eliminated).sort((a,b)=>a.position-b.position).map(item=>item.id);
  const order=[...leadersAtStop,...g.eliminated.slice().reverse()];
  const ranking=finished?`<h3>Classement des équipes</h3><div class="ty-podium">${order.map((id,i)=>
    `<div><strong>${g.winner?`${i+1}. `:''}${teamName(id)}${!g.winner&&leadersAtStop.includes(id)?' · En course à l’arrêt':''}</strong></div>`).join('')}</div>`:'';
  return `<section class="mountain-panel ${host?'mountain-desk':tv?'mountain-tv':''}">
    ${host||tv?`<header class="ty-live-header"><div><span class="eyebrow">LE TYROLIEN · MANCHE ${round}</span><h2>${moment.label}</h2></div>
     ${clock?`<div class="ty-vote-meter"><b data-ty-clock>${Math.max(0,Math.ceil((game.nextAt-Date.now())/1000))} s</b><span>${g.voteCount??Object.keys(g.votes||{}).length} / ${g.voteEligible??g.roster?.filter(player=>player.team===g.beneficiary).length??0} votes</span></div>`:''}</header>`:''}
    ${host||tv?`<div class="ty-live-map" data-moment="${moment.kind}" data-map-key="${esc(mapKey)}" style="--alpine-elapsed:${elapsed}ms;--camera-x:${(from.x+to.x)/2}%;--camera-y:${100-(from.y+to.y)/2}%">
      ${tyrolienMountain(game.phase==='paused'?{...g,phase:null}:g,esc,animate&&!finished,tv)}
      ${tv&&['climb','attack','fall','podium'].includes(moment.kind)?'<i class="ty-summit-flare" aria-hidden="true"></i>':''}
      ${tv?alpineCinema(game,esc,animate):''}
     </div>`:''}
    ${message?`<p class="ty-live-message" data-moment="${moment.kind}" role="status">${message}</p>`:''}
    ${host?mountainExplanation(game).map(note=>`<p class="ty-round-reason">${esc(note)}</p>`).join(''):''}
    ${clock?vote:''}
    ${host&&best&&game.phase==='reveal'?`<p class="ty-round-leader">Meilleure performance · <b>${best}</b></p>`:''}
    ${team?`<p class="ty-player-team" style="--team:${team.color}">${esc(team.icon)} ${teamName(team.id)} · ${position(team)}
    ${team.eliminated?' · Vous continuez pour le classement individuel !':''}</p>`:''}
    ${host||tv||finished?`<div class="ty-teams">${g.teams.map(item=>{
      const row=g.results.find(result=>result.id===item.id);
      const percent=row?Math.round(row.correct/Math.max(1,row.players)*100):null;
      const correct=percent===null?'':`<small>${row.correct}/${row.players} · ${percent} %${host&&row.correct?` · ${(row.totalTime/row.correct/1000).toFixed(2)} s en moyenne`:''}</small>
       <meter min="0" max="100" value="${percent}" aria-label="Réussite de ${teamName(item.id)}">${percent} %</meter>`;
      const members=host&&game.phase==='playing'?g.roster?.filter(player=>player.team===item.id):null;
      const received=members?.filter(player=>game.answers?.[player.id]?.attempts).length;
      const progress=members?`<small>${received} / ${members.length} réponses · ${members.length-received} en attente</small>`:'';
      const votes=host&&['vote','attack'].includes(g.phase)&&item.id!==g.beneficiary?`<small>${g.tallies?.[item.id]||0} vote(s)</small>`:'';
      return `<div style="--team:${item.color}"><strong>${esc(item.icon)} ${teamName(item.id)}</strong><small>${position(item)}${g.bonuses?` · Série ${item.streak}/4`:''}</small>${progress}${correct}${votes}</div>`;
    }).join('')}</div>`:''}
    ${ranking}</section>`;
}
