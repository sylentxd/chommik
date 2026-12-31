// The html of every page. Reads the budget, never changes it.
import * as C from './core.js';
import {S,look,some,esc,eur,eur0,num,M,sign,mon,cur_,days} from './ui.js';
import {mark,word,brand,ic,ICN} from './art.js';
import {acc,status,behind} from './sync.js';
import {L,LANGS,lang,MN,M3,WD,title,short,longDay,day,dateOf,range,nm,ready} from './lang.js';
const {GROUPS,PER,sum,per,left}=C,each=(o,f)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,f(v)]));
const T=each(C.T,L),PR=each(C.PR,l=>l.map(x=>L(x))),KINDS=each(C.KINDS,L),EARLY=each(C.EARLY,L),CURS=C.CURS;
const doc=()=>S.doc,isCur=()=>S.key==cur_(),past=()=>S.key<cur_();
export const ham=(h=52)=>mark(h);
const track=(p,o,aim)=>`<div class="track ${o?'over':''}"><i style="width:${Math.max(0,Math.min(100,p))}%"></i>${aim?`<b style="left:${aim}%"></b>`:''}</div>`;
const opts=(l,v)=>Object.entries(l).map(([k,n])=>`<option value="${k}" ${k==v?'selected':''}>${esc(n)}</option>`).join('');
const people=()=>acc?.members?.length>1?acc.members:[],who=(n,a='You')=>n==acc?.name?a:esc(n);
const monthYear=n=>{const k=C.shift(cur_(),n);return `${title(k)} ${k.slice(0,4)}`};

/* ---- rows ---- */
const lvl=r=>r.p||3;
const simple=()=>!!look.simple;
const icon=(g,r)=>ic(r.i||C.cat(r.n)||(g=='in'?'work':g=='save'?'umb':'tag'));
const pm=(g,r)=>`<button class="pm p${lvl(r)}" data-pr="${g}:${r.id}" title="${L`${PR[lvl(r)][0]}. Click to change`}" aria-label="${esc(nm(r))}: ${L`${PR[lvl(r)][0]}. Click to change`}">${ic('p'+lvl(r))}</button>`;
// a brand-new budget: one tip at a time, next to the row it is about
function hint(){
  const m=mon();if(!isCur()||Object.keys(doc().months).length>1)return null;
  const any=g=>m[g].some(r=>r.a),t=(g,say)=>m[g][0]&&{g,id:m[g][0].id,say};
  return !any('in')?t('in',L('Start here: type your pay')):!any('bills')?t('bills',L('Now your rent')):!any('spend')?t('spend',L('What did you spend so far?')):null;
}
function detail(g,r){
  const h=hint();if(h?.g==g&&h.id==r.id)return `<span class="de"><span class="tip">${h.say}</span></span>`;
  if(g=='spend'){if(!r.l)return `<span class="de">${r.f=='once'||S.key<cur_()?'':`<button class="lnk setl" data-lim="${r.id}">${ic('plus')}${L('Set a limit')}</button>`}${people().includes(r.by)?`<span>${L`${who(r.by)} paid`}</span>`:''}</span>`;const o=r.a>r.l,q=C.fast(doc(),S.key,r),n=C.daysLeft(doc(),S.key);return `<span class="de ${o?'bad':q?'near':''}">${track(r.a/r.l*100,o)}${o?`<span class="warn">${ic('warn')}${L`${M(r.a-r.l,eur0)} over`}</span>`:q?`<span class="warn" title="${L('At this pace it runs out before payday.')}">${L`${M(r.l-r.a,eur0)} for ${n} {1|day|days}`}</span>`:`<span>${L`${M(r.l-r.a,eur0)} left`}</span>`}</span>`}
  const p=[];
  if(g!='save'&&r.d&&r.f!='weekly')p.push(r.f=='yearly'&&r.m?short(new Date(2026,r.m-1,r.d)):dateOf(doc(),S.key,r.d));
  if(r.f=='once')p.push(L('once'));else if(r.f!='monthly')p.push(L`${L(r.f)}, ${M(per(r),eur0)} a month`);
  if(g=='bills'&&r.auto)p.push(`<span class="auto" title="${L('Pays itself')}">${ic('subs')}</span>`);
  if(r.est)p.push(L('estimate'));
  const c=g=='bills'&&C.price(doc(),S.key,r);if(c&&c.since>=C.shift(S.key,-1))p.push(`<b class="chg ${c.by>0?'':'dn'}" title="${look.hide?'':L`It was ${esc(eur(c.was))} before ${title(c.since)}`}">${ic(c.by>0?'up':'down')}${M(Math.abs(c.by))}</b>`);
  if(g=='bills'&&people().includes(r.by)&&r.paid)p.push(L`${who(r.by)} paid`);
  if(g=='save'){const x=C.goal(doc(),r.id);if(x.kind=='loan')p.push(x.start?L`${M(C.owed(doc(),r.id),eur0)} left to pay`:L('loan'));else if(x.target)p.push(L`${M(C.saved(doc(),r.id),eur0)} of ${M(x.target,eur0)}`);else if(r.id=='sav')p.push(L`${M(C.saved(doc(),r.id),eur0)} saved`)}
  return `<span class="de">${p.map(x=>`<span>${x}</span>`).join('')}</span>`;
}
const grip=(k,c='')=>`<button class="grip ${c}" data-grip ${k} ${c?'tabindex="-1"':''} aria-label="${L('Move')}" title="${L('Drag to move')}">${ic('grip')}</button>`;
function row(g,r){
  const k=`data-g="${g}" data-id="${r.id}"`,b=g=='bills',day=(g=='in'||b||g=='save'&&C.goal(doc(),r.id).kind=='loan')&&r.f!='weekly',tick=b&&!(r.f=='yearly'&&r.m&&C.due(doc(),S.key,{...r,d:r.d||doc().set.pay})==null);
  // what is needed rarely waits behind "More"; a single thing needs no button
  const rest=[b?`<label><input type="checkbox" class="tick" ${k} data-p="chg" ${r.chg?'checked':''}>${L('amount changes')}</label>${r.f=='weekly'?'':`<label><input type="checkbox" class="tick" ${k} data-p="auto" ${r.auto?'checked':''}>${L('pays itself')}</label>`}`:'',
    (b||g=='spend')&&people().length?`<label>${L('paid by')} <select ${k} data-p="by"><option value="">${L('shared money')}</option>${people().map(n=>`<option value="${esc(n)}" ${r.by==n?'selected':''}>${who(n,L('me'))}</option>`).join('')}</select></label>`:'',
    g=='save'?`<select data-goal="${r.id}" data-gp="kind" aria-label="${L('What it is')}">${opts(KINDS,C.goal(doc(),r.id).kind)}</select>`:'',
    `<button class="lnk" data-item="${g}:${r.id}">${ic('year')}${r.log?L`${r.log.length} {0|payment|payments}`:L('Past months')}</button>`].filter(Boolean);
  return `<div class="row" data-k="${g}:${r.id}">${tick?`<input type="checkbox" class="tick" ${k} data-p="paid" ${r.paid?'checked':''} aria-label="${L`${esc(nm(r))} paid`}">`:'<span></span>'}<button class="ri" ${g=='spend'?`data-topay="${r.id}"`:`data-item="${g}:${r.id}"`} title="${g=='spend'?L('See the payments'):L('See past months')}" aria-label="${esc(nm(r))}: ${g=='spend'?L('See the payments'):L('See past months')}">${icon(g,r)}</button><input class="n" ${k} data-p="n" value="${esc(nm(r))}" maxlength="80" placeholder="${L('Name')}" aria-label="${L('Name')}"><input class="a ${r.est?'est':''}" ${k} data-p="a" inputmode="decimal" value="${num(r.a)}" aria-label="${L('Amount')}">${g=='in'||simple()?'<span class="pm"></span>':pm(g,r)}${detail(g,r)}<span class="op">${
    g=='spend'?`<label>${L('Limit')} <input class="sm num" ${k} data-p="l" value="${r.l||''}" inputmode="decimal"></label>`:`<select ${k} data-p="f" aria-label="${L('How often')}">${Object.keys(PER).map(f=>`<option value="${f}" ${f==r.f?'selected':''}>${L(f)}</option>`).join('')}</select>`}${
    day?`<label>${L('day')} <input class="sm num" ${k} data-p="d" value="${r.d||''}" inputmode="numeric"></label>`:''}${
    day&&r.f=='yearly'?`<select ${k} data-p="m" aria-label="${L('Month it is due')}">${MN.map((n,i)=>`<option value="${i+1}" ${r.m==i+1?'selected':''}>${M3[i]}</option>`).join('')}</select>`:''}${
    `<button class="lnk" data-icon="${g}:${r.id}">${icon(g,r)}${L('Icon')}</button>`+(rest.length<2?rest[0]:`${S.om==g+':'+r.id?rest.join(''):''}<button class="lnk om" data-om ${k} aria-expanded="${S.om==g+':'+r.id}">${S.om==g+':'+r.id?L('Less'):L('More')}</button>`)}<span class="mv">${grip(k)}<button data-del ${k} aria-label="${L('Remove row')}" title="${L('Remove')}">${ic('trash')}</button></span></span>${grip(k,'side')}</div>`;
}
export const shut=g=>!hint()&&(look.fold?.[g]??g!='spend');
const sec=(g,drag)=>`<section class="${shut(g)?'shut':''}" data-card="${g}"><div class="gh" ${drag?`title="${L('Drag to another card to swap them')}"`:''}>${drag?`<span class="grip side">${ic('grip')}</span>`:''}${ic(g)}<h2>${T[g]}<span class="chev">${ic('p3')}</span></h2><button class="fold" data-fold="${g}" aria-expanded="${!shut(g)}" aria-label="${T[g]}"></button>${M(sum(mon(),g))}</div>${mon()[g].map(r=>row(g,r)).join('')}<button class="add" data-add="${g}">${ic('plus')}${L('Add a row')}</button></section>`;

/* ---- frame ---- */
export const NAV=[['month',L('Month')],['pays',L('Payments')],['year',L('Year')],['goals',L('Goals')],['ahead',L('Ahead')],['whatif',L('What if')],['subs',L('Subscriptions')]];
// the simple view shows only these pages
export const EASY=['month','pays','goals'];
export const nav=p=>`<nav aria-label="${L('Pages')}">${brand(32)}${NAV.map((x,i)=>[...x,i]).filter(([k])=>!simple()||EASY.includes(k)||p==k).map(([k,n,i])=>`<a href="#${k}" class="${p==k?'on':''} ${i>3?'x':''}" ${p==k?'aria-current="page"':''}>${ic(k)}<span>${n}</span></a>${k=='pays'?`<button class="plus" data-plus aria-label="${L('I just spent')}">${ic('plus')}</button>`:''}`).join('')}<button class="more" popovertarget="menu">${ic('more')}<span>${L('More')}</span></button></nav>`;
const eye=()=>`<button class="b eye" data-hide aria-label="${look.hide?L('Show amounts'):L('Hide amounts')}" title="${look.hide?L('Show amounts'):L('Hide amounts')}">${ic(look.hide?'eyeoff':'eye')}</button>`;
const find=c=>`<button class="find ${c}" data-search aria-label="${L('Search')}">${ic('search')}<span>${L('Search')}</span><kbd>${L('Ctrl K')}</kbd></button>`;
const bk=(c='')=>`<button class="b bck ${c}" data-prev aria-label="${L('Back')}" title="${L('Back')}">${ic('back')}</button>`;
// a line under the title that leads back
const bkl=(k,n)=>`<button class="bkl" data-${k}>${ic('back')}${L`Back to ${n}`}</button>`;
const head=(n,sub)=>`<header>${sub?bk('ph'):''}<h1>${n}</h1>${find('push')}${eye()}</header>`;
export function menu(p){
  const l=document.documentElement.dataset.theme=='light',prev=doc()?.months[C.shift(cur_(),-1)];
  const say=!acc?L('Saved on this device'):status=='offline'?L('Offline. Syncs when you are back'):status?L('Not synced'):behind()?L('Saving…'):L('Saved and synced');
  const seen=simple()||p!='month'?'':`<div class="mv4 ph" role="group" aria-label="${L('View')}">${VIEWS.map(([k,i,n])=>`<button class="${k==look.view?'on':''}" data-view="${k}" aria-pressed="${k==look.view}">${ic(i)}<span>${n}</span></button>`).join('')}</div>`;
  return seen+`<a href="#account">${ic('user')}<span>${acc?esc(acc.name):L('Sign in')}<small>${say}</small></span></a>`+[...(simple()?[]:[['ahead','ahead',L('Ahead'),''],['whatif','whatif',L('What if'),''],['subs','subs',L('Subscriptions'),'']]),...(prev?[['recap','year',L('Month recap'),'']]:[]),['bank','bank',L('Add from the bank'),''],['history','clock',L('History'),''],['settings','gear',L('Settings'),'']].map(([h,k,n,c])=>`<a class="${c}" href="#${h}">${ic(k)}${n}</a>`).join('')+`<button data-simple="${simple()?'':1}">${ic(simple()?'rows':'ok')}${simple()?L('Show everything'):L('Simple view')}</button><button data-print>${ic('print')}${L`Print ${title(S.key)}`}</button><button data-theme-sw>${ic(l?'moon':'sun')}${l?L('Dark mode'):L('Light mode')}</button>`;
}

