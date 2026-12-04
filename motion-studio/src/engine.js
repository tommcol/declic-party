class Timeline {
  constructor(onCue){
    this.onCue=onCue;
    this.queue=[['grand','opening']];
    this.index=0;this.t=0;this.ambient=0;this.turn=1;this.playing=true;this.holding=false;
  }
  get duration(){
    const [game,id]=this.queue[this.index];
    return id==='excerpt'&&game==='pulse'?2.2:durations[id]||3.4;
  }
  get cue(){return this.queue[this.index];}
  load(queue,playing=true){
    this.queue=queue;this.index=0;this.turn=1;this.t=0;this.playing=playing;this.holding=false;this.onCue(this);
  }
  step(dt,speed,loop){
    if(this.playing||this.holding)this.ambient+=dt;
    if(!this.playing)return;
    this.t+=dt*speed;
    if(this.t<this.duration)return;
    if(this.index===this.queue.length-1&&!loop){
      this.t=this.duration;
      this.playing=false;this.holding=true;
      return;
    }
    const lastGame=this.cue[0];
    this.index=(this.index+1)%this.queue.length;
    this.t=0;
    if(this.index===0||lastGame!==this.cue[0])this.turn=1;
    else if(this.cue[1]==='round'&&this.queue.slice(0,this.index).some(([g,id])=>g===lastGame&&id==='round'))this.turn++;
    this.onCue(this);
  }
  seek(p){
    this.t=clamp(p)*this.duration;
    this.playing=false;this.holding=false;
  }
}
