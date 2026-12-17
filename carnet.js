/* Carnet d'entraîneur — code principal (fiches nageurs, compétitions, tests, import Lenex), sorti tel quel de index.html en v32.
   Script classique (pas de module) : ses déclarations restent globales, partagées avec app.js et suivi.js comme avant. */
const STROKES={FREE:"NL",BACK:"Dos",BREAST:"Brasse",FLY:"Pap",MEDLEY:"4N"};
const STROKE_ORDER=["FREE","BACK","BREAST","FLY","MEDLEY"];
const STROKE_LONG={FREE:"Nage libre",BACK:"Dos",BREAST:"Brasse",FLY:"Papillon",MEDLEY:"4 nages"};
/* Temps de base AQUA en vigueur : SCM 2026 (01.09.2026–31.08.2027), LCM 2026 (01.01–31.12.2026), en centièmes. */
const BASE={"LCM|M|50|FREE":2091,"LCM|M|100|FREE":4640,"LCM|M|200|FREE":10200,"LCM|M|400|FREE":21996,"LCM|M|800|FREE":45212,"LCM|M|1500|FREE":87067,"LCM|M|50|BACK":2355,"LCM|M|100|BACK":5160,"LCM|M|200|BACK":11192,"LCM|M|50|BREAST":2595,"LCM|M|100|BREAST":5688,"LCM|M|200|BREAST":12548,"LCM|M|50|FLY":2227,"LCM|M|100|FLY":4945,"LCM|M|200|FLY":11034,"LCM|M|200|MEDLEY":11269,"LCM|M|400|MEDLEY":24250,"LCM|F|50|FREE":2361,"LCM|F|100|FREE":5171,"LCM|F|200|FREE":11223,"LCM|F|400|FREE":23418,"LCM|F|800|FREE":48412,"LCM|F|1500|FREE":92048,"LCM|F|50|BACK":2686,"LCM|F|100|BACK":5713,"LCM|F|200|BACK":12314,"LCM|F|50|BREAST":2916,"LCM|F|100|BREAST":6413,"LCM|F|200|BREAST":13755,"LCM|F|50|FLY":2443,"LCM|F|100|FLY":5460,"LCM|F|200|FLY":12181,"LCM|F|200|MEDLEY":12570,"LCM|F|400|MEDLEY":26365,"SCM|M|50|FREE":1990,"SCM|F|50|FREE":2283,"SCM|M|100|FREE":4484,"SCM|F|100|FREE":4993,"SCM|M|200|FREE":9861,"SCM|F|200|FREE":10936,"SCM|M|400|FREE":21225,"SCM|F|400|FREE":23025,"SCM|M|800|FREE":44046,"SCM|F|800|FREE":47400,"SCM|M|1500|FREE":84688,"SCM|F|1500|FREE":90824,"SCM|M|50|BACK":2211,"SCM|F|50|BACK":2523,"SCM|M|100|BACK":4816,"SCM|F|100|BACK":5402,"SCM|M|200|BACK":10512,"SCM|F|200|BACK":11733,"SCM|M|50|BREAST":2495,"SCM|F|50|BREAST":2837,"SCM|M|100|BREAST":5528,"SCM|F|100|BREAST":6236,"SCM|M|200|BREAST":11952,"SCM|F|200|BREAST":13250,"SCM|M|50|FLY":2132,"SCM|F|50|FLY":2372,"SCM|M|100|FLY":4768,"SCM|F|100|FLY":5271,"SCM|M|200|FLY":10685,"SCM|F|200|FLY":11932,"SCM|M|100|MEDLEY":4928,"SCM|F|100|MEDLEY":5511,"SCM|M|200|MEDLEY":10888,"SCM|F|200|MEDLEY":12163,"SCM|M|400|MEDLEY":23481,"SCM|F|400|MEDLEY":25548};
function aquaPts(g,c,d,s,t){const b=BASE[`${c}|${g}|${d}|${s}`];return b&&t?Math.floor(1000*Math.pow(b/t,3)):0}
const S={athletes:{},swims:[],pb:{},mine:null,prefs:null,sel:null,course:"SCM",period:"season",sort:"event",view:"comp",open:null,db:null};
try{const v=JSON.parse(localStorage.getItem("ct-ui")||"{}");Object.assign(S,{course:v.course||S.course,period:v.period||S.period,sort:v.sort||S.sort,sel:v.sel||null})}catch(e){}
function saveUi(){try{localStorage.setItem("ct-ui",JSON.stringify({course:S.course,period:S.period,sort:S.sort,sel:S.sel}))}catch(e){}}

const $=id=>document.getElementById(id);
const esc=CU.h;
const slug=s=>(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const fmt=CU.tf;
function fmtDate(d){if(!d)return"";const[y,m,dd]=d.split("-");return`${dd}.${m}.${y}`}
const evName=(d,s)=>`${d} ${STROKES[s]||s}`;
const evKey=r=>r.d+"-"+r.s;
function evSortKey(k){const[d,s]=k.split("-");return STROKE_ORDER.indexOf(s)*10000+ +d}

function today(){return new Date()}
function seasonStart(){const t=today(),y=t.getMonth()>=7?t.getFullYear():t.getFullYear()-1;return`${y}-08-01`}
function seasonLabel(){const y=+seasonStart().slice(0,4);return`${String(y).slice(2)}/${String(y+1).slice(2)}`}
function periodRange(p){const ss=seasonStart(),y=+ss.slice(0,4);
  if(p==="season")return[ss,"9999"];if(p==="prev")return[`${y-1}-08-01`,ss];
  if(p==="2y"){const t=today();t.setFullYear(t.getFullYear()-2);return[t.toISOString().slice(0,10),"9999"]}return["0000","9999"]}
$("seasonBtn").textContent="Saison "+seasonLabel();
{const y=+seasonStart().slice(0,4);$("prevBtn").textContent=`Saison ${String(y-1).slice(2)}/${String(y).slice(2)}`}

/* ---------- données dérivées ---------- */
function racesOf(key){
  const out=[];
  for(const sw of S.swims){if(sw.athlete!==key)continue;
    for(const r of sw.results||[])out.push({...r,meet:sw.meet})}
  return out;
}
const valid=r=>r.t!=null&&!r.st;
function filtered(races){const[from,to]=periodRange(S.period);return races.filter(r=>r.c===S.course&&r.date>=from&&r.date<to)}
function bests(races){
  const m={};
  for(const r of races){if(!valid(r))continue;const k=evKey(r);if(!m[k]||r.t<m[k].t||(r.t===m[k].t&&r.date<m[k].date))m[k]=r}
  return m;
}
/* Un temps de passage devient le meilleur temps d'une épreuve s'il bat une course complète de cette épreuve (même bassin, même période).
   Exclus : le 4 nages (un passage n'est pas un 4 nages complet) et un passage suspect, dont un partiel voisin s'écarte de plus de 20 % de l'allure médiane (touche manquée). */
function splitBests(races,b,g){
  for(const r of races){if(!valid(r)||r.s==="MEDLEY"||!r.sp||!r.sp.length)continue;
    const pts=[[0,0],...r.sp.filter(x=>x[0]<r.d&&x[1]!=null).sort((x,y)=>x[0]-y[0]),[r.d,r.t]];
    const pace=pts.slice(1).map((x,i)=>(x[1]-pts[i][1])/(x[0]-pts[i][0]));
    const med=[...pace].sort((x,y)=>x-y)[Math.floor(pace.length/2)],ok=v=>v>=med*.8&&v<=med*1.2;
    for(let i=1;i<pts.length-1;i++){const[d,t]=pts[i],k=d+"-"+r.s,cur=b[k];
      if(!cur||t>=cur.t||!ok(pace[i-1])||!ok(pace[i]))continue;
      b[k]={...r,d,t,p:aquaPts(g,r.c,d,r.s,t)||0,sp:r.sp.filter(x=>x[0]<d),fromSplit:r.d,src:r}}}
  return b}
/* Collection "pb" : meilleurs temps relevés une fois sur swimrankings, { athlete, swrid, fetched, rows:[{d,s,c,t,date,city,meet}] }.
   Ils complètent les courses du carnet sans en faire partie : ils ne comptent que s'ils sont strictement meilleurs ou si l'épreuve manque. */
/* Source d'un meilleur temps "pb" : relevé sur swimrankings, ou importé de l'appli d'engagements (historique Team Manager). */
const pbSrc=a=>S.pb[a]&&S.pb[a].source==="engagements"?"Team Manager":"swimrankings";
function pbBests(b,a,keep){const g=(S.athletes[a]||{}).gender;
  for(const x of(S.pb[a]&&S.pb[a].rows)||[]){if(!keep(x))continue;const k=x.d+"-"+x.s;
    if(!b[k]||x.t<b[k].t)b[k]={...x,r:"",st:"",sp:[],p:aquaPts(g,x.c,x.d,x.s,x.t)||0,fromPb:true,pbSrc:pbSrc(a),meet:{key:"pb:"+x.date,name:x.meet||pbSrc(a),city:x.city||"",course:x.c,date:x.date}}}
  return b}
function maxPts(races){let b=null;for(const r of races)if(valid(r)&&(!b||r.p>b.p))b=r;return b}
function age(birth,date){if(!birth)return null;return +date.slice(0,4)-+birth.slice(0,4)}

/* ---------- rendu : liste ---------- */
/* Groupes du club et « mes nageurs » : common.js (CU.grpOf, CU.myKeys). */
const{ELITE,ESPOIR,grpOf}=CU;
/* Profil de l'entraîneur connecté (Store.profile) : l'admin a tout ; un entraîneur n'a ni Tests ni import Lenex. */
function isAdmin(){return typeof Store==="undefined"||!Store.profile||Store.profile().role==="admin"}
/* Mes nageurs (clés). Sans follow/mine : comportement v39 sur l'appareil admin, aucun nageur chez un entraîneur (il choisit ses groupes). */
function myKeys(){return CU.myKeys(S.athletes,S.mine,isAdmin())}
/* Mes nageurs par groupe : { <groupe choisi>:[[clé, fiche]…], …, Autres:[…] }, dans l'ordre des groupes choisis. */
function rosterList(){
  const groups={};for(const g of CU.myGroups(S.mine))groups[g]=[];
  for(const k of myKeys()){const a=S.athletes[k];(groups[grpOf(a)]||groups.Autres).push([k,a])}
  for(const g in groups)groups[g].sort((x,y)=>x[1].last.localeCompare(y[1].last,"fr"));
  return groups;
}
const rosterFlat=()=>Object.values(rosterList()).flat();
function renderSide(){
  const groups=rosterList();let html="",opts="";
  for(const[g,list]of Object.entries(groups)){if(!list.length)continue;
    html+=`<div class="grp">${esc(g)}</div>`;opts+=`<optgroup label="${esc(g)}">`;
    for(const[k,a]of list){const best=maxPts(filtered(racesOf(k)))||S.pb[k];
      html+=`<button class="sw${best?"":" empty"}" data-k="${esc(k)}" aria-current="${k===S.sel}"><span>${esc(a.first)} ${esc(a.last)}</span></button>`;
      opts+=`<option value="${esc(k)}"${k===S.sel?" selected":""}>${esc(a.first)} ${esc(a.last)}</option>`}
    opts+="</optgroup>"}
  $("side").innerHTML=html;$("athSelect").innerHTML=opts;
}
$("side").addEventListener("click",e=>{const b=e.target.closest(".sw");if(b){S.sel=b.dataset.k;S.open=null;saveUi();render()}});
$("athSelect").addEventListener("change",e=>{S.sel=e.target.value;S.open=null;saveUi();render()});

/* ---------- rendu : fiche nageur ---------- */
function renderAth(){
  const a=S.athletes[S.sel];
  if(!a){$("athBody").innerHTML=`<div class="card empty-state"><b>Aucun nageur sélectionné</b>Choisis un nageur dans la liste.</div>`;return}
  const all=racesOf(S.sel),races=filtered(all),[pFrom,pTo]=periodRange(S.period),b=pbBests(splitBests(races,bests(races),a.gender),S.sel,x=>x.c===S.course&&x.date>=pFrom&&x.date<pTo);
  const keys=Object.keys(b);
  if(S.sort==="points")keys.sort((x,y)=>b[y].p-b[x].p);else keys.sort((x,y)=>evSortKey(x)-evSortKey(y));
  const top=maxPts([...races,...Object.values(b)]),nMeets=new Set(races.map(r=>r.meet.key)).size;
  const sr=a.swrid?`<a href="https://www.swimrankings.net/index.php?page=athleteDetail&athleteId=${esc(a.swrid)}" target="_blank" rel="noopener">swimrankings ↗</a>`:"";
  const ageNow=a.birth?`${a.birth.slice(0,4)} · ${today().getFullYear()-+a.birth.slice(0,4)} ans cette année`:"année de naissance inconnue";
  let html=`<div class="ahead"><div><h2>${esc(a.first)} ${esc(a.last)}</h2>
    <div class="meta"><span>${esc(grpOf(a))}</span><span>${ageNow}</span>${sr}</div></div>
    <div class="kpis"><div class="kpi"><b>${top?top.p:"—"}</b><span>Meilleurs pts</span></div>
    <div class="kpi"><b>${top?evName(top.d,top.s):"—"}</b><span>Meilleure course</span></div>
    <div class="kpi"><b>${races.filter(valid).length}</b><span>Courses · ${nMeets} compét.</span></div></div></div>`;
  if(!all.length&&!keys.length){html+=`<div class="card empty-state"><b>Aucun résultat importé</b>Les temps de ${esc(a.first)} apparaîtront après l'import d'un Lenex où il ou elle a nagé.</div>`;$("athBody").innerHTML=html;return}
  if(!keys.length){html+=`<div class="card empty-state"><b>Aucun temps pour ce filtre</b>Pas de course en ${S.course==="SCM"?"25 m":"50 m"} sur la période choisie. Essaie l'autre bassin ou « À vie ».</div>`;$("athBody").innerHTML=html;return}
  const maxP=Math.max(...keys.map(k=>b[k].p),1);
  html+=`<section><h3 class="sh">Meilleurs temps</h3><div class="card tblwrap"><table><thead><tr><th>Épreuve</th><th class="r">Temps</th><th>Points</th><th>Date</th><th class="hide-sm">Compétition</th><th class="hide-sm">Lieu</th><th></th></tr></thead><tbody>`;
  for(const k of keys){const r=b[k],open=S.open===k;
    html+=`<tr class="row${open?" open":""}" data-ev="${k}" tabindex="0" aria-expanded="${open}"><td class="ev">${evName(r.d,r.s)}${r.fromSplit?`<div class="muted" style="font-size:12px;font-weight:400">passage du ${r.fromSplit}</div>`:r.fromPb?`<div class="muted" style="font-size:12px;font-weight:400">${esc(r.pbSrc||"swimrankings")}</div>`:""}</td><td class="r time">${fmt(r.t)}</td>
      <td><span class="ptsbar"><span class="num">${r.p||"—"}</span><i style="width:${Math.round(60*r.p/maxP)}px"></i></span></td>
      <td>${fmtDate(r.date)}</td><td class="hide-sm">${esc(r.meet.name)}</td><td class="hide-sm muted">${esc(r.meet.city)}</td><td class="chev">›</td></tr>`;
    if(open)html+=`<tr class="detail"><td colspan="7">${detail(r,[...races.filter(x=>evKey(x)===k),...(r.fromSplit||r.fromPb?[r]:[])])}</td></tr>`}
  html+=`</tbody></table></div><div class="legend">Clique une épreuve pour voir les temps de passage et toutes les courses de la période. Points AQUA (ex-FINA) au barème en vigueur : 25 m 2026-27, 50 m 2026. Historique Team Manager recalculé sur ce même barème.</div></section>`;
  html+=recent(races,b);
  $("athBody").innerHTML=html;
}
function detail(r,hist){
  let sp="";
  if(r.sp&&r.sp.length){
    const pts=[...r.sp.filter(x=>x[0]<r.d),[r.d,r.t]];let prevD=0,prevT=0;const rows=[];
    for(const[d,t]of pts){const seg=t-prevT,len=d-prevD;rows.push({d,t,seg,len,per50:seg/(len/50)});prevD=d;prevT=t}
    const p=rows.map(x=>x.per50),mn=Math.min(...p),mx=Math.max(...p),med=[...p].sort((a,b)=>a-b)[Math.floor(p.length/2)];
    sp=`<table class="splits"><thead><tr><th>Dist.</th><th class="r">Passage</th><th class="r">Partiel</th><th>Allure /50</th></tr></thead><tbody>`+
      rows.map(x=>`<tr><td>${x.d} m</td><td class="r">${fmt(x.t)}</td><td class="r">${fmt(x.seg)}${x.len!==50?` <span class="muted">(${x.len})</span>`:""}</td>
      <td style="width:42%"><span class="pace${x.per50>med*1.03?" slow":""}" style="width:${mx===mn?100:Math.round(35+65*(x.per50-mn)/(mx-mn))}%" title="${fmt(Math.round(x.per50))} /50"></span></td></tr>`).join("")+
      `</tbody></table><div class="legend">Barre plus longue = segment plus lent (ramené au 50 m). Orange : plus de 3 % au-dessus de l'allure médiane.</div>`;
  }else sp=`<p class="muted">Pas de temps de passage dans le Lenex pour cette course.</p>`;
  const h=[...hist].sort((a,b)=>a.date.localeCompare(b.date));
  const rows=h.slice().sort((a,b)=>(valid(a)?a.t:1e9)-(valid(b)?b.t:1e9)).map(x=>{const n=x.fromSplit||x.fromPb?null:noteFor(S.sel,x);return`<tr${n?' class="hasnote"':""}><td>${fmtDate(x.date)}</td><td class="r">${x.st?`<span class="pill dq">${esc(x.st)}</span>`:fmt(x.t)}</td><td class="r">${x.p||""}</td><td class="muted">${esc(x.meet.city)}${x.r&&x.r!=="TIM"?" · "+esc(roundName(x.r)):""}${x.fromSplit?` · passage du ${x.fromSplit}`:x.fromPb?(x.pbSrc==="Team Manager"?`${x.meet.city?"":esc(x.meet.name)} · Team Manager`:" · swimrankings"):""}${x.relay?" · 1er relais":""}${LIVE.spLine({...x})}</td></tr>${n?`<tr class="nrow"><td></td><td colspan="3">${noteLine(n)}</td></tr>`:""}`}).join("");
  return `<div class="dgrid"><div><h4>Temps de passage · ${fmt(r.t)} (${fmtDate(r.date)})</h4>${sp}</div>
    <div><h4>Toutes les courses (${h.length})</h4>${chart(h.filter(valid))}<table class="splits"><tbody>${rows}</tbody></table></div></div>`;
}
function roundName(r){return{PRE:"séries",SEM:"demi",FIN:"finale",FHT:"séries",TIM:"",SOP:"barrage",SOS:"barrage"}[r]||r}
function chart(h){
  if(h.length<2)return"";
  const W=320,H=110,P={l:44,r:10,t:10,b:20};const ts=h.map(x=>x.t),mn=Math.min(...ts),mx=Math.max(...ts),span=Math.max(mx-mn,1);
  const d0=Date.parse(h[0].date),d1=Date.parse(h[h.length-1].date),ds=Math.max(d1-d0,1);
  const X=d=>P.l+(W-P.l-P.r)*(Date.parse(d)-d0)/ds,Y=t=>P.t+(H-P.t-P.b)*(t-mn)/span;
  const path=h.map((x,i)=>(i?"L":"M")+X(x.date).toFixed(1)+","+Y(x.t).toFixed(1)).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;margin-bottom:6px" role="img" aria-label="Progression des temps">
   <line x1="${P.l}" x2="${W-P.r}" y1="${Y(mn)}" y2="${Y(mn)}" stroke="var(--line)"/><line x1="${P.l}" x2="${W-P.r}" y1="${Y(mx)}" y2="${Y(mx)}" stroke="var(--line)"/>
   <text x="${P.l-6}" y="${Y(mn)+4}" text-anchor="end">${fmt(mn)}</text><text x="${P.l-6}" y="${Y(mx)+4}" text-anchor="end">${fmt(mx)}</text>
   <text x="${P.l}" y="${H-4}">${fmtDate(h[0].date)}</text><text x="${W-P.r}" y="${H-4}" text-anchor="end">${fmtDate(h[h.length-1].date)}</text>
   <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2"/>
   ${h.map(x=>`<circle cx="${X(x.date).toFixed(1)}" cy="${Y(x.t).toFixed(1)}" r="${x.t===mn?4:2.5}" fill="${x.t===mn?"var(--good)":"var(--accent)"}"/>`).join("")}</svg>
   <div class="legend" style="margin-top:0">Plus haut = plus rapide. Point vert : meilleur temps.</div>`;
}
function recent(races,b){
  const byMeet={};for(const r of races)(byMeet[r.meet.key]=byMeet[r.meet.key]||{meet:r.meet,rs:[]}).rs.push(r);
  const meets=Object.values(byMeet).sort((x,y)=>y.meet.date.localeCompare(x.meet.date)).slice(0,6);
  let h=`<section><h3 class="sh">Courses par compétition</h3><div class="card tblwrap"><table><thead><tr><th>Date</th><th>Épreuve</th><th class="r">Temps</th><th class="r">Points</th><th></th></tr></thead><tbody>`;
  for(const m of meets){
    h+=`<tr><td colspan="5" style="background:var(--sunk);font-weight:600">${esc(m.meet.name)} <span class="muted" style="font-weight:400">· ${esc(m.meet.city)} · ${fmtDate(m.meet.date)}</span></td></tr>`;
    const used=new Set();
    for(const r of m.rs.sort((x,y)=>evSortKey(evKey(x))-evSortKey(evKey(y)))){const pb=valid(r)&&b[evKey(r)]===r,n=noteFor(S.sel,r);if(n)used.add(n);
      h+=`<tr${n?' class="hasnote"':""}><td class="muted">${fmtDate(r.date)}</td><td class="ev">${evName(r.d,r.s)}${r.r&&r.r!=="TIM"?` <span class="muted">${roundName(r.r)}</span>`:""}${r.relay?` <span class="muted">1er relais</span>`:""}</td><td class="r time">${r.st?`<span class="pill dq">${esc(r.st)}</span>`:fmt(r.t)}</td><td class="r">${r.p||""}</td><td>${pb?'<span class="pill">MT</span>':""}${Object.values(b).filter(x=>x.src===r).sort((x,y)=>x.d-y.d).map(x=>`<span class="pill" style="margin-left:4px">MT ${x.d} : ${fmt(x.t)}</span>`).join("")}</td></tr>${LIVE.spLine(r)?`<tr class="nrow"><td></td><td colspan="4">${LIVE.spLine(r)}</td></tr>`:""}`;
      if(n)h+=`<tr class="nrow"><td></td><td colspan="4">${noteLine(n)}</td></tr>`}
    /* Notes sans résultat rattaché : relais, forfaits, ou compétition dont le Lenex des résultats n'a pas la même date. */
    const to=addDays(m.meet.date,5);
    for(const n of Object.values(C.notes))if(n.a===S.sel&&!used.has(n)&&n.date>=m.meet.date&&n.date<=to&&(n.relay||!m.rs.some(r=>noteFor(S.sel,r)===n)))
      h+=`<tr class="nrow"><td class="muted">${fmtDate(n.date)}</td><td colspan="4"><b>${esc(n.ev||evName(n.d,n.s))}</b>${n.t?` <span class="time">${fmt(n.t)}</span>`:""} ${noteLine(n)}</td></tr>`}
  return h+`</tbody></table></div><div class="legend">MT = meilleur temps de la période sélectionnée. 6 compétitions les plus récentes. Les étiquettes et notes viennent de l'onglet Compétition.</div></section>`;
}
$("athBody").addEventListener("click",e=>{const tr=e.target.closest(".row");if(!tr)return;S.open=S.open===tr.dataset.ev?null:tr.dataset.ev;renderAth()});
$("athBody").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("row")){e.preventDefault();e.target.click()}});

