import {karaokeTVMarkup,updateKaraokeTV} from './karaoke-ui.js';

if(!document.querySelector('link[data-singing]')){
 const css=document.createElement('link');
 css.rel='stylesheet';css.dataset.singing='';css.href='/singing.css'+new URL(import.meta.url).search;
 document.head.append(css);
}
export const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export const label=t=>'<span><b>'+escapeText(t.title)+'</b><small>'+escapeText(t.artist)+'</small></span>';
export function catalogue(root,songs,controls){
 const entries=songs.map(t=>({...t,search:fold(t.title+' '+t.artist)}));
 root.innerHTML='<input type="search" placeholder="Titre ou artiste" aria-label="Titre ou artiste"><section></section>';
 const input=root.firstChild,list=root.lastChild;
 let limit=40;
 function refresh(){
  const terms=fold(input.value.trim()).split(/\s+/);
  const hits=entries.filter(t=>terms.every(w=>t.search.includes(w)));
  list.innerHTML=hits.slice(0,limit).map(t=>'<div class="sing-row" data-id="'+t.id+'">'+label(t)+controls(t)+'</div>').join('')+
   (hits.length>limit?'<button data-more>Voir la suite</button>':hits.length?'':'<p>Aucun titre trouvé.</p>');
  const more=list.querySelector('[data-more]');
  if(more)more.onclick=()=>{limit+=40;refresh();};
 }
 input.oninput=()=>{limit=40;refresh();};refresh();
}
export async function invite(root,link){
 root.replaceChildren();
 if(!link)return;
 const {default:qrcode}=await import('./qrcode.js');
 const qr=qrcode(0,'M');qr.addData(link);qr.make();
 root.innerHTML=qr.createSvgTag(4,16,'Proposer une chanson')+'<span>Scannez pour proposer un titre</span>';
}
export function frame(root,track,time,playing){
 if(!root.firstChild)root.innerHTML=karaokeTVMarkup();
 root.querySelector('header strong').textContent=track.title;
 root.querySelector('header span').textContent=track.artist;
 updateKaraokeTV(root,{lines:track.lines,position:time,startAt:0,endAt:1000*track.duration},0);
 const start=track.lines[0]?.start||0;
 if(time<0||time<start&&start-time<=3){
  const current=root.querySelector('[data-karaoke-current]');
  current.classList.remove('line-highlight');
  current.textContent=time<0?Math.ceil(-time):'Dans '+Math.ceil(start-time)+' s';
 }
 root.querySelector('[data-karaoke-clock]').textContent=playing?' · '+Math.ceil(Math.max(0,track.duration-time))+' s':' · Pause';
}
export async function startSinging(root,key,tv){
 async function request(action,data={}){
  const response=await fetch('/api/singing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,action,...data}),signal:AbortSignal.timeout(5000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Karaoké indisponible.');
  return result;
 }
 if(tv){
  root.innerHTML='<div class="sing-stage"><div class="sing-live"></div><aside class="sing-qr"></aside></div>';
  const live=root.querySelector('.sing-live'),qr=root.querySelector('aside');
  let serial,track,time=0,stamp,playing,link;
  async function poll(){
   try{
    const before=performance.now(),s=await request('tv',{serial});
    stamp=performance.now();
    if(link!==s.link){link=s.link;await invite(qr,link);}
    if(serial!==s.serial||!live.firstChild){
     serial=s.serial;live.replaceChildren();track=s.track;
     if(!s.active)live.innerHTML='<div class="sing-wait">LE GRAND SOIR<strong>Karaoké</strong>À vous la scène</div>';
    }
    playing=s.playing;time=s.time+(playing?(s.age+(stamp-before)/2)/1000:0);
   }catch(error){serial=undefined;track=null;live.textContent=error.message;qr.replaceChildren();link=null;}
   setTimeout(poll,track?450:1200);
  }
  setInterval(()=>{if(track)frame(live,track,time+(playing?Math.min(1.5,(performance.now()-stamp)/1000):0),playing);},50);
  return poll();
 }
 root.innerHTML='<main class="sing-phone"><small>LE GRAND SOIR</small><h1>Karaoké</h1><p>Propose un titre à l’animateur.</p><input maxlength="28" placeholder="Ton pseudo" aria-label="Ton pseudo"><p role="status"></p><div></div></main>';
 const notice=root.querySelector('[role=status]');
 try{
  const {songs}=await request('list');
  catalogue(root.querySelector('main>div'),songs,()=>'<button data-send>Proposer</button>');
  root.onclick=async e=>{
   const b=e.target.closest('[data-send]');if(!b||b.disabled)return;
   b.disabled=true;
   try{
    const id=Number(b.parentElement.dataset.id);
    await request('suggest',{id,name:root.querySelector('input').value});
    notice.textContent=songs[id].title+' · Demande envoyée';b.textContent='Envoyé ✓';
   }catch(error){notice.textContent=error.message;b.disabled=false;}
  };
 }catch(error){notice.textContent=error.message;}
}
