/* Tests des calculs partagés (common.js). Lancer depuis la racine du dépôt : node --test tests/
   Aucune dépendance : Node 18 ou plus suffit. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const ROOT=path.join(__dirname,"..");
const CU=require(path.join(ROOT,"common.js"));
const {cs,tf,isDq,sl,h,roundOf,evBefore,meetBest,isPbSwim,waCourse}=CU;
/* Barème de points réel, lu dans carnet.js (const BASE={…}). */
const BASE=JSON.parse(fs.readFileSync(path.join(ROOT,"carnet.js"),"utf8").match(/const BASE=(\{[^}]*\})/)[1]);

test("cs : texte → centièmes",()=>{
  assert.equal(cs("59.10"),5910);
  assert.equal(cs("1:02.35"),6235);
  assert.equal(cs("15:20.4"),92040);
  assert.equal(cs("28,4"),2840);
  assert.equal(cs("28.40 PB"),2840);
  assert.equal(cs("  52.3  "),5230);
  for(const v of[null,undefined,"","NT","nt","DSQ","1:2:3.00"])assert.equal(cs(v),null,String(v));
});
test("tf : centièmes → texte, et aller-retour",()=>{
  assert.equal(tf(5910),"59.10");assert.equal(tf(6235),"1:02.35");assert.equal(tf(6005),"1:00.05");assert.equal(tf(null),"—");
  for(const s of["24.01","59.99","1:00.00","2:05.07","16:01.33"])assert.equal(tf(cs(s)),s);
});
test("isDq : seuls 2 et 7",()=>{
  for(const s of["2","7",2,7])assert.equal(isDq(s),true);
  for(const s of["","1","3","4","6","12",null])assert.equal(isDq(s),false);
});
test("sl et h",()=>{
  assert.equal(sl("Éléonore  Müller-Ça"),"eleonore-muller-ca");assert.equal(sl(null),"");
  assert.equal(h(`<a href="x">&</a>`),"&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");assert.equal(h(null),"");
});
test("roundOf : codes de tour",()=>{
  for(const[r,v]of[["2","séries"],["99","séries"],["3","demi-finale"],["5","demi-finale"],["7","demi-finale"],["8","finale"],["9","finale"],["1",""],["",""]])
    assert.equal(roundOf({round:r}),v,r);
});
test("evBefore : date, puis heure, puis tour",()=>{
  const e=(date,time,round)=>({date,time,round});
  assert.equal(evBefore(e("2026-12-10","19:00","8"),e("2026-12-11","09:00","2")),true);
  assert.equal(evBefore(e("2026-12-11","09:00","2"),e("2026-12-10","19:00","8")),false);
  /* heure à un chiffre : 9:30 avant 10:05 (pas l'ordre alphabétique) */
  assert.equal(evBefore(e("2026-12-10","9:30","2"),e("2026-12-10","10:05","2")),true);
  assert.equal(evBefore(e("2026-12-10","10:05","2"),e("2026-12-10","9:30","2")),false);
  /* heure absente ou identique : l'ordre des tours décide */
  assert.equal(evBefore(e("2026-12-10","","2"),e("2026-12-10","","5")),true);
  assert.equal(evBefore(e("2026-12-10","19:00","5"),e("2026-12-10","19:00","8")),true);
  assert.equal(evBefore(e("2026-12-10","19:00","8"),e("2026-12-10","19:00","5")),false);
  assert.equal(evBefore(e("2026-12-10","","8"),e("2026-12-10","","8")),false);
});

