/* backend/Code.gs (v40, plusieurs entraîneurs), exécuté dans Node avec une feuille simulée (tests/fake-gas.js). */
"use strict";
const test=require("node:test"),assert=require("node:assert");
const fakeGas=require("./fake-gas.js");
const K={admin:"cle-admin",coach:"cle-coach"};
const pull=(g,k,since)=>g.get({k,a:"pull",since:String(since||0)}).docs;
const ids=(docs,c)=>docs.filter(d=>d.c===c&&!d.del).map(d=>d.id).sort();
function v39Sheet(){const g=fakeGas(K),t=Date.now()-86400000;
  g.seed("athletes","a-elite",{first:"A",last:"Elite",group:"Elite",mine:true},t);
  g.seed("athletes","b-espoir",{first:"B",last:"Espoir",group:"Espoir"},t);
  g.seed("athletes","c-autre",{first:"C",last:"Autre",group:"Autres",mine:true},t);
  g.seed("athletes","d-elite-pas-moi",{first:"D",last:"X",group:"Elite",mine:false},t);
  g.seed("athletes","e-futura",{first:"E",last:"Futura",group:"Futura",mine:false,source:"engagements"},t);
  g.seed("notes","a-elite__2026-11-01__100-FREE",{a:"a-elite",text:"bon départ"},t);
  g.seed("follow","favs",{list:{"123":{n:"Rival"}}},t);
  g.seed("tests","2026-11-01__s25",{date:"2026-11-01",type:"s25",entries:{}},t);
  g.seed("meets","2026-12-05-lausanne",{info:{key:"2026-12-05-lausanne"}},t);
  return g}

test("ping : clé inconnue refusée, profil renvoyé pour chaque clé",()=>{const g=fakeGas(K);
  assert.deepStrictEqual(g.get({k:"faux",a:"ping"}),{ok:false,error:"cle"});
  assert.deepStrictEqual(g.post({k:"",ops:[]}),{ok:false,error:"cle"});
  assert.strictEqual(g.get({k:"toString",a:"ping"}).ok,false);
  const a=g.get({k:K.admin,a:"ping"}),c=g.get({k:K.coach,a:"ping"});
  assert.deepStrictEqual([a.coach,a.role,c.coach,c.role],["gj","admin","cylia","coach"])});

test("migrate_ : préfixe notes et follow, crée follow/gj__mine, ne touche pas au reste",()=>{const g=v39Sheet();
  const before=g.rows().filter(r=>!["notes","follow"].includes(r.c));
  const r=g.migrate();
  assert.deepStrictEqual(r.mine,{groupes:["Regio Élite","Regio Espoir"],plus:["c-autre"],moins:["d-elite-pas-moi"]});
  const ids2=g.rows().map(x=>x.c+"/"+x.id).sort();
  assert.ok(ids2.includes("notes/gj__a-elite__2026-11-01__100-FREE"));
  assert.ok(ids2.includes("follow/gj__favs")&&ids2.includes("follow/gj__mine"));
  assert.ok(!ids2.includes("notes/a-elite__2026-11-01__100-FREE")&&!ids2.includes("follow/favs"));
  assert.deepStrictEqual(g.rows().filter(r=>!["notes","follow"].includes(r.c)),before,"autres collections inchangées (maj compris)");
  const t0=Date.now()-1000;
  assert.ok(g.rows().filter(r=>r.c==="notes").every(r=>+r.maj>=t0),"maj à maintenant sur les lignes renommées")});

test("migrate_ lancée deux fois : même résultat",()=>{const g=v39Sheet();g.migrate();const once=JSON.stringify(g.rows());
  const r2=g.migrate();assert.deepStrictEqual([r2.renamed,r2.merged,r2.mine],[0,0,"déjà présent"]);
  assert.strictEqual(JSON.stringify(g.rows()),once)});

test("migrate_ : une note déjà réécrite sous l'id préfixé (avant la migration) ne crée pas de doublon",()=>{const g=v39Sheet();
  g.post({k:K.admin,ops:[{op:"set",c:"notes",id:"a-elite__2026-11-01__100-FREE",data:{a:"a-elite",text:"plus récent"}}]});
  const r=g.migrate();assert.strictEqual(r.merged,1);
  const n=g.rows().filter(x=>x.c==="notes");assert.strictEqual(n.length,1);assert.strictEqual(JSON.parse(n[0].json).text,"plus récent")});

