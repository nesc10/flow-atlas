import { listings } from './economy.ts';
import type { Fund } from './flows.ts';

// Fictional funds and share changes, independent of issuer files and wall time.
// Each row describes one sector or industry and the five latest changes in millions.
const scenarios:[string,number,number,number,number,number][]=[
  ['Industrials',4,-1,2,-3,1],
  ['Health Care',-2,1,3,1,-1],
  ['Information Technology',-5,2,1,3,1],
  ['Financials',2,-1,-2,-1,1],
  ['Materials',1,1,-2,2,-1],
  ['Consumer Discretionary',-1,-1,1,2,1],
  ['Real Estate',0,-1,1,-1,-1],
  ['Utilities',-1,1,-1,1,2],
  ['Communication Services',-4,-2,2,1,-1],
  ['Consumer Staples',1,1,-1,1,1],
  ['Energy',-3,2,1,2,-1],
  ['Steel',2,-1,-1,1,1],
  ['Copper',-1,1,1,-1,1],
  ['Semiconductors',2,-1,-2,-1,1],
  ['Aerospace & Defense',1,1,1,-1,-1],
  ['Biotechnology',1,-1,1,-1,-1],
  ['Restaurants',1,1,-1,-1,-1],
  ['Electric Utilities',-1,1,-1,1,1],
  ['Oil & Gas Exploration & Production',1,1,-1,-1,-1]
];

const dates=['2026-12-14','2026-12-11','2026-12-10','2026-12-09','2026-12-08','2026-12-07'];
export const demoFunds:Fund[]=scenarios.map(([name,...changes],i)=>{
  const stocks=listings.filter(s=>s.sector===name||s.group===name);
  const units=stocks.map((_,j)=>1+(j*7+i)%11);
  const total=units.reduce((a,b)=>a+b,0);
  const weights=Object.fromEntries(stocks.map((s,j)=>[s.ticker,100*units[j]/total]));
  let shares=100_000_000;
  const history=dates.map((date,j)=>{
    const day={date,shares,nav:36+(i*13+j*7)%39};
    shares-=(changes[j]??0)*1_000_000;
    return day;
  });
  return {ticker:'D'+String(i+1).padStart(2,'0'),date:dates[0],prior:dates[1],held:dates[0],
    shares:history[0].shares,previous:history[1].shares,nav:history[0].nav,weights,history};
});
