
export const COLORS=[0xb32c41,0x245ca6,0x2d764c,0xd3a13d,0x783c98,0xcd642d];
export const NAMES=['Les Rouges','Les Bleus','Les Verts','Les Jaunes','Les Violets','Les Oranges'];
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function course(levels){
 levels=clamp(Math.trunc(Number(levels)||6),5,9);
 const span=1.92,rise=.65;
 const platforms=Array.from({length:levels+1},(_,i)=>({x:(i-levels/2)*span,y:.25+i*rise,z:0}));
 const stairs=platforms.slice(1).map((b,i)=>{
  const a=platforms[i];
  return Array.from({length:3},(_,j)=>({x:a.x+span*(.33+j*.15),y:a.y+rise*(j+1)/4,z:0}));
 });
 return {levels,platforms,stairs,span,rise};
}
export function fear(position,levels){return clamp(position/levels,0,1)}
// Five alternating planted-foot transfers, followed by bringing both boots onto the landing.
export function walkContacts(path,level,t){
 const a=path.platforms[level],b=path.platforms[level+1];
 if(!a||!b)return null;
 const contacts=[...path.stairs[level],b,b];
 const phase=clamp(t,0,1)*contacts.length,step=Math.min(contacts.length-1,Math.floor(phase)),u=clamp(phase-step,0,1);
 let feet=[{...a},{...a}];
 for(let i=0;i<step;i++)feet[i%2]={...contacts[i]};
 const leg=step%2,from=feet[leg],to=contacts[step],ease=smooth(u);
 feet[leg]={x:mix(from.x,to.x,ease),y:mix(from.y,to.y,ease)+Math.sin(Math.PI*u)*.12,z:0};
 return {feet,root:{x:(feet[0].x+feet[1].x)/2,y:(feet[0].y+feet[1].y)/2,z:0},swing:leg,progress:u};
}
export function verdict(team,target){return team.out?'out':team.id===target?'fear':'relief'}
