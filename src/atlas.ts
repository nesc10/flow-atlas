import { asOf, revision, listings, names, output, useURL } from './economy.ts';
import { estimate, funds, groups, net, holdingsURL, issuers, navURL, sectorOf, sectors, type Estimate, type Fund } from './flows.ts';
import { industries, neighbors, rankedInputs, shortSector, sources, type SupplyEdge } from './network.ts';
import { publishedEstimate, type Published } from './published.ts';
import { scene } from './scene.ts';
import { color, flowLabel, format, escape as esc } from './text.ts';

const $=(id:string)=>document.getElementById(id)!;
const report=$('report') as HTMLDialogElement;
const input=$('search') as HTMLInputElement;
const menu=$('menu');
const panel=$('panel');
const detail=$('detail');
const chart=scene(select,edge=>choose('',edge));
let data:Fund[]=[];
let published:Published|undefined;
let archive=false;
let state:Estimate;
const calculate=(days:1|5)=>published?publishedEstimate(published,days):estimate(data,Date.now(),archive,days);
let selected='';
let supply=false;
const value=(id:string)=>state.totals.get(id);
const amount=(n?:number)=>`<b class="amount ${color(n)}">${format(n)}</b>`;
const link=(url:string,name:string)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`;
const rate=(r:number)=>r<.0001?'&lt;0.01%':(r*100).toFixed(2)+'%';
const shortDate=()=>state.session?new Date(state.session+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Unavailable';
const row=(g:string)=>`<button class="row" data-group="${esc(g)}"><span>${esc(g)}</span>${amount(value(g))}</button>`;
const ranked=(names:string[])=>names.slice().sort((a,b)=>(value(b)??0)-(value(a)??0));

function apiLink(params:Record<string,string>,route='flows'){
  if(published||location.protocol==='file:')return '';
  const window=archive?'latest':state.days===5?'5d':'24h';
  const url='/api/v1/'+route+'?'+new URLSearchParams({...params,window});
  return link(url,'View JSON');
}

function select(id:string,action:string){
  if(action==='history'){setPeriod(1,true);return;}
  if(action==='bucket'){
    const bin=sources(selected,state).find(b=>b.id===id)!;
    panel.hidden=false;chart.mark(id);panel.scrollTop=0;
    if(published){
      detail.innerHTML=`<h3>${state.days===5?'5 sessions':'Last close'} · ${shortDate()}</h3>
        <h2>${esc(id)}</h2>${amount(bin.total)}
        <p>Estimated ETF allocations in this direction, before offsetting flows.</p>
        ${[...bin.amounts].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([name,flow])=>
          `<div class="row"><span>${esc(name)}</span>${amount(flow)}</div>`).join('')}`;
      return;
    }
    const funds=state.included.filter(f=>bin.funds.has(f.ticker));
    const single=funds.length===1;
    detail.innerHTML=`<h3>${state.days===5?'5 trading sessions':'US close'} · ${shortDate()}</h3>
      <h2>${esc(id)}${single&&selected?' · '+esc(selected):''}</h2>${amount(bin.total)}
      <p>${single?'Allocated to matched stocks in this view.':'Matched S&P 500 holdings · '+funds.length+' ETFs'}</p>
      ${funds.map(f=>{
        const entries=(selected?[selected]:sectors).flatMap(k=>state.details.get(k)??[]).filter(r=>r.fund===f);
        const allocated=entries.reduce((n,e)=>n+e.flow,0);
        const weight=entries.reduce((n,e)=>n+e.weight,0);
        return `<details ${single?'open':''}><summary>${f.ticker} ${amount(allocated)}</summary>
          <p>ETF net issuance ${amount(net(f,state.days))} · matched weight ${weight.toFixed(2)}%</p>
          ${historyTable(f)}
          ${link(navURL(f.ticker),'State Street NAV')+' · '+link(holdingsURL(f.ticker),'Holdings')}</details>`;
      }).join('')}`;
    return;
  }
  if(action==='open'){
    if(sectors.includes(id))show(id);
    else if(sectorOf[id])pickGroup(id);
    else pickIssuer(id);
    return;
  }
  choose(id);
}
function historyTable(f:Fund){
  return `<table><thead><tr><th>Close</th><th>Shares</th><th>NAV</th></tr></thead><tbody>${f.history.map(d=>
    `<tr><td>${d.date.slice(5)}</td><td>${d.shares.toLocaleString('en-US')}</td><td>$${d.nav.toFixed(4)}</td></tr>`
  ).join('')}</tbody></table>`;
}
function choose(id='',edge?:SupplyEdge){
  chart.mark(id,edge);
  panel.hidden=!id&&!edge;
  if(panel.hidden)return;
  if(edge?.record){
    const r=edge.record;
    detail.innerHTML='buyerOutput' in r?`<h3>Sector inputs · BEA 2017</h3><h2>${esc(edge.a)} → ${esc(edge.b)}</h2>
      <p>${rate(r.coefficient)} of mapped buyer output</p>
      <p>$${r.value.toLocaleString('en-US')}M of inputs / $${r.buyerOutput.toLocaleString('en-US')}M of output</p>
      <p>US production estimates for activities mapped to a single sector. Actual purchases by S&amp;P 500 companies may differ.</p>
      <details><summary>Mapped inputs (${r.activities.length})</summary>
      ${r.activities.map(t=>`<div class="row"><span>${esc(names[t.supplier])} → ${esc(names[t.buyer])}</span><b>$${t.value.toLocaleString('en-US')}M</b></div>`).join('')}</details>
      ${link(useURL,'BEA use table')}<h3>Sectors</h3>${row(edge.a)}${row(edge.b)}`:
      `<h3>Supply · BEA 2017</h3><h2>${esc(names[r.supplier])} → ${esc(names[r.buyer])}</h2>
      <p>${rate(r.coefficient)} of buyer output</p>
      <p>$${r.value.toLocaleString('en-US')}M of inputs / $${output[r.buyer].toLocaleString('en-US')}M of output</p>
      ${link(useURL,'BEA use table')}<h3>Related sub-industries</h3>${row(edge.a)}${row(edge.b)}`;
  }else if(id){
    const company=issuers.find(c=>c.cik===id);
    const group=industries.find(n=>n.id===id);
    const entries=state.details.get(id)??[];
    const upstream=group?.code?rankedInputs(group.code):[];
    const direct=group?neighbors(id):[];
    const zero=value(id)===0;
    const unchanged=entries.every(e=>e.fund.history.slice(0,state.days).every(d=>d.shares===e.fund.history[state.days].shares));
    detail.innerHTML=`${company?`<h3>${company.tickers.join(' / ')} · ${esc(company.group)}</h3>`:''}
      <h2>${esc(company?.name??id)}</h2><b class="amount ${color(value(id))}">${flowLabel(value(id))}</b>
      <p>${value(id)!==undefined?(state.days===5?'5-session ETF estimate · ':'ETF estimate · ')+shortDate():published||state.included.length?'No matched ETF holding for this selection.':'No eligible US close in the past 24 hours. Choose Last close to see the latest estimate.'}</p>
      ${apiLink(company?{ticker:company.tickers[0]}:group?{industry:id}:{sector:id})}
      ${zero?`<p>${published?'Matched ETF allocations sum to zero.':unchanged?'Matched ETF shares outstanding did not change.':'Positive and negative estimates cancel out.'} Trading can still occur.</p>`:''}
      ${id==='Real Estate'?'<p>Equity real estate investment trusts (REITs) and real estate services, including offices, housing, data centers and warehouses.</p>':''}
      ${entries.length?`<details ${zero||company?'open':''}><summary>Fund contributions</summary>${entries.map(({fund:f,weight,flow})=>
        `<div class="row">${link(navURL(f.ticker),f.ticker)} ${link(holdingsURL(f.ticker),weight.toFixed(3)+'%')} ${amount(flow)}</div>
        <p class="calculation">${f.history[state.days].shares.toLocaleString('en-US')} → ${f.shares.toLocaleString('en-US')} shares</p>
        <p class="calculation">NAV $${f.history[state.days].nav.toFixed(4)} → $${f.nav.toFixed(4)}</p>`
      ).join('')}<p>Daily change in ETF shares × closing NAV × matched weight</p></details>`:''}
      ${published&&state.directions?.[id]?.length?`<h3>ETF allocations</h3>${state.directions[id].map(flow=>
        `<div class="row">${flow===0?'Unchanged':flow>0?'Inflow':'Outflow'}${amount(flow)}</div>`).join('')}`:''}
      ${group?.code?`<p>BEA 2017 proxy · ${esc(names[group.code])}</p>
        ${[true,false].map(up=>{
          const links=direct.filter(e=>up?e.b===id:e.a===id);
          return links.length?`<details><summary>${up?'Suppliers':'Buyers'}</summary>
            ${links.map(e=>`<button class="row" data-group="${esc(up?e.a:e.b)}"><span>${esc(up?e.a:e.b)}</span><b>${rate(e.record.coefficient)}</b></button>`).join('')}</details>`:'';
        }).join('')}<details><summary>Direct inputs · BEA 2017</summary><p>Activity proxy · ${esc(names[group.code])}</p>
        ${upstream.map((r,i)=>`<div class="row"><span>${i+1}. ${esc(names[r.supplier])}</span><b>${rate(r.coefficient)}</b></div>`).join('')}
        ${link(useURL,'BEA use table')}</details>`:group?'<p>No single production proxy for this diversified group.</p>':''}
      ${sectors.includes(id)?ranked(groups.filter(g=>sectorOf[g]===id)).map(row).join(''):''}
      ${group?'<h3>Companies</h3>'+issuers.filter(c=>c.group===id).map(c=>`<button class="row" data-issuer="${c.cik}"><span>${esc(c.name)}</span>${amount(value(c.cik))}</button>`).join(''):''}`;
  }
  panel.scrollTop=0;
}
function toggleMenu(open:boolean){
  menu.hidden=!open;
  $('sectors').setAttribute('aria-expanded',String(open));
  if(open){
    $('finder').hidden=true;
    menu.innerHTML=`<h3>GICS sectors</h3>${sectors.slice().sort().map(s=>`<button class="row" data-sector="${esc(s)}"><span>${esc(s)}</span>${amount(value(s))}</button>`).join('')}`;
  }
}
function show(id='',chain=supply){
  selected=id;supply=chain;
  panel.hidden=true;$('finder').hidden=true;toggleMenu(false);
  const group=sectorOf[id]?id:'',sector=sectorOf[id]??id;
  $('sector').hidden=$('back').hidden=!sector;
  $('sector').textContent=group?shortSector[sector]??sector:sector;
  $('sector').title=sector;
  $('group').hidden=!group;
  $('group').textContent=group;
  $('group').title=group;
  $('flows').setAttribute('aria-pressed',String(!supply));
  $('chain').setAttribute('aria-pressed',String(supply));
  $('day').setAttribute('aria-pressed',String(!archive&&state.days===1));
  $('week').setAttribute('aria-pressed',String(state.days===5));
  $('period').textContent=published?(published.holdingsThrough<published.session?'Prelim · ':'')+shortDate():archive?'Last close · '+shortDate():state.included.length?shortDate():'No close in 24h';
  $('source').textContent=supply?'BEA 2017 · Input / output':'ETF estimates · USD';
  $('toolbar').classList.toggle('focused',!!sector);
  chart.build(state,id,supply);
}
function setPeriod(days:1|5,last=false){
  archive=last;
  state=calculate(days);
  show(selected,supply);
  if(report.open)method();
}
$('day').onclick=()=>setPeriod(1);
$('week').onclick=()=>setPeriod(5);
function pickGroup(group:string){
  if(report.open)report.close();
  show(group,supply);
}
function pickIssuer(id:string){
  const issuer=issuers.find(c=>c.cik===id)!;
  if(selected!==issuer.group)show(issuer.group);
  choose(id);
  if(supply)chart.mark(issuer.group);
}
function back(){
  show(sectorOf[selected]??'');
}
$('back').onclick=back;
$('brand').onclick=()=>show();
$('home').onclick=()=>selected?show():toggleMenu(menu.hidden);
$('sectors').onclick=()=>toggleMenu(menu.hidden);
$('sector').onclick=()=>sectorOf[selected]?show(sectorOf[selected]):choose(selected);
$('group').onclick=()=>choose(selected);
$('flows').onclick=()=>{if(supply)show(selected,false);};
$('chain').onclick=()=>{if(!supply)show(selected,true);};
menu.onclick=e=>{
  const key=(e.target as Element).closest('button')?.dataset.sector;
  if(key)show(key);
};
$('close').onclick=()=>choose();
detail.onclick=e=>{
  const d=(e.target as Element).closest('button')?.dataset;
  if(d?.group)pickGroup(d.group);
  if(d?.issuer)pickIssuer(d.issuer);
};

function method(){
  const list=ranked(groups);
  const positives=list.filter(g=>value(g)!>0).slice(0,5);
  const negatives=list.filter(g=>value(g)!<0).reverse().slice(0,5);
  const active=!!published||!!state.included.length;
  const current=supply?apiLink(!selected?{level:'sector'}:sectorOf[selected]?{industry:selected}:{sector:selected},'supply'):
    !selected?apiLink({level:'sector'}):sectorOf[selected]?apiLink({level:'company',industry:selected}):
    apiLink({level:'industry',sector:selected});
  const period=state.days===5?'5 sessions':published||archive?'Last close':'24h';
  $('method').innerHTML=`<h2 id="report-title">${period} · ETF estimates</h2>
    <p>${active?shortDate()+' · US close · '+(published?.count??state.included.length)+' ETFs':'No closing observation in the last 24 hours.'}</p>
    ${published?`<p>${published.holdingsThrough<published.session?'Preliminary estimate. Some holdings are from '+published.holdingsThrough+'. Estimates update when all holdings match the close.':'All ETF holdings match this close.'} ${link('https://github.com/nesc10/flow-atlas#run-locally','Run locally for fund details')}</p>`:''}
    <p>SPY holdings checked · ${esc(asOf)} · ${issuers.length} companies · ${groups.length} sub-industries</p>
    ${current?`<p>${current} · ${link('/api/v1','API examples')}</p>`:''}
    <p>Change in ETF shares outstanding × closing NAV × holding weight. ${published?'':'The 24h window uses the US closing time. '}Stock returns and trading volume do not enter the calculation.</p>
    <p>5D sums five daily estimates with the latest matched holdings held fixed. The date above is the final close.</p>
    <p>These estimates cannot establish intraday trades or transfers between industries.</p>
    ${!active||archive?`<button id="archive">${archive?'Use rolling 24h':'Show last close · '+shortDate()}</button>`:''}
    ${active?`<h3 class="positive">Largest estimated inflows</h3>${positives.map(row).join('')||'None'}
      <h3 class="negative">Largest estimated outflows</h3>${negatives.map(row).join('')||'None'}`:''}
    <details><summary>Sources &amp; dates</summary>
    <p>${link(useURL,'BEA use table, 2017')} · ${link('https://www.ici.org/faqs/faqs_etfs','ETF mechanics')} · ${link('https://en.wikipedia.org/w/index.php?title=List_of_S%26P_500_companies&oldid='+revision, 'Classification')} · ${link('https://github.com/nesc10/flow-atlas/blob/main/docs/guide.md#data-attribution','Data credits')}</p>
    ${published?`<p>Scheduled checks run at 02:07 Tue–Sat and 09:37 Mon–Sat, New York time. ${link('https://github.com/nesc10/flow-atlas/actions/workflows/pages.yml','Update history')}</p><p>${funds.map(t=>link(navURL(t),t)).join(' · ')}</p>`:location.protocol==='file:'?'<p>This offline copy uses the bundled snapshot. Run the local server for updates.</p>':'<p>The server checks every 30 minutes for new closes and updated holdings. It keeps the last verified set until all 27 funds agree on the closing date.</p>'}
    ${data.map(f=>`<details><summary>${f.ticker} ${amount(state.included.includes(f)?net(f,state.days):undefined)}</summary>${historyTable(f)}
      ${link(navURL(f.ticker),'NAV history')+' · '+link(holdingsURL(f.ticker),'Holdings '+f.held)}</details>`).join('')}</details>`;
  if($('archive')) $('archive').onclick=()=>{
    setPeriod(1,!archive);
  };
}
$('legend').onclick=()=>{
  $('method').innerHTML=`<h2 id="report-title">Reading the map</h2>
    <p><b class="positive amount">Green</b> · Estimated net creation</p>
    <p><b class="negative amount">Red</b> · Estimated net redemption</p>
    <p><b class="flat amount">Solid gray · $0 · Unchanged</b><br>A matched estimate is available and sums to zero. Prices can still move.</p>
    <p><b>Hollow dashed ring · No data</b><br>No eligible close or no matched holding. There is no dollar estimate.</p>
    <h3>ETF flows</h3><p>Each solid dot represents a sub-industry or company with data. Larger dots indicate larger absolute estimates. The right column names the largest mover in each row.</p>
    <p>Green pulses move toward holdings and red pulses return toward funds.</p>
    <h3>Supply chain</h3><p>Blue pulses move from suppliers to buyers. Each sector shows its largest mapped input and customer by dollar value. Open a sector for its industries, then an industry for more links ranked by input share.</p>
    <p>Links use US production data from the 2017 BEA use table. Percentages divide inputs by mapped buyer output. Node colors show ETF estimates for the selected window.</p>`;
  report.showModal();report.scrollTop=0;
};
$('period').onclick=$('info').onclick=$('source').onclick=()=>{
  method();report.showModal();report.scrollTop=0;
};
report.onclick=e=>{
  const g=(e.target as Element).closest<HTMLElement>('[data-group]')?.dataset.group;
  if(g) pickGroup(g);
  else if(e.target===report) report.close();
};
$('done').onclick=()=>report.close();

const aliases:Record<string,string>={
  '衣':'Apparel','服装':'Apparel','食':'Food','食品':'Food','住':'Homebuilding','住房':'Homebuilding','行':'Automobile','出行':'Passenger',
  '能源':'Energy','金属':'Materials','铜':'Copper','钢铁':'Steel','铁':'Steel','iron':'Steel','房地产':'Real Estate','地产':'Real Estate','real state':'Real Estate','科技':'Information Technology',
  '餐饮':'Restaurants','快餐':'Restaurants','fast food':'Restaurants','电力':'Electric Utilities','石油':'Oil & Gas Exploration & Production',
  '芯片':'Semiconductors','data hosting':'Data Processing & Outsourced Services','wireless':'Wireless Telecommunication Services'
};
function suggest(){
  const typed=input.value.trim().toLowerCase();
  const term=(aliases[typed]??typed).toLowerCase();
  const hits:{name:string;key:string;target:string;rank:number}[]=[];
  const add=(name:string,key:string,target:string,rank:number)=>hits.push({name,key,target,rank});

  for(const s of sectors) if(!term||s.toLowerCase().includes(term)) add(s,'sector',s,term===s.toLowerCase()?0:2);
  if(term){
    for(const s of listings){
      const ticker=s.ticker.toLowerCase();
      if(ticker.includes(term)||s.name.toLowerCase().includes(term))
        add(s.ticker+' · '+s.name,'issuer',s.cik,ticker===term?0:ticker.startsWith(term)?3:5);
    }
    for(const g of groups) if(g.toLowerCase().includes(term)) add(g,'group',g,g.toLowerCase()===term?0:2);
  }
  $('results').innerHTML=hits.sort((a,b)=>a.rank-b.rank).map(x=>
    `<button data-${x.key}="${esc(x.target)}">${esc(x.name)}</button>`).join('')||'<p>No results</p>';
}
function search(){
  toggleMenu(false);$('finder').hidden=false;input.value='';suggest();input.focus();
}
$('lookup').onclick=()=>{if($('finder').hidden)search();else $('finder').hidden=true;};
input.oninput=suggest;
$('results').onclick=e=>{
  const d=(e.target as Element).closest('button')?.dataset;
  if(!d) return;
  $('finder').hidden=true;
  if(d.group)pickGroup(d.group);
  if(d.sector)show(d.sector);
  if(d.issuer)pickIssuer(d.issuer);
};
document.addEventListener('keydown',e=>{
  if(report.open) return;
  if(e.key==='/'&&document.activeElement!==input){e.preventDefault();search();}
  if(e.key==='Escape'){
    if(!menu.hidden)toggleMenu(false);
    else if(!$('finder').hidden)$('finder').hidden=true;
    else if(!panel.hidden)choose();
    else if(selected)back();
    return;
  }
  if(document.activeElement!==input) return;
  const first=$('results').querySelector('button');
  if(e.key==='Enter') first?.click();
  if(e.key==='ArrowDown'){e.preventDefault();first?.focus();}
});
document.addEventListener('pointerdown',e=>{
  if(!(e.target as Element).closest('#menu,#sectors,#home'))toggleMenu(false);
  if(!(e.target as Element).closest('#finder,#lookup')) $('finder').hidden=true;
});
export function start(snapshot:Fund[]|Published){
  if(Array.isArray(snapshot))data=snapshot;
  else{
    published=snapshot;
    $('day').textContent='1D';
    $('day').title='Latest verified US close';
    $('period').classList.add('published');
  }
  state=calculate(1);
  show();
  if(!published)void checkSession();
}

// Keep the offline build functional. A refreshed local file supersedes the bundled snapshot.
let etag='';
async function checkSession(){
  let changed=false;
  if(location.protocol!=='file:'){
    try{
      const response=await fetch('/api/v1/snapshot',{cache:'no-store',headers:etag?{'If-None-Match':etag}:{}});
      if(response.ok){
        const next:Fund[]=await response.json();
        if(next.length===funds.length&&next[0].date>=data[0].date&&next.every((f,i)=>f.history?.length===6&&f.date===next[0].date&&f.ticker===funds[i])){
          etag=response.headers.get('ETag')??'';
          changed=JSON.stringify(next)!==JSON.stringify(data);
          data=next;
        }
      }
    }catch{ /* The bundled observation still expires on time. */ }
  }
  const next=estimate(data,Date.now(),archive,state.days);
  if(changed||next.session!==state.session||next.included.length!==state.included.length){
    state=next;show(selected,supply);if(report.open)method();
  }
  setTimeout(checkSession,60000);
}
