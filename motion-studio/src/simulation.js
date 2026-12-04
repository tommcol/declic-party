const clamp = (x,min=0,max=1) => Math.min(max,Math.max(min,x));
const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
const ease = x => 1-(1-clamp(x))**3;
const TAU = Math.PI*2;
function random(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}
const names = ['Milo','Nova','Iris','Saxo','Lina','Octave','Romy','Atlas'];
const teamNames = ['Ambre','Azur','Corail','Jade','Perle','Cuivre','Ardoise','Grenat','Écume','Or'];
const teamColors = ['#ffc477','#80d7ff','#ff8d8d','#77e8b3','#e5d6ff','#ff9e71','#a5baff','#fa779c','#6de9e6','#ffe088'];
const avatars = ['★','◆','◉','▲','✦','⬢','✶','■'];
function simulate(seed,count,teams,scenario) {
  const rand = random(seed);
  const players = Array.from({length:clamp(count,1,300)},(_,id)=>{
    let time = .16+rand()*.83;
    if(scenario==='burst') time=.55;
    if(scenario==='slow') time=.62+rand()*.37;
    const pick = rand()<.67 ? 0 : 1+Math.floor(rand()*3);
    const before = 280+Math.floor(rand()*700);
    const points = pick===0 ? 100+Math.floor(90*(1-time)) : 0;
    const score = scenario==='tie' && id<2 ? 1500 : before+points+(scenario==='upset' && id===count-1 ? 900 : 0);
    return {id,name:names[id%names.length]+(id<names.length?'':' '+(id+1)),team:id%teams,avatar:avatars[id%8],time,pick,before,points,score};
  });
  const arrivals = [...players].sort((a,b)=>a.time-b.time || a.id-b.id);
  const ranked = [...players].sort((a,b)=>b.score-a.score || a.id-b.id);
  const old = [...players].sort((a,b)=>b.before-a.before || a.id-b.id);
  const bins = [0,0,0,0];
  for(const p of players) bins[p.pick]++;
  return {players,arrivals,ranked,old,bins,fast:arrivals.find(p=>p.pick===0)||arrivals[0],arrived:p=>arrivals.filter(row=>row.time<=p).length};
}
