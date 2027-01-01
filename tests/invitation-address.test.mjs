import test from 'node:test';
import assert from 'node:assert/strict';
import {localInvitationAddress,invitationOrigin} from '../local/invitation-address.mjs';
import {resolveInvitationOrigin,playerInvitation} from '../public/invitation-address.js';

const ip=(address,internal=false)=>({family:'IPv4',address,internal});
const adapters={
 'vEthernet (WSL)':[ip('172.20.16.1')],
 'VPN':[ip('10.10.0.4')],
 'Loopback':[ip('127.0.0.1',true)],
 'Wi-Fi':[ip('192.168.1.23')]
};
const server={address:()=>({address:'0.0.0.0',port:3101})};
const req={headers:{host:'127.0.0.1:3101'},socket:{remoteAddress:'127.0.0.1'}};
const lan='http://192.168.1.23:3101';
test('Windows : le réseau Wi-Fi est préféré aux interfaces WSL/VPN, sans adresse de boucle locale',()=>{
 assert.equal(localInvitationAddress(adapters),'192.168.1.23');
 assert.equal(localInvitationAddress({eth0:[ip('10.1.2.3')]}),'10.1.2.3');
 assert.equal(localInvitationAddress({loop:[ip('127.0.0.1',true)],eth0:[ip('169.254.1.1')]}),null);
 assert.equal(invitationOrigin(req,server,adapters),lan);
 assert.equal(invitationOrigin({...req,headers:{host:'localhost:3102'}},{address:()=>({address:'0.0.0.0',port:3102})},adapters),'http://192.168.1.23:3102');
});
test('Ne pas annoncer de lien si le serveur ne répond que localement ou si le demandeur est distant',()=>{
 assert.equal(invitationOrigin(req,{address:()=>({address:'127.0.0.1',port:3101})},adapters),null);
 assert.equal(invitationOrigin({...req,socket:{remoteAddress:'192.168.1.5'}},server,adapters),null);
 assert.equal(invitationOrigin({...req,headers:{host:'example.org'}},server,adapters),null);
 assert.equal(invitationOrigin(req,server,{}),null);
});
test('QR et copie du lien Windows utilisent la même adresse réseau et le bon code',async()=>{
 const resolve=address=>resolveInvitationOrigin('http://127.0.0.1:3101',async path=>{
  assert.equal(path,'/api/local/invitation-address');
  return {ok:true,json:async()=>({origin:address})};
 });
 assert.equal(playerInvitation(await resolve(lan),'ABCD2345'),lan+'/join?code=ABCD2345');
 for(const address of [null,'http://127.0.0.1:3101','http://192.168.1.23:3102','http://evil.example:3101','http://192.168.1.23:3101/path']){
  assert.equal(playerInvitation(await resolve(address),'ABCD2345'),null);
 }
 assert.equal(await resolveInvitationOrigin('http://localhost:3101',async()=>{throw Error('offline');}),null);
});
test('Batocera et accès réseau déjà valides conservent leur origine sans requête',async()=>{
 for(const origin of [lan,'http://batocera.local:3000','https://example.org']){
  const result=await resolveInvitationOrigin(origin,()=>assert.fail('Pas de requête locale'));
  assert.equal(playerInvitation(result,'ABCD2345'),origin+'/join?code=ABCD2345');
 }
});
