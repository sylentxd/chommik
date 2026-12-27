// The money logic. Nothing here touches the page, so test/core.mjs can check it.
export const T={in:'Income',bills:'Bills',spend:'Spending',save:'Savings and loans'},GROUPS=Object.keys(T);
export const PER={weekly:52/12,monthly:1,yearly:1/12,once:1};
export const PR={1:['Must pay','Home, food and what you owe'],2:['Important','Pay these next'],3:['Can wait','Cut here first when money is short']};
export const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const KINDS={save:'Savings goal',rain:'Rainy day fund',loan:'Loan'};
export const EARLY={1:'1 day',3:'3 days',7:'1 week'};
export const clock={now:()=>new Date()};
export const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>'abcdefghijklmnopqrstuvwxyz234567'[b&31]).join('');
const cents=x=>Math.round(x*100)/100||0;

// what people type: 1200, 1,200.50, 1.200,50, 1.200 and € 12,5 all work
export function parse(s){
  s=String(s).replace(/[^\d.,]/g,'');
  if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');
  else{s=s.replace(/,/g,'');if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'')}
  return Math.min(parseFloat(s)||0,1e12);
}

/* ---- the budget itself ---- */
export const emptyMonth=()=>({in:[],bills:[],spend:[],save:[]});
export const emptyDoc=(cur='EUR',pay=1)=>({set:{cur,pay,rem:false,early:1},months:{},goals:{}});
const amount=v=>{v=Number(v);return v>0?Math.min(v,1e12):0},int=(v,a,b)=>{v=Math.round(Number(v));return v>=a&&v<=b?v:0};
const ID=/^[a-z0-9-]{1,24}$/,KEY=/^\d{4}-(0[1-9]|1[0-2])$/;
export const goodCur=c=>{try{new Intl.NumberFormat('en',{style:'currency',currency:c});return /^[A-Z]{3}$/.test(c)}catch{return false}};
// Backup files, the account and a partner's edits all pass through here before they reach the page.
export function clean(d){
  if(!d||typeof d!='object')return emptyDoc();
  const s=d.set||{},o=emptyDoc(goodCur(s.cur)?s.cur:'EUR',int(s.pay,1,28)||1);
  o.set.rem=!!s.rem;o.set.early=EARLY[s.early]?+s.early:1;
  if(s.bal&&/^\d{4}-\d\d-\d\d$/.test(s.bal.at))o.set.bal={a:amount(s.bal.a),at:s.bal.at};
  for(const k of Object.keys(d.months||{}).filter(k=>KEY.test(k)).sort()){
    const m=o.months[k]=emptyMonth(),src=d.months[k]||{},ids=new Set;
    for(const g of GROUPS)for(const r of Array.isArray(src[g])?src[g]:[]){
      if(!r||typeof r!='object')continue;
      const id=ID.test(r.id)&&!ids.has(r.id)?r.id:uid();ids.add(id);
      const x={id,n:String(r.n??'').slice(0,80),a:amount(r.a),f:Object.hasOwn(PER,r.f)?r.f:'monthly'};
      if(g!='in')x.p=int(r.p,1,3)||(g=='spend'?3:2);
      if(int(r.d,1,31))x.d=int(r.d,1,31);
      if(int(r.m,1,12))x.m=int(r.m,1,12);
      if(g=='spend'&&amount(r.l))x.l=amount(r.l);
      if(g=='bills')for(const b of['paid','chg','est','sub'])if(typeof r[b]=='boolean'&&(r[b]||b=='sub'))x[b]=r[b];
      m[g].push(x);
    }
    if(src.closed&&typeof src.closed=='object')m.closed={to:String(src.closed.to).slice(0,24),a:Number(src.closed.a)||0};
  }
  for(const id of Object.keys(d.goals||{}).filter(k=>ID.test(k)).sort()){
    const g=d.goals[id]||{};
    o.goals[id]={kind:Object.hasOwn(KINDS,g.kind)?g.kind:'save',target:amount(g.target),start:amount(g.start),at:KEY.test(g.at)?g.at:'',rate:Math.min(amount(g.rate),200),extra:amount(g.extra)};
  }
  return o;
}

