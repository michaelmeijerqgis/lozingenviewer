/* Stoffenvracht over het opgegeven lozingsvolume. Geen schatting van een
 * feitelijk gemeten totaal uit historische grondwatermonsters. */
(()=>{
"use strict";
const factors={ng:1e-9,ug:1e-6,mg:1e-3,g:1}; // kg/m³ per ng/l, µg/l, mg/l, g/l
const numeric=v=>{if(v===null||v===undefined||typeof v==="string"&&!v.trim())return null;const n=Number(String(v).trim().replace(",","."));return Number.isFinite(n)&&n>=0?n:null;};
const nf=n=>Number.isFinite(n)?n.toLocaleString("nl-NL",{maximumSignificantDigits:4}):"Onbekend";
const massText=(kg)=>{if(!Number.isFinite(kg)||kg<0)return "Niet berekend";if(kg===0)return "0 g";if(kg>=1)return nf(kg)+" kg";if(kg>=.001)return nf(kg*1000)+" g";if(kg>=.000001)return nf(kg*1e6)+" mg";if(kg>=1e-9)return nf(kg*1e9)+" µg";return kg.toExponential(3)+" kg";};
function volume(flow,hours){const q=numeric(flow),t=numeric(hours);return q!==null&&t!==null&&Number.isFinite(q*t)?q*t:null;}
function normalize(row){
 const unit=String(row.unit||"").trim().toLowerCase().replace(/μ|µ/g,"u").replace(/\s+/g,"");
 const m=unit.match(/^(ng|ug|mg|g)\/l(?:-(n|p|cl))?$/),v=numeric(row.value),limit=String(row.limit||"").toUpperCase();
 if(!m||v===null||!["","EQ","LT","GT"].includes(limit)||!Number.isFinite(v*factors[m[1]]))return null;
 const condition=String(row.condition??"").trim(),conditionBasis=({"357":"n","387":"p","133":"cl"})[condition]||"";
 if(m[2]&&conditionBasis&&m[2]!==conditionBasis)return null;
 const suffix=m[2]||conditionBasis,basis=suffix==="cl"?"Cl":suffix.toUpperCase();
 // A mass result reported 'as N/P/Cl' is not necessarily the mass of the full compound.
 return {kgM3:v*factors[m[1]],mgL:v*factors[m[1]]*1000,limit:limit==="EQ"?"":limit,basis,condition,parameter:String(row.parameter||"").trim(),label:row.name||row.substance||"Parameter "+(row.parameter||"onbekend"),conditionLabel:row.conditionLabel||({"8":"Totaal","357":"Als N","387":"Als P","133":"Als Cl"})[condition]||(condition?"Hoedanigheid "+condition:"Hoedanigheid onbekend"),row};
}
function suffix(a){return a.basis?" als "+a.basis:"";}
function groups(rows){
 const map=new Map();let skipped=0;for(const row of rows){const a=normalize(row);if(!a||!a.parameter){skipped++;continue;}
  // Different chemical parameters, fractions and reported element bases must never be merged.
  const key=JSON.stringify([a.parameter,a.condition,a.basis]);if(!map.has(key))map.set(key,[]);map.get(key).push(a);}
 return {items:[...map.values()].sort((a,b)=>a[0].label.localeCompare(b[0].label,"nl")||a[0].conditionLabel.localeCompare(b[0].conditionLabel,"nl")),skipped};
}
function formatConcentration(a,mgL,sign=""){return sign+nf(mgL)+" mg/l"+suffix(a);}
function single(row,flow,hours){const a=normalize(row),v=volume(flow,hours);if(!a||v===null||!Number.isFinite(a.kgM3*v))return "Niet berekend";if(v===0)return "0 g"+suffix(a);return (a.limit==="LT"?"< ":a.limit==="GT"?"> ":"")+massText(a.kgM3*v)+suffix(a);}
function actualGroup(items,v){
 const a=items[0],lt=items.filter(x=>x.limit==="LT"),gt=items.filter(x=>x.limit==="GT"),lowest=Math.min(...items.map(x=>x.limit==="LT"?0:x.mgL)),high=gt.length?null:Math.max(...items.map(x=>x.mgL));
 const lowKg=v===null?null:lowest*v/1000,highKg=v===0?0:v===null||high===null?null:high*v/1000;
 let concentration,mass,method;
 if(lt.length===items.length){concentration=formatConcentration(a,high,"< ");mass=highKg===null?"Niet berekend":"< "+massText(highKg)+suffix(a);method="Alle waarden onder rapportagegrens; hoogste rapportagegrens als indicatieve bovengrens.";}
 else if(gt.length===items.length){concentration=formatConcentration(a,lowest,"> ");mass=lowKg===null?"Niet berekend":"> "+massText(lowKg)+suffix(a);method="Alle waarden als ondergrens gerapporteerd; bovengrens onbekend.";}
 else if(gt.length){concentration=formatConcentration(a,lowest)+" tot onbekend";mass=lowKg===null?"Niet berekend":massText(lowKg)+suffix(a)+" tot onbekend";method="Meerdere monsters; ten minste één gerapporteerde ondergrens. Geen bovengrens berekenbaar.";}
 else if(!lt.length&&lowest===high){concentration=formatConcentration(a,lowest);mass=lowKg===null?"Niet berekend":massText(lowKg)+suffix(a);method=items.length===1?"Eén ingevoerd monster; constant over hele duur aangenomen.":"Gelijke concentraties; constant over hele duur aangenomen.";}
 else {concentration=nf(lowest)+"–"+nf(high)+" mg/l"+suffix(a);mass=lowKg===null||highKg===null?"Niet berekend":massText(lowKg)+" – "+massText(highKg)+suffix(a);method="Scenario-bandbreedte over ingevoerde monsters"+(lt.length?"; waarden onder rapportagegrens als 0 tot grens meegenomen.":".");}
 if(v===0){mass="0 g"+suffix(a);}
 return {name:a.label,parameter:a.parameter,condition:a.conditionLabel,basis:a.basis||"stof",count:items.length,concentration,mass,lowKg,highKg,lowMgL:lowest,highMgL:high,method,source:[...new Set(items.map(x=>[x.row.sample,x.row.date].filter(Boolean).join(" / ")).filter(Boolean))].join(" | ")||"Monster-ID / datum niet opgegeven"};
}
function historicalGroup(items,v){
 const sorted=items.slice().sort((a,b)=>b.kgM3-a.kgM3||Number(b.limit==="GT")-Number(a.limit==="GT")),a=sorted[0],sign=a.limit==="GT"?"> ":"",kg=v===null?null:a.kgM3*v,anyGt=items.some(x=>x.limit==="GT");
 return {name:a.label,parameter:a.parameter,condition:a.conditionLabel,basis:a.basis||"stof",count:items.length,concentration:formatConcentration(a,a.mgL,sign),mass:kg===null?"Niet berekend":(v===0?"0 g":sign+massText(kg))+suffix(a),scenarioKg:kg,scenarioMgL:a.mgL,limit:a.limit,method:"Hoogste gerapporteerde waarde met aangetoonde referentieoverschrijding."+ (anyGt?" Ondergrens(en) aanwezig; werkelijke maximumconcentratie onbekend.":""),source:[a.row.well,a.row.filter,a.row.date,a.row.broId].filter(Boolean).join(" / ")||"Bron niet vermeld"};
}
function calculate({flow,hours,actual=[],area={},context={},checks=()=>[]}){
 const v=volume(flow,hours),a=groups(actual),historical=[];
 // Only historical mass-concentration lab measurements with a demonstrated
 // reference exceedance. Reporting-limit-only signals are never treated as detected concentrations.
 for(const row of area.rows||[]){if(row.type!=="Laboratorium"||row.review==="ja"||String(row.limit||"").toUpperCase()==="LT"||!checks(row,context).some(t=>t.state==="above"))continue;historical.push(row);}
 const h=groups(historical);
 return {volume:v,actual:a.items.map(items=>actualGroup(items,v)),historical:h.items.map(items=>historicalGroup(items,v)),skippedActual:a.skipped,skippedHistorical:h.skipped,sourceComplete:!!area.complete};
}
window.MassLoad={normalize,volume,single,calculate,massText,nf};
})();
