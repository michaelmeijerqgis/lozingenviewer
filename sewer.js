/* Open PDOK/RIONED gemeentelijke riolering: kaartselectie op stelseltype. */
(function(){
"use strict";
const API="https://api.pdok.nl/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1/collections/";
const MIN=16,MAX=3,defs=[
 {key:"hem",label:"Schoonwater / hemelwater (HWA)",color:"#1786c0"},
 {key:"vuil",label:"Vuilwater (DWA / drukriolering)",color:"#a37632"},
 {key:"gemengd",label:"Gemengd riool",color:"#8547ab"},
 {key:"overig",label:"Overig / onbekend stelsel",color:"#778185"},
 {key:"lozing",label:"Geregistreerde lozingspunten / overstorten",color:"#d04d47"}
];
let map,groups={},checks={},controller,sequence=0,timer,status;
const ending=s=>String(s||"").split("/").pop();
function kind(p){const s=ending(p.stelseltype),t=ending(p.type);if(s==="Hemelwaterstelsel"||t==="Hemelwaterriool")return "hem";if(s==="Vuilwaterstelsel"||s==="Drukriolering"||t==="Vuilwaterriool")return "vuil";if(s==="GemengdStelsel"||t==="GemengdRiool")return "gemengd";return "overig";}
const escape=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
function popup(f,layer,isPoint){const p=f.properties||{},dataset=(p.dataset||"").split("dataset=").pop(),type=ending(p.type)||"Onbekend",stelsel=ending(p.stelseltype)||"Onbekend";layer.bindPopup("<strong>"+escape(type)+"</strong><br>Stelsel: "+escape(stelsel)+"<br>Naam: "+escape(p.naam||"Onbekend")+"<br>Dataset: "+escape(dataset||"Onbekend")+"<br><small>"+(isPoint?"Geregistreerd lozingsobject; controleer werkelijke uitmonding bij beheerder.":"Leidingligging indicatief; geen automatische stromingsrichting.")+"<br>Bron: PDOK / Stichting RIONED</small>");}
function active(){return defs.some(d=>checks[d.key]?.checked)}
function clean(){for(const g of Object.values(groups))g.clearLayers()}
async function fetchFeatures(collection,bounds,signal){
 let url=API+collection+"/items?"+new URLSearchParams({bbox:bounds.join(","),limit:1000,f:"json"}),features=[],truncated=false;
 for(let i=0;i<MAX&&url;i++){
  const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);const json=await r.json();if(json.type!=="FeatureCollection"||!Array.isArray(json.features))throw Error("Ongeldige bronrespons");
  features.push(...json.features);const next=json.links?.find(l=>l.rel==="next")?.href;const candidate=next?new URL(next,url):null;
  url=candidate&&candidate.origin==="https://api.pdok.nl"&&candidate.pathname.startsWith("/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1/collections/")?candidate.href:null;
  if(i===MAX-1&&url)truncated=true;
 }
 return {features,truncated};
}
function schedule(){clearTimeout(timer);controller?.abort();sequence++;clean();if(!active()){status.textContent="";return;}if(map.getZoom()<MIN){status.textContent="Zoom in tot niveau "+MIN+" om riolering op te halen.";return;}status.textContent="Riolering ophalen…";const seq=sequence;timer=setTimeout(()=>reload(seq),230);}
async function reload(seq){
 if(seq!==sequence||!active()||map.getZoom()<MIN)return;
 const b=map.getBounds(),bb=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()];controller=new AbortController();const jobs=[];
 if(defs.filter(d=>d.key!=="lozing").some(d=>checks[d.key].checked))jobs.push(["leidingen",fetchFeatures("beheerleiding",bb,controller.signal)]);
 if(checks.lozing.checked)jobs.push(["lozingspunten",fetchFeatures("beheerlozing",bb,controller.signal)]);
 const results=await Promise.allSettled(jobs.map(x=>x[1]));if(seq!==sequence)return;
 let count=0,partial=false,fail=[];
 results.forEach((res,i)=>{
  if(res.status!=="fulfilled"){fail.push(jobs[i][0]);return;}
  partial=partial||res.value.truncated;const isPoint=jobs[i][0]==="lozingspunten";
  for(const f of res.value.features){
   const key=isPoint?"lozing":kind(f.properties||{});if(!checks[key]?.checked)continue;
   const d=defs.find(x=>x.key===key);try{
   const layer=L.geoJSON(f,{pane:isPoint?"sewerPoints":"sewerLines",style:{color:d.color,weight:3,opacity:.8},pointToLayer:(f,ll)=>L.circleMarker(ll,{pane:"sewerPoints",radius:5,weight:1.6,color:"#fff",fillColor:defs[4].color,fillOpacity:1,bubblingMouseEvents:false}),onEachFeature:(f,l)=>{l.options.bubblingMouseEvents=false;popup(f,l,isPoint);}});layer.addTo(groups[key]);count++;
   }catch(e){partial=true;}
  }
 });
 status.textContent=(fail.length?"Bronfout bij "+fail.join(", ")+". ":"")+count+" getoonde objecten"+(partial?" · bronlimiet / onvolledige weergave":"")+". "+(!count&&!fail.length?"Geen gegevens in deze uitsnede; controleer de gemeente.":"Dekking verschilt per gemeente; geen netwerk- of uitstroomanalyse.");
}
function init(m){map=m;status=document.getElementById("sewerStatus");const box=document.getElementById("sewerLayers");map.createPane("sewerLines");map.getPane("sewerLines").style.zIndex=434;map.createPane("sewerPoints");map.getPane("sewerPoints").style.zIndex=454;
 for(const d of defs){const l=document.createElement("label");l.className="layer-row";const cb=document.createElement("input");cb.type="checkbox";const sw=document.createElement("span");sw.className="swatch";sw.style.color=d.color;sw.style.background=d.color;const label=document.createElement("span");label.className="layer-text";label.textContent=d.label;l.append(cb,sw,label);box.append(l);checks[d.key]=cb;groups[d.key]=L.layerGroup().addTo(map);cb.addEventListener("change",schedule);}
 map.on("moveend",schedule);
}
window.initSewer=init;window.SewerClassification=kind;
})();
