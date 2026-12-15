export const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const color=(flow?:number)=>flow===undefined?'missing':flow>0?'positive':flow<0?'negative':'flat';
export function format(v?:number){
  if(v===undefined) return 'No data';
  if(!v) return '$0';
  const x=Math.abs(v), sign=v>0?'+':'−';
  const [base,suffix]=x>=1e9?[1e9,'B']:x>=1e6?[1e6,'M']:x>=1e3?[1e3,'K']:[1,''];
  return sign+'$'+Number((x/base).toFixed(x/base<10?2:1))+suffix;
}
export const flowLabel=(v?:number)=>v===0?'$0 · Unchanged':format(v);
