import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { tmpdir } from 'node:os';
import { sessionDate as date, worksheet } from './workbook.ts';
import { advances, needsRefresh } from './updates.ts';
import { listings } from '../src/economy.ts';
import { holdingsURL, navURL, type Fund } from '../src/flows.ts';
import { funds, sectorFunds } from './etfs.ts';

const check=process.argv[2]==='--check';
const directory=check?undefined:process.argv[2];
const dir=directory?resolve(directory):mkdtempSync(join(tmpdir(),'flow-atlas-'));
const status=(data:Fund[])=>({session:data[0].date,holdingsThrough:data.map(f=>f.held).sort()[0]});
const stocks=new Set(listings.map(s=>s.ticker));

const run=promisify(execFile);
async function read(ticker:string,nav:boolean) {
  const file=join(dir,(nav?'nav':'')+ticker.toLowerCase()+'.xlsx');
  if(!directory)await run('curl',['-fsSL','--max-time','25','--retry','1',nav?navURL(ticker):holdingsURL(ticker),'-o',file]);
  const rows=worksheet(file,1,nav?10:Infinity).filter(Boolean);
  assert.equal(rows[1][1],ticker);
  return rows;
}
async function collect(ticker:string):Promise<Fund> {
  const nav=await read(ticker,true);
  const held=await read(ticker,false);
  assert.equal(nav[2][2],'Shares Outstanding');
  assert.equal(held[3][4],'Weight');
  const [latest,before]=nav.slice(3,5);
  const fund:Fund={ticker,date:date(latest[0]),prior:date(before[0]),held:date(held[2][1]),
    shares:Number(latest[2]),previous:Number(before[2]),nav:Number(latest[1]),weights:{},
    history:nav.slice(3,9).map(row=>({date:date(row[0]),shares:Number(row[2]),nav:Number(row[1])}))};
  assert(fund.date>fund.prior && fund.held<=fund.date && fund.held>=fund.prior,'Holdings outside session');
  assert(fund.shares>0 && fund.previous>0 && fund.nav>0);
  assert.equal(fund.history.length,6);
  for(const [i,day] of fund.history.entries()){
    assert(day.shares>0 && day.nav>0 && Number.isFinite(Date.parse(day.date)));
    if(i===0)continue;
    const next=fund.history[i-1];
    assert(next.date>day.date && Math.abs(next.nav/day.nav-1)<.3 && Math.abs(next.shares/day.shares-1)<.5,
      'Review date, split or large change');
  }
  for(const row of held.slice(4)){
    if(!stocks.has(row[1]) || !(Number(row[4])>0)) continue;
    assert(!fund.weights[row[1]]);
    fund.weights[row[1]]=Number(row[4]);
  }
  const weight=Object.values(fund.weights).reduce<number>((s,v)=>s+(v??0),0);
  assert(weight>0 && weight<=102 && (!sectorFunds.has(ticker)||weight>95),'Invalid portfolio coverage: '+ticker);
  console.log(ticker,fund.date,'verified');
  return fund;
}
async function refresh() {
  const path='src/data/flows.json';
  const last=check?status(JSON.parse(readFileSync(path,'utf8'))):undefined;
  if(last&&!needsRefresh(last,Date.now()))return;
  // Bound parallel downloads. Wait for each batch before cleaning up its files.
  const records:Fund[]=[];
  for(let i=0;i<funds.length;i+=4){
    const batch=await Promise.allSettled(funds.slice(i,i+4).map(collect));
    for(const item of batch){
      if(item.status==='rejected')throw item.reason;
      records.push(item.value);
    }
  }
  assert.equal(new Set(records.map(r=>r.history.map(d=>d.date).join())).size,1,'Wait for matching sessions across the sample');
  if(last&&!advances(last,status(records)))return;
  const temporary=path+'.'+process.pid+'.tmp';
  writeFileSync(temporary,JSON.stringify(records)+'\n');
  renameSync(temporary,path);
}
try { await refresh(); } finally {
  if(!directory) rmSync(dir,{recursive:true,force:true});
}
