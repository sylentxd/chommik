// The html of every page. Reads the budget, never changes it.
import * as C from './core.js';
import {S,look,esc,eur,eur0,num,M,sign,mon,cur_} from './ui.js';
import {mark,word,brand,ic} from './art.js';
import {acc,status,behind} from './sync.js';
const {T,GROUPS,PR,MN,PER,sum,per,left}=C;
const doc=()=>S.doc,isCur=()=>S.key==cur_(),past=()=>S.key<cur_();
export const ham=(h=52)=>mark(h);
const track=(p,o,aim)=>`<div class="track ${o?'over':''}"><i style="width:${Math.max(0,Math.min(100,p))}%"></i>${aim?`<b style="left:${aim}%"></b>`:''}</div>`;
const opts=(l,v)=>Object.entries(l).map(([k,n])=>`<option value="${k}" ${k==v?'selected':''}>${esc(n)}</option>`).join('');
const monthYear=n=>{const k=C.shift(cur_(),n);return `${C.title(k)} ${k.slice(0,4)}`};

/* ---- rows ---- */
const lvl=r=>r.p||3;
const pm=(g,r)=>`<button class="pm p${lvl(r)}" data-pr="${g}:${r.id}" title="${PR[lvl(r)][0]}. Click to change" aria-label="${esc(r.n)}: ${PR[lvl(r)][0]}. Click to change">${ic('p'+lvl(r))}</button>`;
function detail(g,r){
  if(g=='spend'){if(!r.l)return '<span class="de"></span>';const o=r.a>r.l;return `<span class="de ${o?'bad':''}">${track(r.a/r.l*100,o)}${o?`<span class="warn">${ic('warn')}${M(r.a-r.l,eur0)} over</span>`:`<span>of ${M(r.l,eur0)}</span>`}</span>`}
  const p=[];
  if(g!='save'&&r.d&&r.f!='weekly')p.push(r.f=='yearly'&&r.m?`${r.d} ${MN[r.m-1].slice(0,3)}`:C.dateOf(doc(),S.key,r.d));
  if(r.f=='once')p.push('once');else if(r.f!='monthly')p.push(`${r.f}, ${M(per(r))} a month`);
  if(r.est)p.push('estimate');
  if(g=='save'){const x=C.goal(doc(),r.id);if(x.kind=='loan')p.push(x.start?`${M(C.owed(doc(),r.id),eur0)} left to pay`:'loan');else if(x.target)p.push(`${M(C.saved(doc(),r.id),eur0)} of ${M(x.target,eur0)}`)}
  return `<span class="de">${p.map(x=>`<span>${x}</span>`).join('')}</span>`;
}
function row(g,r){
  const k=`data-g="${g}" data-id="${r.id}"`,b=g=='bills',day=(g=='in'||b)&&r.f!='weekly',tick=b&&!(r.f=='yearly'&&r.m&&C.due(doc(),S.key,{...r,d:r.d||doc().set.pay})==null);
  return `<div class="row" data-k="${g}:${r.id}">${tick?`<input type="checkbox" class="tick" ${k} data-p="paid" ${r.paid?'checked':''} aria-label="${esc(r.n)} paid">`:'<span></span>'}<input class="n" ${k} data-p="n" value="${esc(r.n)}" maxlength="80" placeholder="Name" aria-label="Name"><input class="a ${r.est?'est':''}" ${k} data-p="a" inputmode="decimal" value="${num(r.a)}" aria-label="Amount">${g=='in'?'<span class="pm"></span>':pm(g,r)}${detail(g,r)}<span class="op">${
    g=='spend'?`<label>Limit <input class="sm num" ${k} data-p="l" value="${r.l||''}" inputmode="decimal"></label>`:`<select ${k} data-p="f" aria-label="How often">${Object.keys(PER).map(f=>`<option ${f==r.f?'selected':''}>${f}</option>`).join('')}</select>`}${
    day?`<label>day <input class="sm num" ${k} data-p="d" value="${r.d||''}" inputmode="numeric"></label>`:''}${
    day&&r.f=='yearly'?`<select ${k} data-p="m" aria-label="Month it is due">${MN.map((n,i)=>`<option value="${i+1}" ${r.m==i+1?'selected':''}>${n.slice(0,3)}</option>`).join('')}</select>`:''}${
    b?`<label><input type="checkbox" class="tick" ${k} data-p="chg" ${r.chg?'checked':''}>amount changes</label>`:''}${
    g=='save'?`<select data-goal="${r.id}" data-gp="kind" aria-label="What it is">${opts(C.KINDS,C.goal(doc(),r.id).kind)}</select>`:''
  }<span class="mv"><button data-move="-1" ${k} aria-label="Move up" title="Move up (Alt and arrow up)">${ic('up')}</button><button data-move="1" ${k} aria-label="Move down" title="Move down (Alt and arrow down)">${ic('down')}</button><button data-del ${k} aria-label="Remove row" title="Remove">${ic('trash')}</button></span></span></div>`;
}
const sec=g=>`<section><div class="gh">${ic(g)}<h2>${T[g]}</h2>${M(sum(mon(),g))}</div>${mon()[g].map(r=>row(g,r)).join('')}<button class="add" data-add="${g}">${ic('plus')}Add a row</button></section>`;

