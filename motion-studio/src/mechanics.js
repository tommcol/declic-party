Stage.prototype.mechanic=function({c,a,b,game,id,title,p,t,sim,settings}){
  label(c,title.toUpperCase(),960,249,56,a,'center',900,1600);
  switch(id){
    case 'spot': {
      circle(c,960,546,223,'#111722e7');ring(c,960,546,230,a,7);
      const n=28;
      for(let i=0;i<n;i++){
        const angle=i*TAU/n+t*.8;
        const dist=108+(28+45*Math.sin(i*.65+t*5)**2);
        line(c,960+82*Math.cos(angle),546+82*Math.sin(angle),960+dist*Math.cos(angle),546+dist*Math.sin(angle),i%3?a:b,11);
      }
      circle(c,960,546,53,a);circle(c,960,546,11,'#181522');
      label(c,'En direct du Grand Studio',960,858,41);break;
    }
    case 'bingo': {
      const col=[0,5,10,15,20],row=[10,11,12,13,14];
      const picked=new Set([...row,...col].slice(0,Math.floor(p*14)));
      for(let i=0;i<25;i++){
        const x=664+i%5*121,y=338+Math.floor(i/5)*103;
        rect(c,x,y,104,86,picked.has(i)?row.includes(i)?a:b:'#17202de8',9);
        label(c,picked.has(i)?'✓':String(i+1),x+52,y+43,36,picked.has(i)?'#151622':'#fff7e8');
      }
      if(p>.43){line(c,601,588,1318,588,a,5);label(c,'LIGNE',520,588,31,a);}
      if(p>.79){line(c,716,314,716,841,b,5);label(c,'COLONNE',716,878,31,b);}
      break;
    }
    case 'timeline': {
      line(c,325,624,1595,624,b,5);
      const years=[1979,1982,1987,1994,2005];
      years.forEach((v,i)=>{
        const x=390+i*285;
        circle(c,x,624,i===2?18:11,i===2?a:b);
        label(c,String(v),x,682,42,i===2?a:'#fff9ea');
      });
      const u=ease(p*1.65),x=960+(1-u)*620,y=486-(1-u)*146;
      rect(c,x-248,y-69,496,138,'#163139',10);ring(c,x-192,y,25,a,4);
      label(c,'MINUIT SOLAIRE',x+18,y,40,'#fff9ea','center',900,388);
      line(c,x,y+70,960,607,a+'8b',3);
      break;
    }
    case 'flip': {
      for(let i=0;i<4;i++){
        const x=181+i*410, open=ease(p*2.7-i*.3);
        this.album(c,x,360,318,i,a,b,open);
        label(c,'ABCD'[i]+'  '+worlds[game][5][i],x+159,733,40,(i===0&&p>.69)?a:'#fff9ec');
        if(i===0&&p>.69){rect(c,x,693,318,5,a);label(c,'POCHETTE GAGNANTE',x+159,809,28,a);}
      }
      break;
    }
    case 'impulse': {
      const amp=Math.exp(-((p-.32)**2)/.027);
      for(let i=0;i<110;i++){
        const x=278+i*12.6, h=10+350*amp*Math.abs(Math.sin(i*.32+t*7))*Math.exp(-((i-54)**2)/800);
        rect(c,x,563-h/2,6,h,i%7?a:b,3);
      }
      line(c,260,563,1660,563,a+'8a');
      rect(c,260,707,1399,10,'#4e5867',5);rect(c,260,707,1399*p,10,b,5);
      label(c,Math.min(1,p*2.4).toFixed(2).replace('.',',')+' s',960,815,56,a);
      break;
    }
    case 'lives': {
      for(let side=0;side<2;side++){
        const x=side?1305:615, pts=side?2:p>.75?0:p>.37?1:2;
        const who=sim.players[side]?.name||'Joueur témoin';
        rect(c,x-283,360,566,365,'#20202aed',16);
        label(c,who,x,457,66,'#fff7e9');
        for(let i=0;i<3;i++){circle(c,x+(i-1)*126,598,49,i<pts?side?b:a:'#51505d');label(c,'♥',x+(i-1)*126,600,48,'#171926');}
        if(!pts)label(c,'ÉLIMINATION',x,787,42,a);
      }
      label(c,'DUEL',960,533,48,a);break;
    }
    case 'bank': {
      const steps=Math.min(6,Math.floor(p*9)), secured=p>.58, broken=p>.84;
      for(let i=0;i<6;i++){
        const x=437+i*209,y=510+(broken&&i>=4?(i-3)*74*ease((p-.84)*7):0);
        c.save();c.translate(x,y);c.rotate(i%2?.28:-.28);
        c.strokeStyle=i<steps?(secured?b:a):'#626171';c.lineWidth=28;c.beginPath();c.roundRect(-117,-55,234,110,55);c.stroke();
        c.restore();
      }
      label(c,secured?'450 PTS SÉCURISÉS':Math.round(450*p/.58)+' PTS À RISQUE',960,736,64,secured?b:a);
      if(broken)label(c,'Chaîne rompue',960,817,36,'#fff0d9');
      break;
    }
    case 'projection': {
      const open=ease(p*1.9);
      rect(c,452,355,1016,438,'#ffdea4',14);rect(c,477,382,966,384,'#20202c',8);
      label(c,'L’ORCHESTRE',960,507,92,'#ffe9c9','center',900,922);
      label(c,'DES OMBRES',960,619,91,a,'center',900,922);
      for(let i=0;i<18;i++){
        const x=438+i*59;
        rect(c,x,337,29,12,a+'95',3);rect(c,x,799,29,12,a+'95',3);
      }
      for(let side=0;side<2;side++)for(let i=0;i<15;i++){
        const x=side?W-(i+1)*42+open*424:(i-1)*42-open*424;
        rect(c,x,321,45,509,i%2?'#631d2a':'#461725',5);
      }
      break;
    }
    case 'versions': {
      for(let i=0;i<2;i++){
        const x=i?1295:625,color=i?b:a,active=(p>.52)===Boolean(i);
        ring(c,x,543,180,color,6);circle(c,x,543,164,'#111520');
        for(let j=1;j<8;j++)ring(c,x,543,j*20,color+'5a',2);
        circle(c,x,543,57,color);
        const angle=active?t*3.4:0;
        circle(c,x+126*Math.cos(angle),543+126*Math.sin(angle),11,color);
        label(c,i?'REPRISE':'ORIGINALE',x,777,47,color);
        label(c,i?'Iris Mont · 2005':'Les Étoiles de Verre · 1987',x,841,32);
      }
      label(c,'VS',960,553,58,'#fff9e9');break;
    }
    case 'climb': {
      const count=clamp(settings.teams,2,6), lanes=Array.from({length:count},(_,i)=>335+i*1250/(count-1));
      for(let level=0;level<=6;level++){
        const y=812-level*68;
        line(c,228,y,1678,y,level===6?a+'b0':'#eefaff55',2);
        label(c,level===0?'SOL':String(level),158,y,32,a);
      }
      const seedPos=lanes.map((_,i)=>i===0?2:i===count-1?6:i%6);
      for(const [i,x] of lanes.entries()){
        const base=seedPos[i];
        const move=i===count-1?ease((p-.21)*3.25):i===0?ease((p-.63)*4.4):0;
        const y=i===count-1&&p>.53?404+(p-.53)**2*1770:812-(base+move)*68;
        line(c,x,375,x,829,'#ddf5ff80',3);
        circle(c,x,y,35,teamColors[i]);label(c,String(i+1),x,y,36,'#152333','center',900);
        label(c,teamNames[i],x,865,32,teamColors[i],'center',750,160);
      }
      label(c,p>.63?'4 premières places · vote d’attaque · Ambre +1':p>.53?'7ᵉ déplacement · chute':p>.21?'Dernière équipe · monte d’un palier':'Positions des équipes simulées',960,322,35,'#fff9ec');
      break;
    }
  }
};
