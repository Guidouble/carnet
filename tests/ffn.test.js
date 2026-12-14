/* Lecture des pages liveffn (ffn.js) : extraits du vrai balisage (décembre 2026), noms inventés. */
const test=require("node:test"),assert=require("node:assert/strict"),path=require("node:path");
const P=require(path.join(__dirname,"..","ffn.js"));

const LIST=`<div class="containeur_niveauN"> <div class="dateN"> Du Jeudi 17/12/2026 au Samedi 19/12/2026 - 2210 engagements / 720 nageurs </div>
 <div class="visuel_img"><a href="https://www.liveffn.com/cgi-bin/index.php?competition=95431"><img src="x.jpg"/></a></div>
 <div class="information_box"> <div class="competition_nomN"> <a href="https://www.liveffn.com/cgi-bin/index.php?competition=95431">7es Championnats de France U13</a> </div>
 <div class="bassinN"> <a href="#">Bassin de 25m</a> </div> <div class="competition_lieuN"> <a href="#">CHOLET</a> </div> </div> </div>
<div class="containeur_niveauD"> <div class="dateD"> Dimanche 20/12/2026 - 50 engagements </div>
 <div class="information_box"> <div class="competition_nomD"> <a href="https://www.liveffn.com/cgi-bin/index.php?competition=94841">Meeting de No&euml;l</a> </div>
 <div class="bassinD"> <a href="#">Bassin de 50m</a> </div> <div class="competition_lieuD"> <a href="#">PORNIC</a> </div> </div> </div>`;
const PARTS=`<ul id="myList"> <li class="survol"> <div class="nageur"><a href="x?competition=1&go=detail&action=participant&iuf=111" class="underline">DE LA TOUR Marie-Anne</a></div>
 <div class="naissance">2011</div> <div class="nationalite">SUI</div> <div class="structure"><a href="x?structure=9001" class="underline">LAUSANNE AQUATIQUE</a></div> </li>
 <li class="survol"> <div class="nageur"><a href="x?iuf=222" class="underline">DUPONT Léo</a></div> <div class="naissance">2010</div> <div class="nationalite">FRA</div>
 <div class="structure"><a href="x?structure=192" class="underline">CN MARSEILLE</a></div> </li></ul>`;
const IDX=`<div class="titre"> Championnats de France Juniors 25m - 25 m </div>
<li class="debutEpreuve">R&eacute;union N&deg; 1 : Mardi 8 D&eacute;cembre 2026</li>
<li class="survol"><a href="https://www.liveffn.com/cgi-bin/resultats.php?competition=1&langue=fra&go=epreuve&epreuve=82"> <span class="presenceOk">&raquo;</span> <span class="time">09h37</span> - 100 Papillon Messieurs  Séries </a></li>
<li class="survol"><a href="https://www.liveffn.com/cgi-bin/resultats.php?competition=1&langue=fra&go=epreuve&epreuve=82"> <span class="presenceOk">&raquo;</span> <span class="time">17h11</span> - 100 Papillon Messieurs  Finale A 14 ans </a></li>
<li class="survol"><a href="https://www.liveffn.com/cgi-bin/resultats.php?competition=1&langue=fra&go=epreuve&epreuve=97"> <span class="presenceOk">&raquo;</span> <span class="time">18h00</span> - 4x50 Nage Libre Messieurs  Séries </a></li>`;
const split=(a,b)=>`<a href="#" class="tooltip">${b}<b id="splitAutre"><table class="split"><tr> <td class="distance">50 m : </td> <td class="split">${a}</td> <td class="lap">(${a})</td> <td class="relay"></td></tr><tr> <td class="distance">100 m : </td> <td class="split">${b.replace(/^00:/,"")}</td> <td class="lap">(x)</td> <td class="relay">[x]</td></tr></table></b></a>`;
const rowE=(pl,iuf,n,club,cid,t,q="")=>`<tr class="survol"> <td class="place">${pl}</td> <td><a href="x?go=detail&action=participant&iuf=${iuf}" class="underline">${n}</a></td> <td>2011</td> <td>FRA</td>
 <td> <a href="x?go=detail&action=structure&structure=${cid}" class="underline">${club}</a> </td> <td class="temps">${t}</td> <td class="reaction"></td> <td class="tempsRelayeur"></td> <td class="points">1300 pts</td> <td class="qualification">${q}</td> <td class="rem"></td> </tr>
 <tr><td></td><td colspan="9">CEx - REGION / VILLE</td></tr>`;
