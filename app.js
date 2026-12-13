/* Carnet d'entraîneur — ajouts de l'appli autonome :
   1. LIVE : résultats en direct de live.swimrankings.net dans l'onglet Compétition ;
   2. SYNC : réglages de synchronisation Google Sheet, sauvegarde / restauration, lien pour un autre appareil.
   Ce fichier est chargé avant le code du carnet ; ses fonctions ne sont appelées qu'une fois le carnet prêt. */
"use strict";
(function(){
const{API,SR_STROKE,isDq,h,sl,cs,tf,arr,ls,pool,tmo,heatTxt:heatLabel}=CU;
{const v=document.getElementById("appVer");if(v)v.textContent=" · v"+CU.VERSION}
const POLL_MS=30000;
const SR_GENDER={"1":"M","2":"F","3":"X"};
/* Codes de tour Splash observés sur 5 compétitions : 8 et 9 = finales, 2 et 99 = séries du matin, 3 à 7 = demi-finales (supposé). */
const srRound=e=>{const r=String(e.round||"");return r==="8"||r==="9"?"FIN":/^[3-7]$/.test(r)?"SEM":r==="2"||r==="99"?"PRE":"TIM"};
/* Statut d'un résultat non classé. Vu sur 5 compétitions (nov. 2026) : 2 et 7 portent un motif de disqualification et, le plus souvent, un temps ;
   4 = abandon (motif 113) ; 1 = temps sans classement (hors concours, supposé) ; 3, 6 et 12 = sans temps ni motif (forfait, supposé). */
const RSTAT={"1":"Hors concours","2":"Disqualifié","3":"Forfait","4":"Abandon","6":"Forfait","7":"Disqualifié","12":"Forfait"};
/* Code de qualification à la fin des séries : A, B, C… = finale, R = réserve. */
const qualOf=q=>/^[A-HR]$/.test(q||"")?q:"";
const qualTxt=q=>q==="R"?"Réserve":q?"Finale "+q:"";
const fmtRt=v=>String(v||"").trim().replace(",",".").replace(/^\+/,"");
const gp=(d)=>d==null||Number.isNaN(d)?'<span class="muted">—</span>':`<span class="dlt" style="color:${d<0?"var(--good)":d>0?"var(--lane)":"var(--muted)"}">${d<0?"−":d>0?"+":"±"}${tf(Math.abs(d))}</span>`;
/* no-cache : le navigateur revalide avec ETag / Last-Modified. Toujours frais, mais un fichier inchangé ne se retélécharge pas. */
/* Délai maximal de 20 s : une requête sans réponse (wifi de piscine) laissait L.busy vrai et figeait le direct jusqu'au redémarrage. */
async function getJ(p){const r=await fetch(API+p,{cache:"no-cache",signal:tmo(20000)});if(!r.ok)throw new Error("HTTP "+r.status);return r.json()}

/* ================= LIVE ================= */
const L={links:ls.get("cl-links",{}),sr:{},meetList:null,meetListAt:0,editing:null,busy:false,scanning:false};
async function meetList(){if(L.meetList&&Date.now()-L.meetListAt<600000)return L.meetList;const j=await getJ("/index.php?Cmd=Meets");L.meetList=j.meetgroups||[];L.meetListAt=Date.now();return L.meetList}
async function autoLink(m){
  if(L.links[m.id]!==undefined)return L.links[m.id];
  try{const groups=await meetList();const all=groups.flatMap(g=>g.meets||[]);
    const c=sl(m.info.city);const hit=all.find(x=>x.startdate===m.info.start&&sl(x.city)===c)||all.find(x=>x.startdate===m.info.start&&(sl(x.city).includes(c)||c.includes(sl(x.city))));
    L.links[m.id]=hit?String(hit.id):null;ls.set("cl-links",L.links);return L.links[m.id]}catch(e){return null}}
/* --- données du direct, gardées sur l'appareil : sans réseau, la dernière version chargée reste affichée --- */
/* Mes nageurs : ceux de l'entraîneur connecté (CU.myKeys, via myKeys() de carnet.js). */
function rosterKeys(){return typeof myKeys==="function"&&typeof S!=="undefined"?myKeys():new Set()}
const rosterSw=()=>{const R=rosterKeys();return new Set(Object.entries(S.athletes||{}).filter(([k])=>R.has(k)).map(([,a])=>String(a.swrid||"")).filter(Boolean))};
function saveSr(st){
  const keep=rosterKeys(),byKey={};for(const[k,a]of Object.entries(st.byKey||{}))if(keep.has(k)||(st.club&&String(a.clubid)===st.club))byKey[k]=a;
  const base={id:st.id,main:st.main,events:st.events,agegroups:st.agegroups,byKey,club:st.club,ath:st.ath,heats:st.heats,stamp:st.stamp,lastOk:st.lastOk,clubFile:st.clubFile,now:st.now};
  try{localStorage.setItem("cl-sr-"+st.id,JSON.stringify({...base,res:st.res}))}
  catch(e){try{localStorage.setItem("cl-sr-"+st.id,JSON.stringify({...base,res:{}}))}catch(e2){}}}
function restoreSr(id){const c=ls.get("cl-sr-"+id,null);if(!c||!c.main)return null;return{...c,ath:c.ath||{},res:c.res||{},heats:c.heats||{},byKey:c.byKey||{},cached:true}}
function stOf(id){return L.sr[id]||(L.sr[id]=restoreSr(id)||{id,ath:{},res:{},heats:{},byKey:{},stamp:null,lastOk:0})}
async function loadSr(id,full){
  const st=stOf(id);
  if(st.full&&!full)return st;
  const [main,events,agegroups,athletes]=await Promise.all(["main","events","agegroups","athletes"].map(f=>getJ(`/meets/${id}/${f}.json`)));
  Object.assign(st,{main,events,agegroups,full:true});
  st.byKey={};const bySw={};for(const a of arr(athletes)){st.byKey[sl(a.lastname)+"-"+sl(a.firstname)]=a;if(a.swrid)bySw[String(a.swrid)]=a}
  for(const[k,ca]of Object.entries((typeof S!=="undefined"&&S.athletes)||{}))if(!st.byKey[k]&&ca.swrid&&bySw[String(ca.swrid)])st.byKey[k]=bySw[String(ca.swrid)];
  const cnt={};for(const k of rosterKeys()){const a=st.byKey[k];if(a)cnt[a.clubid]=(cnt[a.clubid]||0)+1}
  st.club=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
  return st}
function carnetKeys(m){const R=rosterKeys(),s=new Set(R);for(const x of m.entries||[]){if(typeof entryMine==="function"&&!entryMine(x,R))continue;if(x.relay)(x.legs||[]).forEach(l=>l.a&&s.add(l.a));else s.add(x.a)}return s}
const isRelayEv=x=>x&&typeof x==="object"&&x.isrelay;
async function refresh(m,force){
  const id=L.links[m.id];if(!id||L.busy)return;L.busy=true;
  const st=stOf(id);
  try{
    await loadSr(id,!st.full);
    st.main=await getJ(`/meets/${id}/main.json`).catch(()=>st.main);
    const lh=await getJ(`/meets/${id}/lastHeat.json`).catch(()=>null);
    const nx=await getJ(`/meets/${id}/lastHeatEntries.json`).catch(()=>null);
    const now={pub:(lh&&lh.lastupdate)||st.main.lastupdate||"",heat:nx&&nx.heat?{eventid:String(nx.heat.eventid),code:(nx.heat.heatinfo&&nx.heat.heatinfo.code)??nx.heat.code??"",time:(nx.heat.heatinfo&&nx.heat.heatinfo.time)||nx.heat.time||""}:null,session:nx&&nx.nextsession?{date:nx.nextsession.date,time:nx.nextsession.time,name:nx.nextsession.name}:null};
    if(JSON.stringify(now)!==JSON.stringify(st.now)){st.now=now;st.changed=true}
    /* Les deux dates : main.json change aussi quand des résultats sont révisés sans nouvelle série. */
    const stamp=[st.main.lastupdate,lh&&lh.lastupdate].join("|");
    if(force||stamp!==st.stamp){
      const list=[...carnetKeys(m)].map(k=>st.byKey[k]).filter(Boolean);
      const files=await pool(list,6,a=>getJ(`/meets/${id}/athletes/${a.id}.json`));list.forEach((a,i)=>{if(files[i])st.ath[a.id]=files[i]});
      const evR=new Set(),evE=new Set();
      for(const a of list){const f=st.ath[a.id];if(!f)continue;(f.results||[]).forEach(r=>evR.add(String(r.eventid)));(f.entries||[]).forEach(e=>evE.add(String(e.eventid)))}
      /* relais : classements et séries de toutes les épreuves de relais jusqu'à aujourd'hui (la composition y figure) */
      const td=todayIso();
      for(const[k,x]of Object.entries(st.events||{}))if(isRelayEv(x)&&x.date<=td){evR.add(k);evE.add(k)}
      /* Un classement officiel (status 5) peut encore être révisé : on le relit le jour même et à chaque « Actualiser ». */
      const nR=[...evR].filter(e=>force||!st.res[e]||st.res[e].status!==5||(st.events[e]&&st.events[e].date===td)),rr=await pool(nR,6,e=>getJ(`/meets/${id}/results/${e}.json`));nR.forEach((e,i)=>{if(rr[i])st.res[e]=rr[i]});
      for(const e of evR)evE.add(e);
      const nH=[...evE].filter(e=>force||!st.heats[e]||st.heats[e].status!==5),hh=await pool(nH,6,e=>getJ(`/meets/${id}/heats/${e}.json`));nH.forEach((e,i)=>{if(hh[i])st.heats[e]=hh[i]});
      if(st.club)st.clubFile=await getJ(`/meets/${id}/clubs/${st.club}.json`).catch(()=>st.clubFile);
      const nNew=detectNew(st);if(nNew>0||(!st.savedAt&&resultKeys(st).length))setTimeout(()=>saveToCarnet(m,true),0);
      st.stamp=stamp;st.changed=true;
    }
    st.lastOk=Date.now();st.err=null;saveSr(st);
  }catch(e){st.err="hors ligne";st.changed=true}
  finally{L.busy=false}
}
/* Nouveaux résultats de mes nageurs : vibration du téléphone et badge « Nouveau » pendant 15 min. */
const FRESH_MS=15*60000;
const resKey=(aid,r)=>aid+"|"+r.eventid+(r.status?"|"+r.status:"");
function resultKeys(st){
  const keys=[],roster=rosterKeys();
  for(const k of roster){const a=st.byKey[k];const f=a&&st.ath[a.id];if(!f)continue;for(const r of f.results||[])if(r.swimtime||r.status)keys.push(resKey(a.id,r))}
  const sw=rosterSw(),aid=new Set([...roster].map(k=>st.byKey[k]&&String(st.byKey[k].id)).filter(Boolean));
  for(const[eid,x]of Object.entries(st.events||{})){if(!isRelayEv(x))continue;for(const o of relayRows(st,eid)){const r=o.row;if(!o.res||!(r.swimtime||r.status))continue;
    if((r.athletes||[]).some(a=>sw.has(String(a.swrid||""))||aid.has(String(a.id))))keys.push("R|"+eid+"|"+(r.teamnumber||r.id))}}
  return keys}
function detectNew(st){
  const sk="cl-seen-"+st.id,seen=ls.get(sk,null),now=Date.now(),keys=resultKeys(st);
  st.fresh=st.fresh||ls.get("cl-fresh-"+st.id,{});
  let n=0;if(seen){const S0=new Set(seen);for(const k of keys)if(!S0.has(k)){st.fresh[k]=now;n++}
    if(n&&navigator.vibrate)try{navigator.vibrate([120,80,120])}catch(e){}}
  for(const k of Object.keys(st.fresh))if(now-st.fresh[k]>FRESH_MS)delete st.fresh[k];
  ls.set(sk,keys);ls.set("cl-fresh-"+st.id,st.fresh);return seen?n:keys.length}
function isFreshKey(st,k){const t=st&&st.fresh&&st.fresh[k];return!!t&&Date.now()-t<FRESH_MS}
function isFresh(m,e,a){const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return false;const sa=st.byKey[a];if(!sa)return false;const se=srEventFor(st,e),f=st.ath[sa.id],r=se&&f&&(f.results||[]).find(x=>String(x.eventid)===String(se.id));return!!r&&isFreshKey(st,resKey(sa.id,r))}
const NEW_PILL='<span class="pill" style="background:var(--lane);color:#fff;font-size:10px;padding:1px 7px;margin-left:6px">Nouveau</span>';
const todayIso=()=>CU.isoDay(new Date());
/* Actualisation automatique seulement pendant la compétition : jour de compétition,
   d'une heure avant la première épreuve du jour à deux heures après la dernière. Sinon : bouton Actualiser. */
function inWindow(st){
  if(!st||!st.main||+st.main.status===5)return false;
  const td=todayIso(),evs=Object.values(st.events||{}).filter(x=>x&&typeof x==="object"&&x.date===td);if(!evs.length)return false;
  const ts=evs.map(x=>x.time).filter(t=>/^\d{1,2}:\d\d$/.test(t||"")).map(t=>{const[a,b]=t.split(":");return+a*60+ +b});
  const n=new Date(),mn=n.getHours()*60+n.getMinutes();
  return ts.length?mn>=Math.min(...ts)-60&&mn<=Math.max(...ts)+120:mn>=420&&mn<=1320}
/* Catégorie d'âge swimrankings : un nom s'il y en a un, sinon les âges (« 15 ans », « 16 ans et + ») ; "" pour une catégorie ouverte. */
function agLabel(g){if(!g)return"";if(g.name&&String(g.name).trim())return String(g.name).trim();const a=+(g.agemin??g.min),b=+(g.agemax??g.max);
  return a>0&&b>0?(a===b?`${a} ans`:`${a}–${b} ans`):a>0?`${a} ans et +`:b>0?`${b} ans et −`:""}
/* À côté du nom : catégorie du nageur dans cette épreuve (direct), sinon son année de naissance. e absent (relais) : année de naissance. */
function cat(m,e,a){const id=L.links[m.id],st=id&&L.sr[id],sa=st&&st.byKey&&st.byKey[a];
  if(sa&&e&&st.events){const f=st.ath[sa.id],se=srEventFor(st,e),r=se&&f&&(f.results||[]).find(x=>String(x.eventid)===String(se.id)),AG=st.agegroups||{};
    let g=r&&AG[r.agegroupid];
    if(!agLabel(g)&&se&&f&&f.age!=null)g=(se.agegroups||[]).map(i=>AG[i]).find(x=>agLabel(x)&&(+x.agemin<0||+x.agemin<=f.age)&&(+x.agemax<0||f.age<=+x.agemax));
    const t=agLabel(g);if(t)return t}
  const y=(sa&&sa.yob)||String((S.athletes[a]||{}).birth||"").slice(0,4);return y?String(y):""}
function srEventFor(st,e){
  const direct=st.events[e.id];
  const ok=x=>x&&parseInt(x.distance,10)===e.d&&SR_STROKE[String(x.stroke)]===e.s&&!x.isrelay;
  if(ok(direct)&&(srRound(direct)==="FIN")===(e.r==="FIN"))return direct;
  return Object.values(st.events).find(x=>x&&typeof x==="object"&&ok(x)&&x.date===e.date&&(srRound(x)==="FIN")===(e.r==="FIN"))||null}
const parseSp=(sp,d,swim)=>{const a=Object.entries(sp||{}).map(([k,v])=>[parseInt(k,10),cs(v)]).filter(x=>x[0]>0&&x[1]!=null).sort((x,y)=>x[0]-y[0]);if(swim!=null&&d&&(!a.length||a[a.length-1][0]<d))a.push([d,swim]);return a};
/* Série d'un nageur : numéro, nombre total de séries de l'épreuve, heure exacte de la série. */
function heatOf(st,eid,aid,code){const H=st.heats[String(eid)];if(!H||!H.heats)return{};const hs=H.heats.filter(x=>x&&(x.entries||[]).length&&((x.heatinfo&&x.heatinfo.key)||"")!=="R"&&String((x.heatinfo&&x.heatinfo.code)||x.code)!=="R");
  const ht=hs.find(x=>(x.entries||[]).some(y=>String(y.athleteid)===String(aid)))||hs.find(x=>String((x.heatinfo&&x.heatinfo.code)||x.code)===String(code));
  const maxN=Math.max(0,...hs.map(x=>+((x.heatinfo&&x.heatinfo.code)||x.code)||0));
  return{total:Math.max(hs.length,maxN)||null,time:ht?((ht.heatinfo&&ht.heatinfo.time)||ht.time||""):"",code:ht?((ht.heatinfo&&ht.heatinfo.code)||ht.code):null,lane:ht?((ht.entries||[]).find(y=>String(y.athleteid)===String(aid))||{}).lane:null}}
/* Résultat direct d'un nageur du carnet (clé a) sur une épreuve du carnet. */
function result(m,e,a){
  const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return null;
  const sa=st.byKey[a];if(!sa)return null;const f=st.ath[sa.id];if(!f)return null;
  const se=srEventFor(st,e);if(!se)return null;
  const r=(f.results||[]).find(x=>String(x.eventid)===String(se.id));
  if(r){const swim=cs(r.swimtime),place=+r.place;let field=null,winner=null,second=null,ranking=null,ag="";
    const R=st.res[String(r.eventid)],g=R&&(R.agegroups||[]).find(x=>String(x.id)===String(r.agegroupid));
    if(g){ranking=g.results||[];const ok=ranking.filter(x=>+x.place>0&&cs(x.swimtime)!=null).sort((x,y)=>x.place-y.place);field=ok.length;winner=ok[0]?cs(ok[0].swimtime):null;second=ok[1]?cs(ok[1].swimtime):null}
    ag=agLabel(st.agegroups&&st.agegroups[r.agegroupid]);
    if(place===1&&winner==null)winner=swim;
    const row=ranking&&ranking.find(x=>String(x.athleteid)===String(sa.id));
    const hi=heatOf(st,r.eventid,sa.id,r.heatinfo&&r.heatinfo.code);
    return{kind:"res",swim,place,field,winner,second,ranking,ag,status:String(r.status||(row&&row.status)||""),dq:r.commentdsq||(row&&row.commentdsq)||"",q:qualOf(r.qualcode||(row&&row.qualcode)),prov:!!(R&&R.status!=null&&+R.status<5),pb:r.pbest?cs(r.pbest.swimtime):null,flag:r.flag&&r.flag.text||"",
      fresh:isFreshKey(st,resKey(sa.id,r)),points:+r.points||null,rt:r.reactiontime||(row&&row.reactiontime)||"",heat:(r.heatinfo&&r.heatinfo.code)||hi.code,heats:hi.total,lane:r.lane||hi.lane,time:(r.heatinfo&&r.heatinfo.time)||hi.time,sp:parseSp(r.splits,e.d,swim),me:String(sa.id),d:e.d}}
  const hi=heatOf(st,se.id,sa.id,null);
  return hi.code?{kind:"entry",heat:hi.code,heats:hi.total,lane:hi.lane,time:hi.time}:null}
/* Temps des séries pour une carte de finale : remplace le temps d'inscription. */
function prelim(m,e,a){
  const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return null;
  const sa=st.byKey[a];const f=sa&&st.ath[sa.id];if(!f)return null;
  const c=(f.results||[]).map(r=>({r,x:st.events[r.eventid]})).filter(({x})=>x&&!x.isrelay&&srRound(x)!=="FIN"&&parseInt(x.distance,10)===e.d&&SR_STROKE[String(x.stroke)]===e.s&&x.date<=e.date)
    .sort((p,q)=>(q.x.date===e.date)-(p.x.date===e.date)||q.x.date.localeCompare(p.x.date))[0];
  return c?{swim:cs(c.r.swimtime),place:+c.r.place}:null}
const pct=(d,base)=>base?`${d>0?"+":d<0?"−":"±"}${Math.abs(100*d/base).toFixed(1)} %`:"";
/* Cases à ajouter dans la carte de course (même présentation que le carnet). */
function nums(lv,ref,et,isFinal){
  if(!lv||lv.kind!=="res")return"";
  const unr=!(lv.place>0);
  const motif=lv.dq?`<div style="flex:1 0 100%"><dt>Motif</dt><dd style="font-family:var(--body);font-size:14px;font-weight:500;color:var(--lane);line-height:1.35">${h(lv.dq)}</dd></div>`:"";
  /* Un disqualifié garde souvent un temps : il n'est ni classé ni comparé. */
  if(lv.swim==null||isDq(lv.status))return`<div class="res"><dt>Direct${lv.fresh?NEW_PILL:""}</dt><dd><span class="pill dq">${h(RSTAT[lv.status]||"Non classé")}</span>${lv.swim!=null?`<small>${tf(lv.swim)} non retenu</small>`:""}</dd></div>${motif}`;
  const toWin=lv.place===1?(lv.second!=null?lv.swim-lv.second:null):(lv.winner!=null?lv.swim-lv.winner:null);
  return`<div class="res"><dt>Réalisé <span class="pill" style="font-size:10px;padding:0 6px">${lv.prov?"provisoire":"direct"}</span>${lv.fresh?NEW_PILL:""}</dt><dd>${tf(lv.swim)}${ref?`<small>${gp(lv.swim-ref.t)} vs MPP</small>`:lv.pb!=null?`<small>${gp(lv.swim-lv.pb)} vs record</small>`:""}</dd></div>
    <div><dt>Place${lv.ag?" "+h(lv.ag):""}</dt><dd>${unr?`<span class="pill dq">${h(RSTAT[lv.status]||"Non classé")}</span>`:`${lv.place===1?"1er":lv.place+"e"}${lv.field?` <small style="display:inline">/ ${lv.field}</small>`:""}`}${lv.flag==="PB"?'<small style="color:var(--good)">record perso</small>':""}${!isFinal&&lv.q?`<small style="color:var(--accent);font-weight:600">${qualTxt(lv.q)}</small>`:""}</dd></div>
    <div><dt>${lv.place===1?"Avance 2e":"Au 1er"}</dt><dd>${gp(toWin)}</dd></div>
    ${et?`<div><dt>${isFinal?"vs séries":"vs inscription"}</dt><dd>${gp(lv.swim-et)}</dd></div>`:""}
    ${lv.rt?`<div><dt>Réaction</dt><dd>${h(fmtRt(lv.rt))}</dd></div>`:""}`}
/* Temps de passage du direct : chaque 100 m et chaque 50 m comparés au même segment de la MPP (carnet). */
function extra(lv,ref){
  if(!lv||lv.kind!=="res"||lv.swim==null)return"";
  let out="";
  if(lv.sp.length>1){
    const T={0:0};for(const[d,t]of lv.sp)T[d]=t;
    const M={};if(ref){M[0]=0;for(const[d,t]of ref.sp||[])M[d]=t;M[lv.d]=ref.t}
    const seg=(X,a,b)=>X[a]!=null&&X[b]!=null?X[b]-X[a]:null;
    let pd=0;const rows=lv.sp.map(([d])=>{const len=d-pd,r={d,cum:T[d],len,lap:seg(T,pd,d),mlap:seg(M,pd,d),h:d%100===0&&d>=100?seg(T,d-100,d):null,mh:d%100===0&&d>=100?seg(M,d-100,d):null};pd=d;return r});
    const p=rows.map(x=>x.lap*50/x.len),body=p.slice(1),srt=(body.length?body:p).slice().sort((a,b)=>a-b),med=srt[Math.floor(srt.length/2)];
    const has100=lv.d>=200||rows.some(x=>x.h!=null&&x.d<lv.d),lapLbl=rows.every(x=>x.len===50)?"50 m":"Partiel";
    const cell=(t,m)=>t==null?"<td></td><td></td>":`<td class="r">${tf(t)}${m!=null?`<div class="pc">${tf(m)}</div>`:""}</td><td class="r">${m!=null?gp(t-m):""}</td>`;
    const half=T[lv.d/2],mh=M[lv.d/2];
    out+=`<details class="spl" data-k="sp"><summary>Temps de passage${ref?" · comparaison MPP":""}</summary><table class="splits cmp"><thead><tr><th class="muted" style="font-weight:500">Dist.</th>${has100?'<th class="r muted" style="font-weight:500">100 m</th><th></th>':""}<th class="r muted" style="font-weight:500">${lapLbl}</th><th></th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td class="muted">${x.d}<div class="pc" style="text-align:left">${tf(x.cum)}</div></td>${has100?cell(x.h,x.mh):""}${cell(x.lap,x.mlap).replace('<td class="r">',i>0&&p[i]>med*1.03?'<td class="r" style="color:var(--lane);font-weight:600">':'<td class="r">')}</tr>`).join("")}</tbody></table>
      ${half!=null&&lv.d>=100?`<div class="lg2">1re moitié ${tf(half)} · 2e moitié ${tf(lv.swim-half)} · différentiel ${gp(lv.swim-2*half)} (${pct(lv.swim-2*half,half)})${mh!=null&&ref?`<br><span class="muted">MPP : ${tf(mh)} / ${tf(ref.t-mh)} · différentiel ${gp(ref.t-2*mh)} (${pct(ref.t-2*mh,mh)})</span>`:""}</div>`:""}
      <div class="legend">Chaque segment est comparé au même segment de la MPP (en petit dessous) ; sous la distance, le temps de passage. 50 m en orange : plus de 3 % plus lent que la médiane (départ exclu).</div></details>`}
  if(lv.ranking&&lv.ranking.length){const rows=lv.ranking.slice().sort((a,b)=>(+a.place>0?+a.place:999)-(+b.place>0?+b.place:999));
    out+=`<details class="spl" data-k="rk"><summary>Classement${lv.ag?" "+h(lv.ag):""}</summary><table class="splits"><tbody>${rows.map(x=>`<tr${String(x.athleteid)===lv.me?' style="font-weight:600;background:var(--accent-soft)"':""}><td>${+x.place>0?x.place:"—"}</td><td>${h(x.nametext||"")}<div class="muted" style="font-size:12px">${h(x.clubname||x.clubcode||"")}${x.agetext?" · "+h(x.agetext):""}${qualOf(x.qualcode)?` · <b>${qualTxt(qualOf(x.qualcode))}</b>`:""}${x.commentdsq?`<br><span style="color:var(--lane)">${h(x.commentdsq)}</span>`:""}</div></td><td class="r">${x.swimtime&&!isDq(x.status)?h(x.swimtime):h(RSTAT[x.status]||"—")}</td></tr>`).join("")}</tbody></table></details>`}
  return out}
/* Finales récupérées automatiquement depuis le direct. */
function finals(m,evs,ents){
  const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return[];const out=[];
  for(const en of ents){if(en.relay)continue;const e=evs[en.ev];if(!e||e.r==="FIN")continue;
    const sa=st.byKey[en.a];if(!sa||!st.ath[sa.id])continue;
    const f=st.ath[sa.id];const ids=new Set([...(f.results||[]).map(r=>String(r.eventid)),...(f.entries||[]).map(r=>String(r.eventid))]);
    for(const sid of ids){const x=st.events[sid];if(!x||srRound(x)!=="FIN"||x.isrelay)continue;
      if(parseInt(x.distance,10)===e.d&&SR_STROKE[String(x.stroke)]===e.s)out.push({x:en,e:{...e,r:"FIN",date:x.date,sess:999,time:x.time||"",id:String(x.id),n:+x.number||e.n},src:null,live:true})}}
  return out}

/* ---------- relais (direct) ----------
   Le format exact des relais sur live.swimrankings.net n'a pas pu être vérifié : la composition est cherchée
   dans toute liste de nageurs contenue dans la ligne du relais (classement, séries, fichier du club). */
function legsOf(row){
  if(!row||typeof row!=="object")return[];
  for(const v of Object.values(row)){if(!Array.isArray(v)||!v.length||typeof v[0]!=="object")continue;
    if(!v.some(o=>o&&(o.athleteid!=null||(o.id!=null&&(o.lastname||o.nametext||o.fullname)))))continue;
    return v.map((o,i)=>({aid:String(o.athleteid??o.id),pos:+(o.number??o.position??o.leg??o.order??o.relayposition??(i+1))||i+1,name:o.nametext||o.fullname||[o.lastname,o.firstname].filter(Boolean).join(", "),rt:o.reactiontime||""})).sort((a,b)=>a.pos-b.pos)}
  return[]}
function relayRows(st,eid){
  const out=[],seen=new Set(),club=st.club;const isMine=r=>club&&String(r.clubid)===club;
  const R=st.res[eid];if(R)for(const g of R.agegroups||[])for(const r of g.results||[])if(isMine(r)){const k=r.id||r.teamnumber||r.nametext;if(seen.has(k))continue;seen.add(k);out.push({row:r,res:true,group:g})}
  if(!out.length){const H=st.heats[eid];if(H)for(const ht of H.heats||[])for(const r of ht.entries||[])if(isMine(r)){const k=r.id||r.teamnumber||r.nametext;if(seen.has(k))continue;seen.add(k);out.push({row:r,res:false,heat:ht})}}
  const cf=st.clubFile;
  for(const o of out)if(!legsOf(o.row).length&&cf){const pool=[...(cf.results||[]),...(cf.entries||[])].filter(x=>String(x.eventid)===String(eid));
    const hit=pool.find(x=>(x.teamnumber!=null&&String(x.teamnumber)===String(o.row.teamnumber))||(x.id!=null&&String(x.id)===String(o.row.id)))||(pool.length===1?pool[0]:null);if(hit)o.extra=hit}
  return out}
function relayList(m,day,ath){
  const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return"";
  const course=String(st.main.course)==="1"?"LCM":"SCM";
  const bySr={},byId={};for(const[k,a]of Object.entries(S.athletes||{}))if(a.swrid)bySr[String(a.swrid)]=k;
  for(const[k,a]of Object.entries(st.byKey||{}))if(S.athletes[k])byId[String(a.id)]=k;
  const mineOf=l=>bySr[String(l.swrid||"")]||byId[l.aid]||null;
  const evs=Object.entries(st.events||{}).filter(([,x])=>isRelayEv(x)&&(!day||x.date===day)).sort((p,q)=>(p[1].date+(p[1].time||"")).localeCompare(q[1].date+(q[1].time||""))||(+p[1].number)-(+q[1].number));
  const out=[];
  for(const[eid,x]of evs){
    const legN=parseInt(String(x.distance).replace(/^.*x\s*/i,""),10)||0,count=parseInt(x.distance,10)||4,stroke=SR_STROKE[String(x.stroke)]||"FREE";
    const e={id:eid,n:+x.number||0,d:legN,s:stroke,rc:count,relay:true,r:srRound(x),date:x.date,c:course};
    for(const o of relayRows(st,eid)){
      const r=o.row,raw=(r.athletes&&r.athletes.length?r.athletes:(o.extra&&o.extra.athletes)||[]);
      const legs=raw.map((a,i)=>({pos:i+1,aid:String(a.id??a.athleteid),swrid:a.swrid,name:a.fullname||a.nametext||"",t:cs(a.swimtime),rt:a.reactiontime||(i===0&&r.reactiontime)||""}));
      const mineLegs=legs.filter(mineOf);if(!mineLegs.length)continue;
      if(ath&&!legs.some(l=>mineOf(l)===ath))continue;
      const swim=cs(r.swimtime),place=+r.place,sp=parseSp(r.splits,legN*count,swim),T={0:0};for(const[d,t]of sp)T[d]=t;
      const ok=o.group?(o.group.results||[]).filter(y=>+y.place>0&&cs(y.swimtime)!=null).sort((p,q)=>p.place-q.place):[];
      const hi=heatOf(st,eid,"",(r.heatinfo&&r.heatinfo.code)||((o.heat||{}).heatinfo||{}).code);
      const legHtml=legs.map(l=>{const key=mineOf(l),mine=key&&S.athletes[key];
        const st2=stroke==="MEDLEY"?(["BACK","BREAST","FLY","FREE"][l.pos-1]||"FREE"):stroke;
        const a0=legN*(l.pos-1),a1=legN*l.pos;const legT=l.t!=null?l.t:(T[a1]!=null&&T[a0]!=null?T[a1]-T[a0]:null);
        const nm=mine?`${mine.first} ${mine.last}`:(l.name?l.name.split(", ").reverse().join(" "):"Relayeur");
        let det="";
        if(mine){const mp=typeof mppOf==="function"?mppOf(key,legN,st2,course,m.info.start):null;
          const inner=[];for(let d=a0+50;d<=a1;d+=50)if(T[d]!=null&&T[a0]!=null)inner.push(`<span class="num">${d-a0} m ${tf(T[d]-T[a0])}${d>a0+50&&T[d-50]!=null?` <span class="muted">(${tf(T[d]-T[d-50])})</span>`:""}</span>`);
          det=`<div class="lg2">${l.pos===1&&legT!=null?'<span class="pill" style="font-size:10px;padding:1px 7px;background:var(--good-soft);color:var(--good)">Temps individuel</span> ':""}${inner.length>1?"Passages : "+inner.join(" · "):""}${mp?`${inner.length>1?"<br>":""}<span class="muted">MPP ${legN} ${STROKES[st2]||st2} : ${tf(mp.t)} (${fmtDate(mp.date)}, départ plongé)</span>`:""}</div>`+
            noteBox(nidRel(key,e),{...noteMeta(m,e,key,`Relais ${count}×${legN} ${STROKES[stroke]||""}`),d:legN,s:st2,leg:l.pos,t:legT})}
        const yb=mine?cat(m,null,key):"",rt=l.rt?`<span class="muted" style="font-size:12px">réac. ${h(fmtRt(l.rt))}</span> `:"";
        return`<div class="leg"><div class="who"><span><b>${l.pos}.</b> ${mine?`<button type="button" class="lnk" data-goath="${h(key)}"><b>${h(nm)}</b></button>${yb?` <span class="muted cat">${h(yb)}</span>`:""}`:h(nm)} <span class="muted">${legN} ${STROKES[st2]||st2}</span></span><span class="num">${rt}${legT!=null?`<b>${tf(legT)}</b>`:""}</span></div>${det}</div>`}).join("");
      const where=[heatLabel(hi.code||(r.heatinfo&&r.heatinfo.code),hi.total),r.lane?`couloir ${r.lane}`:"",hi.time||""].filter(Boolean).join(" · ");
      const fr=isFreshKey(st,"R|"+eid+"|"+(r.teamnumber||r.id));
      out.push({eid,x,html:`<div class="ccard${o.res?" fin":""}${fr?" fresh":""}"><h4>Relais ${count}×${legN} ${h(STROKES[stroke]||stroke)}${fr?NEW_PILL:""}<small>Épr. ${h(x.number)}${x.time?" · "+h(x.time):""}${e.r==="FIN"?" · finale":""}</small></h4>
        <div class="muted" style="font-size:13px;margin-top:-4px">Équipe ${h(r.teamnumber||"")}${where?" · "+h(where):""}</div>
        <dl class="nums"><div><dt>Inscription</dt><dd>${r.entrytime&&r.entrytime!=="NT"?h(r.entrytime):"NT"}</dd></div>
          ${o.res?`<div class="res"><dt>Réalisé</dt><dd>${swim!=null&&!isDq(r.status)?tf(swim):`<span class="pill dq">${h(RSTAT[r.status]||"Non classé")}</span>`}</dd></div><div><dt>Place</dt><dd>${place>0?(place===1?"1er":place+"e"):"—"}${ok.length?` <small style="display:inline">/ ${ok.length}</small>`:""}</dd></div>`:""}</dl>
        ${r.commentdsq?`<div style="font-size:14px;font-weight:500;color:var(--lane)">${h(r.commentdsq)}</div>`:""}${legHtml}</div>`})}}
  return out}
function relayCards(m,day,ath){const out=relayList(m,day,ath);return out.length?`<section class="sess"><h3 class="sh">Relais</h3><div class="cgrid">${out.map(o=>o.html).join("")}</div></section>`:""}
/* Relais groupés par épreuve, pour la vue du jour triée par heure. */
function relayItems(m,day){const g={};for(const o of relayList(m,day,null))(g[o.eid]=g[o.eid]||{x:o.x,cards:[]}).cards.push(o.html);
  return Object.values(g).map(({x,cards})=>{const legN=parseInt(String(x.distance).replace(/^.*x\s*/i,""),10)||0,count=parseInt(x.distance,10)||4,stroke=SR_STROKE[String(x.stroke)]||"FREE";
    return{t:/^\d{1,2}:\d\d/.test(x.time||"")?x.time.padStart(5,"0"):"",n:+x.number||0,html:`<div class="evh"><b>Épr. ${h(x.number)}</b><span class="evn">Relais ${count}×${legN} ${h(STROKES[stroke]||stroke)}</span><span class="muted">${GENDER[SR_GENDER[String(x.gender)]]||""}${srRound(x)==="FIN"?" · finale":""}${x.time?" · "+h(x.time):""}</span></div><div class="cgrid">${cards.join("")}</div>`}})}
function relayCount(m){return relayList(m,null,null).length}

function ago(t){if(!t)return"…";const s=Math.round((Date.now()-t)/1000);return s<60?`il y a ${s} s`:s<3600?`il y a ${Math.round(s/60)} min`:"à "+new Date(t).toLocaleTimeString("fr-CH",{hour:"2-digit",minute:"2-digit"})}
function liveText(st){
  if(!st||!st.main)return st&&st.err?"hors ligne · pas encore de données":"chargement…";
  const when=st.lastOk?new Date(st.lastOk).toLocaleString("fr-CH",{weekday:"short",hour:"2-digit",minute:"2-digit"}):"";
  if(st.err)return`hors ligne · données de ${when}`;
  if(+st.main.status===5)return`compétition terminée · données de ${when}`;
  if(inWindow(st)){const p=st.now&&st.now.pub?Date.parse(st.now.pub+"Z"):NaN;return"en direct · vérifié "+ago(st.lastOk)+(p?" · dernière publication "+ago(p):"")}
  return`actualisation manuelle · données de ${when}`}
/* Bandeau en tête de l'onglet Compétition. */
function bar(m){
  watch(m);
  const id=L.links[m.id];
  if(L.editing===m.id)return`<div class="card" style="padding:10px 14px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b>Résultats en direct</b><input id="liveId" class="tsel" inputmode="numeric" placeholder="n° ou lien live.swimrankings.net" value="${h(id||"")}" style="flex:1;min-width:180px"><button class="btn" data-live-act="save">Lier</button><button class="btn ghost" data-live-act="unlink">Aucun direct</button><button class="btn ghost" data-live-act="cancel">Annuler</button></div>`;
  if(id===undefined)return`<div class="legend" style="margin:0 0 10px">Recherche de la compétition sur live.swimrankings.net…</div>`;
  if(!id)return`<div class="card" style="padding:10px 14px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="muted">Pas de résultats en direct liés à cette compétition.</span><button class="btn ghost" data-live-act="edit">Lier le direct</button></div>`;
  const st=L.sr[id];const on=st&&!st.err&&inWindow(st);
  return`<div class="card" style="padding:8px 14px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:14px">
    <span style="display:inline-flex;align-items:center;gap:6px"><i style="width:9px;height:9px;border-radius:50%;background:${st&&st.err?"var(--lane)":on?"var(--good)":"var(--muted)"}"></i><b>Direct</b></span>
    <span class="muted" id="liveAgo">${h(liveText(st))}</span>
    <span style="flex:1"></span><button class="btn ghost" data-live-act="now" style="padding:4px 10px">Actualiser</button><button class="btn ghost" data-live-act="edit" style="padding:4px 10px">Changer</button>
    ${st&&st.main?`<button class="btn ghost" data-live-act="save2" style="padding:4px 10px">${st.savedAt?"Réenregistrer":"Enregistrer"} dans le carnet</button>`:""}
    <a href="https://live.swimrankings.net/${h(id)}/" target="_blank" rel="noopener" class="muted" style="font-size:13px">swimrankings ↗</a></div>${nowCard(st)}`}
/* --- En ce moment : prochaine série de la compétition et prochains départs de mes nageurs ---
   L'écart est calculé entre deux heures du programme : pas de problème de fuseau ni de délai de publication,
   mais il ne voit pas le retard ou l'avance réels de la compétition. */
const hmMin=t=>{const x=/^(\d{1,2}):(\d\d)/.exec(t||"");return x?+x[1]*60+ +x[2]:null};
function evTxt(x){if(!x)return"";if(x.isrelay){const n=parseInt(x.distance,10)||4,l=parseInt(String(x.distance).replace(/^.*x\s*/i,""),10)||0;return`Relais ${n}×${l} ${STROKES[SR_STROKE[String(x.stroke)]]||""}`}
  return`${parseInt(x.distance,10)} ${STROKES[SR_STROKE[String(x.stroke)]]||""}${srRound(x)==="FIN"?" finale":""}`}
function upcoming(st){
  const out=[];
  for(const k of rosterKeys()){const a=st.byKey[k],f=a&&st.ath[a.id],ca=S.athletes[k];if(!f||!ca)continue;
    const done=new Set((f.results||[]).filter(r=>r.swimtime||r.status).map(r=>String(r.eventid)));
    for(const en of f.entries||[]){const eid=String(en.eventid),x=st.events[eid];if(!x||x.isrelay||done.has(eid))continue;
      const hi=heatOf(st,eid,a.id,null);out.push({who:`${ca.first} ${ca.last}`,k,x,code:hi.code,total:hi.total,lane:hi.lane,time:hi.time||x.time||""})}}
  const sw=new Set(Object.values(S.athletes||{}).map(a=>String(a.swrid||"")).filter(Boolean));
  const ids=new Set([...rosterKeys()].map(k=>st.byKey[k]&&String(st.byKey[k].id)).filter(Boolean));
  for(const[eid,x]of Object.entries(st.events||{})){if(!isRelayEv(x))continue;
    for(const o of relayRows(st,eid)){const r=o.row;if(o.res||!(r.athletes||[]).some(a=>sw.has(String(a.swrid||""))||ids.has(String(a.id??a.athleteid))))continue;
      const hi=heatOf(st,eid,"",((o.heat||{}).heatinfo||{}).code||(o.heat||{}).code);out.push({who:`Équipe ${r.teamnumber||""}`.trim(),x,code:hi.code,total:hi.total,lane:r.lane,time:hi.time||x.time||""})}}
  return out.sort((p,q)=>(p.x.date||"").localeCompare(q.x.date||"")||(hmMin(p.time)??9999)-(hmMin(q.time)??9999))}
function nowCard(st){
  if(!st||!st.main||!st.now||!inWindow(st))return"";
  const c=st.now.heat,cx=c&&st.events[c.eventid],cd=cx&&cx.date,cm=c?hmMin(c.time):null,td=todayIso();
  const list=upcoming(st).filter(u=>!cd||u.x.date>cd||(u.x.date===cd&&(cm==null||hmMin(u.time)==null||hmMin(u.time)>=cm))).slice(0,3);
  if(!cx&&!list.length)return"";
  const place=u=>[heatLabel(u.code,u.total),u.lane?`couloir ${u.lane}`:""].filter(Boolean).join(", ");
  const head=cx?`<div><b>Prochaine série</b> <span class="muted">Épr. ${h(cx.number)} · ${h(evTxt(cx))}${heatLabel(c.code,null)?" · "+h(heatLabel(c.code,(st.heats[c.eventid]&&heatOf(st,c.eventid,"",c.code).total)||null)):""}${c.time?" · "+h(c.time):""}${cd&&cd!==td?" · "+h(cd.split("-").reverse().join(".")):""}</span></div>`:"";
  const rows=list.map(u=>{const m=hmMin(u.time),gap=u.x.date===cd&&m!=null&&cm!=null?m-cm:null;
    return`<div data-go="${h(u.x.date+"|"+u.x.number+"|"+(u.k||""))}" role="button" tabindex="0" title="Aller à la carte de la course" style="cursor:pointer;display:flex;flex-wrap:wrap;gap:0 8px;justify-content:space-between;border-top:1px dashed var(--line);padding-top:4px;margin-top:4px"><span><b>${h(u.who)}</b> ${h(evTxt(u.x))}<span class="muted">${place(u)?" · "+h(place(u)):""}</span></span><span class="num">${u.x.date!==td?h(u.x.date.split("-").reverse().join("."))+" ":""}${h(u.time)}${gap!=null&&gap<=90?` <span class="muted">${gap>0?`≈ ${gap} min au programme`:"prochaine série"}</span>`:""}</span></div>`}).join("");
  return`<div class="card" id="liveNow" style="padding:8px 14px;margin:-4px 0 12px;font-size:14px">${head}${rows}</div>`}
/* Ligne de « Prochaine série » : ouvre le jour de la course (Par jour) et fait défiler jusqu'à la carte du nageur, ou à l'épreuve pour un relais. */
function goRace(go){const[d,n,k]=go.split("|");C.mode="day";C.day=d;saveC();renderComp();
  const hd=[...document.querySelectorAll("#viewComp .evh")].find(x=>x.querySelector("b")?.textContent==="Épr. "+n);if(!hd)return;
  const card=k?hd.nextElementSibling?.querySelector(`.ccard[data-a="${CSS.escape(k)}"]`):null;
  (card||hd).scrollIntoView({behavior:"smooth",block:card?"center":"start"})}
{const v=document.getElementById("viewComp");
  v.addEventListener("click",e=>{const r=e.target.closest("[data-go]");if(r)goRace(r.dataset.go)});
  v.addEventListener("keydown",e=>{const r=e.key==="Enter"&&e.target.closest("[data-go]");if(r)goRace(r.dataset.go)})}
let watched=null,timer=null;
/* À l'ouverture : données gardées sur l'appareil tout de suite ; chargement réseau seulement si rien n'est gardé
   ou si la compétition est en cours. */
function watch(m){
  if(watched!==m.id){watched=m.id;
    const go=()=>{const id=L.links[m.id];if(!id)return rerender();const st=stOf(id);st.changed=true;
      if(!st.lastOk||inWindow(st))refresh(m,true).then(rerender);else rerender()};
    if(L.links[m.id]===undefined)autoLink(m).then(go);else go()}
  if(!timer)timer=setInterval(tick,5000)}
function tick(){
  const a=document.getElementById("liveAgo");const id=watched&&L.links[watched],st=id&&L.sr[id];
  if(a&&st)a.textContent=liveText(st);
  if(!watched||!id||document.hidden||typeof S==="undefined"||S.view!=="comp"||!inWindow(st))return;
  if(Date.now()-(st.lastOk||0)>=POLL_MS-1000||(st.err&&Date.now()-(st.lastTry||0)>=POLL_MS)){st.lastTry=Date.now();const m=(typeof C!=="undefined"?C.meets:[]).find(x=>x.id===watched);if(m)refresh(m,false).then(rerender)}}
function rerender(){
  const st=watched&&L.links[watched]&&L.sr[L.links[watched]];
  if(st&&st.changed===false)return;if(st)st.changed=false;
  if(typeof S!=="undefined"&&S.view==="comp"&&!typingNote()&&!document.activeElement?.classList?.contains("rt")&&document.activeElement?.id!=="liveId")renderComp()}

const SR_ST={"1":"EXH","2":"DSQ","3":"DNS","4":"DNF","7":"DSQ"};
function collectResults(st){
  const course=String(st.main.course)==="1"?"LCM":"SCM",per={};
  const add=(k,res)=>{(per[k]=per[k]||[]).push(res)};
  for(const k of rosterKeys()){const a=st.byKey[k],f=a&&st.ath[a.id],ca=S.athletes[k];if(!f||!ca)continue;
    for(const r of f.results||[]){const x=st.events[r.eventid];if(!x||x.isrelay)continue;const d=parseInt(x.distance,10),s=SR_STROKE[String(x.stroke)];if(!d||!s)continue;
      const G=st.res[String(r.eventid)],row=G&&(G.agegroups||[]).flatMap(g=>g.results||[]).find(y=>String(y.athleteid)===String(a.id));
      const t=cs(r.swimtime),sc=String(r.status||(row&&row.status)||""),stt=+r.place>0?"":(sc?(SR_ST[sc]||(t==null?"DNS":"DSQ")):(t==null?"DNS":"")),dq=r.commentdsq||(row&&row.commentdsq)||"",rt=fmtRt(r.reactiontime);
      add(k,{d,s,r:srRound(x),c:course,date:x.date,t:stt==="DNS"?null:t,p:stt||t==null?0:(+r.points||aquaPts(ca.gender,course,d,s,t)),st:stt,sp:parseSp(r.splits,d,t).filter(z=>z[0]<d),...(dq?{dq}:{}),...(rt?{rt}:{})})}}
  /* 1er relayeur : temps individuel officiel (départ plongé). */
  const bySr={},byAid={};for(const[k,a]of Object.entries(S.athletes||{}))if(a.swrid)bySr[String(a.swrid)]=k;
  for(const k of rosterKeys()){const a=st.byKey[k];if(a)byAid[String(a.id)]=k}
  for(const[eid,x]of Object.entries(st.events||{})){if(!isRelayEv(x))continue;
    const legN=parseInt(String(x.distance).replace(/^.*x\s*/i,""),10)||0,stroke=SR_STROKE[String(x.stroke)]||"FREE",s1=stroke==="MEDLEY"?"BACK":stroke;
    for(const o of relayRows(st,eid)){const r=o.row,first=(r.athletes||[])[0];if(!o.res||!first)continue;const k=bySr[String(first.swrid||"")]||byAid[String(first.id)];if(!k)continue;
      const T={0:0};for(const[d,t]of parseSp(r.splits,0,null))T[d]=t;const t=cs(first.swimtime)??T[legN]??null;if(t==null)continue;
      const sp=[];for(let d=50;d<legN;d+=50)if(T[d]!=null)sp.push([d,T[d]]);
      add(k,{d:legN,s:s1,r:srRound(x),c:course,date:x.date,t,p:aquaPts(S.athletes[k].gender,course,legN,s1,t),st:"",sp,relay:true})}}
  return per}
/* Un seul enregistrement automatique à la fois : pendant une série de résultats (50 dos, beaucoup de nageurs), chaque actualisation
   en relançait un pendant que le précédent tournait encore ; ils s'empilaient et l'appli se figeait. Une demande pendant un
   enregistrement est gardée et faite une fois à la fin, avec les derniers résultats. */
async function saveToCarnet(m,silent){
  if(silent&&L.saving){L.saveAgain=m;return}
  if(silent)L.saving=true;
  try{await saveToCarnet0(m,silent)}
  finally{if(silent){L.saving=false;const m2=L.saveAgain;L.saveAgain=null;if(m2)saveToCarnet(m2,true)}}}
async function saveToCarnet0(m,silent){
  const id=L.links[m.id],st=id&&L.sr[id];if(!st||!st.main)return;
  const per=collectResults(st),ks=Object.keys(per);const n=ks.reduce((a,k)=>a+per[k].length,0);
  if(!n){if(!silent)alert("Aucun résultat de tes nageurs à enregistrer pour l'instant.");return}
  if(!silent&&!confirm(`Enregistrer ${n} résultat(s) de ${ks.length} nageur(s) dans le carnet ?\nUn import Lenex des résultats de cette compétition remplacera ensuite ces données (sans doublon).`))return;
  const M=st.main,info={key:M.startdate+"-"+sl(M.city),name:M.name,city:M.city,nation:M.nation||"",course:String(M.course)==="1"?"LCM":"SCM",date:M.startdate};
  /* Seuls les nageurs dont les résultats ont changé sont réécrits, toutes les écritures lancées ensemble (un seul redessin).
     En automatique, un import Lenex déjà présent n'est jamais écrasé. */
  const todo=CU.swimsToWrite(per,S.swims,info.key,"live:"+id,!!silent),saved=new Date().toISOString();
  try{await Promise.all(todo.map(k=>S.db.collection("swims").doc(k+"__"+info.key).set({athlete:k,meet:info,results:per[k],source:"live:"+id,saved})));
    st.savedAt=Date.now();saveSr(st);if(!silent){alert(`${n} résultat(s) enregistré(s).`);renderComp()}}
  catch(e){if(!silent)alert("Enregistrement interrompu : "+(e.message||e))}}

/* Prochaines compétitions : à l'ouverture de l'appli (au plus une fois par heure) et dès que « Mes nageurs » change, cherche sur
   live.swimrankings.net (pays déjà nagés, 3 semaines) celles où tes nageurs sont inscrits et crée la feuille de route, avec toutes
   leurs épreuves. Il n'y a pas de choix manuel : les feuilles créées ainsi se complètent seules. */
async function autoScan(force){
  const mem=ls.get("cl-scan3",{});if(L.scanning||(!force&&Date.now()-(mem.at||0)<3600000))return;
  if(typeof S==="undefined"||!S.db||!Object.keys(S.athletes||{}).length||!rosterKeys().size)return;
  ls.set("cl-scan3",{at:Date.now()});L.scanning=true;
  try{const groups=await meetList();
    const since=new Date(Date.now()-730*864e5).toISOString().slice(0,10),nat=new Set(["SUI"]);
    for(const w of S.swims||[])if(w.meet&&w.meet.nation&&(w.meet.date||"")>=since)nat.add(w.meet.nation);
    const lim=new Date(Date.now()+21*864e5).toISOString().slice(0,10);
    const cand=groups.filter(g=>nat.has(g.code)).flatMap(g=>g.meets||[]).filter(x=>x.enddate>=new Date(Date.now()-3*864e5).toISOString().slice(0,10)&&x.startdate<=lim);
    const roster=rosterKeys(),sws=rosterSw();let made=0;
    for(const x of cand){const key=x.startdate+"-"+sl(x.city),ex=C.meets.find(m=>m.id===key);
      if(ex&&!(ex.source&&String(ex.source).startsWith("live:")))continue;
      let ath;try{ath=arr(await getJ(`/meets/${x.id}/athletes.json`))}catch(e){continue}
      if(!ath.some(a=>roster.has(sl(a.lastname)+"-"+sl(a.firstname))||sws.has(String(a.swrid||""))))continue;
      delete L.sr[x.id];if(await createFromLive(String(x.id)))made++}
    if(made&&S.view==="comp")renderComp()}catch(e){}finally{L.scanning=false}}
setTimeout(()=>autoScan(true),9000);
/* Compétitions terminées : avant qu'elles quittent l'onglet (le mercredi), les résultats du direct sont relus et enregistrés
   dans le carnet, même si la compétition n'a jamais été rouverte. Une fois la compétition officielle (status 5), c'est fait une seule fois. */
async function archivePast(){
  if(typeof S==="undefined"||!S.db||typeof C==="undefined")return;
  const done=ls.get("cl-arch",{}),td=todayIso();
  for(const m of C.meets.filter(x=>x.info&&x.info.end<td&&!done[x.id])){
    const id=L.links[m.id]!==undefined?L.links[m.id]:await autoLink(m);if(!id){done[m.id]=1;continue}
    try{while(L.busy)await new Promise(r=>setTimeout(r,500));await refresh(m,true);const st=L.sr[id];
      if(st&&st.main&&!st.err){await saveToCarnet(m,true);if(+st.main.status===5)done[m.id]=1}}catch(e){}}
  ls.set("cl-arch",done)}
setTimeout(()=>archivePast(),15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(()=>autoScan(),3000)});

