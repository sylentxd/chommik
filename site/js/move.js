// The app used to be Chommik, at chommik.sylent.eu. Its page there (the folder "moved") sends what was saved in that browser
// along once, after #move-. It is taken only when it really comes from there, and never over a budget that is already here.
{
  const m=/^#move-([\w-]+)(?:~(.*))?$/.exec(location.hash);
  if(m){
    history.replaceState(null,'',location.pathname+(m[2]?'#'+decodeURIComponent(m[2]):''));
    try{
      if(new URL(document.referrer).origin=='https://chommik.sylent.eu'&&!localStorage.getItem('chomik')&&!localStorage.getItem('chomik-account')){
        const all=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
        for(const k of ['chomik','chomik-account','chomik-look','chomik-told','chomik-days'])if(typeof all[k]=='string')localStorage.setItem(k,all[k]);
      }
    }catch{}
  }
}
