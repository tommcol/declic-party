
import * as T from '/vendor/three.module.min.js';
import {course,walkContacts,clamp,mix,smooth,fear,verdict,COLORS,NAMES} from '/tyrolien-3d-motion.js';
const $=id=>document.getElementById(id);
const view=$('viewport'),stage=$('stage'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer,scene,camera,world,actors=[],teams=[],path,quality='normal',sequence=null,auto=false,close=false,playerMode=false,lastAuto=0,lastFrame=0,frames=0,fps=0,lastFPS=0,stopped=false,lostAt=null;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const color=(value)=>new T.Color(value);
const mat=(c,roughness=.74,metalness=0)=>new T.MeshStandardMaterial({color:c,roughness,metalness});
const sphereGeo=new T.SphereGeometry(1,20,14),boxGeo=new T.BoxGeometry(1,1,1),cylGeo=new T.CylinderGeometry(1,1,1,16),coneGeo=new T.ConeGeometry(1,1,24);
const materials={snow:mat(0xe4efff,.95),stone:mat(0x596981,.94),dark:mat(0x283b52,.94),floor:mat(0x21364e,.24,.28),gold:mat(0xe6b568,.34,.55),leather:mat(0x493122),boot:mat(0x342820,.65),sole:mat(0x23252b),skin:mat(0xf1ad78,.78),cheek:mat(0xd17c60),cream:mat(0xf5dfbd),hair:mat(0x62402a),white:mat(0xffffff,.38),pupil:mat(0x1f292f,.3),pine:mat(0x254e4d)};
const glow=new T.MeshStandardMaterial({color:0xffcf79,emissive:0xffa43c,emissiveIntensity:1.7,roughness:.4});
function mesh(parent,geo,m,x,y,z,sx=1,sy=sx,sz=sx){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
const ball=(p,m,x,y,z,sx,sy=sx,sz=sx)=>mesh(p,sphereGeo,m,x,y,z,sx,sy,sz);
const box=(p,m,x,y,z,sx,sy,sz)=>mesh(p,boxGeo,m,x,y,z,sx,sy,sz);
function tube(p,m,a,b,r1=.06,r2=r1){const o=mesh(p,cylGeo,m,0,0,0,r1,1,r2);segment(o,a,b,r1);return o}
function segment(o,a,b,r){o.position.copy(a).add(b).multiplyScalar(.5);o.scale.set(r,a.distanceTo(b),r);o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());}
function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
function seeded(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function makeActor(index){
 const c=mat(COLORS[index]),hatMat=mat(COLORS[index]),hair=index===3?materials.cream:index===2?mat(0xae5026):materials.hair;
 const root=group(world),body=group(root),head=group(body,0,1.13,.02);
 ball(body,materials.leather,0,.62,0,.31,.25,.23);ball(body,c,0,.88,0,.34,.33,.23);ball(body,materials.cream,0,1.02,.16,.18,.16,.075);
 ball(body,c,0,1.07,.06,.26,.085,.23);
 for(const side of [-1,1]){box(body,materials.leather,side*.17,.87,.19,.055,.38,.055);box(body,materials.gold,side*.17,.87,.225,.075,.075,.035);}
 box(body,materials.leather,0,.65,.14,.53,.095,.15);box(body,materials.gold,0,.65,.235,.12,.1,.035);
 ball(body,materials.leather,0,.85,-.22,.29,.30,.15);
 // pack roll and coils, geometry rather than a texture billboard
 const roll=mesh(body,cylGeo,materials.cream,0,1.12,-.22,.105,.48,.105);roll.rotation.z=Math.PI/2;
 for(let i=0;i<3;i++){const rope=new T.Mesh(new T.TorusGeometry(.14+i*.018,.018,8,24),materials.cream);rope.position.set(-.21,.86,-.35+i*.012);body.add(rope);}
 ball(head,materials.skin,0,.21,0,.30,.34,.285);
 for(const side of [-1,1])ball(head,materials.skin,side*.29,.16,0,.075,.105,.075);
 for(let i=0;i<7;i++){const ang=i*Math.PI/6;ball(head,hair,Math.cos(ang)*.235,.40,Math.sin(ang)*-.12,.105,.12,.11);}
 if(index!==1){ball(head,hair,0,.015,.11,.265,.19,.225);for(const side of [-1,1]){const st=ball(head,hair,side*.107,.12,.28,.13,.053,.05);st.rotation.z=side*.16;}}
 const mouth=ball(head,materials.sole,0,.045,.30,.095,.04,.025);
 const eyes=[],brows=[];
 for(const side of [-1,1]){
  const eye=group(head,side*.116,.263,.236);ball(eye,materials.white,0,0,0,.094,.108,.051);
  ball(eye,materials.pupil,.017,0,.047,.045,.054,.018);ball(eye,materials.white,.028,.025,.062,.015);
  eyes.push(eye);
  const brow=ball(head,hair,side*.116,.397,.253,.106,.028,.027);brows.push(brow);
  ball(head,materials.cheek,side*.2,.15,.235,.05,.029,.016);
  if(index===1||index===4){const ring=new T.Mesh(new T.TorusGeometry(.11,.013,8,24),materials.gold);ring.position.set(side*.116,.263,.29);head.add(ring);}
 }
 if(index===1||index===4)box(head,materials.gold,0,.263,.298,.05,.016,.018);
 ball(head,materials.skin,0,.179,.295,.101,.083,.101);
 const hat=group(head,0,.47,-.025);
 mesh(hat,cylGeo,hatMat,0,0,0,.34,.045,.30);
 mesh(hat,cylGeo,hatMat,0,.105,-.02,.23,.22,.21);
 mesh(hat,cylGeo,materials.leather,0,.045,-.02,.244,.045,.224);
 const feather=ball(hat,materials.cream,-.17,.23,-.025,.045,.22,.025);feather.rotation.z=.53;
 ball(hat,c,-.17,.30,-.02,.04,.13,.022).rotation.z=.53;
 for(let i=0;i<6;i++)ball(hat,materials.cream,-.19+Math.cos(i*Math.PI/3)*.035,.10+Math.sin(i*Math.PI/3)*.035,.22,.028,.035,.017);
 ball(hat,materials.gold,-.19,.10,.245,.023);
 const arms=[-1,1].map(side=>{const shoulder=group(body,side*.31,.99,0);ball(shoulder,c,0,-.10,0,.12,.19,.125);const elbow=group(shoulder,0,-.23,0);ball(elbow,materials.cream,0,-.075,.012,.09,.13,.088);ball(elbow,materials.leather,0,-.19,.027,.105,.11,.10);return {shoulder,elbow,side}});
 const legs=[-1,1].map(side=>{const thigh=mesh(root,cylGeo,materials.leather,0,0,0,.105,1,.105),shin=mesh(root,cylGeo,materials.cream,0,0,0,.084,1,.084),knee=ball(root,materials.leather,0,0,0,.11),boot=group(root);ball(boot,materials.boot,0,.085,.055,.12,.11,.19);box(boot,materials.sole,0,.018,.065,.24,.045,.35);for(let i=0;i<3;i++)box(boot,materials.gold,0,.16,.035+i*.047,.125,.014,.025);return {thigh,shin,knee,boot,side}});
 root.scale.setScalar(.85);
 return {root,body,head,eyes,brows,mouth,arms,legs,index};
}
function legPose(actor,i,ankleY,ankleZ,hipY){
 const l=actor.legs[i],x=l.side*.15,hip=V(x,hipY,0),ankle=V(x,ankleY+.09,ankleZ);
 const delta=ankle.clone().sub(hip),distance=Math.max(.001,delta.length()),dir=delta.clone().divideScalar(distance);
 const len=Math.max(.31,distance/2+.001),bend=Math.sqrt(Math.max(0,len*len-distance*distance/4));
 // Knee points forward; ankle stays on the contact point.
 const perpendicular=V(0,dir.z,-dir.y).normalize();
 const k=hip.clone().addScaledVector(dir,distance/2).addScaledVector(perpendicular,bend);
 segment(l.thigh,hip,k,.105);segment(l.shin,k,ankle,.081);l.knee.position.copy(k);l.boot.position.set(x,ankleY,ankleZ);
}
function pose(actor,team,time,kind='idle',contact=null){
 const f=fear(team.pos,path.levels),wave=Math.sin(time*(11+f*10)+actor.index*2),shiver=kind==='fear'||kind==='idle'&&f>.7;
 actor.body.position.set(shiver?wave*.025*f:0,kind==='relief'?.035*Math.sin(time*5):0,0);
 actor.body.rotation.set(kind==='walk'?-.13:kind==='fall'?-.25:shiver?wave*.03*f:0,0,shiver?wave*.045*f:0);
 actor.head.rotation.set(kind==='relief'?-.14:kind==='fear'?.10+f*.23:kind==='fall'?.22:kind==='walk'?-.05:.025*Math.sin(time*2),shiver?wave*.035*f:0,0);
 const alarm=kind==='fall'?1:kind==='fear'?.35+f*.65:kind==='idle'?.20*f:kind==='walk'?.25+f*.35:0;
 actor.mouth.scale.set(.075+.03*alarm,.025+.075*alarm,.025);
 actor.eyes.forEach((e,i)=>{e.scale.y=kind==='relief'?.35+.25*Math.sin(time*3)**2:1+.16*alarm;e.rotation.z=(i?1:-1)*.07*alarm});
 actor.brows.forEach((b,i)=>{b.rotation.z=(i?1:-1)*(-.16-.5*alarm);b.position.y=.38+.05*alarm});
 actor.arms.forEach((a,i)=>{a.shoulder.rotation.x=kind==='walk'?Math.sin((contact?.progress||0)*Math.PI*2+i*Math.PI)*.52:kind==='fall'?-1.4:kind==='relief'?-0.6:shiver?wave*.14*f:0;a.shoulder.rotation.z=a.side*(kind==='fall'?1.1:kind==='relief'?.5:.10+alarm*.24);a.elbow.rotation.x=kind==='walk'?-.6:-.24-alarm*.30});
 if(contact){const root=contact.root,scale=actor.root.scale.x;contact.feet.forEach((p,i)=>legPose(actor,i,(p.y-root.y)/scale,(p.x-root.x)/scale,.57))}
 else {legPose(actor,0,0,0,.57);legPose(actor,1,0,0,.57)}
}
function labelTexture(number){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#13243b';ctx.beginPath();ctx.arc(64,64,59,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#e7c68c';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle='#fff4d8';ctx.font='bold 72px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(number),64,64);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
function makePlatform(p,i){
 box(world,materials.stone,p.x,p.y-.19,p.z,1.04,.38,1.72);
 box(world,materials.dark,p.x,p.y-.34,p.z,1.14,.20,1.87);
 box(world,materials.gold,p.x,p.y-.035,p.z,1.06,.07,1.73);
 box(world,glow,p.x,p.y-.085,p.z+.87,1.02,.045,.028);
 for(const side of [-1,1]){box(world,materials.stone,p.x-.42,p.y+.13,side*.82,.19,.34,.18);box(world,glow,p.x-.42,p.y+.33,side*.82,.12,.10,.12);}
 const mark=new T.Sprite(new T.SpriteMaterial({map:labelTexture(i),depthTest:true}));mark.position.set(p.x,p.y+.32,p.z+1);mark.scale.set(.32,.32,1);world.add(mark);
}
function terrain(){
 const left=path.platforms[0].x-1.6,right=path.platforms.at(-1).x+1.6;
 const width=right-left,nx=64,nz=35,geo=new T.PlaneGeometry(width,6.6,nx,nz);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position,cols=[];
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i)+(left+right)/2,z=pos.getZ(i),t=clamp((x-path.platforms[0].x)/(path.span*path.levels),0,1);
  const top=.1+t*path.rise*path.levels,edge=clamp(Math.abs(z)/2.8,0,1);
  const rough=(seeded(i)-.5)*.49+(Math.sin(x*3+z*2)+Math.cos(z*4-x))* .16;
  const falloff=Math.pow(edge,1.65)*(top+.8);
  const y=Math.max(-.16,top-.24-falloff+rough*(.35+edge));
  pos.setXYZ(i,x,y,z);
  const snow=seeded(i+700)>.31||edge<.18;const col=color(snow?0xc0d7ed:0x586b82);col.multiplyScalar(.78+seeded(i+53)*.28);cols.push(col.r,col.g,col.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,side:T.DoubleSide,flatShading:true});const ground=new T.Mesh(geo,m);ground.castShadow=true;ground.receiveShadow=true;world.add(ground);
}
function tree(x,y,z,s){
 const g=group(world,x,y,z);g.scale.setScalar(s);mesh(g,cylGeo,materials.leather,0,.19,0,.07,.38,.07);
 for(let i=0;i<3;i++){const r=.32-i*.065;mesh(g,coneGeo,materials.pine,0,.39+i*.24,0,r,.63,r);mesh(g,coneGeo,materials.snow,0,.50+i*.24,0,r*.78,.41,r*.78)}
}
function disposeWorld(){
 if(!world)return;scene.remove(world);const shared=new Set([sphereGeo,boxGeo,cylGeo,coneGeo,...Object.values(materials),glow]);
 const seen=new Set();world.traverse(o=>{for(const r of [o.geometry,o.material,o.material?.map])if(r&&!shared.has(r)&&!seen.has(r)){seen.add(r);r.dispose?.()}});world=null;
}
function rebuild(){
 disposeWorld();world=group(scene);path=course($('levels').value);teams=Array.from({length:Number($('count').value)},(_,id)=>({id,pos:0,out:false}));actors=teams.map(t=>makeActor(t.id));
 box(world,materials.floor,0,-.27,0,45,.4,24);
 terrain();path.platforms.forEach(makePlatform);
 path.stairs.forEach(stairs=>stairs.forEach(p=>{box(world,materials.stone,p.x,p.y-.17,0,.31,.34,1.22);box(world,materials.gold,p.x,p.y-.025,0,.32,.05,1.23);box(world,glow,p.x,p.y-.07,.62,.31,.035,.03)}));
 // Alpine skyline and small firs flank the path.
 for(let i=0;i<11;i++){const x=-20+i*4.2,z=-8-seeded(i+4)*8,h=3+seeded(i+10)*8,r=2.8+seeded(i+20)*2;const mountain=mesh(world,new T.ConeGeometry(r,h,6),materials.stone,x,h/2-.4,z);mountain.rotation.y=seeded(i+61)*3;mesh(world,new T.ConeGeometry(r*.55,h*.55,6),materials.snow,x,h*.725-.4,z).rotation.y=mountain.rotation.y;}
 for(let i=0;i<24;i++){const t=seeded(i+71),x=mix(path.platforms[0].x,path.platforms.at(-1).x,t),z=(i%2?1:-1)*(1.7+seeded(i+28)*1.1);tree(x,Math.max(0,t*path.levels*path.rise*.5),z,.6+seeded(i+90)*.65);}
 const end=path.platforms.at(-1);for(const side of [-1,1])tube(world,materials.gold,V(end.x+side*.37,end.y, -.65),V(end.x+side*.37,end.y+1.44,-.65),.055);
 tube(world,materials.gold,V(end.x-.37,end.y+1.44,-.65),V(end.x+.37,end.y+1.44,-.65),.055);
 const bell=mesh(world,new T.CylinderGeometry(.13,.25,.36,24),materials.gold,end.x,end.y+1.12,-.65);ball(world,materials.gold,end.x,end.y+.94,-.65,.21,.045,.21);ball(world,materials.gold,end.x,end.y+.84,-.65,.045);
 const arch=new T.Mesh(new T.TorusGeometry(15,.045,10,90,Math.PI),glow);arch.position.set(0,-.1,-10);world.add(arch);
 $('team').replaceChildren(...teams.map(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=NAMES[t.id];return o}));
 sequence=null;auto=false;close=false;lastAuto=0;message('RÉPÉTITION 3D','Au pied de la montagne');updateControls();updateScore();
 const cam=overview();camera.position.copy(cam.pos);camera.lookAt(cam.look);camera.userData.look=cam.look.clone();renderStatic();
}
function overview(){const w=path.levels*path.span;return {pos:V(0,path.levels*.65/2+5.9,w*.96+5.8),look:V(0,path.levels*.65*.48,0)}}
function selected(){return teams[Number($('team').value)]||teams[0]}
function lane(t){const same=teams.filter(x=>!x.out&&x.pos===t.pos),i=Math.max(0,same.indexOf(t));const columns=Math.min(3,same.length||1),row=Math.floor(i/3),count=Math.min(columns,same.length-row*3)||1;return {x:(i%3-(count-1)/2)*.27,z:.40-row*.62};}
function updateScore(){
 const selectedId=selected()?.id;
 $('score').replaceChildren(...teams.map(t=>{const a=document.createElement('article');a.style.setProperty('--team','#'+COLORS[t.id].toString(16).padStart(6,'0'));a.classList.toggle('selected',t.id===selectedId);const b=document.createElement('b');b.textContent=NAMES[t.id];const s=document.createElement('span');s.textContent=t.out?'Éliminée':'Palier '+t.pos+' / '+path.levels;a.append(b,s);return a}));
}
function message(phase,title){$('phase').textContent=phase;$('message').textContent=title}
function updateControls(){for(const id of ['levels','count','climb','fall','relief'])$(id).disabled=!!sequence;$('auto').textContent=auto?'Arrêter la démo':'Démo automatique';$('closeup').textContent=close?'Vue générale':'Gros plan';$('player').textContent=playerMode?'Vue TV':'Vue joueur';}
function begin(type,target=selected()){
 if(sequence||!target||target.out)return;
 if(type==='fall'&&target.pos!==path.levels){target.pos=path.levels;updateScore()}
 if(type==='climb'&&target.pos===path.levels)type='fall';
 const now=performance.now();sequence={type,id:target.id,from:target.pos,start:now,duration:type==='relief'?2600:9000};
 message('SUSPENSE','Qui va monter ?');updateControls();
}
function finish(s,now){
 const t=teams[s.id];if(s.type==='fall'){t.out=true;message('ÉLIMINATION',NAMES[t.id]+' chute !')}else if(s.type==='climb'){t.pos=s.from+1;message('UN PALIER DE PLUS',NAMES[t.id]+' · '+t.pos+' / '+path.levels)}else message('SOULAGEMENT','Ouf ! Personne ne monte.');
 sequence=null;lastAuto=now;updateScore();updateControls();
}
function renderStatic(){if(!renderer||!path)return;for(const t of teams){const a=actors[t.id],p=path.platforms[t.pos];a.root.position.set(p.x+lane(t).x,p.y,lane(t).z);a.root.rotation.set(0,0,0);a.root.visible=!t.out;pose(a,t,0)}renderer.render(scene,camera)}
function tick(now){
 if(stopped)return;
 if(!lastFPS)lastFPS=now;frames++;
 if(now-lastFPS>1000){fps=Math.round(frames*1000/(now-lastFPS));frames=0;lastFPS=now;$('diagnostic').textContent='Three.js r'+T.REVISION+' · '+fps+' images/s · '+renderer.info.render.calls+' appels de rendu'}
 const seconds=now/1000,s=sequence,t=s?teams[s.id]:null,elapsed=s?now-s.start:0,u=s?clamp(elapsed/s.duration,0,1):0;
 let wanted=overview();let focus=selected(),reveal=s&&elapsed>=2000;
 for(const team of teams){
  const a=actors[team.id],p=path.platforms[team.pos];a.root.visible=!team.out;a.root.position.set(p.x+lane(team).x,p.y,lane(team).z);a.root.rotation.set(0,0,0);
  let kind='idle',contact=null;
  if(s&&reveal&&team.id===s.id&&s.type!=='relief'){
   if(s.type==='climb'){
    const walk=clamp((elapsed-2800)/4200,0,1);
    contact=walkContacts(path,s.from,walk);
    if(contact){a.root.position.set(contact.root.x,contact.root.y,.16);a.root.rotation.y=Math.PI/2}
    kind=walk>0&&walk<1?'walk':'fear';
    if(walk>=1){a.root.rotation.y=mix(Math.PI/2,0,smooth((elapsed-7000)/500));contact=null;a.root.position.set(path.platforms[s.from+1].x,path.platforms[s.from+1].y,.16)}
   }else{
    const f=clamp((elapsed-2900)/4500,0,1),start=path.platforms.at(-1),endY=.03;
    a.root.position.set(start.x+1.45*f,mix(start.y,endY,f*f)+Math.sin(f*Math.PI)*.32,.2+f*2.35);
    a.root.rotation.set(f*Math.PI*2.7,f*Math.PI*1.1,-f*Math.PI*2);kind='fall';
    if(f>=1){a.root.rotation.set(0,0,Math.PI/2);a.root.position.y=.18}
   }
  }else if(s&&reveal&&!team.out)kind='relief';
  else if(s&&!reveal&&!team.out)kind='fear';
  const displayTeam=kind==='fear'&&s?.type==='climb'&&team.id===s.id&&elapsed>=7000?{...team,pos:s.from+1}:team;
  pose(a,displayTeam,seconds,kind,contact);
 }
 if(s&&reveal){
  if(playerMode){
   focus=selected();const outcome=s.type==='relief'?'relief':verdict(focus,s.id);
   if(outcome==='out')message('CLASSEMENT INDIVIDUEL','Vous continuez à jouer !');
   else if(outcome==='relief')message('VOTRE ÉQUIPE','Ouf ! Vous restez sur votre palier.');
   else if(s.type==='fall')message('VOTRE ÉQUIPE','Aaaaaah !');
   else message('VOTRE ÉQUIPE','Oh non, on monte !');
  }else{
   focus=t;if(s.type==='climb')message('VERDICT',NAMES[t.id]+' monte !');else if(s.type==='fall')message('LA CHUTE',NAMES[t.id]+' dévale la montagne !');else message('SOULAGEMENT','Ouf ! Tout le monde reste sur place.');
  }
 }
 if((close||playerMode||s&&elapsed>2100&&elapsed<8100)&&focus){
  const a=actors[focus.id];const p=a.root.position,falling=s?.type==='fall';
  const z=playerMode?4.8:falling?7:4.7;
  wanted={pos:V(p.x+(falling?1.1:1.4),p.y+1.9,z),look:V(p.x,p.y+.78,p.z)};
 }
 if(s&&elapsed>=s.duration){const outcome=playerMode&&selected().id!==s.id?'relief':null;finish(s,now);if(outcome)message('VOTRE ÉQUIPE','Ouf ! Vous restez sur votre palier.');}
 if(!sequence&&auto&&now-lastAuto>1900){const alive=teams.filter(t=>!t.out);if(alive.length<=1){auto=false;message('FIN DE DÉMONSTRATION','Le dernier Tyrolien est encore en course !');updateControls()}else begin('climb',alive[Math.floor(Math.random()*alive.length)])}
 const factor=reduced?1:1-Math.exp(-Math.max(0,Math.min(100,now-lastFrame))*.005);lastFrame=now;
 camera.position.lerp(wanted.pos,factor);camera.userData.look.lerp(wanted.look,factor);camera.lookAt(camera.userData.look);
 renderer.render(scene,camera);
}
function resize(){if(!renderer)return;const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(quality==='light'?.7:Math.min(devicePixelRatio||1,quality==='high'?1.5:1));renderer.setSize(w,h,false)}
function applyQuality(){quality=$('quality').value;renderer.shadowMap.enabled=quality==='high';resize()}
function showFallback(error){
 stopped=true;
 renderer?.setAnimationLoop(null);
 if(renderer?.domElement)renderer.domElement.hidden=true;
 $('fallback').hidden=false;
 $('fallback-title').textContent=lostAt===null?'Rendu 3D indisponible':'Rendu 3D en pause';
 $('fallback-detail').textContent=lostAt===null?'La version actuelle du jeu reste disponible.':'En attente de la restauration de WebGL.';
 $('fallback-score').replaceChildren(...teams.map(team=>{
  const row=document.createElement('li');
  row.textContent=NAMES[team.id]+' · '+(team.out?'Éliminée':'Palier '+team.pos+' / '+path.levels);
  return row;
 }));
 $('diagnostic').textContent='Rendu 3D indisponible · '+(error?.message||'WebGL');
 for(const control of document.querySelectorAll('.controls button,.controls select'))control.disabled=true;
}
function loseContext(event){
 event.preventDefault();
 lostAt=performance.now();
 showFallback(new Error('Contexte graphique perdu'));
}
function restoreContext(){
 if(lostAt===null)return;
 const now=performance.now();
 if(sequence)sequence.start+=now-lostAt;
 lastAuto+=now-lostAt;
 lastFrame=now;
 frames=0;lastFPS=0;
 lostAt=null;stopped=false;
 renderer.domElement.hidden=false;
 $('fallback').hidden=true;
 for(const control of document.querySelectorAll('.controls button,.controls select'))control.disabled=false;
 updateControls();
 resize();
 if(!document.hidden)renderer.setAnimationLoop(tick);
}
try{
 renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0x102948);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.shadowMap.type=T.PCFSoftShadowMap;view.append(renderer.domElement);
 scene=new T.Scene();scene.background=new T.Color(0x102947);scene.fog=new T.Fog(0x284560,19,49);camera=new T.PerspectiveCamera(42,16/9,.1,100);scene.add(new T.HemisphereLight(0xc4e4ff,0x4c3a36,2.0));
 const key=new T.DirectionalLight(0xffdfae,3.4);key.position.set(-4,12,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-13;key.shadow.camera.right=13;key.shadow.camera.top=12;key.shadow.camera.bottom=-12;scene.add(key);
 const rim=new T.DirectionalLight(0x63b5ff,2.2);rim.position.set(5,7,-6);scene.add(rim);
 renderer.domElement.addEventListener('webglcontextlost',loseContext);
 renderer.domElement.addEventListener('webglcontextrestored',restoreContext);
 new ResizeObserver(resize).observe(view);
 $('levels').addEventListener('change',rebuild);$('count').addEventListener('change',rebuild);$('team').addEventListener('change',updateScore);
 $('quality').addEventListener('change',applyQuality);
 $('climb').addEventListener('click',()=>begin('climb'));$('fall').addEventListener('click',()=>begin('fall'));$('relief').addEventListener('click',()=>begin('relief'));
 $('auto').addEventListener('click',()=>{auto=!auto;lastAuto=0;updateControls()});$('reset').addEventListener('click',rebuild);
 $('closeup').addEventListener('click',()=>{close=!close;updateControls()});$('player').addEventListener('click',()=>{playerMode=!playerMode;stage.classList.toggle('player-mode',playerMode);resize();updateControls()});
 $('fullscreen').addEventListener('click',()=>stage.requestFullscreen?.().catch(()=>{}));
 applyQuality();rebuild();renderer.setAnimationLoop(tick);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)renderer.setAnimationLoop(null);else if(!stopped){lastFrame=performance.now();renderer.setAnimationLoop(tick)}});
}catch(error){showFallback(error)}