/* ---- month: side column ---- */
// how the hamster feels: a goal reached this month, plenty left, enough, or nearly nothing
function mood(q){
  const won=isCur()&&mon().save.some(r=>{const g=C.goal(doc(),r.id),v=per(r);if(v<=0)return false;if(g.kind=='loan')return g.start>0&&C.owed(doc(),r.id)<.005;const s=C.saved(doc(),r.id);return g.target>0&&s>=g.target&&s-v<g.target});
  return won?'cheer':q>=.2?'glad':q>=.06?'fine':'worry';
}
const line=d=>`<path d="${d}" fill="none" stroke="#062E33" stroke-width="4" stroke-linecap="round"/>`;
const EYES='<circle cx="76" cy="60" r="7" fill="#062E33"/><circle cx="124" cy="60" r="7" fill="#062E33"/>',PINK='<ellipse cx="62" cy="74" rx="8" ry="5" fill="#ff8f6b" opacity=".6"/><ellipse cx="138" cy="74" rx="8" ry="5" fill="#ff8f6b" opacity=".6"/>';
const FACE={
  cheer:[line('M68 62q8-10 16 0M116 62q8-10 16 0'),PINK+'<path d="M87 78h26q-2 14-13 14t-13-14z" fill="#7a2e1d"/>'],
  glad:[EYES,PINK+line('M89 80q11 10 22 0')],
  fine:[EYES,line('M92 82q8 4 16 0')],
  worry:[EYES,line('M64 49l14-6M136 49l-14-6M91 86q9-8 18 0')+'<path d="M147 40q8 11 0 15q-8-4 0-15z" fill="#7cc7ee"/>'],
};
const ARMS='<g class="arms" fill="#FFB45C"><rect x="22" y="34" width="22" height="80" rx="11" transform="rotate(-14 33 110)"/><rect x="156" y="34" width="22" height="80" rx="11" transform="rotate(14 167 110)"/></g><g class="conf"><circle cx="30" cy="16" r="4" fill="#FFD23F"/><circle cx="172" cy="14" r="4" fill="#5ccb95"/><rect x="58" y="4" width="7" height="7" rx="2" fill="#62b4ea" transform="rotate(20 61 7)"/><rect x="136" y="2" width="7" height="7" rx="2" fill="#ff8f6b" transform="rotate(-25 139 5)"/><circle cx="100" cy="6" r="3.5" fill="#b79cf5"/></g>';
function wallet(){
  const pl=left(mon()),l=C.canSpend(doc(),S.key,mon()),n=C.daysLeft(doc(),S.key),wk=7-(C.clock.now().getDay()+6)%7,inc=sum(mon(),'in'),q=inc?l/inc:0,fat=q>=.4?3:q>=.2?2:q>=.06?1:0; // how full the wallet looks
  const bill=(x,y,a)=>`<g transform="rotate(${a} ${x+45} 120)"><rect x="${x}" y="${y}" width="90" height="90" rx="7" fill="#79c79a" stroke="#4f9f74" stroke-width="3"/><circle cx="${x+45}" cy="${y+21}" r="10" fill="#4f9f74"/></g>`;
  if(l<0&&past())return `<section class="top neg"><h2>${L`${title(S.key)} ended short`}</h2><strong>${M(l)}</strong><p>${L('More went out than came in.')}</p></section>`;
  const sh=l<0&&pl>=0; // the plan is fine, but the account is short
  if(l<0)return `<section class="top neg"><svg class="sad" viewBox="44 14 112 88" aria-hidden="true"><g fill="#FFB45C"><circle cx="66" cy="34" r="14"/><circle cx="134" cy="34" r="14"/><path d="M48 102V72C48 40 70 22 100 22C130 22 152 40 152 72V102Z"/></g>${FACE.worry[0]}<ellipse cx="100" cy="71" rx="7" ry="5" fill="#062E33"/>${FACE.worry[1]}</svg><h2>${sh?L('Not enough for the bills'):L('Too much is planned')}</h2><strong>${M(l)}</strong><p>${sh?L('Your account has less than what is still to pay.'):L('Start with what can wait.')}</p>${sh||look.view=='prio'||simple()?'':`<button class="btn" data-view="prio">${L('Show what to cut')}</button>`}</section>`;
  const md=mood(q);return `<div class="wl ${md}"><svg class="hm" viewBox="0 16 200 104" aria-hidden="true">${fat>2?bill(-52,62,-9)+bill(164,66,8):''}${fat>1?bill(158,78,3):''}${fat?bill(-46,78,-3):''}${md=='cheer'?ARMS:''}<g class="hh"><g fill="#FFB45C"><circle cx="66" cy="34" r="14"/><circle cx="134" cy="34" r="14"/><path d="M48 160V72C48 40 70 22 100 22C130 22 152 40 152 72V160Z"/></g><g class="ey">${FACE[md][0]}</g><path class="cl" d="M69 60q7 6 14 0M117 60q7 6 14 0" fill="none" stroke="#062E33" stroke-width="4" stroke-linecap="round"/><ellipse cx="100" cy="71" rx="7" ry="5" fill="#062E33"/>${FACE[md][1]}</g><g class="zz"><text x="150" y="40">z</text><text x="162" y="28">z</text></g></svg><div class="wa w${fat}"><svg class="pw" viewBox="0 0 200 26" aria-hidden="true"><rect x="54" y="2" width="24" height="22" rx="11" fill="#FFE2BD"/><rect x="122" y="2" width="24" height="22" rx="11" fill="#FFE2BD"/></svg><span>${past()?L('Left over'):L('Left to spend')}</span><strong class="${eur(l).length>11?'long':eur(l).length>8?'mid4':''}">${M(l)}</strong><p>${past()?L`${title(S.key)} is done`:isCur()?L`${M(l/n)} a day until payday`:L`${M(l/n)} a day in ${title(S.key)}`}</p>${isCur()&&wk>1&&wk<n?`<p>${L`${M(l/n*wk)} until Sunday`}</p>`:''}${l<pl?`<p class="wcap">${L('Based on what is in your account.')}</p>`:''}</div></div>`;
}
function coming(){
  const t=C.tod(doc(),S.key),all=mon().bills,l=[...all.map(r=>[r,C.due(doc(),S.key,r)]),...(isCur()?C.loansDue(doc(),mon()).map(r=>[r,C.ord(doc(),S.key,r.d||doc().set.pay),1]):[])].filter(([r,o])=>!r.paid&&o!=null).sort((a,b)=>a[1]-b[1]);
  const nk=C.shift(S.key,1),pay=isCur()?C.monthAt(doc(),nk).in.filter(r=>r.d==doc().set.pay&&r.f=='monthly').reduce((s,r)=>s+r.a,0):0,left_=C.daysLeft(doc(),S.key),end=!isCur()||!all.length?'':`<div class="up payd"><i>${ic('in')}</i><span class="d">${short(C.at(doc(),nk,0))}</span><span class="n"><b>${L('Payday')}</b> <small>${left_==1?L('Tomorrow'):L`in ${left_} {0|day|days}`}</small></span>${pay?`<span class="acc">+${M(pay)}</span>`:''}</div>`;
  if(!l.length)return (all.some(r=>r.paid)?`<div class="happy">${ham()}<span><b>${L('All bills are paid')}</b>${L('Nothing else is due before payday.')}</span></div>`:`<p class="dim">${all.length?L('Nothing is due. Give a bill a day, and it shows up here.'):L('Your bills show up here when they are due.')}</p>`)+(end&&`<div class="tl one1">${end}</div>`);
  return `<div class="tl">`+l.slice(0,5).map(([r,o,ln])=>{const n=isCur()?o-t:past()?-1:9,w=n<0?L('Late'):n==0?L('Today'):n==1?L('Tomorrow'):dateOf(doc(),S.key,r.d);return `<${ln?'div':'label'} class="up">${ln?`<i class="ln">${icon('save',r)}</i>`:`<input type="checkbox" class="tick" data-g="bills" data-id="${r.id}" data-p="paid">`}<span class="d ${n<2?(n<0?'bad':'soon'):''}">${w}</span><span class="n">${esc(nm(r))||L('No name')}${r.auto?` <small>${L('pays itself')}</small>`:''}</span>${M(r.a)}</${ln?'div':'label'}>`}).join('')+(l.length>5?`<p class="dim mr">${L`and ${l.length-5} more`}</p>`:'')+end+'</div>';
}
function owe(){
  const p=people(),{paid,out}=C.settle(mon(),p),any=p.some(n=>paid[n]);
  return !p.length?'':`<section class="ows"><h2>${L('Who owes whom')}</h2>${!any?`<p class="dim">${L('Click a row and pick who paid it. Then you see it here.')}</p>`:out.length?out.map(o=>`<p class="ow"><span>${o.from==acc.name?L`<b>${who(o.from)}</b> owe <b>${who(o.to,L('you'))}</b>`:L`<b>${who(o.from)}</b> owes <b>${who(o.to,L('you'))}</b>`}</span>${M(o.a)}</p>`).join(''):`<p>${L('You are even.')}</p>`}${any?`<p class="dim">${p.map(n=>L`${who(n)} paid ${M(paid[n],eur0)}`).join(', ')}.</p>`:''}</section>`;
}
const checked=at=>{const d=at.slice(0,10),n=C.daysSince(d);return n<1?L('done today'):n<2?L('done yesterday'):L`${n} {0|day|days} ago`};
// one line under the wallet: what is in the account, and a box to type it
function balance(){
  if(!isCur())return '';const b=doc().set.bal,un=C.cents(C.unpaid(doc(),S.key,mon())+C.loansDue(doc(),mon()).reduce((t,r)=>t+per(r),0)),v=C.inAccount(doc()),kp=C.kept(doc(),mon());
  return S.balEdit?`<div class="myb"><label class="line"><input class="fld num wide" data-bal value="${b?num(v):''}" placeholder="0" inputmode="decimal" aria-label="${L('Money in my account now')}"><button class="b" data-balok>${L('Done')}</button></label><p class="dim">${b?L('Copy the balance from your bank. Škrečkuj finds what is missing and asks where it went.'):L('Copy the balance from your bank. Škrečkuj keeps counting from there.')}</p></div>`
    :`<button class="myb balb" data-baledit>${ic('coins')}${b?`<span>${L('In my account')}<small>${un?L`${M(v-un)} after the bills still to come.`:checked(b.at)}</small>${kp?`<small>${doc().set.sav?.away?L`${M(kp)} goes to savings on ${short(day(C.moveDay(doc(),S.key)))}.`:L`${M(kp)} of it is your savings.`}</small>`:''}</span><b class="${v<0?'bad':''}">${M(v)}</b>`:`<span>${L('Type my balance')}</span>`}${ic('pen')}</button>`;
}
// the newest payments, once there are any
function newest(){
  const l=isCur()?C.latest(doc()):[];
  return !l.length?'':`<section class="acct"><h2>${L('Payments')}</h2><div class="pays">${l.map(e=>`<button data-item="spend:${e.r.id}"><span class="pi">${icon('spend',e.r)}</span><span><b>${esc(e.n||nm(e.r))||L('No name')}</b><small>${e.n?esc(nm(e.r))+' · ':''}${e.d==C.dayBack(0)?L('Today'):e.d==C.dayBack(1)?L('Yesterday'):short(day(e.d))}</small></span>${e.a<0?`<span class="acc">+${M(-e.a)}</span>`:`<span>−${M(e.a)}</span>`}</button>`).join('')}</div><a class="b allp" href="#pays">${L('All payments')}${ic('right')}</a></section>`;
}
const freeBtn=(d,c,t,l)=>{const on=doc().free?.[d];return `<button class="${c} ${on?'on':''}" data-free="${d}" aria-pressed="${!!on}" title="${on?L('Nothing spent'):L('Click if you spent nothing')}" aria-label="${L`${l}: nothing spent`}">${t}</button>`};
function free(){
  if(!isCur())return '';const {c,row}=C.freeDays(doc(),S.key);
  return `<section class="fre"><h2>${L('No-spend days')}</h2><div class="fr">${[6,5,4,3,2,1,0].map(n=>{const d=C.dayBack(n),x=new Date(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8)),w=WD[x.getDay()];return `<span>${freeBtn(d,'fd',ic('ok'),`${w} ${+d.slice(8)}`)}<em class="${n?'':'soon'}">${n?w:L('Today')}</em></span>`}).join('')}</div><p class="dim">${c?(row>1?L`${c} this month, ${row} in a row.`:L`${c} this month.`):L('Click the days you spent nothing.')}</p></section>`;
}
const split=()=>[[L('Needs'),'need',50],[L('Wants'),'want',30],[L('Savings'),'save',20]].map(([n,k,t])=>{const p=C.share(doc(),mon(),k);return `<div class="sp"><div><span>${n}</span><span><span class="num">${Math.round(p)}%</span> <span class="dim">${L`aim ${t}%`}</span></span></div>${track(p,0,t)}</div>`}).join('');

