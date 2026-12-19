// Preliminary inventory, not a guarantee of remote playback. The launch still
// verifies actual question audio and required game-specific visual resources.
export function musicPreflight(tracks,{required,eligible=()=>true,covers=false,screen=false}={}){
 const candidates=[...new Map(tracks.filter(eligible).map(track=>[track.id,track])).values()];
 const local=candidates.filter(t=>t.localFile).length;
 const known=candidates.filter(t=>t.preview?.preview||t.localFile);
 const remote=known.filter(t=>!t.localFile).length;
 const missingArtwork=candidates.filter(t=>!(t.artwork||t.preview?.artwork)).length;
 const missingPoster=candidates.filter(t=>screen&&!(t.gameWorkPoster||t.workPoster)).length;
 const rows=[
  {label:'Titres compatibles',status:candidates.length<required?'red':'green',detail:candidates.length+' titre(s) pour '+required+' nécessaire(s).'},
  {label:'MP3 locaux',status:local?'green':'orange',detail:local+' fichier(s) local(aux) accessible(s). Les extraits distants restent utilisables.'},
  {label:'Sources audio',status:known.length>=required?'green':'orange',detail:known.length+' source(s) connue(s), dont '+remote+' distante(s) ; '+(candidates.length-known.length)+' à rechercher. Lecture à vérifier au lancement.'},
  {label:'Pochettes',status:missingArtwork?'orange':'green',detail:missingArtwork?missingArtwork+' manquante(s)'+(covers?' ; quatre pochettes distinctes seront exigées par le jeu.':' ; visuels facultatifs.'): 'Pochettes référencées.'}
 ];
 if(screen)rows.push({label:'Affiches',status:missingPoster?'orange':'green',detail:missingPoster?missingPoster+' manquante(s) ; le jeu peut utiliser ses visuels de secours.':'Affiches référencées.'});
 const probes=[...new Set(known.map(t=>t.preview?.preview).filter(p=>/^\/api\/music\/(?:preview\/\d{1,20}|local\/[a-f0-9]{32}(?:\/\d{1,3})?)$/.test(p||'')))].slice(0,2);
 return {rows,probes};
}
