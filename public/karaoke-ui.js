import {lyricFrame} from './karaoke-lyrics.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,value='')=>`<button type="button" class="btn ghost" data-action="${action}" data-value="${value}">${label}</button>`;
export function karaokeHostMarkup(k,phase){
 if(!k||!k.active&&(k.compatible===false||k.reason==='Mécanique incompatible'))return '';
 const c=k.config,ready=['lobby','ready','reveal','finished'].includes(phase);
 if(k.active)return `<section class="karaoke-regie"><h2>On chante !</h2><p><strong data-karaoke-clock>—</strong> · ${k.requests} demandes · ${k.percent}%</p><p>Scores verrouillés · ${esc(k.quality)} · ${k.stopMode==='marker'?'Arrêt au repère':'Jusqu’à la fin du morceau'} ${esc(k.stopNotice||'')}</p><div class="row">${button('karaoke-extend','Arrêter à la fin du refrain','marker')}${button('karaoke-extend','Laisser chanter jusqu’à la fin','full')}${button('karaoke-stop','Arrêter maintenant')}</div></section>`;
 return `<section class="karaoke-regie"><div class="row"><strong>On chante !</strong><small>${esc(k.reason)}</small></div>${k.available&&phase==='playing'? `<progress max="100" value="${k.percent}"></progress><p>${k.requests}/${k.eligible} · ${k.percent}% ${k.threshold?'· seuil atteint':''}</p><div class="row">${k.status==='approved'?'Accepté · en attente de la fin des réponses':button('karaoke-start',k.allAnswered?'On chante ! · maintenant':'On chante ! · après les réponses')}${k.allAnswered?'':button('karaoke-start','Clore et chanter','force')}${button('karaoke-refuse','Refuser')}</div>`:''}${ready&&c?`<details><summary>Paramètres karaoké</summary><form data-karaoke-config><label><input type="checkbox" name="enabled" ${c.enabled?'checked':''}> Activé</label><label>Déclenchement<select name="mode">${[['manual','Manuel uniquement'],['approval','Validation animateur'],['auto','Automatique']].map(([v,n])=>`<option value="${v}" ${c.mode===v?'selected':''}>${n}</option>`).join('')}</select></label><div class="karaoke-settings-grid">${[['percent','Seuil (%)',1,100],['minimum','Minimum de joueurs',2,300],['every','Espacement (manches)',1,100]].map(([key,label,min,max])=>`<label>${label}<input type="number" name="${key}" min="${min}" max="${max}" value="${c[key]}"></label>`).join('')}</div>${button('karaoke-config','Enregistrer')}</form></details>`:''}</section>`;
}
export function karaokePlayerMarkup(k,active=false){
 if(!k)return '';
 if(active)return '<main class="phone-shell karaoke-phone"><section class="stage"><span class="eyebrow">LE GRAND SOIR</span><div class="karaoke-note">♫</div><h1>On chante !</h1><p>Suivez les paroles à la télévision.</p><p>Vos points sont enregistrés. Profitez du moment !</p></section></main>';
 if(!k.canRequest&&!k.requested)return '';
 return `<section class="karaoke-phone-request"><strong>On chante !</strong><progress max="100" value="${k.percent}"></progress><p>${k.requests} demandes · ${k.percent}%</p>${k.canRequest?button('karaoke-request','Je veux chanter !'):k.status==='refused'?'Demande refusée':k.status==='approved'?'Karaoké accepté · attendez le verdict':k.status==='finished'?'Moment de chant terminé':'Demande envoyée'}</section>`;
}
export const karaokeTVMarkup=()=>'<main class="karaoke-tv" data-karaoke-tv><div class="karaoke-lights"></div><header><span>LE GRAND SOIR</span><strong>ON CHANTE !</strong></header><section class="karaoke-lines"><div data-karaoke-current></div><div data-karaoke-next></div></section><footer>À VOUS DE CHANTER <span data-karaoke-clock></span></footer></main>';
export function updateKaraokeTV(root,k,now,escape=esc,energy=0){
 const node=root.querySelector('[data-karaoke-tv]');if(!node)return;
 const time=k.position+Math.max(0,now-k.startAt)/1000,frame=lyricFrame(k.lines||[],time);
 const current=node.querySelector('[data-karaoke-current]'),next=node.querySelector('[data-karaoke-next]');
 const line=frame.line,html=line?.words?.length?line.words.map(w=>`<span class="${time>=w.start?'sung':''}">${escape(w.text)}</span>`).join(''):line?escape(line.text):'♫';
 if(current.innerHTML!==html)current.innerHTML=html;
 current.classList.toggle('line-highlight',Boolean(line&&!line.words?.length));
 current.style.setProperty('--sung',Math.round(frame.progress*100)+'%');
 next.textContent=frame.next?.text||'';
 node.style.setProperty('--music-energy',String(Math.max(0,Math.min(1,energy))));
 node.querySelector('[data-karaoke-clock]').textContent=Math.max(0,Math.ceil((k.endAt-now)/1000))+' s';
}
