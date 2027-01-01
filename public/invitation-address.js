export function isLoopbackOrigin(origin){
 return /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i.test(new URL(origin).hostname);
}

export async function resolveInvitationOrigin(origin,request=fetch){
 if(!isLoopbackOrigin(origin))return origin;
 try{
  const response=await request('/api/local/invitation-address',{cache:'no-store',signal:AbortSignal.timeout(2500)});
  if(!response.ok)return null;
  const {origin:lan}=await response.json();
  if(!lan)return null;
  const url=new URL(lan),current=new URL(origin);
  if(url.origin!==lan||url.protocol!=='http:'||url.port!==current.port||isLoopbackOrigin(lan))return null;
  const [a,b,...rest]=url.hostname.split('.').map(Number);
  if(rest.length!==2||rest.some(n=>!Number.isInteger(n)||n<0||n>255))return null;
  return a===10||a===192&&b===168||a===172&&b>=16&&b<=31?lan:null;
 }catch{return null;}
}

export function playerInvitation(origin,code){
 return origin&&code?new URL('/join?'+new URLSearchParams({code}),origin).href:null;
}
