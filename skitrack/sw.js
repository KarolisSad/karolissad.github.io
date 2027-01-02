// Lets SkiTrack open without signal. Page and code: network first, saved copy if there is none.
// Map pieces: the saved copy first, since they do not change. Group data never goes through here.
const CODE='code-10',MAP='map-1',MAX=450;
const SHELL=['./','index.html','config.js?v=2','world.js?v=3','route.js?v=4','app.js?v=13','lib/fonts.css','icon.png','food.json?v=1','park.json?v=1','lifts.json?v=1'],BASE=['lib/three.min.js','map.json','base.json','base.webp','trees.png','lib/barlow-condensed-latin-600.woff2','lib/barlow-condensed-latin-700.woff2','lib/barlow-latin-400.woff2','lib/barlow-latin-500.woff2','lib/barlow-latin-600.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(Promise.all([caches.open(CODE).then(c=>c.addAll(SHELL)),caches.open(MAP).then(c=>c.addAll(BASE))]))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!=CODE&&n!=MAP).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const keep=async(n,rq,rs)=>{try{const c=await caches.open(n);await c.put(rq,rs);if(n==MAP&&Math.random()<.05){const k=(await c.keys()).filter(q=>/\/(a|d)\//.test(q.url));for(const q of k.slice(0,Math.max(0,k.length-MAX)))await c.delete(q)}}catch{}};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
 if(/\/(a|d|lib)\/|\/(map|base)\.json$|\/base\.webp$|\/trees\.png$/.test(u.pathname))return e.respondWith((async()=>{const h=await caches.match(e.request);if(h)return h;const r=await fetch(e.request);if(r.status==200)e.waitUntil(keep(MAP,e.request,r.clone()));return r})());
 e.respondWith((async()=>{const old=async()=>await caches.match(e.request)||await caches.match(e.request,{ignoreSearch:true})||(e.request.mode=='navigate'?caches.match('./'):undefined);
  const net=fetch(e.request).then(r=>{if(r.status==200)e.waitUntil(keep(CODE,e.request,r.clone()));return r});net.catch(()=>{});
  try{return await Promise.race([net,new Promise((_,n)=>setTimeout(n,5000))])}catch{return await old()||net}})())});