/* ---- frame ---- */
export const NAV=[['month','Month'],['year','Year'],['goals','Goals'],['ahead','Ahead'],['whatif','What if'],['subs','Subscriptions']];
export const nav=p=>`<nav aria-label="Pages">${brand(32)}${NAV.map(([k,n],i)=>`<a href="#${k}" class="${p==k?'on':''} ${i>3?'x':''}" ${p==k?'aria-current="page"':''}>${ic(k)}<span>${n}</span></a>`).join('')}<button class="more" popovertarget="menu">${ic('more')}<span>More</span></button></nav>`;
const eye=()=>`<button class="b eye" data-hide aria-label="${look.hide?'Show':'Hide'} amounts" title="${look.hide?'Show':'Hide'} amounts">${ic(look.hide?'eyeoff':'eye')}</button>`;
const find=c=>`<button class="find ${c}" data-search aria-label="Search">${ic('search')}<span>Search</span><kbd>Ctrl K</kbd></button>`;
const head=n=>`<header><h1>${n}</h1>${find('push')}${eye()}</header>`;
export function menu(){
  const l=document.documentElement.dataset.theme=='light',prev=doc()?.months[C.shift(cur_(),-1)];
  const say=!acc?'Saved on this device':status=='offline'?'Offline. Syncs when you are back':status?'Not synced':behind()?'Saving…':'Saved and synced';
  return `<a href="#account">${ic('user')}<span>${acc?esc(acc.name):'Sign in'}<small>${say}</small></span></a>`+[['whatif','whatif','What if','ph'],['subs','subs','Subscriptions','ph'],...(prev?[['recap','year','Month recap','']]:[]),['settings','gear','Settings','']].map(([h,k,n,c])=>`<a class="${c}" href="#${h}">${ic(k)}${n}</a>`).join('')+`<button data-theme-sw>${ic(l?'moon':'sun')}${l?'Dark':'Light'} mode</button>`;
}

/* ---- month: side column ---- */
function wallet(){
  const l=left(mon()),n=C.daysLeft(doc(),S.key);
  if(l<0&&past())return `<section class="top neg"><h2>${C.title(S.key)} ended short</h2><strong>${M(l)}</strong><p>More went out than came in.</p></section>`;
  if(l<0)return `<section class="top neg"><h2>Too much is planned</h2><strong>${M(l)}</strong><p>Start with what can wait.</p>${look.view=='prio'?'':'<button class="btn" data-view="prio">Show what to cut</button>'}</section>`;
  return `<div class="wl"><svg class="hm" viewBox="0 16 200 104" aria-hidden="true"><g class="hh"><g fill="#FFB45C"><circle cx="66" cy="34" r="14"/><circle cx="134" cy="34" r="14"/><path d="M48 160V72C48 40 70 22 100 22C130 22 152 40 152 72V160Z"/></g><g class="ey"><circle cx="76" cy="66" r="7" fill="#062E33"/><circle cx="124" cy="66" r="7" fill="#062E33"/></g><path class="cl" d="M69 66q7 6 14 0M117 66q7 6 14 0" fill="none" stroke="#062E33" stroke-width="4" stroke-linecap="round"/><ellipse cx="100" cy="78" rx="7" ry="5" fill="#062E33"/></g><g class="zz"><text x="150" y="40">z</text><text x="162" y="28">z</text></g></svg><div class="wa"><svg class="pw" viewBox="0 0 200 26" aria-hidden="true"><rect x="54" y="2" width="24" height="22" rx="11" fill="#FFE2BD"/><rect x="122" y="2" width="24" height="22" rx="11" fill="#FFE2BD"/></svg><span>${past()?'Left over':'Left to spend'}</span><strong class="${eur(l).length>11?'long':eur(l).length>8?'mid4':''}">${M(l)}</strong><p>${past()?`${C.title(S.key)} is done`:`${M(l/n)} a day ${isCur()?'until payday':`in ${C.title(S.key)}`}`}</p></div></div>`;
}
function coming(){
  const t=C.tod(doc(),S.key),all=mon().bills,l=all.map(r=>[r,C.due(doc(),S.key,r)]).filter(([r,o])=>!r.paid&&o!=null).sort((a,b)=>a[1]-b[1]);
  if(!l.length)return all.some(r=>r.paid)?`<div class="happy">${ham()}<span><b>All bills are paid</b>Nothing else is due before payday.</span></div>`:`<p class="dim">${all.length?'Nothing is due. Give a bill a day, and it shows up here.':'Your bills show up here when they are due.'}</p>`;
  return l.slice(0,5).map(([r,o])=>{const n=isCur()?o-t:past()?-1:9,w=n<0?'Late':n==0?'Today':n==1?'Tomorrow':C.dateOf(doc(),S.key,r.d);return `<label class="up"><input type="checkbox" class="tick" data-g="bills" data-id="${r.id}" data-p="paid"><span class="d ${n<2?(n<0?'bad':'soon'):''}">${w}</span><span class="n">${esc(r.n)||'No name'}</span>${M(r.a)}</label>`}).join('');
}
const split=()=>[['Needs','need',50],['Wants','want',30],['Savings','save',20]].map(([n,k,t])=>{const p=C.share(doc(),mon(),k);return `<div class="sp"><div><span>${n}</span><span><span class="num">${Math.round(p)}%</span> <span class="dim">aim ${t}%</span></span></div>${track(p,0,t)}</div>`}).join('');

