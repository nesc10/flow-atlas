import { closeTime, estimate, groups, sectors, type Estimate, type Fund } from './flows.ts';

// The public bundle has only rounded results. Issuer workbooks and per-fund inputs stay on the runner.
const rounded=(value:number)=>Number(value.toPrecision(4));
export function summarize(data:Fund[]){
  const session=data[0].date;
  function period(days:1|5){
    const state=estimate(data,closeTime(session),true,days);
    const totals=Object.fromEntries([...state.totals].map(([id,value])=>[id,rounded(value)]));
    const directions:Record<string,number[]>={};
    for(const id of [...sectors,...groups]){
      const sums=new Map<number,number>();
      for(const {flow} of state.details.get(id)??[]){
        const sign=Math.sign(flow);
        sums.set(sign,(sums.get(sign)??0)+flow);
      }
      directions[id]=[...sums.values()].map(rounded);
    }
    const marketNet=rounded(sectors.reduce((sum,id)=>sum+(state.totals.get(id)??0),0));
    return {totals,directions,marketNet};
  }
  const holdingsThrough=data.map(f=>f.held).sort()[0];
  return {session,weekStart:data[0].history[4].date,holdingsThrough,symbols:data.map(f=>f.ticker),day:period(1),week:period(5)};
}
export type Published=ReturnType<typeof summarize>;

export function publishedEstimate(snapshot:Published,days:1|5):Estimate{
  const {totals,directions}=days===1?snapshot.day:snapshot.week;
  return {session:snapshot.session,days,totals:new Map(Object.entries(totals)),directions,
    included:[],details:new Map()};
}
