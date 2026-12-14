/* Carnet d'entraîneur — outils partagés par app.js (Compétition) et suivi.js (Suivi), et calculs purs testés (tests/, `node --test`).
   Une seule copie de chaque outil : une correction ici vaut pour les deux onglets.
   Chargé avant app.js et suivi.js ; expose window.CU (et module.exports sous Node pour les tests). */
"use strict";
(function(root){
/* Version de l'appli, affichée dans l'en-tête. À augmenter à chaque mise en ligne, avec VERSION dans sw.js (un test vérifie qu'elles concordent). */
const VERSION=57;
const API="https://live.swimrankings.net";
const SR_STROKE={"1":"FREE","2":"BACK","3":"BREAST","4":"FLY","5":"MEDLEY"};
/* Statuts 2 et 7 : disqualifié (portent un motif et, le plus souvent, un temps). */
const isDq=s=>{s=String(s||"");return s==="2"||s==="7"};
const h=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const sl=s=>(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
/* Temps texte ("1:02.35", "59,1", "28.40 PB") → centièmes ; "NT" ou format inconnu → null. */
function cs(s){if(s==null)return null;s=String(s).trim().split(/\s+/)[0].replace(",",".");if(!s||/^NT$/i.test(s))return null;
  const m=s.match(/^(?:(\d+):)?(\d{1,2})\.(\d{1,2})$/);return m?(+(m[1]||0)*60+ +m[2])*100+ +m[3].padEnd(2,"0"):null}
/* Centièmes → "1:02.35" / "59.10". */
const tf=c=>{if(c==null)return"—";const m=Math.floor(c/6000),s=(c%6000)/100;return m?`${m}:${s.toFixed(2).padStart(5,"0")}`:s.toFixed(2)};
const arr=x=>Array.isArray(x)?x:Object.values(x||{}).filter(v=>v&&typeof v==="object"&&v.id!=null);
/* Date du jour (heure locale de l'appareil) → "2026-12-04". */
const isoDay=t=>`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;
/* Délai maximal d'une requête (undefined sur un navigateur trop ancien : pas de délai). */
const tmo=ms=>typeof AbortSignal!=="undefined"&&AbortSignal.timeout?AbortSignal.timeout(ms):undefined;
/* fn sur chaque élément, n à la fois ; un échec donne null à sa place. */
async function pool(items,n,fn){const out=[];let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k])}catch(e){out[k]=null}}}));return out}
/* « Série 4/9 » ; en finale, les séries s'appellent A, B, C : « Finale A ». */
const heatTxt=(code,total)=>code==null||code===""?"":/^\d+$/.test(String(code))?`Série ${code}${total?"/"+total:""}`:`Finale ${code}`;
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k)||"null")??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ---------- calculs du Suivi ---------- */
/* Codes de tour : 8 et 9 = finales, 3 à 7 = demi-finales, 2 et 99 = séries ; autre = épreuve classée au temps. */
const roundOf=x=>{const r=String(x.round||"");return r==="8"||r==="9"?"finale":/^[3-7]$/.test(r)?"demi-finale":r==="2"||r==="99"?"séries":""};
const RND={"séries":0,"demi-finale":1,"finale":2};
const hhmm=t=>/^\d{1,2}:\d\d/.test(t||"")?t.padStart(5,"0"):"";
/* L'épreuve p a-t-elle eu lieu avant q ? Date, puis heure, puis ordre des tours (séries < demi < finale). */
function evBefore(p,q){const dp=p.date||"",dq=q.date||"";if(dp!==dq)return dp<dq;const tp=hhmm(p.time),tq=hhmm(q.time);if(tp&&tq&&tp!==tq)return tp<tq;
  return(RND[roundOf(p)]??1)<(RND[roundOf(q)]??1)}
/* Meilleur temps nagé plus tôt dans la même compétition (tour précédent, ou autre épreuve même distance et nage), hors disqualifiés et non classés.
   Le PB d'une course est le PB au moment de cette course : une demi-finale plus lente que la série n'est pas un PB. */
function meetBest(st,a,x,eid){const f=st.ath[a.id];let b=null;if(!f)return b;
  for(const r of f.results||[]){const y=st.events[r.eventid];if(!y||y.isrelay||String(r.eventid)===String(eid))continue;
    if(String(y.distance)!==String(x.distance)||String(y.stroke)!==String(x.stroke)||!evBefore(y,x))continue;
    const t=cs(r.swimtime);if(t==null||isDq(r.status)||!(+r.place>0))continue;if(b==null||t<b)b=t}
  return b}
/* Faut-il l'étiquette PB ? Avec un PB de référence : temps strictement meilleur. Sans référence : on suit le drapeau de la source. */
const isPbSwim=(t,pb,dq,flagPB)=>!dq&&t!=null&&(pb!=null?t<pb:!!flagPB);

/* Bassin d'un résultat de l'historique World Aquatics : d'après le nom de la compétition, sinon d'après les points
   (barème BASE de la saison : à 0,5 % près pour un bassin, à plus de 1 % pour l'autre). "" si indécidable. */
const WA_SK=[["Medley","MEDLEY"],["Freestyle","FREE"],["Backstroke","BACK"],["Breaststroke","BREAST"],["Butterfly","FLY"]];
function waCourse(x,BASE){const s0=(x.CompetitionName||x.c||"")+" "+(x.CompetitionType||x.ct||"");
  if(/\(25m\)|short course|kurzbahn|\b25m\b/i.test(s0))return"SCM";if(/\(50m\)|long course|langbahn|\b50m\b/i.test(s0))return"LCM";
  const n=x.DisciplineName||x.d||"",d=+((n.match(/(\d+)m/)||[])[1]||0),k=(WA_SK.find(([w])=>n.includes(w))||[])[1],g=/Women/.test(n)?"F":"M",t=cs(x.Time||x.t),pts=+(x.Points||x.p||0);
  if(!d||!k||!t||!pts||!BASE)return"";const B=t*Math.cbrt(pts/1000),e=c=>{const b=BASE[`${c}|${g}|${d}|${k}`];return b?Math.abs(B-b)/b:9},a=e("SCM"),l=e("LCM");
  return a<0.005&&l>0.01?"SCM":l<0.005&&a>0.01?"LCM":""}

/* Enregistrement des résultats du direct dans le carnet : nageurs dont le document swims doit être (ré)écrit.
   per = { <nageur>: [résultats] } ; swims = documents déjà dans le carnet. Un nageur dont les résultats n'ont pas changé n'est pas réécrit ;
   en automatique (keepLenex), un import Lenex de la même compétition n'est jamais remplacé. */
function swimsToWrite(per,swims,meetKey,src,keepLenex){
  const cur=new Map();for(const w of swims||[])if(w&&w.meet&&w.meet.key===meetKey)cur.set(w.athlete,w);
  return Object.keys(per).filter(k=>{const w=cur.get(k);if(!w)return true;const live=String(w.source||"").startsWith("live:");
    if(keepLenex&&!live)return false;return w.source!==src||JSON.stringify(w.results)!==JSON.stringify(per[k])})}

/* ---------- affichage : mise à jour ciblée ----------
   paint(el, html) remplace el.innerHTML = html. Si le HTML est le même que la dernière fois, rien n'est touché ; sinon seuls les nœuds
   qui diffèrent sont modifiés. La page ne « saute » plus à chaque actualisation en direct : position de défilement, champ en cours
   de saisie (gardé tel quel s'il a le focus), listes déroulantes et panneaux <details> ouverts sont conservés. */
function paint(el,html){if(el._painted===html&&el.childNodes.length)return false;
  const t=el.ownerDocument.createElement("template");t.innerHTML=html;syncKids(el,t.content);el._painted=html;return true}
/* À appeler si el.innerHTML a été modifié autrement que par paint. */
const unpaint=el=>{if(el)el._painted=null};
function syncKids(a,b){const na=[...a.childNodes],nb=[...b.childNodes];
  nb.forEach((y,i)=>{const x=na[i];if(!x)a.appendChild(y);else if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName)a.replaceChild(y,x);else patchNode(x,y)});
  for(let i=nb.length;i<na.length;i++)na[i].remove()}
function patchNode(x,y){
  if(x.nodeType!==1){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;return}
  const tag=x.nodeName,act=x.ownerDocument.activeElement;
  if((tag==="INPUT"||tag==="TEXTAREA")&&x===act)return;
  if(tag==="SELECT"){if(x.outerHTML!==y.outerHTML||x.value!==y.value)x.replaceWith(y);return}
  if(tag==="INPUT"||tag==="TEXTAREA"){if(x.outerHTML!==y.outerHTML)x.replaceWith(y);else if(x.value!==y.value)x.value=y.value;return}
  if(x.isEqualNode(y))return;
  for(const{name}of[...x.attributes])if(!y.hasAttribute(name)&&!(tag==="DETAILS"&&name==="open"))x.removeAttribute(name);
  for(const{name,value}of[...y.attributes])if(x.getAttribute(name)!==value)x.setAttribute(name,value);
  syncKids(x,y)}

/* ---------- mes nageurs ----------
   Groupes du club (noms de Team Manager / appli d'engagements). Les anciennes valeurs « Elite » / « Espoir » du carnet sont lues comme Regio Élite / Regio Espoir. */
const ELITE="Regio Élite",ESPOIR="Regio Espoir",GRP_OLD={Elite:ELITE,Espoir:ESPOIR};
const grpOf=a=>GRP_OLD[a&&a.group]||(a&&a.group)||"Autres";
/* Nageurs suivis par l'entraîneur connecté. mine = document privé follow/mine { groupes:[noms], plus:[clés], moins:[clés] } :
   nageurs dont le groupe est choisi, plus les ajouts, moins les retraits.
   Sans ce document : fallback (vrai sur l'appareil de l'admin) = comportement v39, fiches sans mine:false ; sinon aucun nageur. */
function myKeys(athletes,mine,fallback){const out=new Set();
  if(!mine){if(fallback)for(const[k,a]of Object.entries(athletes||{}))if(a&&a.mine!==false)out.add(k);return out}
  const G=new Set(mine.groupes||[]),plus=new Set(mine.plus||[]),moins=new Set(mine.moins||[]);
  for(const[k,a]of Object.entries(athletes||{}))if(a&&!moins.has(k)&&(G.has(grpOf(a))||plus.has(k)))out.add(k);
  return out}
/* Groupes affichés, dans l'ordre : ceux choisis, puis « Autres » (ajouts individuels et nageurs d'un groupe non choisi). Sans document : Regio Élite, Regio Espoir, Autres. */
const myGroups=mine=>[...new Set([...(mine?(mine.groupes||[]):[ELITE,ESPOIR]).filter(g=>g&&g!=="Autres"),"Autres"])];

/* Médaille : swimrankings donne "1"/"2"/"3" (absente sinon), World Aquatics "G"/"S"/"B". Rend la pastille, ou "" sans médaille. */
const MEDAL={1:["Or","#f6d860"],G:["Or","#f6d860"],2:["Argent","#d9dde0"],S:["Argent","#d9dde0"],3:["Bronze","#e7b98a"],B:["Bronze","#e7b98a"]};
function medalPill(m){const x=MEDAL[String(m==null?"":m).trim().toUpperCase()];return x?`<span class="pill" style="background:${x[1]};color:#3a2a00">${x[0]}</span>`:""}
/* Catégorie d'âge swimrankings : un nom s'il y en a un, sinon les âges (« 15 ans », « 16 ans et + ») ; "" pour une catégorie ouverte. */
function agLabel(g){if(!g)return"";if(g.name&&String(g.name).trim())return String(g.name).trim();const a=+(g.agemin??g.min),b=+(g.agemax??g.max);
  return a>0&&b>0?(a===b?`${a} ans`:`${a}–${b} ans`):a>0?`${a} ans et +`:b>0?`${b} ans et −`:""}
/* Catégorie d'une ligne (résultat ou inscription) : son agegroupid, sinon la catégorie de l'épreuve qui contient l'âge du nageur. */
function agCat(AG,row,evAg,age){AG=AG||{};let g=row&&AG[row.agegroupid];
  if(!agLabel(g)&&age!=null)g=(evAg||[]).map(i=>AG[i]).find(x=>agLabel(x)&&(+x.agemin<0||+x.agemin<=age)&&(+x.agemax<0||age<=+x.agemax));
  return agLabel(g)}
const CU={VERSION,medalPill,agLabel,agCat,swimsToWrite,isoDay,tmo,pool,heatTxt,ELITE,ESPOIR,grpOf,myKeys,myGroups,API,SR_STROKE,isDq,h,sl,cs,tf,arr,ls,roundOf,evBefore,meetBest,isPbSwim,waCourse,paint,unpaint};
root.CU=CU;if(typeof module!=="undefined"&&module.exports)module.exports=CU;
})(typeof window!=="undefined"?window:globalThis);
