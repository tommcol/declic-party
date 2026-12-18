import {reconnectDelay,heartbeatDelay,clockSample,receiveStateFrame} from './realtime.js';
import {GRAND_SOIR_LOGO,LOGO_ALT,shouldShowWaiting,waitingMarkup,tvInvitationMode} from './grand-soir-waiting.js';
import {karaokeHostMarkup,karaokePlayerMarkup,karaokeTVMarkup,updateKaraokeTV} from './karaoke-ui.js';
import {uniqueMusicQuestions,returnToLobby,canCancelRound,canRestartRound,canSkipRound,bingoQuestionId,inChronologicalOrder,isOutOfCompetition,rehearsalAnswerKey} from './engine.js';
import {qcmVerdictForGame} from './qcm-verdict.js';
import {ruleDemoSteps,gameRuleSummary,gameExample,recordingCredit} from './rule-demo.js';
import {emptyMusicPool,compatiblePlaylistGroups as filterPlaylistGroups,requiredPlaylistSize,rouletteGameEligible,rouletteGameSettings} from './selection-plan.js';
import {gameStatus,hostBack,liveGameWarning,afterGameState,roundStartKey,hostAutoStartAllowed,nextTimelineStartKey,isEveningRegieView} from './host-navigation.js';
import {updateShowIdentity,normalizeLobbyPreview,playlistShowTheme,showRoundSummary,roundHighlights,vinylVoteCounts,showScene,showVenue,stageReaction,reactAvatars,regieLiveInstruction} from './show-shared.js';
import {teamCards,teamGather,teamHost} from './team-ui.js';
import {changeRoulette,rouletteView,rouletteAdvanceAt,wheelChoices,wheelSector,wheelTurn,roulettePresentation,wheelReel} from './roulette.js';
import {createDeferredModule} from './deferred-module.js';
const tyrolienUI=createDeferredModule(()=>import('./tyrolien-ui.js'));
import {CHALLENGES,screenTitle,isChronologyPlaylist} from './catalog-display.js';
const hostEntry=!['/join','/tv','/cartoucheur'].includes(location.pathname);
const {musicQuestions,shuffle,SPECIAL_TRACKS,matchSpecialTrack,specialQuestions,frenchScreenTitle,isScreenSelection,screenChoiceWorks,timelineEntry,coverPair,coverEntry,orientCoverEntries,vinylArtistProfile}=hostEntry?await import('./catalog.js'):{};
import {randomUUID,createGame,applyAction,publicGame,DEMO,targets,gameSettings,isBuzzer,isProgressive,LISTEN_STEPS,audioRemaining,listeningLimit,roundOutcome,responseElapsed,roundStatistics,roundSuccessRates,bingoProgress,bingoGrandWinners,BINGO_CARD_SIZE,BINGO_DRAW_SIZE,competitionRanking,compareTimeline,eveningGameResult,eveningTotals,roundProgress,playedTrackIds,musicPerformance,eveningDistinctions,saveGameSnapshot} from './engine.js';
// Only the régie and TV generate invitations; phones never need the QR encoder.
const qrcode=['/join','/cartoucheur'].includes(location.pathname)?null:(await import('./qrcode.js')).default;
import {storeBlob,getBlob} from './media-store.js';
const audioEntry=hostEntry||location.pathname==='/tv';
const {SoundDesk}=audioEntry?await import('./audio.js'):{};
import {normalizeShowCue,SHOW_EFFECTS,CARTOUCHEUR_BANKS,CARTOUCHEUR_SAMPLES,cartoucheurSampleUrl} from './spectacle.js';
const tvEntry=location.pathname==='/tv';
const tvModules=tvEntry?await Promise.all([import('./show-events.js'),import('./show-tv.js'),import('./show-finale.js'),import('./show-broadcast.js')]):null;
if(tvModules)await tvModules[1].preloadStageMotion();
const triggerStageEvent=tvModules?.[0].triggerStageEvent;
const {playTVEntrance,playTVVerdict,updateTVRound,updateLobbyArrivals}=tvModules?.[1]||{};
const updateShow=tvModules?.[1].updateShow||updateShowIdentity;
const {playFinale,clearFinale}=tvModules?.[2]||{};
const {rewardPlan,showBroadcastReward,clearBroadcastReward}=tvModules?.[3]||{};
const {worldCue}=audioEntry?await import('./show-sound.js'):{};
// The target is captured before import, so returning to another screen never mounts an obsolete tool.
function loadTool(region,loader,mount){
 region.innerHTML='<p class="help" role="status">Chargement…</p>';
 void loader().then(module=>{if(region.isConnected)mount(module);}).catch(error=>{
  if(!region.isConnected)return;
  console.error(error);
  region.replaceChildren();
  const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent='Impossible de charger cet outil. Actualisez Déclic Party pour réessayer.';
  const refresh=document.createElement('button');refresh.className='btn ghost';refresh.textContent='Actualiser';refresh.onclick=()=>location.reload();
  const back=document.createElement('button');back.className='btn ghost';back.textContent='Retour';back.onclick=()=>{view=musicToolReturn||'music-hub';render();};
  region.append(notice,refresh,back);
 });
}
const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function persistentMusicPreview(){
 let dock=document.querySelector('#declic-music-preview-dock');if(dock)return dock;
 dock=document.createElement('aside');dock.id='declic-music-preview-dock';dock.className='music-preview-dock';dock.hidden=true;dock.setAttribute('aria-label','Lecteur musical permanent');
 dock.innerHTML='<div class="music-preview-now"><span class="music-preview-icon" aria-hidden="true">♫</span><div class="music-preview-label"><strong data-preview-title>Préécoute</strong><small data-preview-artist></small></div><audio data-preview-audio controls preload="none" aria-label="Préécoute du morceau"></audio><button type="button" class="btn ghost" data-preview-stop>Arrêter</button><button type="button" class="btn ghost" data-preview-close>Fermer</button><p data-preview-status role="status" class="sr-only"></p></div>';
 document.body.append(dock);
 dock.querySelector('[data-preview-stop]').addEventListener('click',()=>{const audio=dock.querySelector('[data-preview-audio]');audio.pause();audio.currentTime=0;});
 dock.querySelector('[data-preview-close]').addEventListener('click',()=>{const audio=dock.querySelector('[data-preview-audio]');audio.pause();audio.removeAttribute('src');audio.load();dock.hidden=true;document.querySelector('#app')?.classList.remove('music-preview-active');});
 return dock;
}
document.addEventListener('declic-music-preview',async event=>{
 // A recoverable evening must not block Music Studio. Check actual presence on the server.
 try{
  eveningPresence();await presenceTail;
  const {live}=await hostRequest('/api/evening?presence=1');
  if(live){toast('Une régie utilise actuellement la soirée. Quittez la régie pour écouter dans Music Studio.');return;}
 }catch(error){toast('Impossible de vérifier l’état de la régie : '+error.message);return;}
 const item=event.detail||{},dock=persistentMusicPreview(),audio=dock.querySelector('[data-preview-audio]');
 try{const source=new URL(item.url,location.href);if(!['http:','https:'].includes(source.protocol)||source.origin!==location.origin&&source.protocol!=='https:')throw Error('Adresse audio non prise en charge.');
 dock.querySelector('[data-preview-title]').textContent=item.title||'Préécoute';dock.querySelector('[data-preview-artist]').textContent=item.artist||'';dock.querySelector('[data-preview-status]').textContent='Préécoute de '+(item.title||'ce morceau')+' en cours.';
 audio.src=source.href;dock.hidden=false;document.querySelector('#app')?.classList.add('music-preview-active');await audio.play();}
 catch(error){dock.querySelector('[data-preview-status]').textContent='Lecture impossible : '+error.message;}
});
const publicMonitor=location.pathname==='/tv'&&new URLSearchParams(location.search).has('monitor');
if(publicMonitor)document.documentElement.classList.add('public-monitor');
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch{return f;}};
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const defaultTeams=()=>['Les Disco','Les Rockstars','Les Paillettes','Les Incollables'].map((name,index)=>({id:String(index),name,key:String(index+1)}));
let config=read('declic.config',{universe:'music',musicGame:'blind',mode:'phone',input:'qcm',effect:'normal',source:'demo',teams:defaultTeams()});
let gamePreferences=read('declic.gamePreferences',{});
let advancedOpen=false;
let invitationsOpen=false;
let launchError='';
const gamePreferenceKeys=['input','source','challenge','effect','count','duration','difficulty','explicit','settings','timelineMode','timelineCount','soundtrackCategory','soundtrackChoices','coversDirection','mountainLevels','mountainAttacks'];
let invitationCode=null,invitationSvg='',tyrolienDraft={};
let teamWakeLock=null,teamWakePending=false,teamFullscreen=false,choosingWhileGathering=false;
const openTeamDetails=new Set();
const safeTeamPhases=['lobby','finished','paused'];

function myPlannedTeam(){
 return game?.teamPlan?.groups.find(group=>group.members.some(member=>member.id===teamId));
}
async function syncTeamWake(){
 const active=role==='player'&&game?.teamPlan?.gather&&safeTeamPhases.includes(game.phase);
 if(!active){
  if(teamWakeLock){void teamWakeLock.release().catch(()=>{});teamWakeLock=null;}
  if(teamFullscreen&&document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>{});
  teamFullscreen=false;
  choosingWhileGathering=false;
  return;
 }
 if(!navigator.wakeLock||teamWakeLock||teamWakePending||document.visibilityState!=='visible')return;
 teamWakePending=true;
 try{
  const lock=await navigator.wakeLock.request('screen');
  teamWakeLock=lock;
  lock.addEventListener('release',()=>{if(teamWakeLock===lock)teamWakeLock=null;},{once:true});
  if(!game?.teamPlan?.gather)await lock.release();
 }catch{/* Le fond coloré reste visible même sans maintien de l’écran. */}
 finally{teamWakePending=false;}
}
document.addEventListener('visibilitychange',()=>void syncTeamWake());
function gatherIdentity(plan){
 const group=myPlannedTeam();
 return group?JSON.stringify([group.id,group.name,group.color,group.icon]):String(plan.open&&plan.mode==='free');
}
function previousTeamGames(){
 const entries=game?.teamResults||[];
 if(!entries.length)return '';
 return `<details class="qcard team-results"><summary>Résultats des jeux en équipes</summary>
 ${entries.map(entry=>`<h4>${esc(gameName(entry.game)||'Jeu musical')}</h4>
 <ol>${entry.groups.map(group=>`<li>${esc(group.icon||'')} ${esc(group.name)} · ${group.score===undefined?`palier ${group.position}`:`${group.score} pts`}</li>`).join('')}</ol>`).join('')}</details>`;
}
function teamAdmin(){
 if(!game||game.mode!=='phone'||!safeTeamPhases.includes(game.phase))return '';
 const editable=game.phase!=='paused';
 return teamHost(game.teamPlan,{editable,tyrolien:view==='setup'?config.musicGame==='tyrolien':Boolean(game.tyrolien||game.mountain),
  participantCount:game.teamPlan?.total??game.teams?.length??game.tyrolien?.participants?.length??0,
  gatherable:true},esc).replace(/data-team-details="([^"]+)"/g,(match,key)=>openTeamDetails.has(key)?match+' open':match);
}
document.addEventListener('toggle',event=>{
 const key=event.target.dataset?.teamDetails;
 if(key&&event.target.isConnected){
  if(event.target.open)openTeamDetails.add(key);else openTeamDetails.delete(key);
 }
},true);

let custom=read('declic.library',[]), view='home', game=null, room=null, ws=null, role='host', teamId=null, connected=false, reconnect=null, auth=null, lastEvent=null, renderedWindow=null, countdown=-1, lastRevision=-1, assetUrls=new Map(), audioReady=false, soundTask=0, busy=false;
let joinMessage='';
let catalogPool=read('declic.musicPool',{name:'',tracks:[],themeKey:''}),catalogResults={tracks:[],playlists:[]},catalogQuery='',catalogSearchType='tracks',catalogMessage='',audioError='',replyDraft={},audioSegment='';
const MUSIC_GAMES=[
 ['tyrolien','Le Tyrolien','En individuel ou en équipes, restez le plus bas et déclenchez des attaques.'],
 ['bingo','Bingo musical','Répondez au QCM et complétez votre carton au fil des tirages.'],
 ['timeline','Frise musicale','Placez le titre entre les chansons déjà datées.'],
 ['coversQuiz','Les reprises','Reliez la version originale et la reprise.'],
 ['blind','Blind test','Retrouvez le titre ou l’artiste.'],
 ['chain','Maillon faible','Sécurisez vos points et votez pour départager les joueurs.'],
 ['covers','La bonne pochette','Choisissez la pochette parmi quatre images.'],
 ['survival','Dernier survivant','Restez en jeu en répondant correctement. Deux participants minimum.']
];
const gameName=id=>id==='soundtrack'?'Cinéma musical (archivé)':MUSIC_GAMES.find(([key])=>key===id)?.[1];
const questionCount=value=>Math.max(5,Math.min(100,Math.trunc(Number(value)||5)));
const newDefaults={themes:['fr'],count:10,duration:30,difficulty:'balanced',challenge:'title',explicit:false,settings:gameSettings()};
for(const [key,value]of Object.entries(newDefaults))if(config[key]===undefined)config[key]=value;
config.count=questionCount(config.count);
config.settings=gameSettings(config.settings);if(config.version!==2||config.universe!=='music'||!['catalog','demo','custom'].includes(config.source)){
 Object.assign(config,{version:2,universe:'music',source:'catalog',challenge:'title'});
 write('declic.config',config);
}
if(config.musicGame==='progressive'){
 config.musicGame='blind';
 config.settings=gameSettings({...config.settings,listening:'progressive'});
 write('declic.config',config);
}
if(config.musicGame==='soundtrack'){
 delete config.musicGame;
 config.challenge='title';
 write('declic.config',config);
}
const desk=SoundDesk?new SoundDesk():null;
desk?.configureOutput(read('declic.audioOutput',null));
let outputDevices=[];
function audioOutputButton(){
 const preference=desk.outputPreference;
 const label=desk.outputError?'À vérifier':preference?.id?(preference.label||'Appareil choisi'):'Sortie système';
 return `<button class="btn ghost" data-action="audio-output">Sortie audio · ${esc(label)}</button>`;
}
async function audioOutputDialog(){
 const supported=typeof AudioContext!=='undefined'&&typeof AudioContext.prototype.setSinkId==='function';
 try{outputDevices=(await navigator.mediaDevices?.enumerateDevices?.()||[]).filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default');}catch{outputDevices=[];}
 const options=outputDevices.map((d,i)=>`<button class="btn ghost full" data-action="audio-device" data-value="${i}">${esc(d.label||'Sortie '+(i+1))}</button>`).join('');
 modal(`<h2>Sortie audio</h2><p class="help">Cette sortie règle le son de la régie. Pour entendre le jeu depuis une fenêtre TV castée, activez « Activer le son TV » sur cette fenêtre.</p>
 <p>À la maison : sélectionnez votre TV HDMI. Pour une salle : choisissez une enceinte ou la sortie de votre sonorisation.</p>
 <p class="help">Actuellement : ${esc(desk.outputError||(!desk.outputApplied&&desk.outputPreference?.id?'Sortie mémorisée, à vérifier':desk.outputPreference?.label||'Sortie système'))}</p>
 <div class="row"><button class="btn ghost" data-action="audio-system">Sortie système (PC / TV HDMI)</button>
 ${supported&&navigator.mediaDevices?.selectAudioOutput?'<button class="btn primary" data-action="audio-picker">Choisir un appareil audio</button>':''}</div>
 ${supported?options:''}
 <p class="mini">${supported?'Si la TV ou l’enceinte n’est pas proposée, sélectionnez-la dans les paramètres de son du PC, puis utilisez la sortie système.':'Ce navigateur ou cette connexion locale ne permet pas de choisir directement la sortie. Dans les paramètres de son du PC, choisissez TV HDMI, enceinte Bluetooth/USB ou haut-parleurs.'} La TV doit être reliée à l’appareil animateur ; une TV ouvrant seule le lien public ne reçoit pas le son.</p>
 <div class="row"><button class="btn primary" data-action="audio-test">Tester le son</button><button class="btn ghost" data-action="close-modal">Fermer</button></div>`);
}
async function changeAudioOutput(id,label){
 await desk.selectOutput(id,label);
 write('declic.audioOutput',desk.outputPreference);
 render();await audioOutputDialog();
}
const mixLevels=read('declic.mixLevels',{});
for(const [channel,level] of Object.entries(mixLevels))desk?.setLevel(channel,level);
let showAuto=read('declic.showAuto',false);
let deskTab='participants', deskPlayerFilter='', deskPlayerPage=0;
const deskScorePages={game:0,evening:0};
let spectacleTimer;
let arrivalSound=read('declic.arrivalSound',false);
let lobbyAmbience=read('declic.lobbyAmbience',false);
let localLobbyPreview=null;
let arrivalRoom=null, arrivalIds=new Set();
function trackArrivalSound(){
 const ids=new Set(game?.teams?.map(team=>team.id)||[]);
 if(room&&room===arrivalRoom&&game?.mode==='phone'&&game.phase==='lobby'&&(gameStatus(game)==='active'||setupStep==='cast')&&arrivalSound&&desk.ctx?.state==='running'){
  if([...ids].some(id=>!arrivalIds.has(id)))desk.jingle('arrival',{preview:true});
 }
 arrivalRoom=game?room:null;
 arrivalIds=ids;
}
function arrivalSoundButton(){
 return `<button class="btn ghost" data-action="arrival-sound" aria-pressed="${arrivalSound}">Son des arrivées · ${arrivalSound?'activé':'coupé'}</button>`;
}
function lobbyAmbienceButton(){
 return `<button class="btn ghost" data-action="lobby-ambience" aria-pressed="${lobbyAmbience}">Ambiance du plateau · ${lobbyAmbience?'activée':'coupée'}</button>`;
}
if(desk)desk.muted=read('declic.muted',false);
let activeEvening=null, eveningStatus='loading', changingEvening=false;
let wheel=null,localWheel=null,wheelTimer=null,wheelCelebration=null;
const wheelPrefs={avoidSongs:true,...read('declic.wheelFilters',{})};
let verifiedPlaylists=read('declic.verifiedPlaylists',{});
let eveningUsage={games:[],playlists:[],songs:[],spinners:[]};
const compatiblePlaylistId=id=>/^20[2-9][0-9]$/.test(id)?'year-'+id:id;
let selectedPlaylists=read('declic.playlistSelection',catalogPool.playlistIds||[]).map(compatiblePlaylistId),viewBeforeLibrary='home';
let libraryLaunch={}, playlistLoadedAt=0;
let musicHubReturn='home',musicToolReturn='settings',catalogReturn='';
let playlistGroups=null, playlistRequest=null, playlistSearch='', playlistCategory='decades', playlistLetter='', playlistPage=0;
let favoritePlaylists=read('declic.playlistFavorites',[]).map(compatiblePlaylistId);
let recentPlaylists=read('declic.playlistRecent',[]).map(compatiblePlaylistId);
let surprisePending=false, ceremony=null;
let selectionPanel='', usbVoteChoice='', appliedWheel=null, playlistShortlist=null;
const selectionModes=[['manual','Manuel'],['automatic','Roulette automatique'],['participatory','Arrêt par un joueur'],['vote','Vote des participants']];
const preferredModes={game:'participatory',playlist:'manual',...read('declic.selectionModes',{})};
let explicitPreference=read('declic.excludeExplicit',config.explicit!==true);
let showAnimations=read('declic.showAnimations',true);
let showQuality=read('declic.showQuality','spectacular');
window.addEventListener('storage',event=>{if(event.key==='declic.showQuality'){const value=read('declic.showQuality','spectacular');if(['light','standard','spectacular'].includes(value)){showQuality=value;if(role==='tv')render();}}});
if(!['light','standard','spectacular'].includes(showQuality))showQuality='spectacular';

let customQuestionCount=false;
const quickQuestionCounts=[5,10,15,20,30,50];
const wheelGameSelection=read('declic.wheelGames',[]).filter(id=>MUSIC_GAMES.some(([key])=>key===id));
const wheelSettings={player:'',animation:true,...read('declic.wheelPreferences',{})};
function playlistIndex(){
 return new Map((playlistGroups||[]).flatMap(group=>group.playlists).map(item=>[item.id,item]));
}
function loadPlaylistGroups(){
 if(playlistGroups||playlistRequest)return;
 playlistRequest=hostRequest('/api/library').then(data=>{playlistGroups=data.categories;playlistLoadedAt=Date.now();},()=>{playlistGroups=[];})
 .finally(()=>{playlistRequest=null;if(view==='setup')render();});
}
function togglePlaylistFavorite(id){
 favoritePlaylists=favoritePlaylists.includes(id)?favoritePlaylists.filter(value=>value!==id):[...favoritePlaylists,id];
 write('declic.playlistFavorites',favoritePlaylists);
}
function savePlaylistSelection(){
 launchError='';
 if(view==='setup')catalogMessage='';
 write('declic.playlistSelection',selectedPlaylists);
}

function useEveningHistory(){
 if(!activeEvening)return;
 eveningUsage=read('declic.usage.'+activeEvening.code,{games:[],playlists:[],songs:[],spinners:[]});
 const usb=activeEvening.usb?.state;
 const heard=playedTrackIds([...(activeEvening.usbGames||[]),...(usb?saveGameSnapshot(usb):[])]);
 if(heard.some(id=>!eveningUsage.songs.includes(id)))rememberUsage('songs',heard);
}
function rememberUsage(key,values){
 if(!activeEvening)return;
 const combined=[...eveningUsage[key],...values];
 eveningUsage[key]=key==='spinners'?combined:[...new Set(combined)];
 write('declic.usage.'+activeEvening.code,eveningUsage);
}
let usbRevision=0, usbSave=null, usbRetry=null, usbQueue=[];
const colors=['#e9ddff','#ffdfc9','#e4f1bc','#ffd9e9','#d5ecff','#ffeaa9','#d1f3e7','#e7ddf6','#ffdbd3','#d9e7f8'];
const icons=['🪩','🎸','✨','⚡','🎬','🎤','🚀','🍿','🦄','🏆'];
let channel=new BroadcastChannel('declic-screen');
const tvInstanceId=randomUUID();
let tvAudioEnabled=false,tvAudioOwner=null,tvAudioReady=null;
const tvAudioClips=new Map();let tvAudioRequestedId=null;
addEventListener('pagehide',()=>{
 desk?.stopCartoucheur();
 if(role==='tv'&&tvAudioEnabled)channel.postMessage({type:'tv-audio-owner',owner:null,previous:tvInstanceId});
});
let remoteEnergy=0,remoteEnergyAt=0;
const stageSound=()=>desk.source?desk.visualEnergy():performance.now()-remoteEnergyAt<450?remoteEnergy:0;
channel.addEventListener('message',({data})=>{
 if(data.type==='show-energy'&&role==='tv'&&(!room||data.room===room)&&Number.isFinite(data.energy)){remoteEnergy=Math.max(0,Math.min(1,data.energy));remoteEnergyAt=performance.now();return;}
 if(data.type==='cartoucheur-local-fire'&&role==='host'){handleCartoucheurCommand(data);return;}
 if(data.type==='cartoucheur-visual'&&role==='tv'&&!room){showCartoucheurVisual(data);return;}
 if(data.type==='show-preview'&&role==='tv'&&!room){localLobbyPreview=data.preview;render();}
 if(data.type==='ended'&&role==='tv')localLobbyPreview=null;
 if(data.type==='request'&&role==='host')channel.postMessage({type:'show-preview',preview:localLobbyPreview});
 if(data.type==='spectacle'&&role==='tv'&&!room)receiveShowCue(data);
 if(data.type==='tv-audio-owner'&&role==='host'){
  if(data.owner===null&&data.previous&&data.previous!==tvAudioOwner)return;
  tvAudioOwner=data.owner||null;tvAudioReady=null;
  if(tvAudioOwner){desk.stopCartoucheur();desk.stop();broadcastTV();}
  channel.postMessage({type:'tv-audio-owner-state',owner:tvAudioOwner,excerpt:desk.master,effects:desk.effects});
 }
 if(data.type==='tv-audio-owner-state'&&role==='tv'){
  tvAudioOwner=data.owner||null;
  if(tvAudioOwner!==tvInstanceId){tvAudioEnabled=false;desk.stopCartoucheur();desk.stop();}
  else{desk.setLevel('excerpt',data.excerpt);desk.setLevel('effects',data.effects);}
  render();
 }
 if(data.type==='tv-audio-mix'&&role==='tv'&&tvAudioEnabled&&tvAudioOwner===tvInstanceId&&data.owner===tvInstanceId){
  desk.setLevel('excerpt',data.excerpt);desk.setLevel('effects',data.effects);
 }
 if(data.type==='tv-audio-ready'&&role==='host'&&data.owner===tvAudioOwner)tvAudioReady=data.questionId;
 if(data.type==='tv-jingle'&&role==='tv'&&tvAudioEnabled&&tvAudioOwner===tvInstanceId&&data.owner===tvInstanceId)desk.jingle(data.cue);
 if(data.type==='tv-sound-asset'&&role==='tv'&&tvAudioEnabled&&tvAudioOwner===tvInstanceId&&data.owner===tvInstanceId)void desk.playAsset(data.url).catch(error=>toast(error.message));
});
channel.onmessage=e=>{
 const data=e.data;
 if(data.type==='ceremony'&&role==='tv'&&!room){showCeremony(data);return;}
 if(data.type==='request'&&ceremony&&role==='host')channel.postMessage({type:'ceremony',ranking:ceremony,animation:showAnimations});
 if(data.type==='roulette'&&role==='tv'&&!room){showWheel(data.wheel);return;}
 if(data.type==='request'&&role==='host'&&localWheel)channel.postMessage({type:'roulette',wheel:rouletteView(localWheel)});
 if(data.type==='ended'&&role==='tv'){leaveTVSession();void discoverTVSession();return;}
 if(data.type==='request'&&game&&role==='host'){broadcastTV();return;}
 if(data.type==='state'&&role==='tv'){
  const publicState=data.state;
  // A connected TV follows the authoritative server state. Local messages only enrich audio.
  if(room&&publicState.mode==='phone'&&publicState.roomCode===room){
   if(publicState.question?.id){
    const {audioUrl,mediaKey,notes,imageUrl,mediaKind}=publicState.question;
    if(audioUrl||mediaKey||notes){tvAudioClips.set(publicState.question.id,{audioUrl,mediaKey,notes});if(tvAudioClips.size>8)tvAudioClips.delete(tvAudioClips.keys().next().value);}
    if(publicState.question.id!==currentQ()?.id)return;
    if(game?.question&&(audioUrl||mediaKey||notes||imageUrl)){
     const patch=Object.fromEntries(Object.entries({audioUrl,mediaKey,notes,imageUrl,mediaKind}).filter(([,v])=>v!==undefined));
     const changed=Object.keys(patch).some(k=>JSON.stringify(game.question[k])!==JSON.stringify(patch[k]));
     if(changed){game={...game,question:{...game.question,...patch}};void receive();}
     else if(tvAudioEnabled&&audioReady&&desk.id===currentQ()?.id)channel.postMessage({type:'tv-audio-ready',owner:tvInstanceId,questionId:desk.id});
    }
   }
   return;
  }
  if(publicState.mode==='phone'&&publicState.roomCode){
   if(tvSessionMode==='usb')return;
   if(room&&room!==publicState.roomCode)return;
   if(!room){tvSessionCode=publicState.roomCode;room=publicState.roomCode;auth={type:'tv'};connect();return;}
  }else if(room)return;
  if(publicState.tvAudioOwner!==undefined)tvAudioOwner=publicState.tvAudioOwner;
  game=publicState;if(Object.hasOwn(game,'tvCeremony'))restoreTVCeremony(game);void receive();
 }
};
document.addEventListener('error',event=>{if(event.target?.matches?.('.screen-work-poster img'))event.target.closest('figure').hidden=true;},true);
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toast.timeout);toast.timeout=setTimeout(()=>$('#toast').classList.remove('show'),4000);}
function celebrate(){if(!showAnimations||role!=='host'&&game?.showAnimations===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const el=$('#confetti');el.innerHTML=Array.from({length:55},(_,i)=>`<i class="confetto" style="left:${Math.random()*100}%;background:${['#e2f889','#ff925b','#ffc6e0','#9f7af3','#79c5ed'][i%5]};animation-delay:${Math.random()*.5}s;animation-duration:${2+Math.random()}s;transform:rotate(${i*27}deg)"></i>`).join('');setTimeout(()=>el.replaceChildren(),4000);}
function saveConfig(){
 launchError='';
 write('declic.config',config);
 if(config.musicGame){
  gamePreferences[config.musicGame]=Object.fromEntries(gamePreferenceKeys.map(key=>[key,config[key]]));
  write('declic.gamePreferences',gamePreferences);
 }
}
function brand(){return '<button class="brand" data-action="home" aria-label="Déclic Party, accueil"><span>ϟ</span>Déclic Party</button>';}
function header(){if(role==='player')return '<header class="topbar">'+brand()+'<button class="btn ghost" data-action="v2-return">Revenir au jeu</button></header>';const deskActions=role==='host'&&['salon','setup','studio','history'].includes(view);return `<header class="topbar">${brand()}<nav class="nav" aria-label="Navigation principale"><button class="${['home','setup','studio'].includes(view)?'active':''}" data-action="home">Accueil</button><button class="${view==='catalog'?'active':''}" data-action="v2-catalog">Les musiques</button><button class="${view==='help'?'active':''}" data-action="help">Comment jouer</button></nav>${role==='host'&&!deskActions?'<div class="topbar-host-actions"><button class="btn ghost" data-action="app-back">← Retour</button><button class="btn ghost" data-action="screen">Écran TV</button><button class="btn ghost" data-action="cartoucheur-open">Cartoucheur</button></div>':''}</header>`;}
function footer(){return '<footer class="footer"><span>De la musique et des déclics.</span><span>Déclic ! · Le studio de vos soirées · v0.5</span></footer>';}
function savedMusicGame(key){
 const saved=read(key,null);
 return Array.isArray(saved?.questions)&&saved.questions.every(q=>q.universe==='music'||q.target==='soundtrack')?saved:null;
}
// Open-ended elimination games need fresh extracts for their existing tie-break rules.
function musicalPreparationCount(settings=config){return ['tyrolien','survival'].includes(settings.musicGame)?Math.max(40,Number(settings.count)||10):Number(settings.count)||10;}
function selectedQuestions(){if(config.source==='catalog'&&Object.hasOwn(SPECIAL_TRACKS,config.musicGame))return [];if(config.universe==='music'&&config.challenge==='lyrics')return(config.source==='demo'?DEMO:custom).filter(q=>q.universe===config.universe&&q.kind==='lyrics').slice(0,config.count);if(config.source==='catalog'&&config.universe==='music')return musicQuestions(catalogPool.tracks,config.musicGame==='bingo'?{...config,count:BINGO_DRAW_SIZE,challenge:config.challenge==='artist'?'artist':'title',difficulty:'balanced'}:{...config,count:musicalPreparationCount(config)});return(config.source==='custom'?custom:DEMO).filter(q=>q.universe===config.universe).slice(0,config.count);}
let serverClock=null;
function roundNow(){
 return serverClock&&game?.mode==='phone'?serverClock.time+performance.now()-serverClock.sample:Date.now();
}
function roundWindow(now=roundNow()){
 if(game?.phase!=='playing')return null;
 if(now<game.startAt)return Math.ceil((game.startAt-now)/1000);
 return now<game.endAt?'open':'closed';
}
function acknowledgeQuestion(){
 const questionId=currentQ()?.id;
 if(role!=='player'||view!=='phone'||!questionId||!['open','closed'].includes(roundWindow())||
    ws?.readyState!==WebSocket.OPEN||ws.displayedQuestion===questionId)return;
 ws.displayedQuestion=questionId;
 ws.send(JSON.stringify({type:'question-displayed',questionId}));
}
let lastTvMarkup;
let lastTvReduced;
let lastTvRoot;

const CARTOUCHEUR_PAGE_SIZE=8;
let cartoucheurBank='standard',cartoucheurPage=0;
let cartoucheurAssets=[],cartoucheurEdit=false,cartoucheurLocal=false,cartoucheurToken='';
const cartoucheurBuiltins={sound:[['applause','Applaudissements'],['suspense','Suspense'],['celebration','Célébration'],['vinyl','Vinyle'],['arrival','Entrée'],['streak','Série'],['tie','Égalité'],['final','Final']],visual:[['spotlight','Projecteur'],['opening','Ouverture'],['reveal','Révélation'],['suspense','Suspense'],['celebration','Célébration']]};
function cartoucheurPairingMarkup(){return `<main class="cartoucheur-shell cartoucheur-pair-shell"><header class="cartoucheur-head"><div class="cartoucheur-brand"><span class="cartoucheur-mark">DP</span><div><small>DÉCLIC PARTY · LE GRAND SOIR</small><h1>Cartoucheur</h1></div></div></header><section class="cartoucheur-pair-card"><p class="cartoucheur-eyebrow">COMMANDE SUR TABLETTE</p><h2>Associer cette tablette</h2><p>Recopiez le code unique affiché dans la régie. L’adresse de cette page peut rester dans vos favoris.</p><label>Code cartoucheur<input id="cartoucheur-code" inputmode="text" autocomplete="off" maxlength="19" placeholder="Ex. ABCD2345-KLMNPQRST2"></label><button class="btn primary full" data-action="cartoucheur-connect">Associer la tablette</button><p class="cartoucheur-pair-status" role="status" aria-live="polite"></p></section><div class="cartoucheur-toast" aria-live="polite"></div></main>`;}
function cartoucheurMarkup(){
 if(!cartoucheurLocal&&(!room||!cartoucheurToken))return cartoucheurPairingMarkup();
 const sounds=cartoucheurAssets.filter(x=>x.kind==='sound'),visuals=cartoucheurAssets.filter(x=>x.kind==='visual');
 const assetButton=(asset,kind)=>`<button class="cartoucheur-button cartoucheur-custom" data-action="cartoucheur-fire" data-kind="${kind}" data-id="${esc(asset.id)}" title="${esc(asset.name)}">${kind==='visual'&&asset.url?`<img src="${esc(asset.url)}" alt="">`:''}<span>${esc(asset.name)}</span>${cartoucheurEdit?`<i data-action="cartoucheur-remove" data-value="${esc(asset.id)}" aria-label="Supprimer">×</i>`:''}</button>`;
 const soundsInBank=cartoucheurBank==='standard'?cartoucheurBuiltins.sound:Object.entries(CARTOUCHEUR_SAMPLES)
  .filter(([,sample])=>(sample[2]||'kenney')===cartoucheurBank).map(([cue,[label]])=>[cue,label]);
 const pageCount=Math.ceil(soundsInBank.length/CARTOUCHEUR_PAGE_SIZE);
 const pageStart=cartoucheurPage*CARTOUCHEUR_PAGE_SIZE;
 const bankPage=soundsInBank.slice(pageStart,pageStart+CARTOUCHEUR_PAGE_SIZE);
 const bankNav=pageCount>1?`<nav class="cartoucheur-pages" aria-label="Pages de la banque sonore">
  <button class="cartoucheur-tool" data-action="cartoucheur-page" data-value="-1" aria-label="Page précédente" ${cartoucheurPage===0?'disabled':''}>‹</button>
  <span aria-live="polite">${cartoucheurPage+1} / ${pageCount}</span>
  <button class="cartoucheur-tool" data-action="cartoucheur-page" data-value="1" aria-label="Page suivante" ${cartoucheurPage+1>=pageCount?'disabled':''}>›</button>
 </nav>`:'';
 const built=kind=>(kind==='sound'?bankPage:cartoucheurBuiltins.visual).map(([value,label])=>`<button class="cartoucheur-button" data-action="cartoucheur-fire" data-kind="${kind}" data-value="${value}"><span class="cartoucheur-icon">${kind==='sound'?'♪':'✦'}</span><span>${label}</span></button>`).join('');
 return `<main class="cartoucheur-shell">
  <header class="cartoucheur-head"><div class="cartoucheur-brand"><span class="cartoucheur-mark">DP</span><div><small>DÉCLIC PARTY · LE GRAND SOIR</small><h1>Cartoucheur</h1></div></div><div class="cartoucheur-tools"><span class="cartoucheur-status">${cartoucheurLocal?'Ordinateur de régie':connected?'Connecté à la soirée':'Connexion…'}</span><button class="cartoucheur-tool" data-action="cartoucheur-edit" aria-pressed="${cartoucheurEdit}">${cartoucheurEdit?'Terminer':'Modifier'}</button><button class="cartoucheur-tool" data-action="cartoucheur-fullscreen">⛶</button></div></header>
  <div class="cartoucheur-layout">
   <section class="cartoucheur-section sound"><div class="cartoucheur-section-head"><div><small>01 · À ENTENDRE</small><h2>Effets sonores</h2></div><select class="cartoucheur-bank" aria-label="Banque sonore">
    ${Object.entries(CARTOUCHEUR_BANKS).map(([id,label])=>`<option value="${id}"${cartoucheurBank===id?' selected':''}>${label}</option>`).join('')}
   </select><label class="cartoucheur-add">＋ Ajouter un son<input type="file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" data-cart-upload="sound"></label></div><div class="cartoucheur-grid">${built('sound')}${sounds.map(a=>assetButton(a,'sound')).join('')}</div><footer class="cartoucheur-note"><span>Le son suit la sortie choisie dans la régie.</span>${bankNav}</footer></section>
   <div class="cartoucheur-divider"></div>
   <section class="cartoucheur-section visual"><div class="cartoucheur-section-head"><div><small>02 · À VOIR</small><h2>Effets visuels</h2></div><label class="cartoucheur-add">＋ Ajouter un visuel<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-cart-upload="visual"></label></div><div class="cartoucheur-grid">${built('visual')}${visuals.map(a=>assetButton(a,'visual')).join('')}</div><p class="cartoucheur-note">Les visuels apparaissent sur l’écran TV.</p></section>
  </div><div class="cartoucheur-toast" aria-live="polite"></div></main>`;
}
function replaceChanged(root,markup,key){if(root._lastStableKey===key&&root._lastStableMarkup===markup&&root.firstElementChild===root._lastStableChild)return;root.innerHTML=markup;root._lastStableKey=key;root._lastStableMarkup=markup;root._lastStableChild=root.firstElementChild;}
function renderCartoucheur(root){replaceChanged(root,cartoucheurMarkup(),'cartoucheur');}
let cartoucheurToastTimer;
function cartoucheurToast(message){
 const node=$('.cartoucheur-toast');
 if(!node)return;
 clearTimeout(cartoucheurToastTimer);
 node.textContent=message;
 node.classList.add('visible');
 cartoucheurToastTimer=setTimeout(()=>node.classList.remove('visible'),2200);
}
function cartoucheurHeaders(token){return {'Authorization':'Bearer '+token};}
function resetCartoucheurPairing(message){
 connected=false;
 cartoucheurToken='';
 cartoucheurAssets=[];
 room=null;
 auth=null;
 try{sessionStorage.removeItem('declic.cartoucheur');}catch{}
 render();
 const status=$('.cartoucheur-pair-status');
 if(status)status.textContent=message;
}
async function connectCartoucheurWithCode(){
 const codeInput=$('#cartoucheur-code'),status=$('.cartoucheur-pair-status');
 const codeValue=(codeInput?.value||'').trim().toUpperCase().replace(/[\s-]/g,'');
 if(!/^[A-Z2-9]{18}$/.test(codeValue)){if(status)status.textContent='Saisissez le code cartoucheur complet affiché dans la régie.';return;}
 const button=$('[data-action="cartoucheur-connect"]');if(button)button.disabled=true;
 try{
  const response=await fetch('/api/cartoucheur/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:codeValue})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Association impossible.');
  room=data.room;cartoucheurToken=data.token;auth={type:'cartoucheur',token:cartoucheurToken};
  try{sessionStorage.setItem('declic.cartoucheur',JSON.stringify({room,token:cartoucheurToken}));}catch{}
  render();connect();
 }catch(error){if(status)status.textContent=error.message||'Association impossible.';if(button)button.disabled=false;}
}
async function cartoucheurLoadAssets(){
 try{const suffix=cartoucheurLocal?'':'?room='+encodeURIComponent(room),token=cartoucheurLocal?hostCredential():cartoucheurToken;
  const response=await fetch('/api/cartoucheur/assets'+suffix,{headers:cartoucheurHeaders(token),cache:'no-store'}),data=await response.json();
  if(!response.ok)throw Error(data.error||'Chargement impossible.');cartoucheurAssets=data.assets||[];if(role==='cartoucheur')render();
 }catch(error){cartoucheurToast(error.message||'Impossible de charger les fichiers.');}
}
function cartoucheurFire(kind,value,id){
 if(cartoucheurLocal){if(kind==='sound'){const asset=id?cartoucheurAssets.find(x=>x.id===id):null;channel.postMessage({type:'cartoucheur-local-fire',kind,cue:id?undefined:value,assetId:id||undefined,url:asset?.url});}else if(id){const a=cartoucheurAssets.find(x=>x.id===id);channel.postMessage({type:'cartoucheur-visual',name:a?.name||'Visuel',url:a?.url});}else channel.postMessage({type:'spectacle',effect:value,visualOnly:true});}
 else {if(connected&&ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'cartoucheur-fire',kind,...(id?{assetId:id}:kind==='sound'?{cue:value}:{effect:value})}));else cartoucheurToast('La liaison avec la régie n’est pas disponible.');}
}
async function cartoucheurUpload(file,kind){
 if(!file)return;if(file.size>10*1024*1024){cartoucheurToast('Fichier limité à 10 Mo.');return;}
 const token=cartoucheurLocal?hostCredential():cartoucheurToken,suffix='?kind='+kind+'&name='+encodeURIComponent(file.name)+(cartoucheurLocal?'':'&room='+encodeURIComponent(room));
 try{const response=await fetch('/api/cartoucheur/assets'+suffix,{method:'POST',headers:{...cartoucheurHeaders(token),'Content-Type':file.type},body:file}),data=await response.json();
  if(!response.ok)throw Error(data.error||'Envoi impossible.');cartoucheurAssets.push(data.asset);if(role==='cartoucheur')render();cartoucheurToast('Fichier ajouté.');
 }catch(error){cartoucheurToast(error.message||'Envoi impossible.');}
}
async function cartoucheurDelete(id){
 const token=cartoucheurLocal?hostCredential():cartoucheurToken,suffix=cartoucheurLocal?'':'?room='+encodeURIComponent(room);
 try{const response=await fetch('/api/cartoucheur/assets/'+encodeURIComponent(id)+suffix,{method:'DELETE',headers:cartoucheurHeaders(token)}),data=await response.json();
  if(!response.ok)throw Error(data.error||'Suppression impossible.');cartoucheurAssets=cartoucheurAssets.filter(a=>a.id!==id);render();
 }catch(error){cartoucheurToast(error.message||'Suppression impossible.');}
}
function showCartoucheurVisual(data){if(role!=='tv'||!data.url)return;document.querySelector('.cartoucheur-visual-overlay')?.remove();const wrap=document.createElement('div');wrap.className='cartoucheur-visual-overlay';const img=document.createElement('img');img.src=data.url;img.alt=data.name||'Visuel';wrap.append(img);document.body.append(wrap);setTimeout(()=>wrap.remove(),7000);}
function handleCartoucheurCommand(message){
 if(role!=='host'||!['sound','sound-asset'].includes(message.kind))return;
 const url=message.assetId||message.kind==='sound-asset'?message.url:cartoucheurSampleUrl(message.cue);
 if(tvAudioOwner){
  channel.postMessage(url?{type:'tv-sound-asset',owner:tvAudioOwner,url}:{type:'tv-jingle',owner:tvAudioOwner,cue:message.cue});
  return;
 }
 const playing=url?desk.playAsset(url):desk.unlock().then(()=>{if(!tvAudioOwner){void desk.prepareStageAccents();desk.jingle(message.cue);}});
 void playing.catch(error=>toast(error.message||'Son indisponible : vérifiez la sortie audio.'));
}
async function launchCartoucheur(){
 await desk.unlock();if(!tvAudioOwner)void desk.prepareStageAccents();const popup=window.open('about:blank','declic-cartoucheur','popup,width=1200,height=760');if(!popup){toast('Autorisez l’ouverture de la fenêtre cartoucheur dans votre navigateur.');return;}
 if(role==='host'&&room&&auth?.type==='host'){try{const paired=await hostRequest('/api/cartoucheur/pair','POST',{room,roomToken:auth.token});const target=new URL('/cartoucheur',location.origin);target.hash=new URLSearchParams({room,token:paired.token}).toString();popup.location=target.href;const address=new URL('/cartoucheur',location.origin).href;const displayCode=paired.code.slice(0,8)+'-'+paired.code.slice(8);modal(`<div class="top"><h2>Cartoucheur prêt</h2><button class="iconbtn" data-action="close-modal" aria-label="Fermer">×</button></div><p>Sur la tablette, ouvrez cette adresse et ajoutez-la aux favoris :</p><div class="cartoucheur-address-row"><input id="cartoucheur-address" aria-label="Adresse fixe du cartoucheur" readonly value="${esc(address)}"><button class="btn ghost" data-action="cartoucheur-copy-address">Copier l’adresse</button></div><p class="cartoucheur-access-code"><span>Code cartoucheur</span><strong>${esc(displayCode)}</strong></p><p class="help">Saisissez ce code sur la tablette. Il change à chaque soirée. La fenêtre de commande reste ouverte sur cet ordinateur.</p>`);}catch(error){popup.close();toast(error.message||'Impossible d’associer le cartoucheur.');}}
 else{cartoucheurLocal=true;popup.location=new URL('/cartoucheur#local=1',location.origin).href;}
}

let pressedAnswer=null,pendingAnswer=null,answerRenderDeferred=false;
const answerButtons='button[data-action="answer"],button[data-action="bingo-mark"],button[data-action="chain-vote"],button[data-action="ty-answer"]';
addEventListener('pointerdown',e=>{if(role==='player'&&e.target.closest?.(answerButtons))pressedAnswer=currentQ()?.id||'vote';},true);
function releaseAnswerPointer(){pressedAnswer=null;if(answerRenderDeferred){answerRenderDeferred=false;setTimeout(render,0);}}
addEventListener('pointerup',releaseAnswerPointer,true);addEventListener('pointercancel',releaseAnswerPointer,true);
addEventListener('blur',releaseAnswerPointer);
function paintPendingAnswer(root){
 if(!pendingAnswer||pendingAnswer.id!==currentQ()?.id||game?.phase!=='playing')return;
 const options=[...root.querySelectorAll('button[data-action="answer"]')];
 const chosen=options.find(b=>b.dataset.value===pendingAnswer.value);
 const form=pendingAnswer.text?root.querySelector('#answer-form'):null;
 if(!chosen&&!form)return;
 if(chosen){
  for(const b of options){b.disabled=true;if(b!==chosen)b.style.opacity='.32';}
  chosen.setAttribute('aria-pressed','true');
 }
 if(form)for(const button of form.querySelectorAll('button[type="submit"]'))button.disabled=true;
 if(root.querySelector('.pending-answer-status'))return;
 const status=document.createElement('p');status.className='pending-answer-status';status.setAttribute('role','status');status.textContent='Envoi de votre réponse…';(form||chosen.parentElement).before(status);
}
function clearPendingAnswer(){
 pendingAnswer=null;
 $('#app')._lastPhoneMarkup=null;
 render();
}
function beginPendingAnswer(details){
 if(pendingAnswer)return false;
 const pending=pendingAnswer={id:currentQ()?.id,attempts:game.me?.attempts||0,...details};
 paintPendingAnswer($('#app'));
 setTimeout(()=>{
  if(pendingAnswer!==pending)return;
  ws?.requestState?.();
  clearPendingAnswer();
  if(roundWindow()==='open')toast('Réponse non confirmée. Vérifiez avant de réessayer.');
 },2200);
 return true;
}
function needsTyrolien(){return Boolean(game?.tyrolien||game?.mountain);}
function warmTyrolien(){void tyrolienUI.load().catch(()=>{});}
function renderTyrolienLoading(){
 const root=$('#app');
 const failed=tyrolienUI.status==='failed';
 const key=failed?'failed':'loading';
 if(root.dataset.tyrolienLoading===key&&root.firstElementChild?.classList.contains('phone-shell'))return;
 root.dataset.tyrolienLoading=key;
 root.dataset.showRole=role;
 root.innerHTML='<main class="phone-shell"><p role="'+(failed?'alert':'status')+'">'+(failed?'Le Tyrolien n’a pas pu être chargé.':'Préparation du Tyrolien…')+'</p>'+(failed?'<button class="btn primary" data-action="reload-interface">Actualiser</button>':'')+'</main>';
}
function render(){
 eveningPresence();
 if(game?.showPreview?.game==='tyrolien'||localLobbyPreview?.game==='tyrolien'||role==='host'&&view==='setup'&&config.musicGame==='tyrolien')warmTyrolien();
 if(needsTyrolien()&&!tyrolienUI.value){
  renderedWindow=roundWindow();
  renderTyrolienLoading();
  if(tyrolienUI.status!=='failed')void tyrolienUI.load().then(()=>{if(needsTyrolien())render();},()=>{if(needsTyrolien())renderTyrolienLoading();});
  return;
 }
 delete $('#app').dataset.tyrolienLoading;
 if(role==='player'&&pressedAnswer&&pressedAnswer===(currentQ()?.id||'vote')&&roundWindow()==='open'){answerRenderDeferred=true;return;}
 renderedWindow=roundWindow();
 if(role==='host'){
  trackArrivalSound();
  desk.setLobbyAmbience(!tvAudioOwner&&lobbyAmbience&&!ceremony&&!desk.source&&(
   view==='setup'&&gameStatus(game)==='active'&&game.phase==='lobby'||
   view==='studio'&&(game?.phase==='lobby'||game?.phase==='paused'&&!game.mountain&&!game.tyrolien)
  ));
 }
 void syncTeamWake();
 if(view==='setup'&&playlistGroups?.length&&Date.now()-playlistLoadedAt>60000)playlistGroups=null;
 if(view==='setup'&&!playlistGroups)loadPlaylistGroups();
 const a=$('#app');
 if(role==='tv')a.dataset.answersOpen=String(game?.phase==='reveal'||roundWindow()==='open');
 if(role==='cartoucheur'){renderCartoucheur(a);return;}
 if(publicMonitor)a.toggleAttribute('data-monitor-offline',Boolean(room&&!connected));
 a.classList.toggle('no-show-animation',role==='host'||ceremony?!showAnimations:game?.showAnimations===false);
 const reduced=a.classList.contains('no-show-animation');
 const presentation=role==='tv'?tvLobbyPresentation():null;
 if(role==='tv'){
  const waiting=shouldShowWaiting(game,{wheel,ceremony,preview:presentation});
  const wasWaiting=a.hasAttribute('data-grand-soir-waiting');
  a.toggleAttribute('data-grand-soir-waiting',waiting);
  syncTVInvitation(a,tvInvitationMode(game,{room,waiting,preview:presentation,wheel,ceremony}));
  if(waiting){
   a.dataset.waitingQuality=showQuality;
   if(!wasWaiting||!a.querySelector('.grand-soir-waiting')){
    updateShow(a,{role:'host',game:null,reduced:true});
    a.dataset.showRole='tv';
    a.classList.remove('party-interface','show-reduced');
    clearFinale(a);clearBroadcastReward(a);
    lastTvMarkup=undefined;lastTvRoot=null;
    a.innerHTML=waitingMarkup(tvAudioButton());
   }else{
    // Keep animation nodes alive; update the invisible keyboard audio control.
    a.querySelector('[data-action="tv-audio"]')?.setAttribute('aria-pressed',String(tvAudioEnabled&&tvAudioOwner===tvInstanceId));
   }
   return;
  }
  delete a.dataset.waitingQuality;
  if(wasWaiting&&!reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   a.animate([{opacity:.15},{opacity:1}],{duration:480,easing:'ease-out'});
 }
 const onAirGame=presentation&&presentation.stage!=='break'?{...game,phase:game?.phase||'lobby',showPreview:presentation}:game;
 updateShow(a,{role,game:onAirGame,wheel,ceremony,reduced,quality:showQuality,sound:role==='tv'?stageSound:null,now:roundNow()});
 if(role==='tv'&&a.previousElementSibling?.classList.contains('show-backdrop')){
  updateLobbyArrivals(a.previousElementSibling,{
   room,game:wheel||ceremony?null:game,reduced,avatarFor:team=>showAvatars[team.avatar]?.icon
  });
 }
 if(game?.karaoke?.active&&role==='tv'){if(!a.querySelector('[data-karaoke-tv]'))a.innerHTML=karaokeTVMarkup();updateKaraokeTV(a,game.karaoke,roundNow(),esc,stageSound());return;}
 if(game?.karaoke?.active&&role==='player'){replaceChanged(a,karaokePlayerMarkup(game.karaoke,true),'karaoke-player');return;}
 const plan=game?.teamPlan;
 if(plan?.gather&&safeTeamPhases.includes(game.phase)&&role==='player'){
  a.classList.add('party-interface');
  if(!myPlannedTeam()&&choosingWhileGathering&&plan.open&&plan.mode==='free')replaceChanged(a,teamCards(plan,role,teamId,esc),'team-cards');
  else if(!a.querySelector('.team-gather')||a.querySelector('.team-gather').dataset.identity!==gatherIdentity(plan)){
   a.innerHTML=teamGather(plan,role,teamId,esc);
   a.querySelector('.team-gather').dataset.identity=gatherIdentity(plan);
  }
  return;
 }
 if(plan&&(role==='tv'||role==='player')&&(game.phase==='lobby'&&plan.open||game.phase==='finished'&&plan.open)&&!wheel&&!ceremony){
  a.classList.add('party-interface');
  replaceChanged(a,role==='tv'?tvTeamCards(plan):teamCards(plan,role,teamId,esc),'team-cards');
  return;
 }
 if(role==='player'&&plan&&game.phase==='lobby'&&myPlannedTeam()&&!wheel){
  a.classList.add('party-interface');
  replaceChanged(a,teamCards(plan,role,teamId,esc),'team-cards');
  return;
 }
 if(role==='tv'&&plan?.gather&&safeTeamPhases.includes(game.phase)&&!ceremony){
  a.classList.add('party-interface');
  a.innerHTML=tvTeamCards(plan);
  return;
 }
 if(role==='tv'&&ceremony){
   const markup=ceremonyMarkup();
   if(a.ceremonyMarkup!==markup||!a.querySelector('.evening-ceremony')){
    a.innerHTML=markup;
    a.ceremonyMarkup=markup;
    if(ceremonyDisplay!=='ranking'&&playFinale(a,{key:'evening:'+markup,overall:true,reduced})){
     const backdrop=a.previousElementSibling;if(backdrop?.classList.contains('show-backdrop'))triggerStageEvent(backdrop,'plateau','podium',showQuality);
    }
   }
   return;
  }
 a.classList.toggle('party-interface',role!=='host'||view!=='home');
 if($('#catalog-player'))desk?.stop();
 if(role==='host'&&view==='music-hub'){
  if($('#official-music-hub'))return;
  a.innerHTML='<div class="shell"><main id="official-music-hub" class="music-library music-hub">'+musicHubMarkup()+'</main></div>';
  const region=$('#official-music-hub');
  void hostRequest('/api/library').then(summary=>{
   if(!region.isConnected)return;
   const number=new Intl.NumberFormat('fr-FR'),count=value=>number.format(Number(value)||0);
   const values={references:summary.references,local:summary.audioCounts?.local,verified:summary.audioCounts?.verified,missingArtwork:summary.artworkCounts?.missing,years:summary.reviewCounts?.year,duplicates:summary.reviewCounts?.duplicates};
   for(const [key,value]of Object.entries(values)){const stat=region.querySelector('[data-music-stat="'+key+'"]');if(stat)stat.textContent=count(value);}
   const node=region.querySelector('[data-music-hub-summary]');
   node.textContent='Inventaire chargé depuis la bibliothèque locale.';
   void hostRequest('/api/library/karaoke').then(({counts})=>{if(!region.isConnected)return;const target=region.querySelector('[data-music-dashboard]');for(const [label,value] of Object.entries(counts))target.insertAdjacentHTML('beforeend','<button class="music-dashboard-stat" data-action="karaoke-studio"><strong>'+count(value)+'</strong><span>'+esc(label)+'</span></button>');}).catch(()=>{});
   if(summary.resourcesEnabled)void Promise.all([hostRequest('/api/library/music-resources'),import('./music-resources.js')]).then(([{issues},{musicResourceIssues}])=>{
    if(!region.isConnected)return;
    const dashboard=region.querySelector('[data-music-dashboard]');
    dashboard.insertAdjacentHTML('beforeend',Object.entries(musicResourceIssues).map(([key,label])=>{
     const list=issues[key],affected=list.reduce((sum,row)=>sum+(row.affected||0),0);
     return '<button type="button" class="music-dashboard-stat" data-action="music-section" data-value="resources:'+key+'"><strong>'+count(list.length)+'</strong><span>'+esc(label)+(affected?' · '+count(affected)+' chansons concernées':'')+'</span></button>';
    }).join(''));
   },error=>{if(region.isConnected)node.textContent=error.message;});
  },error=>{if(region.isConnected)region.querySelector('[data-music-hub-summary]').textContent=error.message;});
  return;
 }
 if(role==='host'&&['music-games','music-automation'].includes(view)){
  if($('#official-music-workspace'))return;
  a.innerHTML='<div class="shell"><main id="official-music-workspace" class="music-library music-hub">'+musicWorkspaceMarkup(view==='music-games'?'games':'automation')+'</main></div>';
  return;
 }
 if(role==='host'&&view==='work-posters'){
  if($('#official-work-posters'))return;
  a.innerHTML='<div class="shell"><main id="official-work-posters"></main></div>';
  const region=$('#official-work-posters'),options={backToHub:['music-hub','music-library'].includes(musicToolReturn)};
  loadTool(region,()=>import('./work-posters-editor.js'),module=>module.openWorkPosters(region,hostRequest,options));return;
 }
 if(role==='host'&&view==='karaoke-studio'){
  if($('#official-karaoke-studio'))return;
  a.innerHTML='<div class="shell"><main id="official-karaoke-studio"></main></div>';
  const region=$('#official-karaoke-studio'),initial=karaokeStudioInitial;karaokeStudioInitial=null;
  loadTool(region,()=>import('./karaoke-editor.js'),module=>module.openKaraokeStudio(region,hostRequest,initial));return;
 }
 if(role==='host'&&view==='music-studio'){
  if($('#official-music-studio'))return;
  a.innerHTML='<div class="shell"><main id="official-music-studio"></main></div>';
  const region=$('#official-music-studio'),options={backToHub:musicToolReturn==='music-hub',backToLibrary:musicToolReturn==='music-library'};
  loadTool(region,()=>import('./music-studio.js'),module=>module.openMusicStudio(region,hostRequest,esc,options));
  return;
 }
 if(view==='music-library'){
  if($('#official-music-library'))return;
  a.innerHTML=`<div class="shell"><main id="official-music-library"></main></div>`;
  const region=$('#official-music-library');
  region.addEventListener('legacy-music',()=>{catalogReturn='music-library';libraryLaunch={playlist:'mix'};view='catalog';render();});
  region.addEventListener('music-analysis',()=>{musicToolReturn='music-library';libraryLaunch={playlist:'mix'};view='music-studio';render();});
  region.addEventListener('music-posters',()=>{musicToolReturn='music-library';libraryLaunch={playlist:'mix'};view='work-posters';render();});
  region.addEventListener('music-workspace',event=>{view=event.detail?.workspace==='games'?'music-games':'music-automation';render();});
  region.addEventListener('play-library-selection',event=>void prepareLibrarySelection(event.detail));
  const options={
   ...libraryLaunch,returnView:viewBeforeLibrary,favorites:()=>favoritePlaylists,
   favorite:togglePlaylistFavorite,isSelected:id=>selectedPlaylists.includes(id),
   select:(id,checked)=>{selectedPlaylists=checked?[...new Set([...selectedPlaylists,id])]:selectedPlaylists.filter(value=>value!==id);savePlaylistSelection();},
   invalidate:()=>{playlistGroups=null;vinylPreparation=undefined;blindPreparation=undefined;battlePreparation=undefined;cinemaPreparation=undefined;},match:matchSpecialTrack,checkPreview,cardGames:musicCardCompatibility
  };
  loadTool(region,()=>import('./music-library.js'),module=>module.openMusicLibrary(region,hostRequest,esc,options));
  return;
 }
 const form=$('#answer-form');if(form&&currentQ()&&(!game.mountain||form.dataset.question===currentQ().id))replyDraft[form.dataset.question||currentQ().id]={...replyDraft[form.dataset.question||currentQ().id],...Object.fromEntries(new FormData(form))};
 if(wheel&&((role!=='host'&&view!=='join')||view==='setup')){
  if(role==='host')renderDesk(a,setupScreen());
  else a.innerHTML=role==='tv'?`<main class="tv-choice">${rouletteMarkup()}${game?.phase==='lobby'?tvInvitation():''}</main>`:rouletteMarkup();
  animateWheel(a);
  return;
 }
 if(role==='host'&&view==='home'){a.innerHTML=home();return;}
 if(game?.tyrolien&&(role!=='host'||view==='studio')&&!presentation){
  const form=$('#ty-start-form');
  if(form)tyrolienDraft={...tyrolienDraft,...Object.fromEntries(new FormData(form)),bonuses:form.elements.bonuses.checked};
  const markup=tyrolienUI.value.tyrolienScreen(game.tyrolien,role,esc,invitationMarkup(),room,tyrolienDraft,game.teamPlan,role==='host'?teamAdmin()+previousTeamGames():'')+eveningRanking()+(role==='host'?'<div class="row"><button class="btn ghost" data-action="evening-salon">Retour au salon</button></div>'+(game.phase==='finished'?nextGameActions():''):'');
  if(role==='host')renderDesk(a,markup);else replaceChanged(a,markup,'tyrolien-legacy');
  return;
 }
 if(role==='tv'){
  const previousMap=a.querySelector('.ty-live-map');
  const alpineScoresOpen=a.querySelector('.ty-live-individual')?.open;
  const finalDetails=a.querySelector('.game-ceremony-scores');
  const finalScoresOpen=finalDetails?.open;
  const eveningScoresOpen=finalDetails?.querySelector('details')?.open;
  const previousTimeline=new Map([...a.querySelectorAll('[data-tv-timeline-card]')].map(node=>[
   node.dataset.tvTimelineCard,node.getBoundingClientRect()
  ]));
  const previousRanks=new Map([...a.querySelectorAll('[data-score-id]')].map(node=>[node.dataset.scoreId,node.getBoundingClientRect()]));
  const markup=tvScreen();
  if(markup===lastTvMarkup&&reduced===lastTvReduced&&a.firstElementChild===lastTvRoot){
   updateTVRound(a,game,roundNow());
   return;
  }
  lastTvMarkup=markup;
  lastTvReduced=reduced;
  const retained=previousMap&&patchAlpineMarkup(a,markup,previousMap);
  if(!retained)a.innerHTML=markup;
  lastTvRoot=a.firstElementChild;
  const nextFinalDetails=a.querySelector('.game-ceremony-scores');
  if(finalScoresOpen&&nextFinalDetails&&finalDetails.dataset.game===nextFinalDetails.dataset.game){
   nextFinalDetails.open=true;
   const ranking=nextFinalDetails.querySelector('details');
   if(ranking)ranking.open=Boolean(eveningScoresOpen);
  }
  updateTVRound(a,game,roundNow());
  if(alpineScoresOpen){const panel=a.querySelector('.ty-live-individual');if(panel)panel.open=true;}
  playTVEntrance(a,game,presentation,reduced);
  if(game?.phase==='finished'&&!game.mountain)playFinale(a,{key:'game:'+JSON.stringify([game.gameId,game.musicGame,game.index]),interrupted:game.finishReason==='interrupted',reduced});
  else clearFinale(a);
  if(!reduced)playTVVerdict(a,game,previousTimeline);
  if(!reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const node of a.querySelectorAll('[data-score-id]')){
    const previous=previousRanks.get(node.dataset.scoreId);
    const current=node.getBoundingClientRect();
    if(previous&&(previous.x!==current.x||previous.y!==current.y))node.animate(
     [{transform:`translate(${previous.x-current.x}px,${previous.y-current.y}px)`},{transform:'none'}],
     {duration:650,easing:'cubic-bezier(.16,1,.3,1)'});
   }
  }
  return;
 }
 if(view==='join'){a.innerHTML=joinScreen();return;}
 if(role==='player'&&view!=='history'){
  const previousDetails=new Map([...a.querySelectorAll('[data-personal-detail]')].map(node=>[node.dataset.personalDetail,node.open]));
   const markup=personalPhoneScreen().replace(/<section class="stage(?: [^"]*)?">/,stage=>phoneRoundBanner()+stage)
   .replace('</main>',karaokePlayerMarkup(game?.karaoke)+hostPlayerCommands()+'</main>');
  if(a._lastPhoneMarkup===markup&&a.firstElementChild?.classList.contains('phone-shell'))return;
  const roundKey=JSON.stringify([game?.gameId,game?.index,currentQ()?.id]);
  const input=a.querySelector('#answer-form input:focus');
  const writing=input&&a.phoneRoundKey===roundKey?{
   name:input.name,start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection
  }:null;
  const previous=a.querySelector('[data-ty-reaction-key]');
  const scroll=a.phoneRoundKey===roundKey?{x:window.scrollX,y:window.scrollY}:null;
  a.innerHTML=markup;
  a._lastPhoneMarkup=markup;
  for(const node of a.querySelectorAll('[data-personal-detail]'))if(previousDetails.has(node.dataset.personalDetail))node.open=previousDetails.get(node.dataset.personalDetail);
  a.phoneRoundKey=roundKey;
  paintPendingAnswer(a);
  // Bingo publishes a draw ID while answers are open and the song ID at the verdict.
  const announcementKey=game?.settings?.bingo?JSON.stringify([game.gameId,game.index]):roundKey;
  announcePhoneRound(a,announcementKey);
  const next=a.querySelector('[data-ty-reaction-key]');
  if(previous&&next&&previous.dataset.tyReactionKey===next.dataset.tyReactionKey&&previous.dataset.animate===next.dataset.animate)next.replaceWith(previous);
  if(scroll)window.scrollTo(scroll.x,scroll.y);
  if(writing){
   const replacement=[...a.querySelectorAll('#answer-form input')].find(field=>field.name===writing.name&&!field.disabled);
   if(replacement){
    replacement.focus({preventScroll:true});
    if(writing.start!==null)replacement.setSelectionRange(writing.start,writing.end,writing.direction);
   }
  }
  return;
 }
 const openRegieDetails=['.regie-extra','.show-regie-stats','.regie-exit','.regie-round-details']
  .filter(selector=>a.querySelector(selector)?.open);
 const focusedSetupButton=a.querySelector('.game-setup button[data-action]:focus-visible');
 const priorSetupStep=a.querySelector('.game-setup')?.dataset.step;
 const focusedSetupHeading=a.querySelector('[data-setup-heading]:focus');
 if(role==='host'&&['salon','setup','studio','history'].includes(view)){
  let markup=view==='salon'?eveningSalon():view==='setup'?setupScreen():view==='history'?historyScreen():game?.hostPlayer?hostPlayerStudio():studio();
  if(view==='studio'&&game?.mode==='phone'&&game.karaoke){const panel=karaokeHostMarkup(game.karaoke,game.phase);if(game.karaoke.active)markup='<main class="studio regie-studio">'+panel+'</main>';else if(markup.includes('class="control regie-controls"'))markup=markup.replace('<section class="control regie-controls">','<section class="control regie-controls">'+panel);else markup=markup.replace(/<main[^>]*>/,m=>m+panel);}
  renderDesk(a,markup);
 }else{
  a.innerHTML=`<div class="shell">${header()}${view==='catalog'?catalogScreen():view==='history'?historyScreen():view==='library'?library():view==='help'?help():view==='settings'?settingsScreen():studio()}${footer()}</div>`;
 }
 for(const selector of openRegieDetails){const details=a.querySelector(selector);if(details)details.open=true;}
 const setupHeading=$('[data-setup-heading]');
 const setupStepChanged=priorSetupStep!==setupHeading?.closest('.game-setup').dataset.step;
 if(view==='setup'&&focusedSetupHeading){
  setupHeading?.focus({preventScroll:!setupStepChanged});
 }else if(view==='setup'&&focusedSetupButton&&setupStepChanged){
  setupHeading?.focus();
 }else if(view==='setup'&&focusedSetupButton){
  const {action,value,kind,key}=focusedSetupButton.dataset;
  const wasChip=focusedSetupButton.classList.contains('playlist-chip');
  const replacement=Array.from(a.querySelectorAll('.game-setup button[data-action]')).find(button=>
   button.dataset.action===action&&button.dataset.value===value&&button.dataset.kind===kind&&button.dataset.key===key
   &&button.classList.contains('playlist-chip')===wasChip);
  const fallback=wasChip||action==='playlist-clear' ? $('#setup-playlist-search') : null;
  (replacement||fallback)?.focus({preventScroll:!!replacement});
 }
 if(view==='studio')void prepareImage();
}
function library(){return `<main class="library"><div class="row"><div><span class="eyebrow">LA BOÎTE À IDÉES</span><h1>Vos questions. Votre ambiance.</h1><p class="help">Préparez vos extraits et vos indices. Les fichiers restent dans ce navigateur.</p></div><button class="btn primary right" data-action="new-question">＋ Nouvelle question</button></div><div class="row"><button class="btn ghost" data-action="export">Exporter les questions JSON</button><label class="btn ghost">Importer un JSON<input type="file" id="import-json" accept="application/json" hidden></label></div><div class="cards">${custom.filter(q=>q.universe==='music').map(q=>`<article class="qcard"><span class="badge">MUSIQUE · ${q.kind==='lyrics'?'PAROLES':q.kind==='audio'?'EXTRAIT':q.kind==='image'?'IMAGE':'QUESTION'}</span><div class="emoji" style="margin-top:16px">${q.kind==='audio'?'🎧':q.kind==='image'?'🖼️':'💡'}</div><h3>${esc(q.prompt)}</h3><p>Réponse : <strong>${esc(q.answer)}</strong><br>${q.duration} secondes · ${q.points} points</p><div class="row" style="margin-top:16px"><button class="textbtn" data-action="edit-question" data-value="${esc(q.id)}">Modifier</button><button class="textbtn right" data-action="delete-question" data-value="${esc(q.id)}">Retirer</button></div></article>`).join('')||'<div class="empty wide">La piste est à vous !<br>Ajoutez une première question pour créer votre blind test.</div>'}</div><div class="callout">Les réponses écrites acceptent les accents et la ponctuation indifféremment. Ajoutez des réponses alternatives dans l’éditeur. L’export JSON contient les questions, pas les fichiers audio ou images.</div></main>`;}
function help(){return `<main class="help-page"><span class="eyebrow">LA RECETTE D’UNE BONNE SOIRÉE</span><h1>Moins de réglages. Plus de jeu.</h1><div class="cards"><article class="qcard"><div class="emoji">🎛️</div><h3>1. Préparez</h3><p>Choisissez un jeu musical, un effet et votre sélection. Testez les questions de découverte ou importez vos extraits.</p></article><article class="qcard"><div class="emoji">⚡</div><h3>2. Faites buzzer</h3><p>En USB, l’animateur lance l’extrait. La première touche coupe le son. Bonne réponse : des points ! Mauvaise réponse : l’équipe est bloquée pour cette question et le son reprend.</p></article><article class="qcard"><div class="emoji">🏆</div><h3>3. Célébrez</h3><p>Révélez la réponse, affichez le classement et passez à la suite. La partie se termine par le podium.</p></article></div><div class="qcard" style="margin-top:20px"><h3>Le PC + la TV</h3><p>Cliquez sur « Écran public ». Déplacez cette fenêtre sur la TV et mettez-la en plein écran. Gardez les commandes sur le PC. Le son sort uniquement du PC animateur.</p><h3 style="margin-top:25px">Les buzzers USB</h3><p>Cette ébauche accepte les buzzers qui envoient une touche de clavier. Configurez une touche différente par équipe dans le studio. Les modèles qui se présentent uniquement comme des manettes nécessiteront une prise en charge supplémentaire. Le navigateur doit avoir le focus.</p><h3 style="margin-top:25px">Les téléphones</h3><p>Créez une partie en mode téléphones et partagez le lien ou le code. Choisissez « Buzzer · réponse orale » pour laisser l’animateur valider, ou QCM / écrit pour une correction automatique. La correction est automatique : titre et artiste sont indépendants. La rapidité et les séries peuvent ajouter chacune jusqu’à 50 points. Cinq essais maximum par manche écrite ; une seule réponse en QCM. Les points sont affichés à la révélation. Internet est nécessaire pour ce premier mode connecté.</p><h3 style="margin-top:25px">Vos fichiers et les effets</h3><p>Importez un MP3, WAV ou autre audio compatible avec votre navigateur, ou une image. Les effets accéléré, ralenti, écureuil et envers agissent sur l’audio. L’effet écureuil augmente la vitesse et la hauteur ensemble. L’image mystère révèle progressivement les détails. Pour compléter des paroles, choisissez le défi Paroles dans Mes questions, ajoutez votre extrait chanté et indiquez la coupure en secondes. La lecture originale s’arrête automatiquement au point choisi. Saisissez une phrase avec ___ et les mots attendus. Une démonstration instrumentale est disponible dans Découverte. Les paroles ne sont pas récupérées automatiquement.</p><h3 style="margin-top:25px">Écoute progressive</h3><p>Dans le studio, choisissez Écoute progressive. L’animateur propose 1, 2, 5 puis 10 secondes du même extrait. Les points de réponse passent à 100 %, 80 %, 60 %, puis 40 %. Le bonus de rapidité est désactivé pour ces questions. Chaque palier permet de retenter une réponse ; les points déjà gagnés restent acquis. Les autres types de questions conservent leurs règles normales.</p><h3 style="margin-top:25px">Ce qui arrive plus tard</h3><p>Le catalogue Deezer est connecté : recherche de titres et de playlists, thèmes à mélanger et extraits de 30 secondes maximum. Le QR code, les bandes-annonces vidéo, le réseau local sans Internet et les buzzers de type manette restent à venir.</p><p style="margin-top:20px">Utilisez des contenus que vous êtes autorisé à diffuser. Les parties connectées expirent après 24 heures. Les questions personnelles et les médias restent sur le PC ; seul le texte utile au jeu est partagé dans la partie.</p></div></main>`;}
function questionNumber(){
 return game?.mountain?String(game.mountain.round||1):`${game.index+1} / ${game.total||game.questions?.length||0}`;
}
function currentQ(){return game?.question||game?.questions?.[game.index];}
function sorted(){return [...(game?.teams||[])].sort((a,b)=>Number(!!a.eliminated)-Number(!!b.eliminated)||b.score-a.score);}
function timerMarkup(){return '<div class="timer"><span data-time>—</span><div class="timer-track"><div class="timer-fill" data-progress></div></div></div>';}
const bingoNames=['','Bingo','Double Bingo','Triple Bingo','Carton plein'];
const participantNames=ids=>ids.map(id=>esc(game.teams.find(t=>t.id===id)?.name)).join(' · ');
function bingoGrandWinner(){
 const winners=bingoGrandWinners(game.teams,game.bingoFinishRows?game.bingoMilestones.filter(goal=>goal.rows===game.bingoFinishRows):game.bingoMilestones);
 if(!winners.length)return '';
 return `<div class="show-bingo-winners"><span class="eyebrow">${game.bingoFinishRows===1?'Victoire au premier Bingo':winners.length===1?'Grand gagnant':'Grands gagnants ex æquo'}</span>
 <div class="show-bingo-cast">${winners.map(team=>`<div>${avatarBadge(team)||'<span class="show-avatar">🏆</span>'}<strong>${esc(team.name)}</strong><small>${team.score} pts</small></div>`).join('')}</div></div>`;
}
function bingoAwards(){
 return (game.bingoMilestones||[]).map(goal=>`<p><strong>${bingoNames[goal.rows]}</strong> · ${participantNames(goal.winners)}</p>`).join('');
}
function bingoTVGrid(spotlight){
 const {size,cell,lines}=spotlight;
 const order=new Map(lines.flat().map((index,step)=>[index,step%size]));
 return `<div class="bingo-tv-grid" style="--bingo-size:${size}" data-bingo-paths="${esc(JSON.stringify(lines))}" aria-hidden="true">${Array.from({length:size*size},(_,index)=>
  `<span ${index===cell?'data-bingo-last':''} ${order.has(index)?`data-bingo-line="${order.get(index)}"`:''}>${order.has(index)?'✓':''}</span>`
 ).join('')}</div>`;
}
function bingoAnnouncement(){
 const progress=game.bingoProgressions||[];
 if(!progress.length)return '';
 const full=game.bingoMilestones?.find(m=>m.rows===4&&m.index===game.index);
 const highest=full?4:Math.min(3,Math.max(...progress.map(p=>p.count)));
 const ids=full?full.winners:progress.filter(p=>Math.min(3,p.count)===highest&&p.previous<3).map(p=>p.id);
 if(!ids.length)return '';
 const official=game.bingoMilestones?.find(m=>m.rows===highest&&m.index===game.index)?.winners||[];
 const featured=role==='tv'?progress.filter(row=>ids.includes(row.id)&&row.spotlight).slice(0,2):[];
 return `<div class="bingo-announcement">${featured.length?`<div class="bingo-tv-grids">${featured.map(row=>`<figure class="bingo-tv-console">${bingoTVGrid(row.spotlight)}<figcaption>${participantNames([row.id])}</figcaption></figure>`).join('')}</div>`:''}
 <div data-bingo-award><strong>${bingoNames[highest]} !</strong><p>${participantNames(ids.slice(0,12))}${ids.length>12?` et ${ids.length-12} autres`:''}</p>${official.length?'<small>Victoire officielle</small>':''}</div></div>`;
}
// Consistent musical credits across the different game-specific reveals.
function tvTrackTitle(q){return q.title||q.answer;}
function tvTrackCredit(q){return [q.artist,Number.isInteger(q.year)?q.year:''].filter(Boolean).map(esc).join(' · ');}
function tvTrackHeader(q,label='',classes=''){
 const extra=['screenWork','soundtrack'].includes(q.target)&&q.answer!==q.title?q.answer:'';
 return '<header class="common-tv-track '+classes+'">'+(label?'<span class="eyebrow">'+esc(label)+'</span>':'')+'<h1>'+esc(tvTrackTitle(q))+'</h1><p>'+tvTrackCredit(q)+'</p>'+(extra?'<small>Réponse · '+esc(extra)+'</small>':'')+'</header>';
}
function bingoTVVerdict(q,total){
 const announcement=bingoAnnouncement();
 return `<span class="counter">${game.index+1} / ${total}</span><div class="stage-content bingo-tv-verdict"${announcement?' data-bingo-milestone':''}>
  ${tvTrackHeader(q,'Studio 54 · Le tirage','bingo-verdict-track')}
  ${announcement}
  <div class="bingo-verdict-statistics">${tvQcmCards(q,'reveal')}${roundRecap({includeBingo:false})}${recordingCreditMarkup(q)}</div>
 </div>`;
}
function showRoundAwards(){
 if(role!=='tv'||game.mountain||game.tyrolien||game.timelineMode||game.settings?.timelineMode)return '';
 const awards=(game.history?.at(-1)?.results||[]).filter(row=>row.result.total>0);
 awards.sort((a,b)=>b.result.total-a.result.total);
 if(!awards.length)return '';
 return `<ul class="show-awards" aria-label="Points gagnés">${awards.slice(0,4).map(row=>
  `<li>${avatarBadge(game.teams.find(player=>player.id===row.id))}<span>${esc(row.name)}</span><b>+${row.result.total} pts</b></li>`
 ).join('')}${awards.length>4?`<li>+ ${awards.length-4} autres</li>`:''}</ul>`;
}
function roundRecap({includeBingo=true}={}){
 const round=game.history?.at(-1);
 if(!round||game.mode!=='phone'||game.input==='buzzer')return '';
 const summary=showRoundSummary(round);
 const combos=game.settings?.bingo?game.teams.filter(player=>player.streak>=3):[];
 const counts=[summary.complete+' correctes',summary.wrong+' incorrectes',summary.absent+' sans réponse'];
 if(summary.partial)counts.splice(1,0,summary.partial+' partielles');
 const names=rows=>rows.slice(0,3).map(row=>esc(row.name)).join(' · ')+
  (rows.length>3?' · + '+(rows.length-3):'');
 const distinction=(rows,label)=>rows.length
  ? `<span><b>${label}</b> ${names(rows)} · ${seconds(responseElapsed(rows[0].result))}</span>` : '';
 return `<div class="round-recap show-recap"><p>${counts.join(' · ')}</p>
 ${role==='tv'&&game.timelineMode?'':`<div class="show-round-distinction">${distinction(summary.fastest,'L’Éclair')}${distinction(summary.slowest,'La dernière bonne réponse')}</div>`}
 ${role==='host'&&summary.median!==null?`<p>Temps médian des bonnes réponses · ${seconds(summary.median)}</p>`:''}
 ${game.jokerAwards?`<p>🃏 ${game.jokerAwards} joker(s) débloqué(s)</p>`:''}${combos.length?`<p><strong>Combo</strong> · ${names(combos)}</p>`:''}${includeBingo&&game.settings?.bingo?bingoAnnouncement():''}</div>`;
}
function grandSoirWelcome(){
 return '<div class="stage-content grand-welcome"><span class="eyebrow">DÉCLIC PARTY PRÉSENTE</span><h1>Grand Soir</h1><p>Le plateau ouvre ses portes</p></div>';
}
function tvGamePodium(){
 const timeline=game.timelineMode||game.settings?.timelineMode;
 const ranked=sorted().filter(player=>!player.eliminated).sort(timeline?compareTimeline:(a,b)=>b.score-a.score);
 let rank=0;
 const medals=ranked.flatMap((player,index)=>{
  const previous=ranked[index-1];
  if(!previous||(timeline?compareTimeline(previous,player)!==0:previous.score!==player.score))rank=index+1;
  return rank<=3?[{player,rank}]:[];
 });
 const winners=medals.filter(row=>row.rank===1);
 const rounds=game.historyCount??game.history?.length??0;
 const title=({blind:'Podium du Grand Studio',soundtrack:'Le podium du Ciné Palace',coversQuiz:'Le podium des Reprises',covers:'Le podium de Vinyl Factory',timeline:'Le podium du Chronoscope'})[game.musicGame]||'Les champions du déclic !';
 return `<div class="stage-content game-ceremony-content"><span class="eyebrow">${esc(showVenue(game))}</span><h1>${title}</h1>
 ${winners.length>1?'<p class="game-ceremony-tie">Première place ex æquo</p>':''}
 <div class="podium game-ceremony-podium" data-medal-count="${Math.min(6,medals.length)}">${medals.slice(0,6).map(({player,rank})=>`
  <div data-medal-rank="${rank}"><span class="game-medal-rank" aria-label="Place ${rank}">${rank}</span>
   <strong>${avatarBadge(player)} ${esc(player.name)}</strong><span>${player.score} points</span>
   ${timeline&&Number.isFinite(player.timelineElapsed)?`<small>${seconds(player.timelineElapsed)} · temps cumulé</small>`:''}</div>`).join('')}</div>
 ${medals.length>6?`<p>${medals.length} participants sur le podium, ex æquo compris</p>`:''}
 <p class="game-ceremony-rounds">${rounds} ${rounds===1?'manche terminée':'manches terminées'}</p></div>`;
}
function stage(){if(!game)return grandSoirWelcome();const q=currentQ(),phase=game.phase,total=game.total||game.questions?.length||0;
 if(role==='tv'&&phase==='finished'&&game.finishReason==='interrupted')return `<div class="stage-content game-ceremony-content"><span class="eyebrow">${esc(showVenue(game))}</span><h1>Partie interrompue</h1></div>`;
 if(phase==='finished'&&game.settings?.bingo){
  const stats=game.bingoFinal||roundStatistics(game.history,game.teams);
  const recognition=[...stats].sort((a,b)=>b.correct-a.correct||(a.average??Infinity)-(b.average??Infinity));
  const winner=bingoGrandWinner();
  const speed=stats.filter(t=>t.correct).sort((a,b)=>a.average-b.average);
  return `<div class="stage-content"><span class="eyebrow">${game.historyCount??game.history?.length??0} / ${total} EXTRAITS · BINGO MUSICAL</span><h1>Résultats du Bingo</h1>${winner}${bingoAwards()}
   <h2 class="bingo-recognition-title">Classement reconnaissance musicale</h2><div class="podium">${recognition.slice(0,3).map(t=>`<div><strong>${esc(t.name)}</strong>${t.correct} bonnes réponses</div>`).join('')}</div>
   <p class="help">${speed.length?`Les plus rapides en moyenne · ${speed.slice(0,3).map(t=>`${esc(t.name)} (${seconds(t.average)})`).join(' · ')}`:''}</p></div>`;
 }
 if(game.settings?.survival&&phase!=='paused'&&(q||phase==='finished'))return survivalStage(q,phase,total);
 if(phase==='finished'&&game.settings?.chain){
  const finalists=sorted().filter(t=>!t.eliminated);
  const winners=finalists.filter(t=>t.score===finalists[0]?.score);
  return `<div class="stage-content"><span class="eyebrow">MAILLON FAIBLE</span><h1>🏆 ${winners.map(t=>esc(t.name)).join(' · ')}</h1><p>${finalists[0]?.score||0} points sécurisés</p>${game.chainFinalBank?`<p>Dernier transfert · ${game.teams.filter(player=>game.chainFinalBank[player.id]).map(player=>`${esc(player.name)} +${game.chainFinalBank[player.id]} pts`).join(' · ')}</p>`:''}</div>`;
 }
 if(role==='tv'&&phase==='finished')return tvGamePodium();
 if(phase==='finished')return `<div class="stage-content"><span class="eyebrow">${game.musicGame==='soundtrack'?'Ciné Palace':game.musicGame==='coversQuiz'?'Battle Stage':'LE DERNIER MOT EST POUR VOUS'}</span><h1>${game.musicGame==='blind'?'Podium du Grand Studio':game.musicGame==='soundtrack'?'Le podium du Ciné Palace':game.musicGame==='coversQuiz'?'Le podium des Reprises':'Les champions du déclic !'}</h1>${game.musicGame==='blind'&&sorted().length>1&&sorted()[0].score===sorted()[1].score?'<p>Première place ex æquo</p>':''}<div class="podium">${sorted().slice(0,3).map((t,i)=>`<div><span style="font-size:35px">${['🏆','🥈','🥉'][i]}</span><strong>${avatarBadge(t)} ${esc(t.name)}</strong><span>${t.score} points</span></div>`).join('')}</div><p class="help">${game.mountain?.roundsPlayed??game.historyCount??game.history?.length??total} manches · Classement individuel</p></div>`;
 if(role==='tv'&&phase==='paused'&&!game.mountain){
  return '<div class="stage-content tv-entracte"><span class="eyebrow">GRAND SOIR</span><h1>Entracte</h1><p>La manche reprend au signal de la régie.</p></div>';
 }
 if(role==='tv'&&phase==='lobby'&&!q)return grandSoirWelcome();
 if(role==='tv'&&phase==='lobby'&&q&&game.musicGame){
  const selected=MUSIC_GAMES.find(([id])=>id===game.musicGame);
  if(selected){
   const [id,name,rules]=selected;
   const anchor=game.timelineCards?.[0]||game.settings?.timelineAnchor;
   return `<div class="stage-content tv-intro"><div class="stage-wave" aria-hidden="true">${homeIcon(id)}</div><h1>${name}</h1><p>${esc(gameRuleSummary(id))}</p><p>${esc(gameExample(id))}</p>
   ${anchor?`<p>Morceau de départ · ${esc(anchor.title)} · ${anchor.year}</p>`:''}${ruleDemoMarkup(id)}
   </div>`;
  }
 }
 if(phase==='lobby'&&(game.timelineMode||game.settings?.timelineMode)){
  const anchor=game.timelineCards?.[0]||game.settings?.timelineAnchor;
  return `<div class="stage-content"><h1>Morceau de départ</h1>${timelineList(anchor?[anchor]:[],[])}</div>`;
 }
 if(phase==='lobby')return `<div class="stage-content"><span class="eyebrow">PRÊTS À FAIRE LE DÉCLIC ?</span><div class="stage-wave" aria-hidden="true">${homeIcon('wave')}</div><h1>La soirée commence ici.</h1><p class="help">${game.mode==='phone'?'Scannez le QR code pour rejoindre la soirée.':'Installez vos équipes et testez vos touches !'}</p><p class="mini" style="color:#c4b2dc">${game.teams.length} équipe(s) · ${total} questions</p></div>`;
 if(role==='tv'&&phase==='reveal'&&game.settings?.bingo&&q)return bingoTVVerdict(q,total);
 if(role==='tv'&&phase==='reveal'&&game.settings?.chain&&q)return chainTVVerdict(q);
 if(role==='tv'&&phase==='reveal'&&game.mountain&&q)return `<div class="stage-content alpine-common-verdict">${tvTrackHeader(q,'Le Tyrolien · Manche '+questionNumber())}${tvQcmCards(q,'reveal')}${roundRecap()}${recordingCreditMarkup(q)}</div>`;
 if(role==='tv'&&phase==='reveal'&&game.musicGame==='progressive'&&q)return `<div class="stage-content common-round-verdict">${tvTrackHeader(q,showVenue(game))}${tvQcmCards(q,'reveal')}${roundRecap()}${showRoundAwards()}${recordingCreditMarkup(q)}</div>`;
 if(game.musicGame==='blind'&&q&&(q.title||phase!=='reveal')&&['playing','buzzed','reveal'].includes(phase))return blindStage(q,phase,total);
 if(q?.target==='soundtrack'&&phase==='reveal')return `<div class="stage-content cinema-stage"><span class="eyebrow">Ciné Palace</span>${cinemaReveal(q)}${tvQcmCards(q,phase)}${roundRecap()}</div>`;
 if(q?.target==='soundtrack'&&phase==='playing')return `<div class="stage-content cinema-stage"><span class="eyebrow">Ciné Palace</span><div class="cinema-live-screen"><i class="cinema-projector-glass" aria-hidden="true"></i><h1>${esc(q.prompt)}</h1></div>${timerMarkup()}${tvQcmCards(q,phase)}</div>`;
 if(q?.target==='coversQuiz'&&phase==='reveal')return `<div class="stage-content battle-stage battle-verdict common-verdict"><span class="eyebrow">Battle Stage</span><h1 class="common-track-title">${esc(tvTrackTitle(q))}</h1><p class="common-track-credit">${tvTrackCredit(q)}</p>${battleDuo(q)}${tvQcmCards(q,phase)}${roundRecap()}${recordingCreditMarkup(q)}</div>`;
 if(q?.target==='coversQuiz'&&phase==='playing')return `<div class="stage-content battle-stage"><span class="eyebrow">Battle Stage</span><h1>${esc(q.prompt)}</h1>
 <div class="battle-live-decks">${['Version originale','Reprise'].map((label,index)=>{
  const heard=battleIsOriginal(q)===(index===0);
  return `<div data-heard="${heard}">${battleTurntable()}<strong>${label}</strong><small>${heard?'Extrait diffusé':'À identifier'}</small></div>`;
 }).join('')}</div>${timerMarkup()}${tvQcmCards(q,phase)}</div>`;
 if(q?.target==='coverChoice'&&['ready','playing','reveal'].includes(phase))return vinylStage(q,phase,total);
 if(role==='tv'&&phase==='reveal'&&q&&(game.timelineMode||game.settings?.timelineMode)==='individual')return `<div class="stage-content common-round-verdict">${tvTrackHeader(q,'Chronoscope · Frise individuelle')}${timelineDistribution()}${roundRecap()}${recordingCreditMarkup(q)}</div>`;
 if(role==='tv'&&phase==='reveal'&&q&&(game.timelineMode||game.settings?.timelineMode)==='collective'){
  const verdict=chronoscopeTVVerdict(q);
  if(verdict)return verdict;
 }
 const reveal=phase==='reveal',count=phase==='playing'&&roundNow()<game.startAt?Math.ceil((game.startAt-roundNow())/1000):0;const art=q?.target!=='screenWork'&&q?.artwork&&(q.target==='cover'||q.target!=='coverChoice'&&game.effect==='image'||reveal);
 return `<span class="counter">${game.mountain?'Manche '+questionNumber():game.index+1+' / '+total}</span><div class="stage-content"><span class="eyebrow">${q?.universe==='film'?'CINÉMA MUSICAL':'MUSIQUE'} · ${q?.kind==='lyrics'?'PAROLES À COMPLÉTER':q?.kind==='question'?'QUESTION':CHALLENGES.find(v=>v[0]===q?.target)?.[2]||'LE DÉFI'}</span>${count?`<h1 class="countdown">${count}</h1><p class="help">À vos marques…</p>`:`${reveal?'':`<h1>${esc(game.timelineMode||game.settings?.timelineMode?'Où placer cette chanson sur la frise ?':q?.prompt)}</h1>${q?.target==='artistTitle'?`<div class="artist-cue">${esc(q.artist||q.displayArtist)}</div>`:''}${art?`<img src="${esc(q.artwork)}" alt="Pochette à identifier" ${q.target==='cover'||game.effect==='image'?'data-mystery':''}>`:q?.mediaKey&&q.kind==='image'||q?.imageUrl?'<div data-image></div>':q?.emoji?`<div class="big-emoji" data-mystery>${esc(q.emoji)}</div>`:q?.kind==='audio'?'<div class="record" aria-hidden="true"></div>':''}${phase==='buzzed'?`<div class="buzz-banner">${avatarBadge(game.teams.find(t=>t.id===game.buzz))||'⚡'} ${esc(game.teams.find(t=>t.id===game.buzz)?.name)} a buzzé !</div>`:''}${phase==='paused'?'<div class="pause-banner">Ⅱ En pause · l’animateur garde la main</div>':''}`}${reveal?`<span class="eyebrow">LA RÉPONSE</span><h2>${esc(targets(q)[0]==='answer'&&q.target!=='coverChoice'&&q.target!=='timeline'?q.answer:q.title||q.answer)}${game.timelineMode&&Number.isInteger(q.year)?' · '+q.year:''}</h2>${art?`<img class="reveal-cover" src="${esc(q.artwork)}" alt="Pochette du titre révélé">`:''}${q.target==='screenWork'?workVisual(q)+workCredit(q):q.artist?`<p class="reveal-artist">${esc(q.artist)}</p>`:''}${questionExplanation(q)}${tvQcmCards(q,phase)}${showRoundAwards()}${roundRecap()}${timelineDistribution()}${chronoscopeReveal(q)}${chainTVReveal()}${chainVotePanel()}${recordingCreditMarkup(q)}`:phase==='ready'?'<p class="help">Une nouvelle question vous attend.</p>':''}${listeningMarkup()}${role==='tv'&&phase==='playing'?tvGameProp():''}${(game.timelineMode||game.settings?.timelineMode)==='collective'?timelineList(game.timelineCards,[],reveal&&showAnimations?q?.id:undefined):''}${!reveal&&role==='tv'?tvQcmCards(q,phase):''}${role!=='tv'&&!reveal&&!(game.timelineMode||game.settings?.timelineMode)&&game.input==='qcm'&&game.mode==='phone'&&q?.options?.length?`<div class="options ${q.optionArtwork?'cover-options':''}">${q.options.map((o,i)=>`<div class="option"><span class="letter">${'ABCDE'[i]}</span>${q.optionArtwork?`<img src="${esc(q.optionArtwork[i])}" alt="Pochette ${esc(o)}" width="160" height="160">`:esc(o)}</div>`).join('')}</div>`:''}${timerMarkup()}`}</div>`;
}
const survivalStatuses={safe:'Vie conservée',shield:'Bouclier utilisé',lost:'Une vie perdue',eliminated:'Sortie de l’arène'};
function survivalPlayers(){
 const active=game.teams.filter(player=>!player.eliminated);
 const answers=game.answered||Object.keys(game.answers||{});
 const outcomes=game.phase==='reveal'?game.survivalRound?.outcomes:undefined;
 const answered=outcomes?outcomes.filter(result=>result.answered).length:active.filter(player=>answers.includes(player.id)).length;
 return {active,answers,answered,eligible:outcomes?.length??active.length,outcomes};
}
function tvGameProp(){
 if(game.settings?.bingo){
  const total=game.total||game.questions?.length||BINGO_CARD_SIZE;
  const completed=game.historyCount??game.history?.length??0;
  const lamps=total;
  return `<div class="bingo-live-draw"><span>Tirage ${Math.min(total,game.index+1)} / ${total}</span>
   <div class="bingo-live-lamps" style="--bingo-live-columns:${Math.min(lamps,8)}" aria-hidden="true">${Array.from({length:lamps},(_,index)=>
    `<i data-lamp="${index<completed?'played':index===game.index?'live':'waiting'}"></i>`
   ).join('')}</div></div>`;
 }
 if(game.settings?.chain){
  const {atRisk,secured}=game.audienceRound||{};
  return `<div class="chain-tv-stakes">
   <div data-chain-at-risk><span>À risque</span><strong>${Number.isFinite(atRisk)?atRisk+' pts':'—'}</strong></div>
   <div class="chain-live-links" data-tension="${atRisk>0}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
   <div data-chain-bank><span>Sécurisés sur la manche</span><strong>${Number.isFinite(secured)?secured+' pts':'—'}</strong></div>
  </div>`;
 }
 return '';
}
function survivalLives(player){
 const lives=player.lives??game.settings.survivalLives??3;
 return lives?`<span class="arena-lives" aria-label="${lives} ${lives===1?'vie':'vies'}">${'♥ '.repeat(lives).trim()}</span>`:'<span>Hors course</span>';
}
function arenaTVLives(player){
 const lives=player.eliminated?0:player.lives??game.settings.survivalLives??3;
 const slots=Math.max(lives,game.settings.survivalLives??3);
 return `<span class="arena-lives" aria-label="${lives?lives+(lives===1?' vie':' vies'):'Hors course'}">${Array.from({length:slots},(_,index)=>
  `<i class="arena-life-lamp" data-lit="${index<lives}" aria-hidden="true"></i>`).join('')}</span>`;
}
function survivalOutcomeLabel(outcome){
 if(!outcome)return '';
 const status=outcome.tiebreak?'Éliminé au départage':game.survivalRound?.replay?'Repart avec une vie':survivalStatuses[outcome.status];
 return outcome.answered?status:`Sans réponse · ${status}`;
}
function survivalRoster(players,outcomes,{regie=false,limit=players.length,answers=[]}={}){
 const statuses=new Map((outcomes||[]).map(result=>[result.id,result]));
 return `<ul class="arena-roster">${players.slice(0,limit).map(player=>{
  const outcome=statuses.get(player.id);
  const state=regie&&game.phase==='playing'&&!player.eliminated?(answers.includes(player.id)?'A répondu':'En attente'):
   survivalOutcomeLabel(outcome)||(player.lives===1&&!player.eliminated?'Dernière vie':'');
  return `<li class="${player.eliminated?'arena-out':player.lives===1?'arena-last-life':''}" data-outcome="${outcome?.status||''}">
   <strong>${avatarBadge(player)} ${esc(player.name)}</strong>${role==='tv'?arenaTVLives(player):survivalLives(player)}${role==='tv'&&outcome?.status==='lost'?'<span class="arena-lost-heart" aria-hidden="true">♥</span>':''}${state?`<small>${state}</small>`:''}</li>`;
 }).join('')}</ul>${players.length>limit?`<p>+ ${players.length-limit} autres</p>`:''}`;
}
function survivalRoundTitle(q){
 return q?.target==='screenWork'?q.answer:q?.target==='artist'?q.artist||q.answer:q?.title||q?.answer||'';
}
function survivalStage(q,phase,total){
 const {active,answered,eligible,outcomes}=survivalPlayers();
 const reveal=phase==='reveal',finished=phase==='finished';
 const winner=game.teams.find(player=>player.id===game.survivalWinner);
 const count=phase==='playing'&&Math.max(0,Math.ceil((game.startAt-roundNow())/1000));
 const title=finished?(winner?winner.name:active.length>1?'Plusieurs joueurs encore en lice':'Partie terminée'):
  reveal?survivalRoundTitle(q):count?`Départ dans ${count}`:phase==='lobby'?'Entrez dans l’arène':phase==='ready'?'Prochain extrait':q?.prompt||'À vous de jouer';
 const visible=finished?active:[...active,...game.teams.filter(player=>player.eliminated&&outcomes?.some(result=>result.id===player.id))];
 const duel=role==='tv'&&visible.length===2&&active.length===2&&!finished&&['playing','ready','reveal'].includes(phase);
 const staged=role==='tv'&&reveal;
 const impacted=new Map((outcomes||[]).map(row=>[row.id,row.status]));
 const priority={eliminated:0,lost:1,shield:2};
 const roster=staged?[...visible].sort((a,b)=>(priority[impacted.get(a.id)]??3)-(priority[impacted.get(b.id)]??3)):visible;
 const eliminated=staged?(outcomes||[]).filter(row=>row.status==='eliminated').length:0;
 const lost=staged?(outcomes||[]).filter(row=>row.status==='lost').length:0;
 const label=active.length===1?'joueur en lice':'joueurs en lice';
 return `<div class="stage-content arena-stage${staged?' arena-verdict-tv':''}" data-arena-phase="${phase}" data-arena-duel="${duel}"><span class="eyebrow">${duel?'Duel · Last One Standing':'Last One Standing'}</span>
 ${game.survivalTieBreak&&!finished&&!winner?'<p class="arena-comeback">Mort subite · justesse puis rapidité</p>':''}${winner?`<p class="arena-champion">${avatarBadge(winner)} Dernier survivant</p>`:''}<h1 class="${staged?'common-track-title':''}">${esc(staged?tvTrackTitle(q):title)}</h1>
 ${finished?`<p>${game.historyCount??game.history?.length??0} manches jouées</p>`:`<p class="arena-counter">${active.length} ${label} · Manche ${game.index+1} / ${total}</p>`}
 ${phase==='lobby'?`<p>Deux joueurs minimum. Une erreur ou une absence coûte une vie.</p>`:''}
 ${reveal&&q?`<p class="reveal-artist common-track-credit">${staged?tvTrackCredit(q):esc(q.target==='artist'?q.title:q.artist)}</p>${q.target==='screenWork'?workVisual(q)+workCredit(q):''}`:''}
 ${reveal&&game.survivalRound?.replay?'<p class="arena-comeback">Tous les joueurs encore en lice repartent avec une vie.</p>':''}
 ${staged?`<div class="arena-verdict-impact">${eliminated?`<strong data-impact="eliminated">${eliminated} élimination${eliminated===1?'':'s'}</strong>`:''}${lost?`<strong data-impact="lost">${lost} vie${lost===1?' perdue':'s perdues'}</strong>`:''}</div>`:tvQcmCards(q,phase)}
 ${roster.length?survivalRoster(roster,outcomes,{limit:8}):''}
 ${staged?tvQcmCards(q,phase)+roundRecap()+recordingCreditMarkup(q):''}
 ${phase==='playing'?`${role==='tv'?'':`<p>${answered} / ${eligible} réponses</p>`}${timerMarkup()}`:''}
 </div>`;
}
function survivalPhone(q){
 const phase=game.phase,me=game.teams.find(player=>player.id===teamId);
 const {active,outcomes}=survivalPlayers(),outcome=outcomes?.find(result=>result.id===teamId);
 const r=game.me||{},reveal=phase==='reveal',finished=phase==='finished';
 const now=roundNow(),canAnswer=phase==='playing'&&now>=game.startAt&&now<game.endAt&&!r.attempts;
 const playing=phase==='playing'||phase==='paused';
 const headline=finished?'Votre bilan':reveal?survivalRoundTitle(q):phase==='paused'?'En pause':phase==='playing'?q?.prompt||'À vous de jouer':phase==='ready'?'Prochain extrait':'Entrez dans l’arène';
 const successes=(game.history||[]).filter(round=>round.results?.some(row=>row.id===teamId&&row.result.correct)).length;
 const verdict=outcome?survivalOutcomeLabel(outcome):reveal&&me?.eliminated&&r.attempts?(r.correct?'Bonne réponse hors classement':'Réponse incorrecte'):
  !reveal&&r.attempts?`Réponse enregistrée${r.selectedChoice?' · '+esc(r.selectedChoice):''}.`:'';
 return `<main class="phone-shell arena-phone"><div class="row">${brand()}${phoneScore()}</div>
 <section class="stage"><div class="stage-content arena-stage"><span class="eyebrow">Dernier survivant</span><h1>${esc(headline)}</h1>
 <div class="arena-personal">${me?survivalLives(me):''}<span>${active.length} en lice</span></div>
 ${game.joker?.shield&&!me?.eliminated?'<p>Bouclier actif</p>':''}
 ${me?.eliminated&&playing?'<p>Vous pouvez répondre hors classement.</p>':''}
 ${playing?timerMarkup():''}
 ${canAnswer?`<div class="options">${(q?.options||[]).map(option=>`<button type="button" class="option" data-action="answer" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`:''}
 ${verdict?`<p role="status">${verdict}</p>`:''}${reveal&&r.selectedChoice?`<p>Votre réponse · ${esc(r.selectedChoice)}</p>`:''}
 ${reveal&&q?`<p>${esc(me?.eliminated?survivalRoundTitle(q):q.target==='artist'?q.title:q.artist)}</p>${r.attempts?`<div class="round-points">+${r.total||0} points</div>${scoreBreakdown(r)}`:''}`:''}
 ${finished?`${spectatorPointsLine()}<p>${successes} ${successes===1?'bonne réponse':'bonnes réponses'} · ${me?.score||0} points</p>
 <p>${game.survivalWinner===teamId?'Vous êtes le dernier survivant.':me?.eliminated?'Hors course':active.length>1?'Plusieurs joueurs terminent encore en lice.':'Partie terminée'}</p>`:''}
 </div></section>${!me?.eliminated?jokerPanel():''}${eveningRanking()}
 <details class="control"><summary>Classement</summary>${leaderboard()}</details></main>`;
}
function blindModeLabel(mode,input){
 return mode==='usb'?'Buzzers USB':input==='buzzer'?'Buzzer sur téléphone':input==='text'?'Réponses écrites':'QCM sur téléphone';
}
function blindReveal(q){
 if(q.target==='screenWork')return cinemaReveal(q);
 const round=game.history?.at(-1), wanted=targets(q);
 const found=part=>{
  if(!wanted.includes(part))return '';
  const names=(round?.results||[]).filter(row=>row.result.parts?.includes(part));
  return names.length?`<small>${names.length} · ${names.slice(0,3).map(row=>esc(row.name)).join(', ')}${names.length>3?'…':''}</small>`:'';
 };
 return `<div class="blind-reveal common-tv-track"><div data-expected="${wanted.includes('title')}"><span>${wanted.includes('title')?'Titre attendu':'Titre'}</span><h1>${esc(q.title||q.answer)}</h1>${found('title')}</div>
 <div data-expected="${wanted.includes('artist')}"><span>${wanted.includes('artist')?'Artiste attendu':'Artiste'}</span><strong>${esc(q.artist)}</strong>${Number.isInteger(q.year)?`<small>${q.year}</small>`:''}${found('artist')}</div></div>`;
}
function qcmVerdictCaption(stats){
 return `${stats.votes} vote(s) identifié(s) sur ${stats.total} participant(s) en jeu · ${stats.absent} sans réponse${stats.unknown?' · '+stats.unknown+' choix non conservé(s)':''}`;
}
function tvQcmCards(q,phase=game.phase){
 if(role!=='tv'||game.mode!=='phone'||game.input!=='qcm'||game.settings?.bingo&&!game.settings?.bingoQcm||game.timelineMode||game.settings?.timelineMode||q?.target==='coverChoice'||!q?.options?.length)return '';
 const revealed=phase==='reveal';
 if(!revealed&&!(phase==='playing'&&roundWindow()==='open'))return '';
 const stats=revealed?qcmVerdictForGame(game,q):null;
 if(revealed&&!stats)return '';
 const choices=stats?.choices||q.options.map((option,i)=>({option,letter:String.fromCharCode(65+i)}));
 return `<section class="tv-qcm-panel" data-qcm-verdict="${revealed}" aria-label="${revealed?'Répartition des réponses':'Propositions'}"><div class="tv-qcm-grid">${choices.map(row=>`<div class="tv-qcm-card" data-choice="${row.letter}" ${revealed?`data-correct="${row.correct}" data-votes="${row.count}"`:''}><span class="tv-qcm-letter">${row.letter}</span><strong class="tv-qcm-option">${esc(row.option)}</strong>${revealed?`<span class="tv-qcm-result"><strong>${row.count}</strong><small>${row.percent} %</small></span><i class="tv-qcm-meter" aria-hidden="true" style="--qcm-fill:${row.percent/100}"></i>${row.correct?'<span class="tv-qcm-correct">✓ Bonne réponse</span>':''}`:''}</div>`).join('')}</div>${stats?`<p class="tv-qcm-caption">${qcmVerdictCaption(stats)} · % des votes identifiés</p>`:''}</section>`;
}
function blindAnswerBreakdown(q){
 const round=game.history?.at(-1);
 if(!round?.results.length)return '';
 if(isBuzzer(game)){
  const participants=round.results.filter(({result})=>result.attempts>0);
  const validated=participants.filter(({result})=>result.parts?.length).length;
  const calls=participants.reduce((total,{result})=>total+result.attempts,0);
  return `<p>${calls} prise(s) de main · ${validated} joueur(s) avec réponse validée · ${round.results.length-participants.length} sans prise de main</p>`;
 }
 if(role==='tv')return tvQcmCards(q);
 if(game.input!=='qcm'||!q.options?.some(option=>round.results.some(row=>row.result.selectedChoice===option)))return '';
 return `<ul class="blind-choice-breakdown">${q.options.map(option=>{
  const count=round.results.filter(row=>row.result.selectedChoice===option).length;
  return `<li data-correct="${option===q.answer}">${esc(option)} · ${count}</li>`;
 }).join('')}</ul>`;
}
function blindStage(q,phase,total){
 const count=phase==='playing'&&Math.max(0,Math.ceil((game.startAt-roundNow())/1000));
 const answered=game.answered?.length??Object.keys(game.answers||{}).length;
 const holding=game.teams.find(team=>team.id===game.buzz);
 return `<div class="stage-content blind-stage${role==='tv'&&phase==='reveal'&&q.target!=='screenWork'?' blind-verdict-tv':''}">
 <span class="eyebrow">Le Grand Studio · ${blindModeLabel(game.mode,game.input)}</span>
 <p>Manche ${game.index+1} / ${total}</p>
 ${phase==='reveal'?blindReveal(q)+blindAnswerBreakdown(q)+roundRecap()+showRoundAwards()+recordingCreditMarkup(q):`<h1>${count?`Départ dans ${count}`:esc(q.prompt)}</h1>
 ${role==='tv'?`<div class="blind-studio-desk" aria-hidden="true">
 <div class="blind-record"></div><i class="blind-studio-arm"></i>
 ${!isBuzzer(game)?`<div class="blind-studio-lamps" data-blind-lamps>${'<i></i>'.repeat(12)}</div>`:''}
 </div>`:'<div class="blind-record" aria-hidden="true"></div>'}
 <div class="blind-round-progress">${holding?`<p class="buzz-banner">${avatarBadge(holding)} ${esc(holding.name)} a la main</p>`:role!=='tv'&&!isBuzzer(game)?`<p>${answered} / ${game.teams.length} réponses</p>`:''}
 ${timerMarkup()}${listeningMarkup()}</div>${tvQcmCards(q,phase)}`}
 </div>`;
}
function battleIsOriginal(q){
 return q.prompt==='Qui a interprété la reprise ?';
}
function battleTurntable(){
 return '<span class="battle-turntable" aria-hidden="true"><i></i><b></b></span>';
}
function battleDuo(q){
 const original=battleIsOriginal(q);
 return `<div class="battle-duo">${['Version originale','Reprise'].map((label,i)=>{
  const heard=original===(i===0);
  return `<div class="${heard?'battle-heard':'battle-answer'}">${role==='tv'?battleTurntable():''}${(heard?q.artwork:q.otherArtwork)?`<img class="battle-sleeve" src="${esc(heard?q.artwork:q.otherArtwork)}" alt="Pochette">`:''}<small>${label} · ${heard?'Version diffusée':'Réponse attendue'}</small><strong>${esc(heard?q.artist:q.answer)}</strong>${heard&&q.title||!heard&&q.otherTitle?`<p>${esc(heard?q.title:q.otherTitle)}</p>`:''}${Number.isInteger(heard?q.year:q.otherYear)?`<p>${heard?q.year:q.otherYear} · année de l’enregistrement</p>`:''}</div>`;
 }).join('')}</div>`;
}
function workVisual(q){
 if(!q?.workPoster)return '';
 return `<figure class="screen-work-poster"><img src="${esc(q.workPoster)}" alt="Affiche de ${esc(q.answer)}"><figcaption>${esc(q.workPosterSource||'Visuel de l’œuvre')}</figcaption></figure>`;
}
function workCredit(q){return `<p class="cinema-credit">${esc(q.title||'')} · ${esc(q.artist||'')}</p>`;}
function cinemaReveal(q){
 return role==='tv'?`<div class="cinema-reveal">${tvTrackHeader(q,'L’œuvre à retrouver')}${workVisual(q)}</div>`:`<div class="cinema-reveal"><small>L’œuvre à retrouver</small><h1>${esc(q.answer)}</h1>${workVisual(q)}<p class="cinema-credit">${esc(screenTitle(q.title))} · ${esc(q.artist)}${Number.isInteger(q.year)?` · Enregistrement : ${q.year}`:''}</p></div>`;
}
function battlePhone(q){
 const {phase}=game,r=game.me||{},now=roundNow(),reveal=phase==='reveal';
 const active=phase==='playing'&&now>=game.startAt&&now<game.endAt;
 const canAnswer=active&&(r.attempts||0)<(game.joker?.retry?2:1);
 return `<main class="phone-shell battle-phone"><div class="row">${brand()}${phoneScore()}</div><section class="stage"><div class="stage-content">
 <span class="eyebrow">${q.target==='soundtrack'?'Ciné Palace':'Battle Stage'}</span>${reveal&&q.target==='soundtrack'?cinemaReveal(q):`<h1>${reveal?esc(q.title):phase==='paused'?'En pause':esc(q.prompt)}</h1>`}
 ${reveal?(q.target==='soundtrack'?'':battleDuo(q)):timerMarkup()}
 ${canAnswer?`<div class="options">${q.options.map(option=>`<button class="option" data-action="answer" data-value="${esc(option)}">${esc(option)}</button>`).join('')}</div>`:''}
 ${r.selectedArtist?`<p role="status">Votre choix · ${esc(r.selectedArtist)}${reveal?(r.correct?' · Bonne réponse':' · Réponse incorrecte'):' · Réponse reçue'}</p>`:reveal?'<p>Sans réponse</p>':''}
 ${reveal?`<p>+${r.total||0} points</p>${scoreBreakdown(r)}`:''}
 </div></section>${jokerPanel()}${eveningRanking()}<details class="control"><summary>Classement</summary>${leaderboard()}</details></main>`;
}
function vinylGrid(q,phase,{selected,canAnswer=false,host=false,counts}={}){
 const voting=phase==='reveal'&&counts;
 const stats=role==='tv'&&phase==='reveal'?qcmVerdictForGame(game,q):null;
 const visible=new Map((q.options||[]).map((letter,i)=>[letter,q.optionArtwork?.[i]]));
 return `<div class="vinyl-grid" aria-label="Pochettes A, B, C et D">${['A','B','C','D'].map(letter=>{
  const image=visible.get(letter);
  const correct=(phase==='reveal'||host)&&q.answer===letter;
  const chosen=selected===letter;
  const label=correct?(chosen?'Votre choix · Bonne réponse':'Bonne réponse'):chosen?'Votre choix':!image?'Retirée':'';
  const record=role==='tv'&&correct&&image?'<i class="vinyl-pullout" aria-hidden="true"></i>':'';
  const content=`${record}<span class="vinyl-sleeve">${record?'<i class="vinyl-sleeve-spine" aria-hidden="true"></i><i class="vinyl-sleeve-back" aria-hidden="true"></i>':''}${image?`<img src="${esc(image)}" alt="Pochette ${letter}" draggable="false">`:''}</span><span class="vinyl-letter">${letter}</span>${stats?`<span class="vinyl-votes" data-votes="${stats.choices.find(row=>row.option===letter)?.count??0}">${stats.choices.find(row=>row.option===letter)?.count??0} vote(s) · ${stats.choices.find(row=>row.option===letter)?.percent??0} %</span>`:voting?`<span class="vinyl-votes">${counts[letter]||0} choix</span>`:''}${label?`<small>${label}</small>`:''}`;
  const style=`vinyl-choice${correct?' is-correct':''}${chosen?' is-selected':''}${record?' vinyl-has-pullout':''}`;
  return canAnswer&&image?`<button class="${style}" data-action="answer" data-value="${letter}" aria-label="Pochette ${letter}">${content}</button>`:`<div class="${style}">${content}</div>`;
 }).join('')}</div>`;
}
function vinylStage(q,phase,total){
 const reveal=phase==='reveal', count=phase==='playing'&&Math.max(0,Math.ceil((game.startAt-roundNow())/1000));
 const round=game.history?.at(-1);
 const counts=reveal&&round?.question.id===q.id?vinylVoteCounts(round):undefined;
 return `<span class="counter">${game.index+1} / ${total}</span><div class="stage-content vinyl-stage" data-vinyl-phase="${phase}">
 <span class="eyebrow">Vinyl Factory</span>
 <h1 class="${reveal&&role==='tv'?'common-track-title':''}">${reveal?(role==='tv'?esc(tvTrackTitle(q)):`${esc(q.answer)} · ${esc(q.title||q.answer)}`):count?`Départ dans ${count}`:esc(q.prompt)}</h1>
 ${reveal?`<p class="reveal-artist common-track-credit">${role==='tv'?tvTrackCredit(q):esc(q.artist||'')}</p>`:''}
 ${reveal||phase==='playing'&&roundWindow()==='open'?vinylGrid(q,phase,{counts}):''}
 ${reveal&&role==='tv'&&qcmVerdictForGame(game,q)?`<p class="tv-qcm-caption">${qcmVerdictCaption(qcmVerdictForGame(game,q))} · % des votes identifiés</p>`:''}${reveal?roundRecap():phase==='playing'?timerMarkup():''}
 </div>`;
}
function vinylPhone(q){
 const phase=game.phase,r=game.me||{},reveal=phase==='reveal';
 const now=roundNow(),playing=phase==='playing'&&now>=game.startAt&&now<game.endAt;
 const canAnswer=playing&&(r.attempts||0)<(game.joker?.retry?2:1);
 const feedback=reveal?(r.correct?'Bonne réponse':r.attempts?'Réponse incorrecte':'Sans réponse'):
  r.attempts?(canAnswer?'Seconde chance : choisissez une pochette.':'Réponse reçue.'):'';
 return `<main class="phone-shell vinyl-phone"><div class="row">${brand()}${phoneScore()}</div>
 <section class="stage"><div class="stage-content vinyl-stage" data-vinyl-phase="${phase}">
 <span class="eyebrow">Vinyl Factory</span><h1>${reveal?esc(q.title||q.answer):phase==='paused'?'En pause':phase==='ready'?'Prochain extrait':esc(q.prompt)}</h1>
 ${reveal?`<p class="reveal-artist">${esc(q.artist||'')}</p>`:timerMarkup()}
 ${reveal||phase==='playing'&&roundWindow()==='open'?vinylGrid(q,phase,{selected:r.selectedCover,canAnswer}):''}
 ${feedback?`<p role="status">${feedback}</p>`:''}${reveal?`<div class="round-points">+${r.total||0} points</div>${scoreBreakdown(r)}`:''}
 </div></section>${jokerPanel()}${eveningRanking()}
 <details class="control"><summary>Classement</summary>${leaderboard()}${game.history?.length?'<button class="textbtn" data-action="v2-history">Le détail des manches →</button>':''}</details></main>`;
}
let ceremonyDisplay;
function publishCeremony(open,display='podium'){
 if(game?.mode==='usb'){
  const ranking=open?competitionRanking(Object.values(eveningTotals(game)),row=>row.points):null;
  const message={type:'ceremony',ranking,display,animation:showAnimations};
  game={...game,tvCeremony:open?{display,animation:showAnimations}:null};queueUSB(game);
  channel.postMessage(message);showCeremony(message);return;
 }
 if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'ceremony',open,display,animation:showAnimations}));
}
function publishSetupPreview(){
 publishLobbyPreview({rules:'rules',music:'world',cast:'cast'}[setupStep]||'welcome');
}
function channelStateForTv(){
 channel.postMessage({type:'tv-audio-mix',owner:tvAudioOwner,excerpt:desk.master,effects:desk.effects});
}
function playOnAirCue(cue){
 if(!cue||role!=='host')return;
 if(tvAudioOwner)channel.postMessage({type:'tv-jingle',owner:tvAudioOwner,cue});else desk.jingle(cue);
}
let lastWorldIntro=null;
function publishLobbyPreview(stage){
 const preview=normalizeLobbyPreview(stage,config.musicGame);
 if(!preview)return;
 if(preview.stage==='welcome')lastWorldIntro=null;
 if(preview.stage==='world'&&lastWorldIntro!==preview.game&&gameStatus(game)==='active'&&game.phase==='lobby'&&!desk.source){
  if(!tvAudioOwner)void desk.prepareStageAccents();
  lastWorldIntro=preview.game;playOnAirCue(worldCue(preview.game,'intro'));
 }
 if(game?.mode!=='usb'&&ws?.readyState===WebSocket.OPEN){
  ws.send(JSON.stringify({type:'show-preview',...preview,animation:showAnimations}));
 }
 localLobbyPreview=preview;
 channel.postMessage({type:'show-preview',preview});
}
function resetLocalLobbyPreview(){
 lastWorldIntro=null;localLobbyPreview=null;
 channel.postMessage({type:'show-preview',preview:null});
}
function showCeremony(message){
 ceremony=message.ranking;
 ceremonyDisplay=message.display;
 if(role==='tv')showAnimations=message.animation!==false;
 render();
 if(ceremonyDisplay!=='ranking'&&ceremony?.some(row=>row.points>0)&&showAnimations){
  if(role==='tv')showTVReaction({kind:'final',label:'Les champions de la soirée',players:ceremony.slice(0,1)});
  if(role==='host')playOnAirCue('final');
 }
}
function ceremonyMarkup(){
 const ranked=ceremony.filter(row=>row.played);
 if(ceremonyDisplay==='ranking'){
  const featured=ranked.slice(0,10);
  return `<main class="tv-shell evening-ceremony"><section class="stage ceremony-ranking">
   <header><span class="eyebrow">LE GRAND SOIR</span><h1>Classement général</h1></header>
   ${featured.length?`<ol class="ceremony-standings">${featured.map(row=>`<li>
    <span class="ceremony-rank">${row.rank}</span>${avatarBadge(row)}<strong>${esc(row.name)}</strong><span class="ceremony-points">${row.points} pts</span>
   </li>`).join('')}</ol><p class="ceremony-caption">${featured.length} sur ${ranked.length} participants classés</p>`:'<p>Aucun résultat.</p>'}
  </section></main>`;
 }

 const played=ranked.filter(row=>row.points>0);
 const medalists=played.filter(row=>row.rank<=3);
 const fastest=[...played].filter(row=>Number.isFinite(row.best)).sort((a,b)=>a.best-b.best)[0];
 const correct=[...played].sort((a,b)=>b.correct-a.correct)[0];
 return `<main class="tv-shell evening-ceremony"><section class="stage"><div class="stage-content">
 <span class="eyebrow">LE GRAND SOIR</span><h1>Le podium de la soirée</h1>
 ${medalists.length?`<div class="podium ceremony-podium">${medalists.slice(0,6).map(row=>`<div data-medal-rank="${row.rank}"><span>${['🏆','🥈','🥉'][row.rank-1]||''}</span>${avatarBadge(row)}<strong>${esc(row.name)}</strong><span>${row.points} points</span></div>`).join('')}</div>
 ${medalists.length>6?`<p class="ceremony-caption">${medalists.length} participants sur le podium, ex æquo compris</p>`:''}`:'<p>Aucun point de soirée attribué.</p>'}
 ${fastest?`<p>Réponse éclair · ${esc(fastest.name)} · ${(fastest.best/1000).toFixed(2)} s</p>`:''}
 ${correct?`<p>Meilleur total de bonnes réponses · ${esc(correct.name)} · ${correct.correct}</p>`:''}
 <p>${played.reduce((total,row)=>total+row.correct,0)} bonnes réponses cumulées</p></div></section></main>`;
}
function eveningRanking({expanded}={}){
 if(role==='player'){
  const stats=game?.eveningPersonal;
  if(!stats?.played)return '';
  return `<details class="control"><summary>Mes statistiques de la soirée</summary><p>Place ${stats.rank} · ${stats.points} pts · ${stats.games} jeu(x)</p>
  <p>${stats.correct} bonnes · ${stats.partial??0} partielles · ${stats.wrong??0} incorrectes · ${stats.absent??0} absences</p>
  <p>${Math.round(100*stats.correct/stats.played)} % de réussite</p>
  ${stats.best===null?'':`<p>Meilleur temps · ${(stats.best/1000).toFixed(2)} s</p>`}
  <p>${stats.jokersEarned??0} joker(s) obtenu(s) · ${stats.jokersUsed??0} utilisé(s)</p>${game.personalAwards?.map(award=>`<p><strong>${esc(award.title)}</strong> · ${esc(award.detail)}</p>`).join('')||''}</details>`;
 }
 const ranking=role==='host'&&game?.mode==='usb'?competitionRanking(Object.values(eveningTotals(game)),row=>row.points):game?.eveningRanking;
 if(!ranking)return '';
 const podium=role==='tv';
 const detail=role==='host'&&game.phase==='finished'?game.eveningGameResult||(game.mode==='usb'?eveningGameResult(game):null):null;
 const rows=ranking.slice(0,podium?10:undefined);
 return `<details class="control" ${(expanded??(podium&&['paused','finished'].includes(game.phase)))?'open':''}><summary>Classement de la soirée</summary>
 <div${role==='host'&&view==='studio'?' data-desk-score-list="evening"':''}>${rows.map((row,index)=>`<div class="leaderrow"><span>${row.rank??index+1}</span><span>${esc(row.name)}</span><span>${row.correct}/${row.played} bonnes · ${row.played?Math.round(100*row.correct/row.played):0} %</span><strong>${row.points} pts</strong></div>`).join('')}</div></details>${gameResultMarkup(detail)}`;
}
function tvTeamCards(plan){
 const groups=plan.groups.slice(0,12);
 return teamCards({...plan,groups},'tv',null,esc)+tvTeamCount(groups.length,plan.groups.length);
}
function tvTeamCount(visible,total){
 return visible<total?`<p class="tv-team-count">${visible} équipes affichées sur ${total}</p>`:'';
}
function randomTeamScores(){
 if(!game?.randomTeams?.length)return '';
 const teams=role==='tv'?game.randomTeams.slice(0,10):game.randomTeams;
 return `<section class="scorebar" aria-label="Classement des équipes">${teams.map(group=>`<div class="scorecard" style="border-inline-start:4px solid ${group.color||'#ab82ec'}"><span>${esc(group.icon||'')} ${esc(group.name)}</span><strong>${group.score} pts</strong></div>`).join('')}</section>${tvTeamCount(teams.length,game.randomTeams.length)}`;
}
function scorebar(){
 if(game?.phase!=='lobby'&&game?.randomTeams?.length)return randomTeamScores();
 if(game?.timelineMode&&game.phase!=='finished')return '';
 const lobby=game?.phase==='lobby';
 const people=sorted();
 if(game?.phase==='finished'&&(game.timelineMode||game.settings?.timelineMode))people.sort(compareTimeline);
 const featured=people.slice(0,lobby?18:10);
 const gallery=lobby?people.slice(featured.length):[];
 const avatar=(player,index)=>avatarBadge(player)||`<span class="avatar" style="--team:${colors[index%10]}">${icons[index%10]}</span>`;
 return `<div class="scorebar${lobby?' show-lobby-cast':''}">${featured.map((player,index)=>
  `<div class="scorecard" data-avatar-idle="${lobby?'true':'false'}" data-score-id="${esc(player.id)}">${avatar(player,index)}<span>${esc(player.name)}</span>${lobby?'':`<strong>${player.score}</strong>`}</div>`).join('')}</div>
 ${gallery.length?`<div class="show-lobby-gallery" aria-label="Autres participants">${gallery.map((player,index)=>
  `<span title="${esc(player.name)}" aria-label="${esc(player.name)}">${avatar(player,index)}</span>`).join('')}</div>`:''}`;
}
function leaderboard(){
 const timeline=game?.phase==='finished'&&(game.timelineMode||game.settings?.timelineMode);
 const teams=sorted();
 if(timeline)teams.sort(compareTimeline);
 let rank=0;
 return teams.map((t,i)=>{
  if(!timeline||!i||compareTimeline(t,teams[i-1])!==0)rank=i+1;
  return `<div class="leaderrow"><span class="rank">${rank}</span>${avatarBadge(t)||`<span class="avatar">${icons[i%10]}</span>`}<span>${esc(t.name)}${t.eliminated?' <small>Éliminé</small>':''}${t.streak>1?` <small class="streak">🔥${t.streak}</small>`:''}</span><span class="pts">${t.score}</span></div>`;
 }).join('');
}
const seconds=ms=>Number.isFinite(ms)?(ms/1000).toFixed(2)+' s':'—';
let bingoSort={column:0,direction:1};
let bingoSearch='';
const bingoColumns=['Participant','Connexion','Cochées','Restantes','Lignes','Colonnes','Combinaisons',
 'Cases avant la suite','Bonnes','Mauvaises','Sans réponse','Réussite','Dernière réponse','Moyenne',
 'Record','Plus rapide','Série en cours','Record de série','Points','Rang','Récompenses'];
function bingoRows(){
 const stats=new Map(roundStatistics(game.history,game.teams).map(t=>[t.id,t]));
 const connectedIds=new Set(game.connectedPlayers||[]);
 const rows=sorted().map((team,index)=>{
  const t=stats.get(team.id);
  const progress=team.bingo?bingoProgress(team.bingo):{rows:0,columns:0,total:0,remaining:4};
  const marks=team.bingo?.marked.length||0;
  return [team.name,connectedIds.has(team.id)?'En ligne':'Hors ligne',marks,16-marks,
   progress.rows,progress.columns,progress.total,progress.total===8?'—':progress.remaining,
   t.correct,t.wrong,t.absent,Math.round(100*t.correct/Math.max(1,t.correct+t.wrong+t.absent)),
   t.last,t.average,t.best,t.fastest,t.streak,t.bestStreak,team.score,index+1,
   (game.bingoMilestones||[]).filter(m=>m.winners.includes(team.id)).map(m=>bingoNames[m.rows]).join(', ')||'—'];
 });
 const {column,direction}=bingoSort;
 return rows.filter(row=>row[0].toLocaleLowerCase().includes(bingoSearch.toLocaleLowerCase()))
  .sort((a,b)=>direction*(typeof a[column]==='number'&&typeof b[column]==='number'?a[column]-b[column]:
   String(a[column]??'').localeCompare(String(b[column]??''),'fr')))
  .map(row=>`<tr>${row.map((value,index)=>`<td>${esc(index===11?value+' %':index>=12&&index<=14?seconds(value):value)}</td>`).join('')}</tr>`).join('');
}
function bingoNearPalier(){
 const near=new Map();
 const full=[];
 for(const player of game.teams){
  if(!player.bingo)continue;
  const {total,remaining}=bingoProgress(player.bingo);
  if(player.bingo.marked.length===player.bingo.card.length){
   full.push(player.id);
  }else if(total<3&&remaining===1){
   const goal=total+1;
   near.set(goal,[...(near.get(goal)||[]),player.id]);
  }
 }
 const names=ids=>participantNames(ids.slice(0,8))+(ids.length>8?' · + '+(ids.length-8):'');
 return [...near].sort(([a],[b])=>a-b).map(([goal,ids])=>
  `<p><strong>À une case du ${bingoNames[goal]}</strong> · ${names(ids)}</p>`).join('')+
  (full.length?`<p><strong>Grille complète</strong> · ${names(full)}</p>`:'');
}
function bingoDesk(){
 const q=currentQ(),phase=game.phase;
 const answers=Object.values(game.answers||{}).filter(answer=>answer.attempts);
 const correct=answers.filter(answer=>answer.correct);
 const best=Math.min(...correct.map(answer=>answer.elapsed));
 const fastest=Object.entries(game.answers||{}).filter(([,answer])=>answer.correct&&answer.elapsed===best).map(([id])=>id);
 const total=game.teams.length;
 const draw=game.index+1;
 const recaps=[...(game.history||[])].reverse();
 return `<section class="control bingo-desk">
 <span class="eyebrow">STUDIO 54 · ${q?.target==='artist'?'ARTISTE':'TITRE'}</span>
 <h3>Tirage ${Math.min(draw,16)} / 16</h3>
 <p><strong>${esc(q?.title||'En attente')}</strong> · ${esc(q?.artist||'')}</p>
 <div class="bingo-clock">${timerMarkup()}</div>
 <div class="bingo-metrics"><span>Connectés <b>${game.connectedPlayers?.length||0}</b></span><span>Réponses <b>${answers.length} / ${total}</b></span>
 <span>En attente <b>${total-answers.length}</b></span><span>Correctes <b>${correct.length}</b></span>
 <span>Incorrectes <b>${answers.length-correct.length}</b></span><span>Réussite <b>${answers.length?Math.round(100*correct.length/answers.length):0} %</b></span>
 <span>Temps moyen <b>${seconds(correct.length?correct.reduce((sum,a)=>sum+a.elapsed,0)/correct.length:null)}</b></span>
 <span>Plus rapide <b>${fastest.length?participantNames(fastest)+' · '+seconds(best):'—'}</b></span></div>
 ${bingoNearPalier()}
 <h3>Participants</h3><input id="bingo-search" type="search" aria-label="Rechercher un participant" placeholder="Rechercher un participant" value="${esc(bingoSearch)}">
 <div class="bingo-table" tabindex="0" aria-label="Tableau des participants"><table><thead><tr>${bingoColumns.map((column,index)=>`<th scope="col" aria-sort="${index===bingoSort.column?(bingoSort.direction===1?'ascending':'descending'):'none'}"><button data-action="bingo-sort" data-value="${index}">${column}</button></th>`).join('')}</tr></thead>
 <tbody id="bingo-rows">${bingoRows()}</tbody></table></div>
 ${phase==='reveal'?bingoAnnouncement():''}
 <h3>Victoires officielles</h3>${phase==='finished'?bingoGrandWinner():''}${bingoAwards()||'<p class="mini">Aucune étape remportée.</p>'}
 <h3>Journal des tirages</h3>
 <ol class="bingo-journal">${recaps.map(round=>`<li>Tirage ${round.index+1} · ${esc(round.question.title)}${(round.bingoProgressions||[]).filter(p=>p.previous<3).map(p=>` · ${participantNames([p.id])} (${bingoNames[Math.min(3,p.count)]})`).join('')}</li>`).join('')}</ol>
 </section>`;
}
function timelineControls(phase){
 if(!game.settings?.timelineMode)return '';
 if(phase==='lobby'){
  return `<button class="btn ghost full" data-action="timeline-anchor" ${busy?'disabled':''}>▶ Écouter le morceau de départ</button>`;
 }
 if(phase!=='playing')return '';
 const answered=game.teams.filter(team=>game.answers?.[team.id]?.attempts).length;
 return answered===game.teams.length&&answered>0
  ?'<button class="btn primary full" data-action="reveal">Tout le monde a répondu · Révéler</button>':'';
}
function eveningSalon(){
 const status=gameStatus(game),code=room||activeEvening?.code;
 const title=game?.tyrolien?'Le Tyrolien':MUSIC_GAMES.find(([id])=>id===game?.musicGame)?.[1]||'Jeu musical';
 const count=game?.tyrolien?.participants?.length??game?.teams?.length??0;
 const connectedRoom=Boolean(game&&code&&(game.mode==='usb'||connected));
 return `<main class="game-setup evening-salon" aria-label="Salon de la soirée">
 <section class="qcard"><span class="eyebrow">${rehearsal.active?'RÉPÉTITION':'LE GRAND SOIR'} · SOIRÉE ACTIVE</span><h1>Salon de la soirée</h1>
 <p>${count} participant(s) · ${connectedRoom?'Session conservée':'Connexion à vérifier'}</p>
 ${code&&game?.mode!=='usb'?invitationMarkup(code):''}${hostPlayerSelector()}
 <p class="help">Changer d’écran ne clôture ni le jeu, ni la soirée. Les joueurs et leurs points sont conservés.</p></section>
 <section class="qcard"><h2>${status==='active'?esc(title)+' · Jeu en cours':status==='finished'?esc(title)+' · Jeu terminé':'Prêts pour le prochain jeu ?'}</h2>
 ${status==='active'?'<p class="help">Revenez à la régie pour gérer la manche ou terminer le jeu. Une manche non mise en pause continue normalement.</p>':''}
 <div class="row">
 ${status==='active'?'<button class="btn primary" data-action="salon-resume">Reprendre le jeu</button>':status==='finished'?'<button class="btn primary" data-action="salon-choose">Choisir le prochain jeu</button><button class="btn ghost" data-action="salon-resume">Résultats du jeu précédent</button>':`<button class="btn primary" data-action="salon-choose" ${connectedRoom?'':'disabled'}>Choisir un jeu</button>`}
 ${!connectedRoom?'<button class="btn ghost" data-action="resume-evening">Reconnecter la soirée</button>':''}
 ${game&&status==='active'?'<button class="btn ghost" data-action="leave-game">Abandonner ce jeu</button>':''}
 </div></section>
 ${game?eveningRanking():''}
 ${game&&['lobby','finished'].includes(game.phase)?'<section class="qcard"><h2>Cérémonie finale</h2><div class="row"><button class="btn ghost" data-action="ceremony" data-value="ranking">Classement général · TV</button><button class="btn ghost" data-action="ceremony" data-value="podium">Podium général · TV</button></div></section>':''}
 <section class="qcard"><div class="row"><button class="btn ghost" data-action="home">Accueil général</button><button class="btn ghost" data-action="end-evening">Clôturer la soirée entière</button></div></section></main>`;
}

function resetMusicForNextGame(){
 selectedPlaylists=[];catalogPool=emptyMusicPool();config.catalogFrom='themes';persistPool();savePlaylistSelection();saveConfig();
 playlistShortlist=null;surprisePending=false;
 blindPreparation=undefined;cinemaPreparation=undefined;battlePreparation=undefined;vinylPreparation=undefined;
}
function nextGameActions(){
 return `<section class="qcard next-game-actions"><h2>Fin de jeu</h2><p>${roundSummary(game)}</p><div class="row">
 <button class="btn primary" data-action="surprise-total">✨ Surprise totale</button>
 <button class="btn ghost" data-action="roulette-game" data-value="automatic">Roulette du prochain jeu</button>
 <button class="btn ghost" data-action="roulette-game" data-value="vote">Vote pour le prochain jeu</button>
 <button class="btn ghost" data-action="new-game">Choisir le prochain jeu</button>
 ${game?.tyrolien?'':'<button class="btn ghost" data-action="replay-playlist">Rejouer avec une autre playlist</button>'}
 <button class="btn ghost" data-action="evening-salon">Revenir au salon</button>
 <button class="btn ghost" data-action="game-podium">Podium du jeu · TV</button>
 <button class="btn ghost" data-action="ceremony" data-value="ranking">Classement général · TV</button>
 <button class="btn ghost" data-action="ceremony" data-value="podium">Podium général · TV</button>
 <button class="btn ghost" data-action="end-evening">Clôturer la soirée entière</button></div></section>`;
}
function hostRoundStatistics(){
 const stats=new Map((game.gameStatistics||roundStatistics(game.history,game.teams,game.archivedStats)).map(row=>[row.id,row]));
 if(!game.teams.length)return '';
 return `<details class="settings-details show-regie-stats"><summary>Suivi des participants</summary>
 <div class="bingo-table" tabindex="0"><table><thead><tr><th>Participant</th><th>Points</th><th>Complètes</th><th>Partielles</th><th>Fausses</th><th>Sans réponse</th><th>Complètes ou partielles</th><th>Dernier temps</th><th>Série</th></tr></thead>
 <tbody>${sorted().map(team=>{
  const row=stats.get(team.id);
  const rates=roundSuccessRates(row);
  const percent=value=>value===null?'—':value+' %';
  const live=game.phase==='playing'?game.answers?.[team.id]:null;
  return `<tr><th scope="row">${avatarBadge(team)} ${esc(team.name)}${live?.attempts?' · répondu':''}</th><td>${team.score}${game.phase==='finished'&&game.spectatorTotals?.[team.id]!=null?`<small> · ${game.spectatorTotals[team.id]} hors compétition</small>`:''}</td><td>${row.correct} · ${percent(rates.complete)}</td><td>${row.partial} · ${percent(rates.partial)}</td><td>${row.wrong}</td><td>${row.absent}</td>
  <td>${percent(rates.atLeastPartial)}</td><td>${seconds(live?.elapsed??row.last)}</td><td>${row.streak} / ${row.bestStreak}</td></tr>`;
 }).join('')}</tbody></table></div></details>`;
}
function vinylAudioStatus(q){
 return audioError?'Audio indisponible':audioReady&&desk.id===q.id?'Audio prêt':audioLoading?.id===q.id?'Vérification audio…':'Audio à charger';
}
function hostRound(q,phase){
 const survival=game.settings?.survival?survivalPlayers():null;
 const answered=survival?.answered??Object.keys(game.answers||{}).length;
 return `<section class="qcard host-round">${game.mountain?mountainMarkup():''}
 <h2>${phase==='finished'?'Résultats de la partie':q?esc(q.prompt):'Soirée en attente'}</h2>
 ${game.musicGame==='blind'&&q&&phase!=='finished'?`<p>${blindModeLabel(game.mode,game.input)}${isBuzzer(game)&&game.buzz?` · ${esc(game.teams.find(team=>team.id===game.buzz)?.name)} a la main`:!isBuzzer(game)?` · ${game.teams.length-answered} en attente`:''}</p>${isBuzzer(game)&&targets(q).length===2?`<p>Titre ${game.claimed?.title?'validé':'à trouver'} · Artiste ${game.claimed?.artist?'validé':'à trouver'}</p>`:''}`:''}
 ${q?.target==='soundtrack'&&phase!=='finished'?`<p>Extrait · ${esc(q.title)} · ${esc(q.artist)}<br>Œuvre · ${esc(q.answer)}</p>`:''}
 ${q?.target==='coversQuiz'&&phase!=='finished'?battleDuo(q):''}
 ${q?.target==='coverChoice'&&phase!=='finished'?`<p>${vinylAudioStatus(q)} · ${q.optionArtwork?.length||0} pochettes préparées</p>${vinylGrid(q,phase,{host:true})}`:''}
 ${q?`<p>Question ${questionNumber()} · ${answered} / ${survival?.eligible??game.teams.length} ${game.settings?.timelineMode?'placements':'réponses'}</p>`:''}
 ${survival?`<p>${survival.active.length} en lice${game.survivalWinner&&phase==='reveal'?' · Dernier survivant désigné':''}</p><div class="arena-regie-roster">${survivalRoster([...survival.active,...game.teams.filter(player=>player.eliminated)],survival.outcomes,{regie:true,answers:survival.answers})}</div>`:''}
 ${game.mountain&&phase==='playing'? `<p>Extrait · ${esc(q.title||q.answer)}${q.artist?' — '+esc(q.artist):''}</p><p>En attente · ${game.teams.filter(player=>!game.answers[player.id]).map(player=>esc(player.name)).join(', ')||'Tout le monde a répondu'}</p>`:''}
 ${phase==='reveal'&&!survival?roundRecap():''}${chainVotePanel(true)}
 ${phase==='finished'?leaderboard()+mountainStats():''}
  ${game.timelineMode&&phase==='reveal'?timelineDistribution():''}
 </section>`;
}
function mountainStats(){
 return game?.gameStatistics?.length?`<details class="settings-details"><summary>Statistiques de la partie</summary>
 ${game.gameStatistics.map(row=>`<p><strong>${esc(row.name)}</strong> · ${row.correct} bonnes · ${row.wrong} mauvaises · ${row.absent} absences
 ${row.average==null?'':`· ${(row.average/1000).toFixed(2)} s en moyenne`}</p>`).join('')}</details>`:'';
}
function mountainMarkup(){
 return game?.mountain?tyrolienUI.value.mountainPanel(game,role,esc,showAnimations&&game.showAnimations!==false,roundNow()):'';
}
function showControlStatus(){
 const phase=game.phase;
 const venue=showVenue(game,wheel,ceremony);
 const statuses={lobby:'Accueil',ready:'Prêt à lancer',playing:'Manche en cours',paused:'Entracte',buzzed:'Buzz',reveal:'Révélation',finished:'Résultats'};
 return `<div class="show-control-status"><span class="eyebrow">À L’ANTENNE</span><strong>${venue}</strong><span>${statuses[phase]||''}</span></div>`;
}
function roundExitControls(phase, question){
 const active=!['lobby','finished'].includes(phase);
 if(!active)return phase==='lobby'&&canSkipRound(game,question)?'<button class="btn ghost full regie-skip" data-action="skip">Passer l’extrait · sans pénalité</button>':'';
 const line=game.settings?.bingo&&game.bingoMilestones?.some(goal=>goal.rows===1);
 const canCancel=canCancelRound(game,question);
 return `${canSkipRound(game,question)?'<button class="btn ghost full regie-skip" data-action="skip">Passer l’extrait · sans pénalité</button>':''}<details class="regie-exit"><summary>${canCancel?'Manche et fin de jeu':'Fin de jeu'}</summary>
 ${canRestartRound(game,question)?'<button class="btn ghost full" data-action="restart-round">Relancer cette manche</button>':''}
 ${canCancel?'<button class="btn ghost full" data-action="cancel-round">Annuler cette manche</button>':''}
 ${line?'<button class="btn primary full" data-action="stop" data-value="bingo-line">Terminer sur le premier Bingo</button>':''}
 <button class="btn ghost full" data-action="stop">Terminer le jeu et afficher les résultats</button>
 <button class="btn bad full" data-action="leave-game">Abandonner la partie et revenir au salon</button></details>`;
}
function monitorLink(){
 const monitorCode=game?.mode==='usb'||activeEvening?.usb?.state?null:room||activeEvening?.code;
 return monitorCode?'/tv?monitor=1&code='+encodeURIComponent(monitorCode):'/tv?monitor=1';
}
function deskSpectacle(){
 const controls=Object.entries(SHOW_EFFECTS).filter(([effect])=>effect!=='card');
 const levels=[['excerpt','Extrait',desk.master],['ambience','Ambiance',desk.ambience],['effects','Effets',desk.effects]];
 return `<section class="desk-spectacle" aria-labelledby="show-heading"><div class="desk-group-title">
  <h2 id="show-heading">Spectacle</h2><button class="btn ghost" data-action="show-auto" aria-pressed="false"></button></div>
  <div class="desk-show-controls">${controls.map(([effect,label])=>`<button class="btn ghost" data-action="show-cue" data-value="${effect}">${label}</button>`).join('')}</div>
  <div class="desk-mix" aria-label="Mixage du son">${levels.map(([channel,label,value])=>`<label>${label}
   <input type="range" data-mix="${channel}" min="0" max="100" value="${Math.round(value*100)}">
   <output data-level="${channel}">${Math.round(value*100)} %</output></label>`).join('')}</div>
  <div class="desk-audio-toggles"></div></section>`;
}
const deskCommandSlots=[
 ['Démarrer', 'button[data-action="play"],button[data-action="new-game"]'],
 ['Pause / reprise', 'button[data-action="pause"],button[data-action="resume"],button[data-action="ty-pause"],button[data-action="ty-resume"]'],
 ['Passer l’extrait', 'button[data-action="skip"],button[data-action="ty-skip"]'],
 ['Révéler', 'button[data-action="reveal"]'],
 ['Suivant', '.automatic-rescue,button[data-action="next"],button[data-action="chain-close-vote"],button[data-action="ty-next"]'],
 ['Fin de jeu', '.regie-exit,button[data-action="ty-stop"]']
];
function mountDeskCommands(content){
 const rail=document.createElement('section');
 rail.className='desk-command-rail';
 rail.setAttribute('aria-label','Commandes de conduite');
 for(const [label,selector] of deskCommandSlots){
  const cell=document.createElement('div');
  const command=content.querySelector(selector);
  if(command){
   if(command.matches('details')){
    const options=document.createElement('div');
    options.className='desk-command-options';
    for(const node of [...command.children].slice(1))options.append(node);
    command.append(options);
   }
   cell.append(command);
  }else{
   const placeholder=document.createElement('button');
   placeholder.disabled=true;
   placeholder.className='btn ghost';
   placeholder.textContent=label;
   cell.append(placeholder);
  }
  rail.append(cell);
 }
 content.prepend(rail);
}
function fitDesk(){
 document.documentElement.style.setProperty('--desk-fit',String(Math.min(innerWidth/1440,innerHeight/810,1)));
}
addEventListener('resize',fitDesk);
fitDesk();
function renderDesk(root,markup){
 if(!root.querySelector('.desk-shell')){
  root.innerHTML=`<div class="desk-shell shell">${header()}<div class="desk-layout">
   <div class="desk-main"><div class="desk-tv-actions"><div class="desk-quick-actions"><button class="btn ghost" data-action="app-back">← Retour</button><button class="btn ghost" data-desk-salon data-action="evening-salon">Salon</button><button class="btn ghost" data-action="screen">Écran TV</button><button class="btn ghost" data-action="tv-invitation" hidden>Afficher le QR code</button><button class="btn ghost" data-action="cartoucheur-open">Cartoucheur</button>${rehearsal.active&&soloMode&&room?`<a class="btn ghost" href="/join?code=${esc(room)}" target="_blank" rel="noopener">Mon écran joueur</a>`:''}</div><span>${rehearsal.active&&soloMode?'Solo / essais · résultats séparés des soirées.':'Répète l’action TV pour ouvrir plusieurs écrans.'}</span></div><div class="desk-under"><div class="desk-content"></div>${deskSpectacle()}</div></div>
   <aside class="desk-side" aria-label="Console de suivi">
    <div class="desk-live"></div>
    <div class="desk-tabs" aria-label="Panneaux de régie">${[
      ['participants','Participants'],['round','Manche'],['scores','Scores'],['events','Événements'],
      ['stats','Statistiques'],['assistant','Au micro'],['show','TV et son']
    ].map(([tab,label])=>`<button class="btn ghost" data-action="desk-tab" data-value="${tab}"${['round','scores','show','events'].includes(tab)?' data-live-tab':''}>${label}</button>`).join('')}</div>
    <label class="desk-player-search"><span class="desk-search-label">Rechercher par pseudo</span>
     <input type="search" placeholder="Rechercher un pseudo" autocomplete="off"></label>
    <div class="desk-context"></div><div class="desk-supplement"></div></aside>
  </div>${footer()}</div>`;
  const search=root.querySelector('.desk-player-search input');
  search.value=deskPlayerFilter;
  search.addEventListener('input',()=>{
   deskPlayerFilter=search.value;
   deskPlayerPage=0;
   renderDeskSide();
  });
 }
 const shell=root.querySelector('.desk-shell');
 const live=view==='studio';
 const inviteButton=root.querySelector('[data-action="tv-invitation"]');
 inviteButton.hidden=!room||game?.mode!=='phone'||['lobby','finished'].includes(game.phase);
 inviteButton.disabled=!connected;
 inviteButton.textContent=game?.tvInvitation?'Masquer le QR code':'Afficher le QR code';
 inviteButton.setAttribute('aria-pressed',String(Boolean(game?.tvInvitation)));
 shell.toggleAttribute('data-live-desk',live);
 shell.toggleAttribute('data-safe-desk',live&&Boolean(game?.hostPlayer||game?.settings?.autoHost));
 if(!live&&['round','scores','show','events'].includes(deskTab))deskTab='participants';
 const content=root.querySelector('.desk-content');
 const supplement=root.querySelector('.desk-supplement');
 const spectacle=root.querySelector('.desk-spectacle');
 const spectacleParent=live?supplement.parentElement:content.parentElement;
 if(spectacle.parentElement!==spectacleParent)spectacleParent.append(spectacle);
 content.parentElement.dataset.view=view;
 if(content.dataset.view!==view||content.deskMarkup!==markup){
  const openPanels=['.automatic-rescue','.regie-exit','.regie-round-details','.regie-game-stats','#setup-invitations','details:has([data-desk-score-list="evening"])']
   .filter(selector=>content.querySelector(selector)?.open||supplement.querySelector(selector)?.open);
  const focusedCommand=content.querySelector('button:is([data-action="pause"],[data-action="resume"],[data-action="restart-round"],[data-action="cancel-round"],[data-action="skip"]):focus');
  const search=content.querySelector('#setup-playlist-search:focus');
  const searchSelection=search&&[search.selectionStart,search.selectionEnd,search.selectionDirection];
  const action=focusedCommand?.dataset.action;
  const questionId=currentQ()?.id;
  const advanced=action==='cancel-round'&&content.deskRoundIndex!==game?.index||
   action==='skip'&&content.deskQuestionId!==questionId;
  content.deskRoundIndex=game?.index;
  content.deskQuestionId=questionId;
  content.dataset.view=view;
  content.deskMarkup=markup;
  content.innerHTML=markup;
  const refreshedSearch=searchSelection&&content.querySelector('#setup-playlist-search');
  if(refreshedSearch){
   refreshedSearch.focus({preventScroll:true});
   refreshedSearch.setSelectionRange(...searchSelection);
  }
  supplement.replaceChildren();
  if(live){
   for(const section of content.querySelectorAll('[data-desk-detail]'))supplement.append(section);
   const legacy=content.querySelector('.ty-screen');
   if(legacy){
    const standings=legacy.querySelector('.ty-final');
    if(standings){standings.dataset.deskDetail='scores';supplement.append(standings);}
    const controls=legacy.querySelector('.ty-controls');
    if(controls)legacy.prepend(controls);
   }
   mountDeskCommands(content);
  }
  for(const selector of openPanels)(content.querySelector(selector)||supplement.querySelector(selector))?.setAttribute('open','');
  if(action){
   const same=content.querySelector(`button[data-action="${action}"]:enabled`);
   const alternate={pause:'resume',resume:'pause','restart-round':'play','cancel-round':'play',skip:'play'}[action];
   const next=content.querySelector(`button[data-action="${alternate}"]:enabled`);
   const replacement=advanced?(next||content.querySelector('button[data-action="new-game"]:enabled')):same||next;
   replacement?.focus({preventScroll:true});
  }
 }
 const auto=root.querySelector('[data-action="show-auto"]');
 auto.textContent=showAuto?'Diffusion automatique':'Diffusion manuelle';
 auto.setAttribute('aria-pressed',String(showAuto));
 const audioToggles=root.querySelector('.desk-audio-toggles');
 const audioMarkup=audioOutputButton()+arrivalSoundButton()+lobbyAmbienceButton()+`<button class="btn ghost" data-action="sound" aria-pressed="${!desk.muted}">${desk.muted?'Jingles coupés':'Jingles actifs'}</button>`;
 if(audioToggles.deskMarkup!==audioMarkup){audioToggles.deskMarkup=audioMarkup;audioToggles.innerHTML=audioMarkup;}
 renderDeskSide();
}
function deskPlayers(){
 return game?.teams?.length?game.teams:game?.tyrolien?.participants||[];
}
function deskAnswerCount(){
 const players=deskPlayers();
 const active=players.filter(player=>!isOutOfCompetition(game,player.id));
 const answers=game?.answers||{};
 return {total:active.length,received:active.filter(player=>answers[player.id]?.attempts>0).length};
}
function musicOverview(music){
 const dimensions=[['artist','Artistes'],['genre','Genres'],['decade','Décennies']];
 return `<details class="settings-details"><summary>Connaissances musicales</summary>
 ${dimensions.map(([key,label])=>`<h3>${label}</h3><p>${music[key].sort((a,b)=>b.total-a.total).slice(0,8).map(row=>`${esc(row.name)} · ${row.correct}/${row.total}`).join(' · ')||'Données insuffisantes'}</p>`).join('')}
 ${music.track.filter(row=>row.total>=4).length?`<h3>Titres les mieux reconnus</h3><p>${music.track.filter(row=>row.total>=4).sort((a,b)=>b.rate-a.rate).slice(0,3).map(row=>`${esc(row.name)} · ${row.correct}/${row.total}`).join(' · ')}</p>
 <p>Plus difficiles · ${music.track.filter(row=>row.total>=4).sort((a,b)=>a.rate-b.rate).slice(0,3).map(row=>`${esc(row.name)} · ${row.correct}/${row.total}`).join(' · ')}</p>`:''}</details>`;
}
function gameMicroCue(){
 const name=id=>game.teams.find(player=>player.id===id)?.name;
 const round=game.history?.at(-1);
 if(game.phase!=='reveal'||!round||round.question.id!==currentQ()?.id)return null;
 if(game.mountain)return tyrolienUI.value.mountainExplanation(game).join(' ')||null;
 if(game.settings?.bingo){
  const milestones=(round.bingoProgressions||[]).filter(row=>row.count>row.previous&&row.previous<3);
  if(!milestones.length)return null;
  const level=Math.min(3,Math.max(...milestones.map(row=>row.count)));
  const names=milestones.filter(row=>row.count>=level).map(row=>name(row.id)).filter(Boolean);
  if(names.length)return `${bingoNames[level]} pour ${names.slice(0,3).join(', ')}${names.length>3?` et ${names.length-3} autre(s)`:''} !`;
 }
 if(game.settings?.survival){
  if(game.survivalRound?.replay)return 'Élimination simultanée : retour à une vie pour les joueurs encore en lice !';
  const lastLife=game.teams.filter(player=>!player.eliminated&&player.lives===1).length;
  const newlyAtRisk=game.survivalRound?.outcomes?.some(outcome=>outcome.status==='lost'&&game.teams.some(player=>player.id===outcome.id&&player.lives===1));
  if(lastLife>=2&&newlyAtRisk)return `${lastLife} joueurs n’ont plus qu’une vie.`;
 }
 if(game.settings?.chain){
  const eliminated=name(game.chainResult?.eliminated);
  if(eliminated)return `${eliminated} quitte la chaîne après le vote.`;
  if(game.chainVote)return 'Place au vote : à vous de décider qui quitte la chaîne.';
 }
 const summary=showRoundSummary(round);
 if(summary.complete===1&&round.results.length>=4){
  const unique=round.results.find(row=>roundOutcome(round.question,row.result)==='complete');
  if(unique?.name)return `${unique.name} est la seule personne à avoir trouvé la réponse complète !`;
 }
 return null;
}
function assistantCards(){
 if(!game)return [];
 const cards=[];
 const cue=gameMicroCue();
 if(cue)cards.push(['game-micro',{title:'À dire au micro',detail:cue}]);
 const history=game.history||[], round=history.at(-1);
 if(game.phase==='reveal'&&round){
  const summary=showRoundSummary(round), total=round.results.length;
  const progression=roundProgress(history);
  const leader=progression[0];
  const leaders=progression.filter(row=>row.rank===1);
  if(total>=4&&summary.complete/total<=.3)cards.push(['difficulty',{title:'Manche difficile',detail:`${summary.complete} bonnes réponses sur ${total}. Celle-là vous a donné du fil à retordre !`,effect:'suspense'}]);
  if(leaders.length===1&&leader.previousRank>1)cards.push(['leader',{title:'Changement de leader',detail:`${leader.name} passe de la place ${leader.previousRank} à la première.`,effect:'applause'}]);
  const rising=[...progression].sort((a,b)=>b.gain-a.gain)[0];
  if(rising?.gain>=2)cards.push(['rising',{title:'Belle remontée',detail:`${rising.name} gagne ${rising.gain} places.`,effect:'applause'}]);
  if(!game.mountain&&!game.tyrolien&&!game.settings?.bingo&&!game.settings?.survival&&!game.settings?.chain)cards.push(...roundHighlights(history,game.teams));
  const remaining=summary.absent;
  if(remaining>=3)cards.push(['private',{title:'Relance privée',detail:'Invitez tout le groupe à tenter une réponse à la prochaine manche, ou ajustez la difficulté au prochain jeu.',private:true}]);
 }
 if(game.phase==='finished'){
  const ranking=game.mode==='usb'?competitionRanking(Object.values(eveningTotals(game)),row=>row.points):game.eveningRanking||[];
  const awards=game.eveningAwards||eveningDistinctions(saveGameSnapshot(game),ranking);
  const rounds=game.mountain?.roundsPlayed??history.length;
  const leaders=competitionRanking(sorted()).filter(row=>row.rank===1&&row.score>0);
  const singleResult=!game.randomTeams?.length&&!game.mountain&&!game.tyrolien&&!game.settings?.bingo&&!game.settings?.survival&&!game.settings?.chain&&!game.settings?.timelineMode;
  const scoreSummary=singleResult&&leaders.length?` ${leaders.slice(0,3).map(row=>row.name).join(', ')}${leaders.length>3?` et ${leaders.length-3} autres`:''} · ${leaders[0].score} points de jeu${leaders.length>1?' chacun':''}.`:'';
  cards.push(['game-summary',{title:'Bilan de la partie',detail:`${rounds} ${rounds===1?'manche':'manches'} terminée${rounds===1?'':'s'}.${scoreSummary}`}]);
  const music=game.gameMusicPerformance||musicPerformance(history);
  for(const [dimension,title] of [['artist','Artistes'],['genre','Genres'],['decade','Décennies']]){
   const best=music[dimension].filter(row=>row.rounds>=2&&row.total>=6&&row.correct>0)
    .sort((a,b)=>b.rate-a.rate||b.total-a.total)[0];
   if(best)cards.push(['music-'+dimension,{title,detail:`${dimension==='decade'?'Années ':''}${best.name} · ${best.correct} bonnes réponses sur ${best.total} possibilités.`,private:true}]);
  }
  if(ranking.some(row=>row.games))cards.push(['evening-summary',{title:'Bilan de la soirée',detail:`${ranking.filter(row=>row.games).length} participants classés. ${ranking[0].name} · ${ranking[0].points} points de soirée.`}]);
  awards.forEach((award,i)=>cards.push(['award-'+i,{title:award.title,detail:`${award.name} · ${award.detail}`,effect:'applause'}]));
 }
 return cards;
}
function deskAssistant(){
 const cards=assistantCards();
 return `<h2>Assistant local</h2>${cards.length?cards.map(([id,card])=>`<section class="desk-stat"><h3>${esc(card.title)}</h3><p>${esc(card.detail)}</p>
 ${card.private?'':`<button class="btn ghost" data-action="assistant-preview" data-value="${id}">Aperçu TV</button>`}</section>`).join(''):'<p>Les suggestions apparaissent à la révélation et au bilan.</p>'}`;
}
function deskStatistics(){
 const progress=roundProgress(game?.history||[]).filter(row=>row.gain>0).sort((left,right)=>right.gain-left.gain).slice(0,5);
 const music=game?.gameMusicPerformance||musicPerformance(game?.history||[]);
 const cards=deskBroadcastCards();
 return `<h2>Statistiques</h2>${progress.length?`<p>${progress.map(row=>`${esc(row.name)} · +${row.gain} place(s)`).join(' · ')}</p>`:''}${musicOverview(music)}${deskScoreGap()}${deskPrivateTiming()}${cards.length?cards.map(([id,card])=>`<section class="desk-stat">
  <h3>${esc(card.title)}</h3><p>${esc(card.detail)}</p>
  <button class="btn ghost" data-action="show-card" data-value="${id}">Aperçu TV</button></section>`).join(''):'<p>Les statistiques s’affichent pendant la manche.</p>'}
  ${game&&!game.settings?.autoHost?hostRoundStatistics():''}`;
}
function renderDeskSide(){
 const panel=$('.desk-context');
 if(!panel)return;
 const live=$('.desk-live');
 const liveDesk=Boolean($('.desk-shell[data-live-desk]'));
 const privateMode=liveDesk&&Boolean(game?.hostPlayer||game?.settings?.autoHost);
 $('.desk-tabs').hidden=privateMode;
  if(privateMode){
  const {received,total}=deskAnswerCount();
  const summary=`<section class="regie-round-status"><strong>Mode animateur-joueur</strong><p>${received} / ${total} réponses</p><p>Les réponses et le détail musical sont masqués.</p></section>`;
  if(live.deskMarkup!==summary){live.deskMarkup=summary;live.innerHTML=summary;}
  panel.replaceChildren();
  panel.deskMarkup=null;
  panel.hidden=true;
  $('.desk-supplement').hidden=true;
  $('.desk-player-search').hidden=true;
  $('.desk-spectacle').hidden=true;
  return;
 }
 const summary=game?regieRoundStatus()+(liveDesk?'':regieMic()):'';
 if(live.deskMarkup!==summary){live.deskMarkup=summary;live.innerHTML=summary;}
 for(const tab of document.querySelectorAll('.desk-tabs button')){
  tab.setAttribute('aria-pressed',String(tab.dataset.value===(deskTab==='teams'?'participants':deskTab)));
 }
 const supplement=$('.desk-supplement');
 const showTab=deskTab==='show';
 const detailsTab=['round','scores'].includes(deskTab);
 $('.desk-player-search').hidden=deskTab!=='participants';
 panel.hidden=showTab||detailsTab;
 supplement.hidden=!detailsTab;
 $('.desk-spectacle').hidden=liveDesk&&!showTab;
 for(const section of supplement.children)section.hidden=section.dataset.deskDetail!==deskTab;
 if(detailsTab&&!Array.from(supplement.children).some(section=>!section.hidden)){
  panel.hidden=false;
  panel.innerHTML='<p>Aucun détail disponible pour cette manche.</p>';
  panel.deskMarkup=null;
 }
 if(deskTab==='scores')renderDeskScorePages(supplement);
 if(showTab||detailsTab)return;

 let markup;
 if(deskTab==='stats')markup=deskStatistics();
 else if(deskTab==='events'){
  const cards=assistantCards().filter(([,card])=>!card.private);
  markup=`<h2>Événements</h2>${cards.map(([,card])=>`<section class="desk-stat"><h3>${esc(card.title)}</h3><p>${esc(card.detail)}</p></section>`).join('')||'<p>Les événements marquants s’affichent ici.</p>'}`;
 }
 else if(deskTab==='assistant')markup=(game&&liveDesk?regieMic():'')+deskAssistant();
 else if(deskTab==='teams'){
  markup=`<button class="btn ghost" data-action="desk-tab" data-value="participants">Retour aux participants</button>
   ${teamAdmin()||'<p>La composition des équipes est disponible avant la partie et entre deux jeux.</p>'}
   ${previousTeamGames()}${game?.randomTeamAssignments?randomTeamScores():''}`;
 }else{
  const players=deskPlayers();
  const query=deskPlayerFilter.trim().toLocaleLowerCase('fr');
  const filtered=players.filter(player=>String(player.name).toLocaleLowerCase('fr').includes(query));
  const pageSize=5;
  const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
  deskPlayerPage=Math.max(0,Math.min(deskPlayerPage,pages-1));
  const visible=filtered.slice(deskPlayerPage*pageSize,(deskPlayerPage+1)*pageSize);
  const present=new Set(game?.connectedPlayers||[]);
  const phoneMode=game?.mode==='phone';
  const roundLive=['playing','paused','reveal'].includes(game?.phase);
  markup=`<div class="desk-group-title"><h2>Participants</h2>${phoneMode?`<button class="btn ghost" data-action="desk-tab" data-value="teams">Équipes</button>`:''}</div>
   <p class="desk-presence">${players.length} inscrit${players.length===1?'':'s'}${phoneMode?` · ${present.size} connecté${present.size===1?'':'s'} · ${players.filter(player=>!present.has(player.id)).length} déconnectés`:''}</p>
   ${visible.length?`<ul class="desk-players">${visible.map(player=>{
    const responded=game?.answers?.[player.id]?.attempts>0;
    const status=phoneMode&&!present.has(player.id)?(responded?'Déconnecté · a répondu':'Déconnecté'):player.eliminated?'Éliminé':
     roundLive?(responded?'A répondu':game.phase==='reveal'?'Sans réponse':
      phoneMode&&!game.displayedPlayers?.includes(player.id)?'Affichage en attente':game.phase==='paused'?'En pause':'Question affichée'):phoneMode?'Connecté':'Prêt';
    return `<li>${avatarBadge(player)}<strong>${esc(player.name)}</strong><small>${status}</small></li>`;
   }).join('')}</ul>`:players.length?'<p>Aucun pseudo trouvé.</p>':'<p>En attente des inscriptions.</p>'}
    ${pages>1?`<nav class="desk-player-pages" aria-label="Pages des participants">
     <button class="btn ghost" data-action="desk-players-page" data-value="-1" ${deskPlayerPage===0?'disabled':''}>Précédent</button>
     <span>Page ${deskPlayerPage+1} / ${pages}</span>
     <button class="btn ghost" data-action="desk-players-page" data-value="1" ${deskPlayerPage+1===pages?'disabled':''}>Suivant</button></nav>`:''}`;
 }
 if(panel.deskMarkup!==markup){panel.deskMarkup=markup;panel.innerHTML=markup;}
}
function renderDeskScorePages(panel){
 for(const list of panel.querySelectorAll('[data-desk-score-list]')){
  const key=list.dataset.deskScoreList;
  const rows=[...list.children].filter(row=>row.matches('.leaderrow'));
  const size=5;
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const page=deskScorePages[key]=Math.max(0,Math.min(deskScorePages[key],pages-1));
  for(const [index,row] of rows.entries())row.hidden=Math.floor(index/size)!==page;
  let nav=list.querySelector('.desk-player-pages');
  if(!nav){
   nav=document.createElement('nav');
   nav.className='desk-player-pages';
   nav.setAttribute('aria-label',key==='game'?'Pages du classement de la partie':'Pages du classement de la soirée');
   list.append(nav);
  }
  const markup=`<button class="btn ghost" data-action="desk-score-page" data-key="${key}" data-value="-1" ${page===0?'disabled':''}>Précédent</button>
   <span>Page ${page+1} / ${pages}</span>
   <button class="btn ghost" data-action="desk-score-page" data-key="${key}" data-value="1" ${page+1===pages?'disabled':''}>Suivant</button>`;
  if(nav.deskMarkup!==markup){nav.deskMarkup=markup;nav.innerHTML=markup;}
  nav.hidden=pages<2;
 }
}
function deskScoreGap(){
 if(!['reveal','finished'].includes(game?.phase)||game.mountain||game.tyrolien||game.settings?.bingo||game.settings?.survival)return '';
 const order=game.randomTeams?.length?game.randomTeams:sorted().filter(player=>!player.eliminated);
 const [first,second]=order;
 if(!second||!Number.isFinite(first.score)||!Number.isFinite(second.score)||first.score<=0)return '';
 const lead=first.score-second.score;
 const detail=lead>0?`${first.name} devance ${second.name} de ${lead} pt(s)`:`Égalité en tête à ${first.score} pts`;
 return `<p>${esc(detail)}</p>`;
}
function deskPrivateTiming(){
 if(!['reveal','finished'].includes(game?.phase))return '';
 const round=game.history?.at(-1);
 if(!round)return '';
 const {latestResponses}=showRoundSummary(round);
 if(!latestResponses.length)return '';
 return `<p>Dernière(s) réponse(s) chronométrée(s) · ${esc(latestResponses.map(row=>row.name).join(' · '))}</p>`;
}
function distributionMarkup(distribution){
 if(!distribution)return '';
 const labels=['Bonnes','Partielles','Incorrectes','Sans réponse'];
 const total=distribution.reduce((sum,count)=>sum+count,0);
 return `<ul class="show-response-bars">${distribution.map((count,index)=>`<li><span>${labels[index]}</span><span class="show-response-track" aria-hidden="true"><i style="--bar-share:${total?count/total:0}"></i></span><strong>${count}</strong></li>`).join('')}</ul>`;
}
function deskBroadcastCards(){
 if(!game)return [];
 const cards=[];
 const {received,total}=deskAnswerCount();
 if(['playing','paused'].includes(game.phase)&&game.mode==='phone'&&game.input!=='buzzer'){
  cards.push(['answers',{title:'Participation à la manche',detail:`${received} sur ${total} réponses`}]);
 }
 const results=game.history?.at(-1);
 if(['reveal','finished'].includes(game.phase)&&results?.results?.length){
  const summary=showRoundSummary(results);
  if(summary.mean!==null)cards.push(['timing',{title:'Temps des bonnes réponses',detail:`Moyenne ${seconds(summary.mean)} · Médiane ${seconds(summary.median)}`}]);
  cards.push(['round',{title:'Résultats de la manche',detail:`${summary.complete} bonnes sur ${results.results.length} en lice · ${Math.round(100*summary.complete/results.results.length)} %`,distribution:[summary.complete,summary.partial,summary.wrong,summary.absent]}]);
  if(summary.fastest.length){
   cards.push(['fastest',{title:summary.fastest.length===1?'L’Éclair':'Les plus rapides',detail:`${summary.fastest.map(player=>player.name).join(' · ')} · ${seconds(responseElapsed(summary.fastest[0].result))}`}]);
  }
  const streak=sorted().find(player=>player.streak>=3);
  if(streak)cards.push(['streak',{title:'En Feu',detail:`${streak.name} · ${streak.streak} bonnes réponses de suite`}]);
 }
 if(game.phase==='finished'&&game.teams?.length){
  const top=sorted().slice(0,3);
  cards.push(['ranking',{title:'Classement du jeu',detail:top.map(player=>`${player.name} · ${player.score} pts`).join('  /  ')}]);
 }
 return cards;
}
function publishShowCue(effect,{title,detail,distribution}={}){
 const cue=normalizeShowCue({effect,title,detail,distribution});
 if(!cue)return;
 if(game?.mode==='usb'||!room){
  channel.postMessage(cue);
  receiveShowCue(cue);
 }else if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(cue));
 else toast('Attendez la reconnexion à la salle.');
}
function receiveShowCue(message){
 const cue=normalizeShowCue(message);
 if(!cue)return;
 if(role==='host'){
  if(message.visualOnly)return;
  if(!['spotlight','card'].includes(cue.effect))playOnAirCue(cue.effect==='opening'?'final':cue.effect);
  return;
 }
 if(role!=='tv'||cue.distribution&&!['reveal','finished'].includes(game?.phase))return;
 const backdrop=$('#app')?.previousElementSibling;
 if(backdrop?.classList.contains('show-backdrop')&&!backdrop.classList.contains('show-reduced')&&game?.showAnimations!==false){
  const scene=backdrop.hasAttribute('data-alpine-motion')?'alpine-preview':backdrop.dataset.showScene||'plateau';
  triggerStageEvent(backdrop,scene,cue.effect,showQuality);
 }
 clearTimeout(spectacleTimer);
 $('.tv-spectacle-cue')?.remove();
 const node=document.createElement('section');
 node.className='tv-spectacle-cue';
 node.dataset.cue=cue.effect;
 node.toggleAttribute('data-reduced-motion',game?.showAnimations===false);
 node.setAttribute('aria-live','polite');
 const title=document.createElement('strong');
 title.textContent=cue.title;
 node.append(title);
 if(cue.detail){
  const detail=document.createElement('p');
  detail.textContent=cue.detail;
  node.append(detail);
 }
 if(cue.distribution)node.insertAdjacentHTML('beforeend',distributionMarkup(cue.distribution));
 document.body.append(node);
 if(cue.effect==='celebration')celebrate();
 if(['applause','celebration'].includes(cue.effect)&&game?.showAnimations!==false){
  reactAvatars($('#app'),game?.teams?.slice(0,6).map(player=>({id:player.id,motion:cue.effect==='applause'?'applause':'joy'}))||[]);
 }
 spectacleTimer=setTimeout(()=>node.remove(),cue.effect==='card'?6500:3400);
}
function startRequirement({players, plan, teams, minimum, tyrolien}){
 const count=teams?(plan?.groups.length||2):0;
 if(tyrolien&&count>6)return 'Le Tyrolien accepte de 2 à 6 équipes. Réduisez le nombre d’équipes.';
 const required=Math.max(minimum,count);
 if(players<required){
  return `${players} ${players<=1?'joueur':'joueurs'} sur ${required}${count?` pour former ${count} équipes (un joueur minimum par équipe)`:''}.`;
 }
 if(teams&&plan?.mode==='free'){
  const empty=plan.groups.filter(group=>!group.members.length);
  if(empty.length)return 'Équipes sans joueur · '+empty.map(group=>group.name).join(', ');
  if(plan.unassigned.length)return `${plan.unassigned.length} ${plan.unassigned.length===1?'joueur doit encore choisir son équipe':'joueurs doivent encore choisir leur équipe'}.`;
 }
 return '';
}
function startConditions(){
 if(game.mode!=='phone'||game.phase!=='lobby')return '';
 return startRequirement({
  players:game.teams.length, plan:game.teamPlan, teams:game.teamPlay||game.randomTeamCount,
  minimum:Math.max(game.randomTeamCount||0,game.settings?.chain?3:game.settings?.survival||game.mountain?2:1),
  tyrolien:Boolean(game.mountain)
 });
}
function setupStartConditions(){
 if(config.mode!=='phone')return '';
 const minimum=config.musicGame==='chain'?3:['survival','tyrolien'].includes(config.musicGame)?2:1;
 const teams=sharedTeamsSelected(), tyrolien=config.musicGame==='tyrolien';
 const issue=tyrolien&&!teams&&(game?.teams?.length||0)>6?'Au-delà de six joueurs, choisissez les équipes.':startRequirement({players:game?.teams?.length??0,plan:game?.teamPlan,teams,minimum,tyrolien});
 const conditions=tyrolien?(teams?'2 à 6 équipes, avec au moins un joueur dans chacune.':'2 à 6 joueurs en individuel.'):teams?'Au moins un joueur par équipe.':`${minimum} ${minimum===1?'joueur minimum':'joueurs minimum'} pour démarrer.`;
 return `<p class="help">${esc(conditions)}${issue?` <strong>${esc(issue)}</strong>`:''}</p>`;
}
function regieRoundStatus(){
 const phase=game.phase, q=currentQ();
 const windowNow=roundWindow();
 const countingDown=typeof windowNow==='number';
 const issue=phase==='lobby'?startConditions():'';
 const status={
  lobby:issue|| (q?'Les participants sont prêts.':'Préparez le premier jeu.'),
  ready:audioError?'L’extrait n’est pas prêt':'Prêt pour la prochaine manche',
  playing:countingDown?'Décompte':windowNow==='closed'?'Réponses closes':game.input==='buzzer'?'Buzzers ouverts':'Réponses ouvertes',
  paused:'En pause', buzzed:'Buzz reçu · validez la réponse',
  reveal:'Révélation', finished:'Résultats'
 }[phase];
 const nextAction=busy?'Attendez la fin de la vérification audio.':{
  lobby:issue?'Terminez l’inscription ou la répartition des équipes.':q?'Démarrer la première manche.':'Choisir et préparer un jeu.',
  ready:audioError?'Réessayer l’extrait ou passer à la manche suivante.':game.settings?.autoHost?'Lancement automatique dès que l’extrait est prêt.':'Lancer la manche quand le son est prêt.',
  playing:countingDown?'Attendez la fin du décompte.':windowNow==='closed'?'Attendez la révélation.':regieLiveInstruction(game),
  paused:'Reprendre la manche quand les joueurs sont prêts.',
  buzzed:'Valider la réponse entendue.',
  reveal:game.chainVote?'Clore le vote après réception des bulletins.':game.mountain?.phase==='vote'?'Attendez la fin du vote d’attaque.':game.nextAt?'La suite est programmée.':'Choisir la suite après le verdict.',
  finished:'Choisir le prochain jeu ou clôturer la soirée.'
 }[phase];
 const live=['playing','paused','buzzed'].includes(phase);
 const available=game.mode==='phone'&&game.input!=='buzzer'&&live;
 const pending=available?game.teams.filter(player=>!player.eliminated&&!game.answers?.[player.id]?.attempts):[];
 const {received,total}=deskAnswerCount();
 const participants=deskPlayers();
 const connectedCount=participants.filter(player=>game.connectedPlayers?.includes(player.id)).length;
 const displayWaiting=windowNow==='open'&&game.mode==='phone'?
  pending.filter(player=>game.connectedPlayers?.includes(player.id)&&!game.displayedPlayers?.includes(player.id)).length:0;
 return `<section class="regie-round-status"><strong role="status">${esc(busy?'Vérification de l’extrait…':status)}</strong>
 ${q&&phase!=='lobby'&&phase!=='finished'?`<span>Manche ${questionNumber()}</span>`:''}
 ${live?timerMarkup():''}
 <p>${participants.length} ${game.mode==='phone'?`inscrit(s) · ${connectedCount} connecté(s)`:'équipe(s)'}</p>
 ${game.mode==='phone'&&game.network?`<p class="mini">${Math.max(0,participants.length-connectedCount)} absent(s) · ${game.network.reconnects} reconnexion(s) · ${game.network.tv} TV · ${game.network.errors} incident(s)</p>`:''}
 ${available?`<p><strong>${received} / ${total} réponses</strong> · ${pending.length} en attente</p>`:''}
 ${nextAction?`<p class="mini" data-regie-next><strong>Prochaine action</strong> · ${esc(nextAction)}</p>`:''}
 ${displayWaiting?`<p class="mini">Affichage non confirmé · ${displayWaiting} joueur(s)</p>`:''}
 </section>`;
}
function pauseControl(phase){
 if(phase!=='playing'&&!(game.mountain?.phase&&phase==='reveal'))return '';
 if(phase==='playing'&&roundNow()<game.startAt)return '<p class="mini">Pause disponible à la fin du décompte.</p>';
 return '<button class="btn ghost full" data-action="pause">Mettre en pause</button>';
}
function regieMic(){
 if(game.phase==='paused')return '<section class="regie-mic"><h3>À dire au micro</h3><p>On fait une courte pause. Je vous annonce la reprise.</p></section>';
 if(game.phase!=='reveal'||game.history?.at(-1)?.question.id!==currentQ()?.id)return '';
 const broadcast=new Map(deskBroadcastCards());
 const assistant=new Map(assistantCards());
 const ranking=sorted().filter(player=>!player.eliminated);
 const tied=ranking.filter(player=>player.score>0&&player.score===ranking[0].score);
 const tie=tied.length>1?{detail:`${tied.slice(0,4).map(player=>player.name).join(', ')}${tied.length>4?` et ${tied.length-4} autres`:''} à égalité en tête avec ${tied[0].score} points.`}:null;
 const ideas=[assistant.get('game-micro'),broadcast.get('fastest'),tie||assistant.get('leader')||assistant.get('rising'),broadcast.get('streak'),assistant.get('difficulty')].filter(Boolean).slice(0,2);
 return ideas.length?`<section class="regie-mic"><h3>À dire au micro</h3>${ideas.map(idea=>`<p>${esc(idea.detail||idea.title)}</p>`).join('')}${assistant.has('game-micro')?'<button class="btn ghost" data-action="assistant-preview" data-value="game-micro">Aperçu TV</button>':''}</section>`:'';
}
function regieGameStats(q){
 const phase=game.phase;
 if(!q||!['playing','paused','reveal'].includes(phase))return '';
 if(game.settings?.bingo)return bingoNearPalier();
 if(game.settings?.survival){
  const {active,outcomes,answers}=survivalPlayers();
  return `<details class="regie-game-stats"><summary>${active.length} en lice · ${game.teams.length-active.length} éliminés</summary>
   ${survivalRoster(game.teams,outcomes,{regie:true,answers})}</details>`;
 }
 if(game.mountain){
  const mountain=game.mountain;
  const active=mountain.teams.filter(team=>!team.eliminated);
  const positions=active.map(team=>`${esc(team.name)} · ${team.position===mountain.levels?'à une montée de la chute':`palier ${team.position}/${mountain.levels}`}`);
  const attacker=active.find(team=>team.id===mountain.beneficiary);
  const attack=attacker&&['vote','result'].includes(mountain.phase)?`Attaque de ${esc(attacker.name)} · Cibles possibles · ${active.filter(team=>team!==attacker).map(team=>esc(team.name)).join(', ')}`:
   mountain.bonuses?`Séries d’attaque · ${active.map(team=>`${esc(team.name)} ${team.streak||0}/4`).join(' · ')}`:'';
  return `<p>${positions.join(' · ')}</p>${attack?`<p>${attack}</p>`:''}`;
 }
 if(game.settings?.timelineMode&&game.timelinePlacements?.index===game.index){
  const counts=Object.entries(game.timelinePlacements.counts).sort(([a],[b])=>a-b);
  return `<p>Placements${game.settings.timelineMode==='individual'?' sur les frises personnelles':''} · ${counts.map(([slot,count])=>`Position ${Number(slot)+1} · ${count}`).join(' / ')}</p>`;
 }
 if(q.target==='coverChoice'&&phase==='reveal'){
  const responses=Object.values(game.answers||{});
  return `<p>Bonne pochette · <strong>${esc(q.answer)}</strong></p><p>Votes par image · ${q.options.map(option=>`${esc(option)} · ${responses.filter(row=>row.selectedCover===option).length}`).join(' / ')}</p>`;
 }
 return '';
}

function audioIntroNotice(){
 const intro=desk.excerptAnalysis?.leadingSilence;
 return audioReady&&desk.id===currentQ()?.id&&intro>=.75?
  `<p class="help">Début très calme sur ${intro.toFixed(1).replace('.',',')} s. Introduction conservée.</p>`:'';
}
function hostPlayerSelector(){
 if(role!=='host'||!game||game.mode!=='phone'||!['lobby','finished'].includes(game.phase))return '';
 return `<section class="host-player-picker"><h3>L’animateur joue-t-il aussi ?</h3><p class="help">Désignez votre pseudo après avoir rejoint la soirée sur votre téléphone.</p><div class="row"><button class="btn ghost" data-action="host-player-select" data-value="" aria-pressed="${!game.hostPlayer}">Animateur uniquement</button>${game.teams.map(t=>`<button class="btn ghost" data-action="host-player-select" data-value="${esc(t.id)}" aria-pressed="${game.hostPlayer===t.id}">${esc(t.name)}</button>`).join('')}</div></section>`;
}
function hostPlayerStudio(){
 const ph=game.phase;const {received,total}=deskAnswerCount();const name=game.teams.find(t=>t.id===game.hostPlayer)?.name||'Animateur';
 const labels={lobby:'Prêt à démarrer',ready:'Préparation',playing:'À vous de jouer',paused:'Pause',reveal:'Verdict sur la TV',finished:'Partie terminée'};
 return `<main class="host-player-studio"><section class="control"><span class="eyebrow">RÉGIE · MODE JOUEUR</span><h1>${esc(name)}</h1><p role="status">${labels[ph]||''}</p><p>Les réponses et le détail des extraits sont masqués.</p>${['playing','paused','reveal'].includes(ph)?`<h2>Manche ${questionNumber()}</h2>${timerMarkup()}<p>${received} / ${total} réponses</p>`:''}${ph==='lobby'?hostPlayerSelector()+teamAdmin()+timelineControls(ph):''}${['lobby','ready'].includes(ph)?`<button class="btn primary full" data-action="play" ${busy||Boolean(startConditions())?'disabled':''}>Démarrer</button>`:''}${pauseControl(ph)}${ph==='paused'?'<button class="btn primary full" data-action="resume">Reprendre</button>':''}${ph==='playing'?'<button class="btn ghost" data-action="reveal">Révéler maintenant</button>':''}${ph==='reveal'&&game.mountain?.phase!=='vote'?`<button class="btn primary" data-action="${game.chainVote?'chain-close-vote':'next'}">${game.chainVote?'Clore le vote':'Suivant'}</button>`:''}${roundExitControls(ph,currentQ())}${ph==='finished'?hostPlayerSelector()+nextGameActions():''}${audioError?'<p role="alert">Vérifiez la sortie audio ou choisissez un autre extrait.</p>':''}</section></main>`;
}
function hostPlayerCommands(){
 if(game?.hostPlayer!==teamId||!game.hostPlayerControl)return '';
 const control=game.hostPlayerControl;
 const label=control.action==='reveal'?'Tout le monde a répondu · révéler':control.action==='close-vote'?'Tous les votes reçus · dépouiller':'Extrait suivant';
 return `<aside class="host-player-command"><span class="eyebrow">ANIMATEUR</span><button class="btn primary full" data-action="host-player-advance" data-not-before="${Number(control.notBefore)||0}" ${roundNow()<control.notBefore?'disabled':''}>${label}</button></aside>`;
}
function automaticStudio(){
 const phase=game.phase;
 const {received,total}=deskAnswerCount();
 const status={
  lobby:'En attente des participants',ready:audioError?'Lancement automatique en attente':'Préparation de la prochaine manche',
  playing:'À vous de jouer',paused:'Partie en pause',reveal:'Réponse révélée sur la TV',finished:'Partie terminée'
 }[phase];

 return `<main class="studio regie-studio automatic-safe-studio"><section class="control regie-controls">
 <h2>Je joue aussi</h2><p role="status">${status||''}</p>
 ${['playing','paused','reveal'].includes(phase)?`<p>Manche ${questionNumber()} · ${received} / ${total} réponses</p>${timerMarkup()}`:''}
 ${phase==='lobby'?hostPlayerSelector()+`<div class="automatic-invite">${invitationMarkup()}<button class="btn ghost" data-action="copy-link">Copier le lien d’invitation</button><p>${game.teams.length} participant(s) · Rejoins la soirée sur ton téléphone.</p></div>${teamAdmin()}`:''}
 <p class="help">Les réponses restent masquées ici. Garde cet onglet ouvert pour diffuser les extraits.</p>
 ${audioError?`<p role="alert">${esc(audioError)}</p>`:''}
 ${audioIntroNotice()}
 ${['lobby','ready'].includes(phase)?`<button class="btn primary" data-action="play" ${busy||Boolean(startConditions())?'disabled':''}>${busy?'Chargement de l’extrait…':phase==='lobby'?'Démarrer la première manche':audioError?'Réessayer l’extrait':'Lancer la manche'}</button>`:''}
 ${pauseControl(phase)}
 ${phase==='paused'?'<button class="btn primary" data-action="resume">Reprendre</button>':''}
 ${phase==='reveal'&&game.mountain?.phase!=='vote'?`<details class="automatic-rescue"><summary>Commandes de secours</summary><button class="btn ghost" data-action="${game.chainVote?'chain-close-vote':'next'}">${game.chainVote?'Clore le vote':'Manche suivante'}</button></details>`:''}
 ${roundExitControls(phase,currentQ())}${phase==='finished'?nextGameActions():''}
 </section></main>`;
}
function studio(){if(game?.settings?.autoHost)return automaticStudio();if(!game)return '<div class="empty">Aucune partie en cours.</div>';const q=currentQ(),ph=game.phase,wanted=q?targets(q):[],claimed=game.claimed||{};return `<main class="studio regie-studio"><section class="control regie-controls">
 <div class="desk-group-title"><h2>${esc(MUSIC_GAMES.find(([id])=>id===game.musicGame)?.[1]||'Jeu')}</h2>${showControlStatus()}</div>${hostPlayerSelector()}
 ${audioIntroNotice()}
 <div data-desk-detail="round">${regieGameStats(q)}${rehearsalControls()}</div>
 <h3>${ph==='lobby'?'Tout le monde est là ?':ph==='finished'?'Quelle soirée !':'À vous les commandes'}</h3>${game.mode==='phone'&&ph==='lobby'?`<p class="help">Partagez le code avec les joueurs.</p>${invitationMarkup()}<button class="btn ghost full" data-action="copy-link">Copier le lien d’invitation</button>`:''}${!['lobby','finished'].includes(ph)?`<div class="answerbox"><small>RÉPONSE · ANIMATEUR</small><strong>${esc(targets(q)[0]==='answer'&&q.target!=='coverChoice'&&q.target!=='timeline'?q.answer:q.title||q.answer)}</strong>${q.artist?`<br>${esc(q.artist)}`:''}</div>`:''}${timelineControls(ph)}${q&&['lobby','ready'].includes(ph)?`<button class="btn primary full" data-action="play" ${busy||Boolean(startConditions())?'disabled':''}>${busy?'Chargement de l’extrait…':'▶ '+(ph==='lobby'?'Démarrer la première manche':(q?.kind==='question'?'Afficher la question':'Lancer l’extrait'))}</button>`:''}${ph==='buzzed'?`${wanted.length===2?`<div class="judge-grid"><button class="btn good" data-action="v2-judge" data-value="title" ${claimed.title?'disabled':''}>✓ Titre</button><button class="btn good" data-action="v2-judge" data-value="artist" ${claimed.artist?'disabled':''}>✓ Artiste</button></div><button class="btn good full" data-action="good">✓ Les deux</button>`:'<button class="btn good full" data-action="good">✓ Bonne réponse</button>'}<button class="btn bad full" data-action="bad">✕ Mauvaise réponse</button>`:''}${isProgressive(game,q)&&['playing','paused'].includes(ph)&&(game.listenStep||0)<3?`<button class="btn lime full" data-action="listen-more">Écouter ${LISTEN_STEPS[(game.listenStep||0)+1]} secondes →</button>`:''}${pauseControl(ph)}${ph==='paused'?'<button class="btn lime full" data-action="resume">▶ Reprendre</button>':''}${!game.settings?.timelineMode&&game.mountain?.pausedReveal===undefined&&['playing','buzzed','paused'].includes(ph)?`<button class="btn ghost full" data-action="reveal" ${(game.musicGame==='blind'||game.settings?.bingo||game.settings?.survival||game.settings?.chain||game.mountain||['coverChoice','coversQuiz','soundtrack'].includes(q?.target))&&ph==='playing'&&roundNow()<game.startAt?'disabled':''}>Révéler et terminer la manche</button>`:''}${ph==='reveal'&&game.mountain?.phase!=='vote'?`<button class="btn primary full" data-action="${game.chainVote?'chain-close-vote':'next'}">${game.chainVote?'Clore le vote':game.mountain?(game.mountain.winner?'Le podium 🏆':game.mountain.beneficiary&&game.mountain.phase==='result'?'Lancer l’attaque':'Question suivante →'):game.survivalWinner||game.index+1>=(game.questions?.length||game.total)?'Le podium 🏆':game.settings?.timelineMode?'Extrait suivant →':'Question suivante →'}</button>${game.nextAt?`<p class="mini">La suite arrive automatiquement après ${Math.max(q?.target==='soundtrack'?6:0,game.settings?.autoNextSeconds||8)} secondes.</p>`:''}`:''}${ph==='lobby'?'<button class="btn lime full" data-action="new-game">'+(q?'Choisir le jeu suivant':'Choisir le premier jeu')+'</button>':''}${roundExitControls(ph,q)}${Object.keys(claimed).length?`<p class="mini">${claimed.title?'✓ Titre trouvé ':''}${claimed.artist?'✓ Artiste trouvé':''}</p>`:''}<section data-desk-detail="scores"><h2>Classement de la partie</h2><div data-desk-score-list="game">${leaderboard()}</div>${eveningRanking()}${game.teams.length?'<button class="textbtn" data-action="adjust">Ajuster un score</button>':''}${game.history?.length?'<button class="textbtn full" data-action="v2-history">Voir le détail des manches →</button>':''}</section></section><details data-desk-detail="round" class="regie-round-details" open><summary>Détail de la manche</summary>${game.settings?.bingo?bingoDesk():hostRound(q,ph)}</details>${game.mode==='usb'?`<div data-desk-detail="round" class="keytips">${game.teams.map(t=>`<strong>[${esc(t.key)}]</strong> ${esc(t.name)}${game.blocked?.includes(t.id)?' · bloqué':''}`).join(' · ')}<br>Gardez la fenêtre du PC active pour recevoir les buzzers.</div>`:''}${audioError?`<div class="catalog-message">${esc(audioError)}</div>`:''}${q?.provider?'<p data-desk-detail="round" class="media-notice">Extrait Deezer diffusé par le PC animateur. Le titre complet est accessible après la révélation.</p>':''}${ph==='finished'?nextGameActions():''}</main>`;}
function avatarMotions(reaction){
 const round=game.history?.at(-1);
 const revealed=game.phase==='reveal'&&round?.index===game.index;
 if(game.phase==='finished'&&reaction?.kind==='podium'){
  const winners=game.survivalWinner?[{id:game.survivalWinner}]:reaction.players;
  return winners.filter(player=>role!=='player'||player.id===teamId).slice(0,6).map(player=>({id:player.id,motion:'victory'}));
 }
 if(!revealed)return reaction?.kind==='correct'?(reaction.players||[]).filter(player=>role!=='player'||player.id===teamId)
  .slice(0,6).map(player=>({id:player.id,motion:'joy'})):[];
 const rows=role==='player'?round.results.filter(row=>row.id===teamId):
  [...round.results].sort((a,b)=>b.result.total-a.result.total);
 const motions={complete:'joy',partial:'surprise',wrong:'disappointment'};
 return rows.map(row=>({id:row.id,motion:motions[roundOutcome(round.question,row.result)]}))
  .filter(row=>row.motion).slice(0,6);
}
function showTVReaction(reaction){
 const stage=$('.tv-shell .stage');
 if(!stage||!reaction||game?.showAnimations===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 stage.animate([
  {boxShadow:'inset 0 0 0 transparent'},
  {boxShadow:`inset 0 0 5rem ${reaction.kind==='wrong'?'#ff8d8466':'#e7a74d88'}`},
  {boxShadow:'inset 0 0 0 transparent'}
 ],{duration:950,easing:'ease-out'});
}
function tvAudioButton(){
 if(role!=='tv')return '';
 const enabled=tvAudioEnabled&&tvAudioOwner===tvInstanceId;
 return `<button class="btn ghost tv-quality-toggle" data-action="tv-quality" title="Modifier la qualité graphique de cet écran">${{light:'Léger',standard:'Standard',spectacular:'Spectacle'}[showQuality]}</button><button class="btn ghost tv-audio-toggle" data-action="tv-audio" aria-pressed="${enabled}">${enabled?'Son TV activé · désactiver':'Activer et tester le son TV'}</button>`;
}
function tvLobbyPresentation(){
 const phase=game?.phase;
 if(!game||['lobby','finished'].includes(phase)){
  const preview=room?game?.showPreview:localLobbyPreview;
  if(preview)return preview;
  if(!game||phase==='lobby'&&!currentQ()&&!game?.mountain)return {stage:'welcome'};
 }
 if(phase==='paused'&&!game.mountain&&!game.tyrolien)return {stage:'break'};
 return null;
}
function tvInvitation(){
 if(!room||game?.mode!=='phone')return '';
 const count=game.teams?.length??game.tyrolien?.participants?.length??0;
 return `<aside class="show-tv-invite" aria-label="Rejoindre la soirée">${invitationMarkup(room,true)}
  <span>${count} inscrit${count===1?'':'s'}</span></aside>`;
}
// The canvas-level overlay survives changes of game markup, including karaoke and Tyrolien.
function syncTVInvitation(root,mode){
 const existing=document.querySelector('[data-tv-join-overlay]');
 root.toggleAttribute('data-waiting-invite',mode==='waiting');
 if(!mode){existing?.remove();return;}
 const markup=invitationMarkup(room,true);
 if(!existing||existing.dataset.code!==room){
  existing?.remove();
  const panel=document.createElement('aside');
  panel.dataset.tvJoinOverlay=mode;panel.dataset.code=room;
  panel.setAttribute('aria-label','Rejoindre la soirée');
  panel.innerHTML='<span class="tv-join-heading">Rejoignez la soirée</span>'+markup;
  document.body.append(panel);
 }else existing.dataset.tvJoinOverlay=mode;
}
function lobbyCast(){
 const players=game?.teams||[];
 const recent=players.slice(-6);
 return recent.length?`<div class="lobby-cast" aria-label="Participants">
  ${recent.map((player,index)=>`<div class="lobby-portrait"><span class="lobby-medallion">${avatarBadge(player)||
   `<span class="lobby-fallback" aria-hidden="true">${icons[index]}</span>`}</span><strong>${esc(player.name)}</strong></div>`).join('')}
  ${players.length>recent.length?`<span class="lobby-more">+ ${players.length-recent.length}</span>`:''}
 </div>`:'';
}
function lobbyScreen(presentation){
 const {stage:moment,game:gameId}=presentation;
 const selected=MUSIC_GAMES.find(([id])=>id===gameId);
 const title=moment==='welcome'?'Le Grand Soir':moment==='break'?'Entracte':moment==='cast'?'Les participants':selected?.[1];
 const detail=moment==='break'?'La manche reprend au signal de la régie.':
  moment==='world'?showVenue({musicGame:gameId,phase:'ready',showPreview:presentation}):'';
 const rules=moment==='rules'?gameRuleSummary(gameId):'';
 const count=game?.teams?.length||0;
 return `<main class="lobby-tv" data-lobby-moment="${moment==='rules'?'world':moment}" data-lobby-arrivals="${moment==='welcome'&&count>0}" data-rules="${moment==='rules'}">
  <div class="lobby-tv-actions">${tvAudioButton()}<button class="btn lobby-tv-fullscreen" data-action="fullscreen">⛶ Plein écran</button></div>
  <div class="lobby-tv-title">${moment==='welcome'?'<span class="eyebrow">DÉCLIC PARTY</span>':''}
   <h1>${esc(title)}</h1>${detail&&detail.trim().toLocaleLowerCase('fr')!==String(title||'').trim().toLocaleLowerCase('fr')?`<p>${esc(detail)}</p>`:''}
   ${moment==='cast'?`<p>${count} participant${count===1?'':'s'}</p>`:''}</div>${rules?`<div class="lobby-rule-block"><span class="lobby-rule-label">PRINCIPE DU JEU</span><p class="lobby-rule-summary">${esc(rules)}</p>${ruleDemoMarkup(gameId)}</div>`:''}
  ${!['world','rules'].includes(moment)?lobbyCast():''}
  ${['welcome','cast'].includes(moment)&&game?.phase==='lobby'?tvInvitation():''}
 </main>`;
}
// Keep the actual map attached to the document during updates of the same verdict.
function patchAlpineMarkup(root,markup,oldMap){
 const template=document.createElement('template');template.innerHTML=markup;
 const fresh=template.content.querySelector('.ty-live-map');
 if(!fresh||oldMap.dataset.mapKey!==fresh.dataset.mapKey||root.firstElementChild!==lastTvRoot)return false;
 let old=oldMap,next=fresh;
 while(old.parentElement&&next.parentElement){
  const parent=old.parentElement,replacement=next.parentElement;
  if(parent.tagName!==replacement.tagName)return false;
  const sides=(node)=>{const children=[...node.parentElement.children],i=children.indexOf(node);return [children.slice(0,i),children.slice(i+1)];};
  const [before,after]=sides(old),[newBefore,newAfter]=sides(next);
  if(before.map(n=>n.outerHTML).join('')!==newBefore.map(n=>n.outerHTML).join('')){before.forEach(n=>n.remove());for(const node of newBefore)parent.insertBefore(node,old);}
  if(after.map(n=>n.outerHTML).join('')!==newAfter.map(n=>n.outerHTML).join('')){after.forEach(n=>n.remove());parent.append(...newAfter);}
  old=parent;next=replacement;
 }
 return old===root.firstElementChild;
}
function tvScreen(){
 const presentation=tvLobbyPresentation();
 if(presentation)return lobbyScreen(presentation);
 const live=game?.phase==='playing';
 const alpine=game?.mountain?.teams?.length&&['playing','ready','reveal','paused','buzzed','finished'].includes(game.phase);
 const finished=game?.phase==='finished';
 const alpineFinal=alpine&&finished;
 const scores=mountainStats()+scorebar()+eveningRanking({expanded:finished?false:undefined});
 const finalScores=finished?`<details class="game-ceremony-scores" data-game="${esc(game.gameId||game.musicGame)}">
  <summary>Classements</summary><section><h2>Classement de la partie</h2>${scores}</section></details>`:'';

 return `<main class="tv-shell${alpine?' ty-full-show':''}${finished?' tv-game-ceremony':''}" data-ty-phase="${esc(game?.phase)}"><div class="row tv-toolbar">${brand()}<span class="right show-venue">GRAND SOIR · ${showVenue(game,wheel,ceremony)}</span><button class="btn" data-action="fullscreen">⛶ Plein écran</button>${tvAudioButton()}</div>${live?'<aside class="tv-live-round" aria-label="Suivi de la manche" data-tv-live-round></aside>':''}<section class="stage ${game?.mountain?'mountain-stage':''} ${game?.phase==='playing'?'playing':''}">${game?.mountain?mountainMarkup():''}${alpineFinal?'':stage()}
 ${game?.phase==='lobby'?tvInvitation():''}</section>${finished?finalScores:alpine?`<details class="ty-live-individual"><summary>Classements et statistiques</summary><div>${scores}</div></details>`:scores}</main>`;
}
const avatarCollections=[
 ['Les icônes du studio',[
  ['🪩','Boule disco'],['📼','Cassette'],['🔊','Enceinte'],['🎸','Guitare'],
  ['🎙️','Micro'],['🎧','Casque'],['📻','Radio'],['🎹','Clavier']
 ]],
 ['Les instruments',[
  ['🥁','Batterie'],['🎷','Saxophone'],['🎺','Trompette'],['🎻','Violon'],
  ['🪗','Accordéon'],['🪕','Banjo'],['🪘','Congas'],['🪇','Maracas']
 ]],
 ['Les stars du festival',[
  ['🕺','Danseur disco'],['💃','Danseuse de salsa'],['🤖','Robot DJ'],['👽','DJ cosmique'],
  ['🦄','Licorne pop'],['🦊','Renard rock'],['🐙','Poulpe percussionniste'],['🦜','Perroquet tropical']
 ]],
 ['Les coulisses du cinéma',[
  ['🎬','Clap'],['📽️','Projecteur'],['🍿','Pop-corn'],['🎭','Masques'],
  ['🎞️','Pellicule'],['🎩','Magicien'],['👻','Fantôme'],['🕵️','Détective']
 ]],
 ['Les effets de scène',[
  ['⚡','Éclair'],['🔥','Flamme'],['🚀','Fusée'],['🌈','Arc-en-ciel'],
  ['⭐','Étoile'],['🛸','Soucoupe'],['🎆','Feu d’artifice'],['🎉','Canon à confettis']
 ]]
];
const showAvatars=avatarCollections.flatMap(([collection,avatars],group)=>
 avatars.map(([icon,name])=>({icon,name,group}))
);
function avatarBadge(player){
 const avatar=showAvatars[player?.avatar];
 return avatar?`<span class="show-avatar" data-avatar="${player.avatar}" data-collection="${avatar.group}"${player.id?` data-avatar-player="${esc(player.id)}"`:''} role="img" aria-label="${avatar.name}">${avatar.icon}</span>`:'';
}
function avatarPicker(){
 return `<fieldset class="avatar-picker"><legend>Votre avatar · 40 choix</legend>
   <label><input type="radio" name="avatar" value="random" checked><span>Au hasard</span></label>
   ${avatarCollections.map(([name],group)=>`<details ${group===0?'open':''}>
    <summary>${name}</summary><div class="avatar-grid">
    ${showAvatars.map((avatar,index)=>avatar.group===group?
     `<label><input type="radio" name="avatar" value="${index}" aria-label="${avatar.name}"><span>${avatarBadge({avatar:index})}<small>${avatar.name}</small></span></label>`:'').join('')}
    </div></details>`).join('')}
 </fieldset>`;
}
function joinScreen(){
 return `<main class="phone-shell player-entry">
  <div class="brand"><span aria-hidden="true">ϟ</span>Déclic Party</div>
  <section class="joincard">
   <h1>Rejoindre la soirée</h1>
   <form id="join-form" aria-describedby="join-message">
    <p id="join-message" role="status" aria-atomic="true">${esc(joinMessage)}</p>
    <label class="field-label" for="join-code">Code de la soirée</label>
    <input id="join-code" name="code" required minlength="8" maxlength="8" autocapitalize="characters" spellcheck="false" placeholder="EX. ABCD2345" value="${esc(room||'')}" autocomplete="off">
    <label class="field-label" for="join-name">Pseudo affiché sur la TV</label>
    <input id="join-name" name="name" required maxlength="24" placeholder="Ex. Renard rock" autocomplete="nickname">
    <details class="join-avatars"><summary>Choisir un avatar</summary>${avatarPicker()}</details>
    <button class="btn primary full" type="submit">Rejoindre la soirée →</button>
   </form>
  </section>
  <p class="caption">Le son est diffusé dans la salle.</p>
 </main>`;
}
function updateJoinForm(message='',focus){
 joinMessage=message;
 const form=$('#join-form');
 if(!form)return;
 const button=form.querySelector('button[type="submit"]');
 button.disabled=busy;
 button.textContent=busy?'Connexion…':'Rejoindre la soirée →';
 form.querySelector('#join-message').textContent=message;
 if(focus)form.elements[focus].focus();
}
function timelineInterval(previous,card){
 return previous&&card
  ?(previous.year===card.year?`En ${card.year}`:`Entre ${previous.year} et ${card.year}`)
  :card?`Avant ou en ${card.year}`:previous?`En ${previous.year} ou après`:'Placer ici';
}
function timelineList(cards=[],slots=[],revealedId){
 return `<ol class="music-timeline chronoscope-timeline">${Array.from({length:cards.length+1},(_,index)=>{
  const previous=cards[index-1],card=cards[index];
  const interval=timelineInterval(previous,card);
  const button=slots.includes(index)?`<button class="option" data-action="answer" data-value="${index}">${interval}</button>`:'';
  if(!card&&!button)return '';
  return `<li>${button}${card?`<p${role==='tv'?` data-tv-timeline-card="${esc(card.id)}"`:''}${revealedId&&card.id===revealedId?' class="chronoscope-revealed"':''}>${role==='tv'? `<strong class="chronoscope-year">${card.year}</strong><span class="chronoscope-song">${esc(card.title)}<small>${esc(card.artist)}</small></span>`:`<strong>${card.year}</strong> · ${esc(card.title)}<br><small>${esc(card.artist)}</small>`}</p>`:''}</li>`;
 }).join('')}</ol>`;
}
const jokerLabels={
 double:['✖️ Double points','Double les points de votre prochaine bonne réponse.'],
 half:['🎯 50/50','Retire une partie des mauvaises propositions.'],
 retry:['🃏 Seconde chance','Permet une seconde réponse après une erreur.'],
 shield:['🛡️ Bouclier','Protège votre prochaine vie perdue.'],
 life:['❤️ Vie supplémentaire','Récupère une vie si vous êtes encore en course.'],
 decade:['📅 Indice décennie','Affiche la décennie de sortie du titre.']
};
function jokerPanel(){
 const joker=game.joker;
 if(!joker)return '';
 const description=jokerLabels[joker.held];
 const ready=game.phase==='playing'&&roundNow()>=game.startAt&&roundNow()<game.endAt;
 const available=ready&&(joker.held==='retry'?joker.canRetry:!game.me?.attempts);
 return `<aside class="control joker-panel" aria-label="Joker">
 ${joker.decade?`<p>Indice · années ${joker.decade}</p>`:''}
 ${description?`<strong>${description[0]}</strong><p>${description[1]}</p>
 <button class="btn lime" data-action="joker" ${available?'':'disabled'}>Utiliser mon joker</button>`:
 `<small>Joker · ${joker.correct}/4 bonnes de suite · ${joker.fastest}/2 premières places</small>`}
 </aside>`;
}
function timelinePhone(){
 const phase=game.phase,q=currentQ(),result=game.timelineResult;
 const now=roundNow();
 const canAnswer=phase==='playing'&&now>=game.startAt&&now<game.endAt&&!game.me?.attempts;
 const collective=game.timelineMode==='collective';
 const label=collective?'Frise collective':'Frise individuelle';
 const feedback=game.me?.attempts
  ?(game.me.correct?'✓ Bien placé !':'✗ Placement incorrect')
  :'Sans réponse';
 return `<main class="phone-shell ${phase==='playing'?'phone-question phone-timeline':''}"><div class="row">${brand()}<span class="phone-game-label">${label}</span>${phoneScore({showPoints:phase==='finished'})}</div><section class="stage"><div class="stage-content">
 <h1>${phase==='lobby'?'En attente de l’animateur':phase==='paused'?'Pause':phase==='reveal'?esc(q.title)+' · '+q.year:phase==='finished'?'Votre frise finale':q?.prompt||'Placez la chanson'}</h1>
 ${phase==='playing'&&game.me?.attempts?'<p role="status">Réponse enregistrée.</p>':''}
 ${phase==='reveal'?`<p>${esc(q.artist||'')}</p><p role="status" class="timeline-verdict ${game.me?.correct?'is-correct':'is-wrong'}">${feedback}</p>`:''}
 ${phase==='finished'&&game.timelineReview?.length?`<ol class="timeline-review">${game.timelineReview.map(song=>`<li data-status="${song.status}"><strong>${song.status==='reference'?'◆':song.status==='correct'?'✓':'✗'} ${song.year} · ${esc(song.title)}</strong><small>${esc(song.artist||'')}${song.status==='reference'?' · Référence':''}</small></li>`).join('')}</ol>`:timelineList(game.timelineCards,canAnswer?game.timelineSlots:[])}
 ${phase==='playing'?timerMarkup():''}
 ${result?`<p>Votre place · ${result.rank}</p><p>${result.correct} bonnes réponses sur ${result.total} · ${result.total?Math.round(100*result.correct/result.total)+' %':'—'}</p>`:''}
 </div></section>${game.mountain?mountainMarkup():''}${mountainStats()}${jokerPanel()}${eveningRanking()}</main>`;
}
function chronoscopeTVVerdict(q){
 const cards=game.timelineCards||[];
 const placed=cards.findIndex(card=>card.id===q.id);
 if(placed<0)return '';
 const neighbors=cards.slice(Math.max(0,placed-1),placed+2);
 const previous=cards.filter((_,index)=>index!==placed);
 const counts=game.collectivePlacements||(game.timelinePlacements?.index===game.index?game.timelinePlacements.counts:{});
 const votes=Object.entries(counts).filter(([slot,count])=>Number.isInteger(Number(slot))&&Number(slot)>=0&&Number(slot)<=previous.length&&Number.isInteger(count)&&count>0)
  .sort(([a,x],[b,y])=>y-x||Number(a)-Number(b));
 const total=votes.reduce((sum,[,count])=>sum+count,0);
 const additional=votes.slice(4);
 const otherVotes=additional.reduce((sum,[,count])=>sum+count,0);
 return `<div class="chronoscope-verdict-tv stage-content">
  ${tvTrackHeader(q,'Chronoscope · Verdict','chronoscope-verdict-title')}
  <div class="chronoscope-verdict-track"><div class="chronoscope-verdict-axis" aria-hidden="true"></div>
  <ol class="chronoscope-verdict-stations" aria-label="Placement du titre sur la frise">${neighbors.map(card=>`<li data-tv-timeline-card="${esc(card.id)}"${card.id===q.id?' class="chronoscope-revealed" aria-current="true"':''}><strong class="chronoscope-year">${esc(card.year)}</strong><span>${esc(card.title)}</span></li>`).join('')}</ol></div>
  <section class="chronoscope-placement" aria-label="Votes de la manche"><h2>Où le public l’a placé</h2>
  ${votes.length?`<ul>${votes.slice(0,4).map(([slot,count])=>{
   const index=Number(slot),valid=inChronologicalOrder(previous,index,q.year);
   const label=timelineInterval(previous[index-1],previous[index]);
   return `<li data-placement-valid="${valid}"><span>${esc(label)} · ${valid?'dans l’ordre':'hors ordre'}</span><meter min="0" max="${total}" value="${count}" aria-label="Votes pour la position ${index+1}"></meter><strong>${count} vote${count===1?'':'s'}</strong></li>`;
  }).join('')}</ul>${additional.length?`<p>${otherVotes} vote${otherVotes===1?'':'s'} · ${additional.length} autre${additional.length===1?' position':'s positions'}</p>`:''}`:'<p>Aucun placement proposé.</p>'}
  </section>
  <footer class="chronoscope-verdict-footer">${roundRecap()}${recordingCreditMarkup(q)}</footer>
 </div>`;
}
function chronoscopeReveal(q){
 if(!(game.timelineMode==='collective'||game.settings?.timelineMode==='collective'))return '';
 const cards=game.timelineCards||[];
 const placed=cards.findIndex(card=>card.id===q.id);
 if(placed<0)return '';
 const before=cards[placed-1],after=cards[placed+1];
 const position=before?.year===q.year||after?.year===q.year?`Avec les titres de ${q.year}`
  :before&&after?`Entre ${before.year} et ${after.year}`
  :before?`Après ${before.year}`:after?`Avant ${after.year}`:'';
 const counts=game.collectivePlacements||(game.timelinePlacements?.index===game.index?game.timelinePlacements.counts:{});
 const entries=Object.entries(counts).sort(([a],[b])=>Number(a)-Number(b));
 const top=Math.max(0,...entries.map(([,count])=>count));
 const leaders=entries.filter(([,count])=>count===top);
 const previousCards=cards.filter((_,index)=>index!==placed);
 return `<section class="chronoscope-placement"><p><strong>Placement chronologique</strong> · ${position}</p>
  ${entries.length?`<p>${leaders.length>1?'Votes en tête à égalité':'Choix le plus voté'} · ${leaders.map(([slot])=>Number(slot)+1).join(' et ')}</p>
  <ul>${entries.map(([slot,count])=>{
   const valid=inChronologicalOrder(previousCards,Number(slot),q.year);
   return `<li data-placement-valid="${valid}"><span>Position ${Number(slot)+1} · ${valid?'dans l’ordre':'hors ordre'}</span><meter min="0" max="${top}" value="${count}" aria-label="Votes pour la position ${Number(slot)+1}"></meter><strong>${count}</strong></li>`;
  }).join('')}</ul>`:'<p>Aucun placement proposé.</p>'}</section>`;
}
function timelineDistribution(){
 if(!game.distribution?.length)return '';
 return `<div class="round-recap">${game.distribution.map(row=>`<div class="leaderrow"><span>${row.correct} bonne(s)</span><meter min="0" max="${game.teams.length}" value="${row.players}"></meter><span>${row.players} joueur(s) · ${Math.round(100*row.players/game.teams.length)} %</span></div>`).join('')}</div>`;
}
function timelineOptions(q){
 if(q.timeline?.length!==3)return '';
 return `<ol class="music-timeline">${q.options.map((position,i)=>`<li><button class="option" data-action="answer" data-value="${esc(position)}">Placer ici</button>${i<3?`<p>${esc(q.timeline[i])}</p>`:''}</li>`).join('')}</ol>`;
}
let pendingBingo;
function bingoPhone(){
 const card=game.bingoCard,q=currentQ(),phase=game.phase;
 const now=roundNow();
 const countdown=phase==='playing'&&now<game.startAt;
 const closed=phase==='playing'&&now>=game.endAt;
 const sending=Boolean(pendingBingo&&pendingBingo.id===q?.id);
 const selected=game.me?.selectedSong||(sending&&pendingBingo.song);
 const modern=game.settings.bingoQcm===true;
 const canMark=!modern&&phase==='playing'&&!countdown&&!closed&&!game.me?.attempts&&!selected;
 const canAnswer=modern&&phase==='playing'&&!countdown&&!closed&&!game.me?.attempts;
 const target=game.settings.bingoTarget==='screenWork'?'work':game.settings.bingoTarget==='artist'?'artist':'title';
 const progress=card&&bingoProgress(card);
 const ownProgress=phase==='reveal'&&game.bingoProgressions?.find(p=>p.id===teamId);
 const personal=game.bingoFinal?.find(row=>row.id===teamId);
 const fastest=game.bingoFastest?.includes(teamId);
 const combo=game.teams.find(player=>player.id===teamId)?.streak>=3&&game.me?.correct;
 return `<main class="phone-shell bingo-phone ${phase==='playing'?'phone-question':''}"><div class="row">${brand()}<span class="phone-game-label">Bingo musical</span>${phoneScore()}</div>
 <section class="stage"><div class="stage-content">${phase==='finished'?`<h1>Mon bilan Bingo</h1><p>${personal?.correct||0} bonnes réponses · ${progress?.total||0} combinaisons</p>
  <p>${game.teams.find(player=>player.id===teamId)?.score||0} points</p>
  ${bingoGrandWinner()}`:!card?'<h1>En attente du tirage</h1>':`
 <h1>${countdown?'À vos marques…':phase==='reveal'?esc(q.target==='screenWork'?q.answer:q.title):phase==='paused'?'Pause':modern?esc(q?.prompt||'Prochain extrait'):target==='artist'?'Choisis l’artiste':'Choisis le titre'}</h1>
 <p class="help" role="status">${phase==='reveal'?esc(q.artist):game.me?.attempts?'Réponse enregistrée.':sending?'Envoi en cours…':closed?'Tirage clos. Attendez la révélation.':modern?'Répondez au QCM, même si le morceau ne figure pas sur votre carton.':'Si le morceau ne figure pas sur votre grille, attendez le tirage suivant.'}</p>
 ${phase==='playing'?timerMarkup():''}
 ${canAnswer?`<div class="options bingo-qcm">${(q.options||[]).map((option,i)=>`<button class="option" data-action="answer" data-value="${esc(option)}"><span class="letter">${'ABCD'[i]}</span>${esc(option)}</button>`).join('')}</div>`:''}${modern&&game.me?.selectedChoice?`<p role="status">Votre réponse · ${esc(game.me.selectedChoice)}</p>`:''}${modern&&phase==='reveal'?`<p class="timeline-verdict ${game.me?.correct?'is-correct':'is-wrong'}">${game.me?.correct?'✓ Bonne réponse':game.me?.attempts?'✗ Mauvaise réponse':'Sans réponse'}</p>`:''}
 <p>${card.marked.length===card.card.length?'Grille complète':`${card.marked.length} / ${card.card.length} cases`} · ${progress.rows} ligne(s) · ${progress.columns} colonne(s)</p>
 <div class="bingo-card ${card.card.length===9?'bingo-card-legacy':''}">${card.card.map(song=>{
  const active=selected===song.id;
  const marked=card.marked.includes(song.id);
  const result=phase==='reveal'&&active?(game.me?.correct?'correct':'wrong'):'';
  const status=result||(phase==='reveal'&&q.id===song.id?'revealed':marked?'marked':active?'selected':'available');
  const icon={selected:'🔒',correct:'✓',wrong:'×',revealed:'✓',marked:'✓'}[status];
  return `<button class="option bingo-${status} ${progress.cells.includes(song.id)?'bingo-complete':''}" aria-pressed="${active||marked}" data-action="bingo-mark" data-value="${esc(song.id)}" ${canMark&&!marked?'':'disabled'}>${icon?`<span aria-hidden="true">${icon}</span>`:''}<strong>${esc(song[target]||song.title)}</strong></button>`;
 }).join('')}</div>
 ${phase==='reveal'?`<p role="status">${!card.card.some(song=>song.id===q.id)?modern&&game.me?.correct?'Titre absent de votre carton · +20 pts':'Ce morceau ne figurait pas sur votre grille.':!game.me?.attempts?'Non trouvé · case cochée automatiquement':game.me.correct?'Bonne réponse ✓':'Réponse incorrecte · case cochée automatiquement'}</p><p class="round-points">+${game.me?.total||0} points</p>
 ${fastest?'<span class="bingo-honour">L’Éclair</span>':''}${combo?'<span class="bingo-honour">Combo</span>':''}`:''}
 ${ownProgress?`<p class="bingo-congrats">Bravo ! ${ownProgress.count} combinaison(s) complète(s)</p>`:''}`}</div></section>${eveningRanking()}</main>`;
}
function chainTVVerdict(q){
 const vote=chainVotePanel();
 if(vote)return `<div class="stage-content chain-verdict-tv" data-chain-focus="vote"><span class="eyebrow">Maillon faible · Vote</span>${vote}</div>`;
 const title=q.target==='artist'?q.artist||q.answer:q.title||q.answer;
 return `<div class="stage-content chain-verdict-tv" data-chain-focus="capital"><span class="eyebrow">Maillon faible · Verdict</span>
  ${tvTrackHeader(q,'','chain-verdict-answer')}${chainTVReveal()}
  <div class="chain-verdict-statistics">${questionExplanation(q)}${tvQcmCards(q,'reveal')}${roundRecap()}${showRoundAwards()}${recordingCreditMarkup(q)}</div>
 </div>`;
}
function chainTVReveal(){
 if(role!=='tv'||!game.settings?.chain||game.phase!=='reveal')return '';
 const secured=game.chainBankedTotal??Object.values(game.chainBanked||{}).reduce((sum,points)=>sum+points,0);
 return `<div class="chain-tv-locked" data-secured="${Boolean(secured)}"><span>${secured?'Points sécurisés sur la manche':'Chaîne en jeu'}</span>
 <strong>${secured?`+${secured} pts`:'—'}</strong>${secured?'<span class="chain-lock-actuator" aria-hidden="true"><i></i><i class="chain-vault-bolt"></i><i></i></span>':''}</div>`;
}
function chainVotePanel(regie=false){
 const vote=game.chainVote||game.chainVoting;
 if(!game.settings?.chain||game.phase!=='reveal')return '';
 if(!vote&&game.chainResult){
  const eliminated=game.teams.find(player=>player.id===game.chainResult.eliminated);
  const message=eliminated?`${eliminated.name}, tu es le maillon faible. Au revoir !`:game.chainResult.reason==='tie'?
   'Égalité après départage · Personne ne quitte la compétition.':game.chainResult.reason==='no-votes'?
   'Aucun vote reçu · Personne ne quitte la compétition.':'Aucune élimination.';
  return `<p class="reaction-vote" data-chain-verdict="${eliminated?'elimination':'result'}" role="status">${esc(message)}</p>`;
 }
 if(!vote)return '';
 const eligible=game.teams.filter(player=>!player.eliminated);
 const count=game.chainVoteCount??Object.keys(game.chainVote||{}).length;
 return `<div class="reaction-vote"><strong>Vote en cours · ${count} / ${eligible.length}</strong>
 ${regie?`<ul>${eligible.map(player=>`<li>${esc(player.name)} · ${game.chainVote?.[player.id]?'A voté':'En attente'}</li>`).join('')}</ul>`:''}</div>`;
}
function chainControls(me){
 if(!game.settings?.chain||!me)return '';
 if(me.eliminated)return '<p>Vous pouvez répondre hors classement.</p>'+chainVotePanel();
 const modern=game.settings.chainCycle===6;
 const bankPanel=modern&&game.phase==='reveal'&&game.chainUnbanked>0?`<button class="btn primary full" data-action="chain-bank">Sécuriser ${game.chainUnbanked} pts avant la prochaine écoute</button>`:'';
 if(game.phase==='reveal'&&game.chainVoting){
  const others=game.teams.filter(t=>!t.eliminated&&t.id!==teamId);
  const stats=new Map((game.chainCandidates||[]).map(row=>[row.id,row]));
  const candidate=t=>{const row=stats.get(t.id);return `<button class="option" data-action="chain-vote" data-value="${esc(t.id)}"><strong>${esc(t.name)}</strong><small>${t.score} pts sécurisés${row?` · ${row.correct}/${row.total} bonnes · ${row.average==null?'—':seconds(row.average)} en moyenne`:''}</small></button>`;};
  return bankPanel+(game.chainMyVote?'<p>Vote enregistré.</p>':`<h2>Qui quitte le jeu ?</h2><div class="options chain-candidates">${others.map(candidate).join('')}</div>`);
 }
 if(game.phase==='playing'&&roundNow()>=game.startAt){
  const points=game.chainUnbanked||0;
  const canBank=!modern&&points>0&&!game.me?.attempts&&roundNow()<game.endAt;
  return `<section class="reaction-vote chain-points" aria-label="Mes points">
    <div class="chain-score"><span><strong>${me.score}</strong> acquis</span><span><strong>${points}</strong> à risque</span></div>
    ${game.chainBanked?`<p class="chain-bank-confirmation" role="status">+${game.chainBanked} pts sécurisés</p>`:''}
    ${canBank?`<button class="btn primary full" data-action="chain-bank">Sécuriser ${points} pts maintenant</button>`:''}
    ${points&&!canBank?'<p>Points engagés pour cette manche</p>':''}
   </section>`;
 }
 return bankPanel+chainVotePanel();
}
function announcePhoneRound(root,roundKey){
 let region=$('#phone-round-announcer');
 if(!region){
  region=document.createElement('div');
  region.id='phone-round-announcer';
  region.setAttribute('role','status');
  region.setAttribute('aria-atomic','true');
  root.after(region);
 }
 const phase=root.querySelector('.phone-round-banner')?.dataset.phoneRoundState;
 const attempts=game?.me?.attempts||0;
 const previous=region.phoneRound;
 const sameRound=previous?.key===roundKey;
 region.phoneRound={key:roundKey,phase,attempts};
 if(phase==='open'){
  for(const status of root.querySelectorAll('.stage [role="status"]')){
   if(/Réponse (?:reçue|enregistrée)|^Votre (?:choix|réponse) ·/i.test(status.textContent.trim())){
    status.setAttribute('aria-live','off');
   }
  }
 }
 if(!phase){region.textContent='';return;}
 let message='';
 if(phase==='open'&&attempts>(sameRound?previous.attempts:0)){
  message=attempts===1?'Réponse enregistrée.':`Réponse enregistrée. Tentative ${attempts}.`;
 }else if(phase==='open'&&(!sameRound||previous.phase!=='open')){
  message='Réponses ouvertes.';
 }else if(sameRound&&(
   phase==='closed'&&previous.phase!=='closed'||
   phase==='reveal'&&['open','paused','buzzed'].includes(previous.phase)
  )){
  message='Réponses closes.';
 }
 if(message&&region.textContent!==message)region.textContent=message;
}
function phoneRoundBanner(){
 const {phase,musicGame,index,total}=game||{};
 const window=roundWindow();
 const state=phase==='playing'?typeof window==='number'?'countdown':window:phase;
 const label={
  ready:'Prochain extrait',countdown:'Départ imminent',open:'Réponses ouvertes',
  closed:'Réponses closes',paused:'En pause',buzzed:'Buzz en cours',reveal:'Verdict'
 }[state];
 if(!label||!Number.isInteger(index))return '';
 const name=MUSIC_GAMES.find(([id])=>id===musicGame)?.[1];
 const number=questionNumber();
 const progress=musicGame==='tyrolien'?number:Number.isInteger(total)&&total>0?`${index+1} / ${total}`:index+1;
 return `<div class="phone-round-banner" data-phone-round-state="${state}" data-phone-game="${esc(musicGame)}">
  <span>${name?`<strong>${esc(name)}</strong>`:''} <span>Manche ${esc(progress)}</span></span>
  <span class="phone-round-state">${label}</span></div>`;
}
function phoneScore({showPoints=true}={}){
 const me=game?.teams?.find(t=>t.id===teamId);
 const team=game?.randomTeams?.find(group=>group.id===game.myRandomTeam)||game?.mountain?.teams.find(group=>group.id===game.mountain.team);
 return `<span class="phone-score">${avatarBadge(me)} <strong>${esc(me?.name||'Mon score')}</strong>${game?.hostPlayer===teamId?' · Animateur':''}${showPoints?` · ${me?.score||0} pts`:''}${team?`<br>${esc(team.icon||'')} ${esc(team.name)} ${Number.isFinite(team.score)?'· '+team.score+' pts':''}`:''}</span>`;
}
function spectatorPointsLine(){
 return Number.isFinite(game.spectatorPoints)?`<p>Points hors compétition · <strong>${game.spectatorPoints}</strong></p>`:'';
}
function personalStatTiles(stats){
 const percent=stats.played?Math.round(100*stats.correct/stats.played)+' %':'—';
 return '<div class="personal-stat-grid">'+[
  ['Bonnes réponses',stats.correct+' / '+stats.played],['Taux de réussite',percent],['Temps moyen',seconds(stats.average)],['Plus rapide',seconds(stats.best)],['Plus lente',seconds(stats.slowest)],['Meilleure série',stats.bestStreak??'—']
 ].map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('')+'</div>';
}
function spectatorStatCard(stats){
 if(!stats?.answered)return '';
 return '<div class="personal-spectator"><strong>Après élimination · hors compétition</strong><p>'+stats.correct+' / '+stats.answered+' bonnes réponses · '+stats.points+' pts</p><p>Moyenne '+seconds(stats.timed?stats.elapsed/stats.timed:null)+' · Record '+seconds(stats.best)+' · Plus lente '+seconds(stats.slowest)+'</p></div>';
}
function personalDashboardMarkup(data){
 const next=game.nextGame||(game.phase==='lobby'?game.musicGame:null);
 const gameName=id=>MUSIC_GAMES.find(row=>row[0]===id)?.[1]||id||'';
 const results=data.games||[];
 const boards=[['general','Général',r=>r.points+' pts'],['answers','Bonnes réponses',r=>r.correct+' bonnes'],['speed','Rapidité',r=>seconds(r.average)],['wins','Victoires',r=>r.wins+' victoire(s)']];
 return '<section class="personal-dashboard"><div class="personal-kicker">LE GRAND SOIR · MON BILAN</div><div class="personal-rank"><small>Classement général</small><strong>'+ (data.rank==null?'—':data.rank+' / '+data.participants)+'</strong><b>'+data.points+' points</b><span>'+data.wins+' victoire(s) · '+results.length+' jeu(x)</span></div><h2>Ma performance</h2>'+personalStatTiles(data)+spectatorStatCard(data.spectator)+
 '<h2>Mes résultats par jeu</h2>'+ (results.length?results.map(r=>'<div class="personal-game-row"><b>'+ (r.rank==null||r.status==='interrupted'?'—':r.rank+'e')+'</b><span>'+esc(gameName(r.game))+(r.status==='interrupted'?'<small>Partie interrompue</small>':'')+'</span><strong>+'+r.points+' pts</strong></div>').join(''):'<p>Votre bilan se remplira après le premier jeu.</p>')+
 '<h2>Les classements</h2>'+boards.map(([key,label,format])=>'<details class="personal-board" data-personal-detail="'+key+'" '+(key==='general'?'open':'')+'><summary>'+label+'</summary>'+((data.rankings[key]||[]).map(r=>'<div class="personal-game-row" '+(r.id===teamId?'data-me':'')+'><b>'+r.rank+'</b><span>'+esc(r.name)+(r.id===teamId?'<small>Vous</small>':'')+'</span><strong>'+esc(format(r))+'</strong></div>').join('')||'<p>Pas encore de résultats.</p>')+'</details>').join('')+
 '<footer class="personal-next"><small>'+ (next?'PROCHAIN JEU':'ENTRACTE')+'</small><h2>'+esc(next?gameName(next):'La soirée continue')+'</h2><p>L’animateur prépare la suite…</p></footer></section>';
}
function personalPhoneScreen(){
 const original=phoneScreen(),data=game?.personalDashboard;
 if(data&&['lobby','finished','paused'].includes(game.phase)&&(data.played||data.games.length)){
  const dashboard=personalDashboardMarkup(data);
  if(game.phase==='finished'){
   const previous=original.replace(/^<main[^>]*>/,'').replace(/<\/main>$/,'');
   return '<main class="phone-shell"><div class="row">'+brand()+phoneScore()+'</div>'+dashboard+'<details class="control" data-personal-detail="previous"><summary>Résultats du jeu précédent</summary>'+previous+'</details></main>';
  }
  return original.replace('</main>',dashboard+'</main>');
 }
 if(game?.personalEliminated&&['ready','reveal'].includes(game.phase)){
  const stats=game.personalEliminated;
  return original.replace('</main>','<section class="personal-dashboard"><div class="personal-kicker">HORS COURSE · MA PERFORMANCE</div>'+(stats.rank==null?'':'<p>Classement provisoire '+(stats.teamRank?'de votre équipe':'individuel')+' · '+stats.rank+'e</p>')+personalStatTiles(stats)+spectatorStatCard(stats.spectator)+'</section></main>');
 }
 return original;
}
function phoneScreen(){if(game?.settings?.survival)return survivalPhone(currentQ());if(game?.timelineMode)return timelinePhone();if(game?.settings?.bingo)return bingoPhone();const q=currentQ();if(['coversQuiz','soundtrack'].includes(q?.target)&&['ready','playing','paused','reveal'].includes(game.phase))return battlePhone(q);if(q?.target==='coverChoice'&&['ready','playing','paused','reveal'].includes(game.phase))return vinylPhone(q);const me=game?.teams?.find(t=>t.id===teamId),ph=game?.phase,r=game?.me||{},parts=r.parts||[],locked=game?.input==='qcm'?(r.attempts||0)>=(game.joker?.retry?2:1):(r.attempts||0)>=5||q&&targets(q).every(p=>parts.includes(p));if(!game)return '<main class="phone-shell"><div class="empty">Connexion à la partie…</div></main>';const draft=replyDraft[q?.id]||{}, mountainTeam=game.mountain?.teams.find(team=>team.id===game.mountain.team);return `<main class="phone-shell ${ph==='playing'?'phone-question':''}"><div class="row">${brand()}${phoneScore()}</div><span class="connection ${connected?'':'offline'}">${connected?'● Dans la partie':'○ Reconnexion en cours…'}</span>${mountainTeam?`<p class="ty-player-team ty-phone-banner" style="--team:${mountainTeam.color}">${esc(mountainTeam.icon)} ${esc(mountainTeam.name)} · ${mountainTeam.eliminated?'Hors course par équipes':`Palier ${mountainTeam.position}/${game.mountain.levels}`}</p>`:''}${game.mountain?tyrolienUI.value.mountainReaction(game,esc,game.showAnimations!==false,roundNow()):''}${mountainTeam?.eliminated&&ph!=='finished'?spectatorPointsLine():''}<section class="stage"><div class="stage-content">${ph==='lobby'?(game.showPreview?.stage==='rules'?`<span class="eyebrow">AVANT DE JOUER</span><h1>Les règles</h1><p class="help">${esc(gameRuleSummary(game.showPreview.game||game.musicGame))}</p>`:'<div class="big-emoji">🙌</div><h1>Vous êtes dans la place !</h1><p class="help">L’animateur lance la partie dès que tout le monde est prêt.</p>'):ph==='finished'?stage()+spectatorPointsLine():ph==='reveal'?`<span class="eyebrow">LA BONNE RÉPONSE</span><h2>${esc(targets(q)[0]==='answer'&&!['coverChoice','timeline'].includes(q.target)?q.answer:q.title||q.answer)}</h2>${q.target==='screenWork'?workVisual(q)+workCredit(q):`<p class="reveal-artist">${esc(q.artist||'')}</p>`}<div class="round-points">+${r.total||0} points${(game.settings?.chain&&me?.eliminated||mountainTeam?.eliminated&&game.mountain?.separateSpectatorPoints)?' hors compétition':game.settings?.chain&&r.correct&&game.index+1<game.total?' à risque':''}</div>${r.selectedChoice?`<p>Votre choix · ${esc(r.selectedChoice)}</p>`:''}${game.mountain?`<p>${r.correct?'Bonne réponse':r.attempts?'Réponse incorrecte':'Sans réponse'}</p>`:''}${scoreBreakdown(r)}${questionExplanation(q)}${recordingCreditMarkup(q)}`:ph==='ready'?'<div class="big-emoji">👀</div><h1>La suite arrive…</h1>':ph==='paused'?'<div class="big-emoji">Ⅱ</div><h1>Petite pause.</h1><p class="help">On reprend avec l’animateur.</p>':roundNow()<game.startAt?`<h1 class="countdown">${Math.max(1,Math.ceil((game.startAt-roundNow())/1000))}</h1><p class="help">À vos marques…</p>`:`<span class="eyebrow">QUESTION ${questionNumber()}</span><h1>${esc(q.prompt)}</h1>${q.displayArtist?`<div class="artist-cue">${esc(q.displayArtist)}</div>`:''}${(q.target==='cover'||game.effect==='image')&&q.artwork?`<img src="${esc(q.artwork)}" alt="Pochette mystère" data-mystery>`:''}${listeningMarkup()}${game.settings?.chain&&ph==='playing'?chainControls(me):''}${game.input==='buzzer'?buzzerPanel():me?.eliminated&&!game.settings?.chain?'<p class="help">Vous êtes éliminé. Vous pouvez suivre la partie.</p>':locked?(r.selectedChoice?`<p role="status">Réponse reçue · ${esc(r.selectedChoice)}</p>`:'<div class="big-emoji" aria-hidden="true">✉️</div><p class="help" role="status">Réponse enregistrée. Verdict à la révélation !</p>'):game.input==='qcm'?(q.target==='timeline'?timelineOptions(q):`<div class="options ${q.optionArtwork?'cover-options':''}">${q.options.map((o,i)=>`<button class="option" data-action="answer" data-value="${esc(o)}"><span class="letter">${'ABCDE'[i]}</span>${q.optionArtwork?`<img src="${esc(q.optionArtwork[i])}" alt="Pochette ${esc(o)}" width="160" height="160">`:esc(o)}</button>`).join('')}</div>`):q.musical?`<form id="answer-form" data-question="${esc(q?.id)}" class="music-reply">${targets(q).map(part=>`<label>${part==='title'?'Le titre':'L’artiste'} ${parts.includes(part)?'✓':''}<input name="${part}" aria-label="${part==='title'?'Titre':'Artiste'}" placeholder="${part==='title'?'Le titre du morceau…':'Le nom de l’artiste…'}" maxlength="180" value="${esc(draft[part]||'')}" ${parts.includes(part)?'disabled':''} autocomplete="off"></label>`).join('')}<button class="btn lime full" type="submit">Valider ma réponse →</button></form><p class="help">${parts.length?'✓ Réponse partielle validée. Continuez !':r.attempts?'Pas encore… Vous pouvez réessayer.':'Titre et artiste peuvent être validés séparément.'} · ${r.attempts||0}/5 essais</p>`:`<form id="answer-form" data-question="${esc(q?.id)}" class="textreply"><input name="answer" aria-label="Votre réponse" placeholder="Votre réponse…" value="${esc(draft.answer||'')}" maxlength="180" required autocomplete="off"><button class="btn lime" type="submit" aria-label="Valider ma réponse">→</button></form>`}${timerMarkup()}`}${game.settings?.survival&&Number.isInteger(me?.lives)?`<p class="help">${me.lives?'♥ '.repeat(me.lives).trim()+' · '+me.lives+' vie(s)':'Vous continuez pour le classement de la soirée.'}</p>`:''}${ph!=='playing'?chainControls(me):''}</div></section>${game.mountain?mountainMarkup():''}${mountainStats()}${jokerPanel()}${eveningRanking()}<div class="control" style="margin-top:20px"><span class="eyebrow">LE CLASSEMENT</span>${leaderboard()}${game.history?.length?'<button class="textbtn" data-action="v2-history">Le détail des manches →</button>':''}</div></main>`;}
function questionForm(q={}){const editing=!!q.id;modal(`<div class="top"><h2>${editing?'Modifier':'Créer'} une question</h2><button class="iconbtn" data-action="close-modal" aria-label="Fermer">×</button></div><form id="question-form" data-id="${esc(q.id||'')}"><div class="formgrid"><label>Type de défi<select name="kind"><option value="audio" ${q.kind==='audio'||!q.kind?'selected':''}>Extrait audio</option><option value="lyrics" ${q.kind==='lyrics'?'selected':''}>Paroles à compléter · audio avec coupure</option><option value="image" ${q.kind==='image'?'selected':''}>Image à deviner</option><option value="question" ${q.kind==='question'?'selected':''}>Question de musique</option></select></label><label class="wide">La question<input name="prompt" required maxlength="300" placeholder="Quel est le titre de cet extrait ?" value="${esc(q.prompt||'')}"></label><label class="wide">Coupure pour les paroles (secondes)<input name="cutAt" type="number" min="0.1" max="30" step="0.1" value="${q.cutAt||5}"><span class="mini">Type Paroles : lecture originale coupée ici, puis réponse orale, écrite ou QCM. Écrivez la phrase avec ___ dans la question. Ajoutez votre extrait chanté.</span></label><label class="wide">La bonne réponse<input name="answer" required maxlength="180" value="${esc(q.answer||'')}"></label><label>Titre musical (facultatif)<input name="title" value="${esc(q.title||'')}"></label><label>Artiste musical (facultatif)<input name="artist" value="${esc(q.artist||'')}"></label><label class="wide">Trois mauvaises réponses pour le QCM<textarea name="wrong" rows="3" required placeholder="Une réponse par ligne">${esc((q.options||[]).filter(o=>o!==q.answer).join('\n'))}</textarea></label><label class="wide">Autres réponses acceptées à l’écrit <span class="mini">(séparées par ;)</span><input name="aliases" value="${esc((q.aliases||[]).join('; '))}"></label><label>Durée (secondes)<input name="duration" type="number" min="5" max="90" value="${q.duration||30}" required></label><label>Points<input name="points" type="number" min="1" max="1000" value="${q.points||100}" required></label><label class="wide">Fichier audio ou image <span class="mini">· max. 30 Mo</span><input name="media" type="file" accept="audio/*,image/*"><span class="mini">${editing&&q.mediaKey?'Un fichier est déjà associé. Laissez vide pour le garder.':'Votre fichier reste sur ce PC.'}</span></label></div><button class="btn primary full" type="submit" style="margin-top:23px">Enregistrer la question</button></form>`);}
function modal(html){
 closeModal();
 const dialog=document.createElement('dialog');
 dialog.className='dialog modal';
 dialog.innerHTML=html;
 const heading=dialog.querySelector('h2');
 heading.id='party-dialog-title';
 dialog.setAttribute('aria-labelledby',heading.id);
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  closeModal();
 });
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=[...dialog.querySelectorAll('button,input,select,textarea,a[href]')]
   .filter(control=>!control.disabled&&control.tabIndex>=0&&control.getClientRects().length);
  const first=controls[0],last=controls.at(-1);
  if(event.shiftKey?document.activeElement===first:document.activeElement===last){
   event.preventDefault();
   (event.shiftKey?last:first).focus();
  }
 });
 document.body.append(dialog);
 dialog.showModal();
}
function closeModal(){
 const dialog=$('dialog.dialog');
 if(!dialog)return;
 dialog.close();
 dialog.remove();
}
async function prepareImage(){const q=currentQ();if(!q)return;let url=q.imageUrl;if(!url&&q.mediaKey){if(!assetUrls.has(q.mediaKey)){const b=await getBlob(q.mediaKey);if(b?.type.startsWith('image/'))assetUrls.set(q.mediaKey,URL.createObjectURL(b));}url=assetUrls.get(q.mediaKey);}if(url&&$('[data-image]')){$('[data-image]').innerHTML=`<img src="${esc(url)}" alt="Image mystère à identifier" data-mystery>`;}}
function broadcastTV(){
 if(!game||role!=='host')return;
 const s=publicGame(game),q=currentQ();
 if(game.mode==='usb')s.eveningRanking=competitionRanking(Object.values(eveningTotals(game)),row=>row.points);
 s.effect=game.effect||config.effect;
 s.roomCode=game.mode==='phone'?room:null;
 s.gameId=game.gameId;
 if(game.mode==='usb')s.tvCeremony=game.tvCeremony?{...game.tvCeremony,ranking:s.eveningRanking}:null;
 s.tvAudioOwner=tvAudioOwner||null;
 if(q){
  const saved=read('declic.host',{});
  const localQuestion=game.mode==='usb'?game.questions?.[game.index]:
   saved.room===room?saved.questions?.find(item=>item.id===q.id):null;
  const audioQuestion={...localQuestion,...q};
  const audioUrl=questionPreview(audioQuestion);
  if(audioUrl||audioQuestion.mediaKey||audioQuestion.notes){
   s.question={...s.question,audioUrl,mediaKey:audioQuestion.mediaKey,notes:audioQuestion.notes};
  }
  if(q.mediaKey&&assetUrls.has(q.mediaKey)){
   s.question={...s.question,mediaKind:'image',imageUrl:assetUrls.get(q.mediaKey)};
  }
 }
 channel.postMessage({type:'state',state:s});
}
let lastShowLeader=null;
async function receive(){
 if(needsTyrolien()&&!tyrolienUI.value){
  const state=game;
  renderTyrolienLoading();
  try{await tyrolienUI.load();}catch{if(needsTyrolien())renderTyrolienLoading();return;}
  if(game!==state)return;
 }
 if(role==='host')view=afterGameState(view,game);
 if(role==='player'&&(game?.me?.attempts||game?.phase!=='playing'||pendingBingo&&pendingBingo.id!==currentQ()?.id))pendingBingo=undefined;
 if(pendingAnswer&&(pendingAnswer.id!==currentQ()?.id||game?.phase!=='playing'||(game.me?.attempts||0)>pendingAnswer.attempts))pendingAnswer=null;
 if(game?.tyrolien){
  render();
  const ty=game.tyrolien;
  if(role==='host'){
   if(ty.phase==='listen'&&ty.question?.id!==desk.id)void playTyrolienClip().catch(error=>toast(error.message));
   if(!['listen','answer'].includes(ty.phase)){desk.stop();if(ty.phase==='paused')desk.id=null;}
  }
  return;
 }
 const ev=game?.event;
 const freshEvent=Boolean(lastEvent&&ev&&ev.id!==lastEvent);
 const reaction=ev&&ev.id!==lastEvent?stageReaction(game,lastShowLeader):null;
 if(game?.phase==='lobby')lastShowLeader=null;
 else if(game?.phase==='reveal')lastShowLeader=sorted()[0]?.score>0?sorted()[0].id:null;
 if(ev&&ev.id!==lastEvent){
  if(lastEvent&&game.settings?.bingo&&game.phase==='reveal'&&(
   role==='player'&&game.bingoProgressions?.some(p=>p.id===teamId)
  )){
   celebrate();
   if(role==='player'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(60);
  }
  const scored=game.phase==='reveal'&&(game.history?.at(-1)?.results||[]).some(row=>row.result.total>0);
  if(role==='player'&&(ev.type==='podium'||ev.type==='correct'&&ev.team===teamId))celebrate();
  if(role==='host'){
   const milestone=game.settings?.bingo&&game.phase==='reveal'&&game.bingoMilestones?.some(m=>m.index===game.index);
   const moment=game.mountain&&game.phase==='reveal'?tyrolienUI.value.mountainMoment(game):null;
   const atSummit=moment?.kind==='climb'&&game.mountain.teams.some(team=>team.id===moment.actor&&team.position===game.mountain.levels);
   const alpine=atSummit?'alpine-summit':['climb','fall','attack'].includes(moment?.kind)?'alpine-'+moment.kind:null;
   const cue=alpine|| (game.mountain?.winner&&game.phase==='reveal'||milestone?'podium':
    game.mountain?.phase==='result'&&game.mountain.loser?'wrong':
    game.phase==='reveal'&&game.settings?.survival?(game.survivalRound?.replay?'arena-replay':'arena-reveal'):
    game.phase==='reveal'&&game.musicGame==='blind'?'blind-reveal':
    game.phase==='reveal'&&game.settings?.bingo?'disco-reveal':
    game.phase==='reveal'&&game.settings?.timelineMode?'chronology-reveal':
    game.phase==='reveal'&&game.settings?.chain?'chain-reveal':
    game.phase==='reveal'&&currentQ()?.target==='soundtrack'?'cinema-reveal':
    game.phase==='reveal'&&currentQ()?.target==='coversQuiz'?'battle-reveal':
    game.phase==='reveal'&&currentQ()?.target==='coverChoice'?'vinyl':reaction?.kind||(scored?'correct':ev.type));
   const special=game.phase==='finished'&&game.finishReason!=='interrupted'&&ev.type==='podium'?'victory':game.phase==='reveal'&&game.musicGame==='chain'&&game.chainResult?.eliminated?'elimination':game.phase==='reveal'&&game.musicGame==='chain'&&game.chainBankedTotal>0?'bank':game.phase==='reveal'&&game.musicGame==='survival'&&game.survivalRound?.outcomes?.some(row=>row.status==='eliminated')?'elimination':game.phase==='reveal'&&!alpine&&!milestone?'reveal':null;
   if(freshEvent&&!game.karaoke?.active&&(game.phase!=='playing'||reaction))playOnAirCue(special&&worldCue(game.musicGame,special)||cue);
   if(showAuto&&lastEvent&&game.phase==='reveal'&&!alpine&&!game.karaoke?.active){
    const cards=new Map(deskBroadcastCards());
    const card=cards.get('fastest')||cards.get('round');
    if(card)publishShowCue('card',card);
   }
  }
 }

 if(role==='host'&&game.phase==='reveal')rememberExcerptResult();
 if(role==='host'&&game.phase!=='playing'&&!game.karaoke?.active&&!(game.phase==='lobby'&&desk.id===game.settings?.timelineAnchor?.id))desk.pause();
 if(role==='tv'){
  const sessionEpoch=tvSessionEpoch;
  const q=currentQ();
  if(tvAudioEnabled&&tvAudioOwner===tvInstanceId&&q&&(['lobby','ready','playing','paused'].includes(game.phase)||game.karaoke?.active)&&(q.audioUrl||q.mediaKey||q.notes||game.karaoke?.mediaUrl)){
   try{await ensureAudio(q);if(audioReady&&desk.id===q.id)channel.postMessage({type:'tv-audio-ready',owner:tvInstanceId,questionId:q.id});}catch(error){audioError=error.message;toast(error.message);}
  }
  if(!game||sessionEpoch!==tvSessionEpoch)return;
  if(game.phase!=='playing'&&!game.karaoke?.active)desk.pause();
 }
 lastEvent=ev?.id;
 if(view!=='home'){
  const table=$('.bingo-table');
  const left=table?.scrollLeft,top=table?.scrollTop;
  const focused=document.activeElement;
  render();
  if(table&&$('.bingo-table')){
   $('.bingo-table').scrollLeft=left;
   $('.bingo-table').scrollTop=top;
   if(focused?.id==='bingo-search'){
    $('#bingo-search')?.focus({preventScroll:true});
   }
  }
 }
 if(role==='tv'){
  const root=$('#app');
  if(game.phase!=='reveal'||game.showAnimations===false||game.karaoke?.active)clearBroadcastReward(root);
  else if(freshEvent&&reaction&&game.showAnimations!==false&&!game.mountain){
   const highlights=roundHighlights(game.history||[],game.teams||[]);
   const reward=rewardPlan(reaction,highlights);
   showBroadcastReward(root,reward,JSON.stringify([game.gameId,game.index,ev.id]),false);
  }
  if(reaction&&game.phase!=='reveal')showTVReaction(reaction);
 }
 if(freshEvent&&(role==='host'?showAnimations:game?.showAnimations!==false)){
  const motions=avatarMotions(reaction);
  reactAvatars($('#app'),motions);
 }
 await prepareImage();if(role==='host'){broadcastTV();}
}
async function playTimelineAnchor(){
 const anchor=game?.settings?.timelineAnchor;
 if(!anchor||game.phase!=='lobby'||busy)return;
 const code=room;
 busy=true;
 render();
 try{
  desk.setLobbyAmbience(false);
  await desk.unlock();
  const saved=read('declic.host',{});
  let clip=saved.room===code?saved.questions?.find(q=>q.id===anchor.id):null;
  if(!clip?.audioUrl&&!clip?.notes&&!clip?.mediaKey){
   const data=await apiJSON('/api/music/search?q='+encodeURIComponent(anchor.title+' '+anchor.artist));
   const track=matchSpecialTrack(data.tracks||[],anchor.title,anchor.artist);
   if(!track)throw Error('Extrait du morceau de départ indisponible.');
   clip={...anchor,audioUrl:'/api/music/preview/'+track.id};
  }
  if(room!==code||game.phase!=='lobby')return;
  audioReady=false;
  await desk.load(clip,clip.mediaKey?await getBlob(clip.mediaKey):null,'normal');
  if(room===code&&game.phase==='lobby'&&view==='studio'&&desk.buffer)desk.play(desk.buffer.duration);
 }catch(error){toast(error.message);}
 finally{busy=false;render();}
}
function questionPreview(q){
 const track=q.provider==='Deezer'&&q.link?.match(/\/track\/(\d+)(?:[/?#]|$)/)?.[1];
 const local=typeof q.trackId==='string'&&q.trackId.match(/^local-([a-f0-9]{32})$/)?.[1];
 return local&&Number.isInteger(q.clipStart)?'/api/music/local/'+local+'/'+q.clipStart:q.audioUrl||(local?'/api/music/local/'+local:track?'/api/music/preview/'+track:undefined);
}
let audioLoading;
let karaokeStudioInitial=null;
async function ensureAudio(q=currentQ()){
 if(q&&desk.full&&audioReady&&game.karaoke?.mediaUrl&&desk.karaokeKey===game.karaoke.key){desk.id=q.id;return;}
 if(!q||desk.id===q.id&&audioReady&&Boolean(game.karaoke?.mediaUrl)===Boolean(desk.full))return;
 if(audioLoading?.id===q.id)return audioLoading.promise;
 audioReady=false;
 audioError='';
 const preview=questionPreview(q);
 const full=game.karaoke?.mediaUrl;
 const loading={id:q.id,promise:(async()=>{
  try{await desk.load(full?{...q,audioUrl:full,fullStart:game.karaoke.clipStart}:preview?{...q,audioUrl:preview}:q,
   q.mediaKey?await getBlob(q.mediaKey):null,q.kind==='lyrics'?'normal':game.effect||config.effect);}catch(error){if(!full)throw error;if(role==='host')send({type:'karaoke-audio-failed',key:game.karaoke.key});if(game.karaoke?.active||role==='tv')throw error;await desk.load(preview?{...q,audioUrl:preview}:q,q.mediaKey?await getBlob(q.mediaKey):null,game.effect||config.effect);toast('Karaoké indisponible : extrait habituel utilisé.');}
  if(desk.id!==q.id)return;
  if(['audio','lyrics'].includes(q.kind)&&!desk.buffer)throw Error('Aucun son disponible pour cet extrait.');
  if(q.kind==='lyrics'&&desk.buffer&&q.cutAt>=desk.buffer.duration)throw Error('La coupure doit précéder la fin du fichier audio. Modifiez la question.');
  if(desk.full)desk.karaokeKey=game.karaoke?.key;
  audioReady=true;
 })()};
 audioLoading=loading;
 try{await loading.promise;}finally{if(audioLoading===loading)audioLoading=null;}
}
let autoAttempt=null,pendingTimelineStart=null;
async function startStudioRound(automatic=false){
 const question=currentQ(), code=room, phase=game?.phase, connection=ws;
 const attemptKey=roundStartKey(game,code);
 if(busy||!question||!['lobby','ready'].includes(phase)||startConditions())return;
 if(automatic){
  if(!hostAutoStartAllowed(game,{room:code,connected,synced:connection?.stateReceived,audioUnlocked:desk.ctx?.state==='running',attempted:autoAttempt}))return;
  autoAttempt=attemptKey;
 }
 busy=true;audioError='';render();
 try{
  if(!automatic){autoAttempt=attemptKey;await desk.unlock();}
  if(!tvAudioOwner)void desk.prepareStageAccents();
  await Promise.all([ensureAudio(question),...(question.target==='coverChoice'?question.optionArtwork.map(checkVinylImage):[])]);
  if(tvAudioOwner&&['audio','lyrics'].includes(question.kind)){const expected=publicGame(game).question?.id;broadcastTV();for(let i=0;tvAudioOwner&&tvAudioReady!==expected&&i<40;i++)await new Promise(resolve=>setTimeout(resolve,200));if(tvAudioOwner&&tvAudioReady!==expected)throw Error('Le son TV n’est pas prêt. Activez le son dans l’onglet TV diffusé ou désactivez-le pour utiliser le PC.');}
  if(room!==code||game?.phase!==phase||roundStartKey(game,room)!==attemptKey)return;
  if(game.mode==='phone'&&(connection!==ws||!connected||connection?.readyState!==WebSocket.OPEN||!connection.stateReceived)){
   if(autoAttempt===attemptKey)autoAttempt=null;
   if(!automatic)toast('Connexion interrompue. Relancez après reconnexion.');
   return;
  }
  send({type:'play',questionId:question.id,...(game.settings?.bingo?{sourceDuration:desk.buffer?.duration}:{})});
 }catch(error){
  if(room!==code||game?.phase!==phase||roundStartKey(game,room)!==attemptKey)return;
  audioError=automatic&&!game.settings?.autoHost?'Extrait indisponible. Utilise le bouton de lancement pour réessayer.':error.message;
  toast(audioError);
 }finally{busy=false;render();}
}
async function playTyrolienClip(){
 const clip=game?.tyrolien?.question?.audio;
 if(!clip)return;
 await desk.load(clip,null,'normal');
 if(game?.tyrolien?.question?.id===clip.id&&['listen','answer'].includes(game.tyrolien.phase)){
  desk.play(desk.buffer?.duration||0);
 }
}
function send(action){if(action.type==='answer'&&game?.mode==='phone')action.requestId=randomUUID();if(['answer','joker','buzz','listen-more','judge','bingo-mark','chain-bank','chain-vote','ty-vote','host-player-advance'].includes(action.type)||game?.mountain&&['next','skip','reveal','pause','resume'].includes(action.type))action.questionId=currentQ()?.id;if(game?.mode==='phone'){if(!ws||ws.readyState!==WebSocket.OPEN||role==='player'&&!connected){toast('Connexion interrompue. Attendez la reconnexion.');return;}ws.send(JSON.stringify(action));}else{const next=action.type==='leave-game'?returnToLobby(game,game.phase==='finished'?eveningTotals(game):game.eveningTotals):applyAction(game,action);if(next!==game){game=next;if(next.mode==='usb')queueUSB(next);if(action.type==='leave-game'){desk.stop();desk.id=null;}void receive();}}}
async function requestRoom(payload){
 const response=await fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
 const data=await response.json();
 if(!response.ok)throw Error(data.error);
 return data;
}
let resumeOnConnect=false;
function openHostRoom(data,questions,effect,nextView){
 resumeOnConnect=nextView==='resume';
 room=data.code;
 auth={type:'host',token:data.token};
 write('declic.host',{room,token:data.token,effect,questions});
 game=null;
 resetLocalLobbyPreview();
 desk.stop();desk.id=null;audioReady=false;lastEvent=null;replyDraft={};
 view=resumeOnConnect?'studio':nextView;
 connect();
}
function hostCredential(){
 let credential=read('declic.hostKey',null);
 if(!credential){
  credential=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
  write('declic.hostKey',credential);
 }
 return credential;
}
async function hostRequest(path,method='GET',data){
 // Release this tab's live lease before Music Studio calls its API, including entry from setup.
 if(path.startsWith('/api/library')&&role==='host'&&!isEveningRegieView(view,catalogReturn)){
  eveningPresence();await presenceTail;
 }
 const credential=read('declic.hostKey',null)??(navigator.locks?await navigator.locks.request('declic.hostKey',hostCredential):hostCredential());
 const response=await fetch(path,{
  method,headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},
  body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(path.startsWith('/api/library/deezer-import')||path.startsWith('/api/library/assistant')||path.startsWith('/api/library/music-studio')||path.startsWith('/api/library/work-posters')||path.startsWith('/api/library/artwork')||path.startsWith('/api/library/music-resources')||path.startsWith('/api/library/verifications')||path.startsWith('/api/library/quality')||path.startsWith('/api/library/series')||path.startsWith('/api/library/deezer-enrichment')||path.startsWith('/api/library/preview-match')||path.startsWith('/api/library/version-previews')?180000:path.startsWith('/api/library/previews?')?25000:12000)
 });
 const result=await response.json();
 if(!response.ok)throw Object.assign(Error(result.error),{status:response.status});
 return result;
}
async function checkPreview(path){
 if(!/^\/api\/music\/(?:preview\/\d{1,20}|local\/[a-f0-9]{32}(?:\/\d{1,3})?)$/.test(path||''))throw Error('Extrait invalide.');
 const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(24000)});
 if(!response.ok||!response.body||!response.headers.get('content-type')?.startsWith('audio/')){
  await response.body?.cancel();
  throw Error('Extrait indisponible.');
 }
 const reader=response.body.getReader();
 try{
  const {value}=await reader.read();
  if(!value?.length)throw Error('Extrait vide.');
 }finally{await reader.cancel();}
}
const eveningClient=randomUUID();
const eveningRequest=(method,data)=>hostRequest('/api/evening',method,method==='POST'?{...data,client:eveningClient}:data);
let presenceCode=null,presenceSentAt=0,presenceTail=Promise.resolve();
function eveningPresence(force=false){
 if(role!=='host'||changingEvening||eveningStatus!=='ready')return;
 const code=activeEvening?.code;
 const desired=code&&!activeEvening?.locked&&isEveningRegieView(view,catalogReturn)?code:null;
 const previous=presenceCode;
 if(desired&&previous!==desired)document.querySelector('#declic-music-preview-dock [data-preview-close]')?.click();
 if(previous===desired&&(!desired||!force&&Date.now()-presenceSentAt<8000))return;
 presenceCode=desired;presenceSentAt=Date.now();
 presenceTail=presenceTail.catch(()=>{}).then(async()=>{
  if(previous&&previous!==desired)await eveningRequest('POST',{code:previous,activity:false}).catch(()=>{});
  if(desired)await eveningRequest('POST',{code:desired,activity:true}).catch(error=>{presenceSentAt=0;if(!previous)toast(error.message);});
 });
}
setInterval(()=>eveningPresence(),8000);
window.addEventListener('pagehide',()=>{
 const code=presenceCode||activeEvening?.code,credential=read('declic.hostKey',null);
 if(code&&credential)void fetch('/api/evening',{method:'POST',headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},body:JSON.stringify({code,client:eveningClient,activity:false}),keepalive:true}).catch(()=>{});
});
async function loadEvening(){
 eveningPresence();
 eveningStatus='loading';if(view==='home')render();
 try{
  let {active}=await eveningRequest();
  const legacy=savedMusicGame('declic.host');
  if(!active&&legacy?.token&&legacy?.room){
   ({active}=await eveningRequest('POST',{adopt:{code:legacy.room,token:legacy.token}}));
   if(!active)localStorage.removeItem('declic.host');
  }
  if(activeEvening?.code&&activeEvening.code!==active?.code)clearEvening();
  activeEvening=active;useEveningHistory();
  for(const key of Object.keys(localStorage))if(key.startsWith('declic.usage.')&&key!=='declic.usage.'+active?.code)localStorage.removeItem(key);
  usbRevision=active?.usb?.revision||0;
  usbQueue=read('declic.usbPending',[]).filter(item=>item.code===active?.code);
  if(usbQueue.length&&!active?.locked)void flushUSB();
  eveningStatus='ready';
 }catch{eveningStatus='error';}
 if(view==='home')render();
}
window.addEventListener('storage',event=>{
 if(event.key==='declic.hostSessionChanged'&&view==='home'&&!changingEvening)void loadEvening();
});
function clearEvening(){
 if(activeEvening?.code)localStorage.removeItem('declic.usage.'+activeEvening.code);
 ceremony=null;
 resetLocalLobbyPreview();
 clearTimeout(wheelTimer);wheel=null;localWheel=null;surprisePending=false;
 clearTimeout(reconnect);reconnect=null;clearTimeout(usbRetry);
 if(ws){ws.stopTimers?.();ws.onclose=null;ws.close();ws=null;}
 game=null;room=null;auth=null;connected=false;usbRevision=0;usbQueue=[];
 for(const key of ['declic.host','declic.localGame','declic.usbPending'])localStorage.removeItem(key);
 desk.stop();desk.id=null;audioReady=false;lastEvent=null;replyDraft={};
 channel.postMessage({type:'ended'});
}
function eveningConfirmation(end=false,reuse=false){
 const dialog=document.createElement('dialog');
 dialog.className='evening-dialog';
 dialog.setAttribute('aria-labelledby','evening-dialog-title');
 dialog.setAttribute('aria-describedby','evening-dialog-message');
 dialog.innerHTML=`<h2 id="evening-dialog-title">${end?'Clôturer définitivement la soirée ?':reuse?'Réutiliser les réglages ?':'Créer une nouvelle soirée ?'}</h2>
  <p id="evening-dialog-message">${end?'Le classement et les statistiques ne seront plus récupérables après cette confirmation.':activeEvening?'La soirée récupérable, ses scores et ses participants seront définitivement supprimés. La nouvelle soirée recevra un nouveau code.':'La nouvelle soirée recevra son propre code.'}</p>
  <div class="evening-dialog-actions"><button type="button" data-action="cancel-evening" autofocus>Annuler</button>
  <button type="button" data-action="${end?'confirm-end':'confirm-evening'}" data-value="${reuse?'reuse':'new'}">${end?'Clôturer définitivement':reuse?'Réutiliser les réglages':'Créer la soirée'}</button></div>`;
 document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
}
function eveningSettingsSnapshot(){
 const {teams,...settings}=config;
 return structuredClone({settings,gamePreferences,playlists:selectedPlaylists});
}
function resetEveningSetup(reused){
 setupStep='game';
 advancedOpen=false;
 invitationsOpen=false;
 selectionPanel='';
 appliedWheel=null;
 playlistShortlist=null;
 catalogMessage='';
 config=reused?structuredClone(reused.settings):{
  ...structuredClone(newDefaults),version:2,universe:'music',mode:'phone',input:'qcm',effect:'normal',source:'catalog'
 };
 config.teams=defaultTeams();
 if(!reused||config.musicGame==='soundtrack')delete config.musicGame;
 if(config.musicGame==='progressive'){
  config.musicGame='blind';config.settings=gameSettings({...config.settings,listening:'progressive'});
 }
 catalogPool=emptyMusicPool();config.catalogFrom='themes';persistPool();
 gamePreferences=structuredClone(reused?.gamePreferences||{});
 selectedPlaylists=(reused?.playlists||[]).map(compatiblePlaylistId);
 write('declic.gamePreferences',gamePreferences);
 savePlaylistSelection();
 saveConfig();
}
async function authorizeSavedEvening(){
 if(!activeEvening?.locked)return true;
 const code=activeEvening.code,legacy=read('declic.host',{});
 const claim={recover:code,...(legacy.room===code?{roomToken:legacy.token}:{})};
 try{
  const result=await eveningRequest('POST',claim);
  activeEvening=result.active;usbRevision=activeEvening.usb?.revision||0;useEveningHistory();
  return true;
 }catch(error){toast(error.message);return false;}
}
async function changeEvening(end=false,reuse=false){
 if(changingEvening||eveningStatus!=='ready')return;
 changingEvening=true;
 document.querySelector('.evening-dialog')?.close();
 if(!await authorizeSavedEvening()){changingEvening=false;render();return;}
 render();
 const previous=activeEvening;
 const savedSettings=previous&&config.musicGame?eveningSettingsSnapshot():
  read('declic.lastEveningSettings',null);
 const expected=previous?.code||null;
 const id=randomUUID();
 try{
  if(rehearsal.active){await closeRehearsalBots();soloMode='';write('declic.soloMode','');}
  const {active}=await eveningRequest(end?'DELETE':'POST',{expected,id});
  clearEvening();
  if(savedSettings)write('declic.lastEveningSettings',savedSettings);
  if(active)resetEveningSetup(reuse?savedSettings:null);
  else view='home';
  activeEvening=active;useEveningHistory();
  if(active)document.querySelector('#declic-music-preview-dock [data-preview-close]')?.click();
  write('declic.hostSessionChanged',id);
  if(active)openHostRoom(active,[],'normal','setup');
  else await loadEvening();
 }catch(error){
  toast([403,409].includes(error.status)?error.message:'Impossible de vérifier la modification. Vérifiez votre connexion.');
  await loadEvening();
 }finally{changingEvening=false;render();void flushUSB();}
}
async function resumeEvening(){
 if(changingEvening)return;
 if(!await authorizeSavedEvening())return;
 if(activeEvening){
  try{await eveningRequest('POST',{code:activeEvening.code,activity:true});}
  catch(error){toast(error.message);return;}
 }
 await desk.unlock();
 if(rehearsal.active&&activeEvening){
  const {players,answered}=await rehearsalRequest({type:'status'});
  rehearsalCount=players;
  rehearsalAnswered=new Set(answered);
 }
 if(!activeEvening){
  const legacy=savedMusicGame('declic.localGame');
  if(!legacy)return;
  try{
   const {active}=await eveningRequest('POST',{expected:null,id:randomUUID()});
   activeEvening=active;useEveningHistory();
   queueUSB(legacy);
   await flushUSB();
   localStorage.removeItem('declic.localGame');
   openUSB(legacy);
  }catch(error){toast(error.message);}
  return;
 }
 if(game&&room===activeEvening.code){view=gameStatus(game)==='empty'?'salon':'studio';render();return;}
 const state=usbQueue.at(-1)?.state??activeEvening.usb?.state;
 if(state){openUSB(state);return;}
 const saved=read('declic.host',{});
 openHostRoom(activeEvening,saved.room===activeEvening.code?saved.questions:[],saved.effect,'resume');
}
function openUSB(state){
 resetLocalLobbyPreview();
 clearTimeout(reconnect);reconnect=null;
 if(ws){ws.stopTimers?.();ws.onclose=null;ws.close();ws=null;}
 room=activeEvening.code;auth={type:'host',token:activeEvening.token};
 game=state;desk.id=null;audioReady=false;view=gameStatus(state)==='empty'?'salon':'studio';
 if(game.phase==='playing')void ensureAudio().catch(error=>toast(error.message));
 void receive();
}
function queueUSB(state){
 if(!activeEvening)return;
 // Keep the in-flight write plus the newest state, including when temporarily offline.
 const first=usbQueue[0];
 const keep=first&&(usbSave||first.revision!==undefined)?[first]:[];
 usbQueue=[...keep,{code:activeEvening.code,id:randomUUID(),state}];
 write('declic.usbPending',usbQueue);
 void flushUSB();
}
function flushUSB(){
 if(usbSave||!usbQueue.length||changingEvening||activeEvening?.locked)return usbSave;
 clearTimeout(usbRetry);
 const item=usbQueue[0];
 item.revision??=usbRevision;
 write('declic.usbPending',usbQueue);
 usbSave=eveningRequest('PUT',item).then(({revision})=>{
  if(activeEvening?.code!==item.code||usbQueue[0]?.id!==item.id)return;
  usbRevision=revision;
  activeEvening.usb={state:item.state,revision};
  usbQueue.shift();
  write('declic.usbPending',usbQueue);
 }).catch(error=>{
  if(activeEvening?.code!==item.code)return;
  if(error.status===409){
   usbQueue=[];localStorage.removeItem('declic.usbPending');
   toast('La sauvegarde a changé dans un autre onglet. Revenez à l’accueil pour la recharger.');
   return;
  }
  toast('Sauvegarde USB en attente de connexion.');
  usbRetry=setTimeout(()=>{usbRetry=null;void flushUSB();},4000);
 }).finally(()=>{
  usbSave=null;
  if(!usbRetry&&usbQueue.length)void flushUSB();
 });
 return usbSave;
}
window.addEventListener('online',()=>{
 if(eveningStatus==='error'&&view==='home')void loadEvening();
 void flushUSB();
});
let vinylPreparation;
const vinylImages=new Map();
let vinylArtworkPool=[];
async function loadVinylArtworkPool(){
 const {tracks}=await hostRequest('/api/library/candidates?playlist=mix');
 const available=tracks.filter(t=>(t.artwork||t.preview?.artwork)&&(config.explicit||!t.explicit));
 if(new Set(available.map(t=>t.artwork||t.preview?.artwork)).size<4){
  try{const fallback=await apiJSON('/api/music/selection?themes=fr,pop,dance');available.push(...(fallback.tracks||[]).filter(t=>config.explicit||!t.explicit));}catch{}
 }
 // Mix the profiles instead of randomly filling the entire reserve with
 // one category. Within each profile, favor the selected playlists.
 const selected=new Set(selectedPlaylists);
 const byProfile=new Map();
 for(const track of shuffle(available)){
  const profile=vinylArtistProfile(track);
  if(!byProfile.has(profile))byProfile.set(profile,[]);
  byProfile.get(profile).push(track);
 }
 const affinity=t=>(t.playlists||[]).filter(id=>selected.has(id)&&id!=='mix').length;
 const buckets=[...byProfile.values()].map(group=>group.sort((a,b)=>affinity(b)-affinity(a)));
 const rows=[];
 for(let index=0;rows.length<160&&buckets.some(group=>index<group.length);index++){
  for(const group of buckets)if(group[index]&&rows.length<160)rows.push(group[index]);
 }
 const verified=[];
 const unique=()=>new Set(verified.map(t=>t.artwork.match(/\/images\/cover\/([^/]+)\//i)?.[1]||t.artwork)).size;
 const verify=async rows=>{for(let offset=0;offset<rows.length&&unique()<36;offset+=8){
  const batch=await Promise.allSettled(rows.slice(offset,offset+8).map(async t=>{const artwork=t.artwork||t.preview?.artwork;await checkVinylImage(artwork);return {...t,artwork};}));
  verified.push(...batch.filter(x=>x.status==='fulfilled').map(x=>x.value));
 }};
 await verify(rows);
 if(unique()<4){try{const fallback=await apiJSON('/api/music/selection?themes=fr,pop,dance');await verify((fallback.tracks||[]).filter(t=>config.explicit||!t.explicit).slice(0,80));}catch{}}
 return verified;
}
function vinylSelectionKey(){
 const imported=!selectedPlaylists.length&&config.catalogFrom==='explorer'?catalogPool.tracks.map(track=>track.id):[];
 return JSON.stringify([selectedPlaylists,imported,config.count,config.duration,config.difficulty,config.themes,explicitPreference,wheelPrefs.avoidSongs]);
}
function checkVinylImage(url){
 if(typeof url!=='string'||!(/^https:\/\//i.test(url)||/^\/api\/music\/(?:card-artwork\/[a-f0-9]{64}\/|artwork\/)[a-f0-9]{64}\.jpg$/.test(url)))return Promise.reject(Error('Pochette indisponible.'));
 if(vinylImages.has(url))return vinylImages.get(url);
 const pending=new Promise((resolve,reject)=>{
  const image=new Image();
  const finish=error=>{
   clearTimeout(timer);
   image.onload=image.onerror=null;
   if(error)reject(Error('Pochette indisponible.'));else resolve();
  };
  const timer=setTimeout(()=>finish(true),8000);
  image.onload=()=>finish(false);
  image.onerror=()=>finish(true);
  image.src=url;
 }).catch(error=>{vinylImages.delete(url);throw error;});
 vinylImages.set(url,pending);
 return pending;
}
async function exactVinylArtwork(track){
 if(track.manualArtwork&&track.artwork)return track.artwork;
 if(/^\/api\/music\/preview\/\d{1,20}$/.test(track.preview||'')){
  const id=track.preview.split('/').at(-1);
  const resolved=await apiJSON('/api/music/artwork/deezer/'+id);
  if(resolved.providerId!==id||!resolved.artwork)throw Error('Pochette de cette édition introuvable.');
  return resolved.artwork;
 }
 return track.artwork;
}
async function prepareVinyl(){
 const key=vinylSelectionKey();
 if(vinylPreparation?.key===key)return vinylPreparation.questions;
 vinylPreparation=undefined;
 vinylImages.clear();
 config.explicit=!explicitPreference;
 const count=Number(config.count)||10;
 try{vinylArtworkPool=await loadVinylArtworkPool();}catch{vinylArtworkPool=[];}
 const settings={...config,challenge:'coverChoice',count,artworkPool:vinylArtworkPool};
 let tracks;
 if(selectedPlaylists.length){
  const index=playlistIndex();
  await resolvePlaylistSelection(selectedPlaylists.map(id=>[id,index.get(id)?.name||verifiedPlaylists[id]?.name||id]));
  tracks=catalogPool.tracks;
 }else{
  if(!catalogPool.tracks.length||config.catalogFrom!=='explorer'&&catalogPool.themeKey!==config.themes.join(','))await loadThemes();
  const candidates=catalogPool.tracks.filter(track=>track.preview&&(track.artwork||/^\/api\/music\/preview\/\d{1,20}$/.test(track.preview))&&(settings.explicit||!track.explicit));
  tracks=[];
  for(let offset=0;offset<candidates.length&&musicQuestions(tracks,settings).length<count;offset+=8){
   const batch=await Promise.allSettled(candidates.slice(offset,offset+8).map(async track=>{
    const artwork=await exactVinylArtwork(track);
    await Promise.all([checkVinylImage(artwork),checkPreview(track.preview)]);
    return {...track,artwork};
   }));
   tracks.push(...batch.filter(result=>result.status==='fulfilled').map(result=>result.value));
  }
 }
 const questions=musicQuestions(tracks,settings);
 if(questions.length<count)throw vinylSelectionError(questions.length,count);
 if(key!==vinylSelectionKey())throw Error('La sélection a changé. Relancez la vérification.');
 vinylPreparation={key,questions};
 return questions;
}
function vinylSelectionError(playable,required){
 return Error(`Vinyl Factory : ${playable} / ${required} extraits jouables parmi les titres vérifiés. Il faut au moins quatre pochettes différentes. Changez de playlist ou réduisez le nombre de manches.`);
}
let blindPreparation;
function blindKey(){
 return JSON.stringify([selectedPlaylists,config.mode,config.input,config.challenge,config.count,config.duration,config.difficulty,config.settings.listening,config.themes,explicitPreference,wheelPrefs.avoidSongs]);
}
async function prepareBlind(){
 const key=blindKey();
 if(blindPreparation?.key===key)return blindPreparation.questions;
 config.explicit=!explicitPreference;
 let questions;
 if(selectedPlaylists.length){
  const names=playlistIndex();
  await resolvePlaylistSelection(selectedPlaylists.map(id=>[id,names.get(id)?.name||verifiedPlaylists[id]?.name||id]),{allowPartial:true});
  questions=selectedQuestions();
 }else{
  if(!catalogPool.tracks.length||config.catalogFrom!=='explorer'&&catalogPool.themeKey!==config.themes.join(','))await loadThemes();
  const tracks=[],count=Number(config.count)||10;
  const candidates=catalogPool.tracks.filter(track=>track.preview&&(config.explicit||!track.explicit));
  for(let offset=0;offset<candidates.length&&tracks.length<count;offset+=8){
   const batch=await Promise.allSettled(candidates.slice(offset,offset+8).map(async track=>{
    await checkPreview(track.preview);
    return track;
   }));
   tracks.push(...batch.filter(item=>item.status==='fulfilled').map(item=>item.value));
  }
  questions=musicQuestions(tracks,config);
 }
 if(key!==blindKey())throw Error('La sélection a changé. Relancez la vérification.');
 blindPreparation={key,questions};
 return questions;
}
let cinemaPreparation;
function isCinema(mode){return ['soundtrack','tvThemes','allSoundtracks'].includes(mode);}
function workKey(value){return (value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function cinemaKey(){
 return JSON.stringify([selectedPlaylists,config.catalogFrom,config.soundtrackCategory,config.soundtrackChoices,config.count,config.duration,explicitPreference,wheelPrefs.avoidSongs]);
}
async function prepareCinema(){
 if(cinemaPreparation?.key===cinemaKey())return cinemaPreparation.questions;
 config.explicit=!explicitPreference;
 if(selectedPlaylists.length){
  const names=playlistIndex();
  await resolvePlaylistSelection(selectedPlaylists.map(id=>[id,names.get(id)?.name||id]),{allowPartial:true});
 }
 const key=cinemaKey();
 const questions=await loadSpecialQuestions(config.soundtrackCategory||'soundtrack',selectedPlaylists.length>0);
 if(key!==cinemaKey())throw Error('La sélection a changé. Relancez la vérification.');
 cinemaPreparation={key,questions};
 return questions;
}
let battlePreparation;
function battleKey(){
 return JSON.stringify([selectedPlaylists,config.coversDirection,config.count,config.duration,explicitPreference,wheelPrefs.avoidSongs]);
}
async function prepareBattle(){
 const key=battleKey();
 if(battlePreparation?.key===key)return battlePreparation.questions;
 config.explicit=!explicitPreference;
 if(selectedPlaylists.length){
  const names=playlistIndex();
  await resolvePlaylistSelection(selectedPlaylists.map(id=>[id,names.get(id)?.name||id]),{allowPartial:true});
 }
 const questions=await loadSpecialQuestions('coversQuiz',selectedPlaylists.length>0);
 if(key!==battleKey())throw Error('La sélection a changé. Relancez la vérification.');
 battlePreparation={key,questions};
 return questions;
}
async function verifyGameAudio(questions,reserves=[]){
 const chosen=[],unavailable=[],substitutions=[];
 const names=question=>question.title||question.prompt;
 async function available(q){
  const preview=questionPreview(q);
  if(preview){
   const {duration}=await desk.checkExcerpt(preview);
   if(q.kind==='lyrics'&&q.cutAt>=duration)throw Error('La coupure dépasse la durée de l’extrait.');
   return;
  }
  if(q.mediaKey){if(await getBlob(q.mediaKey))return;throw Error('Fichier introuvable');}
  if(['audio','lyrics'].includes(q.kind)&&!q.notes?.length)throw Error('Extrait introuvable');
 }
 for(let offset=0;offset<questions.length;offset+=6){
  const batch=questions.slice(offset,offset+6);
  const checks=await Promise.allSettled(batch.map(available));
  for(const [index,q] of batch.entries()){
   if(checks[index].status==='fulfilled'){chosen.push(q);continue;}
   let replacement;
   while(reserves.length&&!replacement){
    const candidate=reserves.shift();
    try{await available(candidate);replacement=candidate;}catch{}
   }
   if(replacement){chosen.push(replacement);substitutions.push(names(q)+' → '+names(replacement));}
   else unavailable.push(names(q)+' ('+checks[index].reason.message+')');
  }
 }
 if(unavailable.length)throw Error('Extraits indisponibles : '+unavailable.slice(0,5).join(' · ')+
  (unavailable.length>5?` · + ${unavailable.length-5} autres`:'')+'. Ajustez la sélection ou réessayez.');
 return {questions:chosen,substitutions};
}
async function launch(verifiedDuos){if(busy)return;
 if(config.musicGame==='soundtrack'){toast('Cinéma musical est archivé. Choisissez un autre jeu et une playlist cinéma/TV.');return;}busy=true;launchError='';catalogMessage='';audioError='';render();
 try{
 try{const visuals=await hostRequest('/api/library/work-posters');(await import('./work-posters.js')).setWorkPosters(visuals.posters);}catch{/* Missing artwork must never stop playback. */}
 const blind=config.musicGame==='blind';
 const mountain=config.musicGame==='tyrolien';
 const demoMountain=mountain&&config.source==='demo'&&!selectedPlaylists.length;
 config.effect='normal';
 if(!demoMountain)config.source='catalog';
 if(config.challenge==='lyrics')config.challenge='title';
 config.explicit=!explicitPreference;
 const special=config.source==='catalog'&&Object.hasOwn(SPECIAL_TRACKS,config.musicGame)?config.musicGame:null;
 const chain=config.musicGame==='chain'&&config.source==='catalog'&&config.universe==='music';
 if(rehearsal.active&&soloMode==='humans'&&chain&&!rehearsalCount&&(game?.teams?.length||0)>0&&(game?.teams?.length||0)<3){const missing=3-game.teams.length;const {players}=await rehearsalRequest({type:'start',count:missing});rehearsalCount=players;toast('Maillon faible : '+players+' figurant(s) pour atteindre trois participants.');}
 const bingo=config.musicGame==='bingo'&&config.source==='catalog'&&config.universe==='music';
 const survival=config.musicGame==='survival'&&config.source==='catalog'&&config.universe==='music';
 const covers=config.musicGame==='covers'&&config.source==='catalog'&&config.universe==='music';
 if(game?.hostPlayer&&(config.mode!=='phone'||config.input==='buzzer'))throw Error('Pour jouer aussi, choisissez QCM ou réponses écrites sur téléphone, ou retirez votre rôle de joueur dans le salon.');
 if((chain||special||bingo||survival||covers)&&(config.mode!=='phone'||config.input!=='qcm'))throw Error('Ce jeu se joue en QCM sur téléphone.');
 if(covers)config.challenge='coverChoice';
 if(!blind&&!covers&&!['coversQuiz','soundtrack'].includes(special)&&!demoMountain&&selectedPlaylists.length){
  playlistGroups=(await hostRequest('/api/library')).categories;playlistLoadedAt=Date.now();
  const index=playlistIndex();
  const choices=selectedPlaylists.map(id=>index.get(id)||verifiedPlaylists[id]).filter(Boolean).map(item=>[item.id,item.name]);
  if(choices.length!==selectedPlaylists.length)throw Error('Une playlist sélectionnée est introuvable. Retirez-la puis réessayez.');
  await resolvePlaylistSelection(choices);
 }
 if(!blind&&!covers&&!special&&config.source==='catalog'&&config.universe==='music'&&(!catalogPool.tracks.length||config.catalogFrom!=='explorer'&&catalogPool.themeKey!==config.themes.join(',')))await loadThemes();
 const selection=special==='soundtrack'?(config.soundtrackCategory||'soundtrack'):special;
 let qs=demoMountain?DEMO.filter(q=>q.kind==='audio').map(q=>({...q,title:q.answer,artist:q.id==='m2'?'Ludwig van Beethoven':'Traditionnel',titleAliases:q.aliases,target:'title'})):selection==='coversQuiz'?(verifiedDuos||await prepareBattle()):special==='soundtrack'?await prepareCinema():selection?await loadSpecialQuestions(selection,selectedPlaylists.length>0):covers?await prepareVinyl():blind?await prepareBlind():selectedQuestions();if(!qs.length)throw Error(covers?'Choisissez des titres issus d’au moins quatre albums différents.':config.challenge==='artistTitle'?'Il faut au moins 4 titres du même artiste pour ce défi. Recherchez un artiste dans Les musiques.':'Aucun contenu jouable dans cette sélection. Ajoutez des titres ou choisissez Découverte.');
 qs=uniqueMusicQuestions(qs);
 if(bingo){
  if(qs.length<BINGO_DRAW_SIZE)throw Error('Choisissez au moins 40 chansons avec un extrait disponible.');
  qs=qs.map(q=>({...q,prompt:q.target==='screenWork'?q.prompt:config.challenge==='artist'?'Qui interprète cet extrait ?':'Quel est le titre de cet extrait ?'}));
 }
 if(!special&&!bingo&&config.effect==='image'){qs=qs.filter(q=>q.kind==='image'||q.artwork);if(!qs.length)throw Error('Choisissez des questions avec une image ou des pochettes pour cet effet.');}
 const requested=special==='timeline'?Math.max(5,Number(config.timelineCount)||5)+1:bingo?BINGO_DRAW_SIZE:config.count;
 if(!verifiedDuos&&!mountain&&qs.length<requested)throw Error(`La sélection contient ${qs.length} question(s) pour ${requested} demandées. Ajoutez des titres ou réduisez le nombre de questions.`);
 const reserves=!special&&!bingo&&!covers&&!demoMountain?uniqueMusicQuestions([...qs,...musicQuestions(catalogPool.tracks,{...config,count:qs.length+16})]).slice(qs.length):[];
 const checked=await verifyGameAudio(qs,reserves);
 qs=checked.questions;
 if(checked.substitutions.length)toast('Extraits remplacés : '+checked.substitutions.slice(0,3).join(' · '));
 if(!availableGame(config.musicGame||'blind'))throw Error('Ce jeu nécessite des téléphones.');
 if(config.mode==='usb'){const keys=config.teams.map(t=>t.key.toLowerCase());if(keys.some(k=>!k.trim())||new Set(keys).size!==keys.length)throw Error('Attribuez une touche différente à chaque équipe.');if(config.teams.some(t=>!t.name.trim()))throw Error('Donnez un nom à chaque équipe.');}
 await desk.unlock();
 const questions=qs.map(q=>({...q,id:randomUUID(),duration:bingo||special==='timeline'?30:Math.min(q.audioUrl?30:90,Math.max(config.duration,q.kind==='lyrics'?q.cutAt+5:0)),target:q.target,artwork:q.artwork}));
 if(!activeEvening)throw Error('Créez une soirée depuis l’accueil.');
 const localQuestions=questions.flatMap(q=>{const localId=typeof q.trackId==='string'&&q.trackId.match(/^local-([a-f0-9]{32})$/)?.[1];return localId&&q.kind==='audio'?[{id:q.id,localId,target:q.target}]:[];});
 if(localQuestions.length){
  try{
   const difficulty=['easy','medium','balanced','hard'].includes(config.excerptDifficulty)?config.excerptDifficulty:config.difficulty||'balanced';
   const {choices}=await hostRequest('/api/library/music-studio','POST',{action:'select',questions:localQuestions,difficulty,input:config.mode==='phone'?config.input:'buzzer'});
   const starts=new Map(choices.map(c=>[c.id,c.start]));
   for(const q of questions)if(starts.has(q.id)){
    q.clipStart=starts.get(q.id);
    q.audioUrl=questionPreview(q);
   }
  }catch(error){toast('Sélection variable indisponible : extraits habituels conservés. '+error.message);}
 }
 const showTheme=playlistShowTheme(config.source==='catalog'?(catalogPool.playlistIds||[]):[]);
 if(config.mode==='usb'){
  const state=createGame(questions,config.teams,'usb','text',config.settings);
  state.effect=config.effect;
  state.musicGame=config.musicGame;
  state.showAnimations=showAnimations;
  state.showTheme=showTheme;
  state.eveningTotals=game?.mode==='usb'?eveningTotals(game):{};
  state.completedGames=game?.mode==='usb'?saveGameSnapshot(game):[];
  state.playlist=selectedPlaylists.map(id=>playlistIndex().get(id)?.name||id);
  queueUSB(state);openUSB(state);recordLaunch();return;
 }
 if(usbQueue.length)throw Error('Attendez la sauvegarde USB avant de changer de mode.');
 let timelineAnchor, timelineOpening;
 if(special==='timeline'){
  if(questions.length<6)throw Error('Il faut au moins six chansons datées et jouables, dont une pour commencer.');
  timelineOpening=questions.shift();
  const {id,title,artist,year}=timelineOpening;
  timelineAnchor={id,title,artist,year};
 }
 const clean=questions.map(({mediaKey,mediaType,notes,audioUrl,...q})=>q);
 const existing={room:activeEvening.code,token:activeEvening.token};
 const effect=bingo||special?'normal':config.effect;
 const data=await requestRoom({...existing,questions:clean,playlist:selectedPlaylists.map(id=>playlistIndex().get(id)?.name||id),mountain:mountain?{levels:Math.max(5,Math.min(9,Number(config.mountainLevels)||6)),bonuses:config.mountainAttacks!=='off',individual:config.participation==='individual'}:undefined,input:config.input,musicGame:config.musicGame,showAnimations,showTheme,teamPlay:sharedTeamsSelected(),randomTeamCount:sharedTeamsSelected()?game?.teamPlan?.groups.length||2:0,settings:{...config.settings,autoHost:config.settings.autoHost&&automaticChoicesAvailable(),survival,survivalSuddenDeath:survival,bingo,bingoQcm:bingo,chain,chainCycle:chain?6:undefined,timelineMode:timelineAnchor?(config.timelineMode||'collective'):undefined,timelineAnchor,listening:bingo||chain?'continuous':config.settings.listening},effect});
 if(activeEvening.usb?.state){
  const {revision}=await eveningRequest('PUT',{code:activeEvening.code,revision:usbRevision,id:randomUUID(),state:null});
  usbRevision=revision;activeEvening.usb={state:null,revision};
 }
 recordLaunch();
 openHostRoom(data,timelineOpening?[timelineOpening,...questions]:questions,effect,'studio');
 }catch(e){launchError=e.message||'Impossible de préparer la partie.';view='setup';}finally{busy=false;render();}
}
let mountainRefresh=0;
function receiveMountainAnswer(message){
 if(!game?.mountain||game.phase!=='playing'||message.questionId!==currentQ()?.id||message.revision<=game.revision)return;
 game.revision=message.revision;
 if(role==='tv'&&Number.isInteger(message.count)){
  game.audienceAnswered=message.count;
  updateTVRound($('#app'),game,roundNow());
  return;
 }
 if(role!=='host')return;
 game.answers[message.player]=message.result;
 if(!mountainRefresh)mountainRefresh=requestAnimationFrame(()=>{
  mountainRefresh=0;
  if(game?.mountain&&game.phase==='playing'&&view==='studio')render();
 });
}
let bingoRefresh=0;
function receiveBingoAnswer(message){
 if(!game?.settings?.bingo||game.phase!=='playing'||message.index!==game.index||message.revision<=game.revision)return;
 game.revision=message.revision;
 game.bingoAnswered=message.count;
 if(message.me){
  game.me=message.me;
  pendingBingo=undefined;
 }
 if(message.result)game.answers[message.player]=message.result;
 if(bingoRefresh)return;
 bingoRefresh=requestAnimationFrame(()=>{
  bingoRefresh=0;
  if(game?.settings?.bingo&&game.phase==='playing')void receive();
 });
}
function returnToJoin(message,keepCode=false){
 networkNotice('');
 clearTimeout(reconnect);reconnect=null;
 clearPlayerSession(room);
 if(!keepCode)room=null;
 history.replaceState(null,'',room?'/join?code='+encodeURIComponent(room):'/join');
 view='join';game=null;wheel=null;ceremony=null;teamId=null;auth=null;busy=false;connected=false;
 joinMessage=message;
 render();
 $('#join-form').elements[room?'name':'code'].focus();
}
// Local TV discovery is read-only and independent of the host tab.
let tvSessionCode=null,tvSessionMode=null,tvUSBRevision=null,tvDiscoveryBusy=false,tvSessionEpoch=0;
function restoreTVCeremony(state){
 const saved=state?.tvCeremony;
 ceremony=saved?.ranking||null;
 ceremonyDisplay=saved?.display;
 if(saved)showAnimations=saved.animation!==false;
}
function leaveTVSession(){
 tvSessionEpoch++;
 clearTimeout(reconnect);reconnect=null;
 if(ws){ws.stopTimers?.();ws.onclose=null;ws.onmessage=null;ws.close();ws=null;}
 connected=false;room=null;auth=null;game=null;wheel=null;ceremony=null;
 tvSessionCode=null;tvSessionMode=null;tvUSBRevision=null;
 localLobbyPreview=null;lastEvent=null;lastShowLeader=null;serverClock=null;
 tvAudioClips.clear();desk.stop();desk.id=null;audioReady=false;
 clearTimeout(spectacleTimer);$('.tv-spectacle-cue')?.remove();$('.cartoucheur-visual-overlay')?.remove();$('#confetti')?.replaceChildren();
 render();
}
async function discoverTVSession(){
 if(role!=='tv'||tvDiscoveryBusy)return;
 tvDiscoveryBusy=true;
 try{
  const epoch=tvSessionEpoch;
  const preferred=tvSessionCode||room;
  const response=await fetch('/api/tv/session'+(preferred?'?code='+encodeURIComponent(preferred):''),{cache:'no-store',signal:AbortSignal.timeout(3500)});
  // On a non-local server or a network failure retain the last valid stage.
  if(!response.ok)return;
  const session=await response.json();
  if(epoch!==tvSessionEpoch)return;
  if(session.status==='none'){
   // An explicitly opened legacy room may not belong to a managed evening.
   if(tvSessionMode||tvSessionCode){leaveTVSession();}
   else if(room){
    const status=await fetch('/api/rooms/'+room,{cache:'no-store',signal:AbortSignal.timeout(3000)}).then(r=>r.status);
    if(status===404)leaveTVSession();
   }
   return;
  }
  if(session.status!=='active'||! /^[A-Z2-9]{8}$/.test(session.code))return;
  if(session.mode==='usb'&&session.state){
   const changed=tvSessionCode!==session.code||tvSessionMode!=='usb';
   if(changed){
    if(ws){ws.stopTimers?.();ws.onclose=null;ws.onmessage=null;ws.close();ws=null;}
    clearTimeout(reconnect);room=null;auth=null;serverClock=null;
    if(game?.mode!=='usb'){game=null;wheel=null;ceremony=null;lastEvent=null;}
    tvUSBRevision=null;
   }
   tvSessionCode=session.code;tvSessionMode='usb';connected=true;
   if(tvUSBRevision!==session.revision){
    tvUSBRevision=session.revision;
    const incoming=session.state;
    const existing=game?.mode==='usb'&&game.question?.id===incoming.question?.id?game.question:null;
    // Keep same-browser media enrichments; the server provides the public state.
    if(existing)incoming.question={...Object.fromEntries(['audioUrl','mediaKey','notes','imageUrl','mediaKind'].filter(k=>existing[k]!==undefined).map(k=>[k,existing[k]])),...incoming.question};
    if(!game||game.gameId!==incoming.gameId||!Number.isFinite(game.revision)||game.revision<=incoming.revision){
     game=incoming;restoreTVCeremony(game);void receive();
    }
   }
   if(changed)channel.postMessage({type:'request'});
  }else if(session.mode==='phone'){
   if(room!==session.code||tvSessionMode==='usb'||!ws){
    if(room!==session.code||tvSessionMode==='usb'){game=null;wheel=null;ceremony=null;localLobbyPreview=null;lastEvent=null;desk.stop();desk.id=null;audioReady=false;}
    tvSessionCode=session.code;tvSessionMode='phone';tvUSBRevision=null;
    room=session.code;auth={type:'tv'};connect();
   }else{tvSessionCode=session.code;tvSessionMode='phone';}
  }
 }catch{/* Temporary disconnect: never replace an active stage with idle. */}
 finally{tvDiscoveryBusy=false;}
}
let reconnectAttempt=0,reconnectRoom=null;
function scheduleReconnect(socket){
 if(ws!==socket||socket.superseded||!room||!auth||reconnect!==null)return;
 reconnect=setTimeout(()=>{
  reconnect=null;
  if(ws===socket&&room&&auth&&navigator.onLine!==false)connect();
 },reconnectDelay(reconnectAttempt++));
}
let networkNoticeTimer;
function networkNotice(status){
 clearTimeout(networkNoticeTimer);
 if(role!=='player')return;
 let notice=document.getElementById('network-notice');
 if(!notice){
  notice=document.createElement('div');notice.id='network-notice';
  notice.setAttribute('role','status');document.body.append(notice);
 }
 notice.textContent=status;
 notice.hidden=!status;
 if(status==='Connexion rétablie')networkNoticeTimer=setTimeout(()=>{notice.hidden=true;},2200);
}
function connect(){
 clearTimeout(reconnect);reconnect=null;
 if(!room||!auth)return;
 if(reconnectRoom!==room){reconnectRoom=room;reconnectAttempt=0;serverClock=null;}
 if(ws){ws.stopTimers?.();ws.onclose=null;ws.onmessage=null;ws.close();}
 connected=false;
 const playerConnection=auth?.type==='join';
 const roomPath='/api/rooms/'+room;
 const socket=ws=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}${roomPath}`);
 let opened=false,requestedAt=null;
 let syncTimeout,handshakeTimeout;
 let pingSent=null,nextPing=performance.now()+heartbeatDelay(),stableAt=null,lastReceived=performance.now();
 const stopTimers=()=>{clearTimeout(syncTimeout);clearTimeout(handshakeTimeout);};
 const fail=()=>{
  if(ws!==socket||socket.readyState>=WebSocket.CLOSING)return;
  connected=false;networkNotice('Connexion perdue · reconnexion automatique');
  socket.close(4000,'Connexion interrompue');
  scheduleReconnect(socket);
 };
 socket.stopTimers=stopTimers;
 handshakeTimeout=setTimeout(fail,20000);
 socket.probe=(force=false,waking=false)=>{
  if(ws!==socket||socket.readyState!==WebSocket.OPEN)return;
  const now=performance.now();
  if(waking&&pingSent!==null&&now-pingSent>15000)pingSent=null;
  if(pingSent!==null){
   if(now-pingSent>15000){
    if(lastReceived>pingSent&&now-lastReceived<5000){pingSent=null;nextPing=now;}else fail();
   }
   else if(now-pingSent>5000&&playerConnection)networkNotice('Connexion instable…');
   return;
  }
  if(stableAt!==null&&now-stableAt>=30000)reconnectAttempt=0;
  if(!force&&now<nextPing)return;
  if(force&&now-lastReceived<250)return;
  pingSent=now;
  socket.send('ping:'+Math.round(now));
 };
 if(playerConnection&&view!=='join')networkNotice('Reconnexion en cours…');
 socket.onopen=()=>{
  opened=true;
  connected=!playerConnection&&role!=='cartoucheur';
  requestedAt=performance.now();
  socket.send(JSON.stringify(playerConnection?{...auth,compactAnswer:true,deltaState:true}:auth));
 };
 socket.onmessage=event=>{
  if(ws!==socket)return;
  lastReceived=performance.now();
  if(event.data==='pong')return;
  if(typeof event.data==='string'&&event.data.startsWith('pong:')){
   const [,echo,time]=event.data.split(':');
   if(pingSent!==null&&Number(echo)===Math.round(pingSent)){
    const sample=clockSample(Number(time),pingSent,lastReceived);
    if(sample)serverClock=sample;
    pingSent=null;nextPing=lastReceived+heartbeatDelay();
    if(socket.stateReceived&&connected)networkNotice('');
   }
   return;
  }
  try{
   const message=JSON.parse(event.data);
   if(message.type==='cartoucheur-visual'){showCartoucheurVisual(message);return;}
   if(message.type==='cartoucheur-command'){handleCartoucheurCommand(message);return;}
   if(message.type==='cartoucheur-fired'){
    if(role==='cartoucheur')cartoucheurToast(message.delivered?'Commande transmise.':
     message.kind==='visual'?'Aucun écran TV connecté.':'Régie indisponible. Réessayez après sa reconnexion.');
    return;
   }
   if(message.type==='cartoucheur-ready'){clearTimeout(handshakeTimeout);stableAt=performance.now();connected=true;void cartoucheurLoadAssets();render();return;}
   if(message.type==='spectacle'){receiveShowCue(message);return;}
   if(message.type==='tv-invitation'){if(game&&['host','tv'].includes(role)){game.tvInvitation=message.visible===true;render();}return;}
   if(message.type==='question-display'){
    if(role==='host'&&game&&message.questionId===(game.settings?.bingo?bingoQuestionId(game):currentQ()?.id)){
     game.displayedPlayers=[...new Set([...(game.displayedPlayers||[]),message.player])];
     renderDeskSide();
    }
    return;
   }
   if(message.type==='presence'){
    if(role==='host'&&game){game.connectedPlayers=message.connectedPlayers;game.network=message.network;renderDeskSide();}
    return;
   }
   if(message.type==='team-plan'){
    if(game){game.teamPlan=message.teamPlan;render();}
    return;
   }
   if(message.type==='ceremony'){showCeremony(message);return;}
   if(message.type==='roulette'){showWheel(message.wheel);return;}
   if(message.type==='mountain-answer'){receiveMountainAnswer(message);return;}
   if(message.type==='bingo-answer'){receiveBingoAnswer(message);return;}
   if(message.type==='received'){
    if(role==='player'&&message.accepted===false&&pendingAnswer&&message.questionId===pendingAnswer.id){
     // The server immediately follows a rejected answer with its authoritative state.
     clearPendingAnswer();
    }
    return;
   }
   if(message.type==='karaoke-state'){if(game&&message.karaoke?.key===game.karaoke?.key&&message.revision>=game.revision){game.karaoke=message.karaoke;render();}return;}
   if(message.type==='round-answer'){
    if(role==='player'&&game?.phase==='playing'&&message.questionId===currentQ()?.id&&message.revision>game.revision){
     game.me=message.me;
     if(message.karaoke)game.karaoke=message.karaoke;
     game.revision=message.revision;
     if(game.joker)game.joker.canRetry=message.canRetry;
     void receive();
    }
    return;
   }
   if(message.type==='error'){
    busy=false;
    if(role==='cartoucheur'){
     if(/cartoucheur expir|accès au cartoucheur refusé/i.test(message.message||'')){
      socket.onclose=null;stopTimers();socket.close();
      resetCartoucheurPairing(message.message);return;
     }
     cartoucheurToast(message.message||'Cette commande n’a pas pu être envoyée.');return;
    }
    if(playerConnection&&!connected){
     socket.onclose=null;
     stopTimers();socket.close();
     if(message.code==='player-session-missing'){
      returnToJoin(message.message,true);
     }else if(/expir/.test(message.message)){
      returnToJoin('Cette soirée est terminée. Saisissez un autre code.');
     }else if(view==='join'){
      updateJoinForm(message.message,/nom|pseudo|prénom/.test(message.message)?'name':undefined);
     }else{
      render();
      scheduleReconnect(socket);
     }
     return;
    }
    if(pendingBingo){pendingBingo=undefined;render();}
    if(pendingAnswer){pendingAnswer=null;$('#app')._lastPhoneMarkup=null;render();}
    if(role==='tv'&&/expir|introuvable|refus/i.test(message.message||'')){leaveTVSession();void discoverTVSession();return;}
    toast(message.message);
    if(/expir|introuvable|refus|commencé|déjà|maximum|Entrez/.test(message.message)){
     socket.onclose=null;stopTimers();socket.close();connected=false;
    }
    return;
   }
   if(message.type==='session'){
    teamId=message.id;
    savePlayerSession(room,{id:message.id,token:message.token});
    auth={type:'join',token:message.token};
    role='player';view='phone';busy=false;
    return;
   }
   if(!['state','state-patch'].includes(message.type))return;
   const frame=receiveStateFrame(socket.stateCache,message);
   if(frame.ignored)return;
   if(frame.resync){
    if(!socket.recoveringFrame){socket.recoveringFrame=true;socket.requestState?.(true);}
    return;
   }
   if(message.type==='state')socket.recoveringFrame=false;
   socket.stateCache=frame.cache;
   message.state=frame.state;
   if(game?.mode==='phone'&&connected&&socket.stateReceived&&message.state.revision<game.revision)return;
   if(Number.isFinite(message.serverTime)&&(requestedAt!==null||!serverClock)){
    const sample=performance.now();
    serverClock=(requestedAt!==null?clockSample(message.serverTime,requestedAt,sample):null)||serverClock||{time:message.serverTime,sample};
   }
   requestedAt=null;
   clearTimeout(syncTimeout);
   const firstState=!socket.stateReceived;
   socket.stateReceived=true;
   clearTimeout(handshakeTimeout);
   connected=true;
   if(firstState){stableAt=performance.now();networkNotice(reconnectAttempt>0?'Connexion rétablie':'');}
   game=message.state;
   if(role==='tv'&&Object.hasOwn(game,'tvCeremony'))restoreTVCeremony(game);
   if(pendingTimelineStart&&pendingTimelineStart!==roundStartKey(game,room)&&pendingTimelineStart!==nextTimelineStartKey(game,room))pendingTimelineStart=null;
   // A previous launch may have been lost during transport. Retry only after
   // the server confirms the round is still ready, never after an audio error.
   if(firstState&&role==='host'&&game.phase==='ready'&&!audioError)autoAttempt=null;
   if(role==='tv'&&game.question){const clip=tvAudioClips.get(game.question.id);if(clip)game.question={...game.question,...clip};else if(tvAudioEnabled&&tvAudioRequestedId!==game.question.id){tvAudioRequestedId=game.question.id;channel.postMessage({type:'request'});}}
   wheel=game.roulette||null;
   if(role==='host'&&resumeOnConnect){
    resumeOnConnect=false;
    if(game.showPreview){
     if(game.showPreview.game&&config.musicGame!==game.showPreview.game)selectGame(game.showPreview.game,false);
     setupStep={cast:'cast',world:'music',rules:'rules'}[game.showPreview.stage]||'game';
     view='setup';
    }else if(gameStatus(game)==='empty')view='salon';
   }
   applyWheelResult(wheel);
   if(game.tyrolien){void receive();return;}
   game.teams=game.teams.map(({id,name,score,key,streak,eliminated,lives,bingo,avatar,timelineElapsed})=>
    ({id,name,score,key,streak,eliminated,lives,bingo,avatar,timelineElapsed}));
   if(role==='host'){
    const heard=game.playedTracks||[];
    if(heard.some(id=>!eveningUsage.songs.includes(id)))rememberUsage('songs',heard);
    if(!game.questions.length&&game.event?.type==='salon'){desk.stop();desk.id=null;}
    const saved=read('declic.host',{});
    if(saved.room===room){
     game.effect=saved.effect||game.effect;
     const originals=new Map(saved.questions?.map(q=>[q.id,q]));
     game.questions=game.questions.map(q=>({...originals.get(q.sourceId||q.id),...q}));
    }
    if((game.phase==='playing'||game.karaoke?.active)&&audioLoading?.id!==currentQ()?.id&&(!audioReady||desk.id!==currentQ()?.id)){
     void ensureAudio().catch(error=>{audioError=error.message;toast(error.message);render();});
    }
   }
   void receive();
  }catch{toast('Erreur de synchronisation.');}
 };
 socket.requestState=(force=false)=>{
  if(socket.readyState!==WebSocket.OPEN||!socket.stateReceived||(!force&&requestedAt!==null))return;
  requestedAt=performance.now();
  socket.send(JSON.stringify({type:'sync-state'}));
  clearTimeout(syncTimeout);
  syncTimeout=setTimeout(()=>{
   requestedAt=null;
   // A congested room is not evidence that the transport is dead.
   socket.probe(true);
   if(socket.recoveringFrame&&ws===socket)socket.requestState(true);
  },12000);
 };
 socket.onclose=async event=>{
  stopTimers();
  if(ws!==socket)return;
  pendingTimelineStart=null;
  networkNotice(event.code===4001?'':'Connexion perdue · reconnexion automatique');
  connected=false;
  if(event.code===4002){socket.superseded=true;clearTimeout(reconnect);networkNotice('Session ouverte sur un autre écran. Actualisez pour la reprendre.');render();return;}
  if(event.code===4001){
   busy=false;
   if(playerConnection)returnToJoin('Cette soirée est terminée. Saisissez un autre code.');
   else if(role==='host'&&!changingEvening){clearEvening();view='home';void loadEvening();}
   else if(role==='cartoucheur')resetCartoucheurPairing('La soirée est terminée. Saisissez le code de la nouvelle soirée.');
   else if(role==='tv'){leaveTVSession();void discoverTVSession();}
   return;
  }
  if(playerConnection&&!opened){
   const status=await fetch(roomPath,{cache:'no-store',signal:AbortSignal.timeout(4000)})
    .then(response=>response.status).catch(()=>null);
   if(ws!==socket)return;
   if(status===404){
    if(view!=='join'){
     returnToJoin('Cette soirée est terminée. Saisissez un autre code.');
    }else{
     busy=false;
     updateJoinForm('Ce code ne correspond à aucune soirée active.','code');
    }
    return;
   }
  }
  busy=false;
  if(playerConnection&&view==='join'){
   networkNotice('');
   updateJoinForm('Connexion impossible. Vérifiez le Wi-Fi et réessayez.');
   return;
  }
  render();
  scheduleReconnect(socket);
 };
}
function wakeConnection(){
 if(!room||!auth)return;
 if(ws?.readyState===WebSocket.OPEN)ws.probe?.(true,true);
 else if(ws?.readyState!==WebSocket.CONNECTING&&ws)scheduleReconnect(ws);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')wakeConnection();});
window.addEventListener('online',wakeConnection);
window.addEventListener('offline',()=>{if(role==='player'&&room)networkNotice('Wi-Fi indisponible · reconnexion automatique');});
setInterval(()=>{if(document.visibilityState==='visible')ws?.probe?.();},2000);
const recordedExcerpts=new Set(),recordedExcerptResults=new Set();
function rememberExcerptResult(){
 if(game?.musicGame!=='blind'||game.mode!=='phone'||!['text','qcm'].includes(game.input)||game.settings?.listening==='progressive')return;
 const round=game.history?.at(-1),q=round?.question;
 if(!q||!Number.isInteger(q.clipStart)||!['title','artist','both'].includes(q.target)||recordedExcerptResults.has(q.id)||!round.results?.length)return;
 const localId=typeof q.trackId==='string'&&q.trackId.match(/^local-([a-f0-9]{32})$/)?.[1];if(!localId)return;
 recordedExcerptResults.add(q.id);if(recordedExcerptResults.size>1000)recordedExcerptResults.delete(recordedExcerptResults.values().next().value);
 const correct=round.results.filter(r=>roundOutcome(q,r.result)==='complete'),times=correct.map(r=>responseElapsed(r.result)).filter(t=>Number.isFinite(t)&&t>=0&&t<=3600000);
 const responded=round.results.filter(r=>roundOutcome(q,r.result)!=='absent').length;
 void hostRequest('/api/library/music-studio','POST',{action:'result',id:q.id,localId,start:q.clipStart,result:{target:q.target,input:game.input,total:round.results.length,correct:correct.length,responded,timed:times.length,timeSumMs:Math.round(times.reduce((sum,t)=>sum+t,0))}}).catch(error=>{recordedExcerptResults.delete(q.id);console.warn('Statistiques des extraits :',error.message);});
}
function rememberExcerpt(q){
 if(!Number.isInteger(q?.clipStart)||typeof q.trackId!=='string'||!q.id||recordedExcerpts.has(q.id))return;
 const localId=q.trackId.match(/^local-([a-f0-9]{32})$/)?.[1];if(!localId)return;
 recordedExcerpts.add(q.id);if(recordedExcerpts.size>1000)recordedExcerpts.delete(recordedExcerpts.values().next().value);
 void hostRequest('/api/library/music-studio','POST',{action:'heard',id:q.id,localId,start:q.clipStart}).catch(error=>{recordedExcerpts.delete(q.id);console.warn('Historique des extraits :',error.message);});
}
setInterval(()=>{
 const now=roundNow();
 const voteClock=$('[data-vote-clock]');
 if(voteClock&&wheel)setText(voteClock,Math.max(0,Math.ceil((wheel.deadline-now)/1000))+' s');
 if(role==='host'&&desk.source&&!tvAudioOwner)channel.postMessage({type:'show-energy',room,energy:desk.visualEnergy()});
 if(!game)return;const ph=game.phase;
 if(game.karaoke?.active){const k=game.karaoke;
  if(role==='tv')updateKaraokeTV($('#app'),k,now,esc,stageSound());
  const clock=$('[data-karaoke-clock]');if(clock)setText(clock,Math.max(0,Math.ceil((k.endAt-now)/1000))+' s');
  if(((role==='host'&&!tvAudioOwner)||(role==='tv'&&tvAudioEnabled&&tvAudioOwner===tvInstanceId))&&audioReady&&desk.full&&desk.id===currentQ()?.id&&now<k.endAt){if(!desk.source)desk.play((k.endAt-now)/1000,k.position-k.clipStart+Math.max(0,now-k.startAt)/1000);desk.extendFull((k.endAt-now)/1000);}else if(now>=k.endAt&&desk?.full)desk.pause();
  return;
 }
 if(role==='tv'&&!wheel&&!ceremony)updateTVRound($('#app'),game,now);
 if(role==='host'&&rehearsal.active&&['bots','humans'].includes(soloMode)&&rehearsalCount&&view==='studio'){
  const q=currentQ(),key=rehearsalAnswerKey(game);
  if(q?.id&&roundWindow(now)==='open'&&soloAnswerKey!==key&&!rehearsalAnswered.has(key)){
   soloAnswerKey=key;void answerRehearsal('solo').catch(error=>toast(error.message));
  }
  if(q?.id&&ph==='reveal'&&(game.chainVote||game.mountain?.phase==='vote')&&soloVoteKey!==key){
   soloVoteKey=key;void rehearsalRequest({type:'game-vote',questionId:q.id}).catch(error=>toast(error.message));
  }
 }
 if(role==='host'&&ph==='ready'&&!busy&&pendingTimelineStart===roundStartKey(game,room)&&connected&&(game.mode!=='phone'||ws?.stateReceived)){
  pendingTimelineStart=null;
  void startStudioRound(false);
 }else if(role==='host'&&ph==='ready'&&(game.mountain||game.settings?.autoHost||game.hostPlayer))void startStudioRound(true);
 if(game.tyrolien){
  const clock=$('[data-ty-clock]');
  if(clock)setText(clock,Math.max(0,Math.ceil((game.tyrolien.nextAt-now)/1000))+' s');
  return;
 }
 if(role==='host'&&game.mountain&&ph==='reveal'){
  const button=$('[data-action="next"]');
  if(button){const wait=Math.max(0,Math.ceil(((game.mountain.showUntil||0)-now)/1000));
   if(wait){button.dataset.alpineLabel??=button.textContent;button.disabled=true;button.textContent='Animation en cours · '+wait+' s';}
   else if(button.dataset.alpineLabel){button.textContent=button.dataset.alpineLabel;delete button.dataset.alpineLabel;button.disabled=false;}}
 }
 const advance=$('[data-action="host-player-advance"]');if(advance)advance.disabled=now<Number(advance.dataset.notBefore||0);
 const mountainClock=$('[data-ty-clock]');
 if(mountainClock)setText(mountainClock,Math.max(0,Math.ceil((game.nextAt-now)/1000))+' s');
 if(role==='host'&&game.mode==='usb'&&ph==='reveal'&&game.nextAt&&now>=game.nextAt){send({type:'next'});return;}
 if(ph==='playing'){
  if(role==='host'&&now>=game.startAt&&now<game.endAt){const heard=currentQ()?.trackId;if(heard&&!eveningUsage.songs.includes(heard))rememberUsage('songs',[heard]);if(audioReady&&desk.id===currentQ()?.id||tvAudioOwner)rememberExcerpt(currentQ());}
  if(role==='host'){const next=game.questions?.[game.index+1];if(next)desk.prefetch(questionPreview(next));}
  const windowNow=roundWindow(now);
  if(renderedWindow!==windowNow){render();void prepareImage();}
  acknowledgeQuestion();
  if(typeof windowNow==='number'&&role==='host'&&showAnimations&&windowNow!==countdown){
   playOnAirCue(worldCue(game.musicGame,'tick')||'tick');countdown=windowNow;
  }
  if(((role==='host'&&!tvAudioOwner)||(role==='tv'&&tvAudioEnabled&&tvAudioOwner===tvInstanceId))&&audioReady&&desk.id===currentQ()?.id&&now>=game.startAt&&now<game.endAt){const segment=currentQ()?.id+':'+(game.listenStep||0);if(audioSegment!==segment){desk.stop();audioSegment=segment;}const left=Math.min(audioRemaining(game,now),Math.max(0,(game.endAt-now)/1000));if(left>0)desk.play(left,((game.audioElapsed||0)+now-game.startAt)/1000);else desk.pause();}
  if(now>=game.endAt&&role==='host'&&game.mode==='usb'){send({type:'timeout'});return;}
 }
 document.querySelectorAll('[data-listen-status]').forEach(el=>setText(el,audioRemaining(game,now)>0?'♫ Écoutez…':'À vous de répondre !'));updateBuzzer();
 const q=currentQ(),duration=(q?.duration||30)*1000,remaining=['buzzed','paused'].includes(ph)?game.remaining:Math.max(0,game.endAt-now), pct=ph==='playing'?Math.min(100,remaining/duration*100):ph==='reveal'?0:100;
 document.querySelectorAll('[data-time]').forEach(el=>setText(el,ph==='playing'?(now<game.startAt?Math.ceil((game.startAt-now)/1000)+' s':Math.ceil(remaining/1000)+' s'):ph==='paused'?Math.ceil((game.remaining||0)/1000)+' s restantes':ph==='buzzed'?'Buzz reçu':ph==='reveal'?'Réponse révélée':'À vous de jouer'));document.querySelectorAll('[data-progress]').forEach(el=>el.style.width=pct+'%');
 document.querySelectorAll('[data-mystery]').forEach(el=>el.style.filter=((game.effect||config.effect)==='image'||q?.target==='cover')&&ph!=='reveal'?`blur(${ph==='playing'?Math.max(0,remaining/duration*22):22}px)`:'none');
},150);
document.addEventListener('change',event=>{
 if(role!=='cartoucheur'||!event.target.matches('.cartoucheur-bank'))return;
 cartoucheurBank=Object.hasOwn(CARTOUCHEUR_BANKS,event.target.value)?event.target.value:'standard';
 cartoucheurPage=0;
 render();
 $('.cartoucheur-bank')?.focus({preventScroll:true});
});
document.addEventListener('change',event=>{const input=event.target.closest('[data-cart-upload]');if(!input)return;void cartoucheurUpload(input.files?.[0],input.dataset.cartUpload);input.value='';});
addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const act=b.dataset.action,v=b.dataset.value;
 if(act==='karaoke-studio'&&role==='host'){karaokeStudioInitial=v||null;view='karaoke-studio';render();return;}
 if(act==='reload-interface'){location.reload();return;}
 if(act==='karaoke-back'&&role==='host'){libraryLaunch={initialSection:'library',playlist:'mix'};view='music-library';render();return;}
 if(act.startsWith('karaoke-')&&game?.karaoke){e.preventDefault();const k=game.karaoke;if(act==='karaoke-config'){const f=$('[data-karaoke-config]');if(!f)return;const data=Object.fromEntries(new FormData(f));send({type:act,config:{...data,enabled:f.elements.enabled.checked}});}else {if(act==='karaoke-start'&&v==='force'&&!confirm('Fermer définitivement les réponses et lancer le karaoké ?'))return;send({type:act,key:k.key,force:act==='karaoke-start'&&v==='force',until:v});}return;}
 try{
 if(role==='cartoucheur'&&act==='cartoucheur-connect'){await connectCartoucheurWithCode();return;}
 if(role==='cartoucheur'&&act==='cartoucheur-page'){
  cartoucheurPage+=Number(v);
  render();
  document.querySelector(`[data-action="cartoucheur-page"][data-value="${v}"]:enabled`)?.focus({preventScroll:true});
  if(document.activeElement===document.body)$('.cartoucheur-bank')?.focus({preventScroll:true});
  return;
 }
 if(role==='cartoucheur'&&act==='cartoucheur-fire'){cartoucheurFire(b.dataset.kind,v,b.dataset.id);return;}
 if(role==='cartoucheur'&&act==='cartoucheur-remove'){await cartoucheurDelete(v||b.dataset.id);return;}
 if(role==='cartoucheur'&&act==='cartoucheur-edit'){cartoucheurEdit=!cartoucheurEdit;render();return;}
 if(role==='cartoucheur'&&act==='cartoucheur-fullscreen'){if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();return;}
 if(role==='host'&&act==='cartoucheur-open'){void launchCartoucheur();return;}
 if(role==='host'&&act==='cartoucheur-copy-address'){
  const field=$('#cartoucheur-address');if(!field)return;
  try{await navigator.clipboard.writeText(field.value);}catch{field.focus();field.select();document.execCommand('copy');}
  toast('Adresse copiée.');return;
 }
 if(role==='host'&&['app-back','evening-salon','salon-resume','salon-choose'].includes(act)){
  if(act==='salon-resume'){
   if(gameStatus(game)==='empty')return;
   view='studio';render();return;
  }
  if(act==='salon-choose'){
   if(gameStatus(game)==='active'){toast('Terminez ou reprenez d’abord le jeu en cours.');return;}
   if(!game||game.mode!=='usb'&&!connected){toast('Reconnectez d’abord la soirée.');return;}
   desk.stop();resetMusicForNextGame();setupStep='game';view='setup';publishLobbyPreview('welcome');render();return;
  }
  if(act==='app-back'&&view==='music-library'){view=viewBeforeLibrary||'setup';render();return;}
  const next=act==='evening-salon'?{view:'salon',step:setupStep}:hostBack(view,setupStep,Boolean(activeEvening||room));
  if(next.view==='salon'&&view==='studio'&&liveGameWarning(game)&&!window.confirm('La manche continue si elle n’est pas en pause. Revenir au salon sans quitter le jeu ?'))return;
  view=next.view;setupStep=next.step;
  if(next.preview)publishSetupPreview();
  if(next.view==='home'&&game&&gameStatus(game)==='empty')publishLobbyPreview('welcome');
  render();return;
 }
 if(role==='host'&&['audio-output','audio-system','audio-device','audio-picker','audio-test'].includes(act)){
  if(act==='audio-output'){await audioOutputDialog();return;}
  if(game?.phase==='playing'||game?.tyrolien?.phase==='listen'||game?.tyrolien?.phase==='answer'){
   toast('Modifiez ou testez la sortie audio entre deux manches.');return;
  }
  if(act==='audio-system'){await changeAudioOutput('','Sortie système');return;}
  if(act==='audio-device'){
   const device=outputDevices[Number(v)];
   if(device)await changeAudioOutput(device.deviceId,device.label||'Appareil audio');
   return;
  }
  if(act==='audio-picker'){
   const device=await navigator.mediaDevices.selectAudioOutput();
   await changeAudioOutput(device.deviceId,device.label||'Appareil audio');return;
  }
  if(act==='audio-test'){await desk.testOutput();toast(desk.outputError?'Sortie mémorisée indisponible : vérifiez la sortie système.':'Test envoyé sur la sortie audio active.');return;}
 }
 if(act==='desk-score-page'&&role==='host'){
  const key=b.dataset.key;
  if(!Object.hasOwn(deskScorePages,key))return;
  deskScorePages[key]+=Number(v);
  const list=b.closest('[data-desk-score-list]');
  renderDeskScorePages(list.closest('.desk-supplement'));
  (list.querySelector(`[data-value="${v}"]:not(:disabled)`)||list.querySelector('button:not(:disabled)'))?.focus();
  return;
 }
 if(act==='desk-players-page'&&role==='host'){
  deskPlayerPage+=Number(v);
  renderDeskSide();
  ($(`[data-action="desk-players-page"][data-value="${v}"]:not(:disabled)`)||
   $('[data-action="desk-players-page"]:not(:disabled)')||$('.desk-player-search input'))?.focus();
  return;
 }
 if(act==='desk-tab'&&role==='host'){
  deskTab=v;
  renderDeskSide();
  if(v==='teams')$('.desk-context button')?.focus();
  return;
 }
 if(act==='show-auto'&&role==='host'){
  showAuto=!showAuto;
  write('declic.showAuto',showAuto);
  b.textContent=showAuto?'Diffusion automatique':'Diffusion manuelle';
  b.setAttribute('aria-pressed',String(showAuto));
  return;
 }
 if(act==='show-cue'&&role==='host'){
  if(!['lobby','finished','reveal'].includes(game?.phase)&&v==='podium'){
   toast('Le podium peut être diffusé après la révélation ou en fin de jeu.');
   return;
  }
  await desk.unlock();
  if(v==='podium'&&['lobby','finished'].includes(game?.phase))publishCeremony(!ceremony);
  else if(v==='podium')publishShowCue(v,{detail:sorted().slice(0,3).map(player=>player.name).join(' · ')});
  else publishShowCue(v);
  return;
 }
 if(['assistant-preview','assistant-air','assistant-effect'].includes(act)&&role==='host'){
  const card=new Map(assistantCards()).get(v);
  if(!card||card.private)return;
  if(act==='assistant-air'){publishShowCue('card',card);closeModal();}
  else if(act==='assistant-effect'&&card.effect){publishShowCue(card.effect);closeModal();}
  else modal(`<h2>${esc(card.title)}</h2><p>${esc(card.detail)}</p><button class="btn primary" data-action="assistant-air" data-value="${esc(v)}">Diffuser à la TV</button>
   ${card.effect?`<button class="btn ghost" data-action="assistant-effect" data-value="${esc(v)}">${esc(SHOW_EFFECTS[card.effect])}</button>`:''}<button class="btn ghost" data-action="close-modal">Fermer</button>`);
  return;
 }
 if(['show-card','air-statistic'].includes(act)&&role==='host'){
  const card=new Map(deskBroadcastCards()).get(v);
  if(!card){closeModal();return;}
  if(act==='air-statistic'){publishShowCue('card',card);closeModal();return;}
  modal(`<h2>${esc(card.title)}</h2><p>${esc(card.detail)}</p>${distributionMarkup(card.distribution)}
   <button class="btn primary" data-action="air-statistic" data-value="${esc(v)}">Diffuser à la TV</button>
   <button class="btn ghost" data-action="close-modal">Fermer</button>`);
  return;
 }
 if(act.startsWith('ty-')){
  if(act==='ty-home'){view='salon';render();return;}
  if(act==='ty-new-game'){resetMusicForNextGame();setupStep='game';view='setup';publishLobbyPreview('welcome');render();return;}
  if(act==='ty-replay'){await playTyrolienClip();return;}
  if(act==='ty-resume')await desk.unlock();
  if(act==='ty-stop'&&!window.confirm('Terminer la partie du Tyrolien ?'))return;
  send({type:act,value:v,questionId:game?.tyrolien?.question?.id});
  return;
 }
 if(act==='mountain-vote'){send({type:'ty-vote',value:v});return;}
 if(act==='cancel-round'||act==='restart-round'){
  const questionId=currentQ()?.id;
  if(questionId&&window.confirm(act==='restart-round'?'Relancer cet extrait et effacer les réponses de la manche en cours ?':'Annuler la manche et écarter ses réponses ? Les points déjà validés restent acquis.'))
   send({type:act,questionId});
  return;
 }
 if(act==='skip'||act==='stop'){
  if(act==='skip'&&!canSkipRound(game,currentQ()))return;
  if(act==='stop'&&!window.confirm(v==='bingo-line'?'Terminer sur le premier Bingo validé et afficher le résultat ?':'Terminer ce jeu et afficher les résultats ? Un arrêt avant la fin du jeu ne rapporte aucun point de soirée.'))return;
  send({type:act,bingoLine:v==='bingo-line',questionId:currentQ()?.id});return;
 }
 if(act==='leave-game'){
  if(gameStatus(game)==='finished'){view='salon';render();return;}
  if(!game||!window.confirm('Abandonner ce jeu ? Les participants et les résultats précédents seront conservés.'))return;
  if(game.mode==='phone'&&ws?.readyState!==WebSocket.OPEN){toast('Connexion interrompue. Attendez la reconnexion.');return;}
  send({type:'leave-game',gameId:game.questions?.[0]?.id||null});
  return;
 }
 if(act==='close-modal'){closeModal();return;}
 if(act==='arrival-sound'&&role==='host'){
  if(!arrivalSound||desk.ctx?.state!=='running')await desk.unlock();
  arrivalSound=!arrivalSound;write('declic.arrivalSound',arrivalSound);
  if(arrivalSound)desk.jingle('arrival',{preview:true});
  render();return;
 }
 if(act==='lobby-ambience'&&role==='host'){
  if(!lobbyAmbience)await desk.unlock();
  lobbyAmbience=!lobbyAmbience;
  write('declic.lobbyAmbience',lobbyAmbience);
  render();return;
 }
 if(act==='fullscreen'){if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();return;}
 if(act==='tv-quality'&&role==='tv'){
  const levels=['spectacular','standard','light'];showQuality=levels[(levels.indexOf(showQuality)+1)%levels.length];write('declic.showQuality',showQuality);render();return;
 }
 if(act==='toggle-show'){
  showAnimations=!showAnimations;write('declic.showAnimations',showAnimations);
  if(view==='setup')publishSetupPreview();
  render();return;
 }
 if(act==='game-podium'){
  if(ceremony)publishCeremony(false);
  const alpine=game.mountain||game.tyrolien;
  const winner=alpine?.teams.find(team=>team.id===alpine.winner);
  const detail=alpine?(winner?.name||'Jeu interrompu'):(game.eveningGameResult||(game.mode==='usb'?eveningGameResult(game):null))?.rows
   .filter(row=>row.rank!==null&&row.rank<=3).sort((a,b)=>a.rank-b.rank).map(row=>row.name).join(' · ');
  publishShowCue('podium',{title:'Podium du jeu',detail});
  return;
 }
 if(act==='ceremony'){
  await desk.unlock();
  const display=v==='ranking'?'ranking':'podium';
  publishCeremony(!ceremony||ceremonyDisplay!==display,display);return;
 }
 if(act==='sound'){desk.muted=!desk.muted;write('declic.muted',desk.muted);render();return;}
 if(act==='solo-open'){if(rehearsal.port)location.href=rehearsalUrl(rehearsal.port)+'?solo=1';else toast('Le serveur de répétition est indisponible.');return;}
 if(act==='solo-start'&&rehearsal.active){const mode=v==='humans'?'humans':v==='alone'?'alone':'bots';await startRehearsal(mode==='bots'?3:0,false,mode);return;}
 if(act==='rehearsal-start'){await startRehearsal(Number($('#rehearsal-players')?.value),v!=='choose');return;}
 if(act==='rehearsal-answer'){await answerRehearsal(v);return;}
 if(act==='rehearsal-joker'){
  await rehearsalRequest({type:'joker',questionId:currentQ()?.id});return;
 }
 if(act==='rehearsal-game-vote'){
  b.disabled=true;
  try{await rehearsalRequest({type:'game-vote',questionId:currentQ()?.id});}
  catch(error){b.disabled=false;throw error;}
  return;
 }
 if(act==='rehearsal-reconnect'){await reconnectRehearsalBot();return;}
 if(act==='rehearsal-wheel'&&rehearsal.active&&rehearsalCount&&wheel?.stopAt===null&&!wheel.preview){
  b.disabled=true;
  try{await rehearsalRequest({type:'wheel',id:wheel.id,...(wheel.mode==='vote'?
   {choices:wheel.choices.slice(0,2).map(choice=>choice.id)}:{playerId:wheel.player?.id})});}
  catch(error){b.disabled=false;throw error;}
  return;
 }
 if(act==='create-evening'||act==='reuse-evening'){
  if(changingEvening||eveningStatus!=='ready')return;
  const reuse=act==='reuse-evening';
  if(activeEvening||savedMusicGame('declic.localGame'))eveningConfirmation(false,reuse);
  else await changeEvening(false,reuse);
  return;
 }
 if(act==='end-evening'){eveningConfirmation(true);return;}
 if(act==='cancel-evening'){document.querySelector('.evening-dialog')?.close();return;}
 if(act==='confirm-evening'||act==='confirm-end'){await changeEvening(act==='confirm-end',v==='reuse');return;}
 if(act==='retry-evening'){await loadEvening();return;}
 if(act==='resume-evening'){await resumeEvening();return;}
 if(act==='settings'){view='settings';render();return;}
 if(role==='host'&&act==='music-hub'){if(view==='music-library')return;musicHubReturn=view;viewBeforeLibrary=view;libraryLaunch={initialSection:'library',playlist:'mix'};view='music-library';eveningPresence();await presenceTail;render();return;}
 if(role==='host'&&act==='music-hub-back'){view=musicHubReturn||'home';render();return;}
 if(role==='host'&&act==='music-workspace-back'){libraryLaunch={initialSection:'library',playlist:'mix'};view='music-library';render();return;}
 if(role==='host'&&act==='music-section'&&v==='karaoke'){view='karaoke-studio';render();return;}
 if(role==='host'&&act==='music-tool-back'){view=musicToolReturn||'settings';render();return;}
 if(role==='host'&&act==='music-catalog-back'){view=catalogReturn||'music-hub';catalogReturn='';render();return;}
 if(role==='host'&&act==='music-section'){
  if(!['music-hub','music-automation','music-games'].includes(view))return;
  if(v==='games'){view='music-games';}
  else if(v==='automation'){view='music-automation';}
  else if(v==='analysis'||v==='posters'){musicToolReturn=view;view=v==='analysis'?'music-studio':'work-posters';}
  else if(v==='selection'){catalogReturn=view;view='catalog';}
  else if(v.startsWith('resources:')){libraryLaunch={initialSection:'resource-issues',resourceIssue:v.slice(10)};viewBeforeLibrary='music-hub';view='music-library';}
  else if(['library','playlists','live','discover','import','artwork','review','disney','classification','automation-assistant'].includes(v)){libraryLaunch={initialSection:v,...(v==='library'?{playlist:'mix'}:{})};viewBeforeLibrary=view==='music-hub'?view:'music-hub';view='music-library';}
  render();return;
 }
 if(role==='host'&&act==='work-posters'){musicToolReturn=view==='music-hub'?'music-hub':'settings';view='work-posters';render();return;}
 if(role==='host'&&act==='music-studio'){musicToolReturn=view==='music-hub'?'music-hub':'settings';view='music-studio';eveningPresence();await presenceTail;render();return;}
 if(act==='home'){if(role!=='host')return;if(role==='host'&&game&&gameStatus(game)==='empty')publishLobbyPreview('welcome');view='home';void loadEvening();return;}
 if(act==='library'||act==='help'){view=act;render();return;}
 if(act==='teams-config'){send({type:act,count:Number(v)});return;}
 if(act==='teams-mode'){send({type:act,mode:v});return;}
 if(act==='teams-open'){send({type:act,open:!game?.teamPlan?.open});return;}
 if(act==='teams-shuffle'){send({type:act});return;}
 if(act==='teams-choose'){choosingWhileGathering=false;send({type:act,group:v});return;}
 if(act==='teams-gather'){send({type:act,active:!game?.teamPlan?.gather});return;}
 if(act==='teams-pick-during-gather'){choosingWhileGathering=true;render();return;}
 if(act==='teams-fullscreen'){
  try{
   if(document.fullscreenElement){await document.exitFullscreen();teamFullscreen=false;}
   else if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();teamFullscreen=true;}
  }catch{/* L’affichage coloré fonctionne dans la fenêtre. */}
  return;
 }
 if(act==='music-game'){surprisePending=false;selectGame(v);return;}
 if(act==='setup-step'){
  setupStep=v;
  publishSetupPreview();
  render();$('[data-setup-heading]')?.scrollIntoView({block:'nearest'});
  if(v==='music'&&surprisePending&&preferredModes.playlist!=='manual')await startWheel('playlist',preferredModes.playlist);
  return;
 }
 if(act==='blind-check'){
  if(busy||config.musicGame!=='blind')return;
  busy=true;catalogMessage='';render();
  try{blindPreparation=undefined;await prepareBlind();}catch(error){catalogMessage=error.message;}
  finally{busy=false;render();}
  return;
 }
 if(act==='cinema-check'){
  if(busy||config.musicGame!=='soundtrack')return;
  busy=true;catalogMessage='';render();
  try{cinemaPreparation=undefined;await prepareCinema();}catch(error){catalogMessage=error.message;}
  finally{busy=false;render();}
  return;
 }
 if(act==='battle-check'){
  if(busy||config.musicGame!=='coversQuiz')return;
  busy=true;launchError='';catalogMessage='';render();
  try{battlePreparation=undefined;await prepareBattle();}catch(error){catalogMessage=error.message;}
  finally{busy=false;render();}
  return;
 }
 if(act==='vinyl-check'){
  if(busy||config.musicGame!=='covers')return;
  busy=true;catalogMessage='';render();
  try{await prepareVinyl();}catch(error){catalogMessage=error.message;}
  finally{busy=false;render();}
  return;
 }
 if(act==='playlist-toggle'){
  if(config.musicGame==='timeline'&&isChronologyPlaylist(v)){toast('La frise nécessite plusieurs époques. Choisissez un genre ou une sélection transversale.');return;}
  selectedPlaylists=selectedPlaylists.includes(v)?selectedPlaylists.filter(id=>id!==v):[...selectedPlaylists,v];
  if(!selectedPlaylists.length){config.catalogFrom='themes';saveConfig();}
  savePlaylistSelection();render();return;
 }
 if(act==='playlist-clear'){selectedPlaylists=[];catalogPool=emptyMusicPool();config.catalogFrom='themes';persistPool();savePlaylistSelection();saveConfig();render();return;}
 if(act==='playlist-favorite'){togglePlaylistFavorite(v);render();return;}
 if(act==='playlist-reload'){playlistGroups=null;loadPlaylistGroups();render();return;}
 if(act==='playlist-category'){
  playlistCategory=v;playlistSearch='';playlistLetter='';playlistPage=0;render();return;
 }
 if(act==='playlist-letter'){playlistLetter=v;playlistPage=0;render();return;}
 if(act==='playlist-page'){playlistPage+=Number(v);render();return;}
 if(act==='setup-choice'){
  const key=b.dataset.key;
  if(key==='challenge'){
   config.challenge=v;
   if(config.mode==='phone'&&v==='both'&&config.input==='qcm')config.input='text';
  }else if(key==='participation'||key==='randomTeamCount'||key==='timelineMode'||key==='soundtrackCategory'||key==='coversDirection'||key==='source'){
   config[key]=v;
  }
  if(key==='participation'&&sharedTeamsSelected()&&!game?.teamPlan&&game?.mode==='phone')send({type:'teams-config',count:2});
  saveConfig();render();return;
 }
 if(act==='question-count'){customQuestionCount=v==='custom';if(!customQuestionCount){config[config.musicGame==='timeline'?'timelineCount':'count']=questionCount(v);saveConfig();}render();return;}
 if(act==='replay-playlist'){
  if(!availableGame(game?.musicGame)){toast('Ce jeu n’est plus disponible dans ce mode. Choisissez un jeu actif.');return;}
  resetMusicForNextGame();
  view='setup';
  if(game?.musicGame)selectGame(game.musicGame,false);setupStep='music';publishSetupPreview();render();
  $('.setup-music')?.scrollIntoView({block:'start'});return;
 }
 if(act==='selection-panel'){selectionPanel=selectionPanel===v?'':v;render();return;}
 if(act==='selection-mode'){
  const kind=b.dataset.kind;
  if(!['game','playlist'].includes(kind)||!selectionModes.some(([id])=>id===v))return;
  preferredModes[kind]=v;write('declic.selectionModes',preferredModes);render();return;
 }
 if(act==='surprise-total'){
  if(busy||wheel&&!wheel.result)return;
  if(game?.phase==='finished'&&view!=='setup')resetMusicForNextGame();
  if(view!=='setup'){view='setup';render();}
  surprisePending=true;
  const kind=preferredModes.game==='manual'?'playlist':'game';
  if(preferredModes[kind]==='manual'){surprisePending=false;toast('Choisis le jeu et la playlist, puis lance la partie.');return;}
  try{await startWheel(kind,preferredModes[kind]);}catch(error){surprisePending=false;throw error;}
  return;
 }
 if(act==='roulette-game'||act==='roulette-playlist'||act==='roulette-playlist-category'){
  if(busy||wheel&&!wheel.result)return;
  if(game?.phase==='finished'&&view!=='setup')resetMusicForNextGame();
  surprisePending=false;
  if(view!=='setup'){view='setup';render();}
  await startWheel(act.split('-')[1],v||'participatory',act==='roulette-playlist-category'?[]:selectedPlaylists,act==='roulette-playlist-category');return;
 }
 if(act==='roulette-vote'){await wheelAction({type:act,id:wheel?.id,choice:v});return;}
 if(act==='usb-vote-choice'){usbVoteChoice=v;publishLocalWheel();return;}
 if(act==='roulette-launch'||act==='roulette-stop'){b.disabled=true;try{await wheelAction({type:act,id:wheel?.id});}catch(error){b.disabled=false;throw error;}return;}
 if(act==='roulette-dismiss'){surprisePending=false;await wheelAction({type:act,id:wheel?.id});return;}
 if(act==='roulette-retry'){
  const categoryFirst=wheel.kind==='playlist'&&(wheel.stage==='category'||Boolean(wheel.category));
  const all=wheel.kind==='playlist'&&roulettePresentation(wheel)==='jukebox';
  await startWheel(wheel.kind,wheel.originMode||wheel.mode,playlistShortlist||(all?[]:wheel.choices.map(choice=>choice.id)),categoryFirst);return;
 }
 if(act==='roulette-confirm'){await confirmWheel();return;}
 if(act==='playlist-open'||act==='playlist-filters'){
  libraryLaunch=act==='playlist-open'?{playlist:v}:{dynamic:true};
  viewBeforeLibrary='setup';view='music-library';render();return;
 }
 if(act==='game-rules'){
  const [,name,description]=MUSIC_GAMES.find(([id])=>id===config.musicGame)||MUSIC_GAMES.find(([id])=>id==='blind');
  const dialog=document.createElement('dialog');
  dialog.className='evening-dialog';
  dialog.setAttribute('aria-labelledby','setup-rules-title');
  dialog.innerHTML=`<h2 id="setup-rules-title">${esc(name)}</h2><p>${esc(description)}</p><p>${esc(gameRuleSummary(config.musicGame))}</p><p>${esc(gameExample(config.musicGame))}</p><form method="dialog"><button class="btn ghost">Fermer</button></form>`;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  return;
 }
 if(act==='mode'){config.mode=v;if(!availableGame(config.musicGame)){config.musicGame='blind';config.challenge='title';}if(v==='phone'&&config.input==='qcm'&&config.challenge==='both')config.challenge='title';saveConfig();render();return;}
 if(act==='add-team'){const id=randomUUID();config.teams.push({id,name:'Équipe '+(config.teams.length+1),key:'1234567890'.split('').find(k=>!config.teams.some(t=>t.key===k))});saveConfig();render();return;}
 if(act==='remove-team'){config.teams.splice(Number(v),1);saveConfig();render();return;}
 if(act==='battle-play-verified'){
  if(busy||battlePreparation?.key!==battleKey()||!battlePreparation.questions.length)return;
  await launch(battlePreparation.questions);return;
 }
 if(act==='launch'){if(ceremony)publishCeremony(false);await launch();return;}
 if(act==='next'&&game?.settings?.timelineMode&&game.phase==='reveal'&&game.questions[game.index+1]){
  if(busy)return;
  const next=nextTimelineStartKey(game,room);
  if(pendingTimelineStart===next)return;
  pendingTimelineStart=next;
  // Advance to a ready state first. If decoding fails, Skip is available,
  // and a successful launch follows the common audio/TV readiness checks.
  send({type:'next',questionId:currentQ()?.id});
  return;
 }
 if(act==='timeline-anchor'){await playTimelineAnchor();return;}
 if(act==='new-game'){desk.stop();resetMusicForNextGame();setupStep='game';view='setup';publishLobbyPreview('welcome');render();return;}
 if(act==='tv-audio'&&role==='tv'){
  if(tvAudioEnabled&&tvAudioOwner===tvInstanceId){tvAudioEnabled=false;tvAudioOwner=null;desk.stopCartoucheur();desk.stop();channel.postMessage({type:'tv-audio-owner',owner:null,previous:tvInstanceId});render();return;}
  desk.configureOutput(null);await desk.unlock();void desk.prepareStageAccents();await desk.testOutput();tvAudioEnabled=true;tvAudioOwner=tvInstanceId;channel.postMessage({type:'tv-audio-owner',owner:tvInstanceId});channel.postMessage({type:'request'});toast('Test sonore : vérifiez que le son sort de la TV. Diffusez cet onglet Chrome, pas le bureau.');render();if(game)void receive();return;
 }
 if(act==='screen'){const tvCode=game?.mode==='usb'||activeEvening?.usb?.state?null:room||activeEvening?.code;const win=window.open(tvCode?'/tv?code='+encodeURIComponent(tvCode):'/tv','_blank','width=1280,height=800');if(!win)toast('Autorisez les fenêtres pour ouvrir l’écran public.');return;}
 if(act==='tv-invitation'&&role==='host'&&room&&game?.mode==='phone'){send({type:'tv-invitation',visible:!game.tvInvitation});return;}
 if(act==='copy-link'){
  const link=new URL('/join?code='+room,location.origin).href;
  try{
   await navigator.clipboard.writeText(link);
   toast('Lien d’invitation copié !');
  }catch{
   window.prompt('Copiez le lien d’invitation :',link);
  }
  return;
 }
 if(act==='join-page'){location.assign('/join');return;}
 if(act==='new-question'){questionForm({universe:config.universe});return;}
 if(act==='edit-question'){questionForm(custom.find(q=>q.id===v));return;}
 if(act==='delete-question'){const q=custom.find(q=>q.id===v);modal(`<h2>Retirer cette question ?</h2><p class="help">${esc(q?.prompt)}</p><p class="mini">Vous pourrez la recréer ou la réimporter depuis votre export.</p><div class="row" style="margin-top:22px"><button class="btn ghost" data-action="close-modal">Garder</button><button class="btn primary" data-action="confirm-delete" data-value="${esc(v)}">Retirer</button></div>`);return;}
 if(act==='confirm-delete'){custom=custom.filter(q=>q.id!==v);write('declic.library',custom);closeModal();render();toast('Question retirée.');return;}
 if(act==='export'){const blob=new Blob([JSON.stringify({version:1,questions:custom.filter(q=>q.universe==='music')},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='declic-questions.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;}
 if(act==='reverse-adjust'){
  const reason=window.prompt('Motif de l’annulation de la correction');
  if(!reason?.trim())return;
  send({type:'adjust',correctionId:randomUUID(),reverses:v,reason});
  closeModal();return;
 }
 if(act==='adjust'){
  const corrections=game.scoreCorrections||[];
  const reversed=new Set(corrections.map(row=>row.reverses));
  const journal=corrections.map(row=>`<p>${esc(game.teams.find(team=>team.id===row.team)?.name||row.team)} · ${row.before} → ${row.after} · ${esc(row.reason)}
   ${row.reverses||reversed.has(row.id)?'':`<button class="textbtn" type="button" data-action="reverse-adjust" data-value="${esc(row.id)}">Annuler cette correction</button>`}</p>`).join('');
  modal(`<div class="top"><h2>Ajuster un score</h2><button class="iconbtn" data-action="close-modal" aria-label="Fermer">×</button></div><form id="adjust-form"><label class="field-label" for="adjustteam">Équipe</label><select name="team" id="adjustteam">${game.teams.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select><label class="field-label" for="adjustpoints">Points à ajouter ou retirer</label><input id="adjustpoints" name="points" type="number" min="-1000" max="1000" value="100" required><label class="field-label" for="adjust-reason">Motif</label><input id="adjust-reason" name="reason" maxlength="240" required><button class="btn primary full" type="submit" style="margin-top:20px">Appliquer</button></form>${journal}`);return;}
 if(act==='chain-close-vote'&&game?.chainVote){
  const missing=game.teams.filter(player=>!player.eliminated).length-Object.keys(game.chainVote).length;
  if(missing>0&&!window.confirm('Il reste '+missing+' vote(s) attendu(s). Clore le vote ?'))return;
  send({type:'next',closeVote:true});return;
 }
 if(act==='host-player-select'&&role==='host'){send({type:act,player:v||null});return;}
 if(act==='host-player-advance'&&role==='player'){send({type:act});return;}
 if(act==='chain-bank'||act==='chain-vote'){send({type:act,candidate:v});return;}
 if(act==='bingo-sort'){
  const column=Number(v);
  bingoSort={column,direction:bingoSort.column===column?-bingoSort.direction:1};
  render();return;
 }
 if(act==='bingo-mark'){
  if(role==='player'&&game?.mode==='phone'&&(!connected||ws?.readyState!==WebSocket.OPEN)){toast('Connexion en cours. Votre choix n’a pas été envoyé.');return;}
  const now=roundNow();
  if(game?.phase!=='playing'||now<game.startAt||now>=game.endAt)return;
  if(ws?.readyState===WebSocket.OPEN){
   if(pendingBingo)return;
   const pending=pendingBingo={id:currentQ()?.id,song:v};
   render();
   setTimeout(()=>{if(pendingBingo!==pending)return;ws?.requestState?.();pendingBingo=undefined;render();if(roundWindow()==='open')toast('Choix non confirmé. Vérifiez votre grille avant de réessayer.');},2200);
  }
  send({type:act,song:v});return;
 }

 if(act==='joker'){send({type:'joker'});return;}
 if(act==='answer'){
  if(role==='player'&&game?.mode==='phone'&&(!connected||ws?.readyState!==WebSocket.OPEN)){toast('Connexion en cours. Votre réponse n’a pas été envoyée.');return;}
  if(roundWindow()!=='open'){toast('La manche n’est pas ouverte.');return;}
  if(role==='player'&&game.input==='qcm'&&ws?.readyState===WebSocket.OPEN){
   if(!beginPendingAnswer({value:v}))return;
  }
  send({type:'answer',answer:v});return;
 }
 if(act==='play'){await startStudioRound();return;}
 if(['pause','resume','good','bad','reveal','next','listen-more'].includes(act)){
  if(act==='next'&&game.mountain?.showUntil>roundNow()){toast('Laissez le Tyrolien atteindre son palier.');return;}
  if(act==='pause'&&game.phase==='playing'&&roundNow()<game.startAt)return;
  const round=currentQ()?.id, phase=game.phase;
  if(act==='reveal'&&(game?.musicGame==='blind'||game?.settings?.bingo||game?.settings?.survival||game?.settings?.chain||game?.mountain||['coverChoice','coversQuiz','soundtrack'].includes(currentQ()?.target))&&roundNow()<game.startAt)return;
  await desk.unlock();
  if((act==='resume'&&game.mountain?.pausedReveal===undefined)||act==='listen-more')await ensureAudio();
  if(currentQ()?.id!==round||game.phase!==phase)return;
  send(act==='good'||act==='bad'?{type:'judge',correct:act==='good',questionId:round}:{type:act,questionId:round});return;
 }
 }catch(err){toast(err.message||'Cette action n’a pas pu être effectuée.');}
});
document.addEventListener('input',e=>{
 if(role==='host'&&e.target.dataset.mix){
  const channel=e.target.dataset.mix;
  const value=e.target.valueAsNumber;
  desk.setLevel(channel,value/100);
  mixLevels[channel]=value/100;
  if(tvAudioOwner&&channel!=='ambience')channelStateForTv();
  const output=$(`[data-level="${channel}"]`);
  if(output)output.value=`${value} %`;
  return;
 }
 if(e.target.id==='bingo-search'){
  bingoSearch=e.target.value;
  $('#bingo-rows').innerHTML=bingoRows();
 }
});
document.addEventListener('input',e=>{if(e.target.dataset.team!==undefined){config.teams[Number(e.target.dataset.team)].name=e.target.value;saveConfig();}if(e.target.dataset.key!==undefined){config.teams[Number(e.target.dataset.key)].key=e.target.value.toLowerCase();saveConfig();}});
document.addEventListener('change',async e=>{
 if(role==='host'&&e.target.dataset.mix){write('declic.mixLevels',mixLevels);return;}
 if(e.target.id==='source'){config.source=e.target.value;if(config.challenge==='coverChoice')config.challenge='title';saveConfig();render();}
 if(e.target.id==='inputmode'){config.input=e.target.value;if(config.input==='qcm'&&config.challenge==='both')config.challenge='title';saveConfig();render();}
 if(e.target.id==='import-json')try{const file=e.target.files[0];if(!file)return;if(file.size>1e6)throw Error('Le JSON doit faire moins de 1 Mo.');const data=JSON.parse(await file.text());if(!Array.isArray(data.questions)||data.questions.length>100)throw Error('Le fichier doit contenir une liste de 100 questions maximum.');const imported=data.questions.map(q=>{if(q.universe!=='music'||!['audio','image','question','lyrics'].includes(q.kind)||typeof q.prompt!=='string'||q.prompt.length>300||typeof q.answer!=='string'||!q.answer.trim()||q.answer.length>180||!Array.isArray(q.options)||q.options.length!==4||q.options.some(o=>typeof o!=='string'||o.length>180)||!q.options.includes(q.answer)||!Number.isFinite(q.duration)||q.duration<5||q.duration>90||!Number.isFinite(q.points)||q.points<1||q.points>1000)throw Error('Une question est invalide. Aucun import effectué.');if(q.kind==='lyrics'&&(!Number.isFinite(q.cutAt)||q.cutAt<.1||q.cutAt>30||q.cutAt>=q.duration))throw Error('La coupure d’une question paroles est invalide.');return {cutAt:q.kind==='lyrics'?q.cutAt:undefined,id:randomUUID(),universe:q.universe,kind:q.kind,prompt:q.prompt,answer:q.answer,aliases:(Array.isArray(q.aliases)?q.aliases:[]).filter(x=>typeof x==='string').map(x=>x.slice(0,180)),options:q.options,duration:q.duration,points:q.points,emoji:typeof q.emoji==='string'?q.emoji.slice(0,80):undefined};});custom.push(...imported);write('declic.library',custom);render();toast('Questions importées. Réassociez les fichiers dans l’éditeur.');}catch(err){toast(err.message);}
});
document.addEventListener('submit',async e=>{const f=e.target;if(f.method==='dialog')return;e.preventDefault();const data=new FormData(f);
 if(f.id==='question-form')try{const answer=String(data.get('answer')).trim(),wrong=String(data.get('wrong')).split('\n').map(x=>x.trim()).filter(Boolean);if(!answer||wrong.length!==3||new Set([answer,...wrong].map(x=>x.toLowerCase())).size!==4)throw Error('Saisissez une bonne réponse et trois mauvaises réponses différentes.');const existing=custom.find(q=>q.id===f.dataset.id),id=existing?.id||randomUUID();let mediaKey=existing?.mediaKey,mediaType=existing?.mediaType;const file=data.get('media'),kind=data.get('kind');if(file?.size){if(file.size>30*1024*1024)throw Error('Le fichier doit faire moins de 30 Mo.');if(['audio','lyrics'].includes(kind)&&!file.type.startsWith('audio/'))throw Error('Choisissez un fichier audio pour ce type de question.');if(kind==='image'&&!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw Error('Choisissez une image JPG, PNG, WebP ou GIF.');mediaKey=id;mediaType=file.type;await storeBlob(id,file);if(assetUrls.has(id)){URL.revokeObjectURL(assetUrls.get(id));assetUrls.delete(id);}}if(['audio','lyrics'].includes(kind)&&(!mediaKey||!mediaType?.startsWith('audio/')))throw Error('Ajoutez un fichier audio.');if(kind==='image'&&(!mediaKey||!mediaType?.startsWith('image/')))throw Error('Ajoutez une image.');const cutAt=Number(data.get('cutAt'));if(kind==='lyrics'&&(!Number.isFinite(cutAt)||cutAt<.1||cutAt>30||cutAt>=Number(data.get('duration'))))throw Error('La coupure doit être comprise entre 0,1 et 30 s, avant la fin de la manche.');const options=[answer,...wrong];for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}const q={id,universe:'music',kind,prompt:String(data.get('prompt')).trim(),answer,aliases:String(data.get('aliases')).split(';').map(x=>x.trim()).filter(Boolean),options,duration:Number(data.get('duration')),points:Number(data.get('points')),mediaKey,mediaType,cutAt:kind==='lyrics'?cutAt:undefined,title:String(data.get('title')||'').trim()||undefined,artist:String(data.get('artist')||'').trim()||undefined,target:'both'};custom=existing?custom.map(v=>v.id===id?q:v):[...custom,q];write('declic.library',custom);closeModal();render();toast('Question enregistrée !');}catch(err){toast(err.message);}
 if(f.id==='join-form'){
  if(busy)return;
  const code=String(data.get('code')).trim().toUpperCase();
  const name=String(data.get('name')).trim();
  if(!/^[A-Z2-9]{8}$/.test(code)){updateJoinForm('Entrez le code de 8 caractères.','code');return;}
  if(!name){updateJoinForm('Entrez votre pseudo.','name');return;}
  room=code;
  f.elements.code.value=code;
  history.replaceState(null,'','/join?code='+encodeURIComponent(room));
  const saved=readPlayerSession(room);
  const choice=data.get('avatar');
  const avatar=choice==='random'?Math.floor(Math.random()*showAvatars.length):Number(choice);
  auth={type:'join',name,avatar,token:saved?.token};
  busy=true;
  updateJoinForm();
  connect();
 }
 if(f.id==='answer-form'){
  if(role==='player'&&game?.mode==='phone'&&(!connected||ws?.readyState!==WebSocket.OPEN)){toast('Connexion en cours. Votre réponse n’a pas été envoyée.');return;}
  if(roundWindow()!=='open'||f.dataset.question!==currentQ()?.id){toast('La manche n’est pas ouverte.');return;}
  const values={answer:String(data.get('answer')||'').trim(),title:String(data.get('title')||'').trim(),artist:String(data.get('artist')||'').trim()};
  if(!Object.values(values).some(Boolean)){toast('Saisissez une réponse.');return;}
  if(role==='player'&&game?.mode==='phone'&&!beginPendingAnswer({text:true}))return;
  send({type:'answer',...values});
 }
 if(f.id==='adjust-form'){
  const reason=String(data.get('reason')||'').trim();
  if(!reason){toast('Indiquez le motif de la correction.');return;}
  send({type:'adjust',team:data.get('team'),points:Number(data.get('points')),reason,correctionId:randomUUID()});closeModal();
 }
});
document.addEventListener('keydown',e=>{
 if(role==='host'&&localWheel?.stopAt===null&&!localWheel.preview&&!e.repeat&&!e.target.closest('input,textarea,select')){
  const person=config.teams.find(team=>team.id===localWheel.player?.id);
  if(localWheel.mode==='vote'){
   const voter=config.teams.find(team=>team.key.toLowerCase()===e.key.toLowerCase());
   if(voter){
    e.preventDefault();
    void wheelAction({type:'roulette-vote',id:localWheel.id,choice:usbVoteChoice},{role:'player',team:voter.id});
   }
   return;
  }
  if(person?.key.toLowerCase()===e.key.toLowerCase()){
   e.preventDefault();
   void wheelAction({type:'roulette-stop',id:localWheel.id},{role:'player',team:person.id});
   return;
  }
 }
 if(e.key==='Escape'){closeModal();return;}
 if(role!=='host'||view!=='studio'||game?.mode!=='usb'||e.repeat||e.target.closest('input,textarea,select')||$('.dialog'))return;
 const t=game.teams.find(t=>t.key.toLowerCase()===e.key.toLowerCase());if(!t)return;e.preventDefault();if(game.phase==='lobby'){toast(t.name+' : buzzer reconnu !');void desk.unlock().then(()=>desk.jingle('buzz'));return;}send({type:'buzz',team:t.id});
});
function catalogScreen(){return `<main class="library">${catalogReturn?'<button class="btn ghost" data-action="music-catalog-back">← Retour à Music Studio / bibliothèque</button>':''}<div class="row"><div><span class="eyebrow">LA BOÎTE À TUBES</span><h1>Trouvez les sons de votre soirée.</h1><p class="help">Recherche de titres et de playlists Deezer. Les extraits sont écoutés à la demande.</p></div><div class="row"><button class="btn primary" data-action="v2-use-catalog">Utiliser ma sélection →</button></div></div><form id="catalog-search" class="catalog-search"><input name="query" placeholder="Un artiste, un titre…" aria-label="Rechercher des musiques" value="${esc(catalogQuery)}" minlength="2" required maxlength="120"><select name="type" aria-label="Type de recherche"><option value="tracks" ${catalogSearchType==='tracks'?'selected':''}>Titres</option><option value="playlists" ${catalogSearchType==='playlists'?'selected':''}>Playlists</option></select><button class="btn primary" ${busy?'disabled':''}>Rechercher</button></form><form id="playlist-import" class="playlist-import"><label for="playlist-url">Ou collez le lien d’une playlist Deezer publique</label><div class="row"><input id="playlist-url" name="url" placeholder="https://www.deezer.com/fr/playlist/…" required><button class="btn ghost" ${busy?'disabled':''}>Importer</button></div></form>${catalogMessage?`<div class="catalog-message" role="status">${esc(catalogMessage)}</div>`:''}<div class="catalog-meta"><strong>${esc(catalogPool.name||'Ma sélection')} · ${catalogPool.tracks.length} titre(s)</strong><div class="row"><button class="textbtn" data-action="v2-add-all" ${!catalogResults.tracks?.length?'disabled':''}>＋ Tous les résultats</button><button class="textbtn" data-action="v2-clear-pool" ${!catalogPool.tracks.length?'disabled':''}>Vider la sélection</button></div></div><div id="catalog-player" class="callout hidden" role="status"><span></span> <button class="btn ghost" data-action="v2-stop-preview">■ Arrêter l’écoute</button></div><div class="track-list">${(catalogSearchType==='playlists'?(catalogResults.playlists||[]):(catalogResults.tracks||[])).map(t=>catalogSearchType==='playlists'?`<article class="track-row"><img src="${esc(t.artwork||'')}" alt="" loading="lazy"><div><strong>${esc(t.title)}</strong><small>${esc(t.author||'')} · ${t.tracks||'?'} titres</small></div><button class="btn ghost" data-action="v2-playlist" data-value="${esc(t.id)}">Importer</button></article>`:trackRow(t)).join('')}</div>${!catalogResults.tracks?.length&&!catalogResults.playlists?.length?'<div class="empty">Recherchez un artiste ou chargez vos thèmes depuis le studio.<br>Votre sélection est conservée dans ce navigateur.</div>':''}${catalogPool.tracks.length?`<div class="sectiontitle"><h2>Dans votre sélection</h2><span class="badge">${catalogPool.tracks.length} TITRES</span></div><div class="track-list">${catalogPool.tracks.map(t=>trackRow(t,true)).join('')}</div>`:''}<div class="callout">La connexion musicale active est Deezer. Spotify et Apple Music ne sont pas connectés dans cette version. Les fichiers audio personnels restent disponibles dans « Mes questions ».</div></main>`;}
function trackRow(t,inPool=false){const added=catalogPool.tracks.some(v=>v.id===t.id);return `<article class="track-row"><img src="${esc(t.artwork||'')}" alt="" loading="lazy"><div><strong>${esc(t.title)}</strong><small>${esc(t.artist)} ${t.explicit?'<b class="explicit">E</b>':''}</small><a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">Sur Deezer ↗</a></div><button class="btn ghost" data-action="v2-preview" data-value="${esc(t.id)}" aria-label="Écouter ${esc(t.title)}">▶</button><button class="btn ${inPool?'ghost':added?'good':'primary'}" data-action="${inPool?'v2-remove-track':'v2-add-track'}" data-value="${esc(t.id)}" ${!inPool&&added?'disabled':''}>${inPool?'Retirer':added?'✓ Ajouté':'＋ Ajouter'}</button></article>`;}
function scoreBreakdown(r){const labels={title:'Titre',artist:'Artiste',answer:'Réponse',speed:'Rapidité',streak:'Série',joker:'Joker',bingoLine:'Bonus ligne/colonne'};return `<div class="score-breakdown">${Object.entries(r.breakdown||{}).filter(([,v])=>v>0).map(([id,v])=>`<span>${labels[id]} <b>+${v}</b></span>`).join('')}</div>`;}
function gameResultMarkup(result){
 if(!result)return '';
 return `<details class="control"><summary>Attribution des points de soirée</summary>
 ${result.status==='interrupted'?'<p>Partie interrompue · 0 point de soirée.</p>':''}
 ${result.rows.map(row=>`<div class="history-team"><strong>${esc(row.name)}</strong>
 <span>${row.score} pts de jeu · ${row.rank===null?'Hors classement':'Place '+row.rank}</span>
 ${row.bonuses?scoreBreakdown({breakdown:row.bonuses}):'<span>Bonus non détaillés</span>'}
 <span>+${row.points} pts de soirée · ${esc(row.reason)} · Total ${row.cumulative} pts</span></div>`).join('')}</details>`;
}
function roundSummary(state){
 const completed=state.roundsPlayed??state.mountain?.roundsPlayed??state.rounds?.length??state.history?.length??0;
 const incidents=state.interruptedRounds||[];
 const cancelled=incidents.filter(round=>round.status==='cancelled').length;
 const restarted=incidents.filter(round=>round.status==='restarted').length;
 const interrupted=incidents.length-cancelled-restarted;
 const status=state.result?.status??state.finishReason;
 return `${completed} manche(s) terminée(s)${cancelled?` · ${cancelled} annulée(s)`:''}${restarted?` · ${restarted} relancée(s)`:''}${interrupted?` · ${interrupted} interrompue(s)`:''}${status==='interrupted'?' · Jeu interrompu':''}`;
}
function historyScreen(){return `<main class="library"><div class="row"><div><span class="eyebrow">CHAQUE DÉCLIC COMPTE</span><h1>Le bilan de la soirée.</h1></div><button class="btn ghost right" data-action="v2-return">Revenir au jeu</button><button class="btn primary" data-action="v2-export-results">Exporter le bilan</button></div><div class="results-leaders">${leaderboard()}</div>${game?.phase==='finished'?gameResultMarkup(game.eveningGameResult||(game.mode==='usb'?eveningGameResult(game):null)):''}${(game?.history||[]).map(h=>`<details class="round-history" open><summary><span class="step">${h.index+1}</span>${esc(h.question.title||h.question.answer)}${h.question.artist?' · '+esc(h.question.artist):''}</summary>${questionExplanation(h.question)}${h.results.map(t=>`<div class="history-team"><strong>${esc(t.name)}</strong><span>+${t.result.total||0} pts</span>${scoreBreakdown(t.result)}</div>`).join('')}</details>`).join('')||'<div class="empty">Le détail sera disponible après la première révélation.</div>'}</main>`;}
function persistPool(){write('declic.musicPool',catalogPool);}
async function prepareLibrarySelection(selection){
 if(busy||!selection.length)return;
 selectedPlaylists=[...new Set(selection.map(([id])=>id))];
 savePlaylistSelection();
 view='setup';
 render();
}
async function resolvePlaylistSelection(selection,{allowPartial=false}={}){
 if(config.musicGame==='timeline'&&selection.some(([id])=>isChronologyPlaylist(id)))throw Error('Choisissez une playlist couvrant plusieurs époques pour la frise.');
 const required=config.musicGame==='bingo'?BINGO_DRAW_SIZE:config.musicGame==='timeline'?Math.max(5,Number(config.timelineCount)||5)+1:Number(config.count)||10;
 const desired=['tyrolien','survival'].includes(config.musicGame)?musicalPreparationCount(config):required;
 const settings={...config,count:required,...(config.musicGame==='covers'?{challenge:'coverChoice',artworkPool:vinylArtworkPool}:{})};
 const params=new URLSearchParams(selection.map(([id])=>['playlist',id]));
 const {tracks:references}=await hostRequest('/api/library/candidates?'+params);
 const screenSelected=isScreenSelection(selection.map(([id])=>id));
 const screenMode=screenSelected&&!['covers','timeline','coversQuiz'].includes(settings.musicGame);
 const screenPlaylists=selection.map(([id])=>id);
 const screenOptions=screenChoiceWorks(references,selection.map(([id])=>id));
 const candidates=references.filter(candidate=>(!candidate.manualAudio||candidate.preview)&&Boolean(specialEntry(candidate))&&(!screenMode||candidate.work&&!candidate.workUnconfirmed));
 const choiceTitles=shuffle([...new Set(references.map(t=>t.title).filter(Boolean))]).slice(0,300);
 const choiceArtists=shuffle([...new Set(references.map(t=>t.artist).filter(Boolean))]).slice(0,300);
 if(screenMode&&screenOptions.length<4)throw Error('Cette sélection contient moins de quatre œuvres cinéma/TV identifiées. Choisissez une playlist plus large.');
 if(!allowPartial&&candidates.length<required)throw Error(`Cette sélection contient ${candidates.length} titre(s) compatible(s) pour ${required} nécessaires.`);
 const known=new Map(Object.values(verifiedPlaylists).flatMap(playlist=>playlist.tracks)
  .filter(track=>track.referenceId).map(track=>[track.referenceId,track]));
 for(const candidate of candidates)if(candidate.preview)known.set(candidate.id,candidate.preview);else if(candidate.manualAudio)known.delete(candidate.id);
 const played=new Set(eveningUsage.songs.map(String));
 const alreadyHeard=(candidate,hit)=>Boolean(hit?.id&&played.has(String(hit.id))||candidate?.aliasAudioIds?.some(id=>played.has(String(id))));
 const fresh=[], heard=[];
 let failedBatches=0;
 const neededCovers=settings.musicGame==='coversQuiz'&&settings.coversDirection!=='cover'?Math.max(required,Math.min(candidates.length,required*2)):required;
 const enough=tracks=>settings.musicGame==='soundtrack'?new Set(tracks.map(track=>workKey(track.entry?.[2]))).size>=required:
  settings.musicGame==='coversQuiz'?new Set(tracks.map(track=>track.entry?.map(workKey).join('|'))).size>=neededCovers:
  settings.musicGame==='timeline'&&screenSelected?new Set(tracks.map(track=>workKey(track.entry?.[0]))).size>=required:tracks.length>=required&&(fixedGameMusic()||musicQuestions(tracks,settings).length>=required);
 const ordered=shuffle(candidates).sort((a,b)=>
  Number(alreadyHeard(a,known.get(a.id)))-Number(alreadyHeard(b,known.get(b.id)))||
  Number(known.has(b.id))-Number(known.has(a.id)));
 const limit=Math.min(ordered.length,Math.max(48,desired*3));
 const sufficientlyPrepared=tracks=>enough(tracks)&&(desired===required||musicQuestions(tracks,{...settings,count:desired}).length>=desired);
 for(let offset=0;offset<limit&&!sufficientlyPrepared(fresh);offset+=8){
  const batch=ordered.slice(offset,offset+8);
  const missing=batch.filter(candidate=>!known.has(candidate.id)&&(!candidate.versionType||candidate.versionType==='studio'));
  const queries=new URLSearchParams(missing.map(({title,artist})=>['q',((settings.musicGame==='coversQuiz'?coverPair(title,artist)?.[4]||title:title)+' '+artist).slice(0,180)]));
  const preview=missing.length?await hostRequest('/api/library/previews?'+queries):null;
  if(preview){
   failedBatches=preview.results.every(result=>result===null)?failedBatches+1:0;
   if(failedBatches>=2)throw Error('Le fournisseur d’extraits est indisponible. Réessayez dans quelques instants.');
  }
  const matches=new Map(missing.map((candidate,index)=>[candidate.id,
   matchSpecialTrack(preview?.results[index]||[],candidate.title,candidate.artist,settings.musicGame==='coversQuiz'?coverPair(candidate.title,candidate.artist)?.[4]:undefined,{exactArtist:settings.musicGame==='coversQuiz'})]));
  const checked=await Promise.allSettled(batch.map(async candidate=>{
   const hit=known.get(candidate.id)||matches.get(candidate.id);
   if(!hit||!config.explicit&&hit.explicit)return null;
   if(settings.musicGame==='coversQuiz'&&!matchSpecialTrack([hit],candidate.title,candidate.artist,coverPair(candidate.title,candidate.artist)?.[4],{exactArtist:true}))return null;
   let artwork=(candidate.manualArtwork||candidate.sharedArtwork||candidate.artwork?.startsWith('/api/music/artwork/'))?candidate.artwork:hit.artwork||candidate.artwork;
   if(settings.musicGame==='covers'&&!candidate.manualArtwork&&!candidate.sharedArtwork&&/^\/api\/music\/preview\/\d{1,20}$/.test(hit.preview)){
    // Cached library artwork can refer to a different edition. Use the actual
    // Deezer track played, not a title search or a possibly stale cover URL.
    artwork=await exactVinylArtwork(hit);
   }
   if(settings.musicGame==='covers')await checkVinylImage(artwork);
   if(artwork&&!candidate.artwork&&candidate.id)try{await hostRequest('/api/library/artwork','POST',{action:'remember',rows:[{id:candidate.id,url:artwork}]});}catch{}
   await checkPreview(hit.preview);
   return {...hit,artwork,workPoster:candidate.gameWorkPoster,workPosterSource:candidate.gameWorkPosterSource,manualArtwork:candidate.manualArtwork,referenceId:candidate.id,versionGroup:candidate.versionGroup,compositionMbid:candidate.compositionMbid,aliasAudioIds:candidate.aliasAudioIds,year:candidate.year,genre:candidate.genre,genres:candidate.genres,origins:candidate.origins,timelineWork:settings.musicGame==='timeline'&&screenSelected,work:candidate.work,workUnconfirmed:candidate.workUnconfirmed,screenSelection:screenMode,screenPlaylists:screenMode?screenPlaylists:undefined,screenOptions:screenMode?screenOptions:undefined,choiceTitles,choiceArtists,entry:specialEntry(candidate),confirmedCover:candidate.confirmedCover};
  }));
  for(const result of checked){
   const track=result.status==='fulfilled'&&result.value;
   if(track)(wheelPrefs.avoidSongs&&alreadyHeard(track,track)?heard:fresh).push(track);
  }
 }
 const tracks=enough(fresh)?fresh:[...fresh,...heard];
 if(tracks!==fresh&&heard.length)toast('La sélection contient trop peu de titres inédits. Certains titres déjà joués pourront revenir.');
 if(!enough(tracks)&&settings.musicGame==='covers')throw vinylSelectionError(musicQuestions(tracks,settings).length,required);
 if(!enough(tracks)&&config.musicGame==='bingo'){
  const playable=musicQuestions(tracks,settings).length;
  throw Error(`Bingo : ${playable} / 40 ${config.challenge==='artist'?'artistes distincts':'titres distincts'} vérifiés dans cette recherche. Ajoutez une autre playlist ou relancez la recherche.`);
 }
 if(!allowPartial&&!enough(tracks))throw Error(limit<ordered.length?'Pas assez d’extraits vérifiés dans les titres testés. Réduisez le nombre de questions ou réessayez.':'Cette sélection ne contient pas assez d’extraits disponibles pour ce jeu.');
 const ids=selection.map(([id])=>id);
 const name=ids.length===1&&ids[0]==='mix'?'Toutes les musiques':selection.map(([,label])=>label).join(' + ');
 if(ids.length===1){
  const id=ids[0];
  const previous=verifiedPlaylists[id]?.tracks||[];
  verifiedPlaylists[id]={id,name,tracks:[...new Map([...previous,...tracks].map(track=>[track.id,track])).values()].slice(-150)};
  try{write('declic.verifiedPlaylists',verifiedPlaylists);}catch{/* Le cache reste disponible en mémoire. */}
 }
 catalogPool={name,tracks,themeKey:'',playlistIds:ids};
 config.catalogFrom='explorer';persistPool();saveConfig();
}
function musicCardCompatibility(candidate){
 const audio=candidate.preview?.preview;
 const cover=coverEntry(candidate.title,candidate.artist)||candidate.confirmedCover;
 return MUSIC_GAMES.map(([id,name])=>{
  const missing=[];
  if(!audio)missing.push('Source audio à associer');
  if(id==='timeline'&&!timelineEntry(candidate,false))missing.push('Année du catalogue requise');
  if(id==='coversQuiz'&&!cover)missing.push('Paire originale / reprise validée requise');
  if(id==='covers'&&!candidate.artwork)missing.push('Pochette à associer');
  return {id,name,missing,notes:id==='coversQuiz'?'La direction choisie et la disponibilité de l’autre enregistrement doivent être contrôlées.':id==='covers'?'La pochette et les trois propositions distinctes seront contrôlées à la préparation.':id==='timeline'?'Chronoscope nécessite aussi une sélection de dates adaptées.':'La disponibilité audio et la sélection complète sont vérifiées avant le jeu.'};
 });
}
function specialEntry(candidate){
 const {title,artist,year,work,workUnconfirmed,playlists}=candidate;
 switch(config.musicGame){
  case 'timeline':return timelineEntry(candidate,isScreenSelection(selectedPlaylists));
  case 'soundtrack':{
   const category=config.soundtrackCategory||'soundtrack';
   const tags=category==='soundtrack'?['films','disney']:category==='tvThemes'?['tv','series','shows','cartoons']:['films','disney','tv','series','shows','cartoons'];
   return work&&!workUnconfirmed&&tags.some(tag=>playlists?.includes(tag))?[title,artist,frenchScreenTitle(work)]:null;
  }
  case 'coversQuiz':{
   return coverEntry(title,artist)||(candidate.confirmedCover?[title,artist,candidate.confirmedCover.artist,candidate.confirmedCover.title,title]:null);
  }
  default:return [];
 }
}
async function completeCoverEntries(entries){
 const completed=[];
 let originals=new Map();
 if(entries.some(row=>row.track.confirmedCover))try{const data=await hostRequest('/api/library/candidates?playlist=mix');originals=new Map(data.tracks.map(t=>[t.id,t.preview]));}catch{}
 for(let offset=0;offset<entries.length;offset+=6){
  const batch=entries.slice(offset,offset+6);
  const queries=new URLSearchParams(batch.map(({entry})=>['q',((entry[3]||entry[0])+' '+entry[2]).slice(0,180)]));
  let results=[];try{results=(await hostRequest('/api/library/previews?'+queries)).results||[];}catch{}
  const checked=await Promise.all(batch.map(async (row,i)=>{const originalTrack=originals.get(row.track.confirmedCover?.originalId)||matchSpecialTrack(results[i]||[],row.entry[3]||row.entry[0],row.entry[2],undefined,{exactArtist:true});if(originalTrack&&(config.explicit||!originalTrack.explicit)){try{await checkPreview(originalTrack.preview);return {...row,originalTrack};}catch{}}return row;}));
  completed.push(...checked);
 }
 return orientCoverEntries(completed,config.coversDirection);
}
async function loadSpecialQuestions(mode,fromLibrary=false){
 if(fromLibrary){
  const count=mode==='timeline'?Math.max(5,Number(config.timelineCount)||5)+1:Number(config.count)||10;
  let entries=catalogPool.tracks.map(track=>({track,entry:track.entry}));
  if(mode==='coversQuiz')entries=await completeCoverEntries(entries);
  return specialQuestions(mode,entries,{...config,count,screenOptions:isScreenSelection(selectedPlaylists)?catalogPool.tracks[0]?.screenOptions:undefined});
 }
 const entries=[];
 const selected=config.catalogFrom==='explorer'?catalogPool.tracks:[];
 if(mode==='timeline'&&selected.filter(track=>track.year>0).length>=6){
  const entries=selected.filter(track=>track.year>0).map(track=>({track,entry:[track.title,track.artist,track.year]}));
  return specialQuestions(mode,entries,{...config,count:Number(config.timelineCount||5)+1});
 }
 if(isCinema(mode)&&selected.length){
  const checked=await Promise.allSettled(selected.filter(track=>(config.explicit||!track.explicit)&&specialEntry(track)).map(async track=>{
   await checkPreview(track.preview);
   return {track,entry:specialEntry(track)};
  }));
  return specialQuestions(mode,checked.filter(result=>result.status==='fulfilled').map(result=>result.value),config);
 }
 const source=mode==='allSoundtracks'?[...SPECIAL_TRACKS.soundtrack,...SPECIAL_TRACKS.tvThemes]:SPECIAL_TRACKS[mode];
 const distinct=mode==='allSoundtracks'?[...new Map(source.map(entry=>[entry[2],entry])).values()]:source;
 const seeds=shuffle(distinct);
 const needed=mode==='timeline'?Math.max(6,Number(config.timelineCount||5)+1):config.count;
 for(let i=0;i<seeds.length&&entries.length<(mode==='coversQuiz'&&config.coversDirection!=='cover'?needed*2:needed);i+=3){
  const batch=await Promise.allSettled(seeds.slice(i,i+3).map(async entry=>{
   const [title,artist,,alternateTitle,providerTitle]=entry;
   const data=await apiJSON('/api/music/search?q='+encodeURIComponent((mode==='coversQuiz'?providerTitle||title:title)+' '+artist));
   const track=matchSpecialTrack(data.tracks||[],title,artist,mode==='coversQuiz'?providerTitle:alternateTitle,{exactArtist:mode==='coversQuiz'});
   if(track&&(mode==='coversQuiz'||isCinema(mode))){
    if(!config.explicit&&track.explicit)return null;
    await checkPreview(track.preview);
   }
   return track?{entry,track}:null;
  }));
  for(const item of batch)if(item.status==='fulfilled'&&item.value)entries.push(item.value);
 }
 if(!entries.length&&mode!=='coversQuiz'&&!isCinema(mode))throw Error('Aucun extrait de cette sélection n’est disponible sur Deezer pour le moment.');
 return specialQuestions(mode,mode==='coversQuiz'?await completeCoverEntries(entries):entries,{...config,count:needed});
}
async function apiJSON(path){const res=await fetch(path,{signal:AbortSignal.timeout(45000)});const data=await res.json();if(!res.ok)throw Error(data.error||'Le catalogue n’a pas répondu. Réessayez dans un instant.');return data;}
async function loadThemes(){catalogMessage='Recherche des extraits disponibles…';render();const key=config.themes.join(','),data=await apiJSON('/api/music/selection?themes='+encodeURIComponent(key));catalogPool={name:data.name,tracks:data.tracks,themeKey:key};config.catalogFrom='themes';config.source='catalog';persistPool();saveConfig();catalogMessage=`${data.tracks.length} titres avec un extrait disponible. Les titres seront mélangés au lancement.`;}
async function loadPlaylist(id){const data=await apiJSON('/api/music/playlist?id='+encodeURIComponent(id));if(!data.tracks.length)throw Error('Cette playlist ne contient pas d’extrait disponible. Essayez une autre sélection.');catalogPool={name:data.name,tracks:data.tracks,themeKey:''};config.catalogFrom='explorer';config.source='catalog';catalogResults={tracks:data.tracks,playlists:[]};catalogSearchType='tracks';persistPool();saveConfig();catalogMessage=`${data.tracks.length} titres jouables importés${data.limited?' parmi les 100 premiers de la playlist':''}.`;}
async function withBusy(task){if(busy)return;busy=true;render();try{await task();}catch(e){catalogMessage=e.message||'Impossible de charger cette sélection.';toast(catalogMessage);}finally{busy=false;render();}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const act=b.dataset.action,v=b.dataset.value;
 if(view==='catalog'&&act!=='v2-preview'){desk?.stop();$('#catalog-player')?.classList.add('hidden');}
 if(act==='v3-buzz'){if(showAnimations&&game?.showAnimations!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(30);send({type:'buzz'});return;}
 if(act==='v2-catalog'&&role==='host'){catalogReturn='';view='catalog';render();}
 if(act==='music-library'&&role==='host'){libraryLaunch={playlist:'mix'};if(view!=='music-library'&&!(view==='music-studio'&&musicToolReturn==='music-library'))viewBeforeLibrary=view==='music-studio'?'settings':view;view='music-library';render();}
 if(act==='library-back'){playlistGroups=null;view=viewBeforeLibrary;render();}
 if(act==='v2-return'){view=role==='player'?'phone':'studio';render();}
 if(act==='v2-history'){if(role==='host'&&game?.settings?.autoHost&&game.phase!=='finished')return;view='history';render();}
 if(act==='v2-export-results'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({name:'Déclic !',date:new Date().toISOString(),teams:game.teams.map(({id,name,score})=>({id,name,score})),rounds:game.history},null,2)],{type:'application/json'}));a.download='declic-bilan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
 if(role!=='host')return;
 if(act==='v2-theme'){if(config.challenge==='lyrics')config.challenge='title';if(config.themes.includes(v)){if(config.themes.length===1){toast('Gardez au moins une ambiance.');return;}config.themes=config.themes.filter(id=>id!==v);}else{if(config.themes.length>=3){toast('Vous pouvez mélanger jusqu’à trois ambiances.');return;}config.themes.push(v);}config.catalogFrom='themes';config.source='catalog';saveConfig();render();}
 if(act==='v2-challenge'){config.challenge=v;if(v==='lyrics')config.source='custom';if(!(['bingo','survival','blind'].includes(config.musicGame)&&['title','artist',...(config.musicGame==='blind'?['both']:[])].includes(v)))config.musicGame=null;if(v==='both'&&config.mode==='phone')config.input='text';saveConfig();render();}
 if(act==='v2-load-themes')await withBusy(loadThemes);
 if(act==='v2-use-catalog'){setupStep='music';if(!activeEvening){view='home';render();toast('Créez une soirée pour utiliser cette sélection.');return;}if(!catalogPool.tracks.length){toast('Ajoutez des titres ou importez une playlist.');return;}selectedPlaylists=[];savePlaylistSelection();config.catalogFrom='explorer';config.source='catalog';config.universe='music';saveConfig();view='setup';render();}
 if(act==='v2-add-track'){const t=catalogResults.tracks.find(t=>t.id===v);if(t&&!catalogPool.tracks.some(x=>x.id===v)){if(catalogPool.tracks.length>=100){toast('100 titres maximum par sélection.');return;}catalogPool={name:'Ma sélection',tracks:[...catalogPool.tracks,t],themeKey:''};config.catalogFrom='explorer';config.source='catalog';persistPool();saveConfig();render();}}
 if(act==='v2-remove-track'){catalogPool.tracks=catalogPool.tracks.filter(t=>t.id!==v);persistPool();render();}
 if(act==='v2-add-all'){const all=[...new Map([...catalogPool.tracks,...catalogResults.tracks].map(t=>[t.id,t])).values()].slice(0,100);catalogPool={name:'Ma sélection',tracks:all,themeKey:''};config.catalogFrom='explorer';persistPool();saveConfig();render();}
 if(act==='v2-clear-pool'){catalogPool={name:'',tracks:[],themeKey:''};persistPool();render();}
 if(act==='v2-playlist')await withBusy(()=>loadPlaylist(v));
 if(act==='v2-stop-preview'){desk.stop();$('#catalog-player')?.classList.add('hidden');}
 if(act==='v2-preview'){const t=[...(catalogResults.tracks||[]),...catalogPool.tracks].find(t=>t.id===v),player=$('#catalog-player');if(t&&player){player.classList.remove('hidden');player.querySelector('span').textContent='Chargement de '+t.title+'…';try{await desk.load({id:'preview-'+v,audioUrl:t.preview},null,'normal');if($('#catalog-player')!==player||player.classList.contains('hidden')||desk.id!=='preview-'+v)return;desk.play();if(desk.source)desk.source.loop=false;player.querySelector('span').textContent='♫ '+t.title+' · '+t.artist;}catch(err){player.querySelector('span').textContent=err.message;}}}
 if(act==='v2-judge'){await desk.unlock();send({type:'judge',correct:true,part:v});}
});
document.addEventListener('change',e=>{const el=e.target;if(el.hasAttribute('data-show-quality')){if(!['light','standard','spectacular'].includes(el.value))return;showQuality=el.value;write('declic.showQuality',showQuality);render();return;}if(el.dataset.config){const k=el.dataset.config;if(k==='answerTarget'){config.challenge=el.value;if(el.value==='both'&&config.mode==='phone'&&config.input==='qcm')config.input='text';saveConfig();render();return;}config[k]=k==='explicit'?!el.checked:k==='count'?questionCount(el.value):k==='timelineCount'?Math.min(SPECIAL_TRACKS.timeline.length-1,questionCount(el.value)):k==='duration'?Number(el.value):el.value;saveConfig();if(k==='count'||k==='timelineCount'){el.value=config[k];render();return;}if(k!=='explicit')render();}if(el.dataset.setting){const k=el.dataset.setting;config.settings[k]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;config.settings=gameSettings(config.settings);saveConfig();if(['autoNext','autoHost','listening'].includes(k))render();}});
document.addEventListener('submit',async e=>{const form=e.target;if(!['catalog-search','playlist-import'].includes(form.id))return;e.preventDefault();const data=new FormData(form);
 if(form.id==='catalog-search'){catalogQuery=String(data.get('query')).trim();catalogSearchType=data.get('type');catalogResults={tracks:[],playlists:[]};catalogMessage='Recherche en cours…';await withBusy(async()=>{catalogResults=await apiJSON('/api/music/search?q='+encodeURIComponent(catalogQuery)+'&type='+catalogSearchType);catalogMessage=catalogSearchType==='playlists'?`${catalogResults.playlists.length} playlist(s) trouvée(s).`:`${catalogResults.tracks.length} titre(s) avec un extrait disponible.`;});}
 if(form.id==='playlist-import'){const value=String(data.get('url')).trim();let id=value;if(!/^\d+$/.test(id)){try{const u=new URL(value);if(!/(^|\.)deezer\.com$/.test(u.hostname))throw Error();id=u.pathname.match(/\/playlist\/(\d+)/)?.[1];}catch{id=null;}}if(!id){catalogMessage='Collez un lien complet de playlist Deezer publique (deezer.com/…/playlist/123). Les liens Spotify ne sont pas pris en charge.';render();return;}await withBusy(()=>loadPlaylist(id));}
});

function listeningMarkup(){const q=currentQ();if(!q||!['playing','paused','buzzed'].includes(game.phase))return '';if(isProgressive(game,q))return `<div class="listening-card"><strong>Écoute ${(game.listenStep||0)+1}/4 · ${LISTEN_STEPS[game.listenStep||0]} seconde(s)</strong><span>${[100,80,60,40][game.listenStep||0]} % des points de réponse</span><small data-listen-status></small></div>`;if(q.kind==='lyrics')return `<div class="listening-card"><strong>🎙️ La musique s’arrête… à vous de continuer !</strong><small data-listen-status></small></div>`;return '';}
function buzzerPanel(){return `<button class="phone-buzzer" data-action="v3-buzz" data-buzz-button disabled>⚡ BUZZ !</button><p class="help" data-buzz-status>Attendez le signal…</p>`;}
function updateBuzzer(){const button=$('[data-buzz-button]'),label=$('[data-buzz-status]');if(!button||!game)return;const now=roundNow(),blocked=game.blocked?.includes(teamId),wait=Math.ceil(((game.cooldowns?.[teamId]||0)-now)/1000),buzzed=game.phase==='buzzed',enabled=connected&&game.phase==='playing'&&now>=game.startAt&&now<game.endAt&&!blocked&&wait<=0;if(button.disabled===enabled)button.disabled=!enabled;setText(label,buzzed?(game.buzz===teamId?'C’est à vous ! Répondez à voix haute.':(game.teams.find(t=>t.id===game.buzz)?.name||'Une équipe')+' a buzzé.'):blocked?'Votre équipe est bloquée pour cette question.':wait>0?'Rebuzz possible dans '+wait+' s.':enabled?'Appuyez puis donnez votre réponse à voix haute.':'Attendez le signal…');}

function recordingCreditMarkup(q){
 const credit=recordingCredit(q);
 if(!credit)return '';
 return credit.link?`<a class="source-credit" href="${esc(credit.link)}" target="_blank" rel="noopener noreferrer">${esc(credit.label)} · écouter le titre ↗</a>`:`<p class="source-credit">${esc(credit.label)}</p>`;
}
function questionExplanation(q){return q?.explanation?`<p>${esc(q.explanation)}</p>`:'';}
const gameIcons={
 tyrolien:'<path d="M2 20 9 8l4 7 3-5 6 10H2Zm1-8 17-8m-5 2 2 4"/>',
 bingo:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
 timeline:'<path d="M3 12h18m-4-4 4 4-4 4M6 9v6m5-9v12"/>',
 coversQuiz:'<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>',
 soundtrack:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 3v18M17 3v18M3 9h4m10 0h4M3 15h4m10 0h4"/>',
 blind:'<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="5" height="8" rx="2"/><rect x="16" y="12" width="5" height="8" rx="2"/>',
 covers:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 survival:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>'
};
function selectGame(v,publish=true){
  if(!availableGame(v))return;
  if(v==='tyrolien')warmTyrolien();
  setupStep='rules';
  if(v==='timeline'){selectedPlaylists=selectedPlaylists.filter(id=>!isChronologyPlaylist(id));savePlaylistSelection();if(playlistCategory==='decades')playlistCategory='genres';}
  advancedOpen=false;customQuestionCount=false;
  Object.assign(config,{musicGame:v,universe:'music',source:'catalog',challenge:v==='covers'?'coverChoice':'title',effect:'normal',input:'qcm',
   count:10,duration:30,difficulty:'balanced',explicit:false,timelineMode:'collective',timelineCount:5,
   soundtrackCategory:'soundtrack',soundtrackChoices:4,coversDirection:'cover',settings:gameSettings()},gamePreferences[v]);
  if(!['blind','tyrolien'].includes(v)){config.input='qcm';config.source='catalog';}
  if(rehearsal.active&&soloMode){config.mode='phone';config.input='qcm';config.participation='individual';config.settings.listening='continuous';config.settings.autoHost=automaticChoicesAvailable();config.settings.autoNext=true;config.settings.autoNextSeconds=8;}
  config.explicit=!explicitPreference;saveConfig();
  if(publish){publishSetupPreview();if(rehearsal.active&&soloMode==='humans'&&v==='tyrolien'&&game?.mode==='phone'&&(!game.teamPlan||!Object.keys(game.teamPlan.assignments||{}).length)){send({type:'teams-config',count:2});send({type:'teams-mode',mode:'auto'});}}
  render();
 }
function fixedGameMusic(id=config.musicGame){
 return ['timeline','coversQuiz','soundtrack'].includes(id);
}
function recordLaunch(){
 write('declic.lastEveningSettings',eveningSettingsSnapshot());
 if(config.musicGame==='blind')blindPreparation=undefined;
 if(config.musicGame==='soundtrack')cinemaPreparation=undefined;
 if(config.musicGame==='coversQuiz')battlePreparation=undefined;
 if(config.musicGame==='covers')vinylPreparation=undefined;
 if(config.musicGame)rememberUsage('games',[config.musicGame]);
 if(config.source==='catalog'&&config.catalogFrom==='explorer'&&selectedPlaylists.length){
  const ids=catalogPool.playlistIds||[];
  rememberUsage('playlists',ids);
  recentPlaylists=[...new Set([...ids,...recentPlaylists])].slice(0,12);
  write('declic.playlistRecent',recentPlaylists);
 }
}
function compatiblePlaylistGroups(settings=config, shortlist=selectedPlaylists){
 return filterPlaylistGroups(playlistGroups,settings,shortlist);
}
let startingWheel=false;
async function startWheel(kind,mode='participatory',shortlist=selectedPlaylists,categoryFirst=false){
 if(startingWheel)return;
 startingWheel=true;
 try{await sendWheelStart(kind,mode,shortlist,categoryFirst);}finally{startingWheel=false;}
}
async function sendWheelStart(kind,mode,shortlist,categoryFirst){
 if(!activeEvening)throw Error('Créez d’abord une soirée.');
 if(ceremony)publishCeremony(false);
 if(!playlistGroups?.length&&(kind==='playlist'||surprisePending&&preferredModes.playlist!=='manual')){
  playlistGroups=(await hostRequest('/api/library')).categories;playlistLoadedAt=Date.now();
 }
 const allPlaylists=kind==='playlist'&&!shortlist.length;
 const byCategory=allPlaylists&&(mode==='vote'||categoryFirst);
 const groups=kind==='playlist'?compatiblePlaylistGroups(config,shortlist):[];
 let options=kind==='game'?MUSIC_GAMES
  .filter(([id])=>availableGame(id))
  .filter(([id])=>!wheelGameSelection.length||wheelGameSelection.includes(id))
  .filter(([id])=>!surprisePending||preferredModes.playlist==='manual'||compatiblePlaylistGroups(rouletteGameSettings(id,gamePreferences[id])).length)
  .filter(([id])=>rouletteGameEligible(id,{players:game?.teams?.length||0,mode:config.mode,allowPracticeFill:rehearsal.active&&soloMode==='humans'}))
  .map(([id,name])=>({id,name})):byCategory?groups:groups.flatMap(group=>group.playlists);
 if(!options.length)throw Error(kind==='game'?'Aucun jeu compatible avec ces filtres.':'Aucune playlist assez fournie pour ce jeu.');
 if(wheel?.result)await wheelAction({type:'roulette-dismiss',id:wheel.id});
 await desk.unlock();
 playlistShortlist=kind==='playlist'?[...shortlist]:null;
 usbVoteChoice=options[0].id;
 const asOption=({id,name})=>({id,name});
 await wheelAction({type:'roulette-start',kind,mode,options:options.map(asOption),
  categories:byCategory?groups.map(({id,playlists})=>({id,playlists:playlists.map(asOption)})):undefined,
  presentation:kind==='playlist'?'jukebox':undefined,
  seconds:wheelSettings.seconds,player:wheelSettings.player==='host'?'':wheelSettings.player,
  hostOnly:wheelSettings.player==='host',animation:showAnimations&&wheelSettings.animation,preview:true});
}
async function confirmWheel(){
 const {result,kind,stage,id}=wheel||{};
 if(!result||stage==='category')return;
 await wheelAction({type:'roulette-dismiss',id});
 if(kind==='game'){
  if(preferredModes.playlist==='manual')surprisePending=false;
  return;
 }
 surprisePending=false;
 render();
}
async function wheelAction(action,identity={role:'host'}){
 if(config.mode!=='usb'||role!=='host'){
  if(ws?.readyState!==WebSocket.OPEN)throw Error('Attendez la connexion à la soirée.');
  ws.send(JSON.stringify(action));return;
 }
 const now=Date.now();
 const previous=localWheel;
 localWheel=changeRoulette(localWheel,action,identity,config.teams,eveningUsage.spinners,now);
 if(localWheel===previous)return;
 clearTimeout(wheelTimer);
 if(localWheel?.id!==previous?.id)usbVoteChoice=localWheel?.choices?.[0]?.id||'';
 if(localWheel?.preview){
  // No timeout while the host presents the choices.
 }else if(localWheel?.stopAt===null){
  wheelTimer=setTimeout(()=>void wheelAction({type:'roulette-stop',id:localWheel?.id},{role:'server'}),Math.max(0,localWheel.deadline-now));
 }else if(localWheel){
  if(localWheel.player&&previous?.stopAt===null)rememberUsage('spinners',[localWheel.player.id]);
  const advanceAt=rouletteAdvanceAt(localWheel);
  if(advanceAt!==null){
   const id=localWheel.id;
   setTimeout(()=>void wheelAction({type:'roulette-advance',id},{role:'server'}),Math.max(0,advanceAt-now));
  }
  if(localWheel.revealAt>now)wheelTimer=setTimeout(publishLocalWheel,localWheel.revealAt-now);
 }
 publishLocalWheel();
}
function publishLocalWheel(){
 const state=rouletteView(localWheel);
 if(state?.mode==='vote')state.promptedChoice=usbVoteChoice;
 channel.postMessage({type:'roulette',wheel:state});
 showWheel(state);
}
function applyWheelResult(state){
 if(role!=='host'||!state?.result||state.stage==='category'||appliedWheel===state.id)return false;
 appliedWheel=state.id;
 if(state.kind==='game')selectGame(state.result.id);
 else {
  selectedPlaylists=[state.result.id];
  savePlaylistSelection();
 }
 return true;
}
function wheelResultLabel(){
 const {kind,stage,result}=wheel;
 return (kind==='game'?'Jeu retenu · ':stage==='category'?'Catégorie retenue · ':'Playlist retenue · ')+result.name;
}
function showWheel(state){
 if(role==='host'&&config.mode==='phone')channel.postMessage({type:'roulette',wheel:state});
 wheel=state;
 if(applyWheelResult(state)){
  if(state.optionsCount===1&&!state.category&&!state.animation){
   void confirmWheel().catch(error=>toast(error.message));
  }
 }
 render();
 if(state?.result&&state.animation&&wheelCelebration!==state.id){
  wheelCelebration=state.id;
  if(state.mode==='vote'&&!state.tiebreak)celebrate();
  if(role==='host')playOnAirCue('podium');
 }
}
function voteMarkup(){
 const voting=wheel.stopAt===null;
 const remaining=Math.max(0,Math.ceil((wheel.deadline-roundNow())/1000));
 const highest=Math.max(0,...Object.values(wheel.tally));
 const maximum=Math.max(1,highest);
 const visibleChoices=role==='tv'?[...wheel.choices].sort((a,b)=>Number(b.id===wheel.result?.id)-Number(a.id===wheel.result?.id)||
  (Object.hasOwn(wheel.tally,b.id)?wheel.tally[b.id]:0)-(Object.hasOwn(wheel.tally,a.id)?wheel.tally[a.id]:0)).slice(0,8):wheel.choices;
 const question=wheel.kind==='game'?'Quel sera notre prochain jeu ?':wheel.stage==='category'?'Quelle ambiance musicale ?':'Quelle sera notre prochaine playlist ?';
 return `<section class="roulette-surfaces vote-surfaces ${role==='tv'?'roulette-tv':''}" aria-label="Vote">
 <h2>${question}</h2>
 ${voting?`<strong class="vote-clock" data-vote-clock>${remaining} s</strong>`:''}
 ${role!=='player'?`<p>${wheel.voteCount} / ${wheel.eligibleCount} votes · ${wheel.eligibleCount-wheel.voteCount} en attente</p>`:''}
 ${role==='player'&&voting&&wheel.hasVoted?'<p role="status">Vote enregistré ✓</p>':''}
 ${wheel.tiebreak&&wheel.animation?`<p>${wheel.voteCount?'Égalité · départage à la roulette':'Aucun vote · tirage au sort'}</p>${wheelVisual()}`:''}
 ${role==='tv'&&wheel.tiebreak&&wheel.animation?'':`<div class="vote-options">${visibleChoices.map(item=>{
  const tally=Object.hasOwn(wheel.tally,item.id)?wheel.tally[item.id]:0;
  const winner=wheel.result?.id===item.id;
  if(role==='player'&&voting&&wheel.canVote)return `<button class="btn ghost vote-option" data-action="roulette-vote" data-value="${esc(item.id)}">${esc(item.name)}</button>`;
  if(role==='player'&&voting)return '';
  if(role==='host'&&config.mode==='usb'&&voting)return `<button class="btn ghost" data-action="usb-vote-choice" data-value="${esc(item.id)}" aria-pressed="${usbVoteChoice===item.id}">${esc(item.name)} · ${tally}</button>`;
  const highlighted=role==='tv'&&wheel.promptedChoice===item.id;
  return `<div class="vote-result ${winner||highlighted?'vote-winner':''}"><strong>${esc(item.name)}</strong><span>${tally}</span><div class="vote-progress" style="--vote-share:${100*tally/maximum}%"></div></div>`;
 }).join('')}</div>${visibleChoices.length<wheel.choices.length?`<p>${wheel.choices.length-visibleChoices.length} autres choix</p>`:''}`}
 ${wheel.result?`<p class="roulette-result" role="status">${esc(wheelResultLabel())}</p>`:''}
 ${role==='host'? `${config.mode==='usb'&&voting?'<p>Choisis l’option ouverte, puis les équipes votent avec leur buzzer.</p>':''}
 <div class="row">${voting?'<button class="btn primary" data-action="roulette-stop">Clôturer le vote</button>':''}
 ${voting&&rehearsal.active&&rehearsalCount?'<button class="btn ghost" data-action="rehearsal-wheel">Faire voter les figurants</button>':''}
 ${wheel.result&&wheel.stage!=='category'?'<button class="btn primary" data-action="roulette-confirm">Continuer</button><button class="btn ghost" data-action="roulette-retry">Relancer</button>':''}
 <button class="btn ghost" data-action="roulette-dismiss">${voting?'Annuler':'Fermer'}</button></div>`:''}
 </section>`;
}
const categoryStyle={
 decades:['#a63d85','📀'],genres:['#5043ab','🎧'],screen:['#195a9a','🎬'],
 party:['#984514','🎉'],themes:['#166b65','🎛️'],hits:['#79521b','⭐'],artists:['#94364e','🎤']
};
const wheelPalette=['#71212a','#1c4051','#815022','#17493f','#31435c','#773d28','#39472e','#663322'];
const reducedWheelMotion=matchMedia('(prefers-reduced-motion: reduce)');
const wheelGameSymbols={tyrolien:'⛰',bingo:'▦',timeline:'◷',coversQuiz:'⇄',blind:'♫',chain:'∞',covers:'◉',survival:'⚡'};
const wheelTitles={imperial:'La roue impériale',vinyl:'Le grand vinyle',jukebox:'Le jukebox'};
const wheelIcon=(item,kind)=>kind==='game'?(wheelGameSymbols[item.id]||'♫'):(categoryStyle[item.id]?.[1]||'♪');
function wheelVisual(){
 const choices=wheelChoices(wheel);
 if(choices.length<2||(!wheel.animation&&wheel.mode!=='participatory'))return '';
 const design=roulettePresentation(wheel);
 const revealed=Boolean(wheel.result);
 const heading=`<div class="wheel-show-title">${wheelTitles[design]}</div>`;
 const phase=wheel.preview?'preview':revealed?'reveal':wheel.stopAt===null?'spin':'brake';
 if(role==='player')return `<div class="phone-draw" data-phone-draw><p class="phone-draw-current" data-wheel-pointer-label></p><details class="draw-choice-list" ${wheel.preview?'open':''}><summary>Voir les ${choices.length} choix</summary><ol>${choices.map((item,index)=>`<li data-draw-choice="${index}">${esc(item.name)}</li>`).join('')}</ol></details></div>`;
 if(design==='jukebox'){
  return `<div class="wheel-visual show-draw draw-jukebox" data-draw-phase="${phase}" data-revealed="${revealed}" aria-hidden="true">
   <div class="jukebox-shell"><div class="jukebox-crown"><b class="show-draw-equalizer"><i></i><i></i><i></i><i></i><i></i></b>${heading}<small>SÉLECTION MUSICALE</small></div>
    <div class="jukebox-column left"></div><div class="jukebox-column right"></div><div class="jukebox-arch" aria-hidden="true"></div>
    <div class="jukebox-window"><div class="jukebox-reel" data-jukebox-reel>${Array.from({length:7},()=>'<div class="jukebox-line"><span>♪</span><strong></strong></div>').join('')}</div>
     <div class="jukebox-target"><i>▶</i><i>◀</i></div></div>
    <div class="jukebox-grille"><b></b><span>LE GRAND SOIR</span><b></b></div></div>
    <p class="wheel-pointer-label" data-wheel-pointer-label></p></div>`;
 }
 const compact=choices.length>10||choices.some(({name})=>name.length>34);
 const resolved=wheel.result?choices.findIndex(item=>item.id===wheel.result.id):-1;
 const step=360/choices.length;
 const stops=choices.map((item,index)=>{
  const color=index===resolved?'#c28b36':wheelPalette[index%wheelPalette.length];
  const edge=Math.min(.65,step/12);
  return `#f5cb80 ${index*step}deg ${index*step+edge}deg, ${color} ${index*step+edge}deg ${(index+1)*step-edge}deg, #67401c ${(index+1)*step-edge}deg ${(index+1)*step}deg`;
 });
 return `<div class="wheel-visual show-draw draw-${design}" data-draw-phase="${phase}" data-revealed="${revealed}" aria-hidden="true">
  ${heading}<div class="draw-wheel-layout"><div class="draw-disc"><div class="wheel-frame"><div class="wheel-face" data-wheel-face style="--segments:conic-gradient(${stops.join(',')})">
  ${compact?'':choices.map((item,index)=>`<div class="wheel-label" style="--angle:${(index+.5)*step}deg;--counter:${-(index+.5)*step}deg"><span><i class="wheel-symbol">${wheelIcon(item,wheel.kind)}</i>${esc(item.name)}</span></div>`).join('')}
  <div class="draw-sector-art" aria-hidden="true">${design==='imperial'&&role==='tv'?choices.map((item,index)=>`<i class="draw-sector-image" style="--sector-start:${index*step}deg;--sector-end:${(index+1)*step}deg;--sector-image:url('/motion-studio/media/${({tyrolien:'tyrolien',bingo:'disco',timeline:'chrono',coversQuiz:'duel',blind:'blind',chain:'chain',covers:'vinyl',survival:'arena'})[item.id]||'grand'}.webp')"></i>`).join(''):''}</div><b class="wheel-hub"><b class="show-draw-equalizer"><i></i><i></i><i></i><i></i><i></i></b></b></div>
  ${design==='vinyl'?'<div class="vinyl-tonearm"><b></b><i></i></div>':''}</div>
  <div class="wheel-pedestal"></div></div>${design==='vinyl'?`<div class="vinyl-track-panel"><small>PLAYLISTS EN JEU · ${choices.length}</small><div class="vinyl-track-list">${Array.from({length:5},(_,i)=>`<div class="vinyl-track${i===2?' vinyl-track-center':''}" data-vinyl-track><b>${i+1}</b><span></span></div>`).join('')}</div></div>`:''}</div><p class="wheel-pointer-label" data-wheel-pointer-label></p></div>`;
}
function animateWheel(root){
 const face=root.querySelector('[data-wheel-face]');
 const reel=root.querySelector('[data-jukebox-reel]');
 const phone=root.querySelector('[data-phone-draw]');
 const tracks=Array.from(root.querySelectorAll('[data-vinyl-track]'));
 if(!face&&!reel&&!phone)return;
 const caption=root.querySelector('[data-wheel-pointer-label]');
 const state=wheel;
 const choices=wheelChoices(state);
 if(!choices.length)return;
 const rows=reel?Array.from(reel.querySelectorAll('.jukebox-line')):[];
 let previousIndex=-1,lastTick=0;
 function frame(){
  if(!(face||reel||phone).isConnected||state!==wheel)return;
  const now=state.result?state.revealAt:roundNow();
  const turn=wheelTurn(state,now);
  const position=reel?wheelReel(state,now):null;
  const index=position?position.index:wheelSector(turn,choices.length);
  const moving=state.animation&&!state.preview&&!reducedWheelMotion.matches;
  if(face&&(moving||state.result||state.preview))face.style.setProperty('--turn',turn+'turn');
  if(reel&&(moving||state.result||previousIndex===-1)){
   if(index!==previousIndex)rows.forEach((row,i)=>{
    const choice=choices[((index+i-3)%choices.length+choices.length)%choices.length];
    row.querySelector('span').textContent=wheelIcon(choice,state.kind);
    row.querySelector('strong').textContent=choice.name;
   });
   reel.style.setProperty('--reel-offset',moving?String(-position.offset):'0');
  }
  if(index!==previousIndex){
   if(caption)caption.textContent=choices[index].name;
   if(phone){phone.querySelector('[aria-current]')?.removeAttribute('aria-current');phone.querySelector('[data-draw-choice="'+index+'"]')?.setAttribute('aria-current','true');}
   tracks.forEach((row,i)=>{const offset=i-2;const j=((index+offset)%choices.length+choices.length)%choices.length;row.hidden=offset< -Math.floor((choices.length-1)/2)||offset>Math.ceil((choices.length-1)/2);row.querySelector('b').textContent=String(j+1).padStart(2,'0');row.querySelector('span').textContent=choices[j].name;});
   if(role==='host'&&state.animation&&!state.result&&previousIndex!==-1&&now-lastTick>=42){
    playOnAirCue('wheel-tick');lastTick=now;
   }
   previousIndex=index;
  }
  if(!state.preview&&!state.result&&(state.revealAt===null||now<state.revealAt))requestAnimationFrame(frame);
 }
 frame();
}
function rouletteMarkup(){
 if(wheel.mode==='vote')return voteMarkup();
 const canStop=!wheel.preview&&wheel.stopAt===null&&(role==='host'||role==='player'&&wheel.player?.id===teamId);
 const state=wheel.result?'revealed':wheel.stopAt===null?'spinning':'slowing';
 return `<section class="roulette-surfaces ${role==='tv'?'roulette-tv':''}" aria-label="Roulette">
 <h2>${wheel.stage==='category'?'Roulette des catégories':role==='tv'?(wheel.kind==='game'?'Quel sera notre prochain jeu ?':'Quelle sera notre prochaine ambiance musicale ?'):(wheel.kind==='game'?'Roulette des jeux':'Roulette musicale')}</h2>
 ${wheel.player?`<p>${esc(wheel.player.name)}${wheel.preview?' : prépare-toi !':', c’est à toi de jouer ! Appuie sur STOP quand tu veux.'}</p>`:''}
 ${wheel.category?`<p class="wheel-category">${esc(wheel.category.name)}</p>`:''}
 ${wheelVisual()}
 ${wheel.preview&&role!=='player'?`<details class="draw-choice-list" ${role==='host'?'open':''}><summary>Les ${wheel.choices.length} choix disponibles</summary><ol>${wheel.choices.map(item=>`<li>${esc(item.name)}</li>`).join('')}</ol></details>`:''}
 <p class="roulette-result" role="status">${wheel.result?esc(wheelResultLabel()):wheel.preview?'Prenez connaissance des choix · en attente du lancement':state==='slowing'?'Résultat imminent…':`${wheel.optionsCount} choix en jeu`}</p>
 ${wheel.preview&&role==='host'?'<button class="btn primary roulette-stop" data-action="roulette-launch">Lancer le tirage</button>':''}
 ${canStop?`<button class="btn primary roulette-stop" data-action="roulette-stop">${role==='host'?'Arrêter la roulette':'STOP'}</button>`:''}
 ${role==='host'&&!wheel.preview&&wheel.stopAt===null&&wheel.player&&rehearsal.active&&rehearsalCount?'<button class="btn ghost" data-action="rehearsal-wheel">Faire appuyer le figurant sur STOP</button>':''}
 ${role==='host'?`<div class="row">${wheel.result&&wheel.stage!=='category'?'<button class="btn primary" data-action="roulette-confirm">Continuer</button><button class="btn ghost" data-action="roulette-retry">Relancer</button>':''}<button class="btn ghost" data-action="roulette-dismiss">Fermer</button></div>`:''}</section>`;
}
function availableGame(id){
 return MUSIC_GAMES.some(([key])=>key===id)&&(config.mode==='phone'||id==='blind')&&!(rehearsal.active&&soloMode==='alone'&&['chain','survival','tyrolien'].includes(id));
}
function musicGames(){
 return `<section id="music-games"><h1 data-setup-heading tabindex="-1">On joue à quoi ?</h1>${rehearsal.active&&soloMode?`<p class="help">${soloMode==='alone'?'Solo individuel : cinq jeux. Pour les trois jeux compétitifs, choisissez le mode avec adversaires depuis l’accueil.':soloMode==='humans'?'Répétition avec vos téléphones : rejoignez la soirée avec le code.':'Solo avec trois adversaires virtuels : les huit jeux sont disponibles.'}</p>`:''}<div class="game-picker-grid">${MUSIC_GAMES.filter(([id])=>availableGame(id)).map(([id,name,description])=>
 `<button class="game-picker-card" data-action="music-game" data-value="${id}" aria-pressed="${config.musicGame===id}">
 <span class="game-picker-icon">${homeIcon(id)}</span><strong>${name}</strong><small>${description}</small></button>`).join('')}<button class="game-picker-card" data-action="selection-panel" data-value="game" aria-expanded="${selectionPanel==='game'}"><span class="game-picker-icon">🎲</span><strong>Roulette / Vote</strong></button><button class="game-picker-card" data-action="surprise-total"><span class="game-picker-icon">✨</span><strong>Surprise totale</strong></button></div>${selectionPanel==='game'?selectionControls('game'):''}</section>`;
}
function invitationMarkup(code=room,linked=false){
 if(!code||!qrcode)return '';
 const destination='/join?'+new URLSearchParams({code});
 if(invitationCode!==code){
  const qr=qrcode(0,'M');
  qr.addData(location.origin+destination);
  qr.make();
  invitationSvg=qr.createSvgTag(4,16,'Scannez pour rejoindre la soirée');
  invitationCode=code;
 }
 const qrLink=linked?`<a class="room-qr" href="${esc(destination)}" target="_blank" rel="noopener" aria-label="Ouvrir le formulaire pour rejoindre la soirée">${invitationSvg}</a>`:invitationSvg;
 return `<div class="answerbox room-code">${esc(code)}</div>${qrLink}`;
}
const homeIcons={
 screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 wave:'<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
 play:'<path d="m9 5 11 7-11 7z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
 history:'<path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3-1-1 3 2 2v2l-2 2 1 3 3-1 3 1 1 3h4l1-3 3-1 3 1 1-3-2-2v-2l2-2-1-3-3 1-3-1-1-3z"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>'
};
function homeIcon(name){
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${homeIcons[name]??gameIcons[name]}</svg>`;
}
function homeCard(action,icon,label,detail='',{prominent=false,disabled=false}={}){
 return `<button type="button" class="host-card${prominent?' host-card-primary':''}" ${action?`data-action="${action}"`:''} ${disabled?'disabled':''}>
  <span class="host-card-icon">${homeIcon(icon)}</span>
  <span><strong>${label}</strong>${detail?`<small>${detail}</small>`:''}</span>
  ${disabled?'':`<span class="host-card-arrow">${homeIcon('arrow')}</span>`}
 </button>`;
}
const rehearsalSizes=[1,2,3,10,20,30,50,100,200,300];
let rehearsal={};
let rehearsalSize=3,rehearsalReconnecting=false,rehearsalCount=0;
let soloMode=read('declic.soloMode','');
let soloVoteKey=null,soloAnswerKey=null;
let rehearsalAnswered=new Set();
function rehearsalUrl(port){
 const url=new URL('/',location.origin);
 url.port=port;
 return url.href;
}
const rehearsalRequest=data=>hostRequest('/api/rehearsal/players','POST',data);
async function closeRehearsalBots(){
 if(activeEvening)await rehearsalRequest({type:'close'});
 rehearsalCount=0;
 rehearsalAnswered.clear();
}
async function startRehearsal(count,quick,solo=''){
 if(!rehearsal.active||changingEvening||eveningStatus!=='ready'||!(rehearsalSizes.includes(count)||['alone','humans'].includes(solo)&&count===0))return;
 if(activeEvening&&!window.confirm('Recommencer la répétition ?'))return;
 changingEvening=true;
 rehearsalSize=count||3;soloMode=solo;write('declic.soloMode',soloMode);soloAnswerKey=null;soloVoteKey=null;render();
 try{
  if(!await authorizeSavedEvening())return;
  await desk.unlock();
  await closeRehearsalBots();
  const {active}=await eveningRequest('POST',{expected:activeEvening?.code||null,id:randomUUID()});
  clearEvening();
  activeEvening=active;useEveningHistory();
  if(!quick){
   resetEveningSetup(null);
   const {players}=count?await rehearsalRequest({type:'start',count}):{players:0};
   rehearsalCount=players;
   openHostRoom(active,[],'normal','setup');
   return;
  }
  const questions=DEMO.filter(question=>question.kind==='audio').slice(0,3)
   .map(question=>({...question,id:randomUUID(),duration:15}));
  const clean=questions.map(({notes,...question})=>question);
  const data=await requestRoom({room:active.code,token:active.token,input:'qcm',questions:clean,musicGame:'blind',
   settings:{speed:false,streak:false}});
  const {players}=await rehearsalRequest({type:'start',count});
  rehearsalCount=players;
  openHostRoom(data,questions,'normal','studio');
 }catch(error){
  await loadEvening();
  throw error;
 }finally{changingEvening=false;render();}
}
async function reconnectRehearsalBot(){
 if(!rehearsal.active||!rehearsalCount||rehearsalReconnecting)return;
 rehearsalReconnecting=true;
 renderDeskSide();
 try{
  const {name}=await rehearsalRequest({type:'reconnect'});
  toast(name+' est reconnecté avec son inscription.');
 }finally{rehearsalReconnecting=false;renderDeskSide();}
}
async function answerRehearsal(scenario){
 const question=currentQ(),listenStep=game?.listenStep||0;
 const answerKey=rehearsalAnswerKey(game);
 if(!rehearsal.active||!question?.id||rehearsalAnswered.has(answerKey)||roundWindow()!=='open')return;
 rehearsalAnswered.add(answerKey);
 renderDeskSide();
 try{
  await rehearsalRequest({type:'answer',questionId:question.id,scenario,listenStep});
 }catch(error){
  rehearsalAnswered.delete(answerKey);
  renderDeskSide();
  throw error;
 }
}
function rehearsalControls(){
 if(!rehearsal.active||!rehearsalCount)return '';
 const questionId=currentQ()?.id;
 const canAnswer=questionId&&game?.mode==='phone'&&roundWindow()==='open'&&!rehearsalAnswered.has(rehearsalAnswerKey(game));
 const buzzer=game?.input==='buzzer';
 const voting=game?.phase==='reveal'&&(game.chainVote||game.mountain?.phase==='vote');
 const joker=game?.musicGame==='blind'&&game.settings?.jokers&&roundWindow()==='open';
 return `<div class="row">${voting?'<button class="btn ghost" data-action="rehearsal-game-vote">Faire voter les figurants</button>':''}<button class="btn ghost" data-action="rehearsal-answer" data-value="mixed" ${canAnswer?'':'disabled'}>${buzzer?'Simuler un buzz':'Simuler juste, faux et absent'}</button>
 ${buzzer?'':`<button class="btn ghost" data-action="rehearsal-answer" data-value="tie" ${canAnswer?'':'disabled'}>Simuler une égalité</button>`}
 <button class="btn ghost" data-action="rehearsal-reconnect" ${rehearsalReconnecting?'disabled':''}>Reconnexion d’un figurant</button>
 ${joker?'<button class="btn ghost" data-action="rehearsal-joker">Jouer un joker de figurant</button>':''}</div>`;
}
function home(){
 const active=activeEvening||savedMusicGame('declic.localGame');
 const ready=eveningStatus==='ready'&&!changingEvening;
 const status=changingEvening?'updating':ready&&active?'active':eveningStatus;
 const statusText={
  updating:'Mise à jour de la soirée…',
  loading:'Récupération de la soirée…',
  error:'Impossible de vérifier la soirée active',
  active:'Soirée récupérable',
  ready:'Aucune soirée active'
 }[status];
 return `<div class="host-home">
  <header class="host-top">
   <div class="host-brand"><div><strong>RÉGIE</strong><small>LE GRAND SOIR</small></div></div>
   <div class="host-tools">
    <span class="host-status" data-status="${status}" role="status">${statusText}</span>
    ${status==='error'?'<button type="button" class="host-link" data-action="retry-evening">Réessayer</button>':''}
    <button type="button" class="host-tv" data-action="screen">${homeIcon('screen')} Écran TV</button>
    <button type="button" class="host-tv" data-action="cartoucheur-open">Cartoucheur</button>
   </div>
  </header>
  <main class="host-main">
   <section class="host-welcome" aria-labelledby="host-title">
    <img class="host-official-logo" src="${GRAND_SOIR_LOGO}" alt="${LOGO_ALT}" width="1671" height="941">
    <h1 id="host-title">Que la fête commence !</h1>
    <p>PC pour animer, TV pour regarder, téléphone pour jouer.</p>
   </section>
   <div class="host-actions">
    ${active?homeCard('resume-evening','play','Reprendre la soirée','Participants et scores conservés',{prominent:true,disabled:!ready}):''}
    ${homeCard('create-evening','plus',active?'Abandonner la soirée et en créer une nouvelle':'Créer une nouvelle soirée',active?'Confirmation nécessaire':'Choisir le premier jeu',{prominent:true,disabled:!ready})}
   </div>
   ${rehearsal.active?
   `<a class="btn ghost" href="${esc(rehearsalUrl(rehearsal.livePort))}">Retour à la vraie soirée</a>
    <section class="control" aria-label="Jouer en solo"><h2>Jouer en solo / tester les jeux</h2><p>Ouvrez votre écran joueur depuis la régie. Les résultats restent dans l’espace d’essai, séparé des soirées.</p><div class="row"><button class="btn primary" data-action="solo-start" data-value="bots" ${ready?'':'disabled'}>Jouer avec 3 adversaires virtuels · 8 jeux</button><button class="btn ghost" data-action="solo-start" data-value="alone" ${ready?'':'disabled'}>Jouer seul · 5 jeux</button><button class="btn primary" data-action="solo-start" data-value="humans" ${ready?'':'disabled'}>Répéter avec vos téléphones</button></div><p class="mini">Les figurants répondent et votent automatiquement. La régie reste disponible pour tester les commandes.</p></section>
    <section class="control" aria-label="Répétition avec figurants">
     <label for="rehearsal-players">Nombre de joueurs fictifs</label>
     <select id="rehearsal-players" ${ready?'':'disabled'}>${rehearsalSizes.map(count=>`<option value="${count}" ${count===rehearsalSize?'selected':''}>${count} joueurs</option>`).join('')}</select>
     <button class="btn primary" data-action="rehearsal-start" ${ready?'':'disabled'}>Répéter le Blind test</button>
     <button class="btn ghost" data-action="rehearsal-start" data-value="choose" ${ready?'':'disabled'}>Choisir un autre jeu à répéter</button>
     ${changingEvening?`<p role="status" data-rehearsal-progress>Connexion de ${rehearsalSize} figurants…</p>`:''}
    </section>`:
   rehearsal.port?`<div class="host-actions">${homeCard('solo-open','play','Jouer en solo / tester','Huit jeux avec adversaires virtuels · espace séparé')}</div>`:''}
   <div class="host-secondary">
    ${homeCard('music-hub','music','Déclic Music Studio','Bibliothèque, imports et analyses',{disabled:changingEvening})}
    ${homeCard('settings','gear','Paramètres et outils','Motion Studio et réglages',{disabled:changingEvening})}
   </div>
  </main>
  <footer class="host-join">
   <span>Vous êtes participant ? <a class="host-link" href="/join">Rejoindre une soirée ${homeIcon('arrow')}</a></span>
  </footer>
 </div>`;
}
function musicHubMarkup(){
 const spaces=[['library','Ma bibliothèque','Titres, artistes, albums, œuvres et fiches musicales.'],['playlists','Mes playlists','Parcourir les sélections et préparer celles des jeux.'],['live','Live & Concerts','Préparer les concerts et versions live.'],['discover','Ajouter des titres','Rechercher sur Deezer et compléter les fiches existantes.'],['review','À vérifier','Ouvrir les listes réelles de corrections et de ressources manquantes.'],['karaoke','Paroles & Karaoké','Préparer les paroles synchronisées de vos MP3.'],['games','Mes jeux','Consulter les huit jeux musicaux et leur préparation.'],['automation','Automatisation','Suivre les traitements, planifier et accéder aux outils avancés.']];
 const stats=[['references','Références actives','library'],['local','MP3 locaux','automation'],['verified','Extraits vérifiés auparavant','artwork'],['missingArtwork','Pochettes manquantes','review'],['years','Années à examiner','review'],['duplicates','Doublons à examiner','review']];
 return '<button class="btn ghost" data-action="music-hub-back">← Retour</button><span class="eyebrow">DÉCLIC PARTY · PRÉPARATION MUSICALE</span><h1>Music Studio</h1><p>Votre bibliothèque, vos playlists et les outils de préparation réunis au même endroit.</p><div class="music-dashboard-grid" data-music-dashboard role="group" aria-label="État réel de la bibliothèque">'+stats.map(([id,label,target])=>'<button type="button" class="music-dashboard-stat" data-action="music-section" data-value="'+target+'"><strong data-music-stat="'+id+'">—</strong><span>'+label+' · ouvrir</span></button>').join('')+'</div><div class="music-hub-grid">'+spaces.map(([id,title,detail])=>'<button type="button" class="music-hub-card" data-action="music-section" data-value="'+id+'"><strong>'+title+'</strong><span>'+detail+'</span><span aria-hidden="true">Ouvrir →</span></button>').join('')+'</div><p class="mini" data-music-hub-summary role="status">Lecture de l’inventaire réel…</p>';
}
function musicWorkspaceMarkup(workspace){
 const back='<button class="btn ghost" data-action="music-workspace-back">← Retour à Music Studio</button>';
 if(workspace==='games'){
  return back+'<span class="eyebrow">ESPACE DE PRÉPARATION</span><h1>Mes jeux</h1><p>Les jeux actifs de Déclic Party partagent la bibliothèque musicale. Aucun score de préparation n’est affiché : les liens précis entre chaque jeu, ses ressources et ses anomalies ne sont pas encore calculés par les données disponibles.</p><div class="music-game-grid">'+MUSIC_GAMES.map(([id,name,description])=>'<article class="music-game-card"><strong>'+esc(name)+'</strong><p>'+esc(description)+'</p><small>État détaillé des ressources : à établir depuis des critères réels.</small></article>').join('')+'</div><button class="btn primary" data-action="music-section" data-value="playlists">Parcourir les playlists</button>';
 }
 const tools=[['automation-assistant','Assistant musical automatique','File persistante, planification et rapports de vérification.'],['analysis','Analyse des MP3','Indexation, analyse et transfert de résultats depuis un ordinateur déporté.'],['import','Importer une playlist Deezer','Examiner puis confirmer l’import et la synchronisation d’une playlist.'],['artwork','Pochettes et extraits','Rechercher ou vérifier les ressources déjà prises en charge.'],['posters','Affiches des œuvres','Ouvrir l’outil existant de gestion des affiches.'],['classification','Classification musicale','Utiliser le transfert de classification existant.'],['selection','Sélection Deezer pour jouer','Préparer une sélection sans l’importer dans la bibliothèque.']];
 return back+'<span class="eyebrow">OUTILS TECHNIQUES</span><h1>Automatisation</h1><p>Les traitements existants sont regroupés ici pour garder les espaces musicaux simples.</p><div class="music-hub-grid">'+tools.map(([id,title,detail])=>'<button type="button" class="music-hub-card" data-action="music-section" data-value="'+id+'"><strong>'+title+'</strong><span>'+detail+'</span><span aria-hidden="true">Ouvrir →</span></button>').join('')+'</div>';
}
function settingsScreen(){
 return `<main class="library"><h1>Paramètres et outils</h1>
  <div class="host-secondary">
   <a class="btn ghost" href="/motion-studio/" target="_blank" rel="noopener">Motion Studio · Animations et décors ↗</a><a class="btn ghost" href="/tyrolien-3d.html" target="_blank" rel="noopener">Tyrolien · Essai 3D Three.js ↗</a>
  </div>
  <h2>Audio et animations</h2>
  <label class="field-label">Qualité graphique TV<select data-show-quality>${[['spectacular','Spectaculaire · GPU 1080p'],['standard','Standard · GPU 720p'],['light','Légère · Canvas 2D']].map(([id,name])=>`<option value="${id}" ${showQuality===id?'selected':''}>${name}</option>`).join('')}</select></label><p class="mini">Calcul graphique dans le navigateur de la TV, indépendant du serveur. Secours Canvas 2D automatique.</p>
  ${audioOutputButton()}${arrivalSoundButton()}<button class="btn ghost" data-action="sound" aria-pressed="${!desk.muted}">${desk.muted?'♪ Jingles coupés':'♫ Jingles actifs'}</button>
  <button class="btn ghost" data-action="cartoucheur-open">Cartoucheur</button>
 </main>`;
}
function automaticChoicesAvailable(){
 return config.mode==='phone'&&['qcm','text'].includes(config.input)&&
  config.settings.listening!=='progressive'&&
  MUSIC_GAMES.some(([id])=>id===config.musicGame);
}
let setupStep='game';
function ruleDemoMarkup(id){
 const steps=ruleDemoSteps(id);if(!steps.length)return '';
 return `<section class="rule-demo" data-rule-demo="${esc(id)}" aria-label="Exemple fictif, sans effet sur la partie"><span class="rule-demo-label">DÉMONSTRATION · EXEMPLE FICTIF</span><div class="rule-demo-steps">${steps.map(([title,detail,icon],i)=>`<article class="rule-demo-step" data-step="${i+1}"><span class="rule-demo-symbol" aria-hidden="true">${esc(icon)}</span><strong>${i+1}. ${esc(title)}</strong><small>${esc(detail)}</small></article>`).join('')}</div></section>`;
}
function setupGameRules(){
 const description=MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[2];
 return `<p>${esc(description)}</p><p>${esc(gameRuleSummary(config.musicGame))}</p><p><strong>Exemple :</strong> ${esc(gameExample(config.musicGame).replace(/^Exemple : /,''))}</p>${setupStartConditions()}`;
}

function setupScreen(){
 const invite=room&&auth?.type==='host'&&config.mode==='phone';
 const fixedMusic=fixedGameMusic();
 return `<main class="game-setup" id="multiplayer" data-step="${setupStep}">
 <ol class="desk-steps" aria-label="Préparation du jeu">
  ${[['game','Jeu'],['rules','Mode et règles'],['music','Playlist'],['cast','Participants']].map(([step,label])=>
   `<li ${step===setupStep?'aria-current="step"':''}><button type="button" class="setup-step-link" data-action="setup-step" data-value="${step}">${label}</button></li>`).join('')}
 </ol>
 <details class="qcard" id="setup-invitations" ${invitationsOpen?'open':''}><summary>Paramètres de la soirée${invite?' et invitations':''}</summary>
 <button class="btn ghost" data-action="toggle-show" aria-pressed="${showAnimations}">${showAnimations?'Animations actives':'Animations coupées'}</button>
 ${eveningSettings()}${generalSelectionSettings()}${invite?`<div class="divider"></div>${invitationMarkup()}<div class="row"><button class="btn ghost" data-action="copy-link">Copier le lien</button><button class="btn ghost" data-action="screen">Écran public</button></div><p class="mini">${game?.teams?.length||game?.tyrolien?.participants?.length||0} participant(s)</p>`:''}
 </details>
 ${setupStep==='game'?musicGames():''}
 ${setupStep==='rules'?`<section class="qcard show-rules"><h2 data-setup-heading tabindex="-1">Mode et règles · ${esc(MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[1]||'Blind test')}</h2>
 ${setupGameRules()}
 ${fixedMusic?musicGameSettings():''}
 ${config.musicGame==='blind'?`<p>${blindModeLabel(config.mode,config.input)}</p>${config.mode==='phone'?inputSettings():''}`:''}
 ${questionSetup()}
 ${participationSetup()}
 ${answerSetup()}
 ${config.musicGame==='blind'&&config.mode==='phone'&&config.input==='qcm'?'<p>Pour chercher le titre et l’artiste ensemble, choisissez les réponses écrites ou le buzzer.</p>':''}
 <fieldset class="setup-choices auto-choice"><legend>Qui mène la partie ?</legend>
 ${automaticChoicesAvailable()?`<label><input type="checkbox" data-setting="autoHost" ${config.settings.autoHost?'checked':''}> Mode automatique · je joue aussi</label><p class="help">Après le lancement, les manches s’enchaînent. Les réponses restent masquées sur l’écran animateur. Rejoins la soirée avec ton téléphone.</p>`:'<p class="help">Ce mode nécessite un jeu compatible sur téléphone, avec réponses écrites ou QCM.</p>'}
 </fieldset>
 ${config.musicGame==='tyrolien'?`<div class="two-fields"><label>Paliers<select data-config="mountainLevels">${[5,6,7,8,9].map(n=>`<option value="${n}" ${n===Math.max(5,Math.min(9,Number(config.mountainLevels)||6))?'selected':''}>${n} paliers</option>`).join('')}</select></label><label>Attaques<select data-config="mountainAttacks"><option value="on">Activées</option><option value="off" ${config.mountainAttacks==='off'?'selected':''}>Désactivées</option></select></label></div>`:''}
 <details class="settings-details" id="advanced-setup" ${advancedOpen?'open':''}><summary>Réglages avancés</summary>${setupAdvanced(fixedMusic)}</details>
 <button class="btn primary" data-action="setup-step" data-value="music">Choisir la musique →</button></section>`:''}
 ${setupStep==='music'?`<section class="setup-music">
 
 <h2 data-setup-heading tabindex="-1">On écoute quoi ?</h2>
 ${config.musicGame==='tyrolien'?choiceButtons('Source musicale','source',[['catalog','Playlists'],['demo','Découverte musicale']],config.source):''}
 ${config.musicGame==='tyrolien'&&config.source==='demo'?'<p>Mélodies de découverte de Déclic Party.</p>':playlistSetup()}
 <div class="row setup-launch-actions"><button class="btn primary" data-action="launch" ${busy?'disabled':''}>${busy?'Préparation du jeu…':'Démarrer le jeu →'}</button><button class="btn ghost" data-action="setup-step" data-value="cast">Vérifier les participants</button></div>${launchError?`<p role="alert">${esc(launchError)}</p>`:''}</section>`:''}
 ${setupStep==='cast'?`<section class="qcard setup-launch">
 <h2 data-setup-heading tabindex="-1">Participants</h2>
 <div class="row show-cast">${(config.mode==='phone'?game?.teams||[]:config.teams).map(team=>`<span>${avatarBadge(team)} ${esc(team.name)}</span>`).join('')||'<p>En attente des joueurs.</p>'}</div>
 ${config.mode==='phone'&&(sharedTeamsSelected()||config.musicGame==='tyrolien'||game?.teamPlan)?teamAdmin()+previousTeamGames():''}
 ${game?.phase==='finished'?`<button class="textbtn" data-action="ceremony">${ceremony?'Fermer le podium de la soirée':'Afficher le podium de la soirée'}</button>`:''}
 ${battlePreparationStatus()}${cinemaPreparationStatus()}${blindPreparationStatus()}${config.musicGame==='covers'?vinylPreparationStatus():catalogMessage?`<p role="status">${esc(catalogMessage)}</p>`:''}
 <p class="mini">${esc(MUSIC_GAMES.find(([id])=>id===config.musicGame)?.[1]||'Jeu à choisir')} · ${esc(selectedPlaylists.map(id=>playlistIndex().get(id)?.name||verifiedPlaylists[id]?.name).filter(Boolean).join(', ')||(fixedMusic?'Sélection du jeu':'Ambiances par défaut'))}</p>
 ${setupStartConditions()}
 ${launchError?`<p role="alert">${esc(launchError)}</p>`:''}
 <button class="btn primary full" data-action="launch" ${busy?'disabled':''}>${busy?'Vérification des extraits…':'Préparer le jeu'}</button>
 </section>`:''}${wheel?`<div class="setup-roulette-overlay">${rouletteMarkup()}</div>`:''}</main>`;
}
document.addEventListener('toggle',event=>{
 if(!event.target.isConnected)return;
 if(event.target.id==='advanced-setup')advancedOpen=event.target.open;
 if(event.target.id==='setup-invitations')invitationsOpen=event.target.open;
},true);
function generalSelectionSettings(){
 return `<div class="setup-options">
 <label class="checkboxline"><input type="checkbox" data-wheel-setting="explicit" ${explicitPreference?'checked':''}> Exclure les titres explicites</label>
 <label class="checkboxline"><input type="checkbox" data-wheel-filter="avoidSongs" ${wheelPrefs.avoidSongs?'checked':''}> Éviter les chansons déjà entendues</label>
 <label class="field-label">Durée du vote (secondes)<input type="number" min="5" max="60" value="${Number(wheelSettings.seconds)||15}" data-wheel-setting="seconds"></label>
 <label class="checkboxline"><input type="checkbox" data-wheel-setting="animation" ${wheelSettings.animation?'checked':''}> Animer les roulettes</label></div>`;
}
function selectionControls(kind){
 const players=config.mode==='usb'?config.teams:game?.roulettePlayers||[];
 return `<div class="selection-controls qcard">
 <div class="row">${selectionModes.map(([id,name])=>`<button class="btn ghost" data-action="selection-mode" data-kind="${kind}" data-value="${id}" aria-pressed="${preferredModes[kind]===id}">${name}</button>`).join('')}
 ${preferredModes[kind]!=='manual'?`<button class="btn primary" data-action="roulette-${kind}" data-value="${preferredModes[kind]}">Lancer le choix du jeu</button>`:''}</div>
 ${kind==='game'?`<details><summary>Choix du tirage ou du vote</summary>
 <p class="mini">Sans sélection, tous les jeux compatibles participent.</p><div class="setup-options">
 ${MUSIC_GAMES.filter(([id])=>availableGame(id)).map(([id,name])=>`<label class="checkboxline"><input type="checkbox" data-wheel-game="${id}" ${wheelGameSelection.includes(id)?'checked':''}> ${name}</label>`).join('')}</div></details>`:'<p class="mini">Coche les playlists pour limiter la sélection.</p>'}
 <details><summary>Préférences de ce choix</summary>
 <label class="field-label">Qui arrête la roue ?<select data-wheel-setting="player">
 <option value="">Un joueur au hasard</option><option value="host" ${wheelSettings.player==='host'?'selected':''}>L’animateur</option>
 ${players.map(({id,name})=>`<option value="${esc(id)}" ${wheelSettings.player===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>
 </details></div>`;
}
document.addEventListener('change',event=>{
 const field=event.target;
 const {wheelFilter,wheelGame,wheelSetting}=field.dataset;
 if(wheelFilter){wheelPrefs[wheelFilter]=field.checked;write('declic.wheelFilters',wheelPrefs);}
 if(wheelSetting==='explicit'){explicitPreference=field.checked;config.explicit=!explicitPreference;write('declic.excludeExplicit',explicitPreference);return;}
 if(wheelSetting){wheelSettings[wheelSetting]=field.type==='checkbox'?field.checked:field.value;write('declic.wheelPreferences',wheelSettings);}
 if(wheelGame){
  const index=wheelGameSelection.indexOf(wheelGame);
  if(field.checked&&index===-1)wheelGameSelection.push(wheelGame);
  if(!field.checked&&index>=0)wheelGameSelection.splice(index,1);
  write('declic.wheelGames',wheelGameSelection);
 }
});
function categoryPlaylists(){
 const entries=playlistIndex();
 if(playlistCategory==='favorites')return favoritePlaylists.map(id=>entries.get(id)).filter(Boolean);
 if(playlistCategory==='recent')return recentPlaylists.map(id=>entries.get(id)).filter(Boolean);
 return playlistGroups?.find(group=>group.id===playlistCategory)?.playlists||[];
}

function vinylPreparationStatus(){
 if(config.musicGame!=='covers')return '';
 const prepared=vinylPreparation?.key===vinylSelectionKey()?vinylPreparation.questions.length:0;
 return `<div class="vinyl-preparation"><p role="status">${prepared?`${prepared} extraits jouables · 4 pochettes vérifiées par manche`:busy?'Vérification des extraits et des pochettes…':esc(catalogMessage)||'Vérifiez les extraits et les pochettes de cette sélection.'}</p>
 <button class="btn ghost" data-action="vinyl-check" ${busy?'disabled':''}>Vérifier la sélection</button></div>`;
}
function blindPreparationStatus(){
 if(config.musicGame!=='blind')return '';
 const count=blindPreparation?.key===blindKey()?blindPreparation.questions.length:null;
 return `<div class="blind-preparation"><p role="status">${busy?'Vérification des extraits…':count===null?'Vérifiez les extraits de la sélection.':`${count} / ${config.count} extraits jouables`}</p><button class="btn ghost" data-action="blind-check" ${busy?'disabled':''}>Vérifier les extraits</button></div>`;
}
function cinemaPreparationStatus(){
 if(config.musicGame!=='soundtrack')return '';
 const count=cinemaPreparation?.key===cinemaKey()?cinemaPreparation.questions.length:null;
 return `<div class="cinema-preparation"><p role="status">${busy?'Vérification des œuvres…':count===null?esc(catalogMessage)||'Vérifiez les œuvres de la sélection.':`${count} / ${config.count} œuvres distinctes avec extrait vérifié`}</p><button class="btn ghost" data-action="cinema-check" ${busy?'disabled':''}>Vérifier les œuvres</button></div>`;
}
function battlePreparationStatus(){
 if(config.musicGame!=='coversQuiz')return '';
 const prepared=battlePreparation?.key===battleKey()?battlePreparation.questions.length:null;
 const shortage=prepared!==null&&prepared<config.count;
 return `<div class="battle-preparation"><p role="status">${busy?'Vérification des duos…':prepared!==null?`${prepared} / ${config.count} duos avec extrait vérifié`:esc(catalogMessage)||'Vérifiez les duos dans le sens choisi.'}</p><div class="row">
 <button class="btn ghost" data-action="battle-check" ${busy?'disabled':''}>Vérifier les duos</button>
 ${shortage&&!busy?`${prepared>0?`<button class="btn primary" data-action="battle-play-verified">Jouer avec ${prepared===1?'le duo vérifié':`les ${prepared} duos vérifiés`}</button>`:''}
 ${setupStep==='cast'?'<button class="btn ghost" data-action="setup-step" data-value="music">Ajouter des playlists</button>':''}`:''}</div></div>`;
}
function playlistSetup(){
 const mode=preferredModes.playlist;
 const emptySelection={
  manual:config.catalogFrom==='explorer'&&catalogPool.tracks.length
   ?'La sélection importée sera utilisée.' : 'Les ambiances par défaut seront utilisées.',
  automatic:'Le jukebox tire directement une playlist compatible parmi toute la bibliothèque.',
  participatory:'Le joueur désigné arrête le jukebox pour choisir une playlist compatible.',
  vote:'Les participants votent pour une catégorie, puis pour une playlist compatible.'
 }[mode];
 const entries=playlistIndex();
 const chosen=selectedPlaylists.map(id=>({id,name:id==='mix'?'Toutes les musiques':entries.get(id)?.name||verifiedPlaylists[id]?.name||id}));
 const categories=[...(playlistGroups||[]).filter(group=>config.musicGame!=='timeline'||group.id!=='decades'),{id:'favorites',name:'Favoris',icon:'★'},{id:'recent',name:'Récentes',icon:'◷'}];
 return `<div class="row playlist-modes">${selectionModes.map(([id,name])=>`<button class="btn ghost" data-action="selection-mode" data-kind="playlist" data-value="${id}" aria-pressed="${preferredModes.playlist===id}">${name}</button>`).join('')}
 ${preferredModes.playlist!=='manual'?`<button class="btn primary" data-action="roulette-playlist" data-value="${preferredModes.playlist}">Lancer le choix musical</button>`:''}
 ${!chosen.length&&['automatic','participatory'].includes(mode)?`<button class="btn ghost" data-action="roulette-playlist-category" data-value="${mode}">Tirer par catégorie</button>`:''}</div>
 <div class="playlist-selected"><div class="row playlist-selected-header"><strong>Playlists sélectionnées · ${chosen.length}</strong>
 ${chosen.length>1&&mode==='manual'?'<small>Les catégories différentes se croisent.</small>':''}
 ${chosen.length?'<button class="textbtn" data-action="playlist-clear">Tout retirer</button>':''}</div>
 <div class="row">${chosen.map(({id,name})=>`<button class="playlist-chip" data-action="playlist-toggle" data-value="${esc(id)}" aria-label="Retirer ${esc(name)}"><span>${esc(name)}</span><span aria-hidden="true">×</span></button>`).join('')||`<p class="mini">${emptySelection}</p>`}</div></div>
 <button class="btn primary" data-action="playlist-filters">Créer une playlist par filtres</button>
 <label class="field-label">Rechercher une playlist<input id="setup-playlist-search" type="search" value="${esc(playlistSearch)}"></label>
 <div class="playlist-tabs" aria-label="Catégories musicales">${categories.map(({id,name,icon})=>`<button class="btn ghost" data-action="playlist-category" data-value="${id}" aria-pressed="${id===playlistCategory&&!playlistSearch}"><span aria-hidden="true">${esc(icon)}</span><span>${esc(name)}</span></button>`).join('')}</div>
 <button class="textbtn" data-action="playlist-open" data-value="mix">Consulter toutes les musiques</button>
 ${vinylPreparationStatus()}${battlePreparationStatus()}${cinemaPreparationStatus()}${blindPreparationStatus()}${config.musicGame==='blind'&&catalogMessage?`<p role="status">${esc(catalogMessage)}</p>`:''}<div id="setup-playlist-results">${playlistResults()}</div>`;
}
function playlistTile(item){
 const pressed=selectedPlaylists.includes(item.id), favorite=favoritePlaylists.includes(item.id);
 const minimum=requiredPlaylistSize(config);
 const short=item.references<minimum;
 return `<div class="playlist-choice" data-cover-theme="${playlistShowTheme([item.id])}"><button class="theme-card playlist-tile ${pressed?'active':''}" data-action="playlist-toggle" data-value="${esc(item.id)}" aria-pressed="${pressed}">
 <span class="playlist-icon" aria-hidden="true">${esc(item.icon)}</span><strong>${esc(item.name)}</strong>
 <small>${item.references} titres au catalogue${short?` · ${minimum} requis pour le tirage`:''}</small></button>
 <button class="btn ghost playlist-add" data-action="playlist-open" data-value="${esc(item.id)}" aria-label="Consulter ${esc(item.name)}">Consulter</button>
 ${verifiedPlaylists[item.id]?.tracks.length?`<small>${verifiedPlaylists[item.id].tracks.length} extraits vérifiés</small>`:''}
 <button class="iconbtn playlist-star" data-action="playlist-favorite" data-value="${esc(item.id)}" aria-label="Favori · ${esc(item.name)}" aria-pressed="${favorite}">${favorite?'★':'☆'}</button></div>`;
}
function playlistResults(){
 if(!playlistGroups)return '<p>Chargement des playlists…</p>';
 if(!playlistGroups.length)return '<button class="btn ghost" data-action="playlist-reload">Réessayer de charger les playlists</button>';
 const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const words=normalize(playlistSearch).split(' ').filter(Boolean);
 const letter=item=>normalize(item.name).charAt(0).toUpperCase();
 const alphabetical=!words.length&&playlistCategory==='artists';
 const items=words.length?playlistGroups.flatMap(group=>group.playlists.filter(item=>
  words.every(word=>normalize([group.name,item.name,item.id].join(' ')).includes(word)))):categoryPlaylists();
 const letters=alphabetical?[...new Set(items.map(letter))].sort():[];
 const required=config.musicGame==='tyrolien'?1:requiredPlaylistSize(config);
 const browsingCatalogue=alphabetical||words.length>0;
 const matches=(alphabetical&&playlistLetter?items.filter(item=>letter(item)===playlistLetter):items)
  .filter(item=>config.musicGame!=='timeline'||!isChronologyPlaylist(item.id))
  .filter(item=>item.references==null||item.references>=required||browsingCatalogue&&item.references>0||selectedPlaylists.includes(item.id));
 if(alphabetical)matches.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 const size=36;
 const page=Math.min(playlistPage,Math.max(0,Math.ceil(matches.length/size)-1));
 return `${letters.length?`<div class="playlist-tabs" aria-label="Filtrer les artistes par initiale">${['',...letters].map(value=>`<button class="btn ghost" data-action="playlist-letter" data-value="${value}" aria-pressed="${value===playlistLetter}">${value||'Tous'}</button>`).join('')}</div>`:''}
 ${matches.length?`<div class="playlist-quick">${matches.slice(page*size,(page+1)*size).map(playlistTile).join('')}</div>`:'<p>Aucune playlist trouvée.</p>'}
 ${matches.length>size?`<div class="row"><button class="textbtn" data-action="playlist-page" data-value="-1" ${page===0?'disabled':''}>Précédent</button><span>${page+1} / ${Math.ceil(matches.length/size)}</span><button class="textbtn" data-action="playlist-page" data-value="1" ${(page+1)*size>=matches.length?'disabled':''}>Suivant</button></div>`:''}`;
}
document.addEventListener('input',event=>{
 if(event.target.id!=='setup-playlist-search')return;
 playlistSearch=event.target.value;
 playlistPage=0;
 $('#setup-playlist-results').innerHTML=playlistResults();
});
function questionSetup(){
 if(['bingo','tyrolien'].includes(config.musicGame))return config.musicGame==='bingo'?'<p>40 extraits · grille personnelle 4 × 4</p>':'';
 const timeline=config.musicGame==='timeline', key=timeline?'timelineCount':'count';
 const count=Number(config[key])||5;
 const max=timeline?SPECIAL_TRACKS.timeline.length-1:100;
 const custom=customQuestionCount||!quickQuestionCounts.includes(count);
 return `<h3>Combien de questions ?</h3><div class="question-picks">${quickQuestionCounts.filter(n=>n<=max).map(n=>`<button class="btn ghost" data-action="question-count" data-value="${n}" aria-pressed="${!custom&&n===count}">${n}</button>`).join('')}
 <button class="btn ghost" data-action="question-count" data-value="custom" aria-pressed="${custom}">Personnalisé</button></div>
 ${custom?`<label class="field-label">Nombre de questions<input type="number" min="5" max="${max}" value="${count}" data-config="${key}"></label>`:''}`;
}
function setupAdvanced(fixedMusic){
 const flexible=!config.musicGame||['blind','tyrolien'].includes(config.musicGame);
 return `${!fixedMusic?`<button class="textbtn" data-action="v2-catalog">Recherche et import musical</button>`:''}
 ${config.musicGame==='soundtrack'?`<label class="field-label">Propositions<select data-config="soundtrackChoices">${[2,3,4,5].map(n=>`<option value="${n}" ${n===Number(config.soundtrackChoices||4)?'selected':''}>${n}</option>`).join('')}</select></label>`:''}
 ${flexible&&config.mode==='phone'&&config.musicGame!=='blind'?inputSettings():''}${gameRules(flexible,fixedMusic)}`;
}
function supportsRandomTeams(){
 return config.mode==='phone'&&config.input!=='buzzer'&&['blind','covers','coversQuiz','soundtrack'].includes(config.musicGame);
}
function sharedTeamsSelected(){
 return config.musicGame==='tyrolien'?config.participation!=='individual':supportsRandomTeams()&&['team','random'].includes(config.participation);
}
function choiceButtons(label,key,choices,value){
 return `<fieldset class="setup-choices"><legend>${label}</legend><div class="row">${choices.map(([id,name])=>`<button class="btn ghost" data-action="setup-choice" data-key="${key}" data-value="${id}" aria-pressed="${String(value)===String(id)}">${name}</button>`).join('')}</div></fieldset>`;
}
function participationSetup(){
 if(config.musicGame==='tyrolien')return choiceButtons('Participants','participation',[['individual','Individuel · 2 à 6 joueurs'],['team','En équipes · 2 à 6 équipes']],config.participation==='individual'?'individual':'team');
 if(config.musicGame==='survival')return '<p>En individuel</p>';
 if(config.musicGame==='chain')return '<p>QCM sur téléphone · trois joueurs et quatre extraits minimum.</p>';
 if(config.musicGame==='bingo')return '<p>En individuel · une grille par téléphone</p>';
 if(config.mode==='usb')return '<p>En équipes · buzzers USB</p>';
 const supported=supportsRandomTeams();
 const choices=[['individual','Individuel'],['team','En équipes']];
 if(supported)choices.push(['shared-device','Un téléphone par équipe']);
 const selected=config.participation==='random'?'team':config.participation||'individual';
 return choiceButtons('Participants','participation',choices,selected)+
 (sharedTeamsSelected()?'<p class="mini">Un téléphone par joueur.</p>':selected==='team'||selected==='shared-device'?'<p class="mini">Un téléphone par équipe.</p>':'');
}
function answerSetup(){
 if(config.musicGame==='tyrolien'&&config.source==='demo')return '';
 const blind=!config.musicGame||['blind','tyrolien'].includes(config.musicGame);
 if(!blind&&!['bingo','survival'].includes(config.musicGame))return '';
 const options=[['title','Le titre'],['artist','L’artiste'],...(blind&&(config.musicGame!=='blind'||config.mode==='usb'||config.input!=='qcm')?[['both','Les deux']]:[])];
 return choiceButtons('Que faut-il retrouver ?','challenge',options,config.challenge);
}
function musicGameSettings(){
 if(config.musicGame==='timeline')return choiceButtons('Type de frise','timelineMode',[['collective','Collective'],['individual','Individuelle']],config.timelineMode||'collective');
 if(config.musicGame==='soundtrack')return choiceButtons('Extraits','soundtrackCategory',[['soundtrack','Films et séries'],['tvThemes','Génériques TV'],['allSoundtracks','Les deux']],config.soundtrackCategory||'soundtrack');
 if(config.musicGame==='coversQuiz')return choiceButtons('Version diffusée','coversDirection',[['cover','La reprise'],['original','L’original'],['mixed','Mélangé']],config.coversDirection||'cover');
 return '';
}

function eveningSettings(){return `<div class="segmented"><button data-action="mode" data-value="usb" class="${config.mode==='usb'?'active':''}">◉ Buzzers USB</button><button data-action="mode" data-value="phone" class="${config.mode==='phone'?'active':''}">▯ Téléphones</button></div><p class="help">${config.mode==='usb'?'Les équipes buzzent. Vous validez leurs réponses.':'Les participants rejoignent la soirée avec un code.'}</p>${config.mode==='phone'?'':`<span class="field-label">Les équipes · touches personnalisables</span>${config.teams.map((t,i)=>`<div class="teamrow"><span class="avatar" style="--team:${colors[i]}">${icons[i]}</span><input aria-label="Nom de l’équipe ${i+1}" data-team="${i}" value="${esc(t.name)}" maxlength="24"><input class="customkey" aria-label="Touche de l’équipe ${i+1}" data-key="${i}" value="${esc(t.key)}" maxlength="1"><button class="iconbtn" aria-label="Retirer l’équipe ${i+1}" data-action="remove-team" data-value="${i}" ${config.teams.length<=2?'disabled':''}>×</button></div>`).join('')}<button class="textbtn" data-action="add-team" ${config.teams.length>=10?'disabled':''}>＋ Ajouter une équipe</button>`}`;}
function inputSettings(){return `<label class="field-label" for="inputmode">Réponse sur téléphone</label><select id="inputmode">${config.musicGame==='tyrolien'?'':`<option value="buzzer" ${config.input==='buzzer'?'selected':''}>Buzzer · réponse orale</option>`}<option value="qcm" ${config.input==='qcm'?'selected':''}>QCM · 4 choix</option><option value="text" ${config.input==='text'?'selected':''}>Écrit · titre et artiste séparés</option></select>`;}
function gameRules(flexible,fixedMusic){return `${config.musicGame==='survival'?'<label class="field-label">Vies au départ<input type="number" min="1" max="5" data-setting="survivalLives" value="'+config.settings.survivalLives+'"></label>':''}${fixedMusic||['bingo','progressive','chain'].includes(config.musicGame)?'':`<label class="field-label">Écoute<select aria-label="Écoute" data-setting="listening"><option value="continuous" ${config.settings.listening!=='progressive'?'selected':''}>Extrait continu</option><option value="progressive" ${config.settings.listening==='progressive'?'selected':''}>Progressive · 1, 2, 5 puis 10 s</option></select></label><p class="mini">En progressif : 100 %, 80 %, 60 %, 40 % des points de réponse. Pas de bonus de rapidité. Seuls les défis audio utilisent ces paliers.</p>`}${['timeline','bingo'].includes(config.musicGame)?'':`<div class="two-fields"><label>Durée<select data-config="duration">${[10,15,20,30].map(n=>`<option value="${n}" ${config.duration===n?'selected':''}>${n} s</option>`).join('')}</select></label></div>`}<label class="field-label" for="difficulty">Sélection des titres</label><select id="difficulty" data-config="difficulty"><option value="easy" ${config.difficulty==='easy'?'selected':''}>Les plus populaires</option><option value="balanced" ${config.difficulty==='balanced'?'selected':''}>Un mélange équilibré</option><option value="hard" ${config.difficulty==='hard'?'selected':''}>Des titres moins connus</option></select><label class="field-label">Difficulté des extraits MP3 analysés<select data-config="excerptDifficulty">${[['auto','Suivre la difficulté des titres'],['easy','Facile (estimée)'],['balanced','Variée'],['hard','Difficile (estimée)']].map(([id,name])=>`<option value="${id}" ${(config.excerptDifficulty||'auto')===id?'selected':''}>${name}</option>`).join('')}</select></label><details class="settings-details"><summary>⚙ Points et déroulement</summary><label class="checkboxline"><input type="checkbox" data-setting="jokers" ${config.settings.jokers?'checked':''}> Activer les jokers de ce jeu</label><div class="two-fields"><label>Points titre<input type="number" min="1" max="1000" data-setting="titlePoints" value="${config.settings.titlePoints}"></label><label>Points artiste<input type="number" min="1" max="1000" data-setting="artistPoints" value="${config.settings.artistPoints}"></label></div><label class="checkboxline"><input type="checkbox" data-setting="speed" ${config.settings.speed?'checked':''}> Bonus de rapidité · jusqu’à 50 pts</label><label class="checkboxline"><input type="checkbox" data-setting="streak" ${config.settings.streak?'checked':''}> Bonus de série · jusqu’à 50 pts</label>${config.mode==='usb'||config.input==='buzzer'?`<label class="field-label">Après une mauvaise réponse<select data-setting="rebuzz">${[['round','Bloqué pour cette question'],['none','Rebuzz immédiat'],['3','Rebuzz après 3 secondes'],['5','Rebuzz après 5 secondes'],['10','Rebuzz après 10 secondes']].map(([id,name])=>`<option value="${id}" ${config.settings.rebuzz===id?'selected':''}>${name}</option>`).join('')}</select></label><label class="field-label">Reprise de la musique<select data-setting="resume"><option value="auto" ${config.settings.resume==='auto'?'selected':''}>Automatique après validation</option><option value="manual" ${config.settings.resume==='manual'?'selected':''}>Manuelle · je garde la main</option></select></label>`:''}<label class="checkboxline"><input type="checkbox" data-setting="autoNext" ${config.settings.autoNext?'checked':''}> Passer automatiquement à la question suivante</label>${config.settings.autoNext?`<label class="field-label">Délai avant la question suivante (secondes)<input type="number" min="3" max="60" data-setting="autoNextSeconds" value="${config.settings.autoNextSeconds}"></label>`:''}</details>`;}

const params=new URLSearchParams(location.search);
if(location.pathname==='/cartoucheur'){
 role='cartoucheur';view='cartoucheur';const handoff=new URLSearchParams(location.hash.slice(1));room=(handoff.get('room')||'').toUpperCase();cartoucheurToken=handoff.get('token')||'';cartoucheurLocal=handoff.get('local')==='1';
 if(!cartoucheurLocal&&!cartoucheurToken){try{const saved=JSON.parse(sessionStorage.getItem('declic.cartoucheur'));if(/^[A-Z2-9]{8}$/.test(saved?.room||'')&&/^[0-9a-f]{64}$/.test(saved?.token||'')){room=saved.room;cartoucheurToken=saved.token;}}catch{}}
 if(!cartoucheurLocal&&/^[A-Z2-9]{8}$/.test(room)&&/^[0-9a-f]{64}$/.test(cartoucheurToken)){
  auth={type:'cartoucheur',token:cartoucheurToken};
  if(handoff.has('token')){
   try{
    sessionStorage.setItem('declic.cartoucheur',JSON.stringify({room,token:cartoucheurToken}));
    history.replaceState(null,'',location.pathname+location.search);
   }catch{}
  }
  connect();
 }else if(cartoucheurLocal)cartoucheurLoadAssets();
}
else if(location.pathname==='/tv'){
 role='tv';view='tv';
 room=(params.get('code')||'').toUpperCase();
 if(/^[A-Z2-9]{8}$/.test(room)){auth={type:'tv'};connect();}
 else{room=null;channel.postMessage({type:'request'});}
 void discoverTVSession();
 setInterval(discoverTVSession,1800);
}
else if(location.pathname==='/join'){
 role='player';view='join';
 const code=(params.get('code')||'').toUpperCase();
 room=/^[A-Z2-9]{8}$/.test(code)?code:null;
 const saved=readPlayerSession(room);
 if(saved){view='phone';teamId=saved.id;auth={type:'join',token:saved.token};connect();}
}
function readPlayerSession(code){
 if(!code)return null;
 const key='declic.player.'+code;
 let saved=read(key,null);
 if(!saved){
  try{saved=JSON.parse(sessionStorage.getItem(key));}catch{}
 }
 return typeof saved?.id==='string'&&typeof saved?.token==='string'?saved:null;
}
function savePlayerSession(code,session){
 const key='declic.player.'+code;
 try{write(key,session);}catch{
  try{sessionStorage.setItem(key,JSON.stringify(session));}catch{}
 }
}
function clearPlayerSession(code){
 const key='declic.player.'+code;
 try{localStorage.removeItem(key);}catch{}
 try{sessionStorage.removeItem(key);}catch{}
}
render();
if(view==='home')void loadEvening();

document.addEventListener('submit',async event=>{
 const form=event.target;
 if(form.matches('[data-team-count],[data-team-move],[data-team-style]')){
  event.preventDefault();
  const data=new FormData(form);
  if(form.hasAttribute('data-team-count'))send({type:'teams-config',count:Number(data.get('count'))});
  else if(form.hasAttribute('data-team-move'))send({type:'teams-choose',player:data.get('player'),group:data.get('group')});
  else send({type:'teams-style',group:form.dataset.teamStyle,name:data.get('name'),color:data.get('color'),icon:data.get('icon')});
  return;
 }
 if(form.id!=='ty-start-form')return;
 event.preventDefault();
 const data=new FormData(form);
 try{
  await desk.unlock();
  send({type:'ty-start',levels:Number(data.get('levels')),seconds:Number(data.get('seconds')),bonuses:data.has('bonuses')});
 }catch(error){toast(error.message);}
});

fetch('/api/rehearsal',{cache:'no-store'}).then(response=>response.ok?response.json():{}).then(settings=>{
 rehearsal=settings;
 if(rehearsal.active){
  const banner=document.createElement('div');
  banner.className='rehearsal-banner';
  banner.textContent='RÉPÉTITION';
  document.body.prepend(banner);
 }
 if(view==='home')render();
}).catch(()=>{});

