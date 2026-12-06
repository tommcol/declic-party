const effects = {
  grand: [
    ['Éventail de gala','Des faisceaux convergent vers le centre du plateau.','opening'],
    ['Rampe de scène','Les lampes s’allument en cascade au bord de la scène.','logo'],
    ['Éclats de trophée','Des reflets facettés encadrent les lauréats.','awards'],
    ['Couronne de finale','Des arcs dorés se referment autour du podium.','podium']
  ],
  blind: [
    ['Poursuites croisées','Quatre projecteurs se croisent puis cadrent la réponse.','track'],
    ['Gravure du disque','Les sillons tournent sur les ailes du plateau.','artist'],
    ['Vagues de basses','Le signal voyage dans des rampes de barres sonores.','visualizer'],
    ['Balises de réponse','Chaque réponse reçue allume un témoin sur scène.','answers']
  ],
  disco: [
    ['Boule à facettes','Les reflets disco balayent le plateau en spirale.','bingo'],
    ['Piste en cascade','Des rangées lumineuses s’allument sur la piste.','bingo'],
    ['Double bingo','Un faisceau horizontal puis un vertical traversent la grille.','bingo'],
    ['Rubans disco','Deux rubans ondulent autour du plateau.','podium']
  ],
  chrono: [
    ['Tunnel des décennies','Des cadres datés s’approchent comme dans un travelling.','timeline'],
    ['Aiguilles du temps','Les aiguilles d’horloge balayent les deux ailes du Chronoscope.','year'],
    ['Pellicule d’archives','Des dates défilent sur deux bandes d’archives.','timeline'],
    ['Insertion magnétique','Des repères convergent vers l’année où tombe la carte.','timeline']
  ],
  vinyl: [
    ['Platine en rotation','Les plateaux tournent et le bras de lecture descend.','flip'],
    ['Portiques de pochettes','Des pochettes basculent dans les ailes du décor.','cover'],
    ['Pressage vinyle','Deux presses referment leurs matrices autour du disque.','flip'],
    ['Balayage de vernis','Des reflets en diagonale traversent le décor de la pochette.','cover']
  ],
  pulse: [
    ['Impulsion calibrée','Une seule onde se propage avec le départ de l’extrait.','excerpt'],
    ['Mesure à l’oscilloscope','Deux traces différentes révèlent la forme du signal.','impulse'],
    ['Porte chronométrique','Les volets cadrent la scène après une seconde de jeu.','countdown'],
    ['Photo-finish','Des marqueurs traversent la ligne à l’arrivée des premières réponses.','fast']
  ],
  arena: [
    ['Arène qui se resserre','Des anneaux se referment autour des finalistes.','lives'],
    ['Portes de sortie','Les portes de l’arène se referment après une élimination.','out'],
    ['Braises du duel','Des sillons de braises remontent dans les ailes.','lives'],
    ['Bastions du vainqueur','Des colonnes montent autour de la dernière personne en jeu.','win']
  ],
  chain: [
    ['Maillons sous tension','Des chaînes se tendent et vibrent sur les bords.','bank'],
    ['Coffre des points','Les mâchoires du coffre se verrouillent à la sécurisation.','bank'],
    ['Onde de rupture','Des fragments tombent après la rupture de la chaîne.','bank'],
    ['Four de la forge','Des plaques chauffent progressivement à partir du sol.','streak']
  ],
  cinema: [
    ['Rideaux de velours','Les rideaux s’ouvrent de part et d’autre du titre.','projection'],
    ['Faisceau du projecteur','Le faisceau balaie l’écran et projette une pellicule.','track'],
    ['Changement de bobine','Les bobines tournent et déroulent leurs bandes perforées.','artist'],
    ['Générique déroulant','Les crédits fictifs remontent dans les ailes du Ciné Palace.','end']
  ],
  duel: [
    ['Face-à-face sonore','Deux surfaces sonores se répondent, côté originale et côté reprise.','versions'],
    ['Passage de relais','Une ligne de séparation bascule d’une version à l’autre.','versions'],
    ['Double platine','Les deux disques tournent dans des sens opposés.','versions'],
    ['Accord final','Les deux couleurs se rejoignent et dessinent un accord.','track']
  ],
  tyrolien: [
    ['Rafale en altitude','La neige arrive de biais et traverse la vallée.','climb'],
    ['Remontée mécanique','Des cabines se croisent sur les câbles de la station.','climb'],
    ['Balises de paliers','Les jalons réagissent à la montée et à l’attaque simulées.','climb'],
    ['Brouillard de vallée','Des nappes se croisent à différentes profondeurs.','climb']
  ]
};
function effectIndex(game,id,choice) {
  if(choice==='off')return -1;
  if(/^e[0-3]$/.test(choice))return Number(choice[1]);
  const kind=events[id][1];
  const direct={opening:0,logo:1,awards:2,track:0,artist:1,visualizer:2,answers:3,year:1,cover:3,excerpt:0,impulse:1,countdown:2,fast:3,out:1,projection:0,versions:0};
  const featured=game==='blind'?0:game==='disco'?2:game==='chrono'?3:game==='vinyl'?0:game==='pulse'?1:game==='arena'?0:game==='chain'?1:game==='cinema'?0:game==='duel'?0:2;
  const recommended=effects[game].findIndex(([, , cue])=>cue===id);
  const index=kind==='feature'?featured:recommended>=0?recommended:kind==='podium'?3:direct[id]??(kind==='wave'?2:kind==='score'?1:kind==='meter'?3:0);
  return choice==='alternate'?(index+1)%effects[game].length:index;
}
function effectName(game,id,choice){
  return effects[game][effectIndex(game,id,choice)]?.[0]||'Aucun effet';
}

