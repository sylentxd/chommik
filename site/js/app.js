// Puts the pages on the screen and listens to clicks and typing.
import * as C from './core.js';
import {S,look,some,tidy,$,$$,esc,eur,num,M,mon,cur_,edit,undo,setDoc,save,onSave,goalEdit,keepLook,toast,rowOf,days,forgetDays,seat} from './ui.js';
import {cards,quickOut,PAGES,WINS,EASY,sug,scanBox,nav,menu as menuHtml,welcome,setup,STARTERS,ham,paper,shut} from './pages.js';
import {ic} from './art.js';
import * as sync from './sync.js';
import {L,lang,title,M3,nm,short,day as dayOf} from './lang.js';
import {wrap} from './anim.js';

const app=$('#app'),win=$('#win'),dlg=$('#find'),menu=$('#menu');
let page='month',lastWin='',down=false,wait=false;
const hash=()=>location.hash.slice(1),go=p=>{
  if(hash()==p)return render();
  // closing a window goes back in the browser's history, so the phone's own back button never opens it again
  const n=p==cur?.prev?1:p==page&&cur?.w||0;
  if(!n){location.hash=p;return}
  if(!leaving){leaving=quiet=true;history.go(-n)}
};
// where we are: w is how many windows deep (null when the app was opened in one), prev is the place before
let cur=history.state?.h?history.state:null,leaving=false,quiet=false;S.cur=cur;
function arrive(){
  const h=hash()||'month',st=history.state;
  if(st?.h){cur=st;if(!quiet){if(st.item)S.item=st.item;if(h=='pays')S.payOf=st.pay||''}}
  else{cur={h,w:!WINS[h]?0:cur?.w==null?null:cur.w+1,prev:cur?.h,item:S.item,pay:S.payOf,from:!!S.from};history.replaceState(cur,'')}
  S.cur=cur;S.from=leaving=quiet=false;
}

/* ---- drawing ---- */
const render=wrap(()=>{
  const h=hash(),f=document.activeElement,sel=f&&['g','id','p','goal','gp','gedit','gap','gapn','gapto','lognote','sp','su','sugo','supick','sulook','suwho','set','wa','off','bal','more','move','view','mo','yr','pr','fold','free','wish','wp','grip','om','quick','put','putaway','take','loanday','payof','bk','roomy','simple'].filter(k=>f.dataset[k]!=null).map(k=>`[data-${k}="${CSS.escape(f.dataset[k])}"]`).join('');
  // typed but not saved yet, while something else redraws the page
  const typed=f&&f.matches('input:not([type=checkbox],[type=radio])')&&f.value!=f.defaultValue?[f.value,f.selectionStart,f.selectionEnd]:null,inApp=app.contains(f),kept=win.open&&lastWin==h?$$('form input',win).map(i=>i.value):null,wy=win.scrollTop;
  document.body.classList.toggle('hide',look.hide);document.body.classList.toggle('roomy',!!look.roomy);
  if(PAGES[h])page=h;else if(!WINS[h])page='month';
  if(h=='spent'&&!S.spent)S.spent=fresh();
  const w=WINS[h]&&(S.doc||h=='account'||h=='join')&&(h!='item'&&h!='icons'||S.item)&&(h!='gap'||S.gap)&&(h!='invite'||sync.acc)?h:'';
  document.body.classList.toggle('start',!S.doc||!!S.setup);
  if(!S.doc||S.setup){if(S.setup)app.innerHTML=setup();else if(!app.querySelector('.wel')||app.querySelector('.su'))app.innerHTML=welcome()}
  else{
    if(!S.key)S.key=cur_();
    const box=['.sheet','.two','main','aside'],y=app.dataset.page==page+S.key+look.view?box.map(b=>$(b)?.scrollTop||0):null;
    app.innerHTML=nav(page)+`<main>${PAGES[page]()}</main>`;app.dataset.page=page+S.key+look.view;
    if(y)box.forEach((b,i)=>{if(y[i]&&$(b))$(b).scrollTop=y[i]});
  }
  if(w){win.innerHTML=WINS[w]();if(!win.open)win.showModal();if(lastWin==w){win.scrollTop=wy;const l=$$('form input',win);if(kept?.length==l.length)l.forEach((i,n)=>{if(!i.value)i.value=kept[n]})}lastWin=w}
  else{if(win.open)win.close();lastWin=''}
  if(sel){const e=$(sel,inApp?app:win.open?win:app);if(e&&e!=document.activeElement){if(f.closest('.row.open'))e.closest('.row')?.classList.add('open');e.focus({preventScroll:true});if(typed){e.value=typed[0];e.setSelectionRange?.(typed[1],typed[2])}else if(e.matches('.a'))e.select()}}
  seat();openRow();
  document.title=!S.doc||page=='month'?'Škrečkuj':`${document.querySelector('.pane h1')?.textContent||'Škrečkuj'} · Škrečkuj`;
});
// the options under a row open once the click is done: opening them earlier moves the page under the pointer
function openRow(){if(down)return;const f=document.activeElement,r=f?.matches?.('[data-p=paid],.pm')?null:f?.closest?.('.row');$$('.row.open').forEach(x=>x!=r&&x.classList.remove('open'));r?.classList.add('open')}
// a redraw between press and release would swallow the click
const later=()=>{if(down)wait=true;else setTimeout(render)};
addEventListener('pointerdown',()=>down=true,true);
for(const e of['pointerup','pointercancel'])addEventListener(e,()=>{down=false;if(wait){wait=false;setTimeout(render,30)}else setTimeout(openRow,30);setTimeout(sweep,40)},true);
for(const e of['focusin','focusout'])addEventListener(e,()=>setTimeout(()=>{openRow();sweep()}));
// a row or a wish left empty goes away by itself
function sweep(){
  if(!S.doc||S.setup||down||after||win.open||document.body.classList.contains('moving'))return;
  const f=document.activeElement,row=f?.closest?.('.row')?.dataset.k?.split(':')[1],ws=f?.closest?.('.ws')?.dataset.w,l=C.blanks(S.doc,S.key,row),w=(S.doc.wish||[]).filter(x=>x.id!=ws&&!x.n.trim()&&!x.a);
  if(!l.length&&!w.length)return;
  tidy(doc=>{for(const m of Object.values(doc.months))for(const g of C.GROUPS)if(m[g].some(r=>l.includes(r.id)))m[g]=m[g].filter(r=>!l.includes(r.id));for(const id of l)delete doc.goals[id];if(w.length){doc.wish=doc.wish.filter(x=>!w.includes(x));if(!doc.wish.length)delete doc.wish}});later();
}

const day=(v,top)=>Math.min(top,Math.max(1,parseInt(v)||1));
const focusRow=(g,id,p='a')=>{if(shut(g)){(look.fold??={})[g]=false;keepLook();render()}const f=$(`.row [data-g="${g}"][data-id="${id}"][data-p="${p}"]`);f?.focus();f?.select()};
const open=k=>{S.key=k;look.view='list';keepLook();go('month')};

