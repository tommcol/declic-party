import * as T from './vendor/three.module.min.js';
import {COLORS,fear} from './tyrolien-3d-motion.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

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
function makeActor(world,index,teamColor=COLORS[index]){
 const c=mat(teamColor),hatMat=mat(teamColor),hair=index===3?materials.cream:index===2?mat(0xae5026):materials.hair;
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
function pose(actor,team,time,levels,kind='idle',contact=null){
 const f=fear(team.pos,levels),wave=Math.sin(time*(11+f*10)+actor.index*2),shiver=kind==='fear'||kind==='idle'&&f>.7;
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

export {V,sphereGeo,boxGeo,cylGeo,coneGeo,materials,glow,mesh,ball,box,tube,group,makeActor,pose};
