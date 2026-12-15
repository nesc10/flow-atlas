import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clean, worksheet } from './workbook.ts';

const wiki='https://en.wikipedia.org/wiki/List_of_S%26P_500_companies';
const spyURL='https://www.ssga.com/us/en/intermediary/library-content/products/fund-data/etfs/us/holdings-daily-us-en-spy.xlsx';

export function verifyMembers(html:string,spy:string[][]){
  const revision=html.match(/"wgRevisionId":(\d+)/)?.[1]??html.match(/oldid=(\d+)/)?.[1];
  const table=html.split('id="constituents"')[1]?.split('</table>')[0];
  assert(revision&&table,'Missing Wikipedia revision or constituents table');
  assert.equal(spy[1][1],'SPY');
  const asOf=spy[2][1].replace(/^As of /,'');
  assert(/^\d{1,2}-[A-Za-z]{3}-\d{4}$/.test(asOf)&&Number.isFinite(Date.parse(asOf)));
  assert.equal(spy[4][4],'Weight');
  const holdings=new Map(spy.slice(5).filter(r=>r[1]&&+r[4]>0).map(r=>[r[1],+r[4]]));
  let coverage=0;
  const listings=Array.from(table.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs),r=>
    Array.from(r[1].matchAll(/<td\b[^>]*>(.*?)<\/td>/gs),c=>clean(c[1])))
    .filter(r=>r.length).map(([ticker,name,sector,group,,,cik])=>{
      const weight=holdings.get(ticker);
      assert(/^[A-Z][A-Z0-9.\-]{0,9}$/.test(ticker)&&name&&sector&&group&&/^\d{10}$/.test(cik),'Invalid member record');
      assert(weight&&weight<100,'Missing SPY match for '+ticker);
      coverage+=weight;
      holdings.delete(ticker);
      return {ticker,name,sector,group,cik};
    });
  assert.equal(new Set(listings.map(s=>s.cik)).size,500,'Unexpected issuer count');
  assert.equal(new Set(listings.map(s=>s.sector)).size,11,'Unexpected sector count');
  assert(coverage>97&&coverage<=101,'Insufficient SPY coverage');
  // Exclude cash and tiny non-equity residuals. Never drop unmatched stock symbols.
  for(const [symbol,weight] of holdings)
    assert(symbol==='-'||(/^\d/.test(symbol)&&weight<0.001),'Unmatched SPY position: '+symbol);
  return {asOf,revision,listings};
}

if(import.meta.main){
  const offline=process.argv[2];
  const dir=offline??mkdtempSync(join(tmpdir(),'atlas-members-'));
  try{
    if(!offline)for(const [file,url] of [['members.html',wiki],['spy.xlsx',spyURL]]){
      execFileSync('curl',['-fsSL','--retry','2','--max-time','45','-A','FlowAtlas/0.2 (https://github.com/nesc10/flow-atlas)',url,'-o',join(dir,file)]);
    }
    const market=verifyMembers(readFileSync(join(dir,'members.html'),'utf8'),worksheet(join(dir,'spy.xlsx'),1));
    const file='src/data/market.json';
    const temp=file+'.'+process.pid+'.tmp';
    writeFileSync(temp,JSON.stringify(market)+'\n');
    renameSync(temp,file);
    console.log('Verified',market.listings.length,'listings against SPY as of',market.asOf,'· Wikipedia revision',market.revision);
  }finally{
    if(!offline)rmSync(dir,{recursive:true,force:true});
  }
}
