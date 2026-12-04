import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createReadStream,existsSync,statSync} from 'node:fs';
import {join,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const port=Number(process.env.PORT)||4173;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
if(!existsSync(join(root,'index.html')))throw Error('먼저 npm run build를 실행해 주세요.');
const server=createServer((req,res)=>{
 let path;
 try{path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return}
 if(path!==resolve(root)&&!path.startsWith(resolve(root)+sep)){res.writeHead(403).end();return}
 if(existsSync(path)&&statSync(path).isDirectory())path=join(path,'index.html');
 if(!existsSync(path)||!statSync(path).isFile()){res.statusCode=404;path=join(root,'404.html')}
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
 let range;
 if(extname(path)==='.mp4'){
   const size=statSync(path).size;
   res.setHeader('Accept-Ranges','bytes');
   res.setHeader('Content-Length',size);
   const requested=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
   if(req.method==='GET' && requested && (requested[1]||requested[2])){
     const start=requested[1]?Number(requested[1]):Math.max(0,size-Number(requested[2]));
     const end=requested[1] && requested[2]?Math.min(size-1,Number(requested[2])):size-1;
     if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size,'Content-Length':0}).end();return}
     range={start,end};
     res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});
   }
 }
 if(req.method==='HEAD'){res.end();return}createReadStream(path,range).on('error',()=>res.destroy()).pipe(res);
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