/* ---- month: the four views ---- */
// the four cards, in the order picked on this device
export const cards=()=>look.cards?.length==4&&GROUPS.every(g=>look.cards.includes(g))?look.cards:GROUPS;
const list=()=>{const [a,b,c,d]=cards().map(g=>sec(g,true));return `<div class="two"><div>${a}${b}</div><div>${c}${d}</div></div>`};
function prio(){
  let rest=sum(mon(),'in'),cut=false;const all=['bills','spend','save'].flatMap(g=>mon()[g].map(r=>({r,g})));
  return `<div class="sheet prio"><div class="ph0"><span></span><span>${L`Your ${M(rest)} goes from top to bottom`}</span><span></span><span>${L('Amount')}</span><span>${L('Left after')}</span></div>${[1,2,3].map(p=>{const l=all.filter(x=>lvl(x.r)==p);return `<section data-drop="${p}"><div class="gh"><span class="pm p${p}">${ic('p'+p)}</span><h2>${PR[p][0]} <small>${PR[p][1]}</small></h2><span></span>${M(l.reduce((t,x)=>t+per(x.r),0))}<span></span></div>${l.map(({r,g})=>{rest-=per(r);const out=rest<-.004,line=out&&!cut?(cut=true,`<div class="ends">${L('Your money ends here')}</div>`):'',o=g=='bills'?C.due(doc(),S.key,r):null;return line+`<div class="pr ${out?'out':''}" draggable="true" data-k="${g}:${r.id}">${pm(g,r)}<button class="nm" data-row="${g}:${r.id}">${esc(nm(r))||L('No name')}</button><span class="dim">${r.paid?L('Paid'):o!=null?L`Due ${dateOf(doc(),S.key,r.d)}`:g=='save'?(C.goal(doc(),r.id).kind=='loan'?L('Loan'):L('Savings')):T[g]}</span>${M(per(r))}<span class="af">${out?L('not covered'):M(rest)}</span></div>`}).join('')||`<p class="dim none">${L('Drag a row here')}</p>`}</section>`}).join('')}</div>`;
}
function cal(){
  const k=S.key,n=C.dim(doc(),k),t=C.tod(doc(),k),lead=(C.start(doc(),k).getDay()+6)%7,cells=Math.ceil((lead+n)/7)*7;
  const it=['in','bills'].flatMap(g=>mon()[g].map(r=>({r,g,o:C.due(doc(),k,r)}))).filter(x=>x.o!=null);let c='';
  for(let i=0;i<cells;i++){const x=i-lead,out=x<0||x>=n,D=C.at(doc(),k,x),d=D.getDate(),now=isCur()&&x==t;
    c+=`<div class="day ${out?'out':''} ${now?'now':''} ${!out&&x<t?'past':''}" ${out?'':`data-o="${x}"`}><span>${now?L('Today'):d==1?short(D):d}</span>${out||x>t?'':freeBtn(C.dayAt(doc(),k,x),'fd c',ic('ok'),short(D))}${out?'':it.filter(y=>y.o==x).map(({r,g})=>`<button class="ch ${g} ${r.paid?'pd':''}" data-row="${g}:${r.id}" data-k="${g}:${r.id}" title="${esc(nm(r))}${look.hide?'':', '+esc(eur(r.a))}"><b>${esc(nm(r))||L('No name')}</b>${M(r.a,eur0)}</button>`).join('')}</div>`}
  return `<div class="wk">${[...WD.slice(1),WD[0]].map(x=>`<span>${x}</span>`).join('')}</div><div class="cal">${c}</div>`;
}
function map(){
  const m=mon(),inc=sum(m,'in'),l=left(m),yours=Math.max(0,C.canSpend(doc(),S.key,m)),all=Math.max(inc,inc-l)||1;
  if(inc-l<=0)return `<div class="happy mid">${ham(80)}<span><b>${L('Nothing to draw yet')}</b>${L('Add bills or spending in the list first.')}</span></div>`;
  const col=g=>{const t=sum(m,g);if(!t)return '';const rs=m[g].filter(r=>r.a>0),big=rs.filter(r=>per(r)/t>.05).sort((a,b)=>per(b)-per(a)),sm=rs.filter(r=>per(r)/t<=.05),st=sm.reduce((a,r)=>a+per(r),0);
    const bl=(r,v,n,f)=>`<button data-row="${g}:${r.id}" ${n?'':`data-k="${g}:${r.id}"`} class="bl ${v/t<.1?'s':''} ${r.l&&r.a>r.l&&!n?'ov':''}" style="flex:${f}"><b>${n||esc(nm(r))||L('No name')}</b>${M(v,eur0)}</button>`;
    return `<div class="mc ${g}" style="flex:${t/all}"><h2>${g=='save'?L('Savings'):T[g]} <span>${inc?Math.round(t/inc*100)+'%':''}</span></h2>${big.map(r=>bl(r,per(r),'',per(r)/t)).join('')}${sm.length==1?bl(sm[0],st,'',Math.max(.06,st/t)):sm.length?bl(sm[0],st,L`${sm.length} small ones`,Math.max(.06,st/t)):''}</div>`};
  return `<p class="cap">${l<0?L`You plan ${M(-l)} more than you earn. The biggest blocks are the best place to start.`:L`Everything you earn this month, ${M(inc)}. Bigger block, more money.`}</p><div class="map">${['bills','spend','save'].map(col).join('')}${l<=0?'':`<div class="mc lf" style="flex:${l/all}"><h2>${L('Left')} <span>${Math.round(l/inc*100)}%</span></h2><div class="bl" style="flex:1"><b>${past()?L('Left over'):L('Yours to spend')}</b>${M(yours,eur0)}${past()?'':`<small>${L`${M(yours/C.daysLeft(doc(),S.key),eur0)} a day`}</small>`}</div></div>`}</div>`;
}
const VIEWS=[['list','rows',L('List'),list],['prio','prio',L('Priority'),prio],['cal','month',L('Calendar'),cal],['map','map',L('Money map'),map]];
function note(){
  const k=C.shift(cur_(),-1),m=doc().months[k];if(!isCur()||!m||m.closed||!sum(m,'in')||look.noted==k||C.tod(doc(),S.key)>4)return ''; // only the first five days
  const l=left(m);return `<div class="note"><span>${l<0?L`${title(k)} is done. It ended ${M(-l)} short.`:L`${title(k)} is done. ${M(l)} is left over.`}</span><a href="#recap">${L('See how it went')}</a><button class="b" data-noteoff aria-label="${L('Close')}" title="${L('Close')}">${ic('x')}</button></div>`;
}
// once a week: is the balance still right?
function ask(){
  const b=doc().set.bal;if(!isCur()||!b||S.balEdit||C.daysSince(b.at)<7||look.asked&&C.daysSince(look.asked)<7)return '';
  return `<section class="ask"><div><h2>${L('What’s in your account now?')}</h2><p class="dim">${L`Škrečkuj counts ${M(C.inAccount(doc()))}. Is it the same in your bank?`}</p></div><div class="line"><button class="btn" data-balsame>${ic('ok')}${L('Yes, it is')}</button><label class="askf"><span class="dim">${sign()}</span><input data-bal value="" placeholder="${L('No, I have')}" inputmode="decimal" autocomplete="off" aria-label="${L('Money in my account now')}"></label><button class="b" data-balok>${L('Done')}</button><button class="b dim" data-asklater>${L('Not now')}</button></div></section>`;
}
// once, on a phone: the app can live on the home screen. S.tip is set in app.js when this phone can do it
function homeTip(){
  if(!S.tip||look.tip||!isCur()||!sum(mon(),'in'))return '';
  const say=S.tip!='ios'?L('Add Škrečkuj to your home screen. It opens full screen and works without internet.'):acc?L('Add Škrečkuj to your home screen: tap Share, then “Add to Home Screen”.'):L('You can add Škrečkuj to your home screen. Sign in first, so your budget is there too.');
  return `<div class="note htip">${mark(40)}<span>${say}</span>${S.tip!='ios'?`<button class="btn" data-install>${L('Add')}</button>`:acc?'':`<a href="#account">${L('Sign in')}</a>`}<button class="b" data-tipx aria-label="${L('Close')}">${ic('x')}</button></div>`;
}
function month(){
  if(simple())look.view='list';
  const v=look.view=VIEWS.some(x=>x[0]==look.view)?look.view:'list',first=Object.keys(doc().months).sort()[0]||cur_(),y=S.key.slice(0,4);
  return `<div class="pane v-${v}"><header><div class="seg"><button class="b" data-mo="-1" ${S.key<=first?'disabled':''} aria-label="${L('Month before')}">${ic('left')}</button><button class="b" data-mo="1" ${S.key>=C.shift(cur_(),12)?'disabled':''} aria-label="${L('Next month')}">${ic('right')}</button></div><h1>${title(S.key)}${y==cur_().slice(0,4)?'':` ${y}`}</h1><span class="when">${range(doc(),S.key)}</span>${simple()?'':`<div class="seg vs push" role="group" aria-label="${L('View')}">${VIEWS.map(([k,i,n])=>`<button class="b ${k==v?'on':''}" data-view="${k}" aria-pressed="${k==v}" aria-label="${n}" title="${n}">${ic(i)}<span>${n}</span></button>`).join('')}</div>`}${find(simple()?'push':'')}${eye()}</header>${S.key==cur_()?'':bkl('now',title(cur_()))}${note()||homeTip()}${ask()}${VIEWS.find(x=>x[0]==v)[3]()}</div>
<aside class="${v=='cal'?'nar':''}"><div class="wb">${wallet()}${spentBtn()}${balance()}</div>${v=='cal'?sec('spend'):`<section class="cm"><h2>${L('Coming up')}</h2>${coming()}</section>${newest()}${owe()}${simple()?'':`${free()}<section class="bs"><h2>${L('Budget split')}</h2>${split()}</section>`}`}</aside>`;
}

/* ---- a card with one big number ---- */
const card=(c,t,v,s='')=>`<section class="${c}"><h2>${t}</h2><strong>${v}</strong>${s?`<p>${s}</p>`:''}</section>`;

/* ---- year ---- */
const tip=t=>look.hide?'':` data-tip="${esc(t)}"`;
function year(){
  const y=S.year||=+S.key.slice(0,4),ks=MN.map((_,i)=>`${y}-${String(i+1).padStart(2,'0')}`),ms=ks.map(k=>k<=cur_()?doc().months[k]:null),has=ms.filter(Boolean);
  const years=Object.keys(doc().months).map(k=>+k.slice(0,4)),lo=Math.min(...years,+cur_().slice(0,4)),hi=+cur_().slice(0,4),tot=f=>has.reduce((t,m)=>t+f(m),0);
  const kept=tot(left),into=tot(m=>sum(m,'in')),sv=tot(m=>C.sum(m,'save',r=>C.goal(doc(),r.id).kind!='loan'));
  const l=ms.map(m=>m?left(m):0),up=Math.max(0,...l),dn=Math.max(0,...l.map(x=>-x)),H=up+dn||1;
  return `<div class="pane"><header><div class="seg"><button class="b" data-yr="-1" ${y<=lo?'disabled':''} aria-label="${L('Year before')}">${ic('left')}</button><button class="b" data-yr="1" ${y>=hi?'disabled':''} aria-label="${L('Next year')}">${ic('right')}</button></div><h1>${y}</h1>${find('push')}${eye()}</header><div class="sheet pg cg">
${has.length?card(`hero w6 ${kept<0?'neg':''}`,kept<0?L('Ended short'):L('Left over'),M(Math.abs(kept),eur0),has.length>1?L`About ${M(kept/has.length,eur0)} a month`:'')+card('st w3',L('Earned'),M(into,eur0),has.length>1?L`About ${M(into/has.length,eur0)} a month`:'')+card('st w3',L('Put into savings'),M(sv,eur0),has.length>1?L`About ${M(sv/has.length,eur0)} a month`:''):`<section class="w12"><p class="lead">${L('There is nothing in this year yet.')}</p></section>`}
<section class="w6 ch1"><h2>${L('Left over each month')}</h2><div class="colz">${l.map((v,i)=>`<button class="col" ${ms[i]?`data-open="${ks[i]}"${tip(`${MN[i]}: ${eur(v)}`)}`:'disabled'} aria-label="${MN[i]}${ms[i]&&!look.hide?', '+esc(eur(v)):''}"><span class="up1" style="flex:${up/H}"><i style="height:${v>0?v/up*100:0}%"></i></span><span class="dn1" style="flex:${dn/H}"><i style="height:${v<0?-v/dn*100:0}%"></i></span><em>${M3[i]}</em></button>`).join('')}</div></section>
<section class="w6"><div class="scroll"><table><thead><tr><th>${L('Month')}</th>${GROUPS.map(g=>`<th>${g=='save'?L('Savings'):T[g]}</th>`).join('')}<th>${L('Left')}</th></tr></thead><tbody>${ms.map((m,i)=>m?`<tr data-open="${ks[i]}"><td><button class="nm" data-open="${ks[i]}">${MN[i]}${ks[i]==cur_()?` <span class="dim">${L('so far')}</span>`:''}</button></td>${GROUPS.map(g=>`<td>${M(sum(m,g),eur0)}</td>`).join('')}<td class="${left(m)<0?'bad':''}">${M(left(m),eur0)}</td></tr>`:'').join('')}</tbody>${has.length>1?`<tfoot><tr><td>${L('Together')}</td>${GROUPS.map(g=>`<td>${M(tot(m=>sum(m,g)),eur0)}</td>`).join('')}<td class="${kept<0?'bad':''}">${M(kept,eur0)}</td></tr></tfoot>`:''}</table></div></section></div></div>`;
}

