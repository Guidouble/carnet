/* Carnet : met l'application en cache pour un démarrage instantané au bord du bassin.
   Les données de live.swimrankings.net ne passent jamais par le cache (toujours fraîches). */
const VERSION="carnet-v60";
const SHELL=["./","./index.html","./store.js","./common.js","./app.js","./ffn.js","./suivi.js","./carnet.js","./jszip.min.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"no-cache"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==self.location.origin)return;
  /* réseau d'abord pour l'application, cache si hors ligne. no-cache : le navigateur revérifie chaque fichier auprès de GitHub
     (sinon il garde jusqu'à 10 min une ancienne version dans son propre cache, même après une mise à jour). */
  e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("./index.html"))));
});
