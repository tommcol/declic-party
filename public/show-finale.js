// Present the existing ranking without changing rank, score or winner.
const keys=new WeakMap();
export function finalePlan(count,{overall=false}={}){
 const n=Math.max(0,Math.min(6,Number.isInteger(count)?count:0));
 // The last place shown appears first; the first card is the last to rise.
 return Array.from({length:n},(_,i)=>({index:i,delay:180+(n-1-i)*150,duration:overall?740:620}));
}
// Read the current world from the persistent TV backdrop, never from ranking data.
function medalEntrance(world,first){
 const poses={
  studio:'translateY(48px) scale(.92)',
  disco:'translateY(28px) scale(.72) rotate(-5deg)',
  chronology:'translateX(-65px) scale(.94)',
  duel:'translateX(65px) skewX(-7deg)',
  cinema:'translateY(55px) scale(.88)',
  gallery:'perspective(1000px) rotateY(-32deg) scale(.9)',
  arena:'translateY(65px) scale(.83)',
  chain:'translateY(-42px) scale(.92)',
  laboratory:'translateX(38px) scale(.85)'
 };
 return [
  {opacity:.05,transform:poses[world]||'translateY(36px) scale(.93)',filter:'brightness(.7)'},
  {opacity:1,transform:first?'translateY(-7px) scale(1.035)':'translateY(-3px) scale(1.01)',filter:first?'brightness(1.24)':'brightness(1.1)',offset:.74},
  {opacity:1,transform:'none',filter:'none'}
 ];
}
export function playFinale(root,{key,overall=false,interrupted=false,reduced=false}={}){
 if(!root||reduced||interrupted||typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 const podium=root.querySelector('.stage .podium');
 const title=root.querySelector('.tv-game-ceremony .stage h1,.evening-ceremony .stage h1');
 if(!title||!key||keys.get(root)===key)return false;
 const world=overall?'plateau':root.previousElementSibling?.dataset.showScene;
 const cards=podium?[...podium.children].slice(0,6):[];
 keys.set(root,key);
 podium?.classList.add('show-champions');
 if(overall)podium?.classList.add('show-champions-overall');
 title.animate([
  {opacity:.25,clipPath:'inset(0 100% 0 0)'},
  {opacity:1,clipPath:'inset(0)'}
 ],{duration:680,easing:'cubic-bezier(.16,.76,.24,1)'});
 const plan=finalePlan(cards.length,{overall});
 for(const item of plan){
  const card=cards[item.index],rank=card.dataset.medalRank;
  const first=rank?rank==='1':item.index===0;
  const cue=rank?plan[cards.findIndex(row=>row.dataset.medalRank===rank)]:item;
  card.classList.add('show-medalist');
  if(first)card.classList.add('show-medalist-first');
  card.animate(medalEntrance(world,first),{duration:item.duration,delay:cue.delay,fill:'backwards',easing:'cubic-bezier(.16,.76,.24,1)'});
 }
 return true;
}
export function clearFinale(root){keys.delete(root);}
