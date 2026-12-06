const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const tvMode=query.has('tv');
const popupName='grand-soir-motion-tv';
const preferencesKey='grand-soir-motion/prefs-v1';
const reviewsKey='grand-soir-motion/reviews-v1';
const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)');
let standaloneData=window.studioMedia||null;
const media=(name,extension)=>standaloneData?.[name]||'media/'+name+'.'+extension;
const defaults={world:'grand',event:'opening',scenery:'original',variant:'iris',effect:'auto',effectB:'alternate',method:'hybrid',variantB:'runway',methodB:'parallax',quality:'standard',speed:1,power:1,players:24,teams:4,scenario:'normal',seed:2027,loop:false};
const integerBounds={players:[1,300],teams:[1,10],seed:[0,4294967295]};
function readStorage(key){
  try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
}
function persist(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
const settings={...defaults,...readStorage(preferencesKey)};
const reviews=readStorage(reviewsKey);
const audio=new StudioAudio();
const mainStage=new Stage($('stage'));
let comparison=null,popup=null,remote=tvMode&&Boolean(window.opener),activeSim=null,simKey='',lastRender=0,frameId=0;
let hasSound=false,measure={count:0,sum:0,start:performance.now()};
const trustedOrigin=location.origin==='null'?'*':location.origin;
const timeline=new Timeline(cueChanged);
const options=(id,list)=>{
  $(id).replaceChildren(...list.map(([value,name])=>new Option(name,value)));
};
options('world',Object.entries(worlds).map(([id,[name,game]])=>[id,id==='grand'?name:game+' · '+name]));
options('scenery',[['original','Décor de l’univers'],...Object.entries(worlds).map(([id,[name]])=>[id,name])]);
for(const id of ['variant','variantB'])options(id,variants);
function effectOptions(game){
  const list=effects[game].map(([title],index)=>['e'+index,title]);
  options('effect',[['auto','Automatique'],...list,['off','Aucun effet']]);
  options('effectB',[['alternate','Autre effet automatique'],['auto','Automatique'],...list,['off','Aucun effet']]);
}
effectOptions(settings.world in effects?settings.world:'grand');
for(const id of ['method','methodB'])options(id,methods);
for(const [group,entries] of Object.entries(groups)){
  const opt=document.createElement('optgroup');opt.label=group;
  opt.append(...entries.map(([id,text])=>new Option(text,id)));
  $('event').append(opt);
}
for(const [key,value] of Object.entries(defaults)){
  const el=$(key);
  if(el.type==='checkbox'){
    settings[key]=typeof settings[key]==='boolean'?settings[key]:value;el.checked=settings[key];
  }else if(el.tagName==='SELECT'){
    if(![...el.options].some(o=>o.value===String(settings[key])))settings[key]=value;
    el.value=settings[key];
  }else{
    const bounds=integerBounds[key]||[.25,1.35];
    settings[key]=Number.isFinite(settings[key])?clamp(settings[key],...bounds):value;
    el.value=settings[key];
  }
}
const triggerIds=['join','crowd','answers','fast','correct','wrong','tie','out','leader','record','award','podium'];
for(const id of triggerIds){
  const button=document.createElement('button');button.textContent=events[id][0];
  button.addEventListener('click',()=>selectCue(settings.world,id));$('triggers').append(button);
}
if(tvMode){
  document.body.classList.add('tv');$('tv-tools').hidden=false;
  window.addEventListener('pointermove',()=>{$('tv-tools').hidden=false;});
  window.addEventListener('keydown',e=>{if(e.key==='Escape')$('tv-tools').hidden=true;});
}
function syncInputs(){
  for(const key of Object.keys(defaults)){
    if(key==='loop')$(key).checked=settings[key];else $(key).value=settings[key];
  }
  $('intensity').textContent=Math.round(settings.power*100)+' %';
  $('teams').max=settings.world==='tyrolien'?6:10;
  $('teams').min=settings.world==='tyrolien'?2:1;
  refreshGallery(timeline.cue[0]);
  updateReview();
}
let galleryWorld;
function refreshGallery(game){
  if(galleryWorld!==game){
    galleryWorld=game;
    effectOptions(game);
    $('effect').value=settings.effect;
    $('effectB').value=settings.effectB;
    $('gallery-title').textContent='Effets · '+worlds[game][0];
    $('effect-cards').replaceChildren(...effects[game].map(([name,description,id],i)=>{
      const button=document.createElement('button');
      const detail=document.createElement('small');
      detail.textContent=description;
      button.append(name,detail);
      button.onclick=()=>{settings.effect='e'+i;selectCue(game,id);};
      return button;
    }));
  }
  [...$('effect-cards').children].forEach((button,i)=>button.setAttribute('aria-pressed',String(settings.effect==='e'+i)));
}
function reviewKey(){
  const [game,id]=timeline.cue;
  const previous=[game,id,settings.scenery,settings.method,settings.variant];
  return settings.effect==='off'?previous.join('|'):[...previous,settings.effect,effectIndex(game,id,settings.effect)].join('|');
}
function updateReview(){ $('rating').value=reviews[reviewKey()]?.rating||''; }
function cueChanged(){
  const [game,id]=timeline.cue;
  $('cue').textContent=events[id][0]+'  ·  '+worlds[game][0]+(timeline.queue.length>1?'  ·  '+(timeline.index+1)+'/'+timeline.queue.length:'');
  refreshGallery(game);
  updateComparison();
  updateReview();
  if(hasSound&&timeline.playing)audio.cue(id,events[id][1],game,settings.speed,timeline.t);
}
function selectCue(game,id){
  const required=events[id][2];
  settings.world=required||game;settings.event=id;
  if(settings.world==='tyrolien')settings.teams=clamp(settings.teams,2,6);
  syncInputs();timeline.load([[settings.world,id]]);
  persist(preferencesKey,settings);
}
function pause(){
  timeline.playing=false;timeline.holding=false;audio.clear();
}
function resume(){
  if(timeline.playing)return;
  if(timeline.t>=timeline.duration)timeline.t=0;
  timeline.playing=true;timeline.holding=false;
  cueChanged();
}
async function toggleSound(){
  if(hasSound){hasSound=false;audio.active=false;audio.clear();}
  else try{hasSound=await audio.enable();if(hasSound&&remote&&lastMessage?.playing){
    const {id,game,t}=lastMessage;audio.cue(id,events[id][1],game,settings.speed,t);
  }else if(hasSound&&timeline.playing)cueChanged();}catch {hasSound=false;}
  $('sound').setAttribute('aria-pressed',String(hasSound));
  $('sound').textContent=hasSound?'Son activé':'Son désactivé';
  $('tv-sound').textContent=hasSound?'Couper le son TV':'Activer le son TV';
}
function full(target){
  if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return;}
  if(target.requestFullscreen)target.requestFullscreen().catch(()=>{});
}
function seconds(s){
  const int=Math.floor(s);
  return Math.floor(int/60)+':'+String(int%60).padStart(2,'0');
}
function send(){
  if(!popup||popup.closed)return;
  popup.postMessage({
    motionStudio:1,settings, game:timeline.cue[0],id:timeline.cue[1],turn:timeline.turn,t:timeline.t,
    ambient:timeline.ambient,playing:timeline.playing,holding:timeline.holding,duration:timeline.duration,index:timeline.index
  },trustedOrigin);
}
let lastMessage=null;
window.addEventListener('message',e=>{
  if(!remote||e.source!==window.opener||e.origin!==location.origin||e.data?.motionStudio!==1)return;
  const data=e.data;
  if(!worlds[data.game]||!events[data.id])return;
  const changed=lastMessage?.index!==data.index||lastMessage?.id!==data.id||lastMessage?.game!==data.game||data.t+0.12<(lastMessage?.t||0);
  const previousPlaying=lastMessage?.playing;
  Object.assign(settings,data.settings);
  lastMessage={...data,stamp:performance.now()};
  if(!data.playing)audio.clear();
  else if((changed||!previousPlaying)&&hasSound)audio.cue(data.id,events[data.id][1],data.game,settings.speed,data.t);
});
function draw(now){
  const raw=(now-(draw.last??now))/1000;
  draw.last=now;
  const dt=clamp(raw,0,.1);
  if(!remote)timeline.step(dt,settings.speed,settings.loop);
  if(!remote&&now-(send.last??0)>45){send();send.last=now;}
  const [, , fps]=quality[settings.quality];
  if(now-lastRender>=1000/fps-2){
    lastRender=now;
    const start=performance.now(), m=lastMessage;
    const [game,id]=m?[m.game,m.id]:timeline.cue;
    const turn=m?.turn??timeline.turn, duration=m?.duration??timeline.duration;
    const playing=m?.playing??timeline.playing;
    const offset=m&&playing?Math.min(.1,(now-m.stamp)/1000):0;
    const t=Math.min(duration,m?m.t+offset*settings.speed:timeline.t);
    const teams=game==='tyrolien'?clamp(settings.teams,2,6):settings.teams;
    const signature=[game,id==='tie'?'tie':settings.scenario,turn,settings.seed,settings.players,teams].join('|');
    if(signature!==simKey){
      simKey=signature;
      activeSim=simulate(settings.seed+turn-1,settings.players,teams,id==='tie'?'tie':settings.scenario);
    }
    const state={game,id,t,p:clamp(t/duration),ambient:m?m.ambient+offset:timeline.ambient,sim:activeSim,turn,volume:audio.amplitude(),reduced:reducedQuery.matches,settings:{...settings,playing:playing||(m?.holding??timeline.holding)}};
    mainStage.draw(state,settings.variant,settings.method,settings.effect);
    comparison?.draw(state,settings.variantB,settings.methodB,settings.effectB);
    if(!tvMode){
      $('seek').value=Math.round(state.p*1000);
      $('time').textContent=seconds(t)+' / '+seconds(duration);
      $('play').setAttribute('aria-pressed',String(playing));
    }
    measure.count++;measure.sum+=performance.now()-start;
    if(now-measure.start>=1200){
      const size=performance.getEntriesByType('resource').filter(entry=>entry.transferSize>0).reduce((sum,entry)=>sum+entry.transferSize,0);
      const navigation=performance.getEntriesByType('navigation')[0];
      $('metrics').textContent=[
        Math.round(measure.count*1000/(now-measure.start))+' i/s',(measure.sum/measure.count).toFixed(1)+' ms de rendu',
        $('quality').selectedOptions[0]?.textContent,'Canvas 2D '+mainStage.canvas.width+'×'+mainStage.canvas.height,
        mainStage.images.size+' décors référencés',Math.round(size/1024)+' Kio réseau',navigation?.domContentLoadedEventEnd?Math.round(navigation.domContentLoadedEventEnd)+' ms au chargement':'HTML local',
        window.AudioContext?'Web Audio':'sans Web Audio'
      ].join('   ·   ');
      measure={count:0,sum:0,start:now};
    }
  }
  frameId=requestAnimationFrame(draw);
}
for(const key of Object.keys(defaults)){
  $(key).addEventListener(key==='power'?'input':'change',()=>{
    const el=$(key);
    if(key==='world'){
      const id=Object.keys(events).find(id=>events[id][2]===el.value)||'opening';
      selectCue(el.value,id);return;
    }
    if(key==='event'){selectCue(settings.world,el.value);return;}
    if(key==='loop')settings[key]=el.checked;
    else if(typeof defaults[key]==='number'){
      const limits=key==='teams'&&settings.world==='tyrolien'?[2,6]:integerBounds[key];
      const number=el.value===''?defaults[key]:Number(el.value);
      settings[key]=limits?clamp(Math.round(number),...limits):number;
    }else settings[key]=el.value;
    if(key==='speed'&&timeline.playing)cueChanged();
    if(key==='effect'||key==='effectB'){
      timeline.t=0;
      timeline.playing=true;
      timeline.holding=false;
      cueChanged();
    }
    syncInputs();persist(preferencesKey,settings);
    updateComparison();
  });
}
function updateComparison(){
  const lookup=(list,id)=>list.find(([key])=>key===id)?.[1];
  const [game,id]=timeline.cue;
  const side=(letter,effect,variant,method)=>[letter+' · '+effectName(game,id,effect),lookup(variants,variant),lookup(methods,method)].join(' / ');
  $('comparison-label').textContent=side('A',settings.effect,settings.variant,settings.method)+'     │     '+side('B',settings.effectB,settings.variantB,settings.methodB);
}
$('compare').onclick=()=>{
  const on=!comparison;
  for(const id of ['comparison','compare-options','comparison-label'])$(id).hidden=!on;
  $('compare').setAttribute('aria-pressed',String(on));
  if(on){comparison=new Stage($('second'));updateComparison();}
  else{comparison.destroy();comparison=null;}
};
$('compare-effects').onclick=()=>{
  const [game,id]=timeline.cue;
  const index=effectIndex(game,id,settings.effect);
  settings.effectB='e'+((index+1)%effects[game].length);
  settings.methodB=settings.method;
  settings.variantB=settings.variant;
  syncInputs();
  if(!comparison)$('compare').click();
  updateComparison();
  timeline.t=0;timeline.playing=true;timeline.holding=false;cueChanged();
  persist(preferencesKey,settings);
};
$('play').onclick=resume;
$('pause').onclick=pause;
$('replay').onclick=()=>timeline.load(timeline.queue);
$('reset').onclick=()=>{audio.clear();timeline.ambient=0;timeline.load([[settings.world,settings.event]],false);};
function startDemo(queue){
  settings.effect='auto';syncInputs();timeline.load(queue);
  persist(preferencesKey,settings);
}
$('demo').onclick=()=>startDemo(settings.world==='grand'?evening():show(settings.world));
$('evening').onclick=()=>startDemo(evening());
$('slow').onclick=()=>{$('speed').value=settings.speed===.5?'1':'0.5';$('speed').dispatchEvent(new Event('change'));};
$('seek').oninput=e=>{pause();timeline.seek(Number(e.target.value)/1000);};
$('sound').onclick=toggleSound;
$('tv-sound').onclick=toggleSound;
$('fullscreen').onclick=()=>full($('viewports'));
$('tv-full').onclick=()=>full(document.documentElement);
$('tv').onclick=()=>{
  const url=new URL(location.href);url.searchParams.set('tv','1');
  popup=window.open(url.href,popupName,'popup,width=1280,height=720');
  if(!popup)$('status').textContent='Autorisez la fenêtre TV, puis cliquez de nouveau.';
  else popup.focus();
};
$('rating').onchange=e=>{
  if(!e.target.value)delete reviews[reviewKey()];
  else reviews[reviewKey()]={rating:e.target.value,updatedAt:new Date().toISOString()};
  $('status').textContent=persist(reviewsKey,reviews)?'Évaluation enregistrée.':'Stockage indisponible. Exportez cette session.';
};
$('export').onclick=()=>{
  const blob=new Blob([JSON.stringify({version:1,reviews},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url;link.download='Evaluations-Motion-Studio.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
};
window.addEventListener('pagehide',e=>{
  if(e.persisted)return;
  cancelAnimationFrame(frameId);mainStage.destroy();comparison?.destroy();
  audio.clear();audio.context?.close().catch(()=>{});
});
if(!remote)timeline.load([[settings.world,settings.event]]);
syncInputs();
frameId=requestAnimationFrame(draw);