/* Création ou mise à jour d'une feuille de route à partir du direct (recherche automatique ; un import Lenex n'est jamais remplacé). */
async function createFromLive(id){
  try{
    const st=await loadSr(id,true);const R=rosterKeys(),roster=Object.entries(S.athletes).filter(([k])=>R.has(k));
    const mine=roster.map(([k])=>[k,st.byKey[k]]).filter(x=>x[1]);
    if(!mine.length)return;
    const files=await pool(mine,6,([,a])=>getJ(`/meets/${id}/athletes/${a.id}.json`));
    const course=String(st.main.course)==="1"?"LCM":"SCM";
    const dates=[...new Set(Object.values(st.events).filter(x=>x&&x.date).map(x=>x.date))].sort();
    const sessN=d=>dates.indexOf(d)+1;
    const events={},entries=[];
    mine.forEach(([k,a],i)=>{const f=files[i];if(!f)return;const ca=S.athletes[k];
      const items=[...(f.entries||[]).map(x=>({eid:String(x.eventid),et:cs(x.entrytime),ec:x.entrycourse})),...(f.results||[]).map(x=>({eid:String(x.eventid),et:cs(x.entrytime),ec:x.entrycourse,heat:x.heatinfo&&+x.heatinfo.code,lane:x.lane}))];
      for(const it of items){const x=st.events[it.eid];if(!x||x.isrelay||!SR_STROKE[String(x.stroke)])continue;
        events[it.eid]={id:it.eid,n:+x.number||0,d:parseInt(x.distance,10),s:SR_STROKE[String(x.stroke)],rc:1,relay:false,r:srRound(x),g:SR_GENDER[String(x.gender)]||"",date:x.date,sess:sessN(x.date),time:x.time||"",c:course};
        if(!entries.some(e=>e.a===k&&e.ev===it.eid))entries.push({a:k,first:ca.first,last:ca.last,ev:it.eid,et:it.et,ec:it.ec?(String(it.ec)==="1"?"LCM":"SCM"):"",heat:it.heat||null,lane:it.lane||null,st:""})}});
    if(!entries.length)return;
    const evs=Object.values(events);
    const sessions=dates.filter(d=>evs.some(e=>e.date===d)).map(d=>({n:sessN(d),date:d,warm:"",time:evs.filter(e=>e.date===d).map(e=>e.time).filter(Boolean).sort()[0]||"",c:course}));
    const info={key:st.main.startdate+"-"+sl(st.main.city),name:st.main.name,city:st.main.city,course,start:st.main.startdate,end:st.main.enddate||st.main.startdate};
    /* Feuille commune : relire le Sheet juste avant, pour garder les engagés que l'autre appareil vient d'écrire.
       shortcut: réduit la fenêtre de 45 s à quelques secondes sans la fermer ; une fusion côté script le ferait, inutile à deux entraîneurs. */
    if(typeof Store!=="undefined"&&Store.config())await Store.syncNow();
    const ex=C.meets.find(x=>x.id===info.key);
    if(ex&&ex.source&&!String(ex.source).startsWith("live:"))return;
    /* Feuille commune : les engagements des nageurs d'un autre entraîneur (créés sur son appareil) sont gardés, avec leurs épreuves et réunions. */
    if(ex){const keep=(ex.entries||[]).filter(x=>!x.relay&&x.a&&!R.has(x.a)&&S.athletes[x.a]),have=new Set(evs.map(e=>e.id));
      for(const x of keep){entries.push(x);const e=(ex.events||[]).find(y=>y.id===x.ev);if(e&&!have.has(e.id)){evs.push(e);have.add(e.id)}}
      for(const z of ex.sessions||[])if(!sessions.some(y=>y.date===z.date)&&evs.some(e=>e.date===z.date))sessions.push(z);sessions.sort((p,q)=>p.date.localeCompare(q.date)||p.n-q.n)}
    await S.db.collection("meets").doc(info.key).set({info,sessions,events:evs,entries,imported:new Date().toISOString(),source:"live:"+id});
    L.links[info.key]=String(id);ls.set("cl-links",L.links);return true;
  }catch(e){}}

