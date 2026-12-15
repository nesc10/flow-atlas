import raw from './data/economy.json' with { type: 'json' };
import market from './data/market.json' with { type: 'json' };

export const { listings, asOf, revision }=market;
export const useURL='https://apps.bea.gov/industry/xls/io-annual/Use_SUT_Framework_2017_DET.xlsx';
export const names: Record<string,string>=raw.names;
export const output: Record<string,number>=raw.output;
const inputs: Record<string,number[]>=raw.inputs;
const column=new Map(raw.buyers.map((code,i)=>[code,i]));
export const codes=Object.keys(names);
export interface Link { supplier:string; buyer:string; value:number; coefficient:number }

// The row is a commodity. The denominator is the buyer industry's basic-price output.
export function connection(supplier:string,buyer:string):Link|undefined {
  const i=column.get(buyer);
  if(i===undefined || !output[buyer] || supplier===buyer) return;
  const value=inputs[supplier]?.[i];
  if(!(value>0)) return;
  return {supplier,buyer,value,coefficient:value/output[buyer]};
}
