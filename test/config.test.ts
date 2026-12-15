import assert from 'node:assert/strict';
import { test } from 'node:test';
import { funds, parseEtfs, navProbe, holdingsProbe } from '../scripts/etfs.ts';
import { needsRefresh } from '../scripts/updates.ts';
import data from '../src/data/flows.json' with {type:'json'};

const sample='sectors: [XLK]\nindustries: [XME]\nprobes: {nav: XME, holdings: XLK}';

test('ETF configuration controls order, sector checks and issuer probes',()=>{
  const config=parseEtfs(sample);
  assert.deepEqual(config.funds,['XLK','XME']);
  assert.deepEqual([...config.sectorFunds],['XLK']);
  assert.equal(config.navProbe,'XME');
  assert.equal(config.holdingsProbe,'XLK');
  assert.deepEqual(data.map(f=>f.ticker),funds);
  const seen:string[]=[];
  const last={session:'2026-12-14',holdingsThrough:'2026-12-11'};
  needsRefresh(last,Date.parse('2026-12-15T12:00Z'),ticker=>{seen.push(ticker);return last.session;});
  assert.deepEqual(seen,[navProbe,holdingsProbe]);
});

test('Reject duplicate, invalid or empty lists and probes outside the sample',()=>{
  assert.throws(()=>parseEtfs(sample.replace('[XME]','[XLK]')),/Duplicate/);
  assert.throws(()=>parseEtfs(sample.replace('[XME]','[xme]')),/Invalid/);
  assert.throws(()=>parseEtfs(sample.replace('[XME]','[]').replace('[XLK]','[]')),/at least one/);
  assert.throws(()=>parseEtfs(sample.replace('nav: XME','nav: XLB')),/probes.nav/);
  assert.throws(()=>parseEtfs(sample.replace('industries:','industry:')),/industries/);
});