/* ---- goals and loans ---- */
const G=(id,p,v,l,w=7)=>`<label>${l} <input class="fld num" size="${w}" data-goal="${id}" data-gp="${p}" value="${v?num(v):''}" placeholder="0" inputmode="decimal"></label>`;
const takeIn=id=>`<label>${L('Take out')} <input class="fld num" size="7" data-take="${id}" placeholder="0" inputmode="decimal"></label>`;
// the amount that is put aside each month by itself
function putBox(w){
  const r=C.monthAt(doc(),cur_()).save.find(r=>r.id=='sav'),s=doc().set.sav||{},n=r?r.was??r.a:0,has=r?C.saved(doc(),'sav'):0,k=cur_(),d=C.moveDay(doc(),k),on=n>0||has>0;
  const F=(p,v,l,x='')=>`<label>${l} <input class="fld num" size="7" data-put="${p}" value="${v}" placeholder="0" inputmode="${x||'decimal'}"></label>`;
  return `<section class="goal gc put ${w}"><h2><span class="gi">${ic('umb')}</span>${L('Every month to savings')}</h2><div class="line">${F('all',n?num(n):'',L('How much each month'))}${on?F('now',num(r.a),L('Only this month')):''}${s.away?F('d',s.d||doc().set.pay,L('On which day'),'numeric'):''}${has>0?takeIn('sav'):''}<label><span>${L('I send it to another account')}</span><input type="checkbox" class="tick" data-putaway ${s.away?'checked':''}></label></div><p class="dim">${s.away?L`It leaves “In my account” on ${short(day(d>C.dayBack(0)?d:C.moveDay(doc(),C.shift(k,1))))}.`:L('It stays in your account, but it does not count in “Left to spend”.')}${on?' '+L('Type 0 to skip this month.'):''}</p></section>`;
}
// one goal or loan: when it is done in big letters; the amounts to type open with Edit
function goalCard(r){
  const g=C.goal(doc(),r.id),v=per(r),loan=g.kind=='loan',rain=g.kind=='rain';let when='',big='',say='',p=0,has='',f='';
  if(loan){
    const o=C.owed(doc(),r.id),x=o?C.payoff(o,g.rate,v):null,e=o&&g.extra?C.payoff(o,g.rate,v+g.extra):null;
    if(!g.start)say=L('Type how much you still owe.');
    else if(!o){big=L('Paid off.');say=L('Well done.')}
    else if(!x)say=`<span class="bad">${L('This payment does not cover the interest, so the loan never ends.')}</span>`;
    else{when=L('Paid off in');big=monthYear(x.n);if(x.cost)say=L`You pay ${M(x.cost)} of interest on the way.`}
    if(e)say+=' '+(x?(x.n-e.n?L`${x.n-e.n} {0|month|months} sooner with ${M(g.extra)} more a month.`:L`With ${M(g.extra)} more a month you are done in the same month.`)+(x.cost>e.cost?' '+L`You save ${M(x.cost-e.cost)} of interest.`:''):L`With ${M(g.extra)} more a month you are done in <b>${monthYear(e.n)}</b>.`);
    if(g.start){p=(1-o/g.start)*100;has=`<b>${M(o,eur0)}</b> ${L('left to pay')}`}
    f=G(r.id,'owed',o,L('I still owe'))+G(r.id,'rate',g.rate,L('Interest, % a year'),4)+G(r.id,'extra',g.extra,L('If I pay extra each month'),5)+`<label>${L('On which day')} <input class="fld num" size="5" data-loanday="${r.id}" value="${r.d||doc().set.pay}" inputmode="numeric"></label>`;
  }else{
    const s=C.saved(doc(),r.id),need=C.mustPay(doc(),cur_()),t=g.target||(rain?need*3:0);
    if(t&&s>=t)big=L('You have it all.');else if(t&&v){when=L('Ready in');big=monthYear(Math.ceil((t-s)/v-1e-9))}else if(t)say=L('Nothing goes into it this month.');else if(!rain)say=L('Type how much you need.');
    if(rain)say+=' '+(need?L`It covers <b>${(s/need).toFixed(1).replace('.0','').replace('.',lang=='en'?'.':',')} {0|month|months}</b> of what you must pay.`+(g.target?'':' '+L('Three months is a good aim.')):L('Mark your bills as “Must pay”, and Škrečkuj works out how much you need.'));
    p=t?s/t*100:0;has=`<b>${M(s,eur0)}</b>${t?' '+L`of ${M(t,eur0)}`:''}`;
    f=G(r.id,'target',g.target,L('I need'))+G(r.id,'saved',s,L('I have saved'))+(s>0?takeIn(r.id):'');
  }
  const must=loan?!g.start:!g.target&&!rain,ed=must||S.ge==r.id;
  return `<section class="goal gc ${p>=100?'got':''}"><h2><span class="gi">${icon('save',r)}</span><button class="nm" data-row="save:${r.id}" title="${L('Open in the list')}">${esc(nm(r))||L('No name')}</button>${must?'':`<button class="b push" data-gedit="${r.id}" aria-expanded="${ed}">${ed?L('Done'):L('Edit')}</button>`}</h2>${big?`<small>${when}</small> <strong>${big}</strong>`:''}${has&&!must?`${track(p)}<div class="gn"><span>${has}</span>${v?`<span>${L`${M(v,eur0)} a month`}</span>`:''}</div>`:''}${say.trim()?`<p>${say}</p>`:''}${ed?`<div class="line">${f}</div>`:''}</section>`;
}
function goals(){
  const l=C.monthAt(doc(),cur_()).save,by=k=>l.filter(r=>(C.goal(doc(),r.id).kind=='loan')==k),sum_=(k,f)=>by(k).reduce((t,r)=>t+f(r),0),owe=sum_(true,r=>C.owed(doc(),r.id)),sv=sum_(false,r=>C.saved(doc(),r.id)),in_=sum_(false,per),out=sum_(true,per),two=by(true).length;
  const more=`<button class="btn" data-newgoal="save">${L('New goal')}</button>${l.some(r=>C.goal(doc(),r.id).kind=='rain')?'':`<button class="b" data-newgoal="rain">${L('New rainy day fund')}</button>`}<button class="b" data-newgoal="loan">${L('New loan')}</button>`,j=jar();
  return `<div class="pane">${head(L('Goals'))}<div class="sheet pg cg">${l.length?card(`hero w6`,L('Saved so far'),M(sv,eur0),in_?L`${M(in_,eur0)} a month`:'')+(two?card('st w6',L('Still to pay back'),M(owe,eur0),out?L`${M(out,eur0)} a month`:''):'')+putBox(two?'w12':'w6')+`<div class="gl w12">${[...by(false),...by(true)].filter(r=>r.id!='sav').map(goalCard).join('')}<section class="newg">${more}</section></div>`:putBox('w12')+`<section class="w12"><div class="happy">${ham(72)}<span><b>${L('What are you saving for?')}</b>${L('Add a goal or a loan, and see when you get there.')}</span></div><div class="line">${more}</div></section>`}${j}${wish(j?'w6':'w12')}</div></div>`;
}

function jar(){
  const j=C.jar(doc());if(!j.l.length)return '';
  return `<section class="goal w6"><h2>${ic('umb')}${L('Jar for yearly bills')}<span class="push">${M(j.has,eur0)} <span class="dim">${L('should be in it now')}</span></span></h2><p>${L`Put ${M(j.a)} aside each month. Your budget counts it already, so the money is there when the bill comes.`}</p>${j.l.map(({r,k,has})=>`<div class="jr"><button class="nm" data-row="bills:${r.id}">${esc(nm(r))||L('No name')}</button><span class="dim">${(d=>`${short(d)} ${d.getFullYear()}`)(C.at(doc(),k,C.ord(doc(),k,r.d||doc().set.pay)))}</span>${track(has/r.a*100)}<span>${M(has,eur0)} <span class="dim">${L`of ${M(r.a,eur0)}`}</span></span></div>`).join('')}</section>`;
}
function wish(w){
  const l=C.wishes(doc()),s=C.spare(doc());
  return `<section class="goal ${w}"><h2>${ic('gift')}${L('Wish list')}</h2><p>${s>0?L`About ${M(s,eur0)} stays free each month. You buy from top to bottom.`:L('Nothing stays free each month right now, so there is no date yet.')}</p>${l.map(({w,n},i)=>{const k=`data-wish="${w.id}"`;return `<div class="ws" data-w="${w.id}"><input class="fld" ${k} data-wp="n" value="${esc(w.n)}" maxlength="80" placeholder="${L('What do you want?')}" aria-label="${L('Wish')}"><input class="fld num" ${k} data-wp="a" value="${w.a?num(w.a):''}" placeholder="0" size="8" inputmode="decimal" aria-label="${L('Price')}"><span class="${n==null?'dim':''}">${n===undefined?L('Type the price'):n===null?L('No date yet'):n?`<b>${monthYear(n)}</b>`:`<b>${L('This month')}</b>`}</span><span class="mv"><button class="b" data-wbuy="${w.id}">${L('I bought it')}</button>${grip(k)}<button data-wdel="${w.id}" aria-label="${L('Remove')}" title="${L('Remove')}">${ic('trash')}</button></span></div>`}).join('')}<div class="line"><button class="btn" data-wadd>${L('New wish')}</button></div></section>`;
}

/* ---- balance ahead ---- */
function ahead(){
  const b=doc().set.bal,box=`<div class="line"><label>${L('Money in my account now')} <input class="fld num" size="9" data-bal value="${b?num(C.inAccount(doc())):''}" placeholder="0" inputmode="decimal"></label></div>`;
  if(!b)return `<div class="pane">${head(L('Ahead'),true)}<div class="sheet pg cg"><section class="w12">${box}<div class="happy">${ham(72)}<span><b>${L('See the next 12 months')}</b>${L('Type what is in your account, and Škrečkuj works out the rest from your rows.')}</span></div></section></div></div>`;
  const l=C.ahead(doc()),v=l.map(x=>x.b),top=Math.max(...v,0),bot=Math.min(...v,0),raw=(top-bot)/4||1,p=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].find(x=>x*p>=raw)*p,hi=Math.ceil(top/st-1e-9)*st||st,lo=Math.floor(bot/st+1e-9)*st,Y=x=>(hi-x)/(hi-lo)*100,X=i=>i/11*100;
  const ticks=[];for(let t=lo;t<=hi+st/2;t+=st)ticks.push(t);
  const bad=l.find(x=>x.b<0),low=l.reduce((a,x)=>x.b<a.b?x:a),old=b.at.slice(0,10),when=longDay(day(old)),today=C.clock.now(),fresh=today-new Date(+old.slice(0,4),+old.slice(5,7)-1,+old.slice(8))<864e5*3;
  const mY=k=>`${title(k)} ${k.slice(0,4)}`;
  return `<div class="pane">${head(L('Ahead'),true)}<div class="sheet pg cg">${bad?card('hero neg w6',L('Your money runs out in'),mY(bad.k)):card('hero w6',L('In a year'),M(v[11],eur0))}${card(`st w3 ${low.b<0?'neg':''}`,L('Lowest point'),M(low.b,eur0),L`At the end of ${mY(low.k)}`)}<section class="st w3 now"><h2>${L('Money in my account now')}</h2><label class="balf"><span>${sign()}</span><input data-bal value="${num(C.inAccount(doc()))}" placeholder="0" inputmode="decimal" aria-label="${L('Money in my account now')}"></label>${fresh?'':`<p>${L`You typed this on ${when}. Update it for a better guess.`}</p>`}</section>
<section class="w7"><h2>${L('At the end of each month')}</h2><div class="plot"><div class="yax">${ticks.map(t=>`<span style="top:${Y(t)}%" class="m">${esc(eur0(t))}</span>`).join('')}</div><div class="in">${ticks.map(t=>`<hr style="top:${Y(t)}%" class="${t==0?'zero':''}">`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((y,i)=>`${i?'L':'M'}${X(i).toFixed(2)} ${Y(y).toFixed(2)}`).join('')}"/></svg>${v.map((y,i)=>`<button class="dot ${y<0?'neg':''} ${i<2?'l':i>9?'r':''}" data-open="${l[i].k}" style="left:${X(i)}%;top:${Y(y)}%"${tip(`${mY(l[i].k)}: ${eur(y)}`)} aria-label="${mY(l[i].k)}${look.hide?'':', '+esc(eur(y))}"></button>`).join('')}</div><div class="xax">${l.map((x,i)=>`<span style="left:${X(i)}%">${M3[+x.k.slice(5)-1]}</span>`).join('')}</div></div></section>
<section class="w5"><div class="scroll"><table><thead><tr><th>${L('Month')}</th><th>${L('Comes in')}</th><th>${L('Goes out')}</th><th>${L('In my account')}</th></tr></thead><tbody>${l.map((x,i)=>`<tr data-open="${x.k}"><td><button class="nm" data-open="${x.k}">${mY(x.k)}${i?'':` <span class="dim">${L('still to come')}</span>`}</button></td><td>${M(x.into,eur0)}</td><td>${M(x.out,eur0)}</td><td class="${x.b<0?'bad':''}">${M(x.b,eur0)}</td></tr>`).join('')}</tbody></table></div><p class="dim">${L('This is a guess. Spending counts up to your limits, and a yearly bill counts in the month it is due. Money you put into savings counts as gone.')}</p></section></div></div>`;
}

