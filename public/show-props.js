// Independent, original 3D meshes projected onto the existing fixed Canvas plane.
// The objects live behind game UI. All animation is presentation-only.
const PI=Math.PI,TAU=PI*2,clamp=x=>Math.max(0,Math.min(1,x));
const V=(x,y,z)=>[x,y,z];
const cross=(a,b)=>V(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
const sub=(a,b)=>V(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
function lathe(profile,n=18){
 const vertices=[],faces=[];
 for(const [r,y] of profile)for(let j=0;j<n;j++){const a=j*TAU/n;vertices.push(V(r*Math.cos(a),y,r*Math.sin(a)));}
 for(let i=0;i<profile.length-1;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n;faces.push([a,b,b+n,a+n]);
 }
 return {vertices,faces};
}
export function sphereMesh(rows=10,cols=24){
 const vertices=[],faces=[];
 for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
  const a=i*PI/rows,b=j*TAU/cols;vertices.push(V(Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)));
 }
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*cols+j,b=i*cols+(j+1)%cols;faces.push([a,b,b+cols,a+cols]);}
 return {vertices,faces};
}
export function torusMesh(radius=1,tube=.12,n=24,m=8){
 const vertices=[],faces=[];
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const a=i*TAU/n,b=j*TAU/m,r=radius+tube*Math.cos(b);
  vertices.push(V(r*Math.cos(a),r*Math.sin(a),tube*Math.sin(b)));
 }
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
  faces.push([a,b,c,d]);
 }
 return {vertices,faces};
}
const box={vertices:[V(-1,-1,-1),V(1,-1,-1),V(1,1,-1),V(-1,1,-1),V(-1,-1,1),V(1,-1,1),V(1,1,1),V(-1,1,1)],faces:[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]};
const disc=lathe([[0,-.045],[1,-.045],[1,.045],[0,.045]],40);
const horn=lathe([[0,-.6],[.40,-.6],[.68,-.2],[1,.45],[.84,.49],[.25,.04],[0,.04]],24);
const body=lathe([[0,-.9],[.62,-.9],[.75,-.55],[.75,.65],[.54,.9],[0,.9]],16);
const mirror=sphereMesh(10,24),mirrorLite=sphereMesh(7,14),ring=torusMesh(1,.12,24,7),link=torusMesh(1,.21,20,7);
const spool=torusMesh(.79,.18,24,7);
const material=(base,metal=.6)=>({base,metal});
const gold=material([169,122,60],.8),steel=material([92,109,124],.9),black=material([29,33,38],.35),red=material([101,32,28],.4),silver=material([168,182,193],1);
const warm=norm([-.5,.8,1]),cool=norm([.8,-.25,1]);
function rotate(p,[ax,ay,az]){
 let [x,y,z]=p,c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];
 c=Math.cos(ay);s=Math.sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];
 c=Math.cos(az);s=Math.sin(az);return V(x*c-y*s,x*s+y*c,z);
}
export function projectPoint(p,{x=960,y=540,focal=850}={}){
 const scale=focal/Math.max(150,focal-p[2]);return [x+p[0]*scale,y-p[1]*scale];
}
function shade(normal,material,index,reflection,energy){
 const diffuse=Math.abs(dot(normal,warm)),edge=Math.abs(dot(normal,cool));
 const glint=Math.pow(clamp(Math.abs(dot(normal,reflection))),14)*material.metal;
 const grain=.94+.09*Math.sin(index*12.98);
 return 'rgb('+material.base.map((v,i)=>Math.round(Math.max(0,Math.min(255,(v*(.34+diffuse*.61+edge*.12)+glint*(i===0?135:152)*(1+energy*.4))*grain)))).join(',')+')';
}
function mesh(c,geometry,x,y,size,angles,mat,t,energy,stretch=[1,1,1]){
 const vertices=geometry.vertices.map(p=>rotate(p.map((v,i)=>v*size*stretch[i]),angles));
 const projected=vertices.map(p=>projectPoint(p,{x,y})),reflection=norm([Math.sin(t*.53),.45,1]);
 const faces=geometry.faces.map((ids,i)=>({ids,i,z:ids.reduce((sum,id)=>sum+vertices[id][2],0)/ids.length})).sort((a,b)=>a.z-b.z);
 for(const face of faces){
  const [a,b,d]=face.ids.map(i=>vertices[i]);
  const normal=norm(cross(sub(b,a),sub(d,a)));
  c.beginPath();face.ids.forEach((id,i)=>{const [px,py]=projected[id];i?c.lineTo(px,py):c.moveTo(px,py);});
  c.closePath();c.fillStyle=shade(normal,mat,face.i,reflection,energy);c.fill();
 }
}
function ray(c,x,y,tx,ty,width,color,alpha){
 const g=c.createLinearGradient(x,y,tx,ty);g.addColorStop(0,color);g.addColorStop(1,'#0000');
 c.save();c.globalAlpha=alpha;c.beginPath();c.moveTo(x-3,y);c.lineTo(x+3,y);c.lineTo(tx+width,ty);c.lineTo(tx-width,ty);c.closePath();c.fillStyle=g;c.fill();c.restore();
}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();}
function halo(c,x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
function lamp(c,x,y,t,energy,a){
 const yaw=Math.sin(t*.43)*.45,tilt=.42+Math.sin(t*.31)*.17;
 ray(c,x,y+34,x+Math.sin(yaw)*650,790,190,a+'9c',.48);
 mesh(c,box,x,y-37,25,[0,0,0],black,t,energy,[1.6,.65,1]);
 mesh(c,ring,x,y,39,[0,yaw,0],steel,t,energy,[1,1.12,1]);
 mesh(c,body,x,y,36,[tilt,yaw,0],black,t,energy);
 oval(c,x+Math.sin(yaw)*10,y+22,21,9,a);halo(c,x,y+22,61,a+'65');
}
function speaker(c,x,y,t,energy,accent){
 const pulse=1+energy*.13+Math.sin(t*7)*(.025+energy*.065);
 mesh(c,box,x,y,76,[.08, x<960?.22:-.22,0],black,t,energy,[1.05,1.65,.45]);
 mesh(c,horn,x,y-38,57*pulse,[PI/2,0,0],steel,t,energy);
 oval(c,x,y-38,21*pulse,21*pulse,'#20272d');
 halo(c,x,y-38,78*pulse,accent+'38');
 mesh(c,horn,x,y+79,30*pulse,[PI/2,0,0],black,t,energy);
 halo(c,x,y-38,75,accent+'28');
}
function record(c,x,y,t,energy,a,b,side){
 const yaw=side*.28+Math.sin(t*.29)*.20,rot=t*.48;
 mesh(c,disc,x,y,143,[PI/2,yaw,rot],black,t,energy);
 c.save();c.translate(x,y);c.scale(Math.cos(yaw),1);c.rotate(rot);
 for(let i=0;i<17;i++){c.beginPath();c.arc(0,0,44+i*5.5,0,TAU);c.lineWidth=1.4;c.strokeStyle=i%3===0?a+'40':'#7b869139';c.stroke();}
 c.beginPath();c.arc(0,0,123,-.8,-.18);c.strokeStyle=b+'a0';c.lineWidth=5;c.stroke();
 oval(c,0,0,43,43,'#a17a45');oval(c,0,0,6,6,'#111419');c.restore();
}
function curtain(c,x,side,t,opening,impact){
 const width=145+150*opening-56*impact;
 const grad=c.createLinearGradient(side<0?x:x-width,0,side<0?x+width:x,HIGH);
 grad.addColorStop(0,'#2d080a');grad.addColorStop(.24,'#7f1a20');grad.addColorStop(.5,'#3f0b12');grad.addColorStop(.74,'#941f28');grad.addColorStop(1,'#25090d');
 c.beginPath();c.moveTo(x,0);c.lineTo(x+side*width,0);
 for(let i=0;i<=12;i++){const y=i/12*1080;c.lineTo(x+side*(width+Math.sin(i*.62+t*.55)*13*Math.sin(i/12*PI)),y);}
 c.lineTo(x,1080);c.closePath();c.fillStyle=grad;c.fill();
 for(let i=1;i<=5;i++){const base=x+side*width*i/6;c.beginPath();c.moveTo(base,0);c.bezierCurveTo(base+side*20*Math.sin(t*.4+i),340,base-side*11,720,base+side*7,1080);c.strokeStyle=i%2?'#bc4a394a':'#11020799';c.lineWidth=8;c.stroke();}
}
const HIGH=1080;
function cloud(c,x,y,r,t,i){
 c.save();c.globalAlpha=.32;
 for(let j=0;j<6;j++){const xx=x+(j-2.5)*r*.27,yy=y+Math.sin(j*1.7+i)*r*.13;halo(c,xx,yy,r*(.39+j%3*.08),'#c6e4f3a5');}
 c.restore();
}
export const PROP_WORLDS=Object.freeze({
 plateau:'projecteurs de salle',studio:'projecteurs motorisés',disco:'boule à facettes',chronology:'mécanisme d’horlogerie',duel:'enceintes de scène',cinema:'rideaux et bobines',gallery:'disques vinyles',arena:'iris mécanique',chain:'maillons suspendus','alpine-preview':'nuages et fanions'
});
export function drawStageProps(c,{scene,time,signals,a,b,quality='spectacular',kind='idle'}){
 if(!Object.hasOwn(PROP_WORLDS,scene))return;
 const t=time%600,energy=clamp(signals.energy||0),impact=clamp(signals.impact||0),opening=clamp(signals.opening||0),deadline=clamp(signals.deadline||0);
 const lite=quality==='light';
 c.save();c.globalAlpha=.88;
 switch(scene){
  case 'plateau':case 'studio':
   for(const [i,x] of (scene==='studio'?[120,1800]:[200,1720]).entries())lamp(c,x,75,t+i*2,energy,i?a:b);
   break;
  case 'disco':{
   const y=151+Math.sin(t*.7)*8;
   mesh(c,box,960,25,7,[0,0,0],steel,t,energy,[1,10,1]);
   mesh(c,lite?mirrorLite:mirror,960,y,91,[.08,t*.36,.08],silver,t,energy);
   for(let i=0;i<8;i++){const theta=i*TAU/8+t*.36;const x=960+Math.cos(theta)*690,y2=450+Math.sin(theta)*320;halo(c,x,y2,41,a+'38');}
   break;
  }
  case 'chronology':
   for(const side of [-1,1]){const x=960+side*814,y=435;
    mesh(c,ring,x,y,115,[.22,side*.4,t*.18],gold,t,energy);
    mesh(c,ring,x,y,84,[.16,side*.55,-t*.33],steel,t,energy);
    for(let i=0;i<8;i++){const theta=i*TAU/8+t*.18;mesh(c,box,x+Math.cos(theta)*115,y+Math.sin(theta)*115,10,[0,side*.3,-theta],gold,t,energy,[.6,1.4,.7]);}
    c.save();c.translate(x,y);c.rotate(t*.8);c.fillStyle=a;c.fillRect(-3,-74,6,76);c.restore();
   }break;
  case 'duel':
   speaker(c,128,510,t,energy,a);speaker(c,1792,510,t+.8,energy,b);break;
  case 'cinema':
   curtain(c,0,1,t,opening,impact);curtain(c,1920,-1,t,opening,impact);
   for(const side of [-1,1]){const x=960+side*775;mesh(c,spool,x,170,54,[.14,side*.30,side*t*.6],gold,t,energy);for(let i=0;i<3;i++){const ang=i*TAU/3+t*.6;mesh(c,box,x+Math.cos(ang)*24,170+Math.sin(ang)*24,9,[0,.1,ang],steel,t,energy,[2,.35,.5]);}}
   break;
  case 'gallery':
   record(c,99,493,t,energy,a,b,-1);record(c,1821,493,-t,energy,b,a,1);break;
  case 'arena':
   for(const side of [-1,1]){
    const pressure=kind==='elimination'?Math.max(deadline,impact):deadline;
    const x=960+side*(820-pressure*24),y=526;
    mesh(c,ring,x,y,119,[.2,side*.37,t*.10],steel,t,energy);
    for(let i=0;i<6;i++){const angle=i*TAU/6+t*.10,spread=73-pressure*21;mesh(c,box,x+Math.cos(angle)*spread,y+Math.sin(angle)*spread,28,[.2,side*.34,-angle],red,t,energy,[1.6,.47,.34]);}
    halo(c,x,y,88,b+'30');
   }break;
  case 'chain':
   for(const side of [-1,1])for(let i=0;i<6;i++){
    const breaking=kind==='elimination'?impact:0;
    const swing=Math.sin(t*.83-i*.35+side)*12*(1+impact),x=960+side*868+swing+side*breaking*(i>=3?65:0),y=85+i*145+breaking*(i>=3?i*30:0);
    mesh(c,link,x,y,43,[.1,(i%2?1.18:.21)+swing*.011,swing*.013+side*breaking*(i>=3?.6:0)],i%3===0?gold:steel,t,energy,[.77,1.38,1]);
   }break;
  case 'alpine-preview':
   for(let i=0;i<4;i++){const x=((i*620+t*(kind==='attack'||kind==='fall'?26:13))%2540)-290;cloud(c,x,65+i%2*100,170,t,i);}
   for(const side of [-1,1]){
    const x=960+side*850,y=304;c.strokeStyle='#c9d7e1';c.lineWidth=5;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+128);c.stroke();
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+side*42,y-12+Math.sin(t*2)*8,x+side*80,y+9);c.quadraticCurveTo(x+side*43,y+34+Math.sin(t*2+.6)*8,x,y+32);c.closePath();c.fillStyle=b;c.fill();
   }break;
 }
 c.restore();
}
