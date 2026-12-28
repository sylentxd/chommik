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

// icons
for(const [n,c] of [['Rent','home'],['Car insurance','shield'],['Car loan','bank'],['Food','cart'],['Eating out','fork'],['Netflix','tv'],['Transport','bus'],['Elektrina','bolt'],['Salary','work'],['Carpet',''],['Nájom','home']])eq(C.cat(n),c,n);

// bank files: Slovak with a preamble, English with two columns, American dates, no header
const B={
  sk:'Účet;SK00 0000\r\nObdobie;12/2026\r\n\r\nDátum zaúčtovania;Suma;Mena;Názov protistrany;Zostatok\r\n16.12.2026;-54,20;EUR;LIDL 0123 BRATISLAVA;1 200,00\r\n20.12.2026;"-1 020,00";EUR;"Domáci; nájom";180,00\r\n15.12.2026;2 400,00;EUR;Firma mzda;2 580,00\r\n',
  uk:'Date,Description,Money Out,Money In,Balance\n16/12/2026,CARD PAYMENT TESCO 99,54.20,,100\n17/12/2026,ACME PAYROLL,,"2,400.00",2500\n',
  us:'Date,Description,Amount\n12/16/2026,Walmart,-54.20\n12/28/2026,Payroll,2400.00\n',
  bare:'2026-12-16;Lidl;-54.20\n2026-12-17;Uber;-9.80\n',
  side:'Datum;Typ;Popis;Suma\n16.12.2026;Debet;Lidl;54,20\n17.12.2026;Kredit;Mzda;2400,00\n'};
const got=t=>C.bank(t).map(p=>[p.d,p.n,p.a]);
eq(got(B.sk),[['2026-12-16','LIDL 0123 BRATISLAVA',-54.2],['2026-12-20','Domáci; nájom',-1020],['2026-12-15','Firma mzda',2400]]);
eq(got(B.uk),[['2026-12-16','CARD PAYMENT TESCO 99',-54.2],['2026-12-17','ACME PAYROLL',2400]]);
eq(got(B.us),[['2026-12-16','Walmart',-54.2],['2026-12-28','Payroll',2400]]);
eq(got(B.bare),[['2026-12-16','Lidl',-54.2],['2026-12-17','Uber',-9.8]]);eq(got(B.side),[['2026-12-16','Lidl',-54.2],['2026-12-17','Mzda',2400]]);
eq(C.bank('hello\nworld'),[]);eq(C.bank('<html><p>a, b; c</p>'),[]);
{const d=C.emptyDoc('EUR',15);d.months['2026-12']={in:[{id:'s',n:'Salary',a:2300,f:'monthly'}],bills:[{id:'r',n:'Nájom',a:1000,f:'monthly',p:1}],spend:[{id:'f',n:'Food',a:10,f:'monthly',p:1}],save:[]};
const l=C.bank(B.sk).map(p=>({...p,to:C.place(d,p)}));eq(l.map(p=>p.to),['spend:f','bills:r','in:s']);eq(C.addBank(d,l),3);
const m=d.months['2026-12'];eq([m.in[0].a,m.bills[0].a,m.bills[0].paid,m.spend[0].a],[2400,1020,true,64.2]);
eq(C.addBank(d,l),0);eq(m.spend[0].a,64.2); // the same file twice counts once
const two=[{id:'x1',d:'2026-12-18',n:'Kvety Anna',a:-20,to:'new'},{id:'x2',d:'2026-12-19',n:'Kvety Anna',a:-5,to:'new'},{id:'x3',d:'2026-12-20',n:'Firma mzda',a:100,to:'in:s'},{id:'x4',d:'2026-12-20',n:'LIDL refund',a:4.2,to:'spend:f'},{id:'x5',d:'2026-12-20',n:'no',a:-1,to:''}];
eq(C.addBank(d,two),4);eq([m.spend.length,m.spend[1].a,m.in[0].a,m.spend[0].a],[2,25,2500,60]);eq(C.place(d,{d:'2026-12-22',n:'Lidl 0123 Bratislava',a:-3}),'spend:f');
const c=C.clean(d);eq(C.clean(c),c);eq(Object.keys(c.seen).length,7)}