/* ---- month: the four views ---- */
const list=()=>`<div class="two"><div>${sec('in')}${sec('bills')}</div><div>${sec('spend')}${sec('save')}</div></div>`;
function prio(){
  let rest=sum(mon(),'in'),cut=false;const all=['bills','spend','save'].flatMap(g=>mon()[g].map(r=>({r,g})));
  return `<div class="sheet prio"><div class="ph0"><span></span><span>Your ${M(rest)} goes from top to bottom</span><span></span><span>Amount</span><span>Left after</span></div>${[1,2,3].map(p=>{const l=all.filter(x=>lvl(x.r)==p);return `<section data-drop="${p}"><div class="gh"><span class="pm p${p}">${ic('p'+p)}</span><h2>${PR[p][0]} <small>${PR[p][1]}</small></h2><span></span>${M(l.reduce((t,x)=>t+per(x.r),0))}<span></span></div>${l.map(({r,g})=>{rest-=per(r);const out=rest<-.004,line=out&&!cut?(cut=true,'<div class="ends">Your money ends here</div>'):'',o=g=='bills'?C.due(doc(),S.key,r):null;return line+`<div class="pr ${out?'out':''}" draggable="true" data-k="${g}:${r.id}">${pm(g,r)}<button class="nm" data-row="${g}:${r.id}">${esc(r.n)||'No name'}</button><span class="dim">${r.paid?'Paid':o!=null?'Due '+C.dateOf(doc(),S.key,r.d):g=='save'?(C.goal(doc(),r.id).kind=='loan'?'Loan':'Savings'):T[g]}</span>${M(per(r))}<span class="af">${out?'not covered':M(rest)}</span></div>`}).join('')||'<p class="dim none">Drag a row here</p>'}</section>`}).join('')}</div>`;
}
function cal(){
  const k=S.key,n=C.dim(doc(),k),t=C.tod(doc(),k),lead=(C.start(doc(),k).getDay()+6)%7,cells=Math.ceil((lead+n)/7)*7;
  const it=['in','bills'].flatMap(g=>mon()[g].map(r=>({r,g,o:C.due(doc(),k,r)}))).filter(x=>x.o!=null);let c='';
  for(let i=0;i<cells;i++){const x=i-lead,out=x<0||x>=n,D=C.at(doc(),k,x),d=D.getDate(),now=isCur()&&x==t;
    c+=`<div class="day ${out?'out':''} ${now?'now':''} ${!out&&x<t?'past':''}"><span>${now?'Today':d==1?'1 '+MN[D.getMonth()].slice(0,3):d}</span>${out?'':it.filter(y=>y.o==x).map(({r,g})=>`<button class="ch ${g} ${r.paid?'pd':''}" data-row="${g}:${r.id}" data-k="${g}:${r.id}" title="${esc(r.n)}${look.hide?'':', '+esc(eur(r.a))}"><b>${esc(r.n)||'No name'}</b>${M(r.a,eur0)}</button>`).join('')}</div>`}
  return `<div class="wk">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cal">${c}</div>`;
}
function map(){
  const m=mon(),inc=sum(m,'in'),l=left(m),all=Math.max(inc,inc-l)||1;
  if(inc-l<=0)return `<div class="happy mid">${ham(80)}<span><b>Nothing to draw yet</b>Add bills or spending in the list first.</span></div>`;
  const col=g=>{const t=sum(m,g);if(!t)return '';const rs=m[g].filter(r=>r.a>0),big=rs.filter(r=>per(r)/t>.05).sort((a,b)=>per(b)-per(a)),sm=rs.filter(r=>per(r)/t<=.05),st=sm.reduce((a,r)=>a+per(r),0);
    const bl=(r,v,n,f)=>`<button data-row="${g}:${r.id}" ${n?'':`data-k="${g}:${r.id}"`} class="bl ${v/t<.1?'s':''} ${r.l&&r.a>r.l&&!n?'ov':''}" style="flex:${f}"><b>${n||esc(r.n)||'No name'}</b>${M(v,eur0)}</button>`;
    return `<div class="mc ${g}" style="flex:${t/all}"><h2>${T[g]} <span>${inc?Math.round(t/inc*100)+'%':''}</span></h2>${big.map(r=>bl(r,per(r),'',per(r)/t)).join('')}${sm.length==1?bl(sm[0],st,'',Math.max(.06,st/t)):sm.length?bl(sm[0],st,sm.length+' small ones',Math.max(.06,st/t)):''}</div>`};
  return `<p class="cap">${l<0?`You plan ${M(-l)} more than you earn. The biggest blocks are the best place to start.`:`Everything you earn this month, ${M(inc)}. Bigger block, more money.`}</p><div class="map">${['bills','spend','save'].map(col).join('')}${l<=0?'':`<div class="mc lf" style="flex:${l/all}"><h2>Left <span>${Math.round(l/inc*100)}%</span></h2><div class="bl" style="flex:1"><b>${past()?'Left over':'Yours to spend'}</b>${M(l,eur0)}${past()?'':`<small>${M(l/C.daysLeft(doc(),S.key),eur0)} a day</small>`}</div></div>`}</div>`;
}
const VIEWS=[['list','rows','List',list],['prio','prio','Priority',prio],['cal','month','Calendar',cal],['map','map','Money map',map]];
function note(){
  const k=C.shift(cur_(),-1),m=doc().months[k];if(!isCur()||!m||m.closed||!sum(m,'in'))return '';
  const l=left(m);return `<div class="note"><span>${C.title(k)} is done. ${l<0?`It ended ${M(-l)} short.`:`${M(l)} is left over.`}</span><a href="#recap">See how it went</a></div>`;
}
function month(){
  const v=look.view=VIEWS.some(x=>x[0]==look.view)?look.view:'list',first=Object.keys(doc().months).sort()[0]||cur_(),y=S.key.slice(0,4);
  return `<div class="pane v-${v}"><header><div class="seg"><button class="b" data-mo="-1" ${S.key<=first?'disabled':''} aria-label="Month before">${ic('left')}</button><button class="b" data-mo="1" ${S.key>=C.shift(cur_(),12)?'disabled':''} aria-label="Next month">${ic('right')}</button></div><h1>${C.title(S.key)}${y==cur_().slice(0,4)?'':` ${y}`}</h1><span class="when">${C.range(doc(),S.key)}</span><div class="seg vs push" role="group" aria-label="View">${VIEWS.map(([k,i,n])=>`<button class="b ${k==v?'on':''}" data-view="${k}" aria-pressed="${k==v}" aria-label="${n}" title="${n}">${ic(i)}<span>${n}</span></button>`).join('')}</div>${find('')}${eye()}</header>${note()}${VIEWS.find(x=>x[0]==v)[3]()}</div>
<aside class="${v=='cal'?'nar':''}">${wallet()}${v=='cal'?sec('spend'):`<section><h2>Coming up</h2>${coming()}</section><section><h2>Budget split</h2>${split()}</section>`}</aside>`;
}

