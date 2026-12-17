import {karaokeActive} from "../public/karaoke.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {QUESTION_BANKS as BANK_INDEX,quizQuestions,quizPool,loadQuizThemes,quizAvailableCount,QUIZ_CATEGORIES,quizCatalogue,categoryQuizSettings,prepareQuizQuestions} from '../public/quiz.js';
import {uniqueMusicQuestions,createGame,applyAction,publicGame,normalizeQuizCredit,roundStatistics,saveGameSnapshot,eveningTotals} from '../public/engine.js';
const QUESTION_BANKS=[];
for(const folder of ['openquizzdb','qulture','learnclash'])for(const f of (await readdir(new URL('../data/'+folder+'/',import.meta.url))).filter(f=>f.endsWith('.json')).sort())QUESTION_BANKS.push(JSON.parse(await readFile(new URL('../data/'+folder+'/'+f,import.meta.url),'utf8')));
const sourcePacks=new Map(QUESTION_BANKS.map(b=>['/quiz-packs/'+b.id+'.json',b]));
const localFetch=async url=>sourcePacks.has(url)?Response.json(sourcePacks.get(url)):new Response('',{status:404});
await loadQuizThemes({quizThemes:BANK_INDEX.map(b=>b.id)},localFetch);
test('Banque française : identifiants, QCM, niveaux et attribution de toutes les questions',()=>{const ids=new Set();assert.equal(QUESTION_BANKS.length,213);for(const b of QUESTION_BANKS){assert.ok(b.questions.length>=5);for(const q of b.questions){assert.ok(!ids.has(q.id));ids.add(q.id);assert.equal(q.universe,b.universe);assert.equal(q.theme,b.id);assert.equal(q.kind,'question');assert.ok(['easy','medium','hard'].includes(q.level));assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.answer));assert.ok(q.prompt.length<=300);assert.ok(q.options.every(v=>v.length<=180));assert.ok(['CC BY-SA 4.0','CC BY 4.0'].includes(q.credit.license));assert.ok(q.credit.author);assert.ok(normalizeQuizCredit(q.credit));assert.ok(!(b.excludedOriginalIds||[]).includes(Number(q.id.split('-').at(-1))));}}assert.equal(ids.size,5995);});
test('Sélection : mélange de thèmes, univers, niveau, limite et absence de mutation',()=>{const before=JSON.stringify(QUESTION_BANKS);const config={universe:'quiz',quizThemes:['animaux','geographie','instruments'],quizLevel:'easy',count:10};const pool=quizPool(config);assert.ok(pool.length>=10);assert.ok(pool.every(q=>q.universe==='quiz'&&q.level==='easy'));const qs=quizQuestions(config);assert.equal(qs.length,10);assert.equal(new Set(qs.map(q=>q.id)).size,10);assert.equal(quizQuestions({...config,quizThemes:[]}).length,0);qs[0].options.reverse();qs[0].credit.author='changed';assert.equal(JSON.stringify(QUESTION_BANKS),before);});
test('Questionnaire sans audio : QCM, réponse écrite et buzzer attribuent les points',()=>{const q=quizQuestions({universe:'quiz',quizThemes:['animaux'],count:1})[0];for(const input of ['qcm','text','buzzer']){let s=applyAction(createGame([q],[{id:'a',name:'A'}],'phone',input,{speed:false,streak:false}),{type:'play'},1000);const hidden=publicGame(s,'a').question;assert.equal(hidden.universe,'quiz');assert.equal(hidden.answer,undefined);assert.equal(hidden.explanation,undefined);assert.equal(hidden.credit,undefined);if(input==='buzzer'){s=applyAction(s,{type:'buzz',team:'a'},5000);s=applyAction(s,{type:'judge',correct:true},6000);}else{s=applyAction(s,{type:'answer',team:'a',answer:q.answer},5000);s=applyAction(s,{type:'reveal'},6000);}assert.equal(s.teams[0].score,100);assert.equal(publicGame(s,'a').question.explanation,q.explanation);assert.equal(publicGame(s,'a').question.credit.author,q.credit.author);assert.deepEqual(s.history[0].question.credit,q.credit);}});
test('API salons : accepte les jeux musicaux et refuse les anciens quiz généralistes',async()=>{
 const source=await readFile(new URL('../src/worker.js',import.meta.url),'utf8');
 const code=source.replace(/^import .*;$/gm,'').replace('export {MusicLibrary};','').replace('export default {','globalThis.worker = {').replace('export class PartyRoom','class PartyRoom');
 const context=vm.createContext({Response,URL,crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,console,DurableObject:class{},createGame,normalizeQuizCredit,uniqueMusicQuestions,ASSETS:{},musicRoute:()=>{}});
 vm.runInContext(code,context);
 let captured;
 const env={ROOMS:{getByName:()=>({prepare:async data=>{captured=data;return 200;}})}};
 const request=questions=>context.worker.fetch(new Request('https://declic.test/api/rooms',{
  method:'POST',headers:{Origin:'https://declic.test','Content-Type':'application/json'},body:JSON.stringify({questions,room:'ABCDEFGH',token:webcrypto.randomUUID()})
 }),env);
 const archived=QUESTION_BANKS.find(bank=>bank.universe==='quiz').questions[0];
 assert.equal((await request([archived])).status,400);
 assert.equal(captured,undefined);
 assert.equal((await request([{...archived,universe:'film',kind:'audio',target:'soundtrack'}])).status,200);
 assert.equal(captured.questions[0].universe,'film');
 assert.equal(captured.questions[0].target,'soundtrack');
 const music={...archived,universe:'music',credit:{...archived.credit,source:'javascript:alert(1)'}};
 assert.equal((await request([music])).status,200);
 assert.equal(captured.questions[0].universe,'music');
 assert.equal(captured.questions[0].credit,undefined);
 const recording={...music,kind:'audio',title:'Été',artist:'Artiste',trackId:'1'};
 assert.equal((await request([recording,{...recording,id:'second',trackId:'2',title:'Ete (Remastered)'}])).status,400);
});

