const W=1920,H=1080;
function rect(c,x,y,w,h,fill,r=0){
  c.fillStyle=fill;
  if(!r){c.fillRect(x,y,w,h);return;}
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function polygon(c,points,fill){
  c.fillStyle=fill;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function line(c,x,y,X,Y,color,width=2){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);c.fill();
}
function ring(c,x,y,r,color,width=2,end=TAU){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,-Math.PI/2,end-Math.PI/2);c.stroke();
}
function label(c,value,x,y,size,color='#fff9eb',align='center',weight=750,max=1700){
  c.font=weight+' '+size+'px Arial, sans-serif';c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=color;c.fillText(value,x,y,max);
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#0000');
  circle(c,x,y,r,g);
}
function fit(host){
  const box=host.parentElement.getBoundingClientRect();
  const scale=Math.min(box.width/W,box.height/H);
  host.style.transform='translate(-50%,-50%) scale('+scale+')';
}
class Stage {
  constructor(host){
    this.host=host;
    this.canvas=document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden','true');
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    host.append(this.canvas);
    this.images=new Map();
    this.video=document.createElement('video');this.video.src=media('atmosphere','webm');
    this.video.loop=true;this.video.muted=true;this.video.playsInline=true;this.video.preload='none';
    this.videoWanted=false;
    const rng=random(826);
    this.particles=Array.from({length:165},()=>[rng()*W,rng()*H,rng(),rng()]);
    this.size='';
    this.observer=new ResizeObserver(()=>fit(host));this.observer.observe(host.parentElement);
  }
  image(name){
    if(!this.images.has(name)){
      const img=new Image();img.src=media(name,'webp');this.images.set(name,img);
    }
    return this.images.get(name);
  }
  draw(state,variant,method,effect=state.settings.effect||'auto'){
    const c=this.ctx;
    if(!c) return;
    let {game,id,p,t,ambient,sim,turn,volume,reduced,settings}=state;
    const [name,gameName,a,b,prompt,options]=worlds[game], [title,kind]=events[id];
    const [res,count]=quality[settings.quality];
    const backdrop=settings.scenery==='original'?game:settings.scenery;
    const video=(method==='hybrid'||method==='video')&&settings.quality!=='light';
    if(video!==this.videoWanted){
      this.videoWanted=video;
      if(video){this.video.play().catch(()=>{});}else this.video.pause();
    }
    if(video&&this.video.paused&&settings.playing&&this.video.readyState>=2)this.video.play().catch(()=>{});
    if(video&&!settings.playing&&!this.video.paused)this.video.pause();
    if(this.size!==settings.quality){
      this.size=settings.quality;this.canvas.width=W*res;this.canvas.height=H*res;
    }
    c.setTransform(res,0,0,res,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    const power=settings.power*(reduced?.22:1);
    ambient=reduced?0:ambient;
    const beat=method==='reactive'||method==='hybrid'?Math.max(volume,.10+.15*(.5+.5*Math.sin(t*TAU/.43))**5):.08;
    this.backdrop(backdrop,a,b,ambient,beat,p,power,method,count,video);
    const titleCue=kind==='title'&&['opening','logo','intro','universe','round','closing','end','closed'].includes(id);
    drawWorldEffect(c,state,effectIndex(game,id,effect),a,b,beat,count,power);
    this.frame(a,b,titleCue,power);
    label(c,name.toUpperCase(),94,82,30,a,'left',850,1150);
    label(c,'MOTION STUDIO  /  DÉMO FICTIVE',1824,82,21,'#eee0ca','right',700);
    label(c,gameName,94,1002,25,'#eee0ca','left',800);
    label(c,'MANCHE '+turn+'   /   '+sim.players.length+' SIMULÉ'+(sim.players.length>1?'S':''),1822,1002,24,'#eee0ca','right');
    rect(c,94,1043,1730,3,'#ffffff27');
    rect(c,94,1042,1730*p,5,a);
    const motion=reduced?1:ease(p*4.8);
    c.save();
    if(['title','verdict','reveal','podium','feature'].includes(kind)) {
      if(variant==='runway') c.translate((1-motion)*-410*power,0);
      if(variant==='iris') {
        c.translate(960,540);c.scale(1-(1-motion)*.17*power,1-(1-motion)*.17*power);c.translate(-960,-540);
      }
      if(variant==='shutter') c.translate(0,(1-motion)*95*power);
    }
    this.content({c,a,b,game,name,id,kind,title,p,t,prompt,options,sim,turn,volume,settings,motion,variant});
    c.restore();
    this.transition(variant,a,b,p,power);
  }
  backdrop(key,a,b,t,beat,p,power,method,count,video){
    const c=this.ctx;
    rect(c,0,0,W,H,'#151921');
    const img=this.image(key);
    const camera=method==='parallax'||method==='hybrid';
    const drift=camera?Math.sin(t*.49)*31*power:0;
    const zoom=camera?1.06+(.5+.5*Math.sin(t*.39))*power*.075:1.02;
    if(img.complete&&img.naturalWidth){
      c.drawImage(img,(W-W*zoom)/2+drift,(H-H*zoom)/2+Math.cos(t*.53)*9*power,W*zoom,H*zoom);
    }
    if(video&&this.video.readyState>=2){
      c.globalCompositeOperation='screen';c.globalAlpha=.92*power;
      c.drawImage(this.video,0,0,W,H);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    if(method==='parallax'||method==='hybrid'){
      const x=Math.sin(t*.58)*46*power;
      polygon(c,[[0,0],[185+x,0],[100+x,390],[0,606]],'#070610a1');
      polygon(c,[[W,0],[W-185+x,0],[W-100+x,390],[W,606]],'#070610a1');
      line(c,0,1010,410+x,889,a+'65',8);
      line(c,W,1010,1510+x,889,a+'65',8);
    }
    if(method!=='video'){
      const n=key==='tyrolien'?count:Math.ceil(count*.56);
      for(let i=0;i<n;i++){
        const [X,Y,s,f]=this.particles[i];
        const snow=key==='tyrolien', driftY=snow?1:-1;
        const x=(X+t*(snow?25:10)*(s+.4)*power+W)%W;
        const y=(Y+t*(20+60*f)*driftY*power%H+H)%H;
        circle(c,x,y,(1+s*4)*(snow?1.25:1),snow?'#d7f0ff9a':i%3?a+'57':b+'78');
      }
      const lit=(.52+beat)*power;
      c.globalCompositeOperation='screen';
      if(key==='disco'){
        const cx=960,cy=186;
        for(let i=0;i<36;i++){
          const x=(i%9-4)*19, y=Math.floor(i/9)*18-27;
          const radius=Math.sqrt(x*x+y*y);
          if(radius>78) continue;
          rect(c,cx+x,cy+y,15,12,(Math.sin(i+t*2)>0?a:b)+'90');
        }
        ring(c,cx,cy,85,a+'85',3);
        for(let i=0;i<14;i++){
          const x=(i*163+t*60)%W,y=820+Math.sin(i*.72+t)*116;
          glow(c,x,y,38+(i%3)*15,i%2?b+'60':a+'65');
        }
      } else if(key==='tyrolien'){
        for(let i=0;i<3;i++)glow(c,275+i*690+Math.sin(t*.21+i)*230,165+i*115,330,'#b1daee28');
      } else if(key==='chain'){
        for(let i=0;i<12;i++){
          const u=(t*.36+i*.173)%1;
          line(c,205+i*16+u*109,970-u*300,210+i*16+u*105,983-u*309,a+'90',3);
        }
        glow(c,160,965,200,a+'41');glow(c,1770,930,200,a+'30');
      } else if(key==='chrono'||key==='pulse'){
        const phase=(t*.7)%1;
        for(let i=0;i<5;i++){
          ring(c,960,550,120+i*115+phase*115,(i%2?a:b)+'30',3+beat*6);
        }
      } else if(key==='vinyl'){
        for(const x of [215,1705]){
          ring(c,x,652,140,a+'55',3);
          for(let i=1;i<5;i++)ring(c,x,652,i*25,b+'30',2);
          const angle=t*.9+(x===215?0:Math.PI);
          line(c,x,652,x+135*Math.cos(angle),652+135*Math.sin(angle),a+'af',3);
        }
      } else {
        for(let i=0;i<4;i++){
          const x=160+i*535;
          const floor=x+330*Math.sin(t*.7+i*1.65)*power;
          const color=i%2?b:a;
          const g=c.createLinearGradient(x,80,floor,905);
          g.addColorStop(0,color+'9a');g.addColorStop(.8,color+'30');g.addColorStop(1,color+'00');
          c.globalAlpha=lit;
          polygon(c,[[x-9,70],[x+9,70],[floor+180,912],[floor-180,912]],g);
          glow(c,x,72,48,color+'b0');
        }
      }
      c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    const shade=c.createRadialGradient(960,482,220,960,570,1060);
    shade.addColorStop(0,'#090a116b');shade.addColorStop(.67,'#090b1542');shade.addColorStop(1,'#080a10c9');
    rect(c,0,0,W,H,shade);
    const lower=c.createLinearGradient(0,840,0,1080);lower.addColorStop(0,'#0c0b1100');lower.addColorStop(1,'#080a11ea');
    rect(c,0,840,W,240,lower);
  }
  frame(a,b,titleCue,power){
    const c=this.ctx;
    line(c,94,126,1824,126,a+'68',2);
    line(c,94,953,1824,953,a+'45',2);
    if(titleCue){
      line(c,346,363,462,263,a+'af',2);
      line(c,1458,263,1574,363,a+'af',2);
      line(c,346,717,462,817,b+'af',2);
      line(c,1458,817,1574,717,b+'af',2);
    }
    rect(c,94,121,55,9,a);rect(c,1770,949,54,8,b);
  }
  transition(variant,a,b,p,power){
    if(power<.3||p>.23)return;
    const c=this.ctx,k=1-ease(p/.23);
    if(variant==='shutter'){
      const h=H*.49*k;
      rect(c,0,0,W,h,'#101019');rect(c,0,H-h,W,h,'#101019');
      rect(c,0,h,W,8,a);rect(c,0,H-h-8,W,8,b);
    }else if(variant==='runway'){
      const x=W*(1-k);
      polygon(c,[[x-520,0],[x-220,0],[x+25,H],[x-275,H]],a+'b0');
      polygon(c,[[x-190,0],[x-165,0],[x+65,H],[x+40,H]],b);
    }else{
      const r=85+1250*ease(p/.22);
      c.fillStyle='#111017';c.beginPath();c.rect(0,0,W,H);c.arc(960,540,r,0,TAU,true);c.fill('evenodd');
      ring(c,960,540,r,a,10);ring(c,960,540,r+24,b+'b8',3);
    }
  }
  destroy(){
    this.observer.disconnect();this.video.pause();this.video.removeAttribute('src');this.video.load();
    this.images.clear();this.canvas.width=1;this.canvas.height=1;this.canvas.remove();
  }
}