/* ---- year ---- */
const tip=t=>look.hide?'':` data-tip="${esc(t)}"`;
function year(){
  const y=S.year||=+S.key.slice(0,4),ks=MN.map((_,i)=>`${y}-${String(i+1).padStart(2,'0')}`),ms=ks.map(k=>k<=cur_()?doc().months[k]:null),has=ms.filter(Boolean);
  const years=Object.keys(doc().months).map(k=>+k.slice(0,4)),lo=Math.min(...years,+cur_().slice(0,4)),hi=+cur_().slice(0,4),tot=f=>has.reduce((t,m)=>t+f(m),0);
  const kept=tot(left),into=tot(m=>sum(m,'in')),sv=tot(m=>C.sum(m,'save',r=>C.goal(doc(),r.id).kind!='loan'));
  const l=ms.map(m=>m?left(m):0),up=Math.max(0,...l),dn=Math.max(0,...l.map(x=>-x)),H=up+dn||1;
  return `<div class="pane"><header><div class="seg"><button class="b" data-yr="-1" ${y<=lo?'disabled':''} aria-label="Year before">${ic('left')}</button><button class="b" data-yr="1" ${y>=hi?'disabled':''} aria-label="Next year">${ic('right')}</button></div><h1>${y}</h1>${find('push')}${eye()}</header><div class="sheet pg">
<p class="lead">${has.length?`You earned ${M(into,eur0)}, put ${M(sv,eur0)} into savings, and ${kept<0?`ended ${M(-kept,eur0)} short`:`had ${M(kept,eur0)} left over`}.`:'There is nothing in this year yet.'}</p>
<section><h2>Left over each month</h2><div class="colz">${l.map((v,i)=>`<button class="col" ${ms[i]?`data-open="${ks[i]}"${tip(`${MN[i]}: ${eur(v)}`)}`:'disabled'} aria-label="${MN[i]}${ms[i]&&!look.hide?', '+esc(eur(v)):''}"><span class="up1" style="flex:${up/H}"><i style="height:${v>0?v/up*100:0}%"></i></span><span class="dn1" style="flex:${dn/H}"><i style="height:${v<0?-v/dn*100:0}%"></i></span><em>${MN[i].slice(0,3)}</em></button>`).join('')}</div></section>
<section><div class="scroll"><table><thead><tr><th>Month</th>${GROUPS.map(g=>`<th>${T[g].replace(' and loans','')}</th>`).join('')}<th>Left</th></tr></thead><tbody>${ms.map((m,i)=>m?`<tr data-open="${ks[i]}"><td><button class="nm" data-open="${ks[i]}">${MN[i]}${ks[i]==cur_()?' <span class="dim">so far</span>':''}</button></td>${GROUPS.map(g=>`<td>${M(sum(m,g),eur0)}</td>`).join('')}<td class="${left(m)<0?'bad':''}">${M(left(m),eur0)}</td></tr>`:'').join('')}</tbody>${has.length>1?`<tfoot><tr><td>Together</td>${GROUPS.map(g=>`<td>${M(tot(m=>sum(m,g)),eur0)}</td>`).join('')}<td class="${kept<0?'bad':''}">${M(kept,eur0)}</td></tr></tfoot>`:''}</table></div></section></div></div>`;
}

