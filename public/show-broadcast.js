// Production broadcast graphics, independent of the authoritative game state.
const worlds={
 plateau:{name:'Salle principale',style:'curtain',tone:'#e7c58c'},
 studio:{name:'Le Grand Studio',style:'iris',tone:'#e5bf85'},
 disco:{name:'Studio 54',style:'tiles',tone:'#e7aa81'},
 chronology:{name:'Le Chronoscope',style:'clock',tone:'#8dd3ca'},
 duel:{name:'Battle Stage',style:'split',tone:'#e6ab83'},
 cinema:{name:'Ciné Palace',style:'film',tone:'#e5b981'},
 gallery:{name:'Vinyl Factory',style:'record',tone:'#c7d9c0'},
 arena:{name:'Last One Standing',style:'shutter',tone:'#d6a486'},
 chain:{name:'Réaction',style:'links',tone:'#d5b17b'},
 'alpine-preview':{name:'Le Tyrolien',style:'snow',tone:'#cee8f4'}
};
export const BROADCAST_WORLDS=Object.freeze(Object.keys(worlds));
export function transitionPlan(from,to){
 if(from===to||!Object.hasOwn(worlds,to)||!Object.hasOwn(worlds,from))return null;
 const {style,tone,name}=worlds[to];
 return {from,to,style,tone,name,duration:style==='film'?1100:style==='snow'?1050:900};
}
const transitions=new WeakMap();
export function playWorldTransition(backdrop,from,to,reduced=false){
 const plan=transitionPlan(from,to);
 if(!plan||reduced||backdrop.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 transitions.get(backdrop)?.remove();
 const layer=document.createElement('div');layer.className='broadcast-transition';
 layer.dataset.transition=plan.style;layer.dataset.destination=to;
 layer.style.setProperty('--transition-tone',plan.tone);layer.style.setProperty('--transition-time',plan.duration+'ms');
 for(let i=0;i<8;i++){const panel=document.createElement('i');panel.style.setProperty('--lane',String(i));layer.append(panel);}
 backdrop.append(layer);transitions.set(backdrop,layer);
 const cleanup=()=>{layer.remove();if(transitions.get(backdrop)===layer)transitions.delete(backdrop);};
 // Timeout is cleanup only, never blocks game rendering or controls.
 setTimeout(cleanup,plan.duration+240);
 return true;
}
export function clearWorldTransition(backdrop){transitions.get(backdrop)?.remove();transitions.delete(backdrop);}
const labels={leader:'NOUVEAU LEADER',streak:'SÉRIE DE BONNES RÉPONSES',tie:'EX ÆQUO',correct:'BONNE RÉPONSE'};
export function rewardPlan(reaction,highlights=[]){
 if(!reaction)return null;
 const special=highlights.find(([id,card])=>['record','series','tie-lead'].includes(id)&&typeof card?.title==='string'&&typeof card?.detail==='string');
 if(special)return {kind:special[0],label:special[1].title,detail:special[1].detail.slice(0,180)};
 if(!Object.hasOwn(labels,reaction.kind)||!Array.isArray(reaction.players)||!reaction.players.length)return null;
 let players=reaction.players;
 if(reaction.kind==='leader')players=players.slice(0,1);
 if(reaction.kind==='tie'){
  const points=players[0]?.points;
  if(!Number.isFinite(points))return null;
  players=players.filter(p=>p.points===points);
  if(players.length<2)return null;
 }
 if(reaction.kind==='streak')players=players.filter(p=>p.streak>=3);
 if(reaction.kind==='correct'&&reaction.label!=='Bonne réponse')return null;
 const names=players.map(p=>p?.name).filter(n=>typeof n==='string'&&n.trim());
 if(!names.length)return null;
 const shown=names.slice(0,2).join(' · ')+(names.length>2?' + '+(names.length-2):'');
 return {kind:reaction.kind,label:labels[reaction.kind],detail:shown.slice(0,180)};
}
const rewards=new WeakMap();
export function clearBroadcastReward(root){
 const old=rewards.get(root);old?.node.remove();rewards.delete(root);
}
export function showBroadcastReward(root,plan,key,reduced=false){
 if(!root||!plan||!key||reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 const old=rewards.get(root);if(old?.key===key)return false;old?.node.remove();
 // Lives outside the replaced #app tree; ordinary state refreshes do not restart it.
 const backdrop=root.previousElementSibling;
 if(!backdrop?.classList.contains('show-backdrop')||backdrop.hidden)return false;
 const node=document.createElement('aside');node.className='broadcast-reward';node.dataset.reward=plan.kind;
 const label=document.createElement('span');label.textContent=plan.label;
 const detail=document.createElement('strong');detail.textContent=plan.detail;
 node.append(label,detail);backdrop.append(node);rewards.set(root,{key,node});
 setTimeout(()=>node.remove(),2800);
 return true;
}
