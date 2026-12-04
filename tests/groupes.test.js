/* Groupes du club : noms Team Manager (Regio Élite, Regio Espoir), anciennes valeurs du carnet (Elite, Espoir) reprises. */
"use strict";
const test=require("node:test"),assert=require("node:assert");
const loadCarnet=require("./load-carnet.js");
test("anciens noms Elite / Espoir lus comme Regio Élite / Regio Espoir",()=>{
  const C=loadCarnet();
  assert.strictEqual(C.ELITE,"Regio Élite");assert.strictEqual(C.ESPOIR,"Regio Espoir");
  assert.strictEqual(C.grpOf({group:"Elite"}),"Regio Élite");
  assert.strictEqual(C.grpOf({group:"Espoir"}),"Regio Espoir");
  assert.strictEqual(C.grpOf({group:"Regio Élite"}),"Regio Élite");
  assert.strictEqual(C.grpOf({}),"Autres");
});
test("liste des nageurs rangée par groupe du club",()=>{
  const C=loadCarnet();
  Object.assign(C.S.athletes,{
    "a-a":{first:"A",last:"A",group:"Elite"},
    "b-b":{first:"B",last:"B",group:"Regio Élite"},
    "c-c":{first:"C",last:"C",group:"Espoir"},
    "d-d":{first:"D",last:"D",group:"Futura"},
    "e-e":{first:"E",last:"E",group:"Regio Espoir",mine:false}});
  const g=C.rosterList();
  assert.strictEqual(JSON.stringify(g["Regio Élite"].map(x=>x[0])),JSON.stringify(["a-a","b-b"]));
  assert.strictEqual(JSON.stringify(g["Regio Espoir"].map(x=>x[0])),JSON.stringify(["c-c"]));
  assert.strictEqual(JSON.stringify(g.Autres.map(x=>x[0])),JSON.stringify(["d-d"]));
});
