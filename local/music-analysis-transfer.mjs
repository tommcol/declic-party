import {gzipSync,gunzipSync} from 'node:zlib';
const MAX=32*1024*1024,MAX_RAW=128*1024*1024;
// Ordinary small bundles remain compatible with earlier installations. Large collections
// are compressed into a JSON envelope; read both forms without executing any content.
export function encodeSharedAnalysis(bundle,{limit=MAX}={}){
 const raw=Buffer.from(JSON.stringify(bundle));
 if(raw.length>MAX_RAW)throw Error('Plus de 128 Mio de résultats : transférer par lots manuels.');
 if(raw.length<=limit)return bundle;
 const envelope={format:'declic-music-analysis-gzip',version:1,bytes:raw.length,data:gzipSync(raw,{level:4}).toString('base64')};
 if(Buffer.byteLength(JSON.stringify(envelope))>MAX)throw Error('Archive partagée trop volumineuse : utiliser les lots manuels.');
 return envelope;
}
export function decodeSharedAnalysis(value){
 if(value?.format!=='declic-music-analysis-gzip')return value;
 if(value.version!==1||!Number.isSafeInteger(value.bytes)||value.bytes<1||value.bytes>MAX_RAW||typeof value.data!=='string'||value.data.length>MAX||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.data))throw Error('Archive d’analyse invalide.');
 const raw=gunzipSync(Buffer.from(value.data,'base64'),{maxOutputLength:MAX_RAW});
 if(raw.length!==value.bytes)throw Error('Archive incomplète.');
 return JSON.parse(raw.toString('utf8'));
}
