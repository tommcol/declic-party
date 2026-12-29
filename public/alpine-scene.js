import {ALPINE_ART} from './tyrolien-ui.js';

const {points,stairs}=ALPINE_ART[6];
const colors=['#ff6656','#63c7ff','#75eeb4','#ffcb59','#d7aaff','#ff9943'],names=['Rouges','Bleus','Verts','Jaunes','Violets','Oranges'];
const faceX=[.54,.56,.58,.55,.5,.5];
const gold='#ffda8b',white='#fffcf0',navy='#05152c';
const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
function smooth(x){x=clamp(x);return x*x*(3-2*x);}
const rand=i=>Math.abs(Math.sin(i*238.32+45)*8347)%1;
export async function loadArt(){
 const art={};
 const files=['mountain-6',...names.map((_,i)=>'lab-'+i)];
 await Promise.all([document.fonts.load('bold 60px Barlow'),...files.map(async key=>{
  const img=new Image();img.src='/tyrolien-art/'+key+'.webp';await img.decode();art[key]=img;
 })]);
 return art;
}

function route(level,t){
 const [a,b]=stairs[level],path=[points[level],a,b,points[level+1]];
 const u=clamp(t/3.2)*3,i=Math.min(2,Math.floor(u));
 return path[i].map((v,j)=>lerp(v,path[i+1][j],u-i));
}
export function paint(c,art,story,time,reduced){
 const t=reduced?0:time;
 const current=story.scenes.filter(s=>time>=s.start-2).at(-1)||story.scenes[0];
 const {teams,target,start}=current,level=teams[target].position;
 const age=time-start,fall=level===6,intro=time<5,win=time>=34;
 const landing=fall?2.75:3.2;
 const progress=reduced?(age>=landing?4:0):age;
 const action=clamp((progress-.8)/1.95);
 const [x,y]=fall?[points[6][0]+192*action,points[6][1]-170*action+725*action**2]:route(level,progress);
 const focus=reduced?0:smooth((age+1.6)/1.8)*(1-smooth((age-3.1)/1.7));
 const zoom=1.167+focus*(fall?1.12:1.04);
 const dx=Math.min(0,Math.max(1920-1648*zoom,1150-x*zoom));
 const dy=Math.min(0,Math.max(1080-928*zoom,665-y*zoom));
 const W=1920,H=1080;
 function text(str,X,Y,size,color=white,align='left',max=1800){
  c.font='bold '+size+'px Barlow, sans-serif';c.fillStyle=color;c.textAlign=align;
  c.fillText(str,X,Y,max);
 }
 function gradient(x1,y1,x2,y2,...colors){
  const g=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 function glow(X,Y,r,color){
  const g=c.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(X-r,Y-r,r*2,r*2);
 }
 function oval(X,Y,w,h,color){
  c.beginPath();c.ellipse(X,Y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
 }
 function portrait(i,m,X,Y,r){
  const pic=art['lab-'+i];
  oval(X,Y,r+5,r+5,colors[i]);c.save();c.beginPath();c.arc(X,Y,r,r,0,Math.PI*2);c.clip();
  const k=4.5*r/pic.height;
  c.drawImage(pic,X-pic.width*k*faceX[i],Y-pic.height*k*.245,pic.width*k,pic.height*k);c.restore();
 }
 function actor(i,X,Y,h,step=0,angle=0){
  const pic=art['lab-'+i],w=h*pic.width/pic.height;
  c.save();c.translate(X,Y);c.rotate(angle);
  const hip=[.76,.75,.75,.78,.76,.76][i],mid=[.51,.50,.54,.52,.50,.50][i];
  const stride=Math.sin(step);
  c.translate(-w/2,-h-9*Math.abs(stride)-h*.008*Math.sin(t*3+i));
  if(!step)c.drawImage(pic,0,0,w,h);
  else{
   c.drawImage(pic,0,0,pic.width,hip*pic.height,0,0,w,hip*h);
   for(const side of [-1,1]){
    const a=side<0?0:mid,b=side<0?mid:1;
    c.save();c.translate(w*(a+b)/2,h*hip);c.rotate(side*stride*.34);
    c.drawImage(pic,a*pic.width,hip*pic.height-3,(b-a)*pic.width,(1-hip)*pic.height+3,-w*(b-a)/2,-3*h/pic.height,w*(b-a),h*(1-hip)+3*h/pic.height);
    c.restore();
   }
  }
  c.restore();
 }
 function burst(X,Y,u,n,r){
  if(u<0||u>=1||reduced)return;
  c.save();c.globalAlpha=1-u*u;
  for(let i=0;i<n;i++){
   const a=rand(i)*6.283,d=r*(.25+.75*rand(i+88))*(1-(1-u)**3);
   c.save();c.translate(X+d*Math.cos(a),Y+d*Math.sin(a)+u*u*r*.65);c.rotate(a+5*u);
   c.fillStyle=[gold,white,'#8de6ff','#ffa439'][i%4];c.fillRect(0,0,4,4+12*rand(i+1));c.restore();
  }c.restore();
 }
 function snow(layer){
  c.save();c.fillStyle='#fffcf2';
  for(let i=0;i<(layer?45:140);i++){
   const k=rand(i+516),z=layer?2+k*3:.5+k*1.5;
   const X=(rand(i+53)*2100+5*t*z+Math.sin(t*.7+i)*16+dx*.06*z)%2100;
   const Y=(rand(i+7)*1190+t*(16+z*13)+dy*.04*z)%1190;
   c.globalAlpha=(layer?.36:.75)*k;c.beginPath();c.arc((X+2100)%2100-70,(Y+1190)%1190-50,z,0,Math.PI*2);c.fill();
  }c.restore();
 }
 c.save();
 c.imageSmoothingQuality='high';
 c.scale(c.canvas.width/W,c.canvas.height/H);
 c.drawImage(art['mountain-6'],dx,dy,1648*zoom,928*zoom);
 snow(0);
 c.save();c.translate(dx,dy);c.scale(zoom,zoom);
 glow(1345,177,106+12*Math.sin(t*3),'#ffb43899');
 for(const [a,b] of points)glow(a,b,78+12*Math.sin(t*2+a),'#ffd87b50');
 if(!intro&&!win){
  for(const i of teams.map((_,i)=>i).filter(i=>i!==target).concat(target)){
   const team=teams[i],active=i===target;
   if(team.eliminated||(active&&fall&&age>=2.75))continue;
   const [a,b]=active?[x,y]:points[team.position];
   const same=teams.filter(v=>!v.eliminated&&v.position===team.position);
   const shift=(same.indexOf(team)-(same.length-1)/2)*98;
   const offset=active?shift*(1-smooth(progress)):shift;
   const split=teams.some(v=>!v.eliminated&&v.position===level+1);
   const lateral=split&&!fall?smooth((progress-2)/1.2)*49:0;
   const X=a+offset+(active?lateral:team.position===level+1?-lateral:0);
   const height=152-team.position*4+(active?focus*24:0);
   c.save();if(!active)c.globalAlpha=1-focus*.28;
   if(!active||!fall||action===0){
    oval(X,b,54,10,'#001128ac');oval(X,b,44,6,colors[i]);
   }
   if(active)glow(X,b-55,122,colors[i]+'90');
   const walking=active&&!fall&&progress>0&&progress<3.2;
   actor(i,X,b,height,walking?progress*Math.PI/.4:0,active&&fall?action*5.5:0);
   c.restore();
  }
  burst(x,y,(age-landing)/1.4,64,145);
  if(fall)burst(1345,180,(age-.8)/1.2,90,220);
 }
 c.restore();
 c.fillStyle=gradient(0,0,0,H,'#02091d65','transparent','transparent','#020b20ed');c.fillRect(0,0,W,H);
 c.fillStyle=gradient(0,0,intro||win?1320:930,0,'#020b20fa','#031736cf','transparent');c.fillRect(0,0,W,H);
 if(intro||win){
  const m=win?time-34:time;
  const hero=story.champion;
  const large=story.count>4;
  const order=large?[0,1,4,2,3,5]:[0,1,2,3];
  for(const i of win?[hero]:order.filter(i=>i<story.count)){
   const X=win?1430:large?[1040,1375,1010,1350,1695,1690][i]:[1196,1560,1032,1730][i];
   const h=win?850:large?[560,583,414,435,545,410][i]:[641,585,410,425][i];
   const Y=win?981:large?[754,737,1006,1006,754,1006][i]:[941,941,982,982][i];
   glow(X,Y-h/2,h*.67,i===hero?'#58c5ff87':'#ffb44970');
   oval(X,Y,h*.37,31,'#03102297');
   actor(i,X,Y,h*(1+(reduced?0:.035*smooth(m/5))),0,win?.025*Math.sin(t*3):0);
  }
  if(win)for(let i=0;i<6;i++)burst(230+rand(i)*1480,100+rand(i+6)*400,(m-.72*i)/1.8,120,350);
  const center=large&&!win?417:471;
  c.save();c.translate(center,329);
  c.strokeStyle=gold;c.lineWidth=4;c.beginPath();
  for(const side of [-1,1]){c.moveTo(side*324,0);c.lineTo(side*108,0);c.lineTo(side*57,-49);c.lineTo(side*33,-26);c.lineTo(0,-80);}
  c.stroke();c.restore();
  text('D É C L I C    P A R T Y',center,395,42,gold,'center');
  text(win?'VICTOIRE':'LE TYROLIEN',center,602,win?214:178,gradient(0,475,0,610,'#fffbed','#ffdc91','#dd8c34'),'center',large&&!win?750:814);
  text(win?'LES BLEUS':'LA COURSE DES CIMES',center,697,68,white,'center');
  if(!win)text(story.count+' équipes  •  6 paliers',center,798,41,'#bfdbf6','center');
 }else{
  const attack=start===15;
  const done=age>=landing;
  const title=age<0?(attack?'ATTAQUE':start===29?'DUEL FINAL':'VERDICT'):fall?(done?'ÉLIMINATION':'LA CHUTE'):done?'PALIER '+(level+1):'ASCENSION';
  text('LE TYROLIEN    /    '+(start===29?'FINALE':attack?'BONUS':'GRAND SOIR'),82,110,36,gold);
  c.fillStyle=gradient(80,0,670,0,gold,'transparent');c.fillRect(82,137,600,3);
  text(title,79,295,115,white,'left',636);
  const who=attack&&age<0?1:target;
  portrait(who,attack&&age<0?'ready':'fear',174,437,86);
  text('Les '+names[who],291,431,72,colors[who]);
  text(attack&&age<0?'4 premières places de suite':fall?done?'Hors course':'Au bord du vide':('Palier '+level+'  →  '+(level+1)),293,489,36);
  if(attack)text('Vote des Bleus  •  '+(story.count===2?'3 voix sur 3':'2 voix sur 3')+' contre les '+names[target],82,603,34,gold);
  else if(age<0)text(start===29?'Quelques manches plus tard…':'La dernière équipe monte !',82,604,43,gold);
  else if(fall&&!done)text('Le septième pas est de trop…',82,604,41,gold);
  else if(!fall)text('Derniers de la manche',82,604,41,gold);
  for(let i=0;i<teams.length;i++){
   const team=teams[i],out=team.eliminated||(done&&i===target&&fall);
   const width=Math.min(455,1800/teams.length),X=960-width*teams.length/2+i*width+6;
   c.save();if(out)c.globalAlpha=.66;
   c.fillStyle=navy;c.beginPath();c.roundRect(X,906,width-12,124,23);c.fill();
   c.strokeStyle=i===target?gold:'#58728a';c.lineWidth=i===target?4:1;c.stroke();
   portrait(i,out||i===target?'fear':'relief',X+55,968,38);
   text(names[i],X+112,963,41,colors[i]);
   text(out?'Éliminés':age<0&&!attack?current.correct[i]+' sur 3':'Palier '+(team.position+Number(done&&i===target))+' sur 6',X+112,1005,29);
   c.restore();
  }
 }
 snow(1);
 if(!reduced)for(const cut of [5,13,20,27,34]){
  const opacity=1-Math.abs(time-cut+.27)/.27;
  if(opacity>0){c.globalAlpha=opacity*.94;c.fillStyle=navy;c.fillRect(0,0,W,H);}
 }
 c.restore();
}
