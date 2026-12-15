import {listings} from './economy.ts';
import { closeTime } from './issuer.ts';
export { closeTime, funds, holdingsURL, navURL } from './issuer.ts';

export interface Fund {
  ticker:string;
  date:string;
  prior:string;
  held:string;
  shares:number;
  previous:number;
  nav:number;
  history:{date:string;shares:number;nav:number}[];
  weights:Partial<Record<string,number>>;
}

export const sectors=[...new Set(listings.map(s=>s.sector))];
export const groups=[...new Set(listings.map(s=>s.group))].sort();
export const sectorOf=Object.fromEntries(listings.map(s=>[s.group,s.sector]));

// Combine share classes only after their individual portfolio weights are known.
export const issuers=Array.from(new Set(listings.map(s=>s.cik))).map(cik=>{
  const shares=listings.filter(s=>s.cik===cik);
  const {group,name}=shares[0];
  return {cik,group,name:name.replace(/ \(Class [A-Z]\)$/,''),tickers:shares.map(s=>s.ticker)};
});

export const inWindow=(date:string,now:number)=>now>=closeTime(date) && now-closeTime(date)<86400000;
export function net(f:Fund,days:1|5=1){
  if(days===1)return (f.shares-f.previous)*f.nav;
  return f.history.slice(0,5).reduce((total,d,i)=>total+(d.shares-f.history[i+1].shares)*d.nav,0);
}

export function estimate(data:Fund[],now:number,archive=false,days:1|5=1){
  const session=data.map(f=>f.date).filter(s=>closeTime(s)<=now).sort().at(-1);
  const included=data.filter(f=>f.date===session && (archive||days===5||inWindow(f.date,now)));
  const stocks=new Map(listings.map(s=>[s.ticker,s]));
  const details=new Map<string,{fund:Fund;weight:number;flow:number}[]>();
  const totals=new Map<string,number>();
  for(const f of included){
    const weights=new Map<string,number>();
    for(const [ticker,weight] of Object.entries(f.weights)){
      const stock=stocks.get(ticker);
      if(!stock || !weight) continue;
      for(const key of [stock.cik,stock.group,stock.sector])
        weights.set(key,(weights.get(key)??0)+weight);
    }
    for(const [key,weight] of weights){
      const flow=net(f,days)*weight/100;
      const contributions=details.get(key)??[];
      contributions.push({fund:f,weight,flow});
      details.set(key,contributions);
      totals.set(key,(totals.get(key)??0)+flow);
    }
  }
  return {session,included,totals,details,days};
}
export type Estimate=ReturnType<typeof estimate> & {directions?:Record<string,number[]>};