/* Cas réel signalé (Mondiaux, Sara Curtis) : PB en série, demi et finale plus lentes que la série mais plus rapides que l'ancien PB. */
function meet(){
  const ev=(id,round,date,time,extra)=>({id,distance:"100",stroke:"1",round,date,time,isrelay:false,...extra});
  return{events:{h:ev("h","2","2026-12-10","10:05"),s:ev("s","5","2026-12-10","19:10"),f:ev("f","8","2026-12-11","19:20"),
      h50:ev("h50","2","2026-12-09","10:00",{distance:"50"}),hbk:ev("hbk","2","2026-12-09","10:30",{stroke:"2"}),rel:ev("rel","8","2026-12-08","19:00",{isrelay:true})},
    ath:{1:{results:[{eventid:"h",swimtime:"52.10",place:3},{eventid:"s",swimtime:"52.40",place:5},{eventid:"f",swimtime:"52.30",place:4},
      {eventid:"h50",swimtime:"24.00",place:1},{eventid:"hbk",swimtime:"51.00",place:1},{eventid:"rel",swimtime:"51.50",place:1}]}}}}
const PRE=cs("52.80");
const pbAt=(st,eid)=>{const mb=meetBest(st,{id:1},st.events[eid],eid);return mb!=null&&mb<PRE?mb:PRE};
const badge=(st,eid)=>{const r=st.ath[1].results.find(x=>x.eventid===eid);return isPbSwim(cs(r.swimtime),pbAt(st,eid),isDq(r.status)||!(+r.place>0),false)};

test("meetBest : ne compte que les tours précédents, même distance et nage, hors relais",()=>{
  const st=meet();
  assert.equal(meetBest(st,{id:1},st.events.h,"h"),null);
  assert.equal(meetBest(st,{id:1},st.events.s,"s"),cs("52.10"));
  assert.equal(meetBest(st,{id:1},st.events.f,"f"),cs("52.10"));
  assert.equal(meetBest(st,{id:2},st.events.f,"f"),null);
});
test("PB au moment de la course (cas Sara Curtis)",()=>{
  const st=meet();
  assert.equal(badge(st,"h"),true,"série 52.10 < ancien PB 52.80");
  assert.equal(badge(st,"s"),false,"demi 52.40 plus lente que la série");
  assert.equal(badge(st,"f"),false,"finale 52.30 plus lente que la série");
});
test("PB : finale plus rapide que la série = PB",()=>{
  const st=meet();st.ath[1].results.find(x=>x.eventid==="f").swimtime="52.00";
  assert.equal(badge(st,"f"),true);
});
test("meetBest : un tour disqualifié ou non classé ne compte pas",()=>{
  const st=meet();const r=st.ath[1].results.find(x=>x.eventid==="h");
  r.status="2";r.place=0;
  assert.equal(meetBest(st,{id:1},st.events.s,"s"),null);assert.equal(badge(st,"s"),true);
  r.status="";r.place=0;
  assert.equal(meetBest(st,{id:1},st.events.s,"s"),null);
});
test("isPbSwim : référence, égalité, disqualification, drapeau de la source",()=>{
  assert.equal(isPbSwim(5200,5210,false,false),true);
  assert.equal(isPbSwim(5210,5210,false,false),false,"égaler n'est pas battre");
  assert.equal(isPbSwim(5200,5210,true,true),false,"disqualifié");
  assert.equal(isPbSwim(null,5210,false,true),false);
  assert.equal(isPbSwim(5300,5210,false,true),false,"plus lent que la référence malgré le drapeau");
  assert.equal(isPbSwim(5300,null,false,true),true,"sans référence : drapeau de la source");
  assert.equal(isPbSwim(5300,null,false,false),false);
});

test("waCourse : bassin d'après le nom de la compétition",()=>{
  assert.equal(waCourse({CompetitionName:"World Aquatics Swimming Championships (25m) 2026"},BASE),"SCM");
  assert.equal(waCourse({CompetitionName:"European Championships (50m)"},BASE),"LCM");
  assert.equal(waCourse({CompetitionName:"Swiss Short Course Championships"},BASE),"SCM");
});
test("waCourse : bassin d'après les points",()=>{
  const pts=(t,c)=>Math.floor(1000*Math.pow(BASE[c+"|F|100|FREE"]/t,3));
  const t=5400,x=c=>({CompetitionName:"Meeting",DisciplineName:"Women 100m Freestyle",Time:tf(t),Points:pts(t,c)});
  assert.equal(waCourse(x("SCM"),BASE),"SCM");
  assert.equal(waCourse(x("LCM"),BASE),"LCM");
  assert.equal(waCourse({...x("SCM"),Points:0},BASE),"");
  assert.equal(waCourse(x("SCM"),null),"","sans barème");
});

