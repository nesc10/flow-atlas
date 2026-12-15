import { issuers, sectorOf, type Estimate } from './flows.ts';
import { icon } from './icons.ts';
import { label, t } from './locale.ts';
import { breakdown, caption, shortSector, sources, supplyOverview, type SupplyEdge } from './network.ts';
import { color, displayLinks, escape as esc, flowLabel, format } from './text.ts';

const $=(id:string)=>document.getElementById(id)!;
const linkHint=(edge:SupplyEdge)=>label(edge.a)+' → '+label(edge.b);
const pos=(x:number,y:number)=>`left:${x}px;top:${y}px;`;
const amount=(v?:number)=>`<strong>${format(v)}</strong>`;
const center=(i:number,n:number,h:number)=>(i+.5)*h/n;

export function scene(select:(id:string,action:string,key?:string)=>void,inspect:(edge:SupplyEdge)=>void){
  const board=$('board'),scroll=$('scroll'),tip=$('tip'),pause=$('pause');
  let state:Estimate,focus='',supply=false,selected='',w=0;
  let lines:{a:string;b:string;hint:string;edge?:SupplyEdge}[]=[];
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function motion(){
    board.classList.toggle('paused',paused);
    pause.setAttribute('aria-pressed',String(paused));
    pause.title=paused?t('Resume motion','继续动画'):t('Pause motion','暂停动画');
    pause.setAttribute('aria-label',pause.title);
  }
  pause.onclick=()=>{paused=!paused;motion();};
  motion();

  function highlight(id:string,line=-1){
    const near=new Set([id]);
    const active=!!id||line>=0;
    board.classList.toggle('focusing',active);
    board.querySelectorAll<SVGGElement>('g[data-line]').forEach((el,i)=>{
      const l=lines[i],lit=line>=0?i===line:l.a===id||l.b===id;
      if(lit){near.add(l.a);near.add(l.b);}
      el.classList.toggle('lit',lit);
    });
    board.querySelectorAll<HTMLElement>('[data-id]').forEach(el=>{
      const key=el.dataset.node??el.dataset.id!;
      el.classList.toggle('lit',near.has(key));
      el.classList.toggle('selected',key===id);
    });
  }

  function draw(){
    if(!state||!scroll.clientWidth)return;
    w=scroll.clientWidth;
    const narrow=w<700,small=w<480,company=!!sectorOf[focus];
    const supplierTitle=small?t('Top 3 suppliers','上游 Top 3'):t('Suppliers · Top 3','上游供应方 · Top 3');
    const buyerTitle=small?t('Top 3 buyers','下游 Top 3'):t('Buyers · Top 3','下游采购方 · Top 3');
    const rows=company||supply?[]:breakdown(focus,state);
    const overview=supply&&!company?supplyOverview(focus,state):[];
    board.classList.toggle('overview',!!overview.length);
    const rowsNeeded=Math.max(overview.length,
      new Set(overview.flatMap(row=>row.suppliers.map(e=>e.a))).size,
      new Set(overview.flatMap(row=>row.buyers.map(e=>e.b))).size);
    const stocks=issuers.filter(c=>c.group===focus);
    const showFunds=focus&&!state.directions;
    const bins=supply?[]:sources(focus,state);
    const edges=supply&&company?displayLinks(focus):[];
    const value=(id:string)=>state.totals.get(id);
    const h=Math.max(scroll.clientHeight,rows.length*(focus?49:43),rowsNeeded*(narrow?55:focus?56:44),bins.length*(narrow?97:117),
      supply?Math.max(1,edges.filter(e=>e.a===focus).length,edges.filter(e=>e.b===focus).length)*95:stocks.length*46);
    board.style.height=h+'px';
    const left=w*(small ? .117 : .112),middle=w*(narrow ? .305 : .316);
    const paths:string[]=[],nodes:string[]=[],heads:string[]=[];
    lines=[];
    function heading(x:number,text:string,start=false){
      heads.push(`<div class="${start?'start':''}" style="left:${x}px">${esc(label(text))}</div>`);
    }
    function button(id:string,action:string,kind:string,x:number,y:number,html:string,title:string,style='',key=''){
      nodes.push(`<button class="neuron ${kind}" data-id="${esc(id)}" ${key?'data-node="'+esc(key)+'"':''} data-action="${action}" style="${pos(x,y)}${style}" aria-label="${esc(title)}">${html}</button>`);
    }
    function wire(a:string,b:string,x:number,y:number,bx:number,by:number,v:number|undefined,hint:string,edge?:SupplyEdge,twig=false){
      const index=lines.push({a,b,hint,edge})-1;
      const d=`M${x} ${y} C${x+(bx-x)*.51} ${y},${bx-(bx-x)*.51} ${by},${bx} ${by}`;
      const width=twig ? .85 : edge ? 1.6 : 1.05+Math.min(2,Math.sqrt(Math.abs(v??0)/1e8));
      const pulse=!!edge||(!twig&&v);
      const control=edge?`role="button" tabindex="0" aria-label="${esc(hint)}"`:'';
      paths.push(`<g data-line="${index}" ${control} class="${edge?'supply':color(v)} ${twig?'twig':''}" style="--width:${width}px">
        <path class="track" d="${d}"/>${pulse?`<path d="${d}" class="pulse" pathLength="100" style="animation-delay:-${(index*1.37)%4.8}s"/>`:''}
        <path class="hit" d="${d}"/></g>`);
    }
    if(!supply){
      heading(left,showFunds?'Funds':'ETF flows');
      if(!state.directions&&!state.included.length)button('history','history','empty',left,h/2,t('No close in 24h<span>Last close</span>','24 小时内无收盘<span>查看上次收盘</span>'),t('Show last close','查看上次收盘'));
      else if(!bins.length)nodes.push(`<div class="empty" style="${pos(left,h/2)}">${t('No matching ETF','没有匹配的 ETF')}</div>`);
    }
    const ys=bins.map((bin,i)=>{
      const y=center(i,bins.length,h)-12;
      const symbol=showFunds?esc(bin.id):icon(bin.id);
      const sub=showFunds?'':`<em>${label(bin.id)}</em>`;
      const count=focus||state.directions?'':`<small>${bin.funds.size} ${t(bin.funds.size===1?'ETF':'ETFs','只 ETF')}</small>`;
      button(bin.id,'bucket','hub '+color(bin.total),left,y,
        `<i>${symbol}</i><span>${sub}${amount(bin.total)}${count}</span>`,label(bin.id)+' · '+format(bin.total));
      return y;
    });
    if(overview.length){
      const side=w*(small ? .236 : narrow ? .226 : .205);
      const half=Math.min(w*(narrow ? .145 : .125),focus?114:98);
      const mid=w/2-half;
      const offset=side*(small ? .66 : .58);
      heading(offset,supplierTitle);
      heading(w/2,focus?'Industries':'Sectors');
      heading(w-offset,buyerTitle);
      const at=(i:number)=>center(i,overview.length,h);
      function node(id:string,role:'supplier'|'core'|'buyer',x:number,y:number,hasBuyer=false){
        const v=value(id),main=role==='core';
        const name=label(id,focus?caption(id):small&&id==='Communication Services'?'Comms':shortSector[id]??id);
        const status=v===0&&narrow?label('Unchanged'):flowLabel(v);
        button(id,'partners',`chain-node ${role} ${focus?'industry':''} ${color(v)}`,x,y,
          `<i>${main&&!focus?icon(id):''}</i><span><em>${esc(name)}</em><strong>${status}</strong></span>${hasBuyer?'<b></b>':''}`,
          label(id)+' · '+flowLabel(v),`width:${main?2*half:side-8}px`,main?'':role+':'+id);
      }
      overview.forEach(({id,buyers},i)=>node(id,'core',mid,at(i),!!buyers.length));
      for(const role of ['supplier','buyer'] as const){
        const upstream=role==='supplier',px=upstream?side:w-side;
        // Place a shared partner near the mean position of the rows it connects to.
        const partners=new Map<string,{i:number;edge:SupplyEdge}[]>();
        overview.forEach((row,i)=>{
          for(const edge of upstream?row.suppliers:row.buyers){
            const id=upstream?edge.a:edge.b;
            if(!partners.has(id))partners.set(id,[]);
            partners.get(id)!.push({i,edge});
          }
        });
        const ordered=[...partners].map(([id,connections])=>({
          id,connections,mean:connections.reduce((n,c)=>n+c.i,0)/connections.length
        })).sort((a,b)=>a.mean-b.mean);
        ordered.forEach(({id,connections},j)=>{
          const py=center(j,ordered.length,h),key=role+':'+id;
          node(id,role,px,py);
          for(const {i,edge} of connections){
            const hint=linkHint(edge);
            if(upstream)wire(key,edge.b,px,py,mid,at(i),undefined,hint,{...edge});
            else wire(edge.a,key,w-mid,at(i),px,py,undefined,hint,{...edge});
          }
        });
      }
    }else if(!company){
      const end=w*(small ? .635 : narrow ? .577 : .558);
      const start=end+w*(small ? .095 : .075);
      const lead=w*(narrow ? .806 : .818);
      const limit=small?w-13:lead-14;
      heading(middle,focus?'Industries':'Sectors',true);
      heading(start,focus?'Companies':'Industries',true);
      if(!small)heading(lead,focus?'Top company':'Top industry',true);
      rows.forEach(({id,nodes:children},i)=>{
        const y=center(i,rows.length,h),v=value(id);
        const name=label(id,focus?caption(id):shortSector[id]??id);
        const sym=focus?'':icon(id);
        const status=v===0&&w<590?label('Unchanged'):flowLabel(v);
        button(id,'open',`branch ${focus?'industry':''} ${color(v)}`,middle,y,
          `<i>${sym}</i><span><em>${esc(name)}</em><strong>${status}</strong></span><b></b>`,label(id)+' · '+flowLabel(v),`width:${end-middle}px`);
        bins.forEach((bin,k)=>{
          const flow=bin.amounts.get(id);
          if(flow!==undefined)wire(bin.id,id,left,ys[k],middle,y,flow,label(bin.id)+' · '+label(id)+' · '+format(flow));
        });
        const slots=Math.min(children.length,Math.max(1,Math.floor((limit-start)/(narrow?11:15))+1));
        const levels=Math.ceil(children.length/slots);
        const gap=slots===1?0:Math.min((limit-start)/(slots-1),narrow?15:22);
        const tie=children.every(c=>!value(c.id));
        children.forEach((child,j)=>{
          const n=value(child.id),x=start+j%slots*gap,cy=y+(Math.floor(j/slots)-(levels-1)/2)*(narrow?10:13);
          const diameter=(narrow?6:8)+Math.min(3,Math.sqrt(Math.abs(n??0)/1e7));
          const title=label(child.name)+' · '+flowLabel(n);
          button(child.id,'open',`dot ${color(n)}`,x,cy,'',title,`--diameter:${diameter}px`);
          wire(id,child.id,end,y,x,cy,n,title,undefined,true);
          if(!j&&!small){
            const zeros=children.filter(c=>value(c.id)===0).length;
            const summary=zeros===0?label('No data'):t((zeros===children.length?zeros:zeros+' of '+children.length)+' unchanged',
              (zeros===children.length?zeros:zeros+'/'+children.length)+' 个持平');
            const name=tie?summary:label(child.name,caption(child.name));
            button(tie?id:child.id,'open','leader '+color(n),lead,y,
              `<em>${esc(name)}</em>${tie?'':amount(n)}`,tie?label(id)+' · '+name:t('Leading · ','变动最大 · ')+title,`width:${w-lead-7}px`);
          }
        });
      });
    }else{
      const x=w*(supply ? .5 : narrow ? .393 : .427),y=h*.48;
      const last=w*(supply?(narrow ? .818 : .785):(narrow ? .615 : .665)),first=w-last;
      if(supply)heading(first,supplierTitle);
      heading(x,'Industry');
      heading(last,supply?buyerTitle:'Companies',!supply);
      button(focus,supply?'partners':'details','focus '+color(value(focus)),x,y,
        `<i>${icon(sectorOf[focus])}</i><span><em>${esc(label(focus,caption(focus)))}</em><strong>${flowLabel(value(focus))}</strong></span>`,label(focus)+' · '+flowLabel(value(focus)));
      bins.forEach((bin,i)=>wire(bin.id,focus,left,ys[i],x,y,bin.total,label(bin.id)+' · '+format(bin.total)));
      if(!supply){
        stocks.sort((a,b)=>Math.abs(value(b.cik)??0)-Math.abs(value(a.cik)??0));
        stocks.forEach((c,i)=>{
          const cy=center(i,stocks.length,h),v=value(c.cik),ticker=c.tickers.join(' / ');
          button(c.cik,'details','stock '+color(v),last,cy,
            `<i></i><span><em>${esc(ticker)}</em><small>${esc(c.name)}</small></span>${amount(v)}`,ticker+' · '+c.name+' · '+flowLabel(v),`width:${w-last-12}px`);
          wire(focus,c.cik,x,y,last,cy,v,c.name+' · '+format(v));
        });
      }else{
        for(const upstream of [true,false]){
          const side=edges.filter(e=>upstream?e.b===focus:e.a===focus);
          const px=upstream?first:last;
          side.forEach((e,i)=>{
            const py=center(i,side.length,h)-15,id=upstream?e.a:e.b,v=value(id);
            const key=(upstream?'supplier:':'buyer:')+id;
            button(id,'partners','peer '+color(v),px,py,
              `<i></i><span><em>${esc(label(id,caption(id)))}</em>${amount(v)}</span>`,label(id)+' · '+flowLabel(v),'',key);
            wire(upstream?key:focus,upstream?focus:key,upstream?px:x,upstream?py:y,upstream?x:px,upstream?y:py,undefined,linkHint(e),e);
          });
          if(!side.length)nodes.push(`<div class="empty" style="${pos(px,y)}">${upstream?t('No mapped input','暂无上游映射'):t('No mapped buyer','暂无下游映射')}</div>`);
        }
      }
    }
    $('heads').innerHTML=heads.join('');
    $('nodes').innerHTML=nodes.join('');
    $('links').innerHTML=paths.join('');
    highlight(selected);
  }

  let hover:Element|null=null;
  function clear(){
    tip.hidden=true;hover=null;highlight(selected);
  }
  board.onpointermove=e=>{
    if(e.pointerType==='touch')return;
    const el=(e.target as Element).closest<HTMLElement>('[data-id],[data-line]');
    if(el===hover)return;
    if(!el){if(hover)clear();return;}
    hover=el;
    const line=Number(el.dataset.line??-1),id=el.dataset.node??el.dataset.id??'';
    const hint=line>=0?lines[line].hint:el.getAttribute('aria-label')??'';
    highlight(id,line);
    tip.hidden=!(line>=0||el.matches('.dot,.industry,.peer,.stock,.chain-node,[data-action="partners"]'));
    if(tip.hidden)return;
    tip.textContent=el.dataset.action==='partners'?hint+t(' · View all links',' · 查看全部上下游'):hint;
    const y=e.clientY-$('main').getBoundingClientRect().top;
    tip.style.left=Math.max(8,Math.min(w-tip.offsetWidth-8,e.clientX-tip.offsetWidth/2))+'px';
    tip.style.top=(y<58?y+18:y-tip.offsetHeight-12)+'px';
  };
  scroll.onpointerleave=clear;
  scroll.onscroll=()=>{if(hover)clear();};
  board.addEventListener('focusin',e=>{
    const el=e.target as HTMLElement;
    if(!supply||!el.matches(':focus-visible'))return;
    highlight(el.dataset.node??el.dataset.id??'',Number(el.dataset.line??-1));
  });
  board.addEventListener('focusout',()=>{if(supply&&!hover)highlight(selected);});
  board.onkeydown=e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    const edge=lines[Number((e.target as Element).getAttribute('data-line')??-1)]?.edge;
    if(edge){e.preventDefault();inspect(edge);}
  };
  board.onclick=e=>{
    const el=(e.target as Element).closest<HTMLElement>('[data-id],[data-line]');
    tip.hidden=true;hover=null;
    if(!el){select('','');return;}
    const {id,action,line}=el.dataset;
    if(line!==undefined){
      const link=lines[Number(line)];
      if(link.edge)inspect(link.edge);
      else select(link.b,'details');
    }else select(id!,action!,el.dataset.node);
  };
  new ResizeObserver(draw).observe(scroll);
  return {
    build(next:Estimate,id:string,chain:boolean){
      state=next;focus=id;supply=chain;selected='';hover=null;tip.hidden=true;
      motion();scroll.scrollTop=0;draw();
    },
    mark(id='',edge?:SupplyEdge){
      selected=id;highlight(id,edge?lines.findIndex(l=>l.edge===edge):-1);
    }
  };
}
