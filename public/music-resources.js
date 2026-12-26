import {MUSIC_ALPHABET,musicInitial,normalizeMusicLabel} from './music-library-browser.js';
const endpoint='/api/library/music-resources';
export const musicResourceIssues={
 unidentified:'Albums non renseignés',albumReview:'Éditions à confirmer',albumMissing:'Albums sans pochette',
 trackMissing:'Chansons sans pochette',workMissing:'Œuvres sans affiche',workReview:'Associations audiovisuelles à confirmer',
 invalid:'Images locales indisponibles',notFound:'Recherches infructueuses',temporary:'Erreurs temporaires'
};
const states={manual:'Validée manuellement',verified:'Vérifiée',review:'À vérifier',missing:'Introuvable',temporary:'Erreur temporaire',notApplicable:'Non applicable'};
const types={
 album:{album:'Album studio',live:'Album live',single:'Single',ep:'EP',compilation:'Compilation',soundtrack:'Bande originale',reissue:'Réédition',remaster:'Remaster',deluxe:'Deluxe'},
 work:{ads:'Publicité',film:'Film',series:'Série',cartoon:'Dessin animé',disney:'Disney / Pixar',tv:'Émission',theme:'Générique',musical:'Comédie musicale',soundtrack:'Bande originale'}
};

function fileData(file){
 if(!file?.size||file.size>8*1024*1024)throw Error('Choisissez une image de 8 Mio maximum.');
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(Error('Impossible de lire le fichier.'));
  reader.readAsDataURL(file);
 });
}

