import { activities } from './activities.ts';
import { codes, connection, names, output, type Link } from './economy.ts';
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

export function directInputs(buyer:string){
  return codes.filter(c=>connection(c,buyer)).map(c=>names[c]).sort((a,b)=>a.localeCompare(b,'en'));
}
// A supplier may also be a buyer. Keep both directions for the map and the full lists.
function industryPartners(group:string){
  const code=activities[group]?.[0];
  const suppliers:Edge[]=[],buyers:Edge[]=[];
  if(code)for(const [other,id] of Object.entries(representative)){
    if(id===group||!sectorOf[id])continue;
    const input=connection(other,code),sale=connection(code,other);
    if(input)suppliers.push({a:id,b:group,record:input});
    if(sale)buyers.push({a:group,b:id,record:sale});
  }
  // Multiple activities can represent one peer. Keep its strongest record on each side.
  function ranked(links:Edge[],key:'a'|'b'){
    const seen=new Set<string>();
    return links.sort((x,y)=>y.record.coefficient-x.record.coefficient).filter(e=>{
      if(seen.has(e[key]))return false;
      seen.add(e[key]);
      return true;
    });
  }
  return {suppliers:ranked(suppliers,'a'),buyers:ranked(buyers,'b')};
}

// Preserve the v1 industry endpoint's five-per-side sample and upstream priority.
export function neighbors(group:string){
  const {suppliers,buyers}=industryPartners(group);
  const inputs=suppliers.slice(0,5);
  return [...inputs,...buyers.filter(b=>!inputs.some(s=>s.a===b.b)).slice(0,5)];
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

const sectorEdges=sectorLinks();
export function supplyPartners(id:string):{suppliers:SupplyEdge[];buyers:SupplyEdge[]}{
  if(sectorOf[id])return industryPartners(id);
  return {suppliers:sectorEdges.filter(e=>e.b===id),buyers:sectorEdges.filter(e=>e.a===id)};
}

export const partnerLimit=3;
export function topPartners(id:string){
  const {suppliers,buyers}=supplyPartners(id);
  return {suppliers:suppliers.slice(0,partnerLimit),buyers:buyers.slice(0,partnerLimit)};
}

export function supplyOverview(sector:string,state:Estimate){
  return breakdown(sector,state).map(({id})=>({id,...topPartners(id)}));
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
