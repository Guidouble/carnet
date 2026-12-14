/* Carnet d'entraîneur — onglet « Suivi » (v15, relais et séries / lignes en v27).
   Suivre une compétition en direct : mes favoris, mon club ou n'importe quel club engagé.
   Source actuelle : live.swimrankings.net (mêmes fichiers JSON que l'onglet Compétition).
   Les sources sont isolées dans SRC pour en ajouter une autre plus tard (international : Omega / World Aquatics).
   Favoris : collection "follow", document "favs" : { list:{ <id>:{n,club,swrid,yob} } } — id = swrid, sinon nom + année. */
"use strict";
(function(){
const{API,medalPill,agLabel,agCat,SR_STROKE,isDq,h,sl,cs,tf,arr,ls,pool,tmo,heatTxt,isoDay:iso,roundOf,meetBest,isPbSwim,waCourse,paint,unpaint}=CU;
const POLL_MS=30000;
const SR_GENDER={"1":"Messieurs","2":"Dames","3":"Mixte"};
const SNAME={FREE:"NL",BACK:"Dos",BREAST:"Brasse",FLY:"Pap",MEDLEY:"4N"};
const RSTAT={"1":"HC","2":"DSQ","3":"Forfait","4":"Abandon","6":"Forfait","7":"DSQ","12":"Forfait"};
const gap=d=>d==null||Number.isNaN(d)?"":`<span class="dlt" style="color:${d<0?"var(--good)":d>0?"var(--lane)":"var(--muted)"}">${d<0?"−":d>0?"+":"±"}${tf(Math.abs(d))}</span>`;
const pctTxt=(d,base)=>base?`(${d>0?"+":d<0?"−":"±"}${Math.abs(100*d/base).toFixed(1)} %)`:"";
const nmLink=(id,txt)=>id==null||id===""?h(txt):`<span class="svname" data-svath="${h(id)}">${h(txt)}</span>`;
const today=()=>iso(new Date()),shift=n=>iso(new Date(Date.now()+n*864e5));
const dshort=d=>new Date(d+"T12:00:00").toLocaleDateString("fr-CH",{weekday:"short",day:"2-digit",month:"2-digit"});
const tkey=x=>(x.date||"")+" "+(/^\d{1,2}:\d\d/.test(x.time||"")?x.time.padStart(5,"0"):"99:99");
/* Délai maximal d'une requête (CU.tmo) : une requête sans réponse bloquait l'onglet sur « Chargement… » jusqu'au redémarrage de l'appli. */
const errMsg=e=>e&&(e.name==="TimeoutError"||e.name==="AbortError")?"pas de réponse du serveur (délai dépassé)":e&&/fetch|network|load failed/i.test(e.message||"")?"hors ligne":(e&&e.message)||"hors ligne";

/* ---------- source : live.swimrankings.net ---------- */
const SRC={
  async get(p){const r=await fetch(API+p,{cache:"no-cache",signal:tmo(15000)});if(!r.ok)throw new Error("HTTP "+r.status);return r.json()},
  meets(){return this.get("/index.php?Cmd=Meets").then(j=>j.meetgroups||[])},
  file(id,f){return String(id).startsWith("ffn:")?FFN.file(String(id).slice(4),f):this.get(`/meets/${id}/${f}.json`)},
  link(id){return String(id).startsWith("ffn:")?`https://www.liveffn.com/cgi-bin/index.php?competition=${String(id).slice(4)}`:`https://live.swimrankings.net/${id}/`}
};
/* Relais Apps Script du carnet (?a=wa ou ?a=ffn) : World Aquatics et liveffn refusent la lecture depuis un autre site. */
async function gas(a,path,ms){const c=typeof Store!=="undefined"&&Store.config&&Store.config();
  if(!c)throw new Error("connecte d'abord la synchronisation : le relais Apps Script est nécessaire");
  const r=await fetch(c.url+"?a="+a+"&k="+encodeURIComponent(c.k)+"&p="+encodeURIComponent(path),{cache:"no-store",signal:tmo(ms)});const j=await r.json();
  if(j&&j.ping)throw new Error("l'Apps Script n'a pas encore ce relais (à mettre à jour)");
  if(j&&j.ok===false)throw new Error(j.error==="cle"?"clé refusée par l'Apps Script":"relais : "+j.error);return j}

/* ---------- source française : liveffn.com (pages HTML lues par ffn.js, mises au format swimrankings) ---------- */
const FFN=(()=>{const C={};
  const get=async(path,ttl)=>{const o=C[path];if(o&&Date.now()-o.at<ttl)return o.h;const j=await gas("ffn",path,45000);
    for(const[k,v]of Object.entries(C))if(Date.now()-v.at>3600e3)delete C[k];C[path]={at:Date.now(),h:j.h||""};return C[path].h};
  return typeof FFNP!=="undefined"?FFNP.source(get,today):{meets:async()=>[],file:async()=>null}})();

/* ---------- source internationale : World Aquatics (api.worldaquatics.com) ----------
   Ce serveur refuse les lectures venant d'un autre site : on passe par l'Apps Script du carnet (?a=wa&p=…), qui relaie. */
const WA={
  get(path){return gas("wa",path,45000)},
  async list(force){if(!force&&F.waList&&Date.now()-F.waAt<60000)return F.waList;
    const j=await this.get(`/fina/results/live?venueDateFrom=${shift(-3)}T00:00:00Z&venueDateTo=${shift(7)}T23:59:00Z`);
    F.waList=(j.content||[]).filter(c=>(c.disciplines||[]).includes("SW"));F.waAt=Date.now();return F.waList},
  link(id){return`https://www.worldaquatics.com/competitions/${id}/results`}
};
const WA_STROKE=[["Medley","5"],["Freestyle","1"],["Backstroke","2"],["Breaststroke","3"],["Butterfly","4"]];
const WA_GENDER={Women:"2",Men:"1",Mixed:"3"};
const cap=s=>String(s||"").toLowerCase().replace(/(^|[\s'-])\S/g,c=>c.toUpperCase());
const hmLocal=u=>{if(!u)return"";const d=new Date(/Z$/.test(u)?u:u+"Z");return isNaN(d)?"":d.toLocaleTimeString("fr-CH",{hour:"2-digit",minute:"2-digit"})};
/* Fichier d'une épreuve World Aquatics → même forme que les fichiers swimrankings (events, res, ath) pour réutiliser l'affichage. */
/* Construit dans un objet neuf puis remplace d'un coup ; une épreuve au format inattendu est ignorée (signalée en console) au lieu de vider toute la journée. */
function buildWA(st0){
  const st={id:st0.id,disc:st0.disc,events:{},res:{},ath:{},clubs:{},agegroups:{}};const ath={};let n=0;
  for(const[did,j]of Object.entries(st.disc).sort((a,b)=>String(a[1].DisciplineCode).localeCompare(String(b[1].DisciplineCode)))){try{
    const name=j.DisciplineName||"";
    if(/relay/i.test(name)){const rm=name.match(/(\d)\s*x\s*(\d+)\s*m/i);if(rm)buildWArelay(st,did,j,name,+rm[1],+rm[2]);continue}
    const dist=+((name.match(/(\d+)m/)||[])[1]||0),stroke=(WA_STROKE.find(([k])=>name.includes(k))||[])[1];if(!dist||!stroke)continue;
    const ph={};for(const u of j.Heats||[]){const p=ph[u.PhaseCode]||(ph[u.PhaseCode]={units:[],sum:null});if(u.IsSummary)p.sum=u;else p.units.push(u)}
    for(const[code,p]of Object.entries(ph)){if(!p.units.length)continue;p.units.sort((a,b)=>(a.Order||0)-(b.Order||0));
      const u0=p.units[0],eid=did+"_"+code,timed=code==="100"&&p.units.length>1;
      const all=[...p.units,...(p.sum?[p.sum]:[])],off=all.every(u=>u.ResultStatus==="OFFICIAL"),started=all.some(u=>u.ResultStatus!=="START_LIST");
      st.events[eid]={id:eid,number:"",distance:String(dist),stroke,gender:WA_GENDER[j.Gender]||"",round:code==="900"?"2":code==="200"?"5":timed?"1":"8",date:u0.Date,time:hmLocal(u0.UtcDateTime),isrelay:false,dname:name};
      const rank={};if(p.sum)for(const r of p.sum.Results||[])rank[r.PersonId]=r;
      const rows=[];
      for(const u of p.units){const hc=p.units.length>1?String((String(u.Name||"").match(/(\d+)$/)||[])[1]||""):"A";
        for(const r of u.Results||[]){const aid=r.PersonId||r.ResultId;if(!aid)continue;
          ath[aid]=ath[aid]||{id:aid,lastname:cap(r.LastName),firstname:r.FirstName||"",clubid:r.NAT||"",swrid:""};st.clubs[r.NAT]={id:r.NAT,name:r.NAT};
          const f=st.ath[aid]||(st.ath[aid]={results:[],entries:[]});
          const sp={};for(const x of r.Splits||[])if(x.Time&&x.Time!=="-")sp[parseInt(x.Distance,10)]=x.Time;
          const sr=rank[r.PersonId]||r,irm=r.ScoringAbbr||sr.ScoringAbbr||r.IRM||"",heat={code:hc,time:hmLocal(u.UtcDateTime),total:p.units.length>1?p.units.filter(z=>(z.Results||[]).length).length||null:null};
          const q=sr.Qualified==="Q"?"Q":/^R/.test(sr.Qualified||"")?"R":"";
          if(r.Time||irm){const row={eventid:eid,entrytime:r.EntryTime||r.SeedTime||"",record:r.RecordType||sr.RecordType||"",medal:r.MedalTag||sr.MedalTag||"",swimtime:r.Time||"",place:+(sr.Rank||0)||0,agegroupid:1,splits:sp,heatinfo:heat,lane:r.Lane,qualcode:q,reactiontime:r.RT||"",status:irm?(/DSQ/i.test(irm)?"2":/DNF/i.test(irm)?"4":"3"):"",commentdsq:irm&&!/DNS/i.test(irm)?irm:""};
            f.results.push(row);rows.push({athleteid:aid,place:row.place,swimtime:row.swimtime,nametext:cap(r.LastName)+", "+(r.FirstName||""),clubname:r.NAT,clubid:r.NAT,qualcode:q,status:row.status,heatinfo:heat,lane:r.Lane})}
          else{const last=Object.entries(sp).sort((a,b)=>b[0]-a[0])[0],live=last?`${last[0]} m ${last[1]}`:"";const lk=last?-last[0]*1e6+(cs(last[1])||0):1e12+(+r.Lane||0);f.entries.push({eventid:eid,entrytime:r.EntryTime||r.SeedTime||"",heatinfo:heat,lane:r.Lane,live,lk});
            rows.push({athleteid:aid,place:0,swimtime:"",nametext:cap(r.LastName)+", "+(r.FirstName||""),clubname:r.NAT,clubid:r.NAT,qualcode:"",status:"",live,lk,heatinfo:heat,lane:r.Lane})}}}
      /* Épreuve classée au temps sans récapitulatif : rang calculé sur toutes les séries. */
      if(!p.sum&&p.units.length>1){const ok=rows.filter(x=>!x.status&&cs(x.swimtime)!=null).sort((a,b)=>cs(a.swimtime)-cs(b.swimtime));ok.forEach((x,i)=>{x.place=i+1;const fr=st.ath[x.athleteid].results.find(y=>y.eventid===eid);if(fr)fr.place=i+1})}
      st.res[eid]={status:off?5:started?3:0,agegroups:[{id:1,name:"",results:rows}]};n++}
    }catch(e){console.error("Suivi : épreuve World Aquatics ignorée",did,e)}}
  Object.assign(st0,{events:st.events,res:st.res,ath:st.ath,clubs:st.clubs,agegroups:st.agegroups,athletes:Object.values(ath),myClub:"SUI"})}
/* Relais World Aquatics : une ligne par équipe (NAT, TeamName), relayeurs dans SubResults (ordre Order / Leg).
   Format des SubResults non vérifié sur données réelles : nom FirstName / LastName, temps du relayeur lu dans Time, SplitTime ou LegTime ;
   des temps cumulés (croissants, le dernier égal au temps de l'équipe) sont convertis en temps par relayeur ; sinon, passages de l'équipe. */
function buildWArelay(st,did,j,name,count,legN){
  const stroke=(WA_STROKE.find(([k])=>name.includes(k))||[])[1]||"1";
  const ph={};for(const u of j.Heats||[]){const p=ph[u.PhaseCode]||(ph[u.PhaseCode]={units:[],sum:null});if(u.IsSummary)p.sum=u;else p.units.push(u)}
  for(const[code,p]of Object.entries(ph)){if(!p.units.length)continue;p.units.sort((a,b)=>(a.Order||0)-(b.Order||0));
    const u0=p.units[0],eid=did+"_"+code,timed=code==="100"&&p.units.length>1;
    const all=[...p.units,...(p.sum?[p.sum]:[])],off=all.every(u=>u.ResultStatus==="OFFICIAL"),started=all.some(u=>u.ResultStatus!=="START_LIST");
    st.events[eid]={id:eid,number:"",distance:count+"x"+legN,stroke,gender:WA_GENDER[j.Gender]||"",round:code==="900"?"2":code==="200"?"5":timed?"1":"8",date:u0.Date,time:hmLocal(u0.UtcDateTime),isrelay:true,dname:name};
    const rk=r=>String(r.ResultId||r.TeamCode||((r.NAT||"")+"-"+(r.TeamName||"")));
    const rank={};if(p.sum)for(const r of p.sum.Results||[])rank[rk(r)]=r;
    const rows=[];
    for(const u of p.units){const hc=p.units.length>1?String((String(u.Name||"").match(/(\d+)$/)||[])[1]||""):"A",heat={code:hc,time:hmLocal(u.UtcDateTime),total:p.units.length>1?p.units.filter(z=>(z.Results||[]).length).length||null:null};
      for(const r of u.Results||[]){const sr=rank[rk(r)]||r,irm=r.ScoringAbbr||sr.ScoringAbbr||r.IRM||"",q=sr.Qualified==="Q"?"Q":/^R/.test(sr.Qualified||"")?"R":"";
        const sp={};for(const x of r.Splits||[])if(x.Time&&x.Time!=="-")sp[parseInt(x.Distance,10)]=x.Time;
        const subs=(r.SubResults||r.Competitors||[]).filter(x=>x&&typeof x==="object").slice().sort((a,b)=>(+(a.Order??a.Leg??a.RelayOrder??0))-(+(b.Order??b.Leg??b.RelayOrder??0)));
        const tot=cs(r.Time);let lt=subs.map(x=>cs(x.Time||x.SplitTime||x.LegTime||""));
        if(lt.length&&lt.every(t=>t!=null)){const sum=lt.reduce((a,b)=>a+b,0),inc=lt.every((t,i)=>!i||t>lt[i-1]);
          if(tot!=null&&inc&&Math.abs(lt[lt.length-1]-tot)<=2&&Math.abs(sum-tot)>2)lt=lt.map((t,i)=>i?t-lt[i-1]:t);
          else if(tot!=null&&Math.abs(sum-tot)>50)lt=lt.map(()=>null)}
        else lt=lt.map(()=>null);
        const athletes=subs.map((x,i)=>({id:x.PersonId||"",fullname:cap(x.LastName||"")+", "+(x.FirstName||""),swimtime:lt[i]!=null?tf(lt[i]):"",reactiontime:x.RT||""}));
        if(r.NAT)st.clubs[r.NAT]={id:r.NAT,name:r.NAT};
        const done=!!(r.Time||irm),last=Object.entries(sp).sort((a,b)=>b[0]-a[0])[0];
        rows.push({id:rk(r),teamnumber:r.TeamName||"",nametext:r.TeamName||r.NATName||r.NAT||"",clubid:r.NAT||"",clubname:r.NAT||"",place:done?(+(sr.Rank||0)||0):0,swimtime:r.Time||"",splits:sp,heatinfo:heat,lane:r.Lane,
          qualcode:q,medal:r.MedalTag||sr.MedalTag||"",record:r.RecordType||sr.RecordType||"",reactiontime:r.RT||"",status:irm?(/DSQ/i.test(irm)?"2":/DNF/i.test(irm)?"4":"3"):"",commentdsq:irm&&!/DNS/i.test(irm)?irm:"",
          entrytime:r.EntryTime||r.SeedTime||"",live:!done&&last?`${last[0]} m ${last[1]}`:"",athletes})}}
    if(!p.sum&&p.units.length>1){const ok=rows.filter(x=>!x.status&&cs(x.swimtime)!=null).sort((a,b)=>cs(a.swimtime)-cs(b.swimtime));ok.forEach((x,i)=>x.place=i+1)}
    st.res[eid]={status:off?5:started?3:0,agegroups:[{id:1,name:"",results:rows}]}}}
async function refreshWA(st,force){
  const cid=st.id.slice(3),list=await WA.list(force),c=list.find(x=>String(x.id)===cid);if(!c)throw new Error("compétition absente de la liste World Aquatics");
  st.wa=true;st.sched=(c.schedule||[]).filter(s=>s.sportCode==="SW");st.days=[...new Set(st.sched.map(s=>s.date))].sort();
  const all5=st.sched.length&&st.sched.every(s=>s.resultStatus==="OFFICIAL");
  st.main={name:c.officialName,city:(c.location||{}).city||"",course:/25m/.test(c.officialName)?"2":"1",startdate:String(c.venueDateFrom).slice(0,10),enddate:String(c.venueDateTo).slice(0,10),status:all5?5:3,lastupdate:""};
  st.disc=st.disc||{};
  if(!st.days.includes(F.day))F.day=st.days.includes(today())?today():st.days.find(d=>d>=today())||st.days[st.days.length-1];
  /* Fiche nageur ouverte : épreuves de tous les jours (relues ensuite seulement si leur statut change). */
  const ids=[...new Set(st.sched.filter(s=>st.allDays||s.date===F.day).map(s=>s.disciplineId))];
  /* Ne relire une épreuve que si son statut au programme a changé ou si elle est en cours (LIVE) : les listes de départ ne bougent pas. */
  st.sig=st.sig||{};const sig=id=>st.sched.filter(s=>s.disciplineId===id).map(s=>s.name+":"+s.resultStatus).join(",");
  const need=ids.filter(id=>force||!st.disc[id]||st.sig[id]!==sig(id)||/LIVE/.test(sig(id)));
  const got=await pool(need,6,id=>WA.get("/fina/events/"+id));need.forEach((id,i)=>{if(got[i]){st.disc[id]=got[i];st.sig[id]=sig(id)}});
  buildWA(st)}

/* PB international : historique World Aquatics du nageur (/fina/athletes/<id>/results), meilleur temps avant la compétition, même bassin.
   Bassin : waCourse (common.js), d'après le nom de la compétition, sinon d'après les points World Aquatics (barème de la saison : à 0,5 % près pour un bassin, à plus de 1 % pour l'autre). */
function waPbOf(st,a,x){const c=F.wapb[a.id+"|"+st.main.startdate];return c&&c.b[(x.dname||"")+"|"+(String(st.main.course)==="1"?"LCM":"SCM")]||null}
async function waPbLoad(st,list){
  const key=a=>a.id+"|"+st.main.startdate,todo=list.filter(a=>!F.wapb[key(a)]&&!F.wapbPend.has(key(a))).slice(0,60);if(!todo.length)return;
  todo.forEach(a=>F.wapbPend.add(key(a)));
  await pool(todo,4,async a=>{const j=await WA.get(`/fina/athletes/${a.id}/results`);const b={};
    for(const x of j.Results||[]){const n=x.DisciplineName||x.d||"",dt=String(x.Date||x.dt||""),t=cs(x.Time||x.t);if(!t||/relay/i.test(n)||dt>=st.main.startdate)continue;
      const c=waCourse(x,typeof BASE!=="undefined"?BASE:null);if(!c)continue;const k=n+"|"+c;if(b[k]==null||t<b[k])b[k]=t}
    F.wapb[key(a)]={at:Date.now(),b}});
  todo.forEach(a=>F.wapbPend.delete(key(a)));
  const ks=Object.keys(F.wapb).sort((p,q)=>F.wapb[q].at-F.wapb[p].at);for(const k of ks.slice(400))delete F.wapb[k];
  ls.set("sv-wapb",F.wapb);render()}

/* ---------- état ---------- */
const F={merge:ls.get("sv-merge",true),clubName:ls.get("sv-myclub","")||"lausanne-aquatique",col:new Set(ls.get("sv-col",[])),hideHeats:ls.get("sv-hideheats",false),wapb:ls.get("sv-wapb",{}),wapbPend:new Set(),meet:ls.get("sv-meet",null),nation:ls.get("sv-nat","SUI"),mode:ls.get("sv-mode","club"),club:null,day:null,
  open:new Set(),rank:new Set(),frank:new Set(),ath:null,favs:{},groups:null,groupsAt:0,found:ls.get("sv-found",{}),st:{},busy:false,q:"",manage:false};
const db=()=>typeof S!=="undefined"&&S.db;
/* Mes nageurs (CU.myKeys, via myKeys() de carnet.js). */
function roster(){if(typeof S==="undefined"||typeof myKeys!=="function")return{};const o={};for(const k of myKeys())if(S.athletes[k])o[k]=S.athletes[k];return o}
const yobOf=a=>String(a.birthdate||a.birthyear||a.yearofbirth||a.yob||"").slice(0,4);
const nameOf=a=>a.fullname||[a.firstname,a.lastname].filter(Boolean).join(" ")||a.nametext||"";
function favId(a){return a.swrid?String(a.swrid):"n:"+sl(a.lastname)+"-"+sl(a.firstname)+"|"+yobOf(a)}
function isFav(a){if(a.swrid&&F.favs[String(a.swrid)])return true;const n="n:"+sl(a.lastname)+"-"+sl(a.firstname);return Object.keys(F.favs).some(k=>k.split("|")[0]===n)}
function rosterKey(a){const R=roster(),k=sl(a.lastname)+"-"+sl(a.firstname);if(R[k])return k;if(!a.swrid)return null;const e=Object.entries(R).find(([,x])=>String(x.swrid||"")===String(a.swrid));return e?e[0]:null}
function isMine(a){const R=roster(),k=sl(a.lastname)+"-"+sl(a.firstname);if(R[k])return true;return!!a.swrid&&Object.values(R).some(x=>String(x.swrid||"")===String(a.swrid))}

/* ---------- favoris (synchronisés via le Google Sheet) ---------- */
function watchFavs(){if(watchFavs.on||!db())return;watchFavs.on=true;
  db().collection("follow").onSnapshot(s=>{const d=s.docs.find(x=>x.id==="favs");F.favs=(d&&d.data().list)||{};if(S.view==="suivi")render()},()=>{})}
function toggleFav(p){const list={...F.favs};if(list[p.id])delete list[p.id];else list[p.id]={n:p.n,club:p.club||"",swrid:p.swrid||"",yob:p.yob||""};
  F.favs=list;if(db())db().collection("follow").doc("favs").set({list}).catch(()=>{});render()}

/* ---------- compétitions : liste, recherche de celles où l'on suit quelqu'un ---------- */
/* Compétitions swimrankings, plus la France depuis liveffn (si le relais Apps Script répond ; sinon F.ffnErr, affiché quand la France est choisie). */
async function groups(){if(F.groups&&Date.now()-F.groupsAt<600000)return F.groups;
  const[g,f]=await Promise.all([SRC.meets(),FFN.meets().then(m=>(F.ffnErr=null,m),e=>(F.ffnErr=errMsg(e),[]))]);
  const fra=g.find(x=>x.code==="FRA");if(fra)fra.meets=[...(fra.meets||[]),...f];else g.push({code:"FRA",name:"France (liveffn)",meets:f});
  F.groups=g;F.groupsAt=Date.now();return F.groups}
const inWin=x=>x.enddate>=shift(-3)&&x.startdate<=shift(7);
function nations(){const n=new Set(["SUI",F.nation]);if(typeof S!=="undefined")for(const w of S.swims||[])if(w.meet&&w.meet.nation&&(w.meet.date||"")>=shift(-365))n.add(w.meet.nation);return n}
/* Une fois toutes les 6 h : compte, pour chaque compétition proche des pays suivis, mes nageurs et mes favoris inscrits. */
/* Pas de recherche tant que la liste des nageurs n'est pas chargée (démarrage de l'appli directement dans Suivi) :
   sinon un résultat vide était gardé 6 h. Une recherche faite avec une autre liste de nageurs est refaite. */
const rosterN=()=>Object.keys(roster()).length;
async function scan(force){
  const nR=rosterN();if(!nR&&!Object.keys(F.favs).length)return;
  if(!force&&Date.now()-(F.found._at||0)<6*3600e3&&F.found._r===nR)return;
  /* shortcut: compétitions liveffn non parcourues (une centaine par semaine, chacune lue par le relais Apps Script, qui saturait) ; à revoir si l'on veut repérer ses nageurs en France. */
  const gs=await groups(),nat=nations(),cand=gs.filter(g=>nat.has(g.code)).flatMap(g=>(g.meets||[]).map(m=>({...m,nat:g.code}))).filter(m=>inWin(m)&&!String(m.id).startsWith("ffn:"));
  const out={_at:Date.now(),_r:nR};
  await pool(cand,4,async m=>{const ath=arr(await SRC.file(m.id,"athletes"));let mine=0,fav=0;for(const a of ath){if(isMine(a))mine++;if(isFav(a))fav++}
    if(mine||fav)out[m.id]={mine,fav}});
  F.found=out;ls.set("sv-found",out)}

/* ---------- données d'une compétition ---------- */
function stOf(id){return F.st[id]||(F.st[id]={id,ath:{},res:{},files:{},stamp:null,lastOk:0})}
async function loadMeet(id){const st=stOf(id);if(st.main)return st;
  const [main,events,agegroups,athletes,clubs]=await Promise.all(["main","events","agegroups","athletes","clubs"].map(f=>SRC.file(id,f).catch(()=>null)));
  if(!main)throw new Error("compétition introuvable");
  Object.assign(st,{main,events:events||{},agegroups:agegroups||{},athletes:arr(athletes),clubs:{}});
  for(const c of arr(clubs))st.clubs[String(c.id)]=c;
  myClubOf(st);return st}
/* Club des nageurs du carnet, recalculé quand la liste des nageurs change (elle peut arriver après les données de la compétition). */
function rosterClub(st){const n=rosterN();if(st._mcN===n)return st.rClub;
  const cnt={};for(const a of st.athletes||[])if(isMine(a))cnt[a.clubid]=(cnt[a.clubid]||0)+1;
  st.rClub=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0]?.[0]||null;st._mcN=n;return st.rClub}
/* Club suivi : celui où sont inscrits les nageurs du carnet. Sans nageur du carnet inscrit (p. ex. Kids-Ligue) : le club du même nom
   que dans la compétition jumelle du jour, sinon le dernier club reconnu sur cet appareil (par défaut Lausanne Aquatique). */
function myClubOf(st){if(st.wa)return st.myClub;let mc=rosterClub(st);
  const byName=nm=>{const c=nm&&Object.values(st.clubs||{}).find(c=>sl(c.name||c.shortname||"")===nm);return c?String(c.id):null};
  if(mc){const nm=sl(clubName(st,mc));if(nm&&F.clubName!==nm){F.clubName=nm;ls.set("sv-myclub",nm)}}
  else{const ids=F.meet?[String(F.meet),...twins(F.meet)]:[];
    if(ids.includes(String(st.id)))for(const id of ids){const o=F.st[id];if(!o||o===st||!o.main)continue;const oc=rosterClub(o);if(oc&&(mc=byName(sl(clubName(o,oc)))))break}
    /* Aucun nageur du carnet inscrit : dernier club reconnu sur cet appareil, Lausanne Aquatique par défaut. */
    if(!mc)mc=byName(F.clubName)}
  st.myClub=mc;return mc}
/* Compétitions jumelles : swimrankings crée parfois deux compétitions le même jour au même endroit (p. ex. Futura et Kids-Ligue à Cossonay).
   En « Mon club » et « Favoris », elles sont affichées ensemble (réglage « Avec … », gardé sur l'appareil). */
function twins(id){if(!id||String(id).startsWith("wa:")||!F.groups)return[];const c=twins.c||(twins.c={});if(c.g!==F.groups){twins.c={g:F.groups};return twins(id)}if(c[id])return c[id];return c[id]=twins0(id)}
function twins0(id){
  const all=F.groups.flatMap(g=>(g.meets||[]).map(m=>({...m,nat:g.code}))),m=all.find(x=>String(x.id)===String(id));if(!m)return[];
  const k=x=>[String(x.city||"").trim().toLowerCase(),x.startdate,x.enddate,x.nat].join("|");
  return all.filter(x=>String(x.id)!==String(id)&&k(x)===k(m)).map(x=>String(x.id))}
const twinMode=()=>F.mode==="club"||F.mode==="fav";
function groupIds(){if(!F.meet)return[];return F.merge&&twinMode()?[String(F.meet),...twins(F.meet)]:[String(F.meet)]}
const groupSts=()=>groupIds().map(id=>F.st[id]).filter(t=>t&&t.main);
const clubName=(st,id)=>{const c=st.clubs[String(id)];return c?(c.name||c.shortname||c.code||""):""};
/* Clubs (swimrankings) ou pays (international) choisis dans « Clubs / Pays » : plusieurs à la fois. */
const clubsOf=st=>ls.get("sv-clubs-"+(st.wa?"wa":st.id),[]);
const setClubs=(st,a)=>ls.set("sv-clubs-"+(st.wa?"wa":st.id),a);
function selected(st){
  if(F.mode==="fav")return st.athletes.filter(isFav);
  if(F.mode==="all")return st.wa?st.athletes:[];
  if(F.mode==="club"){const mc=myClubOf(st);return mc?st.athletes.filter(a=>String(a.clubid)===String(mc)):[]}
  const set=new Set(clubsOf(st).map(String));return st.athletes.filter(a=>set.has(String(a.clubid)))}
const liveNow=st=>st&&st.main&&+st.main.status!==5&&today()>=st.main.startdate&&today()<=(st.main.enddate||st.main.startdate);
async function refresh(force){
  const id=F.meet;if(!id||(F.busy&&Date.now()-F.busyAt<90000))return;F.busy=true;F.busyAt=Date.now();const st=stOf(id);
  if(id.startsWith("wa:")){try{await refreshWA(st,force);st.lastOk=Date.now();st.err=null;F.busy=false;render();if(F.mode!=="all")waPbLoad(st,selected(st)).catch(()=>{});return}
    catch(e){st.err=errMsg(e);F.busy=false;render();return}}
  /* La compétition choisie d'abord : son club sert à reconnaître celui de la jumelle. */
  for(const mid of groupIds()){if(F.meet!==id)break;await refreshOne(mid,force)}
  F.busy=false;render()}
async function refreshOne(id,force){const st=stOf(id);
  try{await loadMeet(id);
    /* Nageurs suivis au moment de la lecture : si la liste change (nageurs du carnet ou favoris chargés après coup), l'affichage relance une lecture. */
    const list=F.mode==="all"?[]:selected(st);st.usedSel=list.map(a=>a.id).join(",");
    const lh=await SRC.file(id,"lastHeat").catch(()=>null);st.main=await SRC.file(id,"main").catch(()=>st.main);
    const stamp=[st.main.lastupdate,lh&&lh.lastupdate,F.mode,st.usedSel,F.mode==="all"?F.day:""].join("|");
    if(force||stamp!==st.stamp){
      const fs=await pool(list,6,a=>SRC.file(id,"athletes/"+a.id));list.forEach((a,i)=>{if(fs[i])st.ath[a.id]=fs[i]});
      const ev=new Set();for(const a of list){const f=st.ath[a.id];if(f)for(const r of f.results||[])ev.add(String(r.eventid))}
      for(const e of F.rank)if(e.startsWith(id+"|"))ev.add(e.split("|")[1]);
      if(F.mode==="all"){const d=F.day||dayOf(st);for(const[e,x]of Object.entries(st.events||{}))if(x&&typeof x==="object"&&x.date===d&&isSwim(x))ev.add(String(e))}
      /* Relais : ceux du jour choisi, ceux cités dans les fichiers des nageurs suivis et, pour « Mon club » / « Clubs », dans le fichier du club. */
      if(F.mode==="club"||F.mode==="other"){const cids=(F.mode==="club"?[myClubOf(st)]:clubsOf(st)).filter(Boolean).map(String).slice(0,6);st.clubF=st.clubF||{};
        const cf=await pool(cids,4,c=>SRC.file(id,"clubs/"+c));cids.forEach((c,i)=>{if(cf[i])st.clubF[c]=cf[i]})}
      relayIds(st,list).forEach(e=>ev.add(e));
      const td=today(),need=[...ev].filter(e=>force||!st.res[e]||+st.res[e].status!==5||(st.events[e]&&st.events[e].date===td));
      const rr=await pool(need,6,e=>SRC.file(id,"results/"+e));need.forEach((e,i)=>{if(rr[i])st.res[e]=rr[i]});
      /* Fiche de nageur non reçue (réseau faible) : le tampon n'est pas validé, la lecture est refaite (voir la boucle en bas). */
      const miss=list.filter(a=>!st.ath[a.id]).length;st.miss=miss;st.missTry=miss?(st.missTry||0)+1:0;st.stamp=miss?null:stamp}
    await loadHeats(st,heatIds(st,list));
    if(F.ath&&F.ath.meet===id)await athLoad(st,F.ath.id,true,true);
    st.lastOk=Date.now();st.err=null}
  catch(e){st.err=errMsg(e)}}

/* ---------- calculs d'une course ---------- */
function groupOf(st,eid,agid){const R=st.res[String(eid)];if(!R)return null;const gs=R.agegroups||[];return gs.find(g=>String(g.id)===String(agid))||(gs.length===1?gs[0]:null)}
function okRows(g){return(g&&g.results||[]).filter(x=>+x.place>0&&cs(x.swimtime)!=null).sort((a,b)=>a.place-b.place)}
function splitsOf(r,d){const t=cs(r.swimtime),a=Object.entries(r.splits||{}).map(([k,v])=>[parseInt(k,10),cs(v)]).filter(x=>x[0]>0&&x[1]!=null).sort((x,y)=>x[0]-y[0]);
  if(t!=null&&d&&(!a.length||a[a.length-1][0]<d))a.push([d,t]);return a}

/* ---------- séries et lignes d'eau ----------
   Comme l'onglet Compétition : heats/<épreuve>.json donne chaque série (heure, ligne de chaque nageur ou équipe).
   Série de réserve (R) ignorée ; les finales s'appellent A, B, C. Ce que porte la ligne elle-même (heatinfo, lane) passe en premier. */
const teamKey=r=>String(r.clubid??"")+"|"+String(r.teamnumber??r.id??r.nametext??"");
function hmap(st,eid){const H=(st.heats||{})[String(eid)];if(!H||!Array.isArray(H.heats))return null;if(H._m)return H._m;
  const hc=x=>(x.heatinfo&&x.heatinfo.code)??x.code??"";
  const hs=H.heats.filter(x=>x&&(x.entries||[]).length&&String((x.heatinfo&&x.heatinfo.key)||"")!=="R"&&String(hc(x))!=="R");
  const m={total:Math.max(hs.length,...hs.map(x=>+hc(x)||0))||null,byA:{},byT:{},list:[]};
  for(const ht of hs){const code=hc(ht),time=(ht.heatinfo&&ht.heatinfo.time)||ht.time||"";m.list.push({code,time,entries:ht.entries});
    for(const e of ht.entries||[]){const o={code,lane:e.lane,time};if(e.athleteid!=null)m.byA[String(e.athleteid)]=o;if(e.teamnumber!=null||e.athletes)m.byT[teamKey(e)]=o}}
  return H._m=m}
function heatOf(st,eid,src,aid,tk){const hi=(src&&src.heatinfo)||{},m=hmap(st,eid),o=(m&&((aid!=null&&m.byA[String(aid)])||(tk&&m.byT[tk])))||{};
  const code=hi.code!=null&&hi.code!==""?hi.code:o.code;
  return{code,total:m?m.total:hi.total||null,lane:(src&&src.lane)||o.lane||"",time:hi.time||o.time||""}}
const whereTxt=o=>[heatTxt(o.code,o.total),o.lane?"ligne "+o.lane:""].filter(Boolean).join(" · ");
/* Nageur de Lausanne Aquatique (club des nageurs du carnet) ou du carnet : mis en rouge léger dans les listes. */
function isLA(st,a){if(isMine(a))return true;if(st.wa)return false;const mc=myClubOf(st);return!!mc&&String(a.clubid)===String(mc)}
/* Lecture des listes de départ : manquante (réessayée après 2 min), ou relue toutes les 5 min le jour même tant que l'épreuve n'est pas officielle. */
async function loadHeats(st,eids){st.heats=st.heats||{};st.heatsAt=st.heatsAt||{};const now=Date.now(),td=today();
  const need=[...new Set(eids)].filter(e=>{const x=st.events[e];if(!x||typeof x!=="object")return false;const at=st.heatsAt[e]||0,R=st.res[e];
    if(!st.heats[e])return now-at>120000;if(R&&+R.status===5)return false;return now-at>(x.date===td?300000:1800000)});
  need.forEach(e=>st.heatsAt[e]=now);
  const got=await pool(need,6,e=>SRC.file(st.id,"heats/"+e));need.forEach((e,i)=>{if(got[i])st.heats[e]=got[i]})}
function relayIds(st,list){const out=new Set(),d=F.day||today(),isR=e=>{const x=st.events[e];return!!x&&typeof x==="object"&&!!x.isrelay};
  for(const[e,x]of Object.entries(st.events||{}))if(x&&typeof x==="object"&&x.isrelay&&x.date===d)out.add(String(e));
  const add=rs=>{for(const r of rs||[])if(r&&isR(String(r.eventid)))out.add(String(r.eventid))};
  for(const a of list||[]){const f=st.ath[a.id];if(f){add(f.results);add(f.entries)}}
  for(const f of Object.values(st.clubF||{})){add(f.results);add(f.entries)}
  return out}
function heatIds(st,list){const out=new Set(),td=today(),d=F.day||dayOf(st),ev=e=>st.events[e];
  const full=s=>s&&s.heatinfo&&s.heatinfo.code!=null&&s.heatinfo.code!==""&&s.lane;
  const want=(e,s)=>{const x=ev(e);if(x&&typeof x==="object"&&!full(s)&&(x.date===d||x.date>=td))out.add(e)};
  for(const a of list||[]){const f=st.ath[a.id];if(f){for(const r of f.results||[])want(String(r.eventid),r);for(const en of f.entries||[])want(String(en.eventid),en)}}
  for(const e of relayIds(st,list))want(e,null);
  if(F.mode==="all")for(const[e,x]of Object.entries(st.events||{}))if(x&&typeof x==="object"&&x.date===d&&isSwim(x))out.add(String(e));
  for(const k of F.rank)if(k.startsWith(st.id+"|"))out.add(k.split("|")[1]);
  return[...out]}
/* Changement de jour (swimrankings) : relais et listes de départ du nouveau jour, sans relire les fichiers des nageurs. */
async function dayLoad(st){if(!st||st.wa||!st.main)return;const list=F.mode==="all"?[]:selected(st);
  const ids=[...relayIds(st,list)].filter(e=>!st.res[e]);
  const rr=await pool(ids,6,e=>SRC.file(st.id,"results/"+e));ids.forEach((e,i)=>{if(rr[i])st.res[e]=rr[i]});
  await loadHeats(st,heatIds(st,list));render()}
function itemsFor(st,a){const out=[],f=st.ath[a.id];if(!f)return out;const done=new Set();
  for(const r of f.results||[]){const x=st.events[r.eventid];if(!x||x.isrelay)continue;done.add(String(r.eventid));out.push({a,x,eid:String(r.eventid),r})}
  for(const en of f.entries||[]){const x=st.events[en.eventid];if(!x||x.isrelay||done.has(String(en.eventid)))continue;out.push({a,x,eid:String(en.eventid),en})}
  return out}
function itemsOf(st){return selected(st).flatMap(a=>itemsFor(st,a))}

/* ---------- rendu ---------- */
/* « Séries » : masquer les séries (tours 2 et 99) pour ne garder que demi-finales, finales et épreuves classées au temps. Réglage gardé sur l'appareil. */
/* « Tous » : le bouton Classement replie / déplie l'épreuve. Épreuves repliées gardées sur l'appareil. */
const colKey=(st,eid)=>st.id+"|"+eid,isCol=(st,eid)=>F.col.has(colKey(st,eid));
const colBtn=(st,eid)=>`<button class="cbtn" data-svcol="${h(colKey(st,eid))}" aria-pressed="${!isCol(st,eid)}">Classement ${isCol(st,eid)?"▸":"▾"}</button>`;
const showEv=x=>!F.hideHeats||roundOf(x)!=="séries";
const heatBtn=()=>`<button class="cbtn" data-svact="heats" aria-pressed="${!F.hideHeats}">${F.hideHeats?"Séries masquées":"Séries"}</button>`;
function favBtn(st,a){const on=isFav(a),p={id:favId(a),n:nameOf(a),club:clubName(st,a.clubid),swrid:a.swrid||"",yob:yobOf(a)};
  return`<button class="svstar${on?" on":""}" data-svfav="${h(JSON.stringify(p))}" aria-label="${on?"Retirer des favoris":"Ajouter aux favoris"}">${on?"★":"☆"}</button>`}
/* À côté du nom, comme dans Compétition : catégorie de l'épreuve (swimrankings), sinon année de naissance. */
function catOf(st,a,x,src){const f=st.ath[a.id];return(!st.wa&&agCat(st.agegroups,src,x.agegroups,f&&f.age!=null?f.age:a.age))||yobOf(a)}
function rowHtml(st,it,opt){
  const fi=!!(opt&&opt.fiche),{a,x,r,en}=it,k=st.id+"|"+it.eid+"|"+a.id,open=F.open.has(k),d=parseInt(x.distance,10);
  const club=clubName(st,a.clubid),src=r||en||{},hw=heatOf(st,it.eid,src,a.id),where=whereTxt(hw);
  /* En « Mon club » toutes les lignes sont du club : pas de couleur. Ailleurs, Lausanne Aquatique ressort en rouge léger. */
  const la=!fi&&isLA(st,a)&&!(F.mode==="club"&&!st.wa);
  /* Repères : temps d'inscription, meilleur temps avant la compétition (carnet pour mes nageurs, sinon swimrankings). */
  const ent=cs(src.entrytime),stroke=SR_STROKE[String(x.stroke)],mk=rosterKey(a);let pb=src.pbest?cs(src.pbest.swimtime):null;
  if(mk&&typeof mppOf==="function"){const m=mppOf(mk,d,stroke,String(st.main.course)==="1"?"LCM":"SCM",st.main.startdate);if(m&&(pb==null||m.t<pb))pb=m.t}
  if(st.wa){const w=waPbOf(st,a,x);if(w!=null&&(pb==null||w<pb))pb=w}
  /* PB au moment de la course : compte aussi les tours déjà nagés dans cette compétition (meetBest, common.js). */
  const mb=meetBest(st,a,x,it.eid);if(mb!=null&&(pb==null||mb<pb))pb=mb;
  const refs=[ent!=null?"Insc. "+tf(ent):"",pb!=null?"PB "+tf(pb):""].filter(Boolean).join(" · ");
  let right="",badges="",det="";
  if(r&&(r.swimtime||r.status)){
    const t=cs(r.swimtime),g=groupOf(st,it.eid,r.agegroupid),ok=okRows(g),place=+r.place,w=ok[0]?cs(ok[0].swimtime):null,s2=ok[1]?cs(ok[1].swimtime):null;
    const dq=isDq(r.status)||!(place>0);
    const toW=dq||t==null?null:place===1?(s2!=null?t-s2:null):(w!=null?t-w:null);
    right=dq?`<span class="pill dq">${h(RSTAT[r.status]||"NC")}</span>${t!=null?`<small>${tf(t)}</small>`:""}`
      :`<b class="svt">${tf(t)}</b><small>${place===1?"1er":place+"e"}${ok.length?" / "+ok.length:""} ${toW!=null?gap(toW):""}</small>${pb!=null?`<small>vs PB ${gap(t-pb)}${fi?" "+pctTxt(t-pb,pb):""}</small>`:ent!=null?`<small>vs insc. ${gap(t-ent)}${fi?" "+pctTxt(t-ent,ent):""}</small>`:""}`;
    badges+=medalPill(r.medal);
    if(r.record)badges+=`<span class="pill" style="background:#fdf0c2;color:#8a5a00">${h(r.record)}</span>`;
    const q=/^[A-HRQ]$/.test(r.qualcode||"")?r.qualcode:"";
    if(q)badges+=`<span class="pill" style="background:var(--accent-soft);color:var(--accent)">${q==="R"?"Réserve":q==="Q"?"Qualif.":"Finale "+q}</span>`;
    if(isPbSwim(t,pb,dq,r.flag&&r.flag.text==="PB"))badges+=`<span class="pill" style="background:var(--accent);color:#fff">PB</span>`;
    if(g&&st.res[it.eid]&&+st.res[it.eid].status<5)badges+=`<span class="pill dq" style="color:var(--muted)">provisoire</span>`;
    if(open){
      const sp=splitsOf(r,d),lead=place===1?ok[1]:ok[0],lf=lead&&st.ath[lead.athleteid],lr=lf&&(lf.results||[]).find(y=>String(y.eventid)===it.eid),L={};
      if(lead&&!lf&&!st.wa&&!st.files[lead.athleteid]){st.files[lead.athleteid]=1;SRC.file(st.id,"athletes/"+lead.athleteid).then(j=>{st.ath[lead.athleteid]=j;render()}).catch(()=>{})}
      if(lr)for(const[dd,tt]of splitsOf(lr,d))L[dd]=tt;
      let pt=0;const rows=sp.map(([dd,tt])=>{const lap=tt-pt;pt=tt;return`<tr><td class="muted">${dd}</td><td class="r">${tf(tt)}</td><td class="r">${tf(lap)}</td><td class="r">${L[dd]!=null?gap(tt-L[dd]):""}</td></tr>`}).join("");
      const half=sp.find(z=>z[0]===d/2);
      det=`<div class="svdet">${sp.length>1?`<table class="splits"><thead><tr><th>m</th><th class="r">Passage</th><th class="r">Partiel</th><th class="r">vs ${place===1?"2e":"1er"}</th></tr></thead><tbody>${rows}</tbody></table>`:'<span class="muted">Pas de temps de passage publiés.</span>'}
        ${half&&t!=null&&d>=100?`<div class="lg2">1re moitié ${tf(half[1])} · 2e ${tf(t-half[1])} · différentiel ${gap(t-2*half[1])}</div>`:""}
        <div class="lg2 muted">${[ent!=null&&t!=null?"vs inscription "+gap(t-ent):"",pb!=null&&t!=null?"vs PB "+gap(t-pb):"",r.reactiontime?"réaction "+h(String(r.reactiontime).replace(",",".").replace(/^\+/,"")):"",lead?(place===1?"2e : ":"1er : ")+h(lead.nametext||"")+" "+h(lead.swimtime||""):""].filter(Boolean).join(" · ")}</div>
        ${r.commentdsq?`<div class="lg2" style="color:var(--lane)">${h(r.commentdsq)}</div>`:""}</div>`}
  }else right=en&&en.live?`<span style="color:var(--good);font-weight:600">en course</span><small>${h(en.live)}</small>`:`<span class="muted">à venir</span>`;
  if(fi){const fk=st.id+"|"+it.eid,fr=F.frank.has(fk),pl=r&&+r.place>0?r.place+".":"";
    const sub2=[x.number?"Épr. "+h(x.number):"",opt.multi?h(dshort(x.date)):"",where?`<b class="svhl">${h(where)}</b>`:"",h(hw.time||x.time||"")].filter(Boolean).join(" · ");
    return`<div class="svrow${open?" open":""}" data-svopen="${h(k)}"><span class="svpl">${h(pl)}</span><div class="svwho"><b>${d} ${h(SNAME[stroke]||"")}</b>${badges}<small>${sub2}</small>${!(r&&(r.swimtime||r.status))&&refs?`<small>${h(refs)}</small>`:""}</div><div class="svres">${right}</div></div>${det}
      ${open?`<div class="svdet"><button class="cbtn" data-svfr="${h(fk)}" aria-pressed="${fr}">Classement de l'épreuve ${fr?"▾":"▸"}</button></div>${fr?rankHtml(st,it.eid):""}`:""}`}
  const sub=[F.mode!=="club"&&club?h(club):"",where?`<b class="svhl">${h(where)}</b>`:"",hw.time?h(hw.time):""].filter(Boolean).join(" · ");
  return`<div class="svrow${open?" open":""}${la?" la":""}" data-svopen="${h(k)}">${favBtn(st,a)}<div class="svwho"><b class="svname" data-svath="${h(a.id)}">${h(nameOf(a))}</b> <span class="muted cat">${h(catOf(st,a,x,src))}</span>${badges}<small>${sub}</small>${refs?`<small>${h(refs)}</small>`:""}</div><div class="svres">${right}</div></div>${det}`}
function rankHtml(st,eid){
  const R=st.res[eid],x0=st.events[eid]||{};
  if(x0.isrelay)return relayRankHtml(st,eid);
  /* Pas encore de résultat : liste de départ par série (fichier heats/). */
  const hasRows=R&&(R.agegroups||[]).some(g=>(g.results||[]).length);
  if(!hasRows||!(R.agegroups||[]).some(g=>(g.results||[]).some(x=>x.swimtime||x.status||x.live))){const s=startHtml(st,eid);if(s)return s}
  if(!R)return`<div class="svdet muted">Chargement du classement…</div>`;
  if(!hasRows)return`<div class="svdet muted">Pas encore de résultats.</div>`;
  /* Une seule liste, catégorie par catégorie (ordre swimrankings) avec une bannière qui nomme chaque catégorie ; place et médaille dans la catégorie.
     shortcut: un nageur classé dans deux catégories (open + âge) n'apparaît qu'une fois, avec sa catégorie d'âge. */
  const seen=new Map();
  (R.agegroups||[]).forEach((g,gi)=>{const ag=agLabel(g.name?g:st.agegroups[g.id]);
    for(const x of g.results||[]){const k=String(x.athleteid??x.id),o=seen.get(k);if(!o||(!o.ag&&ag))seen.set(k,{x,ag,gi})}});
  const ok=o=>+o.x.place>0&&!isDq(o.x.status)&&cs(o.x.swimtime)!=null;
  const rows=[...seen.values()].sort((p,q)=>p.gi-q.gi||(ok(q)-ok(p))||(+p.x.place>0?+p.x.place:999)-(+q.x.place>0?+q.x.place:999)||(p.x.lk??0)-(q.x.lk??0));
  const win={};for(const o of rows)if(ok(o)&&win[o.gi]==null)win[o.gi]=cs(o.x.swimtime);
  return`<div class="svdet"><table class="splits svrk"><colgroup><col class="c-pl"><col class="c-st"><col><col class="c-t"><col class="c-g"></colgroup><tbody>${rows.map((o,i)=>{const x=o.x,bar=o.ag&&(i===0||rows[i-1].gi!==o.gi)?`<tr class="catrow"><td colspan="5"><div class="catbar">${h(o.ag)}</div></td></tr>`:"",t=cs(x.swimtime),a=st.athletes.find(y=>String(y.id)===String(x.athleteid))||{id:x.athleteid,lastname:x.nametext||"",firstname:"",clubid:x.clubid};
      const wh=whereTxt(heatOf(st,eid,x,x.athleteid)),pill=medalPill(x.medal);
      return`${bar}<tr${isLA(st,a)?' class="la"':""}><td>${ok(o)?h(x.place):"—"}</td><td>${favBtn(st,a)}</td><td style="white-space:normal">${nmLink(x.athleteid,x.nametext||nameOf(a))}${pill?" "+pill:""}<div class="muted" style="font-size:12px">${[h(x.clubname||x.clubcode||clubName(st,x.clubid)),wh?h(wh):""].filter(Boolean).join(" · ")}${/^[A-HRQ]$/.test(x.qualcode||"")?" · <b>"+(x.qualcode==="R"?"Réserve":x.qualcode==="Q"?"Qualif.":"Finale "+x.qualcode)+"</b>":""}</div></td><td class="r">${t!=null&&!isDq(x.status)?tf(t):x.live?`<span style="color:var(--good)">${h(x.live)}</span>`:h(RSTAT[x.status]||"—")}</td><td class="r">${ok(o)&&win[o.gi]!=null&&t>win[o.gi]?gap(t-win[o.gi]):""}</td></tr>`}).join("")}</tbody></table></div>`}
/* Liste de départ d'une épreuve individuelle : une table par série, triée par ligne. */
function startHtml(st,eid){const m=hmap(st,eid);if(!m||!m.list.length)return"";
  return m.list.map(ht=>`<div class="svdet"><div class="sesslbl">${h(heatTxt(ht.code,m.total))}${ht.time?" · "+h(ht.time):""}</div><table class="splits svrk"><colgroup><col class="c-pl"><col class="c-st"><col><col class="c-t"></colgroup><thead><tr><th>Ligne</th><th></th><th>Nageur</th><th class="r">Insc.</th></tr></thead><tbody>${(ht.entries||[]).slice().sort((a,b)=>(+a.lane||99)-(+b.lane||99)).map(e=>{
    const a=st.athletes.find(y=>String(y.id)===String(e.athleteid))||{id:e.athleteid,lastname:e.nametext||"",firstname:"",clubid:e.clubid};
    return`<tr${isLA(st,a)?' class="la"':""}><td><b>${h(e.lane??"")}</b></td><td>${favBtn(st,a)}</td><td style="white-space:normal">${nmLink(e.athleteid,nameOf(a)||e.nametext||"")}<div class="muted" style="font-size:12px">${h(e.clubname||clubName(st,a.clubid||e.clubid))}</div></td><td class="r">${h(e.entrytime&&e.entrytime!=="NT"?e.entrytime:"NT")}</td></tr>`}).join("")}</tbody></table></div>`).join("")}

/* ---------- relais ----------
   swimrankings : ligne d'équipe avec athletes:[{fullname « Nom, Prénom », id, swrid, swimtime}] dans l'ordre des relayeurs (résultats),
   sinon liste de départ (heats/) et composition cherchée dans le fichier du club. Temps d'un relayeur : son swimtime, sinon les passages de l'équipe.
   World Aquatics : SubResults de chaque équipe (voir buildWA). */
function legName(a){const n=a.fullname||a.nametext||[a.firstname,a.lastname].filter(Boolean).join(" ");return/,/.test(n)?n.split(/,\s*/).reverse().join(" "):n}
function legAth(a){const n=a.fullname||a.nametext||"",p=/,/.test(n)?n.split(/,\s*/):null,w=n.trim().split(/\s+/);
  return{id:a.id??a.athleteid,swrid:a.swrid||"",lastname:a.lastname||(p?p[0]:w.slice(-1)[0]||""),firstname:a.firstname||(p?p[1]||"":w.slice(0,-1).join(" ")),clubid:a.clubid}}
function legsOf(r){const v=r&&Array.isArray(r.athletes)?r.athletes:[];
  return v.filter(a=>a&&typeof a==="object").map((a,i)=>({pos:+(a.position??a.leg??a.order??a.relayposition??(i+1))||i+1,ath:legAth(a),name:legName(a),t:cs(a.swimtime),rt:a.reactiontime||""})).sort((p,q)=>p.pos-q.pos)}
const relDims=x=>({legN:parseInt(String(x.distance).replace(/^.*x\s*/i,""),10)||0,count:parseInt(x.distance,10)||4,stroke:SR_STROKE[String(x.stroke)]||"FREE"});
function clubRelay(st,eid,r){const f=(st.clubF||{})[String(r.clubid)];if(!f)return null;
  const pool=[...(f.results||[]),...(f.entries||[])].filter(y=>String(y.eventid)===String(eid)&&Array.isArray(y.athletes)&&y.athletes.length);
  return pool.find(y=>(y.teamnumber!=null&&String(y.teamnumber)===String(r.teamnumber))||(y.id!=null&&String(y.id)===String(r.id)))||(pool.length===1?pool[0]:null)}
/* Toutes les équipes d'un relais : résultats s'il y en a, sinon liste de départ. */
function relayRowsOf(st,eid){const R=st.res[eid];let out=[];
  if(R)for(const g of R.agegroups||[])for(const r of g.results||[])out.push({r,g,res:!!(r.swimtime||r.status||+r.place>0)});
  const m=hmap(st,eid);
  if(!out.some(o=>o.res)&&m){out=[];for(const ht of m.list)for(const e of ht.entries||[])out.push({r:{...e,heatinfo:{code:ht.code,time:ht.time}},res:false})}
  for(const o of out){o.legs=legsOf(o.r);if(!o.legs.length){const ex=clubRelay(st,eid,o.r);if(ex)o.legs=legsOf(ex)}}
  return out}
function relaySel(st,o){
  if(F.mode==="all")return true;
  if(F.mode==="fav")return o.legs.some(l=>isFav(l.ath));
  if(F.mode==="club"){const mc=myClubOf(st);return(!!mc&&String(o.r.clubid)===String(mc))||o.legs.some(l=>isMine(l.ath))}
  return clubsOf(st).map(String).includes(String(o.r.clubid))}
function relayItems(st){return Object.entries(st.events||{}).filter(([,x])=>x&&typeof x==="object"&&x.isrelay&&x.date)
  .map(([eid,x])=>({eid,x,rows:relayRowsOf(st,eid).filter(o=>relaySel(st,o))})).filter(o=>o.rows.length)}
function relayHtml(st,eid,x,o,opt){const hl=opt&&opt.hl!=null?String(opt.hl):null;
  const r=o.r,{legN,count,stroke}=relDims(x),tk=teamKey(r),k=st.id+"|"+eid+"|R|"+tk,open=F.open.has(k);
  const cn=clubName(st,r.clubid)||r.clubname||r.clubcode||"";
  const team=r.nametext&&!/^\d+$/.test(String(r.nametext))?r.nametext:[cn,r.teamnumber!=null&&r.teamnumber!==""?r.teamnumber:""].filter(Boolean).join(" ");
  const hw=heatOf(st,eid,r,null,tk),where=whereTxt(hw);
  const mc=myClubOf(st),la=(!st.wa&&!!mc&&String(r.clubid)===String(mc))||o.legs.some(l=>isMine(l.ath));
  let right="",badges="";
  if(o.res){const t=cs(r.swimtime),place=+r.place,ok=o.g?okRows(o.g):[],w=ok[0]?cs(ok[0].swimtime):null,s2=ok[1]?cs(ok[1].swimtime):null,dq=isDq(r.status)||!(place>0);
    const toW=dq||t==null?null:place===1?(s2!=null?t-s2:null):(w!=null?t-w:null);
    right=dq?`<span class="pill dq">${h(RSTAT[r.status]||"NC")}</span>${t!=null?`<small>${tf(t)}</small>`:""}`:`<b class="svt">${tf(t)}</b><small>${place===1?"1er":place+"e"}${ok.length?" / "+ok.length:""} ${toW!=null?gap(toW):""}</small>`;
    badges+=medalPill(r.medal);
    if(r.record)badges+=`<span class="pill" style="background:#fdf0c2;color:#8a5a00">${h(r.record)}</span>`;
    const q=/^[A-HRQ]$/.test(r.qualcode||"")?r.qualcode:"";if(q)badges+=`<span class="pill" style="background:var(--accent-soft);color:var(--accent)">${q==="R"?"Réserve":q==="Q"?"Qualif.":"Finale "+q}</span>`}
  else right=r.live?`<span style="color:var(--good);font-weight:600">en course</span><small>${h(r.live)}</small>`:`<span class="muted">${r.entrytime&&r.entrytime!=="NT"?"Insc. "+h(r.entrytime):"à venir"}</span>`;
  const sp=splitsOf(r,legN*count),T={0:0};for(const[d,tt]of sp)T[d]=tt;
  const legs=o.legs.map(l=>{const a0=legN*(l.pos-1),a1=legN*l.pos,lt=l.t!=null?l.t:(T[a1]!=null&&T[a0]!=null?T[a1]-T[a0]:null);
    const s2=stroke==="MEDLEY"?(["BACK","BREAST","FLY","FREE"][l.pos-1]||"FREE"):stroke,me=isMine(l.ath)||(hl!=null&&String(l.ath.id)===hl);
    const parts=[];if(open&&legN>50)for(let d=a0+50;d<a1;d+=50)if(T[d]!=null&&T[a0]!=null)parts.push(`${d-a0} m ${tf(T[d]-T[a0])}`);
    const rt=open&&l.rt?"réaction "+String(l.rt).replace(",",".").replace(/^\+/,""):"";
    return`<div class="svleg${me?" me":""}"><span>${l.pos}. ${me?"<b>":""}${l.ath.id!=null&&l.ath.id!==""?nmLink(l.ath.id,l.name||"Relayeur"):h(l.name||"Relayeur")}${me?"</b>":""} <span class="muted">${legN} ${h(SNAME[s2]||"")}${l.pos===1&&lt!=null&&o.res?" · départ plongé":""}</span>${parts.length||rt?`<small class="muted" style="display:block">${h([parts.join(" · "),rt].filter(Boolean).join(" · "))}</small>`:""}</span><span class="num">${lt!=null?`<b>${tf(lt)}</b>`:""}</span></div>`}).join("");
  const sub=[F.mode==="club"&&!st.wa?"":h(cn&&cn!==team?cn:""),where?`<b class="svhl">${h(where)}</b>`:"",hw.time?h(hw.time):""].filter(Boolean).join(" · ");
  return`<div class="svrel${la&&!hl&&!(F.mode==="club"&&!st.wa)?" la":""}${open?" open":""}" data-svopen="${h(k)}"><div class="svrow"><div class="svwho"><b>${h(team||"Équipe")}</b>${badges}<small>${sub}</small></div><div class="svres">${right}</div></div>
    <div class="svlegs">${legs||'<span class="muted">Composition pas encore publiée.</span>'}${open&&r.commentdsq?`<div class="lg2" style="color:var(--lane)">${h(r.commentdsq)}</div>`:""}</div></div>`}
function relayRankHtml(st,eid){const x=st.events[eid],rows=relayRowsOf(st,eid);
  if(!rows.length)return`<div class="svdet muted">${st.res[eid]?"Pas encore d'équipe publiée.":"Chargement…"}</div>`;
  /* Catégorie par catégorie (comme les courses individuelles), place dans la catégorie ; sans place : série et ligne. */
  const gs=(st.res[eid]||{}).agegroups||[],gi=o=>o.g?gs.indexOf(o.g):0;
  rows.sort((p,q)=>(gi(p)-gi(q))||((+p.r.place>0?+p.r.place:999)-(+q.r.place>0?+q.r.place:999))||String((p.r.heatinfo||{}).code??"").localeCompare(String((q.r.heatinfo||{}).code??""),"fr",{numeric:true})||((+p.r.lane||99)-(+q.r.lane||99)));
  /* Bannière au début de chaque catégorie, qui la nomme. */
  const lab=o=>o.g?agLabel(o.g.name?o.g:st.agegroups[o.g.id]):"";
  return`<div class="card">${rows.map((o,i)=>(lab(o)&&(i===0||rows[i-1].g!==o.g)?`<div class="catbar">${h(lab(o))}</div>`:"")+relayHtml(st,eid,x,o)).join("")}</div>`}
function head(st){
  const gs=F.groups||[],g=gs.find(x=>x.code===F.nation),here=(g&&g.meets||[]).filter(inWin).sort((a,b)=>a.startdate.localeCompare(b.startdate));
  const found=Object.entries(F.found).filter(([k])=>k!=="_at").map(([id,c])=>({id,c,m:gs.flatMap(x=>x.meets||[]).find(y=>String(y.id)===id)})).filter(x=>x.m);
  const lbl=(m,c)=>`${h(m.name)} · ${h(m.city)} · ${dshort(m.startdate)}${c?` (${[c.mine?c.mine+" LA":"",c.fav?c.fav+" ★":""].filter(Boolean).join(", ")})`:""}`;
  const opts=(found.length?`<optgroup label="Où sont mes nageurs et favoris">${found.map(x=>`<option value="${h(x.id)}"${String(F.meet)===x.id?" selected":""}>${lbl(x.m,x.c)}</option>`).join("")}</optgroup>`:"")+
    `<optgroup label="${h(g?g.name:F.nation)}">${here.filter(m=>!found.some(x=>x.id===String(m.id))).map(m=>`<option value="${h(m.id)}"${String(F.meet)===String(m.id)?" selected":""}>${lbl(m,F.found[m.id])}</option>`).join("")}</optgroup>`;
  const clubs=st&&st.main?Object.values(st.clubs).sort((a,b)=>(a.name||"").localeCompare(b.name||"","fr")):[];
  const intl=F.nation==="INT",wa=st&&st.wa;
  const waOpts=(F.waList||[]).map(c=>`<option value="wa:${h(c.id)}"${String(F.meet)==="wa:"+c.id?" selected":""}>${h(c.officialName)} · ${h((c.location||{}).city||"")} · ${dshort(String(c.venueDateFrom).slice(0,10))}</option>`).join("");
  return`<div class="ctl"><span><label class="l" for="svNat">Pays</label><select id="svNat" class="tsel"><option value="INT"${intl?" selected":""}>International (World Aquatics)</option>${gs.map(x=>`<option value="${h(x.code)}"${x.code===F.nation?" selected":""}>${h(x.name)}</option>`).join("")}</select></span>
    <span style="flex:1 1 220px;min-width:0"><label class="l" for="svMeet">Compétition</label><select id="svMeet" class="tsel" style="width:100%;max-width:100%"><option value="">Choisir…</option>${intl?(waOpts||(F.waErr?"":"<option disabled>Chargement…</option>")):opts}</select></span></div>
  ${st&&st.main?`<div class="ctl"><span class="seg" role="group" aria-label="Qui suivre"><button data-svmode="all" aria-pressed="${F.mode==="all"}">Tous</button><button data-svmode="club" aria-pressed="${F.mode==="club"}">${wa?"Suisse":"Mon club"}</button><button data-svmode="fav" aria-pressed="${F.mode==="fav"}">Favoris ${Object.keys(F.favs).length?"("+Object.keys(F.favs).length+")":""}</button><button data-svmode="other" aria-pressed="${F.mode==="other"}">${wa?"Pays":"Clubs"}</button></span>
    ${F.mode==="other"?(()=>{const sel=clubsOf(st).map(String),cn=id=>((st.clubs[id]||{}).name||id);return`<span style="display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center">${sel.map(id=>`<button class="cbtn" aria-pressed="true" data-svdel="${h(id)}">${h(cn(id))} ✕</button>`).join("")}<select id="svClub" class="tsel"><option value="">+ ${wa?"Ajouter un pays":"Ajouter un club"}</option>${clubs.filter(c=>!sel.includes(String(c.id))).map(c=>`<option value="${h(c.id)}">${h(c.name||c.code)}</option>`).join("")}</select></span>`})():""}
    ${F.mode==="fav"?`<button class="btn ghost" data-svact="manage" style="padding:4px 10px">${F.manage?"Fermer":"Gérer / ajouter"}</button>`:""}</div>`:""}`}
function bar(st,tw){const on=liveNow(st);
  const twBtn=tw&&twinMode()?`<button class="cbtn" data-svact="merge" aria-pressed="${!!F.merge}" title="Compétition le même jour au même endroit">${F.merge?"Avec":"Sans"} ${h(tw.map(id=>{const m=(F.groups||[]).flatMap(g=>g.meets||[]).find(x=>String(x.id)===id);return m?m.name.replace(/^RSR:\s*/,""):id}).join(", "))}</button>`:"";const when=st.lastOk?new Date(st.lastOk).toLocaleTimeString("fr-CH",{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"";
  return`<div class="card" style="padding:8px 14px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:14px"><span style="display:inline-flex;align-items:center;gap:6px"><i style="width:9px;height:9px;border-radius:50%;background:${st.err?"var(--lane)":on?"var(--good)":"var(--muted)"}"></i><b>${h(st.main.name)}</b></span>
    <span class="muted">${h(st.main.city)} · ${String(st.main.course)==="1"?"50 m":"25 m"} · ${st.err?h(st.err)+(st.lastOk?" · données de "+when:""):on?"en direct, vérifié à "+when:+st.main.status===5?"terminée":"données de "+when}</span>${st.miss?`<span style="color:var(--lane)">${st.miss} nageur${st.miss>1?"s":""} non chargé${st.miss>1?"s":""} (réseau) : ${st.missTry<6?"nouvel essai dans 30 s":"touche Actualiser"}</span>`:""}${twBtn}<span style="flex:1"></span>
    <button class="btn ghost" data-svact="now" style="padding:4px 10px">Actualiser</button><a class="muted" style="font-size:13px" target="_blank" rel="noopener" href="${h(st.wa?WA.link(st.id.slice(3)):SRC.link(st.id))}">source ↗</a></div>`}
function manageHtml(st){
  const q=sl(F.q),hits=q.length>=2?st.athletes.filter(a=>sl(nameOf(a)).includes(q)||sl((a.lastname||"")+" "+(a.firstname||"")).includes(q)).slice(0,10):[];
  const favs=Object.entries(F.favs).sort((a,b)=>a[1].n.localeCompare(b[1].n,"fr"));
  return`<div class="card" style="padding:10px 14px;margin-bottom:12px"><input id="svQ" class="tsel" placeholder="Chercher un nageur de cette compétition" value="${h(F.q)}" style="width:100%">
    ${hits.map(a=>`<div class="svrow">${favBtn(st,a)}<div class="svwho"><b class="svname" data-svath="${h(a.id)}">${h(nameOf(a))}</b><small>${h(clubName(st,a.clubid))}${yobOf(a)?" · "+yobOf(a):""}</small></div></div>`).join("")}
    ${favs.length?`<div class="sesslbl" style="margin-top:10px">Mes favoris</div>${favs.map(([id,f])=>`<div class="svrow"><button class="svstar on" data-svfav="${h(JSON.stringify({id,...f}))}" aria-label="Retirer">★</button><div class="svwho"><b>${h(f.n)}</b><small>${h(f.club)}${f.yob?" · "+h(f.yob):""}</small></div></div>`).join("")}`:'<p class="muted" style="margin:8px 0 0">Touche ☆ à côté d’un nageur, ici ou dans un classement, pour le suivre dans toutes les compétitions.</p>'}</div>`}
/* ---------- fiche d'un nageur sur la compétition choisie (comme SplashMe) ----------
   Toucher un nom l'ouvre : engagements à venir (série, ligne, heure), résultats groupés par tour, relais.
   swimrankings : athletes/<id>.json + results/ et heats/ de ses épreuves. International : épreuves de tous les jours. */
async function athLoad(st,aid,force,quiet){if(!st||st.wa)return;
  try{if(force||!st.ath[aid])st.ath[aid]=await SRC.file(st.id,"athletes/"+aid);F.athErr=null}catch(e){if(!st.ath[aid])F.athErr=errMsg(e)}
  const f=st.ath[aid];
  if(f){const td=today(),ev=[...new Set([...(f.results||[]),...(f.entries||[])].map(r=>String(r.eventid)))].filter(e=>st.events[e]&&typeof st.events[e]==="object");
    const need=ev.filter(e=>!st.res[e]||(force&&+st.res[e].status!==5&&st.events[e].date===td));
    const rr=await pool(need,6,e=>SRC.file(st.id,"results/"+e));need.forEach((e,i)=>{if(rr[i])st.res[e]=rr[i]});
    await loadHeats(st,ev)}
  if(!quiet)render()}
function openAth(aid,fb,mid){mid=mid||F.meet;const st=F.st[mid];if(!st||!st.main||aid==null||aid==="")return;
  const again=!!F.ath;F.ath={id:String(aid),meet:mid,fb:fb||{},y:again?F.ath.y:window.scrollY};F.athErr=null;
  try{if(again)history.replaceState({sv:"ath"},"");else history.pushState({sv:"ath"},"");F.athPushed=true}catch(e){F.athPushed=false}
  if(st.wa){st.allDays=true;const go=()=>F.busy?setTimeout(go,800):refresh(false);go();const a=st.athletes.find(y=>String(y.id)===String(aid));if(a)waPbLoad(st,[a]).catch(()=>{})}
  else athLoad(st,String(aid),false).catch(()=>{});
  render();window.scrollTo(0,0)}
function closeAth(){if(!F.ath)return;const y=F.ath.y;F.ath=null;F.athPushed=false;render();if(y!=null)window.scrollTo(0,y)}
addEventListener("popstate",()=>{if(F.ath)closeAth()});
function relaysOfAth(st,aid,a){const out=[];
  for(const[eid,x]of Object.entries(st.events||{})){if(!x||typeof x!=="object"||!x.isrelay)continue;
    for(const o of relayRowsOf(st,eid))if(o.legs.some(l=>String(l.ath.id)===String(aid)||(a&&a.swrid&&String(l.ath.swrid)===String(a.swrid))))out.push({eid,x,o})}
  return out.sort((p,q)=>tkey(p.x).localeCompare(tkey(q.x)))}
function ficheHtml(st,barH){
  const aid=F.ath.id,fb=F.ath.fb||{};
  const a=st.athletes.find(y=>String(y.id)===aid)||{id:aid,lastname:fb.n||"",firstname:"",clubid:fb.club||""};
  const yob=yobOf(a),yr=+String(st.main.startdate||"").slice(0,4),age=yob&&yr?yr-+yob:null,club=clubName(st,a.clubid)||a.clubid||"",mk=rosterKey(a);
  const links=[a.swrid?`<a class="cbtn" target="_blank" rel="noopener" href="https://www.swimrankings.net/index.php?page=athleteDetail&athleteId=${encodeURIComponent(a.swrid)}">Profil swimrankings ↗</a>`:"",mk?`<button class="cbtn" data-svcarnet="${h(mk)}">Fiche du carnet</button>`:""].join("");
  let html=`<div class="ctl"><button class="btn ghost" data-svact="back" style="padding:4px 12px">← Retour</button></div>${barH}
    <div class="card svfh${isLA(st,a)?" la":""}"><div style="display:flex;align-items:center;gap:8px">${favBtn(st,a)}<div style="flex:1;min-width:0"><div class="svfn">${h(nameOf(a)||fb.n||"Nageur")}</div><div class="muted">${h([club,yob?yob+(age!=null?" · "+age+" ans":""):""].filter(Boolean).join(" · "))}</div></div></div>${links?`<div class="ctl" style="margin:10px 0 0">${links}</div>`:""}</div>`;
  if(!st.wa&&!st.ath[aid])return html+`<div class="card empty-state">${F.athErr?`<b>Fiche non chargée</b>${h(F.athErr)}`:"Chargement…"}</div>`;
  const its=itemsFor(st,a),rel=relaysOfAth(st,aid,a),multi=new Set(Object.values(st.events||{}).filter(x=>x&&typeof x==="object"&&x.date).map(x=>x.date)).size>1;
  const byT=(p,q)=>tkey(p.x).localeCompare(tkey(q.x))||(+p.x.number)-(+q.x.number),swum=i=>!!(i.r&&(i.r.swimtime||i.r.status));
  const cat=x=>{const r=roundOf(x);return r==="séries"?"Séries":r==="demi-finale"?"Demi-finales":r==="finale"?"Finales":"Finale directe"};
  const sec=(t,rows)=>`<div class="svsec">${h(t)}</div><div class="card">${rows.join("")}</div>`;
  const todo=its.filter(i=>!swum(i)).sort(byT),done=its.filter(swum);
  if(todo.length)html+=sec("À venir",todo.map(i=>rowHtml(st,i,{fiche:true,multi})));
  for(const c of["Séries","Demi-finales","Finales","Finale directe"]){const l=done.filter(i=>cat(i.x)===c).sort(byT);if(l.length)html+=sec("Résultats · "+c,l.map(i=>rowHtml(st,i,{fiche:true,multi})))}
  if(rel.length)html+=`<div class="svsec">Relais</div>`+rel.map(({eid,x,o})=>{const{legN,count}=relDims(x);
    return`<div class="sesslbl" style="margin:8px 0 4px">Relais ${count}×${legN} ${h(SNAME[SR_STROKE[String(x.stroke)]]||"")}${x.number?" · Épr. "+h(x.number):""}${multi?" · "+h(dshort(x.date)):""}${x.time?" · "+h(x.time):""}</div><div class="card">${relayHtml(st,eid,x,o,{hl:aid})}</div>`}).join("");
  if(!its.length&&!rel.length)html+=`<div class="card empty-state">${st.wa&&F.busy?"Chargement des autres jours…":"Aucun engagement publié pour ce nageur."}</div>`;
  else if(st.wa&&F.busy)html+=`<p class="muted" style="font-size:13px">Chargement des autres jours…</p>`;
  return html}
/* Une erreur d'affichage laissait l'onglet figé sans explication : elle est maintenant affichée, avec un bouton pour repartir de zéro. */
function render(){
  try{render0()}catch(e){console.error("Suivi :",e);const v=document.getElementById("viewSuivi");
    if(v){unpaint(v);v.innerHTML=`<div class="card empty-state"><b>Erreur d'affichage</b>${h(String(e&&e.message||e))}<div style="margin-top:10px"><button class="btn ghost" data-svact="reset">Réessayer</button></div></div>`}}}
function render0(){
  const v=document.getElementById("viewSuivi");if(!v||typeof S==="undefined"||S.view!=="suivi")return;
  if(v.contains(document.activeElement)&&document.activeElement.id==="svQ"&&render.keepQ)return;
  const st=F.meet&&F.st[F.meet];
  /* Liste des nageurs arrivée après coup : refaire la recherche des compétitions. */
  if(F.groups&&!F.scanning&&rosterN()&&F.found._r!==rosterN()&&Date.now()-(F.scanTry||0)>60000){F.scanning=true;F.scanTry=Date.now();scan().catch(()=>{}).finally(()=>{F.scanning=false;render()})}
  if(!F.groups){paint(v,`<div class="card empty-state"><b>Chargement des compétitions…</b></div>`);groups().then(()=>{render();scan().then(render).catch(()=>{})}).catch(()=>{paint(v,`<div class="card empty-state"><b>Hors ligne</b>La liste des compétitions n'a pas pu être chargée.</div>`)});return}
  if(!F.meet&&F.nation!=="INT"){const ids=Object.keys(F.found).filter(k=>k!=="_at"),all=F.groups.flatMap(x=>x.meets||[]),ms=ids.map(id=>all.find(m=>String(m.id)===id)).filter(Boolean).sort((a,b)=>Math.abs(Date.parse(a.startdate)-Date.now())-Math.abs(Date.parse(b.startdate)-Date.now()));
    if(ms[0]){F.meet=String(ms[0].id);return render()}}
  if(F.nation==="INT"&&!F.waList&&!F.waErr&&!F.waBusy){F.waBusy=true;WA.list().then(()=>{F.waBusy=false;render()},e=>{F.waBusy=false;F.waErr=e.message;render()})}
  let html=head(st);
  if(F.nation==="INT"&&F.waErr&&!F.meet){paint(v,html+`<div class="card empty-state"><b>International indisponible</b>${h(F.waErr)}<div style="margin-top:10px"><button class="btn ghost" data-svact="retrywa">Réessayer</button></div></div>`);return}
  if(!F.meet){paint(v,html+`<div class="card empty-state">${F.nation==="FRA"&&F.ffnErr?`<b>France (liveffn) indisponible</b>${h(F.ffnErr)}</div><div class="card empty-state">`:""}<b>Choisis une compétition</b>En haut de la liste : celles où tes nageurs ou tes favoris sont inscrits (recherche dans les pays où tu nages, toutes les 6 h).</div>`);return}
  if(st&&!st.main&&st.err){paint(v,html+`<div class="card empty-state"><b>Compétition non chargée</b>${h(st.err)}<div style="margin-top:10px"><button class="btn ghost" data-svact="now">Réessayer</button></div></div>`);return}
  if(!st||!st.main){paint(v,html+`<div class="card empty-state"><b>Chargement…</b></div>`);if(!F.busy)refresh(true);return}
  if(F.ath){const fs=F.ath.meet===F.meet?st:groupIds().includes(F.ath.meet)&&F.st[F.ath.meet];if(!fs||!fs.main)F.ath=null;else{paint(v,ficheHtml(fs,bar(fs)));return}}
  const sts=st.wa?[st]:groupSts(),tw=st.wa?[]:twins(F.meet);
  html+=sts.map(t=>bar(t,t===st&&tw.length?tw:null)).join("");if(F.mode==="fav"&&F.manage)html+=manageHtml(st);
  if(F.mode==="all"&&!st.wa)return allSR(st,v,html);
  if(!st.wa&&!F.busy&&(st.lastOk&&sts.some(t=>selected(t).map(a=>a.id).join(",")!==t.usedSel)||groupIds().some(id=>!F.st[id]||!F.st[id].main&&!F.st[id].err)))refresh(false);
  /* Chaque épreuve garde sa compétition (t) : les jumelles ont leurs propres numéros d'épreuves et de nageurs. */
  const its=sts.flatMap(t=>itemsOf(t).map(i=>({...i,t}))),rel=sts.flatMap(t=>relayItems(t).map(o=>({...o,t})));
  const days=st.wa?st.days:[...new Set([...its.map(i=>i.x.date),...rel.map(o=>o.x.date)])].sort();
  const dayCtl=()=>`<div class="ctl"><span class="seg dayseg">${days.map(d=>`<button data-svday="${d}" aria-pressed="${d===F.day}">${dshort(d)}</button>`).join("")}</span>${heatBtn()}</div>`;
  if(st.wa&&!its.some(i=>i.x.date===F.day)&&!rel.some(o=>o.x.date===F.day)){
    if(!days.includes(F.day))F.day=days[0];
    const why=F.mode==="fav"?"Aucun de tes favoris ne nage ce jour-là.":F.mode==="club"?"Pas de nageur suisse ce jour-là.":F.mode==="all"?"Pas d'épreuve ce jour-là.":clubsOf(st).length?"Personne de ces pays ce jour-là.":"Ajoute un ou plusieurs pays.";
    paint(v,html+dayCtl()+`<div class="card empty-state">${h(why)}</div>`);return}
  if(!its.length&&!rel.length){const why=F.mode==="fav"?(Object.keys(F.favs).length?"Aucun de tes favoris n'est inscrit à cette compétition.":"Tu n'as pas encore de favoris : « Gérer / ajouter » ou ☆ dans un classement."):F.mode==="club"?(myClubOf(st)?(F.busy?"Chargement…":"Pas encore de données pour ton club."):rosterN()?"Aucun nageur du carnet n'est inscrit à cette compétition.":"Chargement des nageurs du carnet…"):clubsOf(st).length?"Pas d'inscription publiée pour ces clubs.":"Ajoute un ou plusieurs clubs.";
    paint(v,html+`<div class="card empty-state">${h(why)}</div>`);return}
  if(!days.includes(F.day))F.day=days.includes(today())?today():days.find(d=>d>=today())||days[days.length-1];
  html+=dayCtl();
  /* Épreuves individuelles et relais du jour, mêlés dans l'ordre horaire. */
  const secs=[],rankBtn=(st,eid)=>`<button class="cbtn" data-svrank="${h(st.id+"|"+eid)}" aria-pressed="${F.rank.has(st.id+"|"+eid)}">Classement</button>`;
  const many=sts.length>1,mtag=st=>many?` data-svmeet="${h(st.id)}"`:"",mname=st=>many?`<div class="muted" style="font-size:12px;margin:0 0 2px 2px">${h(st.main.name)}</div>`:"";
  const byEv={};for(const it of its.filter(i=>i.x.date===F.day&&showEv(i.x)))(byEv[it.t.id+"|"+it.eid]=byEv[it.t.id+"|"+it.eid]||{x:it.x,eid:it.eid,st:it.t,list:[]}).list.push(it);
  for(const{x,eid,st,list}of Object.values(byEv)){const rk=F.rank.has(st.id+"|"+eid);
    /* Nageurs suivis au temps nagé (toutes catégories) ; puis disqualifiés / forfaits, puis ceux qui n'ont pas encore nagé. */
    const tv=it=>{const r=it.r;return r&&+r.place>0&&!isDq(r.status)?cs(r.swimtime):null},done=it=>!!(it.r&&(it.r.swimtime||it.r.status));
    list.sort((p,q)=>{const a=tv(p),b=tv(q);return(a==null)-(b==null)||(a!=null?a-b:0)||done(q)-done(p)||((p.en||{}).lk??0)-((q.en||{}).lk??0)||nameOf(p.a).localeCompare(nameOf(q.a),"fr")});
    secs.push({x,html:`<section class="svev"${mtag(st)}>${mname(st)}${evHead(st,eid,x,F.mode==="all"?colBtn(st,eid):rankBtn(st,eid))}
      ${F.mode==="all"&&isCol(st,eid)?"":`<div class="card">${rk&&F.mode!=="all"?rankHtml(st,eid):list.map(it=>rowHtml(st,it)).join("")}</div>`}</section>`})}
  for(const o of rel.filter(o=>o.x.date===F.day&&showEv(o.x))){const st=o.t,rk=F.rank.has(st.id+"|"+o.eid);
    secs.push({x:o.x,html:`<section class="svev"${mtag(st)}>${mname(st)}${evHead(st,o.eid,o.x,F.mode==="all"?colBtn(st,o.eid):rankBtn(st,o.eid))}
      ${F.mode==="all"&&isCol(st,o.eid)?"":rk||F.mode==="all"?relayRankHtml(st,o.eid):`<div class="card">${o.rows.map(r=>relayHtml(st,o.eid,o.x,r)).join("")}</div>`}</section>`})}
  if(!secs.length)html+=`<div class="card empty-state">${F.hideHeats?"Pas de demi-finale ni de finale ce jour-là. Touche « Séries masquées » pour voir les séries.":"Rien ce jour-là."}</div>`;
  html+=secs.sort((p,q)=>tkey(p.x).localeCompare(tkey(q.x))||(+p.x.number)-(+q.x.number)).map(s=>s.html).join("");
  paint(v,html)}
function evHead(st,eid,x,btn){const R=st.res[eid],{legN,count}=relDims(x);
  return`<div class="evh">${x.number?`<b>Épr. ${h(x.number)}</b>`:""}<span class="evn">${x.isrelay?`Relais ${count}×${legN}`:parseInt(x.distance,10)} ${h(SNAME[SR_STROKE[String(x.stroke)]]||"")}</span><span class="muted">${h(SR_GENDER[String(x.gender)]||"")}${roundOf(x)?" · "+roundOf(x):""}${x.time?" · "+h(x.time):""}${R?(+R.status===5?" · officiel":+R.status===3||+R.status===4?" · en cours":""):""}</span><span style="flex:1"></span>${btn}</div>`}

/* « Tous » sur swimrankings : chaque épreuve du jour (relais compris) avec son classement complet, ou sa liste de départ avant la course. */
/* Jour affiché par défaut : aujourd'hui pendant la compétition, sinon le prochain jour de compétition, sinon le dernier. */
/* swimrankings met aussi au programme les pauses et cérémonies (round 11, sans distance ni nage) : ce ne sont pas des courses. */
const isSwim=x=>!!x.isrelay||parseInt(x.distance,10)>0;
function dayOf(st){const days=[...new Set(Object.values(st.events||{}).filter(x=>x&&typeof x==="object"&&x.date).map(x=>x.date))].sort(),td=today();
  return days.includes(td)?td:days.find(d=>d>=td)||days[days.length-1]||td}
function allSR(st,v,html){
  const evs=Object.entries(st.events||{}).filter(([,x])=>x&&typeof x==="object"&&x.date&&isSwim(x)),days=[...new Set(evs.map(([,x])=>x.date))].sort();
  if(!days.includes(F.day))F.day=days.includes(today())?today():days.find(d=>d>=today())||days[days.length-1];
  html+=`<div class="ctl"><span class="seg dayseg">${days.map(d=>`<button data-svday="${d}" aria-pressed="${d===F.day}">${dshort(d)}</button>`).join("")}</span>${heatBtn()}</div>`;
  if(!evs.some(([,x])=>x.date===F.day&&showEv(x)))html+=`<div class="card empty-state">${F.hideHeats?"Pas de demi-finale ni de finale ce jour-là. Touche « Séries masquées » pour voir les séries.":"Pas d'épreuve ce jour-là."}</div>`;
  for(const[eid,x]of evs.filter(([,x])=>x.date===F.day&&showEv(x)).sort((p,q)=>tkey(p[1]).localeCompare(tkey(q[1]))||(+p[1].number)-(+q[1].number))){
    const body=x.isrelay?relayRankHtml(st,eid):`<div class="card">${st.res[eid]||hmap(st,eid)?rankHtml(st,eid):'<div class="svdet muted">Pas encore de résultats.</div>'}</div>`;
    html+=`<section class="svev">${evHead(st,eid,x,colBtn(st,eid))}${isCol(st,eid)?"":body}</section>`}
  paint(v,html)}

/* ---------- interactions ---------- */
document.addEventListener("click",e=>{
  const v=document.getElementById("viewSuivi");if(!v||!v.contains(e.target))return;
  const fb=e.target.closest("[data-svfav]");if(fb){e.stopPropagation();toggleFav(JSON.parse(fb.dataset.svfav));return}
  const an=e.target.closest("[data-svath]");if(an&&!e.target.closest("a")){e.stopPropagation();const sm=an.closest("[data-svmeet]");openAth(an.dataset.svath,{n:an.textContent},sm?sm.dataset.svmeet:F.ath?F.ath.meet:null);return}
  const cb=e.target.closest("[data-svcarnet]");if(cb){if(typeof S!=="undefined"&&typeof setView==="function"){S.sel=cb.dataset.svcarnet;S.open=null;if(typeof saveUi==="function")saveUi();setView("ath");window.scrollTo(0,0)}return}
  const fr=e.target.closest("[data-svfr]");if(fr){e.stopPropagation();const k=fr.dataset.svfr;if(F.frank.has(k))F.frank.delete(k);else{F.frank.add(k);const[id,eid]=k.split("|"),st=F.st[id];if(st&&!st.wa){if(!st.res[eid])SRC.file(id,"results/"+eid).then(j=>{st.res[eid]=j;render()}).catch(()=>{});loadHeats(st,[eid]).then(render).catch(()=>{})}}render();return}
  const b=e.target.closest("[data-svmode],[data-svday],[data-svrank],[data-svact],[data-svopen],[data-svdel],[data-svcol]");if(!b)return;
  if(b.dataset.svcol){const k=b.dataset.svcol;if(F.col.has(k))F.col.delete(k);else F.col.add(k);ls.set("sv-col",[...F.col].slice(-500));render();return}
  if(b.dataset.svdel){const st=F.st[F.meet];if(st){setClubs(st,clubsOf(st).filter(x=>String(x)!==b.dataset.svdel));if(st.wa)render();else refresh(true)}return}
  if(b.dataset.svmode){F.mode=b.dataset.svmode;ls.set("sv-mode",F.mode);F.manage=false;const st=F.st[F.meet];if(!(st||{}).wa)refresh(true);else if(F.mode!=="all")waPbLoad(st,selected(st)).catch(()=>{});render()}
  else if(b.dataset.svday){F.day=b.dataset.svday;const st=F.st[F.meet];if(st&&st.wa)refresh(false);else if(st&&F.mode==="all")refresh(true);else if(st)for(const t of[st,...groupSts().filter(t=>t!==st)])dayLoad(t).catch(()=>{});render()}
  else if(b.dataset.svrank){const k=b.dataset.svrank;if(F.rank.has(k))F.rank.delete(k);else{F.rank.add(k);const[id,eid]=k.split("|"),st=F.st[id];if(st&&!st.wa){if(!st.res[eid])SRC.file(id,"results/"+eid).then(j=>{st.res[eid]=j;render()}).catch(()=>{});loadHeats(st,[eid]).then(render).catch(()=>{})}}render()}
  else if(b.dataset.svact==="now"){F.waErr=null;refresh(true)}
  else if(b.dataset.svact==="back"){if(F.athPushed&&history.state&&history.state.sv==="ath")history.back();else closeAth()}
  else if(b.dataset.svact==="retrywa"){F.waErr=null;F.waList=null;F.waAt=0;render()}
  else if(b.dataset.svact==="reset"){F.waErr=null;F.waList=null;F.waAt=0;F.busy=false;if(F.meet)delete F.st[F.meet];render()}
  else if(b.dataset.svact==="merge"){F.merge=!F.merge;ls.set("sv-merge",F.merge);refresh(false);render()}
  else if(b.dataset.svact==="manage"){F.manage=!F.manage;render()}
  else if(b.dataset.svact==="heats"){F.hideHeats=!F.hideHeats;ls.set("sv-hideheats",F.hideHeats);render()}
  else if(b.dataset.svopen){const k=b.dataset.svopen;if(F.open.has(k))F.open.delete(k);else{F.open.add(k);const st=F.st[F.meet],aid=k.split("|").pop();if(st&&st.wa){const a=st.athletes.find(y=>String(y.id)===aid);if(a)waPbLoad(st,[a]).catch(()=>{})}}render()}});
document.addEventListener("change",e=>{const t=e.target;
  if(t.id==="svNat"){F.ath=null;F.nation=t.value;ls.set("sv-nat",F.nation);F.waErr=null;if(F.nation==="INT"){F.meet=null;render()}else{render();scan(true).then(render).catch(()=>{})}}
  else if(t.id==="svMeet"){F.ath=null;F.meet=t.value||null;ls.set("sv-meet",F.meet);F.day=null;render()}
  else if(t.id==="svClub"){const st=F.st[F.meet];if(st&&t.value){setClubs(st,[...clubsOf(st),t.value]);if(st.wa){render();waPbLoad(st,selected(st)).catch(()=>{})}else refresh(true)}}});
document.addEventListener("input",e=>{if(e.target.id!=="svQ")return;F.q=e.target.value;const pos=e.target.selectionStart;render();const i=document.getElementById("svQ");if(i){i.focus();try{i.setSelectionRange(pos,pos)}catch(x){}}});
setInterval(()=>{if(typeof S==="undefined"||S.view!=="suivi"||document.hidden||!F.meet)return;const st=F.st[F.meet];
  if(st&&(liveNow(st)||groupSts().some(t=>t.miss&&t.missTry<6))&&Date.now()-(st.lastOk||0)>=POLL_MS-1000)refresh(false)},5000);
{const c=document.createElement("style");c.textContent=`.svrow{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--line);cursor:pointer}.card>.svrow:first-child{border-top:0}
.svrow.open{background:var(--accent-soft)}.svwho{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:2px 6px;align-items:baseline}.svwho small{flex-basis:100%;color:var(--muted);font-size:12px}
.svres{text-align:right;font-variant-numeric:tabular-nums}.svres small{display:block;font-size:12px;color:var(--muted)}.svt{font-family:var(--display);font-size:20px;font-weight:600;color:var(--accent)}
.svstar{border:0;background:transparent;font-size:20px;line-height:1;color:var(--muted);min-width:34px;min-height:34px;cursor:pointer}.svstar.on{color:#d4a000}
.svdet{padding:6px 12px 10px;font-size:13px}.svdet .splits td,.svdet .splits th{padding:3px 6px;font-size:13px}.svev{margin-bottom:14px}
/* Classements et listes de départ : colonnes de largeur fixe, pour que noms et temps soient alignés d'une épreuve à l'autre. */
.svrk{width:100%;table-layout:fixed}.svrk td,.svrk th{vertical-align:middle}.svrk .c-pl{width:2.6em}.svrk .c-st{width:2.2em}.svrk .c-t{width:4.6em}.svrk .c-g{width:4.4em}
.svrk td:nth-child(2){padding-left:0;padding-right:0;text-align:center}.svrk td:nth-child(3){overflow-wrap:anywhere}.svev .evh{margin-bottom:6px}
.catbar{background:var(--accent-soft);color:var(--accent);font-weight:700;font-size:13px;letter-spacing:.02em;padding:6px 10px;border-radius:6px;margin:8px 0 2px}.svrk tr.catrow td{padding:0;border:0}`;document.head.appendChild(c)}
/* Lausanne Aquatique en rouge léger ; série / ligne en gras ; relais (équipe puis relayeurs). */
{const c=document.createElement("style");c.textContent=`:root{--la-soft:#fbe4e4}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--la-soft:#3d2327}}:root[data-theme="dark"]{--la-soft:#3d2327}
.svrow.la:not(.open),.svrel.la:not(.open),#viewSuivi tr.la{background:var(--la-soft)}
.svhl{color:var(--fg);font-weight:600}
.svrel{border-top:1px solid var(--line);cursor:pointer}.card>.svrel:first-child{border-top:0}.svrel>.svrow{border-top:0;background:transparent}.svrel.open{background:var(--accent-soft)}
.svname{cursor:pointer;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}
.svpl{min-width:30px;font-family:var(--display);font-size:20px;font-weight:600;text-align:center}.svfn{font-family:var(--display);font-size:22px;font-weight:700;line-height:1.2}
.svfh{padding:12px 14px;margin-bottom:12px}.svsec{margin:14px 0 6px;padding:6px 10px;border-radius:8px;background:var(--sunk);font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
.svlegs{padding:0 12px 8px 12px;font-size:13px}.svleg{display:flex;justify-content:space-between;gap:8px;padding:2px 0;font-variant-numeric:tabular-nums}.svleg .num{white-space:nowrap}`;document.head.appendChild(c)}
/* Tirer vers le bas : le geste du navigateur rechargerait toute l'appli (retour au premier onglet, 15 s de rechargement).
   Il est désactivé (overscroll-behavior) et remplacé par une actualisation de l'onglet ouvert. */
async function pullRefresh(){try{
  if(S.view==="suivi"){F.waAt=0;if(F.waErr){F.waErr=null;F.waList=null;render()}await refresh(false)}
  else if(S.view==="comp"){const b=document.querySelector('[data-live-act="now"]');if(b)b.click();if(typeof Store!=="undefined"&&Store.syncNow)Store.syncNow()}
  else if(typeof Store!=="undefined"&&Store.syncNow)Store.syncNow()}catch(e){}}
{const c=document.createElement("style");c.textContent=`html,body{overscroll-behavior-y:contain}#ptr{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);transform:translate(-50%,-70px);transition:transform .15s;z-index:30;background:var(--surface);color:var(--fg);border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.15);pointer-events:none}`;document.head.appendChild(c);
  const el=document.createElement("div");el.id="ptr";el.setAttribute("aria-live","polite");document.body.appendChild(el);
  const hide=()=>{el.style.transform="translate(-50%,-70px)"},TH=80;let y0=null,dy=0,busy=false;
  addEventListener("touchstart",e=>{y0=!busy&&window.scrollY<=0&&e.touches.length===1?e.touches[0].clientY:null;dy=0},{passive:true});
  addEventListener("touchmove",e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;if(dy<=0)return hide();
    el.style.transition="none";el.style.transform=`translate(-50%,${Math.min(dy,130)/2-20}px)`;el.textContent=dy>TH?"Relâcher pour actualiser":"Tirer pour actualiser"},{passive:true});
  addEventListener("touchend",()=>{el.style.transition="";if(y0!=null&&dy>TH){busy=true;el.textContent="Actualisation…";el.style.transform="translate(-50%,10px)";
      pullRefresh().finally(()=>{el.textContent="À jour";setTimeout(()=>{hide();busy=false},700)})}else hide();y0=null;dy=0},{passive:true})}
window.SUIVI={pull:pullRefresh,render:()=>{watchFavs();render()},
  /* Étoile de l'onglet Compétition : Suivi directement sur les favoris (fiche nageur refermée). */
  fav(){F.mode="fav";ls.set("sv-mode","fav");F.manage=false;F.ath=null;const st=F.st[F.meet];if(st&&!st.wa)refresh(true);else if(st)waPbLoad(st,selected(st)).catch(()=>{})}};
})();
