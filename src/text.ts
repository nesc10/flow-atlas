import { chinese, label, t } from './locale.ts';
import { topPartners, type SupplyEdge } from './network.ts';

// Historical weights select the links. Display peers by name to avoid implying a current ranking.
export function displayLinks(group:string){
  const {suppliers,buyers}=topPartners(group);
  const peer=(edge:SupplyEdge)=>label(edge.a===group?edge.b:edge.a);
  return [...suppliers,...buyers].sort((a,b)=>peer(a).localeCompare(peer(b),chinese?'zh-CN':'en'));
}

export const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const color=(flow?:number)=>flow===undefined?'missing':flow>0?'positive':flow<0?'negative':'flat';
export function format(v?:number){
  if(v===undefined) return t('No data','无数据');
  if(!v) return '$0';
  const x=Math.abs(v), sign=v>0?'+':'−';
  const [base,suffix]=chinese?(x>=1e8?[1e8,'亿']:x>=1e4?[1e4,'万']:[1,'']):
    x>=1e9?[1e9,'B']:x>=1e6?[1e6,'M']:x>=1e3?[1e3,'K']:[1,''];
  if(x<.01)return sign+'<$0.01';
  return sign+'$'+Number((x/base).toFixed(x/base<10?2:1))+suffix;
}
export const flowLabel=(v?:number)=>v===0?t('$0 · Unchanged','$0 · 持平'):format(v);
