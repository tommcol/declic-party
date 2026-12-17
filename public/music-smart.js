import {versionLabels} from './music-versions.js';
const smartLabels={year:'Année',decade:'Décennie',genre:'Genre',subgenres:'Sous-genre',artist:'Artiste',language:'Langue',origin:'Origine',popularity:'Popularité renseignée',mood:'Ambiance',themes:'Thème',difficulty:'Difficulté estimée',observedDifficulty:'Difficulté observée',version:'Version',mp3:'MP3 local',excerpt:'Extrait Deezer associé',artwork:'Pochette',karaoke:'Karaoké disponible',karaokeRequests:'Demandes de chant enregistrées',game:'Jeu · prérequis',recognition:'Reconnaissance réelle (%)',responseTime:'Temps moyen réel (s)',plays:'Nombre de passages archivés',daysSincePlayed:'Jours depuis dernier passage',query:'Titre / artiste / album / œuvre',tag:'Catégorie (identifiant)',work:'Film, série ou œuvre',album:'Album'};
const smartNumeric=new Set(['year','decade','recognition','responseTime','plays','daysSincePlayed','karaokeRequests']);
const smartBoolean=new Set(['mp3','excerpt','artwork','karaoke']);
const smartOptions={popularity:{hit:'Grand succès',known:'Connu',niche:'Connaisseurs'},difficulty:{easy:'Facile',medium:'Intermédiaire',hard:'Difficile'},observedDifficulty:{easy:'Facile',medium:'Intermédiaire',hard:'Difficile'},version:versionLabels,origin:{fr:'FR / francophone',intl:'International'},game:{blind:'Blind test',bingo:'Bingo',timeline:'Frise',covers:'La bonne pochette',coversQuiz:'Reprises',chain:'Maillon faible',survival:'Dernier survivant',tyrolien:'Tyrolien',soundtrack:'Cinéma (archivé)'}};
const presets={
 'Live & Concerts':[{field:'tag',op:'eq',value:'live'}],
 'Acoustique / unplugged':[{field:'tag',op:'eq',value:'version-acoustic'}],
 'Studio confirmé':[{field:'version',op:'eq',value:'studio'}],
 'Années 80':[{field:'decade',op:'eq',value:1980}],
 'Années 90':[{field:'decade',op:'eq',value:1990}],
 'Années 2000':[{field:'decade',op:'eq',value:2000}],
 'Variété française':[{field:'origin',op:'eq',value:'fr'}],
 'International':[{field:'origin',op:'eq',value:'intl'}],
 'Soirée festive / anniversaire':[{field:'tag',op:'eq',value:'party'}],
 'Soirée familiale':[{field:'tag',op:'eq',value:'alltime'}],
 'Intergénérationnelle':[{field:'tag',op:'eq',value:'alltime'}],
 'Soirée entre amis':[{field:'tag',op:'eq',value:'party'}],
 'Cinéma et télévision':[{field:'game',op:'eq',value:'soundtrack'}],
 'Facile':[{field:'difficulty',op:'eq',value:'easy'}],
 'Intermédiaire':[{field:'difficulty',op:'eq',value:'medium'}],
 'Difficile':[{field:'difficulty',op:'eq',value:'hard'}]
};
export function openSmartMusic(target,{request,escape,onOpen,onChange,onDiscover,initial}){
 let items=[],name='',id=null,groups=[[{field:'year',op:'gte',value:1980}]],offset=0,mode='list',sequence=0,timer,selectedCategory='all',search='',balanceField='decade',balance=null;
 const endpoint='/api/library/smart',e=escape;
 const button=(label,action,value='')=>'<button type="button" class="btn ghost" data-smart="'+action+'" value="'+e(String(value))+'">'+e(label)+'</button>';
 const option=(value,label,current)=>'<option value="'+e(String(value))+'" '+(String(current)===String(value)?'selected':'')+'>'+e(label)+'</option>';
 const ruleField=(rule,g,i)=>{
  const key=g+':'+i,operators=smartNumeric.has(rule.field)?{eq:'égal à',gte:'au moins',lte:'au plus',known:'renseigné',unknown:'non renseigné'}:smartBoolean.has(rule.field)?{eq:'est'}:{eq:'égal à',contains:'contient',known:'renseigné',unknown:'non renseigné'};
  const choices=smartBoolean.has(rule.field)?{true:'Disponible',false:'Absent'}:smartOptions[rule.field];
  return '<div class="row"><label>Critère <select data-smart-field="'+key+'">'+Object.entries(smartLabels).map(([v,l])=>option(v,l,rule.field)).join('')+'</select></label><select aria-label="Condition" data-smart-op="'+key+'">'+Object.entries(operators).map(([v,l])=>option(v,l,rule.op)).join('')+'</select>'+
   (!['known','unknown'].includes(rule.op)?choices?'<select aria-label="Valeur" data-smart-value="'+key+'">'+Object.entries(choices).map(([v,l])=>option(v,l,rule.value)).join('')+'</select>':'<input aria-label="Valeur" data-smart-value="'+key+'" type="'+(smartNumeric.has(rule.field)?'number':'text')+'" value="'+e(String(rule.value??''))+'" maxlength="240" step="any">':'')+
   '<label><input type="checkbox" data-smart-not="'+key+'" '+(rule.not?'checked':'')+'> Exclure</label>'+button('Retirer','remove-rule',key)+'</div>';
 };
 const kind=p=>p.imported?'Importée Deezer':p.kind==='classic'?'Classique':'Intelligente';
 function render(){
  if(!target.isConnected)return;
  const tabs='<div class="row">'+button('Mes playlists','list')+button('Nouvelle playlist intelligente','new')+button('Nouvelle playlist classique','classic')+button('Équilibre musical','balance')+'</div>';
  if(mode==='list'){
   target.innerHTML=tabs+'<h2>Playlists personnalisées</h2><div class="row"><input data-smart-search type="search" placeholder="Nom de la playlist" value="'+e(search)+'"><select data-smart-category>'+[['all','Toutes'],['smart','Intelligentes'],['classic','Classiques'],['imported','Deezer']].map(([v,l])=>option(v,l,selectedCategory)).join('')+'</select></div><div data-smart-list></div><p data-smart-status role="status"></p>';renderList();return;
  }
  if(mode==='balance'){
   target.innerHTML=tabs+'<h2>Répartition de la bibliothèque</h2><p>Les catégories sont classées de la moins représentée à la plus représentée ; aucun quota imposé. Les genres et jeux peuvent se recouper.</p><label>Dimension <select data-smart-balance>'+Object.keys(balance.dimensions).map(k=>option(k,smartLabels[k]||k,balanceField)).join('')+'</select></label><div data-smart-balance-rows></div><p data-smart-status role="status"></p>';renderBalance();return;
  }
  target.innerHTML=tabs+'<h2>'+ (id?'Modifier les critères':'Créer une playlist intelligente')+'</h2><div class="row"><label>Nom <input data-smart-name maxlength="80" value="'+e(name)+'" placeholder="Nom de la playlist"></label><label>Préparation rapide <select data-smart-preset><option value="">Choisir une ambiance</option>'+Object.keys(presets).map(n=>option(n,n,'')).join('')+'</select></label></div><p>Conditions ET dans un groupe, OU entre groupes. Une information inconnue ne satisfait pas une comparaison.</p>'+
   groups.map((group,g)=>'<fieldset class="control"><legend>'+(g?'OU · groupe '+(g+1):'Toutes les conditions (ET)')+'</legend>'+group.map((rule,i)=>ruleField(rule,g,i)).join('')+button('Ajouter une condition ET','add-rule',g)+(groups.length>1?button('Retirer le groupe','remove-group',g):'')+'</fieldset>').join('')+
   '<div class="row">'+button('Ajouter un groupe OU','add-group')+button('Écarter les titres joués depuis 30 jours','recent')+button('Enregistrer','save')+'</div><audio data-smart-audio controls></audio><p data-smart-status role="status"></p><div data-smart-results aria-live="polite"></div>';
  void preview();
 }
 function renderList(){
  const panel=target.querySelector('[data-smart-list]');if(!panel)return;
  panel.innerHTML='<div class="library-grid">'+items.filter(p=>(selectedCategory==='all'||(p.imported?'imported':p.kind)===selectedCategory)&&p.name.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr'))).sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(p=>'<div class="library-card"><strong>'+e(p.name)+'</strong><span>'+kind(p)+' · '+p.count+' chansons</span>'+button('Ouvrir','open',p.id)+(p.filters.smart&&!p.builtin?button('Modifier','edit',p.id):'')+button('Dupliquer','duplicate',p.id)+(!p.imported&&p.kind!=='classic'?button('Créer une copie classique','convert',p.id):'')+(!p.imported&&!p.builtin?button('Supprimer','delete',p.id):'')+'</div>').join('')+'</div>';
 }
 function renderBalance(){
  const rows=balance.dimensions[balanceField],panel=target.querySelector('[data-smart-balance-rows]');
  panel.innerHTML='<p>'+balance.total+' titres actifs. '+(balance.historyAvailable?'Historique de soirées disponible.':'Aucune observation de soirée associée.')+'</p><ul class="music-library-tracks">'+rows.map((r,i)=>'<li><div><strong>'+e(String(r.value))+'</strong><progress max="'+Math.max(1,balance.total)+'" value="'+r.count+'"></progress> '+r.count+'</div>'+(r.value!=='Non renseigné'?button('Créer une playlist','balance-filter',i)+(['year','decade','genre','origin','artist','version'].includes(balanceField)?button('Explorer sur Deezer','balance-discover',i):''):'')+'</li>').join('')+'</ul>';
 }
 const status=msg=>{const el=target.querySelector('[data-smart-status]');if(el)el.textContent=msg;};
 async function list(){items=(await request(endpoint+'?action=list')).playlists;mode='list';render();}
 async function preview(){
  const n=++sequence,body=target.querySelector('[data-smart-results]');if(!body)return;
  try{
   const data=await request(endpoint,'POST',{action:'preview',id,rules:{groups},offset});
   if(n!==sequence||!body.isConnected)return;
   body.innerHTML='<h3>'+data.total+' chansons correspondantes</h3><ul class="music-library-tracks">'+data.tracks.map(t=>'<li>'+(t.artwork?'<img src="'+e(t.artwork)+'" alt="" width="44" height="44" loading="lazy">':'')+'<div><strong>'+e(t.title)+'</strong><span>'+e(t.artist)+' · '+e(String(t.year||'Année inconnue'))+'</span><small>'+e((t.smart.game||[]).map(g=>smartOptions.game[g]).join(' · ')||'Aucune source audio associée')+'</small></div>'+(t.preview?.preview?button('Écouter','listen',t.preview.preview):'')+(id?button('Exclure de cette playlist','exclude',t.id):'')+'</li>').join('')+'</ul><div class="row">'+(offset?button('Précédent','page',Math.max(0,offset-40)):'')+(data.next!=null?button('Suivant','page',data.next):'')+'</div>';
   const item=items.find(p=>p.id===id);if(item?.filters.excluded?.length)body.innerHTML+='<details><summary>'+item.filters.excluded.length+' exclusions manuelles</summary>'+item.filters.excluded.map(t=>button('Réintégrer · '+t,'include',t)).join('')+'</details>';
  }catch(error){if(n===sequence&&body.isConnected)body.textContent=error.message;}
 }
 function defaultRule(field='year'){return {field,op:smartBoolean.has(field)||smartNumeric.has(field)||smartOptions[field]?'eq':'contains',value:smartBoolean.has(field)?true:smartNumeric.has(field)?1980:smartOptions[field]?Object.keys(smartOptions[field])[0]:''};}
 target.addEventListener('input',event=>{
  const t=event.target;
  if(t.matches('[data-smart-search]')){search=t.value;renderList();}
  if(t.matches('[data-smart-name]'))name=t.value;
  if(t.matches('[data-smart-value]')){const [g,i]=t.dataset.smartValue.split(':').map(Number),r=groups[g][i];r.value=smartNumeric.has(r.field)?(t.value===''?null:Number(t.value)):smartBoolean.has(r.field)?t.value==='true':t.value;offset=0;clearTimeout(timer);timer=setTimeout(preview,300);}
 });
 target.addEventListener('change',event=>{
  const t=event.target;
  if(t.matches('[data-smart-category]')){selectedCategory=t.value;renderList();}
  if(t.matches('[data-smart-balance]')){balanceField=t.value;renderBalance();}
  if(t.matches('[data-smart-preset]')&&presets[t.value]){name=t.value;groups=[structuredClone(presets[t.value])];offset=0;render();}
  for(const field of ['field','op','not']){
   const key=t.getAttribute('data-smart-'+field);if(key===null)continue;
   const [g,i]=key.split(':').map(Number);
   if(field==='field')groups[g][i]=defaultRule(t.value);else if(field==='op')groups[g][i].op=t.value;else groups[g][i].not=t.checked;
   offset=0;render();
  }
 });
 target.addEventListener('click',async event=>{
  const b=event.target.closest('button[data-smart]');if(!b)return;
  const action=b.dataset.smart,v=b.value; b.disabled=true;
  try{
   if(action==='list')await list();
   else if(action==='classic'){const label=prompt('Nom de la playlist classique');if(label){await request(endpoint,'POST',{action,name:label});await onChange();await list();}}
   else if(action==='new'){id=null;name='';groups=[[defaultRule()]];mode='edit';offset=0;render();}
   else if(action==='balance'){balance=await request(endpoint+'?action=balance');mode='balance';render();}
   else if(action==='open')onOpen(v);
   else if(action==='edit'){const p=items.find(p=>p.id===v);id=p.id;name=p.name;groups=structuredClone(p.filters.smart.groups);offset=0;mode='edit';render();}
   else if(action==='add-rule'||action==='remove-rule'||action==='add-group'||action==='remove-group'){
    if(action==='add-rule'&&groups[v].length<20)groups[v].push(defaultRule());
    if(action==='add-group'&&groups.length<12)groups.push([defaultRule()]);
    if(action==='remove-group')groups.splice(Number(v),1);
    if(action==='remove-rule'){const [g,i]=v.split(':').map(Number);groups[g].splice(i,1);if(!groups[g].length)groups[g].push(defaultRule());}
    offset=0;render();
   }else if(action==='recent'){if(groups.length*2>12)throw Error('Trop de groupes pour ajouter cette condition.');groups=groups.flatMap(g=>[[...g,{field:'daysSincePlayed',op:'gte',value:30}],[...g,{field:'daysSincePlayed',op:'unknown'}]]);offset=0;render();}
   else if(action==='page'){offset=Number(v);await preview();}
   else if(action==='listen'){const player=target.querySelector('[data-smart-audio]');player.src=v;await player.play();}
   else if(action==='save'){
    const result=await request(endpoint,'POST',{action,id,name,rules:{groups}});id=result.playlist.id;await onChange();await list();
   }else if(action==='exclude'||action==='include'){
    const result=await request(endpoint,'POST',{action,id,track:v});items=items.map(p=>p.id===id?{...p,filters:result.playlist.filters}:p);await onChange();await preview();
   }else if(action==='delete'||action==='duplicate'||action==='convert'){
    const item=items.find(p=>p.id===v);if(action==='delete'&&!confirm('Supprimer uniquement cette playlist ? Les chansons seront conservées.'))return;
    const label=action==='delete'?item.name:prompt('Nom de la nouvelle playlist',item.name+' — copie');if(label===null)return;
    await request(endpoint,'POST',{action,id:v,name:label});await onChange();await list();
   }else if(action==='balance-filter'||action==='balance-discover'){
    const row=balance.dimensions[balanceField][Number(v)];
    if(action==='balance-discover'){onDiscover(String(row.value),balanceField);return;}
    name=String(row.value);id=null;groups=[[{field:balanceField,op:'eq',value:row.value}]];mode='edit';offset=0;render();
   }
  }catch(error){status(error.message);}finally{b.disabled=false;}
 });
 if(initial){name=initial.name||'';groups=initial.groups;mode='edit';render();}else list().catch(error=>{target.textContent=error.message;});
}


