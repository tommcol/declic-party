// Keep shared rules in their original cascade order. Only drop selectors whose
// leading scope identifies an interface that /join cannot render. Preserve
// unknown at-rules and mixed selector groups, including all animation keyframes.
const exclusive=/^(?:#app\s*)?\[data-show-role=(?:"(?:tv|host)"|'(?:tv|host)'|(?:tv|host))\]|^(?:html\s*)?\.(?:tv-canvas|tv-display|tv-shell|show-backdrop|host-home|regie-studio|music-library)(?![\w-])|^\.(?:regie-|desk-|music-library-|music-hub-|music-preview-)\w[\w-]*/;
export function playerCSS(source,role='player'){
 const excluded=part=>exclusive.test(part)||role==='player'&&/^\.cartoucheur-\w/.test(part)||role==='cartoucheur'&&/^(?:#app\s*)?\[data-show-role=(?:"player"|'player'|player)\]/.test(part);
 let result='',start=0,quote='',comment=false,paren=0,depth=0,open=-1;
 for(let i=0;i<source.length;i++){
  const c=source[i],next=source[i+1];
  if(comment){if(c==='*'&&next==='/'){comment=false;i++;}continue;}
  if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}
  if(c==='/'&&next==='*'){comment=true;i++;continue;}
  if(c==='"'||c==="'"){quote=c;continue;}
  if(c==='('){paren++;continue;}if(c===')'){paren--;continue;}
  if(paren)continue;
  if(c==='{'&&depth++===0)open=i;
  else if(c==='}'&&--depth===0){
   const head=source.slice(start,open);
   const selector=head.replace(/\/\*[\s\S]*?\*\//g,'').trim();
   if(/^@(?:media|supports|container|layer)\b/i.test(selector)){
    result+=head+'{'+playerCSS(source.slice(open+1,i),role)+'}';
   }else if(selector.startsWith('@')||!selector.split(',').every(part=>excluded(part.trim()))){
    result+=source.slice(start,i+1);
   }
   start=i+1;
  }else if(c===';'&&depth===0){result+=source.slice(start,i+1);start=i+1;}
 }
 // Never emit a partial stylesheet if the input uses syntax not understood here.
 if(depth!==0||quote||comment||paren!==0)return source;
 return result+source.slice(start);
}

export const interfaceCSSRevision=exclusive.toString()+'\n'+playerCSS.toString();
