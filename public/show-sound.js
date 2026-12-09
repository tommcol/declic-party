// Original short broadcast stings. No third-party recordings or audio downloads.
// All sounds use the existing effects channel. Never change excerpt gain or game clocks.
const profiles={
 blind:{notes:[48,55,60,67,72],wave:'triangle',tempo:.14,texture:'brass'},
 bingo:{notes:[48,60,55,67,72],wave:'triangle',tempo:.12,texture:'disco'},
 timeline:{notes:[57,64,69,76,81],wave:'sine',tempo:.16,texture:'clock'},
 coversQuiz:{notes:[40,47,52,59,64],wave:'sawtooth',tempo:.13,texture:'duel'},
 soundtrack:{notes:[43,50,55,62,67],wave:'triangle',tempo:.22,texture:'cinema'},
 covers:{notes:[45,57,60,64,69],wave:'sine',tempo:.15,texture:'vinyl'},
 survival:{notes:[38,45,50,57,62],wave:'triangle',tempo:.18,texture:'arena'},
 chain:{notes:[41,48,53,60,65],wave:'triangle',tempo:.17,texture:'metal'},
 tyrolien:{notes:[50,57,62,69,74],wave:'triangle',tempo:.19,texture:'alpine'}
};
export const SOUND_WORLDS=Object.freeze(Object.keys(profiles));
export function worldCue(game,kind){
 return Object.hasOwn(profiles,game)&&['intro','victory','reveal','suspense','elimination','bank'].includes(kind)?'world:'+game+':'+kind:null;
}
export function cuePlan(cue){
 const parts=typeof cue==='string'?cue.split(':'):[];
 if(parts.length!==3||parts[0]!=='world'||!Object.hasOwn(profiles,parts[1]))return null;
 const [,game,kind]=parts,p=profiles[game],n=p.notes,t=p.tempo;
 if(!worldCue(game,kind))return null;
 const voices=[],hits=[];
 const tone=(note,at,length,volume,wave=p.wave)=>voices.push({note,at,length,volume,wave});
 const hit=(at,volume,frequency,length=.14)=>hits.push({at,volume,frequency,length});
 if(kind==='intro'||kind==='victory'){
  tone(n[0]-12,0,t*3.4,.09,'sine');tone(n[0],0,t*3.8,.045);
  for(let i=0;i<n.length;i++)tone(n[i],i*t,t*2.15,.056);
  const end=t*5;
  for(const note of [n[2],n[3],n[4]])tone(note,end,kind==='victory'?.9:.48,.042);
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
  for(let i=1;i<5;i++)tone(n[i],(i-1)*t*.65,.22+t*.6,.05);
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
  gain.gain.exponentialRampToValueAtTime(v.volume,at+.018);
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
