// Original procedural scenery. All rendering is local to the TV browser.
export const GRAPHICS_LEVELS=Object.freeze({
 light:{width:960,height:540,fps:30,gpu:false},
 standard:{width:1280,height:720,fps:40,gpu:true},
 spectacular:{width:1920,height:1080,fps:60,gpu:true}
});
export const CINEMA_WORLDS=Object.freeze({plateau:0,studio:1,disco:2,chronology:3,duel:4,cinema:5,gallery:6,arena:7,chain:8,'alpine-preview':9});
export function graphicsLevel(value){return Object.hasOwn(GRAPHICS_LEVELS,value)?value:'spectacular';}
const clamp=v=>Math.max(0,Math.min(1,v));
export function stageSignals(state,clock,elapsed,verdict,entrance){
 const listening=state.active&&clock>=state.before&&clock<state.until;
 return {deadline:listening&&Number.isFinite(state.until)?1-clamp((state.until-clock)/5000):0,
 impact:verdict<2.4?Math.sin(Math.PI/2*clamp(verdict/.22))*(1-clamp(verdict/2.4))**1.5:0,
 opening:entrance<2.2?1-clamp(entrance/2.2):0,elapsed,share:clamp(state.share||0),
 energy:state.active?.65:state.phase==='paused'?.12:.38};
}
export function eventSignature(scene,game){
 const g=game?.mountain||game?.tyrolien;
 const phase=game?.phase||'lobby';
 const outcome=game?.survivalRound?.outcomes||[];
 const key=JSON.stringify([scene,game?.gameId,game?.index,game?.question?.id,g?.round,phase,g?.phase,g?.loser,g?.target,g?.winner,game?.chainResult?.eliminated,game?.bingoMilestones?.length]);
 let kind=phase==='finished'?'victory':phase==='reveal'?'reveal':phase==='playing'?'listen':'idle';
 if(phase==='finished'&&game?.finishReason==='interrupted')kind='idle';
 if(scene==='arena'&&phase==='reveal'&&outcome.some(x=>x.status==='eliminated'))kind='elimination';
 if(scene==='chain'&&phase==='reveal')kind=game?.chainResult?.eliminated?'elimination':'bank';
 if(scene==='disco'&&phase==='reveal'&&game?.bingoProgressions?.length)kind='bingo';
 if(scene==='alpine-preview'&&g){
  const actor=g.phase==='attack'?g.target:g.loser;
  if(g.phase==='vote')kind='vote';
  else if(['result','attack'].includes(g.phase))kind=g.teams?.find(x=>x.id===actor)?.eliminated?'fall':g.phase==='attack'?'attack':actor?'climb':'reveal';
  if(phase==='finished'||g.phase==='finished')kind=g.winner?'victory':'idle';
 }
 return {key,kind};
}
const VERTEX='attribute vec2 aPosition;void main(){gl_Position=vec4(aPosition,0.0,1.0);}';
const FRAGMENT=`precision mediump float;
uniform vec2 uRes;
uniform float uTime,uWorld,uImpact,uOpen,uDeadline,uShare,uEnergy;
uniform vec3 uA,uB;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.13);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float glow(float d,float r){return exp(-abs(d)/max(.001,r));}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
vec3 floorSet(vec2 p,vec3 a,vec3 b,float t,float kind){
 float depth=max(.035,-p.y+.13),z=1./depth;
 vec2 f=vec2(p.x*z,z*1.6+t*.35),tile=abs(fract(f*vec2(1.7,.7))-.5);
 float grid=exp(-min(tile.x,tile.y)*90.);
 float lit=.5+.5*sin(floor(f.x*1.7)*1.3+floor(f.y*.7)*.8+t*1.3);
 vec3 base=mix(vec3(.018,.021,.027),a*.19,.22+lit*.25);
 if(kind==2.)base+=mix(a,b,lit)*pow(lit,6.)*.12;
 return (base+grid*a*.27)*smoothstep(0.,.20,-p.y+.06)*exp(-z*.065);
}
vec3 beam(vec2 p,vec2 lamp,vec2 target,vec3 c,float width){
 vec2 v=target-lamp,rel=p-lamp;float t=dot(rel,v)/dot(v,v),d=length(rel-v*t);
 float mask=smoothstep(0.,.08,t)*(1.-smoothstep(1.05,1.35,t));
 return c*exp(-d*d/(width*width*(.15+max(t,0.))))*mask*.17;
}
vec3 scenery(vec2 p,float t,float w,vec3 a,vec3 b){
 vec3 color=vec3(.008,.010,.016)+mix(a,b,.5+.5*sin(p.x*1.6))*.035*exp(-dot(p,p)*.55);
 color+=mix(a,b,.5)*noise(p*3.+vec2(t*.06,-t*.04))*noise(p*6.-t*.03)*.035;
 if(w<.5){
  // Main hall: gold proscenium, curved balcony, opening runway.
  for(int i=0;i<5;i++){float k=float(i),r=length((p-vec2(0.,-.25))*vec2(1.,1.35));
   color+=a*glow(r-(1.03+k*.15),.009)*(.18+.05*sin(t+k));}
  for(int i=0;i<6;i++){float k=float(i);color+=beam(p,vec2(-1.5+k*.6,.98),vec2(sin(t*.4+k)*1.1,-.8),a,.09);}
  color+=floorSet(p,a,b,t,0.);
 }else if(w<1.5){
  for(int i=0;i<5;i++){float k=float(i),d=box(p-vec2(0.,.1),vec2(1.45-k*.14,.83-k*.10));
   color+=a*glow(d,.004)*(.16+.12*sin(t+k))+b*glow(d,.035)*.045;}
  for(int i=0;i<4;i++){float k=float(i);color+=beam(p,vec2(-1.42+k*.94,.98),vec2(sin(t*.45+k)*.8,-.52),mod(k,2.)<.5?a:b,.14);}
  color+=floorSet(p,a,b,t,w);
 }else if(w<2.5){
  vec2 q=(p-vec2(0.,.57))*vec2(1.,1.15);float r=length(q);
  if(r<.25){float y=sqrt(max(0.,1.-pow(r/.25,2.)));vec2 cell=floor(vec2(atan(q.y,q.x)*14.+t*2.,r*69.));
   color+=mix(a,b,hash(cell))*(.12+y*.16+pow(sat(sin(cell.x*1.7+cell.y*.6+t*.9)),8.)*.6);}
  for(int i=0;i<14;i++){float k=float(i),angle=k*2.399+t*.29;vec2 pt=vec2(cos(angle)*1.4,sin(angle)*.72+.12);color+=mix(a,b,mod(k,2.))*exp(-length((p-pt)*vec2(1.,1.5))*60.)*.38;}
  color+=floorSet(p,a,b,t,2.)+beam(p,vec2(0,.66),vec2(sin(t*.55)*1.3,-.75),a,.11);
 }else if(w<3.5){
  vec2 q=p*vec2(1.,1.15);float r=length(q),ang=atan(q.y,q.x),z=1./max(.10,r);
  color+=mix(a,b,.5+.5*sin(z*.8))*exp(-abs(fract(z*.55+t*.16)-.5)*36.)*.21*smoothstep(.22,.6,r);
  color+=a*pow(abs(sin(ang*36.)),35.)*exp(-abs(r-.76)*100.)*.45+b*glow(r-.98,.025)*.25+floorSet(p,a,b,t,w)*.6;
 }else if(w<4.5){
  float seam=p.x+p.y*.23;vec3 tone=seam<0.?a:b;vec2 q=vec2(abs(p.x)-1.12,p.y+.13);
  color+=tone*.045+tone*glow(seam,.035)*.22;
  for(int i=0;i<4;i++)color+=tone*glow(length(q)-(.12+float(i)*.08),.009)*(.15+.12*sin(t*2.+float(i)));
  color+=beam(p,vec2(-1.36,.98),vec2(-.49,-.6),a,.2)+beam(p,vec2(1.36,.98),vec2(.49,-.6),b,.2)+floorSet(p,tone,b,t,w);
 }else if(w<5.5){
  float sides=smoothstep(.92,1.54,abs(p.x)),fold=pow(.5+.5*cos(abs(p.x)*53.+sin(p.y*4.)*.4),2.);
  color+=b*(.055+.23*fold)*sides+a*glow(box(p-vec2(0,.08),vec2(1.21,.69)),.018)*.32;
  color+=beam(p,vec2(1.58,.85),vec2(-.74,-.30),a,.26);
  for(int i=0;i<13;i++){float k=float(i);vec2 q=vec2(hash(vec2(k,2.))*2.8-1.4,fract(hash(vec2(k,3.))+t*.035)*1.7-.85);color+=a*exp(-length(p-q)*135.)*.22;}
 }else if(w<6.5){
  vec2 q=vec2(abs(p.x)-1.28,p.y+.04);float r=length(q),grooves=pow(.5+.5*cos(r*330.),10.);
  float sweep=pow(max(0.,cos(atan(q.y,q.x)*2.-t*.65)),9.);
  color+=(a*.07+b*.09+sweep*a*.16)*grooves*step(r,.56)+a*glow(r-.55,.012)*.28+b*glow(r-.18,.02)*.17;
  color+=beam(p,vec2(-1.4,.94),vec2(-.95,-.75),a,.19)+beam(p,vec2(1.4,.94),vec2(.95,-.75),b,.19)+floorSet(p,a,b,t,w);
 }else if(w<7.5){
  float r=length(p*vec2(1.,1.3));
  for(int i=0;i<5;i++){float k=float(i),d=r-(.69+k*.17-uDeadline*.09);color+=mix(a,b,k*.15)*glow(d,.013)*step(.24,fract(atan(p.y,p.x)*4.+t*.15+k*.12))*.27;}
  color+=a*pow(noise(vec2(p.x*19.,p.y*6.-t*1.1)),9.)*smoothstep(.75,1.4,abs(p.x))*.55+floorSet(p,a,b,t,w)*.8;
 }else if(w<8.5){
  vec2 q=vec2(abs(p.x)-1.29,p.y);float cell=floor((q.y+t*.10)*4.);
  vec2 ell=vec2(q.x*(mod(cell,2.)<.5?1.:1.8),fract((q.y+t*.10)*4.)-.5);
  color+=mix(a,b,.5+.5*sin(cell))*glow(length(ell*vec2(3.2,1.3))-.49,.045)*.32;
  color+=b*glow(abs(fract(p.x*4.)-.5),.008)*smoothstep(.8,1.4,abs(p.x))*.12+floorSet(p,a,b,t,w)*.65+a*exp(-length(p-vec2(1.2,-.92))*3.)*.28;
 }else{
  for(int i=0;i<4;i++){float k=float(i),ridge=-.18+k*.14+abs(sin(p.x*(1.9+k*.7)+k*1.5+t*.012))*(.20+k*.055)+noise(vec2(p.x*(3.+k),k))*.18;
   color=mix(color,mix(vec3(.035,.075,.11),b*.24,k*.18),(1.-smoothstep(ridge-.008,ridge+.015,p.y))*.32);color+=a*glow(p.y-ridge,.012)*.09;}
  color+=a*noise(vec2(p.x*2.+t*.03,p.y*5.))*.045;
  for(int i=0;i<3;i++){float k=float(i);vec2 cell=(p+vec2(t*(.08+k*.04),t*(.10+k*.04)))*(11.+k*8.);color+=a*exp(-length(fract(cell)-.5)*60.)*step(.74,hash(floor(cell)))*.35;}
 }
 return color;
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes,p=(uv-.5)*vec2(uRes.x/uRes.y,1.)*2.;
 p/=1.+uOpen*.13+uImpact*.025;p.x+=sin(uTime*.09)*.025*uEnergy;
 vec3 col=scenery(p,uTime,uWorld,uA,uB);
 col+=mix(uA,uB,sat(p.x*.5+.5))*smoothstep(.52,1.6,abs(p.x))*(uImpact*.15+uDeadline*.04+uEnergy*.035);
 col+=uA*exp(-abs(p.y+.87)*22.)*smoothstep(0.,.12,uv.x)*step(uv.x,uShare)*.17;
 col*=.83+.17*exp(-dot(p,p)*.4);col+=hash(gl_FragCoord.xy+floor(uTime*24.))*.009;
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.88)),1.);
}`;
function shader(gl,type,source){const s=gl.createShader(type);if(!s)throw Error('shader');gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message||'shader');}return s;}
function hex(s){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);}
export function createCinemaRenderer(canvas){
 let gl,program,buffer,vertex,fragment;
 try{
  gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)return null;
  vertex=shader(gl,gl.VERTEX_SHADER,VERTEX);fragment=shader(gl,gl.FRAGMENT_SHADER,FRAGMENT);
  program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'link');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const names=['uRes','uTime','uWorld','uImpact','uOpen','uDeadline','uShare','uEnergy','uA','uB'];
  const locations=Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(program,name)]));
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  return {draw({scene,time,a,b,signals}){
   if(gl.isContextLost())return false;
   gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
   gl.uniform2f(locations.uRes,canvas.width,canvas.height);
   for(const [name,value] of Object.entries({uTime:time%600,uWorld:CINEMA_WORLDS[scene]??0,uImpact:signals.impact,uOpen:signals.opening,uDeadline:signals.deadline,uShare:signals.share,uEnergy:signals.energy}))gl.uniform1f(locations[name],value);
   gl.uniform3fv(locations.uA,hex(a));gl.uniform3fv(locations.uB,hex(b));gl.drawArrays(gl.TRIANGLES,0,3);return true;
  },dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);}};
 }catch(error){if(gl){if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}return null;}
}
