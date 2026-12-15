import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyMembers } from '../scripts/members.ts';
import { listings } from '../src/economy.ts';

const rows=listings.map((s,i)=>[i===0?'NEW':s.ticker,s.name,s.sector,s.group,'','',s.cik]);
const html='<script>"wgRevisionId":42</script><table id="constituents">'+rows.map(row=>
  '<tr>'+row.map(cell=>'<td>'+cell.replaceAll('&','&amp;')+'</td>').join('')+'</tr>').join('')+'</table>';
const spy=[[],['','SPY'],['','As of 2-Jan-2026'],[],['','','','','Weight'],
  ...rows.map(([ticker])=>['',ticker,'','',String(100/rows.length)])];

test('A new ticker and source metadata propagate without publishing SPY weights',()=>{
  const result=verifyMembers(html,spy);
  assert.equal(result.revision,'42');
  assert.equal(result.asOf,'2-Jan-2026');
  assert.deepEqual(result.listings[0],{...listings[0],ticker:'NEW'});
});

test('A partial list, mismatched SPY position or wrong fund stops the build',()=>{
  assert.throws(()=>verifyMembers(html,spy.slice(0,-1)),/Missing SPY/);
  assert.throws(()=>verifyMembers(html,[...spy,['','UNMATCHED','','','0.02']]),/Unmatched SPY/);
  assert.throws(()=>verifyMembers(html,[[],['','OTHER'],...spy.slice(2)]));
  assert.throws(()=>verifyMembers('<html></html>',spy),/Missing Wikipedia/);
});
