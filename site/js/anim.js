// Movement. Everything here is off when the computer asks for less motion.
import {S,look as eye,mon,cur_,$,$$,eur,eur0} from './ui.js';
import {sum,parse,due} from './core.js';
const still=matchMedia('(prefers-reduced-motion: reduce)'),EASE='cubic-bezier(.2,.8,.2,1)',win=$('#win');
const go=(el,frames,o)=>el&&!still.matches&&el.animate(frames,{easing:EASE,...o});
const NUMS='.wa .m,.acct strong .m,.cg>.hero .m,.cg>.st strong .m,aside .top .m,.pane .gh .m,.lf .m,.sp .num',BARS='.pane .track i,aside .track i';
const idOf=e=>e.dataset.k,items=()=>$$('.pane [data-k]');
const box=e=>e.getBoundingClientRect(),unpaid=()=>mon().bills.filter(r=>!r.paid&&due(S.doc,S.key,r)!=null).length;
function ghost(el,b=box(el)){const c=el.cloneNode(true);for(const x of[c,...c.querySelectorAll('*')])for(const k of Object.keys(x.dataset))delete x.dataset[k];c.classList.add('ghost');c.setAttribute('aria-hidden','true');c.inert=true;c.style.cssText=`left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;document.body.append(c);return c}
const gone=(c,frames,o)=>{const a=go(c,frames,{fill:'forwards',...o});if(a)a.finished.then(()=>c.remove(),()=>c.remove());else c.remove()};
// a window lies on top of a page: the page under it stays the same one
let under='';const page=()=>{const h=location.hash||'#month';return under=/^#(month|pays|year|goals|ahead|whatif|subs)$/.test(h)?h:under||'#month'};
const none={paid:{}},snap=()=>S.doc&&S.key?{v:eye.view,mo:S.key,doc:S.doc,p:page(),cheer:!!$('.wl.cheer'),inc:sum(mon(),'in'),un:unpaid(),paid:Object.fromEntries(mon().bills.map(r=>[r.id,!!r.paid])),win:win.open}:none;
let last=none,press=null;addEventListener('pointerdown',e=>press={x:e.clientX,y:e.clientY},true);
function roll(el,from){const to=el.textContent,n=s=>parse(s.replace('−',''))*(s.includes('−')?-1:1),a=n(from),b=n(to);if(a==b||still.matches)return;const f=to.includes('%')?x=>Math.round(x)+'%':/[.,]\d\d\D*$/.test(to)?eur:eur0,t0=performance.now();
 const step=t=>{if(!el.isConnected)return;const k=Math.min(1,(t-t0)/420),z=1-(1-k)**3;el.textContent=k<1?f(a+(b-a)*z):to;if(k<1)requestAnimationFrame(step)};el.textContent=f(a);requestAnimationFrame(step);setTimeout(()=>{if(el.isConnected)el.textContent=to},460)}

export const wrap=draw=>()=>{const render=wrap;const had=!!$('.pane'),nums=$$(NUMS).map(e=>e.textContent),bars=$$(BARS).map(e=>box(e).width),old=new Map(items().map(e=>[idOf(e),box(e)])),ends=$('.ends')&&box($('.ends'));
 const ups=$$('aside label.up').map(e=>({k:e.querySelector('.tick').dataset.id,b:box(e),e})),was=last,slide=had&&!!was.mo&&S.key!=was.mo&&!!$('.pane [data-mo]')&&/^(#month)?$/.test(was.p)&&/^(#month)?$/.test(location.hash)&&!still.matches;
 const out=slide?$$('.pane>:not(header):not(.note)').map(e=>ghost(e)):[],leaving=S.key==was.mo?ups.filter(u=>was.paid[u.k]===false&&mon().bills.find(r=>r.id==u.k)?.paid).map(u=>ghost(u.e,u.b)):[];
 const eyes=$('.ey')?.style.transform||'';draw();const now=snap();last=now;if(now.p!=was.p)document.body.classList.remove('flow');if(!had||!$('.pane')){out.concat(leaving).forEach(c=>c.remove());return}
 if($('.ey')){$('.ey').style.transform=eyes;look()}
 const same=now.v==was.v&&now.p==was.p,rows=same&&!slide;
 // numbers and bars move from where they were
 const n2=$$(NUMS);if(same&&n2.length==nums.length)n2.forEach((e,i)=>roll(e,nums[i]));
 const b2=$$(BARS);if(same&&b2.length==bars.length)b2.forEach((e,i)=>{const w=box(e).width;if(Math.abs(w-bars[i])>.5)go(e,[{width:bars[i]+'px'},{width:w+'px'}],{duration:420})});
 // months
 if(slide){const d=now.mo>was.mo?1:-1;out.forEach(c=>gone(c,[{transform:"none",clipPath:"inset(0 0 0 0)",opacity:1},{transform:`translateX(${-40*d}px)`,clipPath:`inset(0 ${d<0?40:0}px 0 ${d>0?40:0}px)`,opacity:0}],{duration:140,easing:"ease-in"}));$$('.pane>:not(header):not(.note)').forEach(e=>go(e,[{transform:`translateX(${56*d}px)`,opacity:0},{transform:"none",opacity:1}],{duration:320,delay:120,fill:'backwards'}))}
 // views flow into each other
 else if(now.v!=was.v&&now.p==was.p){document.body.classList.add('flow');items().forEach(e=>{const a=old.get(idOf(e)),b=box(e);if(a&&b.width)go(e,[{transformOrigin:'0 0',transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width},${a.height/b.height})`,opacity:.35},{transformOrigin:'0 0',transform:'none',opacity:1}],{duration:440});else go(e,[{opacity:0},{opacity:1}],{duration:300,delay:160,fill:'backwards'})});
  $$('.pane .gh,.pane .add,.wk,.day>span,.ph0,.mc h2,.cap,.lf .bl').forEach(e=>go(e,[{opacity:0},{opacity:1}],{duration:260,delay:150,fill:'backwards'}));clearTimeout(render.t);render.t=setTimeout(()=>document.body.classList.remove('flow'),480)}
 // priority rows glide to their new place, and so does the red line
 else if(rows&&now.v=='prio'){items().forEach(e=>{const a=old.get(idOf(e)),y=a&&a.top-box(e).top;if(y){const far=Math.abs(y)>60;if(far)e.style.position='relative';go(e,[{transform:`translateY(${y}px)`,zIndex:far?2:0,background:far?'var(--track)':''},{transform:'none',zIndex:far?2:0}],{duration:400})}});
  const l=$('.ends');if(l){const y=ends&&ends.top-box(l).top;go(l,ends?[{transform:`translateY(${y}px)`},{transform:'none'}]:[{opacity:0,transform:'scaleX(.6)'},{opacity:1,transform:'none'}],{duration:ends?460:300})}}
 // a bill gets paid
 if(now.mo==was.mo){Object.entries(now.paid).forEach(([i,p])=>{if(p&&was.paid[i]===false)$$(`.row .tick[data-p="paid"][data-id="${i}"]`).forEach(t=>{t.classList.add('just');setTimeout(()=>t.classList.remove('just'),400)})});
  leaving.forEach(c=>{const t=c.querySelector('.tick');t.checked=true;t.classList.add('just');gone(c,[{transform:'none',opacity:1},{transform:'none',opacity:1,offset:.45},{transform:'translateX(70px)',opacity:0}],{duration:620})});
  if(leaving.length)$$('aside label.up').forEach(e=>{const o=ups.find(u=>u.k==e.querySelector('.tick').dataset.id),y=o&&o.b.top-box(e).top;if(y)go(e,[{transform:`translateY(${y}px)`},{transform:'none'}],{duration:320,delay:300,fill:'backwards'})});
  if(leaving.length&&was.un&&!now.un&&S.key==cur_())jump()}
 if(now.cheer&&!was.cheer&&now.mo==was.mo&&now.p==was.p)jump();
 if(now.mo==was.mo&&now.doc==was.doc&&now.inc>was.inc+.004)coin();
 // windows grow out of what was clicked
 if(win.open&&!was.win&&matchMedia('(max-width:800px)').matches)go(win,[{transform:'translateY(100%)'},{transform:'none'}],{duration:260});
 else if(win.open&&!was.win&&press){const b=box(win);win.style.transformOrigin=`${press.x-b.left}px ${press.y-b.top}px`;go(win,[{transform:'scale(.15)',opacity:0},{transform:'none',opacity:1}],{duration:280})}last=snap()};

