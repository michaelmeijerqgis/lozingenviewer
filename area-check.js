/* Onderzoeksgebied en incidentele opvraging van openbare BRO SAD-analyses. */
(() => {
"use strict";
const SAD="https://publiek.broservices.nl/sq/sad/v1/";
const PARCEL="https://api.pdok.nl/kadaster/brk-kadastrale-kaart/ogc/v1/collections/perceel/items";
const PARCEL_WMS="https://service.pdok.nl/kadaster/brk-kadastrale-kaart/wms/v5_0";
const LOAD_CONCURRENCY=3, MAX_BYTES=15*1024*1024, MAX_SPAN_KM=2, PAGE=25;
let map,callbacks,area=null,areaLayer,preview,measureLayer,parcelLayer,mode=null,vertices=[],scopeVersion=0,modeVersion=0,work=null;
let searchBuffer=100, bufferMode="auto", manualDistance=100, bufferInfo=null, fullStudies=new Map(), pendingExclusions=[], planned=new Set(),periodStart="",fallbackEnabled=true,defaultCutoff="",candidates=[],records=[],done=new Map(),failures=new Map(),searchState="not-started",searchLimit=false,excludedStudies=new Set(),busy=false,lookup=null,page=0,filterText="",missingCoordinates=0,unknownLocationStudies=0,outsidePoints=0,insidePoints=0,missingAnalyses=0;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const el=(tag,cls="",text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const str=s=>s==null||s===""?"Onbekend":String(s);
const tagged=(n,k)=>Array.from(n?.children||[]).filter(x=>x.localName===k);
const one=(n,k)=>tagged(n,k)[0]||null;
const text=(n,k)=>one(n,k)?.textContent?.trim()||"";
const all=(n,k)=>Array.from(n?.getElementsByTagNameNS("*",k)||[]);
const nat=x=>Number(x).toLocaleString("nl-NL",{maximumFractionDigits:4});
function xml(s){const doc=new DOMParser().parseFromString(s,"application/xml");if(doc.querySelector("parsererror"))throw Error("Ongeldige BRO XML");return doc;}
function assertDispatch(doc,kind){const r=doc.documentElement;if(!r||r.localName!==kind||text(r,"responseType")!=="dispatch")throw Error("BRO heeft geen geldig uitgiftedocument geleverd.");return r;}
async function getLimited(url,options={},max=MAX_BYTES){
 const r=await fetch(url,options);if(!r.ok)throw Error("HTTP "+r.status);
 const declared=Number(r.headers.get("content-length"));if(declared>max)throw Error("Bronbestand te groot voor incidentele raadpleging.");
 if(!r.body){const s=await r.text();if(s.length>max)throw Error("Bronbestand te groot.");return s;}
 const reader=r.body.getReader(),dec=new TextDecoder();let size=0,s="";
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error("Bronbestand te groot voor incidentele raadpleging.");}s+=dec.decode(value,{stream:true});}return s+dec.decode();
}
async function request(url,options={},timeout=35000){
 const parent=options.signal,control=new AbortController(),cancel=()=>control.abort();
 if(parent?.aborted)control.abort();else parent?.addEventListener("abort",cancel,{once:true});
 let timer=setTimeout(cancel,timeout);
 try{return await getLimited(url,{...options,signal:control.signal});}finally{clearTimeout(timer);parent?.removeEventListener("abort",cancel);}
}
function polygons(g){return g?.type==="Polygon"?[g.coordinates]:g?.type==="MultiPolygon"?g.coordinates:[];}
function bounds(g){const a=[Infinity,Infinity,-Infinity,-Infinity];for(const p of polygons(g))for(const r of p)for(const [x,y] of r){a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y);}return a;}
function onSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];if(dx===0&&dy===0)return p[0]===a[0]&&p[1]===a[1];const cross=dx*(p[1]-a[1])-dy*(p[0]-a[0]);return Math.abs(cross)<1e-13&&p[0]>=Math.min(a[0],b[0])-1e-10&&p[0]<=Math.max(a[0],b[0])+1e-10&&p[1]>=Math.min(a[1],b[1])-1e-10&&p[1]<=Math.max(a[1],b[1])+1e-10;}
function ringState(p,r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i];if(onSegment(p,a,b))return 2;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside?1:0;}
function contains(g,p){return polygons(g).some(poly=>ringState(p,poly[0])>0&&!poly.slice(1).some(r=>ringState(p,r)===1));}
function distanceToArea(g,p){if(contains(g,p))return 0;const mx=111320*Math.cos(p[1]*Math.PI/180),my=111132;let best=Infinity;for(const poly of polygons(g))for(const ring of poly)for(let i=1;i<ring.length;i++){const a=ring[i-1],b=ring[i],x=(a[0]-p[0])*mx,y=(a[1]-p[1])*my,u=(b[0]-a[0])*mx,v=(b[1]-a[1])*my,t=Math.max(0,Math.min(1,-(x*u+y*v)/(u*u+v*v||1)));best=Math.min(best,Math.hypot(x+t*u,y+t*v));}return best;}
function areaM2(g){let total=0;for(const p of polygons(g)){for(let i=0;i<p.length;i++){const r=p[i];if(r.length<3)continue;const x0=r[0][0],y0=r[0][1],mx=111320*Math.cos(y0*Math.PI/180),my=111132;let a=0;for(let j=0,k=r.length-1;j<r.length;k=j++)a+=(r[k][0]-x0)*mx*(r[j][1]-y0)*my-(r[j][0]-x0)*mx*(r[k][1]-y0)*my;total+=(i===0?1:-1)*Math.abs(a)/2;}}return Math.max(0,total);}
function validScope(g){const b=bounds(g);if(!b.every(Number.isFinite)||!polygons(g).length||areaM2(g)<1)return "Het onderzoeksgebied is te klein of ongeldig.";const lat=(b[1]+b[3])/2,dx=(b[2]-b[0])*111.32*Math.cos(lat*Math.PI/180),dy=(b[3]-b[1])*111.132;if(dx>MAX_SPAN_KM||dy>MAX_SPAN_KM)return "Het onderzoeksgebied is te groot voor incidentele BRO-raadpleging (maximaal 2 × 2 km begrenzing). Maak een kleinere selectie.";return "";}
function orientation(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function intersects(a,b,c,d){let x=orientation(a,b,c),y=orientation(a,b,d),z=orientation(c,d,a),w=orientation(c,d,b);return (x*y<0&&z*w<0)||onSegment(a,c,d)||onSegment(b,c,d)||onSegment(c,a,b)||onSegment(d,a,b);}
function validRing(r){if(r.length<4||r.length>201)return false;for(let i=0;i<r.length-1;i++){if(r[i][0]===r[i+1][0]&&r[i][1]===r[i+1][1])return false;for(let j=i+2;j<r.length-1;j++){if(i===0&&j===r.length-2)continue;if(intersects(r[i],r[i+1],r[j],r[j+1]))return false;}}return true;}
// Nederlandse RD-benaderingsformule: gebiedssignalering, niet voor grensreconstructie.
function rdToLonLat(x,y){
 const dx=(x-155000)*1e-5,dy=(y-463000)*1e-5;
 const lat=52.15517440+(3235.65389*dy-32.58297*dx**2-0.2475*dy**2-0.84978*dx**2*dy-0.0655*dy**3-0.01709*dx**2*dy**2-0.00738*dx+0.0053*dx**4-0.00039*dx**2*dy**3+0.00033*dx**4*dy-0.00012*dx*dy)/3600;
 const lon=5.38720621+(5260.52916*dx+105.94684*dx*dy+2.45656*dx*dy**2-0.81885*dx**3+0.05594*dx*dy**3-0.05607*dx**3*dy+0.01199*dy-0.00256*dx**3*dy**2+0.00128*dx*dy**4+0.00022*dy**2-0.00022*dx**2+0.00026*dx**5)/3600;
 return [lon,lat];
}
function pointFromXML(mp){
 const loc=one(mp,"deliveredLocation"),pt=all(loc,"Point")[0],pos=all(pt,"pos")[0];if(!pos)return null;
 const v=pos.textContent.trim().split(/\s+/).map(Number);if(v.length<2||!v.slice(0,2).every(Number.isFinite))return null;
 const s=pt.getAttribute("srsName")||loc.getAttribute("srsName")||"";
 let xy;
 if(s.includes("28992"))xy=rdToLonLat(v[0],v[1]);
 else if(s.includes("4258")||s.includes("4326"))xy=[v[1],v[0]];
 else if(/CRS84/i.test(s))xy=[v[0],v[1]];
 else return null;
 return xy[0]>=2&&xy[0]<=9&&xy[1]>=50&&xy[1]<=55?xy:null;
}
function parseCharacteristics(s){
 const root=assertDispatch(xml(s),"dispatchCharacteristicsResponse");
 const items=all(root,"SAD_C").map(n=>({id:text(n,"broId"),name:text(n,"name"),date:text(n,"reportDate"),report:text(n,"reportNumber"),quality:text(n,"qualityRegime"),review:text(n,"underReview"),deregistered:text(n,"deregistered")})).filter(x=>/^SAD\d{12}$/.test(x.id)&&x.deregistered!=="ja");
 const dedup=[...new Map(items.map(x=>[x.id,x])).values()];
 dedup.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const num=Number(text(root,"numberOfDocuments"));return {items:dedup,limited:items.length>=2000||num>=2000};
}
function readMeasure(n,field,base,codes){
 const val=one(n,field?"fieldMeasurementValue":"analysisMeasurementValue"),id=text(n,"parameter");if(!id)return null;
 const value=val?.textContent?.trim()||"",unit=val?.getAttribute("uom")||"",condition=text(n,"condition"),limit=text(n,"limitSymbol");
 return {...base,parameter:id,substance:codes.parameter[id]||"Parameter "+id,condition,conditionLabel:codes.condition[condition]||(condition?"Code "+condition:"Niet vermeld"),limit,value,unit,quantity:text(n,"quantity"),type:field?"Veldmeting":"Laboratorium",analysisId:text(n,"identification")};
}
function parseStudy(s,study,geometry,codes,buffer=0){
 const root=assertDispatch(xml(s),"dispatchDataResponse"),obj=all(root,"SAD_O")[0];if(!obj||text(obj,"broId")!==study.id)throw Error("Geen geldig actueel SAD-object voor "+study.id);
 const result={rows:[],locations:[],missing:0,outside:0,inside:0,nearby:0,noAnalyses:0,guid:text(obj,"identification")};
 for(const mp of all(obj,"MeasurementPoint")){
  if(text(mp,"type")!=="peilbuis"&&!all(mp,"GroundwaterSampling").length)continue;
  const xy=pointFromXML(mp);if(!xy){result.missing++;continue;}
  const distanceM=distanceToArea(geometry,xy);if(distanceM>buffer){result.outside++;continue;}
  const insideArea=distanceM===0;if(insideArea)result.inside++;else result.nearby++;
  const point={broId:study.id,report:study.report||text(obj,"reportNumber"),research:study.name||text(obj,"name"),well:text(mp,"name"),wellId:text(mp,"identification"),xy,insideArea,distanceM:Math.round(distanceM),distanceExact:distanceM,quality:study.quality||text(obj,"qualityRegime"),review:study.review};
  let count=0;
  for(const f of all(mp,"Filter")){
   const vr=one(f,"deliveredVerticalPosition")||one(mp,"deliveredVerticalPosition");
   const fbase={...point,filter:text(f,"name"),filterId:text(f,"identification"),upper:text(f,"upperBoundary"),lower:text(f,"lowerBoundary"),reference:text(vr,"localVerticalReferencePoint"),filterUnit:one(f,"lowerBoundary")?.getAttribute("uom")||one(f,"upperBoundary")?.getAttribute("uom")||""};
   for(const sm of all(f,"GroundwaterSampling")){
    const b={...fbase,sample:text(sm,"name"),sampleId:text(sm,"identification"),date:text(sm,"date")};
    // Alleen analyseresultaten binnen een grondwateranalyse, nooit grond/menggrond.
    for(const lab of all(sm,"GroundwaterSampleAnalysis"))for(const a of all(lab,"Analysis")){
     const row=readMeasure(a,false,{...b,labSample:text(lab,"name")},codes);if(row){result.rows.push(row);count++;}
    }
    for(const a of all(sm,"FieldMeasurement")){const row=readMeasure(a,true,b,codes);if(row){result.rows.push(row);count++;}}
   }
  }
  if(!count)result.noAnalyses++;result.locations.push({...point,count});
 }
 return result;
}
const NORM_MAP={"1259":"Naftaleen","401":"BTEX","1200":"Minerale olie","441":"Cadmium","1097":"Kwik","971":"Koper","1267":"Nikkel","1116":"Lood","1693":"Zink","517":"Chroom","4850":"Onopgeloste stoffen","342":"Benzeen","1568":"Tolueen","728":"Ethylbenzeen","1686":"Xyleen","1536":"Tetrachlooretheen","1598":"Trichlooretheen","37":"1,2-dichlooretheen","4":"1,1,1-trichloorethaan","1654":"Vinylchloride","1246":"Monochloorbenzeen","607":"Dichloorbenzenen"};
function ug(value,unit){if(value==null||String(value).trim()==="")return null;const n=Number(String(value).replace(",","."));if(!Number.isFinite(n)||n<0)return null;const u=String(unit).toLowerCase().replace(/μ|µ/g,"u").replace(/\s/g,"");const factor={"ug/l":1,"mg/l":1000,"g/l":1e6,"ng/l":.001}[u];return factor==null?null:factor*n;}
function comparison(row,context){
 const {act,route,cat,norms,s}=context||{};if(route!=="opp"||s?.beheergebied!==true||!["aangewezen","niet_aangewezen"].includes(cat)||!norms?.[cat])return null;
 const label=NORM_MAP[row.parameter];if(!label)return null;
 const ref=norms[cat].find(r=>r[0]===label);if(!ref)return null;
 const m=String(ref[1]).match(/^([\d.,]+)\s*(.+)$/);if(!m)return null;
 const unavailable=reason=>({state:"not_comparable",reference:ref[1],label,indicative:act!=="san",reason});
 // De officiële oppervlaktewatervergelijking behoudt de oorspronkelijke fractie-eis.
 if(row.review==="ja")return unavailable("BRO-registratie in onderzoek");
 if(row.type!=="Laboratorium"||row.quantity!=="massaConcentratie")return unavailable("Geen laboratorium-massaconcentratie");
 if(String(row.condition)!=="8")return unavailable(String(row.condition)==="9"?"Opgeloste fractie niet automatisch gelijkgesteld aan de vereiste emissiefractie.":"Hoedanigheid niet gelijkgesteld");
 const value=ug(row.value,row.unit),limit=ug(m[1],m[2]);if(value==null||limit==null)return unavailable("Geen vergelijkbare waarde/eenheid");
 let state;
 if(row.limit==="LT")state=value>limit+Math.max(1e-14,Math.abs(limit)*1e-12)?"limit_high":"censored";
 else if(row.limit==="GT")state=value>=limit?"above":"uncertain";
 else if(!row.limit||row.limit==="EQ")state=value>limit?"above":"not-above";
 else return unavailable("Onbekend grenssymbool");
 return {state,reference:ref[1],label,indicative:act!=="san"};
}
function rowValue(row){return (row.limit==="LT"?"< ":row.limit==="GT"?"> ":row.limit?row.limit+" ":"")+(row.value||"Geen waarde")+(row.unit?" "+row.unit:"");}
function filterDepth(r){return (r.upper||r.lower)?(r.upper||"?")+" – "+(r.lower||"?")+" "+(r.filterUnit||"m")+" · "+(r.reference||"referentie onbekend"):"Onbekend";}
const B=()=>window.SearchBuffer;
function currentBufferInputs(){return window.TransportCheck?.bufferInputs?.()||null;}
function bufferInputKey(){return JSON.stringify(currentBufferInputs());}
function updateBufferUI(){
 const note=$("studyBufferNote"),manual=$("studyBufferManual");if(manual)manual.hidden=bufferMode!=="manual";
 if(!note)return;
 const b=bufferReport();
 const message=b?B().text(b)+". "+B().reasons(b):bufferMode==="auto"?"Automatisch: minimaal 100 m; grotere afstand bij passende modelgegevens of weinig onderzoek. Geen veiligheidsgrens.":bufferMode==="manual"?"Handmatige zoekbuffer, geen automatische uitbreiding.":"Alleen peilbuizen binnen het plangebied.";
 if(note.textContent!==message)note.textContent=message;
}
function bufferReport(){
 if(!bufferInfo)return null;
 return {...bufferInfo,stale:bufferInfo.mode==="auto"&&bufferInfo.inputKey!==bufferInputKey()};
}
function preserveExclusions(){pendingExclusions=[...new Set([...pendingExclusions,...excludedStudies])];}
function initialBuffer(){return bufferMode==="none"?0:bufferMode==="manual"?manualDistance:B().MIN;}
function resetBufferData(){bufferInfo=null;searchBuffer=initialBuffer();updateBufferUI();}
function resetData(){
 resetBufferData();focusedWell=null;scopeVersion++;planned.clear();work?.abort();work=null;busy=false;searchState="not-started";searchLimit=false;candidates=[];records=[];done.clear();failures.clear();excludedStudies.clear();page=0;filterText="";missingCoordinates=outsidePoints=insidePoints=missingAnalyses=unknownLocationStudies=0;
 measureLayer?.clearLayers();$("analysisFilter").value="";renderStudies();renderResults();callbacks.changed();
}
function setArea(g,label){
 const error=validScope(g);if(error){$("areaStatus").textContent=error;return false;}
 pendingExclusions=[];fullStudies.clear();window.FlowCheck?.clear();window.SewerNearby?.clear();window.clearSewerTrace?.();area={geometry:g,label};areaLayer.clearLayers();L.geoJSON(g,{pane:"researchArea",interactive:false,style:{color:"#087c85",weight:3,fillColor:"#4fb8ba",fillOpacity:.13,dashArray:"6 4"}}).addTo(areaLayer);
 resetData();$("areaInfo").textContent=label+" · ca. "+nat(Math.round(areaM2(g)))+" m²";$("areaInfo").className="area-selected";$("areaClear").disabled=false;$("analysisSearch").disabled=false;
 const b=bounds(g);map.fitBounds?.([[b[1],b[0]],[b[3],b[2]]],{padding:[35,35],maxZoom:19});
 return true;
}
function clearArea(){pendingExclusions=[];fullStudies.clear();endMode();window.FlowCheck?.clear();window.SewerNearby?.clear();window.clearSewerTrace?.();area=null;areaLayer.clearLayers();resetData();$("areaInfo").className="empty";$("areaInfo").textContent="Nog geen onderzoeksgebied geselecteerd.";$("areaClear").disabled=true;$("analysisSearch").disabled=false;$("areaStatus").textContent="";}
function setHint(t){$("mapHint").textContent=t;}
function endMode(){modeVersion++;mode=null;vertices=[];preview.clearLayers();if(map.hasLayer(parcelLayer))map.removeLayer(parcelLayer);map.doubleClickZoom.enable();
 $("areaFinish").hidden=true;$("areaUndo").hidden=true;$("areaCancel").hidden=true;$("areaDraw").classList.remove("active");$("areaParcel").classList.remove("active");$("outletMode").classList.remove("active");$("analysisSearch").disabled=busy;setHint("Kies een selectieknop of verken de kaart.");}
function startMode(next){window.cancelSewerSelection?.();endMode();mode=next;$("areaStatus").textContent="";$("areaCancel").hidden=false;
 if(next==="draw"){$("areaDraw").classList.add("active");$("areaFinish").hidden=false;$("areaUndo").hidden=false;map.doubleClickZoom.disable();setHint("Klik de hoekpunten van het onderzoeksgebied; kies daarna Gebied afronden.");$("areaStatus").textContent="Klik minimaal drie hoekpunten op de kaart.";$("analysisSearch").disabled=true;}
 if(next==="parcel"){$("areaParcel").classList.add("active");parcelLayer.addTo(map);if(map.getZoom()<17)map.setZoom(17);setHint("Klik binnen het gewenste kadastrale perceel.");$("areaStatus").textContent="Klik binnen een perceel. De perceelgrenzen zijn indicatief.";$("analysisSearch").disabled=true;}
 if(next==="outlet"){$("outletMode").classList.add("active");setHint("Kies een selectieknop of verken de kaart.");}
}
function paintPreview(){preview.clearLayers();const p=vertices.map(x=>[x[1],x[0]]);if(p.length>2)L.polygon(p,{pane:"researchArea",interactive:false,color:"#007d83",dashArray:"4 4",fillOpacity:.13}).addTo(preview);else if(p.length>1)L.polyline(p,{pane:"researchArea",interactive:false,color:"#007d83",dashArray:"4 4"}).addTo(preview);for(const q of p)L.circleMarker(q,{pane:"researchArea",radius:4,color:"#fff",weight:1,fillColor:"#007d83",fillOpacity:1,interactive:false}).addTo(preview);$("areaFinish").disabled=p.length<3;$("areaUndo").disabled=p.length===0;$("areaStatus").textContent=p.length+" hoekpunt(en) geselecteerd.";}
function finishDraw(){if(vertices.length<3)return;const ring=[...vertices,vertices[0]],g={type:"Polygon",coordinates:[ring]};if(!validRing(ring)){$("areaStatus").textContent="Het gebied kruist zichzelf of bevat dubbele hoekpunten. Verwijder een hoekpunt en probeer opnieuw.";return;}if(setArea(g,"Ingetekend gebied")){endMode();$("areaStatus").textContent="Onderzoeksgebied gereed. Voer de lozingscheck uit.";}}
async function selectParcel(latlng){
 const version=modeVersion;const x=latlng.lng,y=latlng.lat,delta=.00004;
 $("areaStatus").textContent="Perceel ophalen bij PDOK…";
 try{
  const q=new URLSearchParams({bbox:[x-delta,y-delta,x+delta,y+delta].join(","),limit:"100",f:"json"});
  const data=JSON.parse(await request(PARCEL+"?"+q,{},15000));
  if(version!==modeVersion||mode!=="parcel")return;
  if(data.type!=="FeatureCollection")throw Error("Ongeldige perceelrespons");
  const matches=data.features.filter(f=>polygons(f.geometry).length&&contains(f.geometry,[x,y]));
  if(matches.length!==1){$("areaStatus").textContent=matches.length?"Meer dan één perceel op deze grens: klik duidelijk binnen één perceel.":"Geen perceel gevonden. Klik binnen een zichtbaar perceel.";return;}
  const f=matches[0],p=f.properties||{},label=[p.kadastrale_gemeente_waarde||p.akr_kadastrale_gemeente_code_waarde,p.sectie,p.perceelnummer].filter(x=>x!=null&&x!=="").join(" ");
  if(setArea(f.geometry,"Perceel "+(label||f.id))){endMode();$("areaStatus").textContent="Perceel geselecteerd. Voer de lozingscheck uit.";}
 }catch(err){if(version===modeVersion)$("areaStatus").textContent="Perceel niet opgehaald. Probeer opnieuw.";console.warn(err);}
}
async function handleClick(ev){
 if(mode==="draw"){if(vertices.length>=200){$("areaStatus").textContent="Maximaal 200 hoekpunten.";return true;}const p=[ev.latlng.lng,ev.latlng.lat];if(!vertices.length||Math.hypot(p[0]-vertices.at(-1)[0],p[1]-vertices.at(-1)[1])>1e-7){vertices.push(p);paintPreview();}return true;}
 if(mode==="parcel"){await selectParcel(ev.latlng);return true;}
 if(mode==="outlet"){callbacks.selectOutlet(ev.latlng);endMode();return true;}return false;
}
// Alle zoekresultaten zijn kandidaatonderzoeken; werkelijke relevantie volgt
// uit de ligging van de peilbuizen in het SAD-object, niet uit de zoekrechthoek.
function isRelevant(result){return !!result&&(result.inside+(result.nearby||0))>0;}
function activeResults(){return [...done.entries()].filter(([id,result])=>isRelevant(result)&&!excludedStudies.has(id)).map(([,result])=>result);}
function recent(st){return !periodStart||(/^\d{4}-\d{2}-\d{2}/.test(st.date)&&st.date.slice(0,10)>=periodStart);}
function qualifying(){return [...done.values()].filter(r=>isRelevant(r)&&r.rows.some(x=>x.type==="Laboratorium"&&x.value!==""&&x.review!=="ja")).length;}
function olderCandidates(){return candidates.filter(st=>!planned.has(st.id)&&!recent(st));}
function needsOlder(){return fallbackEnabled&&!!periodStart&&qualifying()<3&&olderCandidates().length>0;}
function needsLoad(){return candidates.some(st=>planned.has(st.id)&&!done.has(st.id))||needsOlder();}
function studyStats(){
 const relevant=[...done.entries()].filter(([,v])=>isRelevant(v)),included=relevant.filter(([id])=>!excludedStudies.has(id)),excluded=relevant.length-included.length;
 const unknown=[...done.values()].filter(v=>!isRelevant(v)&&v.missing>0).length;
 return {found:planned.size,totalFound:candidates.length,olderSkipped:candidates.length-planned.size,olderExtra:candidates.filter(st=>planned.has(st.id)&&!recent(st)).length,loaded:done.size,relevant:relevant.length,included:included.length,excluded,irrelevant:done.size-relevant.length-unknown,unknown,failed:failures.size,pending:planned.size-done.size-failures.size,missingLocations:[...done.values()].reduce((n,v)=>n+v.missing,0)};
}
function rebuildIncluded(){
 const active=activeResults();records=active.flatMap(r=>r.rows);insidePoints=active.reduce((n,r)=>n+r.inside,0);missingAnalyses=active.reduce((n,r)=>n+r.noAnalyses,0);outsidePoints=active.reduce((n,r)=>n+r.outside,0);missingCoordinates=[...done.values()].reduce((n,r)=>n+r.missing,0);unknownLocationStudies=[...done.values()].filter(r=>r.missing>0).length;
}
function statusLabel(st){const r=done.get(st.id);if(isRelevant(r))return (excludedStudies.has(st.id)?"Uitgesloten door gebruiker":"Meegenomen")+" · "+r.inside+" binnen gebied"+(r.nearby?" · "+r.nearby+" in buffer (min. "+Math.min(...r.locations.filter(p=>p.insideArea===false).map(p=>p.distanceM))+" m)":"")+" · "+r.rows.length+" meetwaarden"+(r.missing?" · "+r.missing+" onbekende locaties":"");if(r)return r.missing?"Locatie onbekend – niet beoordeelbaar":"Geen peilbuis binnen zoekgebied";if(!planned.has(st.id))return "Buiten periode – niet opgevraagd";if(failures.has(st.id))return "Niet opgehaald: "+failures.get(st.id);return busy?"Nog in wachtrij":"Nog niet opgehaald";}
function selectionChanged(){rebuildIncluded();page=0;renderStudies();$("analysisStatus").textContent=statusText();callbacks.changed();}
function linkStudy(st){return {id:st.id,guid:done.get(st.id)?.guid||fullStudies.get(st.id)?.result?.guid||st.guid||""};}
function nazcaStatus(message=""){
 const node=$("nazcaStatus"),n=window.NazcaLinks;if(node&&n)node.textContent=(message?message+" ":"")+n.count+" koppelsleutel(s) "+(n.stored?"lokaal opgeslagen.":"in deze sessie; browseropslag niet beschikbaar.");
}
function nazcaStudyEntry(st,row){
 const n=window.NazcaLinks;if(!n)return row;
 const wrap=el("div","study-entry"),actions=el("div","study-link-actions"),info=linkStudy(st),match=n.resolve(info);
 wrap.append(row);
 if(match.id){const a=el("a","study-nazca-link","Open Nazca");a.href=n.url(match.id);a.target="_blank";a.rel="noopener noreferrer";actions.append(a);}
 const edit=el("button","secondary study-link-edit",match.id?"Wijzig ID":match.conflict?"Herstel Nazca-koppeling":"Koppel Nazca-ID");edit.type="button";edit.setAttribute("aria-label",edit.textContent+" voor "+(st.name||st.id));
 edit.onclick=()=>{const v=window.prompt("Nazca onderzoekID of volledige OD NHN-link voor "+(st.name||st.id)+". Laat leeg om de koppeling te verwijderen.",match.id);if(v===null)return;try{n.set(info,v);nazcaStatus("Koppeling gewijzigd.");renderStudies();}catch(e){nazcaStatus(e.message);window.alert(e.message);}};
 actions.append(edit);wrap.append(actions);return wrap;
}
function initNazca(){
 const n=window.NazcaLinks,importer=$("nazcaImport"),download=$("nazcaExport"),clear=$("nazcaClear");if(!n||!importer||!download||!clear)return;
 importer.onchange=async()=>{const f=importer.files?.[0];if(!f)return;try{if(f.size>8*1024*1024)throw Error("CSV is groter dan 8 MB.");const r=n.importCSV(await f.text());nazcaStatus(r.added+" nieuwe koppelsleutel(s) ingelezen.");renderStudies();}catch(e){nazcaStatus("Import niet uitgevoerd: "+e.message);}finally{importer.value="";}};
 download.onclick=()=>{const u=URL.createObjectURL(new Blob([n.csv()],{type:"text/csv;charset=utf-8"})),a=el("a");a.href=u;a.download="Nazca_koppeltabel_ODNHN.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);};
 clear.onclick=()=>{if(window.confirm("Alle lokale Nazca-koppelingen uit deze browser verwijderen?")){n.clear();nazcaStatus("Koppeltabel gewist.");renderStudies();}};
 nazcaStatus();
}
function renderStudies(){
 const box=$("analysisStudies"),old=box.querySelector?.(".study-list"),scroll=old?.scrollTop||0,wasOpen=box.querySelector?.("details.study-other")?.open||false;box.replaceChildren();const stop=$("analysisStop"),resume=$("analysisLoad");
 if(stop){stop.hidden=!busy;stop.disabled=!busy||!!work?.signal.aborted;}
 resume.hidden=busy||searchState!=="ready"||!needsLoad();resume.disabled=resume.hidden;resume.textContent="Hervat / probeer ontbrekende onderzoeken opnieuw";
 if(!candidates.length)return;
 const stats=studyStats();
 box.append(el("p","caption",stats.relevant+" relevante onderzoeken · "+stats.included+" meegenomen · "+stats.excluded+" uitgesloten. Vink een onderzoek uit om het niet mee te nemen in de toetsing, kaart en rapportage."));
 const relevant=candidates.filter(st=>isRelevant(done.get(st.id))),other=candidates.filter(st=>planned.has(st.id)&&!isRelevant(done.get(st.id)));
 if(stats.olderSkipped)box.append(el("p","caption",stats.olderSkipped+" oudere of onbekend gedateerde kandidaatonderzoeken niet opgevraagd."));if(stats.olderExtra)box.append(el("p","caption","Automatisch "+stats.olderExtra+" oudere of onbekend gedateerde kandidaatonderzoeken toegevoegd."));
 if(relevant.length){
  const actions=el("div","area-actions"),on=el("button","secondary","Alles meenemen"),off=el("button","secondary","Alles uitsluiten");on.type=off.type="button";on.disabled=!stats.excluded;off.disabled=!stats.included;on.onclick=()=>{for(const st of relevant)excludedStudies.delete(st.id);selectionChanged();};off.onclick=()=>{for(const st of relevant)excludedStudies.add(st.id);selectionChanged();};actions.append(on,off);box.append(actions);
  const list=el("div","study-list");for(const st of relevant){const label=el("label","study-row"),cb=el("input");cb.type="checkbox";cb.checked=!excludedStudies.has(st.id);cb.setAttribute("aria-label","Onderzoek meenemen: "+(st.name||st.id));const t=el("span","",st.name||st.id);t.append(el("small","",st.id+" · "+str(st.date)+" · "+statusLabel(st)+(st.review==="ja"?" · in onderzoek":"")));label.append(cb,t);list.append(nazcaStudyEntry(st,label));cb.onchange=()=>{cb.checked?excludedStudies.delete(st.id):excludedStudies.add(st.id);selectionChanged();};}box.append(list);list.scrollTop=scroll;
 }
 if(other.length){const detail=el("details","study-other"),summary=el("summary","",other.length+" overige kandidaatonderzoeken (geen bevestigde peilbuis binnen gebied / nog in verwerking)");detail.append(summary);const list=el("div","study-list other-study-list");for(const st of other){const row=el("div","study-row"),t=el("span","",st.name||st.id);t.append(el("small","",st.id+" · "+str(st.date)+" · "+statusLabel(st)));row.append(t);list.append(nazcaStudyEntry(st,row));}detail.append(list);detail.open=wasOpen;box.append(detail);}
}
function statusText(){if(searchState==="not-started")return "Nog geen SAD-onderzoek uitgevoerd.";if(searchState==="planning")return "Automatische zoekbuffer bepalen (grondwaterstroming, bemaling en locatiesignalering)…";if(searchState==="searching")return "Beschikbare SAD-onderzoeken zoeken (zoekbuffer "+searchBuffer+" m)…";if(searchState==="error")return "SAD-onderzoeken konden niet worden opgehaald.";if(!candidates.length)return "Geen SAD-onderzoeken gevonden in de zoekrechthoek. Dit bewijst niet dat grondwater schoon is.";
 const st=studyStats();return (busy?"Automatisch laden: ":"")+"Zoekbuffer "+searchBuffer+" m · "+st.loaded+" van "+st.found+" geselecteerde kandidaatonderzoeken geladen · "+st.included+" relevante onderzoeken meegenomen · "+records.length+" meetwaarden"+(st.excluded?" · "+st.excluded+" uitgesloten":"")+(st.failed?" · "+st.failed+" niet opgehaald":"")+(st.pending?" · "+st.pending+" nog te laden":"")+(st.unknown?" · "+st.unknown+" locatie onbekend":"")+(searchLimit?" · bronlimiet bereikt":"")+".";
}
// Keep one abortable operation active across hydraulic preflight, SAD query and expansions.
function abortable(p,signal){
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(new DOMException("Afgebroken","AbortError"));
  if(signal.aborted){abort();return;}signal.addEventListener("abort",abort,{once:true});
  Promise.resolve(p).then(resolve,reject).finally(()=>signal.removeEventListener("abort",abort));
 });
}
function applyCached(){
 for(const st of candidates){if(!planned.has(st.id))continue;const cached=fullStudies.get(st.id);if(cached&&cached.limit>=searchBuffer){done.set(st.id,B().restrict(cached.result,searchBuffer));failures.delete(st.id);}}
 rebuildIncluded();
}
async function waitPlanning(p,signal){
 let timer;
 try{return await abortable(Promise.race([Promise.resolve(p).then(()=>true),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),55000);})]),signal);}
 finally{clearTimeout(timer);}
}
async function searchStage(geometry,controller,version){
 searchState="searching";$("analysisStatus").textContent=statusText();renderStudies();callbacks.changed();
 const b=bounds(geometry),dy=.000015+searchBuffer/111132,dx=.000015+searchBuffer/(111320*Math.cos(Math.max(Math.abs(b[1]),Math.abs(b[3]))*Math.PI/180));
 const body={area:{boundingBox:{lowerCorner:{lat:b[1]-dy,lon:b[0]-dx},upperCorner:{lat:b[3]+dy,lon:b[2]+dx}}}};
 const response=await request(SAD+"characteristics/searches",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal});
 if(version!==scopeVersion||controller.signal.aborted)return false;
 const result=parseCharacteristics(response);
 candidates=[...new Map([...candidates,...result.items].map(st=>[st.id,st])).values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 for(const st of candidates)if(recent(st))planned.add(st.id);
 searchLimit=searchLimit||result.limited;searchState="ready";applyCached();return true;
}
async function loadStage(geometry,controller,version){
 let queue=candidates.filter(st=>planned.has(st.id)&&!done.has(st.id));if(!queue.length&&!needsOlder())return;
 let cursor=0,lastPaint=0;
 function progress(force=false){if(version!==scopeVersion||controller.signal.aborted)return;$("analysisStatus").textContent=statusText();if(force||Date.now()-lastPaint>300){lastPaint=Date.now();rebuildIncluded();$("analysisStatus").textContent=statusText();renderStudies();callbacks.changed();}}
 try{
  const codes=await abortable(lookup||(lookup=fetch("data/sad-codes.json").then(r=>{if(!r.ok)throw Error("Stoffenlijst niet geladen");return r.json();}).catch(e=>{lookup=null;throw e;})),controller.signal);
  async function worker(){
   while(version===scopeVersion&&!controller.signal.aborted&&cursor<queue.length){const st=queue[cursor++];try{
     let cached=fullStudies.get(st.id);
     if(!cached||cached.limit<searchBuffer){
      const response=await request(SAD+"objects/"+st.id,{signal:controller.signal},45000);if(version!==scopeVersion||controller.signal.aborted)return;
      // Parse once up to the largest scarcity-extension distance to avoid repeat downloads.
      const limit=bufferMode==="auto"?Math.max(searchBuffer,500):searchBuffer;
      cached={limit,result:parseStudy(response,st,geometry,codes,limit)};fullStudies.set(st.id,cached);
     }
     done.set(st.id,B().restrict(cached.result,searchBuffer));failures.delete(st.id);
    }catch(err){if(version!==scopeVersion||controller.signal.aborted)return;failures.set(st.id,String(err.message||err));console.warn(st.id,err);}
    progress();
   }
  }
  await Promise.all(Array.from({length:Math.min(LOAD_CONCURRENCY,queue.length)},worker));
  while(version===scopeVersion&&!controller.signal.aborted&&needsOlder()){const next=olderCandidates().slice(0,Math.min(LOAD_CONCURRENCY,3-qualifying()));for(const st of next)planned.add(st.id);queue=next;cursor=0;progress(true);await Promise.all(Array.from({length:queue.length},worker));}
 }catch(err){if(version===scopeVersion&&!controller.signal.aborted){for(const st of queue)if(!done.has(st.id))failures.set(st.id,"SAD-stoffenlijst niet beschikbaar");console.warn(err);}}
 finally{progress(true);}
}
async function searchStudies(){
 if(mode||busy)return;
 const chosen=bufferMode,manual=Number($("studyBufferDistance").value),options=currentBufferInputs(),key=JSON.stringify(options);
 let initial;
 try{initial=B().plan({mode:chosen,manual,inputKey:key});}catch(err){$("analysisStatus").textContent=err.message;return;}
 const startTask=fn=>Promise.resolve().then(()=>fn?.()).catch(e=>{console.warn(e);return null;});
 const flowTask=startTask(callbacks.checkFlow),signalsTask=startTask(callbacks.checkSignals);startTask(callbacks.checkSewer);
 if(!area){$("analysisStatus").textContent="Locatie en lozingsregels beoordeeld. Kies een onderzoeksgebied voor historische SAD-meetwaarden.";callbacks.changed();return;}
 // Preserve explicit exclusions, including those from saved inspections, in every expansion.
 preserveExclusions();const restoreExcluded=pendingExclusions.slice();pendingExclusions=[];resetData();for(const id of restoreExcluded)excludedStudies.add(id);
 const version=scopeVersion,geometry=area.geometry,controller=work=new AbortController();busy=true;bufferInfo=initial;searchBuffer=initial.applied;searchState=chosen==="auto"?"planning":"searching";$("analysisSearch").disabled=true;$("analysisStatus").textContent=statusText();renderStudies();updateBufferUI();callbacks.changed();
 try{
  if(chosen==="auto"){
   const preflightReady=await waitPlanning(Promise.all([flowTask,signalsTask]),controller.signal);if(version!==scopeVersion||controller.signal.aborted)return;
   let hydraulics={};try{hydraulics=await abortable(window.TransportCheck?.bufferContext?.(options),controller.signal)||{};}catch(err){if(controller.signal.aborted)throw err;hydraulics={naturalReason:"modelbron niet beschikbaar"};}
   if(version!==scopeVersion||controller.signal.aborted)return;
   if(Number.isFinite(hydraulics.contourRadius)&&Array.isArray(hydraulics.point)){
    // If the reference is outside a concave or multipart polygon, conservatively add its distance.
    hydraulics.centerOffset=distanceToArea(geometry,hydraulics.point);
    hydraulics.contourDistance=hydraulics.contourRadius+hydraulics.centerOffset;
   }
   bufferInfo=B().plan({mode:chosen,manual,hydraulics,risks:window.AssistPlus?.riskLocations?.()||[],inputKey:key});if(!preflightReady)bufferInfo.reasons.push("Model-/locatiebron niet tijdig gereed; voorlopige zoekafstand. Toets opnieuw zodra de bron beschikbaar is.");searchBuffer=bufferInfo.applied;
  }
  for(;;){
   if(version!==scopeVersion||controller.signal.aborted)return;
   updateBufferUI();if(!await searchStage(geometry,controller,version))return;
   await loadStage(geometry,controller,version);if(version!==scopeVersion||controller.signal.aborted)return;
   rebuildIncluded();
   const completeStage=!searchLimit&&!failures.size&&done.size===planned.size&&!needsOlder()&&!missingCoordinates;
   bufferInfo.stages.push({buffer:searchBuffer,qualifying:qualifying(),complete:completeStage});
   if(!completeStage)bufferInfo.coverageNote=chosen==="auto"?"Bronraadpleging beperkt; automatische uitbreiding bij weinig onderzoeken niet als volledig beoordeeld.":"Bronraadpleging beperkt; zoekresultaten kunnen onvolledig zijn.";
   if(!B().extend(bufferInfo,qualifying(),completeStage))break;
   searchBuffer=bufferInfo.applied;
  }
 }catch(err){if(version===scopeVersion&&!controller.signal.aborted){searchState="error";bufferInfo.interrupted=true;bufferInfo.coverageNote="Zoekopvraging mislukt; bestaande resultaten kunnen onvolledig zijn.";console.warn(err);}}
 finally{if(version===scopeVersion){
   if(controller.signal.aborted){if(searchState==="planning"||searchState==="searching")searchState="not-started";bufferInfo.interrupted=true;bufferInfo.coverageNote="Zoekopvraging gestopt; resultaten kunnen onvolledig zijn.";}
   busy=false;work=null;rebuildIncluded();$("analysisSearch").disabled=!!mode;$("analysisStatus").textContent=statusText();updateBufferUI();renderStudies();callbacks.changed();
 }}
}
async function loadStudies(){return searchStudies();}
function stopStudies(){if(!busy)return;work?.abort();$("analysisStatus").textContent="Opvraging wordt gestopt; reeds geladen onderzoeken blijven beschikbaar…";$("analysisStop").disabled=true;}
function renderResults(){
 if(callbacks&&window.WellReport)renderWellMarkers();
 const box=$("analysisResults");box.replaceChildren();$("analysisDownload").hidden=!records.length;$("analysisFilterWrap").hidden=!records.length;
 if(!records.length){if(done.size)box.append(el("p","caption","Geen grondwatermeetwaarden in de geladen onderzoeken binnen het zoekgebied."));return;}
 const ctx=callbacks.context();const term=filterText.trim().toLowerCase();
 const arr=records.filter(r=>!term||[r.substance,r.parameter,r.well,r.broId,r.sample,r.date].some(v=>String(v||"").toLowerCase().includes(term)));
 const severity=r=>{const c=comparison(r,ctx),ref=window.ReferenceCheck,e=ref?.evaluate(r,ctx),state=e&&ref.severity(e);return c?.state==="above"||state==="above"?0:c?.state==="uncertain"||state==="uncertain"?1:c?.state==="limit_high"||state==="limit_high"?2:3;};
 arr.sort((a,b)=>severity(a)-severity(b)||b.date.localeCompare(a.date)||a.substance.localeCompare(b.substance));
 const maxPage=Math.max(0,Math.ceil(arr.length/PAGE)-1);page=Math.min(page,maxPage);
 if(!arr.length){box.append(el("p","caption","Geen meetwaarden die voldoen aan het zoekfilter."));return;}
 for(const r of arr.slice(page*PAGE,(page+1)*PAGE)){
  const c=comparison(r,ctx),ref=window.ReferenceCheck,e=ref?.evaluate(r,ctx),card=el("div","analysis-card");if(c?.state==="above"||e&&ref.severity(e)==="above")card.classList.add("analysis-flag");
  const header=el("div","analysis-card-head");header.append(el("strong","",r.substance),el("strong","",rowValue(r)));card.append(header);
  card.append(el("div","caption",[r.date||"Datum onbekend",r.type,"Peilbuis "+str(r.well),"Filter "+str(r.filter)].join(" · ")));
  card.append(el("div","caption","Filterstelling: "+filterDepth(r)+" · Monster: "+str(r.sample)+" · "+str(r.conditionLabel)));
  const source=el("div","caption");source.innerHTML='<a href="'+SAD+'objects/'+esc(r.broId)+'" target="_blank" rel="noopener noreferrer">'+esc(r.broId)+'</a> · '+esc(r.quality||"Regime onbekend")+(r.review==="ja"?" · in onderzoek":"");card.append(source);
  if(c){const label=c.state==="not_comparable"?"Niet vergelijkbaar – "+c.reason:c.state==="above"?"Historische waarde boven referentie":c.state==="limit_high"?"Niet aangetoond – rapportagegrens boven toetswaarde; geen aangetoonde overschrijding":c.state==="uncertain"?"Ondergrens concentratie; vergelijking onzeker":c.state==="censored"?"Niet aangetoond – rapportagegrens op of onder toetswaarde":"Geen overschrijding in deze historische meetwaarde";card.append(el("div","analysis-ref",label+" · "+c.reference+(c.indicative?" (saneringsreferentie; geen norm voor ontwatering)":"")));}
  if(e){
    if(e.tests.length){
     const details=el("details","analysis-tests"),summary=el("summary","","Toetsing aangeleverde waarden");details.append(summary);
     const t=el("table","ref-table");t.innerHTML="<thead><tr><th>Referentie</th><th>Waarde</th><th>Signaal</th></tr></thead>";const body=el("tbody");
     for(const a of e.tests){const row=el("tr",a.relevant?"active-ref":"other-ref");row.append(el("td","",a.label),el("td","",ref.display(a.value)+" "+a.unit));const cell=el("td","",ref.states[a.state]);cell.classList.add("ref-"+a.state);if(a.reason)cell.append(el("small","",a.reason));row.append(cell);body.append(row);}
     t.append(body);details.append(t);if(["above","uncertain","limit_high"].includes(ref.severity(e)))details.open=true;card.append(details);
    }else card.append(el("div","caption",e.reason));
  }
  box.append(card);
 }
 const nav=el("div","analysis-nav");const prev=el("button","secondary","Vorige");prev.type="button";prev.disabled=page===0;prev.onclick=()=>{page--;renderResults();};const next=el("button","secondary","Volgende");next.type="button";next.disabled=page>=maxPage;next.onclick=()=>{page++;renderResults();};nav.append(prev,el("span","caption",(page*PAGE+1)+"–"+Math.min(arr.length,(page+1)*PAGE)+" van "+arr.length),next);box.append(nav);
}
function download(){
 const keys=["broId","research","report","quality","review","well","wellId","filter","filterId","upper","lower","filterUnit","reference","sample","sampleId","date","parameter","substance","type","quantity","condition","conditionLabel","limit","value","unit","analysisId","longitude","latitude","referenceValue","signal"];
 const quote=v=>{let s=String(v??"");if(/^[=+@\-]/.test(s)&&!/^[-+]?\d+(?:[.,]\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const ctx=callbacks.context(),ref=window.ReferenceCheck;
 if(ref)keys.push(...Object.keys(ref.csvColumns({},ctx)));
 const lines=[keys.join(";")];for(const r of records){const c=comparison(r,ctx),o={...r,longitude:r.xy[0],latitude:r.xy[1],referenceValue:c?.reference||"",signal:c?.state||"",...(ref?.csvColumns(r,ctx)||{})};lines.push(keys.map(k=>quote(o[k])).join(";"));}
 const url=URL.createObjectURL(new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download="BRO_SAD_grondwateranalyses.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function assessment(context){
 const box=(heading,body)=>'<div class="rule warn"><strong>'+esc(heading)+'</strong><p>'+esc(body)+'</p></div>';
 if(!area)return box("Historische grondwaterkwaliteit – nog niet beoordeeld","Selecteer het onderzoeksgebied van de onttrekking (intekenen of perceel). Het lozingspunt is afzonderlijk nodig voor de beoordeling van het ontvangende water.");
 if(searchState==="not-started")return box("Historische grondwaterkwaliteit – nog niet opgehaald","Voer de lozingscheck uit voor het geselecteerde onderzoeksgebied.");
 if(searchState==="searching"||busy&&!done.size)return box("Historische grondwaterkwaliteit – ophalen","De openbare BRO-gegevens worden geraadpleegd.");
 if(searchState==="error")return box("Historische grondwaterkwaliteit – onbekend","Het zoekverzoek is mislukt; controleer de bron en beschikbare bodemonderzoeken.");
 if(!candidates.length)return box("Geen SAD-onderzoek in zoekgebied","Geen geregistreerde SAD-onderzoeken gevonden. Geen bewijs voor schone grondwaterkwaliteit. Controleer BIS, verdachte activiteiten en representatieve metingen.");
 const st=studyStats(),partial=done.size<planned.size||searchLimit||failures.size>0||missingCoordinates>0;
 let body=st.loaded+" van "+st.found+" geselecteerde kandidaatonderzoeken geraadpleegd; "+st.included+" relevante onderzoeken meegenomen, "+st.excluded+" door gebruiker uitgesloten; "+insidePoints+" peilbuisregistraties binnen gebied"+(searchBuffer?", plus "+activeResults().reduce((n,r)=>n+(r.nearby||0),0)+" in de zoekbuffer":"")+", "+records.length+" historische grondwatermeetwaarden.";
 if(st.excluded)body+=" De uitgesloten onderzoeken zijn niet getoetst; zie het overzicht voor de selectie.";
 if(partial)body+=" De raadpleging is onvolledig ("+(missingCoordinates?missingCoordinates+" meetpunten zonder bruikbare locatie; ":"")+(failures.size?failures.size+" mislukte onderzoeken; ":"")+ "niet alle brongegevens beoordeeld).";
 if(!records.length)return box("Historische grondwaterkwaliteit – onvoldoende meetinformatie",body+" Geen bruikbare meetwaarden aangetroffen in de geraadpleegde onderzoeken. Dit betekent niet dat het grondwater schoon is.");
 const ref=window.ReferenceCheck;
 if(ref?.data){
  const summary=ref.summarize(records,context);
  body+=" Toetsing aangeleverde Excel-waarden bij gekozen route en streefwaarden: "+summary.above+" meetwaarden hoger, "+summary.uncertain+" anderszins onzeker, "+summary.limit_high+" niet aangetoond (rapportagegrens boven toetswaarde), "+summary.below+" niet hoger of niet aangetoond bij voldoende lage rapportagegrens, "+summary.not_comparable+" niet vergelijkbaar / geen relevante referentiewaarde.";
  if(summary.anomalous.length)body+=" Aandachtspunten: "+summary.anomalous.slice(0,8).join(", ")+(summary.anomalous.length>8?" en overige stoffen":"")+".";
  body+=" De Excel-kolommen zijn afzonderlijke referenties; een overschrijding is een signaal, geen zelfstandige wettelijke conclusie.";
 }else body+=" De aangeleverde toetswaarden zijn nog niet beschikbaar.";
 const official=records.map(r=>({r,c:comparison(r,context)})).filter(x=>x.c),officialUnavailable=official.filter(x=>x.c.state==="not_comparable").length,comparable=official.filter(x=>x.c.state!=="not_comparable").map(x=>x.r),above=comparable.filter(r=>comparison(r,context)?.state==="above"),uncertain=comparable.filter(r=>comparison(r,context)?.state==="uncertain"),limitHigh=comparable.filter(r=>comparison(r,context)?.state==="limit_high");
 if(above.length){const names=[...new Set(above.map(r=>r.substance))];body+=" "+above.length+" historische meetwaarde(n) boven de relevante saneringsreferentie: "+names.slice(0,8).join(", ")+(names.length>8?" en overige stoffen":"")+"."+(context.act!=="san"?" Dit is een indicatieve zorgplichtsignalering, geen wettelijke saneringsnorm voor ontwatering.":"");}
 else if(context.route==="opp"&&["aangewezen","niet_aangewezen"].includes(context.cat)&&context.s?.beheergebied===true)body+=comparable.length?" Geen waarde boven de referentie aangetoond in de beoordeelde historische meetwaarden; niet alle waarden zijn volledig toetsbaar.":" Geen direct vergelijkbare historische waarden voor de geselecteerde oppervlaktewatercategorie gevonden.";
 else body+=" Geen numerieke vergelijking met de HHNK-oppervlaktewaternormen zolang route/watercategorie niet passend is vastgesteld.";
 if(officialUnavailable)body+=" "+officialUnavailable+" historische meetwaarde(n) met een oppervlaktewaterreferentie zijn niet vergelijkbaar.";
 if(limitHigh.length)body+=" "+limitHigh.length+" niet aangetoonde stoffen hebben een rapportagegrens boven de toetswaarde; geen aangetoonde overschrijding.";if(uncertain.length)body+=" "+uncertain.length+" overige onzekere vergelijkingen vragen nadere beoordeling.";
 const chloride=records.filter(r=>r.parameter==="508"&&!r.limit&&r.review!=="ja").map(r=>ug(r.value,r.unit)).filter(n=>n!=null).map(n=>n/1000);
 if(chloride.length)body+=" Historisch chloride: "+nat(chloride.reduce((a,b)=>Math.min(a,b),Infinity))+"–"+nat(chloride.reduce((a,b)=>Math.max(a,b),-Infinity))+" mg/l; vergelijk bij bronnering met het ontvangende water op basis van actuele informatie.";
 body+=" Controleer monsterdatum, filterdiepte, representativiteit en actuele kwaliteit van het feitelijk te lozen water. Historische grondwateranalyses zijn geen toetsingsmonster van de lozing.";
 return box(above.length||ref?.data&&ref.summarize(records,context).above?"Historische meetwaarden – aandachtspunt":"Historische grondwaterkwaliteit – signalering",body);
}
function init(m,opts){
 map=m;callbacks=opts;
 map.createPane("researchArea");map.getPane("researchArea").style.zIndex=435;
 map.createPane("analysisPoints");map.getPane("analysisPoints").style.zIndex=455;
 areaLayer=L.layerGroup().addTo(map);preview=L.layerGroup().addTo(map);measureLayer=L.layerGroup().addTo(map);
 parcelLayer=L.tileLayer.wms(PARCEL_WMS,{layers:"KadastraleGrens,Label",styles:"",format:"image/png",transparent:true,version:"1.1.1",minZoom:17,maxZoom:21,pane:"overlayPane",attribution:"© Kadaster / PDOK"});
 $("areaDraw").onclick=()=>startMode("draw");$("areaParcel").onclick=()=>startMode("parcel");$("areaFinish").onclick=finishDraw;$("areaUndo").onclick=()=>{vertices.pop();paintPreview();};$("areaCancel").onclick=()=>{endMode();$("areaStatus").textContent="Selectie geannuleerd.";};$("areaClear").onclick=clearArea;$("outletMode").onclick=()=>startMode("outlet");
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Amsterdam",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()),datePart=t=>parts.find(p=>p.type===t)?.value;
 defaultCutoff=String(Number(datePart("year"))-10)+"-"+datePart("month")+"-"+datePart("day");if(defaultCutoff.endsWith("-02-29"))defaultCutoff=defaultCutoff.slice(0,-2)+"28";
 periodStart=defaultCutoff;const from=$("studyFrom"),fallback=$("studyFallback");if(from){from.value=periodStart;from.onchange=()=>{periodStart=from.value;preserveExclusions();resetData();$("analysisSearch").disabled=!!mode;$("analysisStatus").textContent="Periode gewijzigd. Voer de lozingscheck opnieuw uit.";};}if(fallback){fallback.checked=true;fallback.onchange=()=>{fallbackEnabled=fallback.checked;preserveExclusions();resetData();$("analysisSearch").disabled=!!mode;$("analysisStatus").textContent="Onderzoeksselectie gewijzigd. Voer de lozingscheck opnieuw uit.";};}
 const buffer=$("studyBuffer"),distance=$("studyBufferDistance");
 if(buffer&&distance){buffer.value="auto";distance.value="100";
  const changed=()=>{bufferMode=buffer.value;const d=Number(distance.value);manualDistance=Number.isInteger(d)&&d>=1&&d<=B().MAX?d:100;preserveExclusions();resetData();$("analysisStatus").textContent="Zoekbuffer gewijzigd. Voer de lozingscheck opnieuw uit.";updateBufferUI();};
  buffer.onchange=changed;distance.onchange=changed;updateBufferUI();
 }

 initNazca();
 $("analysisSearch").onclick=searchStudies;$("analysisLoad").onclick=loadStudies;$("analysisStop").onclick=stopStudies;$("analysisFilter").oninput=()=>{filterText=$("analysisFilter").value;page=0;renderResults();};$("analysisDownload").onclick=download;
 document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&mode){endMode();$("areaStatus").textContent="Selectie geannuleerd.";}});
 endMode();$("areaClear").disabled=true;$("analysisStatus").textContent=statusText();
}
let wellMarkers=new Map(),focusedWell=null;
function renderWellMarkers(){
 if(!measureLayer||!callbacks||!window.WellReport)return;
 const ctx=callbacks.context(),rows=records.map(r=>({...r,officialComparison:comparison(r,ctx)})),pts=activeResults().flatMap(x=>x.locations||[]),wells=window.WellReport.build(pts,rows,ctx);
 measureLayer.clearLayers();wellMarkers.clear();
 const legend=document.getElementById("wellLegend");if(legend)legend.hidden=!wells.length;
 for(const w of wells){if(!w.xy)continue;
  const color=window.WellReport.COLORS[w.state];const marker=L.circleMarker([w.xy[1],w.xy[0]],{pane:"analysisPoints",radius:w.key===focusedWell?10:w.state==="above"?7:5.5,color:w.key===focusedWell?"#82368c":"#fff",weight:w.key===focusedWell?3:1.5,fillColor:color,fillOpacity:.98,bubblingMouseEvents:false});
  marker.bindTooltip(w.code+" · "+(w.well||"Peilbuis")+" · "+window.WellReport.LABELS[w.state],{direction:"top"});
  marker.bindPopup("<strong>"+esc(w.code+" · "+(w.well||"SAD-peilbuis"))+"</strong><br>"+esc(w.broId||"")+(w.insideArea===false?"<br>Buiten werkgebied: "+w.distanceM+" m":"")+"<br>"+esc(window.WellReport.LABELS[w.state])+"<br>"+w.count+" meetwaarden"+(w.substances.length?"<br><strong>Hoger:</strong> "+esc(w.substances.join(", ")):"")+(w.uncertainSubstances.length?"<br><strong>Onzeker:</strong> "+esc(w.uncertainSubstances.join(", ")):"")+(w.limitHighSubstances.length?"<br><strong>Niet aangetoond; rapportagegrens boven toetswaarde:</strong> "+esc(w.limitHighSubstances.join(", ")):"")+"<br><small>Historische grondwateranalyses, geen lozingsmonster.</small>");marker.addTo(measureLayer);wellMarkers.set(w.key,marker);
 }
}
window.getAreaReport=()=>{rebuildIncluded();const ctx=callbacks?.context(),stats=studyStats(),b=area?bufferReport():null;return {points:activeResults().flatMap(x=>x.locations||[]),label:area?.label||"Geen gebied geselecteerd",size:area?areaM2(area.geometry):null,geometry:area?.geometry||null,rows:records.map(r=>({...r,officialComparison:ctx?comparison(r,ctx):null})),status:statusText(),busy,searchState,complete:searchState==="ready"&&!busy&&done.size===planned.size&&!needsOlder()&&!searchLimit&&!failures.size&&!missingCoordinates&&!b?.limited&&!b?.interrupted&&!b?.stale,periodStart,searchBuffer:area?searchBuffer:0,bufferInfo:b,studyStats:stats,studies:candidates.filter(c=>planned.has(c.id)).map(c=>({id:c.id,name:c.name,date:c.date,nazcaId:window.NazcaLinks?.resolve(linkStudy(c)).id||"",state:statusLabel(c),relevant:isRelevant(done.get(c.id)),excluded:excludedStudies.has(c.id),unresolved:!done.has(c.id)||!!done.get(c.id)?.missing})),missingCoordinates,insidePoints,searchLimit};};
window.getSewerAreaReference=()=>{if(!area)return null;const b=bounds(area.geometry);return {lat:(b[1]+b[3])/2,lng:(b[0]+b[2])/2};};
window.focusAnalysisWell=(k)=>{const marker=wellMarkers.get(k);if(!marker)return false;focusedWell=k;for(const [id,m] of wellMarkers){const on=id===k;m.setStyle({color:on?"#82368c":"#fff",weight:on?3:1.5});m.setRadius(on?10:6);}map.setView(marker.getLatLng(),Math.max(map.getZoom(),18));marker.openPopup();return true;};
window.zoomResearchArea=()=>{if(!area)return false;const b=bounds(area.geometry);map.fitBounds([[b[1],b[0]],[b[3],b[2]]],{padding:[35,35],maxZoom:19});return true;};
window.resetAreaCheck=()=>{focusedWell=null;bufferMode="auto";manualDistance=100;searchBuffer=B().MIN;bufferInfo=null;fullStudies.clear();pendingExclusions=[];if($("studyBuffer"))$("studyBuffer").value="auto";if($("studyBufferDistance"))$("studyBufferDistance").value="100";periodStart=defaultCutoff;fallbackEnabled=true;if($("studyFrom"))$("studyFrom").value=periodStart;if($("studyFallback"))$("studyFallback").checked=true;clearArea();$("analysisStatus").textContent=statusText();updateBufferUI();};
window.areaState=()=>({geometry:area?.geometry||null,label:area?.label||"",periodStart,fallbackEnabled,searchBuffer,bufferMode,manualDistance,excluded:[...new Set([...excludedStudies,...pendingExclusions])]});
window.restoreAreaState=s=>{
 if(!s)return;periodStart=s.periodStart||"";fallbackEnabled=s.fallbackEnabled!==false;
 const legacy=Number(s.searchBuffer),m=Number(s.manualDistance);
 bufferMode=["auto","manual","none"].includes(s.bufferMode)?s.bufferMode:Number.isFinite(legacy)?legacy>0?"manual":"none":"auto";
 manualDistance=Number.isInteger(m)&&m>=1&&m<=B().MAX?m:Number.isInteger(legacy)&&legacy>=1&&legacy<=B().MAX?legacy:100;
 $("studyFrom").value=periodStart;$("studyFallback").checked=fallbackEnabled;$("studyBuffer").value=bufferMode;$("studyBufferDistance").value=String(manualDistance);
 resetBufferData();if(s.geometry)setArea(s.geometry,String(s.label||"Opgeslagen gebied"));pendingExclusions=(s.excluded||[]).filter(id=>/^SAD\d{12}$/.test(id));updateBufferUI();
};
window.areaGeometryValid=g=>{try{return !validScope(g)&&polygons(g).every(poly=>poly.every(r=>r.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite)&&p[0]>=2&&p[0]<=9&&p[1]>=50&&p[1]<=55)));}catch{return false;}};
window.compareWaterReference=comparison;
window.areaSelectionActive=()=>!!mode;
window.initAreaCheck=init;
window.cancelAreaSelection=()=>{if(mode)endMode();};
window.handleAreaClick=handleClick;
window.areaAnalysisAssessment=assessment;
window.refreshBufferUI=updateBufferUI;
window.refreshAreaResults=()=>{if(callbacks)renderResults();};
})();

