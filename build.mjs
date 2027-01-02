import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {CARTOUCHEUR_SAMPLES,cartoucheurSampleUrl} from './public/spectacle.js';
import {STAGE_ACCENT_FILES} from './public/show-sound.js';
const files=['index.html','system-update.js','style.css','screen.js','player-entry.js','player-entry-views.js','player-render.js','player-games.js','player-survival.js','player-timeline.js','player-bingo.js','player-battle.js','player-vinyl.js','host-views.js','host-commands.js','tv-views.js','cartoucheur-views.js','realtime.js','app.js','invitation-address.js','av-runtime.js','host-navigation.js','selection-plan.js','preflight-music.js','diagnostic-report.js','qcm-verdict.js','rule-demo.js','engine.js','karaoke.js','karaoke-ui.js','singing.js','singing-host.js','singing.css','karaoke-editor.js','karaoke-lyrics.js','audio.js','media-store.js','catalog-display.js','catalog.js','qrcode.js','music-library.js','music-desk.js','music-workspace.js','music-drop.js','music-card-artwork.js','music-resources.js','music-library-browser.js','music-quality.js','music-series.js','music-automation.js','music-smart.js','music-versions.js','music-cover-pairs.js','music-live-curation.js','music-studio.js','music-studio-home.js','music-studio-state.js','music-analysis-detail.js','work-posters.js','work-posters-editor.js','screen-titles.js','deferred-module.js','tyrolien-ui.js','roulette.js','teams.js','team-ui.js','show.js','show-shared.js','show-tv.js','show-audio.js','show-motion.js','show-cinema.js','show-events.js','show-props.js','show-sound.js','show-finale.js','show-broadcast.js','spectacle.js','show.css','host-home.css','grand-soir-waiting.css','grand-soir-waiting.js','tyrolien-3d.html','tyrolien-3d.css','tyrolien-3d.js','tyrolien-3d-motion.js','tyrolien-3d-rig.js','tyrolien-tv-shot.js','tyrolien-tv-renderer.js','vendor/three.module.min.js'];
files.push('laboratoire.html','laboratoire.css','laboratoire.js','alpine-scene.js','alpine-demo.js','studio-scene.js');
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8'};
const assets={};for(const f of files)assets['/'+f]={body:await readFile(new URL('public/'+f,import.meta.url),'utf8'),type:types[f.split('.').pop()]};
assets['/alpine-rules.js']={body:await readFile(new URL('src/tyrolien.js',import.meta.url),'utf8'),type:types.js};
for(const file of ['tyrolien-plateau.webp','jeux-plateaux.webp','grand-soir.webp','grand-soir-salon.webp','grand-soir-univers.webp','une-seconde-plateau.webp','studio-tv.webp','grand-soir-logo.webp','fonts/barlow.woff','fonts/dm.woff'])assets['/'+file]={
 body:(await readFile(new URL('public/'+file,import.meta.url))).toString('base64'),
 type:file.endsWith('.woff')?'font/woff':'image/webp',base64:true
};
for(const path of new Set([...Object.keys(CARTOUCHEUR_SAMPLES).map(cartoucheurSampleUrl),...STAGE_ACCENT_FILES.map(file=>'/cartoucheur-audio/'+file)])){
 assets[path]={body:(await readFile(new URL('public'+path,import.meta.url))).toString('base64'),type:'audio/ogg',base64:true};
}
// The five stage paintings and six team mascots are bundled locally.
for(const name of [...[0,1,2,3,4,5].flatMap(n=>['lab-'+n+'.webp','portrait-'+n+'.webp']),...[5,6,7,8,9].map(n=>'mountain-'+n+'.webp'),...Array.from({length:6},(_,i)=>['actor-'+i+'.webp',...['fear','ready','relief'].map(e=>'face-'+i+'-'+e+'.webp')]).flat()]){
 const file='tyrolien-art/'+name;
 assets['/'+file]={body:(await readFile(new URL('public/'+file,import.meta.url))).toString('base64'),type:'image/webp',base64:true};
}
for(const game of ['blind','bingo','timeline','covers','coversQuiz','survival','chain']){
 for(const ext of ['.webp','-small.webp','.ogg']){
  const file='lab/'+game+ext;
  assets['/'+file]={body:(await readFile(new URL('public/'+file,import.meta.url))).toString('base64'),type:ext==='.ogg'?'audio/ogg':'image/webp',base64:true};
 }
}
const motionHtml=await readFile(new URL('motion-studio/site/index.html',import.meta.url),'utf8');
const motionHashes=[...motionHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match=>"'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'");
assets['/motion-studio/']={body:motionHtml,type:types.html,scriptHashes:motionHashes};
for(const name of ['arena.webp','atmosphere.webm','blind.webp','chain.webp','chrono.webp','cinema.webp','disco.webp','duel.webp','grand.webp','pulse.webp','tyrolien.webp','vinyl.webp']){
 assets['/motion-studio/media/'+name]={body:(await readFile(new URL('motion-studio/site/media/'+name,import.meta.url))).toString('base64'),type:name.endsWith('.webm')?'video/webm':'image/webp',base64:true};
}
await writeFile(new URL('src/assets.generated.js',import.meta.url),'export const ASSETS = '+JSON.stringify(assets)+';\n');
// Deployable single-module bundle. No build dependency or secret is needed.
let worker=await readFile(new URL('src/worker.js',import.meta.url),'utf8');
worker=worker.replace(/^import .*from .*\/public\/engine\.js.*$/m,'').replace("import {musicRoute,libraryPreviews,deezerLibraryPlaylist,deezerLibraryMetadata,deezerDiscovery,deezerDiscoveryTrack,libraryPreviewMatch,resolveManualDeezerTrack,deezerVersionPreviews,resolveDeezerPlaylist} from './catalog.js';",'').replace("import {ASSETS} from './assets.generated.js';",'');
worker=worker.replace("import {MusicLibrary,libraryRouteParams} from './library.js';",'').replace('export {MusicLibrary};','');
worker=worker.replace(/^import .*from '\.\/music-card-artwork\.js';$/m,'');
const cardArtwork=(await readFile(new URL('src/music-card-artwork.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const screenTitles=(await readFile(new URL('public/screen-titles.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const libraryMaster=(await readFile(new URL('src/library-master.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const libraryScreenWorks=(await readFile(new URL('src/library-screen-works.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const libraryCorrections=(await readFile(new URL('src/library-corrections.js',import.meta.url),'utf8')).replace(/^export /gm,'')+'\n'+(await readFile(new URL('public/music-cover-pairs.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const musicClassification=(await readFile(new URL('src/music-classification.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const verification=(await Promise.all(['src/music-verification.js','src/music-verification-runner.js','src/music-related-recording.js'].map(path=>readFile(new URL(path,import.meta.url),'utf8')))).map(source=>source.replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
worker=worker.replace(/^import .*from '\.\/music-(?:verification(?:-runner)?|related-recording)\.js';$/gm,'').replace(/^import .*from '\.\.\/public\/screen-titles\.js';$/gm,'');
const smart=(await readFile(new URL('src/music-smart.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const library=(await readFile(new URL('src/library.js',import.meta.url),'utf8'))
 .replace(/^import .*;$/gm,'');
worker=worker.replace(/^import .*(roulette|teams|spectacle)\.js.*$/gm,'');
worker=worker.replace(/^import .*from '\.\/tyrolien-(room|game).js';$/gm,'');
const tyrolien=(await Promise.all(['public/roulette.js','public/teams.js','public/music-source.js','public/spectacle.js','src/tyrolien.js','src/tyrolien-room.js','src/tyrolien-game.js'].map(
 path=>readFile(new URL(path,import.meta.url),'utf8')
))).map(source=>source.replace(/^import .*;$/gm,'').replace(/^export /gm,'')).join('\n');
worker=worker.replace(/^import .*from '\.\/deezer-enrichment\.js';$/m,'');
const enrichment=(await readFile(new URL('src/deezer-enrichment.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const credits=(await readFile(new URL('src/music-credits.js',import.meta.url),'utf8')).replace(/^export /gm,'');
const catalog=(await readFile(new URL('src/catalog.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replaceAll('export ','');
const versions=(await readFile(new URL('public/music-live-curation.js',import.meta.url),'utf8')).replace(/^export /gm,'')+'\n'+(await readFile(new URL('public/music-versions.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replace(/^export /gm,'');
worker=worker.replace(/^import .*from '\.\.\/public\/karaoke\.js';$/m,'');
const karaoke=(await readFile(new URL('public/karaoke.js',import.meta.url),'utf8')).replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const engine=(await readFile(new URL('public/engine.js',import.meta.url),'utf8')).split('export const DEMO=')[0].replace(/^import .*;$/gm,'').replaceAll('export ','');
await mkdir(new URL('dist/',import.meta.url),{recursive:true});
const bundle='const ASSETS='+JSON.stringify(assets)+';\n'+versions+'\n'+engine+'\n'+karaoke+'\n'+enrichment+'\n'+credits+'\n'+catalog+'\n'+tyrolien+'\nconst LIBRARY_REVISION='+JSON.stringify(createHash('sha256').update(libraryMaster).update(libraryScreenWorks).update(libraryCorrections).digest('hex').slice(0,12))+';\n'+screenTitles+'\n'+libraryMaster+'\n'+libraryScreenWorks+'\n'+libraryCorrections+'\n'+musicClassification+'\n'+cardArtwork+'\n'+verification+'\n'+smart+'\n'+library+'\n'+worker;
export async function buildLocal(){
 const localLogo=(await readFile(new URL('public/grand-soir-logo-screen.webp',import.meta.url))).toString('base64');
 const localBundle=bundle.replace("import { DurableObject } from 'cloudflare:workers';",
  "import { DurableObject, WebSocketRequestResponsePair } from '../local/runtime.mjs';")
  .replace('export default {','export default {localAssets:ASSETS,')+'\nASSETS["/grand-soir-logo-screen.webp"]='+JSON.stringify({body:localLogo,type:'image/webp',base64:true})+';\n';
 const target=new URL('dist/local-worker.mjs',import.meta.url);
 const temporary=new URL('dist/local-worker-'+randomUUID()+'.tmp',import.meta.url);
 await writeFile(temporary,localBundle);
 await rename(temporary,target);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 await writeFile(new URL('dist/worker.mjs',import.meta.url),bundle);
 console.log('Built Déclic ! — '+Object.keys(assets).length+' assets, standalone Worker bundle.');
}