/* ---------- tests d'entraînement ----------
   Collection "tests" : un document par séance et par type de test, id = AAAA-MM-JJ__type.
   { date, type: "s25"|"t400"|"t600", course: "SCM"|"LCM", note, entries: { <nageur>: { champ: valeur } } }
   s25 : FLY_eau, FLY_plot, BACK_eau, BACK_plot, BREAST_…, FREE_… (centièmes)
   t400 : r1..r4 (centièmes), a1..a4, p1..p4, b1..b4 = passages au 100, 200, 300 (cumulés depuis le départ du 400, centièmes ; a, b depuis v60), h1..h4 (FC), l1..l4 (lactate, ancien)   ·   t600 : s1 = passage 200, s2 = passage 400, t = temps final 600 (centièmes, cumulés) */
const TTYPES={s25:"25 m sprint",t400:"4 × 400 NL",t600:"600 NL régulier"};
/* 600 : trois 200 tirés des passages cumulés ; régularité = écart entre le 200 le plus rapide et le plus lent. */
function laps600(e){return[e.s1||null,e.s1&&e.s2?e.s2-e.s1:null,e.s2&&e.t?e.t-e.s2:null]}
function spread600(e){const l=laps600(e);return l.every(Boolean)?Math.max(...l)-Math.min(...l):null}
/* 600 : passages cumulés à chaque 100 m. c1, c3, c5 (v59) s'ajoutent à s1 (200), s2 (400) et t (600) : les anciens tests restent lisibles.
   Sans temps du 600, le test est non terminé : allure et écarts sur la distance nagée, pas de comparaison ni de profil. */
const P600=[[100,"c1"],[200,"s1"],[300,"c3"],[400,"s2"],[500,"c5"],[600,"t"]];
function segs(e,P){let pd=0,pt=0;return P.filter(([,f])=>e[f]).map(([d,f])=>{const g={d:d-pd,t:e[f]-pt};pd=d;pt=e[f];return g})}
const segs600=e=>segs(e,P600);
/* 4 × 400 : passages du 400 n° i. Le 100 le plus rapide et le plus lent parmi les 100 chronométrés (au moins deux). */
const P400=i=>[[100,"a"+i],[200,"p"+i],[300,"b"+i],[400,"r"+i]];
function range100(e,i){const v=segs(e,P400(i)).filter(g=>g.d===100).map(g=>g.t);return v.length>1?`100 rapide ${fmt(Math.min(...v))}<br>100 lent ${fmt(Math.max(...v))}`:""}
function done600(e){const p=P600.filter(([,f])=>e[f]).at(-1);return p?{d:p[0],t:e[p[1]]}:null}
/* Écart max–min des tranches si elles ont toutes la même longueur (les 100, sinon les 200). */
function spreadSeg(e){const g=segs600(e);return g.length>1&&g.every(x=>x.d===g[0].d)?{d:g[0].d,v:Math.max(...g.map(x=>x.t))-Math.min(...g.map(x=>x.t))}:null}
function tranchesHtml(e){const g=segs600(e),uni=g.every(x=>x.d===g[0]?.d),first={};
  return g.map(x=>{const r=first[x.d]??=x.t;return`<span class="nw">${uni?"":`<span class="muted">${x.d} m</span> `}${fmt(x.t)}${x!==g.find(y=>y.d===x.d)?" "+dSpan(x.t-r,true):""}</span>`}).join(" · ")}
