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
  'kenney-steel-final': ['Finale steel', 'jingles_STEEL01.ogg', 'jingles']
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
