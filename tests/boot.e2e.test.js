/* Démarrage surveillé (v43) : au lieu d'un « Chargement de la compétition… » sans fin, l'appli affiche l'erreur et « Réparer ». */
"use strict";
const test=require("node:test"),assert=require("node:assert"),http=require("http"),fs=require("fs"),path=require("path");
const {chromium}=require("playwright");
const ROOT=path.join(__dirname,"..");
const TYPES={".html":"text/html",".js":"text/javascript",".json":"application/json",".webmanifest":"application/json",".png":"image/png"};

test("démarrage surveillé",async t=>{
  let broken=null;
  const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split("?")[0]),f=path.join(ROOT,u==="/"?"index.html":u);
    if(broken&&u==="/"+broken){r.writeHead(200,{"Content-Type":"text/javascript"});r.end("throw new Error('fichier cassé')");return}
    fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(b)})});
  await new Promise(res=>srv.listen(0,res));const base=`http://127.0.0.1:${srv.address().port}/`;
  const b=await chromium.launch();
  const page=async init=>{const ctx=await b.newContext({serviceWorkers:"block"});const p=await ctx.newPage();
    await p.route(/^https:\/\/(?!127)/,r=>r.abort());if(init)await p.addInitScript(init);return p};
  try{
    await t.test("cas normal : pas de message",async()=>{const p=await page();await p.goto(base);
      await p.waitForFunction(()=>window.BOOT&&BOOT.ok);await p.waitForTimeout(300);
      assert.ok(!(await p.textContent("#viewComp")).includes("Le démarrage n'a pas abouti"))});
    await t.test("base de l'appareil sans réponse : message, Recharger et Réparer",async()=>{
      const p=await page(()=>{indexedDB.open=()=>({})});await p.goto(base);
      await p.waitForSelector("#viewComp >> text=Le démarrage n'a pas abouti",{timeout:15000});
      const txt=await p.textContent("#viewComp");
      assert.ok(txt.includes("La base de l'appareil ne répond pas."),txt);
      assert.ok(await p.isVisible("#viewComp >> text=Recharger")&&await p.isVisible("#viewComp >> text=Réparer l'appli"))});
    await t.test("fichier en erreur (ex. deux versions mélangées) : message au bout de 12 s avec l'erreur",async()=>{
      broken="carnet.js";const p=await page();await p.goto(base);
      await p.waitForSelector("#viewComp >> text=Le démarrage n'a pas abouti",{timeout:16000});
      assert.ok((await p.textContent("#viewComp")).includes("fichier cassé"));broken=null});
  }finally{await b.close();srv.close()}
});