const sp600Span=sp=>sp?spreadSpan(sp.v,sp.d):"";
function speed600(e){const d=done600(e);return d?`${pace100(d.t,d.d)} /100${d.d<600?` <span class="muted">sur ${d.d} m</span>`:""}`:""}
const unfinished600=e=>{const d=done600(e);return d&&d.d<600?`<span class="pill" style="color:var(--muted);background:var(--sunk)">non terminé · ${d.d} m</span>`:""};
function calc600(e){const g=segs600(e);return[g.length?`<span class="muted">Tranches :</span> `+tranchesHtml(e):"",spreadSeg(e)&&"écart "+sp600Span(spreadSeg(e)),speed600(e),unfinished600(e)].filter(Boolean).join(" · ")}
function spreadSpan(d,dist=200){if(d==null)return"";const k=dist/200,c=d<=200*k?"var(--good)":d<=500*k?"var(--fg)":"var(--lane)";return`<span class="dlt" style="color:${c}">${fmt(d)}</span>`}
const T25=[["FLY","Pap"],["BACK","Dos"],["BREAST","Brasse"],["FREE","NL"]];
const T={sessions:[],cur:null,group:"all",hist:null,showLac:true,confirmDel:false,status:""};
try{Object.assign(T,JSON.parse(localStorage.getItem("ct-tests")||"{}"),{sessions:[],confirmDel:false,status:""})}catch(e){}
if(T.group==="Elite")T.group="Regio Élite";else if(T.group==="Espoir")T.group="Regio Espoir";
function saveT(){try{localStorage.setItem("ct-tests",JSON.stringify({cur:T.cur,group:T.group,hist:T.hist,showLac:T.showLac,mode:T.mode,rtype:T.rtype,n25:T.n25,p400:T.p400,p25:T.p25,p600:T.p600}))}catch(e){}}
function parseTime(s){
  s=String(s).trim().replace(/,/g,".").replace(/'/g,":");if(!s)return null;let m;
  if((m=s.match(/^(\d+)[:.](\d{1,2})\.(\d{1,2})$/)))return(+m[1]*60+ +m[2])*100+ +m[3].padEnd(2,"0");
  if((m=s.match(/^(\d+):(\d{1,2})$/)))return(+m[1]*60+ +m[2])*100;
  if((m=s.match(/^(\d+)(?:\.(\d{1,2}))?$/)))return +m[1]*100+ +(m[2]||"0").padEnd(2,"0");
  return NaN;
}
const pace100=(cs,dist)=>cs?fmt(Math.round(cs*100/dist)):"";
function fieldKind(f){return/^[lh]\d$/.test(f)?(f[0]==="l"?"lac":"hr"):"time"}
function parseField(f,v){v=String(v).trim();if(!v)return null;const k=fieldKind(f);
  if(k==="time"){const t=parseTime(v);if(!(t>0))return NaN;
    if(/^r\d$/.test(f))return t>=18000&&t<=60000?t:NaN;   // 400 : entre 3:00 et 10:00
    if(/^p\d$/.test(f))return t>=8000&&t<=30000?t:NaN;    // passage au 200 d'un 400 : entre 1:20 et 5:00
    if(/^a\d$/.test(f))return t>=4000&&t<=15000?t:NaN;    // passage au 100 : entre 0:40 et 2:30
    if(/^b\d$/.test(f))return t>=12000&&t<=45000?t:NaN;   // passage au 300 : entre 2:00 et 7:30
    const d=P600.find(([,g])=>g===f)?.[0];if(d)return t>=d*50&&t<=d*150?t:NaN; // 600, passage à d m : entre 0,5 et 1,5 s par mètre
    return t>=800&&t<=6000?t:NaN}                          // 25 m : entre 8 et 60 s
  const n=+v.replace(",",".");if(k==="lac")return n>=0&&n<=30?Math.round(n*10)/10:NaN;return Number.isInteger(n)&&n>=40&&n<=230?n:NaN}
function showField(f,v){if(v==null)return"";return fieldKind(f)==="time"?fmt(v):String(v)}
const writeQ={};
function writeEntry(docId,k,f,v){
  const run=()=>S.db.collection("tests").doc(docId).update({entries:{[k]:{[f]:v}}});
  writeQ[docId]=(writeQ[docId]||Promise.resolve()).then(run).then(()=>setStatus("Enregistré"),err=>setStatus("Échec de l'enregistrement ("+(err.code||"erreur")+"). Ressaisis la valeur.",true));
}
function setStatus(t,bad){T.status=t;const el=$("tStatus");if(el){el.textContent=t;el.className="msg"+(bad?" err":"")}}
/* « Tous » : le groupe qui fait d'habitude ce test d'abord (4 × 400 = Espoir, 600 = Élite, comme le profil vitesse / endurance). */
function testRoster(type){const g=rosterList(),o=type==="t400"?[ESPOIR,ELITE]:[ELITE,ESPOIR];return(T.group==="all"?[...g[o[0]],...g[o[1]],...g.Autres]:g[T.group]||[])}
const narrow=()=>matchMedia("(max-width:640px)").matches;
/* Écarts : négatif = plus rapide (vert), positif = plus lent (orange). */
function dSpan(d,small){if(d==null||Number.isNaN(d))return"";const c=d<0?"var(--good)":d>0?"var(--lane)":"var(--muted)";
  return`<span class="dlt" style="color:${c}${small?";font-size:11px":""}">${d<0?"−":d>0?"+":"±"}${fmt(Math.abs(d))}</span>`}
/* Progression d'un 400 au suivant : ▼ = plus rapide (vert, attendu dans un test progressif), ▲ = plus lent (orange). */
function stepSpan(prev,cur,small){const g=prev-cur,c=g>0?"var(--good)":g<0?"var(--lane)":"var(--muted)";
  return`<span class="dlt" style="color:${c}${small?";font-size:11px":""}">${g>0?"▼ ":g<0?"▲ ":"= "}${g?fmt(Math.abs(g)):""}</span>`}
/* Passage au 200 d'un 400 (p1..p4, cumulé) : 1er 200 / 2e 200 et écart. Négatif (vert) = 2e 200 plus rapide, 400 progressif. */
function half400(e,i){const p=e["p"+i],t=e["r"+i];if(!p||!t||p>=t)return"";return`200 : ${fmt(p)} / ${fmt(t-p)} ${dSpan(t-2*p,true)}`}
function repCalc(e,i){const t=e["r"+i];if(!t)return"";const p=e["r"+(i-1)],hf=half400(e,i);
  const rg=range100(e,i);
  return`${pace100(t,400)} /100${i>1&&p?" · "+stepSpan(p,t,true):""}${rg?`<br>${rg}`:hf?`<br>${hf}`:""}${i===4&&e.r1&&narrow()?`<br>1→4 : ${stepSpan(e.r1,t,true)}`:""}`}
const modeBar=()=>`<span class="seg" role="group" aria-label="Mode"><button data-tm="entry" aria-pressed="${T.mode!=="results"}">Saisie</button><button data-tm="results" aria-pressed="${T.mode==="results"}">Résultats</button></span>`;
const groupBar=()=>`<span><label class="l">Groupe</label><span class="seg" role="group" aria-label="Groupe">${[["all","Tous"],[ELITE,ELITE],[ESPOIR,ESPOIR]].map(([k,l])=>`<button data-tg="${k}" aria-pressed="${T.group===k}">${l}</button>`).join("")}</span></span>`;
/* Indicateurs du 4 × 400 progressif : dernier 400 (capacité), accélération 1→4 (étagement), paliers (régularité). */
const STEP_MIN=100;
const mean4=e=>[1,2,3,4].every(i=>e?.["r"+i])?(e.r1+e.r2+e.r3+e.r4)/4:null;
const avgOf=a=>{a=a.filter(x=>x!=null);return a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null}; // 1 s : en dessous, deux 400 sont considérés comme nagés à la même allure
function paliers(e){if(![1,2,3,4].every(i=>e["r"+i]))return null;return[1,2,3].filter(i=>e["r"+i]-e["r"+(i+1)]>=STEP_MIN).length}
function palierSpan(e){const n=paliers(e);if(n==null)return'<span class="muted">—</span>';return`<span class="dlt" style="color:${n===3?"var(--good)":"var(--lane)"}">${n}/3</span>`}
function profileSvg(a,b){const vals=[...a,...b].filter(Boolean);if(vals.length<2)return"";const mn=Math.min(...vals),mx=Math.max(...vals),sp=Math.max(mx-mn,1);
  const n=Math.max(a.length,b.length),W=110,H=38,X=i=>6+i*(W-12)/(n-1),Y=t=>4+(H-8)*(t-mn)/sp;
  const line=(arr,st,dash)=>{const pts=arr.map((t,i)=>t?[X(i),Y(t)]:null).filter(Boolean);if(pts.length<2)return"";
    return`<polyline points="${pts.map(p=>p.map(x=>x.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${st}" stroke-width="2" ${dash?'stroke-dasharray="3 3"':""}/>`+pts.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2" fill="${st}"/>`).join("")};
  return`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Profil des temps">${line(a,"var(--muted)",true)}${line(b,"var(--accent)")}</svg>`}
function statusOf(ea,eb){if(!ea.r4||!eb.r4)return null;const d=ea.r4-eb.r4,amp=x=>x.r1&&x.r4?x.r1-x.r4:null,da=amp(eb)!=null&&amp(ea)!=null?amp(eb)-amp(ea):null;
  if(d>=STEP_MIN)return["Progrès","var(--good)","var(--good-soft)"];
  if(d<=-STEP_MIN)return["À revoir","var(--lane)","var(--sunk)"];
  if(da!=null&&da>=500)return["Gestion seule","var(--accent)","var(--accent-soft)"];
  return["Stable","var(--muted)","var(--sunk)"]}
/* ---------- Dernier test vs précédent (même logique pour les trois tests) ----------
   Chaque nageur : SON dernier test du type comparé à SON précédent (25 m : même bassin, nage par nage).
   Seuls les nageurs testés dans les WIN_DAYS jours avant la séance la plus récente du groupe sont affichés :
   un rattrapage ou l'autre groupe testé un autre jour ne cachent plus les autres. */
const WIN_DAYS=21;
function recentOf(ss,rows,has){ // ss : du plus récent au plus ancien
  const B=ss.find(s=>rows.some(([k])=>has(s.entries?.[k])));if(!B)return null;
  return{B,list:rows.map(([k,a])=>({k,a,L:ss.find(s=>has(s.entries?.[k]))})).filter(x=>x.L&&(Date.parse(B.date)-Date.parse(x.L.date))/864e5<=WIN_DAYS)}}
const cmpArrow=(x,y,better)=>{if(x==null||y==null)return"";const d=y-x;if(!d)return'<span class="dlt muted">=</span>';const good=better==="lower"?d<0:d>0;
  return`<span class="dlt" style="color:${good?"var(--good)":"var(--lane)"}">${d>0?"+":"−"}${fmt(Math.abs(d))}</span>`};
const pillOf=st=>st?`<span class="pill" style="color:${st[1]};background:${st[2]}">${st[0]}</span>`:"";
function lastPairs(type,rows,has){
  const ss=T.sessions.filter(s=>s.type===type).sort((a,b)=>b.date.localeCompare(a.date)),r=recentOf(ss,rows,has);if(!r)return null;
  const list=[];for(const{k,a,L}of r.list){const A=ss.find(s=>s.date<L.date&&has(s.entries?.[k]));if(A)list.push({k,a,eb:L.entries[k],ea:A.entries[k],A,L,own:L!==r.B})}
  return{B:r.B,list}}
const cmpHead=B=>`<section class="cmp"><h3 class="sh">Dernier test vs précédent <span class="muted" style="font-weight:500;font-size:15px">· ${fmtDate(B.date)} · ${B.course==="LCM"?"50 m":"25 m"}</span></h3>`;
const cmpNone=`<div class="card empty-state">Aucun nageur de ce groupe n'a encore de test précédent à comparer.</div></section>`;
const nameCell=x=>`<td class="ev">${esc(x.a.first)} ${esc(x.a.last)}<div class="pc">${x.own?"test du "+fmtDate(x.L.date)+" · ":""}préc. ${fmtDate(x.A.date)}</div></td>`;
function lastBlock(type,rows){
  if(type==="t400")return cmp400(rows);if(type==="t600")return cmp600(rows);return cmp25(rows)}
function cmp400(rows){
  const r=lastPairs("t400",rows,e=>e&&[1,2,3,4].some(i=>e["r"+i]));if(!r)return"";let h=cmpHead(r.B);if(!r.list.length)return h+cmpNone;
  const amp=e=>e.r1&&e.r4?e.r1-e.r4:null;
  const list=r.list.sort((x,y)=>{const o=q=>["Progrès","Gestion seule","Stable","À revoir"].indexOf(q?.[0]??"");return o(statusOf(x.ea,x.eb))-o(statusOf(y.ea,y.eb))||(x.eb.r4??1e9)-(y.eb.r4??1e9)});
  h+=`<div class="card tblwrap"><table class="rtab"><thead><tr><th>Nageur</th><th class="xh">Profil</th><th class="r">Dernier 400</th><th class="r x">Accélération 1→4</th><th class="r x">Paliers</th><th class="r x">Allure moy. /100</th><th>Statut</th></tr></thead><tbody>${
    list.map(x=>{const{ea,eb}=x,pa=paliers(ea),pb=paliers(eb);
      return`<tr>${nameCell(x)}<td>${profileSvg([1,2,3,4].map(i=>ea["r"+i]),[1,2,3,4].map(i=>eb["r"+i]))}</td>
      <td class="r"><span class="muted dsk">${ea.r4?fmt(ea.r4):"—"} →</span> <span class="time">${eb.r4?fmt(eb.r4):"—"}</span><div>${cmpArrow(ea.r4,eb.r4,"lower")}</div></td>
      <td class="r"><span class="muted">${amp(ea)!=null?fmt(Math.abs(amp(ea)))+(amp(ea)<0?" ▲":""):"—"} →</span> ${amp(eb)!=null?fmt(Math.abs(amp(eb)))+(amp(eb)<0?" ▲":""):"—"}<div>${cmpArrow(amp(ea),amp(eb),"higher")}</div></td>
      <td class="r"><span class="muted">${pa??"—"}/3 →</span> ${pb??"—"}/3</td>
      <td class="r"><span class="muted">${mean4(ea)?pace100(mean4(ea),400):"—"} →</span> <span class="time">${mean4(eb)?pace100(mean4(eb),400):"—"}</span><div>${mean4(ea)&&mean4(eb)?cmpArrow(Math.round(mean4(ea)/4),Math.round(mean4(eb)/4),"lower"):""}</div></td>
      <td>${pillOf(statusOf(ea,eb))}</td></tr>`}).join("")}</tbody></table></div>
    <div class="legend">Chaque nageur de la dernière séance est comparé à son 4 × 400 précédent (date sous le nom). Profil : les 4 temps, plus haut = plus rapide ; gris pointillé = précédent, bleu = dernier. Statut : <b>Progrès</b> = dernier 400 au moins 1 s plus rapide ; <b>Gestion seule</b> = dernier 400 stable (± 1 s) mais au moins 5 s d'accélération en plus ; <b>À revoir</b> = dernier 400 plus lent d'au moins 1 s. ▲ = le nageur a ralenti du 1er au 4e. Allure moy. /100 = moyenne des quatre 400 ramenée au 100 m.</div></section>`;
  return h}
function status600(ea,eb){if(!ea.t||!eb.t)return null;const d=ea.t-eb.t,sa=spread600(ea),sb=spread600(eb);
  if(d>=STEP_MIN)return["Progrès","var(--good)","var(--good-soft)"];
  if(d<=-STEP_MIN)return["À revoir","var(--lane)","var(--sunk)"];
  if(sa!=null&&sb!=null&&sa-sb>=STEP_MIN)return["Plus régulier","var(--accent)","var(--accent-soft)"];
  return["Stable","var(--muted)","var(--sunk)"]}
function cmp600(rows){
  const r=lastPairs("t600",rows,e=>e?.t);if(!r)return"";let h=cmpHead(r.B);if(!r.list.length)return h+cmpNone; // test non terminé (sans temps du 600) : jamais comparé
  const list=r.list.sort((x,y)=>{const o=q=>["Progrès","Plus régulier","Stable","À revoir"].indexOf(q?.[0]??"");return o(status600(x.ea,x.eb))-o(status600(y.ea,y.eb))||(x.eb.t??1e9)-(y.eb.t??1e9)});
  h+=`<div class="card tblwrap"><table class="rtab"><thead><tr><th>Nageur</th><th class="xh">Profil</th><th class="r">Temps 600</th><th class="r x">Écart max–min</th><th class="r x">Allure moy. /100</th><th>Statut</th></tr></thead><tbody>${
    list.map(x=>{const{ea,eb}=x,sa=spread600(ea),sb=spread600(eb);
      return`<tr>${nameCell(x)}<td>${profileSvg(laps600(ea),laps600(eb))}</td>
      <td class="r"><span class="muted dsk">${ea.t?fmt(ea.t):"—"} →</span> <span class="time">${eb.t?fmt(eb.t):"—"}</span><div>${cmpArrow(ea.t,eb.t,"lower")}</div></td>
      <td class="r"><span class="muted">${sa!=null?fmt(sa):"—"} →</span> ${sb!=null?fmt(sb):"—"}<div>${cmpArrow(sa,sb,"lower")}</div></td>
      <td class="r"><span class="muted">${ea.t?pace100(ea.t,600):"—"} →</span> <span class="time">${eb.t?pace100(eb.t,600):"—"}</span><div>${ea.t&&eb.t?cmpArrow(Math.round(ea.t/6),Math.round(eb.t/6),"lower"):""}</div></td>
      <td>${pillOf(status600(ea,eb))}</td></tr>`}).join("")}</tbody></table></div>
    <div class="legend">Chaque nageur de la dernière séance est comparé à son 600 précédent (date sous le nom). Profil : les trois 200, plus haut = plus rapide ; gris pointillé = précédent, bleu = dernier. Statut : <b>Progrès</b> = 600 au moins 1 s plus rapide ; <b>Plus régulier</b> = temps stable (± 1 s) mais écart max–min réduit d'au moins 1 s ; <b>À revoir</b> = 600 plus lent d'au moins 1 s.</div></section>`;
  return h}
/* 25 m : comparaison nage par nage. Pour chaque nage, dernière séance où elle a été testée ;
   chaque nageur est comparé à son temps précédent sur la même nage, le même départ et le même bassin. */
const n25=()=>T25.filter(([st])=>!T.n25||T.n25==="all"||T.n25===st);
function cmp25(rows){
  const ss=T.sessions.filter(s=>s.type==="s25").sort((a,b)=>b.date.localeCompare(a.date));if(!ss.length)return"";
  let h="";
  for(const[st,lbl]of n25()){const fe=st+"_eau",fp=st+"_plot",has=e=>e&&(e[fe]||e[fp]);
    const r=recentOf(ss,rows,has);if(!r)continue;const B=r.B;
    const prev=(k,L,f)=>ss.find(s=>s.date<L.date&&s.course===L.course&&s.entries?.[k]?.[f]);
    const list=r.list.map(({k,a,L})=>{const e=L.entries[k];return{k,a,e,L,pe:e[fe]?prev(k,L,fe):null,pp:e[fp]?prev(k,L,fp):null}})
      .sort((x,y)=>(x.e[fp]??x.e[fe]??1e9)-(y.e[fp]??y.e[fe]??1e9));
    const cell=(x,f,ps)=>{const v=x.e[f],pv=ps?.entries[x.k][f];if(!v)return`<td class="r muted">—</td>`;
      return`<td class="r"><span class="time">${fmt(v)}</span>${ps?`<div><span class="muted" style="font-size:11px">${fmt(pv)} · ${fmtDate(ps.date)}</span> ${dSpan(v-pv,true)}</div>`:'<div class="pc">premier test</div>'}</td>`};
    const [le,lp]=st==="BACK"?["Poussée","Départ"]:["Eau","Plot"];
    h+=`<section class="cmp" style="margin-top:14px"><h3 class="sh">${lbl} <span class="muted" style="font-weight:500;font-size:15px">· dernier test ${fmtDate(B.date)} · ${B.course==="LCM"?"50 m":"25 m"} · ${list.length} nageur(s)</span></h3>
      <div class="card tblwrap"><table class="rtab"><thead><tr><th>Nageur</th><th class="r">${le}</th><th class="r">${lp}</th><th class="r x">Gain du départ</th></tr></thead><tbody>${
      list.map(x=>`<tr><td class="ev">${esc(x.a.first)} ${esc(x.a.last)}${x.L!==B?`<div class="pc">test du ${fmtDate(x.L.date)}${x.L.course!==B.course?" · "+(x.L.course==="LCM"?"50 m":"25 m"):""}</div>`:""}</td>${cell(x,fe,x.pe)}${cell(x,fp,x.pp)}<td class="r">${x.e[fe]&&x.e[fp]?dSpan(x.e[fp]-x.e[fe]):""}</td></tr>`).join("")}</tbody></table></div></section>`}
  if(!h)return"";
  return`<h3 class="sh" style="margin-top:18px">Dernier test vs précédent, par nage</h3>`+h+`<div class="legend">Pour chaque nage : dernière séance où elle a été testée. Sous chaque temps, en petit : temps précédent du nageur sur la même nage, le même départ et le même bassin, sa date et l'écart (vert = plus rapide). Gain du départ = ${"plot − eau"} (dos : départ − poussée). Au chrono manuel, un écart de moins de 0.1–0.2 s n'est pas interprétable.</div>`}
/* ---------- profil vitesse / endurance ----------
   Vitesse de sprint : 25 m NL départ plot. Vitesse d'endurance : 600 NL complet (Regio Élite) ou dernier 400 du 4 × 400 (Regio Espoir).
   Chaque test d'endurance est associé au 25 m du même nageur le plus proche dans le temps, à 6 semaines au plus. */
const PAIR_DAYS=42;
const RTYPES={...TTYPES,profil:"Profil vitesse / endurance"};
const vOf=(dist,cs)=>dist/(cs/100);
function profilePairs(k,group){
  const days=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5;
  const spr=T.sessions.filter(s=>s.type==="s25"&&s.entries?.[k]?.FREE_plot);
  const endType=group===ELITE?"t600":"t400";
  const end=T.sessions.filter(s=>s.type===endType&&(endType==="t600"?s.entries?.[k]?.t:s.entries?.[k]?.r4)).sort((a,b)=>a.date.localeCompare(b.date));
  const out=[],orphans=[];
  for(const e of end){const near=spr.filter(x=>days(x.date,e.date)<=PAIR_DAYS).sort((a,b)=>days(a.date,e.date)-days(b.date,e.date))[0];
    const ve=endType==="t600"?vOf(600,e.entries[k].t):vOf(400,e.entries[k].r4),et=endType==="t600"?e.entries[k].t:e.entries[k].r4;
    if(!near){orphans.push(e.date);continue}
    const st=near.entries[k].FREE_plot,vs=vOf(25,st);out.push({date:e.date,sdate:near.date,ve,vs,et,st,idx:ve/vs})}
  return{pairs:out,orphans,endLabel:endType==="t600"?"600 NL":"dernier 400"};
}
function renderProfil(v,h){
  const g=rosterList();const groups=T.group==="all"?[ELITE,ESPOIR]:[T.group];
  for(const grp of groups){const list=(g[grp]||[]).map(([k,a])=>({k,a,...profilePairs(k,grp)}));const withP=list.filter(x=>x.pairs.length);
    const endL=grp===ELITE?"600 NL complet":"dernier 400 du 4 × 400";
    h+=`<section style="margin-top:18px"><h3 class="sh">${grp} <span class="muted" style="font-weight:500;font-size:15px">· 25 m NL plot vs ${endL}</span></h3>`;
    if(!withP.length){h+=`<div class="card empty-state"><b>Pas encore de profil</b>Il faut pour un même nageur un 25 m NL départ plot et un ${grp===ELITE?"600 NL":"4 × 400"} à moins de 6 semaines d'écart.</div></section>`;continue}
    h+=`<div class="card" style="padding:10px 6px 4px">${profilChart(withP)}</div>`;
    h+=`<div class="card tblwrap" style="margin-top:12px"><table class="rtab"><thead><tr><th>Nageur</th><th class="r">25 m plot</th><th class="r">${grp===ELITE?"600 NL":"Dernier 400"}</th><th class="r">Indice</th><th class="x">Évolution depuis le test précédent</th></tr></thead><tbody>${
      withP.sort((x,y)=>y.pairs.at(-1).idx-x.pairs.at(-1).idx).map(x=>{const c=x.pairs.at(-1),p=x.pairs.at(-2);
        const pct=(n,o)=>{const d=100*(n-o)/o;return`<span class="dlt" style="color:${d>0?"var(--good)":d<0?"var(--lane)":"var(--muted)"}">${d>0?"+":d<0?"−":"±"}${Math.abs(d).toFixed(1)} %</span>`};
        return`<tr><td class="ev">${esc(x.a.first)} ${esc(x.a.last)}</td>
        <td class="r"><span class="time">${fmt(c.st)}</span><div class="pc">${c.vs.toFixed(2)} m/s · ${fmtDate(c.sdate)}</div></td>
        <td class="r"><span class="time">${fmt(c.et)}</span><div class="pc">${c.ve.toFixed(2)} m/s · ${fmtDate(c.date)}</div></td>
        <td class="r"><b>${(100*c.idx).toFixed(1)} %</b>${p?`<div class="pc">avant ${(100*p.idx).toFixed(1)} %</div>`:""}</td>
        <td>${p?`vitesse ${c.sdate===p.sdate?'<span class="muted">même 25 m</span>':pct(c.vs,p.vs)} · endurance ${pct(c.ve,p.ve)}<div class="pc">${profileVerdict(p,c)}</div>`:'<span class="muted">premier profil</span>'}</td></tr>`}).join("")}</tbody></table></div>`;
    const orph=list.filter(x=>x.orphans.length&&!x.pairs.length);
    if(orph.length)h+=`<div class="legend">Sans 25 m plot à moins de 6 semaines : ${orph.map(x=>esc(x.a.first+" "+x.a.last)).join(", ")}.</div>`;
    h+=`</section>`}
  h+=`<div class="legend">Indice = vitesse d'endurance ÷ vitesse sur 25 m. Plus il est haut, plus le profil est endurant ; plus il est bas, plus il est orienté vitesse. C'est un repère de profil, pas un classement : compare chaque nageur à lui-même. Au chrono manuel (0.1 s sur ~14 s), un écart d'indice inférieur à 1–2 points n'est pas interprétable. Les deux groupes n'utilisent pas le même test d'endurance : ne compare pas un Elite à un Espoir.</div>`;
  v.innerHTML=h;bindTests();
}
function profileVerdict(p,c){const dv=(c.vs-p.vs)/p.vs,de=(c.ve-p.ve)/p.ve,t=0.01;
  if(dv>=t&&de>=t)return"Progrès sur les deux plans";if(de>=t&&dv>-t)return"Gain d'endurance";if(dv>=t&&de>-t)return"Gain de vitesse";
  if(dv<=-t&&de<=-t)return"Recul sur les deux plans";if(de>=t)return"Plus endurant, mais moins rapide";if(dv>=t)return"Plus rapide, mais moins endurant";
  if(de<=-t||dv<=-t)return"Léger recul";return"Stable (écarts < 1 %)"}
const PCTIPS={};let pcN=0;
function profilChart(list){const id="pch"+(++pcN);
  const all=list.flatMap(x=>x.pairs);const xs=all.map(p=>p.vs),ys=all.map(p=>p.ve);
  let x0=Math.min(...xs)-0.04,x1=Math.max(...xs)+0.04,y0=Math.min(...ys)-0.04,y1=Math.max(...ys)+0.04;
  const W=narrow()?380:760,H=narrow()?400:430,M={l:54,r:20,t:16,b:44};const X=v=>M.l+(W-M.l-M.r)*(v-x0)/(x1-x0),Y=v=>M.t+(H-M.t-M.b)*(1-(v-y0)/(y1-y0));
  let svg=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Carte vitesse et endurance"><defs><clipPath id="${id}c"><rect x="${M.l}" y="${M.t}" width="${W-M.l-M.r}" height="${H-M.t-M.b}"/></clipPath>
    <marker id="${id}a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L8,4L0,8z" fill="var(--fg)" fill-opacity=".6"/></marker></defs>`;
  const step=v=>v<0.4?0.05:0.1;
  for(let v=Math.ceil(x0*20)/20;v<=x1;v+=0.05)svg+=`<line x1="${X(v)}" x2="${X(v)}" y1="${M.t}" y2="${H-M.b}" stroke="var(--line)" stroke-opacity=".6"/><text x="${X(v)}" y="${H-M.b+16}" text-anchor="middle">${v.toFixed(2)}</text>`;
  for(let v=Math.ceil(y0*20)/20;v<=y1;v+=0.05)svg+=`<line x1="${M.l}" x2="${W-M.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-opacity=".6"/><text x="${M.l-8}" y="${Y(v)+4}" text-anchor="end">${v.toFixed(2)}</text>`;
  svg+=`<g clip-path="url(#${id}c)">`;
  for(let r=0.50;r<=0.85;r+=0.05){svg+=`<line x1="${X(x0)}" y1="${Y(r*x0)}" x2="${X(x1)}" y2="${Y(r*x1)}" stroke="var(--muted)" stroke-dasharray="3 5" stroke-opacity=".7"/>`;
    const lx=Math.min(x1-0.005,(y1-0.012)/r);if(r*lx>y0&&lx>x0)svg+=`<text x="${X(lx)}" y="${Y(r*lx)-5}" text-anchor="end" style="fill:var(--muted)">${Math.round(r*100)} %</text>`}
  svg+=`</g>`;
  const tips=[];
  list.forEach((x,i)=>{const c=colorFor(i),ps=x.pairs;
    for(let j=1;j<ps.length;j++){const ax=X(ps[j-1].vs),ay=Y(ps[j-1].ve),bx=X(ps[j].vs),by=Y(ps[j].ve),L=Math.hypot(bx-ax,by-ay)||1,k=Math.max(0,(L-9)/L);
      svg+=`<line x1="${ax}" y1="${ay}" x2="${(ax+(bx-ax)*k).toFixed(1)}" y2="${(ay+(by-ay)*k).toFixed(1)}" stroke="${c}" stroke-width="2" marker-end="url(#${id}a)"/>`}
    ps.forEach((p,j)=>{const last=j===ps.length-1,ti=tips.length;
      tips.push(`<b>${esc(x.a.first)} ${esc(x.a.last)}</b><br>25 m : ${fmt(p.st)} (${p.vs.toFixed(2)} m/s) · ${fmtDate(p.sdate)}<br>${esc(x.endLabel)} : ${fmt(p.et)} (${p.ve.toFixed(2)} m/s) · ${fmtDate(p.date)}<br>Indice : <b>${(100*p.idx).toFixed(1)} %</b>`);
      svg+=`<circle class="pt" data-t="${ti}" cx="${X(p.vs).toFixed(1)}" cy="${Y(p.ve).toFixed(1)}" r="${last?6:4}" fill="${last?c:"var(--surface)"}" stroke="${c}" stroke-width="2"/>`});
    const l=ps.at(-1);svg+=`<text x="${X(l.vs)+9}" y="${Y(l.ve)+4}" style="fill:${c};font-weight:600">${esc(x.a.first)}</text>`});
  svg+=`<text x="${W-M.r}" y="${H-6}" text-anchor="end">Vitesse 25 m NL plot (m/s) → plus rapide</text><text x="${M.l}" y="${M.t-4}" style="font-size:11px">Vitesse d'endurance (m/s) ↑</text></svg>`;
  PCTIPS[id]=tips;
  return`<div class="profchart" id="${id}" style="position:relative">${svg}</div><div class="legend" style="padding:0 8px 6px">Point plein = dernier test ; la flèche part du test précédent. Vers la droite = plus rapide sur 25 m, vers le haut = plus endurant. Lignes pointillées = indice constant.</div>`;
}
function renderResults(v){
  if(T.rtype==="profil"){const h=`<div class="ctl">${modeBar()}<span><label class="l">Test</label><span class="seg" role="group" aria-label="Type de test">${Object.entries(RTYPES).map(([k,l])=>`<button data-rt="${k}" aria-pressed="${T.rtype===k}">${l}</button>`).join("")}</span></span>${groupBar()}</div>`;return renderProfil(v,h)}
  const type=TTYPES[T.rtype]?T.rtype:"t400";
  const ss=T.sessions.filter(s=>s.type===type).sort((a,b)=>b.date.localeCompare(a.date));
  const rows=testRoster(type);
  let h=`<div class="ctl">${modeBar()}<span><label class="l">Test</label><span class="seg" role="group" aria-label="Type de test">${Object.entries(RTYPES).map(([k,l])=>`<button data-rt="${k}" aria-pressed="${type===k}">${l}</button>`).join("")}</span></span>${groupBar()}${type==="s25"?`<span><label class="l">Nage</label><span class="seg" role="group" aria-label="Nage">${[["all","Toutes"],...T25].map(([k,l])=>`<button data-n25="${k}" aria-pressed="${(T.n25||"all")===k}">${l}</button>`).join("")}</span></span>`:""}</div>`;
  if(!ss.length){v.innerHTML=h+`<div class="card empty-state"><b>Aucune séance ${esc(TTYPES[type])}</b>Passe en mode Saisie pour créer une séance.</div>`;bindTests();return}
  const prevOf=(s,k)=>T.sessions.filter(x=>x.type===type&&x.date<s.date&&x.entries?.[k]&&spread600(x.entries[k])!=null).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(ss.length>=2)h+=lastBlock(type,rows);
  if(type==="s25")h+=`<h3 class="sh" style="margin-top:22px">Toutes les séances</h3>`;
  for(const s of ss){const E=s.entries||{};const NG=type==="s25"?n25().filter(([st])=>rows.some(([k])=>E[k]?.[st+"_eau"]||E[k]?.[st+"_plot"])):null;
    if(NG&&!NG.length)continue;
    const present=rows.filter(([k])=>E[k]&&(NG?NG.some(([st])=>E[k][st+"_eau"]||E[k][st+"_plot"]):Object.values(E[k]).some(x=>x!=null)));
    h+=`<section style="margin-top:18px"><h3 class="sh">${fmtDate(s.date)} <span class="muted" style="font-weight:500;font-size:15px">· ${s.course==="LCM"?"50 m":"25 m"} · ${present.length} nageur(s)${s.note?" · "+esc(s.note):""}</span></h3>`;
    if(!present.length){h+=`<div class="card empty-state">Aucun résultat pour ce groupe.</div></section>`;continue}
    if(type==="t400"){
      const list=present.map(([k,a])=>({k,a,e:E[k]})).sort((x,y)=>(x.e.r4??1e9)-(y.e.r4??1e9));
      const avg=i=>{const v=list.map(x=>x.e["r"+i]).filter(Boolean);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null};
      const ga=[1,2,3,4].map(avg);
      h+=`<div class="card tblwrap"><table class="rtab"><thead><tr><th>Nageur</th>${[1,2,3,4].map(i=>`<th class="r">400 n° ${i}</th>`).join("")}<th class="r x">Accélération 1→4</th><th class="r x">Paliers</th><th class="r x">Allure moy. /100</th></tr></thead><tbody>${
        list.map(({k,a,e})=>`<tr><td class="ev">${esc(a.first)} ${esc(a.last)}</td>${[1,2,3,4].map(i=>{const t=e["r"+i],pr=e["r"+(i-1)];
            return`<td class="r"><span class="time">${t?fmt(t):"—"}</span>${i>1&&t&&pr?`<div>${stepSpan(pr,t,true)}</div>`:""}<div class="pc">${t?pace100(t,400)+" /100":""}</div>${range100(e,i)?`<div class="pc">${range100(e,i)}</div>`:half400(e,i)?`<div class="pc dsk">${half400(e,i)}</div>`:""}${e["l"+i]!=null?`<div class="pc">${e["l"+i]} mmol${e["h"+i]!=null?" · "+e["h"+i]:""}</div>`:e["h"+i]!=null?`<div class="pc">${e["h"+i]} bpm</div>`:""}</td>`}).join("")}
            <td class="r">${e.r1&&e.r4?stepSpan(e.r1,e.r4):""}</td><td class="r">${palierSpan(e)}</td><td class="r time">${mean4(e)?pace100(mean4(e),400):"—"}</td></tr>`).join("")}
        <tr class="foot"><td>Moyenne du groupe</td>${ga.map((t,i)=>`<td class="r">${t?fmt(t):"—"}<div class="pc">${t?pace100(t,400)+" /100":""}</div>${i&&t&&ga[i-1]?`<div>${stepSpan(ga[i-1],t,true)}</div>`:""}</td>`).join("")}<td class="r">${ga[0]&&ga[3]?stepSpan(ga[0],ga[3]):""}</td><td></td><td class="r">${(()=>{const m=avgOf(list.map(x=>mean4(x.e)));return m?pace100(m,400):"—"})()}</td></tr></tbody></table></div>`;
    }else if(type==="t600"){
      const list=present.map(([k,a])=>({k,a,e:E[k],sp:spread600(E[k])})).sort((x,y)=>(x.sp??1e6+(spreadSeg(x.e)?.v??1e5))-(y.sp??1e6+(spreadSeg(y.e)?.v??1e5)));
      const timeCell=d=>d?`<span class="time">${fmt(d.t)}</span>${d.d<600?`<div class="pc">sur ${d.d} m</div>`:""}`:"—";
      h+=`<div class="card tblwrap"><table class="rtab"><thead><tr><th>Nageur</th><th class="r">Temps</th><th class="r">Allure /100</th><th class="r">Écart max–min</th><th class="x">Tranches</th><th class="r x">vs test préc.</th></tr></thead><tbody>${
        list.map(x=>{const d=done600(x.e),sg=spreadSeg(x.e),p=prevOf(s,x.k),psp=p?spread600(p.entries[x.k]):null;
          return`<tr><td class="ev">${esc(x.a.first)} ${esc(x.a.last)}${d&&d.d<600?`<div>${unfinished600(x.e)}</div>`:""}</td><td class="r">${timeCell(d)}</td>
          <td class="r time">${d?pace100(d.t,d.d):"—"}</td><td class="r">${sg?sp600Span(sg)+`<div class="pc">entre les ${sg.d}</div>`:"—"}</td><td class="tw">${tranchesHtml(x.e)}</td>
          <td class="r tw">${x.sp!=null&&psp!=null?`<span class="dlt" style="color:${x.sp<psp?"var(--good)":x.sp>psp?"var(--lane)":"var(--muted)"}">${x.sp<psp?"plus régulier":x.sp>psp?"moins régulier":"identique"}</span><div class="pc">écart des 200 : ${fmt(x.sp)}, avant ${fmt(psp)} (${fmtDate(p.date)})</div>`:'<span class="muted">—</span>'}</td></tr>`}).join("")}${(()=>{
          const row=(lbl,sub)=>{if(!sub.length)return"";const ds=sub.map(x=>done600(x.e)).filter(Boolean),same=ds.length&&ds.every(d=>d.d===ds[0].d);
            const sgs=sub.map(x=>spreadSeg(x.e)).filter(Boolean),gs=sub.map(x=>segs600(x.e)).filter(g=>g.length),gd=gs[0]?.[0].d;
            const A=gs.length&&gs.every(g=>g.every(y=>y.d===gd))?[...Array(Math.max(...gs.map(g=>g.length)))].map((_,i)=>avgOf(gs.map(g=>g[i]?.t))):[];
            const pace=avgOf(ds.map(d=>Math.round(d.t*100/d.d)));
            return`<tr class="foot"><td>${lbl} <span class="muted" style="font-weight:400">(${sub.length})</span></td><td class="r">${same?timeCell({d:ds[0].d,t:avgOf(ds.map(d=>d.t))}):"—"}</td><td class="r">${pace?fmt(pace):"—"}</td>
              <td class="r">${sgs.length&&sgs.every(g=>g.d===sgs[0].d)?spreadSpan(avgOf(sgs.map(g=>g.v)),sgs[0].d):"—"}</td><td class="tw">${A.map((t,i)=>`${fmt(t)}${i?" "+dSpan(t-A[0],true):""}`).join(" · ")}</td><td></td></tr>`};
          const g=x=>String(x.a.gender||"").toUpperCase(),F=list.filter(x=>g(x)==="F"),M=list.filter(x=>g(x)==="M");
          return row("Moyenne filles",F)+row("Moyenne garçons",M)+row("Moyenne du groupe",list)})()}</tbody></table></div>`;
    }else{
      const NG0=NG,cols=NG.flatMap(([st,l])=>[[st+"_eau",st],[st+"_plot",st]]);
      const best=f=>{const v=present.map(([k])=>E[k][f]).filter(Boolean);return v.length?Math.min(...v):null};const B=Object.fromEntries(cols.map(([f])=>[f,best(f)]));
      for(const NG of narrow()?NG0.map(x=>[x]):[NG0])h+=`<div class="card tblwrap tcard"><table class="rtab"><thead><tr><th rowspan="2">Nageur</th>${NG.map(([,l])=>`<th colspan="2" class="c">${l}</th>`).join("")}</tr><tr>${NG.map(([st])=>st==="BACK"?`<th class="r sub">Poussée</th><th class="r sub">Départ</th>`:`<th class="r sub">Eau</th><th class="r sub">Plot</th>`).join("")}</tr></thead><tbody>${
        present.filter(([k])=>NG.some(([st])=>E[k][st+"_eau"]||E[k][st+"_plot"])).map(([k,a])=>{const e=E[k];return`<tr><td class="ev">${esc(a.first)} ${esc(a.last)}</td>${NG.map(([st])=>{const w=e[st+"_eau"],p=e[st+"_plot"];
          return`<td class="r${w&&w===B[st+"_eau"]?" pbc":""}">${w?fmt(w):"—"}</td><td class="r${p&&p===B[st+"_plot"]?" pbc":""}">${p?fmt(p):"—"}${w&&p?`<div>${dSpan(p-w,true)}</div>`:""}</td>`}).join("")}</tr>`}).join("")}</tbody></table></div>`;
    }
    h+=`</section>`}
  h+=`<div class="legend">${type==="t400"?"Sous chaque 400 : ▼ secondes gagnées sur le 400 précédent (vert), ▲ secondes perdues (orange) ; puis allure moyenne /100 du 400 et, si au moins deux 100 ont été chronométrés (passages 100, 200, 300), le 100 le plus rapide et le plus lent. Accélération 1→4 : secondes gagnées entre le premier et le dernier 400 ; plus c\u2019est grand, mieux le test est réussi. Paliers : nombre de 400 nagés au moins 1 s plus vite que le précédent (3/3 = progression complète). Classement par temps du dernier 400.":type==="t600"?"Tranches : temps de chaque 100 (ou de chaque 200 si seuls les passages 200 et 400 ont été pris) ; à côté, écart avec la première tranche. Écart max–min : différence entre la tranche la plus rapide et la plus lente ; entre les 100 vert ≤ 1 s, orange > 2.5 s ; entre les 200 vert ≤ 2 s, orange > 5 s. Non terminé : pas de temps du 600 ; temps, allure et écart sur la distance nagée ; jamais comparé à un autre test. vs test préc. : écart entre les 200 comparé à celui du dernier 600 terminé. Classement du plus régulier au moins régulier, les tests non terminés à la fin. Moyennes filles / garçons : selon le sexe de la fiche nageur (entre parenthèses : nombre de nageurs) ; un nageur sans sexe renseigné ne compte que dans la moyenne du groupe.":"En vert : meilleur temps du groupe dans la colonne. Sous le temps plongé : écart avec le départ dans l'eau (gain du départ)."}</div>`;
  v.innerHTML=h;bindTests();
}
function renderTests(){
  const v=$("viewTests");if(!S.db){v.innerHTML=`<div class="card empty-state"><b>Base indisponible</b>Les tests sont enregistrés dans la base du Carnet.</div>`;return}
  if(T.mode==="results")return renderResults(v);
  const ss=[...T.sessions].sort((a,b)=>b.date.localeCompare(a.date)||a.type.localeCompare(b.type));
  if(!ss.find(s=>s.id===T.cur))T.cur=ss[0]?.id||null;
  const cur=ss.find(s=>s.id===T.cur);
  let h=`<div class="ctl">${modeBar()}<span><label class="l">Séance</label><select id="tSel" aria-label="Séance de test">${ss.map(s=>`<option value="${s.id}"${s.id===T.cur?" selected":""}>${fmtDate(s.date)} · ${TTYPES[s.type]} · ${s.course==="LCM"?"50 m":"25 m"}</option>`).join("")||"<option>Aucune séance</option>"}</select></span>
    <button class="btn" id="tNewBtn">Nouvelle séance</button>
    ${cur?`<button class="btn ghost" id="tDel">${T.confirmDel?"Confirmer la suppression":"Supprimer la séance"}</button>${T.confirmDel?`<button class="btn ghost" id="tDelNo">Annuler</button>`:""}`:""}</div>
    <div class="card" id="tNew" hidden style="padding:14px;margin-bottom:14px">
      <div class="ctl" style="margin:0"><span><label class="l" for="tDate">Date</label><input type="date" id="tDate" value="${CU.isoDay(today())}" class="tsel"></span>
      <span><label class="l" for="tType">Test</label><select id="tType">${Object.entries(TTYPES).map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></span>
      <span><label class="l" for="tCourse">Bassin</label><select id="tCourse"><option value="SCM">25 m</option><option value="LCM">50 m</option></select></span>
      <span><label class="l" for="tNote">Note</label><input id="tNote" class="tsel" placeholder="ex. après 2 jours de repos" style="width:220px"></span>
      <button class="btn" id="tCreate">Créer</button><button class="btn ghost" id="tCancel">Annuler</button></div><div id="tNewMsg" class="msg"></div></div>`;
  if(!cur){v.innerHTML=h+`<div class="card empty-state"><b>Aucune séance de test</b>Crée une séance (25 m sprint, 4 × 400 NL ou 600 NL régulier), puis saisis les temps nageur par nageur.</div>`+histBlock();bindTests();return}
  /* Partie saisie : un 400 ou une nage à la fois (par défaut sur téléphone, une ligne courte par nageur), ou tout. */
  const p4=T.p400??(narrow()?"1":"all"),p25=T.p25??(narrow()?T25[0][0]:"all"),p6=T.p600??(narrow()?"a":"all");
  const partSeg=(lbl,opts,cur,attr)=>`<span><label class="l">${lbl}</label><span class="seg" role="group" aria-label="${lbl}">${opts.map(([k,l])=>`<button data-${attr}="${k}" aria-pressed="${cur===k}">${l}</button>`).join("")}</span></span>`;
  h+=`<div class="ctl">${groupBar()}
    ${cur.type==="t400"?partSeg("400",[["all","Tous"],...[1,2,3,4].map(i=>[String(i),"n° "+i])],p4,"p4"):cur.type==="s25"?partSeg("Nage",[["all","Toutes"],...T25],p25,"p25"):partSeg("Passages",[["all","Tous"],["a","100 à 300"],["b","400 à 600"]],p6,"p6")}
    ${cur.type==="t400"?`<label class="mchk"><input type="checkbox" id="tLac"${T.showLac?" checked":""}> FC</label>`:""}
    <span id="tStatus" class="msg" style="margin:0">${esc(T.status)}</span></div>
    ${cur.note?`<p class="muted" style="margin:-4px 0 10px">${esc(cur.note)}</p>`:""}`;
  const E=cur.entries||{},rows=testRoster(cur.type);
  const inp=(k,f,ph)=>{const val=E[k]?.[f];const kind=fieldKind(f);return`<input class="tin${kind!=="time"?" small":""}" inputmode="decimal" autocomplete="off" id="ti-${esc(k)}-${f}" data-k="${esc(k)}" data-f="${f}" value="${esc(showField(f,val))}" placeholder="${ph||""}" aria-label="${f}">`};
  const nm=a=>`<td class="nm">${esc(a.first)} ${esc(a.last)}</td>`,split=parts=>narrow()?parts.map(x=>[x]):[parts];
  let t;
  if(cur.type==="s25"){
    t=split(p25==="all"?T25:T25.filter(([s])=>s===p25)).map(N=>`<table class="tgrid"><thead><tr><th rowspan="2">Nageur</th>${N.map(([s,l])=>`<th colspan="2" class="c">${l}</th>`).join("")}</tr>
      <tr>${N.map(([s])=>s==="BACK"?`<th class="c sub">Poussée</th><th class="c sub">Départ</th>`:`<th class="c sub">Eau</th><th class="c sub">Plot</th>`).join("")}</tr></thead><tbody>`+
      rows.map(([k,a])=>`<tr>${nm(a)}${N.map(([s])=>`<td>${inp(k,s+"_eau","ss.cc")}</td><td>${inp(k,s+"_plot","ss.cc")}</td>`).join("")}</tr>`).join("")+`</tbody></table>`);
  }else if(cur.type==="t400"){
    const L=T.showLac,F=i=>[["a"+i,"Passage 100"],["p"+i,"Passage 200"],["b"+i,"Passage 300"],["r"+i,"Temps 400"],...(L?[["h"+i,"FC"]]:[])];
    const R4=p4==="all"?[1,2,3,4]:[+p4],parts=narrow()?R4.flatMap(i=>[[[i,F(i).slice(0,3)]],[[i,F(i).slice(3)]]]):R4.map(i=>[[i,F(i)]]);   // un tableau par 400 (téléphone : deux)
    t=parts.map(P=>{const acc=!narrow()&&P.some(([i])=>i===4);
      return`<table class="tgrid"><thead><tr><th rowspan="2">Nageur</th>${P.map(([i,G])=>`<th colspan="${G.length}" class="c">400 n° ${i}</th>`).join("")}${acc?`<th rowspan="2" class="c">Accélération 1→4</th>`:""}</tr>
      <tr>${P.map(([,G])=>G.map(([,l])=>`<th class="c sub">${l}</th>`).join("")).join("")}</tr></thead><tbody>`+
      rows.map(([k,a])=>{const e=E[k]||{};
        return`<tr>${nm(a)}${P.map(([i,G])=>G.map(([f])=>`<td>${inp(k,f,f[0]==="h"?"bpm":"m:ss.cc")}${f[0]==="r"?`<div class="pc" id="pc-${esc(k)}-${i}">${repCalc(e,i)}</div>`:""}</td>`).join("")).join("")}
        ${acc?`<td class="c calc" id="d14-${esc(k)}">${e.r1&&e.r4?stepSpan(e.r1,e.r4):""}</td>`:""}</tr>`}).join("")+`</tbody></table>`});
  }else{
    const H=P600.map(([d,f])=>[f,f==="t"?"Temps 600":"Passage "+d]),parts=p6==="a"?[H.slice(0,3)]:p6==="b"?[H.slice(3)]:narrow()?[H.slice(0,3),H.slice(3)]:[H];
    t=parts.map(G=>{const last=G.some(([f])=>f==="t");
      return`<table class="tgrid"><thead><tr><th>Nageur</th>${G.map(([,l])=>`<th class="c">${l}</th>`).join("")}</tr></thead><tbody>`+
      rows.map(([k,a])=>`<tr>${nm(a)}${G.map(([f])=>`<td>${inp(k,f,"m:ss.cc")}</td>`).join("")}</tr>${last?`<tr class="calc"><td colspan="${G.length+1}"><div class="pc" id="l6-${esc(k)}">${calc600(E[k]||{})}</div></td></tr>`:""}`).join("")+`</tbody></table>`});
  }
  h+=t.map(x=>`<div class="card tblwrap tcard">${x}</div>`).join("")+`<div class="legend">Saisie : 13.45 · 1:05.30 · 4:32.1 ou 4.32.10. Chaque valeur est enregistrée dès que tu quittes la case (Tab ou Entrée). Case vide = pas de mesure.${cur.type==="t400"?" Passages = temps cumulés depuis le départ du 400 (facultatifs) ; avec au moins deux 100 chronométrés, le 100 le plus rapide et le plus lent s'affichent sous l'allure.":""}${cur.type==="t600"?" Passages = temps cumulés (100, 200… depuis le départ). Sans temps du 600, le test est non terminé : ses 100 et son allure sont affichés, mais il n'est comparé à aucun autre test.":""}</div>`;
  v.innerHTML=h+histBlock();bindTests();
}
function histBlock(){
  const all=rosterFlat();if(!all.length)return"";
  if(!T.hist||!S.athletes[T.hist])T.hist=S.sel||all[0][0];
  const k=T.hist,mine=t=>T.sessions.filter(s=>s.type===t&&s.entries?.[k]&&Object.values(s.entries[k]).some(x=>x!=null)).sort((a,b)=>a.date.localeCompare(b.date));
  let h=`<section style="margin-top:24px"><div class="ctl"><h3 class="sh" style="margin:0">Historique des tests</h3><select id="tHist" aria-label="Nageur">${all.map(([kk,a])=>`<option value="${esc(kk)}"${kk===k?" selected":""}>${esc(a.first)} ${esc(a.last)}</option>`).join("")}</select></div>`;
  const s25=mine("s25"),s4=mine("t400"),s1=mine("t600");
  if(!s25.length&&!s4.length&&!s1.length)return h+`<div class="card empty-state"><b>Aucun test enregistré</b>Les résultats de ce nageur apparaîtront ici après la première saisie.</div></section>`;
  const best=(list,f)=>{const v=list.map(s=>s.entries[k][f]).filter(x=>x);return v.length?Math.min(...v):null};
  const cell=(v,b)=>v?`<td class="r${v===b?" pbc":""}">${fmt(v)}</td>`:`<td class="r muted">—</td>`;
  if(s25.length){const ST=T25.filter(([st])=>s25.some(s=>s.entries[k][st+"_eau"]||s.entries[k][st+"_plot"])); // nages testées seulement ; une par tableau sur téléphone
    h+=`<h4 class="sh" style="font-size:16px;margin:12px 0 6px">25 m sprint</h4>`+(narrow()?ST.map(x=>[x]):[ST]).map(G=>{const cols=G.flatMap(([s,l])=>[[s+"_eau",l+(s==="BACK"?" poussée":" eau")],[s+"_plot",l+(s==="BACK"?" départ":" plot")]]);
      return`<div class="card tblwrap tcard"><table class="rtab"><thead><tr><th>Date</th>${cols.map(([,l])=>`<th class="r">${l}</th>`).join("")}</tr></thead><tbody>${
      s25.slice().reverse().filter(s=>cols.some(([f])=>s.entries[k][f])).map(s=>`<tr><td>${fmtDate(s.date)} <span class="muted">${s.course==="LCM"?"50 m":"25 m"}</span></td>${cols.map(([f])=>cell(s.entries[k][f],best(s25.filter(x=>x.course===s.course),f))).join("")}</tr>`).join("")}</tbody></table></div>`}).join("")}
  if(s4.length){h+=`<h4 class="sh" style="font-size:16px;margin:16px 0 6px">4 × 400 NL</h4><div class="card tblwrap"><table class="rtab"><thead><tr><th>Date</th>${[1,2,3,4].map(i=>`<th class="r">400 n° ${i}</th>`).join("")}</tr></thead><tbody>${
      s4.slice().reverse().map(s=>{const e=s.entries[k];return`<tr><td>${fmtDate(s.date)} <span class="muted">${s.course==="LCM"?"50 m":"25 m"}</span></td>${[1,2,3,4].map(i=>`<td class="r">${e["r"+i]?fmt(e["r"+i]):"—"}${half400(e,i)?`<div class="pc dsk">${half400(e,i)}</div>`:""}${e["l"+i]!=null?`<div class="pc">${e["l"+i]} mmol</div>`:""}${e["h"+i]!=null?`<div class="pc">${e["h"+i]} bpm</div>`:""}</td>`).join("")}</tr>`}).join("")}</tbody></table></div>`}
  if(s1.length){h+=`<h4 class="sh" style="font-size:16px;margin:16px 0 6px">600 NL régulier</h4><div class="card tblwrap"><table class="rtab"><thead><tr><th>Date</th><th class="r">Temps</th><th class="r">Allure /100</th><th class="r">Écart max–min</th><th class="x">Tranches</th></tr></thead><tbody>${
      s1.slice().reverse().map(s=>{const e=s.entries[k],d=done600(e),sg=spreadSeg(e);return`<tr><td>${fmtDate(s.date)} <span class="muted">${s.course==="LCM"?"50 m":"25 m"}</span>${d&&d.d<600?`<div>${unfinished600(e)}</div>`:""}</td><td class="r">${d?fmt(d.t):"—"}</td><td class="r">${d?pace100(d.t,d.d):"—"}</td><td class="r">${sg?sp600Span(sg)+`<div class="pc">entre les ${sg.d}</div>`:"—"}</td><td class="tw">${tranchesHtml(e)}</td></tr>`}).join("")}</tbody></table></div>`}
  return h+`<div class="legend">En vert : meilleur temps du nageur sur ce test (25 m : comparé dans le même bassin).</div></section>`;
}
/* Téléphone : le tableau reste en colonnes. Les colonnes marquées x passent sur une ligne sous la leur (titre devant chaque valeur), xh sont masquées. */
function compactRows(root){root.querySelectorAll("table.rtab").forEach(t=>{const hs=[...(t.tHead?.rows[0]?.cells||[])],xs=hs.map(th=>th.classList.contains("x")?"x":th.classList.contains("xh")?"xh":"");
  if(!xs.some(Boolean))return;const vis=xs.filter(x=>!x).length;
  for(const tr of[...(t.tBodies[0]?.rows||[])]){const d=[];[...tr.cells].forEach((td,i)=>{if(!xs[i])return;td.classList.add(xs[i]);if(xs[i]==="x"&&!/^—?$/.test(td.textContent.trim()))d.push(`<span class="dl">${hs[i].textContent.trim()}</span> ${td.innerHTML}`)});
    if(d.length)tr.insertAdjacentHTML("afterend",`<tr class="det${tr.classList.contains("foot")?" foot":""}"><td colspan="${vis}">${d.join(" · ")}</td></tr>`)}})}
function bindTests(){
  const v=$("viewTests");
  $("tSel")?.addEventListener("change",e=>{T.cur=e.target.value;T.confirmDel=false;saveT();renderTests()});
  v.querySelectorAll("[data-tm]").forEach(b=>b.onclick=()=>{T.mode=b.dataset.tm;saveT();renderTests()});
  v.querySelectorAll("[data-rt]").forEach(b=>b.onclick=()=>{T.rtype=b.dataset.rt;saveT();renderTests()});
  v.querySelectorAll("[data-n25]").forEach(b=>b.onclick=()=>{T.n25=b.dataset.n25;saveT();renderTests()});
  v.querySelectorAll("[data-tg]").forEach(b=>b.onclick=()=>{T.group=b.dataset.tg;saveT();renderTests()});
  v.querySelectorAll("[data-p4]").forEach(b=>b.onclick=()=>{T.p400=b.dataset.p4;saveT();renderTests()});
  v.querySelectorAll("[data-p25]").forEach(b=>b.onclick=()=>{T.p25=b.dataset.p25;saveT();renderTests()});
  v.querySelectorAll("[data-p6]").forEach(b=>b.onclick=()=>{T.p600=b.dataset.p6;saveT();renderTests()});
  compactRows(v);
  if(!$("tNewBtn"))return;
  $("tNewBtn").onclick=()=>{$("tNew").hidden=false;$("tDate").focus()};
  $("tCancel").onclick=()=>{$("tNew").hidden=true};
  $("tCreate").onclick=async()=>{const date=$("tDate").value,type=$("tType").value,course=$("tCourse").value,note=$("tNote").value.trim();
    if(!date){$("tNewMsg").textContent="Choisis une date.";return}const id=date+"__"+type;
    if(T.sessions.find(s=>s.id===id)){T.cur=id;saveT();T.status="Cette séance existait déjà : ouverte telle quelle (bassin et note inchangés).";renderTests();return}
    try{$("tCreate").disabled=true;await S.db.collection("tests").doc(id).set({date,type,course,note,entries:{}});T.cur=id;saveT();renderTests()}
    catch(err){$("tNewMsg").className="msg err";$("tNewMsg").textContent="Création refusée ("+(err.code||"erreur")+").";$("tCreate").disabled=false}};
  if($("tDel"))$("tDel").onclick=async()=>{if(!T.confirmDel){T.confirmDel=true;renderTests();return}
    try{await S.db.collection("tests").doc(T.cur).delete();T.confirmDel=false;T.cur=null;saveT()}catch(err){setStatus("Suppression refusée.",true)}};
  if($("tDelNo"))$("tDelNo").onclick=()=>{T.confirmDel=false;renderTests()};
  if($("tLac"))$("tLac").onchange=e=>{T.showLac=e.target.checked;saveT();renderTests()};
  $("tHist")?.addEventListener("change",e=>{T.hist=e.target.value;saveT();renderTests()});
  v.querySelectorAll(".tin").forEach(i=>{
    i.addEventListener("change",()=>{const k=i.dataset.k,f=i.dataset.f,val=parseField(f,i.value);
      if(Number.isNaN(val)){i.classList.add("bad");setStatus(fieldKind(f)==="time"?(/^r\d$/.test(f)?"Temps de 400 attendu entre 3:00 et 10:00 (ex. 4:32.10).":/^p\d$/.test(f)?"Passage au 200 attendu entre 1:20 et 5:00, plus court que le temps du 400 (ex. 2:15.30).":f==="t"?"Temps final du 600 attendu entre 5:00 et 15:00 (ex. 7:45.3).":P600.some(([,g])=>g===f)?(d=>`Passage au ${d} attendu entre ${fmt(d*50)} et ${fmt(d*150)} (temps cumulé).`)(P600.find(([,g])=>g===f)[0]):"Temps de 25 m attendu entre 8 et 60 s (ex. 13.45)."):fieldKind(f)==="lac"?"Lactate attendu entre 0 et 30 mmol/L.":"FC attendue entre 40 et 230.",true);return}
      if(/^[rp]\d$/.test(f)&&val!=null){const c0=T.sessions.find(s=>s.id===T.cur),e0=(c0&&c0.entries&&c0.entries[k])||{},n=f.slice(1),pp=f[0]==="p"?val:e0["p"+n],rr=f[0]==="r"?val:e0["r"+n];
        if(pp&&rr&&(pp>=rr||pp<rr*.4)){i.classList.add("bad");setStatus("Le passage au 200 doit être plus court que le temps du 400, et en être au moins 40 %.",true);return}}
      if(/^[apbr]\d$/.test(f)&&val!=null){const c0=T.sessions.find(s=>s.id===T.cur),e0=c0?.entries?.[k]||{},q=P400(f.slice(1)).map(([,g])=>g===f?val:e0[g]).filter(Boolean);
        if(q.some((x,j)=>j&&x<=q[j-1])){i.classList.add("bad");setStatus("Les passages doivent augmenter : 100 < 200 < 300 < 400 (temps cumulés depuis le départ du 400).",true);return}}
      if(P600.some(([,g])=>g===f)&&val!=null){const c0=T.sessions.find(s=>s.id===T.cur),e0=c0?.entries?.[k]||{},q=P600.map(([,g])=>g===f?val:e0[g]).filter(Boolean);
        if(q.some((x,j)=>j&&x<=q[j-1])){i.classList.add("bad");setStatus("Les passages doivent augmenter : 100 < 200 < … < 600 (temps cumulés depuis le départ).",true);return}}
      i.classList.remove("bad");i.value=showField(f,val);
      const cur=T.sessions.find(s=>s.id===T.cur);if(cur)cur.entries={...(cur.entries||{}),[k]:{...(cur.entries?.[k]||{}),[f]:val}};
      writeEntry(T.cur,k,f,val);
      if(cur&&P600.some(([,g])=>g===f)){const l=document.getElementById(`l6-${k}`);if(l)l.innerHTML=calc600(cur.entries[k]||{})}
      if(cur&&/^[rpab]\d$/.test(f)){const e=cur.entries[k]||{};for(const j of[1,2,3,4]){const el=document.getElementById(`pc-${k}-${j}`);if(el)el.innerHTML=repCalc(e,j)}
        const d=document.getElementById(`d14-${k}`);if(d)d.innerHTML=e.r1&&e.r4?stepSpan(e.r1,e.r4):""}});
    i.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();const all=[...v.querySelectorAll(".tin")],n=all[all.indexOf(i)+1];if(n)n.focus();else i.blur()}});
  });
}

