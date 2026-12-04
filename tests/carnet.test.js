/* Tests des calculs de meilleurs temps du carnet (carnet.js) : node --test depuis la racine. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const C=require("./load-carnet.js")();
const {S,BASE,aquaPts,toCs,valid,bests,splitBests,pbBests,mppOf,resultOf}=C;
const cs=s=>require("../common.js").cs(s);

/* Une course du carnet : d distance, s nage, c bassin, t temps (centièmes), sp passages cumulés [[m,t],…], st statut (non vide = non valable). */
const race=(o)=>({d:100,s:"FREE",c:"SCM",r:"TIM",st:"",sp:[],date:"2026-10-01",...o});
function setSwims(list){S.swims=list;S.athletes={a1:{gender:"F"}};S.pb={}}

test("toCs : temps Lenex hh:mm:ss.cc → centièmes",()=>{
  assert.equal(toCs("00:01:02.35"),6235);assert.equal(toCs("00:00:28.40"),2840);assert.equal(toCs("00:16:01.33"),96133);
  assert.equal(toCs("NT"),null);assert.equal(toCs(""),null);assert.equal(toCs(null),null);
});
test("aquaPts : 1000 points au temps de base, 0 sans barème",()=>{
  const b=BASE["SCM|F|100|FREE"];
  assert.equal(aquaPts("F","SCM",100,"FREE",b),1000);
  assert.ok(aquaPts("F","SCM",100,"FREE",b+100)<1000);
  assert.equal(aquaPts("F","SCM",100,"FREE",null),0);assert.equal(aquaPts("F","SCM",75,"FREE",6000),0);
});
test("valid : temps présent et pas de statut (forfait, disqualifié…)",()=>{
  assert.equal(valid(race({t:6000})),true);assert.equal(valid(race({t:null})),false);assert.equal(valid(race({t:6000,st:"DSQ"})),false);
});
test("bests : le plus rapide par épreuve, à égalité le plus ancien, hors courses non valables",()=>{
  const a=race({t:6000,date:"2026-10-01"}),b=race({t:5950,date:"2026-11-01"}),c=race({t:5950,date:"2026-12-01"}),dq=race({t:5800,st:"DSQ"}),bk=race({s:"BACK",t:6500});
  const m=bests([a,b,c,dq,bk]);
  assert.equal(m["100-FREE"],b);assert.equal(m["100-BACK"],bk);assert.equal(Object.keys(m).length,2);
});

/* 200 NL régulier : passages 50 = 28.00, 100 = 58.00, 150 = 1:28.50, arrivée 1:59.00. */
const reg=()=>race({d:200,t:11900,sp:[[50,2800],[100,5800],[150,8850]]});
test("splitBests : un passage meilleur qu'un 100 complet devient le meilleur 100",()=>{
  const r200=reg(),r100=race({t:6000});const b=splitBests([r200,r100],bests([r200,r100]),"F");
  assert.equal(b["100-FREE"].t,5800);assert.equal(b["100-FREE"].fromSplit,200);assert.equal(b["100-FREE"].src,r200);
  assert.deepEqual(b["100-FREE"].sp,[[50,2800]]);
});
test("splitBests : un passage moins bon que le 100 complet ne remplace rien",()=>{
  const r200=reg(),r100=race({t:5700});const b=splitBests([r200,r100],bests([r200,r100]),"F");
  assert.equal(b["100-FREE"],r100);
});
test("splitBests : pas d'épreuve créée si aucune course complète n'existe",()=>{
  const r200=reg();const b=splitBests([r200],bests([r200]),"F");
  assert.equal(b["100-FREE"],undefined);assert.equal(b["50-FREE"],undefined);
});
test("splitBests : 4 nages et passages suspects (touche manquée) exclus",()=>{
  const im=race({d:200,s:"MEDLEY",t:13000,sp:[[50,2900],[100,6200],[150,9900]]}),im100=race({s:"MEDLEY",t:6500});
  assert.equal(splitBests([im,im100],bests([im,im100]),"F")["100-MEDLEY"],im100);
  /* passage 100 manqué : partiels 28.00 / 22.00 / 38.50 → écarts > 20 % de l'allure médiane */
  const bad=race({d:200,t:11900,sp:[[50,2800],[100,5000],[150,8850]]}),r100=race({t:6000});
  assert.equal(splitBests([bad,r100],bests([bad,r100]),"F")["100-FREE"],r100);
});
test("pbBests : un temps swimrankings ne compte que s'il est strictement meilleur, ou si l'épreuve manque",()=>{
  setSwims([]);const r100=race({t:6000});
  S.pb={a1:{rows:[{d:100,s:"FREE",c:"SCM",t:6000,date:"2025-03-01"},{d:50,s:"FREE",c:"SCM",t:2800,date:"2025-03-01"}]}};
  let b=pbBests({"100-FREE":r100},"a1",()=>true);
  assert.equal(b["100-FREE"],r100,"égalité : la course du carnet reste");assert.equal(b["50-FREE"].t,2800);assert.equal(b["50-FREE"].fromPb,true);
  S.pb.a1.rows[0].t=5990;b=pbBests({"100-FREE":r100},"a1",()=>true);
  assert.equal(b["100-FREE"].t,5990);assert.equal(b["100-FREE"].fromPb,true);
  b=pbBests({"100-FREE":r100},"a1",x=>x.date>"2026-01-01");assert.equal(b["100-FREE"],r100,"filtre keep respecté");
});
test("mppOf : meilleur temps AVANT une date, même nage et même bassin (référence PB du Suivi)",()=>{
  setSwims([{athlete:"a1",meet:{key:"m1",date:"2026-10-01"},results:[race({t:6000,date:"2026-10-01"}),race({t:5900,date:"2026-12-10"}),race({t:5800,c:"LCM",date:"2026-09-01"}),reg()]},
            {athlete:"zz",meet:{key:"m1"},results:[race({t:5000})]}]);
  const m=mppOf("a1",100,"FREE","SCM","2026-12-10");
  assert.equal(m.t,5800,"passage du 200 (58.00) meilleur que le 100 complet (1:00.00)");assert.equal(m.fromSplit,200);
  assert.equal(mppOf("a1",100,"FREE","LCM","2026-12-10").t,5800);
  assert.equal(mppOf("a1",100,"FREE","LCM","2026-09-01"),null,"la course du jour même n'est pas « avant »");
  assert.equal(mppOf("a1",100,"FREE","SCM","2026-12-11").t,5800,"le 1:00.00 du 10.12 ne bat pas le passage");
  assert.equal(mppOf("a1",100,"BACK","SCM","2026-12-10"),null);
  S.pb={a1:{rows:[{d:100,s:"FREE",c:"SCM",t:5750,date:"2025-01-01"},{d:100,s:"FREE",c:"SCM",t:5000,date:"2027-01-01"}]}};
  assert.equal(mppOf("a1",100,"FREE","SCM","2026-12-10").t,5750,"swimrankings plus rapide et antérieur");
});
test("resultOf : distingue finale et série le même jour",()=>{
  const h=race({r:"PRE",t:6000,date:"2026-12-10"}),f=race({r:"FIN",t:5950,date:"2026-12-10"});
  setSwims([{athlete:"a1",meet:{key:"m"},results:[h,f]}]);
  assert.equal(resultOf("a1",{date:"2026-12-10",d:100,s:"FREE",r:"FIN"}).t,5950);
  assert.equal(resultOf("a1",{date:"2026-12-10",d:100,s:"FREE",r:"PRE"}).t,6000);
});
