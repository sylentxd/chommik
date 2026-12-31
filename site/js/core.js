// The money logic. Nothing here touches the page, so test/core.mjs can check it.
export const T={in:'Income',bills:'Bills',spend:'Spending',save:'Savings and loans'},GROUPS=Object.keys(T);
export const PER={weekly:52/12,monthly:1,yearly:1/12,once:1};
export const PR={1:['Must pay','Home, food and what you owe'],2:['Important','Pay these next'],3:['Can wait','Cut here first when money is short']};
export const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const KINDS={save:'Savings goal',rain:'Rainy day fund',loan:'Loan'};
export const CURS={EUR:'Euro (EUR)',USD:'US Dollar (USD)',GBP:'British Pound (GBP)',CZK:'Czech Koruna (CZK)',PLN:'Polish Zloty (PLN)',CAD:'Canadian Dollar (CAD)'};
export const EARLY={1:'1 day',3:'3 days',7:'1 week'};
export const clock={now:()=>new Date()};
export const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>'abcdefghijklmnopqrstuvwxyz234567'[b&31]).join('');
export const cents=x=>Math.round(x*100)/100||0;

// what people type: 1200, 1,200.50, 1.200,50, 1.200 and € 12,5 all work, and so does 340 + 12
export const parse=s=>{const l=String(s).split('+').map(one);return l.length>1?Math.min(cents(l.reduce((a,b)=>a+b)),1e12):l[0]};
function one(s){
  s=s.replace(/[^\d.,]/g,'');
  if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');
  else{s=s.replace(/,/g,'');if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'')}
  return Math.min(parseFloat(s)||0,1e12);
}

/* ---- the budget itself ---- */
export const emptyMonth=()=>({in:[],bills:[],spend:[],save:[]});
export const emptyDoc=(cur='EUR',pay=1)=>({set:{cur,pay,rem:false,early:1},months:{},goals:{}});
const money=v=>Math.max(-1e12,Math.min(1e12,Number(v)||0)),amount=v=>{v=Number(v);return v>0?Math.min(v,1e12):0},int=(v,a,b)=>{v=Math.round(Number(v));return v>=a&&v<=b?v:0};
const ID=/^[a-z0-9-]{1,24}$/,KEY=/^\d{4}-(0[1-9]|1[0-2])$/,TO=/^(in|bills|spend|save):[a-z0-9-]{1,24}$/,FIRM=/^(\d{8}|\d{10}|[a-z ]{3,40})$/,SEEN=/^\d{4}-\d\d\|(new|(in|bills|spend|save):[a-z0-9-]{1,24})$/;
// Backup files, the account and a partner's edits all pass through here before they reach the page.
export function clean(d){
  if(!d||typeof d!='object')return emptyDoc();
  const s=d.set||{},o=emptyDoc(Object.hasOwn(CURS,s.cur)?s.cur:'EUR',int(s.pay,1,28)||1);
  o.set.rem=!!s.rem;o.set.early=EARLY[s.early]?+s.early:1;
  if(s.bal&&/^\d{4}-\d\d-\d\d$/.test(s.bal.at))o.set.bal={a:money(s.bal.a),at:s.bal.at,...(Number.isFinite(s.bal.o)?{o:money(s.bal.o)}:{})};
  if(s.sav&&KEY.test(s.sav.k)){const v=s.sav,mv=v.mv;o.set.sav={k:v.k,...(v.away===true?{away:true}:{}),...(int(v.d,1,31)?{d:int(v.d,1,31)}:{}),...(money(v.out)?{out:money(v.out)}:{}),...(KEY.test(v.done)?{done:v.done}:{}),...(mv&&/^\d{4}-\d\d-\d\d$/.test(mv.at)&&KEY.test(mv.k)?{mv:{at:mv.at,a:amount(mv.a),k:mv.k,out:amount(mv.out)}}:{})}}
  for(const k of Object.keys(d.months||{}).filter(k=>KEY.test(k)).sort()){
    const m=o.months[k]=emptyMonth(),src=d.months[k]||{},ids=new Set;
    for(const g of GROUPS)for(const r of Array.isArray(src[g])?src[g]:[]){
      if(!r||typeof r!='object')continue;
      const id=ID.test(r.id)&&!ids.has(r.id)?r.id:uid();ids.add(id);
      const x={id,n:String(r.n??'').slice(0,80),a:amount(r.a),f:Object.hasOwn(PER,r.f)?r.f:'monthly'};
      if(r.own===true)x.own=true;
      if(PICK.has(r.i))x.i=r.i;
      if(g!='in')x.p=int(r.p,1,3)||(g=='spend'?3:2);
      if(int(r.d,1,31))x.d=int(r.d,1,31);
      if(int(r.m,1,12))x.m=int(r.m,1,12);
      if(g=='save'&&Number.isFinite(r.was))x.was=amount(r.was);
      if(g=='spend'&&amount(r.l))x.l=amount(r.l);
      if(g=='spend'&&Array.isArray(r.log)){const l=r.log.filter(e=>e&&typeof e=='object'&&ID.test(e.id)&&/^\d{4}-\d\d-\d\d$/.test(e.d)&&Number.isFinite(e.a)&&e.a&&Math.abs(e.a)<=1e12).slice(-300).map(e=>({id:e.id,d:e.d,a:cents(e.a),...(e.n?{n:String(e.n).slice(0,80)}:{})}));if(l.length)x.log=l}
      if((g=='bills'||g=='spend')&&typeof r.by=='string'&&r.by)x.by=r.by.slice(0,24);
      if(g=='bills')for(const b of['paid','chg','est','sub','auto','held'])if(typeof r[b]=='boolean'&&(r[b]||b=='sub'))x[b]=r[b];
      m[g].push(x);
    }
    if(src.closed&&typeof src.closed=='object')m.closed={to:String(src.closed.to).slice(0,24),a:Number(src.closed.a)||0};
  }
  for(const id of Object.keys(d.goals||{}).filter(k=>ID.test(k)).sort()){
    const g=d.goals[id]||{};
    o.goals[id]={kind:Object.hasOwn(KINDS,g.kind)?g.kind:'save',target:amount(g.target),start:amount(g.start),at:KEY.test(g.at)?g.at:'',rate:Math.min(amount(g.rate),200),extra:amount(g.extra)};
  }
  // the parts most budgets don't have stay out of the file until they are used
  const day=/^\d{4}-\d\d-\d\d$/,some=(k,v)=>{if(Object.keys(v).length)o[k]=v},pairs=(x,ok,max)=>Object.fromEntries(Object.entries(x&&typeof x=='object'?x:{}).filter(ok).sort((a,b)=>a.join()<b.join()?-1:1).slice(-max));
  const wid=new Set;
  some('wish',(Array.isArray(d.wish)?d.wish:[]).filter(w=>w&&typeof w=='object').slice(0,100).map(w=>{const id=ID.test(w.id)&&!wid.has(w.id)?w.id:uid();wid.add(id);return {id,n:String(w.n??'').slice(0,80),a:amount(w.a)}}));
  some('free',pairs(d.free,([k,v])=>day.test(k)&&v===1,800));
  some('seen',pairs(d.seen,([k,v])=>/^[a-z0-9]{1,16}$/.test(k)&&SEEN.test(v),3000));
  some('shops',pairs(d.shops,([k,v])=>/^[a-z ]{3,40}$/.test(k)&&TO.test(v),1000));
  some('firms',pairs(d.firms,([k,v])=>FIRM.test(k)&&typeof v=='string'&&v.trim()&&v.length<=80,500));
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
    const {paid,est,log,held,was,...x}=r;if(was!=null)x.a=was;
    if(g=='spend')x.a=0;
    if(r.chg){const l=past.slice(-3).map(p=>doc.months[p].bills.find(y=>y.id==r.id)?.a).filter(Boolean);x.est=true;if(l.length)x.a=cents(l.reduce((a,b)=>a+b)/l.length)}
    return x;
  });
  return m;
}
export const monthAt=(doc,k)=>doc.months[k]||copyMonth(doc,k);