/* ---- what if ---- */
function noPay(){
  const {money,all,must}=C.lasts(doc()),t=c=>{const n=money/c;return n>=120?L('more than 10 years'):n<.95?L`${Math.round(n*30)} {0|day|days}`:L`${n.toFixed(1).replace('.0','').replace('.',lang=='en'?'.':',')} {0|month|months}`};
  return `<section><h2>${L('If the pay stopped')}</h2>${!money?`<p class="dim">${L('Save something in Goals, or type your balance in Ahead. Then you see how long it lasts.')}</p>`:!all?`<p class="dim">${L('Add your bills first.')}</p>`:`<p>${L`Your ${M(money,eur0)} would last <b>${t(all)}</b>.`}${must&&must<all-.5?' '+L`If you pay only what you must, <b>${t(must)}</b>.`:''}</p>`}<div class="line"><button class="b" data-nopay>${L('Try it without pay')}</button></div></section>`;
}
export const base=(g,r)=>g=='spend'?C.usual(doc(),cur_(),r):per(r);
export function whatSum(){
  const m=C.monthAt(doc(),cur_());let was=0,now=0;
  for(const g of GROUPS)for(const r of m[g]){if(r.f=='once')continue;const s=g=='in'?1:-1,a=base(g,r);was+=s*a;now+=S.what.off[r.id]?0:s*(S.what.a[r.id]??a)}
  return {was,now:now-S.what.more};
}
function whatif(){
  const m=C.monthAt(doc(),cur_()),{was,now}=whatSum(),d=now-was,w=S.what;
  return `<div class="pane">${head(L('What if'),true)}<div class="sheet pg cg wif"><p class="w12 say">${L('Try things out here. Your real budget stays as it is.')}</p>${GROUPS.filter(g=>m[g].some(r=>r.f!='once')).map(g=>`<section class="g-${g}"><h2><span class="gi">${ic(g)}</span>${T[g]}</h2>${m[g].filter(r=>r.f!='once').map(r=>{const a=base(g,r),v=w.a[r.id]??a,off=w.off[r.id];return `<div class="wi ${off?'no':''}"><input type="checkbox" class="tick" id="off-${r.id}" data-off="${r.id}" ${off?'':'checked'} aria-label="${L`Keep ${esc(nm(r))}`}"><span><label for="off-${r.id}">${esc(nm(r))||L('No name')}</label></span><input class="fld num a" size="8" data-wa="${r.id}" value="${num(v)}" ${off?'disabled':''} inputmode="decimal" aria-label="${L`${esc(nm(r))}, each month`}"><span class="dim">${off?L`${M(a)} gone`:Math.abs(v-a)>.004?L`now ${M(a)}`:''}</span></div>`}).join('')}</section>`).join('')}<section><h2><span class="gi">${ic('plus')}</span>${L('Something new')}</h2><div class="wi"><span></span><span>${L('A new cost each month')}</span><input class="fld num a" size="8" data-more value="${num(w.more)}" inputmode="decimal" aria-label="${L('A new cost each month')}"><span></span></div></section></div></div>
<aside><section class="top hero ${now<0?'neg':''}"><h2>${L('Left each month')}</h2><strong>${M(now)}</strong><p>${L`Now it is ${M(was)}.`}</p></section><section><h2>${L('The difference')}</h2>${Math.abs(d)<.005?`<p class="dim">${L('Change an amount, or untick a row.')}</p>`:`<p>${d>0?L`${M(d)} more each month.<br><b>${M(d*12,eur0)} more in a year.</b>`:L`${M(-d)} less each month.<br><b>${M(-d*12,eur0)} less in a year.</b>`}</p><div class="line"><button class="b" data-wreset>${L('Start again')}</button></div>`}</section>${noPay()}<section><p class="dim">${L('Spending counts up to your limits. Yearly rows count as a part each month.')}</p></section></aside>`;
}

/* ---- subscriptions ---- */
// every payment of the month, under the category it went to
function pays(){
  const k=S.key,first=Object.keys(doc().months).sort()[0]||cur_(),y=k.slice(0,4),n=r=>r.log?.length||0;
  const l=mon().spend.filter(r=>r.a||n(r)||r.id==S.payOf),spent=sum(mon(),'spend'),pm=doc().months[C.shift(k,-1)],was=id=>pm?.spend.find(r=>r.id==id)?.a||0;
  // bills that are paid stand here as one more category
  const paid=(m,x)=>m.bills.filter(r=>r.paid&&C.cash(doc(),x,r)>0),total=(m,x)=>C.cents(paid(m,x).reduce((t,r)=>t+C.cash(doc(),x,r),0)),bl=paid(mon(),k),ba=total(mon(),k),due_=isCur()?C.unpaid(doc(),k,mon()):0,B=':bills';
  const cats=[...l.sort((a,b)=>b.a-a.a).map(r=>({id:r.id,n:esc(nm(r))||L('No name'),i:icon('spend',r),a:r.a,was:was(r.id),r})),...(bl.length?[{id:B,n:T.bills,i:ic('bills'),a:ba,was:pm?total(pm,C.shift(k,-1)):0}]:[])],pick=cats.find(c=>c.id==S.payOf),top=Math.max(...cats.map(c=>c.a),0)||1;
  // a month that still runs is not "less" yet, so it only says what the month before came to
  const than=c=>{const d=C.cents(c.a-c.was);return !c.was?'':d>=.5?`<em class="more">${L`${M(d,eur0)} more than the month before`}</em>`:isCur()?`<em>${L`${M(c.was,eur0)} the month before`}</em>`:d<=-.5?`<em class="less">${L`${M(-d,eur0)} less than the month before`}</em>`:`<em>${L('Same as the month before')}</em>`};
  const top_=(c,count)=>`<h2><span class="gi">${c.i}</span><span>${c.n}<small>${[count?L`${count} {0|payment|payments}`:'',than(c)].filter(Boolean).join(' · ')}</small></span>${M(c.a)}</h2>`;
  const bills=c=>`<section class="pgr pb">${top_(c,bl.length)}${bl.map(r=>({r,o:C.due(doc(),k,r)})).sort((a,b)=>(b.o??-1)-(a.o??-1)).map(({r,o})=>`<div class="pl"><button data-item="bills:${r.id}" title="${L('See past months')}"><span class="dim">${o==null?'':short(C.at(doc(),k,o))}</span><span>${esc(nm(r))||L('No name')}</span>${M(C.cash(doc(),k,r))}</button></div>`).join('')}${due_>.004?`<div class="pl hand"><span></span><span>${L('Still to pay')}</span>${M(due_)}</div>`:''}</section>`;
  const group=c=>{if(!c.r)return bills(c);const r=c.r,hand=C.cents(r.a-C.logged(r)),log=[...(r.log||[])].reverse().sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
    return `<section class="pgr">${top_(c,n(r))}${log.map(e=>`<div class="pl"><button data-payed="${r.id}:${e.id}" title="${L('Change the payment')}"><span class="dim">${short(day(e.d))}</span><span>${esc(e.n||nm(r))||L('No name')}</span>${e.a<0?`<span class="acc">+${M(-e.a)}</span>`:M(e.a)}</button><button data-payun="${r.id}:${e.id}" aria-label="${L('Remove')}" title="${L('Remove')}">${ic('trash')}</button></div>`).join('')}${Math.abs(hand)>.004?`<div class="pl hand"><span></span><span>${L('Typed in by hand')}</span>${M(hand)}</div>`:''}${!log.length&&!r.a?`<p class="dim">${L('No payments yet')}</p>`:''}${pick?`<button class="b past" data-item="spend:${r.id}">${ic('year')}${L('Past months')}</button>`:''}</section>`};
  return `<div class="pane"><header><div class="seg"><button class="b" data-mo="-1" ${k<=first?'disabled':''} aria-label="${L('Month before')}">${ic('left')}</button><button class="b" data-mo="1" ${k>=cur_()?'disabled':''} aria-label="${L('Next month')}">${ic('right')}</button></div><h1>${L('Payments')}</h1><span class="when">${title(k)}${y==cur_().slice(0,4)?'':` ${y}`}</span>${find('push')}${eye()}</header>${S.cur?.from?bkl('prev',title(k)):''}<div class="sheet pg cg pays1"><div class="w4 col1">${card('hero',L`Spent in ${title(k)}`,M(spent+ba),ba?L`Spending ${M(spent,eur0)}, bills ${M(ba,eur0)}`:'')}${quick(L`Type: lidl ${some()}`)}${cats.length?`<section><h2>${L('By category')}</h2><div class="pcs">${cats.map(c=>`<button class="${pick==c?'on':''} ${c.r?'':'pb'}" data-payof="${c.id}" aria-pressed="${pick==c}">${c.i}<span>${c.n}</span>${M(c.a)}${track(c.a/top*100)}</button>`).join('')}</div>${pick?`<button class="b" data-payof="">${L('Show all')}</button>`:''}</section>`:''}</div><div class="w8 col1">${cats.length?(pick?[pick]:cats).map(group).join(''):`<section><div class="happy">${ham(72)}<span><b>${L('No payments yet')}</b>${L`Type one, like “lidl ${some()}”, and it shows up here.`}</span></div></section>`}</div></div></div>`;
}
function subs(){
  const all=C.monthAt(doc(),cur_()).bills.filter(r=>r.f!='once'),on=all.filter(C.isSub).sort((a,b)=>per(b)-per(a)),off=all.filter(r=>!C.isSub(r)),t=on.reduce((s,r)=>s+per(r),0),others=off.length?`<section><h2>${L('Your other bills')}</h2><p class="dim">${L('Is one of these a subscription? Click it.')}</p><div class="line chips">${off.map(r=>`<button class="chip" data-sub="1" data-id="${r.id}">${ic('plus')}${esc(nm(r))||L('No name')}</button>`).join('')}</div></section>`:'';
  return `<div class="pane">${head(L('Subscriptions'),true)}<div class="sheet pg cg">${on.length?`<div class="w4 col1">${card('hero',L('A year'),M(t*12,eur0),L`${M(t)} a month`)}${others}</div><section class="w8"><div class="scroll"><table><thead><tr><th>${L('Name')}</th><th>${L('A month')}</th><th>${L('A year')}</th><th></th></tr></thead><tbody>${on.map(r=>`<tr><td><span class="gi">${icon('bills',r)}</span><button class="nm" data-row="bills:${r.id}">${esc(nm(r))||L('No name')}</button>${(c=>c?` <span class="dim">${c.by>0?L`up ${M(c.by)} since ${title(c.since)}`:L`down ${M(-c.by)} since ${title(c.since)}`}</span>`:'')(C.price(doc(),cur_(),r))}</td><td>${M(per(r))}</td><td>${M(per(r)*12)}</td><td><button class="b nosub" data-sub="0" data-id="${r.id}" title="${L('Not a subscription')}"><span>${L('Not a subscription')}</span>${ic('x')}</button></td></tr>`).join('')}</tbody></table></div></section>`:`<section class="w12"><div class="happy">${ham(72)}<span><b>${L('No subscriptions here')}</b>${off.length?L('Pick them from your bills below.'):L('Add them as bills in your month first.')}</span></div></section><div class="w12 col1">${others}</div>`}</div></div>`;
}

