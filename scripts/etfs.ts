import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export function parseEtfs(source:string){
  const config=parse(source,{maxAliasCount:0});
  assert(config&&typeof config==='object','Expected an ETF configuration');
  assert.deepEqual(Object.keys(config).sort(),['industries','probes','sectors'],'Expected sectors, industries and probes');
  const {sectors,industries,probes}=config;
  assert(Array.isArray(sectors)&&Array.isArray(industries),'Use lists of State Street tickers');
  const funds:string[]=[...sectors,...industries];
  assert(funds.length,'Configure at least one ETF');
  const seen=new Set<string>();
  for(const ticker of funds){
    assert(typeof ticker==='string'&&/^[A-Z]{1,5}$/.test(ticker),'Invalid ETF ticker: '+ticker);
    assert(!seen.has(ticker),'Duplicate ETF ticker: '+ticker);
    seen.add(ticker);
  }
  assert(probes&&Object.keys(probes).length===2&&seen.has(probes.nav)&&seen.has(probes.holdings),
    'Both probes.nav and probes.holdings must be configured ETFs');
  return {funds,sectorFunds:new Set<string>(sectors),navProbe:String(probes.nav),holdingsProbe:String(probes.holdings)};
}

export const {funds,sectorFunds,navProbe,holdingsProbe}=parseEtfs(
  readFileSync(new URL('../config/etfs.yaml',import.meta.url),'utf8'));
