import {readFile, readdir, writeFile} from 'node:fs/promises';
const local=(path)=>new URL(path,import.meta.url);
const read=(path)=>readFile(local(path),'utf8');
const parts=['catalog','simulation','audio','effects','stage','content','mechanics','engine','app'];
const scripts=(await Promise.all(parts.map(name=>read('src/'+name+'.js')))).join('\n');
const css=await read('src/studio.css'), template=await read('src/index.html');
const render=(assetCode)=>template.replace('<!--STYLE-->',()=>'<style>'+css+'</style>')
 .replace('<!--SCRIPT-->',()=>'<script>\n"use strict";\n'+assetCode+'\n'+scripts+'</script>');
if(process.argv[2]==='--standalone'){
  if(!process.argv[3])throw Error('Indiquez le fichier HTML de destination.');
  const result={};
  for(const name of (await readdir(local('site/media/'))).sort()){
    const [key,ext]=name.split('.');
    const data=await readFile(local('site/media/'+name));
    result[key]='data:'+(ext==='webm'?'video/webm':'image/webp')+';base64,'+data.toString('base64');
  }
  await writeFile(process.argv[3],render('window.studioMedia='+JSON.stringify(result)+';'));
}else await writeFile(local('site/index.html'),render(''));