// yearly jar, wishes, no pay, new prices, free days
{const d=C.emptyDoc('EUR',15);C.clock.now=()=>new Date(2026,11,27,12);
d.months['2026-11']={in:[],bills:[{id:'n',n:'Netflix',a:12,f:'monthly',p:2}],spend:[],save:[{id:'g',n:'Fund',a:500,f:'monthly',p:2}]};
d.months['2026-12']={in:[{id:'s',n:'Salary',a:2000,f:'monthly'}],bills:[{id:'c',n:'Car insurance',a:420,f:'yearly',d:28,m:12,p:1},{id:'t',n:'Tax',a:120,f:'yearly',d:1,m:3,p:1},{id:'n',n:'Netflix',a:14,f:'monthly',p:2}],spend:[{id:'f',n:'Food',a:100,l:441,f:'monthly',p:1}],save:[{id:'g',n:'Fund',a:500,f:'monthly',p:2}]};
eq(C.jar(d).l.map(x=>[x.r.id,x.k,x.has]),[['c','2026-12',420],['t','2027-02',100]]);eq(C.jar(d).a,45);d.months['2026-12'].bills[0].paid=true;eq(C.jar(d).l.at(-1),{r:d.months['2026-12'].bills[0],k:'2027-12',has:0});
eq(C.spare(d),1000);d.wish=[{id:'a',n:'Bike',a:900},{id:'b',n:'TV',a:600},{id:'c',n:'?',a:0}];eq(C.wishes(d).map(x=>x.n),[0,1,undefined]);
eq(C.lasts(d),{money:1000,all:500,must:486});
eq(C.price(d,'2026-12',d.months['2026-12'].bills[2]),{by:2,was:12,since:'2026-12'});eq(C.price(d,'2026-12',d.months['2026-12'].bills[0]),null);
d.free={'2026-12-26':1,'2026-12-25':1,'2026-12-20':1,'2026-12-01':1};eq(C.freeDays(d,'2026-12'),{c:3,row:2})}

// who owes whom
{const m={bills:[{id:'r',a:900,f:'monthly',paid:true,by:'Anna'},{id:'x',a:50,f:'monthly',by:'Peter'}],spend:[{id:'f',a:300,f:'monthly',by:'Peter'},{id:'g',a:70,f:'monthly'}]};
eq(C.settle(m,['Anna','Peter']).out,[{from:'Peter',to:'Anna',a:300}]);eq(C.settle(m,['Anna','Peter','Jo']).out,[{from:'Jo',to:'Anna',a:400},{from:'Peter',to:'Anna',a:100}]);eq(C.settle({bills:[],spend:[]},['Anna']).out,[]);eq(C.settle(m,[]).out,[])}

// history
{const a=C.clean(doc),b=structuredClone(a);b.months['2026-12'].bills[0].a=99;b.months['2026-12'].bills.push({id:'q',n:'Gym',a:30,f:'monthly',p:2});b.months['2026-12'].save.pop();b.months['2027-01']=C.copyMonth(b,'2027-01');
eq(C.changes(a,b).map(x=>x.t),['amount','add','del','new']);eq(C.changes(a,a),[])}
// unsafe new parts
{const c=C.clean({months:{},wish:[{id:'"><',n:1,a:-1},null],free:{'<b>':1,'2026-12-01':1},seen:{a:'<x>',b:'2026-12|spend:f'},shops:{lidl:'spend:"><',tesco:'constructor:x',billa:'spend:f'}});
eq([c.wish.length,c.wish[0].a,c.free,c.seen,c.shops],[1,0,{'2026-12-01':1},{b:'2026-12|spend:f'},{billa:'spend:f'}]);assert.match(c.wish[0].id,/^[a-z0-9]+$/)}
// I just spent: single payments, and two people adding at the same moment
{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,27,12);
eq(C.parse('340+12'),352);eq(C.parse('340.00 + 12,50'),352.5);
const row=(a)=>({in:[],bills:[],spend:[{id:'food',n:'Food',a,f:'monthly',p:1}],save:[]}),base=C.clean({set:{cur:'EUR',pay:1},months:{'2026-11':row(344),'2026-12':row(268)}}),food=d=>d.months['2026-12'].spend[0];
const a=structuredClone(base),b=structuredClone(base),c=structuredClone(base);C.spent(a,{to:'food',a:12,d:'2026-12-27',n:'Lidl'});C.spent(b,{to:'food',a:5,d:'2026-12-27'});food(c).a=300;
eq(food(C.clean(a)).log[0].n,'Lidl');const both=C.merge(base,a,b);eq(food(both).a,285);eq(food(C.merge(base,both,b)).a,285);eq(food(C.merge(base,a,c)).a,312);
eq(C.copyMonth(both,'2027-01').spend[0].log,undefined);C.unspend(food(a),food(a).log[0].id);eq(food(a),food(base));
C.spent(a,{to:'food',a:7,d:'2026-11-03'});eq(a.months['2026-11'].spend[0].a,351);eq(C.past(base,'spend','food','2026-12',3).map(x=>x.a),[null,344,268]);C.clock.now=ck}

