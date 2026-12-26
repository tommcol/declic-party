import {normalizeMusicLabel as fold,musicInitial} from './music-library-browser.js';
import {openMp3Import} from './music-drop.js';

export function readiness(t,audio,lyrics,review){
 const missing=[];
 if(!t.title||!t.artist)missing.push('Identité');
 if(!audio)missing.push('Extrait');
 if(!Number(t.year))missing.push('Année');
 if(!t.artwork)missing.push('Pochette');
 if(t.playlists?.some(p=>['films','series','ads','tv','cartoons','shows','disney'].includes(p))&&!t.work&&!t.primaryWork&&!t.works?.length)missing.push('Œuvre');
 if(missing.length)return [3,missing.join(', ')+' à compléter'];
 if(!t.localFile)return [2,'MP3 manquant'];
 if(lyrics!=='available')return [2,lyrics==='missing'?'Paroles manquantes':'Paroles à vérifier'];
 if(review!==false)return [2,'Fiche à vérifier'];
 return [1,'Vérifié'];
}
const sortFR=new Intl.Collator('fr',{sensitivity:'base',numeric:true});
export function createDesk({root,escape:e,button,request,preview,selection,complete,refresh,advanced,category,playlists,changed}){
 let field='title',query='',filter=0,page=0,letter='',order='title',list='',active=[],tracks=[],favorites=new Set();
 try{favorites=new Set(JSON.parse(localStorage.getItem('declic.stars')||'[]'));}catch{}
 const $=s=>root.querySelector(s);
 const action=(name,key,value='',extra='')=>'<button type="button" data-do="'+key+'" value="'+e(String(value))+'" '+extra+'>'+name+'</button>';
 const filters=['Tous','✓ Vérifiés','! À compléter','× Infos manquantes'];
 const letters=['','#',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
 function mount(extra){
 root.innerHTML=`<section class="mdesk">
 <header><button data-action="library-back">← Retour</button><h1>Bibliothèque musicale</h1><b data-total></b></header>
 <nav>${button('＋ Deezer','discover')}${button('Playlist Deezer','assistant')}${action('Importer des MP3','mp3')}${button('Playlists','smart-home')}${button('Catalogue ⇅','classification-transfer')}${button('Visuels','browse-mode','works')}<button data-action="karaoke-studio">Karaoké</button>${action('Plus ···','advanced')}</nav>
 <div class="msearch"><input type="text" aria-label="Recherche musicale" placeholder="Rechercher un titre, un artiste, un groupe…" maxlength="160">
 ${action('Titre','field','title')}${action('Artiste','field','artist')}
 <select title="Trier par" aria-label="Trier par" data-order><option value="title">Titre (A–Z)</option><option value="desc">Titre (Z–A)</option><option value="artist">Artiste</option><option value="year">Année</option></select>
 <select aria-label="Catégorie" data-list><option value="">Toutes les catégories</option>${category()}</select></div>
 <div class="malpha">${letters.map(l=>action(l==='#'?'0–9':l||'Tout','alpha',l)).join('')}</div>
 <div class="mfilters"></div><div role="status" data-library-message></div>
 <div data-browse-content></div>
 <footer><span>Choisis un extrait</span><audio controls preload="none"></audio></footer>
 <details><summary>Suivi des traitements</summary><div data-library-queue></div></details>${extra}</section>`;
 const box=$('.mdesk'),input=$('.msearch input');
 input.value=query; $('[data-order]').value=order;$('[data-list]').value=list;
 input.oninput=()=>{query=input.value;page=0;draw()};
 $('[data-order]').onchange=ev=>{order=ev.target.value;page=0;draw()};
 $('[data-list]').onchange=ev=>{list=ev.target.value;page=0;draw()};
 $('audio').onerror=()=>{if(box.isConnected)$('[data-library-message]').textContent='Source indisponible. Vérifie la fiche du titre.'};
 box.onclick=async ev=>{
  if(ev.target.closest('[data-action],[data-library]')&&!ev.target.closest('dialog'))$('audio')?.pause();
  const b=ev.target.closest('[data-do]');if(!b)return;
  const v=b.value,key=b.dataset.do;
  if(key==='advanced'){$('audio').pause();return advanced()}
  if(key==='mp3'){$('audio').pause();return openMp3Import(box,request,e,refresh)}
  if(key==='complete')return complete(selection.size?'selection':query||filter||letter?'filtered':list?'category':'all',list);
  if(key==='playlist'){
   const dialog=document.createElement('dialog'),ids=[...selection];
   dialog.className='music-drop';
   dialog.innerHTML='<h2>Ajouter à une playlist · '+ids.length+'</h2><select aria-label="Playlist"><option value="">Nouvelle playlist</option>'+playlists().map(p=>'<option value="'+e(p.id)+'">'+e(p.name)+'</option>').join('')+'</select> <input maxlength="80" placeholder="Nom de la playlist"><p role="status"></p><button>Annuler</button> <button class="gold">Ajouter</button>';
   box.append(dialog);dialog.showModal();
   const select=dialog.querySelector('select'),name=dialog.querySelector('input'),status=dialog.querySelector('p');
   const [cancel,save]=dialog.querySelectorAll('button');
   select.onchange=()=>name.hidden=!!select.value;
   cancel.onclick=()=>dialog.close();
   dialog.onclose=()=>dialog.remove();
   dialog.oncancel=ev=>{if(save.disabled)ev.preventDefault()};
   save.onclick=async()=>{
    if(!select.value&&!name.value.trim()){name.focus();return}
    save.disabled=cancel.disabled=select.disabled=name.disabled=true;
    const post=data=>request('/api/library/smart','POST',data);
    try{
     if(!select.value){
      const res=await post({action:'classic',name:name.value.trim()});
      select.add(new Option(res.playlist.name,res.playlist.id,true,true));name.hidden=true;
     }
     for(let i=0;i<ids.length;i+=100){
      status.textContent=i+' / '+ids.length;
      await post({action:'add',id:select.value,tracks:ids.slice(i,i+100)});
     }
     const title=select.selectedOptions[0].textContent;
     selection.clear();dialog.close();await changed();
     if($('[data-library-message]'))$('[data-library-message]').textContent='Playlist mise à jour · '+title;
    }catch(error){status.textContent=error.message;save.disabled=cancel.disabled=select.disabled=name.disabled=false}
   };
   return;
  }
  if(key==='single')return complete('single','',v);
  if(key==='play'){
   const t=active.find(t=>t.id===v),audio=$('audio');
   if(audio.dataset.track===v&&!audio.paused){audio.pause();return}
   if(audio.dataset.track!==v){audio.src=preview(t).url;audio.dataset.track=v}
   $('footer span').textContent=t.title+' · '+t.artist;
   try{await audio.play()}catch{if(box.isConnected)$('[data-library-message]').textContent='Lecture impossible.'}return;
  }
  if(key==='field'){field=v;order=v;$('[data-order]').value=v;letter=''}
  if(key==='alpha')letter=v;
  if(key==='filter')filter=Number(v);
  if(key==='star'){favorites.has(v)?favorites.delete(v):favorites.add(v);try{localStorage.setItem('declic.stars',JSON.stringify([...favorites]))}catch{}}
  if(key==='pick')b.checked?selection.add(v):selection.delete(v);
  if(key==='clear')selection.clear();
  if(key==='all')for(const t of active)b.checked?selection.add(t.id):selection.delete(t.id);
  if(key==='page')page+=Number(v);
  else if(['field','alpha','filter'].includes(key))page=0;
  draw();
 };
 }
 function draw(){
 const words=fold(query).split(/\s+/).filter(Boolean);
 const rows=tracks.filter(r=>(!letter||r[field+'Initial']===letter)&&(!list||list==='mix'||r.t.playlists?.includes(list)||r.t.customLists?.includes(list))&&words.every(w=>r.text.includes(w)));
 const counts=[rows.length,0,0,0,0];
 for(const r of rows){counts[r.state]++;if(favorites.has(r.t.id))counts[4]++}
 const result=rows.filter(r=>!filter||(filter===4?favorites.has(r.t.id):r.state===filter));
 const col=order==='desc'?'title':order;
 result.sort((a,b)=>order==='year'?Number(a.t.year)-Number(b.t.year):sortFR.compare(a.t[col],b.t[col])*(order==='desc'?-1:1));
 active=result.map(r=>r.t);
 const last=Math.max(0,Math.ceil(active.length/50)-1);page=Math.max(0,Math.min(last,page));
 $('[data-total]').textContent=active.length.toLocaleString('fr')+(active.length===1?' titre':' titres');
 for(const b of root.querySelectorAll('[data-do="field"],[data-do="alpha"]'))b.setAttribute('aria-pressed',String(b.value===(b.dataset.do==='field'?field:letter)));
 $('.mfilters').innerHTML=[...filters,'★'].map((f,i)=>action(f+' ('+counts[i]+')','filter',i,'class="s'+i+'" aria-pressed="'+(filter===i)+'"')).join('')+(selection.size?action('＋ Playlist','playlist')+action('Effacer · '+selection.size,'clear'):'')+action(selection.size?'Compléter · '+selection.size:'Compléter les infos','complete','','class="gold"');
 const pane=$('[data-browse-content]'),scroll=pane.firstChild?.scrollTop||0;
 pane.innerHTML='<div class="mrows"><table><thead><tr><th><input type="checkbox" aria-label="Sélectionner tous les résultats" data-do="all" '+(active.length&&active.every(t=>selection.has(t.id))?'checked':'')+'></th><th>Pochette</th><th>Écoute</th><th>Titre</th><th>Artiste / Groupe</th><th>Année</th><th>Catégories</th><th>Statut</th><th>Favori</th></tr></thead><tbody>'+result.slice(page*50,page*50+50).map(({t,state,reason,tags})=>{
 const id=e(t.id);
 return `<tr><td><input aria-label="Sélectionner ${e(t.title)}" type="checkbox" data-do="pick" value="${id}" ${selection.has(t.id)?'checked':''}></td><td>${t.artwork?'<img loading="lazy" alt="" src="'+e(t.artwork)+'">':'♫'}</td>
 <td>${action('▷','play',t.id,'aria-label="Écouter '+e(t.title)+'" '+(preview(t)?.url?'':'disabled'))}</td>
 <td><button data-library="edit-music" value="${id}">${e(t.title)}</button></td><td>${e(t.artist)}</td><td>${Number(t.year)||'—'}</td><td>${tags.map(tag=>'<small>'+e(tag)+'</small>').join('')}</td>
 <td>${action(['','✓ ','! ','× '][state]+e(reason),'single',t.id,'class="s'+state+'" title="Compléter cette fiche"')}</td><td>${action(favorites.has(t.id)?'★':'☆','star',t.id,'aria-label="Favori"')}</td></tr>`
 }).join('')+'</tbody></table>'+(active.length?'':'<p>Aucun titre pour ces critères.</p>')+'</div><div class="mpage">'+action('‹','page',-1,page?'':'disabled')+' '+(page+1)+' / '+(last+1)+' '+action('›','page',1,page===last?'disabled':'')+'</div>';
 if(page===Number(pane.dataset.page))pane.firstChild.scrollTop=scroll;
 pane.dataset.page=page;
 }
 return {mount,filtered:()=>active,update(items,status,tags){
 tracks=items.map(t=>{const [state,reason]=status(t);return {t,state,reason,text:fold(t.title+' '+t.artist),titleInitial:musicInitial(t.title),artistInitial:musicInitial(t.artist),tags:tags(t)}});
 draw();return active;
 }};
}
