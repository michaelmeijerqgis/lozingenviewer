/* Numerieke signalering aan de meegeleverde referentietabel; geen juridische normselectie. */
(function(){
"use strict";
const LABELS={bodem:"Bodem",riool:"Riool",ondiep:"Streefwaarde ondiep",diep:"Streefwaarde diep",algemeen:"Streefwaarde algemeen",hhnk:"HHNK (Excel)"};
const KEYS=Object.keys(LABELS);
const STATES={above:"Hoger dan waarde",uncertain:"Onzekere vergelijking",limit_high:"Niet aangetoond – rapportagegrens boven toetswaarde",censored:"Niet aangetoond – rapportagegrens op of onder toetswaarde",below:"Niet hoger",not_comparable:"Niet vergelijkbaar",not_set:"Geen waarde"};
let definitions=null,byKey=new Map(),error=false;
function setData(data){if(!data||!Array.isArray(data.rows)||!data.mapping)throw Error("Ongeldige toetswaardentabel");definitions=data;byKey=new Map(data.rows.map(r=>[r.key,r]));error=false}
async function load(){try{const r=await fetch("data/toetswaarden.json?v=05");if(!r.ok)throw Error("HTTP "+r.status);setData(await r.json());}catch(e){error=true;console.error("Toetswaarden",e)}}
const display=v=>Number(v).toLocaleString("nl-NL",{maximumSignificantDigits:14});
function unitParts(unit){
 const m=String(unit||"").toLowerCase().replace(/μ|µ/g,"u").replace(/\s/g,"").match(/^(ng|ug|mg|g)\/l(?:[-–](n|p|cl))?$/);
 return m?{factor:{ng:.001,ug:1,mg:1000,g:1000000}[m[1]],basis:m[2]||""}:null;
}
function asNumber(s){if(s==null||String(s).trim()==="")return null;const n=Number(String(s).replace(",","."));return Number.isFinite(n)&&n>=0?n:null;}
function actualBasis(row,u,key){
 if(u.basis)return u.basis;
 if(row.parameter==="290"||row.parameter==="1269"||row.condition==="357")return "n";
 if(row.condition==="387"||row.parameter==="4188")return "p";
 if(row.condition==="133")return "cl";
 return "";
}
function valueInUnit(row,ref,key){
 const source=unitParts(row.unit),dest=unitParts(ref.unit),v=asNumber(row.value);
 if(v===null||!source||!dest)return null;
 const basis=actualBasis(row,source,key);
 if(basis!==dest.basis)return null;
 // Geen impliciete omrekening van ion naar element of opgeloste fractie naar totaal.
 return v*source.factor/dest.factor;
}
const isDepth=k=>k==="ondiep"||k==="diep";
const isStreef=k=>isDepth(k)||k==="algemeen";
// De historische meetdiepte is leidend, niet de dieptekeuze voor ingevoerde analyses.
// NAP/peilbuisreferentie kan niet zonder betrouwbare omzetting als m-mv worden gelezen.
function depthSelection(row,ctx){
 const historical=!!(row.broId||row.filterId||row.filter||row.reference||row.upper!=null||row.lower!=null);
 if(!historical)return {kind:isDepth(ctx?.depth)?ctx.depth:"both",reason:"Geen eenduidige diepte voor deze ingevoerde meting."};
 const a=asNumber(row.upper),b=asNumber(row.lower);
 if(a!=null&&b!=null&&b>a&&/^m$/i.test(String(row.filterUnit||"").trim())&&/^maaiveld$/i.test(String(row.reference||"").trim())){
  if(b<=10)return {kind:"ondiep",reason:""};
  if(a>=10)return {kind:"diep",reason:""};
  return {kind:"both",reason:"Filter ligt aan weerszijden van 10 m-mv."};
 }
 return {kind:"both",reason:"Filterdiepte t.o.v. maaiveld niet eenduidig."};
}
function relevant(k,ctx,depth){
 if(k==="algemeen")return true;
 if(isDepth(k))return depth.kind==="both"||depth.kind===k;
 if(ctx?.route==="unknown"||!ctx?.route)return true;
 return k==="bodem"?ctx.route==="bod":k==="riool"?["hem","vuil"].includes(ctx.route):k==="hhnk"?["opp","hem"].includes(ctx.route):false;
}
function addReason(item,message){const previous=String(item.reason||"").trim();item.reason=previous?previous+(/[.!?]$/.test(previous)?" ":". ")+message:message;}
function qualifyUnknownDepth(tests,depth){
 if(depth.kind!=="both")return;
 const t=tests.filter(x=>isDepth(x.key)&&x.relevant);
 const states=t.map(x=>x.state),complete=t.length===2&&t.every(x=>!["not_comparable","not_set"].includes(x.state));
 const definitive=x=>["above","below","censored"].includes(x.state);
 const agrees=complete&&(states.every(s=>s==="above")||states.every(s=>["below","censored"].includes(s)));
 for(const x of t){
  if(definitive(x)&&!agrees&&(x.state==="above"||!complete)){
   const scenario=x.state==="above"?"Boven deze streefwaarde":x.state==="censored"?"Niet aangetoond bij deze streefwaarde":"Niet hoger dan deze streefwaarde";
   x.state="uncertain";addReason(x,scenario+"; toepasselijke diepte niet vastgesteld.");
  }
  addReason(x,depth.reason+(t.length<2?" Voor de andere diepte ontbreekt een streefwaarde.":" Beide diepten als scenario beoordeeld."));
 }
}
function evaluate(row,ctx){
 const mapping=definitions?.mapping[String(row.parameter)];const definition=mapping&&byKey.get(mapping.key);
 if(!definition)return {definition:null,tests:[],reason:error?"Toetswaardentabel niet geladen":definitions?"Geen eenduidige koppeling aan Excel-stof":"Toetswaarden worden geladen"};
 const tests=[],depth=depthSelection(row,ctx);
 for(const k of KEYS){const ref=definition.refs[k];if(!ref)continue;
  const item={key:k,label:LABELS[k],value:ref.value,unit:ref.unit,relevant:relevant(k,ctx,depth),state:"not_comparable",reason:""};
  const dissolved=String(row.condition)==="9",dissolvedMetalStreef=dissolved&&definition.category==="Metalen"&&isStreef(k);
  const basisAllowed=["8","357","387","133"].includes(String(row.condition))||dissolvedMetalStreef;
  if(row.review==="ja")item.reason="BRO-registratie in onderzoek";
  else if(row.quantity!=="massaConcentratie"||row.type!=="Laboratorium")item.reason="Geen laboratorium-massaconcentratie";
  else if(!basisAllowed)item.reason=dissolved&&!isStreef(k)?"Opgeloste fractie: niet automatisch gelijkgesteld aan de vereiste fractie voor emissie/advies.":"Hoedanigheid niet gelijkgesteld aan de referentie";
  else{
   const v=valueInUnit(row,ref,definition.key);
   if(v==null)item.reason="Geen vergelijkbare waarde/eenheid of elementbasis";
   else if(mapping.approximate){item.state="uncertain";item.reason="Gerapporteerde 0,7-som; geen exact gemeten concentratie";}
   else if(row.limit==="LT"){const high=v>ref.value+Math.max(1e-14,Math.abs(ref.value)*1e-12);item.state=high?"limit_high":"censored";item.reason=high?"Geen aangetoonde overschrijding; werkelijke concentratie niet bepaalbaar t.o.v. toetswaarde":"Geen aangetoonde overschrijding van deze referentie";}
   else if(row.limit==="GT"){item.state=v>=ref.value?"above":"uncertain";item.reason="Ondergrens van concentratie";}
   else if(!row.limit||row.limit==="EQ"){item.state=v>ref.value+Math.max(1e-14,Math.abs(ref.value)*1e-12)?"above":"below";}
   else item.reason="Onbekend grenssymbool";
   if(v!=null)item.converted=v;
   if(dissolvedMetalStreef)addReason(item,"Opgeloste metaalfractie.");
  }
  tests.push(item);
 }
 qualifyUnknownDepth(tests,depth);
 return {definition,tests,reason:tests.length?"":"Geen ingevulde referentiewaarde",depth};
}
function severity(e,onlyRelevant=true){const t=e.tests.filter(x=>!onlyRelevant||x.relevant);return t.some(x=>x.state==="above")?"above":t.some(x=>x.state==="uncertain")?"uncertain":t.some(x=>x.state==="limit_high")?"limit_high":t.some(x=>["below","censored"].includes(x.state))?"below":"not_comparable";}
function summarize(rows,ctx){const counts={above:0,uncertain:0,limit_high:0,below:0,not_comparable:0};const anomalous=new Set();for(const r of rows){const e=evaluate(r,ctx),s=severity(e);counts[s]++;if(s==="above")anomalous.add(e.definition?.name||r.substance)}return {...counts,anomalous:[...anomalous]};}
function csvColumns(row,ctx){const all=evaluate(row,ctx);const out={excel_stof:all.definition?.name||"",excel_rij:all.definition?.row||"",excel_koppeling:all.reason};for(const k of KEYS){const x=all.tests.find(t=>t.key===k);out[k+"_waarde"]=x?x.value:"";out[k+"_eenheid"]=x?.unit||"";out[k+"_signaal"]=x?STATES[x.state]+(x.reason?" – "+x.reason:""):"";out[k+"_relevant"]=x?(x.relevant?"ja":"nee"):"";}return out;}
window.ReferenceCheck={load,setData,evaluate,summarize,severity,csvColumns,display,labels:LABELS,states:STATES,keys:KEYS,depthSelection,get data(){return definitions},get error(){return error}};
})();

