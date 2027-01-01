// Fictitious, presentation-only examples. No game state, audio or network actions.
export const RULE_DEMOS={
 blind:[['Écoutez','Un extrait musical','♫'],['Choisissez','A · B · C · D','ABCD'],['Révélation','Bonne réponse et points','✓']],
 bingo:[['Écoutez','Un titre est diffusé','♫'],['Répondez','QCM, même hors carton','ABCD'],['Révélation','Titre tiré coché, même en cas d’erreur','▤']],
 timeline:[['Écoutez','Une chanson à dater','♫'],['Placez','Avant ou après 1982','↔'],['Révélation','Le titre rejoint la frise','1982']],
 covers:[['Écoutez','Un titre est diffusé','♫'],['Choisissez','Parmi quatre pochettes','▣'],['Révélation','La bonne pochette apparaît','✓']],
 coversQuiz:[['Écoutez','Une reprise est diffusée','♫'],['Identifiez','L’interprète original','A/B'],['Révélation','Les deux versions réunies','♫']],
 soundtrack:[['Écoutez','Un générique','♫'],['Identifiez','Film, série ou émission','▣'],['Révélation','L’œuvre apparaît','✓']],
 survival:[['Répondez','Une question musicale','♫'],['Verdict','Une erreur coûte une vie','♥ ♥'],['Continuez','Même éliminé, jouez hors classement','♥']],
 chain:[['Répondez','Gagnez des points à risque','+'],['Sécurisez','Mettez vos points à l’abri','▣'],['Votez','Quand le vote est ouvert','✓']],
 tyrolien:[['Répondez','Toutes les équipes jouent','♫'],['Classement','Une erreur ? Le plus lent parmi ceux qui ont faux monte.','↑'],['Suite','Au-delà du sommet : la chute','↓']]
};
export function ruleDemoSteps(id){return RULE_DEMOS[id]||[];}

const GAME_RULES={
 blind:'Écoutez un extrait et retrouvez le titre, l’artiste ou les deux selon le mode choisi. Répondez en QCM, à l’écrit ou au buzzer selon la configuration.',
 bingo:'Chaque carton contient 16 titres parmi 40. Répondez au QCM à chaque extrait : 50 points et jusqu’à 50 de rapidité si le titre est sur votre carton, 20 points si vous le reconnaissez hors carton, zéro point de réponse en cas d’erreur ou d’absence. Le titre tiré est coché sur chaque carton qui le contient, même en cas d’erreur ou d’absence de réponse. Bonus : 100, 150, 200 et 300 points pour les trois premiers paliers et le carton plein.',
 timeline:'Placez un titre entre les chansons déjà datées. En collectif, la frise commune avance à chaque révélation ; en individuel, chaque joueur construit sa frise.',
 coversQuiz:'En mode normal, écoutez la reprise et retrouvez son interprète original. En mode inverse, écoutez l’original et retrouvez l’interprète de la reprise. En mode mélangé, les deux types de question alternent lorsque les enregistrements sont disponibles.',
 soundtrack:'Écoutez un générique et choisissez le film, la série ou l’émission dont il vient.',
 chain:'Six extraits par cycle. Les bonnes réponses valent 80, 90, 100, 110, 120 puis 130 points. Sécurisez vos points pendant la révélation, avant la prochaine écoute. Une erreur ou une absence fait perdre les points encore à risque. À la fin d’un cycle, s’il reste plus de deux candidats et d’autres extraits à jouer, votez pour éliminer un candidat. Après élimination, continuez à jouer pour vos points personnels hors compétition.',
 covers:'Écoutez l’extrait et choisissez la bonne pochette parmi quatre images.',
 survival:'Gardez vos vies en répondant juste. Une erreur ou une absence coûte une vie, sauf protection active. Le temps de réponse est plafonné à 30 secondes pour les cinq premières manches, puis 20, 10 et 5 secondes. En cas de départage, la justesse puis la rapidité priment. Après élimination, continuez à jouer hors compétition.',
 tyrolien:'Jouez individuellement (2 à 6 concurrents) ou en équipes. Restez le plus bas possible. Parmi ceux qui ont fait une erreur, le plus lent monte d’un palier. En équipe, une seule erreur suffit et le temps moyen de tous les membres compte. Une absence de réponse vaut le temps maximal. En cas d’égalité, le jeu tire au sort. Si tout le monde a répondu juste ou si personne ne répond, personne ne monte. Au-delà du dernier palier, c’est la chute. Avec les attaques activées, quatre premières places de suite permettent de faire monter un adversaire. Les éliminés peuvent continuer hors compétition.'
};
const GAME_EXAMPLES={"blind":"Exemple : vous reconnaissez Envole-moi. Touchez la case du titre ; attendez la révélation et vos points.","bingo":"Exemple : choisissez la bonne réponse au QCM, même si le titre ne figure pas sur votre carton. À la révélation, la case est cochée si le titre figure sur votre carton, même si vous vous trompez.","timeline":"Exemple : le titre de référence date de 1982. Écoutez le nouveau morceau puis choisissez avant ou après 1982.","coversQuiz":"Exemple : vous entendez la reprise de Hallelujah par Jeff Buckley. Retrouvez Leonard Cohen, l’interprète original.","soundtrack":"Exemple : écoutez un générique et choisissez l’œuvre correspondante.","chain":"Exemple : vous répondez correctement et gagnez des points à risque. Sécurisez-les avant la prochaine réponse. À la fin du cycle, votez.","covers":"Exemple : écoutez le titre, puis touchez la pochette A, B, C ou D qui correspond.","survival":"Exemple : une mauvaise réponse vous coûte une vie. Vous pouvez encore jouer hors classement après élimination.","tyrolien":"Exemple : les équipes répondent aux mêmes questions. Les Bleus et les Rouges se trompent. Les Rouges sont plus lents en moyenne, ils montent seuls. Quatre premières places peuvent débloquer une attaque."};
export function gameRuleSummary(id){return GAME_RULES[id]||'Écoutez les extraits, répondez selon les règles affichées et suivez votre score.';}
export function gameExample(id){return GAME_EXAMPLES[id]||'';}

