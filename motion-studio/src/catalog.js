const worlds = {
  grand: ['Le Grand Soir', 'Soirée Déclic Party', '#f4c274', '#bd433e', 'Quel est ce titre ?', ['Minuit solaire','Écho de velours','Nuit orange','Les grands vents']],
  blind: ['Grand Studio', 'Blind test', '#ffcf83', '#5bcce9', 'Quel est ce titre ?', ['Minuit solaire','Écho de velours','Nuit orange','Les grands vents']],
  disco: ['Studio 54', 'Bingo musical', '#ffa55f', '#f85e95', 'Retrouvez le titre sur votre carton', ['Minuit solaire','Fièvre disco','Or lumière','Samedi soir']],
  chrono: ['Chronoscope', 'Frise musicale', '#f8cc90', '#67d6d5', 'Où placer « Minuit solaire » ?', ['1987','1979','1994','2005']],
  vinyl: ['Vinyl Factory', 'La bonne pochette', '#eea36c', '#73e0be', 'Quelle pochette correspond à l’extrait ?', ['Prisme','Onde','Éclipse','Orbite']],
  pulse: ['Impulsion', 'Une seconde pour trouver', '#79edff', '#ed967a', 'Une seconde. Quel titre ?', ['Minuit solaire','Écho de velours','Vertige','Après l’orage']],
  arena: ['Last One Standing', 'Dernier survivant', '#ffad70', '#e14d46', 'Quelle est la bonne réponse ?', ['Minuit solaire','Écho de velours','Nuit orange','Les grands vents']],
  chain: ['La Forge', 'Maillon faible', '#f4895b', '#a8c0ce', 'Quel est ce titre ?', ['Minuit solaire','Écho de velours','Nuit orange','Les grands vents']],
  cinema: ['Ciné Palace', 'Cinéma musical', '#ffcc86', '#bd463d', 'De quel film vient ce thème ?', ['L’Orchestre des ombres','Le Dernier Écran','Mélodie pour Mars','La Nuit des lucioles']],
  duel: ['Battle Stage', 'Reprises', '#faaf74', '#73dffc', 'Qui interprète cette version ?', ['Les Étoiles de Verre','Iris Mont','Radio Saphir','Studio Atlas']],
  tyrolien: ['Le Tyrolien', 'Tyrolien', '#a5eaff', '#ffc692', 'Quel titre vous garde dans la course ?', ['Minuit solaire','Écho de velours','Nuit orange','Les grands vents']]
};