const EP=`<table class="tableau"> <tr> <td colspan="11" class="epreuve"> 100 Papillon Messieurs - Finale A 14 ans : 14 ans <span class="gris_clair"> (Mardi 8 Décembre 2026 - 17h11)</span> </td> </tr>
${rowE("1.","222","DUPONT Léo","CN MARSEILLE","192",split("26.01","00:55.40"))}${rowE("2.","111","DE LA TOUR Marie-Anne","LAUSANNE AQUATIQUE","9001",split("26.50","00:56.10"))}</table>
<table class="tableau"> <tr> <td colspan="11" class="epreuve"> 100 Papillon Messieurs - Séries <span class="gris_clair"> (Mardi 8 Décembre 2026 - 09h37)</span> </td> </tr>
${rowE("1.","111","DE LA TOUR Marie-Anne","LAUSANNE AQUATIQUE","9001",split("26.20","00:55.90"),"QFA")}
<tr class="survol"> <td class="place">---</td> <td><a href="x?iuf=333" class="underline">MARTIN Paul</a></td> <td>2011</td> <td>FRA</td> <td> <a href="x?structure=5">ES SUCY</a> </td>
 <td class="temps_sans_tps_passage">DNS dec<b>Forfait déclaré</b></td> <td class="reaction"></td> <td class="tempsRelayeur"></td> <td class="points">---</td> <td class="qualification"></td> <td class="rem"></td> </tr></table>`;
const ATH=`<table class="tableau"> <tr> <td colspan="7" class="resStructureIndividu1">DE LA TOUR Marie-Anne (2011) SUI - LAUSANNE AQUATIQUE</td> </tr>
<tr class="survol"> <td class="resStructureDetailPlace"> 2e </td> <td><a href="x?competition=1&langue=fra&go=epreuve&epreuve=82" class="underline">100 Papillon Messieurs Finale A</a></td> <td class="resStructureRelayeur"></td> <td class="temps">${split("26.50","00:56.10")}</td> <td class="reaction"></td> <td class="points">1290 pts</td> <td class="rem"></td> </tr>
<tr class="survol"> <td class="resStructureDetailPlace"> 1er </td> <td><a href="x?competition=1&langue=fra&go=epreuve&epreuve=82" class="underline">100 Papillon Messieurs Séries</a></td> <td class="resStructureRelayeur"></td> <td class="temps">${split("26.20","00:55.90")}</td> <td class="reaction"></td> <td class="points">1300 pts</td> <td class="rem"></td> </tr>
<tr class="survol"> <td class="resStructureDetailPlace"> 3e </td> <td><a href="x?competition=1&langue=fra&go=epreuve&epreuve=97" class="underline">4x50 Nage Libre Messieurs Séries</a></td> <td class="resStructureRelayeur">x</td> <td class="temps">1:40.00</td> <td class="reaction"></td> <td class="points">---</td> <td class="rem"></td> </tr></table>`;
const ENT=`<table class="tableau"> <tr> <td colspan="7" class="resStructureIndividu2">DE LA TOUR Marie-Anne (2011) SUI - LAUSANNE AQUATIQUE </td> </tr>
<tr class="survol"> <td>100 Papillon Messieurs </td> <td class="resStructureRelayeur"></td> </tr> <tr class="survol"> <td>200 4 Nages Messieurs </td> <td class="resStructureRelayeur"></td> </tr></table>`;
const PROG=`<h3 class="jour">Mercredi 9 Décembre 2026</h3><legend> R&eacute;union N&deg; 3 : Mercredi 9 Décembre 2026 </legend><ul class="programme"> <li class="style2"> 200 4 Nages Messieurs Séries </li> </ul>`;