/* ---- typing ---- */
addEventListener('change',e=>{
  const t=e.target,d=t.dataset;
  if(d.p){
    const r0=rowOf(d.g,d.id);if(!r0)return;
    edit((m,doc)=>{const was=d.g!='in'&&(d.p=='a'||d.p=='paid')?C.inAccount(doc):null;
      const r=m[d.g].find(r=>r.id==d.id);
      if(d.p=='paid'){r.paid=t.checked;if(r.auto&&!t.checked)r.held=true;else delete r.held}
      else if(d.p=='auto'){r.auto=t.checked;delete r.held;if(r.auto){r.d??=doc.set.pay;C.autoPay(doc)}}
      else if(d.p=='chg'){r.chg=t.checked;r.est=t.checked&&!r.paid}
      else if(d.p=='a'){r.a=C.parse(t.value);r.est=false}
      else if(d.p=='l')r.l=C.parse(t.value)||undefined;
      else if(d.p=='d')r.d=t.value.trim()?day(t.value,31):undefined;
      else if(d.p=='m')r.m=+t.value;
      else if(d.p=='by')r.by=t.value||undefined;
      else if(d.p=='n'){r.n=t.value.trim();r.own=true}
      else if(d.p=='f'){r.f=t.value;if(r.f=='yearly'){r.d??=doc.set.pay;r.m??=C.at(doc,S.key,C.ord(doc,S.key,r.d)).getMonth()+1}}
      C.already(doc,was);
    });
  }
  else if(d.goal){
    const v=C.parse(t.value),id=d.goal,at=cur_();if(page=='goals')S.ge=id;
    if(!S.doc.months[S.key]?.save.some(r=>r.id==id)&&page=='goals')S.key=cur_();
    goalEdit(id,d.gp=='kind'?{kind:t.value,...(t.value=='loan'?{start:0,at}:{})}:d.gp=='owed'||d.gp=='saved'?{start:v,at}:{[d.gp]:d.gp=='rate'?Math.min(v,200):v});
    if(d.gp=='kind'&&t.value=='loan'){const r=S.doc.months[S.key].save.find(r=>r.id==id);if(r.p!=1){r.p=1;save()}}
  }
  else if(d.put){const v=C.parse(t.value);S.key=cur_();edit((m,doc)=>{if(d.put=='d')C.setDay(doc,t.value.trim()?day(t.value,31):0);else C.putAside(doc,v,d.put=='now')})}
  else if('putaway'in d){S.key=cur_();edit((m,doc)=>C.setAway(doc,t.checked));if(S.doc.set.bal)toast(L`“In my account” is now ${eur(C.inAccount(S.doc))}.`,true)}
  else if(d.take){let x=0;S.key=cur_();edit((m,doc)=>{x=C.takeOut(doc,d.take,C.parse(t.value))});if(x)toast(L`${eur(x)} taken out of savings. ${eur(C.canSpend(S.doc,S.key,mon()))} left to spend.`,true)}
  else if(d.loanday){S.key=cur_();S.ge=d.loanday;edit(m=>{const r=m.save.find(r=>r.id==d.loanday);if(r)r.d=t.value.trim()?day(t.value,31):undefined})}
  else if('surem'in d){if(!S.setup)return;S.setup.rem=t.checked;keepSetup();if(t.checked)allow()}
  else if(d.su){if(!S.setup)return;S.setup[d.su]=d.su=='pay'?+t.value:t.value;keepSetup();if(d.su!='cur'&&d.su!='pay')return}
  else if(d.sp){if(!S.spent)return;S.spent[d.sp]=d.sp=='d'?(t.value&&t.value<=C.dayBack(0)?t.value:C.dayBack(0)):t.value;if(d.sp!='d')return}
  else if(d.set){
    edit((m,doc)=>{doc.set[d.set]=d.set=='pay'?day(t.value,28):d.set=='early'?+t.value:t.type=='checkbox'?t.checked:t.value});
    if(d.set=='pay')S.key=cur_();
    if(d.set=='rem'&&t.checked)allow();
  }
  else if(d.wish)edit((m,doc)=>{const w=doc.wish.find(w=>w.id==d.wish);if(d.wp=='a')w.a=C.parse(t.value);else w.n=t.value.trim()});
  else if(d.bk){const p=S.bank[d.bk],s=C.shop(p.n);for(const x of S.bank)if(x==p||s&&!x.to&&C.shop(x.n)==s&&x.a>0==p.a>0)x.to=t.value}
  else if('bal'in d){
    // counted from an earlier balance: what is missing went somewhere, so ask
    const v=t.value.trim(),bal=C.parse(v)*(/^\D*[-−]/.test(v)?-1:1),was=S.doc.set.bal?.o!=null?C.inAccount(S.doc):null;
    edit((m,doc)=>{if(v)C.setBal(doc,bal);else doc.set.bal=undefined});S.balEdit=false;
    if(v&&was!=null){const l=C.cents(was-bal);if(l){S.key=cur_();S.gap={bal,left:l};go('gap')}else toast(L('It is right. Nothing is missing.'))}
  }
  else if(d.lognote){const id=S.item?.id;edit(m=>{const e=m.spend.find(r=>r.id==id)?.log?.find(e=>e.id==d.lognote);if(e){const v=t.value.trim();if(v)e.n=v;else delete e.n}})}
  else if('gapn'in d){if(S.gap)S.gap.n=t.value;return}
  else if('gap'in d){if(S.gap)S.gap.a=t.value;return}
  else if(d.wa)S.what.a[d.wa]=C.parse(t.value);
  else if(d.off)S.what.off[d.off]=!t.checked;
  else if('more'in d)S.what.more=C.parse(t.value);
  else if(t.name=='c')S.choice=t.value;
  else return;
  later();
});
addEventListener('input',e=>{
  if(e.target.name=='otp'&&/^\D*(\d\D*){6}$/.test(e.target.value)&&!S.wait)e.target.form.requestSubmit();
  const d=e.target.dataset,v=e.target.value;
  if(e.target.id=='sq')hits();
  if('quick'in d){S.quick=v;$('#qo').innerHTML=quickOut()}
  if(d.su&&d.su!='cur'&&d.su!='pay'&&S.setup){S.setup[d.su]=v;keepSetup()}
  if('gapn'in d&&S.gap){S.gap.n=v;guess(S.gap)}
  if('gap'in d&&S.gap){S.gap.a=v;e.target.closest('.amt').classList.remove('bad')}
  if(d.sp&&d.sp!='d'&&S.spent){S.spent[d.sp]=v;e.target.closest('.amt')?.classList.remove('bad');if(d.sp=='n')guess(S.spent)}
});
/* ---- I just spent ---- */
// a name from before goes where it went last time, unless a place was picked already
function guess(s){
  if(s.edit)return;const x=C.known(S.doc,s.n);if(x&&(!s.to||s.auto)){s.to=x.id;s.auto=true}else if(!x&&s.auto){s.to='';s.auto=false}
  const b=$('.sug',win);if(b)b.innerHTML=sug(s,s==S.gap);
  for(const t of $$('.tile',win))t.classList.toggle('on',!!s.to&&(t.dataset.spto??t.dataset.gapto?.slice(3))==s.to);
}
const fresh=()=>({a:'',n:'',d:C.dayBack(0)});
function addSpent(to){
  const s=S.spent,a=C.parse(s.a),f=$('[data-sp=a]',win);
  if(!a){f.focus();f.closest('.amt').classList.add('bad');return toast(L('Type how much first.'))}
  S.key=C.keyOf(S.doc,s.d);let r;edit((m,doc)=>{r=C.spent(doc,{to,a,d:s.d,n:s.n.trim()});C.learn(doc,s.firm,s.read,s.n.trim());r.n||=L('Something else')});S.spent=null;S.key=cur_();if(page=='pays')S.payOf='';go(page=='pays'?'pays':'month');
  toast(L`${eur(a)} added to ${nm(r)||L('Something else')}. ${eur(C.canSpend(S.doc,S.key,mon()))} left to spend.`,true);
}
addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.dataset?.sp){e.preventDefault();const n=S.spent;if(n.edit)return saveSpent();n.to?addSpent(n.to):(e.target.dataset.sp=='a'?$('[data-sp=n]',win):$('.tile',win)).focus()}});
// "lidl 24" and Enter. When Škrečkuj does not know the place, it asks
function addQuick(){
  const q=C.quick(S.doc,S.quick||'');if(!q.a){$('[data-quick]')?.focus();return toast(L`Type how much too, like “lidl ${some()}”.`)}
  S.quick='';const i=$('[data-quick]');if(i)i.value='';
  S.spent={a:num(q.a),n:q.n,d:C.dayBack(0)};if(q.to)addSpent(q.to);else go('spent');
}
addEventListener('keydown',e=>{if(e.key=='Enter'&&'quick'in(e.target.dataset||{})){e.preventDefault();addQuick()}});
// change a payment that is there already
function saveSpent(){
  const s=S.spent,a=C.parse(s.a),f=$('[data-sp=a]',win);if(!a){f.focus();f.closest('.amt').classList.add('bad');return toast(L('Type how much first.'))}
  let r;S.key=s.k;edit((m,doc)=>{r=C.respend(doc,s.k,s.from,s.edit,{to:s.to,a,d:s.d,n:s.n.trim()})});if(!r)return go('month');
  if(s.list){S.key=C.keyOf(S.doc,s.d);S.payOf='';go('pays');return toast(L('Saved.'),true)}
  S.key=C.keyOf(S.doc,s.d);S.item={g:'spend',id:r.id};go('item');toast(L('Saved.'),true);
}
/* ---- a receipt: a photo on the phone, a picture on the computer ---- */
const showScan=()=>{const e=$('#scan',win);if(e&&S.spent)e.innerHTML=scanBox(S.spent)};
async function scan(file){
  if(!S.doc||S.setup||!file?.type.startsWith('image/'))return;
  if(hash()!='spent'||!S.spent||S.spent.edit){S.spent=fresh();if(hash()=='spent')render();else go('spent')}
  const s=S.spent;Object.assign(s,{scan:'busy',done:0,fx:null});const was=[s.a,s.n];setTimeout(showScan);
  let x;try{x=await (await import('./receipt.js')).read(file,p=>{if(S.spent!=s||p<=s.done)return;s.done=p;const i=$('#scan .track i',win);if(i)i.style.width=Math.round(p*100)+'%'})}catch(e){console.warn(e);x=null}
  if(S.spent!=s)return;
  if(!x?.a){s.scan='no';s.thumb=x?.thumb;if(!x&&!navigator.onLine)toast(L('The first scan needs the internet.'));return render()}
  const first=C.dayAt(S.doc,Object.keys(S.doc.months).sort()[0],0);
  s.scan=x.sure?'ok':'maybe';s.thumb=x.thumb;
  // another currency: show it, but never count it as this one. And what was typed while it was reading stays
  if(x.cur&&x.cur!=S.doc.set.cur){s.scan='maybe';s.fx=[num(x.a)+' '+x.cur,x.cur];if(s.a==was[0])s.a=''}else if(s.a==was[0])s.a=num(x.a);
  s.firm=x.firm;s.read=x.meal?L(x.meal):x.n;const n=S.doc.firms?.[x.firm]||s.read;if(n&&s.n==was[1])s.n=n;if(x.d&&x.d>=first)s.d=x.d;
  // the place: where this shop went last time, or where shops like it go
  s.to='';s.auto=false;const k=C.known(S.doc,s.n),[g,id]=k?['spend',k.id]:C.place(S.doc,{n:s.n,d:s.d,a:-x.a}).split(':');if(g=='spend'){s.to=id;s.auto=true}
  document.activeElement?.blur?.();render();$(s.fx?'[data-sp=a]':'.sug .btn',win)?.focus();
}
addEventListener('paste',e=>{const f=[...e.clipboardData?.files||[]].find(f=>f.type.startsWith('image/'));if(f){e.preventDefault();scan(f)}});
const carried=e=>[...e.dataTransfer?.items||[]].some(i=>i.kind=='file');
addEventListener('dragover',e=>{if(S.doc&&carried(e))e.preventDefault()});
addEventListener('drop',e=>{const f=[...e.dataTransfer?.files||[]].find(f=>f.type.startsWith('image/'));if(e.dataTransfer?.files.length)e.preventDefault();if(f)scan(f)});
/* ---- setup ---- */
// picking a language loads the page again, so the answers wait here
const keepSetup=()=>{try{S.setup?sessionStorage.setItem('chomik-setup',JSON.stringify(S.setup)):sessionStorage.removeItem('chomik-setup')}catch{}};
function begin(s){
  look.lang=lang;look.simple??=true;delete look.again;keepLook();S.setup=null;keepSetup();S.ge='';
  const d=S.doc=C.emptyDoc(s.cur,s.pay);S.key=cur_();const m=d.months[S.key]=C.emptyMonth(),row=(n,a,x)=>({id:C.uid(),n:L(n),a,f:'monthly',...x});
  m.in.push(row('Salary',C.parse(s.inc),{d:s.pay}));STARTERS.forEach(([g,n,,p],i)=>{if(s.picks.includes(i))m[g].push(row(n,0,{p}))});
  if(s.bal?.trim())C.setBal(d,C.parse(s.bal)*(/^\D*[-−]/.test(s.bal)?-1:1));
  const name=s.goalN?.trim(),need=C.parse(s.goalA||'');
  if(name||need){const r={...row('',0,{p:2}),n:name||L('Savings')};m.save.push(r);d.goals[r.id]={...C.goal(d,r.id),target:need}}
  d.set.rem=!!s.rem;save();
  if(s.who=='two'&&sync.acc)go('invite');else if(s.who=='two'){S.invite=true;S.form='signup';go('account')}else go('month');
}
addEventListener('keydown',e=>{if(e.key=='Enter'&&/^(inc|bal)$/.test(e.target.dataset?.su)){e.preventDefault();DO.sugo('1')}});
const add=(g,i,extra,goal)=>{const id=C.uid();edit((m,doc)=>{m[g].splice(i,0,{id,n:'',a:0,f:'monthly',...(g=='in'?{}:{p:g=='spend'?3:2}),...extra});if(goal)doc.goals[id]={...C.goal(doc,id),kind:goal,at:goal=='loan'?cur_():''}});if(page!='month'){S.key=cur_();look.view='list'}return id};
function move(g,id,by){
  const l=mon()[g],i=l.findIndex(r=>r.id==id),j=i+by;if(i<0||j<0||j>=l.length)return;
  edit(m=>{const [r]=m[g].splice(i,1);m[g].splice(j,0,r)});render();
}
const setP=(g,id,p)=>{edit(m=>{m[g].find(r=>r.id==id).p=p});render()};