// money in the account: typed once, then it follows the payments, the ticked bills and the pay
{const ck=C.clock.now,on=(y,m,d)=>C.clock.now=()=>new Date(y,m-1,d,12);on(2026,12,27);
const d=C.clean({set:{cur:'EUR',pay:1,bal:{a:1840,at:'2026-12-26'}},months:{'2026-12':{in:[{id:'s',n:'Salary',a:2400,d:1}],bills:[{id:'e',n:'Electricity',a:64,d:28}],spend:[{id:'f',n:'Food',a:268}],save:[]}}}),m=d.months['2026-12'];
eq(C.inAccount(d),1840);C.setBal(d,1000);eq(C.inAccount(d),1000);
C.spent(d,{to:'f',a:12,d:'2026-12-27'});eq(C.inAccount(d),988);m.bills[0].paid=true;eq(C.inAccount(d),924);
C.spent(d,{to:'f',a:9,d:'2026-12-20'});eq(C.inAccount(d),924); // older than the balance: the bank has counted it already
C.unspend(m.spend[0],m.spend[0].log[0].id);eq(C.inAccount(d),936);eq(C.clean(d).set.bal,d.set.bal);
const a=structuredClone(d),b=structuredClone(d);C.spent(a,{to:'f',a:10,d:'2026-12-27'});C.spent(b,{to:'f',a:5,d:'2026-12-27'});eq(C.inAccount(C.merge(d,a,b)),921);
on(2027,1,1);d.months['2027-01']=C.copyMonth(d,'2027-01');eq(C.inAccount(d),3336);on(2027,1,20);eq(C.inAccount(d),3336);
C.setBal(d,500);C.addBankTo(d,[{id:'x1',d:'2027-01-10',n:'Lidl',a:-40,to:'spend:f'}]);eq(C.inAccount(d),500);
on(2027,1,22);C.addBankTo(d,[{id:'x2',d:'2027-01-21',n:'Lidl',a:-30,to:'spend:f'}]);eq(C.inAccount(d),470);
C.setBal(d,5);C.spent(d,{to:'f',a:20,d:'2027-01-22'});eq(C.inAccount(C.clean(d)),-15);C.clock.now=ck}

// names from before, and what they cost
{const ck=C.clock.now;C.clock.now=()=>new Date(2027,0,5,12);
const d=C.clean({set:{cur:'EUR',pay:1},months:{'2026-12':{in:[],bills:[],spend:[{id:'fun',n:'Fun',a:0},{id:'food',n:'Food',a:0},{id:'o',n:'Old',a:0,f:'once'}],save:[]}}});
for(const [to,a,day,n] of [['fun',20,'2026-12-03','Steam'],['fun',5,'2027-01-02','steam'],['food',3,'2026-12-05','Štúdio'],['food',9,'2027-01-03','Lidl store'],['o',1,'2026-12-06','Stamps']])C.spent(d,{to,a,d:day,n});
eq(C.names(d,'st').map(x=>x.n+x.id),['steamfun','Štúdiofood','Lidl storefood']);eq(C.names(d).map(x=>x.n),['steam']);eq(C.known(d,' STEAM ').id,'fun');eq(C.known(d,'ste'),undefined);eq(C.known(d,''),undefined);
C.spent(d,{to:'food',a:4,d:'2027-01-04',n:'Steam'});eq(C.known(d,'steam').id,'food');
eq(C.total([{d:'2026-12-03',a:20},{d:'2027-01-02',a:5},{d:'2027-01-04',a:4.1}]),{a:9.1,n:2,all:29.1,c:3});eq(C.daysSince('2026-12-29'),7);C.clock.now=ck}

console.log('core: all good');