test("pull : l'admin reçoit ses notes et favoris sans préfixe ; la collègue ni ses notes, ni ses favoris, ni les tests",()=>{const g=v39Sheet();g.migrate();
  const A=pull(g,K.admin),C=pull(g,K.coach);
  assert.deepStrictEqual(ids(A,"notes"),["a-elite__2026-11-01__100-FREE"]);
  assert.deepStrictEqual(ids(A,"follow"),["favs","mine"]);assert.deepStrictEqual(ids(A,"tests"),["2026-11-01__s25"]);
  assert.deepStrictEqual([ids(C,"notes"),ids(C,"follow"),ids(C,"tests")],[[],[],[]]);
  assert.deepStrictEqual(ids(C,"athletes"),ids(A,"athletes"));assert.deepStrictEqual(ids(C,"meets"),ids(A,"meets"));
  assert.ok(A.concat(C).every(d=>!/^(gj|cylia)__/.test(d.id)),"aucun id préfixé envoyé")});

test("écritures privées : chacun son document, même id côté appli",()=>{const g=v39Sheet();g.migrate();
  const id="e-futura__2026-12-05__50-FREE";
  g.post({k:K.coach,ops:[{op:"set",c:"notes",id,data:{text:"note de Cylia"}},{op:"set",c:"follow",id:"mine",data:{groupes:["Futura","Kids 10"],plus:[],moins:[]}}]});
  g.post({k:K.admin,ops:[{op:"set",c:"notes",id,data:{text:"note de G"}}]});
  const A=pull(g,K.admin),C=pull(g,K.coach),get=(d,c,i)=>d.find(x=>x.c===c&&x.id===i).data;
  assert.strictEqual(get(A,"notes",id).text,"note de G");assert.strictEqual(get(C,"notes",id).text,"note de Cylia");
  assert.deepStrictEqual(get(A,"follow","mine").groupes,["Regio Élite","Regio Espoir"]);assert.deepStrictEqual(get(C,"follow","mine").groupes,["Futura","Kids 10"]);
  g.post({k:K.coach,ops:[{op:"update",c:"notes",id,data:{tags:{dep:1}}},{op:"delete",c:"follow",id:"mine"}]});
  assert.deepStrictEqual(get(pull(g,K.coach),"notes",id),{text:"note de Cylia",tags:{dep:1}});
  assert.strictEqual(get(pull(g,K.admin),"notes",id).text,"note de G");
  assert.ok(pull(g,K.coach).find(d=>d.c==="follow"&&d.id==="mine").del);
  assert.ok(!pull(g,K.admin).find(d=>d.c==="follow"&&d.id==="mine").del)});

test("tests : écriture d'un entraîneur ignorée sans bloquer le reste du lot",()=>{const g=v39Sheet();
  const r=g.post({k:K.coach,ops:[{op:"set",c:"tests",id:"x",data:{}},{op:"delete",c:"tests",id:"2026-11-01__s25"},{op:"set",c:"meetx",id:"m",data:{dns:{}}}]});
  assert.deepStrictEqual([r.ok,r.n,r.refused],[true,1,2]);
  assert.deepStrictEqual(ids(pull(g,K.admin),"tests"),["2026-11-01__s25"]);assert.deepStrictEqual(ids(pull(g,K.admin),"meetx"),["m"])});

test("appli v39 (clé admin) avant et après la migration : mêmes documents, mêmes ids",()=>{const g=v39Sheet();
  const strip=d=>d.map(x=>x.c+"/"+x.id+"/"+JSON.stringify(x.data)).sort();
  const before=strip(pull(g,K.admin).filter(d=>!(d.c==="follow"&&d.id==="mine")));
  g.migrate();const after=strip(pull(g,K.admin).filter(d=>!(d.c==="follow"&&d.id==="mine")));
  assert.deepStrictEqual(after,before)});
test("pull : une ligne au JSON abîmé (modifiée à la main) est sautée, les autres arrivent",()=>{const g=v39Sheet();
  g.sheet().rows.push(["athletes","z-abime",String(Date.now()),"","{pas du json"]);
  const r=g.get({k:K.admin,a:"pull",since:"0"});assert.strictEqual(r.ok,true);
  assert.ok(ids(r.docs,"athletes").includes("a-elite"));assert.ok(!ids(r.docs,"athletes").includes("z-abime"))});
