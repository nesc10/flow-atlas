import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { closeTime, funds, issuers, type Fund } from '../src/flows.ts';
import { asOf, revision } from '../src/economy.ts';
import { summarize } from '../src/published.ts';

const data:Fund[]=JSON.parse(await readFile('src/data/flows.json','utf8'));
assert.deepEqual(data.map(f=>f.ticker),funds);
assert(data.every(f=>f.date===data[0].date&&f.history.length===6),'Incomplete ETF snapshot');
const snapshot=summarize(data);
const close=closeTime(snapshot.session);
assert(close<=Date.now()&&Date.now()-close<7*86400000,'Verify the last ETF close before publishing');
assert(Math.abs(Date.parse(asOf)-close)<7*86400000,'SPY holdings are out of date');
for(const period of [snapshot.day,snapshot.week]){
  assert(issuers.every(c=>Number.isFinite(period.totals[c.cik])),'Missing issuer estimate');
}
const site='dist/pages';
await mkdir(site,{recursive:true});
const result=await build({
  entryPoints:['src/pages.ts'],bundle:true,minify:true,target:'es2022',write:false,
  define:{SNAPSHOT:JSON.stringify(snapshot)}
});
const script=result.outputFiles[0].text;
assert(!/Simulated flows|"weights":|"history":|"shares":|\bD07\b/.test(script),'Unexpected demo or source data in public build');
await mkdir(site+'/dist',{recursive:true});
await writeFile(site+'/dist/atlas.js',script);
const html=await readFile('index.html','utf8');
await writeFile(site+'/index.html',html.replace(/atlas.js\?v=\d+/, 'atlas.js?v='+Date.now()));
for(const file of ['design.html','atlas.css','LICENSE'])await copyFile(file,site+'/'+file);
console.log('Published estimates for',snapshot.session,'·',snapshot.count,'ETFs · SPY',asOf,'· revision',revision);
