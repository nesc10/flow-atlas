import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoFunds } from '../src/demo.ts';
import { closeTime, estimate, groups, issuers, net, sectors } from '../src/flows.ts';
import { color, flowLabel } from '../src/text.ts';

test('Both demo periods work without a local snapshot or the current date',()=>{
  const at=closeTime(demoFunds[0].date);
  const ids=[...sectors,...groups,...issuers.map(c=>c.cik)];
  for(const fund of demoFunds){
    assert.match(fund.ticker,/^D\d\d$/);
    assert.equal(fund.history.length,6);
    const sum=Object.values(fund.weights).reduce<number>((total,w)=>total+(w??0),0);
    assert(Math.abs(sum-100)<1e-8);
  }
  for(const days of [1,5] as const){
    const state=estimate(demoFunds,at,false,days);
    assert.equal(state.included.length,demoFunds.length);
    assert(ids.every(id=>Number.isFinite(state.totals.get(id))));
    const total=sectors.reduce((sum,id)=>sum+state.totals.get(id)!,0);
    const issued=demoFunds.reduce((sum,f)=>sum+net(f,days),0);
    assert(Math.abs(total-issued)<1e-4);
  }
  const day=estimate(demoFunds,at);
  assert(day.totals.get('Steel')!>0);
  assert(day.totals.get('Copper')!<0);
  assert.equal(day.totals.get('Real Estate'),0);
  assert.notEqual(day.totals.get('Steel'),estimate(demoFunds,at,false,5).totals.get('Steel'));
});

test('Real Estate labels distinguish a real zero, an outflow and missing coverage',()=>{
  const at=closeTime(demoFunds[0].date);
  const amount=(data:typeof demoFunds,now:number,days:1|5=1)=>estimate(data,now,false,days).totals.get('Real Estate');
  const day=amount(demoFunds,at);
  assert.equal(color(day),'flat');
  assert.equal(flowLabel(day),'$0 · Unchanged');
  const week=amount(demoFunds,at,5);
  assert.equal(color(week),'negative');
  assert.equal(flowLabel(week),'−$114M');
  for(const missing of [amount(demoFunds,at+86400000),amount(demoFunds.filter(f=>f.ticker!=='D07'),at)]){
    assert.equal(color(missing),'missing');
    assert.equal(flowLabel(missing),'No data');
  }
});