export async function showMusicResources(root,request,escape,{kind='album',id='',track=null,revision=null,back,openTrack,listen,invalidate,issues=false,initialIssue=''}){
 const button=(name,action,value='')=>'<button type="button" class="btn ghost" data-resource="'+action+'" value="'+escape(value)+'">'+name+'</button>';
 root.innerHTML='<section class="music-library"><div class="row">'+button('← Retour','back')+'</div><h1>Ressources musicales</h1><p role="status" data-resource-message>Chargement…</p><div data-resource-body></div></section>';
 const section=root.firstElementChild,body=section.querySelector('[data-resource-body]'),message=section.querySelector('[data-resource-message]');
 const post=data=>request(endpoint,'POST',data);
 let view,selected=id,filter='',letter='TOUS',page=0,draft=null,issue=initialIssue,busy=false,uploadFile=null;
 const picture=(url,small=false)=>url?'<img loading="lazy" decoding="async" alt="" class="resource-image '+(kind==='work'?'resource-poster':'')+'" src="'+escape(small&&url.startsWith('/api/music/resources/')?url.replace(/\.jpg$/,'-small.jpg'):url)+'">':'';
 const rowLabel=row=>[row.title,row.artist,row.year,types[row.kind]?.[row.type],row.edition].filter(Boolean).join(' · ');
 const load=async()=>{view=await request(endpoint);};
 const notify=text=>{message.textContent=text;};
 function render(){
  draft=null;uploadFile=null;
  const row=view.records.find(row=>row.id===selected),rows=view.records.filter(row=>row.kind===kind);
  const tabs='<div class="row">'+button('Albums','kind','album')+button('Films, séries et œuvres','kind','work')+button('Ressources à vérifier','issues')+'</div>';
  if(issues){
   const list=view.issues[issue]||[];
   body.innerHTML=tabs+'<div class="library-grid">'+Object.entries(musicResourceIssues).map(([key,label])=>button(label+' · '+view.issues[key].length,'issue',key)).join('')+'</div>'+
    (issue?'<h2>'+musicResourceIssues[issue]+'</h2><ul class="music-library-tracks">'+list.slice(page*40,(page+1)*40).map(item=>'<li><span>'+escape(item.title+(item.artist?' — '+item.artist:''))+(item.affected!==undefined?' · '+item.affected+' chanson(s)':'')+'</span>'+
     button('Consulter',item.affected!==undefined?'open':'track',item.id)+'</li>').join('')+'</ul>'+paginate(list.length):'');
   return;
  }
  if(!row&&!track&&selected!=='new'){
   body.innerHTML=tabs+'<div class="row"><label>Rechercher <input data-resource-filter type="search" value="'+escape(filter)+'"></label>'+button(kind==='album'?'Nouvel album':'Nouvelle œuvre','new')+'</div><div data-resource-list></div>';
   renderList(rows);return;
  }
  const editing=row||selected==='new';
  const displayRow=row||{kind,title:track?.title||'',tracks:[],mp3:0,previews:0};
  const linkOptions=rows.map(item=>'<option value="'+escape(item.id)+'" '+((kind==='album'?(selected||track?.albumResourceId)===item.id:track?.workResourceIds?.includes(item.id))?'selected':'')+'>'+escape(rowLabel(item))+'</option>').join('');
  const fields={title:'Titre officiel',...(kind==='album'?{artist:'Artiste principal',collaborators:'Artistes collaborateurs',originalYear:'Année de sortie originale',year:'Année de l’édition',edition:'Nom de l’édition',deezerId:'Identifiant Deezer',musicBrainzId:'Identifiant MusicBrainz'}:{frenchTitle:'Titre français',originalTitle:'Titre original',year:'Année de sortie'}),externalId:'Autre identifiant',source:'Source'};
  body.innerHTML=tabs+'<h2>'+escape(displayRow.title|| (kind==='album'?'Nouvel album':'Nouvelle œuvre'))+'</h2>'+
   (row?'<div class="music-resource-heading">'+picture(row.image)+'<div><p>'+escape(rowLabel(row))+'</p><p>'+row.tracks.length+' chanson(s) · '+row.mp3+' MP3 · '+row.previews+' extrait(s)</p><p>'+escape(states[row.status]||(row.image?'Image référencée':'Non traitée'))+'</p>'+(row.imageSource||row.source?'<p>'+escape(row.imageSource||row.source)+'</p>':'')+'</div></div>':'')+
   (editing?'<details class="control" '+(!row?'open':'')+'><summary>Informations</summary><div class="music-editor-fields">'+Object.entries(fields).map(([key,label])=>'<label>'+label+' <input '+(/Year|^year$/.test(key)?'type="number" min="1800" max="2100"':'maxlength="500"')+' data-resource-field="'+key+'" value="'+escape(String(row?.[key]??''))+'"></label>').join('')+
    '<label>Type <select data-resource-field="type"><option value="">À vérifier</option>'+Object.entries(types[kind]).map(([key,label])=>'<option value="'+key+'" '+(row?.type===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+button('Enregistrer les informations','save')+'</details>':'')+
   (track?'<div class="control"><label>'+ (kind==='album'?'Édition associée':'Œuvres associées')+' <select data-resource-link '+(kind==='work'?'multiple size="5"':'')+'>'+ (kind==='album'?'<option value="">Aucune édition</option>':'')+linkOptions+'</select></label>'+(kind==='work'?'<label>Œuvre principale <select data-resource-primary><option value="">Automatique</option>'+rows.map(item=>'<option value="'+escape(item.id)+'" '+(track.primaryWork===item.id?'selected':'')+'>'+escape(rowLabel(item))+'</option>').join('')+'</select></label>':'')+button('Enregistrer les associations','link')+button(kind==='album'?'Créer une édition':'Créer une œuvre','new')+'</div>':'')+
   (row||track&&kind==='album'&&selected!=='new'?'<div class="control" data-resource-drop><h3>'+ (kind==='album'?'Pochette':'Affiche')+'</h3>'+
    '<div class="row"><label>Fichier ou glisser-déposer <input type="file" accept="image/jpeg,image/png,image/webp" data-resource-file></label><label>Lien direct HTTPS <input type="url" maxlength="2000" data-resource-url></label>'+button('Prévisualiser','preview')+
    (row?button('Rechercher','search')+button('Forcer une recherche','force')+(row.status==='manual'||row.status==='notApplicable'?button('Déverrouiller l’image','unlock'):button('Marquer non applicable','notApplicable')):'')+'</div><div data-resource-preview></div></div>':'')+
   (row?'<details class="control"><summary>'+row.tracks.length+' chanson(s) associée(s)</summary><ul class="music-library-tracks">'+row.tracks.map(item=>'<li><span>'+escape(item.artist+' — '+item.title)+'</span><div class="row">'+button('Écouter','listen',item.id)+button('Fiche musicale','track',item.id)+button('Dissocier','unlink',item.id)+'</div></li>').join('')+'</ul></details>'+
    '<details class="control"><summary>Comparer ou fusionner deux références</summary><select data-resource-merge><option value="">Choisir une référence</option>'+rows.filter(item=>item.id!==row.id).map(item=>'<option value="'+escape(item.id)+'">'+escape(rowLabel(item))+'</option>').join('')+'</select><div data-resource-comparison></div>'+button('Fusionner vers cette fiche','merge')+'</details>':'')+
   (view.history.length?'<details class="control"><summary>Historique des ressources</summary><ul>'+view.history.slice(0,12).map(item=>'<li>'+escape(new Date(item.date).toLocaleString('fr-FR')+' · '+item.source+' · '+(item.after?.title||item.id)+(item.restoredAt?' · Restaurée':''))+'</li>').join('')+'</ul>'+(view.history.some(item=>!item.restoredAt)?button('Restaurer la dernière modification','restore'):'')+'</details>':'');
 }
 function paginate(total){return '<div class="row">'+(page?button('← Précédent','page',String(page-1)):'')+(total>(page+1)*40?button('Suivant →','page',String(page+1)):'')+'</div>';}
 function renderList(rows){
  const prefix=normalizeMusicLabel(filter);
  const matching=rows.filter(row=>normalizeMusicLabel(rowLabel(row)).includes(prefix))
   .sort((a,b)=>a.title.localeCompare(b.title,'fr')||rowLabel(a).localeCompare(rowLabel(b),'fr'));
  const list=matching.filter(row=>letter==='TOUS'||musicInitial(row.title)===letter);
  body.querySelector('[data-resource-list]').innerHTML='<div class="row" aria-label="Navigation alphabétique">'+MUSIC_ALPHABET.map(value=>button(value==='TOUS'?'Tous':value,'letter',value)).join('')+'</div><p>'+list.length+' référence(s)</p><div class="library-grid">'+list.slice(page*40,(page+1)*40).map(row=>'<article class="library-card">'+picture(row.image,true)+'<strong>'+escape(rowLabel(row))+'</strong><span>'+row.tracks.length+' chanson(s) · '+escape(states[row.status]||(row.image?'Image référencée':'Image manquante'))+'</span>'+button('Consulter','open',row.id)+'</article>').join('')+'</div>'+paginate(list.length);
 }
 function preview(value){
  draft=value;
  const row=view.records.find(row=>row.id===selected);
  body.querySelector('[data-resource-preview]').innerHTML=picture(draft.image)+'<p>'+escape(draft.source)+'</p>'+
   (track&&row&&kind==='album'?'<label>Appliquer à <select data-resource-scope><option value="album">Cette édition · '+row.tracks.length+' chanson(s)</option><option value="track">Cette chanson seulement</option></select></label>':'')+
   (kind==='work'&&!row?.frenchTitle&&draft.source?.startsWith('TMDB · ')?'<label><input type="checkbox" data-use-french> Enregistrer le titre proposé en français « '+escape(draft.source.slice(7))+' »</label>':'')+
   button('Recadrer','crop')+'<div data-crop></div>'+button('Valider l’image','confirm')+button('Annuler','cancel');
 }
 section.addEventListener('dragover',event=>{if(event.target.closest('[data-resource-drop]'))event.preventDefault();});
 section.addEventListener('drop',event=>{
  if(!event.target.closest('[data-resource-drop]'))return;
  event.preventDefault();uploadFile=event.dataTransfer.files[0];body.querySelector('[data-resource="preview"]').click();
 });
 section.addEventListener('input',event=>{
  if(event.target.matches('[data-resource-filter]')){filter=event.target.value;page=0;renderList(view.records.filter(row=>row.kind===kind));}
 });
 section.addEventListener('change',event=>{
  if(event.target.matches('[data-resource-file]'))uploadFile=null;
  if(!event.target.matches('[data-resource-merge]'))return;
  const other=view.records.find(item=>item.id===event.target.value);
  body.querySelector('[data-resource-comparison]').innerHTML=other?picture(other.image)+'<p>'+escape(rowLabel(other))+' · '+other.tracks.length+' chanson(s)</p>':'';
 });
 section.addEventListener('click',async event=>{
  const target=event.target.closest('[data-resource]');
  if(!target||busy)return;
  const action=target.dataset.resource,value=target.value,row=view?.records.find(row=>row.id===selected);
  if(action==='back'){back();return;}
  if(action==='track'){await openTrack(value);return;}
  if(action==='listen'){await listen(value,notify);return;}
  try{
   if(action==='letter'||action==='kind'||action==='issues'||action==='issue'||action==='page'||action==='new'||action==='open'){
    if(action!=='page')page=0;
    if(action==='letter'){letter=value;renderList(view.records.filter(row=>row.kind===kind));return;}
    if(action==='kind'){kind=value;selected='';track=null;issues=false;letter='TOUS';}
    if(action==='issues'||action==='issue'){issues=true;if(action==='issue')issue=value;}
    if(action==='page')page=Number(value);
    if(action==='new'||action==='open'){
     selected=action==='new'?'new':value;issues=false;
     kind=view.records.find(row=>row.id===selected)?.kind||kind;
    }
    render();return;
   }
   if(action==='crop'&&draft){
    const area=body.querySelector('[data-crop]'),img=new Image();
    img.src=draft.image;await img.decode();
    area.innerHTML='<canvas width="600" height="'+(kind==='work'?900:600)+'"></canvas>'+['Zoom','Horizontal','Vertical'].map((name,i)=>'<label>'+name+' <input type="range" min="0" max="100" value="'+(i?50:0)+'"></label>').join('')+button('Appliquer le cadrage','apply-crop');
    const canvas=area.querySelector('canvas'),ctx=canvas.getContext('2d');
    area.oninput=()=>{
     const [zoom,x,y]=[...area.querySelectorAll('input')].map(el=>Number(el.value)/100);
     const scale=Math.max(canvas.width/img.width,canvas.height/img.height)*(1+zoom*2);
     const w=img.width*scale,h=img.height*scale;
     ctx.drawImage(img,(canvas.width-w)*x,(canvas.height-h)*y,w,h);
    };
    area.oninput();body.querySelector('[data-resource="confirm"]').disabled=true;return;
   }
   if(action==='apply-crop'&&draft){
    const canvas=body.querySelector('[data-crop] canvas');
    const bytes=canvas.toDataURL('image/jpeg',.92).split(',')[1];
    preview({...await post({action:'upload',bytes}),source:draft.source});notify('Vérifie le cadrage avant validation.');return;
   }
   if(action==='cancel'){draft=null;body.querySelector('[data-resource-preview]').replaceChildren();return;}
   busy=true;target.disabled=true;
   let data;
   if(action==='preview'||action==='candidate'){
    notify('Vérification de l’image…');
    const chosen=action==='candidate'?JSON.parse(value):null;
    const file=uploadFile||body.querySelector('[data-resource-file]').files[0];
    if(chosen?.image.startsWith('/api/music/resources/'))data=chosen;
    else if(action==='preview'&&file)data=await post({action:'upload',bytes:await fileData(file)});
    else data=await post({action:'url',url:chosen?.image||body.querySelector('[data-resource-url]').value});
    if(chosen)data.source=chosen.source;
    preview(data);notify('Image prête à valider.');return;
   }
   if(action==='search'||action==='force'){
    if(row?.type==='ads'){notify('Ajoute le visuel publicitaire depuis un fichier ou un lien HTTPS.');return;}
    notify('Recherche en cours…');
    const result=await post({action:'search',id:selected,force:action==='force'});
    await load();
    body.querySelector('[data-resource-preview]').innerHTML=result.candidates.map(item=>picture(item.image)+button('Prévisualiser · '+escape(item.source),'candidate',JSON.stringify(item))).join('');
    notify(result.candidates.length?'Choisissez une proposition.':states[result.status]||'Aucune image disponible.');return;
   }
   const change={action,id:row?.id,kind,revision:view.revision};
   if(action==='save'){
    for(const input of body.querySelectorAll('[data-resource-field]')){
     const key=input.dataset.resourceField;change[key]=input.type==='number'?(input.value?Number(input.value):null):input.value;
    }
   }
   if(action==='merge'){
    change.from=body.querySelector('[data-resource-merge]').value;
    if(!change.from||!confirm('Fusionner les deux références et transférer leurs associations ?'))return;
    change.confirm=true;
   }
   if(action==='restore'&&!confirm('Restaurer la dernière correction de ressource ?'))return;
   if(action==='link'){
    const selected=[...body.querySelector('[data-resource-link]').selectedOptions].map(option=>option.value).filter(Boolean);
    change.trackId=track.id;change.id=selected[0]||null;change.ids=selected;change.primaryWork=body.querySelector('[data-resource-primary]')?.value;
   }
   if(action==='unlink'){
    change.action='link';change.trackId=value;change.id=null;
    change.ids=view.records.filter(item=>item.kind==='work'&&item.id!==row.id&&item.tracks.some(track=>track.id===value)).map(item=>item.id);
   }
   if(action==='confirm'){
    if(!draft)return;
    const individual=track&&(!row||body.querySelector('[data-resource-scope]')?.value==='track');
    if(body.querySelector('[data-use-french]')?.checked)change.frenchTitle=draft.source.slice(7);
    Object.assign(change,draft,individual?{action:'track-image',id:track.id,revision}:{action:'image'});
   }
   const result=await post(change);
   invalidate();
   await load();
   if(result.id)selected=result.id;
   if(action==='save'&&track&&result.id&&view.records.find(item=>item.id===result.id)?.tracks.length===0)notify('Référence créée. Vous pouvez maintenant l’associer à la chanson.');
   if(track&&['confirm','link'].includes(action)){await openTrack(track.id);return;}
   render();notify('Modification enregistrée.');
  }catch(error){notify(error.message);}
  finally{busy=false;target.disabled=false;}
 });
 try{await load();if(section.isConnected){render();notify('');}}
 catch(error){notify(error.message);}
}
