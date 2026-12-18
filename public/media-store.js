export const mediaDB=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('declic-media',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function storeBlob(id,blob){const db=await mediaDB();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(blob,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
export async function getBlob(id){const db=await mediaDB();return new Promise((resolve,reject)=>{const tx=db.transaction('files');const r=tx.objectStore('files').get(id);r.onsuccess=()=>{db.close();resolve(r.result);};r.onerror=()=>{db.close();reject(r.error);};});}