/* ---- goals and loans ---- */
const G=(id,p,v,l,w=7)=>`<label>${l} <input class="fld num" size="${w}" data-goal="${id}" data-gp="${p}" value="${v?num(v):''}" placeholder="0" inputmode="decimal"></label>`;
function goalCard(r){
  const g=C.goal(doc(),r.id),v=per(r),name=`<button class="nm" data-row="save:${r.id}" title="Open in the list">${esc(r.n)||'No name'}</button>`;
  if(g.kind=='loan'){
    const o=C.owed(doc(),r.id),p=o?C.payoff(o,g.rate,v):null,x=o&&g.extra?C.payoff(o,g.rate,v+g.extra):null;
    const say=!g.start?'Type how much you still owe.':!o?'<b>Paid off.</b> Well done.':!p?'This payment does not cover the interest, so the loan never ends.':`${M(v)} a month. Paid off in <b>${monthYear(p.n)}</b>${p.cost?`, with ${M(p.cost)} of interest on the way`:''}.`;
    return `<section class="goal"><h2>${name}<span class="push">${g.start?`${M(o,eur0)} <span class="dim">left to pay</span>`:''}</span></h2>${g.start?track((1-o/g.start)*100):''}<p>${say}</p><div class="line">${G(r.id,'owed',o,'I still owe')}${G(r.id,'rate',g.rate,'Interest, % a year',4)}${G(r.id,'extra',g.extra,'If I pay extra each month',5)}</div>${x?`<p>${p?`With ${M(g.extra)} more a month you are done <b>${p.n-x.n?`${p.n-x.n} month${p.n-x.n>1?'s':''} sooner`:'in the same month'}</b>${p.cost>x.cost?` and save ${M(p.cost-x.cost)} of interest`:''}.`:`With ${M(g.extra)} more a month you are done in <b>${monthYear(x.n)}</b>.`}</p>`:''}</section>`;
  }
  const s=C.saved(doc(),r.id),rain=g.kind=='rain',need=C.mustPay(doc(),cur_()),t=g.target||(rain?need*3:0),n=t>s&&v?Math.ceil((t-s)/v-1e-9):0;
  return `<section class="goal"><h2>${name}<span class="push">${M(s,eur0)}${t?` <span class="dim">of ${M(t,eur0)}</span>`:''}</span></h2>${t?track(s/t*100):''}<p>${rain?(need?`It covers <b>${(s/need).toFixed(1).replace('.0','')} months</b> of what you must pay. ${g.target?'':'Three months is a good aim. '}`:'Mark your bills as “Must pay”, and Chommik works out how much you need. '):''}${!t?(rain?'':'Type how much you need.'):s>=t?'<b>You have it all.</b>':v?`${M(v)} a month. Ready in <b>${monthYear(n)}</b>.`:'Nothing goes into it this month.'}</p><div class="line">${G(r.id,'target',g.target,'I need')}${G(r.id,'saved',s,'I have saved')}</div></section>`;
}
function goals(){
  const l=C.monthAt(doc(),cur_()).save,by=k=>l.filter(r=>(C.goal(doc(),r.id).kind=='loan')==k),owe=by(true).reduce((t,r)=>t+C.owed(doc(),r.id),0),sv=by(false).reduce((t,r)=>t+C.saved(doc(),r.id),0);
  return `<div class="pane">${head('Goals')}<div class="sheet pg">${l.length?`<p class="lead">You have saved ${M(sv,eur0)}${by(true).length?` and still owe ${M(owe,eur0)}`:''}.</p>${[...by(false),...by(true)].map(goalCard).join('')}`:`<div class="happy">${ham(72)}<span><b>What are you saving for?</b>Add a goal or a loan, and see when you get there.</span></div>`}<p class="line"><button class="btn" data-newgoal="save">New goal</button>${l.some(r=>C.goal(doc(),r.id).kind=='rain')?'':'<button class="b" data-newgoal="rain">New rainy day fund</button>'}<button class="b" data-newgoal="loan">New loan</button></p></div></div>`;
}

/* ---- balance ahead ---- */
function ahead(){
  const b=doc().set.bal,box=`<div class="line"><label>Money in my account now <input class="fld num" size="9" data-bal value="${b?num(b.a):''}" placeholder="0" inputmode="decimal"></label></div>`;
  if(!b)return `<div class="pane">${head('Ahead')}<div class="sheet pg">${box}<div class="happy">${ham(72)}<span><b>See the next 12 months</b>Type what is in your account, and Chommik works out the rest from your rows.</span></div></div></div>`;
  const l=C.ahead(doc()),v=l.map(x=>x.b),top=Math.max(...v,b.a,0),bot=Math.min(...v,0),raw=(top-bot)/4||1,p=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].find(x=>x*p>=raw)*p,hi=Math.ceil(top/st-1e-9)*st||st,lo=Math.floor(bot/st+1e-9)*st,Y=x=>(hi-x)/(hi-lo)*100,X=i=>i/11*100;
  const ticks=[];for(let t=lo;t<=hi+st/2;t+=st)ticks.push(t);
  const bad=l.find(x=>x.b<0),low=l.reduce((a,x)=>x.b<a.b?x:a),old=b.at.slice(0,10),day=`${+old.slice(8)} ${MN[+old.slice(5,7)-1]}`,today=C.clock.now(),fresh=today-new Date(+old.slice(0,4),+old.slice(5,7)-1,+old.slice(8))<864e5*3;
  const nm=k=>`${C.title(k)} ${k.slice(0,4)}`;
  return `<div class="pane">${head('Ahead')}<div class="sheet pg">${box}${fresh?'':`<p class="dim">You typed this on ${day}. Update it for a better guess.</p>`}
<p class="lead ${bad?'bad':''}">${bad?`Your money runs out in ${nm(bad.k)}.`:`In a year you could have ${M(v[11],eur0)}.`}</p>${bad?'':`<p class="dim">The lowest point is ${M(low.b,eur0)}, at the end of ${nm(low.k)}.</p>`}
<section><h2>At the end of each month</h2><div class="plot"><div class="yax">${ticks.map(t=>`<span style="top:${Y(t)}%" class="m">${esc(eur0(t))}</span>`).join('')}</div><div class="in">${ticks.map(t=>`<hr style="top:${Y(t)}%" class="${t==0?'zero':''}">`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((y,i)=>`${i?'L':'M'}${X(i).toFixed(2)} ${Y(y).toFixed(2)}`).join('')}"/></svg>${v.map((y,i)=>`<button class="dot ${y<0?'neg':''} ${i<2?'l':i>9?'r':''}" data-open="${l[i].k}" style="left:${X(i)}%;top:${Y(y)}%"${tip(`${nm(l[i].k)}: ${eur(y)}`)} aria-label="${nm(l[i].k)}${look.hide?'':', '+esc(eur(y))}"></button>`).join('')}</div><div class="xax">${l.map((x,i)=>`<span style="left:${X(i)}%">${C.title(x.k).slice(0,3)}</span>`).join('')}</div></div></section>
<section><div class="scroll"><table><thead><tr><th>Month</th><th>Comes in</th><th>Goes out</th><th>In my account</th></tr></thead><tbody>${l.map((x,i)=>`<tr data-open="${x.k}"><td><button class="nm" data-open="${x.k}">${nm(x.k)}${i?'':' <span class="dim">still to come</span>'}</button></td><td>${M(x.into,eur0)}</td><td>${M(x.out,eur0)}</td><td class="${x.b<0?'bad':''}">${M(x.b,eur0)}</td></tr>`).join('')}</tbody></table></div><p class="dim">This is a guess. Spending counts up to your limits, and a yearly bill counts in the month it is due. Money you put into savings counts as gone.</p></section></div></div>`;
}

