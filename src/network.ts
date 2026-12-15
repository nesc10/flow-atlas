import { activities } from './activities.ts';
import { codes, connection, output, type Link } from './economy.ts';
import { groups, issuers, sectorOf, sectors, type Estimate } from './flows.ts';

export interface Edge {a:string;b:string;record:Link}
export interface SectorEdge {
  a:string;b:string;
  record:{value:number;coefficient:number;buyerOutput:number;activities:Link[]};
}
export type SupplyEdge=Edge|SectorEdge;
export const industries=groups.map(id=>({id,code:activities[id]?.[0],cluster:sectorOf[id]}));

// A product may span several equity groups. Do not replicate its national
// purchases across every REIT, bank or software segment as separate links.
const representative:Record<string,string>={
  '492000':'Air Freight & Logistics','4B0000':'Other Specialty Retail',
  '523A00':'Investment Banking & Brokerage','531HST':'Multi-Family Residential REITs',
  '221100':'Electric Utilities','211000':'Oil & Gas Exploration & Production',
  '531ORE':'Real Estate Services','52A000':'Diversified Banks','518200':'Data Processing & Outsourced Services',
  '511200':'Application Software','5241XX':'Property & Casualty Insurance',
  '522A00':'Consumer Finance','331110':'Steel','722211':'Restaurants',
  '31161A':'Packaged Foods & Meats','311224':'Agricultural Products & Services'
};
for(const code of codes){
  const peers=groups.filter(g=>activities[g]?.[0]===code);
  if(peers.length===1 && !representative[code]) representative[code]=peers[0];
}
delete representative['2122A0']; // Multiple ores including iron, gold and silver.

export function rankedInputs(buyer:string){
  return codes.map(c=>connection(c,buyer)).filter((r):r is Link=>!!r).sort((a,b)=>b.value-a.value);
}
// Keep the exact BEA record even when several industries use the same activity.
export function neighbors(group:string){
  const code=activities[group]?.[0];
  const edges:Edge[]=[];
  if(!code)return edges;
  for(const upstream of [true,false]){
    const links:Edge[]=[];
    for(const [other,id] of Object.entries(representative)){
      const record=upstream?connection(other,code):connection(code,other);
      if(!record||id===group||!sectorOf[id])continue;
      links.push({a:upstream?id:group,b:upstream?group:id,record});
    }
    let count=0;
    for(const link of links.sort((a,b)=>b.record.coefficient-a.record.coefficient)){
      if(edges.some(e=>e.a===link.b && e.b===link.a || e.a===link.a && e.b===link.b))continue;
      edges.push(link);
      if(++count===5)break;
    }
  }
  return edges;
}

// A BEA activity is counted once. Exclude activities shared by different GICS sectors.
function sectorLinks(){
  const mapped=new Map<string,Set<string>>();
  for(const {code,cluster} of industries){
    if(!code)continue;
    if(!mapped.has(code))mapped.set(code,new Set());
    mapped.get(code)!.add(cluster);
  }
  const bySector=new Map(sectors.map(s=>[s,[...mapped].filter(([,set])=>set.size===1&&set.has(s)).map(([code])=>code)]));
  const edges:SectorEdge[]=[];
  for(const [b,buyers] of bySector){
    const buyerOutput=buyers.reduce((sum,code)=>sum+(output[code]??0),0);
    if(!buyerOutput)continue;
    for(const [a,suppliers] of bySector){
      if(a===b)continue;
      const activities=suppliers.flatMap(s=>buyers.map(t=>connection(s,t))).filter((r):r is Link=>!!r);
      if(!activities.length)continue;
      activities.sort((x,y)=>y.value-x.value);
      const value=activities.reduce((sum,r)=>sum+r.value,0);
      edges.push({a,b,record:{value,coefficient:value/buyerOutput,buyerOutput,activities}});
    }
  }
  return edges.sort((x,y)=>y.record.value-x.record.value);
}

// Keep the same center rows as ETF flows. Show one leading relationship per side.
export function supplyOverview(sector:string,state:Estimate){
  const links=sector?[]:sectorLinks();
  return breakdown(sector,state).map(({id})=>{
    const edges:SupplyEdge[]=sector?neighbors(id):links;
    return {id,supplier:edges.find(e=>e.b===id),buyer:edges.find(e=>e.a===id)};
  });
}

export const shortSector:Record<string,string>={
  'Information Technology':'Tech','Consumer Discretionary':'Discretionary',
  'Consumer Staples':'Staples','Communication Services':'Communications'
};

