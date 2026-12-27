/* Lozingsassistent 1.0: presentatie en navigatie, zonder wijziging van de toetsregels. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=n=>Number(n).toLocaleString("nl-NL");
const categories=[
 {key:"streef",label:"Streefwaarden",keys:["ondiep","diep","algemeen"]},
 {key:"emissie",label:"Emissiegrenswaarden",keys:["bodem","riool","official"]},
 {key:"hhnk",label:"HHNK-advieswaarden",keys:["hhnk"]}
];
const stateLabels={above:"Hoger dan referentie",uncertain:"Onzeker",limit_high:"Niet aangetoond; rapportagegrens te hoog"};
let opts,step=1,mode="check",tab="summary",ran=false,scheduled=false,loaded=false,category="streef",filter="",signal="above",page=0,current=null;
const hasArea=()=>!$("areaClear").disabled;
const route=()=>$("route").value;
const needsSewer=()=>["hem","vuil","unknown"].includes(route());
const canTrace=()=>["hem","unknown"].includes(route());
const routeLabel=()=>$("route").selectedOptions[0]?.textContent||"Onbekend";
const areaLabel=()=>hasArea()?$("areaInfo").textContent:"Geen onderzoeksgebied";
function resize(){requestAnimationFrame(()=>opts?.map.invalidateSize());setTimeout(()=>opts?.map.invalidateSize(),180);}
function layers(open){
 const panel=$("layerPanel");panel.hidden=!open;$("viewerMain").classList.toggle("layers-closed",!open);$("layersToggle").setAttribute("aria-expanded",String(open));resize();
}
function setMode(next,openLayers=false){
 mode=next;window.cancelAreaSelection?.();window.cancelSewerSelection?.();
 $("checkPanel").hidden=next==="map";$("viewerMain").classList.toggle("map-only",next==="map");
 $("modeCheck").classList.toggle("selected",next==="check");$("modeCheck").setAttribute("aria-expanded",String(next==="check"));$("modeMap").classList.toggle("selected",next==="map");$("modeMap").setAttribute("aria-pressed",String(next==="map"));
 if(next==="map"){if(openLayers)layers(true);$("mapHint").textContent="Verken de kaart. Open Lozingscheck om verder te gaan.";}else{$("mapHint").textContent="Kies een selectieknop of verken de kaart.";}resize();
 refresh();
}
function showStep(n){
 if(!opts||n===3&&!ran)return;
 if(step!==n){window.cancelAreaSelection?.();window.cancelSewerSelection?.();}
 step=n;for(let i=1;i<=3;i++){$("step"+i).hidden=i!==n;$("footer"+i).hidden=i!==n;}
 document.querySelectorAll("[data-step]").forEach(b=>{const target=+b.dataset.step;if(target===n)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");b.classList.toggle("completed",target<n);b.disabled=target===3&&!ran;});
 $("workflowContent").scrollTop=0;refresh();
}
function showTab(next){
 if(next==="sewer"&&!needsSewer())next="summary";tab=next;
 for(const k of ["summary","tests","studies","sewer"]){$("result-"+k).hidden=k!==tab;}
 document.querySelectorAll("[data-result]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.result===tab)));
 if(next!=="sewer")window.cancelSewerSelection?.();if(next==="tests"&&current)renderTests();
}
function runCheck(){
 if($("analysisSearch").disabled)return;
 ran=true;showStep(3);showTab("summary");
 Promise.resolve(loaded()).catch(e=>{console.warn("Lozingscheck",e);$("analysisStatus").textContent="De lozingscheck kon niet volledig worden uitgevoerd. Probeer opnieuw.";}).finally(refresh);
 refresh();
}
function simpleSummary(){
 const loc=opts.location(),outlet=!!loc.outlet;
 $("outletUnknown").setAttribute("aria-pressed",String(!outlet));
 $("locationContinueNote").textContent=hasArea()?(outlet?"Onderzoeksgebied en lozingspunt gereed.":"Onderzoeksgebied gereed. Een lozingspunt is niet verplicht."):"Zonder onderzoeksgebied worden geen historische grondwatermetingen opgehaald. Je kunt wel verder.";
 $("locationRecap").textContent=areaLabel()+" · "+(outlet?"Lozingspunt gekozen":"Lozingspunt niet opgegeven");
 $("resultContext").textContent=routeLabel()+" · "+areaLabel()+" · "+(outlet?"Lozingspunt gekozen":"Lozingspunt niet opgegeven");
 const notes={unknown:"Route onbekend: bodem-, riool- en HHNK-referenties worden indicatief vergeleken. Geen lozingsroute wordt automatisch vastgesteld.",opp:outlet?"Watercategorie wordt alleen bij het gekozen lozingspunt bepaald.":"Zonder lozingspunt blijft de watercategorie en bijbehorende emissietabel onbekend.",hem:"De viewer zoekt ook naar schoonwaterriolering en mogelijke uitlaten. Een gevonden leiding bevestigt geen aansluiting.",vuil:"De viewer zoekt geregistreerde vuilwaterriolering in de omgeving.",bod:"De viewer vergelijkt met de aangeleverde bodemreferenties."};
 $("routeNote").textContent=notes[route()];
 $("surfaceProgressRow").hidden=!["opp","hem","unknown"].includes(route());$("sewerProgressRow").hidden=!needsSewer();$("sewerTab").hidden=!needsSewer();$("tracePanel").hidden=!canTrace();$("result-sewer").dataset.route=route();
 if(tab==="sewer"&&!needsSewer())showTab("summary");
}
function setProgress(id,text,state){const n=$(id);n.textContent=text;n.dataset.state=state||"";}
function buildSnapshot(){
 const area=window.getAreaReport?.()||{rows:[],points:[],studyStats:{},searchState:"not-started"},ctx=opts.context(),wells=window.WellReport?.build(area.points||[],area.rows||[],ctx)||[],all=[];
 for(const status of ["above","uncertain","limit_high"])for(const row of window.WellReport?.table(wells,status)||[])all.push({...row,status});
 const checks=(area.rows||[]).flatMap(r=>window.WellReport?.checks(r,ctx)||[]);
 return {area,ctx,wells,all,checks,groups:categories.map(g=>{
   const compared=checks.filter(t=>g.keys.includes(t.key)),higher=all.filter(t=>t.status==="above"&&g.keys.includes(t.key));
   return {...g,compared:compared.filter(t=>["above","below","censored","uncertain","limit_high"].includes(t.state)).length,higher:higher.length,substances:new Set(higher.map(t=>t.substance)).size,uncertain:compared.filter(t=>["uncertain","limit_high"].includes(t.state)).length};
 })};
}
function addMetric(root,label,value){const d=el("div",null,"metric");d.append(el("strong",String(value)),el("span",label));root.append(d);}
function row(body,label,value,action){const tr=el("tr"),th=el("th",label),td=el("td");th.scope="row";if(action){const b=el("button",value,"jump-result");b.type="button";b.onclick=action;td.append(b);}else td.textContent=value;tr.append(th,td);body.append(tr);}
function openSurface(){layers(true);const box=$("layerList");box.closest("details").open=true;for(const cb of [...box.querySelectorAll("input[type=checkbox]")].slice(0,2))if(!cb.disabled&&!cb.checked)cb.click();window.zoomResearchArea?.();}
function openProtection(){
 layers(true);const target=[...$("gwLayers").querySelectorAll(".gw-layer")].find(x=>x.querySelector(".layer-text")?.textContent==="Grondwaterbeschermingsgebieden"),cb=target?.querySelector("input");
 if(target){target.closest("details").open=true;if(cb&&!cb.checked)cb.click();target.scrollIntoView({block:"nearest"});}
}
function renderSummary(s){
 const {area,wells,groups}=s,root=$("dashboardSummary");root.replaceChildren();
 const locInfo=opts.location(),info=window.ReportInsights?.summarize({area,context:s.ctx,transport:window.TransportCheck?.report(),plus:window.AssistPlus?.report(s.ctx,area),coord:locInfo.outlet},wells);if(info){const signal=el("div",null,"overall-signal");signal.dataset.status=info.status;signal.append(el("strong",info.status),el("small","Indicatief · geen besluit"));root.append(signal);}const metrics=el("div",null,"dashboard-metrics");
 const retrieved=area.searchState==="ready"||area.busy;addMetric(metrics,"Relevante onderzoeken",retrieved?fmt(area.studyStats?.included||0):"–");addMetric(metrics,"Peilbuizen met meetgegevens",retrieved?fmt(wells.filter(w=>w.count>0).length):"–");root.append(metrics);
 if(area.bufferInfo&&window.SearchBuffer){const b=area.bufferInfo;root.append(el("p","Zoekbuffer: "+window.SearchBuffer.text(b),"caption"));const detail=el("details",null,"trace-panel"),header=el("summary","Onderbouwing zoekbuffer");detail.append(header,el("p",window.SearchBuffer.reasons(b),"caption"));root.append(detail);}
 const table=el("table",null,"summary-table"),body=el("tbody");table.append(body);
 for(const g of groups){
  let value=g.compared?(g.higher?fmt(g.substances)+" stof(fen) hoger":g.uncertain?"Geen hogere waarde aangetoond · onzeker":"Geen hogere waarde aangetoond"):"Niet beoordeelbaar";
  if(g.key==="hhnk"&&!["hem","opp","unknown"].includes(route()))value="Niet van toepassing";
  row(body,g.label,value,()=>{category=g.key;filter="";signal="above";page=0;syncFilters();showTab("tests");});
 }
 let water="Lozingspunt niet opgegeven";const loc=opts.location();if(loc.outlet)water=({aangewezen:"Aangewezen",niet_aangewezen:"Niet-aangewezen",overlap:"Overlap – controleren",none:"Geen overlap met water",unknown:"Onbekend"})[s.ctx.cat]||"Onbekend";
 if(["hem","opp","unknown"].includes(route())){
  const candidate=window.getSewerTraceReport?.()?.candidates?.find(x=>x.selected);
  if(route()==="hem")water=candidate?"Mogelijke uitmonding · controleer tracé":"Uitmonding niet vastgesteld";
  row(body,"Oppervlaktewater",water+(loc.outlet?"":" · kaart bekijken"),openSurface);
 }
 if(window.FlowCheck){const f=window.FlowCheck.report();row(body,"Grondwaterstroming",f?.busy?"Bronnen ophalen…":f?"Geohydrologische situatie bekijken":"Nog niet beoordeeld",()=>{const p=$("flowPanel");if(p){p.open=true;p.scrollIntoView({block:"nearest"});}});}
 row(body,"Grondwaterbescherming","Bekijk auto-signalering en kaart",openProtection);
 if(needsSewer()){const n=window.SewerNearby?.report();row(body,"Riolering",n?.busy?"Bronnen ophalen":n?.rows?.length?fmt(n.rows.length)+" stelseltypen gevonden":n?"Geen herkenbare leiding gevonden":"Niet opgehaald",()=>showTab("sewer"));}
 root.append(table);
 if(area.busy||!area.complete)root.append(el("p",area.busy?"De weergegeven resultaten worden aangevuld tijdens het ophalen.":"De bronraadpleging is beperkt tot de opgehaalde en geselecteerde gegevens.", "caption"));
}
function syncFilters(){if($("dashCategory"))$("dashCategory").value=category;if($("dashFilter"))$("dashFilter").value=filter;if($("dashSignal"))$("dashSignal").value=signal;}
function setupTests(){
 const root=$("dashboardTests"),form=el("div",null,"result-filter"),cat=el("select"),sig=el("select"),q=el("input");
 cat.id="dashCategory";cat.setAttribute("aria-label","Toetscategorie");for(const g of categories){const o=el("option",g.label);o.value=g.key;cat.append(o);}
 sig.id="dashSignal";sig.setAttribute("aria-label","Toetsingssignaal");for(const [v,label] of [["above","Alleen aangetoonde overschrijdingen"],["uncertain","Overige onzekere vergelijkingen"],["limit_high","Rapportagegrens boven toetswaarde"],["all","Alle signalen"]]){const o=el("option",label);o.value=v;sig.append(o);}
 q.id="dashFilter";q.placeholder="Filter op stof of peilbuis";q.setAttribute("aria-label","Filter op stof of peilbuis");
 const title=el("h3","Toetsing historische meetwaarden","section-title");title.style.marginTop="0";root.append(title,form);form.append(cat,sig,q);
 const count=el("p",null,"caption");count.id="dashCount";const result=el("div");result.id="dashRows";root.append(count,result);
 cat.onchange=()=>{category=cat.value;page=0;renderTests();};sig.onchange=()=>{signal=sig.value;page=0;renderTests();};q.oninput=()=>{filter=q.value;page=0;renderTests();};syncFilters();
}
function renderTests(){
 if(!current)return;const root=$("dashRows");root.replaceChildren();
 const g=categories.find(x=>x.key===category)||categories[0],term=filter.trim().toLowerCase(),items=current.all.filter(x=>g.keys.includes(x.key)&&(signal==="all"||x.status===signal)&&(!term||[x.substance,x.well,x.broId,x.reference].some(v=>String(v||"").toLowerCase().includes(term))));
 $("dashCount").textContent=fmt(items.length)+" vergelijking(en) · klik op een peilbuis om deze op de kaart te tonen.";
 if(!items.length){root.append(el("div",current.groups.find(g2=>g2.key===g.key)?.compared?"Geen resultaten binnen dit filter.":"Geen vergelijkbare metingen of deze referentiecategorie is niet van toepassing.","empty"));return;}
 const size=20,last=Math.max(0,Math.ceil(items.length/size)-1);page=Math.min(page,last);
 const table=el("table",null,"result-table"),thead=el("thead"),tr=el("tr");for(const h of ["Stof / peilbuis","Meetwaarde","Toetswaarde"]){const th=el("th",h);th.scope="col";tr.append(th);}thead.append(tr);table.append(thead);const body=el("tbody");
 for(const x of items.slice(page*size,(page+1)*size)){const tr=el("tr"),name=el("td"),value=el("td",x.value,x.status==="above"?"value-above":""),ref=el("td",x.threshold);name.append(el("strong",x.substance),el("small",x.date||""));
  const btn=el("button",x.well,"well-link");btn.type="button";btn.onclick=()=>window.focusAnalysisWell?.(x.wellKey);name.append(btn);
  value.append(el("small",stateLabels[x.status]||x.status));ref.append(el("small",x.reference));tr.append(name,value,ref);body.append(tr);}
 table.append(body);root.append(table);
 if(last){const nav=el("div",null,"result-pages"),prev=el("button","Vorige","secondary"),next=el("button","Volgende","secondary");prev.type=next.type="button";prev.disabled=page===0;next.disabled=page===last;prev.onclick=()=>{page--;renderTests();};next.onclick=()=>{page++;renderTests();};nav.append(prev,el("span",page+1+" / "+(last+1)),next);root.append(nav);}
}
function paint(){
 scheduled=false;if(!opts)return;simpleSummary();window.refreshBufferUI?.();
 if(step!==3||!ran)return;const s=buildSnapshot();current=s;
 const a=s.area,near=window.SewerNearby?.report(),loc=opts.location();
 setProgress("sadProgress",a.busy?"Bezig…":!a.geometry?"Geen gebied":a.searchState==="error"?"Bronfout":a.complete?"Geraadpleegd":a.searchState==="ready"?"Onvolledig": "Nog niet opgehaald",a.busy?"busy":a.complete?"ready":"warn");
 setProgress("surfaceProgress",loc.sources<4?"Bron nog niet volledig":route()==="hem"?"Uitmonding controleren":!loc.outlet?"Punt niet opgegeven":"Bron geladen",loc.outlet&&loc.sources===4&&route()!=="hem"?"ready":"warn");
 setProgress("sewerProgress",near?.busy?"Bezig…":near?.rows?.length?"Resultaat beschikbaar":near?"Geen resultaat / bronbeperking":"Niet opgehaald",near?.busy?"busy":near?.rows?.length?"ready":"warn");
 $("rerunCheck").disabled=!!a.busy;$("reportPreview").disabled=!!a.busy||!!near?.busy||!!window.AssistPlus?.busy;$("reportDownload").disabled=!!a.busy||!!near?.busy||!!window.AssistPlus?.busy;if($("reportWord"))$("reportWord").disabled=$("reportDownload").disabled;if($("reportExcel"))$("reportExcel").disabled=!!a.busy;
 renderSummary(s);window.AssistPlus?.render(s.ctx,s.area);if(tab==="tests")renderTests();
}
function refresh(){if(!opts||scheduled)return;scheduled=true;requestAnimationFrame(paint);}
function init(o){
 opts=o;const button=$("analysisSearch");loaded=button.onclick;button.onclick=runCheck;
 $("nextLocation").onclick=()=>showStep(2);$("backLocation").onclick=()=>showStep(1);$("backLozing").onclick=()=>showStep(2);$("rerunCheck").onclick=runCheck;
 $("outletUnknown").onclick=()=>{opts.clearOutlet();refresh();};
 $("layersToggle").onclick=()=>layers($("layerPanel").hidden);$("layersClose").onclick=()=>layers(false);
 $("modeCheck").onclick=()=>setMode(mode==="check"?"map":"check");$("modeMap").onclick=()=>setMode(mode==="map"?"check":"map",true);
 $("newCheck").onclick=()=>{if((ran||hasArea()||opts.location().outlet||opts.location().work||$("projectRef").value)&&!confirm("De huidige lozingscheck resetten? Alle ingevoerde gegevens en resultaten worden gewist."))return;ran=false;current=null;category="streef";filter="";signal="above";page=0;opts.reset();syncFilters();setMode("check");showTab("summary");showStep(1);$("reportStatus").textContent="";};
 document.querySelectorAll("[data-step]").forEach(b=>b.onclick=()=>showStep(+b.dataset.step));document.querySelectorAll("[data-result]").forEach(b=>b.onclick=()=>showTab(b.dataset.result));
 for(const id of ["activity","route","flow","hours","durationUnit","drainage","depth","studyFrom","studyFallback"])$(id).addEventListener("change",refresh);
 setupTests();showTab("summary");showStep(1);refresh();
}
window.Workflow={init,refresh,restore:()=>{ran=false;current=null;setMode("check");showTab("summary");showStep(1);},isMapMode:()=>mode==="map",canPickSewer:()=>mode==="check"&&step===3&&tab==="sewer"};
})();
