// A simulated TV room needs both the discovery response and the WebSocket.
// The production TV polls /api/tv/session and closes rooms that no longer exist.
export async function attachTvFixture(page,code='ABCDEFGH'){
 await page.route(/\/api\/tv\/session(?:\?|$)/,route=>route.fulfill({
  json:{status:'active',code,mode:'phone'}
 }));
 let attach;
 const connected=new Promise(resolve=>{attach=resolve;});
 await page.routeWebSocket('**/api/rooms/'+code,socket=>{
  socket.onMessage(raw=>{
   const message=raw.toString();
   if(message.startsWith('ping:')){
    socket.send('pong:'+message.slice(5)+':'+Date.now());
    return;
   }
   if(JSON.parse(message).type==='tv')attach(socket);
  });
 });
 return {connected};
}
