// Laboratory only. Songs, cover illustrations, dates and results are fictitious.
export const studios={
 blind:['Blind test','Grand Studio'],bingo:['Bingo musical','Studio 54'],
 timeline:['La Frise','Chronoscope'],covers:['La bonne pochette','Vinyl Factory'],
 coversQuiz:['Reprises','Battle Stage'],survival:['Dernier survivant','Arène'],
 chain:['Maillon faible','La Chaîne'],tyrolien:['Le Tyrolien','La course des cimes']
};
const script={
 blind:['Quel titre ?','ÉCLATS DE NUIT','Lina Sol   •   18 bonnes réponses'],
 bingo:['Dernière case','CARTON PLEIN','Camille   •   +300 points de bonus'],
 timeline:['Quelle époque ?','1996','Les heures bleues   •   Entre 1988 et 2004'],
 covers:['Quelle pochette ?','SOLEIL D’HIVER','Pochette C   •   Alma Nord'],
 coversQuiz:['Version originale','MALO','Reprise par Lou   •   Le grand large'],
 survival:['Dernier duel','NORA','Une vie restante   •   Victoire'],
 chain:['Points en jeu','270 POINTS','Sacha   •   Mise en sécurité']
};
const palette={blind:'#73deff',bingo:'#ffd67c',timeline:'#67f5d0',covers:'#ffb67a',coversQuiz:'#ffa196',survival:'#ffb13c',chain:'#ffcf70'};
export function studioStory(id){
 const extra={
  bingo:[[14.1,'grand-soir-public',.55]],survival:[[14,'grand-soir-public',.6]],
  covers:[[4,'scratch_001',.4]],chain:[[13.4,'impactMetal_heavy_001',.56]],
  timeline:[[12,'tick_004',.55],[12.5,'tick_004',.5]]
 };
 return {id,end:18,chapters:[[0,'Ouverture'],[4,'Extrait'],[12,'Suspense'],[13.5,'Révélation']],
  cues:[[.06,'vent',.29],[.2,'eclat',.27],[4,'lab/'+id,.78],[12,'roulement',.48],
   [13.5,['survival','bingo'].includes(id)?'final':'eclat',.55],...(extra[id]||[])]};
}
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=v=>1-(1-clamp(v))**3;
const rand=n=>Math.abs(Math.sin(n*57+432)*23847)%1;
const tau=Math.PI*2;
export function studioFrame(c,art,{id},time,reduced=false){
 const t=reduced?0:time,open=time<4,reveal=time>=13.5;
 const [name,venue]=studios[id],[question,answer,detail]=script[id];
 const accent=palette[id],gold='#ffda91',ivory='#fff9eb',black='#060d1b';
 const progress=clamp((time-4)/8),age=time-13.5,arrive=reduced?1:ease(age/.85);
 c.save();c.scale(c.canvas.width/1920,c.canvas.height/1080);
 function grad(x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
 }
 function label(str,x,y,size,color=ivory,max=1600,align='left'){
  c.font='bold '+size+'px Barlow, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y,max);
 }
 function box(x,y,w,h,r,fill,line,lw=2){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke();}
 }
 function arc(x,y,r,fill,stroke,width=1,span=tau){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,span-Math.PI/2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
 }
 function streak(x,y,w,col){c.fillStyle=grad(x,0,x+w,0,col,'transparent');c.fillRect(x,y,w,3);}
 const z=1+.035*Math.sin(t*.143)**2;
 c.drawImage(art,-1340*(z-1),-520*(z-1),1920*z,1080*z);
 c.fillStyle=grad(0,0,1580,0,'#030916f9','#040914c7','#02081700');c.fillRect(0,0,1920,1080);
 c.fillStyle=grad(0,700,0,1080,'#02091b00','#020713cd');c.fillRect(0,700,1920,380);
 // Backlit drifting dust and a sweep from the two studio lights.
 c.save();c.globalCompositeOperation='screen';
 for(let i=0;i<2;i++){
  c.save();c.translate(1100+i*560,-30);c.rotate(.38*Math.sin(t*.65+i*3));
  c.fillStyle=grad(0,0,0,930,accent+'42',accent+'00');c.beginPath();c.moveTo(-20,0);c.lineTo(20,0);c.lineTo(170,940);c.lineTo(-170,940);c.fill();c.restore();
 }
 for(let i=1;i<=86;i++){
  c.globalAlpha=.13+rand(i)*.58;
  arc(1920*rand(i+9)+20*Math.sin(i+t),1100-((1100*rand(i+89)+t*(15+42*rand(i)))%1100),.7+rand(2*i)*2.5,gold);
 }
 c.restore();
 const x=104;
 label('D É C L I C    P A R T Y',x,117,39,gold);
 streak(x,147,680,gold);
 if(open){
  const titles={bingo:['BINGO','MUSICAL'],covers:['LA BONNE','POCHETTE'],survival:['DERNIER','SURVIVANT'],chain:['MAILLON','FAIBLE']}[id]||[name.toUpperCase()];
  const y=titles.length>1?492:594;
  const offset=reduced?0:60*(1-ease(time/.92));
  label(venue.toUpperCase(),x,y-172,54,accent);
  titles.forEach((line,i)=>{
   const base=y+154*i;
   label(line,x-offset,base,175,grad(0,base-129,0,base,ivory,'#ffecbc','#eeb262'),960);
  });
  streak(x,760,860,accent);
  for(let i=0;i<55;i++){
   const h=7+Math.sin(i*.48+t*3)**2*(12+38*rand(i));
   box(x+i*13,840-h/2,6,h,3,accent);
  }
 }else{
  label(name.toUpperCase(),x,245,65,accent,880);
  label(reveal?answer:question,x,403+(reveal?38*(1-arrive):0),116,ivory,915);
  if(reveal)label(detail,x,482,46,gold,875);
  if(!reveal){
   const remain=Math.max(0,Math.ceil(12-time));
   arc(1784,127,68,'#020818df','#ffffff55',4);
   arc(1784,127,68,null,accent,8,tau*(1-progress));
   label(String(remain),1784,147,60,ivory,100,'center');
  }
  const hi=grad(0,540,0,900,'#ffeda7','#dc902f');
  if(id==='blind'){
   ['Les étoiles','Éclats de nuit','Sous la pluie','Rivage'].forEach((title,i)=>{
    const X=x+i%2*432-(reduced?0:80*(1-ease((time-4-i*.1)/.48))),Y=560+Math.floor(i/2)*139,hit=i===1&&reveal;
    box(X,Y,408,112,18,hit?hi:'#071529ed',hit?gold:'#7194ac',3);
    label('ABCD'[i],X+26,Y+73,46,hit?black:accent);
    label(title,X+97,Y+73,47,hit?black:ivory,284);
   });
  }else if(id==='bingo'){
   const titles=['Ciel','Été','Minuit','Reflet','Pluie','Aurore','Éden','Soleil','Bleu','Écho','Lune','Neige','Or','Feu','Libre','Brume'];
   for(let i=0;i<16;i++){
    const X=x+i%4*209,Y=522+Math.floor(i/4)*100,hit=i!==15||reveal;
    box(X,Y,195,86,14,hit?hi:black,hit?'#fff5b4':ivory,3);
    label(titles[i],X+97,Y+58,43,hit?black:ivory,170,'center');
   }
  }else if(id==='timeline'){
   const base=750;
   box(x,base-2,865,5,2,gold);
   [1988,reveal?'1996':'?',2004].forEach((year,i)=>{
    const X=x+110+318*i,Y=base-(i===1?(98+8*Math.sin(t*3))*(1-arrive):0);
    arc(X,Y,99,black,i===1?accent:gold,5);arc(X,Y,87,null,gold,1);
    label(String(year),X,Y+24,69,i===1?accent:ivory,150,'center');
   });
  }else if(id==='covers'){
   // Four fictional screen-printed sleeves. Draw the artwork at output resolution.
   const inks=[['#023555','#38ccc8'],['#622530','#ffb3af'],['#182859','#ffd686'],['#175036','#bbec9a']];
   for(let i=0;i<4;i++){
    const X=x+224*i,Y=600-(i===2?arrive*55:0)+(reduced?0:80*(1-ease((time-4-i*.13)/.6))),[a,b]=inks[i];
    c.save();c.translate(X,Y);
    box(0,0,204,204,2,grad(0,0,204,204,a,b),reveal&&i===2?gold:ivory,reveal&&i===2?7:1);
    c.clip();
    if(i===2){arc(103,79,53,b);for(let n=0;n<5;n++){c.fillStyle=n%2?a:'#344875';c.beginPath();c.moveTo(-20,180);c.lineTo(n*57,86+rand(n)*58);c.lineTo(285,225);c.lineTo(-20,230);c.fill();}}
    else for(let j=1;j<12;j++){
     if(i===0)arc(46,114,11*j,null,a,4);
     if(i===1)box(16*j,30+rand(j)*100,9,175,4,a);
     if(i===3)arc(20+rand(j)*155,16*j,14+j,b,a,4);
    }
    c.restore();label('ABCD'[i],X+102,Y+266,47,ivory,120,'center');
   }
  }else if(id==='coversQuiz'){
   for(let i=0;i<2;i++){
    const X=x+i*449,color=i?'#ffa291':'#84dafa';
    box(X,565,425,247,20,'#040c1bea',color,3);
    label(i?'REPRISE':'ORIGINAL',X+212,626,38,color,340,'center');
    label(i?'Lou':reveal?'Malo':'?',X+212,739,94,ivory,360,'center');
    for(let n=0;n<29;n++){const h=5+23*Math.sin(n*.3+t*4)**2;box(X+37+n*12,779-h/2,6,h,2,color);}
   }
  }else if(id==='survival'){
   ['Nora','Alex'].forEach((who,i)=>{
    const Y=620+i*150,alive=!reveal||!i;
    label(who,x,Y+24,75,alive?ivory:'#a1aabc');
    c.save();c.translate(460,Y);const pulse=alive?1.3+.11*Math.sin(t*6)**8:1; c.scale(pulse,pulse);
    c.fillStyle=alive?'#fd574d':'#4a4b56';
    c.fill(new Path2D('M0 32 C-86 -24,-24 -57,0 -28 C24 -57,86 -24,0 32'));c.restore();
    label(alive?'1 vie':'Éliminé',585,Y+20,50,alive?gold:'#a1aabc');
   });
  }else{
   const total=reveal?Math.round(270*arrive):270;
   [80,90,100,110,120,130].forEach((value,i)=>{
    const X=x+70+143*i;
    arc(X,654,63,i<3?hi:black,gold,4);
    label(String(value),X,672,50,i<3?black:ivory,95,'center');
   });
   label(reveal?'En banque   '+total:'À risque   270',x,835,69,reveal?gold:ivory);
  }
  if(reveal&&id==='chain'){
   // An open padlock snaps shut when the bank receives the points.
   c.save();c.translate(821,798);c.lineWidth=12;c.strokeStyle=gold;
   c.beginPath();c.arc(0,-18-32*(1-arrive),29,Math.PI,tau);c.stroke();
   box(-47,-21,94,78,11,hi);arc(0,8,10,black);box(-5,9,10,23,3,black);c.restore();
  }
  if(reveal&&id==='bingo'){
   c.save();c.translate(1145,778-82*Math.abs(Math.sin(age*5))*(reduced?0:1-clamp(age/2)));
   arc(0,0,105,hi,ivory,5);arc(0,0,84,black,gold,3);label('+300',0,22,61,gold,137,'center');c.restore();
  }
  if(!reveal){
   box(x,963,854,7,3,'#ffffff3b');box(x,963,854*progress,7,3,accent);
   label(time<12?'EXTRAIT MUSICAL':'RÉPONSES FERMÉES',x,935,32,accent);
   if(time<12)for(let k=0;k<51;k++){
    const h=4+(8+20*rand(k))*Math.sin(t*7+k*.28)**2;
    box(x+300+k*11,922-h/2,6,h,3,accent);
   }
  }else if(!reduced){
   for(let i=0;i<132;i++){
    const p=(age-rand(i)*.7)/3.7;
    if(p<0||p>1)continue;
    const angle=rand(i+55)*tau,r=(.3+rand(i))*650*ease(p*1.6);
    c.save();c.translate(1420+Math.cos(angle)*r,504+Math.sin(angle)*r+740*p*p);
    c.rotate(angle+9*p);c.globalAlpha=1-p*p;c.fillStyle=[gold,ivory,accent][i%3];c.fillRect(-3,-8,6,16);c.restore();
   }
  }
 }
 if(!reduced)for(const cut of [4,13.5]){
  const opacity=clamp(1-Math.abs(time-cut+.18)/.2);
  if(opacity){c.globalAlpha=opacity*.75;c.fillStyle=black;c.fillRect(0,0,1920,1080);}
 }
 c.restore();
}
