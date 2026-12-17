const labels={easy:'Facile',medium:'Intermédiaire',hard:'Difficile',intro:'Introduction',chorus:'Refrain',instrumental:'Instrumental',remarkable:'À écouter en priorité (répétition)',short:'Très court',custom:'Personnalisé',solo:'Solo',bridge:'Pont',verse:'Couplet',outro:'Outro','pre-chorus':'Pré-refrain',transition:'Transition',climax:'Climax'};
const sectionLabels={intro:'Introduction',verse:'Couplet','pre-chorus':'Pré-refrain',chorus:'Refrain',bridge:'Pont',solo:'Solo',instrumental:'Instrumental',transition:'Transition',climax:'Climax',outro:'Outro',speech:'Paroles de présentation',crowd:'Public',applause:'Applaudissements',music:'Musique',unknown:'Non identifié'};
const key=c=>[c.kind,c.start,c.duration].join(':');
export function proposeClips(analysis,length=15){
 const d=analysis?.detail;
 if(!d||!Number.isInteger(length)||length<1||length>30||length>analysis.duration)return [];
 const out=[],rejected=new Set(d.rejected.map(key));
 function active(start,duration){
  const end=start+duration;
  if(start<0||end>analysis.duration)return false;
  if((d.sections||[]).some(s=>['speech','crowd','applause'].includes(s.label)&&s.start<end&&s.end>start))return false;
  const silence=d.silences.reduce((n,s)=>n+Math.max(0,Math.min(end,s.end)-Math.max(start,s.start)),0);
  return silence/duration<=.15&&!d.silences.some(s=>s.start<=start&&s.end>start||s.start<end&&s.end>=end);
 }
 function add(kind,starts,duration=length){
  for(const start of starts){
   const clip={kind,start,duration};
   if(active(start,duration)&&!rejected.has(key(clip))){out.push(clip);return;}
  }
 }
 const starts=(s,e,len=length)=>Array.from({length:Math.max(0,Math.floor(e)-Math.ceil(s)-len+1)},(_,i)=>Math.ceil(s)+i);
 for(const kind of ['easy','medium','hard']){
  const rows=analysis.candidates.filter(c=>c.difficulty===kind).sort((a,b)=>b.activity-a.activity);
  add(kind,rows.flatMap(c=>starts(c.start,c.start+c.duration)));
 }
 const manual=d.sections||[],sections=[...(analysis.structure?.segments||[]).filter(s=>!manual.some(m=>m.start<s.end&&m.end>s.start)),...manual];
 for(const kind of ['intro','chorus','instrumental','verse','bridge','solo','outro','pre-chorus']){
  const matches=sections.filter(s=>s.label===kind||(kind==='instrumental'&&s.label==='inst'));
  add(kind,matches.flatMap(s=>starts(s.start,s.end)));
 }
 if(!sections.some(s=>s.label==='intro')&&d.acousticStart>=0)add('intro',starts(d.acousticStart,Math.min(analysis.duration,d.acousticStart+length+5)));
 // Repetition suggests where to listen, NOT cultural familiarity.
 const repeated=analysis.candidates.filter(c=>c.repetition>=.85).sort((a,b)=>b.repetition-a.repetition);
 add('remarkable',repeated.flatMap(c=>starts(c.start,c.start+c.duration)));
 add('short',analysis.candidates.flatMap(c=>starts(c.start,c.start+c.duration,1)),1);
 return out;
}
export function analysisDetailMarkup(analysis,id,escape,locked=false){
 const d=analysis?.detail;
 if(!d)return '<p>Relancez l’analyse rapide pour obtenir la forme d’onde et les extraits ajustables.</p>';
 const stride=Math.ceil(d.waveform.length/180);
 const bars=Array.from({length:Math.ceil(d.waveform.length/stride)},(_,i)=>Math.max(...d.waveform.slice(i*stride,(i+1)*stride))).map(v=>'<span style="flex:1;background:currentColor;height:'+Math.max(2,v)+'%;opacity:.75"></span>').join('');
 const q=d.quality,profile=analysis.profile;
 return '<section class="control" data-analysis-detail="'+escape(id)+'"><h3>Éditeur d’extraits</h3><p class="mini">Analyse du '+escape(new Date(d.at).toLocaleDateString('fr-FR'))+' · moteur acoustique v'+d.version+' · début sonore '+(d.acousticStart<0?'indéterminé':d.acousticStart+' s')+' (en live, le public peut précéder la musique)</p>'+
 '<div data-detail-wave role="img" aria-label="Enveloppe sonore normalisée, de 0 à '+analysis.duration+' secondes" style="display:flex;align-items:center;gap:1px;height:60px;color:#27a8b8;background:#182837;padding:5px;border-radius:4px">'+bars+'</div><div style="display:flex;justify-content:space-between"><small>0 s</small><small>'+analysis.duration+' s</small></div><label>Position <input type="range" min="0" max="'+(analysis.duration-1)+'" value="0" data-detail-position></label><div data-detail-timeline></div>'+
 '<p>'+d.silences.length+' zone(s) de faible niveau · '+(d.acousticFingerprint?'Empreinte Chromaprint disponible':'Chromaprint non disponible')+(q?' · '+escape(q.codec)+' · '+Math.round(q.bitrate/1000)+' kb/s · '+q.sampleRate+' Hz · '+q.channels+' canal(aux)':'')+(profile?' · Indice de confiance tempo '+Math.round(profile.tempoConfidence*100)+' %':'')+(d.key?' · Tonalité estimée '+escape(d.key.key)+' '+(d.key.mode==='major'?'majeur':'mineur'):' · Tonalité indéterminée')+'</p>'+
 '<label>Durée des propositions <select data-detail-length>'+[1,3,5,10,15,20,30].filter(n=>n<=analysis.duration).map(n=>'<option '+(n===Math.min(15,analysis.duration)?'selected':'')+'>'+n+'</option>').join('')+'</select></label><div data-detail-proposals></div>'+
 '<div class="row"><label>Type <select data-detail-kind>'+Object.entries(labels).map(([v,n])=>'<option value="'+v+'" '+(v==='custom'?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Début (s) <input data-detail-start type="number" min="0" max="'+(analysis.duration-1)+'" step="1" value="0"></label><label>Durée (s) <input data-detail-duration type="number" min="1" max="30" step="1" value="'+Math.min(15,analysis.duration)+'"></label></div>'+
 '<div class="row"><button type="button" class="btn ghost" data-detail-action="listen">Écouter</button><button type="button" class="btn primary" data-detail-action="manual" '+(locked?'disabled':'')+'>Valider</button><button type="button" class="btn ghost" data-detail-action="rejected" '+(locked?'disabled':'')+'>Refuser</button><button type="button" class="btn ghost" data-detail-action="remove" '+(locked?'disabled':'')+'>Retirer la décision</button></div><audio controls data-detail-player hidden></audio><p data-detail-message role="status" aria-live="polite"></p><h4>Extraits validés / refusés</h4><div data-detail-manual></div><details><summary>Corriger la structure ou les bruits live</summary><p>Un repère manuel de public, d’applaudissements ou de présentation exclut la zone des nouvelles suggestions.</p><div class="row"><label>Section <select data-marker-label>'+Object.entries(sectionLabels).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label><label>Début (s) <input data-marker-start type="number" min="0" max="'+(analysis.duration-1)+'" step="1" value="0"></label><label>Fin (s) <input data-marker-end type="number" min="1" max="'+analysis.duration+'" step="1" value="'+Math.min(15,analysis.duration)+'"></label></div><button type="button" class="btn primary" data-marker-action="save" '+(locked?'disabled':'')+'>Enregistrer le repère</button><button type="button" class="btn ghost" data-marker-action="remove" '+(locked?'disabled':'')+'>Retirer ce repère manuel</button></details><p class="mini">Repères estimés, à vérifier à l’écoute. Les extraits personnalisés sont conservés sans changer les règles des jeux existants.</p></section>';
}
export function bindAnalysisDetail(panel,analysis,request,locked=false){
 if(!panel||!analysis?.detail)return;
 const el=s=>panel.querySelector(s),id=panel.dataset.analysisDetail;
 let detail=analysis.detail;
 const message=t=>el('[data-detail-message]').textContent=t;
 const position=start=>{el('[data-detail-start]').value=start;el('[data-detail-position]').value=start;};
 const fill=c=>{el('[data-detail-kind]').value=c.kind;position(c.start);el('[data-detail-duration]').value=c.duration;};
 const markerFill=s=>{el('[data-marker-label]').value=sectionLabels[s.label]?s.label:s.label==='inst'?'instrumental':'unknown';el('[data-marker-start]').value=Math.floor(s.start);el('[data-marker-end]').value=Math.min(analysis.duration,Math.ceil(s.end));position(Math.floor(s.start));el('[data-detail-duration]').value=Math.min(30,Math.max(1,Math.floor(s.end)-Math.floor(s.start)));};
 el('[data-detail-position]').addEventListener('input',e=>position(Number(e.target.value)));
 el('[data-detail-start]').addEventListener('input',e=>el('[data-detail-position]').value=e.target.value);
 el('[data-detail-wave]').addEventListener('click',e=>{const r=e.currentTarget.getBoundingClientRect();if(r.width)position(Math.max(0,Math.min(analysis.duration-1,Math.floor((e.clientX-r.left)/r.width*analysis.duration))));});
 const render=()=>{
  const length=Number(el('[data-detail-length]').value)||1;
  const list=(container,items)=>{
   container.replaceChildren();
   for(const c of items){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=labels[c.kind]+' · '+c.start+'–'+(c.start+c.duration)+' s'+(c.status?' · '+c.status:'');b.addEventListener('click',()=>fill(c));container.append(b);}
   if(!items.length)container.textContent='Aucun passage correspondant.';
  };
  const timeline=el('[data-detail-timeline]');timeline.replaceChildren();
  const manual=detail.sections||[];
  const sections=[...(analysis.structure?.segments||[]).map(s=>({...s,manual:false})),...manual.map(s=>({...s,manual:true}))].sort((a,b)=>a.start-b.start);
  for(const s of sections){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=(sectionLabels[s.label]||s.label)+' · '+s.start.toFixed(1)+'–'+s.end.toFixed(1)+' s · '+(s.manual?'manuel':'prédit');b.addEventListener('click',()=>markerFill(s));timeline.append(b);}
  list(el('[data-detail-proposals]'),proposeClips({...analysis,detail},length));
  list(el('[data-detail-manual]'),[...detail.manual.map(c=>({...c,status:'validé'})),...detail.rejected.map(c=>({...c,status:'refusé'}))]);
 };
 el('[data-detail-length]').addEventListener('change',render);
 panel.addEventListener('click',async e=>{
  const marker=e.target.closest('[data-marker-action]');
  if(marker){
   if(locked)return;
   const section={label:el('[data-marker-label]').value,start:el('[data-marker-start]').valueAsNumber,end:el('[data-marker-end]').valueAsNumber},decision=marker.dataset.markerAction;
   if(!Number.isInteger(section.start)||!Number.isInteger(section.end)||section.start<0||section.end<=section.start||section.end>analysis.duration){message('Les repères de section sont invalides.');return;}
   marker.disabled=true;
   try{await request('/api/library/music-studio','POST',{action:'section-review',localId:id,decision,section});let sections=(detail.sections||[]).filter(s=>decision==='remove'?!(s.start===section.start&&s.end===section.end&&s.label===section.label):!(s.start<section.end&&s.end>section.start));if(decision==='save')sections.push(section);detail={...detail,sections};render();message('Repère manuel enregistré.');}catch(error){message(error.message);}finally{marker.disabled=false;}
   return;
  }
  const action=e.target.closest('[data-detail-action]')?.dataset.detailAction;if(!action)return;
  const clip={kind:el('[data-detail-kind]').value,start:el('[data-detail-start]').valueAsNumber,duration:el('[data-detail-duration]').valueAsNumber};
  if(!Number.isInteger(clip.start)||!Number.isInteger(clip.duration)||clip.start<0||clip.duration<1||clip.duration>30||clip.start+clip.duration>analysis.duration){message('Les repères doivent rester dans la chanson (1 à 30 secondes).');return;}
  if(action==='listen'){const player=el('[data-detail-player]');player.src='/api/music/local/'+id+'/'+clip.start+'/'+clip.duration;player.hidden=false;try{await player.play();}catch{message('Écoute indisponible.');}return;}
  if(locked)return;
  const b=e.target.closest('button');b.disabled=true;
  try{
   await request('/api/library/music-studio','POST',{action:'clip-review',localId:id,decision:action,clip});
   detail={...detail,manual:detail.manual.filter(c=>key(c)!==key(clip)),rejected:detail.rejected.filter(c=>key(c)!==key(clip))};
   if(action!=='remove')detail[action].push(clip);
   render();message('Décision enregistrée.');
  }catch(error){message(error.message);}finally{b.disabled=false;}
 });
 render();
}
