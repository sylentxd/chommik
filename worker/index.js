// Chommik accounts: sign in, keep one budget the same on every device, share it with someone.
// The password never comes here. The browser stretches it (site/js/sync.js) and sends only the result.
const DAY=864e5,MAX=900_000; // D1 keeps at most 2 MB in a row
const SITE='https://skreckuj.sylent.eu',HOMES=[SITE,'https://chommik.sylent.eu']; // the old address still works while people move
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':SITE}});
class Stop extends Error{constructor(status,msg){super(msg);this.status=status}}
const stop=(status,msg)=>{throw new Stop(status,msg)};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const rnd=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const equal=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return !d};
const HEX=/^[0-9a-f]{64}$/;

// counts first and asks later, so many tries at the same moment can't slip through
async function limit(db,id,max,ms){
  const now=Date.now();
  const r=await db.prepare('INSERT INTO tries VALUES(?1,1,?2) ON CONFLICT(id) DO UPDATE SET n=CASE WHEN until<?3 THEN 1 ELSE n+1 END, until=CASE WHEN until<?3 THEN ?2 ELSE until END RETURNING n').bind(id,now+ms,now).first();
  if(r.n>max)stop(429,'Too many tries. Wait 15 minutes and try again.');
}
async function session(db,user,dev){
  const token=rnd(32),id=await sha(token),now=Date.now();
  await db.batch([db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(id,user,now+365*DAY),db.prepare('INSERT INTO devices VALUES(?,?,?,?,?)').bind(id,user,dev,now,now)]);
  return token;
}
// "Chrome, Windows": enough to know your own devices, and nothing else is kept
const device=ua=>{
  const find=l=>l.find(([,re])=>re.test(ua))?.[0];
  return [find([['Edge',/Edg/],['Opera',/OPR/],['Samsung Internet',/SamsungBrowser/],['Firefox',/Firefox|FxiOS/],['Chrome',/Chrome|CriOS/],['Safari',/Safari/]]),find([['iPhone',/iPhone/],['iPad',/iPad/],['Android',/Android/],['Windows',/Windows/],['Mac',/Macintosh/],['Chromebook',/CrOS/],['Linux',/Linux/]])].filter(Boolean).join(', ');
};
/* ---- codes from an app (RFC 6238: a new one every 30 seconds) ---- */
const B32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32=b=>{let n=0,v=0,o='';for(const x of b){v=v<<8|x;n+=8;while(n>=5){o+=B32[v>>>n-5&31];n-=5}v&=(1<<n)-1}return o};
const bytes=s=>{let n=0,v=0;const o=[];for(const c of s){v=v<<5|B32.indexOf(c);n+=5;if(n>=8){o.push(v>>>n-8&255);n-=8}v&=(1<<n)-1}return new Uint8Array(o)};
async function otpAt(secret,step){
  const k=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']),m=new DataView(new ArrayBuffer(8));m.setUint32(0,Math.floor(step/2**32));m.setUint32(4,step>>>0);
  const h=new Uint8Array(await crypto.subtle.sign('HMAC',k,m.buffer)),i=h[19]&15;
  return String(((h[i]&127)<<24|h[i+1]<<16|h[i+2]<<8|h[i+3])%1e6).padStart(6,'0');
}
// one step early or late is fine: clocks differ. A code that was used once is used up
async function useCode(db,user,f,typed){
  await limit(db,'code:'+user,8,9e5);
  const now=Math.floor(Date.now()/3e4),code=String(typed??'').replace(/\D/g,'');let ok=0;
  for(const s of [now-1,now,now+1])if(equal(await otpAt(f.secret,s),code))ok=s;
  const r=ok&&await db.prepare('UPDATE factors SET last=?1 WHERE user=?2 AND secret=?3 AND last<?1').bind(ok,user,f.secret).run();
  if(!r||!r.meta.changes)stop(401,'This code is not right. Type the newest one from your app.');
}
const factor=(db,user)=>db.prepare('SELECT * FROM factors WHERE user=?').bind(user).first();
// everything that changes how you sign in asks for the password again
async function owner(db,b,u){
  await limit(db,'who:'+u.id,30,9e5);
  if(!equal(await sha(u.salt+b.secret),u.hash))stop(401,'The password is not right.');
}
async function state(db,u){
  const b=await db.prepare('SELECT v,doc FROM budgets WHERE id=?').bind(u.budget).first();
  const l=await db.prepare('SELECT name,own=budget AS owner FROM users WHERE budget=? ORDER BY owner DESC,name').bind(u.budget).all();
  return {name:u.name,budget:u.budget,owner:u.own==u.budget,members:l.results.map(x=>x.name),v:b.v,doc:b.doc&&JSON.parse(b.doc)};
}
const names=n=>{n=String(n??'').trim();if(!/^[\p{L}\p{N}._-]{3,24}$/u.test(n))stop(400,'A name has 3 to 24 letters or numbers, without spaces.');return n};
const idOf=n=>n.normalize('NFKC').toLowerCase();

