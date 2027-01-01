import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

const providers=['acoustid','tmdb','omdb'];
const valid=(provider,value)=>typeof value==='string'&&value.length<= (provider==='tmdb'?1024:128)&&/^[A-Za-z0-9._~-]+$/.test(value);
export function createMusicProviderSettings(directory,defaults={acoustid:process.env.DECLIC_ACOUSTID_CLIENT||'',tmdb:process.env.DECLIC_TMDB_TOKEN||'',omdb:process.env.DECLIC_OMDB_KEY||''}){
 const path=join(directory,'music-provider-settings.json');
 let stored={};
 try{
  const parsed=JSON.parse(readFileSync(path,'utf8'));
  for(const name of providers)if(parsed[name]===''||valid(name,parsed[name]))stored[name]=parsed[name];
 }catch(error){if(error.code!=='ENOENT')throw Error('Configuration des services musicaux illisible.');}
 const key=name=>providers.includes(name)?(Object.hasOwn(stored,name)?stored[name]:defaults[name]||''):'';
 const status=()=>Object.fromEntries(providers.map(name=>[name,{configured:Boolean(key(name)),source:Object.hasOwn(stored,name)?'studio':defaults[name]?'serveur':null}]));
 function save(changes){
  if(!changes||typeof changes!=='object'||Array.isArray(changes)||!Object.keys(changes).length||Object.keys(changes).some(name=>!providers.includes(name)))throw Error('Configuration invalide.');
  const next={...stored};
  for(const [name,value] of Object.entries(changes)){
   if(value!==''&&!valid(name,value))throw Error('Clé invalide : vérifiez la valeur copiée.');
   next[name]=value;
  }
  mkdirSync(directory,{recursive:true});
  const tmp=path+'.'+randomUUID()+'.tmp';
  try{writeFileSync(tmp,JSON.stringify(next),{flag:'wx',mode:0o600});renameSync(tmp,path);}
  catch{try{unlinkSync(tmp)}catch{}throw Error('Impossible d’enregistrer la configuration locale.');}
  stored=next;
  return status();
 }
 return {key,status,save};
}
