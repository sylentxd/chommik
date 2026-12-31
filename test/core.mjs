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
{const a=C.ahead(doc,13);eq(a[0].b,1000-60-420-52-380-150);eq(a[1].out,60+52+380+310);eq(a[12].out,60+52+380+310+420)}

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

{const {IC,ICN}=await import('../site/js/art.js');for(const i of Object.values(C.ICONS).flat())assert.ok(IC[i]&&ICN[i],i);
const d=C.emptyDoc();for(const k of ['2026-11','2026-12'])d.months[k]={...C.emptyMonth(),bills:[{id:'a',n:'Rent',a:1},{id:'b',n:'Gym',a:1}]};
C.setIcon(d,'a','cat');eq(Object.values(C.clean(d).months).map(m=>m.bills.map(r=>r.i)),[['cat',undefined],['cat',undefined]]);eq(C.copyMonth(d,'2027-01').bills[0].i,'cat');
C.setIcon(d,'a','');eq('i' in d.months['2026-11'].bills[0],false);d.months['2026-12'].bills[0].i='"><x';eq(C.clean(d).months['2026-12'].bills[0].i,undefined)}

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

// bills that pay themselves, changed payments, spending too fast
{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,20,12);
const d=C.clean({set:{cur:'EUR',pay:1,bal:{a:1000,at:'2026-12-10',o:90}},months:{'2026-12':{in:[],bills:[{id:'a',n:'A',a:10,d:5,auto:true},{id:'b',n:'B',a:20,d:15,auto:true},{id:'c',n:'C',a:30,d:25,auto:true},{id:'e',n:'E',a:5,d:5}],spend:[{id:'f',n:'Food',a:60,l:80},{id:'g',n:'Fun',a:30,l:100}],save:[]}}}),m=d.months['2026-12'];
eq(C.autoPay(d).map(r=>r.id),['a','b']);eq(m.bills.map(r=>!!r.paid),[true,true,false,false]);eq(C.inAccount(d),980); // A was paid before the balance was typed
eq(C.autoPay(d),[]);m.bills[1].paid=false;m.bills[1].held=true;eq(C.autoPay(d),[]);eq(C.clean(d).months['2026-12'].bills[1].held,true);const nx=C.copyMonth(d,'2027-01').bills[1];eq([nx.auto,nx.held,nx.paid],[true,undefined,undefined]);
eq([C.fast(d,'2026-12',m.spend[0]),C.fast(d,'2026-12',m.spend[1]),C.fast(d,'2026-11',m.spend[0])],[true,false,false]);
C.spent(d,{to:'g',a:7,d:'2026-12-18',n:'Steam'});const id=m.spend[1].log[0].id;C.respend(d,'2026-12','g',id,{to:'f',a:9,d:'2026-12-19',n:'Lidl'});eq([m.spend[1].a,m.spend[1].log,m.spend[0].a,m.spend[0].log],[30,undefined,69,[{id,d:'2026-12-19',a:9,n:'Lidl'}]]);C.clock.now=ck}
// money put aside each month: in the same account, or sent to another one
{const ck=C.clock.now,at=(y,m,d)=>C.clock.now=()=>new Date(y,m-1,d,12);at(2026,12,28);
const mk=b=>{const d=C.clean({set:{cur:'EUR',pay:15},months:{'2026-12':{in:[{id:'s',n:'Salary',a:2000,d:15}],bills:[{id:'r',n:'Rent',a:800,d:2}],spend:[],save:[]}},goals:{}});C.setBal(d,b);return d},can=d=>C.canSpend(d,C.curKey(d)),all=d=>[C.inAccount(d),can(d),C.saved(d,'sav')],next=(d,k)=>{d.months[k]=C.copyMonth(d,k)};
let d=mk(1500);eq(can(d),700);C.putAside(d,200);eq(all(d),[1500,500,200],'kept in the account');eq(C.clean(d),d,'nothing gets lost');
C.putAside(d,0,true);eq([all(d),C.copyMonth(d,'2027-01').save[0].a],[[1500,700,0],200],'skip one month');C.putAside(d,300,true);C.putAside(d,250);eq([d.months['2026-12'].save[0].a,C.copyMonth(d,'2027-01').save[0].a],[300,250]);C.putAside(d,250,true);eq(d.months['2026-12'].save[0].was,undefined);C.putAside(d,200);
d.months['2026-12'].bills[0].paid=true;at(2027,1,16);next(d,'2027-01');eq(all(d),[2700,1000,400],'the second month: both stay put aside');C.setBal(d,1400);eq(can(d),200,'typed balance has the savings in it');
eq(C.takeOut(d,'sav',150),150);eq(all(d),[1400,350,250],'taken out, can be spent');eq(C.takeOut(d,'sav',9999),250);eq(all(d),[1400,600,0]);
at(2026,12,28);d=mk(1500);C.putAside(d,200);d.set.sav.d=5;C.setAway(d,true);eq(all(d),[1500,500,200],'not sent yet');d.months['2026-12'].bills[0].paid=true;at(2027,1,6);eq(all(d),[500,500,200],'sent on its day');eq(C.clean(d),d);at(2027,1,16);next(d,'2027-01');eq(all(d),[2500,1000,400]);
at(2026,12,28);d=mk(1500);C.putAside(d,200);C.setAway(d,true);eq(all(d),[1300,500,200],'sent today');C.setAway(d,false);eq(all(d),[1500,500,200],'and back');C.setAway(d,true);C.takeOut(d,'sav',50);eq(all(d),[1350,550,150]);
at(2026,12,28);d=mk(1500);C.putAside(d,200);C.setAway(d,true);C.setDay(d,5);eq(all(d),[1500,500,200],'switch first, then the day');
at(2026,12,28);d=mk(1500);C.putAside(d,200);d.set.sav.away=true;C.setBal(d,1300);eq(all(d),[1300,500,200]);C.setDay(d,5);eq(all(d),[1300,500,200],'went out already this month');eq(C.clean(d),d);at(2027,1,6);eq(all(d),[1300,500,200]);
C.clock.now=ck}
// a loan payment leaves the account on its day
{const ck=C.clock.now,at=(y,m,d)=>C.clock.now=()=>new Date(y,m-1,d,12);at(2026,12,28);
const mk=day=>{const d=C.clean({set:{cur:'EUR',pay:15},months:{'2026-12':{in:[{id:'s',n:'Salary',a:2000,d:15}],bills:[{id:'r',n:'Rent',a:800,d:2}],spend:[],save:[{id:'l',n:'Car',a:160,d:day}]}},goals:{l:{kind:'loan',start:3200,at:'2026-11'}}});C.setBal(d,1200);return d},all=d=>[C.inAccount(d),C.canSpend(d,C.curKey(d))];
let d=mk(5);eq(all(d),[1200,240],'not paid yet');eq(C.ahead(d)[0].b,240);at(2027,1,6);eq(all(d),[1040,240],'paid on its day');C.setBal(d,1040);eq(all(d),[1040,240],'the typed balance has it');
at(2027,1,16);d.months['2026-12'].bills[0].paid=true;d.months['2027-01']=C.copyMonth(d,'2027-01');C.setBal(d,1500);eq(all(d),[1500,540],'the next month');
at(2026,12,28);d=mk();eq(all(d),[1200,400],'no day: it went out on payday');at(2027,1,16);d.months['2027-01']=C.copyMonth(d,'2027-01');eq(C.inAccount(d),1200+2000-160);eq(C.clean(d),d);
C.clock.now=ck}
// a row nobody filled in
{const d=C.clean({set:{cur:'EUR',pay:15},months:{'2026-11':{bills:[{id:'c',n:'Old',a:5}]},'2026-12':{in:[{id:'a',n:'',a:0},{id:'b',n:'Pay',a:0}],bills:[{id:'c',n:'',a:0},{id:'e',n:'',a:3}],spend:[{id:'f',n:'',a:0,l:50},{id:'h',n:' ',a:0}],save:[{id:'g',n:'',a:0},{id:'i',n:'',a:0}]}},goals:{g:{kind:'save',target:100}}});
eq(C.blanks(d,'2026-12'),['a','h','i']);eq(C.blanks(d,'2026-12','a'),['h','i'],'not the one being typed in');eq(C.blanks(d,'2027-01'),[])}
// what was left goes into savings, and the month in short
{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,28,12);
const mk=away=>{const d=C.clean({set:{cur:'EUR',pay:15,sav:{k:'2026-12',away}},months:{'2026-11':{in:[{id:'s',n:'Salary',a:2000}],bills:[{id:'r',n:'Rent',a:800,paid:true}],spend:[{id:'f',n:'Food',a:300,log:[{id:'x',d:'2026-11-20',a:90,n:'Lidl'},{id:'y',d:'2026-11-21',a:30}]},{id:'t',n:'Bus',a:20}],save:[{id:'sav',n:'Savings',a:100}]},'2026-10':{bills:[{id:'r',n:'Rent',a:800}],spend:[{id:'f',n:'Food',a:250},{id:'t',n:'Bus',a:60}]},'2026-12':{in:[{id:'s',n:'Salary',a:2000}],save:[{id:'sav',n:'Savings',a:100}]}},goals:{}});C.setBal(d,1000);return d},all=d=>[C.inAccount(d),C.canSpend(d,'2026-12'),C.saved(d,'sav')];
let d=mk(false);eq(all(d),[1000,900,200]);C.putIn(d,'sav',300);eq(all(d),[1000,600,500],'left over, kept in the account');eq(C.clean(d),d);C.takeOut(d,'sav',400);eq(all(d),[1000,1000,100]);
d=mk(true);C.putIn(d,'sav',300);eq(all(d),[700,700,500],'left over, sent away');
const x=C.recap(d,'2026-11');eq([x.out,x.was,x.in,x.up.r.id,x.up.by,x.down.r.id,x.down.by,x.top.e.n],[1120,1110,100,'f',50,'t',-40,'Lidl']);eq([C.recap(d,'2026-10').was,C.recap(d,'2026-10').up],[null,null]);
C.clock.now=ck}
// receipts: from the text to the payment
{const {parse}=await import('../site/js/receipt.js'),T='2026-12-28',f=(t,...w)=>{const x=parse(t,T);eq([x.a,x.sure,x.n,x.d],w,t)};
f('LIDL SLOVENSKO\nRožok 10 x 0,09 0,90 A\nMEDZISÚČET 10,03\nZĽAVA -1,00\nSPOLU EUR 9,03\nPlatobná karta 9,03\nDPH 1,44\n22.12.2026 17:42',9.03,true,'Lidl','2026-12-22');
f('TESCO STORES SR, a.s.\nPivo 6 x 0,89 5,34\nCELKOM K ÚHRADE EUR 49,67\nHotovosť EUR 50,00\nVydané EUR 0,33\n19-12-2026',49.67,false,'Tesco','2026-12-19');
f('Kavárna U Kocoura\nIČ: 12345678\nCelkem: 1 245 Kč\n21.12.2026',1245,false,'Kavárna U Kocoura','2026-12-21');
f('BIEDRONKA\nSUMA PTU 0,76\n5UMA PLN 15,97\nKarta płatnicza 15,97\n2026-12-23',15.97,true,'Biedronka','2026-12-23');
f('PIZZA PAZZA s.r.o.\nHlavná 45, 040 01 Košice\nSUMA 15 50\n31.12.2026',15.5,false,'Pizza Pazza','');f('',0,false,'','');
const meal=t=>parse(t,T).meal,yuyu='YUYU, s.r.o.\nStol: 1\nKuracie soté s ryžou 1 7.50 D\nSPOLU: 7.50 EUR\nDátum:31.12.2026 ';
eq([meal(yuyu+'11:24'),meal(yuyu+'19:05'),meal(yuyu),meal('LIDL\nPizza 2,99'),meal('POTRAVINY JANA\nPizza 2,99'),meal('KVETY ANNA\nRuža 3,00')],['Lunch','Dinner','Lunch','','',''],'a meal is not named after the company')}

