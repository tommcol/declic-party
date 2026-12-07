// Present the existing ranking without changing rank, score or winner.
const keys=new WeakMap();
export function finalePlan(count,{overall=false}={}){
 const n=Math.max(0,Math.min(6,Number.isInteger(count)?count:0));
 // The last place shown appears first; the first card is the last to rise.
 return Array.from({length:n},(_,i)=>({index:i,delay:180+(n-1-i)*150,duration:overall?740:620}));
}
export function playFinale(root,{key,overall=false,interrupted=false,reduced=false}={}){
 if(!root||reduced||interrupted||typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 const podium=root.querySelector('.stage .podium');
 if(!podium||!key||keys.get(root)===key)return false;
 const cards=[...podium.children].slice(0,6);if(!cards.length)return false;
 keys.set(root,key);
 podium.classList.add('show-champions');
 if(overall)podium.classList.add('show-champions-overall');
 const title=root.querySelector('.stage h1');
 title?.animate([{opacity:.55,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:560,easing:'ease-out'});
 for(const item of finalePlan(cards.length,{overall})){
  const card=cards[item.index];card.classList.add('show-medalist');
  if(item.index===0)card.classList.add('show-medalist-first');
  card.animate([
   {opacity:.05,transform:'perspective(1000px) translateY(36px) rotateX(-13deg) scale(.93)',filter:'brightness(.7)'},
   {opacity:1,transform:'perspective(1000px) translateY(-4px) rotateX(0deg) scale(1.015)',filter:'brightness(1.16)',offset:.74},
   {opacity:1,transform:'none',filter:'none'}
  ],{duration:item.duration,delay:item.delay,fill:'backwards',easing:'cubic-bezier(.16,.76,.24,1)'});
 }
 return true;
}
export function clearFinale(root){keys.delete(root);}
