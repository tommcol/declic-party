import {chromium} from 'playwright';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {buildLocal} from '../build.mjs';
import {createLocalServer} from '../local/server.mjs';
await buildLocal();
const {default:worker,PartyRoom,MusicLibrary}=await import('../dist/local-worker.mjs');
const dir=await mkdtemp(join(tmpdir(),'declic-smart-browser-'));
const app=createLocalServer({worker,PartyRoom,MusicLibrary},dir);
app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
const origin='http://127.0.0.1:'+app.server.address().port;
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});await page.goto(origin);
 await page.evaluate(async()=>{
  const {openSmartMusic}=await import('/music-smart.js');
  const root=document.createElement('section');root.className='music-library';document.body.replaceChildren(root);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const request=async(path,method='GET',body)=>{const res=await fetch(path,{method,headers:{Authorization:'Bearer '+'a'.repeat(64),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const data=await res.json();if(!res.ok)throw Error(data.error||res.status);return data;};
  openSmartMusic(root,{request,escape:esc,onOpen:()=>{},onChange:async()=>{},onDiscover:()=>{}});
 });
 await page.locator('[data-smart=new]').click();
 await page.locator('[data-smart-preset]').selectOption('Années 80');
 await page.locator('[data-smart-results] .music-library-tracks li').first().waitFor();
 const count=await page.locator('[data-smart-results] h3').textContent();assert.match(count,/\d+ chansons/);
 await page.locator('[data-smart=save]').click();
 await page.locator('[data-smart=edit]').waitFor();
 await page.locator('[data-smart=edit]').click();
 await page.locator('[data-smart=exclude]').first().click();
 await page.getByText('1 exclusions manuelles').waitFor();
 console.log('Chromium + API réelle + catalogue SQLite :',count,'; exclusion persistée.');
}finally{await browser.close();await app.close();await rm(dir,{recursive:true,force:true});}
