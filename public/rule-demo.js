// Fictitious, presentation-only examples. No game state, audio or network actions.
export const RULE_DEMOS={
 blind:[['Écoutez','Un extrait musical','♫'],['Choisissez','A · B · C · D','ABCD'],['Révélation','Bonne réponse et points','✓']],
 bingo:[['Écoutez','Un titre est diffusé','♫'],['Répondez','QCM, même hors carton','ABCD'],['Révélation','Titre tiré coché, même en cas d’erreur','▤']],
 timeline:[['Écoutez','Une chanson à dater','♫'],['Placez','Avant ou après 1982','↔'],['Révélation','Le titre rejoint la frise','1982']],
 covers:[['Écoutez','Un titre est diffusé','♫'],['Choisissez','Parmi quatre pochettes','▣'],['Révélation','La bonne pochette apparaît','✓']],
 coversQuiz:[['Écoutez','Une reprise est diffusée','♫'],['Identifiez','L’interprète original','A/B'],['Révélation','Les deux versions réunies','♫']],
 soundtrack:[['Écoutez','Un générique','♫'],['Identifiez','Film, série ou émission','▣'],['Révélation','L’œuvre apparaît','✓']],
 survival:[['Répondez','Une question musicale','♫'],['Verdict','Une erreur coûte une vie','♥ ♥'],['Continuez','Restez en lice','♥']],
 chain:[['Répondez','Gagnez des points à risque','+'],['Sécurisez','Mettez vos points à l’abri','▣'],['Votez','Quand le vote est ouvert','✓']],
 tyrolien:[['Répondez','Toutes les équipes jouent','♫'],['Classement','La dernière monte d’un palier','↑'],['Suite','Au-delà du sommet : la chute','↓']]
};
export function ruleDemoSteps(id){return RULE_DEMOS[id]||[];}
