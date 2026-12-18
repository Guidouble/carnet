/* v62 : onglet Nageur sans réseau, dans Chromium (Playwright) avec le vrai service worker (sw.js) et la vraie base locale (store.js).
   1. hors ligne : l'appli s'ouvre et montre les mêmes meilleurs temps ; 2. réseau très lent (chaque fichier répond au bout de 15 s) :
   l'appli s'ouvre quand même en quelques secondes depuis la copie en cache ; 3. police Google bloquée : l'appli démarre sans l'attendre. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
let chromium=null;try{({chromium}=require("playwright"))}catch(e){}
const fakeGas=require("./fake-gas.js"),fixture=require("./fixture-v40.js");
const ROOT=path.join(__dirname,".."),URL_GAS="https://script.google.com/macros/s/TEST/exec",K={admin:"cle-admin-e2e",coach:"cle-coach-e2e"};
const TYPES={".html":"text/html",".js":"text/javascript",".json":"application/json",".webmanifest":"application/json",".png":"image/png"};

test("Nageur sans réseau : hors ligne, réseau lent, police bloquée",{skip:!chromium&&"Playwright absent",timeout:120000},async()=>{
  const F=fixture(),gas=fakeGas(K);for(const[c,docs]of Object.entries(F.data))for(const[id,d]of Object.entries(docs))gas.seed(c,id,d,Date.now()-86400000);
  const net={delay:0,down:false,font:0};
  const server=http.createServer((q,r)=>{if(net.down){r.destroy();return}const p=decodeURIComponent(new URL(q.url,"http://x").pathname),f=path.join(ROOT,p==="/"?"index.html":p);
    setTimeout(()=>fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(b)}),net.delay)});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const BASE=`http://127.0.0.1:${server.address().port}/`;
  const browser=await chromium.launch();
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    await ctx.route(u=>u.href.startsWith(URL_GAS),route=>{if(net.down)return route.abort();const q=route.request(),u=new URL(q.url());
      route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(q.method()==="POST"?gas.post(JSON.parse(q.postData())):gas.get(Object.fromEntries(u.searchParams)))})});
    await ctx.route(u=>!u.href.startsWith(BASE)&&!u.href.startsWith(URL_GAS),r=>setTimeout(()=>r.abort().catch(()=>{}),net.font));
    const page=await ctx.newPage();
    const ready=async(max,go)=>{const t0=Date.now();go().catch(()=>{});await page.waitForFunction(()=>document.querySelectorAll("#side .sw").length>0,null,{timeout:max});return Date.now()-t0};
    const best=async()=>{await page.click("#tabAth");await page.waitForTimeout(300);return page.evaluate(()=>document.getElementById("athBody").innerText)};
    /* 3. Police Google qui ne répond pas avant 30 s : l'appli démarre sans l'attendre. */
    net.font=30000;
    assert.ok(await ready(10000,()=>page.goto(BASE+"#cfg="+Buffer.from(JSON.stringify({url:URL_GAS,k:K.admin})).toString("base64"),{waitUntil:"commit"}))<5000,"police bloquée : démarrage sans l'attendre");
    net.font=0;
    await page.waitForFunction(()=>Store.status().pulled&&!!navigator.serviceWorker.controller,null,{timeout:20000});await page.waitForTimeout(1000);
    const online=await best();assert.ok(/MEILLEURS PTS/.test(online),"meilleurs temps affichés en ligne");
    /* 1. Hors ligne. */
    net.down=true;await ctx.setOffline(true);
    assert.ok(await ready(10000,()=>page.reload())<3000,"hors ligne : ouverture immédiate");
    assert.equal(await best(),online,"hors ligne : mêmes meilleurs temps");
    /* 2. Réseau très lent : chaque fichier ne répond qu'au bout de 15 s. */
    await ctx.setOffline(false);net.down=false;net.delay=15000;
    assert.ok(await ready(14000,()=>page.reload())<12000,"réseau lent : ouverture depuis le cache sans attendre le réseau");
    assert.equal(await best(),online,"réseau lent : mêmes meilleurs temps");
  }finally{await browser.close();server.close()}
});
