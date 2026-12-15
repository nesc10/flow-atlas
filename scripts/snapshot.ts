// Read the published State Street and BEA workbook layouts. Use trusted files only.
import { worksheet } from './workbook.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';

const directory = process.argv[2];
assert(directory, 'Pass a directory with bea.xlsx');
const path = (name: string) => resolve(directory, name);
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
const hashes=Object.fromEntries(['bea.xlsx'].map(name=>
  [name,createHash('sha256').update(readFileSync(path(name))).digest('hex')]));
const save=(file:string,data:unknown)=>writeFileSync('src/data/'+file+'.json',JSON.stringify(data)+'\n');
save('economy',{buyers,names,output,inputs});
save('sources',hashes);
console.log({industries:buyers.length});
