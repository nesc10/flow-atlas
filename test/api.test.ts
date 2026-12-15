import { test } from 'node:test';
import assert from 'node:assert/strict';
import { query } from '../scripts/api.ts';
import { closeTime, estimate, groups, issuers, sectors, type Fund } from '../src/flows.ts';
import { neighbors } from '../src/network.ts';
import data from '../src/data/flows.json' with { type:'json' };

const funds=data as Fund[];
const now=closeTime(funds[0].date)+3600000;
function request(path:string,time=now){
  const {status,body}=query(new URL('/api/v1/'+path,'http://localhost'),funds,time);
  return {status,body:JSON.parse(JSON.stringify(body))};
}

test('API totals match the UI at every level for both estimation windows',()=>{
  for(const window of ['24h','5d']){
    const state=estimate(funds,now,false,window==='24h'?1:5);
    for(const [level,count] of [['sector',sectors.length],['industry',groups.length],['company',issuers.length]] as const){
      const {status,body}=request(`flows?level=${level}&window=${window}`);
      assert.equal(status,200);
      assert.equal(body.results.length,count);
      assert.equal(body.etfCount,funds.length);
      assert.equal(body.latestClose,funds[0].date);
      for(const row of body.results){
        assert.equal(row.flowUsd,state.totals.get(row.cik??row.industry??row.sector));
        const sum=row.contributions.reduce((n:number,r:{flowUsd:number})=>n+r.flowUsd,0);
        assert(Math.abs(sum-row.flowUsd)<1e-5);
      }
    }
  }
});

test('Filters resolve one issuer for either share class and narrow by industry and sector',()=>{
  const goog=request('flows?ticker=goog').body.results;
  assert.deepEqual(goog,request('flows?ticker=GOOGL').body.results);
  assert.equal(goog.length,1);
  const steel=request('flows?industry=Steel&level=company&sector=materials').body.results;
  assert(steel.length>0);
  for(const c of steel)assert.equal(c.industry,'Steel');
  assert.equal(request('flows?industry=Steel&level=company&sector=Energy').status,404);
  assert.equal(request('flows?industry=Oil%20%26%20Gas%20Exploration%20%26%20Production').status,200);
});

test('Expired 24h data is null while the explicit last close remains queryable',()=>{
  const later=now+86400000;
  const expired=request('flows?industry=Steel',later).body;
  assert.equal(expired.available,false);
  assert.equal(expired.results[0].flowUsd,null);
  assert.deepEqual(expired.results[0].contributions,[]);
  assert.equal(request('flows?industry=Steel&window=latest',later).body.results[0].flowUsd,
    request('flows?industry=Steel').body.results[0].flowUsd);
  const unchanged=funds.map(f=>({...f,previous:f.shares}));
  const result=query(new URL('http://localhost/api/v1/flows?sector=Real+Estate'),unchanged,now);
  assert.equal(JSON.parse(JSON.stringify(result.body)).results[0].flowUsd,0);
});

test('Supply data includes the exact directed BEA ratios, independent of ETF availability',()=>{
  const {body}=request('supply?industry=steel',now+86400000);
  assert.equal(body.year,2017);
  assert.equal(body.flowUsd,null);
  const edges=neighbors('Steel');
  assert.equal(body.buyers.length+body.suppliers.length,edges.length);
  for(const {a,b,record} of edges){
    const row=a==='Steel'?body.buyers.find((r:{industry:string})=>r.industry===b)
      :body.suppliers.find((r:{industry:string})=>r.industry===a);
    assert.equal(row.inputShareOfBuyerOutput,record.coefficient);
    assert.equal(row.inputUsdMillions,record.value);
  }
  const other=request('supply?industry=Industrial+Conglomerates').body;
  assert.equal(other.activity,null);
  assert.deepEqual(other.buyers,[]);
});

test('Supply overviews preserve the matching ETF scope and never pick a default industry',()=>{
  for(const sector of ['',...sectors]){
    const filter=sector?'sector='+encodeURIComponent(sector):'level=sector';
    const key=sector?'industry':'sector';
    const {status,body}=request('supply?'+filter+'&window=5d');
    assert.equal(status,200);
    assert.equal(body.level,key);
    assert.equal(body.window,'5d');
    const etf=request('flows?level='+key+(sector?'&'+filter:'')+'&window=5d').body;
    assert.equal(body.results.length,etf.results.length);
    for(const row of body.results){
      const match=etf.results.find((f:Record<string,unknown>)=>f[key]===row[key]);
      assert.equal(row.flowUsd,match.flowUsd);
      assert.deepEqual(row.supplier,row.suppliers[0]??null);
      assert.deepEqual(row.buyer,row.buyers[0]??null);
      assert(row.suppliers.length<=3&&row.buyers.length<=3);
      if(!sector){
        assert.equal(row.suppliers.length,3);
        assert.equal(row.buyers.length,3);
        assert(row.supplier.sector&&row.buyer.sector);
      }
    }
  }
  const expired=request('supply?level=sector',now+86400000).body;
  assert.equal(expired.available,false);
  assert(expired.results[0].supplier.inputUsdMillions>0);
  assert.equal(expired.results[0].flowUsd,null);
});

test('Invalid queries never silently broaden to all sectors',()=>{
  for(const path of ['supply?level=industry','supply?level=sector&sector=Materials','flows?level=stock','flows?window=1d','flows?symbol=NVDA','flows?ticker=','flows?ticker=A&ticker=B',
    'flows?level=sector&ticker=NVDA','supply','supply?industry=Steel&sector=Materials']){
    assert.equal(request(path).status,400,path);
  }
  for(const path of ['flows?ticker=UNKNOWN','supply?industry=Unknown','missing'])assert.equal(request(path).status,404);
});
