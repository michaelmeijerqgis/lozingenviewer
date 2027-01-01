/* Gedeelde signalering voor toetskaart, PDF en overschrijdingstabel. */
(function(){
"use strict";
const coord=q=>Array.isArray(q)&&q.length>=2&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
const COLORS={above:"#ba392f",uncertain:"#c48318",limit_high:"#557b9b",below:"#157d78",none:"#829295"};
const LABELS={above:"Hoger dan referentie",uncertain:"Overige onzekere vergelijking",limit_high:"Niet aangetoond; rapportagegrens boven toetswaarde",below:"Geen hogere waarde aangetroffen",none:"Geen vergelijkbare meting"};
const key=r=>[r.source||"SAD",r.broId||"",r.wellId||r.well||"",r.wellId?"":coord(r.xy)?r.xy.slice(0,2).map(n=>n.toFixed(7)).join(","):""].join("|");
function measure(r){return (r.limit==="LT"?"< ":r.limit==="GT"?"> ":r.limit&&r.limit!=="EQ"?r.limit+" ":"")+(r.value!==""&&r.value!=null?String(r.value).replace(".",","):"Onbekend")+(r.unit?" "+String(r.unit).replace(/^ug\/l(?=$|[-–])/i,"µg/l"):"");}
function checks(r,ctx){
 const ref=window.ReferenceCheck,tests=ref?.evaluate(r,ctx).tests||[];
 const out=tests.filter(t=>t.relevant).map(t=>({key:t.key,state:t.state,reference:t.label,value:ref.display(t.value)+" "+t.unit,reason:t.reason||""}));
 const o=r.officialComparison;if(o)out.push({key:"official",state:o.state==="not-above"?"below":o.state,reference:"HHNK tabel 3.1/3.2"+(o.indicative?" (saneringsreferentie)":""),value:o.reference,reason:o.reason|| (o.state==="limit_high"?"Rapportagegrens boven toetswaarde; geen aangetoonde overschrijding":o.state==="uncertain"?"Ondergrens concentratie":"")});
 return out;
}
function build(points,rows,ctx){
 const seen=new Map();
 function ensure(p){const k=key(p);if(!seen.has(k))seen.set(k,{...p,key:k,xy:coord(p.xy)?p.xy.slice(0,2):null,rows:[],above:[],uncertain:[],limit_high:[],count:0,comparable:0,state:"none"});const w=seen.get(k);if(!w.xy&&coord(p.xy))w.xy=p.xy.slice(0,2);return w;}
 for(const p of points||[])ensure(p);
 for(const r of rows||[]){const w=ensure(r);const tests=checks(r,ctx);w.rows.push(r);w.count++;if(tests.some(t=>["above","below","censored","uncertain","limit_high"].includes(t.state)))w.comparable++;
 for(const t of tests.filter(t=>["above","uncertain","limit_high"].includes(t.state))){w[t.state].push({r,t});}}
 const wells=[...seen.values()].sort((a,b)=>String(a.source||"SAD").localeCompare(String(b.source||"SAD"))||String(a.broId||"").localeCompare(String(b.broId||""))||String(a.well||"").localeCompare(String(b.well||""),undefined,{numeric:true})||a.key.localeCompare(b.key));
 let n=0,g=0;for(const w of wells){w.code=w.source==="GMW"?"G"+String(++g).padStart(2,"0"):"P"+String(++n).padStart(2,"0");w.state=w.above.length?"above":w.uncertain.length?"uncertain":w.limit_high.length?"limit_high":w.comparable?"below":"none";w.substances=[...new Set(w.above.map(a=>a.r.substance))];w.uncertainSubstances=[...new Set(w.uncertain.map(a=>a.r.substance))];w.limitHighSubstances=[...new Set(w.limit_high.map(a=>a.r.substance))];}
 return wells;
}
function filterLabel(r){
 if(!r.upper&&!r.lower)return "";
 const interval=[r.upper,r.lower].map(v=>v==null||v===""?"?":String(v).replace(".",",")).join("–");
 const unit=r.filterUnit||"m",reference=r.reference||"";
 return interval+" "+(/^m$/i.test(unit)&&/^maaiveld$/i.test(reference)?"m-mv":unit+(reference?" "+reference:""));
}
function table(wells,state){return wells.flatMap(w=>(w[state]||[]).map(a=>({well:w.code+" · "+(w.well||w.broId||"Onbekend")+(w.insideArea===false?" (buffer: "+w.distanceM+" m)":"") ,wellKey:w.key,broId:w.broId||"",substance:a.r.substance,value:measure(a.r),reference:a.t.reference,key:a.t.key,threshold:a.t.value,date:a.r.date||"Onbekend",sample:a.r.sample||"",filter:filterLabel(a.r),reason:a.t.reason||""})));}
window.WellReport={build,table,checks,measure,COLORS,LABELS,key};
})();

