// Synthesized stings remain available during startup and on decode failure.
// All sounds use the existing effects channel. Never change excerpt gain or game clocks.
const profiles={
 blind:{notes:[48,55,60,67,72],wave:'triangle',tempo:.14,texture:'brass', rhythm:[0,1,1.5,2.7,3.8]},
 bingo:{notes:[48,60,55,67,72],wave:'triangle',tempo:.12,texture:'disco', rhythm:[0,.8,2,2.8,4]},
 timeline:{notes:[57,64,69,76,81],wave:'sine',tempo:.16,texture:'clock', rhythm:[0,.55,1.1,2.7,3.25]},
 coversQuiz:{notes:[40,47,52,59,64],wave:'sawtooth',tempo:.13,texture:'duel', rhythm:[0,.85,2.4,3.25,4.2]},
 soundtrack:{notes:[43,50,55,62,67],wave:'triangle',tempo:.22,texture:'cinema', rhythm:[0,1.35,2.2,3.8,4.4]},
 covers:{notes:[45,57,60,64,69],wave:'sine',tempo:.15,texture:'vinyl', rhythm:[0,1.2,1.8,3.1,4.5]},
 survival:{notes:[38,45,50,57,62],wave:'triangle',tempo:.18,texture:'arena', rhythm:[0,.5,1.8,3.25,4.6]},
 chain:{notes:[41,48,53,60,65],wave:'triangle',tempo:.17,texture:'metal', rhythm:[0,.68,1.55,3.2,4.25]},
 tyrolien:{notes:[50,57,62,69,74],wave:'triangle',tempo:.19,texture:'alpine', rhythm:[0,1.25,2.6,3.06,4.55]}
};
// Short Foley accents from the local Kenney cartoucheur bank. Keep the
// synthesized motif available when an accent has not decoded yet.
const accents={
 'world:blind:reveal':['impactBell_heavy_001.ogg',.24,.06],
 'world:bingo:reveal':['cardPlace2.ogg',.46,.012],
 'world:timeline:reveal':['tick_004.ogg',.45,.07],
 'world:covers:reveal':['scratch_001.ogg',.36,.012],
 'world:coversQuiz:reveal':['impactSoft_medium_002.ogg',.44,.05],
 'world:chain:reveal':['impactMetal_heavy_001.ogg',.50,.085],
 'world:chain:bank':['impactBell_heavy_001.ogg',.28,.14],
 'world:chain:elimination':['impactMetal_heavy_001.ogg',.53,.035],
 'world:survival:reveal':['impactSoft_medium_003.ogg',.44,.025],
 'world:survival:elimination':['impactWood_medium_002.ogg',.50,.06],
 'world:tyrolien:reveal':['impactWood_medium_002.ogg',.34,.04],
 'alpine-climb':['impactWood_medium_002.ogg',.40,.10],
 'alpine-fall':['impactSoft_medium_003.ogg',.54,.085],
 'alpine-attack':['impactMetal_heavy_001.ogg',.38,.05],
 'alpine-summit':['impactBell_heavy_001.ogg',.27,.14],
};
export const STAGE_AUDIENCE_FILE='grand-soir-public.ogg';
export const STAGE_ACCENT_FILES=Object.freeze([...new Set([...Object.values(accents).map(([file])=>file),STAGE_AUDIENCE_FILE,...['pas','vent','cloche','chute','roulement','final','eclat'].map(name=>'scene-'+name+'.ogg')])]);
export function stageAudience(cue){
 if(cue==='applause')return {delay:0,level:.72};
 if(cue==='podium'||cue==='alpine-summit')return {delay:.23,level:.47};
 const [scope,game,kind,...rest]=typeof cue==='string'?cue.split(':'):[];
 if(cue==='final'||(scope==='world'&&kind==='victory'&&!rest.length&&Object.hasOwn(profiles,game)))return {delay:.36,level:.62};
 return null;
}
export function stageAccent(cue){
 return Object.hasOwn(accents,cue)?accents[cue]:null;
}
export const SOUND_WORLDS=Object.freeze(Object.keys(profiles));
export function worldCue(game,kind){
 return Object.hasOwn(profiles,game)&&['intro','victory','reveal','suspense','elimination','bank','tick'].includes(kind)?'world:'+game+':'+kind:null;
}
export function cuePlan(cue){
 const parts=typeof cue==='string'?cue.split(':'):[];
 if(parts.length!==3||parts[0]!=='world'||!Object.hasOwn(profiles,parts[1]))return null;
 const [,game,kind]=parts,p=profiles[game],n=p.notes,t=p.tempo;
 if(!worldCue(game,kind))return null;
 const voices=[],hits=[];
 const tone=(note,at,length,volume,wave=p.wave)=>voices.push({note,at,length,volume,wave});
 const hit=(at,volume,frequency,length=.14)=>hits.push({at,volume,frequency,length});
 if(kind==='tick'){
  tone(n[2]+12,0,.07,.045,p.texture==='duel'?'triangle':p.wave);
  hit(.004,.028,p.texture==='disco'?4400:p.texture==='metal'?1800:950,.045);
  return {voices,hits};
 }
 if(kind==='intro'||kind==='victory'){
  tone(n[0]-12,0,t*3.4,.09,'sine');tone(n[0],0,t*3.8,.045);
  for(let i=0;i<n.length;i++)tone(n[i],p.rhythm[i]*t,t*1.72,.056);
  const end=t*5;
  const sustain=kind==='victory'?.9:.48;
  for(const [index,note] of [n[2],n[3],n[4]].entries()){
   const offset=p.texture==='clock'||p.texture==='vinyl'?index*.04:0;
   tone(note,end+offset,sustain,.042);
  }
  hit(0,.085,kind==='victory'?100:145,.24);hit(end,.06,1100,.23);
  if(kind==='victory'){tone(n[0]-12,end,.65,.065,'sine');tone(n[4]+12,end+.12,.55,.027,'sine');hit(end+.18,.045,3200,.19);}
 }else if(kind==='elimination'){
  for(let i=0;i<3;i++)tone(n[3-i]-12,i*t,.27,.055,'triangle');
  hit(0,.11,95,.27);hit(t*2,.055,2200,.15);
 }else if(kind==='suspense'){
  tone(n[0]-12,0,.24,.055,'sine');tone(n[1]-12,.31,.25,.045,'sine');hit(.08,.028,850,.09);
  for(let i=0;i<3;i++)hit(.48+i*.13,.022+i*.004, p.texture==='clock'?2400:120,.07);
 }else{
  tone(n[0]-12,0,.23,.065,'sine');
  for(let i=1;i<5;i++)tone(n[i],p.rhythm[i-1]*t*.7,.22+t*.6,.05);
  hit(0,.075,150,.17);hit(t*2.2,.04,1400,.14);
  if(kind==='bank'){tone(n[4],t*3,.32,.045,'sine');hit(t*3,.045,2600,.09);}
 }
 if(p.texture==='clock'){for(let i=0;i<5;i++)hit(i*t,.032,2400,.035);}
 if(p.texture==='disco'){for(let i=0;i<5;i++)hit(i*t,.035,i%2?4800:95,.08);}
 if(p.texture==='vinyl')hit(0,.045,2900,.16);
 if(p.texture==='metal')hit(t,.065,1800,.18);
 if(p.texture==='cinema')tone(n[0]-12,t*.4,t*3,.047,'sine');
 if(p.texture==='alpine')tone(n[3]+12,t*1.6,t*.8,.029,'sine');
 if(p.texture==='duel')tone(n[0]-12,t*2,.23,.045,'triangle');
 if(p.texture==='arena')hit(t*2,.075,65,.19);
 return {voices,hits};
}
export function playWorldCue(context,cue,destination){
 const plan=cuePlan(cue);if(!plan)return false;
 const start=context.currentTime+.012;
 for(const v of plan.voices){
  const osc=context.createOscillator(),gain=context.createGain(),at=start+v.at;
  osc.type=v.wave;osc.frequency.value=440*2**((v.note-69)/12);
  gain.gain.setValueAtTime(.0001,at);
  const attack=v.wave==='sawtooth'?.026:v.wave==='sine'?.010:.018;
  gain.gain.exponentialRampToValueAtTime(v.volume,at+attack);
  gain.gain.exponentialRampToValueAtTime(.0001,at+v.length);
  osc.connect(gain);gain.connect(destination);
  osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(at);osc.stop(at+v.length+.01);
 }
 for(const hit of plan.hits){
  const rate=context.sampleRate,buffer=context.createBuffer(1,Math.ceil(rate*hit.length),rate),data=buffer.getChannelData(0);
  let seed=12345,filtered=0;
  const smoothing=Math.min(.95,2*Math.PI*hit.frequency/rate);
  for(let i=0;i<data.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)|0;
   const noise=(seed/2147483648);
   filtered+=(noise-filtered)*smoothing;
   data[i]=(hit.frequency<400?Math.sin(2*Math.PI*hit.frequency*i/rate)*.8+filtered*.2:filtered)*hit.volume*Math.exp(-i/(rate*hit.length*.19));
  }
  const src=context.createBufferSource();src.buffer=buffer;src.connect(destination);
  src.onended=()=>src.disconnect();src.start(start+hit.at);
 }
 return true;
}

