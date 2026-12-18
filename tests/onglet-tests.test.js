/* Onglet Tests (carnet.js) : lecture des temps, indicateurs du 4 × 400 et du 600, « Dernier test vs précédent », profil vitesse / endurance. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const C=require("./load-carnet.js")();
const {S,T}=C;
const J=x=>JSON.parse(JSON.stringify(x));
Object.assign(S.athletes,{
  "abbet-ana":{first:"Ana",last:"Abbet",group:"Regio Espoir"},"berset-bea":{first:"Bea",last:"Berset",group:"Regio Espoir"},
  "cuenod-cal":{first:"Cal",last:"Cuénod",group:"Regio Espoir"},"dubois-dan":{first:"Dan",last:"Dubois",group:"Regio Espoir"},
  "zbinden-zoe":{first:"Zoé",last:"Zbinden",group:"Regio Élite"}});
const FULL={r1:28000,r2:27800,r3:27500,r4:27000};
const s400=(date,keys)=>({id:date+"__t400",date,type:"t400",course:"SCM",entries:Object.fromEntries(keys.map(k=>[k,{...FULL}]))});
const has400=e=>e&&[1,2,3,4].some(i=>e["r"+i]);

test("parseTime / parseField : formats acceptés, clavier décimal du téléphone (virgules), bornes",()=>{
  assert.equal(C.parseTime("13.45"),1345);assert.equal(C.parseTime("1:05.30"),6530);
  for(const s of["4:32.1","4.32.10","4,32,10","4'32.10"])assert.equal(C.parseTime(s),27210,s);
  assert.equal(C.parseTime(""),null);assert.ok(Number.isNaN(C.parseTime("abc")));
  assert.equal(C.parseField("r1","4:32.10"),27210);assert.ok(Number.isNaN(C.parseField("r1","13.45")),"un temps de 25 m dans un 400");
  assert.equal(C.parseField("FREE_plot","13,45"),1345);assert.equal(C.parseField("h1","150"),150);
  assert.ok(Number.isNaN(C.parseField("h1","150.5")));assert.equal(C.parseField("t",""),null)});

test("4 × 400 : paliers et statut ; 600 : statut",()=>{
  assert.equal(C.paliers(FULL),3);assert.equal(C.paliers({...FULL,r3:27750}),2,"0.50 s de mieux ne compte pas");assert.equal(C.paliers({r1:1}),null);
  const st=(a,b)=>C.statusOf(a,b)?.[0];
  assert.equal(st(FULL,{...FULL,r4:26900}),"Progrès");assert.equal(st(FULL,{...FULL,r4:27100}),"À améliorer");
  assert.equal(st(FULL,{...FULL,r1:28600,r4:27050}),"Gestion seule");assert.equal(st(FULL,{...FULL,r1:28400,r4:27050}),"Stable","4.50 s d’accélération en plus : sous le seuil de 5 s");assert.equal(st(FULL,{...FULL,r4:27050}),"Stable");
  const s6=(a,b)=>C.status600(a,b)?.[0],A={s1:13500,s2:27300,t:41200};
  assert.equal(s6(A,{...A,t:41000}),"Progrès");assert.equal(s6(A,{...A,t:41300}),"À améliorer");
  assert.equal(s6({s1:13000,s2:27000,t:41200},{s1:13600,s2:27400,t:41200}),"Plus régulier")});

test("Dernier test vs précédent : un rattrapage ne cache plus les autres nageurs",()=>{
  T.group="all";
  T.sessions=[s400("2026-09-01",["dubois-dan"]),s400("2026-10-01",["dubois-dan"]),s400("2026-10-06",["abbet-ana","berset-bea","cuenod-cal"]),
    s400("2026-11-24",["abbet-ana","berset-bea"]),s400("2026-12-01",["cuenod-cal"])];
  const r=C.lastPairs("t400",C.testRoster("t400"),has400);
  assert.equal(r.B.date,"2026-12-01");
  assert.deepEqual(J(r.list.map(x=>[x.k,x.L.date,x.A.date,x.own])),[
    ["abbet-ana","2026-11-24","2026-10-06",true],["berset-bea","2026-11-24","2026-10-06",true],["cuenod-cal","2026-12-01","2026-10-06",false]],
    "Dan, testé pour la dernière fois 2 mois avant, n'est pas affiché")});

test("Dernier test vs précédent : l'autre groupe testé plus tard ne vide pas la comparaison",()=>{
  T.sessions=[s400("2026-06-01",["zbinden-zoe"]),s400("2026-10-06",["abbet-ana"]),s400("2026-11-24",["abbet-ana"]),s400("2026-12-10",["zbinden-zoe"])];
  T.group="Regio Espoir";let r=C.lastPairs("t400",C.testRoster("t400"),has400);
  assert.equal(r.B.date,"2026-11-24");assert.deepEqual(J(r.list.map(x=>x.k)),["abbet-ana"]);
  T.group="all";r=C.lastPairs("t400",C.testRoster("t400"),has400);
  assert.deepEqual(J(r.list.map(x=>x.k)),["abbet-ana","zbinden-zoe"],"Ana (24.11) reste dans les 3 semaines avant le 10.12");
  T.group="all"});

test("25 m : même logique, nage par nage, même bassin",()=>{
  const s25=(date,keys,course="SCM")=>({id:date+"__s25",date,type:"s25",course,entries:Object.fromEntries(keys.map((k,i)=>[k,{FREE_eau:1300+i,FREE_plot:1250+i}]))});
  T.sessions=[s25("2026-09-15",["abbet-ana","berset-bea","cuenod-cal"]),s25("2026-11-03",["abbet-ana","berset-bea"]),s25("2026-11-10",["cuenod-cal"])];T.n25="FREE";
  const h=C.cmp25(C.testRoster("s25"));
  for(const n of["Ana A.","Bea B.","Cal C."])assert.ok(h.includes(n),n);
  assert.ok(h.includes("dernier test 10.11.2026"));assert.equal(h.split("test du 03.11.2026").length-1,2);
  T.sessions.push(s25("2026-11-17",["berset-bea"],"LCM"));
  assert.ok(C.cmp25(C.testRoster("s25")).includes("test du 03.11.2026 · 25 m"),"bassin différent du dernier test signalé");
  T.n25=undefined});

test("« Tous » : le groupe qui fait d'habitude le test d'abord",()=>{
  T.group="all";
  assert.equal(C.testRoster("t400")[0][1].group,"Regio Espoir");assert.equal(C.testRoster("t600")[0][1].group,"Regio Élite");
  assert.equal(C.testRoster("s25")[0][1].group,"Regio Élite")});

test("Profil vitesse / endurance : 25 m plot à 6 semaines au plus, sinon test sans profil",()=>{
  T.sessions=[{date:"2026-11-03",type:"s25",course:"SCM",entries:{"zbinden-zoe":{FREE_plot:1250}}},
    {date:"2026-11-26",type:"t600",course:"SCM",entries:{"zbinden-zoe":{t:40600}}},{date:"2026-06-01",type:"t600",course:"SCM",entries:{"zbinden-zoe":{t:42000}}}];
  const p=C.profilePairs("zbinden-zoe","Regio Élite");
  assert.deepEqual(J(p.orphans),["2026-06-01"]);assert.equal(p.pairs.length,1);
  assert.ok(Math.abs(p.pairs[0].idx-(600/406)/(25/12.5))<1e-9)});

test("600 : passages tous les 100, test non terminé (filles arrêtées à 500 m), anciens tests aux 200",()=>{
  const full={c1:6600,s1:13350,c3:20150,s2:26970,c5:33810,t:40520},cinq={c1:6640,s1:13430,c3:20270,s2:27130,c5:34010};
  assert.deepEqual(J(C.segs600(full).map(g=>[g.d,g.t])),[[100,6600],[100,6750],[100,6800],[100,6820],[100,6840],[100,6710]]);
  assert.deepEqual(J(C.done600(cinq)),{d:500,t:34010});assert.deepEqual(J(C.spreadSeg(cinq)),{d:100,v:240});
  assert.equal(C.spread600(cinq),null,"non terminé : pas d'écart des 200, donc pas de comparaison");
  const ancien={s1:13300,s2:26900,t:40600};assert.deepEqual(J(C.spreadSeg(ancien)),{d:200,v:400});assert.equal(C.spread600(ancien),400);
  assert.equal(C.spreadSeg({s1:13300,c3:20100,t:40600}),null,"tranches de longueurs différentes");
  assert.equal(C.parseField("c1","1:06.00"),6600);assert.ok(Number.isNaN(C.parseField("c1","2:40")),"passage 100 entre 50 s et 2:30");
  assert.equal(C.parseField("c5","5:38.10"),33810);assert.ok(Number.isNaN(C.parseField("c5","3:59")))});

test("600 non terminé : jamais dans « Dernier test vs précédent », son dernier 600 terminé y reste",()=>{
  const s6=(date,e)=>({id:date+"__t600",date,type:"t600",course:"SCM",entries:{"zbinden-zoe":e}});T.group="all";
  T.sessions=[s6("2026-10-08",{s1:13500,s2:27300,t:41200}),s6("2026-11-26",{s1:13300,s2:26900,t:40600}),s6("2026-12-16",{c1:6640,s1:13430,c3:20270,s2:27130,c5:34010})];
  const r=C.lastPairs("t600",C.testRoster("t600"),e=>e?.t);
  assert.deepEqual(J(r.list.map(x=>[x.L.date,x.A.date])),[["2026-11-26","2026-10-08"]])});

test("4 × 400 : 100 le plus rapide et le plus lent parmi les 100 chronométrés",()=>{
  const e={a1:8700,p1:17500,b1:26100,r1:34400,a2:8600,b2:25800,r2:34200,p3:16800,r3:33000,a4:7700};
  assert.equal(C.range100(e,1),`100 rapide ${C.fmt(8300)}<br>100 lent ${C.fmt(8800)}`,"quatre 100");
  assert.equal(C.range100(e,2),`100 rapide ${C.fmt(8400)}<br>100 lent ${C.fmt(8600)}`,"sans passage 200 : premier et dernier 100 seulement");
  assert.equal(C.range100(e,3),"","passage 200 seul : pas de 100");
  assert.equal(C.range100(e,4),"","un seul 100");
  assert.ok(C.repCalc(e,1).includes("100 rapide")&&!C.repCalc(e,1).includes("200 :"),"sous l'allure, à la place des 200");
  assert.equal(C.parseField("a1","1:27"),8700);assert.ok(Number.isNaN(C.parseField("a1","3:00")));
  assert.equal(C.parseField("b2","4:18"),25800);assert.ok(Number.isNaN(C.parseField("b2","1:50")))});

test("Onglet Tests : « Prénom N. », nom complet seulement si deux nageurs partagent prénom et initiale",()=>{
  const sv=C.S.athletes;C.S.athletes={a:{first:"Raphael",last:"Desmarchelier"},b:{first:"Gabriel",last:"Desmarchelier"},c:{first:"Alexandra",last:"Karam"},d:{first:"Alexandra",last:"Kohler"},e:{first:"Ensar",last:"BAJRAMI"},f:{first:"Karel",last:"van der Poel"},g:{first:"Solo",last:""}};
  const A=C.S.athletes;
  assert.deepEqual([A.a,A.b,A.c,A.d,A.e,A.f,A.g].map(C.shortName),["Raphael D.","Gabriel D.","Alexandra Karam","Alexandra Kohler","Ensar B.","Karel V.","Solo"]);
  C.S.athletes=sv});
