import {joinScreen,readPlayerSession} from './player-entry-views.js';

export function startPlayerEntry(root,{load=()=>import('./app.js'),url=location.href,reload=()=>location.reload()}={}){
 const code=new URL(url).searchParams.get('code')?.toUpperCase()||'';
 const room=/^[A-Z2-9]{8}$/.test(code)?code:null;
 // Reconnect immediately: never wait for an interaction from an existing player.
 if(readPlayerSession(room))return load();
 root.dataset.showRole='player';
 root.dataset.showScene='plateau';
 root.dataset.showTheme='general';
 root.dataset.showPhase='lobby';
 root.classList.add('party-interface');
 root.dataset.joinEntry='ready';
 root.innerHTML=joinScreen(room);
 const form=root.querySelector('#join-form');
 const button=form.querySelector('button[type="submit"]');
 const message=form.querySelector('#join-message');
 let pending,ready=false,failed=false,submitted=false;
 const events=['focusin','pointerdown','input','keydown'];
 function cleanup(){
  for(const event of events)root.removeEventListener(event,onIntent);
  root.removeEventListener('submit',onSubmit,true);
 }
 function warm(){
  if(!pending){
   pending=Promise.resolve().then(load).then(()=>{
    ready=true;cleanup();
    if(submitted&&form.isConnected){
     button.disabled=false;message.textContent='';
     if(typeof form.requestSubmit==='function')form.requestSubmit();
     else form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    }
   }).catch(error=>{
    failed=true;
    console.error('Déclic Party : chargement du jeu impossible',error);
    if(form.isConnected){
     button.disabled=false;
     button.textContent='Réessayer';
     message.textContent='Chargement impossible. Vérifiez le Wi-Fi puis réessayez.';
    }
   });
  }
  return pending;
 }
 function onIntent(){void warm();}
 function onSubmit(event){
  if(ready||event.target!==form)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(failed){reload();return;}
  if(submitted)return;
  submitted=true;
  button.disabled=true;
  message.textContent='Connexion…';
  void warm();
 }
 for(const event of events)root.addEventListener(event,onIntent,{passive:true});
 root.addEventListener('submit',onSubmit,true);
 return undefined;
}