function drawWorldEffect(c,state,index,a,b,beat,count,power) {
  if(index<0)return;
  const {game,p,ambient,t,id,sim,reduced}=state;
  const x0=960,y0=544,clock=reduced?0:ambient;
  const reveal=reduced?.7:smooth(p*3);
  const sine=(i=0)=>Math.sin(clock*1.65+i);
  const colors=[a,b];
  const band=(i,alpha='88')=>colors[i%2]+alpha;
  const sweep=(x,y,target,floor,width,color)=>{
    const g=c.createLinearGradient(x,y,target,floor);
    g.addColorStop(0,color+'c0');g.addColorStop(1,color+'00');
    polygon(c,[[x-9,y],[x+9,y],[target+width,floor],[target-width,floor]],g);
  };
  const arc=(x,y,r,start,end,color,width)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,start,end);c.stroke();
  };
  const disc=(x,y,angle,n=6)=>{
    circle(c,x,y,125,'#15141cdd');
    ring(c,x,y,124,a+'a0',4);
    for(let i=1;i<=n;i++)ring(c,x,y,18+i*15,band(i,'50'),2);
    circle(c,x,y,28,b+'bd');
    circle(c,x+92*Math.cos(angle),y+92*Math.sin(angle),7,a);
  };
  const strip=(x,start,w,items,step=104)=>{
    rect(c,x,132,w,800,'#151318a0');
    c.save();c.beginPath();c.rect(x,132,w,800);c.clip();
    for(let i=0;i<11;i++){
      const y=start+i*step;
      rect(c,x+5,y,8,15,a+'a5',2);rect(c,x+w-13,y,8,15,a+'a5',2);
      if(items.length)label(c,items[i%items.length],x+w/2,y+22,26,a+'bc','center',780,w-35);
      else rect(c,x+21,y+7,w-42,48,b+'51',2);
    }
    c.restore();
  };
  c.save();
  c.beginPath();c.rect(0,132,W,810);c.clip();
  c.globalAlpha=clamp(power*(reduced?.8:.86));
  switch(game+'-'+index){
    case 'grand-0':
    case 'blind-0':
      for(let i=0;i<6;i++){
        const x=124+i*335,target=x0+(x-x0)*(.85-.65*reveal)+sine(i*.8)*195*(1-reveal);
        sweep(x,132,target,930,200,colors[i%2]);
      }
      break;
    case 'grand-1':
    case 'blind-3': {
      const total=36, on=game==='blind'?Math.ceil(sim.arrived(p)/sim.players.length*total):Math.floor(reveal*total);
      for(let i=0;i<total;i++){
        const x=98+i*49,y=898-25*Math.cos(i*.19);
        rect(c,x,y,36,13,i<on?band(i,'e9'):'#77654d56',5);
        if(i<on&&i%3===0)glow(c,x+15,y,46,band(i,'4b'));
      }
      break;
    }
    case 'grand-2':
      for(let i=0;i<18;i++){
        const x=(i%2?1740:180)+sine(i*1.7)*140,y=175+(i%9)*84;
        const size=12+26*reveal*(.5+.5*sine(i));
        polygon(c,[[x,y-size],[x+size*.7,y],[x,y+size],[x-size*.7,y]],band(i,'95'));
      }
      break;
    case 'grand-3':
    case 'arena-0':
      for(let i=0;i<5;i++){
        const r=(game==='arena'?850-280*reveal:420+60*reveal)+i*78;
        arc(x0,y0,r,clock*.31+i*.6,clock*.31+i*.6+Math.PI*.57,band(i,'a4'),4+i%2*4);
        arc(x0,y0,r,Math.PI+clock*.31+i*.6,Math.PI+clock*.31+i*.6+Math.PI*.57,band(i,'78'),3);
      }
      break;
    case 'blind-1':
    case 'duel-2':
      for(let side=0;side<2;side++)disc(side?1710:210,558,clock*(side?-2:2),6);
      break;
    case 'blind-2':
    case 'duel-0':
      for(let side=0;side<2;side++)for(let i=0;i<22;i++){
        const x=side?1470+i*15:120+i*15;
        const active=game==='duel'&&((p>.52)!==Boolean(side))?.4:1;
        const h=14+active*(39+beat*390)*Math.abs(sine(i*.56+side*2));
        rect(c,x,877-h,9,h,band(side,'ca'),4);
      }
      break;
    case 'disco-0':
      for(let i=0;i<Math.min(34,count);i++){
        const angle=i*2.39+clock*.74,r=225+(i%9)*91;
        const x=x0+r*Math.cos(angle),y=490+r*.46*Math.sin(angle);
        const size=12+i%4*6;
        polygon(c,[[x-size,y],[x,y-size*.5],[x+size,y],[x,y+size*.5]],band(i,'a8'));
        if(i%3===0)glow(c,x,y,46,band(i,'53'));
      }
      break;
    case 'disco-1':
      for(let row=0;row<5;row++)for(let col=0;col<13;col++){
        const spread=36+row*9, x=x0+(col-6)*spread*1.9,y=768+row*34;
        const phase=(row+col)*.64-clock*3;
        rect(c,x,y,spread,18,band(row+col,Math.sin(phase)>.12?'85':'25'),3);
      }
      break;
    case 'disco-2':
      if(p>.43){
        const u=ease((p-.43)*8);
        for(let i=0;i<3;i++)line(c,604,582+i*5,604+725*u,582+i*5,band(i,'a1'),3);
        glow(c,604+725*u,588,47,a+'70');
      }
      if(p>.79){
        const u=ease((p-.79)*12);
        for(let i=0;i<3;i++)line(c,711+i*5,312,711+i*5,312+530*u,b+'a4',3);
        glow(c,716,312+530*u,47,b+'70');
      }
      break;
    case 'disco-3':
    case 'pulse-1':
    case 'duel-3':
      for(let side=0;side<2;side++) {
        const base=game==='disco'?(side?260:805):game==='pulse'?(side?824:713):796;
        let x=0,y=base;
        for(let i=1;i<=40;i++){
          const nx=i*48, u=i/40;
          const sign=side?-1:1;
          const amp=game==='duel'?86*u*(1-u)*4*(1-reveal):game==='disco'?52:35;
          const ny=base+Math.sin(u*TAU*(game==='pulse'?5:1.55)+clock*3+side)*amp*sign;
          line(c,x,y,nx,ny,band(side,'a4'),game==='disco'?11:4);
          x=nx;y=ny;
        }
      }
      break;
    case 'chrono-0':
      for(let i=0;i<6;i++){
        const u=(i/6+clock*.22)%1, w=310+u*790,h=150+u*355;
        line(c,x0-w,y0-h,x0-w,y0+h,band(i,'75'),4);
        line(c,x0+w,y0-h,x0+w,y0+h,band(i,'75'),4);
        line(c,x0-w,y0-h,x0+w,y0-h,band(i,'55'),3);
        if(w>610)label(c,1970+i*10,x0-w+51,y0-h+35,28,band(i,'cb'),'left');
      }
      break;
    case 'chrono-1':
      for(let side=0;side<2;side++){
        const x=side?1632:288, r=155;
        ring(c,x,567,r,band(side,'85'),4);
        for(let i=0;i<12;i++){
          const angle=i*TAU/12;
          line(c,x+Math.cos(angle)*133,567+Math.sin(angle)*133,x+Math.cos(angle)*150,567+Math.sin(angle)*150,band(side,'96'),4);
        }
        line(c,x,567,x+r*.83*Math.cos(clock*2+side),567+r*.83*Math.sin(clock*2+side),a+'d6',7);
        line(c,x,567,x+r*.56*Math.cos(clock*.45+side),567+r*.56*Math.sin(clock*.45+side),b+'c8',11);
      }
      break;
    case 'chrono-2':
    case 'cinema-1':
      strip(108,-60+clock*50%104,180,game==='chrono'?['1979','1987','1994','2005']:[]);
      strip(1627,-50+clock*65%104,180,game==='chrono'?['1968','1982','1991','2010']:[]);
      if(game==='cinema')sweep(1740,220,960+sine()*335,778,435,a);
      break;
    case 'chrono-3':
      for(let i=0;i<7;i++){
        const u=ease(clamp(p*2-i*.10)),x=960+(1-u)*(i%2?1:-1)*(320+i*74);
        polygon(c,[[x,729+i*18],[x+17,747+i*18],[x,765+i*18],[x-17,747+i*18]],band(i,'b7'));
      }
      line(c,960,694,960,866,a+'a3',4);
      break;
    case 'vinyl-0':
      for(let side=0;side<2;side++){
        const x=side?1700:220;
        disc(x,560,clock*(side?-1.6:1.6));
        const pivot=x+(side?-142:142),end=x+(side?-1:1)*(105-reveal*68);
        line(c,pivot,378,pivot,453,b+'d6',11);
        line(c,pivot,453,end,527,b+'d6',8);
        circle(c,end,527,11,a);
      }
      break;
    case 'vinyl-1':
      for(let i=0;i<8;i++){
        const x=(i<4?105:1585)+(i%4)*22,y=300+i%4*130;
        const w=175*(.15+.85*Math.abs(sine(i*.57)));
        rect(c,x+87-w/2,y,w,104,band(i,'76'),5);
        line(c,x+87-w/2,y+24,x+87+w/2,y+24,a+'a3',5);
      }
      break;
    case 'vinyl-2':
      for(const x of [190,1730]){
        disc(x,565,clock*.4);
        for(let i=0;i<2;i++){
          const y=i?740-reveal*103:390+reveal*103;
          rect(c,x-129,y,258,26,band(i,'b0'),6);
          for(let j=0;j<7;j++)rect(c,x-108+j*34,y+5,9,16,'#1515228d',2);
        }
      }
      break;
    case 'vinyl-3':
      for(let side=0;side<2;side++){
        const x=side?1550:95, y=320+sine(side)*135;
        const g=c.createLinearGradient(x,y,x+280,y+350);
        g.addColorStop(0,'#0000');g.addColorStop(.47,a+'a5');g.addColorStop(.56,b+'64');g.addColorStop(1,'#0000');
        polygon(c,[[x,y+130],[x+270,y],[x+270,y+125],[x,y+255]],g);
      }
      break;
    case 'pulse-0':{
      const u=clamp(t);
      const r=80+920*ease(u);
      ring(c,x0,y0,r,a+'9c',7,TAU);
      if(u>.08)ring(c,x0,y0,Math.max(1,r-87),b+'54',3);
      line(c,x0-870*u,862,x0+870*u,862,a+'be',5);
      break;
    }
    case 'pulse-2':
      for(let side=0;side<2;side++){
        const x=side?W-370+reveal*158:reveal*-158;
        polygon(c,[[x,132],[x+370,132],[x+225,932],[x,932]],band(side,'4d'));
        line(c,x+370,132,x+225,932,band(side,'b4'),7);
      }
      break;
    case 'pulse-3':
      for(let i=0;i<Math.min(8,sim.arrivals.length);i++){
        const y=723+i*24,u=ease((p-sim.arrivals[i].time*.65)*2.1);
        line(c,380,y,1538,y,'#ffffff3c',2);
        rect(c,380+u*1138,y-6,19,12,band(i,'d4'),4);
      }
      line(c,1538,705,1538,933,a+'d9',5);
      break;
    case 'arena-1':
    case 'chain-1':
      for(let side=0;side<2;side++){
        const x=side?W-410+230*(1-reveal):-230*(1-reveal);
        const dir=side?-1:1;
        for(let i=0;i<7;i++){
          const y=273+i*78;
          polygon(c,[[x+45,y],[x+365,y],[x+365+dir*27,y+37],[x+45,y+45]],band(side,i%2?'6f':'31'));
        }
        line(c,x+(side?46:365),246,x+(side?46:365),864,a+'9d',8);
      }
      break;
    case 'arena-2':
    case 'chain-2':
    case 'tyrolien-0':
      for(let i=0;i<Math.min(count,game==='tyrolien'?90:48);i++){
        const [X,Y,s,f]=[i*367%W,i*197%810,(i%11)/11,(i%17)/17];
        const snow=game==='tyrolien',fall=game==='chain';
        if(fall&&p<.84)continue;
        const x=snow?(X+clock*(124+s*176))%W:i%2?1380+X%500:40+X%500;
        const y=fall?440+Y*.29+(p-.84)**2*(27000+f*16000):132+((Y+clock*(snow?51+f*100:810-50-f*135))%810);
        line(c,x,y,x+(snow?14+22*s:4+10*f),y+(snow?-6:13+s*10),band(i,snow?'ba':'d0'),2+s*4);
      }
      break;
    case 'arena-3':
    case 'chain-3':
      for(let i=0;i<10;i++){
        const x=i<5?130+i*76:1440+(i-5)*76;
        const h=24+(170+130*sine(i)**2)*reveal;
        rect(c,x,910-h,48,h,band(i,'59'),4);
        rect(c,x,910-h,48,8,band(i,'bc'),3);
      }
      break;
    case 'chain-0':
      for(let side=0;side<2;side++)for(let i=0;i<6;i++){
        c.save();c.translate(side?1725:195,220+i*116);c.rotate((i%2?.28:-.28)+sine(i)*.08*(1-reveal));
        c.strokeStyle=band(i,'a1');c.lineWidth=11;c.beginPath();c.roundRect(-46,-71,92,142,36);c.stroke();c.restore();
      }
      break;
    case 'cinema-0':
      for(let side=0;side<2;side++)for(let i=0;i<10;i++){
        const x=side?W-55-i*53+reveal*253:-24+i*53-reveal*253;
        const g=c.createLinearGradient(x,0,x+60,0);
        g.addColorStop(0,'#291019');g.addColorStop(.47,'#9b3b40');g.addColorStop(1,'#2c121c');
        rect(c,x,132,60,780,g);
        line(c,x+7,890,x+7,911,a+'83',4);
      }
      break;
    case 'cinema-2':
      for(let side=0;side<2;side++){
        const x=side?1690:230;
        disc(x,426,clock*2);
        for(let i=0;i<5;i++){
          const angle=i*TAU/5+clock*1.7;
          circle(c,x+70*Math.cos(angle),426+70*Math.sin(angle),24,'#0c0b11');
        }
        strip(x-57,442+clock*85%104,114,[]);
      }
      break;
    case 'cinema-3':
      for(let i=0;i<7;i++){
        const y=174+(i*101+700-clock*66%700)%700;
        label(c,['Distribution','Iris Mont','Montage','Lumières','Décors','Musique','Grand Soir'][i],i%2?1661:260,y,30,band(i,'c6'));
      }
      break;
    case 'duel-1': {
      const u=smooth((p-.40)*5),x=440+1040*u;
      polygon(c,[[0,132],[x-215,132],[x+215,932],[0,932]],a+'3c');
      polygon(c,[[x-215,132],[W,132],[W,932],[x+215,932]],b+'3c');
      line(c,x-215,132,x+215,932,u>.5?b:a,7);
      break;
    }
    case 'tyrolien-1':
      for(let run=0;run<2;run++){
        const y=158+run*50,x=110+((clock*(run?-100:104)+run*860+W*1000)%1700);
        line(c,82,y+190,1838,y,a+'92',3);
        const h=(1838-x)/1756*190;
        line(c,x,y+h,x,y+h+37,b+'d7',7);
        rect(c,x-29,y+h+33,58,40,band(run,'d3'),8);
        rect(c,x-20,y+h+40,40,13,'#172735',3);
      }
      break;
    case 'tyrolien-2':
      for(let i=0;i<7;i++){
        const y=812-i*68,lit=id==='climb'&&((p>.21&&p<.53&&i===6)||(p>.63&&i===3));
        for(const x of [258,1680]){
          circle(c,x,y,lit?16:8,lit?b:a+'68');
          if(lit)glow(c,x,y,62,b+'a1');
        }
      }
      break;
    case 'tyrolien-3':
      for(let i=0;i<8;i++){
        const x=(i%2?1560:340)+sine(i*.71)*250,y=511+(i%4)*115+sine(i)*23;
        glow(c,x,y,210+i%3*49,a+'4e');
      }
      break;
  }
  c.restore();
}
