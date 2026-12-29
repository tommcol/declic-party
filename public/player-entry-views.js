const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const avatarCollections=[
 ['Les icônes du studio',[
  ['🪩','Boule disco'],['📼','Cassette'],['🔊','Enceinte'],['🎸','Guitare'],
  ['🎙️','Micro'],['🎧','Casque'],['📻','Radio'],['🎹','Clavier']
 ]],
 ['Les instruments',[
  ['🥁','Batterie'],['🎷','Saxophone'],['🎺','Trompette'],['🎻','Violon'],
  ['🪗','Accordéon'],['🪕','Banjo'],['🪘','Congas'],['🪇','Maracas']
 ]],
 ['Les stars du festival',[
  ['🕺','Danseur disco'],['💃','Danseuse de salsa'],['🤖','Robot DJ'],['👽','DJ cosmique'],
  ['🦄','Licorne pop'],['🦊','Renard rock'],['🐙','Poulpe percussionniste'],['🦜','Perroquet tropical']
 ]],
 ['Les coulisses du cinéma',[
  ['🎬','Clap'],['📽️','Projecteur'],['🍿','Pop-corn'],['🎭','Masques'],
  ['🎞️','Pellicule'],['🎩','Magicien'],['👻','Fantôme'],['🕵️','Détective']
 ]],
 ['Les effets de scène',[
  ['⚡','Éclair'],['🔥','Flamme'],['🚀','Fusée'],['🌈','Arc-en-ciel'],
  ['⭐','Étoile'],['🛸','Soucoupe'],['🎆','Feu d’artifice'],['🎉','Canon à confettis']
 ]]
];
export const showAvatars=avatarCollections.flatMap(([collection,avatars],group)=>
 avatars.map(([icon,name])=>({icon,name,group}))
);
export function avatarBadge(player){
 const avatar=showAvatars[player?.avatar];
 return avatar?`<span class="show-avatar" data-avatar="${player.avatar}" data-collection="${avatar.group}"${player.id?` data-avatar-player="${esc(player.id)}"`:''} role="img" aria-label="${avatar.name}">${avatar.icon}</span>`:'';
}
function avatarPicker(){
 return `<fieldset class="avatar-picker"><legend>Votre avatar · 40 choix</legend>
   <label><input type="radio" name="avatar" value="random" checked><span>Au hasard</span></label>
   ${avatarCollections.map(([name],group)=>`<details ${group===0?'open':''}>
    <summary>${name}</summary><div class="avatar-grid">
    ${showAvatars.map((avatar,index)=>avatar.group===group?
     `<label><input type="radio" name="avatar" value="${index}" aria-label="${avatar.name}"><span>${avatarBadge({avatar:index})}<small>${avatar.name}</small></span></label>`:'').join('')}
    </div></details>`).join('')}
 </fieldset>`;
}
export function joinScreen(room,joinMessage=''){
 return `<main class="phone-shell player-entry">
  <img class="join-logo" src="/grand-soir-logo.webp" alt="Déclic Party — Grand Soir" width="200" height="113">
  <section class="joincard">
   <h1>Rejoindre la soirée</h1>
   <form id="join-form" aria-describedby="join-message">
    <p id="join-message" role="status" aria-atomic="true">${esc(joinMessage)}</p>
    <label class="field-label" for="join-code">Code de la soirée</label>
    <input id="join-code" name="code" required minlength="8" maxlength="8" autocapitalize="characters" spellcheck="false" placeholder="EX. ABCD2345" value="${esc(room||'')}" autocomplete="off">
    <label class="field-label" for="join-name">Pseudo affiché sur la TV</label>
    <input id="join-name" name="name" required maxlength="24" placeholder="Ex. Renard rock" autocomplete="nickname">
    <details class="join-avatars"><summary>Mon avatar <strong data-avatar-label>Au hasard</strong></summary>${avatarPicker()}</details>
    <button class="btn primary full" type="submit">Rejoindre la soirée →</button>
   </form>
  </section>
  <p class="caption">Gardez cette page ouverte. Le son est diffusé dans la salle.</p>
 </main>`;
}
export function readPlayerSession(code){
 if(!code)return null;
 const key='declic.player.'+code;
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(key));}catch{}
 if(!saved){
  try{saved=JSON.parse(sessionStorage.getItem(key));}catch{}
 }
 return typeof saved?.id==='string'&&typeof saved?.token==='string'?saved:null;
}
