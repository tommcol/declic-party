import {applyAction,isOutOfCompetition,targets,bingoQuestionId} from './engine.js';
export const karaokeDefaults=Object.freeze({enabled:true,mode:'approval',percent:60,minimum:3,every:3});
const integer=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):d;
export function karaokeSettings(v={}){
 return {enabled:v.enabled!==false,mode:['manual','auto','approval'].includes(v.mode)?v.mode:'approval',percent:integer(v.percent,60,1,100),minimum:integer(v.minimum,3,2,300),every:integer(v.every,3,1,100)};
}
export const karaokeQuestion=s=>s.questions?.[s.index];
export const karaokeKey=s=>s.gameId+':'+s.index+':'+(s.bingoDrawSerial||0)+':'+karaokeQuestion(s)?.id;
export function compatibleKaraoke(s){
 const q=karaokeQuestion(s);
 return Boolean(q?.kind==='audio'&&/^local-[a-f0-9]{32}$/.test(q.trackId||'')&&!s.tyrolien&&!s.mountain&&!s.settings?.chain&&!s.chainVote&&s.settings?.listening!=='progressive'&&(!s.effect||['normal','image'].includes(s.effect))&&!(s.settings?.bingo&&!s.settings?.bingoQcm));
}
export function eligibleKaraoke(s,connected){
 const online=new Set(connected);
 return s.teams.filter(t=>online.has(t.id)&&!isOutOfCompetition(s,t.id)).map(t=>t.id);
}
export function finalAnswer(s,id){
 const a=s.answers?.[id],q=karaokeQuestion(s),j=s.teams.find(t=>t.id===id)?.joker;
 if(!a?.attempts||!q)return false;
 if(s.settings?.timelineMode||s.settings?.bingoQcm)return true;
 if(s.input==='qcm')return (!j?.extraAttempt&&!j?.held?.includes('retry'))||a.attempts>=2||targets(q).every(p=>a.parts?.includes(p));
 return a.attempts>=5||targets(q).every(p=>a.parts?.includes(p));
}
export const allFinalAnswers=s=>s.teams.filter(t=>!isOutOfCompetition(s,t.id)).every(t=>finalAnswer(s,t.id));
const stateFor=s=>s.karaokeRound?.key===karaokeKey(s)?s.karaokeRound:{key:karaokeKey(s),requests:[],status:'idle'};
export function karaokeView(s,connected,info,role,id){
 const settings=karaokeSettings(s.karaokeConfig),r=stateFor(s),eligible=eligibleKaraoke(s,connected),requests=r.requests.filter(x=>eligible.includes(x)).length;
 const percent=eligible.length?Math.round(requests*100/eligible.length):0;
 const threshold=eligible.length>=settings.minimum&&requests>=settings.minimum&&requests*100>=settings.percent*eligible.length;
 const spacing=!s.karaokeLast||s.index-s.karaokeLast.index>=settings.every||s.karaokeLast.gameId!==s.gameId;
 const compatible=compatibleKaraoke(s);
 const available=settings.enabled&&compatible&&Boolean(info?.available)&&(spacing||r.status==='active')&&(!r.audioFailed);
 const canRequest=available&&s.phase==='playing'&&settings.mode!=='manual'&&s.mode==='phone'&&eligible.includes(id)&&finalAnswer(s,id)&&!r.requests.includes(id)&&!['refused','finished','active'].includes(r.status);
 const result={available,compatible,reason:!settings.enabled?'Désactivé':!compatible?'Mécanique incompatible':!info?.available?(info?.status||'MP3 ou paroles synchronisées manquants'):!spacing?'Fréquence maximale atteinte':r.audioFailed?'Lecture complète indisponible':'Prêt',status:r.status,requests,eligible:eligible.length,percent,threshold,canRequest,requested:r.requests.includes(id),key:r.key,active:r.status==='active',startAt:r.startAt,position:r.position,endAt:r.endAt,duration:info?.duration,clipStart:karaokeQuestion(s)?.clipStart||0};
 if(role==='host'){result.allAnswered=allFinalAnswers(s);result.naturalEndAt=r.naturalEndAt;result.stopMode=r.stopMode;result.stopNotice=r.stopNotice;result.config=settings;result.quality=info?.quality;result.stats=s.karaokeStats||[];}
 if(['host','tv'].includes(role)&&available&&info?.url)result.mediaUrl=info.url;
 if(role==='tv'&&result.active)result.lines=info?.lines||[];
 return result;
}
export function karaokeAction(s,action,{now=Date.now(),connected=[],info=null,role='host',id}={}){
 const cfg=karaokeSettings(s.karaokeConfig),r=stateFor(s),v=karaokeView(s,connected,info,role,id);
 const patch=(data,extra={})=>({...s,...extra,karaokeRound:{...r,...data},revision:(s.revision||0)+1});
 if(action.type==='karaoke-config'&&role==='host'&&r.status!=='active'&&['lobby','ready','reveal','finished'].includes(s.phase))return {...s,karaokeConfig:karaokeSettings(action.config),revision:(s.revision||0)+1};
 if(action.type==='karaoke-audio-failed'&&role==='host'&&r.status!=='active')return patch({audioFailed:true});
 if(action.key!==r.key)return s;
 if(action.type==='karaoke-request'&&role==='player'&&v.canRequest){
  const next=patch({requests:[...r.requests,id],status:r.status==='approved'?'approved':'requested'});
  return karaokeAfterAction(s,next,{now,connected,info});
 }
 if(action.type==='karaoke-refuse'&&role==='host'&&r.status!=='active')return patch({status:'refused'});
 if(action.type==='karaoke-stop'&&(role==='host'||role==='server')&&r.status==='active'){
  const ended=Math.min(now,r.endAt),duration=Math.max(0,ended-r.startAt);
  const stats=[...(s.karaokeStats||[]),{id:r.key,trackId:karaokeQuestion(s)?.trackId,requests:r.count,eligible:r.eligible,percent:r.percent,duration,at:r.startAt}].slice(-300);
  return patch({status:'finished',endAt:ended},{nextAt:r.nextDelay?now+r.nextDelay:0,karaokeStats:stats,event:{type:'reveal',id:r.key+':karaoke-end'}});
 }
 if(action.type==='karaoke-extend'&&role==='host'&&r.status==='active'){
  const naturalEndAt=r.naturalEndAt||r.startAt+(info.duration-r.position)*1000;
  if(action.until==='full')return patch({endAt:naturalEndAt,naturalEndAt,stopMode:'song',stopNotice:''});
  if(action.until!=='marker')return s;
  const marker=(info.markers||[]).find(t=>t>r.position+(now-r.startAt)/1000);
  if(!marker)return patch({stopNotice:'Aucun prochain repère de refrain : la chanson continue.'});
  return patch({endAt:Math.min(naturalEndAt,r.startAt+(marker-r.position)*1000),naturalEndAt,stopMode:'marker',stopNotice:''});
 }
 if(action.type!=='karaoke-start'||!['host','server'].includes(role)||!v.available||!['playing','reveal'].includes(s.phase)||['active','finished','refused'].includes(r.status))return s;
 if(s.phase==='playing'&&(now<s.startAt||now>=s.endAt))return s;
 // Automatic start is safe once every competitive response is final, or after normal scoring.
 if(role==='server'&&(!v.threshold||cfg.mode!=='auto'||(s.phase==='playing'&&!allFinalAnswers(s))))return s;
 if(role==='host'&&s.phase==='playing'&&s.settings?.timelineMode&&!s.teams.every(t=>s.answers[t.id]?.attempts))return patch({status:'approved'});
 if(s.phase==='playing'&&!action.force&&!allFinalAnswers(s))return patch({status:'approved'});
 const elapsed=Math.max(0,((s.audioElapsed||0)+(Math.min(s.phase==='reveal'?(s.karaokeClosedAt||now):now,s.endAt||now)-s.startAt))/1000);
 // A late request after normal reveal cannot restart the audio from an unknown position.
 if(s.phase==='reveal'&&now!==(s.karaokeClosedAt||0))return s;
 const position=(karaokeQuestion(s).clipStart||0)+elapsed;
 const remaining=info.duration-position;
 if(remaining<1)return s;
 const scored=s.phase==='reveal'?s:applyAction(s,{type:'reveal'},now);
 if(scored.phase!=='reveal'||scored.history.length!==s.history.length+(s.phase==='reveal'?0:1))return s;
 return {...scored,karaokeRound:{...r,status:'active',startAt:now,position,endAt:now+remaining*1000,naturalEndAt:now+remaining*1000,stopMode:'song',count:v.requests,eligible:v.eligible,percent:v.percent,nextDelay:scored.nextAt?Math.max(1000,scored.nextAt-now):0},karaokeLast:{gameId:s.gameId,index:s.index},nextAt:0,event:{type:'karaoke-start',id:r.key+':karaoke'},revision:(scored.revision||0)+1};
}
export function karaokeAfterAction(previous,next,context){
 if(next.phase==='playing'&&next!==previous&&allFinalAnswers(next)){
  const r=stateFor(next),v=karaokeView(next,context.connected,context.info,'host');
  if(r.status==='approved'||v.config.mode==='auto'&&v.threshold){
   const started=karaokeAction(next,{type:'karaoke-start',key:r.key},{...context,role:r.status==='approved'?'host':'server'});
   if(karaokeActive(started))return started;
  }
 }
 if(previous.phase==='playing'&&next.phase==='reveal'&&next!==previous){
  next={...next,karaokeClosedAt:context.now};
  const r=stateFor(next),v=karaokeView(next,context.connected,context.info,'host');
  if(r.status==='approved'||v.config.mode==='auto'&&v.threshold){const started=karaokeAction(next,{type:'karaoke-start',key:r.key,force:true},{...context,role:r.status==='approved'?'host':'server'});if(karaokeActive(started))return started;}
  if(r.requests.length){const stat={id:r.key,trackId:karaokeQuestion(next)?.trackId,requests:r.requests.length,eligible:v.eligible,percent:v.percent,duration:0,at:context.now};return {...next,karaokeRound:{...r,status:'finished'},karaokeStats:[...(next.karaokeStats||[]),stat].slice(-300)};}
 }
 return next;
}
export function karaokeActive(s){return stateFor(s).status==='active';}