/* ---------- contrôles ---------- */
function syncSeg(){
  document.querySelectorAll("[data-course]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.course===S.course));
  document.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.period===S.period));
  document.querySelectorAll("[data-sort]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.sort===S.sort));
}
$("filters").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.id==="mineBtn")return openMine();
  if(b.dataset.course)S.course=b.dataset.course;if(b.dataset.period)S.period=b.dataset.period;if(b.dataset.sort)S.sort=b.dataset.sort;S.open=null;saveUi();render()});
function setView(v){if(v==="tests"&&!isAdmin())v="ath";S.view=v;try{sessionStorage.setItem("ct-view",v)}catch(e){}
  for(const[id,n]of[["tabAth","ath"],["tabTests","tests"],["tabComp","comp"],["tabSuivi","suivi"]])$(id).setAttribute("aria-pressed",v===n);
  $("viewAth").hidden=v!=="ath";$("viewTests").hidden=v!=="tests";$("viewComp").hidden=v!=="comp";$("viewSuivi").hidden=v!=="suivi";
  $("filters").hidden=v==="tests"||v==="comp"||v==="suivi";$("sortWrap").hidden=v!=="ath";$("favFab").hidden=v!=="comp";render()}
$("favFab").onclick=()=>{SUIVI.fav();setView("suivi");window.scrollTo(0,0)};
$("tabAth").onclick=()=>setView("ath");$("tabTests").onclick=()=>setView("tests");$("tabComp").onclick=()=>setView("comp");$("tabSuivi").onclick=()=>setView("suivi");

