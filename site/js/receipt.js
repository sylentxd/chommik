// Reads a receipt from a picture. All of it happens on this device: the picture is never sent anywhere.
import * as C from './core.js';
const p=C.plain;
/* ---- from text to a payment ---- */
const SHOPS='Lidl,Tesco,Kaufland,Billa,Albert,Penny,Globus,Makro,Metro,Terno,Kraj,COOP Jednota,Fresh,Yeme,Delia,Rossmann,Teta,Notino,IKEA,OBI,Hornbach,Baumax,JYSK,Decathlon,Sportisimo,H&M,Zara,Pepco,KiK,Action,Tedi,Biedronka,Żabka,Auchan,Carrefour,Dino,Leclerc,Stokrotka,Lewiatan,Orlen,Shell,OMV,Slovnaft,Benzina,Circle K,McDonald’s,KFC,Burger King,Subway,Starbucks,Costa Coffee,Alza,Datart,NAY,Media Markt,Media Expert,Euro RTV,Dr. Max,Benu,Hebe,CCC,Deichmann,Martinus,Panta Rhei,Empik,Aldi,Spar,DM drogerie'.split(',').map(n=>[n,new RegExp('(^|[^a-z0-9])'+p(n).replace(/[^a-z0-9]+/g,'[^a-z0-9]{0,3}')+'($|[^a-z0-9])')]);
const MONEY=/(?<![\d.,])(\d{1,3}(?:[ .]\d{3})+|\d{1,6})\s?[.,]\s?(\d{2})(?![\d]|[.,]\d)/g,WHOLE=/(?<![\d.,])(\d{1,3}(?: \d{3})+|\d{1,6})\s?(?:,-+\s?)?(?:kc|czk|zl|pln|eur|€)(?![a-z])/g;
const amounts=l=>{const o=[...l.matchAll(MONEY)].map(m=>+(m[1].replace(/\D/g,'')+'.'+m[2]));return o.length?o:[...l.matchAll(WHOLE)].map(m=>+m[1].replace(/\D/g,''))};
const PAY=/na uhradu|k uhrade|k platbe|k zaplateni|zaplatit|do zaplaty|amount due|to pay|to be paid|grand total/,SUM=/celkom|celkem|\bspolu\b|\bsuma\b|razem|\btotaa?l\b|sucet|soucet|gesamt|\bsumme\b/,NOT=/dph|mwst|\bvat\b|\bptu\b|\btax\b|medzisuc|mezisouc|sub ?total|zlav|slev|rabat|opodatk|zaklad|bez dane|vratene|vraceno|vydaj|reszta|usetr|uspor|bod[ouy]|polozi?ek|discount|saved|change/,CARD=/kart|hotovost|\bcard\b|visa|mastercard|maestro|gotowk|\bcash\b|platba/;
// the reader mixes up letters and numbers inside words: 5P0LU is SPOLU
const words=l=>l.replace(/[a-z0-9€]*[a-z][a-z0-9]*/g,w=>/[a-z].*[a-z]/.test(w)?w.replace(/0/g,'o').replace(/5/g,'s').replace(/1/g,'l'):w);
function amount(lines){
  const hit=(re,not)=>lines.flatMap((l,i)=>{const w=words(l);if(!re.test(w)||not&&not.test(w))return [];const a=amounts(l);if(!a.length){const m=/(?<![\d.,])(\d{1,4}) (\d\d)\s*[^\d]{0,4}$/.exec(l);if(m)a.push(+(m[1]+'.'+m[2]))}if(a.length)return [{v:a.at(-1),i}];const n=lines[i+1]&&!/[a-z]{4}/.test(lines[i+1])?amounts(lines[i+1]):[];return n.length==1?[{v:n[0],i}]:[]}).filter(x=>x.v);
  const pay=hit(PAY,NOT),sum=hit(SUM,NOT),card=hit(CARD,NOT),all=lines.flatMap(amounts);
  // the same number in two places is as sure as it gets
  const twin=(l,m)=>l.find(x=>m.some(y=>y.v==x.v&&y.i!=x.i))?.v,both=twin([...pay,...sum],card)??twin(pay,sum);
  const a=both??pay[0]?.v??(sum.length?Math.max(...sum.map(x=>x.v)):card[0]?.v);if(a)return {a,sure:both!=null||all.filter(x=>x==a).length>1};
  return {a:Math.max(0,...all),sure:false};
}
// which money it is in. Only when the receipt says one and no other
const COIN={EUR:/€|\beur\b/,CZK:/\bkc\b|\bczk\b|\bdic:? ?cz\d/,PLN:/\bzl\b|\bpln\b|\bnip\b|paragon fisk/,CHF:/\bchf\b/,GBP:/£|\bgbp\b/,HUF:/\bhuf\b|\bft\b/};
function coin(lines){const n=Object.entries(COIN).map(([k,re])=>[k,lines.filter(l=>re.test(l)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);return n.length==1||n[1]&&n[0][1]>n[1][1]*2?n[0][0]:''}
function date(lines,today){
  const z=x=>String(x).padStart(2,'0'),min=new Date(+today.slice(0,4)-1,+today.slice(5,7)-1,1),ok=(y,m,d)=>{y=+y<100?2000+ +y:+y;const t=new Date(y,m-1,d),s=`${y}-${z(+m)}-${z(+d)}`;return t.getMonth()==m-1&&t.getDate()==d&&t>=min&&s<=today?s:''};
  for(const l of lines){
    for(const m of l.matchAll(/(?<!\d)(20\d\d)\s?[-./]\s?(\d{1,2})\s?[-./]\s?(\d{1,2})(?!\d)/g)){const s=ok(m[1],m[2],m[3]);if(s)return s}
    for(const m of l.matchAll(/(?<!\d)(\d{1,2})\s?[-./]\s?(\d{1,2})\s?[-./]\s?(20\d\d|\d\d)(?!\d)/g)){const s=ok(m[3],m[2],m[1]);if(s)return s}
  }
  return '';
}
function shop(raw,known){
  const top=raw.slice(0,14).map(p);
  for(const l of [...top,...raw.map(p)])for(const [n,re] of SHOPS)if(re.test(l))return n;
  if(known)return '';
  const l=raw.slice(0,8).find(l=>{const s=p(l);return (s.match(/[a-z]/g)||[]).length>3&&(s.match(/[a-z]/g)||[]).length>s.replace(/\s/g,'').length*.6&&!/\b(ico|dic|ic dph|nip|doklad|pokladn|paragon|fiskal|uctenka|blocek|tel|www|ulica|ulice|ul)\b|\d{3} ?\d{2}/.test(s)});
  if(!l)return '';
  const n=l.replace(/[,\s]*(spol\.?\s*)?s\.?\s?r\.?\s?o\.?.*$/i,'').replace(/[,\s]+(a\.?\s?s\.?|sp\.?\s?z\s?o\.?\s?o\.?|s\.?\s?a\.?|k\.?\s?s\.?)[.\s]*$/i,'').replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu,'').trim();
  return (n==n.toUpperCase()?n.toLowerCase().replace(/(^|[\s.\-/])\p{L}/gu,x=>x.toUpperCase()):n).slice(0,40);
}
// a cooked meal, not groceries: "Lunch" says more than the name of the company behind the restaurant
const DISH=/\b(sote|menu|obed\w*|poli?evk\w*|zupa|zupy|rezen|rezne|rizek|rizky|schabowy|burger|cheeseburger|hamburger|kebab|gyros|gulas\w*|gulasz|halusky|pirohy|pierogi|svieckova|svickova|hranolky|hranolcek|frytki|pizza|ramen|pho|sushi|pad thai|kung pao|s ryzou|s ryzi|z ryzem|s hranolkami|so zemiakmi|s knedl\w+)\b/,GROCER=/potraviny|supermarket|minimarket|samoobsluha|\bsklep\b/;
const meal=lines=>{if(lines.some(l=>GROCER.test(l))||!lines.some(l=>DISH.test(l)))return '';const h=lines.map(l=>/\d{2}\D{1,4}([01]?\d|2[0-3]):[0-5]\d/.exec(l)?.[1]).find(Boolean);return h>=16?'Dinner':'Lunch'};
// the company's number: names are often misread, but a number with a check digit is right or it is nothing
const check=(s,w,f)=>f(w.reduce((t,x,i)=>t+x*s[i],0)%11)==s.at(-1);
function firm(lines,n){
  for(const l of lines)for(const m of l.matchAll(/(?<![a-z0-9])(?:[il1]c[o0]?|(nip))[\s.:]*(\d[\d -]{6,12}\d)(?!\d)/g)){const s=m[2].replace(/\D/g,'');if(m[1]?s.length==10&&check(s,[6,5,7,2,3,4,5,6,7],x=>x):s.length==8&&check(s,[8,7,6,5,4,3,2],x=>(11-x)%10))return s}
  const k=C.shop(n);return k.length>2?k:'';
}
export function parse(text,today=C.dayBack(0)){
  const raw=String(text).split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean),lines=raw.map(p);
  const n=shop(raw);return {...amount(lines),cur:coin(lines),d:date(lines,today),n,firm:firm(lines,n),chain:!!shop(raw,true),meal:shop(raw,true)?'':meal(lines)};
}

