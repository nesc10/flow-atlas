import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { closeTime, funds, type Fund } from '../src/flows.ts';
import { query } from './api.ts';

const files:Record<string,string>={
  'index.html':'text/html','atlas.css':'text/css','dist/atlas.js':'text/javascript'
};
const snapshotPath='src/data/flows.json';
let cache:{stamp:string;raw:Buffer;data:Fund[];etag:string}|undefined;
let nextCheck=0;
let updating=false;

// Check one workbook first. A slow or failed update never blocks readers.
function refresh(date:string){
  const now=Date.now();
  if(updating||now<nextCheck||now<closeTime(date)+19*3600000)return;
  nextCheck=now+30*60000;
  updating=true;
  execFile(process.execPath,['scripts/refresh.ts','--after',date],{timeout:240000},error=>{
    updating=false;
    if(error)console.warn('Keeping the last verified snapshot.',error.message.slice(0,280));
  });
}

async function snapshot(){
  try{
    const info=await stat(snapshotPath);
    const stamp=info.ino+':'+info.mtimeMs;
    if(stamp!==cache?.stamp){
      const raw=await readFile(snapshotPath);
      const data:Fund[]=JSON.parse(raw.toString());
      if(data.length!==funds.length||data.some((f,i)=>f.ticker!==funds[i]||f.date!==data[0].date||f.history.length!==6))
        throw Error('Incomplete ETF snapshot');
      const etag='"'+createHash('sha256').update(raw).digest('hex')+'"';
      cache={stamp,raw,data,etag};
    }
  }catch(error){
    if(!cache)throw error;
  }
  refresh(cache.data[0].date);
  return cache;
}

const port=Number(process.env.PORT??8732);
createServer(async(req,res)=>{
  const url=URL.parse(req.url??'','http://127.0.0.1');
  if(!url){res.writeHead(400).end();return;}
  if(!['GET','HEAD'].includes(req.method??'')){
    res.writeHead(405,{Allow:'GET, HEAD'}).end();
    return;
  }
  const key=url.pathname==='/'?'index.html':url.pathname.slice(1);
  try{
    if(key.startsWith('api/')||key===snapshotPath){
      res.setHeader('Content-Type','application/json; charset=utf-8');
      const {data,raw,etag}=await snapshot();
      if(key==='api/v1/snapshot'||key===snapshotPath){
        res.setHeader('ETag',etag);
        res.setHeader('Cache-Control','private, no-cache');
        if(req.headers['if-none-match']===etag){res.writeHead(304).end();return;}
        res.end(raw);
        return;
      }
      const {status,body}=query(url,data,Date.now());
      res.writeHead(status,{'Cache-Control':'no-store'}).end(JSON.stringify(body));
      return;
    }
    if(!Object.hasOwn(files,key)){res.writeHead(404).end();return;}
    const payload=await readFile(key);
    res.writeHead(200,{'Content-Type':files[key]+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(payload);
  }catch{
    res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:'Data unavailable'}));
  }
}).listen(port,'127.0.0.1',()=>console.log('Flow Atlas running at http://127.0.0.1:'+port));