/* ---- windows ---- */
const win=(t,b)=>`<div class="page"><header>${bk()}<h1>${t}</h1><button class="b push" data-shut aria-label="${L('Close')}">${ic('x')}</button></header>${b}</div>`;
function recap(){
  const k=C.shift(cur_(),-1),m=doc().months[k];if(!m)return win(L('Month recap'),`<section><p>${L('There is no finished month yet. Come back after your next payday.')}</p></section>`);
  const n=title(k),pk=C.shift(k,-1),p=doc().months[pk],l=left(m),d=p?l-left(p):0,now=title(cur_()),bills=m.bills.filter(r=>C.due(doc(),k,r)!=null||r.paid),paid=bills.filter(r=>r.paid).length;
  const gs=C.monthAt(doc(),cur_()).save.filter(r=>C.goal(doc(),r.id).kind!='loan'),pick=S.choice||(l>0&&gs.length?gs[0].id:'carry'),c=m.closed;
  const cmp=m.spend.filter(r=>r.a||p?.spend.find(x=>x.id==r.id)?.a).map(r=>{const o=p?.spend.find(x=>x.id==r.id)?.a||0,e=r.a-o;return `<div class="rc"><span>${esc(nm(r))||L('No name')}</span>${M(r.a,eur0)}<span class="${e>.5?'':'dim'}">${!p?'':Math.abs(e)<.5?L('same'):(e>0?L`${M(e,eur0)} more`:L`${M(-e,eur0)} less`)}</span></div>`}).join('');
  const radio=(v,t,s)=>`<label class="pick"><input type="radio" name="c" value="${v}" ${pick==v?'checked':''}><span>${t}<br><span class="dim">${s}</span></span></label>`;
  const what=!c?`<h2 style="display:block">${L`What should happen to the ${M(Math.abs(l))}?`}</h2>${l>0?gs.map(r=>{const g=C.goal(doc(),r.id),need=g.target-C.saved(doc(),r.id);return radio(r.id,L`Put it into ${esc(nm(r))||L('a goal')}`,g.target?(need>0?L`Needs ${M(need)} more`:L('Has all it needs')):L('Savings'))}).join(''):''}${radio('carry',L('Carry it over'),l>0?L`Adds it to what you can spend in ${now}`:L`Takes it from what you can spend in ${now}`)}${radio('none',L('Leave it'),L('Nothing changes'))}<p style="margin-top:18px"><button class="btn" data-close="${pick}">${L('Done')}</button></p>`
    :`<div class="happy">${ham(72)}<span><b>${L`${n} is closed`}</b>${c.to=='carry'?L`${M(Math.abs(c.a))} was carried over to ${now}.`:c.to=='none'?L('The rest was left as it was.'):L`${M(c.a)} went into ${esc((x=>x&&nm(x))(gs.find(r=>r.id==c.to))||L('a goal'))}.`}</span></div><p style="margin-top:20px"><button class="btn" data-shut>${L`Go to ${now}`}</button></p>`;
  const R=C.recap(doc(),k),vs=(a,b)=>{const e=a-b;return Math.abs(e)<.5?L('same'):e>0?L`${M(e,eur0)} more`:L`${M(-e,eur0)} less`},fact=(i,t,a,b)=>`<div class="rf">${i}<span><small>${t}</small><b>${a}</b></span><span>${b}</span></div>`,rn=r=>esc(nm(r))||L('No name');
  const facts=(R.up?fact(ic('up'),L('Went up the most'),rn(R.up.r),L`${M(R.up.by,eur0)} more`):'')+(R.down?fact(ic('down'),L('Went down the most'),rn(R.down.r),L`${M(-R.down.by,eur0)} less`):'')+(R.top?fact(ic('pays'),L('Biggest payment'),R.top.e.n?esc(R.top.e.n):rn(R.top.r),M(R.top.e.a,eur0)):'');
  return win(L`How ${n} went`,`<section class="rtop">${ham(84)}<div><p class="dim">${l<0?L('You were short by'):L('You kept')}</p><div class="big ${l<0?'bad':''}">${M(Math.abs(l))}</div><p style="margin-top:8px">${p?(Math.abs(d)<.5?L`The same as in ${title(pk)}.`:d>0?L`That is ${M(d,eur0)} better than ${title(pk)}.`:L`That is ${M(-d,eur0)} worse than ${title(pk)}.`):''} ${bills.length?(paid==bills.length?L`All ${bills.length} {0|bill was|bills were} paid.`:L`${paid} of ${bills.length} bills were ticked as paid.`):''}</p></div></section><section><div class="rs"><div><small>${L('Spent in the month')}</small><b>${M(R.out,eur0)}</b>${p?`<small>${vs(R.out,R.was)}</small>`:''}</div><div><small>${L('Into savings')}</small><b>${M(R.in,eur0)}</b>${p?`<small>${vs(R.in,C.recap(doc(),pk).in)}</small>`:''}</div></div>${facts}</section>${cmp?`<section><details class="rall"><summary>${L('All spending')}${ic('p3')}</summary><div class="rc dim"><span>${L('Spending')}</span><span>${n}</span><span>${p?L`vs ${title(pk)}`:''}</span></div>${cmp}</details></section>`:''}${Math.abs(l)<.005&&!c?'':`<section>${what}</section>`}`);
}
function bank(){
  const l=S.bank;if(!l)return win(L('Add from the bank'),`<section><p>${L('In your bank’s app or website, save your payments as a <b>CSV</b> file. Open it here, and pick what each payment belongs to.')}</p><p class="dim">${L('The file stays on this device. Only the rows you add go into your budget.')}</p><div class="line"><button class="btn" data-file="bank">${L('Open the file')}</button></div></section>`);
  const made={},done=doc().seen||{},opt=(p,k)=>{const o=made[k]??=GROUPS.map(g=>[T[g],C.monthAt(doc(),k)[g].map(r=>[g+':'+r.id,nm(r)||L('No name')])]).filter(x=>x[1].length);return `<option value="">${L('Leave out')}</option><option value="new" ${p.to=='new'?'selected':''}>${L('A new row')}</option>${o.map(([t,rs])=>`<optgroup label="${t}">${opts(Object.fromEntries(rs),p.to)}</optgroup>`).join('')}`};
  const n=l.filter(p=>p.to&&!done[p.id]).length,old=S.bankOld;let was='';
  return win(L('Payments from the bank'),`<section><p>${L`${l.length} {0|payment|payments}. Pick where each one goes. Škrečkuj remembers it for next time.`}</p>${old?`<p class="dim">${L`Left out, because they are from before your first month: ${old}.`}</p>`:''}</section><section class="bk">${l.map((p,i)=>{const k=C.keyOf(doc(),p.d),h=k==was?'':`<h2>${title(k)}</h2>`;was=k;return h+`<div class="bp ${done[p.id]?'done':p.to?'':'no'}"><span class="dim">${short(day(p.d))}</span><span class="bn" title="${esc(p.n)}">${esc(p.n)||L('No text')}</span><span class="${p.a>0?'acc':''}">${p.a>0?'+':''}${M(p.a)}</span>${done[p.id]?`<span class="dim">${L('Added already')}</span>`:`<select class="fld" data-bk="${i}" aria-label="${L`Where ${esc(p.n)} goes`}">${opt(p,k)}</select>`}</div>`}).join('')}</section><section class="line foot"><button class="btn" data-bankadd ${n?'':'disabled'}>${n?L`Add ${n} {0|payment|payments}`:L('Nothing picked')}</button><button class="b" data-shut>${L('Cancel')}</button></section>`);
}
function history(){
  const l=days(),say=x=>x.t=='new'?L`${title(x.k)} started`:x.t=='gone'?L`${title(x.k)} was removed`:x.t=='other'?L('Settings, goals or wishes changed'):x.t=='amount'?L`${esc(ready(x.n))}: ${M(x.was)} to ${M(x.a)}`:x.t=='add'?L`${esc(ready(x.n))} was added`+(x.a?`, ${M(x.a)}`:''):x.t=='del'?L`${esc(ready(x.n))} was removed`+(x.a?`, ${M(x.a)}`:''):x.t=='paid'?L`${esc(ready(x.n))} was paid`:x.t=='unpaid'?L`${esc(ready(x.n))} is not paid any more`:L`${esc(ready(x.n))} was changed`;
  const h=l.map((x,i)=>({d:x.d,c:C.changes(x.doc,l[i+1]?.doc||doc())})).filter(x=>x.c.length).reverse(),name=d=>d==C.dayBack(0)?L('Today'):d==C.dayBack(1)?L('Yesterday'):longDay(day(d));
  return win(L('History'),h.length?h.map(({d,c})=>`<section class="hs"><h2>${name(d)}<button class="b push" data-back="${d}">${L('Go back to before this')}</button></h2><ul>${c.slice(0,8).map(x=>`<li>${say(x)}${x.k&&x.k!=cur_()&&!['new','gone'].includes(x.t)?` <span class="dim">(${title(x.k)})</span>`:''}</li>`).join('')}${c.length>8?`<li class="dim">${L`and ${c.length-8} more`}</li>`:''}</ul></section>`).join('')+`<section><p class="dim">${L('The last 30 days, kept only on this device.')}</p></section>`:`<section><div class="happy">${ham(72)}<span><b>${L('Nothing here yet')}</b>${L('When you change something, you can find it here and go back.')}</span></div></section>`);
}
// what comes out of the printer
export function paper(){
  if(!doc())return '';const m=mon(),l=C.canSpend(doc(),S.key,m);
  const t=g=>m[g].length?`<table><thead><tr><th>${T[g]}</th><th>${eur(sum(m,g))}</th></tr></thead><tbody>${m[g].map(r=>`<tr><td>${g=='bills'?`<i>${r.paid?'✓':''}</i>`:''}${esc(nm(r))||L('No name')}${(g=='bills'||g=='in')&&r.d&&C.due(doc(),S.key,r)!=null?` <small>${dateOf(doc(),S.key,r.d)}</small>`:''}${r.f=='yearly'||r.f=='weekly'?` <small>${eur(r.a)} ${L(r.f)}</small>`:''}${g=='spend'&&r.l?` <small>${L`of ${eur0(r.l)}`}</small>`:''}</td><td>${eur(per(r))}</td></tr>`).join('')}</tbody></table>`:'';
  return `<header>${mark(54)}<div><h1>${title(S.key)} ${S.key.slice(0,4)}</h1><p>${range(doc(),S.key)}</p></div><div class="lf"><p>${left(m)<0?L('Too much is planned'):l<0?L('Not enough for the bills'):past()?L('Left over'):L('Left to spend')}</p><b>${eur(l)}</b></div></header><div class="cols"><div>${t('in')}${t('bills')}</div><div>${t('spend')}${t('save')}</div></div>`;
}
function settings(){
  const s=doc().set,n=C.monthAt(doc(),cur_()).bills.find(r=>!r.paid&&r.n&&r.d),can='Notification'in window;
  return win(L('Settings'),`<section><h2>${ic('month')}${L('Payday')}</h2><label class="line">${L('I get paid on day')} <input class="fld num" style="width:62px" data-set="pay" value="${s.pay}" inputmode="numeric"> ${L('of the month')}</label><p class="dim">${L`Your month runs from ${range(doc(),cur_())}. Pick a day from 1 to 28.`}</p></section>
<section><h2>${ic('globe')}${L('Language')}</h2>${langs()}<p class="dim">${L('Only for this device. Names you typed yourself stay as they are.')}</p></section>
<section><h2>${ic('coins')}${L('Currency')}</h2><select class="fld wide" data-set="cur" aria-label="${L('Currency')}">${opts(CURS,s.cur)}</select><p class="dim">${L('This changes the sign only. The amounts stay the same.')}</p></section>
<section><h2>${ic('eye')}${L('What you see')}</h2><div class="seg vs fit" role="group" aria-label="${L('What you see')}">${[['1',L('Simple')],['',L('Everything')]].map(([v,n])=>`<button class="b ${simple()==!!v?'on':''}" data-simple="${v}" aria-pressed="${simple()==!!v}"><span>${n}</span></button>`).join('')}</div><p class="dim">${L('Simple shows your month and your goals. Everything adds the year, the views and the tools.')}</p></section>
<section><h2>${ic('rows')}${L('Rows')}</h2><div class="seg vs fit" role="group" aria-label="${L('Rows')}">${[['',L('Tight')],['1',L('Roomy')]].map(([v,n])=>`<button class="b ${!!look.roomy==!!v?'on':''}" data-roomy="${v}" aria-pressed="${!!look.roomy==!!v}"><span>${n}</span></button>`).join('')}</div><p class="dim">${L('Only for this device.')}</p></section>
<section><h2>${ic('bell')}${L('Bill reminders')}</h2>${can?`<label class="line"><input type="checkbox" class="tick" data-set="rem" ${s.rem?'checked':''}>${L('Remind me before a bill is due')}</label>${s.rem?`<div class="line"><label>${L('How early?')} <select class="fld" data-set="early">${opts(EARLY,s.early)}</select></label></div>${Notification.permission=='granted'?`<p class="dim">${n?L`For example: “${esc(nm(n))} is due in ${EARLY[s.early]}”.`+' ':''}${L('Reminders come while Škrečkuj is open.')}</p>`:Notification.permission=='denied'?`<p class="bad">${L('Your browser blocks reminders from Škrečkuj. Allow them in its site settings.')}</p>`:`<div class="line"><button class="btn" data-allow>${L('Allow on this device')}</button></div>`}`:''}`:`<p class="dim">${L('This browser can’t show reminders.')}</p>`}</section>
<section><h2>${ic('people')}${L('Share this budget')}</h2>${!acc?`<p class="dim">${L('Everyone you invite sees and changes the same rows. You need an account first.')}</p><div class="line"><a class="btn" href="#account">${L('Sign in or make an account')}</a></div>`:`<p class="dim">${L('Everyone here sees and changes the same rows. Each person uses their own account.')}</p>${acc.members.map(x=>`<div class="who"><i>${esc([...x][0].toUpperCase())}</i>${esc(x)}${x==acc.name?` (${L('you')})`:acc.owner?`<button class="b" data-kick="${esc(x)}">${L('Remove')}</button>`:''}</div>`).join('')}<div class="line">${acc.owner?`<button class="btn" data-invite>${L('Copy an invite link')}</button><span class="dim">${L('Works once, for 7 days.')}</span>`:`<button class="b" data-leave>${L('Leave this budget')}</button>`}</div>`}</section>
<section><h2>${ic('file')}${L('Files')}</h2><div class="line"><button class="btn" data-file="backup">${L('Save a backup')}</button><button class="b" data-file="open">${L('Open a backup')}</button></div><div class="line"><button class="btn" data-file="csv">${L('Save for Excel')}</button><button class="b" data-file="import">${L('Add rows from Excel (CSV)')}</button></div><div class="line"><a class="b" href="#bank">${L('Add payments from the bank')}</a></div><p class="dim">${L('To add rows, the file needs a Name and an Amount column.')}</p></section>
<section><h2>${ic('trash')}${L('Start from zero')}</h2><div class="line"><a class="b bad" href="#wipe">${L('Delete every row')}</a></div></section>`);
}
// asked before everything goes
function wipe(){
  const n=people().length;
  return win(L('Delete everything?'),`<section><p>${L('All months, goals, wishes and your balance will be gone. Then you set up Škrečkuj again.')}</p>${n?`<p class="bad">${L('You share this budget, so it is deleted for everyone in it.')}</p>`:''}<form data-form="wipe">${acc?field('pass',L('Your password'),'password','current-password'):''}${S.err?`<p class="bad" role="alert">${esc(L(S.err))}</p>`:''}<div class="line"><button class="btn del" ${S.wait?'disabled':''}>${S.wait?L('One moment…'):L('Yes, delete everything')}</button><a class="b" href="#settings">${L('No, keep it')}</a></div></form><p class="dim">${L('Not sure? Save a backup first.')} <button type="button" class="lk" data-file="backup">${L('Save a backup')}</button></p></section>`);
}
const field=(n,l,t,a,x='')=>`<label class="fl">${l}<input class="fld" name="${n}" type="${t}" autocomplete="${a}" required ${x}></label>`;
function account(){
  const f=S.form||'login',err=S.err?`<p class="bad" role="alert">${esc(L(S.err))}</p>`:'',wait=S.wait?'disabled':'';
  if(S.code)return win(L('Keep this code'),`<section><p>${S.codeBack?L('This is your new recovery code. The old one no longer works. It is the only way back in if you lose your phone or forget your password, so don’t keep it only on that phone.'):L('This is the only way back in if you forget your password. Write it down, or save it somewhere safe.')}</p><p class="code">${esc(S.code)}</p><div class="line"><button class="btn" data-copycode>${L('Copy it')}</button><button class="b" data-gotcode>${L('I have it')}</button></div></section>`);
  if(S.ask)return win(L('Which budget do you want?'),`<section><p>${L('There is a budget on this device, and another one in your account. Pick the one to keep.')}</p>${err}<div class="line"><button class="btn" data-keep="account">${L('The one in my account')}</button><button class="b" data-keep="device">${L('The one on this device')}</button></div><p class="dim">${L('The other one is replaced. Save a backup first if you are not sure.')}</p><div class="line"><button class="b" data-file="backup">${L('Save a backup of this device')}</button></div></section>`);
  const otp=`<label class="fl">${L('Code from your app')}<input class="fld otp" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" required></label>`;
  const form=(f,b,say,x='')=>`<form data-form="${f}">${b}${err}<div class="line"><button class="btn" ${wait}>${S.wait?L('One moment…'):say}</button>${x||`<button type="button" class="b" data-sec="">${L('Cancel')}</button>`}</div></form>`;
  if(S.two)return win(L('One more step'),`<section><p>${L('Open Authy, or the app you use, and type the 6 numbers it shows for Škrečkuj.')}</p>${form('otp',otp,L('Sign in'))}<p class="dim">${L('Lost your phone? Go back and choose “I forgot my password”. Your recovery code lets you in and turns two-factor off.')}</p></section>`);
  if(acc&&S.qr)return win(L('Two-factor'),`<section><p>${L('1. In Authy, tap “Add account” and scan this picture.')}</p><div class="qr"><svg viewBox="-3 -3 ${S.qr.n+6} ${S.qr.n+6}" role="img" aria-label="${L('QR code')}" shape-rendering="crispEdges"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff"/><path d="${S.qr.d}" fill="#000"/></svg><div><p class="dim">${L('On this phone already? Open it in the app, or copy the key into it.')}</p><div class="line"><a class="b" href="${esc(S.qr.uri)}">${L('Open in the app')}</a><button class="b" data-copykey>${L('Copy the key')}</button></div><p class="key">${S.qr.key.match(/.{4}/g).join(' ')}</p></div></div><p>${L('2. Type the 6 numbers the app shows now.')}</p>${form('twoon',otp,L('Turn it on'))}</section>`);
  if(acc&&S.sec=='two')return win(L('Two-factor'),`<section><p>${L('Signing in on a new device will ask for your password and a code from your phone. You need an app for it, like Authy. It is free.')}</p>${form('twonew',field('pass',L('Your password'),'password','current-password'),L('Next'))}</section>`);
  if(acc&&S.sec=='twooff')return win(L('Turn two-factor off'),`<section><p>${L('After this, the password alone is enough to sign in.')}</p>${form('twooff',field('pass',L('Your password'),'password','current-password')+otp,L('Turn it off'))}</section>`);
  if(acc&&S.sec=='pass')return win(L('Change password'),`<section><p class="dim">${L('Your other devices will be signed out.')}</p>${form('pass',field('old',L('Your password now'),'password','current-password')+field('pass',L('New password, 10 letters or more'),'password','new-password','minlength="10"'),L('Save the new password'))}</section>`);
  if(acc)return win(L('Account'),`<section><div class="who"><i>${esc([...acc.name][0].toUpperCase())}</i><b>${esc(acc.name)}</b><button class="b" data-out ${wait}>${L('Sign out')}</button></div><p class="dim">${status=='offline'?L('You are offline. Your changes are saved here and sync when you are back.'):status?esc(L(status)):behind()?L('Saving your changes…'):L('Everything is saved and synced.')}</p>${err}</section>${security()}<section><h2>${L('Delete my account')}</h2><p class="dim">${L('This removes your account and its budget from the server. The rows on this device stay.')}</p><form class="line" data-form="remove"><input class="fld" name="pass" type="password" autocomplete="current-password" placeholder="${L('Your password')}" aria-label="${L('Your password')}" required><button class="b bad" ${wait}>${L('Delete my account')}</button></form></section>`);
  const T_={login:[L('Sign in'),L('Sign in')],signup:[L('Make an account'),L('Make my account')],reset:[L('New password'),L('Save the new password')]}[f];
  return win(T_[0],`<section>${S.invite&&!S.join?`<p>${L('To share a budget, each of you needs an account. It takes a minute, and no email.')}</p>`:S.join?`<p>${L('Sign in or make an account to join the shared budget.')}</p>`:f=='signup'?`<p class="dim">${L('Your budget is then the same on all your devices. No email needed.')}</p>`:''}<form data-form="${f}">${field('name',L('Your name'),'text','username','maxlength="24" autocapitalize="none" spellcheck="false"')}${f=='reset'?field('code',L('Recovery code'),'text','off','spellcheck="false"'):''}${field('pass',f=='login'?L('Password'):L('New password, 10 letters or more'),'password',f=='login'?'current-password':'new-password',f=='login'?'':'minlength="10"')}${err}<div class="line"><button class="btn" ${wait}>${S.wait?L('One moment…'):T_[1]}</button></div></form></section><section class="line">${[['login',L('I have an account')],['signup',L('Make an account')],['reset',L('I forgot my password')]].filter(x=>x[0]!=f).map(([k,n])=>`<button class="b" data-to="${k}">${n}</button>`).join('')}</section>`);
}
const join=()=>win(L('Join a shared budget'),`<section><p>${L('You will see and change the same rows as the person who invited you.')}</p><p>${L('Your own budget is put away safely. It comes back when you leave.')}</p>${S.err?`<p class="bad" role="alert">${esc(L(S.err))}</p>`:''}<div class="line"><button class="btn" data-join ${S.wait?'disabled':''}>${L('Join')}</button><button class="b" data-nojoin>${L('No, thanks')}</button></div></section>`);