document.addEventListener("click",e=>{
  const b=e.target.closest("[data-live-act]");if(!b)return;
  const m=(typeof curMeet==="function")&&curMeet();const act=b.dataset.liveAct;
  if(!m)return;
  if(act==="edit"){L.editing=m.id;renderComp();setTimeout(()=>document.getElementById("liveId")?.focus(),0)}
  else if(act==="cancel"){L.editing=null;renderComp()}
  else if(act==="unlink"){L.links[m.id]=null;ls.set("cl-links",L.links);L.editing=null;renderComp()}
  else if(act==="save"){const v=(document.getElementById("liveId").value||"").match(/(\d{3,})/);if(!v)return;L.links[m.id]=v[1];ls.set("cl-links",L.links);L.editing=null;watched=null;renderComp()}
  else if(act==="save2"){saveToCarnet(m)}
  else if(act==="now"){refresh(m,true).then(()=>{const st=L.sr[L.links[m.id]];if(st)st.changed=true;rerender()})}
});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="liveId"){e.preventDefault();document.querySelector('[data-live-act="save"]')?.click()}});

{const st=document.createElement("style");st.textContent=".respc{display:inline-flex;align-items:center;gap:6px;margin-left:4px}.respb{border:1px solid var(--line);background:var(--bg);border-radius:999px;min-width:38px;min-height:36px;font-size:18px}.respc b{min-width:22px;text-align:center;font-variant-numeric:tabular-nums}.legend{display:none!important}.lg2{font-size:13px;margin-top:6px;line-height:1.4}.splq{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}.ccard.fresh{border-color:var(--lane);box-shadow:0 0 0 1px var(--lane)}.splits.cmp td,.splits.cmp th{padding:3px 4px;font-size:13px}.splits.cmp .pc{text-align:right}";document.head.appendChild(st)}
const OPEN=new Set(ls.get("cl-open",[]));
function detKey(d){const c=d.closest(".ccard");const id=c&&(c.querySelector(".nbox")||{}).dataset;return(id&&id.nid||(c&&c.querySelector("h4")?.textContent)||"")+"|"+(d.dataset.k||d.querySelector("summary")?.textContent||"")}
document.addEventListener("toggle",e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.closest("#viewComp"))return;const k=detKey(d);if(d.open)OPEN.add(k);else OPEN.delete(k);ls.set("cl-open",[...OPEN].slice(-300))},true);
function restoreOpen(){document.querySelectorAll("#viewComp details").forEach(d=>{const o=OPEN.has(detKey(d));if(d.open!==o)d.open=o})}
function spLine(r){if(r&&r.st&&r.dq)return`<div class="splq" style="color:var(--lane);font-variant-numeric:normal">${h(r.dq)}</div>`;if(!r||r.t==null||r.st)return"";const pts=[...(r.sp||[]).filter(x=>x[0]<r.d),[r.d,r.t]];if(pts.length<2)return"";let pt=0;
  return`<div class="splq">${pts.map(([d,t])=>{const l=t-pt;pt=t;return`${tf(l)}`}).join(" · ")}</div>`}
