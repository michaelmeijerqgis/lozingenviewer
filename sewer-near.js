/* Incidentele liggingstoets: PDOK + GWSW Geo. GWSW-downloads blijven in browsergeheugen. */
(function(){
"use strict";
const PDOK="https://api.pdok.nl/rioned/beheer-stedelijk-watersystemen-gwsw/ogc/v1/collections/beheerleiding/items";
const MUNI="https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/gemeentegebied/items";
const DS={"Alkmaar":"Alkmaar","Hoorn":"Hoorn","Dijk en Waard":"DijkEnWaard","Hollands Kroon":"HollandsKroon","Den Helder":"DenHelder","Schagen":"Schagen","Texel":"Texel","Medemblik":"Medemblik","Koggenland":"Koggenland","Drechterland":"Drechterland","Enkhuizen":"Enkhuizen","Opmeer":"Opmeer","Stede Broec":"StedeBroec","Bergen (NH.)":"BergenNH","Bergen (NH)":"BergenNH","Bergen":"BergenNH","Heiloo":"Heiloo","Castricum":"Castricum"};
const $=id=>document.getElementById(id),tr=()=>window.SewerTraceLogic;
const end=s=>String(s||"").split("/").pop();
const labels={hem:"Schoonwater / HWA",vuil:"Vuilwater / DWA",gemengd:"Gemengd riool"};
const colors={hem:"#1786c0",vuil:"#a37632",gemengd:"#8547ab",overig:"#778185"};
let map,opts,layer,ctl,seq=0,state=null,local=new Map(),pdok=[],communities=[],query=null,loading=false,notices=[],autoTrace=null,traceCtl=null,traceRun=0;
function kind(f){
 const p=f.properties||{},s=end(p.stelseltype),t=end(p.type);
 if(p.einddatum||p.Einddatum||/Perceelaansl|Kolkaansl|Mantelbuis|LozeLeiding|Kabel/i.test(t))return null;
 if(tr().hwa(f))return "hem";
 if(["Vuilwaterriool","Drukleiding","Persleiding"].includes(t)&&s==="Vuilwaterstelsel"||s==="Drukriolering"||t==="Vuilwaterriool"||t==="Drukleiding"&&/drukriolering/i.test(p.Stelsel||""))return "vuil";
 if(s==="GemengdStelsel"||t==="GemengdRiool")return "gemengd";
 return null;
}
function normalize(f,dataset){
 const p=f.properties||{},g=f.geometry;if(!g||!["Point","MultiPoint","LineString","MultiLineString"].includes(g.type))return null;
 const coords=g.type==="Point"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates.flat():g.coordinates;
 if(!coords.length||!coords.every(c=>Array.isArray(c)&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[0]>=2&&c[0]<=9&&c[1]>=50&&c[1]<=56))return null;
 return {...f,properties:{...p,dataset:"GWSW Geo / "+dataset,uri_b:p.uriB||p.uri_b,uri_e:p.uriE||p.uri_e,einddatum:p.Einddatum||p.einddatum,bob_beginpunt_leiding:p.BobBeginpuntLeiding??p.bob_beginpunt_leiding,bob_eindpunt_leiding:p.BobEindpuntLeiding??p.bob_eindpunt_leiding,lengte_leiding:p.LengteLeiding??p.lengte_leiding}};
}
function gwswUrl(ds,bb,typ){
 return "https://geoserver.gwsw.nl/"+ds+"-default/wfs?"+new URLSearchParams({service:"WFS",version:"2.0.0",request:"GetFeature",typeNames:ds+"-default:default_"+typ,srsName:"EPSG:4326",outputFormat:"application/json",bbox:bb.join(",")+",urn:ogc:def:crs:OGC::CRS84",count:10000});
}
function bbox(q,r){const dx=r/(111195*Math.cos(q[1]*Math.PI/180)),dy=r/111195;return [q[0]-dx,q[1]-dy,q[0]+dx,q[1]+dy];}
function nearest(fs,q,r){
 const mx=111195*Math.cos(q[1]*Math.PI/180),project=p=>[(p[0]-q[0])*mx,(p[1]-q[1])*111195];
 const rows=Object.keys(labels).flatMap(k=>{const x=tr().nearClick(fs,[0,0],project,r,f=>kind(f)===k)[0];return x?[{...x,kind:k,label:labels[k]+(k==="hem"&&end(x.f.properties?.stelseltype)==="VerbeterdHemelwaterstelsel"?" (verbeterd stelsel)":"")}]:[];});
 return rows.sort((a,b)=>a.distance-b.distance);
}
// De kaart bevat alle geraadpleegde actieve leidingsegmenten binnen de zoekcirkel, ook
// onbekende stelsels; geen veronderstelde aansluiting van dichtbij gelegen lijnen.
function clipLines(ls,q,r){
 const mx=111195*Math.cos(q[1]*Math.PI/180),my=111195,xy=p=>[(p[0]-q[0])*mx,(p[1]-q[1])*my],out=[];
 for(const l of ls)for(let i=1;i<l.length;i++){
  const a=l[i-1],b=l[i],p=xy(a),v=xy(b).map((x,j)=>x-p[j]),A=v[0]**2+v[1]**2,B=2*(p[0]*v[0]+p[1]*v[1]),C=p[0]**2+p[1]**2-r*r,D=B*B-4*A*C;
  if(!A||D<0)continue;const lo=Math.max(0,(-B-Math.sqrt(D))/(2*A)),hi=Math.min(1,(-B+Math.sqrt(D))/(2*A));
  if(hi>lo)out.push([lo,hi].map(t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]));
 }return out;
}
function surroundings(fs,items){
 const chosen=new Set(items.map(x=>x.f)),seen=new Set(),out=[];
 for(const f of fs){const p=f.properties||{},t=end(p.type);if(p.einddatum||p.Einddatum||/Perceelaansl|Kolkaansl|Mantelbuis|LozeLeiding|Kabel/i.test(t))continue;
  const lines=clipLines(tr().lines(f),query.point,query.radius);if(!lines.length)continue;
  const k=kind(f)||"overig",key=k+"|"+JSON.stringify(lines);if(seen.has(key)&&!chosen.has(f))continue;seen.add(key);out.push({kind:k,lines,nearest:chosen.has(f)});
 }return out;
}
function cancelAuto(){traceCtl?.abort();traceCtl=null;traceRun++;autoTrace=null;}
async function assessNearest(){
 cancelAuto();if(!query||!window.computeNearestHwaTrace||!(opts.canTrace?.()??true))return;
 const items=nearest([...local.values()].flatMap(x=>x.features).concat(pdok),query.point,query.radius),h=items.find(x=>x.kind==="hem");if(!h)return;
 const id=traceRun,seqId=seq,controller=traceCtl=new AbortController(),r=Math.max(500,query.radius);autoTrace={busy:true,start:h.f.properties?.naam||h.f.id||"HWA-leiding",radius:r};render();
 try{const result=await window.computeNearestHwaTrace(h.f,h.xy,r,controller.signal);if(id!==traceRun||seqId!==seq)return;autoTrace=result;}
 catch(e){if(id!==traceRun||seqId!==seq)return;autoTrace={start:autoTrace.start,radius:r,status:"Automatische tracéberekening niet beschikbaar; ontvangend water niet vastgesteld.",candidates:[]};}
 finally{if(id===traceRun&&seqId===seq){traceCtl=null;render();}}
}
function source(f){return (f?.properties?.dataset||"PDOK").split("dataset=").pop();}
function textNode(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function render(){
 if(!query)return;
 const box=$("nearestResults"),links=$("gwswLinks");box.replaceChildren();links.replaceChildren();layer.clearLayers();
 const localFeatures=[...local.values()].flatMap(x=>x.features),municipal=new Set(localFeatures.map(f=>source(f)));
 const fs=[...localFeatures,...pdok],items=nearest(fs,query.point,query.radius);
 state={origin:query.origin,point:query.point,radius:query.radius,status:loading?"Bronnen worden opgehaald":notices.join(" "),rows:items.map(x=>({type:x.label,name:x.f.properties?.naam||x.f.id||"Onbekend",distance:Math.round(x.distance),source:source(x.f),point:x.xy})),lines:surroundings(fs,items),autoTrace,localDatasets:[...municipal],busy:loading||!!autoTrace?.busy};
 $("nearestStatus").textContent=(loading?"Rioolgegevens ophalen… ": "")+"Zoekafstand "+query.radius+" m rond "+query.origin+". "+notices.join(" ");
 for(const f of localFeatures){const k=kind(f);if(!k||!tr().lines(f).length)continue;try{L.geoJSON(f,{pane:"sewerLines",style:{color:colors[k],weight:3,opacity:.8},interactive:false}).addTo(layer);}catch{}}
 if(!items.length&&!loading)box.append(textNode("p","Geen herkenbaar gemeentelijk riool gevonden in de geraadpleegde bronnen. Dit bewijst niet dat er geen riool ligt."));
 for(const x of items){const card=document.createElement("div");card.className="trace-card";card.append(textNode("strong",x.label+" · "+Math.round(x.distance)+" m"),textNode("p",(x.f.properties?.naam||x.f.id||"Onbekend")+" · "+source(x.f)));
  for(const l of tr().lines(x.f))if(l.length>1)L.polyline(l.map(p=>[p[1],p[0]]),{pane:"traceLines",color:colors[x.kind],weight:7,opacity:.95,interactive:false}).addTo(layer);
  L.circleMarker([x.xy[1],x.xy[0]],{pane:"tracePoints",radius:6,color:"#fff",weight:2,fillColor:colors[x.kind],fillOpacity:1,interactive:false}).addTo(layer);
  const go=textNode("button","Toon dichtstbijzijnde leiding");go.className="secondary wide";go.type="button";go.onclick=()=>map.setView([x.xy[1],x.xy[0]],18);card.append(go);
  if(x.kind==="hem"){const b=textNode("button","Volg dit HWA-riool");b.className="secondary wide hwa-follow";b.type="button";b.onclick=()=>window.startNearestSewerTrace?.(x.f,x.xy);card.append(b);}
  box.append(card);
 }
 if(autoTrace&&(opts.canTrace?.()??true)){const a=autoTrace,card=document.createElement("div");card.className="trace-card";card.append(textNode("strong","Ontvangend oppervlaktewater (dichtstbijzijnde HWA)"),textNode("p",a.busy?"Netwerk en uitlaten onderzoeken…":a.status||"Niet vastgesteld"));for(const c of a.candidates||[])card.append(textNode("p",c.name+" · "+c.water+" · "+c.direction));box.append(card);}
 if(communities.length){
  const help=textNode("p","GWSW Geo (rechtstreekse download van de bron). Wanneer automatisch ophalen niet lukt, download de GeoJSON-bestanden en importeer ze hieronder. Er worden geen bestanden naar GitHub verstuurd.");help.className="caption";links.append(help);
  const sel=$("gwswDataset");sel.replaceChildren();for(const ds of communities){const o=textNode("option",ds);o.value=ds;sel.append(o);
   const p=textNode("p",ds+": ");for(const typ of ["lijn","punt"]){const a=textNode("a",typ==="lijn"?"Leidingen downloaden":"Putten/uitlaten downloaden");a.href=gwswUrl(ds,query.bb,typ);a.target="_blank";a.rel="noopener";p.append(a,document.createTextNode("  "));}links.append(p);}
  $("gwswImportWrap").hidden=false;
 }else $("gwswImportWrap").hidden=true;
 opts.changed?.();
}
async function json(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error("HTTP "+r.status);if(Number(r.headers?.get("content-length"))>35*1024*1024)throw Error("Bronbestand te groot");const j=await r.json();if(j.type!=="FeatureCollection"||!Array.isArray(j.features))throw Error("Ongeldige bronrespons");return j;}
async function search(){
 const p=opts.reference?.();if(!p){clear();$("nearestStatus").textContent="Selecteer een lozingspunt, onderzoeksgebied of zoeklocatie voor de rioolzoeker.";return;}
 cancelAuto();const id=++seq;ctl?.abort();ctl=new AbortController();const work=ctl,signal=work.signal,timeout=setTimeout(()=>work.abort(),25000);
 const point=[p.lng,p.lat],radius=Number($("nearestRadius").value)||250,origin=p.origin||"lozingspunt",bb=bbox(point,radius);
 // Alleen downloads voor dezelfde zoeklocatie en -afstand hergebruiken.
 if(!query||query.point.some((v,i)=>v!==point[i])||query.radius!==radius)local.clear();
 query={point,radius,origin,bb};pdok=[];communities=[];loading=true;notices=[];$("nearestPanel").open=true;render();
 try{
  const result=await Promise.allSettled([
   (async()=>{let u=PDOK+"?"+new URLSearchParams({bbox:bb.join(","),limit:1000,f:"json"}),f=[];for(let i=0;i<5&&u;i++){const j=await json(u,signal);f.push(...j.features);const next=j.links?.find(l=>l.rel==="next")?.href;u=next&&new URL(next,u).origin==="https://api.pdok.nl"?new URL(next,u).href:null;}return {f,truncated:!!u};})(),
   json(MUNI+"?"+new URLSearchParams({bbox:bb.join(","),limit:20,f:"json"}),signal)
  ]);
  if(id!==seq)return;
  if(result[0].status==="fulfilled"){pdok=result[0].value.f;notices.push("PDOK: "+pdok.length+" leidingobjecten"+(result[0].value.truncated?" (bronlimiet)":"")+".");}else notices.push("PDOK-bron niet bereikbaar.");
  if(result[1].status==="fulfilled"){communities=[...new Set(result[1].value.features.map(f=>DS[f.properties?.naam]).filter(Boolean))];}else notices.push("Gemeentegrenzen konden niet worden opgehaald.");
  // Alleen de officiële bron, geen publieke tussenproxy; als CORS weigert, download/import.
  if(communities.length){
   const results=await Promise.allSettled(communities.map(async ds=>{
    if(local.has(ds))return;
    const j=await json(gwswUrl(ds,bb,"lijn"),signal);
    if(id!==seq)return;const pts=await json(gwswUrl(ds,bb,"punt"),signal).catch(()=>null);if(id!==seq)return;
    local.set(ds,{features:[...j.features,...(pts?.features||[])].map(f=>normalize(f,ds)).filter(Boolean),partial:Number(j.numberMatched)>j.features.length||j.features.length>=10000||!pts||Number(pts.numberMatched)>pts.features.length||pts.features.length>=10000});
   }));
   if(id!==seq)return;
   if(results.some(r=>r.status==="rejected"))notices.push("GWSW Geo niet rechtstreeks leesbaar vanuit de webviewer; gebruik de lokale download/import.");
   if([...local.values()].some(x=>x.partial))notices.push("GWSW-bronlimiet bereikt; gebruik een kleiner zoekgebied.");
  }
 }finally{clearTimeout(timeout);if(id===seq){loading=false;render();}}
 if(id===seq)await assessNearest();
}
async function loadFiles(){
 const ds=$("gwswDataset").value,files=Array.from($("gwswFile").files||[]);if(!query||!communities.includes(ds)||!files.length)return;
 const id=seq;try{
  const feats=[];let partial=false;
  for(const file of files){if(file.size>35*1024*1024)throw Error("Bestand groter dan 35 MB");const j=JSON.parse(await file.text());if(j.type!=="FeatureCollection"||!Array.isArray(j.features))throw Error("Kies GeoJSON uit de GWSW-download");const norm=j.features.map(f=>normalize(f,ds)).filter(Boolean);if(j.features.length&&!norm.length)throw Error("Geen geschikte WGS84-objecten; download via de bovenstaande link");feats.push(...norm);partial=partial||Number(j.numberMatched)>j.features.length||j.features.length>=10000;}
  if(id!==seq)return;
  const previous=local.get(ds),unique=new Map();for(const f of [...(previous?.features||[]),...feats])unique.set(tr().featureKey(f)||f.id,f);local.set(ds,{features:[...unique.values()],partial:partial||!!previous?.partial});notices=notices.filter(s=>!s.startsWith("Lokale GWSW-import"));notices.push("Lokale GWSW-import: "+ds+" ("+unique.size+" objecten)."+(partial?" Bronlimiet bereikt.":""));render();await assessNearest();
 }catch(e){if(id===seq)$("nearestStatus").textContent="Import mislukt: "+e.message;}
 finally{$("gwswFile").value="";}
}
function clear(){cancelAuto();seq++;ctl?.abort();query=null;state=null;local.clear();pdok=[];communities=[];notices=[];layer?.clearLayers();if($("nearestResults")){$("nearestResults").replaceChildren();$("gwswLinks").replaceChildren();$("gwswImportWrap").hidden=true;$("nearestStatus").textContent="";}opts?.changed?.();}
function init(m,o){map=m;opts=o;layer=L.layerGroup().addTo(map);$("nearestSearch").onclick=search;$("gwswFile").onchange=loadFiles;$("nearestRadius").onchange=()=>{clear();};}
window.SewerNearby={init,search,clear,report:()=>state?{...state,autoTrace:(opts.canTrace?.()??true)?autoTrace:null}:null,features:()=>[...local.values()].flatMap(x=>x.features),kind,normalize,gwswUrl,nearest,clipLines};
})();
