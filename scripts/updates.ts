import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closeTime, holdingsURL, navURL } from '../src/issuer.ts';
import { sessionDate, worksheet } from './workbook.ts';

export interface Status {session:string; holdingsThrough:string; spyDate?:string}

// A later close can use the previous session's weights. For the same close, never downgrade them.
export function advances(last:Status,next:Status){
  if(next.session!==last.session)return next.session>last.session;
  const spy=next.spyDate??'',prior=last.spyDate??'';
  return next.holdingsThrough>=last.holdingsThrough && spy>=prior &&
    (next.holdingsThrough>last.holdingsThrough || spy>prior);
}

function fileDate(ticker:string,nav:boolean){
  const dir=mkdtempSync(join(tmpdir(),'atlas-check-'));
  try{
    const file=join(dir,'probe.xlsx');
    execFileSync('curl',['-fsSL','--max-time','25','--retry','1',nav?navURL(ticker):holdingsURL(ticker),'-o',file]);
    const rows=worksheet(file,1,5).filter(Boolean);
    assert.equal(rows[1][1],ticker);
    return sessionDate(nav?rows[3][0]:rows[2][1]);
  }finally{
    rmSync(dir,{recursive:true,force:true});
  }
}

// XPH and XLB were among the last files posted in the observed batch.
// The probe only decides whether a full collection is worthwhile.
export function needsRefresh(last:Status,now:number,read=fileDate){
  if(last.holdingsThrough===last.session&&(!last.spyDate||last.spyDate>=last.session)){
    const next=new Date(last.session+'T00:00:00Z');
    do{next.setUTCDate(next.getUTCDate()+1);}while([0,6].includes(next.getUTCDay()));
    if(now<closeTime(next.toISOString().slice(0,10)))return false;
  }
  const session=read('XPH',true);
  if(session>last.session)return closeTime(session)<=now;
  if(session<last.session)return false;
  if(last.holdingsThrough<session)return read('XLB',false)>=session;
  return !!last.spyDate&&last.spyDate<session&&read('SPY',false)>=session;
}

if(import.meta.main){
  const [owner,repo]=process.env.GITHUB_REPOSITORY!.split('/');
  const url=`https://${owner}.github.io/${repo}/status.json?check=${Date.now()}`;
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Cannot check the published snapshot: '+response.status);
  const last:Status=await response.json();
  for(const date of [last.session,last.holdingsThrough,last.spyDate])assert(/^\d{4}-\d{2}-\d{2}$/.test(date??''));
  const changed=needsRefresh(last,Date.now());
  console.log(changed?'New issuer files detected':'No newer files. Skipping collection and deployment.',last);
  appendFileSync(process.env.GITHUB_OUTPUT!,`changed=${changed}\nprevious=${JSON.stringify(last)}\n`);
}
