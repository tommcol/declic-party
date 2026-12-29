import {Readable} from 'node:stream';
import {isIP} from 'node:net';

// Trust the actual TCP peer, not forwarded headers.
export function isLocalRecoveryPeer(address){
 if(typeof address!=='string')return false;
 const ip=address.toLowerCase().replace(/^::ffff:/,'');
 if(isIP(ip)===4){
  const [a,b]=ip.split('.').map(Number);
  return a===127||a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254;
 }
 return isIP(ip)===6&&(ip==='::1'||/^(?:fc|fd)[0-9a-f]{2}:|^fe[89ab][0-9a-f]:/.test(ip));
}
export function requestURL(req){
 const host=req.headers.host;
 if(typeof host!=='string'||!host||/[\s\\/@?#]/.test(host))throw Error('Hôte invalide');
 if(typeof req.url!=='string'||!req.url.startsWith('/')||req.url.startsWith('//')||/[\\#\x00-\x20\x7f]/.test(req.url)||/%(?![0-9a-f]{2})/i.test(req.url))throw Error('Adresse invalide');
 const proto=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https'?'https':'http';
 return new URL(proto+'://'+host+req.url);
}
export function asRequest(req){
 const url=requestURL(req);
 const hasBody=!['GET','HEAD'].includes(req.method);
 return new Request(url,{method:req.method,headers:req.headers,
  ...(hasBody?{body:Readable.toWeb(req),duplex:'half'}:{})});
}
// Single range only: reject malformed, empty and overflowing values.
export function byteRange(header,length){
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!match||!Number.isSafeInteger(length)||length<=0||(!match[1]&&!match[2]))return null;
 const first=match[1]?Number(match[1]):null,last=match[2]?Number(match[2]):null;
 if(first!==null&&!Number.isSafeInteger(first)||last!==null&&!Number.isSafeInteger(last))return null;
 const start=first===null?Math.max(0,length-last):first;
 const end=first!==null&&last!==null?Math.min(length-1,last):length-1;
 return start>=0&&start<=end&&start<length?{start,end}:null;
}
