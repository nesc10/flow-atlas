import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advances, needsRefresh } from '../scripts/updates.ts';
import { sessionDate } from '../scripts/workbook.ts';
import { closeTime } from '../src/issuer.ts';

const friday='2026-12-11',monday='2026-12-14';
const last={session:friday,holdingsThrough:friday,spyDate:friday};
const early={...last,session:monday};
const final={session:monday,holdingsThrough:monday,spyDate:monday};
const close=closeTime(monday);

test('A complete batch waits for the next New York close before contacting the issuer',()=>{
  assert.equal(needsRefresh(last,close-1,()=>assert.fail('Too early')),false);
  assert.equal(needsRefresh(last,close,()=>friday),false);
  assert.equal(needsRefresh(last,close,()=>monday),true);
  assert.equal(needsRefresh(last,close,()=>'2026-12-15'),false);
  assert.equal(closeTime('2026-12-24'),Date.parse('2026-12-24T18:00Z'));
  assert.equal(closeTime('2026-07-10'),Date.parse('2026-07-10T20:00Z'));
});

test('A preliminary close is rechecked for portfolio and SPY updates',()=>{
  const now=close+12*3600000;
  const read=(ticker:string,nav:boolean)=>nav||ticker==='SPY'?monday:friday;
  assert.equal(needsRefresh(early,now,read),false);
  assert.equal(needsRefresh(early,now,()=>monday),true);
  assert.equal(needsRefresh({...early,holdingsThrough:monday},now,read),true);
  assert.equal(needsRefresh(final,now,()=>assert.fail('Already complete')),false);
  assert.equal(needsRefresh({session:monday,holdingsThrough:friday},now,()=>monday),true);
});

test('Only a later close or improved holdings can replace a published snapshot',()=>{
  assert(advances(last,early));
  assert(advances(early,final));
  assert(!advances(early,early));
  assert(!advances(final,last));
  assert(!advances(final,early));
  assert(!advances({...early,spyDate:monday},{...early,holdingsThrough:monday}));
  assert.equal(sessionDate('As of 14-Dec-2026'),sessionDate('14-Dec-2026'));
});
