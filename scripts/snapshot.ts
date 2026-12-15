// Read the published State Street and BEA workbook layouts. Use trusted files only.
import { clean, worksheet } from './workbook.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';

const directory = process.argv[2];
assert(directory, 'Pass a directory with members.html, spy.xlsx and bea.xlsx');
const path = (name: string) => resolve(directory, name);
const html = readFileSync(path('members.html'),'utf8');
const revision = html.match(/oldid=(\d+)/)?.[1];
assert(revision);
const table = html.split('id="constituents"')[1].split('</table>')[0];
const spy = worksheet(path('spy.xlsx'),1);
const asOf = spy[2][1].replace(/^As of /,'');
assert(/^\d{1,2}-[A-Za-z]{3}-\d{4}$/.test(asOf));
assert.equal(spy[4][4],'Weight');
const holdings = new Map(spy.filter(r=>r[1] && +r[4]>0).map(r=>[r[1],+r[4]]));
const listings = Array.from(table.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/gs),r=>
  Array.from(r[1].matchAll(/<td\b[^>]*>(.*?)<\/td>/gs), c=>clean(c[1])))
  .filter(r=>r.length).map(([ticker,name,sector,group,,,cik])=>{
    const weight=holdings.get(ticker);
    assert(weight && weight<100 && name && sector && group && /^\d{10}$/.test(cik), 'Check '+ticker);
    return {ticker,name,sector,group,cik,weight};
  });
assert.equal(new Set(listings.map(s=>s.cik)).size,500);
assert.equal(new Set(listings.map(s=>s.ticker)).size,listings.length);
assert.equal(new Set(listings.map(s=>s.sector)).size,11);
const symbols=new Set(listings.map(s=>s.ticker));
const excluded=Array.from(holdings.keys()).filter(t=>!symbols.has(t));
assert(excluded.every(t=>t==='-' || t==='2602335D'),'Review new unmatched holdings: '+excluded);
assert(listings.reduce((v,s)=>v+s.weight,0)>97);

const use = worksheet(path('bea.xlsx'),4);
assert.equal(use[0][0],'The Use Table (Supply-Use Framework), 2017');
assert.equal(use[413][0],'T018');
const buyers=use[5].slice(2,404);
assert.equal(new Set(buyers).size,402);
const names: Record<string,string>={};
const output: Record<string,number>={};
const inputs: Record<string,number[]>={};
buyers.forEach((code,i)=>{
  names[code]=use[4][i+2];
  output[code]=Number(use[413][i+2]);
});
for(const row of use.slice(6,408)) {
  const code=row[0];
  if(names[code]) assert.equal(names[code],row[1]);
  names[code]=row[1];
  inputs[code]=buyers.map((_,i)=>Number(row[i+2] || 0));
  assert(Math.abs(inputs[code].reduce((s,n)=>s+n,0)-Number(row[404]||0))<25,code);
}
buyers.forEach((code,i)=>{
  const sum=(data:Record<string,number[]>)=>Object.values(data).reduce((s,v)=>s+v[i],0);
  assert(Math.abs(sum(inputs)-Number(use[408][i+2]||0))<25,code);
  assert(Number.isFinite(output[code]) && output[code]>=0);
});
const hashes=Object.fromEntries(['spy.xlsx','members.html','bea.xlsx'].map(name=>
  [name,createHash('sha256').update(readFileSync(path(name))).digest('hex')]));
const save=(file:string,data:unknown)=>writeFileSync('src/data/'+file+'.json',JSON.stringify(data)+'\n');
// Use SPY to verify membership locally. Keep fund weights out of the public snapshot.
save('market',{asOf,revision,listings:listings.map(({weight,...entry})=>entry)});
save('economy',{buyers,names,output,inputs});
save('sources',hashes);
console.log({asOf,revision,listings:listings.length,excluded,industries:buyers.length});
