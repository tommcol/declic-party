import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMaintenance} from '../local/update.mjs';
const a='a'.repeat(40),b='b'.repeat(40);
const check=async()=>({current:a,latest:b,version:'0.6.0',available:true,eligible:true});
function call(manager,{path='/api/system/update',method='POST',origin='http://localhost:3000',host='localhost:3000',ip='127.0.0.1',headers={}}={}){
 let response;
 const req={url:path,method,headers:{host,origin,'content-type':'application/json','x-declic-update-sha':b,...headers},socket:{remoteAddress:ip}};
 const res={writeHead(status){this.status=status;return this;},end(body){response={status:this.status,data:JSON.parse(body)};}};
 return manager.handle(req,res).then(()=>response);
}
test('refuse une installation sans recherche, pendant une soirée, puis verrouille une demande valide',async()=>{
 let active=true,requested;
 const manager=createMaintenance({supervised:true,canStop:()=>!active,requestUpdate:target=>{requested=target;},check});
 assert.equal((await call(manager)).status,409);
 assert.equal((await call(manager,{path:'/api/system/update/check'})).data.blocked,true);
 assert.equal((await call(manager)).status,409);
 active=false;
 assert.equal((await call(manager,{headers:{'x-declic-update-sha':a}})).status,409);
 assert.equal((await call(manager)).status,202);
 assert.equal(requested,b);assert.equal(manager.locked,true);
 assert.equal((await call(manager)).status,409);
});
test('refuse origine tierce, GET, adresse externe, code distant manquant',async()=>{
 const manager=createMaintenance({supervised:true,canStop:()=>true,requestUpdate:()=>assert.fail(),check});
 assert.equal((await call(manager,{path:'/api/system/update/check',origin:'http://evil.example'})).status,403);
 assert.equal((await call(manager,{method:'GET'})).status,403);
 assert.equal((await call(manager,{ip:'203.0.113.1'})).status,403);
 const lan={ip:'192.168.1.9',host:'192.168.1.2:3000',origin:'http://192.168.1.2:3000'};
 assert.equal((await call(manager,{...lan,path:'/api/system/update/check'})).data.codeRequired,true);
 assert.equal((await call(manager,lan)).status,403);
});
test('lancement historique en lecture seule et dépôt sale bloqué',async()=>{
 for(const supervised of [false,true]){
  const manager=createMaintenance({supervised,canStop:()=>true,requestUpdate:()=>assert.fail(),check:async()=>({...await check(),eligible:false})});
  assert.equal((await call(manager,{path:'/api/system/update/check'})).data.supervised,supervised);
  assert.equal((await call(manager)).status,409);
 }
});
test('échec réseau ne déclenche pas une installation',async()=>{
 const manager=createMaintenance({supervised:true,canStop:()=>true,requestUpdate:()=>assert.fail(),check:async()=>{throw Error('offline');}});
 assert.equal((await call(manager,{path:'/api/system/update/check'})).status,503);
 assert.equal((await call(manager)).status,409);
});

test('arrêt supervisé : refus si une soirée est ouverte, puis verrouillage avant arrêt',()=>{
 let idle=false;
 const maintenance=createMaintenance({cwd:'.',supervised:true,canStop:()=>idle});
 assert.equal(maintenance.claimStop(),false);
 idle=true;assert.equal(maintenance.claimStop(),true);
 assert.equal(maintenance.locked,true);assert.equal(maintenance.claimStop(),false);
});
