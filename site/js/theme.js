// before the first paint, so a light screen never flashes dark
try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem('chomik-look')||'{}').theme||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch{}