/* ---- from a picture to text ---- */
const at=f=>new URL('../ocr/'+f,import.meta.url).href;let worker,rest,say=()=>{};
// the reader needs a lot of memory, so it goes away a minute after the last receipt
const tired=()=>{clearTimeout(rest);rest=setTimeout(async()=>{const w=worker;worker=null;(await w)?.terminate()},60_000)};
const engine=()=>worker??=(async()=>{
  const T=(await import('../ocr/tesseract.esm.min.js')).default;
  const w=await T.createWorker({cs:'ces',pl:'pol'}[document.documentElement.lang]||'slk',1,{workerPath:at('worker.min.js'),corePath:at('tesseract-core-simd-lstm.wasm.js'),langPath:at('').replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',logger:m=>say(m.status=='recognizing text'?.2+m.progress*.8:.1)});
  return w;
})().catch(e=>{worker=null;throw e});
// a photo has shadows and grey paper: make the paper white everywhere, and the letters big enough
async function tidy(file){
  const b=await createImageBitmap(file),k=Math.min(Math.max(1,1100/b.width),2.5)*Math.min(1,Math.sqrt(9e6/(b.width*b.height))),w=Math.round(b.width*k),h=Math.round(b.height*k);
  const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},c=cv(w,h),x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(b,0,0,w,h);
  const sw=Math.max(1,Math.round(w/48)),sh=Math.max(1,Math.round(h/48)),s=cv(sw,sh),sx=s.getContext('2d',{willReadFrequently:true}),im=x.getImageData(0,0,w,h),d=im.data;
  // the brightest spot of each little square is the paper there
  const top=new Uint8ClampedArray(sw*sh);for(let i=0,n=0;i<d.length;i+=4,n++){const g=d[i]=d[i]*.3+d[i+1]*.59+d[i+2]*.11,q=Math.min(sh-1,(n/w|0)*sh/h|0)*sw+Math.min(sw-1,n%w*sw/w|0);if(g>top[q])top[q]=g}
  const si=sx.createImageData(sw,sh);top.forEach((v,i)=>{si.data[i*4]=si.data[i*4+1]=si.data[i*4+2]=v;si.data[i*4+3]=255});sx.putImageData(si,0,0);
  const c2=cv(w,h),y=c2.getContext('2d',{willReadFrequently:true});y.drawImage(s,0,0,w,h);const bg=y.getImageData(0,0,w,h).data;
  for(let i=0;i<d.length;i+=4){const v=Math.min(255,Math.max(0,(d[i]/Math.max(60,bg[i])-.25)*340));d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}
  x.putImageData(im,0,0);
  const t=cv(72,72),m=Math.min(b.width,b.height);t.getContext('2d').drawImage(b,(b.width-m)/2,0,m,m,0,0,72,72);b.close();
  return {c,thumb:t.toDataURL('image/jpeg',.7)};
}
export async function read(file,progress){
  clearTimeout(rest);say=progress;say(.05);const [{c,thumb},w]=await Promise.all([tidy(file),engine()]);
  // read it as rows, so each price stays next to its name
  await w.setParameters({tessedit_pageseg_mode:'6',debug_file:'/dev/null'});const {data}=await w.recognize(c,{rotateAuto:true}),x=parse(data.text);
  // a shop we don't know: look at the top once more, as a page
  if(!x.chain&&!x.meal){await w.setParameters({tessedit_pageseg_mode:'4'});const h=document.createElement('canvas');h.width=c.width;h.height=Math.round(c.height*.5);h.getContext('2d').drawImage(c,0,0);x.n=parse((await w.recognize(h,{rotateAuto:true})).data.text).n||x.n}
  tired();return {...x,thumb,text:data.text};
}