// Credit labels are independent of playback and never point at a local file.
export function recordingCredit(question){
 if(question?.provider==='MP3 local')return {label:'Extrait issu de la bibliothèque MP3 locale'};
 if(question?.provider!=='Deezer')return null;
 const link=typeof question.link==='string'&&/^https:\/\/www\.deezer\.com\//.test(question.link)?question.link:null;
 return {label:'Extrait fourni par Deezer',...(link?{link}:{})};
}

// Les trois temps de la démonstration sont indépendants du chrono du jeu.
export function ruleFrame(cue,now){
 if(!cue)return -1;
 if(!cue.running)return cue.step;
 const step=cue.step+Math.floor(Math.max(0,now-cue.at)/6000);
 return step<3?step:-1;
}

export function ruleGuide(game){
 const id=game.musicGame,q=game.question||game.questions?.[game.index],opts=game.settings||{};
 const target={artist:'l’artiste',both:'le titre et l’artiste',artistTitle:'le titre'}[q?.target]||'le titre';
 const buzz=game.mode==='usb'||game.input==='buzzer';
 const choice=buzz?'Buzzez, puis donnez votre réponse à voix haute.':game.input==='text'?'Écrivez votre réponse et validez.':'Touchez la bonne réponse avant la fin du chrono.';
 const year=game.timelineCards?.[0]?.year||opts.timelineAnchor?.year;
 const lives=opts.survivalLives;
 const guides={
  blind:[['♫','Écoutez','Un extrait va démarrer.'],[buzz?'●':game.input==='text'?'Aa':'A B C D','Trouvez '+target,choice],['★','Marquez des points','Découvrez la solution et votre score à la révélation.']],
  bingo:[['♫','À chaque extrait','Répondez même si le titre manque sur votre carton.'],['▦','La case se coche','Si le titre est sur votre carton, même en cas d’erreur.'],['★','Visez le carton plein','Une bonne réponse rapporte des points en plus des lignes.']],
  timeline:[['♫','Écoutez','Repérez le style et l’époque du morceau.'],['↔','Placez le titre',year?'Avant ou après '+year+' ? Touchez le bon emplacement.':'Touchez le bon emplacement entre les années.'],['✓','Vérifiez la date',(game.timelineMode||opts.timelineMode)==='individual'?'Construisez votre propre frise.':'La frise commune avance à la révélation.']],
  covers:[['♫','Écoutez','Reconnaissez le morceau.'],['▣','Observez','Comparez les quatre pochettes.'],['✓','Faites votre choix','Touchez la bonne image avant la fin du chrono.']],
  coversQuiz:[['♫','Écoutez','Une version du morceau va jouer.'],['⇄','Changez de version','Suivez la consigne pour identifier l’autre interprète.'],['✓','Répondez','Touchez son nom, puis découvrez les deux versions.']],
  survival:[['♥',lives?lives+' vie'+(lives>1?'s':'')+' au départ':'Gardez vos vies',choice],['−1','Attention au chrono','Sans protection, une erreur ou une absence coûte une vie.'],['★','Restez en jeu','À zéro vie, continuez hors classement.']],
  chain:[[opts.chainCycle===3?'+':'+80','Gagnez des points','Une erreur ou une absence efface les points à risque.'],['▣','Sécurisez',opts.chainCycle===3?'Sécurisez pendant l’écoute, avant de répondre.':'À la révélation, touchez « Sécuriser » avant l’extrait suivant.'],['✓','Votez','Quand le vote s’ouvre, choisissez qui éliminer.']],
  tyrolien:[['♫','Restez en bas',game.mountain?.individual?'Répondez vite et juste.':'Chacun répond pour son équipe.'],['↑','Qui monte ?',game.mountain?.individual?'Le plus lent parmi ceux qui ont faux.':'L’équipe la plus lente en moyenne parmi celles qui ont fait une erreur.'],['↓','Évitez la chute','Au-delà du sommet, vous êtes éliminés.'+(game.mountain?.bonuses?' Quatre victoires de suite permettent une attaque.':'')]]
 };
 return guides[id]||ruleDemoSteps(id).map(([title,detail,icon])=>[icon,title,detail]);
}

