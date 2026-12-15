import { asOf, revision, listings, names, useURL } from './economy.ts';
import { estimate, groups, net, holdingsURL, issuers, navURL, sectorOf, sectors, type Estimate, type Fund } from './flows.ts';
import { directInputs, industries, partnerLimit, shortSector, sources, supplyPartners, type SupplyEdge } from './network.ts';
import { publishedEstimate, type Published } from './published.ts';
import { chinese, dateLabel, label, setLanguage, t, zhName } from './locale.ts';
import { scene } from './scene.ts';
import { color, displayLinks, flowLabel, format, escape as esc } from './text.ts';

const $=(id:string)=>document.getElementById(id)!;
const report=$('report') as HTMLDialogElement;
const input=$('search') as HTMLInputElement;
const menu=$('menu');
const panel=$('panel');
const detail=$('detail');
const chart=scene(select,edge=>choose('',edge));
let data:Fund[]=[];
let funds:string[]=[];
let reopen:(()=>void)|undefined;
let published:Published|undefined;
let archive=false;
let state:Estimate;
const calculate=(days:1|5)=>published?publishedEstimate(published,days):estimate(data,Date.now(),archive,days);
let selected='';
let supply=false;
const value=(id:string)=>state.totals.get(id);
const amount=(n?:number)=>`<b class="amount ${color(n)}">${format(n)}</b>`;
const link=(url:string,name:string)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`;
const historicalLinks=()=>t('Historical links · BEA 2017','历史上下游关系 · BEA 2017');
const supplyNote=()=>t('Blue lines point from suppliers to buyers based on the 2017 BEA use table. They cannot confirm current purchases or company contracts. The selected dates apply only to ETF flow estimates on the nodes.','蓝线依据美国经济分析局 2017 年投入产出表，从上游指向下游。历史关系无法证明当前采购情况或具体公司的供货合同。所选日期仅适用于节点上的 ETF 资金流估算。');
const shortDate=()=>dateLabel(state.session,state.days===5?(published?.weekStart??data[0]?.history[4].date):undefined);
const scope=()=>selected?label(selected):t('S&P 500','标普 500');
const netAmount=()=>{
  if(selected)return value(selected);
  if(published)return (state.days===5?published.week:published.day).marketNet;
  const totals=sectors.map(value).filter((n):n is number=>n!==undefined);
  return totals.length?totals.reduce((sum,n)=>sum+n,0):undefined;
};
const row=(id:string)=>`<button class="row" data-group="${esc(id)}"><span>${esc(label(id))}</span>${amount(value(id))}</button>`;
const ranked=(names:string[])=>names.slice().sort((a,b)=>(value(b)??0)-(value(a)??0));

function translatePage(){
  document.documentElement.lang=t('en','zh-CN');
  document.title=t('Flow Atlas · S&P 500 network','Flow Atlas · 标普 500 产业网络');
  $('language').textContent=t('中文','EN');
  $('language').lang=t('zh-CN','en');
  $('language').setAttribute('aria-label',t('切换到中文','Switch to English'));
  $('flows').lastChild!.textContent=label('ETF flows');
  $('chain').lastChild!.textContent=label('Supply chain');
  $('lookup').querySelector('span')!.textContent=t('Search','搜索');
  $('lookup').title=t('Search (/)','搜索 (/)');
  input.placeholder=t('Sector, industry, company or ticker','搜索板块、行业、公司或代码');
  input.setAttribute('aria-label',input.placeholder);
  $('home').textContent=t('S&P 500','标普 500');
  $('day').textContent=published?t('1D','1日'):'24h';
  $('day').title=published?t('Latest verified US close','最近一次核验的美股收盘'):t('Rolling 24 hours','过去 24 小时');
  $('week').textContent=t('5D','5日');
  $('week').title=t('Five trading sessions','最近五个交易日');
  $('legend').querySelectorAll('span').forEach((el,i)=>el.textContent=label(['Inflow','Outflow','Unchanged','No data'][i]));
  const controls:Record<string,string>={
    brand:t('Flow Atlas home','返回首页'),lookup:t('Search','搜索'),info:t('Data and methodology','数据与计算方法'),
    back:t('Back','上一级'),sectors:t('GICS sectors','选择板块'),legend:t('Color and motion key','颜色和动画说明'),
    close:t('Close','关闭'),done:t('Close','关闭'),main:t('S&P 500 network','标普 500 产业网络'),
    panel:t('Selection','所选节点详情'),links:t('Network links','网络连线')
  };
  for(const [id,name] of Object.entries(controls)){
    $(id).setAttribute('aria-label',name);
    if(['info','back','sectors'].includes(id))$(id).title=name;
  }
  document.querySelector('nav')!.setAttribute('aria-label',t('Market navigation','市场范围'));
  document.querySelector('.modes')!.setAttribute('aria-label',t('Network view','网络视图'));
  document.querySelector('.date-controls .tabs')!.setAttribute('aria-label',t('Estimation window','统计周期'));
}
$('language').onclick=()=>{
  const restore=panel.hidden?undefined:reopen;
  const scroll=$('scroll').scrollTop;
  setLanguage(!chinese);
  try{localStorage.setItem('flow-atlas.language',t('en','zh-CN'));}catch{}
  translatePage();show(selected,supply);restore?.();
  $('scroll').scrollTop=scroll;
};

function apiLink(params:Record<string,string>,route='flows'){
  if(published||location.protocol==='file:')return '';
  const window=archive?'latest':state.days===5?'5d':'24h';
  const url='/api/v1/'+route+'?'+new URLSearchParams({...params,window});
  return link(url,t('View JSON','查看 JSON'));
}

function select(id:string,action:string,key?:string){
  if(action==='history'){setPeriod(1,true);return;}
  if(action==='partners'){showPartners(id,key);return;}
  if(action==='bucket'){
    reopen=()=>select(id,action);
    const bin=sources(selected,state).find(b=>b.id===id)!;
    panel.hidden=false;chart.mark(id);panel.scrollTop=0;
    if(published){
      detail.innerHTML=`<h3>${state.days===5?t('5 sessions','五个交易日'):t('Last close','最近收盘')} · ${shortDate()}</h3>
        <h2>${esc(label(id))}</h2>${amount(bin.total)}
        <p>${t('ETF allocations before offsetting opposing flows.','按方向汇总的 ETF 估算金额，尚未抵扣反向资金流。')}</p>
        ${[...bin.amounts].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([name,flow])=>
          `<button class="row" data-group="${esc(name)}"><span>${esc(label(name))}</span>${amount(flow)}</button>`).join('')}`;
      return;
    }
    const funds=state.included.filter(f=>bin.funds.has(f.ticker));
    const single=funds.length===1;
    detail.innerHTML=`<h3>${state.days===5?t('5 trading sessions','五个交易日'):t('US close','美股收盘')} · ${shortDate()}</h3>
      <h2>${esc(label(id))}${single&&selected?' · '+esc(label(selected)):''}</h2>${amount(bin.total)}
      <p>${single?t('Allocated to matched stocks in this view.','分配至当前范围内匹配到的股票。'):t('Matched S&P 500 holdings · '+funds.length+' ETFs','匹配的标普 500 持仓 · '+funds.length+' 只 ETF')}</p>
      ${funds.map(f=>{
        const entries=(selected?[selected]:sectors).flatMap(k=>state.details.get(k)??[]).filter(r=>r.fund===f);
        const allocated=entries.reduce((n,e)=>n+e.flow,0);
        const weight=entries.reduce((n,e)=>n+e.weight,0);
        return `<details ${single?'open':''}><summary>${f.ticker} ${amount(allocated)}</summary>
          <p>${t('ETF net issuance','ETF 净申赎')} ${amount(net(f,state.days))} · ${t('matched weight','匹配权重')} ${weight.toFixed(2)}%</p>
          ${historyTable(f)}
          ${link(navURL(f.ticker),t('State Street NAV','基金净值'))+' · '+link(holdingsURL(f.ticker),t('Holdings','持仓'))}</details>`;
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
function showPartners(id:string,key=id){
  const {suppliers,buyers}=supplyPartners(id);
  const sector=sectors.includes(id),center=selected===id;
  const drill=sector?t('Explore industries','查看细分行业'):center?t('Industry details','行业详情'):t('Explore industry','查看行业图谱');
  function column(up:boolean){
    const peer=(e:SupplyEdge)=>up?e.a:e.b;
    const ids=(up?suppliers:buyers).map(peer);
    const featured=new Set(ids.slice(0,partnerLimit));
    ids.sort((a,b)=>Number(featured.has(b))-Number(featured.has(a))||label(a).localeCompare(label(b),chinese?'zh-CN':'en'));
    return `<section><h3>${label(up?'Suppliers':'Buyers')} <b>${ids.length}</b></h3>
      ${ids.map(other=>`<button class="row${featured.has(other)?' featured':''}" data-group="${esc(other)}">${esc(label(other))}</button>`).join('')||
        `<p>${t('No mapped links','暂无映射关系')}</p>`}</section>`;
  }
  reopen=()=>showPartners(id,key);
  panel.hidden=false;chart.mark(key);panel.scrollTop=0;
  detail.innerHTML=`<h3>${t('All mapped links · BEA 2017','全部上下游 · BEA 2017')}</h3>
    <h2>${esc(label(id))}</h2>
    <div class="partner-actions"><button ${center?'data-details':'data-group'}="${esc(id)}">${drill} →</button>
      ${suppliers.length||buyers.length?'<span class="featured">Top 3</span>':''}</div>
    <div class="partners">${column(true)}${column(false)}</div>`;
}
function historyTable(f:Fund){
  return `<table><thead><tr><th>${t('Close','收盘日')}</th><th>${t('Shares','流通份额')}</th><th>${t('NAV','净值')}</th></tr></thead><tbody>${f.history.map(d=>
    `<tr><td>${d.date.slice(5)}</td><td>${d.shares.toLocaleString('en-US')}</td><td>$${d.nav.toFixed(4)}</td></tr>`
  ).join('')}</tbody></table>`;
}
function choose(id='',edge?:SupplyEdge){
  reopen=id||edge?()=>choose(id,edge):undefined;
  chart.mark(id,edge);
  panel.hidden=!id&&!edge;
  if(panel.hidden)return;
  if(edge){
    const r=edge.record;
    detail.innerHTML=`<h3>${historicalLinks()}</h3>
      <h2>${esc(label(edge.a))} → ${esc(label(edge.b))}</h2>
      <p>${supplyNote()}</p>
      ${'activities' in r?`<details><summary>${t('Mapped activities','对应生产活动')}</summary>
        ${r.activities.map(a=>names[a.supplier]+' → '+names[a.buyer]).sort().map(pair=>`<div class="row">${esc(pair)}</div>`).join('')}</details>`:
        `<p>${esc(names[r.supplier])} → ${esc(names[r.buyer])}</p>`}
      ${link(useURL,t('BEA use table, 2017','BEA 投入产出表，2017'))}
      <h3>${label('ETF flows')} · ${shortDate()}</h3>${row(edge.a)}${row(edge.b)}`;
  }else if(id){
    const company=issuers.find(c=>c.cik===id);
    const group=industries.find(n=>n.id===id);
    const entries=state.details.get(id)??[];
    const direct=group?displayLinks(id):[];
    const zero=value(id)===0;
    const unchanged=entries.every(e=>e.fund.history.slice(0,state.days).every(d=>d.shares===e.fund.history[state.days].shares));
    detail.innerHTML=`${company?`<h3>${company.tickers.join(' / ')} · ${esc(label(company.group))}</h3>`:''}
      <h2>${esc(company?.name??label(id))}</h2><b class="amount ${color(value(id))}">${flowLabel(value(id))}</b>
      <p>${value(id)!==undefined?t('ETF estimate · ','ETF 资金流估算 · ')+shortDate():published||state.included.length?t('No matched ETF holding.','未找到匹配的 ETF 持仓。'):t('No US close in the past 24 hours. Choose Last close.','过去 24 小时内没有美股收盘记录，可查看最近收盘。')}</p>
      ${apiLink(company?{ticker:company.tickers[0]}:group?{industry:id}:{sector:id})}
      ${zero?`<p>${published?t('Matched allocations sum to zero.','匹配到的 ETF 估算净额为零。'):unchanged?t('Matched ETF shares outstanding did not change.','对应 ETF 的流通份额没有变化。'):t('Inflows and outflows cancel out.','流入和流出相互抵消。')} ${t('Trading can still occur.','个股仍可能有交易。')}</p>`:''}
      ${id==='Real Estate'?`<p>${t('Real estate services and REITs, including offices, housing, data centers and warehouses.','房地产服务与不动产投资信托基金（REITs），涵盖写字楼、住宅、数据中心和仓库。')}</p>`:''}
      ${entries.length?`<details ${zero||company?'open':''}><summary>${t('Fund contributions','各基金贡献')}</summary>${entries.map(({fund:f,weight,flow})=>
        `<div class="row">${link(navURL(f.ticker),f.ticker)} ${link(holdingsURL(f.ticker),weight.toFixed(3)+'%')} ${amount(flow)}</div>
        <p class="calculation">${f.history[state.days].shares.toLocaleString('en-US')} → ${f.shares.toLocaleString('en-US')} ${t('shares','份')}</p>
        <p class="calculation">${t("NAV","净值")} $${f.history[state.days].nav.toFixed(4)} → $${f.nav.toFixed(4)}</p>`
      ).join('')}<p>${t('Change in ETF shares × closing NAV × matched weight','ETF 份额变化 × 收盘净值 × 匹配权重')}</p></details>`:''}
      ${published&&state.directions?.[id]?.length?`<h3>${t('ETF allocations','ETF 资金分配')}</h3>${state.directions[id].map(flow=>
        `<div class="row">${label(flow===0?'Unchanged':flow>0?'Inflow':'Outflow')}${amount(flow)}</div>`).join('')}`:''}
      ${group?.code?`<h3>${historicalLinks()}</h3><p>${t('Activity proxy','对应生产活动')} · ${esc(names[group.code])}</p>
        ${[true,false].map(up=>{
          const links=direct.filter(e=>up?e.b===id:e.a===id);
          return links.length?`<details><summary>${label(up?'Suppliers':'Buyers')} · Top 3</summary>
            ${links.map(e=>`<button class="row" data-group="${esc(up?e.a:e.b)}">${esc(label(up?e.a:e.b))}</button>`).join('')}</details>`:'';
        }).join('')}<details><summary>${t("Direct inputs","直接投入")} · BEA 2017</summary>
        ${directInputs(group.code).map(name=>`<div class="row">${esc(name)}</div>`).join('')}
        ${link(useURL,t('BEA use table','BEA 投入产出表'))}</details>`:group?`<p>${t('No single production proxy for this group.','该行业业务多元，无法对应单一生产活动。')}</p>`:''}
      ${sectors.includes(id)?ranked(groups.filter(g=>sectorOf[g]===id)).map(row).join(''):''}
      ${group?'<h3>'+label('Companies')+'</h3>'+issuers.filter(c=>c.group===id).map(c=>`<button class="row" data-issuer="${c.cik}"><span>${esc(c.name)}</span>${amount(value(c.cik))}</button>`).join(''):''}`;
  }
  panel.scrollTop=0;
}
function toggleMenu(open:boolean){
  menu.hidden=!open;
  $('sectors').setAttribute('aria-expanded',String(open));
  if(open){
    $('finder').hidden=true;
    menu.innerHTML=`<h3>${t("GICS sectors","GICS 板块")}</h3>${sectors.slice().sort().map(s=>`<button class="row" data-sector="${esc(s)}"><span>${esc(label(s))}</span>${amount(value(s))}</button>`).join('')}`;
  }
}
function show(id='',chain=supply){
  selected=id;supply=chain;
  panel.hidden=true;$('finder').hidden=true;toggleMenu(false);
  const group=sectorOf[id]?id:'',sector=sectorOf[id]??id;
  $('sector').hidden=$('back').hidden=!sector;
  $('sector').textContent=label(sector,group?shortSector[sector]??sector:sector);
  $('sector').title=label(sector);
  $('group').hidden=!group;
  $('group').textContent=label(group);
  $('group').title=label(group);
  $('flows').setAttribute('aria-pressed',String(!supply));
  $('chain').setAttribute('aria-pressed',String(supply));
  $('day').setAttribute('aria-pressed',String(!archive&&state.days===1));
  $('week').setAttribute('aria-pressed',String(state.days===5));
  const active=!!published||!!state.included.length;
  const preliminary=active&&(published?published.holdingsThrough<published.session:state.included.some(f=>f.held<f.date));
  $('period').classList.toggle('preliminary',preliminary);
  $('period').textContent=active?(preliminary?t('Prelim · ','初估 · '):archive?t('Last close · ','最近收盘 · '):'')+shortDate():t('No close in 24h','24 小时内无收盘');
  $('period').title=t('View dates and data sources','查看日期与数据来源');
  $('net').innerHTML=`<span>${supply?t('ETF net','ETF 净额'):t('Net','净额')}</span>${amount(netAmount())}`;
  $('net').title=scope()+' · '+t('Estimated net ETF flow','ETF 净流量估算');
  $('source').innerHTML=supply?`<span>${historicalLinks()}</span>${t('Nodes · ETF estimates (USD)','节点 · ETF 资金流估算（美元）')}`:t('ETF estimates · USD','ETF 估算 · 美元');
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
  if(d?.details)choose(d.details);
  if(d?.group)pickGroup(d.group);
  if(d?.issuer)pickIssuer(d.issuer);
};

function method(){
  const companies=issuers.filter(c=>c.group===selected);
  const list=ranked(companies.length?companies.map(c=>c.cik):selected?groups.filter(g=>sectorOf[g]===selected):sectors);
  const positives=list.filter(id=>value(id)!>0).slice(0,4);
  const negatives=list.filter(id=>value(id)!<0).reverse().slice(0,4);
  const active=!!published||!!state.included.length;
  const current=supply?apiLink(!selected?{level:'sector'}:sectorOf[selected]?{industry:selected}:{sector:selected},'supply'):
    !selected?apiLink({level:'sector'}):sectorOf[selected]?apiLink({level:'company',industry:selected}):
    apiLink({level:'industry',sector:selected});
  const max=Math.max(1,...list.map(id=>Math.abs(value(id)??0)));
  function rankRow(id:string){
    const issuer=companies.find(c=>c.cik===id),v=value(id)!;
    const name=issuer?issuer.tickers.join(' / ')+' · '+issuer.name:label(id);
    return `<button class="row rank ${color(v)}" data-${issuer?'issuer':'group'}="${esc(id)}" style="--share:${Math.abs(v)/max*100}%">
      <span>${esc(name)}</span>${amount(v)}</button>`;
  }
  const held=published?.holdingsThrough??data.map(f=>f.held).sort()[0];
  const prelim=held<state.session!;
  const period=state.days===5?t('5 sessions','五个交易日'):published||archive?t('Last close','最近收盘'):t('24 hours','过去 24 小时');
  $('method').innerHTML=`<h2 id="report-title">${esc(scope())}</h2>
    <p class="dates">${period} · ${shortDate()} · ${t(funds.length+' ETFs in sample','样本共 '+funds.length+' 只 ETF')}</p>
    ${active?`<div class="net-summary"><span>${t('Estimated net flow','估算净流量')}</span>${amount(netAmount())}</div>
      ${prelim?`<p class="notice">${t('Preliminary. Some weights are from ','初步估算，部分持仓权重来自 ')}${dateLabel(held)}</p>`:''}
      ${positives.length?`<h3 class="positive">${t('Largest inflows','主要流入')}</h3>${positives.map(rankRow).join('')}`:''}
      ${negatives.length?`<h3 class="negative">${t('Largest outflows','主要流出')}</h3>${negatives.map(rankRow).join('')}`:''}
      ${!positives.length&&!negatives.length?`<p>${netAmount()===0?t('All matched estimates are zero.','所有匹配的估算净额均为零。'):t('No matched holdings.','未匹配到持仓。')}</p>`:''}`:
      `<p>${t('No closing observation in the last 24 hours.','过去 24 小时内没有可用的收盘记录。')}</p>`}
    ${!active||archive?`<button id="archive">${archive?t('Use rolling 24h','返回滚动 24 小时'):t('Show last close · ','查看最近收盘 · ')+shortDate()}</button>`:''}
    ${supply?`<h3>${historicalLinks()}</h3><p>${supplyNote()}</p>`:''}
    ${current?`<p>${current} · ${link('/api/v1',t('API examples','API 示例'))}</p>`:''}
    <details class="method-info"><summary>${t('How estimates work','如何计算资金流')}</summary>
    <p>${t('Change in ETF shares outstanding × closing NAV × holding weight. Returns and trading volume are excluded.','ETF 流通份额变化 × 收盘净值 × 持仓权重。计算不使用股价涨跌或成交量。')}</p>
    <p>${t('5D sums daily estimates with the latest matched weights held fixed. These estimates cannot identify intraday trades or transfers between industries.','五日估算按最新匹配的权重汇总五个交易日的结果，无法识别盘中交易或行业之间的实际资金转移。')}</p>
    ${published?link('https://github.com/nesc10/flow-atlas'+t('#run-locally','/blob/main/README.zh-CN.md#本地运行'),t('Run locally for fund details','本地运行以查看基金明细')):''}</details>
    <details><summary>${t('Sources & dates','来源与数据日期')}</summary>
    <p>${t('Oldest holdings','最早持仓日期')} · ${dateLabel(held)}<br>${t('SPY checked','SPY 持仓核验')} · ${esc(asOf)}<br>${issuers.length} ${t('companies','家公司')} · ${groups.length} ${t('sub-industries','个细分行业')}</p>
    <p>${link(useURL,t('BEA use table, 2017','BEA 投入产出表，2017'))} · ${link('https://www.ici.org/faqs/faqs_etfs',t('ETF mechanics','ETF 运作机制'))} · ${link('https://en.wikipedia.org/w/index.php?title=List_of_S%26P_500_companies&oldid='+revision,t('Classification','成分股与分类'))} · ${link('https://github.com/nesc10/flow-atlas/blob/main/docs/'+t('guide.md#data-attribution','guide.zh-CN.md#数据来源'),t('Data credits','数据来源'))}</p>
    ${published?`<p>${t('New York checks at 02:07 Tue–Sat and 09:37 Mon–Sat.','美东时间周二至周六 02:07、周一至周六 09:37 检查更新。')} ${link('https://github.com/nesc10/flow-atlas/actions/workflows/pages.yml',t('Update history','更新记录'))}</p><p>${funds.map(ticker=>link(navURL(ticker),ticker)).join(' · ')}</p>`:
      `<p>${location.protocol==='file:'?t('Offline snapshot. Run the local server for updates.','当前为离线快照，启动本地服务可获取更新。'):t('The local server checks every 30 minutes and keeps the last verified data until all funds agree on the close.','本地服务每 30 分钟检查一次，所有基金收盘日期一致后才更新。')}</p>`}
    ${data.map(f=>`<details><summary>${f.ticker} ${amount(state.included.includes(f)?net(f,state.days):undefined)}</summary>${historyTable(f)}
      ${link(navURL(f.ticker),t('NAV history','历史净值'))+' · '+link(holdingsURL(f.ticker),t('Holdings ','持仓 ')+f.held)}</details>`).join('')}</details>`;
  if($('archive'))$('archive').onclick=()=>setPeriod(1,!archive);
}
$('legend').onclick=()=>{
  $('method').innerHTML=`<h2 id="report-title">${t('Reading the map','读图说明')}</h2>
    <p><b class="positive amount">${t('Green · Inflow','绿色 · 流入')}</b> · ${t('Estimated net creation','估算净申购')}</p>
    <p><b class="negative amount">${t('Red · Outflow','红色 · 流出')}</b> · ${t('Estimated net redemption','估算净赎回')}</p>
    <p><b class="flat amount">${t('Solid gray · $0 · Unchanged','实心灰点 · $0 · 持平')}</b><br>${t('A matched estimate sums to zero. Prices can still move.','已有持仓数据，估算净额为零。股价仍可能变动。')}</p>
    <p><b>${t('Hollow dashed ring · No data','虚线空心圈 · 无数据')}</b><br>${t('No eligible close or matched holding.','缺少有效收盘记录或匹配持仓。')}</p>
    <h3>${label('ETF flows')}</h3><p>${t('Larger dots indicate larger absolute estimates. The last column shows the largest mover in each row. Green pulses move toward holdings and red pulses return toward funds.','圆点越大，资金流估算的绝对值越大。最右列显示每行变动最大的对象。绿色脉冲流向持仓，红色脉冲反向流回基金。')}</p>
    <h3>${historicalLinks()}</h3><p>${supplyNote()}</p>
    <p>${t('Each center node shows up to three suppliers and three buyers. Selection uses 2017 input values for sectors and input shares for industries. Hover over a node to highlight its links. Select it to see all mapped suppliers and buyers.','每个中心节点最多展示三个上游和三个下游。板块按 2017 年投入金额筛选，细分行业按历史投入占比筛选。悬浮在节点上可高亮相关连线，点击可查看全部已映射的上下游。')}</p>`;
  report.showModal();report.scrollTop=0;
};
$('net').onclick=$('period').onclick=$('info').onclick=$('source').onclick=()=>{
  method();report.showModal();report.scrollTop=0;
};
report.onclick=e=>{
  const d=(e.target as Element).closest('button')?.dataset;
  if(d?.group)pickGroup(d.group);
  else if(d?.issuer){report.close();pickIssuer(d.issuer);}
  else if(e.target===report)report.close();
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

  for(const s of sectors) if(!term||s.toLowerCase().includes(term)||zhName(s).includes(typed)) add(label(s),'sector',s,term===s.toLowerCase()||zhName(s)===typed?0:2);
  if(term){
    for(const s of listings){
      const ticker=s.ticker.toLowerCase();
      if(ticker.includes(term)||s.name.toLowerCase().includes(term))
        add(s.ticker+' · '+s.name,'issuer',s.cik,ticker===term?0:ticker.startsWith(term)?3:5);
    }
    for(const g of groups) if(g.toLowerCase().includes(term)||zhName(g).includes(typed)) add(label(g),'group',g,g.toLowerCase()===term||zhName(g)===typed?0:2);
  }
  $('results').innerHTML=hits.sort((a,b)=>a.rank-b.rank).map(x=>
    `<button data-${x.key}="${esc(x.target)}">${esc(x.name)}</button>`).join('')||t('<p>No results</p>','<p>未找到结果</p>');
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
  else published=snapshot;
  funds=published?.symbols??data.map(f=>f.ticker);
  try{setLanguage(localStorage.getItem('flow-atlas.language')==='zh-CN');}catch{}
  translatePage();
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
