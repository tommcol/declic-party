import {chromium} from 'playwright';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-detail-browser-')),mp3=join(dir,'mp3');
await mkdir(mp3);
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=66','-metadata','title=Signal navigateur','-metadata','artist=Declic Test','-y',join(mp3,'sample.mp3')]);
const app=createLocalServer({worker,PartyRoom,MusicLibrary},join(dir,'state'));
app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
const origin='http://127.0.0.1:'+app.server.address().port,auth='Bearer '+'a'.repeat(64),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--no-sandbox']});
async function post(path,data){
 const r=await fetch(origin+path,{method:'POST',headers:{Authorization:auth,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));return result;
}
const route='/api/library/music-studio';
try{
 await post(route,{action:'folder-save',kind:'root',path:mp3});
 await post(route,{action:'index',offset:0});
 const ids=(await post(route,{action:'analysis-targets',playlists:['mix']})).ids;assert.equal(ids.length,1);
 // Real persisted server task, not a mock.
 await post('/api/library/automation',{action:'enqueue',kind:'analysis',scope:'all'});
 let task;
 for(let i=0;i<80;i++){const r=await fetch(origin+'/api/library/automation',{headers:{Authorization:auth}}),data=await r.json();task=data.tasks?.find(t=>t.kind==='analysis');if(task?.status==='done'||task?.status==='error')break;await new Promise(r=>setTimeout(r,250));}
 assert.equal(task?.status,'done',JSON.stringify(task));assert.equal(task.report.analyzed,1);
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/music-studio.js');
 await page.evaluate(async(auth)=>{
  const {openMusicStudio}=await import('/music-studio.js'),root=document.createElement('main');document.body.replaceChildren(root);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const request=async(path,method='GET',body)=>{const r=await fetch(path,{method,headers:{Authorization:auth,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error);return value;};
  openMusicStudio(root,request,esc);
 },auth);
 await page.locator('[data-studio-list] summary').filter({hasText:'Signal navigateur'}).click();
 const panel=page.locator('[data-analysis-detail]');
 await panel.locator('[data-detail-position]').waitFor();
 await panel.locator('[data-detail-length]').selectOption('5');
 assert.ok(await panel.locator('[data-detail-proposals] button').count()>0);
 await panel.locator('[data-detail-kind]').selectOption('custom');
 await panel.locator('[data-detail-start]').fill('8');await panel.locator('[data-detail-duration]').fill('5');
 await panel.locator('[data-detail-action="manual"]').click();
 await panel.getByText('Décision enregistrée.').waitFor();
 await panel.locator('[data-detail-manual] button').filter({hasText:'8–13 s · validé'}).waitFor();
 const audioResponse=page.waitForResponse(r=>r.url().endsWith('/8/5')&&r.status()===200);
 await panel.locator('[data-detail-action="listen"]').click();await audioResponse;
 await panel.getByText('Corriger la structure ou les bruits live',{exact:true}).click();
 await panel.locator('[data-marker-label]').selectOption('crowd');await panel.locator('[data-marker-start]').fill('0');await panel.locator('[data-marker-end]').fill('20');
 await panel.locator('[data-marker-action="save"]').click();await panel.getByText('Repère manuel enregistré.').waitFor();
 await panel.locator('[data-detail-timeline] button').filter({hasText:'Public · 0.0–20.0 s · manuel'}).waitFor();
 await page.locator('[data-music-studio="refresh"]').click();
 await page.locator('[data-studio-list] summary').filter({hasText:'Signal navigateur'}).click();
 await page.locator('[data-detail-manual] button').filter({hasText:'8–13 s · validé'}).waitFor();
 const cardPage=await browser.newPage({viewport:{width:1440,height:900}});
 cardPage.on('pageerror',e=>errors.push(e.message));await cardPage.goto(origin+'/music-library.js');
 await cardPage.evaluate(async(auth)=>{
  const {openMusicLibrary}=await import('/music-library.js'),root=document.createElement('main');document.body.replaceChildren(root);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const request=async(path,method='GET',body)=>{const r=await fetch(path,{method,headers:{Authorization:auth,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error);return value;};
  openMusicLibrary(root,request,esc,{favorites:()=>[],isSelected:()=>false,select:()=>{},invalidate:()=>{}});
 },auth);
 await cardPage.locator('[data-global-library-query]').fill('Signal navigateur');
 await cardPage.locator('[data-library="global-search"]').click();
 const track=cardPage.locator('li').filter({hasText:'Signal navigateur'}).filter({has:cardPage.locator('[data-library="edit-music"]')});
 await track.locator('[data-library="browse-select"]').check();
 cardPage.on('dialog',d=>d.accept());
 await cardPage.locator('[data-library="browse-analyze"]').click();
 await cardPage.getByText('Tâche MP3 demandée.',{exact:false}).waitFor();
 await track.locator('[data-library="edit-music"]').click();
 await cardPage.locator('[data-library="editor-group"][value="sound"]').click();
 await cardPage.locator('[data-library="editor-tab"][value="analysis"]').click();
 await cardPage.locator('[data-detail-manual] button').filter({hasText:'8–13 s · validé'}).waitFor();
 await cardPage.locator('[data-detail-timeline] button').filter({hasText:'Public · 0.0–20.0 s · manuel'}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Chromium : analyse automatique, forme d’onde, durée variable, écoute HTTP, corrections, sélection groupée, fiche musicale et rechargement réussis.');
}finally{
 await browser.close();await app.close();await rm(dir,{recursive:true,force:true});
}
