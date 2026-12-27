// Chommik accounts: sign in, keep one budget the same on every device, share it with someone.
// The password never comes here. The browser stretches it (site/js/sync.js) and sends only the result.
const DAY=864e5,MAX=900_000; // D1 keeps at most 2 MB in a row
const SITE='https://chommik.sylent.eu';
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
async function session(db,user){
  const token=rnd(32);
  await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(await sha(token),user,Date.now()+365*DAY).run();
  return token;
}
async function state(db,u){
  const b=await db.prepare('SELECT v,doc FROM budgets WHERE id=?').bind(u.budget).first();
  const l=await db.prepare('SELECT name,own=budget AS owner FROM users WHERE budget=? ORDER BY owner DESC,name').bind(u.budget).all();
  return {name:u.name,budget:u.budget,owner:u.own==u.budget,members:l.results.map(x=>x.name),v:b.v,doc:b.doc&&JSON.parse(b.doc)};
}
const names=n=>{n=String(n??'').trim();if(!/^[\p{L}\p{N}._-]{3,24}$/u.test(n))stop(400,'A name has 3 to 24 letters or numbers, without spaces.');return n};
const idOf=n=>n.normalize('NFKC').toLowerCase();

const open={
  async signup(db,b,ip){
    const name=names(b.name),id=idOf(name);
    if(!HEX.test(b.secret)||!HEX.test(b.rec))stop(400,'Something went wrong. Try again.');
    await limit(db,'new:'+ip,10,36e5);
    const salt=rnd(),own=rnd();
    const r=await db.batch([
      db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?,?)').bind(id,name,salt,await sha(salt+b.secret),b.rec,own,own),
      db.prepare('INSERT INTO budgets(id) SELECT own FROM users WHERE id=? AND own=?').bind(id,own)]);
    if(!r[0].meta.changes)stop(409,'This name is taken. Try another one.');
    return {token:await session(db,id),...await state(db,{name,own,budget:own})};
  },
  async login(db,b,ip){
    const id=idOf(names(b.name));
    await limit(db,'ip:'+ip,20,9e5);await limit(db,'who:'+id,30,9e5);
    const u=await db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    if(!equal(await sha((u?.salt||'')+b.secret),u?.hash||''))stop(401,'The name or the password is not right.');
    return {token:await session(db,id),...await state(db,u)};
  },
  // a new password with the recovery code; signs out every other device
  async reset(db,b,ip){
    const id=idOf(names(b.name));
    if(!HEX.test(b.secret)||!HEX.test(b.rec))stop(400,'Something went wrong. Try again.');
    await limit(db,'ip:'+ip,20,9e5);await limit(db,'who:'+id,30,9e5);
    const u=await db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    if(!u||!equal(await sha(String(b.code)),u.rec))stop(401,'The name or the recovery code is not right.');
    const salt=rnd();
    await db.batch([db.prepare('UPDATE users SET salt=?,hash=?,rec=? WHERE id=?').bind(salt,await sha(salt+b.secret),b.rec,id),db.prepare('DELETE FROM sessions WHERE user=?').bind(id)]);
    return {token:await session(db,id),...await state(db,u)};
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
  async leave(db,b,u){await db.prepare('UPDATE users SET budget=own WHERE id=?').bind(u.id).run();return {}},
  async kick(db,b,u){
    if(u.own!=u.budget)stop(403,'Only the owner of this budget can remove people.');
    await db.batch([db.prepare('UPDATE users SET budget=own WHERE id=? AND budget=?').bind(idOf(names(b.name)),u.own),db.prepare('DELETE FROM invites WHERE budget=?').bind(u.own)]);
    return {};
  },
  async remove(db,b,u){
    await limit(db,'who:'+u.id,30,9e5);
    if(!equal(await sha(u.salt+b.secret),u.hash))stop(401,'The password is not right.');
    await db.batch([
      db.prepare('UPDATE users SET budget=own WHERE budget=?').bind(u.own),
      db.prepare('DELETE FROM invites WHERE budget=?').bind(u.own),
      db.prepare('DELETE FROM budgets WHERE id=?').bind(u.own),
      db.prepare('DELETE FROM sessions WHERE user=?').bind(u.id),
      db.prepare('DELETE FROM users WHERE id=?').bind(u.id)]);
    return {};
  },
};
export default {
  async fetch(req,env){
    const {pathname:p,hostname}=new URL(req.url);
    if(!p.startsWith('/api/'))return hostname.endsWith('.workers.dev')?Response.redirect(SITE,302):env.ASSETS.fetch(req);
    if(req.method=='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':SITE,'access-control-allow-headers':'authorization,content-type','access-control-max-age':'86400'}});
    try{
      if(req.method!='POST')stop(405,'Not allowed.');
      const text=await req.text();if(text.length>MAX)stop(413,'This budget is too big to sync.');
      let b;try{b=JSON.parse(text||'{}')}catch{stop(400,'Something went wrong. Try again.')}
      const what=p.slice(5),ip=req.headers.get('cf-connecting-ip')||'local';
      if(Object.hasOwn(open,what))return json(await open[what](env.DB,b||{},ip));
      if(!Object.hasOwn(signed,what))stop(404,'Not found.');
      const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
      const u=token&&await env.DB.prepare('SELECT u.*,s.id AS session FROM sessions s JOIN users u ON u.id=s.user WHERE s.id=? AND s.until>?').bind(await sha(token),Date.now()).first();
      if(!u)stop(401,'You are signed out. Sign in again.');
      return json(await signed[what](env.DB,b||{},u));
    }catch(e){
      if(e instanceof Stop)return json({error:e.message},e.status);
      console.error(e);return json({error:'Something went wrong. Try again later.'},500);
    }
  },
  async scheduled(_,env){
    const now=Date.now();
    await env.DB.batch(['sessions','invites','tries'].map(t=>env.DB.prepare(`DELETE FROM ${t} WHERE until<?`).bind(now)));
  },
};
