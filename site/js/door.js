// The pages /sk, /cs and /pl: the button opens the app in the same language, unless one was picked in the app before.
document.querySelector('[data-go]').addEventListener('click',()=>{try{const l=JSON.parse(localStorage.getItem('chomik-look')||'{}');if(!l.lang){l.lang=document.documentElement.lang;localStorage.setItem('chomik-look',JSON.stringify(l))}}catch{}});
