import { test } from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/flows.json' with {type:'json'};
import { closeTime, estimate, groups, issuers, sectors, type Fund } from '../src/flows.ts';
import { publishedEstimate, summarize } from '../src/published.ts';
import { sources } from '../src/network.ts';
import { color, flowLabel } from '../src/text.ts';

const funds=data as Fund[];
const at=closeTime(funds[0].date);
const snapshot=summarize(funds);

test('Pages publishes both windows from verified estimates and no raw fund records',()=>{
  assert.equal(snapshot.session,funds[0].date);
  assert.equal(snapshot.holdingsThrough,funds.map(f=>f.held).sort()[0]);
  assert.equal(summarize([{...funds[0],held:funds[0].prior},...funds.slice(1)]).holdingsThrough,funds[0].prior);
  assert.deepEqual(snapshot.symbols,funds.map(f=>f.ticker));
  assert.equal(snapshot.weekStart,funds[0].history[4].date);
  assert.doesNotMatch(JSON.stringify(snapshot),/"(history|shares|nav|previous|weights|ticker|held|fund|prior)":/);
  for(const days of [1,5] as const){
    const local=estimate(funds,at,true,days);
    const page=publishedEstimate(snapshot,days);
    const net=sectors.reduce((sum,id)=>sum+local.totals.get(id)!,0);
    assert.equal((days===1?snapshot.day:snapshot.week).marketNet,Number(net.toPrecision(4)));
    assert.equal(page.totals.size,local.totals.size);
    assert.equal(page.details.size,0);
    for(const id of [...sectors,...groups,...issuers.map(i=>i.cik)]){
      assert.equal(page.totals.get(id),Number(local.totals.get(id)!.toPrecision(4)),id);
    }
    for(const id of [...sectors,...groups]){
      const sums=new Map<number,number>();
      for(const {flow} of local.details.get(id)!){
        const sign=Math.sign(flow);
        sums.set(sign,(sums.get(sign)??0)+flow);
      }
      const bins=sources(groups.includes(id)?id:'',page);
      const visible=bins.flatMap(b=>b.amounts.has(id)?[b.amounts.get(id)!]:[]);
      assert.deepEqual(visible,[...sums.values()].map(n=>Number(n.toPrecision(4))).sort((a,b)=>b-a));
    }
  }
});

test('Published zero issuance cannot be mistaken for absent holdings',()=>{
  const fund=funds.find(f=>estimate([f],at).totals.has('Real Estate'))!;
  const zero=publishedEstimate(summarize([{...fund,previous:fund.shares}]),1);
  const flat=zero.totals.get('Real Estate');
  assert.equal(color(flat),'flat');
  assert.equal(flowLabel(flat),'$0 · Unchanged');
  assert.equal(sources('Real Estate',zero)[0].id,'Unchanged');
  const missing=publishedEstimate(summarize([{...fund,weights:{}}]),1).totals.get('Real Estate');
  assert.equal(color(missing),'missing');
  assert.equal(flowLabel(missing),'No data');
});
