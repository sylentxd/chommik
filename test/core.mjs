// node test/core.mjs
import assert from 'node:assert/strict';
import * as C from '../site/js/core.js';
C.clock.now=()=>new Date(2026,11,27,12);
const eq=assert.deepEqual;

// typed amounts
for(const [s,v] of [['1200',1200],['1,200.50',1200.5],['1.200,50',1200.5],['1.200',1200],['12,5',12.5],['€ 71.20',71.2],['0.5',.5],['abc',0],['-5',5],['1,200',1200]])eq(C.parse(s),v,s);

// months from payday
const doc=C.emptyDoc('EUR',15);
eq(C.curKey(doc),'2026-12');eq(C.range(doc,'2026-12'),'15 December to 14 January');eq(C.daysLeft(doc,'2026-12'),19);
eq(C.dateOf(doc,'2026-12',2),'2 Jan');eq(C.dateOf(doc,'2027-01',31),'31 Jan');eq(C.dateOf({...doc,set:{pay:28}},'2027-01',27),'27 Feb');
eq(C.dateOf(C.emptyDoc('EUR',1),'2027-02',31),'28 Feb');eq(C.dateOf({...doc,set:{pay:15}},'2027-02',31),'28 Feb');
eq(C.shift('2026-12',1),'2027-01');eq(C.shift('2026-01',-1),'2025-12');
{const d=C.emptyDoc('EUR',28);eq(C.curKey(d),'2026-11')}

// sums, new months
doc.months['2026-11']={in:[{id:'s',n:'Salary',a:2400,f:'monthly'},{id:'g',n:'Gift',a:50,f:'once'}],bills:[{id:'e',n:'Electricity',a:60,f:'monthly',d:5,p:1,chg:true,paid:true},{id:'c',n:'Car insurance',a:420,f:'yearly',d:28,m:12,p:1},{id:'w',n:'Cleaner',a:12,f:'weekly',p:3}],spend:[{id:'f',n:'Food',a:300,f:'monthly',l:380,p:1}],save:[{id:'t',n:'Trip',a:150,f:'monthly',p:3},{id:'l',n:'Loan',a:160,f:'monthly',p:1}]};
eq(C.left(doc.months['2026-11']),2450-60-35-52-300-310);
const m=C.copyMonth(doc,'2026-12');
eq(m.in.length,1);eq(m.spend[0].a,0);eq(m.spend[0].l,380);eq(m.bills[0].paid,undefined);eq(m.bills[0].est,true);eq(m.bills[0].id,'e');
doc.months['2026-12']=m;
eq(C.due(doc,'2026-12',m.bills[1]),13);eq(C.due(doc,'2026-11',m.bills[1]),null);eq(C.due(doc,'2026-12',m.bills[2]),null);

// goals and loans
doc.goals={t:{kind:'save',target:1000,start:100,at:'',rate:0,extra:0},l:{kind:'loan',target:0,start:1000,at:'2026-11',rate:12,extra:0}};
eq(C.saved(doc,'t'),400);eq(C.owed(doc,'l'),850);
eq(C.payoff(1000,0,100),{n:10,cost:0});eq(C.payoff(1000,12,10),null);eq(C.payoff(1000,12,500).n,3);
eq(C.mustPay(doc,'2026-12'),60+35+380+160);

// ahead: this month only what is still to come, the yearly bill once
doc.set.bal={a:1000,at:'2026-12-27'};
{const a=C.ahead(doc,13);eq(a[0].b,1000-60-420-52-380);eq(a[1].out,60+52+380+310);eq(a[12].out,60+52+380+310+420)}

// merging
const b={months:{x:{in:[{id:'1',a:1},{id:'2',a:2},{id:'3',a:3}]}},s:1};
const mine={months:{x:{in:[{id:'1',a:9},{id:'3',a:3},{id:'4',a:4}]}},s:1},theirs={months:{x:{in:[{id:'1',a:1},{id:'2',a:2},{id:'3',a:7},{id:'5',a:5}]}},s:2};
eq(C.merge(b,mine,theirs),{months:{x:{in:[{id:'1',a:9},{id:'3',a:7},{id:'4',a:4},{id:'5',a:5}]}},s:2});
eq(C.merge(null,{l:[{id:'1',a:1}]},{l:[{id:'1',a:1},{id:'2',a:2}]}),{l:[{id:'1',a:1},{id:'2',a:2}]});
// a row I deleted but they changed stays: losing an edit is worse than deleting twice
eq(C.merge({l:[{id:'1',a:1}]},{l:[]},{l:[{id:'1',a:5}]}),{l:[{id:'1',a:5}]});

// unsafe input
{const d=C.clean({set:{cur:'<b>',pay:99},months:{'2026-12':{in:[{id:'"><x',n:7,a:'-3',f:'constructor',d:'<'}],bills:[{id:'a',a:1e99,p:'x'},{id:'a'}]},bad:{}},goals:JSON.parse('{"__proto__":{"kind":"loan"},"ok":{"kind":"toString"}}')});
eq(d.set.cur,'EUR');eq(d.set.pay,1);eq(Object.keys(d.months),['2026-12']);const r=d.months['2026-12'].in[0];assert.match(r.id,/^[a-z0-9]+$/);eq([r.n,r.a,r.f,r.d],['7',0,'monthly',undefined]);assert.notEqual(d.months['2026-12'].bills[1].id,'a');eq(Object.keys(d.goals),['ok']);eq(d.goals.ok.kind,'save')}
{const c=C.clean(doc);eq(C.clean(c),c)}

// Excel files, both styles
for(const comma of [true,false]){const d=C.clean(doc);d.months['2026-12'].spend.push({id:'z',n:'=1+1; "x"',a:3.5,f:'monthly',p:3});const t=C.toCsv(d,comma),n=C.emptyDoc('EUR',15);
eq(C.fromCsv(t,n),16);eq(C.left(n.months['2026-11']),C.left(d.months['2026-11']));eq(n.months['2026-12'].spend.at(-1).n,'=1+1; "x"');eq(n.months['2026-12'].in[0].id,n.months['2026-11'].in[0].id);assert.ok(t.includes("'=1+1"))}
// a row that stopped in December doesn't come back from November
{const n=C.emptyDoc('EUR',15);C.fromCsv('Month,Group,Name,Amount\n2026-11,Bills,Gym,30\n2026-12,Bills,Rent,700',n);eq(n.months['2026-12'].bills.map(r=>r.n),['Rent'])}
console.log('core: all good');
