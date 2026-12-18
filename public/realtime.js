// Equal jitter, bounded even during prolonged outages. The first retry is
// fast, but never immediate for the entire audience at once.
export function reconnectDelay(attempt,random=Math.random){
 const ceiling=Math.min(30000,2000*2**Math.min(10,Math.max(0,attempt)));
 return Math.round(ceiling*(0.5+random()*0.5));
}
export function heartbeatDelay(random=Math.random){return 18000+Math.round(random()*12000);}
export function clockSample(serverTime,sent,received){
 const rtt=received-sent;
 if(!Number.isFinite(serverTime)||!Number.isFinite(rtt)||rtt<0||rtt>3000)return null;
 return {time:serverTime+rtt/2,sample:received};
}

// Snapshot chain is independent of game revisions: many player-private
// messages intentionally skip global revisions. Never apply a partial frame
// without its exact base. The UI gets a separate object from the wire cache.
export function receiveStateFrame(previous,message){
 const sequence=message.sequence;
 if(!Number.isSafeInteger(sequence))return {state:message.state,cache:null};
 if(previous&&sequence<=previous.sequence)return {ignored:true};
 if(message.type==='state-patch'){
  if(!previous||message.base!==previous.sequence||sequence!==message.base+1)return {resync:true};
  const state={...previous.state,...message.changes};
  for(const key of message.removed||[])delete state[key];
  return {state,cache:{sequence,state:structuredClone(state)}};
 }
 return {state:message.state,cache:{sequence,state:structuredClone(message.state)}};
}
