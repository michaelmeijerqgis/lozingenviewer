/* Shared interpretation for the short/technical reports and the viewer.
 * An attention signal is not a decision, an observed plume, or an assessment of absence. */
(()=>{
"use strict";
const W=()=>window.WellReport;
const uniq=a=>[...new Set(a.filter(Boolean))];
const num=v=>v===""||v==null?null:Number(v);
const fmt=v=>Number.isFinite(v)?v.toLocaleString("nl-NL",{maximumSignificantDigits:3}):"–";
const coord=p=>Array.isArray(p)&&p.slice(0,2).length===2&&p.slice(0,2).every(Number.isFinite);
const categories=[
 {label:"Emissiereferentie",title:"Overschrijding van emissiegrenswaarde",keys:["bodem","riool","official"],note:"Historische vergelijking met routegebonden emissiereferenties; opgeloste fracties worden niet automatisch gelijkgesteld aan de vereiste emissiefractie. Juridische toepasselijkheid afzonderlijk controleren."},
 {label:"HHNK-advies",title:"Overschrijding van HHNK-advies",keys:["hhnk"],note:"Aangeleverde HHNK-adviesreferenties, vooral relevant voor schoonwaterriool; geen zelfstandige wettelijke emissiegrens. Opgeloste fracties worden niet automatisch gelijkgesteld aan de adviesreferentie."},
 {label:"Streefwaarde",title:"Overschrijding van streefwaarde",keys:["ondiep","diep","algemeen"],note:"Signaal voor grondwaterkwaliteit; geen emissiegrens. Opgeloste metaalfracties worden meegenomen. Bij historische metingen bepaalt de filterstelling t.o.v. maaiveld de ondiepe of diepe streefwaarde."}
];
const filterKey=r=>[W().key(r),r.filterId||r.filter||"",r.upper??"",r.lower??"",r.reference||"",r.filterUnit||""].join("|");
function distanceLabel(r){
 if(r.insideArea===true)return "Binnen werkgebied";
 if(r.insideArea===false&&Number.isFinite(num(r.distanceM)))return fmt(num(r.distanceM))+" m buiten gebied";
 return "Afstand niet vastgesteld";
}
function depthLabel(r){return r.upper!==""&&r.upper!=null&&r.lower!==""&&r.lower!=null&&r.reference?String(r.upper).replace(".",",")+"–"+String(r.lower).replace(".",",")+" "+(r.reference==="maaiveld"&&(!r.filterUnit||r.filterUnit==="m")?"m-mv":(r.filterUnit||"m")+" "+r.reference):"Onbekend";}
function travel(v,h){h=num(h);if(!v||!Number.isFinite(h)||h<=0||![v.low,v.mid,v.high].every(Number.isFinite))return null;return {low:v.low*h/24,mid:v.mid*h/24,high:v.high*h/24};}
const distanceText=(v,h)=>{const a=travel(v,h);return a?fmt(a.mid)+" m ("+fmt(a.low)+"–"+fmt(a.high)+")":"Niet berekend";};
const range=(min,max,suffix)=>fmt(min)+(Math.abs(min-max)<1e-10?"":"–"+fmt(max))+" "+suffix;
function flowOverview(t,h){
 const available=t&&!t.pending?(t.scenarios||[]).filter(s=>s.v&&[s.v.low,s.v.mid,s.v.high,s.top,s.bottom].every(Number.isFinite)):[];
 const matched=t?.targetKnown&&t.targetMaterial!=="discordant"?available.filter(s=>s.layer===t.targetLayer&&s.unit===t.targetUnit&&Number.isFinite(t.o?.top)&&Number.isFinite(t.o?.bottom)&&t.o.top<=s.top&&t.o.bottom>=s.bottom):[];
 const selected=matched.length===1,scenarios=selected?matched:available,vel=scenarios.map(s=>s.v),dist=vel.map(v=>travel(v,h)).filter(Boolean);
 const rows=[["Lozingsduur",Number.isFinite(num(h))&&num(h)>=0?fmt(num(h)/24)+" dagen ("+fmt(num(h))+" uur)":"Onbekend"],["Onttrekkingspakket",selected?"Modelkoppeling: "+matched[0].unit+" / WVP"+matched[0].layer:"Niet eenduidig gekoppeld aan een berekende laag"]];
 rows.push(["Ondiep / freatisch grondwater","Niet afzonderlijk vastgesteld met deze regionale berekening"]);
 if(vel.length){
  rows.push(["Diepte van berekende laag/lagen",fmt(Math.max(...scenarios.map(x=>x.top)))+" tot "+fmt(Math.min(...scenarios.map(x=>x.bottom)))+" m NAP"+(selected?" (gekoppelde modellaag)":" (regionale scenario's; niet bevestigd voor bemaling)")]);
  rows.push(["Natuurlijke snelheid",range(Math.min(...vel.map(v=>v.mid*365)),Math.max(...vel.map(v=>v.mid*365)),"m/jaar")+" (centrale schattingen)"]);
  rows.push(["Natuurlijke afstand in lozingsduur",dist.length?range(Math.min(...dist.map(d=>d.mid)),Math.max(...dist.map(d=>d.mid)),"m")+" (centrale schattingen)":"Niet berekend"]);
  rows.push(["Indicatieve bandbreedte afstand",dist.length?range(Math.min(...dist.map(d=>d.low)),Math.max(...dist.map(d=>d.high)),"m")+" (scenario's, geen betrouwbaarheidsinterval)":"Niet berekend"]);
 }else rows.push(["Natuurlijke snelheid en afstand","Niet vastgesteld"]);
 if(available.some(s=>s.materialFlag==="discordant"||window.TransportCheck?.materialFlag(s.material)==="discordant"))rows.push(["Controle bodemopbouw","Ten minste één REGIS-zandlaag heeft in GeoTOP alleen klei/organisch of kleiig materiaal. Model-K is niet de gemeten doorlatendheid van die grondsoort. Controleer lokale boorprofielen."]);
 return {selected,rows};
}
function drawdownText(d){
 if(!d)return "Niet berekend";
 return "Indicatieve afstand tot "+fmt(d.threshold)+" m verlaging: "+(d.radius<.01?"minder dan 0,01":fmt(d.radius))+" m vanaf de equivalente onttrekking ("+fmt(d.t)+" dagen; "+(d.mode==="unconfined"?"lineaire freatische benadering":"Theis, afgesloten pakket")+"). Geen invangzone of gemeten verlagingscontour.";
}
function locationText(w){return w.distance+(Number.isFinite(w.refDistance)?" · "+fmt(w.refDistance)+" m vanaf referentie":"");}
function naturalText(w){
 const model=w.unit?"WVP"+w.model+" / "+w.unit:"Pakket onbekend",bearing=Number.isFinite(w.angle)?(w.compass||Math.round(w.angle)+"°"):"Richting onbekend";
 const route=w.position?"; "+w.position:"";
 const time=w.time?(Number.isFinite(w.time.mid)?fmt(w.time.mid)+" dagen centraal; ":"")+fmt(w.time.min)+"–"+(w.time.max==null?"onbegrensd":fmt(w.time.max))+" dagen (water tot gebiedsgrens)":"Reistijd niet vastgesteld";
 return bearing+(Number.isFinite(w.angle)?" (LHM)":"")+route+" · "+model+" · "+time+(!w.linked&&w.reason?" · "+w.reason:"");
}
function wellAdvice(w){
 if(w.reason==="Registratie in onderzoek")return "Registratie in onderzoek: controleer de bron.";
 const contour=w.contourRelation?(w.contourRelation+(w.linked?" · zelfde modelpakket":" · pakketkoppeling onbekend")+(Number.isFinite(w.drawdown)?" · ca. "+fmt(w.drawdown)+" m berekende verlaging":"")):"Geen verlagingsscenario voor dit filter";
 const attention=w.distance==="Binnen werkgebied"||w.linked&&w.contourRelation?.startsWith("Binnen")?"Nader beoordelen: actuele kwaliteit en bemalingsadvies.":!w.linked?"Invloed niet uitgesloten; controleer filterdiepte.":w.time?"Natuurlijke aankomst mogelijk; invloed bemaling niet vastgesteld.":"Invloed bemaling niet uitgesloten.";
 return contour+". "+attention;
}
function summarize(data,wells){
 const area=data.area||{},rows=area.rows||[],ctx=data.context||{},wr=W();
 wells=wells||wr.build(area.points||[],rows,ctx);
 const over=wr.table(wells,"above"),perRow=rows.map(r=>({r,tests:wr.checks(r,ctx)})),tests=perRow.flatMap(x=>x.tests),certain=["above","below","censored"],comp=tests.filter(t=>certain.includes(t.state)),uncertain=tests.filter(t=>["limit_high","uncertain"].includes(t.state)),notComparable=tests.filter(t=>t.state==="not_comparable"),noReference=perRow.filter(x=>x.r.type==="Laboratorium"&&!x.tests.length).length;
 const groups=categories.map(g=>{
  const higher=over.filter(v=>g.keys.includes(v.key)),relevant=tests.filter(t=>g.keys.includes(t.key)),applicable=g.label!=="HHNK-advies"||["hem","opp","unknown"].includes(ctx.route);
  return {...g,higher,substances:uniq(higher.map(x=>x.substance)),wellCount:uniq(higher.map(x=>x.wellKey)).length,comparable:relevant.filter(t=>certain.includes(t.state)).length,uncertain:relevant.filter(t=>["limit_high","uncertain"].includes(t.state)).length,notComparable:relevant.filter(t=>t.state==="not_comparable").length,noReference:applicable?perRow.filter(x=>x.r.type==="Laboratorium"&&!x.tests.some(t=>g.keys.includes(t.key))).length:0,applicable};
 });
 const t=data.transport,linked=new Map((t&&!t.pending?t.wells||[]:[]).filter(w=>w.filterKey).map(w=>[w.filterKey,w])),filters=new Map();
 for(const w of wells)for(const {r,t:test} of w.above){const key=filterKey(r);if(!filters.has(key))filters.set(key,{key,well:w,source:r,substances:[],dates:[],tests:[]});const v=filters.get(key);v.substances.push(r.substance);v.dates.push(r.date);v.tests.push(test.key);}
 const details=[...filters.values()].map(v=>{
  const r=v.source,m=linked.get(v.key),date=uniq(v.dates).sort(),near=r.insideArea===true?"Binnen werkgebied":distanceLabel(r);
  let interpretation;
  if(r.review==="ja")interpretation="Deze registratie is in onderzoek; controleer de bron. Geen verspreidingsberekening.";
  else if(r.insideArea===true)interpretation="Overschrijding binnen het werkgebied; controleer filterdiepte en actuele kwaliteit. Beïnvloeding van de bemaling niet uitgesloten.";
  else if(!m||!m.linked)interpretation=(r.insideArea===false?"Historische overschrijding in de zoekbuffer;":"Historische overschrijding; afstand tot het werkgebied niet vastgesteld;")+" invloed op de bemaling niet uitgesloten. "+(!m?.angle&&m?.angle!==0?"Stroming op filterdiepte niet vastgesteld. ":"")+"Controleer onttrekkingsdiepte en actuele kwaliteit.";
  else if(m.time)interpretation="Indicatieve natuurlijke stroomlijn bereikt de gebiedsgrens. Reistijd betreft water, niet stoftransport of stroming tijdens bemaling.";
  else interpretation="Zelfde modelpakket; geen berekende natuurlijke aankomst bij de gebiedsgrens. Beïnvloeding door bemaling blijft mogelijk.";
  const reason=m?.reason||(r.review==="ja"?"Registratie in onderzoek":t?.pending?"Stromingsscreening nog niet afgerond":"Geen eenduidige stromingsscreening beschikbaar");
  return {code:v.well.code,well:v.well.well||r.well||"Onbekend",broId:r.broId,filter:r.filter||r.filterId||"Onbekend",depth:depthLabel(r),distance:near,dates:date.length?date[0]+(date.length>1?" t/m "+date.at(-1):""):"Onbekend",substances:uniq(v.substances).sort(),reason,angle:m?.angle,compass:m?.compass,model:m?.modelLayer,unit:m?.unit,linked:!!m?.linked,velocity:m?.velocity,time:m?.time,pump:m?.pump,position:m?.position,refDistance:m?.refDistance,contourRelation:m?.contourRelation,drawdown:m?.drawdown,interpretation,m};
 });
 const incomplete=!area.complete||area.searchState!=="ready"||!comp.length||uncertain.length>0||notComparable.length>0||noReference>0;
 const actual=data.plus?.actual||[],actualAbove=actual.some(a=>a.state==="Overschrijding");
 const signalIssues=(data.plus?.signals||[]).filter(([_,s])=>/bron niet beschikbaar|nog niet|niet vastgesteld|onbekend|niet volledig|ontbreken/i.test(s));
 const positiveSignal=(data.plus?.signals||[]).some(([_,s])=>/^Overlap|^[1-9]\d* geregistreerde/i.test(s));
 const locUnknown=(["hem","opp","unknown"].includes(ctx.route)&&!data.coord),transportUnknown=!t||t.pending||!t.targetKnown||details.some(d=>!d.linked);
 const cutoff=new Date();cutoff.setFullYear(cutoff.getFullYear()-10);const dated=rows.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||""));const old=rows.length&&(!dated.length||dated.every(r=>r.date<cutoff.toISOString().slice(0,10)));
 const missing=incomplete||old||locUnknown||transportUnknown||signalIssues.length>0||!actual.length||ctx.route==="unknown";
 const hasRouteAbove=groups.slice(0,2).some(g=>g.higher.length);
 const status=actualAbove||hasRouteAbove?"Verhoogde aandacht":over.length||positiveSignal||data.plus?.sites?.length?"Aandachtspunt":missing?"Onvoldoende informatie":"Geen signalen aangetroffen";
 const actions=[];
 if(hasRouteAbove)actions.push("Historische waarden hoger dan routegebonden emissie- of HHNK-adviesreferentie: beoordeel representativiteit en actuele kwaliteit.");
 else if(over.length)actions.push("Historische streefwaardeoverschrijding(en): beoordeel ligging, ouderdom, filterdiepte en stoffenpakket.");
 if(old)actions.push("Alle historische meetdatums zijn ouder dan 10 jaar of onbekend; actuele representativiteit afzonderlijk beoordelen.");
 if(actualAbove)actions.push("Ingevoerde lozingswatermeting hoger dan een geselecteerde referentie; controleer welke referentie daadwerkelijk van toepassing is.");
 if(!comp.length)actions.push("Onvoldoende eenduidig vergelijkbare historische meetgegevens.");
 if(!area.complete||area.searchState!=="ready")actions.push("Beoordeling beperkt door bronraadpleging of selectie.");
 if(uncertain.length)actions.push("Beoordeling beperkt door rapportagegrenzen of onzekere vergelijkingen.");
 if(notComparable.length||noReference)actions.push("Niet alle historische metingen zijn toetsbaar; controleer hoedanigheid, diepte, eenheid en ontbrekende referenties.");
 if(locUnknown)actions.push("Lozingspunt en feitelijke aansluiting/uitmonding nog niet bevestigd.");
 if(transportUnknown)actions.push("Invloed op de bemaling niet vastgesteld; controleer onttrekkingsdiepte en grondwaterstroming op die diepte.");
 if(details.some(d=>d.contourRelation?.startsWith("Binnen")&&d.linked))actions.push("Historische overschrijding in hetzelfde modelpakket binnen de indicatieve verlagingscontour: beoordeel invloed met een bemalingsadvies en actuele analyses.");
 if(area.bufferInfo?.limited)actions.push("Berekende zoekafstand groter dan de browserlimiet; beoordeel de aanvullende omgeving afzonderlijk.");
 if(area.bufferInfo?.stale)actions.push("Lozings- of bemalingsparameters gewijzigd; voer de automatische zoekbuffer opnieuw uit.");
 if(t?.drawdown?.result&&t.drawdown.result.radius>(area.searchBuffer||0))actions.push("De berekende straal vanaf de referentielocatie is groter dan de ingestelde zoekbuffer; controleer of het onderzoeksgebied voldoende dekking biedt.");
 if(!actual.length)actions.push("Geen actuele lozingswatermetingen ingevoerd.");
 if(positiveSignal||data.plus?.sites?.length)actions.push("Bekijk de geregistreerde locatie- en beschermingssignalen.");
 if(signalIssues.length)actions.push("Controleer nog niet beschikbare of onzekere locatiebronnen.");
 if(area.studyStats?.excluded)actions.push(area.studyStats.excluded+" onderzoek(en) door gebruiker uitgesloten.");
 if(!actions.length)actions.push("Geen specifieke signalen binnen de beoordeelde gegevens; dit is geen toestemming om te lozen.");
 return {status,actions,details,groups,wells,tests,over,uncertain:uncertain.length,notComparable:notComparable.length,noReference,uniqueSubstances:uniq(over.map(x=>x.substance)),higherWells:uniq(over.map(x=>x.wellKey)).length,coverage:area.complete?"Opvraging binnen gekozen selectie afgerond":"Bronraadpleging beperkt of niet afgerond",actual};
}
window.ReportInsights={categories,filterKey,depthLabel,distanceLabel,travel,distanceText,fmt,summarize,coord,flowOverview,drawdownText,locationText,naturalText,wellAdvice};
})();

