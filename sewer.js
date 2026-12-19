/* Open PDOK/RIONED gemeentelijke riolering: kaartselectie op stelseltype. */
(function(){
"use strict";
const API="https://api.pdok.nl/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1/collections/";
const MIN=16,MAX=3,defs=[
 {key:"hem",label:"Schoonwater / hemelwater (HWA)",color:"#1786c0"},
 {key:"vuil",label:"Vuilwater (DWA / drukriolering)",color:"#a37632"},
 {key:"gemengd",label:"Gemengd riool",color:"#8547ab"},
 {key:"overig",label:"Overig / onbekend stelsel",color:"#778185"},
 {key:"lozing",label:"Geregistreerde lozingspunten / overstorten",color:"#d04d47"},
 {key:"uitlaat",label:"Uitlaatconstructies",color:"#078276"}
];
let map,groups={},checks={},controller,sequence=0,timer,status,traceMode=false,traceGroup,tracePoints,traceWork,traceSeq=0,traceData=null,traceIndex=0,traceOptions={},traceStart=null,traceOrigin=null,visibleHwa=[],pickWork=null,pickSeq=0;
const ending=s=>String(s||"").split("/").pop();
function kind(p){const s=ending(p.stelseltype),t=ending(p.type);if(["Hemelwaterstelsel","VerbeterdHemelwaterstelsel"].includes(s)||t==="Hemelwaterriool")return "hem";if(s==="Vuilwaterstelsel"||s==="Drukriolering"||t==="Vuilwaterriool")return "vuil";if(s==="GemengdStelsel"||t==="GemengdRiool")return "gemengd";return "overig";}
const escape=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
function popup(f,layer,isPoint){const p=f.properties||{},dataset=(p.dataset||"").split("dataset=").pop(),type=ending(p.type)||"Onbekend",stelsel=ending(p.stelseltype)||"Onbekend";layer.bindPopup(()=>{
 const root=document.createElement("div");root.innerHTML="<strong>"+escape(type)+"</strong><br>Stelsel: "+escape(stelsel)+"<br>Naam: "+escape(p.naam||"Onbekend")+"<br>Dataset: "+escape(dataset||"Onbekend")+"<br><small>"+(isPoint?"Geregistreerd lozingsobject; controleer werkelijke uitmonding bij beheerder.":"Leidingligging indicatief; geen bevestigde stromingsrichting.")+"<br>Bron: PDOK / Stichting RIONED</small>";
 if(!isPoint&&window.SewerTraceLogic?.hwa(f)){const btn=document.createElement("button");btn.type="button";btn.className="secondary wide";btn.textContent="Volg HWA-riool";btn.onclick=()=>{map.closePopup();startTrace(f,window.SewerTraceLogic.lines(f)[0]?.[0]);};root.append(btn)}
 return root;
 });

}
function active(){return defs.some(d=>checks[d.key]?.checked)}
function clean(){visibleHwa=[];for(const g of Object.values(groups))g.clearLayers()}
async function fetchFeatures(collection,bounds,signal,maxPages=MAX){
 let url=API+collection+"/items?"+new URLSearchParams({bbox:bounds.join(","),limit:1000,f:"json"}),features=[],truncated=false;
 for(let i=0;i<maxPages&&url;i++){
  const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);const json=await r.json();if(json.type!=="FeatureCollection"||!Array.isArray(json.features))throw Error("Ongeldige bronrespons");
  features.push(...json.features);const next=json.links?.find(l=>l.rel==="next")?.href;const candidate=next?new URL(next,url):null;
  url=candidate&&candidate.origin==="https://api.pdok.nl"&&candidate.pathname.startsWith("/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1/collections/")?candidate.href:null;
  if(i===maxPages-1&&url)truncated=true;
 }
 return {features,truncated};
}
function schedule(){clearTimeout(timer);controller?.abort();sequence++;clean();if(!active()){status.textContent="";return;}if(map.getZoom()<MIN){status.textContent="Zoom in tot niveau "+MIN+" om riolering op te halen.";return;}status.textContent="Riolering ophalen…";const seq=sequence;timer=setTimeout(()=>reload(seq),230);}
async function reload(seq){
 if(seq!==sequence||!active()||map.getZoom()<MIN)return;
 const b=map.getBounds(),bb=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];controller=new AbortController();const jobs=[];
 if(defs.filter(d=>!["lozing","uitlaat"].includes(d.key)).some(d=>checks[d.key].checked))jobs.push(["leidingen",fetchFeatures("beheerleiding",bb,controller.signal)]);
 if(checks.lozing.checked)jobs.push(["lozingspunten",fetchFeatures("beheerlozing",bb,controller.signal)]);
 if(checks.uitlaat.checked)jobs.push(["uitlaatconstructies",fetchFeatures("beheerbouwwerk",bb,controller.signal)]);
 const results=await Promise.allSettled(jobs.map(x=>x[1]));if(seq!==sequence)return;
 let count=0,partial=false,fail=[],sourceLines=null;
 results.forEach((res,i)=>{
  if(res.status!=="fulfilled"){fail.push(jobs[i][0]);return;}
  partial=partial||res.value.truncated;const isPoint=jobs[i][0]!=="leidingen",isOut=jobs[i][0]==="uitlaatconstructies";if(!isPoint)sourceLines=res.value.features;
  for(const f of res.value.features){
   if(isOut&&ending(f.properties?.type)!=="Uitlaatconstructie")continue;
   const key=isOut?"uitlaat":isPoint?"lozing":kind(f.properties||{});if(!checks[key]?.checked)continue;
   if(!isPoint&&window.SewerTraceLogic?.hwa(f))visibleHwa.push(f);const d=defs.find(x=>x.key===key);try{
   const layer=L.geoJSON(f,{pane:isPoint?"sewerPoints":"sewerLines",style:{color:d.color,weight:key==="hem"?4:3,opacity:.9},pointToLayer:(f,ll)=>L.circleMarker(ll,{pane:"sewerPoints",radius:5,weight:1.6,color:"#fff",fillColor:d.color,fillOpacity:1,bubblingMouseEvents:false}),onEachFeature:(f,l)=>{l.options.bubblingMouseEvents=false;popup(f,l,isPoint);}});layer.addTo(groups[key]);count++;
   }catch(e){partial=true;}
  }
 });
 status.textContent=(fail.length?"Bronfout bij "+fail.join(", ")+". ":"")+count+" getoonde objecten"+(partial?" · bronlimiet / onvolledige weergave":"")+". "+(sourceLines?coverageText(sourceLines,partial):!count&&!fail.length?"Geen objecten in de bronuitsnede.": "Selecteer de leidinglaag voor dekking en tracé.");
}
function init(m,options={}){map=m;traceOptions=options;status=document.getElementById("sewerStatus");const box=document.getElementById("sewerLayers");map.createPane("sewerLines");map.getPane("sewerLines").style.zIndex=434;map.createPane("sewerPoints");map.getPane("sewerPoints").style.zIndex=454;
 for(const d of defs){const l=document.createElement("label");l.className="layer-row";const cb=document.createElement("input");cb.type="checkbox";const sw=document.createElement("span");sw.className="swatch";sw.style.color=d.color;sw.style.background=d.color;const label=document.createElement("span");label.className="layer-text";label.textContent=d.label;l.append(cb,sw,label);box.append(l);checks[d.key]=cb;groups[d.key]=L.layerGroup().addTo(map);cb.addEventListener("change",schedule);}
 map.on("moveend",schedule);
 map.createPane("traceLines");map.getPane("traceLines").style.zIndex=448;map.createPane("tracePoints");map.getPane("tracePoints").style.zIndex=462;traceGroup=L.layerGroup().addTo(map);tracePoints=L.layerGroup().addTo(map);
 const $=id=>document.getElementById(id);
 $("traceSelect").onclick=()=>{if(traceMode){cancelSelection();return;}enterPickMode();};
 $("traceList").onclick=()=>{enterPickMode();const q=traceOptions.getReferencePoint?.()||map.getCenter();const r=Number($("traceListRadius").value)||100;loadNear(q,r,false);};
 // Vang kaartklikken op voor alle onderliggende Leaflet-lagen; een sleepbeweging
 // wordt apart herkend. Directe selectie bij schoonwaterriool geldt alleen als
 // er geen onderzoeksgebied/lozingspunt wordt ingetekend.
 let down=null,dragged=false;
 map.getContainer().addEventListener("pointerdown",ev=>{down=[ev.clientX,ev.clientY];dragged=false;},true);
 map.getContainer().addEventListener("pointermove",ev=>{if(down&&Math.hypot(ev.clientX-down[0],ev.clientY-down[1])>8)dragged=true;},true);
 map.getContainer().addEventListener("pointerup",()=>{down=null;},true);
 map.getContainer().addEventListener("click",ev=>{
  if(ev.target?.closest?.(".leaflet-control,.leaflet-popup")||dragged){dragged=false;return;}
  if(!traceMode&&!traceOptions.canDirectPick?.())return;
  const ll=map.mouseEventToLatLng(ev);
  if(!traceMode){const matches=matchPixels(ll,12);if(!matches.length)return;ev.preventDefault();ev.stopImmediatePropagation();enterPickMode(false);pickMatches(matches);return;}
  ev.preventDefault();ev.stopImmediatePropagation();pickAt(ll);
 },true);
 $("traceClear").onclick=clearTrace;
 $("traceRadius").onchange=()=>{if(traceStart)startTrace(traceStart,traceOrigin);};

}
const get=id=>document.getElementById(id),fmt=n=>Math.round(n).toLocaleString("nl-NL");
function clearTrace(){traceWork?.abort();traceSeq++;leaveMode();traceStart=null;traceData=null;traceOrigin=null;traceGroup?.clearLayers();tracePoints?.clearLayers();get("traceSelect").textContent="Kies HWA-leiding op de kaart";get("traceStatus").textContent="";get("traceResults").replaceChildren();get("traceClear").disabled=true;traceOptions.changed?.();}
function coverageText(features,partial=false){
 const h=features.filter(f=>window.SewerTraceLogic?.hwa(f)).length,v=features.filter(f=>kind(f.properties||{})==="vuil").length,m=features.filter(f=>kind(f.properties||{})==="gemengd").length;
 const board=features.filter(f=>(f.properties?.dataset||"").toLowerCase().includes("waterschappenafvalwaterketen")).length;
 return "PDOK in deze uitsnede: "+h+" HWA, "+v+" vuilwater, "+m+" gemengd"+(board?" · "+board+" waterschapsleidingen/segmenten":"")+". "+(!h&&!v&&!m?"Geen gemeentelijke stelsels met herkenbaar type in de opgehaalde bron; dit betekent niet dat er geen riolering ligt. Vraag gegevens bij de gemeente.":!h?"Geen HWA in de opgehaalde bron; controleer de gemeente.":"Dekking kan per gemeente verschillen.")+(partial?" Bronresultaat mogelijk onvolledig.":"");
}
function enterPickMode(zoom=true){
 traceOptions.cancelAreaMode?.();traceMode=true;map.closePopup();get("tracePanel").open=true;map.getContainer().classList.add("sewer-selecting");get("traceSelect").classList.add("trace-pick");get("traceSelect").textContent="Selectie annuleren";get("traceStatus").textContent="Klik op of nabij een blauwe HWA-leiding, of zoek leidingen via de lijst.";setTraceHint("Klik op of nabij een blauwe HWA-leiding.");
 if(!checks.hem.checked)checks.hem.click();if(zoom&&map.getZoom()<17)map.setZoom(17);else if(!visibleHwa.length)schedule();
}
function matchPixels(latlng,tolerance){
 const zoom=map.getZoom(),project=q=>{const p=map.project([q[1],q[0]],zoom);return [p.x,p.y];};return window.SewerTraceLogic.nearClick(visibleHwa,project([latlng.lng,latlng.lat]),project,tolerance);
}
function pickList(items,description,unit="m"){
 const box=get("traceResults");box.replaceChildren();get("traceStatus").textContent=description;if(!items.length)return;
 const list=document.createElement("div");list.className="trace-near-list";
 for(const c of items.slice(0,30)){const p=c.f.properties||{},b=document.createElement("button");b.type="button";b.className="secondary trace-selection-btn";b.textContent=(p.naam||p.uri||"HWA-leiding")+" · "+((p.dataset||"").split("dataset=").pop()||"onbekende dataset")+" · "+Math.round(c.distance)+" "+unit;b.onclick=()=>startTrace(c.f,c.xy);list.append(b);}
 box.append(list);
}
async function loadNear(latlng,radius,fromClick=false){
 if(!traceMode||!latlng)return false;
 const seq=++pickSeq;pickWork?.abort();const request=pickWork=new AbortController(),timeout=setTimeout(()=>request.abort(),20000),q=[latlng.lng,latlng.lat],mx=111195*Math.cos(q[1]*Math.PI/180),my=111195,project=p=>[(p[0]-q[0])*mx,(p[1]-q[1])*my];
 get("traceStatus").textContent="Geregistreerde HWA-leidingen binnen "+radius+" m ophalen…";get("traceResults").replaceChildren();
 try{const data=await fetchFeatures("beheerleiding",bbox(q,radius),request.signal,4);if(!traceMode||seq!==pickSeq)return true;
  const items=window.SewerTraceLogic.nearClick(data.features,[0,0],project,radius);
  if(!items.length){pickList([],coverageText(data.features,data.truncated)+" Geen HWA-leiding binnen "+radius+" m. Probeer een grotere zoekafstand.");return true;}
  pickList(items,items.length+" geregistreerde HWA-leidingen binnen "+radius+" m"+(fromClick?" rond je klik":" rond het lozingspunt of de gekozen referentielocatie")+". Kies de gewenste leiding (maximaal 30 dichtstbijzijnde getoond)."+(data.truncated?" Bronlimiet bereikt.":""));
 }catch(e){if(traceMode&&seq===pickSeq)get("traceStatus").textContent="PDOK-leidingen konden niet worden opgehaald ("+(e.name==="AbortError"?"tijdslimiet":String(e.message||e))+"). Probeer opnieuw.";}
 finally{clearTimeout(timeout);if(pickWork===request)pickWork=null;}return true;
}
function setTraceHint(t){const h=get("mapHint");if(h)h.textContent=t;}
function leaveMode(){traceMode=false;pickWork?.abort();pickWork=null;pickSeq++;map?.getContainer().classList.remove("sewer-selecting");get("traceSelect")?.classList.remove("trace-pick");get("traceSelect").textContent="Kies HWA-leiding op de kaart";setTraceHint("Kies een selectieknop of verken de kaart.");}
function cancelSelection(){if(!traceMode)return;leaveMode();get("traceStatus").textContent="Selectie geannuleerd.";if(!traceData)get("traceResults").replaceChildren();}
function pickMatches(candidates){const box=get("traceResults");box.replaceChildren();if(!candidates.length){get("traceStatus").textContent="Geen geregistreerde HWA-leiding gevonden binnen de kliktolerantie. Klik dichter bij een blauwe lijn of controleer de brondekking.";return;}
 const nearest=candidates[0],similar=candidates.filter(c=>c.distance<=nearest.distance+4).slice(0,6);
 if(similar.length===1){startTrace(nearest.f,nearest.xy);return;}
 get("traceStatus").textContent="Meerdere HWA-leidingen vlak bij de klik. Kies de gewenste leiding.";for(const candidate of similar){const p=candidate.f.properties||{},b=document.createElement("button");b.type="button";b.className="secondary trace-selection-btn";b.textContent=(p.naam||p.uri||"HWA-leiding")+" · "+((p.dataset||"").split("dataset=").pop()||"onbekende dataset")+" · "+Math.round(candidate.distance)+" px";b.onclick=()=>startTrace(candidate.f,candidate.xy);box.append(b);}
}
async function pickAt(latlng){
 if(!traceMode)return false;
 const local=matchPixels(latlng,18);if(local.length){pickWork?.abort();pickSeq++;pickMatches(local);return true;}
 return loadNear(latlng,75,true);
}
function tryDirectPick(latlng){if(traceMode||!traceOptions.canDirectPick?.())return false;const matches=matchPixels(latlng,12);if(!matches.length)return false;enterPickMode(false);pickMatches(matches);return true;}
function bbox(q,r){const dx=r/(111195*Math.cos(q[1]*Math.PI/180)),dy=r/111195;return [q[0]-dx,q[1]-dy,q[0]+dx,q[1]+dy];}
function water(pt){return traceOptions.inspectWater?.(pt)||"Watercategorie onbekend; controleer het ontvangende water."}
function title(x){const p=x.f.properties||{};return (x.kind==="uitlaat"?"Uitlaatconstructie":"Overstort")+": "+(p.naam||p.uri||"Onbekend");}
function direction(x){const d=x.direction;if(!d)return "Afvoerrichting onbekend.";return d.against?"BOB-verhang deels tegengesteld; afvoer naar deze uitlaat niet bevestigd.":d.unknown?"BOB-verhang ontbreekt of is vlak op een deel van het tracé; afvoerrichting niet bevestigd.":"BOB-verhang wijst indicatief naar het lozingsobject; hydraulische afvoer niet bevestigd.";}
function drawTrace(i,fit=false){
 traceGroup.clearLayers();tracePoints.clearLayers();if(!traceData)return;
 const drawLines=(ls,style)=>{for(const r of ls||[])if(r.length>1)L.polyline(r.map(c=>[c[1],c[0]]),{pane:"traceLines",interactive:false,...style}).addTo(traceGroup);};
 const x=traceData.results[i];drawLines(traceData.startLines,{color:"#173d48",weight:7,opacity:.8});if(x)drawLines(x.geometry,{color:"#07968b",weight:5,opacity:.95});
 const all=[...traceData.results,...(!traceData.results.length?traceData.nearby:[])];
 for(const c of all)L.circleMarker([c.pt[1],c.pt[0]],{pane:"tracePoints",radius:c===x?9:6,color:"#fff",weight:2,fillColor:c.connected?"#057f75":"#c07629",fillOpacity:.95,bubblingMouseEvents:false}).bindPopup("<strong>"+escape(title(c))+"</strong><br>"+escape(c.connected?"Topologisch verbonden via bron-ID's":"Nabij, geen geregistreerde verbinding")+"<br>"+escape(water(c.pt))).addTo(tracePoints);
 if(x&&fit){const coords=x.geometry.flat().concat([x.pt]);if(coords.length>1)map.fitBounds(coords.map(c=>[c[1],c[0]]),{padding:[35,35],maxZoom:19});}
}
function renderTrace(fit=false){const box=get("traceResults");box.replaceChildren();if(!traceData)return;
 const d=traceData,all=d.results.length?d.results:d.nearby;
 const desc=document.createElement("p");desc.className="caption";desc.textContent=d.results.length?d.totalMatches+" topologisch verbonden lozingsobject(en) · maximaal "+d.results.length+" getoond. Afvoerrichting en exacte uitmonding niet bevestigd.":d.reason+(d.nearby.length?" Nabije objecten zijn alleen ter oriëntatie.":"");box.append(desc);
 all.forEach((c,i)=>{const card=document.createElement("div");card.className="trace-card"+(c.connected&&i===traceIndex?" selected":"");const strong=document.createElement("strong");strong.textContent=title(c);card.append(strong);
 const summary=document.createElement("p");summary.textContent=c.connected?fmt(c.length)+" m leidingtracé (incl. geselecteerde leiding) · "+c.lineCount+" leidingen":fmt(c.straight)+" m hemelsbreed · geen verbinding aangetoond";card.append(summary);
 const w=document.createElement("div");w.className="caption";w.textContent=water(c.pt);card.append(w);
 if(c.connected){const dir=document.createElement("div");dir.className="caption";dir.textContent=direction(c)+(c.gap>10?" geometrie aansluitpunt wijkt meer dan 10 m af.":"")+(!c.typed?" Stelsel van lozingsobject onbekend.":"");card.append(dir);const b=document.createElement("button");b.type="button";b.className="secondary wide";b.textContent="Toon tracé";b.onclick=()=>{traceIndex=i;renderTrace(true);traceOptions.changed?.();};card.append(b);}
 else{const b=document.createElement("button");b.type="button";b.className="secondary wide";b.textContent="Ga naar mogelijk object";b.onclick=()=>map.setView([c.pt[1],c.pt[0]],18);card.append(b);}
 box.append(card);
 });
 drawTrace(traceIndex,fit);
}
async function startTrace(f,q){
 if(!q||!window.SewerTraceLogic?.hwa(f))return;
 traceOptions.cancelAreaMode?.();leaveMode();map.closePopup();traceWork?.abort();const version=++traceSeq;traceWork=new AbortController();const thisWork=traceWork,timeout=setTimeout(()=>thisWork.abort(),60000),signal=thisWork.signal;
 traceStart=f;traceOrigin=q;traceData=null;traceGroup.clearLayers();tracePoints.clearLayers();for(const line of window.SewerTraceLogic.lines(f))if(line.length>1)L.polyline(line.map(c=>[c[1],c[0]]),{pane:"traceLines",color:"#82368c",weight:8,opacity:.95,interactive:false}).addTo(traceGroup);traceIndex=0;get("traceClear").disabled=false;get("traceResults").replaceChildren();const r=Number(get("traceRadius").value)||500,bb=bbox(q,r);
 get("traceStatus").textContent="Geselecteerd: "+(f.properties?.naam||f.properties?.uri||"HWA-leiding")+". Netwerk en geregistreerde uitlaten ophalen…";traceOptions.changed?.();
 const sources=["beheerleiding","beheerlozing","beheerbouwwerk"];try{
  const localFeature=String(f.properties?.dataset||"").startsWith("GWSW Geo / ");const result=localFeature?[{status:"fulfilled",value:{features:window.SewerNearby?.features()||[],truncated:true}},{status:"fulfilled",value:{features:window.SewerNearby?.features()||[],truncated:true}},{status:"fulfilled",value:{features:[],truncated:false}}]:await Promise.allSettled(sources.map(c=>fetchFeatures(c,bb,signal,6)));if(version!==traceSeq)return;
  const [le,lo,bu]=result;const sourceIssues=[];for(let i=0;i<result.length;i++)if(result[i].status!=="fulfilled"||result[i].value.truncated)sourceIssues.push(sources[i]+(result[i].status!=="fulfilled"?" (bronfout)":localFeature?" (lokale GWSW-uitsnede; niet volledig bevestigd)":" (bronlimiet)"));
  const features=x=>x.status==="fulfilled"?x.value.features:[];
  traceData=window.SewerTraceLogic.trace(f,features(le),[...features(lo),...features(bu)],{origin:q});traceData.radius=r;traceData.sourceIssues=sourceIssues;traceData.origin=q.slice(0,2);traceData.time=new Date().toLocaleString("nl-NL",{timeZone:"Europe/Amsterdam"});
  get("traceStatus").textContent="Geselecteerd: "+(f.properties?.naam||f.properties?.uri||"HWA-leiding")+" · "+traceData.edges+" HWA-leidingen met aansluit-ID's · "+traceData.connected+" in verbonden component · zoekafstand "+r+" m."+(traceData.missing?" "+traceData.missing+" leidingen zonder volledige aansluit-ID's.":"")+(sourceIssues.length?" Onvolledige bronraadpleging: "+sourceIssues.join(", ")+".":"")+" Zoekgebied is begrensd; ook buiten deze uitsnede kunnen uitlaten liggen.";
  renderTrace(true);
 }catch(e){if(version===traceSeq){get("traceStatus").textContent="Leiding geselecteerd: "+(f.properties?.naam||f.properties?.uri||"HWA-leiding")+". Tracé kon niet worden berekend. "+String(e.message||e);console.warn(e);}}
 finally{clearTimeout(timeout);if(version===traceSeq){traceWork=null;traceOptions.changed?.();}}
}
// Automatische verkenning zonder de kaartselectie of de handmatige tracéberekening te wijzigen.
async function computeNearestHwaTrace(f,q,r,outerSignal){
 const ctl=new AbortController(),cancel=()=>ctl.abort(),timeout=setTimeout(cancel,30000);if(outerSignal?.aborted)cancel();else outerSignal?.addEventListener("abort",cancel,{once:true});
 try{
  const local=String(f.properties?.dataset||"").startsWith("GWSW Geo / "),sources=["beheerleiding","beheerlozing","beheerbouwwerk"];
  const results=local?null:await Promise.allSettled(sources.map(c=>fetchFeatures(c,bbox(q,r),ctl.signal,6)));
  const fs=i=>results?.[i]?.status==="fulfilled"?results[i].value.features:[],available=window.SewerNearby?.features()||[];
  const d=window.SewerTraceLogic.trace(f,local?available:fs(0),local?available:[...fs(1),...fs(2)],{origin:q});
  const partial=local||results.some(x=>x.status!=="fulfilled"||x.value.truncated),candidates=d.results.map(c=>({name:title(c),pt:c.pt,length:c.length,water:water(c.pt),direction:direction(c)+(c.gap>10?" Afwijkende aansluitgeometrie.":"")+(!c.typed?" Stelsel object onbekend.":""),path:c.geometry}));
  const status=(d.totalMatches?d.totalMatches+" topologisch verbonden lozingsobject(en) (uitlaat/overstort)."+(d.totalMatches>candidates.length?" Maximaal "+candidates.length+" weergegeven.":""):d.reason)+" "+(local?"Lokale GWSW-uitsnede (zoekgebied van rioolzoeker, geen uitbreiding).": "PDOK-zoekstraal "+r+" m.")+(partial?" Brondekking onvolledig of niet bevestigd.":"")+" Geen bevestigde afvoerrichting of feitelijke aansluiting.";
  return {start:f.properties?.naam||f.id||"HWA-leiding",origin:q,radius:r,status,candidates,startLines:d.startLines,local,partial};
 }finally{clearTimeout(timeout);outerSignal?.removeEventListener("abort",cancel);}
}
window.computeNearestHwaTrace=computeNearestHwaTrace;
function reportTrace(){
 if(!traceStart)return null;const p=traceStart.properties||{},d=traceData,x=d?.results[traceIndex];
 return {start:p.naam||p.uri||"HWA-leiding",origin:traceOrigin,radius:Number(get("traceRadius").value),status:get("traceStatus").textContent,connected:d?.totalMatches||0,reason:d?.reason||"",time:d?.time||"",candidates:(d?.results||[]).map(c=>({name:title(c),dataset:(c.f.properties.dataset||"").split("dataset=").pop(),id:c.f.properties.uri,pt:c.pt,length:c.length,water:water(c.pt),direction:direction(c),selected:c===x})),nearby:!d?.results.length?(d?.nearby||[]).map(c=>({name:title(c),pt:c.pt,straight:c.straight,water:water(c.pt)})):[],path:x?.geometry||[],outlet:x?.pt||null,startLines:d?.startLines||window.SewerTraceLogic.lines(traceStart)};
}
window.startNearestSewerTrace=startTrace;window.clearSewerTrace=clearTrace;
window.sewerSelectionActive=()=>traceMode;window.tryDirectSewerClick=e=>tryDirectPick(e.latlng);window.handleSewerClick=e=>pickAt(e.latlng);window.cancelSewerSelection=cancelSelection;window.getSewerTraceReport=reportTrace;window.refreshSewerTrace=()=>{if(traceData)renderTrace(false);};
window.initSewer=init;window.SewerClassification=kind;window.SewerCoverageText=coverageText;
})();
