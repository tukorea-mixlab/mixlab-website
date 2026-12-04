import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {paths,render} from '../.ssr/static.js';
const template=await readFile('dist/index.html','utf8');
const escape=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
for(const path of [...paths,'/404']){
 const {html,title,entry}=render(path);
 const description=entry?.summary.slice(0,150)||title+' · 한국공학대학교 인터랙티브 미디어 연구실';
 const page=template.replace('<!--app-->',()=>html).replace('<title>MIXLAB</title>',()=>'<title>'+escape(title)+(path==='/'?'':' · MIXLAB')+'</title>').replace('<meta name="description" content="한국공학대학교 인터랙티브 미디어 연구실 MIXLAB">',()=>'<meta name="description" content="'+escape(description)+'">');
 if(path==='/404'){await writeFile('dist/404.html',page);continue}
 const dir='dist'+path;await mkdir(dir,{recursive:true});await writeFile(dir+'/index.html',page);
}
await rm('.ssr',{recursive:true,force:true});console.log(paths.length+' static routes built');