/* ---- first visit ---- */
// two-factor, the password, and where the account is signed in
function security(){
  const d=S.dev,ago=t=>{const x=new Date(t),n=C.daysSince(`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`);return n<1?L('today'):n<2?L('yesterday'):L`${n} {0|day|days} ago`};
  return `<section><h2>${ic('lock')}${L('Signing in')}</h2><div class="who"><span><b>${L('Two-factor')}</b><small class="${d?.two?'acc':''}">${!d?L('One moment…'):d.err?esc(L(d.err)):d.two?L('On. A new device needs a code from your phone.'):L('Off. The password alone is enough.')}</small></span>${!d||d.err?'':`<button class="${d.two?'b':'btn'}" data-sec="${d.two?'twooff':'two'}">${d.two?L('Turn off'):L('Turn on')}</button>`}</div><div class="who"><span><b>${L('Password')}</b></span><button class="b" data-sec="pass">${L('Change')}</button></div></section>${!d?.devices?'':`<section><h2>${ic('phone')}${L('My devices')}</h2>${[...d.devices].sort((a,b)=>b.me-a.me).map(x=>`<div class="who"><span><b>${esc(x.name)||L('Unknown device')}</b><small>${x.me?L('This device'):x.seen?L`Last used ${ago(x.seen)}`:L`Signed in ${ago(x.made)}`}</small></span>${x.me?'':`<button class="b" data-outdev="${esc(x.id)}">${L('Sign out')}</button>`}</div>`).join('')}${d.devices.length>1?`<div class="line"><button class="b" data-outdev="others">${L('Sign out every other device')}</button></div>`:''}</section>`}`;
}
export const welcome=()=>`<div class="wel">${mark(150)}<h1 aria-label="Škrečkuj">${word}</h1><p>${L('See what is left to spend.')}</p><button class="btn" data-start>${L('Start')}</button><p class="old">${L('Been here before?')} <a href="#account">${L('Sign in')}</a> ${L('or')} <button data-file="open">${L('open a backup')}</button></p>${langs()}</div>`;

/* ---- setup: four short steps for someone new ---- */
export const STARTERS=[['bills','Rent','home',1],['bills','Electricity','bolt',1],['bills','Internet','wifi',2],['bills','Phone','phone',2],['bills','Insurance','shield',1],['bills','Subscriptions','tv',3],
  ['spend','Food','cart',1],['spend','Transport','bus',2],['spend','Fun','game',3],['spend','Clothes','shirt',3],['spend','Health','heart',2],['spend','Kids','kid',2],['spend','Pets','paw',2]];
export function setup(){
  const s=S.setup,light=document.documentElement.dataset.theme=='light',d=C.emptyDoc(s.cur,s.pay);
  const pickOne=(k,l,v)=>`<div class="seg vs fit" role="group">${l.map(([x,n,i])=>`<button class="b ${x==v?'on':''}" data-${k}="${x}" aria-pressed="${x==v}">${i?ic(i):''}<span>${n}</span></button>`).join('')}</div>`;
  const chips=g=>`<div class="line">${STARTERS.map(([h,n,i],x)=>h!=g?'':`<button class="chip ${s.picks.includes(x)?'on':''}" data-supick="${x}" aria-pressed="${s.picks.includes(x)}">${ic(i)}${L(n)}</button>`).join('')}</div>`;
  const step=[
    ()=>`<h1>${L('Make it yours')}</h1><h2>${L('Language')}</h2>${langs()}<h2>${L('Currency')}</h2><select class="fld wide" data-su="cur" aria-label="${L('Currency')}">${opts(CURS,s.cur)}</select><h2>${L('Look')}</h2>${pickOne('sulook',[['light',L('Light'),'sun'],['dark',L('Dark'),'moon']],light?'light':'dark')}`,
    ()=>`<h1>${L('Your pay')}</h1><h2>${L('How much do you get each month?')}</h2><label class="amt"><span>${sign(s.cur)}</span><input data-su="inc" value="${esc(s.inc)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${L('How much do you get each month?')}"></label><h2>${L('Which day does it come?')}</h2><select class="fld wide" data-su="pay" aria-label="${L('Which day does it come?')}">${opts(Object.fromEntries(Array.from({length:28},(_,i)=>[i+1,lang=='en'?i+1:i+1+'.'])),s.pay)}</select><p class="dim">${L`Your month then runs from ${range(d,C.curKey(d))}.`}</p><h2>${L('How much is in your account now? You can skip this')}</h2><label class="amt sm2"><span>${sign(s.cur)}</span><input data-su="bal" value="${esc(s.bal)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${L('How much is in your account now? You can skip this')}"></label>`,
    ()=>`<h1>${L('What do you pay for?')}</h1><p class="dim">${L('Tap what fits. You can change it any time.')}</p><h2>${T.bills}</h2>${chips('bills')}<h2>${T.spend}</h2>${chips('spend')}`,
    ()=>`<h1>${L('Last things')}</h1><p class="dim">${L('Leave empty what you don’t need.')}</p><h2>${L('Are you saving for something?')}</h2><div class="sugoal"><input class="fld" data-su="goalN" value="${esc(s.goalN||'')}" maxlength="80" autocomplete="off" placeholder="${L('For example, a holiday')}" aria-label="${L('What are you saving for?')}"><label class="fld"><span class="dim">${sign(s.cur)}</span><input data-su="goalA" value="${esc(s.goalA||'')}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${L('How much do you need?')}"></label></div>
<h2>${L('Who is this budget for?')}</h2>${pickOne('suwho',[['me',L('Just me'),'user'],['two',L('With someone'),'people']],s.who||'me')}${s.who=='two'?`<p class="dim">${L('Next you make an account and get a link to send them.')}</p>`:''}
${'Notification'in window?`<h2>${L('Bill reminders')}</h2><label class="line"><input type="checkbox" class="tick" data-surem ${s.rem?'checked':''}>${L('Remind me before a bill is due')}</label>${s.rem?Notification.permission=='denied'?`<p class="bad">${L('Your browser blocks reminders from Škrečkuj. Allow them in its site settings.')}</p>`:`<p class="dim">${L('Give each bill a day. Škrečkuj tells you the day before, while it is open.')}</p>`:''}`:''}`,
  ][s.step]();
  return `<div class="wel su"><div class="sucard"><div class="sutop">${mark(44)}<div class="dots" aria-label="${s.step+1} / 4">${[0,1,2,3].map(i=>`<i class="${i<=s.step?'on':''}"></i>`).join('')}</div><button class="b" data-suskip>${L('Skip')}</button></div><section>${step}</section><div class="sunav">${s.step?`<button class="b" data-sugo="-1">${ic('left')}${L('Back')}</button>`:''}<button class="btn push" data-sugo="1">${s.step<3?L('Next'):s.who=='two'?L('Make an account'):L('Show my budget')}</button></div></div></div>`;
}

/* ---- language ---- */
const langs=()=>`<div class="seg vs fit" role="group" aria-label="${L('Language')}">${Object.entries(LANGS).map(([k,n])=>`<button class="b ${k==lang?'on':''}" data-lang="${k}" lang="${k}" aria-pressed="${k==lang}"><span>${n}</span></button>`).join('')}</div>`;