/* Comparaison des passages : direct si disponible, sinon résultat enregistré dans le carnet. */
function extraAny(lv,res,e,ref,sp){
  if(lv&&lv.kind==="res"&&lv.swim!=null)return extra(lv,ref);
  if(res&&res.t!=null&&!res.st&&(res.sp||[]).length)return extra({kind:"res",swim:res.t,d:e.d,sp:[...res.sp.filter(x=>x[0]<e.d),[e.d,res.t]],ranking:null},ref);
  return sp}
function heatKey(m,e,en){
  const id=L.links[m.id],st=id&&L.sr[id];let code=en.heat,lane=en.lane,idx=null;
  if(st&&st.main){const lv=result(m,e,en.a);if(lv){code=lv.heat||code;lane=lv.lane||lane}
    const se=srEventFor(st,e),H=se&&st.heats[String(se.id)];
    if(H&&code!=null)idx=(H.heats||[]).findIndex(x=>String((x.heatinfo&&x.heatinfo.code)||x.code)===String(code))}
  const base=idx!=null&&idx>=0?idx:(/^\d+$/.test(String(code))?+code:999);return base*100+(+lane||50)}
/* Respirations (50 NL / 50 Pap) : compteur − / + enregistré avec la note. */
document.addEventListener("click",e=>{const b=e.target.closest("[data-resp]");if(!b)return;const box=b.closest(".nbox");if(!box||typeof C==="undefined")return;
  const id=box.dataset.nid,cur=C.notes[id]||{},nv=Math.max(0,(+cur.resp||0)+(+b.dataset.resp));C.notes[id]={...cur,resp:nv};
  const v=box.querySelector("[data-respv]");if(v)v.textContent=nv;writeNote(box)});
