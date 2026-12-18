import {posterTitle,setWorkPosters} from './work-posters.js';
export function openWorkPosters(root,request,{backToHub=false}={}){
 root.innerHTML='<section class="music-library">'+(backToHub?'<button class="btn ghost" data-action="music-tool-back">← Music Studio</button>':'<button class="btn ghost" data-action="settings">← Paramètres et outils</button>')+'<h1>Affiches cinéma & télévision</h1><p>Une référence d’affiche par œuvre. Les affiches sont visibles uniquement après la réponse. Les recherches suivantes reprennent les œuvres manquantes sans effacer les résultats conservés.</p><p>Recherche sans clé : TVmaze et Wikimedia Commons. Pour compléter les films récents, une clé TMDB gratuite pour un usage non commercial est facultative.</p><label>Clé API ou jeton de lecture TMDB (facultatif)<input type="password" data-poster-token autocomplete="off"></label><p class="mini">La clé n’est pas enregistrée. <a href="https://developer.themoviedb.org/docs/faq" target="_blank" rel="noopener">Conditions et accès TMDB</a>.</p><div class="row"><button class="btn primary" data-poster-run>Récupérer toutes les affiches</button><button class="btn ghost" data-poster-stop disabled>Mettre en pause</button><button class="btn ghost" data-poster-export disabled>Exporter le rapport</button></div><p data-poster-status role="status">Inventaire…</p><progress data-poster-progress max="1" value="0" style="width:100%"></progress><label><input type="checkbox" data-poster-missing> Afficher uniquement les œuvres sans affiche</label><div data-poster-list class="work-poster-list"></div><p class="mini">Données de TVmaze (CC BY-SA) : <a href="https://www.tvmaze.com/api" target="_blank" rel="noopener">source</a>. Les visuels Wikimedia conservent leurs crédits. This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>';
 const el=s=>root.querySelector(s);let report=null,running=false,stop=false;
 function draw(){
  if(!root.isConnected||!report)return;
  const {works,posters,attempts}=report;
  const count=works.filter(w=>posters[w.key]).length;
  el('[data-poster-status]').textContent=count+' / '+works.length+' œuvres illustrées · '+(works.length-count)+' à compléter';
  el('[data-poster-export]').disabled=false;
  el('[data-poster-run]').disabled=running;el('[data-poster-stop]').disabled=!running;
  const list=el('[data-poster-list]');list.replaceChildren();
  for(const w of works){
   const poster=posters[w.key];if(poster&&el('[data-poster-missing]').checked)continue;
   const article=document.createElement('article');
   if(poster){const img=document.createElement('img');img.src=poster.url;img.alt='Visuel de '+posterTitle(w.title);img.loading='lazy';img.onerror=()=>{img.hidden=true;const warning=document.createElement('small');warning.textContent='Image inaccessible — référence conservée';article.prepend(warning);};article.append(img);}
   const h=document.createElement('strong');h.textContent=posterTitle(w.title);article.append(h);
   const p=document.createElement('small');p.textContent=poster?poster.source:attempts[w.key]?.message||'À rechercher';article.append(p);
   if(poster?.reference){const a=document.createElement('a');a.textContent='Source';a.href=poster.reference;a.target='_blank';a.rel='noopener noreferrer';article.append(a);}
   list.append(article);
  }
  setWorkPosters(posters);
 }
 async function refresh(){report=await request('/api/library/work-posters');draw();}
 el('[data-poster-missing]').addEventListener('change',draw);
 el('[data-poster-stop]').onclick=()=>{stop=true;};
 el('[data-poster-run]').onclick=async()=>{
  if(running)return;running=true;stop=false;draw();
  const token=el('[data-poster-token]').value.trim();
  try{
   for(let offset=0;!stop&&root.isConnected&&offset<report.works.length;){
    const result=await request('/api/library/work-posters','POST',{offset,token});
    report=result;offset=result.next;
    if(!root.isConnected)return;
    el('[data-poster-progress]').max=report.works.length||1;el('[data-poster-progress]').value=offset;draw();
   }
  }catch(e){if(root.isConnected)el('[data-poster-status]').textContent='Recherche interrompue : '+e.message;}
  finally{running=false;if(root.isConnected){el('[data-poster-run]').disabled=false;el('[data-poster-stop]').disabled=true;}}
 };
 el('[data-poster-export]').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='declic-affiches-cinema-tv.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 el('[data-poster-run]').disabled=true;refresh().catch(e=>{if(root.isConnected)el('[data-poster-status]').textContent=e.message;});
}