test('Crédits multi-sources : licences exactes et liens non approuvés rejetés',()=>{for(const b of QUESTION_BANKS){const c=normalizeQuizCredit(b.credit);assert.ok(c);assert.equal(c.license,b.credit.license);assert.equal(c.licenseUrl,b.credit.licenseUrl);}for(const source of ['javascript:alert(1)','https://github.com.evil.test/Zeuh/OpenQuizzDB','https://www.qulture-app.com.evil.test/open-data/qulture-reviewed-questions.json','https://example.com'])assert.equal(normalizeQuizCredit({author:'test',source}),undefined);});
test('Les premiers packs restent disponibles et les nouveaux thèmes sélectionnent leurs sources',()=>{for(const id of ['animaux','chimie','comedies','cuisine','egypte','geographie','instruments','nintendo','roilion','sports','starwars','variete'])assert.ok(QUESTION_BANKS.find(b=>b.id===id));for(const theme of ['mythologie','culturepop','curiosites','tintin','newwave']){const qs=quizQuestions({universe:theme==='newwave'?'music':'quiz',quizThemes:[theme],count:20});assert.ok(qs.length>=10);assert.ok(qs.every(q=>q.theme===theme));assert.equal(new Set(qs.map(q=>q.id)).size,qs.length);}});

test('Index léger : compteurs exacts et aucune question chargée dans les métadonnées',()=>{assert.equal(BANK_INDEX.length,QUESTION_BANKS.length);for(const bank of BANK_INDEX){const full=QUESTION_BANKS.find(b=>b.id===bank.id);assert.equal(bank.questions,undefined);assert.equal(bank.count,full.questions.length);assert.equal(Object.values(bank.levels).reduce((n,v)=>n+v,0),bank.count);assert.equal(quizAvailableCount({universe:bank.universe,quizThemes:[bank.id]}),bank.count);assert.equal(quizAvailableCount({universe:bank.universe,quizThemes:[bank.id],quizLevel:'easy'}),full.questions.filter(q=>q.level==='easy').length);}});
test('Chargement à la demande : seuls les thèmes choisis sont récupérés, une seule fois',async()=>{const lazy=await import('../public/quiz.js?on-demand-test');const config={universe:'quiz',quizThemes:['mythologie']};assert.equal(lazy.quizPool(config).length,0);assert.equal(lazy.quizAvailableCount(config),13);const calls=[];const fetcher=async url=>{calls.push(url);return localFetch(url);};await Promise.all([lazy.loadQuizThemes(config,fetcher),lazy.loadQuizThemes(config,fetcher)]);assert.deepEqual(calls,['/quiz-packs/mythologie.json']);assert.equal(lazy.quizPool(config).length,13);await lazy.loadQuizThemes(config,fetcher);assert.equal(calls.length,1);});
test('Un thème indisponible ou invalide ne bloque pas une nouvelle tentative',async()=>{const lazy=await import('../public/quiz.js?retry-test');const config={universe:'quiz',quizThemes:['curiosites']};await assert.rejects(()=>lazy.loadQuizThemes(config,async()=>new Response('',{status:503})),/Impossible de charger/);await assert.rejects(()=>lazy.loadQuizThemes(config,async()=>Response.json({id:'curiosites',questions:[]})),/Actualisez/);assert.equal(lazy.quizPool(config).length,0);await lazy.loadQuizThemes(config,localFetch);assert.equal(lazy.quizPool(config).length,17);});

