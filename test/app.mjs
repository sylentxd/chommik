// Clicks through the whole app in real Chrome, with two "devices" and a real local server.
// First: cd worker && npm run dev      Then: node test/app.mjs [http://localhost:8787] [folder for pictures]
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const URL_=process.argv[2]||'http://localhost:8787',PICS=process.argv[3],PORT=9381,zz=ms=>new Promise(r=>setTimeout(r,ms));
if(PICS)mkdirSync(PICS,{recursive:true});
const chrome=spawn(process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--hide-scrollbars','--lang=en-IE','--remote-debugging-port='+PORT,'--user-data-dir='+mkdtempSync(join(tmpdir(),'chomik-')),'about:blank'],{stdio:'ignore'});
const errs=[];let ws,n=0;const wait={},on={};
for(let i=0;!ws;i++){await zz(200);try{ws=new WebSocket((await(await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl)}catch{if(i>50)throw Error('Chrome did not start')}}
await new Promise(r=>ws.onopen=r);
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){d.error?wait[d.id].no(Error(d.error.message)):wait[d.id].ok(d.result)}
  else if(d.method=='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);
  else if(d.method=='Log.entryAdded'&&d.params.entry.level=='error'&&!/status of 4\d\d|ERR_INTERNET/.test(d.params.entry.text))errs.push(d.params.entry.text+' '+d.params.entry.url)};
const cdp=(method,params={},sessionId)=>new Promise((ok,no)=>{wait[++n]={ok,no};ws.send(JSON.stringify({id:n,method,params,sessionId}))});
async function device(w=1440,h=900){
  const {browserContextId}=await cdp('Target.createBrowserContext'),{targetId}=await cdp('Target.createTarget',{url:'about:blank',browserContextId}),{sessionId}=await cdp('Target.attachToTarget',{targetId,flatten:true});
  const c=(m,p)=>cdp(m,p,sessionId);
  await c('Runtime.enable');await c('Log.enable');await c('Page.enable');await c('Emulation.setTimezoneOverride',{timezoneId:'Europe/Bratislava'});await c('Network.enable');await c('Emulation.setFocusEmulationEnabled',{enabled:true});
  await cdp('Browser.grantPermissions',{permissions:['clipboardReadWrite','clipboardSanitizedWrite'],browserContextId}).catch(()=>{});
  // always the same day: 27 December 2026
  await c('Page.addScriptToEvaluateOnNewDocument',{source:`{const D=Date,off=new D(2026,11,27,12).getTime()-D.now();window.shiftDays=0;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off+window.shiftDays*864e5)}static now(){return D.now()+off+window.shiftDays*864e5}}}`});
  const d={c,
    size:(w,h,mobile=false)=>c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile}),
    async ev(x){const r=await c('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x+' → '+r.exceptionDetails.exception.description);return r.result.value},
    async until(x,what=x){for(let i=0;i<80;i++){if(await d.ev(`!!(${x})`))return;await zz(100)}if(PICS)await d.pic('failed');throw Error('waited too long for: '+what)},
    async click(s,o={}){const e=`(${JSON.stringify(s)}.startsWith('text=')?[...document.querySelectorAll('button,a')].find(b=>b.offsetParent&&b.textContent.trim()==${JSON.stringify(s.slice(5))}):document.querySelector(${JSON.stringify(s)}))`;await d.until(e,s);
      // a window that is still opening moves its buttons: click only when nothing around this one is moving, and it is on top
      const at=()=>d.ev(`{const e=${e};if(e&&!window.near_)window.near_=e=>document.getAnimations().some(a=>a.effect?.target?.contains?.(e)&&a.playState!='finished'&&a.effect.getComputedTiming().endTime<2000);
        e?.scrollIntoView({block:'nearest'});const b=e?.getBoundingClientRect(),x=b&&b.left+b.width/2,y=b&&b.top+b.height/2,t=b&&document.elementFromPoint(x,y);b&&!near_(e)&&t&&(e.contains(t)||t.contains(e)||t.closest('label')?.contains(e))?[x,y]:null}`);
      let x,y;for(let i=0,last;i<120;i++){const p=await at();if(p&&last&&Math.hypot(p[0]-last[0],p[1]-last[1])<.5){[x,y]=p;break}last=p;await zz(30)}
      if(x==null)throw Error('never stood still: '+s);
      for(const type of ['mousePressed','mouseReleased'])await c('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});await zz(o.wait??120)},
    async key(key,modifiers=0,code=key,vk){await c('Input.dispatchKeyEvent',{type:'keyDown',key,code,modifiers,windowsVirtualKeyCode:vk??{Enter:13,Tab:9,Escape:27,ArrowUp:38,ArrowDown:40}[key]??key.toUpperCase().charCodeAt(0),...(key=='Enter'?{text:'\r'}:{})});await c('Input.dispatchKeyEvent',{type:'keyUp',key,code,modifiers});await zz(120)},
    async type(s,t){const row=/^(\.row:has\(.*\)) \[data-p="(d|l)"\]$/.exec(s);if(row)await d.click(row[1]+' [data-p="n"]',{wait:40});await d.click(s,{wait:40});await d.ev('document.activeElement.select?.()');await c('Input.insertText',{text:t});await zz(40)},
    async set(s,t){await d.type(s,t);await d.ev('document.activeElement.blur()');await zz(120)},
    text:async s=>(await zz(/strong|big/.test(s)?550:0),d.ev(`document.querySelector(${JSON.stringify(s)})?.textContent.replace(/\\s+/g,' ').trim()??null`)),
    async go(p){await d.ev(`location.hash=${JSON.stringify(p)}`);await zz(200)},
    async load(p=''){await c('Page.navigate',{url:'about:blank'});await c('Page.navigate',{url:URL_+'/'+p});await d.until(`document.querySelector('nav,.wel')`)},
    async pic(name){if(PICS){await zz(500);await writeFile(join(PICS,name+'.png'),Buffer.from((await c('Page.captureScreenshot')).data,'base64'))}},
    doc:()=>d.ev(`JSON.parse(localStorage.chomik)`)};
  await d.size(w,h);return d;
}
const ok=(name,a,...b)=>{b=b.length?b[0]:true;assert.deepEqual(a,b,name);console.log('ok  '+name)};
const R=(g,name,p)=>`.row:has([data-g="${g}"][data-p="n"][value="${name}"]) [data-p="${p}"]`;
try{
  const pages=async()=>{const A=globalThis.A=await device();await A.load();
  await A.pic('01-start');
  await A.click('text=Start');await A.click('[data-suskip]');ok('start: the usual rows are ready',await A.ev(`[...document.querySelectorAll('.row [data-p=n]')].map(x=>x.value).join()`),'Salary,Rent,Food,Transport,Fun');ok('start: nothing is late',await A.ev('!document.querySelector("aside").textContent.includes("Late")'));await A.pic('01b-first');
  ok('simple: only the month, the payments and the goals',await A.ev(`[...document.querySelectorAll('nav a')].map(x=>x.hash).join()+document.querySelectorAll('[data-view],.fre,.bs,button.pm').length`),'#month,#pays,#goals0');await A.click('nav .more');await A.click('#menu [data-simple]');ok('simple: everything is one tap away',await A.ev(`document.querySelectorAll('nav a').length+','+!!document.querySelector('.fre')+document.querySelectorAll('.vs button').length`),'7,true4');
  await A.go('settings');ok('start: euro',(await A.doc()).set.cur,'EUR');await A.set('[data-set=pay]','15');await A.go('month');
  await A.set(R('in','Salary','a'),'2400');await A.set(R('in','Salary','d'),'15');await A.set(R('bills','Rent','a'),'780');await A.set(R('bills','Rent','d'),'1');
  ok('first month',await A.text('.wa strong'),'€1,620.00');ok('per day',await A.text('.wa p'),'€85.26 a day until payday');

  // rows
  const addRow=async(g,name,a,x={})=>{await A.click(`[data-add=${g}]`);await A.c('Input.insertText',{text:name});await A.ev('document.activeElement.blur()');await zz(80);await A.set(R(g,name,'a'),a);for(const [p,v] of Object.entries(x))await A.set(R(g,name,p),v)};
  await addRow('in','Side work','320',{d:'20'});
  await addRow('bills','Electricity','64',{d:'5'});await addRow('bills','Netflix','13,99',{d:'24'});await addRow('bills','Spotify','11.99',{d:'17'});await addRow('bills','Internet','29',{d:'20'});await addRow('bills','Car insurance','420',{d:'28'});
  await A.set(R('spend','Food','a'),'268');await A.set(R('spend','Food','l'),'380');await A.set(R('spend','Transport','a'),'74');await A.set(R('spend','Transport','l'),'90');await A.set(R('spend','Fun','a'),'52');await A.set(R('spend','Fun','l'),'100');
  await addRow('spend','Eating out','128',{l:'120'});
  await addRow('save','Rainy day fund','200');await addRow('save','Summer trip','150');await addRow('save','Car loan','160');
  await A.click(R('bills','Car insurance','a'));
  const change=(s,v)=>A.ev(`{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('change',{bubbles:true}))}`).then(()=>zz(150));
  await change(R('bills','Car insurance','f'),'yearly');
  ok('a yearly bill is due in its month',(await A.doc()).months['2026-12'].bills.find(r=>r.n=='Car insurance').m,12);
  await A.ev('document.activeElement.blur()');
  const left=2400+320-780-64-13.99-11.99-29-35-268-74-52-128-200-150-160;
  ok('the sum',await A.text('.wa strong'),'€'+left.toFixed(2));
  ok('over the limit',(await A.text('.de.bad')),'€8 over');
  ok('coming up: tomorrow',/^Late.*Spotify/.test(await A.text('aside .up')));
  for(const x of ['Spotify','Internet','Netflix'])await A.click(R('bills',x,'paid'),{wait:750});
  ok('paid bills leave the side',await A.text('aside .up'),'TomorrowCar insurance€420.00');
  await A.click(R('bills','Electricity','n'));await A.click('.row.open [data-om]');await A.ev(`document.querySelector('${R('bills','Electricity','chg').replace(/'/g,"\\'")}').click()`);await zz(150);await A.click(R('bills','Car insurance','n'));await A.pic('02b-open');await A.ev('document.activeElement.blur()');await A.pic('02-month');await A.size(1100,760);await A.pic('02c-narrow');await A.size(1440,900);

  // keyboard: Enter adds, Ctrl+Z takes back, Alt+arrow moves
  await A.click(R('in','Salary','a'));await A.key('Enter');await zz(150);
  ok('Enter adds a row below',await A.ev(`document.querySelectorAll('.row [data-g=in][data-p=n]').length`),3);
  ok('the new row is second and ready to type',await A.ev(`document.activeElement.dataset.p+[...document.querySelectorAll('.row [data-g=in][data-p=n]')].indexOf(document.activeElement)`),'n1');
  await A.key('z',2,'KeyZ');ok('Ctrl+Z',await A.ev(`document.querySelectorAll('.row [data-g=in][data-p=n]').length`),2);
  await A.click(R('in','Side work','n'));await A.key('ArrowUp',1);
  ok('Alt+up moves',await A.ev(`document.querySelector('.row [data-g=in][data-p=n]').value`),'Side work');
  await A.key('z',2,'KeyZ');
  // the mouse drags a row by its icon, and that opens nothing
  {const at=n=>A.ev(`{const b=[...document.querySelectorAll('.row')].find(r=>r.querySelector('[data-g=in][data-p=n]')?.value=='${n}').querySelector('.ri').getBoundingClientRect();[b.left+b.width/2,b.top+b.height/2]}`),[x,y]=await at('Side work'),[,y2]=await at('Salary'),m=(type,y,buttons=1)=>A.c('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1});
  await m('mousePressed',y);for(let i=1;i<=5;i++)await m('mouseMoved',y+(y2-y)*i/5);await m('mouseReleased',y2,0);await zz(200);
  ok('dragging moves',await A.ev(`document.querySelector('.row [data-g=in][data-p=n]').value+document.querySelectorAll('#win[open]').length`),'Side work0');await A.key('z',2,'KeyZ')}
  await A.click(R('spend','Fun','n'));await zz(50);await A.click(`.row:has([value="Fun"]) [data-del]`);ok('row gone',await A.ev(`!document.querySelector('[value="Fun"]')`));
  await A.click('#toast button');ok('Undo in the message',await A.ev(`!!document.querySelector('[value="Fun"]')`));
  await A.click('.row:has([value="Internet"]) [data-pr]');ok('priority click',(await A.doc()).months['2026-12'].bills.find(r=>r.n=='Internet').p,3);
  await A.click('.row:has([value="Spotify"]) [data-pr]');await A.click('.row:has([value="Electricity"]) [data-pr]');await A.click('.row:has([value="Electricity"]) [data-pr]');

  // views
  await A.click('[data-view=prio]');ok('priority view',await A.ev(`document.querySelectorAll('.pr').length`),13);await A.pic('03-priority');
  await A.click('[data-view=cal]');ok('calendar: yearly bill on 28',/28.*Car insurance/.test(await A.ev(`[...document.querySelectorAll('.day')].find(x=>x.textContent.includes('Car ins')).textContent`)));await A.pic('04-calendar');
  await A.click('[data-view=map]');await A.pic('05-map');await A.click('[data-view=list]');
  await A.click('[data-hide]');ok('amounts hidden',await A.ev(`document.body.classList.contains('hide')`));await A.click('[data-hide]');
  await A.key('k',2,'KeyK');await A.c('Input.insertText',{text:'elec'});await zz(100);await A.click('.hit');ok('search opens the row',await A.ev(`document.activeElement.value`),'64.00');await A.ev('document.activeElement.blur()');

  // a past month typed straight into the file, to have history
  await A.ev(`{const d=JSON.parse(localStorage.chomik),c=structuredClone(d.months['2026-12']);for(const [k,f,s] of [['2026-09',[290,90,80,110],20],['2026-10',[268,81,74,131],151],['2026-11',[308,81,60,96],160]]){const m=structuredClone(c);m.in[1].a=s;m.spend.forEach((r,i)=>r.a=f[i]);m.bills.forEach(r=>{r.paid=true});d.months[k]=m}localStorage.chomik=JSON.stringify(d)}`);
  await A.load();ok('last month is not mentioned for long',await A.text('.note'),null);await A.ev('window.shiftDays=-10');await A.go('pays');await A.go('month');ok('last month is mentioned in the first days',/^November is done/.test(await A.text('.note')));await A.click('[data-noteoff]');ok('and can be closed',await A.text('.note'),null);await A.load();
  await A.click('[data-mo="-1"]');ok('month before',await A.text('h1'),'November');await A.click('[data-mo="1"]');await A.click('[data-mo="1"]');
  ok('next month is a fresh copy',await A.ev(`[document.querySelector('h1').textContent,document.querySelector('[data-p=paid]').checked,document.querySelector('[data-g=spend][data-p=a]').value].join()`),'January 2027,false,0.00');
  ok('looking does not save it',(await A.doc()).months['2027-01'],undefined);await A.click('[data-mo="-1"]');

  // goals
  await A.go('goals');
  const gid=async x=>(await A.doc()).months['2026-12'].save.find(r=>r.n==x).id,trip=await gid('Summer trip'),loan=await gid('Car loan'),rain=await gid('Rainy day fund');
  await A.set(`[data-goal="${trip}"][data-gp=target]`,'1200');
  ok('goal: four months of 150',/€600 of €1,200/.test(await A.ev(`document.querySelector('[data-goal="${trip}"]').closest('section').textContent`)));
  ok('goal: ready in',/Ready in April 2027/.test(await A.ev(`document.querySelector('[data-goal="${trip}"]').closest('section').textContent`)));
  await A.go('month');for(const [id,v] of [[loan,'loan'],[rain,'rain']]){await A.click(`.row[data-k="save:${id}"] .n`);await A.click('.row.open [data-om]');await change(`select[data-goal="${id}"]`,v)}await A.go('goals');
  await A.set(`[data-goal="${loan}"][data-gp=owed]`,'3200');await A.set(`[data-goal="${loan}"][data-gp=rate]`,'6');await A.set(`[data-goal="${loan}"][data-gp=extra]`,'50');
  ok('loan: extra money helps',/6 months sooner/.test(await A.ev(`document.querySelector('[data-goal="${loan}"]').closest('section').textContent`)));
  ok('goal: fields stay open while typing',await A.ev(`!!document.querySelector('[data-goal="${loan}"][data-gp=extra]')`),true);await A.click(`[data-gedit="${loan}"]`);ok('goal: Done closes them',await A.ev(`!document.querySelector('[data-goal="${loan}"]')`));await A.click(`[data-gedit="${trip}"]`);ok('goal: Edit opens them',await A.ev(`document.activeElement.dataset.gp`),'target');await A.click(`[data-gedit="${trip}"]`);
  await A.pic('06-goals');

  // year, ahead, what if, subscriptions
  await A.go('year');ok('year: four months',await A.ev(`document.querySelectorAll('tbody tr').length`),4);await A.pic('07-year');
  await A.go('ahead');await A.set('[data-bal]','1500');ok('ahead: twelve months',await A.ev(`document.querySelectorAll('.dot').length`),12);await A.pic('08-ahead');
  await A.go('whatif');const w0=await A.text('aside .top strong');await A.click('.wi:has([aria-label="Keep Netflix"]) .tick');ok('what if: without Netflix',await A.text('aside section:nth-child(2) b'),'€168 more in a year.');await A.pic('09-whatif');ok('what if changes nothing real',(await A.doc()).months['2026-12'].bills.length,6);await A.click('text=Start again');ok('start again',await A.text('aside .top strong'),w0);
  await A.go('subs');ok('subscriptions found',await A.ev(`document.querySelectorAll('tbody tr').length`),2);await A.pic('10-subs');

  // type my balance: what is missing gets a place
  await A.go('month');const s0=await A.doc(),fun0=s0.months['2026-12'].spend.find(r=>r.n=='Fun').a,b0=await A.ev(`import('./js/core.js').then(C=>C.inAccount(JSON.parse(localStorage.chomik)))`),nowIn=()=>A.ev(`import('./js/core.js').then(C=>C.inAccount(JSON.parse(localStorage.chomik)))`);
  await A.click('[data-baledit]');await A.set('.myb [data-bal]',String(b0-30));await A.until(`document.querySelector('[data-gap]')`);const funId=s0.months['2026-12'].spend.find(r=>r.n=='Fun').id;
  await A.ev(`{const e=document.querySelector('[data-gap]');e.value='19.99';e.dispatchEvent(new Event('input',{bubbles:true}));const n=document.querySelector('[data-gapn]');n.value='Hades II';n.dispatchEvent(new Event('input',{bubbles:true}))}`);await A.click(`[data-gapto="to:${funId}"]`);ok('balance: the rest is still missing',await A.text('#win h1'),'€10.01 is missing');await A.pic('09b-missing');
  await A.click('[data-gapto=dunno]');await zz(300);const s1=(await A.doc()).months['2026-12'].spend;ok('balance: it went to Fun',Math.round((s1.find(r=>r.n=='Fun').a-fun0)*100),1999);ok('balance: the rest is spent too',s1.at(-1).n+s1.at(-1).a,'Not sure10.01');ok('balance: nothing counted twice',await nowIn(),b0-30);ok('payment: the note is kept',s1.find(r=>r.n=='Fun').log.at(-1).n,'Hades II');
  await A.click('[data-search]');await A.ev(`{const e=document.querySelector('#sq');e.value='hades';e.dispatchEvent(new Event('input',{bubbles:true}))}`);ok('payment: search finds the note',/Hades II.*Fun.*19.99/.test(await A.text('.hit')));await A.click('.hit');await A.until(`document.querySelector('[data-lognote]')`);await A.set('[data-lognote]','Hades 2');await zz(200);ok('payment: the note can change',(await A.doc()).months['2026-12'].spend.find(r=>r.n=='Fun').log.at(-1).n,'Hades 2');await A.go('month');
  await A.ev(`(async()=>{const s=await import('./js/ui.js');s.setDoc(${JSON.stringify(s0)});})()`);await A.load();
  // names from before, totals, the weekly question, the phone's icon menu
  const pay=async(a,n,to)=>{await A.click('.sbtn');await A.type('[data-sp=a]',a);await A.type('[data-sp=n]',n);await A.click(to)};
  await pay('19.99','Steam',`[data-spto="${funId}"]`);await A.click('.sbtn');await A.type('[data-sp=a]','5');await A.type('[data-sp=n]','ste');ok('names: suggested while typing',await A.text('.sug .chip'),'SteamFun');
  await A.click('.sug .chip');ok('names: the place is picked',await A.ev(`document.querySelector('[data-sp=n]').value+document.querySelector('.tile.on').dataset.spto+document.querySelector('.sug .btn').textContent`),'Steam'+funId+'Add to Fun');
  await A.type('[data-sp=n]','Steamy');ok('names: a new name picks nothing',await A.ev(`!document.querySelector('.tile.on,.sug .btn')`));await A.type('[data-sp=n]','steam');await A.click('.sug .btn');ok('names: one tap adds it',(await A.doc()).months['2026-12'].spend.find(r=>r.n=='Fun').log.map(e=>e.n+e.a).join(),'Steam19.99,steam5');
  await A.click('[data-search]');await A.ev(`{const e=document.querySelector('#sq');e.value='steam';e.dispatchEvent(new Event('input',{bubbles:true}))}`);ok('totals: what a name costs',await A.text('.tot'),'steam€24.99 this year2 payments');await A.ev(`document.querySelector('#find').close()`);
  const b1=await nowIn();ok('weekly: not asked too early',await A.text('.ask'),null);await A.ev(`{const d=JSON.parse(localStorage.chomik);d.set.bal.at='2026-12-20';localStorage.chomik=JSON.stringify(d)}`);await A.load();ok('weekly: asked after a week',/What’s in your account now/.test(await A.text('.ask')));
  await A.click('[data-asklater]');ok('weekly: not now',await A.text('.ask'),null);await A.ev(`{const l=JSON.parse(localStorage['chomik-look']);delete l.asked;localStorage['chomik-look']=JSON.stringify(l)}`);await A.load();const b2=await nowIn();await A.click('[data-balsame]');ok('weekly: yes keeps the balance',[await A.text('.ask'),await nowIn(),(await A.doc()).set.bal.at],[null,b2,'2026-12-27']);
  await A.ev(`{const d=JSON.parse(localStorage.chomik);d.set.bal.at='2026-12-20';localStorage.chomik=JSON.stringify(d)}`);await A.load();const b3=await nowIn();await A.type('.ask [data-bal]',String(Math.round(b3*100-1000)/100));await A.click('.ask [data-balok]');await A.until(`document.querySelector('[data-gap]')`);ok('weekly: another amount asks where it went',await A.text('#win h1'),'€10.00 is missing');await A.type('[data-gapn]','steam');ok('names: the missing window knows them too',await A.text('.sug .btn'),'Add to Fun');await A.click('.sug .btn');await zz(300);ok('names: and adds them',(await A.doc()).months['2026-12'].spend.find(r=>r.n=='Fun').log.length,3);
  for(const [l,n] of [['','I just spent'],['-sk','Pridať výdavok'],['-cs','Přidat výdaj'],['-pl','Dodaj wydatek']])ok('phone icon menu '+(l||'-en'),await A.ev(`fetch('manifest${l}.webmanifest').then(r=>r.json()).then(m=>m.shortcuts[0].name+m.shortcuts[0].url+m.start_url)`),n+'./#spent./');
  await A.load('#spent');ok('phone icon menu: ready to type',await A.ev('document.activeElement.dataset.sp'),'a');
  await A.ev(`(async()=>{const s=await import('./js/ui.js');s.setDoc(${JSON.stringify(s0)});})()`);await A.load();
  // change a payment: amount, day and place
  await pay('40','Lidl shop',`[data-spto="${funId}"]`);const foodId=s0.months['2026-12'].spend.find(r=>r.n=='Food').id,food0=s0.months['2026-12'].spend.find(r=>r.n=='Food').a,in0=await nowIn();
  await A.click('.pays button');await zz(400);await A.click('[data-editpay]');await A.until(`document.querySelector('[data-spsave]')`);ok('change: opens with what was typed',await A.ev(`document.querySelector('[data-sp=a]').value+document.querySelector('[data-sp=n]').value+document.querySelector('.tile.on').dataset.spto`),'40.00Lidl shop'+funId);
  await A.type('[data-sp=a]','42,50');await A.click(`[data-spto="${foodId}"]`);await A.click('[data-spsave]');await zz(300);{const m=(await A.doc()).months['2026-12'].spend,e=m.find(r=>r.id==foodId);ok('change: it moved with the new amount',[Math.round((e.a-food0)*100),e.log.at(-1).a,e.log.at(-1).n,m.find(r=>r.id==funId).log?.some(e=>e.n=='Lidl shop')??false],[4250,42.5,'Lidl shop',false]);ok('change: the account follows',Math.round((in0-await nowIn())*100),250)}
  await A.click('#toast [data-undo]');ok('change: and Undo',(await A.doc()).months['2026-12'].spend.find(r=>r.id==foodId).a,food0);
  // a small button for another day
  await A.go('month');await A.click('.sbtn');await A.ev(`{const e=document.querySelector('.dayb input');e.value='2026-12-24';e.dispatchEvent(new Event('change',{bubbles:true}))}`);await zz(200);ok('another day: a small button',await A.text('.dayb.on'),'24 Dec');await A.go('month');
  // a receipt, dropped on the page
  await A.ev(`(async()=>{const l=['LIDL SLOVENSKO','Lidl Slovenska republika, s.r.o.','Ruzinovska 1E, Bratislava','','Rozok standard     10 x 0,09   0,90 A','Mlieko 1,5% 1l                 0,85 A','Syr Gouda platky               7,28 A','','SPOLU EUR                      9,03','Platobna karta                 9,03','DPH A 19%          1,44','Datum: 22.12.2026   17:42'],c=document.createElement('canvas');c.width=760;c.height=640;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,760,640);x.fillStyle='#222';x.font='26px Consolas,monospace';l.forEach((t,i)=>x.fillText(t,30,70+i*44));const b=await new Promise(r=>c.toBlob(r,'image/png')),d=new DataTransfer;d.items.add(new File([b],'r.png',{type:'image/png'}));document.body.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))})()`);
  await A.until(`document.querySelector('.scan.busy')`,'the reader to start');for(let i=0;i<4&&!await A.ev(`!!document.querySelector('.scan.ok,.scan.maybe,.scan.no')`);i++)await A.until(`document.querySelector('.scan.ok,.scan.maybe,.scan.no')`,'the receipt').catch(e=>{if(i>2)throw e});
  ok('receipt: read on this device',await A.ev(`[document.querySelector('.scan').className,...['a','n','d'].map(k=>document.querySelector('[data-sp='+k+']').value),document.querySelector('.tile.on b')?.textContent].join()`),'scan ok,9.03,Lidl,2026-12-22,Food');await A.pic('09c-receipt');
  await A.click('.sug .btn');ok('receipt: one tap adds it',(await A.doc()).months['2026-12'].spend.find(r=>r.id==foodId).log.map(e=>e.n+e.a+e.d).join(),'Lidl9.032026-12-22');
  // bills that pay themselves
  {const rent=s0.months['2026-12'].bills.find(r=>r.n=='Spotify').id;await A.ev(`{const d=JSON.parse(localStorage.chomik),r=d.months['2026-12'].bills.find(r=>r.id=='${rent}');r.paid=false;r.auto=true;localStorage.chomik=JSON.stringify(d)}`);await A.load();const bill=async()=>(await A.doc()).months['2026-12'].bills.find(r=>r.id==rent);ok('pays itself: ticked on its day',(await bill()).paid);await A.click(R('bills','Spotify','paid'),{wait:750});await A.load();ok('pays itself: an unticked one stays unticked',!!(await bill()).paid,false)}
  ok('coming up: ends with payday',/^15 JanPayday in 19 days\+€2,400.00$/.test(await A.text('.payd')));
  await A.ev(`(async()=>{const s=await import('./js/ui.js');s.setDoc(${JSON.stringify(s0)});})()`);await A.load();
  // ready-made names follow the language, typed ones stay
  await A.ev(`localStorage['chomik-look']=JSON.stringify({...JSON.parse(localStorage['chomik-look']||'{}'),lang:'sk'})`);await A.load();ok('names follow the language',await A.ev(`[...document.querySelectorAll('.row [data-p=n]')].some(x=>x.value=='Jedlo')`));await A.ev(`localStorage['chomik-look']=JSON.stringify({...JSON.parse(localStorage['chomik-look']),lang:'en'})`);await A.load();

  // ways back: the arrow goes one step, the cross closes everything, and a closed window stays closed
  {const at=()=>A.ev("location.hash.slice(1)+(document.querySelector('#win[open]')?' open':'')");await A.go('month');const n=await at();
  await A.ev("document.querySelector('.row [data-item^=bills]').click()");await zz(200);await A.click('#win [data-icon]');await zz(200);ok('back: two windows deep',await at(),'icons open');
  await A.click('#win [data-prev]');await zz(200);ok('back: one step',await at(),'item open');await A.click('#win [data-shut]');await zz(200);ok('back: closed',await at(),n);
  await A.ev("document.querySelector('.row [data-topay]').click()");await zz(200);await A.click('.bkl');await zz(200);ok('back: from the payments to the month',await at(),n)}

  // recap
  await A.go('month');const keep=await A.ev(`localStorage.chomik`),wa=async bal=>{await A.ev(`{const d=JSON.parse(localStorage.chomik);d.set.bal=${bal};localStorage.chomik=JSON.stringify(d)}`);await A.load();return A.text('.wa,.top.neg')};
  {await A.ev(`{const d=JSON.parse(localStorage.chomik),m=d.months['2026-12'];m.in=[{id:'s',n:'Salary',a:1000,f:'monthly',d:d.set.pay}];m.bills=[];m.spend=[];m.save=[];localStorage.chomik=JSON.stringify(d)}`);
  const at=`at:'2026-12-27',o:0`;ok('left to spend: no balance, the plan',/€1,000\.00/.test(await wa('undefined')));const c4=await wa(`{a:400,${at}}`);ok('left to spend: never more than the account',/€400\.00/.test(c4)&&/in your account/.test(c4));ok('left to spend: a full account keeps the plan',/€1,000\.00/.test(await wa(`{a:5000,${at}}`)));}
  await A.ev(`localStorage.chomik=${JSON.stringify(keep)}`);await wa(`{a:99999,at:'2026-12-27',o:0}`);await A.go('month');const l0=await A.text('.wa strong');await A.go('recap');await zz(400);await A.pic('11-recap');
  const lNov=await A.text('#win .big');await A.click('#win input[value=carry]');await A.click('text=Done');await A.click('text=Go to December');
  const f=s=>+s.replace(/[^\d.]/g,'');ok('carried over',Math.abs(f(await A.text('.wa strong'))-f(l0)-f(lNov))<.01);ok('the note is gone',await A.text('.note'),null);
  await A.go('settings');await A.pic('12-settings');await change('[data-set=cur]','CZK');ok('six currencies',await A.ev(`[...document.querySelectorAll('[data-set=cur] option')].map(o=>o.value).join()`),'EUR,USD,GBP,CZK,PLN,CAD');ok('another currency',/Kč/.test(await A.text('.wa strong')));await change('[data-set=cur]','EUR');

  // a new month arrives while the app is open
  await A.go('month');await A.ev(`window.shiftDays=20;dispatchEvent(new Event('focus'))`);await zz(300);ok('payday: a new month',await A.text('h1'),'January');ok('bills start unticked',await A.ev(`[...document.querySelectorAll('.row [data-p=paid]')].some(x=>x.checked)`),false);
  // light, unsafe names
  await A.load();await A.ev(`{const d=JSON.parse(localStorage.chomik);d.months['2026-12'].in[0].n='<img src=x onerror=window.bad=1>"\\'';d.months['2026-12'].bills[0].id='"><b>';localStorage.chomik=JSON.stringify(d)}`);await A.load();for(const p of ['month','pays','year','goals','ahead','whatif','subs','recap'])await A.go(p);ok('names can’t run code',await A.ev('window.bad??null'),null);
  await A.go('pays');{const f=()=>A.ev(`[...document.querySelectorAll('.pgr')].find(g=>/Food/.test(g.querySelector('h2').textContent))?.querySelectorAll('[data-payed]').length??0`),was=await f();await A.set('[data-quick]','lidl 25');await A.click('[data-qadd]');await zz(300);ok('payments: lidl is under Food',[await f()-was,await A.ev('location.hash')],[1,'#pays']);await A.pic('17-payments');await A.click('#toast button');ok('payments: Undo',await f(),was)}
  ok('payments: paid bills have their own card',await A.ev(`document.querySelectorAll('.pgr.pb .pl button').length==JSON.parse(localStorage.chomik).months['2026-12'].bills.filter(r=>r.paid&&r.a).length`));await A.go('month');await A.click('.row:has([data-g="spend"][value="Food"]) .ri');ok('the icon of a row opens its payments',await A.ev(`location.hash+document.querySelectorAll('.pgr').length`),'#pays1');
  await A.go('month');await A.click('nav .more');await A.pic('18-menu');await A.click('[data-theme-sw]');await A.pic('19-light');await A.go('ahead');await A.pic('19b-light-ahead');
  };

  // the smaller tools: tips, prices, jar, wishes, no pay, no-spend days, bank file, history, paper
  const tools=async()=>{const A=globalThis.A3=await device();await A.load();const change=(s,v)=>A.ev(`{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('change',{bubbles:true}))}`).then(()=>zz(200));
  await A.click('text=Start');await A.click('[data-suskip]');await A.go('settings');await A.click('[data-simple=""]');await A.go('month');ok('tip: pay first',await A.text('.tip'),'Start here: type your pay');await A.pic('30-tip');
  await A.set(R('in','Salary','a'),'2400');ok('tip: then the rent',await A.text('.tip'),'Now your rent');await A.set(R('bills','Rent','a'),'780');ok('tip: then spending',await A.text('.tip'),'What did you spend so far?');await A.set(R('spend','Food','a'),'60');ok('tips are gone',await A.text('.tip'),null);
  await A.ev(`{const m=(net,food,paid)=>({in:[{id:'s',n:'Salary',a:2400,d:15},{id:'w',n:'Side work',a:320,d:20}],bills:[{id:'r',n:'Rent',a:780,d:2,p:1,paid},{id:'e',n:'Electricity',a:64,d:5,p:1,paid},{id:'n',n:'Netflix',a:net,d:24,paid:true},{id:'sp',n:'Spotify',a:11.99,d:17,paid:true},{id:'i',n:'Internet',a:29,d:20,paid:true},{id:'c',n:'Car insurance',a:420,d:28,m:12,f:'yearly',p:1},{id:'t',n:'Holiday home tax',a:120,d:1,m:6,f:'yearly',p:1}],spend:[{id:'f',n:'Food',a:food,l:380,p:1},{id:'b',n:'Transport',a:34,l:90,p:2},{id:'u',n:'Fun',a:52,l:100,p:3},{id:'o',n:'Eating out',a:58,l:120,p:3}],save:[{id:'g',n:'Rainy day fund',a:200,p:2},{id:'h',n:'Summer trip',a:150,p:3},{id:'l',n:'Car loan',a:160,p:1}]});localStorage.chomik=JSON.stringify({set:{cur:'EUR',pay:15},months:{'2026-10':m(11.99,310,true),'2026-11':m(11.99,290,true),'2026-12':m(13.99,168,false)},goals:{g:{kind:'rain',start:1900},h:{kind:'save',target:1200},l:{kind:'loan',start:3200,at:'2026-11',rate:6}}});localStorage.removeItem('chomik-days')}`);await A.load();
  ok('a new price is shown',await A.text('.row:has([value=Netflix]) .chg'),'€2.00');await A.click('.fr [data-free="2026-12-26"]');await A.click('.fr [data-free="2026-12-25"]');ok('no-spend days',await A.text('.fr+p'),'2 this month, 2 in a row.');await A.pic('31-month');
  await A.click('[data-view=cal]');await A.click('.cal [data-free="2026-12-20"]');ok('no-spend day in the calendar',(await A.doc()).free['2026-12-20'],1);await A.pic('32-calendar');await A.click('[data-view=list]');
  await A.go('goals');ok('jar',/€420 of €420.*€70 of €120/.test(await A.ev(`[...document.querySelectorAll('.jr')].map(x=>x.textContent).join(' ')`)));
  for(const [n,a] of [['New bike','650'],['Headphones','180'],['Sofa','1900']]){await A.click('[data-wadd]');await A.c('Input.insertText',{text:n});await A.ev('document.activeElement.blur()');await zz(80);const id=(await A.doc()).wish.at(-1).id;await A.set(`[data-wish="${id}"][data-wp=a]`,a)}
  ok('wishes get a month',await A.ev(`[...document.querySelectorAll('.ws>span:nth-child(3)')].map(x=>x.textContent).join()`),await A.ev(`import('./js/core.js').then(C=>C.wishes(JSON.parse(localStorage.chomik)).map(({n})=>n?C.title(C.shift('2026-12',n))+' '+C.shift('2026-12',n).slice(0,4):'This month').join())`));
  await A.pic('33-goals');await A.ev(`document.querySelector('.ws').scrollIntoView()`);await A.pic('33b-wishes');
  await A.ev(`document.querySelector('.ws:nth-of-type(2) .grip').focus()`);await A.key('ArrowUp');const wid=(await A.doc()).wish[0];await A.click(`[data-wbuy="${wid.id}"]`);ok('bought: it is spending now',(await A.doc()).months['2026-12'].spend.at(-1).n,wid.n);await A.click('#toast button');ok('and Undo takes it back',(await A.doc()).wish.length,3);
  await A.go('whatif');ok('no pay: how long',/would last .* months/.test(await A.ev(`document.querySelector('aside').textContent`)));await A.click('[data-nopay]');ok('no pay: tried',/^−/.test(await A.text('aside .top strong')));await A.pic('34-nopay');
  await A.go('subs');ok('price in subscriptions',/up €2.00 since December/.test(await A.ev(`document.querySelector('tbody').textContent`)));await A.pic('35-subs');
  // a bank file, in the old Windows letters
  await A.go('bank');await A.ev(`{const t='D\\xe1tum;Suma;Mena;N\\xe1zov\\r\\n15.12.2026;2 410,00;EUR;ACME MZDA\\r\\n16.12.2026;-54,20;EUR;LIDL 0123 BRATISLAVA\\r\\n18.12.2026;-31,80;EUR;LIDL 0456 KO\\x8aICE\\r\\n19.12.2026;-9,40;EUR;BOLT.EU RIDE\\r\\n20.12.2026;-29,00;EUR;ORANGE INTERNET\\r\\n21.12.2026;-24,50;EUR;PIZZERIA NAPOLI\\r\\n22.12.2026;-39,00;EUR;KVETY U ANNY\\r\\n23.12.2026;-66,00;EUR;ELEKTRINA ZSE\\r\\n01.09.2026;-5,00;EUR;STARE';const b=Uint8Array.from(t,c=>c.charCodeAt());HTMLInputElement.prototype.click=function(){Object.defineProperty(this,'files',{value:[new File([b],'v.csv')]});this.onchange()}}`);
  await A.pic('36-bank-open');await A.click('[data-file=bank]');await A.until(`document.querySelector('.bp')`);ok('bank: letters are right',await A.ev(`document.querySelector('.bk').textContent.includes('KOŠICE')`));await A.pic('37-bank');
  ok('bank: guesses',await A.ev(`[...document.querySelectorAll('.bp select')].map(s=>s.value).join()`),'bills:e,,spend:o,bills:i,spend:b,spend:f,spend:f,in:s');
  await change('.bp [data-bk="1"]','new');await A.click('[data-bankadd]');const m=(await A.doc()).months['2026-12'];ok('bank: added',[m.spend[0].a,m.spend.at(-1).n,m.spend.at(-1).a,m.bills[1].a,m.bills[1].paid,m.in[0].a],[254,'Kvety U Anny',39,66,true,2410]);
  await A.go('bank');await A.click('[data-file=bank]');await A.until(`document.querySelector('.bp')`);ok('bank: never twice',await A.ev(`document.querySelectorAll('.bp.done').length`),8);await A.go('month');
  // the next day: history, and back
  await A.ev('window.shiftDays=1');await A.set(R('bills','Rent','a'),'800');await A.click(R('bills','Rent','paid'),{wait:700});await A.go('history');ok('history: two days',await A.ev(`[...document.querySelectorAll('.hs h2')].map(x=>x.firstChild.textContent).join()`),'Today,Yesterday');ok('history: what changed',/Rent: €780.00 to €800.00/.test(await A.text('.hs')));await A.pic('38-history');
  await A.click('[data-back]');ok('history: back',(await A.doc()).months['2026-12'].bills[0].a,780);await A.click('#toast button');ok('history: and Undo',(await A.doc()).months['2026-12'].bills[0].a,800);
  // paper, rows, the wallet
  await A.ev(`dispatchEvent(new Event('beforeprint'))`);await A.size(760,1075);await A.c('Emulation.setEmulatedMedia',{media:'print'});ok('paper: only the month',await A.ev(`getComputedStyle(document.querySelector('#app')).display+document.querySelectorAll('#paper table').length`),'none4');await A.pic('39-paper');await A.c('Emulation.setEmulatedMedia',{media:''});await A.size(1440,900);
  await A.go('settings');await A.click('[data-roomy="1"]');await A.pic('40-settings');await A.go('month');ok('roomy rows',await A.ev(`document.querySelector('.row').offsetHeight>=44`));await A.pic('41-roomy');await A.go('settings');await A.click('[data-roomy=""]');await A.go('month');
  const box=()=>A.ev(`{const b=document.querySelector('.wl').getBoundingClientRect();({x:0,y:0,width:b.width,height:b.height,l:b.left})}`);for(const [i,a] of [['0','1700'],['1','1900'],['2','2400'],['3','4400']]){await A.set(R('in','Salary','a'),a);ok('wallet '+i,await A.ev(`!!document.querySelector('.wa.w${i}')`));await A.pic('42-wallet-'+i)}
  await A.click('nav .more');await A.pic('43-menu');await A.click('[data-theme-sw]');await A.set(R('in','Salary','a'),'2400');await A.pic('44-light');await A.go('goals');await A.pic('44b-light-goals');
  await A.size(390,844,true);await A.go('month');await A.pic('45-phone-light');await A.go('settings');ok('phone: every choice in Settings has its words',await A.ev(`[...document.querySelectorAll('#win .seg span')].every(x=>x.offsetWidth>10)&&document.querySelectorAll('#win .seg span').length`),8);await A.go('month');ok('phone: one … button',await A.ev(`[...document.querySelectorAll('[popovertarget]')].filter(x=>x.offsetParent).length`),1);await A.click('nav .more');await A.pic('45b-phone-menu');await A.click('#menu [data-view=prio]');ok('phone: the views are in it',await A.ev(`!!document.querySelector('.v-prio')`));await A.click('nav .more');await A.click('#menu [data-view=list]');await A.click('[data-fold=bills]');ok('phone: a card opens',await A.ev(`!!document.querySelector('.row:has([value=Rent])').offsetParent`));await A.pic('46-phone-open');await A.click('[data-fold=bills]');ok('phone: and closes',await A.ev(`!document.querySelector('.row:has([value=Rent])').offsetParent`));
  await A.click('nav .more');await A.click('[data-theme-sw]');await zz(200);await A.ev('document.querySelector("#menu").hidePopover()').catch(()=>{});await A.pic('47-phone');await A.go('goals');await A.ev(`document.querySelector('.jr').scrollIntoView({block:'center'})`);await A.pic('48-phone-goals');
  };

  // accounts: two devices
  const accounts=async()=>{const A=globalThis.A2=await device();await A.load();
  await A.ev(`{const m=(f,x)=>({in:[{id:'s',n:'Salary',a:2400,d:15},{id:'w',n:'Side work',a:320,d:20}],bills:[{id:'r',n:'Rent',a:780,d:2,p:1,paid:x},{id:'e',n:'Electricity',a:64,d:5,p:1,paid:x}],spend:[{id:'f',n:'Food',a:f,l:380,p:1},{id:'t',n:'Transport',a:74,l:90,p:2},{id:'u',n:'Fun',a:52,l:100,p:3}],save:[{id:'g',n:'Summer trip',a:150,p:3},{id:'l',n:'Car loan',a:160,p:1}]});localStorage.chomik=JSON.stringify({set:{cur:'EUR',pay:15,bal:{a:1500,at:'2026-12-27'}},months:{'2026-10':m(310,true),'2026-11':m(290,true),'2026-12':m(268,false)},goals:{g:{kind:'save',target:1200},l:{kind:'loan',start:3200,at:'2026-12',rate:6}}})}`);await A.load();
  await A.go('account');await A.click('text=Make an account');await A.pic('13-account');
  const me='peter'+Date.now().toString(36).slice(-6),you='anna'+Date.now().toString(36).slice(-6);
  await A.type('[name=name]',me);await A.type('[name=pass]','hamster in a wallet');await A.key('Enter');
  await A.until(`document.querySelector('.code')`);const code=await A.text('.code');await A.pic('14-code');await A.click('text=I have it');
  await A.until(`JSON.parse(localStorage['chomik-account']).v>0`,'the first upload');
  const B=await device(390,844);await B.size(390,844,true);await B.load();await B.pic('20-phone-start');await B.go('account');
  await B.type('[name=name]',me.toUpperCase());await B.type('[name=pass]','wrong password');await B.key('Enter');await B.until(`document.querySelector('[role=alert]')`);
  ok('wrong password',await B.text('[role=alert]'),'The name or the password is not right.');
  await B.type('[name=pass]','hamster in a wallet');await B.key('Enter');await B.until(`document.querySelector('.wa')`);
  ok('the second device has the budget',await B.text('.wa strong'),await A.text('.wa strong'));await zz(1500);await B.pic('21-phone-month');
  // both change something at the same time
  const both=()=>Promise.all([A,B].map(d=>d.ev(`dispatchEvent(new Event('focus'))`)));
  await A.set(R('spend','Food','a'),'300');await B.set(R('spend','Transport','a'),'80');
  await A.click('[data-add=spend]');await A.c('Input.insertText',{text:'Gifts'});await A.ev('document.activeElement.blur()');
  await zz(1800);await both();await zz(1200);await both();await zz(1200);
  const pick=async d=>(await d.doc()).months['2026-12'].spend.map(r=>r.n+r.a).join();
  ok('both changes are on both devices',[await pick(A),await pick(B)].every(x=>/Food300/.test(x)&&/Transport80/.test(x)&&/Gifts0/.test(x)));
  // offline
  await B.c('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await B.set(R('spend','Fun','a'),'70');await zz(1800);ok('offline: kept on the device',/Fun70/.test(await pick(B)));
  await B.c('Page.reload');await zz(1500);ok('offline: the app still opens',await B.ev(`!!document.querySelector('.wa')`));
  await B.c('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await zz(300);await both();await zz(2000);await both();await zz(1500);ok('back online: it arrives',/Fun70/.test(await pick(A)));
  for(const p of ['pays','year','goals','ahead','whatif','subs']){await B.go(p);await B.pic('22-phone-'+p)}

  // sharing
  const C=await device();await C.load();await C.click('text=Start');await C.click('[data-suskip]');await C.pic('15-empty');await C.click('[data-add=in]');await C.c('Input.insertText',{text:'Annas pay'});await C.ev('document.activeElement.blur()');
  await C.go('account');await C.click('text=Make an account');await C.type('[name=name]',you);await C.type('[name=pass]','another long one');await C.key('Enter');await C.click('text=I have it');await zz(800);
  await A.go('settings');await A.ev(`navigator.clipboard.writeText=async t=>{window.link=t}`);await A.click('[data-invite]');await A.until('window.link');const link=await A.ev('link');
  await C.load(link.split('/').pop());await C.pic('16-join');await C.click('text=Join');await C.until(`document.querySelector('[value="Side work"]')`);ok('the partner sees the shared budget',await C.text('.wa strong')!=null);
  await C.set(R('in','Side work','a'),'400');await zz(1800);await both();await zz(1500);ok('the partner’s change arrives',(await A.doc()).months['2026-12'].in.find(r=>r.n=='Side work').a,400);
  // who paid what
  await A.go('month');await A.click(R('bills','Rent','n'));await A.click('.row.open [data-om]');await A.ev(`{const e=document.querySelector('.row.open [data-p=by]');e.value='${me}';e.dispatchEvent(new Event('change',{bubbles:true}))}`);await A.ev('document.activeElement.blur()');await zz(150);if(!(await A.doc()).months['2026-12'].bills.find(r=>r.n=='Rent').paid)await A.click(R('bills','Rent','paid'),{wait:700});ok('who owes whom',await A.text('.ow'),you+' owes you€390.00');await A.pic('17b-owes');
  await zz(1800);await C.ev(`dispatchEvent(new Event('focus'))`);await C.until(`document.querySelector('.ow')`);ok('the partner sees it too',await C.text('.ow'),'You owe '+me+'€390.00');
  await A.go('settings');await A.until(`document.querySelector('[data-kick]')`);await A.pic('17-shared');await A.click('[data-kick]');await zz(600);await C.ev(`dispatchEvent(new Event('focus'))`);await C.until(`document.querySelector('[value="Annas pay"]')`,'the own budget to come back');
  ok('removed: own budget is back',await C.ev(`!document.querySelector('[value="Side work"]')`));
  await C.load(link.split('/').pop());await C.click('text=Join');await C.until(`document.querySelector('[role=alert]')`);ok('an invite works once',/used already/.test(await C.text('[role=alert]')));

  // forgot the password, sign out, delete
  await A.go('month');await zz(300);await A.go('account');await A.click('[data-out]');await A.until(`document.querySelector('.wel')`);ok('signed out: the device is empty',await A.ev(`localStorage.chomik??null`),null);
  await A.go('account');await A.click('text=I forgot my password');await A.type('[name=name]',me);await A.type('[name=code]',code);await A.type('[name=pass]','a brand new password');await A.key('Enter');await A.until(`document.querySelector('.code')`);
  ok('a new code',await A.text('.code')!=code);await A.click('text=I have it');await A.until(`document.querySelector('.wa')`);
  await B.ev(`dispatchEvent(new Event('focus'))`);await B.until(`!localStorage['chomik-account']`,'the other device to be signed out');ok('the old password’s devices are out',true);
  await A.go('account');await A.type('[name=pass]','a brand new password');await A.click('text=Delete my account');await A.until(`!localStorage['chomik-account']`);ok('account gone, rows stay',(await A.doc()).months['2026-12'].in.length>0);

  };
  await Promise.all([pages(),accounts(),tools()]);
  assert.deepEqual(errs,[],'errors on the page');console.log('\napp: all good');
}catch(e){if(PICS){await globalThis.A?.pic('failed');await globalThis.A2?.pic('failed2');await globalThis.A3?.pic('failed3')};console.log('FAILED '+e.message,process.env.DUMP?JSON.stringify(await globalThis.A?.doc()):'');if(errs.length)console.log(errs);process.exitCode=1}
finally{await cdp('Browser.close').catch(()=>{});chrome.kill()}
process.exit();
