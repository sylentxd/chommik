// What every page shares: the budget in memory, saving, undo, and how amounts are written.
import * as C from './core.js';
import {L,locale} from './lang.js';
export const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
export const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt()};`);

const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const saved=read('chomik');
// look: only for this device. doc: the budget, the same on every device. what: the try-out amounts on the What if page.
export const look={hide:false,view:'list',...read('chomik-look')};
export const S={doc:saved&&C.clean(saved),key:'',year:0,what:{off:{},a:{},more:0},choice:''};
export const keepLook=()=>{try{localStorage.setItem('chomik-look',JSON.stringify(look))}catch{}};

/* ---- amounts ---- */
const made={};
const nf=(cur,o)=>made[cur+JSON.stringify(o)]??=new Intl.NumberFormat(locale,o);
const cur=()=>S.doc?.set.cur||'EUR';
const money=(v,o)=>{const s=nf(cur(),{style:'currency',currency:cur(),currencyDisplay:'narrowSymbol',...o}).format(Math.abs(v)||0);return (v<0&&/[1-9]/.test(s)?'−':'')+s};
export const eur=v=>money(v),eur0=v=>money(v,{minimumFractionDigits:0,maximumFractionDigits:0});
export const num=v=>{const d=nf(cur(),{style:'currency',currency:cur()}).resolvedOptions().maximumFractionDigits;return nf(cur(),{minimumFractionDigits:d,maximumFractionDigits:d}).format(v)};
export const M=(v,f=eur)=>`<span class="m">${esc(f(v))}</span>`;
// what a small shopping costs, for the examples: 24 crowns would buy nothing
export const some=()=>({CZK:240,PLN:60})[cur()]||24;
export const sign=(c=cur())=>nf(c,{style:'currency',currency:c,currencyDisplay:'narrowSymbol'}).formatToParts(0).find(p=>p.type=='currency').value;

/* ---- the month on screen ---- */
export const cur_=()=>C.curKey(S.doc),mon=()=>C.monthAt(S.doc,S.key);
export const rowOf=(g,id)=>mon()[g].find(r=>r.id==id);

/* ---- saving and undo ---- */
let after=()=>{};
export const onSave=f=>after=f;
export function save(){const t=JSON.stringify(S.doc);try{localStorage.setItem('chomik',t)}catch{forgetDays();try{localStorage.setItem('chomik',t)}catch{toast(L('This device has no room left to save. Make a backup file in Settings.'))}}after()}
// how the budget looked at the start of each of the last 30 days with a change; only on this device
let kept='';
export const days=()=>read('chomik-days')||[];
export const forgetDays=()=>{kept='';try{localStorage.removeItem('chomik-days')}catch{}};
function keepDay(){
  const d=C.dayBack(0);if(!S.doc||kept==d)return;kept=d;
  const l=days();if(l.at(-1)?.d==d)return;l.push({d,doc:S.doc});
  while(l.length>30||l.length>1&&JSON.stringify(l).length>1_500_000)l.shift();
  try{localStorage.setItem('chomik-days',JSON.stringify(l))}catch{}
}
let past=[],next=[];
export const forgetPast=()=>{past=[];next=[]};
// every change to the budget goes through here
export function edit(fn){
  keepDay();past.push(JSON.stringify(S.doc));if(past.length>100)past.shift();next=[];
  S.doc.months[S.key]??=mon();
  fn(S.doc.months[S.key],S.doc);save();
}
export function undo(back=true){
  const [from,to]=back?[past,next]:[next,past];if(!from.length)return false;
  to.push(JSON.stringify(S.doc));S.doc=JSON.parse(from.pop());save();return true;
}
// tidying up is not a step to undo: adding an empty row and leaving it is as if nothing happened
export function tidy(fn){fn(S.doc);if(past.at(-1)==JSON.stringify(S.doc))past.pop();save()}
export const canUndo=()=>past.length>0;
export function setDoc(d){keepDay();S.doc=d;forgetPast();try{localStorage.setItem('chomik',JSON.stringify(d))}catch{}}
export function goalEdit(id,o){edit((m,doc)=>{doc.goals[id]={...C.goal(doc,id),...o}})}

let gone;const note=$('#toast');
// a window makes everything behind it unclickable, so the message sits inside the window that is open
export const seat=()=>{const to=[...$$('dialog[open]')].at(-1)||document.body;if(note.parentNode!=to)to.append(note)};
export function toast(t,withUndo){
  const e=note;seat();e.innerHTML=`<span>${esc(t)}</span>${withUndo?`<button data-undo>${L('Undo')}</button>`:''}`;e.classList.add('on');
  clearTimeout(gone);gone=setTimeout(()=>e.classList.remove('on'),withUndo?7000:4500);
}
