// Local counters only: no error messages, stack traces, URLs or player data.
export function createInterfaceDiagnostics(win){
 const counts={script:0,promise:0,resource:0,offline:0};
 win.addEventListener('error',event=>{counts[event.target===win?'script':'resource']++;},true);
 win.addEventListener('unhandledrejection',()=>counts.promise++);
 win.addEventListener('offline',()=>counts.offline++);
 return ()=>({...counts});
}
export function diagnosticDownload(report,{document:doc=document,URL:url=URL}={}){
 const blob=new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});
 const objectURL=url.createObjectURL(blob);
 const link=doc.createElement('a');
 link.href=objectURL;
 link.download='declic-diagnostic.json';
 doc.body.append(link);
 try{link.click();}finally{link.remove();setTimeout(()=>url.revokeObjectURL(objectURL),1000);}
}
