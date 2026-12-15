import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codes, connection, listings, output } from '../src/economy.ts';
import { industries, sources, breakdown, neighbors, rankedInputs, supplyOverview } from '../src/network.ts';
import { closeTime, estimate, groups, sectors, inWindow, net, issuers, type Fund } from '../src/flows.ts';
import data from '../src/data/flows.json' with {type:'json'};

const funds=data as Fund[];
const at=closeTime(funds[0].date)+3600000;
const flows=estimate(funds,at);

// Check sector allocations directly against the imported security weights.
// Funds can publish updated holdings after the NAV for the same session.
function sectorAllocation(sector:string,days:1|5){
  const stocks=listings.filter(s=>s.sector===sector);
  return funds.reduce((sum,f)=>{
    const weight=stocks.reduce((total,s)=>total+(f.weights[s.ticker]??0),0);
    const issuance=f.history.slice(0,days).reduce((total,d,i)=>total+(d.shares-f.history[i+1].shares)*d.nav,0);
    return sum+issuance*weight/100;
  },0);
}

test('One overview node per S&P 500 group, including diversified companies and distinct groups sharing a BEA code',()=>{
  assert.equal(listings.length,new Set(listings.map(s=>s.ticker)).size);
  assert.equal(new Set(listings.map(s=>s.cik)).size,500);
  assert.equal(sectors.length,11);
  assert.equal(groups.length,new Set(listings.map(s=>s.group)).size);
  assert.deepEqual(industries.map(n=>n.id).sort(),groups);
  for(const s of listings) assert(industries.some(n=>n.id===s.group&&n.cluster===s.sector));
  assert(industries.every(n=>!n.code||codes.includes(n.code)));
});

test('Supply and ETF views keep the same rows across the index, all sectors and both windows',()=>{
  for(const state of [flows,estimate(funds,at,false,5),estimate(funds,at+86400000)]){
    for(const sector of ['',...sectors]){
      const rows=supplyOverview(sector,state);
      assert.deepEqual(rows.map(r=>r.id),breakdown(sector,state).map(r=>r.id));
      for(const {id,supplier,buyer} of rows){
        if(!sector)assert(supplier&&buyer);
        if(supplier)assert.equal(supplier.b,id);
        if(buyer)assert.equal(buyer.a,id);
        if(sector){
          const edges=neighbors(id);
          assert.deepEqual(supplier,edges.find(e=>e.b===id));
          assert.deepEqual(buyer,edges.find(e=>e.a===id));
        }
      }
    }
  }
});

test('Sector links count each uniquely mapped activity pair once and use mapped buyer output',()=>{
  const owners=(code:string)=>new Set(industries.filter(i=>i.code===code).map(i=>i.cluster));
  for(const row of supplyOverview('',flows)){
    for(const edge of [row.supplier,row.buyer]){
      assert(edge&&'buyerOutput' in edge.record);
      const {a,b,record}=edge;
      assert.notEqual(a,b);
      const buyers=codes.filter(c=>owners(c).size===1&&owners(c).has(b));
      assert.equal(record.buyerOutput,buyers.reduce((s,c)=>s+(output[c]??0),0));
      const pairs=new Set<string>();
      for(const r of record.activities){
        assert.deepEqual(owners(r.supplier),new Set([a]));
        assert.deepEqual(owners(r.buyer),new Set([b]));
        assert.deepEqual(r,connection(r.supplier,r.buyer));
        pairs.add(r.supplier+'|'+r.buyer);
      }
      assert.equal(pairs.size,record.activities.length);
      assert.equal(record.value,record.activities.reduce((s,r)=>s+r.value,0));
      assert.equal(record.coefficient,record.value/record.buyerOutput);
    }
  }
});