/* ---- what if ---- */
export const base=(g,r)=>g=='spend'?C.usual(doc(),cur_(),r):per(r);
export function whatSum(){
  const m=C.monthAt(doc(),cur_());let was=0,now=0;
  for(const g of GROUPS)for(const r of m[g]){if(r.f=='once')continue;const s=g=='in'?1:-1,a=base(g,r);was+=s*a;now+=S.what.off[r.id]?0:s*(S.what.a[r.id]??a)}
  return {was,now:now-S.what.more};
}
function whatif(){
  const m=C.monthAt(doc(),cur_()),{was,now}=whatSum(),d=now-was,w=S.what;
  return `<div class="pane">${head('What if')}<div class="sheet pg"><p class="lead">Try things out here. Your real budget stays as it is.</p>${GROUPS.filter(g=>m[g].some(r=>r.f!='once')).map(g=>`<section><h2>${ic(g)}${T[g]}</h2>${m[g].filter(r=>r.f!='once').map(r=>{const a=base(g,r),v=w.a[r.id]??a,off=w.off[r.id];return `<div class="wi ${off?'no':''}"><input type="checkbox" class="tick" data-off="${r.id}" ${off?'':'checked'} aria-label="Keep ${esc(r.n)}"><span>${esc(r.n)||'No name'}</span><input class="fld num a" size="8" data-wa="${r.id}" value="${num(v)}" ${off?'disabled':''} inputmode="decimal" aria-label="${esc(r.n)}, each month"><span class="dim">${off?`${M(a)} gone`:Math.abs(v-a)>.004?`now ${M(a)}`:''}</span></div>`}).join('')}</section>`).join('')}<section><h2>${ic('plus')}Something new</h2><div class="wi"><span></span><span>A new cost each month</span><input class="fld num a" size="8" data-more value="${num(w.more)}" inputmode="decimal" aria-label="A new cost each month"><span></span></div></section></div></div>
<aside><section class="top ${now<0?'neg':''}"><h2>Left each month</h2><strong>${M(now)}</strong><p>Now it is ${M(was)}.</p></section><section><h2>The difference</h2>${Math.abs(d)<.005?'<p class="dim">Change an amount, or untick a row.</p>':`<p>${M(Math.abs(d))} ${d>0?'more':'less'} each month.<br><b>${M(Math.abs(d)*12,eur0)} ${d>0?'more':'less'} in a year.</b></p><div class="line"><button class="b" data-wreset>Start again</button></div>`}</section><section><p class="dim">Spending counts up to your limits. Yearly rows count as a part each month.</p></section></aside>`;
}

/* ---- subscriptions ---- */
function subs(){
  const all=C.monthAt(doc(),cur_()).bills.filter(r=>r.f!='once'),on=all.filter(C.isSub).sort((a,b)=>per(b)-per(a)),off=all.filter(r=>!C.isSub(r)),t=on.reduce((s,r)=>s+per(r),0);
  return `<div class="pane">${head('Subscriptions')}<div class="sheet pg">${on.length?`<p class="lead">${M(t)} a month. That is ${M(t*12,eur0)} a year.</p><section><div class="scroll"><table><thead><tr><th>Name</th><th>A month</th><th>A year</th><th></th></tr></thead><tbody>${on.map(r=>`<tr><td><button class="nm" data-row="bills:${r.id}">${esc(r.n)||'No name'}</button></td><td>${M(per(r))}</td><td>${M(per(r)*12)}</td><td><button class="b" data-sub="0" data-id="${r.id}">Not a subscription</button></td></tr>`).join('')}</tbody></table></div></section>`:`<div class="happy">${ham(72)}<span><b>No subscriptions here</b>${off.length?'Pick them from your bills below.':'Add them as bills in your month first.'}</span></div>`}${off.length?`<section><h2>Your other bills</h2><p class="dim">Is one of these a subscription? Click it.</p><div class="line chips">${off.map(r=>`<button class="chip" data-sub="1" data-id="${r.id}">${ic('plus')}${esc(r.n)||'No name'}</button>`).join('')}</div></section>`:''}</div></div>`;
}

