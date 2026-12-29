import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
import {attachTvFixture} from './helpers/tv-fixture.mjs';

const path=process.env.DECLIC_PLAYWRIGHT_PATH;
const {chromium}=await import(path?pathToFileURL(path).href:'playwright');
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const directory=await mkdtemp(join(tmpdir(),'declic-tv-verdicts-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},directory);
let browser;
try{
 app.server.listen(0,'127.0.0.1');
 await once(app.server,'listening');
 browser=await chromium.launch({executablePath:process.env.DECLIC_CHROMIUM_PATH,args:['--disable-gpu']});
 const television=await browser.newPage({viewport:{width:1280,height:1024}});
 const captures=process.env.DECLIC_TV_CAPTURES;
 if(captures)await mkdir(captures,{recursive:true});
 await television.addInitScript(()=>localStorage.setItem('declic.showQuality',JSON.stringify('light')));
 const origin='http://127.0.0.1:'+app.server.address().port;
 const errors=[];
 television.on('pageerror',error=>errors.push(error.message));
 const {connected}=await attachTvFixture(television);
 await television.goto(origin+'/tv?code=ABCDEFGH');
 const scene=television.frameLocator('iframe');
 await scene.locator('#app').waitFor();
 const closingFrames=await television.evaluate(async()=>{
  const {paintEvent}=await import('/show-events.js');
  const canvas=document.createElement('canvas');
  canvas.width=480;
  canvas.height=270;
  const context=canvas.getContext('2d');
  context.scale(.25,.25);
  return ['studio','disco','chronology','gallery','duel','chain','arena','alpine-preview'].map(scene=>{
   context.clearRect(0,0,1920,1080);
   paintEvent(context,{scene,kind:'closed',progress:.45});
   return canvas.toDataURL();
  });
 });
 assert.equal(new Set(closingFrames).size,8,'Chaque univers dessine une fermeture distincte');
 const socket=await connected;

 const teams=[{id:'a',name:'Ambre',score:100,lives:2},{id:'b',name:'Bleu',score:30,lives:1}];
 const base={kind:'audio',prompt:'Quel titre entendez-vous ?',title:'Mélodie du soir',artist:'Artiste test',answer:'Mélodie du soir',options:['Autre titre','Mélodie du soir','Troisième titre','Quatrième titre'],duration:20,target:'title',year:1982};
 const scenes=[
  ['blind',{}, {},'.blind-reveal > div:nth-child(2)'],
  ['bingo',{}, {settings:{bingo:true},bingoProgressions:[
   {id:'a',previous:0,count:1,spotlight:{size:4,cell:3,lines:[[0,1,2,3]]}},
   {id:'b',previous:0,count:1,spotlight:{size:4,cell:3,lines:[[3,7,11,15]]}}
  ]},'[data-bingo-last]'],
  ['timeline',{target:'timeline'}, {timelineMode:'collective',collectivePlacements:{0:1,1:1},
   timelineCards:[{id:'reference',...base,year:1970},{id:'timeline',...base}]},'.chronoscope-revealed'],
  ['coversQuiz',{target:'coversQuiz'}, {},'.battle-answer'],
  ['soundtrack',{target:'soundtrack',answer:'Film test'}, {},'.cinema-reveal h1'],
  ['covers',{target:'coverChoice',answer:'B',options:['A','B','C','D'],optionArtwork:Array(4).fill('/grand-soir.webp')}, {},'.is-correct .vinyl-sleeve'],
  ['survival',{}, {settings:{survival:true},survivalRound:{outcomes:[
   {id:'a',status:'lost',answered:true},{id:'b',status:'eliminated',answered:false}
  ]}},'[data-outcome="eliminated"]'],
  ['chain',{}, {settings:{chain:true},chainBankedTotal:120},'.chain-tv-locked strong'],
  ['tyrolien',{}, {mountain:{teams:teams.map((team,index)=>({...team,color:index?'#69acff':'#f6b449',position:index?2:1})),
   loser:'b',phase:'result',levels:6,results:[],eliminated:[],round:1}},'.ty-climber.climbing .ty-puppet']
 ];
 let revision=0;
 function display([musicGame,details,extra],phase='reveal',reduced=false){
  const question={...base,...details,id:musicGame};
  const state={musicGame,gameId:'tv-test-'+musicGame,phase,showAnimations:!reduced,version:2,mode:'phone',input:'qcm',
   index:0,total:4,revision:++revision,teams,question,settings:{},answered:['a'],
   startAt:Date.now()-1000,endAt:Date.now()+24000,
   history:phase==='playing'?[]:[{index:0,question,results:[{id:'a',name:'Ambre',score:100,result:{correct:true,attempts:1,total:100,elapsed:700,selectedChoice:question.answer,...(question.target==='coverChoice'?{selectedCover:question.answer}:question.target==='coversQuiz'||question.target==='soundtrack'?{selectedArtist:question.answer}:{})}}]}],
   event:{type:phase==='reveal'?'reveal':'start',id:'test-'+revision},...extra};
  socket.send(JSON.stringify({type:'state',state,serverTime:Date.now()}));
 }
 const liveDetails=[
  '', 'Un carton à une case du premier Bingo','Frise · 1970','','','Pochettes A · B · C · D',
  '1 joueur n’a plus qu’une vie','80 pts à risque · 120 sécurisés sur la manche','1 équipe au bord du précipice'
 ];
 for(const [index,fixture] of scenes.entries()){
  const [id,question,context]=fixture;
  const extra={...context};
  if(id==='timeline')extra.timelineCards=context.timelineCards.slice(0,1);
  if(id==='bingo'){
   extra.settings={...extra.settings,bingoQcm:true};
   extra.audienceRound={nearFirstLine:1};
  }
  if(id==='chain')extra.audienceRound={atRisk:80,secured:120};
  if(id==='tyrolien')extra.mountain={...context.mountain,teams:context.mountain.teams.map(row=>
   row.id==='b'?{...row,position:context.mountain.levels}:row)};
  const band=scene.locator(`[data-tv-live-round][data-game="${id}"]`);
  display([id,question,{...extra,startAt:Date.now()+60000,endAt:Date.now()+90000}],'playing');
  await band.getByText(/^Départ dans /).waitFor();
  assert.equal(await band.locator('[data-tv-live-count]').textContent(),'');
  if(captures&&id==='blind')await television.screenshot({path:join(captures,'blind-decompte.jpg'),type:'jpeg',quality:86});
  display([id,question,{...extra,endAt:Date.now()+4500}],'playing');
  await band.getByText('Dernières secondes',{exact:true}).waitFor();
  if(captures&&id==='blind')await television.screenshot({path:join(captures,'blind-suspense.jpg'),type:'jpeg',quality:86});
  display([id,question,extra],'playing');
  await band.getByText('Réponses ouvertes',{exact:true}).waitFor();
  const panel=await band.boundingBox();
  const stage=await scene.locator(id==='tyrolien'?'.ty-full-show .stage-content':'.tv-shell .stage').boundingBox();
  assert.ok(panel.y+panel.height<=stage.y+1,id+' : le suivi garde sa place au-dessus de la scène');
  assert.equal(await band.locator('[data-tv-live-detail]').textContent(),liveDetails[index]);
  assert.equal(await band.locator('[data-tv-live-count]').textContent(),id==='timeline'?'1 / 2 placements':'1 / 2 réponses');
  if(id==='blind'){assert.equal(await scene.locator('[data-qcm-verdict="false"] .tv-qcm-card').count(),4);assert.equal(await scene.locator('[data-votes]').count(),0);}
  if(id==='bingo')assert.equal(await scene.locator('[data-lamp="live"]').count(),1);
  if(id==='blind')assert.equal(await scene.locator('[data-blind-lamps] > [data-lit]').count(),6);
  if(id==='soundtrack')assert.equal(await scene.locator('.cinema-projector-glass').count(),1);
  if(id==='soundtrack')assert.equal(await scene.locator('.cinema-live-screen').count(),1);
  if(id==='coversQuiz')assert.equal(await scene.locator('.battle-live-decks [data-heard="true"]').count(),1);
  if(id==='chain'){
   assert.equal(await scene.locator('.chain-live-links i').count(),5);
   assert.equal(await scene.locator('[data-chain-at-risk] strong').textContent(),'80 pts');
   assert.equal(await scene.locator('[data-chain-bank] strong').textContent(),'120 pts');
  }
  if(id==='survival'){
   const duel=scene.locator('[data-arena-duel="true"]');
   assert.equal(await duel.locator('.arena-roster li').count(),2);
   assert.equal(await duel.locator('.arena-life-lamp[data-lit="true"]').count(),3);
  }
  if(id==='coversQuiz')assert.equal(await scene.locator('.battle-live-decks .battle-turntable').count(),2);
  if(id==='tyrolien')assert.equal(await scene.locator('.ty-climber[data-at-precipice]').count(),1);
  if(captures&&id!=='soundtrack')await television.screenshot({path:join(captures,id+'-manche.jpg'),type:'jpeg',quality:86});
 }
 const verdictSignatures=new Set();
 const verdictText={
  bingo:'.bingo-verdict-track :is(h1,p)',
  timeline:'.chronoscope-verdict-title :is(h1,p)',
  coversQuiz:'.battle-verdict > h1',
  covers:'.vinyl-stage[data-vinyl-phase="reveal"] > :is(h1,.reveal-artist)',
  survival:'.arena-verdict-tv > :is(h1,.reveal-artist,.arena-counter)',
  chain:'.chain-verdict-answer :is(h1,p)',
  tyrolien:'.ty-verdict-tv span'
 };
 async function checkVerdictContrast(id){
  const selector=verdictText[id];
  if(!selector)return;
  const labels=scene.locator(selector);
  await labels.first().waitFor({state:'attached'});
  const measurements=await labels.evaluateAll(nodes=>{
   const channels=value=>(value.match(/[\d.]+/g)||[]).map(Number);
   const luminance=rgb=>rgb.slice(0,3).reduce((sum,byte,i)=>{
    const x=byte/255;
    return sum+(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)*[.2126,.7152,.0722][i];
   },0);
   return nodes.filter(node=>node.textContent.trim()).map(node=>{
    for(let panel=node;panel;panel=panel.parentElement){
     const surface=getComputedStyle(panel);
     const [r,g,b,alpha=1]=channels(surface.backgroundColor);
     if(!alpha)continue;
     // Composite the backing over white, a conservative bright-scene reference.
     const background=luminance([r,g,b].map(byte=>byte*alpha+255*(1-alpha)));
     const foreground=luminance(channels(getComputedStyle(node).color));
     return [node.textContent.trim(),surface.backgroundImage,(Math.max(background,foreground)+.05)/(Math.min(background,foreground)+.05)];
    }
    return [node.textContent.trim(),'none',0];
   });
  });
  assert.ok(measurements.length,id+' : textes du verdict présents');
  for(const [label,image,ratio] of measurements){
   assert.equal(image,'none',id+' : fond simple pour '+label);
   assert.ok(ratio>=4.5,id+' : contraste de '+label+' = '+ratio.toFixed(2));
  }
  console.log(id+' : contraste du verdict ≥ '+Math.min(...measurements.map(row=>row[2])).toFixed(2)+':1');
 }
 const verdictKinds={bingo:'bingo',chain:'bank',survival:'elimination',tyrolien:'climb'};
 for(const fixture of scenes){
  const [id,,,target]=fixture;
  display(fixture);
  const node=scene.locator(target);
  await node.first().waitFor({state:'attached'});
  // Mesurer le calque temporaire avant les contrôles de mise en page.
  if(id!=='soundtrack'){
   const kind=verdictKinds[id]||'reveal';
   const overlay=scene.locator(`.show-event-plane[data-effect="${kind}"]:not([hidden])`);
   const samples=await sampleAct(overlay,kind);
   assert.notEqual(samples[0],samples[1],id+' : la révélation évolue');
   verdictSignatures.add(samples[1]);
  }
  await checkVerdictContrast(id);
  if(id==='blind'){const panel=scene.locator('[data-qcm-verdict="true"]');await panel.waitFor();assert.equal(await panel.locator('.tv-qcm-card').count(),4);assert.equal(await panel.locator('[data-correct="true"]').getAttribute('data-votes'),'1');assert.equal(await panel.locator('[data-correct="false"][data-votes="0"]').count(),3);}
  const timing=await node.first().evaluate(element=>{
   const animated=element.closest('.ty-climber')||element;
   return animated.getAnimations().map(animation=>animation.effect.getTiming().duration);
  });
  assert.ok(timing.some(duration=>duration>200),id+' doit animer son élément de jeu');
  if(id==='blind'){
   const revealTimes=await scene.locator('.blind-verdict-tv').evaluate(stage=>{
    const timing=selector=>stage.querySelector(selector).getAnimations().find(animation=>!(animation instanceof CSSAnimation)).effect.getTiming();
    const slices=['.blind-reveal > div:first-child','.blind-reveal > div:nth-child(2)','.tv-qcm-card','.show-recap'];
    return slices.map(selector=>timing(selector).delay);
   });
   assert.deepEqual(revealTimes,[0,370,850,1210]);
  }
  if(id==='bingo'){
   assert.equal(await scene.locator('.bingo-tv-console').count(),2);
   assert.equal(await scene.locator('.bingo-tv-grid').count(),2);
   assert.equal(await scene.locator('[data-bingo-line]').count(),8);
   const traces=await scene.locator('.bingo-tv-trace').evaluateAll(nodes=>nodes.map(node=>({
    width:parseFloat(node.style.width), angle:node.getAnimations()[0].effect.getKeyframes()[0].transform
   })));
   assert.equal(traces.length,2);
   assert.ok(traces.every(trace=>trace.width>80));
   assert.match(traces[0].angle,/rotate\(0rad\)/);
   assert.match(traces[1].angle,/rotate\(1\.5708\d*rad\)/);
   const reveal=await scene.locator('[data-bingo-award]').evaluate(node=>node.getAnimations()[0].effect.getTiming().delay);
   assert.ok(reveal>800);
   const statistics=await scene.locator('.bingo-verdict-statistics').evaluate(node=>
    node.getAnimations().find(animation=>!(animation instanceof CSSAnimation)).effect.getTiming().delay);
   assert.ok(statistics>=reveal+420,'Le récapitulatif suit la remise du palier');
   assert.equal(await scene.locator('.bingo-tv-verdict [data-bingo-award]').count(),1);
  }
  if(id==='chain')await scene.locator('.chain-vault-bolt').waitFor({state:'attached'});
  if(id==='coversQuiz'){
   assert.equal(await scene.locator('.battle-duo .battle-turntable').count(),2);
   const times=await scene.locator('.battle-verdict').evaluate(stage=>{
    const delay=selector=>stage.querySelector(selector).getAnimations().find(animation=>!(animation instanceof CSSAnimation))?.effect.getTiming().delay;
    return ['.battle-heard','.battle-answer','.tv-qcm-card'].map(delay);
   });
   assert.ok(times[0]<times[1]&&times[1]<times[2],JSON.stringify(times));
   assert.ok((await scene.locator('.battle-heard').boundingBox()).x<(await scene.locator('.battle-answer').boundingBox()).x);
  }
  if(id==='covers'){
   assert.equal(await scene.locator('.is-correct .vinyl-pullout').count(),1);
   const sleeves=await scene.locator('.vinyl-choice .vinyl-sleeve').evaluateAll(nodes=>nodes.map(node=>node.offsetWidth));
   assert.ok(sleeves[1]>2*Math.max(sleeves[0],sleeves[2],sleeves[3]));
   assert.equal(await scene.locator('.vinyl-votes').count(),4);
  }
  if(id==='timeline'){
   assert.equal(await scene.locator('.chronoscope-revealed .chronoscope-year').textContent(),'1982');
   assert.match(await scene.locator('[data-placement-valid="false"]').textContent(),/Avant ou en 1970.*hors ordre/);
   assert.match(await scene.locator('[data-placement-valid="true"]').textContent(),/En 1970 ou après.*dans l’ordre/);
  }
  if(id==='timeline')assert.ok(await node.first().evaluate(element=>
   element.getAnimations().some(animation=>animation.effect.getTiming().delay===170)));
  if(id==='tyrolien')assert.equal(await scene.locator('.ty-climber.climbing').count(),1);
  if(captures&&id!=='soundtrack'){
   await television.waitForTimeout(id==='tyrolien'?4400:1450);
   await television.screenshot({path:join(captures,id+'-verdict.jpg'),type:'jpeg',quality:86});
  }
 }

 assert.equal(verdictSignatures.size,8);
 const decorSignatures=new Set(),openingSignatures=new Set(),victorySignatures=new Set();
 async function sampleAct(locator,kind){
  await locator.waitFor();
  return locator.evaluate(async (node,effect)=>{
   const {paintEvent}=await import('/show-events.js');
   const sample=document.createElement('canvas');
   sample.width=480;sample.height=270;
   const context=sample.getContext('2d');
   context.scale(.25,.25);
   return [.26,.64].map(progress=>{
    context.clearRect(0,0,1920,1080);
    paintEvent(context,{scene:node.dataset.world,kind:effect,progress});
    return sample.toDataURL();
   });
  },kind);
 }
 display(['blind',base,{showPreview:{stage:'rules',game:'blind'}}],'lobby');
 const demo=scene.locator('[data-rule-demo="blind"]');await demo.waitFor();assert.equal(await demo.locator('.rule-demo-step').count(),3);
 assert.equal(await demo.locator('button').count(),0);
 const openings=['Blind test','Bingo musical','Frise musicale','Les reprises','Cinéma musical',
  'La bonne pochette','Dernier survivant','Maillon faible','Le Tyrolien'];
 const endings=['Podium du Grand Studio','Résultats du Bingo','Le podium du Chronoscope',
  'Le podium des Reprises','Le podium du Ciné Palace','Le podium de Vinyl Factory','Ambre',
  '🏆 Ambre','Les champions du déclic !'];
 for(const [index,[id,question,context]] of scenes.entries()){
  // Cinéma musical est archivé : les anciens verdicts restent testés ci-dessus,
  // mais le salon ne propose plus d’introduction pour ce jeu.
  if(id==='soundtrack')continue;
  const introContext=id==='tyrolien'?{...context,mountain:{...context.mountain,phase:null}}:context;
  display([id,question,{...introContext,showPreview:{stage:'world',game:id}}],'lobby');
  await scene.locator('[data-lobby-moment="world"] h1').getByText(openings[index],{exact:true}).waitFor();
  const opening=scene.locator('.show-event-plane[data-effect="opening"]:not([hidden])');
  const sequence=await sampleAct(opening,'opening');
  assert.notEqual(sequence[0],sequence[1],id+' : l’objet d’ouverture évolue');
  openingSignatures.add(sequence[1]);
  if(captures){
   await television.waitForTimeout(650);
   await television.screenshot({path:join(captures,id+'-ouverture.jpg'),type:'jpeg',quality:90});
  }
  const layer=scene.locator('.show-motion-plane');
  await layer.waitFor({state:'visible'});
  const motion=await layer.evaluate(async node=>{
   const layout=node.getBoundingClientRect();
   const c=node.getContext('2d');
   const sample=()=>{
    const pixels=c.getImageData(0,0,node.width,node.height).data;
    let hash=0,total=0;
    for(let i=0;i<pixels.length;i+=20){
     hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16^pixels[i+3]<<24,16777619);
     total+=pixels[i+3];
    }
    return {hash,total};
   };
   await new Promise(resolve=>setTimeout(resolve,80));
   const first=sample();
   await new Promise(resolve=>setTimeout(resolve,220));
   return {first,next:sample(),ratio:layout.width/layout.height,world:node.dataset.world};
  });
  assert.ok(motion.first.total>0,id+' dessine effectivement un décor');
  assert.notEqual(motion.first.hash,motion.next.hash,id+' fait vivre le fond');
  assert.ok(Math.abs(motion.ratio-16/9)<.001,id+' garde le format du plateau');
  decorSignatures.add(motion.world);
  if(id!=='tyrolien'){
   display([id,question,context],'paused');
   await scene.getByRole('heading',{name:'Entracte',exact:true}).waitFor();
  }
  display([id,question,{...context,survivalWinner:'a'}],'finished');
  if(id==='tyrolien'){
   await scene.locator('[data-alpine-finale="standings"]').getByRole('heading',{name:'Classement final',exact:true}).waitFor();
   assert.equal(await scene.locator('.ty-full-show').count(),1);
   assert.equal(await scene.locator('.ty-live-map').count(),1);
   display([id,question,{...context,mountain:{...context.mountain,winner:'a'}}],'finished');
   await scene.locator('[data-alpine-finale="victory"]').getByRole('heading',{name:'Ambre',exact:true}).waitFor();
  }else await scene.locator('.tv-shell .stage').getByRole('heading',{name:endings[index],exact:true}).waitFor();
  const victory=scene.locator('.show-event-plane[data-effect="victory"]:not([hidden])');
  const finale=await sampleAct(victory,'victory');
  assert.notEqual(finale[0],finale[1],id+' : la scène de victoire évolue');
  assert.notEqual(finale[1],sequence[1],id+' : la victoire possède sa propre composition');
  victorySignatures.add(finale[1]);
  assert.equal(await scene.locator('.game-ceremony-scores').getAttribute('open'),null);
  if(captures){
   await television.waitForTimeout(1400);
   await television.screenshot({path:join(captures,id+'-finale.jpg'),type:'jpeg',quality:86});
  }
 }
 const tied=[...teams.map(team=>({...team,score:100})),{id:'c',name:'Cuivre',score:40}];
 display(['blind',base,{teams:tied}],'finished');
 const champions=scene.locator('.game-ceremony-podium [data-medal-rank="1"]');
 await champions.nth(1).waitFor();
 assert.equal(await champions.count(),2);
 const delays=await champions.evaluateAll(nodes=>nodes.map(node=>node.getAnimations()[0].effect.getTiming().delay));
 assert.equal(delays[0],delays[1]);
 assert.equal(await scene.locator('.game-ceremony-podium [data-medal-rank="2"]').count(),0);
 assert.equal(await scene.locator('.game-ceremony-podium [data-medal-rank="3"]').count(),1);
 const results=scene.locator('.game-ceremony-scores');
 await results.locator('summary').first().click();
 await results.locator('h2').waitFor();
 assert.equal(await scene.locator('.tv-game-ceremony > .stage').isVisible(),false);
 display(['blind',base,{teams:tied.map(team=>team.id==='c'?{...team,score:45}:team)}],'finished');
 await results.getByText('45',{exact:true}).waitFor();
 assert.notEqual(await results.getAttribute('open'),null);
 await results.locator('summary').first().click();
 await scene.getByRole('heading',{name:'Podium du Grand Studio',exact:true}).waitFor();
 display(['blind',base,{finishReason:'interrupted'}],'finished');
 await scene.getByRole('heading',{name:'Partie interrompue',exact:true}).waitFor();
 assert.equal(await scene.locator('.game-ceremony-podium').count(),0);
 display(['timeline',{...base,target:'timeline'},{timelineMode:'individual',teams:[
  {...tied[0],timelineElapsed:5000},{...tied[1],timelineElapsed:3000}
 ]}],'finished');
 await scene.getByRole('heading',{name:'Le podium du Chronoscope',exact:true}).waitFor();
 assert.match(await scene.locator('.game-ceremony-podium [data-medal-rank="1"]').textContent(),/Bleu/);
 assert.match(await scene.locator('.game-ceremony-podium [data-medal-rank="2"]').textContent(),/Ambre/);

 assert.equal(decorSignatures.size,8);
 assert.equal(openingSignatures.size,8);
 assert.equal(victorySignatures.size,8);
 const [chain,chainQuestion,chainContext]=scenes[7];
 display([chain,chainQuestion,{...chainContext,chainResult:{eliminated:'b',votes:2}}]);
 const eliminated=scene.locator('[data-chain-verdict="elimination"]');
 await eliminated.waitFor({state:'attached'});
 assert.equal(await eliminated.evaluate(node=>node.getAnimations().length),1);
 assert.equal(await scene.locator('.chain-verdict-tv .tv-qcm-panel').count(),0);
 assert.equal(await scene.locator('.chain-verdict-tv .chain-tv-locked').count(),0);

 const [tyrolien,tyrolienQuestion,{mountain}]=scenes[8];
 display([tyrolien,tyrolienQuestion,{mountain:{...mountain,teams:mountain.teams.map(team=>
  team.id==='b'?{...team,position:7,eliminated:true}:team)}}]);
 const falling=scene.locator('.ty-climber.falling');
 await falling.waitFor({state:'attached'});
 await scene.locator('.ty-verdict-tv[data-moment="fall"]').getByText('Équipe hors course',{exact:true}).waitFor({state:'attached'});

 assert.equal(await falling.evaluate(node=>getComputedStyle(node).animationName),'alpine-fall-to-floor');
 await scene.locator('.ty-live-map').evaluate(node=>node.dataset.testRetained='yes');
 await falling.evaluate(node=>{node.testFallAnimation=node.getAnimations().find(animation=>animation.animationName==='alpine-fall-to-floor');});
 display([tyrolien,tyrolienQuestion,{mountain:{...mountain,teams:mountain.teams.map(team=>team.id==='b'?{...team,position:7,eliminated:true}:team)},answered:['a','b']}]);
 await scene.locator('.ty-live-map[data-test-retained="yes"]').waitFor();
 assert.equal(await falling.evaluate(node=>Boolean(node.testFallAnimation)&&node.getAnimations().includes(node.testFallAnimation)),true);
 display([tyrolien,tyrolienQuestion,{mountain:{...mountain,phase:'attack',beneficiary:'a',target:'b',
  teams:mountain.teams.map(team=>team.id==='b'?{...team,position:4}:team)}}]);
 await scene.locator('.ty-live-map[data-moment="attack"] .ty-attack-route').waitFor();
 await scene.locator('.ty-verdict-tv[data-moment="attack"]').getByText('Palier 4 / 6',{exact:true}).waitFor({state:'attached'});

 assert.equal(await scene.locator('.ty-live-map .ty-climber.climbing').count(),1);
 assert.equal(await scene.locator('.ty-verdict-tv[data-moment="attack"]').evaluate(node=>getComputedStyle(node).visibility),'hidden');
 const endedAttack={...mountain,phase:'attack',beneficiary:'a',target:'b',
  showStartedAt:Date.now()-12000,showUntil:Date.now()-2000,
  teams:mountain.teams.map(team=>team.id==='b'?{...team,position:4}:team)};
 display([tyrolien,tyrolienQuestion,{mountain:endedAttack}]);
 await scene.locator('.ty-live-map .ty-climber.climbing').waitFor({state:'detached'});
 assert.equal(await scene.locator('.ty-live-map .ty-climber').count(),2);

 const alpineVerdict=scene.locator('.ty-verdict-tv[data-moment="attack"]');
 await alpineVerdict.waitFor({state:'visible'});
 if(captures)await television.screenshot({path:join(captures,'tyrolien-palier.jpg'),type:'jpeg',quality:86});
 const denseTimeline=Array.from({length:11},(_,index)=>({...base,year:1970+index*2,
  id:index===6?'timeline':'record-'+index,title:index===6?'Le titre placé exactement au milieu de la frise':'Titre '+index}));
 display(['timeline',{target:'timeline',title:denseTimeline[6].title},{
  timelineMode:'collective',timelineCards:denseTimeline,collectivePlacements:{0:1,1:2,2:3,3:4,5:5,6:6},
  gameId:'chronoscope-long-verdict'
 }],'reveal',true);
 const chronology=scene.locator('#app.no-show-animation .chronoscope-verdict-tv');
 await chronology.waitFor();
 assert.equal(await chronology.locator('.chronoscope-verdict-stations > li').count(),3);
 assert.equal(await chronology.locator('[aria-current=true]').textContent(),'1982'+denseTimeline[6].title);
 assert.equal(await chronology.locator('.chronoscope-placement li').count(),4);
 await chronology.getByText('3 votes · 2 autres positions',{exact:true}).waitFor();
 assert.equal(await chronology.locator('.chronoscope-revealed').evaluate(node=>node.getAnimations().length),0);
 assert.ok(await chronology.evaluate(node=>node.getBoundingClientRect().bottom<=innerHeight));
 const [arena,arenaQuestion,arenaContext]=scenes[6];
 const crowdedArena=[...Array.from({length:10},(_,i)=>({id:'extra-'+i,name:'Joueur '+(i+1),score:0,lives:3})),
  teams[0],{...teams[1],lives:0,eliminated:true}];
 display([arena,arenaQuestion,{...arenaContext,teams:crowdedArena,gameId:'arena-crowded'}],'reveal',true);
 const impact=scene.locator('#app.no-show-animation .arena-verdict-impact');
 await impact.getByText('1 élimination',{exact:true}).waitFor();
 await impact.getByText('1 vie perdue',{exact:true}).waitFor();
 const arenaRows=scene.locator('.arena-verdict-tv .arena-roster li');
 assert.equal(await arenaRows.count(),8);
 assert.equal(await arenaRows.first().getAttribute('data-outcome'),'eliminated');
 assert.equal(await arenaRows.nth(1).getAttribute('data-outcome'),'lost');
 display(scenes[0],'reveal',true);
 await scene.locator('#app.no-show-animation .blind-reveal').waitFor();
 await scene.locator('.show-motion-plane').waitFor({state:'hidden'});
 assert.equal(await scene.locator('.blind-reveal > div').first().evaluate(node=>node.getAnimations().length),0);
 const frame=television.locator('iframe');
 const canvas=scene.locator('html');
 const stageLayout=html=>{
  const stage=html.querySelector('.stage');
  return [stage.offsetLeft,stage.offsetTop,stage.offsetWidth,stage.offsetHeight];
 };
 const nativeStage=await canvas.evaluate(stageLayout);
 for(const [width,height] of [[1280,1024],[1920,1080],[3840,2160],[768,1024]]){
  await television.setViewportSize({width,height});
  const scale=Math.min(width/1920,height/1080);
  await television.waitForFunction(expected=>{
   const rect=document.querySelector('iframe').getBoundingClientRect();
   return Math.abs(rect.width-expected[0])<1&&Math.abs(rect.height-expected[1])<1;
  },[1920*scale,1080*scale]);
  const box=await frame.boundingBox();
  assert.ok(Math.abs(box.x-(width-box.width)/2)<1);
  assert.ok(Math.abs(box.y-(height-box.height)/2)<1);
  assert.deepEqual(await canvas.evaluate(stageLayout),nativeStage);
  assert.deepEqual(await television.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]),[width,height]);
 }
 const arrivals=Array.from({length:8},(_,i)=>({id:'arrival-'+i,name:'Participant '+(i+1),score:0,avatar:i}));
 display(['blind',base,{question:null,teams:arrivals}],'lobby');
 const welcome=scene.locator('[data-lobby-moment="welcome"]');
 await welcome.waitFor();
 const invitation=welcome.locator('.show-tv-invite');
 const qrLink=invitation.getByRole('link',{name:'Ouvrir le formulaire pour rejoindre la soirée'});
 const qr=qrLink.locator('svg');
 assert.equal(await invitation.locator('.room-code').textContent(),'ABCDEFGH');
 await invitation.getByText('8 inscrits',{exact:true}).waitFor();
 for(const [width,height] of [[1280,1024],[1920,1080],[3840,2160],[768,1024]]){
  await television.setViewportSize({width,height});
  const scale=Math.min(width/1920,height/1080);
  await television.waitForFunction(expected=>Math.abs(document.querySelector('iframe').getBoundingClientRect().width-expected)<1,1920*scale);
  const [tile,portraits,plateau]=await Promise.all([
   invitation.boundingBox(),Promise.all((await welcome.locator('.lobby-cast > *').all()).map(item=>item.boundingBox())),frame.boundingBox()
  ]);
  assert.ok(portraits.every(p=>p.x+p.width<=tile.x+1||p.y+p.height<=tile.y||p.y>=tile.y+tile.height),'Les portraits ne couvrent pas le QR code');
  assert.ok(tile.x>=plateau.x&&tile.y>=plateau.y&&tile.x+tile.width<=plateau.x+plateau.width+1&&tile.y+tile.height<=plateau.y+plateau.height+1);
  assert.ok((await qr.boundingBox()).width>=300*scale,'Le QR code occupe au moins 300 pixels du cadre de référence');
 }
 await television.setViewportSize({width:1280,height:1024});
 await television.waitForFunction(()=>Math.abs(document.querySelector('iframe').getBoundingClientRect().width-1280)<1);
 if(captures){
  await television.screenshot({path:join(captures,'accueil-tv.jpg'),type:'jpeg',quality:90});
  await qr.screenshot({path:join(captures,'accueil-qr.png')});
 }
 const popup=television.context().waitForEvent('page');
 await qrLink.click();
 const joinPage=await popup;
 await joinPage.waitForURL(origin+'/join?code=ABCDEFGH');
 await joinPage.locator('#join-name').waitFor();
 await joinPage.close();
 assert.deepEqual(errors,[]);
 console.log('Chromium : entrée et résultats des huit jeux actifs, suivi et verdicts des neuf univers, entractes hors Tyrolien, Bingo ex æquo, mouvement réduit et cadre fixe sur quatre résolutions.');
}finally{
 await browser?.close();
 await app.close();
 await rm(directory,{recursive:true,force:true});
}