/* ---- clicks ---- */
const DO={
  add:v=>{const id=add(v,mon()[v].length);render();focusRow(v,id,'n')},
  del:(_,d)=>{const r=rowOf(d.g,d.id);if(!r)return;edit(m=>{m[d.g]=m[d.g].filter(x=>x.id!=d.id)});document.activeElement.blur();render();toast(L`${nm(r)||L('The row')} is gone.`,true)},
  undo:()=>back(true),
  om:(_,d)=>{const k=d.g+':'+d.id;S.om=S.om==k?'':k;render()},
  qadd:()=>addQuick(),
  cx:v=>{const {g,id}=S.ctx;shutCtx();if(v=='paid')paid(id);else if(v=='del')DO.del('',{g,id});else if(v=='pay')DO.spfor(id);else if(v=='icon')DO.icon(g+':'+id);else DO.item(g+':'+id)},
  hide:()=>{look.hide=!look.hide;keepLook();render()},
  search:()=>find(),
  view:v=>{look.view=v;keepLook();render();$(`.vs [data-view="${v}"]`)?.focus()},
  mo:v=>{S.key=C.shift(S.key,+v);render()},
  yr:v=>{S.year+=+v;render()},
  open:v=>open(v),
  row:v=>{const [g,id]=v.split(':');if(page!='month')S.key=cur_();const p=page;look.view='list';keepLook();if(p!='month'||hash()&&hash()!='month'){after=()=>focusRow(g,id);go('month')}else{render();focusRow(g,id)}},
  pr:v=>{const [g,id]=v.split(':');setP(g,id,(rowOf(g,id).p||3)%3+1);$(`[data-pr="${v}"]`)?.focus()},
  sub:(v,d)=>{S.key=cur_();edit(m=>{m.bills.find(r=>r.id==d.id).sub=v=='1'});render()},
  newgoal:v=>{S.key=cur_();const id=add('save',mon().save.length,v=='rain'?{n:L('Rainy day fund'),p:2}:v=='loan'?{p:1}:{},v);after=()=>focusRow('save',id,v=='rain'?'a':'n');go('month')},
  gedit:v=>{S.ge=S.ge==v?'':v;render();if(S.ge)$(`.gc [data-goal="${CSS.escape(v)}"]`)?.focus()},
  wreset:()=>{S.what={off:{},a:{},more:0};render()},
  prev:()=>{const p=cur?.prev;if(leaving)return;if(p&&(cur.w||PAGES[p])){leaving=true;history.back()}else go(cur?.w===0?'month':page)},
  now:()=>{S.key=cur_();render()},
  lim:v=>{focusRow('spend',v,'n');openRow();focusRow('spend',v,'l')},
  shut:()=>{S.bank=null;go(page)},
  plus:()=>go('spent'),
  tipx:()=>{look.tip=1;keepLook();render()},
  install:async()=>{const e=S.inst;S.inst=S.tip=null;render();try{await e.prompt();if((await e.userChoice).outcome=='dismissed'){look.tip=1;keepLook()}}catch{}},
  fold:v=>{(look.fold??={})[v]=!shut(v);keepLook();render()},
  roomy:v=>{look.roomy=!!v;keepLook();render()},
  simple:v=>{look.simple=!!v;if(v&&!EASY.includes(page))page='month';keepLook();if(v&&!WINS[hash()])go(page);else render();if(!v)toast(L('Now you see everything. Go back to the simple view any time in Settings.'))},
  print:()=>print(),
  free:v=>{const k=S.key;S.key=cur_();edit((m,doc)=>{const f=doc.free??={};if(f[v])delete f[v];else f[v]=1});S.key=k;render()},
  wadd:()=>{const id=C.uid();S.key=cur_();edit((m,doc)=>{(doc.wish??=[]).push({id,n:'',a:0})});render();$(`[data-wish="${id}"]`).focus()},
  wdel:v=>{const w=S.doc.wish.find(w=>w.id==v);edit((m,doc)=>{doc.wish=doc.wish.filter(w=>w.id!=v)});render();toast(L`${w.n||L('The wish')} is gone.`,true)},
  wbuy:v=>{const w=S.doc.wish.find(w=>w.id==v);S.key=cur_();edit((m,doc)=>{doc.wish=doc.wish.filter(w=>w.id!=v);m.spend.push({id:C.uid(),n:w.n,a:w.a,f:'once',p:3})});render();toast(L`${w.n||L('It')} is in your spending now.`,true)},
  nopay:()=>{for(const r of C.monthAt(S.doc,cur_()).in)S.what.off[r.id]=true;render()},
  bankadd:()=>{const l=S.bank;let n=0;S.key=cur_();edit((m,doc)=>{n=C.addBankTo(doc,l)});S.bank=null;look.view='list';keepLook();go('month');toast(L`${n} {0|payment|payments} added.`,true)},
  back:v=>{const x=days().find(x=>x.d==v);if(!x)return;S.key=cur_();edit((m,doc)=>swap(doc,C.clean(x.doc)));go('month');toast(L('Your budget is back to how it was.'),true)},
  close:v=>{
    const k=C.shift(cur_(),-1),l=C.left(S.doc.months[k]);S.key=cur_();
    edit((m,doc)=>{
      doc.months[k].closed={to:v,a:l};
      if(v=='carry')m[l>0?'in':'bills'].push({id:'left-'+k,n:l>0?L`Left from ${title(k)}`:L`Short from ${title(k)}`,a:Math.abs(l),f:'once',...(l>0?{}:{p:1,paid:true})});
      else if(v!='none')C.putIn(doc,v,l)
    });S.choice='';render();
  },
  start:()=>{
    // where the clock is set tells more than the language: many people keep an English browser
    const z=Intl.DateTimeFormat().resolvedOptions().timeZone||'',cur=z=='Europe/Prague'?'CZK':z=='Europe/Warsaw'?'PLN':z=='Europe/London'?'GBP':/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Montreal)/.test(z)?'CAD':/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage|Boise|Indiana)|Pacific\/Honolulu)/.test(z)?'USD':{cs:'CZK',pl:'PLN'}[lang]||'EUR';
    S.setup={step:0,cur,pay:1,inc:'',bal:'',picks:[0,6,7,8]};keepSetup();render();
  },
  balsame:()=>{edit((m,doc)=>C.setBal(doc,C.inAccount(doc)));render();toast(L('It is right. Nothing is missing.'))},
  noteoff:()=>{look.noted=C.shift(cur_(),-1);keepLook();render()},
  asklater:()=>{look.asked=C.dayBack(0);keepLook();render()},
  sug:v=>{const s=S.gap||S.spent,i=$('[data-gapn],[data-sp=n]',win);if(!s||!i)return;i.value=s.n=v;guess(s);const a=$('[data-sp=a]',win);(a&&!C.parse(a.value)?a:$('.sug .btn',win))?.focus()},
  balok:()=>{S.balEdit=false;later()},
  gapto:v=>{
    const g=S.gap;if(!g)return;const t=Math.abs(g.left),[k,id]=v.split(/:(.*)/s),done=s=>{S.gap=null;go(page);toast(s,k!='skip')};
    if(k=='skip')return done(L('The balance is fixed.'));
    const bill=k=='bill'?mon().bills.find(r=>r.id==id):null,a=bill?bill.a:k=='more'?t:Math.min(t,C.parse(g.a??String(t)));
    if(!a){const f=$('[data-gap]',win);f.focus();f.closest('.amt').classList.add('bad');return toast(L('Type how much first.'))}
    const note=(g.n||'').trim();if(k!='save')edit((m,doc)=>C.found(doc,k=='bill'?{bill:id}:k=='more'?{more:true,a,n:L('Extra money')}:k=='dunno'?{note,to:mon().spend.find(r=>nm(r)==L('Not sure'))?.id||'new',a,n:L('Not sure')}:{note,to:id,a},g.bal));
    const rest=C.cents(t-a);if(k=='more'||rest<.005)return done(L`All sorted. ${eur(C.canSpend(S.doc,S.key,mon()))} left to spend.`);
    S.gap={bal:g.bal,left:rest};render();toast(L`${eur(rest)} is still missing.`);
  },
  baledit:()=>{S.balEdit=true;render();const f=$('.myb [data-bal]');f?.focus();f?.select()},
  sugo:v=>{const s=S.setup;s.step+=+v;if(s.step>3)return begin(s);keepSetup();render();if(s.step==1)$('[data-su=inc]')?.focus()},
  supick:v=>{const l=S.setup.picks,i=l.indexOf(+v);i<0?l.push(+v):l.splice(i,1);keepSetup();render()},
  sulook:v=>{look.theme=document.documentElement.dataset.theme=v;keepLook();render()},
  suwho:v=>{S.setup.who=v;keepSetup();render()},
  suskip:()=>begin({...S.setup,who:'me'}),
  kick:v=>act(()=>sync.api('kick',{name:v}).then(sync.sync)),
  leave:()=>act(async()=>{await sync.sync();await sync.api('leave');await sync.sync();toast(L('You left. Your own budget is back.'))}),
  invite:()=>act(async()=>{const {code}=await sync.api('invite'),url=`${location.origin}${location.pathname}#join-${code}`;
    try{await navigator.clipboard.writeText(url);toast(L('The invite link is copied. Send it to them.'))}catch{prompt(L('Copy this link and send it to them:'),url)}}),
  join:async()=>{S.wait=true;S.err='';render();
    try{await sync.sync();if(sync.behind())throw Error(L('Your changes are not saved yet. Try again when you are online.'));await sync.api('join',{code:S.join});dropJoin();await sync.sync();toast(L('You share this budget now.'));S.wait=false;go('month')}catch(e){S.wait=false;S.err=e.message;render()}},
  nojoin:()=>{dropJoin();go('month')},
  to:v=>{S.form=v;S.err='';render();$('[name=name]',win).focus()},
  copycode:async()=>{try{await navigator.clipboard.writeText(S.code);toast(L('Copied.'))}catch{toast(L('Copying is blocked here. Write it down.'))}},
  gotcode:()=>{S.code='';if(S.codeBack){S.codeBack=false;render();loadDev();return toast(L('Two-factor is on.'))}entered()},
  sec:v=>{S.sec=v;S.qr=S.two=null;next()},
  copykey:async()=>{try{await navigator.clipboard.writeText(S.qr.key);toast(L('Copied.'))}catch{toast(L('Copying is blocked here. Write it down.'))}},
  outdev:v=>act(async()=>{await sync.signout(v=='others'?{others:true}:{id:v});await loadDev();toast(v=='others'?L('Every other device is signed out.'):L('That device is signed out.'))}),
  keep:v=>{sync.choose(v);S.ask=false;entered()},
  out:async()=>{S.wait=true;S.err='';render();await sync.sync();S.wait=false;
    if(sync.behind()){S.err='Some changes are not in your account yet. Sign out when you are online, or they would be lost.';return render()}
    await sync.out();localStorage.removeItem('chomik');forgetDays();S.form='';S.doc=null;S.key='';app.innerHTML='';go('month')},
  allow:()=>allow(),
  file:v=>files[v](),
  lang:v=>{look.lang=v;keepLook();location.reload()},
  item:v=>{const [g,id]=v.split(':');S.item={g,id};go('item')},
  icon:v=>{const [g,id]=v.split(':');S.item={g,id};go('icons')},
  pick:v=>{edit((m,doc)=>C.setIcon(doc,S.item.id,v));go(page);toast(L('Saved.'),true)},
  spday:v=>{S.spent.d=v;render()},
  spfor:v=>{S.spent=fresh();S.spent.to=v;go('spent')},
  oft:v=>{const x=C.often(S.doc).find(x=>x.k==v);if(!x||!S.spent)return;Object.assign(S.spent,{a:num(x.a),n:x.n});addSpent(x.id)},
  spto:v=>{if(S.spent.edit){S.spent.to=v;return render()}addSpent(v)},
  spsave:()=>saveSpent(),
  spback:()=>go(S.spent?.list?'pays':'item'),
  topay:v=>{S.payOf=v;S.from=true;go('pays')},
  payof:v=>{S.payOf=S.payOf==v?'':v;render()},
  payed:v=>{const [id,e]=v.split(':');S.item={g:'spend',id};DO.editpay(e);if(S.spent)S.spent.list=true},
  payun:v=>{const [id,e]=v.split(':');S.item={g:'spend',id};DO.unspend(e)},
  editpay:v=>{const {id}=S.item,e=rowOf('spend',id)?.log?.find(e=>e.id==v);if(!e)return;S.spent={a:num(Math.abs(e.a)),n:e.n||'',d:e.d,edit:v,from:id,to:id,k:S.key};go('spent')},
  scan:()=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>scan(i.files[0]);i.click()},
  unspend:v=>{const {id}=S.item;edit(m=>C.unspend(m.spend.find(r=>r.id==id),v));render();toast(L('Removed.'),true)},
  // everything goes, and the setup starts again. look.again: closing the page in the middle comes back to the setup
  wipe:()=>{S.key=cur_();edit((m,doc)=>{const {cur,pay}=doc.set;swap(doc,C.emptyDoc(cur,pay));doc.months[C.curKey(doc)]=C.emptyMonth()});S.key=cur_();S.what={off:{},a:{},more:0};look.again=true;keepLook();again();go('month');toast(L('Every row is gone.'),true)},
};
const again=()=>{const {cur,pay}=S.doc.set;S.setup={step:0,cur,pay,inc:'',bal:'',picks:[0,6,7,8]};keepSetup()};
const swap=(doc,d)=>{for(const k in doc)delete doc[k];Object.assign(doc,d)};
let after=null;
addEventListener('click',e=>{
  if(e.target.matches?.('.dayb input'))try{e.target.showPicker()}catch{}
  const pr=e.target.closest('[data-pr]'),t=pr||e.target.closest('button,tr[data-open]');if(!t||t.disabled)return;
  const d=t.dataset;
  if('themeSw'in d){const h=document.documentElement;look.theme=h.dataset.theme=h.dataset.theme=='dark'?'light':'dark';keepLook();return}
  for(const k in DO)if(k in d)return DO[k](d[k],d);
});
menu.addEventListener('beforetoggle',()=>{menu.innerHTML=menuHtml(page)});
menu.addEventListener('click',e=>{if(e.target.closest('a,button'))menu.hidePopover()});
/* ---- phones ---- */
const small=matchMedia('(max-width:800px)'),vv=window.visualViewport;
// a window sits on top of the keyboard, not behind it
const kb=()=>{const n=innerHeight-vv.height-vv.offsetTop;document.documentElement.style.setProperty('--kb',small.matches&&n>80&&vv.scale<1.05?Math.round(n)+'px':'0px')};
if(vv)for(const e of['resize','scroll'])vv.addEventListener(e,kb);
// pull a window down to close it
let pull=null;
win.addEventListener('touchstart',e=>{pull=null;if(!small.matches||e.touches.length>1||S.code||S.ask||e.target.closest('input[type=range],select')||win.scrollTop>0&&!e.target.closest('header'))return;const t=e.touches[0];pull={x:t.clientX,y:t.clientY,t:e.timeStamp,d:0}},{passive:true});
win.addEventListener('touchmove',e=>{
  if(!pull)return;const t=e.touches[0],dx=t.clientX-pull.x,dy=t.clientY-pull.y;
  if(!pull.on){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;if(dy<0||Math.abs(dx)>dy)return pull=null;pull.on=true}
  if(e.cancelable)e.preventDefault();pull.d=Math.max(0,dy);win.style.transform=`translateY(${pull.d}px)`;
},{passive:false});
for(const n of['touchend','touchcancel'])win.addEventListener(n,e=>{
  const p=pull;pull=null;if(!p?.on)return;const off=n=='touchend'&&(p.d>120||p.d>40&&p.d/(e.timeStamp-p.t)>.6);
  win.style.transition='transform .18s';win.style.transform=off?'translateY(100%)':'';
  setTimeout(()=>{win.style.transition='';if(off)DO.shut();setTimeout(()=>{win.style.transform=''},60)},180);
});
// the tip about the home screen, only where it works and only until it is there
if(!matchMedia('(display-mode:standalone)').matches&&!navigator.standalone){
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)S.tip='ios';
  addEventListener('beforeinstallprompt',e=>{if(!matchMedia('(hover:none)').matches)return;e.preventDefault();S.inst=e;S.tip='app';later()});
  addEventListener('appinstalled',()=>{S.tip=null;look.tip=1;keepLook();later()});
}
win.addEventListener('cancel',e=>{e.preventDefault();if(!S.code&&!S.ask)go(page)});
win.addEventListener('mousedown',e=>{if(e.target==win&&!S.code&&!S.ask)go(page)});
addEventListener('beforeprint',()=>{$('#paper').innerHTML=paper()});
dlg.addEventListener('click',e=>{if(e.target==dlg)dlg.close()});
addEventListener('hashchange',()=>{
  if(takeJoin())return;
  if(PAGES[hash()||'month']&&hash()!='pays')S.payOf='';
  if(hash()!='bank')S.bank=null;if(hash()!='spent')S.spent=null;if(hash()!='gap')S.gap=null;
  if(hash()=='account')loadDev();else{S.sec='';S.qr=S.two=S.dev=null;S.codeBack=false}
  if(hash()!='account'){if(hash()!='invite')S.invite=false;S.err='';S.code='';if(S.ask){S.ask=false}}
  arrive();render();if(hash()=='spent')$('[data-sp=a]',win)?.focus();if(hash()=='wipe')$('[name=pass]',win)?.focus();const f=after;after=null;f?.();
});

