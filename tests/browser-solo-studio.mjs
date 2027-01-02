import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-solo-ui-'));
const runtime={worker,PartyRoom,MusicLibrary};
let practice,live,browser;
async function listen(app){app.server.listen(0,'127.0.0.1');await once(app.server,'listening');return app.server.address().port;}
try{
 const mp3=join(dir,'MP3'),share=join(dir,'Shared');await mkdir(mp3);await mkdir(share);
 practice=createLocalServer(runtime,join(dir,'practice'),{active:true,livePort:1});const port=await listen(practice);
 live=createLocalServer(runtime,join(dir,'live'),{port});const livePort=await listen(live);
 const origin='http://127.0.0.1:'+livePort;
 browser=await chromium.launch({args:['--disable-gpu'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(origin);
 // La bibliothèque donne accès au tableau de bord avancé.
 const queuePattern='**/api/library/automation?compact=1';
 await page.route(queuePattern,route=>route.fulfill({json:{tasks:[{id:'test-result',kind:'verify',status:'done',libraryBatch:{label:'7 Seconds'},job:{cursor:2,queueLength:2,scopeCount:2,processed:6,total:6,recovered:4,review:2,failed:0}}]}}));
 await page.locator('[data-action="music-hub"]').click();
 await page.locator('.mdesk tbody tr').first().waitFor();
 assert.equal(await page.locator('.mdesk [data-do="alpha"]').count(),28);
 await page.locator('.mdesk [data-library-queue] summary').filter({hasText:'7 Seconds'}).waitFor();
 assert.match(await page.locator('.mdesk [data-library-queue] summary').innerText(),/2\/2 titres · 6\/6 contrôles/);
 // At both desktop resolutions the table is the only scrolling surface.
 for(const viewport of [{width:1280,height:720},{width:1920,height:1080}]){
  await page.setViewportSize(viewport);
  const layout=await page.evaluate(()=>{
   const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};
   const scroll=document.querySelector('.mrows');
   return {pageHeight:document.documentElement.scrollHeight,viewport:innerHeight,rowHeight:scroll.clientHeight,scrollHeight:scroll.scrollHeight,header:rect('.mdesk header'),tableHead:rect('.mdesk thead'),reader:rect('.mdesk footer'),queue:rect('.mdesk [data-library-queue]')};
  });
  assert.ok(layout.pageHeight<=layout.viewport+1,JSON.stringify(layout));
  assert.ok(layout.rowHeight>100&&layout.scrollHeight>layout.rowHeight,JSON.stringify(layout));
  assert.ok(layout.header.top>=0&&layout.reader.bottom<=viewport.height&&layout.queue.bottom<=viewport.height,JSON.stringify(layout));
  await page.locator('.mrows').evaluate(el=>el.scrollTop=500);
  const fixed=await page.evaluate(()=>({head:document.querySelector('.mdesk th').getBoundingClientRect().top,table:document.querySelector('.mrows').getBoundingClientRect().top,y:scrollY,footer:document.querySelector('.mdesk footer').getBoundingClientRect().bottom}));
  assert.ok(Math.abs(fixed.head-fixed.table)<=3&&fixed.y===0&&Math.abs(fixed.footer-layout.reader.bottom)<=1,JSON.stringify(fixed));
 }
 await page.locator('.mdesk [data-library-queue] summary').click();
 await page.locator('.mdesk .music-queue-content').getByText('4 confirmés · 2 à vérifier · 0 échecs').waitFor();
 await page.locator('.mdesk [data-library-queue] summary').click();
 await page.unroute(queuePattern);
 await page.setViewportSize({width:1440,height:900});

 // L'écran de configuration reste accessible et ne révèle jamais la clé saisie.
 await page.getByRole('button',{name:'Clés API',exact:true}).click();
 const providers=page.getByRole('dialog');
 await providers.getByText('Prêt.',{exact:true}).waitFor();
 assert.equal(await providers.locator('[name=acoustid]').getAttribute('type'),'password');
 assert.equal(await providers.locator('[name=tmdb]').getAttribute('type'),'password');
 await providers.locator('[name=acoustid]').fill('fake-acoustic');
 await providers.locator('[name=tmdb]').fill('fake.token');
 await providers.getByRole('button',{name:'Enregistrer'}).click();
 await providers.getByText('Configuration enregistrée.',{exact:false}).waitFor();
 assert.equal(await providers.locator('[name=acoustid]').inputValue(),'');
 assert.equal(await providers.locator('[name=tmdb]').inputValue(),'');
 await providers.getByRole('button',{name:'Fermer'}).click();
 await page.getByRole('button',{name:'Clés API',exact:true}).click();
 await providers.getByText('Prêt.',{exact:true}).waitFor();
 assert.equal(await providers.getByText('Clé enregistrée',{exact:false}).count(),2);
 await providers.locator('[name=remove-acoustid]').check();
 await providers.locator('[name=remove-tmdb]').check();
 await providers.getByRole('button',{name:'Enregistrer'}).click();
 await providers.getByText('Configuration enregistrée.',{exact:false}).waitFor();
 assert.equal(await providers.getByText('À configurer',{exact:false}).count(),3);
 await providers.getByRole('button',{name:'Fermer'}).click();

 await page.locator('.mdesk input[aria-label="Recherche musicale"]').fill('californication');
 await page.locator('.mdesk tbody').getByText('Californication',{exact:true}).first().waitFor();
 await page.locator('[data-gap]').selectOption('lyrics');
 assert.equal(await page.locator('.mdesk tbody tr').count(),0);
 await page.locator('[data-gap]').selectOption('');
 const calRows=page.locator('.mdesk tbody tr');
 const count=await calRows.count();assert.ok(count>0);
 await page.locator('.mdesk [data-do="complete"]').click();
 const treatment=page.locator('dialog.ms-window[open]');
 assert.match(await treatment.innerText(),new RegExp(count+' titre'));
 await treatment.getByRole('button',{name:'Fermer'}).click();
 const selected=calRows.first().locator('[data-do="pick"]');await selected.check();
 await page.locator('.mdesk [data-do="complete"]').click();
 assert.match(await treatment.innerText(),/1 titre/);
 await treatment.getByRole('button',{name:'Fermer'}).click();
 await selected.uncheck();
 // The exact filtered/selected scope is sent, never the whole catalogue.
 await page.locator('.mdesk input[aria-label="Recherche musicale"]').fill('');
 const nine=await page.locator('.mdesk [data-do="pick"]').evaluateAll(els=>els.slice(0,9).map(el=>el.value));
 for(const id of nine)await page.locator('.mdesk [data-do="pick"][value="'+id+'"]').check();
 let submitted;
 await page.route('**/api/library/automation',async route=>{
  const data=route.request().postDataJSON();
  if(data?.action==='enqueue-library'){submitted=data;return route.fulfill({json:{tasks:[],enqueueResult:{added:1}}});}
  return route.continue();
 });
 await page.locator('.mdesk [data-do="complete"]').click();await treatment.getByText('9 titre(s)').waitFor();await treatment.getByRole('button',{name:'Lancer'}).click();
 await treatment.waitFor({state:'detached'});assert.deepEqual(new Set(submitted.ids),new Set(nine));assert.equal(submitted.scope,'selection');
 for(const kind of ['retry','relations']){
  await page.locator('.mdesk [data-do="complete"]').click();
  await treatment.locator('[data-kind]').selectOption(kind);
  await treatment.getByRole('button',{name:'Lancer'}).click();
  await treatment.waitFor({state:'detached'});
  assert.deepEqual(new Set(submitted.ids),new Set(nine));
  assert.equal(submitted[kind],true);
 }
 await page.unroute('**/api/library/automation');
 for(const id of nine)await page.locator('.mdesk [data-do="pick"][value="'+id+'"]').uncheck();
 await page.locator('.mdesk input[aria-label="Recherche musicale"]').fill('californication');await selected.check();
 page.once('dialog',d=>d.dismiss());await page.locator('.mdesk [data-do="remove"]').click();
 assert.equal(await selected.isChecked(),true);
 page.once('dialog',d=>d.accept());await page.locator('.mdesk [data-do="remove"]').click();
 await page.locator('.mdesk [data-library-message]').filter({hasText:'1 titre(s) retiré(s)'}).waitFor();
 assert.equal(await calRows.count(),count-1);
 await page.locator('.mdesk input[aria-label="Recherche musicale"]').fill('');
 await page.locator('.mdesk tbody [data-library="edit-music"]').first().click();
 await page.getByRole('button',{name:'Supprimer la chanson'}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Supprimer la chanson'}).click();
 await page.locator('.mdesk [data-library-message]').filter({hasText:'1 titre(s) retiré(s)'}).waitFor();
 const groupIds=await page.locator('.mdesk tbody [data-do="pick"]').evaluateAll(rows=>rows.slice(0,2).map(row=>row.value));
 assert.equal(groupIds.length,2);
 for(const id of groupIds)await page.locator('.mdesk [data-do="pick"][value="'+id+'"]').check();
 page.once('dialog',d=>d.accept());await page.locator('.mdesk [data-do="remove"]').click();
 await page.locator('.mdesk [data-library-message]').filter({hasText:'2 titre(s) retiré(s)'}).waitFor();
 await page.getByRole('button',{name:'Titres exclus',exact:true}).click();
 const restored=page.locator('[data-library="restore-title"][value="'+groupIds[0]+'"]');
 await restored.waitFor();await restored.click();await restored.waitFor({state:'detached'});
 await page.locator('dialog[open]').getByRole('button',{name:'Fermer'}).click();
 const desk=page.locator('.mdesk');
 const open=async action=>{await desk.locator('[data-library="'+action+'"]').click();await page.locator('dialog.ms-window[open]').last().waitFor();return page.locator('dialog.ms-window[open]').last();};
 const close=async()=>page.locator('dialog.ms-window[open]').last().getByRole('button',{name:'Fermer'}).click();
 // Direct playlist import: provider metadata simulated, no audio fetched.
 const imported=[];
 await page.route('**/api/library/deezer-import',async route=>{
  const data=route.request().postDataJSON();imported.push(data);
  const report={rows:[{id:'sample',providerId:'123',status:'existing'},{providerId:'124',status:'duplicate'}],added:0,existing:1,duplicates:1,conflicts:0};
  await route.fulfill({json:data.action==='status'?{job:null}:{id:'test',stage:data.action==='prepare'?'preview':'done',report,cursor:2,total:2}});
 });
 let d=await open('assistant');await d.locator('[data-link]').fill('https://www.deezer.com/playlist/123');await d.locator('[data-command=import]').click();await d.getByText('Import terminé.',{exact:false}).waitFor();assert.deepEqual(imported.map(r=>r.action),['status','prepare','commit-simple']);await close();await page.unroute('**/api/library/deezer-import');
 await page.route('**/api/library/discovery?*',r=>r.fulfill({json:{rows:[{providerId:'123',title:'Test de recherche',artist:'Déclic',status:'existing'}]}}));d=await open('discover');await d.locator('[data-query]').fill('Déclic');await d.locator('[data-command=search]').click();await d.getByText('Test de recherche',{exact:false}).waitFor();await close();await page.unroute('**/api/library/discovery?*');
 d=await open('smart-home');await d.locator('[data-name]').fill('Recette Studio');await d.locator('[data-command=create]').click();await d.getByText('Playlist créée.',{exact:false}).waitFor();await close();
 d=await open('classification-transfer');const download=page.waitForEvent('download');await d.locator('[data-command=export]').click();assert.equal((await download).suggestedFilename(),'declic-catalogue.json');await close();
 await open('browse-mode');await close();await open('karaoke');await close();
 await desk.locator('[data-do="mp3"]').click();await page.getByRole('heading',{name:'Importer des MP3'}).waitFor();await page.getByRole('button',{name:'Fermer'}).click();
 await desk.locator('[aria-label="Recherche musicale"]').fill('A Star Is Born Shallow');
 const noMp3=desk.getByRole('button',{name:/^Sans MP3 /});
 const beforeMp3=await desk.locator('tbody tr').count();
 assert.ok(beforeMp3>0);
 await noMp3.click();
 assert.equal(await noMp3.getAttribute('aria-pressed'),'true');
 assert.equal(await noMp3.innerText(),'Sans MP3 ('+beforeMp3+')');
 await desk.locator('tbody [data-library="edit-music"]').first().click();d=page.locator('dialog.ms-wide[open]');
 await d.locator('[data-field=album]').waitFor();await d.locator('summary').filter({hasText:'Autres informations'}).click();await d.locator('[data-field=releaseYear]').fill('2018');await d.locator('[data-command=save]').click();await d.getByText('Fiche enregistrée.').waitFor();
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=24;c.height=24;c.getContext('2d').fillRect(0,0,24,24);return c.toDataURL('image/png').split(',')[1];});
 await d.locator('[data-command=cover]').click();let visual=page.locator('dialog[data-window="Pochette musicale"]');await visual.locator('[data-file]').setInputFiles({name:'pochette.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await visual.locator('[data-command=preview]').click();await visual.getByText('Image prête à enregistrer.').waitFor();await visual.locator('[data-command=save]').click();await page.getByRole('heading',{name:'Pochette musicale',exact:true}).waitFor({state:'detached'});await d.locator('.ms-visuals img').first().waitFor();
 await d.locator('[data-command=poster]').click();visual=page.locator('dialog[data-window="Affiche de l’œuvre"]');await visual.locator('[data-work]').fill('A Star Is Born');await visual.locator('[data-file]').setInputFiles({name:'affiche.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await visual.locator('[data-command=preview]').click();await visual.getByText('Image prête à enregistrer.').waitFor();page.on('dialog',accept);await visual.locator('[data-command=save]').click();await page.getByRole('heading',{name:'Affiche de l’œuvre',exact:true}).waitFor({state:'detached'});page.off('dialog',accept);await d.locator('.ms-visuals img').nth(1).waitFor();
 function accept(dialog){return dialog.accept();}
 await close();
 await desk.locator('[data-do="advanced"]').click();d=page.locator('dialog.ms-window[open]').last();await d.locator('[data-path]').fill(mp3);await d.locator('[data-command=folder]').click();await d.getByText('Dossier enregistré.').waitFor();await d.locator('[data-folder-kind]').selectOption('share');await d.locator('[data-path]').fill(share);await d.locator('[data-command=folder]').click();await d.getByText(share,{exact:false}).waitFor();await close();
 // A real local MP3, made of silence, and original test words.
 await desk.locator('[aria-label="Recherche musicale"]').fill('A Star Is Born Shallow');
 await desk.locator('tbody [data-library="edit-music"]').first().click();
 d=page.locator('dialog.ms-wide[open]');await d.locator('[data-field=title]').waitFor();
 const title=await d.locator('[data-field=title]').inputValue(),artist=await d.locator('[data-field=artist]').inputValue();
 const silent=join(dir,'silence.mp3');
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t','5','-metadata','title='+title,'-metadata','artist='+artist,'-codec:a','libmp3lame','-y',silent]);
 await d.locator('[data-command=mp3]').click();const upload=page.locator('dialog[data-window="Associer un MP3"]');
 await upload.locator('[data-file]').setInputFiles(silent);page.on('dialog',accept);await upload.locator('[data-command=import]').click();
 await upload.waitFor({state:'detached'});page.off('dialog',accept);
 await d.locator('[data-command=lyrics]').waitFor();await d.locator('[data-command=lyrics]').click();
 const karaoke=page.locator('dialog[data-window^="Karaoké ·"]');await karaoke.locator('[data-text]').fill('[00:00.20]Une ligne de recette\n[00:02.00]Deuxième ligne originale');
 await karaoke.locator('[data-command=parse]').click();await karaoke.locator('[data-rights]').check();await karaoke.locator('[data-duration]').fill('5');await karaoke.locator('[data-command=save]').click();
 await karaoke.getByText('Paroles enregistrées.').waitFor();await karaoke.getByRole('button',{name:'Fermer'}).click();await close();
 await page.waitForFunction(n=>document.querySelectorAll('.mdesk tbody tr').length===n,beforeMp3-1);
 assert.equal(await noMp3.innerText(),'Sans MP3 ('+(beforeMp3-1)+')');
 await desk.locator('[data-do="filter"][value="0"]').click();
 assert.equal(await desk.locator('tbody tr').count(),beforeMp3);
 assert.equal(await page.locator('#official-music-hub, .music-editor, #official-music-studio').count(),0);
 await page.reload();await page.locator('[data-action="music-hub"]').click();await desk.locator('[data-do="advanced"]').click();await page.getByText(share,{exact:false}).waitFor();
 await page.goto(origin);
 await page.locator('[data-action="solo-open"]').click();
 await page.locator('[data-action="solo-start"][data-value="bots"]').click();
 await page.locator('.game-picker-card[data-action="music-game"]').first().waitFor();
 assert.equal(await page.locator('.game-picker-card[data-action="music-game"]').count(),8);
 assert.equal(await page.locator('.game-picker-card[data-value="soundtrack"]').count(),0);
 assert.equal(await page.locator('.game-picker-card[data-value="progressive"]').count(),0);
 const player=page.getByRole('link',{name:'Mon écran joueur'});
 await player.waitFor();
 assert.match(await player.getAttribute('href'),/^\/join\?code=[A-Z2-9]{8}$/);
 const auth=await page.evaluate(()=>JSON.parse(localStorage.getItem('declic.hostKey')));
 const response=await fetch('http://127.0.0.1:'+port+'/api/rehearsal/players',{method:'POST',headers:{origin:'http://127.0.0.1:'+port,authorization:'Bearer '+auth,'content-type':'application/json'},body:JSON.stringify({type:'status'})});
 assert.equal((await response.json()).players,3);
 await page.goto('http://127.0.0.1:'+port);
 page.once('dialog',d=>d.accept());
 await page.locator('[data-action="solo-start"][data-value="alone"]').click();
 await page.locator('.game-picker-card[data-action="music-game"]').first().waitFor();
 assert.equal(await page.locator('.game-picker-card[data-action="music-game"]').count(),5);
 assert.deepEqual(await (await fetch(origin+'/api/evening',{headers:{authorization:'Bearer '+auth}})).json(),{active:null});
 console.log('Music Studio : dossiers mémorisés ; solo : cinq jeux ou huit avec trois figurants, stockage séparé.');
}finally{await browser?.close();await live?.close();await practice?.close();await rm(dir,{recursive:true,force:true});}