test('Every visible production link is backed by a BEA observation',()=>{
  assert.equal(Object.keys(output).length,402);
  assert.equal(codes.reduce((n,a)=>n+codes.filter(b=>connection(a,b)).length,0),43940);
  const ids=new Set(groups);
  for(const edges of groups.map(neighbors)){
    assert.equal(new Set(edges.map(e=>[e.a,e.b].sort().join('|'))).size,edges.length);
    for(const {a,b,record:r} of edges){
      assert(ids.has(a)&&ids.has(b)&&a!==b);
      assert.equal(r.coefficient,r.value/output[r.buyer]);
      assert.deepEqual(connection(r.supplier,r.buyer),r);
    }
  }
  assert(industries.filter(n=>!n.code).every(n=>!neighbors(n.id).length));
  assert(neighbors('Steel').some(e=>e.a==='Steel'&&e.b==='Agricultural & Farm Machinery'));
});
test('GICS drill-down covers each issuer once, including share classes, and reconciles at every level',()=>{
  assert.equal(issuers.length,500);
  for(const g of groups){
    const children=issuers.filter(i=>i.group===g);
    assert(children.length);
    const sum=children.reduce((n,i)=>n+flows.totals.get(i.cik)!,0);
    assert(Math.abs(sum-flows.totals.get(g)!)<1e-5);
  }
  const alphabet=issuers.find(i=>i.tickers.includes('GOOG'))!;
  assert(alphabet.tickers.includes('GOOGL'));
  for(const {fund,weight} of flows.details.get(alphabet.cik)!)assert.equal(weight,(fund.weights.GOOG??0)+(fund.weights.GOOGL??0));
});
test('Zero issuance and missing observations stay distinct at all three levels',()=>{
  const f=funds.find(f=>f.ticker==='XLRE')!;
  const zero=estimate([{...f,previous:f.shares}],at);
  for(const key of ['Real Estate','Data Center REITs',issuers.find(i=>i.group==='Data Center REITs')!.cik]){
    assert.equal(zero.totals.get(key),0);
    assert.equal(estimate([],at).totals.get(key),undefined);
  }
});
test('Restaurants and related service inputs retain their observed weights',()=>{
  assert.equal(connection('518200','722211')?.coefficient,4402/317136);
  assert.equal(connection('517210','722211')?.coefficient,1096/317136);
  assert(rankedInputs('722211').findIndex(e=>e.supplier==='31161A')<rankedInputs('722211').findIndex(e=>e.supplier==='518200'));
  assert(!neighbors('Restaurants').some(e=>e.b==='Restaurants'&&e.record!.supplier==='517210'));
});
test('24h cutoff uses the US market close, including summer and early closes',()=>{
  assert.equal(closeTime('2026-12-14'),Date.parse('2026-12-14T21:00Z'));
  assert.equal(closeTime('2026-07-07'),Date.parse('2026-07-07T20:00Z'));
  assert.equal(closeTime('2026-11-27'),Date.parse('2026-11-27T18:00Z'));
  assert(!inWindow('2026-12-14',closeTime('2026-12-14')-1));
  assert(inWindow('2026-12-14',closeTime('2026-12-14')));
  assert.equal(estimate(funds,at+86400000).totals.size,0);
  assert.equal(estimate(funds,at+86400000,true).details.size,issuers.length+groups.length+sectors.length);
});
test('Estimate uses only matched holdings, with no normalization or price-return signal',()=>{
  assert.equal(flows.included.length,27);
  assert.equal(flows.details.size,issuers.length+groups.length+sectors.length);
  assert.equal(net({...funds[0],nav:58.289007,shares:630648400,previous:633848400}),-186524822.4);
  const total=(ids:string[])=>ids.reduce((n,id)=>n+flows.totals.get(id)!,0);
  const expected=funds.reduce((n,f)=>n+net(f)*Object.values(f.weights).reduce<number>((a,b)=>a+(b??0),0)/100,0);
  assert(Math.abs(total(groups)-expected)<1e-4);
  assert(Math.abs(total(sectors)-expected)<1e-4);
  for(const sector of sectors)assert(Math.abs(flows.totals.get(sector)!-sectorAllocation(sector,1))<1e-4);
  if(!funds.every(f=>f.date==='2026-12-14'&&f.held==='2026-12-11'))return;
  assert.deepEqual([1,-1,0].map(s=>groups.filter(g=>Math.sign(flows.totals.get(g)!)===s).length),[38,68,22]);
  assert.equal(Math.round(flows.totals.get('Industrials')!),213257941);
  assert.equal(Math.round(flows.totals.get('Communication Services')!),-353061366);
});
test('Every node reconciles to its matched fund allocations in either window',()=>{
  for(const days of [1,5] as const){
    const state=estimate(funds,at,false,days);
    for(const id of [...groups,...sectors,...issuers.map(i=>i.cik)]){
      const entries=state.details.get(id)!;
      const sum=entries.reduce((n,e)=>n+net(e.fund,days)*e.weight/100,0);
      assert(Math.abs(sum-state.totals.get(id)!)<1e-4);
    }
  }
});
test('Daily creations distinguish unchanged XLRE shares from changes in NAV',()=>{
  const f=funds.find(f=>f.ticker==='XLRE')!;
  assert(funds.every(f=>f.history.length===6));
  const long=estimate(funds,at+86400000,false,5);
  for(const sector of sectors)assert(Math.abs(long.totals.get(sector)!-sectorAllocation(sector,5))<1e-4);
  assert.equal(estimate(funds,at+86400000).details.size,0);
  if(f.date!=='2026-12-14')return;
  assert.equal(net(f),0);
  assert.notEqual(f.nav,f.history[1].nav);
  assert.equal(net(f,5).toFixed(2),'-6349976.35');
  if(f.held==='2026-12-11')assert.equal(long.totals.get('Real Estate')!.toFixed(2),'-6337623.04');
});

test('Each layered view accounts for every matched ETF contribution exactly once',()=>{
  for(const days of [1,5] as const){
    const state=estimate(funds,at,false,days);
    for(const parent of ['',...sectors,...groups]){
      const bins=sources(parent,state);
      if(!parent)assert.equal(bins.reduce((n,b)=>n+b.funds.size,0),funds.length);
      const rows=groups.includes(parent)?[{id:parent,nodes:[]}]:breakdown(parent,state);
      for(const {id,nodes} of rows){
        const sum=bins.reduce((n,b)=>n+(b.amounts.get(id)??0),0);
        assert(Math.abs(sum-state.totals.get(id)!)<1e-4);
        if(nodes.length)assert(Math.abs(sum-nodes.reduce((n,item)=>n+state.totals.get(item.id)!,0))<1e-4);
      }
    }
  }
});