test('Catégories : chaque sous-thème appartient à un seul groupe, les 5995 questions sont conservées',()=>{assert.equal(QUIZ_CATEGORIES.length,12);assert.equal(new Set(QUIZ_CATEGORIES.map(c=>c.id)).size,12);assert.equal(QUIZ_CATEGORIES.reduce((n,c)=>n+c.packCount,0),213);assert.equal(QUIZ_CATEGORIES.reduce((n,c)=>n+c.questionCount,0),5995);for(const c of QUIZ_CATEGORIES){const rows=BANK_INDEX.filter(b=>b.category===c.id);assert.equal(rows.length,c.packCount);assert.equal(rows.reduce((n,b)=>n+b.count,0),c.questionCount);}assert.ok(BANK_INDEX.every(b=>QUIZ_CATEGORIES.some(c=>c.id===b.category)));});
test('Navigation par catégorie et recherche : basket, cinéma, jeux vidéo et accents',()=>{const category=id=>BANK_INDEX.find(b=>b.id===id)?.category;assert.equal(category('oq-72'),'sport');assert.equal(category('oq-73'),'sport');assert.equal(category('oq-3'),'cinema');assert.equal(category('oq-194'),'music');assert.equal(category('nintendo'),'gaming');assert.equal(category('oq-204'),'gaming');assert.ok(quizCatalogue({category:'sport'}).every(b=>b.category==='sport'));assert.equal(quizCatalogue({category:'sport',query:'NBA'})[0].id,'oq-72');assert.equal(quizCatalogue({category:'sport',query:'Harry Potter'}).length,0);assert.equal(quizCatalogue({query:'Harry Potter'})[0].category,'cinema');assert.ok(quizCatalogue({query:'GEOGRAPHIE'}).length>20);assert.equal(new Set(quizCatalogue().map(b=>b.id)).size,213);});

test('Quiz général : une catégorie suffit, tous ses thèmes et leurs niveaux sont inclus',()=>{for(const c of QUIZ_CATEGORIES){const config={...categoryQuizSettings(c.id),quizThemes:['irrelevant']};assert.equal(config.quizScope,'category');assert.equal(quizAvailableCount(config),c.questionCount);assert.equal(quizPool(config).length,c.questionCount);assert.ok(quizPool(config).every(q=>BANK_INDEX.find(b=>b.id===q.theme)?.category===c.id));const easy=quizPool({...config,quizLevel:'easy'});assert.ok(easy.every(q=>q.level==='easy'));assert.equal(quizAvailableCount({...config,quizLevel:'easy'}),easy.length);}assert.equal(categoryQuizSettings('unknown'),undefined);});
test('Mélange général : variété entre thèmes, aucune répétition et réponses inchangées',()=>{const config={...categoryQuizSettings('sport'),count:20};const before=JSON.stringify(quizPool(config));const qs=quizQuestions(config);assert.equal(qs.length,20);assert.equal(new Set(qs.map(q=>q.id)).size,20);assert.equal(new Set(qs.map(q=>q.theme)).size,20);assert.ok(qs.every(q=>q.options.length===4&&q.options.includes(q.answer)));assert.equal(JSON.stringify(quizPool(config)),before);const cinema={...categoryQuizSettings('cinema'),count:100};assert.equal(quizQuestions(cinema).length,100);assert.equal(quizPool(cinema).length,938);assert.ok(quizPool(cinema).some(q=>q.universe==='quiz'));});
test('Préparation générale : charge tous les packs de la catégorie et peut revenir au thème précis',async()=>{const lazy=await import('../public/quiz.js?general-category-test');const config=categoryQuizSettings('cinema'),calls=[];await lazy.loadQuizThemes(config,async url=>{calls.push(url);return localFetch(url);});assert.equal(calls.length,34);assert.equal(new Set(calls).size,34);assert.equal(lazy.quizAvailableCount(config),938);assert.equal(lazy.quizPool(config).length,938);const precise={...config,quizScope:'themes',quizThemes:['oq-3'],universe:'film'};assert.equal(lazy.quizAvailableCount(precise),30);assert.ok(lazy.quizQuestions(precise).every(q=>q.theme==='oq-3'));});

