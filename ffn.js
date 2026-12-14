/* Carnet : lecture des pages liveffn.com (Fédération française), pour le Suivi.
   liveffn ne publie que des pages HTML (pas de JSON) et refuse la lecture depuis un autre site : les pages passent par l'Apps Script (?a=ffn).
   Ces fonctions ne font que lire le texte d'une page ; suivi.js les assemble au format des fichiers swimrankings pour réutiliser l'affichage.
   shortcut: lecture du HTML de liveffn (pas d'API publique) ; si la fédération change ses pages, mettre à jour ces fonctions et tests/ffn.test.js. */
(function(root){
const ent={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",deg:"°",eacute:"é",egrave:"è",ecirc:"ê",agrave:"à",acirc:"â",ccedil:"ç",ocirc:"ô",ucirc:"û",icirc:"î",iuml:"ï",euml:"ë",ouml:"ö",uuml:"ü",auml:"ä",ugrave:"ù",oelig:"œ",Egrave:"È",Ecirc:"Ê",Agrave:"À",Ccedil:"Ç",Eacute:"É",raquo:"»",laquo:"«",copy:"©"};
const un=s=>String(s||"").replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi,(m,k)=>k[0]==="#"?String.fromCharCode(k[1]==="x"||k[1]==="X"?parseInt(k.slice(2),16):+k.slice(1)):ent[k]??m);
const txt=s=>un(String(s||"").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim();
const MOIS={janvier:1,"février":2,fevrier:2,mars:3,avril:4,mai:5,juin:6,juillet:7,"août":8,aout:8,septembre:9,octobre:10,novembre:11,"décembre":12,decembre:12};
const p2=n=>String(n).padStart(2,"0");
/* « Mardi 8 Décembre 2026 » → "2026-12-08" ; « 17/12/2026 » → "2026-12-17". */
function frDate(s){s=un(s);let m=s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return`${m[3]}-${p2(m[2])}-${p2(m[1])}`;
  m=s.match(/(\d{1,2})(?:er)?\s+([a-zéû]+)\s+(\d{4})/i);return m&&MOIS[m[2].toLowerCase()]?`${m[3]}-${p2(MOIS[m[2].toLowerCase()])}-${p2(m[1])}`:""}
const hm=s=>{const m=String(s||"").match(/(\d{1,2})h(\d{2})/);return m?p2(m[1])+":"+m[2]:""};
/* « 01:50.32 » → « 1:50.32 », « 00:24.76 » → « 24.76 » (format swimrankings). */
const tm=s=>{const m=String(s||"").match(/(\d+):(\d{2})\.(\d{2})|(\d{1,2})\.(\d{2})/);if(!m)return"";if(m[4])return`${+m[4]}.${m[5]}`;return+m[1]?`${+m[1]}:${m[2]}.${m[3]}`:`${+m[2]}.${m[3]}`};
const STROKE=[["4 Nages","5"],["Nage Libre","1"],["Dos","2"],["Brasse","3"],["Papillon","4"]];
const GENDER={Dames:"2",Messieurs:"1",Mixtes:"3",Filles:"2","Garçons":"1"};
/* « 100 Papillon Messieurs Finale A 14 ans » → base, distance, nage, sexe, tour. */
function evName(s){const m=txt(s).match(/^(\d+(?:\s*x\s*\d+)?)\s+(.+?)\s+(Dames|Messieurs|Mixtes)\b\s*(.*)$/);if(!m)return null;
  const rel=/x/.test(m[1]),st=STROKE.find(([k])=>m[2]===k);
  return{base:`${m[1].replace(/\s+/g,"")} ${m[2]} ${m[3]}`,distance:rel?m[1].replace(/\s+/g,""):m[1],relay:rel,stroke:st?st[1]:"",gender:GENDER[m[3]],round:m[4].trim()}}
/* Tour swimrankings (roundOf, common.js) : 2 séries, 5 demi-finale, 8 finale, 1 classé au temps. */
const roundCode=(r,hasFinal)=>/demi/i.test(r)?"5":/finale/i.test(r)?"8":/s[ée]ries/i.test(r)?(hasFinal?"2":"1"):"1";
/* Statut swimrankings (RSTAT) d'un temps liveffn sans place : forfait déclaré 6, forfait 3, disqualifié 2, abandon 4. */
const stat=s=>/DSQ|disq/i.test(s)?"2":/DNS\s*dec|forfait d[ée]clar/i.test(s)?"6":/DNS|forfait/i.test(s)?"3":/DNF|abandon/i.test(s)?"4":"";
const splitsIn=h=>{const o={};for(const m of String(h).matchAll(/class="distance">\s*(\d+)\s*m[^<]*<\/td>\s*<td class="split">([^<]*)</g)){const t=tm(m[2]);if(t)o[m[1]]=t}return o};
const cells=row=>[...row.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map(m=>({cls:(m[1].match(/class="([^"]*)"/)||[])[1]||"",h:m[2]}));
/* Lignes <tr class="survol"> d'un tableau, tableaux de passages retirés (imbriqués dans la case du temps) ; splits gardés à part. */
function rowsOf(h){const sps=[],out=[];h=String(h).replace(/<table class="split">[\s\S]*?<\/table>/g,t=>`\u0001${sps.push(splitsIn(t))-1}\u0002`);
  for(const m of h.matchAll(/<tr class="survol">([\s\S]*?)<\/tr>/g)){const k=m[1].match(/\u0001(\d+)\u0002/);out.push({sp:k?sps[+k[1]]:{},c:cells(m[1])})}return out}

/* Liste des compétitions (liste_live.php, aussi ?page=recemment_termine). */
function parseList(h){const out=[];
  for(const b of String(h).split(/<div class="containeur_niveau/).slice(1)){const id=(b.match(/competition=(\d+)/)||[])[1];if(!id)continue;
    const g=k=>txt((b.match(new RegExp(`class="${k}\\w*"[^>]*>([\\s\\S]*?)</div>`))||[])[1]);
    const ds=[...g("date").matchAll(/\d{1,2}\/\d{1,2}\/\d{4}/g)].map(x=>frDate(x[0]));if(!ds.length)continue;
    const bas=g("bassin");out.push({id,name:g("competition_nom"),city:g("competition_lieu"),startdate:ds[0],enddate:ds[ds.length-1],course:/25/.test(bas)?"2":/50/.test(bas)?"1":"",level:b[0]})}
  return out}
/* Engagés par participant (liste_entree.php?go=detail&action=participant) : nom, année, nation, club et numéro FFN (iuf). */
function splitName(n){const w=txt(n).split(" "),i=w.findIndex(x=>!(x===x.toUpperCase()&&/\p{L}/u.test(x)));const k=i<0?w.length:Math.max(i,1);
  /* Nom en capitales chez liveffn : « DE LA TOUR » → « De La Tour », comme swimrankings. */
  const cap=x=>x.toLowerCase().replace(/(^|[\s'-])\p{L}/gu,c=>c.toUpperCase());
  return{lastname:cap(w.slice(0,k).join(" ")),firstname:w.slice(k).join(" ")}}
function parseParticipants(h){const out=[];
  for(const b of String(h).split(/<li class="survol">/).slice(1)){const iuf=(b.match(/iuf=(\d+)/)||[])[1];if(!iuf)continue;
    const g=k=>(b.match(new RegExp(`class="${k}">([\\s\\S]*?)</div>`))||[])[1]||"";
    out.push({id:iuf,...splitName(g("nageur")),yob:+txt(g("naissance"))||"",nation:txt(g("nationalite")),clubid:(g("structure").match(/structure=(\d+)/)||[])[1]||"",clubname:txt(g("structure"))})}
  return out}
/* Index des résultats (resultats.php) : bassin, et chaque course publiée (numéro d'épreuve liveffn, tour, date, heure). */
function parseIndex(h){h=String(h);const course=/-\s*25\s*m\s*</.test(h)?"2":/-\s*50\s*m\s*</.test(h)?"1":"",evs=[];let date="";
  for(const m of h.matchAll(/R(?:&eacute;|é)union\s+N(?:&deg;|°)\s*\d+\s*:\s*([^<]+)<|<a href="[^"]*go=epreuve&(?:amp;)?epreuve=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)){
    if(m[1]){date=frDate(m[1]);continue}
    const time=hm((m[3].match(/class="time">([^<]*)/)||[])[1]),e=evName(txt(m[3].replace(/<span[^>]*>[\s\S]*?<\/span>/g," ")).replace(/^-\s*/,""));if(e&&time)evs.push({epr:m[2],date,time,...e})}
  return{course,events:evs}}
/* Page d'une épreuve (resultats.php?go=epreuve&epreuve=N) : un tableau par tour (séries, finales par âge). */
function parseEpreuve(h){const out=[];
  for(const part of String(h).split(/<td colspan="\d+" class="epreuve">/).slice(1)){
    const head=txt(part.slice(0,part.indexOf("</td>"))),m=head.match(/^(.*?)\s+-\s+(.*?)\s*(?:\((.*?)\))?$/);if(!m)continue;
    const[round,cat]=m[2].split(/\s+:\s+/),when=m[3]||"",e=evName(m[1]+" "+round);if(!e)continue;
    const rows=rowsOf(part).map(({sp,c})=>{const g=k=>c.find(x=>x.cls===k),t=g("temps")||g("temps_sans_tps_passage")||{h:""},tt=txt(t.h),sw=tm(tt),pl=parseInt(txt(c[0].h),10);
        const st=pl>0?"":stat(tt);return{iuf:(c[1].h.match(/iuf=(\d+)/)||[])[1]||"",name:txt(c[1].h),yob:+txt(c[2]&&c[2].h)||"",nation:txt(c[3]&&c[3].h),
          clubid:((c[4]&&c[4].h||"").match(/structure=(\d+)/)||[])[1]||"",clubname:txt(c[4]&&c[4].h),place:pl>0?pl:0,swimtime:st&&st!=="2"?"":sw,status:st,
          splits:sp,reactiontime:txt((g("reaction")||{}).h),points:parseInt(txt((g("points")||{}).h),10)||"",qual:txt((g("qualification")||{}).h),info:st?tt:""}})
      .filter(r=>r.name);
    out.push({...e,cat:(cat||"").trim(),date:frDate(when),time:hm(when),rows})}
  return out}
/* Résultats d'un nageur (resultats.php?go=detail&action=participant&iuf=N) : épreuve et tour de chaque course nagée. */
function parseAthResults(h){const out=[];
  for(const{c}of rowsOf(h)){const a=c.find(x=>/go=epreuve/.test(x.h));if(!a)continue;const epr=(a.h.match(/epreuve=(\d+)/)||[])[1],e=evName(a.h);if(epr&&e)out.push({epr,...e})}
  return out}
/* Engagements d'un nageur (liste_entree.php?go=detail&action=participant&iuf=N) : noms d'épreuves (« 50 Nage Libre Dames »), sans tour ni numéro. */
function parseAthEntries(h){return rowsOf(h).map(({c})=>evName(c[0]&&c[0].h)).filter(Boolean).map(e=>e.base)}

/* Programme (programme.php) : détaillé (numéro d'épreuve, heure) ou, avant la réunion technique, simple liste de courses par réunion. */
function parseProgramme(h){h=String(h);const evs=[];let date="";
  for(const m of h.matchAll(/R(?:&eacute;|é)union\s+N(?:&deg;|°)\s*\d+\s*:\s*([^<]+)<|<span class="time">([^<]*)<\/span>\s*-\s*<span class="tooltip"[^>]*epr_id='\+'(\d+)'[^>]*>([^<]*)<b|<li class="style\d">([^<]*)<\/li>/g)){
    if(m[1]){date=frDate(m[1]);continue}
    const e=evName(m[4]??m[5]);if(e)evs.push({epr:m[3]||"",date,time:hm(m[2]),...e})}
  return evs}

const sl=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
/* Catégorie dans le nom du tour : « Finale A 14 ans » → « 14 ans », « Séries U11 Filles » → « U11 Filles ». */
const catOfRound=r=>((String(r).match(/\b(U\d+.*|\d+\s*ans.*)$/)||[])[1]||"").trim();
const evId=(epr,base,round)=>epr?epr+"-"+sl(round):"p-"+sl(base+" "+round);

/* Source liveffn au format des fichiers swimrankings (main, events, agegroups, athletes, clubs, athletes/<id>, results/<épreuve>).
   get(chemin, durée de cache en ms) rend le HTML d'une page liveffn ; today() la date du jour ("2026-12-14").
   shortcut: relais, listes de départ (série, ligne) et course en direct non lus ; à ajouter si le suivi en France le demande. */
function source(get0,today){const info={},fly={};
  /* Une seule lecture à la fois par page : les fiches de nageurs lues en parallèle demandent toutes l'index et le programme. */
  const get=(p,t)=>fly[p]||(fly[p]=Promise.resolve().then(()=>get0(p,t)).finally(()=>{delete fly[p]}));
  const ttl=cid=>{const m=info[cid],d=today();return!m?60000:m.enddate<d?3600e3:m.startdate<=d?30000:600000};
  const P=(f,cid,q)=>`${f}.php?competition=${cid}&langue=fra${q||""}`;
  async function meets(){const[a,b]=await Promise.all([get("liste_live.php",600000),get("liste_live.php?page=recemment_termine",600000).catch(()=>"")]);
    const seen=new Set(),out=[];for(const m of[...parseList(a),...parseList(b)])if(!seen.has(m.id)){seen.add(m.id);info[m.id]=m;out.push({...m,id:"ffn:"+m.id,status:m.enddate<today()?5:1})}
    return out}
  async function events(cid){const ix=parseIndex(await get(P("resultats",cid),ttl(cid))),pr=parseProgramme(await get(P("programme",cid),ttl(cid)).catch(()=>""));
    const all=[...ix.events],key=e=>e.base+"|"+sl(e.round);const have=new Set(all.map(key));for(const e of pr)if(!have.has(key(e))){have.add(key(e));all.push(e)}
    const fin=new Set(all.filter(e=>/finale/i.test(e.round)).map(e=>e.base));
    return{course:ix.course,list:all.filter(e=>!e.relay).map(e=>({...e,id:evId(e.epr,e.base,e.round),code:roundCode(e.round,fin.has(e.base)),cat:catOfRound(e.round)}))}}
  /* Engagés ; une fois la compétition terminée, liveffn retire cette liste : participants des résultats à la place. */
  const parts=async cid=>{const q="&go=detail&action=participant",a=parseParticipants(await get(P("liste_entree",cid,q),Math.max(ttl(cid),300000)).catch(()=>""));
    return a.length?a:parseParticipants(await get(P("resultats",cid,q),Math.max(ttl(cid),300000)).catch(()=>""))};
  const epreuve=async(cid,epr)=>parseEpreuve(await get(P("resultats",cid,"&go=epreuve&epreuve="+epr),ttl(cid)));
  const qual=q=>(String(q).match(/^QF([A-H])$/)||[])[1]||(/^Q/.test(q)?"Q":"");
  const row=(r,eid,t)=>({athleteid:r.iuf,nametext:r.name,clubid:r.clubid,clubname:r.clubname,place:r.place,swimtime:r.swimtime,status:r.status,splits:r.splits,
    reactiontime:r.reactiontime,qualcode:qual(r.qual),commentdsq:r.status==="2"?r.info:"",medal:/finale\s*a\b/i.test(t.round)&&t.cat&&r.place>0&&r.place<=3?r.place:"",agegroupid:eid,eventid:eid,heatinfo:{}});
  async function file(cid,f){
    if(f==="main"){const ev=await events(cid),m=info[cid]||(await meets(),info[cid]);if(!m)return null;const d=today();
      return{id:"ffn:"+cid,name:m.name,city:m.city,startdate:m.startdate,enddate:m.enddate,course:ev.course||m.course||"2",status:m.enddate<d?5:3,lastupdate:m.enddate<d?"fin":String(Math.floor(Date.now()/60000))}}
    if(f==="events"){const o={};for(const e of(await events(cid)).list)o[e.id]={id:e.id,number:"",distance:e.distance,stroke:e.stroke,gender:e.gender,round:e.code,date:e.date,time:e.time,isrelay:false,dname:e.base+" "+e.round,agegroups:[]};return o}
    if(f==="agegroups"){const o={};for(const e of(await events(cid)).list)if(e.cat)o[e.id]={id:e.id,name:e.cat};return o}
    if(f==="athletes")return(await parts(cid)).map(a=>({id:a.id,lastname:a.lastname,firstname:a.firstname,yob:a.yob,nation:a.nation,clubid:a.clubid}));
    if(f==="clubs"){const o={};for(const a of await parts(cid))if(a.clubid)o[a.clubid]={id:a.clubid,name:a.clubname};return Object.values(o)}
    let m=f.match(/^athletes\/(\d+)$/);
    if(m){const iuf=m[1],[rs,en,ev]=await Promise.all([get(P("resultats",cid,"&go=detail&action=participant&iuf="+iuf),ttl(cid)).then(parseAthResults).catch(()=>[]),
        get(P("liste_entree",cid,"&go=detail&action=participant&iuf="+iuf),Math.max(ttl(cid),300000)).then(parseAthEntries).catch(()=>[]),events(cid)]);
      const results=[],done=new Set();
      for(const epr of[...new Set(rs.filter(r=>!r.relay).map(r=>r.epr))])for(const t of await epreuve(cid,epr).catch(()=>[])){const r=t.rows.find(x=>x.iuf===iuf);if(!r)continue;
        const eid=evId(epr,t.base,t.round);results.push(row(r,eid,t));done.add(t.base)}
      const entries=[];for(const b of en)if(!done.has(b)){const e=ev.list.filter(x=>x.base===b).sort((p,q)=>(p.date+p.time).localeCompare(q.date+q.time))[0];if(e)entries.push({eventid:e.id,agegroupid:e.id,heatinfo:{}})}
      return{results,entries}}
    m=f.match(/^results\/(\d+)-(.+)$/);
    if(m){const t=(await epreuve(cid,m[1])).find(x=>sl(x.round)===m[2]);if(!t)return null;const eid=m[1]+"-"+m[2];
      /* Statut 5 : liveffn ne dit pas quand un résultat devient officiel ; sans cela chaque ligne serait marquée « provisoire ». */
      return{id:eid,status:5,agegroups:[{id:eid,name:t.cat,results:t.rows.map(r=>row(r,eid,t))}]}}
    return null}
  return{meets,file}}

const FFNP={parseProgramme,source,un,txt,frDate,tm,evName,roundCode,stat,splitName,parseList,parseParticipants,parseIndex,parseEpreuve,parseAthResults,parseAthEntries};
if(typeof module!=="undefined"&&module.exports)module.exports=FFNP;else root.FFNP=FFNP;
})(typeof window!=="undefined"?window:globalThis);
