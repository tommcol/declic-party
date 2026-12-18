// Cinematic event choreography, drawn on a persistent transparent 16:9 plane.
// No scores, no answers and no timing changes; event cues are display-only.
const W=1920,H=1080,PI=Math.PI,TAU=2*PI;
const units=new WeakMap();
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>1-(1-clamp(v))**3;
const fade=p=>Math.sin(PI*clamp(p))**.8;
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const tones={laboratory:['#e8f4ff','#f9d79c'],plateau:['#f9d79c','#ffefcc'],studio:['#ffce87','#75d9ef'],disco:['#ffd087','#ff8aa2'],chronology:['#dfb776','#a2e8db'],duel:['#ffaa68','#82dfff'],cinema:['#ffd89c','#c44c4c'],gallery:['#ffa873','#9beacf'],arena:['#ffac72','#f6705c'],chain:['#ffad6e','#b9d1e5'],'alpine-preview':['#d0f0ff','#f9d197']};
function stroke(c,x,y,xx,yy,col,width=3){c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function ring(c,x,y,r,col,width=3,ry=r){c.beginPath();c.ellipse(x,y,Math.max(1,r),Math.max(1,ry),0,0,TAU);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function poly(c,points,col){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=col;c.fill();}
function light(c,x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
function beam(c,x,y,tx,ty,w,col){const g=c.createLinearGradient(x,y,tx,ty);g.addColorStop(0,col);g.addColorStop(1,'#0000');poly(c,[[x-4,y],[x+4,y],[tx+w,ty],[tx-w,ty]],g);}
function sparks(c,p,n,a,b,style='rise'){
 const q=ease(p);
 for(let i=0;i<n;i++){
  const side=i%2?1:-1,seed=i+1,angle=rand(seed*3)*TAU;
  let x=960+side*(570+rand(seed)*300),y=H-35-rand(seed*7)*100;
  let vx=side*(40+rand(seed*4)*180),vy=-200-rand(seed*9)*550;
  if(style==='fall'){y=80+rand(seed*9)*200;vy=200+rand(seed*7)*500;}
  if(style==='burst'){x=960+side*680;y=540;vx=Math.cos(angle)*360;vy=Math.sin(angle)*480;}
  x+=vx*q;y+=vy*q+170*p*p;
  const length=8+rand(seed*8)*26;
  c.globalAlpha=fade(p)*(0.35+rand(seed*2)*.6);
  stroke(c,x,y,x-vx*.022,y-vy*.022,length>20?a:b,1+rand(seed*11)*4);
 }
 c.globalAlpha=1;
}
const scenes={
 studio(c,p,a,b,n){const q=ease(p);for(let i=0;i<6;i++)beam(c,70+i*350,0,960+(i-2.5)*220*q,H,140,(i%2?a:b)+'90');for(let i=0;i<3;i++)ring(c,960,1030,420+q*750+i*55,a+'9b',4,60+q*170+i*15);sparks(c,p,n,a,b);},
 disco(c,p,a,b,n){const q=ease(p);for(let row=0;row<4;row++)for(let col=0;col<12;col++){const x=90+col*158,y=H-42-row*43,delay=(col+row)*.025;const v=clamp((p-delay)*4);if(v>0){c.globalAlpha=fade(v);poly(c,[[x,y],[x+143,y],[x+134,y+30],[x-8,y+30]],(row%2?a:b)+'bb');}}c.globalAlpha=1;for(let i=0;i<16;i++){const angle=i*TAU/16+q;beam(c,960,80,960+Math.cos(angle)*1220,470+Math.sin(angle)*600,70,a+'7f');}sparks(c,p,n,a,b);},
 chronology(c,p,a,b,n){const q=ease(p);for(let i=0;i<9;i++){let r=150+q*1150+i*70;ring(c,960,540,r,(i%2?a:b)+'ac',2+i%4,r*.61);for(let k=0;k<8;k++){const theta=k*TAU/8+i*.2;const x=960+Math.cos(theta)*r,y=540+Math.sin(theta)*r*.61;stroke(c,x,y,960+Math.cos(theta)*(r+23),540+Math.sin(theta)*(r+23)*.61,a+'9a',5);}}sparks(c,p,Math.floor(n/2),a,b,'burst');},
 duel(c,p,a,b,n){const q=ease(p);for(let i=0;i<7;i++){const y=90+i*150,dx=450*q;poly(c,[[0,y],[dx+190,y-80],[dx+240,y-52],[0,y+44]],a+'b0');poly(c,[[W,y],[W-dx-190,y+80],[W-dx-240,y+52],[W,y-44]],b+'b0');}for(let i=0;i<3;i++)stroke(c,960-70+i*70,-30,960+70+i*70,H,a+'88',3);sparks(c,p,n,a,b,'burst');},
 cinema(c,p,a,b,n){const q=ease(p);for(let side=0;side<2;side++){const x=side?W-100:100;beam(c,x,0,960+(side?200:-200)*q,H,310,a+'b0');for(let i=0;i<12;i++){const y=(i*100+q*240)%H;c.fillStyle=a+'99';c.fillRect(side?W-50:22,y,27,42);}}for(let i=0;i<3;i++)ring(c,960,1000,320+q*620+i*62,a+'68',4,50+q*90+i*15);sparks(c,p,Math.floor(n/2),a,b);},
 gallery(c,p,a,b,n){const q=ease(p);for(let side of [-1,1]){const x=960+side*(770-q*150),y=540;for(let i=0;i<9;i++)ring(c,x,y,65+i*29+q*85,a+'93',2);stroke(c,x,y,x+side*280*Math.cos(q*TAU),y-290*Math.sin(q*PI),b+'c0',8);light(c,x,y,260,a+'35');}sparks(c,p,n,a,b,'burst');},
 arena(c,p,a,b,n,kind){const q=ease(p);for(let i=0;i<5;i++)ring(c,960,540,540+q*500+i*76,(kind==='elimination'?b:a)+'9c',5,310+q*280+i*39);for(let side of [-1,1]){const x=960+side*920;let y=H;for(let i=0;i<7;i++){const xx=x-side*(i*40+rand(i+side)*75)*q,yy=H-i*130;stroke(c,x,y,xx,yy,b+'9a',2+i%3);y=yy;}}sparks(c,p,n,a,b,kind==='elimination'?'fall':'rise');},
 chain(c,p,a,b,n,kind){const q=ease(p);for(let side of [-1,1])for(let i=0;i<6;i++){const x=960+side*(850+q*(kind==='elimination'?100:-160)),y=110+i*180;ring(c,x,y,42+q*12,b+'b8',8,66+q*18);stroke(c,x-side*42,y,x+side*42,y,a+'b0',3);}sparks(c,p,n,a,b,kind==='elimination'?'burst':'rise');},
 'alpine-preview'(c,p,a,b,n,kind){const q=ease(p);for(let i=0;i<n;i++){const x=rand(i*3+1)*W,y=(rand(i*7+2)*H+q*(kind==='fall'?540:210))%H;c.globalAlpha=fade(p)*(.2+rand(i*8)*.7);stroke(c,x,y,x+(kind==='attack'?35:10),y+9+q*24,a,1+i%3);}c.globalAlpha=1;for(let side of [-1,1]){const x=960+side*780;beam(c,x,0,960+side*(kind==='attack'?80:540),H,200,(kind==='fall'?b:a)+'87');}if(kind==='victory')sparks(c,p,n,a,b);},
 laboratory(c,p,a,b,n){const q=ease(p);for(const side of [-1,1]){const x=960+side*820;for(let i=0;i<8;i++){const y=180+i*100;stroke(c,x,y,x-side*(30+q*100),y,b+'99',3);}ring(c,x,540,80+q*110,a+'99',4);}sparks(c,p,Math.floor(n/2),a,b,'burst');},
 plateau(c,p,a,b,n){scenes.studio(c,p,a,b,n);}
};
export function eventDuration(kind){return ['victory','podium'].includes(kind)?4.2:kind==='opening'?2.4:kind==='closed'?.9:kind==='suspense'?5:['fall','attack','elimination','bingo'].includes(kind)?2.5:1.75;}
// Only authoritative clocks determine whether the answer window is ending.
export function clockStageCue(state,now){
 if(!state?.active||!Number.isFinite(state.until)||now<state.before)return null;
 if(now>=state.until)return 'closed';
 if(state.until-now<=5000)return 'suspense';
 return null;
}
// Paint in the wings and on the apron so the question and vote counts stay legible.
const closingActs={
 studio(c,q,a,b){
  for(let i=0;i<6;i++){
   const x=90+i*348;
   beam(c,x,0,960+(x-960)*(1-q*.83),1040,95,(i%2?a:b)+'c5');
  }
  for(const side of [-1,1])stroke(c,960+side*840,1010,960+side*(840-700*q),1010,a,6);
 },
 disco(c,q,a,b){
  for(let row=0;row<3;row++)for(let col=0;col<16;col++){
   const x=85+col*110,y=938+row*42;
   const lit=q>Math.abs(col-7.5)/13+row*.12;
   poly(c,[[x,y],[x+99,y],[x+105,y+30],[x-6,y+30]],lit?a+'ee':b+'39');
  }
 },
 chronology(c,q,a,b){
  for(const x of [165,1755]){
   ring(c,x,520,135,a+'aa',4);
   for(let i=0;i<12;i++){
    const angle=i*TAU/12;
    stroke(c,x+Math.cos(angle)*113,520+Math.sin(angle)*113,x+Math.cos(angle)*129,520+Math.sin(angle)*129,b+'ac',4);
   }
   const angle=-PI/2-q*TAU;
   stroke(c,x,520,x+Math.cos(angle)*103,520+Math.sin(angle)*103,a,7);
  }
 },
 gallery(c,q,a,b){
  for(const x of [195,1725]){
   ring(c,x,535,152,a+'af',3);
   for(let i=0;i<6;i++)ring(c,x,535,45+i*18,b+'62',2);
   const angle=-PI*.75+q*.58;
   stroke(c,x+115,412,x+115+Math.cos(angle)*190,412-Math.sin(angle)*190,a,8);
  }
 },
 duel(c,q,a,b){
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const x=960+side*(905-i*56),height=34+q*(i+1)*25;
   stroke(c,x,960,x,960-height,side<0?a:b,31);
  }
  stroke(c,960-q*350,984,960+q*350,984,a,5);
 },
 chain(c,q,a,b){
  for(const x of [125,1795])for(let i=0;i<6;i++){
   const y=125+i*(150+q*9);
   ring(c,x,y,i%2?20:52,i/6<q?a:b+'7b',9,66);
  }
 },
 arena(c,q,a,b){
  for(const side of [-1,1]){
   const x=960+side*825;
   poly(c,[[x,975],[x-side*(42+q*180),975],[x-side*(140+q*180),890],[x-side*110,890]],b+'99');
   beam(c,x,75,x-side*(130+q*150),950,110,a+'a8');
  }
 },
 'alpine-preview'(c,q,a,b){
  for(const side of [-1,1]){
   const x=960+side*880;
   for(let i=0;i<5;i++){
    const y=930-i*47,edge=x-side*i*27;
    stroke(c,edge,y,edge-side*65,y,i/5<q?b:a+'60',5);
   }
  }
 }
};
function suspenseFrame(c,p,a,b,scene,closed){
 const spread=closed?1:ease(p);
 c.globalAlpha=closed?fade(p):(.3+.7*p)*(.85+.15*Math.sin(TAU*(p*2+p*p)));
 (closingActs[scene]||closingActs.studio)(c,spread,a,b);
}
function championLights(c,p,a,b,count){
 const q=ease(p);
 c.globalAlpha=fade(p)*.85;
 for(let i=0;i<8;i++){const x=95+i*248;beam(c,x,0,960+(i-3.5)*225*(1-q*.5),H,120,(i%3?a:b)+'90');}
 for(let i=0;i<4;i++){const r=330+q*750+i*35;ring(c,960,1040,r,a+'a0',3,55+q*125+i*12);}
 for(let side of [-1,1])for(let i=0;i<4;i++){
  const y=120+i*230;light(c,960+side*(860-110*q),y,120,a+'40');
 }
 sparks(c,p,count,a,b,'rise');
}
// Each opening introduces an object from the game's rules, outside the title area.
const openingActs={
 studio(c,p,a,b){
  const level=ease(p*1.6);
  for(let i=0;i<4;i++){
   const x=175+i*114;
   beam(c,x,0,490+i*115,1050,100,(i%2?a:b)+'92');
  }
  for(const x of [405,1515])for(let i=0;i<13;i++){
   const height=(19+Math.sin(i*1.23+p*14)**2*92)*level;
   stroke(c,x-138+i*23,915,x-138+i*23,915-height,i%3?a:b,12);
  }
 },
 disco(c,p,a,b){
  for(const x of [385,1535]){
   for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const rise=ease((p-(row+col)*.035)*2.1);
    const y=670+row*62+(1-rise)*130;
    const left=x-124+col*62;
    c.fillStyle=row===2&&rise>.8?a+'e0':b+'36';
    c.fillRect(left,y,48,48);
    c.strokeStyle=a+'bf';c.lineWidth=3;c.strokeRect(left,y,48,48);
   }
   stroke(c,x-138,821,x-138+272*ease((p-.35)*3),821,a,5);
  }
 },
 chronology(c,p,a,b){
  const track=ease(p*1.7);
  for(const x of [400,1520]){
   stroke(c,x-223,852,x-223+446*track,852,a,7);
   for(let i=0;i<4;i++){
    const at=x-177+i*118;
    const drop=ease((p-i*.09)*2.2);
    stroke(c,at,852,at,852-50*drop,b,4);
    ring(c,at,792-(1-drop)*160,17+11*drop,i===2?a:b,6);
   }
  }
 },
 gallery(c,p,a,b){
  const pull=ease((p-.08)*1.8);
  for(const side of [-1,1]){
   const x=960+side*570,y=770;
   light(c,x,y,220,b+'3b');
   for(let i=0;i<6;i++)ring(c,x+side*pull*145,y,105-i*15,i%2?a+'a2':b+'92',5);
   poly(c,[[x-108,y-112],[x+101,y-93],[x+101,y+93],[x-108,y+112]],'#1c2433');
   stroke(c,x-108,y-112,x+101,y-93,a,6);
   stroke(c,x-108,y+112,x+101,y+93,b,5);
  }
 },
 duel(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*(590-100*ease(p)),col=side<0?a:b;
   ring(c,x,800,102,col,7,44);
   ring(c,x,800,70,col+'8b',5,29);
   const needle=-PI*.7+(side*p+.3)*.65;
   stroke(c,x+117,690,x+117+Math.cos(needle)*108,690-Math.sin(needle)*108,col,8);
   for(let i=0;i<5;i++){
    const height=25+(i+1)*14*Math.sin(p*8+i)**2;
    stroke(c,x-60+i*30,947,x-60+i*30,947-height,col+'af',12);
   }
  }
 },
 chain(c,p,a,b){
  for(const x of [395,1525])for(let i=0;i<5;i++){
   const hook=ease((p-i*.075)*2.3);
   ring(c,x-180+i*90,815+(1-hook)*125,i%2?32:50,hook>.78?a:b+'a0',9,i%2?49:29);
  }
 },
 arena(c,p,a,b){
  const closing=ease(p*1.6);
  for(const side of [-1,1]){
   const x=960+side*(650-100*closing);
   ring(c,x,849,166+35*closing,a+'88',6,60);
   ring(c,x,849,126,b+'bb',4,43);
   for(let i=0;i<3;i++){
    const at=x-70+i*70;
    const on=i<2||p<.53;
    if(on)light(c,at,849,52,a+'78');
    ring(c,at,849,18,on?a:b+'67',7);
   }
  }
 },
 'alpine-preview'(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*805;
   for(let i=0;i<6;i++){
    const y=951-i*44,edge=x-side*i*54;
    const on=ease(p*1.5)*6>i;
    stroke(c,edge,y,edge-side*77,y,on?a:b+'66',on?8:4);
    if(i<5)stroke(c,edge-side*58,y,edge-side*58,y-44,b+'91',4);
   }
   const step=Math.min(5,Math.floor(ease(p)*6));
   light(c,x-side*(37+54*step),939-step*44,75,b+'a0');
  }
 }
};
// The podium remains clear while the two wings replay a symbol of the win.
const victoryActs={
 studio(c,p,a,b){
  const q=ease(p*1.65);
  for(const side of [-1,1]){
   const x=960+side*630;
   beam(c,960+side*860,0,x,990,135,a+'bd');
   beam(c,960+side*430,0,x,990,150,b+'8b');
   for(let i=0;i<5;i++){
    const width=45+i*27;
    ring(c,x,935-i*11,width*q,a+'cb',4,13+i*5);
   }
  }
 },
 disco(c,p,a,b){
  for(const x of [365,1555])for(let row=0;row<4;row++)for(let col=0;col<4;col++){
   const lit=ease((p-(row+col)*.052)*3);
   const left=x-124+col*63,y=685+row*58;
   c.fillStyle=row===2?a+'ed':b+'79';
   c.fillRect(left,y+47*(1-lit),49,47*lit);
   if(row===2&&lit>.9)light(c,left+24,y+23,66,a+'80');
  }
 },
 chronology(c,p,a,b){
  for(const x of [370,1550]){
   const end=ease(p*1.9);
   stroke(c,x-176,824,x-176+352*end,824,a+'a4',5);
   for(let i=0;i<4;i++){
    const at=x-142+i*95,seen=ease((p-i*.13)*2.7);
    if(!seen)continue;
    stroke(c,at,824,at,824-76*seen,b,5);
    ring(c,at,822-76*seen,10+seen*14,a,5);
   }
   if(p>.48)ring(c,x+143,748,29+ease((p-.48)*2)*42,a+'98',4);
  }
 },
 gallery(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*575,y=779-120*ease(p*1.8);
   light(c,x,y,205,a+'98');
   for(let i=0;i<6;i++)ring(c,x,y,30+i*18,i%2?a:b+'a1',i===5?9:4);
   const turn=p*TAU*1.5;
   stroke(c,x+56*Math.cos(turn),y+56*Math.sin(turn),x+118*Math.cos(turn),y+118*Math.sin(turn),a,8);
  }
 },
 duel(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*570,col=side<0?a:b;
   const beat=Math.abs(Math.sin(p*TAU*(side<0?2:3)));
   ring(c,x,838,92+beat*31,col,7,48+beat*11);
   ring(c,x,838,38,col+'9c',4,20);
   beam(c,x,142,x-side*135*ease(p),903,124,col+'ba');
  }
 },
 chain(c,p,a,b){
  for(const x of [365,1555]){
   const lock=ease((p-.23)*2.7);
   for(let i=0;i<4;i++){
    const at=x-135+i*90,tilt=ease((p-i*.07)*2);
    ring(c,at,899-83*tilt,i%2?32:48,b+'c0',9,i%2?46:27);
   }
   c.strokeStyle=a;c.lineWidth=7;
   c.strokeRect(x-176*lock,755,352*lock,119);
   if(p>.63)light(c,x,813,145,a+'88');
  }
 },
 arena(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*(650-72*ease(p));
   beam(c,x,70,x-side*80,941,119,a+'ae');
   for(let i=0;i<3;i++){
    const at=x-75+i*75,on=i===1||p<.18+i*.06;
    if(on)light(c,at,839,67,i===1?a+'a2':b+'58');
    ring(c,at,839,i===1?25:17,on?a:b+'61',6);
   }
   stroke(c,x-136,899,x+136,899,a+'a4',5);
  }
 },
 'alpine-preview'(c,p,a,b){
  const crest=ease(p*1.45);
  for(const side of [-1,1]){
   const x=960+side*685,y=743-53*crest;
   const line=[[x-231,y+183],[x-70,y-42],[x,y+28],[x+99,y-94],[x+220,y+183]];
   for(let i=1;i<line.length;i++)stroke(c,...line[i-1],...line[i],i%2?a:b+'b9',6);
   const summit=x+99;
   light(c,summit,y-94,64+crest*50,b+'a2');
   stroke(c,summit,y-94,summit,y-176,b,6);
   poly(c,[[summit,y-176],[summit+side*(36+crest*42),y-159],[summit,y-140]],b);
  }
 }
};
// The reveal plays around the result. It never replaces the authoritative verdict.
const verdictActs={
 studio(c,p,a,b){
  const reach=ease(p);
  for(const side of [-1,1]){
   const x=960+side*802;
   beam(c,x,0,x-side*135*reach,932,125,a+'bc');
   for(let i=0;i<9;i++){
    const height=26+82*Math.sin(i*.68+p*8)**2;
    const at=x-side*i*23;
    stroke(c,at,930,at,930-height,i%3===0?a:b,9);
   }
  }
 },
 disco(c,p,a,b){
  for(const x of [235,1685]){
   for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    c.strokeStyle=b+'a0';c.lineWidth=3;
    c.strokeRect(x-104+j*54,685+i*54,43,43);
   }
   for(let i=0;i<4;i++){
    const lit=ease((p-i*.13)*3);
    const at=x-104+i*54;
    light(c,at+21,815,48,a+'9a');
    c.fillStyle=a;c.fillRect(at,793,43*lit,43);
   }
   stroke(c,x-110,844,x-110+213*ease(p*1.25),844,a,5);
  }
 },
 chronology(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*730,drop=ease(p*1.8);
   stroke(c,x-133,844,x+133,844,b,6);
   for(let i=-1;i<=1;i++)stroke(c,x+i*93,831,x+i*93,857,a,4);
   const pinY=838-(1-drop)*178;
   ring(c,x,pinY-28,23,a,8);
   stroke(c,x,pinY-5,x,pinY+6,a,6);
  }
 },
 gallery(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*720,y=756,slide=ease(p)*side*112;
   light(c,x+slide,y,185,b+'77');
   for(let i=0;i<6;i++)ring(c,x+slide,y,82-i*12,i%2?a:b,4);
   poly(c,[[x-78,y-90],[x+86,y-72],[x+86,y+71],[x-78,y+90]],'#132536');
   stroke(c,x-78,y-90,x+86,y-72,a,6);
   stroke(c,x-78,y+90,x+86,y+71,b,5);
  }
 },
 duel(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*765,col=side===-1?a:b;
   const beat=side===-1?ease(p*3):ease((p-.27)*2.5);
   ring(c,x,830,70+beat*36,col,7,36);
   const theta=-PI*.68+beat*.66;
   stroke(c,x+105,724,x+105+Math.cos(theta)*94,724-Math.sin(theta)*94,col,6);
   beam(c,x,80,x-side*beat*160,915,104,col+'90');
  }
 },
 chain(c,p,a,b){
  for(const x of [232,1688]){
   const shut=ease((p-.18)*2);
   for(let i=0;i<3;i++)ring(c,x-74+i*74,803+34*(1-shut),i%2?25:42,b,8,i%2?37:23);
   c.strokeStyle=a;c.lineWidth=6;
   c.strokeRect(x-126*shut,747,252*shut,116);
   stroke(c,x-139,869,x-139+278*shut,869,a,5);
  }
 },
 arena(c,p,a,b){
  for(const x of [230,1690]){
   beam(c,x,0,x,938,128,b+'9c');
   for(let i=0;i<3;i++){
    const at=x-71+i*71,on=i!==2||p<.32;
    if(on)light(c,at,847,57,a+'8b');
    ring(c,at,847,19,on?a:b+'68',7);
   }
   stroke(c,x-112,898,x+112,898,b+'b8',5);
  }
 },
 'alpine-preview'(c,p,a,b){
  for(const side of [-1,1]){
   const x=960+side*845;
   for(let i=0;i<4;i++){
    const at=x-side*i*58,y=922-i*49;
    const lit=ease(p*1.4)*4>i;
    stroke(c,at,y,at-side*70,y,lit?a:b+'60',lit?8:4);
   }
   light(c,x-side*(34+166*ease(p)),921-150*ease(p),70,b+'a4');
  }
 }
};
const themedVerdicts={disco:'bingo',chain:'bank',arena:'elimination','alpine-preview':'climb'};
export function paintEvent(c,{scene,kind,progress,count=64}){
 const p=clamp(progress);
 if(p>=1||p<=0)return;
 const [a,b]=tones[scene]||tones.plateau;
 c.save();
 c.globalAlpha=fade(p)*.75;
 // Keep central text unobscured: compositing masks the center using CSS.
 if(kind==='opening'&&openingActs[scene])openingActs[scene](c,p,a,b);
 else if((kind==='victory'||kind==='podium')&&victoryActs[scene])victoryActs[scene](c,p,a,b);
 else if(verdictActs[scene]&&(kind==='reveal'||kind===themedVerdicts[scene]))verdictActs[scene](c,p,a,b);
 else if(kind==='suspense'||kind==='closed')suspenseFrame(c,p,a,b,scene,kind==='closed');
 else {
  if(kind==='elimination'||kind==='fall'){
   c.globalAlpha=fade(p)*.75;
   for(const side of [-1,1]){
    const x=960+side*870;
    for(let i=0;i<5;i++){const y=120+i*180+ease(p)*140;stroke(c,x,y,x-side*120,y+95,'#f6705caa',7);}
   }
   sparks(c,p,Math.floor(count/2),'#f6705c',b,'fall');
  }else if(kind==='bank'||kind==='bingo'){
   for(const side of [-1,1])for(let i=0;i<5;i++){
    const x=960+side*(860-ease(p)*90),y=930-i*165;
    const r=24+ease(p)*48;
    ring(c,x,y,r,a+'bb',4);
    stroke(c,x-r*.4,y,x-r*.1,y+r*.3,b,5);
    stroke(c,x-r*.1,y+r*.3,x+r*.5,y-r*.4,b,5);
   }
   sparks(c,p,count,a,b,'rise');
  }else if(kind==='reveal'){
   const q=ease(p);
   for(const side of [-1,1]){
    const x=960+side*(650+q*310);
    beam(c,x,0,x-side*100,H,100,a+'90');
    stroke(c,x,100,x,980,b+'aa',5);
   }
   (scenes[scene]||scenes.plateau)(c,p,a,b,Math.floor(count/2),kind);
  }else {
   (scenes[scene]||scenes.plateau)(c,p,a,b,count,kind);
   if(kind==='victory'||kind==='podium')championLights(c,p,a,b,count);
  }
 }
 c.restore();
}
export function eventAllowed(kind){return ['opening','reveal','bank','bingo','elimination','climb','attack','fall','vote','victory','spotlight','suspense','closed','celebration','applause','podium'].includes(kind);}
export function triggerStageEvent(backdrop,scene,kind,quality,key,elapsed=0,manual=false){
 if(!backdrop||!eventAllowed(kind)||backdrop.hidden||document.hidden||backdrop.classList.contains('show-reduced'))return;
 if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let unit=units.get(backdrop);
 if(!unit){
  const canvas=document.createElement('canvas');canvas.className='show-event-plane';canvas.hidden=true;
  const c=canvas.getContext('2d');if(!c)return;
  unit={canvas,c,frame:0,key:null};units.set(backdrop,unit);backdrop.append(canvas);
 }
 if(manual&&unit.frame&&['reveal','bank','bingo','elimination','climb','attack','fall','victory','podium'].includes(unit.canvas.dataset.effect))return;
 if(key&&unit.key===key)return;
 unit.key=key||null;cancelAnimationFrame(unit.frame);
 const scale=quality==='light'?.5:quality==='standard'?.75:1;
 unit.canvas.width=W*scale;unit.canvas.height=H*scale;unit.canvas.hidden=false;
 const duration=eventDuration(kind)*1000;
 if(elapsed>=duration){unit.canvas.hidden=true;unit.frame=0;return;}
 const start=performance.now()-Math.max(0,elapsed);
 let last=-Infinity;const interval=1000/(quality==='light'?30:quality==='standard'?40:60);
 unit.canvas.dataset.effect=kind;
 unit.canvas.dataset.world=scene;
 const loop=now=>{
  if(backdrop.hidden||backdrop.classList.contains('show-reduced')||document.hidden||!unit.canvas.isConnected||matchMedia('(prefers-reduced-motion: reduce)').matches){unit.canvas.hidden=true;unit.frame=0;return;}
  const p=(now-start)/duration;
  if(p>=1){unit.canvas.hidden=true;unit.frame=0;return;}
  if(now-last<interval-1){unit.frame=requestAnimationFrame(loop);return;}
  last=now;
  const c=unit.c;c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,W,H);
  paintEvent(c,{scene,kind,progress:p,count:quality==='light'?24:quality==='standard'?48:86});
  unit.frame=requestAnimationFrame(loop);
 };
 unit.frame=requestAnimationFrame(loop);
}
export function stopStageEvent(backdrop){
 const unit=units.get(backdrop);if(!unit)return;
 cancelAnimationFrame(unit.frame);unit.frame=0;unit.canvas.hidden=true;unit.key=null;
}
