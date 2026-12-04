Stage.prototype.content=function(s){
  const {c,a,b,game,name,id,kind,title,p,t,prompt,options,sim,turn,volume,settings,motion,variant}=s;
  const dark='#10131de8', player=sim.fast;
  const seam=(y=431)=>{line(c,630,y,1290,y,a+'92',2);circle(c,960,y,7,a);};
  const headline=(text,sub=title)=>{
    label(c,sub.toUpperCase(),960,354,33,a,'center',850);
    label(c,text,960,506,text.length>21?100:145,'#fff8e9','center',900,1600);
    seam(620);
  };
  if(kind==='title'){
    const text={opening:'GRAND SOIR',logo:'DÉCLIC PARTY',intro:name,universe:name,round:'MANCHE '+turn,closed:'Temps écoulé',end:'Fin du jeu',closing:'Bonne soirée'}[id];
    headline(text,id==='intro'||id==='universe'?worlds[game][1]:id==='opening'?'DÉCLIC PARTY':title);
    label(c,id==='opening'?'LE PLATEAU VIVANT':id==='closed'?'Les réponses sont verrouillées':'Le spectacle continue',960,681,34);
    return;
  }
  if(kind==='rules'){
    label(c,'RÈGLES DU JEU',960,349,38,a);
    rect(c,210,424,1500,235,dark,15);
    label(c,rules[game],960,540,49,'#fff8e9','center',750,1390);
    seam(710);
    return;
  }
  if(kind==='question'||kind==='choices'){
    label(c,prompt,960,353,83,'#fff8e9','center',880,1650);
    seam();
    if(kind==='choices')options.forEach((v,i)=>{
      const x=214+(i%2)*754,y=505+Math.floor(i/2)*122;
      const change=ease(p*7-i*.24);
      c.save();c.globalAlpha=change;c.translate((1-change)*(i%2?70:-70),0);
      rect(c,x,y,738,99,dark,9);rect(c,x,y,11,99,i%2?b:a);
      label(c,'ABCD'[i],x+54,y+49,38,i%2?b:a);
      label(c,v,x+104,y+49,40,'#fff9eb','left',760,600);c.restore();
    });
    return;
  }
  if(kind==='clock'){
    const max=id==='seconds'?5:id==='suspense'?3:4;
    const n=Math.max(0,Math.ceil(max*(1-p)));
    circle(c,960,538,216,'#141521ed');ring(c,960,538,211,'#eee4c44c',3);
    ring(c,960,538,211,a,13,TAU*(1-p));ring(c,960,538,237,b+'80',3);
    for(let i=0;i<36;i++){
      const angle=i*TAU/36;
      line(c,960+250*Math.cos(angle),538+250*Math.sin(angle),960+267*Math.cos(angle),538+267*Math.sin(angle),i%3?a+'75':a,i%3?2:5);
    }
    label(c,String(n),960,553,205,'#fff7e6','center',900);
    label(c,title.toUpperCase(),960,865,43,a);
    return;
  }
  if(kind==='wave'){
    label(c,id==='break'?'ENTRACTE':id==='excerpt'?'ÉCOUTEZ…':'LE SON PREND FORME',960,324,74,a,'center',900);
    const energy=game==='pulse'&&id==='excerpt'&&t>=1?.02:volume+.14+.12*Math.sin(t*5)**2;
    for(let i=0;i<83;i++){
      const d=(1-Math.abs(i-41)/46);
      const h=12+395*d*energy*(.1+Math.abs(Math.sin(i*.27+t*4)*Math.cos(i*.13-t*5)));
      rect(c,283+i*16.5,573-h/2,9,h,i%4? a:b,4);
    }
    line(c,266,573,1654,573,'#fce5cc41');
    label(c,id==='break'?'Le plateau reste en scène':game==='pulse'?'Impulsion originale · 1 seconde':'Extrait instrumental original',960,773,37);
    return;
  }
  if(kind==='reveal'||kind==='verdict'||kind==='cover'){
    const right=id!=='wrong';
    const result={artist:game==='cinema'?'Iris Mont':'Les Étoiles de Verre',year:'1987',cover:options[0],track:options[0],correct:options[0],wrong:'Réponse incorrecte'}[id];
    const color=right?a:'#ff8a75';
    if(variant==='iris'){
      for(let i=0;i<6;i++)ring(c,960,532,244+i*78+(1-motion)*155,color+(i%2?'37':'62'),i===1?6:2);
      polygon(c,[[95,311],[1825,311],[1680,797],[240,797]],'#10131ddd');
    }else if(variant==='shutter'){
      for(let i=0;i<12;i++){
        rect(c,108+i*145,329+Math.sin(i)*68,115,447,color+'1c',3);
        rect(c,108+i*145,756-Math.sin(i)*24,115,6,color+'af');
      }
      rect(c,208,410,1504,278,'#10131df5',10);
    }else{
      polygon(c,[[0,415],[1824,289],[1920,670],[0,797]],'#10131ded');
      line(c,0,415,1824,289,color,6);line(c,0,797,W,664,b,5);
    }
    if(id==='cover'){
      this.album(c,366,380,290,0,a,b,motion);
      label(c,result,1148,518,105,'#fff8e9','center',900,903);
      label(c,'POCHETTE FICTIVE',1148,635,35,color);
    }else{
      label(c,title.toUpperCase(),960,395,39,color,'center',900);
      label(c,result,960,529,result.length>19?103:139,'#fff8e9','center',900,1610);
      label(c,right?(game==='cinema'?'Bande originale fictive · Iris Mont':game==='duel'?'Version originale · 1987':'Démo fictive · 1987'):'La manche continue',960,663,35,color);
    }
    return;
  }
  if(kind==='meter'){
    const n=sim.arrived(p);
    label(c,n+' / '+sim.players.length,960,468,159,'#fff8e9','center',900);
    label(c,'RÉPONSES REÇUES',960,335,40,a);
    const sections=Math.min(60,sim.players.length), colored=Math.ceil(n/sim.players.length*sections);
    for(let i=0;i<sections;i++)rect(c,242+i*1436/sections,644,1436/sections-4,38,i<colored?i%5===0?b:a:'#515564',3);
    label(c,settings.scenario==='burst'?'Réponses simultanées':settings.scenario==='slow'?'Réponses tardives':'Réponses progressives',960,765,34);
    return;
  }
  if(kind==='bars'){
    const max=Math.max(...sim.bins,1);
    label(c,title.toUpperCase(),960,274,55,a);
    sim.bins.forEach((n,i)=>{
      const y=347+i*114,w=787*n/max*ease(p*3-i*.14);
      rect(c,600,y,787,61,dark,4);rect(c,600,y,w,61,i===0?a:b+'af',4);
      label(c,'ABCD'[i]+'  '+options[i],555,y+30,33,'#fff7e6','right',750,400);
      label(c,n+' · '+Math.round(n*100/sim.players.length)+' %',1427,y+30,35,i===0?a:'#fff7e6','left');
    });
    return;
  }
  if(kind==='score'){
    const val={points:player.points,bonus:45,streak:4,record:player.score}[id];
    const suffix=id==='streak'?' de suite':id==='record'?' pts':'';
    headline((['points','bonus'].includes(id)?'+':'')+Math.round(val*ease(p*2.7))+suffix,title);
    label(c,player.name,960,703,46,a);
    return;
  }
  if(kind==='people'){
    const n=id==='teams'?Math.min(settings.teams,sim.players.length):id==='crowd'?Math.min(sim.arrived(p),6):1;
    const dupe=id==='fast'||id==='award'||id==='qualify'||id==='out';
    label(c,title.toUpperCase(),960,294,57,a,'center',850);
    for(let i=0;i<n;i++){
      const j=id==='teams'?i:i%sim.players.length;
      const person=dupe?player:sim.players[j];
      const x=960+(i-(n-1)/2)*Math.min(270,1500/Math.max(1,n)), y=510+Math.sin(i*1.35)*54+(1-ease(p*5-i*.1))*180;
      const color=id==='out'?'#ff8a75':teamColors[person.team];
      ring(c,x,y,86,color,6);circle(c,x,y,77,'#131522');
      label(c,id==='teams'?String(i+1):person.avatar,x,y+2,71,color);
      label(c,id==='teams'?teamNames[i]:person.name,x,y+137,38,'#fff7e6','center',750,215);
      if(id==='fast')label(c,(person.time*6).toFixed(2).replace('.',',')+' s',x,769,54,a);
      if(id==='award')label(c,'L’Éclair',x,769,54,a);
      if(id==='qualify'||id==='out')label(c,id==='out'?'Sort du jeu':'Continue au tour suivant',x,769,44,color);
    }
    if(id==='crowd')label(c,sim.arrived(p)+' ARRIVÉES',960,832,35,a);
    return;
  }
  if(kind==='rank'||kind==='podium'){
    this.standings(s);return;
  }
  if(kind==='cards'){
    label(c,'SÉLECTION DES PLAYLISTS',960,314,63,a);
    ['Années 80','Soirée disco','Bandes originales'].forEach((item,i)=>{
      const x=320+i*440;
      this.album(c,x,416,390,i,a,b,ease(p*4-i*.2));
      label(c,item,x+195,853,39,i===0?a:'#fff8eb');
    });
    return;
  }
  if(kind==='wheel'){
    const choices=['Années 80','Disco','Rock','Cinéma','Chanson FR','Pop'];
    const r=258, target=(settings.seed>>>0)%6, arc=TAU/6;
    const angle=-(target+.5)*arc-Math.PI/2+TAU*4*(ease(p)-1);
    for(let i=0;i<6;i++){
      const start=angle+i*arc;
      c.beginPath();c.moveTo(960,535);c.arc(960,535,r,start,start+arc);c.fillStyle=i%2?a:b;c.fill();
      const mid=start+arc/2;
      label(c,choices[i],960+Math.cos(mid)*181,535+Math.sin(mid)*181,30,'#10121b','center',900,136);
    }
    ring(c,960,535,r+10,'#fff1c8',6);
    polygon(c,[[932,249],[988,249],[960,294]],'#fffaf2');
    circle(c,960,535,41,'#15141d');
    label(c,p>.96?choices[target]:'La roulette des playlists',960,874,56,a);
    return;
  }
  this.mechanic(s);
};
Stage.prototype.album=function(c,x,y,size,index,a,b,open){
  c.save();
  c.translate(x+size/2,y+size/2);
  c.scale(Math.max(.04,Math.abs(Math.cos((1-open)*Math.PI*1.5))),1);
  rect(c,-size/2,-size/2,size,size,index%2?b+'eb':a+'eb',10);
  rect(c,-size*.44,-size*.44,size*.88,size*.88,'#182027',9);
  c.rotate(index*.57);
  for(let i=0;i<5;i++){
    const r=size*(.1+i*.054);
    if(index%2) ring(c,0,0,r,i%2?a:b,i%2?4:9);
    else polygon(c,[[0,-r],[r,0],[0,r],[-r,0]],i%2?a:b);
  }
  circle(c,0,0,size*.041,'#fff0c7');
  c.restore();
};
Stage.prototype.standings=function({c,a,b,id,title,kind,p,sim,variant}){
  const podium=kind==='podium';
  const movers=id==='comeback'||id==='overtake'||id==='leader';
  let rows=sim.ranked;
  if(movers){
    const type=id==='comeback'?3:id==='overtake'?2:1;
    const oldIndex=Math.min(type,sim.old.length-1);
    const winner=sim.old[oldIndex];
    const rest=sim.old.filter(row=>row.id!==winner.id);
    rows=[{...winner,score:Math.max(...rest.map(row=>row.score),winner.score)+90},...rest].slice(0,5);
  }
  if(id==='tie')rows=sim.ranked.slice(0,5).map((row,i)=>i===1?{...row,score:sim.ranked[0].score}:row);
  label(c,title.toUpperCase(),960,256,57,a,'center',900);
  if(podium){
    const select=id==='win'?[rows[0]]:rows.slice(0,3);
    if(variant==='iris'){
      for(let i=0;i<5;i++)ring(c,960,573,206+i*94,a+'53',i%2?2:5);
    }else if(variant==='shutter'){
      for(let i=0;i<select.length;i++){
        const x=960+(i===0?0:i===1?-440:440);
        polygon(c,[[x-28,316],[x+28,316],[x+170,832],[x-170,832]],i===0?a+'38':b+'38');
        glow(c,x,313,72,i===0?a+'6d':b+'6d');
      }
    }else{
      const k=ease(p*1.7);
      polygon(c,[[0,862],[1920,662],[1920,875],[0,932]],b+'39');
      line(c,0,862,1920*k,862-200*k,a,7);
      line(c,0,932,1920*k,932-57*k,b,5);
    }
    for(const [i,row] of select.entries()){
      const x=960+(i===0?0:i===1?-440:440)+(variant==='runway'?(1-ease(p*3-i*.2))*(i===0?0:i===1?-340:340):0);
      const h=([283,196,146][i])*ease(p*3.4-(2-i)*.32);
      const top=838-h;
      const color=i===0?a:i===1?b:'#e3ae94';
      polygon(c,[[x-180,top],[x+180,top],[x+154,838],[x-154,838]],color+'b5');
      line(c,x-180,top,x+180,top,color,11);
      label(c,row.name,x,top-59,i===0?65:48,'#fff8e9','center',900,330);
      label(c,String(i+1),x,top+h/2,Math.max(8,Math.min(108,h*.45)),'#101523','center',900);
      label(c,id==='awards'?['Le Patron','L’Éclair','L’Encyclopédie'][i]:row.score+' pts',x,885,34,color);
    }
    return;
  }
  const initial=sim.old.slice(0,5).map(row=>row.id);
  const position=smooth(p*1.7);
  const shown=rows.slice(0,5).map((row,i)=>{
    const prior=initial.indexOf(row.id);
    return {row,i,y:344+((prior===-1?5:prior)*(1-position)+i*position)*100};
  }).sort((u,v)=>u.i===0?1:v.i===0?-1:0);
  c.save();c.beginPath();c.rect(325,331,1270,516);c.clip();
  for(const {row,i,y} of shown){
    const highlight=i===0||id==='tie'&&i===1;
    const color=highlight?a:b;
    rect(c,330,y,1260,83,highlight?'#332638ed':'#101520f1',9);rect(c,330,y,10,83,color);
    label(c,id==='tie'&&i<2?'1 ex.':String(i+1),401,y+41,37,color);
    label(c,row.name,498,y+41,42,'#fff7e9','left',800,510);
    label(c,Math.round(row.before+(row.score-row.before)*position)+' pts',1519,y+41,42,color,'right');
  }
  c.restore();
};
