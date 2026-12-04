import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createReadStream,existsSync,statSync} from 'node:fs';
import {join,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const port=Number(process.env.PORT)||4173;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
if(!existsSync(join(root,'index.html')))throw Error('먼저 npm run build를 실행해 주세요.');
const server=createServer((req,res)=>{
 let path;
 try{path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return}
 if(path!==resolve(root)&&!path.startsWith(resolve(root)+sep)){res.writeHead(403).end();return}
 if(existsSync(path)&&statSync(path).isDirectory())path=join(path,'index.html');
 if(!existsSync(path)||!statSync(path).isFile()){res.statusCode=404;path=join(root,'404.html')}
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
 if(req.method==='HEAD'){res.end();return}createReadStream(path).on('error',()=>res.destroy()).pipe(res);
});
const openWindow=process.argv.includes('--open') && process.platform==='win32';
let retryPort=port;
server.on('error',err=>{
  if(openWindow && err.code==='EADDRINUSE' && retryPort===port){
    retryPort=0;
    server.listen(0,'127.0.0.1');
  }else{console.error(err.message);process.exitCode=1}
});
server.on('listening',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/';
  console.log('MIXLAB  '+url);
  if(openWindow)spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
});
server.listen(port,'127.0.0.1');