/* ---- "I just spent": single payments, kept in the row they belong to ---- */
export const logged=r=>cents((r.log||[]).reduce((t,e)=>t+e.a,0));
const addLog=(r,e)=>{r.log=[...(r.log||[]),e].slice(-300)};
// to: the id of a spending row, or 'new'. Returns the row it went into.
export function spent(doc,{to,a,d,n}){
  const k=keyOf(doc,d),m=doc.months[k]??=copyMonth(doc,k);
  let r=to=='new'?null:m.spend.find(r=>r.id==to);
  if(!r&&to!='new'){const old=Object.values(doc.months).flatMap(x=>x.spend).find(r=>r.id==to);if(old){const {log,...y}=old;m.spend.push(r={...y,a:0})}}
  if(!r)m.spend.push(r={id:uid(),n:n||'',a:0,f:'once',p:3});
  r.a=cents(r.a+a);addLog(r,{id:uid(),d,a:cents(a),...(n?{n}:{})});return r;
}
export function unspend(r,id){const e=r.log?.find(e=>e.id==id);if(!e)return;r.a=Math.max(0,cents(r.a-e.a));r.log=r.log.filter(x=>x!=e);if(!r.log.length)delete r.log}
// change one payment: how much, what, when, or where it belongs. It keeps its id
export function respend(doc,k,from,id,{to,a,d,n}){
  const r=doc.months[k]?.spend.find(r=>r.id==from),e=r?.log?.find(e=>e.id==id);if(!e)return;
  const back=e.a<0?-1:1;unspend(r,id);const x=spent(doc,{to,a:back*a,d,n});x.log.at(-1).id=id;return x;
}
// spending too fast: at this pace the limit is gone before payday
export function fast(doc,k,r){
  if(k!=curKey(doc)||!r.l||r.a>r.l)return false;const n=dim(doc,k),day=tod(doc,k)+1;
  return n-day>=2&&r.a>=r.l/2&&r.a/day*n>r.l*1.05;
}
// one row over time: what it cost in each of the last n months, null where it was not there yet
export const past=(doc,g,id,k,n=12)=>Array.from({length:n},(_,i)=>{const x=shift(k,i-n+1),r=doc.months[x]?.[g].find(r=>r.id==id);return {k:x,a:r?cents(per(r)):null}});

/* ---- money in the account: what was typed, minus what went out since then, plus the pay that came ---- */
// payments dated before the balance was typed are in it already
const gone=(m,at)=>m?cents([...m.bills.filter(r=>r.paid&&!r.id.startsWith('left-')),...m.spend].reduce((t,r)=>t+(r.f=='weekly'?per(r):r.a)-logged({log:r.log?.filter(e=>e.d<at)}),0)):0;
const goneSince=(doc,k,at)=>cents(Object.keys(doc.months).filter(x=>x>=k&&x<=curKey(doc)).reduce((t,x)=>t+gone(doc.months[x],at),0));
// o: what had gone out already when the balance was typed. An older balance without it just stays as typed.
export const setBal=(doc,a)=>{const at=dayBack(0);doc.set.bal={a:cents(a),at,o:goneSince(doc,keyOf(doc,at),at)}};
export function inAccount(doc){
  const b=doc.set.bal;if(!b)return null;if(b.o==null)return b.a;
  const k=keyOf(doc,b.at),today=dayBack(0);let come=0;
  for(const x of Object.keys(doc.months).filter(x=>x>=k&&x<=curKey(doc)))for(const r of doc.months[x].in){const o=r.id.startsWith('left-')?null:inDay(doc,x,r);if(o==null)continue;const d=dayAt(doc,x,o);if(d>b.at&&d<=today)come+=r.a}
  come+=weeks(doc,daysSince(b.at));
  for(const x of Object.keys(doc.months).filter(x=>x>=k&&x<=curKey(doc)))for(const r of loans(doc,doc.months[x])){const d=loanDay(doc,x,r);if(d>b.at&&d<=today)come-=per(r)}
  if(doc.set.sav?.away)for(const x of Object.keys(doc.months).filter(x=>x>=k&&x<=curKey(doc))){const d=moveDay(doc,x);if(x!=doc.set.sav.done&&d>b.at&&d<=today)come-=puts(doc,doc.months[x])}
  return cents(b.a-goneSince(doc,k,b.at)+b.o+come);
}
/* ---- loan payments: they leave the account on their day (payday when none is typed), without a tick ---- */
const loans=(doc,m)=>m?m.save.filter(r=>isLoan(doc,r)):[],loanDay=(doc,k,r)=>dayAt(doc,k,ord(doc,k,r.d||doc.set.pay));
export const loansDue=(doc,m=monthAt(doc,curKey(doc)))=>loans(doc,m).filter(r=>r.a&&loanDay(doc,curKey(doc),r)>dayBack(0));
const owing=(doc,m)=>cents(loansDue(doc,m).reduce((t,r)=>t+per(r),0));
/* ---- savings: every month an amount is put aside. It stays in the account and is kept out of what can be spent (set.sav.k: since
   which month), or with set.sav.away it goes to another account on its day ---- */