/* ---- drag a row or a wish to another place ---- */
// by the handle, or with a mouse by any spot that is not a field
let mv=null;
const place=(e,j)=>{
  const g=e.dataset.k?.split(':')[0],id=e.dataset.w??e.dataset.k.slice(g.length+1);
  edit((m,doc)=>{const l=g?m[g]:doc.wish,i=l.findIndex(x=>x.id==id);if(i>=0)l.splice(j,0,...l.splice(i,1))});render();
};
const lines=e=>[...e.parentNode.children].filter(x=>x.classList.contains(e.classList[0]));
addEventListener('pointerdown',e=>{
  if(e.button||mv||S.setup)return;
  const h=e.target.closest?.('[data-grip]'),t=e.target.closest?.('.row,.ws');
  if(!t||!h&&(e.pointerType!='mouse'||e.target.closest('input,select,label,.op,.mv')))return;
  mv={t,h,id:e.pointerId,y:e.clientY,at:e.clientY,on:false};
});
function drags(){
  const {t,l,i,box}=mv,by=mv.at-mv.y+(box.scrollTop-mv.top),mid=mv.b[i].top+mv.b[i].height/2+by;
  const dy=Math.max(mv.b[0].top-mv.b[i].top,Math.min(mv.b.at(-1).bottom-mv.b[i].bottom,by));
  // a row gives way once the middle of the dragged one is past its own middle
  mv.j=mv.b.filter((b,n)=>n!=i&&(n<i?b.top+b.height/2<mid-(mv.b[i].height-b.height)/2:b.top+b.height/2<mid+(mv.b[i].height-b.height)/2)).length;
  l.forEach((x,n)=>x.style.transform=n==i?`translateY(${dy}px)`:n>i&&n<=mv.j?`translateY(${-mv.step}px)`:n<i&&n>=mv.j?`translateY(${mv.step}px)`:'');
}
addEventListener('pointermove',e=>{
  if(!mv||e.pointerId!=mv.id)return;mv.at=e.clientY;
  if(!mv.on){
    if(Math.abs(mv.at-mv.y)<5)return;
    const l=lines(mv.t);if(l.length<2||!mv.t.isConnected)return mv=null;
    const b=l.map(x=>x.getBoundingClientRect()),i=l.indexOf(mv.t);let box=mv.t.parentNode;
    while(box!=document.documentElement&&!(box.scrollHeight>box.clientHeight&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentNode;
    // how far the others move: the row and the gap after it
    Object.assign(mv,{on:true,l,b,i,j:i,box,top:box.scrollTop,step:i<l.length-1?b[i+1].top-b[i].top:b[i].bottom-b[i-1].bottom});
    mv.t.setPointerCapture(mv.id);mv.t.classList.add('lift');document.body.classList.add('moving');getSelection().removeAllRanges();
    // near the edge the page scrolls along
    const step=()=>{if(!mv?.on)return;const r=box==document.documentElement?{top:0,bottom:innerHeight}:box.getBoundingClientRect(),v=mv.at<r.top+44?-7:mv.at>r.bottom-44?7:0;if(v){box.scrollTop+=v;drags()}requestAnimationFrame(step)};step();
  }
  drags();
});
const drop=keep=>{
  if(!mv)return;const m=mv;mv=null;if(!m.on)return;
  document.body.classList.remove('moving');m.t.classList.remove('lift');m.l.forEach(x=>x.style.transform='');
  // the click that ends a drag opens nothing
  const no=e=>{e.stopPropagation();e.preventDefault()};addEventListener('click',no,{capture:true,once:true});setTimeout(()=>removeEventListener('click',no,true));
  if(keep&&m.j!=m.i)place(m.t,m.j);
};
addEventListener('pointerup',()=>drop(true));addEventListener('pointercancel',()=>drop(false));
addEventListener('keydown',e=>{
  if(mv?.on&&e.key=='Escape'){e.preventDefault();return drop(false)}
  const t=e.target.closest?.('[data-grip]'),by={ArrowUp:-1,ArrowDown:1}[e.key];if(!t||!by)return;
  e.preventDefault();const x=t.closest('.row,.ws'),l=lines(x),j=l.indexOf(x)+by;if(j>=0&&j<l.length)place(x,j);
});

/* ---- a finger or the mouse on a row, a calendar bill or a card ----
   finger: swipe a row, or hold for the menu. A bill in the calendar and a card's title can be held and then dragged.
   mouse: drag those two, right click for the menu */
const paid=id=>{
  const r0=rowOf('bills',id);if(!r0)return;const on=!r0.paid;
  edit((m,doc)=>{const was=C.inAccount(doc),r=m.bills.find(r=>r.id==id);r.paid=on;if(r.auto&&!on)r.held=true;else delete r.held;C.already(doc,was)});render();
  toast(on?L`${nm(r0)||L('The row')} is paid.`:L`${nm(r0)||L('The row')} is not paid.`,true);
};
const canTick=(g,r)=>g=='bills'&&!(r.f=='yearly'&&r.m&&C.due(S.doc,S.key,{...r,d:r.d||S.doc.set.pay})==null);
const ctx=document.createElement('div');ctx.id='ctx';ctx.setAttribute('role','menu');
const shutCtx=()=>ctx.remove();
function showCtx(t,x,y){
  const [g,id]=t.dataset.k.split(/:(.*)/s),r=rowOf(g,id);if(!r)return;S.ctx={g,id};
  ctx.innerHTML=`<b>${esc(nm(r))||L('No name')}</b>`+[canTick(g,r)&&['paid','ok',r.paid?L('Not paid'):L('Paid')],g=='spend'&&S.key==cur_()&&['pay','plus',L('I just spent')],['past','year',L('Past months')],['icon','palette',L('Change the icon')],['del','trash',L('Remove')]].filter(Boolean).map(([k,i,n])=>`<button role="menuitem" data-cx="${k}">${ic(i)}${n}</button>`).join('');
  document.body.append(ctx);const b=ctx.getBoundingClientRect();
  ctx.style.left=Math.max(8,Math.min(x,innerWidth-b.width-8))+'px';ctx.style.top=Math.max(8,y+b.height+8>innerHeight?y-b.height:y)+'px';$('button',ctx).focus({preventScroll:true});
}
let was=null,pr=null;
addEventListener('pointerdown',e=>{was=document.activeElement;if(!ctx.contains(e.target))shutCtx()},true);
addEventListener('keydown',e=>{
  if(!ctx.isConnected)return;const l=$$('button',ctx),i=l.indexOf(document.activeElement);
  if(e.key=='Escape'||e.key=='Tab'){e.preventDefault();shutCtx()}
  else if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();l[(i+(e.key=='ArrowDown'?1:-1)+l.length)%l.length].focus()}
},true);
addEventListener('scroll',shutCtx,true);addEventListener('hashchange',shutCtx);addEventListener('blur',shutCtx);
// a right click does not open the row; inside a field that is being edited, the browser's own menu stays
addEventListener('mousedown',e=>{if(e.button==2&&e.target.closest?.('[data-k]')&&e.target!=was)e.preventDefault()},true);
addEventListener('contextmenu',e=>{
  const t=e.target.closest?.('[data-k]');if(!t){if(pr)e.preventDefault();return}
  if(pr||e.pointerType=='touch')return e.preventDefault();
  if(S.setup||e.target.matches('input')&&e.target==was)return;
  e.preventDefault();showCtx(t,e.clientX,e.clientY);
});
const noClick=ms=>{const no=e=>{e.stopPropagation();e.preventDefault()};addEventListener('click',no,{capture:true,once:true});setTimeout(()=>removeEventListener('click',no,true),ms)};
const near=()=>$$('.dz').forEach(x=>x.classList.remove('dz'));
addEventListener('pointerdown',e=>{
  if(pr||mv?.h||e.button||!S.doc||S.setup)return;const touch=e.pointerType!='mouse';
  const t=e.target.closest?.(touch?'[data-k],.two [data-card]>.gh':'.ch,.two [data-card]>.gh');if(!t||touch&&e.target.matches('input')&&e.target==document.activeElement)return;
  pr={t,touch,id:e.pointerId,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,mode:'',kind:t.matches('.ch')?'day':t.matches('.gh')?'card':'row'};
  // after a hold the browser would still send a click and open the keyboard
  const p=pr;if(touch)e.target.addEventListener('touchend',e=>{if(p.mode&&e.cancelable)e.preventDefault()},{once:true,passive:false});
  if(touch)pr.timer=setTimeout(()=>{if(!pr||pr.mode)return;pr.mode='held';navigator.vibrate?.(12);if(pr.kind=='card')lift();else showCtx(pr.t,pr.x,pr.y+14)},430);
});
// a small copy follows the pointer
function lift(){
  const {t,kind}=pr;shutCtx();pr.mode='lift';pr.box=t.closest('.cal,.two');while(pr.box!=document.documentElement&&!(pr.box.scrollHeight>pr.box.clientHeight&&/auto|scroll/.test(getComputedStyle(pr.box).overflowY)))pr.box=pr.box.parentElement;
  const g=pr.g=document.createElement('div');g.className='carry '+(kind=='day'?t.className:'');g.innerHTML=kind=='day'?t.innerHTML:`${$(':scope>.ic',t).outerHTML}<b>${esc($('h2',t).textContent)}</b>`;
  if(kind=='day')g.style.width=Math.max(120,t.offsetWidth)+'px';document.body.append(g);document.body.classList.add('moving');(kind=='day'?t:t.parentNode).classList.add('from');getSelection().removeAllRanges();try{t.setPointerCapture(pr.id)}catch{}
  const step=()=>{if(pr?.mode!='lift')return;const b=pr.box==document.documentElement?{top:0,bottom:innerHeight}:pr.box.getBoundingClientRect(),v=pr.cy<b.top+40?-7:pr.cy>b.bottom-40?7:0;if(v){pr.box.scrollTop+=v;follow()}requestAnimationFrame(step)};step();follow();
}
function follow(){
  const {g,kind,cx,cy,t}=pr;g.style.transform=`translate(${cx+10}px,${cy-16}px)`;near();
  const o=document.elementFromPoint(cx,cy)?.closest(kind=='day'?'.day[data-o]':'.two [data-card]');pr.on=o&&o!=(kind=='day'?t.closest('.day'):t.parentNode)?o:null;pr.on?.classList.add('dz');
}
addEventListener('pointermove',e=>{
  if(!pr||e.pointerId!=pr.id)return;pr.cx=e.clientX;pr.cy=e.clientY;const dx=pr.cx-pr.x,dy=pr.cy-pr.y,far=Math.hypot(dx,dy);
  if(pr.mode=='lift')return follow();
  if(pr.mode=='held'){if(far>10&&pr.kind=='day')lift();return}
  if(!pr.mode){
    if(!pr.touch){if(far>5)lift();return}
    if(far<9)return;clearTimeout(pr.timer);
    if(!pr.t.matches('.two .row')||Math.abs(dx)<Math.abs(dy)*1.4)return pr=null;
    const [g,id]=pr.t.dataset.k.split(/:(.*)/s),r=rowOf(g,id);if(!r)return pr=null;
    pr.mode='swipe';pr.tick=canTick(g,r);pr.g=document.createElement('div');pr.g.className='swb';pr.g.style.cssText=`top:${pr.t.offsetTop}px;height:${pr.t.offsetHeight}px`;pr.g.innerHTML=`<span>${ic('ok')}${r.paid?L('Not paid'):L('Paid')}</span><span>${L('Remove')}${ic('trash')}</span>`;
    pr.t.before(pr.g);pr.t.classList.add('sw');try{pr.t.setPointerCapture(pr.id)}catch{}
  }
  // no tick to change: the row gives only a little to the right
  const x=dx>0&&!pr.tick?Math.min(14,dx*.15):dx;pr.go=Math.abs(x)>84?Math.sign(x):0;pr.t.style.transform=`translateX(${x}px)`;pr.g.className='swb '+(x>0?'r':'l')+(pr.go?' go':'');
});
// while a row is swiped or something is held, the page stays still
addEventListener('touchmove',e=>{if(pr?.mode&&e.cancelable)e.preventDefault()},{passive:false});
const letGo=keep=>{
  if(!pr)return;const p=pr;pr=null;clearTimeout(p.timer);if(!p.mode)return;noClick(p.touch?80:0);
  if(p.mode=='held')return;
  const end=()=>{p.g?.remove();p.t.classList.remove('sw');p.t.style.transform=''};
  if(p.mode=='swipe'){
    const [g,id]=p.t.dataset.k.split(/:(.*)/s),left=keep&&p.go<0;p.t.style.transition='transform .14s';p.t.style.transform=left?'translateX(-100%)':'';
    return setTimeout(()=>{end();p.t.style.transition='';if(keep&&p.go)left?DO.del('',{g,id}):paid(id)},140);
  }
  end();document.body.classList.remove('moving');near();$$('.from').forEach(x=>x.classList.remove('from'));if(!keep||!p.on)return;
  if(p.kind=='card'){const l=[...cards()],a=l.indexOf(p.t.parentNode.dataset.card),b=l.indexOf(p.on.dataset.card);[l[a],l[b]]=[l[b],l[a]];look.cards=l;keepLook();return render()}
  const [g,id]=p.t.dataset.k.split(/:(.*)/s),D=C.at(S.doc,S.key,+p.on.dataset.o);let r;
  edit(m=>{r=m[g].find(r=>r.id==id);r.d=D.getDate();if(r.f=='yearly')r.m=D.getMonth()+1});render();
  toast(L`${nm(r)||L('The row')}: now on ${short(D)}.`,true);
};
addEventListener('pointerup',e=>{if(e.pointerId==pr?.id)letGo(true)});addEventListener('pointercancel',e=>{if(e.pointerId==pr?.id)letGo(false)});
addEventListener('keydown',e=>{if(e.key=='Escape'&&pr?.mode){e.preventDefault();letGo(false)}});

/* ---- priority: drag a row to another level ---- */
let drag='';
const calm=()=>$$('.dz').forEach(x=>x.classList.remove('dz'));
addEventListener('dragstart',e=>{const t=e.target.closest?.('.pr');if(t){drag=t.dataset.k;e.dataTransfer.setData('text/plain','')}});
addEventListener('dragover',e=>{calm();const t=e.target.closest?.('[data-drop]');if(t&&drag){e.preventDefault();t.classList.add('dz')}});
addEventListener('drop',e=>{const t=e.target.closest?.('[data-drop]');if(t&&drag){e.preventDefault();const [g,id]=drag.split(':');drag='';down=false;setP(g,id,+t.dataset.drop)}});
addEventListener('dragend',()=>{drag='';down=false;calm()});

/* ---- keys ---- */
const back=b=>{document.activeElement?.blur?.();if(undo(b)){if(S.setup){S.setup=null;keepSetup();delete look.again;keepLook()}if(!S.doc.months[S.key]&&S.key>C.shift(cur_(),12))S.key=cur_();render();toast(b?L('Undone.'):L('Done again.'))}else toast(b?L('Nothing to undo.'):L('Nothing to do again.'))};
addEventListener('keydown',e=>{
  const t=e.target,d=t.dataset,ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(!S.doc||S.setup)return;
  if(ctrl&&k=='k'){e.preventDefault();return win.open||find()}
  const typing=t.matches?.('input:not([type=checkbox],[type=radio])')&&t.value!=t.defaultValue;
  if(ctrl&&(k=='z'||k=='y')&&!typing&&!win.open&&!dlg.open){e.preventDefault();return back(k=='z'&&!e.shiftKey)}
  if(t.matches?.('.fld')&&e.key=='Enter'&&!t.form)return t.blur();
  if(!d?.p)return;
  if(e.altKey&&(k=='arrowup'||k=='arrowdown')){e.preventDefault();if(typing)t.dispatchEvent(new Event('change',{bubbles:true}));return move(d.g,d.id,k=='arrowup'?-1:1)}
  if(t.type=='checkbox'||t.tagName=='SELECT')return;
  if(e.key=='Escape'&&typing){t.value=t.defaultValue;return t.select()}
  if(e.key=='Enter'){t.blur();setTimeout(()=>{const i=mon()[d.g].findIndex(r=>r.id==d.id);if(i<0)return;const id=add(d.g,i+1);render();focusRow(d.g,id,'n')},10)}
  if(k=='arrowdown'||k=='arrowup'){const l=$$(`.row [data-p="${d.p}"]`),n=l[l.indexOf(t)+(k=='arrowdown'?1:-1)];if(n){e.preventDefault();n.focus();n.select()}}
});

/* ---- search ---- */
const find=()=>{if(!S.doc)return;dlg.innerHTML=`<div class="sb">${ic('search')}<input id="sq" placeholder="${L('Find a row or a payment, in any month')}" aria-label="${L('Search')}"></div><div id="hits"></div>`;if(!dlg.open)dlg.showModal();hits()};
function hits(){
  const v=C.plain($('#sq').value.trim());if(!v){$('#hits').innerHTML=`<p class="dim" style="padding:12px 18px">${L('Type a name, like “food”.')}</p>`;return}
  const l=Object.keys({...S.doc.months,[cur_()]:1}).sort().reverse().flatMap(k=>C.GROUPS.flatMap(g=>C.monthAt(S.doc,k)[g].filter(r=>C.plain(nm(r)).includes(v)).map(r=>({k,g,r}))));
  // single payments, by what was typed with them
  const pay=Object.keys(S.doc.months).flatMap(k=>S.doc.months[k].spend.flatMap(r=>(r.log||[]).filter(e=>C.plain(e.n||'').includes(v)).map(e=>({k,g:'spend',r,e})))).sort((a,b)=>a.e.d<b.e.d?1:-1);
  l.unshift(...pay);l.splice(60);
  const t=C.total(pay.map(x=>x.e)),sum=v.length<2||t.c<2?'':`<div class="tot"><span>${esc($('#sq').value.trim())}</span><b>${t.n?L`${M(t.a)} this year`:L`${M(t.all)} in all`}</b><span class="dim">${t.n?L`${t.n} {0|payment|payments}`+(t.c>t.n?', '+L`${M(t.all)} in all`:''):L`${t.c} {0|payment|payments}`}</span></div>`;
  $('#hits').innerHTML=l.length?sum+l.map(({k,g,r,e})=>e?`<button class="hit" data-hitp="${k}|${r.id}"><span>${esc(e.n)}</span><span class="dim">${esc(nm(r))}</span>${M(e.a)}<span class="dim">${short(dayOf(e.d))}${k.slice(0,4)==cur_().slice(0,4)?'':' '+e.d.slice(0,4)}</span></button>`:`<button class="hit" data-hit="${k}|${g}|${r.id}"><span>${esc(nm(r))}</span><span class="dim">${L(C.T[g])}</span>${M(r.a)}<span class="dim">${M3[+k.slice(5)-1]}${k.slice(0,4)==cur_().slice(0,4)?'':' '+k.slice(2,4)}</span></button>`).join(''):`<div class="happy">${ham()}<span><b>${L`Nothing called “${esc(v)}”`}</b>${L('Check the spelling, or try a shorter word.')}</span></div>`;
}
DO.hit=v=>{const [k,g,id]=v.split('|');dlg.close();S.key=k;look.view='list';if((hash()||'month')=='month'){render();focusRow(g,id)}else{after=()=>focusRow(g,id);go('month')}};

DO.hitp=v=>{const [k,id]=v.split('|');dlg.close();S.key=k;S.item={g:'spend',id};go('item')};

/* ---- files ---- */
const give=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
// many banks still save files the old Windows way
const words=async f=>{const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1250').decode(b)}};
const pickFile=(accept,then)=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.onchange=async()=>{if(i.files[0])then(await words(i.files[0]))};i.click()};
const stamp=()=>{const n=C.clock.now();return [n.getFullYear(),n.getMonth()+1,n.getDate()].map(x=>String(x).padStart(2,'0')).join('-')};
const files={
  backup:()=>give(`skreckuj ${stamp()}.json`,JSON.stringify({app:'chommik',...C.clean(S.doc)},null,1),'application/json'),
  csv:()=>give(`skreckuj ${stamp()}.csv`,C.toCsv(S.doc),'text/csv'),
  open:()=>pickFile('.json,application/json',t=>{let d;try{d=JSON.parse(t)}catch{}if(!d?.months||!d.set)return toast(L('This is not a Škrečkuj backup. Nothing changed.'));
    d=C.clean(d);const had=!!S.doc;if(had)edit((m,doc)=>swap(doc,d));else{setDoc(d);save()}S.key=cur_();go('month');toast(L('The backup is open.'),had)}),
  bank:()=>pickFile('.csv,.txt,text/csv,text/plain',t=>{
    const l=C.bank(t),first=Object.keys(S.doc.months).sort()[0]||cur_(),k=p=>C.keyOf(S.doc,p.d),ok=l.filter(p=>k(p)>=first&&k(p)<=cur_());
    if(!l.length)return toast(L('No payments found. The file needs a date and an amount on each line.'));
    if(!ok.length)return toast(L('All payments in this file are from before your first month.'));
    S.bankOld=l.length-ok.length;S.bank=ok.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0).map(p=>({...p,to:C.place(S.doc,p)}));render()}),
  import:()=>pickFile('.csv,text/csv,text/plain',t=>{let n=0;S.key=cur_();edit((m,doc)=>{n=C.fromCsv(t,doc)});if(!n){undo();render();return toast(L('No rows found. The file needs a Name and an Amount column.'))}go('month');toast(L`${n} {0|row|rows} added.`,true)}),
};

