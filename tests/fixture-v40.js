/* Données de test v40 : l'état du Sheet au 04.12.2026 (avant migration), en petit mais aux bons effectifs.
   74 fiches : 28 nageurs de l'admin (Elite / Espoir, anciennes valeurs) + 46 importés de l'appli d'engagements (31 Futura, 15 Kids 10, mine:false).
   71 meilleurs temps (27 swimrankings, 44 engagements), courses, tests, notes, favoris, une feuille de route en cours. */
"use strict";
const sl=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const FIRST=["Léa","Noah","Emma","Liam","Zoé","Luca","Chloé","Nino","Mia","Elio","Inès","Théo","Lina","Malo","Jade","Axel","Lou","Sacha","Iris","Gabin"];
const LAST=["Abbet","Berset","Cuénod","Dubois","Egger","Favre","Gilliéron","Hug","Imhof","Jaquet","Kohler","Lambert","Monnier","Nicolet","Oguey","Perrin","Quartier","Rochat","Savary","Tschopp","Ulrich","Vuille","Wenger","Yerly","Zbinden"];
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
module.exports=function fixture(){
  const today=new Date(),T=iso(today),T1=iso(new Date(today.getTime()+864e5));
  const athletes={},pb={},swims={},key=(f,l)=>sl(l)+"-"+sl(f);
  let n=0;const mk=(group,extra)=>{const f=FIRST[n%FIRST.length],l=LAST[n%LAST.length]+(n>=LAST.length?" "+String.fromCharCode(65+Math.floor(n/LAST.length)):"");n++;
    const k=key(f,l);athletes[k]={first:f,last:l,birth:`${2008+n%8}-03-1${n%9}`,gender:n%2?"M":"F",group,...extra};return k};
  const admin=[],club=[];
  for(let i=0;i<16;i++)admin.push(mk("Elite",{mine:true,swrid:String(4000000+i)}));
  for(let i=0;i<12;i++)admin.push(mk("Espoir",i%2?{swrid:String(4100000+i)}:{mine:true}));
  for(let i=0;i<31;i++)club.push(mk("Futura",{mine:false,source:"engagements",license:"L"+(100+i)}));
  for(let i=0;i<15;i++)club.push(mk("Kids 10",{mine:false,source:"engagements",license:"L"+(200+i)}));
  admin.slice(0,27).forEach((k,i)=>pb[k]={athlete:k,swrid:athletes[k].swrid||"",fetched:"2026-11-20",rows:[{d:50,s:"FREE",c:"SCM",t:2600+i*20,date:"2025-12-14",city:"Genève"},{d:100,s:"BACK",c:"LCM",t:6500+i*30,date:"2026-07-05",city:"Bâle"}]});
  club.slice(0,44).forEach((k,i)=>pb[k]={athlete:k,source:"engagements",rows:[{d:50,s:"FREE",c:"SCM",t:3100+i*15,date:"2026-10-12",meet:"Meeting de Renens"},{d:50,s:"BACK",c:"SCM",t:3600+i*15,date:"2026-11-09",meet:"Coupe Vaudoise"},{d:100,s:"BACK",c:"SCM",t:8000+i*20,date:"2026-11-09",meet:"Coupe Vaudoise"}]});
  const meetA={key:"2026-10-18-lausanne",name:"Meeting d'automne",city:"Lausanne",course:"SCM",date:"2026-10-18"};
  admin.slice(0,20).forEach((k,i)=>swims[k+"__"+meetA.key]={athlete:k,meet:meetA,results:[
    {d:50,s:"FREE",r:"TIM",c:"SCM",date:meetA.date,t:2550+i*25,p:600-i*5,st:"",sp:[]},
    {d:100,s:"FREE",r:"PRE",c:"SCM",date:meetA.date,t:5600+i*40,p:580-i*5,st:"",sp:[[50,2700+i*20]]}]});
  club.slice(0,6).forEach((k,i)=>swims[k+"__"+meetA.key]={athlete:k,meet:meetA,results:[{d:50,s:"FREE",r:"TIM",c:"SCM",date:meetA.date,t:3050+i*25,p:400,st:"",sp:[]}]});
  const tests={
    "2026-11-03__s25":{date:"2026-11-03",type:"s25",course:"SCM",note:"",entries:Object.fromEntries(admin.slice(0,10).map((k,i)=>[k,{FREE_eau:1300+i*10,FREE_plot:1250+i*10}]))},
    "2026-11-24__t400":{date:"2026-11-24",type:"t400",course:"SCM",note:"",entries:Object.fromEntries(admin.slice(0,8).map((k,i)=>[k,{r1:28000+i*100,r2:27800+i*100,r3:27500+i*100,r4:27000+i*100}]))}};
  const mKey=T+"-lausanne",ev=[{id:"1",n:1,d:50,s:"FREE",rc:1,relay:false,r:"TIM",g:"X",date:T,sess:1,time:"09:00",c:"SCM"},
    {id:"2",n:2,d:100,s:"BACK",rc:1,relay:false,r:"TIM",g:"X",date:T,sess:1,time:"09:30",c:"SCM"},
    {id:"3",n:3,d:50,s:"FREE",rc:4,relay:true,r:"TIM",g:"X",date:T1,sess:2,time:"15:00",c:"SCM"}];
  const ent=(k,evId,lane)=>({a:k,first:athletes[k].first,last:athletes[k].last,ev:evId,et:3000,ec:"SCM",heat:1,lane,st:""});
  const meets={[mKey]:{info:{key:mKey,name:"Championnats vaudois",city:"Lausanne",course:"SCM",start:T,end:T1},
    sessions:[{n:1,date:T,warm:"08:00",time:"09:00",c:"SCM"},{n:2,date:T1,warm:"14:00",time:"15:00",c:"SCM"}],events:ev,
    entries:[ent(admin[0],"1",3),ent(admin[1],"1",4),ent(admin[16],"2",5),ent(club[0],"1",2),ent(club[1],"2",6),
      {a:"hors-carnet-ana",first:"Ana",last:"Hors-Carnet",ev:"1",et:3200,ec:"SCM",heat:2,lane:1,st:""},
      {relay:true,team:"Lausanne Aquatique 1",ev:"3",et:12000,heat:1,lane:4,legs:admin.slice(0,4).map((k,i)=>({pos:i+1,a:k,first:athletes[k].first,last:athletes[k].last}))}],
    imported:"2026-12-01T10:00:00.000Z"}};
  const nid=(k,e)=>`${k}__${e.date}__${e.d}-${e.s}`;
  const notes={[nid(admin[0],ev[0])]:{a:admin[0],date:T,d:50,s:"FREE",r:"TIM",ev:"1",meet:{key:mKey,name:"Championnats vaudois",city:"Lausanne",course:"SCM"},tags:{dep:1},text:"Départ réactif"},
    [`${admin[2]}__${meetA.date}__50-FREE`]:{a:admin[2],date:meetA.date,d:50,s:"FREE",r:"TIM",meet:meetA,tags:{vir:-1},text:"Virage lent"},
    [`${admin[3]}__${meetA.date}__100-FREE`]:{a:admin[3],date:meetA.date,d:100,s:"FREE",r:"PRE",meet:meetA,tags:{},text:"Bien géré"}};
  const follow={favs:{list:{"5551234":{n:"Rivale Martin",club:"Genève Natation",swrid:"5551234",yob:"2010"}}}};
  const meetx={[mKey]:{dns:{},fin:{},t:{}}};
  return{today:T,tomorrow:T1,admin,club,athletes,data:{athletes,pb,swims,tests,meets,meetx,notes,follow}};
};
