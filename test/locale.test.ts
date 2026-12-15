import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sectors } from '../src/flows.ts';
import { dateLabel, label, setLanguage, zhName } from '../src/locale.ts';
import { flowLabel, format } from '../src/text.ts';

test('Translate sectors and industries without changing the underlying names',()=>{
  assert.equal(label('Real Estate'),'Real Estate');
  setLanguage(true);
  try{
    for(const id of sectors)assert.notEqual(label(id),id);
    assert.equal(label('Real Estate'),'房地产');
    assert.equal(label('Steel'),'钢铁');
    assert.equal(label('Semiconductors'),'半导体');
    assert.equal(label('NVIDIA Corporation'),'NVIDIA Corporation');
    assert.match(dateLabel('2026-12-14','2026-12-08'),/8.*14/);
  }finally{setLanguage(false);}
  assert.equal(label('Steel'),'Steel');
  assert.equal(zhName('Steel'),'钢铁');
});

test('Changing display units preserves the sign and distinguishes zero from missing data',()=>{
  assert.equal(format(5469160.4),'+$5.47M');
  setLanguage(true);
  try{
    assert.equal(format(5469160.4),'+$546.9万');
    assert.equal(format(-353000000),'−$3.53亿');
    assert.equal(flowLabel(0),'$0 · 持平');
    assert.equal(flowLabel(undefined),'无数据');
  }finally{setLanguage(false);}
  assert.equal(flowLabel(0),'$0 · Unchanged');
  assert.equal(flowLabel(undefined),'No data');
});
