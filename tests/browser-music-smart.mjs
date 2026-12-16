import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';
const html=`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><div id="root"></div><script type="module">
import {openSmartMusic} from '/music-smart.js';
let items=[];window.calls=[];
const track={id:'a',title:'Titre A',artist:'Édith',year:1985,smart:{game:['blind']}};
const request=async (path,method,body)=>{
 if(path.endsWith('action=list'))return {playlists:items};
 if(path.endsWith('action=balance'))return {total:1,historyAvailable:false,dimensions:{decade:[{value:1980,count:1}]}};
 window.calls.push(body);
 if(body.action==='preview')return {tracks:[track],total:1,next:null};
 if(body.action==='save'){const p={id:'test',name:body.name,kind:'smart',filters:{smart:body.rules},count:1};items=[p];return {playlist:p};}
 if(body.action==='exclude'){items[0].filters.excluded=[body.track];return {playlist:items[0]};}
 return {ok:true};
};
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
openSmartMusic(document.querySelector('#root'),{request,escape,onOpen:()=>{},onChange:async()=>{},onDiscover:()=>{}});
</script>`;
const server=createServer(async(req,res)=>{const path=new URL(req.url,'http://localhost').pathname;if(path==='/'){res.setHeader('content-type','text/html');return res.end(html);}try{const file=await readFile(join(process.cwd(),'public',path));res.setHeader('content-type',path.endsWith('.css')?'text/css':'text/javascript');res.end(file);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--disable-gpu','--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('[data-smart=new]').click();
 await page.locator('[data-smart-preset]').selectOption('Années 80');
 await page.locator('[data-smart=add-rule]').click();
 await page.locator('[data-smart-field="0:1"]').selectOption('mp3');
 await page.locator('[data-smart=add-group]').click();
 await page.locator('[data-smart-not="1:0"]').check();
 await page.locator('[data-smart=save]').click();
 await page.locator('[data-smart=edit]').waitFor();
 const saved=await page.evaluate(()=>window.calls.find(c=>c.action==='save'));
 assert.equal(saved.rules.groups.length,2);assert.equal(saved.rules.groups[0].length,2);assert.equal(saved.rules.groups[1][0].not,true);
 await page.locator('[data-smart=edit]').click();
 await page.locator('[data-smart=exclude]').click();
 await page.getByText('1 exclusions manuelles').waitFor();
 await page.locator('[data-smart=balance]').click();
 await page.locator('[data-smart=balance-filter]').click();
 assert.equal(await page.locator('[data-smart-name]').inputValue(),'1980');
 assert.deepEqual(errors,[]);
 console.log('Parcours Chromium playlists intelligentes OK');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