// Each allocation is counted only once, at the middle layer of the active view.
export function sources(focus:string,state:Estimate){
  const ids=!focus?sectors:sectorOf[focus]?[focus]:groups.filter(g=>sectorOf[g]===focus);
  const bins=new Map<string,{id:string;funds:Set<string>;amounts:Map<string,number>;total:number}>();
  function add(id:string,flow:number,ticker?:string){
    const key=focus&&ticker?ticker:flow===0?'Unchanged':flow>0?'Inflow':'Outflow';
    let bin=bins.get(key);
    if(!bin){
      bin={id:key,funds:new Set(),amounts:new Map(),total:0};
      bins.set(key,bin);
    }
    if(ticker)bin.funds.add(ticker);
    bin.total+=flow;
    bin.amounts.set(id,(bin.amounts.get(id)??0)+flow);
  }
  for(const id of ids){
    if(state.directions)for(const flow of state.directions[id])add(id,flow);
    else for(const {fund,flow} of state.details.get(id)??[])add(id,flow,fund.ticker);
  }
  return [...bins.values()].sort((a,b)=>b.total-a.total);
}

export function breakdown(sector:string,state:Estimate){
  const value=(id:string)=>state.totals.get(id)??0;
  const ids=sector?groups.filter(g=>sectorOf[g]===sector):sectors;
  return ids.map(id=>{
    const nodes=sector?issuers.filter(c=>c.group===id).map(c=>({id:c.cik,name:c.tickers.join(' / ')})):
      groups.filter(g=>sectorOf[g]===id).map(g=>({id:g,name:g}));
    nodes.sort((a,b)=>Math.abs(value(b.id))-Math.abs(value(a.id)));
    return {id,nodes};
  }).sort((a,b)=>value(b.id)-value(a.id));
}

// Compact captions only. Search, breadcrumbs and detail views use the full names.
const captions:Record<string,string>={
  'Aerospace & Defense':'Aerospace & Defense','Movies & Entertainment':'Movies & TV','Packaged Foods & Meats':'Packaged Foods','Agricultural & Farm Machinery':'Farm Machinery',
  'Air Freight & Logistics':'Air Freight','Cargo Ground Transportation':'Road Freight',
  'Construction & Engineering':'Construction','Construction Machinery & Heavy Transportation Equipment':'Heavy Machinery',
  'Data Processing & Outsourced Services':'Data Processing','Diversified Support Services':'Support Services',
  'Electrical Components & Equipment':'Electrical Parts','Environmental & Facilities Services':'Environmental',
  'Heavy Electrical Equipment':'Heavy Electrical','Human Resource & Employment Services':'HR Services',
  'Industrial Conglomerates':'Conglomerates','Industrial Machinery & Supplies & Components':'Industrial Machinery',
  'Passenger Ground Transportation':'Ground Transit','Research & Consulting Services':'Consulting',
  'Trading Companies & Distributors':'Trading & Distribution','Life Sciences Tools & Services':'Life Sciences Tools',
  'Electronic Equipment & Instruments':'Electronic Instruments','Electronic Manufacturing Services':'Electronics Mfg.',
  'IT Consulting & Other Services':'IT Consulting','Internet Services & Infrastructure':'Internet Infrastructure',
  'Semiconductor Materials & Equipment':'Chip Equipment','Technology Hardware, Storage & Peripherals':'Tech Hardware',
  'Asset Management & Custody Banks':'Asset Management','Commercial & Residential Mortgage Finance':'Mortgage Finance',
  'Financial Exchanges & Data':'Exchanges & Data','Investment Banking & Brokerage':'Investment Banking',
  'Life & Health Insurance':'Life & Health','Property & Casualty Insurance':'Property & Casualty',
  'Transaction & Payment Processing Services':'Payments','Fertilizers & Agricultural Chemicals':'Fertilizers',
  'Metal, Glass & Plastic Containers':'Containers','Paper & Plastic Packaging Products & Materials':'Packaging',
  'Apparel, Accessories & Luxury Goods':'Apparel & Luxury','Automobile Manufacturers':'Automakers',
  'Automotive Parts & Equipment':'Auto Parts','Computer & Electronics Retail':'Electronics Retail',
  'Home Improvement Retail':'Home Improvement','Hotels, Resorts & Cruise Lines':'Hotels & Cruises',
  'Specialized Consumer Services':'Consumer Services','Multi-Family Residential REITs':'Multifamily REITs',
  'Single-Family Residential REITs':'Single-Family REITs','Independent Power Producers & Energy Traders':'Independent Power',
  'Integrated Telecommunication Services':'Integrated Telecom','Interactive Home Entertainment':'Interactive Games',
  'Interactive Media & Services':'Interactive Media','Wireless Telecommunication Services':'Wireless',
  'Agricultural Products & Services':'Agriculture','Consumer Staples Merchandise Retail':'Staples Retail',
  'Distillers & Vintners':'Wine & Spirits','Soft Drinks & Non-alcoholic Beverages':'Soft Drinks',
  'Oil & Gas Equipment & Services':'Oilfield Services','Oil & Gas Exploration & Production':'Oil & Gas E&P',
  'Oil & Gas Refining & Marketing':'Refining & Marketing','Oil & Gas Storage & Transportation':'Storage & Transport'
};
export const caption=(id:string)=>captions[id]??id;
