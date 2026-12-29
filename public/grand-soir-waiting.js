import {gameStatus} from './host-navigation.js';

export const GRAND_SOIR_LOGO='/grand-soir-logo.webp';
export const LOGO_ALT='Déclic Party — Grand Soir';

// A prepared empty room is not a game. Explicit public sequences (rules,
// cast, wheel, teams or ceremony) remain on air. Never infer activity from
// host navigation, connection quality or the absence of an audio clip.
export function shouldShowWaiting(game,{wheel,ceremony,preview}={}){
 if(wheel||ceremony||game?.karaoke?.active||game?.teamPlan?.gather||game?.teamPlan?.open)return false;
 const status=gameStatus(game);
 if(status==='finished')return preview?.stage==='welcome';
 if(status!=='empty')return false;
 return !['rules','world','cast'].includes(preview?.stage);
}

export function waitingMarkup(controls=''){
 const particles=Array.from({length:22},(_,i)=>'<i style="--x:'+((i*137+113)%100)+'%;--y:'+((i*73+11)%88)+'%;--delay:-'+(i*1.7%15).toFixed(2)+'s;--duration:'+(10+i%6)+'s"></i>').join('');
 const bars=Array.from({length:31},(_,i)=>'<i style="--height:'+(20+Math.round(75*Math.sin((i+1)*1.7)**2))+'%;--delay:-'+((i*0.19)%2).toFixed(2)+'s;--duration:'+(1.6+i%5*.25)+'s"></i>').join('');
 return '<main class="grand-soir-waiting" aria-label="Déclic Party — Grand Soir"><div class="gs-wait-architecture" aria-hidden="true"><div class="gs-wait-halo"></div><div class="gs-wait-floor"></div><div class="gs-wait-footlights"></div><span class="gs-wait-beam gs-wait-beam-left"></span><span class="gs-wait-beam gs-wait-beam-right"></span><span class="gs-wait-beam gs-wait-beam-inner-left"></span><span class="gs-wait-beam gs-wait-beam-inner-right"></span><div class="gs-wait-particles">'+particles+'</div></div><div class="gs-wait-logo"><img src="'+GRAND_SOIR_LOGO+'" alt="'+LOGO_ALT+'" width="1671" height="941"><span aria-hidden="true" class="gs-wait-sheen"></span></div><div class="gs-wait-equalizer" aria-hidden="true">'+bars+'</div><div class="gs-arrivals" role="status"></div><div hidden>'+controls+'</div></main>';
}

// An invitation is meaningful only when the TV has received an actual phone room.
export function tvInvitationMode(game,{room,waiting=false,preview,wheel,ceremony}={}){
 if(!room||game?.mode!=='phone')return null;
 if(waiting)return 'waiting';
 if(['rules','world'].includes(preview?.stage)&&!wheel&&!ceremony)return 'rules';
 if(game.tvInvitation&&!['lobby','finished'].includes(game.phase))return 'manual';
 return null;
}
