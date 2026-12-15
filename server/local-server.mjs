// Local-only. Static files come exclusively from dist/, never the project root.
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createAIHandler} from './ai-service.mjs';
const root=resolve('dist'),handle=createAIHandler(process.env);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
 try{
  const host=req.headers.host;
  if(!host||!/^((localhost|127\.0\.0\.1)(:\d+)?|\[::1\](:\d+)?)$/.test(host)){res.writeHead(403);res.end();return;}
  const url=new URL(req.url??'/',`http://${host}`);
  if(url.pathname.startsWith('/api/')){
   let size=0;const chunks=[];
   for await(const chunk of req){size+=chunk.length;if(size>18000){res.writeHead(413);res.end();return;}chunks.push(chunk);}
   const response=await handle(new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})}));
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const pathname=decodeURIComponent(url.pathname);if(pathname.split('/').some(p=>p.startsWith('.'))){res.writeHead(404);res.end();return;}
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+sep)){res.writeHead(404);res.end();return;}
  try{if(!(await stat(path)).isFile())throw Error();res.setHeader('Content-Type',types[extname(path)]??'application/octet-stream');res.setHeader('Cache-Control','no-cache');res.end(req.method==='HEAD'?undefined:await readFile(path));}catch{res.writeHead(404);res.end('먼저 npm run build를 실행하세요.');}
 }catch{res.writeHead(500);res.end('요청을 처리하지 못했어요.');}
});
server.requestTimeout=30000;server.headersTimeout=10000;
server.on('error',()=>{console.error('8787 포트를 사용할 수 없어요. 이미 실행한 서버가 있는지 확인하세요.');process.exitCode=1;});
server.listen(8787,'127.0.0.1',()=>console.log('TAC-FLOW: http://127.0.0.1:8787 (유료 요청은 화면에서 직접 선택할 때만 실행)'));