/* Couleurs de série (graphiques des tests). */
function colorFor(i){return`var(--s${i%8+1})`}
$("viewTests").addEventListener("pointermove",e=>{const c=e.target.closest(".profchart .pt"),t=$("ptip");
  if(!c){t.hidden=true;return}const box=c.closest(".profchart");t.innerHTML=PCTIPS[box.id]?.[+c.dataset.t]||"";t.hidden=false;
  t.style.left=Math.min(e.clientX+12,innerWidth-t.offsetWidth-8)+"px";t.style.top=(e.clientY+12)+"px"});
function render(){
  syncSeg();
  if(!S.sel||!S.athletes[S.sel]){const first=rosterFlat().find(([k])=>S.swims.some(s=>s.athlete===k));S.sel=first?first[0]:null}
  renderSide();if(S.view==="suivi")SUIVI.render();else if(S.view==="ath")renderAth();else if(S.view==="comp"){if(!typingNote())renderComp()}else if(!document.activeElement?.classList?.contains("tin"))renderTests();
}

/* ---------- import Lenex ---------- */
$("importBtn").onclick=()=>{if(!S.db){showImport(`<p class="msg err">La base n'est pas disponible dans cette vue : l'import est impossible ici.</p>`);return}$("fileIn").click()};
function showImport(html){const p=$("importPanel");p.innerHTML=html;p.hidden=!html}
async function readLenex(file){
  const buf=await file.arrayBuffer();const head=new Uint8Array(buf.slice(0,2));
  if(head[0]===0x50&&head[1]===0x4b){const zip=await JSZip.loadAsync(buf);const f=Object.values(zip.files).find(f=>/\.(lef|xml)$/i.test(f.name));if(!f)throw new Error("Aucun fichier .lef dans l'archive.");return await f.async("string")}
  return new TextDecoder().decode(buf);
}
const toCs=t=>{if(!t||t==="NT")return null;const[h,m,s]=t.split(":");return Math.round((+h*3600+ +m*60+ +s)*100)};
function parseLenex(xml){
  const doc=new DOMParser().parseFromString(xml,"application/xml");if(doc.querySelector("parsererror"))throw new Error("Fichier Lenex illisible.");
  const meet=doc.querySelector("MEET");if(!meet)throw new Error("Aucune compétition dans ce fichier.");
  const mc=meet.getAttribute("course");const ev={};const dates=[];
  meet.querySelectorAll("SESSION").forEach(s=>{const date=s.getAttribute("date");dates.push(date);
    s.querySelectorAll("EVENT").forEach(e=>{const st=e.querySelector("SWIMSTYLE");if(!st)return;
      ev[e.getAttribute("eventid")]={d:+st.getAttribute("distance"),s:st.getAttribute("stroke"),relay:+(st.getAttribute("relaycount")||1)>1,r:e.getAttribute("round")||"",date,c:s.getAttribute("course")||mc}})});
  dates.sort();const city=meet.getAttribute("city")||"";
  const info={key:dates[0]+"-"+slug(city),name:meet.getAttribute("name")||"",city,nation:meet.getAttribute("nation")||"",course:mc,date:dates[0]};
  const athletes=[];
  meet.querySelectorAll("CLUB").forEach(club=>club.querySelectorAll(":scope > ATHLETES > ATHLETE").forEach(a=>{
    const g=n=>a.getAttribute(n)||"";const key=slug(g("lastname"))+"-"+slug(g("firstname"));const res=[];
    a.querySelectorAll("RESULT").forEach(r=>{const e=ev[r.getAttribute("eventid")];if(!e||e.relay||!e.d)return;
      const sp=[...r.querySelectorAll("SPLIT")].map(x=>[+x.getAttribute("distance"),toCs(x.getAttribute("swimtime"))]).filter(x=>x[1]!=null).sort((x,y)=>x[0]-y[0]);
      const t=toCs(r.getAttribute("swimtime")),st=r.getAttribute("status")||"";
      res.push({d:e.d,s:e.s,r:e.r,c:e.c,date:e.date,t,p:+(r.getAttribute("points")||0)||(st?0:aquaPts(a.getAttribute("gender"),e.c,e.d,e.s,t)),st,sp:sp.filter(x=>x[0]<e.d)})});
    athletes.push({key,first:g("firstname"),last:g("lastname"),birth:g("birthdate"),gender:g("gender"),swrid:g("swrid"),club:club.getAttribute("name")||"",clubCode:club.getAttribute("code")||"",res})}));
  return{info,athletes};
}
let pending=null;
$("fileIn").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const xml=await readLenex(f);
    {const d=new DOMParser().parseFromString(xml,"application/xml");if(d.querySelector("parsererror"))throw new Error("Fichier Lenex illisible.");
     if(!d.querySelector("RESULT")&&d.querySelector("ENTRY"))return showEntriesImport(parseEntries(d))}
    const p=parseLenex(xml);pending=p;
    const mine=p.athletes.filter(a=>S.athletes[a.key]&&a.res.length);
    const others=p.athletes.filter(a=>!S.athletes[a.key]&&a.res.length&&a.clubCode==="LA");
    showImport(`<h3>${esc(p.info.name)} · ${esc(p.info.city)} · ${fmtDate(p.info.date)} · ${p.info.course==="LCM"?"50 m":"25 m"}</h3>
      <p>${mine.length} de tes nageurs trouvés : ${mine.map(a=>esc(a.first+" "+a.last)).join(", ")||"aucun"}.</p>
      ${others.length?`<p class="muted" style="margin:8px 0 0">Autres nageurs de LA dans ce fichier : coche ceux à ajouter à ta liste.</p><div class="unk">${others.map(a=>`<label><input type="checkbox" value="${esc(a.key)}" id="add-${esc(a.key)}"> ${esc(a.first)} ${esc(a.last)} <span class="muted">(${esc(a.birth.slice(0,4))})</span></label>`).join("")}</div>`:""}
      <div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="doImport">Importer</button><button class="btn ghost" id="cancelImport">Annuler</button></div><div id="impMsg" class="msg"></div>`);
    $("cancelImport").onclick=()=>{pending=null;showImport("")};$("doImport").onclick=doImport;
  }catch(err){showImport(`<p class="msg err">${esc(err.message||err)}</p><button class="btn ghost" onclick="showImport('')">Fermer</button>`)}});
