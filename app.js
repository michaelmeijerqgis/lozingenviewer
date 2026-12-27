"use strict";
const $=id=>document.getElementById(id);
const defs=[
 {key:"aangewezen",label:"Aangewezen oppervlaktewater",color:"#156da9",fill:"#367fc1",opacity:.58,on:false},
 {key:"niet_aangewezen",label:"Niet-aangewezen oppervlaktewater",color:"#43aeb6",fill:"#51c1c5",opacity:.62,on:false},
 {key:"kwetsbaar",label:"Kwetsbaar gebied oppervlaktewater",color:"#c08332",fill:"#eeb35f",opacity:.25,on:false},
 {key:"beheergebied",label:"Beheergebied HHNK",color:"#5b7f65",fill:"#98c09b",opacity:0,on:false}
];
let addressSeq=0,map,marker,searchMarker,workLocation=null,selected=null,data={},layers={},base=null,manifest=[],norms=null,loaded=false;
const law="https://lokaleregelgeving.overheid.nl/CVDR702775/3";
const nfmt=n=>n.toLocaleString("nl-NL",{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
function allowed(){try{return sessionStorage.getItem("lozingen-auth")===CONFIG.version}catch{return false}}
function enter(){ $("login").hidden=true;$("viewer").hidden=false;if(!map)initMap();else map.invalidateSize();}
function signIn(e){e.preventDefault();if($("password").value!==CONFIG.password){$("loginError").textContent="Onjuist wachtwoord. Probeer opnieuw.";return;}try{sessionStorage.setItem("lozingen-auth",CONFIG.version)}catch{}$("password").value="";$("loginError").textContent="";enter()}
$("loginForm").addEventListener("submit",signIn);
$("logout").addEventListener("click",()=>{try{sessionStorage.removeItem("lozingen-auth")}catch{}location.reload()});
if(allowed())enter();
async function fetchJSON(url){const res=await fetch(url);if(!res.ok)throw Error(res.status+" "+url);return res.json()}
function setBase(style){if(base)map.removeLayer(base);base=null;if(style==="none"){$("baseStatus").textContent="";return;}const layer=style==="gray"?"grijs":"standaard";base=L.tileLayer("https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/"+layer+"/EPSG:3857/{z}/{x}/{y}.png",{minZoom:6,maxNativeZoom:19,maxZoom:21,attribution:"© PDOK / Kadaster (BRT)"});base.on("tileerror",()=>{$("baseStatus").textContent="Kaarttegel niet beschikbaar. Probeer opnieuw of wissel van achtergrondkaart.";});base.on("tileload",()=>{$("baseStatus").textContent="";});$("baseStatus").textContent="";base.addTo(map);}
function styleFor(d){return {color:d.color,fillColor:d.fill,fillOpacity:d.opacity,weight:d.key==="beheergebied"?2:1,opacity:.85,dashArray:d.key==="beheergebied"?"7 5":null,smoothFactor:0,interactive:false}}
async function initMap(){
 map=L.map("map",{preferCanvas:true,zoomControl:true,minZoom:6,maxZoom:21}).setView([52.7,4.87],9);
 map.attributionControl.addAttribution("HHNK GIO 2026");
 map.createPane("gebied"); map.getPane("gebied").style.zIndex=410;
 map.createPane("kwetsbaar"); map.getPane("kwetsbaar").style.zIndex=420;
 map.createPane("water"); map.getPane("water").style.zIndex=430;
 setBase("gray");window.FlowModel?.init(map);if(window.initGroundwater)window.initGroundwater(map);if(window.initSad)window.initSad(map);if(window.initSewer)window.initSewer(map,{inspectWater:inspectTraceWater,changed:renderAssessment,cancelAreaMode:()=>window.cancelAreaSelection?.(),getReferencePoint:()=>referencePoint()||map.getCenter(),canDirectPick:()=>window.Workflow?.canPickSewer()&&["hem","unknown"].includes($("route").value)&&!window.areaSelectionActive?.()});if(window.initAreaCheck)window.initAreaCheck(map,{changed:renderAssessment,selectOutlet:selectPoint,context:assessmentContext,checkFlow:()=>window.FlowCheck?.run(),checkSignals:()=>window.AssistPlus?.signals(),checkSewer:()=>{if(["hem","vuil","unknown"].includes($("route").value)&&referencePoint())window.SewerNearby?.search();else window.SewerNearby?.clear();}});window.FlowCheck?.init(map,{reference:flowReference,changed:()=>{window.Workflow?.refresh();window.TransportCheck?.refresh();}});window.TransportCheck?.init(map,{area:()=>window.getAreaReport(),context:assessmentContext,flow:()=>window.FlowCheck?.report(),durationHours:getDurationHours});window.SewerNearby?.init(map,{reference:referencePoint,canTrace:()=>["hem","unknown"].includes($("route").value),changed:()=>window.Workflow?.refresh()});const updateSurface=bindLayerGroup("toggleSurface","layerList");bindLayerGroup("toggleGroundwater","gwLayers");bindLayerGroup("toggleSewer","sewerLayers");document.querySelectorAll("input[name=base]").forEach(r=>r.addEventListener("change",()=>setBase(r.value)));
 L.control.scale({imperial:false}).addTo(map);
 let clickSeq=0;map.on("click",async e=>{const seq=++clickSeq;if(window.sewerSelectionActive?.()){await window.handleSewerClick?.(e);return;}if(window.handleAreaClick&&await window.handleAreaClick(e))return;if(seq!==clickSeq)return;if(window.tryDirectSewerClick?.(e))return;if(window.inspectSadPoint&&await window.inspectSadPoint(e))return;/* Geen impliciete lozingspuntselectie: alleen expliciete kaartmodus. */});$("zoomAll").onclick=()=>{if(layers.beheergebied)map.fitBounds(layers.beheergebied.getBounds(),{padding:[20,20]})};
 $("clear").onclick=clearOutlet;
 $("sourceOpen").onclick=e=>{e.preventDefault();$("sources").showModal()};$("sourceClose").onclick=()=>$("sources").close();
 $("print").onclick=()=>window.PreviewLozingReport?.(buildReportData());$("reportPreview").onclick=()=>window.PreviewLozingReport?.(buildReportData());$("reportDownload").onclick=()=>window.DownloadLozingReport?.(buildReportData());$("searchForm").addEventListener("submit",searchAddress);
 $("route").addEventListener("change",()=>{if(!["hem","unknown"].includes($("route").value))window.clearSewerTrace?.();if(!["hem","vuil","unknown"].includes($("route").value))window.SewerNearby?.clear();window.Workflow?.refresh();});
 ["activity","route","flow","hours","durationUnit","drainage","depth"].forEach(id=>$(id).addEventListener("input",renderAssessment));
 window.Workflow?.init({map,context:assessmentContext,location:()=>({outlet:selected,work:workLocation,surface:getLocation(),sources:Object.keys(data).length}),clearOutlet,reset:resetCheck,report:buildReportData});
 window.AssistPlus?.init({location:()=>({outlet:selected,reference:flowReference()}),water:()=>Object.fromEntries(defs.map(d=>[d.key,data[d.key]?.map(f=>f.geometry)])),waterVersion:()=>Object.keys(data).length,context:assessmentContext,durationHours:getDurationHours,save:saveCheckState,validate:validateCheckState,restore:restoreCheckState});
 $("reportWord").onclick=()=>window.DownloadLozingWord?.(buildReportData());$("reportExcel").onclick=()=>window.DownloadLozingExcel?.(buildReportData());document.querySelectorAll("input[name=reportType]").forEach(r=>r.addEventListener("change",()=>{$("reportAnalysisOption").hidden=document.querySelector("input[name=reportType]:checked")?.value!=="technical";}));
 await Promise.all([
 fetchJSON("data/manifest.json").then(x=>{manifest=x;renderSources()}).catch(()=>{}),
 window.ReferenceCheck?.load().then(()=>{renderReferenceTable();window.AssistPlus?.updateOptions();renderAssessment();}),
 fetchJSON("data/normen.json").then(x=>{norms=x}).catch(()=>{}),
 ...defs.map(async d=>{
  const label=document.createElement("label");label.className="layer-row";
  label.innerHTML='<input type="checkbox" disabled><span class="swatch" style="color:'+d.color+';background:'+d.fill+'"></span><span class="layer-text">'+esc(d.label)+'</span><span class="layer-link">…</span>';
  $("layerList").append(label);const cb=label.querySelector("input"),state=label.querySelector(".layer-link");
  try{
   const fc=await fetchJSON("data/"+d.key+".geojson");if(fc.type!=="FeatureCollection"||!fc.features.length)throw Error("Geen bronobjecten");
   data[d.key]=fc.features.map(f=>{let b=[Infinity,Infinity,-Infinity,-Infinity];for(const ring of f.geometry.coordinates)for(const p of ring){b=[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])]};return {geometry:f.geometry,bbox:b}});
   const pane=d.key==="beheergebied"?"gebied":d.key==="kwetsbaar"?"kwetsbaar":"water";
   layers[d.key]=L.geoJSON(fc,{pane,style:styleFor(d)});if(d.on)layers[d.key].addTo(map);
   cb.disabled=false;cb.checked=d.on;state.textContent="";state.hidden=true;cb.onchange=()=>cb.checked?layers[d.key].addTo(map):map.removeLayer(layers[d.key]);
  }catch(e){state.textContent="Niet geladen";cb.checked=false;console.error(d.key,e)}finally{updateSurface();}
 })
 ]);
 updateSurface();
 loaded=true;const c=Object.keys(data).length;$("mapStatus").textContent=c===4?"4 officiële kaartlagen geladen":c+" van 4 kaartlagen geladen; ontbrekende bronnen niet toetsen";
 if(layers.beheergebied&&!referencePoint())map.fitBounds(layers.beheergebied.getBounds(),{padding:[20,20]});
 renderLocation();renderAssessment();window.refreshSewerTrace?.();
}
function renderSources(){$("sourceList").innerHTML=manifest.map(s=>'<div class="source-entry"><strong>'+esc(s.name)+'</strong><p>'+s.polygons+' polygononderdelen · '+s.vertices.toLocaleString("nl-NL")+' broncoördinaten</p><p><a target="_blank" rel="noopener" href="'+esc(s.publication)+'">Officiële bekendmaking</a><a target="_blank" rel="noopener" href="'+esc(s.gml)+'">Authentiek GML</a><a download href="data/'+esc(s.key)+'.geojson">GeoJSON</a></p><p class="caption">'+esc(s.expression)+'</p></div>').join("")}
function ringContains(r,x,y){
 let inside=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[j],[c,d]=r[i];const dx=c-a,dy=d-b;
  const cross=(x-a)*dy-(y-b)*dx;
  if(Math.abs(cross)<1e-14&&x>=Math.min(a,c)-1e-10&&x<=Math.max(a,c)+1e-10&&y>=Math.min(b,d)-1e-10&&y<=Math.max(b,d)+1e-10)return true;
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }return inside
}
function hit(key,p){if(!data[key])return null;const x=p.lng,y=p.lat;return data[key].some(({geometry,bbox:b})=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&ringContains(geometry.coordinates[0],x,y)&&!geometry.coordinates.slice(1).some(r=>ringContains(r,x,y)))}
function getLocation(){if(!selected)return null;return Object.fromEntries(defs.map(d=>[d.key,hit(d.key,selected)]))}
function category(s){if(!s||s.aangewezen===null||s.niet_aangewezen===null)return "unknown";if(s.aangewezen&&s.niet_aangewezen)return "overlap";if(s.aangewezen)return "aangewezen";if(s.niet_aangewezen)return "niet_aangewezen";return "none"}
function referencePoint(){if(selected)return {lat:selected.lat,lng:selected.lng,origin:"lozingspunt"};const area=window.getSewerAreaReference?.();if(area)return {...area,origin:"midden onderzoeksgebied (indicatief)"};return workLocation?{lat:workLocation.lat,lng:workLocation.lng,origin:"zoeklocatie (indicatief)"}:null;}
function flowReference(){const area=window.getSewerAreaReference?.();if(area)return {...area,origin:"midden onderzoeksgebied (indicatief)"};if(workLocation)return {lat:workLocation.lat,lng:workLocation.lng,origin:"zoeklocatie (indicatief)"};return selected?{lat:selected.lat,lng:selected.lng,origin:"lozingspunt (indicatief)"}:null;}
function clearOutlet(){if(selected){window.FlowCheck?.clear();window.SewerNearby?.clear();window.clearSewerTrace?.();}selected=null;if(marker){map.removeLayer(marker);marker=null}window.cancelAreaSelection?.();renderLocation();renderAssessment();}
function selectPoint(p){if(!selected||p.lat!==selected.lat||p.lng!==selected.lng){window.FlowCheck?.clear();window.SewerNearby?.clear();window.clearSewerTrace?.();}selected=p;if(marker)marker.setLatLng(p);else marker=L.circleMarker(p,{radius:8,color:"#fff",weight:3,fillColor:"#82368c",fillOpacity:1}).bindTooltip("Opgegeven lozingspunt").addTo(map);renderLocation();renderAssessment();}
function resetCheck(){
 addressSeq++;window.FlowCheck?.clear(); window.cancelAreaSelection?.();window.cancelSewerSelection?.();window.clearSewerTrace?.();window.SewerNearby?.clear();clearOutlet();
 if(searchMarker){map.removeLayer(searchMarker);searchMarker=null;}workLocation=null;map.closePopup();
 $("projectRef").value="";$("address").value="";$("searchResults").replaceChildren();$("workLocation").textContent="Zoek bovenaan een adres of navigeer naar het werkgebied.";
 $("activity").value="ont";$("route").value="unknown";$("flow").value=$("hours").value="";$("durationUnit").value="hours";$("drainage").value="unknown";$("depth").value="both";
 document.querySelector("input[name=reportType][value=short]").checked=true;$("reportIncludeAnalyses").checked=false;$("reportAnalysisOption").hidden=true;$("nearestRadius").value="250";$("traceRadius").value="500";$("traceListRadius").value="100";$("analysisFilter").value="";
 window.resetAreaCheck?.();window.TransportCheck?.reset();window.AssistPlus?.clear();renderLocation();renderAssessment();if(layers.beheergebied)map.fitBounds(layers.beheergebied.getBounds(),{padding:[20,20]});
}
function renderLocation(){
 $("clear").disabled=!selected;
 if(!selected){$("coord").textContent="Niet opgegeven.";$("location").className="empty";$("location").textContent="Geen lozingspunt opgegeven. De ontvangende watercategorie kan nog niet worden vastgesteld.";return}
 $("coord").textContent=selected.lat.toFixed(6)+", "+selected.lng.toFixed(6)+" (WGS84)";
 const s=getLocation(),cat=category(s);const value={aangewezen:"Aangewezen",niet_aangewezen:"Niet-aangewezen",overlap:"Overlap – controleren",none:"Geen overlap met water",unknown:"Onbekend – bron niet geladen"}[cat];
 const yesno=v=>v===null?"Onbekend":v?"Overlap":"Geen overlap";
 const row=(k,v,cls="")=>'<div class="loc-row"><span>'+esc(k)+'</span><strong class="'+cls+'">'+esc(v)+'</strong></div>';
 $("location").className="";$("location").innerHTML=row("Watercategorie op dit punt",value,cat==="overlap"||cat==="none"||cat==="unknown"?"flag":"")+row("Kwetsbaar gebied",yesno(s.kwetsbaar),s.kwetsbaar?"flag":"")+row("Beheergebied HHNK",yesno(s.beheergebied),s.beheergebied?"okay":"flag")+(cat==="none"?'<p class="caption">Klik in de watergeometrie bij het feitelijke uitstroompunt. Geen overlap betekent niet automatisch niet-aangewezen water.</p>':"");
}
function inputNum(id){const s=$(id).value;const n=Number(s);return s!==""&&Number.isFinite(n)&&n>=0?n:null}
function rule(title,body,warn=false){return '<div class="rule'+(warn?' warn':'')+'"><strong>'+esc(title)+'</strong><p>'+esc(body)+'</p></div>'}
function bindLayerGroup(masterId,containerId){
 const master=$(masterId),container=$(containerId);
 const boxes=()=>Array.from(container.querySelectorAll('.layer-row input[type="checkbox"]')).filter(c=>!c.disabled);
 function update(){const all=boxes(),n=all.filter(c=>c.checked).length;master.disabled=!all.length;master.checked=all.length>0&&n===all.length;master.indeterminate=n>0&&n<all.length;master.title=master.indeterminate?"Een deel van de kaartlagen is actief":"Alle kaartlagen aan/uit";}
 master.onchange=()=>{const on=master.checked;for(const cb of boxes())if(cb.checked!==on)cb.click();update();};
 container.addEventListener("change",update);new MutationObserver(update).observe(container,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled"]});update();return update;
}
function getDurationHours(){const n=inputNum("hours");if(n===null)return null;const h=n*($("durationUnit")?.value==="days"?24:1);return Number.isFinite(h)?h:null;}
function assessmentContext(){const s=getLocation();return {act:$("activity").value,route:$("route").value,cat:category(s),s,norms,depth:$("depth")?.value||"both",drain:$("drainage").value};}
function renderAssessment(){
 const act=$("activity").value,route=$("route").value,drain=$("drainage").value,flow=inputNum("flow"),hours=getDurationHours(),s=getLocation(),cat=category(s);
 $("drainage").disabled=act!=="ont";$("drainageField").hidden=act!=="ont";
 let out="";
 if(!selected)out+=rule("Lozingspunt niet opgegeven","De toetsing van grondwatergegevens kan doorgaan. De feitelijke aansluiting, uitmonding en watercategorie zijn niet vastgesteld; een eventuele zoeklocatie is uitsluitend indicatief.",true);
 if(typeof window!=="undefined"&&window.areaAnalysisAssessment)out+=window.areaAnalysisAssessment(assessmentContext());
 if(flow!==null&&hours!==null)out+=rule("Totaal lozingsvolume",nfmt(flow*hours)+" m³, uitgaande van continu lozen met het ingevulde debiet.");
 if(route!=="opp"){
   const name={hem:"Schoonwaterriool",bod:"In of op de bodem",vuil:"Vuilwaterriool",unknown:"Lozingsroute onbekend"}[route];
   out+=rule(name,"Controleer het gemeentelijke omgevingsplan, de toepasselijke landelijke regels, zorgplicht en voorwaarden van de beheerder. Deze versie bevat alleen uitgewerkte HHNK-regels voor rechtstreeks lozen op oppervlaktewater.",true);
 }else if(!s||s.beheergebied!==true){
   out+=rule("Beheerder nog niet bevestigd","Zonder een vastgesteld lozingspunt kan de waterbeheerder en categorie niet definitief worden bepaald. Buiten het beheergebied gelden mogelijk andere regels.",true);
   if(!selected&&act==="san"&&norms)out+=rule("Emissiereferenties nog niet bepaald","De toepasselijke HHNK-tabel 3.1 of 3.2 is afhankelijk van het ontvangende water. Er wordt geen watercategorie afgeleid van de onderzoekslocatie.",true);
 }else if(cat==="none"||cat==="overlap"||cat==="unknown"){
  out+=rule("Waterlichaam niet eenduidig vastgesteld","Controleer het uitstroompunt en de officiële geometrieën voordat de regels worden toegepast.",true);
 }else{
   if(s.kwetsbaar===true)out+=rule("Vergunningplicht – art. 3.9 lid 1","Het lozingspunt ligt in kwetsbaar gebied oppervlaktewater.",true);
   else if(flow!==null&&flow>50||act==="ont"&&drain==="controlled")out+=rule("Vergunningplicht – art. 3.9 lid 2","Debiet boven 50 m³/uur of gecontroleerde/peilgestuurde drainage.",true);
   else if(s.kwetsbaar===null||flow===null||(act==="ont"&&drain==="unknown"))out+=rule("Vergunningplicht nog controleren","Niet alle benodigde gegevens zijn bekend.",true);
   else out+=rule("Algemene regels – art. 3.10","Op basis van de ingevulde gegevens is geen vergunninggrond uit artikel 3.9 gesignaleerd. Controleer toepassingsbereik en eventuele andere voorschriften.");
   if(act==="san")out+=rule("Informatieplicht – art. 3.11","In beginsel minimaal vier weken voor de start of wijziging.");
   else if(drain==="polder"||drain==="free"||hours!==null&&hours<=48)out+=rule("Informatieplicht – art. 3.11","Op basis van de opgegeven gegevens kan een uitzondering gelden. Controleer de voorwaarden van lid 3.");
   else if(hours===null||drain==="unknown")out+=rule("Informatieplicht – art. 3.11","Vul duur en type ontwatering in om de termijn te bepalen.",true);
   else if(hours<=8*7*24)out+=rule("Informatieplicht – art. 3.11","Bij een duur langer dan 48 uur en maximaal 8 weken: ten minste 15 werkdagen vóór aanvang.");
   else out+=rule("Informatieplicht – art. 3.11","In beginsel minimaal vier weken voor aanvang.");
   if(act==="san"){
     out+=rule("Emissiegrenswaarden – art. 3.13",cat==="aangewezen"?"Tabel 3.1: aangewezen oppervlaktewaterlichaam.":"Tabel 3.2: niet-aangewezen oppervlaktewaterlichaam.");
     if(norms?.[cat])out+='<table class="norms"><thead><tr><th>Stof</th><th>Grenswaarde</th></tr></thead><tbody>'+norms[cat].map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>').join("")+'</tbody></table><p class="caption">Steekmonster; meet- en analysevereisten conform artikel 3.12.</p>';
     else out+=rule("Normtabel ontbreekt","Raadpleeg de officiële verordening.",true);
   }else if(drain==="polder")out+=rule("Ontwatering – art. 3.14","Bij een woonperceel volgens het polderprincipe kan de uitzondering van lid 4 gelden. De zorgplicht blijft van belang.");
   else out+=rule("Ontwatering – art. 3.14","Onopgeloste stoffen: 50 mg/l (steekmonster). Bij bronnering moet chloride lager dan of vergelijkbaar met het ontvangende water zijn. Controleer de uitzonderingen van lid 4.");
   out+=rule("Specifieke zorgplicht – art. 3.3","Beoordeel ook mogelijke verontreinigingen, visuele effecten en gevolgen voor het ontvangende water. Geen aanvullende regionale toetsingsafspraken opgenomen.");
 }
 out+='<p class="caption">Bron: <a href="'+law+'" target="_blank" rel="noopener">Waterschapsverordening HHNK – controleer geldende versie</a>. Controleer op wijzigingen en maatwerk.</p>';
 $("assessment").innerHTML=out;
 if(typeof window!=="undefined"&&window.refreshAreaResults)window.refreshAreaResults();
 if(typeof window!=="undefined"){window.Workflow?.refresh();window.TransportCheck?.refresh();}
}
async function searchAddress(e){
 e.preventDefault();const seq=++addressSeq,q=$("address").value.trim();const box=$("searchResults");box.textContent="Zoeken…";
 try{const r=await fetchJSON("https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q="+encodeURIComponent(q)+"&rows=6");if(seq!==addressSeq)return;box.textContent="";
 for(const d of r.response.docs){const p=d.centroide_ll?.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/);if(!p)continue;const b=document.createElement("button");b.type="button";b.className="result";b.textContent=d.weergavenaam;b.onclick=()=>{const loc={lat:Number(p[2]),lng:Number(p[1]),label:d.weergavenaam};if(window.Workflow?.isMapMode()){map.setView([loc.lat,loc.lng],17);box.replaceChildren();return;}workLocation=loc;window.FlowCheck?.clear();if(!selected&&!window.getSewerAreaReference?.()){window.SewerNearby?.clear();window.clearSewerTrace?.();}if(searchMarker)map.removeLayer(searchMarker);searchMarker=L.circleMarker([loc.lat,loc.lng],{radius:7,color:"#526353",weight:2,fillOpacity:0,dashArray:"3 2",interactive:false}).addTo(map);map.setView([loc.lat,loc.lng],17);$("address").value=loc.label;$("workLocation").textContent="Zoeklocatie: "+loc.label;box.replaceChildren();window.Workflow?.refresh();};box.append(b)}
 if(!box.children.length)box.textContent="Geen resultaten.";
 }catch{if(seq===addressSeq)box.textContent="Adreszoeker tijdelijk niet beschikbaar. Navigeer op de kaart."}
}