window.LIVE={cat,fmtRt,relayItems,relayCount,autoScan,heatKey,restoreOpen,spLine,extraAny,isFresh,heatLabel,result,nums,extra,finals,bar,prelim,relayCards};

/* ================= SYNC ================= */
function syncBadge(st){
  const t=st.state==="ok"?(st.pending?`${st.pending} en attente`:"Synchronisé"):st.state==="sync"?"Synchronisation…":st.state==="error"?`Hors ligne${st.pending?` · ${st.pending} en attente`:""}`:"Non connecté";
  const c=st.state==="ok"&&!st.pending?"var(--good)":st.state==="error"?"var(--lane)":st.state==="local"?"var(--lane)":"var(--accent)";
  return`<i style="width:9px;height:9px;border-radius:50%;background:${c};display:inline-block"></i><span>${t}</span>`}
let bkText="",bkErr=false;
function panelHtml(){
  const c=Store.config(),st=Store.status();
  const link=c?location.href.split("#")[0]+"#cfg="+btoa(unescape(encodeURIComponent(JSON.stringify(c)))):"";
  return`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0;font-family:var(--display);font-size:22px">Synchronisation</h3><button class="btn ghost" id="syncClose">Fermer</button></div>
  <p style="display:flex;gap:8px;align-items:center;margin:10px 0">${syncBadge(st)}${st.lastSync?`<span class="muted" style="font-size:13px">· dernier échange ${new Date(st.lastSync).toLocaleTimeString("fr-CH",{hour:"2-digit",minute:"2-digit"})}</span>`:""}</p>
  ${st.error?`<p class="msg err">${h(st.error)}</p>`:""}
  ${c?`<p class="muted" style="font-size:14px">Connecté au Google Sheet. Tes données sont aussi gardées sur cet appareil : l'appli fonctionne sans réseau et envoie les changements au retour de la connexion.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="syncNow">Synchroniser maintenant</button><button class="btn ghost" id="syncOff">Déconnecter cet appareil</button></div>
    <h4 class="sh" style="font-size:16px;margin:18px 0 6px">Connecter un autre appareil</h4><p class="muted" style="font-size:14px;margin:0 0 6px">Envoie-toi ce lien et ouvre-le sur le téléphone : il se connecte tout seul. Il contient ta clé : ne le partage pas.</p>
    <div style="display:flex;gap:8px"><input class="tsel" id="syncLink" readonly value="${h(link)}" style="flex:1;min-width:0"><button class="btn ghost" id="syncCopy">Copier</button></div>`
  :`<p style="font-size:14px">Tes données restent sur cet appareil tant que le Google Sheet n'est pas connecté.</p>
    <label class="l" for="syncUrl">Adresse du script (Application Web)</label><input class="tsel" id="syncUrl" placeholder="https://script.google.com/macros/s/…/exec" style="width:100%;margin:4px 0 10px">
    <label class="l" for="syncKey">Clé</label><input class="tsel" id="syncKey" autocomplete="off" style="width:100%;margin:4px 0 10px">
    <button class="btn" id="syncGo">Connecter</button><div id="syncMsg" class="msg"></div>`}
  <h4 class="sh" style="font-size:16px;margin:18px 0 6px">Sauvegarde</h4>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="bkOut">Télécharger une sauvegarde</button><button class="btn ghost" id="bkIn">Restaurer une sauvegarde…</button><input type="file" id="bkFile" accept=".json,application/json" hidden></div><div id="bkMsg" class="msg${bkErr?" err":""}">${h(bkText)}</div>`}
