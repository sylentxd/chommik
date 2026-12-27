// What every page shares: the budget in memory, saving, undo, and how amounts are written.
import * as C from './core.js';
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
const nf=(cur,o)=>made[cur+JSON.stringify(o)]??=new Intl.NumberFormat('en-IE',o);
const cur=()=>S.doc?.set.cur||S.cur||'EUR';
const money=(v,o)=>{const s=nf(cur(),{style:'currency',currency:cur(),currencyDisplay:'narrowSymbol',...o}).format(Math.abs(v)||0);return (v<0&&/[1-9]/.test(s)?'−':'')+s};
export const eur=v=>money(v),eur0=v=>money(v,{minimumFractionDigits:0,maximumFractionDigits:0});
export const num=v=>{const d=nf(cur(),{style:'currency',currency:cur()}).resolvedOptions().maximumFractionDigits;return nf(cur(),{minimumFractionDigits:d,maximumFractionDigits:d}).format(v)};
export const M=(v,f=eur)=>`<span class="m">${esc(f(v))}</span>`;
export const sign=(c=cur())=>nf(c,{style:'currency',currency:c,currencyDisplay:'narrowSymbol'}).formatToParts(0).find(p=>p.type=='currency').value;

/* ---- the month on screen ---- */
export const cur_=()=>C.curKey(S.doc),mon=()=>C.monthAt(S.doc,S.key);
export const rowOf=(g,id)=>mon()[g].find(r=>r.id==id);

/* ---- saving and undo ---- */
let after=()=>{};
export const onSave=f=>after=f;
export function save(){try{localStorage.setItem('chomik',JSON.stringify(S.doc))}catch{toast('This device has no room left to save. Make a backup file in Settings.')}after()}
let past=[],next=[];
export const forgetPast=()=>{past=[];next=[]};
// every change to the budget goes through here
export function edit(fn){
  past.push(JSON.stringify(S.doc));if(past.length>100)past.shift();next=[];
  S.doc.months[S.key]??=mon();
  fn(S.doc.months[S.key],S.doc);save();
}
export function undo(back=true){
  const [from,to]=back?[past,next]:[next,past];if(!from.length)return false;
  to.push(JSON.stringify(S.doc));S.doc=JSON.parse(from.pop());save();return true;
}
export const canUndo=()=>past.length>0;
export function setDoc(d){S.doc=d;forgetPast();try{localStorage.setItem('chomik',JSON.stringify(d))}catch{}}
export function goalEdit(id,o){edit((m,doc)=>{doc.goals[id]={...C.goal(doc,id),...o}})}

let gone;
export function toast(t,withUndo){
  const e=$('#toast');e.innerHTML=`<span>${esc(t)}</span>${withUndo?'<button data-undo>Undo</button>':''}`;e.classList.add('on');
  clearTimeout(gone);gone=setTimeout(()=>e.classList.remove('on'),withUndo?7000:4500);
}
