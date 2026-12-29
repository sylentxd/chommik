// Keeps the budget the same as in the account. Works on S.doc through the two functions given to setup().
import {clean,emptyDoc,merge,plain,same} from './core.js';
let get,put,changed=()=>{};
export let acc=null;
export let status=''; // '', 'busy', 'offline' or a message
const KEY='chomik-account';
try{acc=JSON.parse(localStorage.getItem(KEY))}catch{}
const keep=()=>{acc?localStorage.setItem(KEY,JSON.stringify(acc)):localStorage.removeItem(KEY)};
const say=s=>{if(s!=status){status=s;changed()}};
export function setup(o){({get,put,changed}=o);if(acc)acc.base=clean(acc.base)}

const API=['skreckuj.sylent.eu','chommik.sylent.eu'].includes(location.hostname)?'https://chommik.marttinjx.workers.dev/api/':'api/';
export async function api(what,body={}){
  let r;
  try{r=await fetch(API+what,{method:'POST',headers:{'content-type':'application/json',...(acc?{authorization:'Bearer '+acc.token}:{})},body:JSON.stringify(body)})}
  catch{throw Object.assign(new Error('No internet right now. Try again in a moment.'),{offline:true})}
  let j;try{j=await r.json()}catch{throw Object.assign(new Error('The account server does not answer. Try again later.'),{offline:true})}
  if(!r.ok)throw Object.assign(new Error(j.error||'Something went wrong.'),{status:r.status});
  return j;
}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const text=s=>new TextEncoder().encode(s);
// The password stays on this device: the server only sees this slow one-way version of it.
export async function secret(name,pass){
  const k=await crypto.subtle.importKey('raw',text(pass.normalize('NFKC')),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:text('chomik:'+name.trim().normalize('NFKC').toLowerCase())},k,256));
}
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',text(s)));
export const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),b=>'abcdefghjkmnpqrstuvwxyz23456789'[b%31]).join('').match(/.{5}/g).join('-');
const flat=c=>c.toLowerCase().replace(/[^a-z0-9]/g,'');

const hasRows=d=>d&&Object.values(d.months).some(m=>['in','bills','spend','save'].some(g=>m[g].length));
// kind: signup, login or reset. Answers 'ask' when this device and the account both hold a budget.
let waiting=null;
export async function enter(kind,{name,pass,code,otp}){
  const fresh=kind=='login'?null:newCode();
  const r=await api(kind,{name,secret:await secret(name,pass),...(fresh?{rec:await sha(flat(fresh))}:{}),...(kind=='reset'?{code:flat(code)}:{}),...(otp?{otp}:{})});
  if(r.need)return {need:true}; // the password is right, now the code from the app
  const theirs=r.doc&&clean(r.doc),mine=get()&&clean(get());
  waiting={r,theirs,mine};
  const ask=hasRows(theirs)&&hasRows(mine)&&!same(theirs,mine);
  if(!ask)choose(hasRows(theirs)?'account':'device');
  return {ask,code:fresh};
}
export function choose(which){
  const {r,theirs,mine}=waiting;waiting=null;
  acc={token:r.token,name:r.name,budget:r.budget,owner:r.owner,members:r.members,v:r.v,base:theirs||null};
  if(which=='account'&&theirs)put(theirs,true);else if(!mine&&theirs)put(theirs,true);
  keep();changed();sync();
}
export const asking=()=>!!waiting;

let running=null,again=false,timer;
export const soon=()=>{if(acc){clearTimeout(timer);timer=setTimeout(sync,1200)}};
// true when there are changes the account doesn't have yet
export const behind=()=>!!acc&&!!get()&&!same(clean(get()),acc.base);
export function sync(){
  if(!acc)return Promise.resolve();
  if(running){again=true;return running}
  return running=go().finally(()=>{running=null;if(again){again=false;soon()}});
}
async function go(){
  const me=acc;
  try{
    for(let i=0;i<5;i++){
      const mine=get()?clean(get()):null,send=mine&&!same(mine,acc.base);
      const r=await api('sync',{budget:acc.budget,v:acc.v,...(send?{doc:mine}:{})});
      if(acc!==me)return; // signed out meanwhile
      const who=JSON.stringify([acc.members,acc.owner]);
      Object.assign(acc,{budget:r.budget,v:r.v,owner:r.owner,members:r.members});
      if(r.moved){acc.base=r.doc?clean(r.doc):null;put(r.doc?clean(r.doc):emptyDoc(mine?.set.cur,mine?.set.pay),true)}
      else if(r.doc){const theirs=clean(r.doc),now=get()?clean(get()):null,both=now?clean(merge(acc.base,now,theirs)):theirs;acc.base=theirs;if(!same(both,now))put(both,false)}
      else if(send)acc.base=mine;
      keep();if(who!=JSON.stringify([acc.members,acc.owner]))changed();
      if(!behind())break;
    }
    say('');
  }catch(e){
    if(acc!==me)return;
    if(e.status==401){acc=null;keep();say('You were signed out. Sign in again to keep syncing.');changed()}
    else say(e.offline?'offline':e.message);
  }
}
/* ---- how you sign in ---- */
const mine=async pass=>({secret:await secret(acc.name,pass)});
export const check=async pass=>api('check',await mine(pass));
export const devices=()=>api('devices');
export const signout=what=>api('signout',what);
export const change=async(old,pass)=>api('password',{...await mine(old),fresh:await secret(acc.name,pass)});
export async function twoNew(pass){
  const {secret:key}=await api('twonew',await mine(pass)),uri=`otpauth://totp/${encodeURIComponent('Škrečkuj:'+acc.name)}?secret=${key}&issuer=${encodeURIComponent('Škrečkuj')}`;
  const {default:qr}=await import('./qr.js'),q=qr(0,'M');q.addData(uri);q.make();const n=q.getModuleCount();let d='';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;
  return {key,uri,n,d};
}
// answers with a new recovery code: whoever loses the phone needs one that is not lost too
export async function twoOn(otp){const code=newCode();await api('twoon',{otp,rec:await sha(flat(code))});return code}
export const twoOff=async(pass,otp)=>api('twooff',{...await mine(pass),otp});
// the password stays here, so only this side can say that it is too easy
const EASY='password,passwort,heslo,haslo,qwerty,qwertz,azerty,iloveyou,milujem,milujemta,kocham,chommik,chomik,skreckuj,admin,welcome,letmein,sunshine,princess,football,futbal,monkey,dragon,master,superman,batman,slovensko,slovakia,bratislava,praha,polska,warszawa'.split(',').sort((a,b)=>b.length-a.length);
const RUNS=['01234567890','abcdefghijklmnopqrstuvwxyz','qwertyuiop','qwertzuiop','asdfghjkl','zxcvbnm','yxcvbnm','1qaz2wsx3edc4rfv'].flatMap(x=>[x,[...x].reverse().join('')]);
export function weak(pass,name=''){
  let p=plain(pass);if(new Set(p).size<5)return true;
  for(const x of [plain(name),...EASY])if(x.length>2)p=p.replaceAll(x,'');
  let o='';for(let i=0;i<p.length;){let n=p.length-i;while(n>3&&!RUNS.some(x=>x.includes(p.slice(i,i+n))))n--;if(n>3)i+=n;else o+=p[i++]}
  return o.replace(/(19|20)\d\d/g,'').replace(/[^\p{L}\d]/gu,'').replace(/(.)\1+/g,'$1').length<4;
}
// leaves the account; the caller empties the device
export async function out(){try{await api('logout')}catch{}acc=null;keep();status='';changed()}
export function forget(){acc=null;keep();status='';changed()}