function openPanel(){const p=document.getElementById("syncPanel");p.innerHTML=panelHtml();p.hidden=false;bindPanel()}
function bindPanel(){
  const $$=id=>document.getElementById(id);
  $$("syncClose").onclick=()=>{$$("syncPanel").hidden=true};
  if($$("syncGo"))$$("syncGo").onclick=async()=>{const b=$$("syncGo");b.disabled=true;$$("syncMsg").className="msg";$$("syncMsg").textContent="Connexion…";
    try{await Store.configure($$("syncUrl").value,$$("syncKey").value);openPanel()}catch(e){$$("syncMsg").className="msg err";$$("syncMsg").textContent=e.message;b.disabled=false}};
  if($$("syncNow"))$$("syncNow").onclick=()=>{Store.syncNow();setTimeout(openPanel,1500)};
  if($$("syncOff"))$$("syncOff").onclick=()=>{if(confirm("Déconnecter cet appareil du Google Sheet ? Les données restent sur l'appareil et dans le Sheet.")){Store.disconnect();openPanel()}};
  if($$("syncCopy"))$$("syncCopy").onclick=async()=>{const i=$$("syncLink");i.select();try{await navigator.clipboard.writeText(i.value);$$("syncCopy").textContent="Copié"}catch(e){document.execCommand("copy")}};
  $$("bkOut").onclick=()=>{const b=new Blob([JSON.stringify(Store.dump())],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=`carnet-sauvegarde-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
  $$("bkIn").onclick=()=>$$("bkFile").click();
  $$("bkFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;const msg=$$("bkMsg");
    try{const bk=JSON.parse(await f.text());if(!confirm("Restaurer cette sauvegarde ? Les fiches du fichier remplacent celles du même nom ; les autres sont conservées."))return;
      bkErr=false;const n=await Store.restore(bk,(i,t)=>{bkText=`Restauration ${i} / ${t}…`;const el=document.getElementById("bkMsg");if(el)el.textContent=bkText});bkText=`${n} fiches restaurées. Envoi vers le Google Sheet : suis l'état en haut de cette fenêtre.`;openPanel()}
    catch(err){bkErr=true;bkText=err.message;openPanel()}};
}
/* Lien de connexion d'un autre appareil : …/#cfg=<base64> */
async function hashConfig(){
  const m=location.hash.match(/cfg=([^&]+)/);if(!m)return;
  history.replaceState(null,"",location.href.split("#")[0]);
  try{const c=JSON.parse(decodeURIComponent(escape(atob(m[1])))),cur=Store.config();
    /* Appareil déjà connecté avec une autre clé (lien d'un autre entraîneur ouvert par erreur) : on demande avant de changer de compte. */
    if(cur&&cur.k&&cur.k!==c.k&&!confirm(`Cet appareil est déjà connecté${cur.coach?` (compte « ${cur.coach} »)`:""}.\nCe lien le connecte avec une autre clé : tes notes, favoris et réglages seront ceux de l'autre compte.\n\nRemplacer la connexion ?`))return;
    await Store.configure(c.url,c.k);const p=document.getElementById("syncPanel");if(p)p.hidden=true;alert("Appareil connecté au Google Sheet. Tes données arrivent.")}catch(e){alert("Connexion impossible : "+e.message)}}
function mountSync(){
  const hd=document.querySelector("header.top > div");if(!hd)return;
  const b=document.createElement("button");b.className="btn ghost";b.id="syncBtn";b.style.cssText="display:inline-flex;gap:6px;align-items:center";b.title="Synchronisation";
  hd.appendChild(b);
  const p=document.createElement("div");p.id="syncPanel";p.className="card";p.hidden=true;p.style.cssText="padding:16px;margin-bottom:16px";
  document.querySelector("header.top").after(p);
  /* Entraîneur (pas l'admin) : seulement une pastille d'état, sans panneau (ni sauvegarde, ni déconnexion, ni lien). */
  const coach=()=>Store.profile().role!=="admin";
  const show=st=>{const c=coach();b.classList.toggle("ghost",!c);b.style.border=c?"0":"";b.style.background=c?"none":"";b.style.cursor=c?"default":"";
    if(c){const t=st.state==="ok"&&!st.pending?"Synchronisé":st.state==="error"||st.state==="local"?"Hors ligne"+(st.pending?` · ${st.pending} en attente`:""):"Synchronisation en cours";
      const col=st.state==="ok"&&!st.pending?"var(--good)":st.state==="error"||st.state==="local"?"var(--lane)":"var(--muted)";
      b.innerHTML=`<i style="width:11px;height:11px;border-radius:50%;background:${col};display:inline-block"></i>`;b.title=t;b.setAttribute("aria-label",t);p.hidden=true}
    else{b.innerHTML=syncBadge(st);b.title="Synchronisation";b.removeAttribute("aria-label");if(!p.hidden&&!p.contains(document.activeElement))p.innerHTML=panelHtml(),bindPanel()}};
  b.onclick=()=>{if(!coach())openPanel()};
  Store.onStatus(show);Store.onProfile(()=>show(Store.status()));
  if(!Store.config()&&!/cfg=/.test(location.hash))setTimeout(openPanel,300);
}
window.SYNC={mount:mountSync,hashConfig};
})();