test('Quiz général toutes catégories : les 5995 questions restent éligibles',()=>{const config=categoryQuizSettings('all');assert.equal(config.universe,'quiz');assert.equal(quizAvailableCount(config),5995);assert.equal(quizPool(config).length,5995);assert.equal(new Set(quizPool(config).map(q=>BANK_INDEX.find(b=>b.id===q.theme).category)).size,12);});
test('Tout mélanger : variété entre catégories, dix packs chargés pour dix questions',async()=>{const lazy=await import('../public/quiz.js?all-categories-test'),calls=[];const config={...lazy.categoryQuizSettings('all'),count:10};const qs=await lazy.prepareQuizQuestions(config,async url=>{calls.push(url);return localFetch(url);});assert.equal(qs.length,10);assert.equal(new Set(qs.map(q=>q.id)).size,10);assert.equal(calls.length,10);assert.equal(new Set(qs.map(q=>BANK_INDEX.find(b=>b.id===q.theme).category)).size,10);assert.ok(qs.every(q=>q.options.includes(q.answer)));const mixed=await lazy.prepareQuizQuestions({...config,count:20,quizLevel:'hard'},localFetch);assert.equal(mixed.length,20);assert.ok(mixed.every(q=>q.level==='hard'));assert.equal(new Set(mixed.map(q=>BANK_INDEX.find(b=>b.id===q.theme).category)).size,12);});

test('Une soirée conserve ses joueurs et leurs accès au changement de jeu',async()=>{
 const source=await readFile(new URL('../src/worker.js',import.meta.url),'utf8');
 const code=source.replace(/^import .*;$/gm,'').replace('export {MusicLibrary};','').replace('export default {','globalThis.worker = {').replace('export class PartyRoom','globalThis.PartyRoom = class PartyRoom');
 const context=vm.createContext({Response,URL,console,DurableObject:class{constructor(ctx){this.ctx=ctx;}},WebSocketRequestResponsePair:class{},createGame,roundStatistics,saveGameSnapshot,eveningTotals,karaokeActive});
 vm.runInContext(code,context);
 const questions=[{id:'next-song',kind:'audio'}];
 const expires=Date.now()+60000;
 let state={phase:'finished',hostHash:'host',revision:9,code:'ABCDEFGH',expires,history:[{results:[{id:'a',result:{correct:true}}]},{results:[{id:'a',result:{correct:false}}]}],teams:[{id:'a',name:'Alpha',token:'player-token',score:90,eliminated:true}]};
 let shown;
 const room=new context.PartyRoom({
  setWebSocketAutoResponse(){},getWebSockets:()=>[],
  storage:{get:async()=>state,put:async(key,value)=>{state=value;},setAlarm:async()=>{},transaction(callback){return callback(this);}}
 });
 room.broadcast=value=>{shown=value;};
 assert.equal(await room.prepare({questions,input:'qcm',effect:'normal'},'wrong'),403);
 assert.equal(state.phase,'finished');
 assert.equal(await room.prepare({questions,input:'qcm',effect:'normal'},'host'),200);
 assert.equal(shown.phase,'lobby');
 assert.equal(shown.code,'ABCDEFGH');
 assert.equal(shown.revision,10);
 assert.equal(shown.expires,expires);
 assert.equal(shown.teams[0].token,'player-token');
 assert.equal(shown.teams[0].id,'a');
 assert.equal(shown.teams[0].score,0);
 assert.equal(shown.eveningTotals.a.points,100);
 assert.equal(shown.eveningTotals.a.rawPoints,90);
 assert.equal(shown.eveningTotals.a.correct,1);
 assert.equal(shown.eveningTotals.a.played,2);
 assert.equal(shown.teams[0].eliminated,undefined);
 state.phase='playing';
 assert.equal(await room.prepare({questions,input:'qcm'},'host'),409);
});
