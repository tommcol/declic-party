import {catalogue,escapeText,label,invite,frame} from './singing.js';

export function openSinging(request,back){
 if(document.querySelector('.singing-host'))return;
 const root=document.createElement('dialog');
 root.className='singing-host';
 root.setAttribute('aria-label','Karaoké Grand Soir');
 root.innerHTML=`<header><button data-back>← Jeux</button><h2>Karaoké</h2>
 <button data-mode aria-pressed="false">Mode libre</button><button data-tv disabled>Écran TV ↗</button></header>
 <p role="status">Ouverture de Music Studio…</p>
 <div class="sing-columns"><section><h3>Music Studio <small data-count></small></h3><div data-library></div></section>
 <section><div data-preview></div><b data-title></b><audio controls preload="auto" hidden></audio>
 <div class="sing-actions"><button data-restart disabled>Recommencer</button><button data-stop disabled>Arrêter</button><button data-next disabled>Suivant ▶</button></div>
 <div class="sing-qr"></div><div data-pending></div><h3>File d’attente</h3><div data-queue></div></section></div>`;
 document.body.append(root);root.showModal();
 const q=s=>root.querySelector(s),audio=q('audio'),notice=m=>{q('[role=status]').textContent=m;};
 const queue=[];
 let session,track,preview=false,countdown=0,serial,busy=false,closed=false,pending=[],link,syncing=false;
 const send=(action,data={})=>request('/api/singing/host','POST',{action,key:session?.secret,...data});
 const position=()=>countdown?Math.min(0,(performance.now()-countdown)/1000):audio.currentTime;
 const running=()=>!!countdown||!audio.paused&&audio.readyState>=3;
 const song=id=>session.songs[id];
 function draw(){
  q('[data-next]').disabled=!queue.length;
  q('[data-stop]').disabled=q('[data-restart]').disabled=!track;
  q('[data-queue]').innerHTML=queue.map(({id,name},i)=>`<div class="sing-row" data-index="${i}">${label(song(id))}${escapeText(name)}
  ${i?'<button data-up aria-label="Monter">↑</button>':''}<button data-remove aria-label="Retirer">×</button></div>`).join('')||'Ajoutez un titre avec +.';
 }
 function refresh(state){
  if(closed)return;
  if(link!==state.link){
   link=state.link;void invite(q('.sing-qr'),link);
   q('[data-mode]').textContent=link?'Participatif ✓':'Mode libre';
   q('[data-mode]').setAttribute('aria-pressed',String(!!link));
  }
  if(JSON.stringify(pending)===JSON.stringify(state.pending))return;
  pending=state.pending;
  q('[data-pending]').innerHTML=pending.length?'<h3>Propositions</h3>'+pending.map(({id,name,ref})=>
   `<div class="sing-row" data-ref="${ref}">${label(song(id))}${escapeText(name)}<button data-yes>Accepter</button><button data-no>Refuser</button></div>`).join(''):'';
 }
 async function sync(){
  if(!session||closed||busy||syncing)return;
  syncing=true;
  try{
   const state=await send('sync',{serial,time:position(),playing:running()});
   if(!busy)refresh(state);
  }catch(error){notice(error.message);if(error.status===400)audio.pause();}
  finally{syncing=false;}
 }
 function reset(){
  track=null;countdown=0;serial=undefined;audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=true;
  q('[data-title]').textContent='';q('[data-preview]').replaceChildren();draw();
 }
 async function stop(){
  const live=track&&!preview;reset();
  if(live)await send('stop');
 }
 function start(){
  audio.pause();audio.currentTime=0;
  countdown=performance.now()+3000;audio.hidden=true;
 }
 async function load(id,test=false,name=''){
  await stop();
  const t=await send('load',{id,preview:test});
  if(closed)return;
  track=t;preview=test;serial=test?undefined:t.serial;
  q('[data-title]').textContent=(test?'Essai privé · ':'En scène · ')+t.title+(name?' · '+name:'');
  audio.src=t.url;start();draw();
  notice(test?'Prévisualisation privée, invisible sur la TV.':'Le son sort sur l’appareil de la régie.');
 }
 async function next(){
  const item=queue[0];
  if(!item)return stop();
  await load(item.id,false,item.name);queue.shift();draw();
 }
 async function run(task){
  if(busy||closed)return;
  busy=true;
  try{await task();}catch(error){notice(error.message);}
  finally{busy=false;void sync();}
 }
 const timer=setInterval(()=>{
  if(!track)return;
  if(countdown&&performance.now()>=countdown){
   countdown=0;audio.hidden=false;
   audio.play().catch(()=>{if(track&&!audio.error)notice('Appuyez sur ▶ dans le lecteur pour autoriser le son.');});
  }
  frame(q('[data-preview]'),track,position(),running());
 },60);
 const heartbeat=setInterval(sync,700);
 audio.onended=()=>run(preview?stop:next);
 audio.onerror=()=>{if(track){notice('Lecture impossible. Vérifiez le MP3 dans Music Studio.');void run(stop);}};
 for(const event of ['playing','pause','seeked','waiting'])audio.addEventListener(event,sync);
 function close(){
  if(closed)return;
  closed=true;clearInterval(timer);clearInterval(heartbeat);audio.pause();audio.removeAttribute('src');audio.load();
  if(session)void send('close').catch(()=>{});
  window.removeEventListener('pagehide',close);root.remove();back();
 }
 root.onclose=close;window.addEventListener('pagehide',close);
 root.onkeydown=e=>e.stopPropagation();
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.hasAttribute('data-back'))return root.close();
  if(!session)return;
  if(b.hasAttribute('data-tv'))return window.open('/tv?chant='+session.screen,'declic-singing');
  const row=b.closest('.sing-row'),id=Number(row?.dataset.id),i=Number(row?.dataset.index),a=b.dataset;
  void run(async()=>{
   if('mode'in a){
    refresh(await send('mode',{on:!link}));
    notice(link&&['127.0.0.1','localhost','[::1]'].includes(new URL(link).hostname)?'Pour les téléphones, ouvrez la régie avec l’adresse Wi-Fi du PC.':link?'Les invités peuvent scanner le QR code sur le même Wi-Fi.':'Mode libre · propositions fermées.');
   }else if('add'in a){queue.push({id});draw();notice(song(id).title+' ajouté à la file.');}
   else if('play'in a||'test'in a)await load(id,'test'in a);
   else if('restart'in a)start();
   else if('stop'in a)await stop();
   else if('next'in a)await next();
   else if('remove'in a){queue.splice(i,1);draw();}
   else if('up'in a){queue.splice(i-1,0,queue.splice(i,1)[0]);draw();}
   else if('yes'in a||'no'in a){
    const t=pending.find(t=>t.ref===row.dataset.ref);if(!t)return;
    const state=await send('resolve',{ref:t.ref});
    if('yes'in a)queue.push(t);
    refresh(state);draw();
   }
  });
 };
 void run(async()=>{
  session=await send('open');
  if(closed){await send('close');return;}
  draw();q('[data-tv]').disabled=false;
  q('[data-count]').textContent='· '+session.songs.length+' titre(s)';
  if(!session.songs.length){
   notice('Aucun karaoké prêt. Associez un MP3 complet et validez les paroles synchronisées dans Music Studio.');
   q('[data-library]').innerHTML='<button data-action="karaoke-studio">Ouvrir Music Studio</button>';
   q('[data-library] button').onclick=()=>root.close();return;
  }
  notice('Essai pour tester en privé · Cliquez sur Mode libre pour ouvrir les propositions.');
  catalogue(q('[data-library]'),session.songs,()=>'<button data-test>Essai</button><button data-add aria-label="Ajouter à la file">+</button><button data-play>Chanter</button>');
 });
}
