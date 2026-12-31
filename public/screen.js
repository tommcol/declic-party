const width = 1920;
const height = 1080;
const url = new URL(location.href);
const television = url.pathname === '/tv';
const cartoucheur = url.pathname === '/cartoucheur';
const scene = television && window !== window.top && url.searchParams.has('canvas');
const app = document.querySelector('#app');

if (television && !scene) {
  document.documentElement.classList.add('tv-display');
  app.replaceChildren();
  const frame = document.createElement('iframe');
  frame.title = 'Écran public de Déclic Party';
  url.searchParams.set('canvas', '1');
  frame.src = url.href;
  app.append(frame);
  let idleObserver;
  const syncWaiting=()=>{
    const waiting=frame.contentDocument?.querySelector('#app')?.hasAttribute('data-grand-soir-waiting');
    for(const button of app.querySelectorAll('.tv-display-fullscreen,.tv-display-audio'))
      button.toggleAttribute('data-waiting-control',Boolean(waiting));
  };
  frame.addEventListener('load',()=>{
    idleObserver?.disconnect();
    const root=frame.contentDocument?.querySelector('#app');
    if(root){idleObserver=new MutationObserver(syncWaiting);idleObserver.observe(root,{attributes:true,attributeFilter:['data-grand-soir-waiting']});}
    syncWaiting();
  });
  const toggleFullscreen=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen?.();}
    catch{/* fullscreen still available via browser F11 */}
  };
  frame.addEventListener('load',()=>frame.contentDocument?.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()==='f'&&!event.repeat&&!event.altKey&&!event.ctrlKey&&!event.metaKey){event.preventDefault();void toggleFullscreen();}
  }));
  window.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()==='f'&&!event.repeat&&!event.altKey&&!event.ctrlKey&&!event.metaKey){event.preventDefault();void toggleFullscreen();}
  });

  if (!url.searchParams.has('monitor') && document.documentElement.requestFullscreen) {
    const button = document.createElement('button');
    button.className = 'btn tv-display-fullscreen';
    button.type = 'button';
    button.setAttribute('data-waiting-control','');
    button.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        button.textContent = 'Plein écran indisponible';
      }
    });
    const labelFullscreen = () => {
      button.hidden=Boolean(document.fullscreenElement);
      if(document.fullscreenElement)frame.focus();
      button.textContent='⛶ Plein écran';
    };
    document.addEventListener('fullscreenchange', labelFullscreen);
    labelFullscreen();
    app.append(button);
  }

  if(!url.searchParams.has('monitor')&&!url.searchParams.has('chant')){
    const sound=document.createElement('button');
    sound.type='button';
    sound.setAttribute('data-waiting-control','');
    sound.className='btn tv-display-audio';
    sound.disabled=true;
    sound.textContent='Son TV · chargement';
    const target=()=>frame.contentDocument?.querySelector('[data-action="tv-audio"]');
    const sync=()=>{
      const control=target();
      const enabled=control?.getAttribute('aria-pressed')==='true';
      sound.disabled=!control;
      sound.setAttribute('aria-pressed',String(enabled));
      sound.textContent=enabled?'Son TV activé · désactiver':'Activer et tester le son TV';
    };
    let observer;
    frame.addEventListener('load',()=>{
      observer?.disconnect();
      const root=frame.contentDocument?.querySelector('#app');
      if(root){observer=new MutationObserver(sync);observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});}
      sync();
    });
    sound.addEventListener('click',()=>{target()?.click();});
    app.append(sound);
    sync();
  }
  window.addEventListener('keydown',event=>{if(event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;const key=event.key.toLowerCase();if(key==='s'||key==='q'){const target=frame.contentDocument?.querySelector(key==='s'?'[data-action="tv-audio"]':'[data-action="tv-quality"]');if(target){event.preventDefault();target.click();}}});
  const fitFrame = () => {
    const scale = Math.min(app.clientWidth / width, app.clientHeight / height);
    frame.style.setProperty('--tv-scale', String(scale));
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fitFrame).observe(app);
  else window.addEventListener('resize', fitFrame);
  fitFrame();
} else {
  if (cartoucheur) {
    document.documentElement.classList.add('cartoucheur-screen');
    const fitCartoucheur = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const canvasWidth = portrait ? 430 : 1920;
      const canvasHeight = portrait ? 932 : 1080;
      const scale = Math.min(window.innerWidth / canvasWidth, window.innerHeight / canvasHeight);
      app.style.setProperty('--cart-canvas-width', canvasWidth + 'px');
      app.style.setProperty('--cart-canvas-height', canvasHeight + 'px');
      app.style.setProperty('--cart-scale', String(scale));
      document.documentElement.classList.toggle('cartoucheur-portrait', portrait);
    };
    fitCartoucheur();
    window.addEventListener('resize', fitCartoucheur);
    window.addEventListener('orientationchange', fitCartoucheur);
  }
  if (scene) {
    document.documentElement.classList.add('tv-canvas');
    // Fit unusually tall content inside the native canvas without changing its layout.
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
      const scale = Math.min(1, height / (app.offsetHeight || height));
      app.style.setProperty('--scene-fit', scale < 1 ? 'scale(' + scale + ')' : 'none');
    }).observe(app);
  }
  try{
    if((scene||url.pathname==='/join')&&url.searchParams.has('chant')){
      const {startSinging}=await import('./singing.js');
      await startSinging(app,url.searchParams.get('chant'),scene);
    }else if(url.pathname==='/join'){const {startPlayerEntry}=await import('./player-entry.js');await startPlayerEntry(app);}
    else await import('./app.js');
  }
  catch(error){
    console.error('Déclic Party : chargement impossible',error);
    const notice=document.createElement('main');notice.className='phone-shell';
    const title=document.createElement('h1');title.textContent='Déclic Party';
    const message=document.createElement('p');message.setAttribute('role','alert');message.textContent='Chargement impossible. Vérifiez le Wi-Fi et actualisez la page.';
    const retry=document.createElement('button');retry.className='btn primary';retry.textContent='Réessayer';retry.onclick=()=>location.reload();
    notice.append(title,message,retry);app.replaceChildren(notice);
  }
  if(scene)window.addEventListener('keydown',event=>{if(event.ctrlKey||event.metaKey||event.altKey||event.repeat||event.target?.matches?.('input,textarea,select'))return;const key=event.key.toLowerCase();if(key==='s'||key==='q'){const target=document.querySelector(key==='s'?'[data-action="tv-audio"]':'[data-action="tv-quality"]');if(target){event.preventDefault();target.click();}}});
}
