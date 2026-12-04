/* Tests de paint (common.js), la mise à jour ciblée de l'affichage. Il faut un vrai navigateur : Playwright + Chromium.
   Sans Playwright installé, ces tests sont ignorés (les autres tournent). node --test depuis la racine. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
let chromium=null;try{({chromium}=require("playwright"))}catch(e){}
const COMMON=fs.readFileSync(path.join(__dirname,"..","common.js"),"utf8");

test("paint dans le navigateur",{skip:chromium?false:"Playwright absent"},async t=>{
  const browser=await chromium.launch();const page=await browser.newPage();
  await page.setContent("<!DOCTYPE html><body><div id=v></div></body>");await page.addScriptTag({content:COMMON});
  try{
    await t.test("même HTML : rien n'est touché",async()=>{
      assert.deepEqual(await page.evaluate(()=>{const v=document.getElementById("v"),H='<p class="a">x</p><div><b>1</b></div>';
        CU.paint(v,H);const n=v.firstChild;const again=CU.paint(v,H);return[again,v.firstChild===n,v.innerHTML===H]}),[false,true,true]);
    });
    await t.test("le résultat est identique à innerHTML, et les nœuds inchangés sont gardés",async()=>{
      const pairs=[
        ['<section><div class="r">A 52.10</div><div class="r">B 53.00</div></section>','<section><div class="r">A 52.10</div><div class="r">B 52.90 <span class="pill">PB</span></div></section>'],
        ['<p>1</p><p>2</p><p>3</p>','<p>1</p>'],
        ['<p>1</p>','<p>1</p><p>2</p><ul><li>a</li></ul>'],
        ['<div data-x="1" class="a">t</div>','<div class="b" aria-pressed="true">t</div>'],
        ['<div>texte<b>gras</b></div>','<div><i>autre</i>texte</div>'],
        ['','<p>vide avant</p>'],['<p>plein</p>',''],
        ['<button data-svday="2026-12-10" aria-pressed="true">mer.</button><button data-svday="2026-12-11" aria-pressed="false">jeu.</button>','<button data-svday="2026-12-10" aria-pressed="false">mer.</button><button data-svday="2026-12-11" aria-pressed="true">jeu.</button>']];
      for(const[a,b]of pairs){const r=await page.evaluate(([a,b])=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";CU.paint(v,a);
          CU.paint(v,b);const ref=document.createElement("div");ref.innerHTML=b;return{same:v.innerHTML===ref.innerHTML}},[a,b]);
        assert.equal(r.same,true,a+" → "+b)}
      const kept=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";
        CU.paint(v,'<section id=s1><div>A</div></section><section id=s2><div>B 53.00</div></section>');const s1=v.querySelector("#s1"),s2=v.querySelector("#s2");
        CU.paint(v,'<section id=s1><div>A</div></section><section id=s2><div>B 52.90</div></section>');return[v.querySelector("#s1")===s1,v.querySelector("#s2")===s2,s2.textContent]});
      assert.deepEqual(kept,[true,true,"B 52.90"]);
    });
    await t.test("champ de recherche en cours de saisie : valeur et focus gardés",async()=>{
      const r=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";
        CU.paint(v,'<input id="svQ" value=""><p>0 résultat</p>');const i=v.querySelector("#svQ");i.focus();i.value="curt";
        CU.paint(v,'<input id="svQ" value="cur"><p>3 résultats</p>');const j=v.querySelector("#svQ");return[j===i,j.value,document.activeElement===j,v.querySelector("p").textContent]});
      assert.deepEqual(r,[true,"curt",true,"3 résultats"]);
    });
    await t.test("liste déroulante : suit l'option choisie dans le nouveau HTML",async()=>{
      const r=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";const s=x=>`<select id="svMeet"><option value="1"${x===1?" selected":""}>A</option><option value="2"${x===2?" selected":""}>B</option></select>`;
        CU.paint(v,s(1));const a=v.querySelector("select").value;CU.paint(v,s(2));return[a,v.querySelector("select").value]});
      assert.deepEqual(r,["1","2"]);
    });
    await t.test("panneau <details> ouvert reste ouvert",async()=>{
      const r=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";
        CU.paint(v,'<details><summary>s</summary><p>1</p></details>');v.querySelector("details").open=true;
        CU.paint(v,'<details><summary>s</summary><p>2</p></details>');return[v.querySelector("details").open,v.querySelector("p").textContent]});
      assert.deepEqual(r,[true,"2"]);
    });
    await t.test("position de défilement gardée lors d'une actualisation",async()=>{
      const r=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);v.innerHTML="";
        const rows=n=>Array.from({length:200},(_,i)=>`<div style="height:40px">ligne ${i} ${i===150?n:""}</div>`).join("");
        CU.paint(v,rows("52.10"));window.scrollTo(0,5000);const y=window.scrollY;CU.paint(v,rows("52.00"));return[y,window.scrollY]});
      assert.equal(r[0],r[1]);assert.ok(r[0]>0);
    });
    await t.test("après un innerHTML direct, unpaint force la mise à jour",async()=>{
      const r=await page.evaluate(()=>{const v=document.getElementById("v");CU.unpaint(v);CU.paint(v,"<p>a</p>");v.innerHTML="<p>erreur</p>";CU.unpaint(v);CU.paint(v,"<p>a</p>");return v.innerHTML});
      assert.equal(r,"<p>a</p>");
    });
  }finally{await browser.close()}
});
