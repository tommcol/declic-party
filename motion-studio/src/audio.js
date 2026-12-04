class StudioAudio {
  constructor() {
    this.context=null;
    this.active=false;
    this.voices=new Set();
    this.level=0;
  }
  async enable() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if(!Context) return false;
    if(!this.context){
      this.context=new Context();
      this.bus=this.context.createGain();
      this.bus.gain.value=.45;
      this.meter=this.context.createAnalyser();
      this.meter.fftSize=256;
      this.samples=new Uint8Array(256);
      this.bus.connect(this.meter);
      this.meter.connect(this.context.destination);
    }
    await this.context.resume();
    this.active=true;
    return true;
  }
  clear() {
    for(const node of this.voices) { try {node.stop();} catch {} }
  }
  note(hz,when,length,shape,volume,to=hz) {
    if(!this.active) return;
    const ctx=this.context, osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=shape;
    osc.frequency.setValueAtTime(hz,when);
    osc.frequency.exponentialRampToValueAtTime(to,when+length);
    gain.gain.setValueAtTime(.0001,when);
    gain.gain.exponentialRampToValueAtTime(volume,when+Math.min(.035,length/3));
    gain.gain.exponentialRampToValueAtTime(.0001,when+length);
    osc.connect(gain); gain.connect(this.bus); this.voices.add(osc);
    osc.onended=()=>{osc.disconnect();gain.disconnect();this.voices.delete(osc);};
    osc.start(when); osc.stop(when+length+.01);
  }
  cue(id,kind,game,speed=1,offset=0) {
    this.clear();
    if(!this.active) return;
    const t=this.context.currentTime+.018;
    const root={grand:130.81,blind:130.81,disco:146.83,chrono:110,vinyl:123.47,pulse:164.81,arena:98,chain:82.41,cinema:110,duel:146.83,tyrolien:130.81}[game];
    const hit = (freq,delta,d=.23,shape='triangle',v=.23,to=freq)=>{
      if(delta+d<=offset)return;
      const remaining=Math.min(d,delta+d-offset);
      if(remaining>.03)this.note(freq,t+Math.max(0,delta-offset)/speed,remaining/speed,shape,v,to);
    };
    if(kind==='wave'||id==='countdown'||id==='suspense'){
      const count=id==='excerpt'&&game==='pulse'?2:kind==='wave'?12:5;
      for(let i=0;i<count;i++){
        hit(i%2?70:96,i*.43,.21,'sine',.44,42);
        if(kind==='wave') hit(root*[2,2.52,3,4,3.36,2.52][i%6],i*.43+.12,.29,game==='disco'?'square':'triangle',.13);
      }
    } else if(id==='wrong'||id==='out'||id==='closed'){
      hit(root*2,0,.32,'triangle',.25,root*.8);
      hit(84,.12,.34,'sine',.30,38);
    } else if(['verdict','reveal','podium','title'].includes(kind)){
      hit(90,0,.5,'sine',.45,38);
      [1,1.5,2,2.52,3,4].forEach((ratio,i)=>hit(root*ratio,.12+i*.135,.72,i%2?'sine':'triangle',.14));
    } else {
      hit(root*2,0,.18,'triangle',.18);
      hit(root*3,.13,.26,'sine',.19);
    }
  }
  amplitude() {
    if(!this.active || !this.meter) return 0;
    this.meter.getByteTimeDomainData(this.samples);
    let sum=0;
    for(const sample of this.samples) sum+=((sample-128)/128)**2;
    this.level=this.level*.7+Math.min(1,Math.sqrt(sum/this.samples.length)*7)*.3;
    return this.level;
  }
}
