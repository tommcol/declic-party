import {playWorldCue} from './show-sound.js';
export function playShowCue(context,type,destination=context.destination){
  if(playWorldCue(context,type,destination))return;
  if(type==='applause'){
    const rate=context.sampleRate;
    const buffer=context.createBuffer(1,Math.floor(rate*1.5),rate);
    const samples=buffer.getChannelData(0);
    for(let clap=0;clap<90;clap++){
      const start=Math.floor(Math.random()*rate*1.35);
      const volume=.045*(1-start/samples.length);
      for(let i=0;i<rate*.035;i++)samples[start+i]+=(Math.random()*2-1)*volume*Math.exp(-i/(rate*.009));
    }
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(destination);
    source.onended=()=>source.disconnect();
    source.start();
    return;
  }
  if(type==='vinyl'){
    const rate=context.sampleRate;
    const buffer=context.createBuffer(1,Math.floor(rate*.22),rate);
    const samples=buffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<samples.length;i++){
      const noise=(Math.random()*2-1)*.23;
      samples[i]=(noise-previous)*Math.exp(-i/(rate*.035));
      previous=noise;
    }
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.connect(destination);
    source.onended=()=>source.disconnect();
    source.start();
  }
  const cues={
   vinyl:[[48,.04,.18],[60,.09,.25],[67,.14,.29]],
   'alpine-climb':[[43,0,.22],[43,.4,.22],[45,.8,.25],[55,1.22,.25],[67,1.22,.16],[71,1.42,.16],[74,1.62,.24],[50,1.9,.22],[74,1.92,.17],[71,2.12,.17],[67,2.32,.26],[55,2.65,.3],[79,2.65,.14],[71,2.8,.14],[79,2.95,.28],[67,3.25,.36]],
   'alpine-summit':[[43,0,.22],[45,.45,.22],[47,.9,.25],[55,1.22,.28],[72,1.22,.2],[76,1.44,.2],[79,1.66,.35],[84,2.05,.25],[76,2.32,.25],[84,2.6,.5],[55,2.6,.5]],
   'alpine-attack':[[42,0,.22],[42,.4,.22],[45,.8,.25],[55,1.22,.24],[67,1.22,.18],[71,1.44,.18],[74,1.66,.22],[79,1.92,.18],[71,2.14,.18],[79,2.36,.28],[55,2.7,.35],[74,2.7,.3]],
   'alpine-fall':[[43,0,.22],[43,.4,.22],[45,.8,.25],[72,1.22,.2],[79,1.42,.2],[72,1.62,.2],[84,1.82,.22],[76,2.08,.22],[67,2.32,.24],[55,2.6,.25],[41,2.9,.4],[36,3.35,.24]],
   'cinema-reveal':[[48,0,.24],[55,.07,.28],[67,.18,.38],[72,.3,.48]],
   'blind-reveal':[[43,0,.21],[55,.08,.23],[67,.17,.32],[74,.23,.43]],
   'battle-reveal':[[45,0,.2],[57,.09,.21],[69,.18,.4],[76,.19,.38]],
   'arena-reveal':[[40,0,.23],[52,.09,.32],[59,.19,.38]],
   'arena-replay':[[43,0,.22],[55,.08,.25],[67,.15,.26],[74,.23,.35]],
   'disco-reveal':[[48,0,.17],[60,.09,.16],[67,.18,.18],[72,.31,.32]],
   'chronology-reveal':[[52,0,.12],[59,.08,.12],[64,.16,.12],[71,.26,.42]],
   'chain-reveal':[[45,0,.17],[50,.11,.19],[57,.22,.2],[62,.34,.4]],
   arrival:[[55,0,.2],[67,.065,.2],[79,.14,.25]],
   streak:[[60,0,.14],[67,.07,.14],[72,.14,.2],[84,.24,.4]],
   tie:[[64,0,.22],[71,0,.22],[76,.16,.3],[83,.16,.3]],
   leader:[[45,0,.22],[57,.1,.2],[69,.2,.24],[81,.3,.42]],
   round:[[52,0,.25],[64,.13,.18],[71,.13,.18],[76,.26,.35]],
   final:[[36,0,.8],[48,0,.65],[60,.14,.28],[67,.23,.28],[72,.38,.55],[76,.38,.55],[79,.38,.56],[84,.64,.7]],
   start:[[48,0,.17],[60,.09,.18],[67,.2,.28]],
   tick:[[76,0,.09]],
   'wheel-tick':[[77,0,.035]],
   suspense:[[43,0,.44],[45,.5,.35],[47,.9,.36],[50,1.24,.26],[55,1.51,.45]],
   celebration:[[67,0,.2],[71,.12,.25],[74,.25,.33],[79,.4,.55],[83,.4,.55]],
   buzz:[[43,0,.11],[55,.035,.18]],
   correct:[[67,0,.13],[72,.07,.18],[76,.14,.22],[84,.23,.36]],
   wrong:[[55,0,.14],[49,.11,.22]],
   reveal:[[67,0,.14],[74,.085,.24]],
   podium:[[48,0,.32],[60,0,.23],[67,.13,.28],[72,.28,.5],[76,.28,.46],[84,.45,.58]]
  };
  for(const [note,delay,length] of cues[type]||[]){
   const oscillator=context.createOscillator(),gain=context.createGain();
   const at=context.currentTime+(type.startsWith('alpine-')?delay*(delay<1.2?1.6:2):delay);
   oscillator.type=type.startsWith('alpine-')&&delay>=1.2?'triangle':['wrong','buzz','start'].includes(type)?'triangle':'sine';
   oscillator.frequency.value=440*2**((note-69)/12);
   gain.gain.setValueAtTime(.0001,at);
   gain.gain.exponentialRampToValueAtTime(type==='podium'?.085:.12,at+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   oscillator.connect(gain);
   gain.connect(destination);
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
   oscillator.start(at);
   oscillator.stop(at+length);
  }
 }