const puts=(doc,m)=>m?sum(m,'save',r=>!isLoan(doc,r)):0;
export const moveDay=(doc,k)=>dayAt(doc,k,ord(doc,k,doc.set.sav?.d||doc.set.pay));
// savings that are in the account now and must not be spent
export function kept(doc,m=monthAt(doc,curKey(doc))){
  const k=curKey(doc),s=doc.set.sav||{k};
  if(s.away)return s.done!=k&&moveDay(doc,k)>dayBack(0)?puts(doc,m):0;
  return Math.max(0,cents(Object.keys(doc.months).filter(x=>x>=s.k&&x<k).reduce((t,x)=>t+puts(doc,doc.months[x]),k>=s.k?puts(doc,m):0)-(s.out||0)));
}
// v each month, or with once only this month. The row has the same id everywhere, so two devices never make two
export function putAside(doc,v,once){
  const k=curKey(doc),m=doc.months[k]??=copyMonth(doc,k);let r=m.save.find(r=>r.id=='sav');doc.set.sav??={k};
  if(!r)m.save.unshift(r={id:'sav',n:'Savings',a:0,f:'monthly',p:2});r.f='monthly';
  if(once)r.was??=r.a;else if(r.was!=null)r.was=v;
  if(once||r.was==null)r.a=v;if(r.was==r.a)delete r.was;
}
export function setAway(doc,on){
  const k=curKey(doc),s=doc.set.sav??={k},b=doc.set.bal,pot=kept(doc),today=dayBack(0);if(!!s.away==!!on)return;
  if(on){ // what was put aside until now goes there today
    s.away=true;const a=Math.max(0,cents(pot-kept(doc)));s.mv={at:today,a,k:s.k,out:s.out||0};delete s.out;if(b){delete s.away;const now=inAccount(doc);s.away=true;setBal(doc,now-a)}
  }else{
    const now=inAccount(doc),gone=!pot,mv=s.mv;delete s.away;delete s.mv;delete s.done;
    if(mv?.at==today){s.k=mv.k;if(mv.out)s.out=mv.out;if(b)setBal(doc,now+mv.a)}else s.k=gone?shift(k,1):k;
  }
}
// another day to send it. What went out this month already doesn't go again
export function setDay(doc,d){
  const k=curKey(doc),s=doc.set.sav??={k},put=()=>{if(d)s.d=d;else delete s.d};
  if(s.away&&s.mv?.at==dayBack(0)){setAway(doc,false);put();setAway(doc,true);return}
  const was=s.away&&!kept(doc),now=inAccount(doc);put();
  if(was&&kept(doc)){s.done=k;if(doc.set.bal)setBal(doc,now)}
}
// what was left of a month goes into savings: out of the account, or kept in it
export function putIn(doc,id,x){
  const s=doc.set.sav??={k:curKey(doc)},g=goal(doc,id);doc.goals[id]={...g,start:cents(g.start+x)};
  if(!s.away)s.out=cents((s.out||0)-x);else if(doc.set.bal)doc.set.bal.a=cents(doc.set.bal.a-x);
}
// the month in short: the row that went up most, the one that went down most, and the biggest single payment
export function recap(doc,k){
  const m=doc.months[k],p=doc.months[shift(k,-1)],out=m=>m?cents(sum(m,'bills')+sum(m,'spend')):null,ch=p?[...new Map([...p.spend,...m.spend].map(r=>[r.id,r])).values()].map(r=>({r,by:cents((m.spend.find(x=>x.id==r.id)?.a||0)-(p.spend.find(x=>x.id==r.id)?.a||0))})):[];
  const best=f=>ch.filter(x=>f*x.by>=1).sort((a,b)=>f*(b.by-a.by))[0]||null,top=m.spend.flatMap(r=>(r.log||[]).map(e=>({r,e}))).sort((a,b)=>b.e.a-a.e.a)[0]||null;
  return {out:out(m),was:out(p),in:puts(doc,m),up:best(1),down:best(-1),top};
}
// money taken out of savings can be spent again
export function takeOut(doc,id,x){
  const k=curKey(doc),m=doc.months[k]??=copyMonth(doc,k),has=saved(doc,id),s=doc.set.sav??={k};x=cents(Math.min(x,has));if(!(x>0))return 0;
  if(s.away){if(doc.set.bal)doc.set.bal.a=cents(doc.set.bal.a+x)}else s.out=cents((s.out||0)+Math.min(x,kept(doc)));
  doc.goals[id]={...goal(doc,id),start:cents(has-x),at:k};m.in.push({id:'left-sav-'+uid().slice(0,12),n:'From savings',a:x,f:'once'});return x;
}
// the day some pay comes. Without a day it counts from payday on; weekly pay is counted in weeks since the balance was typed
const inDay=(doc,k,r)=>r.d||r.f=='weekly'||r.f=='yearly'?due(doc,k,r):0;
const weeks=(doc,days)=>monthAt(doc,curKey(doc)).in.reduce((t,r)=>r.f=='weekly'?t+r.a*Math.max(0,Math.floor(days/7)):t,0);
// what still comes before payday, and the bills nobody ticked yet, with a day or without
export function toCome(doc,k,m){
  const t=tod(doc,k),b=doc.set.bal,n=b?daysSince(b.at):0;
  return cents(m.in.reduce((s,r)=>{const o=r.id.startsWith('left-')?null:due(doc,k,r);return o!=null&&o>t?s+r.a:s},0)+(b?weeks(doc,n+daysLeft(doc,k)-1)-weeks(doc,n):0));
}
export const unpaid=(doc,k,m)=>cents(m.bills.reduce((s,r)=>s+(r.paid?0:cash(doc,k,r)),0));
// in the first month, what is typed by hand on the day of the balance happened before it: the balance has it already
export function already(doc,was){const b=doc.set.bal;if(was!=null&&b?.o!=null&&b.at==dayBack(0)&&Object.keys(doc.months).length==1)b.o=cents(b.o+was-inAccount(doc))}
// what can really be spent: never more than the account holds after the bills still to come. Income with a day ahead counts too
export function canSpend(doc,k,m=doc.months[k]){
  const l=left(m);if(l<0||k!=curKey(doc)||!doc.set.bal||doc.set.bal.o==null&&keyOf(doc,doc.set.bal.at)!=k)return l;
  const has=cents(inAccount(doc)+toCome(doc,k,m)-unpaid(doc,k,m)-owing(doc,m));
  // the bills come first: savings can bring it down to 0, never below
  return Math.min(l,has<0?has:Math.max(0,cents(has-kept(doc,m))));
}
// money that went (or came) without being typed in. The typed balance has it already, so it is set again after
export function found(doc,{bill,to,a,n,more,note=''},bal){
  const m=doc.months[curKey(doc)];
  if(bill)m.bills.find(r=>r.id==bill).paid=true;
  else if(more)m.in.push({id:uid(),n,a:cents(a),f:'once'});
  else{const r=spent(doc,{to,a,d:dayBack(0),n:note});if(to=='new')r.n=n}
  setBal(doc,bal);
}
// payments from the bank that are older than the typed balance are in it already
export function addBankTo(doc,list){
  const b=doc.set.bal;if(b?.o==null)return addBank(doc,list);
  const k=keyOf(doc,b.at),was=goneSince(doc,k,b.at),n=addBank(doc,list.filter(p=>p.d<=b.at));
  b.o=cents(b.o+goneSince(doc,k,b.at)-was);return n+addBank(doc,list.filter(p=>p.d>b.at));
}
// names typed with payments before, and the row each one went into last time. Nothing typed yet: the ones used more than once
export function names(doc,q='',n=4){
  const rows=monthAt(doc,curKey(doc)).spend,s=plain(q).trim(),o=new Map;
  for(const m of Object.values(doc.months))for(const r of m.spend)for(const e of r.log||[]){const t=plain(e.n||'').trim();if(!t||e.a<0)continue;const x=o.get(t)||{t,c:0,d:''};x.c++;if(e.d>=x.d)Object.assign(x,{n:e.n,d:e.d,id:r.id});o.set(t,x)}
  return [...o.values()].filter(x=>rows.some(r=>r.id==x.id)&&(s?(' '+x.t).includes(' '+s):x.c>1)).sort((a,b)=>b.t.startsWith(s)-a.t.startsWith(s)||b.c-a.c||(a.d<b.d?1:-1)).slice(0,n);
}
// paid at the same price at least twice in the last 60 days: one tap adds it again
export function often(doc,n=4){
  const rows=monthAt(doc,curKey(doc)).spend,from=dayBack(60),o=new Map;
  for(const m of Object.values(doc.months))for(const r of m.spend)for(const e of r.log||[]){const t=plain(e.n||'').trim();if(!t||!(e.a>0)||e.d<from)continue;const k=e.a+'|'+t,x=o.get(k)||{k,a:e.a,c:0,d:''};x.c++;if(e.d>=x.d)Object.assign(x,{n:e.n,d:e.d,id:r.id});o.set(k,x)}
  return [...o.values()].filter(x=>x.c>1&&rows.some(r=>r.id==x.id)).sort((a,b)=>b.c-a.c||(a.d<b.d?1:-1)).slice(0,n);
}
export const known=(doc,q)=>{const s=plain(q||'').trim();return s?names(doc,s,1e4).find(x=>x.t==s):undefined};
// a name from a receipt that somebody typed over: next time the same company gets that name. read: what the receipt itself said
export function learn(doc,firm,read,n){if(!firm||!n)return;if(n!=read)(doc.firms??={})[firm]=n;else if(doc.firms)delete doc.firms[firm]}
// what a list of payments comes to: this year, and in all
export const total=l=>{const y=dayBack(0).slice(0,4),now=l.filter(e=>e.d.startsWith(y)),add=l=>cents(l.reduce((t,e)=>t+e.a,0));return {a:add(now),n:now.length,all:add(l),c:l.length}};
export const daysSince=d=>Math.round((new Date(dayBack(0)+'T12:00')-new Date(d.slice(0,10)+'T12:00'))/864e5);
// bills that pay themselves get their tick on their day. held: somebody took the tick away, so leave it
export function autoPay(doc){
  const now=curKey(doc),out=[];
  for(const k of [shift(now,-1),now])for(const r of doc.months[k]?.bills||[]){
    const o=r.auto&&!r.paid&&!r.held&&r.a?due(doc,k,r):null;if(o==null||o>tod(doc,k))continue;
    // paid before the balance was typed: the balance has it already
    const b=doc.set.bal,old=b?.o!=null&&dayAt(doc,k,o)<b.at,s=old&&keyOf(doc,b.at),was=old?goneSince(doc,s,b.at):0;
    r.paid=true;if(old)b.o=cents(b.o+goneSince(doc,s,b.at)-was);out.push(r);
  }
  return out;
}
// the newest single payments, like on a bank statement
export const latest=(doc,n=4)=>Object.values(doc.months).flatMap(m=>m.spend.flatMap(r=>(r.log||[]).map((e,i)=>({...e,r,i})))).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.i-a.i).slice(0,n);