/* ---- account ---- */
// the next step in the same window: what was typed must not land in the next field
function next(){$$('form input',win).forEach(i=>i.value='');S.wait=false;S.err='';render();$('form input',win)?.focus()}
// who is signed in where, and whether two-factor is on
async function loadDev(){if(!sync.acc)return;try{S.dev=await sync.devices()}catch(e){S.dev={err:e.message}}if(hash()=='account'&&!S.sec&&!S.code)later()}
async function act(f){try{await f();render()}catch(e){toast(L(e.message))}}
const takeJoin=()=>{const m=/^#join-([0-9a-f]{32})$/.exec(location.hash);if(!m)return false;S.join=m[1];S.err='';try{sessionStorage.setItem('chomik-join',S.join)}catch{}location.replace(sync.acc?'#join':'#account');return true};
const dropJoin=()=>{S.join='';try{sessionStorage.removeItem('chomik-join')}catch{}};
const entered=()=>{if(S.code||S.ask)return render();if(S.doc&&!S.key)S.key=cur_();const inv=S.invite&&!S.join;S.invite=false;go(S.join?'join':inv?'invite':'month');if(!S.join)toast(L`Hello, ${sync.acc.name}.`)};
addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target.dataset.form,v=Object.fromEntries(new FormData(e.target));if(!f||S.wait)return;
  S.wait=true;S.err='';render();
  try{
    if(f=='remove'){await sync.api('remove',{secret:await sync.secret(sync.acc.name,v.pass)});sync.forget();S.wait=false;toast(L('Your account is gone. This device keeps its rows.'));return go('month')}
    if(f=='signup'||f=='reset'||f=='pass'){if(sync.weak(v.pass,v.name||sync.acc?.name))throw Error('This password is easy to guess. Three or four words in a row work well.')}
    if(f=='twonew'){S.qr=await sync.twoNew(v.pass);return next()}
    if(f=='twoon'){S.code=await sync.twoOn(v.otp);S.sec='';S.qr=null;S.codeBack=true;return next()}
    if(f=='twooff'){await sync.twoOff(v.pass,v.otp);S.sec='';next();loadDev();return toast(L('Two-factor is off.'))}
    if(f=='pass'){await sync.change(v.old,v.pass);S.sec='';next();loadDev();return toast(L('Your password is changed. Other devices are signed out.'))}
    if(f=='wipe'){if(sync.acc)await sync.check(v.pass);S.wait=false;return DO.wipe()}
    const r=await sync.enter(f=='otp'?'login':f,f=='otp'?{...S.two,otp:v.otp}:v);if(r.need){S.two={name:v.name,pass:v.pass};return next()}
    S.two=null;S.code=r.code||'';S.ask=r.ask;S.wait=false;entered();
  }catch(x){S.wait=false;S.err=x.message;render()}
});
sync.setup({get:()=>S.doc,put:(d,all)=>{setDoc(d);if(all)forgetDays();if(all)S.key=cur_();else if(!S.key)S.key=cur_();later()},changed:()=>{if(win.open)later();if(menu.matches(':popover-open'))menu.innerHTML=menuHtml(page)}});
onSave(()=>sync.soon());
setInterval(()=>{if(document.visibilityState=='visible')sync.sync()},30_000);
for(const [t,n] of [[document,'visibilitychange'],[window,'online'],[window,'focus']])t.addEventListener(n,()=>{if(document.visibilityState=='visible'){sync.sync();newDay()}});
// another tab of the same browser changed something
addEventListener('storage',e=>{if(e.key=='chomik'){if(e.newValue){S.doc=C.clean(JSON.parse(e.newValue));later()}else location.reload()}if(e.key=='chomik-account')location.reload()});

