// Independent from the music and game UI. Mount only in the host settings screen.
let state={};
let panel;
let busy=false;
function render(){
 if(!panel?.isConnected)return;
 panel.replaceChildren();
 const h=document.createElement('h2');h.textContent='Version et mises à jour';panel.append(h);
 const detail=document.createElement('p');detail.className='mini';detail.setAttribute('role','status');
 detail.textContent=state.message||'Vérifier la version de Déclic Party installée sur ce serveur.';panel.append(detail);
 if(state.version){
  const version=document.createElement('p');version.textContent='Version '+state.version+' · '+state.current.slice(0,8)+' · show-experience';panel.append(version);
 }
 function button(label,fn,disabled=false){
  const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=label;b.disabled=disabled;b.onclick=fn;panel.append(b);
 }
 button('Rechercher les mises à jour',check,busy);
 if(state.available&&state.supervised&&state.eligible&&!state.blocked)button('Installer la mise à jour',install,busy);
 if(state.available&&!state.supervised){
  const p=document.createElement('p');p.className='mini';p.textContent='Le serveur doit être lancé avec le nouveau lanceur de maintenance. Consultez le guide d’installation.';panel.append(p);
 }
}
async function request(path,headers={}){
 const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:'{}'});
 const result=await response.json().catch(()=>({error:'Maintenance indisponible sur ce serveur.'}));
 if(!response.ok)throw Error(result.error||'Maintenance indisponible.');
 return result;
}
async function check(){
 busy=true;state={message:'Vérification en cours…'};render();
 try{
  state=await request('/api/system/update/check');
  state.message=state.reason||(!state.available?'Déclic Party est à jour.':state.blocked?'Nouvelle révision disponible. Fermez les soirées et attendez la fin des traitements.':'Nouvelle révision disponible : '+state.latest.slice(0,8)+'.');
 }catch(error){state={message:error.message};}
 finally{busy=false;render();}
}
async function install(){
 if(!confirm('Déclic Party va sauvegarder ses données et redémarrer. Installer maintenant ?'))return;
 const code=state.codeRequired?prompt('Code de maintenance distante (affiché dans les journaux du serveur) :'):null;
 if(state.codeRequired&&!code)return;
 busy=true;state.message='Demande de mise à jour…';render();
 try{
  await request('/api/system/update',{'X-Declic-Update-Sha':state.latest,...(code?{'X-Declic-Maintenance-Code':code}:{})});
  state.message='Mise à jour demandée. Attendez la relance du serveur, puis actualisez cette page et vérifiez la version.';
  state.available=false;
 }catch(error){state.message=error.message;}
 finally{busy=false;render();}
}
function mount(){
 const screen=document.querySelector('#app main.library');
 const heading=screen?.querySelector(':scope > h1');
 if(heading?.textContent!=='Paramètres et outils')return;
 if(panel?.isConnected)return;
 panel=document.createElement('section');panel.className='qcard';panel.id='system-update';screen.append(panel);render();
}
const app=document.querySelector('#app');
if(app){new MutationObserver(mount).observe(app,{childList:true,subtree:true});mount();}
