import * as T from './vendor/three.module.min.js';
import {clamp,course,mix,smooth,walkContacts} from './tyrolien-3d-motion.js';
import {box,mesh,glow,materials,makeActor,pose,group,sphereGeo,boxGeo,cylGeo,coneGeo} from './tyrolien-3d-rig.js';

export function createAlpineShot(map,cue,onFailure){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 const canvas=renderer.domElement;
 const shot=document.createElement('div');
 shot.className='ty-tv-shot';
 shot.setAttribute('aria-hidden','true');
 shot.append(canvas);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.1,80);
 const world=group(scene),path=course(cue.levels);
 const validColor=/^#[\da-f]{6}$/i.test(cue.color||'');
 const actor=makeActor(world,cue.index,validColor?cue.color:undefined);
 const start=path.platforms[cue.from],fall=cue.kind==='fall';
 const landing=fall?start:path.platforms[cue.from+1];
 const stone=new T.DodecahedronGeometry(1,0);

 for(const point of fall?[start]:[start,...path.stairs[cue.from],landing]){
  const platform=point===start||point===landing;
  const width=platform?1.05:.36;
  const depth=platform?1.65:1.15;
  const wall=mesh(world,stone,materials.dark,point.x,point.y-.92,-.12,
   width*.66,.85,depth*.69);
  wall.rotation.y=point.x*.24;
  box(world,materials.stone,point.x,point.y-.135,0,width,.21,depth);
  box(world,materials.snow,point.x,point.y-.024,0,width,.048,depth);
  box(world,glow,point.x,point.y-.105,depth/2,width*.89,.029,.028);
 }
 scene.add(new T.HemisphereLight(0xd8eeff,0x64504b,2.1));
 const sunlight=new T.DirectionalLight(0xffdfae,3.8);
 sunlight.position.set(start.x-2,start.y+6,5);
 sunlight.target.position.set(start.x+1,start.y,0);
 sunlight.castShadow=true;
 sunlight.shadow.mapSize.set(512,512);
 sunlight.shadow.camera.left=-3.5;
 sunlight.shadow.camera.right=3.5;
 sunlight.shadow.camera.top=3.5;
 sunlight.shadow.camera.bottom=-3.5;
 sunlight.shadow.normalBias=.025;
 renderer.shadowMap.enabled=true;
 const rim=new T.DirectionalLight(0x93bdff,2);
 rim.position.set(1,4,-5);
 scene.add(sunlight,sunlight.target,rim);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.setSize(1440,810,false);

 const lose=event=>{event.preventDefault();onFailure();};
 canvas.addEventListener('webglcontextlost',lose);
 const shared=new Set([sphereGeo,boxGeo,cylGeo,coneGeo,...Object.values(materials),glow]);
 const owned=new Set();
 world.traverse(node=>{
  for(const resource of [node.geometry,node.material]){
   if(resource&&!shared.has(resource))owned.add(resource);
  }
 });

 return {
  draw(elapsed,remaining){
   const seconds=elapsed/1000;
   const movement=clamp((elapsed-480)/3600,0,1);
   const p=actor.root.position;
   let contact=null;
   if(fall){
    const drop=smooth(clamp((elapsed-650)/3300,0,1));
    p.set(start.x+2.35*drop,start.y+Math.sin(drop*Math.PI)*.44-5.3*drop*drop,drop*.95);
    actor.root.rotation.set(drop*2.4,drop*2,-drop*4.8);
   }else{
    contact=walkContacts(path,cue.from,movement);
    p.set(contact.root.x,contact.root.y,0);
    actor.root.rotation.y=mix(Math.PI*.5,.1,smooth((elapsed-4070)/530));
   }
   const level=fall?cue.levels:cue.from+movement;
   pose(actor,{pos:level},seconds,cue.levels,fall&&elapsed>650?'fall':contact&&movement>0&&movement<1?'walk':'fear',contact);
   const pan=smooth(elapsed/4800);
   camera.position.set(p.x+mix(1.7,.95,pan),Math.max(start.y-1,p.y)+2.0,fall?6.2:6.1);
   camera.lookAt(p.x+mix(.85,.55,pan),Math.max(start.y-2.8,p.y)+.68,p.z);
   renderer.render(scene,camera);
   shot.style.opacity=smooth(elapsed/520)*smooth(remaining/780);
   if(!shot.isConnected)map.append(shot);
  },
  close(){
   shot.remove();
   canvas.removeEventListener('webglcontextlost',lose);
   for(const resource of owned)resource.dispose();
   sunlight.shadow.dispose();
   renderer.dispose();
   renderer.forceContextLoss();
  }
 };
}
