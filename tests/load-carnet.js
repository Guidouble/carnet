/* Charge carnet.js dans Node, sans navigateur : une fausse page (tout élément, tout appel répond sans rien faire) suffit
   pour que le script s'exécute. Seuls les calculs sont testés, pas l'affichage. */
"use strict";
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const ROOT=path.join(__dirname,"..");
function stub(){const f=function(){};const p=new Proxy(f,{get:(t,k)=>k===Symbol.toPrimitive?()=>"":k==="then"?undefined:k==="length"?0:p,set:()=>true,apply:()=>p,construct:()=>p});return p}
/* role : profil renvoyé par Store.profile() ("admin" par défaut, "coach" pour un entraîneur). */
module.exports=function loadCarnet(role){
  const A=stub(),mem=new Map(),prof={role:role||"admin",coach:role==="coach"?"cylia":"gj"};
  const store=new Proxy(A,{get:(t,k)=>k==="profile"?()=>prof:A[k]});
  const ctx={console,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},queueMicrotask(){},
    localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)},
    document:A,navigator:A,location:{hash:"",href:"http://localhost/",search:""},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
    Store:store,SYNC:A,SUIVI:A,LIVE:A,JSZip:A,fetch:async()=>{throw new Error("hors ligne")},CU:require(path.join(ROOT,"common.js"))};
  ctx.window=ctx.self=ctx.globalThis=ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT,"carnet.js"),"utf8"),ctx,{filename:"carnet.js"});
  /* Les const du script ne sont pas des propriétés globales : on les lit par une seconde exécution dans le même contexte. */
  return vm.runInContext("({S,BASE,aquaPts,toCs,valid,racesOf,bests,splitBests,pbBests,mppOf,resultOf,fmt,rosterList,grpOf,ELITE,ESPOIR,myKeys,isAdmin,entryMine,T,parseTime,parseField,paliers,statusOf,status600,lastPairs,cmp25,profilePairs,testRoster,segs600,done600,spreadSeg,spread600,range100,repCalc,shortName})",ctx)};
