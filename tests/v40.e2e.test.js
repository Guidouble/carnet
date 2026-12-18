/* v40 multi-entraîneurs, de bout en bout dans Chromium (Playwright), contre le vrai backend/Code.gs exécuté dans Node (tests/fake-gas.js).
   Scénario dans l'ordre de la mise en service : script v40 déployé → appli v39 → migrate_() → appli v40 ; puis l'appareil de la collègue.
   L'appli v39 est le commit V39 (git). Sans Playwright ou sans git, ces tests sont ignorés. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),http=require("node:http"),{execSync}=require("node:child_process");
let chromium=null;try{({chromium}=require("playwright"))}catch(e){}
const fakeGas=require("./fake-gas.js"),fixture=require("./fixture-v40.js");
const ROOT=path.join(__dirname,".."),V39="a275a0733b64ca420de1ca636ce2eb8a6842e001";
let v39dir=null;try{v39dir=fs.mkdtempSync(path.join(os.tmpdir(),"carnet-v39-"));execSync(`git archive ${V39} | tar -x -C "${v39dir}"`,{cwd:ROOT,stdio:"pipe"})}catch(e){v39dir=null}
const URL_GAS="https://script.google.com/macros/s/TEST/exec",K={admin:"cle-admin-e2e",coach:"cle-coach-e2e"};
const cfgLink=(base,k)=>base+"#cfg="+Buffer.from(JSON.stringify({url:URL_GAS,k})).toString("base64");
const TYPES={".html":"text/html",".js":"text/javascript",".json":"application/json",".webmanifest":"application/json",".png":"image/png"};

test("v40 multi-entraîneurs",{skip:!chromium?"Playwright absent":!v39dir?"git absent (appli v39)":false,timeout:240000},async t=>{
  const F=fixture(),gas=fakeGas(K),old=Date.now()-86400000;
  gas.fetch=u=>net.ffn&&net.ffn(u.replace("https://www.liveffn.com/cgi-bin/",""));
  for(const[c,docs]of Object.entries(F.data))for(const[id,d]of Object.entries(docs))gas.seed(c,id,d,old);
  const srv={root:v39dir};const server=http.createServer((q,r)=>{const p=decodeURIComponent(new URL(q.url,"http://x").pathname);const f=path.join(srv.root,p==="/"?"index.html":p);
    fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"});r.end(b)})});
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const BASE=`http://127.0.0.1:${server.address().port}/`;
  const net={gasDown:false,live:null};
  const browser=await chromium.launch();
  async function device(){const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:1280,height:900}});
    await ctx.route(u=>u.href.startsWith(URL_GAS),async route=>{if(net.gasDown)return route.abort();const q=route.request(),u=new URL(q.url());
      const j=q.method()==="POST"?gas.post(JSON.parse(q.postData())):gas.get(Object.fromEntries(u.searchParams));
      route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(j)})});
    await ctx.route(u=>u.hostname==="live.swimrankings.net",route=>{const u=new URL(route.request().url()),p=u.pathname+(u.search||"");const b=net.live&&net.live(p);
      b?route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(b)}):route.fulfill({status:503,body:""})});
    await ctx.route(u=>!u.href.startsWith(BASE)&&!u.href.startsWith(URL_GAS)&&u.hostname!=="live.swimrankings.net",r=>r.abort());
    const page=await ctx.newPage();page.on("dialog",d=>d.accept());const errs=[];page.on("pageerror",e=>errs.push(String(e)));page.errs=errs;return page}
  const synced=page=>page.waitForFunction(()=>{const s=Store.status();return s.pulled!==false&&s.pending===0&&s.state==="ok"},null,{timeout:20000});
  const sideCount=page=>page.evaluate(()=>document.querySelectorAll("#side .sw").length);
  const tab=async(page,id)=>{await page.click("#"+id);await page.waitForTimeout(250)};
  /* Ce que l'entraîneur voit : en-tête, onglets, liste, trois fiches, Tests, Compétition, Suivi. */
  async function snap(page){const o={};
    /* v43 : « Lausanne Aquatique » en petit, groupes et version sur la ligne du dessous ; on compare le même contenu qu'en v39. */
    o.header=(await page.evaluate(()=>{const s=document.querySelector("header h1 small").textContent,b=document.querySelector("header h1 .hsub");return b?s+" · "+b.textContent:s})).replace(/ · v\d+$/,"");
    o.tabs=await page.evaluate(()=>[...document.querySelectorAll(".tabs button")].filter(b=>!b.hidden).map(b=>b.textContent));
    o.importBtn=await page.isVisible("#importBtn");
    await tab(page,"tabAth");o.side=await page.innerText("#side");
    o.fiches=[];for(const k of[F.admin[0],F.admin[17],F.admin[27]]){await page.click(`#side .sw[data-k="${k}"]`);await page.waitForTimeout(150);o.fiches.push(await page.innerText("#athBody"))}
    if(o.tabs.includes("Tests")){await tab(page,"tabTests");o.tests=await page.innerText("#viewTests")}
    await tab(page,"tabComp");o.comp=await page.innerText("#viewComp");
    await tab(page,"tabSuivi");await page.waitForTimeout(400);o.suivi=await page.innerText("#viewSuivi");
    await tab(page,"tabComp");return o}
  const local=(page,c)=>page.evaluate(c=>Object.keys(Store.dump().collections[c]||{}).sort(),c);
  const rows=c=>gas.rows().filter(r=>r.c===c);
  /* SHOTS=<dossier> : captures d'écran aux étapes clés (vérification visuelle). */
  const shot=(page,name)=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,name+".png")}):null;
  try{
    const A=await device();let S39;
    await t.test("appli v39 contre le nouveau script (pas encore migré) : connexion, lecture, écriture",async()=>{
      await A.goto(cfgLink(BASE,K.admin));await A.waitForFunction(()=>document.querySelectorAll("#side .sw").length>0,null,{timeout:20000});await synced(A);
      assert.equal(await sideCount(A),28);
      await A.evaluate(()=>S.db.collection("notes").doc("note-v39-en-ligne").set({a:"x",text:"écrite par v39"}));await synced(A);
      assert.ok(rows("notes").some(r=>r.id==="gj__note-v39-en-ligne"),"écriture v39 rangée chez l'admin");
      await A.reload();await A.waitForFunction(()=>document.querySelectorAll("#side .sw").length===28);await synced(A);
      S39=await snap(A);assert.deepEqual(A.errs,[])});

    await t.test("migrate_() deux fois : même résultat ; appli v39 après migration : identique",async()=>{
      const r1=gas.migrate(),once=JSON.stringify(gas.rows()),r2=gas.migrate();
      assert.equal(r1.renamed,4);assert.deepEqual(r1.mine,{groupes:["Regio Élite","Regio Espoir"],plus:[],moins:[]});
      assert.deepEqual([r2.renamed,r2.merged,r2.mine],[0,0,"déjà présent"]);assert.equal(JSON.stringify(gas.rows()),once);
      assert.ok(rows("notes").every(r=>r.id.startsWith("gj__"))&&rows("follow").every(r=>r.id.startsWith("gj__")));
      await A.reload();await A.waitForFunction(()=>document.querySelectorAll("#side .sw").length===28);await synced(A);
      assert.deepEqual(await snap(A),S39);
      assert.deepEqual(await local(A,"notes"),[...Object.keys(F.data.notes),"note-v39-en-ligne"].sort())});

    await t.test("appareil admin avec données locales v39 et une écriture en attente → v40 : rien ne disparaît, rien ne change à l'écran",async()=>{
      net.gasDown=true;await A.evaluate(()=>S.db.collection("notes").doc("note-v39-en-attente").set({a:"x",text:"hors ligne"}));
      await A.waitForFunction(()=>Store.status().pending===1);
      const before={notes:await local(A,"notes"),follow:await local(A,"follow"),athletes:await local(A,"athletes"),tests:await local(A,"tests")};
      srv.root=ROOT;net.gasDown=false;await A.reload();
      await A.waitForFunction(v=>CU.VERSION===v&&document.querySelectorAll("#side .sw").length===28,require("../common.js").VERSION,{timeout:20000});await synced(A);
      assert.ok(rows("notes").some(r=>r.id==="gj__note-v39-en-attente"),"écriture en attente envoyée chez l'admin");
      assert.deepEqual(await local(A,"notes"),before.notes);assert.deepEqual(await local(A,"athletes"),before.athletes);assert.deepEqual(await local(A,"tests"),before.tests);
      assert.deepEqual(await local(A,"follow"),[...new Set([...before.follow,"mine"])].sort());
      assert.deepEqual(await A.evaluate(()=>[Store.profile().role,Store.profile().coach,myKeys().size,!!S.mine]),["admin","gj",28,true]);
      const S40=await snap(A);await tab(A,"tabAth");await shot(A,"0-admin-v40-nageur");
      /* Seul changement voulu : la feuille de route n'affiche plus les nageurs de la collègue (Futura). */
      const fut=[F.club[0],F.club[1]].map(k=>F.athletes[k]);
      for(const a of fut){assert.ok(S39.comp.includes(`${a.first} ${a.last}`)||S39.comp.includes(a.last),"v39 les affichait");assert.ok(!S40.comp.includes(`${a.first} ${a.last}`),"v40 ne les affiche plus")}
      assert.ok(S40.comp.includes("Hors-Carnet"),"nageur absent du carnet toujours affiché");
      assert.ok(S39.comp.includes("Retirer la feuille de route")&&!S40.comp.includes("Retirer la feuille de route"),"bouton retiré en v40");
      /* v58 : Tests réordonné (4 × 400 : Espoir d'abord) et sélecteur du 400 saisi ; tout ce que v39 affichait y est encore. */
      const strip=o=>({...o,comp:undefined,tests:undefined});assert.deepEqual(strip(S40),strip(S39));
      /* v60 : saisie du 4 × 400 en un tableau par 400, passages 100 et 300 ajoutés : chaque titre v39 reste, les lignes de titres changent. */
      /* v60 : l'onglet Tests nomme les nageurs « Prénom N. ». */
      const short=await A.evaluate(()=>Object.values(S.athletes).map(a=>[a.first+" "+a.last,shortName(a)]).sort((x,y)=>y[0].length-x[0].length));
      S39.tests=short.reduce((t,[f,n])=>t.split(f).join(n),S39.tests);
      for(const l of S39.tests.split("\n"))for(const c of /PASSAGE 200|^NAGEUR\t400 N°/.test(l)?l.split("\t"):[l])assert.ok(S40.tests.includes(c),"Tests v39 : "+c);
      assert.ok(S40.fiches.every(f=>!f.includes("Team Manager")));
      assert.deepEqual(A.errs,[])});

    await t.test("Tests sur téléphone (390 px) : tableaux en colonnes, rien à faire défiler de côté",async()=>{
      await A.setViewportSize({width:390,height:844});await tab(A,"tabTests");
      const side=()=>A.evaluate(()=>{const v=document.getElementById("viewTests");return[v.scrollWidth>v.clientWidth+1,...[...v.querySelectorAll(".tblwrap")].map(w=>w.scrollWidth>w.clientWidth+1)].filter(Boolean).length});
      const shown=sel=>A.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>getComputedStyle(e).display!=="none").length,sel);
      assert.equal(await side(),0,"saisie");
      assert.deepEqual(await A.evaluate(()=>[...document.querySelectorAll("[data-p4]")].filter(b=>b.getAttribute("aria-pressed")==="true").map(b=>b.dataset.p4)),["1"],"un 400 à la fois par défaut");
      assert.equal(await shown("#viewTests .tgrid thead"),2,"titres des colonnes en haut des deux tableaux : passages 100 à 300, puis temps 400 et FC");
      await A.click('[data-p4="all"]');await A.waitForTimeout(150);assert.equal(await side(),0,"les quatre 400");
      assert.equal(await shown("#viewTests .tgrid"),8,"deux tableaux par 400, empilés");
      await A.click('[data-tm="results"]');
      for(const rt of["t400","t600","s25","profil"]){await A.click(`[data-rt="${rt}"]`);await A.waitForTimeout(150);assert.equal(await side(),0,"résultats "+rt);
        if(rt==="t400"){assert.ok(await shown("#viewTests .rtab tr.det")>0,"accélération, paliers sous le nageur");
          assert.ok(await A.evaluate(()=>[...document.querySelectorAll("#viewTests section:not(.cmp) .rtab tbody tr:not(.det)")].every(tr=>{const n=[...tr.children].slice(0,5).map(td=>td.querySelectorAll(".l").length);return n[0]>0&&n.every(x=>x===n[0])})),"titres sous le nom et valeurs de chaque 400 sur les mêmes lignes");assert.equal(await shown("#viewTests .rtab td.x"),0)}}
      await shot(A,"0-admin-tests-telephone");
      await A.click('[data-tm="entry"]');await A.click('[data-p4="1"]');await A.evaluate(()=>{T.p400=undefined;saveT()});
      await A.setViewportSize({width:1280,height:900});await tab(A,"tabTests");
      assert.equal(await shown("#viewTests .rtab tr.det"),0,"ordinateur : pas de ligne sous le nageur");
      await tab(A,"tabComp");assert.deepEqual(A.errs,[])});

    await t.test("admin : bouton « Mes nageurs » = Regio Élite et Regio Espoir cochés",async()=>{
      await tab(A,"tabAth");await A.click("#mineBtn");await A.waitForSelector("#minePanel:not([hidden])");
      const g=await A.evaluate(()=>[...document.querySelectorAll("#minePanel [data-mg]")].map(i=>[i.dataset.mg,i.checked,i.parentElement.textContent.trim()]));
      assert.deepEqual(g.filter(x=>x[1]).map(x=>x[0]),["Regio Élite","Regio Espoir"]);
      assert.ok(g.some(x=>x[2]==="Futura (31)")&&g.some(x=>x[2]==="Kids 10 (15)"));
      await A.click("#mineClose")});

    await t.test("Prochaine série : un clic sur la ligne ouvre le jour (Par jour) et amène la carte du nageur à l'écran",async()=>{
      await tab(A,"tabComp");await A.waitForSelector("#viewComp .evh");
      const k=await A.evaluate(()=>{const hd=[...document.querySelectorAll("#viewComp .evh")].find(x=>x.querySelector("b").textContent==="Épr. 2"),c=hd.nextElementSibling.querySelectorAll(".ccard[data-a]");return [...c].pop().dataset.a});
      await A.click('[data-cm="ath"]');
      /* La carte « En ce moment » vient du direct (coupé ici) : on pose une ligne identique à celles de nowCard. */
      await A.evaluate(([d,k])=>document.getElementById("viewComp").insertAdjacentHTML("afterbegin",`<div data-go="${d}|2|${k}" role="button" tabindex="0">ligne</div>`),[F.today,k]);
      await A.click("[data-go]");await A.waitForTimeout(800);
      assert.equal(await A.evaluate(()=>C.mode),"day");
      assert.ok(await A.evaluate(k=>{const r=document.querySelector(`.ccard[data-a="${k}"]`).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+r.height/2},k),"carte visible")});

    const B=await device();
    await t.test("collègue : premier démarrage → choix des groupes ; ni Tests, ni import, ni mes notes, ni mes favoris",async()=>{
      await B.goto(cfgLink(BASE,K.coach));await B.waitForSelector("#minePanel:not([hidden])",{timeout:20000});await synced(B);
      assert.deepEqual(await B.evaluate(()=>[Store.profile().role,Store.profile().coach]),["coach","cylia"]);
      assert.equal(await B.isVisible("#tabTests"),false);assert.equal(await B.isVisible("#importBtn"),false);
      assert.deepEqual([await local(B,"notes"),await local(B,"follow"),await local(B,"tests")],[[],[],[]]);
      assert.equal(await sideCount(B),0);
      await shot(B,"1-collegue-premier-demarrage");
      await B.check('#minePanel [data-mg="Futura"]');await B.check('#minePanel [data-mg="Kids 10"]');await synced(B);
      assert.equal(await sideCount(B),46);
      assert.deepEqual(await B.evaluate(()=>[...document.querySelectorAll("#side .grp")].map(x=>x.textContent)),["Futura","Kids 10"]);
      assert.equal((await B.textContent("header h1 .hsub")).replace(/ · v\d+$/,""),"Futura & Kids 10");
      assert.ok(rows("follow").some(r=>r.id==="cylia__mine"));
      await B.fill("#mineQ","dub");await B.waitForTimeout(200);await shot(B,"2-collegue-groupes-choisis");
      await B.fill("#mineQ","");await B.click("#mineClose");
      await B.click(`#side .sw[data-k="${F.club[0]}"]`);const fiche=await B.innerText("#athBody");
      assert.ok(/50 Dos\nTeam Manager[\s\S]*Coupe Vaudoise/.test(fiche)&&!fiche.includes("swimrankings"),fiche);
      await tab(B,"tabSuivi");await B.waitForTimeout(300);assert.ok(!(await B.innerText("#viewSuivi")).includes("Rivale Martin"));
      assert.deepEqual(B.errs,[])});

    await t.test("collègue : feuille de route avec ses nageurs seulement ; ses notes ne remontent pas chez moi",async()=>{
      await tab(B,"tabComp");const comp=await B.innerText("#viewComp"),a0=F.athletes[F.admin[0]],c0=F.athletes[F.club[0]];
      assert.ok(comp.includes(`${c0.first} ${c0.last}`)||comp.includes(c0.last));assert.ok(!comp.includes(`${a0.first} ${a0.last}`));
      assert.ok(comp.includes("Coupe Vaudoise · Team Manager"),"MPP importée : compétition + Team Manager");
      assert.ok(!comp.includes("Retirer la feuille de route"),"bouton retiré");
      /* Feuille où seuls mes nageurs à moi (admin) sont engagés : absente chez elle (v41). */
      await B.evaluate(()=>S.db.collection("meets").doc("zz-admin-seul").set({info:{key:"zz-admin-seul",name:"Meeting admin seul",city:"Sion",course:"SCM",start:isoToday(),end:isoToday()},sessions:[],events:[{id:"1",n:1,d:50,s:"FREE",rc:1,relay:false,r:"TIM",g:"X",date:isoToday(),sess:1,time:"",c:"SCM"}],entries:[{a:S.athletes&&Object.keys(S.athletes).find(k=>!myKeys().has(k)),ev:"1"}]}));
      await B.waitForTimeout(300);assert.ok(!(await B.evaluate(()=>shownMeets().map(m=>m.id))).includes("zz-admin-seul"));
      assert.ok(!(await B.innerText("#viewComp")).includes("Meeting admin seul"));
      await B.evaluate(()=>S.db.collection("meets").doc("zz-admin-seul").delete());await shot(B,"3-collegue-competition");
      const nid=`${F.club[0]}__${F.today}__50-FREE`;
      await B.fill(`textarea[id="nt-${nid}"]`,"Note de Cylia");await B.click("header h1");await B.waitForTimeout(1500);await synced(B);
      assert.ok(rows("notes").some(r=>r.id==="cylia__"+nid));
      await A.evaluate(()=>Store.syncNow());await A.waitForTimeout(1200);await synced(A);
      assert.ok(!(await local(A,"notes")).includes(nid));assert.equal(await A.evaluate(id=>!!C.notes[id],nid),false);
      assert.ok(!(await local(B,"notes")).some(id=>Object.keys(F.data.notes).includes(id)))});

    await t.test("réglages des notes : Cylia ne garde que Départ, Coulées, Virages, Nage ; rien ne change chez moi",async()=>{
      await tab(B,"tabComp");await B.click("#cPrefs");await B.waitForSelector("#prefsPanel:not([hidden])");
      const keep=["dep","coul","vir","nage"];
      for(const k of await B.evaluate(()=>[...document.querySelectorAll("#prefsPanel [data-pref]")].map(i=>i.dataset.pref)))
        if(!keep.includes(k))await B.uncheck(`#prefsPanel [data-pref="${k}"]`);
      await B.click("#prefsClose");await synced(B);
      const doc=JSON.parse(rows("follow").find(r=>r.id==="cylia__prefs").json);
      assert.deepEqual(doc.hide.sort(),["all","deb","end","fin","m1","m2","resp","s_back","s_breast","s_fly","s_free","split","sv","tech","text"]);
      const card=async(page,a)=>page.evaluate(a=>{const box=[...document.querySelectorAll("#viewComp .nbox")].find(b=>b.dataset.nid.startsWith(a+"__"));const c=box.closest(".ccard");
        return{tags:[...box.querySelectorAll(".tag")].map(t=>t.dataset.tag),text:!!box.querySelector(".ntxt"),resp:!!box.querySelector(".respc"),sv:!!box.querySelector(".svin"),
          split:[...c.querySelectorAll("details.spl")].filter(d=>getComputedStyle(d).display!=="none"&&/passage/i.test(d.textContent)).length}},a);
      const cb=await card(B,F.club[0]);await shot(B,"4-collegue-notes-reduites");
      assert.deepEqual(cb,{tags:["dep","coul","vir","nage"],text:false,resp:false,sv:false,split:0});
      /* La note écrite plus tôt n'est pas perdue : elle reste dans le Sheet et réapparaît si elle réaffiche le commentaire. */
      assert.equal(JSON.parse(rows("notes").find(r=>r.id===`cylia__${F.club[0]}__${F.today}__50-FREE`).json).text,"Note de Cylia");
      const tg=`#viewComp .nbox[data-nid="${F.club[0]}__${F.today}__50-FREE"] .tag[data-tag="coul"]`;await B.click(tg);await B.waitForTimeout(1500);await synced(B);
      assert.deepEqual(JSON.parse(rows("notes").find(r=>r.id===`cylia__${F.club[0]}__${F.today}__50-FREE`).json).tags,{coul:1});
      await A.evaluate(()=>Store.syncNow());await A.waitForTimeout(1000);await tab(A,"tabComp");
      const ca=await card(A,F.admin[0]);
      assert.deepEqual(ca,{tags:["dep","coul","vir","nage","fin"],text:true,resp:true,sv:true,split:ca.split});
      assert.equal(await A.evaluate(()=>S.prefs),null);assert.deepEqual([A.errs,B.errs],[[],[]])});

    await t.test("collègue : onglet Tests inaccessible même via l'état enregistré ; une écriture tests ne bloque pas la file",async()=>{
      await B.evaluate(()=>sessionStorage.setItem("ct-view","tests"));await B.reload();await B.waitForFunction(()=>document.querySelectorAll("#side .sw").length===46,null,{timeout:20000});
      assert.equal(await B.evaluate(()=>S.view),"ath");assert.equal(await B.isVisible("#viewTests"),false);assert.equal(await B.isVisible("#minePanel"),false);
      const n0=rows("tests").length;
      await B.evaluate(()=>{S.db.collection("tests").doc("x").set({});S.db.collection("meetx").doc("essai").set({dns:{},fin:{},t:{}})});await B.waitForTimeout(800);await synced(B);
      assert.equal(rows("tests").length,n0);assert.ok(rows("meetx").some(r=>r.id==="essai"));assert.deepEqual(B.errs,[])});

    await t.test("lien d'un autre entraîneur ouvert sur l'appareil admin : refusé si on répond non, l'appareil reste admin",async()=>{
      const msgs=[];A.removeAllListeners("dialog");A.on("dialog",d=>{msgs.push(d.message());d.type()==="confirm"?d.dismiss():d.accept()});
      await A.goto("about:blank");await A.goto(cfgLink(BASE,K.coach));await A.waitForFunction(()=>document.querySelectorAll("#side .sw").length===28,null,{timeout:20000});await A.waitForTimeout(500);
      assert.ok(msgs.some(x=>x.includes("déjà connecté")&&x.includes("gj")));
      assert.deepEqual(await A.evaluate(()=>[Store.profile().role,Store.config().k,location.hash]),["admin",K.admin,""]);
      A.removeAllListeners("dialog");A.on("dialog",d=>d.accept())});

    await t.test("compétition commune créée depuis le direct sur les deux appareils : aucun engagé ne disparaît",async()=>{
      const a=F.athletes[F.admin[5]],c=F.athletes[F.club[5]],T=F.today;
      net.live=p=>p==="/index.php?Cmd=Meets"?{meetgroups:[{code:"SUI",name:"Suisse",meets:[{id:999,name:"Meeting de Renens",city:"Renens",startdate:T,enddate:T,status:1}]}]}
        :p==="/meets/999/main.json"?{id:999,name:"Meeting de Renens",city:"Renens",startdate:T,enddate:T,course:"2",status:1}
        :p==="/meets/999/events.json"?{"7":{id:7,number:"7",distance:"50",stroke:"1",gender:"3",date:T,time:"10:00",round:"2"}}
        :p==="/meets/999/agegroups.json"?{}
        :p==="/meets/999/athletes.json"?[{id:11,lastname:a.last,firstname:a.first,clubid:5},{id:12,lastname:c.last,firstname:c.first,clubid:5}]
        :/^\/meets\/999\/athletes\/1[12]\.json$/.test(p)?{entries:[{eventid:"7",entrytime:"30.00",entrycourse:"1"}],results:[]}:null;
      const key=T+"-renens",ent=()=>{const r=rows("meets").find(x=>x.id===key);return r?JSON.parse(r.json).entries.map(e=>e.a).sort():[]};
      await A.evaluate(()=>LIVE.autoScan(true));await A.waitForTimeout(500);await synced(A);assert.deepEqual(ent(),[F.admin[5]]);
      await B.evaluate(()=>Store.syncNow());await B.waitForTimeout(800);await synced(B);
      await B.evaluate(()=>LIVE.autoScan(true));await B.waitForTimeout(500);await synced(B);assert.deepEqual(ent(),[F.admin[5],F.club[5]].sort());
      await A.evaluate(()=>Store.syncNow());await A.waitForTimeout(800);await synced(A);
      await A.evaluate(()=>LIVE.autoScan(true));await A.waitForTimeout(500);await synced(A);assert.deepEqual(ent(),[F.admin[5],F.club[5]].sort());
      net.live=null});

    await t.test("collègue : pastille de synchro sans panneau ; ni choix manuel de compétition, ni mot « Passages vidéo » chez personne",async()=>{
      await B.waitForFunction(()=>Store.status().state==="ok");
      assert.deepEqual(await B.evaluate(()=>{const b=document.getElementById("syncBtn");return[b.textContent,b.getAttribute("aria-label"),b.querySelector("i").style.background]}),["","Synchronisé","var(--good)"]);
      await B.click("#syncBtn");assert.equal(await B.isVisible("#syncPanel"),false);await shot(B,"5-collegue-pastille");
      await A.click("#syncBtn");assert.equal(await A.isVisible("#syncPanel"),true);await A.click("#syncClose");
      for(const P of[A,B]){await tab(P,"tabComp");const txt=await P.innerText("#viewComp");
        assert.ok(!/Passages vidéo|\+ Compétition|Créer depuis les résultats/.test(txt));assert.equal(await P.locator("[data-live-act=picker]").count(),0)}
      assert.ok(await A.locator("#viewComp .svin").count()>0,"cases des passages vidéo gardées chez l'admin")});

    await t.test("rafale d'écritures (résultats du direct de 30 nageurs) : un seul redessin, aucune écriture perdue",async()=>{
      const r=await A.evaluate(async()=>{let n=0;const off=S.db.collection("swims").onSnapshot(()=>n++);await new Promise(r=>setTimeout(r,50));n=0;
        await Promise.all(Array.from({length:30},(_,i)=>S.db.collection("swims").doc("rafale-"+i+"__m").set({athlete:"rafale-"+i,meet:{key:"m"},results:[]})));
        await new Promise(r=>setTimeout(r,50));off();return n});
      assert.equal(r,1);await synced(A);assert.equal(rows("swims").filter(x=>x.id.startsWith("rafale-")).length,30);assert.deepEqual(A.errs,[])});

    await t.test("Compétition : catégorie à côté du nom, temps de réaction (course et relais), nom → Par nageur, étoile → favoris du Suivi",async()=>{
      const T=F.today,mKey=T+"-lausanne",A0=F.athletes[F.admin[0]],A1=F.athletes[F.admin[1]],A2=F.athletes[F.admin[2]],A3=F.athletes[F.admin[3]];
      const ath=(id,a,yob)=>({id,lastname:a.last,firstname:a.first,clubid:"5",yob});
      net.live=p=>p==="/meets/777/main.json"?{id:777,name:"Championnats vaudois",city:"Lausanne",startdate:T,enddate:F.tomorrow,course:"2",status:3,lastupdate:"a"}
        :p==="/meets/777/events.json"?{"1":{id:"1",number:"1",distance:"50",stroke:"1",gender:"3",date:T,time:"09:00",round:"1",agegroups:["201","202"]},
            "103":{id:"103",number:"3",distance:"4x50",stroke:"1",gender:"3",isrelay:true,date:T,time:"10:00",round:"1"}}
        :p==="/meets/777/agegroups.json"?{"201":{id:"201",min:"15",max:"15",agemin:15,agemax:15},"202":{id:"202",min:"16",max:"-1",agemin:16,agemax:-1}}
        :p==="/meets/777/athletes.json"?[ath("11",A0,2011),ath("12",A1,2010),ath("13",A2,2011),ath("14",A3,2012)]
        :p==="/meets/777/athletes/11.json"?{age:15,results:[{eventid:"1",agegroupid:"201",swimtime:"29.50",place:1,reactiontime:"+0,68",heatinfo:{code:"1"},lane:3}]}
        :p==="/meets/777/athletes/12.json"?{age:16,entries:[{eventid:"1",heatinfo:{code:"1"},lane:4}]}
        :p==="/meets/777/results/103.json"?{status:3,agegroups:[{id:"301",results:[{id:"r1",clubid:"5",teamnumber:"1",swimtime:"1:50.00",place:1,reactiontime:"+0,71",
            athletes:[ath("11",A0),ath("12",A1),ath("13",A2),ath("14",A3)].map((x,i)=>({position:i+1,id:x.id,fullname:x.firstname+" "+x.lastname,swimtime:"27.50",...(i?{reactiontime:"+0,3"+i}:{})}))}]}]}
        :/^\/meets\/777\/athletes\/1[34]\.json$/.test(p)?{age:15}:null;
      await A.evaluate(k=>{localStorage.setItem("cl-links",JSON.stringify({[k]:"777"}));sessionStorage.setItem("ct-view","comp")},mKey);
      await A.reload();await A.waitForFunction(()=>document.querySelectorAll("#viewComp .ccard").length>0,null,{timeout:20000});
      await A.evaluate(()=>{C.mode="day";renderComp()});
      await A.waitForFunction(()=>/réac\. 0\.32/.test(document.getElementById("viewComp").innerText),null,{timeout:20000});await shot(A,"6-competition-categorie-reaction");
      const card=k=>A.evaluate(k=>{const c=document.querySelector(`#viewComp .ccard[data-a="${k}"]`);return c?{cat:(c.querySelector("h4 .cat")||{}).textContent||"",txt:c.innerText}:null},k);
      const c0=await card(F.admin[0]),c1=await card(F.admin[1]),c16=await card(F.admin[16]);
      assert.equal(c0.cat,"15 ans");assert.match(c0.txt,/Réaction\s+0\.68/i);
      assert.equal(c1.cat,"16 ans et +","catégorie déduite de l'âge avant la course");
      assert.equal(c16.cat,F.athletes[F.admin[16]].birth.slice(0,4),"sans direct : année de naissance");
      const comp=await A.innerText("#viewComp");for(const r of["0.71","0.31","0.32","0.33"])assert.ok(comp.includes("réac. "+r),"réaction relais "+r);
      /* Nom du nageur → vue Par nageur sur lui. */
      await A.click(`#viewComp .ccard[data-a="${F.admin[1]}"] h4 [data-goath]`);
      assert.deepEqual(await A.evaluate(()=>[C.mode,C.ath,document.getElementById("cAth").value]),["ath",F.admin[1],F.admin[1]]);
      /* Étoile → Suivi, favoris. */
      assert.equal(await A.isVisible("#favFab"),true);await A.click("#favFab");
      assert.deepEqual(await A.evaluate(()=>[S.view,localStorage.getItem("sv-mode"),document.getElementById("favFab").hidden]),["suivi",'"fav"',true]);
      await tab(A,"tabComp");assert.equal(await A.isVisible("#favFab"),true);await A.evaluate(()=>{C.mode="day";saveC()});
      net.live=null;assert.deepEqual(A.errs,[])});

    await t.test("Suivi « Mon club » : médaille swimrankings en chiffre (1 = Or, 2 = Argent), catégorie à côté du nom ; « Tous » sans les pauses du programme",async()=>{
      const T=F.today,A0=F.athletes[F.admin[0]],A1=F.athletes[F.admin[1]],A2=F.athletes[F.admin[2]];
      const ath=(id,a,yob)=>({id,lastname:a.last,firstname:a.first,clubid:"5",yob});
      const row=(aid,place,medal,t,ag="201")=>({athleteid:aid,clubid:"5",agegroupid:ag,swimtime:t,place,...(medal?{medal}:{}),heatinfo:{code:"1"},lane:place});
      net.live=p=>p==="/index.php?Cmd=Meets"?{meetgroups:[{code:"SUI",name:"Suisse",meets:[{id:778,name:"Championnats vaudois",city:"Lausanne",startdate:T,enddate:T,status:1}]}]}
        :p==="/meets/778/main.json"?{id:"778",name:"Championnats vaudois",city:"Lausanne",startdate:T,enddate:T,course:"2",status:3,lastupdate:"a"}
        :p==="/meets/778/events.json"?{"1":{id:"1",number:1,distance:"50m",stroke:"2",gender:"2",date:T,time:"09:00",round:"1",agegroups:["201","202"]},
            "9":{id:"9",number:0,gender:"0",date:T,time:"12:00",round:"11",agegroups:[],isrelay:false,stylename:""}}
        :p==="/meets/778/agegroups.json"?{"201":{id:"201",min:"15",max:"15",agemin:15,agemax:15,key:"a1"},"202":{id:"202",min:"16",max:"-1",agemin:16,agemax:-1,key:"a3"}}
        :p==="/meets/778/clubs.json"?[{id:"5",name:"Lausanne Aquatique",shortname:"Lausanne",code:"LA",nation:"SUI"}]
        :p==="/meets/778/athletes.json"?[ath("21",A0,2011),ath("22",A1,2011),ath("23",A2,2011)]
        :p==="/meets/778/athletes/21.json"?{age:15,results:[{eventid:"1",...row("21",1,1,"31.00")}]}
        :p==="/meets/778/athletes/22.json"?{age:16,results:[{eventid:"1",...row("22",2,2,"30.50","202")}]}
        :p==="/meets/778/athletes/23.json"?{age:15,results:[{eventid:"1",...row("23",4,0,"34.00")}]}
        :p==="/meets/778/results/1.json"?{id:"1",status:5,agegroups:[{id:"201",results:[row("21",1,1,"31.00"),row("23",4,0,"34.00")]},{id:"202",results:[{...row("99",1,1,"30.00","202"),clubid:"6",nametext:"Zoé Rapide",clubname:"Autre club"},row("22",2,2,"30.50","202")]}]}
        :p==="/meets/778/clubs/5.json"?{id:"5",results:[row("21",1,1,"31.00"),row("22",2,2,"30.50","202"),row("23",4,0,"34.00")].map(r=>({...r,eventid:"1"}))}
        :null;
      await A.evaluate(()=>{localStorage.setItem("sv-meet",'"778"');localStorage.setItem("sv-mode",'"club"');localStorage.removeItem("sv-found")});
      await A.reload();await tab(A,"tabSuivi");
      await A.waitForFunction(()=>document.querySelectorAll("#viewSuivi .svrow .svname").length>=3,null,{timeout:20000});await shot(A,"7-suivi-club-medailles");
      const rows=await A.evaluate(()=>[...document.querySelectorAll("#viewSuivi .svrow")].filter(r=>r.querySelector(".svname")).map(r=>({n:r.querySelector(".svname").textContent,cat:(r.querySelector(".cat")||{}).textContent||"",txt:r.innerText})));
      const by=a=>rows.find(r=>r.n.includes(a.last));
      assert.match(by(A0).txt,/\bOr\b/i);assert.doesNotMatch(by(A0).txt,/Bronze|Argent/i);
      assert.match(by(A1).txt,/Argent/i);assert.doesNotMatch(by(A1).txt,/Bronze/i);
      assert.doesNotMatch(by(A2).txt,/\b(Or|Argent|Bronze)\b/i,"4e : pas de médaille");
      assert.deepEqual([by(A0).cat,by(A1).cat,by(A2).cat],["15 ans","16 ans et +","15 ans"]);
      /* Hors classement : mes nageurs au temps nagé (Noah 30.50 en 16 ans et +, avant Léa 31.00 pourtant 1re des 15 ans). */
      assert.deepEqual(rows.map(r=>r.n),[A1,A0,A2].map(a=>a.first+" "+a.last));
      /* Classement : remplace la liste (pas de liste en dessous), montre aussi les nageurs des autres clubs, catégorie par catégorie. */
      const ev1='#viewSuivi section.svev:has([data-svrank$="|1"])';
      await A.click(ev1+' [data-svrank]');await A.waitForFunction(s=>document.querySelector(s+" .svrk"),ev1,{timeout:20000});
      const sec=await A.evaluate(s=>{const e=document.querySelector(s);return{rows:e.querySelectorAll(".svrow").length,txt:e.innerText}},ev1);
      assert.equal(sec.rows,0,"plus de lignes « Mon club » sous le classement");assert.match(sec.txt,/Zoé Rapide/);
      await A.click(ev1+' [data-svrank]');
      await A.click('#viewSuivi [data-svmode="all"]');
      await A.waitForFunction(()=>document.querySelectorAll("#viewSuivi .svev").length>0,null,{timeout:20000});
      await shot(A,"8-suivi-classement-categorie");
      /* Classement : catégorie par catégorie, chacune ouverte par une bannière qui la nomme ; place et médaille dans la catégorie. */
      const rk=await A.evaluate(()=>[...document.querySelectorAll("#viewSuivi .svrk tbody tr")].map(tr=>tr.innerText.replace(/\s+/g," ").trim()));
      assert.equal(rk.length,6,rk.join("\n"));
      assert.equal(rk[0],"15 ans");assert.match(rk[1],/^1 .*\bOr\b.*31\.00/i);assert.match(rk[2],/^4 .*34\.00/i);assert.doesNotMatch(rk[2],/\b(Or|Argent|Bronze)\b/i);
      assert.equal(rk[3],"16 ans et +");assert.match(rk[4],/^1 .*Zoé Rapide.*\bOr\b.*30\.00/i);assert.match(rk[5],/^2 .*Argent.*30\.50/i);
      const all=await A.innerText("#viewSuivi");assert.ok(!/NaN/.test(all),all);assert.equal(await A.evaluate(()=>document.querySelectorAll("#viewSuivi .svev").length),1,"la pause n'est pas une épreuve");
      await A.click('#viewSuivi [data-svmode="club"]');
      net.live=null;assert.deepEqual(A.errs,[])});
    await t.test("Suivi France (liveffn, via le relais Apps Script) : mes nageurs engagés, résultats séries et finale par âge, médaille, à venir, classement",async()=>{
      const T=F.today,A0=F.athletes[F.admin[0]],A1=F.athletes[F.admin[1]],U=a=>a.last.toUpperCase()+" "+a.first,dd=T.split("-").reverse().join("/");
      const MO=["","Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"],[y,mo,d]=T.split("-"),jour=`Lundi ${+d} ${MO[+mo]} ${y}`;
      const sp=(a,b)=>`<a href="#" class="tooltip">${b}<b id="splitAutre"><table class="split"><tr> <td class="distance">50 m : </td> <td class="split">${a}</td></tr><tr> <td class="distance">100 m : </td> <td class="split">${b.replace(/^00:/,"")}</td></tr></table></b></a>`;
      const row=(pl,iuf,n,club,cid,t,q="")=>`<tr class="survol"> <td class="place">${pl}</td> <td><a href="x?iuf=${iuf}">${n}</a></td> <td>2011</td> <td>SUI</td> <td> <a href="x?structure=${cid}">${club}</a> </td> <td class="temps">${t}</td> <td class="reaction"></td> <td class="tempsRelayeur"></td> <td class="points">900 pts</td> <td class="qualification">${q}</td> <td class="rem"></td> </tr>`;
      const pages={"liste_live.php":`<div class="containeur_niveauR"> <div class="dateR"> ${dd} - 40 engagements </div> <div class="information_box"> <div class="competition_nomR"> <a href="https://www.liveffn.com/cgi-bin/index.php?competition=95999">Meeting d'Annemasse</a> </div> <div class="bassinR"> <a href="#">Bassin de 25m</a> </div> <div class="competition_lieuR"> <a href="#">ANNEMASSE</a> </div> </div> </div>`
          +`<div class="containeur_niveauD"> <div class="dateD"> ${dd} - 300 engagements </div> <div class="information_box"> <div class="competition_nomD"> <a href="https://www.liveffn.com/cgi-bin/index.php?competition=95998">Meeting de Marseille</a> </div> <div class="bassinD"> <a href="#">Bassin de 50m</a> </div> <div class="competition_lieuD"> <a href="#">MARSEILLE</a> </div> </div> </div>`,
        "liste_live.php?page=recemment_termine":"",
        "resultats.php?competition=95999&langue=fra":`<div class="titre"> Meeting d'Annemasse - 25 m </div><li>R&eacute;union N&deg; 1 : ${jour}</li>
          <li><a href="x?competition=95999&langue=fra&go=epreuve&epreuve=82"> <span class="time">09h37</span> - 100 Papillon Messieurs Séries </a></li>
          <li><a href="x?competition=95999&langue=fra&go=epreuve&epreuve=82"> <span class="time">17h11</span> - 100 Papillon Messieurs Finale A 14 ans </a></li>`,
        "programme.php?competition=95999&langue=fra":`<legend> R&eacute;union N&deg; 1 : ${jour} </legend><ul><li class="style1"> 200 4 Nages Messieurs Séries </li></ul>`,
        "liste_entree.php?competition=95999&langue=fra&go=detail&action=participant":[[A0,"101"],[A1,"102"]].map(([a,i])=>`<li class="survol"> <div class="nageur"><a href="x?iuf=${i}">${U(a)}</a></div> <div class="naissance">2011</div> <div class="nationalite">SUI</div> <div class="structure"><a href="x?structure=9001">LAUSANNE AQUATIQUE</a></div> </li>`).join("")
          +`<li class="survol"> <div class="nageur"><a href="x?iuf=103">DUPONT Léo</a></div> <div class="naissance">2011</div> <div class="nationalite">FRA</div> <div class="structure"><a href="x?structure=192">CN MARSEILLE</a></div> </li>`,
        "resultats.php?competition=95999&langue=fra&go=epreuve&epreuve=82":`<table><tr><td colspan="11" class="epreuve"> 100 Papillon Messieurs - Finale A 14 ans : 14 ans <span> (${jour} - 17h11)</span></td></tr>${row("1.","103","DUPONT Léo","CN MARSEILLE","192",sp("26.01","00:55.40"))}${row("2.","101",U(A0),"LAUSANNE AQUATIQUE","9001",sp("26.50","00:56.10"))}</table>
          <table><tr><td colspan="11" class="epreuve"> 100 Papillon Messieurs - Séries <span> (${jour} - 09h37)</span></td></tr>${row("1.","101",U(A0),"LAUSANNE AQUATIQUE","9001",sp("26.20","00:55.90"),"QFA")}${row("2.","103","DUPONT Léo","CN MARSEILLE","192",sp("26.30","00:56.00"),"QFA")}</table>`,
        "resultats.php?competition=95999&langue=fra&go=detail&action=participant&iuf=101":`<table><tr class="survol"><td> 2e </td><td><a href="x?go=epreuve&epreuve=82">100 Papillon Messieurs Finale A</a></td></tr><tr class="survol"><td> 1er </td><td><a href="x?go=epreuve&epreuve=82">100 Papillon Messieurs Séries</a></td></tr></table>`,
        "liste_entree.php?competition=95999&langue=fra&go=detail&action=participant&iuf=101":`<table><tr class="survol"><td>100 Papillon Messieurs </td></tr></table>`,
        "resultats.php?competition=95999&langue=fra&go=detail&action=participant&iuf=102":"",
        "liste_entree.php?competition=95999&langue=fra&go=detail&action=participant&iuf=102":`<table><tr class="survol"><td>200 4 Nages Messieurs </td></tr></table>`};
      const asked=[];net.ffn=p=>(asked.push(p),pages[p]??null);net.live=p=>p==="/index.php?Cmd=Meets"?{meetgroups:[{code:"SUI",name:"Suisse",meets:[]}]}:null;
      await A.evaluate(()=>{localStorage.setItem("sv-nat",'"FRA"');localStorage.setItem("sv-meet",'"ffn:95999"');localStorage.setItem("sv-mode",'"club"');localStorage.removeItem("sv-found")});
      await A.reload();await tab(A,"tabSuivi");
      await A.waitForFunction(()=>document.querySelectorAll("#viewSuivi .svrow .svname").length>=3,null,{timeout:20000});await shot(A,"9-suivi-france");
      const v=await A.innerText("#viewSuivi");
      assert.match(v,/Meeting d'Annemasse/);assert.match(v,/55\.90/);assert.match(v,/56\.10/);assert.match(v,/\bArgent\b/i);assert.match(v,/14 ans/);assert.match(v,/à venir/);
      assert.ok(!/DUPONT/.test(v),"« Mon club » : seulement mes nageurs");
      /* v57 : la recherche de mes nageurs ne parcourt pas les compétitions liveffn (une centaine par semaine : le relais saturait et l'appli ne répondait plus). */
      assert.ok(!asked.some(p=>/competition=95998/.test(p)),"autre compétition française lue : "+asked.filter(p=>/95998/.test(p)));
      assert.equal(await A.getAttribute('#viewSuivi a[href*="liveffn.com"]',"href"),"https://www.liveffn.com/cgi-bin/index.php?competition=95999");
      /* Classement des séries : tous les nageurs, dont celui d'un autre club. */
      const ev='#viewSuivi section.svev:has([data-svrank$="|82-series"])';
      await A.click(ev+' [data-svrank]');await A.waitForFunction(s=>/DUPONT/.test(document.querySelector(s).innerText),ev,{timeout:20000});
      await A.click(ev+' [data-svrank]');
      await A.evaluate(()=>{localStorage.setItem("sv-nat",'"SUI"');localStorage.removeItem("sv-meet")});
      net.ffn=null;net.live=null;assert.deepEqual(A.errs,[])});
    await t.test("saisies de compétition (meetx, document commun) faites en même temps sur les deux appareils : aucune n'efface l'autre",async()=>{
      const k="meetx-commun",doc=()=>{const r=rows("meetx").find(x=>x.id===k);return r?JSON.parse(r.json):null};
      await A.evaluate(k=>writeX(k,x=>{x.t["a-100"]=3012}),k);await A.waitForTimeout(800);await synced(A);
      /* B n'a pas relu : sa copie ne connaît pas le temps de A. */
      assert.equal(await B.evaluate(k=>!!C.x[k],k),false);
      await B.evaluate(k=>writeX(k,x=>{x.dns["b-50"]=1}),k);await B.waitForTimeout(800);await synced(B);
      assert.deepEqual(doc(),{t:{"a-100":3012},dns:{"b-50":1}});
      await A.evaluate(k=>writeX(k,x=>{delete x.t["a-100"]}),k);await A.waitForTimeout(800);await synced(A);
      await A.evaluate(()=>Store.syncNow());await A.waitForTimeout(800);
      assert.deepEqual(await A.evaluate(k=>C.x[k],k),{dns:{"b-50":1},fin:{},t:{}});
      assert.deepEqual([A.errs,B.errs],[[],[]])});

    await t.test("changement de compte avec une note en attente : envoyée avec l'ancienne clé, jamais rangée chez l'autre",async()=>{
      net.gasDown=true;await A.evaluate(()=>S.db.collection("notes").doc("note-en-attente").set({a:"x",text:"pas encore envoyée"}));await A.waitForTimeout(600);
      assert.equal(await A.evaluate(()=>Store.status().pending),1);net.gasDown=false;
      /* Une synchro demandée pendant le changement (minuterie, retour sur l'appli) ne doit rien envoyer avec la nouvelle clé. */
      await A.evaluate(([u,k])=>{const p=Store.configure(u,k);Store.syncNow();return p},[URL_GAS,K.coach]);await A.waitForTimeout(500);
      assert.ok(rows("notes").some(r=>r.id==="gj__note-en-attente"),"note envoyée chez l'admin");
      assert.ok(!rows("notes").some(r=>r.id==="cylia__note-en-attente"),"note rangée chez la collègue");
      assert.deepEqual(await A.evaluate(()=>[Store.profile().coach,Store.status().pending]),["cylia",0]);
      assert.ok(!(await local(A,"notes")).includes("note-en-attente"));assert.deepEqual(A.errs,[])});
  }finally{await browser.close();server.close();fs.rmSync(v39dir,{recursive:true,force:true})}
});