const groups = {
  'Accueil et présentation': [
    ['opening','Générique d’ouverture','title'],['logo','Apparition du logo','title'],
    ['join','Arrivée d’un joueur','people'],['crowd','Arrivées simultanées','people'],['avatar','Apparition d’un avatar','people'],
    ['teams','Présentation des équipes','people'],['intro','Présentation du jeu','title'],['rules','Présentation des règles','rules'],
    ['universe','Transition entre univers','title'],['playlist','Sélection d’une playlist','cards'],['wheel','Roulette','wheel']
  ],
  'Déroulement d’une manche': [
    ['round','Introduction de manche','title'],['question','Apparition de la question','question'],['choices','Apparition des propositions','choices'],
    ['countdown','Décompte','clock'],['excerpt','Démarrage de l’extrait','wave'],['visualizer','Visualisation musicale','wave'],
    ['answers','Réception des réponses','meter'],['progress','Progression des réponses','meter'],['fast','Joueur le plus rapide','people'],
    ['seconds','Dernières secondes','clock'],['closed','Fermeture des réponses','title'],['suspense','Suspense avant révélation','clock']
  ],
  'Révélation et résultats': [
    ['correct','Bonne réponse','verdict'],['wrong','Mauvaise réponse','verdict'],['artist','Révélation de l’artiste','reveal'],
    ['track','Révélation du titre','reveal'],['year','Révélation de l’année','reveal'],['cover','Apparition d’une pochette','cover'],
    ['distribution','Répartition des réponses','bars'],['histogram','Histogrammes animés','bars'],['points','Attribution des points','score'],
    ['bonus','Bonus','score'],['streak','Série de bonnes réponses','score'],['award','Distinction','people'],['record','Record','score']
  ],
  'Compétition et cérémonie': [
    ['ranking','Classement animé','rank'],['overtake','Dépassement','rank'],['comeback','Remontée spectaculaire','rank'],
    ['leader','Changement de leader','rank'],['tie','Égalité','rank'],['out','Élimination','people'],['qualify','Qualification','people'],
    ['win','Victoire','podium'],['podium','Podium','podium'],['awards','Remise des distinctions','podium'],
    ['end','Fin du jeu','title'],['break','Entracte','wave'],['closing','Clôture de la soirée','title']
  ],
  'Mécaniques des jeux': [
    ['spot','Projecteurs du Grand Studio','feature','blind'],['bingo','Ligne et colonne complétées','feature','disco'],
    ['timeline','Insertion sur la frise','feature','chrono'],['flip','Retournement des pochettes','feature','vinyl'],
    ['impulse','Impulsion d’une seconde','feature','pulse'],['lives','Vies et duel final','feature','arena'],
    ['bank','Chaîne et points sécurisés','feature','chain'],['projection','Ouverture du rideau','feature','cinema'],
    ['versions','Originale et reprise','feature','duel'],['climb','Montée, attaque et chute','feature','tyrolien']
  ]
};
const events = Object.fromEntries(Object.values(groups).flat().map(([id,...spec])=>[id,spec]));
const feature = Object.keys(events).filter(id=>events[id][2]);
const variants = [['iris','Iris de scène'],['shutter','Volets de projection'],['runway','Travelling latéral']];
const methods = [['parallax','Travelling 2,5D'],['live','Effets en temps réel'],['video','Boucle vidéo'],['reactive','Réactif musique et jeu'],['hybrid','Décor hybride']];
const quality = {light:[.5,35,30],standard:[.75,90,60],high:[1,165,60]};
const durations = {excerpt:6, countdown:4, answers:5, suspense:3, podium:6, opening:6, wheel:5, outro:4, climb:7, versions:6};
const rules = {
  grand:'Un extrait, des réponses, puis une révélation collective.', blind:'Identifiez le titre ou l’artiste de l’extrait.',
  disco:'Cochez les titres entendus. Complétez des lignes ou des colonnes.', chrono:'Replacez les morceaux dans l’ordre chronologique.',
  vinyl:'Associez l’extrait à la bonne pochette.', pulse:'Identifiez la musique à partir d’une seconde d’écoute.',
  arena:'Gardez vos vies pour rester en jeu.', chain:'Enchaînez les bonnes réponses et sécurisez vos points.',
  cinema:'Retrouvez le film ou la série à partir de sa musique.', duel:'Reconnaissez la version ou l’artiste qui l’interprète.',
  tyrolien:'En QCM, l’équipe dernière monte d’un palier. Quatre premières places consécutives déclenchent un vote d’attaque. Chute au septième déplacement.'
};
const round = ['round','question','choices','countdown','excerpt','answers','suspense','closed','track','points','ranking'];
const show = game => [
  'universe','intro','rules',...round,feature.find(id=>events[id][2]===game) || 'histogram',
  'round','question','excerpt','answers','closed','track','points','ranking','end','podium'
].map(id=>[game,id]);
const evening = () => [
  ['grand','opening'],['grand','crowd'],['grand','teams'],['grand','wheel'],
  ...Object.keys(worlds).filter(key=>key!=='grand').flatMap(key=>[[key,'intro'],[key,feature.find(id=>events[id][2]===key)],[key,'track']]),
  ['grand','ranking'],['grand','awards'],['grand','podium'],['grand','closing']
];
