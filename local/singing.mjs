import {randomBytes} from 'node:crypto';
import {networkInterfaces} from 'node:os';

const token=()=>randomBytes(16).toString('hex');
function invitation(url,key){
 const target=new URL('/join?chant='+key,url);
 if(['localhost','127.0.0.1','[::1]'].includes(target.hostname)){
  let interfaces;try{interfaces=networkInterfaces();}catch{return target.href;}
  const addresses=Object.values(interfaces).flat().filter(a=>!a.internal&&a.family==='IPv4');
  const lan=addresses.find(a=>/^192\.168\./.test(a.address))||addresses.find(a=>/^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address));
  if(lan)target.hostname=lan.address;
 }
 return target.href;
}

// One temporary stage per local server. No catalogue writes or game transitions.
export function createSinging(music,now=Date.now){
 let stage;
 return function command(data,owner,url,peer){
  const at=now();
  if(stage&&at-stage.seen>30000)stage=null;
  const {action,key,id}=data;
  if(owner&&action==='open'){
   if(stage&&stage.owner!==owner)throw Error('Une autre régie utilise déjà le karaoké.');
   const songs=music.karaokeList().filter(t=>t.available).map(({localId,title,artist,quality},id)=>({id,localId,title,artist,quality}));
   stage={owner,secret:token(),screen:token(),songs,seen:at,pending:[],peers:new Map(),serial:0};
   return {secret:stage.secret,screen:stage.screen,songs:songs.map(({localId,...rest})=>rest)};
  }
  const s=stage;
  if(!s||!key)throw Error('Karaoké fermé. Reviens au choix des jeux.');
  const song=Number.isInteger(id)&&s.songs[id];
  if(!owner){
   if(action==='tv'&&key===s.screen){
    const p=s.play;
    return {link:s.link,playing:p?.playing,time:p?.time,age:at-s.seen,serial:s.serial,
     track:p&&data.serial!==s.serial?{title:p.title,artist:p.artist,lines:p.lines,duration:p.duration}:undefined,active:!!p};
   }
   if(key!==s.guest)throw Error('Les propositions sont fermées.');
   if(action==='list')return {songs:s.songs.map(({id,title,artist})=>({id,title,artist}))};
   if(action!=='suggest'||!song)throw Error('Titre inconnu.');
   if(s.pending.length>=300||s.pending.some(t=>t.id===id))throw Error('File complète ou titre déjà proposé.');
   if((s.peers.get(peer)??0)>at)throw Error('Patiente quelques secondes avant une autre demande.');
   for(const [ip,until] of s.peers)if(until<=at)s.peers.delete(ip);
   s.peers.set(peer,at+5000);
   s.pending.push({id,name:String(data.name||'').trim().slice(0,28)||'Invité',ref:token()});
   return {ok:true};
  }
  if(key!==s.secret||owner!==s.owner)throw Error('Cette régie n’est plus active.');
  if(action==='close'){stage=null;return {ok:true};}
  if(action==='mode'){
   s.guest=data.on?token():null;
   s.link=s.guest?invitation(url,s.guest):null;
   if(!s.guest)s.pending=[];
  }else if(action==='resolve'){
   s.pending=s.pending.filter(t=>t.ref!==data.ref);
  }else if(action==='load'){
   if(!song)throw Error('Titre introuvable.');
   const t=music.karaoke.info(song.localId,{media:true,lyrics:true});
   if(!t.available)throw Error('Ce karaoké n’est plus disponible.');
   const track={title:song.title,artist:song.artist,lines:t.lines,duration:t.duration};
   if(!data.preview){s.play={...track,time:-3,playing:false};s.serial++;}
   return {...track,url:t.url,serial:s.serial};
  }else if(action==='sync'){
   if(s.play&&data.serial===s.serial&&Number.isFinite(data.time)){
    s.play.time=Math.min(1800,Math.max(-3,data.time));
    s.play.playing=data.playing===true;
   }
  }else if(action==='stop'){s.play=null;s.serial++;}
  else throw Error('Commande inconnue.');
  s.seen=at;
  return {pending:s.pending,link:s.link};
 };
}