async function doImport(){
  const p=pending;if(!p)return;const btn=$("doImport");btn.disabled=true;
  const add=new Set([...document.querySelectorAll("#importPanel .unk input:checked")].map(i=>i.value));
  let n=0;
  try{
    for(const a of p.athletes){if(!a.res.length)continue;const known=S.athletes[a.key];if(!known&&!add.has(a.key))continue;
      const body={...(known||{group:"Autres"}),first:a.first,last:a.last,birth:a.birth,gender:a.gender};if(a.swrid)body.swrid=a.swrid;
      await S.db.collection("athletes").doc(a.key).set(body);
      await S.db.collection("swims").doc(a.key+"__"+p.info.key).set({athlete:a.key,meet:p.info,results:a.res});n++;
      $("impMsg").textContent=`${n} nageur(s) importé(s)…`}
    $("impMsg").textContent=`Import terminé : ${n} nageur(s). Réimporter le même fichier remplace les résultats sans doublon.`;pending=null;
  }catch(err){$("impMsg").className="msg err";$("impMsg").textContent=err.code==="invalid_argument"?"Écriture refusée : seul le propriétaire peut importer.":"Import interrompu ("+(err.code||err.message)+"). Réessaie : les nageurs déjà importés ne seront pas dupliqués.";btn.disabled=false}
}


/* ---------- compétition : feuille de route ----------
   Collection "meets" : un document par compétition, même clé que les imports de résultats (1re date + ville),
   créé depuis le Lenex d'engagements : { info:{key,name,city,course,start,end}, sessions:[{n,date,warm,time,c}],
   events:[{id,n,d,s,rc,relay,r,g,date,sess,time,c}], entries:[individuel {a,first,last,ev,et,ec,heat,lane,st} | relais {relay,team,ev,et,legs:[{pos,a,first,last}]}] }
   Collection "notes" : un document par nageur et par course, id = nageur__date__distance-nage (relais : nageur__date__R<n° épreuve>).
   { a, date, d, s, r, relay, ev, meet:{key,name,city,course}, tags:{dep,coul,vir,all,fin : 1 | -1}, text }
   Les notes ne dépendent pas de la feuille de route : elles restent après l'archivage et se rattachent au résultat
   (même nageur, même jour, même épreuve) dès que le Lenex des résultats est importé. */
const TAGS=[["dep","Départ"],["coul","Coulées"],["vir","Virages"],["all","Allure"],["fin","Finish"]];
const TAGL={dep:"Départ",coul:"Coulées",vir:"Virages",all:"Allure",fin:"Finish",nage:"Nage",tech:"Technique",deb:"Début",m1:"1re moitié",m2:"2e moitié",end:"Fin",s_fly:"Pap",s_back:"Dos",s_breast:"Brasse",s_free:"NL"};
/* Étiquettes selon la course : sprint, demi-fond, fond ; 4 nages : une étiquette par nage. */
function tagsFor(d,s){d=+d||0;const k=d<=100?["dep","coul","vir","nage","fin"]:d<=400?["dep","vir","all","tech"]:["deb","m1","m2","end"];
  if(s==="MEDLEY")k.push("s_fly","s_back","s_breast","s_free");return k.map(x=>[x,TAGL[x]])}
const GENDER={M:"Messieurs",F:"Dames",X:"Mixte"};
const LEG_MEDLEY=["BACK","BREAST","FLY","FREE"];
const C={meets:[],notes:{},x:{},pick:null,mode:"day",day:null,ath:null,confirmDel:false};
try{const v=JSON.parse(localStorage.getItem("ct-comp")||"{}");Object.assign(C,{mode:v.mode||"day",ath:v.ath||null})}catch(e){}
function saveC(){try{localStorage.setItem("ct-comp",JSON.stringify({mode:C.mode,ath:C.ath}))}catch(e){}}
const isoToday=()=>CU.isoDay(new Date());
function addDays(d,n){const t=new Date(d+"T12:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
const dayLong=d=>new Date(d+"T12:00:00").toLocaleDateString("fr-CH",{weekday:"long",day:"numeric",month:"long"});
const dayShort=d=>new Date(d+"T12:00:00").toLocaleDateString("fr-CH",{weekday:"short",day:"2-digit",month:"2-digit"});
/* Une compétition reste dans l'onglet jusqu'au mardi qui suit sa dernière réunion ; le mercredi, elle disparaît
   (ses résultats et ses notes restent dans l'onglet Nageur). */
function wedAfter(d){let x=addDays(d,1);while(new Date(x+"T12:00:00Z").getUTCDay()!==3)x=addDays(x,1);return x}
const isActive=m=>isoToday()<wedAfter(m.info.end);
/* Compétitions de l'onglet : en cours ou à venir, et avec au moins un engagé visible (feuille commune : celle où seul l'autre entraîneur a des nageurs n'apparaît pas). */
function shownMeets(){const k=myKeys();return C.meets.filter(m=>isActive(m)&&(m.entries||[]).some(x=>entryMine(x,k))).sort((a,b)=>a.info.start.localeCompare(b.info.start))}
const evLabel=e=>e.relay?`${e.rc}×${e.d} ${STROKES[e.s]||e.s}`:evName(e.d,e.s);
const legStroke=(e,pos)=>e.s==="MEDLEY"?LEG_MEDLEY[pos-1]||"FREE":e.s;
const nidInd=(a,e)=>`${a}__${e.date}__${e.d}-${e.s}${e.r==="FIN"?"-FIN":""}`;
/* Collection "meetx" : saisies faites pendant la compétition, à part de la feuille de route pour survivre à un réimport.
   { dns:{<id course>:1}, fin:{<id course qualificative>:{date}}, t:{<id course>:centièmes} } — id = celui des notes. */
const X=k=>C.x[k]||{dns:{},fin:{},t:{}};
const xLive=o=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>v!=null));
const xQ={};
/* Document commun aux entraîneurs : seules les cases changées partent (update, null = case retirée), sinon l'écriture d'un appareil
   effacerait les saisies que l'autre a faites depuis sa dernière relecture. */
function writeX(k,mut){const cur=X(k),nx={dns:{...cur.dns},fin:{...cur.fin},t:{...cur.t}};mut(nx);C.x[k]=nx;
  const ch={};for(const s of["dns","fin","t"])for(const id of new Set([...Object.keys(cur[s]),...Object.keys(nx[s])]))
    if(JSON.stringify(cur[s][id])!==JSON.stringify(nx[s][id]))(ch[s]=ch[s]||{})[id]=nx[s][id]??null;
  if(!Object.keys(ch).length)return;
  xQ[k]=(xQ[k]||Promise.resolve()).then(()=>S.db.collection("meetx").doc(k).update(ch)).then(()=>setCStatus("Enregistré"),err=>setCStatus("Non enregistré ("+(err.code||"erreur")+"). Réessaie.",true))}
const nidRel=(a,e)=>`${a}__${e.date}__R${e.n||e.id}`;

/* Feuille de route commune aux entraîneurs : chacun n'y voit que ses nageurs. Un nageur absent du carnet (Lenex du club) reste affiché comme avant ;
   celui d'un autre entraîneur non. Relais : affiché si l'un des relayeurs est à moi, ou si aucun n'est à un autre entraîneur. */
function entryMine(x,keys){keys=keys||myKeys();const ok=a=>!a||!S.athletes[a]||keys.has(a);
  return x.relay?(x.legs||[]).some(l=>l.a&&keys.has(l.a))||(x.legs||[]).every(l=>ok(l.a)):ok(x.a)}
function parseEntries(doc){
  const meet=doc.querySelector("MEET");if(!meet)throw new Error("Aucune compétition dans ce fichier.");
  const mc=meet.getAttribute("course")||"SCM";const sessions=[],events={},heats={};
  meet.querySelectorAll("SESSION").forEach(s=>{const date=s.getAttribute("date"),n=+s.getAttribute("number")||sessions.length+1,c=s.getAttribute("course")||mc;
    sessions.push({n,date,warm:(s.getAttribute("warmupfrom")||"").slice(0,5),time:(s.getAttribute("daytime")||"").slice(0,5),c});
    s.querySelectorAll("EVENT").forEach(e=>{const st=e.querySelector("SWIMSTYLE");if(!st)return;const rc=+(st.getAttribute("relaycount")||1);
      e.querySelectorAll("HEAT").forEach(h=>{heats[h.getAttribute("heatid")]=+h.getAttribute("number")||null});
      events[e.getAttribute("eventid")]={id:e.getAttribute("eventid"),n:+e.getAttribute("number")||0,d:+st.getAttribute("distance"),s:st.getAttribute("stroke"),rc,relay:rc>1,
        r:e.getAttribute("round")||"",g:e.getAttribute("gender")||"",date,sess:n,time:(e.getAttribute("daytime")||"").slice(0,5),c}})});
  if(!sessions.length)throw new Error("Aucune réunion dans ce fichier.");
  const dates=sessions.map(s=>s.date).sort(),city=meet.getAttribute("city")||"";
  const info={key:dates[0]+"-"+slug(city),name:meet.getAttribute("name")||"",city,course:mc,start:dates[0],end:dates[dates.length-1]};
  const entries=[],used=new Set(),et=en=>toCs(en.getAttribute("entrytime"))||null;
  const pos=en=>({heat:heats[en.getAttribute("heatid")]||null,lane:+en.getAttribute("lane")||null,st:en.getAttribute("status")||""});
  meet.querySelectorAll("CLUB").forEach(club=>{const byId={};
    club.querySelectorAll(":scope > ATHLETES > ATHLETE").forEach(a=>{const g=n=>a.getAttribute(n)||"";
      const ath={a:slug(g("lastname"))+"-"+slug(g("firstname")),first:g("firstname"),last:g("lastname")};byId[g("athleteid")]=ath;
      a.querySelectorAll("ENTRY").forEach(en=>{const ev=events[en.getAttribute("eventid")];if(!ev||ev.relay)return;
        entries.push({...ath,ev:ev.id,et:et(en),ec:en.getAttribute("entrycourse")||"",...pos(en)});used.add(ev.id)})});
    club.querySelectorAll(":scope > RELAYS > RELAY").forEach(rl=>rl.querySelectorAll(":scope > ENTRIES > ENTRY").forEach(en=>{
      const ev=events[en.getAttribute("eventid")];if(!ev||!ev.relay)return;
      let ps=[...en.querySelectorAll("RELAYPOSITION")];if(!ps.length)ps=[...rl.querySelectorAll(":scope > RELAYPOSITIONS > RELAYPOSITION")];
      const legs=ps.map(p=>({pos:+p.getAttribute("number"),...(byId[p.getAttribute("athleteid")]||{a:"",first:"Nageur",last:"inconnu"})})).filter(l=>l.pos>0).sort((x,y)=>x.pos-y.pos);
      const team=rl.getAttribute("name")||`${club.getAttribute("shortname")||club.getAttribute("name")||"Relais"} ${rl.getAttribute("number")||""}`.trim();
      entries.push({relay:true,team,ev:ev.id,et:et(en),legs,...pos(en)});used.add(ev.id)}));
  });
  return{info,sessions:sessions.sort((x,y)=>x.date.localeCompare(y.date)||x.n-y.n),events:Object.values(events).filter(e=>used.has(e.id)),entries};
}
let pendingMeet=null;
function showEntriesImport(m){
  const ind=m.entries.filter(x=>!x.relay),rel=m.entries.filter(x=>x.relay);
  if(!m.entries.length){showImport(`<p class="msg err">Aucun engagement dans ce fichier. Exporte le Lenex depuis ton outil d'inscription une fois les nageurs engagés.</p><button class="btn ghost" id="cancelImport">Fermer</button>`);$("cancelImport").onclick=()=>showImport("");return}
  pendingMeet=m;const names=new Set(ind.map(x=>x.a));rel.forEach(r=>r.legs.forEach(l=>l.a&&names.add(l.a)));
  const exists=C.meets.some(x=>x.id===m.info.key);
  showImport(`<h3>Engagements · ${esc(m.info.name)} · ${esc(m.info.city)} · ${meetDates(m.info)} · ${m.info.course==="LCM"?"50 m":"25 m"}</h3>
    <p>${names.size} nageurs · ${ind.length} départs individuels · ${rel.length} relais.</p>
    <p class="muted" style="margin:4px 0 0">${exists?"Cette compétition a déjà une feuille de route : elle sera remplacée. Les notes déjà prises sont conservées.":"La feuille de route s'affiche dans l'onglet Compétition jusqu'à deux jours après la dernière réunion."}</p>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="doMeet">${exists?"Remplacer la feuille de route":"Créer la feuille de route"}</button><button class="btn ghost" id="cancelImport">Annuler</button></div><div id="impMsg" class="msg"></div>`);
  $("cancelImport").onclick=()=>{pendingMeet=null;showImport("")};
  $("doMeet").onclick=async()=>{const p=pendingMeet;if(!p)return;$("doMeet").disabled=true;
    try{await S.db.collection("meets").doc(p.info.key).set({...p,imported:new Date().toISOString()});pendingMeet=null;showImport("");C.pick=p.info.key;C.day=null;setView("comp")}
    catch(err){$("impMsg").className="msg err";$("impMsg").textContent=err.code==="invalid_argument"?"Écriture refusée : seul le propriétaire peut importer.":"Enregistrement refusé ("+(err.code||err.message)+"). Réessaie.";$("doMeet").disabled=false}};
}
const meetDates=i=>i.end&&i.end!==i.start?`${fmtDate(i.start)} – ${fmtDate(i.end)}`:fmtDate(i.start);

/* Meilleur temps avant la compétition, dans un bassin donné. */
/* Dernière course valide avant la compétition, même épreuve, même bassin. */
function lastOf(a,d,s,c,before){let b=null;for(const r of racesOf(a))if(valid(r)&&r.d===d&&r.s===s&&r.c===c&&r.date<before&&(!b||r.date>b.date))b=r;return b}
/* MPP : mêmes règles que la fiche nageur, un temps de passage peut battre une course complète (splitBests). */
function mppOf(a,d,s,c,before){const rs=racesOf(a).filter(r=>valid(r)&&r.s===s&&r.c===c&&r.date<before);return pbBests(splitBests(rs,bests(rs),(S.athletes[a]||{}).gender),a,x=>x.s===s&&x.c===c&&x.date<before)[d+"-"+s]||null}
function resultOf(a,e){const f=e.r==="FIN";return racesOf(a).find(r=>r.date===e.date&&r.d===e.d&&r.s===e.s&&(r.r==="FIN")===f)}
function splitsTable(r){
  const pts=[...(r.sp||[]).filter(x=>x[0]<r.d),[r.d,r.t]];let pt=0;
  return`<table class="splits"><tbody>${pts.map(([d,t])=>{const seg=t-pt;pt=t;return`<tr><td class="muted">${d} m</td><td class="r">${fmt(t)}</td><td class="r muted">${fmt(seg)}</td></tr>`}).join("")}</tbody></table>`}
function mppCell(lbl,r){return`<div><dt>${lbl}</dt><dd>${r?fmt(r.t):"—"}${r?`<small>${fmtDate(r.date)}${r.fromSplit?` · passage du ${r.fromSplit}`:r.fromPb?(r.pbSrc==="Team Manager"?` · ${esc(r.meet.name)} · Team Manager`:" · swimrankings"):""}</small>`:""}</dd></div>`}
/* Passages vidéo 15 / 35 / 65 / 85 m (50 et 100 m, tout bassin) : temps cumulés depuis le signal, en centièmes,
   enregistrés dans la note de la course (champ sv). Découpage : Départ (0–15), Virage (segment qui contient un mur),
   Nage (segment sans mur), Finish (dernier segment). Le temps officiel au mur, s'il existe, coupe le virage en entrée / sortie. */
const SVM=d=>+d===50?[15,35]:+d===100?[15,35,65,85]:[];
const SVL={dep:"Départ",vir:"Virage",nage:"Nage",fin:"Finish"};
function svPhases(d,c,T,sv,sp){d=+d;
  const L=c==="LCM"?50:25,P={0:0};for(const[x,t]of sp||[])if(x%L===0&&x<d)P[x]=t;if(T)P[d]=T;
  const V={...P};for(const k of SVM(d))if(sv&&sv[k])V[k]=sv[k];
  const B=[0,...SVM(d),d],out=[];
  for(let i=1;i<B.length;i++){const a=B[i-1],b=B[i],w=[];for(let x=L;x<d;x+=L)if(x>a&&x<b)w.push(x);
    const k=a===0?"dep":b===d?"fin":w.length?"vir":"nage",t=V[a]!=null&&V[b]!=null?V[b]-V[a]:null;
    const sub=k==="vir"&&w.length===1&&P[w[0]]!=null&&V[a]!=null&&V[b]!=null?[P[w[0]]-V[a],V[b]-P[w[0]]]:null;
    out.push({k,a,b,t,w:w[0],sub})}
  return out}
/* Analyse précédente du même nageur : même épreuve, même bassin, avant cette course. */
function svPrev(a,d,s,c,date,id){let b=null;
  for(const[k,n]of Object.entries(C.notes))if(k!==id&&n.a===a&&!n.relay&&+n.d===+d&&n.s===s&&n.meet&&n.meet.course===c&&n.date<=date&&n.sv&&SVM(d).some(x=>n.sv[x])&&(n.date<date||(n.r!=="FIN"&&id.endsWith("-FIN")))&&(!b||n.date>b.date||(n.date===b.date&&n.r==="FIN")))b=n;
  if(!b)return null;const r=racesOf(a).find(x=>x.date===b.date&&+x.d===+d&&x.s===s&&(x.r==="FIN")===(b.r==="FIN"));
  return{n:b,ph:svPhases(d,c,r&&valid(r)?r.t:null,b.sv,r?r.sp:[])}}
function svRes(id,meta,ctx){const n=C.notes[id]||{},sv=n.sv||{};if(!SVM(meta.d).some(x=>sv[x]))return"";
  const ph=svPhases(meta.d,ctx.c,ctx.T,sv,ctx.sp),pv=svPrev(meta.a,meta.d,meta.s,ctx.c,meta.date,id);
  return`<table class="splits svt"><thead><tr><th class="muted">Phase</th><th class="r muted">Temps</th><th class="r muted">m/s</th>${pv?`<th class="r muted">vs ${fmtDate(pv.n.date).slice(0,5)}</th>`:""}</tr></thead><tbody>${ph.map((x,i)=>{const p=pv&&pv.ph[i];
    return`<tr><td>${SVL[x.k]} <span class="muted">${x.a}–${x.b}</span>${x.sub?`<div class="pc" style="text-align:left">entrée ${fmt(x.sub[0])} · sortie ${fmt(x.sub[1])}${p&&p.sub?` <span class="muted">(${fmt(p.sub[0])} · ${fmt(p.sub[1])})</span>`:""}</div>`:""}</td>
    <td class="r">${x.t!=null?fmt(x.t):"—"}</td><td class="r">${x.t?((x.b-x.a)/(x.t/100)).toFixed(2):""}</td>${pv?`<td class="r">${x.t!=null&&p&&p.t!=null?dSpan(x.t-p.t,true):""}</td>`:""}</tr>`}).join("")}</tbody></table>`}
function svBlock(id,meta,ctx){if(!ctx||meta.relay||!SVM(meta.d).length)return"";const sv=(C.notes[id]||{}).sv||{};
  return`<div class="svb" data-ctx="${esc(JSON.stringify(ctx))}"><div class="svrow">${SVM(meta.d).map(x=>`<label>${x}<input class="tin svin" data-m="${x}" inputmode="decimal" autocomplete="off" placeholder="ss.cc" value="${sv[x]?fmt(sv[x]):""}" aria-label="Temps au ${x} m"></label>`).join("")}</div><div class="svres">${svRes(id,meta,ctx)}</div></div>`}