test("update meetx de deux entraîneurs : les cases se fusionnent, null retire une case",()=>{const g=fakeGas(K);
  g.post({k:K.admin,ops:[{op:"update",c:"meetx",id:"m",data:{t:{a:3012}}}]});
  g.post({k:K.coach,ops:[{op:"update",c:"meetx",id:"m",data:{dns:{b:1}}}]});
  g.post({k:K.admin,ops:[{op:"update",c:"meetx",id:"m",data:{t:{a:null}}}]});
  assert.deepStrictEqual(pull(g,K.coach).find(d=>d.c==="meetx").data,{t:{a:null},dns:{b:1}})});

test("relais liveffn (?a=ffn) : pages permises seulement, HTML allégé ; clé exigée",()=>{
  const g=fakeGas();const asked=[];g.fetch=u=>{asked.push(u);return"<html><head><title>x</title></head><body>  <script>alert(1)</script><div class=\"a\">\n  ok </div></body></html>"};
  const r=g.get({a:"ffn",k:"cle-admin",p:"resultats.php?competition=95431&langue=fra&go=epreuve&epreuve=82"});
  assert.equal(r.ok,true);assert.equal(r.h,'<html><body> <div class="a"> ok </div></body></html>');
  assert.deepEqual(asked,["https://www.liveffn.com/cgi-bin/resultats.php?competition=95431&langue=fra&go=epreuve&epreuve=82"]);
  for(const p of["../etc/passwd","admin.php","resultats.php?x=<script>","https://evil.example/"])assert.deepEqual(g.get({a:"ffn",k:"cle-admin",p}),{ok:false,error:"chemin"},p);
  assert.equal(g.get({a:"ffn",k:"mauvaise",p:"liste_live.php"}).error,"cle");assert.equal(asked.length,1);
});

test("v60 : un lot entier (30 fiches d'un meeting, mises à jour, suppression) = un seul appel d'écriture au Sheet",()=>{const g=v39Sheet();g.migrate();
  const sh=g.sheet(),w0=sh.writes,before=g.rows();
  const ops=[...Array(30)].map((_,i)=>({op:"set",c:"swims",id:"n"+i+"__2026-12-20-x",data:{i}}));
  ops.push({op:"update",c:"athletes",id:"a-elite",data:{group:"Regio Élite"}},{op:"update",c:"notes",id:"a-elite__2026-11-01__100-FREE",data:{tags:{dep:1}}},{op:"delete",c:"meets",id:"2026-12-05-lausanne"});
  const r=g.post({k:K.admin,ops});assert.deepStrictEqual([r.ok,r.n],[true,33]);assert.strictEqual(sh.writes-w0,1);
  const docs=pull(g,K.admin,0),get=(c,id)=>docs.find(d=>d.c===c&&d.id===id);
  assert.strictEqual(ids(docs,"swims").length,30);
  assert.deepStrictEqual(get("athletes","a-elite").data,{first:"A",last:"Elite",group:"Regio Élite",mine:true});
  assert.deepStrictEqual(get("notes","a-elite__2026-11-01__100-FREE").data,{a:"a-elite",text:"bon départ",tags:{dep:1}});
  assert.strictEqual(get("meets","2026-12-05-lausanne").del,true);
  const untouched=before.filter(x=>x.c==="tests"||x.id==="b-espoir");
  for(const u of untouched)assert.deepStrictEqual(g.rows().find(x=>x.c===u.c&&x.id===u.id),u,"lignes non touchées identiques, maj compris")});

test("v60 : une ligne au JSON abîmé ne bloque plus les écritures ; un JSON raccourci ne laisse pas de morceau",()=>{const g=v39Sheet();
  const sh=g.sheet(),row=sh.rows.find(r=>r[1]==="b-espoir");row[4]="{abîmé";
  const r=g.post({k:K.admin,ops:[{op:"update",c:"athletes",id:"b-espoir",data:{first:"B2"}},{op:"set",c:"meets",id:"m2",data:{x:1}}]});
  assert.deepStrictEqual([r.ok,r.n],[true,2]);
  const docs=pull(g,K.admin,0);assert.deepStrictEqual(docs.find(d=>d.id==="b-espoir").data,{first:"B2"});assert.ok(docs.some(d=>d.id==="m2"));
  row.push("reste-d-un-vieux-morceau");g.post({k:K.admin,ops:[{op:"set",c:"athletes",id:"b-espoir",data:{first:"B3"}}]});
  assert.deepStrictEqual(pull(g,K.admin,0).find(d=>d.id==="b-espoir").data,{first:"B3"})});