/* ---- months: each one starts on payday and is named after the month it starts in ---- */
const key=(y,m)=>{const d=new Date(y,m,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`};
export const shift=(k,n)=>key(+k.slice(0,4),+k.slice(5)-1+n);
export const curKey=doc=>{const n=clock.now();return key(n.getFullYear(),n.getMonth()-(n.getDate()<doc.set.pay?1:0))};
export const start=(doc,k)=>new Date(+k.slice(0,4),+k.slice(5)-1,doc.set.pay);
export const at=(doc,k,o)=>{const s=start(doc,k);s.setDate(s.getDate()+o);return s};
export const dim=(doc,k)=>new Date(+k.slice(0,4),+k.slice(5),0).getDate();
// how many days after payday the given day comes; day 31 in a short month means its last day
export function ord(doc,k,d){
  const p=doc.set.pay,n=dim(doc,k);
  return d>=p?Math.min(d,n)-p:n-p+Math.min(d,dim(doc,shift(k,1)));
}
export const tod=(doc,k)=>{const c=curKey(doc);return k<c?dim(doc,k):k>c?-1:ord(doc,k,clock.now().getDate())};
export const daysLeft=(doc,k)=>k==curKey(doc)?dim(doc,k)-tod(doc,k):dim(doc,k);
export const title=k=>MN[+k.slice(5)-1];
export const dateOf=(doc,k,d)=>{const x=at(doc,k,ord(doc,k,d));return `${x.getDate()} ${MN[x.getMonth()].slice(0,3)}`};
export function range(doc,k){const a=start(doc,k),b=at(doc,k,dim(doc,k)-1),f=x=>`${x.getDate()} ${MN[x.getMonth()]}`;return a.getMonth()==b.getMonth()?`1 to ${f(b)}`:`${f(a)} to ${f(b)}`}
// the day a row is due in this month, or null when it has none (weekly, no day, or yearly in another month)
export function due(doc,k,r){
  if(!r.d||r.f=='weekly')return null;
  const o=ord(doc,k,r.d);
  return r.f=='yearly'&&r.m&&at(doc,k,o).getMonth()+1!=r.m?null:o;
}

/* ---- sums ---- */
export const per=r=>r.a*PER[r.f];
export const sum=(m,g,ok=()=>true)=>cents(m[g].filter(ok).reduce((t,r)=>t+per(r),0));
export const left=m=>cents(sum(m,'in')-sum(m,'bills')-sum(m,'spend')-sum(m,'save'));
export const goal=(doc,id)=>doc.goals[id]||{kind:'save',target:0,start:0,at:'',rate:0,extra:0};
const isLoan=(doc,r)=>goal(doc,r.id).kind=='loan';
export function share(doc,m,k){
  const kind=(g,r)=>g=='save'?(isLoan(doc,r)?'need':'save'):r.p==3?'want':'need';
  return ['bills','spend','save'].reduce((t,g)=>t+sum(m,g,r=>kind(g,r)==k),0)/(sum(m,'in')||1)*100;
}
const before=(doc,k)=>Object.keys(doc.months).filter(x=>x<k).sort();
// what a spending row usually costs: its limit, or the last month that had an amount
export function usual(doc,k,r){
  if(r.l)return r.l;
  for(const x of [k,...before(doc,k).reverse()]){const o=doc.months[x]?.spend.find(y=>y.id==r.id);if(o?.a)return o.a}
  return r.a;
}

// A month that isn't saved yet is a copy of the one before: regular rows stay, ticks and spending start again.
// Rows keep their id, so two devices that open the same new month end up with the same rows.
export function copyMonth(doc,k){
  const past=before(doc,k),from=doc.months[past.at(-1)],m=emptyMonth();
  if(!from)return m;
  for(const g of GROUPS)m[g]=from[g].filter(r=>r.f!='once').map(r=>{
    const {paid,est,...x}=r;
    if(g=='spend')x.a=0;
    if(r.chg){const l=past.slice(-3).map(p=>doc.months[p].bills.find(y=>y.id==r.id)?.a).filter(Boolean);x.est=true;if(l.length)x.a=cents(l.reduce((a,b)=>a+b)/l.length)}
    return x;
  });
  return m;
}
export const monthAt=(doc,k)=>doc.months[k]||copyMonth(doc,k);

/* ---- goals and loans ---- */
const paidIn=(doc,id)=>Object.keys(doc.months).sort().filter(k=>k<=curKey(doc)&&k>goal(doc,id).at).map(k=>per(doc.months[k].save.find(r=>r.id==id)||{a:0,f:'monthly'}));
export const saved=(doc,id)=>cents(paidIn(doc,id).reduce((a,b)=>a+b,goal(doc,id).start));
export const owed=(doc,id)=>{const g=goal(doc,id);return cents(paidIn(doc,id).reduce((b,p)=>Math.max(0,b*(1+g.rate/1200)-p),g.start))};
// months until a loan is gone, and the interest on the way; null when the payment never gets there
export function payoff(owe,rate,pay){
  let n=0,cost=0;
  while(owe>.004){const i=owe*rate/1200;if(pay<=i||n>=1200)return null;cost+=i;owe=owe+i-pay;n++}
  return {n,cost:cents(cost)};
}
export const mustPay=(doc,k)=>{const m=monthAt(doc,k);return cents(sum(m,'bills',r=>r.p==1)+m.spend.filter(r=>r.p==1).reduce((t,r)=>t+usual(doc,k,r),0)+sum(m,'save',r=>isLoan(doc,r)))};

/* ---- the next twelve months: real money, so a yearly bill counts in the month it is due ---- */
function cash(doc,k,r){return r.f=='yearly'?(r.m?(due(doc,k,{...r,d:r.d||doc.set.pay})!=null?r.a:0):per(r)):per(r)}
export function ahead(doc,n=12){
  const cur=curKey(doc),out=[];let b=doc.set.bal?.a||0;
  for(let i=0;i<n;i++){
    const k=shift(cur,i),m=monthAt(doc,k),t=tod(doc,k);let into=0,outof=0;
    if(!i){ // only what is still to come this month
      into=m.in.reduce((s,r)=>{const o=due(doc,k,r);return s+(o!=null&&o>t?r.a:0)},0);
      outof=m.bills.reduce((s,r)=>s+(r.paid?0:cash(doc,k,r)),0)+m.spend.reduce((s,r)=>s+Math.max(0,(r.l||0)-r.a),0);
    }else{
      into=m.in.reduce((s,r)=>s+cash(doc,k,r),0);
      outof=m.bills.reduce((s,r)=>s+cash(doc,k,r),0)+m.spend.reduce((s,r)=>s+Math.max(r.a,usual(doc,k,r)),0)+sum(m,'save');
    }
    b=cents(b+into-outof);out.push({k,into:cents(into),out:cents(outof),b});
  }
  return out;
}

/* ---- subscriptions ---- */
const SUBS=/spotify|netflix|disney|hbo|\bmax\b|prime|youtube|apple|icloud|cloud|google one|dropbox|adobe|office|microsoft|xbox|game pass|playstation|nintendo|twitch|patreon|audible|deezer|tidal|gym|fitness|chatgpt|claude|notion|vpn|canva|duolingo|subscription/i;
export const isSub=r=>r.sub??SUBS.test(r.n);

/* ---- two devices, one budget: what only one side changed is kept from that side ---- */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),obj=x=>x&&typeof x=='object'&&!Array.isArray(x);
export function merge(base,mine,theirs){
  if(same(mine,theirs)||same(theirs,base))return mine;
  if(same(mine,base))return theirs;
  if(Array.isArray(mine)&&Array.isArray(theirs)){
    const map=l=>new Map((Array.isArray(l)?l:[]).map(r=>[r.id,r])),b=map(base),t=map(theirs),m=map(mine);
    const out=mine.flatMap(r=>t.has(r.id)?[merge(b.get(r.id),r,t.get(r.id))]:b.has(r.id)&&same(b.get(r.id),r)?[]:[r]);
    for(const r of theirs)if(!m.has(r.id)&&(!b.has(r.id)||!same(b.get(r.id),r)))out.push(r);
    return out;
  }
  if(obj(mine)&&obj(theirs)){
    const o={};
    for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){const v=merge(base?.[k],mine[k],theirs[k]);if(v!==undefined)o[k]=v}
    return o;
  }
  return mine;
}
export {same};

/* ---- files for Excel ---- */
const HEAD=['Month','Group','Name','Amount','How often','Day','Limit','Paid'];
export function toCsv(doc,comma=(1.5).toLocaleString().includes(',')){
  const sep=comma?';':',',n=v=>v?String(cents(v)).replace('.',comma?',':'.'):'';
  // a name that starts like a formula would run in Excel
  const q=v=>{v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[";,\n\r]/.test(v)?`"${v.replace(/"/g,'""')}"`:v};
  const rows=Object.keys(doc.months).sort().flatMap(k=>GROUPS.flatMap(g=>doc.months[k][g].map(r=>[k,T[g],r.n,n(r.a)||'0',r.f,r.d||'',n(r.l),r.paid?'yes':''])));
  return '﻿'+[HEAD,...rows].map(r=>r.map(q).join(sep)).join('\r\n')+'\r\n';
}
export function table(text){
  text=text.replace(/^﻿/,'');
  const first=text.split(/\r?\n/)[0],sep=['\t',';',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0],rows=[];
  let row=[],c='',q=false;
  for(let i=0;i<text.length;i++){const x=text[i];
    if(q){if(x=='"'){if(text[i+1]=='"'){c+='"';i++}else q=false}else c+=x}
    else if(x=='"'&&!c)q=true;else if(x==sep){row.push(c);c=''}else if(x=='\n'){row.push(c);rows.push(row);row=[];c=''}else if(x!='\r')c+=x}
  if(c||row.length){row.push(c);rows.push(row)}
  return rows.filter(r=>r.some(x=>x.trim()));
}
// Adds the file's rows to the budget. Needs a Name and an Amount column; the rest may be missing. Returns how many came in.
export function fromCsv(text,doc){
  const rows=table(text),h=(rows.shift()||[]).map(x=>x.trim().toLowerCase()),col=n=>h.indexOf(n);
  if(col('name')<0||col('amount')<0)return 0;
  let n=0;
  for(const r of rows){
    const v=c=>(r[col(c)]??'').trim(),k=KEY.test(v('month'))?v('month'):curKey(doc),g=GROUPS.find(g=>T[g].toLowerCase()==v('group').toLowerCase())||'spend',name=v('name').replace(/^'(?=[=+\-@])/,'');
    const m=doc.months[k]??=emptyMonth(),old=m[g].find(x=>x.n.toLowerCase()==name.toLowerCase());
    // the same row keeps the same id in every month, so goals and history still find it
    const known=Object.values(doc.months).flatMap(x=>x[g]).find(x=>x.n.toLowerCase()==name.toLowerCase());
    const x={a:parse(v('amount'))};
    if(PER[v('how often')])x.f=v('how often');
    if(v('day'))x.d=int(v('day'),1,31)||undefined;
    if(v('limit')&&g=='spend')x.l=parse(v('limit'));
    if(col('paid')>=0&&g=='bills')x.paid=/^(yes|x|1|true)$/i.test(v('paid'));
    if(old)Object.assign(old,x);else m[g].push({id:known?.id||uid(),n:name,f:'monthly',...(g=='in'?{}:{p:g=='spend'?3:2}),...x});
    n++;
  }
  return n;
}
