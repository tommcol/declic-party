// Only patch known text metadata when every other byte of the intended screen
// is identical. Never diff answer forms, animation nodes, images or results.
const points=/<span data-player-points>( · -?\d+(?:\.\d+)? pts)<\/span>/g;
const connection=/<span data-player-connection class="connection (offline|)">(● Dans la partie|○ Reconnexion en cours…)<\/span>/g;
export function patchPlayerMetadata(root,before,after){
 if(typeof before!=='string'||typeof after!=='string')return false;
 const normal=markup=>markup.replace(points,'<points>').replace(connection,'<connection>');
 if(normal(before)!==normal(after))return false;
 const descriptors=[
  {regex:points,selector:'[data-player-points]',text:match=>match[1]},
  {regex:connection,selector:'[data-player-connection]',text:match=>match[2],offline:match=>match[1]==='offline'}
 ];
 const changes=[];
 for(const item of descriptors){
  const old=[...before.matchAll(item.regex)],next=[...after.matchAll(item.regex)];
  if(old.length!==next.length)return false;
  const nodes=[...root.querySelectorAll(item.selector)];
  if(nodes.length!==next.length)return false;
  for(let i=0;i<nodes.length;i++){
   if(old[i][0]!==next[i][0])changes.push([nodes[i],item,next[i]]);
  }
 }
 if(!changes.length)return false;
 for(const [node,item,match] of changes){
  const text=item.text(match);
  if(node.textContent!==text)node.textContent=text;
  if(item.offline)node.classList.toggle('offline',item.offline(match));
 }
 return true;
}
