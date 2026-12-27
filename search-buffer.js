/* Screening radius, not a contamination boundary or legal minimum. */
(()=>{
"use strict";
const MIN=100,MAX=1000,STEPS=[250,500],MIN_STUDIES=3;
const finite=Number.isFinite,nonneg=v=>finite(v)&&v>=0;
const fmt=v=>nonneg(v)?v.toLocaleString("nl-NL",{maximumFractionDigits:2}):"Niet vastgesteld";
function plan({mode="auto",manual,hydraulics={},risks=[],inputKey=null}={}){
 const b={mode,applied:0,recommended:null,initial:0,reasons:[],extensions:[],stages:[],inputKey,limited:false,stale:false,hydraulics,riskCount:risks.length,qualifying:null};
 if(mode==="none"){b.reasons.push("Alleen peilbuizen binnen het plangebied.");return b;}
 if(mode==="manual"){
  if(!finite(manual)||manual<1||manual>MAX||!Number.isInteger(manual))throw Error("Vul een hele zoekafstand tussen 1 en "+MAX+" meter in.");
  b.applied=b.initial=manual;b.reasons.push("Handmatig gekozen afstand; geen automatische uitbreiding.");return b;
 }
 if(mode!=="auto")throw Error("Onbekende zoekbuffermodus.");
 const natural=hydraulics.naturalUpper,contour=hydraulics.contourDistance;
 b.reasons.push("Minimale screeningsafstand "+MIN+" m (geen veiligheidsgrens).");
 if(nonneg(natural))b.reasons.push("Bovenzijde natuurlijke rekenband op gekoppelde onttrekkingsdiepte: "+fmt(natural)+" m.");
 else b.reasons.push("Natuurlijke afstand op de onttrekkingsdiepte niet vastgesteld"+(hydraulics.naturalReason?": "+hydraulics.naturalReason:"")+".");
 if(nonneg(contour))b.reasons.push("Berekende verlagingscontour: "+fmt(hydraulics.contourRadius)+" m vanaf de referentie"+(hydraulics.centerOffset>0?", plus "+fmt(hydraulics.centerOffset)+" m vanaf de gebiedsgrens":"")+".");
 else b.reasons.push("Geen bruikbaar verlagingsscenario.");
 if(risks.length)b.reasons.push("Geregistreerde verspreidingsrisicolocatie(s) binnen de provinciale zoekafstand van 250 m: minimaal 250 m zoeken.");
 b.recommended=Math.ceil(Math.max(MIN,nonneg(natural)?natural:0,nonneg(contour)?contour:0,risks.length?250:0));
 b.applied=b.initial=Math.min(MAX,b.recommended);b.limited=b.recommended>MAX;
 if(b.limited)b.reasons.push("Benodigde rekenafstand groter dan browserlimiet "+MAX+" m; grotere omgeving afzonderlijk beoordelen.");
 return b;
}
function extend(b,count,complete){
 b.qualifying=count;
 if(b.mode!=="auto"||!complete||count>=MIN_STUDIES||b.limited)return false;
 const next=STEPS.find(v=>v>b.applied);
 if(!next)return false;
 const before=b.applied;b.applied=next;b.recommended=Math.max(b.recommended||0,next);
 b.extensions.push({from:before,to:next,count,reason:"Minder dan "+MIN_STUDIES+" relevante onderzoeken met laboratoriumgegevens na tijdsselectie."});
 return true;
}
function text(b){
 if(!b)return "";
 const kind={auto:"Automatisch",manual:"Handmatig",none:"Geen buffer"}[b.mode]||"Onbekend";
 return kind+" · "+fmt(b.applied)+" m"+(b.limited?" (rekenadvies "+fmt(b.recommended)+" m; zoeklimiet bereikt)":"")+(b.stale?" · invoer gewijzigd, opnieuw toetsen":"");
}
function reasons(b){
 if(!b)return "";
 const messages=[...b.reasons,...b.extensions.map(x=>x.from+" → "+x.to+" m: "+x.count+" relevant(e) onderzoek(en) met laboratoriumgegevens.")];
 if(b.mode==="auto"&&nonneg(b.qualifying)&&b.qualifying<MIN_STUDIES)messages.push("Minder dan "+MIN_STUDIES+" gevonden; verdere representativiteitscontrole nodig.");
 if(b.stale)messages.push("Invoer gewijzigd sinds bepaling: voer de lozingscheck opnieuw uit.");
 if(b.coverageNote)messages.push(b.coverageNote);
 return messages.join(" ");
}
// Exact geometry distances are retained in the cache (rounded distances are presentation only).
function restrict(result,buffer){
 const within=p=>(p.distanceExact??p.distanceM)<=buffer;
 const locations=result.locations.filter(within),rows=result.rows.filter(within);
 return {...result,locations,rows,inside:locations.filter(p=>p.insideArea).length,nearby:locations.filter(p=>!p.insideArea).length,noAnalyses:locations.filter(p=>!p.count).length,outside:result.outside+result.locations.length-locations.length};
}
window.SearchBuffer={MIN,MAX,STEPS,MIN_STUDIES,plan,extend,text,reasons,restrict};
})();
