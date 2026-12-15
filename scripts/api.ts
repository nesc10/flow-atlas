import { closeTime, estimate, groups, issuers, sectorOf, sectors, type Fund } from '../src/flows.ts';
import { names, useURL } from '../src/economy.ts';
import { industries, neighbors, supplyOverview, type SupplyEdge } from '../src/network.ts';

const api='/api/v1';
const examples=[
  '/flows?level=sector&window=24h',
  '/flows?level=industry&sector=Materials',
  '/flows?level=company&industry=Steel&window=5d',
  '/flows?ticker=NVDA&window=latest',
  '/supply?level=sector',
  '/supply?sector=Materials',
  '/supply?industry=Steel',
  '/snapshot'
].map(path=>api+path);

export function query(url:URL,data:Fund[],now:number){
  const params=url.searchParams;
  const error=(status:number,message:string)=>({status,body:{error:message}});
  if(url.pathname===api||url.pathname===api+'/'){
    return {status:200,body:{examples,windows:['24h','5d','latest'],levels:['sector','industry','company']}};
  }
  const supply=url.pathname===api+'/supply';
  if(!supply&&url.pathname!==api+'/flows')return error(404,'Unknown API route');
  const allowed=supply?['level','sector','industry','window']:['level','sector','industry','ticker','window'];
  for(const [key,value] of params){
    if(!allowed.includes(key)||params.getAll(key).length!==1||!value.trim())return error(400,'Invalid parameter: '+key);
  }
  const get=(key:string)=>params.get(key)?.trim().toLowerCase();
  const window=get('window')??'24h';
  if(!['24h','5d','latest'].includes(window))return error(400,'Expected window=24h, 5d or latest');
  const level=get('level')??(params.has('ticker')?'company':params.has('industry')?'industry':'sector');
  if(!['sector','industry','company'].includes(level))return error(400,'Expected level=sector, industry or company');
  if(supply&&([params.has('level'),params.has('sector'),params.has('industry')].filter(Boolean).length!==1||
    (params.has('level')&&level!=='sector')))return error(400,'Choose level=sector, a sector or an industry');
  if(params.has('ticker')&&level!=='company'||params.has('industry')&&level==='sector')
    return error(400,'Filter requires a more detailed level');
  const industry=groups.find(g=>g.toLowerCase()===get('industry'));
  const sector=sectors.find(s=>s.toLowerCase()===get('sector'));
  const ticker=get('ticker')?.toUpperCase();
  if(params.has('industry')&&!industry)return error(404,'Unknown industry');
  if(params.has('sector')&&!sector)return error(404,'Unknown sector');
  const state=estimate(data,now,window==='latest',window==='5d'?5:1);
  const meta={
    window,latestClose:state.session??null,
    closeUtc:state.session?new Date(closeTime(state.session)).toISOString():null,
    available:state.included.length>0,etfCount:state.included.length,
    currency:'USD',measure:'Estimated ETF net issuance allocated by holding weight'
  };
  const flow=(id:string)=>state.totals.get(id)??null;
  if(supply&&!industry){
    const key=sector?'industry':'sector';
    const partner=(edge:SupplyEdge,side:'a'|'b')=>({
      [key]:edge[side],flowUsd:flow(edge[side]),inputUsdMillions:edge.record.value,
      inputShareOfBuyerOutput:edge.record.coefficient
    });
    const results=supplyOverview(sector??'',state).map(({id,suppliers,buyers})=>{
      const upstream=suppliers.map(e=>partner(e,'a')),downstream=buyers.map(e=>partner(e,'b'));
      return {[key]:id,flowUsd:flow(id),supplier:upstream[0]??null,buyer:downstream[0]??null,
        suppliers:upstream,buyers:downstream};
    });
    return {status:200,body:{...meta,level:key,sector,source:useURL,year:2017,results}};
  }
  if(supply&&industry){
    const code=industries.find(n=>n.id===industry)!.code;
    const edges=neighbors(industry);
    const related=(input:boolean)=>edges.filter(e=>input?e.b===industry:e.a===industry).map(e=>{
      const id=input?e.a:e.b;
      const r=e.record;
      return {industry:id,flowUsd:flow(id),supplierActivity:names[r.supplier],buyerActivity:names[r.buyer],
        inputUsdMillions:r.value,inputShareOfBuyerOutput:r.coefficient};
    });
    return {status:200,body:{...meta,industry,flowUsd:flow(industry),activity:code?names[code]:null,
      source:useURL,year:2017,suppliers:related(true),buyers:related(false)}};
  }

  const allocation=(id:string)=>({
    flowUsd:flow(id),
    contributions:(state.details.get(id)??[]).map(e=>({
      etf:e.fund.ticker,holdingsDate:e.fund.held,weightPct:e.weight,flowUsd:e.flow
    }))
  });
  const matches=(g:string)=>(!sector||sectorOf[g]===sector)&&(!industry||industry===g);
  const results=level==='sector'
    ?sectors.filter(s=>!sector||sector===s).map(s=>({sector:s,...allocation(s)}))
    :level==='industry'
      ?groups.filter(matches).map(g=>({sector:sectorOf[g],industry:g,...allocation(g)}))
      :issuers.filter(c=>matches(c.group)&&(!ticker||c.tickers.includes(ticker))).map(c=>({
        sector:sectorOf[c.group],industry:c.group,name:c.name,tickers:c.tickers,cik:c.cik,...allocation(c.cik)
      }));
  if(!results.length)return error(404,'No matching S&P 500 entries');
  results.sort((a,b)=>(b.flowUsd??-Infinity)-(a.flowUsd??-Infinity));
  return {status:200,body:{...meta,level,results}};
}