test("liveffn : liste des compétitions (dates, bassin, niveau)",()=>{
  assert.deepEqual(P.parseList(LIST),[{id:"95431",name:"7es Championnats de France U13",city:"CHOLET",startdate:"2026-12-17",enddate:"2026-12-19",course:"2",level:"N"},
    {id:"94841",name:"Meeting de Noël",city:"PORNIC",startdate:"2026-12-20",enddate:"2026-12-20",course:"1",level:"D"}]);
});
test("liveffn : engagés (nom composé, prénom composé, club, numéro FFN)",()=>{
  const a=P.parseParticipants(PARTS);
  assert.deepEqual(a[0],{id:"111",lastname:"De La Tour",firstname:"Marie-Anne",yob:2011,nation:"SUI",clubid:"9001",clubname:"LAUSANNE AQUATIQUE"});
  assert.equal(a[1].firstname,"Léo");
});
test("liveffn : épreuve (un tableau par tour, passages, qualification, forfait)",()=>{
  const t=P.parseEpreuve(EP);assert.deepEqual(t.map(x=>[x.round,x.cat,x.date,x.time,x.rows.length]),[["Finale A 14 ans","14 ans","2026-12-08","17:11",2],["Séries","","2026-12-08","09:37",2]]);
  assert.deepEqual(t[1].rows[0].splits,{50:"26.20",100:"55.90"});assert.equal(t[1].rows[0].swimtime,"55.90");assert.equal(t[1].rows[0].qual,"QFA");assert.equal(t[1].rows[0].points,1300);
  assert.equal(t[1].rows[1].status,"6");assert.equal(t[1].rows[1].place,0);
});
test("liveffn : source au format swimrankings (épreuves, catégorie de finale, fiche du nageur, classement, médaille de finale)",async()=>{
  const pages={"liste_live.php":LIST,"liste_live.php?page=recemment_termine":"","resultats.php?competition=95431&langue=fra":IDX,"programme.php?competition=95431&langue=fra":PROG,
    "liste_entree.php?competition=95431&langue=fra&go=detail&action=participant":PARTS,"resultats.php?competition=95431&langue=fra&go=epreuve&epreuve=82":EP,
    "resultats.php?competition=95431&langue=fra&go=detail&action=participant&iuf=111":ATH,"liste_entree.php?competition=95431&langue=fra&go=detail&action=participant&iuf=111":ENT};
  const asked=[],S=P.source(async p=>{asked.push(p);if(!(p in pages))throw new Error("404 "+p);return pages[p]},()=>"2026-12-18");
  const ms=await S.meets();assert.equal(ms[0].id,"ffn:95431");
  const main=await S.file("95431","main");assert.equal(main.course,"2");assert.equal(main.status,3);
  const ev=await S.file("95431","events");
  assert.deepEqual(Object.keys(ev).sort(),["82-finale-a-14-ans","82-series","p-200-4-nages-messieurs-series"],"relais écartés ; course du programme sans résultat gardée");
  assert.equal(ev["82-series"].round,"2","séries suivies d'une finale");assert.equal(ev["82-finale-a-14-ans"].round,"8");assert.equal(ev["p-200-4-nages-messieurs-series"].date,"2026-12-09");
  assert.deepEqual(await S.file("95431","agegroups"),{"82-finale-a-14-ans":{id:"82-finale-a-14-ans",name:"14 ans"}});
  const f=await S.file("95431","athletes/111");
  assert.deepEqual(f.results.map(r=>[r.eventid,r.place,r.swimtime,r.medal,r.qualcode]),[["82-finale-a-14-ans",2,"56.10",2,""],["82-series",1,"55.90","","A"]]);
  assert.deepEqual(f.entries.map(e=>e.eventid),["p-200-4-nages-messieurs-series"],"engagement pas encore nagé");
  assert.ok(!asked.some(p=>/epreuve=97/.test(p)),"page du relais non demandée");
  const r=await S.file("95431","results/82-series");assert.equal(r.agegroups[0].results.length,2);assert.equal(r.agegroups[0].results[1].status,"6");
  assert.equal(await S.file("95431","heats/82-series"),null);
});
test("liveffn : club choisi, fiches lues en parallèle : chaque page demandée une seule fois au relais (v57)",async()=>{
  const pages={"liste_live.php":LIST,"liste_live.php?page=recemment_termine":"","resultats.php?competition=95431&langue=fra":IDX,"programme.php?competition=95431&langue=fra":PROG,
    "resultats.php?competition=95431&langue=fra&go=epreuve&epreuve=82":EP,"resultats.php?competition=95431&langue=fra&go=detail&action=participant&iuf=111":ATH,
    "resultats.php?competition=95431&langue=fra&go=detail&action=participant&iuf=222":ATH.replace(/DE LA TOUR Marie-Anne/g,"DUPONT Léo")};
  const asked=[],S=P.source(async p=>{asked.push(p);await new Promise(r=>setTimeout(r,20));if(!(p in pages))throw new Error("404 "+p);return pages[p]},()=>"2026-12-18");
  const fs=await Promise.all(["111","222","111"].map(i=>S.file("95431","athletes/"+i)));
  assert.equal(fs[0].results.length,2);assert.deepEqual(fs[2],fs[0]);
  const n=p=>asked.filter(x=>x===p).length;
  for(const p of["resultats.php?competition=95431&langue=fra","programme.php?competition=95431&langue=fra","resultats.php?competition=95431&langue=fra&go=epreuve&epreuve=82"])assert.equal(n(p),1,p);
  /* Page en erreur : pas gardée, redemandée à l'appel suivant. */
  await S.file("95431","athletes/333");await S.file("95431","athletes/333");assert.equal(n("resultats.php?competition=95431&langue=fra&go=detail&action=participant&iuf=333"),2);
});