/* ---- a new month starts, bills come close ---- */
let today='';
function newDay(){
  if(!S.doc)return;const now=cur_(),d=stamp();
  if(!S.doc.months[now]&&Object.keys(S.doc.months).some(k=>k<now)){S.doc.months[now]=C.copyMonth(S.doc,now);save();S.key=now;later()}
  sweep();
  // from when savings are counted in the account
  if(!S.doc.set.sav&&S.doc.months[now]?.save.some(r=>r.a&&C.goal(S.doc,r.id).kind!='loan')){S.doc.set.sav={k:now};save()}
  const l=C.autoPay(S.doc);if(l.length){save();later();toast(l.length==1?L`${nm(l[0])||L('A bill')} paid itself, so it is ticked.`:L`${l.length} {0|bill|bills} paid themselves, so they are ticked.`)}
  if(d!=today){if(today){later()}today=d}
  remind();
}
async function allow(){if('Notification'in window&&Notification.permission=='default')await Notification.requestPermission();later();remind()}
async function remind(){
  const s=S.doc?.set;if(!s?.rem||!('Notification'in window)||Notification.permission!='granted')return;
  let told={};try{told=JSON.parse(localStorage.getItem('chomik-told'))||{}}catch{}
  const k=cur_(),t=C.tod(S.doc,k),reg=await navigator.serviceWorker?.getRegistration();
  // the days before payday also look into the next month
  for(const [key,off] of [[k,0],[C.shift(k,1),C.dim(S.doc,k)]])for(const r of C.monthAt(S.doc,key).bills){
    const o=C.due(S.doc,key,r),n=o==null?-1:o+off-t,id=key+r.id;if(r.paid||n<0||n>s.early||told[id])continue;
    told[id]=1;const text=n==0?L`${nm(r)||L('A bill')} is due today`:n==1?L`${nm(r)||L('A bill')} is due tomorrow`:L`${nm(r)||L('A bill')} is due in ${n} {1|day|days}`,o2={body:look.hide?'':eur(r.a),icon:'img/icon-192.png',tag:id};
    try{reg?reg.showNotification(text,o2):new Notification(text,o2)}catch{}
  }
  for(const id in told)if(id.slice(0,7)<C.shift(k,-1))delete told[id];
  localStorage.setItem('chomik-told',JSON.stringify(told));
}

/* ---- start ---- */
try{S.join=sessionStorage.getItem('chomik-join')||''}catch{}
try{S.setup=JSON.parse(sessionStorage.getItem('chomik-setup'))}catch{}
if(S.doc&&!look.again)S.setup=null;else if(S.doc&&!S.setup)again();
if(!takeJoin()){arrive();render()}
if(hash()=='account')loadDev();
if(hash()=='spent')$('[data-sp=a]',win)?.focus(); // opened from the phone's icon
newDay();sync.sync();setInterval(newDay,600_000);
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
