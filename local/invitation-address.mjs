import {networkInterfaces} from 'node:os';
import {isIP} from 'node:net';

// Prefer real LAN adapters to VPNs and virtual switches. No Internet request.
export function localInvitationAddress(interfaces){
 if(!interfaces){try{interfaces=networkInterfaces();}catch{return null;}}
 const candidates=[];
 for(const [name,entries] of Object.entries(interfaces)){
  const virtual=/virtual|vethernet|vmware|vbox|hyper-v|wsl|docker|bridge|tailscale|wireguard|vpn|tunnel|loopback|^tun\d|^tap\d/i.test(name);
  for(const entry of entries||[]){
   const ip=entry.address;
   if(entry.internal||isIP(ip)!==4)continue;
   const [a,b]=ip.split('.').map(Number);
   const privateLan=a===10||a===192&&b===168||a===172&&b>=16&&b<=31;
   if(!privateLan)continue;
   candidates.push({ip,priority:virtual?1:0});
  }
 }
 return candidates.sort((a,b)=>a.priority-b.priority)[0]?.ip||null;
}

export function isLoopbackHost(host){
 return /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i.test(host);
}

export function invitationOrigin(req,server,interfaces){
 const host=new URL('http://'+req.headers.host).hostname;
 const peer=req.socket.remoteAddress?.replace(/^::ffff:/,'');
 if(!isLoopbackHost(host)||!(peer==='::1'||/^127\./.test(peer||'')))return null;
 const bound=server.address();
 if(!bound||typeof bound==='string'||(bound.address==='::1'||isLoopbackHost(bound.address)))return null;
 const address=localInvitationAddress(interfaces);
 return address?new URL('http://'+address+':'+bound.port).origin:null;
}
