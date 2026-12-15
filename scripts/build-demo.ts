import assert from 'node:assert/strict';
import { appendFile, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { closeTime, issuers, type Fund } from '../src/flows.ts';
import { funds } from './etfs.ts';
import { asOf, revision } from '../src/economy.ts';
import { summarize } from '../src/published.ts';
import { advances } from './updates.ts';
import { sessionDate } from './workbook.ts';

const data:Fund[]=JSON.parse(await readFile('src/data/flows.json','utf8'));
assert.deepEqual(data.map(f=>f.ticker),funds);
assert(data.every(f=>f.date===data[0].date&&f.history.length===6),'Incomplete ETF snapshot');
const snapshot=summarize(data);
const status={session:snapshot.session,holdingsThrough:snapshot.holdingsThrough,spyDate:sessionDate(asOf)};
if(process.env.PREVIOUS_STATUS&&!advances(JSON.parse(process.env.PREVIOUS_STATUS),status)){
  console.log('Waiting for the remaining issuer files. Keeping the published snapshot.');
  process.exit(0);
}
const close=closeTime(snapshot.session);
assert(close<=Date.now()&&Date.now()-close<7*86400000,'Verify the last ETF close before publishing');
assert(status.spyDate<=status.session&&status.spyDate>=data[0].prior,'SPY holdings outside the reporting window');
for(const period of [snapshot.day,snapshot.week]){
  assert(issuers.every(c=>Number.isFinite(period.totals[c.cik])),'Missing issuer estimate');
}
const result=await build({
  entryPoints:['src/pages.ts'],bundle:true,minify:true,target:'es2022',write:false,
  define:{SNAPSHOT:JSON.stringify(snapshot)}
});
const script=result.outputFiles[0].text;
assert(!/Simulated flows|"weights":|"history":|"shares":|\bD07\b/.test(script),'Unexpected demo or source data in public build');
const site='dist/pages';
await rm(site,{recursive:true,force:true});
await mkdir(site+'/dist',{recursive:true});
await writeFile(site+'/status.json',JSON.stringify(status)+'\n');
await writeFile(site+'/dist/atlas.js',script);
const html=await readFile('index.html','utf8');
await writeFile(site+'/index.html',html.replace(/atlas.js\?v=\d+/, 'atlas.js?v='+Date.now()));
for(const file of ['atlas.css','LICENSE'])await copyFile(file,site+'/'+file);
if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'publish=true\n');
console.log('Published estimates for',snapshot.session,'·',snapshot.symbols.length,'ETFs · SPY',asOf,'· revision',revision);
