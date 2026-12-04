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
