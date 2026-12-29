// The language of the page. L`…` looks up the English text in words.js; what is missing there stays English.
import * as C from './core.js';
import {WORDS} from './words.js';
export const LANGS={en:'English',sk:'Slovenčina',cs:'Čeština',pl:'Polski'};
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
// a new visitor gets the language of the browser; whoever used Škrečkuj before keeps English until they pick another
const pick=()=>{const l=read('chomik-look')?.lang;if(LANGS[l])return l;if(read('chomik'))return 'en';return (navigator.languages||[]).map(x=>x.slice(0,2)).find(x=>LANGS[x])||'en'};
export const lang=pick(),locale=lang=='en'?'en-IE':lang;
document.documentElement.lang=lang;
// the name under the phone's icon menu follows the language too
if(lang!='en')document.querySelector('link[rel=manifest]')?.setAttribute('href',`manifest-${lang}.webmanifest`);
const at=['sk','cs','pl'].indexOf(lang),rule=new Intl.PluralRules(lang);
// {0|payment|payments}: the form that fits the number. Slovak, Czech and Polish have one, 2 to 4, 5 and more, and parts like 2.5
const form=(n,f)=>{n=parseFloat(String(n).replace(',','.'));const r=rule.select(n);return lang=='en'?f[r=='one'?0:1]:r=='one'?f[0]:r=='few'?f[1]:n%1?f[3]??f[1]:f[2]};
const touch=matchMedia('(hover:none)').matches;
export function L(s,...v){
  const k=s.raw?s.reduce((a,x,i)=>a+`{${i-1}}`+x):s;
  return ((at>=0&&WORDS[k]?.[at])||(touch?k.replace(/\bClick\b/g,'Tap').replace(/\bclick\b/g,'tap'):k)).replace(/\{(\d)(?:\|([^}]*))?\}/g,(_,i,f)=>f?form(v[i],f.split('|')):v[i]);
}
// Škrečkuj's own row names (Salary, Food…) follow the language; a name somebody typed (own) stays as it is
const READY={};for(const k of ['Salary','Rent','Electricity','Internet','Phone','Insurance','Subscriptions','Food','Transport','Fun','Clothes','Health','Kids','Pets','Savings','Rainy day fund','Something else','Extra money','From savings','Not sure'])for(const n of [k,...(WORDS[k]||[])])READY[n]??=k;
export const ready=n=>Object.hasOwn(READY,n)?L(READY[n]):n;
export const nm=r=>r.own?r.n:/^left-\d{4}-\d\d$/.test(r.id)?(r.p?L`Short from ${title(r.id.slice(5))}`:L`Left from ${title(r.id.slice(5))}`):ready(r.n);
/* ---- days and months ---- */
const f=o=>new Intl.DateTimeFormat(locale,o),up=s=>s[0].toUpperCase()+s.slice(1),long=f({month:'long'}),dm=f({day:'numeric',month:'long'}),ds=f({day:'numeric',month:'short'});
export const MN=C.MN.map((_,i)=>up(long.format(new Date(2026,i,1))));
export const M3=lang=='en'?MN.map(n=>n.slice(0,3)):MN.map((_,i)=>f({month:'short'}).format(new Date(2026,i,1)).replace(/^\d+\.?$/,()=>MN[i].slice(0,3).toLowerCase()));
export const WD=[0,1,2,3,4,5,6].map(i=>up(f({weekday:'short'}).format(new Date(2026,1,1+i)))); // Sunday first
export const title=k=>MN[+k.slice(5)-1];
export const short=d=>lang=='en'?`${d.getDate()} ${M3[d.getMonth()]}`:ds.format(d);
export const longDay=d=>lang=='en'?`${d.getDate()} ${MN[d.getMonth()]}`:dm.format(d);
export const day=s=>new Date(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10));
export const dateOf=(doc,k,d)=>short(C.at(doc,k,C.ord(doc,k,d)));
export function range(doc,k){const a=C.start(doc,k),b=C.at(doc,k,C.dim(doc,k)-1);return a.getMonth()==b.getMonth()?L`${lang=='en'?a.getDate():a.getDate()+'.'} to ${longDay(b)}`:L`${longDay(a)} to ${longDay(b)}`}