test("app.js et suivi.js n'ont plus leur propre copie des outils partagés",()=>{
  const shared=["API","SR_STROKE","isDq","h","sl","cs","tf","arr","ls","roundOf","evBefore","meetBest","waCourse","WA_SK","RND"];
  for(const f of["app.js","suivi.js"]){const src=fs.readFileSync(path.join(ROOT,f),"utf8");
    for(const n of shared)assert.doesNotMatch(src,new RegExp(`^(const|let|function) ${n}\\b|^const [^\\n]*,${n}=`,"m"),`${f} redéfinit ${n}`)}
});
test("la version affichée (common.js) est celle du service worker (sw.js)",()=>{
  const sw=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");
  assert.equal(sw.match(/const VERSION="carnet-v(\d+)"/)[1],String(CU.VERSION));
  assert.match(fs.readFileSync(path.join(ROOT,"index.html"),"utf8"),/id="appVer"/);
});
test("common.js est chargé avant app.js et mis en cache hors ligne",()=>{
  const html=fs.readFileSync(path.join(ROOT,"index.html"),"utf8"),sw=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");
  assert.ok(html.indexOf('src="common.js"')>0&&html.indexOf('src="common.js"')<html.indexOf('src="app.js"'));
  assert.match(sw,/"\.\/common\.js"/);
});
test("swimsToWrite : seuls les nageurs dont les résultats du direct ont changé sont réécrits ; un import Lenex reste en automatique",()=>{
  const r=t=>[{d:50,s:"BACK",t}],per={a:r(3000),b:r(3100),c:r(3200)};
  const sw=[{athlete:"a",meet:{key:"m"},source:"live:1",results:r(3000)},{athlete:"b",meet:{key:"m"},source:"lenex",results:[]},{athlete:"c",meet:{key:"autre"},source:"live:1",results:[]}];
  assert.deepEqual(CU.swimsToWrite(per,sw,"m","live:1",true),["c"]);
  assert.deepEqual(CU.swimsToWrite(per,sw,"m","live:1",false),["b","c"]);
  assert.deepEqual(CU.swimsToWrite({...per,a:r(2990)},sw,"m","live:1",true),["a","c"]);
});

test("medalPill : chiffres swimrankings et lettres World Aquatics, rien sans médaille",()=>{
  assert.match(CU.medalPill("1"),/Or/);assert.match(CU.medalPill(2),/Argent/);assert.match(CU.medalPill("3"),/Bronze/);
  assert.match(CU.medalPill("G"),/Or/);assert.match(CU.medalPill("S"),/Argent/);assert.match(CU.medalPill("B"),/Bronze/);
  for(const m of [undefined,null,"","0",0,"4"])assert.equal(CU.medalPill(m),"");
});

test("agCat : catégorie par agegroupid, sinon par l'âge dans les catégories de l'épreuve ; open = rien",()=>{
  const AG={a:{agemin:15,agemax:15},b:{agemin:16,agemax:-1},o:{agemin:-1,agemax:-1}};
  assert.equal(CU.agCat(AG,{agegroupid:"b"}),"16 ans et +");
  assert.equal(CU.agCat(AG,{agegroupid:"o"},["o","a","b"],15),"15 ans");
  assert.equal(CU.agCat(AG,{},["a","b"],17),"16 ans et +");
  assert.equal(CU.agCat(AG,{},[],null),"");
  assert.equal(CU.agLabel({name:"Jeunesse"}),"Jeunesse");
});
