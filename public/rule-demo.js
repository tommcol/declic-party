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
 tyrolien:[['Répondez','Toutes les équipes jouent','♫'],['Classement','Le dernier monte, sauf égalité parfaite ou tous justes','↑'],['Suite','Au-delà du sommet : la chute','↓']]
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
 tyrolien:'Jouez individuellement (2 à 6 concurrents) ou en équipes. Restez le plus bas possible. Le dernier concurrent ou la dernière équipe monte d’un palier, sauf si tout le monde a répondu juste ou si les derniers sont parfaitement à égalité. Au-delà du dernier palier, c’est la chute. Avec les attaques activées, quatre premières places de suite permettent de faire monter un adversaire. Les éliminés peuvent continuer hors compétition.'
};
const GAME_EXAMPLES={"blind":"Exemple : vous reconnaissez Envole-moi. Touchez la case du titre ; attendez la révélation et vos points.","bingo":"Exemple : choisissez la bonne réponse au QCM, même si le titre ne figure pas sur votre carton. À la révélation, la case est cochée si le titre figure sur votre carton, même si vous vous trompez.","timeline":"Exemple : le titre de référence date de 1982. Écoutez le nouveau morceau puis choisissez avant ou après 1982.","coversQuiz":"Exemple : vous entendez la reprise de Hallelujah par Jeff Buckley. Retrouvez Leonard Cohen, l’interprète original.","soundtrack":"Exemple : écoutez un générique et choisissez l’œuvre correspondante.","chain":"Exemple : vous répondez correctement et gagnez des points à risque. Sécurisez-les avant la prochaine réponse. À la fin du cycle, votez.","covers":"Exemple : écoutez le titre, puis touchez la pochette A, B, C ou D qui correspond.","survival":"Exemple : une mauvaise réponse vous coûte une vie. Vous pouvez encore jouer hors classement après élimination.","tyrolien":"Exemple : les équipes répondent aux mêmes questions. La dernière monte d’un palier. Quatre premières places peuvent débloquer une attaque."};
export function gameRuleSummary(id){return GAME_RULES[id]||'Écoutez les extraits, répondez selon les règles affichées et suivez votre score.';}
export function gameExample(id){return GAME_EXAMPLES[id]||'';}

// Credit labels are independent of playback and never point at a local file.
export function recordingCredit(question){
 if(question?.provider==='MP3 local')return {label:'Extrait issu de la bibliothèque MP3 locale'};
 if(question?.provider!=='Deezer')return null;
 const link=typeof question.link==='string'&&/^https:\/\/www\.deezer\.com\//.test(question.link)?question.link:null;
 return {label:'Extrait fourni par Deezer',...(link?{link}:{})};
}