/* ---- I just spent ---- */
export const spentBtn=()=>isCur()?`<div class="sbs"><a class="btn sbtn" href="#spent">${ic('plus')}<span>${L('I just spent')}</span></a></div>`:'';
// one line: "lidl 24"
export function quickOut(){
  const q=S.quick?.trim()?C.quick(doc(),S.quick):null;if(!q?.a)return '';const to=mon().spend.find(r=>r.id==q.to);
  return `<button class="btn" data-qadd title="${to?L('Add'):L('Pick where it goes')}">${to?`${icon('spend',to)}<span>${esc(nm(to))||L('No name')}</span>`:`${ic('plus')}<span>${L('Where to?')}</span>`}${M(q.a)}</button>`;
}
const quick=say=>isCur()?`<div class="qk"><input class="fld" data-quick value="${esc(S.quick||'')}" maxlength="100" autocomplete="off" enterkeyhint="done" placeholder="${say}" aria-label="${L('What you bought and how much it was')}"><div id="qo">${quickOut()}</div></div>`:'';
// what the receipt reader is doing, or what it found
export const scanBox=s=>!s.scan?`<button class="scan" data-scan>${ic('scan')}<span><b>${L('Scan a receipt')}</b><small>${L('Škrečkuj fills in the rest')}</small></span></button>`:s.scan=='busy'?`<div class="scan busy" role="status"><span><b>${L('Reading the receipt…')}</b><small>${L('The picture stays on this device.')}</small><span class="track"><i style="width:${Math.round((s.done||0)*100)}%"></i></span></span></div>`:`<div class="scan ${s.scan}" role="status">${s.thumb?`<img src="${s.thumb}" alt="">`:ic('scan')}<span><b>${s.scan=='ok'?L('Got it. Is it right?'):s.fx?L`This receipt is in ${s.fx[1]}, not in ${sign()}.`:s.scan=='maybe'?L('Check the amount, please.'):L('I can’t read this one.')}</b><small>${s.scan=='no'?L('Type it in, or try a sharper photo.'):s.fx?L`It says ${s.fx[0]}. Type how much that is in ${sign()}.`:L('Read from your receipt')}</small></span><button class="b" data-scan>${L('Another photo')}</button></div>`;
// under “What was it?”: names from before, and one button when Škrečkuj knows the place
export function sug(s,gap){
  const m=C.monthAt(doc(),gap?cur_():C.keyOf(doc(),s.d)).spend,to=s.to&&m.find(r=>r.id==s.to),may=to?[]:C.maybe(doc(),s.n,gap?undefined:s.d),me=C.known(doc(),s.n),oft=gap||s.a||s.n||s.scan?[]:C.often(doc()).map(x=>C.plain(x.n).trim()),l=C.names(doc(),s.n).filter(x=>x.t!=me?.t&&!oft.includes(x.t));
  return `${l.length?`<div class="line">${l.map(x=>{const r=C.monthAt(doc(),cur_()).spend.find(r=>r.id==x.id);return `<button class="chip" data-sug="${esc(x.n)}">${icon('spend',r)}<span>${esc(x.n)}</span><small>${esc(nm(r))}</small></button>`}).join('')}</div>`:''}${may.length?`<div class="line may"><span class="dim">${L('Maybe here?')}</span>${may.map(r=>`<button class="chip" data-${gap?'gapto="to:':'spto="'}${r.id}">${icon('spend',r)}<span>${esc(nm(r))||L('No name')}</span></button>`).join('')}</div>`:''}${to?`<button class="btn wide" data-${gap?'gapto="to:':'spto="'}${to.id}">${icon('spend',to)}<span>${L`Add to ${esc(nm(to))||L('No name')}`}</span></button>`:''}`;
}
// what you pay again and again, with its price
const again=s=>{const l=s.a||s.n||s.scan?[]:C.often(doc());return l.length?`<div class="oft"><span class="dim">${L('The same again?')}</span><div>${l.map(x=>{const r=C.monthAt(doc(),cur_()).spend.find(r=>r.id==x.id);return `<button class="chip" data-oft="${esc(x.k)}">${icon('spend',r)}<span>${esc(x.n)}</span>${M(x.a)}</button>`}).join('')}</div></div>`:''};
function spent(){
  const s=S.spent,m=C.monthAt(doc(),C.keyOf(doc(),s.d)),t=C.dayBack(0),y=C.dayBack(1),first=Object.keys(doc().months).sort()[0],min=C.dayAt(doc(),first,0);
  const ed=s.edit,other=s.d!=t&&s.d!=y;
  return win(ed?L('Change the payment'):L('I just spent'),`<section class="sp1">${ed?'':`<div id="scan">${scanBox(s)}</div>${again(s)}`}<label class="amt"><span>${sign()}</span><input data-sp="a" value="${esc(s.a)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${L('Amount')}"></label>
<input class="fld wide" data-sp="n" value="${esc(s.n)}" maxlength="80" autocomplete="off" placeholder="${L('What was it? For example, the name of a game')}" aria-label="${L('What was it? You can skip this')}"><div class="sug">${ed?'':sug(s)}</div>
<div class="line">${[[t,L('Today')],[y,L('Yesterday')]].filter(x=>x[0]>=min).map(([d,n])=>`<button class="chip ${s.d==d?'on':''}" data-spday="${d}" aria-pressed="${s.d==d}">${L(n)}</button>`).join('')}<label class="chip dayb ${other?'on':''}" title="${L('Another day')}">${ic('month')}${other?short(day(s.d)):''}<input type="date" data-sp="d" value="${s.d}" min="${min}" max="${t}" aria-label="${L('Another day')}"></label></div></section>
<section><h2>${L('Where does it go?')}</h2><div class="tiles">${m.spend.map(r=>`<button class="tile ${s.to==r.id?'on':''}" data-spto="${r.id}">${icon('spend',r)}<b>${esc(nm(r))||L('No name')}</b><small class="${r.l&&r.a>r.l?'bad':''}">${r.l?r.a>r.l?L`${M(r.a-r.l,eur0)} over`:L`${M(r.l-r.a,eur0)} left`:M(r.a,eur0)}</small></button>`).join('')}${ed?'':`<button class="tile" data-spto="new">${ic('plus')}<b>${L('Something else')}</b><small>${L('Makes a new row')}</small></button>`}</div></section>${ed?`<section class="line foot"><button class="btn" data-spsave>${L('Save')}</button><button class="b" data-spback>${L('Cancel')}</button></section>`:''}`);
}

/* ---- one row: its last 12 months and its payments ---- */
function item(){
  const {g,id}=S.item,k=S.key,r=mon()[g].find(r=>r.id==id);if(!r)return win(L('Past months'),`<section><p>${L('This row is gone.')}</p></section>`);
  const l=C.past(doc(),g,id,k),seen=l.filter(x=>x.a!=null),done=seen.slice(0,-1).filter(x=>x.a>0),avg=done.length?done.reduce((t,x)=>t+x.a,0)/done.length:0,now=per(r),d=now-avg,lim=g=='spend'&&r.l||0;
  const top=Math.max(...l.map(x=>x.a||0),lim)||1,max=seen.reduce((a,x)=>x.a>a.a?x:a,{a:0}).k,mY=x=>`${title(x)} ${x.slice(0,4)}`;
  const hand=C.cents(r.a-C.logged(r)),log=[...(r.log||[])].reverse().sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
  return win(esc(nm(r))||L('No name'),`<section><p class="dim">${title(k)}${isCur()?` ${L('so far')}`:''}</p><div class="big">${M(now)}</div>${avg?`<p>${L`Usually about ${M(avg,eur0)} a month.`} ${Math.abs(d)<.5?'':d>0?L`This is ${M(d,eur0)} more.`:L`This is ${M(-d,eur0)} less.`}</p>`:''}</section>
<section><button class="b past" data-icon="${g}:${id}">${icon(g,r)}${L('Change the icon')}</button></section>
<section><h2>${L('The last 12 months')}</h2>${seen.length<2?`<p class="dim">${L('After next month you can compare here.')}</p>`:`<div class="colz one">${lim?`<hr style="bottom:calc(24px + (100% - 46px)*${lim/top})" title="${L('Limit')}"><em class="lim" style="bottom:calc(24px + (100% - 46px)*${lim/top})">${L('Limit')}</em>`:''}${l.map(x=>`<button class="col ${x.k==k?'on':''}" ${x.a==null?'disabled':`data-open="${x.k}"${tip(`${mY(x.k)}: ${eur(x.a)}`)}`} aria-label="${mY(x.k)}${x.a==null||look.hide?'':': '+esc(eur(x.a))}"><span class="up1"><i style="height:${(x.a||0)/top*100}%">${x.a&&(x.k==k||x.k==max)?M(x.a,eur0):''}</i></span><em>${M3[+x.k.slice(5)-1]}</em></button>`).join('')}</div>`}</section>
${g=='spend'?`<section><h2>${L`Payments in ${title(k)}`}</h2>${log.length?`<div class="lg">${log.map(e=>`<div><span class="dim">${short(day(e.d))}</span><input class="fld" data-lognote="${e.id}" value="${esc(e.n||'')}" maxlength="80" autocomplete="off" placeholder="${L('What was it?')}" aria-label="${L('What was it?')}">${M(e.a)}<button data-editpay="${e.id}" aria-label="${L('Change the payment')}" title="${L('Change the payment')}">${ic('pen')}</button><button data-unspend="${e.id}" aria-label="${L('Remove')}" title="${L('Remove')}">${ic('trash')}</button></div>`).join('')}${Math.abs(hand)>.004?`<div class="dim"><span></span><span>${L('Typed in by hand')}</span>${M(hand)}</div>`:''}</div>`:`<p class="dim">${L('Use “I just spent”, and each payment shows up here.')}</p>`}${isCur()?`<div class="line"><button class="btn" data-spfor="${id}">${L('I just spent')}</button></div>`:''}</section>`:''}`);
}

/* ---- the icon of a row ---- */
function icons(){
  const {g,id}=S.item,r=mon()[g].find(r=>r.id==id);if(!r)return win(L('Change the icon'),`<section><p>${L('This row is gone.')}</p></section>`);
  return win(L('Change the icon'),`<section class="icp" style="--g:var(--${g})"><p><span class="gi">${icon(g,r)}</span><b>${esc(nm(r))||L('No name')}</b><button class="chip ${r.i?'':'on'}" data-pick="" aria-pressed="${!r.i}">${L('By the name')}</button></p>${Object.entries(C.ICONS).map(([t,l])=>`<h2>${L(t)}</h2><div class="ics">${l.map(i=>`<button class="${r.i==i?'on':''}" data-pick="${i}" aria-pressed="${r.i==i}" aria-label="${L(ICN[i])}" title="${L(ICN[i])}">${ic(i)}</button>`).join('')}</div>`).join('')}</section>`);
}

/* ---- the balance is not what Škrečkuj expected: where did it go? ---- */
function gap(){
  const {left:l,a}=S.gap,m=mon(),t=Math.abs(l),bills=m.bills.filter(r=>!r.paid&&r.a>0&&r.a<=t+.004&&C.due(doc(),S.key,r)!=null).sort((x,y)=>Math.abs(x.a-t)-Math.abs(y.a-t)).slice(0,3);
  const tile=(k,i,n,s)=>`<button class="tile ${S.gap.to&&k=='to:'+S.gap.to?'on':''}" data-gapto="${k}">${i}<b>${n}</b><small>${s}</small></button>`;
  if(l<0)return win(L`${M(t)} more than expected`,`<section><p>${L('Your account has more in it than Škrečkuj thought. Did you get some money?')}</p><div class="tiles">${tile('more',ic('in'),L('Yes, I got money'),L('Adds it to your income'))}${tile('skip',ic('ok'),L('No, just fix it'),L('Only the balance changes'))}</div></section>`);
  return win(L`${M(t)} is missing`,`<section class="sp1"><p>${L('Tap where it went. If it was more than one thing, type the first amount and tap, then the next.')}</p><label class="amt"><span>${sign()}</span><input data-gap value="${esc(a??num(t))}" inputmode="decimal" autocomplete="off" aria-label="${L('Amount')}"></label><input class="fld wide" data-gapn value="${esc(S.gap.n||'')}" maxlength="80" autocomplete="off" placeholder="${L('What was it? For example, the name of a game')}" aria-label="${L('What was it? You can skip this')}"><div class="sug">${sug(S.gap,true)}</div></section>
${bills.length?`<section><h2>${L('Was it a bill?')}</h2><div class="tiles">${bills.map(r=>tile('bill:'+r.id,icon('bills',r),esc(nm(r))||L('No name'),L`${M(r.a)}, marks it paid`)).join('')}</div></section>`:''}
<section><h2>${L('Where did it go?')}</h2><div class="tiles">${m.spend.map(r=>tile('to:'+r.id,icon('spend',r),esc(nm(r))||L('No name'),r.l?r.a>r.l?L`${M(r.a-r.l,eur0)} over`:L`${M(r.l-r.a,eur0)} left`:M(r.a,eur0))).join('')}${m.save.length&&doc().set.sav?.away?tile('save',ic('save'),L('Into savings'),L('It is in your budget already')):''}${tile('dunno',ic('search'),L('I don’t know'),L('Counts as spent'))}</div></section><section><button class="b" data-gapto="skip">${L('Don’t count it, just fix the balance')}</button></section>`);
}

const invite=()=>win(L('Invite someone'),`<section><p>${L('Send them this link. Whoever opens it sees and changes the same budget as you.')}</p><div class="line"><button class="btn" data-invite>${L('Copy an invite link')}</button><span class="dim">${L('Works once, for 7 days.')}</span></div><p class="dim">${L('You can do this later too, in Settings.')}</p></section>`);

export const PAGES={month,pays,year,goals,ahead,whatif,subs},WINS={recap,settings,wipe,account,join,bank,history,spent,item,icons,invite,gap};
