/* Carnet : met l'application en cache pour un démarrage instantané au bord du bassin.
   Les données de live.swimrankings.net ne passent jamais par le cache (toujours fraîches). */
const VERSION="carnet-v62";
const SHELL=["./","./index.html","./store.js","./common.js","./app.js","./ffn.js","./suivi.js","./carnet.js","./jszip.min.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"no-cache"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
/* Réseau d'abord (no-cache : chaque fichier revérifié auprès de GitHub, sinon le navigateur garde jusqu'à 10 min une ancienne version),
   mais pas plus de SLOW_MS : au bord du bassin, un réseau faible ne répond parfois qu'au bout de 30 s ou jamais. Passé ce délai, la copie
   en cache est servie et le téléchargement continue en arrière-plan pour la prochaine ouverture. Hors ligne : cache tout de suite. */
const SLOW_MS=2500;
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==self.location.origin)return;
  const net=fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r});
  const cached=()=>caches.match(e.request).then(r=>r||caches.match("./index.html"));
  e.respondWith(new Promise(res=>{let done=false;const give=r=>{if(r&&!done){done=true;res(r)}};
    const t=setTimeout(()=>cached().then(give),SLOW_MS);   // pas de copie en cache : on attend le réseau
    net.then(r=>{clearTimeout(t);give(r)},()=>{clearTimeout(t);cached().then(r=>give(r||Response.error()))})}));
  e.waitUntil(net.catch(()=>{}));
});