// Seconds relative to the verdict. The lab starts at the first movement,
// whereas the live show has two seconds of suspense before the ascent.
export function alpineFoley(fall=false,offset=0){
 const cues=fall?
  [[0,'vent',.54],[.73,'cloche',.24],[.79,'chute',.53],[2.65,'impactSoft_medium_003',.58]]:
  [[0,'vent',.28],...Array.from({length:8},(_,i)=>[.29+i*.4,'pas',.78,i%2?.91:1.04]),[3.17,'cloche',.48]];
 return cues.map(([at,...args])=>[at+offset,...args]);
}
export const effectFile=name=>(name.includes('_')||name==='grand-soir-public'?name:'scene-'+name)+'.ogg';
export function broadcastLayers(type){
 if(['alpine-climb','alpine-attack','alpine-summit','alpine-fall'].includes(type)){
  return [[.8,'roulement',.46],...alpineFoley(type==='alpine-fall',2)];
 }
 const [scope,game,kind]=type.split(':');
 if(scope!=='world'||!Object.hasOwn(profiles,game))return [];
 const rate={blind:1,bingo:1.13,timeline:.95,covers:1.05,coversQuiz:.90,survival:.82,chain:.92,tyrolien:1.08,soundtrack:.86}[game];
 if(kind==='victory')return [[0,'final',.59,rate]];
 if(kind==='suspense')return [[0,'roulement',.45,rate]];
 if(kind==='reveal'||kind==='bank')return [[0,game==='tyrolien'?'cloche':'eclat',.39,rate]];
 return [];
}