// the hamster
const awake=()=>!document.body.classList.contains('asleep')&&!eye.hide&&$('.wl .ey');
function jump(){const w=awake();if(w){go($('.wl .hh'),[0,-17,0,-9,0].map(y=>({transform:`translateY(${y}px)`})),{duration:620,delay:420,easing:'ease-in-out'});go($('.wl .pw'),[0,-6,0,-3,0].map(y=>({transform:`translateY(${y}px)`})),{duration:620,delay:420,easing:'ease-in-out'})}}
function coin(){const w=$('.wl .wa');if(!w||still.matches)return;const c=document.createElement('i');c.className='coin';w.before(c);const y=w.offsetTop+16;gone(c,[{transform:'translateY(-34px) rotateY(0)'},{transform:`translateY(${y}px) rotateY(540deg)`}],{duration:520,easing:'cubic-bezier(.5,0,.9,.6)'});go(w,[{transform:'none'},{transform:'translateY(4px)'},{transform:'none'}],{duration:200,delay:490})}
function look(){const e=$('.wl .ey');if(!e)return;const r=document.activeElement?.closest?.('.row');if(!r||still.matches){e.style.transform='';return}const h=box(e),b=box(document.activeElement),x=b.left+b.width/2-h.left-h.width/2,y=b.top+b.height/2-h.top,d=Math.hypot(x,y)||1;e.style.transform=`translate(${(x/d*9).toFixed(1)}px,${(y/d*6).toFixed(1)}px)`}
addEventListener('focusin',look);addEventListener('focusout',()=>setTimeout(look));
const blink=()=>{if(awake())$$('.wl .ey circle').forEach(c=>go(c,[{transform:'none'},{transform:'scaleY(.1)'},{transform:'none'}],{duration:170,easing:'ease-in-out'}));setTimeout(blink,2500+Math.random()*5500)};setTimeout(blink,2000);
const NAP=240_000;let nap;const wake=()=>{document.body.classList.remove('asleep');clearTimeout(nap);nap=setTimeout(()=>document.body.classList.add('asleep'),NAP)};for(const e of['pointermove','pointerdown','keydown','wheel'])addEventListener(e,wake,{passive:true});wake();