function noteBox(id,meta,svctx){
  const n=C.notes[id]||{},t=n.tags||{};
  return`<div class="nbox" data-nid="${esc(id)}" data-meta="${esc(JSON.stringify(meta))}"><div class="tags" role="group" aria-label="Exécution">${tagsFor(meta.d,meta.s).filter(([k])=>shows(k)).map(([k,l])=>{const v=t[k]||0;
    return`<button type="button" class="tag${v>0?" plus":v<0?" minus":""}" data-tag="${k}" aria-label="${l} : ${v>0?"réussi":v<0?"à travailler":"non noté"}">${l}<span>${v>0?" +":v<0?" −":""}</span></button>`}).join("")}${shows("resp")&&+meta.d===50&&(meta.s==="FREE"||meta.s==="FLY")?`<span class="respc"><span class="muted">Respi</span><button type="button" class="respb" data-resp="-1" aria-label="Une respiration de moins">−</button><b data-respv>${n.resp||0}</b><button type="button" class="respb" data-resp="1" aria-label="Une respiration de plus">+</button></span>`:""}</div>${shows("sv")?svBlock(id,meta,svctx):""}
    ${shows("text")?`<textarea class="ntxt" id="nt-${esc(id)}" rows="2" placeholder="Note sur la course">${esc(n.text||"")}</textarea>`:""}</div>`}
function noteMeta(m,e,a,ev){return{a,date:e.date,d:e.d,s:e.s,r:e.r,relay:!!e.relay,ev,meet:{key:m.info.key,name:m.info.name,city:m.info.city,course:e.c}}}

function indCard(m,e,en,forAth,srcId){
  const id=nidInd(en.a,e),x=X(m.id),dns=!!x.dns[id],fin=e.r!=="FIN"&&!!x.fin[id],man=x.t[id];
  const c=e.c,p25=c==="SCM"?mppOf(en.a,e.d,e.s,"SCM",m.info.start):null,p50=mppOf(en.a,e.d,e.s,"LCM",m.info.start),ref=c==="SCM"?p25:p50,res=resultOf(en.a,e),lv=LIVE.result(m,e,en.a),eh=en.heat||(lv&&lv.heat)||null,el=en.lane||(lv&&lv.lane)||null;
  const where=[LIVE.heatLabel(eh,lv&&lv.heats),el?`couloir ${el}`:"",lv&&lv.time?lv.time:""].filter(Boolean).join(" · ");
  const head=forAth?`<h4>${evLabel(e)}<small>Épr. ${e.n}${e.r&&e.r!=="TIM"?" · "+roundName(e.r):""}${e.time?" · "+e.time:""}</small></h4>`
    :`<h4><span><button type="button" class="lnk" data-goath="${esc(en.a)}">${esc(en.first)} ${esc(en.last)}</button>${(k=>k?` <span class="muted cat">${esc(k)}</span>`:"")(LIVE.cat(m,e,en.a))}</span><small>${esc(where)}</small></h4>`;
  const ec=en.ec&&en.ec!==c?`<small>bassin ${en.ec==="LCM"?"50":"25"} m</small>`:"";
  const pre=e.r==="FIN"?LIVE.prelim(m,e,en.a):null;
  let nums=pre&&pre.swim!=null?`<div><dt>Séries</dt><dd>${fmt(pre.swim)}${pre.place>0?`<small>${pre.place===1?"1er":pre.place+"e"} des séries</small>`:""}</dd></div>`:`<div><dt>Inscription</dt><dd>${en.et?fmt(en.et):"NT"}${ec}</dd></div>`;
  nums+=c==="SCM"?mppCell("MPP 25",p25)+mppCell("MPP 50",p50):mppCell("MPP 50",p50);
  {const l=lastOf(en.a,e.d,e.s,c,m.info.start);nums+=mppCell(`Dernier ${c==="SCM"?"25":"50"}`,l)}
  if(lv&&lv.kind==="res")nums+=LIVE.nums(lv,ref,pre&&pre.swim!=null?pre.swim:en.et,e.r==="FIN");
  else if(res)nums+=`<div class="res"><dt>Réalisé</dt><dd>${res.st?`<span class="pill dq">${esc(res.st)}</span>`:fmt(res.t)}${!res.st&&ref?`<small>${dSpan(res.t-ref.t,true)} vs MPP</small>`:""}</dd></div>${res.rt?`<div><dt>Réaction</dt><dd>${esc(LIVE.fmtRt(res.rt))}</dd></div>`:""}`;
  else if(dns)nums+=`<div class="res"><dt>Réalisé</dt><dd><span class="pill dq">Forfait</span></dd></div>`;
  else if(e.r==="FIN"){const pt=x.t[srcId];if(pt)nums+=`<div><dt>Temps séries</dt><dd>${fmt(pt)}${ref?`<small>${dSpan(pt-ref.t,true)} vs MPP</small>`:""}</dd></div>`}
  else if(fin)nums+=`<div class="res"><dt><label for="rt-${esc(id)}">Temps séries</label></dt><dd><input class="tin rt" id="rt-${esc(id)}" data-nid="${esc(id)}" inputmode="decimal" autocomplete="off" placeholder="0:00.00" value="${man?fmt(man):""}">${man&&ref?`<small>${dSpan(man-ref.t,true)} vs MPP</small>`:""}</dd></div>`;
  const days=[...new Set(m.sessions.map(s=>s.date))];
  const act="";
  const sp=ref&&ref.sp&&ref.sp.length?`<details class="spl" data-k="mpp"><summary>Passages de la MPP ${c==="SCM"?"25":"50"}</summary>${splitsTable(ref)}</details>`:"";
  return`<div class="ccard${dns?" dns":""}${e.r==="FIN"?" fin":""}${LIVE.isFresh(m,e,en.a)?" fresh":""}" data-a="${esc(en.a)}">${head}${forAth&&where?`<div class="muted" style="font-size:13px;margin-top:-4px">${esc(where)}</div>`:""}<dl class="nums">${nums}</dl>${act}${LIVE.extraAny(lv,res,e,ref,sp)}${noteBox(id,noteMeta(m,e,en.a,evLabel(e)+(e.r==="FIN"?" finale":"")),{c,T:lv&&lv.kind==="res"&&lv.swim!=null&&lv.place>0?lv.swim:res&&valid(res)?res.t:null,sp:lv&&lv.kind==="res"?lv.sp:res?res.sp||[]:[]})}</div>`}
/* Finales ajoutées pendant la compétition : une carte de plus, même épreuve, round FIN. */
function finalsOf(m,evs,ents){const x=X(m.id),out=[];
  for(const en of ents){if(en.relay)continue;const e=evs[en.ev];if(!e)continue;const f=x.fin[nidInd(en.a,e)];
    if(f)out.push({x:en,e:{...e,r:"FIN",date:f.date||e.date,sess:999,time:""},src:nidInd(en.a,e)})}
  for(const lf of LIVE.finals(m,evs,ents))if(!out.some(o=>o.x.a===lf.x.a&&o.e.d===lf.e.d&&o.e.s===lf.e.s&&o.e.date===lf.e.date))out.push({...lf,src:nidInd(lf.x.a,evs[lf.x.ev])});
  return out}
function relCard(m,e,en,forAth){
  const c=e.c;const legs=en.legs.filter(l=>!forAth||l.a===forAth);
  const head=forAth?`<h4>Relais ${evLabel(e)}<small>Épr. ${e.n}${e.time?" · "+e.time:""}</small></h4>`:`<h4>${esc(en.team)}<small>${en.heat?"Série "+en.heat:""}${en.lane?" · couloir "+en.lane:""}</small></h4>`;
  const legHtml=legs.map(l=>{const st=legStroke(e,l.pos),p=l.a?mppOf(l.a,e.d,st,c,m.info.start):null;
    return`<div class="leg"><div class="who"><span><b>${l.pos}.</b> ${forAth?STROKE_LONG[st]:(l.a?`<button type="button" class="lnk" data-goath="${esc(l.a)}">${esc(l.first+" "+l.last)}</button>${(k=>k?` <span class="muted cat">${esc(k)}</span>`:"")(LIVE.cat(m,null,l.a))}`:esc(l.first+" "+l.last))+` <span class="muted">${STROKES[st]}</span>`}</span><span class="num muted">MPP ${e.d} ${STROKES[st]} ${p?`<b style="color:var(--fg)">${fmt(p.t)}</b>`:"—"}</span></div>
      ${l.a?noteBox(nidRel(l.a,e),{...noteMeta(m,e,l.a,"Relais "+evLabel(e)),d:e.d,s:st,leg:l.pos}):""}</div>`}).join("");
  return`<div class="ccard">${head}<dl class="nums"><div><dt>Inscription</dt><dd>${en.et?fmt(en.et):"NT"}</dd></div><div><dt>Équipe</dt><dd style="font-size:15px">${forAth?esc(en.team):en.legs.length+" nageurs"}</dd></div></dl>${legHtml}</div>`}

function renderComp(){
  const v=$("viewComp");v.classList.toggle("nosplit",!shows("split"));
  if(!S.db){v.innerHTML=S.dbFailed?`<div class="card empty-state"><b>Base indisponible</b>Ouvre cette page connecté à ton compte Claude pour voir la feuille de route.</div>`:`<div class="card empty-state"><b>Chargement de la compétition…</b>La feuille de route apparaît dès que la base répond.</div>`;return}
  const act=shownMeets(),ms=act;
  let m=act.find(x=>x.id===C.pick)||[...act].sort((a,b)=>a.info.start.localeCompare(b.info.start))[0]||null;
  const sel=ms.length?`<span><label class="l" for="cMeet">Compétition</label><select id="cMeet" class="tsel">${act.length?"":`<option value=""${m?"":" selected"}>Aucune en cours</option>`}${act.map(x=>`<option value="${esc(x.id)}"${m&&m.id===x.id?" selected":""}>${esc(x.info.name)} · ${fmtDate(x.info.start)}</option>`).join("")}</select></span>`:"";
  if(!m){v.innerHTML=`${sel?`<div class="ctl">${sel}</div>`:""}<div class="card empty-state"><b>Aucune compétition en cours</b>Les prochaines compétitions de tes nageurs apparaissent ici toutes seules.</div>`;return}
  const evs={};for(const e of m.events)evs[e.id]=e;
  const keys=myKeys(),ents=m.entries.filter(x=>evs[x.ev]&&entryMine(x,keys)),ind=ents.filter(x=>!x.relay),rel=ents.filter(x=>x.relay);
  const people={};for(const x of ind)people[x.a]=x;for(const r of rel)for(const l of r.legs)if(l.a&&!people[l.a])people[l.a]=l;
  const plist=Object.entries(people).sort((x,y)=>(x[1].last||"").localeCompare(y[1].last||"","fr"));
  const days=[...new Set(m.sessions.map(s=>s.date))];
  if(!days.includes(C.day))C.day=days.includes(isoToday())?isoToday():days.find(d=>d>=isoToday())||days[0];
  if(!people[C.ath])C.ath=plist[0]?.[0]||null;
  let h=`<div class="ctl">${sel}<span class="seg" role="group" aria-label="Affichage"><button data-cm="day" aria-pressed="${C.mode==="day"}">Par jour</button><button data-cm="ath" aria-pressed="${C.mode==="ath"}">Par nageur</button></span>
    <button class="btn ghost" id="cPrefs">Réglages des notes</button></div>
    ${LIVE.bar(m)}<div class="ahead"><div><h2>${esc(m.info.name)}</h2><div class="meta"><span>${esc(m.info.city)}</span><span>${meetDates(m.info)}</span><span>Bassin ${m.info.course==="LCM"?"50":"25"} m</span>${m.info.end<isoToday()?`<span class="pill dq">terminée</span>`:""}</div></div>
    <div class="kpis"><div class="kpi"><b>${plist.length}</b><span>Nageurs</span></div><div class="kpi"><b>${ind.length}</b><span>Départs indiv.</span></div><div class="kpi"><b>${rel.length||LIVE.relayCount(m)}</b><span>Relais</span></div><div class="kpi"><b>${finalsOf(m,evs,ents).length}</b><span>Finales</span></div></div></div>`;
  const sessOf=e=>m.sessions.find(s=>s.n===e.sess&&s.date===e.date)||m.sessions.find(s=>s.n===e.sess)||{};
  const sessHead=s=>`<h3 class="sh">Réunion ${s.n} <span class="muted shm">${s.warm?"échauffement "+s.warm:""}${s.warm&&s.time?" · ":""}${s.time?"début "+s.time:""}</span></h3>`;
  if(C.mode==="day"){
    h+=`<div class="ctl"><span class="seg dayseg" role="group" aria-label="Jour">${days.map(d=>`<button data-cd="${d}" aria-pressed="${d===C.day}">${dayShort(d)}</button>`).join("")}</span></div>`;
    /* Toute la journée dans l'ordre horaire : séries, relais et finales mêlés. */
    const tm=t=>/^\d{1,2}:\d\d/.test(t||"")?String(t).slice(0,5).padStart(5,"0"):"",items=[];
    for(const e of m.events.filter(e=>e.date===C.day)){const el=ents.filter(x=>x.ev===e.id).sort((x,y)=>x.relay||y.relay?0:LIVE.heatKey(m,e,x)-LIVE.heatKey(m,e,y)||(x.last||"").localeCompare(y.last||"","fr"));if(!el.length)continue;
      items.push({t:tm(e.time)||tm(sessOf(e).time),n:e.n,html:`<div class="evh"><b>Épr. ${e.n}</b><span class="evn">${evLabel(e)}</span><span class="muted">${GENDER[e.g]||""}${e.r&&e.r!=="TIM"?" · "+roundName(e.r):""}${e.time?" · "+e.time:""}</span></div>
          <div class="cgrid">${el.map(x=>x.relay?relCard(m,e,x,null):indCard(m,e,x,false)).join("")}</div>`})}
    const fg={};for(const f of finalsOf(m,evs,ents).filter(f=>f.e.date===C.day))(fg[f.e.id]=fg[f.e.id]||[]).push(f);
    for(const list of Object.values(fg)){const f0=list[0];list.sort((p,q)=>LIVE.heatKey(m,p.e,p.x)-LIVE.heatKey(m,q.e,q.x)||(p.x.last||"").localeCompare(q.x.last||"","fr"));
      items.push({t:tm(f0.e.time),n:f0.e.n,html:`<div class="evh"><b>Épr. ${f0.e.n}</b><span class="evn">${evLabel(f0.e)}</span><span class="muted">${GENDER[f0.e.g]||""} · finale${f0.e.time?" · "+f0.e.time:""}</span></div><div class="cgrid">${list.map(f=>indCard(m,f.e,f.x,false,f.src)).join("")}</div>`})}
    for(const it of LIVE.relayItems(m,C.day))items.push(it);
    items.sort((a,b)=>(a.t||"99:99").localeCompare(b.t||"99:99")||(a.n||0)-(b.n||0));
    const ss=m.sessions.filter(s=>s.date===C.day).sort((a,b)=>tm(a.time).localeCompare(tm(b.time))||a.n-b.n);
    let open=false,cur;
    for(const it of items){let s=ss[0]||null;for(const x of ss)if(it.t&&tm(x.time)&&tm(x.time)<=it.t)s=x;
      if(!open||s!==cur){if(open)h+=`</section>`;h+=`<section class="sess">${s?sessHead(s):""}`;open=true;cur=s}
      h+=it.html}
    if(open)h+=`</section>`;
  }else{
    h+=`<div class="ctl"><span><label class="l" for="cAth">Nageur</label><select id="cAth" class="tsel">${plist.map(([k,p])=>`<option value="${esc(k)}"${k===C.ath?" selected":""}>${esc(p.first)} ${esc(p.last)}</option>`).join("")}</select></span></div>`;
    const mine=[...ents.filter(x=>x.relay?x.legs.some(l=>l.a===C.ath):x.a===C.ath).map(x=>({x,e:evs[x.ev]})),...finalsOf(m,evs,ents).filter(f=>f.x.a===C.ath)].sort((p,q)=>p.e.date.localeCompare(q.e.date)||p.e.sess-q.e.sess||p.e.n-q.e.n);
    let day=null,ses=null;
    for(const{x,e,src}of mine){
      if(e.date!==day){if(day)h+=`</div></section>`;day=e.date;ses=null;h+=`<section class="sess"><h3 class="sh daytitle">${dayLong(e.date)}</h3><div class="cgrid">`}
      if(e.sess!==ses){ses=e.sess;const s=sessOf(e);h+=`<div class="sesslbl">${e.sess===999?"Finales":`Réunion ${e.sess}${s.warm?" · échauffement "+s.warm:""}${s.time?" · début "+s.time:""}`}</div>`}
      h+=x.relay?relCard(m,e,x,C.ath):indCard(m,e,x,true,src)}
    if(day)h+=`</div></section>`;else h+=`<div class="card empty-state"><b>Aucune course</b>Ce nageur n'a pas d'engagement dans cette compétition.</div>`;
    h+=LIVE.relayCards(m,null,C.ath);
  }
  h+=`<div class="legend">Touche une étiquette pour la noter : une fois = réussi (+), deux fois = à travailler (−), trois fois = effacée. Les notes s'enregistrent seules et apparaissent ensuite dans la fiche du nageur, à côté du temps réalisé. MPP = meilleur temps avant cette compétition ; Dernier = dernière course dans le bassin de la compétition. Les finales s’ajoutent toutes seules depuis le direct ; sur la carte de finale, le temps des séries remplace le temps d’inscription.</div><div id="cStatus" class="msg" aria-live="polite"></div>`;
  v.innerHTML=h;
  v.querySelectorAll(".ntxt").forEach(autoSize);
  LIVE.restoreOpen();
}
function curMeet(){const act=shownMeets();return act.find(x=>x.id===C.pick)||act[0]||null}
function autoSize(t){t.style.height="auto";t.style.height=Math.max(38,t.scrollHeight+2)+"px"}
function setCStatus(t,bad){const el=$("cStatus");if(el){el.textContent=t;el.className="msg"+(bad?" err":"")}}
const typingNote=()=>{const c=document.activeElement?.classList;return!!c&&(c.contains("ntxt")||c.contains("svin"))};
const noteQ={},notePend={},noteTimer={};
function writeNote(box){
  const id=box.dataset.nid,meta=JSON.parse(box.dataset.meta),ta=box.querySelector(".ntxt");
  const cur=C.notes[id]||{},tags=Object.fromEntries(Object.entries(cur.tags||{}).filter(([,v])=>v)),text=(ta?ta.value:cur.text||"").trim();
  const sv=cur.sv&&Object.keys(cur.sv).length?{sv:cur.sv}:{};
  C.notes[id]={...meta,tags,text,resp:+cur.resp||0,...sv};notePend[id]=(notePend[id]||0)+1;
  const ref=S.db.collection("notes").doc(id),empty=!text&&!Object.keys(tags).length&&!cur.resp&&!sv.sv;
  noteQ[id]=(noteQ[id]||Promise.resolve()).then(()=>empty?ref.delete():ref.set({...meta,tags,text,resp:+cur.resp||0,...sv,upd:new Date().toISOString()}))
    .then(()=>setCStatus("Note enregistrée"),err=>setCStatus("Note non enregistrée ("+(err.code||"erreur")+"). Modifie-la à nouveau pour réessayer.",true))
    .finally(()=>{notePend[id]--});
}
$("viewComp").addEventListener("click",e=>{
  const tg=e.target.closest(".tag");
  if(tg){const box=tg.closest(".nbox"),id=box.dataset.nid,k=tg.dataset.tag,cur=C.notes[id]||{tags:{}};const v=(cur.tags||{})[k]||0,nv=v===0?1:v===1?-1:0;
    C.notes[id]={...cur,tags:{...(cur.tags||{}),[k]:nv}};const l=TAGL[k]||k;
    tg.className="tag"+(nv>0?" plus":nv<0?" minus":"");tg.querySelector("span").textContent=nv>0?" +":nv<0?" −":"";tg.setAttribute("aria-label",`${l} : ${nv>0?"réussi":nv<0?"à travailler":"non noté"}`);
    writeNote(box);return}
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.goath){C.mode="ath";C.ath=b.dataset.goath;saveC();renderComp();$("viewComp").scrollIntoView();return}
  if(b.id==="cPrefs")return openPrefs();
  if(b.dataset.cm){C.mode=b.dataset.cm;saveC();renderComp()}
  else if(b.dataset.cd){C.day=b.dataset.cd;renderComp()}
});
$("viewComp").addEventListener("click",e=>{const b=e.target.closest(".cbtn");if(!b)return;const m=curMeet();if(!m)return;
  if(b.dataset.dns){const id=b.dataset.dns;writeX(m.id,x=>{if(x.dns[id])delete x.dns[id];else{x.dns[id]=1;delete x.t[id]}})}
  else if(b.dataset.fin){const id=b.dataset.fin;writeX(m.id,x=>{if(x.fin[id])delete x.fin[id];else x.fin[id]={date:b.dataset.date}})}
  renderComp()});
