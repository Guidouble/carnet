/* « Mes nageurs » (v40) : une seule règle, CU.myKeys (common.js), lue par rosterList (Nageur), rosterKeys (Compétition) et roster (Suivi). */
"use strict";
const test=require("node:test"),assert=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const CU=require("../common.js"),loadCarnet=require("./load-carnet.js");
const ATH={
  "a-a":{first:"A",last:"A",group:"Elite",mine:true},
  "b-b":{first:"B",last:"B",group:"Regio Élite"},
  "c-c":{first:"C",last:"C",group:"Espoir"},
  "d-d":{first:"D",last:"D",group:"Autres",mine:true},
  "e-e":{first:"E",last:"E",group:"Regio Espoir",mine:false},
  "f-f":{first:"F",last:"F",group:"Futura",mine:false,source:"engagements"},
  "g-g":{first:"G",last:"G",group:"Futura",mine:false,source:"engagements"},
  "k-k":{first:"K",last:"K",group:"Kids 10",mine:false,source:"engagements"}};
const sorted=s=>[...s].sort();
/* Les tableaux créés dans le contexte de carnet.js (vm) ne sont pas ceux de Node : on compare leur copie. */
const J=x=>JSON.parse(JSON.stringify(x));

test("myKeys : groupes choisis (anciennes valeurs Elite / Espoir comprises), plus, moins",()=>{
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,{groupes:["Regio Élite","Regio Espoir"],plus:["d-d"],moins:["e-e"]})),["a-a","b-b","c-c","d-d"]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,{groupes:["Futura","Kids 10"],plus:[],moins:[]})),["f-f","g-g","k-k"]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,{groupes:["Futura"],plus:["a-a"],moins:["g-g"]})),["a-a","f-f"]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,{groupes:[]})),[]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,{groupes:["Futura"],plus:["inconnu"]})),["f-f","g-g"],"clé sans fiche ignorée");
  assert.strictEqual(CU.grpOf({group:"Elite"}),"Regio Élite")});

test("myKeys : follow/mine absent → comportement v39 sur l'appareil admin (mine !== false), aucun nageur chez un entraîneur",()=>{
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,null,true)),["a-a","b-b","c-c","d-d"]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,null,false)),[]);
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,undefined,true)),["a-a","b-b","c-c","d-d"])});

test("le document de migration donne la même liste que v39",()=>{
  const mig={groupes:["Regio Élite","Regio Espoir"],plus:["d-d"],moins:["e-e"]};
  assert.deepStrictEqual(sorted(CU.myKeys(ATH,mig)),sorted(CU.myKeys(ATH,null,true)))});

test("rosterList, profil admin : mêmes groupes et mêmes nageurs qu'en v39, avec ou sans follow/mine",()=>{
  for(const mine of[null,{groupes:["Regio Élite","Regio Espoir"],plus:["d-d"],moins:["e-e"]}]){
    const C=loadCarnet("admin");Object.assign(C.S.athletes,ATH);C.S.mine=mine;const g=J(C.rosterList());
    assert.deepStrictEqual(Object.keys(g),["Regio Élite","Regio Espoir","Autres"]);
    assert.deepStrictEqual(g["Regio Élite"].map(x=>x[0]),["a-a","b-b"]);assert.deepStrictEqual(g["Regio Espoir"].map(x=>x[0]),["c-c"]);
    assert.deepStrictEqual(g.Autres.map(x=>x[0]),["d-d"])}});

test("rosterList, profil entraîneur : ses groupes dans l'ordre choisi, puis Autres ; rien tant qu'elle n'a pas choisi",()=>{
  const C=loadCarnet("coach");Object.assign(C.S.athletes,ATH);assert.strictEqual(C.isAdmin(),false);
  assert.deepStrictEqual(J(Object.values(C.rosterList()).flat()),[]);
  C.S.mine={groupes:["Kids 10","Futura"],plus:["a-a"],moins:["g-g"]};const g=J(C.rosterList());
  assert.deepStrictEqual(Object.keys(g),["Kids 10","Futura","Autres"]);
  assert.deepStrictEqual([g["Kids 10"].map(x=>x[0]),g.Futura.map(x=>x[0]),g.Autres.map(x=>x[0])],[["k-k"],["f-f"],["a-a"]])});

test("feuille de route commune : chacun ne voit que ses nageurs ; un nageur absent du carnet reste affiché",()=>{
  const C=loadCarnet("coach");Object.assign(C.S.athletes,ATH);C.S.mine={groupes:["Futura"]};
  assert.strictEqual(C.entryMine({a:"f-f"}),true);assert.strictEqual(C.entryMine({a:"a-a"}),false);assert.strictEqual(C.entryMine({a:"pas-au-carnet"}),true);
  assert.strictEqual(C.entryMine({relay:true,legs:[{a:"a-a"},{a:"f-f"}]}),true);
  assert.strictEqual(C.entryMine({relay:true,legs:[{a:"a-a"},{a:"b-b"}]}),false);
  assert.strictEqual(C.entryMine({relay:true,legs:[{a:""},{a:"inconnu"}]}),true)});

test("meilleurs temps importés : source « Team Manager » et nom de la compétition",()=>{
  const C=loadCarnet("admin");Object.assign(C.S.athletes,ATH);
  C.S.pb["f-f"]={source:"engagements",rows:[{d:50,s:"FREE",c:"SCM",t:3210,date:"2026-10-12",meet:"Meeting de Renens"}]};
  C.S.pb["a-a"]={rows:[{d:50,s:"FREE",c:"SCM",t:2800,date:"2026-10-12",city:"Genève"}]};
  const f=C.pbBests({},"f-f",()=>true)["50-FREE"],a=C.pbBests({},"a-a",()=>true)["50-FREE"];
  assert.deepStrictEqual([f.pbSrc,f.meet.name,f.meet.city],["Team Manager","Meeting de Renens",""]);
  assert.deepStrictEqual([a.pbSrc,a.meet.name,a.meet.city],["swimrankings","swimrankings","Genève"])});

test("plus aucun test « mine !== false » ni écriture de mine hors de common.js",()=>{
  for(const f of["carnet.js","app.js","suivi.js"]){const s=fs.readFileSync(path.join(__dirname,"..",f),"utf8");
    assert.ok(!/\.mine\s*!==?\s*false|\.mine\s*===?\s*false|mine:\s*true/.test(s),f)}});
