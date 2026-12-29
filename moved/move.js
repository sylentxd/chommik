// The old address: takes what this browser saved along to the new one. Nothing is deleted here.
const NEW='https://skreckuj.sylent.eu/',KEYS=['chomik','chomik-account','chomik-look','chomik-told','chomik-days'],$=id=>document.getElementById(id);
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const T={sk:['Chommik sa teraz volá Škrečkuj a má novú adresu.','Tvoj rozpočet pôjde s tebou.','Poďme tam','Najprv uložiť zálohu'],
  cs:['Chommik se teď jmenuje Škrečkuj a má novou adresu.','Tvůj rozpočet půjde s tebou.','Jdeme tam','Nejdřív uložit zálohu'],
  pl:['Chommik nazywa się teraz Škrečkuj i ma nowy adres.','Twój budżet pójdzie z tobą.','Chodźmy tam','Najpierw zapisz kopię'],
  en:['Chommik is now called Škrečkuj and has a new address.','Your budget comes with you.','Take me there','Save a backup first']};
let lang;try{lang=JSON.parse(get('chomik-look')).lang}catch{}
if(!T[lang])lang=get('chomik')?'en':(navigator.languages||[]).map(x=>x.slice(0,2)).find(x=>T[x])||'en';
document.documentElement.lang=lang;['what','how','go','save'].forEach((id,i)=>{$(id).textContent=T[lang][i]});
const budget=get('chomik');if(!budget)$('how').hidden=$('save').hidden=true;
function there(){
  const all={};for(const k of KEYS){const v=get(k);if(v)all[k]=v}
  if(JSON.stringify(all).length>1e6)delete all['chomik-days']; // an address can't be endlessly long; the budget itself always fits
  let s='';for(const b of new TextEncoder().encode(JSON.stringify(all)))s+=String.fromCharCode(b);
  const page=location.hash.slice(1),code=btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  location.replace(NEW+(Object.keys(all).length?'#move-'+code+(page?'~'+encodeURIComponent(page):''):page?'#'+page:''));
}
$('go').onclick=there;
$('save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'chommik',...JSON.parse(budget)},null,1)],{type:'application/json'}));a.download='skreckuj zaloha.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
if('serviceWorker'in navigator)navigator.serviceWorker.getRegistrations().then(l=>l.forEach(r=>r.update())).catch(()=>{});
// someone new here has nothing to take along
if(!budget&&!get('chomik-account'))there();