// Illustrations fictives, sans dépendance au contenu des questions.
function lessonSymbol(id,index,icon,esc){
 const symbols={
  'A B C D':'<path d="M7 6h32v18H7z M7 32h32v18H7z M47 32h32v18H47z"/><rect class="mark" x="47" y="6" width="32" height="18" rx="3" fill="currentColor"/><path stroke="#102a40" d="m55 14 6 6 11-11"/>',
  '♫':'<path d="M29 40V13l35-8v27M29 21l35-8"/><g class="mark" fill="currentColor"><ellipse cx="20" cy="42" rx="9" ry="6"/><ellipse cx="55" cy="34" rx="9" ry="6"/></g>',
  '↑':'<path d="M3 47h25V34h24V21h26"/><circle class="climb" fill="currentColor" cx="16" cy="37" r="6"/>',
  '↓':'<path d="m3 43 23-33h25v37"/><circle class="drop" fill="currentColor" cx="64" cy="10" r="6"/>',
  '↔':'<path d="M5 32h76M12 24v16m62 0V24"/><path class="mark" fill="currentColor" d="m43 38-9-15a10 10 0 1 1 18 0z"/>',
  '▦':'<path d="M19 4h48v48H19z M35 4v48m16 0V4M19 20h48m0 16H19"/><path class="mark" fill="currentColor" d="M37 22h12v12H37z"/>',
  '⇄':'<path class="mark" d="M10 15h64L63 5m11 10L63 25M76 41H12l11-10M12 41l11 10"/>'
 };
 if(id==='covers'&&index===1)symbols[icon]='<path d="M5 11h34v34H5zM47 11h34v34H47z"/><circle class="mark" cx="22" cy="28" r="10"/><path d="m50 41 13-21 14 21z"/>';
 if(id==='chain'&&index===1)symbols[icon]='<rect x="25" y="23" width="36" height="28" rx="4"/><path class="mark" d="M32 22v-6a11 11 0 0 1 22 0v6M43 35v6"/>';
 return symbols[icon]?`<svg viewBox="0 0 86 56" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${symbols[icon]}</svg>`:esc(icon);
}

export function ruleBoard(game,name,esc,phone=false){
 const steps=ruleGuide(game);
 const blindTarget={artist:'Artiste',both:'Titre et artiste',artistTitle:'Titre'}[(game.question||game.questions?.[game.index])?.target]||'Titre';
 const labels={
  blind:['Extrait musical',game.mode==='usb'||game.input==='buzzer'?'Buzzer':game.input==='text'?'Réponse écrite':blindTarget,'Points'],
  bingo:['Extrait musical','Case automatique','Carton plein'],
  timeline:['Extrait musical','Ordre chronologique','Année de sortie'],
  covers:['Extrait musical','Quatre pochettes','Une seule réponse'],
  coversQuiz:['Extrait musical','Autre version','Interprète'],
  survival:[game.settings?.survivalLives?steps[0][1]:'Vies','Perte de vie','Dernier survivant'],
  chain:['Points en jeu','Mise en sécurité','Vote'],
  tyrolien:['Départ en bas','Une erreur ? Gare au chrono !','Chute après le sommet']
 }[game.musicGame];
 const rows=steps.map(([icon,title],i)=>`<article data-cue="${i}"><span aria-hidden="true">${lessonSymbol(game.musicGame,i,icon,esc)}</span><div><strong>${esc(labels?.[i]||title)}</strong></div></article>`).join('');
 const details=game.musicGame==='blind'||game.musicGame==='chain'&&game.settings?.chainCycle===3?steps.map(s=>s[2]).join(' '):gameRuleSummary(game.musicGame)
  .replace('Avec les attaques activées, quatre premières places de suite permettent de faire monter un adversaire.',game.mountain?.bonuses?'Quatre premières places de suite permettent de faire monter un adversaire.':'');
 return `<section class="lesson ${phone?'lesson-phone':'lesson-tv'}" data-lesson="${esc(game.musicGame)}">
 <header>LES RÈGLES DU JEU</header><h1>${esc(name)}</h1><div class="lesson-steps">${rows}</div>
 ${phone?`<details data-personal-detail="rules"><summary>Règles détaillées</summary><p>${esc(details)}</p></details>`:''}
 </section>`;
}