const open={
  async signup(db,b,ip,dev){
    const name=names(b.name),id=idOf(name);
    if(!HEX.test(b.secret)||!HEX.test(b.rec))stop(400,'Something went wrong. Try again.');
    await limit(db,'new:'+ip,10,36e5);
    const salt=rnd(),own=rnd();
    const r=await db.batch([
      db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?,?)').bind(id,name,salt,await sha(salt+b.secret),b.rec,own,own),
      db.prepare('INSERT INTO budgets(id) SELECT own FROM users WHERE id=? AND own=?').bind(id,own)]);
    if(!r[0].meta.changes)stop(409,'This name is taken. Try another one.');
    return {token:await session(db,id,dev),...await state(db,{name,own,budget:own})};
  },
  async login(db,b,ip,dev){
    const id=idOf(names(b.name));
    await limit(db,'ip:'+ip,20,9e5);await limit(db,'who:'+id,30,9e5);
    const u=await db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    if(!equal(await sha((u?.salt||'')+b.secret),u?.hash||''))stop(401,'The name or the password is not right.');
    const f=await factor(db,id);if(f?.active){if(!b.otp)return {need:'otp'};await useCode(db,id,f,b.otp)}
    return {token:await session(db,id,dev),...await state(db,u)};
  },
  // a new password with the recovery code; signs out every other device and turns two-factor off, for whoever lost the phone
  async reset(db,b,ip,dev){
    const id=idOf(names(b.name));
    if(!HEX.test(b.secret)||!HEX.test(b.rec))stop(400,'Something went wrong. Try again.');
    await limit(db,'ip:'+ip,20,9e5);await limit(db,'who:'+id,30,9e5);
    const u=await db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    if(!u||!equal(await sha(String(b.code)),u.rec))stop(401,'The name or the recovery code is not right.');
    const salt=rnd();
    await db.batch([db.prepare('UPDATE users SET salt=?,hash=?,rec=? WHERE id=?').bind(salt,await sha(salt+b.secret),b.rec,id),db.prepare('DELETE FROM sessions WHERE user=?').bind(id),db.prepare('DELETE FROM factors WHERE user=?').bind(id)]);
    return {token:await session(db,id,dev),...await state(db,u)};
  },
};
const signed={
  // {budget,v,doc?}: saves doc when nobody was faster, else answers with the newer one to merge
  async sync(db,b,u){
    const st=()=>state(db,u);
    if(b.budget!==u.budget)return {...await st(),moved:true};
    if(b.doc!==undefined){
      if(!b.doc||typeof b.doc!='object'||Array.isArray(b.doc))stop(400,'This budget could not be read.');
      const r=await db.prepare('UPDATE budgets SET doc=?,v=v+1 WHERE id=? AND v=?').bind(JSON.stringify(b.doc),u.budget,+b.v||0).run();
      const s=await st();if(r.meta.changes)delete s.doc;return s;
    }
    const s=await st();if(s.v===b.v)delete s.doc;return s;
  },
  async logout(db,b,u){await db.prepare('DELETE FROM sessions WHERE id=?').bind(u.session).run();return {}},
  async invite(db,b,u){
    if(u.own!=u.budget)stop(403,'Only the owner of this budget can invite people.');
    const code=rnd();
    await db.prepare('INSERT INTO invites VALUES(?,?,?)').bind(await sha(code),u.budget,Date.now()+7*DAY).run();
    return {code};
  },
  async join(db,b,u){
    const i=await db.prepare('SELECT budget FROM invites WHERE id=? AND until>?').bind(await sha(String(b.code)),Date.now()).first();
    if(!i)stop(404,'This invite was used already or is older than 7 days. Ask for a new one.');
    if(i.budget==u.budget)stop(400,'You are in this budget already.');
    const others=await db.prepare('SELECT 1 FROM users WHERE budget=? AND id<>?').bind(u.own,u.id).first();
    if(others)stop(400,'You share your own budget with someone. Remove them first.');
    const used=await db.prepare('DELETE FROM invites WHERE id=?').bind(await sha(String(b.code))).run();
    if(!used.meta.changes)stop(404,'This invite was used already. Ask for a new one.');
    await db.prepare('UPDATE users SET budget=? WHERE id=?').bind(i.budget,u.id).run();
    return {};
  },
  async check(db,b,u){await owner(db,b,u);return {}},
  // a new password; every other device is signed out
  async password(db,b,u){
    if(!HEX.test(b.fresh))stop(400,'Something went wrong. Try again.');
    await owner(db,b,u);const salt=rnd();
    await db.batch([db.prepare('UPDATE users SET salt=?,hash=? WHERE id=?').bind(salt,await sha(salt+b.fresh),u.id),db.prepare('DELETE FROM sessions WHERE user=? AND id<>?').bind(u.id,u.session)]);
    return {};
  },
  async devices(db,b,u){
    const f=await factor(db,u.id),l=await db.prepare('SELECT s.id,s.until,d.name,d.made,d.seen FROM sessions s LEFT JOIN devices d ON d.id=s.id WHERE s.user=? AND s.until>? ORDER BY d.seen DESC').bind(u.id,Date.now()).all();
    return {two:!!f?.active,devices:l.results.map(x=>({id:x.id.slice(0,16),name:x.name||'',made:x.made||x.until-365*DAY,seen:x.seen||0,me:x.id==u.session}))};
  },
  // one device, or all but this one
  async signout(db,b,u){
    if(b.others)await db.prepare('DELETE FROM sessions WHERE user=? AND id<>?').bind(u.id,u.session).run();
    else if(/^[0-9a-f]{16}$/.test(b.id))await db.prepare('DELETE FROM sessions WHERE user=? AND substr(id,1,16)=?').bind(u.id,b.id).run();
    return {};
  },
  // two-factor: first a new secret for the app, then a code to show that it arrived. With it comes a new recovery code
  async twonew(db,b,u){
    await owner(db,b,u);if((await factor(db,u.id))?.active)stop(400,'Two-factor is on already.');
    const secret=base32(crypto.getRandomValues(new Uint8Array(20)));
    await db.prepare('INSERT OR REPLACE INTO factors VALUES(?,?,0,0)').bind(u.id,secret).run();return {secret};
  },
  async twoon(db,b,u){
    const f=await factor(db,u.id);if(!f||f.active||!HEX.test(b.rec))stop(400,'Something went wrong. Try again.');
    await useCode(db,u.id,f,b.otp);
    await db.batch([db.prepare('UPDATE factors SET active=1 WHERE user=?').bind(u.id),db.prepare('UPDATE users SET rec=? WHERE id=?').bind(b.rec,u.id)]);return {};
  },
  async twooff(db,b,u){
    await owner(db,b,u);const f=await factor(db,u.id);if(f?.active)await useCode(db,u.id,f,b.otp);
    await db.prepare('DELETE FROM factors WHERE user=?').bind(u.id).run();return {};
  },
  async leave(db,b,u){await db.prepare('UPDATE users SET budget=own WHERE id=?').bind(u.id).run();return {}},
  async kick(db,b,u){
    if(u.own!=u.budget)stop(403,'Only the owner of this budget can remove people.');
    await db.batch([db.prepare('UPDATE users SET budget=own WHERE id=? AND budget=?').bind(idOf(names(b.name)),u.own),db.prepare('DELETE FROM invites WHERE budget=?').bind(u.own)]);
    return {};
  },
  async remove(db,b,u){
    await owner(db,b,u);
    await db.batch([
      db.prepare('UPDATE users SET budget=own WHERE budget=?').bind(u.own),
      db.prepare('DELETE FROM invites WHERE budget=?').bind(u.own),
      db.prepare('DELETE FROM budgets WHERE id=?').bind(u.own),
      db.prepare('DELETE FROM sessions WHERE user=?').bind(u.id),
      db.prepare('DELETE FROM devices WHERE user=?').bind(u.id),
      db.prepare('DELETE FROM factors WHERE user=?').bind(u.id),
      db.prepare('DELETE FROM users WHERE id=?').bind(u.id)]);
    return {};
  },
};
async function answer(req,env){
  const {pathname:p,hostname}=new URL(req.url);
  if(!p.startsWith('/api/'))return hostname.endsWith('.workers.dev')?Response.redirect(SITE,302):env.ASSETS.fetch(req);
  if(req.method=='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':SITE,'access-control-allow-headers':'authorization,content-type','access-control-max-age':'86400'}});
  try{
    if(req.method!='POST')stop(405,'Not allowed.');
    const text=await req.text();if(text.length>MAX)stop(413,'This budget is too big to sync.');
    let b;try{b=JSON.parse(text||'{}')}catch{stop(400,'Something went wrong. Try again.')}
    const what=p.slice(5),ip=req.headers.get('cf-connecting-ip')||'local',dev=device(req.headers.get('user-agent')||'');
    if(Object.hasOwn(open,what))return json(await open[what](env.DB,b||{},ip,dev));
    if(!Object.hasOwn(signed,what))stop(404,'Not found.');
    const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
    const u=token&&await env.DB.prepare('SELECT u.*,s.id AS session,d.seen FROM sessions s JOIN users u ON u.id=s.user LEFT JOIN devices d ON d.id=s.id WHERE s.id=? AND s.until>?').bind(await sha(token),Date.now()).first();
    if(!u)stop(401,'You are signed out. Sign in again.');
    // when each device was last here, written once an hour at most
    const now=Date.now();if(!(u.seen>now-36e5))await env.DB.prepare('INSERT INTO devices VALUES(?1,?2,?3,?4,?4) ON CONFLICT(id) DO UPDATE SET name=?3,seen=?4').bind(u.session,u.id,dev,now).run();
    return json(await signed[what](env.DB,b||{},u));
  }catch(e){
    if(e instanceof Stop)return json({error:e.message},e.status);
    console.error(e);return json({error:'Something went wrong. Try again later.'},500);
  }
}
export default {
  async fetch(req,env){
    const r=await answer(req,env),from=req.headers.get('origin');
    if(HOMES.includes(from)&&r.headers.has('access-control-allow-origin')){r.headers.set('access-control-allow-origin',from);r.headers.set('vary','origin')}
    return r;
  },
  async scheduled(_,env){
    const now=Date.now();
    await env.DB.batch([...['sessions','invites','tries'].map(t=>env.DB.prepare(`DELETE FROM ${t} WHERE until<?`).bind(now)),env.DB.prepare('DELETE FROM devices WHERE id NOT IN (SELECT id FROM sessions)')]);
  },
};