{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,28,12);
const mk=(bills=[],inn=[])=>{const d=C.clean({set:{cur:'EUR',pay:10},months:{'2026-12':{in:[{id:'s',n:'Salary',a:1000,d:10,f:'monthly'},...inn],bills,spend:[{id:'f',n:'Food',a:0}],save:[]}}});return d},k='2026-12';
let d=mk();eq(C.canSpend(d,k),1000);C.setBal(d,400);eq(C.canSpend(d,k),400);
C.spent(d,{to:'f',a:50,d:'2026-12-28'});eq(C.canSpend(d,k),350);
d=mk([{id:'e',n:'E',a:64,d:30,f:'monthly'}]);C.setBal(d,400);eq(C.canSpend(d,k),336);C.setBal(d,5000);eq(C.canSpend(d,k),936);C.setBal(d,50);eq(C.canSpend(d,k),-14);
d=mk([],[{id:'w',n:'Side',a:200,d:5,f:'monthly'}]);C.setBal(d,400);eq(C.canSpend(d,k),600);C.clock.now=ck}
{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,28,12);const k='2026-12',mk=(x,months={})=>C.clean({set:{cur:'EUR',pay:10},months:{...months,[k]:{in:[{id:'s',n:'Salary',a:1000,d:10,f:'monthly'}],bills:[],spend:[{id:'f',n:'Food',a:0}],save:[],...x}}});
// a bill without a day is still to pay
let d=mk({bills:[{id:'r',n:'Rent',a:300,f:'monthly'}]});C.setBal(d,400);eq([C.canSpend(d,k),C.unpaid(d,k,d.months[k])],[100,300]);
// ticked or typed on the first day: the balance has it already
let was=C.inAccount(d);d.months[k].bills[0].paid=true;C.already(d,was);eq([C.inAccount(d),C.canSpend(d,k)],[400,400]);
was=C.inAccount(d);d.months[k].spend[0].a=200;C.already(d,was);eq([C.inAccount(d),C.canSpend(d,k)],[400,400]);
C.spent(d,{to:'f',a:50,d:'2026-12-28'});eq(C.canSpend(d,k),350);
// later it goes out of the account
C.clock.now=()=>new Date(2026,11,29,12);was=C.inAccount(d);d.months[k].spend[0].a+=10;C.already(d,was);eq(C.inAccount(d),340);
// weekly pay comes every seven days, pay without a day comes on payday
C.clock.now=()=>new Date(2026,11,28,12);d=mk({in:[{id:'w',n:'Pay',a:250,f:'weekly'}]});C.setBal(d,100);eq(C.canSpend(d,k),350);C.clock.now=()=>new Date(2027,0,5,12);eq([C.inAccount(d),C.canSpend(d,k)],[350,350]);
C.clock.now=()=>new Date(2026,11,28,12);d=mk({in:[{id:'n',n:'Pay',a:900,f:'monthly'}]});C.setBal(d,100);eq(C.inAccount(d),100);C.clock.now=()=>new Date(2027,0,12,12);d.months['2027-01']=C.copyMonth(d,'2027-01');eq([C.inAccount(d),C.canSpend(d,'2027-01')],[1000,900]);
C.clock.now=ck;
const {parse}=await import('../site/js/receipt.js'),cur=x=>parse(x,'2026-12-28').cur;eq([cur('CELKEM 376,00 Kč'),cur('SPOLU EUR 9,03'),cur('SUMA PLN 15,97'),cur('Total CHF 54.50\n1x CHF 5.00\n1x CHF 6\nEntspricht in Euro 36.33 EUR'),cur('SUMA 15,50'),cur('ZĽAVA 1,00\nSPOLU 5,00')],['CZK','EUR','PLN','CHF','','']);}
// the same payment again, and names learned from receipts
{const ck=C.clock.now;C.clock.now=()=>new Date(2026,11,28,12);const d=C.emptyDoc('EUR',1);d.months['2026-12']={...C.emptyMonth(),spend:[{id:'f',n:'Food',a:0,f:'monthly',p:3}]};
for(const [n,a,x] of [['Obed',7.5,'2026-12-20'],['obed',7.5,'2026-12-22'],['Obed',8,'2026-12-23'],['Lidl',31.2,'2026-12-21'],['Lidl',12.4,'2026-12-24'],['Coffee',2,'2026-12-20'],['Coffee',2,'2026-12-21'],['Coffee',2,'2026-12-22']])C.spent(d,{to:'f',a,d:x,n});
eq(C.often(d).map(x=>x.n+x.a+x.id),['Coffee2f','obed7.5f'],'only the same price twice');C.clock.now=()=>new Date(2027,3,1,12);eq(C.often(d),[],'not after two months');C.clock.now=ck;
C.learn(d,'36248860','Obed','Obed Yuyu');eq(C.clean(d).firms,{36248860:'Obed Yuyu'});C.learn(d,'36248860','Obed','');eq(d.firms['36248860'],'Obed Yuyu');C.learn(d,'36248860','Obed','Obed');eq(C.clean(d).firms,undefined,'back to what the receipt says');
const {parse}=await import('../site/js/receipt.js'),firm=t=>parse(t,'2026-12-28').firm;
eq([firm('Ma VUVU\nSEBE 1č0:36248860 DIČ :20216790132'),firm('YUYU, s.r.o.\nIČO:36248861'),firm('KFC\nNIP 526-10-40-828'),firm('')],['36248860','yuyu','5261040828',''],'the number, or the name when it is misread')}
// one line: "lidl 24"
{const d=C.emptyDoc('EUR',1);d.months['2026-12']={...C.emptyMonth(),bills:[{id:'sp',n:'Spotify',a:12,f:'monthly'}],spend:[{id:'food',n:'Food',a:0,f:'monthly'},{id:'fun',n:'Fun',a:0,f:'monthly'}]};
eq(C.maybe(d,'Alza.sk').map(r=>r.id).join(),'fun','alza');eq(C.maybe(d,'Lidl').length,0,'lidl is food');
for(const [s,a,n,to] of [['lidl 24',24,'Lidl','food'],['24 lidl',24,'Lidl','food'],['lidl 24,50 €',24.5,'Lidl','food'],['lidl 12+3.5',15.5,'Lidl','food'],['€12 steam',12,'Steam','fun'],['food 30',30,'','food'],['3 pizzas 21',21,'3 pizzas',''],['spotify 12',12,'Spotify',''],['qwerty 5',5,'Qwerty',''],['24',24,'',''],['lidl 1 250,50',1250.5,'Lidl','food'],['1 250 lidl',1250,'Lidl','food'],['lidl 12 500 kč',12500,'Lidl','food'],['lidl 1 200 + 50',1250,'Lidl','food'],['3 pizzas 21 ',21,'3 pizzas',''],['lidl',0,'Lidl','food']])eq(C.quick(d,s),{a,n,to},s)}
console.log('core: all good');