function renderReferenceTable(){
 const box=$("referenceTable");if(!box)return;const ref=window.ReferenceCheck;
 if(!ref?.data){box.textContent="Toetswaardentabel kon niet worden geladen.";return}
 box.innerHTML='<div class="reference-scroll"><table class="ref-table"><thead><tr><th>Stof</th>'+ref.keys.map(k=>'<th>'+esc(ref.labels[k])+'</th>').join("")+'</tr></thead><tbody>'+ref.data.rows.map(r=>'<tr><td>'+esc(r.name)+'</td>'+ref.keys.map(k=>'<td>'+(r.refs[k]?esc(ref.display(r.refs[k].value)+" "+r.refs[k].unit):"–")+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
}
function buildReportData(){
 const opt=id=>$(id).selectedOptions[0]?.textContent||"Onbekend";
 const area=window.getAreaReport?.()||{rows:[],status:"Niet beschikbaar"};
 const result=[...$("assessment").querySelectorAll(".rule")].map(n=>({title:n.querySelector("strong")?.textContent||"Resultaat",text:n.querySelector("p")?.textContent||""}));
 const locations=[...$("location").querySelectorAll(".loc-row")].map(n=>[n.querySelector("span")?.textContent,n.querySelector("strong")?.textContent]);
 return {reportType:document.querySelector("input[name=reportType]:checked")?.value||"short",includeAnalyses:!!$("reportIncludeAnalyses")?.checked,transport:window.TransportCheck?.report()||null,plus:window.AssistPlus?.report(assessmentContext(),area),flowSituation:window.FlowCheck?.report()||null,workLocation:workLocation?.label||null,sewerNearby:["hem","vuil","unknown"].includes($("route").value)?window.SewerNearby?.report()||null:null,trace:["hem","unknown"].includes($("route").value)?window.getSewerTraceReport?.()||null:null,date:new Date().toLocaleString("nl-NL",{timeZone:"Europe/Amsterdam"}),project:$("projectRef").value.trim(),activity:opt("activity"),route:opt("route"),drainage:opt("drainage"),depth:opt("depth"),flow:$("flow").value,hours:getDurationHours()??"",durationValue:inputNum("hours")??"",durationUnit:$("durationUnit").value,coord:selected?[selected.lng,selected.lat]:null,locations,context:assessmentContext(),result,area,law,legalLabel:category(getLocation()),officialNorms:norms,ruleTable:[...$("assessment").querySelectorAll(".norms tbody tr")].map(n=>[...n.cells].map(c=>c.textContent))};
}

const checkFields=["projectRef","activity","route","flow","hours","durationUnit","drainage","depth","nearestRadius","traceRadius","traceListRadius","address","transportTop","transportBottom","transportPorosityLow","transportPorosityHigh","transportThickness","transportMode","transportLowering","transportThreshold","transportStorage","transportLocalK"];
function saveCheckState(){return {fields:{...Object.fromEntries(checkFields.map(id=>[id,$(id).value])),transportPump:$( "transportPump").checked?"yes":"no",transportModelConfirmed:$("transportModelConfirmed").checked?"yes":"no"},area:window.areaState?.(),outlet:selected?{lat:selected.lat,lng:selected.lng}:null,work:workLocation};}
function validLocation(p){return !p||Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=50&&p.lat<=55&&p.lng>=2&&p.lng<=9;}
function validateCheckState(x){return x.fields&&typeof x.fields==="object"&&(!("durationUnit" in x.fields)||["hours","days"].includes(x.fields.durationUnit))&&Object.values(x.fields).every(v=>typeof v==="string"&&v.length<10000)&&validLocation(x.outlet)&&validLocation(x.work)&&(!x.area?.geometry||window.areaGeometryValid?.(x.area.geometry))&&(!x.area?.excluded||Array.isArray(x.area.excluded))&&(!x.area?.periodStart||/^\d{4}-\d{2}-\d{2}$/.test(x.area.periodStart));}
function restoreCheckState(x){resetCheck();for(const id of checkFields){const n=$(id),v=x.fields[id];if(typeof v==="string"&&(n.tagName!=="SELECT"||[...n.options].some(o=>o.value===v)))n.value=v;}
 if(x.work){workLocation={lat:x.work.lat,lng:x.work.lng,label:String(x.work.label||"Opgeslagen zoeklocatie")};$("workLocation").textContent=workLocation.label;searchMarker=L.circleMarker([workLocation.lat,workLocation.lng],{radius:6,color:"#fff",weight:2,fillColor:"#5268be",fillOpacity:1}).bindTooltip("Zoeklocatie").addTo(map);map.setView([workLocation.lat,workLocation.lng],17);}
 $("transportPump").checked=x.fields.transportPump==="yes";$("transportModelConfirmed").checked=x.fields.transportModelConfirmed==="yes";window.restoreAreaState?.(x.area);if(x.outlet)selectPoint(L.latLng(x.outlet.lat,x.outlet.lng));window.Workflow?.restore();renderLocation();renderAssessment();}
function inspectTraceWater(xy){
 if(!xy||!defs.every(d=>data[d.key]))return "HHNK-watergeometrieën nog niet volledig geladen.";
 const p={lng:xy[0],lat:xy[1]},s=Object.fromEntries(defs.map(d=>[d.key,hit(d.key,p)])),cat=category(s);
 if(s.beheergebied!==true)return "Lozingsobject ligt buiten het geladen beheergebied HHNK.";
 const names={aangewezen:"aangewezen oppervlaktewater",niet_aangewezen:"niet-aangewezen oppervlaktewater"};
 if(names[cat])return "Geometrische overlap met "+names[cat]+(s.kwetsbaar?"; kwetsbaar gebied":"")+". Controleer de feitelijke uitmonding.";
 if(cat==="overlap")return "Overlap met beide oppervlaktewatercategorieën; watercategorie controleren.";
 const out=[],dy=25/111195,dx=dy/Math.cos(p.lat*Math.PI/180);
 for(const key of ["aangewezen","niet_aangewezen"]){let best=25.001;for(const f of data[key]){
  const b=f.bbox;if(p.lng<b[0]-dx||p.lng>b[2]+dx||p.lat<b[1]-dy||p.lat>b[3]+dy)continue;
  for(const ring of f.geometry.coordinates)for(let i=1;i<ring.length;i++){const a=ring[i-1],q=ring[i];if(p.lng<Math.min(a[0],q[0])-dx||p.lng>Math.max(a[0],q[0])+dx||p.lat<Math.min(a[1],q[1])-dy||p.lat>Math.max(a[1],q[1])+dy)continue;
  const mx=111195*Math.cos(p.lat*Math.PI/180),my=111195,x=(a[0]-p.lng)*mx,y=(a[1]-p.lat)*my,u=(q[0]-a[0])*mx,v=(q[1]-a[1])*my,t=Math.max(0,Math.min(1,-(x*u+y*v)/(u*u+v*v||1)));best=Math.min(best,Math.hypot(x+t*u,y+t*v));}
 }
 if(best<=25)out.push(names[key]+" ca. "+Math.round(best)+" m");}
 return out.length?"Nabij "+out.join(" / ")+". Geen bewezen uitmonding.":"Geen overlap of watergeometrie binnen 25 m; ontvangend water niet vastgesteld.";
}

// Lokale officiële polygonen voor rapportkaarten; geen extra netwerkverzoek.
if(typeof window!=="undefined")window.getReportWaterGeometries=()=>Object.fromEntries(["aangewezen","niet_aangewezen"].map(k=>[k,(data[k]||[]).map(f=>f.geometry)]));
