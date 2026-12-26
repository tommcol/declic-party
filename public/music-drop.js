function encode(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.onerror=()=>reject(Error('Lecture impossible'));
  reader.readAsDataURL(file);
 });
}
export function openMp3Import(box,request,e,refresh){
 const modal=document.createElement('dialog');
 modal.className='music-drop';
 modal.innerHTML=`<h2>Importer des MP3</h2>
 <label class="dropzone">Dépose tes MP3 ici ou sélectionne les fichiers
 <input type="file" multiple accept=".mp3,audio/mpeg"></label>
 <p>23 Mo maximum par titre. Le studio utilise le titre et l’artiste inscrits dans le fichier et garde une copie locale.</p>
 <div class="files"></div>
 <label hidden><input type="checkbox"> Je suis autorisé à rechercher et utiliser les paroles des titres choisis pour le karaoké.</label>
 <p role="status"></p><button>Fermer</button> <button class="gold" disabled>Importer</button>`;
 box.append(modal);modal.showModal();
 const [close,start]=modal.querySelectorAll('button'),[input,rights]=modal.querySelectorAll('input');
 const rows=modal.querySelector('.files'),notice=modal.querySelector('[role=status]');
 let files=[],busy=false,changed=false;
 modal.oncancel=ev=>{if(busy)ev.preventDefault()};
 modal.onclose=()=>{modal.remove();if(changed)refresh()};
 close.onclick=()=>modal.close();
 function load(values){
  if(busy)return;
  files=Array.from(values);
  rows.innerHTML=files.map(f=>'<div><span>'+e(f.name)+'</span><label>Karaoké <select><option value="no">Non</option><option value="yes">Oui</option></select></label><output></output></div>').join('');
  start.disabled=!files.length;rights.parentNode.hidden=true;notice.textContent='';
 }
 rows.onchange=()=>rights.parentNode.hidden=!rows.querySelector('option[value=yes]:checked');
 input.onchange=()=>load(input.files);
 modal.ondragover=ev=>ev.preventDefault();
 modal.ondrop=ev=>{ev.preventDefault();load(ev.dataTransfer.files)};
 start.onclick=async()=>{
  if(!rights.parentNode.hidden&&!rights.checked){notice.textContent='Confirme les droits pour préparer les paroles.';return}
  busy=true;
  for(const el of modal.querySelectorAll('input,button,select'))el.disabled=true;
  let ok=0;
  for(const [i,file] of files.entries()){
   const row=rows.children[i],status=row.querySelector('output');
   notice.textContent='Import '+(i+1)+' / '+files.length;
   try{
    if(!/\.mp3$/i.test(file.name)||!file.size||file.size>23*1024**2)throw Error('Format ou taille incorrecte.');
    const data=await request('/api/library/music-studio','POST',{action:'upload-track',bytes:await encode(file)});
    changed=true;
    if(data.conflicts?.length)throw Error('Doublon ou association à vérifier');
    ok++;status.textContent='✓ '+data.title+' · '+data.artist;
    if(row.querySelector('select').value==='yes'){
     try{
      const info=await request('/api/library/music-studio','POST',{action:'analyze',localId:data.localId});
      if(info.error||info.paused)throw Error(info.error||'Analyse suspendue');
      const api='/api/library/karaoke',args={localId:data.localId,authorized:true};
      const current=await request(api+'?localId='+data.localId);
      if(current.status!=='Paroles manquantes'){status.textContent+=' · '+current.status;continue}
      const found=await request(api,'POST',{...args,action:'lookup'});
      if(!found.found){status.textContent+=' · Paroles à ajouter';continue}
      await request(api,'POST',{...args,lines:found.lines,duration:found.duration,source:found.source,validated:false,replaceValidated:false});
      status.textContent+=' · Synchronisation à vérifier';
     }catch(err){status.textContent+=' · Karaoké à terminer : '+err.message}
    }
   }catch(err){status.textContent=err.message}
  }
  notice.textContent=ok+' / '+files.length+' titres associés. Modifie les paroles dans Karaoké.';
  busy=false;close.disabled=false;start.hidden=true;modal.ondrop=ev=>ev.preventDefault();
 };
}
