/* Faux Apps Script : exécute le vrai backend/Code.gs dans Node, avec une feuille Google Sheets simulée (tableau de lignes).
   keys : { admin:"…", coach:"…" } remplacent les clés factices du fichier. Utilisé par les tests Node et Playwright. */
"use strict";
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const SRC=fs.readFileSync(path.join(__dirname,"..","backend","Code.gs"),"utf8");
function fakeSheet(){
  const rows=[];
  const width=()=>rows.reduce((m,r)=>Math.max(m,r.length),0);
  const sheet={rows,writes:0,
    getLastRow:()=>{let n=rows.length;while(n&&rows[n-1].every(v=>v===""||v==null))n--;return n},
    getLastColumn:()=>width(),
    setFrozenRows(){},
    deleteRow(r){rows.splice(r-1,1)},
    getRange(r,c,nr,nc){if(typeof r==="string")return{setNumberFormat(){return this}};nr=nr||1;nc=nc||1;
      const R={setNumberFormat(){return R},
        getValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>{const row=rows[r-1+i]||[];const v=row[c-1+j];return v==null?"":v})),
        setValues(v){sheet.writes++;v.forEach((line,i)=>{const row=rows[r-1+i]||(rows[r-1+i]=[]);line.forEach((x,j)=>{while(row.length<c-1+j)row.push("");row[c-1+j]=String(x)})});
          for(let i=0;i<rows.length;i++)if(!rows[i])rows[i]=[];return R},
        clearContent(){for(let i=0;i<nr;i++){const row=rows[r-1+i];if(row)for(let j=0;j<nc;j++)if(c-1+j<row.length)row[c-1+j]=""}return R}};
      return R}};
  return sheet}
module.exports=function fakeGas(keys){
  keys=keys||{admin:"cle-admin",coach:"cle-coach"};
  const code=SRC.replace("'CLE-ADMIN'",JSON.stringify(keys.admin)).replace("'CLE-COACH'",JSON.stringify(keys.coach));
  let sheet=null;
  const ss={getSheetByName:n=>n==="docs"?sheet:null,insertSheet:()=>(sheet=fakeSheet())};
  const text=t=>({t,setMimeType(){return this}});
  const ctx={console,Date,JSON,Math,String,Number,Object,Array,
    SpreadsheetApp:{getActiveSpreadsheet:()=>ss},
    ContentService:{createTextOutput:text,MimeType:{JSON:"json"}},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    Logger:{log(){}},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
    /* Réseau simulé : api.fetch(url) rend le texte d'une page (relais liveffn, World Aquatics), sinon « pas de réseau ». */
    UrlFetchApp:{fetch(u){const t=api.fetch&&api.fetch(u);if(t==null)throw new Error("pas de réseau");return{getResponseCode:()=>200,getContentText:()=>t}}},
    Utilities:{DigestAlgorithm:{MD5:"md5"},computeDigest:(a,s)=>[...require("node:crypto").createHash(a).update(s).digest()],base64EncodeWebSafe:b=>Buffer.from(b).toString("base64url")}};
  vm.createContext(ctx);vm.runInContext(code+"\n;this.__=({doGet,doPost,migrate_,migrerV40,sheet_});",ctx,{filename:"Code.gs"});
  const G=ctx.__;G.sheet_();
  const api={fetch:null,
    get:params=>JSON.parse(G.doGet({parameter:params}).t),
    post:body=>JSON.parse(G.doPost({postData:{contents:JSON.stringify(body)}}).t),
    migrate:()=>JSON.parse(JSON.stringify(G.migrerV40())),
    rows:()=>sheet.rows.slice(1).filter(r=>r[0]).map(r=>({c:r[0],id:r[1],maj:r[2],del:r[3],json:r.slice(4).join("")})),
    /* Écrit directement une ligne (état d'avant v40, comme le Sheet actuel). */
    seed(c,id,data,maj){sheet.rows.push([c,id,String(maj||Date.now()),"",JSON.stringify(data)])},
    sheet:()=>sheet};
  return api;
};