// rows nobody filled in: no name, no amount and nothing else, in no month. not: the row being typed in right now
export function blanks(doc,k,not){
  const none=r=>!r.n.trim()&&!r.a&&!r.was&&!r.l&&!r.i&&!r.log&&!r.paid,g=id=>goal(doc,id);
  return GROUPS.flatMap(s=>(doc.months[k]?.[s]||[]).filter(r=>r.id!=not&&none(r)&&!g(r.id).target&&!g(r.id).start&&Object.values(doc.months).every(m=>m[s].every(x=>x.id!=r.id||none(x)))).map(r=>r.id));
}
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
export function cash(doc,k,r){return r.f=='yearly'?(r.m?(due(doc,k,{...r,d:r.d||doc.set.pay})!=null?r.a:0):per(r)):per(r)}
export function ahead(doc,n=12){
  const cur=curKey(doc),out=[];let b=inAccount(doc)||0;
  for(let i=0;i<n;i++){
    const k=shift(cur,i),m=monthAt(doc,k);let into=0,outof=0;
    if(!i){ // only what is still to come this month
      into=toCome(doc,k,m);
      outof=m.bills.reduce((s,r)=>s+(r.paid?0:cash(doc,k,r)),0)+m.spend.reduce((s,r)=>s+Math.max(0,(r.l||0)-r.a),0)+kept(doc,m)+owing(doc,m);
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
    // both sides may have added payments: the total is the part typed by hand and every payment
    if(o.log){const hand=x=>x&&cents(x.a-logged(x));o.a=Math.max(0,cents(merge(hand(base),hand(mine),hand(theirs))+logged(o)))}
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
export function table(text,by){
  text=text.replace(/^﻿/,'');
  const first=text.split(/\r?\n/)[0],sep=by||['\t',';',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0],rows=[];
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

/* ---- what a name is about: picks the row's icon, and the row a bank payment belongs to ---- */
// the icons a row can have when you pick one yourself; without a pick, cat() goes by the name
export const ICONS={
  'At home':['home','bolt','drop','flame','wifi','phone','tv','laptop','sofa','bed','key','wrench','plant'],
  'Food and drinks':['cart','fork','cup','beer','pizza','apple','cake'],
  'Getting around':['car','fuel','bus','train','bike','plane','trip'],
  'Free time':['game','music','headset','film','book','palette','ball','tent','dice','star','gift'],
  'You and family':['heart','pill','tooth','scissors','glasses','gym','shirt','kid','baby','school','people','paw','cat'],
  'Money and the rest':['work','coins','card','bank','shield','umb','bills','subs','box','scan','cloud','globe','tag'],
};
const PICK=new Set(Object.values(ICONS).flat());
export const plain=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ł/g,'l');
const w=s=>new RegExp('\\b('+s+')\\b');
const CATS=[
  ['fork',w('eating out|restaurants?|restauracia|restaurace|restauracja|cafe|coffee|kaviaren|mcdonald\\w*|kfc|burger|pizza|pizzeria|bistro|starbucks|costa|subway|wolt|foodora|bolt food|uber eats|deliveroo|just eat|takeaway|fast food|lunch|dinner|obed\\w*|pub|bar|bufet|jedalen|jidelna|stolowka|hospoda|krcma|kav[aua]|kafe|kaw[ay]|caj|ranajky|snidane|sniadanie|vecera|vecere|kolacja|obiad\\w*|kebab|piv[ao]|piw[ao]|zmrzlina|lody|cukraren|cukrarna|cukiernia|pyszne|glovo|damejidlo|dame jidlo')],
  ['umb',w('rainy|emergency|savings?|uspory|rezerva')],['gift',w('gifts?|presents?|darcek|darek|prezent|christmas')],
  ['bank',w('loans?|credit|debt|uver|pozicka|pujcka|kredyt|lease|leasing')],['shield',w('insurance|poisten\\w*|poistovna|pojist\\w*|ubezpiecz\\w*|allianz|generali|uniqa|kooperativa|axa|pzu')],
  ['home',w('rent|mortgage|housing|flat|apartment|najom|najem|hypoteka|czynsz|hipoteka|sprava domu|council tax')],['bolt',w('electric\\w*|energy|energie|power|heating|gas|water|elektrin\\w*|plyn|prad|voda|kurenie|zse|sse|vse|spp|eon|enea|energa|ogrzewanie|innogy|cez|tauron|pge|british gas|octopus')],
  ['wifi',w('internet|wifi|broadband|upc')],['phone',w('phone|mobile|mobil|telefon|telekom|orange|o2|vodafone|t-mobile|4ka|play|ee|rogers|bell|telus')],['music',w('spotify|music|deezer|tidal|audible')],
  ['tv',w('netflix|disney\\+?|hbo|(?<!dr\\.? ?)max|tv|youtube|prime video|apple tv|streaming')],['trip',w('trip|holidays?|vacation|travel|hotel|booking|airbnb|dovolenka|dovolena|wakacje|ryanair|wizz air|easyjet')],
  ['game',w('fun|cinema|kino|games?|steam|playstation|xbox|nintendo|hobby|hobbies|party|zabava|rozrywka|kina|divadlo|teatr|koncert')],['gym',w('gym|fitness|sports?|multisport')],
  ['car',w('car|auto|parking|parkovanie|fuel|petrol|diesel|benzin|shell|omv|slovnaft|lotos|circle k|nafta|benzyna|paliwo|tankovan\\w*|tankowanie|parkovani|dialnicn\\w*|dalnicni\\w*|orlen|benzina|esso|bp|mol')],['bus',w('bus|train|transport|tram|metro|taxi|uber|bolt|mhd|zssk|dpb|dpmb|pid|litacka|mpk|jakdojade|liftago|hopin|autobus\\w*|vlak\\w*|pociag\\w*|elektricka|tramvaj\\w*|tramwaj|jizdenk\\w*|listok|listky|bilet\\w*|cestovanie|doprava|flixbus|regiojet|pkp|tfl|trainline|ztm|dpp|ceske drahy')],
  ['cart',w('food|grocer\\w*|supermarket|potraviny|jedlo|jidlo|jedzenie|zakupy|lidl|tesco|kaufland|billa|albert|penny|aldi|coop|jednota|fresh|terno|sainsbury\\w*|asda|cba|milk ?agro|yeme|delia|globus|makro|tamda|hruska|dino|stokrotka|lewiatan|polomarket|leclerc|intermarche|delikatesy|sklep|obchod|nakup|pekaren|pekarna|piekarnia|chlieb|chleb\\w*|pecivo|maso|mieso|ovocie|ovoce|owoce|zelenina|warzywa|mlieko|mleko|morrisons|waitrose|biedronka|zabka|carrefour|auchan|rohlik|kosik|walmart|loblaws|sobeys|costco|metro inc|spar|rewe|edeka')],
  ['shirt',w('clothes|clothing|shoes|oblecenie|obleceni|ubrania|zara|h&m|zalando|c&a|about you|decathlon|deichmann|sportisimo|pepco|reserved|sinsay|ccc|topanky|boty|buty|spodnie|primark')],['heart',w('health|pharmacy|doctor|dentist|medicine|lekar\\w*|lieky|leky|leki|doktor\\w*|apteka|zubar|dentysta|dr\\.? ?max|pilulka|teta|hebe|super-?pharm|drogerie|benu|boots|rossmann|dm|drogeria')],
  ['paw',w('pets?|dogs?|cats?|vet|pes|psa|macka|kocka|kot|granule|krmivo|veterinar\\w*|weterynarz')],['kid',w('kids?|child\\w*|school|baby|nursery|toys?|skola|skolka|deti|dzieci|dziecko|zlobek|przedszkole|plienky|pleny|pieluchy|hrack[ay]|zabawki')],['work',w('salary|wages?|pay|paycheck|payroll|work|job|bonus|vyplata|wyplata|mzda|plat|wynagrodzenie|pensja|pension')],
];
export const cat=n=>{const s=plain(n);return CATS.find(c=>c[1].test(s))?.[0]||''};

/* ---- a file from the bank: finds the date, the text and the amount, whatever the columns are called ---- */
const dated=l=>{ // 27.12.2026, 2026-12-27 or 12/27/2026: a second number over 12 can only be a day
  const re=/^\s*(\d{1,2})[-./]\s?(\d{1,2})[-./]\s?(\d{4}|\d{2})(?!\d)/,us=l.some(s=>+re.exec(s)?.[2]>12),p=x=>String(x).padStart(2,'0');
  return s=>{let y,m,d,x=/^\s*(\d{4})[-./]?(\d{2})[-./]?(\d{2})(?!\d)/.exec(s);if(x)[,y,m,d]=x;else if(x=re.exec(s))[y,m,d]=us?[x[3],x[1],x[2]]:[x[3],x[2],x[1]];else return '';
    if(y.length==2)y='20'+y;return m>=1&&m<=12&&d>=1&&d<=31?`${y}-${p(+m)}-${p(+d)}`:''}};
const signed=s=>parse(s)*(/^\s*\(|[-−–]\s?\D{0,4}\d|\d\s?[-−]\s*$/.test(s)?-1:1);
const hash=s=>{let h=2166136261,g=5381;for(const c of s){h=Math.imul(h^c.codePointAt(),16777619);g=Math.imul(g,33)^c.codePointAt()}return (h>>>0).toString(36)+(g>>>0).toString(36)};
function payments(rows){
  const H={date:/\bdat(e|um|a)\b|buchungstag/,amount:/amount|suma|castka|kwota|betrag|objem|ciastka|^value$/,out:/debit|paid out|money out|withdraw|vydaj|obciaz/,into:/credit|paid in|money in|deposit|prijem|uznan/,not:/balance|zostatok|zustatek|saldo|currency|mena|waluta/},
    N=[/merchant|payee|recipient|counterparty|obchodnik|protistran|prijemca|prijemce|partner|odbiorca|nadawca|empfanger|^name$|nazov|nazev/,/descr|popis|opis|tytul|details|memo|narrative|text|poznamka|sprava|zprava|verwendung|transaction$/];
  const hi=rows.slice(0,40).findIndex(r=>{const c=r.map(plain);return c.some(x=>H.date.test(x))&&c.some(x=>H.amount.test(x)||H.out.test(x))}),h=hi<0?[]:rows[hi].map(x=>plain(x).trim()),body=rows.slice(hi+1),w=Math.max(0,...body.slice(0,50).map(r=>r.length));
  const col=i=>body.map(r=>(r[i]??'').trim()),all=[...Array(w).keys()],pick=(re,not)=>all.find(i=>h[i]!=null&&re.test(h[i])&&!(not&&not.test(h[i])));
  const share=(i,ok)=>{const v=col(i).filter(Boolean);return v.length?v.filter(ok).length/v.length:0};
  const isDate=i=>share(i,s=>dated([s])(s))>.7,di=all.find(i=>H.date.test(h[i]||'')&&isDate(i))??all.find(isDate);if(di==null)return [];
  const money=s=>/\d/.test(s)&&/^[-−–+(]?\s*[^\d\s-]{0,3}\s?[-−–+]?[\d\s.,\u00a0]+\)?\s?[^\d\s]{0,3}[-−]?$/.test(s);
  let ai=pick(H.amount,H.not),oi=pick(H.out,H.not),ii=pick(H.into,H.not);
  if(ai!=null&&share(ai,money)<.6)ai=undefined;
  if(ai==null&&(oi==null||ii==null||oi==ii))ai=all.find(i=>i!=di&&!isDate(i)&&!H.not.test(h[i]||'')&&share(i,s=>money(s)&&/[.,]\d\d\D*$/.test(s))>.7);
  const sideways=ai==null?-1:all.findIndex(i=>i!=ai&&share(i,s=>/^(debet|debit|dbit|dt|d|kredit|credit|crdt|ct|c)$/i.test(s))==1);
  if(ai==null&&(oi==null||ii==null))return [];
  const names=N.flatMap(re=>all.filter(i=>re.test(h[i]||''))),long=all.filter(i=>i!=di&&i!=ai&&share(i,s=>/[a-z]{3}/i.test(s))>.5).sort((a,b)=>col(b).join('').length-col(a).join('').length);
  const when=dated(col(di)),out=[],same={};
  for(const r of body){
    const d=when(r[di]??''),n=((names.length?names:long).map(i=>(r[i]??'').trim()).find(x=>/\p{L}{2}/u.test(x))||long.map(i=>(r[i]??'').trim()).find(Boolean)||'').replace(/\s+/g,' ').slice(0,80);
    let a=ai!=null?signed(r[ai]??''):parse(r[ii]??'')-parse(r[oi]??'');
    if(sideways>=0)a=Math.abs(a)*(/^d/i.test((r[sideways]??'').trim())?-1:1);
    if(!d||!a)continue;
    const s=`${d}|${a}|${n}`;same[s]=(same[s]||0)+1;out.push({id:hash(s+'|'+same[s]).slice(0,16),d,n,a});
  }
  return out;
}
export const bank=text=>[';','\t',',','|'].map(s=>payments(table(text,s))).reduce((a,b)=>b.length>a.length?b:a);
export const keyOf=(doc,d)=>key(+d.slice(0,4),+d.slice(5,7)-1-(+d.slice(8)<doc.set.pay?1:0));
// "Card payment LIDL 0123 Bratislava" and "LIDL 0456 Bratislava" are the same shop
export const shop=n=>plain(n).replace(/[^a-z]+/g,' ').split(' ').filter(x=>x.length>2&&!/^(card|payment|platba|kartou|nakup|purchase|pos|visa|mastercard|debit|transaction|transakcia|transakce|karta|karty|platnosc|zakup|przelew|prevod|transfer|direct|the|www|com|ltd|sro|spol)$/.test(x)).slice(0,2).join(' ').slice(0,40);
// without a row of its own, a lunch is food and fuel is transport
const NEAR={fork:'cart',car:'bus'};
export function place(doc,p){
  const m=monthAt(doc,keyOf(doc,p.d)),to=doc.shops?.[shop(p.n)],[g0,i0]=(to||'').split(':');
  if(to&&m[g0].some(r=>r.id==i0))return to;
  const t=' '+plain(p.n)+' ',c=cat(p.n),l=p.a>0?['in']:['bills','save','spend'];
  for(const ok of [r=>plain(r.n).trim().length>2&&t.includes(plain(r.n).trim()),r=>c&&cat(r.n)==c&&!(l[0]=='bills'&&m.bills.includes(r)&&['cart','fork'].includes(c)),(r,g)=>g=='spend'&&NEAR[c]&&cat(r.n)==NEAR[c],r=>p.a>0&&Math.abs(r.a-p.a)<=p.a*.02])
    for(const g of l){const r=m[g].find(r=>ok(r,g));if(r)return g+':'+r.id}
  return '';
}
// shops that sell everything: up to three rows it could be
const MIX=[[w('alza|datart|czc|nay|media ?expert|media ?markt|euro rtv|x-?kom|electro ?world'),['game','kid']],[w('allegro|amazon|aliexpress|temu|ebay|mall|olx|vinted|bazos|shein'),['shirt','game','kid']],[w('martinus|panta rhei|empik|knihy dobrovsky|luxor'),['game','kid','gift']],[w('ikea|jysk|obi|hornbach|baumax|castorama|leroy merlin|action|tedi|flying tiger'),['home','kid','game']],[w('notino|douglas'),['heart','shirt','gift']]];
export function maybe(doc,n,d=dayBack(0)){const s=plain(n||''),l=MIX.find(x=>x[0].test(s))?.[1];if(!l)return [];const m=monthAt(doc,keyOf(doc,d)).spend;return l.map(c=>m.find(r=>cat(r.n)==c)).filter(Boolean)}
// one line like "lidl 24": what it was, how much, and the spending row it fits
// people write 1 250,50 with a space, so a space before three numbers belongs to the amount
export function quick(doc,text){
  text=text.trim();
  const l=[...text.matchAll(/(^|\s)[€$£]?((?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d[\d.,]*)(?:\s?\+\s?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d[\d.,]*))*)\s?(?:€|\$|£|eur|euro|usd|gbp|czk|kč|kc|pln|zł|zl|cad)?(?=\s|$)/gi)],end=l.at(-1);
  const m=end&&end.index+end[0].length==text.trimEnd().length?end:l[0],a=m?parse(m[2]):0;
  let n=(m?text.slice(0,m.index)+' '+text.slice(m.index+m[0].length):text).replace(/\s+/g,' ').trim();if(!n)return {a,n,to:''};
  const d=dayBack(0),k=known(doc,n),[g,id]=k?['spend',k.id]:place(doc,{n,d,a:-a}).split(':'),to=g=='spend'?id:'';
  // "food 24" is just the row itself, not something bought in it
  if(to&&plain(monthAt(doc,keyOf(doc,d)).spend.find(r=>r.id==to).n).trim()==plain(n))n='';
  return {a,n:n&&n[0].toUpperCase()+n.slice(1),to};
}
// banks shout: KVETY U ANNY becomes Kvety U Anny
const calm=n=>n==n.toUpperCase()?n.toLowerCase().replace(/(^|[\s.\-/])\p{L}/gu,x=>x.toUpperCase()):n;
// Spending adds up. A bill or a pay takes the real amount, and more payments of the same row in that month add to it.
export function addBank(doc,list){
  const seen=doc.seen??={},shops=doc.shops??={},made={};let n=0;
  for(const p of list){
    if(!p.to||seen[p.id])continue;
    const k=keyOf(doc,p.d),m=doc.months[k]??=copyMonth(doc,k),v=Math.abs(p.a),name=shop(p.n);let to=p.to;
    if(to=='new'){
      const g=p.a>0?'in':'spend',x=k+g+(name||p.n);
      const r=made[x]??=(r=>(m[g].push(r),r))({id:uid(),n:calm(p.n).slice(0,40)||'From the bank',a:0,f:'once',...(g=='in'?{d:+p.d.slice(8)}:{p:3})});
      r.a=cents(r.a+v);
    }else{
      const [g,id]=to.split(':');let r=m[g].find(r=>r.id==id);
      if(!r){const old=Object.values(doc.months).flatMap(x=>x[g]).find(r=>r.id==id);if(!old)continue;const {paid,est,...y}=old;m[g].push(r={...y,a:0})}
      const back=(g=='in')!=(p.a>0)?-1:1,more=g=='spend'||Object.values(seen).includes(k+'|'+to);
      if(g=='spend'&&back*v+(r.a||0)>=0)addLog(r,{id:p.id,d:p.d,a:back*v,n:calm(p.n)});
      if(r.f!='weekly'||g=='spend')r.a=Math.max(0,cents((more?r.a:0)+back*v));
      if(r.est)r.est=false;
      if(g=='bills')r.paid=true;
      if(name.length>2)shops[name]=to;
    }
    seen[p.id]=k+'|'+to;n++;
  }
  return n;
}

/* ---- small answers ---- */
// yearly bills: a twelfth each month, so the money is there when the bill comes
export function jar(doc){
  const cur=curKey(doc),l=monthAt(doc,cur).bills.filter(r=>r.f=='yearly'&&r.m&&r.a).map(r=>{
    let i=0;const x={...r,d:r.d||doc.set.pay};while(i<12&&(due(doc,shift(cur,i),x)==null||!i&&r.paid))i++;
    return {r,k:shift(cur,i),has:cents(r.a*(12-i)/12)}});
  return {l:l.sort((a,b)=>a.k<b.k?-1:1),has:cents(l.reduce((t,x)=>t+x.has,0)),a:cents(l.reduce((t,x)=>t+x.r.a/12,0))};
}
// what stays each month when nothing special happens
export const spare=doc=>{const k=curKey(doc),m=monthAt(doc,k);return cents(GROUPS.reduce((t,g)=>t+m[g].filter(r=>r.f!='once').reduce((s,r)=>s+(g=='spend'?usual(doc,k,r):per(r)),0)*(g=='in'?1:-1),0))};
// the wish list is bought from top to bottom: in how many months each thing is affordable
export function wishes(doc){let t=0;const s=spare(doc);return (doc.wish||[]).map(w=>{t+=w.a;return {w,n:w.a?s>0?Math.max(0,Math.ceil(t/s-1e-9)-1):null:undefined}})}
// how long the savings last without any pay
export function lasts(doc){
  const k=curKey(doc),m=monthAt(doc,k),money=cents(m.save.filter(r=>!isLoan(doc,r)).reduce((t,r)=>t+saved(doc,r.id),0)+(inAccount(doc)||0)),must=mustPay(doc,k);
  const all=cents(sum(m,'bills',r=>r.f!='once')+m.spend.filter(r=>r.f!='once').reduce((t,r)=>t+usual(doc,k,r),0)+sum(m,'save',r=>isLoan(doc,r)));
  return {money,all,must};
}
// a new price: the last time a bill cost something else, and the month the new price came
export function price(doc,k,r){
  if(r.chg||r.f=='once'||!r.a)return null;let since=k;
  for(const x of before(doc,k).reverse()){const o=doc.months[x].bills.find(y=>y.id==r.id);if(!o||o.f!=r.f||!o.a)return null;if(Math.abs(o.a-r.a)>.004)return {by:cents(r.a-o.a),was:o.a,since};since=x}
  return null;
}
// days without spending
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const dayBack=n=>{const d=clock.now();return ymd(new Date(d.getFullYear(),d.getMonth(),d.getDate()-n))};
export const dayAt=(doc,k,o)=>ymd(at(doc,k,o));
export function freeDays(doc,k){
  const f=doc.free||{},n=dim(doc,k);let c=0,row=0;for(let i=0;i<n;i++)if(f[dayAt(doc,k,i)])c++;
  let i=f[dayBack(0)]?0:1;while(f[dayBack(i)]){row++;i++}return {c,row};
}
// who pays back whom: rows someone paid for are shared equally; unticked bills don't count yet
export function settle(m,people){
  const l=[...m.bills.filter(r=>r.paid),...m.spend].filter(r=>people.includes(r.by)),paid=Object.fromEntries(people.map(p=>[p,0]));let all=0;
  for(const r of l){const v=r.f=='weekly'?per(r):r.a;paid[r.by]+=v;all+=v}
  const left=people.map(p=>({p,v:paid[p]-all/people.length})),out=[];
  while(left.length>1){const a=left.reduce((x,y)=>y.v<x.v?y:x),b=left.reduce((x,y)=>y.v>x.v?y:x),v=Math.min(-a.v,b.v);if(!(v>.004))break;out.push({from:a.p,to:b.p,a:cents(v)});a.v+=v;b.v-=v}
  return {paid,out};
}
// what is different between two versions of the budget, in words the page can show
export function changes(a,b){
  const out=[],name=r=>r.n||'No name';
  for(const k of Object.keys({...a.months,...b.months}).sort()){
    const x=a.months[k],y=b.months[k];if(!x||!y){if(y?GROUPS.some(g=>y[g].length):x)out.push({k,t:y?'new':'gone'});continue}
    for(const g of GROUPS){const o=new Map(x[g].map(r=>[r.id,r]));
      for(const r of y[g]){const q=o.get(r.id);o.delete(r.id);if(!q)out.push({k,t:'add',n:name(r),a:r.a});else if(q.a!=r.a)out.push({k,t:'amount',n:name(r),was:q.a,a:r.a});else if(!!q.paid!=!!r.paid)out.push({k,t:r.paid?'paid':'unpaid',n:name(r)});else if(!same(q,r))out.push({k,t:'edit',n:name(r)})}
      for(const r of o.values())out.push({k,t:'del',n:name(r),a:r.a})}
  }
  if(!same(a.goals,b.goals)||!same(a.set,b.set)||!same(a.wish,b.wish)||!same(a.free,b.free))out.push({t:'other'});
  return out;
}
// the same row in every month gets the icon; no icon: back to the one that fits the name
export function setIcon(doc,id,i){for(const m of Object.values(doc.months))for(const g of GROUPS)for(const r of m[g])if(r.id==id){if(i)r.i=i;else delete r.i}}