$("viewComp").addEventListener("change",e=>{
  if(e.target.classList.contains("svin")){const i=e.target,box=i.closest(".nbox"),id=box.dataset.nid,meta=JSON.parse(box.dataset.meta),blk=i.closest(".svb"),ctx=JSON.parse(blk.dataset.ctx),m=+i.dataset.m;
    const v=i.value.trim()?parseTime(i.value):null,cur=C.notes[id]||{},sv={...(cur.sv||{})};
    if(v!=null){const lo=[0,...SVM(meta.d).filter(x=>x<m).map(x=>sv[x]).filter(Boolean)],hi=[...SVM(meta.d).filter(x=>x>m).map(x=>sv[x]).filter(Boolean),...(ctx.T?[ctx.T]:[])];
      if(!(v>=200&&v<=40000)||v<=Math.max(...lo)||(hi.length&&v>=Math.min(...hi))){i.classList.add("bad");setCStatus(`Temps au ${m} m non reconnu ou incohérent : temps cumulé depuis le départ, plus grand que le passage précédent et plus petit que le suivant (ex. 6.85 ou 1:02.40).`,true);return}}
    i.classList.remove("bad");if(v)sv[m]=v;else delete sv[m];i.value=v?fmt(v):"";
    C.notes[id]={...cur,sv};writeNote(box);blk.querySelector(".svres").innerHTML=svRes(id,meta,ctx);return}
  if(e.target.classList.contains("rt")){const t=e.target,id=t.dataset.nid,m=curMeet();if(!m)return;const v=t.value.trim()?parseTime(t.value):null;
    if(v!==null&&!(v>=1000&&v<=180000)){t.classList.add("bad");setCStatus("Temps non reconnu. Exemples : 31.45 ou 1:04.32.",true);return}
    t.classList.remove("bad");writeX(m.id,x=>{if(v)x.t[id]=v;else delete x.t[id]});renderComp();return}
  if(e.target.classList.contains("fday")){const src=e.target.dataset.src,m=curMeet();if(!m||!src)return;writeX(m.id,x=>{if(x.fin[src])x.fin[src]={...x.fin[src],date:e.target.value}});renderComp();return}
  if(e.target.id==="cMeet"){C.pick=e.target.value||null;C.day=null;C.confirmDel=false;renderComp()}
  else if(e.target.id==="cAth"){C.ath=e.target.value;saveC();renderComp()}
});
$("viewComp").addEventListener("input",e=>{const t=e.target;if(!t.classList.contains("ntxt"))return;autoSize(t);const box=t.closest(".nbox"),id=box.dataset.nid;
  clearTimeout(noteTimer[id]);noteTimer[id]=setTimeout(()=>{noteTimer[id]=null;writeNote(box)},900)});
$("viewComp").addEventListener("keydown",e=>{const i=e.target;if(e.key!=="Enter"||!i.classList?.contains("svin"))return;e.preventDefault();
  const all=[...i.closest(".svb").querySelectorAll(".svin")],n=all[all.indexOf(i)+1];if(n)n.focus();else i.blur()});
$("viewComp").addEventListener("focusout",e=>{const t=e.target;if(!t.classList?.contains("ntxt"))return;const box=t.closest(".nbox"),id=box.dataset.nid;
  if(noteTimer[id]){clearTimeout(noteTimer[id]);noteTimer[id]=null;writeNote(box)}});

/* Notes affichées dans la fiche nageur. */
function noteLine(n){const t=n.tags||{};
  const sv=n.sv&&SVM(n.d).filter(x=>n.sv[x]);
  return`<span class="nline">${sv&&sv.length?`<span class="tg num" style="background:var(--sunk)">${sv.map(x=>`${x} m ${fmt(n.sv[x])}`).join(" · ")}</span>`:""}${n.resp?`<span class="tg" style="background:var(--sunk)">Respi ${n.resp}</span>`:""}${Object.keys(t).filter(k=>t[k]).map(k=>[k,TAGL[k]||k]).map(([k,l])=>`<span class="tg ${t[k]>0?"plus":"minus"}">${l} ${t[k]>0?"+":"−"}</span>`).join("")}${n.text?`<span>${esc(n.text)}</span>`:""}</span>`}
function noteFor(a,r){const n=C.notes[`${a}__${r.date}__${r.d}-${r.s}${r.r==="FIN"?"-FIN":""}`];return n&&!n.relay?n:null}
function refreshNoteBoxes(){document.querySelectorAll("#viewComp .nbox").forEach(box=>{const id=box.dataset.nid;if(notePend[id]>0||noteTimer[id])return;const n=C.notes[id]||{},t=n.tags||{};
  box.querySelectorAll(".tag").forEach(tg=>{const v=t[tg.dataset.tag]||0;tg.className="tag"+(v>0?" plus":v<0?" minus":"");tg.querySelector("span").textContent=v>0?" +":v<0?" −":""});
  const rv=box.querySelector("[data-respv]");if(rv)rv.textContent=n.resp||0;
  const ta=box.querySelector(".ntxt");if(ta&&document.activeElement!==ta&&ta.value!==(n.text||"")){ta.value=n.text||"";autoSize(ta)}
  const blk=box.querySelector(".svb");if(blk&&!blk.contains(document.activeElement)){const sv=n.sv||{};blk.querySelectorAll(".svin").forEach(i=>{i.value=sv[i.dataset.m]?fmt(sv[i.dataset.m]):"";i.classList.remove("bad")});
    blk.querySelector(".svres").innerHTML=svRes(id,JSON.parse(box.dataset.meta),JSON.parse(blk.dataset.ctx))}})}

/* ---------- réglages des notes (onglet Compétition) ----------
   Document privé follow/prefs { hide:[clés] } : chaque entraîneur choisit ce que ses cartes de course proposent. Sans document : tout est affiché (comme avant).
   Clés : étiquettes (TAGL), resp = respirations, sv = passages vidéo, text = commentaire, split = temps de passage affichés (direct, résultat, MPP). */
const PREF_ITEMS=[["Étiquettes",["dep","coul","vir","nage","fin","all","tech","deb","m1","m2","end","s_fly","s_back","s_breast","s_free"].map(k=>[k,TAGL[k]])],
  ["Saisies",[["resp","Respirations (50 NL / Pap)"],["sv","Passages vidéo (15 / 35 m…)"],["text","Commentaire"]]],
  ["Affichage",[["split","Temps de passage (direct, résultat, MPP)"]]]];
function shows(k){return!(S.prefs&&(S.prefs.hide||[]).includes(k))}
function renderPrefs(){const p=$("prefsPanel");if(p.hidden)return;
  CU.paint(p,`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3>Réglages des notes</h3><button class="btn ghost" id="prefsClose">Fermer</button></div>
    <p class="muted" style="margin:0 0 6px;font-size:14px">Ce que tes cartes de course proposent dans l'onglet Compétition. Réglage personnel, sur tous tes appareils. Les notes déjà prises restent enregistrées.</p>
    ${PREF_ITEMS.map(([t,items])=>`<div class="sesslbl" style="margin-top:10px;font-weight:600">${t}</div><div class="mgrp">${items.map(([k,l])=>`<label><input type="checkbox" data-pref="${k}"${shows(k)?" checked":""}> ${esc(l)}</label>`).join("")}</div>`).join("")}`)}
function openPrefs(){const p=$("prefsPanel");p.hidden=false;CU.unpaint(p);renderPrefs();p.scrollIntoView({block:"nearest"})}
$("prefsPanel").addEventListener("change",e=>{const c=e.target.closest("[data-pref]");if(!c)return;const k=c.dataset.pref,h=new Set((S.prefs&&S.prefs.hide)||[]);
  if(c.checked)h.delete(k);else h.add(k);S.prefs={hide:[...h]};if(S.db)S.db.collection("follow").doc("prefs").set(S.prefs).catch(()=>{});renderComp()});
$("prefsPanel").addEventListener("click",e=>{if(e.target.id==="prefsClose")$("prefsPanel").hidden=true});

/* ---------- mes nageurs : choix des groupes ----------
   Document privé follow/mine { groupes, plus, moins } : chaque entraîneur a le sien (le script le sépare). Chaque changement s'enregistre aussitôt. */
const M={q:""};
function mineDoc(){const keys=myKeys();
  /* Premier choix sans document : on part de la liste affichée, pour qu'aucun nageur ne disparaisse. */
  return S.mine?{groupes:[...(S.mine.groupes||[])],plus:[...(S.mine.plus||[])],moins:[...(S.mine.moins||[])]}
    :{groupes:isAdmin()?[ELITE,ESPOIR].filter(g=>[...keys].some(k=>grpOf(S.athletes[k])===g)):[],plus:isAdmin()?[...keys].filter(k=>![ELITE,ESPOIR].includes(grpOf(S.athletes[k]))):[],moins:isAdmin()?Object.keys(S.athletes).filter(k=>!keys.has(k)&&[ELITE,ESPOIR].includes(grpOf(S.athletes[k]))):[]}}
function saveMine(d){d.plus=[...new Set(d.plus)].filter(k=>S.athletes[k]);d.moins=[...new Set(d.moins)].filter(k=>S.athletes[k]);
  S.mine=d;if(S.db)S.db.collection("follow").doc("mine").set(d).catch(()=>{});applyProfile();render();renderMine();LIVE.autoScan(true)}
function renderMine(){const p=$("minePanel");if(p.hidden)return;
  const d=mineDoc(),keys=myKeys(),cnt={};for(const a of Object.values(S.athletes))cnt[grpOf(a)]=(cnt[grpOf(a)]||0)+1;
  const names=Object.keys(cnt).sort((x,y)=>{const o=g=>g===ELITE?0:g===ESPOIR?1:g==="Autres"?3:2;return o(x)-o(y)||x.localeCompare(y,"fr")});
  const q=slug(M.q),hits=q.length<2?[]:Object.entries(S.athletes).filter(([k,a])=>slug(a.first+" "+a.last).includes(q)||slug(a.last+" "+a.first).includes(q)).sort((x,y)=>x[1].last.localeCompare(y[1].last,"fr")).slice(0,30);
  const first=!S.mine;
  const html=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3>Mes nageurs</h3><button class="btn ghost" id="mineClose">${first&&!d.groupes.length?"Plus tard":"Fermer"}</button></div>
    <p class="muted" style="margin:0 0 6px;font-size:14px">${first?"Choisis tes groupes. ":""}Tes nageurs sont ceux des groupes cochés, plus les ajouts ci-dessous. Compétition, Suivi et la liste de l'onglet Nageur n'affichent qu'eux. ${keys.size} nageur${keys.size>1?"s":""} actuellement.</p>
    <div class="mgrp">${names.map(g=>`<label><input type="checkbox" data-mg="${esc(g)}"${d.groupes.includes(g)?" checked":""}> ${esc(g)} <span class="muted">(${cnt[g]})</span></label>`).join("")}</div>
    <label class="l" for="mineQ" style="display:block;margin-top:10px">Ajouter ou retirer un nageur</label>
    <input class="tsel" id="mineQ" placeholder="Nom ou prénom" autocomplete="off" value="${esc(M.q)}" style="width:100%;max-width:360px;margin-top:4px">
    <div class="mres">${hits.map(([k,a])=>{const on=keys.has(k);return`<div class="svrow"><span>${esc(a.first)} ${esc(a.last)} <span class="muted">· ${esc(grpOf(a))}</span></span><button class="btn ghost" data-mk="${esc(k)}" data-on="${on?1:0}">${on?"Retirer":"Ajouter"}</button></div>`}).join("")||(q.length>=2?`<p class="muted">Aucun nageur trouvé.</p>`:"")}</div>
    ${d.plus.length||d.moins.length?`<p class="muted" style="font-size:13px;margin:8px 0 0">${d.plus.length?`Ajoutés : ${d.plus.map(k=>esc(S.athletes[k]?S.athletes[k].first+" "+S.athletes[k].last:k)).join(", ")}. `:""}${d.moins.length?`Retirés : ${d.moins.map(k=>esc(S.athletes[k]?S.athletes[k].first+" "+S.athletes[k].last:k)).join(", ")}.`:""}</p>`:""}`;
  CU.paint(p,html)}
function openMine(){const p=$("minePanel");p.hidden=false;CU.unpaint(p);renderMine();p.scrollIntoView({block:"nearest"})}
$("minePanel").addEventListener("change",e=>{const c=e.target.closest("[data-mg]");if(!c)return;const d=mineDoc(),g=c.dataset.mg;
  d.groupes=c.checked?[...d.groupes.filter(x=>x!==g),g]:d.groupes.filter(x=>x!==g);
  /* Un ajout devenu inutile (son groupe est coché) ou un retrait sans objet (son groupe est décoché) est oublié. */
  const inG=x=>d.groupes.includes(grpOf(S.athletes[x]));d.plus=d.plus.filter(x=>!inG(x));d.moins=d.moins.filter(inG);saveMine(d)});
$("minePanel").addEventListener("input",e=>{if(e.target.id==="mineQ"){M.q=e.target.value;renderMine()}});
$("minePanel").addEventListener("click",e=>{if(e.target.id==="mineClose"){$("minePanel").hidden=true;return}
  const b=e.target.closest("[data-mk]");if(!b)return;const k=b.dataset.mk,d=mineDoc();
  const inG=x=>d.groupes.includes(grpOf(S.athletes[x]));
  if(b.dataset.on==="1"){d.plus=d.plus.filter(x=>x!==k);if(inG(k))d.moins.push(k)}
  else{d.moins=d.moins.filter(x=>x!==k);if(!inG(k))d.plus.push(k)}
  saveMine(d)});

/* Profil : un entraîneur (rôle autre qu'admin) n'a ni l'onglet Tests ni l'import Lenex ; l'en-tête nomme ses groupes. */
function applyProfile(){const ad=isAdmin();
  $("tabTests").hidden=!ad;$("importBtn").hidden=!ad;if(!ad&&!$("importPanel").hidden)showImport("");
  const g=S.mine?(S.mine.groupes||[]):ad?[ELITE,ESPOIR]:[];
  $("hdrGroups").textContent=g.length?g.join(" & "):"choisis tes groupes";
  if(!ad&&S.view==="tests")setView("ath")}
applyProfile();
/* Premier démarrage d'un entraîneur : pas encore de follow/mine une fois la base relue → choix des groupes. */
let mineAsked=false;
function firstRun(){if(mineAsked||isAdmin()||S.mine||!S.db)return;const st=Store.status();if(!st.pulled)return;
  mineAsked=true;setView("ath");openMine()}

/* ---------- base ---------- */
(async()=>{
  let db;try{db=await Store.ready()}catch(e){console.error(e);if(window.BOOT)BOOT.fail(String(e&&e.message||e));return}
  try{SYNC.mount();SYNC.hashConfig()}catch(e){console.error(e)}
  if(window.BOOT)BOOT.ok=true;
  if(!db){S.dbFailed=true;if(S.view==="comp")renderComp();$("athBody").innerHTML=`<div class="card empty-state"><b>Base indisponible</b>Ouvre cette page connecté à ton compte Claude pour voir les temps.</div>`;return}
  S.db=db;let gotA=false,gotS=false;
  Store.onProfile(()=>{applyProfile();render();renderMine();firstRun()});
  Store.onStatus(()=>firstRun());
  /* follow/mine : mes nageurs (document privé, voir « mes nageurs »). Les favoris du Suivi (follow/favs) sont lus par suivi.js. */
  db.collection("follow").onSnapshot(s=>{const pd=s.docs.find(x=>x.id==="prefs"),pv=pd?pd.data():null;
    if(JSON.stringify(pv)!==JSON.stringify(S.prefs)){S.prefs=pv;if(S.view==="comp"&&!typingNote())renderComp();renderPrefs()}
    const d=s.docs.find(x=>x.id==="mine"),v=d?d.data():null;
    if(JSON.stringify(v)===JSON.stringify(S.mine))return;S.mine=v;applyProfile();if(gotA&&gotS)render();renderMine();LIVE.autoScan()},e=>console.warn(e));
  db.collection("athletes").onSnapshot(s=>{S.athletes={};s.docs.forEach(d=>S.athletes[d.id]=d.data());gotA=true;if(gotS)render();renderMine()},e=>console.warn(e));
  /* Deux formes coexistent : un document par nageur et par compétition (imports Lenex),
     et un document d'historique par nageur (hist__…, chargé depuis swimdata) qui regroupe ses compétitions.
     En cas de doublon sur la même compétition, le document de compétition l'emporte. */
  db.collection("swims").onSnapshot(s=>{
    const m=new Map();
    for(const d of s.docs){const x=d.data();if(Array.isArray(x.meets))for(const mm of x.meets){const k=x.athlete+"|"+mm.meet.key;if(!m.has(k))m.set(k,{athlete:x.athlete,...mm})}}
    for(const d of s.docs){const x=d.data();if(!Array.isArray(x.meets))m.set(x.athlete+"|"+x.meet.key,x)}
    S.swims=[...m.values()];gotS=true;if(gotA)render()},e=>console.warn(e));
  /* Tests : on ne redessine pas pendant une saisie (la case active perdrait le focus). */
  db.collection("tests").onSnapshot(s=>{T.sessions=s.docs.map(d=>({id:d.id,...d.data()}));
    const typing=document.activeElement&&document.activeElement.classList?.contains("tin");
    if(S.view==="tests"&&!typing)renderTests()},e=>console.warn(e));
  db.collection("pb").onSnapshot(s=>{S.pb={};s.docs.forEach(d=>S.pb[d.id]=d.data());if(gotA&&gotS)render()},e=>console.warn(e));
  db.collection("meetx").onSnapshot(s=>{const n={};s.docs.forEach(d=>{const v=d.data();n[d.id]={dns:xLive(v.dns),fin:xLive(v.fin),t:xLive(v.t)}});C.x=n;
    if(S.view==="comp"&&!typingNote()&&!document.activeElement?.classList?.contains("rt"))renderComp()},e=>console.warn(e));
  db.collection("meets").onSnapshot(s=>{C.meets=s.docs.map(d=>({id:d.id,...d.data()})).filter(m=>m.info&&Array.isArray(m.events)&&Array.isArray(m.entries));
    if(S.view==="comp"&&!typingNote())renderComp()},e=>console.warn(e));
  /* Une note en cours d'écriture garde sa version locale : l'écho d'une écriture précédente ne doit pas l'écraser. */
  db.collection("notes").onSnapshot(s=>{const n={};s.docs.forEach(d=>n[d.id]=d.data());
    for(const id in notePend)if(notePend[id]>0||noteTimer[id]){if(C.notes[id])n[id]=C.notes[id];else delete n[id]}
    C.notes=n;if(S.view==="comp")refreshNoteBoxes();else if(S.view==="ath")renderAth()},e=>console.warn(e));
})();
syncSeg();
/* Rechargement (geste « tirer pour actualiser ») : on reste dans l'onglet ouvert. Une nouvelle ouverture de l'appli repart sur Compétition. */
try{const v0=sessionStorage.getItem("ct-view");if(v0&&v0!=="comp"&&["ath","tests","suivi"].includes(v0))setView(v0)}catch(e){}
/* Tests inaccessible à un entraîneur, même si l'état enregistré de l'interface pointe dessus. */
if(!isAdmin()&&S.view==="tests")setView("ath");
if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(()=>{});