/* ---- windows ---- */
const win=(t,b)=>`<div class="page"><header><h1>${t}</h1><button class="b push" data-shut aria-label="Close">${ic('x')}</button></header>${b}</div>`;
function recap(){
  const k=C.shift(cur_(),-1),m=doc().months[k];if(!m)return win('Month recap','<section><p>There is no finished month yet. Come back after your next payday.</p></section>');
  const n=C.title(k),pk=C.shift(k,-1),p=doc().months[pk],l=left(m),d=p?l-left(p):0,now=C.title(cur_()),bills=m.bills.filter(r=>C.due(doc(),k,r)!=null||r.paid),paid=bills.filter(r=>r.paid).length;
  const gs=C.monthAt(doc(),cur_()).save.filter(r=>C.goal(doc(),r.id).kind!='loan'),pick=S.choice||(l>0&&gs.length?gs[0].id:'carry'),c=m.closed;
  const cmp=m.spend.filter(r=>r.a||p?.spend.find(x=>x.id==r.id)?.a).map(r=>{const o=p?.spend.find(x=>x.id==r.id)?.a||0,e=r.a-o;return `<div class="rc"><span>${esc(r.n)||'No name'}</span>${M(r.a,eur0)}<span class="${e>.5?'':'dim'}">${!p?'':Math.abs(e)<.5?'same':`${M(Math.abs(e),eur0)} ${e>0?'more':'less'}`}</span></div>`}).join('');
  const radio=(v,t,s)=>`<label class="pick"><input type="radio" name="c" value="${v}" ${pick==v?'checked':''}><span>${t}<br><span class="dim">${s}</span></span></label>`;
  const what=!c?`<h2 style="display:block">What should happen to the ${M(Math.abs(l))}?</h2>${l>0?gs.map(r=>{const g=C.goal(doc(),r.id),need=g.target-C.saved(doc(),r.id);return radio(r.id,`Put it into ${esc(r.n)||'a goal'}`,g.target?(need>0?`Needs ${M(need)} more`:'Has all it needs'):'Savings')}).join(''):''}${radio('carry','Carry it over',l>0?`Adds it to what you can spend in ${now}`:`Takes it from what you can spend in ${now}`)}${radio('none','Leave it','Nothing changes')}<p style="margin-top:18px"><button class="btn" data-close="${pick}">Done</button></p>`
    :`<div class="happy">${ham(72)}<span><b>${n} is closed</b>${c.to=='carry'?`${M(Math.abs(c.a))} was carried over to ${now}.`:c.to=='none'?'The rest was left as it was.':`${M(c.a)} went into ${esc(gs.find(r=>r.id==c.to)?.n||'a goal')}.`}</span></div><p style="margin-top:20px"><button class="btn" data-shut>Go to ${now}</button></p>`;
  return win(`How ${n} went`,`<section><p class="dim">${l<0?'You were short by':'You kept'}</p><div class="big ${l<0?'bad':''}">${M(Math.abs(l))}</div><p style="margin-top:8px">${p?(Math.abs(d)<.5?`The same as in ${C.title(pk)}.`:`That is ${M(Math.abs(d),eur0)} ${d>0?'better':'worse'} than ${C.title(pk)}.`):''} ${bills.length?(paid==bills.length?`All ${bills.length} bills were paid.`:`${paid} of ${bills.length} bills were ticked as paid.`):''}</p></section>${cmp?`<section><div class="rc dim"><span>Spending</span><span>${n}</span><span>${p?'vs '+C.title(pk):''}</span></div>${cmp}</section>`:''}${Math.abs(l)<.005&&!c?'':`<section>${what}</section>`}`);
}
let names;const curs=()=>{names??=new Intl.DisplayNames('en',{type:'currency'});return Object.fromEntries(Intl.supportedValuesOf('currency').map(c=>[c,`${names.of(c)} (${c})`]).sort((a,b)=>a[1].localeCompare(b[1])))};
export const curList=v=>opts(curs(),v);
function settings(){
  const s=doc().set,n=C.monthAt(doc(),cur_()).bills.find(r=>!r.paid&&r.n&&r.d),can='Notification'in window;
  return win('Settings',`<section><h2>${ic('month')}Payday</h2><label class="line">I get paid on day <input class="fld num" style="width:62px" data-set="pay" value="${s.pay}" inputmode="numeric"> of the month</label><p class="dim">Your month runs from ${C.range(doc(),cur_())}. Pick a day from 1 to 28.</p></section>
<section><h2>${ic('coins')}Currency</h2><select class="fld wide" data-set="cur" aria-label="Currency">${curList(s.cur)}</select><p class="dim">This changes the sign only. The amounts stay the same.</p></section>
<section><h2>${ic('bell')}Bill reminders</h2>${can?`<label class="line"><input type="checkbox" class="tick" data-set="rem" ${s.rem?'checked':''}>Remind me before a bill is due</label>${s.rem?`<div class="line"><label>How early? <select class="fld" data-set="early">${opts(C.EARLY,s.early)}</select></label></div>${Notification.permission=='granted'?`<p class="dim">${n?`For example: “${esc(n.n)} is due in ${C.EARLY[s.early]}”. `:''}Reminders come while Chommik is open.</p>`:Notification.permission=='denied'?'<p class="bad">Your browser blocks reminders from Chommik. Allow them in its site settings.</p>':'<div class="line"><button class="btn" data-allow>Allow on this device</button></div>'}`:''}`:'<p class="dim">This browser can’t show reminders.</p>'}</section>
<section><h2>${ic('people')}Share this budget</h2>${!acc?'<p class="dim">Everyone you invite sees and changes the same rows. You need an account first.</p><div class="line"><a class="btn" href="#account">Sign in or make an account</a></div>':`<p class="dim">Everyone here sees and changes the same rows. Each person uses their own account.</p>${acc.members.map(x=>`<div class="who"><i>${esc([...x][0].toUpperCase())}</i>${esc(x)}${x==acc.name?' (you)':acc.owner?`<button class="b" data-kick="${esc(x)}">Remove</button>`:''}</div>`).join('')}<div class="line">${acc.owner?'<button class="btn" data-invite>Copy an invite link</button><span class="dim">Works once, for 7 days.</span>':'<button class="b" data-leave>Leave this budget</button>'}</div>`}</section>
<section><h2>${ic('file')}Files</h2><div class="line"><button class="btn" data-file="backup">Save a backup</button><button class="b" data-file="open">Open a backup</button></div><div class="line"><button class="btn" data-file="csv">Save for Excel</button><button class="b" data-file="import">Add rows from Excel (CSV)</button></div><p class="dim">To add rows, the file needs a Name and an Amount column.</p></section>
<section><h2>${ic('trash')}Start from zero</h2><div class="line"><button class="b bad" data-wipe>Delete every row</button></div></section>`);
}
const field=(n,l,t,a,x='')=>`<label class="fl">${l}<input class="fld" name="${n}" type="${t}" autocomplete="${a}" required ${x}></label>`;
function account(){
  const f=S.form||'login',err=S.err?`<p class="bad" role="alert">${esc(S.err)}</p>`:'',wait=S.wait?'disabled':'';
  if(S.code)return win('Keep this code',`<section><p>This is the only way back in if you forget your password. Write it down, or save it somewhere safe.</p><p class="code">${esc(S.code)}</p><div class="line"><button class="btn" data-copycode>Copy it</button><button class="b" data-gotcode>I have it</button></div></section>`);
  if(S.ask)return win('Which budget do you want?',`<section><p>There is a budget on this device, and another one in your account. Pick the one to keep.</p>${err}<div class="line"><button class="btn" data-keep="account">The one in my account</button><button class="b" data-keep="device">The one on this device</button></div><p class="dim">The other one is replaced. Save a backup first if you are not sure.</p><div class="line"><button class="b" data-file="backup">Save a backup of this device</button></div></section>`);
  if(acc)return win('Account',`<section><div class="who"><i>${esc([...acc.name][0].toUpperCase())}</i><b>${esc(acc.name)}</b><button class="b" data-out ${wait}>Sign out</button></div><p class="dim">${status=='offline'?'You are offline. Your changes are saved here and sync when you are back.':status?esc(status):behind()?'Saving your changes…':'Everything is saved and synced.'}</p>${err}</section><section><h2>Delete my account</h2><p class="dim">This removes your account and its budget from the server. The rows on this device stay.</p><form class="line" data-form="remove"><input class="fld" name="pass" type="password" autocomplete="current-password" placeholder="Your password" aria-label="Your password" required><button class="b bad" ${wait}>Delete my account</button></form></section>`);
  const T_={login:['Sign in','Sign in'],signup:['Make an account','Make my account'],reset:['New password','Save the new password']}[f];
  return win(T_[0],`<section>${S.join?'<p>Sign in or make an account to join the shared budget.</p>':f=='signup'?'<p class="dim">Your budget is then the same on all your devices. No email needed.</p>':''}<form data-form="${f}">${field('name','Name','text','username','maxlength="24" autocapitalize="none" spellcheck="false"')}${f=='reset'?field('code','Recovery code','text','off','spellcheck="false"'):''}${field('pass',f=='login'?'Password':'New password, 10 letters or more','password',f=='login'?'current-password':'new-password',f=='login'?'':'minlength="10"')}${err}<div class="line"><button class="btn" ${wait}>${S.wait?'One moment…':T_[1]}</button></div></form></section><section class="line">${[['login','I have an account'],['signup','Make an account'],['reset','I forgot my password']].filter(x=>x[0]!=f).map(([k,n])=>`<button class="b" data-to="${k}">${n}</button>`).join('')}</section>`);
}
const join=()=>win('Join a shared budget',`<section><p>You will see and change the same rows as the person who invited you.</p><p>Your own budget is put away safely. It comes back when you leave.</p>${S.err?`<p class="bad" role="alert">${esc(S.err)}</p>`:''}<div class="line"><button class="btn" data-join ${S.wait?'disabled':''}>Join</button><button class="b" data-nojoin>No, thanks</button></div></section>`);

/* ---- first visit ---- */
export const welcome=()=>`<div class="wel">${mark(150)}<h1 aria-label="Chommik">${word}</h1><p>See what is left to spend.</p><button class="btn" data-start>Start</button><p class="old">Been here before? <a href="#account">Sign in</a> or <button data-file="open">open a backup</button></p></div>`;

export const PAGES={month,year,goals,ahead,whatif,subs},WINS={recap,settings,account,join};
