/* Grondwaterlagen – openbare bronnen; geen automatische toetsing. */
(() => {
"use strict";
const PDOK="https://api.pdok.nl/tno/bro-grondwatermonitoring-in-samenhang-karakteristieken/ogc/v1/collections/";
const PARAM_SOURCE="https://www.bro-productomgeving.nl/bpo/latest/grondwatermonitoring/grondwatersamenstellingsonderzoek-gar/catalogus-gar/actuele-parameterlijst/parameterlijst";
const PROV="https://geoservices.noord-holland.nl/ags/rest/services/";
const KWEL="https://image.arcgisonline.nl/arcgis/rest/services/KEA/Kwel_en_infiltratie_huidig/ImageServer";
const ZOUT=PROV+"thematische_services/Storymaps/MapServer";
const SPOED=PROV+"oi_op/oi_bodemvisie/MapServer/44";
const WDM="https://service.pdok.nl/bzk/bro-grondwaterspiegeldiepte/wms/v2_0";
const WDMLEGEND="https://service.pdok.nl/tno/bro-model-grondwaterspiegeldiepte/wms/v2_0/legend/";
const PROTECT="https://service.pdok.nl/provincies/grondwaterbeschermingsgebieden/wms/v1_0";
const CLASS=[["Zoet","#168ba6","< 150"],["Brak","#c49325","150 – < 1.000"],["Zout","#b53f68","≥ 1.000"]];
const html=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const number=x=>x==null||x===""?"Onbekend":typeof x==="number"?x.toLocaleString("nl-NL",{maximumFractionDigits:4}):String(x);
const date=x=>x?String(x).slice(0,10):"Onbekend";
const link=(url,label)=>{try {const u=new URL(url);if(u.protocol==="https:")return '<a href="'+html(u.href)+'" target="_blank" rel="noopener noreferrer">'+html(label)+'</a>';}catch{}return "";};
const kv=(label,value)=>'<div class="gw-kv"><span>'+html(label)+'</span><strong>'+html(value??"Onbekend")+'</strong></div>';
const el=(tag,cls="",text="")=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
async function get(url,signal,type="json"){
 const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);
 return type==="text"?r.text():r.json();
}
function rowsByTag(doc,name){return Array.from(doc.getElementsByTagNameNS("*",name));}
function tag(node,name){return rowsByTag(node,name)[0]||null;}
function val(node,name){return tag(node,name)?.textContent?.trim()||"";}
function parseGAR(xml){
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 if(doc.querySelector("parsererror")||!tag(doc,"GAR_O"))throw Error("Geen geldig GAR-object");
 return [...rowsByTag(doc,"fieldMeasurement"),...rowsByTag(doc,"analysis")].map(node=>{
  const field=node.localName==="fieldMeasurement",v=tag(node,field?"fieldMeasurementValue":"analysisMeasurementValue"),lim=tag(node,"reportingLimit");
  return {id:val(node,"parameter"),type:field?"Veld":"Lab",value:v?.textContent?.trim()||"",unit:v?.getAttribute("uom")||"",limit:val(node,"limitSymbol"),reporting:lim?.textContent?.trim()||"",reportUnit:lim?.getAttribute("uom")||"",qc:val(node,"qualityControlStatus")};
 }).filter(x=>x.id);
}
function chlorideMg(r){
 if(r.id!=="508"||r.limit||!r.value||r.qc!=="goedgekeurd")return null;
 const n=Number(r.value);if(!Number.isFinite(n)||n<0)return null;
 const u=r.unit.toLowerCase().replace(/μ|µ/g,"u").replace(/\s/g,"");
 return u==="mg/l"?n:u==="ug/l"?n/1000:u==="g/l"?n*1000:null;
}
function classify(n){return n<150?CLASS[0]:n<1000?CLASS[1]:CLASS[2];}
function parseGLD(csv){
 const latest=[];
 for(const line of csv.split(/\r?\n/)){
  const fields=(line.match(/"(?:[^"]|"")*"|[^,]+|(?<=,)(?=,)/g)||[]).map(x=>x.replace(/^"|"$/g,"").replace(/""/g,'"'));
  if(!/^\d{4}-\d{2}-\d{2}T/.test(fields[0]||"")||!fields[1]||!Number.isFinite(Number(fields[1])))continue;
  const t=Date.parse(fields[0]);if(!Number.isFinite(t))continue;
  latest.push([fields[0],fields[1],fields[2]||"",t]);latest.sort((a,b)=>b[3]-a[3]);if(latest.length>10)latest.pop();
 }return latest;
}
function arcTile(url,params,options){
 const Tile=L.TileLayer.extend({getTileUrl(c){
  const origin=20037508.342789244,w=origin*2/(2**c.z),xmin=-origin+c.x*w,ymax=origin-c.y*w;
  return url+"?"+new URLSearchParams({...params,bbox:[xmin,ymax-w,xmin+w,ymax].join(","),bboxSR:"3857",imageSR:"3857",size:"256,256",format:"png32",f:"image"}).toString();
 }});return new Tile("",options);
}
function pane(map,name,z){map.createPane(name);map.getPane(name).style.zIndex=z;}
const tileOpt=(pane,attribution)=>({pane,opacity:.67,maxNativeZoom:16,maxZoom:21,attribution,noWrap:true});
const layers=[
 {id:"zout",label:"Zoet–zoutgrensvlak (1.000 mg/l)",color:"#8abf75",desc:"Modelkaart: diepte van het grensvlak met 1.000 mg/l chloride. Geen actuele meting of indeling op een gekozen filterdiepte.",source:ZOUT+"/253",legend:"zout-legend",tile:m=>arcTile(ZOUT+"/export",{transparent:"true",layers:"show:253"},tileOpt("gwRaster","Provincie Noord-Holland / Deltares (2020)"))},
 {id:"kwel",label:"Kwel en infiltratie",color:"#e5ab64",desc:"Gemodelleerde kwel en wegzijging (mm/dag).",source:"https://www.arcgis.com/home/item.html?id=43a7fdf08ffe4f02af607bb20ea07dd0",legend:"kwel-legend",tile:m=>arcTile(KWEL+"/exportImage",{renderingRule:JSON.stringify({rasterFunction:"Kwel en infiltratie huidig"})},tileOpt("gwRaster","Klimaateffectatlas / Esri Nederland"))},
 {id:"protect",label:"Grondwaterbeschermingsgebieden",color:"#5268be",desc:"PDOK / provincies. Controleer het toepasselijke gebiedstype in de officiële bron.",source:PROTECT+"?service=WMS&request=GetCapabilities",tile:m=>L.tileLayer.wms(PROTECT,{...tileOpt("gwProtect","PDOK / provincies"),layers:"AM.DrinkingWaterProtectionArea",format:"image/png",transparent:true,version:"1.1.1"})},
 ...[["GHG","Gemiddeld hoogste grondwaterstand"],["GLG","Gemiddeld laagste grondwaterstand"],["GVG","Gemiddelde voorjaarsgrondwaterstand"]].map(([key,label])=>({id:key.toLowerCase(),label:label+" (BRO "+key+")",color:"#659fc6",desc:"BRO WDM: langjarig gemodelleerde diepte in cm onder maaiveld (mediaan); geen actuele peilmeting of stijghoogte ten opzichte van NAP.",source:WDM+"?request=GetCapabilities&service=WMS",legendUrl:WDMLEGEND+"bro-grondwaterspiegeldieptemetingen-"+key+"/mediaan.png",tile:()=>L.tileLayer.wms(WDM,{...tileOpt("gwRaster","BRO WDM / PDOK"),layers:"bro-grondwaterspiegeldieptemetingen-"+key,styles:"mediaan",format:"image/png",transparent:true,version:"1.1.1"})})),
 {id:"gmw",label:"Peilbuizen (BRO GMW)",color:"#136e9e",collection:"gm_gmw",zoom:11,desc:"Peilbuislocaties; zoom in en klik voor kenmerken en filtergegevens.",source:PDOK+"gm_gmw"},
 {id:"gld",label:"Grondwaterstanden (BRO GLD)",color:"#318451",collection:"gm_gld",zoom:12,desc:"Grondwaterstandonderzoeken, met meetperiode, filters en bronmeetseries.",source:PDOK+"gm_gld"},
 {id:"gar",label:"Grondwaterkwaliteit (BRO GAR)",color:"#8b42a2",collection:"gm_gar",zoom:12,desc:"Onderzoeken; klik op een punt en open een onderzoek voor veld- en labanalyseresultaten, waaronder chloride indien gemeten.",source:PDOK+"gm_gar"},
 {id:"spoed",label:"Grondwaterverontreiniging – risicolocaties",color:"#b05a45",desc:"Provinciale bodemspoedlocaties met geregistreerd verspreidingsrisico. Ook beheerste en afgehandelde locaties; geen volledige of actuele grondwaterpluimenkaart.",source:SPOED,province:true}
];
let map,states={},timer,paramPromise;
function makeLegend(d,container){
 if(d.legendUrl){const img=el("img");img.src=d.legendUrl;img.alt="Legenda grondwaterspiegeldiepte (cm onder maaiveld)";img.style.maxWidth="100%";img.onerror=()=>{img.replaceWith(el("small","","Legenda niet beschikbaar; raadpleeg bron."));};container.append(img);
 }else if(d.legend){
  get("data/"+d.legend+".json").then(items=>{for(const a of items){
   const row=el("div","gw-legend-row"),img=el("img");img.src="data:image/png;base64,"+a.image;img.alt="";row.append(img,document.createTextNode(a.label||""));container.append(row);
  }}).catch(()=>container.append(el("small","","Legenda niet beschikbaar; raadpleeg bron.")));
 }
}
function init(m){
 map=m;pane(m,"gwRaster",405);pane(m,"gwProtect",415);pane(m,"gwPoints",450);
 const box=document.getElementById("gwLayers");
 for(const d of layers){
  const outer=el("div","gw-layer"),label=el("label","layer-row"),cb=el("input"),sw=el("span","swatch"),name=el("span","layer-text",d.label);
  cb.type="checkbox";sw.style.color=d.color;sw.style.background=d.color;label.append(cb,sw,name);outer.append(label);
  const detail=el("div","gw-layer-detail");detail.hidden=true;
  const status=el("div","gw-layer-state","");status.setAttribute("role","status");
  detail.append(status,el("div","caption",d.desc));
  const legend=el("div","gw-legend");detail.append(legend);
  const source=el("div","caption");source.innerHTML=link(d.source,"Bron / metadata");detail.append(source);outer.append(detail);box.append(outer);
  const group=d.tile?d.tile(m):L.layerGroup();const state=states[d.id]={d,cb,detail,status,legend,group,loadedLegend:false,controller:null,seq:0};
  if(d.tile){
   group.on("tileerror",()=>{if(cb.checked)status.textContent="Een of meer kaarttegels niet beschikbaar.";});
   group.on("loading",()=>{status.textContent="Kaart laden…";});
   let loaded=false;group.on("tileload",()=>{loaded=true;if(status.textContent==="Kaart laden…")status.textContent="";});
   group.on("load",()=>{if(!loaded)status.textContent="Bron niet beschikbaar.";});
  }
  cb.onchange=()=>{
   detail.hidden=!cb.checked;
   if(!cb.checked){state.seq++;state.controller?.abort();map.removeLayer(group);if(!d.tile)group.clearLayers();return;}
   if(!state.loadedLegend){state.loadedLegend=true;makeLegend(d,legend);}
   group.addTo(map);
   if(!d.tile)loadPoints(state);
  };
 }
 // TNO levert isohypsen per gekozen pakket en periode; geen automatische
 // afleiding uit grondwaterspiegeldiepte of onvergelijkbare losse peilbuizen.
 const flow=el("details","gw-flow-source"),summary=el("summary","","Grondwaterstroming / isohypsen");
 flow.append(summary,el("p","caption","Isohypsen geven een indicatie van horizontale stroming per watervoerend pakket. Maak een kaart in Grondwaterstanden-in-Beeld, exporteer deze en zet de lijnen zo nodig in QGIS om naar GeoJSON (EPSG:4326)."));
 const source=el("div","caption");source.innerHTML=link("https://www.grondwatertools.nl/gwsinbeeld","Open Grondwaterstanden-in-Beeld (TNO/GDN)");flow.append(source);
 const field=el("input");field.type="text";field.placeholder="Watervoerend pakket en jaar";field.setAttribute("aria-label","Watervoerend pakket en jaar van de isohypsen");field.style.width="100%";
 const input=el("input");input.type="file";input.accept=".json,.geojson";input.setAttribute("aria-label","Importeer isohypsen als GeoJSON WGS84");input.style.maxWidth="100%";
 const status=el("p","caption","Geen isohypsen geïmporteerd."),clear=el("button","secondary wide","Wis isohypsen");clear.type="button";const imported=L.layerGroup().addTo(map);
 flow.append(field,input,status,clear);box.after(flow);
 clear.onclick=()=>{imported.clearLayers();input.value="";status.textContent="Geen isohypsen geïmporteerd.";};
 input.onchange=async()=>{const f=input.files?.[0];if(!f)return;const meta=field.value.trim();if(!meta){status.textContent="Vul eerst het watervoerend pakket en jaar in.";input.value="";return;}try{
  if(f.size>20*1024*1024)throw Error("Bestand groter dan 20 MB");const fc=JSON.parse(await f.text());if(fc.type!=="FeatureCollection"||!Array.isArray(fc.features))throw Error("Kies een GeoJSON FeatureCollection");
  const valid=q=>Array.isArray(q)&&Number.isFinite(q[0])&&Number.isFinite(q[1])&&q[0]>=2&&q[0]<=9&&q[1]>=50&&q[1]<=56;
  const features=fc.features.filter(x=>{const g=x.geometry,ls=g?.type==="LineString"?[g.coordinates]:g?.type==="MultiLineString"?g.coordinates:[];return ls.length&&ls.every(l=>l.length>1&&l.every(valid));});
  if(!features.length||features.length!==fc.features.length)throw Error("Alle objecten moeten lijnen in WGS84 (EPSG:4326, Nederland) zijn.");
  const layer=L.geoJSON({type:"FeatureCollection",features},{pane:"gwProtect",style:{color:"#9d2388",weight:2.5,opacity:.9},onEachFeature:(f,l)=>{const a=f.properties||{},labels=Object.entries(a).slice(0,12).map(([k,v])=>kv(k,String(v))).join("");l.bindPopup("<strong>Geïmporteerde isohypse</strong>"+kv("Pakket / jaar",meta)+labels);}});
  imported.clearLayers();layer.addTo(imported);map.fitBounds(layer.getBounds(),{padding:[25,25],maxZoom:17});status.textContent=features.length+" isohypsen · "+meta+" · lokaal bestand; controleer herkomst, stijghoogte en peildatum.";
 }catch(e){status.textContent="Import mislukt: "+e.message;}finally{input.value="";}};
 map.on("moveend",()=>{clearTimeout(timer);timer=setTimeout(()=>{for(const s of Object.values(states))if(s.cb.checked&&s.d.collection)loadPoints(s);},250);});
}
async function loadPoints(s){
 const seq=++s.seq;s.controller?.abort();s.group.clearLayers();
 if(s.d.collection&&map.getZoom()<s.d.zoom){s.status.textContent="Zoom verder in (vanaf niveau "+s.d.zoom+").";return;}
 const controller=s.controller=new AbortController();s.status.textContent="Meetlocaties laden…";
 try {
  let features=[],next;
  if(s.d.province){
   const q=new URLSearchParams({where:"aanl_risico_verspr='Ja'",outFields:"locatienaam,plaatsnaam,aanl_risico_verspr,verspreiding_beheerst,aard_verontreiniging,pluimaanpak,afgehandeld,nazorg",returnGeometry:"true",outSR:"4326",f:"geojson",resultRecordCount:"1000"});
   const json=await get(SPOED+"/query?"+q,controller.signal);if(json.type!=="FeatureCollection")throw Error("Bronresultaat ongeldig");features=json.features;
   next=json.properties?.exceededTransferLimit||false;
  }else{
   const b=map.getBounds(),bbox=[Math.max(-180,b.getWest()),Math.max(-85,b.getSouth()),Math.min(180,b.getEast()),Math.min(85,b.getNorth())];
   next=PDOK+s.d.collection+"/items?"+new URLSearchParams({bbox:bbox.join(","),limit:"400",f:"json"});
   for(let page=0;next&&page<3;page++){
    const json=await get(next,controller.signal);if(json.type!=="FeatureCollection")throw Error("Bronresultaat ongeldig");
    features.push(...json.features);next=json.links?.find(x=>x.rel==="next")?.href;
    if(next){next=new URL(next,PDOK).href;if(!next.startsWith(PDOK))throw Error("Onverwachte paginalink");}
   }
  }
  if(seq!==s.seq||!s.cb.checked)return;
  const grouped=new Map();
  for(const f of features){if(f.geometry?.type!=="Point")continue;const [x,y]=f.geometry.coordinates;if(!Number.isFinite(x)||!Number.isFinite(y))continue;
   const k=x.toFixed(7)+","+y.toFixed(7);if(!grouped.has(k))grouped.set(k,{latlng:[y,x],items:[]});grouped.get(k).items.push(f.properties||{});
  }
  for(const {latlng,items} of grouped.values()){
   const marker=L.circleMarker(latlng,{pane:"gwPoints",radius:items.length>1?7:5,color:"#fff",weight:1.6,fillColor:s.d.color,fillOpacity:.95,bubblingMouseEvents:false});
   marker.bindTooltip(s.d.label+" · "+items.length+" object"+(items.length===1?"":"en"));
   marker.bindPopup(()=>makePopup(s.d,items,latlng),{maxWidth:420,minWidth:240,maxHeight:390});marker.addTo(s.group);
  }
  s.status.textContent=grouped.size+" locaties · "+features.length+" objecten"+(next?" · beperkt resultaat, zoom verder in":"");
  if(!features.length)s.status.textContent="Geen objecten in dit kaartbeeld; dit zegt niets over afwezigheid van grondwater of verontreiniging.";
 }catch(e){if(e.name!=="AbortError"&&seq===s.seq){s.status.textContent="Bron niet geladen – zoom/verplaats of zet de laag opnieuw aan.";console.warn(s.d.id,e);}}
}
function makePopup(d,items,latlng){
 const main=el("div","gw-popup"),title=el("h3","",d.label);main.append(title);
 if(items.length>1)main.append(el("p","caption",items.length+" objecten op deze locatie. Kies een onderzoek of peilbuis."));
 const picker=el("select","gw-picker");picker.setAttribute("aria-label","Kies object");
 items.sort((a,b)=>String(b.sampling_date_time||b.research_last_date||"").localeCompare(String(a.sampling_date_time||a.research_last_date||"")));
 for(let i=0;i<items.length;i++){
  const p=items[i],opt=el("option","",[(p.bro_id||p.locatienaam||"Object "+(i+1)),p.sampling_date_time?date(p.sampling_date_time):p.research_last_date?date(p.research_last_date):""].filter(Boolean).join(" · "));opt.value=i;picker.append(opt);
 }
 if(items.length>1)main.append(picker);
 const content=el("div","gw-popup-body");main.append(content);
 function show(){content.replaceChildren();const p=items[Number(picker.value)||0];
  if(d.province){
   content.innerHTML=kv("Locatie",p.locatienaam)+kv("Plaats",p.plaatsnaam)+kv("Verspreidingsrisico (registratie)",p.aanl_risico_verspr)+kv("Verspreiding beheerst",p.verspreiding_beheerst)+kv("Aard verontreiniging",p.aard_verontreiniging||"Onbekend")+kv("Pluimaanpak",p.pluimaanpak)+kv("Afgehandeld",p.afgehandeld)+kv("Nazorg",p.nazorg)+'<p class="caption">Historische signalering; controleer BIS / actuele dossiers. '+link(d.source,"Bron")+'</p>';return;
  }
  content.innerHTML=kv("BRO-ID",p.bro_id)+kv("Kwaliteitsregime",p.quality_regime);
  if(d.id==="gmw"){
   content.innerHTML+=kv("Peilbuiscode",p.well_code)+kv("Aantal filters",number(p.number_of_monitoring_tubes))+kv("Maaiveldpositie",number(p.ground_level_position)+(p.local_vertical_reference_point?" m "+p.local_vertical_reference_point:""))+kv("Initiële functie",p.initial_function)+kv("Verwijderdatum",p.well_removal_date?date(p.well_removal_date):"Niet vermeld");
   addButton(content,"Toon filtergegevens",async area=>{
    const bbox=[latlng[1]-.00002,latlng[0]-.00002,latlng[1]+.00002,latlng[0]+.00002];
    const j=await get(PDOK+"gm_gmw_monitoringtube/items?"+new URLSearchParams({bbox:bbox.join(","),limit:"250",f:"json"}));
    const tubes=j.features.filter(x=>x.properties.gmw_bro_id===p.bro_id).map(x=>x.properties);
    area.innerHTML=tubes.length?tubes.map(t=>tubeHTML(t,p.local_vertical_reference_point)).join(""):"Geen filtergegevens gevonden in deze bron.";
   });
  }else{
   if(d.id==="gar")content.innerHTML+=kv("Monstername",date(p.sampling_date_time));
   if(d.id==="gld")content.innerHTML+=kv("Meetperiode",date(p.research_first_date)+" – "+date(p.research_last_date))+kv("Aantal observaties (registratie)",number(p.number_of_observations));
   const tubeUrl=p["gm_gmw_monitoringtube.href"];
   if(tubeUrl)addButton(content,"Toon gekoppeld peilbuisfilter",async area=>{const f=await get(tubeUrl);const t=f.properties||{};let ref="m t.o.v. bronreferentie";try{const w=await get(t["gm_gmw.href"]);ref=w.properties?.local_vertical_reference_point?"m "+w.properties.local_vertical_reference_point:ref;}catch{}area.innerHTML=tubeHTML(t,ref);});
   if(d.id==="gar")addButton(content,"Toon analyseresultaten (GAR)",async area=>showGAR(area,p,latlng,tubeUrl));
   if(d.id==="gld"){
    const series=el("select","gw-picker");series.setAttribute("aria-label","Type meetreeks");
    for(const [key,label] of [["series_fully_assessed_csv_url","Beoordeeld"],["series_preliminary_csv_url","Voorlopig"],["series_unknown_csv_url","Onbekend type"]]){if(p[key]){const opt=el("option","",label);opt.value=key;series.append(opt);}}
    content.append(series);
    addButton(content,"Toon 10 recentste metingen uit gekozen reeks",async area=>{
     if(!p[series.value]){area.textContent="Geen meetreeks beschikbaar.";return;}
     const seriesLabel=series.options[series.selectedIndex].textContent;const data=await fetch(p[series.value]);if(!data.ok)throw Error("HTTP "+data.status);
     const reader=data.body.getReader(),decoder=new TextDecoder();let size=0,csv="";
     while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>10*1024*1024){await reader.cancel();area.textContent="Meetreeks te groot voor de viewer. Gebruik de volledige CSV-download hieronder.";return;}csv+=decoder.decode(value,{stream:true});}csv+=decoder.decode();
     const rows=parseGLD(csv);
     area.innerHTML=rows.length?'<table class="gw-results"><thead><tr><th>Tijdstip (bron)</th><th>Stand (m)</th><th>Kwaliteit</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+html(r[0].replace("T"," "))+'</td><td>'+html(r[1])+'</td><td>'+html(r[2]||"Onbekend")+'</td></tr>').join("")+'</tbody></table><p class="caption">Gekozen reeks: '+html(seriesLabel)+'. Waarden uit de BRO-reeks in meters; raadpleeg het filter en de bronreferentie. Niet noodzakelijk actueel.</p>':"Geen herkenbare metingen in deze reeks. Probeer een ander type of raadpleeg de CSV.";
    });
    const ul=el("div","gw-downloads");ul.innerHTML=[["series_fully_assessed_csv_url","Beoordeelde meetreeks (CSV)"],["series_preliminary_csv_url","Voorlopige meetreeks (CSV)"],["series_unknown_csv_url","Meetreeks met onbekend type (CSV)"]].map(([key,label])=>link(p[key],label)).filter(Boolean).join("<br>");
    content.append(ul,el("p","caption","Een meetreeks kan leeg zijn als dit type observatie niet is vastgelegd. De meetreeks is filtergebonden."));
   }
  }
  const raw=el("p","caption");raw.innerHTML=link(p.imbro_xml_url,"Origineel BRO-object (XML)");content.append(raw);
 }
 picker.onchange=show;show();return main;
}
function tubeHTML(t,ref){
 const unit=ref?(/^(m\s)/.test(ref)?ref:"m "+ref):"m (bronreferentie)";
 return '<div class="gw-tube">'+kv("Peilbuis",t.gmw_bro_id)+kv("Filter",number(t.tube_number))+kv("Filterbovenkant",number(t.screen_top_position)+" "+unit)+kv("Filteronderkant",number(t.screen_bottom_position)+" "+unit)+kv("Filterstatus",t.tube_status)+'</div>';
}
function addButton(parent,title,action){
 const button=el("button","gw-action",title),area=el("div","gw-result");button.type="button";area.setAttribute("aria-live","polite");parent.append(button,area);
 button.onclick=async()=>{button.disabled=true;area.textContent="Laden…";try{await action(area);}catch(e){area.textContent="Gegevens niet geladen. Probeer opnieuw of open de bronlink.";console.warn(e);}finally{button.disabled=false;}};
}
async function showGAR(area,p,latlng,tubeUrl){
 const xml=await get(p.imbro_xml_url,undefined,"text");
 const rows=parseGAR(xml);
 const dict=await (paramPromise||(paramPromise=get("data/gar-parameters.json").catch(()=>({}))));
 let tube=null,ref="";
 if(tubeUrl){try{tube=(await get(tubeUrl)).properties;const w=await get(tube["gm_gmw.href"]);ref=w.properties?.local_vertical_reference_point||"";}catch{}}
 area.innerHTML=(tube?tubeHTML(tube,ref):'<p class="caption">Filterdiepte niet opgehaald; raadpleeg het originele BRO-object.</p>')+
  (rows.length?'<table class="gw-results"><thead><tr><th>Parameter</th><th>Waarde</th><th>Kwaliteit</th></tr></thead><tbody>'+rows.map(r=>{
   const info=dict[r.id],n=chlorideMg(r),cls=n===null?null:classify(n),qual=r.limit?html(r.limit)+" ":"";
   const value=r.value?qual+html(r.value)+" "+html(r.unit):qual+(r.reporting?html(r.reporting)+" "+html(r.reportUnit):"Geen waarde");
   const extra=r.reporting?'<small>Rapportagegrens: '+html(r.reporting)+" "+html(r.reportUnit)+'</small>':"";
   return '<tr><td>'+html(info?.name||"Parameter "+r.id)+'<small>'+html(r.type+" · ID "+r.id)+'</small></td><td>'+value+extra+(cls?'<small style="color:'+cls[1]+'">'+html(cls[0])+'</small>':"")+'</td><td>'+html(r.qc||"Onbekend")+'</td></tr>';
  }).join("")+'</tbody></table>':'<p>Geen meetresultaten in dit BRO-object gevonden.</p>')+
  '<p class="caption">Bron: '+link(PARAM_SOURCE,"BRO-parameterlijst")+'. Waarden, eenheden en kwaliteitsstatus zijn uit het BRO-object overgenomen. Geen emissietoetsing.</p>';
 if(!rows.some(r=>chlorideMg(r)!==null))area.append(el("p","caption","Geen goedgekeurde, exact gerapporteerde chloridewaarde met ondersteunde eenheid gevonden. Dit betekent niet dat chloride afwezig is."));
}
window.initGroundwater=init;
})();
