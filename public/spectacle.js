export const SHOW_EFFECTS = Object.freeze({
  applause: 'Applaudissements',
  suspense: 'Suspense',
  celebration: 'Célébration',
  reveal: 'Révélation',
  spotlight: 'Projecteurs',
  opening: 'Générique',
  podium: 'Podium',
  card: 'À l’antenne'
});

export const CARTOUCHEUR_BANKS=Object.freeze({
  standard:'Grand Soir',kenney:'Effets Kenney',jingles:'Jingles musicaux',
  impact:'Impacts et cloches',cards:'Cartes et placements',atmosphere:'Transitions et textures'
});

function sampleVariants(bank,label,files){
  return Object.fromEntries(files.map(file=>{
    const stem=file.slice(0,-4),number=stem.match(/\d+$/)?.[0];
    const cue='kenney-'+stem.toLowerCase().replaceAll('_','-');
    return [cue,[number?`${label} ${number.padStart(2,'0')}`:label,file,bank]];
  }));
}

export const CARTOUCHEUR_SAMPLES = Object.freeze({
  'kenney-open': ['Ouverture', 'open_001.ogg'],
  'kenney-question': ['Question', 'question_001.ogg'],
  'kenney-confirm': ['Confirmation', 'confirmation_001.ogg'],
  'kenney-error': ['Erreur', 'error_001.ogg'],
  'kenney-close': ['Fermeture', 'close_001.ogg'],
  'kenney-pluck': ['Corde pincée', 'pluck_001.ogg'],
  'kenney-scratch': ['Scratch', 'scratch_001.ogg'],
  'kenney-reward': ['Récompense', 'maximize_001.ogg'],
  'kenney-hit-short': ['Top plateau', 'jingles_HIT00.ogg', 'jingles'],
  'kenney-hit-verdict': ['Accord de verdict', 'jingles_HIT02.ogg', 'jingles'],
  'kenney-pizzi-mark': ['Repère', 'jingles_PIZZI00.ogg', 'jingles'],
  'kenney-pizzi-progress': ['Progression pizzicato', 'jingles_PIZZI01.ogg', 'jingles'],
  'kenney-sax-accent': ['Accent saxophone', 'jingles_SAX00.ogg', 'jingles'],
  'kenney-sax-break': ['Interlude saxophone', 'jingles_SAX01.ogg', 'jingles'],
  'kenney-steel-cue': ['Relance steel', 'jingles_STEEL00.ogg', 'jingles'],
  'kenney-steel-final': ['Finale steel', 'jingles_STEEL01.ogg', 'jingles'],
  ...sampleVariants('kenney', 'Confirmation', ['confirmation_002.ogg', 'confirmation_003.ogg', 'confirmation_004.ogg']),
  ...sampleVariants('kenney', 'Erreur', ['error_002.ogg', 'error_003.ogg', 'error_004.ogg']),
  ...sampleVariants('kenney', 'Top de décompte', ['tick_001.ogg', 'tick_002.ogg', 'tick_004.ogg']),
  ...sampleVariants('kenney', 'Question', ['question_002.ogg', 'question_003.ogg', 'question_004.ogg']),
  ...sampleVariants('kenney', 'Sélection', ['click_001.ogg', 'click_002.ogg', 'click_003.ogg', 'click_004.ogg', 'click_005.ogg']),
  ...sampleVariants('kenney', 'Ouverture', ['open_002.ogg', 'open_003.ogg', 'open_004.ogg']),
  ...sampleVariants('kenney', 'Fermeture', ['close_002.ogg', 'close_003.ogg', 'close_004.ogg']),
  ...sampleVariants('kenney', 'Corde pincée', ['pluck_002.ogg']),
  ...sampleVariants('jingles', 'Accent de plateau', ['jingles_HIT01.ogg', 'jingles_HIT03.ogg', 'jingles_HIT04.ogg']),
  ...sampleVariants('jingles', 'Accent électronique', ['jingles_NES00.ogg', 'jingles_NES01.ogg', 'jingles_NES02.ogg', 'jingles_NES03.ogg', 'jingles_NES04.ogg']),
  ...sampleVariants('jingles', 'Pizzicato', ['jingles_PIZZI02.ogg', 'jingles_PIZZI03.ogg', 'jingles_PIZZI04.ogg']),
  ...sampleVariants('jingles', 'Saxophone', ['jingles_SAX02.ogg', 'jingles_SAX03.ogg', 'jingles_SAX04.ogg']),
  ...sampleVariants('jingles', 'Steel', ['jingles_STEEL02.ogg', 'jingles_STEEL03.ogg', 'jingles_STEEL04.ogg']),
  ...sampleVariants('impact', 'Cloche', ['impactBell_heavy_000.ogg', 'impactBell_heavy_001.ogg', 'impactBell_heavy_002.ogg', 'impactBell_heavy_003.ogg', 'impactBell_heavy_004.ogg']),
  ...sampleVariants('impact', 'Métal', ['impactMetal_heavy_000.ogg', 'impactMetal_heavy_001.ogg', 'impactMetal_heavy_002.ogg', 'impactMetal_heavy_003.ogg', 'impactMetal_heavy_004.ogg']),
  ...sampleVariants('impact', 'Bois', ['impactWood_medium_000.ogg', 'impactWood_medium_001.ogg', 'impactWood_medium_002.ogg', 'impactWood_medium_003.ogg', 'impactWood_medium_004.ogg']),
  ...sampleVariants('impact', 'Impact feutré', ['impactSoft_medium_000.ogg', 'impactSoft_medium_001.ogg', 'impactSoft_medium_002.ogg', 'impactSoft_medium_003.ogg', 'impactSoft_medium_004.ogg']),
  ...sampleVariants('cards', 'Carte posée', ['cardPlace1.ogg', 'cardPlace2.ogg', 'cardPlace3.ogg', 'cardPlace4.ogg']),
  ...sampleVariants('cards', 'Carte glissée', ['cardSlide1.ogg', 'cardSlide2.ogg', 'cardSlide3.ogg', 'cardSlide4.ogg', 'cardSlide5.ogg', 'cardSlide6.ogg', 'cardSlide7.ogg', 'cardSlide8.ogg']),
  ...sampleVariants('cards', 'Éventail de cartes', ['cardFan1.ogg', 'cardFan2.ogg']),
  ...sampleVariants('cards', 'Mélange de cartes', ['cardShuffle.ogg']),
  ...sampleVariants('atmosphere', 'Porte ouverte', ['doorOpen_000.ogg', 'doorOpen_001.ogg', 'doorOpen_002.ogg']),
  ...sampleVariants('atmosphere', 'Porte fermée', ['doorClose_000.ogg', 'doorClose_001.ogg', 'doorClose_002.ogg']),
  ...sampleVariants('atmosphere', 'Texture électronique', ['computerNoise_000.ogg', 'computerNoise_001.ogg', 'computerNoise_002.ogg', 'computerNoise_003.ogg']),
});

export function cartoucheurSampleUrl(cue) {
  return Object.hasOwn(CARTOUCHEUR_SAMPLES,cue)?'/cartoucheur-audio/'+CARTOUCHEUR_SAMPLES[cue][1]:null;
}

export function normalizeShowCue(message) {
  const {effect, title, detail, distribution} = message;
  if (!Object.hasOwn(SHOW_EFFECTS, effect)) return null;
  const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
  const heading = effect === 'card' ? text(title, 80) : effect === 'opening' ? 'Le Grand Soir' : SHOW_EFFECTS[effect];
  if (!heading) return null;
  return {
    type: 'spectacle',
    effect,
    title: heading,
    detail: ['card', 'podium'].includes(effect) ? text(detail, 160) : '',
    ...(effect==='card'&&Array.isArray(distribution)&&distribution.length===4&&
      distribution.every(count=>Number.isInteger(count)&&count>=0&&count<=300)&&
      distribution.reduce((sum,count)=>sum+count,0)<=300?{distribution}: {})
  };
}
