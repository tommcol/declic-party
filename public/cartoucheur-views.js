// Interface cartoucheur : présentation isolée, état partagé dans app.js.
export function cartoucheurPairingMarkup(context,...args){
 const {}=context;
 return (function cartoucheurPairingMarkup(){return `<main class="cartoucheur-shell cartoucheur-pair-shell"><header class="cartoucheur-head"><div class="cartoucheur-brand"><span class="cartoucheur-mark">DP</span><div><small>DÉCLIC PARTY · LE GRAND SOIR</small><h1>Cartoucheur</h1></div></div></header><section class="cartoucheur-pair-card"><p class="cartoucheur-eyebrow">COMMANDE SUR TABLETTE</p><h2>Associer cette tablette</h2><p>Recopiez le code unique affiché dans la régie. L’adresse de cette page peut rester dans vos favoris.</p><label>Code cartoucheur<input id="cartoucheur-code" inputmode="text" autocomplete="off" maxlength="19" placeholder="Ex. ABCD2345-KLMNPQRST2"></label><button class="btn primary full" data-action="cartoucheur-connect">Associer la tablette</button><p class="cartoucheur-pair-status" role="status" aria-live="polite"></p></section><div class="cartoucheur-toast" aria-live="polite"></div></main>`;})(...args);
}

export function cartoucheurMarkup(context,...args){
 const {CARTOUCHEUR_BANKS,CARTOUCHEUR_PAGE_SIZE,CARTOUCHEUR_SAMPLES,cartoucheurAssets,cartoucheurBank,cartoucheurBuiltins,cartoucheurEdit,cartoucheurLocal,cartoucheurPage,cartoucheurPairingMarkup,cartoucheurToken,connected,esc,room}=context;
 return (function cartoucheurMarkup(){
 if(!cartoucheurLocal&&(!room||!cartoucheurToken))return cartoucheurPairingMarkup();
 const sounds=cartoucheurAssets.filter(x=>x.kind==='sound'),visuals=cartoucheurAssets.filter(x=>x.kind==='visual');
 const assetButton=(asset,kind)=>`<button class="cartoucheur-button cartoucheur-custom" data-action="cartoucheur-fire" data-kind="${kind}" data-id="${esc(asset.id)}" title="${esc(asset.name)}">${kind==='visual'&&asset.url?`<img src="${esc(asset.url)}" alt="">`:''}<span>${esc(asset.name)}</span>${cartoucheurEdit?`<i data-action="cartoucheur-remove" data-value="${esc(asset.id)}" aria-label="Supprimer">×</i>`:''}</button>`;
 const soundsInBank=cartoucheurBank==='standard'?cartoucheurBuiltins.sound:Object.entries(CARTOUCHEUR_SAMPLES)
  .filter(([,sample])=>(sample[2]||'kenney')===cartoucheurBank).map(([cue,[label]])=>[cue,label]);
 const pageCount=Math.ceil(soundsInBank.length/CARTOUCHEUR_PAGE_SIZE);
 const pageStart=cartoucheurPage*CARTOUCHEUR_PAGE_SIZE;
 const bankPage=soundsInBank.slice(pageStart,pageStart+CARTOUCHEUR_PAGE_SIZE);
 const bankNav=pageCount>1?`<nav class="cartoucheur-pages" aria-label="Pages de la banque sonore">
  <button class="cartoucheur-tool" data-action="cartoucheur-page" data-value="-1" aria-label="Page précédente" ${cartoucheurPage===0?'disabled':''}>‹</button>
  <span aria-live="polite">${cartoucheurPage+1} / ${pageCount}</span>
  <button class="cartoucheur-tool" data-action="cartoucheur-page" data-value="1" aria-label="Page suivante" ${cartoucheurPage+1>=pageCount?'disabled':''}>›</button>
 </nav>`:'';
 const built=kind=>(kind==='sound'?bankPage:cartoucheurBuiltins.visual).map(([value,label])=>`<button class="cartoucheur-button" data-action="cartoucheur-fire" data-kind="${kind}" data-value="${value}"><span class="cartoucheur-icon">${kind==='sound'?'♪':'✦'}</span><span>${label}</span></button>`).join('');
 return `<main class="cartoucheur-shell">
  <header class="cartoucheur-head"><div class="cartoucheur-brand"><span class="cartoucheur-mark">DP</span><div><small>DÉCLIC PARTY · LE GRAND SOIR</small><h1>Cartoucheur</h1></div></div><div class="cartoucheur-tools"><span class="cartoucheur-status">${cartoucheurLocal?'Ordinateur de régie':connected?'Connecté à la soirée':'Connexion…'}</span><button class="cartoucheur-tool" data-action="cartoucheur-edit" aria-pressed="${cartoucheurEdit}">${cartoucheurEdit?'Terminer':'Modifier'}</button><button class="cartoucheur-tool" data-action="cartoucheur-fullscreen">⛶</button></div></header>
  <div class="cartoucheur-layout">
   <section class="cartoucheur-section sound"><div class="cartoucheur-section-head"><div><small>01 · À ENTENDRE</small><h2>Effets sonores</h2></div><select class="cartoucheur-bank" aria-label="Banque sonore">
    ${Object.entries(CARTOUCHEUR_BANKS).map(([id,label])=>`<option value="${id}"${cartoucheurBank===id?' selected':''}>${label}</option>`).join('')}
   </select><label class="cartoucheur-add">＋ Ajouter un son<input type="file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" data-cart-upload="sound"></label></div><div class="cartoucheur-grid">${built('sound')}${sounds.map(a=>assetButton(a,'sound')).join('')}</div><footer class="cartoucheur-note"><span>Le son suit la sortie choisie dans la régie.</span>${bankNav}</footer></section>
   <div class="cartoucheur-divider"></div>
   <section class="cartoucheur-section visual"><div class="cartoucheur-section-head"><div><small>02 · À VOIR</small><h2>Effets visuels</h2></div><label class="cartoucheur-add">＋ Ajouter un visuel<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-cart-upload="visual"></label></div><div class="cartoucheur-grid">${built('visual')}${visuals.map(a=>assetButton(a,'visual')).join('')}</div><p class="cartoucheur-note">Les visuels apparaissent sur l’écran TV.</p></section>
  </div><div class="cartoucheur-toast" aria-live="polite"></div></main>`;
})(...args);
}
