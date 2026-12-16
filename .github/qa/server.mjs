import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
export const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
export async function readPublic(root,pathname){
  let relative=decodeURIComponent(pathname).slice(1);
  if(relative.split('/').some(x=>x.startsWith('.')))throw Error('private');
  if(!relative||relative.endsWith('/'))relative+='index.html';
  const file=path.resolve(root,relative);
  if(!file.startsWith(path.resolve(root)+path.sep))throw Error('escape');
  return {body:await fs.readFile(file),contentType:types[path.extname(file)]||'application/octet-stream'};
}
export async function createServer(root){
  const server=http.createServer(async(req,res)=>{
    try{
      if(req.method!=='GET'&&req.method!=='HEAD')throw Error('read-only');
      const {body,contentType}=await readPublic(root,new URL(req.url,'http://localhost').pathname);
      const zip=/gzip/.test(req.headers['accept-encoding']||'')&&/text|json|svg/.test(contentType),data=zip?gzipSync(body):body;
      res.writeHead(200,{'Content-Type':contentType,'Content-Length':data.length,'Cache-Control':'public,max-age=3600',Vary:'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{})});res.end(req.method==='HEAD'?undefined:data);
    }catch{res.writeHead(404);res.end('Not found');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
